import { shapeLandmarks } from "./live-landmarks.js?v=2028.47";
import { inTheWay, landmarkAt, landmarksFor, withLandmarks } from "./landmark-models.js?v=2028.62";
// A 3D city for any spot on Earth that OpenCities hasn't reached yet, made in the browser while the page opens.
// Streets, buildings, water and woods come from OpenStreetMap through OpenFreeMap's tiles, the heights of the land from
// the open Terrain Tiles. They are written the way OpenCities writes its own places, so its engine draws both alike.
const TILES = "https://tiles.openfreemap.org/planet", LAND = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const REACH = 2000, ZOOM = 14, UP = 12, FAR = 20000, RAD = Math.PI / 180, M = 111320;
const MAX_TILE_LAT = Math.atan(Math.sinh(Math.PI)) / RAD;
export const HOME = "https://live.small-world.invalid/places"; // never asked over the network: `answer` stands in for it

// ---- Vector tiles: the small part of the format that is needed ----
function reader(bytes) {
  let at = 0;
  const int = () => { let v = 0, s = 1, b; do { b = bytes[at++]; v += (b & 127) * s; s *= 128; } while (b > 127); return v; };
  return {
    int, get more() { return at < bytes.length; },
    bytes() { const n = int(); return bytes.subarray(at, at += n); },
    skip(kind) { if (kind === 0) int(); else if (kind === 1) at += 8; else if (kind === 2) at += int(); else at += 4; },
    double() { at += 8; return new DataView(bytes.buffer, bytes.byteOffset + at - 8, 8).getFloat64(0, true); },
    float() { at += 4; return new DataView(bytes.buffer, bytes.byteOffset + at - 4, 4).getFloat32(0, true); },
  };
}
const text = new TextDecoder(), zig = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
function each(bytes, on) { const r = reader(bytes); while (r.more) { const k = r.int(); if (!on[k >> 3]) r.skip(k & 7); else on[k >> 3](r); } }
function valueOf(bytes) {
  let v = null;
  each(bytes, { 1: (r) => { v = text.decode(r.bytes()); }, 2: (r) => { v = r.float(); }, 3: (r) => { v = r.double(); }, 4: (r) => { v = r.int(); }, 5: (r) => { v = r.int(); }, 6: (r) => { v = zig(r.int()); }, 7: (r) => { v = !!r.int(); } });
  return v;
}
export function decode(bytes, wanted) {
  const out = {};
  each(bytes, { 3: (r) => {
    const layer = r.bytes(), features = [], keys = [], values = [];
    let name = "", extent = 4096;
    each(layer, { 1: (q) => { name = text.decode(q.bytes()); }, 2: (q) => features.push(q.bytes()), 3: (q) => keys.push(text.decode(q.bytes())), 4: (q) => values.push(q.bytes()), 5: (q) => { extent = q.int(); } });
    if (!wanted.has(name)) return;
    const known = [];
    out[name] = features.map((f) => {
      const tags = {}, lines = [];
      let type = 0;
      each(f, {
        2: (q) => { const list = reader(q.bytes()); while (list.more) { const k = list.int(), v = list.int(); tags[keys[k]] = known[v] ??= valueOf(values[v]); } },
        3: (q) => { type = q.int(); },
        4: (q) => {
          const g = reader(q.bytes());
          let x = 0, y = 0, line = null;
          while (g.more) {
            const c = g.int(), times = c >> 3;
            if ((c & 7) === 7) continue; // a ring closes by itself
            for (let n = 0; n < times; n++) {
              x += zig(g.int()); y += zig(g.int());
              if ((c & 7) === 1) lines.push(line = []);
              line.push([x / extent, y / extent]);
            }
          }
        },
      });
      return { type, tags, lines };
    });
  } });
  return out;
}

