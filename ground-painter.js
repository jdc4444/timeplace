// Draws the streets, lawns, water and paving round a place into a picture, off the page's own thread. Each pixel says what
// the ground is there, not how it looks: red street, green lawn, blue water, white paving, black open ground, clear where
// the city's own colors should stay (fields and beaches). The corners come from OpenCities' map (ODbL), in half meters.
// A third picture tells how the land lies to its buildings: how much of the sky they take from a spot, close (red) and wide
// (green), and how built-up it is round it (blue).
const LISTS = { green: 0, fields: 1, water: 0, roads: 1 }, FREEWAY = 16;
let held = null;
const rowsOf = new Map();

// The corners of a city's buildings, from the same files the viewer asks for
const homesOf = (rows) => ["b", "p", "t"].flatMap((name) => {
  const from = name === "b" ? 3 : 10, by = rows.fine?.includes(name) ? 100 : 1, packed = rows.packed?.includes(name);
  let x = 0, y = 0; // each corner is a step from the one before, also from one building to the next
  return (rows[name] ?? []).map((row) => {
    if (packed) for (let i = from; i + 1 < row.length; i += 2) { row[i] = (x += row[i]) / by; row[i + 1] = (y += row[i + 1]) / by; }
    return shape(from)(row);
  });
});
const shape = (from) => (row) => {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (let i = from; i + 1 < row.length; i += 2) { const x = row[i], y = row[i + 1]; if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return { row, from, w, s, e, n };
};
async function homesIn(squares, [x, y], half) {
  const near = squares.filter(({ box: [w, s, e, n] }) => e > (x - half) * 2 && w < (x + half) * 2 && n > (y - half) * 2 && s < (y + half) * 2), want = new Set(near.map((q) => q.url));
  for (const url of rowsOf.keys()) if (!want.has(url)) rowsOf.delete(url); // only what lies round the eye is kept
  return (await Promise.all(near.map(({ url }) => {
    if (!rowsOf.has(url)) rowsOf.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error("No buildings"); return r.json(); }).then(homesOf).catch(() => { rowsOf.delete(url); return []; }));
    return rowsOf.get(url);
  }))).flat();
}

function open(data) {
  for (const name of data.packed ?? []) {
    let x = 0, y = 0;
    for (const row of data[name]) for (let i = LISTS[name]; i + 1 < row.length; i += 2) { x = row[i] += x; y = row[i + 1] += y; }
  }
  const all = (name, from = 0) => (data[name] ?? []).map(shape(from)), walked = new Set((data.walks ?? []).map(([i]) => i));
  const roads = all("roads", 1);
  roads.forEach((r, i) => { r.wide = r.row[0]; r.beside = r.wide !== FREEWAY || walked.has(i); });
  // A town made here lies on one green sheet as wide as its map where the country is green. That tells of the country, not of a lawn.
  const sheet = (o) => o.row.length === 8 && o.e - o.w > 4000 && o.n - o.s > 4000, greens = all("green");
  return { lush: greens.some(sheet), green: greens.filter((o) => !sheet(o)), fields: all("fields", 1), sand: all("sand"), water: all("water"), islands: all("islands"), piers: all("piers"), pitches: all("stadiums", 1), land: data.inland ? [] : all("land"), roads, homes: [...all("buildings", 2), ...all("parts", 10)] };
}

// A box of ground, `half` meters to each side of its middle, as a picture `size` pixels wide. North is at the top.
function paint(map, [x, y], half, size) {
  const canvas = new OffscreenCanvas(size, size), pen = canvas.getContext("2d"), each = size / half / 4; // pixels in half a meter
  const west = (x - half) * 2, north = (y + half) * 2, south = (y - half) * 2, east = (x + half) * 2;
  const seen = (o, more = 0) => o.e > west - more && o.w < east + more && o.n > south - more && o.s < north + more;
  const trace = ({ row, from }) => { for (let i = from; i + 1 < row.length; i += 2) pen[i === from ? "moveTo" : "lineTo"]((row[i] - west) * each, (north - row[i + 1]) * each); };
  const fill = (list, color, how = "source-over") => {
    pen.globalCompositeOperation = how; pen.fillStyle = color;
    for (const o of list) if (seen(o)) { pen.beginPath(); trace(o); pen.fill(); }
  };
  // Under 5 meters it is a footpath or a track, not a street: those stay as the city draws them
  const lines = (color, extra, paths = false) => {
    pen.globalCompositeOperation = paths ? "destination-out" : "source-over"; pen.strokeStyle = color; pen.lineJoin = pen.lineCap = "round";
    for (const o of map.roads) {
      const more = extra ? o.beside ? o.wide >= 9 ? 7 : 5 : 0 : 0;
      if (paths !== o.wide < 5 || extra && !more || !seen(o, 60)) continue;
      pen.lineWidth = (o.wide + more) * 2 * each; pen.beginPath(); trace(o); pen.stroke();
    }
  };
  pen.fillStyle = "#000"; pen.fillRect(0, 0, size, size);
  lines("#fff", true); // sidewalks first: a mapped lawn runs right up to its path
  fill(map.green, "#0f0");
  fill(map.fields, "#000", "destination-out"); fill(map.sand, "#000", "destination-out");
  fill(map.water, "#00f"); fill(map.islands, "#0f0"); fill(map.piers, "#fff");
  lines("#000", false, true); lines("#f00", false);
  fill(map.pitches, "#000", "destination-out");
  if (map.land.length) { // all that is not land is sea
    pen.globalCompositeOperation = "source-over"; pen.fillStyle = "#00f"; pen.beginPath(); pen.rect(0, 0, size, size);
    for (const o of map.land) { trace(o); pen.closePath(); }
    pen.fill("evenodd");
  }
  return canvas.transferToImageBitmap();
}

