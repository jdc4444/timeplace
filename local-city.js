// Small World 2027 · The 3D city behind a page (SW-03)
// - Global keyless Open 3D Buildings (c444b24b184c4523a5dc96248bfea4e1) layered atop
//   Esri 3D Terrain & Trees WebScene (fa4dd90d0bfd470fb0dc9e32eab0bfef)
// - Instant target framing (zero Paris flash), retryable SDK loader, per-place 24h solar reset,
//   reliable Escape key, visible Esri + OpenStreetMap attribution, responsive phone layout
// - The building of the page has an outline, any other exact place one light. A building or sight that is pressed opens its own page.
// - In full screen the page's own column lies over the map: there is no second card and no scene controls.

import { matchedBuilding, insideFootprint } from "./city-flight.js?v=2027.25";
import { isLandscape, landscapeView, skylineBearing, courtyardView, landmarkFor, framing, viewFor, savedView, contextZoomOut, outlookFor, regionalFraming as regionalPose, interpolateOrbit } from "./landmark-camera.js?v=2028.57";
import { isoDay, today } from "./calendar.js?v=2027.25";
import { dayAir, readAir, stain, thickness } from "./air.js?v=2028.62";
import { fetchFromLookups } from "./lookups.js?v=2027.70";
import { dress } from "./city-look.js?v=2028.38";
import { PICTURE_CREDITS } from "./city-real.js?v=2028.38";
import { landmarkView, makersAt } from "./landmark-models.js?v=2028.62";
import { cancelStagedCity, cityBackdrop, detailedAt, openDetailed, prepareDetailed, stageDetailed, sunAt } from "./open-cities.js?v=2028.64";
import { loadSeasonalDates, loadSeasonalTemps, loadWeatherManifest } from "./thermal-layer.js?v=2027.93";
import { forecastIndex, forecastTemps, loadForecast, seasonalIndex, tempAt, weatherVintage } from "./weather.js?v=2027.84";

const ARCGIS_CSS_URL = "https://js.arcgis.com/4.34/esri/themes/light/main.css";
const ARCGIS_BASE = "https://js.arcgis.com/4.34/@arcgis/core";
const OSM_3D_WEBSCENE_ID = "fa4dd90d0bfd470fb0dc9e32eab0bfef";
const OPEN_3D_BUILDINGS_ID = "c444b24b184c4523a5dc96248bfea4e1";

let sdkPromise = null;
let arcModules = null;
let view = null;
let scenePromise = null, regionalScene = null;
let buildingsLayer = null;
let regionalBuildings = []; // both building layers, so either can wear the look
let footprintLayer = null;
let pinsLayer = null;

// DOM references
let overlayEl = null;
let sceneContainerEl = null;
let detailSceneEl = null;
let pendingDetail = null;
let detailed = null; // OpenCities map while active (see open-cities.js)
let loadingEl = null;
let exitEl = null, largerEl = null;
// State
let currentSelection = null;
let currentDateIso = "2027-01-01";
let currentLocalHour = 14.5;
let autoTerrainSatelliteActive = false;
let currentAir = null; // what is in the air there, see air.js
let onBackCallback = null;
let onOpenPlaceCallback = null;
let requestToken = 0;

// Cached datasets
let landmarksPromise = null;
let landmarksList = [];
let staticWeatherMetaPromise = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function isTypingInTextField(target) {
  if (!target) return false;
  if (target.tagName === "TEXTAREA" || target.isContentEditable) return true;
  if (target.tagName === "INPUT") {
    const t = (target.type || "text").toLowerCase();
    return !["range", "checkbox", "radio", "button", "submit", "reset"].includes(t);
  }
  return false;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function ensureStylesheets(withArc = false) {
  if (withArc && !document.querySelector(`link[href="${ARCGIS_CSS_URL}"]`)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = ARCGIS_CSS_URL;
    document.head.append(link);
  }
  if (!document.querySelector('link[data-sw-local-city="1"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "./local-city.css?v=2028.51";
    link.dataset.swLocalCity = "1";
    document.head.append(link);
  }
}

async function loadArcGisModules() {
  if (arcModules) return arcModules;
  if (!sdkPromise) {
    ensureStylesheets(true);
    sdkPromise = Promise.all([
      import(`${ARCGIS_BASE}/WebScene.js`),
      import(`${ARCGIS_BASE}/views/SceneView.js`),
      import(`${ARCGIS_BASE}/layers/SceneLayer.js`),
      import(`${ARCGIS_BASE}/layers/GraphicsLayer.js`),
      import(`${ARCGIS_BASE}/Graphic.js`),
      import(`${ARCGIS_BASE}/geometry/Polygon.js`),
      import(`${ARCGIS_BASE}/geometry/Polyline.js`),
      import(`${ARCGIS_BASE}/geometry/Point.js`),
      import(`${ARCGIS_BASE}/layers/VectorTileLayer.js`),
      import(`${ARCGIS_BASE}/Basemap.js`),
    ])
      .then(([WebScene, SceneView, SceneLayer, GraphicsLayer, Graphic, Polygon, Polyline, Point, VectorTileLayer, Basemap]) => {
        arcModules = {
          WebScene: WebScene.default,
          SceneView: SceneView.default,
          SceneLayer: SceneLayer.default,
          GraphicsLayer: GraphicsLayer.default,
          Graphic: Graphic.default,
          Polygon: Polygon.default,
          Polyline: Polyline.default,
          Point: Point.default,
          VectorTileLayer: VectorTileLayer.default,
          Basemap: Basemap.default,
        };
        return arcModules;
      })
      .catch((err) => {
        // Reset sdkPromise so a transient network glitch can be retried cleanly without reloading the page
        sdkPromise = null;
        throw err;
      });
  }
  return sdkPromise;
}

function parseHourString(hhmm) {
  if (!hhmm || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(":").map(Number);
  return h + m / 60;
}

/**
 * Converts a 2027 civil date (YYYY-MM-DD) + local decimal hour into an exact UTC Date
 * using the location's IANA timezone if provided, else solar longitude (lng / 15h).
 */
export function computeSolarUtcDate(isoDate, localHour, { zone, lng = 0 } = {}) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || "2027-01-01");
  const y = match ? Number(match[1]) : 2027;
  const m = match ? Number(match[2]) : 1;
  const d = match ? Number(match[3]) : 1;
  const hr = Math.floor(localHour);
  const min = Math.round((localHour - hr) * 60);

  if (zone) {
    try {
      const approxUtc = new Date(Date.UTC(y, m - 1, d, hr, min, 0));
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).formatToParts(approxUtc);
      const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
      const zonedAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), 0);
      const offsetMs = zonedAsUtc - approxUtc.getTime();
      return new Date(approxUtc.getTime() - offsetMs);
    } catch {
      // Fall back to solar longitude offset
    }
  }

  const solarOffsetHours = (Number(lng) || 0) / 15;
  const utcMillis = Date.UTC(y, m - 1, d, 0, 0, 0) + (localHour - solarOffsetHours) * 3600000;
  return new Date(utcMillis);
}

const regionalFraming = (pose) => regionalPose(pose, sceneContainerEl?.clientHeight || undefined, sceneContainerEl?.clientWidth || undefined);
const frameSize = () => ({ width: overlayEl?.clientWidth || innerWidth, height: overlayEl?.clientHeight || innerHeight });

// A viewpoint for every listed venue, measured among the real buildings round it
let placeViews = null;
function ensurePlaceViews() {
  return placeViews ??= fetch("./data/place-views.json", { signal: AbortSignal.timeout(2500) })
    .then((r) => (r.ok ? r.json() : [])).catch(() => { placeViews = null; return []; });
}
const exactSpot = (at) => at.coordPrecision ? !["city", "district"].includes(at.coordPrecision) : Boolean(at.building || at.venue || at.name);

// The best spot to look at each city from, for places without an exact address
let cityViews = null;
function ensureCityViews() {
  return cityViews ??= fetch("./data/city-views.json", { signal: AbortSignal.timeout(2500) })
    .then((r) => (r.ok ? r.json() : [])).catch(() => { cityViews = null; return []; });
}
// A detailed city ends somewhere: its view must lie well inside
function outlookIn(at, views, place) {
  const spot = outlookFor(at, views);
  return spot && (!place || Math.hypot(spot.lat - place.lat, (spot.lng - place.lng) * Math.cos(at.lat * Math.PI / 180)) * 111320 < place.reach * .7) ? spot : null;
}

/**
 * 3-tier height-adaptive camera framing.
 */
export function computeAdaptiveCamera(lat, lng, buildingHeightMeters, coordPrecision = "building") {
  return regionalFraming(framing({ lat, lng, height: buildingHeightMeters, coordPrecision }));
}

// ── Landmarks Tour (167 global landmarks) & Events Cache ──
async function ensureLandmarks() {
  if (landmarksList.length) return landmarksList;
  if (!landmarksPromise) {
    landmarksPromise = fetch("./data/top-landmarks.json", { signal: AbortSignal.timeout(2500) })
      .then((r) => (r.ok ? r.json() : []))
      .then((arr) => {
        landmarksList = Array.isArray(arr) ? arr : [];
        return landmarksList;
      })
      .catch(() => {
        landmarksPromise = null;
        return [];
      });
  }
  return landmarksPromise;
}

