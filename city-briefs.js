// Good to know about a city: languages, getting around, paying, meals. Made from Wikivoyage, GeoNames and the IEC's list of plugs.
// Each city's facts are fetched when it is opened. What is true of the whole country is shown as the country's.
import { height } from "./units.js?v=2027.49";
import { el } from "./panel.js?v=2027.57";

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
const FIELDS = [["setting", "Setting"], ["language", "Languages"], ["transit", "Getting around"], ["taxi", "Taxis"], ["rideshare", "Ride apps"], ["payment", "Money"], ["meals", "Meals"], ["essentials", "Driving and plugs"]];
const inUnits = (text) => text.replace(/\(([\d,]+) m\)/, (_, m) => `(${height(Number(m.replaceAll(",", "")))})`);
const say = (field) => (field?.value === "Island" ? [] : Array.isArray(field?.items) ? field.items.filter((m) => m?.what).map((m) => `${[m.meal, m.hours && `(${m.hours})`].filter(Boolean).join(" ")}: ${m.what}`.replace(/^: /, "")) : typeof field?.value === "string" && field.value.trim() ? [inUnits(field.value.trim())] : []);

function credit(fields) {
  const line = el("p", "cb-credit"), by = new Map();
  for (const f of fields) {
    const u = address(f.source), host = u?.hostname ?? "";
    const from = /wikivoyage/.test(host) ? "Wikivoyage" : /wikipedia/.test(host) ? "Wikipedia" : /geonames/.test(host) ? "GeoNames" : /iec\.ch/.test(host) ? "IEC World Plugs" : host;
    if (u) by.set(u.href, [from, /^Wiki/.test(from) ? `${from}: ${page(f)}` : from]);
  }
  const link = (href, text) => Object.assign(el("a", "fi-link", text), { href, target: "_blank", rel: "noopener noreferrer" });
  line.append("Shortened from ");
  const all = [...by].sort((a, b) => b[1][0].localeCompare(a[1][0])).filter(([, [from]], k, list) => from !== "GeoNames" || list.findIndex(([, [f]]) => f === from) === k);
  all.forEach(([href, [, text]], k) => line.append(k ? (k === all.length - 1 ? " and " : ", ") : "", link(href, text)));
  const has = (x) => all.some(([, [from]]) => from.startsWith(x));
  if (has("Wiki")) line.append(". Text of Wikivoyage and Wikipedia under ", link("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0"));
  if (has("GeoNames")) line.append(`${has("Wiki") ? ", " : ". "}GeoNames under `, link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0"));
  const checked = fields.map((f) => f.checked).filter(Boolean).sort()[0];
  if (checked) line.append(`. Checked ${new Date(`${checked}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.`);
  return line;
}

export function renderCityBrief(brief, { open = false } = {}) {
  const known = brief ? FIELDS.map(([key, label]) => ({ label, field: brief[key], lines: say(brief[key]) })).filter((x) => x.lines.length) : [];
  if (!known.length) return null;
  const box = el("details", "cb-box");
  box.open = open;
  box.append(el("summary", "cb-title", "Good to know"));
  const own = known.filter((x) => !ofCountry(x.field, brief)), country = known.filter((x) => ofCountry(x.field, brief));
  for (const [name, rows] of [[brief.city, own], [brief.country, country]]) {
    if (!rows.length) continue;
    box.append(el("div", "cb-of", name));
    for (const { label, lines } of rows) {
      const row = el("div", "cb-row");
      row.append(el("div", "cb-label", label), ...lines.map((text) => el("div", "cb-value", text)));
      box.append(row);
    }
  }
  box.append(credit(known.map((x) => x.field)));
  return box;
}

export async function fillCityBrief(slot, where, isCurrent = () => true, options) {
  looks ??= document.head.appendChild(Object.assign(el("link"), { rel: "stylesheet", href: new URL("./city-briefs.css?v=2027.48", import.meta.url).href }));
  index ??= load("index.json").catch((error) => { index = null; throw error; });
  const file = resolveBriefFile(await index, where), node = file && renderCityBrief(await once(file), options);
  if (!isCurrent()) return;
  slot.replaceChildren(...(node ? [node] : []));
  slot.hidden = !node;
}
