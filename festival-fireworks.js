import * as THREE from "./vendor/three.module.js";
import { LAST, civilDay, span, today } from "./calendar.js?v=2027.14";
import { EVENTS_URL, acceptEvents, isOff, isRunning, shouldLaunchFirework } from "./events.js?v=2027.14";

// ── Constants ──

const RADIUS = 1.2;
const LONGITUDE_ORIENTATION = -1;
const TERRAIN_EXAGGERATION_MIN = 0.4;
const TERRAIN_EXAGGERATION_MAX = 2.4;
const BASE_RELIEF_DISPLACEMENT_SCALE = 0.115;

// Paper confetti. A thin gold thread climbs, a flower of small slips opens at its top, hangs, and drifts
// down turning. All of the motion is worked out on the graphics card from the moment of launch, so a frame
// costs one number here and only new launches are sent over.
const TRAIL = 14;          // dots in the thread
const RISE = 0.62;         // seconds to the top
const DRAG = 3.6;          // how soon the slips stop flying, per second
const FALL = 0.021;        // how fast they sink then, globe units per second
const FLOATS = 16;         // per piece, see VERTEX_SHADER

let capacity = 12000;

/** Allow globe.js to reduce particle budget on mobile devices. */
export function setMaxParticles(n) { capacity = Math.max(1000, Math.round(n / 2)); }

// One color family an event, always the same: its deep tone, its light one. No red, purple or orange,
// which the temperatures use. A little champagne and ivory goes into every flower.
const FAMILIES = [
  [0x2f5fa8, 0x8fb3de], // blue
  [0x2b8a86, 0x9fd3ca], // sea glass
  [0xd4738f, 0xf3c6d1], // rose
  [0xbf9233, 0xecd596], // gold
  [0x55946a, 0xbbd9b6], // sage
  [0x26396a, 0x8296c4], // ink
];
const CHAMPAGNE = 0xe2c477, IVORY = 0xfdf8ec;
const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

// ── Module state ──

let festivals = null;
let fireworksPoints = null;
let currentExaggeration = TERRAIN_EXAGGERATION_MIN;
let _heightSampler = null;
let _landMaskData = null;
let _landMaskWidth = 0;
let _landMaskHeight = 0;
let currentDayOfYear = 0;

// When each festival launches next, on a clock that stops while the globe does
let festivalNextLaunch = null; // Float32Array
let clock = 0;
let lastEligible = [];
let programmes = null; // Map(parent event → its sessions)
let parentOf = null;   // Map(session → its parent event)

// Per-festival surface positions (for click detection)
let festivalPositions = null; // Float32Array(n*3), world-space positions on surface

// Optional visibility filter — when set, only festivals passing this callback are shown/launched
let _visibilityFilter = null; // (festival) => boolean

// Search results set — when set, these festivals bypass date window checks
let _searchResultSet = null; // Set<festival> or null

// Range mode: when set, festivals within the full range are eligible (ignoring DATE_WINDOW)
let rangeModeActive = false;
let rangeDayStart = 0;
let rangeDayEnd = 0;

// Pre-computed per-festival: start/end dayOfYear for eligible window (clamped to the edition)
let festivalDayStart = null; // Int16Array — start day of year (0 = Jan 1), -1 if no date
let festivalDayEnd = null;   // Int16Array — end day of year (0 = Jan 1), -1 if no date