// ---- Shapes ----
const area = (ring) => { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]; return a / 2; };
/** A ring cut to a box. */
function clip(ring, x0, y0, x1, y1) {
  for (const [axis, edge, more] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const out = [], inside = (p) => (p[axis] - edge) * more >= 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j], b = ring[i];
      if (inside(a) !== inside(b)) { const t = (edge - a[axis]) / (b[axis] - a[axis]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      if (inside(b)) out.push(b);
    }
    if (out.length < 3) return [];
    ring = out;
  }
  return ring;
}
/** The pieces of a line within a box. */
function cut(line, x0, y0, x1, y1) {
  const out = [];
  let now = null;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], d = [b[0] - a[0], b[1] - a[1]];
    let s = 0, e = 1;
    for (const [p, q] of [[-d[0], a[0] - x0], [d[0], x1 - a[0]], [-d[1], a[1] - y0], [d[1], y1 - a[1]]]) {
      if (p === 0) { if (q < 0) s = 2; } else if (p < 0) s = Math.max(s, q / p); else e = Math.min(e, q / p);
    }
    if (s >= e) { now = null; continue; }
    const at = (t) => [a[0] + d[0] * t, a[1] + d[1] * t];
    if (!now || s > 0) out.push(now = [at(s)]);
    now.push(at(e));
    if (e < 1) now = null;
  }
  return out;
}
const inRing = (ring, x, y) => { let odd = false; for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if ((ring[i + 1] > y) !== (ring[j + 1] > y) && x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) odd = !odd; return odd; };
/** The same number for the same spot, so a city looks alike on every visit. */
const chance = (x, y, n = 0) => { const v = Math.sin(x * 12.9898 + y * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };

const WIDE = { motorway: 12, trunk: 12, primary: 11, secondary: 11, tertiary: 9, minor: 6, busway: 7, service: 4, track: 3, path: 1.6 };
const STYLE = { gb: "london", ie: "london", jp: "tokyo", tw: "tokyo", fr: "bordeaux", be: "warsaw", pt: "portugal", sg: "singapore", hk: "hong-kong", pl: "warsaw", de: "prague", at: "prague", cz: "prague", sk: "prague", hu: "prague", ch: "prague", si: "prague", hr: "portugal", it: "stockholm", es: "bordeaux", gr: "portugal", se: "stockholm", no: "stockholm", dk: "stockholm", fi: "turku", ee: "turku", br: "rio", np: "nepal", th: "central-thailand", ae: "dubai", sa: "dubai", qa: "dubai", om: "dubai", eg: "dubai", jo: "dubai", ma: "dubai", tn: "dubai", dz: "dubai", ly: "dubai", iq: "dubai", ir: "dubai", kw: "dubai", bh: "dubai", sd: "dubai", mr: "dubai" };

const OLDER = new Set("de at ch cz sk hu pl si hr it es pt fr be nl gb dk se ee lv lt ro".split(" "));
const DRY = new Set("eg mx in pk ir iq jo il ma dz tn ly sd ne td ml mr na bw er dj so af uz tm".split(" "));
const worldAt = (lat, lng, n) => [((lng + 180) / 360) * n, ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * n];
const spotAt = (x, y, n) => [Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / RAD, (x / n) * 360 - 180];
const ok = (r) => { if (!r.ok) throw new Error(`${new URL(r.url).host}: ${r.status}`); return r; };
let source = null;
export const tileUrl = () => source ??= fetch(TILES).then(ok).then((r) => r.json()).then((d) => d.tiles[0]).catch((e) => { source = null; throw e; });
if (typeof document !== "undefined") (window.requestIdleCallback ?? setTimeout)(() => { keptSpots(); tileUrl().catch(() => {}); }); // its address is known by the time a town is wanted
const WANTED = new Set(["building", "transportation", "water", "landcover", "landuse", "park", "poi"]);

/** Heights of the land, on a grid of `across` by `across` from the northwest, in meters. */
async function heights(lat, lng, half, across, signal, zoom = UP, soft = 2) {
  const n = 2 ** zoom, kx = M * Math.cos(lat * RAD), cell = (2 * half) / (across - 1), images = new Map();
  const at = (i, j) => worldAt(lat + (half - j * cell) / M, lng + (i * cell - half) / kx, n);
  const [x0, y0] = at(0, 0), [x1, y1] = at(across - 1, across - 1), jobs = [];
  for (let x = Math.floor(x0); x <= x1; x++) for (let y = Math.max(0, Math.floor(y0)); y <= y1 && y < n; y++) jobs.push(
    fetch(`${LAND}/${zoom}/${((x % n) + n) % n}/${y}.png`, { signal }).then(ok).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" })).then((b) => {
      const pen = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
      pen.drawImage(b, 0, 0); b.close();
      images.set(`${x},${y}`, pen.getImageData(0, 0, 256, 256).data);
    }));
  await Promise.all(jobs);
  const pixel = (px, py) => { const d = images.get(`${Math.floor(px / 256)},${Math.floor(py / 256)}`), k = (((py % 256) + 256) % 256 * 256 + ((px % 256) + 256) % 256) * 4; return d ? d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768 : null; };
  const up = new Float32Array(across * across);
  for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
    const [x, y] = at(i, j), px = x * 256 - .5, py = y * 256 - .5, a = Math.floor(px), b = Math.floor(py), u = px - a, v = py - b;
    const q = [pixel(a, b), pixel(a + 1, b), pixel(a, b + 1), pixel(a + 1, b + 1)], any = q.find((h) => h !== null) ?? 0, [c, d, e, f] = q.map((h) => h ?? any);
    up[j * across + i] = (c * (1 - u) + d * u) * (1 - v) + (e * (1 - u) + f * u) * v;
  }
  // Single wrong heights, mostly over the sea, stand far above everything round them
  const was = up.slice();
  for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
    const near = [];
    for (let b = Math.max(0, j - 2); b <= Math.min(across - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(across - 1, i + 2); a++) near.push(was[b * across + a]);
    near.sort((a, b) => a - b);
    const usual = near[near.length >> 1];
    if (was[j * across + i] > usual + Math.max(60, 1.6 * (2 * half) / (across - 1))) up[j * across + i] = usual;
  }
  // A survey from space has roofs and treetops in it. Two soft passes take out what isn't land.
  for (let pass = 0; pass < soft; pass++) { const was = up.slice(); for (let j = 1; j < across - 1; j++) for (let i = 1; i < across - 1; i++) { const k = j * across + i; up[k] = (was[k] * 4 + (was[k - 1] + was[k + 1] + was[k - across] + was[k + across]) * 2 + was[k - across - 1] + was[k - across + 1] + was[k + across - 1] + was[k + across + 1]) / 16; } }
  return up;
}

