// Small World 2027 · Daily Travel Cost & Place Price Tier Engine
// Pure shared module (browser + Node, zero DOM dependencies):
//   - Lazy-loads `public/data/costs.json` (compiled from World Bank ICP PA.NUS.PPPC.RF + city per-diem ratios
//     + Wikivoyage currency exchange tables). Zero bytes added to first-load globe bundle.
//   - Computes per-city daily on-the-ground bands (`lean`, `mid`, `comfort` in USD, excluding flights there).
//   - Evaluates how a user's `Me` daily budget (`dailyBudget`) fits each city (`stretches`, `comfortable`, `lean`, `tight`, `stretch`).
//   - Parses known harvested place prices (`Free`, `€16`, `¥600`, `£12`) and estimates honest 5-tier place price levels
//     (`Free`, `Casual · $`, `Moderate · $$`, `Upscale · $$$`, `Splurge · $$$$`) without inventing fake prices.

import { addRates, money } from "./money.js?v=2028.03";

export const DAILY_BUDGET_STEPS = [35, 45, 55, 65, 75, 90, 105, 120, 140, 165, 190, 220, 260, 300, 350, 425, 500, 600];
export const NO_CEILING_USD = 600;

const clamp = (low, high, v) => Math.max(low, Math.min(high, v));

export function snapDailyBudget(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  let best = DAILY_BUDGET_STEPS[0];
  let bestDiff = Infinity;
  for (const s of DAILY_BUDGET_STEPS) {
    const d = Math.abs(s - n);
    if (d < bestDiff) {
      bestDiff = d;
      best = s;
    }
  }
  return best;
}

export function dailyBudgetTier(usd) {
  const n = Number(usd);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n >= NO_CEILING_USD) return { id: "unlimited", name: "No ceiling", note: "Any budget, from street stalls to grand hotels" };
  if (n <= 60) return { id: "shoestring", name: "Shoestring", note: "Hostels, street food, public transit & free sights" };
  if (n <= 110) return { id: "lean", name: "Lean & local", note: "Guesthouses, markets, bakeries & neighborhood spots" };
  if (n <= 200) return { id: "mid", name: "Mid-range", note: "3-star stays, sit-down bistros, cafés & museums" };
  if (n <= 360) return { id: "upscale", name: "Upscale", note: "Boutique hotels, acclaimed dining & performances" };
  return { id: "splurge", name: "Splurge", note: "Luxury stays, tasting menus & private outings" };
}

export function formatDailyBudget(usd, { short = false } = {}) {
  const n = Number(usd);
  if (!Number.isFinite(n) || n <= 0) return "";
  const tier = dailyBudgetTier(n);
  if (n >= NO_CEILING_USD) return short ? `${money(NO_CEILING_USD)}+/day (no ceiling)` : `${money(NO_CEILING_USD)}+ / day · No ceiling`;
  return short ? `~${money(n)}/day (${tier.name.toLowerCase()})` : `~${money(n)} / day · ${tier.name}`;
}

// Lazy browser loader (zero first-load requests)
let cachedPromise = null;
export function loadCosts(url = "./data/costs.json") {
  if (!cachedPromise) {
    cachedPromise = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`costs.json: ${r.status}`);
        return r.json();
      })
      .then((doc) => { addRates(doc.fx); return doc; })
      .catch((err) => {
        cachedPromise = null;
        throw err;
      });
  }
  return cachedPromise;
}

const round5 = (n) => Math.max(20, Math.round(n / 5) * 5);

// Resolve `{ lean, mid, comfort, citySpecific, cc }` for any city or country
export function cityCosts(costsDoc, { cityIndex = null, cc = "", country = "", pop = null } = {}) {
  if (!costsDoc) return null;
  const code = String(cc || costsDoc.countryByName?.[String(country || "").trim()] || "").toUpperCase();
  const cityHit = cityIndex != null ? costsDoc.cities?.[String(cityIndex)] : null;
  if (Array.isArray(cityHit) && cityHit.length === 3) {
    return {
      lean: cityHit[0],
      mid: cityHit[1],
      comfort: cityHit[2],
      cc: code,
      citySpecific: true,
      source: costsDoc.source,
      perDiemSource: costsDoc.perDiemSource,
      checked: costsDoc.asOf,
    };
  }
  const base = code ? costsDoc.countries?.[code] : null;
  if (!Array.isArray(base) || base.length !== 3) return null;

  // Gentle population-size adjustment when a smaller town or large unmapped metro uses its country baseline
  let mult = 1;
  if (Number.isFinite(pop) && pop > 0) {
    if (pop >= 3_000_000) mult = 1.08;
    else if (pop < 80_000) mult = 0.91;
  }
  return {
    lean: round5(base[0] * mult),
    mid: round5(base[1] * mult),
    comfort: round5(base[2] * mult),
    cc: code,
    citySpecific: false,
    source: costsDoc.source,
    checked: costsDoc.asOf,
  };
}

