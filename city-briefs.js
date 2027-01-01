import { sourceNote } from "./source-note.js?v=2027.84";
// Good to know about a city: languages, getting around, paying, meals. Made from Wikivoyage, GeoNames and the IEC's list of plugs.
// Each city's facts are fetched when it is opened. What is true of the whole country is shown as the country's.
import { height } from "./units.js?v=2027.84";
import { el } from "./panel.js?v=2027.84";
import { answer as meAnswer } from "./about-you.js?v=2027.41";
import { glance } from "./city-glance.js?v=2027.83";
import { bestVisaFor, formatAdvisoryLine, formatVisaSummary, loadAdvisories, loadPassports } from "./visas.js?v=2027.55";

const BASE = "./data/city-briefs/";
const kept = new Map();
let index = null, looks = null;

const load = (file) => fetch(BASE + file).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.json(); });
const once = (file) => { if (!kept.has(file)) { const wait = load(file); kept.set(file, wait); wait.catch(() => kept.delete(file)); } return kept.get(file); };

export function resolveBriefFile(list, { cityIndex, country, cc } = {}) {
  const mapped = list?.cities?.[String(cityIndex)], code = String(cc ?? list?.countryByName?.[String(country ?? "").trim()] ?? "").toLowerCase();
  return Number.isInteger(mapped) ? `city-${mapped}.json` : code && list.countries?.includes(code) ? `country-${code}.json` : null;
}