// ── Static Shipped Grid Weather Fallback ──
async function lookupStaticGridWeather(lat, lng, isoDate) {
  try {
    if (!staticWeatherMetaPromise) {
      staticWeatherMetaPromise = Promise.all([
        loadWeatherManifest(),
        loadForecast(),
        loadSeasonalDates().then((dates) => seasonalIndex(dates)).catch(() => null),
      ]);
    }
    const [manifest, forecast, toIndex] = await staticWeatherMetaPromise;
    let tC = null;
    const fIdx = forecastIndex(forecast, isoDate);
    if (fIdx >= 0) {
      tC = tempAt(forecastTemps(forecast, fIdx), lat, lng);
    } else if (toIndex) {
      const sIdx = toIndex(isoDate);
      if (Number.isInteger(sIdx) && sIdx >= 0) {
        const temps = await loadSeasonalTemps(sIdx);
        tC = tempAt(temps, lat, lng);
      }
    }
    if (!Number.isFinite(tC)) return null;
    const vintage = weatherVintage(isoDate, manifest, forecast);
    return {
      date: isoDate,
      tier: vintage.tier,
      sourceLabel: vintage.label,
      tempMaxC: Math.round(tC * 10) / 10,
      tempMinC: null,
      atmosphere: "sunny",
    };
  } catch {
    return null;
  }
}

function classifyOpenMeteoAtmosphere({ code, snowSum, precipSum, cloudMean }) {
  if ([71, 73, 75, 77, 85, 86].includes(code) || (Number.isFinite(snowSum) && snowSum >= 0.5)) return "snowy";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code) || (Number.isFinite(precipSum) && precipSum >= 2.0)) {
    return "rainy";
  }
  if ([3, 45, 48].includes(code) || (Number.isFinite(cloudMean) && cloudMean >= 68)) return "cloudy";
  return "sunny";
}

async function fetchPointWeatherWithFallback(lat, lng, isoDate) {
  try {
    const resp = await fetchFromLookups(`/api/weather/point?lat=${lat}&lng=${lng}&date=${encodeURIComponent(isoDate)}`, {
      timeoutMs: 4000,
    });
    if (resp.ok) {
      const info = await resp.json();
      if (info && Number.isFinite(info.tempMaxC) && info.tier !== "unavailable") {
        return info;
      }
    }
  } catch {
    // PC offline or asleep — try public Open-Meteo IFS for near-term 15-day dates, else static 2027 grid
  }

  const targetMs = Date.parse(`${isoDate}T12:00:00Z`);
  const daysAhead = (targetMs - Date.now()) / 86400000;
  if (Number.isFinite(daysAhead) && daysAhead >= -1 && daysAhead <= 15) {
    try {
      const q = new URLSearchParams({
        latitude: Number(lat).toFixed(3),
        longitude: Number(lng).toFixed(3),
        start_date: isoDate,
        end_date: isoDate,
        daily: "temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,cloud_cover_mean,weather_code",
        models: "ecmwf_ifs025",
        timezone: "GMT",
      });
      const resp = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal: AbortSignal.timeout(4500) });
      if (resp.ok) {
        const d = (await resp.json())?.daily;
        const tMax = d?.temperature_2m_max?.[0];
        const tMin = d?.temperature_2m_min?.[0];
        if (Number.isFinite(tMax)) {
          return {
            tier: "forecast",
            sourceLabel: "15-day forecast (ECMWF IFS 0.25°)",
            tempMaxC: Math.round(tMax * 10) / 10,
            tempMinC: Number.isFinite(tMin) ? Math.round(tMin * 10) / 10 : null,
            atmosphere: classifyOpenMeteoAtmosphere({
              code: d?.weather_code?.[0],
              snowSum: d?.snowfall_sum?.[0],
              precipSum: d?.precipitation_sum?.[0],
              cloudMean: d?.cloud_cover_mean?.[0],
            }),
          };
        }
      }
    } catch {
      // Fall through to offline static 2027 thermal grid
    }
  }

  return lookupStaticGridWeather(lat, lng, isoDate);
}

// What it is like there at this moment, or that day's forecast when nobody can say
// It is asked as soon as a place is chosen, so that its city opens in its own weather. Whoever asks again gets the same answer.
let asked = null;
function weatherFor(lat, lng, day) {
  const key = [lat, lng, day, currentLocalHour, currentSelection?.time].join();
  if (asked?.key !== key || performance.now() - asked.since > 60000) asked = { key, since: performance.now(), answer: askWeather(lat, lng, day) };
  return asked.answer;
}
async function askWeather(lat, lng, day) {
  if (isNow()) { const now = await readAir(lat, lng).catch(() => null); if (now) return now; }
  // A day gone by is shown as it was, and an event at its own hour. Any other day falls out as our own forecast or
  // its usual weather says, in the mist, smoke and lying snow expected at that hour.
  const hour = computeSolarUtcDate(day, currentLocalHour, currentSelection ?? { lng }), ahead = (hour - Date.now()) / 864e5;
  const exact = ahead < 0 || parseHourString(currentSelection?.time) !== null;
  const there = ahead > -90 && ahead < 14 ? readAir(lat, lng, hour).catch(() => null) : null;
  if (exact) { const seen = await there; if (seen) return seen; }
  const [info, extra] = await Promise.all([fetchPointWeatherWithFallback(lat, lng, day), there]);
  return info ? dayAir(info, extra) : extra;
}

// Today is shown as it is right now. Another day is shown by daylight, and an event at its own hour.
const isNow = () => currentDateIso === isoDay(today()) && parseHourString(currentSelection?.time) === null;

function pickInitialLocalHour(isoDate, { lat, lng, zone }) {
  const defaultDate = computeSolarUtcDate(isoDate, 14.5, { zone, lng });
  if (sunAt(defaultDate, { lat, lng }).height >= 10) return 14.5;
  let bestHr = 12.5;
  let bestElev = -90;
  for (let hr = 10.5; hr <= 14.5; hr += 0.25) {
    const elev = sunAt(computeSolarUtcDate(isoDate, hr, { zone, lng }), { lat, lng }).height;
    if (elev > bestElev) {
      bestElev = elev;
      bestHr = hr;
    }
  }
  return bestHr;
}

function applyEnvironment() {
  if (!view && !detailed) return;
  const now = isNow();
  const solarDate = now ? new Date() : computeSolarUtcDate(currentDateIso, currentLocalHour, {
    zone: currentSelection?.zone,
    lng: currentSelection?.lng,
  });

  const arriving = Boolean(overlayEl?.classList.contains("is-arriving"));
  const air = arriving && !detailed ? null : currentAir;

  const sunElev = currentSelection ? sunAt(solarDate, currentSelection).height : 25;
  const needsWinterLightFloor = !now && !currentSelection?.time && sunElev < 8;
  const night = !needsWinterLightFloor && sunElev < 0;
  const host = browserView?.host;
  if (host) {
    if (currentSelection?.time) host.setAttribute("aria-description",
      `${currentDateIso}, ${currentSelection.time} local time, ${sunElev < -4 ? "night" : sunElev < 4 ? "twilight" : "daylight"}`);
    else host.removeAttribute("aria-description");
  }

  if (detailed) {
    const effectiveDate = needsWinterLightFloor
      ? computeSolarUtcDate("2027-03-20", 13.5, { zone: currentSelection?.zone, lng: currentSelection?.lng })
      : solarDate;
    detailed.environment(effectiveDate, currentSelection, air);
    overlayEl.classList.toggle("on-dark", night);
    stir();
    return night;
  }

  const look = autoTerrainSatelliteActive ? "satellite" : night ? "night" : "white";
  sceneContainerEl.classList.toggle("is-night", night && look === "satellite");
  overlayEl.classList.toggle("on-dark", night || look === "satellite"); // the credit is white on these
  inkPlace();
  dress(view, look, regionalBuildings, arcModules, (air ?? dayAir()).lying).then(inkCorners).catch(() => {});
  inkCorners();

  // A dark sky too. The daytime haze would turn the whole night pale.
  view.environment.atmosphereEnabled = !night;
  view.environment.starsEnabled = false;
  view.environment.background = { type: "color", color: night ? "#0f131c" : "#eef1f5" };
  // After dark the real sun would leave only murky grey, so an even light falls on a map in night colors
  const dark = needsWinterLightFloor || night;
  view.environment.lighting = dark
    ? { type: "virtual", directShadowsEnabled: false }
    : {
        type: "sun",
        date: solarDate,
        directShadowsEnabled: !arriving && !dark,
        ambientOcclusionEnabled: true,
        cameraTrackingEnabled: false,
      };

  const sky = air ?? dayAir(), cover = 1 - (1 - sky.low) * (1 - sky.mid) * (1 - sky.high * .4), cloudCover = dark ? cover * .3 : cover * .85;
  const { all } = thickness(sky), { much, color } = stain(sky), falls = Math.min(1, .2 + .24 * Math.log1p(sky.rain || sky.snow));
  const snowCover = sky.lying > .02 && !view.swReal?.on ? "enabled" : "disabled"; // the colored city lays its own snow
  // Smoke and dust color the picture itself. This map has no air of its own to put them in.
  sceneContainerEl.style.setProperty("--smoke", (much * (color[2] < .8 ? .5 : .3)).toFixed(3));
  sceneContainerEl.classList.toggle("is-smoky", much > .08);
  // After dark it has no fog either: far streets then sink into what the city lights up
  sceneContainerEl.classList.toggle("is-hazy-night", night && all > 3e-4);
  sceneContainerEl.style.setProperty("--haze", Math.min(.62, all * 700).toFixed(3));
  sceneContainerEl.style.setProperty("--haze-color", much > .2 ? "#6b6152" : "#565c69");
  try {
    view.environment.weather = sky.rain ? { type: "rainy", cloudCover, precipitation: falls }
      : sky.snow ? { type: "snowy", cloudCover, precipitation: falls, snowCover: view.swReal?.on ? "disabled" : "enabled" }
      : all > 4.5e-4 ? { type: "foggy", fogStrength: Math.min(.24, all * 120) }
      : cover > .6 ? { type: "cloudy", cloudCover, snowCover } : { type: "sunny", cloudCover, snowCover };
  } catch {
    try {
      view.environment.weather = { type: "sunny", cloudCover: 0.1 };
    } catch {}
  }
}

