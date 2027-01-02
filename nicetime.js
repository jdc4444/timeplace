// Nicetime: 67,337 cities scored by how nice each month usually is.
// Every day of twenty years is scored on temperature, rain, sunshine, cloud, humidity and wind,
// and a month is the average of its days. Preferences move that score; they never replace it.
import * as THREE from "./vendor/three.module.js";
import { computeSurfacePosition } from "./festival-fireworks.js?v=2027.25";
import { fetchFromLookups, lookups } from "./lookups.js?v=2027.70";

const BIG_CITY = 1e6; // cities this size get their name on the globe
const RANKED = (country) => (country === "United States" ? 1e5 : 2e5); // people a city needs to be ranked
const TEMP_SHARE = 177 / 514; // what temperature counts for in the daily score
export const STANDARD = { cold: 50, night: 60, day: 80, hot: 90, weight: 50 }; // °F, and how much temperature matters

let data = null;
let loading = null;
let prefs = STANDARD;
let scores = null;     // per city for the current month
let month = -1;
let only = null;       // the one country shown, or null for all
let every = false;     // small places on the globe too, or only the ranked cities, as in Nicetime
let whole = null;      // the one country whose small places are shown all the same
let points = null;
let unit = null;       // each city's direction from the globe's centre
let marker = null;
let rings = null;

export const isLoaded = () => data !== null;

export function loadNicetime() {
  loading ??= fetchAll().catch((error) => { loading = null; throw error; });
  return loading;
}

async function fetchAll() {
  const [head, buffer] = await Promise.all(["json", "bin"].map(async (kind) => {
    const resp = await fetch(`./data/nicetime.${kind}`);
    if (!resp.ok) throw new Error(`Failed to load cities: ${resp.status}`);
    return kind === "json" ? resp.json() : resp.arrayBuffer();
  }));
  data = decode(head, buffer);
}

export function decode(head, buffer) {
  const n = head.cities;
  const names = head.names.split("\n");
  if (head.version !== 2 || names.length !== n || buffer.byteLength !== n * 111) throw new Error("City files do not match");
  const d = {
    ...head, n, names,
    lat: new Float32Array(buffer, 0, n),
    lng: new Float32Array(buffer, n * 4, n),
    pop: new Uint32Array(buffer, n * 8, n),
    temps: new Int16Array(buffer, n * 12, n * 24),   // [city][month][day, night], tenths of °F
    country: new Uint16Array(buffer, n * 60, n),
    state: new Uint8Array(buffer, n * 62, n),        // 1-based, 0 outside the United States
    months: new Uint8Array(buffer, n * 63, n * 48),  // [city][month][niceness, sky, sunny days, wet days]
    ranked: new Uint8Array(n),
  };
  // Cities are in order of size, so the first of a country or state is its largest. That one always counts.
  const seen = new Set();
  for (let i = 0; i < n; i++) {
    const c = d.country[i], s = d.state[i] ? `s${d.state[i]}` : c;
    if (d.pop[i] >= RANKED(d.countries[c][0]) || !seen.has(c) || !seen.has(s)) d.ranked[i] = 1;
    seen.add(c).add(s);
  }
  return d;
}

// ── Weather and score ──

export function usual(i, m) {
  const k = i * 12 + m, [nice, sky, days] = data.byteScales;
  return {
    day: data.temps[k * 2] / data.tempScale,
    night: data.temps[k * 2 + 1] / data.tempScale,
    nice: data.months[k * 4] / nice,
    sky: data.months[k * 4 + 1] / sky,
    sunny: data.months[k * 4 + 2] / days,
    wet: data.months[k * 4 + 3] / days,
  };
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));

function toIdeal(t, ideal, p, warmBias) {
  if (t <= p.cold || t >= p.hot) return 0;
  if (t <= ideal) return (t - p.cold) / (ideal - p.cold);
  return ((p.hot - t) / (p.hot - ideal)) ** warmBias;
}
const comfort = (w, p) => 0.75 * toIdeal(w.day, p.day, p, 0.85) + 0.25 * toIdeal(w.night, p.night, p, 1);

// 0 to 100. With the standard preferences this is exactly the average of the daily scores.
// Other temperatures shift its temperature part by what they change, and the weight sets the balance.
export function niceness(w, p = prefs) {
  if (p === STANDARD) return w.nice;
  const temp = (w.nice - (1 - TEMP_SHARE) * w.sky) / TEMP_SHARE;
  const mine = 100 * clamp01(temp / 100 + comfort(w, p) - comfort(w, STANDARD));
  const share = p.weight <= 50 ? (TEMP_SHARE * p.weight) / 50 : TEMP_SHARE + ((1 - TEMP_SHARE) * (p.weight - 50)) / 50;
  return share * mine + (1 - share) * w.sky;
}

// One day's score, as generate_backend_v4.py gives it, from metric figures.
const BANDS = { // ideal from, to; accepted from, to; what it counts for
  temp: [22.2, 27.2, 14.4, 28.9, 177], rain: [0, 0, 0, 3, 120], wind: [0, 15, 0, 35, 10], cloud: [5, 10, 0, 43, 60], humidity: [30, 83, 10, 80, 27], sun: [9, 16, 9, 20, 120],
};
function inBand(v, [from, to, low, high]) {
  if (v >= from && v <= to) return 100;
  const past = v < low ? (low - v) / (from - low || 1) : v > high ? (v - high) / (high - to || 1) : null;
  if (past != null) return Math.max(0, 50 * (1 - past ** 2));
  return v < from ? 50 + (50 * (v - low)) / (from - low || 1) : 50 + (50 * (high - v)) / (high - to || 1);
}
export const forecastFactors = {rain:"Rain", wind:"Wind", cloud:"Cloud cover", humidity:"Humidity", sun:"Hours of sun"};
export function dayScore({ max, min, ...rest }, profile = prefs) {
  const temp = inBand((max + min) / 2, BANDS.temp);
  let total = 0, sum = 0;
  for (const key of Object.keys(forecastFactors)) {
    const scale = profile.factors?.[key];
    const weight = BANDS[key][4] * (Number.isFinite(scale) ? Math.min(2, Math.max(0, scale)) : 1);
    if (!weight) continue;
    total += weight;
    sum += inBand(rest[key], BANDS[key]) * weight;
  }
  const sky = total ? sum / total : temp;
  const day = (max * 9) / 5 + 32, score = niceness({ day, night: (min * 9) / 5 + 32, sky, nice: TEMP_SHARE * temp + (1 - TEMP_SHARE) * sky }, total ? profile : {...profile, weight:100});
  return { score, color: nicenessColor(score, day) };
}

