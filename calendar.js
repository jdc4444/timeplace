// The published edition. A visitor's clock only selects a day inside it.
// Days are whole civil dates (0 = Jan 1), counted in UTC so no time zone,
// daylight-saving change or time of day can move an event.
export const YEAR = 2027;
const MS = 86400000;
const START = Date.UTC(YEAR, 0, 1);
export const DAYS = (Date.UTC(YEAR + 1, 0, 1) - START) / MS;
export const LAST = DAYS - 1;

export const inYear = (day) => Math.max(0, Math.min(LAST, day));
export const dayIndex = (iso) => (Date.parse(`${String(iso).slice(0, 10)}T00:00:00Z`) - START) / MS;
export const isoDay = (day) => new Date(START + day * MS).toISOString().slice(0, 10);

// Date objects are read by their local calendar date, never by elapsed hours.
export const civilDay = (d) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - START) / MS;
export const calDay = (d) => inYear(civilDay(d));
export const today = (now = new Date()) => calDay(now);
export const isToday = (day, now = new Date()) => civilDay(now) === day;
export const dayDate = (day) => new Date(YEAR, 0, day + 1);

// [first, last] day of an event inside the edition, or null if it has no valid
// dates, runs backwards, or falls entirely outside the year.
export function span(event) {
  const a = dayIndex(event.start);
  const b = event.end ? dayIndex(event.end) : a;
  if (!(a <= b) || b < 0 || a > LAST) return null;
  return [inYear(a), inYear(b)];
}