// Three runs of a plain average, in rows and then in columns, are as good as a soft blur, and every browser has them
function blur(v, n, reach) {
  const r = Math.max(1, Math.round(reach)), w = 1 / (2 * r + 1), out = new Float32Array(v.length);
  for (let run = 0; run < 3; run++) for (const [a, b, step, next] of [[v, out, 1, n], [out, v, n, 1]]) for (let j = 0; j < n; j++) {
    const k = j * next, at = (i) => a[k + Math.min(n - 1, Math.max(0, i)) * step];
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += at(i);
    for (let i = 0; i < n; i++) { b[k + i * step] = sum * w; sum += at(i + r + 1) - at(i - r); }
  }
  return v;
}
// How much of each spot is built on: 1 under a roof
function built(homes, [x, y], half, n, roads = []) {
  const canvas = new OffscreenCanvas(n, n), pen = canvas.getContext("2d", { willReadFrequently: true }), each = n / half / 4, west = (x - half) * 2, north = (y + half) * 2, wide = half * 4;
  pen.fillStyle = "#000"; pen.fillRect(0, 0, n, n); pen.fillStyle = "#f00";
  for (const { row, from, w, s, e, n: top } of homes) {
    if (e < west || w > west + wide || top < north - wide || s > north) continue;
    pen.beginPath();
    for (let i = from; i + 1 < row.length; i += 2) pen[i === from ? "moveTo" : "lineTo"]((row[i] - west) * each, (north - row[i + 1]) * each);
    pen.fill();
  }
  pen.strokeStyle = "#00f"; pen.lineJoin = pen.lineCap = "round"; pen.globalCompositeOperation = "lighter";
  for (const { row, w, s, e, n: top } of roads) {
    if (row[0] < 5 || row[0] >= FREEWAY || e < west || w > west + wide || top < north - wide || s > north) continue;
    pen.lineWidth = (row[0] + 7) * 2 * each; pen.beginPath();
    for (let i = 1; i + 1 < row.length; i += 2) pen[i === 1 ? "moveTo" : "lineTo"]((row[i] - west) * each, (north - row[i + 1]) * each);
    pen.stroke();
  }
  const { data } = pen.getImageData(0, 0, n, n), v = new Float32Array(n * n);
  v.street = new Float32Array(roads.length ? n * n : 0);
  for (let i = 0; i < v.length; i++) v[i] = data[i * 4] / 255;
  for (let i = 0; i < v.street.length; i++) v.street[i] = data[i * 4 + 2] / 255;
  return v;
}
function shade(homes, roads, at, boxes, size) {
  const n = size / 2, image = new ImageData(n, n), { data } = image, all = boxes.map((half, k) => built(homes, at, half, n, k ? roads : []));
  // Towns are known by a coarse picture: its blur reaches far, and nobody sees its points
  const m = n / 8, town = new Float32Array(m * m);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) town[(j >> 3) * m + (i >> 3)] += (all[1][j * n + i] + .3 * all[1].street[j * n + i]) / 64;
  boxes.forEach((half, k) => blur(all[k], n, [1.7, 3][k] * n / half / 2));
  blur(town, m, 62 * m / boxes[1] / 2);
  const part = (i, j) => { // between four points of the coarse one
    const x = Math.min(m - 1.001, Math.max(0, (i + .5) / 8 - .5)), y = Math.min(m - 1.001, Math.max(0, (j + .5) / 8 - .5)), a = x | 0, b = y | 0, u = x - a, v = y - b, q = b * m + a;
    return (town[q] * (1 - u) + town[q + 1] * u) * (1 - v) + (town[q + m] * (1 - u) + town[q + m + 1] * u) * v;
  };
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) { data[q * 4] = all[0][q] * 255; data[q * 4 + 1] = all[1][q] * 255; data[q * 4 + 2] = Math.min(1, part(i, j) * 2.5) * 255; data[q * 4 + 3] = 255; }
  const small = new OffscreenCanvas(n, n), big = new OffscreenCanvas(size, size), pen = big.getContext("2d");
  small.getContext("2d").putImageData(image, 0, 0);
  pen.imageSmoothingQuality = "high"; pen.drawImage(small, 0, 0, size, size);
  return big.transferToImageBitmap();
}

