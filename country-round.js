// The country round a town made in the browser. The town itself ends four kilometers across, and past that line its streets,
// woods and lamps used to stop at once. Here the same map is painted for twenty kilometers round it, in the town's own
// colors, and laid over the land the engine already has there. How much each spot is lit at night is kept in the
// picture's transparency, and `lit` below teaches the engine's program to show it.
import { decode } from "./vector-tiles.js?v=2028.78";
const RAD = Math.PI / 180, M = 111320;
const WANTED = new Set(["transportation", "water", "landcover", "landuse", "park"]);
// The engine's own colors: open ground, streets, green
const PAINT = {
  city: ["#a19e96", "#66666a", "#647b4c"], london: ["#a09c93", "#5f6064", "#5f7d47"], tokyo: ["#a5a197", "#5f6165", "#5c7a47"], bordeaux: ["#aca28f", "#676768", "#607b46"],
  warsaw: ["#9d9b90", "#626468", "#5f7b45"], portugal: ["#aea594", "#66666a", "#66784a"], singapore: ["#a6a297", "#606266", "#4f7a3f"], "hong-kong": ["#a09d95", "#5e6064", "#4c6e40"],
  prague: ["#a09a8f", "#67676a", "#5f7a46"], stockholm: ["#a09c93", "#636468", "#5f7b46"], turku: ["#a09e95", "#646569", "#627a48"], rio: ["#aea798", "#626367", "#4d6b3a"],
  nepal: ["#a39b8c", "#67666a", "#66804a"], "central-thailand": ["#a5a08a", "#646567", "#587f43"], dubai: ["#c2b49a", "#5f6166", "#5c7d46"],
};
const WATER = "#3d6278", SAND = "#e0d3b5", FIELD = "#8b9a55";
// Meters across, meters between lamps, and how bright they are. The map shows the small streets only close by.
const ROADS = { minor: [6, 45, .55], tertiary: [9, 42, .42], secondary: [11, 38, .36], primary: [12, 36, .32], trunk: [16, 40, .26], motorway: [20, 40, .24] }, ORDER = Object.keys(ROADS);
const mix = (a, b, t) => { const at = (c, k) => parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16); return "#" + [0, 1, 2].map((k) => Math.round(at(a, k) * (1 - t) + at(b, k) * t).toString(16).padStart(2, "0")).join(""); };

