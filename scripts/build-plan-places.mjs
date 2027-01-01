// Rebuild the public city indexes from the existing Plan coverage and the same
// open, source-weighted venue records used by Places. Live ratings stay in memory.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { decode, kmBetween } from "../nicetime.js";
import { indexesFor } from "../plan-place-types.js";
import { rankPlaceWorth } from "../place-rank.js";

const directory = new URL("../data/", import.meta.url);
const file = name => new URL(name, directory);
const read = name => JSON.parse(readFileSync(file(name), "utf8"));
const fold = name => String(name ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const identity = name => {
  const title = fold(name);
  const distinctive = title.split(" ").filter(word => !/^(?:museum|musee|museo|teatro|theatre|theater|opera|palais|palace|the|of|du|de|del|alla|la|le|di)$/.test(word));
  return distinctive.join(" ") || title;
};
const blob = readFileSync(file("nicetime.bin"));
const cities = decode(read("nicetime.json"), blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength));
const bands = new Map();
for (let i = 0; i < cities.n; i++) {
  const city = { i, name: fold(cities.names[i]), country: fold(cities.countries[cities.country[i]][0]), lat: cities.lat[i], lng: cities.lng[i], pop: cities.pop[i] };
  const band = Math.floor(city.lat);
  if (!bands.has(band)) bands.set(band, []);
  bands.get(band).push(city);
}
function hub(place) {
  const name = fold(place.city), country = fold(place.country), band = Math.floor(place.lat);
  let exact, nearest, anchor, exactKm = 45, nearKm = 30;
  for (let y = band - 1; y <= band + 1; y++) for (const c of bands.get(y) ?? []) {
    if (country && c.country !== country || Math.abs(place.lat - c.lat) > 0.41) continue;
    if (c.name !== name && c.pop < 5000) continue;
    const distance = kmBetween(place, c);
    if (c.name === name && distance < exactKm) { exact = c; exactKm = distance; }
    if (c.pop >= 5000 && distance < nearKm) { nearest = c; nearKm = distance; }
    if (!name && c.pop >= 100_000 && distance <= 9 && (!anchor || c.pop > anchor.pop)) anchor = c;
  }
  return exact ?? anchor ?? nearest;
}

const matchers = [
  ["railway_station", /\b(?:railway|train) station\b/i],
  ["art_museum", /\bart (?:museum|gallery)\b/i], ["museum", /\bmuseum\b/i],
  ["castle", /\b(?:castle|château|fortress|fort)\b/i], ["palace", /\bpalace\b/i],
  ["library", /\blibrary\b/i], ["book_store", /\b(?:bookstore|bookshop)\b/i],
  ["opera_house", /\bopera house\b/i], ["movie_theater", /\b(?:cinema|movie theater)\b/i],
  ["performing_arts_theater", /\b(?:theatre|theater)\b/i], ["concert_hall", /\bconcert hall\b/i],
  ["botanical_garden", /\bbotanic(?:al)? gardens?\b/i], ["garden", /\bgardens?\b/i],
  ["national_park", /\bnational park\b/i], ["nature_preserve", /\b(?:nature reserve|wildlife sanctuary)\b/i],
  ["archaeological_site", /\b(?:archaeological|ruins|megalithic)\b/i],
  ["waterfall", /\bwaterfall\b/i], ["volcano", /\bvolcano\b/i], ["lake", /\blake\b/i],
  ["beach", /\bbeach\b/i], ["forest", /\bforest\b/i], ["glacier", /\bglacier\b/i], ["desert", /\bdesert\b/i],
  ["mountain_peak", /\bmountain (?:peak|summit)\b/i], ["observation_deck", /\b(?:observation|viewing) (?:tower|deck)\b/i],
  ["mosque", /\bmosque\b/i], ["synagogue", /\bsynagogue\b/i], ["church", /\b(?:church|cathedral|basilica)\b/i],
  ["buddhist_temple", /\bbuddhist (?:temple|monastery)\b/i], ["hindu_temple", /\bhindu temple\b/i],
  ["shinto_shrine", /\bshinto shrine\b/i], ["public_bath", /\b(?:public bath|bathhouse|hot springs?|onsen)\b/i],
  ["cafe", /\b(?:cafe|café|coffeehouse)\b/i], ["bakery", /\bbakery\b/i], ["restaurant", /\brestaurant\b/i],
  ["market", /\b(?:public market|market hall|marketplace|bazaar)\b/i], ["winery", /\b(?:winery|vineyard)\b/i],
  ["zoo", /\b(?:zoo|zoological garden)\b/i], ["aquarium", /\baquarium\b/i],
  ["golf_course", /\bgolf course\b/i], ["ski_resort", /\bski resort\b/i], ["amusement_park", /\b(?:amusement|theme) park\b/i],
  ["historical_landmark", /\b(?:historic|historical) (?:building|site|landmark|house)\b/i],
];

const atlas = read("atlas-wikidata.json").places.map(([wikidata, name, lat, lng, slug, hint, wikipedia]) => ({
  name, lat, lng, wikidata, wikipedia, type: matchers.find(([, re]) => re.test(hint) || re.test(name))?.[0] ?? "tourist_attraction",
  atlasObscura: { url: `https://www.atlasobscura.com/places/${slug}` }, source: "Wikidata",
}));
const acclaimed = read("acclaimed-places.json");
const curated = acclaimed.places.map(([id, name, city, country, lat, lng, type, subkind, authorityScore, badge, metaRank, raw]) => ({
  name, city, country, lat, lng, type, subkind, authorityScore, badge, metaRank, source: "curated",
  wikidata: /^acc:Q\d+$/.test(id) ? id.slice(4) : "",
  accolades: (raw ?? []).map(([i, rank]) => ({ label: acclaimed.lists[i]?.[1], rank })),
}));

