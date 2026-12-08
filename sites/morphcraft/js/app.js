/**
 * MorphCraft v2 — 全局活网页主控制器 (View Transitions + ECDSA P-256 + WebMCP Live Runner + Live 3-Origin Topology)
 */
import { GEAR_CATALOG } from "./gear-data.js";
import { KitEngine } from "./kit-engine.js";
import { SlyVault } from "./sly-vault.js";
import { FederatedBridgeClient, installActionWindowPrompt } from "./bridge-client.js";
import { renderGearGridHtml, renderMorphCanvasHtml, renderTopologyStripHtml } from "./morph-renderers.js";
import { runSection6ConformanceLab } from "./conformance-lab.js";
import { MorphIntentEngine, registerMorphBadgeElement } from "./vendor/morph-shell.js";
import { getSharedWebMCPAdapter } from "./vendor/webmcp-adapter.js";
import { PEER_ENDPOINTS } from "./peer-config.js";

class MorphCraftPage {
  constructor() {
    this.vault = new SlyVault();
    const initialPrivate = this.vault.getPrivateSnapshot();
    this.morphEngine = new MorphIntentEngine({
      mode: "explore",
      groupSize: initialPrivate.groupSize,
      tripsPerYear: initialPrivate.tripsPerYear,
      budgetCapUsd: initialPrivate.budgetCapUsd,
    });
    this.bridge = new FederatedBridgeClient(this.vault, () => this.renderXRay());
    this.categoryFilter = "";
    this.cart = [];
    this.cartVersion = 1;
    this.orders = [];
    this.trailResult = null;
    this.gearloopQuote = null;
    this.gearloopHold = null;
    this.focusedScatterId = "";
    this.showAllInMorph = false;
    this.orderVerifyState = null;
    this.holdVerifyMsg = "";
    this.webmcpLiveOutput = "";
    this.conformanceReport = null;
    this.lastAlert = "";
    this.mounted = false;
  }

  init() {
    this.mounted = true;
    installActionWindowPrompt();
    registerMorphBadgeElement();
    const adapter = getSharedWebMCPAdapter({ siteId: "morphcraft" });
    adapter.install();
    adapter.subscribe(() => this.renderXRay());

    this.bindStaticControls();
    this.render();
  }

  renderWithTransition() {
    if (
      this.mounted &&
      typeof document !== "undefined" &&
      typeof document.startViewTransition === "function"
    ) {
      document.startViewTransition(() => this.render());
    } else if (this.mounted) {
      this.render();
    }
  }

