// What the traffic counters say, kept hour by hour, so that the map knows how a street usually runs at any time.
//   node scripts/keep-traffic.mjs collect <folder>   one reading of every city, added to what the folder holds
//   node scripts/keep-traffic.mjs publish <folder>   writes data/traffic-hours/<city>.json for the site, once a week
// The first runs every hour (.github/workflows/keep-traffic.yml), the second with the forecast (refresh-forecast.yml).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { join } from "node:path";
import { CITIES } from "../counters.js";

const [, , what, folder] = process.argv, SLOTS = 48; // 24 hours of a working day, then 24 of a weekend
if (!["collect", "publish"].includes(what) || !folder) throw new Error("collect or publish, and a folder");
mkdirSync(folder, { recursive: true });
const fileOf = (city) => join(folder, `${city}.json.gz`);
const load = (city) => existsSync(fileOf(city)) ? JSON.parse(gunzipSync(readFileSync(fileOf(city)))) : { posts: {} };
const text = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.text(); };
export const slotAt = (date, zone) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(date).map((x) => [x.type, x.value]));
  return Number(p.hour) + (/Sat|Sun/.test(p.weekday) ? 24 : 0);
};
const round = (v) => Math.round(v * 1000) / 1000;

async function collect(city, rule) {
  const [page, posts] = await Promise.all([rule.url, rule.posts].map((u) => u ? text(u) : "")), list = rule.read(page, posts);
  if (list.length < 100) throw new Error(`only ${list.length} counters`);
  const state = load(city), slot = slotAt(new Date(), rule.zone);
  for (const { id, lat, lng, turn, full, pace } of list) {
    const one = state.posts[id] ??= { full: Array(SLOTS).fill(null), pace: Array(SLOTS).fill(null), times: Array(SLOTS).fill(0) };
    Object.assign(one, { lat: +lat.toFixed(5), lng: +lng.toFixed(5), turn });
    // An average in which the last weeks count most, so that it follows the seasons
    const n = Math.min(40, ++one.times[slot]);
    one.full[slot] = round((one.full[slot] ?? full) + (full - (one.full[slot] ?? full)) / n);
    one.pace[slot] = round((one.pace[slot] ?? pace) + (pace - (one.pace[slot] ?? pace)) / n);
  }
  state.last = new Date().toISOString();
  writeFileSync(fileOf(city), gzipSync(JSON.stringify(state)));
  return `${list.length} counters, hour ${slot}`;
}
function publish(city) {
  const state = load(city), posts = Object.entries(state.posts), to = `data/traffic-hours/${city}.json`;
  const filled = new Set(posts.flatMap(([, p]) => p.times.flatMap((n, i) => n ? [i] : [])));
  if (filled.size < SLOTS) return `waits: ${filled.size} of ${SLOTS} hours seen`; // a working day and a weekend, whole
  const before = existsSync(to) ? JSON.parse(readFileSync(to)).made : 0;
  if (Date.now() - Date.parse(before || 0) < 6.5 * 864e5) return "is younger than a week";
  const pack = (key, by) => Buffer.from(posts.flatMap(([, p]) => p[key].map((v) => v == null ? 255 : Math.min(254, Math.round(v * by))))).toString("base64");
  mkdirSync("data/traffic-hours", { recursive: true });
  writeFileSync(to, JSON.stringify({ made: new Date().toISOString(), posts: posts.map(([, p]) => p.turn == null ? [p.lat, p.lng] : [p.lat, p.lng, p.turn]), full: pack("full", 200), pace: pack("pace", 160) }));
  return `written, ${posts.length} counters`;
}
// One city that does not answer must not stop the other
const done = await Promise.allSettled(Object.entries(CITIES).map(async ([city, rule]) => console.log(city, what === "collect" ? await collect(city, rule) : publish(city))));
for (const r of done) if (r.status === "rejected") console.log("::warning::" + r.reason.message);
if (done.every((r) => r.status === "rejected")) process.exit(1);
