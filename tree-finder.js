// Finds every tree round a place, anywhere on Earth, off the page's own thread. Meta and the World Resources Institute
// measured how high the plants stand on each 1.2 meters of land (Canopy Height Maps v2, CC BY 4.0). Each treetop in it
// becomes one tree: where it stands, how tall it is and how high the ground is there. Source Cooperative's copy can be
// read in small squares of 512 points. Streets, buildings and water come from the city's own map.
const MAP = "https://data.source.coop/tge-labs/meta-chm-v2/chm/", SIDE = 512, EACH = 64, ZOOM = 16, METERS = 111320, RAD = Math.PI / 180;
const HEAD = 36000, LIST = 4 * EACH * EACH; // the start of a file says where its squares lie and how long each is
const heads = new Map(), cities = new Map();
const ok = (r) => { if (!r.ok) throw new Error(`Trees: ${r.status}`); return r; };
const json = (url) => fetch(url).then(ok).then((r) => r.json());

// Each square is asked for once: first as soon as the city is asked for, then when its trees are wanted
const squares = new Map();
function heights(x, y) {
  const key = `${x},${y}`;
  if (!squares.has(key)) squares.set(key, read(x, y).catch((e) => { squares.delete(key); throw e; }));
  return squares.get(key);
}
async function read(x, y) {
  let name = "";
  for (let i = 9; i >= 0; i--) name += ((x >> 6 >> i) & 1) + 2 * ((y >> 6 >> i) & 1);
  const url = `${MAP}${name}.tif`;
  // A file that isn't there is open sea
  if (!heads.has(url)) heads.set(url, fetch(url, { headers: { Range: `bytes=0-${HEAD - 1}` } }).then((r) => r.status === 404 ? null : ok(r).arrayBuffer()).then((b) => {
    if (!b) return null;
    const v = new DataView(b), tag = (at) => v.getUint16(at, true);
    // Only the one form these files have: squares of 512, packed with deflate, one byte a point
    if (tag(0) !== 0x4949 || tag(2) !== 42) throw new Error("Another kind of file");
    const at = v.getUint32(4, true), all = {};
    for (let i = 0; i < tag(at); i++) { const p = at + 2 + i * 12; all[tag(p)] = tag(p + 2) === 3 ? tag(p + 8) : v.getUint32(p + 8, true); }
    if (all[259] !== 8 || all[258] !== 8 || all[322] !== SIDE || (all[317] ?? 1) !== 1 || !(all[324] + LIST <= b.byteLength && all[325] + LIST <= b.byteLength)) throw new Error("Another kind of file");
    return { v, places: all[324], sizes: all[325] };
  }).catch((e) => { heads.delete(url); throw e; }));
  const head = await heads.get(url);
  if (!head) return null;
  const k = ((y % EACH) * EACH + (x % EACH)) * 4, from = head.v.getUint32(head.places + k, true), size = head.v.getUint32(head.sizes + k, true);
  if (size < 600) return null; // nothing grows in it
  // Without no-store the browser waits for one piece of a file before it asks for the next
  const body = await fetch(url, { cache: "no-store", headers: { Range: `bytes=${from}-${from + size - 1}` } }).then(ok).then((r) => r.arrayBuffer());
  const out = new Uint8Array(await new Response(new Blob([body]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  if (out.length !== SIDE * SIDE) throw new Error("Another kind of square");
  return out;
}

// Corners are kept as changes from the one before
const undo = (rows, from, by = 1) => { let x = 0, y = 0; for (const r of rows) for (let i = from; i + 1 < r.length; i += 2) { r[i] = (x += r[i]) / by; r[i + 1] = (y += r[i + 1]) / by; } return rows; };
const boxed = (from) => (row) => {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (let i = from; i + 1 < row.length; i += 2) { const x = row[i], y = row[i + 1]; if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return { row, from, w, s, e, n };
};
function open(data) {
  const from = { green: 0, fields: 1, water: 0, roads: 1 };
  for (const name of data.packed ?? []) undo(data[name], from[name]);
  const all = (name, at = 0) => (data[name] ?? []).map(boxed(at)), h = data.hills;
  let up = null;
  if (h) { let sum = 0; up = Float32Array.from(h.steps, (s) => (sum += s) / 10); }
  return {
    roads: all("roads", 1), water: all("water"), islands: all("islands"), pitches: all("stadiums", 1), land: data.inland ? [] : all("land"),
    homes: [...(data.buildings ?? []).map(boxed(2)), ...(data.parts ?? []).map(boxed(10))],
    ground(x, z) {
      if (!h) return 0;
      const n = h.across, cell = (2 * h.half) / (n - 1), c = Math.min(n - 1.001, Math.max(0, (x + h.half) / cell)), r = Math.min(n - 1.001, Math.max(0, (z + h.half) / cell));
      const i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j, k = j * n + i, [a, b, d, e] = [up[k], up[k + 1], up[k + n], up[k + n + 1]];
      return u + v <= 1 ? a + (b - a) * u + (d - a) * v : e + (d - e) * (1 - u) + (b - e) * (1 - v);
    },
  };
}
const homesOf = (rows) => ["b", "p", "t"].flatMap((name) => {
  const from = name === "b" ? 3 : 10, list = rows[name] ?? [];
  return (rows.packed?.includes(name) ? undo(list, from, rows.fine?.includes(name) ? 100 : 1) : list).map(boxed(from));
});

const grid = (x, z) => Math.floor(x / 8) * 65536 + Math.floor(z / 8);
/** Whether a tree already stands so close that two crowns would be one. A surveyed tree keeps its whole crown to itself. */
function taken(stood, x, z, room) {
  const reach = Math.max(2, Math.ceil(room / 8));
  for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) for (const t of stood.get(grid(x + a * 8, z + b * 8)) ?? []) if (Math.hypot(t[0] - x, t[1] - z) < Math.max(room, t[3])) return true;
  return false;
}
const stand = (stood, x, z, shape, own = 0) => { const k = grid(x, z), t = [x, z, shape, own]; stood.has(k) ? stood.get(k).push(t) : stood.set(k, [t]); };
const chance = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Where no trunk can stand, one point for each of the square's own: 1 in a street or in water, 2 in a building. */
function closed(map, homes, { west, north, wide, tall }) {
  const canvas = new OffscreenCanvas(SIDE, SIDE), pen = canvas.getContext("2d", { willReadFrequently: true }), each = SIDE / wide / 2, down = SIDE / tall / 2;
  const w = west * 2, n = north * 2, e = w + wide * 2, s = n - tall * 2, seen = (o, more = 0) => o.e > w - more && o.w < e + more && o.n > s - more && o.s < n + more;
  const trace = ({ row, from }) => { for (let i = from; i + 1 < row.length; i += 2) pen[i === from ? "moveTo" : "lineTo"]((row[i] - w) * each, (n - row[i + 1]) * down); };
  const fill = (list, color) => { pen.fillStyle = color; for (const o of list) if (seen(o)) { pen.beginPath(); trace(o); pen.fill(); } };
  pen.fillStyle = "#000"; pen.fillRect(0, 0, SIDE, SIDE);
  if (map.land.length) { pen.fillStyle = "#f00"; pen.beginPath(); pen.rect(0, 0, SIDE, SIDE); for (const o of map.land) { trace(o); pen.closePath(); } pen.fill("evenodd"); }
  fill(map.water, "#f00"); fill(map.islands, "#000"); fill(map.pitches, "#f00");
  pen.strokeStyle = "#f00"; pen.lineJoin = pen.lineCap = "round";
  for (const o of map.roads) if (o.row[0] >= 5 && seen(o, 60)) { pen.lineWidth = o.row[0] * 2 * each; pen.beginPath(); trace(o); pen.stroke(); }
  // Keep half a meter on the building side of narrow courts. Include
  // partially covered pixels so the final subpixel jitter stays on land.
  fill(homes, "#0f0"); pen.strokeStyle = "#0f0"; pen.lineWidth = 2 * each;
  for (const o of homes) if (seen(o)) { pen.beginPath(); trace(o); pen.closePath(); pen.stroke(); }
  const { data } = pen.getImageData(0, 0, SIDE, SIDE), out = new Uint8Array(SIDE * SIDE);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 1] > 80 ? 2 : data[i * 4] > 8 ? 1 : 0;
  return out;
}

/** One square of the land: its trees as seven numbers each, or none. */
async function find({ city, x, y }) {
  const c = cities.get(city), known = c.plots.get(`${x},${y}`);
  if (known) return known.slice(); // seen before: its trees already count as standing
  const trees = await search(c, x, y);
  squares.delete(`${x},${y}`);
  c.plots.set(`${x},${y}`, trees.slice());
  return trees;
}
async function search(c, x, y) {
  const [lat0, lng0] = c.center, n = 2 ** ZOOM, kx = METERS * Math.cos(lat0 * RAD);
  const latOf = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) / RAD, lngOf = (v) => v / n * 360 - 180;
  const west = (lngOf(x) - lng0) * kx, wide = 360 / n * kx, north = (latOf(y) - lat0) * METERS, tall = north - (latOf(y + 1) - lat0) * METERS, m = wide / SIDE;
  const box = [west * 2, (north - tall) * 2, (west + wide) * 2, north * 2];
  const near = c.squares.filter(({ box: b }) => b[2] > box[0] && b[0] < box[2] && b[3] > box[1] && b[1] < box[3]);
  const [up, map, ...rows] = await Promise.all([heights(x, y), c.map ??= json(c.url).then(open).catch((e) => { c.map = null; throw e; }), ...near.map((s) => s.homes ??= json(s.url).then(homesOf).catch((e) => { s.homes = null; throw e; }))]);
  if (!up) return new Float32Array(0);
  const shut = closed(map, [...map.homes, ...rows.flat(), ...c.kept], { west, north, wide, tall });
  // A little evener than measured, so a crown has one top
  const soft = new Float32Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    let sum = 0, all = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const p = i + a, q = j + b;
      if (p < 0 || q < 0 || p >= SIDE || q >= SIDE) continue;
      const w = (2 - Math.abs(a)) * (2 - Math.abs(b)); sum += w * up[q * SIDE + p]; all += w;
    }
    soft[j * SIDE + i] = sum / all;
  }
  // Height, a little chance and the place in one number, so that sorting is quick
  const spots = new Uint32Array(SIDE * SIDE);
  let some = 0;
  for (let k = 0; k < soft.length; k++) if (soft[k] >= 2.6) spots[some++] = (((1023 - Math.min(1023, Math.round(soft[k] * 12))) << 22) | ((Math.imul(k, 2654435761) >>> 28) << 18) | k) >>> 0;
  // From the tallest down: each treetop takes the crown round it, and what is left between them gets trees of its own
  const ordered = spots.subarray(0, some).sort();
  const used = new Uint8Array(SIDE * SIDE), out = [];
  for (const spot of ordered) {
    const k = spot & 0x3ffff;
    if (used[k]) continue;
    const i = k % SIDE, j = (k / SIDE) | 0, h = soft[k], crown = Math.min(7.5, 2.1 + 0.24 * h) * (c.sparse ? 1.3 : 1) / m;
    // The slope of a crown is no tree: one that isn't a top has to have leaves on every side
    let top = true, full = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && soft[(j + b) * SIDE + i + a] > h + 0.01) top = false;
    if (!top) { const r = Math.max(1, Math.round(crown * 0.5)); for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (soft[(j + b) * SIDE + i + a] >= h * 0.6) full++; }
    if (!top && full < 4) continue;
    const r = Math.ceil(crown);
    for (let b = Math.max(-r, -j); b <= Math.min(r, SIDE - 1 - j); b++) for (let a = Math.max(-r, -i); a <= Math.min(r, SIDE - 1 - i); a++) if (a * a + b * b <= crown * crown) used[(j + b) * SIDE + i + a] = 1;
    // A crown reaches over the street; its trunk stands beside it
    let p = i, q = j;
    if (shut[k]) {
      let best = (shut[k] === 2 ? 2.5 : 5.5) / m; const reach = Math.ceil(best); p = -1;
      for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) {
        const far = Math.hypot(a, b), u = i + a, v = j + b;
        if (far < best && u >= 0 && v >= 0 && u < SIDE && v < SIDE && !shut[v * SIDE + u]) { best = far; p = u; q = v; }
      }
      if (p < 0) continue;
    }
    const e = west + (p + .2 + .6 * chance(p, q)) / SIDE * wide, z = -(north - (q + .2 + .6 * chance(q, p)) / SIDE * tall), room = Math.max(2.4, crown * m * 0.8);
    if (taken(c.stood, e, z, room)) continue;
    // Streets are planted with one kind: a tree whose neighbor is known is of its kind
    let shape = 0, least = 45;
    if (c.named) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (const t of c.named.get(grid(e + a * 8, z + b * 8)) ?? []) { const d = Math.hypot(t[0] - e, t[1] - z); if (d < least) { least = d; shape = t[2]; } }
    stand(c.stood, e, z, 0);
    const g = map.ground(e, z);
    out.push(e, z, shape * 100 + Math.min(60, h * (0.94 + 0.12 * chance(e, z))), chance(e * 1.7, z * 2.3), g, (map.ground(e + 8, z) - map.ground(e - 8, z)) / 16, (map.ground(e, z + 8) - map.ground(e, z - 8)) / 16);
  }
  return new Float32Array(out);
}

