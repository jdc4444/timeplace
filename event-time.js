// Compare programme times as venue-local civil minutes, including across midnight.
// A search shares one instant. A date picked on the calendar has no live cutoff.
import { dayIndex, isoDay } from "./calendar.js?v=2028.51";

const clocks = new Map();
export function localMinute(zone, now) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone || undefined, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }));
  return clocks.get(zone).format(now).replace(" ", "T");
}

export function eventSlot(e, { day, now, period, offset } = {}) {
  const shows = e.highlights?.shows || [];
  const main = shows.find(s => s.main);
  if (!Number.isInteger(day)) return { matches: true, show: main, hours: !main };
  const clock = now && localMinute(e.zone, now);
  if (clock && offset != null) day = dayIndex(clock) + offset;
  const start = dayIndex(e.start), end = dayIndex(e.end || e.start);
  const evening = period === "tonight";
  const instant = period === "now";
  const from = isoDay(day) + (evening ? "T17:00" : "T00:00");
  const lower = clock && clock > from ? clock : from;
  const upper = isoDay(day + 1) + (evening ? "T05:00" : "T00:01");
  const overlaps = ({ at, until, latestStart }) => lower < upper && at < upper
    && (until ? until > lower : (latestStart || at) >= lower)
    && (!instant || (!latestStart && at <= clock));
  const candidates = shows.filter(overlaps);
  // Keep the advertised highlight on its date. With a live clock prefer a
  // performance in progress, then the next one. Never infer an end time.
  const active = clock && candidates.filter(s => !s.latestStart && s.at <= clock);
  const pool = active?.length ? active : candidates;
  let show = ((!clock || active?.length) && pool.includes(main) && main)
    || pool.reduce((first, s) => !first || s.at < first.at ? s : first, null);

  const inSpan = start <= day && day <= end;
  let hours = false;
  if (e.time && (e.endTime || !shows.length)) {
    const overnight = e.endTime && e.endTime < e.time;
    const hourMatch = d => overlaps({ at: isoDay(d) + "T" + e.time,
      until: e.endTime && isoDay(d + (overnight ? 1 : 0)) + "T" + e.endTime });
    // A two-date overnight listing is a single interval. A start without
    // closing hours is not evidence the same performance repeats every day.
    const last = !e.endTime || overnight ? start : end;
    hours = [day - 1, day, day + 1].some(d => start <= d && d <= last && hourMatch(d));
  }
  // Only today's final unbounded start survives. Never fall back through a
  // later finished interval or a point event to an earlier open-ended item.
  let started = false;
  if (clock && !instant && !show && !hours && clock >= from && clock < upper) {
    const today = clock.slice(0, 10);
    const final = shows.reduce((last, s) => s.at.slice(0, 10) === today
      && (!last || s.at >= last.at) ? s : last, null);
    if (final && !final.moment && !final.until && final.at >= from
        && (final.latestStart || final.at) < clock) {
      show = final;
      started = true;
    } else if (!shows.length && e.time && !e.endTime && e.start === today) {
      const at = e.start + "T" + e.time;
      started = hours = at >= from && at < clock;
    }
  }
  const timed = !!show || hours;
  const specific = instant || evening;
  const dateOnly = inSpan && !specific && (!clock || day < end || (!shows.length && !e.time));
  const upcomingMain = clock && main && main !== show && main.at > clock && candidates.includes(main) ? main : null;
  return { day, show, upcomingMain, hours, started, matches: timed || dateOnly };
}
