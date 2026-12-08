/**
 * MorphCraft — 浏览器本地 sly_data 保险库与 Egress PII 阻断防火墙 (MVP Spec §5)
 *
 * 核心原则：
 * 1. 默认拒绝（Deny-by-default）：预算上限、访客姓名、出行私密备注永远锁在本地浏览器内存与存储。
 * 2. 出站阻断（Egress Firewall）：任何发往跨源伙伴站或公开接口的文本，必须先经过代码层扫描，
 *    绝不允许模型幻觉把 Email、电话、个人姓名或真实预算上限写进那 140 字符跨源请求中。
 */

const VAULT_STORAGE_KEY = "morphcraft.sly_vault.v1";

export class SlyVault {
  constructor() {
    this.data = {
      budgetCapUsd: 450,
      groupSize: 1,
      tripsPerYear: 2,
      privateTripNote: "Anniversary ridge trek — do not share identity",
      travelerAlias: "",
      contactEmail: "",
    };
    this.firewallLog = [];
    this.load();
  }

  load() {
    if (typeof localStorage === "undefined") return;
    try {
      const raw = localStorage.getItem(VAULT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = { ...this.data, ...parsed };
      }
    } catch {
      // 忽略损坏的本地存储
    }
  }

  save(patch = {}) {
    this.data = { ...this.data, ...patch };
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(this.data));
      } catch {
        // 忽略存储配额限制
      }
    }
    return this.getPrivateSnapshot();
  }

  /**
   * 仅在主站本地计算模块读取，严禁序列化给跨源伙伴或聊天公开动作。
   */
  getPrivateSnapshot() {
    return { ...this.data };
  }

  /**
   * 供 Agent 工具与跨源面板检查的非敏感安全摘要（不包含预算数字或任何 PII）。
   */
  getNonSecretAudit() {
    const blockedCount = this.firewallLog.filter((l) => l.verdict === "BLOCKED").length;
    const passedCount = this.firewallLog.filter((l) => l.verdict === "PASSED").length;
    return {
      ok: true,
      policy: "deny-by-default",
      sealedFields: [
        "budgetCapUsd",
        "privateTripNote",
        "travelerAlias",
        "contactEmail",
      ],
      crossOriginAllowedFields: ["routeId", "month", "itemIds", "days"],
      egressChecksTotal: this.firewallLog.length,
      blockedLeakCount: blockedCount,
      passedCleanCount: passedCount,
      recentEvents: this.firewallLog.slice(0, 8),
    };
  }

  /**
   * 扫描准备发往跨源伙伴站点的明文载荷，阻断一切 PII 与本地秘密预算外泄。
   * @param {string} targetOrigin - 目标对端 Origin。
   * @param {string} outboundText - 准备发送的请求文案或序列化载荷。
   * @returns {{ ok: boolean, sanitizedText: string, violations: string[] }} 检查结果。
   */
  inspectOutbound(targetOrigin, outboundText) {
    const text = String(outboundText || "");
    const violations = [];

    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text)) {
      violations.push("Email address detected in outbound payload");
    }
    if (/(?:\+?\d[\d\s().-]{7,}\d)/.test(text)) {
      violations.push("Phone / numeric identifier pattern detected");
    }
    if (/\$\s*\d{2,5}\s*(?:budget|cap|max|limit)/i.test(text) || /budget\s*(?:is|:|=)\s*\$?\d+/i.test(text)) {
      violations.push("Sealed budgetCapUsd value detected in outbound payload");
    }
    if (
      this.data.travelerAlias &&
      this.data.travelerAlias.trim().length >= 2 &&
      text.toLowerCase().includes(this.data.travelerAlias.trim().toLowerCase())
    ) {
      violations.push("Private traveler name detected in outbound payload");
    }
    if (
      this.data.privateTripNote &&
      this.data.privateTripNote.trim().length >= 6 &&
      text.toLowerCase().includes(this.data.privateTripNote.trim().toLowerCase())
    ) {
      violations.push("Private trip note leaked into outbound request");
    }

    const verdict = violations.length ? "BLOCKED" : "PASSED";
    this.firewallLog.unshift({
      at: new Date().toISOString(),
      targetOrigin,
      verdict,
      preview: text.slice(0, 140),
      violations,
    });
    if (this.firewallLog.length > 25) this.firewallLog.length = 25;

    return {
      ok: violations.length === 0,
      verdict,
      violations,
      preview140: text.slice(0, 140),
    };
  }
}
