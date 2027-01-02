// The air over a city: how much rain, snow, cloud, mist and smoke there really is, for both 3D maps.
import { weathered } from "./city-skin.js?v=2028.62";
import { holdGround } from "./ground.js?v=2028.70";
import { waterIn } from "./water.js";
import { foliageIn } from "./foliage.js";
const ask = async (host, path, at, when, names) => {
  const q = new URLSearchParams({ latitude: at.lat.toFixed(2), longitude: at.lng.toFixed(2) });
  if (when) { const hour = when.toISOString().slice(0, 13) + ":00"; q.set("start_hour", hour); q.set("end_hour", hour); }
  q.set(when ? "hourly" : "current", names);
  const resp = await fetch(`https://${host}.open-meteo.com/v1/${path}?${q}`, { signal: AbortSignal.timeout(4500) });
  if (!resp.ok) return null;
  const got = await resp.json();
  return got.current ?? (got.hourly && Object.fromEntries(Object.entries(got.hourly).map(([k, v]) => [k, v[0]])));
};

/** What is in the air at a spot at this moment, or at an hour of the coming days. Amounts are per hour. */
export async function readAir(lat, lng, when = null) {
  const at = { lat: Number(lat), lng: Number(lng) };
  const [sky, dirt] = await Promise.all([
    ask("api", "forecast", at, when, "weather_code,cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation,snowfall,visibility,snow_depth,relative_humidity_2m"),
    ask("air-quality-api", "air-quality", at, when, "pm2_5,pm10,aerosol_optical_depth,dust").catch(() => null),
  ]);
  if (!Number.isFinite(sky?.weather_code)) return null;
  const each = 3600 / (sky.interval || 3600), code = sky.weather_code, part = (v) => (Number.isFinite(v) ? v / 100 : 0);
  const snows = [71, 73, 75, 77, 85, 86].includes(code) || sky.snowfall > 0;
  const rains = !snows && (code >= 51 || sky.precipitation > 0);
  return {
    // The code still says rain or snow when too little falls to measure
    rain: rains ? Math.max(.15, sky.precipitation * each) : 0, snow: snows ? Math.max(.15, sky.precipitation * each) : 0,
    low: part(sky.cloud_cover_low), mid: part(sky.cloud_cover_mid), high: part(sky.cloud_cover_high),
    lying: sky.snow_depth || 0, sees: code === 45 || code === 48 ? Math.min(sky.visibility ?? 800, 800) : sky.visibility ?? null,
    damp: part(sky.relative_humidity_2m), fine: dirt?.pm2_5 ?? null, coarse: dirt?.pm10 ?? null, depth: dirt?.aerosol_optical_depth ?? null, dust: dirt?.dust ?? 0,
  };
}

/** A whole day, from that day's own totals. What falls in a day falls in about a quarter of it. */
export function dayAir({ atmosphere, precipMm, cloudPct } = {}, extra = null) {
  const wet = !Number.isFinite(precipMm) ? 2 : precipMm < 1 ? 0 : precipMm / 6; // under a millimeter is not a wet day
  const cover = Number.isFinite(cloudPct) ? cloudPct / 100 : { rainy: .9, snowy: .9, cloudy: .85 }[atmosphere] ?? .15;
  return {
    low: cover, mid: 0, high: cover * .5, lying: 0, sees: null, damp: .6, fine: null, coarse: null, depth: null, dust: 0, ...extra,
    ...(extra && { low: cover, mid: 0 }), rain: atmosphere === "rainy" ? wet : 0, snow: atmosphere === "snowy" ? wet : 0,
  };
}

/** How much light each meter of air takes away: by particles, which swell when it is damp (IMPROVE), and by everything else in how far one can see (Koschmieder). */
export function thickness({ fine, coarse, damp, sees }) {
  const dirt = fine == null ? 0 : 1e-6 * (3.5 * fine * (1 - Math.min(damp, .95)) ** -.45 + .6 * Math.max(0, (coarse ?? fine) - fine));
  return { dirt, all: Math.max(dirt, sees ? 3.912 / sees : 0) };
}

