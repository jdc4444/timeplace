import { sourceNote } from "./source-note.js?v=2027.84";
// Practical city guide: currency & payment icons (black when accepted, greyed when not), daily cost,
// getting around, plugs, driving side, languages, visa and real local dishes — shown once without repetition.
import { height, units } from "./units.js?v=2027.84";
import { el } from "./panel.js?v=2027.98";
import { answer as meAnswer } from "./about-you.js?v=2027.94";
import { budgetFit, cityCosts, loadCosts } from "./costs.js?v=2027.94";
import { ICONS } from "./city-icons.js?v=2027.92";
import { glance } from "./city-glance.js?v=2027.92";
import { bestVisaFor, loadAdvisories, loadPassports } from "./visas.js?v=2027.55";

const BASE = "./data/city-briefs/";
const kept = new Map();
let index = null, looks = null, metros = null;

const load = (file) => fetch(BASE + file).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.json(); });
const once = (file) => { if (!kept.has(file)) { const wait = load(file); kept.set(file, wait); wait.catch(() => kept.delete(file)); } return kept.get(file); };
const withMetro = () => (metros ??= fetch("./data/transit.json").then((r) => (r.ok ? r.json() : null)).then((d) => d?.metro ?? []).catch(() => []));

export function resolveBriefFile(list, { cityIndex, country, cc } = {}) {
  const mapped = list?.cities?.[String(cityIndex)], code = String(cc ?? list?.countryByName?.[String(country ?? "").trim()] ?? "").toLowerCase();
  return Number.isInteger(mapped) ? `city-${mapped}.json` : code && list.countries?.includes(code) ? `country-${code}.json` : null;
}

