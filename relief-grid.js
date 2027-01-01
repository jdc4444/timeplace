// Same full sphere, seams, UV offsets and face order as THREE.SphereGeometry.
// Write into the final buffers. A desktop grid has 2.4 million vertices, and
// its initial radial normals would immediately be replaced after displacement.
import * as THREE from "./vendor/three.module.js";

export function reliefGrid(radius, width, height) {
  const stride = width + 1;
  const count = stride * (height + 1);
  const positions = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const Index = count > 65535 ? Uint32Array : Uint16Array;
  const faces = new Index(6 * width * (height - 1));
  const xs = new Float64Array(stride), zs = new Float64Array(stride);
  for (let x = 0; x <= width; x++) {
    const angle = (x / width) * (Math.PI * 2);
    xs[x] = -radius * Math.cos(angle);
    zs[x] = radius * Math.sin(angle);
  }
  let offset = 0;
  for (let y = 0; y <= height; y++) {
    const v = y / height;
    const ring = Math.sin(v * Math.PI);
    const elevation = radius * Math.cos(v * Math.PI);
    const pole = y === 0 ? 0.5 / width : y === height ? -0.5 / width : 0;
    for (let x = 0; x <= width; x++) {
      const i = y * stride + x;
      positions[3*i] = xs[x] * ring;
      positions[3*i+1] = elevation;
      positions[3*i+2] = zs[x] * ring;
      uv[2*i] = x / width + pole;
      uv[2*i+1] = 1 - v;
      if (x === width || y === height) continue;
      if (y > 0) {
        faces[offset++] = i + 1;
        faces[offset++] = i;
        faces[offset++] = i + stride + 1;
      }
      if (y < height - 1) {
        faces[offset++] = i;
        faces[offset++] = i + stride;
        faces[offset++] = i + stride + 1;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(faces, 1));
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

// Area-weighted normals with the same accumulation order as Three. Only for
// this grid's non-interleaved Float32 positions and indexed triangles.
export function reliefNormals(geometry) {
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array;
  const faces = geometry.index.array;
  n.fill(0);
  for (let i = 0; i < faces.length; i += 3) {
    const a = 3 * faces[i], b = 3 * faces[i+1], c = 3 * faces[i+2];
    const x = p[c]-p[b], y = p[c+1]-p[b+1], z = p[c+2]-p[b+2];
    const u = p[a]-p[b], v = p[a+1]-p[b+1], w = p[a+2]-p[b+2];
    const nx = y*w - z*v, ny = z*u - x*w, nz = x*v - y*u;
    n[a] += nx; n[a+1] += ny; n[a+2] += nz;
    n[b] += nx; n[b+1] += ny; n[b+2] += nz;
    n[c] += nx; n[c+1] += ny; n[c+2] += nz;
  }
  geometry.normalizeNormals();
  geometry.attributes.normal.needsUpdate = true;
}