// Some maps call a whole old town a park. Green that is built over is no lawn.
const sizeOf = ({ row, from }) => { let a = 0; for (let i = from, j = row.length - 2; i + 1 < row.length; j = i, i += 2) a += row[j] * row[i + 1] - row[i] * row[j + 1]; return Math.abs(a) / 2; };
function within({ row, from }, x, y) {
  let inside = false;
  for (let i = from, j = row.length - 2; i + 1 < row.length; j = i, i += 2) if (row[i + 1] > y !== row[j + 1] > y && x < (row[j] - row[i]) * (y - row[i + 1]) / (row[j + 1] - row[i + 1]) + row[i]) inside = !inside;
  return inside;
}
function lawns(greens, homes, [x, y], half) {
  const seen = (o) => o.e > (x - half) * 2 && o.w < (x + half) * 2 && o.n > (y - half) * 2 && o.s < (y + half) * 2, near = homes.filter(seen);
  return greens.filter((g) => {
    if (g.e - g.w < 240 || g.n - g.s < 240 || !seen(g)) return true;
    let roofs = 0;
    for (const h of near) { const a = (h.w + h.e) / 2, b = (h.s + h.n) / 2; if (a > g.w && a < g.e && b > g.s && b < g.n && within(g, a, b)) roofs += sizeOf(h); }
    return roofs < .18 * sizeOf(g);
  });
}

// Many cities' maps leave out their beaches. The page looks them up on another map, and without an answer the city is drawn all the same.
const asked = new Map();
const beaches = (turn, at, half) => new Promise((done) => { asked.set(turn, done); postMessage({ turn, sands: { at, half } }); setTimeout(() => done([]), 7000); });

/** The small streets round a place for traffic.js: how wide, then corners in meters east and north, each as long as it runs on without a choice. */
function lanes(map, [x, y], reach) {
  const near = map.roads.filter((o) => o.wide >= 5 && o.wide < 9 && o.e > (x - reach) * 2 && o.w < (x + reach) * 2 && o.n > (y - reach) * 2 && o.s < (y + reach) * 2), ends = new Map(), used = new Set();
  const key = (row, last) => last ? `${row.at(-2)},${row.at(-1)}` : `${row[1]},${row[2]}`;
  for (const o of near) for (const last of [false, true]) { const k = key(o.row, last); ends.has(k) ? ends.get(k).push(o) : ends.set(k, [o]); }
  const list = [];
  for (const o of near) {
    if (used.has(o)) continue;
    used.add(o);
    let line = o.row.slice(1);
    for (let side = 0; side < 2; side++) {
      for (;;) {
        const next = ends.get(`${line.at(-2)},${line.at(-1)}`);
        const on = next?.length === 2 && next.find((n) => !used.has(n));
        if (!on) break;
        used.add(on);
        const row = on.row.slice(1), pairs = [];
        for (let i = 0; i < row.length; i += 2) pairs.push([row[i], row[i + 1]]);
        if (pairs[0][0] !== line.at(-2) || pairs[0][1] !== line.at(-1)) pairs.reverse();
        for (const p of pairs.slice(1)) line.push(...p);
      }
      const back = []; for (let i = line.length - 2; i >= 0; i -= 2) back.push(line[i], line[i + 1]);
      line = back;
    }
    list.push([o.wide, ...line.map((v) => v / 2)]);
  }
  return list;
}

onmessage = async ({ data: { sand, url, squares = [], at, boxes, size, turn, reach } }) => {
  if (sand) { asked.get(turn)?.(sand); asked.delete(turn); return; }
  try {
    // The viewer asks for the same file, so it comes from the browser's own store. Another spot in the same city needs no new one.
    if (held?.url !== url) held = { url, map: fetch(url).then((r) => { if (!r.ok) throw new Error("No map"); return r.json(); }).then(open) };
    const map = await held.map;
    if (reach) return postMessage({ turn, lanes: lanes(map, at, reach) });
    const [there, sands] = await Promise.all([homesIn(squares, at, boxes[1]), !url.startsWith("blob:") && !map.sand.length ? beaches(turn, at, boxes[1]) : []]), homes = [...map.homes, ...there], bare = { ...map, sand: [...map.sand, ...sands.map(shape(0))], green: lawns(map.green, homes, at, boxes[1]) }, images = [...boxes.map((half) => paint(bare, at, half, size)), shade(homes, map.roads, at, boxes, size)];
    postMessage({ turn, images, lush: map.lush }, images);
  } catch (e) { held = null; postMessage({ turn, error: String(e) }); }
};
