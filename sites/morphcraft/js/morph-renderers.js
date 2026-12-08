/**
 * MorphCraft — 4 种活网页变形布局与矢量数据可视化渲染器
 * 专门负责生成无外部库依赖的 SVG 散点矩阵、背包负重仪表盘与 3 年买租瀑布柱状图。
 */
import { CATEGORY_ICONS, GEAR_CATALOG } from "./gear-data.js";
import { KitEngine } from "./kit-engine.js";

/**
 * 为 Ultralight Alpine 模式绘制：重量(g) vs 温标(°C) SVG 散点矩阵，并动态叠加 TrailPulse 红线门槛。
 */
export function renderUltralightScatterSvg(items, trailBulletin) {
  const width = 580;
  const height = 270;
  const padL = 54;
  const padR = 26;
  const padT = 36;
  const padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxWeight = 2400;
  const minTemp = -16;
  const maxTemp = 12;

  const xOf = (g) => padL + (Math.min(maxWeight, Math.max(0, g)) / maxWeight) * plotW;
  const yOf = (c) => padT + ((c - minTemp) / (maxTemp - minTemp)) * plotH;

  const filtered = items.filter((g) => g.weightG <= 2400);
  const thresholdTemp = trailBulletin?.thresholds?.minSleepingBagTempC;
  const thresholdLineY = typeof thresholdTemp === "number" ? yOf(thresholdTemp) : null;

  const points = filtered
    .map((item) => {
      const cx = xOf(item.weightG);
      const cy = yOf(item.tempRatingC);
      const safe = typeof thresholdTemp === "number" ? item.tempRatingC <= thresholdTemp : true;
      const color = safe ? "#133A2E" : "#C85A28";
      const anchorEnd = item.weightG > 1400;
      const textX = anchorEnd ? cx - 9 : cx + 9;
      const textAnchor = anchorEnd ? "end" : "start";
      let dy = 4;
      if (item.id === "aerotherm-r48") dy = -1;
      if (item.id === "stratus-carbon-1p") dy = -5;
      if (item.id === "jetforge-wind-stove") dy = 24;
      if (item.id === "glacierdown-m10") dy = 6;
      const leader =
        item.id === "jetforge-wind-stove"
          ? `<line x1="${cx.toFixed(1)}" y1="${(cy + 6).toFixed(1)}" x2="${(textX + 2).toFixed(1)}" y2="${(cy + dy - 8).toFixed(1)}" stroke="#9BA8A1" stroke-width="1" stroke-dasharray="2 2"/>`
          : "";
      return `
        <g class="mc-svg-pt">
          ${leader}
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="${color}" stroke="#FFFFFF" stroke-width="2"/>
          <text x="${textX.toFixed(1)}" y="${(cy + dy).toFixed(1)}" text-anchor="${textAnchor}" font-size="10.5" fill="#18221E" font-weight="600">${item.name.split(" ")[0]} (${item.weightG}g)</text>
        </g>`;
    })
    .join("");

  const thresholdOverlay =
    thresholdLineY !== null
      ? `
        <line x1="${padL}" y1="${thresholdLineY.toFixed(1)}" x2="${width - padR}" y2="${thresholdLineY.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="6 4"/>
        <rect x="${padL}" y="8" width="320" height="20" rx="5" fill="#FEF3F2" stroke="#FECDCA"/>
        <text x="${padL + 10}" y="22" font-size="10.5" font-weight="700" fill="#B42318">TrailPulse Floor ≤ ${thresholdTemp}°C (${trailBulletin.routeName})</text>
      `
      : `<text x="${padL}" y="21" font-size="11" fill="#5A6B64">Load TrailPulse bridge (Origin B) to overlay live alpine safety floor</text>`;

  return `
    <svg viewBox="0 0 ${width} ${height}" class="mc-chart-svg" role="img" aria-label="Gear Weight versus Temperature Rating Scatter Chart">
      <rect x="0" y="0" width="${width}" height="${height}" rx="12" fill="#FBFAF7" stroke="#DFDBD0"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${height - padB}" stroke="#9BA8A1"/>
      <line x1="${padL}" y1="${height - padB}" x2="${width - padR}" y2="${height - padB}" stroke="#9BA8A1"/>
      <text x="${padL + plotW / 2}" y="${height - 10}" text-anchor="middle" font-size="11" fill="#4D5E57" font-weight="600">Pack Weight (grams · lighter left)</text>
      <text x="16" y="${padT + plotH / 2}" text-anchor="middle" transform="rotate(-90 16 ${padT + plotH / 2})" font-size="11" fill="#4D5E57" font-weight="600">Rating (°C · colder top)</text>
      ${[0, 600, 1200, 1800, 2400]
        .map((w) => `<text x="${xOf(w).toFixed(1)}" y="${height - padB + 16}" text-anchor="middle" font-size="10" fill="#63736C">${w}g</text>`)
        .join("")}
      ${[-15, -10, -5, 0, 5, 10]
        .map((t) => `<text x="${padL - 8}" y="${(yOf(t) + 3).toFixed(1)}" text-anchor="end" font-size="10" fill="#63736C">${t}°</text>`)
        .join("")}
      ${thresholdOverlay}
      ${points}
    </svg>
  `;
}

