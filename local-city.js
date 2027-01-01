// Small World 2027 · Local 3D City Stage & WikiWorld Parity Suite (SW-03)
// - Global keyless Open 3D Buildings (c444b24b184c4523a5dc96248bfea4e1) layered atop
//   Esri 3D Terrain & Trees WebScene (fa4dd90d0bfd470fb0dc9e32eab0bfef)
// - Instant target framing (zero Paris flash), retryable SDK loader, per-place 24h solar reset,
//   reliable Escape key, visible Esri + OpenStreetMap attribution, responsive phone layout
// - In-city search, draggable 3-state Wikipedia article sheet, 167-landmark tour (ArrowLeft/Right),
//   map styles (Light/Dark/Streets/Satellite), Zoom/Tilt/Bearing sliders, 3D Buildings & Pins toggles,
//   saved per-place cameras, click-any-building OSM/Wikipedia inspector, and nearby event/place skyline pins.

import { matchedBuilding, insideFootprint } from "./city-flight.js?v=2027.25";
import { reverseOrbit, skylineBearing, courtyardView, landmarkFor, cameraKey, framing, outlookFor, regionalFraming as regionalPose, eyeCamera, detailFromEye, interpolateOrbit } from "./landmark-camera.js?v=2027.43";
import { articleFor, localizedArticle } from "./city-article.js?v=2027.25";
import { dayIndex } from "./calendar.js?v=2027.25";
import { dayRankScore } from "./event-rank.js?v=2027.25";
import { fetchEvents, COORD_PRECISION, accessLabel, placeHierarchy } from "./events.js?v=2027.25";
import { fetchFromLookups, lookups } from "./lookups.js?v=2027.25";
import { dress } from "./city-look.js?v=2027.40";
import { cancelStagedCity, cityBackdrop, detailedAt, openDetailed, prepareDetailed, stageDetailed, sunAt } from "./open-cities.js?v=2027.40";
import { queryNearest, resolvePlace } from "./places-client.js?v=2027.25";
import { loadSeasonalDates, loadSeasonalTemps, loadWeatherManifest } from "./thermal-layer.js?v=2027.25";
import { forecastIndex, forecastTemps, loadForecast, seasonalIndex, tempAt, weatherVintage } from "./weather.js?v=2027.25";

const ARCGIS_CSS_URL = "https://js.arcgis.com/4.34/esri/themes/light/main.css";
const ARCGIS_BASE = "https://js.arcgis.com/4.34/@arcgis/core";
const OSM_3D_WEBSCENE_ID = "fa4dd90d0bfd470fb0dc9e32eab0bfef";
const OPEN_3D_BUILDINGS_ID = "c444b24b184c4523a5dc96248bfea4e1";
const CAMERA_STORAGE_KEY = "smallworld-3d-cameras-v1";

const BASEMAP_STYLES = {
  light: "white",
  streets: "streets-navigation-vector",
  satellite: "satellite",
};

let sdkPromise = null;
let arcModules = null;
let view = null;
let scenePromise = null, regionalScene = null;
let buildingsLayer = null;
let regionalBuildings = []; // both building layers, so either can wear the look
let footprintLayer = null;
let pinsLayer = null;
let activeHighlight = null;

// DOM references
let overlayEl = null;
let sceneContainerEl = null;
let detailSceneEl = null;
let pendingDetail = null;
let detailed = null; // OpenCities map while active (see open-cities.js)
let loadingEl = null;
let titleEl = null;
let hierarchyEl = null;
let badgesEl = null;
let weatherLineEl = null;
let actionsEl = null;
let sideSlotEl = null;

let citySearchInputEl = null;
let tourLabelEl = null;
let sunSliderEl = null;
let sunLabelEl = null;
let weatherSelectEl = null;

let styleBtnEl = null;
let stylePopoverEl = null;
let viewBtnEl = null;
let viewPopoverEl = null;
let zoomRangeEl = null;
let zoomValEl = null;
let tiltRangeEl = null;
let tiltValEl = null;
let bearingRangeEl = null;
let bearingValEl = null;
let buildingsCheckEl = null;
let shadowCheckEl = null;
let pinsCheckEl = null;
let saveCamBtnEl = null;

// Wikipedia bottom/side sheet
let wikiSheetEl = null;
let wikiTitleEl = null;
let wikiMetaEl = null;
let wikiThumbEl = null;
let wikiBodyEl = null;
let wikiInnerEl = null;
let wikiState = "collapsed"; // "collapsed" | "tab" | "peek" | "full"
let wikiRequestLock = 0;
let currentWikiTitle = null;
let wikiLanguageEl, wikiExpandBtn, wikiCloseBtn;
let wikiSubject = null;

// State
let currentSelection = null;
let currentDateIso = "2027-01-01";
let currentLocalHour = 14.5;
let userMovedSun = false;
let currentShadowsOn = true;
let currentBuildingsOn = true;
let currentPinsOn = true;
let currentMapStyle = "detailed"; // OpenCities where it has the spot. Elsewhere plain white
let autoTerrainSatelliteActive = false;
let currentAutoAtmosphere = "sunny";
let currentWeatherOverride = "auto";
let onBackCallback = null;
let onOpenNearestCallback = null;
let onOpenPlaceCallback = null;
let requestToken = 0;

// Cached datasets
let landmarksPromise = null;
let landmarksList = [];
let landmarkIndex = -1;
let staticWeatherMetaPromise = null;
const osmLookupCache = new Map();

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
    link.href = "./local-city.css?v=2027.25";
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

