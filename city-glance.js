// A city at a glance: clear, non-repetitive facts with structured payment method support
// (Visa, Mastercard, Apple Pay, Google Pay, Cash) and zero cryptic jargon ("Normal care").

const WAYS = [
  ["Metro", /\b(metro|subway|skytrain|mrt|underground|u-bahn|t-bane)\b/i],
  ["Tram", /\b(trams?|tramway|streetcars?|light rail|lrt)\b/i],
  ["Train", /\b(trains?|commuter rail|rail lines?|s-bahn|suburban rail|regional rail|srt rail|transilien|rer)\b/i],
  ["Bus", /\b(bus|buses|brt|trolleybus(?:es)?|minibus(?:es)?|matatus?|marshrutkas?|jeepneys?)\b/i],
  ["Ferry", /\b(ferry|ferries|river boats?|water taxis?|vaporett[oi]|boats?)\b/i],
  ["Cable car", /\b(cable cars?|funiculars?|gondolas?|teleférico)\b/i],
  ["Tuk-tuk", /\b(tuk[- ]?tuks?|auto[- ]?rickshaws?|rickshaws?)\b/i],
];
const APPS = [
  "Uber", "Bolt", "Grab", "DiDi", "Lyft", "Careem", "Yango", "inDrive", "Cabify", "Ola",
  "Gojek", "Rapido", "FREENOW", "Yandex Go", "Waymo", "PickMe", "Pathao", "Kakao T",
  "Heetch", "BiTaksi", "99", "Beat", "Gett",
];
const NOT = /\b(no|not|without|never|lacks?|nor|banned|unavailable|closed|suspended|defunct|planned|under construction|neither|except|isn't|doesn't|don't|instead of)\b/i;
const clauses = (text) => String(text ?? "").split(/[;.]\s|[;]|\s·\s|\s[–—]\s/);
const word = (w) => new RegExp(`(^|[^\\p{L}\\d])${w.replace(/[ .]/g, "\\s?")}(?![\\p{L}\\d])`, "iu");
const said = (text, list) => list.filter(([, rx]) => clauses(text).some((c) => rx.test(c) && !NOT.test(c))).map(([name]) => name);

const TONGUES = new Map([["Mandarin", "Mandarin"], ["Putonghua", "Mandarin"], ["Cantonese", "Cantonese"], ["Castilian", "Spanish"]]);
try {
  const name = new Intl.DisplayNames("en", { type: "language", fallback: "none" }), az = [..."abcdefghijklmnopqrstuvwxyz"];
  for (const a of az) for (const b of az) { const n = name.of(a + b); if (n && /^\p{Lu}[\p{L}-]+$/u.test(n)) TONGUES.set(n, n); }
  for (const c of ["fil", "nso", "haw", "yue"]) { const n = name.of(c); if (n) TONGUES.set(n, n); }
} catch {}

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

// ── Payment Method Support Matrix (Visa · Mastercard · Apple Pay · Google Pay · Cash) ──

// Jurisdictions where international Visa/Mastercard networks & foreign phone wallets do not operate
const NO_FOREIGN_CARDS_CC = new Set(["AF", "BY", "CU", "IR", "KP", "MM", "RU", "SD", "SO", "SS", "SY", "VE", "YE"]);

// Countries with broad EMV contactless NFC acceptance where foreign Apple Pay taps cleanly
const APPLE_PAY_CC = new Set([
  "AD", "AE", "AM", "AR", "AT", "AU", "BE", "BG", "BH", "BR", "CA", "CH", "CL", "CO", "CR", "CY", "CZ",
  "DE", "DK", "EE", "ES", "FI", "FO", "FR", "GB", "GE", "GG", "GI", "GL", "GR", "HK", "HR", "HU", "IE",
  "IL", "IM", "IS", "IT", "JE", "JO", "JP", "KR", "KW", "LI", "LT", "LU", "LV", "MC", "ME", "MO", "MT",
  "MX", "MY", "NL", "NO", "NZ", "OM", "PA", "PE", "PL", "PR", "PT", "QA", "RO", "RS", "SA", "SE", "SG",
  "SI", "SK", "SM", "TH", "TR", "TW", "UA", "US", "VA", "VN", "ZA",
]);

// Countries with broad EMV contactless NFC acceptance where foreign Google Pay Wallet taps cleanly
// (Note: South Korea KR supports Apple Pay EMV NFC at chains/convenience stores while Google Pay NFC tap-to-pay is not launched domestically)
const GOOGLE_PAY_CC = new Set([...APPLE_PAY_CC].filter((c) => c !== "KR"));

// Nearly-cashless societies where many venues are card/phone-only and cash is rarely needed
const MOSTLY_CASHLESS_CC = new Set(["AU", "DK", "EE", "FI", "GB", "IS", "NL", "NO", "NZ", "SE"]);

export function paymentAcceptance(field, cc = "") {
  const code = String(cc || "").toUpperCase();
  const text = String(field?.value ?? "");
  // Strip transit-gate-only clauses so bus/subway faregate rules never mislabel shops & restaurants
  const retailClauses = clauses(text)
    .filter((c) => !/\b(bus|buses|trams?|metro|mrt|bts|subway|turnstiles?|fare\s*gates?|transit|ticket\s+machines?|on[- ]board)\b/i.test(c))
    .join("; ");

  const explicitCashOnly = /\b(?:strictly|entirely|almost\s+entirely)\s+cash[- ]only\b|\bforeign\s+cards?\s+(?:not|never|do\s+not)\s+(?:work|accepted)\b/i.test(retailClauses);

  if (code === "CN") {
    return {
      visa: false,
      mastercard: false,
      applePay: false,
      googlePay: false,
      alipay: true,
      wechatPay: true,
      cash: true,
      note: "Link a foreign card in the app",
    };
  }
  if (NO_FOREIGN_CARDS_CC.has(code) || explicitCashOnly) {
    return {
      visa: false,
      mastercard: false,
      applePay: false,
      googlePay: false,
      cash: true,
      note: "Carry cash (foreign cards unavailable)",
    };
  }

  // Distinguish genuine NFC Apple/Google Pay from Indian domestic UPI "GPay"
  const mentionsUpi = /\bupi\b/i.test(retailClauses);
  const applePay = APPLE_PAY_CC.has(code) || /\bapple\s*pay\b/i.test(retailClauses);
  const googlePay = GOOGLE_PAY_CC.has(code) || (!mentionsUpi && /\bgoogle\s*pay\b/i.test(retailClauses));
  const anyPhonePay = applePay || googlePay;
  const cashless = MOSTLY_CASHLESS_CC.has(code) || /\b(?:nearly|mostly|largely)\s+cashless\b|\brefuse\s+cash\b/i.test(retailClauses);
  const needsSomeCash = !cashless;

  let note = "";
  if (applePay && googlePay && cashless) note = "Contactless everywhere";
  else if (applePay && googlePay) note = "Cards & phone pay; cash for stalls";
  else if (anyPhonePay) note = "Cards & Apple Pay; cash for stalls";
  else note = "Cards at hotels/shops; carry cash";

  return {
    visa: true,
    mastercard: true,
    applePay,
    googlePay,
    cash: needsSomeCash,
    note,
  };
}

// ── What the sentences about transit and money say beyond the other tiles, as a few short facts ──
// Only what is stated plainly is taken; anything unclear is left out rather than guessed.

const FARE_CARDS = [
  "Rabbit Card", "Octopus", "Suica", "PASMO", "ICOCA", "SUGOCA", "T-money", "EZ-Link", "Navigo", "Oyster", "Clipper",
  "SUBE", "Istanbulkart", "SmartRider", "Hafilat", "Opal", "myki", "OV-chipkaart", "Jiaotong Card", "SUMA 10", "Västtrafik card", "EasyCard", "Touch 'n Go", "TAP card", "Ventra", "Presto",
].map((name) => [name, word(name)]).concat([["Nol card", /\bnol\b/i]]);
const WALLETS = [["Alipay", /\balipay\b/i], ["WeChat Pay", /\bwechat\b/i], ["UPI", /\bupi\b/i], ["Pix", /\bpix\b/i], ["PromptPay", /\bpromptpay\b/i]];
const RIDE = /\b(mrt|bts|mtr|metro|subway|transit|trams?|buses|bus|trains?|ferr(?:y|ies)|gates?|faregates?|turnstiles?|onboard|tube)\b/i;
const TAP = /\b(contactless|tap[- ]to[- ]pay|tap(?:s|ping)?\b(?! water)|nfc)\b/i;
const BANK = /\b(visa|mastercard|bank|credit|debit|payment|contactless (?:cards?|accepted|tap))\b/i; // a bank card, not the city's own
const MONEY = String.raw`(?:(?:[A-Z]{0,3}[$€£¥₩₽₹฿₺₫₱]|(?:CHF|AMD|DA|EC\$|Rs|kr|zł)\s?)\d[\d.,]*(?:[–-][$€£¥₩₽₹฿₺₫₱]?\d[\d.,]*)?|\d[\d.,]*\s?(?:kr|zł|AMD|CHF|Kč|Ft))`;
const amount = (text, ...shapes) => { for (const shape of shapes) { const hit = new RegExp(shape.replaceAll("AMT", `(${MONEY})`), "i").exec(text); if (hit) return hit[1].replace(/[.,]$/, ""); } return ""; };

// The stretch a pair of brackets belongs to: "5-line Metro" in "5-line Metro (06:00–22:00), buses". After an "and" it may
// belong to the whole list, as in "metro and river boats (06:00–00:00)", so then nothing is named.
const ofWhat = (text, at) => { const before = text.slice(0, at).replace(/\([^)]*\)/g, " ").split(/[,;.+]/).at(-1); return /&|\band\b/.test(before) ? "" : before.split(/\bplus\b/).at(-1); };
const openFrom = (from, to, half) => {
  if (!half) return shortHours(`${from}–${to}`, false);
  const one = (t) => { const [h, m] = t.split(":").map(Number); return h % 24 === 0 && !m ? "midnight" : `${hour(t, true)} ${h % 24 >= 12 ? "pm" : "am"}`; };
  return `${one(from)}–${one(to)}`;
};