// ── The stage: the two renderers, a word while they load, and the way out of full screen ──
function buildDom() {
  if (overlayEl) return;
  ensureStylesheets();
  overlayEl = el("div", "sw-city-overlay");
  overlayEl.id = "local-city-stage";
  overlayEl.hidden = true;
  sceneContainerEl = el("div", "sw-city-scene");
  detailSceneEl = el("div", "sw-city-scene");
  detailSceneEl.hidden = true;
  loadingEl = el("div", "sw-city-loading");
  exitEl = el("button", "sw-city-exit");
  exitEl.type = "button";
  exitEl.title = "Leave full screen";
  exitEl.setAttribute("aria-label", "Leave full screen");
  exitEl.addEventListener("click", returnFromCity);
  // In Places the map isn't inside the page's article, so its full-screen icon is on the map itself.
  largerEl = el("button", "sw-city-larger");
  largerEl.type = "button";
  largerEl.title = "Full screen";
  largerEl.setAttribute("aria-label", largerEl.title);
  largerEl.addEventListener("click", () => browserView?.host.querySelector(".fi-street")?.click());
  overlayEl.append(sceneContainerEl, detailSceneEl, loadingEl, exitEl, largerEl);
  for (const [type, here] of [["pointerenter", true], ["pointerdown", true], ["focusin", true], ["pointerleave", false], ["focusout", false]]) {
    overlayEl.addEventListener(type, () => { visited = here; stir(); }, { passive: true });
  }
  document.body.append(overlayEl);
  // Before the page hears it: the first Escape only leaves full screen
  document.addEventListener("keydown", (e) => {
    if (e.target.closest?.(".sw-credit-links")) return;
    if (e.key !== "Escape" || !isFullCityOpen() || isTypingInTextField(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    returnFromCity();
  }, true);
  ensureLandmarks();
}

// ── SceneView Initialization (Open 3D Buildings + 0-Paris-flash initial camera) ──
let preparation = 0;
export async function prepareCity(at, selected = false) {
  ensureStylesheets();
  const turn = ++preparation;
  ensureLandmarks().catch(() => {});
  // A location guess may warm static data, never a second WebGL context.
  // On a selected place, prepare the actual renderer and its street tiles.
  if (selected && (navigator.deviceMemory ?? 8) > 4 && !/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    const place = await detailedAt(at);
    if (turn !== preparation || isLocalCityOpen() || document.hidden) return;
    if (place) {
      const target = { ...at, coordPrecision: at.name ? "site" : "city" };
      target.landmark = landmarkFor(target, await ensureLandmarks());
      target.outlook = outlookIn(target, await ensureCityViews(), place);
      target.frame = { ...frameSize(), detailed: true };
      target.low = place.low ?? 0;
      target.view = exactSpot(target) ? viewFor(target, await ensurePlaceViews(), place) : null;
      target.mark = await landmarkView(target.landmark?.name, place);
      if (turn !== preparation || isLocalCityOpen() || document.hidden) return;
      const saved = savedView(target);
      if (!saved && isLandscape(target)) target.landscape = landscapeView(target, await cityBackdrop(place.id), place.reach);
      if (turn !== preparation || isLocalCityOpen() || document.hidden) return;
      stageDetailed(place, saved?.orbit ?? framing(target));
      return;
    }
  } else if (await prepareDetailed(at)) return;
  if (at.hint || turn !== preparation || isLocalCityOpen()) return;
  cancelStagedCity();
  const { WebScene } = await loadArcGisModules();
  if (selected && turn === preparation && !scenePromise && !document.hidden && !regionalScene) {
    // Fetch the regional map definition once, without creating a second
    // graphics context or starting a hidden SceneView.
    const scene = regionalScene = new WebScene({ portalItem: { id: OSM_3D_WEBSCENE_ID } });
    scene.load().catch(() => {
      if (regionalScene === scene) { regionalScene = null; scene.destroy(); }
    });
  }
}

// Most of the regional map's first wait is code and its definition, the same
// for every place. Both can be here before a page asks; nothing is drawn.
export async function prepareRegional() {
  const { WebScene } = await loadArcGisModules();
  if (scenePromise || regionalScene) return;
  const scene = regionalScene = new WebScene({ portalItem: { id: OSM_3D_WEBSCENE_ID } });
  try {
    await scene.load();
    if (regionalScene === scene) await scene.loadAll();
  } catch {
    // A layer that fails here is asked for again by the view
    if (regionalScene === scene && !scene.loaded) { regionalScene = null; scene.destroy(); }
  }
}

function overhead(lat, lng, z) {
  return { position: { longitude: lng, latitude: lat, z }, heading: 0, tilt: 0 };
}

// Several quick visits can overlap while the first SDK request is pending.
// Keep one canvas and let the most recent selection own the camera.
function ensureSceneView(lat, lng, flight) {
  return scenePromise ??= createScene(lat, lng, flight).catch(error => {
    scenePromise = null;
    throw error;
  });
}

async function createScene(initialLat, initialLng, flight) {
  const { WebScene, SceneView, SceneLayer, GraphicsLayer } = await loadArcGisModules();

  const scene = regionalScene ?? new WebScene({ portalItem: { id: OSM_3D_WEBSCENE_ID } });
  regionalScene = null;
  // The newer buildings replace these. Without a flight to fill, don't fetch both.
  const older = () => scene.allLayers.find((l) => l.title === "OpenStreetMap 3D Buildings") || null;
  if (!flight && scene.loaded && older()) older().visible = false;

  footprintLayer = new GraphicsLayer({ title: "Building footprints" });
  pinsLayer = new GraphicsLayer({
    title: "The place",
    elevationInfo: { mode: "relative-to-scene" },
  });

  const initialSolarDate = isNow() ? new Date() : computeSolarUtcDate(currentDateIso, currentLocalHour, {
    zone: currentSelection?.zone,
    lng: initialLng,
  });
  const initialElev = sunAt(initialSolarDate, { lat: initialLat, lng: initialLng }).height;
  const initialLighting =
    initialElev < (currentSelection?.time || isNow() ? 0 : 8)
      ? { type: "virtual", directShadowsEnabled: false }
      : {
          type: "sun",
          date: initialSolarDate,
          directShadowsEnabled: false,
          ambientOcclusionEnabled: true,
          cameraTrackingEnabled: false,
        };

  const createdView = new SceneView({
    container: sceneContainerEl,
    map: scene,
    qualityProfile: "high",
    viewingMode: "global",
    // Keep required Esri + OpenStreetMap attribution visible
    ui: { components: ["attribution"] },
    environment: {
      lighting: initialLighting,
      weather: { type: "sunny", cloudCover: 0.1 },
    },
    camera: flight ? overhead(initialLat, initialLng, flight.altitude) : {
      position: { longitude: initialLng, latitude: initialLat, z: 750 },
      heading: 18,
      tilt: 52,
    },
  });

  const here = { color: hereInk(), haloColor: hereInk(), haloOpacity: 1, haloWidth: 1.5, shadowOpacity: 0 };
  createdView.highlights = [{ name: "default", ...here, fillOpacity: 0 }, { name: "colored", ...here, fillOpacity: 0.5 }];
  createdView.popup.autoOpenEnabled = false;

  try {
    await createdView.when();
    await scene.when();
  } catch (err) {
    createdView.destroy();
    throw err;
  }

  view = createdView;
  const legacyOsmBuildings = older();
  if (!flight && legacyOsmBuildings) legacyOsmBuildings.visible = false;

  // Upgrade to Esri's actively updated Open 3D Buildings SceneLayer (c444b24b184c4523a5dc96248bfea4e1),
  // falling back cleanly to legacyOsmBuildings if the portal service cannot be reached.
  try {
    const open3d = new SceneLayer({
      portalItem: { id: OPEN_3D_BUILDINGS_ID },
      outFields: ["*"],
      popupEnabled: false,
    });
    scene.add(open3d);
    // The regional view can already fly while the upgraded building layer loads.
    buildingsLayer = legacyOsmBuildings;
    regionalBuildings = [legacyOsmBuildings, open3d];
    open3d.when().then(() => {
      open3d.visible = true;
      buildingsLayer = open3d;
      if (legacyOsmBuildings) legacyOsmBuildings.visible = false;
    }).catch(() => {
      scene.remove(open3d);
      if (legacyOsmBuildings) Object.assign(legacyOsmBuildings, { popupEnabled: false, visible: true });
    });
  } catch {
    buildingsLayer = legacyOsmBuildings;
    regionalBuildings = [legacyOsmBuildings];
    if (buildingsLayer) {
      buildingsLayer.popupEnabled = false;
      buildingsLayer.visible = true;
    }
  }

  scene.add(footprintLayer);
  scene.add(pinsLayer);

  // An event, a place or a named building that is pressed opens its own page
  const buildingAt = async (event) => (await view.hitTest(event, { include: [buildingsLayer] })).results?.find((r) => r.graphic?.layer === buildingsLayer);
  const isOutlined = (hit) => Boolean(hit && outlined?.ids.includes(hit.graphic.getObjectId()));
  let looking = false;
  view.on("pointer-move", async (event) => {
    if (!outlined || looking || event.native?.pointerType === "touch") return;
    looking = true;
    try { fillBuilding(isOutlined(await buildingAt(event))); } catch { /* the map is still loading there */ }
    looking = false;
  });
  view.on("pointer-leave", (event) => { if (event.native?.pointerType !== "touch") fillBuilding(false); });
  view.on("click", async (event) => {
    if (!buildingsLayer || (!outlined && !pressable())) return;
    const hit = await buildingAt(event);
    if (isOutlined(hit)) {
      if (event.native?.pointerType !== "mouse") fillBuilding(!outlined.fill);
      return;
    }
    if (!pressable()) return;
    if (!hit?.mapPoint) return;
    const token = requestToken, id = hit.graphic.getObjectId?.();
    let attrs = hit.graphic.attributes ?? {};
    if (id != null && (!attrs.name || attrs.height == null || attrs.building_levels == null) && typeof buildingsLayer.queryFeatures === "function") {
      const found = await buildingsLayer.queryFeatures({ objectIds: [id], outFields: ["*"], returnGeometry: false }).catch(() => null);
      attrs = { ...attrs, ...found?.features?.[0]?.attributes };
    }
    if (token !== requestToken || !pressable()) return;
    const feature = buildingFacts(attrs, "Esri", id);
    openPage(feature.name, { lat: hit.mapPoint.latitude, lng: hit.mapPoint.longitude }, feature);
  });

  return view;
}

// The route of a parade or a race
function drawRoute(path) {
  if (!footprintLayer || !arcModules) return;
  footprintLayer.removeAll();
  if (!Array.isArray(path) || path.length < 2) return;
  const { Graphic, Polyline } = arcModules;
  footprintLayer.add(new Graphic({
    geometry: new Polyline({ paths: [path], spatialReference: { wkid: 4326 } }),
    symbol: { type: "simple-line", color: [...hereInk(), 0.9], width: 1.8 },
  }));
}

// One ink says "here", on every map: dark on a light picture, white on a dark one.
// Over the city's own colors the words in the corners are dark or white, whichever the picture there can carry
async function inkCorners() {
  const mine = view, real = mine?.swReal;
  if (real) real.settled = () => { if (mine === view && detailSceneEl?.hidden && (!browserView || browserView.ready)) presentCredit(); inkCorners(); }; // after a detailed city the credit still has to be folded away
  let dark = null;
  if (real?.on && !overlayEl.classList.contains("on-dark")) {
    const all = mine.container.getBoundingClientRect(), box = (...names) => {
      const r = names.map((name) => document.querySelector(name)?.getBoundingClientRect()).find((r) => r?.width && r.height);
      return r && all.width && [(r.left - all.left) / all.width, (r.top - all.top) / all.height, (r.right - all.left) / all.width, (r.bottom - all.top) / all.height];
    };
    dark = await real.darkBehind([box(".sw-city-larger", ".sw-city-exit"), box(".sw-credit-links:not([inert])", ".sw-credit-toggle")]).catch(() => null);
  }
  if (mine !== view || !overlayEl) return;
  overlayEl.classList.toggle("is-dark-top", Boolean(dark?.[0]));
  overlayEl.classList.toggle("is-dark-foot", Boolean(dark?.[1]));
}
const hereInk = () => (overlayEl?.classList.contains("on-dark") ? [255, 255, 255] : [24, 34, 48]);
function inkPlace() {
  for (const h of view?.highlights ?? []) {
    h.color = hereInk();
    h.haloColor = hereInk();
  }
  drawRoute(currentSelection?.path);
  if (pinsLayer?.graphics.length) markPlace(currentSelection);
}

// The building of the page has an outline and keeps its own look. Pointing at it or pressing it colors it.
let outlined = null; // { layerView, ids, outline, fill }
function outline(layerView, ids) {
  clearOutline();
  outlined = { layerView, ids, outline: layerView.highlight(ids, { name: "default" }), fill: null };
  pinsLayer?.removeAll(); // the outline says it, so no light
}
function fillBuilding(on) {
  if (!outlined || Boolean(outlined.fill) === on) return;
  outlined.fill?.remove();
  outlined.fill = on ? outlined.layerView.highlight(outlined.ids, { name: "colored" }) : null;
}
function clearOutline() {
  fillBuilding(false);
  outlined?.outline.remove();
  outlined = null;
}

// ── One light, floating over the page's own place. A whole city and a list of places need none. ──
// The same picture as .sw-dot in styles.css. On the pale map by day white shows only in a faint gray-blue halo.
const lights = {};
const WHITE = [[0, "255,255,255,.92"], [.22, "255,255,255,.92"], [.28, "255,252,244,.4"], [.42, "255,248,232,.2"], [.68, "255,244,222,.07"], [1, "255,242,216,0"]];
const COOL = [[0, "255,255,255,1"], [.21, "255,255,255,1"], [.28, "122,146,178,.4"], [.42, "130,154,186,.18"], [.68, "138,162,194,.05"], [1, "140,164,196,0"]];
function lightPicture(dark) {
  if (lights[dark]) return lights[dark];
  const canvas = document.createElement("canvas"), side = canvas.width = canvas.height = 144, pen = canvas.getContext("2d");
  const glow = pen.createRadialGradient(side / 2, side / 2, 0, side / 2, side / 2, side / 2);
  for (const [at, color] of dark ? WHITE : COOL) glow.addColorStop(at, `rgba(${color})`);
  pen.fillStyle = glow;
  pen.fillRect(0, 0, side, side);
  return lights[dark] = canvas.toDataURL();
}
function markPlace({ lat, lng, coordPrecision, building, venue }) {
  pinsLayer.removeAll();
  if (["city", "district", "region", "country"].includes(coordPrecision || (building || venue ? "building" : "city"))) return;
  const { Graphic, Point } = arcModules;
  pinsLayer.add(new Graphic({
    geometry: new Point({ longitude: lng, latitude: lat, spatialReference: { wkid: 4326 } }),
    symbol: {
      type: "point-3d",
      // Its middle hangs half its height above the place
      symbolLayers: [{ type: "icon", size: "48px", resource: { href: lightPicture(overlayEl.classList.contains("on-dark")) }, anchor: "bottom" }],
    },
  }));
}

// On a shape, or within a street's width of its edge
function standsOn({ lat, lng }, rings) {
  const point = { longitude: lng, latitude: lat };
  if (insideFootprint(point, rings)) return true;
  const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 111320;
  return rings.some((ring) => ring.some(([x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length];
    const ax = (x1 - lng) * kx, ay = (y1 - lat) * ky, dx = (x2 - x1) * kx, dy = (y2 - y1) * ky;
    const s = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(ax + s * dx, ay + s * dy) < 20;
  }));
}

// Spots spread over the ground a building stands on
function spotsInside(rings) {
  const xs = rings.flat().map((p) => p[0]), ys = rings.flat().map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const spots = [], n = 9;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const at = { longitude: x0 + ((i + 0.5) / n) * (x1 - x0), latitude: y0 + ((j + 0.5) / n) * (y1 - y0) };
    if (insideFootprint(at, rings)) spots.push(at);
  }
  return spots;
}

// Finds the page's building among the loaded ones and outlines it. Its parts can be separate models.
async function outlineBuilding(rings, token) {
  const spots = spotsInside(rings), here = () => token === requestToken && isLocalCityOpen() && view;
  let quiet = 0;
  for (let attempt = 0; attempt < 30 && quiet < 3; attempt++) {
    await new Promise((done) => setTimeout(done, 700));
    if (!here() || !buildingsLayer) return 0;
    const layer = buildingsLayer;
    try {
      const layerView = await view.whenLayerView(layer);
      if (!here()) return 0;
      if (!view.stationary) continue;
      const ids = new Set();
      for (const { longitude, latitude } of spots) {
        // Aim at the real ground: the land may lie well above the sea
        const ground = new arcModules.Point({ longitude, latitude, spatialReference: { wkid: 4326 } });
        const z = view.groundView?.elevationSampler?.queryElevation(ground)?.z ?? 0;
        const at = view.toScreen(new arcModules.Point({ longitude, latitude, z: (z || 0) + 1, spatialReference: { wkid: 4326 } }));
        if (!at || at.x < 0 || at.y < 0 || at.x > view.width || at.y > view.height) continue;
        const { results = [] } = await view.hitTest(at, { include: [layer] });
        const hit = results.find((h) => h.graphic?.layer === layer);
        if (hit && insideFootprint(hit.mapPoint, rings)) ids.add(hit.graphic.getObjectId());
      }
      if (!here()) return 0;
      if (ids.size && layer === buildingsLayer) {
        outline(layerView, [...ids]);
        if (!layerView.updating) return ids.size;
      }
      quiet = layerView.updating ? 0 : quiet + 1;
    } catch { /* still loading there */ }
  }
  return outlined?.ids.length ?? 0;
}

async function buildingsStandAt(lat, lng, token, rings) {
  clearOutline();
  if (!view || !buildingsLayer) return 0;
  if (rings?.length) return outlineBuilding(rings, token);

  await view.whenLayerView(buildingsLayer);
  const offsets = [
    [0, 0], [-14, 0], [14, 0], [0, -14], [0, 14],
    [-14, -14], [14, -14], [-14, 14], [14, 14],
  ];

  for (let attempt = 0; attempt < 5; attempt++) {
    if (token !== requestToken || !isLocalCityOpen()) return 0;
    await new Promise((r) => setTimeout(r, attempt === 0 ? 420 : 1100));
    if (token !== requestToken || !isLocalCityOpen()) return 0;

    try {
      const screenPt = view.toScreen({ x: lng, y: lat, spatialReference: { wkid: 4326 } });
      if (!screenPt) continue;

      let sawMesh = false;
      for (const [dx, dy] of offsets) {
        const hit = await view.hitTest({ x: screenPt.x + dx, y: screenPt.y + dy }, { include: [buildingsLayer] });
        for (const r of hit.results || []) {
          if (r.graphic?.layer !== buildingsLayer) continue;
          sawMesh = true;
        }
      }
      if (token !== requestToken || !isLocalCityOpen()) return 0;
      if (sawMesh) return 1;
      // If no 3D buildings exist within 200m on attempt 1 (e.g. desert playa, beach, mountain, ocean), stop early
      if (attempt >= 1) {
        return 0;
      }
    } catch {
      /* tile still streaming */
    }
  }
  return 0;
}

export function isLocalCityOpen() {
  return Boolean(overlayEl && !overlayEl.hidden);
}

// One live viewer. Moving its container keeps the WebGL context, camera,
// loaded buildings, current light and map style when the user expands it.
let browserView = null;
export function isFullCityOpen() {
  return isLocalCityOpen() && (!browserView || browserView.full);
}

// The results keep their own focus and scroll. Only the live map moves
// out of the column, so switching views never starts another WebGL scene.
export function isResultMapOpen() {
  return isLocalCityOpen() && overlayEl.classList.contains("is-result-map");
}

// The globe draws until the map has come up over it.
export const isResultMapReady = () => isResultMapOpen() && overlayEl.classList.contains("map-ready");

/** What the map beside the words shows now, as a still in its place, to fade over what comes next. */
export function mapPicture() {
  const live = isResultMapReady() && overlayEl.closest(".viewport.in-places") && detailed && detailSceneEl.querySelector("canvas");
  const at = live && live.getBoundingClientRect();
  if (!at?.width || !live.width || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const shot = document.createElement("canvas");
  shot.width = live.width; shot.height = live.height;
  shot.getContext("2d").drawImage(live, 0, 0);
  shot.className = "stage-ghost";
  shot.setAttribute("aria-hidden", "true");
  Object.assign(shot.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
  return shot;
}

// A small preview only turns. Where the map has the room, what is on it can be pressed.
const pressable = () => !overlayEl.classList.contains("is-embedded") || overlayEl.classList.contains("is-result-map");

export function buildingFacts(attrs = {}, provider, id) {
  const clean = v => typeof v === "string" ? v.trim().slice(0,160) : "";
  const name = clean(attrs.name);
  const height = Number(attrs.height), levels = Number(attrs.building_levels ?? attrs["building:levels"] ?? attrs.levels ?? attrs.floors);
  const osmType = {way:"w",node:"n",relation:"r"}[clean(attrs.OSMType).toLowerCase()];
  const osm = osmType && /^\d+$/.test(attrs.OSMID) ? "osm:" + osmType + attrs.OSMID : "";
  const address = clean(attrs.address) || [clean(attrs["addr:housenumber"]), clean(attrs["addr:street"])].filter(Boolean).join(" ");
  const parent = clean(attrs["building:name"] || attrs.buildingName);
  const room = clean(attrs["room:name"] || attrs.roomName || (attrs.indoor==="room" ? attrs.name : ""));
  return { name: name || parent || address || "Building", unnamed: !name && !parent, address, provider, osm,
    ...(parent && {parent}), ...(room && {room}),
    featureId: id == null ? "" : String(id).slice(0,100),
    ...(height > 0 && height <= 1500 ? {height} : {}),
    ...(Number.isInteger(levels) && levels > 0 && levels <= 300 ? {levels} : {}) };
}

function openPage(name, { lat, lng }, feature) {
  if (name && Number.isFinite(lat) && Number.isFinite(lng)) onOpenPlaceCallback?.({ name, lat, lng, feature });
}

// In full screen the map lies under everything and the page's own column stays over it.
function placeViewer(full) {
  const entry = browserView;
  if (!entry) return;
  const entering = full && !overlayEl.classList.contains("is-expanded");
  entry.full = full;
  const { host } = entry;
  const viewport = document.querySelector(".viewport");
  const places = host.closest(".pl-front, .pl-list, .pl-page")?.closest(".viewport.in-places");
  const mapped = places && !full && !host.classList.contains("pd-inline-map");
  const target = full || mapped ? viewport : host;
  overlayEl.classList.toggle("is-result-map", Boolean(mapped));
  overlayEl.classList.toggle("map-ready", entry.ready);
  overlayEl.classList.toggle("is-embedded", !full);
  overlayEl.classList.toggle("is-expanded", full);
  viewport.classList.toggle("map-full", full);
  if (overlayEl.parentElement !== target) target.append(overlayEl);
  if (entering) {
    exitEl.focus({ preventScroll: true });
  }
  if (entry.ready) {
    host.classList.add("ready"); stir();
  }
}

// A small detailed map would draw as hard as a large one, beside the globe. It settles,
// then holds its picture until someone comes to it or something about it changes.
let settling, visited = false;
function stir() {
  clearTimeout(settling);
  const small = browserView && overlayEl.classList.contains("is-embedded") && !overlayEl.classList.contains("is-result-map");
  detailed?.rest?.(false);
  if (small && browserView.ready && !visited) settling = setTimeout(() => detailed?.rest?.(true), 5000); // its weather takes 4.2 s to turn
}

// A city chosen from the globe is first seen from high above, as the globe falls toward it, and settles into its view.
const SETTLE = 1900;
const fromAbove = () => Boolean(currentSelection?.onDrawn && browserView && !browserView.ready && !browserView.full && overlayEl.classList.contains("is-result-map")
  && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches);
async function settleDetailed(pose, reach, token) {
  const mine = detailed, high = { ...pose, rise: Math.min(1.4, Math.max(pose.rise, .35) + .6), facing: pose.facing - 14, distance: Math.min(Math.max(pose.distance, reach * 1.9), pose.distance * 3.4) };
  let held = false;
  const hold = () => { held = true; };
  for (const what of ["pointerdown", "wheel", "keydown"]) overlayEl.addEventListener(what, hold, { once: true, passive: true });
  mine.setCamera(high);
  await browserReady(token);
  let spent = 0, last = performance.now();
  while (spent < SETTLE && !held && token === requestToken && detailed === mine) {
    await new Promise(requestAnimationFrame);
    const now = performance.now();
    spent += Math.min(64, now - last); last = now;
    if (held || token !== requestToken || detailed !== mine) break;
    mine.setCamera(interpolateOrbit(high, pose, 1 - (1 - Math.min(1, spent / SETTLE)) ** 3));
  }
  for (const what of ["pointerdown", "wheel", "keydown"]) overlayEl.removeEventListener(what, hold);
}

function browserReady(token) {
  const entry = browserView;
  if (!entry || token !== requestToken) return;
  return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(async () => {
    if (!entry.ready && entry === browserView && token === requestToken) await currentSelection?.onDrawn?.();
    done();
    if (entry !== browserView || token !== requestToken) return;
    entry.ready = true;
    overlayEl.classList.remove("is-away");
    overlayEl.classList.add("map-ready");
    presentCredit();
    entry.host.classList.add("ready");
    stir();
  })));
}

function returnFromCity() {
  const host = browserView?.host;
  if (!host?.isConnected) return closeLocalCity();
  placeViewer(false);
  (overlayEl.classList.contains("is-result-map") ? largerEl : host.querySelector(".fi-street"))?.focus({ preventScroll: true });
}

// A page that is left for another one takes the full-screen map along. Only when no new map
// has come with it, as with a plain list, does the map go.
let leaving;
function letGo(host) {
  if (browserView?.host !== host) return;
  if (!browserView.full) { closeLocalCity(); return; }
  clearTimeout(leaving);
  leaving = setTimeout(() => { if (browserView?.host === host && !host.isConnected) closeLocalCity(); }, document.querySelector(".viewport:is(.in-places, .in-nicetime)") ? 2500 : 300); // Events and Plan have their page at once
}

// Another day at the same place: the map stays, its light and weather change.
let dayTimer;
function changeDay({date, start, zone, time}) {
  const day = date || start;
  if (!currentSelection || !/^\d{4}-\d{2}-\d{2}$/.test(day ?? "")) return;
  const newDay = day !== currentDateIso;
  if (!newDay && currentSelection.time === time && currentSelection.zone === zone) return;
  const token = requestToken, { lat, lng } = currentSelection;
  Object.assign(currentSelection, { date: day, zone, time });
  currentDateIso = day;
  currentLocalHour = parseHourString(time) ?? pickInitialLocalHour(day, { lat, lng, zone });
  applyEnvironment();
  if (!newDay) return;
  clearTimeout(dayTimer);
  dayTimer = setTimeout(async () => {
    const weather = await weatherFor(lat, lng, day).catch(() => null);
    if (token !== requestToken || day !== currentDateIso || !weather) return;
    currentAir = weather;
    applyEnvironment();
  }, 250);
}

/** The date moved while a map is open. */
export const showDay = (day) => { if (browserView) changeDay({ ...currentSelection, date: day }); };

// A map left open follows the clock: the sun every minute, the weather every five, as often as it is measured
let minutes = 0;
setInterval(async () => {
  if (document.hidden || !currentSelection || !isLocalCityOpen() || !isNow()) return;
  applyEnvironment();
  if (++minutes % 5) return;
  const token = requestToken, air = await readAir(currentSelection.lat, currentSelection.lng).catch(() => null);
  if (token !== requestToken || !air || !isNow()) return;
  currentAir = air;
  applyEnvironment();
}, 60000);

export async function browseCity(host, full, selection) {
  const key = [selection.lat, selection.lng, selection.name].join("|");
  const before = browserView;
  full ||= Boolean(before?.full);
  host.release = () => letGo(host);
  clearTimeout(leaving);
  if (before?.key === key) {
    before.host = host;
    placeViewer(full);
    changeDay(selection);
    return;
  }
  if (before && !before.full) closeLocalCity();
  if (!browserView && isLocalCityOpen()) return;
  buildDom();
  // The large map stays for another place close by and glides there. Another city is never shown under this page's name.
  const near = before?.full && before.ready && currentSelection && haversineKm(currentSelection.lat, currentSelection.lng, selection.lat, selection.lng) < 30;
  const entry = browserView = { host, key, ready: Boolean(near), full };
  overlayEl.classList.toggle("is-away", Boolean(before?.full && !near));
  placeViewer(full);
  try {
    // Starting the renderer holds everything for a moment: not while the globe or the last picture is still gliding
    for (let turn = 0; turn < 10 && (document.querySelector(".stage-ghost") || document.querySelector("#stage").getAnimations().length); turn++) await new Promise((go) => setTimeout(go, 60));
    if (entry !== browserView) return;
    await openLocalCity(selection);
  } catch (error) {
    if (entry !== browserView) return;
    const current = entry.host;
    closeLocalCity();
    current.retry?.();
    console.warn("City preview unavailable", error.message);
  }
}

// The map always names its maker and OpenStreetMap. A press names everyone else, each once:
// the provider's own line repeats an agency for every file it gave. Its full words stay on each name.
function creditNames(source, regional) {
  const seen = new Map();
  const add = (text, href) => {
    const name = text.replace(/^[\s©|]*(?:(?:Sources?|Datenquelle|Map data|Scene layer by)\s*:?\s*)?[©\s]*/i, "").split(/, | – /)[0]
      .replace(/\s*\([A-Z]{2,6}\)$/, "").replace(/^and /, "").replace(/^OpenStreetMap contributors$/, "OpenStreetMap").trim();
    if (!name) return;
    if (!seen.has(name)) seen.set(name, { name, href, full: [] });
    seen.get(name).full.push(text.replace(/^[\s|]+/, "").trim());
  };
  if (regional) {
    add("Esri", "https://www.esri.com");
    add("OpenStreetMap", "https://www.openstreetmap.org/copyright");
    if (view?.swReal?.on) for (const name of PICTURE_CREDITS) add(name);
    for (const part of (source.querySelector(".esri-attribution__sources")?.textContent ?? "").split(/\s*[|,]\s*/)) add(part);
  } else for (const a of source.querySelectorAll("a")) add(a.textContent, a.href);
  return [...seen.values()];
}
function fillCredits(links, source, regional) {
  links.replaceChildren(...creditNames(source, regional).flatMap(({ name, href, full }, k) => {
    const node = el(href ? "a" : "span", "", name.replace(/\s*\([^)]*$/, "")); // a name cut inside its brackets
    if (href) Object.assign(node, { href, target: "_blank", rel: "noopener noreferrer" });
    node.title = full.join("\n");
    return k ? ["\u00a0· ", node] : [node];
  }));
  if (/edited by OpenCities/.test(source.textContent)) links.append("\u00a0· Edited by OpenCities");
  const sel = currentSelection, turn = links.turn = {};
  if (!regional && sel) makersAt(sel.lat, sel.lng).then((makers) => {
    if (links.turn !== turn) return;
    for (const { name, href } of makers) {
      const node = Object.assign(el("a", "", name), { href, target: "_blank", rel: "noopener noreferrer", title: "CC BY 4.0, simplified here" });
      links.append("\u00a0· ", node);
    }
  }).catch(() => {});
}
let creditController;
function presentCredit() {
  const regional = detailSceneEl.hidden;
  const provider = regional ? "Esri" : "OpenCities";
  const source = regional ? sceneContainerEl.querySelector(".esri-attribution")
    : detailSceneEl.querySelector('a[href*="opencities.dev"]')?.parentElement;
  if (!source || source.classList.contains("sw-credit-source")) return;
  creditController?.abort();
  creditController = new AbortController();
  const { signal } = creditController;
  const button = el("button", "sw-credit-toggle", provider), links = el("div", "sw-credit-links");
  button.type = "button";
  button.setAttribute("aria-label", provider + " map credits");
  source.classList.add("sw-credit-source");
  links.id = "sw-credit-links";
  button.setAttribute("aria-controls", links.id);
  if (regional) sceneContainerEl.append(button, links);
  else source.before(button, links);
  let timer, over = false;
  function show(open) {
    clearTimeout(timer);
    if (open) fillCredits(links, source, regional);
    button.setAttribute("aria-expanded", String(open));
    links.inert = !open;
    button.tabIndex = open ? -1 : 0;
    overlayEl.style.setProperty("--credit", (open ? links : button).offsetHeight + "px");
    view?.swReal?.pale(open);
    inkCorners();
  }
  function later(delay) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!over && !links.contains(document.activeElement)) show(false);
    }, delay);
  }
  for (const node of [button, links]) {
    node.addEventListener("pointerenter", e => {
      if (e.pointerType !== "mouse") return;
      over = true;
      show(true);
    }, { signal });
    node.addEventListener("pointerleave", e => {
      if (e.pointerType !== "mouse") return;
      over = false;
      later(320);
    }, { signal });
  }
  button.addEventListener("click", e => {
    show(true);
    if (e.detail === 0) links.querySelector("a")?.focus({ preventScroll: true });
    else later(5500);
  }, { signal });
  links.addEventListener("focusout", () => later(320), { signal });
  links.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    show(false);
    button.focus({ preventScroll: true });
  }, { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    button.remove();
    links.remove();
    source.classList.remove("sw-credit-source");
  }, { once: true });
  show(false);
}