onmessage = async ({ data }) => {
  if (data.early) {
    const { id, center, url, homes, kept = [], plots, sparse } = data.early;
    if (!cities.has(id)) { cities.clear(); squares.clear(); cities.set(id, { center, url, sparse, squares: homes, kept: kept.map(boxed(0)), stood: new Map(), named: new Map(), plots: new Map() }); }
    const c = cities.get(id);
    (c.map ??= json(url).then(open)).catch(() => { c.map = null; });
    for (const [x, y] of plots) if (!c.plots.has(`${x},${y}`)) heights(x, y).catch(() => {});
    return;
  }
  if (data.stood) {
    const { stood } = data, c = cities.get(data.city);
    if (!c) return;
    c.stood = new Map(); c.named = new Map(); c.plots = new Map();
    for (let i = 0; i < stood.length; i += 3) { const shape = Math.floor(stood[i + 2] / 100), own = Math.min(12, 2 + 0.5 * (stood[i + 2] % 100)); stand(c.stood, stood[i], stood[i + 1], shape, own); stand(c.named, stood[i], stood[i + 1], shape); }
    return;
  }
  try { const trees = cities.has(data.city) ? await find(data) : new Float32Array(0); postMessage({ turn: data.turn, trees }, [trees.buffer]); }
  catch (e) { postMessage({ turn: data.turn, error: String(e) }); }
};