export const prefsNow = () => prefs;
export function setPrefs(next) {
  prefs = !next.factors && Object.keys(STANDARD).every((k) => next[k] === STANDARD[k]) ? STANDARD : next;
  if (data && month >= 0) paint();
}

// Hours of daylight in the middle of a month.
export function dayLength(lat, m, dayOfYear = m * 30.4 + 15) {
  const tilt = -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);
  const x = -Math.tan((lat * Math.PI) / 180) * Math.tan((tilt * Math.PI) / 180);
  return (24 / Math.PI) * Math.acos(Math.max(-1, Math.min(1, x)));
}

// Nicetime's scale: grey, blue, yellow, then orange where days pass 80 °F and red from 90 °F.
// A month with fifteen wet days or more stays grey, whatever its temperature.
const mix = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * clamp01(t)));
export function nicenessColor(score, dayF, wet = 0) {
  if (score == null || Number.isNaN(score)) return [255, 255, 255];
  if (wet >= 15) return [176, 182, 193];
  const grey = [154, 161, 173], blue = [10, 132, 255], yellow = [255, 186, 0];
  const warm = dayF > 80 ? [255, 159, 10] : yellow;
  const peak = dayF > 80 ? [255, 110, 10] : [255, 224, 64];
  let c = blue;
  if (score <= 35) c = mix(grey, blue, score / 35);
  else if (score > 86) c = mix(warm, peak, (score - 86) / 14);
  else if (score >= 68) c = mix(yellow, warm, (score - 68) / 18);
  if (dayF >= 90) return mix(c, [255, 59, 48], 0.55 + (dayF - 90) / 10);
  if (dayF > 80) return mix(c, [255, 159, 10], Math.min(0.62, (dayF - 80) / 10));
  return c;
}

// ── Places ──

const stateOf = (i) => (data.state[i] ? data.states[data.state[i] - 1] : "");

export function city(i) {
  const [country, region] = data.countries[data.country[i]];
  return { i, city: data.names[i], state: stateOf(i), country, region, lat: data.lat[i], lng: data.lng[i], pop: data.pop[i] };
}

function describe(i, m) {
  const w = usual(i, m);
  const score = niceness(w);
  return { ...w, score, light: dayLength(data.lat[i], m), color: nicenessColor(score, w.day, w.wet) };
}

// The cities large enough to be ranked, and a city's country by its two-letter code.
export const rankedCities = () => data.ranked.reduce((list, on, i) => { if (on) list.push(i); return list; }, []);
export const codeOf = (i) => data.countries[data.country[i]][2];

export const cityMonth = (i, m = month) => ({ ...city(i), ...describe(i, m) });
export const cityYear = (i) => Array.from({ length: 12 }, (_, m) => describe(i, m));

// Every ranked city of an area, or every city there is.
function* citiesIn({ region = null, country = null, state = null, all = false } = {}) {
  for (let i = 0; i < data.n; i++) {
    if (!all && !data.ranked[i]) continue;
    const [c, r] = data.countries[data.country[i]];
    if ((region && r !== region) || (country && c !== country) || (state && stateOf(i) !== state)) continue;
    yield i;
  }
}

// The plain average of an area's ranked cities, as in Nicetime.
function average(list, m) {
  const g = { n: list.length, pop: 0, score: 0, day: 0, night: 0, sunny: 0, wet: 0, light: 0 };
  for (const i of list) {
    const w = usual(i, m);
    g.pop += data.pop[i]; g.score += m === month ? scores[i] : niceness(w); g.light += dayLength(data.lat[i], m);
    for (const k of ["day", "night", "sunny", "wet"]) g[k] += w[k];
  }
  for (const k of ["score", "day", "night", "sunny", "wet", "light"]) g[k] /= g.n;
  return { ...g, color: nicenessColor(g.score, g.day) };
}

// One area: its averages now and month by month, and where to look at it from.
export function area(where) {
  const list = [...citiesIn(where)];
  if (!list.length) return null;
  return {
    ...average(list, month), region: data.countries[data.country[list[0]]][1],
    year: Array.from({ length: 12 }, (_, m) => average(list, m)),
    ...around(list),
  };
}

// The middle of some cities, and how far they reach. They may be numbers or points.
export function around(list) {
  const middle = new THREE.Vector3(), rad = Math.PI / 180;
  const toward = (p) => { const lat = (p.lat ?? data.lat[p]) * rad, lng = (p.lng ?? data.lng[p]) * rad; return new THREE.Vector3(Math.cos(lat) * Math.cos(lng), Math.sin(lat), Math.cos(lat) * Math.sin(lng)); };
  for (const p of list) middle.add(toward(p));
  middle.normalize();
  const reach = list.map((p) => toward(p).angleTo(middle)).sort((a, b) => a - b);
  return { lat: Math.asin(middle.y) / rad, lng: Math.atan2(middle.z, middle.x) / rad, reach: reach[Math.floor(0.95 * (reach.length - 1))] };
}

