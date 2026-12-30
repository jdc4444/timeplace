// The Nearest and Anywhere modes: what is open, and what each press leads to.
// Both ask for open data only: Google's terms (3.2.3 e) don't allow its places on a map that
// isn't Google's, and neither the globe nor the 3D city is one.
import { KINDS } from "./kinds.js";
import { lookups } from "./lookups.js";
import { resolvePlace, searchAnywhere } from "./places-client.js";
import { shorten, wikiFor } from "./wiki.js";
import * as nicetime from "./nicetime.js";
import { choices } from "./nicetime-view.js";
import { listHeader, note, openable, streetLink, textRow } from "./panel.js";
import { kindButtons, kindGroups, kindRow, placePage, placeRow } from "./places-view.js";

// Travellers first; the catalog itself starts with car dealers.
const FIRST = ["Culture", "Food and Drink", "Entertainment and Recreation", "Natural Features", "Places of Worship", "Lodging", "Shopping", "Health and Wellness", "Transportation"];
const rank = (g) => { const k = FIRST.indexOf(g); return k < 0 ? FIRST.length : k; };
const GROUPS = [...KINDS].sort((a, b) => rank(a.group) - rank(b.group));
const SHORT = { "Food and Drink": "Food", "Entertainment and Recreation": "Going out", "Natural Features": "Nature", "Places of Worship": "Worship", "Health and Wellness": "Wellness", Transportation: "Transport" };
const TYPES = GROUPS.flatMap((g) => g.types.map((t) => ({ ...t, group: g.group })));
const kindOf = new Map(TYPES.map((t) => [t.type, t.kind]));

export const examples = ["opera house in Paris", "art museum in Kyoto", "botanical garden in Singapore", "coffee shop in Rome", "library in New York", "castle in Scotland"];

// "opera house in Paris", as opposed to the name of an event.
export const asksForPlaces = (text) => /\S\s+(in|near|around)\s+\S/i.test(text);

// ── Words to kinds ──

const ALSO = { coffee: "coffee shop", opera: "opera house", cinema: "movie theater", theatre: "performing arts theater", theater: "performing arts theater", metro: "subway station", subway: "subway station", train: "train station", bookshop: "book store", bookstore: "book store", chemist: "pharmacy", petrol: "gas station", temple: "buddhist temple", bath: "public bath", onsen: "public bath", food: "restaurant", drink: "bar", pool: "swimming pool", gallery: "art gallery" };
const simple = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const single = (s) => s.replace(/ies$/, "y").replace(/(ch|sh|s|x|z)es$/, "$1").replace(/([^s])s$/, "$1");
const NAMED = TYPES.map((t) => ({ ...t, name: simple(t.kind) }));

export function matchKinds(text) {
  const q = single(simple(text));
  if (q.length < 2) return [];
  const want = ALSO[q] ?? q;
  const score = ({ name }) => (name === want || single(name) === want ? 4 : name.startsWith(want) ? 3 : ` ${name}`.includes(` ${want}`) ? 2 : 0);
  return NAMED.map((t) => ({ t, s: score(t) })).filter((x) => x.s).sort((a, b) => b.s - a.s || a.t.name.length - b.t.name.length).map((x) => ({ ...x.t, exact: x.s === 4 }));
}

// "museums in Rome" → what and where.
function split(text) {
  const m = /^(.*\S)\s+(?:in|near|around)\s+(\S.*)$/i.exec(text.trim());
  return m ? { what: m[1].replace(/^(?:the\s+)?(?:best|nearest|nicest)\s+/i, ""), where: m[2] } : { what: text.trim(), where: "" };
}

