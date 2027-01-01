// Good to know about a city: languages, getting around, paying, meals. Made from Wikivoyage, GeoNames and the IEC's list of plugs.
// Each city's facts are fetched when it is opened. What is true of the whole country is shown as the country's.
import { height } from "./units.js?v=2027.49";
import { el } from "./panel.js?v=2027.77";
import { answer as meAnswer } from "./about-you.js?v=2027.41";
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
  const checked = [...fields.map((f) => f.checked), visa?.asOf, advisory?.d].filter(Boolean).sort()[0];
  if (checked) line.append(`. Checked ${new Date(`${checked}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.`);
  if (visa && visa.s !== "home") line.append(" Confirm entry rules with the embassy or airline before travel.");
  return line;
}

export function renderCityBrief(brief, { open = false, visa = null, advisory = null, multiplePassports = false } = {}) {
  const known = brief ? FIELDS.map(([key, label]) => ({ label, field: brief[key], lines: say(brief[key]) })).filter((x) => x.lines.length) : [];
  if (!known.length && !visa && !advisory) return null;
  const box = el("details", "cb-box");
  box.open = open;
  box.append(el("summary", "cb-title", "Good to know"));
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
    box.append(el("div", "cb-of", name));
    for (const r of extras) box.append(r);
    for (const { label, lines } of rows) {
      const row = el("div", "cb-row");
      row.append(el("div", "cb-label", label), ...lines.map((text) => el("div", "cb-value", text)));
      box.append(row);
    }
  }
  box.append(credit(known.map((x) => x.field), { visa, advisory }));
  return box;
}

export async function fillCityBrief(slot, where, isCurrent = () => true, options = {}) {
  looks ??= document.head.appendChild(Object.assign(el("link"), { rel: "stylesheet", href: new URL("./city-briefs.css?v=2027.48", import.meta.url).href }));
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