const SORTS = {
  nice: (a, b) => b.score - a.score || b.pop - a.pop,
  near: (a, b) => (a.km ?? 0) - (b.km ?? 0) || b.pop - a.pop,
  name: (a, b) => a.name.localeCompare(b.name),
};

// Regions, countries or cities, in the order asked for. `from` adds how far each one is.
export function rank(level, where = {}, { sort = "nice", from = null } = {}) {
  const kmTo = (i) => (from ? kmBetween(from, { lat: data.lat[i], lng: data.lng[i] }) : null);
  if (level === "cities") {
    return [...citiesIn(where)].map((i) => ({ i, name: data.names[i], score: scores[i], pop: data.pop[i], km: kmTo(i) })).sort(SORTS[sort]);
  }
  const groups = new Map();
  for (const i of citiesIn(where)) {
    const [c, r, code] = data.countries[data.country[i]];
    const name = level === "regions" ? r : c;
    if (!groups.has(name)) groups.set(name, { name, region: r, code, list: [], km: Infinity });
    const g = groups.get(name);
    g.list.push(i);
    if (from) g.km = Math.min(g.km, kmTo(i));
  }
  return [...groups.values()].map(({ list, km, ...g }) => ({ ...g, ...average(list, month), km: from ? km : null })).sort(SORTS[sort]);
}

// The largest cities of an area. This needs no month, so it works before Nicetime was ever opened.
export const largest = (where, count = 5) => [...citiesIn(where)].sort((a, b) => data.pop[b] - data.pop[a]).slice(0, count);

// The nicest few of an area: the best 6 in 100 of its cities, at least 8 and at most 90.
export function nicest(where) {
  const list = rank("cities", where);
  return list.slice(0, Math.max(8, Math.min(90, Math.round(list.length * 0.06)))).filter((c) => c.score > 35).map((c) => c.i);
}

// What is nice around one place, nearest first, at home and abroad.
export function niceAround(here, count = 5) {
  const home = data.countries[data.country[cityFor(here)]][0];
  const cities = rank("cities", {}, { sort: "near", from: here }).filter((c) => c.km > 15 && c.score >= 80);
  const pick = (low, high, abroad) => cities.filter((c) => c.score >= low && c.score < high && (data.countries[data.country[c.i]][0] !== home) === abroad).slice(0, count);
  return {
    home,
    perfect: { near: pick(90, 101, false), abroad: pick(90, 101, true) },
    nice: { near: pick(80, 90, false), abroad: pick(80, 90, true) },
    cities: cities.slice(0, count),
    countries: rank("countries", {}, { sort: "near", from: here }).filter((c) => c.score >= 80 && c.name !== home).slice(0, count),
  };
}

const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
// Explicit synonyms only. A prefix or fuzzy suggestion does not select a city.
const cityAliases = new Map([
  ["new york", "new york city"], ["nyc", "new york city"], ["sao paolo", "sao paulo"],
  ["cdmx", "mexico city"], ["hcmc", "ho chi minh city"], ["saigon", "ho chi minh city"],
]);
export function cityKey(text) {
  const q = plain(text ?? "").replace(/\s*,\s*/g, ",").replace(/\s+/g, " ");
  const comma = q.indexOf(",");
  if (comma < 0) return cityAliases.get(q) ?? q;
  const prefix = q.slice(0, comma);
  return (cityAliases.get(prefix) ?? prefix) + q.slice(comma);
}
let plainNames = null, citiesNamed = null;

// Regions, countries and American states whose name starts with the words typed.
export function findAreas(text) {
  const q = plain(text);
  if (q.length < 2) return [];
  const has = (name) => plain(name).startsWith(q);
  return [
    ...[...new Set(data.countries.map(([, r]) => r))].filter(has).map((region) => ({ level: "countries", name: region, region })),
    ...data.countries.filter(([c]) => has(c)).map(([country, region]) => ({ level: "cities", name: country, region, country })),
    ...data.states.filter(has).map((state) => ({ level: "cities", name: state, region: "North America", country: "United States", state })),
  ];
}

// A country by its two-letter code.
export function countryByCode(code) {
  const found = data.countries.find((c) => c[2] === code);
  return found && { country: found[0], region: found[1] };
}

// The colour of every country this month, by two-letter code.
export function countryColors() {
  return new Map(rank("countries").map((c) => [c.code, only && c.name !== only ? null : c.color]));
}

const SUBDISTRICT_RE = /\b(?:city cent(?:re|er)|arrondissement|county borough|downtown|subdistrict)\b/i;
const sibilantKey = (s) => s.replace(/[sz]h?/g, "s").replace(/ph/g, "f").replace(/ck|c(?=[aou])/g, "k").replace(/y/g, "i");

function editDistance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => i);
  let prevRow2 = null;
  for (let j = 1; j <= b.length; j++) {
    let prev = dp[0];
    const curRow = [j];
    let rowMin = j;
    for (let i = 1; i <= a.length; i++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i] + 1, curRow[i - 1] + 1, prev + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && prevRow2) {
        val = Math.min(val, prevRow2[i - 2] + 1);
      }
      prev = dp[i];
      curRow[i] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > max) return max + 1;
    prevRow2 = [...dp];
    for (let i = 0; i <= a.length; i++) dp[i] = curRow[i];
  }
  return dp[a.length];
}

