import { sourceNote } from "./source-note.js?v=2027.84";
// Practical city guide: currency & payment icons (black when accepted, greyed when not), daily cost,
// getting around, plugs, driving side, languages, visa and real local dishes — shown once without repetition.
import { height, units } from "./units.js?v=2027.84";
import { el } from "./panel.js?v=2028.87";
import { answer as meAnswer } from "./about-you.js?v=2028.03";
import { loadRates, money } from "./money.js?v=2028.03";
import { budgetFit, cityCosts, loadCosts } from "./costs.js?v=2028.03";
import { ICONS } from "./city-icons.js?v=2028.01";
import { glance } from "./city-glance.js?v=2028.06";
import { bestVisaFor, loadAdvisories, loadPassports } from "./visas.js?v=2027.55";

const BASE = "./data/city-briefs/";
const kept = new Map();
let index = null, looks = null, metros = null;
// The guide comes with its looks: before they are in, icons and lines would be drawn without any. A lost stylesheet doesn't keep it away.
const dressed = () => (looks ??= new Promise((done) => {
  const link = Object.assign(el("link"), { rel: "stylesheet", href: new URL("./city-briefs.css?v=2028.51", import.meta.url).href });
  link.onload = link.onerror = done;
  setTimeout(done, 4000);
  document.head.append(link);
}));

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
  one.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.3" fill="none" stroke="currentColor"/>${pins}</svg>`;
  return one;
}

