// What drives through a 3D city. OpenCities moves 900 cars along the real streets, over the bridges and on the side people
// drive there, but spreads them over the whole city and draws each as the same plain box. Here the same 900 come to the
// streets in view, as what really drives there: scooters and tuk-tuks in Bangkok, bicycles in Amsterdam. How many are out
// follows the local hour. Where a city publishes its counters (live-traffic.js), and the map shows now, the streets are as
// full and as fast as they are at this moment. If anything here fails, the plain cars stay.
import { SHAPES, SIZE } from "./vehicles.js?v=2028.71";
import { readings } from "./live-traffic.js?v=2028.78";
import { smallStreets } from "./drawn-ground.js?v=2028.78";
import { sceneWith } from "./trees.js?v=2028.76";

const METERS = 111320, RAD = Math.PI / 180;
let book = null;
const mixes = () => book ??= fetch("./data/traffic.json?v=2028.71").then((r) => { if (!r.ok) throw new Error("No vehicle list"); return r.json(); }).catch((e) => { book = null; throw e; });

/** What drives at a spot: the city's own list within its reach, else what is usual in its country. */
export function mixAt({ cities, countries }, country, [lat, lng]) {
  let best = null, least = 40;
  for (const c of cities) {
    const far = Math.hypot(c.at[0] - lat, (c.at[1] - lng) * Math.cos(lat * RAD)) * 111.32;
    if (far < least && c.country === country) { least = far; best = c; }
  }
  return best ?? countries[country] ?? countries[""];
}

// How full the streets are, hour by hour, from almost empty to the evening rush
const WEEK = [.14, .09, .07, .06, .09, .2, .46, .82, .95, .8, .7, .72, .76, .76, .78, .84, .93, 1, .96, .8, .62, .48, .36, .24];
const END = [.28, .21, .16, .11, .09, .12, .2, .32, .46, .6, .72, .8, .84, .84, .82, .8, .8, .82, .8, .72, .6, .5, .42, .35];
export function fullness(hour, weekend) {
  const list = weekend ? END : WEEK, i = Math.floor(hour) % 24, t = hour - Math.floor(hour);
  return list[i] * (1 - t) + list[(i + 1) % 24] * t;
}
/** The hour and the day of the week at a place. Without its time zone the sun tells it. */
function clockAt(date, zone, lng) {
  try {
    if (zone) {
      const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(date).map((x) => [x.type, x.value]));
      return { hour: +p.hour + +p.minute / 60, weekend: /Sat|Sun/.test(p.weekday) };
    }
  } catch { /* an unknown zone */ }
  const d = new Date(date.getTime() + lng * 240000);
  return { hour: d.getUTCHours() + d.getUTCMinutes() / 60, weekend: d.getUTCDay() % 6 === 0 };
}

// Meters a second on an open street, and how many ride close together
const PACE = { car: 11, small: 10.5, suv: 11, pickup: 11, van: 10, minibus: 9, bus: 8, double: 8, truck: 8.5, threewheeler: 7.5, motorcycle: 10.5, bicycle: 4.6, cyclerickshaw: 3.2 };
const PACK = { motorcycle: 3, bicycle: 3 };
// How many of each keep to the small streets
const SMALL = { bicycle: .7, motorcycle: .55, cyclerickshaw: .6, threewheeler: .4, small: .3, car: .22, suv: .2, van: .25, pickup: .15 };
const PAINT = ["#e2e0da", "#e2e0da", "#cfd0cf", "#a9adb0", "#77797c", "#3b3d41", "#2b2c2f", "#33465f", "#8a3a34", "#5c6b5c", "#b9a88c"];
const LIGHT = ["#e2e0da", "#dcdcd8", "#c6c8c8", "#a9adb0", "#3b3d41"];
const CLOTH = ["#d8d2c4", "#b9c2c9", "#c98f6a", "#a9b59a", "#3a4250", "#5d6672", "#8c8f91", "#c9c5bb", "#7d4b42", "#53624f", "#a08a66", "#6b7f93", "#b06a4a"];
const SCOOTER = ["#2f3136", "#8f8f8d", "#c9c9c5", "#8a3a34", "#3a5372", "#2b2c2f", "#d8d5cc"], BIKE = ["#2b2c2f", "#45484c", "#6d7276", "#7d4b42", "#41566b", "#55654f"];