// Cities whose name starts with the words typed, exact names first, then the largest.
// "paris, fr" and "paris france" also narrow by country, "portland, maine" by state.
export function findCities(text) {
  plainNames ??= data.names.map(plain);
  const countryNames = data.countries.map(([c]) => plain(c));
  const stateNames = data.states.map(plain);
  const q = cityKey(text);
  if (!q) return [];
  const hits = [];
  for (let i = 0; i < data.n; i++) {
    const name = plainNames[i];
    if (!name.startsWith(q) && !q.startsWith(name)) continue;
    const wheres = [countryNames[data.country[i]], data.state[i] ? stateNames[data.state[i] - 1] : null].filter(Boolean);
    const exact = name === q || wheres.some((w) => `${name} ${w}` === q || `${name},${w}` === q);
    if (exact || name.startsWith(q) || wheres.some((w) => `${name},${w}`.startsWith(q) || `${name} ${w}`.startsWith(q))) hits.push({ i, exact, pop: data.pop[i] });
  }
  if (!hits.length && q.length >= 5 && !q.includes(",")) {
    const qCompact = q.replace(/\s+/g, " ");
    const qSib = sibilantKey(qCompact.replace(/\s+/g, ""));
    for (let i = 0; i < data.n && data.pop[i] >= BIG_CITY; i++) {
      const name = plainNames[i];
      if (name.length < 4) continue;
      const nNoSpace = name.replace(/\s+/g, "");
      const qNoSpace = qCompact.replace(/\s+/g, "");
      const d = Math.min(editDistance(qCompact, name, 2), editDistance(qNoSpace, nNoSpace, 2));
      if (d === 1 && (qNoSpace[0] === nNoSpace[0] || qSib[0] === sibilantKey(nNoSpace)[0])) {
        hits.push({ i, exact: false, pop: data.pop[i], fuzzy: d });
      } else if (d <= 2 && qNoSpace.length >= 6 && sibilantKey(nNoSpace) === qSib) {
        hits.push({ i, exact: false, pop: data.pop[i], fuzzy: d });
      }
    }
    return hits.sort((a, b) => a.fuzzy - b.fuzzy || b.pop - a.pop).slice(0, 8);
  }
  hits.sort((a, b) => b.exact - a.exact || b.pop - a.pop);
  const top = hits[0];
  const unqualified = top?.exact && q === plainNames[top.i];
  const exactBig = hits.filter((h) => h.exact && h.pop >= 250_000);
  const seenLabels = new Set();
  return hits.filter((h) => {
    const labelKey = `${plainNames[h.i]}|${data.country[h.i]}|${data.state[h.i]}`;
    if (seenLabels.has(labelKey)) return false;
    // Drop municipal sub-districts / arrondissements / boroughs inside an already-matched parent metropolis
    if ((!h.exact || SUBDISTRICT_RE.test(data.names[h.i])) && exactBig.some((p) => p.i !== h.i && data.country[p.i] === data.country[h.i] && p.pop >= h.pop * 5 && kmBetween({ lat: data.lat[p.i], lng: data.lng[p.i] }, { lat: data.lat[h.i], lng: data.lng[h.i] }) <= 35)) {
      return false;
    }
    // On an unqualified megacity query (e.g. "shenzhen"), suppress < 10k rural village homonyms dwarfed >= 200x
    if (unqualified && top.pop >= 1_000_000 && h.i !== top.i && h.pop < 10_000 && top.pop >= h.pop * 200) {
      return false;
    }
    seenLabels.add(labelKey);
    return true;
  });
}

