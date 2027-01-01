// The trips someone is planning. Kept in this browser and sent nowhere.
const KEEP = "small-world.trips";
const fresh = () => ({ stops: [], start: null, origin: null, back: true });
const number = Number.isFinite;
const ranges = {total:1e10, daily:1e8, transport:1e10, minimum:90,buffer:720};
export function limits(input) {
  return Object.fromEntries(Object.entries(ranges).flatMap(([key,max])=>{
    const n = input?.[key];
    return number(n) && n >= 0 && n <= max && (!["minimum","buffer"].includes(key) || Number.isInteger(n)) ? [[key,n]] : [];
  }));
}
const place = (p) => (p && typeof p.name === "string" && number(p.lat) && number(p.lng) ? { name: p.name, country: p.country ?? "", lat: p.lat, lng: p.lng } : null);

export function read(text) {
  let kept = null;
  try { kept = JSON.parse(text); } catch { /* as if nothing was kept */ }
  const trips = (Array.isArray(kept?.trips) ? kept.trips : []).map((t) => ({
    ...(t?.limits && {limits:limits(t.limits)}),
    stops: (Array.isArray(t?.stops) ? t.stops : []).map((s) => place(s) && { ...place(s), nights: Math.max(0, Math.min(90, Math.round(number(s.nights) ? s.nights : 2))), ...(typeof s.event === "string" && { event: s.event }) }).filter(Boolean),
    start: /^2027-\d\d-\d\d$/.test(t?.start) ? t.start : null, origin: place(t?.origin), back: t?.back !== false,
  }));
  if (!trips.length) trips.push(fresh());
  return { trips, at: Math.max(0, Math.min(trips.length - 1, Number.isInteger(kept?.at) ? kept.at : 0)) };
}

let state;
try { state = read(localStorage.getItem(KEEP)); } catch { state = read(null); }
export function keep() { try { localStorage.setItem(KEEP, JSON.stringify(state)); } catch { /* lasts as long as the page */ } }

export const trips = () => state.trips;
export const at = () => state.at;
export const trip = () => state.trips[state.at];
export function choose(k) { state.at = k; keep(); }
export function begin() {
  const empty = state.trips.findIndex((t) => !t.stops.length);
  state.at = empty >= 0 ? empty : state.trips.push(fresh()) - 1;
  keep();
}
export function forget() {
  state.trips.splice(state.at, 1);
  if (!state.trips.length) state.trips.push(fresh());
  state.at = Math.max(0, state.at - 1);
  keep();
}

export const nameOf = (t) => { const n = t.stops.map((s) => s.name); return !n.length ? "New trip" : n.length > 3 ? `${n[0]}, ${n[1]} and ${n.length - 2} more` : n.length === 1 ? n[0] : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`; };
const close = (a, b) => a.name === b.name && Math.abs(a.lat - b.lat) < 0.3 && Math.abs(a.lng - b.lng) < 0.3;
export const isPlanned = (p) => trip().stops.some((s) => close(s, p));
// `from` and `to` are the days to be there, when that is known: the first stop sets the start of the trip.
export function add(p, { from = null, to = null, event = null } = {}) {
  const t = trip(), nights = from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 864e5) : 2;
  if (!t.stops.length && from) t.start = from;
  t.stops.push({ ...place(p), nights: Math.max(1, Math.min(90, nights)), ...(event && { event }) });
  keep();
}