function dropDetailed() {
  creditController?.abort();
  pendingDetail?.abort();
  pendingDetail = null;
  detailed?.close();
  detailed = null;
  if (!detailSceneEl) return;
  detailSceneEl.hidden = true;
  overlayEl.classList.remove("is-detailed");
  sceneContainerEl.hidden = false;
}

function finishArrival() {
  overlayEl.classList.remove("is-arriving");
  sceneContainerEl.style.removeProperty("visibility");
  detailSceneEl.style.removeProperty("visibility");
  applyEnvironment();
}

// One bounded correction while the preview is still covered. Never move an
// interactive view or wait indefinitely for a slow GPU to read back pixels.
async function frameContext(camera, current) {
  const covered = () => current() && browserView && !browserView.ready && !browserView.full && !view.interacting && !view.animation;
  if (!covered()) return;
  let timer;
  try {
    const loading = view.updating;
    const sample = await Promise.race([
      (view.swReal?.plainly ?? ((what) => what()))(() => view.takeScreenshot({ width: Math.max(1, Math.min(200, Math.round(200 * view.width / view.height))) })).catch(() => null),
      new Promise(resolve => { timer = setTimeout(resolve, 500); }),
    ]);
    if (!covered()) return;
    const name = currentSelection.venue || currentSelection.building || currentSelection.name;
    const delta = contextZoomOut(sample?.data, loading || view.updating, name);
    if (!delta) return;
    const zoom = camera.zoom - delta;
    await view.goTo({ ...camera, zoom }, { animate: false });
    return zoom;
  } catch {
    // A missing frame or cancelled camera move leaves the original pose.
  } finally { clearTimeout(timer); }
}

