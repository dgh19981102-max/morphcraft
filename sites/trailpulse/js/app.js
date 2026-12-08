/**
 * TrailPulse Conditions — 页面控制器
 * 同时供人工交互界面与 site-actions.js 调用，共享同一份业务规则。
 */
import { TrailEngine } from "./trail-engine.js";

class TrailPulsePage {
  constructor() {
    this.selectedRouteId = "wind-river-high";
    this.selectedMonth = "sep";
    this.styleFilter = "";
    this.lastAudit = null;
    this.liveBulletin = null;
    this.mounted = false;
  }

  init() {
    this.mounted = true;
    this.bindEvents();
    this.render();
    this.refreshLiveBulletin();
  }

  async refreshLiveBulletin() {
    const reqRoute = this.selectedRouteId;
    const reqMonth = this.selectedMonth;
    const live = await TrailEngine.getLiveThresholds({ routeId: reqRoute, month: reqMonth });
    if (live.ok && reqRoute === this.selectedRouteId && reqMonth === this.selectedMonth) {
      this.liveBulletin = live;
      if (this.mounted) this.render();
    }
  }

  bindEvents() {
    const styleSelect = document.querySelector("#tp-style-filter");
    const monthSelect = document.querySelector("#tp-month-select");
    const bagInput = document.querySelector("#tp-check-bag");
    const padInput = document.querySelector("#tp-check-pad");
    const windInput = document.querySelector("#tp-check-wind");
    const checkBtn = document.querySelector("#tp-run-check");

    styleSelect?.addEventListener("change", () => {
      this.styleFilter = styleSelect.value;
      const first = TrailEngine.listCatalog(this.styleFilter).routes[0];
      if (first) this.selectedRouteId = first.id;
      this.render();
    });

    monthSelect?.addEventListener("change", () => {
      this.selectedMonth = monthSelect.value;
      this.liveBulletin = null;
      this.render();
      this.refreshLiveBulletin();
    });

    checkBtn?.addEventListener("click", () => {
      this.lastAudit = TrailEngine.assessKitSafety({
        routeId: this.selectedRouteId,
        month: this.selectedMonth,
        bagTempC: Number(bagInput.value),
        padRValue: Number(padInput.value),
        tentWindKmh: Number(windInput.value),
      });
      this.render();
    });
  }

  getState() {
    const catalog = TrailEngine.listCatalog(this.styleFilter);
    const active = TrailEngine.getThresholds({
      routeId: this.selectedRouteId,
      month: this.selectedMonth,
    });
    return {
      ok: true,
      siteName: "TrailPulse Conditions",
      selectedRouteId: this.selectedRouteId,
      selectedMonth: this.selectedMonth,
      catalog: catalog.routes,
      activeBulletin: active,
      lastAudit: this.lastAudit,
    };
  }

  selectRoute(routeId, month = this.selectedMonth) {
    const check = TrailEngine.getThresholds({ routeId, month });
    if (!check.ok) return check;
    this.selectedRouteId = routeId;
    this.selectedMonth = month;
    if (this.mounted) this.render();
    return check;
  }

  render() {
    if (typeof document === "undefined") return;
    const catalog = TrailEngine.listCatalog(this.styleFilter).routes;
    const baseline = TrailEngine.getThresholds({
      routeId: this.selectedRouteId,
      month: this.selectedMonth,
    });
    const bulletin =
      this.liveBulletin &&
      this.liveBulletin.routeId === this.selectedRouteId &&
      this.liveBulletin.month === this.selectedMonth
        ? this.liveBulletin
        : baseline;

    const listEl = document.querySelector("#tp-route-list");
    if (listEl) {
      listEl.replaceChildren();
      for (const route of catalog) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = `tp-route-card ${route.id === this.selectedRouteId ? "is-active" : ""}`;
        card.dataset.routeId = route.id;
        card.innerHTML = `
          <div class="tp-route-head">
            <strong>${route.name}</strong>
            <span class="tp-pill">${route.elevationM} m</span>
          </div>
          <p class="tp-route-sub">${route.region} · ${route.difficulty}</p>
        `;
        card.addEventListener("click", () => {
          this.selectedRouteId = route.id;
          this.liveBulletin = null;
          this.render();
          this.refreshLiveBulletin();
        });
        listEl.append(card);
      }
    }

    const detailEl = document.querySelector("#tp-bulletin-detail");
    if (detailEl && bulletin.ok) {
      const sourceBadge =
        bulletin.telemetrySource === "OPEN-METEO LIVE 7-DAY"
          ? `<span class="tp-live-badge is-live">LIVE OPEN-METEO 7-DAY (${bulletin.liveForecast.minNightC}°C / ${bulletin.liveForecast.peakWindKmh} km/h)</span>`
          : `<span class="tp-live-badge">${bulletin.telemetrySource}</span>`;
      detailEl.innerHTML = `
        <div class="tp-bulletin-head">
          <div>
            <div class="tp-kicker-row">
              <span class="tp-kicker">PEER TELEMETRY THRESHOLD</span>
              ${sourceBadge}
            </div>
            <h3>${bulletin.routeName} (${bulletin.month.toUpperCase()})</h3>
            <p>${bulletin.region} · ${bulletin.elevationM} m · ${bulletin.forecast.precipRisk}</p>
          </div>
          <a class="tp-ext-link" href="${bulletin.advisoryUrl}" target="_blank" rel="noopener noreferrer">Official Advisory ↗</a>
        </div>
        <div class="tp-metrics-grid">
          <div class="tp-metric"><span>Min Night Temp</span><strong>${bulletin.forecast.minNightC} °C</strong></div>
          <div class="tp-metric"><span>Peak Ridgeline Gust</span><strong>${bulletin.forecast.peakWindKmh} km/h</strong></div>
          <div class="tp-metric highlight"><span>Required Bag Rating</span><strong>≤ ${bulletin.thresholds.minSleepingBagTempC} °C</strong></div>
          <div class="tp-metric highlight"><span>Required Tent Wind</span><strong>≥ ${bulletin.thresholds.minTentWindKmh} km/h</strong></div>
          <div class="tp-metric highlight"><span>Min Pad R-Value</span><strong>≥ ${bulletin.thresholds.minPadRValue}</strong></div>
          <div class="tp-metric"><span>Target Base Weight</span><strong>${bulletin.thresholds.targetPackBaseG} g</strong></div>
        </div>
        <ul class="tp-hazards">
          ${bulletin.hazards.map((h) => `<li>${h}</li>`).join("")}
        </ul>
      `;
    }

    const auditEl = document.querySelector("#tp-audit-result");
    if (auditEl) {
      if (!this.lastAudit) {
        auditEl.textContent = "Enter bag rating, pad R-value, and tent wind rating to run a deterministic threshold check.";
      } else if (this.lastAudit.ok) {
        auditEl.innerHTML = `<strong>Verdict: ${this.lastAudit.verdict}</strong> — Bag: ${this.lastAudit.checks.sleepingBagPass ? "PASS" : "FAIL"} · Pad R: ${this.lastAudit.checks.padRValuePass ? "PASS" : "FAIL"} · Wind: ${this.lastAudit.checks.tentWindPass ? "PASS" : "FAIL"}`;
      } else {
        auditEl.textContent = this.lastAudit.reason;
      }
    }
  }
}

export class App {
  static page = new TrailPulsePage();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => App.page.init());
}
