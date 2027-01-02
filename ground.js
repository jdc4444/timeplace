// The ground of a detailed city, close up. OpenCities lays one photo over a whole city: past its middle a
// pixel is 3 to 6 meters wide, and near the ground that is a smear. Here the land round the place gets
// its own sharp aerial photo from the country's open survey, in the colors the city already has.
// Without one the smear is evened out, and grass and soil get a fine grain. Nothing here delays the city.
import { drawnIn } from "./drawn-ground.js?v=2028.70";
const METERS = 111320, HALF = 280;
const held = new WeakMap();

// Map tiles by country. All are open data that may be shown with their name. The United States' own service is slow,
// so the listed places there have a photo of their own in data/ground/ (USDA NAIP, public domain).
const tiles = (url) => (z, x, y) => url.replace("{z}", z).replace("{x}", x).replace("{y}", y);
const SOURCES = {
  fr: ["© IGN", "https://geoservices.ign.fr", tiles("https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}")],
  es: ["CC BY 4.0 scne.es", "https://www.scne.es", tiles("https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}")],
  ch: ["© swisstopo", "https://www.swisstopo.admin.ch", tiles("https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg")],
  nl: ["Beeldmateriaal.nl", "https://www.beeldmateriaal.nl", tiles("https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg")],
  at: ["basemap.at", "https://basemap.at", tiles("https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg")],
  jp: ["GSI Japan", "https://maps.gsi.go.jp/development/ichiran.html", tiles("https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg")],
  cz: ["© ČÚZK", "https://www.cuzk.gov.cz", tiles("https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}")],
  be: ["Digitaal Vlaanderen", "https://www.vlaanderen.be/digitaal-vlaanderen", tiles("https://geo.api.vlaanderen.be/OMWRGBMRVL/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=omwrgbmrvl&STYLE=&FORMAT=image/png&TILEMATRIXSET=GoogleMapsVL&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}")],
};
const ZOOM = 18, WORLD = 40075016.686, ONE = WORLD / 2 ** ZOOM;
const across = (lat) => METERS * Math.cos(lat * Math.PI / 180);
const away = (a, b) => Math.max(Math.abs(a.lat - b.lat) * METERS, Math.abs(a.lng - b.lng) * across(a.lat));

let list = null;
const kept = () => list ??= fetch("./data/ground.json", { signal: AbortSignal.timeout(4000) }).then((r) => r.ok ? r.json() : []).catch(() => { list = null; return []; });
function picture(url, signal) {
  return fetch(url, { signal }).then((r) => { if (!r.ok) throw new Error("No photo here"); return r.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: "none" }));
}

// One lost tile would cost the whole photo, so it is asked for twice more
const again = (get, signal, left = 2) => get().catch((e) => {
  if (!left || signal?.aborted) throw e;
  return new Promise((done) => setTimeout(done, 500)).then(() => again(get, signal, left - 1));
});

// Haze lends a photo its own tint. What has the least color in it, streets and roofs, tells which.
function tint(image) {
  const pen = new OffscreenCanvas(64, 64).getContext("2d", { willReadFrequently: true });
  pen.drawImage(image, 0, 0, 64, 64);
  const { data } = pen.getImageData(0, 0, 64, 64), grays = [];
  for (let i = 0; i < data.length; i += 4) {
    const rgb = [data[i], data[i + 1], data[i + 2]], light = rgb[0] * .3 + rgb[1] * .59 + rgb[2] * .11;
    if (light > 45 && light < 235 && (data[i + 3] === 255 || data[i + 3] < 145)) grays.push({ hue: rgb.map((v) => v / light), off: (Math.max(...rgb) - Math.min(...rgb)) / light });
  }
  const few = grays.sort((a, b) => a.off - b.off).slice(0, Math.ceil(grays.length * .35));
  return few.length < 40 ? [1, 1, 1] : [0, 1, 2].map((k) => Math.min(1.2, Math.max(.8, few.reduce((sum, p) => sum + p.hue[k], 0) / few.length)));
}