// The land of the site's own places is kept with the site, as the heights below were once read: see scripts/build-land.mjs
const KEPT = "./data/land/", HALF = REACH + 50, ACROSS = 141, MIDDLE = 20, STEP = (2 * HALF) / MIDDLE, RING = Math.ceil((FAR - HALF) / STEP), WIDE_GRID = MIDDLE + 2 * RING + 1;
let kept = null;
const keptSpots = () => kept ??= fetch(KEPT + "index.json").then(ok).then((r) => r.json()).catch(() => { kept = null; return []; });
export const landName = (lat, lng) => `${lat.toFixed(4)}_${lng.toFixed(4)}.gz`;
/** The land of a spot and the country round it, from its source. */
export const surveyLand = (lat, lng, signal) => Promise.all([heights(lat, lng, HALF, ACROSS, signal), heights(lat, lng, HALF + RING * STEP, WIDE_GRID, signal, 9, 0)]); // the country round it is seen and never visited
const FINE = [[ACROSS, 5], [WIDE_GRID, .5]]; // points along a side and steps in a meter, near by and far off
// What a height is likely to be after those west, north and northwest of it. Only the difference is written down.
const likely = (v, i, j, n) => (i && j ? v[j * n + i - 1] + v[j * n + i - n] - v[j * n + i - n - 1] : i ? v[j * n + i - 1] : j ? v[j * n + i - n] : 0);
/** Both as small whole numbers, all their low bytes before all their high ones. No land is lower than 450 m below the sea: the source has false pits there. */
export function packLand(both) {
  const all = [];
  both.forEach((heights, k) => {
    const [n, fine] = FINE[k], v = Array.from(heights, (h) => Math.round(Math.max(h, -450) * fine));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = v[j * n + i] - likely(v, i, j, n); all.push(d < 0 ? -2 * d - 1 : 2 * d); }
  });
  return Uint8Array.from([...all.map((d) => d & 255), ...all.map((d) => d >> 8)]);
}
export function unpackLand(bytes) {
  const half = bytes.length / 2;
  if (half !== FINE[0][0] ** 2 + FINE[1][0] ** 2) throw new Error("Kept land has another size");
  let at = 0;
  return FINE.map(([n, fine]) => {
    const v = new Int32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, at++) { const d = bytes[at] + bytes[half + at] * 256; v[j * n + i] = likely(v, i, j, n) + (d % 2 ? -(d + 1) / 2 : d / 2); }
    return Float32Array.from(v, (h) => h / fine);
  });
}
async function keptLand(lat, lng, signal) {
  const body = await fetch(KEPT + landName(lat, lng), { signal }).then(ok).then((r) => new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return unpackLand(new Uint8Array(body));
}
/** The land of a map with the finer heights of one landmark laid into it, which fade into the rest toward their edge. */
function finer(up, { land, spot }) {
  const n = Math.round((2 * HALF) / land.cell) + 1, out = new Float32Array(n * n), step = (ACROSS - 1) / (n - 1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = Math.min(ACROSS - 2, Math.floor(i * step)), b = Math.min(ACROSS - 2, Math.floor(j * step)), u = i * step - a, v = j * step - b, k = b * ACROSS + a, usual = (up[k] * (1 - u) + up[k + 1] * u) * (1 - v) + (up[k + ACROSS] * (1 - u) + up[k + ACROSS + 1] * u) * v;
    const e = -HALF + i * land.cell - spot[0] / 2, o = HALF - j * land.cell - spot[1] / 2, own = land(e, o), share = Math.min(1, Math.max(0, (land.half - Math.max(Math.abs(e), Math.abs(o))) / 160));
    out[j * n + i] = own === null ? usual : usual + (own - usual) * share;
  }
  return out;
}
const landOf = async (lat, lng, saved, signal) => {
  if (saved) try { return await keptLand(lat, lng, signal); } catch { /* ask its source */ }
  return surveyLand(lat, lng, signal).catch(() => [null, null]);
};

async function vectorTiles(tiles, focus, n, signal) {
  const url = await tileUrl();
  signal?.throwIfAborted();
  const [x, y] = focus;
  // Use the distance to the tile bounds so a subject on a seam gets both sides.
  const distance = ([tx, ty]) => Math.hypot(Math.max(tx - x, x - tx - 1, 0), Math.max(ty - y, y - ty - 1, 0));
  const queue = tiles.map((tile, index) => ({ tile, index, distance: distance(tile) }));
  queue.sort((a, b) => a.distance - b.distance);
  const parts = new Array(tiles.length);
  await Promise.all(queue.map(async ({ tile: [tx, ty], index, distance }) => {
    const address = url.replace("{z}", ZOOM).replace("{x}", ((tx % n) + n) % n).replace("{y}", ty);
    const response = await fetch(address, { signal, priority: distance < .35 ? "high" : "auto" }).then(ok);
    const bytes = await response.arrayBuffer();
    signal?.throwIfAborted();
    // Keep scene assembly deterministic when request order or transit times differ.
    parts[index] = [tx, ty, decode(new Uint8Array(bytes), WANTED)];
  }));
  return parts;
}

export async function make({ lat, lng, country, name, saved, force = false, opening }, id, signal) {
  // These tiles end before the poles. Let the regional view handle those coordinates.
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > MAX_TILE_LAT || Math.abs(lng) > 180) return null;
  const n = 2 ** ZOOM, kx = M * Math.cos(lat * RAD), edge = REACH * 2, rim = edge + 100;
  // Half meters from the center, east and north, as the engine counts
  const flat = (x, y) => { const [la, ln] = spotAt(x, y, n); return [(ln - lng) * kx * 2, (la - lat) * M * 2]; };
  const [x0, y0] = worldAt(lat + (REACH + 50) / M, lng - (REACH + 50) / kx, n), [x1, y1] = worldAt(lat - (REACH + 50) / M, lng + (REACH + 50) / kx, n), tiles = [];
  for (let x = Math.floor(x0); x <= x1; x++) for (let y = Math.max(0, Math.floor(y0)); y <= y1 && y < n; y++) tiles.push([x, y]);
  let across = ACROSS;
  const half = HALF, ring = RING, wide = WIDE_GRID, outer = half + ring * STEP;
  const land = landOf(lat, lng, saved, signal), own = landmarksFor([lat, lng], REACH), famous = landmarkAt(lat, lng); // asked for at once and waited for last
  const focus = worldAt(...(opening ?? [lat, lng]), n);
  const center = worldAt(lat, lng, n)[0];
  // Keep the focus in the same wrapped world as the tiles.
  focus[0] += Math.round((center - focus[0]) / n) * n;
  const parts = await vectorTiles(tiles, focus, n, signal);
  const scene = { reach: REACH, buildings: [], stadiums: [], parts: [], roads: [], green: [], fields: [], water: [], land: [], piers: [], sand: [], islands: [], decks: [], deckColors: [], oneWay: [] }, woods = [], parks = [];
  const round = (ring) => { const out = []; for (const [x, y] of ring) { const a = Math.round(x), b = Math.round(y); if (a !== out.at(-2) || b !== out.at(-1)) out.push(a, b); } return out; };
  let sea = false;
  const bridges = [], wholes = [], marks = [];
  for (const [tx, ty, t] of parts) {
    /** Rings of an area in half meters, outer ones first turned counterclockwise, each within this tile and the map. */
    const rings = (f, whole) => f.lines.map((line) => {
      const inner = area(line) < 0; // y runs south in a tile, so an outer ring counts as positive
      let ring = line;
      if (whole) {
        const c = line.reduce((s, p) => [s[0] + p[0] / line.length, s[1] + p[1] / line.length], [0, 0]), fits = line.every(([x, y]) => x > -.015 && x < 1.015 && y > -.015 && y < 1.015);
        if (fits) { if (c[0] < 0 || c[0] >= 1 || c[1] < 0 || c[1] >= 1) return null; } else ring = clip(line, 0, 0, 1, 1);
      } else ring = clip(line, 0, 0, 1, 1);
      if (ring.length < 3) return null;
      ring = ring.map(([x, y]) => flat(tx + x, ty + y));
      if (whole) { if (ring.some(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) > edge)) return null; } else ring = clip(ring, -rim, -rim, rim, rim);
      if (ring.length < 3) return null;
      if (area(ring) < 0) ring.reverse();
      return { inner, ring: round(ring) };
    }).filter((r) => r && r.ring.length >= 6);
    for (const f of t.building ?? []) {
      if (f.type !== 3) continue;
      if (f.tags.hide_3d) { for (const { inner, ring } of rings(f, true)) if (!inner) wholes.push(ring); continue; }
      const tall = Math.max(2.5, Number(f.tags.render_height) || 5), base = Number(f.tags.render_min_height) || 0;
      for (const { inner, ring } of rings(f, true)) {
        if (inner) continue;
        if (base > 0) scene.parts.push([tall * 2, base * 2, 0, 0, 0, 0, f.tags.colour?.startsWith("#") ? f.tags.colour : "", "", scene.parts.length + 1, 0, ...ring]);
        else scene.buildings.push([0, Math.round(tall * 2), ...ring]);
      }
    }
    for (const f of t.poi ?? []) {
      const { class: kind, subclass, name } = f.tags, [x, y] = f.lines[0]?.[0] ?? [-1, -1];
      if ((kind === "place_of_worship" || kind === "castle" || (subclass === "townhall" && OLDER.has(country))) && x >= 0 && x < 1 && y >= 0 && y < 1) marks.push([...flat(tx + x, ty + y), kind, subclass, name]);
    }
    for (const f of t.water ?? []) if (f.type === 3 && f.tags.brunnel !== "tunnel") for (const { inner, ring } of rings(f)) { (inner ? scene.islands : scene.water).push(ring); if (f.tags.class === "ocean") sea = true; }
    for (const f of t.landcover ?? []) if (f.type === 3) for (const { inner, ring } of rings(f)) {
      if (inner) continue;
      const k = f.tags.class;
      if (k === "wood") { scene.green.push(ring); woods.push(ring); } else if (k === "grass" || k === "wetland") scene.green.push(ring);
      else if (k === "farmland") scene.fields.push([Math.floor(chance(ring[0], ring[1]) * 3), ...ring]); else if (k === "sand") scene.sand.push(ring);
    }
    for (const f of t.park ?? []) if (f.type === 3 && !/national|protected|reserve/.test(f.tags.class ?? "") && (!DRY.has(country) || /park|garden/.test(f.tags.class ?? ""))) for (const { inner, ring } of rings(f)) if (!inner) { scene.green.push(ring); parks.push(ring); }
    for (const f of t.landuse ?? []) if (f.type === 3 && /^(cemetery|pitch|playground|garden)$/.test(f.tags.class) && !(f.tags.class === "cemetery" && DRY.has(country))) for (const { inner, ring } of rings(f)) if (!inner) scene.green.push(ring);
    for (const f of t.transportation ?? []) {
      const { class: kind, brunnel, ramp, oneway } = f.tags, width = ramp ? 7 : WIDE[kind];
      if (f.type !== 2 || !width || brunnel === "tunnel") continue;
      for (const line of f.lines) for (const inTile of cut(line, 0, 0, 1, 1)) for (const piece of cut(inTile.map(([x, y]) => flat(tx + x, ty + y)), -edge, -edge, edge, edge)) {
        const points = round(oneway === -1 ? piece.reverse() : piece);
        if (points.length < 4) continue;
        if (brunnel === "bridge") bridges.push([width, points]); else { if (oneway) scene.oneWay.push(scene.roads.length); scene.roads.push([width, ...points]); }
      }
    }
  }
  if (!(await famous) && !housed(scene, force)) return null; // open country, or a town whose houses nobody has mapped yet: the page has a better picture of that
  const shaped = shapeLandmarks({ buildings: scene.buildings, parts: scene.parts, outlines: wholes, marks, country, south: lat < 17 });
  Object.assign(scene, { buildings: shaped.buildings, parts: shaped.parts });
  // A landmark with a shape of its own stands in place of the plain blocks there
  const grand = await own, taken = grand.flatMap((g) => g.rings), open = grand.filter((g) => g.mark.bare).map((g) => [...g.spot, g.mark.bare * 2]), dry = grand.some((g) => g.mark.dry);
  if (taken.length) {
    scene.buildings = scene.buildings.filter((b) => !inTheWay(taken, b.slice(2)));
    scene.parts = scene.parts.filter((b) => !inTheWay(taken, b.slice(10)));
  }
  // Between the mapped woods and fields of open country lies grass, unless the land is dry
  const built = scene.buildings.reduce((sum, [, , ...q]) => { let a = 0; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) a += q[j] * q[i + 1] - q[i] * q[j + 1]; return sum + Math.abs(a) / 8; }, 0) / (2 * REACH) ** 2;
  if (dry) { scene.green.length = woods.length = parks.length = 0; }
  if (!dry && built < .07 && STYLE[country] !== "dubai" && !DRY.has(country)) scene.green.unshift([-rim, -rim, rim, -rim, rim, rim, -rim, rim]);
  delete scene.oneWay; // its form differs; cars keep to both sides until it is written
  // Trees where the map has woods and parks, and none in a building or on a street
  const trees = [], side = 1600, grid = new Uint8Array(side * side), cellAt = (x, y) => (Math.round(y / 6) + side / 2) * side + Math.round(x / 6) + side / 2, key = (x, y) => `${Math.floor(x / 60)},${Math.floor(y / 60)}`;
  const mark = (x, y, r) => { for (let a = x - r; a <= x + r; a += 6) for (let b = y - r; b <= y + r; b += 6) { grid[cellAt(a, b)] = 1; } };
  for (const [width, ...p] of scene.roads) for (let i = 2; i < p.length; i += 2) { const d = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]), m = Math.ceil(d / 6); for (let s = 0; s <= m; s++) mark(p[i - 2] + ((p[i] - p[i - 2]) * s) / m, p[i - 1] + ((p[i + 1] - p[i - 1]) * s) / m, width); }
  const homes = new Map();
  for (const r of [...scene.buildings.map((b) => b.slice(2)), ...shaped.footprints]) { const k = key(r[0], r[1]); homes.has(k) ? homes.get(k).push(r) : homes.set(k, [r]); }
  const free = (x, y) => { if (grid[cellAt(x, y)] || taken.some((r) => inRing(r, x, y)) || open.some(([a, b, r]) => Math.hypot(x - a, y - b) < r)) return false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const r of homes.get(key(x + a * 60, y + b * 60)) ?? []) if (inRing(r, x, y)) return false; return true; };
  const lakes = scene.water.map((r) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < r.length; i += 2) { b[0] = Math.min(b[0], r[i]); b[1] = Math.min(b[1], r[i + 1]); b[2] = Math.max(b[2], r[i]); b[3] = Math.max(b[3], r[i + 1]); } return [b, r]; });
  const wet = (x, y) => lakes.some(([b, r]) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inRing(r, x, y)) && !scene.islands.some((r) => inRing(r, x, y));
  const sizeOf = (q) => { let a = 0; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) a += q[j] * q[i + 1] - q[i] * q[j + 1]; return Math.abs(a) / 2; };
  const between = Math.max(20, Math.ceil(Math.sqrt(woods.reduce((n, q) => n + sizeOf(q), 0) / 26000)));
  for (const [list, step] of [[woods, between], [parks, 44]]) for (const ring of list) {
    let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < ring.length; i += 2) { a = Math.min(a, ring[i]); b = Math.min(b, ring[i + 1]); c = Math.max(c, ring[i]); d = Math.max(d, ring[i + 1]); }
    for (let x = Math.ceil(a / step) * step; x < c; x += step) for (let y = Math.ceil(b / step) * step; y < d; y += step) {
      const px = Math.round(x + (chance(x, y) - .5) * step * .9), py = Math.round(y + (chance(x, y, 1) - .5) * step * .9);
      if (trees.length < 120000 && inRing(ring, px, py) && free(px, py) && !wet(px, py)) trees.push(px, py, Math.round(70 + chance(x, y, 2) * 80));
    }
  }
  let [up, around] = await land;
  const fine = up && grand.find((g) => g.land);
  if (fine) { up = finer(up, fine); across = Math.sqrt(up.length); }
  if (!up) for (const [width, points] of bridges) scene.roads.push([width, ...points]);
  let level = () => 0;
  if (up) {
    let low = Infinity, high = -Infinity;
    // The sea can also lie only beyond the edge. Polders are low too, but not this low.
    if (around?.reduce((n, h) => n + (h < -8), 0) > wide * wide * .03) sea = true;
    if (sea) up.forEach((h, i) => { up[i] = Math.max(h, 0); });
    // Where the survey took a bridge or a rock for a hill, the ground goes down to what lies round it
    for (const { mark, spot } of grand) if (mark.shave) {
      const cell = (2 * half) / (across - 1), c = (spot[0] / 2 + half) / cell, r = (half - spot[1] / 2) / cell, far = mark.shave / cell, was = up.slice();
      let sum = 0;
      for (let k = 0; k < 24; k++) sum += was[Math.round(r + far * Math.sin(k * Math.PI / 12)) * across + Math.round(c + far * Math.cos(k * Math.PI / 12))] / 24;
      for (let j = Math.max(0, Math.floor(r - far)); j <= Math.min(across - 1, r + far); j++) for (let i = Math.max(0, Math.floor(c - far)); i <= Math.min(across - 1, c + far); i++) if (Math.hypot(i - c, j - r) < far) up[j * across + i] = Math.min(up[j * across + i], sum);
    }
    // A church cut down into the rock: level ground round it, with a pit in the middle
    for (const { mark, spot } of grand) if (mark.pit) {
      const cell = (2 * half) / (across - 1), c = Math.round((spot[0] / 2 + half) / cell), r = Math.round((half - spot[1] / 2) / cell), near = [];
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) near.push([(r + j) * across + c + i, Math.hypot(i, j)]);
      const flat = near.filter(([, far]) => far < 2).reduce((sum, [k], _, all) => sum + up[k] / all.length, 0);
      for (const [k, far] of near) if (far < 3.2) up[k] = flat - (far < 1.6 ? mark.pit : 0);
    }
    for (const h of up) { low = Math.min(low, h); high = Math.max(high, h); }
    low = Math.round(low * 10) / 10;
    let was = 0;
    scene.hills = { half, across, low, steps: Array.from(up, (h) => { const v = Math.round((h - low) * 10), s = v - was; was = v; return s; }) };
    scene.land.push([-2 * half, -2 * half, 2 * half, -2 * half, 2 * half, 2 * half, -2 * half, 2 * half]);
    scene.inland = !sea;
    if (around) {
      let last = 0;
      scene.beyond = { half: outer, across: wide, ring, bare: true, steps: Array.from(around, (h) => { const v = Math.round(((sea ? Math.max(h, 0) : h) - low) * 10), s = v - last; last = v; return s; }) };
    }
    const cell = (2 * half) / (across - 1), ground = (x, y) => { const c = Math.max(0, Math.min(across - 1.001, (x / 2 + half) / cell)), r = Math.max(0, Math.min(across - 1.001, (half - y / 2) / cell)), i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j, k = j * across + i; return (up[k] * (1 - u) + up[k + 1] * u) * (1 - v) + (up[k + across] * (1 - u) + up[k + across + 1] * u) * v - low; };
    level = ground;
    for (const [width, p] of bridges) {
      const a = ground(p[0], p[1]), b = ground(p.at(-2), p.at(-1)), far = [0];
      for (let i = 2; i < p.length; i += 2) far.push(far.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
      const long = far.at(-1) || 1, deck = [width];
      for (let i = 0; i < p.length; i += 2) { const t = far[i / 2] / long; deck.push(p[i], p[i + 1], Math.round((Math.max(a + (b - a) * t, ground(p[i], p[i + 1])) + .4 + Math.min(5, long / 40) * Math.sin(Math.PI * t)) * 20) / 10); }
      scene.decks.push(deck); scene.deckColors.push("");
    }
  }
  if (grand.length) scene.models = grand.map((g) => g.stand(level)).filter(Boolean);
  if (fine?.falls.length) scene.falls = fine.falls;
  if (!scene.sand.length) delete scene.sand;
  if (!scene.fields.length) delete scene.fields;
  const place = {
    id, name, region: "", country: "", names: {}, kind: "city", center: [lat, lng], reach: REACH, population: null, style: fine?.mark.style ?? STYLE[country] ?? "city", ...(fine?.mark.look && { look: fine.mark.look }), ...(fine?.mark.rock && { rock: fine.mark.rock }), maintainers: [], landmarks: [],
    counts: { drawn: scene.buildings.length, named: shaped.count }, view: { at: [lat, lng], facing: 20, distance: 900, rise: .4 },
    sources: [{ name: "OpenStreetMap contributors", license: "ODbL-1.0", url: "https://www.openstreetmap.org/copyright", used: "Buildings, streets, water, woods" }, { name: "OpenFreeMap © OpenMapTiles", license: "ODbL-1.0", url: "https://openfreemap.org", used: "Map tiles" }, { name: "Terrain Tiles", license: "Various open licenses", url: "https://github.com/tilezen/joerd/blob/master/docs/attribution.md", used: "Ground heights" }],
  };
  const shapes = JSON.stringify(scene);
  outlines.set(id, URL.createObjectURL(new Blob([shapes], { type: "application/json" })));
  return { low: scene.hills?.low ?? 0, feet: Object.fromEntries(grand.map((g) => [g.mark.id, g.foot(level)])), "place.json": JSON.stringify(place), "scene.json": shapes, "trees.bin": new Int16Array(trees).buffer };
}

