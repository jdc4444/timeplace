import "./pictures.js?v=2028.68";
import { atNight, nightSkin } from "./light.js?v=2028.51";
import { language, locale, t as tr } from "./app-language.js?v=2028.44";
import { forEachRoutePoint, hasRoute } from "./routes.js?v=2027.25";
import { coversLand } from "./terrain-pack.js?v=2027.25";
import { reliefGrid, reliefNormals } from "./relief-grid.js?v=2027.25";
import { browser, profile, terrain, resolveHeightMapSources, outlines, regions, fetchJsonWithFallback } from "./globe-assets.js?v=2028.70";
import { eventSlot } from "./event-time.js?v=2027.25";
import { canPreload, cityPreloader, linkedPlace, startupHint } from "./city-preload.js?v=2028.70";
import { approach, descent, cityDescent, ENTRY_HEIGHT, sceneAltitude } from "./city-flight.js?v=2027.25";
import * as THREE from "./vendor/three.module.js";
import { YEAR, LAST, dayIndex, inYear, calDay as dateToCalDay, dayDate, isToday, isoDay, span, today } from "./calendar.js?v=2027.25";
import { OrbitControls } from "./vendor/OrbitControls.js";
import {
  createForecastTexture,
  isAtlasReady,
  getAtlasTexture,
  loadWeatherManifest,
  loadSeasonalDates,
  loadSeasonalTemps,
  setAtlasDay,
  setLandMask,
  setAtlasRenderer,
  restoreAtlas,
  startAtlasBuild,
} from "./thermal-layer.js?v=2027.93";
import { forecastIndex, forecastTemps, loadForecast, seasonalIndex, tempAt, weatherVintage } from "./weather.js?v=2027.84";
import { fetchEvents, inferAccess, isOff, isRunning, startsAfter, weatherDay, eventScene } from "./events.js?v=2027.84";
import { dayRankScore, rankEvent, localDay, eventsOnDay } from "./event-rank.js?v=2028.31";
import { eventArticle } from "./event-wiki.js?v=2028.70";
import { dayName, duration, el, eventRow, eventView, listHeader, monthName, note, textRow } from "./panel.js?v=2028.70";
import { degrees as niceDegrees, degreesC as degrees, units } from "./units.js?v=2027.84";
import { tileRelief } from "./relief-tiles.js?v=2027.93";
import { breaths, createClouds } from "./clouds.js?v=2028.08";
import { setupSheet, setupSources } from "./sources.js?v=2028.70";
import { answers as aboutYou, isSavedEvent, toggleEvent } from "./about-you.js?v=2028.03";
import * as trips from "./trips.js?v=2027.84";
import { NOT_PLACED } from "./city-field.js?v=2028.59";
import { asksWhere, opensPlan, readQuestion, readWish } from "./go.js?v=2028.59";
import { createCountries, paintBorders, prepareBorders } from "./countries.js?v=2028.59";
import * as nicetime from "./nicetime.js?v=2028.59";
import { createNicetimeMode, homeCity } from "./nicetime-mode.js?v=2028.70";
import { heart } from "./nicetime-view.js?v=2028.70";
import { wholeLines } from "./whole-lines.js?v=2028.53";
import { cityOfConnection } from "./lookups.js?v=2027.70";
import { addressed, asksForPlaces, clockCity, createPlacesMode, examples } from "./places-mode.js?v=2028.70";
import {
  besideParent,
  parentEvent,
  loadFestivalData,
  createFireworks,
  updateFireworks,
  previewFireworks,
  setTerrainExaggeration as setFireworksTerrainExag,
  setDayOfYear as setFireworksDayOfYear,
  setDayRange as setFireworksDayRange,
  clearDayRange as clearFireworksDayRange,
  getFireworksPoints,
  hitTestFestival,
  getFestivals,
  setVisibilityFilter,
  setSearchResults as setFireworksSearchResults,
  setMaxParticles,
} from "./festival-fireworks.js?v=2027.25";
import {
  createLabelSystem,
  updateLabels,
  setLabelPlaces,
  setLabelTerrainExag,
  updateLabelVisibility,
  prepareNames,
} from "./festival-labels.js?v=2028.31";
import { suggestCity, parseSearchQuery, searchFestivals, autoCapitalize, SEARCH_PLACEHOLDERS, buildPlaceholders, learnEvents } from "./search.js?v=2028.31";

// Module-level flag: suppresses controls.update() during zoom animations
let _zoomAnimating = false;
// What only gets the app ready for later waits until the opening picture has lifted: it would make it stutter.
const opened = new Promise((go) => {
  const look = () => (document.querySelector(".opening, .viewport.is-loading") || document.querySelector(".his-flight")?.hidden === false ? setTimeout(look, 250) : setTimeout(go, 300));
  look();
});

const RADIUS = 1.2;
const AUTO_SPIN_SPEED = 0.012;
const LONGITUDE_ORIENTATION = -1;
const DEFAULT_TERRAIN_EXAGGERATION = 0.4;
const DEFAULT_LIGHTING_PRESET = "silver-moon";
const TERRAIN_EXAGGERATION_MIN = 0.4;
const TERRAIN_EXAGGERATION_MAX = 2.4;
const BASE_RELIEF = {
  displacementScale: 0.115,
  bumpScale: 0.05,
  normalScale: 1.2
};
const MATERIAL_DEFAULTS = {
  roughness: 0.82,
  clearcoat: 0.03,
  clearcoatRoughness: 0.9,
  envMapIntensity: 0.14,
  ior: 1.48,
  reflectivity: 0.58,
  specularIntensity: 0.78,
  sheen: 0.045,
  sheenRoughness: 0.84,
  sheenColor: 0xe8edf5,
  normalStrength: 1,
  shellIntensity: 0.03
};
const LIGHTING_DEFAULTS = {
  exposure: 1.04,
  ambientIntensity: 0.55,
  hemiIntensity: 0.22,
  hemiSkyTemp: 7600,
  hemiGroundTemp: 3400,
  frontIntensity: 0.38,
  frontTemp: 6000,
  frontDistance: 4.4,
  keyIntensity: 1.18,
  keyTemp: 5200,
  keyAzimuth: 0,
  keyElevation: 22,
  keyDistance: 5.2,
  fillIntensity: 0.42,
  fillTemp: 7600,
  fillAzimuth: -60,
  fillElevation: 12,
  fillDistance: 6.2,
  rimIntensity: 0.26,
  rimTemp: 9000,
  rimAzimuth: 135,
  rimElevation: -20,
  rimDistance: 6.8,
  accentIntensity: 0.22,
  accentTemp: 3600,
  accentAzimuth: 172,
  accentElevation: 6,
  accentDistance: 8.2
};
const LIGHTING_PRESETS = {
  studio: {
    exposure: 1.04,
    ambientIntensity: 0.55,
    hemiIntensity: 0.22,
    hemiSkyTemp: 7600,
    hemiGroundTemp: 3400,
    frontIntensity: 0.38,
    frontTemp: 6000,
    keyIntensity: 1.18,
    keyTemp: 5200,
    keyAzimuth: 0,
    keyElevation: 22,
    keyDistance: 5.2,
    fillIntensity: 0.42,
    fillTemp: 7600,
    fillAzimuth: -60,
    fillElevation: 12,
    fillDistance: 6.2,
    rimIntensity: 0.26,
    rimTemp: 9000,
    rimAzimuth: 135,
    rimElevation: -20,
    rimDistance: 6.8,
    accentIntensity: 0.22,
    accentTemp: 3600,
    accentAzimuth: 172,
    accentElevation: 6,
    accentDistance: 8.2,
    roughness: 0.82,
    clearcoat: 0.03,
    clearcoatRoughness: 0.9,
    envMapIntensity: 0.14,
    normalStrength: 1,
    shellIntensity: 0.03
  },
  "golden-hour": {
    exposure: 1.16,
    ambientIntensity: 0.38,
    hemiIntensity: 0.28,
    hemiSkyTemp: 5400,
    hemiGroundTemp: 2900,
    frontIntensity: 0.28,
    frontTemp: 5000,
    keyIntensity: 1.65,
    keyTemp: 3850,
    keyAzimuth: -24,
    keyElevation: 20,
    keyDistance: 4.7,
    fillIntensity: 0.3,
    fillTemp: 7100,
    fillAzimuth: 72,
    fillElevation: 7,
    fillDistance: 6.5,
    rimIntensity: 0.48,
    rimTemp: 9800,
    rimAzimuth: 146,
    rimElevation: -6,
    rimDistance: 7.2,
    accentIntensity: 0.34,
    accentTemp: 3150,
    accentAzimuth: -162,
    accentElevation: 16,
    accentDistance: 8.6,
    roughness: 0.74,
    clearcoat: 0.06,
    clearcoatRoughness: 0.86,
    envMapIntensity: 0.2,
    normalStrength: 1.1,
    shellIntensity: 0.05
  },
  dramatic: {
    exposure: 1.22,
    ambientIntensity: 0.24,
    hemiIntensity: 0.12,
    hemiSkyTemp: 6900,
    hemiGroundTemp: 3100,
    frontIntensity: 0.2,
    frontTemp: 5600,
    keyIntensity: 2.2,
    keyTemp: 4700,
    keyAzimuth: 34,
    keyElevation: 18,
    keyDistance: 4.2,
    fillIntensity: 0.12,
    fillTemp: 8200,
    fillAzimuth: -98,
    fillElevation: -8,
    fillDistance: 7.2,
    rimIntensity: 0.72,
    rimTemp: 10400,
    rimAzimuth: 158,
    rimElevation: -14,
    rimDistance: 7.8,
    accentIntensity: 0.44,
    accentTemp: 3250,
    accentAzimuth: -148,
    accentElevation: 22,
    accentDistance: 8.8,
    roughness: 0.68,
    clearcoat: 0.09,
    clearcoatRoughness: 0.72,
    envMapIntensity: 0.28,
    normalStrength: 1.26,
    shellIntensity: 0.08
  },
  arctic: {
    exposure: 1.02,
    ambientIntensity: 0.47,
    hemiIntensity: 0.35,
    hemiSkyTemp: 9800,
    hemiGroundTemp: 5200,
    frontIntensity: 0.34,
    frontTemp: 7800,
    keyIntensity: 1.2,
    keyTemp: 7600,
    keyAzimuth: 8,
    keyElevation: 30,
    keyDistance: 5.4,
    fillIntensity: 0.52,
    fillTemp: 9800,
    fillAzimuth: -48,
    fillElevation: 16,
    fillDistance: 6.4,
    rimIntensity: 0.31,
    rimTemp: 11400,
    rimAzimuth: 124,
    rimElevation: -16,
    rimDistance: 7.1,
    accentIntensity: 0.18,
    accentTemp: 6900,
    accentAzimuth: 170,
    accentElevation: 10,
    accentDistance: 8.3,
    roughness: 0.84,
    clearcoat: 0.04,
    clearcoatRoughness: 0.95,
    envMapIntensity: 0.13,
    normalStrength: 0.95,
    shellIntensity: 0.06
  },
  noir: {
    exposure: 1.35,
    ambientIntensity: 0.18,
    hemiIntensity: 0.08,
    hemiSkyTemp: 6200,
    hemiGroundTemp: 2800,
    frontIntensity: 0.14,
    frontTemp: 5600,
    keyIntensity: 2.4,
    keyTemp: 4400,
    keyAzimuth: 46,
    keyElevation: 10,
    keyDistance: 4.1,
    fillIntensity: 0.07,
    fillTemp: 7600,
    fillAzimuth: -120,
    fillElevation: -14,
    fillDistance: 7.7,
    rimIntensity: 0.92,
    rimTemp: 9600,
    rimAzimuth: 160,
    rimElevation: -18,
    rimDistance: 8.2,
    accentIntensity: 0.52,
    accentTemp: 2950,
    accentAzimuth: -138,
    accentElevation: 14,
    accentDistance: 8.9,
    roughness: 0.63,
    clearcoat: 0.11,
    clearcoatRoughness: 0.62,
    envMapIntensity: 0.34,
    normalStrength: 1.24,
    shellIntensity: 0.02
  },
  "silver-moon": {
    exposure: 1.18,
    ambientIntensity: 0.16,
    hemiIntensity: 0.2,
    hemiSkyTemp: 11000,
    hemiGroundTemp: 2600,
    frontIntensity: 0.18,
    frontTemp: 7600,
    keyIntensity: 1.55,
    keyTemp: 7800,
    keyAzimuth: 28,
    keyElevation: 16,
    keyDistance: 4.6,
    fillIntensity: 0.14,
    fillTemp: 9500,
    fillAzimuth: -95,
    fillElevation: -8,
    fillDistance: 7.4,
    rimIntensity: 0.86,
    rimTemp: 12000,
    rimAzimuth: 152,
    rimElevation: -20,
    rimDistance: 8.2,
    accentIntensity: 0.26,
    accentTemp: 6600,
    accentAzimuth: -160,
    accentElevation: 18,
    accentDistance: 8.7,
    roughness: 0.66,
    clearcoat: 0.11,
    clearcoatRoughness: 0.58,
    envMapIntensity: 0.3,
    normalStrength: 1.12,
    shellIntensity: 0.06
  },
  "museum-soft": {
    exposure: 1.02,
    ambientIntensity: 0.64,
    hemiIntensity: 0.42,
    hemiSkyTemp: 6800,
    hemiGroundTemp: 3600,
    frontIntensity: 0.52,
    frontTemp: 5800,
    keyIntensity: 1.0,
    keyTemp: 5000,
    keyAzimuth: 8,
    keyElevation: 26,
    keyDistance: 5.8,
    fillIntensity: 0.66,
    fillTemp: 7000,
    fillAzimuth: -42,
    fillElevation: 16,
    fillDistance: 6.8,
    rimIntensity: 0.18,
    rimTemp: 7800,
    rimAzimuth: 136,
    rimElevation: -12,
    rimDistance: 7.0,
    accentIntensity: 0.12,
    accentTemp: 4300,
    accentAzimuth: 162,
    accentElevation: 9,
    accentDistance: 8.4,
    roughness: 0.87,
    clearcoat: 0.03,
    clearcoatRoughness: 0.92,
    envMapIntensity: 0.11,
    normalStrength: 0.96,
    shellIntensity: 0.04
  },
  "editorial-split": {
    exposure: 1.14,
    ambientIntensity: 0.28,
    hemiIntensity: 0.16,
    hemiSkyTemp: 7600,
    hemiGroundTemp: 3200,
    frontIntensity: 0.24,
    frontTemp: 6200,
    keyIntensity: 1.9,
    keyTemp: 4500,
    keyAzimuth: -36,
    keyElevation: 24,
    keyDistance: 4.3,
    fillIntensity: 0.16,
    fillTemp: 9000,
    fillAzimuth: 84,
    fillElevation: 2,
    fillDistance: 7.0,
    rimIntensity: 0.58,
    rimTemp: 9800,
    rimAzimuth: 150,
    rimElevation: -10,
    rimDistance: 7.5,
    accentIntensity: 0.34,
    accentTemp: 3400,
    accentAzimuth: -170,
    accentElevation: 4,
    accentDistance: 8.5,
    roughness: 0.7,
    clearcoat: 0.08,
    clearcoatRoughness: 0.68,
    envMapIntensity: 0.26,
    normalStrength: 1.18,
    shellIntensity: 0.05
  },
  "sunset-rimfire": {
    exposure: 1.21,
    ambientIntensity: 0.32,
    hemiIntensity: 0.22,
    hemiSkyTemp: 5600,
    hemiGroundTemp: 2600,
    frontIntensity: 0.2,
    frontTemp: 5200,
    keyIntensity: 1.82,
    keyTemp: 3200,
    keyAzimuth: -18,
    keyElevation: 14,
    keyDistance: 4.4,
    fillIntensity: 0.22,
    fillTemp: 7400,
    fillAzimuth: 74,
    fillElevation: 4,
    fillDistance: 6.9,
    rimIntensity: 0.74,
    rimTemp: 10800,
    rimAzimuth: 160,
    rimElevation: -12,
    rimDistance: 7.9,
    accentIntensity: 0.48,
    accentTemp: 2900,
    accentAzimuth: -150,
    accentElevation: 22,
    accentDistance: 8.8,
    roughness: 0.65,
    clearcoat: 0.1,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.32,
    normalStrength: 1.24,
    shellIntensity: 0.07
  },
  "high-noon-crisp": {
    exposure: 0.98,
    ambientIntensity: 0.46,
    hemiIntensity: 0.26,
    hemiSkyTemp: 6900,
    hemiGroundTemp: 4000,
    frontIntensity: 0.36,
    frontTemp: 6100,
    keyIntensity: 1.48,
    keyTemp: 5600,
    keyAzimuth: 0,
    keyElevation: 52,
    keyDistance: 5.1,
    fillIntensity: 0.3,
    fillTemp: 7000,
    fillAzimuth: -75,
    fillElevation: 20,
    fillDistance: 6.4,
    rimIntensity: 0.22,
    rimTemp: 8600,
    rimAzimuth: 120,
    rimElevation: -24,
    rimDistance: 7.2,
    accentIntensity: 0.2,
    accentTemp: 5000,
    accentAzimuth: 178,
    accentElevation: 8,
    accentDistance: 8.0,
    roughness: 0.78,
    clearcoat: 0.05,
    clearcoatRoughness: 0.78,
    envMapIntensity: 0.19,
    normalStrength: 1.08,
    shellIntensity: 0.03
  }
};

const stage = document.querySelector("#stage");
const statusEl = document.querySelector("#status");
const terrainInputEl = document.querySelector("#terrain-exaggeration");
const terrainValueEl = document.querySelector("#terrain-exaggeration-value");
const lightingReadoutEl = document.querySelector("#lighting-readout");
const lightingPresetEl = document.querySelector("#lighting-preset");
const lightingPresetValueEl = document.querySelector("#lighting-preset-value");
const lightingResetEl = document.querySelector("#lighting-reset");

// ── Bottom Bar DOM ──
const dateFullEl = document.querySelector("#date-full");
const modeNames = {events:"Events",nicetime:"Weather",places:"Places",plan:"Plan"};
const searchLabels = {events:"Search events, places or dates",nicetime:"Search cities",places:"Search for a city, landmark or kind of place",plan:"Search cities"};
function translateControls() {
  document.documentElement.lang = language();
  for (const b of document.querySelectorAll("#modes [data-mode]")) b.textContent = tr(modeNames[b.dataset.mode]);
  for (const b of document.querySelectorAll("#event-filters [data-cat]")) b.textContent = tr(b.dataset.cat);
  for (const b of document.querySelectorAll("#nicetime-filters [data-level]")) b.textContent = tr(b.dataset.level === "around" ? "near me" : b.dataset.level);
  const prefs = document.querySelector("#me");
  prefs.title = tr("Preferences");
  for (const el of [prefs,document.querySelector("#me-panel")]) el.setAttribute("aria-label",prefs.title);
  document.querySelector("#search-clear").setAttribute("aria-label",tr("Clear search"));
}
function monthButton(b,m) {
  const name = new Date(2027,m,1).toLocaleDateString(locale(),{month:"long"});
  b.textContent = language()==="zh-CN" ? String(m+1) : name[0].toUpperCase();
  b.setAttribute("aria-label", name);
}
translateControls();
document.addEventListener("world-language", () => {
  translateControls();
  document.querySelector("#search-input").setAttribute("aria-label",tr(searchLabels[mode]));
  document.querySelectorAll("#months button").forEach(monthButton);
  positionThumbs();
  renderDate(thermalDay);
  for (const b of document.querySelectorAll("[data-plan-label]")) b.textContent = tr(b.dataset.planLabel);
});

// ── Festival Info DOM ──
const festivalInfoEl = document.querySelector("#festival-info");
for (const box of document.querySelectorAll("#festival-info, .sources-panel, #sources-panel")) wholeLines(box);
const festivalDetailEl = document.querySelector("#festival-detail");
const festivalListEl = document.querySelector("#festival-list");
const weatherLabelEl = document.querySelector("#weather-label");
setupSources(document.querySelector("#sources-panel"));

// ── Festival Fireworks State ──
let fireworksEnabled = true;
let topListActive = false;
let _refreshTopList = null; // set by setupFestivalFireworks

// ── Mode ──
// One globe. The mode decides what it draws and lists. The day (thermalDay) and
// the chosen place are shared, so switching modes keeps both.
let mode = "events"; // "events" | "nicetime" | "places" | "plan"
let place = null;    // { name?, city, country, lat, lng } of the open event, city or place
let _onDay = null;   // tells the current mode that the day moved
let streets = null;  // local-city.js, once the 3D city has been opened
let landing = false; // on the way down to it, with the globe still in view

// ── Category Filter State ──
const enabledCategories = new Set(); // supercategory names when active; empty = show all

// ── Search State ──
let searchActive = false;
let searchResults = [];
let currentSearchQuery = null;
let _onMapDay = null;        // the date changed, for a 3D city that is open
let _onScrub = null;         // the slider was moved by hand
let _slideTo = null;         // set by setupSearch
let _applyThermalDay = null; // exposed from setupThermalLayer closure
let _showSearchResults = null; // set by setupSearch inside setupFestivalFireworks
let freezeAutoSpinUntil = 0; // moved to module scope for search globe rotation

// ── Custom Dual-Thumb Slider ──
let rangeActive = false;
let rangeStartIdx = 0;
let rangeEndIdx = 0;
let sliderMin = 0;
let sliderMax = LAST;
const sliderEl = document.getElementById("custom-slider");
const fillEl = document.getElementById("slider-fill");
const thumbA = document.getElementById("thumb-a");
const thumbB = document.getElementById("thumb-b");

// Map every original category → one of 4 supercategories
const SUPER_MAP = {
  Music: "Music",
  Art: "Art", Architecture: "Art", Design: "Art", Craft: "Art",
  Film: "Art", Literary: "Art", Dance: "Art", Theater: "Art", Fashion: "Art",
  Culture: "Culture", Religious: "Culture", Historical: "Culture",
  Folk: "Culture", Carnival: "Culture", Heritage: "Culture",
  National: "Culture", Holiday: "Culture", Education: "Culture",
  Sports: "Culture", Adventure: "Culture", Science: "Culture", Technology: "Culture",
  Food: "Food", Nature: "Food", Wellness: "Food",
};
const SUPER_CATEGORIES = ["Art", "Culture", "Music", "Food"];

// ── Thermal Layer State ──
let thermalEnabled = true;
let thermalDay = 0;  // calendar day (0 = Jan 1)
let thermalColorway = "thermal";
let thermalBlur = 10;
let seasonalDay = null; // calendar day → frame in the seasonal reference
let manifest = null;    // where the temperatures come from, or null when it can't be read
let forecast = null;    // 15-day forecast, or null when missing or out of date
let wireframe = () => {}; // takes the land and sea away, once the globe is built
let clouds = null; // the clouds of the day, over Weather's globe
let readyModes = null; // the cities of Weather, Places and Plan, made ready while nothing is pressed
let skyEarly = false; // once the page is up, they are fetched ahead of Weather
const showClouds = () => {
  const on = mode === "nicetime" && !rangeActive, day = isoDay(thermalDay);
  clouds?.(on, day, skyEarly);
};
let landColors = null;  // countries in Nicetime's colours, shown in place of temperatures

// ── Custom Slider Helpers ──

function idxToPx(idx) {
  if (!sliderEl) return 0;
  const w = sliderEl.offsetWidth;
  const thumbHalf = thumbA.offsetWidth / 2 || 6;
  const trackW = w - thumbHalf * 2;
  const range = sliderMax - sliderMin || 1;
  return thumbHalf + ((idx - sliderMin) / range) * trackW;
}

function pxToIdx(clientX) {
  if (!sliderEl) return 0;
  const rect = sliderEl.getBoundingClientRect();
  const thumbHalf = thumbA.offsetWidth / 2 || 6;
  const trackW = rect.width - thumbHalf * 2;
  const frac = Math.max(0, Math.min(1, (clientX - rect.left - thumbHalf) / trackW));
  return Math.round(sliderMin + frac * (sliderMax - sliderMin));
}

function positionThumbs() {
  if (!sliderEl || !thumbA || !thumbB || !fillEl) return;
  for (const [node,label,value,min,max] of [
    [thumbA,rangeActive?"Start date":"Date",rangeActive?rangeStartIdx:thermalDay,sliderMin,rangeActive?rangeEndIdx:sliderMax],
    [thumbB,"End date",rangeEndIdx,rangeStartIdx,sliderMax]]) {
    node.setAttribute("role","slider");
    for (const [k,v] of Object.entries({label:tr(label),valuenow:value,valuemin:min,valuemax:max,valuetext:dayDate(value).toLocaleDateString(locale(),{month:"long",day:"numeric"})})) node.setAttribute("aria-"+k,v);
  }
  for (const step of document.querySelectorAll(".day-step")) {
    const prev = +step.dataset.step < 0;
    step.disabled = prev ? (rangeActive?rangeStartIdx:thermalDay)<=sliderMin : (rangeActive?rangeEndIdx:thermalDay)>=sliderMax;
    step.setAttribute("aria-label",tr((prev?"Previous ":"Next ")+(rangeActive?"date range":"day")));
  }
  if (rangeActive) {
    const aPx = idxToPx(rangeStartIdx);
    const bPx = idxToPx(rangeEndIdx);
    thumbA.style.left = aPx + "px";
    thumbB.style.left = bPx + "px";
    thumbB.classList.remove("is-hidden");
    fillEl.style.left = aPx + "px";
    fillEl.style.width = (bPx - aPx) + "px";
  } else {
    const px = idxToPx(thermalDay);
    thumbA.style.left = px + "px";
    thumbB.style.left = px + "px";
    thumbB.classList.add("is-hidden");
    fillEl.style.left = px + "px";
    fillEl.style.width = "0px";
  }
}

function activateRange(startCalDay, endCalDay) {
  rangeActive = true;
  rangeStartIdx = Math.min(startCalDay, endCalDay);
  rangeEndIdx = Math.max(startCalDay, endCalDay);
  thermalDay = rangeStartIdx;
  positionThumbs();
  updateDayLabel(thermalDay);
  setFireworksDayRange(rangeStartIdx, rangeEndIdx);
}

function deactivateRange() {
  rangeActive = false;
  clearFireworksDayRange();
  setFireworksDayOfYear(thermalDay);
  positionThumbs();
  updateDayLabel(thermalDay);
}

const REQUESTED_LIGHTING_PRESET = resolveLightingPresetFromQuery();
const REQUESTED_TONE_MAPPING = resolveToneMappingFromQuery();

if (!stage || !statusEl) {
  throw new Error("Missing required DOM nodes.");
}

const preloader = cityPreloader(async (at, selected) => {
  if (!canPreload(navigator) || landing || streets?.isLocalCityOpen() || document.hidden) return;
  const city = await import("./local-city.js?v=2028.70");
  if (!landing && !city.isLocalCityOpen()) await city.prepareCity(at, selected);
});

let graphicsUnavailable = false;
boot().catch((error) => {
  console.error(error);
  // Startup failed before there was a frame to dismiss the examples.
  const root = document.querySelector(".viewport");
  root.classList.add("is-unavailable");
  root.classList.remove("is-loading");
  setStatus("The globe couldn’t load.", "warn");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "Try again";
  retry.onclick = () => { keepPage(); location.reload(); };
  statusEl.append(" ", retry);
});

// A reload goes to the front page (see index.html), unless the page itself asked for it.
function keepPage() { try { sessionStorage.setItem("small-world.keep-page", "1"); } catch {} }

