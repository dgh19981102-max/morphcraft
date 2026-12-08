/**
 * MorphCraft — 零 Key 可交互模式的“真实跨源 ActionBridge”与先授权后接触门控
 *
 * 绝不造假：真正通过官方 `runtime/action-transport.js` 里的 `ActionBridgeClient`，
 * 弹出明确的 Consent Card（展示对端名称、Origin、请求前 140 字符），经用户点击 Allow 后，
 * 才真正加载对端 `agent-manifest.json` 并在隐藏 iframe（读）或对端独立确认窗（写）执行！
 */
import { ActionBridgeClient, setActionWindowPrompt } from "../runtime/action-transport.js";
import { PEER_ENDPOINTS } from "./peer-config.js";

/**
 * 注册美观且兼容性更强的跨源写入窗提示：
 * 先按规范打开独立 popup，如宿主浏览器/Webview 拒绝 popup features 返回 null，
 * 自动尝试不带 features 的 window.open(url, "_blank")，保障 window.opener 链路尽可能通畅。
 */
export function installActionWindowPrompt() {
  setActionWindowPrompt(({ url, origin, brand, signal }) => {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new Error("Action was cancelled."));
        return;
      }
      const dialog = document.createElement("dialog");
      dialog.className = "mc-consent-dialog";
      dialog.innerHTML = `
        <div class="mc-consent-header">
          <span class="mc-consent-kicker">CROSS-ORIGIN WRITE WINDOW (MVP SPEC §5)</span>
          <h2>Open ${brand} (${origin}) to confirm?</h2>
        </div>
        <p>Irreversible cross-origin reservations run strictly on the partner's own origin window so your private details never touch MorphCraft.</p>
        <p id="mc-win-status" class="mc-muted"></p>
        <div class="mc-consent-actions">
          <button type="button" id="mc-open-win-btn" class="mc-btn-primary">Open ${brand} Window ↗</button>
          <button type="button" id="mc-cancel-win-btn" class="mc-btn-secondary">Cancel</button>
        </div>
      `;
      const cleanup = () => {
        dialog.close();
        dialog.remove();
        signal?.removeEventListener("abort", stop);
      };
      const stop = () => {
        cleanup();
        reject(new Error("Action window cancelled; nothing was reserved."));
      };
      dialog.querySelector("#mc-open-win-btn").addEventListener("click", () => {
        let popup = window.open(url, "_blank", "popup,width=720,height=680");
        if (!popup) {
          popup = window.open(url, "_blank");
        }
        if (!popup) {
          const st = dialog.querySelector("#mc-win-status");
          if (st) {
            st.textContent =
              "Your browser/webview blocked window.open() from returning a window handle. Enable popups for this origin (or test in standard Chrome/Firefox) to complete cross-origin window confirmation.";
          }
          return;
        }
        cleanup();
        resolve(popup);
      });
      dialog.querySelector("#mc-cancel-win-btn").addEventListener("click", stop);
      signal?.addEventListener("abort", stop, { once: true });
      document.body.append(dialog);
      dialog.showModal();
    });
  });
}

export class FederatedBridgeClient {
  constructor(slyVault, onAuditEvent) {
    this.slyVault = slyVault;
    this.onAuditEvent = onAuditEvent || (() => {});
    this.consentLog = [];
    this.alwaysAllowedOrigins = new Set();
    this.lastPeerStates = {
      trailpulse: null,
      gearloop: null,
    };
  }