// Sunlight on its way down, as in the Universe's air (Bodhaine 1999, Serdyuchenko 2014): what molecules and ozone take of red, green and blue from straight above
const WAVE = [.61, .55, .465], CLEAR = WAVE.map((w, k) => .0971 * (.55 / w) ** 4 + [.04, .027, .003][k]);
export const light = (c) => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
/** The color of the sun at a height in degrees, its brightest part 1, and how much of it particles leave. */
export function sunColor(height, { depth, dust, fine }) {
  const h = Math.max(height, 0), through = 1 / (Math.sin(h * Math.PI / 180) + .50572 * (h + 6.07995) ** -1.6364);
  const spread = dust > (fine ?? 0) ? .3 : 1.3, tau = depth ?? .08; // desert dust is coarse and hardly colors, smoke is fine and does
  const c = WAVE.map((w, k) => Math.exp(-(CLEAR[k] + tau * (.55 / w) ** spread) * through) ** (1 / 2.2)), top = Math.max(...c, 1e-9);
  return { color: c.map((v) => v / top), left: Math.exp(-tau * through) ** (1 / 2.2) };
}

/** The color smoke or dust gives the air, and how strongly. */
export function stain(air) {
  const { dirt, all } = thickness(air), much = all ? dirt / all * (1 - Math.exp(-dirt / 4e-4)) : 0;
  return { much, color: air.dust > (air.fine ?? 0) ? [1.16, .98, .74] : [1.07, 1, .87] };
}

// OpenCities works its sky out from air, haze and two layers of cloud, and its distance from how clear the air is, but only takes a word like "rain".
// This hands it the real amounts on their way to the graphics card. Should its names ever change, nothing matches and it simply looks as it always did.
const NAMES = new Set(["uFar", "uHorizon", "uMid", "uBeam", "uAir", "uCloud", "uMore", "uLevel", "uSnow", "uStorm", "uSky", "uGlare", "uShade", "uGround", "uRain", "uFrost"]);
const held = new WeakMap();

// Weather turns in its own order: the sky first, the light under it, then the distance, and what falls comes last. It
// leaves the other way round. OpenCities turns all of it at once, fastest in the first moment. It still does, and this
// shows it at the weather's own pace: from when to when each part moves, as shares of the whole turn.
const COMES = { sky: [0, .82], light: [.06, .86], far: [.2, .96], falls: [.5, 1], lies: [.5, 1] }, GOES = { sky: [.12, 1], light: [.2, 1], far: [.04, .76], falls: [0, .4], lies: [.24, 1] };
const PART = { uStorm: "sky", uAir: "sky", uSky: "sky", uMid: "sky", uHorizon: "sky", uGlare: "sky", uBeam: "light", uShade: "light", uGround: "light", uFar: "far", uRain: "lies", uSnow: "lies", uFrost: "lies" };
const TURN = 4200; // ms
const ease = (u) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);

