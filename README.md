# MorphCraft — Living Adaptive Open Agentic Web Federation

> Built for the **Open Agentic Web Challenge** (Cognizant AI Lab · Mozilla Otari · MIT Media Lab NANDA · AWS · UT Austin)  
> Realizing **MVP Profile 0.3** + **Spec §7 ("agents auto redesigning a web page as it is being used")** + **Bidirectional WebMCP (`navigator.modelContext`)**

## Live Public HTTPS Federation (3 Separate Origins)

| Role | Live Site URL | Network Entry URL | `.network.json` Artifact |
|---|---|---|---|
| **Origin A — Main Adaptive Storefront** | https://morphcraft-gear.pages.dev/ | `https://morphcraft-gear.pages.dev/morphcraft_store` | [morphcraft_store.network.json](https://morphcraft-gear.pages.dev/morphcraft_store.network.json) |
| **Origin B — Alpine Weather Oracle** | https://trailpulse-conditions.pages.dev/ | `https://trailpulse-conditions.pages.dev/trailpulse_conditions` | [trailpulse_conditions.network.json](https://trailpulse-conditions.pages.dev/trailpulse_conditions.network.json) |
| **Origin C — Co-op Rental & Write Window** | https://gearloop-coop.pages.dev/ | `https://gearloop-coop.pages.dev/gearloop_coop` | [gearloop_coop.network.json](https://gearloop-coop.pages.dev/gearloop_coop.network.json) |

---

## Why MorphCraft?

95% of early agentic websites render a static page with a chat widget bolted at the bottom. **MorphCraft** treats the *entire webpage* as the agent's canvas—without sacrificing privacy, deterministic math, or cross-origin user sovereignty:

1. **Zero-Chat Living Global DOM Morphing (Spec §7)**: Implicit visitor signals (comparing two items, sorting by gram weight, updating private group size / trip cadence in browser-local `sly_data`) dynamically re-architect the entire DOM via `document.startViewTransition`—hiding heavy family gear in Alpine mode, switching the catalog into Buy-vs-Rent dual-track cards with a live interactive Trips/Year slider in Family mode, and rendering clickable SVG telemetry with a live 3-Origin Federation Topology Bar.
2. **True 3-Origin Federation (Open-Meteo Telemetry + Origin-Isolated Write Window + ECDSA P-256)**:
   - **Origin A — `MorphCraft` (`morphcraft_store`)**: 3-agent Neuro SAN concierge (`morphcraft_concierge`, `kit_engineer`, `privacy_auditor`), browser-local `sly_data` vault, Egress PII Firewall, Web Crypto `ECDSA P-256 + SHA-256` receipt verification & 1-byte tamper demo, interactive WebMCP runner, and 7-check §6 Conformance Lab.
   - **Origin B — `TrailPulse Conditions` (`trailpulse_conditions`)**: Independent 2-agent alpine weather telemetry peer fetching live 7-day CORS forecasts from **Open-Meteo** (with deterministic seasonal fallback) and sharing read-only `bridge/action-bridge.html` actions (`get_trail_catalog`, `get_trail_thresholds`) after explicit Consent Card approval.
   - **Origin C — `GearLoop Co-op` (`gearloop_coop`)**: Independent 2-agent community rental co-op sharing read-only quotes (`quote_rental_bundle`) via hidden iframe **plus** an explicit non-wildcard `write-window.js` popup confirmation (`reserve_rental_bundle`) returning Web Crypto `ECDSA P-256` signed receipts while personal pickup details stay strictly on GearLoop's origin.
3. **Zero-Key Instant Evaluation + Mozilla Otari BYOK**:
   - Judges can test every adaptive morph, live cross-origin `ActionBridgeClient` call, Egress PII block, and §6 verification **immediately with zero API key**.
   - Simultaneously embeds the unmodified official `runtime/` with **Connect with Otari** (`https://api.otari.ai/api/v1`, `alibaba/qwen3.8-flash`), **Connect with OpenRouter**, OpenAI, Anthropic, and local Ollama.