function formatHour12(h) {
  const norm = ((h % 24) + 24) % 24;
  const hr = Math.floor(norm);
  const min = Math.round((norm - hr) * 60) % 60;
  const ampm = hr >= 12 ? "PM" : "AM";
  const h12 = hr === 0 ? 12 : hr > 12 ? hr - 12 : hr;
  return `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
}

function formatPlainMonthDay(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || "");
  if (!m) return isoDate || "";
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(dt);
}

function formatPlainWeatherSource(tier, fallbackLabel = "") {
  if (tier === "forecast") return "16-day forecast";
  if (tier === "seasonal") return "seasonal outlook";
  if (tier === "normals") return "usual for the day";
  if (/era5|normal/i.test(fallbackLabel)) return "usual for the day";
  if (/seasonal|seas5/i.test(fallbackLabel)) return "seasonal outlook";
  if (/forecast|ifs|gfs/i.test(fallbackLabel)) return "16-day forecast";
  return fallbackLabel;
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

const regionalFraming = (pose) => regionalPose(pose, sceneContainerEl?.clientHeight || undefined);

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
 * 3-tier height-adaptive camera framing ported from WikiWorld / NYC 3D Stack Tester.
 */
export function computeAdaptiveCamera(lat, lng, buildingHeightMeters, coordPrecision = "building") {
  return regionalFraming(framing({ lat, lng, height: buildingHeightMeters, coordPrecision }));
}

// ── Saved Per-Place Camera Storage ──
function readSavedCameras(key = CAMERA_STORAGE_KEY) {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") || {};
  } catch {
    return {};
  }
}

function savedViews(sel) {
  const store = readSavedCameras();
  const title = String(sel.landmark?.name || sel.building || sel.venue || sel.name || "").trim().toLowerCase();
  const legacyKey = String(sel.id || sel.building || sel.venue || sel.name || "").trim().toLowerCase();
  const record = store[cameraKey(sel)];
  const eye = [record, store[legacyKey], store[title], readSavedCameras("wikiworld-cameras")[title],
    readSavedCameras("localworld-cameras")[title]].map(c => eyeCamera(c, sel)).find(Boolean);
  return { eye, orbit: record?.orbit };
}

function saveCurrentPlaceCamera() {
  if (!currentSelection || !(view || detailed)) return;
  const all = readSavedCameras();
  const key = cameraKey(currentSelection);
  const cam = detailed ? detailed.getCamera?.() : view.camera;
  if (!cam) return;
  const value = detailed ? { orbit: cam } : {
    position: { longitude: cam.position.longitude, latitude: cam.position.latitude, z: cam.position.z },
    heading: cam.heading, tilt: cam.tilt, fov: cam.fov,
  };
  all[key] = { ...all[key], ...value, savedAt: Date.now() };
  try {
    localStorage.setItem(CAMERA_STORAGE_KEY, JSON.stringify(all));
    saveCamBtnEl.textContent = "Saved ✓";
  } catch {
    saveCamBtnEl.textContent = "Save failed";
  }
  setTimeout(() => { saveCamBtnEl.textContent = "Save View"; }, 1500);
}

function resetPlaceCamera() {
  if (!currentSelection) return;
  const key = cameraKey(currentSelection);
  const all = readSavedCameras();
  if (all[key]) {
    if (detailed) delete all[key].orbit;
    else delete all[key].position;
    if (!all[key].orbit && !all[key].position) delete all[key];
    try { localStorage.setItem(CAMERA_STORAGE_KEY, JSON.stringify(all)); } catch {}
  }
  const pose = framing(currentSelection);
  if (detailed) detailed.setCamera(pose);
  else view?.goTo(regionalFraming(pose), { duration: 900 }).catch(() => {});
}

// ── Landmarks Tour (167 global landmarks) & Events Cache ──
async function ensureLandmarks() {
  if (landmarksList.length) return landmarksList;
  if (!landmarksPromise) {
    landmarksPromise = fetch("./data/top-landmarks.json", { signal: AbortSignal.timeout(2500) })
      .then((r) => (r.ok ? r.json() : []))
      .then((arr) => {
        landmarksList = Array.isArray(arr) ? arr : [];
        updateTourBadge();
        return landmarksList;
      })
      .catch(() => {
        landmarksPromise = null;
        return [];
      });
  }
  return landmarksPromise;
}

function ensureEventsCorpus() {
  return fetchEvents().catch(() => []);
}

function syncLandmarkIndexForSelection(sel) {
  if (!landmarksList.length || !sel) return;
  const targetNames = [sel.name, sel.building, sel.venue].filter(Boolean).map((s) => s.toLowerCase());
  let idx = landmarksList.findIndex((lm) => targetNames.includes(lm.name.toLowerCase()));
  if (idx < 0 && Number.isFinite(sel.lat) && Number.isFinite(sel.lng)) {
    idx = landmarksList.findIndex((lm) => haversineKm(sel.lat, sel.lng, lm.lat, lm.lng) < 0.28);
  }
  landmarkIndex = idx;
  updateTourBadge();
}

function updateTourBadge() {
  if (!tourLabelEl) return;
  if (landmarkIndex >= 0 && landmarksList.length) {
    tourLabelEl.textContent = `${landmarkIndex + 1} / ${landmarksList.length}`;
  } else if (landmarksList.length) {
    tourLabelEl.textContent = `Tour (${landmarksList.length})`;
  } else {
    tourLabelEl.textContent = "Tour";
  }
}

async function stepLandmarkTour(delta) {
  const list = await ensureLandmarks();
  if (!list.length) return;
  if (landmarkIndex < 0) {
    landmarkIndex = delta >= 0 ? 0 : list.length - 1;
  } else {
    landmarkIndex = ((landmarkIndex + delta) % list.length + list.length) % list.length;
  }
  const lm = list[landmarkIndex];
  updateTourBadge();
  await openLocalCity({
    name: lm.name,
    building: lm.name,
    venue: lm.name,
    city: lm.city,
    country: lm.country,
    lat: lm.lat,
    lng: lm.lng,
    height: lm.height,
    coordPrecision: "building",
    date: currentDateIso,
    autoPeekWiki: true,
    onBack: onBackCallback,
    onOpenNearest: onOpenNearestCallback,
  });
}

// ── Wikipedia Article Sheet (3-state draggable sheet: tab / peek / full) ──
function stripPronunciation(text = "") {
  return String(text)
    .replace(/\s*\(\s*[A-Za-zɑɒæəɛɜɪɔʊʌˈˌːʲ\s]*-[A-Za-zɑɒæəɛɜɪɔʊʌˈˌːʲ\s-]+,?[^)]*\)/g, "")
    .replace(/\s*\([^)]*\b(listen|pronunciation|IPA)\b[^)]*\)/gi, "")
    .replace(/\s*\[[^\]]*\b(listen|IPA|pronunciation)\b[^\]]*\]/gi, "")
    .replace(/\s*\[[\w\sˈˌːʲʃʒŋɹɪɛæɔʊəðθɡɑɜʌɒ.ˑ]+\]/g, "")
    .replace(/\s*\([^)]*[ˈˌːɪɛæɔʊəɹʃʒŋðθɡɑɜʌɒ]{2,}[^)]*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,;.])/g, "$1")
    .trim();
}

function setWikiSheetState(nextState) {
  wikiState = nextState;
  if (nextState === "collapsed") {
    wikiRequestLock++;
    wikiSubject = null;
  }
  if (!wikiSheetEl) return;
  wikiSheetEl.inert = nextState === "collapsed";
  wikiExpandBtn.textContent = nextState === "full" ? "Compact" : "Expand";
  wikiCloseBtn.hidden = nextState === "tab";
  wikiInnerEl.inert = nextState === "tab";
  wikiSheetEl.classList.remove("is-collapsed", "is-tab", "is-peek", "is-full");
  wikiSheetEl.classList.add(`is-${nextState}`);
  if (wikiInnerEl) {
    wikiInnerEl.style.overflowY = nextState === "full" || nextState === "peek" ? "auto" : "hidden";
  }
}

// Places without an article: the sheet stays closed for them, and their card has no Wikipedia button
const withoutArticle = new Set();

function noArticle(rawTitle) {
  withoutArticle.add(rawTitle);
  for (const b of actionsEl?.querySelectorAll("[data-wiki]") || []) if (b.dataset.wiki === rawTitle) b.remove();
  setWikiSheetState("collapsed");
  return false;
}

// Asked before the card offers Wikipedia. Without an answer the button stays: pressing it tells what is wrong.
const articleChecks = new Map();
function hasArticle(rawTitle) {
  if (!articleChecks.has(rawTitle)) articleChecks.set(rawTitle, (async () => {
    try {
      const signal = AbortSignal.timeout(6000), article = await localizedArticle(rawTitle, "en", signal);
      if (!article) return article === null && wikiLanguageEl.value !== "en";
      const url = new URL("https://en.wikipedia.org/w/api.php");
      url.search = new URLSearchParams({ action: "query", titles: article.title, redirects: "1", prop: "pageprops", ppprop: "disambiguation", format: "json", origin: "*" });
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const page = Object.values((await response.json()).query?.pages || {})[0];
      return Boolean(page) && page.missing == null && page.invalid == null && page.pageprops?.disambiguation == null;
    } catch { articleChecks.delete(rawTitle); return true; }
  })());
  return articleChecks.get(rawTitle);
}

// The sheet opens once there is something to read. `asked`: someone pressed for it, so a failed connection is told.
// `switching`: another language for the open article, so the sheet stays and the way back with it.
async function openWikipediaArticle(rawTitle, { metaText = "", initialState = "peek", asked = false, switching = false } = {}) {
  if (!rawTitle || !wikiSheetEl) return false;
  if (!switching && withoutArticle.has(rawTitle)) return noArticle(rawTitle);
  wikiSubject = { rawTitle, metaText };
  const requested = wikiLanguageEl.value;
  let cleanTitle = /^[a-z]{2,3}:/i.test(rawTitle) ? "Wikipedia" : rawTitle;
  const myLock = ++wikiRequestLock;
  const show = () => {
    if (browserView && !browserView.full) placeViewer(true);
    if (wikiState === "collapsed") setWikiSheetState(initialState);
  };
  currentWikiTitle = cleanTitle;
  wikiTitleEl.textContent = cleanTitle;
  wikiMetaEl.textContent = metaText || "Wikipedia";
  wikiThumbEl.hidden = true;
  wikiBodyEl.replaceChildren(el("p", "", "Loading Wikipedia article…"));
  if (wikiState !== "collapsed") setWikiSheetState(initialState);
  if (wikiInnerEl) wikiInnerEl.scrollTop = 0;

  try {
    const signal = AbortSignal.timeout(8500);
    const article = await localizedArticle(rawTitle, requested, signal);
    if (myLock !== wikiRequestLock) return false;
    if (!switching && (article === undefined || (article === null && requested === "en"))) return noArticle(rawTitle);
    if (!article) {
      show(); // the language menu is in the sheet
      wikiBodyEl.replaceChildren(el("p", "", "This article is unavailable in the selected language."));
      return false;
    }
    cleanTitle = article.title;
    wikiInnerEl.lang = article.language;
    const apiHost = `https://${article.language}.wikipedia.org/w/api.php`;
    const url = new URL(apiHost);
    url.searchParams.set("action", "query");
    url.searchParams.set("titles", cleanTitle);
    url.searchParams.set("redirects", "1");
    url.searchParams.set("prop", "extracts|pageimages|info|pageprops");
    url.searchParams.set("explaintext", "1");
    url.searchParams.set("exsectionformat", "wiki");
    url.searchParams.set("inprop", "url");
    url.searchParams.set("ppprop", "disambiguation");
    url.searchParams.set("piprop", "thumbnail");
    url.searchParams.set("pithumbsize", "640");
    url.searchParams.set("format", "json");
    url.searchParams.set("origin", "*");

    const resp = await fetch(url, { signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    if (myLock !== wikiRequestLock) return false;

    const page = Object.values(data?.query?.pages || {})[0];
    const nothing = !page || page.missing != null || page.invalid != null || !page.extract?.trim();
    // A list of things that share the name is not about this place
    if (!switching && (nothing || page.pageprops?.disambiguation != null)) return noArticle(rawTitle);
    if (nothing) {
      wikiBodyEl.replaceChildren(el("p", "", `No Wikipedia entry found for "${cleanTitle}".`));
      return false;
    }

    currentWikiTitle = page.title || cleanTitle;
    wikiTitleEl.textContent = currentWikiTitle;
    if (page.thumbnail?.source) {
      wikiThumbEl.src = page.thumbnail.source;
      wikiThumbEl.alt = currentWikiTitle;
      wikiThumbEl.hidden = false;
    }

    const extract = stripPronunciation(page.extract || "");
    const frag = document.createDocumentFragment();
    for (const line of extract.split(/\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/^==\s+/.test(trimmed)) {
        const tag = trimmed.startsWith("===") ? "h4" : "h3";
        const heading = trimmed.replace(/^=+\s*/, "").replace(/\s*=+$/, "");
        if (/^(?:see also|references|external links|further reading|notes)$/i.test(heading)) continue;
        frag.append(el(tag, "", heading));
      } else {
        frag.append(el("p", "", trimmed));
      }
    }

    const extLink = el("a", "sw-wiki-ext", "Read full article on Wikipedia ↗");
    extLink.href = page.fullurl || `https://${article.language}.wikipedia.org/wiki/${encodeURIComponent(currentWikiTitle)}`;
    extLink.target = "_blank";
    extLink.rel = "noopener noreferrer";
    frag.append(extLink);

    wikiBodyEl.replaceChildren(frag);
    show();
    return true;
  } catch {
    if (myLock === wikiRequestLock && wikiState === "collapsed" && !asked) setWikiSheetState("collapsed");
    else if (myLock === wikiRequestLock) {
      show();
      wikiBodyEl.replaceChildren(el("p", "", "Wikipedia article unavailable right now."));
    }
    return false;
  }
}

async function findWikipediaNear(lat, lng, preferredName = "") {
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("list", "geosearch");
    url.searchParams.set("gscoord", `${lat}|${lng}`);
    url.searchParams.set("gsradius", "220");
    url.searchParams.set("gslimit", "10");
    url.searchParams.set("format", "json");
    url.searchParams.set("origin", "*");
    const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) return null;
    const list = (await resp.json())?.query?.geosearch || [];
    if (!list.length) return null;
    const pref = String(preferredName || "").trim().toLowerCase();
    if (pref && pref.length >= 3) {
      const exact = list.find(
        (x) => x.title.toLowerCase().includes(pref) || pref.includes(x.title.toLowerCase())
      );
      if (exact) return exact.title;
    }
    return list[0].dist <= 85 ? list[0].title : null;
  } catch {
    return null;
  }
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
  const solarDate = computeSolarUtcDate(currentDateIso, currentLocalHour, {
    zone: currentSelection?.zone,
    lng: currentSelection?.lng,
  });

  const arriving = Boolean(overlayEl?.classList.contains("is-arriving"));
  const activeWeather = arriving
    ? "sunny"
    : currentWeatherOverride === "auto"
      ? currentAutoAtmosphere
      : currentWeatherOverride;

  const sunElev = currentSelection ? sunAt(solarDate, currentSelection).height : 25;
  const needsWinterLightFloor = !userMovedSun && !currentSelection?.time && sunElev < 8;

  if (detailed) {
    const effectiveDate = needsWinterLightFloor
      ? computeSolarUtcDate("2027-03-20", 13.5, { zone: currentSelection?.zone, lng: currentSelection?.lng })
      : solarDate;
    detailed.environment(effectiveDate, currentSelection, activeWeather);
    return;
  }

  const look = autoTerrainSatelliteActive ? "satellite" : BASEMAP_STYLES[currentMapStyle] || "white";
  dress(view, look, regionalBuildings, arcModules).catch(() => {});

  // After dark the real sun would leave only murky grey, so the map keeps an even light
  const dark = needsWinterLightFloor || sunElev < 4;
  view.environment.lighting = dark
    ? { type: "virtual", directShadowsEnabled: !arriving && currentShadowsOn && !needsWinterLightFloor }
    : {
        type: "sun",
        date: solarDate,
        directShadowsEnabled: arriving ? false : currentShadowsOn,
        ambientOcclusionEnabled: true,
        cameraTrackingEnabled: false,
      };

  try {
    if (activeWeather === "rainy") {
      view.environment.weather = { type: "rainy", cloudCover: dark ? 0.2 : 0.75, precipitation: 0.52 };
    } else if (activeWeather === "snowy") {
      view.environment.weather = { type: "snowy", cloudCover: dark ? 0.2 : 0.82, precipitation: 0.6 };
    } else if (activeWeather === "foggy") {
      view.environment.weather = { type: "foggy", fogStrength: 0.34 };
    } else if (activeWeather === "cloudy") {
      view.environment.weather = { type: "cloudy", cloudCover: dark ? 0.3 : 0.68 };
    } else {
      view.environment.weather = { type: "sunny", cloudCover: 0.12 };
    }
  } catch {
    try {
      view.environment.weather = { type: "sunny", cloudCover: 0.1 };
    } catch {}
  }
}

function closePopovers() {
  if (stylePopoverEl) stylePopoverEl.hidden = true;
  if (viewPopoverEl) viewPopoverEl.hidden = true;
  if (styleBtnEl) styleBtnEl.classList.remove("is-active");
  if (viewBtnEl) viewBtnEl.classList.remove("is-active");
}

