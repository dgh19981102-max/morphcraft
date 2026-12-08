/**
 * GearLoop Co-op — 页面控制器
 */
import { PICKUP_HUBS, RENTAL_ITEMS } from "./rental-data.js";
import { RentalStore } from "./rental-store.js";

class GearLoopPage {
  constructor() {
    this.store = new RentalStore();
    this.selectedIds = new Set(["rent-family-dome-4p", "rent-family-quilt-duo", "rent-kitchen-duo-stove"]);
    this.days = 3;
    this.mounted = false;
  }

  init() {
    this.mounted = true;
    const daysInput = document.querySelector("#gl-days-input");
    const form = document.querySelector("#gl-reserve-form");
    const dateInput = document.querySelector("#gl-pickup-date");
    if (dateInput && !dateInput.value) {
      const d = new Date(Date.now() + 7 * 86400000);
      dateInput.value = d.toISOString().slice(0, 10);
    }

    daysInput?.addEventListener("change", () => {
      this.days = Math.max(1, Math.min(21, Number(daysInput.value) || 3));
      this.render();
    });

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const details = {
        memberName: document.querySelector("#gl-member-name")?.value || "",
        email: document.querySelector("#gl-member-email")?.value || "",
        pickupDate: document.querySelector("#gl-pickup-date")?.value || "",
      };
      const req = { itemIds: [...this.selectedIds], days: this.days };
      const errs = this.store.detailErrors(req, details);
      const errEl = document.querySelector("#gl-form-error");
      if (Object.keys(errs).length) {
        if (errEl) errEl.textContent = Object.values(errs).join(" ");
        return;
      }
      if (errEl) errEl.textContent = "";
      await this.store.submitAsync(req, details);
      this.render();
    });

    this.render();
  }

  getState() {
    const ids = [...this.selectedIds];
    const quote = ids.length ? RentalStore.quoteBundle({ itemIds: ids, days: this.days }) : null;
    return {
      ok: true,
      siteName: "GearLoop Co-op",
      catalog: RENTAL_ITEMS,
      hubs: PICKUP_HUBS,
      selectedItemIds: ids,
      days: this.days,
      quote,
      version: this.store.version,
      latestReservation: this.store.reservations[0] || null,
    };
  }

  selectBundle(itemIds, days = 3) {
    const quote = RentalStore.quoteBundle({ itemIds, days });
    if (!quote.ok) return quote;
    this.selectedIds = new Set(itemIds);
    this.days = days;
    this.store.version += 1;
    if (this.mounted) this.render();
    return { ...quote, version: this.store.version };
  }

  checkReservation(args = {}) {
    const ids = args.itemIds || [...this.selectedIds];
    const days = args.days || this.days;
    if (typeof args.expectedVersion === "number" && args.expectedVersion !== this.store.version) {
      return {
        ok: false,
        reason: `Bundle state changed (version ${this.store.version}, expected ${args.expectedVersion}). Read state again before reserving.`,
      };
    }
    const quote = RentalStore.quoteBundle({ itemIds: ids, days });
    if (!quote.ok) return quote;
    if (
      typeof args.expectedTotalUsd === "number" &&
      Math.abs(args.expectedTotalUsd - quote.rentalTotalUsd) > 0.01
    ) {
      return {
        ok: false,
        reason: `Fee mismatch: expected $${args.expectedTotalUsd}, actual $${quote.rentalTotalUsd}.`,
      };
    }
    return { ok: true, quote, itemIds: ids, days };
  }

  async placeReservation(args = {}) {
    const pre = this.checkReservation(args);
    if (!pre.ok) return pre;
    const details = {
      memberName: args.memberName || "Co-op Member",
      email: args.email || "member@example.org",
      pickupDate: args.pickupDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    };
    const errs = this.store.detailErrors({ itemIds: pre.itemIds, days: pre.days }, details);
    if (Object.keys(errs).length) {
      return { ok: false, reason: Object.values(errs)[0] };
    }
    const res = await this.store.submitAsync({ itemIds: pre.itemIds, days: pre.days }, details);
    if (this.mounted) this.render();
    return res;
  }

  render() {
    if (typeof document === "undefined") return;
    const grid = document.querySelector("#gl-catalog-grid");
    if (grid) {
      grid.replaceChildren();
      for (const item of RENTAL_ITEMS) {
        const active = this.selectedIds.has(item.id);
        const card = document.createElement("article");
        card.className = `gl-card ${active ? "is-selected" : ""}`;
        card.innerHTML = `
          <div class="gl-card-top">
            <span class="gl-tag">${item.category}</span>
            <span class="gl-stock">${item.stock} in stock</span>
          </div>
          <h3>${item.name}</h3>
          <p class="gl-meta">${item.weightG} g · Cap ${item.capacity} · ${item.hub}</p>
          <div class="gl-price-row">
            <strong>$${item.weekendRateUsd} / wknd</strong>
            <span>+$${item.extraDayUsd}/day · Retail $${item.retailEquivUsd}</span>
          </div>
          <button type="button" class="gl-toggle-btn">${active ? "Selected in Bundle ✓" : "+ Add to Rental Bundle"}</button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (this.selectedIds.has(item.id)) {
            this.selectedIds.delete(item.id);
          } else {
            this.selectedIds.add(item.id);
          }
          this.store.version += 1;
          this.render();
        });
        grid.append(card);
      }
    }

    const quoteEl = document.querySelector("#gl-quote-summary");
    const ids = [...this.selectedIds];
    if (quoteEl) {
      if (!ids.length) {
        quoteEl.innerHTML = "<p>Select one or more items above to calculate a cooperative rental quote.</p>";
      } else {
        const q = RentalStore.quoteBundle({ itemIds: ids, days: this.days });
        if (q.ok) {
          quoteEl.innerHTML = `
            <div class="gl-quote-nums">
              <div><span>Rental (${q.days}d)</span><strong>$${q.rentalTotalUsd}</strong></div>
              <div><span>Retail Value</span><strong>$${q.retailEquivUsd}</strong></div>
              <div><span>1st-Trip Savings</span><strong>$${q.savingsFirstTripUsd}</strong></div>
              <div><span>Refundable Deposit</span><strong>$${q.depositTotalUsd}</strong></div>
            </div>
            <ul class="gl-quote-list">
              ${q.lines.map((l) => `<li>${l.name}: $${l.feeUsd} USD</li>`).join("")}
            </ul>
          `;
        }
      }
    }

    const receiptEl = document.querySelector("#gl-latest-receipt");
    if (receiptEl) {
      const latest = this.store.reservations[0];
      if (!latest) {
        receiptEl.hidden = true;
      } else {
        receiptEl.hidden = false;
        receiptEl.innerHTML = `
          <strong>Confirmed Hold: ${latest.reservationCode}</strong>
          <p>${latest.summary} · Total Rental Fee: $${latest.rentalTotalUsd} USD</p>
          <code>Receipt Digest: ${latest.receiptDigest}</code>
        `;
      }
    }
  }
}

export class App {
  static page = new GearLoopPage();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => App.page.init());
}