// A page left open can outlive its release: once the files of that one are gone, it goes on to the new one, on the same page.
async function leaveOldRelease() {
  const own = import.meta.url, key = "small-world.left-release";
  if (document.hidden || !/\/r\/[0-9a-f]+\//.test(own) || document.getElementById("search-input")?.matches(":focus")) return;
  try {
    if (sessionStorage.getItem(key) === own || (await fetch(own, { method: "HEAD", cache: "no-store" })).status !== 404) return;
    sessionStorage.setItem(key, own); // once, so a fault of the server's can't turn into a loop
  } catch { return; }
  keepPage();
  location.reload();
}
document.addEventListener("visibilitychange", leaveOldRelease);
addEventListener("small-world:file-missing", leaveOldRelease);

async function boot() {
  const destination = linkedPlace && document.querySelector(".opening")?.dataset.place;
  if (destination) preloader.select({ ...linkedPlace, name: destination, venue: destination }, true);
  // Resolve a city while the globe boots. Don't request a new permission on page load.
  if (!linkedPlace && canPreload(navigator) && !document.hidden) {
    preloader.start(async () => {
      const hint = await startupHint(navigator, () => {
        try { return JSON.parse(localStorage.getItem("small-world.nicetime"))?.home; }
        catch { return null; }
      }, Intl.DateTimeFormat().resolvedOptions().timeZone);
      // A time zone alone is a guess. Let the globe finish downloading
      // first. A known home, granted location or explicit choice starts now.
      if (hint?.hint) await terrain.then(() => fetchEvents());
      return hint;
    }).catch(() => {});
  }
  setStatus("Loading high-resolution elevation and map data...", "loading");
  // Direct links need the city index. Ordinary globe visits still skip it.
  const directPlace = addressed();
  if (directPlace) nicetime.loadNicetime().catch(() => {});
  const directDetail = directPlace ? regions.then(list => loadRegionalDetailOverlays(list)) : null;
  // Keep the manifest ahead of the versioned dates, but overlap both with terrain.
  const weatherInfo = Promise.all([
    loadWeatherManifest().then(async meta => [meta, await loadSeasonalDates()]),
    loadForecast()
  ]);
  weatherInfo.catch(() => {}); // handled by the thermal layer when mounted

  // Apply mobile performance caps early
  if (profile.budgetPhone) {
    setMaxParticles(6000);
  } else if (profile.isMobile) {
    setMaxParticles(12000);
  }

  const renderer = createRendererWithFallback(browser);
  if ("outputColorSpace" in renderer) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } else if ("outputEncoding" in renderer && "sRGBEncoding" in THREE) {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }
  renderer.toneMapping = REQUESTED_TONE_MAPPING;
  renderer.toneMappingExposure = LIGHTING_DEFAULTS.exposure;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.classList.add("globe-canvas");
  stage.appendChild(renderer.domElement);
  const maxTextureSize = Number(renderer?.capabilities?.maxTextureSize || 8192);
  const requestedTextureWidth = resolveSupportedTextureWidth(profile.textureWidth, maxTextureSize);
  const heightMapSources = resolveHeightMapSources(requestedTextureWidth);
  const scene = new THREE.Scene();
  // Context loss can happen during lighting setup, long before the frame
  // loop exists. Give the browser time to restore its own context first.
  let announceFirstFrame = false, drewGlobe = false, openingReady = false;
  let previous, renderFrameId = 0, render, recoveryTimer;
  const retryKey = "small-world.startup-retry";
  renderer.domElement.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    graphicsUnavailable = true;
    cancelAnimationFrame(renderFrameId);
    setStatus("Restoring globe…", "warn");
    clearTimeout(recoveryTimer);
    recoveryTimer = setTimeout(() => {
      if (!graphicsUnavailable) return;
      // Only retry an untouched startup once. Never refresh a running visit.
      if (!drewGlobe && !openingReady && !document.hidden && !document.querySelector("#search-input")?.value) {
        try {
          if (!sessionStorage.getItem(retryKey)) {
            sessionStorage.setItem(retryKey, "1");
            keepPage();
            location.reload();
            return;
          }
        } catch { /* Storage unavailable: don't risk a reload loop. */ }
      }
      document.querySelector(".viewport").classList.remove("is-loading");
      setStatus("Globe unavailable. Reload to try again.", "warn");
    }, 3500);
  });
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    clearTimeout(recoveryTimer);
    graphicsUnavailable = false;
    // The environment is a GPU render target. Recreate its contents too.
    scene.environment?.dispose();
    scene.environment = createStudioEnvironmentSafe(renderer);
    restoreAtlas();
    setStatus("Loading globe…", "loading");
    if (render) {
      previous = performance.now();
      renderFrameId = requestAnimationFrame(render);
      announceFirstFrame = true;
    }
  });
  // The lighting probe renders into the globe context even without a
  // visible frame. Let a direct place use the GPU until Globe is chosen.
  setAtlasRenderer(renderer);
  let needsEnvironment = Boolean(destination);
  if (!needsEnvironment) scene.environment = createStudioEnvironmentSafe(renderer);

  const camera = new THREE.PerspectiveCamera(31, 1, 0.05, 80);
  const mobileScreen = window.matchMedia("(max-width: 640px)");
  const isMobileView = mobileScreen.matches;
  camera.position.set(0, 0.15, isMobileView ? 8.5 : 6.0);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.frameDamping = true;
  controls.dampingFactor = 0.14;
  let spin = 0, interacting = false, lastRim = 0;
  const motion = { id: 0, step: null };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function takeControl() {
    if (_zoomAnimating) {
      ++motion.id;
      motion.step = null;
      _zoomAnimating = false;
      controls.clearDamping();
    }
    controls.manualZoom = true;
    freezeAutoSpinUntil = performance.now() + 2300;
  }
  controls.rotateSpeed = 0.5;
  controls.zoomSpeed = 0.62;
  controls.minDistance = 3;
  controls.maxDistance = 8;
  // Keep the globe upright: cap how far the view can tip up or down, so a drag — or a flight cut short, which
  // strands the camera mid-swing — can't leave it looking sideways. On the next frame the cap also eases a
  // stranded camera back into range. Flights reach any latitude by turning the globe itself, not the camera, so
  // this never limits where you can go.
  controls.minPolarAngle = Math.PI / 2 - 0.5;
  controls.maxPolarAngle = Math.PI / 2 + 0.5;
  controls.target.set(0, 0, 0);

  const globeGroup = new THREE.Group();
  globeGroup.rotation.y = 3.9;
  globeGroup.rotation.x = 0.1;
  scene.add(globeGroup);

  const lightingRig = createLightingRig(scene, camera, controls);
  atNight(lightingRig);
  let globeMaterialRef = null;
  let nearSide = null;
  let shellMaterialRef = null;
  const materialSettings = {
    terrainExaggeration: clamp(
      Number(terrainInputEl?.value || DEFAULT_TERRAIN_EXAGGERATION),
      TERRAIN_EXAGGERATION_MIN,
      TERRAIN_EXAGGERATION_MAX
    ),
    normalStrength: MATERIAL_DEFAULTS.normalStrength,
    roughness: MATERIAL_DEFAULTS.roughness,
    clearcoat: MATERIAL_DEFAULTS.clearcoat,
    clearcoatRoughness: MATERIAL_DEFAULTS.clearcoatRoughness,
    envMapIntensity: MATERIAL_DEFAULTS.envMapIntensity,
    ior: MATERIAL_DEFAULTS.ior,
    reflectivity: MATERIAL_DEFAULTS.reflectivity,
    specularIntensity: MATERIAL_DEFAULTS.specularIntensity,
    sheen: MATERIAL_DEFAULTS.sheen,
    sheenRoughness: MATERIAL_DEFAULTS.sheenRoughness,
    sheenColor: MATERIAL_DEFAULTS.sheenColor,
    shellIntensity: MATERIAL_DEFAULTS.shellIntensity
  };
  const lightingControls = setupLightingControls({
    rig: lightingRig,
    renderer,
    materialSettings,
    getGlobeMaterial: () => globeMaterialRef,
    getShellMaterial: () => shellMaterialRef
  });
  setupPresetButtons(lightingControls);

  controls.manualZoom = false;
  controls.addEventListener("start", () => {
    interacting = true;
    takeControl();
  });
  controls.addEventListener("end", () => {
    interacting = false;
    freezeAutoSpinUntil = performance.now() + 2300;
  });

  const resize = () => {
    const width = Math.max(16, stage.clientWidth);
    const height = Math.max(16, stage.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio));
    renderer.setSize(width, height, false);
    const phone = window.matchMedia("(max-width: 640px)").matches;
    const overview = camera.position.length() >= controls.maxDistance - 0.2 || (phone && !controls.manualZoom && !landing);
    const diameter = 0.94 * Math.min(width,height);
    const fit = RADIUS / Math.sin(Math.atan(diameter / height * Math.tan(camera.fov * Math.PI / 360)));
    controls.maxDistance = phone ? fit : 8;
    if (overview && !landing && !_zoomAnimating && !controls.manualZoom && !drewGlobe) camera.position.setLength(phone ? fit : 6);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    positionThumbs();
  };

  // The globe is always in the middle of the window. Nothing moves it aside; behind a list it fades.
  const viewportEl = document.querySelector(".viewport");

  resize();
  window.addEventListener("resize", resize);
  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(stage);
  }


  try {
    setStatus(
      `Loading elevation texture (${Math.round(requestedTextureWidth / 1024)}K target)...`,
      "loading"
    );
    const masks = outlines.then(([countries, , lakes]) =>
      terrainMasks(countries, lakes, requestedTextureWidth));
    // Position and project the full sphere while elevation bytes are in
    // flight. Keep the geographic angles at double precision until sampled.
    const early = requestedTextureWidth >= 8192 && !profile.isMobile;
    let projected;
    if (early) {
      const size = resolveMeshSegments(requestedTextureWidth);
      projected = projectSphere(RADIUS, size.width, size.height);
      await waitForNextFrame();
    }
    const [[countriesGeo, riversGeo, lakesGeo, stateLinesGeo], initialMasks] = await Promise.all([outlines, masks]);
    const countries = createCountries(countriesGeo);
    nicetime.knowCountries(countries.at);
    const borders = (width, mask, sampler) => buildVectorBorderGroup({
      codeOf: countries.codeOf, countriesGeo, stateLinesGeo, riversGeo, lakesGeo,
      radius: RADIUS, heightSampler: sampler, landMaskData: mask,
      landMaskWidth: width, landMaskHeight: width / 2,
      terrainExaggeration: materialSettings.terrainExaggeration,
      normalStrength: materialSettings.normalStrength,
      countryStepDeg: profile.borderCountryStepDeg,
      stateStepDeg: profile.borderStateStepDeg,
      riverStepDeg: profile.hydroRiverStepDeg,
      lakeStepDeg: profile.hydroLakeStepDeg
    });
    const traced = early ? borders(requestedTextureWidth, initialMasks.landMaskData) : null;
    const [packed, regionList] = await Promise.all([profile.textureWidth === requestedTextureWidth ? terrain : null, regions]);

    // Use the active browser's actual mask. A different coastline, GPU size
    // or unavailable decoder goes through the original full-resolution path.
    const grid = packed && coversLand(packed.data, initialMasks.landMaskData, requestedTextureWidth)
      ? packed : null;
    const detail = directDetail ?? loadRegionalDetailOverlays(regionList, grid?.regions);
    const heightTexture = grid ? null : await loadTextureWithFallback(heightMapSources, { timeoutMs: 60000 });
    const imageSize = grid ? { width: requestedTextureWidth } : getImageIntrinsicSize(heightTexture.image);
    const sourceTextureWidth = resolveSupportedTextureWidth(
      imageSize.width || requestedTextureWidth, maxTextureSize
    );
    const textureWidth = Math.min(requestedTextureWidth, sourceTextureWidth);
    const textureHeight = Math.max(2, Math.floor(textureWidth / 2));
    const segments = resolveMeshSegments(textureWidth, profile.budgetPhone ? "budget" : profile.isMobile ? "good" : false);
    const { landMaskData, lakeMaskData } = textureWidth === requestedTextureWidth
      ? initialMasks : terrainMasks(countriesGeo, lakesGeo, textureWidth);

    setStatus("Building vector terrain mesh (this may take a few seconds)...", "loading");
    await waitForNextFrame();
    const baseHeightSampler = grid
      ? scalarSampler(grid.data, textureWidth, textureHeight)
      : createHeightSampler(heightTexture.image, textureWidth, textureHeight);
    const heightSampler = createCompositeHeightSampler(baseHeightSampler, await detail);
    heightTexture?.dispose();

    if (textureWidth !== requestedTextureWidth) projected = null;
    const { reliefMesh, borderOverlay } = await withRegionalDetail(async () => {
      setStatus("Generating terrain micro-detail normals...", "loading");
      const normalMaxW = profile.budgetPhone ? 1024 : profile.isMobile ? 2048 : Math.min(4096, Math.max(2048, Math.floor(textureWidth / 2)));
      const normalMaxH = profile.budgetPhone ? 512 : profile.isMobile ? 1024 : Math.min(2048, Math.max(1024, Math.floor(textureHeight / 2)));
      const terrainNormalMap = createTerrainNormals({
        sampler: heightSampler, width: normalMaxW, height: normalMaxH,
        landMaskData, landMaskWidth: textureWidth, landMaskHeight: textureHeight,
        strength: 3.2,
        anisotropy: Math.max(1, Math.floor(renderer.capabilities.getMaxAnisotropy() * 0.75))
      });

      const reliefMesh = buildReliefMesh({
        projected,
        radius: RADIUS,
        widthSegments: segments.width,
        heightSegments: segments.height,
        heightSampler,
        terrainNormalMap,
        landMaskData,
        landMaskWidth: textureWidth,
        landMaskHeight: textureHeight,
        lakeMaskData,
        lakeMaskWidth: textureWidth,
        lakeMaskHeight: textureHeight,
        terrainExaggeration: materialSettings.terrainExaggeration,
        normalStrength: materialSettings.normalStrength
      });
      setStatus("Tracing vector borders...", "loading");
      await waitForNextFrame();
      const borderOverlay = traced && textureWidth === requestedTextureWidth
        ? traced : borders(textureWidth, landMaskData, heightSampler);
      borderOverlay.finish?.(heightSampler);
      return { reliefMesh, borderOverlay };
    });
    projected = null;
    const globe = reliefMesh.mesh;
    nearSide = tileRelief(globe, segments.width, segments.height);
    const globeMaterial = reliefMesh.material;
    globeGroup.add(globe);
    if (borderOverlay.group) {
      globeGroup.add(borderOverlay.group);
    }

    const sheenShell = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS + 0.006, segments.shellWidth, segments.shellHeight),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: MATERIAL_DEFAULTS.shellIntensity,
        side: THREE.BackSide,
        depthWrite: false
      })
    );
    globeGroup.add(sheenShell);

    // Nicetime can take the land and sea away: only outlines and cities are left, the far side faint behind them
    let tinted = null;
    wireframe = (on, fill) => {
      nicetime.far.value = on ? 0.16 : 1;
      globe.visible = sheenShell.visible = !on;
      if (tinted) tinted.visible = false;
      if (!on || !fill) return;
      tinted ??= globeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 128, 64), countries.land(countries.fill(fill)))).children.at(-1);
      tinted.renderOrder = -1;
      tinted.visible = true;
    };
    const prepareSky = (mesh, texture) => { renderer.initTexture(texture); renderer.compileAsync(mesh, camera, scene); };
    clouds = createClouds(THREE, globeGroup, RADIUS * 1.012, () => isoDay(today()), prepareSky);
    setInterval(showClouds, 600000);
    const ahead = () => {
      if (document.hidden || document.querySelector(".viewport").classList.contains("is-loading")) return setTimeout(ahead, 400);
      skyEarly = canPreload(navigator);
      if (!skyEarly) return;
      showClouds();
      readyModes?.().then(() => renderer.compileAsync(scene, camera)).catch((error) => console.warn("Weather waits for its press:", error.message));
    };
    opened.then(ahead);
    globeMaterialRef = globeMaterial;
    nightSkin(globeMaterial);
    shellMaterialRef = sheenShell.material;

    const applyTerrain = (factor, normalStrength = materialSettings.normalStrength) => {
      reliefMesh.updateTerrain(factor, normalStrength);
      nearSide.measure();
      if (borderOverlay.updateTerrain) {
        borderOverlay.updateTerrain(factor, normalStrength);
      }
      // Update fireworks + labels terrain exaggeration for next launch
      if (fireworksEnabled) {
        setFireworksTerrainExag(factor);
        setLabelTerrainExag(factor);
        updateLabels();
      }
      globeMaterial.userData.reliefState = {
        terrainExaggeration: factor,
        normalStrength
      };
    };
    globeMaterial.userData.updateRelief = applyTerrain;

    setupTerrainExaggerationControl({
      materialSettings,
      applyTerrain,
      onChange: lightingControls.refresh
    });
    lightingControls.refresh();

    // ── Thermal Layer Integration ──
    const temperatures = setupThermalLayer(globeMaterial, landMaskData, textureWidth, textureHeight, profile.downscaleAtlas, weatherInfo);

    // ── Festival Fireworks Integration ──
    const listings = setupFestivalFireworks({
      motion, takeControl, reduceMotion,
      globeGroup,
      heightSampler,
      landMaskData,
      landMaskWidth: textureWidth,
      landMaskHeight: textureHeight,
      terrainExaggeration: materialSettings.terrainExaggeration,
      camera,
      renderer,
      controls,
      countries,
      borderOverlay,
    });

    // Initialize day label
    updateDayLabel(thermalDay);

    // A frame without listings has the wrong camera offset. Warm up the GPU
    // in parallel, then measure the finished layout before presenting it.
    const timeout = ms => new Promise(resolve => setTimeout(resolve, ms));
    // A place's page opens once it has its picture or its words. It never waits for the globe behind it.
    const pageReady = async () => {
      while (!viewportEl.querySelector(".pl-page :is(.pl-name, .pl-shot.is-on)")) await timeout(60);
      await Promise.race([document.fonts.ready, timeout(1000)]);
    };
    Promise.race([destination ? pageReady() : new Promise(() => {}), Promise.allSettled([
      Promise.race([listings, timeout(12000)]),
      Promise.race([temperatures, timeout(4500)]),
      Promise.race([document.fonts.ready, timeout(2500)])
    ])]).then(async () => {
      // A map link owns its first frame. Give the live renderer a chance
      // to paint. Slow tiles must never hold the place text or controls hostage.
      if (destination && viewportEl.querySelector(".pl-page")) {
        const until = performance.now() + 2600;
        while (performance.now() < until && viewportEl.querySelector(".pl-page") &&
               !viewportEl.querySelector(".sw-preview.ready, .sw-preview-play:not([hidden]), .is-result-map.map-ready")) {
          await timeout(50);
        }
      }
      openingReady = true;
      if (destination && viewportEl.querySelector(".pl-page")) {
        try { sessionStorage.removeItem(retryKey); } catch {}
        const hint = document.getElementById("search-placeholder");
        if (place?.city && hint) hint.textContent = place.city;
        viewportEl.classList.remove("is-loading");
      } else announceFirstFrame = true;
    });

    // ── Deferred States Loading (mobile) ──
    // Load state borders in background after globe is visible
    if (profile.deferStates && !stateLinesGeo) {
      fetchJsonWithFallback(profile.statesSources, { timeoutMs: profile.stateTimeoutMs })
        .then((statesGeo) => {
          const stateOverlay = buildVectorBorderGroup({
            countriesGeo: null,   // skip — already drawn
            stateLinesGeo: statesGeo,
            riversGeo: null,      // skip — already drawn
            lakesGeo: null,       // skip — already drawn
            radius: RADIUS,
            heightSampler,
            landMaskData,
            landMaskWidth: textureWidth,
            landMaskHeight: textureHeight,
            terrainExaggeration: materialSettings.terrainExaggeration,
            normalStrength: materialSettings.normalStrength,
            stateStepDeg: profile.borderStateStepDeg
          });
          if (stateOverlay.group) {
            // they come and go with the rivers and lakes, which Weather leaves out
            const shown = borderOverlay.others[0]?.visible ?? mode !== "nicetime";
            for (const line of stateOverlay.others) { line.visible = shown; borderOverlay.others.push(line); }
            globeGroup.add(stateOverlay.group);
            console.log("Deferred state borders loaded");
          }
        })
        .catch(() => {
          // State borders are optional — fail silently
        });
    }
  } catch (error) {
    if (!announceFirstFrame) throw error;
    console.error("Globe generation failed", error);
    setStatus("Failed to load required globe assets", "warn");
  }

  previous = performance.now();
  render = (now) => {
    if (graphicsUnavailable) return;
    const dt = Math.max(0, Math.min(0.05, (now - previous) * 0.001));
    previous = now;
    // The camera, labels, lights and terrain use the same pose, even during a handoff.
    const priorDistance = camera.position.length();
    const advance = motion.step;
    motion.step = null;
    advance?.(now);
    const waitingForPlace = destination && !drewGlobe && (!openingReady ||
      (!announceFirstFrame && viewportEl.querySelector(".pl-page .sw-preview")));
    // nobody sees the globe under a picture that covers it
    const covered = openingReady && !announceFirstFrame && viewportEl.querySelector(".pl-page.is-new");
    if (!landing && (waitingForPlace || covered || streets?.isFullCityOpen() ||
        (drewGlobe && streets?.isResultMapReady() && !viewportEl.classList.contains("is-falling")))) {
      renderFrameId = requestAnimationFrame(render);
      return;
    }

    if (!_zoomAnimating && !landing) controls.update(dt);
    const idle = !landing && !_zoomAnimating && !interacting && !reduceMotion.matches && now > freezeAutoSpinUntil;
    spin = idle ? spin + (AUTO_SPIN_SPEED - spin) * -Math.expm1(-3 * dt) : 0;
    globeGroup.rotation.y += dt * spin;

    // A mobile panel has its own small canvas. An automatic fly-to may
    // rotate it, but must not enlarge the sphere past the canvas edges.
    if (!landing && !controls.manualZoom && mobileScreen.matches) {
      const gap = priorDistance - controls.maxDistance;
      const immediate = !drewGlobe || reduceMotion.matches || Math.abs(gap) < .001;
      camera.position.setLength(controls.maxDistance + (immediate ? 0 : gap * Math.exp(-12 * dt)));
    }
    // Only soften the edges reached by a manual phone zoom. Keep the
    // complete overview untouched and the city handoff edge to edge.
    const rim = mobileScreen.matches && !landing
      ? Math.round(100 * Math.max(0, Math.min(.14, (controls.maxDistance / camera.position.length() - 1) * .65))) : 0;
    if (rim !== lastRim) {
      lastRim = rim;
      stage.style.setProperty("--rim", rim + "%");
      stage.classList.toggle("zoomed", rim > 0);
    }
    const showMarks = !landing && camera.position.length() >= controls.minDistance - 0.02;
    if (fireworksEnabled && showMarks) updateFireworks(dt, camera, globeGroup);
    updateLabelVisibility(camera, globeGroup, showMarks);
    nicetime.showMapMarks(showMarks);
    const points = getFireworksPoints();
    if (points) points.visible = fireworksEnabled && showMarks;

    if (needsEnvironment) {
      needsEnvironment = false;
      scene.environment ??= createStudioEnvironmentSafe(renderer);
    }
    lightingRig.update();
    nearSide?.look(camera, stage.clientHeight);
    renderer.render(scene, camera);
    if (openingReady) drewGlobe = true;
    if (announceFirstFrame && openingReady) {
      if (renderer.getContext().isContextLost()) return;
      try { sessionStorage.removeItem(retryKey); } catch {}
      announceFirstFrame = false;
      if (statusEl.dataset.state === "warn") document.querySelector(".viewport").classList.remove("is-loading"); // keep what went wrong in view
      else {
        setStatus("Ready", "ok");
        viewportEl.classList.remove("is-loading");
      }
    }
    renderFrameId = requestAnimationFrame(render);
  };
  renderFrameId = requestAnimationFrame(render);
}

function setStatus(text, state) {
  if (graphicsUnavailable && state !== "warn") return;
  statusEl.textContent = text;
  if (state) {
    statusEl.dataset.state = state;
  } else {
    delete statusEl.dataset.state;
  }
}

// ── Thermal Layer ──

function updateDayLabel(calDay) {
  if (_onDay) _onDay(calDay);
  showClouds();
  if (!dateFullEl) return;
  updateWeatherLabel(calDay);
  renderDate(calDay);
}
function renderDate(calDay) {
  if (language() !== "en") {
    const fmt = new Intl.DateTimeFormat(locale(), {year:"numeric",month:rangeActive?"short":"long",day:"numeric"});
    dateFullEl.textContent = rangeActive ? fmt.formatRange(dayDate(rangeStartIdx),dayDate(rangeEndIdx)) : fmt.format(dayDate(calDay));
    return;
  }
  if (!rangeActive) {
    dateFullEl.textContent = `${dayName(calDay)}, ${YEAR}`;
    return;
  }
  const sameMonth = dayDate(rangeStartIdx).getMonth() === dayDate(rangeEndIdx).getMonth();
  const end = sameMonth ? dayDate(rangeEndIdx).getDate() : dayName(rangeEndIdx);
  dateFullEl.textContent = `${dayName(rangeStartIdx)} – ${end}, ${YEAR}`;
}

function updateWeatherLabel(day) {
  if (!weatherLabelEl) return;
  if (mode === "nicetime") {
    weatherLabelEl.textContent = "Temperatures for 2027, sun and rain of 20 years";
    return;
  }
  if (!seasonalDay) return;
  const on = rangeActive ? ` for ${dayName(day)}` : "";
  const issued = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const tier = weatherTier(day);
  weatherLabelEl.textContent =
    tier === "forecast" ? `Temperature forecast${on} · ${forecast.model}, ${issued(forecast.run)}`
    : tier === "seasonal" ? `Seasonal outlook${on}, not a forecast · ECMWF, ${issued(manifest.seasonal.issued)}`
    : tier === "normals" ? `Usual temperatures${on}, 2006–2025, with this year's trend`
    : `Seasonal temperatures${on}, not a forecast`;
}

// "forecast" | "seasonal" | "normals", or null when the manifest can't say.
function weatherTier(day) {
  if (forecastIndex(forecast, day) >= 0) return "forecast";
  return manifest?.horizons && manifest.seasonal ? weatherVintage(day, manifest, forecast).tier : null;
}

// "24 °C forecast for January 3", or the seasonal figure with its own wording.
async function describeWeather(event, selectedDay = thermalDay) {
  const day = weatherDay(event, selectedDay);
  const i = forecastIndex(forecast, day);
  if (i >= 0) {
    const t = tempAt(forecastTemps(forecast, i), event.lat, event.lng);
    return t == null ? "" : `Around ${degrees(t)} on average, forecast for ${dayName(day)}`;
  }
  if (!seasonalDay) return "";
  const t = tempAt(await loadSeasonalTemps(seasonalDay(day)), event.lat, event.lng);
  if (t == null) return "";
  return weatherTier(day) === "seasonal"
    ? `Around ${degrees(t)} on average, seasonal outlook for ${dayName(day)}`
    : `Usually around ${degrees(t)} at this time of year`;
}

function setupThermalLayer(globeMaterial, landMaskData, landMaskWidth, landMaskHeight, downscaleAtlas, weatherInfo) {
  if (!globeMaterial) return;

  if (landMaskData) {
    setLandMask(landMaskData, landMaskWidth, landMaskHeight);
  }

  const forecastTextures = new Map();
  const noTemperature = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  noTemperature.colorSpace = THREE.SRGBColorSpace;
  noTemperature.needsUpdate = true;

  function showMap(texture) {
    if (globeMaterial.map === texture) return;
    const recompile = !globeMaterial.map || !texture;
    globeMaterial.map = texture;
    if (recompile) globeMaterial.needsUpdate = true;
  }

  function applyThermalDay(calDay) {
    thermalDay = calDay;
    if (!thermalEnabled) { showMap(landColors ?? noTemperature); return; }
    const i = forecastIndex(forecast, calDay);
    if (i >= 0) {
      if (!forecastTextures.has(i)) {
        forecastTextures.set(i, createForecastTexture(forecastTemps(forecast, i), { colorway: thermalColorway, blurRadius: thermalBlur }, THREE));
      }
      showMap(forecastTextures.get(i));
    } else if (seasonalDay && isAtlasReady()) {
      setAtlasDay(seasonalDay(calDay));
      showMap(getAtlasTexture());
    }
  }

  async function loadTemperatures() {
    setStatus("Loading temperature data...", "loading");
    const [[meta, dates], latest] = await weatherInfo;
    manifest = meta;
    seasonalDay = seasonalIndex(dates);
    forecast = latest;
    startAtlasBuild(
      dates.length,
      { colorway: thermalColorway, blurRadius: thermalBlur, downscale: downscaleAtlas },
      THREE,
      () => { if (thermalEnabled) applyThermalDay(thermalDay); }
    );
  }

  // Expose applyThermalDay for search slider animation
  _applyThermalDay = applyThermalDay;

  thermalDay = today();
  const initialTemperature = loadTemperatures()
    .catch((error) => console.error("Temperature layer unavailable", error))
    .finally(() => {
      positionThumbs();
      updateDayLabel(thermalDay);
      applyThermalDay(thermalDay);
    });

  // ── Custom dual-thumb slider drag logic ──
  let dragging = null; // null | "a" | "b"
  let dragRaf = 0, latestX = 0, grab = 0, pointer = null;
  for (const step of document.querySelectorAll(".day-step")) step.addEventListener("click",()=>{
    if (dragging || step.disabled) return;
    const delta=Number(step.dataset.step);
    if (rangeActive) {
      rangeEndIdx+=delta;
      applySliderUpdate(rangeStartIdx+delta,"a");
    } else applySliderUpdate(thermalDay+delta,"a");
  });

  function applySliderUpdate(newCalDay, which) {
    if (rangeActive) {
      if (which === "a") rangeStartIdx = Math.min(newCalDay, rangeEndIdx);
      else rangeEndIdx = Math.max(newCalDay, rangeStartIdx);
      thermalDay = which === "a" ? rangeStartIdx : rangeEndIdx;
      setFireworksDayRange(rangeStartIdx, rangeEndIdx);
    } else {
      thermalDay = newCalDay;
      setFireworksDayOfYear(thermalDay);
    }
    positionThumbs();
    updateDayLabel(thermalDay);
    if (thermalEnabled && _applyThermalDay) _applyThermalDay(thermalDay);
    if (searchActive && _showSearchResults) {
      if (currentSearchQuery?._day != null) {
        currentSearchQuery._day = rangeActive ? null : thermalDay;
        currentSearchQuery._context = { day: currentSearchQuery._day };
      }
      _showSearchResults();
    }
    else if (topListActive && _refreshTopList) _refreshTopList();
    _onMapDay?.(isoDay(thermalDay));
    _onScrub?.(...(rangeActive ? [rangeStartIdx, rangeEndIdx] : [thermalDay, thermalDay]));
    if (fireworksEnabled) {
      updateLabels();
      previewFireworks(thermalDay);
    }
  }

  const draggedDay = () => !rangeActive ? thermalDay : dragging === "a" ? rangeStartIdx : rangeEndIdx;
  function onPointerMove(e) {
    if (e.pointerId !== pointer) return;
    latestX = e.clientX - grab;
    if (!dragging || dragRaf) return;
    dragRaf = requestAnimationFrame(() => {
      dragRaf = 0;
      const day = pxToIdx(latestX);
      if (day !== draggedDay()) applySliderUpdate(day, dragging);
    });
  }

  function onPointerUp(e) {
    if (e.pointerId !== pointer) return;
    pointer=null;
    cancelAnimationFrame(dragRaf);
    dragRaf = 0;
    const day = pxToIdx(e.clientX - grab);
    if (e.type === "pointerup" && day !== draggedDay()) applySliderUpdate(day, dragging);
    dragging = null;
    document.querySelector(".viewport").classList.remove("is-dragging");
    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", onPointerUp);
    document.removeEventListener("pointercancel", onPointerUp);
  }

  function startDrag(which, e) {
    if (dragging || e.button!==0) return;
    e.preventDefault();
    pointer=e.pointerId;
    sliderEl.setPointerCapture?.(pointer);
    const thumb=which==="a"?thumbA:thumbB;
    const rect=thumb.getBoundingClientRect();
    const onHandle = e.target === thumbA || e.target === thumbB;
    grab=onHandle ? e.clientX-rect.left-rect.width/2 : 0;
    dragging = which;
    document.querySelector(".viewport").classList.add("is-dragging"); // the globe comes forward, for the fireworks
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerUp);
    if (!onHandle) applySliderUpdate(pxToIdx(e.clientX), which);
  }

  if (sliderEl) {
    // Touch areas overlap for short ranges. Use distance, not stacking order.
    sliderEl.addEventListener("pointerdown", (e) => {
      let which = "a";
      if (rangeActive) {
        const center = node => {
          const r = node.getBoundingClientRect();
          return r.left + r.width / 2;
        };
        if (e.clientX > (center(thumbA) + center(thumbB)) / 2) which = "b";
      }
      startDrag(which, e);
    });

    // Keyboard support on thumbs
    function onThumbKey(which, e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const day = rangeActive ? (which === "a" ? rangeStartIdx : rangeEndIdx) : thermalDay;
      applySliderUpdate(Math.max(sliderMin, Math.min(day + delta, sliderMax)), which);
    }

    if (thumbA) thumbA.addEventListener("keydown", (e) => onThumbKey("a", e));
    if (thumbB) thumbB.addEventListener("keydown", (e) => onThumbKey("b", e));
  }

  // Initial thumb position
  positionThumbs();
  return initialTemperature;
}

