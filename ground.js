// The ground of a detailed city, close up. OpenCities lays one photo over a whole city: past its middle a
// pixel is 3 to 6 meters wide, and near the ground that is a smear. Here the land round the place gets
// its own sharp aerial photo from the country's open survey, in the colors the city already has.
// Without one the smear is evened out, and grass and soil get a fine grain. Nothing here delays the city.
const METERS = 111320, HALF = 330;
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
  return fetch(url, { signal }).then((r) => { if (!r.ok) throw new Error("No photo here"); return r.blob(); }).then((b) => createImageBitmap(b));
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
  const canvas = new OffscreenCanvas(1024, 1024), pen = canvas.getContext("2d"), half = HALF / Math.cos(spot.lat * Math.PI / 180);
  const x = spot.lng * WORLD / 360, y = Math.log(Math.tan(Math.PI / 4 + spot.lat * Math.PI / 360)) * WORLD / 2 / Math.PI;
  const left = (x - half + WORLD / 2) / ONE, top = (WORLD / 2 - y - half) / ONE, wide = 2 * half / ONE, each = 1024 / wide, jobs = [];
  for (let i = Math.floor(left); i < left + wide; i++) for (let j = Math.floor(top); j < top + wide; j++)
    jobs.push(picture(url(ZOOM, i, j), signal).then((b) => { pen.drawImage(b, (i - left) * each, (j - top) * each, each + .5, each + .5); b.close(); }));
  await Promise.all(jobs);
  return { at: spot, half: HALF, name, href, image: canvas };
}

const WHERE = /* glsl */ `
  uniform sampler2D swGround; uniform vec4 swBox;
  float swHere(vec2 at) { vec2 off = abs(vec2(at.x, -at.y) - swBox.xy) / swBox.z; return swBox.w * (1.0 - smoothstep(0.72, 0.98, max(off.x, off.y))); }
`;
const ABOVE = /* glsl */ `
  float swHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float swNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(swHash(i), swHash(i + vec2(1.0, 0.0)), f.x), mix(swHash(i + vec2(0.0, 1.0)), swHash(i + 1.0), f.x), f.y); }
  vec3 fromAbove(vec2 at) {
    float m = max(length(dFdx(at)), length(dFdy(at))), here = swHere(at), rough1 = swRough(at);
    vec3 even = swPlain(at, 5.5), soft = mix(swPlain(at, 0.0), even, 0.8 * rough1);
    float green = smoothstep(0.98, 1.10, soft.g / max(max(soft.r, soft.b), 0.001));
    float fine = (swNoise(at * 2.3) - 0.5) * (1.0 - smoothstep(0.15, 0.5, m)) * 0.34 + (swNoise(at * 0.7 + 7.0) - 0.5) * (1.0 - smoothstep(0.5, 1.6, m)) * 0.28 + (swNoise(at * 0.17 + 3.0) - 0.5) * (1.0 - smoothstep(2.0, 7.0, m)) * 0.20 * rough1;
    fine *= mix(0.6, 1.0, green);
    soft *= 1.0 + fine;
    if (here <= 0.0) return soft;
    // Its own detail, in the color and light the city has here: shade is lifted and white paving held back
    vec2 uv = (vec2(at.x, -at.y) - swBox.xy) / (2.0 * swBox.z) + 0.5; uv.y = 1.0 - uv.y;
    vec3 sharp = texture2D(swGround, uv).rgb, wide = textureLod(swGround, uv, 7.0).rgb;
    float l = dot(sharp, vec3(0.3, 0.59, 0.11)) + 0.02, w = dot(wide, vec3(0.3, 0.59, 0.11)) + 0.02;
    // The photo's tone as a whole leans to the city's, and its blue shade turns gray: water is drawn apart
    vec3 all = textureLod(swGround, vec2(0.5), 10.0).rgb + 0.02, far = swPlain(at, 8.0) + 0.02, luma = vec3(0.3, 0.59, 0.11);
    vec3 tone = clamp(mix(vec3(1.0), (far / dot(far, luma)) / (all / dot(all, luma)), 0.3), 0.92, 1.1), hue = sharp / l * tone;
    hue = mix(hue, even / (dot(even, luma) + 0.02), smoothstep(-0.02, 0.22, hue.b - hue.r));
    hue /= max(0.3, dot(hue, luma));
    float lit = (dot(even, vec3(0.3, 0.59, 0.11)) + 0.02) * pow(l / w, 0.62);
    lit = lit > 0.55 ? 0.55 + 0.27 * (1.0 - exp(-(lit - 0.55) / 0.27)) : lit;
    return mix(soft, hue * lit * (1.0 + 0.5 * fine), here);
  }
`;
const patch = (text) => {
  if (!text.includes("vec3 fromAbove(vec2 at)")) return text;
  let t = text.replace("vec3 fromAbove(vec2 at) { return texture2D(uPhotoTile, onTile(at)).rgb; }", "vec3 swPlain(vec2 at, float less) { return texture2D(uPhotoTile, onTile(at), less).rgb; }");
  t = t.replace(/vec3 fromAbove\(vec2 at\) \{\n[\s\S]*?\n {2}\}\n/, (all) => all.replace("fromAbove(vec2 at)", "swPlain(vec2 at, float less)")
    .replace(/texture2D\((uPhoto(?:Near|Mid|Far)), (.*?) \+ 0\.5\)/g, "texture2D($1, $2 + 0.5, less)"));
  const at = t.search(/\n( *\/\*\* From 0 where the photo is sharp[^\n]*\n)? *float smeared\(vec2 at\) \{/), last = "return smoothstep(1.6, 3.2, grain);\n  }\n", end = t.indexOf(last, at);
  if (at < 0 || end < 0) return text; // another make of city: leave it as it is
  const body = t.slice(at, end);
  t = t.slice(0, at) + "\n" + WHERE + body.replace("float smeared(", "float swRough(") + last + "  float smeared(vec2 at) { return swRough(at) * (1.0 - swHere(at)); }\n" + ABOVE + t.slice(end + last.length);
  t = t.replace("float town = mix(uTown, 1.0,", "float town = mix(max(uTown, 0.8 * swHere(vPos.xz)), 1.0,");
  return t;
};

/** Before the city's first program is built. */
export function holdGround(canvas, gl) {
  if (held.has(canvas)) return;
  const state = { box: [0, 0, HALF, 0], texture: null, turn: 1, gl }, seen = new WeakMap(), unit = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 3; // the renderer uploads its own through the last one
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
  gl.useProgram = function (program) {
    use.call(gl, program);
    if (!program || !programs.has(program)) return;
    let one = seen.get(program);
    if (!one) { seen.set(program, one = { box: gl.getUniformLocation(program, "swBox"), turn: 0 }); const s = gl.getUniformLocation(program, "swGround"); if (s) gl.uniform1i(s, unit); }
    if (one.turn === state.turn) return;
    one.turn = state.turn;
    gl.uniform4f(one.box, ...state.box);
  };
}

/** Lays a photo on the land of a city that stands, and fades it in. `redraw` asks the city for a picture. */
export async function layGround(canvas, { photo, center, redraw }) {
  const state = held.get(canvas);
  if (!state || !photo || state.gl.isContextLost()) return;
  const mine = state.now = {}, start = performance.now();
  state.fill(state.texture ??= state.gl.createTexture(), photo.image);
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