// ── Duplicated helpers (same as globe.js, avoids refactoring exports) ──

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value) {
  return clamp(value, 0, 1);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sampleMaskNearest(maskData, width, height, u, v) {
  if (!maskData) return 0;
  const wrappedU = ((u % 1) + 1) % 1;
  const clampedV = clamp(v, 0, 1);
  const x = clamp(Math.round(wrappedU * (width - 1)), 0, width - 1);
  const y = clamp(Math.round(clampedV * (height - 1)), 0, height - 1);
  return maskData[y * width + x] / 255;
}

function lonLatToDirection(lonDeg, latDeg) {
  const lon = THREE.MathUtils.degToRad(lonDeg * LONGITUDE_ORIENTATION);
  const lat = THREE.MathUtils.degToRad(latDeg);
  const cosLat = Math.cos(lat);
  return new THREE.Vector3(cosLat * Math.cos(lon), Math.sin(lat), cosLat * Math.sin(lon));
}

function decodeSignedElevation(heightValue) {
  const seaLevel = 0.5;
  if (heightValue >= seaLevel) return (heightValue - seaLevel) / Math.max(1e-6, 1 - seaLevel);
  return (heightValue - seaLevel) / Math.max(1e-6, seaLevel);
}

function computeLandRelief(heightValue, landWeight = 1) {
  const signedElevation = decodeSignedElevation(heightValue);
  const landElevation = Math.max(0, signedElevation);
  const base = Math.pow(landElevation, 0.98);
  const summitMask = smoothstep(0.56, 0.98, landElevation);
  const summitBoost = Math.pow(summitMask, 2.4) * 0.33;
  return clamp01(base + summitBoost) * landWeight;
}

function computeShapedReliefDisplacement(reliefValue, exaggeration, contrast) {
  const r = clamp01(reliefValue);
  const ex = clamp(Number(exaggeration) || 1, TERRAIN_EXAGGERATION_MIN, TERRAIN_EXAGGERATION_MAX);
  const ctr = clamp(Number(contrast) || 1, 0.35, 2.5);
  const reliefGain = 0.72 + ctr * 0.28;
  const lowExBoost = clamp((1 - ex) / Math.max(1e-6, 1 - TERRAIN_EXAGGERATION_MIN), 0, 1);
  const peakMask = smoothstep(0.58, 0.985, r);
  const ridgeMask = smoothstep(0.42, 0.9, r);
  const summitLift = Math.pow(peakMask, 2.5) * (0.02 + lowExBoost * 0.16);
  const ridgeCut = Math.pow(ridgeMask, 1.8) * peakMask * (0.03 + lowExBoost * 0.07);
  const shapedRelief = clamp01(r + summitLift - ridgeCut);
  const apexMask = smoothstep(0.86, 1, shapedRelief);
  const apexClip = Math.pow(apexMask, 1.35) * (0.026 + lowExBoost * 0.034);
  const softenedRelief = clamp01(shapedRelief - apexClip);
  const peakCompensation = 1 + lowExBoost * Math.pow(peakMask, 1.6) * 0.16;
  return softenedRelief * BASE_RELIEF_DISPLACEMENT_SCALE * ex * reliefGain * peakCompensation;
}

// ── Helpers ──

function rand(a, b) { return a + Math.random() * (b - a); }

function buildTangentFrame(n) {
  const ref = Math.abs(n.y) < 0.99
    ? new THREE.Vector3(0, 1, 0)
    : new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3().crossVectors(ref, n).normalize();
  const bitangent = new THREE.Vector3().crossVectors(n, tangent);
  return { tangent, bitangent };
}

export function computeSurfacePosition(festival) {
  const dir = lonLatToDirection(festival.lng, festival.lat);
  const lon = Math.atan2(dir.z, dir.x) * LONGITUDE_ORIENTATION;
  const lat = Math.asin(clamp(dir.y, -1, 1));
  const u = lon / (Math.PI * 2) + 0.5;
  const v = 0.5 - lat / Math.PI;
  const heightValue = _heightSampler.sample(u, v);
  const sampledLand = sampleMaskNearest(_landMaskData, _landMaskWidth, _landMaskHeight, u, v);
  const land = _landMaskData ? sampledLand : (heightValue > 0.5002 ? 1 : 0);
  const relief = computeLandRelief(heightValue, land);
  const displacement = computeShapedReliefDisplacement(relief, currentExaggeration, 1);
  const surfaceRadius = RADIUS + displacement + 0.003;
  return {
    position: dir.clone().multiplyScalar(surfaceRadius),
    normal: dir.clone(),
  };
}

// Everything shown gets its dot and its name. Not all of it gets fireworks: see shouldLaunchFirework.
// A search shows what it found on any day, so there only cancelled events and doubled sessions stay quiet.
function launches(f, shown) {
  if (isOff(f)) return false;
  const parent = parentOf.get(f), beside = parent && sameCity(parent, f) && shown.has(parent);
  if (_searchResultSet || rangeModeActive) return !beside;
  const running = (programmes.get(f) ?? []).filter((s) => !isOff(s) && isRunning(s, currentDayOfYear));
  return shouldLaunchFirework(f, currentDayOfYear, {
    sameCityAsParent: beside, todayIdx: civilDay(new Date()),
    suppressUmbrellaToday: running.length > 0 && !running.some((s) => sameCity(s, f)),
  });
}

// ── Eligible festivals for current day ──

function getEligibleFestivals() {
  if (!festivals || !festivalDayStart) return [];
  const eligible = [];
  for (let i = 0; i < festivals.length; i++) {
    const f = festivals[i];

    // Cancelled or postponed: shown only when it was searched for or opened, and never with fireworks
    if (isOff(f) && !_searchResultSet) continue;

    // Search results bypass date window — always eligible
    if (_searchResultSet && _searchResultSet.has(f)) {
      eligible.push(i);
      continue;
    }
    // When search is active, ONLY show search result festivals
    if (_searchResultSet) continue;

    const fStart = festivalDayStart[i];
    const fEnd = festivalDayEnd[i];

    let isInWindow;
    if (rangeModeActive) {
      // Range mode: check if festival date range overlaps with slider range
      if (rangeDayStart <= rangeDayEnd) {
        // Normal range: festival overlaps if fStart <= rangeDayEnd && fEnd >= rangeDayStart
        isInWindow = fStart <= rangeDayEnd && fEnd >= rangeDayStart;
      } else {
        // Year-wrapping range (e.g., Dec 1 → Feb 28)
        isInWindow = fEnd >= rangeDayStart || fStart <= rangeDayEnd;
      }
    } else {
      isInWindow = currentDayOfYear >= fStart && currentDayOfYear <= fEnd;
    }

    if (!isInWindow) continue;
    if (_visibilityFilter && !_visibilityFilter(festivals[i])) continue;
    eligible.push(i);
  }
  return eligible;
}

const sameCity = (a, b) => a.city === b.city && a.country === b.country;

/** The event a session belongs to, or undefined. */
export const parentEvent = (f) => parentOf?.get(f);
export const besideParent = (f) => { const parent = parentOf?.get(f); return !!parent && sameCity(parent, f); };

// What is on the globe now, and which of it launches. Worked out again only when what is shown changes.
let shownKey = "", launching = [];
let company = new Map(); // how many others launch close by: they take turns, and keep their flowers smaller
const near = (i, j) => { const p = festivalPositions; let d = 0; for (let k = 0; k < 3; k++) d += (p[i * 3 + k] - p[j * 3 + k]) ** 2; return d < 0.0144; };
function settle() {
  const eligible = getEligibleFestivals(), key = `${currentDayOfYear}|${!!_searchResultSet}|${rangeModeActive}|${eligible.join()}`;
  lastEligible = eligible;
  if (key === shownKey || !_heightSampler) return;
  shownKey = key;
  for (const i of eligible) computeSurfacePosition(festivals[i]).position.toArray(festivalPositions, i * 3); // so all of it can be clicked
  const shown = new Set(eligible.map((i) => festivals[i])), before = new Set(launching);
  launching = eligible.filter((i) => launches(festivals[i], shown));
  company = new Map(launching.map((i) => [i, launching.reduce((n, j) => n + (j !== i && near(i, j)), 0)]));
  // The new ones go up one after another; one that was asked for goes up at once
  for (const i of launching) {
    if (launching.length < 4) festivalNextLaunch[i] = clock + 0.15;
    else if (!before.has(i)) festivalNextLaunch[i] = clock + rand(0, 1.6 + company.get(i) / 3);
  }
  if (pieces) letGo(new Set(eligible));
}

// ── Shaders ──

const VERTEX_SHADER = `
attribute vec3 way;     // where to: a slip's first speed, or the height of the thread
attribute vec4 when;    // launch time, life, size, seed (below zero: part of the thread)
attribute vec3 up;
attribute vec3 tone;
uniform float uTime, uPixels, uDense;
varying vec3 vTone;
varying float vAlpha, vSeed, vTurn, vPx, vLean;
void main() {
  float t = uTime - when.x, k = t / when.y, seed = abs(when.w);
  vSeed = when.w;
  vTone = tone;
  if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  vec3 at = position;
  float size = when.z;
  if (when.w < 0.0) {
    float s = min(t / ${RISE.toFixed(2)}, 1.0);
    at += way * (1.0 - (1.0 - s) * (1.0 - s));
    vAlpha = (1.0 - smoothstep(0.75, 1.0, k)) * smoothstep(0.0, 0.08, k);
    vTurn = 0.0;
  } else {
    float gone = 1.0 - exp(-${DRAG.toFixed(1)} * t);
    vec3 side = normalize(cross(up, way + up * 0.001));
    at += way * gone / ${DRAG.toFixed(1)} - up * ${FALL.toFixed(3)} * (t - gone / ${DRAG.toFixed(1)});
    at += side * sin(t * (1.6 + seed) + seed * 40.0) * 0.0045 * gone * t;
    vAlpha = 1.0 - smoothstep(0.55, 1.0, k);
    size *= smoothstep(0.0, 0.05, k) * (1.0 - 0.35 * smoothstep(0.6, 1.0, k));
    float loose = max(0.0, t - 0.2 - 0.6 * fract(seed * 31.7)); // out like petals first, then each turns in its own way
    vTurn = loose * loose / (loose + 0.4) * (2.2 + 4.6 * fract(seed * 57.3));
  }
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  vec2 along = (modelViewMatrix * vec4(way, 0.0)).xy;
  vLean = atan(along.y, along.x + 1e-5) + (fract(when.w * 13.0) - 0.5) * vTurn * 0.7;
  gl_Position = projectionMatrix * mv;
  vPx = max(size * uPixels / -mv.z, (when.w < 0.0 ? 1.2 : 2.3) * uDense);
  gl_PointSize = vPx;
}
`;

const FRAGMENT_SHADER = `
varying vec3 vTone;
varying float vAlpha, vSeed, vTurn, vPx, vLean;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float soft = 0.9 / vPx, shape;
  vec3 tone = vTone;
  if (vSeed < 0.0 || fract(vSeed * 7.0) > 0.86) { // the thread, and a few round sequins
    float r = vSeed < 0.0 ? 0.4 : 0.27;
    shape = 1.0 - smoothstep(r - soft, r + soft, length(p));
  } else { // a slip of paper, turning in its plane and over its long side
    float flip = cos(vTurn);
    p.y = -p.y;
    p = mat2(cos(vLean), -sin(vLean), sin(vLean), cos(vLean)) * p;
    vec2 edge = abs(p) - vec2(0.45, max(0.27 * abs(flip), 0.05));
    shape = 1.0 - smoothstep(-soft, soft, max(edge.x, edge.y));
    tone = flip > 0.0 ? tone : mix(tone, vec3(1.0), 0.28);           // its paler back
    tone = mix(tone, vec3(1.0), 0.75 * smoothstep(0.97, 1.0, cos(vTurn - 0.7))); // the light it catches
  }
  if (shape * vAlpha < 0.01) discard;
  gl_FragColor = vec4(tone, shape * vAlpha);
}
`;

// ── Pieces ──

let pieces = null;     // the interleaved buffer, used as a ring
let owner = null;      // Int32Array: which festival each piece belongs to
let next = 0;
let uniforms = null;
const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)");