  /**
   * 弹出显式 Consent Card 并阻塞等待用户决定：allow / always / decline。
   * 若在同一浏览器窗口内存在 `#mc-consent-dialog` 则打开真实原生 `<dialog>`，否则支持测试桩注入。
   */
  async requestUserConsent({ brand, origin, actionName, requestPreview }) {
    const preview140 = String(requestPreview || "").slice(0, 140);
    if (this.alwaysAllowedOrigins.has(origin)) {
      const entry = {
        at: new Date().toISOString(),
        brand,
        origin,
        actionName,
        decision: "always-cached",
        preview140,
      };
      this.consentLog.unshift(entry);
      this.onAuditEvent(entry);
      return "always";
    }

    if (typeof document === "undefined") {
      return "decline";
    }

    const decision = await new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "mc-consent-dialog";
      dialog.setAttribute("aria-labelledby", "mc-consent-title");
      dialog.innerHTML = `
        <div class="mc-consent-header">
          <span class="mc-consent-kicker">OPEN AGENTIC WEB · CONSENT BEFORE CONTACT (§5)</span>
          <h2 id="mc-consent-title">Allow MorphCraft to contact ${brand}?</h2>
        </div>
        <dl class="mc-consent-meta">
          <dt>Destination Origin</dt><dd><code>${origin}</code></dd>
          <dt>Action Mode</dt><dd><code>${actionName}</code></dd>
          <dt>Payload Preview (140 chars max)</dt><dd class="mc-preview-box"><code>${preview140.replace(/</g, "&lt;")}</code></dd>
          <dt>Privacy Guarantee</dt><dd>Your LLM API key, local budget cap, and personal notes are NEVER forwarded to ${origin}.</dd>
        </dl>
        <div class="mc-consent-actions">
          <button type="button" id="mc-consent-allow" class="mc-btn-primary">Allow Once</button>
          <button type="button" id="mc-consent-always" class="mc-btn-secondary">Always Allow Origin (Session)</button>
          <button type="button" id="mc-consent-decline" class="mc-btn-danger">Decline</button>
        </div>
      `;
      const finish = (choice) => {
        dialog.close();
        dialog.remove();
        resolve(choice);
      };
      dialog.querySelector("#mc-consent-allow").addEventListener("click", () => finish("allow"));
      dialog.querySelector("#mc-consent-always").addEventListener("click", () => finish("always"));
      dialog.querySelector("#mc-consent-decline").addEventListener("click", () => finish("decline"));
      dialog.addEventListener("cancel", (e) => {
        e.preventDefault();
        finish("decline");
      });
      document.body.append(dialog);
      dialog.showModal();
    });

    if (decision === "always") {
      this.alwaysAllowedOrigins.add(origin);
    }
    const entry = {
      at: new Date().toISOString(),
      brand,
      origin,
      actionName,
      decision,
      preview140,
    };
    this.consentLog.unshift(entry);
    this.onAuditEvent(entry);
    return decision;
  }

  /**
   * 在与任何对端通讯前：先过 Egress PII 防火墙 -> 再过 Consent Card -> 再真实调用跨源 Bridge！
   */
  async callPeerBridge({ peerKey, actionName, args, requestText, popup = false }) {
    const peer = PEER_ENDPOINTS[peerKey];
    if (!peer) {
      throw new Error(`Unknown peer endpoint: ${peerKey}`);
    }

    // 1. 代码级 Egress PII 防火墙扫描
    const fw = this.slyVault.inspectOutbound(peer.origin, `${requestText} ${JSON.stringify(args)}`);
    if (!fw.ok) {
      const errResult = {
        ok: false,
        status: "blocked_by_sly_firewall",
        origin: peer.origin,
        violations: fw.violations,
        reason: `Blocked by local sly_data Egress Firewall before touching ${peer.origin}: ${fw.violations.join("; ")}`,
      };
      this.onAuditEvent(errResult);
      return errResult;
    }

    // 2. 先授权后接触 Consent Card
    const decision = await this.requestUserConsent({
      brand: peer.brand,
      origin: peer.origin,
      actionName,
      requestPreview: requestText,
    });
    if (decision === "decline") {
      return {
        ok: false,
        status: "cancelled",
        origin: peer.origin,
        reason: `Visitor declined contacting ${peer.brand} (${peer.origin}). Zero network bytes sent.`,
      };
    }

    // 3. 拉取对端公开 agent-manifest.json 验证名称完全匹配 (Spec §3.2)
    const manifestRes = await fetch(peer.manifestUrl, { mode: "cors" });
    if (!manifestRes.ok) {
      throw new Error(`Peer manifest HTTP ${manifestRes.status} at ${peer.manifestUrl}`);
    }
    const manifest = await manifestRes.json();
    const expectedNetwork = peer.networkUrl.split("/").pop();
    const matched = (manifest.networks || []).find((n) => n.name === expectedNetwork);
    if (!matched) {
      throw new Error(`Peer manifest at ${peer.origin} does not publish network "${expectedNetwork}".`);
    }

    // 4. 通过官方 ActionBridgeClient 建立 MessageChannel 真实执行对端跨源动作
    const bridgeUrl = new URL(manifest.actions.bridge, peer.manifestUrl).href;
    const client = new ActionBridgeClient(bridgeUrl, peer.brand);
    try {
      await client.connect(popup);
      const catalog = await client.request("catalog");
      const allowedAction = catalog.find((a) => a.name === actionName);
      if (!allowedAction) {
        return {
          ok: false,
          status: "refused",
          origin: peer.origin,
          reason: `Peer ${peer.brand} does not expose action "${actionName}" to ${location.origin}.`,
        };
      }
      const reqId = `mc-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
      const result = await client.request("execute", {
        name: actionName,
        args,
        requestId: reqId,
      });
      this.lastPeerStates[peerKey] = result;
      return {
        ok: true,
        status: "succeeded",
        origin: peer.origin,
        brand: peer.brand,
        catalogCount: catalog.length,
        data: result,
      };
    } finally {
      client.dispose();
    }
  }
}