// Tuscany, Bali, Scotland: the parts of countries, each with its largest cities.
let provinces = null;
const loadProvinces = () => (provinces ??= fetch("./data/provinces.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((list) => list.map(([name, code, cities, ascii]) => ({ name, code, cities, keys: [simple(name), ...(ascii ? [simple(ascii)] : []), ...(name.includes("-") ? name.split("-").map(simple).filter((k) => k.length > 4) : [])] })))
  .catch((error) => { console.warn("Regions:", error.message); provinces = null; return []; }));

// ── The lookups ──

async function ask(path, params) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== false).map(([k, v]) => [k, v === true ? "1" : String(v)]));
  const resp = await fetch(`${lookups}/api/open/${path}?${q}`, { signal: AbortSignal.timeout(45000) });
  if (!resp.ok) throw new Error(`${path} didn't answer (${resp.status})`);
  return resp.json();
}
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
  const second = await ask(path, params).catch(() => null);
  if (!still()) return;
  if (second && !emptyYet(second)) show(second);
  else if (emptyYet(first)) throw new Error(`${path}: its sources are slow`);
}
// For a list that is only shown once: a thin answer is worth the wait when it has too little in it.
async function askFully(path, params, enough) {
  const first = await ask(path, params);
  if (!first.partial || first.places.length >= enough) return first;
  await pause(4000);
  const second = await ask(path, params).catch(() => first);
  return second.places.length >= first.places.length ? second : first;
}
const spotAt = ({ lat, lng }) => ({ lat: Number(lat).toFixed(4), lng: Number(lng).toFixed(4) });

const SOURCES = [
  [/^wiki:(\d+)$/, "Wikipedia", (id) => `https://en.wikipedia.org/?curid=${id}`],
  [/^gwiki:(.+)$/, "Wikipedia", (title) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`],
  [/^ao:(.+)$/, "Atlas Obscura", (id) => (/^\d+$/.test(id) ? `https://www.atlasobscura.com/places/${id}` : null)],
];
// The world's best of a kind, from the service that knows whole countries rather than streets.
async function acrossTheWorld(text) {
  const { results = [], anchor } = await searchAnywhere(text, { openOnly: true });
  const same = (a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }) === 0;
  return results.filter((x) => x?.name && Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lng)) && !(anchor && same(x.name, anchor.name))).map((x) => {
    const lat = Number(x.lat), lng = Number(x.lng), home = nicetime.city(nicetime.cityFor({ lat, lng }));
    const [, label, href] = SOURCES.find(([form]) => form.test(String(x.id || ""))) ?? [];
    const kind = String(x.type || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
    return { id: String(x.id || ""), name: x.name, type: x.type || "", kind, lat, lng, km: null, city: [home.city, home.country].join(", "), summary: x.summary || "",
      credit: label ? { label, href: href(SOURCES.find(([form]) => form.test(String(x.id)))[0].exec(String(x.id))[1]) } : null };
  });
}

// ── What this browser remembers ──

const KEEP = "small-world.places";
function recall() {
  const fresh = { recent: [], asked: [], saved: [] };
  try { return { ...fresh, ...JSON.parse(localStorage.getItem(KEEP)) }; } catch { return fresh; }
}