async function paint({ lat, lng, half, near, style, lawn, dry, small, url }) {
  const size = small ? 2048 : 4096, each = size / (2 * half), kx = M * Math.cos(lat * RAD), canvas = new OffscreenCanvas(size, size), pen = canvas.getContext("2d");
  const [ground, road, green] = PAINT[style] ?? PAINT.city, base = lawn ? green : ground, built = lawn ? mix(green, ground, .22) : ground;
  const open = dry || lawn ? base : mix(ground, green, .8), wood = mix(green, "#1f3018", .3), field = dry ? mix(ground, FIELD, .3) : mix(green, FIELD, .45);
  pen.fillStyle = open; pen.fillRect(0, 0, size, size);
  pen.lineCap = pen.lineJoin = "round";

  async function layer(zoom, reach) {
    const n = 2 ** zoom, X = (l) => ((l + 180) / 360) * n, Y = (l) => ((1 - Math.asinh(Math.tan(l * RAD)) / Math.PI) / 2) * n, jobs = [];
    for (let x = Math.floor(X(lng - reach / kx)); x <= X(lng + reach / kx); x++) for (let y = Math.max(0, Math.floor(Y(lat + reach / M))); y <= Math.min(n - 1, Y(lat - reach / M)); y++) jobs.push(
      fetch(url.replace("{z}", zoom).replace("{x}", ((x % n) + n) % n).replace("{y}", y), { priority: "low" }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
        .then((b) => ({ at: ([u, v]) => [(((x + u) / n * 360 - 180 - lng) * kx + half) * each, (half - (Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + v) / n))) / RAD - lat) * M) * each], t: decode(new Uint8Array(b), WANTED) })));
    return Promise.all(jobs);
  }
  function draw(tiles, glow) {
    const fill = (color, name, test) => { for (const { at, t } of tiles) for (const f of t[name] ?? []) if (f.type === 3 && test(f.tags)) {
      pen.beginPath();
      for (const line of f.lines) { line.forEach((p, k) => pen[k ? "lineTo" : "moveTo"](...at(p))); pen.closePath(); }
      pen.fillStyle = color; pen.fill("evenodd");
    } };
    fill(field, "landcover", (t) => t.class === "farmland");
    const homes = (t) => /^(residential|suburb|quarter|neighbourhood|commercial|industrial|retail|railway|hospital|school|university|college|military)$/.test(t.class);
    fill(built, "landuse", homes);
    if (!dry) fill(green, "park", (t) => !/national|protected|reserve/.test(t.class ?? ""));
    if (!dry) fill(green, "landcover", (t) => t.class === "grass" || t.class === "wetland");
    fill(wood, "landcover", (t) => t.class === "wood");
    fill(SAND, "landcover", (t) => t.class === "sand");
    fill(WATER, "water", (t) => t.brunnel !== "tunnel");
    const roads = new Map(ORDER.map((k) => [k, []]));
    for (const { at, t } of tiles) for (const f of t.transportation ?? []) if (f.type === 2 && f.tags.brunnel !== "tunnel") for (const line of f.lines) roads.get(f.tags.class)?.push({ line, at, ramp: f.tags.ramp });
    for (const k of ORDER) {
      const [wide] = ROADS[k], across = wide * each, seen = Math.min(1, Math.max(.35, across / 1.1)); // a street thinner than a dot is fainter, not wider
      pen.strokeStyle = road; pen.globalAlpha = seen; pen.lineWidth = Math.max(1.1, across);
      pen.beginPath();
      for (const { line, at } of roads.get(k)) line.forEach((p, n) => pen[n ? "lineTo" : "moveTo"](...at(p)));
      pen.stroke();
    }
    pen.globalAlpha = 1;
    if (glow) { pen.globalCompositeOperation = "destination-out"; fill("rgb(0 0 0 / .018)", "landuse", homes); pen.globalCompositeOperation = "source-over"; }
    return roads;
  }
  function lamps(roads, hole) {
    pen.globalCompositeOperation = "destination-out";
    const middle = size / 2, inner = hole * each, dot = small ? 1 : 1.5;
    for (const k of ORDER) {
      const [, apart, bright] = ROADS[k], step = apart * each * (small ? 2 : 1);
      pen.fillStyle = `rgb(0 0 0 / ${bright})`;
      for (const { line, at } of roads.get(k)) {
        let left = step / 2;
        for (let i = 1; i < line.length; i++) {
          const [ax, ay] = at(line[i - 1]), [bx, by] = at(line[i]), long = Math.hypot(bx - ax, by - ay);
          for (; left < long; left += step) {
            const s = left / long, u = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * s, v = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * s, x = ax + (bx - ax) * s, y = ay + (by - ay) * s;
            if (u < 0 || u >= 1 || v < 0 || v >= 1 || (hole && Math.max(Math.abs(x - middle), Math.abs(y - middle)) < inner)) continue; // tiles overlap a little
            pen.fillRect(x - dot / 2, y - dot / 2, dot, dot);
          }
          left -= long;
        }
      }
    }
    pen.globalCompositeOperation = "source-over";
  }
  // The far country coarsely, and the land next to the town with its small streets
  const reach = near * 2.5, [far, close] = await Promise.all([layer(small ? 10 : 11, half), layer(small ? 12 : 13, reach)]);
  const wide = draw(far, true); lamps(wide, reach);
  pen.save(); pen.beginPath(); pen.rect((half - reach) * each, (half - reach) * each, 2 * reach * each, 2 * reach * each); pen.clip();
  pen.fillStyle = open; pen.fillRect(0, 0, size, size);
  lamps(draw(close), 0);
  pen.restore();
  return canvas.convertToBlob({ type: "image/webp", quality: .92 });
}
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) self.onmessage = ({ data }) => paint(data).then((b) => postMessage(b), (e) => { console.warn("Country round:", e.message); postMessage(null); });