// ── In-City Search (without returning to the globe) ──
async function runInCitySearch(rawQuery) {
  const q = String(rawQuery || "").trim();
  if (!q) return;
  closePopovers();
  if (loadingEl) {
    loadingEl.textContent = `Locating "${q}"…`;
    loadingEl.hidden = false;
  }

  try {
    // 1. Check 167 curated landmarks first for instant exact height + coords
    const landmarks = await ensureLandmarks();
    const lmHit = landmarks.find((l) => l.name.toLowerCase() === q.toLowerCase());
    if (lmHit) {
      await openLocalCity({
        name: lmHit.name,
        building: lmHit.name,
        venue: lmHit.name,
        city: lmHit.city,
        country: lmHit.country,
        lat: lmHit.lat,
        lng: lmHit.lng,
        height: lmHit.height,
        coordPrecision: "building",
        date: currentDateIso,
        autoPeekWiki: true,
        onBack: onBackCallback,
        onOpenNearest: onOpenNearestCallback,
      });
      return;
    }

    // 2. Check 2027 events corpus by name or venue
    const events = await ensureEventsCorpus();
    const low = q.toLowerCase();
    const evHit = events.find(
      (e) =>
        e.name?.toLowerCase() === low ||
        e.venue?.toLowerCase() === low ||
        e.building?.toLowerCase() === low
    );
    if (evHit) {
      await openLocalCity({
        ...evHit,
        date: evHit.start || currentDateIso,
        autoPeekWiki: true,
        onBack: onBackCallback,
        onOpenNearest: onOpenNearestCallback,
      });
      return;
    }

    // 3. Wikipedia geocoordinated search (direct browser CORS)
    const sUrl = new URL("https://en.wikipedia.org/w/api.php");
    sUrl.searchParams.set("action", "query");
    sUrl.searchParams.set("generator", "search");
    sUrl.searchParams.set("gsrsearch", currentSelection?.city && !q.includes(",") ? `${q} ${currentSelection.city}` : q);
    sUrl.searchParams.set("gsrlimit", "6");
    sUrl.searchParams.set("prop", "coordinates");
    sUrl.searchParams.set("format", "json");
    sUrl.searchParams.set("origin", "*");

    let wikiHit = null;
    const tryWikiSearch = async (queryStr) => {
      sUrl.searchParams.set("gsrsearch", queryStr);
      const r = await fetch(sUrl, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) return null;
      const pages = Object.values((await r.json())?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
      return pages.find((p) => p.coordinates?.[0]);
    };

    if (currentSelection?.city && !q.toLowerCase().includes(currentSelection.city.toLowerCase())) {
      wikiHit = await tryWikiSearch(`${q} ${currentSelection.city}`);
    }
    if (!wikiHit) wikiHit = await tryWikiSearch(q);

    if (wikiHit?.coordinates?.[0]) {
      const c = wikiHit.coordinates[0];
      await openLocalCity({
        name: wikiHit.title,
        venue: wikiHit.title,
        building: wikiHit.title,
        lat: Number(c.lat),
        lng: Number(c.lon),
        coordPrecision: "building",
        date: currentDateIso,
        wikiTitle: wikiHit.title,
        autoPeekWiki: true,
        onBack: onBackCallback,
        onOpenNearest: onOpenNearestCallback,
      });
      return;
    }

    // 4. Fallback to Places / Nominatim resolver
    const resolved = await resolvePlace(q).catch(() => null);
    if (resolved && Number.isFinite(resolved.lat) && Number.isFinite(resolved.lng)) {
      await openLocalCity({
        name: resolved.name || q,
        city: resolved.name || "",
        country: resolved.country || "",
        lat: resolved.lat,
        lng: resolved.lng,
        coordPrecision: "site",
        date: currentDateIso,
        autoPeekWiki: true,
        onBack: onBackCallback,
        onOpenNearest: onOpenNearestCallback,
      });
      return;
    }
  } finally {
    if (loadingEl) loadingEl.hidden = true;
  }
}

// ── DOM Construction ──
function buildDom(hostContainer = document.body) {
  if (overlayEl) return overlayEl;
  ensureStylesheets();

  overlayEl = el("div", "sw-city-overlay");
  overlayEl.id = "local-city-stage";
  overlayEl.hidden = true;

  sceneContainerEl = el("div", "sw-city-scene");
  detailSceneEl = el("div", "sw-city-scene");
  detailSceneEl.hidden = true;
  loadingEl = el("div", "sw-city-loading", "Loading 3D buildings & solar shadows…");

  // Top HUD: Place / Building Card + optional side drawer slot
  const hudTop = el("div", "sw-city-hud-top");
  const card = el("div", "sw-city-card");

  const headerRow = el("div", "sw-city-header-row");
  const detailsBtn = el("button", "sw-city-back", "Details");
  detailsBtn.type = "button";
  const details = el("div", "sw-city-details");
  details.hidden = true;
  detailsBtn.setAttribute("aria-expanded", "false");
  detailsBtn.addEventListener("click", () => {
    details.hidden = !details.hidden;
    detailsBtn.textContent = details.hidden ? "Details" : "Less";
    detailsBtn.setAttribute("aria-expanded", String(!details.hidden));
  });
  const backBtn = el("button", "sw-city-back", "← Globe");
  backBtn.type = "button";
  backBtn.addEventListener("click", returnFromCity);
  headerRow.append(backBtn, detailsBtn);

  titleEl = el("h2", "sw-city-title", "");
  hierarchyEl = el("div", "sw-city-hierarchy", "");
  badgesEl = el("div", "sw-city-badges");
  weatherLineEl = el("div", "sw-city-weather-line", "");
  actionsEl = el("div", "sw-city-actions");

  details.append(hierarchyEl, badgesEl, weatherLineEl, actionsEl);
  card.append(headerRow, titleEl, details);
  sideSlotEl = el("div", "sw-city-side-slot");
  hudTop.append(card, sideSlotEl);

  // Draggable 3-State Wikipedia Article Sheet
  wikiSheetEl = el("aside", "sw-wiki-sheet is-collapsed");
  const wikiHandle = el("div", "sw-wiki-handle");
  const wikiKicker = el("span", "sw-wiki-kicker", "WIKIPEDIA");
  const wikiPill = el("div", "sw-wiki-pill");
  const wikiControls = el("div", "sw-wiki-head-controls");
  wikiLanguageEl = el("select", "sw-wiki-btn");
  wikiLanguageEl.setAttribute("aria-label", "Wikipedia language");
  wikiLanguageEl.append(new Option("English", "en"), new Option("ไทย", "th"));
  try { if (localStorage.getItem("sw-wiki-language") === "th") wikiLanguageEl.value = "th"; } catch {}
  wikiLanguageEl.addEventListener("change", () => {
    try { localStorage.setItem("sw-wiki-language", wikiLanguageEl.value); } catch {}
    if (wikiSubject) openWikipediaArticle(wikiSubject.rawTitle, {
      metaText: wikiSubject.metaText, initialState: wikiState === "full" ? "full" : "peek", switching: true,
    });
  });
  wikiExpandBtn = el("button", "sw-wiki-btn", "Expand");
  wikiExpandBtn.type = "button";
  wikiExpandBtn.onclick = () => setWikiSheetState(wikiState === "full" ? "peek" : "full");
  wikiCloseBtn = el("button", "sw-wiki-btn", "Hide");
  wikiCloseBtn.type = "button";
  wikiCloseBtn.onclick = () => setWikiSheetState("tab");
  wikiControls.append(wikiLanguageEl, wikiExpandBtn, wikiCloseBtn);
  wikiHandle.append(wikiKicker, wikiPill, wikiControls);

  // Capture only the handle. A drag must never turn into a second click.
  let drag = null;
  wikiHandle.addEventListener("pointerdown", e => {
    if (e.target.closest(".sw-wiki-head-controls") || e.button !== 0) return;
    wikiHandle.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, height: wikiSheetEl.offsetHeight };
    wikiSheetEl.classList.add("is-dragging");
  });
  wikiHandle.addEventListener("pointermove", e => {
    if (!drag || !wikiHandle.hasPointerCapture(e.pointerId)) return;
    wikiSheetEl.style.height = Math.max(38, drag.height + drag.y - e.clientY) + "px";
  });
  wikiHandle.addEventListener("pointercancel", () => {
    drag = null;
    wikiSheetEl.classList.remove("is-dragging");
    wikiSheetEl.style.height = "";
  });
  wikiHandle.addEventListener("pointerup", e => {
    if (!drag || !wikiHandle.hasPointerCapture(e.pointerId)) return;
    const delta = drag.y - e.clientY;
    drag = null;
    wikiSheetEl.classList.remove("is-dragging");
    wikiSheetEl.style.height = "";
    const states = ["tab", "peek", "full"];
    const direction = Math.abs(delta) < 5 ? (wikiState === "full" ? -1 : 1) : Math.sign(delta);
    setWikiSheetState(states[Math.max(0, Math.min(2, states.indexOf(wikiState) + direction))]);
  });

  wikiInnerEl = el("div", "sw-wiki-inner");
  wikiTitleEl = el("h3", "sw-wiki-title", "");
  wikiMetaEl = el("div", "sw-wiki-meta", "");
  wikiThumbEl = document.createElement("img");
  wikiThumbEl.className = "sw-wiki-thumb";
  wikiThumbEl.hidden = true;
  wikiThumbEl.loading = "lazy";
  wikiThumbEl.addEventListener("error", () => {
    wikiThumbEl.hidden = true;
  });
  wikiBodyEl = el("div", "sw-wiki-body");
  wikiInnerEl.append(wikiTitleEl, wikiMetaEl, wikiThumbEl, wikiBodyEl);
  wikiSheetEl.append(wikiHandle, wikiInnerEl);

  // Bottom Control Bar
  const envBar = el("div", "sw-city-env-bar");

  // 1. In-city search form
  const searchForm = el("form", "sw-city-search-form");
  citySearchInputEl = el("input", "sw-city-search-input");
  citySearchInputEl.type = "search";
  citySearchInputEl.placeholder = "Search building, landmark, city…";
  citySearchInputEl.autocomplete = "off";
  citySearchInputEl.spellcheck = false;
  const searchGoBtn = el("button", "sw-city-search-go", "Go");
  searchGoBtn.type = "submit";
  searchForm.append(citySearchInputEl, searchGoBtn);
  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    runInCitySearch(citySearchInputEl.value);
  });

  // 2. 167-Landmark Tour stepper
  const tourGroup = el("div", "sw-city-tour-group");
  const tourPrevBtn = el("button", "sw-tour-btn", "‹");
  tourPrevBtn.type = "button";
  tourPrevBtn.title = "Previous world landmark (←)";
  tourLabelEl = el("button", "sw-tour-label", "Tour (167)");
  tourLabelEl.type = "button";
  tourLabelEl.title = "Start or advance 167-landmark 3D tour";
  const tourNextBtn = el("button", "sw-tour-btn", "›");
  tourNextBtn.type = "button";
  tourNextBtn.title = "Next world landmark (→)";
  tourPrevBtn.addEventListener("click", () => stepLandmarkTour(-1));
  tourLabelEl.addEventListener("click", () => stepLandmarkTour(1));
  tourNextBtn.addEventListener("click", () => stepLandmarkTour(1));
  tourGroup.append(tourPrevBtn, tourLabelEl, tourNextBtn);

  // 3. Full 24h Sun scrubber
  const sunGroup = el("label", "sw-env-group");
  sunGroup.append(el("span", "", "Sun"));
  sunSliderEl = el("input", "sw-env-slider");
  sunSliderEl.type = "range";
  sunSliderEl.min = "0";
  sunSliderEl.max = "23.75";
  sunSliderEl.step = "0.25";
  sunSliderEl.value = String(currentLocalHour);
  sunLabelEl = el("span", "", formatHour12(currentLocalHour));
  sunSliderEl.addEventListener("input", () => {
    userMovedSun = true;
    currentLocalHour = Number(sunSliderEl.value);
    sunLabelEl.textContent = formatHour12(currentLocalHour);
    applyEnvironment();
  });
  sunGroup.append(sunSliderEl, sunLabelEl);

  // 4. Weather / Atmosphere selector
  const weatherGroup = el("label", "sw-env-group");
  weatherSelectEl = el("select", "sw-env-select");
  weatherSelectEl.setAttribute("aria-label", "Atmosphere");
  for (const [val, label] of [
    ["auto", "Weather · Auto"],
    ["sunny", "Sky · Clear"],
    ["cloudy", "Sky · Overcast"],
    ["rainy", "Sky · Rain"],
    ["snowy", "Sky · Snow"],
    ["foggy", "Sky · Fog"],
  ]) {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = label;
    weatherSelectEl.append(opt);
  }
  weatherSelectEl.addEventListener("change", () => {
    currentWeatherOverride = weatherSelectEl.value;
    applyEnvironment();
  });
  weatherGroup.append(weatherSelectEl);

  // 5. Map Style Popover (Detailed / White / Streets / Satellite)
  const styleWrap = el("div", "sw-popover-wrap");
  styleBtnEl = el("button", "sw-dock-btn", "Map Style");
  styleBtnEl.type = "button";
  stylePopoverEl = el("div", "sw-popover");
  stylePopoverEl.hidden = true;
  stylePopoverEl.append(el("h4", "sw-popover-heading", "BASEMAP STYLE"));
  const styleGrid = el("div", "sw-style-grid");
  for (const [key, label] of [
    ["detailed", "Detailed"],
    ["light", "White"],
    ["streets", "Streets"],
    ["satellite", "Satellite"],
  ]) {
    const b = el("button", `sw-style-choice${key === currentMapStyle ? " is-active" : ""}`, label);
    b.type = "button";
    b.dataset.style = key;
    b.addEventListener("click", () => {
      currentMapStyle = key;
      for (const node of styleGrid.querySelectorAll(".sw-style-choice")) {
        node.classList.toggle("is-active", node === b);
      }
      autoTerrainSatelliteActive = false;
      if (detailed || key === "detailed") reopenHere();
      else applyEnvironment();
    });
    styleGrid.append(b);
  }
  stylePopoverEl.append(styleGrid);
  styleBtnEl.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = stylePopoverEl.hidden;
    closePopovers();
    stylePopoverEl.hidden = !open;
    styleBtnEl.classList.toggle("is-active", open);
  });
  stylePopoverEl.addEventListener("click", (e) => e.stopPropagation());
  styleWrap.append(styleBtnEl, stylePopoverEl);

  // 6. Camera & Layers Popover (Zoom / Tilt / Bearing, 3D Buildings, Shadows, Pins, Save Camera)
  const viewWrap = el("div", "sw-popover-wrap");
  viewBtnEl = el("button", "sw-dock-btn", "Camera");
  viewBtnEl.type = "button";
  viewPopoverEl = el("div", "sw-popover");
  viewPopoverEl.hidden = true;
  viewPopoverEl.append(el("h4", "sw-popover-heading", "CAMERA & LAYERS"));

  const mkCamSlider = (label, min, max, initial, unit, onInput) => {
    const wrap = el("label", "sw-cam-field");
    const head = el("div", "sw-cam-field-head");
    const valSpan = el("span", "sw-cam-field-val", `${initial}${unit}`);
    head.append(el("span", "", label), valSpan);
    const input = el("input", "sw-cam-range");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = "1";
    input.value = String(initial);
    input.addEventListener("input", () => {
      valSpan.textContent = `${input.value}${unit}`;
      onInput(Number(input.value));
    });
    wrap.append(head, input);
    return { wrap, input, valSpan };
  };

  const zCtrl = mkCamSlider("Zoom", 2, 21, 18, "", (v) => view?.goTo({ zoom: v }, { duration: 220 }).catch(() => {}));
  const tCtrl = mkCamSlider("Tilt", 0, 82, 58, "°", (v) => view?.goTo({ tilt: v }, { duration: 220 }).catch(() => {}));
  const bCtrl = mkCamSlider("Turn", 0, 359, 18, "°", (v) => view?.goTo({ heading: v }, { duration: 220 }).catch(() => {}));
  zoomRangeEl = zCtrl.input;
  zoomValEl = zCtrl.valSpan;
  tiltRangeEl = tCtrl.input;
  tiltValEl = tCtrl.valSpan;
  bearingRangeEl = bCtrl.input;
  bearingValEl = bCtrl.valSpan;

  const togglesBox = el("div", "sw-cam-toggles");

  const bldgToggle = el("label", "sw-cam-toggle");
  buildingsCheckEl = document.createElement("input");
  buildingsCheckEl.type = "checkbox";
  buildingsCheckEl.checked = currentBuildingsOn;
  buildingsCheckEl.addEventListener("change", () => {
    currentBuildingsOn = buildingsCheckEl.checked;
    if (buildingsLayer) buildingsLayer.visible = currentBuildingsOn;
  });
  bldgToggle.append(buildingsCheckEl, el("span", "", "3D Buildings"));

  const shadowToggle = el("label", "sw-cam-toggle");
  shadowCheckEl = document.createElement("input");
  shadowCheckEl.type = "checkbox";
  shadowCheckEl.checked = currentShadowsOn;
  shadowCheckEl.addEventListener("change", () => {
    currentShadowsOn = shadowCheckEl.checked;
    applyEnvironment();
  });
  shadowToggle.append(shadowCheckEl, el("span", "", "Solar Shadows"));

  const pinsToggle = el("label", "sw-cam-toggle");
  pinsCheckEl = document.createElement("input");
  pinsCheckEl.type = "checkbox";
  pinsCheckEl.checked = currentPinsOn;
  pinsCheckEl.addEventListener("change", () => {
    currentPinsOn = pinsCheckEl.checked;
    if (pinsLayer) pinsLayer.visible = currentPinsOn;
  });
  pinsToggle.append(pinsCheckEl, el("span", "", "Event & Place Pins"));

  togglesBox.append(bldgToggle, shadowToggle, pinsToggle);

  const angles = el("div", "sw-cam-actions sw-cam-angles");
  const reverse = el("button", "sw-place-btn sw-place-btn-ghost", "Reverse angle");
  const skyline = el("button", "sw-place-btn sw-place-btn-ghost", "Skyline");
  reverse.type = skyline.type = "button";
  reverse.onclick = () => {
    if (detailed) detailed.setCamera(reverseOrbit(detailed.getCamera()));
    else if (view) view.goTo({ heading: (view.camera.heading + 180) % 360 }, { duration: 700 }).catch(() => {});
  };
  skyline.onclick = () => {
    if (!detailed || !currentSelection) return;
    const pose = framing(currentSelection);
    const facing = currentSelection.skyline;
    if (facing != null) detailed.setCamera({ ...pose, facing, rise: Math.min(.19, pose.rise) });
  };
  angles.append(reverse, skyline);
  const camActions = el("div", "sw-cam-actions");
  saveCamBtnEl = el("button", "sw-place-btn", "Save View");
  saveCamBtnEl.type = "button";
  saveCamBtnEl.addEventListener("click", () => {
    saveCurrentPlaceCamera();
    updateRecall();
  });

  const resetCamBtn = el("button", "sw-place-btn sw-place-btn-ghost", "Reset");
  resetCamBtn.type = "button";
  resetCamBtn.addEventListener("click", () => { resetPlaceCamera(); updateRecall(); });
  camActions.append(saveCamBtnEl, resetCamBtn);

  const returnBtn = el("button", "sw-place-btn sw-place-btn-ghost", "Recall");
  returnBtn.type = "button";
  returnBtn.onclick = () => {
    if (!currentSelection) return;
    const { orbit, eye } = savedViews(currentSelection);
    if (detailed) detailed.setCamera(orbit || (eye ? detailFromEye(eye, currentSelection) : framing(currentSelection)));
    else view?.goTo(eye || regionalFraming(orbit || framing(currentSelection))).catch(() => {});
  };
  function updateRecall() {
    const saved = savedViews(currentSelection);
    const hasSave = !!(saved.eye || saved.orbit);
    returnBtn.disabled = !hasSave;
    returnBtn.title = hasSave ? "Return to your saved camera" : "No saved camera for this place";
  }
  camActions.insertBefore(returnBtn, resetCamBtn);
  viewPopoverEl.append(zCtrl.wrap, tCtrl.wrap, bCtrl.wrap, togglesBox, angles, camActions);
  viewBtnEl.addEventListener("click", (e) => {
    e.stopPropagation();
    updateRecall();
    skyline.hidden = !detailed || currentSelection.skyline == null;
    viewPopoverEl.querySelector("h4").textContent = detailed ? "CAMERA" : "CAMERA & LAYERS";
    const open = viewPopoverEl.hidden;
    closePopovers();
    viewPopoverEl.hidden = !open;
    viewBtnEl.classList.toggle("is-active", open);
  });
  viewPopoverEl.addEventListener("click", (e) => e.stopPropagation());
  viewWrap.append(viewBtnEl, viewPopoverEl);

  envBar.append(searchForm, tourGroup, sunGroup, weatherGroup, styleWrap, viewWrap);
  const cancel = el("button", "sw-city-back sw-city-cancel", "← Globe");
  cancel.type = "button";
  cancel.addEventListener("click", () => closeLocalCity());
  const dock = el("div", "sw-city-dock");
  dock.append(wikiSheetEl, envBar);
  overlayEl.append(sceneContainerEl, detailSceneEl, hudTop, dock, loadingEl, cancel);
  hostContainer.append(overlayEl);

  document.addEventListener("click", () => closePopovers());

  document.addEventListener("keydown", (e) => {
    if (!isFullCityOpen()) return;
    if (e.key === "Escape") {
      if (isTypingInTextField(document.activeElement)) {
        document.activeElement.blur();
        return;
      }
      if ((stylePopoverEl && !stylePopoverEl.hidden) || (viewPopoverEl && !viewPopoverEl.hidden)) {
        e.stopPropagation();
        closePopovers();
        return;
      }
      if (wikiState === "full") {
        e.stopPropagation();
        setWikiSheetState("peek");
        return;
      }
      if (wikiState === "peek") {
        e.stopPropagation();
        setWikiSheetState("tab");
        return;
      }
      e.stopPropagation();
      returnFromCity();
      return;
    }

    if (overlayEl.classList.contains("is-arriving")) return;
    if (!isTypingInTextField(document.activeElement) && !document.activeElement?.matches("select, input[type=range]")) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepLandmarkTour(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepLandmarkTour(1);
      }
    }
  });

  ensureLandmarks();
  return overlayEl;
}

