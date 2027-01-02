// The ground of every detailed city, drawn from its map. OpenCities paints streets and lawns into one picture 3 meters to
// a pixel, so their edges are a blur up close, and where it has no photo they are flat colors. Here the same outlines are
// painted again round the place, ten times as fine (ground-painter.js), and each kind of ground gets its own surface.
// A sharp photo is left as it is; a coarse one lends its color.
const STYLES = { stjohns: "9b998f626367647f47", city: "a19e9666666a647b4c", florida: "a9a69266676a5f7f45", southern: "9d9a8866666a587a44", midwest: "a09d8e66666a64804b", texas: "aba18a67676a73834f", rockies: "a79e8866666a6a7f4c", prairies: "a39e8d65666a6c8049", ontario: "9d9f8a66676a64804a", nepal: "a39b8c67666a66804a", vancouver: "a29f9662676e537a50", newengland: "98a07f67676b66804b", stockholm: "a09c936364685f7b46", london: "a09c935f60645f7d47", northern: "9c998f5f60645c7c45", tokyo: "a5a1975f61655c7a47", bordeaux: "aca28f676768607b46", rio: "aea7986263674d6b3a", "hong-kong": "a09d955e60644c6e40", portugal: "aea59466666a66784a", singapore: "a6a2976062664f7a3f", isan: "ab9d866766676b8348", "central-thailand": "a5a08a646567587f43", "southern-thailand": "a5a0876364674f7540", "chiang-mai": "a8a08e656567567c40", ayutthaya: "aba1896465675a8044", bangkok: "a5a0956263654f7a40", honolulu: "a8a190636467587a40", warsaw: "9d9b906264685f7b45", gdansk: "9d9a8f6264685c7b46", prague: "a09a8f67676a5f7a46", washington: "a5a19866666a637a48", "san-francisco": "a19d9667676b647b4c", dubai: "c2b49a5f61665c7d46", turku: "a09e95646569627a48", fiordland: "8d8f806d6e6c4c6640", park: "a39f9277756f6d7f4d" };
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16) / 255);
/** The colors the city gives to open ground, streets and lawns. */
export function palette({ look, style } = {}) {
  const own = STYLES[style] ?? STYLES.city;
  return ["ground", "road", "green"].map((name, i) => rgb(look?.[name] ?? own.slice(i * 6, i * 6 + 6)));
}

/** How the surfaces look, for any ground that knows what it is made of. Needs `swNoise`. `at` is in meters and `m` the meters in a pixel, so that
 * nothing finer than the screen can show ever flickers. `rim` is 1 well inside its own kind and falls toward the edge. */
