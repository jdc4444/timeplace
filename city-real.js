// The regional city in its own colors. The map gives the light: a pale clay model with the real sun and shadow on it.
// Pictures from above give the color of every roof, street and garden, sharper the nearer they lie to the view.
// What no picture from above shows, the walls, is worked out from each building's own height, kind and shape.
// It follows the ground of the Cosmic history project. If anything here fails, the plain map stays (city-look.js).
const ARC = "https://js.arcgis.com/4.34/@arcgis/core";
const PICTURES = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer";
const LAMPS = (z, y, x) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/${z}/${y}/${x}.png`;
const R = 6378137, RAD = Math.PI / 180;
/** Who made the pictures, for the map's credits. */
export const PICTURE_CREDITS = ["Vantor", "Earthstar Geographics", "GIS User Community", "NASA"];

// Kinds of buildings whose walls stay plain, and those with tall arched windows
const PLAIN = ["mosque", "temple", "shrine", "tower", "stadium", "industrial", "warehouse", "garage", "garages", "roof", "ruins", "hangar", "greenhouse", "shed", "wall", "castle", "fort"];
const ARCHED = ["church", "cathedral", "chapel", "monastery", "synagogue", "basilica"];
const KINDS = 12;

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (v) => "#" + v.map((c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("");
const mercator = (lat, lng) => { const s = Math.sin(lat * RAD); return [(lng + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
const meters = (a, b) => Math.hypot((a.lat - b.lat) * RAD * R, (a.lng - b.lng) * RAD * R * Math.cos(b.lat * RAD));

// The clay carries a small number per building, in how much green it holds. The ground is greener than any of them.
const shade = (kind) => [0.8, 0.8 * (0.92 - 0.04 * kind), 0.8];
const clay = { type: "mesh-3d", symbolLayers: [{ type: "fill", material: { color: hex(shade(3)), colorMixMode: "replace" } }] };
const greens = Array.from({ length: KINDS }, (_, k) => parseInt(hex(shade(k)).slice(3, 5), 16));
const renderer = (known) => ({
  type: "simple", symbol: clay,
  ...(known && { visualVariables: [{ type: "color", stops: [{ value: greens[KINDS - 1], color: hex(shade(KINDS - 1)) }, { value: greens[0], color: hex(shade(0)) }],
    valueExpression: `var t = Lower(DefaultValue($feature.building, "")); var h = DefaultValue($feature.height, 0); var n = ($feature.ObjectID * 7919) % 97;
      var k = When(Includes(${JSON.stringify(ARCHED)}, t), 11, Includes(${JSON.stringify(PLAIN)}, t), 10, h > 38, 8 + n % 2, n % 8); return ${JSON.stringify(greens)}[k];` }] }),
});

const STAGE = "opaque-color"; // after the buildings and the ground are drawn and lit, before haze, weather, outline and dot
const LEVELS = 5;
const SHADER = (fine) => `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uC, uD, uN, uF, uG, uS, uP0, uP1, uP2, uP3, uP4;
uniform vec4 uR[${LEVELS}]; // each sheet of pictures: its corner and width on the map from the middle of the scene, and whether it is there
uniform vec4 uRF;
uniform mat4 uIP, uLoc, uFwd;
uniform vec3 uTint, uSunC, uSkyC, uBed; // uBed: where the table of ground heights lies, and half its width
uniform float uLat, uNight, uFoc, uLow, uEx, uMix, uClay, uSnow;
in vec2 p; out vec4 o;
const float EARTH = 6378137.;
vec3 L(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 E(vec3 c) { c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float Y(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float inside(vec2 u) { vec2 e = min(u, 1. - u); return smoothstep(0., .1, min(e.x, e.y)); }
float hs(vec3 q) { uvec3 u = uvec3(ivec3(floor(q + .5)) + 32768); u = u * 1664525u + 1013904223u; u.x += u.y * u.z; u.y += u.z * u.x; u.z += u.x * u.y; u ^= u >> 16; u.x += u.y * u.z; u.y += u.z * u.x; return float((u.x ^ u.y) >> 8) / 16777216.; }

// The sharpest picture there is of a spot. Each sheet fades into the coarser one before it ends.
void lay(inout vec3 c, vec4 t, float w) { if (t.a > .004) c = mix(c, L(t.rgb / t.a), w * smoothstep(.3, .9, t.a)); }
vec3 look(vec2 m) {
  vec2 x = dFdx(m), y = dFdy(m), g; vec3 c = vec3(.12, .13, .12);
  ${[4, 3, 2, 1, 0].map((k) => `g = (m - uR[${k}].xy) / uR[${k}].z; lay(c, textureGrad(uP${k}, g, x / uR[${k}].z, y / uR[${k}].z), inside(g) * uR[${k}].w);`).join("\n  ")}
  return c;
}
vec3 around(vec2 m) { // the color of the quarter, some 80 m wide
  vec2 g; vec3 c = vec3(.12, .13, .12);
  ${[[4, 0], [3, 0], [2, 3], [1, 5]].map(([k, lod]) => `g = (m - uR[${k}].xy) / uR[${k}].z; lay(c, textureLod(uP${k}, g, ${lod}.), inside(g) * uR[${k}].w);`).join("\n  ")}
  return c;
}
float height(ivec2 i) { return texelFetch(uG, clamp(i, ivec2(0), ivec2(47)), 0).r; }
float ground(vec2 x) { vec2 t = ((x - uBed.xy) / uBed.z * .5 + .5) * 48. - .5, f = fract(t); ivec2 i = ivec2(floor(t)); return mix(mix(height(i), height(i + ivec2(1, 0)), f.x), mix(height(i + ivec2(0, 1)), height(i + 1), f.x), f.y); }

// Is this spot still on the same wall? What stands in front of it does not count against it.
float same(vec3 x, vec3 N) {
  vec4 k = uFwd * vec4(x, 1); vec2 u = k.xy / k.w * .5 + .5; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 1.;
  vec4 v = uIP * vec4(u * 2. - 1., texture(uD, u).r * 2. - 1., 1); float there = -v.z / v.w, want = k.w;
  vec3 M = normalize((uLoc * vec4(texture(uN, u).xyz * 2. - 1., 0)).xyz);
  return there < want - 1.2 ? 1. : (dot(M, N) > .93 && there < want + 1.5 ? 1. : 0.);
}
float box(float x, float a, float b, float w) { return clamp((min(x + w, b) - max(x - w, a)) / (2. * w), 0., 1.); }

// Storeys and windows. Gives how much glass, how much frame, how much shade under the lintel, and a number for the window.
vec4 panes(vec3 w, float bend, vec3 N, float id, out float near) {
  vec2 T = normalize(vec2(-N.y, N.x)); float u = dot(w.xy, T), alt = w.z + bend, face = floor(atan(N.y, N.x) * 4. + .5), h1 = hs(vec3(id, face, 1)), h2 = hs(vec3(id, face, 2)), h3 = hs(vec3(id, 3, 3));
  bool arched = id > 10.5, tall = id > 7.5 && !arched;
  float H = arched ? 11. : tall ? 3.6 : mix(3., 3.7, h3), W = arched ? 5.6 : tall ? mix(1.6, 2.4, h1) : mix(2.5, 3.5, h1);
  vec2 c = vec2(u / W + h2, alt / H + h3), I = floor(c), f = (c - I) * vec2(W, H);
  vec2 px = vec2(length(vec2(dFdx(u), dFdy(u))), length(vec2(dFdx(alt), dFdy(alt)))) * .5 + 1e-4; near = smoothstep(.55, .22, max(px.x / W, px.y / H));
  float ww = arched ? 1.5 : (tall ? .8 : mix(.34, .42, h2)) * W, wh = arched ? 5.6 : tall ? H * .68 : mix(1.45, 1.95, h1), x0 = (W - ww) * .5, y0 = arched ? 3.4 : tall ? H * .16 : .95;
  // a window stands only where its whole field is wall
  vec3 at = w - vec3(T * f.x, f.y); float ok = 1.;
  for (int i = 0; i < 4; i++) ok *= same(at + vec3(T * (i % 2 == 0 ? x0 - .35 : x0 + ww + .35), i < 2 ? y0 - .25 : y0 + wh + .45), N);
  ok *= smoothstep(.3, .9, at.z + bend + y0 - ground(at.xy));
  float arch = arched ? 1. - smoothstep(-px.x, px.x, length(vec2(f.x - W * .5, max(f.y - (y0 + wh - ww * .5), 0.))) - ww * .5) : 1.;
  float g = box(f.x, x0, x0 + ww, px.x) * box(f.y, y0, y0 + wh, px.y) * arch, frame = box(f.x, x0 - .14, x0 + ww + .14, px.x) * box(f.y, y0 - .16, y0 + wh + .12, px.y) - g, lintel = box(f.y, y0 + wh - .28, y0 + wh, px.y) * box(f.x, x0, x0 + ww, px.x);
  return vec4(mix(ww * wh / (W * H), g, near) * ok, max(frame, 0.) * ok * near, lintel * ok * near, hs(vec3(I, id * 16. + face)));
}
float street(vec3 c) { float r = max(c.r, .01); return smoothstep(.55, .9, (c.r - c.g) / r) * smoothstep(.3, .7, (c.r - c.b) / r); }

void main() {
  vec4 c = texture(uC, p); float z = texture(uD, p).r;
  vec4 v = uIP * vec4(p * 2. - 1., z * 2. - 1., 1); v /= v.w; float d = length(v.xyz);
  vec3 w = (uLoc * vec4(v.xyz, 1)).xyz;
  // the place on the map, counted from the middle of the scene so that it stays exact
  float lat = uLat + w.y / EARTH - w.x * w.x * tan(uLat) / (2. * EARTH * EARTH), up1 = lat - uLat;
  vec2 m = vec2(w.x / (EARTH * cos(lat)), -(up1 / cos(uLat) + up1 * up1 * tan(uLat) / (2. * cos(uLat)))) / 6.2831853;
  vec3 N = normalize((uLoc * vec4(normalize(texture(uN, p).xyz * 2. - 1.), 0)).xyz);
  vec3 photo = look(m), quarter = around(m);
  if (z >= 1. || uClay < .5) { o = c; return; }

  // read the clay: which building, and how much light falls on it
  vec3 q = L(c.rgb); float rb = sqrt(q.r * q.b), e = q.g / max(rb, .002) / mix(uTint.x, uTint.y, smoothstep(uTint.z * .35, uTint.z, rb));
  float house = step(e, uNight > 0. ? .96 : 1.08) * step(.3, e) * step(abs(q.r - q.b) / max(q.r, .002), .62), id = clamp(floor((.92 - e) / .04 + .5), 0., ${KINDS - 1}.);
  if (house > 0.) q.g /= .92 - .04 * id; else if (uNight < .5 && e > 1.08 && e < 1.42) q = vec3(q.r, q.g / 1.25, q.b) * 1.25;
  float roofy = house > 0. ? smoothstep(.1, .28, N.z) : 1., wally = 1. - roofy, bend = dot(w.xy, w.xy) / (2. * EARTH), alt = w.z + bend;
  vec3 plain = uNight > 0. ? vec3(.035, .043, .065) * max(q.r, q.g) : vec3(Y(q)) * 1.2;

  // shade already in the picture is half taken out, so the sun is not counted twice
  float yq = max(Y(quarter), .02); photo *= pow(clamp(yq / max(Y(photo), .004), 1., 6.), .35);

  // plaster and stone: pale, leaning to the color of the quarter, each house a little its own
  vec3 hue = clamp(quarter / yq, .55, 1.6); float t1 = hs(vec3(id, 5, 5)), t2 = hs(vec3(id, 6, 6));
  vec3 wall = mix(vec3(1.02, 1., .965), mix(hue, vec3((hue.r + hue.g) * .5, hue.g, hue.b), .75), mix(.1, .3, t1)) * mix(vec3(1.03, 1., .94), t1 > .6 ? vec3(1.12, 1., .8) : vec3(1.1, 1., .88), t2);
  wall *= mix(.56, .86, hs(vec3(id, 7, 7))) / max(Y(wall), .1); if (id > 7.5 && id < 9.5) wall = mix(wall, vec3(.6, .63, .66), .55);
  vec4 win = vec4(0); float near = 0., cornice = 0.;
  if (house > 0. && roofy < .5) {
    if (id < 9.5 || id > 10.5) win = panes(w, bend, N, id, near);
    cornice = (1. - same(w + vec3(0, 0, .5), N)) * (1. - smoothstep(.3, .7, length(vec2(dFdx(alt), dFdy(alt))) * 2.));
  }
  float foot = smoothstep(0., 7., alt - ground(w.xy)); wall *= mix(.8, 1., foot) * (1. + .14 * cornice);

  // a roof has one quiet color, read from the picture around the spot, and courses of tile across its fall
  if (house > 0. && roofy > 0. && uR[0].w > 0.) {
    vec3 sum = vec3(0); float n = 0.;
    for (int i = 0; i < ${fine ? 12 : 7}; i++) {
      float a = float(i) * 2.4; vec2 k = vec2(cos(a), sin(a)) * (1.2 + float(i) * ${fine ? ".42" : ".72"});
      float on = same(w + vec3(k, -dot(k, N.xy) / max(N.z, .2)), N); vec4 t = textureLod(uP0, (m + vec2(k.x, -k.y) / (40075017. * cos(uLat)) - uR[0].xy) / uR[0].z, 1.5);
      on *= step(.9, t.a); sum += L(t.rgb) * on; n += on;
    }
    vec3 tone = n > .5 ? sum / n : quarter; tone *= pow(yq / max(Y(tone), .01), .45); tone = mix(tone, photo, .2);
    float steep = length(N.xy), run = alt / max(steep, .05);
    tone *= 1. + (fract(run / .42) - .5) * .16 * smoothstep(.1, .25, steep) * smoothstep(.3, .1, length(vec2(dFdx(run), dFdy(run))));
    photo = mix(photo, tone, inside((m - uR[0].xy) / uR[0].z));
  }
  float leafy = smoothstep(1., 1.5, photo.g * 2. / max(photo.r + photo.b, .01));
  vec3 al = mix(wall, mix(vec3(Y(photo)), photo, .84 - .12 * smoothstep(1.6, 2.3, uEx) - .14 * leafy) * uEx, roofy); al *= 1.12 / (1. + al * .55);
  // the map's own trees keep their green
  float hi = max(q.r, max(q.g, q.b)), lo = min(q.r, min(q.g, q.b)); al = mix(al, q / max(Y(q), .01) * .2, smoothstep(.3, .6, (hi - lo) / max(hi, .01)) * step(q.r, q.g) * (1. - house));
  al = mix(al, vec3(.86, .885, .92), uSnow * roofy * .88);
  const vec3 AIR = vec3(5.8e-6, 13.5e-6, 33.1e-6); const float HAZE = 3.9 / 60000.; // by night the map has no air of its own
  vec3 T = exp(-(AIR + HAZE) * d), col;

  if (uNight > 0.) {
    // the real streets give light, and it falls on what stands within some 30 m of them
    vec3 q0 = L(c.rgb); vec2 size = vec2(textureSize(uS, 0)); float wide = clamp(30. / d * uFoc * size.y, 1., 90.), g = 0., sum = 0.;
    for (int i = 0; i < 3; i++) {
      float reach = wide * (i == 0 ? .25 : i == 1 ? .5 : 1.), lod = log2(max(reach, 1.)), part = i == 0 ? .3 : .35;
      for (int k = 0; k < 9; k++) { vec2 at = vec2(k % 3 - 1, k / 3 - 1); float by = (at.x == 0. ? 2. : 1.) * (at.y == 0. ? 2. : 1.) * part; vec4 t = textureLod(uS, p + at * reach / size, lod);
        float far = t.g / max(t.r, .004), there = 400. * far / max(1. - far, .002), off = there - d; g += by * t.r * exp(-off * off / 2600.); sum += by; }
    }
    float town = clamp(pow(Y(L(texture(uF, (m - uRF.xy) / uRF.z).rgb)), .6) * 1.1, .14, .72); al = mix(al, vec3(Y(al)), .5);
    col = al * max(q0.r, q0.g) * vec3(.13, .16, .235) + (al + .04) * vec3(1., .69, .44) * town * mix(1., .5, smoothstep(300., 1500., d)) * (pow(g / sum, 1.35) * 2.9 + street(q0) * .2);
    float on = step(1. - .3 * clamp(town, .2, 1.), win.w);
    col = mix(col, col * .55, win.x * wally * (1. - on)) + mix(vec3(1., .62, .3), vec3(1., .82, .6), fract(win.w * 57.)) * win.x * wally * on * (.16 + .3 * fract(win.w * 91.)) * (near * .6 + .4);
    col = col * T + (vec3(.012, .017, .03) + vec3(.05, .036, .022) * town) * (1. - T); col /= 1. + col * .35; vec3 x = E(col); col = L(mix(x, x * x * (3. - 2. * x), .2));
  } else {
    float l = Y(q) * 1.25;
    // glass: dark inside, and the sky the eye would see in it
    vec3 D = normalize((uLoc * vec4(v.xyz, 0)).xyz); float shine = .05 + .95 * pow(1. - max(dot(-D, N), 0.), 5.);
    vec3 glass = mix(vec3(.10, .105, .11), vec3(.34, .32, .29), win.w * win.w * .6) + uSkyC * shine * .55 * (.6 + .4 * reflect(D, N).z);
    al = mix(al, mix(al, glass, .72), win.x * wally); al *= (1. + .1 * win.y * wally) * (1. - .45 * win.z * wally);
    float lit = smoothstep(mix(.22, .07, uLow), mix(.62, .3, uLow), l); l *= mix(1., 1.5, uLow * lit);
    col = al * pow(l, .85) * 1.28 * mix(uSkyC, uSunC, lit);
    col += wally * (1. - lit) * (al * hue * vec3(1.05, 1., .93) * .075 * (1. - foot * .5) + wall * vec3(1.04, 1., .93) * .045); // light thrown up from the street
    vec3 x = min(E(col), 1.); col = L(mix(x, x * x * (3. - 2. * x), .32)); // the soft curve of a print
  }
  o = vec4(E(mix(plain, col, uMix)), 1);
}`;

// The streets alone: how much street there is in each dot, and how far away
const STREETS = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uC, uD; uniform mat4 uIP; in vec2 p; out vec4 o;
vec3 L(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
float street(vec3 c) { float r = max(c.r, .01); return smoothstep(.55, .9, (c.r - c.g) / r) * smoothstep(.3, .7, (c.r - c.b) / r); }
void main() { vec2 one = 1. / vec2(textureSize(uC, 0)); float s = 0.; for (int i = 0; i < 4; i++) s += street(L(texture(uC, p + one * vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.)).rgb)) * .25;
  vec4 v = uIP * vec4(p * 2. - 1., texture(uD, p).r * 2. - 1., 1); float d = length(v.xyz / v.w); o = vec4(s, s * d / (d + 400.), 0, 1); }`;

let parts = null; // what the map's own software lends us
const load = () => parts ??= Promise.all(["views/3d/webgl/RenderNode", "views/3d/webgl", "layers/TileLayer", "core/reactiveUtils", "geometry/Multipoint", "geometry/Point"].map((n) => import(`${ARC}/${n}.js`)))
  .then(([node, webgl, tiles, react, many, point]) => ({ RenderNode: node.default, webgl, TileLayer: tiles.default, react, Multipoint: many.default, Point: point.default }))
  .catch((error) => { parts = null; throw error; });

// 4 x 4 matrices, as columns
function times(a, b) { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }
function inverse(m) {
  const a = Array.from({ length: 4 }, (_, r) => [0, 1, 2, 3].map((c) => m[c * 4 + r]).concat([0, 1, 2, 3].map((c) => +(c === r))));
  for (let i = 0; i < 4; i++) {
    let best = i; for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[best][i])) best = r;
    [a[i], a[best]] = [a[best], a[i]]; const by = a[i][i]; a[i] = a[i].map((x) => x / by);
    for (let r = 0; r < 4; r++) if (r !== i) { const k = a[r][i]; a[r] = a[r].map((x, j) => x - k * a[i][j]); }
  }
  const o = new Float64Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c]; return o;
}