// ── SceneView Initialization (Open 3D Buildings + 0-Paris-flash initial camera) ──
let preparation = 0;
export async function prepareCity(at, selected = false) {
  ensureStylesheets();
  const turn = ++preparation;
  ensureLandmarks().catch(() => {});
  if (currentMapStyle === "detailed") {
    // A location guess may warm static data, never a second WebGL context.
    // On a selected place, prepare the actual renderer and its street tiles.
    if (selected && (navigator.deviceMemory ?? 8) > 4 && !/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      const place = await detailedAt(at);
      if (turn !== preparation || isLocalCityOpen() || document.hidden) return;
      if (place) {
        const target = { ...at, coordPrecision: at.name ? "site" : "city" };
        target.landmark = landmarkFor(target, await ensureLandmarks());
        target.outlook = outlookIn(target, await ensureCityViews(), place);
        if (turn !== preparation || isLocalCityOpen() || document.hidden) return;
        const { eye, orbit } = savedViews(target);
        stageDetailed(place, orbit || (eye ? detailFromEye(eye, target) : framing(target)));
        return;
      }
    } else if (await prepareDetailed(at)) return;
  }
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

  footprintLayer = new GraphicsLayer({ title: "Building footprints" });
  pinsLayer = new GraphicsLayer({
    title: "Nearby pins",
    elevationInfo: { mode: "relative-to-scene" },
    visible: currentPinsOn,
  });

  const initialSolarDate = computeSolarUtcDate(currentDateIso, currentLocalHour, {
    zone: currentSelection?.zone,
    lng: initialLng,
  });
  const initialElev = sunAt(initialSolarDate, { lat: initialLat, lng: initialLng }).height;
  const initialLighting =
    !userMovedSun && !currentSelection?.time && initialElev < 8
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

  createdView.highlightOptions = {
    color: [230, 57, 70],
    haloColor: [230, 57, 70],
    haloOpacity: 0.92,
    fillOpacity: 0.82,
  };
  createdView.popup.autoOpenEnabled = false;

  try {
    await createdView.when();
    await scene.when();
  } catch (err) {
    createdView.destroy();
    throw err;
  }

  view = createdView;
  const legacyOsmBuildings = scene.allLayers.find((l) => l.title === "OpenStreetMap 3D Buildings") || null;

  // Upgrade to Esri's actively updated Open 3D Buildings SceneLayer (c444b24b184c4523a5dc96248bfea4e1),
  // falling back cleanly to legacyOsmBuildings if the portal service cannot be reached.
  try {
    const open3d = new SceneLayer({
      portalItem: { id: OPEN_3D_BUILDINGS_ID },
      outFields: ["*"],
      popupEnabled: false,
      visible: currentBuildingsOn,
    });
    scene.add(open3d);
    // The regional view can already fly while the upgraded building layer loads.
    buildingsLayer = legacyOsmBuildings;
    regionalBuildings = [legacyOsmBuildings, open3d];
    open3d.when().then(() => {
      open3d.visible = buildingsLayer?.visible ?? currentBuildingsOn;
      buildingsLayer = open3d;
      if (legacyOsmBuildings) legacyOsmBuildings.visible = false;
    }).catch(() => {
      scene.remove(open3d);
      if (legacyOsmBuildings) legacyOsmBuildings.popupEnabled = false;
    });
  } catch {
    buildingsLayer = legacyOsmBuildings;
    regionalBuildings = [legacyOsmBuildings];
    if (buildingsLayer) {
      buildingsLayer.popupEnabled = false;
      buildingsLayer.visible = currentBuildingsOn;
    }
  }

  scene.add(footprintLayer);
  scene.add(pinsLayer);

  // Sync camera sliders as user navigates
  view.watch("camera", (cam) => {
    if (!cam) return;
    const z = Math.round(view.zoom || 17);
    if (zoomRangeEl && document.activeElement !== zoomRangeEl) {
      zoomRangeEl.value = String(z);
      zoomValEl.textContent = String(z);
    }
    const tilt = Math.round(cam.tilt || 0);
    if (tiltRangeEl && document.activeElement !== tiltRangeEl) {
      tiltRangeEl.value = String(tilt);
      tiltValEl.textContent = `${tilt}°`;
    }
    const heading = ((Math.round(cam.heading || 0) % 360) + 360) % 360;
    if (bearingRangeEl && document.activeElement !== bearingRangeEl) {
      bearingRangeEl.value = String(heading);
      bearingValEl.textContent = `${heading}°`;
    }
  });

  // Click handler: 1) Skyline Event/Place Pins, 2) Any 3D Building -> OSM + Wikipedia Inspector
  view.on("click", async (event) => {
    closePopovers();
    const includeLayers = [pinsLayer, buildingsLayer].filter(Boolean);
    if (!includeLayers.length) return;

    const hit = await view.hitTest(event, { include: includeLayers });
    const results = hit.results || [];

    // 1. Check if a nearby event or place skyline pin was clicked
    const pinHit = results.find((r) => r.graphic?.layer === pinsLayer && r.graphic?.attributes?.pinKind);
    if (pinHit) {
      const a = pinHit.graphic.attributes;
      await openLocalCity({
        id: a.id,
        name: a.name,
        venue: a.venue || (a.pinKind === "place" ? a.name : ""),
        building: a.building || "",
        room: a.room || "",
        city: a.city || currentSelection?.city || "",
        country: a.country || currentSelection?.country || "",
        lat: a.lat,
        lng: a.lng,
        coordPrecision: a.coordPrecision || "building",
        date: a.start || currentDateIso,
        time: a.time || "",
        zone: a.zone || currentSelection?.zone || "",
        source: a.source || "",
        autoPeekWiki: a.pinKind === "place",
        onBack: onBackCallback,
        onOpenNearest: onOpenNearestCallback,
      });
      return;
    }

    // 2. Check if a 3D building mesh was clicked -> inspect OSM attributes & Wikipedia
    const bldgHits = results.filter((r) => r.graphic?.layer === buildingsLayer);
    if (bldgHits.length) {
      await inspectClickedBuilding(bldgHits[0]);
    }
  });

  return view;
}

