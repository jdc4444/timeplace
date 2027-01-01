// The globe's relief is millions of triangles, and drawing it costs by the point, not by the pixel. Two savings, neither visible:
// the triangles are put in small patches, so that neighbors share their points, and only patches on the near side are drawn.
import * as THREE from "./vendor/three.module.js";

const BANDS = 18, WEDGES = 64, PATCH = 16;

export function tileRelief(mesh, width, height) {
  const geometry = mesh.geometry, stride = width + 1;
  const rows = Array.from({ length: BANDS + 1 }, (_, b) => 2 * Math.round(b * height / BANDS / 2));
  const cols = Array.from({ length: WEDGES + 1 }, (_, w) => 2 * Math.round(w * width / WEDGES / 2));
  const fine = patches(1), coarse = patches(2);
  if (fine.index.count !== geometry.index.count) throw new Error("The relief is not the grid it should be");
  geometry.setIndex(fine.index);

  // `step` 2 takes every second point, a quarter of the triangles
  function patches(step) {
    const faces = new geometry.index.array.constructor(6 * (width / step) * (height / step - 1)), starts = new Uint32Array(BANDS * WEDGES + 1), down = step * stride;
    let n = 0;
    for (let b = 0; b < BANDS; b++) for (let w = 0; w < WEDGES; w++) {
      starts[b * WEDGES + w] = n;
      for (let from = cols[w]; from < cols[w + 1]; from += PATCH * step) {
        const to = Math.min(cols[w + 1], from + PATCH * step);
        for (let y = rows[b]; y < rows[b + 1]; y += step) for (let x = from; x < to; x += step) {
          const i = y * stride + x;
          if (y > 0) { faces[n++] = i + step; faces[n++] = i; faces[n++] = i + down + step; }
          if (y < height - step) { faces[n++] = i; faces[n++] = i + down; faces[n++] = i + down + step; }
        }
      }
    }
    starts[BANDS * WEDGES] = n;
    return { index: new THREE.BufferAttribute(faces, 1), starts };
  }

  // Each band is one arc of wedges, or two where it crosses the seam
  const arcs = Array.from({ length: BANDS * 2 }, () => {
    const g = new THREE.BufferGeometry();
    g.setIndex(fine.index);
    for (const name in geometry.attributes) g.setAttribute(name, geometry.attributes[name]);
    g.boundingSphere = geometry.boundingSphere;
    const arc = new THREE.Mesh(g, mesh.material);
    arc.frustumCulled = false;
    arc.visible = false;
    mesh.add(arc);
    return arc;
  });
  let low = 1, high = 1;
  function measure() {
    const p = geometry.attributes.position.array;
    low = Infinity; high = 0;
    for (let i = 0; i < p.length; i += 3) {
      const r = p[i] * p[i] + p[i + 1] * p[i + 1] + p[i + 2] * p[i + 2];
      if (r < low) low = r;
      if (r > high) high = r;
    }
    low = Math.sqrt(low); high = Math.sqrt(high);
  }
  measure();
  geometry.setDrawRange(0, 0);

  let drawn = fine;
  // Half the detail, for when the whole is finer than anyone can see
  function detail(whole) {
    const next = whole ? fine : coarse;
    if (next === drawn) return;
    drawn = next;
    for (const arc of arcs) arc.geometry.setIndex(next.index);
  }

  const eye = new THREE.Vector3(), inverse = new THREE.Matrix4();
  const put = (arc, band, from, to) => {
    arc.visible = to > from;
    if (!arc.visible) return;
    const start = drawn.starts[band * WEDGES + from];
    arc.geometry.setDrawRange(start, drawn.starts[band * WEDGES + to] - start);
  };
  /** Before each frame: which patches can be seen from here. A peak shows from beyond the horizon, so that is counted in. */
  function look(camera, screenHeight) {
    mesh.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    const far = eye.length(), between = screenHeight / 2 / Math.tan(camera.fov * Math.PI / 360) * camera.zoom / (far - low) * low * 4 * Math.PI / width;
    detail(between > 3.6); // how many screen points apart every second point would be, where the globe is nearest
    const reach = Math.cos(Math.min(Math.PI, Math.acos(Math.min(1, low / far)) + Math.acos(low / high) + .05));
    const up = eye.y / far, across = Math.sqrt(Math.max(0, 1 - up * up)), around = Math.atan2(eye.z, -eye.x) / (2 * Math.PI) * WEDGES;
    for (let b = 0; b < BANDS; b++) {
      let half = -1; // how far round the globe this band is seen, either way
      for (let k = 0; k <= 4; k++) {
        const v = (rows[b] + (rows[b + 1] - rows[b]) * k / 4) / height * Math.PI, need = reach - Math.cos(v) * up, most = Math.sin(v) * across;
        half = Math.max(half, need <= -most ? Math.PI : need >= most ? -1 : Math.acos(need / most));
      }
      const first = arcs[2 * b], second = arcs[2 * b + 1], wide = half / (2 * Math.PI) * WEDGES;
      let from = Math.floor(around - wide), to = Math.ceil(around + wide);
      if (half < 0) { from = to = 0; } else if (to - from >= WEDGES) { from = 0; to = WEDGES; } else { const turn = Math.floor(from / WEDGES) * WEDGES; from -= turn; to -= turn; }
      put(first, b, from, Math.min(to, WEDGES));
      put(second, b, 0, Math.max(0, to - WEDGES));
    }
  }
  return { look, measure };
}