/** The sharp photo round a spot, or null. `photos` are the city's own: half widths in meters, and where the sharpest lies. */
export async function groundPhoto({ id, center, photos, sharpest }, spot, signal) {
  // No photo in the city, or one that is sharp here already
  if (!photos || away(spot, { lat: (sharpest ?? center)[0], lng: (sharpest ?? center)[1] }) < photos[0] * .83) return null;
  const country = id.split("/")[0];
  if (country === "us") {
    const at = (await kept()).map(([lat, lng]) => ({ lat, lng })).filter((p) => away(p, spot) < 220).sort((a, b) => away(a, spot) - away(b, spot))[0];
    return at ? { at, half: 280, name: "USDA", href: "https://naip-usdaonline.hub.arcgis.com", image: await picture(`./data/ground/${at.lat.toFixed(4)}_${at.lng.toFixed(4)}.avif`, signal) } : null;
  }
  const [name, href, url] = SOURCES[country] ?? [];
  if (!url) return null;
  const half = HALF / Math.cos(spot.lat * Math.PI / 180);
  const x = spot.lng * WORLD / 360, y = Math.log(Math.tan(Math.PI / 4 + spot.lat * Math.PI / 360)) * WORLD / 2 / Math.PI;
  const left = (x - half + WORLD / 2) / ONE, top = (WORLD / 2 - y - half) / ONE, wide = 2 * half / ONE, size = Math.min(2048, Math.round(wide * 256)), each = size / wide, jobs = [];
  const canvas = new OffscreenCanvas(size, size), pen = canvas.getContext("2d", { alpha: false });
  for (let i = Math.floor(left); i < left + wide; i++) for (let j = Math.floor(top); j < top + wide; j++)
    jobs.push(again(() => picture(url(ZOOM, i, j), signal), signal).then((b) => [b, 0, 0, b.width],
      // Refused for good: its quarter of the next coarser one, so a single tile never costs the photo
      () => again(() => picture(url(ZOOM - 1, i >> 1, j >> 1), signal), signal).then((b) => [b, (i & 1) * b.width / 2, (j & 1) * b.height / 2, b.width / 2]))
      .then(([b, x, y, part]) => { pen.drawImage(b, x, y, part, part, (i - left) * each, (j - top) * each, each + .5, each + .5); b.close(); }));
  await Promise.all(jobs);
  return { at: spot, half: HALF, name, href, image: canvas };
}

