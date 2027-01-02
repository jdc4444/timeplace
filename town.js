// The town a place is really in, and its country. Small towns come from OpenStreetMap, through the map tiles the 3D towns are made of.
import * as nicetime from "./nicetime.js?v=2028.55";

const ZOOM = 11, N = 2 ** ZOOM, RAD = Math.PI / 180, TOWNS = new Set(["city", "town", "village"]), kept = new Map();
const line = (town, country) => [town, country].filter((x, i, all) => x && all.indexOf(x) === i).join(", ");
const countryName = (place) => nicetime.countryByCode(nicetime.countryOf(place))?.country ?? "";

async function townsOn(x, y) {
  const { decode, tileUrl } = await import("./live-city.js?v=2028.55");
  const url = (await tileUrl()).replace("{z}", ZOOM).replace("{x}", ((x % N) + N) % N).replace("{y}", y), r = await fetch(url);
  if (!r.ok) throw new Error(`Town lookup: ${r.status}`);
  return (decode(new Uint8Array(await r.arrayBuffer()), new Set(["place"])).place ?? []).filter((f) => TOWNS.has(f.tags.class)).map(({ tags, lines: [[[u, v]]] }) => ({
    name: tags["name:en"] || tags["name:latin"] || tags.name, lng: ((x + u) / N) * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + v)) / N))) / RAD }));
}

async function closestTown(place) {
  const code = nicetime.countryOf(place), x = ((place.lng + 180) / 360) * N, y = ((1 - Math.asinh(Math.tan(place.lat * RAD)) / Math.PI) / 2) * N;
  const side = (40075 * Math.cos(place.lat * RAD)) / N, left = Math.floor(x), top = Math.floor(y);
  let best = null, least = Infinity;
  const look = async (cells) => { for (const t of (await Promise.all(cells.map(([a, b]) => townsOn(a, b)))).flat()) {
    const km = nicetime.kmBetween(place, t), there = nicetime.countryOf(t);
    if (km < least && t.name && !(code && there && there !== code)) { best = t.name; least = km; }
  } };
  await look([[left, top]]);
  // A town just over the edge of this piece of the map can be closer still.
  const around = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const dx = a < 0 ? x - left : a > 0 ? left + 1 - x : 0, dy = b < 0 ? y - top : b > 0 ? top + 1 - y : 0;
    if ((a || b) && Math.hypot(dx, dy) * side < least && top + b >= 0 && top + b < N) around.push([left + a, top + b]);
  }
  await look(around);
  return best;
}

/** "Le Mont Saint-Michel, France". Only the country when the town isn't known, and nothing on the open sea. */
export function townOf(place) {
  const key = `${place.lat.toFixed(4)},${place.lng.toFixed(4)}`;
  if (!kept.has(key)) {
    const i = nicetime.cityAround({ lat: place.lat, lng: place.lng }), c = i >= 0 && nicetime.city(i);
    kept.set(key, c ? Promise.resolve(line(c.city, c.country)) : Promise.race([closestTown(place), new Promise((_, no) => setTimeout(no, 4000, new Error("Town lookup: no answer")))])
      .then((town) => line(town, countryName(place)), (error) => { console.warn(error.message); kept.delete(key); return countryName(place); }));
  }
  return kept.get(key);
}