export const SURFACES = /* glsl */ `
  float swSeen(float size, float m) { return 1.0 - smoothstep(0.18, 0.5, m / size); }
  float swAsphalt(vec2 at, float m, float rim) {
    float wide = swNoise(at * 0.045) - 0.5, worn = swNoise(at * vec2(0.31, 0.27) + 17.0), v = 1.0 + 0.13 * wide;
    v -= 0.045 * smoothstep(0.58, 0.72, worn) * swSeen(3.0, m);          // mended with newer, darker asphalt
    v += 0.09 * (swNoise(at * 1.7 + 5.0) - 0.5) * swSeen(0.6, m);
    v += 0.20 * (swNoise(at * 13.0) - 0.5) * swSeen(0.08, m);           // its stones
    return v * mix(0.90, 1.03, rim);                                    // dirt gathers at the curb
  }
  float swPaving(vec2 at, float m) {
    return 1.0 + 0.10 * (swNoise(at * 0.11 + 9.0) - 0.5) + 0.10 * (swNoise(at * 0.9 + 2.0) - 0.5) * swSeen(1.1, m) + 0.10 * (swNoise(at * 15.0) - 0.5) * swSeen(0.07, m);
  }
  vec3 swOpen(vec2 at, float m) {
    float wide = swNoise(at * 0.035 + 21.0) - 0.5, yard = swNoise(at * 0.13 + 33.0) - 0.5;
    vec3 v = vec3(1.0 + 0.09 * wide + 0.08 * yard * swSeen(7.0, m) + 0.09 * (swNoise(at * 0.8 + 6.0) - 0.5) * swSeen(1.2, m) + 0.12 * (swNoise(at * 11.0) - 0.5) * swSeen(0.09, m));
    return v * mix(vec3(1.0), vec3(1.03, 1.0, 0.95), clamp(0.5 + 2.0 * yard, 0.0, 1.0));
  }
  vec3 swLawnOf(vec2 at, float m, float rim) {
    float wide = 0.55 * swNoise(at * 0.021 + 50.0) + 0.45 * swNoise(mat2(0.8, -0.6, 0.6, 0.8) * at * 0.067 + 80.0), some = 0.6 * swNoise(at * 0.19 + 60.0) + 0.4 * swNoise(mat2(0.6, -0.8, 0.8, 0.6) * at * 0.47), tuft = swNoise(at * 1.4 + 11.0) - 0.5, blade = swNoise(at * vec2(9.0, 6.0)) - 0.5;
    vec3 v = mix(vec3(0.93, 0.97, 0.93), vec3(1.12, 1.05, 0.98), clamp(0.5 + 0.9 * (wide - 0.5) + 0.5 * (some - 0.5), 0.0, 1.0)); // lush to dry
    v *= 1.0 + 0.16 * (some - 0.5) * swSeen(5.0, m) + 0.20 * tuft * swSeen(0.7, m) + 0.34 * blade * swSeen(0.12, m);
    return v * mix(0.90, 1.0, rim);
  }
`;
const SHAPES = /* glsl */ `
  uniform highp sampler2DArray swShapes; uniform vec4 swNear; uniform vec4 swMid; uniform vec3 swLand; uniform vec3 swStreet; uniform vec3 swLawn;
  float swIn(vec4 box, vec2 at) { vec2 off = abs(vec2(at.x, -at.y) - box.xy) / box.z; return box.w * (1.0 - smoothstep(0.86, 0.98, max(off.x, off.y))); }
  vec4 swShape(vec4 box, float layer, vec2 at) { vec2 uv = (vec2(at.x, -at.y) - box.xy) / (2.0 * box.z); return texture(swShapes, vec3(uv.x + 0.5, 0.5 - uv.y, layer)); }
  // What the ground is: street, lawn, water, paving. What is missing to 1 is open ground. \`known\` is 0 where the city's own colors stay.
  vec4 swKinds(vec2 at, out float known) {
    // Read before anything is decided, or its neighbors on the screen could not be compared
    float near = swIn(swNear, at), mid = swIn(swMid, at), px = max(length(dFdx(at)), length(dFdy(at)));
    vec4 s = mix(swShape(swMid, 1.0, at), swShape(swNear, 0.0, at), near);
    known = s.a * max(near, mid);
    if (known <= 0.0) return vec4(0.0);
    vec3 c = s.rgb / max(s.a, 0.001);
    float pave = min(c.r, min(c.g, c.b));
    vec4 kinds = vec4(c - pave, pave);
    // An edge is as sharp as the screen can show, however close the eye is
    float each = mix(2.0 * swMid.z, 2.0 * swNear.z, near) / float(textureSize(swShapes, 0).x);
    float crisp = clamp(0.8 * each / max(px, 0.001), 1.0, 5.0);
    vec4 hard = clamp((kinds - 0.5) * crisp + 0.5, 0.0, 1.0);
    return hard / max(1.0, dot(hard, vec4(1.0)));
  }
`;
const PAVED = "vec3(0.725, 0.694, 0.635)";
// On the hills everything downstream asks this one color what the ground is, so it is enough to sharpen that
const PLAIN = /* glsl */ `
  vec4 swPlainer(vec4 plain, vec2 at, vec3 wet, vec3 road, vec3 land) {
    float known; vec4 k = swKinds(at, known);
    if (known <= 0.0 || plain.a < 0.5) return plain;
    vec3 c = k.x * road + k.y * swLawn + k.z * wet + k.w * mix(land, ${PAVED}, 0.5) + max(0.0, 1.0 - dot(k, vec4(1.0))) * land;
    return vec4(mix(plain.rgb, c * plain.a, known), plain.a);
  }
`;
const DRAWN = /* glsl */ `
  // level is 0 on a steep green slope, where a satellite or a photo knows the woods better
  vec3 swDrawn(vec3 c, vec2 at, float level) {
    float known, m = max(length(dFdx(at)), length(dFdy(at))); vec4 k = swKinds(at, known);
    float seen = known * (1.0 - k.z) * mix(1.0, level, k.y), rough1 = 1.0;
    if (seen <= 0.0) return c;
    vec3 tone = vec3(0.0);
    if (uPhoto > 0.0) { rough1 = mix(1.0, swRough(at) * (1.0 - swHere(at)), uPhoto); tone = swPlain(at, 4.0); }
    seen *= rough1;
    if (seen <= 0.0) return c;
    vec4 round = textureLod(swShapes, vec3((vec2(at.x, -at.y) - swNear.xy) / (2.0 * swNear.z) * vec2(1.0, -1.0) + 0.5, 0.0), 3.0);
    float pale = min(round.r, min(round.g, round.b)), close = swIn(swNear, at);
    vec3 land = swLand, lawn = swLawn;
    if (uPhoto > 0.0) { // a coarse photo still knows how dry the grass is and how dark the yards are
      float l = dot(tone, vec3(0.3, 0.59, 0.11)) + 0.02;
      land = mix(land, tone, 0.45 * uPhoto);
      lawn = mix(mix(lawn, tone, 0.15 * uPhoto), lawn * clamp(l / 0.36, 0.75, 1.3), 0.5 * uPhoto);
    }
    vec3 street = swStreet * swAsphalt(at, m, mix(0.9, smoothstep(0.35, 0.95, round.r - pale), close));
    vec3 pave = mix(land, ${PAVED}, 0.6) * swPaving(at, m);
    vec3 grass = lawn * swLawnOf(at, m, mix(0.95, smoothstep(0.4, 0.95, round.g - pale), close));
    float open = max(0.0, 1.0 - dot(k, vec4(1.0)));
    vec3 own = (k.x * street + k.y * grass + k.w * pave + open * c * swOpen(at, m)) / max(1.0 - k.z, 0.001);
    // The stone of the curb, where a street meets its sidewalk
    own *= 1.0 + 0.9 * k.x * k.w * swSeen(0.9, m);
    return mix(c, own, seen);
  }
`;
const END = "float settled = frostAt(vPos.y) * dry;", CUT = "if (plain.a < 0.5) discard;", FLAT = "c = mix(c, vec3(0.90, 0.92, 0.95), frostAt(vPos.y) * 0.8);";
/** Adds the drawn ground to the city's two ground shaders, once ground.js has been through them. Any other shader, or another make of city, stays as it is. */
export function drawnIn(text) {
  const hills = text.includes(END) && text.includes(CUT), flat = text.includes(FLAT) && text.includes("uniform float uLamp;"), main = text.lastIndexOf("void main() {");
  if (hills === flat || main < 0 || !text.includes("vec3 swAbove(")) return text;
  let body = text.slice(main);
  if (hills) body = body.replace(CUT, `plain = swPlainer(plain, vPos.xz, uWaterColor, uRoadColor, uGroundColor);\n    ${CUT}`).replace(END, `#ifdef CLIFFS\n    c = swDrawn(c, vPos.xz, smoothstep(0.93, 0.99, n.y));\n    #else\n    c = swDrawn(c, vPos.xz, 1.0);\n    #endif\n    ${END}`);
  else body = body.replace(FLAT, `c = swDrawn(c, vPos.xz, 1.0);\n      ${FLAT}`);
  return text.slice(0, main) + SHAPES + SURFACES + (hills ? PLAIN : "") + DRAWN + body;
}

