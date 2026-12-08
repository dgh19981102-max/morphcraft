import { App } from "./js/app.js";
import { getSharedWebMCPAdapter } from "./js/vendor/webmcp-adapter.js";

export class AssistantMount {
  static GREETING =
    "I can morph this MorphCraft storefront to match your trip (ultralight alpine, family rent-vs-buy, or high-contrast compare), verify thresholds via TrailPulse, quote or reserve via GearLoop Co-op, and place a confirmed gear order.";

  static DIALOGS = {
    place_gear_order: {
      title: "Confirm your MorphCraft kit order?",
      sentence: "MorphCraft will place a demo order for the kit items listed below.",
      confirm: "Place kit order",
      decline: "Keep editing kit",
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
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;

      const adapter = getSharedWebMCPAdapter({
        siteId: "morphcraft",
        confirmHandler: async (item) => AssistantMount.review([item]),
      });
      adapter.install();

      const needsKey =
        !booted.engine.mockLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "Zero-key interactive morphing & live peer bridges are active above. Add Mozilla Otari or any BYOK key below for natural-language 3-agent orchestration."
          : "3-agent Neuro SAN concierge connected.";
      }
      if (!needsKey) {
        const first = document.querySelector("#ns-msgs .ns-msg.bot");
        if (first) first.textContent = AssistantMount.GREETING;
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent =
          "The chat panel could not load, but all interactive morphs and cross-origin bridges remain live above.";
      }
      console.error("MorphCraft assistant startup failed", error);
      return null;
    }
  }

  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    return answer;
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    if (items.length === 1 && items[0].origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const item = items[0];
      const check = App.page.checkOrder(item.arguments);
      if (!check.ok) {
        throw new Error(check.reason);
      }
      return AssistantMount.openDialog({
        ...AssistantMount.DIALOGS[item.action],
        details: {
          "Items": check.itemsSummary,
          "Total Weight": `${check.totalWeightG} g`,
          "Total": `$${check.subtotalUsd} USD`,
          "Recipient": item.arguments.customerName,
          "Email": item.arguments.customerEmail,
        },
        exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
      });
    }
    return AssistantMount.defaultReview ? AssistantMount.defaultReview(items) : false;
  }

  static openDialog(content) {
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
          <button type="button" id="mc-dlg-confirm">${content.confirm}</button>
          <button type="button" id="mc-dlg-decline" class="assistant-decline">${content.decline}</button>
        </div>
      `;
      const finish = (ok) => {
        dialog.close();
        dialog.remove();
        resolve(ok);
      };
      dialog.querySelector("#mc-dlg-confirm").addEventListener("click", () => finish(true));
      dialog.querySelector("#mc-dlg-decline").addEventListener("click", () => finish(false));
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