export function kmBetween(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// The city a place is in: the same name nearby if there is one, else the city with the
// strongest pull (people over distance squared), so an opera house in the ninth
// arrondissement is in Paris, while one in Versailles stays in Versailles.
export function cityFor(place, code = null) {
  plainNames ??= data.names.map(plain);
  const want = cityKey(place.city);
  // An exact name within 150 km always wins. Look at its namesakes
  // before considering every city in the world for every event in Plan.
  if (want) {
    if (!citiesNamed) {
      citiesNamed = new Map();
      plainNames.forEach((key, i) => {
        if (!citiesNamed.has(key)) citiesNamed.set(key, []);
        citiesNamed.get(key).push(i);
      });
    }
    let named = -1, namedKm = 150;
    for (const i of citiesNamed.get(want) ?? []) {
      if (code && codeOf(i) !== code) continue;
      const km = kmBetween(place, {lat:data.lat[i], lng:data.lng[i]});
      if (km < namedKm) { named = i; namedKm = km; }
    }
    if (named >= 0) return named;
  }
  let home = 0, pull = 0;
  for (let i = 0; i < data.n; i++) {
    if (code && codeOf(i) !== code) continue;
    const kmNorth = Math.abs(data.lat[i] - place.lat) * 111;
    if ((data.pop[i] || 1) / kmNorth ** 2 < pull) continue;
    const km = kmBetween(place, { lat: data.lat[i], lng: data.lng[i] });
    const p = (data.pop[i] || 1) / (km + 1) ** 2;
    if (p > pull) { home = i; pull = p; }
  }
  return home;
}

// Which country a spot is in, once the globe has read the borders.
let countryAt = () => null;
export const knowCountries = (at) => { countryAt = at; };
export const countryOf = (place) => countryAt(place.lat, place.lng);

// How far a city reaches from its middle, in km, if people live in it as densely as in an ordinary built-up area.
const reachOf = (i) => Math.sqrt(data.pop[i] / (Math.PI * 2000)) + 1;
// The listed city a place is really in, or -1. A great city has no claim on a place far outside it, nor across a border.
export function cityAround(place) {
  const code = countryOf(place), i = cityFor(place, code);
  if (place.city && plainNames[i] === cityKey(place.city)) return i;
  return kmBetween(place, { lat: data.lat[i], lng: data.lng[i] }) <= reachOf(i) && (!code || code === codeOf(i)) ? i : -1;
}
// The city to go by for a place: the one it is in, or else the closest one in its country.
export const sameCity = (a, b) => cityKey(a) === cityKey(b);
export function homeCity(place) {
  const i = cityAround(place);
  return i >= 0 ? i : closestCity(place, countryOf(place));
}

// The closest city, whatever its size: for the weather of a small place that isn't in the list itself.
export function closestCity(place, code = null) {
  let best = -1, least = Infinity;
  for (let i = 0; i < data.n; i++) {
    if (Math.abs(data.lat[i] - place.lat) * 111 > least || (code && codeOf(i) !== code)) continue;
    const km = kmBetween(place, { lat: data.lat[i], lng: data.lng[i] });
    if (km < least) { best = i; least = km; }
  }
  return best < 0 ? (code ? closestCity(place) : 0) : best;
}

export function bigCities() {
  const list = [];
  for (let i = 0; i < data.n && data.pop[i] >= BIG_CITY; i++) list.push(city(i)); // sorted by population
  return list;
}

// The same cities as suggestions: the largest of every country first, then every second largest, and so on.
export function cityIdeas() {
  const had = new Map();
  return bigCities().map((c) => { const turn = had.get(c.country) ?? 0; had.set(c.country, turn + 1); return { c, turn }; })
    .sort((a, b) => a.turn - b.turn).map(({ c }) => c.city);
}

// ── A city's whole year ──

// The original twenty-year averages, in 73 steps of five days. Only the open city's part is fetched.
const STEPS = 73, YEAR_BYTES = 7 * STEPS;
// Match local civil dates to the corresponding five-day ERA5 period.
export function forecastComparison(d, scored, normal) {
  let perfect = 0, nice = 0, days = 0, n = 0, delta = 0;
  d.dates.forEach((date,k) => {
    const score = scored[k]?.score;
    if (Number.isFinite(score) && ["max","min","rain","wind","cloud","humidity","model"].every(key=>Number.isFinite(d[key]?.[k]))) {
      days++;
      if (score >= 90) perfect++;
      else if (score >= 80) nice++;
    }
    const index = Math.floor((Date.UTC(2027,date.getMonth(),date.getDate()) - Date.UTC(2027,0,1))/(5*86400000));
    const usual = normal?.max?.[index];
    if (Number.isFinite(d.max[k]) && Number.isFinite(usual)) { delta += d.max[k]-usual; n++; }
  });
  return { perfect, nice, days, delta: n ? delta/n : null, compared:n };
}

export async function loadYear(i) {
  const resp = await fetch("./data/nicetime-year.bin", { headers: { Range: `bytes=${i * YEAR_BYTES}-${(i + 1) * YEAR_BYTES - 1}` } });
  if (resp.status !== 206) { resp.body?.cancel(); throw new Error(`Year unavailable (${resp.status})`); }
  const raw = new Uint8Array(await resp.arrayBuffer());
  if (raw.length !== YEAR_BYTES) throw new Error("Year incomplete");
  const read = (k, f) => Array.from(raw.subarray(k * STEPS, (k + 1) * STEPS), f);
  return {
    dates: Array.from({ length: STEPS }, (_, k) => new Date(2027, 0, 3 + k * 5)), step: 5,
    max: read(0, (v) => v / 2 - 60), min: read(1, (v) => v / 2 - 60), rain: read(2, (v) => (v / 20) ** 2),
    sun: read(3, (v) => v / 10), cloud: read(4, (v) => v / 2), humidity: read(5, (v) => v / 2), wind: read(6, (v) => v / 2),
    light: Array.from({ length: STEPS }, (_, k) => dayLength(data.lat[i], 0, 3 + k * 5)),
  };
}

// The next fifteen days, asked for only when someone opens the forecast. Same ECMWF model as the
// globe's own temperatures. Our own Open-Meteo is asked first, the public one if ours is down or empty.
const FORECASTS = [
  { url: "/api/weather/forecast", viaLookups: true, timeoutMs: 4500 },
  { url: "https://api.open-meteo.com/v1/forecast", viaLookups: false, timeoutMs: 8000 },
];
const DAILY = { max: "temperature_2m_max", min: "temperature_2m_min", rain: "precipitation_sum", sun: "sunshine_duration", light: "daylight_duration", cloud: "cloud_cover_mean", humidity: "relative_humidity_2m_mean", wind: "wind_speed_10m_max", code: "weather_code" };

// The model counts too much sun when it is cloudy. This brings its share of the daylight to what weather
// stations measure: fitted to 60 stations around the world, checked day by day on 24 others in Germany.
const measured = (share, cloud) => 0.99 * share ** 2.04 * (1 - 0.35 * cloud ** 0.92);
const byCloud = (cloud) => 0.744 * (1 - cloud ** 3.64); // without the single hours, cloud alone says more than the day's figure

export async function loadForecastFor({ lat, lng }) {
  const q = new URLSearchParams({ latitude: lat.toFixed(2), longitude: lng.toFixed(2), daily: Object.values(DAILY).join(), hourly: "sunshine_duration", models: "ecmwf_ifs025", timezone: "auto", forecast_days: "15" });
  let daily, hours, days = 0, problem;
  for (const { url, viaLookups, timeoutMs } of FORECASTS) {
    try {
      const resp = viaLookups
        ? await fetchFromLookups(`${url}?${q}`, { timeoutMs })
        : await fetch(`${url}?${q}`, { signal: AbortSignal.timeout(timeoutMs) });
      if (!resp.ok) throw new Error(`Forecast unavailable (${resp.status})`);
      const answer = await resp.json();
      ({ daily } = answer);
      // The service's own figure for a day misses hours in many time zones, so its hours are added up here.
      hours = answer.hourly?.sunshine_duration;
      if (hours) daily[DAILY.sun] = daily.time.map((_, k) => {
        const day = hours.slice(k * 24, k * 24 + 24);
        return day.length === 24 && day.every((v) => v != null) ? day.reduce((a, v) => a + v, 0) : daily[DAILY.sun][k];
      });
      days = daily.time.findLastIndex((_, k) => daily[DAILY.max][k] != null && daily[DAILY.sun][k] != null) + 1;
      if (days) break;
      throw new Error("Forecast empty");
    } catch (e) { problem = e; }
  }
  if (!days) throw problem;
  const out = { dates: daily.time.slice(0, days).map((d) => new Date(`${d}T12:00:00`)), step: 1 };
  for (const [k, name] of Object.entries(DAILY)) out[k] = daily[name].slice(0, days).map((v) => (v == null ? null : k === "sun" || k === "light" ? v / 3600 : v));
  out.model = out.sun; // the score is set to the model's hours, here and over the year
  out.sun = out.model.map((h, k) => {
    const light = out.light[k], cloud = out.cloud[k] == null ? null : out.cloud[k] / 100;
    if (h == null || !light) return h;
    return light * (hours || cloud == null ? measured(Math.min(1, h / light), cloud ?? 0) : byCloud(cloud));
  });
  return out;
}

// ── On the globe ──

// The wireframe globe has no land or sea to hide its far side, which then shows faintly instead.
export const far = { value: 1 };
const FACE = `
  varying float vFace; // 1 where the globe faces the eye, 0 at its edge, below 0 behind
  void facing(vec3 out_) { vFace = dot(normalize(normalMatrix * out_), normalize(-(modelViewMatrix * vec4(out_ * 1.2, 1.0)).xyz)); }`;
const FAR = `
  uniform float far;
  varying float vFace;
  float seen() { return mix(far, 1.0, smoothstep(0.0, 0.16, vFace)); }`;
export function fadeFar(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.far = far;
    shader.vertexShader = `${FACE}\n${shader.vertexShader}`.replace("#include <fog_vertex>", "#include <fog_vertex>\n  facing(normalize(position));");
    shader.fragmentShader = `${FAR}\n${shader.fragmentShader}`.replace("#include <opaque_fragment>", "diffuseColor.a *= seen();\n  #include <opaque_fragment>");
  };
  material.customProgramCacheKey = () => "far";
}