// ── Festival Fireworks ──

function setupFestivalFireworks({
  motion, takeControl, reduceMotion,
  globeGroup,
  heightSampler,
  landMaskData,
  landMaskWidth,
  landMaskHeight,
  terrainExaggeration,
  camera,
  renderer,
  controls,
  countries,
  borderOverlay,
}) {
  let eventIdeas;
  // A mode pressed while the events still load is opened once they are there.
  // Without an address the page opens on today's events around whoever opens it.
  let pressedEarly = null, modesReady = false;
  let myCity = null; // that city: the home that was chosen, else the one of the connection, else the one of the clock
  const connection = location.hash ? null : cityOfConnection().catch(() => null);
  document.querySelectorAll("#modes .mode").forEach((b) => b.addEventListener("click", () => {
    if (!modesReady) pressMode(pressedEarly = b.dataset.mode);
    else if (b.dataset.mode === "events" && mode === "events" && myCity && !searchActive && festivalInfoEl.style.display === "none") showAroundMe();
    else if (b.dataset.mode !== wanted) { still = true; setMode(b.dataset.mode, { keepSearch: true }); }
  }));
  // Auto-enable festivals on startup
  const listings = (async () => {
    setStatus("Loading events...", "loading");
    try {
      const events = await loadFestivalData();
      // Preflight the same directions used by labels and fireworks, including
      // future events added independently of the static elevation pack.
      if (!profile.skipRegionalOverlays) await withRegionalDetail(() => {
        const check = f => {
          const dir = lonLatToDirection(f.lng, f.lat);
          heightSampler.sample(
            Math.atan2(dir.z, dir.x) * LONGITUDE_ORIENTATION / (Math.PI * 2) + 0.5,
            0.5 - Math.asin(clamp(dir.y, -1, 1)) / Math.PI
          );
        };
        for (const f of events) {
          check(f);
          if (hasRoute(f)) forEachRoutePoint(f.path, check);
        }
      });
    } catch (error) {
      console.error("Events unavailable", error);
      setStatus("The events couldn't be loaded. Check the connection and reload the page.", "warn");
      return;
    }
    setStatus("Building fireworks...", "loading");
    createFireworks({
      radius: RADIUS,
      heightSampler,
      landMaskData,
      landMaskWidth,
      landMaskHeight,
      terrainExaggeration,
    });
    globeGroup.add(getFireworksPoints());
    setFireworksDayOfYear(thermalDay);
    createLabelSystem(globeGroup, heightSampler, landMaskData, landMaskWidth, landMaskHeight, terrainExaggeration, camera, renderer);
    getFireworksPoints().visible = true;
    buildCategoryFilters();
    setupModes();
    setVisibilityFilter(passesVisibilityFilter);
    rankEvents(getFestivals());
    updateLabels();
    if (!location.hash) await welcome();
    learnEvents(getFestivals());
    eventIdeas = buildPlaceholders(getFestivals());
    setStatus("Ready", "ok");
    modesReady = true;
    // Warm shared tab data once the first screen is usable.
    if (onPhone() && canPreload(navigator)) {
      const warmTabs = () => {
        if (document.hidden || mode !== "events") return;
        Promise.allSettled([nicetime.loadNicetime(), heightSampler.completeDetail?.(),
          import("./plan-mode.js?v=2028.70"), import("./trip-line.js?v=2027.48")]);
      };
      opened.then(() => (window.requestIdleCallback ? window.requestIdleCallback(warmTabs, { timeout: 1500 }) : setTimeout(warmTabs, 600)));
    }
    if (pressedEarly && pressedEarly !== mode) {
      const run = typedEarly;
      setMode(pressedEarly, { keepSearch: true });
      if (wanted !== mode) typedEarly = run; // what was typed waits for the cities too
    } else if (typedEarly) {
      const run = typedEarly;
      typedEarly = null;
      run();
    } else if (askedAddress()) {
      const question = askedAddress();
      await setMode("plan");
      if (mode === "plan") _searchFor(question);
    } else if (location.hash) await openAddressed();
  })();

  // Opened without an address: the day's fireworks, with the globe turned to one's own city.
  // No permission is asked: the connection says which city, and a slow answer isn't waited for.
  async function welcome() {
    let home = null;
    try { home = JSON.parse(localStorage.getItem("small-world.nicetime"))?.home; } catch {}
    const spot = home?.lat != null ? null : await Promise.race([connection, new Promise((go) => setTimeout(go, 1200))]);
    const key = nicetime.cityKey(home?.name ?? clockCity());
    myCity = spot?.city ? spot : home?.lat != null ? { city: home.name, country: home.country, lat: home.lat, lng: home.lng }
      : getFestivals().find((e) => nicetime.cityKey(e.city) === key) ?? null;
    if (myCity) myCity = { city: myCity.city, country: myCity.country, lat: myCity.lat, lng: myCity.lng };
    if (!myCity || typedEarly || (pressedEarly && pressedEarly !== "events")) return;
    rotateToResults([myCity], { center: true });
    showFront();
  }
  // The front page is the globe alone, in the middle, over one's own city. Pressing Events opens the day's list there.
  function showFront() {
    near = null;
    showTopFestivals();
    if (!topListActive) festivalInfoEl.style.display = "none";
    listOverGlobe(false);
  }
  function showAroundMe() {
    near = myCity;
    showTopFestivals();
  }

  // Build 4 supercategory toggle buttons (pinned, independent of list)
  function buildCategoryFilters() {
    // Remove existing filter row if rebuilding
    const old = document.querySelector("#event-filters");
    if (old) old.remove();

    const row = document.createElement("div");
    row.id = "event-filters";
    row.className = "super-filters";

    for (const cat of SUPER_CATEGORIES) {
      const btn = document.createElement("button");
      btn.className = "cat-toggle";
      btn.dataset.cat = cat;
      btn.textContent = tr(cat);
      btn.addEventListener("click", () => {
        if (enabledCategories.has(cat) && enabledCategories.size === 1) {
          // Already the only active one — deselect to show all
          enabledCategories.clear();
        } else {
          // Exclusive selection — only this vertical
          enabledCategories.clear();
          enabledCategories.add(cat);
        }
        near = null;
        place = null;
        // Update all button visuals
        row.querySelectorAll(".cat-toggle").forEach(b => {
          b.classList.toggle("is-on", enabledCategories.has(b.dataset.cat));
        });
        // Leave detail view: zoom out, clear single-festival filter, hide detail elements
        zoomOutFromDetail();
        setFireworksSearchResults(null);
      hideDetail();
        // Refresh the list
        updateLabels();
        if (searchActive && _showSearchResults) {
          _showSearchResults();
        } else if (enabledCategories.size > 0 && _refreshTopList) {
          _refreshTopList();
        } else {
          // Nothing selected — hide the list
          hideList();
          if (festivalInfoEl) festivalInfoEl.style.display = "none";
        }
      });
      row.appendChild(btn);
    }

    // Add to viewport, positioned independently
    document.querySelector(".viewport").appendChild(row);
  }

  // ── Modes ──

  let near = null;                                         // Events: list around this place, nearest first
  let nice = null;                                         // Nicetime, once its cities are loaded
  let spots = null;                                        // Places, once the cities are loaded
  let wanted = "events";                                   // the mode last pressed, while its cities load
  let _leaveSearch = null;                                 // set by setupSearch
  let _findPlaces = null;                                  // set by setupSearch
  let _searchFor = null;                                   // set by setupSearch
  const searchBox = document.getElementById("search-input");
  let _resumeSearch = null;
  let _writeSearch = null;                                 // set by setupSearch
  let _freshIdeas = null;                                  // set by setupSearch
  const levels = document.createElement("div");
  const monthsEl = document.getElementById("months");
  const onPhone = () => window.matchMedia("(max-width: 640px)").matches;

  function setupModes() {
    levels.id = "nicetime-filters";
    levels.className = "super-filters";
    levels.hidden = true;
    for (const [level, text] of [["around", "near me"], ["regions", "regions"], ["countries", "countries"], ["cities", "cities"]]) {
      const b = document.createElement("button");
      b.className = "cat-toggle";
      b.dataset.level = level;
      b.textContent = tr(text);
      b.addEventListener("click", () => { leaveSearch(); nice.pressed(level); });
      levels.append(b);
    }
    document.querySelector(".viewport").appendChild(levels);

    // The twelve months under the slider, in Nicetime.
    monthsEl.append(...Array.from({ length: 12 }, (_, m) => {
      const b = el("button", "", monthName(m)[0]);
      b.type = "button";
      monthButton(b,m);
      b.addEventListener("click", () => goToMonth(m));
      return b;
    }));

    _onDay = (day) => {
      markMonth();
      if (mode === "nicetime" && nice) nice.turn();
    };
  }

  const thisMonth = () => dayDate(thermalDay).getMonth();
  const markMonth = () => [...monthsEl.children].forEach((b, m) => b.setAttribute("aria-pressed", String(m === thisMonth())));

  // The same day of another month, or its last one.
  function goToMonth(m) {
    const day = Math.min(dayDate(thermalDay).getDate(), new Date(YEAR, m + 1, 0).getDate());
    if (_slideTo) _slideTo(dateToCalDay(new Date(YEAR, m, day)));
  }

  // Everything Nicetime may ask of the globe and the panel.
  const wireButton = document.getElementById("wire");
  wireButton.addEventListener("click", () => nice?.toggleWire());
  const forNicetime = {
    month: thisMonth, day: () => thermalDay, goToMonth, onPhone, leaveSearch,
    place: () => place,
    setPlace(p) {
      // Complete a picked city, but keep a compound query on a month redraw.
      if (p?.city && (!searchBox.value || p.city !== place?.city || p.country !== place?.country)) {
        _writeSearch(p.city);
      }
      place = p; nicetime.mark(p); preloader.select(p);
    },
    pressLevel: (level) => levels.querySelectorAll(".cat-toggle").forEach((b) => b.classList.toggle("is-on", b.dataset.level === level)),
    showRows, showPage,
    clear() { hideDetail(); hideList(); listOverGlobe(false); },
    scroll(to) { if (to != null) festivalInfoEl.scrollTop = to; return festivalInfoEl.scrollTop; },
    searching: () => searchActive,
    searchAgain: () => _findPlaces(),
    say: (text) => setStatus(text, "warn"),
    zoomTo: zoomToFestival, zoomOut: zoomOutFromDetail,
    flyTo({ lat, lng, reach }) { // far enough to see the whole of it
      zoomToFestival({ lat, lng }, { dist: Math.max(3.4, Math.min(5.6, RADIUS * Math.cos(reach) + (RADIUS * Math.sin(reach)) / 0.19)) });
    },
    openStreets, planLink,
    paint({ borders, fill, wire = false }) {
      wireframe(wire, fill);
      wireButton.setAttribute("aria-pressed", String(wire));
      if (borderOverlay.countryLayer) paintBorders(borderOverlay.countryLayer, borders);
      for (const line of borderOverlay.others) line.visible = !borders;
      landColors = fill && countries.fill(fill);
      if (_applyThermalDay) _applyThermalDay(thermalDay);
    },
    tintMonths(year) {
      const track = document.querySelector(".slider-track");
      track.style.background = year ? `linear-gradient(90deg, ${year.map((y, m) => `rgb(${y.color.join()}) ${((m + 0.5) / 12) * 100}%`).join()})` : "";
    },
  };

  // ── Plan ──

  let plan = null, tripLine = null;
  let planning = null;
  const makePlan = () => planning ??= (async () => {
    const [{ createPlanMode }, { createTripLine }] = await Promise.all([import("./plan-mode.js?v=2028.70"), import("./trip-line.js?v=2027.48")]);
    tripLine ??= createTripLine(globeGroup);
    plan = await createPlanMode(forPlan);
  })().catch((error) => { planning = null; throw error; });
  async function startPlan() {
    if (!plan) {
      showRows("", [], () => null);
      const slow = setTimeout(() => { if (mode === "plan" && !plan) showRows("", [], () => null, [note("Loading…")]); }, 700);
      try {
        await makePlan();
      } catch (error) {
        console.error("Plan unavailable", error);
        dispatchEvent(new Event("small-world:file-missing"));
        if (mode === "plan") showRows("", [], () => null, [note("This page couldn't be loaded. Check the connection and try again.")]);
        return;
      } finally { clearTimeout(slow); }
    }
    if (mode !== "plan") return;
    plan.start();
    if (searchBox.value.trim()) _findPlaces(); // asked while this page loaded
  }
  // Back returns to the plan and its question.
  function fromPlan() {
    if (mode !== "plan") return;
    history.replaceState({ plan: true }, "");
    history.pushState(null, "", location.pathname + location.search);
  }
  _onScrub = (from, to) => { if (mode === "plan") plan?.days(from, to); };
  const forPlan = {
    events: () => getFestivals() || [], isOpen: () => mode === "plan",
    home: () => nice?.about.home() ?? null,
    show: (nodes) => { if (mode === "plan") showRows("", [], () => null, nodes); },
    scroll: forNicetime.scroll, day: (day) => _slideTo?.(day),
    turnTo: (places) => (places.length === 1 ? zoomToFestival(places[0], { dist: 4.6 }) : rotateToResults(places)),
    route(stops, legs) {
      if (mode !== "plan") return;
      tripLine.set(legs);
      // Until there is a stop, the day's fireworks stay on the globe.
      fireworksEnabled = getFireworksPoints().visible = !stops.length;
      if (stops.length) setFireworksSearchResults(null);
      setLabelPlaces(stops.length ? stops.map((s) => ({ ...s, city: s.name })) : null, { dots: stops.length > 0 });
      updateLabels();
    },
    // What was asked is in the address, and the slider shows its days.
    asked(text, q) {
      addressAsked(text);
      if (!q || trips.trip().stops.length) return;
      if (q.open) { if (rangeActive) { deactivateRange(); _slideTo?.(dateToCalDay(new Date())); } return; }
      deactivateRange();
      _slideTo?.(q.from);
      if (q.to > q.from) activateRange(q.from, q.to);
    },
    pins(events, cities = []) {
      if (mode !== "plan" || trips.trip().stops.length) return;
      setLabelPlaces(cities.length ? cities : null, { dots: cities.length > 0 });
      searchResults = events ?? [];
      setFireworksSearchResults(events);
      updateLabels();
    },
    // For words Plan doesn't know. "Golf in Portugal" is for Places when no event has it.
    searchElse(text) {
      const events = !asksForPlaces(text) || searchFestivals(getFestivals() || [], parseSearchQuery(text)).length;
      return { say: `Search ${events ? "Events" : "Places"} for “${text}”`, go: () => (events ? setMode("events").then(() => { if (mode === "events") _searchFor(text); }) : askPlaces(text)) };
    },
    clearSearch: () => { _leaveSearch(); deactivateRange(); plan.asked(); plan.redraw(); },
    openEvent: async (e, day) => { fromPlan(); await setMode("events"); if (mode === "events") showFestivalInfo(e, { zoom: true, context: { day } }); },
    async openCity(s) { fromPlan(); await setMode("nicetime"); if (mode === "nicetime") nice.openSaved({ kind: "city", name: s.name, country: s.country, lat: s.lat, lng: s.lng }); },
    locate: (then) => nice.about.locate(() => then(nicetime.cityFor(nice.about.home())), () => setStatus(NOT_PLACED, "warn")),
    get forGo() { return forGo; },
  };
  // "Add to plan", wherever a city or an event is shown. Once it is in, the same link opens the plan.
  function planLink(where, stay = () => ({})) {
    const b = el("button", "fi-link plan-add");
    const say = () => { const on = trips.isPlanned(where); b.dataset.planLabel = on ? "In your plan" : "Add to plan"; b.textContent = tr(b.dataset.planLabel); b.setAttribute("aria-label", on ? `${where.name} is in your plan. Open it` : `Add ${where.name} to your plan`); };
    b.type = "button";
    b.addEventListener("click", (e) => { e.stopPropagation(); if (trips.isPlanned(where)) setMode("plan"); else { trips.add(where, stay()); say(); } });
    b.addEventListener("keydown", (e) => e.stopPropagation());
    say();
    return b;
  }
  // The days an event asks for: all of it when it is short, its best days or the coming ones when it is long.
  function daysThere(e) {
    const first = Math.max(dayIndex(e.start), Math.min(LAST, localDay(e.zone, new Date())), 0), last = Math.min(LAST, dayIndex(e.end || e.start));
    if (last < first) return {};
    const peak = (e.peaks ?? []).map(dayIndex).find((d) => d >= first), from = last - first > 4 && peak != null ? Math.max(first, peak - 1) : first;
    return { from: isoDay(from), to: isoDay(Math.min(LAST, Math.max(from + 1, Math.min(last, from + 4)))) };
  }

  // Everything "Where should I go?" may ask of the globe and the panel.
  const forGo = {
    events: () => getFestivals() || [],
    home: () => nice?.about.home() ?? null,
    me: () => aboutYou({ home: nice?.about.home() ?? null, temperature: nice?.about.temperature() ?? null }),
    ask: (text) => _searchFor(text),
    write(text) { _writeSearch(text); addressAsked(text); },
    locate: (then) => nice.about.locate(() => { const h = nice.about.home(); then(nicetime.cityFor(h)); }, () => setStatus(NOT_PLACED, "warn")),
    planLink,
    show: (nodes) => showRows("", [], () => null, nodes),
    scroll: forNicetime.scroll,
    turnTo: (places) => rotateToResults(places),
    openEvent: (e, day) => forPlan.openEvent(e, day),
    findPlaces(text) {
      // Back returns to the plan and its question, whatever Places adds to the history.
      const state = { plan: true, asked: askedAddress() }, bare = location.pathname + location.search;
      if (mode === "plan") { history.replaceState(state, "", bare); history.pushState(state, "", bare); }
      askPlaces(text);
    },
    async openCity(where) {
      fromPlan();
      await setMode("nicetime");
      if (mode === "nicetime") nice.openSaved({ kind: "city", name: where.city, country: where.country, lat: where.lat, lng: where.lng });
    },
  };

  function leaveSearch() {
    if (_leaveSearch) _leaveSearch();
    document.getElementById("search-input")?.blur();
  }

  function startSpots() {
    spots ??= createPlacesMode(forSpots);
    spots.start();
  }

  // A home chosen or removed in Preferences counts at once, not at the next visit.
  async function moveHome() {
    const home = nice?.about.home(), spot = home ? { ...home, city: home.name } : await connection;
    if (!spot?.city || (myCity && nicetime.cityKey(myCity.city) === nicetime.cityKey(spot.city) && myCity.country === spot.country)) return;
    const listed = near && near === myCity;
    myCity = { city: spot.city, country: spot.country, lat: spot.lat, lng: spot.lng };
    if (mode !== "events" || searchActive || festivalInfoEl.classList.contains("is-page")) return;
    still = false;
    rotateToResults([myCity], { center: true });
    if (listed) showAroundMe();
  }

  // ── Me ──
  // Its own files and the city list come the first time it is opened.
  const mePanel = document.querySelector("#me-panel");
  let me = null, before = "", meBefore = "", measured = "", previousLanguage = "";
  const aboutNow = () => nice ? JSON.stringify([units(), nice.about.home(), nice.about.temperature(), nice.about.saved()]) : "";
  const meNow = () => JSON.stringify([aboutYou(), nice?.about.home(), nice?.about.temperature()]);
  const showMe = setupSheet(document.querySelector("#me"), mePanel, {
    async onShow() {
      try {
        if (!me) {
          mePanel.textContent = "Loading…";
          const [{ createMe }] = await Promise.all([import("./me-view.js?v=2028.70"), nicetime.loadNicetime()]);
          nice ??= createNicetimeMode(forNicetime);
          spots ??= createPlacesMode(forSpots);
          const from = (go) => (x) => { showMe(false, { focus: false }); go(x); };
          me ??= await createMe(mePanel, {
            weather: nice.about, places: spots.kept, close: () => showMe(false),
            openCity: from(async (s) => { await setMode("nicetime"); if (mode === "nicetime") nice.openSaved(s); }),
            openPlace: from((p) => { leaveSearch(); spots.openSaved(p); openAddressed(); }),
            openEvent: from((kept) => { const e = (getFestivals() || []).find((x) => x.id === kept.id); if (e) forSpots.openEvent(e, {}); else setStatus(`${kept.name} is no longer listed`, "warn"); }),
          });
        }
        before = aboutNow();
        meBefore = meNow();
        previousLanguage = language();
        measured = units();
        if (!mePanel.hidden) me.front();
      } catch (error) {
        console.error("Me unavailable", error);
        mePanel.textContent = "This page couldn't be loaded. Check the connection and try again.";
      }
    },
    onHide() {
      if (!me) return;
      const languageChanged = previousLanguage !== language();
      const meChanged = languageChanged || meNow() !== meBefore;
      if (meChanged) moveHome();
      meBefore = meNow();
      if (mode === "nicetime") { if (meChanged || aboutNow() !== before) nice.redraw(); return; }
      const unitsChanged = languageChanged || units() !== measured;
      measured = units();
      if (unitsChanged) {
        if (mode === "plan") plan?.redraw();
        else if (mode !== "events") spots.redraw();
        else if (shownEvent && festivalDetailEl.style.display !== "none" && festivalDetailEl.firstChild) { const y = festivalInfoEl.scrollTop; showFestivalInfo(...shownEvent); festivalInfoEl.scrollTop = y; }
      } else if (meChanged) {
        if (mode === "plan") plan?.redraw();
        else if (mode !== "events") spots.redraw();
      }
    },
  });

  // An address that names a city, a search or a place opens there, and Back goes through them.
  const openAddressed = () => { const next = addressed(); if (next && next === mode) spots.start(); else if (next) return setMode(next); };
  window.addEventListener("popstate", (e) => {
    if (landing) return;
    if (askedAddress()) { const asked = askedAddress(); setMode("plan").then(() => { if (mode === "plan") _searchFor(asked); }); }
    else if (addressed()) openAddressed();
    else if (e.state?.plan) setMode("plan").then(() => { if (mode === "plan" && e.state.asked) _searchFor(e.state.asked); });
    else if (mode === "places") setMode("events");
  });

  // "Where should I go?" has an address too: #go/ and the question.
  const askedAddress = () => { try { return location.hash.startsWith("#go/") ? decodeURIComponent(location.hash.slice(4)) : ""; } catch { return ""; } };
  const addressAsked = (text) => {
    if (!text && !location.hash.startsWith("#go/")) return;
    history.replaceState(null, "", location.pathname + location.search + (text ? `#go/${encodeURIComponent(text)}` : ""));
  };

  const START = {
    events() {
      setFireworksDayOfYear(thermalDay);
      near = place;
      if (place) showTopFestivals();
      else showFront();
    },
    nicetime() {
      markMonth();
      nice.start();
    },
    plan: () => startPlan(),
    places: startSpots,
  };

  // Every mode but Events needs the city list, which loads the first time.
  // A search typed meanwhile is meant for the new mode, so it waits for that.
  let typedEarly = null;
  const asksForTrip = (query) => Boolean(query) && nicetime.isLoaded() && !nicetime.findCities(query)[0]?.exact && Boolean(readWish(query));
  const idle = () => new Promise((go) => (window.requestIdleCallback ?? setTimeout)(go, { timeout: 400 }));
  function makeCities() {
    nicetime.createCities(globeGroup);
    nice ??= createNicetimeMode(forNicetime); // its settings choose which cities every mode shows
  }
  readyModes = async () => {
    await Promise.all([nicetime.loadNicetime(), heightSampler.completeDetail?.()]);
    await idle();
    if (!nice) {
      makeCities();
      if (mode === "events") nicetime.showCities(false);
    }
    await idle();
    const layer = borderOverlay.countryLayer;
    if (layer && mode !== "nicetime") {
      prepareBorders(layer);
      for (const material of [layer.painted, layer.plain]) { layer.line.material = material; renderer.compile(layer.line, camera, globeGroup.parent); }
    }
    await idle();
    await prepareNames(nicetime.bigCities(), camera, globeGroup.parent, breaths(4));
    if (!canPreload(navigator)) return;
    while (!getFestivals()?.length) await new Promise((go) => setTimeout(go, 400));
    await idle();
    makePlan().then(() => plan.warm()).catch(() => {}); // its first list is there when its tab is pressed
  };
  let modeRequest = 0;
  async function setMode(next, { keepSearch = false } = {}) {
    const request = ++modeRequest;
    wanted = next;
    typedEarly = null;
    pressMode(next);
    // A tab switch keeps the input editable while the city index arrives.
    // Back, shared links and explicit panel actions supply their own destination.
    if (!keepSearch) leaveSearch();
    if (next !== "events" && (!nicetime.isLoaded() || heightSampler.needsDetail?.())) {
      setStatus("Loading cities...", "loading");
      try {
        // Cities, searches and pins can land anywhere in a mountain patch.
        // Fetch its complete grid in parallel with the first city index.
        await Promise.all([nicetime.loadNicetime(), heightSampler.completeDetail?.()]);
      } catch (error) {
        if (request !== modeRequest) return;
        console.error("Cities unavailable", error);
        setStatus("The city list couldn't be loaded. Check the connection and try again.", "warn");
        if (wanted === next) { pressMode(wanted = mode); typedEarly = null; }
        return;
      }
      if (request !== modeRequest) return;
      setStatus("Ready", "ok");
    }
    if (next !== "events") {
      makeCities();
    }
    if (mode === next) return;
    const query = searchBox.value.trim();
    const pending = typedEarly;
    typedEarly = null;
    if (keepSearch || query) leaveSearch();

    // Resolve against the city index, even if Events has no results on this day
    // or its input debounce hasn't fired. Don't guess a city from a prefix.
    let target = place;
    if (query && next !== "events") {
      const exactCity = text => {
        const hit = nicetime.findCities(text)[0];
        return hit?.exact ? nicetime.city(hit.i) : null;
      };
      const cities = parseSearchQuery(query).cities;
      target = query === place?.name ? place : exactCity(query)
        ?? (cities?.length === 1 ? exactCity(cities[0]) : null);
      place = target;
    }
    // The same words, in the way each mode takes them: "Art in Asia in March" lists events in Events and cities in Plan.
    const label = next === "plan" ? (pending || asksForTrip(query) ? query : "")
      : mode === "plan" && query && !pending ? (next === "events" ? plan?.plain(query) ?? "" : asksForTrip(query) ? "" : query)
      : query || (keepSearch && target?.city) || "";
    const reveal = dissolve();
    drawFor(next);
    START[next]();
    reveal();
    if (label) {
      // Searched in the new mode while its cities loaded, and more than a city: "museum in Paris"
      const asked = pending && target && ![target.city, target.name].some((n) => n?.toLowerCase() === query.toLowerCase());
      if (next === "plan") _resumeSearch(label);
      else if (next !== "events" && target && !asked) {
        _writeSearch(label);
        // Weather describes a city. Keep the original venue for Nearest.
        if (target.name && next === "nicetime") place = target;
      } else if (pending) { _writeSearch(label); pending(); }
      else _resumeSearch(label);
    }
  }

  // What a tab changes on the globe (colors, dots, names, the place it has on a phone) comes at once. So the
  // globe as it was stays on top as a picture, and goes away over the new one, moving along with it.
  let ghost = null;
  function dissolve() {
    const from = stage.getBoundingClientRect(), look = getComputedStyle(stage), ms = 420, ease = "cubic-bezier(.3, 0, .2, 1)";
    ghost?.remove();
    ghost = null;
    if (landing || matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector(".viewport").classList.contains("is-loading")) return () => {};
    const seen = look.visibility === "visible" && Number(look.opacity) > 0 && from.width > 0;
    let shot;
    const map = streets?.mapPicture(); // beside the words in Places, in place of the globe
    if (map) {
      shot = ghost = map;
      stage.after(shot);
    } else if (seen) {
      shot = ghost = document.createElement("canvas");
      const live = renderer.domElement;
      shot.width = live.width; shot.height = live.height;
      renderer.render(globeGroup.parent, camera);
      shot.getContext("2d").drawImage(live, 0, 0);
      shot.className = "stage-ghost";
      shot.setAttribute("aria-hidden", "true");
      Object.assign(shot.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
        opacity: look.opacity, maskImage: look.maskImage, maskComposite: look.maskComposite });
      stage.after(shot);
    }
    freezeAutoSpinUntil = Math.max(freezeAutoSpinUntil, performance.now() + ms + 400);
    return () => requestAnimationFrame(() => {
      for (const old of document.querySelectorAll(".stage-ghost")) if (old !== shot) old.remove(); // the map's own, as it closed
      const to = stage.getBoundingClientRect(), there = getComputedStyle(stage).visibility === "visible" && to.width > 0;
      const dx = to.left + to.width / 2 - from.left - from.width / 2, dy = to.top + to.height / 2 - from.top - from.height / 2;
      const moved = seen && there && Math.hypot(dx, dy) > 1;
      // A map has straight edges, so it goes first and the globe comes up after it
      if (there && !seen) stage.animate([{ opacity: 0 }, {}], { duration: ms, delay: map ? 160 : 0, easing: "ease-out", fill: "backwards" });
      if (moved) stage.animate([{ transform: `translate(${-dx}px, ${-dy}px)` }, { transform: "none" }], { duration: ms, easing: ease });
      if (!shot) return;
      shot.animate([{}, { opacity: 0, transform: moved ? `translate(${dx}px, ${dy}px)` : "none" }], { duration: map ? (onPhone() ? 140 : 220) : ms, easing: ease, fill: "forwards" })
        .finished.catch(() => {}).then(() => { shot.remove(); if (ghost === shot) ghost = null; });
    });
  }

  function pressMode(name) {
    document.querySelectorAll("#modes .mode").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === name)));
  }

  function drawFor(next) {
    controls.manualZoom = false;
    if (onPhone() && !landing) {
      document.querySelector(".viewport").classList.remove("is-close");
      preDetailZoom = null;
      ++motion.id;
      _zoomAnimating = false;
    }
    if (mode === "nicetime") nice.stop();
    if (mode === "places") spots.stop();
    if (mode === "plan") { plan?.stop(); tripLine?.clear(); deactivateRange(); setFireworksSearchResults(null); searchResults = []; }
    mode = next;
    const events = mode === "events";
    const festive = events || (mode === "plan" && !trips.trip().stops.length);
    if (mode === "plan") enabledCategories.clear(), document.querySelectorAll("#event-filters .cat-toggle").forEach((b) => b.classList.remove("is-on"));
    fireworksEnabled = festive;
    thermalEnabled = mode !== "nicetime";
    showClouds();
    getFireworksPoints().visible = festive;
    if (location.hash && !askedAddress() && (events || mode === "nicetime" || mode === "plan")) history.pushState(null, "", location.pathname + location.search);
    nicetime.showCities(mode === "nicetime"); // Places shows them itself, while a city is being chosen
    nicetime.mark(null);
    document.getElementById("event-filters").hidden = !events;
    levels.hidden = monthsEl.hidden = mode !== "nicetime";
    hideHint();
    document.querySelector(".viewport").classList.toggle("no-filters", !events && mode !== "nicetime");
    document.querySelector(".viewport").classList.toggle("in-events", events);
    for (const [name, on] of [["in-places", mode === "places"], ["in-plan", mode === "plan"]]) document.querySelector(".viewport").classList.toggle(name, on);
    document.querySelector(".viewport").classList.toggle("in-nicetime", mode === "nicetime");
    topListActive = false;
    setLabelPlaces(festive ? null : mode === "plan" ? [] : nicetime.bigCities());
    updateLabels();
    if (_applyThermalDay) _applyThermalDay(thermalDay);
    updateWeatherLabel(thermalDay);
    if (_freshIdeas) _freshIdeas();
    hideDetail();
    hideList();
    listOverGlobe(false);
  }

  async function askPlaces(query) {
    await setMode("places");
    if (mode === "places") _searchFor(query);
  }

  // Everything Places may ask of the globe and the panel.
  function isOpenVenue(lat, lng, name) {
    return mode === "places" && place?.name === name && nicetime.kmBetween(place, { lat, lng }) < 0.1;
  }

  function openVenue(lat, lng, name, feature) {
    if (isOpenVenue(lat, lng, name)) return;
    const target = [lat.toFixed(5) + "," + lng.toFixed(5), feature ? "building" : "-", name, feature?.osm || ""].map(encodeURIComponent);
    const hash = "#place/" + target.join("/");
    history.pushState(feature ? { feature, hash } : null, "", hash);
    openAddressed();
  }

  function nearPlace(here) {
    if (mode === "places") { spots.showNear(here, { zoom: true }); return; }
    place = here;
    const coords = [here.lat, here.lng].map(n => n.toFixed(4)).join(",");
    history.pushState(null, "", "#nearest/" + coords + "/" + encodeURIComponent(here.name || here.city));
    setMode("places");
  }

  const forSpots = {
    schedule: () => ({ events: getFestivals() || [], day: isoDay(thermalDay) }),
    nearPlace,
    async openEvent(event, context) {
      await setMode("events");
      if (mode === "events") showFestivalInfo(event, { zoom: true, context });
    },
    place: () => place,
    setPlace(p) { place = p; nicetime.mark(p); preloader.select(p); },
    showRows, showPage, leaveSearch,
    scroll: forNicetime.scroll,
    zoomTo: zoomToFestival, zoomOut: zoomOutFromDetail, flyTo: forNicetime.flyTo,
    turnTo: (p) => rotateToResults([p]),
    searchFor: (query) => _searchFor(query),
    write: (text) => _writeSearch(text),
    home: () => nice?.about.home(),
    openStreets,
    // Their names on the globe, when they are far enough apart to have any. The dots of all other cities are only there to
    // choose one from: around a chosen place, or while it is looked up, they would pass for results.
    spots(list, { choose = false } = {}) {
      nicetime.showCities(choose && !list.length, { plain: true });
      setLabelPlaces(list.length ? list.map((p) => ({ ...p, city: p.name })) : nicetime.bigCities(), { dots: list.length > 0 });
      updateLabels();
    },
    weatherAt(p) {
      const day = isoDay(thermalDay);
      return describeWeather({ lat: p.lat, lng: p.lng, start: day, end: day });
    },
  };

  // ── The 3D city ──

  // Warm the mapping SDK on intent while leaving the globe usable.
  function warmCity(e) {
    if (e.target.closest?.(".fi-street")) preloader.select(place, true);
  }
  // Ahead of any intent: what every regional map needs. A phone waits for a first touch.
  async function warmRegional() {
    document.removeEventListener("pointerdown", warmRegional, true);
    await opened;
    if (canPreload(navigator) && !document.hidden) import("./local-city.js?v=2028.70").then(m => m.prepareRegional()).catch(() => {});
  }
  document.addEventListener("pointerdown", warmRegional, true);
  if (matchMedia("(hover: hover)").matches) opened.then(() => setTimeout(() => (window.requestIdleCallback ?? setTimeout)(warmRegional), 1500));
  document.addEventListener("pointerover", warmCity);
  document.addEventListener("focusin", warmCity);

  _onMapDay = (day) => streets?.showDay(day);

  // Places shows no date, so a day picked elsewhere must not linger there: it is always now
  const mapDay = () => isoDay(mode === "places" ? today() : thermalDay);

  async function openStreets(sel, host, full = false) {
    if (host) {
      streets ??= await import("./local-city.js?v=2028.70");
      if (landing || !host.isConnected) return;
      const dive = mode === "places" && !full && !streets.isLocalCityOpen() && host.closest(".pl-front, .pl-list") ? sink() : null;
      return streets.browseCity(host, full, {
        onDrawn: dive?.fall,
        date: mapDay(), ...sel, name: sel.name || sel.city,
        // The page that opens takes the map along
        onOpenPlace: ({ lat, lng, name, feature }) => openVenue(lat, lng, name, feature),
        onOpenEvent: (id) => {
          const event = getFestivals()?.find((f) => f.id === id);
          if (event) forSpots.openEvent(event);
        },
      }).finally(() => dive?.rise());
    }
    if (landing || streets?.isLocalCityOpen()) return;
    const page = document.querySelector(".viewport");
    const from = { camera: camera.position.clone(), x: globeGroup.rotation.x, y: globeGroup.rotation.y };
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    function landed() {
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      landing = false;
      page.classList.remove("is-landing");
      page.inert = false;
      controls.enabled = true;
    }
    function back() {
      cancelled = true;
      landed();
      flyUp(from, reduced);
    }
    landing = true;
    page.inert = true;
    controls.enabled = false;
    page.classList.add("is-landing");
    const flight = flyDown(sel, reduced, landed);
    try {
      streets ??= await import("./local-city.js?v=2028.70");
      await streets.openLocalCity({
        date: mapDay(),
        ...sel,
        name: sel.name || sel.city,
        autoPeekWiki: sel.autoPeekWiki ?? Boolean(sel.venue || sel.building),
        flight,
        onBack: back,
        onOpenPlace: ({ lat, lng, name, feature }) => {
          if (isOpenVenue(lat, lng, name)) return;
          streets.closeLocalCity();
          openVenue(lat, lng, name, feature);
        },
        onOpenNearest: ({ lat, lng, name }) => {
          streets.closeLocalCity();
          const here = { city: sel.city, country: sel.country, lat, lng, ...(sel.coordPrecision !== "city" && { name }) };
          nearPlace(here);
        },
      });
    } catch (error) {
      if (cancelled) return;
      console.error("3D city unavailable", error);
      if (streets?.isLocalCityOpen()) streets.closeLocalCity();
      else back();
      setStatus("The 3D city couldn't be opened. Check the connection and try again.", "warn");
    }
  }

  // Long lists arrive in pieces as they are scrolled, so all of a country's cities can be listed.
  function showRows(title, rows, toNode, before = [], after = null) {
    hideDetail();
    listOverGlobe(true);
    festivalListEl.replaceChildren(...before);
    if (title) festivalListEl.append(listHeader(title));
    festivalInfoEl.scrollTop = 0;
    const end = document.createElement("div");
    if (after) end.append(after);
    festivalListEl.append(end);
    let shown = 0;
    const more = () => {
      end.before(...rows.slice(shown, shown + 60).map(toNode));
      shown += 60;
      if (shown >= rows.length) watch.disconnect();
    };
    const watch = new IntersectionObserver((seen) => { if (seen.some((x) => x.isIntersecting)) more(); }, { root: festivalInfoEl, rootMargin: "600px" });
    more();
    if (shown < rows.length) watch.observe(end);
    festivalListEl.style.display = "";
    festivalInfoEl.style.display = "";
  }

  // One place's page. On a phone it starts as a short panel over the globe and opens up as it is read.
  function showPage(...nodes) {
    hideList();
    listOverGlobe(false);
    festivalInfoEl.scrollTop = 0;
    festivalInfoEl.classList.add("is-page");
    festivalDetailEl.replaceChildren(...nodes);
    festivalDetailEl.style.display = "";
    festivalInfoEl.style.display = "";
  }
  festivalInfoEl.addEventListener("scroll", () => {
    if (festivalInfoEl.classList.contains("is-page") && onPhone()) listOverGlobe(festivalInfoEl.scrollTop > 8);
  }, { passive: true });

  // On a phone the list covers the globe, so the globe steps back while it is open.
  function listOverGlobe(on) {
    document.querySelector(".viewport").classList.toggle("nt-list-open", on);
  }

  // Scrubbing shows every category until one is chosen. Keep the initial globe quiet.
  function passesCategoryFilter(f) {
    if (enabledCategories.size === 0) return true;
    const cats = (f.cat || "").split(/[,;]/).map(s => s.trim()).filter(Boolean);
    return cats.some(c => enabledCategories.has(SUPER_MAP[c] || "Culture"));
  }

  // Combined visibility filter: search results OR category match
  function passesVisibilityFilter(f) {
    // When search is active, show search result festivals
    if (searchActive && searchResults.length > 0) {
      if (searchResults.includes(f)) return true;
    }
    // Otherwise fall back to category filter
    return passesCategoryFilter(f);
  }

  // Extract descriptive keyword tags from festival name + description + details
  const _TAG_KEYWORDS = [
    // Music genres & ensembles
    ["jazz", "Jazz"], ["blues", "Blues"], ["rock", "Rock"], ["electronic", "Electronic"],
    ["techno", "Techno"], ["house music", "House"], ["edm", "EDM"], ["hip hop", "Hip-Hop"],
    ["hip-hop", "Hip-Hop"], ["reggae", "Reggae"], ["samba", "Samba"], ["tango", "Tango"],
    ["opera", "Opera"], ["classical", "Classical"], ["orchestra", "Orchestra"],
    ["symphon", "Symphonic"], ["chamber music", "Chamber"], ["chamber ensemble", "Chamber"],
    ["choral", "Choral"], ["folk music", "Folk Music"], ["indie", "Indie"],
    ["punk", "Punk"], ["metal", "Metal"], ["soul", "Soul"], ["funk", "Funk"],
    ["gospel", "Gospel"], ["flamenco", "Flamenco"], ["fado", "Fado"],
    // Food & drink
    ["wine", "Wine"], ["beer", "Beer"], ["craft brew", "Craft Beer"], ["sake", "Sake"],
    ["whisky", "Whisky"], ["whiskey", "Whiskey"], ["coffee", "Coffee"],
    ["chocolate", "Chocolate"], ["cheese", "Cheese"], ["truffle", "Truffle"],
    ["seafood", "Seafood"], ["street food", "Street Food"], ["barbecue", "BBQ"],
    ["gastronom", "Gastronomy"], ["oyster", "Oyster"], ["olive", "Olive"],
    // Visual / performing arts
    ["biennale", "Biennale"], ["biennial", "Biennial"], ["triennial", "Triennial"],
    ["contemporary art", "Contemporary Art"], ["sculpture", "Sculpture"],
    ["photograph", "Photography"], ["architecture", "Architecture"],
    ["graffiti", "Graffiti"], ["mural", "Mural"], ["ceramics", "Ceramics"],
    ["textile", "Textile"], ["documentary", "Documentary"], ["animation", "Animation"],
    ["ballet", "Ballet"], ["puppet", "Puppet"], ["circus", "Circus"],
    ["comedy", "Comedy"], ["spoken word", "Spoken Word"], ["poetry", "Poetry"],
    ["cabaret", "Cabaret"],
    // Nature / ritual / activity
    ["solar eclipse", "Eclipse"], ["totality", "Eclipse"], ["solstice", "Solstice"],
    ["pilgrimage", "Pilgrimage"], ["cherry blossom", "Cherry Blossom"], ["sakura", "Cherry Blossom"],
    ["lantern", "Lantern"], ["firework", "Fireworks"], ["ice sculpt", "Ice Sculpture"],
    ["snow", "Snow"], ["kite", "Kite"], ["dragon boat", "Dragon Boat"],
    ["flower", "Flower"], ["garden", "Garden"], ["tulip", "Tulip"],
    ["light art", "Light Art"], ["light install", "Light Art"],
    ["illuminat", "Illumination"], ["parade", "Parade"], ["procession", "Procession"],
    ["marathon", "Marathon"], ["cycling", "Cycling"], ["surf", "Surf"], ["sailing", "Sailing"],
    // Themes
    ["indigenous", "Indigenous"], ["lgbtq", "LGBTQ+"], ["pride", "Pride"],
    ["silk road", "Silk Road"], ["unesco", "UNESCO"],
  ];

  function tagsFor(event) {
    const cats = (event.cat || "").split(/[,;]/).map((c) => c.trim()).filter(Boolean);
    return [...new Set([...cats, ...extractTags(event)])];
  }

  function hideDetail() {
    festivalInfoEl.classList.remove("is-page");
    festivalDetailEl.replaceChildren();
    festivalDetailEl.style.display = "none";
  }

  function hideList() {
    festivalListEl.replaceChildren();
    festivalListEl.style.display = "none";
    if (mode === "events") listOverGlobe(false);
  }

  function showList(heading, events, context) {
    hideDetail();
    festivalListEl.replaceChildren(
      listHeader(heading),
      ...events.map((e) => eventRow(e, { context, tags: tagsFor(e), onOpen: () => showFestivalInfo(e, { zoom: true, context }) }))
    );
    festivalListEl.style.display = "";
    festivalInfoEl.style.display = "";
    if (mode === "events") listOverGlobe(onPhone());
  }

  function extractTags(festival) {
    const primary = ((festival.name || "") + " " + (festival.desc || "")).toLowerCase();
    const extended = festival.details ? `${primary} ${festival.details.toLowerCase()}` : primary;
    const catSet = new Set((festival.cat || "").split(/[,;]/).map((c) => c.trim().toLowerCase()).filter(Boolean));
    const tags = [];
    const seen = new Set();
    for (const sourceText of [primary, extended]) {
      for (const [keyword, label] of _TAG_KEYWORDS) {
        if (catSet.has(label.toLowerCase())) continue;
        if (sourceText.includes(keyword) && !seen.has(label)) {
          seen.add(label);
          tags.push(label);
          if (tags.length >= 3) return tags; // cap at 3 extra sub-genre tags
        }
      }
      if (sourceText === extended) break;
    }
    return tags;
  }

  _refreshTopList = showTopFestivals;
  // Events on the chosen day: surest dates first, then the shortest runs.
  // How rare, important and interesting each event is, unless the list already says
  function rankEvents(events) {
    const withProgramme = new Set(events.map((e) => e.parentId).filter(Boolean));
    const open = new Set(events.filter(e => e.parentId && inferAccess(e) !== "accreditation").map(e => e.parentId));
    for (const e of events) e.rank ??= rankEvent(e, { hasSessions: withProgramme.has(e.id), hasPublicSessions: open.has(e.id) }).rank;
  }

  // The day's most remarkable events first, cancelled ones last
  function byRank(events, day = null) {
    const score = new Map(events.map((e) => [e, dayRankScore(e, day)]));
    return events.sort((a, b) => isOff(a) - isOff(b) || score.get(b) - score.get(a) || a.name.localeCompare(b.name));
  }

  function showTopFestivals() {
    const all = getFestivals();
    if (!festivalInfoEl || !all) return;
    if (enabledCategories.size === 0 && !near) { hideList(); hideDetail(); return; }
    topListActive = true;

    const matching = all.filter(passesCategoryFilter);
    const context = rangeActive ? {} : { day: thermalDay, now: isToday(thermalDay) ? new Date() : undefined };
    const running = rangeActive ? matching.filter(onChosenDates) : eventsOnDay(matching, thermalDay, context);
    const listed = new Set(running);
    // A session in its own event's city is listed on that event's page
    const on = running.filter((e) => !(besideParent(e) && listed.has(parentEvent(e))));
    if (rangeActive) byRank(on);
    if (near) on.sort((a, b) => {
      // A city centroid is not a person's location. Keep the day's ranking
      // within a selected city, then order the surrounding towns by distance.
      if (!near.name && near.city) {
        const local = e => e.city === near.city && (!near.country || e.country === near.country);
        if (local(a) || local(b)) return Number(local(b)) - Number(local(a));
      }
      return nicetime.kmBetween(near, a) - nicetime.kmBetween(near, b);
    });
    if (on.length > 0 && near) {
      showList(`Nearest to ${near.city}`, on, context);
      return;
    }
    if (on.length > 0) {
      const when = !rangeActive && isToday(thermalDay) ? " today" : "";
      showList(`${on.length} result${on.length === 1 ? "" : "s"}${when}`, on, context);
      return;
    }

    // Nothing listed: say so, and offer the next day that has something.
    const last = rangeActive ? rangeEndIdx : thermalDay;
    const later = matching.filter((e) => startsAfter(e, last));
    const nextDay = Math.min(...later.map((e) => span(e)[0]));
    showList(
      later.length ? `Nothing listed yet. Next, ${dayName(nextDay)}` : "Nothing listed yet",
      byRank(later.filter((e) => span(e)[0] === nextDay), nextDay)
    );
  }

  function onChosenDates(e) {
    if (!rangeActive) return isRunning(e, thermalDay);
    const [a, b] = span(e);
    return a <= rangeEndIdx && b >= rangeStartIdx;
  }

  function hideTopList() {
    topListActive = false;
    hideList();
  }

  // Click-to-reveal festival info
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  // Compute canonical camera + globe state for a given lat/lng.
  // Camera always ends on the equatorial plane; globe rotation is absolute.
  // Slight camera elevation so the default view favours the northern hemisphere
  const CAM_ELEVATION = 0.15;

  function canonicalTarget(lat, lng, dist, { tiltScale = 1, lngOffset = 0, elevation = CAM_ELEVATION } = {}) {
    // Globe rotation: absolute values that always produce the same view for a given lat/lng
    const targetRotY = -lng * Math.PI / 180 - Math.PI / 2 - lngOffset * Math.PI / 180;
    const targetRotX = lat * Math.PI / 180 * tiltScale;
    // Camera: slightly above equatorial plane
    const targetCamPos = new THREE.Vector3(0, elevation, dist);
    return { targetRotY, targetRotX, targetCamPos };
  }

  // Swing camera along a spherical arc with a subtle elevation bump
  // Bump scales with angular distance — small moves stay flat, big moves get lift
  function swingCamera(startPos, targetPos, t, swingHeight = 0.15) {
    const startDir = startPos.clone().normalize();
    const targetDir = targetPos.clone().normalize();
    const startDist = startPos.length();
    const targetDist = targetPos.length();
    // Slerp direction (arc around the globe)
    const dir = new THREE.Vector3();
    const dot = Math.max(-1, Math.min(1, startDir.dot(targetDir)));
    const omega = Math.acos(dot);
    if (omega < 0.001) {
      // Nearly same direction — just lerp
      dir.lerpVectors(startDir, targetDir, t);
    } else {
      // An antipodal pair has no unique arc. Choose a horizontal way round,
      // avoiding division by zero or a roll through the pole.
      if (Math.PI - omega < 0.001) {
        const across = new THREE.Vector3(startDir.z, 0, -startDir.x).normalize();
        dir.copy(startDir).multiplyScalar(Math.cos(t * Math.PI)).addScaledVector(across, Math.sin(t * Math.PI));
        dir.addScaledVector(startDir, t).addScaledVector(targetDir, t);
      } else {
        const sinO = Math.sin(omega);
        const a = Math.sin((1 - t) * omega) / sinO;
        const b = Math.sin(t * omega) / sinO;
        dir.copy(startDir).multiplyScalar(a).addScaledVector(targetDir, b);
      }
    }
    dir.normalize();
    // Lerp distance
    const dist = startDist + (targetDist - startDist) * t;
    // Scale bump by angular distance: tiny for nearby points, full for far apart
    const angularScale = Math.min(1, omega / 1.2); // ramp up over ~70°
    const bump = Math.sin(t * Math.PI) * swingHeight * angularScale * dist;
    const pos = dir.multiplyScalar(dist);
    pos.y += bump;
    return pos;
  }

  // Pressing a tab changes what the globe shows, not where it is: until someone asks for something in the
  // new mode it keeps its turn and its distance. Only a place that is out of sight is turned into view.
  let still = false;
  for (const kind of ["pointerdown", "keydown", "wheel"])
    document.addEventListener(kind, (e) => { if (!e.target.closest?.("#modes")) still = false; }, { capture: true, passive: true });
  function inSight({ lat, lng }) {
    const { targetRotY } = canonicalTarget(lat, lng, 1), p = lat * Math.PI / 180;
    const turn = globeGroup.rotation.y - targetRotY + Math.atan2(-camera.position.x, camera.position.z);
    return Math.cos(p) * Math.cos(turn) * Math.cos(globeGroup.rotation.x) + Math.sin(p) * Math.sin(globeGroup.rotation.x) > 0.5;
  }

  function rotateToResults(results, { center = false } = {}) {
    if (landing || still || !results.length) return;
    const id = ++motion.id;
    _zoomAnimating = true;
    const n = Math.min(results.length, 20);
    let sumLng = 0, sumLat = 0;
    for (let i = 0; i < n; i++) { sumLng += results[i].lng; sumLat += results[i].lat; }
    const centLng = sumLng / n;
    const centLat = sumLat / n;
    const dist = camera.position.length();
    const tiltScale = center ? 1 : dist > 5 ? 0.4 : 0.7;
    const { targetRotY, targetRotX, targetCamPos } = canonicalTarget(centLat, centLng, dist, { tiltScale });
    if (document.querySelector(".viewport").classList.contains("is-loading")) {
      globeGroup.rotation.y = targetRotY;
      globeGroup.rotation.x = targetRotX;
      camera.position.copy(targetCamPos);
      camera.lookAt(0, 0, 0);
      controls.clearDamping();
      _zoomAnimating = false;
      freezeAutoSpinUntil = performance.now() + 3000;
      return;
    }
    const startRotY = globeGroup.rotation.y;
    const startRotX = globeGroup.rotation.x;
    const startCamPos = camera.position.clone();
    const duration = 1100;
    const progress = flightProgress(duration);
    let deltaY = targetRotY - startRotY;
    deltaY = ((deltaY + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    const deltaX = targetRotX - startRotX;
    freezeAutoSpinUntil = performance.now() + duration + 2000;
    function step(now) {
      if (id !== motion.id) return;
      const t = progress(now);
      const eased = smoothFlight(t);
      globeGroup.rotation.y = startRotY + deltaY * eased;
      globeGroup.rotation.x = startRotX + deltaX * eased;
      camera.position.copy(swingCamera(startCamPos, targetCamPos, eased, 0.06));
      camera.lookAt(0, 0, 0);
      if (t < 1) {
        motion.step = step;
      } else {
        _zoomAnimating = false;
        controls.clearDamping();
      }
    }
    motion.step = step;
  }

  // ── Detail-view zoom ──
  let preDetailZoom = null; // saved camera distance before zoom-in
  let preDetailTilt = null; // saved globe rotation.x before zoom-in


  // Start at the last displayed pose. Bound a missed frame so a texture upload
  // or a background tab cannot jump across half a flight.
  function flightProgress(duration) {
    let last = performance.now(), elapsed = 0;
    return now => {
      elapsed += Math.max(0, Math.min(50, now - last));
      last = now;
      return reduceMotion.matches ? 1 : Math.min(1, elapsed / duration);
    };
  }
  function smoothFlight(t) {
    return t * t * t * (10 + t * (6 * t - 15));
  }
  // Smoothly reset globe tilt and camera to equatorial plane
  function straightenGlobe(duration = 1200) {
    if (landing || _zoomAnimating) return;
    const cameraPolar = Math.atan2(camera.position.y,
      Math.sqrt(camera.position.x * camera.position.x + camera.position.z * camera.position.z));
    if (Math.abs(globeGroup.rotation.x) < 0.01 && Math.abs(cameraPolar) < 0.01) return;
    const startRotX = globeGroup.rotation.x;
    const id = ++motion.id;
    _zoomAnimating = true;
    const startDir = camera.position.clone().normalize();
    const dist = camera.position.length();
    const flatDir = new THREE.Vector3(startDir.x, 0, startDir.z);
    const flatLen = flatDir.length();
    const targetDir = flatLen > 0.01 ? flatDir.normalize() : new THREE.Vector3(0, 0, 1);
    const progress = flightProgress(duration);
    freezeAutoSpinUntil = performance.now() + duration + 1000;
    function step(now) {
      if (id !== motion.id) return;
      const t = progress(now);
      const e = smoothFlight(t);
      globeGroup.rotation.x = startRotX * (1 - e);
      const dir = new THREE.Vector3().lerpVectors(startDir, targetDir, e).normalize();
      camera.position.copy(dir.multiplyScalar(dist));
      camera.lookAt(0, 0, 0);
      if (t < 1) motion.step = step;
      else { _zoomAnimating = false; controls.clearDamping(); }
    }
    motion.step = step;
  }

  function zoomToFestival(festival, { dist = null } = {}) {
    if (still && festival.lat != null && festival.lng != null) {
      // Plan's first ideas are only ideas; a trip of one's own is worth turning to.
      if (inSight(festival) || (mode === "plan" && !trips.trip().stops.length)) return;
      still = false;
      rotateToResults([festival]);
      still = true;
      return;
    }
    document.querySelector(".viewport").classList.add("is-close");
    if (landing || festival.lat == null || festival.lng == null) return;
    const id = ++motion.id;
    _zoomAnimating = true;

    // Save current distance so we can restore on exit
    const startDist = camera.position.length();
    if (!preDetailZoom) preDetailZoom = startDist;
    preDetailTilt = null; // zoom-out always resets to 0

    const mobile = window.matchMedia("(max-width: 640px)").matches;
    const targetDist = (dist ?? 3.8) + (mobile ? 0.4 : 0);
    const lngOffset = document.querySelector(".viewport").classList.contains("in-places") ? 0 : mobile ? 6 : 10;

    // Deterministic target: same festival always produces same final state
    const { targetRotY, targetRotX, targetCamPos } =
      canonicalTarget(festival.lat, festival.lng, targetDist, { lngOffset });
    const startRotY = globeGroup.rotation.y;
    const startRotX = globeGroup.rotation.x;
    const startCamPos = camera.position.clone();
    let deltaY = targetRotY - startRotY;
    deltaY = ((deltaY + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    const deltaX = targetRotX - startRotX;

    // Scale duration by travel distance — nearby points animate faster
    const angularDist = Math.sqrt(deltaY * deltaY + deltaX * deltaX);
    const duration = Math.round(800 + Math.min(1, angularDist / 2.5) * 1000);
    const progress = flightProgress(duration);

    freezeAutoSpinUntil = performance.now() + duration + 4000;

    function step(now) {
      if (id !== motion.id) return;
      const t = progress(now);
      const e = smoothFlight(t);

      // Swing camera along gentle arc to canonical equatorial position
      camera.position.copy(swingCamera(startCamPos, targetCamPos, e, 0.08));
      camera.lookAt(0, 0, 0);

      // Rotate globe in sync with camera
      globeGroup.rotation.y = startRotY + deltaY * e;
      globeGroup.rotation.x = startRotX + deltaX * e;

      if (t < 1) {
        motion.step = step;
      } else {
        _zoomAnimating = false;
        controls.clearDamping();
      }
    }
    motion.step = step;
  }

  // While a city of Places loads, the globe keeps sinking toward it, ever more slowly. Once the city is drawn the globe falls
  // the rest of the way, moving over to where the city's map is, and the map comes up over it from high above (local-city.js).
  // A hand on the globe ends it, like any other flight.
  function sink() {
    const view = document.querySelector(".viewport");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || landing) return null;
    let id, turn, from = 0, since = 0, falling = 0, over = false, wanted = false, last, met;
    const meeting = new Promise((done) => { met = done; });
    const floor = RADIUS * 1.24, level = () => { camera.zoom = 1; camera.clearViewOffset(); camera.updateProjectionMatrix(); };
    const end = () => { if (over) return; over = true; met(); view.classList.remove("is-falling"); if (turn !== undefined) level(); };
    function step(now) {
      if (over) return;
      if (turn !== undefined && id !== motion.id) return end();
      if (turn === undefined) { // the flight to the city comes first
        if (_zoomAnimating) { requestAnimationFrame(step); return; }
        turn = id = ++motion.id; _zoomAnimating = true; from = camera.position.length(); last = now;
      }
      if (wanted && !falling) {
        if (!view.classList.contains("in-places")) { _zoomAnimating = false; return end(); }
        falling = now; view.classList.add("is-falling"); met();
      }
      since += Math.min(64, now - last); last = now;
      freezeAutoSpinUntil = now + 4000;
      const slow = since / 1000, low = Math.max(floor, RADIUS + (from - RADIUS) * .42);
      let far = low + (from - low) * Math.exp(-(slow * slow) / (1.6 + 2.2 * slow));
      if (falling) {
        const t = Math.min(1, (now - falling) / 760), e = t * (.3 + .7 * t), box = document.querySelector("#local-city-stage.is-result-map")?.getBoundingClientRect(), all = stage.getBoundingClientRect();
        far = floor + (far - floor) * (1 - e) ** 1.5;
        camera.zoom = 1 + 1.9 * e;
        if (box?.width) { const m = smoothFlight(t); camera.setViewOffset(all.width, all.height, ((all.left + all.right) - (box.left + box.right)) / 2 * m, ((all.top + all.bottom) - (box.top + box.bottom)) / 2 * m, all.width, all.height); }
        camera.updateProjectionMatrix();
        camera.position.setLength(far);
        if (t === 1) { // out of sight by now, and back where it was for when the map is closed
          setTimeout(() => { if (id === motion.id) { camera.position.setLength(from); _zoomAnimating = false; controls.clearDamping(); } end(); }, 120);
          return;
        }
      } else camera.position.setLength(far);
      camera.lookAt(0, 0, 0);
      motion.step = step;
    }
    requestAnimationFrame(step);
    return {
      // Settles when the map may come: the globe first finishes turning to the city.
      fall() { wanted = !over; return Promise.race([meeting, new Promise((done) => setTimeout(done, 2200))]); },
      rise() { // no map came
        if (over || wanted) return;
        over = true; met();
        if (turn === undefined || id !== motion.id) return;
        camera.position.setLength(from); _zoomAnimating = false; controls.clearDamping();
      },
    };
  }

  function flyDown({ lat, lng }, reduced, landed) {
    const id = ++motion.id;
    const from = camera.position.clone(), x = globeGroup.rotation.x, y = globeGroup.rotation.y;
    const { targetRotY, targetRotX, targetCamPos } = canonicalTarget(lat, lng, 1, { elevation: 0 });
    const turn = ((targetRotY - y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    const startHeight = Math.max(ENTRY_HEIGHT, from.length() / RADIUS - 1);
    const scale = (fov) => sceneAltitude(1, camera.fov, camera.aspect, fov);
    _zoomAnimating = true;
    freezeAutoSpinUntil = Infinity;
    let last = performance.now(), elapsed = 0, entry, handoff, finish, fail;
    const done = new Promise((resolve, reject) => { finish = resolve; fail = reject; });
    function step(now) {
      if (id !== motion.id || !landing) { finish(false); return; }
      // Keep the same scale match and camera path. Drive them from wall
      // time so a slow frame during a tile upload doesn't extend the trip.
      elapsed += Math.max(0, Math.min(160, now - last)) * (handoff && !handoff.detail ? 4 : 6.5);
      last = now;
      if (!entry && !reduced) {
        const pose = approach(startHeight, elapsed);
        camera.position.copy(swingCamera(from, targetCamPos, pose.turn, 0)).setLength(RADIUS * (1 + pose.height));
        camera.lookAt(0, 0, 0);
        globeGroup.rotation.y = y + turn * pose.turn;
        globeGroup.rotation.x = x + (targetRotX - x) * pose.turn;
        if (handoff && elapsed >= 1050) { entry = pose; elapsed = 0; }
      }
      if (handoff && (entry || reduced)) {
        const frame = handoff.skip ? { done: true }
          : handoff.detail ? cityDescent(entry, elapsed, handoff.detail)
          : descent(entry, elapsed, scale(handoff.fov));
        if (!handoff.skip && !frame.inCity) {
          // Continue through regional scale without clipping the relief shell.
          // Below the safe radius, let the lens carry the same metres per pixel.
          const physical = Math.max(.24, frame.height);
          camera.position.setLength(RADIUS * (1 + physical));
          camera.zoom = physical / frame.height;
          camera.updateProjectionMatrix();
        }
        try { handoff.draw(frame); }
        catch (error) { fail(error); return; }
        if (frame.done) {
          _zoomAnimating = false;
          controls.clearDamping();
          landed();
          finish(true);
          return;
        }
      }
      motion.step = step;
    }
    motion.step = step;
    return {
      reduced, altitude: scale() * ENTRY_HEIGHT,
      join(fov, draw, skip = reduced) { handoff = { fov, draw, skip }; return done; },
      toCity(distance, reach, draw) {
        handoff = { draw, detail: { width: stage.clientWidth, height: stage.clientHeight,
          distance, reach, globeFov: camera.fov } };
        return done;
      },
    };
  }

  // Back up to exactly where the globe was.
  function flyUp(to, reduced) {
    const id = ++motion.id, start = performance.now(), from = camera.position.clone(), x = globeGroup.rotation.x, y = globeGroup.rotation.y;
    const turn = ((to.y - y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    _zoomAnimating = true;
    freezeAutoSpinUntil = start + 5000;
    (function step(now) {
      if (id !== motion.id) return;
      const t = reduced ? 1 : Math.min(1, Math.max(0, now - start) / 420), e = smoothFlight(t);
      camera.position.copy(swingCamera(from, to.camera, e, 0));
      camera.lookAt(0, 0, 0);
      globeGroup.rotation.y = y + turn * e;
      globeGroup.rotation.x = x + (to.x - x) * e;
      if (t < 1) motion.step = step;
      else { _zoomAnimating = false; controls.clearDamping(); }
    })(start);
  }

  const defaultCameraDist = () => window.matchMedia("(max-width: 640px)").matches ? controls.maxDistance : 6.0;

  function zoomOutFromDetail() {
    if (landing) return;
    document.querySelector(".viewport").classList.remove("is-close");
    // Determine target distance: saved pre-detail zoom, or default if user manually zoomed in
    const startDist = camera.position.length();
    let targetDist;
    if (preDetailZoom != null) {
      targetDist = preDetailZoom;
    } else if (startDist < defaultCameraDist() - 0.3) {
      // User is zoomed in past default (e.g. via scroll wheel) — zoom back to default
      targetDist = defaultCameraDist();
    } else {
      return; // already at or beyond default distance — nothing to do
    }
    const id = ++motion.id;
    _zoomAnimating = true;

    const startRotX = globeGroup.rotation.x;
    const targetRotX = 0; // Always reset tilt on zoom out
    const duration = 1600;
    const progress = flightProgress(duration);

    const startCamPos = camera.position.clone();
    // Camera slightly above equator (northern bias), unless coming from southern hemisphere
    const elev = startRotX < -0.05 ? 0 : CAM_ELEVATION;
    const targetCamPos = new THREE.Vector3(0, elev, targetDist);

    freezeAutoSpinUntil = performance.now() + duration + 2000;
    preDetailZoom = null;
    preDetailTilt = null;

    function step(now) {
      if (id !== motion.id) return;
      const t = progress(now);
      // Smooth departure — gentle in and out
      const e = smoothFlight(t);

      camera.position.copy(swingCamera(startCamPos, targetCamPos, e, 0.06));
      camera.lookAt(0, 0, 0);

      globeGroup.rotation.x = startRotX + (targetRotX - startRotX) * e;

      if (t < 1) {
        motion.step = step;
      } else {
        _zoomAnimating = false;
        controls.clearDamping();
      }
    }
    motion.step = step;
  }

  let shownEvent = null; // drawn again when the units change
  function showFestivalInfo(festival, { zoom = false, context = currentSearchQuery?._context } = {}) {
    if (!festivalInfoEl || !festival) return;
    shownEvent = [festival, { context }];
    hideTopList();
    const venue = festival.coordPrecision !== "city" && (festival.building || festival.venue);
    place = { city: festival.city, country: festival.country, lat: festival.lat, lng: festival.lng, ...(venue && { name: venue }) };

    preloader.select(place);

    // Show only this festival's firework on the globe
    setFireworksSearchResults([festival]);
    if (fireworksEnabled) updateLabels();

    // Only zoom in when triggered from text list, not from firework click
    if (zoom) zoomToFestival(festival);

    const everything = getFestivals() || [];
    const slot = eventSlot(festival, context);
    const scene = eventScene(festival, slot, thermalDay);
    const selectedDay = dayIndex(scene.date);
    const options = {
      context,
      tags: tagsFor(festival),
      heart: heart(festival.name, isSavedEvent(festival), () => toggleEvent(festival)),
      parent: everything.find((e) => e.id === festival.parentId),
      programme: everything.filter((e) => e.parentId === festival.id)
        .sort((a, b) => `${a.start}${a.time || ""}`.localeCompare(`${b.start}${b.time || ""}`)),
      related: everything.filter((e) => (e.relatedId && e.relatedId === festival.id) || (festival.relatedId && festival.relatedId === e.id)),
      onOpen: (e) => showFestivalInfo(e, { zoom, context: {} }),
      article: eventArticle(festival),
      plan: planLink({ name: festival.city, country: festival.country, lat: festival.lat, lng: festival.lng }, () => ({ ...daysThere(festival), event: festival.id })),
      onClose: closeFestivalInfo,
      onVenue: venue && ["site", "building", "entrance"].includes(festival.coordPrecision)
        ? () => openVenue(festival.lat, festival.lng, venue) : null,
      scene,
      onStreet: (host, full) => openStreets({ ...festival, ...scene }, host, full),
    };
    festivalDetailEl.replaceChildren(eventView(festival, options));
    festivalDetailEl.style.display = "";
    festivalInfoEl.style.display = "";

    // The seasonal figure needs a small extra download, so it arrives after the rest.
    const shown = festivalDetailEl.firstChild;
    describeWeather(festival, selectedDay)
      .then((weather) => {
        if (weather && festivalDetailEl.firstChild === shown) {
          festivalDetailEl.replaceChildren(eventView(festival, { ...options, weather }));
        }
      })
      .catch((error) => console.warn("No temperature for this event", error));
  }

  function closeFestivalInfo() {
    place = near;
    // Place-based search: stay zoomed in. Otherwise zoom out.
    const hasPlace = currentSearchQuery?.cities?.length || currentSearchQuery?.countries?.length || currentSearchQuery?.subregions?.length;
    if (searchActive && hasPlace) {
      preDetailZoom = null; preDetailTilt = null; // clear without animating
    } else {
      zoomOutFromDetail();
    }
    // Clear single-festival firework filter before restoring list
    setFireworksSearchResults(null);
    if (fireworksEnabled) updateLabels();
    hideDetail();
    if (searchActive && _showSearchResults) _showSearchResults();
    else showTopFestivals();
  }

  // Track pointer down position to distinguish clicks from drags
  let _pointerDownPos = null;
  renderer.domElement.addEventListener("pointerdown", (e) => {
    _pointerDownPos = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener("click", (e) => {
    // Ignore drags — only respond to actual clicks (< 8px movement)
    if (_pointerDownPos) {
      const dx = e.clientX - _pointerDownPos.x;
      const dy = e.clientY - _pointerDownPos.y;
      if (dx * dx + dy * dy > 64) { _pointerDownPos = null; return; }
    }
    _pointerDownPos = null;
    if (mode === "events" && (!fireworksEnabled || !getFireworksPoints())) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (mode === "nicetime") {
      const i = nicetime.pickCity(raycaster, globeGroup, camera, rect.height);
      if (i != null || !searchActive) nice.picked(i, i == null ? countryUnder() : null);
      return;
    }
    if (mode === "plan") {
      const p = plan && nicetime.pickPlace(plan.places(), raycaster, globeGroup, camera, rect.height);
      const e = !p && fireworksEnabled && hitTestFestival(raycaster, globeGroup);
      if (p) forPlan.openCity(p);
      else if (e) forPlan.openEvent(e, thermalDay);
      return;
    }
    if (mode !== "events") {
      const p = nicetime.pickPlace(spots.places(), raycaster, globeGroup, camera, rect.height);
      const i = p || spots.places().length ? null : nicetime.pickCity(raycaster, globeGroup, camera, rect.height);
      if (p) spots.pickedPlace(p);
      else if (i != null) { leaveSearch(); spots.pickedCity(i); }
      return;
    }
    const festival = hitTestFestival(raycaster, globeGroup);
    if (festival) {
      showFestivalInfo(festival);
    } else if (searchActive && _showSearchResults) {
      const hasPlace = currentSearchQuery?.cities?.length || currentSearchQuery?.countries?.length || currentSearchQuery?.subregions?.length;
      if (hasPlace) { preDetailZoom = null; preDetailTilt = null; } else { zoomOutFromDetail(); }
      _showSearchResults();
    } else if (!searchActive) {
      near = null;
      place = null;
      zoomOutFromDetail();
      setFireworksSearchResults(null);
      if (fireworksEnabled) updateLabels();
      showTopFestivals();
    }
  });

  // ── What is under the pointer ──

  const hintEl = document.getElementById("hint");
  const hideHint = () => { hintEl.hidden = true; nicetime.hover(null); };

  function countryUnder() {
    const at = nicetime.pointAt(raycaster, globeGroup);
    return at && countries.at(at.lat, at.lng);
  }

  let hinting = 0;
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons || mode === "events" || hinting) { if (e.buttons) hideHint(); return; }
    hinting = requestAnimationFrame(() => {
      hinting = 0;
      const rect = renderer.domElement.getBoundingClientRect();
      raycaster.setFromCamera(pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
      const say = hintFor(rect.height);
      renderer.domElement.style.cursor = say ? "pointer" : "";
      hintEl.hidden = !say;
      if (!say) return;
      hintEl.replaceChildren(...say.filter(Boolean).map((text, k) => el("div", k ? "" : "hint-name", text)));
      hintEl.style.left = `${Math.min(e.clientX + 14, window.innerWidth - hintEl.offsetWidth - 12)}px`;
      hintEl.style.top = `${Math.min(e.clientY + 14, window.innerHeight - hintEl.offsetHeight - 12)}px`;
    });
  });
  renderer.domElement.addEventListener("pointerleave", hideHint);

  function hintFor(height) {
    const i = nicetime.pickCity(raycaster, globeGroup, camera, height);
    nicetime.hover(mode === "nicetime" ? i : null);
    if (mode !== "nicetime") {
      const p = nicetime.pickPlace((mode === "plan" ? plan : spots)?.places() ?? [], raycaster, globeGroup, camera, height), c = mode !== "plan" && i != null && nicetime.city(i);
      return p ? [p.name, p.kind ?? p.country] : c && [c.city, c.country];
    }
    const h = nice?.hint(i, i == null ? countryUnder() : null);
    return h && [h.name, h.p && `${h.p.country} · niceness ${Math.round(h.p.score)}`, h.p && `Day ${niceDegrees(h.p.day)} · ${Math.round(h.p.sunny)} sunny days`];
  }

  // ── Closer and further ──

  document.querySelectorAll("#zoom [data-by]").forEach((b) => b.addEventListener("click", () => zoomBy(Number(b.dataset.by))));
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea, select, [contenteditable]") || streets?.isFullCityOpen()) return;
    if (e.key === "+" || e.key === "=") zoomBy(0.82);
    if (e.key === "-" || e.key === "_") zoomBy(1.22);
  });
  function zoomBy(by) {
    if (landing || !controls.enabled) return;
    takeControl();
    preDetailZoom = null;
    controls.zoomBy(by);
  }

  // Escape steps back, one thing at a time. The arrows go from place to place.
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.closest?.("#custom-slider")) return;
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key], inSpots = mode === "places";
    if (by && inSpots) { spots?.step(by); return; }
    if (e.key !== "Escape") return;
    if (mode === "nicetime") nice?.back();
    else if (inSpots) spots?.back();
    else if (mode === "events" && festivalDetailEl.firstChild) festivalDetailEl.querySelector(".fi-name").click();
  });

  // ── Search Integration ──
  setupSearch();

  function setupSearch() {
    const input = searchBox;
    const placeholderEl = document.getElementById("search-placeholder");
    const cursorEl = document.getElementById("search-cursor");
    const clearBtn = document.getElementById("search-clear");
    if (!input) return;

    // ── Blinking cursor positioning ──
    function updateCursorPosition() {
      if (!cursorEl || !placeholderEl) return;
      cursorEl.style.left = placeholderEl.offsetWidth + "px";
    }

    // ── Cycling placeholder (pre-shuffled pool from search.js) ──
    let phIndex = 0, cityIdeas = null;
    // Months still to come, so that an example never asks for one that is over
    const ahead = (n) => new Date(2027, Math.min(11, new Date().getMonth() + n)).toLocaleDateString("en-US", { month: "long" });
    // Trips are suggested on every tab: these open Plan from wherever they are typed.
    const TRIP_IDEAS = ["Where should I go next weekend", `Plan a trip to Japan in ${ahead(3)}`, `Somewhere warm in ${ahead(1)}`, `Plan a trip near Lisbon in ${ahead(4)}`, `Nicest weather in ${ahead(5)}`, "Plan a week in Mexico"];
    const PLAN_IDEAS = [TRIP_IDEAS[0], `Art in Asia in ${ahead(2)}`, TRIP_IDEAS[1], "Carnival", TRIP_IDEAS[2], `Music in Europe in ${ahead(6)}`, TRIP_IDEAS[3], "Food in Mexico", TRIP_IDEAS[4], `A marathon in ${ahead(3)}`, TRIP_IDEAS[5], `Film in ${ahead(4)}`];
    let shown = 0;
    const typing = () => document.activeElement === input;

    // The examples keep playing until something is typed. In a chosen box the real
    // cursor blinks, so the drawn one goes.
    function showIdeas() {
      placeholderEl?.classList.toggle("is-hidden", Boolean(input.value));
      cursorEl?.classList.toggle("is-hidden", Boolean(input.value) || typing());
      updateCursorPosition();
    }

    function cyclePlaceholder() {
      if (!placeholderEl || input.value || document.querySelector(".opening")) return;
      if (!typing() && mode === "places" && place?.city && document.querySelector(".pl-page, .pl-front .pl-where")) {
        placeholderEl.textContent = document.querySelector(".pl-front .pl-where")?.textContent || place.city;
        updateCursorPosition();
        return;
      }
      placeholderEl.classList.add("is-fading");
      if (cursorEl) cursorEl.classList.add("is-hidden");
      setTimeout(() => {
        const ideas = mode === "events" ? SEARCH_PLACEHOLDERS : mode === "plan" ? PLAN_IDEAS : mode === "places" ? examples : (cityIdeas ??= nicetime.cityIdeas());
        // Every third one is a trip
        if (mode !== "plan" && ++shown % 3 === 0) placeholderEl.textContent = TRIP_IDEAS[(shown / 3 - 1) % TRIP_IDEAS.length];
        else {
          phIndex = (phIndex + 1) % ideas.length;
          placeholderEl.textContent = (mode === "events" && eventIdeas?.next().value) || ideas[phIndex];
        }
        placeholderEl.classList.remove("is-fading");
        showIdeas();
      }, 200);
    }

    _freshIdeas = () => {
      input.setAttribute("aria-label", tr(searchLabels[mode]));
      phIndex = -1;
      cyclePlaceholder();
    };

    setInterval(cyclePlaceholder, 3000);
    // Position cursor for initial placeholder text
    requestAnimationFrame(updateCursorPosition);

    // On a place's page the empty box names its city until it is chosen.
    const turn = () => { showIdeas(); if (placeholderEl?.textContent === place?.city || document.querySelector(".pl-page")) cyclePlaceholder(); };
    input.addEventListener("focus", turn);
    input.addEventListener("blur", turn);

    // ── Search execution ──
    let debounceTimer = 0;
    let capitalizeTimer = 0;

    input.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      clearTimeout(capitalizeTimer);
      const val = input.value.trim();
      clearBtn.style.display = val ? "" : "none";

      showIdeas(); // the box is transparent: they would show through

      if (!val) {
        exitSearch();
        return;
      }

      // Auto-capitalize + spell-correct (debounced, preserves cursor). It only knows event words.
      if (wanted === "events" && !/^(?:where|which|what|best|nicest|somewhere|someplace|most|warmest|sunniest|hottest|take|send)\b/i.test(val)) capitalizeTimer = setTimeout(() => {
        const cursorPos = input.selectionStart;
        const oldLen = input.value.length;
        const capitalized = autoCapitalize(input.value);
        if (capitalized !== null) {
          input.value = capitalized;
          // Adjust cursor for length change (spell correction may add/remove chars)
          const newCursor = Math.min(cursorPos + (capitalized.length - oldLen), capitalized.length);
          input.setSelectionRange(Math.max(0, newCursor), Math.max(0, newCursor));
        }
      }, 400);

      // Outside services are only asked on Enter. Until then the other modes offer cities and kinds.
      debounceTimer = setTimeout(() => executeSearch(val), mode === "events" ? 300 : 120);
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        clearTimeout(debounceTimer);
        const val = input.value.trim();
        if (!val) return;
        if (mode !== "events") input.blur(); // so the arrow keys go through the places
        executeSearch(val, true);
      }
      if (e.key === "Escape") {
        input.value = "";
        input.blur();
        clearBtn.style.display = "none";
        exitSearch();
      }
    });

    clearBtn.addEventListener("click", () => {
      input.value = "";
      clearBtn.style.display = "none";
      input.focus();
      exitSearch();
      showIdeas();
    });

    // Pre-search state for restore on exit
    let preSearchState = null;

    // The other modes look for cities and kinds of places. The day stays where it is.
    function searchPlaces(query, final) {
      searchActive = true;
      if (mode === "plan") { if (plan?.find(query, final)) { _leaveSearch(); plan.redraw(); } return; }
      if (mode === "nicetime") {
        const city = final && nicetime.findCities(query)[0];
        if (city?.exact) { nice.picked(city.i); return; }
        place = null; nicetime.mark(null); nice.find(query);
      }
      else spots.find(query, final);
    }

    // A search started from the panel shows in the search box too, to be changed there.
    _searchFor = (query) => {
      input.value = query;
      input.dispatchEvent(new Event("input"));
      clearTimeout(debounceTimer);
      executeSearch(query, true);
    };

    // The box says what is on the page, without looking for it again.
    _writeSearch = (text) => {
      clearTimeout(debounceTimer);
      clearTimeout(capitalizeTimer);
      input.value = text;
      clearBtn.style.display = text ? "" : "none";
      input.dispatchEvent(new Event(text ? "focus" : "blur"));
      searchActive = Boolean(text);
    };

    // Restore the visible query and the destination mode's own results exactly once.
    _resumeSearch = (query) => {
      _writeSearch(query);
      searchActive = false;
      executeSearch(query);
    };

    // Discard the previous mode's filtered results and timers.
    _findPlaces = () => searchPlaces(input.value.trim());
    _leaveSearch = () => {
      clearTimeout(debounceTimer);
      clearTimeout(capitalizeTimer);
      input.value = "";
      clearBtn.style.display = "none";
      input.dispatchEvent(new Event("blur"));
      addressAsked("");
      if (!searchActive) return;
      searchActive = false;
      searchResults = [];
      currentSearchQuery = null;
      preSearchState = null;
      setFireworksSearchResults(null);
    };

    // "Where should I go in mid December near Hong Kong?" is a question for Plan, whatever mode it was asked in.
    async function askPlan(query, final) {
      const typing = !final && document.activeElement === input;
      if (!nicetime.isLoaded()) {
        const mine = currentSearchQuery = {};
        searchActive = true;
        showList("Loading cities…", []);
        try { await nicetime.loadNicetime(); } catch (error) {
          console.error("Cities unavailable", error);
          if (currentSearchQuery === mine) showList("The city list couldn't be loaded. Check the connection and try again.", []);
          return;
        }
        if (currentSearchQuery !== mine || wanted !== "events") return;
      }
      if (!readQuestion(query)) { executeSearch(query, final, true); return; }
      await setMode("plan", { keepSearch: true });
      if (typing && mode === "plan") input.focus();
    }

    function executeSearch(query, final = false, ordinary = false) {
      if (final && opensPlan(query)) { _leaveSearch(); setMode("plan"); return; }
      if (wanted !== mode || (mode === "events" && !getFestivals())) {
        typedEarly = () => { const now = input.value.trim(); if (final) input.blur(); if (now) executeSearch(now, final && now.toLowerCase() === query.toLowerCase()); };
        return;
      }
      if (mode !== "events") {
        if (mode === "plan" || !asksWhere(query) || !readQuestion(query)) searchPlaces(query, final);
        else askPlan(query, final);
        return;
      }
      near = null;
      const festivals = getFestivals();
      if (!festivals) return;

      // Save state before first search so we can restore on exit
      if (!searchActive) {
        preSearchState = {
          thermalDay,
          rangeActive,
          rangeStartIdx: rangeActive ? rangeStartIdx : null,
          rangeEndIdx: rangeActive ? rangeEndIdx : null,
          enabledCategories: new Set(enabledCategories),
        };
      } else if (preSearchState) {
        // Re-executing within a search session — reset slider to pre-search position
        // so the new query starts fresh (e.g. deleting "december" from "december france")
        deactivateRange();
        thermalDay = preSearchState.thermalDay;
        if (preSearchState.rangeActive && preSearchState.rangeStartIdx != null) {
          activateRange(preSearchState.rangeStartIdx, preSearchState.rangeEndIdx);
        }
      }

      if (!ordinary && asksWhere(query)) { askPlan(query, final); return; }
      const parsed = parseSearchQuery(query);
      currentSearchQuery = parsed;

      // Place-based search → preserve zoom. Non-place → zoom out to show globe.
      const hasPlace = parsed.cities?.length || parsed.countries?.length || parsed.subregions?.length;
      if (hasPlace) {
        preDetailZoom = null; preDetailTilt = null; // clear detail state without animating
      } else {
        zoomOutFromDetail();
      }

      let results = searchFestivals(festivals, parsed);
      parsed._ahead = filterPastEvents(results); // everything it found that isn't over

      searchActive = true;

      // Deactivate all categories on search entry — search shows everything by default
      // User can re-enable a category during search to filter
      enabledCategories.clear();
      document.querySelectorAll("#event-filters .cat-toggle").forEach(btn => {
        btn.classList.remove("is-on");
      });

      // Detect query types
      const hasExplicitDates = (parsed.dateRange && !parsed.fullYear && !parsed.snapToToday && !parsed.snapToDay) || parsed.months?.length;
      // Location-only = city/country without explicit dates (not "china december")
      const isLocationQuery = (parsed.cities?.length || parsed.countries?.length)
        && !parsed.name && !hasExplicitDates;

      // Slider + date behavior depends on query type:
      const singleDate = !parsed.fullYear && parsed.dateRange?.start && parsed.dateRange.start === parsed.dateRange.end;
      if ((isLocationQuery && !parsed.fullYear) || parsed.snapToToday || parsed.snapToDay || singleDate) {
        deactivateRange();
        const zones = new Set(results.map(e => e.zone).filter(Boolean));
        const zone = zones.size === 1 ? results.find(e => e.zone)?.zone : null;
        const now = new Date();
        const offset = parsed.snapToDay ? 1 : 0;
        const day = singleDate ? dayIndex(parsed.dateRange.start) : localDay(zone, now) + offset;
        const context = singleDate ? { day } : { day, now, offset, period: parsed.period, zone };
        const active = eventsOnDay(results, day, context);
        const exact = singleDate || parsed.snapToToday || parsed.snapToDay;
        if (active.length || exact) {
          parsed._day = day;
          parsed._context = context;
          results = active;
          animateSliderTo(inYear(day));
        } else {
          const upcoming = results.filter(e => dayIndex(e.start) > day);
          parsed._locationQuery = true;
          if (upcoming.length) {
            results = sortBySoonest(upcoming);
            parsed._soonest = true;
            moveSliderToResults(results);
          } else if (results.length) {
            results._allPast = true;
          }
        }
      } else if (isLocationQuery && parsed.fullYear) {
        deactivateRange();
        parsed._locationQuery = parsed._soonest = true;
        results = sortBySoonest(parsed._ahead);
        if (results.length) moveSliderToResults(results);
      } else if (hasExplicitDates) {
        // Explicit dates ("summer", "march", "june") → position slider based on query
        const future = filterPastEvents(results);
        if (future.length > 0) {
          results = future;
        } else {
          results._allPast = true;
        }
        updateSliderFromSearch(parsed);
      } else if (parsed.name && results.length > 0) {
        const own = results.filter((f) => parsed.exact?.has(f.id)); // its exact name was typed: go to its day
        if (own.length || results.length <= 3) {
          moveSliderToResults(own.length ? own : results);
        } else {
          // Broad name search — check if any overlap current slider
          const windowHalf = rangeActive ? 0 : 5;
          const slStart = rangeActive ? rangeStartIdx : Math.max(0, thermalDay - windowHalf);
          const slEnd = rangeActive ? rangeEndIdx : Math.min(LAST, thermalDay + windowHalf);
          const nearbyResults = results.filter(f => {
            if (!f.start) return true;
            const fS = parseLocalDate(f.start);
            const fE = f.end ? parseLocalDate(f.end) : fS;
            const fSCal = dateToCalDay(fS);
            const fECal = dateToCalDay(fE);
            return fSCal <= slEnd && fECal >= slStart;
          });
          if (nearbyResults.length > 0) {
            results = nearbyResults;
          } else {
            // No results near current slider — move slider to soonest result
            deactivateRange();
            const future = filterPastEvents(results);
            moveSliderToResults(future.length > 0 ? sortBySoonest(future) : results);
          }
        }
      } else {
        deactivateRange();
        if (parsed.categories?.length && !parsed.name && results.length > 0) {
          // Category-only (e.g. "chocolate", "jazz") → show soonest
          const future = filterPastEvents(results);
          if (future.length > 0) {
            results = sortBySoonest(future);
            parsed._soonest = true;
            moveSliderToResults(results);
          } else {
            results._allPast = true;
          }
        } else {
          // Generic: filter by current slider position
          results = filterBySliderDate(results);
        }
      }

      // Filter by category if user has a category active during search
      if (enabledCategories.size > 0) {
        results = results.filter(passesCategoryFilter);
      }

      // A specific time window is a constraint. Offer the wider search separately.
      if (!results.length && hasExplicitDates && !singleDate && parsed.cities?.length === 1 && !parsed.name && !parsed.categories?.length && !parsed.countries?.length && !parsed.subregions?.length) {
        const wider = { ...parsed, dateRange: null, months: [] };
        const others = filterPastEvents(searchFestivals(festivals, wider));
        if (others.length) parsed._outside = others;
      }

      searchResults = results;
      place = parsed.cities?.length && results[0]
        ? { city: results[0].city, country: results[0].country, lat: results[0].lat, lng: results[0].lng }
        : null;

      // Push search results into fireworks system so they show on globe
      setFireworksSearchResults(results);
      if (fireworksEnabled) updateLabels();

      // Rotate globe to results centroid — only for location-based queries
      if (results.length > 0 && hasPlace) {
        rotateToResults(results);
      } else {
        straightenGlobe();
      }

      // Display results
      displaySearchResults(results, parsed);
    }

    function displaySearchResults(results, parsed) {
      if (!festivalInfoEl) return;
      topListActive = false;

      hideDetail();

      const n = results.length;
      showList(
        parsed?._day != null ? (["tonight","now"].includes(parsed._context?.period)
          ? (n ? "" : "No verified times · ") + (parsed.period === "tonight" ? "Tonight" : "Now") + " · "
          : n ? "" : "No events · ") + dayName(parsed._day) + ", " + isoDay(parsed._day).slice(0,4)
          : n && results._allPast ? "Past"
          : n && parsed?._soonest ? "Soonest"
          : n ? `${n} result${n === 1 ? "" : "s"}`
          : "No events found",
        results, parsed?._context
      );
      // The list follows the day, so say how much more the year holds.
      const ahead = (parsed?._ahead ?? []).filter((e) => !enabledCategories.size || passesCategoryFilter(e));
      if ((n || parsed?._day != null) && !results._allPast && ahead.length > n) {
        festivalListEl.append(textRow(`All ${ahead.length} this year`, "", () => {
          searchResults = sortBySoonest(ahead);
          parsed._locationQuery = parsed._soonest = true; // they stay when the day changes
          parsed._day = null;
          parsed._context = undefined;
          parsed._ahead = null;
          setFireworksSearchResults(searchResults);
          if (fireworksEnabled) updateLabels();
          displaySearchResults(searchResults, parsed);
          festivalInfoEl.scrollTop = 0;
        }));
      }
      // "opera house in Paris" is a question for Places.
      const query = input.value.trim();
      if (!n && !enabledCategories.size) {
        const suggestion = suggestCity(query);
        if (suggestion) {
          festivalListEl.append(textRow(`Did you mean “${suggestion}”?`, "", () => _searchFor(suggestion)));
        }
        const outside = parsed._outside;
        if (outside?.length) {
          festivalListEl.append(textRow(`Show ${outside.length} outside these dates`, "", () => {
            _searchFor(parsed.cities[0] + " this year");
          }));
        }
      }
      if (!n && asksForPlaces(query)) festivalListEl.append(textRow(`Search Places for “${query}”`, "", () => askPlaces(query)));
    }

    // Filter out festivals that have already ended
    function filterPastEvents(results) {
      const now = new Date();
      return results.filter(f => {
        if (!f.start && !f.end) return true;
        const day = localDay(f.zone, now);
        return dayIndex(f.start) > day || eventSlot(f, { day, now }).matches;
      });
    }

    // Sort festivals by start date ascending (soonest first)
    function sortBySoonest(results) {
      return results.slice().sort((a, b) => {
        const aDate = a.start ? parseLocalDate(a.start).getTime() : Infinity;
        const bDate = b.start ? parseLocalDate(b.start).getTime() : Infinity;
        return aDate - bDate;
      });
    }

    // Filter results by current slider position (only for location/category-only queries)
    function filterBySliderDate(results) {
      const parsed = currentSearchQuery;
      if (parsed?.dateRange || parsed?.months?.length) return results; // search already has dates
      // Build a date window from slider position
      const windowHalf = rangeActive ? 0 : 5; // ±5 days in single mode
      const sliderStart = rangeActive ? rangeStartIdx : Math.max(0, thermalDay - windowHalf);
      const sliderEnd = rangeActive ? rangeEndIdx : Math.min(LAST, thermalDay + windowHalf);
      return results.filter(f => {
        if (!f.start) return true;
        const fStart = parseLocalDate(f.start);
        const fEnd = f.end ? parseLocalDate(f.end) : fStart;
        const fStartCal = dateToCalDay(fStart);
        const fEndCal = dateToCalDay(fEnd);
        // Festival active during slider window
        return fStartCal <= sliderEnd && fEndCal >= sliderStart;
      });
    }

    // Expose displaySearchResults for category toggle / slider re-filter
    _showSearchResults = () => {
      if (mode !== "events") return; // the other lists don't follow the day, see _onDay
      if (!searchActive || !currentSearchQuery) return;
      const parsed = currentSearchQuery;
      const festivals = getFestivals();
      if (!festivals) return;
      // Re-run search (categories may have changed)
      let results = searchFestivals(festivals, parsed);
      // For location queries, filter out past events but show ALL future results
      if (parsed._day != null) {
        const context = parsed._context;
        if (context?.now) {
          context.now = new Date();
          parsed._day = context.day = localDay(context.zone, context.now) + context.offset;
        }
        results = eventsOnDay(results, parsed._day, context);
      } else if (parsed._locationQuery) {
        const future = filterPastEvents(results);
        if (future.length > 0) {
          results = sortBySoonest(future);
        } else {
          results._allPast = true;
        }
      } else {
        // Non-location queries: filter by slider date
        results = filterBySliderDate(results);
      }
      // Filter by category if user has a category active during search
      if (enabledCategories.size > 0) {
        results = results.filter(passesCategoryFilter);
      }
      searchResults = results;
      setFireworksSearchResults(results);
      displaySearchResults(results, currentSearchQuery);
      if (fireworksEnabled) updateLabels();
    };

    // Keep an open relative search current without interrupting event details or calendar browsing.
    setInterval(() => {
      if (!document.hidden && searchActive && currentSearchQuery?._context?.now
          && festivalDetailEl.style.display === "none") _showSearchResults();
    }, 60000);

    function exitSearch() {
      clearTimeout(debounceTimer);
      clearTimeout(capitalizeTimer);
      typedEarly = null;
      place = null;
      near = null;
      if (mode !== "events") {
        if (!searchActive) return;
        searchActive = false;
        if (mode === "nicetime") nice.back();
        else if (mode === "plan") { addressAsked(""); deactivateRange(); if (!trips.trip().stops.length) _slideTo?.(dateToCalDay(new Date())); plan?.asked(); plan?.redraw(); }
        else spots.restart();
        // Nearest can keep showing its surroundings, but an explicit clear
        // must not refill the box with that city on the next tab.
        place = null;
        return;
      }
      zoomOutFromDetail();
      addressAsked("");
      searchActive = false;
      searchResults = [];
      currentSearchQuery = null;
      // NOTE: keep _showSearchResults alive — it checks searchActive at runtime

      // Clear search results from fireworks system
      setFireworksSearchResults(null);

      hideDetail();
          hideList();

      // Restore pre-search state (slider position, categories, range)
      if (preSearchState) {
        // Restore categories
        enabledCategories.clear();
        for (const cat of preSearchState.enabledCategories) {
          enabledCategories.add(cat);
        }
        // Update category button visuals
        document.querySelectorAll("#event-filters .cat-toggle").forEach(btn => {
          const cat = btn.dataset.cat;
          if (enabledCategories.has(cat)) {
            btn.classList.add("is-on");
          } else {
            btn.classList.remove("is-on");
          }
        });

        // Restore slider position
        if (preSearchState.rangeActive && preSearchState.rangeStartIdx != null) {
          activateRange(preSearchState.rangeStartIdx, preSearchState.rangeEndIdx);
          animateSliderTo(preSearchState.rangeStartIdx);
        } else {
          deactivateRange();
          animateSliderTo(preSearchState.thermalDay);
        }
        preSearchState = null;
      } else {
        deactivateRange();
      }

      // Update globe fireworks & labels back to non-search state
      if (fireworksEnabled) updateLabels();
      // Restore normal display
      if (enabledCategories.size > 0 && _refreshTopList) {
        _refreshTopList();
      } else {
        festivalInfoEl.style.display = "none";
      }
    }

    // Parse a date string like "2026-05-14" into local time (avoids UTC→local timezone shift)
    function parseLocalDate(s) {
      if (!s) return new Date(NaN);
      const parts = s.split("-").map(Number);
      return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
    }

    // Move slider to show the date range of search results (for name-based searches)
    function moveSliderToResults(results) {
      const todayCal = today();

      // Find nearest future festival (or currently active)
      let best = null, bestDist = Infinity;
      for (const f of results) {
        if (!f.start) continue;
        const fStart = parseLocalDate(f.start);
        const fEnd = f.end ? parseLocalDate(f.end) : fStart;
        const fSCal = dateToCalDay(fStart);
        const fECal = dateToCalDay(fEnd);
        // Currently active (today falls within festival dates) — snap to today
        if (todayCal >= fSCal && todayCal <= fECal) {
          best = { start: todayCal, end: fECal, dist: 0 };
          break;
        }
        // Only consider future festivals
        if (fSCal >= todayCal) {
          const dist = fSCal - todayCal;
          if (dist < bestDist) { bestDist = dist; best = { start: fSCal, end: fECal, dist }; }
        }
      }
      // Fallback: if no future festivals, use top result
      if (!best) {
        const top = results[0];
        if (!top?.start) return;
        const fStart = parseLocalDate(top.start);
        const fEnd = top.end ? parseLocalDate(top.end) : fStart;
        best = {
          start: dateToCalDay(fStart),
          end: dateToCalDay(fEnd),
        };
      }

      deactivateRange();
      animateSliderTo(best.start);
    }

    function updateSliderFromSearch(parsed) {
      let startDate, endDate;

      if (parsed.dateRange?.start) {
        startDate = parseLocalDate(parsed.dateRange.start);
        endDate = parsed.dateRange.end
          ? parseLocalDate(parsed.dateRange.end)
          : startDate;
        // Handle year-wrapping date ranges (e.g. winter: Dec 1 → Feb 28)
        if (startDate > endDate) {
          const now = new Date();
          const earlyEndDate = new Date(endDate); // e.g. Feb 28
          const lateStartDate = new Date(startDate); // e.g. Dec 1
          if (now > earlyEndDate) {
            // Early portion is past — show late-year portion (e.g. Dec)
            const sCalDay = dateToCalDay(lateStartDate);
            const eCalDay = dateToCalDay(new Date(YEAR, 11, 31));
            animateSliderTo(sCalDay);
            activateRange(sCalDay, eCalDay);
            setFireworksDayRange(sCalDay, dateToCalDay(earlyEndDate));
          } else {
            // Still in early portion — show Jan → end month
            const sliderStartCalDay = 0;
            const sliderEndCalDay = dateToCalDay(earlyEndDate);
            animateSliderTo(sliderStartCalDay);
            activateRange(sliderStartCalDay, sliderEndCalDay);
            setFireworksDayRange(dateToCalDay(lateStartDate), sliderEndCalDay);
          }
          if (fireworksEnabled) updateLabels();
          return;
        }
      } else if (parsed.months?.length) {
        const months = [...parsed.months].sort((a, b) => a - b);
        // Check for wrapping months (e.g. [0, 1, 11] for winter)
        const hasWrap = months.includes(11) && months.includes(0);
        if (hasWrap) {
          const earlyMonths = months.filter(m => m < 6);
          const lateMonths = months.filter(m => m >= 6);
          const earlyEnd = earlyMonths.length > 0 ? Math.max(...earlyMonths) : 1;
          const earlyEndDate = new Date(YEAR, earlyEnd + 1, 0);
          const now = new Date();
          if (now > earlyEndDate) {
            // Early months are past — show late-year portion (e.g. Dec)
            const lateStart = new Date(YEAR, Math.min(...lateMonths), 1);
            const lateEnd = new Date(YEAR, Math.max(...lateMonths) + 1, 0);
            const sCalDay = dateToCalDay(lateStart);
            const eCalDay = dateToCalDay(lateEnd);
            animateSliderTo(sCalDay);
            activateRange(sCalDay, eCalDay);
            setFireworksDayRange(sCalDay, dateToCalDay(earlyEndDate));
          } else {
            // Still in early months — show Jan → end of early portion
            startDate = new Date(YEAR, 0, 1);
            endDate = earlyEndDate;
            const sCalDay = dateToCalDay(startDate);
            const eCalDay = dateToCalDay(endDate);
            animateSliderTo(sCalDay);
            activateRange(sCalDay, eCalDay);
            const decStart = new Date(YEAR, Math.min(...lateMonths), 1);
            setFireworksDayRange(dateToCalDay(decStart), eCalDay);
          }
          if (fireworksEnabled) updateLabels();
          return;
        }
        const minMonth = months[0];
        const maxMonth = months[months.length - 1];
        startDate = new Date(YEAR, minMonth, 1);
        endDate = new Date(YEAR, maxMonth + 1, 0); // last day of max month
      } else {
        return;
      }

      const startCalDay = dateToCalDay(startDate);
      const endCalDay = dateToCalDay(endDate);

      if (endCalDay > startCalDay + 1) {
        // Real range — show overlay and activate range mode
        animateSliderTo(startCalDay);
        activateRange(startCalDay, endCalDay);
        // Update labels after activating range
        if (fireworksEnabled) updateLabels();
      } else {
        // Single day or very narrow range — no overlay
        deactivateRange();
        animateSliderTo(startCalDay);
      }
    }

    _slideTo = animateSliderTo;
    function animateSliderTo(targetCalDay) {
      const startCalDay = thermalDay;
      if (startCalDay === targetCalDay) return;
      const duration = 600;
      const startTime = performance.now();

      function step(now) {
        const t = document.querySelector(".viewport").classList.contains("is-loading") ? 1 : Math.min(1, (now - startTime) / duration);
        const eased = t * (2 - t); // ease-out quad
        const current = Math.round(startCalDay + (targetCalDay - startCalDay) * eased);

        thermalDay = current;
        positionThumbs();
        updateDayLabel(current);
        if (thermalEnabled && _applyThermalDay) _applyThermalDay(current);
        if (!rangeActive) {
          setFireworksDayOfYear(current);
        }

        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          if (fireworksEnabled) updateLabels();
        }
      }
      requestAnimationFrame(step);
    }

  }
  return listings;
}

