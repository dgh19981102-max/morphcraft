/**
 * TrailPulse Conditions — 纯业务计算引擎 (无 DOM 依赖，可同时被主站与隐藏 Bridge 安全导入)
 */
import { TRAIL_ROUTES } from "./trail-data.js";

export class TrailEngine {
  /**
   * 列出所有公开线路的紧凑概览，可选按风格过滤。
   * @param {string} [style] - 可选 "alpine_solo" 或 "family_camp"。
   * @returns {object} 路线目录对象。
   */
  static listCatalog(style = "") {
    const cleanStyle = String(style || "").trim();
    const filtered = cleanStyle
      ? TRAIL_ROUTES.filter((r) => r.style === cleanStyle)
      : TRAIL_ROUTES;
    return {
      ok: true,
      sourceOrigin: typeof location !== "undefined" ? location.origin : "https://trailpulse.local",
      siteName: "TrailPulse Conditions",
      count: filtered.length,
      routes: filtered.map((r) => ({
        id: r.id,
        name: r.name,
        region: r.region,
        elevationM: r.elevationM,
        style: r.style,
        difficulty: r.difficulty,
        recommendedThresholds: r.recommendedThresholds,
        advisoryUrl: r.advisoryUrl,
      })),
    };
  }

  /**
   * 返回合法路线 ID 枚举供 JSON Schema 约束使用。
   * @returns {string[]} 路线 ID 数组。
   */
  static routeIds() {
    return TRAIL_ROUTES.map((r) => r.id);
  }

  /**
   * 计算指定路线与月份（jul / aug / sep）的准确低温、阵风与装备门槛。
   * @param {{ routeId: string, month?: string }} args - 查询参数。
   * @returns {object} 路线阈值回执或 `{ ok: false, reason }`。
   */
  static getThresholds(args = {}) {
    const route = TRAIL_ROUTES.find((r) => r.id === args.routeId);
    if (!route) {
      return {
        ok: false,
        field: "routeId",
        reason: `Unknown route "${args.routeId}". Valid routes: ${TRAIL_ROUTES.map((r) => r.id).join(", ")}.`,
      };
    }
    const month = String(args.month || "sep").toLowerCase();
    const forecast = route.monthly[month];
    if (!forecast) {
      return {
        ok: false,
        field: "month",
        reason: `Month "${month}" is outside the active bulletin window (jul, aug, sep).`,
      };
    }

    // 根据当月夜温在基础阈值之上做动态安全冗余收紧
    const safeBagTempC = Math.min(route.recommendedThresholds.minSleepingBagTempC, forecast.minNightC - 4);
    const safeWindKmh = Math.max(route.recommendedThresholds.minTentWindKmh, forecast.peakWindKmh + 7);
    const safePadR = forecast.minNightC <= -2
      ? Math.max(4.0, route.recommendedThresholds.minPadRValue)
      : route.recommendedThresholds.minPadRValue;

    return {
      ok: true,
      siteName: "TrailPulse Conditions",
      routeId: route.id,
      routeName: route.name,
      region: route.region,
      elevationM: route.elevationM,
      month,
      forecast,
      thresholds: {
        minSleepingBagTempC: safeBagTempC,
        minPadRValue: safePadR,
        minTentWindKmh: safeWindKmh,
        targetPackBaseG: route.recommendedThresholds.targetPackBaseG,
      },
      hazards: route.hazards,
      advisoryUrl: route.advisoryUrl,
      issuedAt: new Date().toISOString(),
    };
  }

  /**
   * 评估一套装备数值是否满足指定路线某月的气象安全门槛。
   * @param {object} args - 含 routeId, month, bagTempC, padRValue, tentWindKmh。
   * @returns {object} 客观安全检查结果（不含用户私人信息）。
   */
  static assessKitSafety(args = {}) {
    const t = TrailEngine.getThresholds({ routeId: args.routeId, month: args.month });
    if (!t.ok) return t;
    const bagOk = typeof args.bagTempC === "number" ? args.bagTempC <= t.thresholds.minSleepingBagTempC : null;
    const padOk = typeof args.padRValue === "number" ? args.padRValue >= t.thresholds.minPadRValue : null;
    const windOk = typeof args.tentWindKmh === "number" ? args.tentWindKmh >= t.thresholds.minTentWindKmh : null;

    const checks = [bagOk, padOk, windOk].filter((x) => x !== null);
    const allPassed = checks.length > 0 && checks.every(Boolean);

    return {
      ok: true,
      routeId: t.routeId,
      routeName: t.routeName,
      month: t.month,
      verdict: checks.length === 0 ? "NO_SPECS_GIVEN" : allPassed ? "PASS" : "MARGIN_BELOW_THRESHOLD",
      thresholds: t.thresholds,
      checks: {
        sleepingBagPass: bagOk,
        padRValuePass: padOk,
        tentWindPass: windOk,
      },
    };
  }
}