const venues = new Map(), byPosition = new Map(), byWikidata = new Map();
function add(place) {
  if (!place.name || !Number.isFinite(place.lat) || !Number.isFinite(place.lng)) return;
  place.indexes = indexesFor(place);
  const name = identity(place.name);
  const nearby = byPosition.get(name) ?? [];
  const same = (place.wikidata ? byWikidata.get(place.wikidata) : undefined) ?? nearby.find(p => Math.abs(p.lat - place.lat) < .015 && kmBetween(p, place) <= .65);
  if (same) {
    const best = (same.authorityScore ?? 0) >= (place.authorityScore ?? 0) ? same : place;
    // Preserve both kinds of evidence when a list and Wikidata refer to the same venue.
    const badges = new Map([...same.accolades ?? [], ...place.accolades ?? []].map(a => [a.label, a]));
    Object.assign(same, { ...place, ...same, ...best, atlasObscura: same.atlasObscura ?? place.atlasObscura,
      wikidata: same.wikidata || place.wikidata, wikipedia: same.wikipedia || place.wikipedia,
      indexes: [...new Set([...same.indexes, ...place.indexes])], accolades: [...badges.values()] });
    if (same.wikidata) byWikidata.set(same.wikidata, same);
    return;
  }
  const c = hub(place);
  if (!c) return;
  if (place.wikidata) byWikidata.set(place.wikidata, place);
  nearby.push(place);
  byPosition.set(name, nearby);
  if (!venues.has(c.i)) venues.set(c.i, []);
  venues.get(c.i).push(place);
}
for (const p of [...curated, ...atlas]) add(p);

const weighted = new Map();
for (const [i, places] of venues) for (const place of places) {
  const ids = [...place.indexes];
  if (place.atlasObscura) ids.push("atlas");
  const score = rankPlaceWorth(place).score;
  for (const id of new Set(ids)) {
    if (!weighted.has(id)) weighted.set(id, new Map());
    const rows = weighted.get(id);
    if (!rows.has(i)) rows.set(i, []);
    rows.get(i).push({ place, score });
  }
}
const baselines = new Map(readdirSync(file("place-kinds/")).filter(name => name.endsWith(".json"))
  .map(name => [name.slice(0, -5), read("place-kinds/" + name)]));
const sortPlaces = (a, b) => b.score - a.score || (b.place.authorityScore ?? 0) - (a.place.authorityScore ?? 0) ||
  (a.place.metaRank || Infinity) - (b.place.metaRank || Infinity) || a.place.name.localeCompare(b.place.name, "en");
const target = file("plan-place-kinds/"), detailTarget = file("plan-place-cities/"), details = new Map();
mkdirSync(target, { recursive: true });
mkdirSync(detailTarget, { recursive: true });
for (const id of new Set([...baselines.keys(), ...weighted.keys()])) {
  const base = baselines.get(id), places = weighted.get(id) ?? new Map(), links = {};
  const rows = new Map((base?.cities ?? []).map(row => [row[0], row]));
  for (const [i, choices] of places) {
    const best = choices.sort(sortPlaces), old = rows.get(i);
    const average = best.slice(0, 3).reduce((a, p) => a + p.score, 0) / Math.min(best.length, 3);
    const score = Math.min(100, Math.round(best[0].score * .75 + average * .25 + Math.min(10, Math.log2(best.length + 1) * 2.5)));
    // Keep established city coverage, and rank the named recommendations by Places' venue score.
    const known = old?.slice(3) ?? [], scored = best.map(({place}) => place.name);
    // Retain one proven landmark where the existing index has strong coverage.
    // The remaining slots are filled by today's shared Places ranking.
    const selected = (old?.[1] ?? 0) >= 80 && known.length ? [known[0], ...scored, ...known] : [...scored, ...known];
    const distinctNames = new Map();
    for (const name of selected) if (!distinctNames.has(identity(name))) distinctNames.set(identity(name), name);
    const names = [...distinctNames.values()].slice(0, 4);
    rows.set(i, [i, Math.max(old?.[1] ?? 0, score), Math.max(old?.[2] ?? 0, best.length, names.length), ...names]);
    if (id === "atlas") links[i] = best.slice(0, 4).map(({place: p}) => [p.name, p.atlasObscura.url]);
    if (!details.has(i)) details.set(i, {});
    details.get(i)[id] = best.slice(0, 8).map(({ place: p, score }) => [p.name, p.lat, p.lng, p.type, score,
      p.authorityScore ?? 0, p.metaRank ?? 0, p.subkind ?? "", p.atlasObscura?.url ?? "", p.badge ?? "",
      (p.accolades ?? []).slice(0, 4), p.wikipedia ?? "", p.wikidata ?? "", p.source]);
  }
  const sorted = [...rows.values()].sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[0] - b[0]);
  writeFileSync(new URL(id + ".json", target), JSON.stringify({ kind: id, reach: base?.reach ?? 30, cities: sorted, ...(id === "atlas" && { links }) }) + "\n");
}
console.log(`Plan: ${new Set([...baselines.keys(), ...weighted.keys()]).size} place indexes from ${curated.length} curated records and ${atlas.length} open Atlas references.`);
for (const [i, doc] of details) writeFileSync(new URL(i + ".json", detailTarget), JSON.stringify(doc) + "\n");