function put(festivalIndex, at, way, start, life, size, seed, up, tone) {
  const i = next, o = i * FLOATS, a = pieces.array;
  next = (next + 1) % capacity;
  owner[i] = festivalIndex;
  a[o] = at.x; a[o + 1] = at.y; a[o + 2] = at.z;
  a[o + 3] = way.x; a[o + 4] = way.y; a[o + 5] = way.z;
  a[o + 6] = start; a[o + 7] = life; a[o + 8] = size; a[o + 9] = seed;
  a[o + 10] = up.x; a[o + 11] = up.y; a[o + 12] = up.z;
  a[o + 13] = tone[0]; a[o + 14] = tone[1]; a[o + 15] = tone[2];
}

// How big an event is, from 0 to 1, by its place in the ranking.
const weight = (f) => clamp01(((f.rank ?? 46) - 42) / 24); // half of them are at 46, one in thirty above 56
const slips = (f) => 34 + Math.round(38 * weight(f));
const familyOf = (f) => { let h = 7; for (const c of String(f.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return FAMILIES[h % FAMILIES.length].map(rgb); };
// Sends pieces [from, from + n) over with the next frame; the ring may close in between.
function send(from, n) {
  const first = Math.min(n, capacity - from);
  pieces.addUpdateRange(from * FLOATS, first * FLOATS);
  if (n > first) pieces.addUpdateRange(0, (n - first) * FLOATS);
}
// What is no longer shown fades within a third of a second.
function letGo(shown) {
  const a = pieces.array;
  for (let i = 0; i < capacity; i++) {
    if (owner[i] < 0 || shown.has(owner[i])) continue;
    const from = i, who = owner[i];
    for (; i < capacity && owner[i] === who; i++) {
      const age = clock - a[i * FLOATS + 6];
      if (age < a[i * FLOATS + 7] - 0.35) a[i * FLOATS + 7] = Math.max(0, age) + 0.35;
      owner[i] = -1;
    }
    send(from, i - from);
    i--;
  }
}
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// Slips evenly spread over a sphere, a touch open to the sky, and none of them quite alike.
function flower(festivalIndex, top, normal, { n, reach, start, tones, size, life, more }) {
  const { tangent, bitangent } = buildTangentFrame(normal), way = new THREE.Vector3(), turn = Math.random() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = turn + i * GOLDEN;
    way.set(0, 0, 0).addScaledVector(tangent, Math.cos(a) * r).addScaledVector(bitangent, Math.sin(a) * r).addScaledVector(normal, y * 0.8 + 0.18).multiplyScalar(reach * DRAG * rand(0.86, 1.04));
    put(festivalIndex, top, way, start, life + more * Math.random(), size * rand(0.8, 1.2), 0.02 + 0.96 * Math.random(), normal, tones[i % tones.length]);
  }
}

function launch(festivalIndex) {
  const festival = festivals[festivalIndex], big = weight(festival), from = next;
  const { position, normal } = computeSurfacePosition(festival);
  const rise = normal.clone().multiplyScalar(rand(0.075, 0.095) + 0.035 * big);
  const [deep, light] = familyOf(festival), gold = rgb(CHAMPAGNE), ivory = rgb(IVORY);

  for (let i = 0; i < TRAIL; i++) put(festivalIndex, position, rise, clock + i * 0.016, RISE + 0.1, 0.0048 * (1 - i / TRAIL) + 0.0018, -0.5, normal, gold);

  const top = position.clone().add(rise), tones = [deep, light, deep, ivory, deep, light, gold];
  const reach = (0.04 + 0.034 * big) / (1 + 0.05 * Math.min(12, company.get(festivalIndex) ?? 0));
  flower(festivalIndex, top, normal, { n: slips(festival), reach, start: clock + RISE, tones, size: 0.0088, life: 2.1 + 0.4 * big, more: 1.2 });
  if (big > 0.6) flower(festivalIndex, top, normal, { n: 12, reach: reach * 0.42, start: clock + RISE + 0.1, tones: [gold], size: 0.0066, life: 2.1, more: 1.2 }); // the great ones have a gold heart
  send(from, (next - from + capacity) % capacity);
}

// ── Public API ──

// Asked for as soon as the page opens, so the events arrive while the terrain is still being built
let arriving = null;
export function fetchEvents() {
  arriving ??= fetch(EVENTS_URL, { cache: "no-cache" }).then((resp) => {
    if (!resp.ok) throw new Error(`Failed to load events: ${resp.status}`);
    return resp.json();
  });
  arriving.catch(() => { arriving = null; }); // the next asking tries again
  return arriving;
}

export async function loadFestivalData() {
  const { good, bad } = acceptEvents(await fetchEvents().catch(fetchEvents));
  if (bad.length) console.warn(`${bad.length} event rows not shown`, bad);
  festivals = good;

  festivalDayStart = new Int16Array(festivals.length);
  festivalDayEnd = new Int16Array(festivals.length);
  festivals.forEach((f, i) => { [festivalDayStart[i], festivalDayEnd[i]] = span(f); });

  const byId = new Map(festivals.map((f) => [f.id, f]));
  parentOf = new Map(festivals.filter((f) => byId.has(f.parentId)).map((f) => [f, byId.get(f.parentId)]));
  programmes = new Map();
  for (const [session, parent] of parentOf) programmes.set(parent, [...(programmes.get(parent) ?? []), session]);

  // Allocate surface positions for click detection
  festivalPositions = new Float32Array(festivals.length * 3);

  festivalNextLaunch = new Float32Array(festivals.length);

  currentDayOfYear = today();

  return festivals;
}

export function createFireworks({
  radius,
  heightSampler,
  landMaskData,
  landMaskWidth,
  landMaskHeight,
  terrainExaggeration,
}) {
  _heightSampler = heightSampler;
  _landMaskData = landMaskData;
  _landMaskWidth = landMaskWidth;
  _landMaskHeight = landMaskHeight;
  currentExaggeration = terrainExaggeration;

  pieces = new THREE.InterleavedBuffer(new Float32Array(capacity * FLOATS), FLOATS);
  pieces.setUsage(THREE.DynamicDrawUsage);
  owner = new Int32Array(capacity).fill(-1);
  next = 0;
  const geo = new THREE.BufferGeometry();
  for (const [name, size, offset] of [["position", 3, 0], ["way", 3, 3], ["when", 4, 6], ["up", 3, 10], ["tone", 3, 13]]) {
    geo.setAttribute(name, new THREE.InterleavedBufferAttribute(pieces, size, offset));
  }

  uniforms = { uTime: { value: 0 }, uPixels: { value: 800 }, uDense: { value: 1 } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, transparent: true, depthWrite: false });

  fireworksPoints = new THREE.Points(geo, material);
  fireworksPoints.renderOrder = 3;
  fireworksPoints.frustumCulled = false;
  const box = new THREE.Vector2();
  fireworksPoints.onBeforeRender = (renderer, scene, camera) => { // so that a slip has a size on the globe, not on the screen
    uniforms.uPixels.value = (renderer.getDrawingBufferSize(box).y * camera.projectionMatrix.elements[5]) / 2;
    uniforms.uDense.value = renderer.getPixelRatio();
  };

  if (festivals) settle();

  return fireworksPoints;
}

