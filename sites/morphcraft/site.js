import { App } from "./js/app.js";
import { getSharedWebMCPAdapter } from "./js/vendor/webmcp-adapter.js";
import { setActionWindowPrompt } from "./runtime/action-transport.js";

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
      setActionWindowPrompt(AssistantMount.promptActionWindow);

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

  static promptActionWindow({ url, origin, brand, signal }) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new Error("Action window cancelled; action not started."));
        return;
      }
      const host = new URL(origin).host;
      const label = brand || host;
      const dialog = document.createElement("dialog");
      dialog.className = "assistant-review";
      const title = document.createElement("h2");
      title.textContent = `Open ${label} in its own window?`;
      const desc = document.createElement("p");
      desc.textContent = `${label} (${host}) will open an isolated origin window so your personal pickup details stay strictly on ${host}.`;
      const sub = document.createElement("p");
      sub.className = "mc-muted";
      sub.textContent = `Target origin: ${origin}`;
      const row = document.createElement("div");
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.textContent = `Open ${label}`;
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "assistant-decline";
      cancelBtn.textContent = "Cancel";
      row.append(openBtn, cancelBtn);
      dialog.append(title, desc, sub, row);

      const cleanup = () => {
        signal?.removeEventListener("abort", stop);
        if (dialog.open) dialog.close();
        dialog.remove();
      };
      const stop = () => {
        cleanup();
        reject(new Error("Action window cancelled; action not started."));
      };
      signal?.addEventListener("abort", stop, { once: true });
      dialog.addEventListener("cancel", (e) => {
        e.preventDefault();
        stop();
      });
      cancelBtn.addEventListener("click", stop, { once: true });
      openBtn.addEventListener("click", () => {
        const popup = window.open(url, "_blank", "popup,width=720,height=780");
        if (!popup) {
          sub.textContent = "Browser blocked the pop-up. Allow pop-ups for this site, then click Open again.";
          return;
        }
        cleanup();
        resolve(popup);
      });
      document.body.append(dialog);
      dialog.showModal();
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  AssistantMount.start();
});