function setupTerrainExaggerationControl({ materialSettings, applyTerrain, onChange }) {
  if (!materialSettings || typeof applyTerrain !== "function") {
    return;
  }

  let pendingFactor = clamp(
    Number(materialSettings.terrainExaggeration) || 1,
    TERRAIN_EXAGGERATION_MIN,
    TERRAIN_EXAGGERATION_MAX
  );
  let rafId = 0;

  const updateLabel = (factor) => {
    if (terrainValueEl) {
      terrainValueEl.value = `${factor.toFixed(2)}x`;
      terrainValueEl.textContent = `${factor.toFixed(2)}x`;
    }
  };

  const flush = () => {
    rafId = 0;
    materialSettings.terrainExaggeration = pendingFactor;
    applyTerrain(pendingFactor, materialSettings.normalStrength);
    updateLabel(pendingFactor);
    if (typeof onChange === "function") {
      onChange();
    }
  };

  const schedule = (rawValue) => {
    pendingFactor = clamp(Number(rawValue) || 1, TERRAIN_EXAGGERATION_MIN, TERRAIN_EXAGGERATION_MAX);
    if (!rafId) {
      rafId = requestAnimationFrame(flush);
    }
  };

  // Construction already applied this factor to the mesh and borders.
  updateLabel(pendingFactor);

  if (terrainInputEl) {
    terrainInputEl.addEventListener("input", (event) => {
      const target = event.target;
      schedule(target ? target.value : 1);
    });
  }
}