function transitFacts(transit, payment, known, half, cc) {
  const ride = String(transit ?? ""), pay = String(payment ?? ""), facts = [];
  const lines = [...clauses(pay.replace(/[()]/g, "; ")), ...clauses(ride.replace(/[()]/g, "; "))].filter((c) => !NOT.test(c));

  // Named only when the sentence is about that one network.
  const network = (c) => { const all = (c ?? "").match(/\b(MRT|MTR|BTS|TfL|TRA|metro|subway|trams?|bus(?:es)?|trains?|ferr(?:y|ies))\b/gi) ?? []; return all.length === 1 && /^(MRT|MTR|BTS)$/.test(all[0]) ? ` on the ${all[0]}` : ""; };
  const tap = lines.find((c) => /\bOMNY\b/.test(c) || TAP.test(c) && RIDE.test(c) && BANK.test(c) && !/hotels|malls|caf[eé]s|restaurants|shops|smart card|required|mandatory/i.test(c));
  if (tap && !NO_FOREIGN_CARDS_CC.has(cc)) {
    facts.push({ icon: "contactless-payment", text: network(tap) ? `Tap your card${network(tap)}` : "Tap your card to ride", name: "Paying on transit" });
  }
  // In the order the city's own text gives them, so its own card comes first.
  const all = lines.join("; "), cards = FARE_CARDS.map(([name, rx]) => [name, all.search(rx), rx]).filter(([, at]) => at >= 0).sort((x, y) => x[1] - y[1]).slice(0, 2);
  if (cards.length) facts.push({ icon: "cardholder", text: cards.map(([name]) => name).join(", ") + (cards.length === 1 ? network(lines.find((c) => cards[0][2].test(c))) : ""), name: "Transit card" });

  // "Metro " where the figure belongs to the metro alone and there are other ways around.
  const only = (at) => { const open = ride.lastIndexOf("(", at), one = said(ofWhat(ride, open < 0 || ride.slice(open, at).includes(")") ? at : open), WAYS); return one.length === 1 && known.length > 1 ? `${one[0]} ` : ""; };
  const times = [...ride.matchAll(/(\d\d:\d\d)[–-](\d\d:\d\d)/g)];
  // One pair of hours only: with more, or with days or night fares, a single time would mislead.
  if (times.length === 1 && !/\b(mon|tue|wed|thu|fri|sat|sun|daily except|night|weekdays?|weekends?)/i.test(ride) && !/from\s+$/i.test(ride.slice(0, times[0].index))) {
    facts.push({ icon: "clock", text: `${only(times[0].index) || "Runs "}${openFrom(times[0][1], times[0][2], half)}`, name: "Transit hours" });
  }

  const single = amount(ride, "AMT\\s?(?:/ride|a ride|per ride|flat|single|adult\\b(?! day))", "(?:single|flat|flat-fare)\\s(?:fare\\s)?AMT");
  const day = amount(ride, "AMT\\s?(?:adult\\s)?day[- ](?:pass|ticket)", "(?:day|1-day) (?:pass|ticket)\\s?AMT");
  // A day pass alone is often a sightseeing one.
  if (single) facts.push({ icon: "ticket", text: [`${only(ride.indexOf(single))}${single} a ride`, day && `${day} day pass`].filter(Boolean).join(" · "), name: "Fares" });
  return facts;
}