// Each city is a shallow round button standing on the ground, as in the first Nicetime, almost all of one
// size. There are 67,000, so each is one point whose shape is worked out per pixel.
// It is drawn over the relief, which would cut into it.
const HERE = `
  float here() { return far > 0.99 ? smoothstep(0.02, 0.12, vFace) : seen(); }`;
const ROOM = 1.45; // half the width of a point, in radii of its button
const VERTEX = `
  ${FACE}
  attribute vec3 tint;
  attribute vec3 last; // the color before the month changed
  attribute float weight;
  attribute float shown;
  uniform float scale, dense, plain, turned, grown, near;
  uniform vec4 hot;    // the city under the pointer: its direction, and how far it has risen
  uniform vec3 ids;    // hot, the one before it, chosen
  uniform vec2 rises;  // of the last two
  varying vec3 vTint;
  varying vec4 vPose;  // the image of its axis, how much of its top is seen, its height in radii
  void main() {
    vTint = mix(mix(last, tint, turned), vec3(0.012, 0.021, 0.05), plain);
    vec3 out_ = normalize(position);
    facing(out_);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;

    float id = float(gl_VertexID);
    float over = max(id == ids.x ? hot.w : 0.0, id == ids.y ? rises.x : 0.0), chosen = id == ids.z ? rises.y : 0.0;
    float t = max(0.0, 1.0 - acos(clamp(dot(out_, hot.xyz), -1.0, 1.0)) / mix(0.05, 0.2, near)); // its neighbours swell a little
    float swell = hot.w * (0.22 * pow(t, 1.55) + 0.09 * exp(-25.0 * (0.66 - t) * (0.66 - t)) * step(0.001, t));

    float up = shown * smoothstep(0.0, 1.0, grown * 1.7 - 0.7 * (1.0 - weight)); // large cities rise first
    float r = mix(0.0052, 0.0101, weight * weight) * mix(0.5, 1.0, near) * (1.0 + swell) * scale / -mv.z;
    r = max(r, dense * mix(0.8, 2.1, smoothstep(0.1, 0.42, weight))) * mix(1.0, 1.45, over) * mix(1.0, 2.1, chosen) * (1.0 - 0.3 * plain);
    gl_PointSize = 2.0 * ${ROOM} * r * up;

    vec3 n = normalize(normalMatrix * out_);
    vec2 axis = n.xy - n.z * mv.xy / mv.z;
    float c = dot(n, normalize(-mv.xyz));
    vPose = vec4(normalize(axis + vec2(0.0, 1e-5)), max(abs(c), 0.08), c > 0.0 ? up * (1.0 - plain) * (0.38 + 0.18 * over) * mix(0.25, 1.0, smoothstep(0.08, 0.55, c)) : 0.0); // flatter toward the edge of the globe
  }`;
const FRAGMENT = `
  ${FAR}
  ${HERE}
  uniform float plain;
  varying vec3 vTint;
  varying vec4 vPose;
  void main() {
    vec2 at = (gl_PointCoord - 0.5) * vec2(2.0, -2.0) * ${ROOM}, e = vPose.xy;
    float c = vPose.z, s = sqrt(1.0 - c * c), h = vPose.w * s;
    vec2 q = vec2(dot(at, vec2(e.y, -e.x)), dot(at, e)); // across its axis, and along it
    float top = length(vec2(q.x, (q.y - h) / c)), foot = length(vec2(q.x, q.y / c)), px = fwidth(at.x) * 1.2, aTop = px / c;
    float cap = 1.0 - smoothstep(1.0 - aTop, 1.0, top);
    float body = max(1.0 - smoothstep(1.0 - aTop, 1.0, foot), (1.0 - smoothstep(1.0 - px, 1.0, abs(q.x))) * step(0.0, q.y) * step(q.y, h));
    float solid = max(cap, body), a = solid * mix(0.98, 0.5, plain) * here();
    if (a < 0.01) discard;
    // Matte: the top plain, with a breath of paper in it, the side in a deeper tone of its own color
    vec3 pale = mix(vTint, vec3(0.93, 0.92, 0.89), 0.045 * (1.0 - plain)), deep = mix(vTint, vTint * vTint, 0.46);
    gl_FragColor = vec4(mix(deep, pale, max(cap, plain)), a);
    #include <colorspace_fragment>
  }`;

