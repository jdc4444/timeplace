// Churches, mosques, temples and castles for a city made in the browser. The open map's tiles say where one stands, what it
// is called and its faith, never its shape. So its real outline gets the form that is usual for its kind and its part of the
// world: a nave with a steeple, a dome with minarets, a hall under a wide tiled roof. What the map does know, such as a
// tower drawn on its own, is kept. Lengths are half meters, as everywhere in these maps.
const FLAT = 0, POINT = 1, DOME = 2, GABLE = 3, PLAIN = 3, PUNCHED = 4;
const set = (text) => new Set(text.split(" "));
const SLATE = set("gb ie no se dk fi ee lv lt is us ca au nz nl be lu"), CLAY = set("de at ch cz sk hu pl si hr it es pt fr gr mt ba me al mk rs bg ro");
const ORTHODOX = set("gr bg rs ro mk me ua by ru ge am cy md"), LATIN = set("mx gt hn sv ni cr pa co ve ec pe bo cl ar uy py br cu do pr ph gp mq es pt");
const EAST = set("jp kr cn tw hk mo vn"), SOUTHEAST = set("th la kh mm lk"), TIERED = set("np bt");
const OLD = new Set([...CLAY, "be", "nl", "gb", "ie", "dk", "se", "ee", "lv", "lt", "lu"]);
const PALACE = /pala[ciz]|palais|pal[aá]c|ka[sš]tie|schl(o|ö)ss|ch[aâ]teau|manor|villa|residen|dv[oů]r|dwór|house|hall/i;

const area = (q) => { let a = 0; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) a += q[j] * q[i + 1] - q[i] * q[j + 1]; return Math.abs(a) / 2; };
const inRing = (q, x, y) => { let odd = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > y) !== (q[j + 1] > y) && x < ((q[j] - q[i]) * (y - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) odd = !odd; return odd; };
const away = (q, x, y) => {
  if (inRing(q, x, y)) return 0;
  let least = Infinity;
  for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
    const dx = q[i] - q[j], dy = q[i + 1] - q[j + 1], t = Math.max(0, Math.min(1, ((x - q[j]) * dx + (y - q[j + 1]) * dy) / (dx * dx + dy * dy || 1)));
    least = Math.min(least, Math.hypot(q[j] + dx * t - x, q[j + 1] + dy * t - y));
  }
  return least;
};
// The upright box round an outline is kept, so most questions of distance are answered without walking round it
const frames = new WeakMap();
const frameOf = (q) => {
  let f = frames.get(q);
  if (!f) { f = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < q.length; i += 2) { const x = q[i], y = q[i + 1]; if (x < f[0]) f[0] = x; if (y < f[1]) f[1] = y; if (x > f[2]) f[2] = x; if (y > f[3]) f[3] = y; } frames.set(q, f); }
  return f;
};
const beyond = (q, x, y, far) => { const f = frameOf(q); return x < f[0] - far || x > f[2] + far || y < f[1] - far || y > f[3] + far; };
const apart = (p, q, far) => { const a = frameOf(p), b = frameOf(q); return a[0] > b[2] + far || b[0] > a[2] + far || a[1] > b[3] + far || b[1] > a[3] + far; };
const chance = (x, y, n = 0) => { const v = Math.sin(x * 12.9898 + y * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };
const between = (v, low, high) => Math.max(low, Math.min(high, v));

/** The tightest box round an outline: its middle, its long way (ux, uy), and half its length and width. */
function boxOf(q) {
  let best = null;
  for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
    const dx = q[i] - q[j], dy = q[i + 1] - q[j + 1], l = Math.hypot(dx, dy);
    if (l < 2) continue;
    const ux = dx / l, uy = dy / l;
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (let k = 0; k < q.length; k += 2) { const s = q[k] * ux + q[k + 1] * uy, t = q[k + 1] * ux - q[k] * uy; a = Math.min(a, s); b = Math.max(b, s); c = Math.min(c, t); d = Math.max(d, t); }
    const size = (b - a) * (d - c);
    if (!best || size < best.size) { const s = (a + b) / 2, t = (c + d) / 2; best = { size, x: s * ux - t * uy, y: s * uy + t * ux, ux, uy, l: (b - a) / 2, w: (d - c) / 2 }; }
  }
  if (best && best.w > best.l) Object.assign(best, { ux: -best.uy, uy: best.ux, l: best.w, w: best.l });
  return best;
}