function setupLightingControls({ rig, renderer, materialSettings, getGlobeMaterial, getShellMaterial }) {
  if (!rig || !renderer || !materialSettings) {
    return { refresh: () => {} };
  }

  const controls = [
    { id: "light-exposure", output: "light-exposure-value", fmt: formatNumber2, get: () => rig.settings.exposure, set: (value) => { rig.settings.exposure = value; } },
    { id: "light-ambient-intensity", output: "light-ambient-intensity-value", fmt: formatNumber2, get: () => rig.settings.ambientIntensity, set: (value) => { rig.settings.ambientIntensity = value; } },
    { id: "light-hemi-intensity", output: "light-hemi-intensity-value", fmt: formatNumber2, get: () => rig.settings.hemiIntensity, set: (value) => { rig.settings.hemiIntensity = value; } },
    { id: "light-hemi-sky-temp", output: "light-hemi-sky-temp-value", fmt: formatKelvin, get: () => rig.settings.hemiSkyTemp, set: (value) => { rig.settings.hemiSkyTemp = value; } },
    { id: "light-hemi-ground-temp", output: "light-hemi-ground-temp-value", fmt: formatKelvin, get: () => rig.settings.hemiGroundTemp, set: (value) => { rig.settings.hemiGroundTemp = value; } },
    { id: "light-front-intensity", output: "light-front-intensity-value", fmt: formatNumber2, get: () => rig.settings.frontIntensity, set: (value) => { rig.settings.frontIntensity = value; } },
    { id: "light-front-temp", output: "light-front-temp-value", fmt: formatKelvin, get: () => rig.settings.frontTemp, set: (value) => { rig.settings.frontTemp = value; } },
    { id: "light-key-intensity", output: "light-key-intensity-value", fmt: formatNumber2, get: () => rig.settings.keyIntensity, set: (value) => { rig.settings.keyIntensity = value; } },
    { id: "light-key-temp", output: "light-key-temp-value", fmt: formatKelvin, get: () => rig.settings.keyTemp, set: (value) => { rig.settings.keyTemp = value; } },
    { id: "light-key-azimuth", output: "light-key-azimuth-value", fmt: formatDegrees, get: () => rig.settings.keyAzimuth, set: (value) => { rig.settings.keyAzimuth = value; } },
    { id: "light-key-elevation", output: "light-key-elevation-value", fmt: formatDegrees, get: () => rig.settings.keyElevation, set: (value) => { rig.settings.keyElevation = value; } },
    { id: "light-key-distance", output: "light-key-distance-value", fmt: formatNumber2, get: () => rig.settings.keyDistance, set: (value) => { rig.settings.keyDistance = value; } },
    { id: "light-fill-intensity", output: "light-fill-intensity-value", fmt: formatNumber2, get: () => rig.settings.fillIntensity, set: (value) => { rig.settings.fillIntensity = value; } },
    { id: "light-fill-temp", output: "light-fill-temp-value", fmt: formatKelvin, get: () => rig.settings.fillTemp, set: (value) => { rig.settings.fillTemp = value; } },
    { id: "light-fill-azimuth", output: "light-fill-azimuth-value", fmt: formatDegrees, get: () => rig.settings.fillAzimuth, set: (value) => { rig.settings.fillAzimuth = value; } },
    { id: "light-fill-elevation", output: "light-fill-elevation-value", fmt: formatDegrees, get: () => rig.settings.fillElevation, set: (value) => { rig.settings.fillElevation = value; } },
    { id: "light-fill-distance", output: "light-fill-distance-value", fmt: formatNumber2, get: () => rig.settings.fillDistance, set: (value) => { rig.settings.fillDistance = value; } },
    { id: "light-rim-intensity", output: "light-rim-intensity-value", fmt: formatNumber2, get: () => rig.settings.rimIntensity, set: (value) => { rig.settings.rimIntensity = value; } },
    { id: "light-rim-temp", output: "light-rim-temp-value", fmt: formatKelvin, get: () => rig.settings.rimTemp, set: (value) => { rig.settings.rimTemp = value; } },
    { id: "light-rim-azimuth", output: "light-rim-azimuth-value", fmt: formatDegrees, get: () => rig.settings.rimAzimuth, set: (value) => { rig.settings.rimAzimuth = value; } },
    { id: "light-rim-elevation", output: "light-rim-elevation-value", fmt: formatDegrees, get: () => rig.settings.rimElevation, set: (value) => { rig.settings.rimElevation = value; } },
    { id: "light-rim-distance", output: "light-rim-distance-value", fmt: formatNumber2, get: () => rig.settings.rimDistance, set: (value) => { rig.settings.rimDistance = value; } },
    { id: "light-accent-intensity", output: "light-accent-intensity-value", fmt: formatNumber2, get: () => rig.settings.accentIntensity, set: (value) => { rig.settings.accentIntensity = value; } },
    { id: "light-accent-temp", output: "light-accent-temp-value", fmt: formatKelvin, get: () => rig.settings.accentTemp, set: (value) => { rig.settings.accentTemp = value; } },
    { id: "light-accent-azimuth", output: "light-accent-azimuth-value", fmt: formatDegrees, get: () => rig.settings.accentAzimuth, set: (value) => { rig.settings.accentAzimuth = value; } },
    { id: "light-accent-elevation", output: "light-accent-elevation-value", fmt: formatDegrees, get: () => rig.settings.accentElevation, set: (value) => { rig.settings.accentElevation = value; } },
    { id: "light-accent-distance", output: "light-accent-distance-value", fmt: formatNumber2, get: () => rig.settings.accentDistance, set: (value) => { rig.settings.accentDistance = value; } },
    { id: "surface-roughness", output: "surface-roughness-value", fmt: formatNumber2, get: () => materialSettings.roughness, set: (value) => { materialSettings.roughness = value; } },
    { id: "surface-clearcoat", output: "surface-clearcoat-value", fmt: formatNumber2, get: () => materialSettings.clearcoat, set: (value) => { materialSettings.clearcoat = value; } },
    { id: "surface-clearcoat-roughness", output: "surface-clearcoat-roughness-value", fmt: formatNumber2, get: () => materialSettings.clearcoatRoughness, set: (value) => { materialSettings.clearcoatRoughness = value; } },
    { id: "surface-env-intensity", output: "surface-env-intensity-value", fmt: formatNumber2, get: () => materialSettings.envMapIntensity, set: (value) => { materialSettings.envMapIntensity = value; } },
    { id: "surface-normal-strength", output: "surface-normal-strength-value", fmt: formatNumber2, get: () => materialSettings.normalStrength, set: (value) => { materialSettings.normalStrength = value; } },
    { id: "surface-shell-intensity", output: "surface-shell-intensity-value", fmt: formatNumber2, get: () => materialSettings.shellIntensity, set: (value) => { materialSettings.shellIntensity = value; } }
  ];

  const bindings = [];
  let activePreset = DEFAULT_LIGHTING_PRESET;

  const updatePresetLabel = (label) => {
    if (lightingPresetValueEl) {
      lightingPresetValueEl.textContent = label;
    }
  };

  const syncAllControls = () => {
    for (let i = 0; i < bindings.length; i += 1) {
      const binding = bindings[i];
      const value = binding.def.get();
      binding.input.value = String(value);
      if (binding.output) {
        binding.output.textContent = binding.def.fmt(value);
      }
    }
  };

  const updateReadout = () => {
    if (!lightingReadoutEl) {
      return;
    }
    const s = rig.settings;
    const m = materialSettings;
    const presetLabel = lightingPresetValueEl?.textContent?.trim() || "Custom";
    lightingReadoutEl.textContent =
      `preset=${presetLabel} exp=${s.exposure.toFixed(2)} terrain=${m.terrainExaggeration.toFixed(2)}x\n` +
      `ambient=${s.ambientIntensity.toFixed(2)} hemi=${s.hemiIntensity.toFixed(2)} sky=${Math.round(s.hemiSkyTemp)}K ground=${Math.round(s.hemiGroundTemp)}K\n` +
      `camFill i=${s.frontIntensity.toFixed(2)} t=${Math.round(s.frontTemp)}K\n` +
      `key    i=${s.keyIntensity.toFixed(2)} t=${Math.round(s.keyTemp)}K az=${Math.round(s.keyAzimuth)}deg el=${Math.round(s.keyElevation)}deg d=${s.keyDistance.toFixed(2)}\n` +
      `fill   i=${s.fillIntensity.toFixed(2)} t=${Math.round(s.fillTemp)}K az=${Math.round(s.fillAzimuth)}deg el=${Math.round(s.fillElevation)}deg d=${s.fillDistance.toFixed(2)}\n` +
      `rim    i=${s.rimIntensity.toFixed(2)} t=${Math.round(s.rimTemp)}K az=${Math.round(s.rimAzimuth)}deg el=${Math.round(s.rimElevation)}deg d=${s.rimDistance.toFixed(2)}\n` +
      `accent i=${s.accentIntensity.toFixed(2)} t=${Math.round(s.accentTemp)}K az=${Math.round(s.accentAzimuth)}deg el=${Math.round(s.accentElevation)}deg d=${s.accentDistance.toFixed(2)}\n` +
      `surface rough=${m.roughness.toFixed(2)} clear=${m.clearcoat.toFixed(2)} clrR=${m.clearcoatRoughness.toFixed(2)} refl=${m.envMapIntensity.toFixed(2)} relief=${m.normalStrength.toFixed(2)} atmo=${m.shellIntensity.toFixed(2)}`;
  };

  const refresh = () => {
    renderer.toneMappingExposure = rig.settings.exposure;
    rig.update();
    applySurfaceSettings(getGlobeMaterial(), getShellMaterial(), materialSettings);
    updateReadout();
  };

  const applyPreset = (presetName) => {
    const resolvedName = LIGHTING_PRESETS[presetName] ? presetName : "studio";
    const preset = LIGHTING_PRESETS[resolvedName];

    for (const key of Object.keys(rig.settings)) {
      if (Object.prototype.hasOwnProperty.call(preset, key)) {
        rig.settings[key] = preset[key];
      }
    }

    const materialKeys = [
      "roughness",
      "clearcoat",
      "clearcoatRoughness",
      "envMapIntensity",
      "ior",
      "reflectivity",
      "specularIntensity",
      "sheen",
      "sheenRoughness",
      "sheenColor",
      "normalStrength",
      "shellIntensity"
    ];
    for (let i = 0; i < materialKeys.length; i += 1) {
      const key = materialKeys[i];
      if (Object.prototype.hasOwnProperty.call(preset, key)) {
        materialSettings[key] = preset[key];
      }
    }

    if (lightingPresetEl) {
      lightingPresetEl.value = resolvedName;
    }
    activePreset = resolvedName;
    updatePresetButtonsUI(activePreset);
    updatePresetLabel(formatPresetName(resolvedName));
    syncAllControls();
    refresh();
    return resolvedName;
  };

  for (let i = 0; i < controls.length; i += 1) {
    const def = controls[i];
    const input = document.querySelector(`#${def.id}`);
    if (!input) {
      continue;
    }
    const output = def.output ? document.querySelector(`#${def.output}`) : null;
    const binding = { def, input, output };
    bindings.push(binding);
    input.addEventListener("input", () => {
      def.set(Number(input.value));
      if (output) {
        output.textContent = def.fmt(def.get());
      }
      updatePresetLabel("Custom");
      refresh();
    });
  }

  if (lightingPresetEl) {
    lightingPresetEl.addEventListener("change", () => {
      applyPreset(lightingPresetEl.value);
    });
  }
  if (lightingResetEl) {
    lightingResetEl.addEventListener("click", () => {
      applyPreset("studio");
    });
  }

  applyPreset(lightingPresetEl?.value || REQUESTED_LIGHTING_PRESET || DEFAULT_LIGHTING_PRESET);
  if (typeof window !== "undefined") {
    window.setGlobeLightingPreset = (presetName) => {
      applyPreset(String(presetName || "").toLowerCase());
    };
    window.listGlobeLightingPresets = () => Object.keys(LIGHTING_PRESETS);
  }
  return {
    refresh,
    setPreset: applyPreset,
    getPreset: () => activePreset
  };
}

