/**
 * MorphShell — 隐式行为意图推演与活网页变形引擎 (Apache-2.0)
 *
 * 对应 Open Agentic Web MVP Spec §7:
 * "agents auto redesigning a web page as it is being used, through analysis of
 * implied context and user behavior."
 * 全程纯浏览器本地推演，不将私人行为权重上传给任何第三方网站或未授权路由器。
 */

export const MORPH_MODES = {
  explore: {
    id: "explore",
    title: "Alpine Editorial Explore",
    shortLabel: "Editorial",
    summary: "Clean product studio for browsing alpine & camp hardware without clutter.",
    layoutClass: "morph-explore",
  },
  ultralight_alpine: {
    id: "ultralight_alpine",
    title: "Ultralight Alpine Weight & Threshold Lab",
    shortLabel: "Ultralight Lab",
    summary:
      "Live gram-weight vs. temperature scatter matrix, base-weight gauge, and TrailPulse origin safety line.",
    layoutClass: "morph-ultralight",
  },
  family_rent_buy: {
    id: "family_rent_buy",
    title: "Family Weekend Buy-vs-Rent Financial Workbench",
    shortLabel: "Rent vs. Buy",
    summary:
      "3-year local break-even waterfall against your sealed budget cap + live GearLoop Co-op bridge quotes.",
    layoutClass: "morph-family",
  },
  rapid_compare: {
    id: "rapid_compare",
    title: "High-Contrast Rapid Decision Matrix",
    shortLabel: "Rapid Compare",
    summary:
      "WCAG AAA high-contrast side-by-side matrix surfacing spec winners and one-click local checkout.",
    layoutClass: "morph-compare",
  },
};

export class MorphIntentEngine {
  /**
   * 初始化行为意图推演状态机。
   * @param {object} [initial] - 可选初始状态。
   */
  constructor(initial = {}) {
    this.mode = initial.mode && MORPH_MODES[initial.mode] ? initial.mode : "explore";
    this.source = "initial";
    this.rationale = "Default editorial canvas ready. Interact or select a live scenario to morph.";
    this.signals = {
      comparedIds: [],
      weightFocusCount: 0,
      alpineCategoryClicks: 0,
      groupSize: Number(initial.groupSize) || 1,
      tripsPerYear: Number(initial.tripsPerYear) || 2,
      budgetCapUsd: Number(initial.budgetCapUsd) || 950,
      highContrastRequested: false,
      lastEvent: "init",
    };
    this.history = [
      {
        mode: this.mode,
        source: "initial",
        rationale: this.rationale,
        at: new Date().toISOString(),
      },
    ];
  }

  /**
   * 显式切换或由 Agent/场景触发布局变形。
   * @param {string} targetMode - 目标模式 ID。
   * @param {object} [meta] - 触发来源与解释说明。
   * @returns {object} 最新布局快照。
   */
  applyMode(targetMode, meta = {}) {
    if (!MORPH_MODES[targetMode]) {
      throw new Error(`Unsupported morph mode: ${targetMode}`);
    }
    this.mode = targetMode;
    this.source = meta.source || "agent_tool";
    this.rationale =
      meta.rationale || `Morphed layout into ${MORPH_MODES[targetMode].title}.`;
    if (typeof meta.groupSize === "number") {
      this.signals.groupSize = Math.max(1, Math.min(8, meta.groupSize));
    }
    if (typeof meta.tripsPerYear === "number") {
      this.signals.tripsPerYear = Math.max(1, Math.min(20, meta.tripsPerYear));
    }
    this.history.unshift({
      mode: this.mode,
      source: this.source,
      rationale: this.rationale,
      at: new Date().toISOString(),
    });
    if (this.history.length > 20) this.history.length = 20;
    return this.snapshot();
  }

