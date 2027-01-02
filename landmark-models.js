// Landmarks with a shape of their own, set into whichever 3D city is drawn round them: one that OpenCities hosts or one made
// here (live-city.js). They are written as OpenCities writes its models, so its light, weather and night fall on them too.
// Each stands in data/landmarks/, made by scripts/landmarks/. `index.json` says where, and what has to make way for it.
const HOME = "./data/landmarks/", M = 111320, RAD = Math.PI / 180;
const hosted = /* @hosted */ null;
let index = null;
const listed = () => index ??= fetch(HOME + "index.json", { signal: AbortSignal.timeout(3500) }).then((r) => { if (!r.ok) throw new Error("No landmarks"); return r.json(); }).catch(() => { index = null; return []; });
export const prepareLandmarkIndex = listed;
const flat = (center, [lat, lng]) => [(lng - center[1]) * M * Math.cos(center[0] * RAD) * 2, (lat - center[0]) * M * 2]; // half meters, as the engine counts

/** The landmarks within a map, from its middle and how far it reaches in meters. */
export async function landmarksIn(lat, lng, reach) {
  return (await listed()).filter(({ at }) => { const [x, y] = flat([lat, lng], at); return Math.max(Math.abs(x), Math.abs(y)) < (reach - 150) * 2; });
}
/** Whether one of them stands at a spot, which then deserves our map even in open country. */
export const landmarkAt = async (lat, lng) => (await listed()).some(({ at, far = 400 }) => { const [x, y] = flat([lat, lng], at); return Math.hypot(x, y) < far * 2; });
/** Where no tree may grow for them: their outlines and the bare ground round them, in half meters from the middle of a map. */
export async function treeless(center, reach = 2400) {
  return (await landmarksIn(center[0], center[1], reach)).flatMap((mark) => {
    const [x, y] = flat(center, mark.at), rings = cleared(mark, center);
    if (mark.bare) rings.push(Array.from({ length: 32 }, (_, i) => [x + mark.bare * 2 * Math.cos(i * Math.PI / 16), y + mark.bare * 2 * Math.sin(i * Math.PI / 16)]).flat());
    return rings;
  });
}
const shapes = new Map();
function shapeOf(id) {
  if (!shapes.has(id)) shapes.set(id, fetch(`${HOME}${id}.gz`).then((r) => { if (!r.ok) throw new Error(id + ": " + r.status); return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json(); }).catch((e) => { shapes.delete(id); throw e; }));
  return shapes.get(id);
}
/** Finer heights round a landmark that is land itself, made by scripts/landmarks/land.py: takes meters east and north of it, gives meters above the sea, or null past its edge. */
async function landOf({ id, land: [half, n, low] }) {
  const r = await fetch(`${HOME}${id}-land.gz`);
  if (!r.ok) throw new Error(id + ": " + r.status);
  const bytes = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), v = new Int32Array(n * n), cell = (2 * half) / (n - 1);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const d = bytes[k] + bytes[n * n + k] * 256; v[k] = (i && j ? v[k - 1] + v[k - n] - v[k - n - 1] : i ? v[k - 1] : j ? v[k - n] : 0) + (d % 2 ? -(d + 1) / 2 : d / 2); }
  return Object.assign((e, o) => {
    const c = (e + half) / cell, r = (half - o) / cell, i = Math.min(n - 2, Math.floor(c)), j = Math.min(n - 2, Math.floor(r)), a = c - i, b = r - j, k = j * n + i;
    return c < 0 || r < 0 || c > n - 1 || r > n - 1 ? null : low + ((v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + n] * (1 - a) + v[k + n + 1] * a) * b) / 5;
  }, { half, cell });
}
const inRing = (q, x, y) => { let odd = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > y) !== (q[j + 1] > y) && x < ((q[j] - q[i]) * (y - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) odd = !odd; return odd; };
/** What has to make way, as rings of half meters round the middle of the map. */
const cleared = (mark, center) => mark.clear.map((ring) => ring.flatMap((at) => flat(center, at)));
/** Whether a building's outline stands where a landmark goes: its middle, or most of its corners. */
export function inTheWay(rings, outline) {
  let x = 0, y = 0;
  const n = outline.length / 2;
  for (let i = 0; i < outline.length; i += 2) { x += outline[i] / n; y += outline[i + 1] / n; }
  return rings.some((ring) => { if (inRing(ring, x, y)) return true; let inside = 0; for (let i = 0; i < outline.length; i += 2) if (inRing(ring, outline[i], outline[i + 1])) inside++; return inside > n * .6; });
}
/** A shape as the engine reads it. `ground` takes half meters and gives meters above the map's zero; without it all stands on `foot`. */
function placed({ corners, faces, fine = 1 }, mark, center, foot, ground) {
  const [x, y] = flat(center, mark.at).map((v) => Math.round(v * 5)), street = Math.round(foot * 10), out = new Array(corners.length), sum = [0, 0, 0], last = [0, 0, 0];
  for (let i = 0; i < corners.length; i += 3) {
    for (let j = 0; j < 3; j++) sum[j] += corners[i + j];
    const e = sum[0] / fine + x, n = sum[2] / fine + y, z = sum[1] / fine;
    // Its lowest corners reach into the ground, so nothing floats on a slope
    const up = mark.drape && ground ? Math.round(ground(e / 5, n / 5) * 10) + z : z > 3 ? street + z : Math.min(street, ground ? Math.round(ground(e / 5, n / 5) * 10) : street - 20) - 15;
    out[i] = e - last[0]; out[i + 1] = up - last[1]; out[i + 2] = n - last[2];
    last[0] = e; last[1] = up; last[2] = n;
  }
  return { name: mark.name, id: 0, hollow: true, foot: street, corners: out, faces };
}
/** For a map made here: its landmarks in place, and the outlines that make way for them. */
export async function landmarksFor(center, reach) {
  const found = await Promise.all((await landmarksIn(...center, reach)).map(async (mark) => { const [shape, land] = await Promise.all([mark.bald ? null : shapeOf(mark.id).catch(() => null), mark.land ? landOf(mark).catch(() => null) : null]); return { mark, shape, land }; }));
  return found.filter((f) => f.shape || f.land).map(({ mark, shape, land }) => ({
    land, falls: land ? (mark.falls ?? []).map(([tall, ...path]) => ["", tall, 0, ...path.map((v, i) => Math.round(v * 2 + flat(center, mark.at)[i % 2]))]) : [],
    mark, rings: cleared(mark, center), spot: flat(center, mark.at),
    foot: (ground) => ground(...flat(center, mark.at)) + (mark.lift ?? 0),
    stand(ground) { return shape && placed(shape, mark, center, this.foot(ground), ground); },
  }));
}