// Evaluate how `dailyUsd` fits a destination's `{ lean, mid, comfort }` bands
export function budgetFit(dailyUsd, bands) {
  const b = Number(dailyUsd);
  if (!bands || !Number.isFinite(b) || b <= 0 || b >= NO_CEILING_USD) return null;

  if (b >= bands.comfort * 0.92) {
    return {
      status: "stretches",
      short: "stretches far",
      summary: `stretches far on ~${money(b)}/day`,
      mult: 1.07,
      estimateUsd: bands.mid,
    };
  }
  if (b >= bands.mid * 0.85) {
    return {
      status: "comfortable",
      short: "fits comfortably",
      summary: `fits comfortably on ~${money(b)}/day`,
      mult: 1.05,
      estimateUsd: bands.mid,
    };
  }
  if (b >= bands.lean * 0.9) {
    return {
      status: "lean",
      short: "lean & local fit",
      summary: `fits as a lean, local-food trip on ~${money(b)}/day`,
      mult: 1.0,
      estimateUsd: bands.lean,
    };
  }
  if (b >= bands.lean * 0.65) {
    return {
      status: "tight",
      short: "tight budget",
      summary: `tight on ~${money(b)}/day (hostels, markets & free sights)`,
      mult: 0.94,
      estimateUsd: bands.lean,
    };
  }
  return {
    status: "stretch",
    short: "above budget",
    summary: `above ~${money(b)}/day typical costs`,
    mult: 0.89,
    estimateUsd: bands.lean,
  };
}

export function formatCityCostLine(bands, dailyUsd = null) {
  if (!bands) return "";
  const base = `Lean ~${money(bands.lean)} · Mid-range ~${money(bands.mid)} · Upscale ~${money(bands.comfort)} / day`;
  const fit = budgetFit(dailyUsd, bands);
  return fit ? `${base} — ${fit.summary}` : `${base} (lodging, food & local transit)`;
}

// ── Known Place Price Parser & 5-Tier Place Price Estimator ──

const DEFAULT_UNITS_PER_USD = {
  USD: 1, EUR: 0.91, GBP: 0.78, CHF: 0.88, CAD: 1.38, AUD: 1.52, NZD: 1.66,
  JPY: 152, CNY: 7.2, HKD: 7.78, TWD: 32, KRW: 1380, SGD: 1.34, THB: 34.5,
  VND: 25300, IDR: 15900, MYR: 4.45, PHP: 58, INR: 84.5, AED: 3.67, ILS: 3.7,
  TRY: 35, EGP: 49.5, MAD: 9.9, ZAR: 18.2, MXN: 20.1, BRL: 5.8, ARS: 1020,
  CLP: 970, COP: 4350, PEN: 3.75, SEK: 10.7, NOK: 11.0, DKK: 6.8, PLN: 3.98,
  CZK: 23.4, HUF: 375, ISK: 138,
};

addRates(DEFAULT_UNITS_PER_USD);

const FREE_WORD_RE = /^(?:free\b|free\s+(?:entry|admission|access)|gratis\b|no\s+(?:charge|fee)|donation)/i;

