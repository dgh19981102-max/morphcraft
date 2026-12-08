import { App } from "./js/app.js";
import { RentalStore } from "./js/rental-store.js";
import { getSharedWebMCPAdapter } from "./js/vendor/webmcp-adapter.js";

class GearLoopSiteActions {
  static registerActions(actions) {
    const adapter = getSharedWebMCPAdapter({ siteId: "gearloop" });
    const wrapped = adapter.wrapActionRegistry(actions);

    wrapped.register({
      name: "get_rental_catalog",
      description:
        "Read GearLoop Co-op's rental inventory, current selected bundle, quote, version, and latest confirmed reservation.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: () => App.page.getState(),
    });

    wrapped.register({
      name: "quote_rental_bundle",
      description:
        "Quote a rental bundle by itemIds and days, and update the page's visible quote workbench.",
      effect: "write",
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
            description: "Rental item IDs from website_get_rental_catalog.",
          },
          days: {
            type: "integer",
            minimum: 1,
            maximum: 21,
            description: "Duration in days (default 3).",
          },
        },
      },
      execute: (args = {}) => App.page.selectBundle(args.itemIds, args.days || 3),
    });

    wrapped.register({
      name: "reserve_rental_bundle_local",
      description:
        "Place a local rental hold on GearLoop Co-op after calling website_get_rental_catalog and confirming details with the visitor. The browser asks the visitor to confirm first.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["memberName", "email", "pickupDate", "expectedVersion", "expectedTotalUsd"],
        properties: {
          memberName: { type: "string", minLength: 1, maxLength: 80 },
          email: { type: "string", minLength: 3, maxLength: 120 },
          pickupDate: { type: "string", format: "date" },
          expectedVersion: { type: "integer", minimum: 1 },
          expectedTotalUsd: { type: "number", minimum: 1 },
        },
      },
      execute: (args = {}) => App.page.placeReservation(args),
    });
  }
}

export const registerActions = GearLoopSiteActions.registerActions;
