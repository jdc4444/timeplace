// The ground of every detailed city, drawn from its map. OpenCities paints streets and lawns into one picture 3 meters to
// a pixel, so their edges are a blur up close, and where it has no photo they are flat colors. Here the same outlines are
// painted again round the place, ten times as fine (ground-painter.js), and each kind of ground gets its own surface.
// A sharp photo is left as it is; a coarse one lends its color.
import { sandsNear } from "./live-city.js?v=2028.78";
const STYLES = { stjohns: "9b998f626367647f47", city: "a19e9666666a647b4c", florida: "a9a69266676a5f7f45", southern: "9d9a8866666a587a44", midwest: "a09d8e66666a64804b", texas: "aba18a67676a73834f", rockies: "a79e8866666a6a7f4c", prairies: "a39e8d65666a6c8049", ontario: "9d9f8a66676a64804a", nepal: "a39b8c67666a66804a", vancouver: "a29f9662676e537a50", newengland: "98a07f67676b66804b", stockholm: "a09c936364685f7b46", london: "a09c935f60645f7d47", northern: "9c998f5f60645c7c45", tokyo: "a5a1975f61655c7a47", bordeaux: "aca28f676768607b46", rio: "aea7986263674d6b3a", "hong-kong": "a09d955e60644c6e40", portugal: "aea59466666a66784a", singapore: "a6a2976062664f7a3f", isan: "ab9d866766676b8348", "central-thailand": "a5a08a646567587f43", "southern-thailand": "a5a0876364674f7540", "chiang-mai": "a8a08e656567567c40", ayutthaya: "aba1896465675a8044", bangkok: "a5a0956263654f7a40", honolulu: "a8a190636467587a40", warsaw: "9d9b906264685f7b45", gdansk: "9d9a8f6264685c7b46", prague: "a09a8f67676a5f7a46", washington: "a5a19866666a637a48", "san-francisco": "a19d9667676b647b4c", dubai: "c2b49a5f61665c7d46", turku: "a09e95646569627a48", fiordland: "8d8f806d6e6c4c6640", park: "a39f9277756f6d7f4d" };
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16) / 255);
// Where open country is earth and sand most of the year. Elsewhere it is rough grass.
const DRY = new Set("ae af bh bw dj eg er il in iq ir jo kw lb ly ma ml mr mx na ne om pe pk qa sa sd so sy td tm tn uz ye".split(" "));
const light = (c) => c[0] * .3 + c[1] * .59 + c[2] * .11, blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** The colors the city gives to open ground, streets and lawns, then the two it gets here: paved ground between its houses, and the country outside. */
export function palette({ look, style, id = "" } = {}) {
  const own = STYLES[style] ?? STYLES.city;
  const [land, road, green] = ["ground", "road", "green"].map((name, i) => rgb(look?.[name] ?? own.slice(i * 6, i * 6 + 6)));
  // Concrete and worn asphalt, with a trace of the city's own stone
  const town = blend([1.0, 1, .985], land.map((v) => v / light(land)), .16).map((v) => v * Math.min(.56, Math.max(.49, light(road) + .11)));
  return [land, road, green, town, DRY.has(id.split("/")[0]) ? blend(land, [.56, .49, .39], .45) : blend(land.map((v) => v * .85), green, .6)];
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
  // Yards, squares and lots: slabs, each a little its own, on ground that was not all laid in one year
  vec3 swTown(vec2 at, float m) {
    vec2 p = mat2(0.921, 0.390, -0.390, 0.921) * at / 1.8, f = abs(fract(p) - 0.5) * 1.8;
    float seam = smoothstep(0.9 - max(0.05, 1.2 * m), 0.9, max(f.x, f.y)), slab = swHash(floor(p)) - 0.5, wide = swNoise(at * 0.037 + 44.0) - 0.5, some = swNoise(at * 0.21 + 4.0) - 0.5;
    float v = 1.0 + 0.05 * wide + 0.05 * some * swSeen(4.5, m) + (0.05 * slab - 0.07 * seam) * swSeen(1.3, m)
      + 0.06 * (swNoise(at * 1.9 + 8.0) - 0.5) * swSeen(0.5, m) + 0.12 * (swNoise(at * 14.0) - 0.5) * swSeen(0.07, m);
    return v * mix(vec3(0.99, 1.0, 1.01), vec3(1.01, 1.0, 0.985), clamp(0.5 + wide, 0.0, 1.0));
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
  uniform highp sampler2DArray swShapes; uniform vec4 swNear; uniform vec4 swMid; uniform vec3 swLand; uniform vec3 swStreet; uniform vec3 swLawn; uniform vec3 swTowns; uniform vec3 swWild; uniform vec2 swSet;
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
  // level is 0 on a steep green slope, where a satellite or a photo knows the woods better. even is 0 where the land is too steep for a yard.
  vec3 swDrawn(vec3 c, vec2 at, float level, float even) {
    float known, m = max(length(dFdx(at)), length(dFdy(at))); vec4 k = swKinds(at, known);
    float near = swIn(swNear, at), mid = swIn(swMid, at), rough1 = 1.0, sharp = 0.0;
    vec4 side = swShape(swMid, 2.0, at), by = swShape(swNear, 2.0, at);
    vec3 tone = vec3(0.0);
    if (uPhoto > 0.0) { rough1 = mix(1.0, swRough(at) * (1.0 - swHere(at)), uPhoto); tone = swPlain(at, 4.0); sharp = 1.0 - rough1; }
    // Past the drawn shapes only its color tells the city's open ground. There it is taken for a mix of yards and country.
    if (mid < 1.0 && uPhoto <= 0.0) {
      float bare = (1.0 - mid) * swSet.x * (1.0 - smoothstep(0.02, 0.07, distance(c, swLand)));
      c = mix(c, mix(swWild, swTowns, 0.6 * even) * (1.0 + 0.06 * (swNoise(at * 0.03) - 0.5)), bare);
    }
    float seen = known * (1.0 - k.z);
    if (seen <= 0.0) return c;
    vec4 round = textureLod(swShapes, vec3((vec2(at.x, -at.y) - swNear.xy) / (2.0 * swNear.z) * vec2(1.0, -1.0) + 0.5, 0.0), 3.0);
    float pale = min(round.r, min(round.g, round.b));
    float town = mix(smoothstep(0.12, 0.34, side.z), smoothstep(0.24, 0.60, side.z), swSet.y) * even, // a village in the green keeps its gardens
       hid = mix(side.y, by.x, near);
    vec3 lawn = swLawn, wild = swWild, yard = swTowns;
    if (uPhoto > 0.0) { // a coarse photo still knows how dry the grass is and how dark the yards are
      float l = dot(tone, vec3(0.3, 0.59, 0.11)) + 0.02;
      lawn = mix(mix(lawn, tone, 0.15 * uPhoto), lawn * clamp(l / 0.36, 0.75, 1.3), 0.5 * uPhoto);
      yard *= mix(1.0, clamp(l / 0.45, 0.85, 1.12), 0.6 * uPhoto);
    }
    // Each surface is only worked out where it lies. A sharp photo knows lawns and squares best. On streets it only shows cars
    // and their shade, so they stay drawn.
    vec3 own = vec3(0.0); float rest = max(0.0, 1.0 - dot(k, vec4(1.0)));
    if (k.x > 0.0) own += k.x * mix(swStreet * swAsphalt(at, m, mix(0.9, smoothstep(0.35, 0.95, round.r - pale), near)), c, 0.15 * sharp);
    if (k.w > 0.0) own += k.w * mix(mix(swTowns, vec3(0.66, 0.65, 0.625), 0.62) * swPaving(at, m), c, 0.35 * sharp);
    if (k.y > 0.0) own += k.y * mix(c, lawn * swLawnOf(at, m, mix(0.95, smoothstep(0.4, 0.95, round.g - pale), near)), level * rough1);
    if (rest > 0.0) {
      vec3 open = yard;
      if (town > 0.0) open *= swTown(at, m);
      if (town < 1.0) {
        // Country: earth where it is worn or dry, grass where it is not, in patches the wind and rain would make
        float patchy = 0.6 * swNoise(at * 0.023 + 70.0) + 0.4 * swNoise(mat2(0.8, -0.6, 0.6, 0.8) * at * 0.083 + 30.0);
        vec3 field = mix(mix(wild, swLand, 0.28 * (1.0 - swSet.y)), mix(wild, swLawn, 0.35), smoothstep(0.35, 0.65, patchy));
        open = mix(mix(field, c, uPhoto) * swOpen(at, m), open, town);
      }
      own += rest * mix(open, c, mix(1.0, 0.62, town) * sharp);
    }
    own /= max(1.0 - k.z, 0.001);
    // The stone of the curb, where a street meets its sidewalk
    own *= 1.0 + 0.9 * k.x * k.w * swSeen(0.9, m);
    // Less of the sky reaches the foot of a wall and the floor of a court
    own *= 1.0 - 0.50 * smoothstep(0.04, 0.85, hid);
    return mix(c, own, seen);
  }
`;
const END = "float settled = frostAt(vPos.y) * dry;", CUT = "if (plain.a < 0.5) discard;", FLAT = "c = mix(c, vec3(0.90, 0.92, 0.95), frostAt(vPos.y) * 0.8);";
/** Adds the drawn ground to the city's two ground shaders, once ground.js has been through them. Any other shader, or another make of city, stays as it is. */
export function drawnIn(text) {
  const hills = text.includes(END) && text.includes(CUT), flat = text.includes(FLAT) && text.includes("uniform float uLamp;"), main = text.lastIndexOf("void main() {");
  if (hills === flat || main < 0 || !text.includes("vec3 swAbove(")) return text;
  let body = text.slice(main);
  if (hills) body = body.replace(CUT, `plain = swPlainer(plain, vPos.xz, uWaterColor, uRoadColor, uGroundColor);\n    ${CUT}`).replace(END, `#ifdef CLIFFS\n    c = swDrawn(c, vPos.xz, smoothstep(0.93, 0.99, n.y), smoothstep(0.955, 0.985, n.y));\n    #else\n    c = swDrawn(c, vPos.xz, 1.0, smoothstep(0.955, 0.985, n.y));\n    #endif\n    ${END}`);
  else body = body.replace(FLAT, `c = swDrawn(c, vPos.xz, 1.0, 1.0);\n      ${FLAT}`);
  return text.slice(0, main) + SHAPES + SURFACES + (hills ? PLAIN : "") + DRAWN + body;
}

const METERS = 111320, small = () => Math.min(screen.width, screen.height) < 600;
let worker = null, turn = 0;
const waiting = new Map();
function ask(job, sands) {
  if (!worker) {
    worker = new Worker("./ground-painter.js?v=2028.77");
    worker.onmessage = ({ data }) => {
      if (data.sands) { const mine = worker, { turn } = data; waiting.get(turn)?.sands(data.sands).catch(() => []).then((sand) => mine.postMessage({ turn, sand })); return; }
      waiting.get(data.turn)?.(data); waiting.delete(data.turn);
    };
    worker.onerror = () => { for (const done of waiting.values()) done({ error: "No painter" }); waiting.clear(); worker = null; };
  }
  return new Promise((done) => { waiting.set(++turn, Object.assign((data) => done(data), { sands })); worker.postMessage({ ...job, turn }); });
}
/** The shapes of the ground round a spot, or null. `map` says where the city's outlines are. */
/** The small streets within `reach` meters of a spot, which is in meters east and north of the city's middle. */
export async function smallStreets(map, at, reach) {
  if (!map || typeof Worker !== "function" || typeof OffscreenCanvas !== "function") return [];
  return (await ask({ url: map, at, reach })).lanes ?? [];
}
export async function groundShapes({ id, center, map, homes, look, style }, { lat, lng }) {
  if (!map || typeof Worker !== "function" || typeof OffscreenCanvas !== "function") return null;
  const at = [(lng - center[1]) * METERS * Math.cos(center[0] * Math.PI / 180), (lat - center[0]) * METERS], phone = small(), boxes = phone ? [200, 1400] : [300, 1400];
  const { images, lush, error } = await ask({ url: map, squares: homes, at, boxes, size: phone ? 1024 : 2048 }, ({ at, half }) => sandsNear(center, at, half));
  if (error) return null;
  const colors = palette({ look, style, id }), green = lush && !DRY.has(id.split("/")[0]);
  if (green) colors[4] = blend(colors[4], colors[2], .8);
  return { at, boxes, images, colors, lush: green ? 1 : 0 };
}
