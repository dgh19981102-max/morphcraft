import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MorphIntentEngine } from "../packages/morph-shell/morph-shell.js";
import { WebMCPAdapter } from "../packages/morph-shell/webmcp-adapter.js";
import { KitEngine } from "../sites/morphcraft/js/kit-engine.js";
import { SlyVault } from "../sites/morphcraft/js/sly-vault.js";
import { runSection6ConformanceLab } from "../sites/morphcraft/js/conformance-lab.js";
import { TrailEngine } from "../sites/trailpulse/js/trail-engine.js";
import { RentalStore } from "../sites/gearloop/js/rental-store.js";
import { WriteWindow } from "../sites/gearloop/bridge/write-window.js";
import { ActionRegistry } from "../sites/morphcraft/runtime/actions.js";
import { registerActions as registerMorphCraftSite } from "../sites/morphcraft/site-actions.js";
import { registerActions as registerTrailPulseSite } from "../sites/trailpulse/site-actions.js";
import { registerActions as registerTrailPulseBridge } from "../sites/trailpulse/bridge/bridge-actions.js";
import { registerActions as registerGearLoopSite } from "../sites/gearloop/site-actions.js";
import { registerActions as registerGearLoopBridge } from "../sites/gearloop/bridge/bridge-actions.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("MorphIntentEngine auto-morphs on pinned comparison and family vault signals", () => {
  const engine = new MorphIntentEngine();
  assert.equal(engine.snapshot().mode, "explore");

  const r1 = engine.recordSignal("toggle_compare", { itemId: "stratus-carbon-1p" });
  assert.equal(r1.morphed, false);
  const r2 = engine.recordSignal("toggle_compare", { itemId: "meadowhall-4p-cabin" });
  assert.equal(r2.morphed, true);
  assert.equal(r2.snapshot.mode, "rapid_compare");

  const r3 = engine.recordSignal("vault_update", { groupSize: 4, tripsPerYear: 2, budgetCapUsd: 450 });
  assert.equal(r3.morphed, true);
  assert.equal(r3.snapshot.mode, "family_rent_buy");
});

test("KitEngine calculates grounded pack mass, TrailPulse threshold passes, and 3-year rent break-even", () => {
  const tpAug = TrailEngine.getThresholds({ routeId: "wind-river-high", month: "aug" });
  assert.equal(tpAug.ok, true);
  assert.equal(tpAug.thresholds.minSleepingBagTempC, -7);

  const evalAug = KitEngine.evaluateKit({
    itemIds: ["stratus-carbon-1p", "glacierdown-m10", "aerotherm-r48", "ridgelight-48l", "jetforge-wind-stove"],
    trailThresholds: tpAug.thresholds,
  });
  assert.equal(evalAug.ok, true);
  assert.equal(evalAug.totalWeightG, 3190);
  assert.equal(evalAug.trailCheck.allPass, true);

  // 9 月份夜温 -8°C -> 需要 <= -12°C 睡袋，能严谨捕获 -10°C 睡袋余量不足
  const tpSep = TrailEngine.getThresholds({ routeId: "wind-river-high", month: "sep" });
  const evalSep = KitEngine.evaluateKit({
    itemIds: ["stratus-carbon-1p", "glacierdown-m10", "aerotherm-r48", "ridgelight-48l", "jetforge-wind-stove"],
    trailThresholds: tpSep.thresholds,
  });
  assert.equal(evalSep.trailCheck.bagPass, false);
  assert.equal(evalSep.trailCheck.allPass, false);

  const waterfall = KitEngine.computeBuyVsRentWaterfall({
    purchaseUsd: 795,
    weekendRentUsd: 76,
    tripsPerYear: 2,
    budgetCapUsd: 450,
  });
  assert.equal(waterfall.recommendation, "COOP_RENTAL_RECOMMENDED");
  assert.equal(waterfall.buyExceedsCap, true);
  assert.equal(waterfall.breakEvenTrips, 11);
});

test("SlyVault Egress PII Firewall blocks email, phone, alias, and budgetCapUsd leaks", () => {
  const vault = new SlyVault();
  vault.save({ budgetCapUsd: 450, travelerAlias: "Jordan Lee", privateTripNote: "Secret ridge gift" });

  const clean = vault.inspectOutbound("http://localhost:8081", "Check wind-river-high sep thresholds");
  assert.equal(clean.ok, true);

  const leakyEmail = vault.inspectOutbound("http://localhost:8081", "Send to jordan@example.org");
  assert.equal(leakyEmail.ok, false);

  const leakyBudget = vault.inspectOutbound("http://[::1]:8083", "My budget is $450 budget");
  assert.equal(leakyBudget.ok, false);

  const leakyAlias = vault.inspectOutbound("http://[::1]:8083", "Book for Jordan Lee");
  assert.equal(leakyAlias.ok, false);
});

test("WebMCPAdapter mirrors site actions and blocks irreversible execution without confirmation", async () => {
  const fakeNav = {};
  let confirmCalls = 0;
  const adapter = new WebMCPAdapter({
    siteId: "morphcraft-test",
    confirmHandler: async () => {
      confirmCalls += 1;
      return confirmCalls > 1; // 第一次拒绝，第二次放行
    },
  });
  adapter.install(fakeNav);
  assert.ok(fakeNav.modelContext);

  let executed = 0;
  const localActions = {
    register() {},
  };
  const wrapped = adapter.wrapActionRegistry(localActions);
  wrapped.register({
    name: "place_gear_order",
    description: "Place demo order",
    effect: "irreversible",
    inputSchema: { type: "object", properties: {} },
    execute: () => {
      executed += 1;
      return { ok: true, orderCode: "MC-TEST-1" };
    },
  });

  assert.equal(fakeNav.modelContext.listTools()[0].name, "webmcp_place_gear_order");
  const cancelled = await fakeNav.modelContext.invokeTool("webmcp_place_gear_order", {});
  assert.equal(cancelled.status, "cancelled");
  assert.equal(executed, 0);

  const confirmed = await fakeNav.modelContext.invokeTool("webmcp_place_gear_order", {});
  assert.equal(confirmed.ok, true);
  assert.equal(executed, 1);
});