// The land arrives rough and then fine. The rough land may stand higher than the eye, and the map
// then lifts the eye over it, for good. It may pass through until the land is whole.
function holdHeight(token) {
  const here = view, ground = here.map.ground;
  ground.navigationConstraint = { type: "none" };
  const started = performance.now();
  const wait = setInterval(() => {
    if (here.destroyed) return clearInterval(wait);
    if (token === requestToken && (here.updating || here.animation) && !here.interacting && performance.now() - started < 12000) return;
    clearInterval(wait);
    if (token === requestToken) ground.navigationConstraint = { type: "stay-above" };
  }, 400);
}

// The globe's white cloud thins into the city's own air, gray where it rains, instead of changing in one frame.
function comeIntoView(scene) {
  if (scene.style.visibility === "visible") return;
  scene.style.visibility = "visible";
  scene.animate([{ opacity: 0 }, {}], { duration: 240, easing: "ease-out" });
}

async function arrive(camera, { lat, lng, flight, checkContext }, token) {
  const current = () => token === requestToken && isLocalCityOpen();
  holdHeight(token);
  if (flight && !flight.reduced) {
    view.camera = overhead(lat, lng, flight.altitude);
    // The view can be ready while its canvas is still suspended or showing
    // the previous city. Allow the new geographic tiles to paint first.
    const started = performance.now();
    let frames = 0;
    while (current()) {
      await new Promise(requestAnimationFrame);
      if (!current()) return;
      const wait = performance.now() - started;
      if (view.fatalError || wait > 12000) throw new Error("City renderer unavailable");
      if (view.suspended || !view.width || !view.height) { frames = 0; continue; }
      if (++frames >= 4 && (!view.updating || wait > 2200)) break;
    }
    if (!current()) return;
    loadingEl.hidden = true;
    const arrived = await flight.join(view.camera.fov, ({ altitude }) => {
      view.camera = overhead(lat, lng, altitude);
      comeIntoView(sceneContainerEl);
    });
    if (!arrived || !current()) return;
  }

  const immediate = flight?.reduced || (!flight && browserView && !browserView.ready);
  await view.goTo(camera, immediate ? { animate: false } : {
    // The flight comes down over the listed point; the best view may lie a few km on
    duration: flight ? (currentSelection.outlook ? 1100 : 360) : 320,
    easing: flight ? "out-cubic" : "in-out-cubic",
  }).catch(err => { if (err?.name !== "AbortError") throw err; });
  if (current() && !flight && browserView && !browserView.ready) {
    // SceneView.when() can precede the first terrain tile by seconds. Keep
    // the preview covered through the initial basemap update.
    const started = performance.now();
    let stable = 0;
    // A small preview takes no room until it is drawn, so it can wait for its tiles.
    // The large map beside Places can't: its page is already there.
    let twice = false;
    const most = overlayEl.classList.contains("is-embedded") && !overlayEl.classList.contains("is-result-map") ? 15000 : 5000;
    while (current()) {
      await new Promise(requestAnimationFrame);
      if (!current()) return;
      if (view.fatalError) throw new Error("Regional renderer unavailable");
      const elapsed = performance.now() - started;
      if (view.suspended || !view.width || !view.height) {
        if (elapsed > 12000) throw new Error("Regional view did not start");
        continue;
      }
      stable = view.updating || view.swBusy ? 0 : stable + 1;
      if (elapsed >= most) break;
      if (stable < 3 || elapsed < 250) continue;
      if (twice || view.interacting) break;
      // Once more, now that the height of the ground is known
      twice = true; stable = 0;
      await view.goTo(camera, { animate: false }).catch(() => {});
    }
    const contextZoom = checkContext ? await frameContext(camera, current) : undefined;
    if (current() && fromAbove()) {
      const end = view.camera.clone();
      await view.goTo({ target: [lng, lat], scale: view.scale * 3, tilt: Math.max(0, end.tilt - 38), heading: end.heading - 14 }, { animate: false }).catch(() => {});
      const wait = performance.now();
      do await new Promise(requestAnimationFrame); while (current() && view.updating && performance.now() - wait < 1200);
      if (!current()) return;
      await browserReady(token);
      if (!current()) return;
      await view.goTo(end, { duration: SETTLE, easing: "out-cubic" }).catch(() => {});
    } else if (current()) browserReady(token);
    return contextZoom;
  }
  if (!current() || !flight) return;
  if (flight.reduced) await flight.join(view.camera.fov, () => {}, true);
  if (!current()) return;
  loadingEl.hidden = true;
  finishArrival();
}

