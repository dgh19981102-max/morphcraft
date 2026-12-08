/**
 * TrailPulse Conditions — 跨站共享只读 Action Bridge (绝对不导入 app.js 或操作页面 DOM)
 */
import { TrailEngine } from "../js/trail-engine.js";

class TrailPulseBridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register({
      name: "get_trail_catalog",
      description:
        "Read all public mountain & camp routes with elevation, difficulty, and baseline gear safety thresholds from TrailPulse Conditions.",
      effect: "read",
      availability: "bridge",
      callerOrigins: TrailPulseBridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          style: {
            type: "string",
            enum: ["", "alpine_solo", "family_camp"],
            description: "Optional route style filter.",
          },
        },
      },
      execute: (args = {}) => TrailEngine.listCatalog(args.style),
    });

    actions.register({
      name: "get_trail_thresholds",
      description:
        "Look up TrailPulse monthly weather envelope and deterministic gear safety thresholds (minSleepingBagTempC, minPadRValue, minTentWindKmh, targetPackBaseG) for a route and month.",
      effect: "read",
      availability: "bridge",
      callerOrigins: TrailPulseBridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["routeId"],
        properties: {
          routeId: {
            type: "string",
            enum: TrailEngine.routeIds(),
            description: "Exact route ID from get_trail_catalog.",
          },
          month: {
            type: "string",
            enum: ["jul", "aug", "sep"],
            description: "Target month bulletin (jul, aug, or sep).",
          },
        },
      },
      execute: async (args = {}) => TrailEngine.getLiveThresholds(args),
    });
  }
}

export const registerActions = TrailPulseBridgeActions.registerActions;