const address = (text) => { try { const u = new URL(text); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
const page = (field) => decodeURIComponent(address(field?.source)?.pathname.split("/").filter(Boolean).at(-1) ?? "").replaceAll("_", " ");
// Said of the country: its own page, the list of countries, or the list of plugs.
const ofCountry = (field, brief) => !brief.city || page(field).toLowerCase() === brief.country.toLowerCase() || /geonames\.org\/countries|iec\.ch/.test(field.source ?? "");
const FIELDS = [["meals", "Meals"], ["transit", "Getting around"], ["taxi", "Taxis"], ["rideshare", "Ride apps"], ["payment", "Money"], ["language", "Languages"], ["setting", "Setting"], ["essentials", "Driving and plugs"]];
const inUnits = (text) => text.replace(/\(([\d,]+) m\)/, (_, m) => `(${height(Number(m.replaceAll(",", "")))})`);
const say = (field) => (field?.value === "Island" ? [] : Array.isArray(field?.items) ? field.items.filter((m) => m?.what).sort((a, b) => !a.hours - !b.hours).map((m) => `${[m.meal, m.hours && `(${m.hours})`].filter(Boolean).join(" ")}: ${m.what}`.replace(/^: /, "")) : typeof field?.value === "string" && field.value.trim() ? [inUnits(field.value.trim())] : []);

function credit(fields, { visa = null, advisory = null } = {}) {
  const line = el("p", "cb-credit"), by = new Map();
  for (const f of fields) {
    const u = address(f.source), host = u?.hostname ?? "";
    const from = /wikivoyage/.test(host) ? "Wikivoyage" : /wikipedia/.test(host) ? "Wikipedia" : /geonames/.test(host) ? "GeoNames" : /iec\.ch/.test(host) ? "IEC World Plugs" : host;
    if (u) by.set(u.href, [from, /^Wiki/.test(from) ? `${from}: ${page(f)}` : from]);
  }
  if (visa?.wikiSource) {
    const u = address(visa.wikiSource);
    if (u) by.set(u.href, ["Wikipedia", `Wikipedia: ${page({ source: u.href })}`]);
  }
  if (visa?.p || visa?.u) {
    const u = address(visa.p || visa.u);
    if (u && !/wikipedia|wikivoyage/.test(u.hostname)) by.set(u.href, ["Official visa source", u.hostname.replace(/^www\./, "")]);
  }
  if (advisory?.u) {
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
  line.append(".");
  if (visa && visa.s !== "home") line.append(" Confirm entry rules with the embassy or airline before travel.");
  return sourceNote(line);
}

// The pins of each plug, in a 24-unit circle: r is a round pin, w and h a flat one, t its turn.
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

// A few words for each fact. A long one takes two columns.
function dashboard(g) {
  const grid = el("div", "cg-grid");
  const tile = (value, caption, wide = false) => {
    const box = el("div", "cg-tile"), top = el("div", "cg-value");
    top.append(value);
    if (wide || (typeof value === "string" && value.length > 13)) box.classList.add("is-wide");
    box.append(top, el("div", "cg-name", caption));
    grid.append(box);
  };
  const list = (items) => items.map((w, k) => (k ? w.toLowerCase() : w)).join(", ");
  if (g.visa) tile(g.visa.word, g.visa.days ? `Up to ${g.visa.days}` : "Visa");
  if (g.care) {
    const bar = el("span", "cg-bar");
    bar.append(...[1, 2, 3, 4].map((n) => el("i", n <= g.care.level ? "on" : "")));
    tile(bar, g.care.word);
  }
  if (g.money) tile(g.money.sign, g.money.pay || g.money.name);
  if (g.languages.length) tile(g.languages.join(", "), g.languages.length > 1 ? "Languages" : "Language");
  if (g.ways.length) tile(list(g.ways.slice(0, 4)), "Getting around");
  if (g.apps.length) tile(g.apps.join(", "), "Rides");
  if (g.plugs.length) {
    const row = el("span", "cg-plugs");
    row.append(...g.plugs.slice(0, 4).map(plug));
    tile(row, [`${g.plugs.length > 1 ? "Plugs" : "Plug"} ${g.plugs.join(" ")}`, g.volts && `${g.volts} V`].filter(Boolean).join(" · "), g.plugs.length > 2);
  }
  if (g.side) tile(g.side === "left" ? "Left" : "Right", "Side of the road");
  if (g.meters) tile(height(g.meters), "Above the sea");
  if (g.dish) {
    tile(g.dish, "To eat");
    grid.lastChild.classList.add("is-line");
  }
  return grid.children.length ? grid : null;
}

export function renderCityBrief(brief, { open = false, visa = null, advisory = null, multiplePassports = false } = {}) {
  const known = brief ? FIELDS.map(([key, label]) => ({ label, field: brief[key], lines: say(brief[key]) })).filter((x) => x.lines.length) : [];
  if (!known.length && !visa && !advisory) return null;
  const box = el("details", "cb-box");
  box.open = open;
  box.append(el("summary", "cb-title", "Good to know"));
  const quick = dashboard(glance(brief, { visa, advisory }));
  const more = el("details", "cb-more");
  more.append(el("summary", "fi-link", "More"));
  if (quick) box.append(quick);
  const own = known.filter((x) => !ofCountry(x.field, brief)), country = known.filter((x) => ofCountry(x.field, brief));
  const extraCountryRows = [];
  if (visa) {
    const row = el("div", "cb-row");
    const main = el("div", "cb-value", formatVisaSummary(visa, { multiplePassports }));
    const portalHref = address(visa.p || visa.card?.p)?.href;
    if (portalHref && visa.s !== "home" && visa.s !== "free_movement") {
      main.append(" · ", Object.assign(el("a", "fi-link", "Official site"), { href: portalHref, target: "_blank", rel: "noopener noreferrer" }));
    }
    row.append(el("div", "cb-label", "Visa"), main, ...(visa.n ? [el("div", "cb-value", visa.n)] : []));
    extraCountryRows.push(row);
  }
  if (advisory && Number.isInteger(advisory.l)) {
    const row = el("div", "cb-row");
    const val = el("div", "cb-value", formatAdvisoryLine(advisory));
    const advHref = address(advisory.u)?.href;
    if (advHref) val.append(" · ", Object.assign(el("a", "fi-link", "U.S. State Dept"), { href: advHref, target: "_blank", rel: "noopener noreferrer" }));
    row.append(el("div", "cb-label", "Travel advisory"), val);
    extraCountryRows.push(row);
  }
  for (const [name, rows, extras] of [[brief?.city, own, []], [brief?.country, country, extraCountryRows]]) {
    if (!rows.length && !extras.length) continue;
    more.append(el("div", "cb-of", name));
    for (const r of extras) more.append(r);
    for (const { label, lines } of rows) {
      const row = el("div", "cb-row");
      row.append(el("div", "cb-label", label), ...lines.map((text) => el("div", "cb-value", text)));
      more.append(row);
    }
  }
  box.append(more);
  more.append(credit(known.map((x) => x.field), { visa, advisory }));
  return box;
}

export async function fillCityBrief(slot, where, isCurrent = () => true, options = {}) {
  looks ??= document.head.appendChild(Object.assign(el("link"), { rel: "stylesheet", href: new URL("./city-briefs.css?v=2027.83", import.meta.url).href }));
  index ??= load("index.json").catch((error) => { index = null; throw error; });
  const list = await index;
  const file = resolveBriefFile(list, where);
  const passports = options.passports ?? meAnswer("passports") ?? [];
  const [brief, advDoc, loadedPassports] = await Promise.all([
    file ? once(file) : Promise.resolve(null),
    loadAdvisories().catch(() => null),
    passports.length ? loadPassports(passports).catch(() => []) : Promise.resolve([]),
  ]);
  const cc = String(brief?.cc ?? where?.cc ?? list?.countryByName?.[String(where?.country ?? "").trim()] ?? "").toUpperCase();
  const visa = cc && loadedPassports.length ? bestVisaFor(cc, loadedPassports) : null;
  const advisory = cc && advDoc?.items?.[cc] ? advDoc.items[cc] : null;
  const node = brief || visa || advisory ? renderCityBrief(brief || { country: where?.country || cc, cc }, { ...options, visa, advisory, multiplePassports: loadedPassports.length > 1 }) : null;
  if (!isCurrent()) return;
  slot.replaceChildren(...(node ? [node] : []));
  slot.hidden = !node;
}