/**
 * 为 Family Rent-vs-Buy 模式绘制：3 年累积买入 vs 合作社租借 SVG 瀑布对比图。
 */
export function renderBuyVsRentSvg(waterfall) {
  const width = 580;
  const height = 258;
  const padL = 56;
  const padB = 38;
  const padT = 44;
  const plotH = height - padT - padB;
  const maxVal = Math.max(
    waterfall.purchaseUsd * 1.18,
    waterfall.years[2].rentCumulativeUsd * 1.18,
    waterfall.budgetCapUsd * 1.18,
    200
  );
  const yOf = (usd) => padT + plotH - (usd / maxVal) * plotH;

  const capY = yOf(waterfall.budgetCapUsd);
  const bars = waterfall.years
    .map((yr, idx) => {
      const gx = padL + 42 + idx * 165;
      const buyH = (yr.buyCumulativeUsd / maxVal) * plotH;
      const rentH = (yr.rentCumulativeUsd / maxVal) * plotH;
      return `
        <rect x="${gx}" y="${(padT + plotH - buyH).toFixed(1)}" width="44" height="${buyH.toFixed(1)}" rx="6" fill="#C85A28" opacity="0.88"/>
        <text x="${gx + 22}" y="${(padT + plotH - buyH - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#9E4721">$${yr.buyCumulativeUsd}</text>
        <rect x="${gx + 52}" y="${(padT + plotH - rentH).toFixed(1)}" width="44" height="${rentH.toFixed(1)}" rx="6" fill="#133A2E"/>
        <text x="${gx + 74}" y="${(padT + plotH - rentH - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#133A2E">$${yr.rentCumulativeUsd}</text>
        <text x="${gx + 48}" y="${height - 15}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#18221E">Year ${yr.year} (${yr.cumulativeTrips} trips)</text>
      `;
    })
    .join("");

  return `
    <svg viewBox="0 0 ${width} ${height}" class="mc-chart-svg" role="img" aria-label="3-Year Buy versus GearLoop Co-op Rent Financial Chart">
      <rect x="0" y="0" width="${width}" height="${height}" rx="12" fill="#FBFAF7" stroke="#DFDBD0"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${width - 20}" y2="${padT + plotH}" stroke="#9BA8A1"/>
      <line x1="${padL}" y1="${capY.toFixed(1)}" x2="${width - 20}" y2="${capY.toFixed(1)}" stroke="#0E7490" stroke-width="2" stroke-dasharray="5 4"/>
      ${bars}
      <g font-size="11" font-weight="600">
        <rect x="${padL}" y="12" width="12" height="12" rx="3" fill="#C85A28"/><text x="${padL + 17}" y="22" fill="#18221E">Buy Retail</text>
        <rect x="${padL + 92}" y="12" width="12" height="12" rx="3" fill="#133A2E"/><text x="${padL + 109}" y="22" fill="#18221E">GearLoop Rent</text>
        <line x1="${padL + 216}" y1="18" x2="${padL + 238}" y2="18" stroke="#0E7490" stroke-width="2.5" stroke-dasharray="4 3"/>
        <text x="${padL + 244}" y="22" font-weight="700" fill="#0E7490">Local sly_data Cap: $${waterfall.budgetCapUsd} (sealed)</text>
      </g>
    </svg>
  `;
}

