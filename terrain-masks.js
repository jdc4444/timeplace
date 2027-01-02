const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));

// Full-resolution masks are expensive to read back. Transfer just the two
// single-channel buffers and release the worker before uploading the globe.
export async function prepareMasks(countries, lakes, width) {
  if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined") {
    let worker, timer;
    try {
      worker = new Worker(new URL("./terrain-masks.js", import.meta.url), {type:"module"});
      return await new Promise((resolve, reject) => {
        timer = setTimeout(reject, 4000);
        worker.onmessage = ({data}) => data.landMaskData && data.lakeMaskData ? resolve(data) : reject();
        worker.onerror = reject;
        worker.postMessage({countries, lakes, width});
      });
    } catch { /* Use the same projection on browsers without module workers. */ }
    finally { clearTimeout(timer); worker?.terminate(); }
  }
  return terrainMasks(countries, lakes, width);
}

export async function regionalHeights(path, width, height) {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  let worker, timer;
  try {
    worker = new Worker(new URL("./terrain-masks.js", import.meta.url), {type:"module"});
    return await new Promise((resolve, reject) => {
      timer = setTimeout(reject, 8000);
      worker.onmessage = ({data}) => resolve(data.pixels);
      worker.onerror = reject;
      worker.postMessage({url: new URL(path, document.baseURI).href, width, height});
    });
  } catch { return null; }
  finally { clearTimeout(timer); worker?.terminate(); }
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({data:{countries,lakes,width,height,url}}) => {
    if (url) {
      let image;
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Elevation unavailable");
        image = await createImageBitmap(await response.blob());
        if (image.width !== width || image.height !== height) throw new Error("Grid requires resampling");
        const ctx = new OffscreenCanvas(width, height).getContext("2d", {willReadFrequently:true});
        ctx.drawImage(image, 0, 0);
        const pixels = extractRedChannel(ctx.getImageData(0, 0, width, height).data, width, height);
        self.postMessage({pixels}, [pixels.buffer]);
      } catch { self.postMessage({pixels:null}); }
      finally { image?.close(); }
      return;
    }
    const result = terrainMasks(countries,lakes,width);
    self.postMessage(result, Object.values(result).filter(Boolean).map(mask => mask.buffer));
  };
}

export function terrainMasks(countries, lakes, width) {
  const height = width / 2;
  function read(canvas) {
    try {
      const ctx = canvas.getContext("2d", {willReadFrequently:true});
      return ctx && extractRedChannel(ctx.getImageData(0, 0, width, height).data, width, height);
    } catch (error) {
      console.warn("Unable to read terrain mask", error);
      return null;
    } finally {
      canvas.width = canvas.height = 1;
    }
  }
  return {
    landMaskData: read(buildLandMaskCanvas(countries, width, height)),
    lakeMaskData: read(buildLakeMaskCanvas(lakes, width, height))
  };
}

function buildLandMaskCanvas(countriesGeo, width, height) {
  const canvas = typeof document === "undefined" ? new OffscreenCanvas(width, height) : document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", {willReadFrequently:true});
  if (!ctx) {
    return canvas;
  }

  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, width, height);

  if (!countriesGeo) {
    // Fail safe: unknown mask defaults to ocean, not land.
    console.warn("Country GeoJSON unavailable; land mask fallback set to ocean.");
    return canvas;
  }

  ctx.fillStyle = "white";
  forEachPolygon(countriesGeo, (polygonRings) => {
    fillWrappedPolygon(ctx, polygonRings, width, height);
  });

  return canvas;
}

function buildLakeMaskCanvas(lakesGeo, width, height) {
  const canvas = typeof document === "undefined" ? new OffscreenCanvas(width, height) : document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", {willReadFrequently:true});
  if (!ctx) {
    return canvas;
  }

  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, width, height);
  if (!lakesGeo) {
    return canvas;
  }

  ctx.fillStyle = "white";
  forEachPolygon(lakesGeo, (polygonRings) => {
    fillWrappedPolygon(ctx, polygonRings, width, height);
  });
  return canvas;
}

function fillWrappedPolygon(ctx, polygonRings, width, height) {
  if (!Array.isArray(polygonRings) || !polygonRings.length) {
    return;
  }

  const offsets = [-width, 0, width];
  for (let o = 0; o < offsets.length; o += 1) {
    const offsetX = offsets[o];
    ctx.beginPath();
    for (let ringIndex = 0; ringIndex < polygonRings.length; ringIndex += 1) {
      traceWrappedLine(ctx, polygonRings[ringIndex], width, height, offsetX, true);
    }
    ctx.fill("evenodd");
  }
}

export function traceWrappedLine(ctx, lineCoords, width, height, offsetX = 0, closePath = false) {
  const unwrapped = unwrapCoordinates(lineCoords);
  if (unwrapped.length < 2) {
    return;
  }

  for (let i = 0; i < unwrapped.length; i += 1) {
    const point = unwrapped[i];
    const lon = point[0];
    const lat = point[1];

    const x = ((lon + 180) / 360) * width + offsetX;
    const y = ((90 - lat) / 180) * height;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  if (closePath) {
    ctx.closePath();
  }
}

export function unwrapCoordinates(coords) {
  if (!Array.isArray(coords)) {
    return [];
  }

  const result = [];
  let prevLon = null;

  for (let i = 0; i < coords.length; i += 1) {
    const point = coords[i];
    if (!Array.isArray(point) || point.length < 2) {
      continue;
    }

    let lon = Number(point[0]);
    const lat = Number(point[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
      continue;
    }

    lon = normalizeLon(lon);

    if (prevLon !== null) {
      while (lon - prevLon > 180) {
        lon -= 360;
      }
      while (lon - prevLon < -180) {
        lon += 360;
      }
    }

    result.push([lon, clamp(lat, -90, 90)]);
    prevLon = lon;
  }

  return result;
}

export function normalizeLon(lon) {
  let normalized = lon;
  while (normalized > 180) {
    normalized -= 360;
  }
  while (normalized < -180) {
    normalized += 360;
  }
  return normalized;
}

export function forEachPolygon(geojson, visit, featureFilter = null) {
  const features = Array.isArray(geojson?.features) ? geojson.features : [];
  for (let i = 0; i < features.length; i += 1) {
    const feature = features[i];
    if (typeof featureFilter === "function" && !featureFilter(feature)) {
      continue;
    }
    const geometry = feature?.geometry;
    if (!geometry) {
      continue;
    }

    if (geometry.type === "Polygon") {
      if (Array.isArray(geometry.coordinates)) {
        visit(geometry.coordinates, feature);
      }
    } else if (geometry.type === "MultiPolygon") {
      const polygons = Array.isArray(geometry.coordinates) ? geometry.coordinates : [];
      for (let p = 0; p < polygons.length; p += 1) {
        if (Array.isArray(polygons[p])) {
          visit(polygons[p], feature);
        }
      }
    }
  }
}

export function extractRedChannel(rgbaData, width, height) {
  const size = width * height;
  const out = new Uint8Array(size);
  for (let i = 0, p = 0; p < size; i += 4, p += 1) {
    out[p] = rgbaData[i];
  }
  return out;
}
