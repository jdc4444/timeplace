// A city at a glance: each fact in a word or two. Only what its text plainly says is said here; the rest waits under More.
const WAYS = [["Metro", /\b(metro|subway|skytrain|mrt|underground|u-bahn|t-bane)\b/i], ["Tram", /\b(trams?|tramway|streetcars?|light rail|lrt)\b/i], ["Train", /\b(trains?|commuter rail|rail lines?|s-bahn|suburban rail|regional rail|srt rail|transilien|rer)\b/i],
  ["Bus", /\b(bus|buses|brt|trolleybus(?:es)?|minibus(?:es)?|matatus?|marshrutkas?|jeepneys?)\b/i], ["Ferry", /\b(ferry|ferries|river boats?|water taxis?|vaporett[oi]|boats?)\b/i], ["Cable car", /\b(cable cars?|funiculars?|gondolas?|teleférico)\b/i],
  ["Tuk-tuk", /\b(tuk[- ]?tuks?|auto[- ]?rickshaws?|rickshaws?)\b/i]];
const APPS = ["Uber", "Bolt", "Grab", "DiDi", "Lyft", "Careem", "Yango", "inDrive", "Cabify", "Ola", "Gojek", "Rapido", "FREENOW", "Yandex Go", "Waymo", "PickMe", "Pathao", "Kakao T", "Heetch", "BiTaksi", "99", "Beat", "Gett"];
const NOT = /\b(no|not|without|never|lacks?|nor|banned|unavailable|closed|suspended|defunct|planned|under construction|neither|except|isn't|doesn't|don't|instead of)\b/i;
const clauses = (text) => String(text ?? "").split(/[;.]\s|[;]|\s·\s|\s[–—]\s/);
const word = (w) => new RegExp(`(^|[^\\p{L}\\d])${w.replace(/[ .]/g, "\\s?")}(?![\\p{L}\\d])`, "iu");

const said = (text, list) => list.filter(([, rx]) => clauses(text).some((c) => rx.test(c) && !NOT.test(c))).map(([name]) => name);

const TONGUES = new Map([["Mandarin", "Mandarin"], ["Putonghua", "Mandarin"], ["Cantonese", "Cantonese"], ["Castilian", "Spanish"]]);
try {
  const name = new Intl.DisplayNames("en", { type: "language", fallback: "none" }), az = [..."abcdefghijklmnopqrstuvwxyz"];
  for (const a of az) for (const b of az) { const n = name.of(a + b); if (n && /^\p{Lu}[\p{L}-]+$/u.test(n)) TONGUES.set(n, n); }
  for (const c of ["fil", "nso", "haw", "yue"]) { const n = name.of(c); if (n) TONGUES.set(n, n); }
} catch { /* an older browser leaves the languages under More */ }

// The first two languages named. Where only a second language is described, the first comes from the country's list.
function languages(field) {
  const parts = clauses(String(field?.value ?? "").replace(/\([^)]*\)/g, ""));
  const named = (text) => [...new Set([...text.matchAll(/\p{Lu}[\p{L}-]+/gu)].map(([w]) => TONGUES.get(w)).filter(Boolean))];
  let list = [];
  for (const p of parts) if (!/faded|rare|little|few |limited|not |conversational/i.test(p)) { list = named(p); if (list.length) break; }
  if (field?.codes?.length && (!list.length || /second language/i.test(parts[0] ?? "") || /conversational/i.test(parts[0] ?? ""))) {
    let first = "";
    try { first = new Intl.DisplayNames("en", { type: "language", fallback: "none" }).of(field.codes[0].split("-")[0]); } catch { return []; }
    if (first && !list.includes(first)) list.unshift(first);
  }
  return list.slice(0, 2);
}

