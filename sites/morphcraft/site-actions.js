/**
 * MorphCraft — 站点动作注册表，通过 WebMCPAdapter 同步镜像到 navigator.modelContext
 */
import { App } from "./js/app.js";
import { KitEngine } from "./js/kit-engine.js";
import { getSharedWebMCPAdapter } from "./js/vendor/webmcp-adapter.js";

class MorphCraftSiteActions {
  static registerActions(actions) {
    const adapter = getSharedWebMCPAdapter({ siteId: "morphcraft" });
    const wrapped = adapter.wrapActionRegistry(actions);

    wrapped.register({
      name: "get_store_state",
      description:
        "Read MorphCraft's 8-item hardware catalog, active morph mode, cart contents, cartVersion, latest order, and partner network URLs. Does not expose sealed local sly_data secrets.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: () => App.page.getStoreState(),
    });

    wrapped.register({
      name: "apply_morph_mode",
      description:
        "Morph the live MorphCraft webpage layout to fit the visitor's intent: explore, ultralight_alpine (scatter matrix + weight gauge), family_rent_buy (3-year break-even chart), or rapid_compare (WCAG AAA comparison table).",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["mode"],
        properties: {
          mode: {
            type: "string",
            enum: ["explore", "ultralight_alpine", "family_rent_buy", "rapid_compare"],
            description: "Target morph layout mode.",
          },
          rationale: {
            type: "string",
            maxLength: 220,
            description: "Plain-language explanation displayed on the morphed banner.",
          },
          categoryFilter: {
            type: "string",
            enum: ["", "shelter", "sleep", "pad", "pack", "kitchen"],
            description: "Optional hardware category filter.",
          },
          groupSize: {
            type: "integer",
            minimum: 1,
            maximum: 8,
            description: "Optional group size signal.",
          },
          tripsPerYear: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Optional annual trip frequency.",
          },
        },
      },
      execute: (args = {}) => App.page.applyMorphMode(args),
    });

    wrapped.register({
      name: "evaluate_kit",
      description:
        "Compute deterministic pack weight (grams/kg), thermal margin, and 3-year buy-vs-rent break-even verdict for selected gear IDs.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          itemIds: {
            type: "array",
            items: {
              type: "string",
              enum: KitEngine.gearIds(),
            },
            description: "Optional gear item IDs; defaults to active cart or alpine kit.",
          },
          tripsPerYear: {
            type: "integer",
            minimum: 1,
            maximum: 20,
          },
          trailThresholds: {
            type: "object",
            additionalProperties: false,
            description: "Optional thresholds object returned by TrailPulse.",
            properties: {
              minSleepingBagTempC: { type: "number" },
              minPadRValue: { type: "number" },
              minTentWindKmh: { type: "number" },
              targetPackBaseG: { type: "number" },
            },
          },
        },
      },
      execute: (args = {}) => App.page.evaluateKit(args),
    });

    wrapped.register({
      name: "get_privacy_audit",
      description:
        "Inspect MorphCraft's non-secret sly_data boundary policy, Egress PII Firewall block counts, consent log count, and registered WebMCP tools.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: () => App.page.getPrivacyAudit(),
    });

    wrapped.register({
      name: "add_to_cart",
      description:
        "Add a valid gear item ID and quantity to the visitor's visible MorphCraft kit cart. Returns updated cartVersion.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id", "quantity"],
        properties: {
          id: {
            type: "string",
            enum: KitEngine.gearIds(),
            description: "Exact item ID from website_get_store_state.",
          },
          quantity: {
            type: "integer",
            minimum: 1,
            maximum: 20,
          },
        },
      },
      execute: (args = {}) => App.page.addToCart(args.id, args.quantity),
    });

    wrapped.register({
      name: "place_gear_order",
      description:
        "Place a demo gear order for the active cart after calling website_get_store_state in the same turn to obtain the latest cartVersion. Browser opens a confirmation dialog first.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["customerName", "customerEmail", "expectedVersion"],
        properties: {
          customerName: { type: "string", minLength: 1, maxLength: 80 },
          customerEmail: { type: "string", minLength: 3, maxLength: 120 },
          expectedVersion: { type: "integer", minimum: 1 },
        },
      },
      execute: (args = {}) => App.page.placeGearOrder(args),
    });
  }
}

export const registerActions = MorphCraftSiteActions.registerActions;