/** Colors one regional view. `plain` puts the plain map back on, for a visitor whose device can't do this. */
export function realCity(view, { VectorTileLayer, Basemap }, plain) {
  const touch = matchMedia("(pointer: coarse)").matches, SIDE = touch ? 6 : 8;
  const sheets = Array.from({ length: LEVELS }, () => ({ at: null, next: null, token: 0, texture: null })), lamps = { at: null, next: null, texture: null };
  const images = new Map(); // the pictures in sight, in memory only
  let P = null, node = null, pictures = null, origin = null, bed = null, bedAt = null, exposure = 1, exposed = false, mix = 0, started = 0, want = null, worn = null, dead = false, snow = 0, calm = 0, calmer = 0, calmAt = 0, roads = null, timer = 0, run = 0;

  const middle = () => { const c = view.center; return c && Number.isFinite(c.latitude) ? { lat: c.latitude, lng: c.longitude } : null; };
  const settle = () => { if (!dead) city.settled?.(); };
  const redraw = () => node?.requestRender();
  const wake = (on) => { if (node && !node.destroyed) node.produces = on ? STAGE : null; };

  async function picture(z, y, x) {
    const key = `${z}/${y}/${x}`;
    let image = images.get(key);
    if (image) images.delete(key); else image = pictures.fetchTile(z, y, x).catch(() => { images.delete(key); return null; });
    images.set(key, image);
    while (images.size > SIDE * SIDE * 7) images.delete(images.keys().next().value);
    return image;
  }
  // How bright the place is in its picture, water left out, so that dark and pale pictures come out alike
  function expose(found) {
    if (exposed || !found.length) return;
    try {
      const c = document.createElement("canvas"); c.width = c.height = 64;
      const x = c.getContext("2d", { willReadFrequently: true }), ys = [];
      found.forEach(({ image, i }) => x.drawImage(image, (i % SIDE) * 8, (i / SIDE | 0) * 8, 8, 8));
      const d = x.getImageData(0, 0, 64, 64).data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i + 2] <= d[i] * 1.1) ys.push(0.2126 * linear(d[i] / 255) + 0.7152 * linear(d[i + 1] / 255) + 0.0722 * linear(d[i + 2] / 255));
      if (ys.length < 40) return;
      const body = ys.sort((a, b) => a - b).slice(ys.length * 0.25 | 0, ys.length * 0.9 | 0);
      exposure = Math.min(2.3, 0.4 / (body.reduce((a, b) => a + b, 0) / body.length)); exposed = true;
    } catch { /* the plain exposure will do */ }
  }
  async function fill(sheet, k, here) {
    const finer = Math.round(Math.log2(1 / Math.max(0.2, Math.cos(here.lat * RAD)))), z = [18 - finer, 16 - finer, 14 - finer, 11, 7][k], n = 2 ** z, [mx, my] = mercator(here.lat, here.lng);
    const x0 = Math.round(mx * n) - SIDE / 2, y0 = Math.round(my * n) - SIDE / 2, was = sheet.next ?? sheet.at;
    if (was && was.n === n && Math.max(Math.abs(was.x0 - x0), Math.abs(was.y0 - y0)) <= (sheet.at ? SIDE / 4 - 0.5 : 0)) return;
    const token = ++sheet.token;
    const all = await Promise.all(Array.from({ length: SIDE * SIDE }, async (_, i) => {
      const y = y0 + (i / SIDE | 0), x = ((x0 + i % SIDE) % n + n) % n;
      const image = y < 0 || y >= n ? null : await picture(z, y, x);
      return image && { image, i };
    }));
    if (token !== sheet.token || dead) return;
    const found = all.filter(Boolean);
    if (k === 0 || (k === 1 && found.length)) expose(found);
    sheet.next = { x0, y0, n, found }; redraw();
  }
  async function light(here) {
    const n = 256, [mx, my] = mercator(here.lat, here.lng), x0 = Math.round(mx * n) - 2, y0 = Math.round(my * n) - 2, was = lamps.next ?? lamps.at;
    if (was && Math.max(Math.abs(was.x0 - x0), Math.abs(was.y0 - y0)) < 1) return;
    lamps.next = { x0, y0, n, found: [] };
    const all = await Promise.all(Array.from({ length: 16 }, async (_, i) => { try { const r = await fetch(LAMPS(8, y0 + (i >> 2), ((x0 + i % 4) % n + n) % n)); return r.ok ? { image: await createImageBitmap(await r.blob()), i } : null; } catch { return null; } }));
    lamps.next = { x0, y0, n, found: all.filter(Boolean) }; redraw();
  }
  // How high the real ground lies, for where a wall starts
  async function survey(here) {
    if (bedAt && bedAt.origin === origin && meters(bedAt, here) < 500) return;
    const mark = bedAt = { ...here, origin }, points = [], half = 1300, n = 48, mine = origin;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) points.push([here.lng + ((x + 0.5) / n * 2 - 1) * half / (R * Math.cos(here.lat * RAD)) / RAD, here.lat + ((y + 0.5) / n * 2 - 1) * half / R / RAD]);
    try {
      const got = await view.map.ground.queryElevation(new P.Multipoint({ points, spatialReference: { wkid: 4326 } }), { demResolution: "auto" });
      if (bedAt !== mark || mine !== origin) return;
      bed = { z: Float32Array.from(got.geometry.points, (q) => q[2] || 0), x: (here.lng - origin.lng) * RAD * R * Math.cos(origin.lat * RAD), y: (here.lat - origin.lat) * RAD * R, half, fresh: true }; redraw();
    } catch { if (bedAt === mark) bedAt = null; }
  }
  // Whatever the view turns to gets its pictures. Coarse ones first.
  function follow() {
    const here = middle(); if (!here || !pictures || !want || dead) return null;
    if (!origin || meters(origin, here) > 4000) { if (origin && meters(origin, here) > 20000) exposed = false; origin = here; bed = null; }
    survey(here); if (want === "night") light(here);
    return Promise.all([4, 3, 2, 1, 0].map((k) => fill(sheets[k], k, here)));
  }

  function makeNode() {
    const Node = P.RenderNode.createSubclass({
      constructor() { this.consumes = { required: [STAGE, "normals"] }; this.produces = STAGE; },
      render(inputs) {
        const gl = this.gl, input = inputs.find((i) => i.name === STAGE), normals = inputs.find((i) => i.name === "normals");
        
        const out = this.acquireOutputFramebuffer();
        try { this.paint(gl, input, normals); out.attachDepth(input.getAttachment(gl.DEPTH_STENCIL_ATTACHMENT)); } catch (error) { console.warn("City colors:", error.message); queueMicrotask(fail); }
        this.resetWebGLState();
        if (mix < 1 && started) { mix = Math.min(1, (performance.now() - started) / 700); this.requestRender(); if (mix === 1) setTimeout(settle, 50); }
        if (calm !== calmer) { const now = performance.now(), step = Math.min(0.2, (now - calmAt) / 400); calmAt = now; calm = calmer > calm ? Math.min(calmer, calm + step) : Math.max(calmer, calm - step); this.requestRender(); if (calm === calmer) setTimeout(settle, 50); }
        return out;
      },
      build(gl) {
        const make = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
        const a = make(gl.VERTEX_SHADER, "#version 300 es\nout vec2 p; void main() { p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0, 1); }");
        const [program, lines] = [SHADER(!touch), STREETS].map((text) => {
          const made = gl.createProgram(), b = make(gl.FRAGMENT_SHADER, text);
          gl.attachShader(made, a); gl.attachShader(made, b); gl.linkProgram(made);
          if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(b) || gl.getProgramInfoLog(made) || "no program");
          gl.deleteShader(b); return made;
        });
        gl.deleteShader(a);
        this.owner = gl; this.program = program; this.lines = lines; this.glow = null; this.vao = gl.createVertexArray(); this.where = new Map(); this.heights = null;
        for (const s of [...sheets, lamps]) { s.texture = null; if (s.at) s.next ??= s.at; }
        if (bed) bed.fresh = true;
      },
      sheet(gl, s, side) {
        if (!s.texture) {
          s.texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, s.texture); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(side * 256)) + 1, gl.RGBA8, side * 256, side * 256);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          const ext = gl.getExtension("EXT_texture_filter_anisotropic"); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, touch ? 4 : 8);
        } else gl.bindTexture(gl.TEXTURE_2D, s.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        const there = new Set(s.next.found.map((f) => f.i)), none = new Uint8Array(256 * 256 * 4);
        for (let i = 0; i < side * side; i++) if (!there.has(i)) gl.texSubImage2D(gl.TEXTURE_2D, 0, (i % side) * 256, (i / side | 0) * 256, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, none);
        for (const { image, i } of s.next.found) gl.texSubImage2D(gl.TEXTURE_2D, 0, (i % side) * 256, (i / side | 0) * 256, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D); s.at = s.next; s.next = null;
      },
      shine(gl, color, depth) {
        const was = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), box = gl.getParameter(gl.VIEWPORT), w = Math.max(1, box[2] >> 2), h = Math.max(1, box[3] >> 2);
        if (this.glow?.w !== w || this.glow.h !== h) {
          if (this.glow) { gl.deleteTexture(this.glow.texture); gl.deleteFramebuffer(this.glow.frame); }
          const texture = gl.createTexture(), frame = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
          this.glow = { texture, frame, w, h };
        }
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.glow.frame); gl.viewport(0, 0, w, h); gl.useProgram(this.lines);
        [[color, "uC"], [depth, "uD"]].forEach(([t, name], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(gl.getUniformLocation(this.lines, name), i); });
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lines, "uIP"), false, Float32Array.from(inverse(Float64Array.from(this.camera.projectionMatrix))));
        gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.glow.texture); gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, was); gl.viewport(...box);
      },
      paint(gl, input, normals) {
        if (this.owner !== gl || !gl.isProgram(this.program)) this.build(gl);
        gl.activeTexture(gl.TEXTURE0);
        // one sheet a frame, so that turning stays smooth
        const due = [...sheets].reverse().find((s) => s.next); if (due) this.sheet(gl, due, SIDE);
        if (lamps.next?.found.length) this.sheet(gl, lamps, 4);
        if (sheets.some((s) => s.next)) this.requestRender();
        for (const k of [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(k);
        gl.depthMask(false); gl.colorMask(true, true, true, true); gl.bindVertexArray(this.vao);
        const color = input.getTexture().glName, depth = input.getTexture(gl.DEPTH_STENCIL_ATTACHMENT).glName;
        if (worn === "night") this.shine(gl, color, depth);
        const U = (name) => { if (!this.where.has(name)) this.where.set(name, gl.getUniformLocation(this.program, name)); return this.where.get(name); };
        gl.useProgram(this.program);
        const bind = (unit, texture, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(U(name), unit); };
        bind(0, color, "uC"); bind(1, depth, "uD"); bind(2, normals.getTexture().glName, "uN");
        const [ox, oy] = mercator(origin.lat, origin.lng), corner = (s, side) => s.at && s.texture ? [s.at.x0 / s.at.n - ox, s.at.y0 / s.at.n - oy, side / s.at.n, s.at.found.length ? 1 : 0] : [0, 0, 1, 0];
        sheets.forEach((s, k) => { bind(3 + k, s.texture, `uP${k}`); gl.uniform4fv(U(`uR[${k}]`), corner(s, SIDE)); });
        bind(8, lamps.texture, "uF"); gl.uniform4fv(U("uRF"), corner(lamps, 4));
        if (!this.heights) { this.heights = gl.createTexture(); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.heights); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 48, 48, 0, gl.RED, gl.FLOAT, new Float32Array(2304).fill(-1e4)); }
        bind(10, this.glow?.texture ?? null, "uS"); bind(9, this.heights, "uG");
        if (bed?.fresh) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 48, 48, gl.RED, gl.FLOAT, bed.z); bed.fresh = false; }
        gl.uniform3f(U("uBed"), bed?.x ?? 0, bed?.y ?? 0, bed?.half ?? 1300);

        const camera = this.camera, eye = Float64Array.from(camera.viewMatrix), lens = Float64Array.from(camera.projectionMatrix);
        const scene = P.webgl.renderCoordinateTransformAt(view, [origin.lng, origin.lat, 0], { wkid: 4326 }, new Float64Array(16));
        const matrix = (name, m) => gl.uniformMatrix4fv(U(name), false, Float32Array.from(m));
        matrix("uIP", inverse(lens)); matrix("uLoc", times(inverse(scene), inverse(eye))); matrix("uFwd", times(times(lens, eye), scene));

        // the color of sun and sky through clean air, at the height the sun stands
        const { direction: s, ambient, diffuse } = this.sunLight, up = [scene[8], scene[9], scene[10]], high = Math.max(0.06, (s[0] * up[0] + s[1] * up[1] + s[2] * up[2]) / Math.hypot(...up)), low = Math.min(1, Math.max(0, (0.42 - high) / 0.3)), night = worn === "night";
        const t = [5.8e-6, 13.5e-6, 33.1e-6].map((b) => Math.exp(-b * 8000 / (high + 0.05))), ty = 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2], green = (c) => (night || !c?.color ? 1 : c.color[1] / Math.sqrt(Math.max(c.color[0] * c.color[2], 1e-6)));
        gl.uniform3fv(U("uSunC"), t.map((v) => 1 + (v / ty - 1) * (0.5 + 0.17 * low))); gl.uniform3f(U("uSkyC"), 0.93 - 0.05 * low, 0.99, 1.14 + 0.1 * low);
        gl.uniform3f(U("uTint"), green(ambient), green(diffuse), 0.35);
        for (const [name, value] of Object.entries({ uLat: origin.lat * RAD, uNight: night ? 1 : 0, uFoc: lens[5] / 2, uLow: low, uEx: exposure, uMix: mix * mix * (3 - 2 * mix) * (night ? 1 : 1 - calm), uClay: 1, uSnow: snow })) gl.uniform1f(U(name), value);
        gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.depthMask(true);
      },
    });
    const made = new Node({ view }); made.produces = null; return made;
  }

  // By night the clay ground carries the streets, and only those
  const streets = () => roads ??= (async () => {
    const layer = new VectorTileLayer({ url: "https://basemaps.arcgis.com/arcgis/rest/services/World_Basemap_v2/VectorTileServer" });
    await layer.load();
    for (const { id, type } of layer.currentStyleInfo.style.layers) {
      if (type === "background") layer.setPaintProperties(id, { "background-color": "#ffffff" });
      else if (type === "line" && /^Road/i.test(id) && !/tunnel|casing|path|trail|pedestrian|service/i.test(id)) layer.setPaintProperties(id, { "line-color": "#ff0000", "line-opacity": 1, "line-width": 7 });
      else layer.setStyleLayerVisibility(id, "none");
    }
    return new Basemap({ baseLayers: [layer] });
  })();
  function wear(buildings) {
    for (const layer of buildings) if (layer?.loaded && layer.swWall !== "clay") {
      layer.swWall = "clay";
      layer.renderer = renderer(["building", "height", "ObjectID"].every((name) => layer.fields?.some((f) => f.name === name)));
    }
  }
  const quiet = async (most) => { const end = performance.now() + most; do await new Promise((r) => setTimeout(r, 120)); while (view.updating && performance.now() < end); };
  function bare() { worn = null; wake(false); mix = started = 0; view.swBusy = false; view.map.ground.surfaceColor = null; redraw(); }
  function fail() { if (dead) return; dead = true; clearTimeout(timer); bare(); node?.destroy(); node = null; images.clear(); plain(); }

  const city = {
    /** Called whenever the colored picture has come to rest. */
    settled: null,
    get on() { return Boolean(worn) && !dead; },
    get dead() { return dead; },
    /** look is white or night. Gives back whether the city wears its colors now. */
    async show(look, buildings, lying) {
      if (dead) return false;
      if (snow !== lying) { snow = lying; redraw(); }
      if (worn === look) { wear(buildings); return true; }
      if (want === look) return false;
      want = look; const mine = ++run;
      view.swBusy = true;
      try {
        P ??= await load();
        if (!pictures) { pictures = new P.TileLayer({ url: PICTURES, customParameters: { blankTile: false } }); await pictures.load(); }
        if (!node) {
          node = makeNode();
          P.react.watch(() => view.stationary && !view.updating, (still) => { if (still && mix === 1) settle(); });
          // the middle also moves without the camera, when the heights of the ground come in
          P.react.watch(() => [view.camera, view.center?.longitude, view.center?.latitude, view.updating], () => { timer ||= setTimeout(() => { timer = 0; follow()?.catch(() => {}); }, 350); });
        }
        await Promise.race([follow(), new Promise((r) => setTimeout(r, 7000))]);
        // on a slow line the plain city is shown meanwhile, and colors only once its near pictures are there
        const near = () => sheets[1].next?.found.length || sheets[1].at?.found.length;
        for (let i = 0; i < 80 && mine === run && !dead && !near(); i++) { view.swBusy = false; await new Promise((r) => setTimeout(r, 500)); }
        if (mine !== run || dead) return false;
        if (!sheets.some((s) => (s.next ?? s.at)?.found.length)) { want = null; view.swBusy = false; return false; } // no pictures: the plain map stays, and a later look tries again
        const base = look === "night" ? await streets() : new Basemap({ baseLayers: [] });
        if (mine !== run) return false;
        mix = started = 0; worn = look; wake(true);
        view.map.ground.surfaceColor = look === "night" ? "#ffffff" : hex([0.64, 0.8, 0.64]); view.map.basemap = base;
        wear(buildings); await quiet(3500);
        if (mine !== run) return false;
        started = performance.now(); redraw(); return true;
      } catch (error) { console.warn("City colors:", error.message); if (mine === run) fail(); return false; } finally { if (mine === run) view.swBusy = false; }
    },
    /** Whether the picture is dark behind each of these boxes (left, top, right, bottom, as shares of the view), so that words there can be white. */
    async darkBehind(boxes) {
      const height = 240, width = Math.max(48, Math.round(height * view.width / Math.max(1, view.height))), { data: shot } = await view.takeScreenshot({ width, height }), { data } = shot;
      return boxes.map((box) => {
        if (!box) return false;
        const at = (k, size) => Math.min(size - 1, Math.max(0, Math.round(box[k] * size))), x0 = at(0, shot.width), y0 = at(1, shot.height), x1 = Math.max(x0 + 1, at(2, shot.width)), y1 = Math.max(y0 + 1, at(3, shot.height));
        let sum = 0, n = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++, n++) { const i = (y * shot.width + x) * 4; sum += 0.2126 * linear(data[i] / 255) + 0.7152 * linear(data[i + 1] / 255) + 0.0722 * linear(data[i + 2] / 255); }
        return sum / n < 0.19; // where white reads better than dark ink
      });
    },
    hide() { if (want || worn) { want = null; run++; bare(); } },
    /** Turns the city pale for as long as words lie over it, by day. */
    pale(on) { if (calmer !== +on) { calmer = +on; calmAt = performance.now(); redraw(); } },
    /** Runs something while the city is plain: the check of how much of a picture is built over reads the plain map. */
    async plainly(what) { const was = [mix, started]; [mix, started] = [0, 0]; redraw(); try { return await what(); } finally { if (worn && !started) { started = was[1] ? performance.now() - 700 : 0; mix = was[0]; redraw(); } } },
  };
  return city;
}
