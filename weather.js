// Honest weather provenance across three horizons:
//   1. forecast: live 16-day ECMWF IFS 0.25° (or NOAA GFS), matched by exact ISO date, auto-expiring at 48h
//   2. seasonal: ECMWF SEAS5 ~7-month ensemble outlook
//   3. normals:  20-year ERA5 daily climatology (2006–2026) with tau=90 anomaly decay
import { isoDay } from "./calendar.js?v=2027.25";
import { fetchFromLookups, publicForecast } from "./lookups.js?v=2027.70";
import { NUM_LNG, NUM_POINTS } from "./thermal-render.js?v=2027.25";

const MAX_AGE = 48 * 3600000;
const ALLOWED_FORECAST_MODELS = new Set(["ECMWF IFS 0.25°", "ECMWF IFS", "NOAA GFS", "Open-Meteo IFS"]);

export function seasonalIndex(labels) {
  const byIso = new Map(labels.map((d, i) => [d.slice(0, 10), i]));
  const byMmdd = new Map(labels.map((d, i) => [d.slice(5, 10), i]));
  if (byMmdd.size < 365) throw new Error("Incomplete seasonal reference");
  return (day) => {
    const iso = isoDay(day);
    return byIso.get(iso) ?? byMmdd.get(iso.slice(5)) ?? byMmdd.get("02-28");
  };
}

export function decodeForecast(buffer, now = Date.now()) {
  const size = new DataView(buffer).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  const raw = new Int16Array(buffer, size + 4);
  const age = now - Date.parse(meta.run);
  if (!(age >= -3600000 && age <= MAX_AGE)) throw new Error(`Forecast from ${meta.run} is out of date`);
  if (
    !ALLOWED_FORECAST_MODELS.has(meta.model) ||
    meta.units !== "0.1 C" ||
    raw.length !== NUM_POINTS * meta.dates.length
  ) {
    throw new Error("Invalid forecast file");
  }
  // Validate and convert in one pass, without allocating an intermediate
  // array of boxed temperatures on the first frame.
  const temps = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i];
    if (t < -1100 || t > 700) throw new Error("Invalid forecast file");
    temps[i] = t / 10;
  }
  return { ...meta, temps };
}

async function readForecast(url, wait, viaLookups = false) {
  const res = viaLookups
    ? await fetchFromLookups(url, { timeoutMs: wait, cache: "no-cache" })
    : await fetch(url, { cache: "no-cache", signal: AbortSignal.timeout(wait) });
  if (!res.ok) throw new Error(`Forecast unavailable (${res.status})`);
  return decodeForecast(await res.arrayBuffer());
}

// Our own server makes a fresh one twice a day, and a scheduled GitHub Action refreshes ./data/forecast.bin
// twice a day too so the 16-day thermal globe stays current even when the PC sleeps.
let coming = null;
export function loadForecast() {
  // Avoid the private-network permission delay on the public site. A slow,
  // invalid or stale public response still gets both existing fallbacks.
  const primary = () => readForecast("/api/weather/forecast.bin", publicForecast ? 2700 : 4500, true);
  return (coming ??= (publicForecast ? readForecast(publicForecast, 1600).catch(primary) : primary())
    .catch(() => readForecast("./data/forecast.bin", 10000, false))
    .catch((error) => { console.warn("Showing seasonal/ERA5 temperatures only:", error.message); return null; }));
}

export function forecastIndex(forecast, day, now = Date.now()) {
  if (!forecast || now - Date.parse(forecast.run) > MAX_AGE) return -1;
  return forecast.dates.indexOf(isoDay(day));
}

export function weatherVintage(day, manifest, forecast, now = Date.now()) {
  const iso = isoDay(day);
  if (forecast && forecastIndex(forecast, day, now) >= 0) {
    return { tier: "forecast", label: `16-day forecast (${forecast.model})`, run: forecast.run };
  }
  if (manifest?.horizons) {
    const { ifsStart, ifsEnd, seas5Start, seas5End } = manifest.horizons;
    if (ifsEnd && (!ifsStart || iso>=ifsStart) && iso <= ifsEnd && manifest.generatedAt && now - Date.parse(manifest.generatedAt) <= MAX_AGE) {
      return { tier: "forecast", label: "16-day forecast (ECMWF IFS 0.25°)", run: manifest.generatedAt };
    }
    if (seas5End && (!seas5Start || iso>=seas5Start) && iso <= seas5End) {
      return { tier: "seasonal", label: "Seasonal outlook (ECMWF SEAS5)", run: manifest.generatedAt };
    }
  }
  return { tier: "normals", label: "20-yr climate normal (ERA5 2006–2025)", run: manifest?.generatedAt || null };
}

export const forecastTemps = (forecast, i) => forecast.temps.subarray(i * NUM_POINTS, (i + 1) * NUM_POINTS);

export function tempAt(temps, lat, lng) {
  const row = Math.max(0, Math.min(90, Math.round((90 - lat) / 2)));
  const col = Math.max(0, Math.min(NUM_LNG - 1, Math.round((lng + 180) / 2)));
  const t = temps[row * NUM_LNG + col];
  return Number.isFinite(t) ? t : null;
}