// Opens the spot in OpenCities. False when that didn't work, and the ArcGIS scene takes over.
async function openDetailedCity(place, selection, token) {
  const { lat, lng } = currentSelection;
  const exact = selection.coordPrecision ? !["city", "district"].includes(selection.coordPrecision) : Boolean(selection.building || selection.venue);
  const saved = currentSelection.savedView;
  if (!saved && !currentSelection.landmark && !currentSelection.view && isLandscape(currentSelection)) {
    currentSelection.landscape = landscapeView(currentSelection, await cityBackdrop(place.id), place.reach);
    if (token !== requestToken) return true;
  }
  const pose = saved ? { ...saved.orbit } : framing(currentSelection);
  // Respect the renderer's radius limit to avoid a snap on the first drag.
  pose.distance = Math.min(pose.distance, place.reach * 1.9);
  const { distance } = pose;
  const { flight } = selection;
  // Resolve the bearing in parallel with geometry. Once the camera is
  // visible a late result can offer Skyline, but must never swivel the shot.
  let canReframe = !saved && !currentSelection.landscape && !currentSelection.landmark && !currentSelection.view && !courtyardView(currentSelection) && exact;
  cityBackdrop(place.id).then(scene => {
    if (token !== requestToken) return;
    const bearing = skylineBearing([lat, lng], scene);
    currentSelection.skyline = bearing;
    if (canReframe && bearing != null) pose.facing = bearing;
  });
  // Use the same physical descent on warm and cold starts. Starting a
  // second regional orbit here used to give the camera two landing points.
  if (detailed?.id === place.id) {
    if (!flight) canReframe = false;
    detailed.setCamera(pose);
  } else {
    dropDetailed();
    sceneContainerEl.hidden = true;
    detailSceneEl.hidden = false;
    const controller = pendingDetail = new AbortController();
    try {
      const opened = await openDetailed(detailSceneEl, place, {
        signal: controller.signal,
        camera: pose,
        label: `${place.name} in 3D`,
        onCredit: (height) => {
          const compact = detailSceneEl.querySelector('.sw-credit-toggle[aria-expanded="false"]');
          overlayEl.style.setProperty("--credit", (compact?.offsetHeight || height) + "px");
        },
        onPick: (picked) => {
          if (!pressable()) return;
          const it = picked?.type === "building" ? picked.facts : picked?.type === "sight" ? picked.sight : null;
          const at = it?.at ?? picked?.at;
          if (!Array.isArray(at) || haversineKm(lat,lng,at[0],at[1]) >= 60) return;
          const feature = picked.type === "building" ? buildingFacts(it ?? {}, "OpenCities", picked.id) : null;
          openPage(feature?.name || it?.name, {lat:at[0],lng:at[1]}, feature);
        },
      });
      if (token !== requestToken || !isLocalCityOpen()) {
        opened.close();
        return true;
      }
      pendingDetail = null;
      detailed = opened;
      // It opens in fair daylight, and night or its weather comes over a second: that is waited for, not shown
      if ((applyEnvironment() || currentAir?.rain || currentAir?.snow) && !flight) await new Promise((done) => setTimeout(done, 1200));
      if (token !== requestToken || !isLocalCityOpen()) return true;
    } catch (error) {
      if (token !== requestToken) return true;
      loadingEl.textContent = "Switching to the regional map…";
      console.warn("OpenCities:", error.message);
      if (token === requestToken) dropDetailed();
      return false;
    }
  }
  if (!flight || flight.reduced) {
    if (canReframe && currentSelection.skyline != null) detailed.setCamera(pose);
    canReframe = false;
  }
  if (flight) {
    applyEnvironment();
    loadingEl.hidden = true;
    if (flight.reduced) {
      await flight.join(55, () => {}, true);
    } else {
      const joined = await flight.toCity(distance, place.reach, ({ inCity, turn, range, lens, done }) => {
        if (!inCity || token !== requestToken) return;
        canReframe = false;
        const overheadPose = {
          at: [lat - .2 * lens * range / 111320, lng],
          facing: 0, rise: 1.45, distance: range,
        };
        detailed.setCamera(done ? pose : { ...interpolateOrbit(overheadPose, pose, turn), distance: range });
        comeIntoView(detailSceneEl);
      });
      if (!joined || token !== requestToken) return true;
    }
    if (token !== requestToken) return true;
    finishArrival();
  }
  sceneContainerEl.hidden = true;
  overlayEl.classList.add("is-detailed");
  if (!browserView || browserView.ready) presentCredit();
  const settled = !flight && !saved && fromAbove() ? settleDetailed({ ...pose }, place.reach, token) : browserReady(token);
  loadingEl.hidden = true;
  applyEnvironment();

  const name = selection.venue || selection.building || (exact ? selection.name : "") || "";
  const weatherDate = currentDateIso;
  const [candidate, weather] = await Promise.all([
    name
      ? fetchFromLookups(`/api/building-polygon?q=${encodeURIComponent(name)}&city=${encodeURIComponent(selection.city || "")}&lat=${lat}&lng=${lng}`, { timeoutMs: 4000 }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      : null,
    weatherFor(lat, lng, currentDateIso),
  ]);
  if (token !== requestToken || !detailed) return true;
  if (weather) currentAir = weather;
  const building = matchedBuilding(selection, candidate);
  applyEnvironment();
  await settled;
  if (token !== requestToken || !detailed) return true;
  if (!saved && !exact && building && !currentSelection.landmark) detailed.goTo(building, 480);
  // Here nothing can be outlined, so a light floats over the place. A landmark is known by its look.
  detailed.mark(exact && !currentSelection.landmark ? { name, lat: building?.lat ?? lat, lng: building?.lng ?? lng } : null);
  return true;
}

export async function openLocalCity(selection = {}) {
  const lat = Number(selection.lat);
  const lng = Number(selection.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error("openLocalCity requires numeric lat and lng");
  }

  ++preparation;
  const token = ++requestToken;
  const { flight, ...details } = selection;
  currentSelection = { ...details, lat, lng, skyline: null };
  onBackCallback = typeof selection.onBack === "function" ? selection.onBack : null;
  onOpenPlaceCallback = selection.onOpenPlace ?? onOpenPlaceCallback;

  if (selection.date && /^\d{4}-\d{2}-\d{2}$/.test(selection.date)) {
    currentDateIso = selection.date;
  } else if (selection.start && /^\d{4}-\d{2}-\d{2}$/.test(selection.start)) {
    currentDateIso = selection.start;
  }

  // Always reset sun hour per place (and shift to solar noon / gentle light floor in high-latitude winter)
  const parsedHr = parseHourString(selection.time);
  currentLocalHour =
    parsedHr !== null ? parsedHr : pickInitialLocalHour(currentDateIso, { lat, lng, zone: selection.zone });

  buildDom();
  currentAir = null;
  weatherFor(lat, lng, currentDateIso).then((air) => {
    if (token !== requestToken || currentAir || !air) return;
    currentAir = air;
    if (detailed && !pendingDetail) applyEnvironment();
  }).catch(() => {});

  overlayEl.classList.toggle("is-arriving", !!flight);
  sceneContainerEl.style.removeProperty("visibility");
  detailSceneEl.style.removeProperty("visibility");
  overlayEl.hidden = false;
  loadingEl.textContent = flight ? "Flying to " + (selection.city || selection.name || "the city") + "…" : "Loading the map…";
  loadingEl.hidden = false;
  const [place, landmarks, views, spots] = await Promise.all([detailedAt({ lat, lng, name: selection.name, venue: selection.venue, building: selection.building, coordPrecision: selection.coordPrecision }), ensureLandmarks(), ensureCityViews(), ensurePlaceViews()]);
  if (token !== requestToken) return;
  currentSelection.outlook = outlookIn(currentSelection, views, place);
  currentSelection.frame = { ...frameSize(), detailed: Boolean(place) };
  currentSelection.low = place?.low ?? 0;
  currentSelection.view = exactSpot(currentSelection) ? viewFor(currentSelection, spots, place) : null;
  currentSelection.landmark = landmarkFor(currentSelection, landmarks);
  currentSelection.mark = await landmarkView(currentSelection.landmark?.name, place);
  if (token !== requestToken) return;
  currentSelection.savedView = savedView(currentSelection);
  if (currentSelection.landmark) currentSelection.height ??= currentSelection.landmark.height;
  if (place && await openDetailedCity(place, selection, token)) return;
  if (token !== requestToken) return;
  if (place) currentSelection.view = null;
  dropDetailed();

  try {
    let timeout;
    try {
      await Promise.race([
        ensureSceneView(lat, lng, flight),
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error("Regional scene took too long")), 15000);
        }),
      ]);
    } finally { clearTimeout(timeout); }
  } catch (err) {
    if (token === requestToken && loadingEl) {
      loadingEl.replaceChildren(
        el("span", "", "3D scene failed to load."),
        (() => {
          const retry = el("button", "sw-place-btn", "Retry");
          retry.type = "button";
          retry.addEventListener("click", () => openLocalCity(selection));
          return retry;
        })()
      );
      loadingEl.hidden = false;
    }
    throw err;
  }

  if (token !== requestToken || !isLocalCityOpen()) return;

  autoTerrainSatelliteActive = false;
  presentCredit();

  applyEnvironment();
  const initialPrecision = selection.coordPrecision || (selection.building || selection.venue ? "building" : "city");
  const saved = currentSelection.savedView;
  const pose = saved?.orbit ?? framing({ ...currentSelection, coordPrecision: initialPrecision });
  // Heights in saved and OpenCities views are not measured from the sea, as here
  const immediateCam = saved?.eye ?? regionalFraming(saved || place ? { ...pose, height: undefined } : pose);

  const pending = overlayEl.classList.contains("is-arriving") ? flight : null;
  const initialFlight = arrive(immediateCam, { lat, lng, flight: pending, checkContext: pose.checkContext }, token);

  // 2. Run building polygon + weather in parallel, then mark the place
  const bldgQuery = selection.venue || selection.building || (!["city", "district"].includes(selection.coordPrecision) ? selection.name : "") || "";
  const cityParam = selection.city || "";
  const bldgPath = bldgQuery
    ? `/api/building-polygon?q=${encodeURIComponent(bldgQuery)}&city=${encodeURIComponent(cityParam)}&lat=${lat}&lng=${lng}`
    : null;

  initialFlight.then(() => {
    if (currentSelection && token === requestToken) markPlace(currentSelection);
  }, () => {});

  const weatherDate = currentDateIso;
  const [contextZoom, candidate, weatherInfo] = await Promise.all([
    initialFlight,
    bldgPath ? fetchFromLookups(bldgPath, { timeoutMs: 4000 }).then((r) => (r.ok ? r.json() : { found: false })).catch(() => ({ found: false })) : Promise.resolve({ found: false }),
    weatherFor(lat, lng, currentDateIso),
  ]);

  if (token !== requestToken || !isLocalCityOpen()) return;

  if (weatherInfo) {
    currentAir = weatherInfo;
  }
  let bldgInfo = matchedBuilding(selection, candidate);
  // A shape beside the event's own surveyed point is another one: a whole wharf for the hall on it
  if (bldgInfo?.rings?.length && ["building", "entrance"].includes(selection.coordPrecision) && !standsOn({ lat, lng }, bldgInfo.rings)) bldgInfo = null;
  if (bldgInfo?.height && !currentSelection.height) {
    currentSelection.height = bldgInfo.height;
  }
  applyEnvironment();

  const targetLat = bldgInfo?.lat ?? lat;
  const targetLng = bldgInfo?.lng ?? lng;
  drawRoute(selection.path);

  // 3. Refine camera subtly only when unsaved and building lookup improved coords or height
  if (!saved && !currentSelection.landmark && !currentSelection.view && bldgInfo?.found && bldgInfo?.nameMatched) {
    const refinedCam = regionalFraming(framing({ ...currentSelection, lat: targetLat, lng: targetLng, coordPrecision: "building" }));
    if (contextZoom != null) refinedCam.zoom = Math.min(contextZoom, refinedCam.zoom);
    const movedMeters = haversineKm(lat, lng, targetLat, targetLng) * 1000;
    if (movedMeters > 12 || (bldgInfo.height && !selection.height)) {
      await view.goTo(refinedCam, flight?.reduced ? { animate: false } : { duration: 750 }).catch(() => {});
    }
  }

  if (token !== requestToken || !isLocalCityOpen()) return;
  loadingEl.hidden = true;

  const wildernessCandidate =
    ["Nature", "Adventure"].includes(currentSelection?.cat) ||
    /\b(?:desert|lakebed|salt\s+flat|beach|surf|glacier|volcano|national\s+park|sanctuary|wilderness|fjord|eclipse|mountain|ski|alpe)\b/i.test(
      `${currentSelection?.name || ""} ${currentSelection?.venue || ""}`
    );
  if (bldgInfo || initialPrecision === "site" || (initialPrecision === "city" && wildernessCandidate)) {
    const highlightedCount = await buildingsStandAt(targetLat, targetLng, token, bldgInfo?.rings);
    // Wilderness / marine / desert fallback: when no 3D building meshes exist nearby, switch from blank
    // vector plane to Satellite + 3D Terrain framing so playas, beaches, craters & mountains show real relief.
    if (
      token === requestToken &&
      isLocalCityOpen() &&
      highlightedCount === 0 &&
      !bldgInfo?.found &&
      !currentSelection.view &&
      view?.map
    ) {
      autoTerrainSatelliteActive = true;
      applyEnvironment();
      if (!saved && !currentSelection.landmark) {
        view.goTo({ target: [targetLng, targetLat], zoom: 15.6, heading: 18, tilt: 62 }, flight?.reduced ? { animate: false } : { duration: 900 }).catch(() => {});
      }
    }
  } else clearOutline();
}

export function closeLocalCity() {
  requestToken++;
  const shot = mapPicture();
  if (shot) {
    document.querySelector("#stage").after(shot);
    // On a phone the next words stand where the map was, so it is out of their way sooner
    shot.animate([{}, { opacity: 0 }], { duration: matchMedia("(max-width: 640px)").matches ? 140 : 420, easing: "cubic-bezier(.3, 0, .2, 1)", fill: "forwards" }).finished.catch(() => {}).then(() => shot.remove());
  }
  if (browserView) {
    browserView = null;
    overlayEl.hidden = true;
    overlayEl.classList.remove("is-embedded", "is-expanded", "is-result-map", "map-ready", "is-away");
    document.body.append(overlayEl);
  }
  clearTimeout(leaving);
  document.querySelector(".viewport.map-full")?.classList.remove("map-full");
  onOpenPlaceCallback = null;
  dropDetailed();
  clearOutline();
  if (footprintLayer) footprintLayer.removeAll();
  if (pinsLayer) pinsLayer.removeAll();
  view?.animation?.stop();
  if (overlayEl) {
    overlayEl.hidden = true;
  }
  if (onBackCallback) {
    const cb = onBackCallback;
    onBackCallback = null;
    cb();
  }
}
