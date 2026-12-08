export class AssistantMount {
  static GREETING =
    "I can look up alpine or family trail weather bulletins, check gear temperature and wind thresholds, and validate your kit against TrailPulse records.";

  static DIALOGS = {};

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
      const needsKey =
        !booted.engine.mockLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "Assistant ready — connect Mozilla Otari or add a BYOK key below to chat."
          : "Assistant connected to TrailPulse Conditions.";
      }
      if (!needsKey) {
        const first = document.querySelector("#ns-msgs .ns-msg.bot");
        if (first) first.textContent = AssistantMount.GREETING;
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent =
          "The assistant could not load. You can still inspect every trail bulletin directly.";
      }
      console.error("TrailPulse assistant startup failed", error);
      return null;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  AssistantMount.start();
});