const still = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
let turnedAt = -1e9, grownAt = 0; // when the month last changed, and when the cities came up
const since = (t, ms) => (still?.matches ? 1 : clamp01((performance.now() - t) / ms));
const turned = () => { const t = since(turnedAt, 420); return t * t * (3 - 2 * t); };

// The city under the pointer rises, the one it left sinks back, and the chosen one stands taller.
let hot = -1, cooling = -1, chosen = -1, hotAt = 0, chosenAt = 0, coolFrom = 0;
const ease = (t) => t * t * (3 - 2 * t);
export function hover(i) {
  i ??= -1;
  if (i === hot) return;
  if (hot >= 0) { coolFrom = ease(since(hotAt, 160)); cooling = hot; }
  hot = i;
  hotAt = performance.now();
}
const toward = new THREE.Vector4();

let mapMarks;
export function showMapMarks(visible) {
  if (mapMarks) mapMarks.visible = visible;
}

export function createCities(globeGroup) {
  if (points) return;
  mapMarks = new THREE.Group();
  globeGroup.add(mapMarks);
  const n = data.n;
  const position = new Float32Array(n * 3), weight = new Float32Array(n);
  unit = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = i * 3; // largest first, so that no small one is hidden under them
    const s = computeSurfacePosition(city(i));
    s.position.toArray(position, k);
    s.normal.toArray(unit, i * 3);
    weight[i] = clamp01((Math.log10(data.pop[i] || 1) - 3.7) / 3.6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("weight", new THREE.BufferAttribute(weight, 1));
  geometry.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geometry.setAttribute("last", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geometry.setAttribute("shown", new THREE.BufferAttribute(new Float32Array(n), 1));
  points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, depthTest: false,
    uniforms: { scale: { value: 1 }, dense: { value: 1 }, near: { value: 1 }, plain: { value: 0 }, turned: { value: 1 }, grown: { value: 1 },
      hot: { value: toward }, ids: { value: new THREE.Vector3(-1, -1, -1) }, rises: { value: new THREE.Vector2() }, far },
  }));
  points.renderOrder = 3;
  points.onBeforeRender = (renderer, _scene, camera) => {
    const height = renderer.domElement.height; // device pixels
    const u = points.material.uniforms;
    u.scale.value = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    u.dense.value = renderer.getPixelRatio();
    u.near.value = clamp01((camera.position.length() / 1.2 - 1.3) / 1.6); // smaller as you come down, as they were
    u.turned.value = turned();
    const rise = ease(since(hotAt, 160)), o = (hot >= 0 ? hot : cooling) * 3;
    if (o >= 0) toward.set(unit[o], unit[o + 1], unit[o + 2], hot >= 0 ? rise : coolFrom * (1 - rise));
    u.ids.value.set(hot >= 0 ? hot : cooling, hot >= 0 ? cooling : -1, chosen);
    u.rises.value.set(coolFrom * (1 - rise), ease(since(chosenAt, 260)));
    u.grown.value = since(grownAt, 900);
  };
  mapMarks.add(points);
  pickShown();

  marker = new THREE.Mesh(
    new THREE.RingGeometry(0.0168, 0.0186, 64),
    new THREE.MeshBasicMaterial({ color: 0x18243a, side: THREE.DoubleSide, forceSinglePass: true, depthTest: false, transparent: true })
  );
  marker.renderOrder = 5;
  marker.visible = false;
  mapMarks.add(marker);

  // Rings that open slowly around the nicest cities.
  rings = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    vertexShader: RING_VERTEX, fragmentShader: RING_FRAGMENT, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms: { time: { value: 0 }, far },
  }), 90);
  rings.count = 0;
  rings.frustumCulled = false;
  rings.renderOrder = 2.5; // under the dots, so each comes out from its own
  rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(270), 3);
  rings.onBeforeRender = () => { rings.material.uniforms.time.value = still?.matches ? 1.4 : performance.now() / 1000; };
  mapMarks.add(rings);
}

const RING_VERTEX = `
  ${FACE}
  uniform float time;
  varying vec2 vAt;
  varying vec3 vTint;
  varying float vAge;
  void main() {
    vAt = uv * 2.0 - 1.0;
    vTint = instanceColor;
    facing(normalize(instanceMatrix[3].xyz));
    vAge = fract(time / 3.2 + float(gl_InstanceID) * 0.381966);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }`;
const RING_FRAGMENT = `
  ${FAR}
  ${HERE}
  varying vec2 vAt;
  varying vec3 vTint;
  varying float vAge;
  void main() {
    float d = length(vAt), a = 0.0;
    for (int k = 0; k < 2; k++) { // two soft waves, half a turn apart
      float t = fract(vAge + 0.5 * float(k)), off = (d - 0.1 - 0.78 * t) / 0.085;
      a += exp(-off * off) * (1.0 - t) * smoothstep(0.0, 0.15, t) * 0.34;
    }
    if (a < 0.01) discard;
    gl_FragColor = vec4(vTint, a * here());
    #include <colorspace_fragment>
  }`;