export function createPlacesMode(globe) {
  const kept = recall();
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch { /* private browsing */ } };
  const details = new Map();   // place id → what its own lookup found
  const around = new Map();    // "lat,lng" → the best of every kind there
  let mode = "nearest";
  let here = null;             // Nearest: where from
  let group = null;            // Nearest: the one group shown, null for all of them
  let list = null;             // the list that is open: { title, places, from, back, again }
  let at = -1;                 // the open place in it
  let asked = 0;               // only the latest question is answered

  const nameOf = (h) => h.name || h.city;
  const largest = (area) => (area.cities ?? nicetime.largest(area)).map(cityOf);
  const cityOf = (i) => { const p = nicetime.city(i); return { city: p.city, country: p.country, state: p.state, lat: p.lat, lng: p.lng }; };
  const whereLine = (h) => [h.name && h.name !== h.city ? h.city : null, h.state, h.country].filter(Boolean).join(", ");

  function remember(h) {
    const mini = { name: h.name, city: h.city, country: h.country, state: h.state, lat: h.lat, lng: h.lng };
    kept.recent = [mini, ...kept.recent.filter((r) => nameOf(r) !== nameOf(h) || r.country !== h.country)].slice(0, 8);
    keep();
  }
  function failed(what, again) {
    globe.showPage(listHeader(what), note("The place lookup didn't answer. It may be busy."), textRow("Try again", "", again));
  }

  // What is listed also stands in the 3D city.
  const pins = (places, but) => places.filter((p) => p !== but && nicetime.kmBetween(p, but ?? here) < 8).slice(0, 20)
    .map((p) => ({ id: p.id, kind: "place", name: p.name, subtitle: p.kind, city: p.city ?? here?.city, country: here?.country, lat: p.lat, lng: p.lng, coordPrecision: "building" }));
  const inThe3dCity = (h, places) => streetLink("City", () => globe.openStreets({ ...h, name: nameOf(h), coordPrecision: "city", nearby: pins(places, h) }));

  // ── Nearest: the best place of every kind around one point ──

  function askWhere() {
    here = null;
    list = null;
    at = -1;
    asked++;
    globe.setPlace(null);
    const rows = kept.recent.map((r) => textRow(nameOf(r), whereLine(r), () => showNear(r, { zoom: true })));
    globe.showPage(listHeader("Nearest to where?"), note("Pick a city on the globe, search for one, or use"), textRow("Where I am", "", nearMe),
      ...(rows.length ? [listHeader("Lately"), ...rows] : []), ...savedRows());
    globe.spots([]);
  }

  function nearMe() {
    const mine = ++asked;
    const no = () => { if (mine === asked) globe.showPage(listHeader("Your location isn't available"), note("Pick a city on the globe, or search for one.")); };
    if (!navigator.geolocation) { no(); return; }
    globe.showPage(listHeader("Finding where you are…"));
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (mine !== asked) return;
      const spot = { lat: coords.latitude, lng: coords.longitude };
      showNear({ ...cityOf(nicetime.cityFor(spot)), ...spot, name: "you" }, { zoom: true, quiet: true });
    }, no, { timeout: 10000 });
  }

  async function showNear(h, { zoom = false, quiet = false } = {}) {
    const mine = ++asked;
    globe.leaveSearch();
    here = h;
    list = null;
    at = -1;
    globe.setPlace(h);
    globe.spots([]);
    if (zoom) globe.zoomTo(h);
    if (!quiet) remember(h); // where someone stands isn't written down
    const spot = spotAt(h), key = `${spot.lat},${spot.lng}`;
    const again = () => showNear(h, { quiet: true });
    if (around.has(key)) { drawNear(around.get(key), again); return; }
    globe.showPage(...nearHead(), note(`Looking around ${nameOf(h)}…`));
    let found, slow;
    try {
      ({ places: found, partial: slow } = await ask("near", spot));
      if (mine !== asked) return;
      drawNear(found, again, true);
    } catch (error) {
      console.warn("Nearest:", error.message);
      if (mine === asked) failed(`Couldn't look around ${nameOf(h)}`, again);
      return;
    }
    // Zoos, airports and castles are seldom around the corner, so those come a moment later.
    try {
      let wide = await ask("near", { ...spot, wide: true });
      if (wide.partial) { await pause(8000); wide = await ask("near", { ...spot, wide: true }).catch(() => wide); }
      if (wide.places.length > found.length) found = wide.places;
      slow = wide.partial;
      if (!slow) around.set(key, found);
    } catch (error) { console.warn("Nearest, further out:", error.message); }
    if (mine !== asked) return;
    if (slow && !found.length) { failed(`Couldn't look around ${nameOf(h)}`, again); return; }
    const scroll = globe.scroll();
    drawNear(found, again);
    globe.scroll(scroll);
  }

  function nearHead() {
    const change = openable(document.createElement("div"), askWhere);
    change.className = "fi-link nt-up";
    change.textContent = "Somewhere else";
    const title = textRow(`Nearest to ${nameOf(here)}`, whereLine(here), askWhere);
    title.className = "pl-title";
    return [change, title];
  }

  function drawNear(found, again, looking = false) {
    const by = GROUPS.map((g) => ({ group: g.group, places: found.filter((p) => p.group === g.group).sort((a, b) => a.kind.localeCompare(b.kind)) })).filter((g) => g.places.length);
    if (!by.some((g) => g.group === group)) group = null;
    const shown = by.filter((g) => !group || g.group === group), places = shown.flatMap((g) => g.places);
    list = { title: `Nearest to ${nameOf(here)}`, places, from: here, again: () => drawNear(found, again) };
    at = -1;
    globe.setPlace(here);
    const pick = choices("Kinds", [[null, "All"], ...by.map((g) => [g.group, SHORT[g.group] ?? g.group])], (g) => g === group, (g) => { group = g; drawNear(found, again, looking); });
    globe.showPage(...nearHead(), ...(places.length ? [inThe3dCity(here, places), pick] : looking ? [] : [note(`Nothing found around ${nameOf(here)}.`)]),
      ...shown.flatMap((g) => [listHeader(g.group), ...g.places.map((p) => kindRow(p, () => showPlace(places.indexOf(p))))]),
      ...(looking ? [note("Looking further out for the rest…")] : []));
  }

  // ── One kind around one place ──

  async function showKind(type, h, { back = null, zoom = false, limit = 20 } = {}) {
    const mine = ++asked, kind = kindOf.get(type) ?? type, again = () => showKind(type, h, { back, limit });
    globe.setPlace(h);
    globe.spots([]);
    if (zoom) globe.zoomTo(h);
    remember(h);
    globe.showPage(...upTo(back), listHeader(`${kind} near ${nameOf(h)}`), note("Looking…"));
    try {
      const still = () => mine === asked;
      await askTwice("kind", { ...spotAt(h), type, limit }, ({ places }) => {
        if (still()) showList({ title: places.length ? `${kind} near ${nameOf(h)}` : `No ${kind.toLowerCase()} found near ${nameOf(h)}`, places, from: h, back });
      }, still);
    } catch (error) {
      console.warn("Kind:", error.message);
      if (mine === asked) failed(`Couldn't look for ${kind.toLowerCase()} near ${nameOf(h)}`, again);
    }
  }

  const upTo = (back) => (back ? [openable(Object.assign(document.createElement("div"), { className: "fi-link nt-up", textContent: back.name }), back.go)] : []);

  function showList(next) {
    list = { ...next, again: next.again ?? (() => showList(next)) };
    at = -1;
    globe.setPlace(next.from);
    globe.spots(next.from ? [] : next.places);
    const rows = next.parts
      ? next.parts.flatMap((part) => [openable(listHeader(part.title), part.go), ...part.places.map((p) => placeRow(p, () => showPlace(next.places.indexOf(p)), { kind: false }))])
      : next.places.map((p, k) => placeRow(p, () => showPlace(k), { kind: next.mixed }));
    globe.showPage(...upTo(next.back), listHeader(next.title), ...(next.from && next.places.length ? [inThe3dCity(next.from, next.places)] : []), ...rows, ...(next.after ?? []));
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
    return [listHeader("Saved"), ...kept.saved.map((p, k) => placeRow(p, () => { list = { title: "Saved", places: kept.saved, from: null, again: start }; showPlace(k); }))];
  }

  function showPlace(k, { zoom = true } = {}) {
    const mine = ++asked, p = list.places[k], same = document.createElement("div");
    at = k;
    globe.setPlace({ name: p.name, city: here?.city ?? list.from?.city ?? nicetime.city(nicetime.cityFor(p)).city, country: (here ?? list.from)?.country ?? nicetime.city(nicetime.cityFor(p)).country, lat: p.lat, lng: p.lng });
    let weather = "";
    const draw = (loading = false) => {
      if (mine !== asked) return;
      const scroll = globe.scroll();
      globe.showPage(placePage(p, {
        up: { name: list.title, go: list.again }, from: list.from && (list.from.name === "you" ? "you" : list.from.name ?? `the middle of ${list.from.city}`), more: details.get(keyOf(p)), loading, weather,
        at: k, of: list.places.length, onStep: step, onClose: list.again, saved: isSaved(p), onSave: () => toggle(p),
        onStreet: () => globe.openStreets({ ...globe.place(), venue: p.name, coordPrecision: "building", source: p.credit?.href, nearby: pins(list.places, p) }),
      }), same);
      globe.scroll(scroll);
    };
    draw(!details.has(keyOf(p)));
    globe.scroll(0);
    if (zoom) globe.zoomTo(p);
    globe.weatherAt(p).then((text) => { weather = text; draw(!details.has(keyOf(p))); }).catch(() => {});
    if (!details.has(keyOf(p))) {
      let wiki = null;
      const show = (d) => { // what our lookup knows, and what Wikipedia adds to it
        const kept = { ...details.get(keyOf(p)), ...d };
        details.set(keyOf(p), { ...kept, summary: shorten(kept.summary || wiki?.summary || ""), wikipedia: kept.wikipedia || wiki?.wikipedia, photos: wiki?.photos?.length ? wiki.photos : kept.photos });
        draw(!wiki);
      };
      askTwice("place", { id: p.id, name: p.name, ...spotAt(p) }, (d) => {
        show(d);
        if (wiki) return;
        wikiFor({ ...p, ...d, lat: p.lat, lng: p.lng }).catch((error) => { console.warn("Photos:", error.message); return {}; }).then((w) => { wiki = w; show({}); });
      }).catch((error) => { console.warn("Place:", error.message); wiki ??= {}; show({}); });
    }
    // More of the same, when the list itself is one of each kind.
    if (list.from && p.type && new Set(list.places.map((x) => x.type)).size > 1) {
      const from = list.from, again = list.again;
      ask("kind", { ...spotAt(from), type: p.type, limit: 6 }).then(({ places }) => {
        const others = places.filter((x) => keyOf(x) !== keyOf(p) && x.name !== p.name).slice(0, 5);
        if (mine !== asked || !others.length) return;
        const back = { name: `Nearest to ${nameOf(from)}`, go: again };
        const all = textRow(`More like this: ${p.kind.toLowerCase()}`, "", () => showKind(p.type, from, { back }));
        same.replaceChildren(listHeader("Another choice"), ...others.map((x, n) => placeRow(x, () => { list = { title: `${p.kind} near ${nameOf(from)}`, places: others, from, again: () => showKind(p.type, from, { back }) }; showPlace(n); }, { kind: false })), all);
      }).catch(() => {});
    }
  }

  function step(by) {
    if (at < 0 || list.places.length < 2) return;
    showPlace((at + by + list.places.length) % list.places.length);
  }

  // ── Anywhere: a kind of place, in a city, a country or the world ──

  function showKinds() {
    list = null;
    at = -1;
    asked++;
    const p = globe.place();
    here = p && (p.name ? { ...p, name: undefined } : p);
    globe.setPlace(here);
    globe.spots([]);
    const pick = (t) => { if (here) showKind(t.type, here, { back: { name: `Anywhere in ${nameOf(here)}`, go: showKinds } }); else run(t.kind); };
    const again = kept.asked.map((q) => textRow(q, "", () => globe.searchFor(q)));
    globe.showPage(listHeader(here ? `Anywhere in ${nameOf(here)}` : "Anywhere in the world"),
      note(here ? "Pick a kind of place, or type one with a city or a country." : "Type a kind of place, and where: “museum in Lisbon”, “castle in Scotland”."),
      ...(again.length ? [listHeader("Lately"), ...again] : []), ...savedRows(),
      kindGroups(GROUPS, pick, 1));
  }

  // Where the words after "in" are: a city, a country or a part of one, or any other spot on the map.
  async function findWhere(text) {
    const q = simple(text), cities = nicetime.findCities(text), exact = cities[0]?.exact ? cities[0].i : null, areas = nicetime.findAreas(text);
    const area = areas.find((a) => simple(a.name) === q);
    if (area && !area.state) return { area };
    const part = (await loadProvinces()).find((r) => r.keys.includes(q));
    // New York is the city, Tuscany the region, and Québec too, since Montréal is its largest city
    if (part && part.cities[0] !== exact) return { area: { name: part.name, cities: part.cities } };
    if (exact != null) return { city: cityOf(exact) };
    const spot = await resolvePlace(text).catch(() => null);
    if (spot && Number.isFinite(Number(spot.lat)) && simple(spot.name ?? "").includes(q)) {
      const lat = Number(spot.lat), lng = Number(spot.lng);
      return { city: { ...cityOf(nicetime.cityFor({ lat, lng })), lat, lng, name: text.replace(/^./, (c) => c.toUpperCase()) } };
    }
    return cities.length ? { city: cityOf(cities[0].i) } : areas.length ? { area: areas[0] } : null;
  }

  // The one place with exactly this name, such as Table Mountain, or null.
  async function called(what, near = null) {
    const spot = await resolvePlace(near ? `${what}, ${near.city}` : what).catch(() => null);
    if (!spot || simple(spot.name ?? "") !== simple(what)) return null;
    const lat = Number(spot.lat), lng = Number(spot.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (near && nicetime.kmBetween(near, { lat, lng }) > 60)) return null;
    const c = cityOf(nicetime.cityFor({ lat, lng }));
    return { name: spot.name, kind: "", lat, lng, city: c.city, country: c.country, km: near && Math.round(nicetime.kmBetween(near, { lat, lng }) * 10) / 10 };
  }

  async function run(text) {
    const mine = ++asked, { what, where } = split(text), kind = matchKinds(what)[0];
    list = null;
    at = -1;
    kept.asked = [text, ...kept.asked.filter((q) => simple(q) !== simple(text))].slice(0, 6);
    keep();
    const back = { name: "Anywhere", go: () => { globe.leaveSearch(); showKinds(); } };
    globe.showPage(...upTo(back), listHeader("Looking…"));
    try {
      const spot = where ? await findWhere(where) : null;
      if (mine !== asked) return;
      if (where && !spot) { globe.showPage(...upTo(back), listHeader(`No place called ${where}`)); return; }
      if (!where && !kind) { // only a city's name, or one place's
        const only = nicetime.findCities(what)[0];
        if (only?.exact) { globe.setPlace(cityOf(only.i)); globe.zoomTo(cityOf(only.i)); showKinds(); return; }
      }
      if (spot?.city) {
        here = spot.city;
        globe.zoomTo(here);
        if (kind) { showKind(kind.type, here, { back }); return; }
        const [found, the] = await Promise.all([askFully("find", { q: what, ...spotAt(here), limit: 20 }, 3), called(what, here)]);
        const same = the && found.places.find((p) => nicetime.kmBetween(p, the) < 0.4 && simple(p.name).includes(simple(what)));
        const places = the ? [same ?? the, ...found.places.filter((p) => p !== same && !simple(p.name).startsWith(simple(what)))] : found.places;
        if (mine !== asked) return;
        if (!places.length && found.partial) { failed(`Couldn't look for “${what}” near ${nameOf(here)}`, () => run(text)); return; }
        showList({ title: places.length ? `“${what}” near ${nameOf(here)}` : `Nothing called “${what}” near ${nameOf(here)}`, places, from: here, back, mixed: true });
        return;
      }
      if (spot?.area) { await inArea(kind, what, spot.area, back, mine); return; }
      globe.setPlace(null);
      here = null;
      const the = kind ? null : await called(what);
      if (mine !== asked) return;
      if (the) { list = { title: "Anywhere", places: [the], from: null, again: back.go }; showPlace(0); return; }
      const places = await acrossTheWorld(what);
      if (mine !== asked) return;
      if (places.length) { globe.zoomOut(); globe.turnTo(places[0]); }
      showList({ title: places.length ? `${places.length} ${places.length === 1 ? "place" : "places"} in the world` : "Nothing found", places, from: null, back, after: places.length ? [] : [note("Add a city or a country: “in Kyoto”, “in Mexico”.")] });
    } catch (error) {
      console.warn("Anywhere:", error.message);
      if (mine === asked) failed("The search didn't go through", () => run(text));
    }
  }

  // A country or a part of one: its largest cities, the best few of each.
  async function inArea(kind, what, area, back, mine) {
    const cities = largest(area);
    here = null;
    globe.setPlace(null);
    globe.flyTo(nicetime.around(area.cities ?? cities));
    if (!kind) { showList({ title: `Pick a city in ${area.name}`, places: [], from: null, back, after: cities.map((c) => textRow(c.city, whereLine(c), () => run(`${what} in ${c.city}`))) }); return; }
    // Each city's answer is shown as it comes.
    const name = `${kind.kind} in ${area.name}`, parts = cities.map((c) => ({ title: c.city, places: null, go: () => showKind(kind.type, c, { back: { name, go: () => run(`${what} in ${area.name}`) }, zoom: true }) }));
    const show = () => {
      const full = parts.filter((p) => p.places?.length), waiting = parts.filter((p) => !p.places).map((p) => p.title), scroll = globe.scroll();
      if (!full.length && !waiting.length && parts.some((p) => p.slow)) { failed(`Couldn't look for ${kind.kind.toLowerCase()} in ${area.name}`, () => run(`${what} in ${area.name}`)); return; }
      showList({
        title: full.length || waiting.length ? name : `No ${kind.kind.toLowerCase()} found in ${area.name}`, parts: full, places: full.flatMap((p) => p.places), from: null, back,
        again: () => { mine = ++asked; show(); }, after: waiting.length ? [note(`Looking in ${waiting.join(", ")}…`)] : [],
      });
      globe.scroll(scroll);
    };
    show();
    await Promise.all(cities.map((c, k) => askTwice("kind", { ...spotAt(c), type: kind.type, limit: 3 }, ({ places }) => {
      parts[k].places = places.map((p) => ({ ...p, city: c.city }));
      if (mine === asked) show();
    }).catch((error) => { console.warn("Kind:", error.message); parts[k].slow = true; parts[k].places ??= []; if (mine === asked) show(); })));
  }

  // ── Typing ──

  function suggest(text) {
    const mine = ++asked, { what, where } = split(text), kinds = matchKinds(what);
    if (mine !== asked) return;
    const cities = where ? [] : nicetime.findCities(text), rows = [];
    const areas = where ? [] : areasNamed(text);
    if (!parts.length) loadProvinces().then((list) => { parts = list; if (parts.length && mine === asked) suggest(text); });
    if (mode === "nearest") {
      if (here && kinds.length && !where) rows.push(listHeader(`Near ${nameOf(here)}`), kindButtons(kinds.slice(0, 12), (t) => { globe.leaveSearch(); showKind(t.type, here, { back: { name: `Nearest to ${nameOf(here)}`, go: () => showNear(here) } }); }));
    } else {
      const spot = where ? ` in ${where}` : "";
      if (kinds.length) rows.push(listHeader(where ? `In ${where}` : "In the world"), kindButtons(kinds.slice(0, 12), (t) => globe.searchFor(`${t.kind}${spot}`)));
      if (!where && kinds.length && globe.place()) rows.push(listHeader(`In ${globe.place().city}`), kindButtons(kinds.slice(0, 12), (t) => globe.searchFor(`${t.kind} in ${globe.place().city}`)));
      if (!kinds.length && !cities.length) rows.push(note("Press Enter to look for it by name."));
    }
    if (areas.length) rows.unshift(listHeader(areas.length > 1 ? "Countries and regions" : "Country or region"), ...areas.map((a) => textRow(a.name, a.country && a.country !== a.name ? a.country : "", () => pickArea(a))));
    const title = cities.length ? `${cities.length.toLocaleString("en-US")} ${cities.length === 1 ? "city" : "cities"}` : rows.length ? "" : "No city or kind of place by that name";
    globe.showRows(title, cities, ({ i }) => { const c = cityOf(i); return textRow(c.city, whereLine(c), () => pickCity(i)); }, rows);
  }

  // Countries, and once their list is here also their parts, by the first letters.
  let parts = [];
  function areasNamed(text) {
    const q = simple(text);
    if (q.length < 3) return [];
    const whole = nicetime.findAreas(text).filter((a) => a.country && !a.state);
    return [...whole, ...parts.filter((r) => r.keys.some((k) => k.startsWith(q))).slice(0, 5).map((r) => ({ name: r.name, cities: r.cities, country: nicetime.countryByCode(r.code)?.country }))];
  }

  // A country is too large to be near to: its largest cities are offered instead.
  function pickArea(area) {
    globe.leaveSearch();
    asked++;
    list = null;
    at = -1;
    here = null;
    globe.setPlace(null);
    globe.spots([]);
    const cities = largest(area), nearest = mode === "nearest";
    globe.flyTo(nicetime.around(area.cities ?? cities));
    globe.showPage(...upTo({ name: nearest ? "Somewhere else" : "Anywhere", go: nearest ? askWhere : showKinds }), listHeader(nearest ? `Nearest to where in ${area.name}?` : `Anywhere in ${area.name}`),
      ...cities.map((c) => textRow(c.city, whereLine(c), () => (nearest ? showNear(c, { zoom: true }) : (globe.setPlace(c), globe.zoomTo(c), showKinds())))),
      ...(nearest ? [] : [kindGroups(GROUPS, (t) => run(`${t.kind} in ${area.name}`), 1)]));
  }

  function pickCity(i) {
    const c = cityOf(i);
    if (mode === "nearest") { showNear(c, { zoom: true }); return; }
    globe.leaveSearch();
    globe.setPlace(c);
    globe.zoomTo(c);
    showKinds();
  }

  function start() {
    const p = globe.place();
    if (mode === "anywhere") showKinds();
    else if (p) showNear(p, { zoom: true });
    else askWhere();
  }

  return {
    start(next) { mode = next; list = null; at = -1; start(); },
    find(text, final) {
      const { where } = split(text);
      if (final && mode === "nearest" && where) { globe.openAnywhere(text); return; }
      if (final && mode === "nearest" && here && matchKinds(text)[0]?.exact) { const t = matchKinds(text)[0]; globe.leaveSearch(); showKind(t.type, here, { back: { name: `Nearest to ${nameOf(here)}`, go: () => showNear(here) } }); return; }
      if (final && mode === "anywhere") run(text);
      else suggest(text);
    },
    restart: start,
    pickedCity: pickCity,
    pickedPlace(p) { const k = list?.places.findIndex((x) => x.lat === p.lat && x.lng === p.lng && x.name === p.name) ?? -1; if (k >= 0) showPlace(k); },
    places: () => (list?.from ? [] : list?.places ?? []),
    showNear,
    step,
    back() {
      if (at >= 0) list.again();
      else if (list?.back) list.back.go();
      else if (mode === "nearest" && here) { askWhere(); globe.zoomOut(); }
      else if (mode === "anywhere" && here) { globe.setPlace(null); globe.zoomOut(); showKinds(); }
    },
    stop() { asked++; globe.spots([]); },
  };
}
