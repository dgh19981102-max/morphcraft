/**
 * MorphCraft — 确定性装备工程、财务回本与加密回执引擎
 */
import { GEAR_CATALOG } from "./gear-data.js";

export class KitEngine {
  static gearIds() {
    return GEAR_CATALOG.map((item) => item.id);
  }

  /**
   * 计算给定装备组合的总克重、总采购价、最低温标与最高抗风能力，
   * 并在传入 TrailPulse 阈值时生成逐项安全余量对比。
   * @param {object} args - 含 itemIds, optional trailThresholds。
   * @returns {object} 确定性工程评估结果。
   */
  static evaluateKit(args = {}) {
    const ids = Array.isArray(args.itemIds) && args.itemIds.length
      ? args.itemIds
      : ["stratus-carbon-1p", "glacierdown-m10", "aerotherm-r48", "ridgelight-48l", "jetforge-wind-stove"];

    const items = [];
    for (const id of ids) {
      const found = GEAR_CATALOG.find((g) => g.id === id);
      if (!found) {
        return { ok: false, field: "itemIds", reason: `Unknown gear item "${id}".` };
      }
      items.push(found);
    }

    const totalWeightG = items.reduce((s, x) => s + x.weightG, 0);
    const totalPurchaseUsd = items.reduce((s, x) => s + x.priceUsd, 0);
    const sleepBag = items.find((i) => i.category === "sleep");
    const pad = items.find((i) => i.category === "pad");
    const shelter = items.find((i) => i.category === "shelter");

    const kitSpecs = {
      bagTempC: sleepBag ? sleepBag.tempRatingC : null,
      padRValue: pad ? pad.rValue : 0,
      tentWindKmh: shelter ? shelter.windRatingKmh : null,
    };

    let trailCheck = null;
    if (args.trailThresholds && typeof args.trailThresholds === "object") {
      const t = args.trailThresholds;
      const bagPass =
        kitSpecs.bagTempC !== null && typeof t.minSleepingBagTempC === "number"
          ? kitSpecs.bagTempC <= t.minSleepingBagTempC
          : null;
      const padPass =
        typeof t.minPadRValue === "number"
          ? kitSpecs.padRValue >= t.minPadRValue
          : null;
      const windPass =
        kitSpecs.tentWindKmh !== null && typeof t.minTentWindKmh === "number"
          ? kitSpecs.tentWindKmh >= t.minTentWindKmh
          : null;
      const weightPass =
        typeof t.targetPackBaseG === "number"
          ? totalWeightG <= t.targetPackBaseG
          : null;

      trailCheck = {
        bagPass,
        padPass,
        windPass,
        weightPass,
        allPass: [bagPass, padPass, windPass, weightPass]
          .filter((v) => v !== null)
          .every(Boolean),
      };
    }

    return {
      ok: true,
      itemCount: items.length,
      items: items.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        weightG: i.weightG,
        priceUsd: i.priceUsd,
        rentEquivalentId: i.rentEquivalentId,
      })),
      totalWeightG,
      totalWeightKg: Number((totalWeightG / 1000).toFixed(2)),
      totalPurchaseUsd,
      kitSpecs,
      trailCheck,
    };
  }

  /**
   * 在浏览器本地计算 1 年、2 年、3 年“购买 vs. GearLoop 合作社租借”的资金曲线。
   * @param {object} params - purchaseUsd, weekendRentUsd, tripsPerYear, budgetCapUsd。
   * @returns {object} 瀑布对比数据与理性推荐建议。
   */
  static computeBuyVsRentWaterfall({
    purchaseUsd = 795,
    weekendRentUsd = 76,
    tripsPerYear = 2,
    budgetCapUsd = 450,
  }) {
    const cleanTrips = Math.max(1, Math.min(20, Number(tripsPerYear) || 2));
    const years = [1, 2, 3].map((yr) => {
      const cumulativeTrips = yr * cleanTrips;
      const rentCumulativeUsd = cumulativeTrips * weekendRentUsd;
      const buyCumulativeUsd = purchaseUsd;
      return {
        year: yr,
        cumulativeTrips,
        buyCumulativeUsd,
        rentCumulativeUsd,
        netSavingsByRentingUsd: buyCumulativeUsd - rentCumulativeUsd,
      };
    });
    const breakEvenTrips = Math.max(1, Math.ceil(purchaseUsd / Math.max(1, weekendRentUsd)));
    const firstYearRent = years[0].rentCumulativeUsd;
    const buyExceedsCap = purchaseUsd > budgetCapUsd;
    const recommendation =
      buyExceedsCap || years[1].rentCumulativeUsd < purchaseUsd
        ? "COOP_RENTAL_RECOMMENDED"
        : "PURCHASE_PAYS_OFF";

    return {
      purchaseUsd,
      weekendRentUsd,
      tripsPerYear: cleanTrips,
      budgetCapUsd,
      breakEvenTrips,
      firstYearRent,
      buyExceedsCap,
      recommendation,
      years,
    };
  }

  /**
   * 使用浏览器 Web Crypto API 生成标准 SHA-256 订单摘要；在极简单元测试环境中降级为确定性摘要。
   * @param {object} payload - 需要签章的结构化订单载体。
   * @returns {Promise<string>} 64 位十六进制 SHA-256 摘要。
   */
  static async sha256Hex(payload) {
    const text = typeof payload === "string" ? payload : JSON.stringify(payload);
    const subtle = typeof crypto !== "undefined" ? crypto.subtle : null;
    if (subtle && typeof TextEncoder !== "undefined") {
      const buf = await subtle.digest("SHA-256", new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `fallback-${(hash >>> 0).toString(16).padStart(8, "0")}`;
  }
}
