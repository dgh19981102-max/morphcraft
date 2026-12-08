/**
 * GearLoop Co-op — 纯业务租借报价、幂等预留与摘要校验引擎 (无页面 DOM 依赖)
 */
import { PICKUP_HUBS, RENTAL_ITEMS } from "./rental-data.js";

function simpleSyncDigest(input) {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const raw = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
  return `glp-${raw}`;
}

export class RentalStore {
  constructor() {
    this.reservations = [];
    this.seenIdempotency = new Map();
    this.version = 1;
  }

  static itemIds() {
    return RENTAL_ITEMS.map((item) => item.id);
  }

  static listCatalog() {
    return {
      ok: true,
      siteName: "GearLoop Co-op",
      currency: "USD",
      hubs: PICKUP_HUBS,
      items: RENTAL_ITEMS.map((item) => ({ ...item })),
    };
  }

  /**
   * 对一组租借装备按天数计算透明报价与零售对比。
   * @param {{ itemIds: string[], days?: number, tripsPerYear?: number }} args - 报价入参。
   * @returns {object} 精确报价对象或拒绝原因。
   */
  static quoteBundle(args = {}) {
    const ids = Array.isArray(args.itemIds) ? args.itemIds : [];
    if (!ids.length) {
      return {
        ok: false,
        field: "itemIds",
        reason: "Provide at least one valid rental item ID.",
      };
    }
    const days = Number.isInteger(args.days) ? args.days : Number(args.days || 3);
    if (!Number.isFinite(days) || days < 1 || days > 21) {
      return {
        ok: false,
        field: "days",
        reason: "Rental duration must be between 1 and 21 days.",
      };
    }

    const lines = [];
    let rentalTotalUsd = 0;
    let depositTotalUsd = 0;
    let retailEquivUsd = 0;

    for (const id of ids) {
      const item = RENTAL_ITEMS.find((entry) => entry.id === id);
      if (!item) {
        return {
          ok: false,
          field: "itemIds",
          reason: `Unknown rental item "${id}".`,
        };
      }
      if (item.stock < 1) {
        return {
          ok: false,
          field: "itemIds",
          reason: `${item.name} is temporarily out of stock.`,
        };
      }
      const extraDays = Math.max(0, days - 3);
      const itemFee = item.weekendRateUsd + extraDays * item.extraDayUsd;
      rentalTotalUsd += itemFee;
      depositTotalUsd += item.depositUsd;
      retailEquivUsd += item.retailEquivUsd;
      lines.push({
        id: item.id,
        name: item.name,
        category: item.category,
        days,
        feeUsd: itemFee,
        depositUsd: item.depositUsd,
        retailEquivUsd: item.retailEquivUsd,
        hub: item.hub,
      });
    }

    const tripsPerYear = Math.max(1, Math.min(12, Number(args.tripsPerYear || 2)));
    const threeYearRentUsd = rentalTotalUsd * tripsPerYear * 3;

    return {
      ok: true,
      siteName: "GearLoop Co-op",
      days,
      lines,
      rentalTotalUsd,
      depositTotalUsd,
      retailEquivUsd,
      savingsFirstTripUsd: Math.max(0, retailEquivUsd - rentalTotalUsd),
      threeYearRentUsd,
      breakEvenTrips: Math.max(1, Math.ceil(retailEquivUsd / Math.max(1, rentalTotalUsd))),
      cancellationPolicy: "Free cancellation up to 24 hours before pickup.",
    };
  }

  /**
   * 预检预留请求是否合法（供站点弹窗与跨源写窗口共享同一份前置规则）。
   * @param {object} args - 预留请求参数。
   * @returns {string|null} 错误说明或 null。
   */
  problem(args = {}) {
    const quote = RentalStore.quoteBundle({ itemIds: args.itemIds, days: args.days });
    if (!quote.ok) return quote.reason;
    if (
      typeof args.expectedTotalUsd === "number" &&
      Math.abs(args.expectedTotalUsd - quote.rentalTotalUsd) > 0.01
    ) {
      return `Quoted rental fee changed from $${args.expectedTotalUsd} to $${quote.rentalTotalUsd}. Please re-quote first.`;
    }
    return null;
  }

  summaryLines(args = {}) {
    const quote = RentalStore.quoteBundle({ itemIds: args.itemIds, days: args.days });
    if (!quote.ok) return [quote.reason];
    return [
      `Bundle: ${quote.lines.map((l) => l.name).join(" + ")}`,
      `Duration: ${quote.days} days`,
      `Co-op Rental Fee: $${quote.rentalTotalUsd} USD (vs. $${quote.retailEquivUsd} retail purchase)`,
      `Refundable Co-op Deposit: $${quote.depositTotalUsd} USD (collected at hub)`,
      `Policy: ${quote.cancellationPolicy}`,
    ];
  }

  detailErrors(args = {}, details = {}) {
    const errors = {};
    const problem = this.problem(args);
    if (problem) errors.request = problem;
    if (!String(details.memberName || "").trim()) {
      errors.memberName = "Enter your full name for locker pickup verification.";
    }
    const email = String(details.email || "").trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Enter a valid contact email for the pickup locker code.";
    }
    if (!String(details.pickupDate || "").trim()) {
      errors.pickupDate = "Select a pickup date.";
    }
    return errors;
  }

  submit(args = {}, details = {}, idempotencyKey = "") {
    if (idempotencyKey && this.seenIdempotency.has(idempotencyKey)) {
      return this.seenIdempotency.get(idempotencyKey);
    }
    const quote = RentalStore.quoteBundle({ itemIds: args.itemIds, days: args.days });
    if (!quote.ok) {
      return { ok: false, reason: quote.reason };
    }
    const code = `GLP-${String(1000 + this.reservations.length + 1)}-${Math.floor(100 + Math.random() * 899)}`;
    const summary = `${quote.lines.map((l) => l.name).join(", ")} for ${quote.days} days (pickup ${details.pickupDate})`;
    const receiptPayload = JSON.stringify({
      code,
      items: args.itemIds,
      days: quote.days,
      rentalTotalUsd: quote.rentalTotalUsd,
      hub: quote.lines[0]?.hub || PICKUP_HUBS[0],
    });
    const record = {
      ok: true,
      reference: code,
      reservationCode: code,
      summary,
      rentalTotalUsd: quote.rentalTotalUsd,
      depositTotalUsd: quote.depositTotalUsd,
      pickupDate: details.pickupDate,
      hub: quote.lines[0]?.hub || PICKUP_HUBS[0],
      receiptDigest: simpleSyncDigest(receiptPayload),
      version: ++this.version,
    };
    this.reservations.unshift(record);
    if (idempotencyKey) {
      this.seenIdempotency.set(idempotencyKey, record);
    }
    return record;
  }
}
