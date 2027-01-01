import { dayIndex } from "./calendar.js?v=2027.25";
import { eventSlot } from "./event-time.js?v=2027.25";
import { isShowDay, localDay } from "./event-rank.js?v=2028.30";
// A point near a building alone cannot identify a venue. Match one of the
// actual venue names AND a local point. Keep rooms and performances distinct.
const fold = (s) => String(s || "").normalize("NFKD").toLowerCase().replace(/[\p{M}\p{P}\p{Z}]/gu, "");
export function venueContext(e, day, now) {
  if (!day || e.start > day || (e.end || e.start) < day) return {};
  const index = dayIndex(day);
  return { day: index, now: now && localDay(e.zone, now) === index ? now : undefined };
}

export function eventsAt(place, events, day, now) {
  const names = new Set([place.feature?.parent || place.name, place.feature?.parent ? "" : place.local, ...(place.feature?.parent ? [] : place.names || [])].map(fold).filter(Boolean));
  const east = Math.cos(place.lat * Math.PI / 180);
  const order = e => {
    const context = venueContext(e, day, now);
    const slot = eventSlot(e, { ...context, day: dayIndex(day) });
    if (isShowDay(e, dayIndex(day), slot)) return -1;
    return (e.end || e.start) < day ? 2 : e.start > day ? 1 : slot.matches ? 0 : 2;
  };
  return events.filter(e => ["building", "entrance", "site", "room"].includes(e.coordPrecision)
    && (!place.feature?.room || (place.feature.parent && fold(e.room)===fold(place.feature.room)))
    && (names.has(fold(e.building)) || (!place.feature?.room || !e.building) && names.has(fold(e.venue)))
    && Math.hypot(place.lat - e.lat, (place.lng - e.lng) * east) * 111195 < 500)
    .sort((a, b) => order(a) - order(b) || (order(a) === 2 ? -1 : 1) * a.start.localeCompare(b.start)
      || (a.time || "").localeCompare(b.time || ""));
}