const CHINA_HINT_RE = /\b(?:china|beijing|shanghai|chengdu|xi['’]?an|guangzhou|shenzhen|hangzhou|chongqing|nanjing|suzhou|wuhan|guilin|kunming|lhasa|harbin|qingdao|xiamen|tianjin)\b/i;

export function parsePriceUsd(rawPrice, fx = null, cc = "", placeHint = null) {
  const s = String(rawPrice || "").trim();
  if (!s) return null;
  if (FREE_WORD_RE.test(s)) {
    return { free: true, usd: 0, raw: s, display: "Free" };
  }
  const rates = { ...DEFAULT_UNITS_PER_USD, ...(fx || {}) };
  let countryCode = String(cc || "").toUpperCase();
  if (!countryCode && placeHint) {
    const hintStr = `${placeHint.country || ""} ${placeHint.address || ""} ${placeHint.wikivoyage?.guide || ""}`;
    const lat = Number(placeHint.lat), lng = Number(placeHint.lng);
    if (CHINA_HINT_RE.test(hintStr) || (Number.isFinite(lat) && Number.isFinite(lng) && lat > 18 && lat < 54 && lng > 73 && lng < 122.8)) {
      countryCode = "CN";
    }
  }

  const rules = [
    [/\b(?:US\$|USD)\s*([\d,]+(?:\.\d+)?)/i, "USD"],
    [/\b(?:CA\$|C\$|CAD)\s*([\d,]+(?:\.\d+)?)/i, "CAD"],
    [/\b(?:AU\$|A\$|AUD)\s*([\d,]+(?:\.\d+)?)/i, "AUD"],
    [/\b(?:NZ\$|NZD)\s*([\d,]+(?:\.\d+)?)/i, "NZD"],
    [/\b(?:HK\$|HKD)\s*([\d,]+(?:\.\d+)?)/i, "HKD"],
    [/\b(?:NT\$|TWD)\s*([\d,]+(?:\.\d+)?)/i, "TWD"],
    [/\b(?:S\$|SGD)\s*([\d,]+(?:\.\d+)?)/i, "SGD"],
    [/\b(?:R\$|BRL)\s*([\d,]+(?:\.\d+)?)/i, "BRL"],
    [/\b(?:MX\$|MXN)\s*([\d,]+(?:\.\d+)?)/i, "MXN"],
    [/€\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*€|\bEUR\s*([\d,]+(?:\.\d+)?)/i, "EUR"],
    [/£\s*([\d,]+(?:\.\d+)?)|\bGBP\s*([\d,]+(?:\.\d+)?)/i, "GBP"],
    [/\bCHF\s*([\d,]+(?:\.\d+)?)/i, "CHF"],
    [/[¥￥]\s*([\d,]+(?:\.\d+)?)|\b(JPY|CNY|RMB)\s*([\d,]+(?:\.\d+)?)/i, countryCode === "CN" ? "CNY" : "JPY"],
    [/₩\s*([\d,]+(?:\.\d+)?)|\bKRW\s*([\d,]+(?:\.\d+)?)/i, "KRW"],
    [/฿\s*([\d,]+(?:\.\d+)?)|\b(?:THB|baht)\s*([\d,]+(?:\.\d+)?)/i, "THB"],
    [/₹\s*([\d,]+(?:\.\d+)?)|\b(?:INR|Rs\.?)\s*([\d,]+(?:\.\d+)?)/i, "INR"],
    [/₺\s*([\d,]+(?:\.\d+)?)|\bTRY\s*([\d,]+(?:\.\d+)?)/i, "TRY"],
    [/\$\s*([\d,]+(?:\.\d+)?)/, countryCode === "MX" ? "MXN" : countryCode === "CA" ? "CAD" : countryCode === "AU" ? "AUD" : countryCode === "SG" ? "SGD" : countryCode === "HK" ? "HKD" : countryCode === "TW" ? "TWD" : countryCode === "CL" ? "CLP" : countryCode === "CO" ? "COP" : countryCode === "AR" ? "ARS" : "USD"],
  ];

  for (const [re, cur] of rules) {
    const m = re.exec(s);
    if (!m) continue;
    let code = cur;
    if (m[2] && /^(?:JPY|CNY|RMB)$/i.test(m[2])) code = m[2].toUpperCase() === "RMB" ? "CNY" : m[2].toUpperCase();
    const numStr = [m[1], m[2], m[3]].find((g) => g && /\d/.test(g) && !/^[A-Z]+$/i.test(g));
    const amount = Number(String(numStr || "").replace(/,/g, ""));
    const perUsd = rates[code];
    if (!Number.isFinite(amount) || amount < 0 || !perUsd) continue;
    if (amount === 0) return { free: true, usd: 0, raw: s, display: "Free" };
    const usd = amount / perUsd;
    const approx = usd < 1 ? "<$1" : `~$${Math.round(usd)}`;
    const display = code === "USD" ? s : `${s} (${approx})`;
    return { free: false, usd: Number(usd.toFixed(2)), currency: code, raw: s, display };
  }
  return { free: false, usd: null, raw: s, display: s };
}

const FREE_SPACE_TYPES = new Set([
  "beach", "park", "city_park", "state_park", "hiking_area", "mountain_peak", "lake", "river",
  "woods", "island", "scenic_spot", "plaza", "bridge", "sculpture", "monument", "playground",
  "buddhist_temple", "shinto_shrine", "hindu_temple", "church", "mosque", "synagogue", "library",
]);

const CASUAL_TIER1_TYPES = new Set([
  "bakery", "coffee_shop", "cafe", "tea_house", "tea_store", "farmers_market", "market",
  "flea_market", "ramen_restaurant", "fast_food_restaurant", "ice_cream_shop", "sandwich_shop",
  "book_store",
]);

const UPSCALE_TIER3_TYPES = new Set([
  "golf_course", "ski_resort", "spa", "opera_house", "vineyard", "casino", "resort_hotel",
]);

const SPLURGE_RE =
  /\b(?:michelin|tasting\s+menu|fine\s+dining|haute\s+cuisine|omakase|kappo|kaiseki|three[- ]star|two[- ]star|relais\s+&\s+ch[aâ]teaux|five[- ]star|luxury\s+resort|private\s+club)\b/i;
const UPSCALE_RE =
  /\b(?:steakhouse|oyster\s+bar|cocktail\s+bar|speakeasy|wine\s+bar|rooftop|gastronom|sommelier|championship\s+links|country\s+club|day\s+spa|thalasso)\b/i;
const CASUAL_RE =
  /\b(?:street\s+food|hawker|night\s+market|food\s+stall|food\s+truck|taquer[ií]a|bakery|boulangerie|p[aâ]tisserie|diner|ramen|noodle|dumpling|falafel|kebab|banh\s+mi|caf[eé]|roaster|kiosk|snack)\b/i;
const FREE_PROSE_RE = /\b(?:free\s+(?:admission|entry|to\s+enter|public\s+access)|admission\s+is\s+free|no\s+admission\s+fee)\b/i;

const TIER_LABELS = ["Free", "Casual · $", "Moderate · $$", "Upscale · $$$", "Splurge · $$$$"];

// Classifies a place into Tier 0..4 (`Free`, `$`, `$$`, `$$$`, `$$$$`) using known price first, then category & prose
export function estimatePlacePriceTier(p = {}, { fx = null, cc = "" } = {}) {
  const rawPrice = p.price || p.wikivoyage?.price || "";
  const parsed = rawPrice ? parsePriceUsd(rawPrice, fx, cc || p.cc || "", p) : null;
  const type = String(p.type || "");
  const text = `${p.name || ""} ${p.kind || ""} ${p.summary || ""} ${p.wikivoyage?.summary || ""}`;

  if (parsed?.free || FREE_PROSE_RE.test(text)) {
    return { tier: 0, label: TIER_LABELS[0], known: Boolean(parsed), display: parsed?.display || "Free" };
  }

  if (parsed && Number.isFinite(parsed.usd)) {
    const u = parsed.usd;
    const tier = u === 0 ? 0 : u <= 12 ? 1 : u <= 35 ? 2 : u <= 95 ? 3 : 4;
    return { tier, label: TIER_LABELS[tier], known: true, usd: u, display: parsed.display };
  }

  let tier = 2;
  if (SPLURGE_RE.test(text)) tier = 4;
  else if (UPSCALE_RE.test(text) || UPSCALE_TIER3_TYPES.has(type)) tier = 3;
  else if (CASUAL_RE.test(text) || CASUAL_TIER1_TYPES.has(type)) tier = 1;
  else if (FREE_SPACE_TYPES.has(type)) tier = 0;

  return {
    tier,
    label: TIER_LABELS[clamp(0, 4, tier)],
    known: Boolean(parsed),
    ...(parsed?.display ? { display: parsed.display } : {}),
  };
}