function setupPresetButtons(controlsApi) {
  if (!controlsApi || typeof controlsApi.setPreset !== "function") {
    return;
  }
  const buttons = Array.from(document.querySelectorAll(".lighting-preset-button"));
  if (!buttons.length) {
    return;
  }

  for (let i = 0; i < buttons.length; i += 1) {
    const button = buttons[i];
    button.addEventListener("click", () => {
      const presetName = String(button.dataset.preset || "").toLowerCase();
      controlsApi.setPreset(presetName);
    });
  }
  updatePresetButtonsUI(controlsApi.getPreset ? controlsApi.getPreset() : DEFAULT_LIGHTING_PRESET);
}

function updatePresetButtonsUI(activePreset) {
  const buttons = document.querySelectorAll(".lighting-preset-button");
  for (let i = 0; i < buttons.length; i += 1) {
    const button = buttons[i];
    const presetName = String(button.dataset.preset || "").toLowerCase();
    button.classList.toggle("is-active", presetName === activePreset);
  }
}

function createLightingRig(scene, camera, controls) {
  const settings = { ...LIGHTING_DEFAULTS };

  const ambient = new THREE.AmbientLight(0xffffff, settings.ambientIntensity);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, settings.hemiIntensity);
  const front = new THREE.DirectionalLight(0xffffff, settings.frontIntensity);
  const key = new THREE.DirectionalLight(0xffffff, settings.keyIntensity);
  const fill = new THREE.DirectionalLight(0xffffff, settings.fillIntensity);
  const rim = new THREE.DirectionalLight(0xffffff, settings.rimIntensity);
  const accent = new THREE.DirectionalLight(0xffffff, settings.accentIntensity);
  scene.add(ambient, hemi, front, key, fill, rim, accent);
  scene.add(front.target, key.target, fill.target, rim.target, accent.target);

  const center = new THREE.Vector3();
  const fallbackCenter = new THREE.Vector3(0, 0, 0);
  const towardCamera = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fallbackRight = new THREE.Vector3(1, 0, 0);
  const worldUp = new THREE.Vector3(0, 1, 0);

  const place = (light, azimuthDeg, elevationDeg, distance) => {
    center.copy(controls ? controls.target : fallbackCenter);
    towardCamera.copy(camera.position).sub(center).normalize();
    if (towardCamera.lengthSq() < 1e-6) {
      towardCamera.set(0, 0, 1);
    }

    right.crossVectors(towardCamera, worldUp);
    if (right.lengthSq() < 1e-6) {
      right.copy(fallbackRight);
    } else {
      right.normalize();
    }

    up.crossVectors(right, towardCamera).normalize();

    dir.copy(towardCamera);
    dir.applyAxisAngle(up, THREE.MathUtils.degToRad(azimuthDeg));
    dir.applyAxisAngle(right, THREE.MathUtils.degToRad(elevationDeg));
    dir.normalize();

    light.position.copy(center).addScaledVector(dir, distance);
    light.target.position.copy(center);
    light.target.updateMatrixWorld();
    light.updateMatrixWorld();
  };

  const update = () => {
    ambient.intensity = settings.ambientIntensity;
    hemi.intensity = settings.hemiIntensity;
    front.intensity = settings.frontIntensity;
    key.intensity = settings.keyIntensity;
    fill.intensity = settings.fillIntensity;
    rim.intensity = settings.rimIntensity;
    accent.intensity = settings.accentIntensity;

    setColorFromKelvin(hemi.color, settings.hemiSkyTemp);
    setColorFromKelvin(hemi.groundColor, settings.hemiGroundTemp);
    setColorFromKelvin(front.color, settings.frontTemp);
    setColorFromKelvin(key.color, settings.keyTemp);
    setColorFromKelvin(fill.color, settings.fillTemp);
    setColorFromKelvin(rim.color, settings.rimTemp);
    setColorFromKelvin(accent.color, settings.accentTemp);

    place(front, 0, 0, settings.frontDistance);
    place(key, settings.keyAzimuth, settings.keyElevation, settings.keyDistance);
    place(fill, settings.fillAzimuth, settings.fillElevation, settings.fillDistance);
    place(rim, settings.rimAzimuth, settings.rimElevation, settings.rimDistance);
    place(accent, settings.accentAzimuth, settings.accentElevation, settings.accentDistance);
  };

  update();
  return { settings, update };
}