const METERS = 111320, small = () => Math.min(screen.width, screen.height) < 600;
let worker = null, turn = 0;
const waiting = new Map();
function ask(job) {
  if (!worker) {
    worker = new Worker("./ground-painter.js?v=2028.71");
    worker.onmessage = ({ data }) => { waiting.get(data.turn)?.(data); waiting.delete(data.turn); };
    worker.onerror = () => { for (const done of waiting.values()) done({ error: "No painter" }); waiting.clear(); worker = null; };
  }
  return new Promise((done) => { waiting.set(++turn, done); worker.postMessage({ ...job, turn }); });
}
/** The shapes of the ground round a spot, or null. `map` says where the city's outlines are. */
/** The small streets within `reach` meters of a spot, which is in meters east and north of the city's middle. */
export async function smallStreets(map, at, reach) {
  if (!map || typeof Worker !== "function" || typeof OffscreenCanvas !== "function") return [];
  return (await ask({ url: map, at, reach })).lanes ?? [];
}
export async function groundShapes({ center, map, look, style }, { lat, lng }) {
  if (!map || typeof Worker !== "function" || typeof OffscreenCanvas !== "function") return null;
  const at = [(lng - center[1]) * METERS * Math.cos(center[0] * Math.PI / 180), (lat - center[0]) * METERS], phone = small(), boxes = phone ? [200, 900] : [300, 1400];
  const { images, error } = await ask({ url: map, at, boxes, size: phone ? 1024 : 2048 });
  return error ? null : { at, boxes, images, colors: palette({ look, style }) };
}