// ---- The engine asks for files, so a made place answers like a server ----
const made = new Map(), outlines = new Map();
/** The beaches round a spot, for a city whose own map has none. Rings in half meters from `center`, as the engine counts. */
export async function sandsNear([lat, lng], [x, y], half) {
  const n = 2 ** ZOOM, kx = M * Math.cos(lat * RAD), only = new Set(["landcover"]), tiles = [];
  const [x0, y0] = worldAt(lat + (y + half) / M, lng + (x - half) / kx, n), [x1, y1] = worldAt(lat + (y - half) / M, lng + (x + half) / kx, n), url = await tileUrl();
  for (let i = Math.floor(x0); i <= x1; i++) for (let j = Math.floor(y0); j <= y1; j++) tiles.push([i, j]);
  return (await Promise.all(tiles.map(async ([i, j]) => {
    const r = await fetch(url.replace("{z}", ZOOM).replace("{x}", ((i % n) + n) % n).replace("{y}", j), { signal: AbortSignal.timeout(6000) }).then(ok), t = decode(new Uint8Array(await r.arrayBuffer()), only);
    return (t.landcover ?? []).filter((f) => f.type === 3 && f.tags.class === "sand").flatMap((f) => f.lines.filter((line) => area(line) > 0).map((line) => clip(line, 0, 0, 1, 1)).filter((ring) => ring.length > 2)
      .map((ring) => ring.flatMap(([a, b]) => { const [la, ln] = spotAt(i + a, j + b, n); return [(ln - lng) * kx * 2, (la - lat) * M * 2]; })));
  }))).flat();
}
/** Where the outlines of a made place can be read from, also by a worker, or null for any other place. */
export const liveShapes = (id) => outlines.get(id) ?? null;
const forget = (id) => { made.delete(id); if (outlines.has(id)) URL.revokeObjectURL(outlines.get(id)); outlines.delete(id); };
let listening = false;
/** From here on the page's requests for a city pass by this file. */
export function listen() {
  if (listening) return;
  listening = true;
  if (typeof window === "undefined") return; // no page to serve, as in the tests
  const real = window.fetch;
  window.fetch = function (input, options) {
    const url = typeof input === "string" ? input : input?.url ?? String(input);
    if (!url.startsWith(HOME)) return withLandmarks(url, options, (...asked) => real.apply(this, asked)) ?? real.apply(this, arguments);
    if (url.includes("/surfaces.webp")) return real.call(this, "https://opencities.dev/places/surfaces.webp", options); // the walls all its cities share
    const [country, spot, file] = url.slice(HOME.length + 1).split("?")[0].split("/");
    return (made.get(`${country}/${spot}`) ?? Promise.resolve(null)).then((files) => {
      if (options?.signal?.aborted) throw new DOMException("Flight cancelled", "AbortError");
      const body = files?.[file];
      return body ? new Response(body, { headers: { "Content-Type": file.endsWith(".json") ? "application/json" : "application/octet-stream" } }) : new Response("", { status: 404 });
    });
  };
}

