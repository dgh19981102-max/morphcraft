# Devpost Submission Copy — MorphCraft

## Project Title
**MorphCraft: The Living Adaptive Open Agentic Web Storefront**

## Tagline (max 200 chars)
A webpage that reshapes its live UI from browser-local intent, seals budgets in sly_data, exposes WebMCP tools, and collaborates across 3 origins with zero server runtime.

---

## Inspiration
Walk through the existing Open Agentic Websites directory and a pattern jumps out: nearly every site is a fixed web page with a chat box bolted to the bottom. Yet Section 7 of Cognizant AI Lab's **Worldwide Agentic Web MVP Specification** explicitly describes a bolder future:
> *"While examples of agentic sites tend to take the shape of chatbots, they need not necessarily be invoked in this manner. One can conceive of agents auto redesigning a web page as it is being used, through analysis of implied context and user behavior."*

At the same time, the official Open Agentic Web FAQ notes that **WebMCP (`navigator.modelContext`)** integration is still unimplemented in starter sites, and buyers rarely want to broadcast their private family budget caps, trip notes, or pickup emails just to check whether they should buy or rent outdoor gear.

We built **MorphCraft** to solve all three at once: an outdoor equipment storefront that **live-morphs its own DOM and SVG telemetry** around user behavior, protects secrets inside browser-local **`sly_data`**, mirrors its capabilities bidirectionally into **WebMCP**, and orchestrates across **three independent HTTPS origins**.

---

## What it does
MorphCraft connects **3 standalone Open Agentic Websites** running entirely in the visitor's browser (no server-side agent runtime, zero site-funded LLM lock-in):

1. **Origin A — MorphCraft (`morphcraft_store`, 3-agent Neuro SAN network)**:
   - **Zero-Chat Living UI Morphing**: Pinning two products for comparison, repeatedly sorting by grams, or updating private group size and trip cadence in the local `sly_data` vault automatically morphs the page across four distinct layouts:
     - *Alpine Editorial Explore* (clean 8-SKU hardware studio)
     - *Ultralight Alpine Lab* (SVG Gram-Weight vs. Temperature Scatter Matrix + Base-Weight Gauge)
     - *Family Rent-vs-Buy Workbench* (3-year cumulative Buy vs. Co-op Rent financial waterfall calibrated locally against the sealed budget cap)
     - *WCAG AAA Rapid Decision Matrix* (high-contrast spec-winner table)
   - **Zero-Key Instant Evaluation + Mozilla Otari BYOK**: Works in 15 seconds with zero API key via deterministic scenarios and genuine cross-origin `ActionBridgeClient` calls, while natively embedding the official `runtime/` with **Connect with Otari**, OpenRouter, OpenAI, Anthropic, and local Ollama.
   - **Protocol X-Ray & §6 Conformance Lab**: Built-in drawer inspecting active origins, 140-char Consent Cards, `sly_data` Egress PII Firewall blocks, registered WebMCP tools, and a live 7-check MVP §6 test runner.

2. **Origin B — TrailPulse Conditions (`trailpulse_conditions`, 2-agent Neuro SAN peer)**:
   - Publishes alpine & family route weather envelopes and deterministic safety thresholds (min sleeping bag °C, ASTM pad R-value, peak wind km/h).
   - Shares read-only `get_trail_catalog` and `get_trail_thresholds` via `bridge/action-bridge.html` (`callerOrigins: ["*"]`). After visitor Consent Card approval, MorphCraft runs TrailPulse in a hidden iframe and overlays TrailPulse's red safety floor directly onto the live SVG scatter chart.

3. **Origin C — GearLoop Co-op (`gearloop_coop`, 2-agent Neuro SAN rental peer)**:
   - Shares read-only quotes (`quote_rental_bundle`) via hidden iframe **plus** an explicit origin-allowlisted `write-window.js` confirmation flow (`reserve_rental_bundle`).
   - When reserving a weekend family bundle, GearLoop opens its **own isolated window** where the visitor enters their private name, email, and pickup date—MorphCraft and its LLM receive **only** an anonymized reservation code (`GLP-...`) and cryptographic receipt digest.