const WHERE = /* glsl */ `
  uniform sampler2D swGround; uniform vec4 swBox; uniform vec3 swCast;
  float swHere(vec2 at) { vec2 off = abs(vec2(at.x, -at.y) - swBox.xy) / swBox.z; return swBox.w * (1.0 - smoothstep(0.72, 0.98, max(off.x, off.y))); }
`;
const ABOVE = /* glsl */ `
  float swSeen(float size, float m) { return 1.0 - smoothstep(0.18, 0.5, m / size); }
  float swHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float swNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(swHash(i), swHash(i + vec2(1.0, 0.0)), f.x), mix(swHash(i + vec2(0.0, 1.0)), swHash(i + 1.0), f.x), f.y); }
  // Between the photo's own points the land goes smooth, not in streaks: a cubic in four readings
  vec3 swSharp(vec2 uv) {
    vec2 size = vec2(textureSize(swGround, 0)), x = uv * size - 0.5, i = floor(x), f = x - i, g = 1.0 - f;
    vec3 c = texture2D(swGround, uv).rgb; // the fourth number says how much grows there, where the survey measured it
    float close = 1.0 - smoothstep(0.5, 1.0, max(length(dFdx(uv) * size), length(dFdy(uv) * size)));
    if (close <= 0.0) return c;
    vec2 w0 = g * g * g / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, s0 = w0 + w1, s1 = 1.0 - s0;
    vec2 a = (i - 0.5 + w1 / s0) / size, b = (i + 1.5 + w3 / s1) / size;
    vec3 even = s0.y * (s0.x * textureLod(swGround, a, 0.0).rgb + s1.x * textureLod(swGround, vec2(b.x, a.y), 0.0).rgb)
      + s1.y * (s0.x * textureLod(swGround, vec2(a.x, b.y), 0.0).rgb + s1.x * textureLod(swGround, b, 0.0).rgb);
    return mix(c, even + (c - even) * 0.35, close);
  }
  // land: 1 on the ground, 0 on a roof, where nothing grows
  vec3 swAbove(vec2 at, float land) {
    float m = max(length(dFdx(at)), length(dFdy(at))), here = swHere(at), rough1 = swRough(at);
    vec3 soft = swPlain(at, 0.0);
    if (m >= 3.0 && here <= 0.0 && rough1 <= 0.0) return soft;
    vec3 even = swPlain(at, 5.5);
    soft = mix(soft, even, 0.8 * rough1);
    float green = smoothstep(0.98, 1.10, soft.g / max(max(soft.r, soft.b), 0.001));
    float fine = 0.0;
    if (m < 3.0) fine += (swNoise(at * 0.17 + 3.0) - 0.5) * swSeen(5.8, m) * 0.20 * rough1;
    if (m < 0.72) fine += (swNoise(at * 0.7 + 7.0) - 0.5) * swSeen(1.42, m) * 0.28;
    if (m < 0.22) fine += (swNoise(at * 2.3) - 0.5) * swSeen(0.43, m) * 0.34;
    fine *= mix(0.6, 1.0, green);
    soft *= 1.0 + fine;
    if (here <= 0.0) return soft;
    // Its own detail, in the color and light the city has here: shade is lifted and white paving held back
    vec2 uv = (vec2(at.x, -at.y) - swBox.xy) / (2.0 * swBox.z) + 0.5; uv.y = 1.0 - uv.y;
    const vec3 luma = vec3(0.3, 0.59, 0.11);
    float points = float(textureSize(swGround, 0).x) / (2.0 * swBox.z);
    vec3 some = textureLod(swGround, uv, log2(6.0 * points)).rgb, wide = textureLod(swGround, uv, log2(70.0 * points)).rgb;
    // The edge of a lawn is a little ragged, never a soft line
    float ragged = swSeen(0.32, m);
    vec2 stir = (vec2(swNoise(at * 3.1), swNoise(at * 3.1 + 40.0)) - 0.5) * 0.35 * ragged / (2.0 * swBox.z);
    vec3 sharp = swSharp(uv + stir), near = textureLod(swGround, uv, log2(1.6 * points)).rgb;
    sharp = max(sharp + (sharp - near) * 0.5 * ragged, 0.0);
    float l = dot(sharp, luma) + 0.02, s = dot(some, luma) + 0.02, w = dot(wide, luma) + 0.02, n = dot(near, luma) + 0.02;
    vec3 hue = sharp / l / mix(vec3(1.0), swCast, 0.8);
    // What grows, from infrared or else from its green. The camera's haze turns it teal, so it gets the green of grass
    vec3 pale = near / n / swCast;
    float leaf = texture2D(swGround, uv + stir).a * 2.125 - 1.0833;
    float grows = leaf < 1.03 ? smoothstep(0.10, 0.24, leaf)
      : max(smoothstep(0.04, 0.12, pale.g - pale.r), smoothstep(0.10, 0.22, pale.g - pale.b) * 0.8) * (1.0 - smoothstep(0.40, 0.58, n));
    grows *= land;
    vec3 grass = mix(vec3(0.86, 1.16, 0.55), vec3(1.10, 1.07, 0.62), clamp(0.5 + 2.2 * (pale.r - pale.g), 0.0, 1.0));
    hue = mix(hue, even / (dot(even, luma) + 0.02), (1.0 - grows) * (0.3 + 0.6 * smoothstep(0.0, 0.25, hue.b - min(hue.r, hue.g))));
    hue = mix(hue, grass, 0.7 * grows * (1.0 - smoothstep(0.38, 0.60, l))); // not on the bright rim of a path
    hue /= max(0.3, dot(hue, luma));
    // Broad light and shade lean to the city's. Trees stand on this land themselves, so their shade printed on it is lifted
    float lawn = mix(0.42, 0.34, grows), broad = dot(even, luma) + 0.02;
    // On paving, people, cars and their shade would be stains: what is small and dark is held back there
    float speck = l / s, swFine = mix(speck < 1.0 ? 1.0 - 0.42 * (1.0 - exp(-(1.0 - speck) / 0.42)) : min(speck, 1.5), pow(n / s, 0.55) * clamp(l / n, 0.6, 1.5), grows);
    float lit = mix(broad, max(broad, 0.24), 0.6 * grows) * pow(s / w, lawn) * swFine;
    lit = lit > 0.55 ? 0.55 + 0.33 * (1.0 - exp(-(lit - 0.55) / 0.33)) : lit;
    // Blades up close, in tufts; stone stays as it is but for a trace of grit
    float tuft = swNoise(at * 1.3 + 11.0) - 0.5, blade = swNoise(at * vec2(9.0, 6.0)) - 0.5, grit = swNoise(at * 14.0) - 0.5;
    lit *= 1.0 + grows * (tuft * 0.22 * swSeen(0.76, m) + blade * 0.38 * swSeen(0.11, m))
      + (1.0 - grows) * grit * 0.10 * swSeen(0.07, m);
    return mix(soft, hue * lit, here);
  }
  vec3 fromAbove(vec2 at) { return swAbove(at, 1.0); }
`;
const patch = (text) => {
  const t = photoIn(text);
  return t === text ? text : drawnIn(t);
};
const photoIn = (text) => {
  if (!text.includes("vec3 fromAbove(vec2 at)")) return text;
  let t = text.replace("vec3 fromAbove(vec2 at) { return texture2D(uPhotoTile, onTile(at)).rgb; }", "vec3 swPlain(vec2 at, float less) { return texture2D(uPhotoTile, onTile(at), less).rgb; }");
  t = t.replace(/vec3 fromAbove\(vec2 at\) \{\n[\s\S]*?\n {2}\}\n/, (all) => all.replace("fromAbove(vec2 at)", "swPlain(vec2 at, float less)")
    .replace(/texture2D\((uPhoto(?:Near|Mid|Far)), (.*?) \+ 0\.5\)/g, "texture2D($1, $2 + 0.5, less)"));
  const at = t.search(/\n( *\/\*\* From 0 where the photo is sharp[^\n]*\n)? *float smeared\(vec2 at\) \{/), last = "return smoothstep(1.6, 3.2, grain);\n  }\n", end = t.indexOf(last, at);
  if (at < 0 || end < 0 || t.includes("vec3 fromAbove(vec2 at)") || !t.includes("vec3 swPlain(vec2 at, float less)")) return text; // another make of city: leave it as it is
  const body = t.slice(at, end);
  t = t.slice(0, at) + "\n" + WHERE + body.replace("float smeared(", "float swRough(") + last + "  float smeared(vec2 at) { return swRough(at) * (1.0 - swHere(at)); }\n" + ABOVE + t.slice(end + last.length);
  t = t.replace("float town = mix(uTown, 1.0,", "float town = mix(max(uTown, 0.8 * swHere(vPos.xz)), 1.0,");
  return t.replace("paint = mix(paint, fromAbove(vPos.xz),", "paint = mix(paint, swAbove(vPos.xz, 0.0),");
};

/** Before the city's first program is built. */
export function holdGround(canvas, gl) {
  if (held.has(canvas)) return;
  const state = { box: [0, 0, HALF, 0], cast: [1, 1, 1], texture: null, turn: 1, gl, near: [0, 0, 1, 0], mid: [0, 0, 1, 0], colors: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], shapes: null }, seen = new WeakMap(), unit = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 3; // the renderer uploads its own through the last one
  held.set(canvas, state);
  const source = gl.shaderSource, use = gl.useProgram, attach = gl.attachShader, ours = new WeakSet(), programs = new WeakSet();
  gl.shaderSource = function (shader, text) { const t = patch(text); if (t !== text) ours.add(shader); return source.call(gl, shader, t); };
  gl.attachShader = function (program, shader) { if (ours.has(shader)) programs.add(program); return attach.call(gl, program, shader); };
  state.empty = gl.createTexture();
  state.show = (texture) => { const was = gl.getParameter(gl.ACTIVE_TEXTURE); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); gl.activeTexture(was); };
  state.fill = (texture, image) => {
    const was = gl.getParameter(gl.ACTIVE_TEXTURE), flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), times = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL), align = gl.getParameter(gl.UNPACK_ALIGNMENT);
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameteri(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, times); gl.pixelStorei(gl.UNPACK_ALIGNMENT, align); gl.activeTexture(was);
  };
  state.fill(state.empty, new ImageData(1, 1));
  // The drawn shapes, close and wide, in one texture of two layers
  state.shape = (images) => {
    const size = images?.[0].width ?? 1, was = gl.getParameter(gl.ACTIVE_TEXTURE), kept = [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, gl.UNPACK_ALIGNMENT].map((k) => [k, gl.getParameter(k)]);
    gl.activeTexture(gl.TEXTURE0 + unit - 1);
    if (state.size !== size) {
      gl.deleteTexture(state.shapes); state.size = size;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, state.shapes = gl.createTexture());
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(size) + 1, gl.RGBA8, size, size, 2);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameteri(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    } else gl.bindTexture(gl.TEXTURE_2D_ARRAY, state.shapes);
    if (images) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      images.forEach((image, k) => { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, image); image.close(); });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    for (const [k, v] of kept) gl.pixelStorei(k, v);
    gl.activeTexture(was);
  };
  state.shape(null);
  gl.useProgram = function (program) {
    use.call(gl, program);
    if (!program || !programs.has(program)) return;
    let one = seen.get(program);
    if (!one) { seen.set(program, one = { box: gl.getUniformLocation(program, "swBox"), cast: gl.getUniformLocation(program, "swCast"), turn: 0 }); const s = gl.getUniformLocation(program, "swGround"); if (s) gl.uniform1i(s, unit);
      for (const name of ["swShapes", "swNear", "swMid", "swLand", "swStreet", "swLawn"]) one[name] = gl.getUniformLocation(program, name);
      if (one.swShapes) gl.uniform1i(one.swShapes, unit - 1); }
    if (one.turn === state.turn) return;
    one.turn = state.turn;
    gl.uniform4f(one.box, ...state.box); gl.uniform3f(one.cast, ...state.cast);
    if (!one.swShapes) return;
    gl.uniform4f(one.swNear, ...state.near); gl.uniform4f(one.swMid, ...state.mid);
    ["swLand", "swStreet", "swLawn"].forEach((name, i) => gl.uniform3f(one[name], ...state.colors[i]));
  };
}

