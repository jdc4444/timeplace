import { count } from "./measure.js?v=2028.86";
import { photosOf } from "./pictures.js?v=2028.79";
import { t as tr } from "./app-language.js?v=2028.44";
import { cityField, locationButton, whereIAm } from "./city-field.js?v=2028.74";
// Places: what is open, and what each press leads to.
// Everything here comes from open data.
import { eventsAt } from "./place-events.js?v=2028.31";
import * as you from "./about-you.js?v=2028.03";
import { listsForKind, matchAcclaimedClient, mergeAcclaimedNear, searchAcclaimedWorldwide } from "./acclaimed-client.js?v=2028.03";
import { cityCosts, loadCosts } from "./costs.js?v=2028.03";
import { hasPersonalPlacesPrefs, orderGroupsForMe, personalPlaceMultiplier, rankPlaceWorth } from "./place-rank.js?v=2028.03";
import { weighByGoogle } from "./city-ratings.js?v=2028.37";
import { CHOSEN } from "./chosen.js?v=2027.25";
import { KINDS } from "./kinds.js?v=2027.25";
import { cityOfConnection, reach, whyNoAnswer } from "./lookups.js?v=2027.70";
import { resolvePlace, searchAnywhere } from "./places-client.js?v=2027.70";
import { forget } from "./keep.js?v=2028.76";
import { findLeads, isEnglishProse, leadOf, shorten, tidy, wikiFor } from "./wiki.js?v=2028.76";
import * as nicetime from "./nicetime.js?v=2028.74";
import { choices } from "./nicetime-view.js?v=2028.86";
import { townOf } from "./town.js?v=2028.78";
import { distance, height, units } from "./units.js?v=2027.84";
import { el, listHeader, note, openable, streetLink, textRow } from "./panel.js?v=2028.86";
import * as venuePage from "./place-draft.js?v=2028.86";
import { bigKind, bigTitle, bookButton, HOW, kindColumns, peek, pinButton, placePage, placeRow, titleLine } from "./places-view.js?v=2028.86";

let redraw = () => {};

const looks = document.createElement("link");
looks.rel = "stylesheet";
looks.href = new URL("./places.css?v=2028.51", import.meta.url).href;
document.head.append(looks);
venuePage.dress();
// The page before stays one press away for the owner, where the address says ?draft=place.
if (new URLSearchParams(location.search).get("draft") === "place") venuePage.addSwitch(() => redraw());

// Travellers first; the catalog itself starts with car dealers.
const FIRST = ["Culture", "Food and Drink", "Entertainment and Recreation", "Natural Features", "Places of Worship", "Lodging", "Shopping", "Health and Wellness", "Transportation"];
const rank = (g) => { const k = FIRST.indexOf(g); return k < 0 ? FIRST.length : k; };
const GROUPS = [...KINDS].sort((a, b) => rank(a.group) - rank(b.group));
const TYPES = GROUPS.flatMap((g) => g.types.map((t) => ({ ...t, group: g.group })));
const kindOf = new Map(TYPES.map((t) => [t.type, t.kind]));
// "Museum" is "Museums" in the title of a list. What is many already, or is not counted, stays as it is.
const many = (kind) => (/([^s]s|\)|(?<!build)ing|care|delivery|takeaway|karaoke|police|massage|storage|organization)$/i.test(kind) ? kind
  : /[^aeiou]y$/.test(kind) ? kind.replace(/y$/, "ies") : /(s|x|z|ch|sh)$/.test(kind) ? `${kind}es` : `${kind}s`);
// The kinds these pages open with, and all the others.
const FRONT = CHOSEN.map(([group, types]) => ({ group, types: types.map((type) => ({ type, kind: kindOf.get(type) })) }));
const chosen = new Set(CHOSEN.flatMap(([, types]) => types));
const REST = GROUPS.map((g) => ({ group: g.group, types: g.types.filter((t) => !chosen.has(t.type)) }));
const mePrefs = () => you.answers();
let placesCostsDoc = null;
function ensurePlacesCosts() {
  if (!placesCostsDoc && mePrefs().dailyBudget != null) {
    loadCosts().then((d) => { placesCostsDoc = d; }).catch(() => {});
  }
  return placesCostsDoc;
}
const activeGroups = () => orderGroupsForMe(FRONT, REST, mePrefs());
function rankForViewer(places, origin = null) {
  const me = mePrefs();
  if (!hasPersonalPlacesPrefs(me) || !Array.isArray(places) || places.length < 2) return places;
  const cDoc = ensurePlacesCosts();
  let cityMidUsd = null;
  if (cDoc && origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    const idx = nicetime.homeCity(origin);
    cityMidUsd = cityCosts(cDoc, { cityIndex: idx, cc: nicetime.codeOf(idx) })?.mid ?? null;
  }
  const distPenalty = (km) => (km <= 10 ? km * 0.85 : 8.5 + (km - 10) * 1.65);
  return [...places].sort((a, b) => {
    const wa = (a.worth?.score ?? rankPlaceWorth(a).score) * personalPlaceMultiplier(a, me, { cityMidUsd }) - distPenalty(Number(a.km ?? 0));
    const wb = (b.worth?.score ?? rankPlaceWorth(b).score) * personalPlaceMultiplier(b, me, { cityMidUsd }) - distPenalty(Number(b.km ?? 0));
    return wb - wa;
  });
}

export const examples = ["opera house in Paris", "park in Shanghai", "art museum in Kyoto", "market in Delhi", "botanical garden in Singapore", "coffee shop in Rome", "library in New York", "castle in Scotland"];

// "opera house in Paris", as opposed to the name of an event.
export const asksForPlaces = (text) => Boolean(text && split(text).where);