async function loadTexture(url) {
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  const texture = await loader.loadAsync(url);
  texture.needsUpdate = true;
  return texture;
}

async function loadTextureWithFallback(urls, { timeoutMs = 18000 } = {}) {
  if (!Array.isArray(urls) || !urls.length) {
    throw new Error("No texture URLs provided");
  }

  let latestError;
  for (let i = 0; i < urls.length; i += 1) {
    const url = urls[i];
    try {
      return await withTimeout(
        loadTexture(url),
        timeoutMs,
        `Texture load timed out: ${url}`
      );
    } catch (error) {
      latestError = error;
      console.warn(`Texture fallback failed: ${url}`, error);
    }
  }

  throw latestError || new Error("Unable to load texture from fallback list.");
}

// New events and changed border data may ask for another mountain sample.
// Restart the calculation with that original grid before publishing a frame.
class MissingDetail extends Error {
  constructor(overlay) {
    super("Missing regional elevation: " + overlay.id);
    this.overlay = overlay;
  }
}
async function withRegionalDetail(build) {
  for (;;) {
    try {
      return await build();
    } catch (error) {
      if (!(error instanceof MissingDetail)) throw error;
      await completeOverlay(error.overlay);
    }
  }
}

function completeOverlay(overlay) {
  if (!overlay.sparse) return;
  return overlay.loading ??= loadRegionalDetailOverlays([overlay.source]).then(([full]) => {
    // Match the original loader's behavior if an optional overlay is offline.
    overlay.sampler = full?.sampler;
    overlay.sparse = false;
  });
}

async function loadRegionalDetailOverlays(list, samples) {
  // Preserve compositing order even when the images arrive out of order.
  const overlays = await Promise.all(list.map(async (region, i) => {
    const path = String(region?.path || "").trim();
    if (!path) {
      return null;
    }

    const lonMin = Number(region.lon_min);
    const lonMax = Number(region.lon_max);
    const latMin = Number(region.lat_min);
    const latMax = Number(region.lat_max);
    if (![lonMin, lonMax, latMin, latMax].every(Number.isFinite)) {
      return null;
    }

    try {
      const sparse = samples?.[region.id];
      const texture = sparse ? null : await withTimeout(
        loadTexture(path),
        26000,
        `Regional overlay load timed out: ${path}`
      );
      const imageSize = sparse ? {} : getImageIntrinsicSize(texture.image);
      const width = Math.max(2, Number(region.width) || imageSize.width || 0);
      const height = Math.max(2, Number(region.height) || imageSize.height || 0);
      const sampler = sparse ? scalarSampler(sparse, width, height)
        : createHeightSampler(texture.image, width, height);
      const result = {
        sparse: !!sparse,
        source: region,
        id: String(region.id || `region-${i + 1}`),
        sampler,
        lonMin: normalizeLon(lonMin),
        lonMax: normalizeLon(lonMax),
        latMin: clamp(Math.min(latMin, latMax), -90, 90),
        latMax: clamp(Math.max(latMin, latMax), -90, 90),
        featherDeg: Math.max(0, Number(region.feather_deg) || 0),
        strength: clamp(Number(region.strength) || 1, 0, 1)
      };
      if (typeof texture?.dispose === "function") {
        texture.dispose();
      }
      return result;
    } catch (error) {
      console.warn(`Unable to load regional detail overlay: ${path}`, error);
    }
  }));
  return overlays.filter(Boolean);
}

function createCanvasTexture(
  canvas,
  {
    colorSpace = THREE.NoColorSpace,
    anisotropy = 1,
    wrapS = THREE.ClampToEdgeWrapping,
    wrapT = THREE.ClampToEdgeWrapping
  } = {}
) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.wrapS = wrapS;
  texture.wrapT = wrapT;
  texture.anisotropy = anisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function withTimeout(promise, timeoutMs, timeoutMessage) {
  let timeoutId;
  return new Promise((resolve, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(timeoutMessage || "Operation timed out"));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timeoutId);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        reject(error);
      });
  });
}

function waitForNextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function createHeightSampler(heightImage, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Unable to allocate elevation sampling canvas");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(heightImage, 0, 0, width, height);

  let rgbaData;
  try {
    rgbaData = ctx.getImageData(0, 0, width, height).data;
  } catch (error) {
    throw new Error("Unable to read elevation texture data");
  }
  // ETOPO and the three detail grids are grayscale, so a single channel
  // is exactly their luminance. Retain RGB conversion for the JPEG fallback.
  const data = heightImage.src?.endsWith(".png")
    ? extractRedChannel(rgbaData, width, height)
    : extractLuminanceChannel(rgbaData, width, height);
  canvas.width = 1;
  canvas.height = 1;

  return scalarSampler(data, width, height);
}

function scalarSampler(data, width, height) {
  return {
    width,
    height,
    data,
    sample(u, v) {
      return sampleScalarBilinear(data, width, height, u, v);
    }
  };
}

function createCompositeHeightSampler(baseSampler, regionalOverlays) {
  if (!baseSampler || typeof baseSampler.sample !== "function") {
    throw new Error("Missing base height sampler");
  }
  const overlays = Array.isArray(regionalOverlays)
    ? regionalOverlays.filter((overlay) => overlay && overlay.sampler && typeof overlay.sampler.sample === "function")
    : [];
  if (!overlays.length) {
    return baseSampler;
  }

  return {
    needsDetail: () => overlays.some(overlay => overlay.sparse),
    completeDetail: () => Promise.all(overlays.map(completeOverlay)),
    sample(u, v) {
      let value = baseSampler.sample(u, v);
      const lon = normalizeLon((u - 0.5) * 360);
      const lat = 90 - clamp(v, 0, 1) * 180;

      for (let i = 0; i < overlays.length; i += 1) {
        const overlay = overlays[i];
        if (!overlay.sampler) continue;
        const latSpan = overlay.latMax - overlay.latMin;
        if (latSpan <= 1e-6 || lat < overlay.latMin || lat > overlay.latMax) {
          continue;
        }

        const wrapsDateline = overlay.lonMax < overlay.lonMin;
        const lonSpan = wrapsDateline
          ? overlay.lonMax + 360 - overlay.lonMin
          : overlay.lonMax - overlay.lonMin;
        if (lonSpan <= 1e-6) {
          continue;
        }

        let lonShifted = lon;
        if (wrapsDateline && lonShifted < overlay.lonMin) {
          lonShifted += 360;
        }
        const lonMaxShifted = wrapsDateline ? overlay.lonMax + 360 : overlay.lonMax;
        if (lonShifted < overlay.lonMin || lonShifted > lonMaxShifted) {
          continue;
        }

        const localU = clamp((lonShifted - overlay.lonMin) / lonSpan, 0, 1);
        const localV = clamp((overlay.latMax - lat) / latSpan, 0, 1);
        const detailValue = overlay.sampler.sample(localU, localV);
        if (!Number.isFinite(detailValue)) throw new MissingDetail(overlay);

        let edgeBlend = 1;
        if (overlay.featherDeg > 0) {
          const edgeDistanceDeg = Math.min(
            localU * lonSpan,
            (1 - localU) * lonSpan,
            localV * latSpan,
            (1 - localV) * latSpan
          );
          edgeBlend = smoothstep(0, overlay.featherDeg, edgeDistanceDeg);
        }
        const blend = clamp01(edgeBlend * overlay.strength);
        value = mix(value, detailValue, blend);
      }

      return value;
    }
  };
}

function extractRedChannel(rgbaData, width, height) {
  const size = width * height;
  const out = new Uint8Array(size);
  for (let i = 0, p = 0; p < size; i += 4, p += 1) {
    out[p] = rgbaData[i];
  }
  return out;
}

function extractLuminanceChannel(rgbaData, width, height) {
  const size = width * height;
  const out = new Uint8Array(size);
  for (let i = 0, p = 0; p < size; i += 4, p += 1) {
    out[p] = Math.round(rgbaData[i] * 0.2126 + rgbaData[i + 1] * 0.7152 + rgbaData[i + 2] * 0.0722);
  }
  return out;
}

// Preserve the original rounding at mask boundaries and the date line.
function wrapU(u) {
  return u >= 0 && u + 1 < 2 ? (u + 1) - 1 : ((u % 1) + 1) % 1;
}

function sampleScalarBilinear(data, width, height, u, v) {
  const wrappedU = wrapU(u);
  const clampedV = clamp(v, 0, 1);
  const x = wrappedU * (width - 1);
  const y = clampedV * (height - 1);

  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;

  const l00 = data[y0 * width + x0];
  const l10 = data[y0 * width + x1];
  const l01 = data[y1 * width + x0];
  const l11 = data[y1 * width + x1];

  const top = mix(l00, l10, tx);
  const bottom = mix(l01, l11, tx);
  return mix(top, bottom, ty) / 255;
}

function sampleMaskNearest(maskData, width, height, u, v) {
  if (!maskData) {
    return 0;
  }
  const wrappedU = wrapU(u);
  const clampedV = clamp(v, 0, 1);
  const x = clamp(Math.round(wrappedU * (width - 1)), 0, width - 1);
  const y = clamp(Math.round(clampedV * (height - 1)), 0, height - 1);
  return maskData[y * width + x] / 255;
}

function decodeSignedElevation(heightValue) {
  const seaLevel = 0.5;
  if (heightValue >= seaLevel) {
    return (heightValue - seaLevel) / Math.max(1e-6, 1 - seaLevel);
  }
  return (heightValue - seaLevel) / Math.max(1e-6, seaLevel);
}

function computeLandRelief(heightValue, landWeight = 1) {
  if (!landWeight || heightValue <= 0.5) return 0;
  const signedElevation = decodeSignedElevation(heightValue);
  const landElevation = Math.max(0, signedElevation);

  // Base relief signal stored per-vertex. Final sharpness is applied per-frame
  // in displacement shaping so it can respond to terrain exaggeration.
  const base = Math.pow(landElevation, 0.98);
  const summitMask = smoothstep(0.56, 0.98, landElevation);
  const summitBoost = Math.pow(summitMask, 2.4) * 0.33;
  const sharpened = clamp01(base + summitBoost);
  return sharpened * landWeight;
}

function computeShapedReliefDisplacement(reliefValue, exaggeration, contrast) {
  if (reliefValue <= 0) return 0;
  const r = clamp01(reliefValue);
  const ex = clamp(Number(exaggeration) || 1, TERRAIN_EXAGGERATION_MIN, TERRAIN_EXAGGERATION_MAX);
  const ctr = clamp(Number(contrast) || 1, 0.35, 2.5);
  const reliefGain = 0.72 + ctr * 0.28;

  // When exaggeration is low, push sharpness into high peaks only.
  const lowExBoost = clamp((1 - ex) / Math.max(1e-6, 1 - TERRAIN_EXAGGERATION_MIN), 0, 1);
  if (r <= 0.58) return r * BASE_RELIEF.displacementScale * ex * reliefGain;
  const peakMask = smoothstep(0.58, 0.985, r);
  const ridgeMask = smoothstep(0.42, 0.9, r);
  const summitLift = Math.pow(peakMask, 2.5) * (0.02 + lowExBoost * 0.16);
  const ridgeCut = Math.pow(ridgeMask, 1.8) * peakMask * (0.03 + lowExBoost * 0.07);
  const shapedRelief = clamp01(r + summitLift - ridgeCut);
  const apexMask = smoothstep(0.86, 1, shapedRelief);
  const apexClip = Math.pow(apexMask, 1.35) * (0.026 + lowExBoost * 0.034);
  const softenedRelief = clamp01(shapedRelief - apexClip);
  const peakCompensation = 1 + lowExBoost * Math.pow(peakMask, 1.6) * 0.16;

  return softenedRelief * BASE_RELIEF.displacementScale * ex * reliefGain * peakCompensation;
}

function projectSphere(radius, widthSegments, heightSegments) {
  const geometry = reliefGrid(radius, widthSegments, heightSegments);
  const positionAttr = geometry.attributes.position;
  const vertexCount = positionAttr.count;
  const positions = positionAttr.array;
  const directions = new Float32Array(positions.length);
  const angles = new Float64Array(vertexCount * 2);

  for (let i = 0; i < vertexCount; i += 1) {
    const i3 = i * 3;
    const x = positions[i3];
    const y = positions[i3 + 1];
    const z = positions[i3 + 2];
    const len = Math.hypot(x, y, z) || 1;
    const dx = x / len;
    const dy = y / len;
    const dz = z / len;
    directions[i3] = dx;
    directions[i3 + 1] = dy;
    directions[i3 + 2] = dz;

    // Use geographic lon/lat derived from the vertex direction so terrain and
    // vector borders share the exact same reference frame.
    const lon = Math.atan2(dz, dx) * LONGITUDE_ORIENTATION;
    const lat = Math.asin(clamp(dy, -1, 1));
    angles[2*i] = lon;
    angles[2*i + 1] = lat;
  }
  return { geometry, directions, angles };
}

function buildReliefMesh({
  projected,
  radius,
  widthSegments,
  heightSegments,
  heightSampler,
  terrainNormalMap,
  landMaskData,
  landMaskWidth,
  landMaskHeight,
  lakeMaskData,
  lakeMaskWidth,
  lakeMaskHeight,
  terrainExaggeration,
  normalStrength
}) {
  const { geometry, directions, angles } = projected ?? projectSphere(radius, widthSegments, heightSegments);
  const positionAttr = geometry.attributes.position;
  const vertexCount = positionAttr.count;
  const positions = positionAttr.array;
  const relief = new Float32Array(vertexCount);
  const colors = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) {
    const i3 = i * 3;
    const lon = angles[i * 2], lat = angles[i * 2 + 1];
    const u = lon / (Math.PI * 2) + 0.5;
    const v = 0.5 - lat / Math.PI;
    const coverage = landMaskData ? sampleMaskNearest(landMaskData, landMaskWidth, landMaskHeight, u, v) : null;
    const heightValue = coverage === 0 ? 0 : heightSampler.sample(u, v);
    const land = coverage ?? (heightValue > 0.5002 ? 1 : 0);
    if (land === 0) {
      colors[i3] = colors[i3 + 1] = colors[i3 + 2] = 0.992;
      continue;
    }
    const sampledLake = sampleMaskNearest(lakeMaskData, lakeMaskWidth, lakeMaskHeight, u, v);
    const lake = lakeMaskData ? sampledLake : 0;
    const lakeWeight = clamp01(lake * land);
    const effectiveLand = land * (1 - lakeWeight * 0.96);
    const landRelief = computeLandRelief(heightValue, effectiveLand);
    relief[i] = landRelief;

    const signedElevation = decodeSignedElevation(heightValue);
    const centeredHeight = Math.tanh(signedElevation * 3.2);
    const latNorm = Math.abs(Math.sin(lat));
    const equatorWarmth = 1 - latNorm;
    const zonalBand = Math.sin(lon + lat * 0.35 + 1.15);
    const continentalWarmth = land * 0.16;
    const altitudeCooling = Math.max(0, centeredHeight) * land * 0.42;

    let temperature =
      0.5 +
      zonalBand * 0.26 +
      equatorWarmth * 0.2 +
      continentalWarmth -
      altitudeCooling;
    temperature = clamp01(temperature);

    const tempColor = sampleTemperatureRamp(temperature);
    const porcelain = { r: 0.93, g: 0.94, b: 0.955 };
    const lakeColor = { r: 0.53, g: 0.69, b: 0.88 };
    const tempMix = land * (0.34 + land * 0.46);
    const mountainTint = landRelief * land * 0.22;
    const oceanColor = { r: 0.992, g: 0.992, b: 0.992 };

    let outR = mix(porcelain.r, tempColor.r, tempMix);
    let outG = mix(porcelain.g, tempColor.g, tempMix);
    let outB = mix(porcelain.b, tempColor.b, tempMix);
    outR += mountainTint * 0.08;
    outG += mountainTint * 0.1;
    outB += mountainTint * 0.18;
    outR = mix(outR, lakeColor.r, lakeWeight * 0.92);
    outG = mix(outG, lakeColor.g, lakeWeight * 0.92);
    outB = mix(outB, lakeColor.b, lakeWeight * 0.92);
    outR = mix(oceanColor.r, outR, land);
    outG = mix(oceanColor.g, outG, land);
    outB = mix(oceanColor.b, outB, land);

    colors[i3] = clamp01(outR);
    colors[i3 + 1] = clamp01(outG);
    colors[i3 + 2] = clamp01(outB);
  }

  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: MATERIAL_DEFAULTS.roughness,
    metalness: 0,
    clearcoat: MATERIAL_DEFAULTS.clearcoat,
    clearcoatRoughness: MATERIAL_DEFAULTS.clearcoatRoughness,
    envMapIntensity: MATERIAL_DEFAULTS.envMapIntensity,
    normalMap: terrainNormalMap || null,
    normalScale: new THREE.Vector2(
      BASE_RELIEF.normalScale * MATERIAL_DEFAULTS.normalStrength,
      BASE_RELIEF.normalScale * MATERIAL_DEFAULTS.normalStrength
    )
  });
  material.dithering = true;
  if ("ior" in material) {
    material.ior = MATERIAL_DEFAULTS.ior;
  }
  if ("reflectivity" in material) {
    material.reflectivity = MATERIAL_DEFAULTS.reflectivity;
  }
  if ("specularIntensity" in material) {
    material.specularIntensity = MATERIAL_DEFAULTS.specularIntensity;
  }
  if ("sheen" in material) {
    material.sheen = MATERIAL_DEFAULTS.sheen;
  }
  if ("sheenRoughness" in material) {
    material.sheenRoughness = MATERIAL_DEFAULTS.sheenRoughness;
  }
  if ("sheenColor" in material) {
    material.sheenColor = new THREE.Color(MATERIAL_DEFAULTS.sheenColor);
  }
  material.userData.reliefState = {
    terrainExaggeration,
    normalStrength
  };

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const updateTerrain = (factor, reliefContrast = 1) => {
    const exaggeration = clamp(Number(factor) || 1, TERRAIN_EXAGGERATION_MIN, TERRAIN_EXAGGERATION_MAX);
    const contrast = clamp(Number(reliefContrast) || 1, 0.35, 2.5);

    for (let i = 0; i < vertexCount; i += 1) {
      const i3 = i * 3;
      const displacement = computeShapedReliefDisplacement(relief[i], exaggeration, contrast);
      const displacedRadius = radius + displacement;
      positions[i3] = directions[i3] * displacedRadius;
      positions[i3 + 1] = directions[i3 + 1] * displacedRadius;
      positions[i3 + 2] = directions[i3 + 2] * displacedRadius;
    }

    positionAttr.needsUpdate = true;
    reliefNormals(geometry);
    geometry.computeBoundingSphere();
    const normalScale = BASE_RELIEF.normalScale * contrast;
    if (material.normalScale) {
      material.normalScale.set(normalScale, normalScale);
    }
  };

  updateTerrain(terrainExaggeration, normalStrength);
  return { mesh, material, updateTerrain };
}

function buildVectorBorderGroup({
  countriesGeo,
  stateLinesGeo,
  riversGeo,
  lakesGeo,
  radius,
  heightSampler,
  landMaskData,
  landMaskWidth,
  landMaskHeight,
  terrainExaggeration,
  normalStrength,
  countryStepDeg = 1.15,
  stateStepDeg = 2.2,
  riverStepDeg = 0.8,
  lakeStepDeg = 0.9,
  codeOf = null
}) {
  const group = new THREE.Group();
  const layers = [];

  const countryLayer = createVectorBorderLayer({
    geojson: countriesGeo,
    mode: "polygon",
    radius,
    heightSampler,
    landMaskData,
    landMaskWidth,
    landMaskHeight,
    color: 0xffffff,
    opacity: 0.58,
    offset: 0.0028,
    lift: 1.1,
    maxStepDeg: countryStepDeg,
    keyOf: codeOf
  });
  if (countryLayer) {
    group.add(countryLayer.line);
    layers.push(countryLayer);
  }

  const stateHaloRight = createVectorBorderLayer({
    geojson: stateLinesGeo,
    mode: "line",
    radius,
    heightSampler,
    landMaskData,
    landMaskWidth,
    landMaskHeight,
    color: 0xd1c1aa,
    opacity: 0.4,
    offset: 0.0038,
    lift: 1.15,
    maxStepDeg: stateStepDeg,
    surfaceOffsetRight: 0.0023
  });
  if (stateHaloRight) {
    group.add(stateHaloRight.line);
    layers.push(stateHaloRight);
  }

  const stateHaloLeft = createVectorBorderLayer({
    geojson: stateLinesGeo,
    mode: "line",
    radius,
    heightSampler,
    landMaskData,
    landMaskWidth,
    landMaskHeight,
    color: 0xd1c1aa,
    opacity: 0.4,
    offset: 0.0038,
    lift: 1.15,
    maxStepDeg: stateStepDeg,
    surfaceOffsetRight: -0.0023
  });
  if (stateHaloLeft) {
    group.add(stateHaloLeft.line);
    layers.push(stateHaloLeft);
  }

  const stateLayer = createVectorBorderLayer({
    geojson: stateLinesGeo,
    mode: "line",
    radius,
    heightSampler,
    landMaskData,
    landMaskWidth,
    landMaskHeight,
    color: 0xbda98b,
    opacity: 0.82,
    offset: 0.004,
    lift: 1.16,
    maxStepDeg: stateStepDeg
  });
  if (stateLayer) {
    group.add(stateLayer.line);
    layers.push(stateLayer);
  }

  const riverFeatureFilter = (feature) => {
    const props = feature?.properties || {};
    const featureClass = String(props.featurecla || "").toLowerCase();
    if (featureClass && featureClass !== "river") {
      return false;
    }
    return passesScaleRank(props.scalerank, 9);
  };

  const riverCoreLayer = createVectorBorderLayer({
    geojson: riversGeo,
    mode: "line",
    radius,
    heightSampler,
    landMaskData,
    landMaskWidth,
    landMaskHeight,
    color: 0xffffff,
    opacity: 0.38,
    offset: 0.00205,
    lift: 1.06,
    maxStepDeg: riverStepDeg,
    featureFilter: riverFeatureFilter
  });
  if (riverCoreLayer) {
    group.add(riverCoreLayer.line);
    layers.push(riverCoreLayer);
  }

  const lakeLayer = createVectorBorderLayer({
    geojson: lakesGeo,
    mode: "polygon",
    radius,
    heightSampler,
    landMaskData,
    landMaskWidth,
    landMaskHeight,
    color: 0x68a7ea,
    opacity: 0.72,
    offset: 0.0019,
    lift: 1.04,
    maxStepDeg: lakeStepDeg,
    featureFilter: (feature) => {
      const props = feature?.properties || {};
      return passesScaleRank(props.scalerank, 8);
    }
  });
  if (lakeLayer) {
    group.add(lakeLayer.line);
    layers.push(lakeLayer);
  }

  const updateTerrain = (factor, reliefContrast = 1) => {
    const exaggeration = clamp(Number(factor) || 1, TERRAIN_EXAGGERATION_MIN, TERRAIN_EXAGGERATION_MAX);
    const contrast = clamp(Number(reliefContrast) || 1, 0.35, 2.5);

    for (let l = 0; l < layers.length; l += 1) {
      const layer = layers[l];
      const positions = layer.positions;
      for (let i = 0; i < layer.vertexCount; i += 1) {
        const i3 = i * 3;
        const displacement =
          computeShapedReliefDisplacement(layer.relief[i], exaggeration, contrast) * layer.lift;
        const displacedRadius = radius + displacement + layer.offset;
        positions[i3] = layer.directions[i3] * displacedRadius;
        positions[i3 + 1] = layer.directions[i3 + 1] * displacedRadius;
        positions[i3 + 2] = layer.directions[i3 + 2] * displacedRadius;
      }
      layer.positionAttr.needsUpdate = true;
      layer.geometry.computeBoundingSphere();
    }
  };

  // Tracing and densification are independent of heights. Delayed layers
  // retain only sample coordinates until the whole pass succeeds, so a
  // missing regional sample can still retry against the original texture.
  const finish = sampler => {
    for (const layer of layers) {
      const samples = layer.samples;
      if (!samples) continue;
      for (let i = 0; i < layer.vertexCount; i++) {
        const u = samples[2*i], v = samples[2*i + 1];
        if (Number.isNaN(u)) { layer.relief[i] = layer.relief[i-1]; continue; }
        const land = sampleMaskNearest(landMaskData, landMaskWidth, landMaskHeight, u, v);
        layer.relief[i] = land ? computeLandRelief(sampler.sample(u, v), land) : 0;
      }
    }
    for (const layer of layers) layer.samples = null;
    updateTerrain(terrainExaggeration, normalStrength);
  };
  if (heightSampler) updateTerrain(terrainExaggeration, normalStrength);
  return {
    finish: heightSampler ? null : finish,
    group: layers.length ? group : null,
    updateTerrain: layers.length ? updateTerrain : null,
    countryLayer,
    others: layers.filter((l) => l !== countryLayer).map((l) => l.line)
  };
}

function createVectorBorderLayer({
  geojson,
  mode,
  radius,
  heightSampler,
  landMaskData,
  landMaskWidth,
  landMaskHeight,
  color,
  opacity,
  offset,
  lift = 1,
  maxStepDeg,
  featureFilter = null,
  materialOptions = null,
  keyOf = null,
  surfaceOffsetRight = 0,
  surfaceOffsetUp = 0
}) {
  if (!geojson) {
    return null;
  }

  const segments = [];
  const runs = []; // which vertices belong to which country
  if (mode === "polygon") {
    forEachPolygon(geojson, (polygonRings, feature) => {
      const start = segments.length / 2;
      for (let r = 0; r < polygonRings.length; r += 1) {
        appendDensifiedLineSegments(polygonRings[r], segments, maxStepDeg);
      }
      if (keyOf) runs.push({ key: keyOf(feature, polygonRings[0]), start, end: segments.length / 2 });
    }, featureFilter);
  } else {
    forEachLineString(geojson, (lineCoords) => {
      appendDensifiedLineSegments(lineCoords, segments, maxStepDeg);
    }, featureFilter);
  }

  if (!segments.length) {
    return null;
  }

  const vertexCount = segments.length / 2;
  const positions = new Float32Array(vertexCount * 3);
  const directions = new Float32Array(vertexCount * 3);
  const relief = new Float32Array(vertexCount);
  const samples = heightSampler ? null : new Float64Array(vertexCount * 2);

  for (let i = 0; i < vertexCount; i += 1) {
    const lon = segments[i * 2];
    const lat = segments[i * 2 + 1];
    // LineSegments repeats each interior point. Copy only identical pairs,
    // including the sign of zero, so seams keep their exact coordinates.
    if (i && Object.is(lon, segments[i * 2 - 2]) && Object.is(lat, segments[i * 2 - 1])) {
      const k = i * 3;
      directions[k] = directions[k - 3];
      directions[k + 1] = directions[k - 2];
      directions[k + 2] = directions[k - 1];
      if (samples) samples[2*i] = NaN;
      relief[i] = relief[i - 1];
      continue;
    }
    const direction = lonLatToDirection(lon, lat);
    const shiftedDirection = offsetDirectionInTangentFrame(
      direction,
      surfaceOffsetRight,
      surfaceOffsetUp
    );
    const sampleLon =
      Math.atan2(shiftedDirection.z, shiftedDirection.x) * THREE.MathUtils.RAD2DEG * LONGITUDE_ORIENTATION;
    const sampleLat = Math.asin(clamp(shiftedDirection.y, -1, 1)) * THREE.MathUtils.RAD2DEG;
    const u = (normalizeLon(sampleLon) + 180) / 360;
    const v = (90 - sampleLat) / 180;
    directions[i * 3] = shiftedDirection.x;
    directions[i * 3 + 1] = shiftedDirection.y;
    directions[i * 3 + 2] = shiftedDirection.z;
    if (samples) {
      samples[2*i] = u;
      samples[2*i + 1] = v;
      continue;
    }
    const coverage = landMaskData ? sampleMaskNearest(landMaskData, landMaskWidth, landMaskHeight, u, v) : null;
    const heightValue = coverage === 0 ? 0 : heightSampler.sample(u, v);
    const land = coverage ?? (heightValue > 0.5002 ? 1 : 0);

    relief[i] = computeLandRelief(heightValue, land);
  }

  const geometry = new THREE.BufferGeometry();
  const positionAttr = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute("position", positionAttr);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthTest: true,
    depthWrite: false,
    ...(materialOptions || {})
  });
  const line = new THREE.LineSegments(geometry, material);

  return {
    line,
    geometry,
    positionAttr,
    positions,
    samples,
    directions,
    relief,
    vertexCount,
    runs,
    offset,
    lift
  };
}

