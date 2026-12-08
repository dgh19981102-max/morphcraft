/**
 * MorphCraft 联邦对端节点配置 (由 scripts/configure-origins.mjs 统一维护)
 */
export const PEER_ENDPOINTS = {
  trailpulse: {
    networkUrl: "https://trailpulse-conditions.pages.dev/trailpulse_conditions",
    origin: "https://trailpulse-conditions.pages.dev",
    manifestUrl: "https://trailpulse-conditions.pages.dev/agent-manifest.json",
    bridgeUrl: "https://trailpulse-conditions.pages.dev/bridge/action-bridge.html",
    brand: "TrailPulse Conditions",
  },
  gearloop: {
    networkUrl: "https://gearloop-coop.pages.dev/gearloop_coop",
    origin: "https://gearloop-coop.pages.dev",
    manifestUrl: "https://gearloop-coop.pages.dev/agent-manifest.json",
    bridgeUrl: "https://gearloop-coop.pages.dev/bridge/action-bridge.html",
    brand: "GearLoop Co-op",
  },
};
