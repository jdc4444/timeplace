// Country shapes: which country a point is in, and their borders and land in the colours a mode gives them.
import * as THREE from "./vendor/three.module.js";
import { fadeFar } from "./nicetime.js?v=2028.59";

// Natural Earth draws these inside the country they belong to; the city list has them on their own.
const APART = { GF: [-55, 2, -51, 6], GP: [-62, 15.7, -60.9, 16.6], MQ: [-61.3, 14.3, -60.7, 15], RE: [55, -21.6, 56, -20.7], YT: [44.9, -13.1, 45.4, -12.5], BQ: [-68.5, 12, -68.1, 12.4] };

function codeOf(feature, outer) {
  const [lng, lat] = outer[0];
  for (const [code, [w, s, e, n]] of Object.entries(APART)) if (lng >= w && lng <= e && lat >= s && lat <= n) return code;
  return feature.properties?.ISO_A2_EH ?? null;
}

export function createCountries(geojson) {
  const shapes = [];
  for (const feature of geojson.features) {
    const { type, coordinates } = feature.geometry ?? {};
    for (const rings of type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : []) {
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, y] of rings[0]) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }
      shapes.push({ code: codeOf(feature, rings[0]), rings, box });
    }
  }
  const crosses = (ring, x, y) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  let canvas = null, texture = null, paths = null;

  return {
    codeOf,

    // The two-letter code of the country at a point, or of the closest coast within its own waters (12 nautical miles), or null on the open sea.
    at(lat, lng) {
      for (const { code, rings, box } of shapes) {
        if (lng < box[0] || lng > box[2] || lat < box[1] || lat > box[3]) continue;
        if (crosses(rings[0], lng, lat) && !rings.slice(1).some((hole) => crosses(hole, lng, lat))) return code;
      }
      const wide = Math.cos(lat * Math.PI / 180), reach = 22.2 / 111.3;
      let found = null, least = reach;
      for (const { code, rings, box } of shapes) {
        if (lng < box[0] - reach / wide || lng > box[2] + reach / wide || lat < box[1] - reach || lat > box[3] + reach) continue;
        for (const [x, y] of rings[0]) { const d = Math.hypot((x - lng) * wide, y - lat); if (d < least) { least = d; found = code; } }
      }
      return found;
    },

    // White land, each country washed with its colour, as a map for the globe.
    fill(colors, W = 4096, H = 2048) {
      canvas ??= Object.assign(document.createElement("canvas"), { width: W, height: H });
      paths ??= shapes.map(({ code, rings }) => {
        const path = new Path2D();
        for (const ring of rings) {
          ring.forEach(([x, y], k) => path[k ? "lineTo" : "moveTo"](((x + 180) / 360) * W, ((90 - y) / 180) * H));
          path.closePath();
        }
        return { code, path };
      });
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, W, H);
      for (const { code, path } of paths) {
        const c = colors.get(code);
        if (!c) continue;
        ctx.fillStyle = `rgb(${c.map((v) => Math.round(255 - (255 - v) * 0.5)).join()})`;
        ctx.fill(path, "evenodd");
      }
      if (!texture) {
        texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
      }
      texture.needsUpdate = true;
      return texture;
    },
    // The same colours on land alone, clear where the sea is.
    land(map) {
      const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.6, depthWrite: false });
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
  diffuseColor.a *= 1.0 - smoothstep(0.93, 0.985, min(sampledDiffuseColor.r, min(sampledDiffuseColor.g, sampledDiffuseColor.b)));`);
      };
      return material;
    },
  };
}

// One program for both modes. An all-white attribute preserves the plain
// line color and opacity, including before the first visit to Weather.
export function prepareBorders(layer) {
  if (layer.plain) return;
  const { line, geometry, vertexCount } = layer;
  layer.plain = { color: line.material.color.clone(), opacity: line.material.opacity };
  line.material.vertexColors = true;
  fadeFar(line.material);
  line.material.needsUpdate = true;
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(vertexCount * 4).fill(1), 4));
}

export function paintBorders(layer, colors) {
  const { line, geometry, runs } = layer;
  prepareBorders(layer);
  if (!colors) {
    if (!layer.colored) return;
    line.material.setValues(layer.plain);
    geometry.attributes.color.array.fill(1);
    geometry.attributes.color.needsUpdate = true;
    layer.colored = false;
    return;
  }
  layer.colored = true;
  line.material.setValues({ color: 0xffffff, opacity: 0.95 });
  const { array } = geometry.attributes.color, linear = new THREE.Color();
  for (const { key, start, end } of runs) {
    const c = colors.get(key);
    if (c) linear.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
    for (let i = start; i < end; i++) {
      if (c) linear.toArray(array, i * 4);
      array[i * 4 + 3] = c ? 1 : 0;
    }
  }
  geometry.attributes.color.needsUpdate = true;
}