const alternativeKey = p => p.id || [p.name,p.lat,p.lng].join("|");
export function unseenPlaces(candidates, current, seen) {
  const unique = new Set([alternativeKey(current), ...seen]);
  return candidates.filter(p=>{
    const key = alternativeKey(p);
    if (unique.has(key) || !Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return false;
    if (p.name === current.name && nicetime.kmBetween(current,p)<0.05) return false;
    unique.add(key);
    return true;
  });
}

// A city, a search or a place can be kept or sent as an address; the browser's Back goes through them.
// Which mode the address asks for, or null.
export const addressed = () => /^#(?:place|nearest|anywhere)(?:\/|$)/.test(location.hash) ? "places" : null;

// ── Words to kinds ──

const ALSO = {
  rollercoaster: "roller coaster", coaster: "roller coaster", coffee: "coffee shop", roastery: "coffee roastery",
  "specialty coffee": "coffee roastery", kissaten: "cafe", "historic cafe": "cafe", wagashi: "pastry shop",
  patisserie: "pastry shop", pizza: "pizza restaurant", pizzeria: "pizza restaurant", soba: "restaurant",
  udon: "restaurant", "street food": "food court", hawker: "food court", "hawker centre": "food court",
  trattoria: "italian restaurant", osteria: "italian restaurant", boteco: "bar", speakeasy: "cocktail bar",
  cocktails: "cocktail bar", "fine dining": "fine dining restaurant", michelin: "fine dining restaurant",
  opera: "opera house", cinema: "movie theater", theatre: "performing arts theater", theater: "performing arts theater",
  "jazz club": "live music venue", jazz: "live music venue", club: "night club", techno: "night club",
  metro: "subway station", subway: "subway station", underground: "subway station", tube: "subway station",
  mrt: "subway station", mtr: "subway station", "u bahn": "subway station", bus: "bus station", coach: "bus station",
  tram: "tram stop", trolley: "tram stop", train: "train station", bookshop: "book store", bookstore: "book store",
  chemist: "pharmacy", petrol: "gas station", temple: "buddhist temple", bath: "public bath", onsen: "public bath",
  hammam: "public bath", sauna: "public bath", thermae: "public bath", "hot spring": "public bath",
  ryokan: "budget japanese inn", food: "restaurant", drink: "bar", pool: "swimming pool", gallery: "art gallery",
  "surf break": "beach", surfing: "beach", surf: "beach", "dive site": "nature preserve", diving: "nature preserve",
  scuba: "nature preserve", "house museum": "museum", lighthouse: "historical landmark",
  "modern architecture": "cultural landmark", unesco: "historical landmark", "world heritage": "historical landmark",
};
const SUBKIND_FOR_QUERY = {
  kissaten: "kissaten", "historic cafe": "historic_cafe", wagashi: "wagashi", soba: "soba", udon: "udon",
  "street food": "street_food", hawker: "street_food", "hawker centre": "street_food",
  "surf break": "surf_break", surfing: "surf_break", surf: "surf_break",
  "dive site": "dive_site", diving: "dive_site", scuba: "dive_site",
  "house museum": "house_museum", "modern architecture": "modern_architecture",
  onsen: "hot_spring_town", "hot spring": "hot_spring_town",
};
const simple = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const single = (s) => s.replace(/ies$/, "y").replace(/(ch|sh|s|x|z)es$/, "$1").replace(/\b(bus|gas|atlas|canvas|circus|campus|tennis)\b/g, "$1\0").replace(/([^s\0])s$/, "$1").replaceAll("\0", "");
const NAMED = TYPES.map((t) => ({ ...t, name: simple(t.kind) }));

export function matchKinds(text) {
  const q = single(simple(text));
  if (q.length < 2) return [];
  const want = ALSO[q] ?? q;
  const score = ({ name }) => (name === want || single(name) === want ? 4 : name.startsWith(`${q} `) ? 3.5 : name.startsWith(want) ? 3 : ` ${name}`.includes(` ${want}`) ? 2 : 0);
  return NAMED.map((t) => ({ t, s: score(t) })).filter((x) => x.s).sort((a, b) => b.s - a.s || a.t.name.length - b.t.name.length).map((x) => ({ ...x.t, exact: x.s === 4 }));
}

// A resolver can return the expanded name for initials. Require a complete
// match and verify any city qualifier against a component of the address.
function matchesInitials(spot, text) {
  const words = simple(spot.name ?? "").split(" ");
  if (words.length < 3) return false;
  const initials = words.filter(w => !/^(and|the|of|for|in|at)$/.test(w)).map(w => w[0]).join("");
  if (!/^[a-z]{3,}$/.test(initials)) return false;
  const q = simple(text);
  return q === initials || (spot.displayName ?? "").split(",").some(part => {
    const city = simple(part);
    return city && (q === initials + " " + city || q === city + " " + initials);
  });
}

// "museums in Rome" → what and where.
function split(text) {
  const m = /^(.*\S)\s+(?:in|near|around)\s+(\S.*)$/i.exec(text.trim())
    ?? /^((?:the\s+)?nearest\s+.*\S)\s+to\s+(\S.*)$/i.exec(text.trim());
  return m ? { what: m[1].replace(/^(?:the\s+)?(?:best|nearest|nicest)\s+/i, ""), where: m[2] } : { what: text.trim(), where: "" };
}

// Tuscany, Bali, Scotland: the parts of countries, each with its largest cities.
let provinces = null;
const loadProvinces = () => (provinces ??= fetch("./data/provinces.json?v=2027.64-r3").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((list) => list.map(([name, code, cities, ascii, boundary]) => ({ name, code, cities, boundary, keys: [simple(name), ...(ascii ? [simple(ascii)] : []), ...(name.includes("-") ? name.split("-").map(simple).filter((k) => k.length > 4) : [])] })))
  .catch((error) => { console.warn("Regions:", error.message); provinces = null; return []; }));

// ── The lookups ──

async function ask(path, params, cache = "default") {
  if (path === "place") cache = "no-store";
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== false).map(([k, v]) => [k, v === true ? "1" : String(v)]));
  const resp = await reach(`/api/open/${path}?${q}`, { cache, signal: AbortSignal.timeout(45000) });
  if (!resp.ok) throw new Error(`${path} didn't answer (${resp.status})`);
  const answer = await resp.json();
  if (path === "place") {
    // Older servers do not provide an expiry. Trust those only through
    // the minute the answer was issued. Never renew a cached provider flag.
    if (!Number.isFinite(answer.openUntil)) {
      const stamp = Date.parse(resp.headers.get("date"));
      const when = Number.isFinite(stamp) ? stamp : Date.now();
      answer.openUntil = when - when % 60000 + 60000;
      if (answer.google) answer.openNow = null;
    }
    answer.openNow ??= null;
  }
  return answer;
}
// Reload on retries. A cached partial response can otherwise outlive the lookup.
// An answer marked partial is a quick one: some source was slow. It is asked once more when that one has had time.
// With nothing in it yet it says nothing about the city, so it is never shown as "nothing found".
const emptyYet = (answer) => Boolean(answer.partial && answer.places && !answer.places.length);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
async function askTwice(path, params, show, still = () => true) {
  const first = await ask(path, params);
  if (!emptyYet(first)) show(first);
  if (!first.partial) return;
  await pause(emptyYet(first) ? 4000 : 8000);
  if (!still()) return;
  const second = await ask(path, params, "reload").catch(() => null);
  if (!still()) return;
  if (second && !emptyYet(second)) show(second);
  else if (emptyYet(first)) throw new Error(`${path}: its sources are slow`);
}
// For a list that is only shown once: a thin answer is worth the wait when it has too little in it.
async function askFully(path, params, enough) {
  const first = await ask(path, params);
  if (!first.partial || first.places.length >= enough) return first;
  await pause(4000);
  const second = await ask(path, params, "reload").catch(() => first);
  return second.places.length >= first.places.length ? second : first;
}
const spotAt = ({ lat, lng }) => ({ lat: Number(lat).toFixed(4), lng: Number(lng).toFixed(4) });

const SOURCES = [
  [/^wiki:(\d+)$/, "Wikipedia", (id) => `https://en.wikipedia.org/?curid=${id}`],
  [/^gwiki:(.+)$/, "Wikipedia", (title) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`],
  [/^ao:(.+)$/, "Atlas Obscura", (id) => (/^\d+$/.test(id) ? `https://www.atlasobscura.com/places/${id}` : null)],
];
// The world's best of a kind, from the service that knows whole countries rather than streets.
async function acrossTheWorld(text, { type = null, subkind = null } = {}) {
  const [remoteRes, acclaimedHits] = await Promise.all([
    searchAnywhere(text, { openOnly: true }).catch(() => ({ results: [], anchor: null })),
    searchAcclaimedWorldwide(text, { type, subkind, limit: 30 }),
  ]);
  const { results = [], anchor } = remoteRes;
  const same = (a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }) === 0;
  const openMapped = await Promise.all(results.filter((x) => x?.name && Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lng)) && !(anchor && same(x.name, anchor.name))).map(async (x) => {
    const lat = Number(x.lat), lng = Number(x.lng);
    const [, label, href] = SOURCES.find(([form]) => form.test(String(x.id || ""))) ?? [];
    const kind = String(x.type || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
    return { id: String(x.id || ""), name: x.name, type: x.type || "", kind, lat, lng, km: null, city: await townOf({ lat, lng }), summary: x.summary || "",
      credit: label ? { label, href: href(SOURCES.find(([form]) => form.test(String(x.id)))[0].exec(String(x.id))[1]) } : null };
  }));
  const combined = [...acclaimedHits];
  for (const op of openMapped) {
    const dup = combined.some((c) => nicetime.kmBetween(c, op) < 0.45 && simple(c.name) === simple(op.name));
    if (!dup) combined.push(op);
  }
  return combined.slice(0, 40);
}

// What is told about a place: the first English source that has something, as far as anyone tells it.
function told(...texts) {
  const all = texts.map(tidy).filter((t) => t && isEnglishProse(t)), start = (t) => t.slice(0, 40);
  const story = all.filter((t) => start(t) === start(all[0])).reduce((a, b) => (b.length > a.length ? b : a), "");
  return { story, summary: shorten(story) };
}

// How well a position is known, in round figures.
const closely = (m) => {
  const step = units() === "standard" ? 3.048 : 10; // ten feet or ten metres
  return m < 950 ? height(Math.max(1, Math.ceil(m / step)) * step) : distance(m / 1000);
};

// ── What this browser remembers ──

const KEEP = "small-world.places";
function recall() {
  const fresh = { recent: [], asked: [], saved: [], how: null };
  try {
    const value = { ...fresh, ...JSON.parse(localStorage.getItem(KEEP)) };
    if (value.historyEnabled === false) { value.asked = []; value.recent = []; }
    return value;
  } catch { return fresh; }
}

// Where someone probably is when nothing says so: the city of their clock.
const RENAMED = { Calcutta: "Kolkata", Saigon: "Ho Chi Minh City", Katmandu: "Kathmandu", Rangoon: "Yangon", Kiev: "Kyiv" };
export function clockCity() {
  const name = (Intl.DateTimeFormat().resolvedOptions().timeZone || "").split("/").pop().replace(/_/g, " ");
  return RENAMED[name] ?? name;
}
function cityOfClock() {
  const name = clockCity(), found = name && nicetime.findCities(name)[0];
  return found?.exact ? found.i : nicetime.findCities("New York")[0].i;
}