// A storm in OpenCities is one even gray laid over the whole sky. Here it is cloud: it comes up from the horizon, heaped
// at its edge, and hangs in soft folds that drift.
const FRONT = `
  uniform float swTime;
  float swDot(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float swSoft(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(swDot(i), swDot(i + vec2(1, 0)), f.x), mix(swDot(i + vec2(0, 1)), swDot(i + 1.), f.x), f.y); }
  float swHeap(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * swSoft(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.3; a *= .5; } return s * 1.066; }
  vec2 swOver(vec3 d) { return d.xz / (max(d.y, 0.) + .2); }
  float swFront(vec3 d) {
    if (uStorm <= .001 || uStorm >= .999) return uStorm;
    float heaps = swHeap(swOver(d) * 1.35 + swTime * vec2(.03, .012));
    float late = clamp(.06 + .56 * smoothstep(0., .62, d.y) + .12 * d.x + .95 * (heaps - .5), 0., 1.);
    return smoothstep(0., 1., uStorm * 1.9 - .9 * late);
  }
  vec3 swFolds(vec3 c, vec3 d, float storm) {
    if (storm <= .001) return c;
    vec2 p = swOver(d) * vec2(.9, 1.3) + swTime * vec2(.02, .008);
    float folds = swHeap(p + .9 * swHeap(p * .6 + 3.1)) - .5, deep = smoothstep(.0, .2, d.y);
    return c * (1. + storm * deep * (.62 * folds) - .5 * storm * (1. - storm) * deep);
  }
`;
/** The sky's own program with that in it, or as it was when it reads differently than expected. */
function clouded(source) {
  const start = /varying vec3 vDir;\s*void main\(\) \{\s*vec3 d = normalize\(vDir\);\s*float up = d\.y;/, end = /\n\s*\/\/ A little noise hides the bands/;
  const a = start.exec(source), b = a && end.exec(source);
  if (!b || !source.includes("mix(uMid, uHorizon * 0.88, uStorm)")) return source;
  const body = source.slice(a.index + a[0].length, b.index).replace(/\buStorm\b/g, "storm").replace(/\buAir\b/g, "drawn");
  return source.slice(0, a.index) + "varying vec3 vDir;\n" + FRONT + "  void main() {\n    vec3 d = normalize(vDir);\n    float up = d.y, storm = swFront(d), drawn = min(1., uAir / max(1. - uStorm, .02)) * (1. - storm);"
    + body + "\n    c = swFolds(c, d, storm);" + source.slice(b.index);
}

// In the viewer's clear range, both haze weights are exactly zero.
// Keep the day/night grading and skip the dome lookup and extinction.
function clearAir(source) {
  if (!source.includes("swFoliage(") && !source.includes("swWaterGlint(")) return source;
  const ray = "vec3 way = at - cameraPosition; float t = max(length(way), 0.001); way /= t;";
  if (!["vec3 haze(vec3 c, float d, vec3 at)", "max(t / uFar - 0.2, 0.0)",
    "smoothstep(uFar * 0.5, uFar * 1.25, d)", "vec3 through = exp(-much"].every(s => source.includes(s))) return source;
  return source.replace(ray, `${ray}
    if (t <= 0.2 * uFar && d <= 0.5 * uFar) return c;`);
}

function takeHold(gl) {
  const at = new Map(), state = { change: null, again, turn };
  const real = { find: gl.getUniformLocation, 1: gl.uniform1f, 3: gl.uniform3f, 4: gl.uniform4f, use: gl.useProgram, write: gl.shaderSource };
  let sky = null, move = null;
  /** How much of its way a part has gone. */
  const gone = (part) => { const [a, b] = move.order[part]; return ease(((performance.now() - move.since) / TURN - a) / (b - a)); };
  const put = (spot, one, raw) => {
    let now = state.change?.(one, raw) ?? raw;
    const part = raw.length === 4 || (one.falls && one.name !== "uHorizon") ? null : PART[one.name];
    // How far one sees closes in evenly for the eye when it is counted in times, not in meters
    if (move && part && one.from) { const k = gone(part); now = now.map((v, i) => { const u = one.from[i]; return part === "far" && u > 0 && v > 0 ? u * (v / u) ** k : u + (v - u) * k; }); }
    if (move && one.falls && one.name === "uLevel" && move.starts) now = [now[0] * gone("falls")];
    real[raw.length].call(gl, spot, ...(one.shown = now));
  };
  /** Everything the change touches goes there from how it looks now. */
  function turn(comes, starts) {
    for (const one of at.values()) one.from = one.shown;
    const mine = move = { since: performance.now(), order: comes ? COMES : GOES, starts };
    requestAnimationFrame(function step() {
      if (move !== mine) return;
      if (performance.now() - mine.since >= TURN) { move = null; for (const one of at.values()) one.from = null; }
      again();
      if (move) requestAnimationFrame(step);
    });
  }
  gl.shaderSource = (shader, source) => real.write.call(gl, shader, clearAir(foliageIn(waterIn(weathered(clouded(source))))));
  gl.useProgram = function (program) {
    real.use.call(gl, program);
    if (program && program === sky?.program) real[1].call(gl, sky.spot, (performance.now() / 1000) % 3600);
  };
  gl.getUniformLocation = function (program, name) {
    const spot = real.find.call(gl, program, name);
    if (spot && name === "swTime") sky = { program, spot };
    if (spot && NAMES.has(name)) at.set(spot, { name, program, falls: Boolean(real.find.call(gl, program, "uMoved")), raw: null });
    return spot;
  };
  for (const n of [1, 3, 4]) gl["uniform" + n + "f"] = function (spot, a, b, c, d) {
    const one = at.get(spot);
    if (!one) return n === 1 ? real[1].call(gl, spot, a) : n === 3 ? real[3].call(gl, spot, a, b, c) : real[4].call(gl, spot, a, b, c, d);
    put(spot, one, one.raw = [a, b, c, d].slice(0, n));
  };
  // Asking the card whether a program is still there would wait for everything it is building, so it is noted here
  const drop = gl.deleteProgram;
  gl.deleteProgram = function (program) {
    for (const [spot, one] of at) if (one.program === program) at.delete(spot);
    if (sky?.program === program) sky = null;
    return drop.call(gl, program);
  };
  // The renderer only sends what changed on its side, so a change on this side is sent again here
  function again() {
    if (gl.isContextLost()) return;
    const before = gl.getParameter(gl.CURRENT_PROGRAM);
    let now = before;
    for (const [spot, one] of at) {
      if (!one.raw) continue;
      if (now !== one.program) real.use.call(gl, now = one.program);
      put(spot, one, one.raw);
    }
    if (now !== before) real.use.call(gl, before);
  }
  return state;
}

/** Has to run before the first city is made. Only canvases inside `.sw-detailed` are touched. */
export function watchCanvases() {
  const proto = HTMLCanvasElement.prototype, real = proto.getContext;
  if (real.sw) return;
  proto.getContext = function (kind, ...rest) {
    // OpenCities asks for edges smoothed four times over. With its tiny far houses and very long shader that
    // took 2 to 6 seconds to start and 7 frames a second; without it 50, and on a sharp screen it looks the same.
    // Its last picture is kept, so that it can fade when the page moves on.
    if (kind === "webgl2" && rest[0]?.antialias && this.closest(".sw-detailed")) rest[0] = { ...rest[0], antialias: false, preserveDrawingBuffer: true };
    const gl = real.call(this, kind, ...rest);
    if (gl && kind === "webgl2" && !held.has(this) && this.closest(".sw-detailed")) { held.set(this, takeHold(gl)); holdGround(this, gl); }
    return gl;
  };
  proto.getContext.sw = true;
}

/** Puts real air into a city. `height` is the sun's, `away` how far the eye is from what it looks at, in meters. */
export function fillAir(canvas, air, height, away) {
  const state = held.get(canvas);
  if (!state) return;
  // The first air it gets it opens in. After that the weather turns, unless only the sun or the eye has moved.
  const key = JSON.stringify(air ?? null), turns = state.key !== undefined && key !== state.key && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wet = (a) => a?.rain || a?.snow || 0, shut = (a) => a ? 1 - (1 - a.low) * (1 - a.mid) : 0, was = state.air;
  if (turns) state.turn(wet(air) > wet(was) || (!wet(was) && shut(air) >= shut(was)), !wet(was));
  state.key = key; state.air = air;
  if (!air) { state.change = null; state.again(); return; }
  const { all } = thickness(air), { much, color } = stain(air), sun = sunColor(height, air);
  // However thick the air, the place itself stays in sight
  const far = all ? Math.max(2.3 / all, 1400, away * 1.6) : Infinity;
  const falls = .35 + .34 * Math.log1p(wet(air) || wet(was)), lies = air.rain ? 0 : Math.min(1, air.lying / .06);
  const low = 1 - (1 - air.low) * (1 - air.mid);
  const tint = (c) => { const l = light(c); return c.map((v, k) => v + (l * color[k] - v) * much * .85); };
  state.change = ({ name, falls: drop }, raw) => {
    if (raw.length === 1) return name === "uFar" ? [Math.min(raw[0], far)] : name === "uLevel" && drop ? [raw[0] * falls] : name === "uSnow" && !drop ? [Math.max(raw[0], lies)] : raw;
    if (raw.length === 3) {
      if (name !== "uBeam") return name === "uHorizon" || name === "uMid" ? tint(raw) : raw;
      if (height <= 0) return raw;
      const l = light(raw) / light(sun.color) * Math.max(.45, sun.left);
      return sun.color.map((v, k) => raw[k] + (v * l - raw[k]) * Math.min(1, height / 3));
    }
    const [x, y, z, w] = raw;
    // Its haze lies 1300 meters deep, so this many times its own amount adds up to the depth measured from space
    if (name === "uAir") return [x, air.depth == null ? y : Math.max(y, air.depth * 116), z, w];
    if (name === "uCloud") return [low < .03 ? 0 : .1 + .6 * low, y, z, (w > 0 ? .45 : 0) * air.high];
    return [x, air.low < .1 && air.mid > .2 ? 3200 : y, z, w];
  };
  state.again();
}
