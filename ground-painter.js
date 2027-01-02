// Draws the streets, lawns, water and paving round a place into a picture, off the page's own thread. Each pixel says what
// the ground is there, not how it looks: red street, green lawn, blue water, white paving, black open ground, clear where
// the city's own colors should stay (fields and beaches). The corners come from OpenCities' map (ODbL), in half meters.
const LISTS = { green: 0, fields: 1, water: 0, roads: 1 }, FREEWAY = 16;
let held = null;

function open(data) {
  for (const name of data.packed ?? []) {
    let x = 0, y = 0;
    for (const row of data[name]) for (let i = LISTS[name]; i + 1 < row.length; i += 2) { x = row[i] += x; y = row[i + 1] += y; }
  }
  const shape = (from) => (row) => {
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (let i = from; i + 1 < row.length; i += 2) { const x = row[i], y = row[i + 1]; if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
    return { row, from, w, s, e, n };
  };
  const all = (name, from = 0) => (data[name] ?? []).map(shape(from)), walked = new Set((data.walks ?? []).map(([i]) => i));
  const roads = all("roads", 1);
  roads.forEach((r, i) => { r.wide = r.row[0]; r.beside = r.wide !== FREEWAY || walked.has(i); });
  return { green: all("green"), fields: all("fields", 1), sand: all("sand"), water: all("water"), islands: all("islands"), piers: all("piers"), pitches: all("stadiums", 1), land: data.inland ? [] : all("land"), roads };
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
  fill(map.water, "#00f"); fill(map.islands, "#0f0"); fill(map.piers, "#000");
  lines("#000", false, true); lines("#f00", false);
  fill(map.pitches, "#000", "destination-out");
  if (map.land.length) { // all that is not land is sea
    pen.globalCompositeOperation = "source-over"; pen.fillStyle = "#00f"; pen.beginPath(); pen.rect(0, 0, size, size);
    for (const o of map.land) { trace(o); pen.closePath(); }
    pen.fill("evenodd");
  }
  return canvas.transferToImageBitmap();
}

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

onmessage = async ({ data: { url, at, boxes, size, turn, reach } }) => {
  try {
    // The viewer asks for the same file, so it comes from the browser's own store. Another spot in the same city needs no new one.
    if (held?.url !== url) held = { url, map: fetch(url).then((r) => { if (!r.ok) throw new Error("No map"); return r.json(); }).then(open) };
    const map = await held.map;
    if (reach) return postMessage({ turn, lanes: lanes(map, at, reach) });
    const images = boxes.map((half) => paint(map, at, half, size));
    postMessage({ turn, images }, images);
  } catch (e) { held = null; postMessage({ turn, error: String(e) }); }
};
