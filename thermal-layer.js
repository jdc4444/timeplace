// ── Thermal Layer for Porcelain Globe ──
// Data loading, atlas management, and texture integration.
// Ported & adapted from thermal globe's globe-texture.ts.

import {
  COLORWAY_MAP,
  NUM_POINTS,
  renderPixelData,
  tempToRGB,
} from "./thermal-render.js?v=2027.25";

export { COLORWAY_MAP, tempToRGB };

// ── Atlas Constants (must match thermal-worker.js) ──

const ATLAS_FRAME_W = 512;
const ATLAS_FRAME_H = 256;
const ATLAS_COLS = 16;

// ── Module State ──

let worker = null;
let atlasTexture = null;
let strips = null;
let atlasNumDays = 0;
let atlasRows = 0;

// ── Land Mask (set by setLandMask, used to stamp ocean pixels white) ──
let _landMask = null;       // Uint8Array (red channel: 255=land, 0=ocean)
let _landMaskW = 0;
let _landMaskH = 0;

/** Register the porcelain globe's land mask for ocean masking. */
export function setLandMask(mask, w, h) {
  _landMask = mask;
  _landMaskW = w;
  _landMaskH = h;
}

/**
 * Apply the land mask to RGBA pixel data (equirectangular).
 * Ocean pixels (mask=0) become white (255,255,255).
 */