  bindStaticControls() {
    document.querySelector("#mc-btn-scenario-alpine")?.addEventListener("click", () => {
      this.showAllInMorph = false;
      this.vault.save({ groupSize: 1, tripsPerYear: 6 });
      this.applyMorphMode({
        mode: "ultralight_alpine",
        source: "scenario_solo_alpine",
        rationale:
          "Morphed globally into Ultralight Alpine Lab: heavy car-camping SKUs collapsed, interactive scatter & mass bar mounted.",
        groupSize: 1,
        tripsPerYear: 6,
      });
    });

    document.querySelector("#mc-btn-scenario-family")?.addEventListener("click", () => {
      this.showAllInMorph = false;
      this.vault.save({ groupSize: 4, tripsPerYear: 2 });
      this.applyMorphMode({
        mode: "family_rent_buy",
        source: "scenario_family_rent_buy",
        rationale:
          "Morphed globally into Family Rent-vs-Buy Workbench: catalog converted to dual Buy/Rent comparison cards against sealed sly_data cap.",
        groupSize: 4,
        tripsPerYear: 2,
      });
    });

    document.querySelector("#mc-btn-scenario-compare")?.addEventListener("click", () => {
      this.showAllInMorph = false;
      if (this.morphEngine.signals.comparedIds.length < 2) {
        this.morphEngine.signals.comparedIds = ["stratus-carbon-1p", "meadowhall-4p-cabin", "glacierdown-m10"];
      }
      this.applyMorphMode({
        mode: "rapid_compare",
        source: "scenario_rapid_compare",
        rationale: "Morphed globally into WCAG AAA High-Contrast Spec Matrix with redundant grid collapsed.",
      });
    });

    document.querySelector("#mc-btn-scenario-reset")?.addEventListener("click", () => {
      this.showAllInMorph = false;
      this.applyMorphMode({
        mode: "explore",
        source: "user_reset",
        rationale: "Restored full 8-item Alpine Editorial Studio while preserving cart and local vault.",
      });
    });

    document.querySelector("#mc-cat-filter")?.addEventListener("change", (e) => {
      this.categoryFilter = e.target.value;
      this.morphEngine.recordSignal("alpine_filter", { isAlpine: this.categoryFilter === "shelter" });
      this.render();
    });

    document.querySelector("#mc-btn-sort-weight")?.addEventListener("click", () => {
      const res = this.morphEngine.recordSignal("weight_sort", { isAlpine: true });
      this.lastAlert = res.morphed
        ? `Auto-morphed! ${res.snapshot.rationale}`
        : "Sorted lightly — click once more to auto-morph into Ultralight Alpine Lab.";
      this.renderWithTransition();
    });

    document.querySelector("#mc-vault-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const budgetCapUsd = Number(document.querySelector("#mc-vault-budget")?.value || 450);
      const groupSize = Number(document.querySelector("#mc-vault-group")?.value || 1);
      const tripsPerYear = Number(document.querySelector("#mc-vault-trips")?.value || 2);
      const travelerAlias = document.querySelector("#mc-vault-alias")?.value || "";
      const privateTripNote = document.querySelector("#mc-vault-note")?.value || "";
      this.vault.save({ budgetCapUsd, groupSize, tripsPerYear, travelerAlias, privateTripNote });
      const res = this.morphEngine.recordSignal("vault_update", { budgetCapUsd, groupSize, tripsPerYear });
      this.lastAlert = res.morphed
        ? `Vault updated (stayed local) · ${res.snapshot.rationale}`
        : "Private sly_data updated in browser memory only (0 bytes sent externally).";
      this.renderWithTransition();
    });

    document.querySelector("#mc-btn-test-leak")?.addEventListener("click", async () => {
      const priv = this.vault.getPrivateSnapshot();
      const simulatedLeak = `Check trails for ${priv.travelerAlias || "Jordan"} budget $${priv.budgetCapUsd} budget email alex@example.org`;
      const outcome = await this.bridge.callPeerBridge({
        peerKey: "trailpulse",
        actionName: "get_trail_thresholds",
        args: { routeId: "wind-river-high", month: "sep" },
        requestText: simulatedLeak,
      });
      this.lastAlert = outcome.reason;
      this.render();
    });

