import { App } from "./js/app.js";
import { TrailEngine } from "./js/trail-engine.js";
import { getSharedWebMCPAdapter } from "./js/vendor/webmcp-adapter.js";

class TrailPulseSiteActions {
  static registerActions(actions) {
    const adapter = getSharedWebMCPAdapter({ siteId: "trailpulse" });
    const wrapped = adapter.wrapActionRegistry(actions);

    wrapped.register({
      name: "get_trail_catalog",
      description:
        "Read all public routes and baseline gear thresholds on TrailPulse Conditions.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          style: {
            type: "string",
            enum: ["", "alpine_solo", "family_camp"],
            description: "Optional style filter.",
          },
        },
      },
      execute: (args = {}) => TrailEngine.listCatalog(args.style),
    });

    wrapped.register({
      name: "get_trail_thresholds",
      description:
        "Inspect TrailPulse weather bulletin and minimum sleeping bag temp, pad R-value, and tent wind rating for a route and month.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["routeId"],
        properties: {
          routeId: {
            type: "string",
            enum: TrailEngine.routeIds(),
            description: "Route ID from website_get_trail_catalog.",
          },
          month: {
            type: "string",
            enum: ["jul", "aug", "sep"],
            description: "Bulletin month (jul, aug, sep).",
          },
        },
      },
      execute: (args = {}) => App.page.selectRoute(args.routeId, args.month || "sep"),
    });

    wrapped.register({
      name: "assess_kit_safety",
      description:
        "Check whether a candidate sleeping bag temp rating (°C), pad R-value, and tent wind rating (km/h) pass TrailPulse thresholds.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["routeId"],
        properties: {
          routeId: {
            type: "string",
            enum: TrailEngine.routeIds(),
            description: "Route ID.",
          },
          month: {
            type: "string",
            enum: ["jul", "aug", "sep"],
            description: "Bulletin month.",
          },
          bagTempC: { type: "number", description: "Sleeping bag EN comfort/limit rating in Celsius." },
          padRValue: { type: "number", description: "Sleeping pad ASTM R-value." },
          tentWindKmh: { type: "number", description: "Tent structural wind rating in km/h." },
        },
      },
      execute: (args = {}) => TrailEngine.assessKitSafety(args),
    });
  }
}

export const registerActions = TrailPulseSiteActions.registerActions;
