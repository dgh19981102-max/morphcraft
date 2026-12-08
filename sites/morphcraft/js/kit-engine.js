/**
 * MorphCraft — 确定性装备工程、财务回本与 Web Crypto ECDSA P-256 签章引擎
 */
import { GEAR_CATALOG } from "./gear-data.js";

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

export class KitEngine {
  static _keyPairPromise = null;

  static gearIds() {
    return GEAR_CATALOG.map((item) => item.id);
  }

  static evaluateKit(args = {}) {
    const ids =
      Array.isArray(args.itemIds) && args.itemIds.length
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
        typeof t.minPadRValue === "number" ? kitSpecs.padRValue >= t.minPadRValue : null;
      const windPass =
        kitSpecs.tentWindKmh !== null && typeof t.minTentWindKmh === "number"
          ? kitSpecs.tentWindKmh >= t.minTentWindKmh
          : null;
      const weightPass =
        typeof t.targetPackBaseG === "number" ? totalWeightG <= t.targetPackBaseG : null;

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

  static async _getKeyPair() {
    const subtle = typeof crypto !== "undefined" ? crypto.subtle : null;
    if (!subtle) return null;
    if (!KitEngine._keyPairPromise) {
      KitEngine._keyPairPromise = subtle.generateKey(
        { name: "ECDSA", namedCurve: "P-256" },
        true,
        ["sign", "verify"]
      );
    }
    return KitEngine._keyPairPromise;
  }

  static async signReceipt(payloadObj) {
    const canonical = JSON.stringify(payloadObj);
    const sha256Hex = await KitEngine.sha256Hex(canonical);
    const subtle = typeof crypto !== "undefined" ? crypto.subtle : null;
    if (!subtle || typeof TextEncoder === "undefined") {
      return { algorithm: "SHA256-ONLY", sha256Hex, signatureB64: "", publicJwk: null };
    }
    const keys = await KitEngine._getKeyPair();
    const bytes = new TextEncoder().encode(canonical);
    const sigBuf = await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.privateKey, bytes);
    const publicJwk = await subtle.exportKey("jwk", keys.publicKey);
    return {
      algorithm: "ECDSA-P256-SHA256",
      sha256Hex,
      signatureB64: toB64(new Uint8Array(sigBuf)),
      publicJwk,
    };
  }

  static async verifyReceipt(payloadObj, proof) {
    const canonical = typeof payloadObj === "string" ? payloadObj : JSON.stringify(payloadObj);
    const recomputedSha256 = await KitEngine.sha256Hex(canonical);
    const subtle = typeof crypto !== "undefined" ? crypto.subtle : null;
    if (!subtle || !proof?.publicJwk || !proof?.signatureB64) {
      return { valid: false, recomputedSha256, reason: "ECDSA signature unavailable." };
    }
    const bytes = new TextEncoder().encode(canonical);
    const pubKey = await subtle.importKey(
      "jwk",
      proof.publicJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
    const sigValid = await subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pubKey,
      fromB64(proof.signatureB64),
      bytes
    );
    const valid = sigValid && recomputedSha256 === proof.sha256Hex;
    return {
      valid,
      recomputedSha256,
      reason: valid
        ? "VERIFIED: ECDSA P-256 signature & SHA-256 hash match intact."
        : `TAMPER DETECTED: SHA-256 & ECDSA signature mismatch (recomputed ${recomputedSha256.slice(0, 14)}… != ${String(proof.sha256Hex).slice(0, 14)}…).`,
    };
  }
}