function moneyFacts(payment, methods) {
  const lines = clauses(String(payment ?? "").replace(/[()]/g, "; ")), facts = [];
  const wallets = WALLETS.filter(([, rx]) => lines.some((c) => rx.test(c) && !NOT.test(c))).map(([name]) => name);
  if (wallets.length && !methods?.alipay) facts.push({ icon: "qr-code", text: wallets.slice(0, 2).join(", "), name: "QR payments" });
  if (lines.some((c) => /\b(?:carry|bring|hoard|keep)\b.*\bsmall (?:notes|bills|change)\b|\bshortage of (?:small|change|coins)/i.test(c))) facts.push({ icon: "coins", text: "Carry small notes", name: "Cash" });
  return facts;
}

function money(field, cc = "") {
  const text = String(field?.value ?? ""), named = /^([^·(]{3,40})\s\(([A-Z]{3})\)/.exec(text);
  const known = new Set(Intl.supportedValuesOf?.("currency") ?? []);
  const code = named?.[2] ?? (typeof field?.currency === "string" && known.has(field.currency) ? field.currency : text.match(/\b[A-Z]{3}\b/g)?.find((c) => known.has(c)));
  if (!code) return null;
  let sign = code, name = named?.[1]?.trim() ?? code;
  try {
    sign = new Intl.NumberFormat("en", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(1).find((p) => p.type === "currency").value;
    name = new Intl.DisplayNames("en", { type: "currency" }).of(code);
  } catch {}
  const methods = paymentAcceptance(field, cc);
  return { code, sign, name, methods };
}

const VISA = {
  home: "Home country",
  free_movement: "Visa-free",
  visa_free: "Visa-free",
  eta: "ETA online",
  voa: "Visa on arrival",
  evisa: "e-Visa",
  restricted: "Restricted",
  visa_required: "Visa required",
};

const hour = (text, half) => { const [h, m] = text.split(":").map(Number); return `${half ? h % 12 || 12 : h}${m ? `:${String(m).padStart(2, "0")}` : ""}`; };
export function shortHours(hours, half = true) {
  const [from, to] = hours.replace("23:59", "24:00").split(/[–-]/);
  if (!to) return hours;
  const late = (t) => (Number(t.split(":")[0]) % 24 >= 12 ? "pm" : "am");
  return half ? `${hour(from, true)}${late(from) === late(to) ? "" : ` ${late(from)}`}–${hour(to, true)} ${late(to)}` : `${hour(from)}–${hour(to)}`;
}

export function glance(brief, { visa = null, advisory = null, metro = false, half = true } = {}) {
  const b = brief ?? {}, basics = String(b.essentials?.value ?? "");
  const plugs = /Plugs? ([A-O](?:, [A-O])*)/.exec(basics)?.[1].split(", ") ?? [];
  const high = /\(([\d,]+) m\)/.exec(b.setting?.value ?? "")?.[1];
  const meters = high ? Number(high.replaceAll(",", "")) : null;

  const mealHours = (b.meals?.items ?? [])
    .filter((m) => m?.meal && /^\d\d?:\d\d[–-]\d\d?:\d\d$/.test(m.hours ?? ""))
    .map((m) => ({ meal: m.meal, hours: shortHours(m.hours, half) }));

  const foodItems = (b.meals?.items ?? [])
    .filter((m) => m?.what)
    .map((m) => ({
      label: m.meal && m.meal !== "Local specialty" ? `${m.meal}${m.hours ? ` (${shortHours(m.hours, half)})` : ""}` : "",
      what: m.what.trim(),
    }));

  // Only surface U.S. State Dept advisories at Level 3 (Reconsider travel) or Level 4 (Do not travel) — never cryptic "Normal care"
  const warning =
    advisory && advisory.l >= 3
      ? {
          level: advisory.l,
          label: advisory.l === 4 ? "U.S. Advisory: Do not travel" : "U.S. Advisory: Reconsider travel",
          note: advisory.n || "",
          url: advisory.u || "",
        }
      : null;

  const moneyInfo = money(b.payment, b.cc);
  const ways = [...new Set([...(metro ? ["Metro"] : []), ...said(b.transit?.value, WAYS)])];
  const facts = [...transitFacts(b.transit?.value, b.payment?.value, ways, half, String(b.cc ?? "").toUpperCase()), ...moneyFacts(b.payment?.value, moneyInfo?.methods)];
  // What a border or an advisory says can't be drawn, and matters too much to leave out.
  const warnings = [visa?.n || "", warning?.note || ""].filter(Boolean);

  return {
    languages: languages(b.language),
    money: moneyInfo,
    plugs,
    volts: /\((\d+) V\)/.exec(basics)?.[1] ?? "",
    side: /on the (left|right)/.exec(basics)?.[1] ?? "",
    // Only show elevation tile when meaningfully high (>= 600 m / ~2,000 ft)
    meters: meters && meters >= 600 ? meters : null,
    meals: mealHours,
    foodItems,
    ways,
    apps: said(`${b.rideshare?.value ?? ""}; ${b.taxi?.value ?? ""}; ${b.transit?.value ?? ""}`, APPS.map((a) => [a, word(a)])).slice(0, 3),
    facts,
    warnings,
    visa: visa
      ? {
          word: VISA[visa.s] ?? "Visa required",
          days: visa.s !== "home" && /^\d+ \p{L}+$/u.test(visa.d ?? "") ? visa.d : "",
          note: visa.n || "",
          portal: visa.p || visa.card?.p || "",
        }
      : null,
    warning,
  };
}