const FACING = new THREE.Vector3(0, 0, 1);
export function ring(list) {
  if (!rings) return;
  // The nicest first, and none whose ring would run into that of a nicer one
  const kept = [], apart = Math.cos(0.075);
  for (const i of list) {
    if (kept.length === 90) break;
    const o = i * 3;
    if (kept.every((j) => unit[o] * unit[j * 3] + unit[o + 1] * unit[j * 3 + 1] + unit[o + 2] * unit[j * 3 + 2] < apart)) kept.push(i);
  }
  rings.count = kept.length;
  const m = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3(0.116, 0.116, 0.116);
  kept.forEach((i, k) => {
    const { position, normal } = computeSurfacePosition(city(i));
    rings.setMatrixAt(k, m.compose(position.addScaledVector(normal, 0.002), turn.setFromUnitVectors(FACING, normal), size));
    const [r, g, b] = nicenessColor(scores[i], usual(i, month).day);
    rings.setColorAt(k, linear.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace));
  });
  rings.instanceMatrix.needsUpdate = true;
  rings.instanceColor.needsUpdate = true;
}

// Coloured by niceness, or plain when the dots are only there to be picked.
export function showCities(on, { plain = false } = {}) {
  if (!points) return;
  if (on && !points.visible) grownAt = performance.now();
  points.visible = on;
  if (!on || plain) rings.count = 0;
  points.material.uniforms.plain.value = plain ? 1 : 0;
}

// A ring around the chosen place, or none.
export function mark(place) {
  if (!marker) return;
  let at = -1;
  if (place && points.visible && !points.material.uniforms.plain.value) at = data.lat.findIndex((lat, i) => lat === place.lat && data.lng[i] === place.lng && isShown(i));
  if (at !== chosen) { chosen = at; chosenAt = performance.now(); }
  marker.visible = place != null && at < 0; // a city shown as a button stands out by itself
  if (!marker.visible) return;
  const { position, normal } = computeSurfacePosition(place);
  marker.position.copy(position).addScaledVector(normal, 0.002);
  marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
}

const linear = new THREE.Color();
export function setMonth(m) {
  if (m === month && scores) return false;
  month = m;
  paint();
  return true;
}

// Show one country's cities alone, or all of them.
export function showOnly(country) {
  if (country === only) return;
  only = country;
  pickShown();
}

// The globe shows the ranked cities, 100,000 people and up in the United States and 200,000 elsewhere.
// `on` adds the smaller places everywhere, `country` in one country.
export function showEvery(on, country = null) {
  if (on === every && country === whole) return;
  every = on;
  whole = country;
  pickShown();
}

function isShown(i) {
  const c = data.countries[data.country[i]][0];
  return (!only || c === only) && (every || data.ranked[i] === 1 || c === whole);
}

function pickShown() {
  const shown = points?.geometry.attributes.shown;
  if (!shown) return;
  for (let i = 0; i < data.n; i++) shown.array[i] = isShown(i) ? 1 : 0;
  shown.needsUpdate = true;
}

// A touch of paper in the color, as Nicetime had it; yellow keeps more of its own.
function softened([r, g, b]) {
  const yellow = r > 225 && g > 160 && b < 130, t = yellow ? 0.05 : 0.14, to = yellow ? [255, 232, 108] : [235, 241, 248];
  return mix([r, g, b], to, t);
}

function paint() {
  scores ??= new Float32Array(data.n);
  const { tint, last } = points?.geometry.attributes ?? {};
  if (tint) { // from wherever the last change had got to
    const t = turned(), a = tint.array, b = last.array;
    for (let i = 0; i < a.length; i++) b[i] += (a[i] - b[i]) * t;
    last.needsUpdate = true;
    turnedAt = points.visible ? performance.now() : -1e9;
  }
  for (let i = 0; i < data.n; i++) {
    const w = usual(i, month);
    scores[i] = niceness(w);
    if (!tint) continue;
    const [r, g, b] = softened(nicenessColor(scores[i], w.day, w.wet)), k = i * 3;
    linear.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).toArray(tint.array, k);
  }
  if (tint) tint.needsUpdate = true;
}

// Where on the globe a ray lands, or null when it misses.
export function pointAt(raycaster, globeGroup) {
  const ray = raycaster.ray.clone().applyMatrix4(globeGroup.matrixWorld.clone().invert());
  const at = ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1.203), new THREE.Vector3());
  if (!at) return null;
  at.normalize();
  return { lat: (Math.asin(at.y) * 180) / Math.PI, lng: (-Math.atan2(at.z, at.x) * 180) / Math.PI };
}

// What a click can reach on the globe: a direction, and how close to it counts.
function reach(raycaster, globeGroup, camera, heightPx, reachPx) {
  const ray = raycaster.ray.clone().applyMatrix4(globeGroup.matrixWorld.clone().invert());
  const radius = new THREE.Vector3().fromBufferAttribute(points.geometry.attributes.position, data.n - 1).length();
  const at = ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), radius), new THREE.Vector3());
  if (!at) return null;
  const perPx = (2 * (camera.position.length() - radius) * Math.tan((camera.fov * Math.PI) / 360)) / heightPx;
  return { at: at.normalize(), cos: Math.cos((reachPx * perPx) / radius) };
}

// The largest city within a fingertip of the click, or null.
export function pickCity(raycaster, globeGroup, camera, heightPx, reachPx = 12) {
  const r = reach(raycaster, globeGroup, camera, heightPx, reachPx);
  if (!r) return null;
  for (let i = 0; i < data.n; i++) { // largest first
    if (!isShown(i)) continue;
    if (unit[i * 3] * r.at.x + unit[i * 3 + 1] * r.at.y + unit[i * 3 + 2] * r.at.z >= r.cos) return i;
  }
  return null;
}

// The place in the list closest to the click, within a fingertip, or null.
export function pickPlace(list, raycaster, globeGroup, camera, heightPx, reachPx = 16) {
  const r = reach(raycaster, globeGroup, camera, heightPx, reachPx);
  if (!r) return null;
  let best = null, bestCos = r.cos;
  for (const p of list) {
    const cos = computeSurfacePosition(p).normal.dot(r.at);
    if (cos >= bestCos) { best = p; bestCos = cos; }
  }
  return best;
}