4. **Open-Source Drop-In `packages/morph-shell/`**:
   - `webmcp-adapter.js`: Zero-dependency ESM bridge mirroring `site-actions.js` onto `navigator.modelContext` while enforcing `irreversible` confirmation gates.
   - `morph-shell.js`: Reusable `MorphIntentEngine` + `<morph-badge>` Web Component.

---

## How we built it
- **Strict Conformance First**: Every network (`morphcraft_store.hocon`, `trailpulse_conditions.hocon`, `gearloop_coop.hocon`) was compiled and validated with `build_network.mjs --check` (0 errors, 0 warnings) and verified cross-origin using `check_partner.mjs` across 3 distinct origins.
- **Unmodified Official Runtime**: Copied `skills/agentify-website/runtime/` verbatim into all 3 sites, pairing local `website_*` tools (`get_store_state`, `apply_morph_mode`, `evaluate_kit`, `get_privacy_audit`, `add_to_cart`, `place_gear_order`) with custom `AssistantMount.DIALOGS` review modals and `setActionWindowPrompt` cross-origin UX.
- **Deterministic Math & Privacy Firewall**: Built pure-JS engineering calculators (`KitEngine`), Web Crypto SHA-256 receipts, and an Egress PII Firewall (`SlyVault`) that traps emails, phone numbers, names, and `$budget` leaks before a Consent Card ever asks to touch a peer origin.
- **Static Zero-Ops Hosting Ready**: Every site ships with exact `_headers` for CORS (`Access-Control-Allow-Origin: *` on `agent-manifest.json`, `.network.json`, `links.json`, `agent-mcp.json`, `.well-known/*`), sandbox Worker CSP, and unblocked `/bridge/` framing.

---

## Challenges we ran into
1. **Strict Action Object Schema Validation**: Registering an untyped nested object schema in `site-actions.js` caused `runtime/actions.js` (`checkSchema`) to fail closed with `Object schema requires properties`. Adding strict nested `properties` + automated `ActionRegistry` registration tests across all 3 sites fixed it cleanly.
2. **Same-Origin Consent Bypass Trap**: During early prototyping, hosting multiple paths under a single origin bypassed third-party Consent Cards (`requiresThirdPartyApproval`). We engineered a reproducible `scripts/configure-origins.mjs` pipeline that binds and validates 3 truly separate origins in both local loopback tests (`127.0.0.1`, `localhost`, `[::1]`) and production HTTPS domains.
3. **Browser Popup Handles Across Embedded Webviews**: Strict embedded webviews can return `null` on `window.open(..., "popup,...")` even when opening a tab, starving `window.opener` handshakes. Using the official `setActionWindowPrompt` hook, we added clean fallback detection and transparent operator guidance while preserving the spec's top-level window boundary for writes.

---

## Accomplishments that we're proud of
- **Zero-warning, 100% passing official checks** across all 3 sites (`build_network.mjs --check`, `check_partner.mjs`, `7/7` Node unit tests, and `7/7` live in-browser §6 conformance checks).
- **Real cross-origin reads AND origin-isolated writes** working together seamlessly with zero-key instant interactivity plus **Connect with Otari** BYOK support.
- **Shipping reusable infrastructure (`packages/morph-shell/`)** that brings `navigator.modelContext` (WebMCP) compatibility and `<morph-badge>` adaptive UI primitives to any Open Agentic Website.

---

## What we learned
Declarative agent networks plus browser-enforced origin boundaries unlock UI patterns impossible in centralized chatbots: the browser itself becomes a verifiable trust broker where **the model proposes, deterministic code validates, and the visitor owns every consent, secret, and irreversible write**.

---

## What's next for MorphCraft
- Submitting MorphCraft, TrailPulse Conditions, and GearLoop Co-op to `docs/agentic_websites.md` so other challenge builders can call our trail safety and rental bridges directly.
- Adding WebGPU/WebLLM optional local inference profiles alongside Mozilla Otari so offline backcountry expedition planning works with zero external network calls.