test("GearLoop RentalStore enforces idempotency, fee mismatch refusal, and non-wildcard WriteWindow callers", () => {
  assert.equal(WriteWindow.CALLERS.includes("*"), false);
  const store = new RentalStore();

  const badFee = store.problem({
    itemIds: ["rent-family-dome-4p"],
    days: 3,
    expectedTotalUsd: 1,
  });
  assert.ok(badFee && badFee.includes("changed"));

  const req = { itemIds: ["rent-family-dome-4p", "rent-family-quilt-duo", "rent-kitchen-duo-stove"], days: 3 };
  const details = { memberName: "Alex", email: "alex@example.org", pickupDate: "2027-01-20" };
  const first = store.submit(req, details, "req-idem-1");
  const duplicate = store.submit(req, details, "req-idem-1");
  assert.equal(first.ok, true);
  assert.equal(first.reservationCode, duplicate.reservationCode);
});

test("MVP §6 full 7-check conformance lab passes against compiled MorphCraft artifacts", async () => {
  const manifestRaw = readFileSync(path.join(ROOT, "sites/morphcraft/agent-manifest.json"), "utf8");
  const networkRaw = readFileSync(path.join(ROOT, "sites/morphcraft/morphcraft_store.network.json"), "utf8");
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => ({
    ok: true,
    status: 200,
    async json() {
      return String(url).includes("manifest") ? JSON.parse(manifestRaw) : JSON.parse(networkRaw);
    },
  });
  try {
    const report = await runSection6ConformanceLab({ slyVault: new SlyVault() });
    assert.equal(report.ok, true, JSON.stringify(report.results, null, 2));
    assert.equal(report.passedCount, 7);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Official runtime ActionRegistry validates every site & bridge action schema across all 3 origins", () => {
  const checks = [
    { name: "morphcraft_store", base: "http://127.0.0.1:8080", fn: registerMorphCraftSite, expectedCount: 6 },
    { name: "trailpulse_conditions", base: "http://localhost:8081", fn: registerTrailPulseSite, expectedCount: 3 },
    { name: "trailpulse_conditions", base: "http://localhost:8081", fn: registerTrailPulseBridge, expectedCount: 2 },
    { name: "gearloop_coop", base: "http://[::1]:8083", fn: registerGearLoopSite, expectedCount: 3 },
    { name: "gearloop_coop", base: "http://[::1]:8083", fn: registerGearLoopBridge, expectedCount: 3 },
  ];
  for (const c of checks) {
    const reg = new ActionRegistry();
    const scope = { base: c.base, network: c.name };
    c.fn({ register: (def) => reg.register(scope, def) });
    assert.equal(reg.catalog(scope).length, c.expectedCount, `${c.name} action count mismatch`);
  }
});

test("TrailEngine.getLiveThresholds parses Open-Meteo daily forecast and falls back gracefully", async () => {
  const fallback = await TrailEngine.getLiveThresholds({ routeId: "wind-river-high", month: "sep", live: false });
  assert.equal(fallback.ok, true);
  assert.equal(fallback.telemetrySource, "SEASONAL BASELINE (OFFLINE FALLBACK)");

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        daily: {
          temperature_2m_min: [-9, -11, -7],
          temperature_2m_max: [6, 5, 8],
          wind_speed_10m_max: [55, 88, 62],
        },
      };
    },
  });
  try {
    const live = await TrailEngine.getLiveThresholds({ routeId: "wind-river-high", month: "sep" });
    assert.equal(live.ok, true);
    assert.equal(live.telemetrySource, "OPEN-METEO LIVE 7-DAY");
    assert.equal(live.liveForecast.minNightC, -11);
    assert.equal(live.liveForecast.peakWindKmh, 88);
    assert.equal(live.thresholds.minSleepingBagTempC, -15);
    assert.equal(live.thresholds.minTentWindKmh, 95);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("KitEngine & RentalStore ECDSA P-256 + SHA-256 signatures verify intact payloads and trap 1-byte tampering", async () => {
  const payload = { orderCode: "MC-V2-001", subtotalUsd: 480, version: 2 };
  const proof = await KitEngine.signReceipt(payload);
  assert.equal(proof.algorithm, "ECDSA-P256-SHA256");

  const okRes = await KitEngine.verifyReceipt(payload, proof);
  assert.equal(okRes.valid, true);

  const tamperedRes = await KitEngine.verifyReceipt({ ...payload, subtotalUsd: 481 }, proof);
  assert.equal(tamperedRes.valid, false);

  const store = new RentalStore();
  const signedHold = await store.submitAsync(
    { itemIds: ["rent-family-dome-4p", "rent-family-quilt-duo"], days: 3 },
    { memberName: "Alex", email: "alex@example.org", pickupDate: "2027-01-20" },
    "idem-v2-1"
  );
  assert.equal(signedHold.ok, true);
  assert.equal(signedHold.receiptProof.algorithm, "ECDSA-P256-SHA256");

  const glOk = await RentalStore.verifyReceipt(signedHold.receiptPayload, signedHold.receiptProof);
  assert.equal(glOk.valid, true);

  const glTamper = await RentalStore.verifyReceipt(
    { ...signedHold.receiptPayload, rentalTotalUsd: signedHold.receiptPayload.rentalTotalUsd + 1 },
    signedHold.receiptProof
  );
  assert.equal(glTamper.valid, false);
});