    document.querySelector("#mc-checkout-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const customerName = document.querySelector("#mc-order-name")?.value || "";
      const customerEmail = document.querySelector("#mc-order-email")?.value || "";
      const receipt = await this.placeGearOrder({
        customerName,
        customerEmail,
        expectedVersion: this.cartVersion,
      });
      this.lastAlert = receipt.ok
        ? `Order ${receipt.orderCode} ECDSA-P256 signed locally (${receipt.receiptHash.slice(0, 16)}…).`
        : receipt.reason;
      this.render();
    });

    document.querySelector("#mc-btn-toggle-xray")?.addEventListener("click", () => {
      const panel = document.querySelector("#mc-xray-drawer");
      if (panel) {
        panel.hidden = !panel.hidden;
        if (!panel.hidden) this.renderXRay();
      }
    });

    document.querySelector("#mc-btn-run-s6")?.addEventListener("click", async () => {
      this.conformanceReport = await runSection6ConformanceLab({
        slyVault: this.vault,
        peerManifest: this.trailResult ? PEER_ENDPOINTS.trailpulse : null,
      });
      this.renderXRay();
    });

    document.querySelector("#mc-btn-webmcp-morph")?.addEventListener("click", async () => {
      try {
        const res = await navigator.modelContext.invokeTool("webmcp_apply_morph_mode", {
          mode: "ultralight_alpine",
          rationale: "Triggered live through W3C WebMCP navigator.modelContext.invokeTool()",
        });
        this.webmcpLiveOutput = `webmcp_apply_morph_mode -> OK (morphed to "${res.mode}")`;
      } catch (err) {
        this.webmcpLiveOutput = `WebMCP Error: ${err.message}`;
      }
      this.renderXRay();
    });

    document.querySelector("#mc-btn-webmcp-gate")?.addEventListener("click", async () => {
      try {
        const res = await navigator.modelContext.invokeTool("webmcp_place_gear_order", {
          customerName: "Gate Probe",
          customerEmail: "probe@example.org",
          expectedVersion: this.cartVersion,
        });
        this.webmcpLiveOutput = `webmcp_place_gear_order [irreversible] -> ${res.status || "refused"}: ${res.reason}`;
      } catch (err) {
        this.webmcpLiveOutput = `WebMCP Gate Refused: ${err.message}`;
      }
      this.renderXRay();
    });
  }

  getStoreState() {
    const morph = this.morphEngine.snapshot();
    const cartSubtotalUsd = this.cart.reduce((s, row) => s + row.subtotalUsd, 0);
    const totalWeightG = this.cart.reduce((s, row) => s + row.weightG * row.quantity, 0);
    return {
      ok: true,
      siteName: "MorphCraft",
      morphMode: morph.mode,
      morphRationale: morph.rationale,
      comparedIds: morph.comparedIds,
      categoryFilter: this.categoryFilter,
      catalog: GEAR_CATALOG.map((g) => ({
        id: g.id,
        name: g.name,
        category: g.category,
        style: g.style,
        weightG: g.weightG,
        tempRatingC: g.tempRatingC,
        rValue: g.rValue,
        windRatingKmh: g.windRatingKmh,
        capacity: g.capacity,
        priceUsd: g.priceUsd,
        rentEquivalentId: g.rentEquivalentId,
      })),
      cart: this.cart.map((c) => ({ ...c })),
      cartVersion: this.cartVersion,
      cartSubtotalUsd,
      cartWeightG: totalWeightG,
      latestOrder: this.orders[0] || null,
      peerUrls: {
        trailpulse: PEER_ENDPOINTS.trailpulse.networkUrl,
        gearloop: PEER_ENDPOINTS.gearloop.networkUrl,
      },
      privacyNote: "Visitor budget cap and personal notes stay sealed in browser-local sly_data.",
    };
  }

  applyMorphMode(args = {}) {
    try {
      if (typeof args.categoryFilter === "string") {
        this.categoryFilter = args.categoryFilter;
      }
      const snap = this.morphEngine.applyMode(args.mode, {
        source: args.source || "agent_tool",
        rationale: args.rationale,
        groupSize: args.groupSize,
        tripsPerYear: args.tripsPerYear,
      });
      this.renderWithTransition();
      return { ok: true, ...snap };
    } catch (err) {
      return { ok: false, reason: String(err.message || err) };
    }
  }

  evaluateKit(args = {}) {
    const evalRes = KitEngine.evaluateKit({
      itemIds: args.itemIds || (this.cart.length ? this.cart.map((c) => c.id) : undefined),
      trailThresholds: args.trailThresholds || this.trailResult?.thresholds,
    });
    if (!evalRes.ok) return evalRes;

    const priv = this.vault.getPrivateSnapshot();
    const waterfall = KitEngine.computeBuyVsRentWaterfall({
      purchaseUsd: evalRes.totalPurchaseUsd,
      weekendRentUsd: this.gearloopQuote?.rentalTotalUsd || Math.round(evalRes.totalPurchaseUsd * 0.11),
      tripsPerYear: args.tripsPerYear || priv.tripsPerYear,
      budgetCapUsd: priv.budgetCapUsd,
    });
    return {
      ...evalRes,
      buyVsRentVerdict: waterfall.recommendation,
      breakEvenTrips: waterfall.breakEvenTrips,
      firstYearRentUsd: waterfall.firstYearRent,
      exceedsSealedLocalBudget: waterfall.buyExceedsCap,
    };
  }

  getPrivacyAudit() {
    const adapter = getSharedWebMCPAdapter({ siteId: "morphcraft" });
    return {
      ...this.vault.getNonSecretAudit(),
      webmcpToolCount: adapter.listTools().length,
      consentEvents: this.bridge.consentLog.length,
    };
  }

  addToCart(id, quantity = 1) {
    const item = GEAR_CATALOG.find((g) => g.id === id);
    if (!item) {
      return { ok: false, field: "id", reason: `Unknown gear item "${id}".` };
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      return { ok: false, field: "quantity", reason: "Quantity must be an integer between 1 and 20." };
    }
    const existing = this.cart.find((c) => c.id === id);
    if (existing) {
      existing.quantity = Math.min(20, existing.quantity + qty);
      existing.subtotalUsd = existing.quantity * item.priceUsd;
    } else {
      this.cart.push({
        id: item.id,
        name: item.name,
        priceUsd: item.priceUsd,
        weightG: item.weightG,
        quantity: qty,
        subtotalUsd: qty * item.priceUsd,
      });
    }
    this.cartVersion += 1;
    if (this.mounted) this.render();
    return this.getStoreState();
  }

  checkOrder(args = {}) {
    if (!this.cart.length) {
      return { ok: false, reason: "Your kit cart is empty. Add at least one gear item first." };
    }
    if (typeof args.expectedVersion === "number" && args.expectedVersion !== this.cartVersion) {
      return {
        ok: false,
        reason: `Kit cart changed (current version ${this.cartVersion}, expected ${args.expectedVersion}). Read store state again before placing order.`,
      };
    }
    if (!String(args.customerName || "").trim()) {
      return { ok: false, reason: "Provide recipient name before confirming order." };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(args.customerEmail || "").trim())) {
      return { ok: false, reason: "Provide a valid email address for the receipt." };
    }
    const subtotalUsd = this.cart.reduce((s, r) => s + r.subtotalUsd, 0);
    const totalWeightG = this.cart.reduce((s, r) => s + r.weightG * r.quantity, 0);
    return {
      ok: true,
      itemsSummary: this.cart.map((c) => `${c.quantity}x ${c.name}`).join(", "),
      subtotalUsd,
      totalWeightG,
      version: this.cartVersion,
    };
  }

  async placeGearOrder(args = {}) {
    const check = this.checkOrder(args);
    if (!check.ok) return check;
    const orderCode = `MC-${String(400 + this.orders.length + 1)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const canonicalPayload = {
      orderCode,
      items: this.cart.map((c) => ({ id: c.id, qty: c.quantity })),
      subtotalUsd: check.subtotalUsd,
      version: this.cartVersion,
    };
    const proof = await KitEngine.signReceipt(canonicalPayload);
    const order = {
      ok: true,
      orderCode,
      itemsSummary: check.itemsSummary,
      subtotalUsd: check.subtotalUsd,
      totalWeightG: check.totalWeightG,
      receiptPayload: canonicalPayload,
      receiptHash: proof.sha256Hex,
      receiptProof: proof,
      createdAt: new Date().toISOString(),
      note: "Demo order stored strictly in browser tab memory (ECDSA P-256 signed).",
    };
    this.orders.unshift(order);
    this.orderVerifyState = null;
    this.cart = [];
    this.cartVersion += 1;
    if (this.mounted) this.render();
    return order;
  }

  async triggerTrailPulseBridge(routeId = "wind-river-high", month = "sep") {
    const res = await this.bridge.callPeerBridge({
      peerKey: "trailpulse",
      actionName: "get_trail_thresholds",
      args: { routeId, month },
      requestText: `Check ${routeId} live weather & safety thresholds for ${month}.`,
      popup: false,
    });
    if (res.ok && res.data?.ok) {
      this.trailResult = res.data;
      this.lastAlert = `Received ${res.data.telemetrySource || "live"} TrailPulse thresholds from ${res.origin} (hidden iframe).`;
    } else {
      this.lastAlert = res.reason || "TrailPulse query cancelled.";
    }
    this.render();
    return res;
  }

  async triggerGearLoopQuote(days = 3) {
    const priv = this.vault.getPrivateSnapshot();
    const res = await this.bridge.callPeerBridge({
      peerKey: "gearloop",
      actionName: "quote_rental_bundle",
      args: {
        itemIds: ["rent-family-dome-4p", "rent-family-quilt-duo", "rent-kitchen-duo-stove"],
        days,
        tripsPerYear: priv.tripsPerYear,
      },
      requestText: `Quote 3-item family camp bundle for ${days} days.`,
      popup: false,
    });
    if (res.ok && res.data?.ok) {
      this.gearloopQuote = res.data;
      this.lastAlert = `Received live GearLoop quote $${res.data.rentalTotalUsd} from ${res.origin} (hidden iframe).`;
    } else {
      this.lastAlert = res.reason || "GearLoop quote cancelled.";
    }
    this.render();
    return res;
  }

  async triggerGearLoopReserve(days = 3) {
    if (!this.gearloopQuote) {
      const q = await this.triggerGearLoopQuote(days);
      if (!q.ok) return q;
    }
    const res = await this.bridge.callPeerBridge({
      peerKey: "gearloop",
      actionName: "reserve_rental_bundle",
      args: {
        itemIds: ["rent-family-dome-4p", "rent-family-quilt-duo", "rent-kitchen-duo-stove"],
        days: this.gearloopQuote.days,
        expectedTotalUsd: this.gearloopQuote.rentalTotalUsd,
      },
      requestText: `Open GearLoop Co-op confirmation window to reserve $${this.gearloopQuote.rentalTotalUsd} bundle.`,
      popup: true,
    });
    if (res.ok && res.data?.ok) {
      this.gearloopHold = res.data;
      this.holdVerifyMsg = "";
      this.lastAlert = `GearLoop window confirmed ${res.data.reservationCode}! Personal pickup details stayed on ${res.origin}.`;
    } else {
      this.lastAlert = res.reason || "GearLoop hold cancelled or refused.";
    }
    this.render();
    return res;
  }

  render() {
    if (typeof document === "undefined") return;
    const morph = this.morphEngine.snapshot();
    const priv = this.vault.getPrivateSnapshot();
    const state = this.getStoreState();
    const audit = this.vault.getNonSecretAudit();

    document.body.classList.toggle("is-high-contrast", morph.mode === "rapid_compare");
    document.body.dataset.morphMode = morph.mode;

    const badge = document.querySelector("#mc-morph-badge");
    if (badge) {
      badge.setAttribute("mode", morph.mode);
      badge.setAttribute("source", morph.source);
    }

    const topoEl = document.querySelector("#mc-topology-strip");
    if (topoEl) {
      topoEl.innerHTML = renderTopologyStripHtml({
        selfOrigin: location.origin,
        trailResult: this.trailResult,
        gearloopQuote: this.gearloopQuote,
        gearloopHold: this.gearloopHold,
        blockedCount: audit.blockedLeakCount,
      });
    }

    const canvas = document.querySelector("#mc-morph-canvas");
    if (canvas) {
      canvas.innerHTML = renderMorphCanvasHtml({
        morph,
        state,
        slyPrivate: priv,
        trailResult: this.trailResult,
        gearloopQuote: this.gearloopQuote,
        gearloopHold: this.gearloopHold,
        focusedScatterId: this.focusedScatterId,
        holdVerifyMsg: this.holdVerifyMsg,
      });
      this.bindDynamicCanvasEvents();
    }

    const grid = document.querySelector("#mc-gear-grid");
    if (grid) {
      grid.innerHTML = renderGearGridHtml(GEAR_CATALOG, {
        comparedIds: morph.comparedIds,
        activeMode: morph.mode,
        categoryFilter: this.categoryFilter,
        trailResult: this.trailResult,
        showAllInMorph: this.showAllInMorph,
      });
      grid.querySelectorAll(".mc-pin-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = this.morphEngine.recordSignal("toggle_compare", { itemId: btn.dataset.gearId });
          if (res.morphed) {
            this.lastAlert = res.snapshot.rationale;
            this.renderWithTransition();
          } else {
            this.render();
          }
        });
      });
      grid.querySelectorAll(".mc-add-cart-btn").forEach((btn) => {
        btn.addEventListener("click", () => this.addToCart(btn.dataset.gearId, 1));
      });
      grid.querySelector("#mc-btn-show-all-morph")?.addEventListener("click", () => {
        this.showAllInMorph = true;
        this.render();
      });
    }

    this.renderCartAndVault(state, priv);
    this.renderAlert();
    this.renderXRay();
  }

  bindDynamicCanvasEvents() {
    document.querySelector("#mc-btn-fetch-trail")?.addEventListener("click", () => {
      const routeId = document.querySelector("#mc-trail-route")?.value || "wind-river-high";
      this.triggerTrailPulseBridge(routeId, "sep").catch((err) => {
        this.lastAlert = `Bridge error: ${err.message}`;
        this.render();
      });
    });

    document.querySelectorAll("#mc-morph-canvas .mc-svg-pt").forEach((pt) => {
      pt.addEventListener("click", () => {
        this.focusedScatterId = pt.dataset.gearId;
        this.render();
      });
    });

    const tripsSlider = document.querySelector("#mc-family-trips-slider");
    tripsSlider?.addEventListener("input", () => {
      const tripsPerYear = Number(tripsSlider.value);
      this.vault.save({ tripsPerYear });
      this.morphEngine.signals.tripsPerYear = tripsPerYear;
      this.render();
    });

    document.querySelector("#mc-btn-quote-gearloop")?.addEventListener("click", () => {
      this.triggerGearLoopQuote(3).catch((err) => {
        this.lastAlert = `Bridge error: ${err.message}`;
        this.render();
      });
    });

    document.querySelector("#mc-btn-reserve-gearloop")?.addEventListener("click", () => {
      this.triggerGearLoopReserve(3).catch((err) => {
        this.lastAlert = `Bridge window error: ${err.message}`;
        this.render();
      });
    });

    document.querySelector("#mc-btn-verify-hold")?.addEventListener("click", async () => {
      if (!this.gearloopHold?.receiptPayload) return;
      const v = await KitEngine.verifyReceipt(this.gearloopHold.receiptPayload, this.gearloopHold.receiptProof);
      this.holdVerifyMsg = v.reason;
      this.render();
    });

    document.querySelector("#mc-btn-tamper-hold")?.addEventListener("click", async () => {
      if (!this.gearloopHold?.receiptPayload) return;
      const tampered = {
        ...this.gearloopHold.receiptPayload,
        rentalTotalUsd: this.gearloopHold.receiptPayload.rentalTotalUsd + 1,
      };
      const v = await KitEngine.verifyReceipt(tampered, this.gearloopHold.receiptProof);
      this.holdVerifyMsg = v.reason;
      this.render();
    });

    document.querySelector("#mc-btn-reset-explore")?.addEventListener("click", () => {
      this.showAllInMorph = false;
      this.applyMorphMode({ mode: "explore", source: "user_reset" });
    });

    document.querySelectorAll("#mc-morph-canvas .mc-add-cart-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.addToCart(btn.dataset.gearId, 1));
    });
  }

  renderCartAndVault(state, priv) {
    const cartEl = document.querySelector("#mc-cart-summary");
    if (cartEl) {
      if (!this.cart.length) {
        cartEl.innerHTML = `<p class="mc-muted">Your kit cart is empty (v${this.cartVersion}).</p>`;
      } else {
        cartEl.innerHTML = `
          <ul class="mc-cart-list">
            ${this.cart
              .map(
                (c) => `<li><span>${c.quantity}× ${c.name}</span><strong>$${c.subtotalUsd}</strong></li>`
              )
              .join("")}
          </ul>
          <div class="mc-cart-totals">
            <span>Weight: <strong>${state.cartWeightG} g</strong></span>
            <span>Subtotal: <strong>$${state.cartSubtotalUsd}</strong> (v${this.cartVersion})</span>
          </div>
        `;
      }
    }

    const orderEl = document.querySelector("#mc-order-receipt");
    if (orderEl) {
      const latest = this.orders[0];
      orderEl.hidden = !latest;
      if (latest) {
        const verifyBlock = this.orderVerifyState
          ? `<p class="mc-verify-banner ${this.orderVerifyState.valid ? "is-ok" : "is-tampered"}">${this.orderVerifyState.reason}</p>`
          : "";
        orderEl.innerHTML = `
          <strong>Order Confirmed: ${latest.orderCode}</strong>
          <p>${latest.itemsSummary} · $${latest.subtotalUsd} USD (${latest.totalWeightG} g)</p>
          <code>SHA-256: ${latest.receiptHash}</code>
          <div class="mc-verify-row">
            <button type="button" id="mc-btn-verify-order" class="mc-btn-sm">✓ Verify ECDSA P-256</button>
            <button type="button" id="mc-btn-tamper-order" class="mc-btn-danger-outline">Tamper 1 Byte ($+1)</button>
          </div>
          ${verifyBlock}
        `;
        orderEl.querySelector("#mc-btn-verify-order")?.addEventListener("click", async () => {
          this.orderVerifyState = await KitEngine.verifyReceipt(latest.receiptPayload, latest.receiptProof);
          this.render();
        });
        orderEl.querySelector("#mc-btn-tamper-order")?.addEventListener("click", async () => {
          const tampered = { ...latest.receiptPayload, subtotalUsd: latest.receiptPayload.subtotalUsd + 1 };
          this.orderVerifyState = await KitEngine.verifyReceipt(tampered, latest.receiptProof);
          this.render();
        });
      }
    }

    const bEl = document.querySelector("#mc-vault-budget");
    const gEl = document.querySelector("#mc-vault-group");
    const tEl = document.querySelector("#mc-vault-trips");
    const aEl = document.querySelector("#mc-vault-alias");
    const nEl = document.querySelector("#mc-vault-note");
    if (bEl && document.activeElement !== bEl) bEl.value = priv.budgetCapUsd;
    if (gEl && document.activeElement !== gEl) gEl.value = priv.groupSize;
    if (tEl && document.activeElement !== tEl) tEl.value = priv.tripsPerYear;
    if (aEl && document.activeElement !== aEl) aEl.value = priv.travelerAlias;
    if (nEl && document.activeElement !== nEl) nEl.value = priv.privateTripNote;
  }

  renderAlert() {
    const el = document.querySelector("#mc-live-alert");
    if (!el) return;
    el.hidden = !this.lastAlert;
    el.textContent = this.lastAlert;
  }

  renderXRay() {
    const drawer = document.querySelector("#mc-xray-drawer");
    if (!drawer || drawer.hidden) return;

    const adapter = getSharedWebMCPAdapter({ siteId: "morphcraft" });
    const webmcpTools = adapter.listTools();
    const audit = this.vault.getNonSecretAudit();

    const originsEl = document.querySelector("#mc-xray-origins");
    if (originsEl) {
      originsEl.innerHTML = `
        <li><strong>Self Origin:</strong> <code>${location.origin}</code> (3-agent Neuro SAN + MorphEngine)</li>
        <li><strong>Peer B (TrailPulse):</strong> <code>${PEER_ENDPOINTS.trailpulse.networkUrl}</code> · ${this.trailResult ? `${this.trailResult.telemetrySource} via ActionBridge` : "Standby"}</li>
        <li><strong>Peer C (GearLoop):</strong> <code>${PEER_ENDPOINTS.gearloop.networkUrl}</code> · ${this.gearloopHold ? "ECDSA Signed Window Hold" : this.gearloopQuote ? "Quoted via ActionBridge" : "Standby"}</li>
      `;
    }

    const consentEl = document.querySelector("#mc-xray-consent");
    if (consentEl) {
      consentEl.innerHTML = this.bridge.consentLog.length
        ? this.bridge.consentLog
            .slice(0, 6)
            .map((e) => `<li><code>${e.decision.toUpperCase()}</code> → ${e.origin} (${e.actionName}): "${e.preview140}"</li>`)
            .join("")
        : "<li>No external origin contacted yet (zero unsolicited peer traffic).</li>";
    }

    const fwEl = document.querySelector("#mc-xray-firewall");
    if (fwEl) {
      fwEl.innerHTML = audit.recentEvents.length
        ? audit.recentEvents
            .map(
              (ev) =>
                `<li><strong class="${ev.verdict === "BLOCKED" ? "is-block" : "is-pass"}">${ev.verdict}</strong> → ${ev.targetOrigin}: ${ev.violations.length ? ev.violations.join(", ") : "Clean request (0 PII leaked)"}</li>`
            )
            .join("")
        : "<li>sly_data deny-by-default guard armed.</li>";
    }

    const wmcpEl = document.querySelector("#mc-xray-webmcp");
    if (wmcpEl) {
      const nativeState = adapter.nativeSupported ? "Native navigator.modelContext" : "WebMCP Polyfill (navigator.modelContext)";
      wmcpEl.innerHTML = `
        <p class="mc-muted"><strong>Mode:</strong> ${nativeState} · <strong>${webmcpTools.length}</strong> mirrored tools</p>
        <ul>${webmcpTools.map((t) => `<li><code>${t.name}</code> [${t.effect}]</li>`).join("")}</ul>
      `;
    }

    const wmcpOutEl = document.querySelector("#mc-webmcp-live-output");
    if (wmcpOutEl) {
      wmcpOutEl.textContent = this.webmcpLiveOutput || "Click a live WebMCP invocation button above to execute through navigator.modelContext.";
    }

    const s6El = document.querySelector("#mc-xray-s6");
    if (s6El) {
      if (!this.conformanceReport) {
        s6El.innerHTML = `<p class="mc-muted">Click "Run 7-Check §6 Conformance Suite" to verify runtime validation, cycle trapping, origin denial, and sly_data isolation in-browser.</p>`;
      } else {
        s6El.innerHTML = `
          <p><strong>Result: ${this.conformanceReport.passedCount}/${this.conformanceReport.totalCount} Checks Passed</strong></p>
          <ul>
            ${this.conformanceReport.results
              .map(
                (r) =>
                  `<li><strong class="${r.passed ? "is-pass" : "is-block"}">${r.passed ? "PASS" : "FAIL"}</strong> [${r.id}] ${r.title} — <span>${r.detail}</span></li>`
              )
              .join("")}
          </ul>
        `;
      }
    }
  }
}

export class App {
  static page = new MorphCraftPage();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => App.page.init());
}