4. **Open-Source Drop-In `packages/morph-shell/`**:
   - `webmcp-adapter.js`: Mirrors any `site-actions.js` tool into `navigator.modelContext` (native WebMCP or spec-aligned polyfill) while preserving `irreversible` confirmation gates.
   - `morph-shell.js`: Zero-dependency `MorphIntentEngine` + `<morph-badge>` custom element.

---

## Repository Layout

```text
├── packages/morph-shell/        # Reusable Apache-2.0 WebMCP bridge + MorphIntentEngine + <morph-badge>
├── sites/
│   ├── morphcraft/              # Origin A: Living adaptive flagship storefront (3-agent Neuro SAN)
│   ├── trailpulse/              # Origin B: Independent alpine weather threshold oracle (2-agent)
│   └── gearloop/                # Origin C: Community rental co-op + write-window peer (2-agent)
├── scripts/
│   └── configure-origins.mjs    # Updates origins across manifests/HOCON/links/write-window & runs build_network.mjs
├── tests/
│   └── morphcraft.test.mjs      # Unit + ActionRegistry + Egress Firewall + §6 Conformance tests
└── submission/                  # Devpost text, 1:48 human-narrated video script, PR snippet & screenshots
```

---

## Quick Local Run (3 Truly Separate Origins)

Prerequisite: **Node.js 22+** and a shallow clone of `cognizant-ai-labs/agentic-web` under `vendor/agentic-web` for `build_network.mjs` / `serve_site.mjs` / `check_partner.mjs` (each site folder under `sites/*` is completely self-contained for deployment).

1. **Serve all 3 sites on distinct loopback hostnames** (so cookies & origins stay strictly isolated):

```shell
node vendor/agentic-web/skills/agentify-website/scripts/serve_site.mjs sites/morphcraft --host 127.0.0.1 --port 8080
node vendor/agentic-web/skills/agentify-website/scripts/serve_site.mjs sites/trailpulse --host 127.0.0.1 --port 8081 --open-as localhost
node vendor/agentic-web/skills/agentify-website/scripts/serve_site.mjs sites/gearloop --host ::1 --port 8083
```

2. **Run Official Conformance & Unit Tests**:

```shell
node scripts/configure-origins.mjs --mode local
node --test "tests/*.test.mjs"
node vendor/agentic-web/skills/agentify-website/scripts/check_partner.mjs http://localhost:8081/trailpulse_conditions --origin http://127.0.0.1:8080
node vendor/agentic-web/skills/agentify-website/scripts/check_partner.mjs http://[::1]:8083/gearloop_coop --origin http://127.0.0.1:8080
node vendor/agentic-web/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8080/morphcraft_store
```

---

## Deploying to 3 Distinct Public HTTPS Origins (Cloudflare Pages / Netlify)

Because same-origin links skip browser Consent Cards (`requiresThirdPartyApproval`), deploy each folder under `sites/` as its own static origin (each ships with exact `_headers` for CORS and `/runtime/sandbox-worker.js` CSP):

```shell
# 1. Deploy the 3 static sites (e.g. Cloudflare Pages)
npx wrangler pages deploy sites/trailpulse --project-name trailpulse-conditions
npx wrangler pages deploy sites/gearloop --project-name gearloop-coop
npx wrangler pages deploy sites/morphcraft --project-name morphcraft-gear

# 2. Wire the exact public HTTPS origins across manifests, links.json, HOCON & write-window.js
node scripts/configure-origins.mjs \
  --morphcraft https://morphcraft-gear.pages.dev \
  --trailpulse https://trailpulse-conditions.pages.dev \
  --gearloop https://gearloop-coop.pages.dev

# 3. Redeploy with updated cross-origin links & verify live with check_partner.mjs
```

---

## Using `packages/morph-shell/` in Your Own Open Agentic Website

```js
import { getSharedWebMCPAdapter } from "./js/vendor/webmcp-adapter.js";

export function registerActions(actions) {
  const webmcp = getSharedWebMCPAdapter({ siteId: "my-site" });
  const wrapped = webmcp.wrapActionRegistry(actions);
  wrapped.register({ /* standard site-actions definition */ });
}
```

## License

Apache License 2.0 — see [LICENSE](LICENSE).
