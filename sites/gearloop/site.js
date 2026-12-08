import { App } from "./js/app.js";

export class AssistantMount {
  static GREETING =
    "I can check GearLoop Co-op's rental stock, calculate weekend vs. multi-day bundle rates, and hold gear for pickup after you confirm.";

  static DIALOGS = {
    reserve_rental_bundle_local: {
      title: "Confirm this rental hold?",
      sentence: "GearLoop Co-op will hold the quoted bundle for your pickup date.",
      confirm: "Confirm rental hold",
      decline: "Keep browsing",
    },
  };

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      const needsKey =
        !booted.engine.mockLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "Assistant ready — connect Mozilla Otari or add a BYOK key below to chat."
          : "Assistant connected to GearLoop Co-op.";
      }
      if (!needsKey) {
        const first = document.querySelector("#ns-msgs .ns-msg.bot");
        if (first) first.textContent = AssistantMount.GREETING;
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent = "The assistant could not load. You can still reserve gear above.";
      }
      console.error("GearLoop assistant startup failed", error);
      return null;
    }
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    if (items.length === 1 && items[0].origin === pageOrigin && items[0].action === "reserve_rental_bundle_local") {
      const item = items[0];
      const check = App.page.checkReservation(item.arguments);
      if (!check.ok) {
        throw new Error(check.reason);
      }
      return AssistantMount.openSimpleConfirm({
        ...AssistantMount.DIALOGS.reserve_rental_bundle_local,
        details: {
          "Bundle": check.quote.lines.map((l) => l.name).join(", "),
          "Duration": `${check.days} days`,
          "Rental Fee": `$${check.quote.rentalTotalUsd} USD`,
          "Pickup Date": item.arguments.pickupDate,
        },
        exact: JSON.stringify(item.arguments, null, 2),
      });
    }
    return AssistantMount.defaultReview ? AssistantMount.defaultReview(items) : false;
  }

  static openSimpleConfirm(content) {
    return new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "assistant-review";
      dialog.innerHTML = `
        <h2>${content.title}</h2>
        <p>${content.sentence}</p>
        <dl>
          ${Object.entries(content.details)
            .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
            .join("")}
        </dl>
        <details><summary>Technical details</summary><pre>${content.exact}</pre></details>
        <div>
          <button type="button" id="gl-dlg-yes">${content.confirm}</button>
          <button type="button" id="gl-dlg-no" class="assistant-decline">${content.decline}</button>
        </div>
      `;
      const finish = (ok) => {
        dialog.close();
        dialog.remove();
        resolve(ok);
      };
      dialog.querySelector("#gl-dlg-yes").addEventListener("click", () => finish(true));
      dialog.querySelector("#gl-dlg-no").addEventListener("click", () => finish(false));
      dialog.addEventListener("cancel", (e) => {
        e.preventDefault();
        finish(false);
      });
      document.body.append(dialog);
      dialog.showModal();
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  AssistantMount.start();
});
