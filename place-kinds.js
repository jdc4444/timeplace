// The kinds of place Plan knows, the words for them, and how good each city is for one.
// Plan combines the same source-weighted venues as Places with its existing city coverage.
import { city, kmBetween } from "./nicetime.js?v=2027.93";
import { placeTypes, placeTypeNames } from "./plan-place-types.js";
import { rankPlaceWorth, personalPlaceMultiplier } from "./place-rank.js?v=2028.03";
import { reach } from "./lookups.js?v=2027.70";
import { weighByGoogle } from "./city-ratings.js?v=2028.37";

// [id, its name, one of them, the words that mean it, what else]. `search` is what Places is asked.
// `inside`: rain matters less. `snow`: cold is good weather. `count`: the best known ones have no names worth showing.
const K = (id, name, one, words, more = {}) => ({ id, name, one, many: more.many ?? `${one}s`, words: new RegExp(`\\b(?:${words})\\b`, "g"), search: one, ...more });
export const KINDS = [
  K("artmuseum", "Art museums", "art museum", "art\\s+(?:museums?|galler(?:y|ies))|galler(?:y|ies)", { inside: true }),
  K("museum", "Museums", "museum", "museums?", { inside: true }),
  K("golf", "Golf", "golf course", "golf(?:ing)?(?:\\s+(?:courses?|clubs?|resorts?))?"),
  K("ski", "Skiing", "ski resort", "ski(?:ing)?(?:\\s+(?:resorts?|areas?|slopes?))?|snowboard(?:ing)?", { snow: true }),
  K("surf", "Surfing", "surf spot", "surf(?:ing)?(?:\\s+(?:spots?|beach(?:es)?|breaks?))?"),
  K("dive", "Diving", "dive site", "(?:scuba\\s+)?div(?:ing|e)(?:\\s+(?:sites?|spots?))?|scuba|snorkel(?:l?ing)?", { count: true }),
  K("skate", "Skateparks", "skatepark", "skate\\s?(?:parks?|boarding)|skating", { search: "skateboard park", count: true }),
  K("beach", "Beaches", "beach", "beach(?:es)?", { many: "beaches", warm: true }),
  K("castle", "Castles", "castle", "castles?"),
  K("palace", "Palaces", "palace", "palaces?"),
  K("temple", "Temples", "temple", "(?:buddhist\\s+|hindu\\s+|ancient\\s+)?temples?|shrines?", { search: "buddhist temple" }),
  K("mosque", "Mosques", "mosque", "mosques?"),
  K("church", "Churches", "church", "church(?:es)?|cathedrals?", { many: "churches" }),
  K("ruins", "Ruins", "ancient site", "(?:ancient\\s+|roman\\s+|greek\\s+|maya\\s+|mayan\\s+)?ruins|archa?eolog(?:y|ical)(?:\\s+sites?)?|ancient\\s+sites?", { search: "historical place" }),
  K("tower", "Towers", "tower", "skyscrapers?|towers|skylines?", { search: "observation deck" }),
  K("opera", "Opera houses", "opera house", "opera\\s+houses?", { inside: true }),
  K("concert", "Concert halls", "concert hall", "concert\\s+halls?", { inside: true }),
  K("park", "National parks", "national park", "national\\s+parks?"),
  K("mountain", "Mountains", "mountain", "mountains?|hik(?:es?|ing)|trekking|climbing", { search: "mountain peak" }),
  K("volcano", "Volcanoes", "volcano", "volcano(?:e?s)?", { many: "volcanoes", search: "mountain peak" }),
  K("lake", "Lakes", "lake", "lakes"),
  K("waterfall", "Waterfalls", "waterfall", "waterfalls?", { search: "scenic spot" }),
  K("forest", "Forests", "forest", "forests?|rainforests?|jungles?", { search: "woods" }),
  K("desert", "Deserts", "desert", "deserts?", { search: "scenic spot" }),
  K("glacier", "Glaciers", "glacier", "glaciers?", { search: "scenic spot" }),
  K("hotspring", "Hot springs", "hot spring or bath", "hot\\s+springs?|onsens?|thermal\\s+baths?|geysers?", { many: "hot springs and baths", search: "public bath" }),
  K("garden", "Botanical gardens", "botanical garden", "(?:botanic(?:al)?\\s+)gardens?"),
  K("zoo", "Zoos", "zoo", "zoos?"),
  K("aquarium", "Aquariums", "aquarium", "aquariums?", { inside: true }),
  K("themepark", "Theme parks", "theme park", "(?:theme|amusement)\\s+parks?|roller\\s?coasters?", { search: "amusement park" }),
  K("winery", "Wineries", "winery", "winer(?:y|ies)|vineyards?|wine\\s+(?:tasting|regions?|country)", { many: "wineries" }),
  K("food", "Food places", "food place", "food(?:\\s+and\\s+drink)?(?!\\s+(?:festivals?|events?|expos?|shows?|fairs?))|restaurants?|dining|places\\s+to\\s+eat", { search: "restaurant" }),
  K("market", "Markets", "market", "(?<!\\b(?:christmas|xmas|holiday|advent)\\s)markets?", { count: true }),
  K("mall", "Shopping", "shopping mall", "shopping(?:\\s+malls?)?|malls?", { inside: true, count: true }),
  K("atlas", "Atlas Obscura", "Atlas Obscura place", "atlas\\s+obscura|hidden\\s+gems?", { search: null }),
  K("architecture", "Architecture", "architectural landmark", "modern\\s+architecture|architecture\\s+landmarks?", { search: "cultural landmark" }),
  K("cinema", "Cinemas", "movie theater", "cinemas?|movie\\s+theat(?:er|re)s?", { inside: true }),
  K("books", "Books and libraries", "bookstore", "bookstores?|bookshops?|librar(?:y|ies)", { inside: true }),
  K("sportsite", "Sports venues", "sports venue", "stadiums?|sports\\s+venues?"),
  K("heritage", "Historic places", "historical landmark", "historic(?:al)?\\s+(?:sites?|landmarks?|places?)"),
  K("nightclub", "Nightlife", "nightclub", "night\\s?(?:life|clubs?)|clubbing", { inside: true, count: true, search: "night club" }),
];
const byId = new Map(KINDS.map((k) => [k.id, k]));
const escape = text => text.replace(/[.*+?^$${}()|[\]\\]/g, "\\$&");
const extra = placeTypes.filter(({type, kind}) => !byId.has(type) && !KINDS.some(k => k.one === kind.toLowerCase())).map(({ type, kind }) => {
  const one = kind.toLowerCase(), plural = /[^aeiou]y$/.test(one) ? one.slice(0, -1) + "ies" : /(?:s|ch|sh|x|z)$/.test(one) ? one + "es" : one + "s";
  return K(type, kind, one, [one, plural].map(escape).join("|"), { many: plural });
});
for (const k of extra) byId.set(k.id, k);
export const kindOf = (id) => byId.get(id);