// ---- Cities that OpenCities hosts ----
const SITE = "https://opencities.dev/places/", FILES = "https://maps.opencities.dev/";
const squares = new Map();
const again = (body) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
// The camera reads the same manifest the renderer asks for moments later.
// Hand it off once, only after a fresh GET, and never share cancellation.
const openings = new Map();
/** Lets a hosted city through with our landmarks in it, or null when the request is none of ours. `real` is the browser's own fetch. */
export function withLandmarks(url, options, real) {
  if (url.startsWith(FILES)) {
    const own = squares.get(url.split("?")[0]);
    return own ? real(url, { ...options, integrity: undefined }).then(async (r) => (r.ok ? again(await r.json().then((rows) => { for (const change of own.values()) change(rows); return rows; })) : r)) : null;
  }
  const id = url.startsWith(SITE) && url.match(/places\/([^?]+)\/place\.json/)?.[1];
  if (!id) return null;
  if (options?.swPassive) return null;
  const opening = openings.get(url);
  if (!options?.swRetry && !options?.swBackdrop && opening?.url === url && performance.now() - opening.start < 3500 &&
      (!options?.method || options.method === "GET") && !options?.headers && !options?.integrity) {
    const { response } = opening;
    openings.delete(url);
    return response.then((copy) => {
      options?.signal?.throwIfAborted();
      return copy ?? withLandmarks(url, { ...options, swRetry: true }, real);
    });
  }
  // A failed model leaves its original buildings alone. Other models still load.
  const marks = (hosted ? Promise.resolve(hosted) : listed()).then(async list => {
    const ready = await Promise.allSettled(list.filter(m => m.city === id)
      .map(async mark => ({ mark, shape: await shapeOf(mark.id) })));
    return ready.filter(item => item.status === "fulfilled").map(item => item.value);
  });
  const result = real(url, options).then(async r => {
    if (!r.ok) return r;
    const place = await r.clone().json();
    options?.swBase?.(place, id);
    const ready = await marks;
    if (!ready.length) return r;
    try { for (const [n, { mark, shape }] of ready.entries()) settle(place, mark, shape, 900000 + n); } catch (e) { console.warn("Landmark:", e.message); }
    return again(place);
  });
  if (options?.swBackdrop) {
    const response = result.then(r => r.ok ? r.clone() : null).catch(() => null);
    const entry = { url, start: performance.now(), response };
    openings.set(url, entry);
    setTimeout(() => { if (openings.get(url) === entry) openings.delete(url); }, 3500);
  }
  return result;
}
function settle(place, mark, shape, number) {
  const rings = cleared(mark, place.center), model = placed(shape, mark, place.center, mark.foot ?? 0), box = [Infinity, Infinity, -Infinity, -Infinity], [x, y] = flat(place.center, mark.at);
  for (const ring of rings) for (let i = 0; i < ring.length; i += 2) { box[0] = Math.min(box[0], ring[i]); box[1] = Math.min(box[1], ring[i + 1]); box[2] = Math.max(box[2], ring[i]); box[3] = Math.max(box[3], ring[i + 1]); }
  let size = [0, 0, 0], at = [0, 0, 0];
  for (let i = 0; i < model.corners.length; i++) { at[i % 3] += model.corners[i]; if (i % 3 === 1) size[1] = Math.max(size[1], at[1]); }
  const meets = place.squares.spots.filter(({ box: b }) => b[0] <= box[2] && b[2] >= box[0] && b[1] <= box[3] && b[3] >= box[1]);
  const middle = ({ box: b }) => Math.hypot((b[0] + b[2]) / 2 - x, (b[1] + b[3]) / 2 - y), host = (meets.length ? meets : place.squares.spots).slice().sort((a, b) => middle(a) - middle(b))[0];
  for (const spot of new Set([host, ...meets])) {
    delete spot.steps; delete spot.packed; delete spot.integrity; // only its plain form can be changed here
    if (spot === host) { spot.box = [Math.min(spot.box[0], box[0]), Math.min(spot.box[1], box[1]), Math.max(spot.box[2], box[2]), Math.max(spot.box[3], box[3])]; spot.high = Math.ceil(Math.max(spot.high, size[1] / 10)); }
    const key = `${place.files}/squares/${place.squares.made}/${spot.key}.json`;
    if (!squares.has(key)) squares.set(key, new Map());
    squares.get(key).set(mark.id, (rows) => {
      const stays = (from) => (row) => !inTheWay(rings, row.slice(from));
      const gone = new Set();
      rows.b = rows.b.filter(stays(3));
      for (const k of ["p", "t"]) rows[k] = (rows[k] ?? []).filter((row) => { const ok = stays(10)(row); if (!ok) gone.add(row[8]); return ok; });
      if (rows.x) rows.x = rows.x.filter(([n]) => !gone.has(n));
      if (rows.m) rows.m = rows.m.filter(([n, m]) => { if (n >= 900000) return true; const line = []; let e = 0, o = 0; for (let i = 0; i < m.corners.length; i += 3) { e += m.corners[i]; o += m.corners[i + 2]; line.push(e / 5, o / 5); } return !inTheWay(rings, line); });
      if (spot === host) (rows.m ??= []).push([number, model]);
    });
  }
}
/** How to look at a landmark of our own: its view, and the ground it stands on in the map it is seen in. Null for any other. */
export async function landmarkView(name, place) {
  const mark = name && place ? (hosted && !place.live ? hosted : await listed()).find((m) => m.view && (m.name === name || m.also?.[name])) : null;
  const foot = mark && (place.live ? place.feet?.[mark.id] : mark.city === place.id ? mark.foot ?? 0 : null);
  return foot == null ? null : { view: mark.also?.[name] ?? mark.view, at: mark.at, foot };
}
/** Who made the landmarks at a spot, for the line of credit in the corner of the map. */
export const makersAt = async (lat, lng) => (await listed()).filter(({ at, by }) => { const [x, y] = flat([lat, lng], at); return by && Math.hypot(x, y) < 2400; }).map(({ name, by, href, terms }) => ({ name: `${name} by ${by}${terms ? ` (${terms})` : ""}`, href }));
