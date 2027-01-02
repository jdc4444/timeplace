// The air over a city: how much rain, snow, cloud, mist and smoke there really is, for both 3D maps.
import { holdGround } from "./ground.js?v=2028.51";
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
const NAMES = new Set(["uFar", "uHorizon", "uMid", "uBeam", "uAir", "uCloud", "uMore", "uLevel", "uSnow"]);
const held = new WeakMap();
function takeHold(gl) {
  const at = new Map(), state = { change: null, again };
  const real = { find: gl.getUniformLocation, 1: gl.uniform1f, 3: gl.uniform3f, 4: gl.uniform4f };
  const put = (spot, one, raw) => real[raw.length].call(gl, spot, ...(state.change?.(one, raw) ?? raw));
  gl.getUniformLocation = function (program, name) {
    const spot = real.find.call(gl, program, name);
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
    return drop.call(gl, program);
  };
  // The renderer only sends what changed on its side, so a change on this side is sent again here
  function again() {
    if (gl.isContextLost()) return;
    const before = gl.getParameter(gl.CURRENT_PROGRAM);
    let now = before;
    for (const [spot, one] of at) {
      if (!one.raw) continue;
      if (now !== one.program) gl.useProgram(now = one.program);
      put(spot, one, one.raw);
    }
    if (now !== before) gl.useProgram(before);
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
  if (!air) { state.change = null; state.again(); return; }
  const { all } = thickness(air), { much, color } = stain(air), sun = sunColor(height, air);
  // However thick the air, the place itself stays in sight
  const far = all ? Math.max(2.3 / all, 1400, away * 1.6) : Infinity;
  const falls = .35 + .34 * Math.log1p(air.rain || air.snow), lies = air.rain ? 0 : Math.min(1, air.lying / .06);
  const low = 1 - (1 - air.low) * (1 - air.mid);
  const tint = (c) => { const l = light(c); return c.map((v, k) => v + (l * color[k] - v) * much * .85); };
  state.change = ({ name, falls: drop }, raw) => {
    if (raw.length === 1) return name === "uFar" ? [Math.min(raw[0], far)] : name === "uLevel" && drop ? [raw[0] * falls] : name === "uSnow" && !drop ? [Math.max(raw[0], lies)] : raw;
    if (raw.length === 3) {
      if (name !== "uBeam") return tint(raw);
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
