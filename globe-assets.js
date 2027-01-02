import { unpackTerrain } from "./terrain-pack.js?v=2027.25";
import { canPreload, linkedPlace } from "./city-preload.js?v=2028.78";
import { fetchEvents } from "./events.js?v=2027.84";
import { unpackOutlines } from "./outline-format.js?v=2027.25";

// A small independent module so the map can download while Three and the UI load.
// The globe imports this same module. Only the matching device profile is requested.
const ASSETS = {
  heightMapsUltra: [
    "./assets/etopo1_height_16384.png",
    "./assets/etopo1_height_8192.png",
    "./assets/etopo1_height_4096.png",
    "./assets/earth_topography_4k.jpg",
  ],
  heightMapsHigh: [
    "./assets/etopo1_height_8192.png",
    "./assets/etopo1_height_4096.png",
    "./assets/earth_topography_4k.jpg",
  ],
  heightMapsCompatible: [
    "./assets/etopo1_height_4096.png",
    "./assets/earth_topography_4k.jpg",
  ],
  countriesHigh: [
    "./data/ne_10m_slim_admin_0_countries.geojson",
    "./data/ne_110m_admin_0_countries.geojson"
  ],
  countriesCompatible: [
    "./data/ne_10m_slim_admin_0_countries.geojson",
    "./data/ne_110m_admin_0_countries.geojson"
  ],
  statesHigh: [
    "./data/ne_10m_slim_admin_1_states_provinces_lines.geojson"
  ],
  statesCompatible: [
    "./data/ne_10m_slim_admin_1_states_provinces_lines.geojson"
  ],
  riversHigh: [
    "./data/ne_10m_slim_rivers_lake_centerlines.geojson",
    "./data/ne_50m_rivers_lake_centerlines.geojson",
    "./data/ne_110m_rivers_lake_centerlines.geojson"
  ],
  riversCompatible: [
    "./data/ne_50m_rivers_lake_centerlines.geojson",
    "./data/ne_110m_rivers_lake_centerlines.geojson"
  ],
  lakesHigh: [
    "./data/ne_10m_slim_lakes.geojson",
    "./data/ne_50m_lakes.geojson",
    "./data/ne_110m_lakes.geojson"
  ],
  lakesCompatible: [
    "./data/ne_50m_lakes.geojson",
    "./data/ne_110m_lakes.geojson"
  ],
  // ── Good phone: 10m countries (quality), 50m hydro (lighter) ──
  countriesGoodPhone: [
    "./data/ne_10m_slim_admin_0_countries.geojson",
    "./data/ne_110m_admin_0_countries.geojson"
  ],
  riversGoodPhone: [
    "./data/ne_50m_rivers_lake_centerlines.geojson",
    "./data/ne_110m_rivers_lake_centerlines.geojson"
  ],
  lakesGoodPhone: [
    "./data/ne_50m_lakes.geojson",
    "./data/ne_110m_lakes.geojson"
  ],
  // ── Budget phone: 110m everything ──
  countriesBudget: [
    "./data/ne_110m_admin_0_countries.geojson"
  ],
  riversBudget: [
    "./data/ne_110m_rivers_lake_centerlines.geojson"
  ],
  lakesBudget: [
    "./data/ne_110m_lakes.geojson"
  ],
  regionalDetailOverlays: [
    "./assets/regional_detail_overlays.json"
  ]
};

function detectBrowserProfile() {
  if (typeof navigator === "undefined") {
    return { isSafari: false, isIOS: false, isMobile: false };
  }

  const ua = navigator.userAgent || "";
  const vendor = navigator.vendor || "";
  const isSafari =
    /Safari/i.test(ua) &&
    /Apple Computer/i.test(vendor) &&
    !/Chrome|Chromium|CriOS|Edg|OPR|FxiOS|Firefox|Android/i.test(ua);
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && Number(navigator.maxTouchPoints || 0) > 1);
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);

  return { isSafari, isIOS, isMobile };
}

