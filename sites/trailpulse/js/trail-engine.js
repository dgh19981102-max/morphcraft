/**
 * TrailPulse Conditions — 纯业务与实时 Open-Meteo 气象阈值计算引擎 (无 DOM 依赖)
 */
import { TRAIL_ROUTES } from "./trail-data.js";

export class TrailEngine {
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
        lat: r.lat,
        lon: r.lon,
        elevationM: r.elevationM,
        style: r.style,
        difficulty: r.difficulty,
        recommendedThresholds: r.recommendedThresholds,
        advisoryUrl: r.advisoryUrl,
      })),
    };
  }

  static routeIds() {
    return TRAIL_ROUTES.map((r) => r.id);
  }

  /**
   * 同步计算指定路线与月份的历史气象基线门槛。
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

    const safeBagTempC = Math.min(route.recommendedThresholds.minSleepingBagTempC, forecast.minNightC - 4);
    const safeWindKmh = Math.max(route.recommendedThresholds.minTentWindKmh, forecast.peakWindKmh + 7);
    const safePadR =
      forecast.minNightC <= -2
        ? Math.max(4.0, route.recommendedThresholds.minPadRValue)
        : route.recommendedThresholds.minPadRValue;

    return {
      ok: true,
      siteName: "TrailPulse Conditions",
      routeId: route.id,
      routeName: route.name,
      region: route.region,
      lat: route.lat,
      lon: route.lon,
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
      telemetrySource: "SEASONAL BASELINE",
      issuedAt: new Date().toISOString(),
    };
  }

  /**
   * 异步查询 Open-Meteo 实时 CORS 7 日高山/营地预报，与历史最严基线保守取交集；
   * 若网络离线或超过 3.5 秒自动无缝回退，绝不抛错中断流程。
   */
  static async getLiveThresholds(args = {}) {
    const baseline = TrailEngine.getThresholds(args);
    if (!baseline.ok) return baseline;
    if (args.live === false || typeof fetch !== "function") {
      return {
        ...baseline,
        telemetrySource: "SEASONAL BASELINE (OFFLINE FALLBACK)",
      };
    }

    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${baseline.lat}&longitude=${baseline.lon}` +
      `&daily=temperature_2m_min,temperature_2m_max,wind_speed_10m_max&forecast_days=7&timezone=auto`;

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;

    try {
      const res = await fetch(url, {
        mode: "cors",
        signal: controller?.signal,
      });
      if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
      const json = await res.json();
      const daily = json?.daily || {};
      const mins = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min.filter(Number.isFinite) : [];
      const maxs = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max.filter(Number.isFinite) : [];
      const winds = Array.isArray(daily.wind_speed_10m_max) ? daily.wind_speed_10m_max.filter(Number.isFinite) : [];

      if (!mins.length || !winds.length) {
        throw new Error("Incomplete Open-Meteo daily payload");
      }

      const liveMinNightC = Math.round(Math.min(...mins) * 10) / 10;
      const liveMaxDayC = maxs.length ? Math.round(Math.max(...maxs) * 10) / 10 : baseline.forecast.maxDayC;
      const livePeakWindKmh = Math.round(Math.max(...winds));

      // 科学保守策略：实况温度更低或风速更大时立刻收紧阈值，同时保留高海拔历史安全底线
      const effectiveMinNight = Math.min(baseline.forecast.minNightC, liveMinNightC);
      const effectiveWind = Math.max(baseline.forecast.peakWindKmh, livePeakWindKmh);

      const liveBagTempC = Math.round(Math.min(baseline.thresholds.minSleepingBagTempC, effectiveMinNight - 4));
      const liveWindKmh = Math.round(Math.max(baseline.thresholds.minTentWindKmh, effectiveWind + 7));
      const livePadR = effectiveMinNight <= -2 ? Math.max(4.0, baseline.thresholds.minPadRValue) : baseline.thresholds.minPadRValue;

      return {
        ...baseline,
        telemetrySource: "OPEN-METEO LIVE 7-DAY",
        liveForecast: {
          minNightC: liveMinNightC,
          maxDayC: liveMaxDayC,
          peakWindKmh: livePeakWindKmh,
          windowDays: mins.length,
        },
        thresholds: {
          minSleepingBagTempC: liveBagTempC,
          minPadRValue: livePadR,
          minTentWindKmh: liveWindKmh,
          targetPackBaseG: baseline.thresholds.targetPackBaseG,
        },
        issuedAt: new Date().toISOString(),
      };
    } catch {
      return {
        ...baseline,
        telemetrySource: "SEASONAL BASELINE (OFFLINE FALLBACK)",
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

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