// Takes the kinds out of a question: what was asked for, and what is left of the words. `isCity` keeps Miami Beach whole.
export function takeKinds(text, isCity = () => false) {
  const kinds = [];
  // Longer exact types such as "coffee shop" get first claim on their own words.
  const exact = extra.filter(k => k.words.test(text)).sort((a, b) => b.one.length - a.one.length);
  for (const k of exact) k.words.lastIndex = 0;
  for (const k of [...exact, ...KINDS]) {
    const rest = text.replace(k.words, (word, ...more) => {
      const at = more.find(Number.isInteger), before = text.slice(0, at).match(/(?:[^\s,]+\s+){0,2}$/)[0].trim().split(/\s+/).filter(Boolean), after = text.slice(at + word.length).match(/^\s+([a-z'-]+)/)?.[1];
      const names = [...before.map((_, n) => [...before.slice(n), word].join(" ")), ...(after ? [`${word} ${after}`] : [])];
      return names.some((name, n) => isCity(name, IN.test(text.slice(0, at).replace(/\s+$/, "")) || IN.test(before[n - 1] ?? ""))) ? word : " ";
    });
    if (rest !== text) { kinds.push(k.id); text = rest; }
  }
  return { kinds, rest: text };
}
const IN = /(?:^|\s)(?:in|at|to)$/;

// What someone answered in Me, as kinds of place. The first answer counts most, and so does the first of its own page.
const LIKES = { food: ["food"], beach: ["beach"], history: ["ruins", "castle"], shopping: ["market", "mall"], architecture: ["palace", "tower"], spiritual: ["sacred"], party: ["nightclub"], music: ["concert"], theater: ["theater"], art: ["artmuseum"] };
const UNDER = { sport: { surf: "surf", ski: "ski", skate: "skate", golf: "golf" }, nature: { mountain: "mountain", forest: "forest", desert: "desert", glacier: "glacier", lake: "lake" } };
const turn = (k) => 0.72 ** k;
export function kindsFor(me) {
  const found = new Map(), add = (id, w) => found.set(id, Math.max(w, found.get(id) ?? 0));
  (me?.interests ?? []).forEach((x, k) => {
    const own = (me[x] ?? []).map((v) => UNDER[x]?.[v]).filter(Boolean);
    if (own.length) own.forEach((id, j) => add(id, turn(k) * turn(j)));
    else if (x === "nature") add("park", turn(k));
    else for (const id of LIKES[x] ?? []) add(id, turn(k));
  });
  return [...found].map(([id, w]) => ({ id, w }));
}

// ── The scores ──

const files = new Map(); // kind → its cities, best first: { i, score, count, names, lat, lng }
export const loadKind = (id) => {
  // The sights of a city are its most famous ones, by name; every other kind is built with the release.
  if (!files.has(id)) files.set(id, (id === "sights" ? fetch("./data/famous-sights.json?v=2028.41") : fetch(`./data/plan-place-kinds/${id}.json?v=2028.35`))
    .then(r => r.ok ? r : fetch(`./data/place-kinds/${id}.json`))
    .then(r => r.ok ? r.json() : null).then(doc => doc && decodeKind(doc))
    .catch(error => { files.delete(id); console.warn("Places for Plan:", error.message); return null; }));
  return files.get(id);
};
export function decodeKind({ kind, reach, cities, links = {} }) {
  const list = cities.map(([i, score, count, ...names]) => {
    const { lat, lng } = city(i);
    return { kind, i, score, count, names, lat, lng, links: links[i] };
  });
  return { kind, reach, list };
}

function entry([name, lat, lng, type, score, authorityScore, metaRank, subkind, atlas, badge, accolades, wikipedia, wikidata, source]) {
  return { name, lat, lng, type, score, authorityScore, metaRank, subkind, badge, accolades, wikipedia, wikidata, source,
    atlasObscura: atlas ? { url: atlas } : null };
}

const fallbackCity = new Map();
function openInCity(id, where) {
  const search = kindOf(id)?.search;
  const type = placeTypeNames.has(id) ? id : placeTypes.find(t => t.kind.toLowerCase() === search)?.type;
  if (!type) return Promise.resolve([]);
  const key = `${where.i}|${type}`;
  if (!fallbackCity.has(key)) {
    const params = new URLSearchParams({ type, lat: where.lat.toFixed(4), lng: where.lng.toFixed(4), limit: "20", openOnly: "1" });
    const request = reach(`/api/open/kind?${params}`, { signal: AbortSignal.timeout(7000) })
      .then(r => r.ok ? r.json() : null).then(doc => {
        if (!doc?.places?.length || doc.partial) fallbackCity.delete(key);
        return (doc?.places ?? []).filter(p => p.name && Number.isFinite(+p.lat) && Number.isFinite(+p.lng) &&
          kmBetween(where, { lat: +p.lat, lng: +p.lng }) <= 30);
      }).catch(() => { fallbackCity.delete(key); return []; });
    fallbackCity.set(key, request);
  }
  return fallbackCity.get(key);
}

/** A named city can reuse the same open lookup and capped live rating match as Places. */
export async function ratePlanCity(docs, ids, where, me) {
  if (!Number.isInteger(where.i)) return docs;
  const details = await fetch(`./data/plan-place-cities/${where.i}.json?v=2028.35`)
    .then(r => r.ok ? r.json() : null).catch(() => null);
  const candidates = await Promise.all(ids.map(async id => {
    const doc = docs.get(id), indexed = details?.[id]?.map(entry);
    if (indexed?.length) return { id, doc, indexed, live: [] };
    // Keep an indexed city result if a baseline already covers it with names.
    if (doc?.list.some(row => row.i === where.i && row.names.length)) return { id, doc, live: [] };
    return { id, doc, live: await openInCity(id, where) };
  }));
  const byPlace = new Map(), keyOf = p => `${p.name}|${p.lat}|${p.lng}`;
  for (const { indexed, live } of candidates) for (const p of indexed ?? live) {
    if (!byPlace.has(keyOf(p))) byPlace.set(keyOf(p), { ...p, score: p.score ?? rankPlaceWorth(p).score });
  }
  if (!byPlace.size) return docs;
  const places = [...byPlace.values()], types = new Set(places.map(p => p.type));
  // One request, shared with Places' in-memory cache where the filter matches.
  await weighByGoogle(places, where, types.size === 1 ? places[0].type : undefined);
  const rated = new Map(docs);
  for (const { id, doc, indexed, live } of candidates) {
    const inputs = indexed ?? live;
    if (!inputs.length) continue;
    const sorted = inputs.map(raw => {
      const p = byPlace.get(keyOf(raw));
      const score = p.rating ? rankPlaceWorth(p).score : p.score;
      return { name: p.name, score: score * personalPlaceMultiplier(p, me), original: p.score };
    }).sort((a, b) => b.score - a.score);
    const list = [...(doc?.list ?? [])], k = list.findIndex(row => row.i === where.i), row = list[k];
    if (row && sorted.every(p => p.score === p.original)) continue;
    const names = [...new Set([...sorted.map(p => p.name), ...(row?.names ?? [])])].slice(0, 4);
    const change = sorted[0].score - Math.max(...sorted.map(p => p.original));
    const score = Math.max(0, Math.min(100, row ? row.score + change * .55 : sorted[0].score));
    const next = { kind: id, i: where.i, lat: where.lat, lng: where.lng, ...row, count: Math.max(names.length, row?.count ?? 0, sorted.length), names, score };
    if (k < 0) list.push(next);
    else list[k] = next;
    list.sort((a, b) => b.score - a.score || b.count - a.count || a.i - b.i);
    rated.set(id, { kind: id, reach: doc?.reach ?? 30, list });
  }
  return rated;
}
// The best of its kind within a day's reach of somewhere, or null.
export function around(doc, where) {
  const key = `${where.lat},${where.lng}`, near = (doc.near ??= new Map());
  if (!near.has(key)) near.set(key, doc.list.find((h) => Math.abs(h.lat - where.lat) * 111 <= doc.reach && kmBetween(h, where) <= doc.reach) ?? null); // best first
  return near.get(key);
}
// "Old Course at St Andrews, Kingsbarns and 54 more", or how many where names say little: [the names, what opens them all].
export function sayPlaces(h) {
  const k = kindOf(h.kind), n = h.count.toLocaleString("en-US");
  if (k?.count || !h.names.length) return ["", k ? `${n} ${h.count === 1 ? k.one : k.many}` : ""];
  const rest = h.count - h.names.length;
  return [h.names.join(", ") + (rest > 0 ? " and " : ""), rest > 0 ? `${rest.toLocaleString("en-US")} more` : ""];
}
export async function loadKinds(ids) {
  const all = await Promise.all(ids.map(async (id) => [id, await loadKind(id)]));
  return new Map(all.filter(([, d]) => d));
}