/**
 * 渲染当前 Morph 模式对应的核心活网页画布 HTML。
 */
export function renderMorphCanvasHtml({
  morph,
  state,
  slyPrivate,
  trailResult,
  gearloopQuote,
  gearloopHold,
}) {
  const mode = morph.mode;

  if (mode === "ultralight_alpine") {
    const soloIds = ["stratus-carbon-1p", "glacierdown-m10", "aerotherm-r48", "ridgelight-48l", "jetforge-wind-stove"];
    const evalKit = KitEngine.evaluateKit({
      itemIds: soloIds,
      trailThresholds: trailResult?.thresholds,
    });
    const gaugePct = Math.min(100, Math.round((evalKit.totalWeightG / 5000) * 100));
    const scatterSvg = renderUltralightScatterSvg(GEAR_CATALOG, trailResult);

    return `
      <div class="mc-morph-shell is-ultralight">
        <div class="mc-morph-banner">
          <div>
            <span class="mc-kicker">MORPH MODE · ULTRALIGHT ALPINE LAB</span>
            <h3>Gram-Weight vs. Safety Envelope (${evalKit.totalWeightG} g Base Kit)</h3>
            <p>${morph.rationale}</p>
          </div>
          <div class="mc-gauge-card">
            <div class="mc-gauge-bar"><span style="width:${gaugePct}%"></span></div>
            <strong>${evalKit.totalWeightKg} kg</strong><span>vs. 5.0 kg alpine target</span>
          </div>
        </div>

        <div class="mc-two-col">
          <div class="mc-viz-box">
            ${scatterSvg}
          </div>
          <div class="mc-peer-panel">
            <div class="mc-peer-head">
              <strong>Origin B · TrailPulse Conditions</strong>
              <span class="mc-origin-pill">${trailResult ? "CONNECTED" : "READY"}</span>
            </div>
            <p class="mc-muted">Verify whether your sleeping bag, R-value, and tent survive Wind River High Route September storms via hidden-iframe Action Bridge.</p>
            <div class="mc-inline-controls">
              <select id="mc-trail-route">
                <option value="wind-river-high">Wind River High Route (3,780 m)</option>
                <option value="patagonia-w-trek">Patagonia W-Trek Ridge (95 km/h)</option>
                <option value="tour-mont-blanc">Tour du Mont Blanc (2,665 m)</option>
                <option value="yosemite-high-sierra">Yosemite High Sierra (3,150 m)</option>
              </select>
              <button type="button" id="mc-btn-fetch-trail" class="mc-btn-primary">Verify via TrailPulse Bridge ↗</button>
            </div>
            ${
              trailResult
                ? `<div class="mc-peer-result">
                     <strong>${trailResult.routeName} (${trailResult.month.toUpperCase()})</strong>
                     <div class="mc-mini-stats">
                       <span>Min Bag ≤ ${trailResult.thresholds.minSleepingBagTempC}°C</span>
                       <span>Pad R ≥ ${trailResult.thresholds.minPadRValue}</span>
                       <span>Wind ≥ ${trailResult.thresholds.minTentWindKmh} km/h</span>
                     </div>
                     <p class="mc-verdict ${evalKit.trailCheck?.allPass ? "pass" : "warn"}">
                       ${evalKit.trailCheck?.allPass ? "✓ Kit Passes All TrailPulse Safety Margins" : "⚠ Margin Warning — Inspect Thresholds"}
                     </p>
                   </div>`
                : `<p class="mc-hint">Click the button above to inspect the 140-char Consent Card and fetch live thresholds from Origin B.</p>`
            }
          </div>
        </div>
      </div>
    `;
  }

  if (mode === "family_rent_buy") {
    const familyPurchaseUsd = 795; // MeadowHall 4P ($420) + Fireside Duo ($210) + CampHearth ($165)
    const weekendRentUsd = gearloopQuote?.rentalTotalUsd || 76;
    const waterfall = KitEngine.computeBuyVsRentWaterfall({
      purchaseUsd: familyPurchaseUsd,
      weekendRentUsd,
      tripsPerYear: slyPrivate.tripsPerYear,
      budgetCapUsd: slyPrivate.budgetCapUsd,
    });
    const waterfallSvg = renderBuyVsRentSvg(waterfall);

    return `
      <div class="mc-morph-shell is-family">
        <div class="mc-morph-banner">
          <div>
            <span class="mc-kicker">MORPH MODE · FAMILY BUY-VS-RENT WORKBENCH</span>
            <h3>Save $${waterfall.purchaseUsd - waterfall.firstYearRent} in Year 1 by Cooperatively Renting</h3>
            <p>${morph.rationale}</p>
          </div>
          <div class="mc-stat-pill">
            <strong>Break-even: ${waterfall.breakEvenTrips} trips</strong>
            <span>At ${slyPrivate.tripsPerYear} trips/yr, ${waterfall.recommendation === "COOP_RENTAL_RECOMMENDED" ? "Co-op Rent Wins" : "Buying Pays Off"}</span>
          </div>
        </div>

        <div class="mc-two-col">
          <div class="mc-viz-box">
            ${waterfallSvg}
          </div>
          <div class="mc-peer-panel">
            <div class="mc-peer-head">
              <strong>Origin C · GearLoop Co-op Bridge</strong>
              <span class="mc-origin-pill">${gearloopHold ? "HOLD CONFIRMED" : gearloopQuote ? "QUOTED" : "READY"}</span>
            </div>
            <p class="mc-muted">1) Hidden-iframe read quotes weekend family gear from Origin C. 2) Confirmed rental hold opens GearLoop's own isolated window so your name &amp; email never touch MorphCraft.</p>
            <div class="mc-inline-controls">
              <button type="button" id="mc-btn-quote-gearloop" class="mc-btn-secondary">1. Quote Bundle (Hidden Frame)</button>
              <button type="button" id="mc-btn-reserve-gearloop" class="mc-btn-primary">2. Reserve Hold in GearLoop Window ↗</button>
            </div>
            ${
              gearloopQuote
                ? `<div class="mc-peer-result">
                     <strong>Live Co-op Quote: $${gearloopQuote.rentalTotalUsd} / ${gearloopQuote.days}d</strong>
                     <span>vs. $${gearloopQuote.retailEquivUsd} retail · Save $${gearloopQuote.savingsFirstTripUsd} first trip</span>
                   </div>`
                : ""
            }
            ${
              gearloopHold
                ? `<div class="mc-peer-result is-confirmed">
                     <strong>✓ Confirmed Hold: ${gearloopHold.reservationCode}</strong>
                     <span>${gearloopHold.summary} · Digest: <code>${gearloopHold.receiptDigest}</code></span>
                   </div>`
                : ""
            }
          </div>
        </div>
      </div>
    `;
  }

  if (mode === "rapid_compare") {
    const pinned = state.comparedIds.length
      ? GEAR_CATALOG.filter((g) => state.comparedIds.includes(g.id))
      : GEAR_CATALOG.slice(0, 3);
    const lightest = Math.min(...pinned.map((g) => g.weightG));
    const coldest = Math.min(...pinned.map((g) => g.tempRatingC));
    const cheapest = Math.min(...pinned.map((g) => g.priceUsd));

    return `
      <div class="mc-morph-shell is-compare">
        <div class="mc-morph-banner">
          <div>
            <span class="mc-kicker">MORPH MODE · WCAG AAA RAPID DECISION MATRIX</span>
            <h3>Side-by-Side Spec Winner Matrix (${pinned.length} Pinned Items)</h3>
            <p>${morph.rationale}</p>
          </div>
          <button type="button" id="mc-btn-reset-explore" class="mc-btn-secondary">Return to Editorial Grid</button>
        </div>
        <div class="mc-table-wrap">
          <table class="mc-compare-table">
            <thead>
              <tr>
                <th>Hardware</th>
                <th>Category</th>
                <th>Weight (g)</th>
                <th>Temp Rating</th>
                <th>Wind / R-Value</th>
                <th>Retail Price</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${pinned
                .map(
                  (g) => `
                  <tr>
                    <td><strong>${g.name}</strong></td>
                    <td>${g.category}</td>
                    <td>${g.weightG} g ${g.weightG === lightest ? '<span class="mc-win">LIGHTEST</span>' : ""}</td>
                    <td>${g.tempRatingC}°C ${g.tempRatingC === coldest ? '<span class="mc-win">WARMEST</span>' : ""}</td>
                    <td>${g.windRatingKmh ? `${g.windRatingKmh} km/h` : g.rValue ? `R-${g.rValue}` : "—"}</td>
                    <td>$${g.priceUsd} ${g.priceUsd === cheapest ? '<span class="mc-win">LOWEST</span>' : ""}</td>
                    <td><button type="button" class="mc-btn-sm mc-add-cart-btn" data-gear-id="${g.id}">+ Add to Kit</button></td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // 默认 explore 模式：精简且富有呼吸感的行为自变形提示横幅
  return `
    <div class="mc-morph-shell is-explore">
      <div class="mc-morph-banner">
        <div>
          <span class="mc-kicker">LIVING ADAPTIVE CANVAS · SPEC §7</span>
          <h3>Watching implicit intent locally — pin 2 items, adjust your Local Vault, or pick a mission above.</h3>
          <p>${morph.rationale}</p>
        </div>
        <div class="mc-explore-metrics">
          <span><strong>${state.comparedIds.length}/2</strong> pinned to auto-morph Compare</span>
          <span><strong>${GEAR_CATALOG.length}</strong> grounded hardware SKUs</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * 渲染商品网格卡片（根据模式自动高亮或排序）。
 */
export function renderGearGridHtml(items, { comparedIds, activeMode, categoryFilter }) {
  const filtered = categoryFilter ? items.filter((g) => g.category === categoryFilter) : [...items];
  if (activeMode === "ultralight_alpine") {
    filtered.sort((a, b) => a.weightG - b.weightG);
  } else if (activeMode === "family_rent_buy") {
    filtered.sort((a, b) => b.capacity - a.capacity || a.priceUsd - b.priceUsd);
  }

  return filtered
    .map((item) => {
      const pinned = comparedIds.includes(item.id);
      const icon = CATEGORY_ICONS[item.category] || "";
      return `
        <article class="mc-card ${pinned ? "is-pinned" : ""}" data-style="${item.style}">
          <div class="mc-card-head">
            <span class="mc-cat-icon">${icon}</span>
            <span class="mc-cat-pill">${item.category} · ${item.style === "alpine_solo" ? "Alpine" : "Family"}</span>
          </div>
          <h4>${item.name}</h4>
          <div class="mc-spec-row">
            <span><strong>${item.weightG} g</strong>Weight</span>
            <span><strong>${item.tempRatingC}°C</strong>Rating</span>
            <span><strong>${item.windRatingKmh ? `${item.windRatingKmh} km/h` : item.rValue ? `R-${item.rValue}` : `Cap ${item.capacity}`}</strong>Spec</span>
          </div>
          <ul class="mc-highlights">
            ${item.highlights.map((h) => `<li>${h}</li>`).join("")}
          </ul>
          <div class="mc-card-foot">
            <strong>$${item.priceUsd}</strong>
            <div class="mc-card-btns">
              <button type="button" class="mc-btn-ghost mc-pin-btn" data-gear-id="${item.id}">${pinned ? "Pinned ✓" : "Compare"}</button>
              <button type="button" class="mc-btn-primary mc-add-cart-btn" data-gear-id="${item.id}">+ Kit</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}
