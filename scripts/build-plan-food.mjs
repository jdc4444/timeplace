// Build Plan's food index from the weighted, published Places collection.
import { readFileSync, writeFileSync } from "node:fs";
import { decode, kmBetween } from "../nicetime.js";

const dataFile = name => new URL(`../data/${name}`, import.meta.url);
const json = name => JSON.parse(readFileSync(dataFile(name), "utf8"));
const bin = readFileSync(dataFile("nicetime.bin"));
const cities = decode(json("nicetime.json"), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
const normalize = name => name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const byCountry = new Map();
for (let i = 0; i < cities.n; i++) {
  const country = normalize(cities.countries[cities.country[i]][0]);
  if (!byCountry.has(country)) byCountry.set(country, []);
  byCountry.get(country).push({ i, name: normalize(cities.names[i]), lat: cities.lat[i], lng: cities.lng[i], pop: cities.pop[i] });
}
const food = /(?:restaurant$|^(?:market|farmers_market|food_court|cafe|coffee_shop|coffee_roastery|bakery|pastry_shop|diner)$)/;
const byCity = new Map();
for (const [, name, city, country, lat, lng, type, , authority, , metaRank] of json("acclaimed-places.json").places) {
  if (!name || !food.test(type) || !Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(authority)) continue;
  const match = normalize(city), at = { lat, lng };
  let exact, nearest, exactKm = 45, nearKm = 30;
  for (const c of byCountry.get(normalize(country)) ?? []) {
    if (Math.abs(lat - c.lat) > 0.42 || (c.name !== match && c.pop < 10_000)) continue;
    const distance = kmBetween(at, c);
    if (c.name === match && distance < exactKm) { exact = c; exactKm = distance; }
    if (c.pop >= 10_000 && distance < nearKm) { nearest = c; nearKm = distance; }
  }
  const hub = exact ?? nearest;
  if (!hub) continue;
  if (!byCity.has(hub.i)) byCity.set(hub.i, new Map());
  const places = byCity.get(hub.i), key = normalize(name);
  const rank = Number.isFinite(metaRank) ? metaRank : Infinity;
  const known = places.get(key);
  if (!known || authority > known.authority || (authority === known.authority && rank < known.rank)) {
    places.set(key, { name, authority, rank });
  }
}
const rows = [];
for (const [i, entries] of byCity) {
  const places = [...entries.values()].sort((a, b) => b.authority - a.authority || a.rank - b.rank || a.name.localeCompare(b.name, "en"));
  const [a, b, c] = places;
  const score = Math.min(100, Math.round(a.authority * 0.66 + (b?.authority ?? 0) * 0.12 +
    (c?.authority ?? 0) * 0.07 + Math.min(15, 4.2 * Math.log2(places.length + 1))));
  rows.push([i, score, places.length, ...places.slice(0, 4).map(p => p.name)]);
}
rows.sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[0] - b[0]);
writeFileSync(dataFile("place-kinds/food.json"), JSON.stringify({ version: 1, kind: "food", reach: 30, cities: rows }) + "\n");
console.log(`Food rankings for ${rows.length} cities from ${rows.reduce((count, row) => count + row[2], 0)} distinct listings.`);