// Dragging the date crosses many days before a launch could reach its top, so a few of each day's
// events open at once, small and brief, where they can be seen.
const OPEN = 24;
let previewDay = null, previewUntil = 0, nextPreview = 0;
export function previewFireworks(day) {
  previewDay = day;
}
function preview(day, camera, globeGroup) {
  const eye = camera && globeGroup?.worldToLocal(camera.position.clone()), at = new THREE.Vector3();
  const seen = launching.filter((i) => {
    if (day < festivalDayStart[i] || day > festivalDayEnd[i]) return false;
    if (!eye) return true;
    at.fromArray(festivalPositions, i * 3);
    if (at.dot(eye) < at.lengthSq()) return false;
    at.applyMatrix4(globeGroup.matrixWorld).project(camera);
    return Math.abs(at.x) <= 1 && Math.abs(at.y) <= 1;
  });
  const first = Math.floor(Math.random() * seen.length);
  for (let j = 0; j < Math.min(5, seen.length); j++) {
    const i = seen[(first + j) % seen.length], from = next, [deep, light] = familyOf(festivals[i]);
    const { position, normal } = computeSurfacePosition(festivals[i]);
    flower(i, position.addScaledVector(normal, 0.045), normal, { n: OPEN, reach: 0.052, start: clock - 0.08, tones: [deep, light, deep, rgb(IVORY), light, rgb(CHAMPAGNE)], size: 0.0082, life: 0.6, more: 0.5 });
    send(from, (next - from + capacity) % capacity);
  }
}