// ── Click-Any-Building Inspector (Open 3D Buildings attributes + Nominatim /lookup + Wikipedia) ──
async function inspectClickedBuilding(bldgHit) {
  if (!view || !buildingsLayer) return;
  const oid = bldgHit.graphic.getObjectId();
  if (oid == null) return;

  if (activeHighlight) {
    activeHighlight.remove();
    activeHighlight = null;
  }
  const lv = await view.whenLayerView(buildingsLayer);
  activeHighlight = lv.highlight([oid]);

  const mp = bldgHit.mapPoint;
  const clickLat = mp?.latitude ?? currentSelection?.lat;
  const clickLng = mp?.longitude ?? currentSelection?.lng;

  let attrs = { ...(bldgHit.graphic.attributes || {}) };
  if (attrs.height == null && attrs.OSMID == null && typeof buildingsLayer.queryFeatures === "function") {
    try {
      const fs = await buildingsLayer.queryFeatures({
        objectIds: [oid],
        outFields: ["*"],
        returnGeometry: false,
      });
      if (fs?.features?.[0]?.attributes) {
        attrs = { ...attrs, ...fs.features[0].attributes };
      }
    } catch {}
  }

  const rawName = String(attrs.name || "").trim();
  const heightM = Number(attrs.height);
  const levels = Number(attrs.building_levels);
  const osmId = attrs.OSMID ? String(attrs.OSMID).trim() : "";
  const osmTypeRaw = String(attrs.OSMType || "").trim().toLowerCase();
  const rawBldgTag = String(attrs.building || "").trim();
  const bldgType =
    rawBldgTag && !/^(?:yes|unknown|none|null|undefined|true)$/i.test(rawBldgTag)
      ? rawBldgTag.replace(/_/g, " ")
      : "";

  // Show immediate feedback from 3D tile attributes while Nominatim/Wikipedia enriches
  updateCard(
    {
      ...currentSelection,
      name: rawName || (bldgType ? `${bldgType[0].toUpperCase()}${bldgType.slice(1)} Building` : "Inspecting 3D Building…"),
      venue: rawName || "",
      building: "",
      room: "",
      floor: "",
      lat: clickLat,
      lng: clickLng,
      coordPrecision: "building",
      osmBadge: osmId ? `OSM #${osmId}` : attrs.source || null,
    },
    {
      found: true,
      nameMatched: true,
      height: Number.isFinite(heightM) && heightM > 0 ? heightM : null,
      levels: Number.isFinite(levels) && levels > 0 ? levels : null,
    },
    null,
    { keepWeatherLine: true }
  );

  // Enrich from Nominatim /lookup (or /reverse fallback) via direct browser CORS
  let osmDetails = null;
  const cacheKey = osmId ? `osm:${osmTypeRaw}:${osmId}` : `rev:${clickLat?.toFixed(5)},${clickLng?.toFixed(5)}`;
  if (osmLookupCache.has(cacheKey)) {
    osmDetails = osmLookupCache.get(cacheKey);
  } else {
    try {
      if (osmId && /^\d+$/.test(osmId)) {
        const prefixes =
          osmTypeRaw.startsWith("r") ? ["R", "W"] : osmTypeRaw.startsWith("n") ? ["N", "W"] : ["W", "R"];
        const idsParam = prefixes.map((p) => `${p}${osmId}`).join(",");
        const u = `https://nominatim.openstreetmap.org/lookup?osm_ids=${idsParam}&format=json&extratags=1&addressdetails=1&accept-language=en`;
        const r = await fetch(u, { signal: AbortSignal.timeout(4500) });
        if (r.ok) {
          const arr = await r.json();
          if (arr?.[0]) osmDetails = arr[0];
        }
      }
      if (!osmDetails && Number.isFinite(clickLat) && Number.isFinite(clickLng)) {
        const u = `https://nominatim.openstreetmap.org/reverse?lat=${clickLat}&lon=${clickLng}&zoom=18&format=json&extratags=1&addressdetails=1&accept-language=en`;
        const r = await fetch(u, { signal: AbortSignal.timeout(4500) });
        if (r.ok) osmDetails = await r.json();
      }
      if (osmDetails) osmLookupCache.set(cacheKey, osmDetails);
    } catch {}
  }

  const tags = osmDetails?.extratags || {};
  const addr = osmDetails?.address || {};
  const resolvedName =
    rawName ||
    osmDetails?.name ||
    addr.amenity ||
    addr.building ||
    addr.tourism ||
    addr.historic ||
    [addr.house_number, addr.road].filter(Boolean).join(" ") ||
    osmDetails?.display_name?.split(",")[0]?.trim() ||
    "Selected 3D Building";

  const streetLine = [
    [addr.house_number, addr.road].filter(Boolean).join(" "),
    addr.suburb || addr.neighbourhood || addr.quarter || "",
    addr.city || addr.town || addr.municipality || currentSelection?.city || "",
    addr.country || currentSelection?.country || "",
  ]
    .filter(Boolean)
    .filter((v, i, a) => v !== resolvedName && a.indexOf(v) === i)
    .join(" › ");

  const tagHeight = tags.height ? parseFloat(String(tags.height).replace(/[^\d.]/g, "")) : null;
  const tagLevels = tags["building:levels"] ? parseInt(tags["building:levels"], 10) : null;
  const finalHeight = Number.isFinite(heightM) && heightM > 0 ? heightM : tagHeight;
  const finalLevels = Number.isFinite(levels) && levels > 0 ? levels : tagLevels;

  const osmUrl =
    osmDetails?.osm_type && osmDetails?.osm_id
      ? `https://www.openstreetmap.org/${osmDetails.osm_type}/${osmDetails.osm_id}`
      : osmId && /^\d+$/.test(osmId)
        ? `https://www.openstreetmap.org/way/${osmId}`
        : null;

  let wikiTitle = tags.wikipedia || null;
  if (!wikiTitle && Number.isFinite(clickLat) && Number.isFinite(clickLng)) {
    wikiTitle = await findWikipediaNear(clickLat, clickLng, rawName || osmDetails?.name || "");
  }

  const inspectedSel = {
    ...currentSelection,
    name: resolvedName,
    landmark: null,
    address: streetLine,
    venue: "",
    building: "",
    room: "",
    floor: "",
    lat: clickLat,
    lng: clickLng,
    coordPrecision: "building",
    source: osmUrl,
    wikiTitle,
    osmBadge: [
      bldgType ? bldgType : null,
      tags.architect ? `Arch. ${tags.architect.split(";")[0]}` : null,
      tags.start_date ? `Built ${tags.start_date}` : null,
    ]
      .filter(Boolean)
      .join(" · ") || (osmId ? `OSM #${osmId}` : null),
  };

  updateCard(
    inspectedSel,
    {
      found: true,
      nameMatched: true,
      height: finalHeight,
      levels: finalLevels,
    },
    null,
    { keepWeatherLine: true }
  );

  if (wikiTitle) {
    const metaBits = [
      finalHeight ? `${Math.round(finalHeight)} m` : null,
      finalLevels ? `${finalLevels} floors` : null,
      addr.city || currentSelection?.city || null,
    ].filter(Boolean);
    openWikipediaArticle(wikiTitle, { metaText: metaBits.join(" · "), initialState: "peek" });
  }
}

