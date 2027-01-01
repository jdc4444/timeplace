// Passports, bilateral visa rules (cost, processing time, stay limit, official government portal)
// and U.S. Department of State travel advisories. Zero bytes on first load; each chosen passport
// loads one ~3 KB gzipped static shard, so passport choices never leave this browser as a query.

const BASE = "./data/visas/";
const passportCache = new Map();
let indexPromise = null;
let advisoriesPromise = null;

const loadJson = (file) =>
  fetch(`${BASE}${file}`).then((r) => {
    if (!r.ok) throw new Error(`visas/${file}: ${r.status}`);
    return r.json();
  });

export function loadVisaIndex() {
  indexPromise ??= loadJson("index.json").catch((err) => {
    indexPromise = null;
    throw err;
  });
  return indexPromise;
}

export function loadAdvisories() {
  advisoriesPromise ??= loadJson("advisories.json").catch((err) => {
    advisoriesPromise = null;
    throw err;
  });
  return advisoriesPromise;
}

export function loadPassportRules(code) {
  const low = String(code || "").toLowerCase().trim();
  if (!/^[a-z]{2}$/.test(low)) return Promise.resolve(null);
  if (!passportCache.has(low)) {
    const p = loadJson(`${low}.json`).catch(() => {
      passportCache.delete(low);
      return null;
    });
    passportCache.set(low, p);
  }
  return passportCache.get(low);
}

export async function loadPassports(codes = []) {
  const clean = [...new Set((codes || []).map((c) => String(c || "").toLowerCase().trim()).filter((c) => /^[a-z]{2}$/.test(c)))];
  if (!clean.length) return [];
  const loaded = await Promise.all(clean.map(loadPassportRules));
  return loaded.filter(Boolean);
}

const RANK = {
  home: 0,
  free_movement: 1,
  visa_free: 2,
  eta: 3,
  voa: 4,
  evisa: 5,
  visa_required: 6,
  restricted: 7,
};

export function maxStayDays(stay) {
  if (typeof stay !== "string" || !stay) return null;
  const m = /(\d+)\s*(day|week|month|year)s?/i.exec(stay);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  return unit === "day" ? n : unit === "week" ? n * 7 : unit === "month" ? n * 30 : n * 365;
}

/**
 * Given a destination ISO-2 code (e.g. "JP") and an array of loaded passport shards
 * (in the user's Me preference order), picks the easiest-entry passport rule.
 */
export function bestVisaFor(destCode, loadedPassports = []) {
  const cc = String(destCode || "").toUpperCase().trim();
  if (!cc || !loadedPassports?.length) return null;
  let best = null;
  loadedPassports.forEach((doc, orderIdx) => {
    const rule = doc?.rules?.[cc];
    if (!rule) return;
    const r = RANK[rule.s] ?? 6;
    const freeCost = /^free$/i.test(rule.c || "") ? 1 : 0;
    const days = maxStayDays(rule.d) ?? 0;
    const cand = {
      ...rule,
      passport: doc.passport,
      passportCountry: doc.country,
      wikiSource: doc.source,
      asOf: doc.asOf,
      _rank: r,
      _free: freeCost,
      _days: days,
      _order: orderIdx,
    };
    if (
      !best ||
      cand._rank < best._rank ||
      (cand._rank === best._rank && cand._free > best._free) ||
      (cand._rank === best._rank && cand._free === best._free && cand._days > best._days)
    ) {
      best = cand;
    }
  });
  return best;
}

export const isNoAdvanceVisa = (rule) =>
  Boolean(rule && (rule.s === "home" || rule.s === "free_movement" || rule.s === "visa_free" || rule.s === "eta" || rule.s === "voa"));

export function formatVisaSummary(rule, { multiplePassports = false } = {}) {
  if (!rule) return "";
  const via = multiplePassports && rule.s !== "home" && rule.passportCountry ? ` (${rule.passportCountry} passport)` : "";
  if (rule.s === "home") return "Home country — no visa";
  if (rule.s === "free_movement") return `Freedom of movement — no visa${via}`;
  if (rule.s === "visa_free") {
    const parts = ["Visa-free", rule.d && `up to ${rule.d}`, rule.card?.m && `${rule.card.m} online before arrival (free)`].filter(Boolean);
    return `${parts.join(" · ")}${via}`;
  }
  if (rule.s === "eta") {
    const parts = [`${rule.m || "eTA"} before travel`, rule.d && `up to ${rule.d}`, rule.c, rule.t].filter(Boolean);
    return `${parts.join(" · ")}${via}`;
  }
  if (rule.s === "voa") {
    const label = rule.a ? "Visa on arrival (or e-Visa ahead)" : "Visa on arrival";
    const time = rule.t && !/^on arrival$/i.test(rule.t) ? rule.t : null;
    const parts = [label, rule.d && `up to ${rule.d}`, rule.c, time].filter(Boolean);
    return `${parts.join(" · ")}${via}`;
  }
  if (rule.s === "evisa") {
    const parts = [`${rule.m || "e-Visa"} before travel`, rule.d && `up to ${rule.d}`, rule.c, rule.t].filter(Boolean);
    return `${parts.join(" · ")}${via}`;
  }
  if (rule.s === "restricted") {
    return `Entry restricted or special permit required${via}`;
  }
  const parts = ["Visa required before travel", rule.c, rule.t].filter(Boolean);
  return `${parts.join(" · ")}${via}`;
}

export function formatVisaShort(rule, { multiplePassports = false } = {}) {
  if (!rule) return "";
  const via = multiplePassports && rule.s !== "home" && rule.passportCountry ? ` (${rule.passportCountry})` : "";
  if (rule.s === "home") return "Home country";
  if (rule.s === "free_movement") return `Freedom of movement${via}`;
  if (rule.s === "visa_free") return `${["Visa-free", rule.d].filter(Boolean).join(" · ")}${via}`;
  if (rule.s === "eta") return `${[rule.m || "eTA", rule.c].filter(Boolean).join(" · ")}${via}`;
  if (rule.s === "voa") return `${["Visa on arrival", rule.c].filter(Boolean).join(" · ")}${via}`;
  if (rule.s === "evisa") return `${["e-Visa", rule.c, rule.t].filter(Boolean).join(" · ")}${via}`;
  if (rule.s === "restricted") return `Entry restricted${via}`;
  return `${["Visa required", rule.c, rule.t].filter(Boolean).join(" · ")}${via}`;
}

export function formatAdvisoryLine(adv) {
  if (!adv || !Number.isInteger(adv.l)) return "";
  const head = `Level ${adv.l}: ${adv.t}`;
  return adv.n ? `${head} — ${adv.n}` : head;
}