/** How many buildings stand within 700 m, and the share of its streets that have one beside them. */
function homesIn({ buildings, parts, roads }) {
  const near = new Set(), cell = 50, far = 1400;
  let count = 0;
  for (const [list, from] of [[buildings, 2], [parts, 10]]) for (const b of list) {
    if (Math.hypot(b[from], b[from + 1]) > far + 100) continue;
    if (from === 2) count++;
    for (let i = from, j = b.length - 2; i < b.length; j = i, i += 2) {
      const n = Math.ceil(Math.hypot(b[i] - b[j], b[i + 1] - b[j + 1]) / cell) || 1;
      for (let k = 0; k < n; k++) near.add(`${Math.floor((b[j] + ((b[i] - b[j]) * k) / n) / cell)},${Math.floor((b[j + 1] + ((b[i + 1] - b[j + 1]) * k) / n) / cell)}`);
    }
  }
  let all = 0, lined = 0;
  for (const [width, ...p] of roads) if (width >= 6 && width < 12) for (let i = 2; i < p.length; i += 2) {
    const n = Math.ceil(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 40);
    for (let k = 0; k < n; k++) {
      const x = p[i - 2] + ((p[i] - p[i - 2]) * k) / n, y = p[i - 1] + ((p[i + 1] - p[i - 1]) * k) / n;
      if (Math.hypot(x, y) > far) continue;
      const a = Math.floor(x / cell), b = Math.floor(y / cell);
      all++;
      seek: for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (near.has(`${a + u},${b + v}`)) { lined++; break seek; }
    }
  }
  return { count, lined: all ? lined / all : 1 };
}
// Looking around a random point, a place is only built into a city when enough houses stand close and most
// of its streets are lined with them — below that it is open country, better shown by the photo. But when a
// SPECIFIC landmark was opened, those town tests are the wrong question: a stadium carries its own view with
// barely a street lined (Allianz Arena draws beautifully from ~90 buildings), while the only real failure is
// a spot with nothing to draw at all (open desert or sea). So a named landmark builds wherever there is a
// real cluster to render; only a near-empty spot falls back to the flat footprints or the photo.
const housed = (scene, force = false) => { const { count, lined } = homesIn(scene); return force ? count >= 60 : (count >= 500 && lined >= .88); };