function renderMultiPolygonFootprint(rings, pathCoords = null) {
  if (!footprintLayer || !arcModules) return;
  footprintLayer.removeAll();

  const { Graphic, Polygon, Polyline } = arcModules;
  if (Array.isArray(rings) && rings.length) {
    const polygon = new Polygon({
      rings,
      spatialReference: { wkid: 4326 },
    });

    const outlineGraphic = new Graphic({
      geometry: polygon,
      symbol: {
        type: "simple-fill",
        color: [230, 57, 70, 0.14],
        outline: {
          color: [230, 57, 70, 0.95],
          width: 2.2,
        },
      },
    });
    footprintLayer.add(outlineGraphic);
  }

  if (Polyline && Array.isArray(pathCoords) && pathCoords.length >= 2) {
    const polyline = new Polyline({
      paths: [pathCoords],
      spatialReference: { wkid: 4326 },
    });
    footprintLayer.add(
      new Graphic({
        geometry: polyline,
        symbol: {
          type: "simple-line",
          color: [178, 34, 48, 0.86],
          width: 1.8,
        },
      })
    );
  }
}

// ── Nearby 2027 Events & Open Places 3D Skyline Pins (#12) ──
async function populateNearbySkylinePins(sel, token) {
  if (!pinsLayer || !arcModules) return;
  pinsLayer.removeAll();
  if (!Number.isFinite(sel?.lat) || !Number.isFinite(sel?.lng)) return;

  const { Graphic, Point } = arcModules;
  const pins = [];
  const seenKeys = new Set([`${sel.lat.toFixed(4)},${sel.lng.toFixed(4)}`]);

  // 1. Caller-supplied pins if provided
  if (Array.isArray(sel.nearby)) {
    for (const item of sel.nearby.slice(0, 20)) {
      const pLat = Number(item.lat);
      const pLng = Number(item.lng);
      if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;
      const ck = `${pLat.toFixed(4)},${pLng.toFixed(4)}`;
      if (seenKeys.has(ck)) continue;
      seenKeys.add(ck);
      pins.push({
        pinKind: item.kind === "event" ? "event" : "place",
        ...item,
        lat: pLat,
        lng: pLng,
      });
    }
  }

  // 2. Nearby 2027 Events within 22 km (prioritizing sub-city venue pins & dates close to currentDateIso)
  const [allEvents, nearestPlaces] = await Promise.all([
    ensureEventsCorpus(),
    pins.length < 14
      ? queryNearest({ lat: sel.lat, lng: sel.lng, radiusMeters: 9000, openOnly: true }).catch(() => ({ items: [] }))
      : Promise.resolve({ items: [] }),
  ]);

  if (token !== requestToken || !isLocalCityOpen()) return;

  const targetMs = Date.parse(`${currentDateIso}T00:00:00Z`) || Date.parse("2027-01-01T00:00:00Z");
  const targetDayIdx = dayIndex(currentDateIso);
  const nearbyEvents = allEvents
    .filter((e) => !e.parentId && e.id !== sel.id && Number.isFinite(e.lat) && Number.isFinite(e.lng))
    .map((e) => {
      const km = haversineKm(sel.lat, sel.lng, e.lat, e.lng);
      const sMs = Date.parse(`${e.start}T00:00:00Z`) || targetMs;
      const eMs = Date.parse(`${e.end || e.start}T00:00:00Z`) || sMs;
      const daysAway = targetMs >= sMs && targetMs <= eMs ? 0 : Math.min(Math.abs(targetMs - sMs), Math.abs(targetMs - eMs)) / 86400000;
      return { e, km, daysAway, rScore: dayRankScore(e, targetDayIdx) };
    })
    .filter(({ km, daysAway }) => km > 0.04 && km <= 22 && daysAway <= 28)
    .sort((a, b) => {
      const aUtility = a.rScore - a.daysAway * 0.9 - a.km * 0.7 + (a.e.coordPrecision !== "city" ? 8 : 0);
      const bUtility = b.rScore - b.daysAway * 0.9 - b.km * 0.7 + (b.e.coordPrecision !== "city" ? 8 : 0);
      return bUtility - aUtility;
    })
    .slice(0, 14);

  for (const { e, daysAway } of nearbyEvents) {
    const ck = `${e.lat.toFixed(4)},${e.lng.toFixed(4)}`;
    if (seenKeys.has(ck)) continue;
    seenKeys.add(ck);
    const dateSuffix = daysAway > 0 ? ` · ${formatPlainMonthDay(e.start)}` : "";
    pins.push({
      pinKind: "event",
      id: e.id,
      name: e.name,
      pinLabel: `${e.name.length > 22 ? `${e.name.slice(0, 21)}…` : e.name}${dateSuffix}`,
      venue: e.venue || "",
      building: e.building || "",
      room: e.room || "",
      city: e.city || "",
      country: e.country || "",
      lat: e.lat,
      lng: e.lng,
      coordPrecision: e.coordPrecision,
      start: e.start,
      time: e.time || "",
      zone: e.zone || "",
      source: e.source || "",
    });
  }

  for (const p of (nearestPlaces?.items || []).slice(0, 12)) {
    const pLat = Number(p.lat);
    const pLng = Number(p.lng);
    if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;
    const ck = `${pLat.toFixed(4)},${pLng.toFixed(4)}`;
    if (seenKeys.has(ck)) continue;
    seenKeys.add(ck);
    pins.push({
      pinKind: "place",
      id: p.id || p.name,
      name: p.name,
      venue: p.name,
      city: p.city || sel.city || "",
      country: sel.country || "",
      lat: pLat,
      lng: pLng,
      coordPrecision: "building",
    });
  }

  // Enforce >=180m minimum spacing between skyline labels so neighbouring buildings never cover each other's names,
  // and stagger callout screen height (24px vs 42px) whenever two pins sit within 480m.
  const placedCoords = [{ lat: sel.lat, lng: sel.lng }];
  const declutteredPins = [];
  for (const cand of pins) {
    if (declutteredPins.length >= 18) break;
    const tooClose = placedCoords.some((p) => haversineKm(p.lat, p.lng, cand.lat, cand.lng) < 0.18);
    if (tooClose) continue;
    const nearExisting = placedCoords.some((p) => haversineKm(p.lat, p.lng, cand.lat, cand.lng) < 0.48);
    cand._calloutScreenLen = nearExisting && declutteredPins.length % 2 === 1 ? 42 : 24;
    placedCoords.push({ lat: cand.lat, lng: cand.lng });
    declutteredPins.push(cand);
  }

  for (const pin of declutteredPins) {
    const isEvent = pin.pinKind === "event";
    const shortLabel = pin.pinLabel || (pin.name.length > 26 ? `${pin.name.slice(0, 25)}…` : pin.name);
    const pt = new Point({
      longitude: pin.lng,
      latitude: pin.lat,
      z: 18,
      spatialReference: { wkid: 4326 },
    });

    // Crisp porcelain/crimson or slate marker dot + zero-halo Raleway pill tag
    pinsLayer.add(
      new Graphic({
        geometry: pt,
        attributes: pin,
        symbol: {
          type: "point-3d",
          symbolLayers: [
            {
              type: "icon",
              size: 9,
              resource: { primitive: "circle" },
              material: { color: isEvent ? [214, 45, 58, 0.96] : [24, 34, 48, 0.92] },
              outline: { color: [255, 255, 255, 0.95], size: 1.5 },
            },
            {
              type: "text",
              text: shortLabel,
              material: { color: isEvent ? [154, 24, 36, 1] : [24, 34, 48, 0.94] },
              background: { color: [248, 250, 253, 0.92] },
              halo: { size: 0 },
              font: {
                family: "Raleway, Helvetica Neue, Arial, sans-serif",
                size: 10,
                weight: "normal",
              },
              verticalAlignment: "bottom",
              horizontalAlignment: "center",
            },
          ],
          verticalOffset: {
            screenLength: pin._calloutScreenLen || 24,
            maxWorldLength: 140,
            minWorldLength: 16,
          },
          callout: {
            type: "line",
            size: 1.2,
            color: isEvent ? [214, 45, 58, 0.72] : [24, 34, 48, 0.52],
          },
        },
      })
    );
  }
}

async function highlightBuildingWithin50m(lat, lng, token, rings) {
  if (activeHighlight) {
    activeHighlight.remove();
    activeHighlight = null;
  }
  if (!view || !buildingsLayer) return 0;

  const layerView = await view.whenLayerView(buildingsLayer);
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

      const candidates = new Map();
      let sawMesh = false;
      for (const [dx, dy] of offsets) {
        const hit = await view.hitTest({ x: screenPt.x + dx, y: screenPt.y + dy }, { include: [buildingsLayer] });
        for (const r of hit.results || []) {
          if (r.graphic?.layer !== buildingsLayer) continue;
          const oid = r.graphic.getObjectId();
          if (oid == null) continue;
          sawMesh = true;
          const mp = r.mapPoint;
          if (!insideFootprint(mp, rings)) continue;
          let dist = 0;
          if (mp) {
            const dLat = (mp.latitude - lat) * 111320;
            const dLng = (mp.longitude - lng) * 111320 * Math.cos((lat * Math.PI) / 180);
            dist = Math.sqrt(dLat * dLat + dLng * dLng);
          }
          if (!candidates.has(oid) || dist < candidates.get(oid)) {
            candidates.set(oid, dist);
          }
        }
      }

      const nearbyOids = [...candidates.entries()]
        .filter(([, dist]) => dist < 50)
        .map(([oid]) => oid);

      if (token !== requestToken || !isLocalCityOpen()) return 0;
      if (sawMesh && !rings?.length) return 1; // Terrain probe only, no identified footprint.
      if (nearbyOids.length) {
        activeHighlight = layerView.highlight(nearbyOids);
        return nearbyOids.length;
      }
      // If no 3D buildings exist within 200m on attempt 1 (e.g. desert playa, beach, mountain, ocean), stop early
      if (attempt >= 1 && candidates.size === 0) {
        return 0;
      }
    } catch {
      /* tile still streaming */
    }
  }
  return 0;
}

