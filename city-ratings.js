// Live Google ratings for the places around a spot, used ONLY to weight our own list (never shown as Google's own
// content beside the globe). Asked for when a list opens and kept for the visit only — Google's terms bar caching
// ratings, so nothing here is stored. Capped on the lookup side; when the day's share is used up the list simply
// ranks without Google. Drafted behind ?rated=1 until it is turned on for everyone.
// On for everyone; ?rated=0 turns it off (for a before/after look or if a day's share runs out and we want to check).
import { ownerTag } from "./owner.js?v=2028.51";
export let ratedOn = typeof location === "undefined" || new URLSearchParams(location.search).get("rated") !== "0";
export const _setRatedOn = (v) => { ratedOn = v; }; // tests only

// Google place types we can pass straight through as a filter; anything else, we ask for the centre's prominent
// places with no filter and match by name. (Keeps us from sending Google a type it doesn't know and getting nothing.)
const GOOGLE_TYPE = new Set(["restaurant", "cafe", "bar", "bakery", "museum", "art_gallery", "park", "national_park",
  "tourist_attraction", "zoo", "aquarium", "night_club", "book_store", "shopping_mall", "stadium", "church",
  "hindu_temple", "mosque", "synagogue", "library", "movie_theater", "amusement_park", "spa"]);

const fold = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// The proper name identifies a place; connective and category words don't. Left in, "Musée du Louvre" and "Musée du
// Luxembourg" would match on "musee du", while "Musée du Louvre" and "Louvre Museum" would miss on musee vs museum.
const STOP = new Set([
  "the", "of", "at", "in", "and", "a", "an", "la", "le", "les", "el", "los", "las", "de", "del", "du", "des", "di", "da", "do", "dos", "das", "der", "den", "het", "il", "lo", "au", "aux", "et", "y", "van", "von", "l", "d",
  "museum", "musee", "museo", "museu", "gallery", "galerie", "maison", "house", "palais", "palace", "chateau", "castle", "church", "eglise", "iglesia", "chiesa", "temple", "cathedral", "cathedrale", "basilica", "basilique", "park", "parc", "parque", "jardin", "garden", "giardini", "hotel", "restaurant", "cafe", "bar", "theatre", "theater", "teatro", "opera", "tower", "tour", "torre", "monument", "memorial", "centre", "center", "centro"]);
const words = (s) => { const all = fold(s).split(" ").filter((w) => w.length > 1), kept = all.filter((w) => !STOP.has(w)); return new Set(kept.length ? kept : all); };
/** The same place: names share most of their words and stand within 400 m. */
function same(mine, g) {
  const a = words(mine.name), b = words(g.name);
  if (!a.size || !b.size) return false;
  let both = 0; for (const w of a) if (b.has(w)) both++;
  if (both / Math.min(a.size, b.size) < 0.6) return false;
  const mlat = Number(mine.lat), mlng = Number(mine.lng), glat = Number(g.lat), glng = Number(g.lng); // coords can arrive as strings
  if (![mlat, mlng, glat, glng].every(Number.isFinite)) return false;
  const y = (mlat - glat) * 111, x = (mlng - glng) * 111 * Math.cos((mlat * Math.PI) / 180);
  return Math.hypot(x, y) < 0.4;
}

const kept = new Map(); // "lat,lng,type" → Promise<[{name,lat,lng,rating,count}]>, for this visit only
export function ratingsNear(here, type) {
  const t = type && GOOGLE_TYPE.has(type) ? type : "";
  const key = `${here.lat.toFixed(3)},${here.lng.toFixed(3)},${t}`;
  if (!kept.has(key)) {
    const q = new URLSearchParams({ lat: here.lat, lng: here.lng, ...(t ? { type: t } : {}) });
    kept.set(key, fetch(`https://lookups.futuro.studio/api/rated?${q}${ownerTag()}`, { cache: "no-store", signal: AbortSignal.timeout(12000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d && d.ok ? d.places : []))
      .catch(() => { kept.delete(key); return []; }));
  }
  return kept.get(key);
}

/** Put a Google rating on the places we already have, by name and place, so the ranking can fold it in. Returns how many matched. */
export async function weighByGoogle(places, here, type) {
  const lat = Number(here?.lat), lng = Number(here?.lng); // the resolved place can carry its coords as strings
  if (!ratedOn || !places?.length || !Number.isFinite(lat) || !Number.isFinite(lng)) return 0;
  const rated = await ratingsNear({ lat, lng }, type);
  if (!rated.length) return 0;
  let n = 0;
  for (const p of places) {
    if (p.rating != null || p.google?.rating != null) continue; // leave one it already has
    const hit = rated.find((g) => same(p, g));
    if (hit) { p.rating = hit.rating; p.userRatingCount = hit.count; p.google = { rating: hit.rating, userRatingCount: hit.count }; n++; }
  }
  return n;
}
