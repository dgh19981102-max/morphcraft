/**
 * TrailPulse Conditions — 纯静态领域数据 (Open Agentic Web Peer Origin B)
 * 仅发布公开高海拔/营地气候阈值与路线顾问数据，不包含任何访客私人信息。
 */

export const TRAIL_ROUTES = [
  {
    id: "wind-river-high",
    name: "Wind River High Route",
    region: "Wyoming, US (Continental Divide)",
    elevationM: 3780,
    style: "alpine_solo",
    difficulty: "Technical Alpine",
    advisoryUrl: "https://www.fs.usda.gov/shoshone",
    monthly: {
      jul: { minNightC: -1, maxDayC: 15, peakWindKmh: 62, precipRisk: "Afternoon thunder & graupel" },
      aug: { minNightC: -3, maxDayC: 14, peakWindKmh: 68, precipRisk: "Early snow flurries above 3,400m" },
      sep: { minNightC: -8, maxDayC: 9, peakWindKmh: 78, precipRisk: "Severe frost & gale-force ridgeline gusts" },
    },
    recommendedThresholds: {
      minSleepingBagTempC: -7,
      minPadRValue: 4.2,
      minTentWindKmh: 75,
      targetPackBaseG: 4200,
    },
    hazards: [
      "Exposed granite passes hold gusts exceeding 70 km/h.",
      "Sub-freezing condensation risk requires a sleeping pad R-value >= 4.0.",
    ],
  },
  {
    id: "tour-mont-blanc",
    name: "Tour du Mont Blanc (High Variant)",
    region: "France / Italy / Switzerland",
    elevationM: 2665,
    style: "alpine_solo",
    difficulty: "Challenging Trek",
    advisoryUrl: "https://www.chamonix.com/weather-forecast",
    monthly: {
      jul: { minNightC: 2, maxDayC: 17, peakWindKmh: 54, precipRisk: "Rapid valley-to-col storm shifts" },
      aug: { minNightC: 1, maxDayC: 16, peakWindKmh: 58, precipRisk: "Cold rain & hail on Fenetre d'Arpette" },
      sep: { minNightC: -4, maxDayC: 11, peakWindKmh: 66, precipRisk: "Early autumn frost on high cols" },
    },
    recommendedThresholds: {
      minSleepingBagTempC: -4,
      minPadRValue: 3.5,
      minTentWindKmh: 65,
      targetPackBaseG: 4800,
    },
    hazards: [
      "Fenetre d'Arpette storms drop temperatures 12°C inside 40 minutes.",
      "Steep ascents penalize packs exceeding 5 kg base weight.",
    ],
  },
  {
    id: "yosemite-high-sierra",
    name: "Yosemite High Sierra Loop",
    region: "California, US (Tuolumne Backcountry)",
    elevationM: 3150,
    style: "alpine_solo",
    difficulty: "Moderate Alpine",
    advisoryUrl: "https://www.nps.gov/yose/planyourvisit/conditions.htm",
    monthly: {
      jul: { minNightC: 1, maxDayC: 21, peakWindKmh: 45, precipRisk: "Dry granite nights, low lightning risk" },
      aug: { minNightC: 0, maxDayC: 20, peakWindKmh: 48, precipRisk: "Cold radiative valleys at dawn" },
      sep: { minNightC: -5, maxDayC: 14, peakWindKmh: 55, precipRisk: "Crisp freezes above 3,000m" },
    },
    recommendedThresholds: {
      minSleepingBagTempC: -5,
      minPadRValue: 3.2,
      minTentWindKmh: 55,
      targetPackBaseG: 4500,
    },
    hazards: [
      "Bear canister requirement adds ~900g rigid load.",
      "High-altitude radiation cools tent floors quickly after sunset.",
    ],
  },
  {
    id: "patagonia-w-trek",
    name: "Patagonia W-Trek Exposed Ridge",
    region: "Torres del Paine, Chile",
    elevationM: 1180,
    style: "alpine_solo",
    difficulty: "Wind-Extreme Trek",
    advisoryUrl: "https://www.conaf.cl/parques/parque-nacional-torres-del-paine/",
    monthly: {
      jul: { minNightC: -6, maxDayC: 5, peakWindKmh: 95, precipRisk: "Winter gales & ice squalls" },
      aug: { minNightC: -5, maxDayC: 7, peakWindKmh: 90, precipRisk: "Heavy sleet & crosswinds" },
      sep: { minNightC: -2, maxDayC: 10, peakWindKmh: 88, precipRisk: "90 km/h katabatic gusts in French Valley" },
    },
    recommendedThresholds: {
      minSleepingBagTempC: -6,
      minPadRValue: 4.0,
      minTentWindKmh: 90,
      targetPackBaseG: 5000,
    },
    hazards: [
      "Freestanding double-pole tents under 75 km/h rating frequently snap poles here.",
      "Horizontal rain demands 3000mm+ hydrostatic floor and guylines.",
    ],
  },
  {
    id: "yosemite-valley-family",
    name: "Yosemite Valley Pines Campground",
    region: "California, US (Valley Floor)",
    elevationM: 1210,
    style: "family_camp",
    difficulty: "Family Car / Walk-in Camp",
    advisoryUrl: "https://www.nps.gov/yose/planyourvisit/camping.htm",
    monthly: {
      jul: { minNightC: 11, maxDayC: 30, peakWindKmh: 24, precipRisk: "Mild clear nights" },
      aug: { minNightC: 10, maxDayC: 29, peakWindKmh: 25, precipRisk: "Dry & calm" },
      sep: { minNightC: 6, maxDayC: 24, peakWindKmh: 28, precipRisk: "Cool mornings, zero snow risk" },
    },
    recommendedThresholds: {
      minSleepingBagTempC: 4,
      minPadRValue: 2.0,
      minTentWindKmh: 35,
      targetPackBaseG: 14000,
    },
    hazards: [
      "Zero alpine wind hazard; prioritizes livable cabin height & comfortable dual pads.",
      "Food must be locked in metal campsite bear lockers.",
    ],
  },
  {
    id: "pacific-redwood-family",
    name: "Pacific Coast Redwood Meadow",
    region: "Northern California Coast, US",
    elevationM: 180,
    style: "family_camp",
    difficulty: "Family Coastal Camp",
    advisoryUrl: "https://www.parks.ca.gov/",
    monthly: {
      jul: { minNightC: 9, maxDayC: 20, peakWindKmh: 32, precipRisk: "Damp coastal fog at dawn" },
      aug: { minNightC: 9, maxDayC: 21, peakWindKmh: 30, precipRisk: "Morning marine mist" },
      sep: { minNightC: 8, maxDayC: 19, peakWindKmh: 34, precipRisk: "Damp floor condensation" },
    },
    recommendedThresholds: {
      minSleepingBagTempC: 3,
      minPadRValue: 2.5,
      minTentWindKmh: 40,
      targetPackBaseG: 15000,
    },
    hazards: [
      "Coastal marine fog soaks untreated cotton bags; synthetic or hydrophobic fill advised.",
      "Ideal candidate for cooperative weekend rental rather than buying seasonal gear.",
    ],
  },
];
