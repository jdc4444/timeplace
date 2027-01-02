// The way of a trip on the globe: an arc through the air for a flight, a line on the ground or the sea otherwise.
import * as THREE from "./vendor/three.module.js";
import { computeSurfacePosition } from "./festival-fireworks.js?v=2027.25";

export function createTripLine(globeGroup) {
  const group = globeGroup.add(new THREE.Group()).children.at(-1), ink = new THREE.MeshBasicMaterial({ color: 0x18222f });
  const clear = () => { for (const line of [...group.children]) { line.geometry.dispose(); group.remove(line); } };
  // `legs` is a list of { from, to, air }.
  function set(legs) {
    clear();
    for (const { from, to, air } of legs) {
      const a = computeSurfacePosition(from), b = computeSurfacePosition(to), angle = a.normal.angleTo(b.normal);
      if (angle < 0.002) continue;
      const steps = Math.max(8, Math.ceil(angle / 0.02)), axis = a.normal.clone().cross(b.normal);
      if (axis.lengthSq() < 1e-8) axis.set(a.normal.z, 0, -a.normal.x); // the far side of the world: any way round is as short
      axis.normalize();
      const points = Array.from({ length: steps + 1 }, (_, k) => {
        const t = k / steps, way = a.normal.clone().applyAxisAngle(axis, angle * t);
        if (air) return way.multiplyScalar(a.position.length() * (1 - t) + b.position.length() * t + Math.sin(Math.PI * t) * Math.min(0.28, angle * 0.16));
        return lift(way);
      });
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps * 2, 0.0019, 6), ink));
    }
  }
  // On the ground: as high as the land there, a little above it.
  function lift(way) {
    const { position, normal } = computeSurfacePosition({ lat: Math.asin(Math.max(-1, Math.min(1, way.y))) * 180 / Math.PI, lng: -Math.atan2(way.z, way.x) * 180 / Math.PI });
    return position.clone().addScaledVector(normal, 0.004);
  }
  return { set, clear, show(on) { group.visible = on; } };
}