const SHADER = `
  varying vec3 vTone; varying float vPart; varying float vGrow;
  void main() {
    vec3 n = normalize(vN), c = vPart < 0.5 ? vColor : vPart < 1.5 ? vec3(0.15, 0.18, 0.21) : vPart < 2.5 ? vec3(0.085) : vPart < 3.5 ? vec3(0.86, 0.85, 0.80) : vPart < 4.5 ? vec3(0.46, 0.09, 0.07) : vPart < 5.5 ? vTone : vPart < 6.5 ? vec3(0.50, 0.37, 0.29) : vec3(0.80, 0.80, 0.78);
    float foot = 0.80 + 0.20 * smoothstep(0.0, 1.1, vUp);
    c *= foot * (0.60 * uShade + 0.46 * uBeam / vec3(1.0, 0.91, 0.76) * max(dot(n, uSun), 0.0)) + spilledOn(vPos, n, vUp);
    float night = uNight;
    #ifdef TUNNELED
    vec4 inside = tunnelAt(vPos, n);
    c = c * inside.a + vColor * inside.rgb;
    night = max(night, 1.0 - inside.a);
    #endif
    if (vPart > 2.5 && vPart < 4.5) c = mix(c, vPart < 3.5 ? vec3(1.0, 0.93, 0.78) : vec3(0.85, 0.10, 0.06), night);
    gl_FragColor = vec4(haze(c, vDist, vPos), 1.0);
  }`;
const SHADE = `
  void main() {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 0.34 * (1.0 - uNight));
  }`;

const pick = (list, t) => list[Math.min(list.length - 1, Math.floor(t * list.length))];
const isCars = (m) => m.isInstancedMesh && m.material?.fragmentShader?.includes("a bumper line");