/** A place round a spot, as `detailedAt` gives them, or null in open country. `country` is its two letters. */
export async function liveAt({ lat, lng, country = "xx", name = "", force = false }) {
  listen();
  // Spots close together share one city, so a walk from one to the next doesn't build it again. Only a city that
  // was actually built is shared: a spot that came back empty before (too sparse when it was asked without force) is
  // left to be tried again, so opening its own landmark can build it where merely passing through would not.
  for (const [id, m] of made) if (m.at && Math.abs(m.at[0] - lat) * M < REACH * .4 && Math.abs(m.at[1] - lng) * M * Math.cos(lat * RAD) < REACH * .4) {
    const built = await m;
    if (built) return { id, name: m.label, lat: m.at[0], lng: m.at[1], reach: REACH, live: true, low: built.low, feet: built.feet };
    forget(id);
  }
  // A place of the site is built round the middle its land was kept for
  let saved = false, least = REACH * .4;
  for (const [a, b] of await keptSpots()) {
    const far = Math.max(Math.abs(a - lat), Math.abs(b - lng) * Math.cos(lat * RAD)) * M;
    if (far < least) { least = far; saved = [a, b]; }
  }
  const opening = [lat, lng];
  if (saved) [lat, lng] = saved;
  const id = `${country}/live_${lat.toFixed(4)}_${lng.toFixed(4)}`.replace(/\./g, "-"), job = make({ lat, lng, country, name, saved, force, opening }, id, AbortSignal.timeout(9000));
  job.at = [lat, lng]; job.label = name;
  made.set(id, job);
  if (made.size > 4) forget(made.keys().next().value);
  try { const built = await job; if (!built) { forget(id); return null; } return { id, name, lat, lng, reach: REACH, live: true, low: built.low, feet: built.feet }; } catch (e) { forget(id); console.warn("Live city:", e.message); return null; }
}
