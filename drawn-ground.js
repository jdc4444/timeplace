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

/** How the surfaces look, for any ground that knows what it is made of. Needs `swNoise` and `swSeen`. `at` is in meters and `m` the meters in a pixel, so that
 * nothing finer than the screen can show ever flickers. `rim` is 1 well inside its own kind and falls toward the edge. */
export const SURFACES = /* glsl */ `
  // Center every octave on zero so fading out its detail preserves the average.
  float swOctave(vec2 at, float size, float m) {
    if (m >= 0.5 * size) return 0.0;
    return (swNoise(at / size) - 0.5) * swSeen(size, m);
  }
  float swAsphalt(vec2 at, float m, float rim) {
    float base = swOctave(at, 19.0, m);
    float v = 0.965 + 0.18 * base;
    if (m < 2.5) {
      float repair = swOctave(at + 37.0, 5.0, m);
      v += 0.17 * repair - 0.13 * smoothstep(0.10, 0.24, repair + 0.09 * base) * swSeen(2.2, m);
      v += 0.19 * swOctave(at + 17.0, 1.65, m);
      // The blurred road mask measures distance to the curb along bends too.
      float track = abs(rim - 0.73);
      v += 0.072 * (1.0 - smoothstep(0.02, 0.14, track)) * swSeen(1.1, m);
      v += 0.13 * swOctave(at + 3.0, 0.53, m) + 0.30 * swOctave(at, 0.075, m);
    }
    return v * (1.0 - 0.28 * (1.0 - smoothstep(0.44, 0.72, rim)) * swSeen(3.2, m));
  }
  // Broken courses of matte stone. Integrate the mortar across the pixel
  // before the course itself disappears. The block tint fades with it.
  vec3 swBlocks(vec2 at, vec2 size, float mortar, float m) {
    float seen = swSeen(size.y, m);
    if (seen <= 0.0) return vec3(1.0);
    vec2 p = mat2(0.96, -0.28, 0.28, 0.96) * at / size;
    p.x += 0.5 * mod(floor(p.y), 2.0);
    float cut = swHash(floor(p)) - 0.5;
    vec2 edge = (0.5 - abs(fract(p) - 0.5)) * size;
    float width = mortar + 0.65 * m;
    float inside = smoothstep(0.0, width, min(edge.x, edge.y));
    float joint = (1.0 - inside) * mortar / width;
    return 1.0 + seen * (vec3(0.25, 0.19, 0.13) * cut * inside - 0.46 * joint);
  }
  vec3 swPaving(vec2 at, float m) {
    float tone = 0.99 + 0.21 * swOctave(at + 9.0, 8.5, m) + 0.16 * swOctave(at, 1.3, m);
    return swBlocks(at, vec2(0.86, 0.54), 0.016, m) * (tone + 0.14 * swOctave(at, 0.07, m));
  }
  vec3 swOpen(vec2 at, float m) {
    float yard = swOctave(at + 33.0, 6.5, m);
    float v = 0.98 + 0.14 * swOctave(at, 27.0, m) + 0.20 * yard + 0.17 * swOctave(at + 6.0, 1.2, m);
    vec3 stone = vec3(v) + vec3(0.078, 0.0, -0.092) * yard;
    return stone * swBlocks(at, vec2(0.16, 0.13), 0.009, m);
  }
  vec3 swLawnOf(vec3 lawn, vec2 at, float m, float rim) {
    vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * at;
    float wide = swOctave(q + 50.0, 72.0, m);
    float moss = swOctave(at + 87.0, 17.0, m);
    float dry = clamp(0.48 + 1.1 * wide + 0.73 * moss, 0.0, 1.0);
    float light = dot(lawn, vec3(0.30, 0.59, 0.11));
    vec3 hue = mix(vec3(0.78, 1.06, 0.68), vec3(1.12, 1.08, 0.65), dry);
    vec3 grass = mix(lawn, hue * light, 0.69);
    float tuft = swOctave(q + 11.0, 0.72, m);
    float blade = swOctave(at * vec2(1.0, 0.61), 0.11, m);
    float mottle = swOctave(at, 4.3, m) + 0.56 * swOctave(q, 1.9, m);
    float soil = (1.0 - rim) * clamp(0.38 + 0.84 * mottle + 0.46 * tuft, 0.0, 0.8) * swSeen(3.5, m);
    grass = mix(grass, light * vec3(1.12, 0.89, 0.63), soil);
    return grass * (0.98 + 0.16 * wide + 0.24 * moss + 0.19 * mottle + 0.28 * tuft + 0.39 * blade);
  }
`;
const SHAPES = /* glsl */ `
  uniform highp sampler2DArray swShapes; uniform vec4 swNear; uniform vec4 swMid; uniform vec3 swLand; uniform vec3 swStreet; uniform vec3 swLawn;
  float swIn(vec4 box, vec2 at) { vec2 off = abs(vec2(at.x, -at.y) - box.xy) / box.z; return box.w * (1.0 - smoothstep(0.86, 0.98, max(off.x, off.y))); }
  vec4 swShape(vec4 box, float layer, vec2 at, vec2 dx, vec2 dy) {
    float scale = 0.5 / box.z;
    vec2 uv = (at - box.xy * vec2(1.0, -1.0)) * scale + 0.5;
    return textureGrad(swShapes, vec3(uv, layer), dx * scale, dy * scale);
  }
  // One reading serves both the hill classification and its final surface.
  // Explicit gradients allow skipping layers outside their mapped bounds.
  vec4 swKinds(vec2 at, out float known, out float px) {
    vec2 dx = dFdx(at), dy = dFdy(at);
    px = max(length(dx), length(dy));
    float near = swIn(swNear, at), mid = swIn(swMid, at);
    known = max(near, mid);
    if (known <= 0.0) return vec4(0.0);
    vec4 s = vec4(0.0);
    if (near < 1.0) s = swShape(swMid, 1.0, at, dx, dy);
    if (near > 0.0) s = mix(s, swShape(swNear, 0.0, at, dx, dy), near);
    known *= s.a;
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
  vec4 swPlainer(vec4 plain, vec4 k, float known, vec3 wet, vec3 road, vec3 land) {
    if (known <= 0.0 || plain.a < 0.5) return plain;
    vec3 c = k.x * road + k.y * swLawn + k.z * wet + k.w * mix(land, ${PAVED}, 0.5) + max(0.0, 1.0 - dot(k, vec4(1.0))) * land;
    return vec4(mix(plain.rgb, c * plain.a, known), plain.a);
  }
`;
const DRAWN = /* glsl */ `
  // Beyond the two drawn boxes (notably in broad park views), rely on
  // the city's own lawn color. Never classify water or rock from a photo.
  vec3 swMeadow(vec3 c, vec3 paint, vec2 at, float m, float weight) {
    float green = smoothstep(0.03, 0.105, paint.g - max(paint.r, paint.b));
    if (green * weight <= 0.0) return c;
    return mix(c, swLawnOf(c, at, m, 1.0), 0.56 * green * weight);
  }
  // level is 0 on a steep green slope, where a satellite or a photo knows the woods better
  vec3 swDrawn(vec3 c, vec2 at, vec4 k, float known, float m, float level) {
    float seen = known * (1.0 - k.z) * level;
    if (seen <= 0.0) return c;
    // A sharp park photo still gets the larger shifts of meadow color.
    float rough1 = uPhoto > 0.0 ? mix(1.0, swRough(at) * (1.0 - swHere(at)), uPhoto) : 1.0;
    if (rough1 <= 0.0) {
      if (k.y <= 0.0) return c;
      return mix(c, swLawnOf(c, at, m, 1.0), 0.42 * k.y * seen);
    }
    float close = swIn(swNear, at) * swSeen(5.0, m);
    vec4 round = vec4(0.0, 0.0, 0.0, 1.0);
    if (close > 0.0) round = textureLod(swShapes, vec3((vec2(at.x, -at.y) - swNear.xy) / (2.0 * swNear.z) * vec2(1.0, -1.0) + 0.5, 0.0), 3.0);
    float pale = min(round.r, min(round.g, round.b));
    float bank = smoothstep(0.01, 0.46, round.b - pale);
    float contact = clamp((1.0 - round.a) * 2.6, 0.0, 1.0);
    vec3 lawn = swLawn, land = swLand;
    if (uPhoto > 0.0 && rough1 > 0.0) {
      vec3 tone = swPlain(at, 4.0);
      float l = dot(tone, vec3(0.3, 0.59, 0.11)) + 0.02;
      land = mix(land, tone, 0.45 * uPhoto);
      lawn = mix(lawn, lawn * clamp(l / 0.36, 0.75, 1.3), 0.5 * uPhoto);
    }
    vec3 own = vec3(0.0);
    if (k.x > 0.0) own += k.x * swStreet * swAsphalt(at, m, mix(1.0, round.r - pale, close));
    if (k.y > 0.0) {
      float rim = mix(1.0, smoothstep(0.4, 0.95, round.g - pale), close);
      vec3 grass = swLawnOf(mix(c, lawn, rough1), at, m, rim);
      own += k.y * mix(c, grass, mix(0.42, 1.0, rough1));
    }
    float curb = smoothstep(0.02, 0.45, round.r - pale) * close;
    float open = max(0.0, 1.0 - dot(k, vec4(1.0)));
    if (open + k.w > 0.0) {
      vec3 stone = vec3(0.0);
      if (k.w > 0.0) stone += k.w * mix(land, ${PAVED}, 0.54) * swPaving(at, m);
      if (open > 0.0) stone += open * c * swOpen(at, m);
      #ifndef CLIFFS
      // Both sidewalks and unmarked squares have courses of flags. Farther
      // out only the grouped bays of paving remain large enough to resolve.
      stone *= swBlocks(at, vec2(1.62, 1.08), 0.034, m);
      stone *= mix(vec3(1.0), swBlocks(at, vec2(4.86, 3.24), 0.09, m), 0.90 - 0.48 * swSeen(1.6, m));
      #endif
      own += stone * (1.0 - 0.18 * curb);
    }
    own /= max(1.0 - k.z, 0.001);
    own *= 1.0 - close * (0.16 * bank + 0.26 * contact);
    return mix(c, own, seen * mix(rough1, 1.0, k.y));
  }
`;
// Replace just the marks on granite. The viewer still decides where rock is
// exposed, how much of the survey to retain and where water and snow lie.
const GRANITE = /* glsl */ `
  #ifdef CLIFFS
  vec3 swGranite(vec3 p, vec3 n, float m, float exposed) {
    // Two oblique sections through the same mass. Neither depends on the
    // camera or on a triangle's choice of projection axis.
    vec2 a = vec2(dot(p.xz, vec2(0.81, 0.59)), p.y + 0.18 * p.z);
    vec2 b = vec2(dot(p.xz, vec2(-0.59, 0.81)), p.y - 0.23 * p.x);
    float broad = swOctave(a, 138.0, m);
    float vein = swOctave(b + broad * 31.0, 62.0, m);
    vec2 q = a + vec2(22.0 * vein, 27.0 * broad + 13.0 * vein);
    float split = swOctave(q, 29.0, m);
    float mineral = 0.57 * broad + 0.28 * vein + 0.15 * split;
    float bed = swOctave(q * vec2(0.33, 1.0) + split * 6.0, 16.0, m);
    float shelf = swOctave(b * vec2(0.46, 1.0) + bed * 3.0, 5.2, m);
    float seam = abs(split + 0.46 * vein + 0.23 * bed);
    // A fracture dies out between beds. A continuous noise contour would
    // wrap around a whole face like a line on a topographic map.
    float chips = swOctave(vec2(b.x + 0.57 * a.x, q.y - 0.31 * b.x), 18.0, m);
    float joint = abs(vein + 0.39 * broad + 0.18 * split + 0.13 * chips);
    float fissure = (1.0 - smoothstep(0.005, 0.046 + 0.005 * m, joint)) * swSeen(18.0, m)
      * smoothstep(-0.16, 0.27, split - 0.53 * chips);
    float crack = (1.0 - smoothstep(0.012, 0.082 + 0.018 * m, seam)) * swSeen(8.0, m);
    float wall = 1.0 - smoothstep(0.43, 0.82, n.y);
    float grit = swOctave(b + 7.0, 8.5, m) + 0.72 * swOctave(q, 2.3, m) + 0.43 * swOctave(a, 0.48, m);
    float scree = 0.93 + 0.38 * grit + 0.20 * split + 0.17 * chips;
    float slab = 1.0 + 0.20 * bed + 0.20 * shelf + 0.27 * grit + 0.23 * chips
      - 0.24 * crack * smoothstep(-0.31, 0.21, bed) - 0.14 * fissure;
    // Across a valley the fine cracks vanish. Larger sheets curve with the
    // beds and break along near-vertical joints on exposed faces only.
    float face = smoothstep(0.65, 0.95, exposed) * swSeen(46.0, m);
    if (face > 0.0) {
      float sheet = swOctave(vec2(b.x * 0.45, q.y + 36.0 * vein), 46.0, m);
      float cleft = swOctave(vec2(b.x + 0.32 * a.x + 14.0 * split, p.y * 0.29), 38.0, m);
      float lip = sheet + 0.27 * vein + 0.14 * split;
      float ledge = (1.0 - smoothstep(0.0, 0.085 + 0.009 * m, abs(lip))) * smoothstep(-0.23, 0.18, chips + vein);
      float jointShade = (1.0 - smoothstep(0.0, 0.065 + 0.008 * m, abs(cleft + 0.18 * sheet)))
        * smoothstep(-0.19, 0.22, split - broad) * swSeen(38.0, m);
      mineral += face * (0.20 * vein + 0.15 * split);
      slab += face * (0.022 + 0.14 * sheet + 0.12 * split + 0.10 * chips - 0.14 * ledge - 0.19 * jointShade);
    }
    vec3 granite = vec3(0.99, 0.99, 1.0) + vec3(0.55, 0.37, 0.17) * mineral;
    return granite * mix(scree, slab, wall);
  }
  #endif
`;
const PIXEL = "float px = length(fwidth(vPos.xz));";
const MARKS = "vec3 marks = stoneOn(vPos, n, px);";
const ROCK = "float rock = granite(vPos.zy, vDist) * side.x + granite(vPos.xy, vDist) * side.y;";
function graniteIn(body) {
  if (![PIXEL, MARKS, ROCK, "#ifdef CLIFFS"].every(s => body.includes(s))) return body;
  const bare = `float swBare = wall;
      #ifdef SNOWY
      swBare *= 1.0 - white;
      #endif`;
  return body.replace(PIXEL, `${PIXEL}
    #ifdef CLIFFS
    float swFace = max(length(dFdx(vPos)), length(dFdy(vPos)));
    #endif`)
    .replace(MARKS, `#if STONE == 1 || STONE == 2
      ${bare}
      vec3 marks = swGranite(vPos, n, swFace, swBare);
      #else
      ${MARKS}
      #endif`)
    .replace(ROCK, `${bare}
      float rock = dot(swGranite(vPos, n, swFace, swBare), vec3(0.3, 0.59, 0.11));`);
}
const END = "float settled = frostAt(vPos.y) * dry;", CUT = "if (plain.a < 0.5) discard;", FLAT = "c = mix(c, vec3(0.90, 0.92, 0.95), frostAt(vPos.y) * 0.8);";
/** Adds the drawn ground to the city's two ground shaders, once ground.js has been through them. Any other shader, or another make of city, stays as it is. */
export function drawnIn(text) {
  const hills = text.includes(END) && text.includes(CUT), flat = text.includes(FLAT) && text.includes("uniform float uLamp;"), main = text.lastIndexOf("void main() {");
  if (hills === flat || main < 0 || text.includes("vec3 swDrawn(")) return text;
  if (text.includes("#ifdef PHOTO") && !/^\s*#define PHOTO\b/m.test(text)) return text;
  if (!["vec3 swAbove(", "float swSeen(", "float swNoise(", "float swHash(", "vec3 swPlain(",
    "float swHere(", "float swRough(", "float uPhoto;", "varying vec3 vPos;"].every(s => text.includes(s))) return text;
  let body = text.slice(main);
  const read = "float swKnown, swPixel; vec4 swKind = swKinds(vPos.xz, swKnown, swPixel);";
  let rock = "";
  if (hills) {
    if (!["float dry =", "vec3 n = normalize(vNormal2)", "vec4 plain =", "vec3 uWaterColor;", "vec3 uRoadColor;", "vec3 uGroundColor;"].every(s => text.includes(s))) return text;
    if (/^\s*#define CLIFFS\b/m.test(text)) {
      const changed = graniteIn(body);
      if (changed !== body) { rock = GRANITE; body = changed; }
    }
    body = body.replace(CUT, `${read}
    plain = swPlainer(plain, swKind, swKnown, uWaterColor, uRoadColor, uGroundColor);
    ${CUT}`).replace(END, `#ifdef CLIFFS
    c = swDrawn(c, vPos.xz, swKind, swKnown, swPixel, smoothstep(0.93, 0.99, n.y));
    #else
    c = swMeadow(c, plain.rgb, vPos.xz, swPixel, dry * (1.0 - swKnown));
    c = swDrawn(c, vPos.xz, swKind, swKnown, swPixel, 1.0);
    #endif
    ${END}`);
  } else {
    if (!text.includes("vec3 uColor;") || !body.includes("vec3 c = uColor;")) return text;
    body = body.replace(FLAT, `${read}
      c = swMeadow(c, uColor, vPos.xz, swPixel, 1.0 - swKnown);
      c = swDrawn(c, vPos.xz, swKind, swKnown, swPixel, 1.0);
      ${FLAT}`);
  }
  // Filter the viewer's own 40 cm grain by footprint too.
  if (body.includes(PIXEL)) body = body.replace("0.07 * grain * (1.0 - smoothstep(150.0, 420.0, vDist))", "0.07 * grain * swSeen(0.4, px)");
  return text.slice(0, main) + SHAPES + SURFACES + (hills ? PLAIN : "") + DRAWN + rock + body;
}

const METERS = 111320, small = () => Math.min(screen.width, screen.height) < 600;
let worker = null, turn = 0;
const waiting = new Map();
function ask(job) {
  if (!worker) {
    worker = new Worker("./ground-painter.js?v=2028.70");
    worker.onmessage = ({ data }) => { waiting.get(data.turn)?.(data); waiting.delete(data.turn); };
    worker.onerror = () => { for (const done of waiting.values()) done({ error: "No painter" }); waiting.clear(); worker = null; };
  }
  return new Promise((done) => { waiting.set(++turn, done); worker.postMessage({ ...job, turn }); });
}
/** The shapes of the ground round a spot, or null. `map` says where the city's outlines are. */
export async function groundShapes({ center, map, look, style, homes }, { lat, lng }) {
  if (!map || typeof Worker !== "function" || typeof OffscreenCanvas !== "function") return null;
  const at = [(lng - center[1]) * METERS * Math.cos(center[0] * Math.PI / 180), (lat - center[0]) * METERS], phone = small(), boxes = phone ? [200, 900] : [300, 1400];
  const walls = homes?.find(({ box: [w, s, e, n] }) => w <= 2 * at[0] && 2 * at[0] <= e && s <= 2 * at[1] && 2 * at[1] <= n);
  const { images, error } = await ask({ url: map, walls: walls?.url, at, boxes, size: phone ? 1024 : 2048 });
  return error ? null : { at, boxes, images, colors: palette({ look, style }) };
}