function updateCard(sel, bldgInfo, weatherInfo, { keepWeatherLine = false } = {}) {
  if (!titleEl) return;
  titleEl.textContent = sel.name || sel.building || sel.venue || sel.city || "Selected Location";

  const hierarchy = placeHierarchy(sel);
  hierarchyEl.textContent = hierarchy.length
    ? hierarchy.map(([, val]) => val).join(" › ")
    : [sel.address, sel.city, sel.country].filter(Boolean).join(" › ");

  badgesEl.replaceChildren();
  const precKey = sel.coordPrecision || (sel.building ? "building" : sel.venue ? "site" : "city");
  const precLabel = COORD_PRECISION[precKey]?.label || "Surveyed coordinates";
  badgesEl.append(el("span", "sw-city-badge is-accent", precLabel));
  if (sel.access) {
    badgesEl.append(el("span", "sw-city-badge", accessLabel(sel)));
  }
  if (sel.peakNote) {
    badgesEl.append(el("span", "sw-city-badge is-accent", sel.peakNote));
  }

  const isCityCentroidOnly =
    (sel.coordPrecision === "city" && !sel.venue && !sel.building) ||
    (sel.coordPrecision === "city" && !(bldgInfo?.found && bldgInfo?.nameMatched));

  const displayHeight = bldgInfo?.height || sel.height || null;
  if (!isCityCentroidOnly && displayHeight) {
    badgesEl.append(el("span", "sw-city-badge", `${Math.round(displayHeight)} m height`));
  }
  if (bldgInfo?.found && !isCityCentroidOnly) {
    if (bldgInfo.levels) badgesEl.append(el("span", "sw-city-badge", `${bldgInfo.levels} floors`));
    if (bldgInfo.rings?.length > 1) {
      badgesEl.append(el("span", "sw-city-badge", `${bldgInfo.rings.length}-wing compound`));
    }
  }
  if (sel.room) badgesEl.append(el("span", "sw-city-badge is-accent", `Room: ${sel.room}`));
  if (sel.floor) badgesEl.append(el("span", "sw-city-badge", `Floor: ${sel.floor}`));
  if (sel.osmBadge) badgesEl.append(el("span", "sw-city-badge", sel.osmBadge));

  if (!keepWeatherLine) {
    const plainDate = formatPlainMonthDay(currentDateIso);
    if (weatherInfo && Number.isFinite(weatherInfo.tempMaxC)) {
      const fMax = Math.round((weatherInfo.tempMaxC * 9) / 5 + 32);
      const fMin = Number.isFinite(weatherInfo.tempMinC) ? Math.round((weatherInfo.tempMinC * 9) / 5 + 32) : null;
      const tempPart = fMin !== null
        ? `${Math.round(weatherInfo.tempMaxC)}° / ${Math.round(weatherInfo.tempMinC)}°C (${fMax}° / ${fMin}°F)`
        : `${Math.round(weatherInfo.tempMaxC)}°C (${fMax}°F)`;
      const plainVintage = formatPlainWeatherSource(weatherInfo.tier, weatherInfo.sourceLabel);
      weatherLineEl.textContent = `${plainDate} · ${tempPart} · ${weatherInfo.atmosphere} · ${plainVintage}`;
    } else if (sel.weather) {
      weatherLineEl.textContent = `${plainDate} · ${sel.weather}`;
    } else {
      weatherLineEl.textContent = `${plainDate} · Solar time ${formatHour12(currentLocalHour)}`;
    }
  }

  actionsEl.replaceChildren();
  const wikiCandidate = articleFor(sel, bldgInfo);
  if (wikiCandidate && !withoutArticle.has(wikiCandidate)) {
    const wikiBtn = el("button", "sw-place-btn", "Wikipedia");
    wikiBtn.type = "button";
    wikiBtn.dataset.wiki = wikiCandidate;
    wikiBtn.hidden = true;
    hasArticle(wikiCandidate).then((yes) => { if (yes) wikiBtn.hidden = false; else wikiBtn.remove(); });
    wikiBtn.addEventListener("click", () => {
      const metaBits = [
        displayHeight ? `${Math.round(displayHeight)} m` : null,
        sel.city || null,
        sel.country || null,
      ].filter(Boolean);
      openWikipediaArticle(wikiCandidate, { metaText: metaBits.join(" · "), initialState: "peek", asked: true });
    });
    actionsEl.append(wikiBtn);
  }

  const subject = sel.building || sel.venue || sel.landmark?.name;
  if (onOpenPlaceCallback && subject && !isCityCentroidOnly) {
    const page = el("button", "sw-place-btn sw-place-btn-ghost", "Place page");
    page.type = "button";
    page.addEventListener("click", () => onOpenPlaceCallback({ name: subject, lat: sel.lat, lng: sel.lng }));
    actionsEl.append(page);
  }
  if (onOpenNearestCallback) {
    const nearBtn = el("button", "sw-place-btn sw-place-btn-ghost", "Nearest Around Here");
    nearBtn.type = "button";
    nearBtn.addEventListener("click", () => {
      onOpenNearestCallback({
        lat: sel.lat,
        lng: sel.lng,
        name: sel.venue || sel.building || sel.name || sel.city,
      });
    });
    actionsEl.append(nearBtn);
  }

  if (sel.source) {
    try {
      const u = new URL(sel.source);
      if (u.protocol === "https:" || u.protocol === "http:") {
        const link = el("a", "sw-place-btn sw-place-btn-ghost", u.hostname.replace(/^www\./, "") + " ↗");
        link.href = u.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.style.textDecoration = "none";
        actionsEl.append(link);
      }
    } catch {}
  }
}

export function mountLocalCity(hostContainer = document.body, { sideDrawerMount } = {}) {
  buildDom(hostContainer);
  if (typeof sideDrawerMount === "function" && sideSlotEl) {
    sideDrawerMount(sideSlotEl);
  }
  return {
    open: openLocalCity,
    close: closeLocalCity,
    setDate: setLocalCityDate,
    isOpen: isLocalCityOpen,
    sideSlot: sideSlotEl,
  };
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

function placeViewer(full) {
  const entry = browserView;
  if (!entry) return;
  entry.full = full;
  const { host } = entry;
  const page = host.closest(".pl-front, .pl-list, .pl-page");
  const viewport = page?.closest(".viewport.in-places");
  const mapped = viewport && !entry.inline && !full;
  const target = full ? document.body : mapped ? viewport : host;
  overlayEl.classList.toggle("is-result-map", Boolean(mapped));
  overlayEl.classList.toggle("map-ready", entry.ready);
  host.classList.toggle("as-preview", Boolean(entry.inline));
  if (viewport) {
    let toggle = host.querySelector(".sw-map-toggle");
    if (!toggle) {
      toggle = el("button", "sw-map-toggle");
      toggle.type = "button";
      host.append(toggle);
    }
    toggle.hidden = !entry.ready;
    toggle.textContent = entry.inline ? "Local map" : "Globe";
    toggle.onclick = () => {
      if (browserView !== entry) return;
      entry.inline = !entry.inline;
      placeViewer(false);
    };
  }
  overlayEl.classList.toggle("is-embedded", !full);
  overlayEl.classList.toggle("is-expanded", full);
  if (overlayEl.parentElement !== target) target.append(overlayEl);
  const back = overlayEl.querySelector(".sw-city-header-row .sw-city-back");
  back.textContent = full ? "Minimize" : "← Globe";
  if (full) back.focus({ preventScroll: true });
  if (entry.ready) host.classList.add("ready");
}

function browserReady(token) {
  const entry = browserView;
  if (!entry || token !== requestToken) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (entry !== browserView || token !== requestToken) return;
    entry.ready = true;
    const toggle = entry.host.querySelector(".sw-map-toggle");
    if (toggle) toggle.hidden = false;
    overlayEl.classList.add("map-ready");
    presentCredit();
    entry.host.classList.add("ready");
  }));
}

function returnFromCity() {
  const host = browserView?.host;
  if (!host?.isConnected) return closeLocalCity();
  closePopovers();
  placeViewer(false);
  host.querySelector(".fi-street")?.focus({ preventScroll: true });
}

export async function browseCity(host, full, selection) {
  const key = [selection.lat, selection.lng, selection.name, selection.date].join("|");
  if (browserView?.key === key) {
    browserView.host = host;
    if (currentSelection && selection.nearby) currentSelection.nearby = selection.nearby;
    host.release = () => { if (browserView?.host === host) closeLocalCity(); };
    placeViewer(full || browserView.full);
    return;
  }
  if (browserView) closeLocalCity();
  if (isLocalCityOpen()) return;
  buildDom(document.body);
  const entry = browserView = { host, key, ready: false, full };
  host.release = () => { if (browserView?.host === host) closeLocalCity(); };
  placeViewer(full);
  try {
    await openLocalCity({ ...selection, autoPeekWiki: false });
  } catch (error) {
    if (entry !== browserView) return;
    const current = entry.host;
    closeLocalCity();
    current.retry?.();
    console.warn("City preview unavailable", error.message);
  }
}

export async function setLocalCityDate({ date, time, zone, weather } = {}) {
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) currentDateIso = date;
  const parsedHr = parseHourString(time);
  if (parsedHr !== null) {
    currentLocalHour = parsedHr;
    if (sunSliderEl) sunSliderEl.value = String(parsedHr);
    if (sunLabelEl) sunLabelEl.textContent = formatHour12(parsedHr);
  }
  if (currentSelection && zone) currentSelection.zone = zone;
  if (currentSelection && isLocalCityOpen()) {
    try {
      const wInfo = await fetchPointWeatherWithFallback(currentSelection.lat, currentSelection.lng, currentDateIso);
      if (wInfo?.atmosphere) currentAutoAtmosphere = wInfo.atmosphere;
      updateCard({ ...currentSelection, weather: weather || currentSelection.weather }, null, wInfo);
    } catch {}
    applyEnvironment();
  }
}

function reopenHere() {
  if (currentSelection) openLocalCity({ ...currentSelection, date: currentDateIso, onBack: onBackCallback }).catch(() => {});
}