/** Gives the landmarks among `buildings` their shapes. `marks` are [x, y, kind, faith, name]. What it takes leaves `buildings` and comes back as parts, with their outlines. */
export function shapeLandmarks({ buildings, parts, outlines, marks, country, south }) {
  const made = [], taken = new Set(), footprints = [];
  const rings = buildings.map((o) => o.slice(2)), pieces = parts.map((p) => p.slice(10));
  let group = 50_000, one = 0;
  const stone = (x, y, list) => list[Math.floor(chance(x, y, 5) * list.length)];
  const put = (ring, top, base, roof, rise, wall, cover, look = PLAIN, turn = 0) => {
    let sum = 0; // walls face outward only when their corners run counterclockwise
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) sum += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
    if (sum < 0) { const back = []; for (let i = ring.length - 2; i >= 0; i -= 2) back.push(ring[i], ring[i + 1]); ring = back; }
    made.push([Math.round(top * 10) / 10, Math.round(base * 10) / 10, roof, Math.round(rise * 10) / 10, turn, look, wall, cover, one, 0, ...ring]);
  };
  const spot = (b, s, t) => [b.x + b.ux * s - b.uy * t, b.y + b.uy * s + b.ux * t];
  const rect = (b, s, t, l, w) => [[-l, -w], [l, -w], [l, w], [-l, w]].flatMap(([p, q]) => spot(b, s + p, t + q)).map((v) => Math.round(v * 10) / 10);
  const round = (b, s, t, r, n = 12) => { const [x, y] = spot(b, s, t); return Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]).flat().map((v) => Math.round(v * 10) / 10); };
  const slim = (q, h, most = 24) => { const b = boxOf(q); return b && b.l < most && b.l < b.w * 1.9 && h > b.w * 3.2 ? b : null; };

  /** Tall narrow windows with a pointed head, along the walls that are long enough. */
  const windows = (q, low, high, color = "#3d4349") => {
    let sum = 0;
    for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) sum += q[j] * q[i + 1] - q[i] * q[j + 1];
    const out = sum > 0 ? 1 : -1;
    let left = 40;
    for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
      const dx = q[i] - q[j], dy = q[i + 1] - q[j + 1], l = Math.hypot(dx, dy), n = Math.min(left, l < 6.5 ? 0 : Math.max(1, Math.round(l / 11)));
      if (n < 1) continue;
      left -= n;
      const ux = dx / l, uy = dy / l, wide = Math.min(between((high - low) * .14, .9, 2), l * .16);
      for (let k = 0; k < n; k++) {
        const at = (l * (k + .5)) / n, x = q[j] + ux * at, y = q[j + 1] + uy * at;
        put([[-wide, -.5], [wide, -.5], [wide, .35], [-wide, .35]].flatMap(([a, c]) => [x + ux * a + uy * c * out, y + uy * a - ux * c * out]).map((v) => Math.round(v * 100) / 100), high, low, GABLE, wide * 1.5, color, color, PLAIN, 1);
      }
    }
  };
  /** The way in, and a round window over it, at one end of the long way. */
  const front = (b, q, end, eave, ridge) => {
    let s = 0;
    for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { // where the middle line meets the wall
      const [a, c] = [j, i].map((k) => [(q[k] - b.x) * b.ux + (q[k + 1] - b.y) * b.uy, (q[k + 1] - b.y) * b.ux - (q[k] - b.x) * b.uy]);
      if ((a[1] > 0) !== (c[1] > 0)) s = Math.max(s, (a[0] + ((c[0] - a[0]) * a[1]) / (a[1] - c[1])) * end);
    }
    if (!s) return;
    const wide = between(b.w * .16, 1.3, 3), tall = Math.min(eave * .5, wide * 4), r = between(b.w * .17, 1.2, 4), up = tall + r * 2.2;
    put(rect(b, s * end, 0, .5, wide), tall, 0, GABLE, wide, "#4a3628", "#4a3628", PLAIN, 1);
    if (up + r < ridge) for (const [k, share] of [[1, .42], [.77, .77], [.42, 1]]) put(rect(b, s * end, 0, .45, r * k), up + r * share, up - r * share, FLAT, 0, "#3d4349", "#3d4349");
  };
  const spire = (ring, b, top, wall, cover, kind) => {
    const r = Math.min(b.w, b.l);
    if (kind === "onion") { put(ring, top, 0, FLAT, 0, wall, cover); put(round(b, 0, 0, r * .95), top + r * 1.1, top - .1, DOME, r * 1.1, cover, cover); return; }
    const rise = kind === "low" ? r * .9 : kind === "tall" ? r * 4.2 : r * 2.4;
    put(ring, top + rise, 0, POINT, rise, wall, cover);
  };
  const towers = (from, reach, wall, cover, kind) => { // those the map draws on their own, touching it or close by
    let found = 0;
    buildings.forEach(([, h], i) => {
      const q = rings[i];
      if (taken.has(i) || apart(from, q, reach + 60)) return; // a slim tower is at most 24 long either way
      const b = slim(q, h);
      if (!b || away(from, b.x, b.y) > reach + b.l) return;
      taken.add(i); footprints.push(q); spire(q, b, h, wall, cover, kind); found++;
    });
    return found;
  };

  const church = (q, h, b, faith) => {
    const warm = CLAY.has(country) || LATIN.has(country), east = ORTHODOX.has(country), latin = LATIN.has(country) || country === "it" || country === "mt";
    const wall = stone(b.x, b.y, warm ? ["#d9ccb2", "#cfbf9f", "#e4dac6", "#c9b695"] : ["#b9ae9c", "#a89c8a", "#c7bdab", "#9c8f80"]), cover = SLATE.has(country) ? "#565c62" : warm || east ? "#9a5743" : "#6a5b50", lead = latin || east ? cover : chance(b.x, b.y, 9) < .3 ? "#6f8f80" : "#4f555b";
    const known = h > 14, eave = known ? Math.max(8, h * .62) : between(b.w * 1.15, 9, 34), rise = between(b.w * (latin ? .55 : .95), 4, 26), kind = east ? "onion" : latin ? "low" : b.w > 16 ? "tall" : "usual";
    if (b.w > 15 && b.l > b.w * 1.25) { // wide enough for aisles beside a higher nave
      const nave = b.w * .5, low = eave * .66;
      put(q, low + rise * .4, 0, GABLE, rise * .4, wall, cover);
      put(rect(b, 0, 0, b.l * .96, nave), eave + rise * .8, 0, GABLE, rise * .8, wall, cover);
      windows(q, low * .22, low * .82); windows(rect(b, 0, 0, b.l * .96, nave), low + rise * .12, eave * .93);
    } else { put(q, eave + rise, 0, GABLE, rise, wall, cover); windows(q, eave * .25, eave * .8); }
    const west = b.ux < 0 ? 1 : -1;
    front(b, q, west, eave, eave + rise);
    if (towers(q, 10, wall, lead, kind)) return;
    // None on the map: one at the western end, as is usual, no bigger than its church calls for
    const r = between(b.w * .34, 2.4, 8.5), ridge = eave + rise, at = (b.l - r - .6) * west;
    if (area(q) < 480) { const t = { ...b, x: spot(b, at, 0)[0], y: spot(b, at, 0)[1], l: 2, w: 2 }; spire(rect(b, at, 0, 2, 2), t, ridge + 4, wall, lead, latin ? "low" : "usual"); return; }
    for (const side of latin && b.w > 17 ? [-1, 1] : [0]) { const off = side * (b.w - r - .6), [x, y] = spot(b, at, off); spire(rect(b, at, off, r, r), { ...b, x, y, l: r, w: r }, ridge + r * (latin ? 1.2 : 1.8), wall, lead, kind); }
    if ((latin && b.w > 17) || east) { const r = b.w * .42; put(round(b, -west * b.l * .35, 0, r), ridge + r * .5, eave * .5, FLAT, 0, wall, lead); put(round(b, -west * b.l * .35, 0, r), ridge + r * 1.4, ridge + r * .5, DOME, r * .9, lead, lead); }
  };
  const mosque = (q, h, b) => {
    const wall = stone(b.x, b.y, ["#ebe5d8", "#e2d8c4", "#efebe2"]), dome = stone(b.y, b.x, ["#d9d4c8", "#8fa59a", "#c9b98f", "#9aa3a8"]), eave = h > 12 ? Math.min(h, 40) : between(b.w * .8, 9, 24), r = between(b.w * .52, 3, 26);
    put(q, eave, 0, FLAT, 0, wall, wall); windows(q, eave * .25, eave * .8);
    put(round(b, 0, 0, r, 16), eave + r * .35, eave - 1, FLAT, 0, wall, wall); put(round(b, 0, 0, r, 20), eave + r * 1.3, eave + r * .35, DOME, r * .95, dome, dome);
    if (towers(q, 12, wall, dome, "tall")) return;
    const thin = between(b.w * .09, 1.5, 3.4), tall = Math.max(eave * 2.4, 32);
    for (const [s, t] of [[1, 1], [1, -1], [-1, 1], [-1, -1]].slice(0, b.w > 44 ? 4 : b.w > 24 ? 2 : 1)) {
      const [x, y] = [s * (b.l - thin), t * (b.w - thin)];
      put(round(b, x, y, thin, 10), tall, 0, FLAT, 0, wall, wall); put(round(b, x, y, thin * 1.6, 10), tall * .8, tall * .76, FLAT, 0, wall, wall); put(round(b, x, y, thin * 1.05, 10), tall + thin * 4, tall, POINT, thin * 4, dome, dome);
    }
  };
  const hindu = (q, h, b) => {
    const lively = south, wall = stone(b.x, b.y, lively ? ["#d8b98a", "#cfa58a", "#d9c7a0"] : ["#d9c3a0", "#c99e78", "#ece4d6"]), low = between(h > 12 ? h * .4 : b.w * .6, 6, 16), r = between(b.w * .6, 3, 18), steps = 6;
    put(q, low, 0, FLAT, 0, wall, wall);
    const at = b.l > b.w * 1.3 ? b.l - r - 1 : 0, tall = Math.max(r * 2.6, h - low);
    for (let i = 0; i < steps; i++) { const s = i / steps, k = lively ? 1 - s * .7 : Math.sqrt(1 - s * s * .86); put(rect(b, at, 0, r * k, r * k), low + (tall * (i + 1)) / steps, low + tall * s - .2, FLAT, 0, i % 2 && lively ? "#b98a72" : wall, wall); }
    put(round(b, at, 0, r * .34), low + tall + r * .5, low + tall - .1, DOME, r * .5, "#c9a24a", "#c9a24a");
  };
  const hall = (q, h, b, faith) => {
    const se = SOUTHEAST.has(country), shinto = faith === "shinto", wall = se ? "#eee8dc" : shinto ? "#a5573f" : stone(b.x, b.y, ["#d8cdb9", "#8a6b50", "#c9b99c"]), cover = se ? "#b5603a" : shinto ? "#6f8a78" : "#4d5459", low = between(h > 14 ? h * .45 : b.w * .6, 7, 16), rise = between(b.w * (se ? 1 : .72), 4, 22);
    put(q, low + 1, 0, FLAT, 0, wall, cover, PUNCHED);
    if (TIERED.has(country)) { for (let i = 0, r = Math.min(b.w, 14); i < 3; i++, r *= .68) { const up = low * (1 + i * .9); put(rect(b, 0, 0, r * .7, r * .7), up, i ? up - low : 0, FLAT, 0, "#8d5646", cover); put(rect(b, 0, 0, r * 1.25, r * 1.25), up + r * .7, up - .4, POINT, r * .7, "#6b4a38", "#7a5a4c"); } return; }
    const eaves = se ? 1.5 : 3.5;
    put(rect(b, 0, 0, b.l + eaves, b.w + eaves), low + rise, low - .6, se ? GABLE : POINT, rise, se ? "#c99f45" : "#5b4636", cover);
    if (b.w > 13) put(rect(b, 0, 0, b.l * .72, b.w * .5), low + rise * 1.35, low + rise * .35, GABLE, rise * .55, wall, cover);
  };
  const castle = (q, h, b, name, ruin) => {
    const wall = stone(b.x, b.y, ["#b8aa92", "#a99b86", "#c4b79d"]), cover = SLATE.has(country) || country === "fr" ? "#50565c" : "#8f5343";
    if (ruin) { put(q, Math.max(6, Math.min(h, 16)), 0, FLAT, 0, wall, wall); towers(q, 40, wall, wall, "low"); return; }
    if (PALACE.test(name)) { const rise = between(b.w * .5, 4, 14), eave = Math.max(h, 18); put(q, eave + rise, 0, GABLE, rise, "#e2d6bd", cover, PUNCHED); return; }
    const eave = Math.max(h, 20), rise = between(b.w * .6, 4, 18);
    put(q, eave + rise, 0, GABLE, rise, wall, cover); windows(q, eave * .55, eave * .74);
    if (towers(q, 60, wall, cover, "usual") || area(q) < 600) return;
    const r = between(b.w * .24, 4, 9);
    for (const [s, t] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { // at the real corners of its outline, not of its box
      let best = 0, far = -Infinity;
      for (let i = 0; i < q.length; i += 2) { const x = q[i] - b.x, y = q[i + 1] - b.y, d = (x * b.ux + y * b.uy) * s / b.l + (y * b.ux - x * b.uy) * t / b.w; if (d > far) { far = d; best = i; } }
      const ring = round({ x: q[best], y: q[best + 1], ux: 1, uy: 0 }, 0, 0, r), top = eave + 8;
      put(ring, top + r * 2, 0, POINT, r * 2, wall, cover);
    }
  };

  const council = (q, h, b) => {
    const cover = SLATE.has(country) || country === "fr" ? "#50565c" : "#8f5343", wall = stone(b.x, b.y, ["#d9ccb2", "#cbb994", "#c2b299"]), eave = between(h, 16, 44), rise = between(b.w * .8, 4, 18);
    put(q, eave + rise, 0, GABLE, rise, wall, cover, PUNCHED); towers(q, 10, wall, cover, "usual");
  };

  const near = new Map(), cell = 200, key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  const index = (list) => list.forEach((q, i) => { let x = 0, y = 0; for (let k = 0; k < q.length; k += 2) { x += q[k]; y += q[k + 1]; } const k = key((2 * x) / q.length, (2 * y) / q.length); near.has(k) ? near.get(k).push(i) : near.set(k, [i]); });
  index(rings);
  const gone = new Set();
  for (const [x, y, kind, faith, name = ""] of marks) {
    // A landmark that someone mapped piece by piece keeps its pieces, in stone and under real roofs
    const whole = outlines.find((q) => !beyond(q, x, y, 0) && inRing(q, x, y));
    if (whole) {
      if (whole.done) continue;
      // A tile's edge can cut one outline in two, so what touches it belongs to it
      const wholes = [whole];
      for (const a of wholes) for (const o of outlines) if (!wholes.includes(o) && !apart(a, o, 2) && o.some((v, i) => i % 2 === 0 && away(a, v, o[i + 1]) < 1.5)) wholes.push(o);
      for (const o of wholes) o.done = true;
      const within = (q) => { let n = 0; for (let k = 0; k < q.length; k += 2) if (wholes.some((o) => !beyond(o, q[k], q[k + 1], 2) && away(o, q[k], q[k + 1]) < 1.5)) n++; return n * 2 > q.length * .7; };
      one = group++;
      const wall = kind === "castle" ? "#b8aa92" : "#cfc3ac", cover = SLATE.has(country) ? "#565c62" : "#8f5343";
      const piece = (q, top, base, color) => { const b = boxOf(q); if (!b) return false; const tower = top > b.w * 3.2 && b.l < 24 && b.l < b.w * 1.9, rise = tower ? b.w * 2.4 : between(b.w * .7, 2, 18); put(q, top + (tower ? rise : 0), Math.min(base, top - 1), tower ? POINT : faith === "muslim" ? FLAT : GABLE, Math.min(rise, top * .5 + (tower ? rise : 0)), color || wall, cover); if (!tower && !base && b.l > 10) { const eave = top - Math.min(rise, top * .5); windows(q, eave * .3, eave * .85); } return true; };
      buildings.forEach(([, h], i) => { const q = rings[i]; if (!taken.has(i) && within(q) && piece(q, h, 0, "")) { taken.add(i); footprints.push(q); } });
      parts.forEach((p, i) => { const q = pieces[i]; if (!gone.has(i) && within(q) && piece(q, p[0], p[1], p[6])) gone.add(i); });
      towers(whole, 50, wall, cover, LATIN.has(country) ? "low" : "usual");
      continue;
    }
    let found = -1, least = 30; // 15 meters: a mark often stands in the yard
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const i of near.get(key(x + a * cell, y + c * cell)) ?? []) {
      const q = rings[i];
      if (beyond(q, x, y, least)) continue;
      const d = away(q, x, y) + (area(q) < 160 ? 20 : 0);
      if (d < least) { least = d; found = i; }
    }
    if (found < 0 || taken.has(found)) continue;
    const h = buildings[found][1], q = rings[found], b = boxOf(q);
    if (!b || b.w < 3 || area(q) > 60_000) continue;
    taken.add(found); footprints.push(q); one = group++;
    if (kind === "town_hall") { if (h < 90) council(q, h, b); else taken.delete(found); }
    else if (kind === "castle") castle(q, h, b, name, faith === "ruins");
    else if (faith === "muslim") mosque(q, h, b);
    else if (faith === "hindu" || faith === "jain") hindu(q, h, b);
    else if (/^(buddhist|shinto|taoist|confucian)$/.test(faith)) { if (EAST.has(country) || SOUTHEAST.has(country) || TIERED.has(country)) hall(q, h, b, faith); else taken.delete(found); }
    else if (faith === "christian") church(q, h, b);
    else taken.delete(found);
  }
  // The gates and watchtowers of an old town: slim, tall, and never an office
  if (OLD.has(country)) buildings.forEach(([, h], i) => {
    const q = rings[i];
    if (taken.has(i) || h < 24 || h > 180 || area(q) > 1000) return;
    const b = slim(q, h, h > 90 ? 16 : 11);
    if (b) { taken.add(i); footprints.push(q); one = group++; spire(q, b, h, stone(b.x, b.y, ["#b8aa92", "#c9b897", "#a99b86"]), SLATE.has(country) ? "#565c62" : "#8f5343", "usual"); }
  });
  return { buildings: buildings.filter((_, i) => !taken.has(i)), parts: [...parts.filter((_, i) => !gone.has(i)), ...made], footprints, count: group - 50_000 };
}
