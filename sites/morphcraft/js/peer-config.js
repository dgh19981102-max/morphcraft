/**
 * MorphCraft 联邦对端节点配置 (由 scripts/configure-origins.mjs 统一维护)
 */
export const PEER_ENDPOINTS = {
  trailpulse: {
    networkUrl: "http://localhost:8081/trailpulse_conditions",
    origin: "http://localhost:8081",
    manifestUrl: "http://localhost:8081/agent-manifest.json",
    bridgeUrl: "http://localhost:8081/bridge/action-bridge.html",
    brand: "TrailPulse Conditions",
  },
  gearloop: {
    networkUrl: "http://[::1]:8083/gearloop_coop",
    origin: "http://[::1]:8083",
    manifestUrl: "http://[::1]:8083/agent-manifest.json",
    bridgeUrl: "http://[::1]:8083/bridge/action-bridge.html",
    brand: "GearLoop Co-op",
  },
};