const address = (text) => { try { const u = new URL(text); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
const page = (field) => decodeURIComponent(address(field?.source)?.pathname.split("/").filter(Boolean).at(-1) ?? "").replaceAll("_", " ");
const FIELD_KEYS = ["meals", "transit", "taxi", "rideshare", "payment", "language", "setting", "essentials"];

function credit(fields, { visa = null, advisory = null, costBands = null } = {}) {
  const line = el("p", "cb-credit"), by = new Map();
  for (const f of fields) {
    if (!f?.source) continue;
    const u = address(f.source), host = u?.hostname ?? "";
    const from = /wikivoyage/.test(host) ? "Wikivoyage" : /wikipedia/.test(host) ? "Wikipedia" : /geonames/.test(host) ? "GeoNames" : /iec\.ch/.test(host) ? "IEC World Plugs" : host;
    if (u) by.set(u.href, [from, /^Wiki/.test(from) ? `${from}: ${page(f)}` : from]);
  }
  if (costBands?.source) {
    const u = address(costBands.source);
    if (u) by.set(u.href, ["World Bank ICP", "World Bank ICP"]);
    if (costBands.citySpecific && costBands.perDiemSource) {
      const pu = address(costBands.perDiemSource);
      if (pu) by.set(pu.href, ["State Dept Per Diem", "U.S. State Dept Per Diem"]);
    }
  }
  if (visa?.wikiSource) {
    const u = address(visa.wikiSource);
    if (u) by.set(u.href, ["Wikipedia", `Wikipedia: ${page({ source: u.href })}`]);
  }
  if (visa?.p || visa?.u) {
    const u = address(visa.p || visa.u);
    if (u && !/wikipedia|wikivoyage/.test(u.hostname)) by.set(u.href, ["Official visa source", u.hostname.replace(/^www\./, "")]);
  }
  if (advisory?.u && advisory.l >= 3) {
    const u = address(advisory.u);
    if (u) by.set(u.href, ["State Dept", "U.S. Dept. of State"]);
  }
  const link = (href, text) => Object.assign(el("a", "fi-link", text), { href, target: "_blank", rel: "noopener noreferrer" });
  line.append("Shortened from ");
  const all = [...by].sort((a, b) => b[1][0].localeCompare(a[1][0])).filter(([, [from]], k, list) => from !== "GeoNames" || list.findIndex(([, [f]]) => f === from) === k);
  all.forEach(([href, [, text]], k) => line.append(k ? (k === all.length - 1 ? " and " : ", ") : "", link(href, text)));
  const has = (x) => all.some(([, [from]]) => from.startsWith(x));
  if (has("Wiki")) line.append(". Text of Wikivoyage and Wikipedia under ", link("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0"));
  if (has("GeoNames")) line.append(`${has("Wiki") ? ", " : ". "}GeoNames under `, link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0"));
  if (has("World Bank")) line.append(`${has("Wiki") || has("GeoNames") ? ", " : ". "}World Bank ICP under `, link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0"));
  line.append(".");
  if (visa && visa.s !== "home") line.append(" Confirm entry rules with the embassy or airline before travel.");
  return sourceNote(line);
}

// ── Vector Plug Pin Drawings & Monochrome Payment Method Marks (flat, zero background plates per AGENTS.md) ──

const PINS = {
  A: [[8, 12, 1.6, 7], [16, 12, 1.6, 7]], B: [[8, 10, 1.6, 6], [16, 10, 1.6, 6], [12, 16.5, 1.7]], C: [[8, 12, 1.7], [16, 12, 1.7]],
  D: [[12, 7, 2], [8, 15, 1.6], [16, 15, 1.6]], E: [[8, 13, 1.7], [16, 13, 1.7], [12, 7.5, 1.3]], F: [[8, 12, 1.7], [16, 12, 1.7], [12, 3.6, 3, 1.8], [12, 20.4, 3, 1.8]],
  G: [[12, 7.5, 2, 5], [7.5, 15.5, 5, 2], [16.5, 15.5, 5, 2]], H: [[8.5, 9, 1.5], [15.5, 9, 1.5], [12, 16, 1.5]], I: [[8, 10, 1.7, 6, 30], [16, 10, 1.7, 6, -30], [12, 17, 1.7, 5]],
  J: [[7.5, 11, 1.5], [16.5, 11, 1.5], [12, 14, 1.5]], K: [[8, 11, 1.7], [16, 11, 1.7], [12, 17, 1.7]], L: [[6.5, 12, 1.5], [12, 12, 1.5], [17.5, 12, 1.5]],
  M: [[12, 7, 2.5], [7.5, 15.5, 2], [16.5, 15.5, 2]], N: [[7.5, 11, 1.5], [16.5, 11, 1.5], [12, 14, 1.5]], O: [[8.5, 9.5, 1.6], [15.5, 9.5, 1.6], [12, 16, 1.6]],
};
function plug(letter) {
  const pins = (PINS[letter] ?? []).map(([x, y, a, h, t]) => (h ? `<rect x="${x - a / 2}" y="${y - h / 2}" width="${a}" height="${h}" rx=".4"${t ? ` transform="rotate(${t} ${x} ${y})"` : ""}/>` : `<circle cx="${x}" cy="${y}" r="${a}"/>`)).join("");
  const one = el("span", "cg-plug");
  one.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.3" fill="none" stroke="currentColor"/>${pins}</svg>`;
  return one;
}

const PAY_SVGS = {
  visa: {
    label: "Visa",
    svg: `<svg viewBox="0 0 38 16" class="cg-pay-visa" aria-hidden="true"><text x="0" y="13.2" font-family="var(--type), sans-serif" font-size="12" font-weight="600" font-style="italic" letter-spacing="0.07em" fill="currentColor">VISA</text></svg>`,
  },
  mastercard: {
    label: "Mastercard",
    svg: `<svg viewBox="0 0 28 18" class="cg-pay-mc" aria-hidden="true"><circle cx="10" cy="9" r="6.8" fill="currentColor"/><circle cx="18" cy="9" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  },
  applePay: {
    label: "Apple Pay",
    svg: `<svg viewBox="0 0 46 18" class="cg-pay-apple" aria-hidden="true"><path fill="currentColor" d="M8.9 5.3c.5-.6.9-1.5.8-2.3-.8 0-1.7.5-2.2 1.1-.5.5-.9 1.4-.8 2.2.9.1 1.7-.4 2.2-1zm.8 1.3c-1.2-.1-2.3.7-2.9.7-.6 0-1.5-.7-2.5-.6-1.3 0-2.5.8-3.1 1.9-1.3 2.3-.3 5.7.9 7.5.6.9 1.4 1.9 2.4 1.8.9 0 1.3-.6 2.5-.6s1.5.6 2.5.6c1.1 0 1.7-.9 2.3-1.8.7-1.1 1-2.1 1.1-2.2-.1 0-2-.8-2-3.1 0-1.9 1.6-2.8 1.7-2.9-.9-1.3-2.4-1.4-2.9-1.3z"/><text x="15.5" y="13.8" font-family="var(--type), sans-serif" font-size="11.5" font-weight="500" fill="currentColor">Pay</text></svg>`,
  },
  googlePay: {
    label: "Google Pay",
    svg: `<svg viewBox="0 0 47 18" class="cg-pay-gpay" aria-hidden="true"><path fill="currentColor" d="M7.2 8.3v2.1h3c-.1.8-.4 1.4-.9 1.8-.6.6-1.4.9-2.1.9-1.9 0-3.4-1.5-3.4-3.4s1.5-3.4 3.4-3.4c1 0 1.8.4 2.3.9l1.5-1.5C10 4.6 8.8 4 7.2 4 4.1 4 1.5 6.5 1.5 9.7s2.6 5.7 5.7 5.7c1.7 0 3-.5 4-1.6 1-1 1.3-2.5 1.3-3.7 0-.4 0-.7-.1-1.1H7.2z"/><text x="15.5" y="13.8" font-family="var(--type), sans-serif" font-size="11.5" font-weight="500" fill="currentColor">Pay</text></svg>`,
  },
};

function paymentIconsRow(methods) {
  const wrap = el("span", "cg-pay-strip");
  for (const key of ["visa", "mastercard", "applePay", "googlePay"]) {
    const spec = PAY_SVGS[key];
    const on = Boolean(methods?.[key]);
    const item = el("span", on ? "cg-pay is-on" : "cg-pay is-off");
    const stateText = on ? `${spec.label}: accepted` : `${spec.label}: not widely accepted`;
    item.title = stateText;
    item.setAttribute("role", "img");
    item.setAttribute("aria-label", stateText);
    item.innerHTML = spec.svg;
    wrap.append(item);
  }
  return wrap;
}

const WAY = { Metro: "subway", Tram: "tram", Train: "train", Bus: "bus", Ferry: "boat", "Cable car": "cable-car", "Tuk-tuk": "moped" };
const MEAL = { Breakfast: "coffee", Morning: "coffee", Lunch: "bowl-food", Afternoon: "bowl-food", Dinner: "fork-knife", Late: "moon-stars" };
function icons(...names) {
  const box = el("span", "cg-icons");
  box.innerHTML = names.map((name) => `<svg viewBox="0 0 256 256" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`).join("");
  return box;
}

function dashboard(g, { costBands = null, dailyBudget = null } = {}) {
  const grid = el("div", "cg-grid");
  const tile = (drawing, word, name, size = "") => {
    const box = el("div", `cg-tile${size ? ` is-${size}` : ""}`), top = el("div", "cg-value");
    box.title = name;
    top.append(drawing);
    box.append(top, el("span", "cg-of", `${name}: `), el("div", "cg-name", word));
    grid.append(box);
    return box;
  };
  const list = (items) => items.map((w, k) => (k ? w.toLowerCase() : w)).join(", ");

  // 1. Currency + Black / Greyed-Out Payment Icons (Visa, Mastercard, Apple Pay, Google Pay)
  if (g.money) {
    const topLine = el("span", "cg-money-top");
    topLine.append(el("span", "cg-sign", g.money.sign), paymentIconsRow(g.money.methods));
    const caption = [g.money.name, g.money.methods?.note].filter(Boolean).join(" · ");
    tile(topLine, caption, "Payment", "wide");
  }

  // 2. Typical Daily Cost (World Bank ICP + Per Diem, with personal Me fit when set)
  if (costBands) {
    const fit = budgetFit(dailyBudget, costBands);
    const val = el("span", "cg-cost-val", `~$${costBands.lean}–$${costBands.mid}`);
    const caption = fit ? `Per day · ${fit.short}` : "Per day (lean–mid)";
    tile(val, caption, "Typical daily cost");
  }

  // 3. Getting Around & Ride Apps
  if (g.ways.length) tile(icons(...g.ways.slice(0, 4).map((w) => WAY[w])), list(g.ways.slice(0, 4)), "Getting around", g.ways.length > 2 ? "wide" : "");
  if (g.apps.length) tile(icons("device-mobile"), g.apps.join(", "), "Ride apps");

  // 4. Plugs & Unambiguous Driving Side
  if (g.plugs.length) {
    const row = el("span", "cg-plugs");
    row.append(...g.plugs.slice(0, 4).map(plug));
    const label = `${g.plugs.length > 1 ? "Plugs" : "Plug"} ${g.plugs.join(" ")}`;
    tile(row, [label, g.volts && `${g.volts} V`].filter(Boolean).join(" · "), "Power plugs", g.plugs.length > 2 ? "wide" : "");
  }
  if (g.side) {
    tile(icons("steering-wheel"), g.side === "left" ? "Drives on the left" : "Drives on the right", "Driving");
  }

  // 5. Languages, Visa, Meal Windows & Meaningful Elevation
  if (g.languages.length) tile(icons("translate"), g.languages.join(", "), "Languages");
  if (g.visa) {
    const visaText = g.visa.days ? `${g.visa.word}, ${g.visa.days}` : g.visa.word;
    const t = tile(icons("identification-card"), visaText, "Visa");
    const portalHref = address(g.visa.portal)?.href;
    if (portalHref && g.visa.word !== "Home country" && g.visa.word !== "Visa-free") {
      t.querySelector(".cg-name").append(" · ", Object.assign(el("a", "fi-link", "Official site"), { href: portalHref, target: "_blank", rel: "noopener noreferrer" }));
    }
  }
  for (const m of g.meals) tile(icons(MEAL[m.meal] ?? "fork-knife"), `${m.meal} ${m.hours}`, "Meal hours");
  if (g.meters) tile(icons("mountains"), `${height(g.meters)} elevation`, "Elevation");

  // 6. Travel Advisory — ONLY Level 3 or Level 4 (never cryptic "Normal care")
  if (g.warning) {
    const t = tile(icons("warning"), g.warning.label, "Travel advisory", "wide");
    const advHref = address(g.warning.url)?.href;
    if (advHref) {
      t.querySelector(".cg-name").append(" · ", Object.assign(el("a", "fi-link", "U.S. State Dept"), { href: advHref, target: "_blank", rel: "noopener noreferrer" }));
    }
  }

  return grid.children.length ? grid : null;
}

// Non-repetitive local prose below the icons: real signature dishes & only specific nuances not already shown in tiles.
function practicalNotes(g) {
  const wrap = el("div", "cb-notes");

  if (g.foodItems.length) {
    const row = el("div", "cb-row");
    row.append(
      el("div", "cb-label", "Local food"),
      ...g.foodItems.map((it) => el("div", "cb-value", it.label ? `${it.label}: ${it.what}` : it.what))
    );
    wrap.append(row);
  }

  if (g.specificTips?.length) {
    const row = el("div", "cb-row");
    row.append(el("div", "cb-label", "Notes"), ...g.specificTips.slice(0, 2).map((t) => el("div", "cb-value", t)));
    wrap.append(row);
  }

  return wrap.children.length ? wrap : null;
}

export function renderCityBrief(brief, { open = false, visa = null, advisory = null, metro = false, costBands = null, dailyBudget = null } = {}) {
  const fields = brief ? FIELD_KEYS.map((k) => brief[k]).filter(Boolean) : [];
  if (!fields.length && !visa && !advisory && !costBands) return null;

  const g = glance(brief, { visa, advisory, metro, half: units() === "standard" });
  const quick = dashboard(g, { costBands, dailyBudget });
  const notes = practicalNotes(g);
  if (!quick && !notes) return null;

  // When open on a city page (`open: true`), render directly without any "Good to know" header.
  // When tucked into a collapsed slot (`open: false`), use a clean disclosure without repeating data inside a second "More".
  const box = open ? el("section", "cb-box") : el("details", "cb-box");
  if (!open) {
    box.append(el("summary", "cb-title", brief?.city ? `Practical guide · ${brief.city}` : "Practical guide"));
  }
  if (quick) box.append(quick);
  if (notes) box.append(notes);
  box.append(credit(fields, { visa, advisory, costBands }));
  return box;
}

export async function fillCityBrief(slot, where, isCurrent = () => true, options = {}) {
  looks ??= document.head.appendChild(Object.assign(el("link"), { rel: "stylesheet", href: new URL("./city-briefs.css?v=2027.92", import.meta.url).href }));
  index ??= load("index.json").catch((error) => { index = null; throw error; });
  const list = await index;
  const file = resolveBriefFile(list, where);
  const passports = options.passports ?? meAnswer("passports") ?? [];
  const dailyBudget = options.dailyBudget !== undefined ? options.dailyBudget : (meAnswer("dailyBudget") ?? null);
  const [brief, advDoc, loadedPassports, metro, costsDoc] = await Promise.all([
    file ? once(file) : Promise.resolve(null),
    loadAdvisories().catch(() => null),
    passports.length ? loadPassports(passports).catch(() => []) : Promise.resolve([]),
    withMetro(),
    loadCosts().catch(() => null),
  ]);
  const cc = String(brief?.cc ?? where?.cc ?? list?.countryByName?.[String(where?.country ?? "").trim()] ?? "").toUpperCase();
  const visa = cc && loadedPassports.length ? bestVisaFor(cc, loadedPassports) : null;
  const advisory = cc && advDoc?.items?.[cc] ? advDoc.items[cc] : null;
  const costBands = costsDoc ? cityCosts(costsDoc, { cityIndex: where?.cityIndex, cc, country: brief?.country || where?.country }) : null;
  const node = brief || visa || advisory || costBands
    ? renderCityBrief(brief || { country: where?.country || cc, cc }, {
        ...options,
        metro: metro.includes(where?.cityIndex),
        visa,
        advisory,
        costBands,
        dailyBudget,
      })
    : null;
  if (!isCurrent()) return;
  slot.replaceChildren(...(node ? [node] : []));
  slot.hidden = !node;
}