  /**
   * 记录一次隐式浏览器交互事件，并在跨过清晰阈值时自动推演建议/执行网页变形。
   * @param {string} eventType - 事件类型，如 toggle_compare / weight_sort / vault_update / accessibility_toggle。
   * @param {object} [payload] - 事件负载。
   * @returns {{ morphed: boolean, snapshot: object }} 是否触发了自动变形及当前快照。
   */
  recordSignal(eventType, payload = {}) {
    this.signals.lastEvent = eventType;
    let nextMode = null;
    let reason = "";

    if (eventType === "toggle_compare" && payload.itemId) {
      const idx = this.signals.comparedIds.indexOf(payload.itemId);
      if (idx >= 0) {
        this.signals.comparedIds.splice(idx, 1);
      } else {
        this.signals.comparedIds.push(payload.itemId);
        if (this.signals.comparedIds.length > 4) {
          this.signals.comparedIds.shift();
        }
      }
      if (this.signals.comparedIds.length >= 2 && this.mode === "explore") {
        nextMode = "rapid_compare";
        reason = `Auto-morphed after pinning ${this.signals.comparedIds.length} items for side-by-side comparison.`;
      }
    } else if (eventType === "weight_sort" || eventType === "alpine_filter") {
      this.signals.weightFocusCount += 1;
      if (payload.isAlpine) this.signals.alpineCategoryClicks += 1;
      if (this.signals.weightFocusCount >= 2 && this.mode !== "ultralight_alpine") {
        nextMode = "ultralight_alpine";
        reason =
          "Auto-morphed after repeated gram-weight sorting and alpine gear inspection.";
      }
    } else if (eventType === "vault_update") {
      if (typeof payload.groupSize === "number") {
        this.signals.groupSize = Math.max(1, Math.min(8, payload.groupSize));
      }
      if (typeof payload.tripsPerYear === "number") {
        this.signals.tripsPerYear = Math.max(1, Math.min(20, payload.tripsPerYear));
      }
      if (typeof payload.budgetCapUsd === "number") {
        this.signals.budgetCapUsd = Math.max(100, Math.min(5000, payload.budgetCapUsd));
      }
      if (this.signals.groupSize >= 2 && this.signals.tripsPerYear <= 4) {
        nextMode = "family_rent_buy";
        reason = `Auto-morphed for ${this.signals.groupSize}-person group (${this.signals.tripsPerYear} trips/yr) to compare buying vs. cooperative rental.`;
      } else if (this.signals.groupSize === 1 && this.signals.tripsPerYear >= 4) {
        nextMode = "ultralight_alpine";
        reason = `Auto-morphed for frequent solo expeditions (${this.signals.tripsPerYear} trips/yr).`;
      }
    } else if (eventType === "accessibility_toggle") {
      this.signals.highContrastRequested = Boolean(payload.enabled);
      if (this.signals.highContrastRequested) {
        nextMode = "rapid_compare";
        reason = "Auto-morphed to WCAG AAA high-contrast decision matrix on request.";
      }
    }

    if (nextMode && nextMode !== this.mode) {
      this.applyMode(nextMode, { source: "implied_behavior", rationale: reason });
      return { morphed: true, snapshot: this.snapshot() };
    }
    return { morphed: false, snapshot: this.snapshot() };
  }

  /**
   * 返回可安全公开给本地 UI 与 Agent 工具的非敏感布局快照。
   * 注：刻意屏蔽 budgetCapUsd 精确数字，保障私有上下文不随普通状态读泄漏。
   * @returns {object} 快照对象。
   */
  snapshot() {
    const def = MORPH_MODES[this.mode];
    return {
      mode: this.mode,
      title: def.title,
      shortLabel: def.shortLabel,
      summary: def.summary,
      layoutClass: def.layoutClass,
      source: this.source,
      rationale: this.rationale,
      comparedIds: [...this.signals.comparedIds],
      groupSize: this.signals.groupSize,
      tripsPerYear: this.signals.tripsPerYear,
      highContrastRequested: this.signals.highContrastRequested,
      history: [...this.history],
    };
  }
}

/**
 * 零依赖轻量 <morph-badge> Web Component，方便任何 Open Agentic Website 一行嵌入自变形状态指示器。
 */
export function registerMorphBadgeElement() {
  if (typeof customElements === "undefined" || customElements.get("morph-badge")) {
    return;
  }
  class MorphBadgeElement extends HTMLElement {
    static get observedAttributes() {
      return ["mode", "source"];
    }
    connectedCallback() {
      this.render();
    }
    attributeChangedCallback() {
      this.render();
    }
    render() {
      const mode = this.getAttribute("mode") || "explore";
      const source = this.getAttribute("source") || "local";
      const def = MORPH_MODES[mode] || MORPH_MODES.explore;
      this.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:#133A2E;color:#F7F6F2;font:600 12px/1.2 system-ui,sans-serif;letter-spacing:0.02em;">
        <span style="width:8px;height:8px;border-radius:50%;background:#E07A3F;display:inline-block;"></span>
        <span>Morph: ${def.shortLabel}</span>
        <span style="opacity:.72;font-weight:500;">(${source})</span>
      </span>`;
    }
  }
  customElements.define("morph-badge", MorphBadgeElement);
}
