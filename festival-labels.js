import { dayRankScore } from "./event-rank.js?v=2028.30";
import { isOff } from "./events.js?v=2027.84";
import { drawRoutes } from "./routes.js?v=2027.25";
import * as THREE from "./vendor/three.module.js";
import {
  labelDay,
  parentEvent,
  getEligibleFestivalIndices,
  getFestivals,
  computeSurfacePosition,
} from "./festival-fireworks.js?v=2027.25";

// ── Config ──

const DOT_SIZE = 0.012;
const LABEL_SCALE = 0.022;
const PLACE_LABEL_DROP = 0.031; // below a big city's dot
const LABEL_OFFSET = 0.006; // tiny lift above surface
const OVERLAP_PADDING = 6; // pixels of screen-space padding between labels

// ── State ──

let labelGroup = null;
let dotsMesh = null;
let dotsGeo = null;
let labelMeshes = []; // { mesh, worldPos, screenBox, festival }
const spare = [];     // names taken off the globe, ready for the next ones: making one anew is what took the time
const sheet = new THREE.PlaneGeometry(1, 1);
let currentEligibleKey = "";
let textureCache = new Map();
let _camera = null;
let _renderer = null;

// ── Texture rendering ──

const MAX_TEXTURE_CACHE = 800; // more than the cities named in Nicetime mode

// A canvas doesn't wait for its font, so the labels do: "ğ" is in the second file.
await Promise.race([
  Promise.all(["A", "ğ"].map((c) => document.fonts.load("600 28px Raleway", c))).catch(() => {}),
  new Promise((done) => setTimeout(done, 3000)),
]);