function applyLandMaskToPixels(data, w, h) {
  if (!_landMask) return;
  for (let y = 0; y < h; y++) {
    // Map pixel row to mask row (bilinear nearest)
    const maskY = Math.min(_landMaskH - 1, Math.round(y / h * _landMaskH));
    for (let x = 0; x < w; x++) {
      const maskX = Math.min(_landMaskW - 1, Math.round(x / w * _landMaskW));
      const land = _landMask[maskY * _landMaskW + maskX];
      if (land < 128) {
        // Ocean → white
        const idx = (y * w + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
      }
    }
  }
}

/**
 * Apply the land mask to an atlas canvas (multiple tiles arranged in grid).
 * Re-draws ocean pixels as white on each tile.
 */
function applyLandMaskToAtlasCanvas(ctx, numDays, frameW, frameH, cols) {
  if (!_landMask) return;
  for (let day = 0; day < numDays; day++) {
    const col = day % cols;
    const row = Math.floor(day / cols);
    const ox = col * frameW;
    const oy = row * frameH;
    const imgData = ctx.getImageData(ox, oy, frameW, frameH);
    applyLandMaskToPixels(imgData.data, frameW, frameH);
    ctx.putImageData(imgData, ox, oy);
  }
}

// ── Data Loading ──

// Bump when globe-grid.bin is re-exported, or overridden dynamically by weather-manifest.json.
let activeGridVersion = "2027-20261230-01";
const HEADER_BYTES = 8;
const gridUrl = () => `./data/globe-grid.bin?v=${encodeURIComponent(activeGridVersion)}`;

export async function loadWeatherManifest() {
  try {
    const resp = await fetch("./data/weather-manifest.json", { cache: "no-cache" });
    if (!resp.ok) return null;
    const manifest = await resp.json();
    if (manifest?.gridVersion || manifest?.generatedAt) {
      activeGridVersion = `${manifest.gridVersion || "2027"}-${String(manifest.generatedAt || "").slice(0, 19)}`;
      seasonalTemps.clear();
    }
    return manifest;
  } catch {
    return null;
  }
}

export async function loadSeasonalDates() {
  const resp = await fetch(`./data/globe-dates.json?v=${encodeURIComponent(activeGridVersion)}`);
  if (!resp.ok) throw new Error(`Failed to load grid dates: ${resp.status}`);
  return resp.json();
}

// One day of the seasonal grid (66 KB of the 24 MB file), asked for by byte range.
const seasonalTemps = new Map();
export function loadSeasonalTemps(index) {
  if (!seasonalTemps.has(index)) {
    seasonalTemps.set(index, fetchSeasonalTemps(index).catch((error) => {
      seasonalTemps.delete(index);
      throw error;
    }));
  }
  return seasonalTemps.get(index);
}

async function fetchSeasonalTemps(index) {
  const size = NUM_POINTS * 4;
  const from = HEADER_BYTES + index * size;
  const resp = await fetch(gridUrl(), { headers: { Range: `bytes=${from}-${from + size - 1}` } });
  if (!resp.ok) throw new Error(`Failed to load seasonal grid: ${resp.status}`);
  const buffer = await resp.arrayBuffer();
  // 200 means the server ignored the range and sent the whole file.
  return resp.status === 206 ? new Float32Array(buffer) : new Float32Array(buffer, from, NUM_POINTS);
}

// The whole grid, only for browsers that must draw the atlas themselves.
async function loadSeasonalGrid() {
  const resp = await fetch(gridUrl());
  if (!resp.ok) throw new Error(`Failed to load grid binary: ${resp.status}`);
  return new Float32Array(await resp.arrayBuffer(), HEADER_BYTES);
}

// ── IndexedDB Cache ──

const DB_NAME = "porcelain-thermal";
const DB_STORE = "textures";

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function atlasKey(opts) {
  const stops = opts.customStops ? JSON.stringify(opts.customStops) : opts.colorway;
  return `atlas-v2-pot-${activeGridVersion}-${stops}-${opts.blurRadius}`;
}

async function loadAtlasCache(key) {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).get(key);
      req.onsuccess = () => {
        const cached = req.result;
        resolve(cached ? cached.buffer : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

async function saveAtlasCache(key, buffer, numDays) {
  try {
    const db = await openDB();
    const tx = db.transaction(DB_STORE, "readwrite");
    tx.objectStore(DB_STORE).put({ buffer, numDays }, key);
  } catch { /* ignore */ }
}

// ── Atlas Texture Creation ──

// Where the sea is, at the size of one day
function seaAt(w, h) {
  if (!_landMask) return null;
  const sea = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = Math.min(_landMaskH - 1, Math.round(y / h * _landMaskH)) * _landMaskW;
    for (let x = 0; x < w; x++) sea[y * w + x] = _landMask[row + Math.min(_landMaskW - 1, Math.round(x / w * _landMaskW))] < 128 ? 1 : 0;
  }
  return sea;
}

let renderer = null;
/** Who draws, so that the atlas can go to the graphics card before anyone looks */
export function setAtlasRenderer(r) { renderer = r; }

// Decoded and masked off the page, and sent to the graphics card one row of days per frame.
// A browser whose workers can't draw does it all here, as before.
function atlasByRows(buffer, numDays, THREE, downscale) {
  if (!renderer || typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    // A single 8192 x 5888 allocation can stall the first tab animation.
    // Keep the exact pixels, one 16-day strip per texture. Each upload gets
    // its own frame and switching days only changes the UVs and texture.
    const h = ATLAS_FRAME_H / (downscale ? 2 : 1), came = [], rows = [];
    const helper = new Worker("./thermal-worker.js?v=2027.93");
    let done = 0, frame = 0, ended = false;
    const end = (result) => {
      if (ended) return;
      ended = true;
      clearTimeout(late);
      cancelAnimationFrame(frame);
      helper.terminate();
      for (const {bitmap} of came) bitmap.close();
      if (!result) rows.forEach(t => t.dispose());
      else strips = rows;
      resolve(result);
    };
    const late = setTimeout(end, 25000, null);
    const place = () => {
      frame = 0;
      const { row, bitmap, rows: total } = came.shift();
      try {
        const texture = rows[row] = atlasFrom(new THREE.Texture(bitmap), THREE, h, downscale);
        texture.flipY = false; // the worker already turned the row
        renderer.initTexture(texture);
        if (++done === total) end(rows[0]);
        else if (came.length) frame = requestAnimationFrame(place);
      } catch { end(null); }
      finally { bitmap.close(); }
    };
    helper.onmessage = ({ data }) => {
      if (data.type !== "row") return;
      if (ended) { data.bitmap.close(); return; }
      came.push(data);
      if (!frame) frame = requestAnimationFrame(place);
    };
    helper.onerror = helper.onmessageerror = () => end(null);
    helper.postMessage({ type: "mask", buffer, numDays, downscale, sea: seaAt(h * 2, h) });
  });
}

/** After the graphics card lost everything, its rows are sent again */
let redraw = null;
export const restoreAtlas = () => redraw?.();

export async function createAtlasTexture(buffer, numDays, THREE, downscale = false) {
  const ready = await atlasByRows(buffer, numDays, THREE, downscale);
  if (ready) return ready;
  const blob = new Blob([buffer], { type: "image/jpeg" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Atlas image load failed"));
    img.src = url;
  });
  URL.revokeObjectURL(url);

  console.log(`Thermal atlas: ${img.width}x${img.height}${downscale ? " (downscaling 2×)" : ""}`);

  // Draw atlas onto canvas — optionally at half resolution for mobile
  const canvas = document.createElement("canvas");
  if (downscale) {
    canvas.width = Math.floor(img.width / 2);
    canvas.height = Math.floor(img.height / 2);
  } else {
    canvas.width = img.width;
    canvas.height = img.height;
  }
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Apply land mask to each tile (ocean → white)
  if (_landMask) {
    const fw = downscale ? Math.floor(ATLAS_FRAME_W / 2) : ATLAS_FRAME_W;
    const fh = downscale ? Math.floor(ATLAS_FRAME_H / 2) : ATLAS_FRAME_H;
    applyLandMaskToAtlasCanvas(ctx, numDays, fw, fh, ATLAS_COLS);
  }

  return atlasFrom(new THREE.CanvasTexture(canvas), THREE, canvas.height, downscale);
}

function atlasFrom(texture, THREE, height, downscale) {
  texture.needsUpdate = true;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;

  // UV math uses ratios — works regardless of canvas resolution
  const frameH = downscale ? Math.floor(ATLAS_FRAME_H / 2) : ATLAS_FRAME_H;
  const imgRows = height / frameH;
  texture.repeat.set(1 / ATLAS_COLS, 1 / imgRows);
  texture.offset.set(0, 1 - 1 / imgRows);

  atlasRows = imgRows;

  return texture;
}

// ── Atlas Day Selection ──

export function setAtlasDay(day) {
  if (!atlasTexture || atlasNumDays === 0) return;
  const d = Math.max(0, Math.min(day, atlasNumDays - 1));
  const col = d % ATLAS_COLS;
  const row = Math.floor(d / ATLAS_COLS);
  if (strips) atlasTexture = strips[row];
  atlasTexture.offset.set(col / ATLAS_COLS, strips ? 0 : 1 - (row + 1) / atlasRows);
}

export function getAtlasTexture() {
  return atlasTexture;
}

export function isAtlasReady() {
  return atlasTexture !== null;
}

// ── Static Pre-rendered Atlas ──

function staticAtlasUrl(opts) {
  const stops = opts.customStops ? JSON.stringify(opts.customStops) : opts.colorway;
  return `./data/thermal-atlas-${stops}-${opts.blurRadius}.jpg?v=${encodeURIComponent(activeGridVersion)}`;
}

async function loadStaticAtlas(url) {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    return await resp.arrayBuffer();
  } catch { return null; }
}

