/**
 * GearLoop Co-op — 纯业务租借报价、幂等预留与真 Web Crypto ECDSA P-256 签章引擎 (无 DOM 依赖)
 */
import { PICKUP_HUBS, RENTAL_ITEMS } from "./rental-data.js";

function toB64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromB64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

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
  static _keyPairPromise = null;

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
        return { ok: false, field: "itemIds", reason: `Unknown rental item "${id}".` };
      }
      if (item.stock < 1) {
        return { ok: false, field: "itemIds", reason: `${item.name} is temporarily out of stock.` };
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
    return {
      ok: true,
      siteName: "GearLoop Co-op",
      days,
      lines,
      rentalTotalUsd,
      depositTotalUsd,
      retailEquivUsd,
      savingsFirstTripUsd: Math.max(0, retailEquivUsd - rentalTotalUsd),
      threeYearRentUsd: rentalTotalUsd * tripsPerYear * 3,
      breakEvenTrips: Math.max(1, Math.ceil(retailEquivUsd / Math.max(1, rentalTotalUsd))),
      cancellationPolicy: "Free cancellation up to 24 hours before pickup.",
    };
  }

  static async getSigningKeys() {
    const subtle = typeof crypto !== "undefined" ? crypto.subtle : null;
    if (!subtle) return null;
    if (!RentalStore._keyPairPromise) {
      RentalStore._keyPairPromise = subtle.generateKey(
        { name: "ECDSA", namedCurve: "P-256" },
        true,
        ["sign", "verify"]
      );
    }
    return RentalStore._keyPairPromise;
  }

  /**
   * 为回执载荷生成 Web Crypto SHA-256 摘要 + ECDSA P-256 非对称数字签名。
   */
  static async signReceipt(payloadObj) {
    const canonical = JSON.stringify(payloadObj);
    const subtle = typeof crypto !== "undefined" ? crypto.subtle : null;
    if (!subtle || typeof TextEncoder === "undefined") {
      return {
        algorithm: "SYNC-FALLBACK",
        sha256Hex: simpleSyncDigest(canonical),
        signatureB64: "",
        publicJwk: null,
        canonicalPayload: canonical,
      };
    }
    const bytes = new TextEncoder().encode(canonical);
    const hashBuf = await subtle.digest("SHA-256", bytes);
    const sha256Hex = [...new Uint8Array(hashBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");

    const keys = await RentalStore.getSigningKeys();
    const sigBuf = await subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      keys.privateKey,
      bytes
    );
    const publicJwk = await subtle.exportKey("jwk", keys.publicKey);
    return {
      algorithm: "ECDSA-P256-SHA256",
      sha256Hex,
      signatureB64: toB64(new Uint8Array(sigBuf)),
      publicJwk,
      canonicalPayload: canonical,
    };
  }

  /**
   * 在任何接收方浏览器中使用公钥 JWK 独立验签并检测 1 字节篡改。
   */
  static async verifyReceipt(payloadObj, proof) {
    const canonical = typeof payloadObj === "string" ? payloadObj : JSON.stringify(payloadObj);
    const subtle = typeof crypto !== "undefined" ? crypto.subtle : null;
    if (!subtle || !proof?.publicJwk || !proof?.signatureB64) {
      return { valid: false, recomputedSha256: "", reason: "Missing Web Crypto publicJwk or signature." };
    }
    const bytes = new TextEncoder().encode(canonical);
    const hashBuf = await subtle.digest("SHA-256", bytes);
    const recomputedSha256 = [...new Uint8Array(hashBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const pubKey = await subtle.importKey(
      "jwk",
      proof.publicJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
    const valid = await subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pubKey,
      fromB64(proof.signatureB64),
      bytes
    );
    return {
      valid: valid && recomputedSha256 === proof.sha256Hex,
      recomputedSha256,
      reason:
        valid && recomputedSha256 === proof.sha256Hex
          ? "ECDSA P-256 signature & SHA-256 digest verified."
          : "TAMPER DETECTED: Payload hash or ECDSA signature does not match.",
    };
  }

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

  _buildBaseRecord(args = {}, details = {}, idempotencyKey = "") {
    if (idempotencyKey && this.seenIdempotency.has(idempotencyKey)) {
      return { cached: true, record: this.seenIdempotency.get(idempotencyKey) };
    }
    const quote = RentalStore.quoteBundle({ itemIds: args.itemIds, days: args.days });
    if (!quote.ok) {
      return { cached: true, record: { ok: false, reason: quote.reason } };
    }
    const code = `GLP-${String(1000 + this.reservations.length + 1)}-${Math.floor(100 + Math.random() * 899)}`;
    const summary = `${quote.lines.map((l) => l.name).join(", ")} for ${quote.days} days (pickup ${details.pickupDate})`;
    const canonicalObj = {
      code,
      items: args.itemIds,
      days: quote.days,
      rentalTotalUsd: quote.rentalTotalUsd,
      hub: quote.lines[0]?.hub || PICKUP_HUBS[0],
    };
    const record = {
      ok: true,
      reference: code,
      reservationCode: code,
      summary,
      rentalTotalUsd: quote.rentalTotalUsd,
      depositTotalUsd: quote.depositUsd || quote.depositTotalUsd,
      pickupDate: details.pickupDate,
      hub: canonicalObj.hub,
      receiptPayload: canonicalObj,
      receiptDigest: simpleSyncDigest(JSON.stringify(canonicalObj)),
      version: ++this.version,
    };
    return { cached: false, record, canonicalObj };
  }

  submit(args = {}, details = {}, idempotencyKey = "") {
    const built = this._buildBaseRecord(args, details, idempotencyKey);
    if (built.cached) return built.record;
    this.reservations.unshift(built.record);
    if (idempotencyKey) this.seenIdempotency.set(idempotencyKey, built.record);
    return built.record;
  }

  async submitAsync(args = {}, details = {}, idempotencyKey = "") {
    const built = this._buildBaseRecord(args, details, idempotencyKey);
    if (built.cached) return built.record;
    const proof = await RentalStore.signReceipt(built.canonicalObj);
    const signedRecord = {
      ...built.record,
      receiptDigest: proof.sha256Hex,
      receiptProof: proof,
    };
    this.reservations.unshift(signedRecord);
    if (idempotencyKey) this.seenIdempotency.set(idempotencyKey, signedRecord);
    return signedRecord;
  }
}
