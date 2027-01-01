// The way an event travels: a race, a pilgrimage, the path of an eclipse. A hairline on the globe.
import * as THREE from "./vendor/three.module.js";
import { computeSurfacePosition } from "./festival-fireworks.js?v=2027.24";

const STEP = 0.02; // radians between two points, so that the line follows the globe
const LIFT = 0.004;
const ink = new THREE.LineBasicMaterial({ color: 0x05070d, transparent: true, opacity: 0.55, depthWrite: false });

export const hasRoute = (e) => Array.isArray(e?.path) && e.path.length > 1;

const toward = ([lng, lat]) => new THREE.Vector3().setFromSphericalCoords(1, ((90 - lat) * Math.PI) / 180, (lng * Math.PI) / 180);
const toPoint = (v) => ({ lat: 90 - (Math.acos(Math.max(-1, Math.min(1, v.y))) * 180) / Math.PI, lng: (Math.atan2(v.x, v.z) * 180) / Math.PI });

export function forEachRoutePoint(path, visit) {
  path.forEach((to, k) => {
    const b = toward(to), a = k ? toward(path[k - 1]) : b, n = Math.max(1, Math.ceil(a.angleTo(b) / STEP));
    for (let i = k ? 1 : n; i <= n; i++) {
      visit(toPoint(a.clone().lerp(b, i / n).normalize()));
    }
  });
}

function lineOf(path) {
  const points = [];
  forEachRoutePoint(path, point => {
    const { position, normal } = computeSurfacePosition(point);
    points.push(position.addScaledVector(normal, LIFT));
  });
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), ink);
}

let group = null, shown = "";
export function drawRoutes(globeGroup, events) {
  const routes = [...new Set(events)].filter(hasRoute), key = routes.map((e) => e.id).join();
  if (key === shown) return;
  shown = key;
  if (!group) { group = new THREE.Group(); group.renderOrder = 2; globeGroup.add(group); }
  for (const line of group.children) line.geometry.dispose();
  group.clear();
  if (routes.length) group.add(...routes.map((e) => lineOf(e.path)));
}