// ── Start Atlas Build ──

export function startAtlasBuild(numDays, opts, THREE, onReady) {
  stopAtlas();
  redraw = () => startAtlasBuild(numDays, opts, THREE, onReady);

  const key = atlasKey(opts);
  const downscale = !!opts.downscale;
  atlasNumDays = numDays;
  atlasRows = Math.ceil(numDays / ATLAS_COLS);

  (async () => {
    // Tier 1: Try static pre-rendered atlas file
    const staticBuf = await loadStaticAtlas(staticAtlasUrl(opts));
    if (staticBuf) {
      console.log(`Thermal atlas from static file (${(staticBuf.byteLength / 1024 / 1024).toFixed(1)} MB)`);
      atlasTexture = await createAtlasTexture(staticBuf, numDays, THREE, downscale);
      saveAtlasCache(key, staticBuf, numDays); // warm IDB for offline
      if (onReady) onReady(atlasTexture);
      return;
    }

    // Tier 2: Try IDB cache
    const cached = await loadAtlasCache(key);
    if (cached) {
      console.log(`Thermal atlas from cache (${(cached.byteLength / 1024 / 1024).toFixed(1)} MB)`);
      atlasTexture = await createAtlasTexture(cached, numDays, THREE, downscale);
      if (onReady) onReady(atlasTexture);
      return;
    }

    // Tier 3: No cache — render in worker
    const allTemps = (await loadSeasonalGrid()).slice();
    worker = new Worker("./thermal-worker.js?v=2027.93");

    worker.onmessage = async (e) => {
      const msg = e.data;

      if (msg.type === "atlas") {
        const buf = msg.buffer;
        console.log(`Thermal atlas rendered (${(buf.byteLength / 1024 / 1024).toFixed(1)} MB)`);

        saveAtlasCache(key, buf, numDays);

        atlasTexture = await createAtlasTexture(buf, numDays, THREE, downscale);
        if (onReady) onReady(atlasTexture);

        if (worker) { worker.terminate(); worker = null; }
      }
    };

    worker.postMessage(
      {
        type: "start",
        temps: allTemps,
        numDays,
        opts: { colorway: opts.colorway, blurRadius: opts.blurRadius, customStops: opts.customStops },
      },
      [allTemps.buffer],
    );
  })();
}

export function stopAtlas() {
  if (worker) {
    worker.postMessage({ type: "cancel" });
    worker.terminate();
    worker = null;
  }
  if (strips) strips.forEach(texture => texture.dispose());
  else atlasTexture?.dispose();
  strips = atlasTexture = null;
  atlasNumDays = 0;
  atlasRows = 0;
}

// ── Forecast Day Texture ──
// Same frame size, colours and ocean mask as one atlas frame, so the globe looks
// the same on either side of the last forecast day.

export function createForecastTexture(temps, opts, THREE) {
  const pixels = renderPixelData(temps, opts, ATLAS_FRAME_W, ATLAS_FRAME_H);
  applyLandMaskToPixels(pixels, ATLAS_FRAME_W, ATLAS_FRAME_H);
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_FRAME_W;
  canvas.height = ATLAS_FRAME_H;
  canvas.getContext("2d").putImageData(new ImageData(pixels, ATLAS_FRAME_W, ATLAS_FRAME_H), 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  return texture;
}