export function updateFireworks(dt, camera, globeGroup) {
  if (!fireworksPoints || !festivals) return;
  clock += dt;
  uniforms.uTime.value = clock;
  settle();
  if (still?.matches) return;

  if (previewDay !== null) {
    previewUntil = clock + 0.13;
    if (clock >= nextPreview) {
      preview(previewDay, camera, globeGroup);
      for (const i of launching) festivalNextLaunch[i] = clock + rand(0.2, 1.8 + company.get(i) / 3); // one after another once it's let go
      previewDay = null;
      nextPreview = clock + 0.075;
    }
  }

  // Unhurried, and slower still when so much is on that the pieces would run out
  const few = launching.length < 4, crowd = Math.max(1, (launching.length * 70 * 3.6) / (capacity * 5));
  for (const idx of launching) {
    if (clock < previewUntil || clock < festivalNextLaunch[idx]) continue;
    launch(idx);
    festivalNextLaunch[idx] = clock + (few ? rand(2.6, 3.8) : rand(4.2, 7.4)) * Math.max(crowd, 1 + (company.get(idx) ?? 0) / 8);
  }
  if (pieces.updateRanges.length) pieces.needsUpdate = true;
}

// How many pieces show now, for tests.
export function livePieces() {
  let n = 0;
  for (let o = 0; o < pieces.array.length; o += FLOATS) {
    const age = uniforms.uTime.value - pieces.array[o + 6];
    if (pieces.array[o + 7] > 0 && age >= 0 && age < pieces.array[o + 7]) n++;
  }
  return n;
}

