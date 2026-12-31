import { dayIndex } from "./calendar.js?v=2027.13";
import { isShowDay } from "./event-rank.js?v=2027.13";
// A point near a building alone cannot identify a venue. Match one of the
// actual venue names AND a local point. Keep rooms and performances distinct.
const fold = (s) => String(s || "").normalize("NFKD").toLowerCase().replace(/[\p{M}\p{P}\p{Z}]/gu, "");
export function eventsAt(place, events, day) {
  const names = new Set([place.name, place.local, ...(place.names || [])].map(fold).filter(Boolean));
  const east = Math.cos(place.lat * Math.PI / 180);
  const order = e => isShowDay(e, dayIndex(day)) ? -1 : (e.end || e.start) < day ? 2 : e.start > day ? 1 : 0;
  return events.filter(e => ["building", "entrance", "site"].includes(e.coordPrecision)
    && (names.has(fold(e.building)) || names.has(fold(e.venue)))
    && Math.hypot(place.lat - e.lat, (place.lng - e.lng) * east) * 111195 < 500)
    .sort((a, b) => order(a) - order(b) || (order(a) === 2 ? -1 : 1) * a.start.localeCompare(b.start)
      || (a.time || "").localeCompare(b.time || ""));
}
