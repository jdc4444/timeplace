// The kinds of place Plan knows, the words for them, and how good each city is for one.
// The scores are made by scripts/build-place-kinds.py from Wikidata and OpenStreetMap.
import { city, kmBetween } from "./nicetime.js?v=2027.93";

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
  K("nightclub", "Nightlife", "nightclub", "night\\s?(?:life|clubs?)|clubbing", { inside: true, count: true, search: "night club" }),
];
const byId = new Map(KINDS.map((k) => [k.id, k]));
export const kindOf = (id) => byId.get(id);

// Takes the kinds out of a question: what was asked for, and what is left of the words. `isCity` keeps Miami Beach whole.
export function takeKinds(text, isCity = () => false) {
  const kinds = [];
  for (const k of KINDS) {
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
  if (!files.has(id)) files.set(id, fetch(`./data/place-kinds/${id}.json?v=${id === "food" ? "2028.27" : "2027.96"}`).then((r) => { if (!r.ok) throw new Error(`${id}: ${r.status}`); return r.json(); }).then(decodeKind)
    .catch((error) => { files.delete(id); console.warn("Places for Plan:", error.message); return null; }));
  return files.get(id);
};
export function decodeKind({ kind, reach, cities }) {
  const list = cities.map(([i, score, count, ...names]) => { const { lat, lng } = city(i); return { kind, i, score, count, names, lat, lng }; });
  return { kind, reach, list };
}
export async function loadKinds(ids) {
  const all = await Promise.all(ids.map(async (id) => [id, await loadKind(id)]));
  return new Map(all.filter(([, d]) => d));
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