export function setTerrainExaggeration(exag) {
  currentExaggeration = exag;
  shownKey = "";
}

export function setDayOfYear(day) {
  currentDayOfYear = clamp(Math.round(day), 0, LAST);
  if (festivals) settle();
}

export function getFireworksPoints() {
  return fireworksPoints;
}

export function setVisibilityFilter(fn) {
  _visibilityFilter = fn;
}

export function setSearchResults(resultsArray) {
  if (resultsArray === null) {
    _searchResultSet = null;          // search exited — back to normal
  } else {
    _searchResultSet = new Set(resultsArray); // empty Set = 0 results, still blocks non-search
  }
}

export function setDayRange(startDay, endDay) {
  rangeModeActive = true;
  rangeDayStart = clamp(Math.round(startDay), 0, LAST);
  rangeDayEnd = clamp(Math.round(endDay), 0, LAST);
  if (festivals) settle();
}

export function clearDayRange() {
  rangeModeActive = false;
}

// ── Click detection: find nearest festival to a world-space ray intersection ──

export function hitTestFestival(raycaster, globeGroup) {
  if (!festivals || !festivalPositions) return null;
  const eligible = lastEligible.length > 0 ? lastEligible : getEligibleFestivals();
  if (eligible.length === 0) return null;

  // Intersect ray with sphere slightly above globe surface
  const sphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), RADIUS + 0.06);
  const intersection = new THREE.Vector3();
  // Transform ray into globeGroup local space
  const inverseMatrix = new THREE.Matrix4().copy(globeGroup.matrixWorld).invert();
  const localRay = raycaster.ray.clone().applyMatrix4(inverseMatrix);

  if (!localRay.intersectSphere(sphere, intersection)) return null;

  // Find nearest eligible festival to the intersection point
  let bestDist = Infinity;
  let bestIdx = -1;
  for (const idx of eligible) {
    const px = festivalPositions[idx * 3];
    const py = festivalPositions[idx * 3 + 1];
    const pz = festivalPositions[idx * 3 + 2];
    // Skip if position not yet computed
    if (px === 0 && py === 0 && pz === 0) continue;
    const dx = intersection.x - px;
    const dy = intersection.y - py;
    const dz = intersection.z - pz;
    const dist = dx * dx + dy * dy + dz * dz;
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = idx;
    }
  }

  // Threshold: ~8 degrees arc on the globe surface
  const threshold = 0.04;
  if (bestIdx >= 0 && bestDist < threshold) {
    return festivals[bestIdx];
  }
  return null;
}

export function getFestivals() {
  return festivals;
}

export const labelDay = () => rangeModeActive ? null : currentDayOfYear;

export function getEligibleFestivalIndices() {
  return getEligibleFestivals();
}