// Keep the provider's original credit and every local source link. Start
// the five seconds on the visible map, never during offscreen preloading.
let creditController;
function presentCredit() {
  const links = detailSceneEl.querySelector('a[href*="opencities.dev"]')?.parentElement;
  if (!links || links.classList.contains("sw-credit-links")) return;
  creditController?.abort();
  creditController = new AbortController();
  const { signal } = creditController;
  const button = el("button", "sw-credit-toggle", "OpenCities");
  button.type = "button";
  button.setAttribute("aria-label", "OpenCities map credits");
  links.classList.add("sw-credit-links");
  links.id = "sw-credit-links";
  button.setAttribute("aria-controls", links.id);
  links.before(button);
  let timer, over = false;
  function show(open) {
    clearTimeout(timer);
    button.setAttribute("aria-expanded", String(open));
    links.inert = !open;
    button.tabIndex = open ? -1 : 0;
    overlayEl.style.setProperty("--credit", (open ? links : button).offsetHeight + "px");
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
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  show(true);
  later(5200);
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
  viewBtnEl.parentElement.hidden = false;
}

function finishArrival() {
  overlayEl.classList.remove("is-arriving");
  sceneContainerEl.style.removeProperty("visibility");
  detailSceneEl.style.removeProperty("visibility");
  applyEnvironment();
}

async function arrive(camera, { lat, lng, flight }, token) {
  const current = () => token === requestToken && isLocalCityOpen();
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
      sceneContainerEl.style.visibility = "visible";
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
    while (current()) {
      await new Promise(requestAnimationFrame);
      if (!current()) return;
      if (view.fatalError) throw new Error("Regional renderer unavailable");
      const elapsed = performance.now() - started;
      if (view.suspended || !view.width || !view.height) {
        if (elapsed > 12000) throw new Error("Regional view did not start");
        continue;
      }
      stable = view.updating ? 0 : stable + 1;
      if (stable >= 3 && elapsed >= 250 || elapsed >= 5000) break;
    }
    if (current()) browserReady(token);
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
  const { eye, orbit } = savedViews(currentSelection);
  const pose = orbit || (eye ? detailFromEye(eye, currentSelection) : framing(currentSelection));
  // Respect the renderer's radius limit to avoid a snap on the first drag.
  pose.distance = Math.min(pose.distance, place.reach * 1.9);
  const { distance } = pose;
  const { flight } = selection;
  // Resolve the bearing in parallel with geometry. Once the camera is
  // visible a late result can offer Skyline, but must never swivel the shot.
  let canReframe = !eye && !orbit && !currentSelection.landmark && !courtyardView(currentSelection) && exact;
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
          const name = picked?.type === "building" ? picked.facts.name : picked?.type === "sight" ? picked.sight.name : "";
          const h = picked?.facts?.height;
          if (name) openWikipediaArticle(name, { metaText: [h ? `${Math.round(h)} m` : null, place.name].filter(Boolean).join(" · "), initialState: "peek" });
        },
      });
      if (token !== requestToken || !isLocalCityOpen()) {
        opened.close();
        return true;
      }
      pendingDetail = null;
      detailed = opened;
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
        detailSceneEl.style.visibility = "visible";
      });
      if (!joined || token !== requestToken) return true;
    }
    if (token !== requestToken) return true;
    finishArrival();
  }
  sceneContainerEl.hidden = true;
  overlayEl.classList.add("is-detailed");
  if (!browserView || browserView.ready) presentCredit();
  browserReady(token);
  viewBtnEl.parentElement.hidden = !detailed.getCamera || !detailed.setCamera;
  loadingEl.hidden = true;
  applyEnvironment();

  const name = selection.venue || selection.building || (exact ? selection.name : "") || "";
  if (selection.autoPeekWiki && !wikiSubject && currentSelection.landmark) {
    openWikipediaArticle(currentSelection.landmark.name, {
      metaText: [selection.city, selection.country].filter(Boolean).join(" · "),
      initialState: window.innerWidth <= 760 || window.innerHeight < 1450 ? "tab" : "peek",
    });
  }
  const [candidate, weather] = await Promise.all([
    name
      ? fetchFromLookups(`/api/building-polygon?q=${encodeURIComponent(name)}&city=${encodeURIComponent(selection.city || "")}&lat=${lat}&lng=${lng}`, { timeoutMs: 4000 }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      : null,
    fetchPointWeatherWithFallback(lat, lng, currentDateIso),
  ]);
  if (token !== requestToken || !detailed) return true;
  if (weather?.atmosphere) currentAutoAtmosphere = weather.atmosphere;
  const building = matchedBuilding(selection, candidate);
  updateCard(currentSelection, building, weather);
  applyEnvironment();
  if (!exact && building && !eye && !orbit && !currentSelection.landmark) detailed.goTo(building, 480);
  if (selection.autoPeekWiki && !wikiSubject) {
    const title = articleFor(currentSelection, building);
    if (title) openWikipediaArticle(title, { metaText: [selection.city, selection.country].filter(Boolean).join(" · "), initialState: "peek" });
  }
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
  onOpenNearestCallback = typeof selection.onOpenNearest === "function" ? selection.onOpenNearest : onOpenNearestCallback;

  if (selection.date && /^\d{4}-\d{2}-\d{2}$/.test(selection.date)) {
    currentDateIso = selection.date;
  } else if (selection.start && /^\d{4}-\d{2}-\d{2}$/.test(selection.start)) {
    currentDateIso = selection.start;
  }

  // Always reset sun hour per place (and shift to solar noon / gentle light floor in high-latitude winter)
  userMovedSun = false;
  const parsedHr = parseHourString(selection.time);
  currentLocalHour =
    parsedHr !== null ? parsedHr : pickInitialLocalHour(currentDateIso, { lat, lng, zone: selection.zone });

  buildDom(document.body);
  if (sunSliderEl) sunSliderEl.value = String(currentLocalHour);
  if (sunLabelEl) sunLabelEl.textContent = formatHour12(currentLocalHour);
  currentAutoAtmosphere = "sunny";
  currentWeatherOverride = "auto";
  if (weatherSelectEl) weatherSelectEl.value = "auto";
  if (citySearchInputEl) citySearchInputEl.value = "";
  closePopovers();
  setWikiSheetState("collapsed");

  overlayEl.classList.toggle("is-arriving", !!flight);
  sceneContainerEl.style.removeProperty("visibility");
  detailSceneEl.style.removeProperty("visibility");
  overlayEl.hidden = false;
  loadingEl.textContent = flight ? "Flying to " + (selection.city || selection.name || "the city") + "…" : "Loading 3D buildings & solar shadows…";
  loadingEl.hidden = false;
  updateCard(currentSelection, null, null);
  const [place, landmarks, views] = await Promise.all([detailedAt({ lat, lng }), ensureLandmarks(), ensureCityViews()]);
  if (token !== requestToken) return;
  currentSelection.outlook = outlookIn(currentSelection, views, currentMapStyle === "detailed" && place);
  currentSelection.landmark = landmarkFor(currentSelection, landmarks);
  if (currentSelection.landmark) currentSelection.height ??= currentSelection.landmark.height;
  syncLandmarkIndexForSelection(currentSelection);
  // Without a detailed city, white is what shows, whatever the choice was elsewhere
  for (const b of stylePopoverEl?.querySelectorAll("[data-style]") || []) {
    if (b.dataset.style === "detailed") b.hidden = !place;
    b.classList.toggle("is-active", b.dataset.style === (!place && currentMapStyle === "detailed" ? "light" : currentMapStyle));
  }
  if (place && currentMapStyle === "detailed") {
    if (await openDetailedCity(place, selection, token)) return;
  }
  if (token !== requestToken) return;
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

  if (buildingsLayer) buildingsLayer.visible = currentBuildingsOn;

  // Restore user's chosen basemap if a previous wilderness/marine view auto-switched to satellite
  if (autoTerrainSatelliteActive && view?.map) {
    autoTerrainSatelliteActive = false;
  }

  applyEnvironment();
  const { eye, orbit } = savedViews(currentSelection);
  const savedCam = eye || (orbit && regionalFraming(orbit));
  const initialPrecision = selection.coordPrecision || (selection.building || selection.venue ? "building" : "city");
  const immediateCam = savedCam || regionalFraming(framing({ ...currentSelection, coordPrecision: initialPrecision }));

  const pending = overlayEl.classList.contains("is-arriving") ? flight : null;
  const initialFlight = arrive(immediateCam, { lat, lng, flight: pending }, token);

  // 2. Run building polygon + weather + nearby skyline pins in parallel
  const bldgQuery = selection.venue || selection.building || (!["city", "district"].includes(selection.coordPrecision) ? selection.name : "") || "";
  const cityParam = selection.city || "";
  const bldgPath = bldgQuery
    ? `/api/building-polygon?q=${encodeURIComponent(bldgQuery)}&city=${encodeURIComponent(cityParam)}&lat=${lat}&lng=${lng}`
    : null;

  initialFlight.then(() => {
    if (currentSelection && token === requestToken) populateNearbySkylinePins(currentSelection, token);
  }, () => {});

  const [, candidate, weatherInfo] = await Promise.all([
    initialFlight,
    bldgPath ? fetchFromLookups(bldgPath, { timeoutMs: 4000 }).then((r) => (r.ok ? r.json() : { found: false })).catch(() => ({ found: false })) : Promise.resolve({ found: false }),
    fetchPointWeatherWithFallback(lat, lng, currentDateIso),
  ]);

  if (token !== requestToken || !isLocalCityOpen()) return;

  if (weatherInfo?.atmosphere) {
    currentAutoAtmosphere = weatherInfo.atmosphere;
  }
  const bldgInfo = matchedBuilding(selection, candidate);
  if (bldgInfo?.height && !currentSelection.height) {
    currentSelection.height = bldgInfo.height;
  }
  updateCard(currentSelection, bldgInfo, weatherInfo);
  applyEnvironment();

  const targetLat = bldgInfo?.lat ?? lat;
  const targetLng = bldgInfo?.lng ?? lng;
  renderMultiPolygonFootprint(bldgInfo?.rings || [], selection.path || null);

  // 3. Refine camera subtly only when unsaved and building lookup improved coords or height
  if (!savedCam && !currentSelection.landmark && bldgInfo?.found && bldgInfo?.nameMatched) {
    const refinedCam = regionalFraming(framing({ ...currentSelection, lat: targetLat, lng: targetLng, coordPrecision: "building" }));
    const movedMeters = haversineKm(lat, lng, targetLat, targetLng) * 1000;
    if (movedMeters > 12 || (bldgInfo.height && !selection.height)) {
      await view.goTo(refinedCam, flight?.reduced ? { animate: false } : { duration: 750 }).catch(() => {});
    }
  }

  if (token !== requestToken || !isLocalCityOpen()) return;
  loadingEl.hidden = true;

  if (selection.autoPeekWiki && !wikiSubject) {
    const wikiName = articleFor(currentSelection, bldgInfo);
    if (wikiName) {
      const h = bldgInfo?.height || selection.height;
      const metaBits = [h ? `${Math.round(h)} m` : null, selection.city || null, selection.country || null].filter(Boolean);
      openWikipediaArticle(wikiName, { metaText: metaBits.join(" · "), initialState: "peek" });
    }
  }

  const wildernessCandidate =
    ["Nature", "Adventure"].includes(currentSelection?.cat) ||
    /\b(?:desert|lakebed|salt\s+flat|beach|surf|glacier|volcano|national\s+park|sanctuary|wilderness|fjord|eclipse|mountain|ski|alpe)\b/i.test(
      `${currentSelection?.name || ""} ${currentSelection?.venue || ""}`
    );
  if (bldgInfo || initialPrecision === "site" || (initialPrecision === "city" && wildernessCandidate)) {
    const highlightedCount = await highlightBuildingWithin50m(targetLat, targetLng, token, bldgInfo?.rings);
    // Wilderness / marine / desert fallback: when no 3D building meshes exist nearby, switch from blank
    // vector plane to Satellite + 3D Terrain framing so playas, beaches, craters & mountains show real relief.
    if (
      token === requestToken &&
      isLocalCityOpen() &&
      highlightedCount === 0 &&
      !bldgInfo?.found &&
      ["light", "detailed"].includes(currentMapStyle) &&
      view?.map
    ) {
      autoTerrainSatelliteActive = true;
      applyEnvironment();
      if (!savedCam && !currentSelection.landmark) {
        view.goTo({ target: [targetLng, targetLat], zoom: 15.6, heading: 18, tilt: 62 }, flight?.reduced ? { animate: false } : { duration: 900 }).catch(() => {});
      }
    }
  } else if (activeHighlight) {
    activeHighlight.remove();
    activeHighlight = null;
  }
}

export function closeLocalCity() {
  requestToken++;
  if (browserView) {
    browserView.host.querySelector(".sw-map-toggle")?.remove();
    browserView = null;
    overlayEl.hidden = true;
    overlayEl.classList.remove("is-embedded", "is-expanded", "is-result-map", "map-ready");
    overlayEl.querySelector(".sw-city-header-row .sw-city-back").textContent = "← Globe";
    document.body.append(overlayEl);
  }
  onOpenPlaceCallback = null;
  closePopovers();
  setWikiSheetState("collapsed");
  dropDetailed();
  if (activeHighlight) {
    activeHighlight.remove();
    activeHighlight = null;
  }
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