function selectRenderProfile({ browser, memoryHint }) {
  const hasDeviceMemory = Number.isFinite(memoryHint);
  // iOS Safari doesn't expose navigator.deviceMemory — assume decent phone (6 GB).
  // Android reports actual memory. Desktop without API → assume 12 GB.
  const inferredMemory = hasDeviceMemory ? memoryHint : (browser.isMobile ? 6 : 12);
  const budgetPhone = browser.isMobile && inferredMemory <= 3;
  const goodPhone = browser.isMobile && !budgetPhone;

  // All mobile → 4096 textures (prevents GPU memory exhaustion).
  // Desktop follows existing memory-based tiers.
  const lowMemory = inferredMemory <= 4;
  const textureWidth = browser.isMobile ? 4096
    : lowMemory ? 4096
    : 8192; // 16384 took Safari 25 seconds and looked the same

  // GeoJSON sources: good phones get 10m countries + 50m hydro, budget gets 110m
  const countriesSources = budgetPhone ? ASSETS.countriesBudget
    : goodPhone ? ASSETS.countriesGoodPhone
    : ASSETS.countriesHigh;
  const riversSources = budgetPhone ? ASSETS.riversBudget
    : goodPhone ? ASSETS.riversGoodPhone
    : (textureWidth >= 8192 ? ASSETS.riversHigh : ASSETS.riversCompatible);
  const lakesSources = budgetPhone ? ASSETS.lakesBudget
    : goodPhone ? ASSETS.lakesGoodPhone
    : (textureWidth >= 8192 ? ASSETS.lakesHigh : ASSETS.lakesCompatible);

  return {
    textureWidth,
    isMobile: browser.isMobile,
    budgetPhone,
    maxPixelRatio: budgetPhone ? 1.5 : browser.isMobile ? 2.0 : (textureWidth >= 16384 ? 2.1 : 2.35),
    countriesSources,
    statesSources: ASSETS.statesHigh,
    deferStates: browser.isMobile,         // all phones defer states
    riversSources,
    lakesSources,
    borderCountryStepDeg: textureWidth >= 16384 ? 0.34 : textureWidth >= 8192 ? 0.55 : 1.05,
    borderStateStepDeg: textureWidth >= 16384 ? 0.46 : textureWidth >= 8192 ? 0.72 : 1.3,
    hydroRiverStepDeg: textureWidth >= 16384 ? 0.44 : textureWidth >= 8192 ? 0.66 : 1.2,
    hydroLakeStepDeg: textureWidth >= 16384 ? 0.5 : textureWidth >= 8192 ? 0.74 : 1.3,
    geoTimeoutMs: 60000,
    stateTimeoutMs: 90000,
    downscaleAtlas: browser.isMobile,      // all phones downscale atlas
    skipRegionalOverlays: browser.isMobile // invisible at phone zoom
  };
}

export function resolveHeightMapSources(textureWidth) {
  if (textureWidth >= 16384) {
    return ASSETS.heightMapsUltra;
  }
  if (textureWidth >= 8192) {
    return ASSETS.heightMapsHigh;
  }
  return ASSETS.heightMapsCompatible;
}

async function fetchJsonOrNull(url, { timeoutMs = 12000 } = {}, decode = response => response.json()) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = setTimeout(() => {
    if (controller) {
      controller.abort();
    }
  }, timeoutMs);

  try {
    const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }
    return await decode(response);
  } catch (error) {
    console.warn(`Unable to load ${url}`, error);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchJsonWithFallback(urls, { timeoutMs = 12000 } = {}) {
  if (!Array.isArray(urls) || !urls.length) {
    return null;
  }

  for (let i = 0; i < urls.length; i += 1) {
    // Older browsers and interrupted or partial deployments can still use
    // the full GeoJSON at the same resolution before trying another source.
    if (typeof DecompressionStream === "function" && /ne_(10m_slim|50m)_.*\.geojson$/.test(urls[i])) {
      const path = urls[i].replace(/\.geojson$/, ".v1.bin");
      const packed = await fetchJsonOrNull(path, { timeoutMs }, unpackOutlines);
      if (packed) return packed;
    }
    const data = await fetchJsonOrNull(urls[i], { timeoutMs });
    if (data) {
      return data;
    }
  }
  return null;
}

export const browser = detectBrowserProfile();
export const profile = selectRenderProfile({ browser, memoryHint: Number(navigator.deviceMemory || NaN) });

// On 8K desktops the calendar can transfer while the CPU displaces the
// sphere. Start it before decoding the samples, also on fallback or error.
function startEvents() {
  fetchEvents().catch(() => {});
}

async function fetchTerrain(width) {
  if (typeof DecompressionStream !== "function") return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const res = await fetch(`./data/terrain-${width}.v1.bin`, { signal: controller.signal, priority: "high" });
    return await unpackTerrain(res, width, startEvents);
  } catch (error) {
    console.warn("Using original terrain grids", error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
export const terrain = fetchTerrain(profile.textureWidth).finally(startEvents);
// The same forecast promise is consumed by the globe. Don't wait for the
// entire UI module tree to arrive before starting its network request.
if (!linkedPlace) import("./weather.js?v=2027.84").then(m => m.loadForecast()).catch(() => {});

if (linkedPlace && canPreload(navigator) && !document.hidden) {
  const hash = location.hash;
  import("./local-city.js?v=2028.78").then(city => {
    if (location.hash === hash && !document.hidden && !city.isLocalCityOpen()) {
      return city.prepareCity(linkedPlace, true);
    }
  }).catch(() => {});
}
if (profile.textureWidth < 8192 || location.hash) startEvents();
const lines = (sources, timeoutMs = profile.geoTimeoutMs) => fetchJsonWithFallback(sources, { timeoutMs });
export const outlines = Promise.all([
  lines(profile.countriesSources), lines(profile.riversSources), lines(profile.lakesSources),
  profile.deferStates ? null : lines(profile.statesSources, profile.stateTimeoutMs),
]);
export const regions = profile.skipRegionalOverlays ? Promise.resolve([]) :
  lines(ASSETS.regionalDetailOverlays, 26000).then(meta => Array.isArray(meta?.regions) ? meta.regions : []);