function money(field) {
  const text = String(field?.value ?? ""), named = /^([^·(]{3,40})\s\(([A-Z]{3})\)/.exec(text);
  const known = new Set(Intl.supportedValuesOf?.("currency") ?? []);
  const code = named?.[2] ?? (typeof field?.currency === "string" && known.has(field.currency) ? field.currency : text.match(/\b[A-Z]{3}\b/g)?.find((c) => known.has(c)));
  if (!code) return null;
  let sign = code, name = named?.[1] ?? code;
  try {
    sign = new Intl.NumberFormat("en", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(1).find((p) => p.type === "currency").value;
    name = new Intl.DisplayNames("en", { type: "currency" }).of(code);
  } catch { /* an older browser shows the code */ }
  // How a bus takes money says nothing about the shops
  const shops = clauses(text).filter((c) => !/\b(bus|buses|trams?|metro|transit|tickets?|fares?|trains?|on[- ]board)\b/i.test(c)).join("; ");
  const cash = /\bcash[- ]only\b|cash (?:is )?(?:required|essential|needed|preferred|king)|\b(?:bring|carry) (?:\w+ )?cash|mostly cash|cash economy|cash dominates|cards? (?:no longer|won.t|don.t|do not|rarely) work/i.test(shops);
  const cards = /largely cashless|mostly cashless|nearly cashless|cards? (?:are )?(?:widely |generally )?accepted (?:(?:nearly|virtually|almost|practically) )?(?:everywhere|widely)|cards? widely accepted|\bcards work|card and contactless|contactless (?:is |payments? )?(?:widely|everywhere|ubiquitous)/i.test(shops);
  return { sign, name, pay: cash ? (cards ? "Cards, some cash" : "Carry cash") : cards ? "Cards work" : "" };
}

function dish(field) {
  const what = field?.items?.find((m) => m?.what && !m.hours)?.what ?? "";
  const first = what.replace(/\([^)]*\)/g, "").split(/[,;:.]|\s(?:serving|and|at|in|including|such as|from|near|with|along|on)\s/)[0].replace(/\s+/g, " ").trim();
  return first.length >= 4 && first.length <= 32 && !/^(local|traditional|street|various|fresh|cheap|casual|international|restaurants?|cafes?|food|many|central|budget|hearty|\d)|\b(dishes|restaurants?|cafes?|stalls?|food|fare|cuisine|dining|eateries|street|market|beach|vendors|outdoor grill)\b/i.test(first) ? first : "";
}

const VISA = { home: "Home", free_movement: "No visa", visa_free: "No visa", eta: "Online permit", voa: "On arrival", evisa: "e-Visa", restricted: "Restricted", visa_required: "Needed" };
const CARE = ["", "Normal care", "Extra care", "Think twice", "Do not go"];

const hour = (text, half) => { const [h, m] = text.split(":").map(Number); return `${half ? h % 12 || 12 : h}${m ? `:${String(m).padStart(2, "0")}` : ""}`; };
// 13:00–16:00 is 1–4 pm, or 13–16.
export function shortHours(hours, half = true) {
  const [from, to] = hours.replace("23:59", "24:00").split(/[–-]/);
  if (!to) return hours;
  const late = (t) => (Number(t.split(":")[0]) % 24 >= 12 ? "pm" : "am");
  return half ? `${hour(from, true)}${late(from) === late(to) ? "" : ` ${late(from)}`}–${hour(to, true)} ${late(to)}` : `${hour(from)}–${hour(to)}`;
}

export function glance(brief, { visa = null, advisory = null, metro = false, half = true } = {}) {
  const b = brief ?? {}, basics = String(b.essentials?.value ?? "");
  const plugs = /Plugs? ([A-O](?:, [A-O])*)/.exec(basics)?.[1].split(", ") ?? [], high = /\(([\d,]+) m\)/.exec(b.setting?.value ?? "")?.[1];
  return {
    languages: languages(b.language),
    money: money(b.payment),
    plugs, volts: /\((\d+) V\)/.exec(basics)?.[1] ?? "",
    side: /on the (left|right)/.exec(basics)?.[1] ?? "",
    meters: high ? Number(high.replaceAll(",", "")) : null,
    meals: (b.meals?.items ?? []).filter((m) => m?.meal && /^\d\d?:\d\d[–-]\d\d?:\d\d$/.test(m.hours ?? "")).map((m) => ({ meal: m.meal, hours: shortHours(m.hours, half) })),
    ways: [...new Set([...(metro ? ["Metro"] : []), ...said(b.transit?.value, WAYS)])],
    apps: said(`${b.rideshare?.value ?? ""}; ${b.taxi?.value ?? ""}; ${b.transit?.value ?? ""}`, APPS.map((a) => [a, word(a)])).slice(0, 3),
    dish: dish(b.meals),
    visa: visa ? { word: VISA[visa.s] ?? "Needed", days: visa.s !== "home" && /^\d+ \p{L}+$/u.test(visa.d ?? "") ? visa.d : "" } : null,
    care: advisory && advisory.l >= 1 && advisory.l <= 4 ? { level: advisory.l, word: CARE[advisory.l] } : null,
  };
}