function createLabelTexture(text) {
  const cached = textureCache.get(text);
  if (cached) return cached;

  // Evict oldest entries if cache exceeds limit
  if (textureCache.size >= MAX_TEXTURE_CACHE) {
    const oldest = textureCache.keys().next().value;
    const entry = textureCache.get(oldest);
    if (entry && entry.texture && entry.texture.dispose) entry.texture.dispose();
    textureCache.delete(oldest);
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const fontSize = 28;
  const font = `600 ${fontSize}px Raleway, "Book Raleway", "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const padding = 4;
  canvas.width = Math.ceil(metrics.width + padding * 2);
  canvas.height = Math.ceil(fontSize * 1.25 + padding * 2);

  ctx.font = font;
  ctx.fillStyle = "rgba(10, 18, 30, 0.82)";
  ctx.textBaseline = "middle";
  ctx.fillText(text, padding, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const result = { texture, width: canvas.width, height: canvas.height };
  textureCache.set(text, result);
  return result;
}

function nameFor(texture) {
  return new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true, // flat, so once is enough. Twice would also set every name up again in every frame.
  }));
}

/** The names another tab will want, drawn and sent to the graphics card a few at a time while nothing else happens */
export async function prepareNames(list, camera, scene, breathe) {
  const group = new THREE.Group();
  for (const { city } of list) {
    if (!city) continue;
    const { texture } = createLabelTexture(city), mesh = nameFor(texture);
    group.clear();
    group.add(mesh);
    _renderer.initTexture(texture);
    _renderer.compile(group, camera, scene);
    spare.push(mesh);
    await breathe();
  }
  group.clear();
}

// ── Build tangent frame for surface-mapped orientation ──

function buildTangentFrame(normal) {
  const ref = Math.abs(normal.y) < 0.99
    ? new THREE.Vector3(0, 1, 0)
    : new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3().crossVectors(ref, normal).normalize();
  const bitangent = new THREE.Vector3().crossVectors(normal, tangent).normalize();
  return { tangent, bitangent };
}

// ── Public API ──

export function createLabelSystem(globeGroup, heightSampler, landMaskData, landMaskWidth, landMaskHeight, terrainExag, camera, renderer) {
  _camera = camera;
  _renderer = renderer;

  if (labelGroup) return;

  labelGroup = new THREE.Group();
  labelGroup.name = "festival-labels";
  globeGroup.add(labelGroup);

  // Dots mesh
  dotsGeo = new THREE.BufferGeometry();
  dotsGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
  const dotsMat = new THREE.PointsMaterial({
    color: 0x000000,
    size: DOT_SIZE,
    sizeAttenuation: true,
    depthTest: true,
    depthWrite: false,
  });
  dotsMesh = new THREE.Points(dotsGeo, dotsMat);
  dotsMesh.renderOrder = 4;
  labelGroup.add(dotsMesh);
}

// Places to name instead of the day's events, most important first. null goes back to events.
// Cities already have a dot on the globe; other places get one here.
let places = null;
let placeDots = false;
export function setLabelPlaces(list, { dots = false } = {}) {
  places = list;
  placeDots = dots;
  currentEligibleKey = "";
}

export function updateLabels() {
  if (!labelGroup) return;

  const festivals = places || getFestivals();
  if (!festivals) return;

  const eligible = places ? places.map((_, i) => i) : getEligibleFestivalIndices();
  const day = places ? null : labelDay();
  const key = String(day) + ":" + `${places ? "places" : "events"}:${eligible.join(",")}`;
  if (key === currentEligibleKey) return;
  currentEligibleKey = key;

  // ── Rebuild dots (all eligible) ──
  const positions = new Float32Array(eligible.length * 3);
  const surfaceData = [];

  for (let i = 0; i < eligible.length; i++) {
    const f = festivals[eligible[i]];
    const { position, normal } = computeSurfacePosition(f);
    positions[i * 3] = position.x;
    positions[i * 3 + 1] = position.y;
    positions[i * 3 + 2] = position.z;
    surfaceData.push({ position, normal, festival: f, idx: eligible[i], score: places ? 0 : dayRankScore(f, day) });
  }

  dotsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  dotsGeo.setDrawRange(0, places && !placeDots ? 0 : eligible.length);
  dotsGeo.attributes.position.needsUpdate = true;
  dotsGeo.computeBoundingSphere();

  drawRoutes(labelGroup.parent, places ? [] : surfaceData.flatMap(({ festival }) => [festival, parentEvent(festival)]));

  // ── Rebuild labels (ALL festivals with city names) ──
  for (const entry of labelMeshes) {
    labelGroup.remove(entry.mesh);
    spare.push(entry.mesh);
  }
  labelMeshes = [];

  // The most remarkable events first, so they win overlap tests
  const labeled = surfaceData
    .filter(d => d.festival.city)
    .sort((a, b) => (places ? 0 : isOff(a.festival) - isOff(b.festival) || b.score - a.score));
  // One name for a city, however much is on there
  const named = new Set();

  for (const { position, normal, festival } of labeled) {
    const key = `${festival.city}|${festival.country}|${Math.round(festival.lat * 2)}|${Math.round(festival.lng * 2)}`;
    if (named.has(key)) continue;
    named.add(key);
    const { texture, width, height } = createLabelTexture(festival.city);
    const { tangent, bitangent } = buildTangentFrame(normal);

    const aspect = width / height;
    const planeW = LABEL_SCALE * aspect;
    const planeH = LABEL_SCALE;

    const mesh = spare.pop() ?? nameFor(texture);
    mesh.material.map = texture;
    mesh.scale.set(planeW, planeH, 1);
    mesh.renderOrder = 5; // names stay readable through the confetti

    // Position slightly above surface
    mesh.position.copy(position).addScaledVector(normal, LABEL_OFFSET);
    if (places) mesh.position.addScaledVector(bitangent, -PLACE_LABEL_DROP);

    // Orient: plane lies on the surface tangent plane, text reads along tangent direction
    // Build rotation matrix from tangent frame
    const m = new THREE.Matrix4();
    // columns: tangent (X), bitangent (Y), normal (Z)
    m.makeBasis(tangent, bitangent, normal);
    mesh.rotation.setFromRotationMatrix(m);

    // Store world position for overlap testing
    const worldPos = mesh.position.clone();

    labelGroup.add(mesh);
    labelMeshes.push({
      mesh,
      worldPos,
      festival,
      halfW: planeW * 0.5,
      halfH: planeH * 0.5,
    });
  }
}

// ── Per-frame overlap culling (call from render loop) ──

const _projVec = new THREE.Vector3();
const _screenBoxes = [];

export function updateLabelVisibility(camera, globeGroup, visible = true) {
  if (labelGroup) labelGroup.visible = visible;
  if (!visible) return;
  if (!labelMeshes.length || !camera) return;

  const w = _renderer ? _renderer.domElement.clientWidth : window.innerWidth;
  const h = _renderer ? _renderer.domElement.clientHeight : window.innerHeight;
  const halfW = w * 0.5;
  const halfH = h * 0.5;

  _screenBoxes.length = 0;

  // Globe center in world space for back-face check
  const globeCenter = new THREE.Vector3();
  globeGroup.getWorldPosition(globeCenter);
  const camPos = camera.position;

  for (const entry of labelMeshes) {
    // Project world position to screen
    const worldP = _projVec.copy(entry.worldPos);
    // Transform from labelGroup (globeGroup) local to world
    labelGroup.localToWorld(worldP);

    // Back-face culling: is this point on the side facing the camera?
    const toCamera = new THREE.Vector3().subVectors(camPos, worldP);
    const surfaceNormal = new THREE.Vector3().subVectors(worldP, globeCenter).normalize();
    const dot = toCamera.dot(surfaceNormal);
    if (dot < 0.05) {
      entry.mesh.visible = false;
      continue;
    }

    // Project to NDC
    const projected = worldP.project(camera);
    const sx = projected.x * halfW + halfW;
    const sy = -projected.y * halfH + halfH;

    // Approximate screen-space bounding box (rough estimate from scale)
    const dist = camPos.distanceTo(worldP);
    const pixelScale = (halfH * 2) / (2 * dist * Math.tan(camera.fov * Math.PI / 360));
    const bw = entry.halfW * pixelScale + OVERLAP_PADDING;
    const bh = entry.halfH * pixelScale + OVERLAP_PADDING;

    const box = { x: sx, y: sy, hw: bw, hh: bh };

    // Check overlap with already-placed labels
    let overlapping = false;
    for (const placed of _screenBoxes) {
      if (
        Math.abs(box.x - placed.x) < (box.hw + placed.hw) &&
        Math.abs(box.y - placed.y) < (box.hh + placed.hh)
      ) {
        overlapping = true;
        break;
      }
    }

    if (overlapping) {
      entry.mesh.visible = false;
    } else {
      entry.mesh.visible = true;
      _screenBoxes.push(box);
    }
  }
}

export function destroyLabels() {
  if (!labelGroup) return;

  for (const entry of labelMeshes) {
    labelGroup.remove(entry.mesh);
    entry.mesh.material.dispose(); // the sheet it stands on is every name's
  }
  labelMeshes = [];

  if (dotsGeo) {
    dotsGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
    dotsGeo.setDrawRange(0, 0);
  }

  currentEligibleKey = "";
}

export function setLabelTerrainExag(exag) {
  currentEligibleKey = ""; // force rebuild
}