const PAY_SVGS = {
  // Simple Icons (CC0)
  alipay: {
    label: "Alipay",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.695 15.07c3.426 1.158 4.203 1.22 4.203 1.22V3.846c0-2.124-1.705-3.845-3.81-3.845H3.914C1.808.001.102 1.722.102 3.846v16.31c0 2.123 1.706 3.845 3.813 3.845h16.173c2.105 0 3.81-1.722 3.81-3.845v-.157s-6.19-2.602-9.315-4.119c-2.096 2.602-4.8 4.181-7.607 4.181-4.75 0-6.361-4.19-4.112-6.949.49-.602 1.324-1.175 2.617-1.497 2.025-.502 5.247.313 8.266 1.317a16.796 16.796 0 0 0 1.341-3.302H5.781v-.952h4.799V6.975H4.77v-.953h5.81V3.591s0-.409.411-.409h2.347v2.84h5.744v.951h-5.744v1.704h4.69a19.453 19.453 0 0 1-1.986 5.06c1.424.52 2.702 1.011 3.654 1.333m-13.81-2.032c-.596.06-1.71.325-2.321.869-1.83 1.608-.735 4.55 2.968 4.55 2.151 0 4.301-1.388 5.99-3.61-2.403-1.182-4.438-2.028-6.637-1.809"/></svg>`,
  },
  wechatPay: {
    label: "WeChat Pay",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 0 0 .167-.054l1.903-1.114a.864.864 0 0 1 .717-.098 10.16 10.16 0 0 0 2.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178A1.17 1.17 0 0 1 4.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178 1.17 1.17 0 0 1-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 0 1 .598.082l1.584.926a.272.272 0 0 0 .14.047c.134 0 .24-.111.24-.247 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 0 1-.023-.156.49.49 0 0 1 .201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-2.931-5.837-6.656-6.088V8.89c-.135-.01-.27-.027-.407-.03zm-2.53 3.274c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.969-.982z"/></svg>`,
  },
  visa: {
    label: "Visa",
    svg: `<svg width="38" height="16" viewBox="0 0 38 16" class="cg-pay-visa" aria-hidden="true"><text x="0" y="13.2" font-family="var(--type), sans-serif" font-size="12" font-weight="600" font-style="italic" letter-spacing="0.07em" fill="currentColor">VISA</text></svg>`,
  },
  mastercard: {
    label: "Mastercard",
    svg: `<svg width="25" height="16" viewBox="0 0 28 18" class="cg-pay-mc" aria-hidden="true"><circle cx="10" cy="9" r="6.8" fill="currentColor"/><circle cx="18" cy="9" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  },
  applePay: {
    label: "Apple Pay",
    svg: `<svg width="41" height="16" viewBox="0 0 46 18" class="cg-pay-apple" aria-hidden="true"><path fill="currentColor" d="M8.9 5.3c.5-.6.9-1.5.8-2.3-.8 0-1.7.5-2.2 1.1-.5.5-.9 1.4-.8 2.2.9.1 1.7-.4 2.2-1zm.8 1.3c-1.2-.1-2.3.7-2.9.7-.6 0-1.5-.7-2.5-.6-1.3 0-2.5.8-3.1 1.9-1.3 2.3-.3 5.7.9 7.5.6.9 1.4 1.9 2.4 1.8.9 0 1.3-.6 2.5-.6s1.5.6 2.5.6c1.1 0 1.7-.9 2.3-1.8.7-1.1 1-2.1 1.1-2.2-.1 0-2-.8-2-3.1 0-1.9 1.6-2.8 1.7-2.9-.9-1.3-2.4-1.4-2.9-1.3z"/><text x="15.5" y="13.8" font-family="var(--type), sans-serif" font-size="11.5" font-weight="500" fill="currentColor">Pay</text></svg>`,
  },
  googlePay: {
    label: "Google Pay",
    svg: `<svg width="42" height="16" viewBox="0 0 47 18" class="cg-pay-gpay" aria-hidden="true"><path fill="currentColor" d="M7.2 8.3v2.1h3c-.1.8-.4 1.4-.9 1.8-.6.6-1.4.9-2.1.9-1.9 0-3.4-1.5-3.4-3.4s1.5-3.4 3.4-3.4c1 0 1.8.4 2.3.9l1.5-1.5C10 4.6 8.8 4 7.2 4 4.1 4 1.5 6.5 1.5 9.7s2.6 5.7 5.7 5.7c1.7 0 3-.5 4-1.6 1-1 1.3-2.5 1.3-3.7 0-.4 0-.7-.1-1.1H7.2z"/><text x="15.5" y="13.8" font-family="var(--type), sans-serif" font-size="11.5" font-weight="500" fill="currentColor">Pay</text></svg>`,
  },
};

function paymentIconsRow(methods) {
  const wrap = el("span", "cg-pay-strip");
  // Where Alipay and WeChat Pay are how one pays, they come first, and the grey ones follow as far as the line goes.
  const own = ["alipay", "wechatPay"].filter((key) => methods?.[key]);
  if (own.length) wrap.classList.add("has-own");
  for (const key of [...own, "visa", "mastercard", "applePay", "googlePay"]) {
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
  box.innerHTML = names.map((name) => `<svg width="25" height="25" viewBox="0 0 256 256" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`).join("");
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
    const val = el("span", "cg-cost-val", `~${money(costBands.lean)}–${money(costBands.mid)}`);
    const caption = fit ? `Per day · ${fit.short}` : "Per day (lean–mid)";
    tile(val, caption, "Typical daily cost");
  }

  // 3. Getting Around & Ride Apps
  if (g.ways.length) tile(icons(...g.ways.slice(0, 4).map((w) => WAY[w])), list(g.ways.slice(0, 4)), "Getting around", g.ways.length > 2 ? "wide" : "");
  if (g.apps.length) tile(icons("device-mobile"), g.apps.join(", "), "Ride apps");

  for (const f of g.facts) tile(icons(f.icon), f.text, f.name);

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

// Below the icons: the dishes to look for, by name, and anything a border or an advisory asks for.
function practicalNotes(g) {
  const wrap = el("div", "cb-notes");

  if (g.dishes.length) {
    const row = el("div", "cb-row"), list = el("ul", "cb-dishes");
    for (const [name, article] of g.dishes) {
      const item = el("li", "", article ? "" : name);
      if (article) item.append(Object.assign(el("a", "fi-link", name), { href: `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replaceAll(" ", "_")).replace("%23", "#")}`, target: "_blank", rel: "noopener noreferrer" }));
      list.append(item);
    }
    row.append(el("div", "cb-label", "Local food"), list);
    wrap.append(row);
  }

  if (g.warnings.length) {
    const row = el("div", "cb-row");
    row.append(el("div", "cb-label", "Before you go"), ...g.warnings.map((t) => el("div", "cb-value", t)));
    wrap.append(row);
  }

  return wrap.children.length ? wrap : null;
}

// For Weather: a day's cost, the languages and the plugs on one line. Pointing at it, or pressing it, opens the rest of each.
function oneLine(g, { costBands = null, dailyBudget = null } = {}) {
  const box = el("button", "cb-line");
  box.type = "button";
  box.setAttribute("aria-expanded", "false");
  const part = (name, top, more) => {
    const col = el("span", "cb-part"), under = el("span", "cb-under");
    under.append(el("span", "", more));
    col.append(el("span", "cg-of", `${name}: `), top, under);
    box.append(col);
    return col;
  };
  if (costBands) {
    const fit = budgetFit(dailyBudget, costBands);
    part("Typical daily cost", el("span", "cb-top", `~${money(costBands.lean)}–${money(costBands.mid)} a day`), fit ? fit.short : "Lean to mid-range");
  }
  if (g.languages.length) part("Languages", el("span", "cb-top", g.languages.join(", ")), g.languages.length > 1 ? "Languages" : "Language").classList.add("is-words");
  if (g.plugs.length) {
    const row = el("span", "cb-top cg-plugs");
    row.append(...g.plugs.slice(0, 4).map(plug));
    part("Power plugs", row, [g.plugs.join(" "), g.volts && `${g.volts} V`].filter(Boolean).join(" · "));
  }
  box.addEventListener("click", () => box.setAttribute("aria-expanded", String(box.getAttribute("aria-expanded") !== "true")));
  return box.children.length ? box : null;
}

export function renderCityBrief(brief, { visa = null, advisory = null, metro = false, costBands = null, dailyBudget = null, line = false } = {}) {
  const fields = brief ? FIELD_KEYS.map((k) => brief[k]).filter(Boolean) : [];
  if (!fields.length && !visa && !advisory && !costBands) return null;

  const g = glance(brief, { visa, advisory, metro, half: units() === "standard" });
  if (line) return oneLine(g, { costBands, dailyBudget });
  const quick = dashboard(g, { costBands, dailyBudget });
  const notes = practicalNotes(g);
  if (!quick && !notes) return null;

  // No header of its own: a city page shows it outright, and around one place the book beside the title opens it.
  const box = el("section", "cb-box");
  if (quick) box.append(quick);
  if (notes) box.append(notes);
  box.append(credit(fields, { visa, advisory, costBands }));
  return box;
}

export async function fillCityBrief(slot, where, isCurrent = () => true, options = {}) {
  const looksIn = dressed();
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
    loadRates(),
    looksIn,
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
  return brief;
}