export function createPlacesMode(globe) {
  // A landmark can share its name with the surrounding district. Reuse
  // the same point as the camera when deciding where distances start.
  let landmarks;
  const allLandmarks = () => landmarks ??= fetch("./data/top-landmarks.json", { signal: AbortSignal.timeout(2500) })
    .then(r => r.ok ? r.json() : []).catch(() => { landmarks = null; return []; });
  async function landmarkNamed(text, near) {
    const key = simple(text);
    if (!key) return null;
    return (await allLandmarks()).find(p => simple(p.name) === key && (!near || nicetime.kmBetween(p, near) < 2));
  }
  const kept = recall();
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch { /* private browsing */ } };
  const details = new Map();   // place id → what its own lookup found
  const around = new Map();    // "lat,lng" → the best of every kind there
  const visited = new Map();   // this browsing session, scoped by origin and kind
  let here = null;             // Nearest: where from
  let front = null;            // Nearest: the page with every kind, kept while its places come in
  let list = null;             // the list that is open: { title, places, from, back, again }
  let at = -1;                 // the open place in it
  let ahead = 0;               // how many steps on from the place that was opened
  let asked = 0;               // only the latest question is answered

  const how = () => kept.how;
  const shot = peek();         // the picture beside a list, outside the scrolling column: Safari would cut it off at its edge
  document.querySelector(".viewport").append(shot);
  const point = (p) => shot.show(p && leadOf(p));
  const pictures = (places, rows, mine) => findLeads(places, () => rows?.forEach((row, k) => row.setShot(leadOf(places[k]))), () => mine === asked);
  const howFar = (again) => choices("Distance or time", HOW.map(([id,label])=>[id,tr(label)]), (h) => h === how(), (h) => { kept.how = h; keep(); again(); });
  const today = (new Date().getDay() + 6) % 7;

  const nameOf = (h) => h.name || h.city;
  // A city is its own title. Only around a landmark, or around you, are places "near" something.
  const isCity = (h) => !h.name || h.name === h.city;
  // "in Paris", but "near" a landmark, and near a town whose places are mostly out of town.
  const inOrNear = (h, places = []) => (isCity(h) && !(places.length && places.filter((p) => p.km > 15).length * 2 > places.length) ? "in" : "near");
  const frontTitle = (h) => (isCity(h) ? nameOf(h) : `${tr("Places near")} ${nameOf(h)}`);
  function address(...parts) {
    const city = parts[0] === "nearest" && parts[2] ? nicetime.findCities(parts[2])[0] : null;
    if (city?.exact) count("city", parts[2]); // only a city everybody knows, never a spot
    if (parts[0] === "place") count("place", "opened");
    if (parts[0] === "anywhere") count("search", "anywhere");
    const next = `#${parts.map((s) => encodeURIComponent(s).replace(/%2C/g, ",").replace(/%3A/g, ":")).join("/")}`, step = next.startsWith("#place/") && location.hash.startsWith("#place/");
    if (next !== location.hash) history[step ? "replaceState" : "pushState"](null, "", next); // the arrows don't fill the history
  }
  function openAddress() {
    const { from, feature } = history.state?.hash === location.hash ? history.state : {};
    const back = from && { name: from.name, go: () => globe.backToEvent(from) }; // the event it was opened from
    if (at >= 0 && list?.address === location.hash && !list.alone) { backToList(); return true; } // Back, to the list just left
    const [what, ...parts] = location.hash.slice(1).split("/").map((s) => { try { return decodeURIComponent(s); } catch { return ""; } });
    if (what === "anywhere") { if (parts[0]) searchWide(parts[0]); else showWorld(); return true; }
    const [lat, lng] = (parts[0] ?? "").split(",").map(Number);
    if (!parts[0] || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return false;
    const c = cityOf(nicetime.homeCity({ lat, lng }));
    if (what === "nearest") {
      const origin = { ...c, lat, lng, back };
      if (parts[1] && parts[1] !== c.city) origin.name = parts[1].slice(0, 80);
      showNear(origin, { zoom: true, quiet: true });
      return true;
    }
    const [, type, name, id = ""] = parts;
    if (what !== "place" || !name) return false;
    globe.leaveSearch();
    // Out in the country there is no city to measure from: the page says which town it is in, and starts from the place itself.
    const inCity = nicetime.cityAround({ lat, lng }) >= 0;
    here = inCity ? c : { ...c, lat, lng, name: name.slice(0, 160), alone: true };
    list = { title: frontTitle(here), places: [{ id, feature, name: name.slice(0, 160), type, kind: kindOf.get(type) ?? "", lat, lng, km: inCity ? nicetime.kmBetween(c, { lat, lng }) : null }], from: inCity ? c : null, again: toFront().go, alone: true, back };
    open(0);
    if (!inCity) { const [p] = list.places; townOf(p).then((town) => { p.city = town; if (list.places[0] === p && at === 0) redraw(); }); }
    return true;
  }
  const largest = (area) => (area.cities ?? nicetime.largest(area)).map(cityOf);
  const cityOf = (i) => { const p = nicetime.city(i); return { city: p.city, country: p.country, state: p.state, lat: p.lat, lng: p.lng }; };
  const whereLine = (h) => [h.name && h.name !== h.city ? h.city : null, h.state, h.country].filter(Boolean).join(", ");

  // One entry under Lately, with its own × to forget it. The heading goes with the last one.
  function past(node, name, heading, forget) {
    const box = el("span", "pl-past"), x = el("button", "pl-forget", "×");
    x.type = "button";
    x.setAttribute("aria-label", `Remove ${name} from Lately`);
    x.onclick = () => {
      forget();
      keep();
      const others = [...box.parentElement.querySelectorAll(":scope > .pl-past")], k = others.indexOf(box);
      (others[k + 1] ?? others[k - 1])?.querySelector(".pl-forget").focus({ preventScroll: true });
      box.remove();
      if (others.length === 1) heading().remove();
    };
    box.append(node, x);
    return box;
  }

  function remember(h) {
    if (kept.historyEnabled === false || h.name === "you") return;
    const mini = { name: h.name, city: h.city, country: h.country, state: h.state, lat: h.lat, lng: h.lng };
    kept.recent = [mini, ...kept.recent.filter((r) => nameOf(r) !== nameOf(h) || r.country !== h.country)].slice(0, 8);
    keep();
  }
  // A lookup that didn't answer is usually the place service catching its breath. Try again a
  // few times unprompted — short, lengthening waits, inside a ~12-second budget — and only then
  // hand the visitor a button. Each retry re-runs the same flow; the attempt count is kept by the
  // error text and reset once a different lookup fails, the budget runs out, or time has passed.
  let retrying = { tag: null, n: 0, start: 0 };
  function failed(what, again) {
    const now = Date.now();
    const same = retrying.tag === what && now - retrying.start < 20000;
    const n = same ? retrying.n : 0, start = same ? retrying.start : now;
    if (n < 3 && now - start < 12000) {
      retrying = { tag: what, n: n + 1, start };
      const turn = asked, wait = 900 + n * 1500;
      globe.showPage(bigTitle(what), note(`${whyNoAnswer()} Trying again…`));
      setTimeout(() => { if (asked === turn) again(); }, wait);
      return;
    }
    retrying = { tag: null, n: 0, start: 0 };
    globe.showPage(bigTitle(what), note(whyNoAnswer()), textRow("Try again", "", again));
  }

  const inThe3dCity = (h) => streetLink("City", (host, full) => globe.openStreets({ ...h, name: nameOf(h), coordPrecision: h.name && h.name !== "you" && h.name !== h.city ? "building" : "city" }, host, full), h);

  // ── Nearest: the best place of every kind around one point ──

  function askWhere() {
    list = null;
    at = -1;
    asked++;
    globe.leaveSearch();
    shot.show(null);
    const field = cityField(pickCity, nearMe, chooseLocation);
    const heading = listHeader("Lately");
    const rows = kept.recent.map((r) => past(textRow(nameOf(r), whereLine(r), () => showNear(r, { zoom: true })), nameOf(r), () => heading,
      () => { kept.recent = kept.recent.filter((o) => o !== r); }));
    globe.showPage(...(here ? upTo({ name: frontTitle(here), go: () => showNear(here, { quiet: true }) }) : []), bigTitle(tr("Near where?")),
      field, textRow(tr("The whole world"), "", showWorld),
      ...(rows.length ? [heading, ...rows] : []), ...savedRows());
    field.querySelector("input").focus({ preventScroll: true });
    globe.spots([], { choose: true });
  }

  // Around where someone is. Anything they press meanwhile wins over an answer that comes later.
  function atMe(no) {
    let mine = ++asked;
    // Mostly the answer is there at once, and then there is nothing to say
    const turn = mine;
    setTimeout(() => { if (turn === asked) globe.showPage(bigTitle(tr("Finding where you are…"))); }, 400);
    whereIAm((spot) => {
      if (mine !== asked) return;
      showNear({ ...cityOf(nicetime.homeCity(spot)), ...spot, name: "you" }, { zoom: true, quiet: true });
      mine = asked;
    }, (error) => { if (mine === asked) no(error); });
    return { still: () => mine === asked, next() { mine = asked; } };
  }
  // "Where I am" beside a chosen place. Far from it, in Bangkok with Amsterdam open, that is no point to start from there:
  // the page stays, says so, and offers the other city.
  function fromMe(h, say, go) {
    say("Finding where you are…");
    whereIAm((spot) => {
      const me = { ...cityOf(nicetime.homeCity(spot)), ...spot, name: "you" }, km = nicetime.kmBetween(me, h);
      if (km < 60) { go(me); return; }
      const there = el("button", "nt-choice pl-go", `Go to ${me.city}`);
      there.type = "button";
      there.onclick = () => go(me);
      say(`You're in ${me.city}, ${distance(Math.round(km))} away.`, there);
    }, () => say("Couldn't tell where you are."));
  }
  // The device may be unable to say, or be waiting for its owner's yes. Either way there is soon a list to read, around the
  // best that is known, and a position that comes later still counts.
  function nearMe() {
    let shown = false;
    const around = async () => {
      if (shown) return;
      shown = true;
      const spot = here?.name === "you" ? here : await nearestGuess();
      if (spot && way.still()) { showNear(spot, { zoom: true, quiet: true }); way.next(); }
    };
    const way = atMe(around);
    pause(1500).then(() => { if (way.still()) around(); });
  }

  // Without a position: the city of the connection, else home, the last city, or the city of the clock.
  async function nearestGuess() {
    const mine = asked, there = await cityOfConnection(), home = globe.home(), city = (spot) => cityOf(nicetime.homeCity(spot));
    if (mine !== asked) return null;
    const from = (c) => `Distances are from the middle of ${c.city}`;
    if (there) { const c = city(there); return { ...c, guess: true, why: `${from(c)}, where your internet connection is.` }; }
    const c = home ? city(home) : kept.recent[0] ?? cityOf(cityOfClock());
    return { ...c, guess: true, why: `${from(c)}.` };
  }

  async function showNear(h, { zoom = false, quiet = false } = {}) {
    const mine = ++asked;
    globe.leaveSearch();
    here = h;
    if (zoom) globe.zoomTo(h);
    if (h.name !== "you") globe.write(nameOf(h));
    if (!quiet) remember(h); // where someone stands isn't written down
    const spot = spotAt(h), key = `${spot.lat},${spot.lng}`;
    if (front?.key !== key || front.stale || nameOf(front.here) !== nameOf(h)) front = { key, here: h, found: around.get(key) ?? (front?.key === key ? front.found : []), done: around.has(key) };
    drawFront();
    if (front.done) return;
    const now = front, fill = (places, done) => {
      if (places.length >= now.found.length) now.found = places;
      now.done = done;
      if (front === now) now.fill?.();
    };
    const lost = () => { if (mine === asked) failed(`Couldn't look around ${nameOf(h)}`, () => showNear(h, { quiet: true })); };
    // Zoos, airports and castles are seldom around the corner, so those come a moment after the rest.
    const quick = ask("near", spot).then(({ places }) => fill(places, now.done)).catch((error) => { console.warn("Nearest:", error.message); });
    try {
      await quick;
      let wide = await ask("near", { ...spot, wide: true });
      if (wide.partial) { fill(wide.places, false); await pause(8000); wide = await ask("near", { ...spot, wide: true }, "reload").catch(() => wide); }
      if (!wide.partial) around.set(key, wide.places);
      now.stale = wide.partial; // asked again next time
      fill(wide.places, true);
    } catch (error) {
      console.warn("Nearest, further out:", error.message);
      now.stale = true;
      if (now.found.length) fill(now.found, true);
    }
    if (!now.found.length) lost();
  }

  // Every chosen kind at once, each with its nearest place as soon as that is known.
  function drawFront() {
    const mine = asked, now = front;
    if (here.name === "you" || here.guess) address("nearest"); // where someone stands isn't put in an address, and a guess is made anew
    else address("nearest", `${spotAt(here).lat},${spotAt(here).lng}`, nameOf(here));
    at = -1;
    globe.setPlace(here);
    globe.spots([]);
    shot.show(null);
    const { front: activeFront, rest: activeRest } = activeGroups();
    const rows = new Map(), groups = activeFront.map((g) => {
      const box = el("section", "pl-kinds");
      box.append(el("h3", "pl-group", g.group), ...g.types.map((t) => {
        const row = bigKind({ ...t }, { how, onPoint: point, onOpen: (p) => open(list.places.indexOf(p)) });
        rows.set(t.type, row);
        return row;
      }));
      return box;
    });
    const wait = note(""), all = activeFront.reduce((n, g) => n + g.types.length, 0), page = el("article", "pl-front pl-tall"), bar = el("div", "pl-bar"), street = el("div", "pl-city-slot"), brief = goodToKnow(here, () => front === now, !here.name || here.name === "you" || here.name === here.city), title = bigTitle(isCity(here) ? "" : tr("Places near"), nameOf(here), askWhere);
    const told = el("div", "pl-hints");
    told.hidden = true;
    told.setAttribute("aria-live", "polite");
    const me = locationButton(() => {
      if (here.name === "you" || here.guess) { nearMe(); return; }
      fromMe(here, (...words) => { told.hidden = false; told.replaceChildren(...words); }, (spot) => { if (told.isConnected) showNear(spot, { zoom: true, quiet: true }); });
    });
    bar.append(howFar(() => now.fill()), me);
    const exactly = here.name === "you" && here.within ? note(`${here.city}. Your position is known to within ${closely(here.within)}.`) : here.why ? note(here.why) : "";
    const missing = el("details", "pl-unlisted");
    missing.hidden = true;
    const searchKind = t => showKind(t.type, here, {back:toFront()});
    page.append(...upTo(here.back), ...(brief.book ? [titleLine(title, brief.book), photosOf(here), brief.notes, exactly] : [title, photosOf(here), exactly, brief.notes]), bar, told, street, wait, ...groups, missing, el("h3", "pl-group", "Every other kind"), kindColumns(activeRest, (t) => {
      const p = now.found.find((x) => x.type === t.type);
      if (p) open(list.places.indexOf(p)); else showKind(t.type, here, { back: toFront() });
    }, { tiny: true }));
    now.fill = () => {
      const by = new Map(now.found.map((p) => [p.type, p]));
      for (const [type, row] of rows) { row.setPlace(by.get(type)); row.hidden = now.done && !by.has(type); }
      for (const g of groups) g.hidden = now.done && ![...g.querySelectorAll(".pl-kind")].some((row) => !row.hidden);
      const unlisted = activeFront.flatMap(g=>g.types).filter(t=>!by.has(t.type));
      missing.hidden = !now.done || !unlisted.length;
      if (!missing.hidden) missing.replaceChildren(el("summary","","Look for another kind nearby"),kindColumns([{types:unlisted}],searchKind,{tiny:true}));
      const { places } = frontList(now);
      const open = list?.front === now;
      if (open && at >= 0) at = places.findIndex((p) => keyOf(p) === keyOf(list.places[at]) && p.type === list.places[at].type); // one place can be the nearest of two kinds
      if (open || mine === asked) list = { ...frontList(now), left: open ? list.left : 0 };
      street.replaceChildren(inThe3dCity(now.here, places));
      const n = [...rows.keys()].filter((type) => by.has(type)).length;
      wait.textContent = !now.done ? `${n} of ${all} kinds of place. Looking ${n ? "further out for the rest" : `around ${nameOf(now.here)}`}…` : places.length ? `${n} kinds of place, the nearest of each${isCity(now.here) ? " to the center" : ""}.` : `Nothing found around ${nameOf(now.here)}.`;
      if (now.done && now.stale) wait.textContent = "Some sources didn’t answer. These results are partial.";
      if (now.done) findLeads(places.filter((p) => chosen.has(p.type)), () => {}, () => front === now || list?.front === now);
    };
    list = null;
    now.fill();
    globe.showPage(page);
  }
  // Its places in the order of the page.
  function frontList(now) {
    const { front: activeFront, rest: activeRest } = activeGroups();
    const by = new Map(now.found.map((p) => [p.type, p]));
    const those = (groups) => groups.flatMap((g) => g.types.map((t) => by.get(t.type)).filter(Boolean)), own = those(activeFront);
    return { front: now, title: frontTitle(now.here), from: now.here, own: own.length, places: [...own, ...those(activeRest)], again: () => { front = now; here = now.here; drawFront(); } };
  }
  const toFront = () => { const h = here; return { name: frontTitle(h), go: () => showNear(h, { quiet: true }) }; };

  // Opens a place, and remembers how far down the list it was.
  function open(k) {
    if (k < 0) return;
    if (at < 0) Object.assign(list, { left: globe.scroll(), address: location.hash });
    ahead = 0;
    showPlace(k);
  }
  function backToList() {
    if (list.alone && list.back) { list.back.go(); return; }
    const { left = 0 } = list;
    asked++;
    list.again();
    globe.scroll(left);
  }

  // ── One kind around one place ──

  function renderStandardsFooter({ lists = [], gap = null } = {}) {
    if (!lists.length && !gap) return [];
    const nodes = [el("h3", "pl-group is-tiny", "Field standards")];
    for (const l of lists.slice(0, 4)) {
      const sub = [l.publisher, l.scope, l.standing === "standard" ? "The standard" : l.standing].filter(Boolean).join(" · ");
      if (l.url && /^https?:\/\//i.test(l.url)) {
        nodes.push(textRow(l.name, sub, () => window.open(l.url, "_blank", "noopener,noreferrer")));
      } else {
        nodes.push(textRow(l.name, sub, null));
      }
    }
    if (gap) nodes.push(note(gap));
    return nodes;
  }

  // The title of a list: "Museums in Paris", or "Museums near Eiffel Tower" once its starting point is moved. Pressing the
  // place, or the pin, makes those words the field where another point is typed, over one line of suggestions, and turns the
  // pin into "where I am". `move` asks for the same list around the new point.
  function movableTitle(word, h, move) {
    const pin = pinButton(() => open()), title = bigTitle(word, nameOf(h), () => open()), name = title.querySelector(".pl-where");
    const line = titleLine(title, pin), hints = el("div", "pl-hints");
    name.setAttribute("aria-label", `${nameOf(h)}. Change the starting point`);
    hints.hidden = true;
    hints.setAttribute("aria-live", "polite");
    const say = (...words) => hints.replaceChildren(...words);
    const go = (spot) => { if (!line.isConnected) return; close(); if (spot.name !== "you") globe.write(nameOf(spot)); globe.zoomTo(spot); move(spot); };
    const outside = (e) => { if (!line.contains(e.target) && !hints.contains(e.target)) close(); };
    let input = null, me = null;
    function close(back = false) {
      document.removeEventListener("pointerdown", outside, true);
      if (!input) return;
      input.replaceWith(name);
      me.replaceWith(pin);
      input = me = null;
      hints.hidden = true;
      if (back) name.focus({ preventScroll: true });
    }
    async function open() {
      const same = nicetime.findCities(h.city).find((c) => c.exact && nicetime.kmBetween(cityOf(c.i), h) < 60);
      const center = cityOf(same ? same.i : nicetime.homeCity(h));
      const field = input = el("input", "pl-where pl-type");
      Object.assign(field, { type: "text", autocomplete: "off", enterKeyHint: "search", placeholder: nameOf(h), size: Math.max(12, nameOf(h).length) });
      field.setAttribute("aria-label", "Start from a landmark, an address or a city");
      me = locationButton(() => fromMe(h, say, go));
      name.replaceWith(field);
      pin.replaceWith(me);
      const apart = (p) => nicetime.kmBetween(p, h) > 0.05;
      let near = [], found = [];
      const hint = () => {
        const q = simple(field.value);
        const landmark = (p) => ({ label: p.name, spot: { ...center, name: p.name, lat: p.lat, lng: p.lng } });
        found = q ? [...near.filter((p) => simple(p.name).includes(q)).map(landmark),
          ...nicetime.findCities(field.value).slice(0, 3).map(({ i }) => cityOf(i)).map((c) => ({ label: `${c.city}, ${c.country}`, spot: c, name: c.city }))]
          : [...(apart(center) ? [{ label: "City center", spot: center }] : []), ...near.filter(apart).map(landmark)];
        hints.replaceChildren(...found.map(({ label, spot }) => {
          const b = el("button", "nt-choice", label);
          b.type = "button";
          b.onclick = () => go(spot);
          return b;
        }));
      };
      field.addEventListener("input", hint);
      field.addEventListener("keydown", async (e) => {
        if (e.key === "Escape") { e.stopPropagation(); close(true); return; }
        if (e.key !== "Enter") return;
        e.preventDefault();
        const text = field.value.trim(), hit = found.find((f) => simple(f.name ?? f.label) === simple(text));
        if (!text) { close(true); return; }
        if (hit) { go(hit.spot); return; }
        say(`Looking for ${text}…`);
        const spot = (await called(text, center)) ?? (await findWhere(text))?.city;
        if (input !== field) return;
        if (spot) go({ ...center, state: undefined, ...spot }); else say(`Nothing called ${text}.`);
      });
      hints.hidden = false;
      hint();
      document.addEventListener("pointerdown", outside, true);
      if (matchMedia("(pointer: fine)").matches) field.focus({ preventScroll: true }); // on a phone the keyboard waits for a press
      near = (await allLandmarks()).filter((p) => nicetime.kmBetween(p, center) < 15);
      if (input === field && !field.value) hint();
    }
    return [line, hints];
  }

  async function showKind(type, h, { back = null, zoom = false, limit = 20, subkind = null, labelOverride = null } = {}) {
    const mine = ++asked, kind = labelOverride ?? many(kindOf.get(type) ?? type), again = () => showKind(type, h, { back, limit, subkind, labelOverride }), move = (spot) => showKind(type, spot, { back, limit, subkind, labelOverride });
    const titled = (places) => { const word = `${places.length ? kind : `No ${kind.toLowerCase()} found`} ${inOrNear(h, places)}`; return { word, title: `${word} ${nameOf(h)}` }; };
    here = h;
    globe.setPlace(h);
    globe.spots([]);
    if (zoom) globe.zoomTo(h);
    remember(h);
    globe.showPage(...upTo(back), ...movableTitle(`${kind} ${inOrNear(h)}`, h, move), note("Looking…"));
    const metaPromise = listsForKind(type, subkind);
    try {
      const still = () => mine === asked;
      await askTwice("kind", { ...spotAt(h), type, limit }, async ({ places, partial }) => {
        const merged = await mergeAcclaimedNear(places, h, { type, subkind, limit });
        if (!still()) return;
        await weighByGoogle(merged, h, type); // live Google ratings nudge the order, where the owner has turned them on
        if (!still()) return;
        const ordered = rankForViewer(merged, h);
        const standards = await metaPromise;
        if (!still()) return;
        showList({ ...titled(ordered), move, places: ordered, from: h, back,
          after: [...(partial ? [note("Some sources didn’t answer. These results are partial.")] : []), ...renderStandardsFooter(standards)] });
      }, still);
    } catch (error) {
      console.warn("Kind:", error.message);
      const fallback = await mergeAcclaimedNear([], h, { type, subkind, limit });
      await weighByGoogle(fallback, h, type);
      const standards = await metaPromise;
      if (mine === asked) {
        if (fallback.length) {
          const ordered = rankForViewer(fallback, h);
          showList({ ...titled(ordered), move, places: ordered, from: h, back, after: renderStandardsFooter(standards) });
        } else {
          failed(`Couldn't look for ${kind.toLowerCase()} ${inOrNear(h)} ${nameOf(h)}`, again);
        }
      }
    }
  }

  const upTo = (back) => (back ? [openable(Object.assign(document.createElement("div"), { className: "pl-up", textContent: back.name }), back.go)] : []);

  function showList(next) {
    const mode = how();
    if (mode && next.from && next.places.length && !next.parts && !next.routes?.has(mode)) {
      (next.routes ??= new Set()).add(mode);
      const points = [next.from,...next.places.slice(0,40)].map(p=>Number(p.lng).toFixed(5)+","+Number(p.lat).toFixed(5)).join(";");
      ask("journey",{how:mode,points},"no-store").then(({minutes})=>{
        if (!minutes?.some(Number.isFinite) || list?.places!==next.places || at!==-1 || mode!==how()) return;
        minutes.forEach((value,i)=>{ if (Number.isFinite(value)) (next.places[i].times ??= {})[mode]=value; });
        const y=globe.scroll();
        showList(next);
        globe.scroll(y);
      }).catch(()=>{});
    }
    list = { ...next, again: next.again ?? (() => showList(next)), left: 0 };
    at = -1;
    globe.setPlace(next.from);
    globe.spots(next.from ? [] : next.places);
    shot.show(null);
    const ordered = next.places.every(p=>Number.isFinite(p.times?.[mode])) ? [...next.places].sort((a,b)=>a.times[mode]-b.times[mode]) : next.places;
    const line = (p, options) => placeRow(p, () => open(next.places.indexOf(p)), { ...options, how: how(), onPoint: point });
    const made = new Map(ordered.map((p) => [p, line(p, { kind: next.parts ? false : next.mixed })]));
    const rows = next.parts ? next.parts.flatMap((part) => [openable(el("h3", "pl-group", part.title), part.go), ...part.places.map((p) => made.get(p))]) : [...made.values()];
    const page = el("article", next.places.length && next.from ? "pl-list pl-tall" : "pl-list"), bar = el("div", "pl-bar");
    if (next.from && next.places.length) bar.append(howFar(() => { const y = globe.scroll(); showList(next); globe.scroll(y); }), inThe3dCity(next.from, next.places));
    page.append(...upTo(next.back), ...(next.move ? movableTitle(next.word, next.from, next.move) : [bigTitle(next.title)]), ...(next.scope ? [note(next.scope)] : []), bar, ...rows, ...(next.after ?? []));
    globe.showPage(page);
    next.places.forEach((p) => made.get(p).setShot(leadOf(p)));
    pictures(next.places, [...made.values()], asked);
  }

  // ── One place ──

  const keyOf = (p) => p.id || `${p.name}@${p.lat},${p.lng}`;
  const isSaved = (p) => kept.saved.some((s) => keyOf(s) === keyOf(p));
  function toggle(p) {
    const { id, name, type, kind, group: g, lat, lng, address, city, source } = p;
    kept.saved = isSaved(p) ? kept.saved.filter((s) => keyOf(s) !== keyOf(p)) : [...kept.saved, { id, name, type, kind, group: g, lat, lng, address, city, source, km: null }];
    keep();
    return isSaved(p);
  }
  function savedRows() {
    if (!kept.saved.length) return [];
    return [listHeader("Saved"), ...kept.saved.map((p, k) => placeRow(p, () => { list = { title: "Saved", places: kept.saved, from: null, again: start }; open(k); }))];
  }

  function showPlace(k, { zoom = true } = {}) {
    const mine = ++asked, p = list.places[k], same = el("div", "pl-same");
    // An unidentified building is a real map selection, not a request for
    // an article about the nearest named attraction.
    const inspectOnly = p.feature?.unnamed || (p.type === "building" && p.name === "Building");
    if (inspectOnly) details.set(keyOf(p), {});
    const initial = p.summary ? { ...p, ...told(p.story, p.summary) } : p;
    at = k;
    address("place", `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`, p.type || "-", p.name, p.id || "");
    shot.show(null);
    globe.setPlace({ name: p.name, city: (here?.alone ? here.name : here?.city) ?? list.from?.city ?? nicetime.city(nicetime.homeCity(p)).city, country: (here ?? list.from)?.country ?? nicetime.city(nicetime.homeCity(p)).country, lat: p.lat, lng: p.lng });
    let weather = "", looking = !details.has(keyOf(p));
    // The picture the list had comes first, at once; the others join it.
    const known = () => {
      const more = details.get(keyOf(p)), first = leadOf(p);
      return first ? { ...more, photos: [first, ...(more?.photos ?? []).filter((s) => s.file !== first.file)] } : more;
    };
    // From what is near it, back to the place itself, in the list it was opened from.
    const was = { list, here, ahead }, backHere = () => {
      ({ list, here, ahead } = was);
      globe.write(here && here.name !== "you" ? nameOf(here) : nicetime.city(nicetime.homeCity(p)).city);
      showPlace(k);
    };
    const schedule = globe.schedule(), eventNow = new Date();
    const reviewState = { active: false, expanded: false, placeScroll: 0 };
    const refreshHours = async () => {
      if (mine !== asked) return;
      const fresh = await ask("place", { id: p.id, name: p.name, ...spotAt(p), openOnly: true });
      if (mine !== asked) return;
      const known = details.get(keyOf(p));
      if (!known) return;
      Object.assign(known, { openNow: fresh.openNow, openUntil: fresh.openUntil });
      return known;
    };
    const draw = (loading = false) => {
      if (mine !== asked) return;
      const scroll = globe.scroll();
      const more = known();
      const venue = { ...p, local: more?.local ?? p.local, names: more?.names ?? p.names };
      globe.showPage((venuePage.isOn() ? venuePage.placePage : placePage)(initial, {
        again: redraw, looking, refreshHours, reviewState,
        eventDay: schedule.day, eventNow, events: inspectOnly ? [] : eventsAt(venue, schedule.events, schedule.day, eventNow), onEvent: globe.openEvent,
        onNear: () => globe.nearPlace({ ...globe.place(), name: p.name, back: { name: `Back to ${p.name}`, go: backHere } }),
        up: { name: (list.alone && list.back?.name) || list.title, go: backToList }, today, from: list.from && (list.from.name ?? `the middle of ${list.from.city}`), more, loading, weather,
        at: k - span(k)[0], of: span(k)[1] - span(k)[0], onStep: step, onBack: ahead > 0, saved: isSaved(p), onSave: () => toggle(p),
        onStreet: (host, full) => globe.openStreets({ ...globe.place(), venue: p.name, coordPrecision: "building", source: p.credit?.href }, host, full),
      }), same);
      globe.scroll(scroll);
    };
    redraw = () => draw(!details.has(keyOf(p)));
    redraw();
    globe.scroll(0);
    if (zoom) globe.zoomTo(p);
    after(k);
    globe.weatherAt(p).then((text) => { weather = text; draw(!details.has(keyOf(p))); }).catch(() => {});
    if (!details.has(keyOf(p))) {
      let wiki = null;
      const show = (d) => { // what our lookup knows, and what Wikipedia adds to it
        const kept = { ...details.get(keyOf(p)), ...d };
        looking = !wiki;
        details.set(keyOf(p), { ...kept, ...told(kept.story, kept.summary, wiki?.summary), wikipedia: wiki?.wikipedia || kept.wikipedia, instagram: wiki?.instagram, photos: wiki?.photos?.length ? wiki.photos : kept.photos });
        draw(!wiki);
      };
      matchAcclaimedClient(p).then((acc) => {
        if (acc && mine === asked) show({ local: acc.local, badge: acc.badge, authorityScore: acc.authorityScore, metaRank: acc.metaRank, subkind: acc.subkind, accolades: acc.accolades });
      }).catch(() => {});
      askTwice("place", { id: p.id, name: p.name, ...spotAt(p) }, (d) => {
        show(d);
        if (wiki) return;
        wikiFor({ ...p, ...d, lat: p.lat, lng: p.lng }).catch((error) => { console.warn("Photos:", error.message); return {}; }).then((w) => { wiki = w; show({}); });
      }).catch((error) => {
        console.warn("Place:", error.message);
        wikiFor(p).catch(() => ({})).then((w) => { wiki = w; show({}); });
      });
    }
    // More of the same, when the list itself is one of each kind.
    if (list.from && kindOf.has(p.type) && (list.alternatives || new Set(list.places.map((x) => x.type)).size > 1)) {
      const { from, title } = list, back = { name: title, go: backToList };
      const key = JSON.stringify([spotAt(from), p.type]);
      if (!visited.has(key)) visited.set(key,new Set());
      const seen = visited.get(key);
      seen.add(alternativeKey(p));
      if (visited.size > 64) visited.delete(visited.keys().next().value);
      const pool = list.alternatives ? Promise.resolve(list.alternatives) :
        ask("kind", { ...spotAt(from), type: p.type, limit: 20, openOnly: true }).then(r=>r.places);
      pool.then(async places => {
        if (mine !== asked) return;
        const unseen = unseenPlaces(places, p, seen);
        await weighByGoogle(unseen, from, p.type);
        if (mine !== asked) return;
        const others = rankForViewer(unseen, from).slice(0,5);
        const every = () => showKind(p.type, from, { back });
        const rows = others.map((x, n) => placeRow(x, () => { list = { title: `${many(p.kind)} ${inOrNear(from)} ${nameOf(from)}`, places: others, alternatives:places, from, again: every }; open(n); }, { kind: false, how: how() }));
        const all = openable(el("div", "pl-act", `See the list ${inOrNear(from)} ${nameOf(from)}`), every);
        same.replaceChildren(...(rows.length ? [el("h3", "pl-group", "Another choice"), ...rows] : []),all);
        rows.forEach((row, n) => row.setShot(leadOf(others[n])));
        pictures(others, rows, mine);
      }).catch(() => {});
    }
  }

  // The next place is looked up while this one is read, so the arrow finds it ready.
  function after(k) {
    const [from, to] = span(k), next = list.places[from + ((k - from + 1) % (to - from))], mine = asked;
    if (to - from < 2 || details.has(keyOf(next))) return;
    setTimeout(async () => {
      if (mine !== asked) return;
      try {
        const d = await ask("place", { id: next.id, name: next.name, ...spotAt(next), openOnly: true });
        if (d.partial || mine !== asked) return;
        const wiki = await wikiFor({ ...next, ...d, lat: next.lat, lng: next.lng });
        if (!details.has(keyOf(next))) details.set(keyOf(next), { ...d, ...told(d.summary, wiki.summary), wikipedia: wiki.wikipedia || d.wikipedia, instagram: wiki.instagram, photos: wiki.photos?.length ? wiki.photos : d.photos });
        const first = details.get(keyOf(next)).photos?.[0];
        if (first) new Image().src = first.src;
      } catch { /* it is asked again when it is opened */ }
    }, 1500);
  }

  // The arrows follow the chosen kinds in their order and start over after the last. A kind from further
  // down the page has the others there as its neighbours.
  const span = (k) => { const all = list.places.length, own = list.own ?? all; return k < own ? [0, own] : [own, all]; };
  function step(by) {
    if (at < 0) return;
    const [from, to] = span(at), n = to - from;
    if (n < 2 || (by < 0 && ahead < 1)) return; // back is for going back: there is none before the first step
    ahead += by;
    showPlace(from + ((at - from + by + n) % n));
  }

  // A wider search is another location in Places. Old #anywhere links still open it.

  function searchWide(text) {
    globe.leaveSearch();
    globe.write(text);
    run(text);
  }

  function showWorld() {
    asked++;
    list = here = null;
    at = -1;
    shot.show(null);
    globe.leaveSearch();
    address("anywhere");
    globe.setPlace(null);
    globe.spots([], { choose: true });
    globe.zoomOut();
    const page = el("article", "pl-front pl-tall"), heading = listHeader("Lately");
    const lately = kept.asked.map((q) => past(openable(el("div", "pl-act", q), () => searchWide(q)), q, () => heading,
      () => { kept.asked = kept.asked.filter((o) => o !== q); }));
    const bar = el("div", "pl-bar");
    bar.append(locationButton(nearMe));
    page.append(bigTitle("Places", "worldwide", askWhere), bar,
      ...(lately.length ? [heading, ...lately] : []), ...savedRows(),
      kindColumns(FRONT, (t) => searchWide(t.kind)), el("h3", "pl-group", "Every other kind"),
      kindColumns(REST, (t) => searchWide(t.kind), { tiny: true }));
    globe.showPage(page);
  }

  // What comes late opens, rather than pushing the list down in one go.
  function unfold(box) {
    if (!box.isConnected || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    box.style.overflow = "clip";
    box.animate([{ height: 0, opacity: 0 }, { height: `${box.offsetHeight}px` }], { duration: 420, easing: "cubic-bezier(.22, .7, .2, 1)" })
      .finished.catch(() => {}).then(() => { box.style.overflow = ""; });
  }

  // The practical guide of the city: outright on a city's own page, behind a small book beside the title
  // around one of its places. Without facts there is neither.
  function goodToKnow(at, isCurrent, city = false) {
    const slot = el("div"), notes = city ? slot : el("div", "pl-guide-notes"), book = city ? null : bookButton(notes);
    const began = performance.now();
    slot.hidden = true;
    if (!city) notes.append(slot);
    if (Number.isFinite(at?.lat) && Number.isFinite(at.lng)) import("./city-briefs.js?v=2028.86").then(async (m) => {
      const i = nicetime.homeCity(at);
      const brief = await m.fillCityBrief(slot, { cityIndex: i, country: nicetime.city(i).country }, isCurrent);
      if (city && !slot.hidden && performance.now() - began > 60) unfold(slot);
      if (book && !slot.hidden) book.show(brief?.city ?? brief?.country);
    }).catch((error) => console.warn("No facts about this city", error));
    return { notes, book };
  }

  // Where the words after "in" are: a city, a country or a part of one, or any other spot on the map.
  async function findWhere(text) {
    const q = simple(text), cities = nicetime.findCities(text), exact = cities[0]?.exact ? cities[0].i : null, areas = nicetime.findAreas(text);
    const area = areas.find((a) => simple(a.name) === q);
    if (area && !area.state) return { area };
    const part = (await loadProvinces()).find((r) => r.keys.includes(q));
    // New York is the city, Tuscany the region, and Québec too, since Montréal is its largest city
    if (part && part.cities[0] !== exact) return { area: { name: part.name, boundary:part.boundary, cities: part.cities } };
    const landmark = await landmarkNamed(text, exact == null ? null : cityOf(exact));
    if (landmark) return { city: landmark };
    if (exact != null) return { city: cityOf(exact) };
    const spot = await resolvePlace(text).catch(() => null);
    const expanded = spot && matchesInitials(spot, text);
    if (spot && Number.isFinite(Number(spot.lat)) && Number.isFinite(Number(spot.lng)) && (expanded || simple(spot.name ?? "").includes(q))) {
      const lat = Number(spot.lat), lng = Number(spot.lng);
      return { city: { ...cityOf(nicetime.homeCity({ lat, lng })), lat, lng, name: expanded ? spot.name : text.replace(/^./, (c) => c.toUpperCase()) } };
    }
    return cities.length ? { city: cityOf(cities[0].i) } : areas.length ? { area: areas[0] } : null;
  }

  // The one place with exactly this name, such as Table Mountain, or null.
  async function called(what, near = null) {
    const spot = await resolvePlace(near ? `${what}, ${near.city}` : what).catch(() => null);
    if (!spot || (simple(spot.name ?? "") !== simple(what) && !matchesInitials(spot, what))) return null;
    const lat = Number(spot.lat), lng = Number(spot.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (near && nicetime.kmBetween(near, { lat, lng }) > 60)) return null;
    const c = cityOf(nicetime.homeCity({ lat, lng }));
    return { name: spot.name, kind: "", lat, lng, city: c.city, country: c.country, km: near && Math.round(nicetime.kmBetween(near, { lat, lng }) * 10) / 10 };
  }

  async function run(text) {
    const mine = ++asked, { what, where } = split(text), kind = matchKinds(what)[0];
    const whatSimple = single(simple(what)), subkind = SUBKIND_FOR_QUERY[simple(what)] ?? SUBKIND_FOR_QUERY[whatSimple] ?? null;
    const subLabel = subkind ? what.trim().replace(/^./, (c) => c.toUpperCase()) : null;
    list = null;
    at = -1;
    address("anywhere", text);
    if (kept.historyEnabled !== false) {
      kept.asked = [text, ...kept.asked.filter((q) => simple(q) !== simple(text))].slice(0, 6);
      keep();
    }
    const back = { name: "Places", go: () => here ? showNear(here, { zoom: true }) : showWorld() };
    globe.spots([]);
    globe.showPage(...upTo(back), bigTitle("Looking…"));
    try {
      const spot = where ? await findWhere(where) : null;
      if (mine !== asked) return;
      if (where && !spot) { globe.showPage(...upTo(back), bigTitle(`No place called ${where}`)); return; }
      if (!where && !kind) { // only a city's name, or one place's
        const only = nicetime.findCities(what)[0];
        if (only?.exact) { pickCity(only.i); return; }
      }
      if (spot?.city) {
        here = spot.city;
        globe.zoomTo(here);
        if (kind) { showKind(kind.type, here, { back, subkind, labelOverride: subLabel }); return; }
        const [found, the] = await Promise.all([askFully("find", { q: what, ...spotAt(here), limit: 20 }, 3).catch(() => ({ places: [], partial: false })), called(what, here)]);
        const same = the && found.places.find((p) => nicetime.kmBetween(p, the) < 0.4 && simple(p.name).includes(simple(what)));
        const rawPlaces = the ? [same ?? the, ...found.places.filter((p) => p !== same && !simple(p.name).startsWith(simple(what)))] : found.places;
        const merged = await mergeAcclaimedNear(rawPlaces, here, { q: what, subkind, limit: 20 });
        await weighByGoogle(merged, here, kind?.type);
        if (mine !== asked) return;
        const places = rankForViewer(merged, here);
        if (mine !== asked) return;
        if (!places.length && found.partial) { failed(`Couldn't look for “${what}” near ${nameOf(here)}`, () => run(text)); return; }
        showList({ title: places.length ? `“${what}” near ${nameOf(here)}` : `Nothing called “${what}” near ${nameOf(here)}`, places, from: here, back, mixed: true });
        return;
      }
      if (spot?.area) { await inArea(kind, what, spot.area, back, mine, subkind); return; }
      globe.setPlace(null);
      here = null;
      const the = kind ? null : await called(what);
      if (mine !== asked) return;
      if (the) the.city = await townOf(the);
      if (mine !== asked) return;
      if (the) { list = { title: "Places", places: [the], from: null, again: back.go }; open(0); return; }
      const places = await acrossTheWorld(what, { type: kind?.type ?? null, subkind });
      if (mine !== asked) return;
      if (places.length) { globe.zoomOut(); globe.turnTo(places[0]); }
      showList({ title: places.length ? `${places.length} ${places.length === 1 ? "place" : "places"} in the world` : "Nothing found", places, from: null, back, after: places.length ? [] : [note("Add a city or a country: “in Kyoto”, “in Mexico”.")] });
    } catch (error) {
      console.warn("Anywhere:", error.message);
      if (mine === asked) failed("The search didn't go through", () => run(text));
    }
  }

  // A country or a part of one: its largest cities, the best few of each.
  async function inArea(kind, what, area, back, mine, subkind = null) {
    const cities = largest(area);
    here = null;
    globe.setPlace(null);
    globe.flyTo(nicetime.around(area.cities ?? cities));
    if (!kind) { showList({ title: `Pick a city in ${area.name}`, places: [], from: null, back, after: cities.map((c) => textRow(c.city, whereLine(c), () => run(`${what} in ${c.city}`))) }); return; }
    const code = !subkind && (area.boundary || (!area.cities && area.country && !area.state && nicetime.codeOf(nicetime.largest(area)[0])));
    if (code) {
      globe.showPage(...upTo(back), bigTitle(kind.kind+" in "+area.name), note("Looking across "+area.name+"…"));
      try {
        const region=await ask("area",{type:kind.type, code});
        if (mine!==asked) return;
        if (region.places?.length) {
          const enriched = await mergeAcclaimedNear(region.places, null, { type: kind.type, limit: region.places.length });
          if (mine!==asked) return;
          showList({title:kind.kind+" in "+area.name,places:enriched,from:null,back,
            scope:"OpenStreetMap & field registers · Ranked by inherent stature. "+(region.partial ? "Showing a selection of up to 100." : "Coverage varies.")});
          return;
        }
      } catch { if (mine!==asked) return; }
    }
    // Each city's answer is shown as it comes.
    const name = `${kind.kind} in ${area.name}`, parts = cities.map((c) => ({ title: c.city, places: null, go: () => showKind(kind.type, c, { back: { name, go: () => run(`${what} in ${area.name}`) }, zoom: true, subkind }) }));
    const show = () => {
      const full = parts.filter((p) => p.places?.length), waiting = parts.filter((p) => !p.places).map((p) => p.title), scroll = globe.scroll();
      if (!full.length && !waiting.length && parts.some((p) => p.slow)) { failed(`Couldn't look for ${kind.kind.toLowerCase()} in ${area.name}`, () => run(`${what} in ${area.name}`)); return; }
      showList({
        title: full.length || waiting.length ? name : `No ${kind.kind.toLowerCase()} found around these cities`, parts: full, places: full.flatMap((p) => p.places), from: null, back,
        scope: `Around ${parts.map(p=>p.title).join(", ")}. Up to three per city. Results can cross regional borders.` + (parts.some(p=>p.slow) ? " Some sources didn’t answer." : ""),
        again: () => { mine = ++asked; show(); }, after: waiting.length ? [note(`Looking in ${waiting.join(", ")}…`)] : [],
      });
      globe.scroll(scroll);
    };
    show();
    await Promise.all(cities.map((c, k) => askTwice("kind", { ...spotAt(c), type: kind.type, limit: 3 }, async ({ places, partial }) => {
      const merged = await mergeAcclaimedNear(places, c, { type: kind.type, subkind, limit: 3 });
      parts[k].slow = !!partial;
      parts[k].places = merged.map((p) => ({ ...p, city: c.city }));
      if (mine === asked) show();
    }).catch(async (error) => {
      console.warn("Kind:", error.message);
      const fallback = await mergeAcclaimedNear([], c, { type: kind.type, subkind, limit: 3 });
      parts[k].slow = !fallback.length;
      parts[k].places ??= fallback.map((p) => ({ ...p, city: c.city }));
      if (mine === asked) show();
    })));
  }

  // ── Typing ──

  function suggest(text) {
    const mine = ++asked, { what, where } = split(text), kinds = matchKinds(what);
    if (mine !== asked) return;
    const cities = where ? [] : nicetime.findCities(text), rows = [];
    const areas = where ? [] : areasNamed(text);
    if (!parts.length) loadProvinces().then((list) => { parts = list; if (parts.length && mine === asked) suggest(text); });
    if (here && !where) {
      const near = here, known = new Map((localFront()?.found ?? []).map((p) => [p.type, p]));
      if (kinds.length) {
        const show = kinds.slice(0, 12).map((t) => ({ ...t, place: known.get(t.type) }));
        rows.push(listHeader(`Near ${nameOf(near)}`), ...show.map((t) => (t.place
          ? bigKind(t, { how, onPoint: () => {}, onOpen: (p) => { globe.leaveSearch(); globe.write(t.kind); list = frontList(front); open(list.places.indexOf(p)); } })
          : openable(el("div", "pl-kind", t.kind), () => { globe.leaveSearch(); globe.write(t.kind); showKind(t.type, near, { back: toFront() }); }))));
      }
    } else {
      rows.push(el("i", "pl-front"));
      const spot = where ? ` in ${where}` : "", some = [{ types: kinds.slice(0, 12) }];
      if (kinds.length) rows.push(listHeader(where ? `In ${where}` : "In the whole world"), kindColumns(some, (t) => globe.searchFor(`${t.kind}${spot}`)));
      // A kind and a city, both complete: the answer comes by itself.
      if (where && kinds[0]?.exact && nicetime.findCities(where)[0]?.exact) pause(700).then(() => { if (mine === asked) run(text); });
    }
    if (!kinds.length && !cities.length && !areas.length) rows.push(note("Press Enter to look for it by name."));
    // A province named after its city (Bangkok, Shanghai) comes after the city; a country, and any other region, before.
    const isCountry = (a) => !a.country || a.country === a.name, named = new Set(cities.map(({ i }) => { const c = cityOf(i); return `${simple(c.city)}|${c.country}`; }));
    const ofCity = (a) => !isCountry(a) && named.has(`${simple(a.name)}|${a.country}`);
    const group = (one, many, some) => (some.length ? [listHeader(some.length > 1 ? many : one), ...some.map((a) => textRow(a.name, isCountry(a) ? "" : a.country, () => pickArea(a)))] : []);
    const before = areas.filter((a) => !ofCity(a)), after = el("div");
    rows[kinds.length ? "push" : "unshift"](...group("Country", "Countries", before.filter(isCountry)), ...group("Region", "Regions", before.filter((a) => !isCountry(a))));
    after.append(...group("Region", "Regions", areas.filter(ofCity)));
    const title = cities.length ? `${cities.length.toLocaleString("en-US")} ${cities.length === 1 ? "city" : "cities"}` : rows.length ? "" : "No city or kind of place by that name";
    globe.showRows(title, cities, ({ i }) => { const c = cityOf(i); return textRow(c.city, whereLine(c), () => pickCity(i)); }, rows, after);
  }

  // Countries, and once their list is here also their parts, by the first letters.
  let parts = [];
  function areasNamed(text) {
    const q = simple(text);
    if (q.length < 3) return [];
    const whole = nicetime.findAreas(text).filter((a) => a.country && !a.state);
    return [...whole, ...parts.filter((r) => r.keys.some((k) => k.startsWith(q))).slice(0, 5).map((r) => ({ name: r.name, boundary:r.boundary, cities: r.cities, country: nicetime.countryByCode(r.code)?.country }))];
  }

  // A country is too large to be near to: its largest cities are offered instead.
  function pickArea(area) {
    globe.leaveSearch();
    globe.write(area.name);
    asked++;
    list = null;
    at = -1;
    here = null;
    globe.setPlace(null);
    globe.spots([], { choose: true });
    const cities = largest(area);
    globe.flyTo(nicetime.around(area.cities ?? cities));
    globe.showPage(...upTo({ name: "Somewhere else", go: askWhere }), bigTitle(`Places in ${area.name}`),
      ...cities.map((c) => textRow(c.city, whereLine(c), () => showNear(c, { zoom: true }))),
      kindColumns(FRONT, (t) => globe.searchFor(`${t.kind} in ${area.name}`)));
  }

  async function pickCity(i) {
    const mine = ++asked, city = cityOf(i);
    const landmark = await landmarkNamed(city.city, city);
    if (mine === asked) showNear(landmark ?? city, { zoom: true });
  }

  function start() {
    // A place that was chosen stays. Where someone is, or was only guessed to be, is looked up again:
    // Weather knows only the city, so that city coming back from there is still where they are.
    const mine = (h) => h.name === "you" || h.guess || ((here?.name === "you" || here?.guess) && h.city === here.city && h.country === here.country && (!h.name || h.name === h.city));
    const chosen = [globe.place(), here].find((h) => h && !mine(h));
    if (chosen) { showNear(chosen, { zoom: true, quiet: chosen !== globe.place() }); return; }
    nearMe();
  }

  // Wider searches and shared links can change the origin before the next
  // local list has arrived. A previous city's nearest result is never valid.
  function localFront() {
    if (!here || !front || nameOf(front.here) !== nameOf(here)) return null;
    const spot = spotAt(here);
    return front.key === `${spot.lat},${spot.lng}` ? front : null;
  }

  // Enter in Places: a kind near here, a city, or any other spot with a name.
  async function goNear(text) {
    const kind = matchKinds(text)[0], cities = nicetime.findCities(text), near = here ?? globe.place();
    if (near && kind?.exact) {
      const p = localFront()?.found.find((x) => x.type === kind.type);
      globe.leaveSearch();
      globe.write(text);
      if (!p) { showKind(kind.type, near, { back: toFront() }); return; }
      list = frontList(front);
      open(list.places.indexOf(p));
      return;
    }
    if (cities[0]?.exact) { pickCity(cities[0].i); return; }
    chooseLocation(text);
  }

  async function chooseLocation(text) {
    const mine = ++asked;
    globe.showPage(bigTitle(`Looking for ${text}…`));
    const spot = await findWhere(text);
    if (mine !== asked) return;
    if (spot?.city) showNear(spot.city, { zoom: true });
    else if (spot?.area) pickArea(spot.area);
    else globe.showPage(...upTo(here ? toFront() : { name: "Somewhere else", go: askWhere }), bigTitle(`No city, place or kind called ${text}`));
  }

  return {
    start() { if (!addressed() || !openAddress()) start(); },
    find(text, final) {
      if (!final) suggest(text);
      else if (split(text).where || !here) run(text);
      else goNear(text);
    },
    restart() {
      if (!here && location.hash.startsWith("#anywhere")) showWorld();
      else { start(); globe.leaveSearch(); }
    },
    // The same page again, where it was: the units have changed.
    redraw() {
      const y = globe.scroll();
      if (at >= 0) showPlace(at, { zoom: false });
      else if (list?.front && list.front === front) front.fill();
      else if (list?.from) list.again?.();
      globe.scroll(y);
    },
    kept: { saved: () => kept.saved, toggle,
      historyEnabled: () => kept.historyEnabled !== false, // on until someone turns it off
      setHistory(on) {
        if (!on) forget().catch(() => {});
        kept.historyEnabled = on;
        if (!on) { kept.recent = []; kept.asked = []; }
        keep();
      }
    }, // for the Me page
    openSaved(p) { address("place", `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`, p.type || "-", p.name, p.id || ""); },
    pickedCity: pickCity,
    pickedPlace(p) { const k = list?.places.findIndex((x) => x.lat === p.lat && x.lng === p.lng && x.name === p.name) ?? -1; open(k); },
    places: () => (list?.from ? [] : list?.places ?? []),
    showNear,
    step,
    back() {
      if (at >= 0) backToList();
      else if (list?.back) list.back.go();
      else { askWhere(); globe.zoomOut(); }
    },
    stop() { asked++; globe.spots([]); },
  };
}