/** Lays a photo on the land of a city that stands, and fades it in. `redraw` asks the city for a picture. */
export async function layGround(canvas, { photo, center, redraw }) {
  const state = held.get(canvas);
  if (!state || !photo || state.gl.isContextLost()) return;
  const mine = state.now = {}, start = performance.now();
  state.fill(state.texture ??= state.gl.createTexture(), photo.image);
  state.cast = tint(photo.image);
  const at = [(photo.at.lng - center[1]) * across(center[0]), (photo.at.lat - center[0]) * METERS];
  await new Promise((done) => (function step() {
    if (state.now !== mine || state.gl.isContextLost()) return done();
    const part = Math.min(1, (performance.now() - start) / 700);
    state.box = [...at, photo.half, part * part * (3 - 2 * part)];
    state.turn++;
    redraw(part < 1);
    part < 1 ? requestAnimationFrame(step) : done();
  })());
}

/** Puts the drawn shapes under a city and fades them in the first time. Later ones, round another spot, take their place at once. */
export async function layShapes(canvas, { at, boxes, images, colors }, redraw) {
  const state = held.get(canvas);
  if (!state || state.gl.isContextLost()) return;
  const first = !state.near[3], start = performance.now();
  state.shape(images);
  state.colors = colors;
  await new Promise((done) => (function step() {
    if (state.gl.isContextLost()) return done();
    const part = first ? Math.min(1, (performance.now() - start) / 600) : 1, on = part * part * (3 - 2 * part);
    [state.near, state.mid] = boxes.map((half) => [...at, half, on]);
    state.turn++;
    redraw(part < 1);
    part < 1 ? requestAnimationFrame(step) : done();
  })());
}