/** Keeps the traffic of one city. `cars` is the provider's own live list of them. */
export function keepTraffic(canvas, { center, country, zone, map, cars }, { signal, credit, eye }) {
  const phone = Math.min(screen.width, screen.height) < 600, kx = METERS * Math.cos(center[0] * RAD);
  let hour = fullness(12, false), now = false, weekend = false, live = null, slot = 12, asked = -Infinity, started = false;
  const start = async () => {
    const [list, one] = await Promise.all([mixes(), sceneWith(canvas, isCars, signal)]);
    const plain = one?.scene.deref()?.children.find(isCars);
    if (!plain || signal.aborted || cars.length !== plain.count) return;
    run(list, one, plain);
  };

  function run(list, one, plain) {
    const scene = one.scene.deref(), N = phone ? Math.min(cars.length, 420) : cars.length, mix = mixAt(list, country, center);
    const source = plain.material.fragmentShader, cut = source.lastIndexOf("void main()"), vertex = plain.material.vertexShader;
    if (cut < 0 || !vertex.includes("vColor = instanceColor;") || !source.includes("vec3 spilledOn(") || !source.includes("vec3 haze(")) return;
    // Its own colors tell whether they are kept as written
    const first = plain.instanceColor?.array[0] ?? .945, linear = first < .92;
    const tint = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), gray = c[0] * .3 + c[1] * .59 + c[2] * .11; return c.map((w) => { const v = (w * .76 + gray * .24) * .93; return linear ? v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 : v; }); };

    // The streets, as the cars know them
    const routes = new Map();
    for (const s of cars) {
      const r = routes.get(s.route) ?? { route: s.route, points: s.points, heights: s.heights, lengths: s.lengths, total: s.total, ways: [] };
      const way = { lane: s.lane, offset: s.offset, shifts: s.shifts, marked: s.marked, dir: Math.sign(s.speed) };
      if (!r.ways.some((w) => w.dir === way.dir && w.lane === way.lane && w.offset === way.offset)) r.ways.push(way);
      routes.set(s.route, r);
    }
    for (const r of routes.values()) if (r.ways.length === 1 && r.ways[0].lane === undefined) r.ways.push({ ...r.ways[0], dir: -r.ways[0].dir });
    // A freeway is 16 meters wide on the provider's map, or runs wide and raised. Nothing on two or three wheels goes there.
    for (const r of routes.values()) r.fast = r.ways.every((w) => Math.abs(w.offset - 2) < .01) || Boolean(r.heights && r.total > 500 && r.ways.every((w) => w.offset < 2.2 && w.offset > 1.9));
    const marked = (r) => { // a spot every 20 m along a street
      const marks = []; let run = 0; r.points.slice(1).forEach((b, i) => { const a = r.points[i], l = r.lengths[i]; for (let d = 10; d < l; d += 20) marks.push({ r, at: run + d, x: a.x + (b.x - a.x) * d / l, z: -(a.y + (b.y - a.y) * d / l) }); if (l <= 10) marks.push({ r, at: run + l / 2, x: (a.x + b.x) / 2, z: -(a.y + b.y) / 2 }); run += l; });
      return marks;
    };
    const marks = [...routes.values()].flatMap(marked);

    // What each one is. Those that ride in packs need fewer leaders.
    const split = [], share = { ...mix.share };
    const add = (kind, much, livery) => { if (much > 0) split.push({ kind, much: much / (PACK[kind] ? (PACK[kind] + 1) / 2 : 1), livery }); };
    const small = mix.small ?? .35, suv = mix.suv ?? .25;
    add("small", share.car * small); add("suv", share.car * suv); add("car", share.car * (1 - small - suv)); add("car", share.taxi, mix.taxi); add("bus", share.bus * (1 - (mix.bus?.double ?? 0)), mix.bus?.colors); add("double", share.bus * (mix.bus?.double ?? 0), mix.bus?.colors);
    for (const k of ["pickup", "van", "minibus", "truck", "threewheeler", "motorcycle", "bicycle", "cyclerickshaw"]) add(k, share[k], mix[k]);
    const sum = split.reduce((n, s) => n + s.much, 0);
    const kindFor = (t) => { let left = t * sum; for (const s of split) if ((left -= s.much) <= 0) return s; return split.at(-1); };

    const chance = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    const riders = [], of = {};
    const slots = cars.slice(0, N).map((car, i) => {
      // Spread evenly over the kinds, in an order that does not repeat
      const { kind, livery } = kindFor((i * .6180339887 + .37) % 1), [long, wide] = SIZE[kind], many = PACK[kind] ? 1 + Math.floor(chance(i, 1) * PACK[kind]) : 1;
      const slot = { i, car, kind, long, wide, rank: chance(i, 2), grown: 0, pace: PACE[kind] * (.86 + .28 * chance(i, 3)), side: chance(i, 4), items: [] };
      for (let j = 0; j < many; j++) {
        const c = (k) => chance(i * 7 + j, k + 10), [body, roof] = (livery ? pick(livery, c(1)) : pick(kind === "motorcycle" ? SCOOTER : kind === "bicycle" ? BIKE : kind === "bus" || kind === "double" || kind === "truck" || kind === "van" || kind === "minibus" ? LIGHT : PAINT, c(1))).split("/");
        const second = kind === "motorcycle" || kind === "bicycle" ? pick(CLOTH, c(2)) : roof ?? body;
        const item = { slot, behind: j ? j * (long + .7) + c(3) * 1.6 : 0, aside: many > 1 ? (c(4) - .5) * (kind === "bicycle" ? 1 : 2.2) : 0, body: tint(body), second: tint(second) };
        slot.items.push(item); riders.push(item); (of[kind] ??= []).push(item);
      }
      return slot;
    });

    // Their meshes, with the city's own light, haze, night and tunnels
    const Geometry = Object.getPrototypeOf(plain.geometry.constructor), Many = plain.instanceMatrix.constructor, Each = Object.getPrototypeOf(plain.geometry.attributes.position.constructor);
    const dressed = (fragment, vertexOf, more) => {
      const { uniforms } = plain.material;
      plain.material.uniforms = {}; // they are shared, not copied
      const m = plain.material.clone();
      plain.material.uniforms = uniforms;
      return Object.assign(m, { uniforms, fragmentShader: fragment, vertexShader: vertexOf, ...more });
    };
    const defines = Object.fromEntries(Object.entries(plain.material.defines ?? {}).filter(([k]) => k !== "CLOSE"));
    const paint = dressed(source.slice(0, cut) + SHADER, "attribute float aPart; attribute vec3 aTone; varying vec3 vTone; varying float vPart;\n" + vertex.replace("vColor = instanceColor;", "vColor = instanceColor; vTone = aTone; vPart = aPart;"), { defines });
    const shade = dressed(source.slice(0, cut) + SHADE, vertex.replace("vColor = instanceColor;", "vColor = vec3(0.0);"), { defines: { ...defines }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20 });
    const shapeOf = ({ position, normal, part }) => {
      const g = new Geometry();
      g.setAttribute("position", new Each(new Float32Array(position), 3)); g.setAttribute("normal", new Each(new Float32Array(normal), 3)); g.setAttribute("aPart", new Each(new Float32Array(part), 1));
      return g;
    };
    const meshes = [], mesh = (g, material, count) => {
      const m = new plain.constructor(g, material, count);
      m.frustumCulled = false; m.count = 0; m.renderOrder = plain.renderOrder; m.userData.sw = true;
      scene.add(m); meshes.push(m);
      return m;
    };
    const kinds = Object.entries(of).map(([kind, items]) => {
      const g = shapeOf(SHAPES[kind]()), tone = new Many(new Float32Array(items.length * 3), 3);
      g.setAttribute("aTone", tone);
      const m = mesh(g, paint, items.length);
      m.instanceColor = new Many(new Float32Array(items.length * 3), 3);
      return { kind, items, m, tone };
    });
    const flat = { position: [-.5, .06, .5, .5, .06, .5, .5, .06, -.5, -.5, .06, .5, .5, .06, -.5, -.5, .06, -.5], normal: Array.from({ length: 18 }, (_, i) => i % 3 === 1 ? 1 : 0), part: [0, 0, 0, 0, 0, 0] };
    const under = mesh(shapeOf(flat), shade, riders.length);
    plain.layers.mask = 0; // the plain ones drive on, unseen
    one.also = frame;

    // Bring them to the streets in view
    let spot = { x: 0, z: 0, reach: 900 }, near = [], lanes = [], alleys = [], room = 1, read = null, seen = -1, last = performance.now(), sorted = 0;
    const look = () => {
      const e = eye();
      if (!e) return;
      const x = (e.at[1] - center[1]) * kx, z = -(e.at[0] - center[0]) * METERS, reach = Math.max(420, Math.min(phone ? 900 : 1500, e.distance * 1.05));
      if (near.length && Math.hypot(x - spot.x, z - spot.z) < reach * .12 && Math.abs(reach / spot.reach - 1) < .15) return;
      spot = { x, z, reach };
      near = marks.filter((m) => Math.hypot(m.x - x, m.z - z) < reach);
      count();
      if (!read || Math.hypot(x - read.x, z - read.z) + reach > read.reach) fetchLanes(read = { x, z, reach: reach + 500 });
    };
    const count = () => {
      lanes = alleys.filter((m) => Math.hypot(m.x - spot.x, m.z - spot.z) < spot.reach);
      // At the busiest hour one every 26 m each way on a street, and one every 45 m on a small one
      room = Math.min(1, (near.reduce((n, m) => n + (m.r.ways[0].offset < 2.2 ? 2 : 1), 0) * 40 / 26 + lanes.length * 20 / 45) / N);
    };
    const fetchLanes = async (here) => {
      const list = await smallStreets(map, [here.x, -here.z], here.reach).catch(() => []);
      if (signal.aborted || here !== read) return;
      alleys = list.flatMap(([wide, ...p], i) => {
        const points = []; for (let j = 0; j < p.length; j += 2) points.push({ x: p[j], y: p[j + 1] });
        const lengths = points.slice(1).map((b, j) => Math.hypot(b.x - points[j].x, b.y - points[j].y)), total = lengths.reduce((a, b) => a + b, 0);
        if (total < 50) return [];
        const way = { offset: wide / 4 };
        return marked({ route: `${here.x | 0},${here.z | 0}:${i}`, points, lengths, total, small: true, ways: [{ ...way, dir: 1 }, { ...way, dir: -1 }] });
      });
      count();
      for (const s of slots) if (s.r && SMALL[s.kind] && Math.random() < SMALL[s.kind] && lanes.length) settle(s, false);
    };
    const settle = (slot, first) => {
      const slow = slot.kind === "bicycle" || slot.kind === "cyclerickshaw";
      const barred = slow || slot.kind === "motorcycle" || slot.kind === "threewheeler";
      const back = lanes.length && (!near.length || Math.random() < (SMALL[slot.kind] ?? 0) * Math.min(1, lanes.length / near.length)) ? lanes : near;
      let m = back[Math.floor(Math.random() * back.length)];
      for (let i = 0; barred && m.r.fast && i < 8; i++) m = back[Math.floor(Math.random() * back.length)];
      const way = pick(m.r.ways, Math.random()), { car } = slot;
      // The provider keeps to the inner of two lanes on a wide road. A quarter or an eighth of its width tells how wide it is.
      const two = !way.marked && way.offset < 2.2 && !m.r.small, half = way.offset * (two ? 4 : 2);
      // Bicycles keep to the curb, scooters there too or between two lanes
      let offset = way.offset, at = 0;
      if (!way.marked) offset = slow ? half - (m.r.small ? .3 : .9) : slot.kind === "motorcycle" ? two && slot.side > .5 ? way.offset * 2 : half - (m.r.small ? .3 : .8) : two && (slot.long > 6 || slot.side > .45) ? way.offset * 3 : way.offset;
      const line = `${m.r.route}${way.dir > 0 ? "+" : "-"}${way.lane ?? ""}${slow ? "s" : slot.kind === "motorcycle" ? two && slot.side > .5 ? "n" : "m" : offset > way.offset ? "o" : ""}`;
      // Not where another one already is
      const there = slots.filter((o) => o !== slot && o.line === line);
      for (let i = 0; i < 6; i++) { at = Math.min(m.r.total - .1, Math.max(.1, m.at + Math.random() * 18 - 9 + i * way.dir * 9)); if (!there.some((o) => Math.abs(o.car.at - at) < (o.long + slot.long) * .9 + 2)) break; }
      Object.assign(car, { route: m.r.route, points: m.r.points, heights: m.r.heights, lengths: m.r.lengths, total: m.r.total, at, lane: way.lane, offset, shifts: way.shifts, marked: way.marked });
      slot.line = line;
      slot.dir = way.dir; slot.r = m.r;
      car.speed = slot.dir * slot.pace; car.now = slot.pace; slot.grown = first ? 1 : 0; slot.fresh = true;
    };
    /** How full and how fast a slot's own street is. */
    const streetOf = (slot) => live?.near(slot.r, slot.dir, slot.car.at) ?? null;

    function order() {
      const lines = new Map();
      for (const s of slots) {
        const r = streetOf(s), full = r ? r.full : hour;
        s.out = s.rank < full * room;
        s.goal = s.pace * (r ? Math.min(1.5, r.pace) : 1.18 - .42 * hour);
        if (s.out) lines.has(s.line) ? lines.get(s.line).push(s) : lines.set(s.line, [s]);
      }
      for (const line of lines.values()) {
        line.sort((a, b) => (b.car.at - a.car.at) * a.dir);
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1], s = line[i], gap = Math.abs(a.car.at - s.car.at) - (a.long + s.long) * .8 - (a.items.at(-1)?.behind ?? 0);
          if (gap < 9) s.goal = Math.min(s.goal, gap < 1 ? a.goal * .45 : a.goal * (.6 + .4 * gap / 9));
        }
      }
      for (const s of slots) s.car.speed = s.dir * Math.max(.2, s.goal);
    }

    function frame(camera) {
      if (signal.aborted) return;
      const made = plain.instanceMatrix.version;
      if (made === seen) return;
      seen = made;
      const t = performance.now(), dt = Math.min(.1, (t - last) / 1000); last = t;
      look();
      if (!near.length && !lanes.length) { for (const m of meshes) m.visible = false; return; }
      const M = plain.instanceMatrix.array, { x: ex, y: ey, z: ez } = camera.position;
      for (const s of slots) {
        const k = s.i * 16;
        if (!s.r) settle(s, true);
        else if (!s.fresh && Math.hypot(M[k + 12] - spot.x, M[k + 14] - spot.z) > spot.reach * 1.12) settle(s, false);
      }
      if (t - sorted > 180) { sorted = t; order(); }
      let shades = 0;
      for (const { kind, items, m, tone } of kinds) {
        const out = m.instanceMatrix.array, color = m.instanceColor.array, two = tone.array;
        let n = 0;
        for (const it of items) {
          const s = it.slot, k = s.i * 16;
          if (s.fresh) continue; // not yet on its new street
          // At the end of a street they shrink away, for they start over at the other end
          const end = Math.min(1, Math.max(0, (Math.min(s.car.at, s.car.total - s.car.at) - 1) / 9));
          if (it === s.items[0]) s.grown = Math.max(0, Math.min(1, s.grown + (s.out ? dt : -dt) * 1.6));
          const grow = s.grown * end;
          if (grow < .02) continue;
          let fx = M[k + 8], fy = M[k + 9], fz = M[k + 10], l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
          let rx = M[k], rz = M[k + 2]; l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
          const x = M[k + 12] - fx * it.behind + rx * it.aside, y = M[k + 13] - fy * it.behind, z = M[k + 14] - fz * it.behind + rz * it.aside;
          // True to size up close. From high above they are drawn larger, or a scooter would be less than a dot.
          const far = Math.hypot(x - ex, y - ey, z - ez), size = grow * (1 + Math.min(1, Math.max(0, (far - 90) / 900)) * (s.long < 3 ? 1.5 : s.long > 6 ? .45 : .8));
          const ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx, o = n * 16; // straight up from the street
          out[o] = rx * size; out[o + 1] = 0; out[o + 2] = rz * size; out[o + 3] = 0;
          out[o + 4] = ux * size; out[o + 5] = uy * size; out[o + 6] = uz * size; out[o + 7] = 0;
          out[o + 8] = fx * size; out[o + 9] = fy * size; out[o + 10] = fz * size; out[o + 11] = 0;
          out[o + 12] = x; out[o + 13] = y; out[o + 14] = z; out[o + 15] = 1;
          color.set(it.body, n * 3); two.set(it.second, n * 3);
          if (far < 900) { const S = under.instanceMatrix.array, q = shades++ * 16; for (let i = 0; i < 16; i++) S[q + i] = out[o + i]; const w = s.wide * 1.12, g = s.long * 1.06; for (let i = 0; i < 3; i++) { S[q + i] *= w; S[q + 8 + i] *= g; } }
          n++;
        }
        m.count = n; m.visible = n > 0 && plain.visible;
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = tone.needsUpdate = true;
      }
      under.count = shades; under.visible = shades > 0 && plain.visible; under.instanceMatrix.needsUpdate = true;
      for (const s of slots) s.fresh = false;
      if (asked === -Infinity || now && t - asked > 60000) refresh(t);
    }
    async function refresh(t) {
      asked = t;
      const wanted = now ? "now" : slot;
      // If the city does not answer now, its usual traffic at this hour stands in
      const got = await readings(center, [...routes.values()], wanted).catch(() => now ? readings(center, [...routes.values()], slot) : null).catch(() => null);
      if (signal.aborted || wanted !== (now ? "now" : slot)) return;
      live = got;
      if (got) credit(got.name, got.href);
    }
    signal.addEventListener("abort", () => {
      if (one.also === frame) one.also = null;
      for (const m of meshes) { scene.remove(m); m.geometry.dispose(); m.dispose?.(); }
      paint.dispose(); shade.dispose();
    }, { once: true });
  }

  return {
    /** The moment the map shows. */
    time(date, place) {
      const c = clockAt(date, place?.zone ?? zone, center[1]);
      hour = fullness(c.hour, weekend = c.weekend);
      const current = Math.abs(date - Date.now()) < 20 * 60000;
      const at = Math.floor(c.hour) % 24 + (c.weekend ? 24 : 0);
      if (current !== now || !current && at !== slot) { asked = -Infinity; live = null; }
      now = current; slot = at;
      if (!started) { started = true; start().catch(() => {}); }
    },
  };
}
