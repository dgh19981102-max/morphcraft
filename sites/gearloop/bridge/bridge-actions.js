/**
 * GearLoop Co-op — 跨源共享 Bridge 动作注册 (只读开放给全网，确认写仅向白名单开放)
 */
import { RentalStore } from "../js/rental-store.js";
import { WriteWindow } from "./write-window.js";

class GearLoopBridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register({
      name: "get_rental_catalog",
      description:
        "Read GearLoop Co-op's public rental inventory, weekend/extra-day rates, retail comparison values, and pickup hubs.",
      effect: "read",
      availability: "bridge",
      callerOrigins: GearLoopBridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: () => RentalStore.listCatalog(),
    });

    actions.register({
      name: "quote_rental_bundle",
      description:
        "Calculate an itemized GearLoop Co-op rental bundle quote, refundable deposit, first-trip savings vs. buying, and 3-year break-even trip count.",
      effect: "read",
      availability: "bridge",
      callerOrigins: GearLoopBridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["itemIds"],
        properties: {
          itemIds: {
            type: "array",
            minItems: 1,
            maxItems: 7,
            items: {
              type: "string",
              enum: RentalStore.itemIds(),
            },
            description: "Rental item IDs from get_rental_catalog.",
          },
          days: {
            type: "integer",
            minimum: 1,
            maximum: 21,
            description: "Trip duration in days (default 3).",
          },
          tripsPerYear: {
            type: "integer",
            minimum: 1,
            maximum: 12,
            description: "Annual trip cadence for break-even comparison.",
          },
        },
      },
      execute: (args = {}) => RentalStore.quoteBundle(args),
    });

    actions.register(WriteWindow.definition());
  }
}

export const registerActions = GearLoopBridgeActions.registerActions;