function appendDensifiedLineSegments(lineCoords, outLonLatPairs, maxStepDeg = 0.75) {
  const unwrapped = unwrapCoordinates(lineCoords);
  if (unwrapped.length < 2) {
    return;
  }

  for (let i = 1; i < unwrapped.length; i += 1) {
    const a = unwrapped[i - 1];
    const b = unwrapped[i];
    const lonA = a[0];
    const latA = a[1];
    const lonB = b[0];
    const latB = b[1];
    const span = Math.max(Math.abs(lonB - lonA), Math.abs(latB - latA));
    const steps = Math.max(1, Math.min(96, Math.ceil(span / maxStepDeg)));

    let prevLon = lonA;
    let prevLat = latA;
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const lon = mix(lonA, lonB, t);
      const lat = mix(latA, latB, t);

      outLonLatPairs.push(prevLon, prevLat);
      outLonLatPairs.push(lon, lat);
      prevLon = lon;
      prevLat = lat;
    }
  }
}

function lonLatToDirection(lonDeg, latDeg) {
  const lon = THREE.MathUtils.degToRad(lonDeg * LONGITUDE_ORIENTATION);
  const lat = THREE.MathUtils.degToRad(latDeg);
  const cosLat = Math.cos(lat);
  return new THREE.Vector3(
    cosLat * Math.cos(lon),
    Math.sin(lat),
    cosLat * Math.sin(lon)
  );
}

function offsetDirectionInTangentFrame(direction, offsetRight = 0, offsetUp = 0) {
  if (Math.abs(offsetRight) < 1e-8 && Math.abs(offsetUp) < 1e-8) {
    return direction;
  }

  let rx = direction.z;
  let ry = 0;
  let rz = -direction.x;
  let rLen = Math.hypot(rx, ry, rz);
  if (rLen < 1e-6) {
    rx = 0;
    ry = -direction.z;
    rz = direction.y;
    rLen = Math.hypot(rx, ry, rz);
  }
  rx /= rLen || 1;
  ry /= rLen || 1;
  rz /= rLen || 1;

  const ux = direction.y * rz - direction.z * ry;
  const uy = direction.z * rx - direction.x * rz;
  const uz = direction.x * ry - direction.y * rx;

  let sx = direction.x + rx * offsetRight + ux * offsetUp;
  let sy = direction.y + ry * offsetRight + uy * offsetUp;
  let sz = direction.z + rz * offsetRight + uz * offsetUp;
  const sLen = Math.hypot(sx, sy, sz) || 1;
  sx /= sLen;
  sy /= sLen;
  sz /= sLen;

  return new THREE.Vector3(sx, sy, sz);
}

function terrainMasks(countries, lakes, width) {
  const height = width / 2;
  function read(canvas) {
    try {
      const ctx = canvas.getContext("2d");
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
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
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
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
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

function buildBorderCanvas(countriesGeo, stateLinesGeo, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const countryWidth = Math.max(0.7, width * 0.00046);
  const stateWidth = Math.max(0.35, width * 0.0003);

  if (countriesGeo) {
    ctx.strokeStyle = "rgba(38, 46, 60, 0.58)";
    ctx.lineWidth = countryWidth;
    forEachPolygon(countriesGeo, (polygonRings) => {
      for (let ringIndex = 0; ringIndex < polygonRings.length; ringIndex += 1) {
        strokeWrappedLine(ctx, polygonRings[ringIndex], width, height);
      }
    });
  }

  if (stateLinesGeo) {
    ctx.strokeStyle = "rgba(44, 52, 66, 0.3)";
    ctx.lineWidth = stateWidth;
    forEachLineString(stateLinesGeo, (lineCoords) => {
      strokeWrappedLine(ctx, lineCoords, width, height);
    });
  }

  return canvas;
}

function buildSurfaceCanvases({ heightImage, landMaskCanvas, borderCanvas, width, height }) {
  const heightCanvas = document.createElement("canvas");
  heightCanvas.width = width;
  heightCanvas.height = height;
  const heightCtx = heightCanvas.getContext("2d", { willReadFrequently: true });
  const landCtx = landMaskCanvas.getContext("2d", { willReadFrequently: true });
  const borderCtx = borderCanvas.getContext("2d", { willReadFrequently: true });

  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext("2d");

  const displacementCanvas = document.createElement("canvas");
  displacementCanvas.width = width;
  displacementCanvas.height = height;
  const displacementCtx = displacementCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext("2d");

  if (!heightCtx || !landCtx || !borderCtx || !albedoCtx || !displacementCtx || !bumpCtx) {
    return { albedoCanvas, displacementCanvas, bumpCanvas };
  }

  heightCtx.drawImage(heightImage, 0, 0, width, height);

  let heightData;
  let landData;
  let borderData;
  try {
    heightData = heightCtx.getImageData(0, 0, width, height).data;
    landData = landCtx.getImageData(0, 0, width, height).data;
    borderData = borderCtx.getImageData(0, 0, width, height).data;
  } catch (error) {
    console.warn("Texture synthesis skipped due canvas restrictions.", error);
    return { albedoCanvas, displacementCanvas, bumpCanvas };
  }

  const albedoImage = new ImageData(width, height);
  const displacementImage = new ImageData(width, height);
  const bumpImage = new ImageData(width, height);

  const outAlbedo = albedoImage.data;
  const outDisplacement = displacementImage.data;
  const outBump = bumpImage.data;
  const seaLevelValue = 0.5;

  for (let y = 0; y < height; y += 1) {
    const v = y / Math.max(1, height - 1);
    const lat = (0.5 - v) * Math.PI;
    const latNorm = Math.abs(Math.sin(lat));

    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;

      const r = heightData[i] / 255;
      const g = heightData[i + 1] / 255;
      const b = heightData[i + 2] / 255;
      const heightValue = r * 0.2126 + g * 0.7152 + b * 0.0722;

      const land = landData[i] / 255;
      const border = borderData[i + 3] / 255;

      const u = x / Math.max(1, width - 1);
      const lon = (u * 2 - 1) * Math.PI;

      const signedElevation =
        heightValue >= seaLevelValue
          ? (heightValue - seaLevelValue) / Math.max(1e-6, 1 - seaLevelValue)
          : (heightValue - seaLevelValue) / Math.max(1e-6, seaLevelValue);
      const centeredHeight = Math.tanh(signedElevation * 3.2);
      const aboveSea = Math.max(0, signedElevation);
      const landRelief = Math.pow(aboveSea, 0.62);
      const polarFade = 1 - smoothstep(0.92, 0.995, latNorm);

      // Ocean is intentionally flat at sea level.
      let displacement =
        0.5 +
        landRelief * 0.5;
      displacement -= border * land * 0.006;
      displacement = 0.5 + (displacement - 0.5) * polarFade;
      displacement = clamp01(displacement);

      let bump =
        0.5 +
        landRelief * (0.22 + land * 0.54) -
        border * land * 0.12;
      bump = 0.5 + (bump - 0.5) * polarFade;
      bump = clamp01(bump);

      const equatorWarmth = 1 - latNorm;
      const zonalBand = Math.sin(lon + lat * 0.35 + 1.15);
      const continentalWarmth = land * 0.16;
      const altitudeCooling = Math.max(0, centeredHeight) * land * 0.42;

      let temperature =
        0.5 +
        zonalBand * 0.26 +
        equatorWarmth * 0.2 +
        continentalWarmth -
        altitudeCooling;
      temperature = clamp01(temperature);

      const tempColor = sampleTemperatureRamp(temperature);
      const porcelain = {
        r: 0.93,
        g: 0.94,
        b: 0.955
      };

      const tempMix = land * (0.34 + land * 0.46);
      const carvedShade = border * land * (0.14 + land * 0.08);
      const valleyShade = Math.max(0, -centeredHeight) * (0.028 + land * 0.018);
      const mountainTint = landRelief * land * 0.22;
      const oceanWhiteness = 0.992;

      let outR = mix(porcelain.r, tempColor.r, tempMix) - carvedShade * 0.7 - valleyShade;
      let outG = mix(porcelain.g, tempColor.g, tempMix) - carvedShade * 0.58 - valleyShade;
      let outB = mix(porcelain.b, tempColor.b, tempMix) - carvedShade * 0.45 - valleyShade;
      outR += mountainTint * 0.08;
      outG += mountainTint * 0.1;
      outB += mountainTint * 0.18;
      outR = mix(oceanWhiteness, outR, land);
      outG = mix(oceanWhiteness, outG, land);
      outB = mix(oceanWhiteness, outB, land);

      outR = clamp01(outR);
      outG = clamp01(outG);
      outB = clamp01(outB);

      const d = Math.round(displacement * 255);
      outDisplacement[i] = d;
      outDisplacement[i + 1] = d;
      outDisplacement[i + 2] = d;
      outDisplacement[i + 3] = 255;

      const bp = Math.round(bump * 255);
      outBump[i] = bp;
      outBump[i + 1] = bp;
      outBump[i + 2] = bp;
      outBump[i + 3] = 255;

      outAlbedo[i] = Math.round(outR * 255);
      outAlbedo[i + 1] = Math.round(outG * 255);
      outAlbedo[i + 2] = Math.round(outB * 255);
      outAlbedo[i + 3] = 255;
    }
  }

  blendTextureSeam(outAlbedo, width, height, 4);
  blendTextureSeam(outDisplacement, width, height, 4);
  blendTextureSeam(outBump, width, height, 4);

  albedoCtx.putImageData(albedoImage, 0, 0);
  displacementCtx.putImageData(displacementImage, 0, 0);
  bumpCtx.putImageData(bumpImage, 0, 0);

  return { albedoCanvas, displacementCanvas, bumpCanvas };
}

function blendTextureSeam(buffer, width, height, channels) {
  const seamBlendColumns = Math.min(4, Math.max(1, Math.floor(width / 1024)));
  for (let y = 0; y < height; y += 1) {
    for (let c = 0; c < seamBlendColumns; c += 1) {
      const leftIndex = (y * width + c) * channels;
      const rightIndex = (y * width + (width - 1 - c)) * channels;
      for (let ch = 0; ch < channels; ch += 1) {
        const avg = Math.round((buffer[leftIndex + ch] + buffer[rightIndex + ch]) * 0.5);
        buffer[leftIndex + ch] = avg;
        buffer[rightIndex + ch] = avg;
      }
    }
  }
}

function sampleTemperatureRamp(value) {
  const cold = { r: 0.2, g: 0.49, b: 1.0 };
  const neutral = { r: 0.95, g: 0.96, b: 0.97 };
  const warm = { r: 0.97, g: 0.72, b: 0.39 };

  if (value <= 0.5) {
    // Hold onto the cold endpoint longer so blues stay richer.
    const t = Math.pow(value / 0.5, 1.36);
    return {
      r: mix(cold.r, neutral.r, t),
      g: mix(cold.g, neutral.g, t),
      b: mix(cold.b, neutral.b, t)
    };
  }

  const t = (value - 0.5) / 0.5;
  return {
    r: mix(neutral.r, warm.r, t),
    g: mix(neutral.g, warm.g, t),
    b: mix(neutral.b, warm.b, t)
  };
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

function strokeWrappedLine(ctx, lineCoords, width, height) {
  const offsets = [-width, 0, width];
  for (let o = 0; o < offsets.length; o += 1) {
    ctx.beginPath();
    traceWrappedLine(ctx, lineCoords, width, height, offsets[o], false);
    ctx.stroke();
  }
}

function traceWrappedLine(ctx, lineCoords, width, height, offsetX = 0, closePath = false) {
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

function unwrapCoordinates(coords) {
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

function normalizeLon(lon) {
  let normalized = lon;
  while (normalized > 180) {
    normalized -= 360;
  }
  while (normalized < -180) {
    normalized += 360;
  }
  return normalized;
}

function forEachPolygon(geojson, visit, featureFilter = null) {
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

function forEachLineString(geojson, visit, featureFilter = null) {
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

    if (geometry.type === "LineString") {
      if (Array.isArray(geometry.coordinates)) {
        visit(geometry.coordinates, feature);
      }
    } else if (geometry.type === "MultiLineString") {
      const lines = Array.isArray(geometry.coordinates) ? geometry.coordinates : [];
      for (let l = 0; l < lines.length; l += 1) {
        if (Array.isArray(lines[l])) {
          visit(lines[l], feature);
        }
      }
    }
  }
}

function passesScaleRank(rawScaleRank, maxRank) {
  const rank = Number(rawScaleRank);
  if (!Number.isFinite(rank)) {
    return true;
  }
  return rank <= maxRank;
}

function createTerrainNormals({ sampler, width, height, landMaskData, landMaskWidth, landMaskHeight, strength, anisotropy }) {
  // The source is a single 8-bit height, at the final normal map size. Keep
  // the original byte rounding without two full-size RGBA canvas round trips.
  const heights = new Uint8Array(width * height);
  heights.fill(128);
  if (landMaskData) {
    const columns = new Uint32Array(width);
    for (let x = 0; x < width; x++) {
      columns[x] = Math.round(wrapU(x / (width - 1)) * (landMaskWidth - 1));
    }
    for (let y = 0; y < height; y++) {
      const v = y / (height - 1);
      const row = Math.round(v * (landMaskHeight - 1)) * landMaskWidth;
      for (let x = 0; x < width; x++) {
        if (landMaskData[row + columns[x]] < 128) continue;
        heights[y * width + x] = clamp(Math.round(sampler.sample(x / (width - 1), v) * 255), 0, 255);
      }
    }
  }

  const outCanvas = document.createElement("canvas");
  outCanvas.width = width;
  outCanvas.height = height;
  const outContext = outCanvas.getContext("2d");
  if (!outContext) {
    return null;
  }

  const outImage = outContext.createImageData(width, height);
  const outData = outImage.data;

  for (let y = 0; y < height; y++) {
    const above = y === 0 ? 0 : width;
    const below = y === height - 1 ? 0 : width;
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      const left = heights[x ? at - 1 : at] / 255;
      const right = heights[x < width - 1 ? at + 1 : at] / 255;
      const up = heights[at - above] / 255;
      const down = heights[at + below] / 255;

      const i = at * 4;
      if (left === right && up === down) {
        outData[i] = outData[i + 1] = 128;
        outData[i + 2] = outData[i + 3] = 255;
        continue;
      }
      const dx = (left - right) * strength;
      const dy = (up - down) * strength;
      const dz = 1;
      const len = Math.hypot(dx, dy, dz) || 1;

      outData[i] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      outData[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      outData[i + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      outData[i + 3] = 255;
    }
  }

  outContext.putImageData(outImage, 0, 0);

  const normalTexture = new THREE.CanvasTexture(outCanvas);
  normalTexture.colorSpace = THREE.NoColorSpace;
  normalTexture.wrapS = THREE.RepeatWrapping;
  normalTexture.wrapT = THREE.ClampToEdgeWrapping;
  normalTexture.anisotropy = anisotropy;
  normalTexture.minFilter = THREE.LinearMipmapLinearFilter;
  normalTexture.magFilter = THREE.LinearFilter;
  normalTexture.needsUpdate = true;
  return normalTexture;
}

function createStudioEnvironment(renderer) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#f9fbff");
  gradient.addColorStop(0.42, "#d0d7e2");
  gradient.addColorStop(0.76, "#8c97aa");
  gradient.addColorStop(1, "#626b7d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const addSoftbox = (cx, cy, rx, ry, color, alpha) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`);
    g.addColorStop(0.32, `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha * 0.55})`);
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / Math.max(1, ry), 1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  addSoftbox(canvas.width * 0.22, canvas.height * 0.24, 450, 180, [255, 255, 255], 0.3);
  addSoftbox(canvas.width * 0.78, canvas.height * 0.2, 500, 210, [245, 248, 255], 0.26);
  addSoftbox(canvas.width * 0.48, canvas.height * 0.74, 620, 240, [210, 220, 238], 0.17);

  ctx.globalAlpha = 0.16;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, canvas.height * 0.22, canvas.width, 26);
  ctx.fillRect(0, canvas.height * 0.64, canvas.width, 34);

  const vignette = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.5,
    canvas.height * 0.12,
    canvas.width * 0.5,
    canvas.height * 0.5,
    canvas.height * 0.72
  );
  vignette.addColorStop(0, "rgba(255,255,255,0)");
  vignette.addColorStop(1, "rgba(12,18,30,0.16)");
  ctx.globalAlpha = 1;
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const source = new THREE.CanvasTexture(canvas);
  source.colorSpace = THREE.SRGBColorSpace;
  source.mapping = THREE.EquirectangularReflectionMapping;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(source).texture;

  source.dispose();
  pmrem.dispose();
  return envMap;
}

function createStudioEnvironmentSafe(renderer) {
  try {
    return createStudioEnvironment(renderer);
  } catch (error) {
    console.warn("Environment map fallback engaged:", error);
    return null;
  }
}

function createRendererWithFallback(browser) {
  const isSafari = Boolean(browser && browser.isSafari);
  const defaultRendererCtor = THREE.WebGLRenderer;
  const webgl1RendererCtor =
    typeof THREE.WebGL1Renderer === "function" ? THREE.WebGL1Renderer : THREE.WebGLRenderer;
  const attempts = isSafari
    ? [
        {
          label: "safari-webgl-safe",
          rendererCtor: defaultRendererCtor,
          antialias: false,
          precision: "mediump",
          powerPreference: "default"
        },
        {
          label: "safari-webgl-explicit",
          rendererCtor: defaultRendererCtor,
          antialias: false,
          precision: "mediump",
          powerPreference: "default",
          explicitContext: true,
          contextTypes: ["webgl2", "webgl", "experimental-webgl"]
        },
        {
          label: "safari-webgl1-fallback",
          rendererCtor: webgl1RendererCtor,
          antialias: false,
          precision: "mediump",
          powerPreference: "default",
          explicitContext: true,
          contextTypes: ["webgl", "experimental-webgl"]
        }
      ]
    : [
        {
          label: "default-webgl-quality",
          rendererCtor: defaultRendererCtor,
          antialias: true,
          precision: "highp",
          powerPreference: "high-performance"
        },
        {
          label: "default-webgl-balanced",
          rendererCtor: defaultRendererCtor,
          antialias: false,
          precision: "highp",
          powerPreference: "high-performance"
        },
        {
          label: "default-webgl-explicit",
          rendererCtor: defaultRendererCtor,
          antialias: false,
          precision: "mediump",
          powerPreference: "default",
          explicitContext: true,
          contextTypes: ["webgl2", "webgl", "experimental-webgl"]
        },
        {
          label: "default-webgl1-fallback",
          rendererCtor: webgl1RendererCtor,
          antialias: false,
          precision: "mediump",
          powerPreference: "default",
          explicitContext: true,
          contextTypes: ["webgl", "experimental-webgl"]
        }
      ];

  const errors = [];
  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    try {
      const renderer = instantiateRendererAttempt(attempt);
      renderer.domElement.dataset.rendererProfile = attempt.label;
      return renderer;
    } catch (error) {
      const reason = formatErrorMessage(error);
      errors.push(`${attempt.label}: ${reason}`);
      console.warn(`Renderer attempt failed (${attempt.label})`, error);
    }
  }

  if (errors.length) {
    console.error("Renderer initialization errors:", errors.join(" | "));
  }
  return withoutGlobe();
}

// Where the browser has no graphics to give, everything but the globe still works: lists, pages, photos and texts.
function withoutGlobe() {
  const nothing = () => {};
  return {
    absent: true, domElement: document.createElement("canvas"), capabilities: { maxTextureSize: 8192, getMaxAnisotropy: () => 1 }, info: { programs: [] },
    setClearColor: nothing, setPixelRatio: nothing, setSize: nothing, render: nothing, dispose: nothing, getContext: () => ({ isContextLost: () => false }),
  };
}

function instantiateRendererAttempt(attempt) {
  const canvas = document.createElement("canvas");
  const options = {
    canvas,
    alpha: true,
    depth: true,
    stencil: false,
    antialias: Boolean(attempt.antialias),
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    failIfMajorPerformanceCaveat: false,
    powerPreference: attempt.powerPreference || "default",
    precision: attempt.precision || "highp"
  };
  let context = null;
  if (attempt.explicitContext) {
    context = createWebGLContext(
      canvas,
      attempt.contextTypes || ["webgl2", "webgl", "experimental-webgl"],
      {
        alpha: true,
        depth: true,
        stencil: false,
        antialias: Boolean(attempt.antialias),
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
        failIfMajorPerformanceCaveat: false,
        powerPreference: attempt.powerPreference || "default"
      }
    );
    if (!context) {
      throw new Error("No supported WebGL context available");
    }
    options.context = context;
  }

  try {
    const RendererCtor = attempt.rendererCtor || THREE.WebGLRenderer;
    const renderer = new RendererCtor(options);
    return renderer;
  } catch (error) {
    releaseWebGLContext(context);
    throw error;
  }
}

function createWebGLContext(canvas, contextTypes, contextAttributes) {
  for (let i = 0; i < contextTypes.length; i += 1) {
    const contextType = contextTypes[i];
    try {
      const context = canvas.getContext(contextType, contextAttributes);
      if (context) {
        return context;
      }
    } catch (error) {
      console.warn(`WebGL context request failed (${contextType})`, error);
    }
  }
  return null;
}

function releaseWebGLContext(context) {
  if (!context || typeof context.getExtension !== "function") {
    return;
  }
  try {
    const extension = context.getExtension("WEBGL_lose_context");
    if (extension && typeof extension.loseContext === "function") {
      extension.loseContext();
    }
  } catch (error) {
    console.warn("Unable to release failed WebGL context", error);
  }
}

function formatErrorMessage(error) {
  if (!error) {
    return "unknown error";
  }
  if (typeof error === "string") {
    return error;
  }
  if (error.message) {
    return error.message;
  }
  return String(error);
}

function resolveLightingPresetFromQuery() {
  if (typeof window === "undefined") {
    return DEFAULT_LIGHTING_PRESET;
  }
  const params = new URLSearchParams(window.location.search);
  const requested = (params.get("lighting") || params.get("preset") || "").trim().toLowerCase();
  return requested || DEFAULT_LIGHTING_PRESET;
}

function resolveToneMappingFromQuery() {
  if (typeof window === "undefined") {
    return THREE.ACESFilmicToneMapping;
  }
  const params = new URLSearchParams(window.location.search);
  const requested = (params.get("tonemap") || "").trim().toLowerCase();
  const map = {
    aces: THREE.ACESFilmicToneMapping,
    agx: THREE.AgXToneMapping,
    cineon: THREE.CineonToneMapping,
    reinhard: THREE.ReinhardToneMapping,
    linear: THREE.LinearToneMapping,
    none: THREE.NoToneMapping
  };
  return map[requested] ?? THREE.ACESFilmicToneMapping;
}

function resolveSupportedTextureWidth(requestedWidth, maxTextureSize) {
  const cap = Math.max(1024, Number(maxTextureSize) || 8192);
  const requested = Math.max(1024, Number(requestedWidth) || 4096);
  const limit = Math.min(cap, requested);
  const ladder = [16384, 12288, 8192, 6144, 4096, 3072, 2048, 1024];
  for (let i = 0; i < ladder.length; i += 1) {
    if (ladder[i] <= limit) {
      return ladder[i];
    }
  }
  return 1024;
}

function resolveMeshSegments(textureWidth, mobileMode = false) {
  // Budget phone: ultra-light geometry
  if (mobileMode === "budget") {
    return { width: 480, height: 280, shellWidth: 96, shellHeight: 64 };
  }
  // Good phone: decent quality, still much lighter than desktop
  if (mobileMode === "good") {
    return { width: 768, height: 448, shellWidth: 128, shellHeight: 80 };
  }
  if (textureWidth >= 16384) {
    return { width: 2688, height: 1344, shellWidth: 214, shellHeight: 148 };
  }
  if (textureWidth >= 8192) {
    return { width: 2048, height: 1180, shellWidth: 188, shellHeight: 132 };
  }
  if (textureWidth >= 4096) {
    return { width: 1536, height: 896, shellWidth: 164, shellHeight: 116 };
  }
  if (textureWidth >= 3072) {
    return { width: 1180, height: 720, shellWidth: 148, shellHeight: 104 };
  }
  return { width: 960, height: 620, shellWidth: 132, shellHeight: 94 };
}

function getImageIntrinsicSize(image) {
  if (!image) {
    return { width: 0, height: 0 };
  }
  const width = Number(image.naturalWidth || image.videoWidth || image.width || 0);
  const height = Number(image.naturalHeight || image.videoHeight || image.height || 0);
  return {
    width: Number.isFinite(width) ? width : 0,
    height: Number.isFinite(height) ? height : 0
  };
}

function applySurfaceSettings(globeMaterial, shellMaterial, materialSettings) {
  if (globeMaterial) {
    globeMaterial.roughness = clamp(materialSettings.roughness, 0.3, 1);
    globeMaterial.clearcoat = clamp(materialSettings.clearcoat, 0, 0.45);
    globeMaterial.clearcoatRoughness = clamp(materialSettings.clearcoatRoughness, 0.2, 1);
    globeMaterial.envMapIntensity = clamp(materialSettings.envMapIntensity, 0, 1.2);
    if ("ior" in globeMaterial) {
      globeMaterial.ior = clamp(materialSettings.ior, 1, 2.333);
    }
    if ("reflectivity" in globeMaterial) {
      globeMaterial.reflectivity = clamp(materialSettings.reflectivity, 0, 1);
    }
    if ("specularIntensity" in globeMaterial) {
      globeMaterial.specularIntensity = clamp(materialSettings.specularIntensity, 0, 2);
    }
    if ("sheen" in globeMaterial) {
      globeMaterial.sheen = clamp(materialSettings.sheen, 0, 1);
    }
    if ("sheenRoughness" in globeMaterial) {
      globeMaterial.sheenRoughness = clamp(materialSettings.sheenRoughness, 0, 1);
    }
    if ("sheenColor" in globeMaterial) {
      globeMaterial.sheenColor = new THREE.Color(materialSettings.sheenColor);
    }
    if (globeMaterial.normalScale) {
      const ns = BASE_RELIEF.normalScale * clamp(Number(materialSettings.normalStrength) || 1, 0.35, 2.5);
      globeMaterial.normalScale.set(ns, ns);
    }
    const terrainExaggeration = clamp(
      Number(materialSettings.terrainExaggeration) || 1,
      TERRAIN_EXAGGERATION_MIN,
      TERRAIN_EXAGGERATION_MAX
    );
    const normalStrength = clamp(Number(materialSettings.normalStrength) || 1, 0.35, 2.5);
    const reliefUpdater = globeMaterial.userData?.updateRelief;
    const reliefState = globeMaterial.userData?.reliefState || {};
    const reliefChanged =
      !Number.isFinite(reliefState.terrainExaggeration) ||
      !Number.isFinite(reliefState.normalStrength) ||
      Math.abs(reliefState.terrainExaggeration - terrainExaggeration) > 1e-4 ||
      Math.abs(reliefState.normalStrength - normalStrength) > 1e-4;
    if (typeof reliefUpdater === "function" && reliefChanged) {
      reliefUpdater(terrainExaggeration, normalStrength);
      globeMaterial.userData.reliefState = {
        terrainExaggeration,
        normalStrength
      };
    }
    globeMaterial.needsUpdate = true;
  }

  if (shellMaterial) {
    shellMaterial.opacity = clamp(materialSettings.shellIntensity, 0, 0.2);
    shellMaterial.needsUpdate = true;
  }
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function formatNumber2(value) {
  return Number(value).toFixed(2);
}

function formatDegrees(value) {
  return `${Math.round(Number(value))}deg`;
}

function formatKelvin(value) {
  return `${Math.round(Number(value))}K`;
}

function formatPresetName(presetName) {
  return String(presetName)
    .split("-")
    .map((part) => (part.length ? part[0].toUpperCase() + part.slice(1) : part))
    .join(" ");
}

function setColorFromKelvin(color, kelvin) {
  const temp = clamp(Number(kelvin) || 6500, 1000, 40000) / 100;
  let red;
  let green;
  let blue;

  if (temp <= 66) {
    red = 255;
    green = 99.4708025861 * Math.log(Math.max(1, temp)) - 161.1195681661;
    if (temp <= 19) {
      blue = 0;
    } else {
      blue = 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
    }
  } else {
    red = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    green = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    blue = 255;
  }

  color.setRGB(
    clamp(red / 255, 0, 1),
    clamp(green / 255, 0, 1),
    clamp(blue / 255, 0, 1)
  );
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value) {
  return clamp(value, 0, 1);
}
