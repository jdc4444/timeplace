// Traffic from cities that count it in the street and let everyone read it. Each counter says how full and how fast its
// street is, and is matched to the street it stands on. For this moment the city itself is asked. For any other hour the
// averages of that hour are used, which the pipeline collects (scripts/keep-traffic.mjs).
import { CITIES } from "./counters.js?v=2028.72";
import { kept } from "./keep.js?v=2028.72";

const METERS = 111320, RAD = Math.PI / 180;
const within = ([lat, lng], [s, w, n, e]) => lat > s && lat < n && lng > w && lng < e;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const text = (shelf, url) => url ? kept(shelf, url, () => fetch(url, { signal: AbortSignal.timeout(12000), cache: "no-store" })).then((r) => { if (!r.ok) throw new Error(`No counts (${r.status})`); return r.text(); }) : "";
const usual = new Map();
const hoursOf = (id) => {
  if (!usual.has(id)) usual.set(id, fetch(`./data/traffic-hours/${id}.json`).then((r) => r.ok ? r.json() : null).then((d) => {
    if (!d) return null;
    const bytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
    return { posts: d.posts, full: bytes(d.full), pace: bytes(d.pace) };
  }).catch(() => { usual.delete(id); return null; }));
  return usual.get(id);
};
async function listAt(id, city, slot) {
  if (slot === "now") return city.read(...await Promise.all([text(`traffic-${id}`, city.url), text("counters", city.posts)]));
  const d = await hoursOf(id);
  return d?.posts.flatMap(([lat, lng, turn], i) => { const k = i * 48 + slot; return d.full[k] === 255 ? [] : [{ lat, lng, turn, full: d.full[k] / 200, pace: d.pace[k] / 160 }]; }) ?? [];
}

/** Readings for the streets of a city, "now" or at an hour (0 to 23 on a working day, 24 to 47 at a weekend): `near(route, way, at)` is the closest one on that street, or null. */
export async function readings(center, routes, slot = "now") {
  const [id, city] = Object.entries(CITIES).find(([, c]) => within(center, c.box)) ?? [];
  if (!city) return null;
  const list = await listAt(id, city, slot), kx = METERS * Math.cos(center[0] * RAD), cells = new Map(), key = (x, y) => `${Math.floor(x / 60)},${Math.floor(y / 60)}`;
  for (const d of list) {
    d.x = (d.lng - center[1]) * kx; d.y = (d.lat - center[0]) * METERS;
    const k = key(d.x, d.y); cells.has(k) ? cells.get(k).push(d) : cells.set(k, [d]);
  }
  if (!list.length) return null;
  const on = new Map();
  for (const r of routes) {
    const found = new Map();
    let run = 0;
    r.points.slice(1).forEach((b, i) => {
      const a = r.points[i], l = r.lengths[i] || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
      for (let d = 0; d <= l; d += 40) {
        const x = a.x + ux * d, y = a.y + uy * d;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of cells.get(key(x + i * 60, y + j * 60)) ?? []) {
          const along = (p.x - a.x) * ux + (p.y - a.y) * uy, off = Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux);
          if (along < -15 || along > l + 15 || off > 28 || found.get(p)?.off <= off) continue;
          // Which way it counts, where that is known: a compass bearing
          const way = Number.isFinite(p.turn) ? Math.sign(Math.sin(p.turn * RAD) * ux + Math.cos(p.turn * RAD) * uy) : 0;
          found.set(p, { off, way, at: run + clamp(along, 0, l), p });
        }
      }
      run += l;
    });
    if (found.size) on.set(r.route, [...found.values()]);
  }
  const mean = list.length ? list.reduce((n, d) => n + d.full, 0) / list.length : null;
  return {
    name: city.name, href: city.href, counters: list.length, streets: on.size, mean,
    near(r, way, at) {
      let best = null, least = 700;
      for (const f of on.get(r?.route) ?? []) { const far = Math.abs(f.at - at); if (far < least && (!f.way || f.way === way)) { least = far; best = f.p; } }
      return best;
    },
  };
}
