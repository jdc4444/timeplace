// Canonical schema, validator & runtime firework/status rules for public/data/events-2027.json.
// Supports per-edition certainty (expected -> tentative -> confirmed) + contingent basis (lunar/bloom/ice/swell),
// spatial topologies (umbrella + cross-city venue_stage / fan_zone / associated relatedId + hairline path + district),
// climax peaks inside multi-week runs, 4-state public access disclosure, and 7-day imminent-unconfirmed guardrails.
import { eventSlot } from "./event-time.js?v=2027.25";
import { YEAR, dayIndex, isoDay, span } from "./calendar.js?v=2027.25";

export const EVENTS_URL = `./data/events-${YEAR}.json`;

// Asked for as soon as the page opens, so the events arrive while the terrain is still being built
let arriving = null;
export function fetchEvents() {
  arriving ??= fetch(EVENTS_URL, { cache: "no-cache", priority: "low" }).then((resp) => {
    if (!resp.ok) throw new Error(`Failed to load events: ${resp.status}`);
    return resp.json();
  });
  arriving.catch(() => { arriving = null; }); // the next asking tries again
  return arriving;
}

export const VALID_CATEGORIES = new Set([
  "Music", "Art", "Architecture", "Design", "Craft", "Film", "Literary",
  "Dance", "Theater", "Fashion", "Culture", "Religious", "Historical",
  "Folk", "Carnival", "Heritage", "National", "Holiday", "Education",
  "Sports", "Adventure", "Science", "Technology", "Food", "Nature", "Wellness",
]);

export const CERTAINTY = {
  confirmed: { label: "Dates confirmed", badge: "Confirmed", rank: 2 },
  tentative: { label: "Dates tentative", badge: "Tentative", rank: 1 },
  expected: { label: "Dates not announced yet, estimated from past years", badge: "Expected", rank: 0 },
};

export const COORD_PRECISION = {
  entrance: { label: "Entrance gate coordinates", zoom: 18.5 },
  building: { label: "Surveyed building coordinates", zoom: 18.0 },
  site: { label: "Venue / site coordinates", zoom: 16.8 },
  district: { label: "Historic district / multi-venue quarters", zoom: 15.6 },
  city: { label: "City-level coordinates", zoom: 14.2 },
};

export const VALID_KINDS = new Set(["umbrella", "session", "associated"]);
export const VALID_ROLES = new Set(["venue_stage", "key_moment", "fan_zone", "public_viewing", "collateral"]);

export const ACCESS_LABELS = {
  public: "Free admission",
  mixed: "Free & ticketed",
  ticketed: "Ticketed",
  lottery: "Ticketed · lottery / sells out early",
  accreditation: "Accreditation / invite only",
  permit: "Pilgrim permit required",
};

export const BASIS_LABELS = {
  lunar: "±1 day by crescent sighting",
  bloom: "Peak dates follow seasonal bloom",
  ice: "Subject to freeze / snow conditions",
  swell: "Wave-window holding period",
};

const STATE = { postponed: "Postponed", cancelled: "Cancelled" };

const ACCREDITATION_ONLY_RE =
  /\b(?:met\s+gala|costume\s+institute\s+benefit|bafta\s+film\s+awards|academy\s+awards|oscars\s+ceremony|grammy\s+awards|emmy\s+awards|tony\s+awards|golden\s+globe\s+awards|nobel\s+prize\s+banquet|world\s+economic\s+forum|davos\s+annual\s+meeting|munich\s+security\s+conference|african\s+union\s+(?:assembly|summit)|heads\s+of\s+state\s+summit|paris\s+fashion\s+week|milan\s+fashion\s+week|haute\s+couture\s+week|watches\s+and\s+wonders\s+trade|prowein|canton\s+fair|thaifex|anuga\b|mipim\b|mipcom\b|mwc\s+barcelona|mobile\s+world\s+congress|\bces\s+2027\b|bau\s+munich|agro\s*expo)\b/i;

const LOTTERY_OR_EARLY_SELLOUT_RE =
  /\b(?:glastonbury(?!\s+abbey)|burning\s+man|bayreuth\s+festival|bayreuther\s+festspiele|tomorrowland|coachella|tokyo\s+marathon|london\s+marathon|boston\s+marathon|new\s+york\s+city\s+marathon|berlin\s+marathon|chicago\s+marathon|chongqing\s+marathon|xiamen\s+marathon|comrades\s+marathon|western\s+states\s+100|utmb\s+mont[- ]blanc|masters\s+tournament|wimbledon\s+championships|comic[- ]con\s+international\s+san\s+diego)\b/i;

const GATED_OR_PAID_ENTRY_RE =
  /\b(?:flower\s+show|dog\s+show|stock\s+show|state\s+fair|horticultural\s+expo|green\s*[×x]\s*expo|expo\s+izmir|marathon|half\s+marathon|cycle\s+tour|gala\s+inaugural|convention\s+cent(?:er|re)|exhibition\s+cent(?:er|re))\b/i;

const OPEN_PUBLIC_RE =
  /\b(?:total\s+solar\s+eclipse|annular\s+solar\s+eclipse|lunar\s+eclipse|parade|procession|street\s+carnival|notting\s+hill\s+carnival|carnaval\s+de\s+barranquilla|carnaval\s+de\s+binche|carnaval\s+de\s+negros|mardi\s+gras|las\s+fallas|san\s+ferm[ií]n|gion\s+matsuri|awa\s+odori|nebuta|songkran|loy\s+krathong|krampus|christkindl|christmas\s+market|weihnachtsmarkt|winter\s+light|light\s+festival|f[eê]te\s+de\s+la\s+musique|nuit\s+blanche|open\s+house|doors\s+open|tag\s+der\s+architektur|journ[eé]es\s+(?:nationales\s+de\s+l['’]architecture|europ[eé]ennes\s+du\s+patrimoine)|gallery\s+weekend|art\s+weekend|fuorisalone|polar\s+bear\s+(?:swim|plunge)|new\s+year[^.;]*fireworks|countdown\s+fireworks|pride\s+parade|pilgrimage|kumbh\s+mela|magh\s+mela|timkat|meskel|urbi\s+et\s+orbi|simbang\s+gabi|posadas|noche\s+de\s+r[aá]banos|sculpture\s+by\s+the\s+sea|fourth\s+plinth|high\s+line\s+plinth|skulptur\s+projekte|serpentine\s+pavilion|fosdem\b|photoville\b|visa\s+pour\s+l['’]image)\b/i;

const FREE_INSTITUTION_RE =
  /\b(?:hammer\s+museum|museum\s+at\s+fit\b|moma\s+ps1\b|amon\s+carter\s+museum|henry\s+art\s+gallery|palacio\s+de\s+vel[aá]zquez|ilham\s+gallery|getty\s+(?:center|villa)|ulster\s+museum|smithsonian\s+(?:american\s+art|national)|hirshhorn\s+museum|national\s+portrait\s+gallery\s+washington|national\s+air\s+and\s+space\s+museum|letterform\s+archive|ginza\s+graphic\s+gallery|socrates\s+sculpture\s+park)\b/i;

const MIXED_ACCESS_PROSE_RE =
  /\b(?:free\s+(?:and|&)\s+ticketed|ticketed\s+(?:and|&)\s+free|pairs?\s+ticketed\b[^.]{0,90}\bwith\s+free\b|pairs?\s+free\b[^.]{0,90}\bwith\s+(?:marquee\s+)?ticketed\b|free\s+(?:outdoor|open[- ]air|daytime|public|citywide|harbourside|street)\b[^.]{0,90}\bticketed\b|\bticketed\b[^.]{0,90}\bfree\s+(?:admission|outdoor|open[- ]air|public|stages?|shows?|spectacles?|events?|concerts?|walks?|installations?|exhibitions?|zones?|market))\b/i;

const FREE_ACCESS_PROSE_RE =
  /\b(?:free[- ]admission|free\s+(?:public\s+|daily\s+|general\s+|spectator\s+)?(?:admission|entry|access)|without\s+admission\s+fees?|no\s+admission\s+fee|non[- ]ticketed|donation[- ]based\s+rather\s+than\s+ticketed|free\s+to\s+the\s+public|open\s+and\s+free|entree\s+libre|entr[eé]e\s+gratuite|entrada\s+gratuita|eintritt\s+frei)\b/i;

const PAID_ACCESS_PROSE_RE =
  /\b(?:ticketed|box\s+office|day\s+pass(?:es)?|festival\s+pass(?:es)?|general[- ]admission\s+(?:ticket|session|pass)|vip\s+preview[^.]{0,60}public\s+admission)\b/i;

const httpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};

function validPath(pathArr) {
  if (!Array.isArray(pathArr) || pathArr.length < 2 || pathArr.length > 200) return false;
  return pathArr.every(
    (pt) =>
      Array.isArray(pt) &&
      pt.length === 2 &&
      Number.isFinite(pt[0]) &&
      Math.abs(pt[0]) <= 180 &&
      Number.isFinite(pt[1]) &&
      Math.abs(pt[1]) <= 90
  );
}

export function problem(e) {
  if (!e?.id || !e.name) return "missing id or name";
  if (e.cat && !VALID_CATEGORIES.has(e.cat)) return `invalid category ${e.cat}`;
  if (!(e.status in CERTAINTY)) return `unknown status ${e.status}`;
  if (e.state && e.state !== "scheduled" && !(e.state in STATE)) return `unknown state ${e.state}`;
  if (e.coordPrecision && !(e.coordPrecision in COORD_PRECISION)) return `unknown coordPrecision ${e.coordPrecision}`;
  if (e.kind && !VALID_KINDS.has(e.kind)) return `unknown kind ${e.kind}`;
  if (e.role && !VALID_ROLES.has(e.role)) return `unknown role ${e.role}`;
  if (e.access && !(e.access in ACCESS_LABELS)) return `unknown access ${e.access}`;
  if (e.price != null && (typeof e.price !== "string" || !e.price.trim() || e.price.length > 80 || /[\r\n\t]/.test(e.price))) {
    return "bad price";
  }
  if (e.basis && !(e.basis in BASIS_LABELS)) return `unknown basis ${e.basis}`;
  if (!Number.isFinite(e.lat) || Math.abs(e.lat) > 90 || !Number.isFinite(e.lng) || Math.abs(e.lng) > 180) {
    return "bad coordinates";
  }
  if (!span(e)) return "no valid dates in the edition";
  if (e.peaks != null) {
    if (!Array.isArray(e.peaks) || !e.peaks.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d)))) {
      return "bad peaks array";
    }
  }
  if (e.path != null && !validPath(e.path)) return "bad path coordinates";
  if (e.districts != null && (!Array.isArray(e.districts) || !e.districts.every((d) => typeof d === "string" && d.trim()))) {
    return "bad districts array";
  }
  if (e.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)) return "bad time";
  if (e.endTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.endTime)) return "bad endTime";
  if (e.subtitle != null && (typeof e.subtitle !== "string" || !e.subtitle.trim() || e.subtitle.length > 160)) return "bad subtitle";
  if (e.sources != null && (!Array.isArray(e.sources) || !e.sources.every((u) => Boolean(httpUrl(u))))) return "bad sources array";
  if (e.status === "confirmed" && !httpUrl(e.source)) return "confirmed without a source";
  return null;
}

export function acceptEvents(rows) {
  const seen = new Set();
  const good = [], bad = [];
  for (const row of rows) {
    const why = problem(row) || (seen.has(row.id) ? "duplicate id" : null);
    if (why) {
      bad.push({ id: row?.id, why });
      continue;
    }
    seen.add(row.id);
    good.push({
      ...row,
      coordPrecision:
        row.coordPrecision ||
        (row.building ? "building" : Array.isArray(row.districts) && row.districts.length ? "district" : row.venue ? "site" : "city"),
    });
  }
  return { good, bad };
}

export const isOff = (e) => e?.state in STATE;

/**
 * True when an 'expected' (unconfirmed) estimate is within 7 days of starting (or currently inside its
 * estimated window) as of `todayIdx` (0..364 in 2027). Suppresses celebratory "Today" fireworks & warns travelers.
 */
export function isImminentUnconfirmed(e, todayIdx = null) {
  if (!e || e.status !== "expected" || !Number.isInteger(todayIdx)) return false;
  const s = span(e);
  if (!s) return false;
  return s[0] - todayIdx <= 7 && s[1] >= todayIdx - 1;
}

export function certaintyRank(e, todayIdx = null) {
  if (isOff(e)) return -1;
  if (isImminentUnconfirmed(e, todayIdx)) return -0.5;
  return CERTAINTY[e.status]?.rank ?? 0;
}

export function statusLabel(e, todayIdx = null) {
  if (e?.state in STATE) return STATE[e.state];
  if (isImminentUnconfirmed(e, todayIdx)) return "2027 dates unconfirmed — verify before travel";
  const base = CERTAINTY[e?.status]?.label || "";
  const basisNote = e?.basis && BASIS_LABELS[e.basis] ? ` · ${BASIS_LABELS[e.basis]}` : "";
  return `${base}${basisNote}`;
}

export function inferAccess(e) {
  if (e?.access && e.access in ACCESS_LABELS) return e.access;
  const titleText = `${e?.name || ""} ${Array.isArray(e?.aliases) ? e.aliases.join(" ") : ""}`;
  const titleVenue = `${titleText} ${e?.venue || ""}`;
  const prose = `${e?.desc || ""} ${e?.details || ""}`;
  const text = `${titleVenue} ${prose}`;
  if (e?.cat === "Religious" && /\b(?:hajj(?!\s+terminal)|umrah)\b/i.test(titleVenue)) {
    return "permit";
  }
  if (
    ACCREDITATION_ONLY_RE.test(titleText) ||
    /\b(?:invite[- ]only|trade[- ]only\s+visitors|trade\s+visitors\s+only|industry[- ]accredited\s+only|b2b\s+trade\s+(?:fair|show))\b/i.test(prose)
  ) {
    return "accreditation";
  }
  if (LOTTERY_OR_EARLY_SELLOUT_RE.test(titleText)) return "lottery";
  if (e?.role === "fan_zone" || e?.role === "public_viewing") return "public";
  if (MIXED_ACCESS_PROSE_RE.test(prose)) return "mixed";
  if (FREE_ACCESS_PROSE_RE.test(prose) && !PAID_ACCESS_PROSE_RE.test(prose)) return "public";
  if (FREE_INSTITUTION_RE.test(titleVenue) && !PAID_ACCESS_PROSE_RE.test(prose)) return "public";
  if (OPEN_PUBLIC_RE.test(titleVenue) || (OPEN_PUBLIC_RE.test(text) && !GATED_OR_PAID_ENTRY_RE.test(titleVenue) && !PAID_ACCESS_PROSE_RE.test(prose))) {
    return "public";
  }
  if (
    ["Carnival", "Holiday", "National", "Folk", "Nature", "Religious", "Heritage"].includes(e?.cat) &&
    !e?.room &&
    !GATED_OR_PAID_ENTRY_RE.test(titleVenue) &&
    !PAID_ACCESS_PROSE_RE.test(prose) &&
    !/\b(?:conference|congress|symposium|summit|museum|gallery|opera|concert\s+hall|theat(?:er|re)|arena|stadium)\b/i.test(titleVenue)
  ) {
    return "public";
  }
  return "ticketed";
}

export function accessLabel(e) {
  const kind = inferAccess(e);
  if (kind === "accreditation" && e?.cat === "Religious" && /\b(?:hajj|pilgrimage|umrah)\b/i.test(`${e?.name || ""} ${e?.venue || ""}`)) {
    return ACCESS_LABELS.permit;
  }
  return ACCESS_LABELS[kind] || ACCESS_LABELS.public;
}

export function accessLine(e) {
  const base = accessLabel(e);
  const price = typeof e?.price === "string" ? e.price.trim() : "";
  if (!price) return base;
  if (base.toLowerCase().includes(price.toLowerCase())) return base;
  return `${base} · ${price}`;
}

export function unclampedDurationDays(e) {
  if (e?.start) {
    const msA = Date.parse(`${e.start}T00:00:00Z`);
    const msB = Date.parse(`${e.end || e.start}T00:00:00Z`);
    if (Number.isFinite(msA) && Number.isFinite(msB) && msB >= msA) {
      return Math.max(1, Math.round((msB - msA) / 86400000) + 1);
    }
  }
  const s = span(e);
  return s ? Math.max(1, s[1] - s[0] + 1) : 1;
}

/**
 * Single source of truth for whether an active event launches celebratory 3D firework rockets on `dayIdx`
 * (while quiet porcelain ink dots and list cards remain visible for all `isRunning(e, dayIdx)` events):
 *   1. Never fire over cancelled/postponed (`isOff`) events.
 *   2. Mute unconfirmed `expected` estimates within 7 days of real-world `todayIdx`.
 *   3. Suppress duplicate same-city child session rockets (`sameCityAsParent`), while allowing cross-city host stadiums/stages.
 *   4. Suppress a multi-city `umbrella`'s ghost firework on days when active child stages are in other cities (`suppressUmbrellaToday`).
 *   5. For `45+` day exhibitions, fire rockets ONLY during opening week (`days 0..6`), explicit `peaks` (`±1d`), and closing weekend (`last 3d`).
 */
export function shouldLaunchFirework(
  e,
  dayIdx,
  { sameCityAsParent = false, suppressUmbrellaToday = false, todayIdx = null } = {}
) {
  if (!e || isOff(e)) return false;
  if (!isRunning(e, dayIdx)) return false;
  if (isImminentUnconfirmed(e, todayIdx)) return false;
  if (e.parentId && sameCityAsParent) return false;
  if (suppressUmbrellaToday) return false;

  const dur = unclampedDurationDays(e);
  if (dur >= 45 && Number.isInteger(dayIdx)) {
    const trueStart = String(e.start || "").startsWith(`${YEAR}-`) ? dayIndex(e.start) : -999;
    const trueEnd = String(e.end || e.start || "").startsWith(`${YEAR}-`) ? dayIndex(e.end || e.start) : 9999;
    const inOpeningWeek = dayIdx >= trueStart && dayIdx <= trueStart + 6;
    const inClosingWeekend = dayIdx >= trueEnd - 2 && dayIdx <= trueEnd;
    const inPeakWindow =
      Array.isArray(e.peaks) &&
      e.peaks.some((iso) => String(iso).startsWith(`${YEAR}-`) && Math.abs(dayIndex(iso) - dayIdx) <= 1);
    return inOpeningWeek || inPeakWindow || inClosingWeekend;
  }
  return true;
}

export function placeHierarchy(e) {
  return [
    ["country", e.country],
    ["city", e.city],
    ["districts", Array.isArray(e?.districts) && e.districts.length ? e.districts.join(" · ") : null],
    ["venue", e.venue],
    ["building", e.building],
    ["floor", e.floor],
    ["room", e.room],
  ].filter(([, val]) => Boolean(val));
}

export function placeLine(e) {
  const districtStr = Array.isArray(e?.districts) && e.districts.length ? e.districts.join(" · ") : null;
  const parts = [e.venue || districtStr, e.building, e.floor, e.room].filter(Boolean);
  return parts.filter((p, i) => parts.indexOf(p) === i).join(" · ");
}

const clockText = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};
export function showLine(show) {
  const day = at => new Date(at.slice(0,10) + "T12:00:00").toLocaleDateString("en-US", {month:"short", day:"numeric"});
  const time = at => at.endsWith("T00:00") ? "midnight" : clockText(at.slice(11));
  const close = show.endKind === "approximate" ? "about " : show.endKind === "planned" ? "planned " : "";
  const end = show.until ? " – " + (day(show.until) !== day(show.at) ? day(show.until) + ", " : "") + close + time(show.until) : "";
  const start = show.latestStart ? "starts between " + time(show.at) + " and " + time(show.latestStart)
    : (show.startKind === "approximate" ? "about " : "") + time(show.at);
  return show.label + " · " + day(show.at) + ", " + start + end;
}
export function timeLine(e, context) {
  if (!e) return "";
  const { show, hours, started } = eventSlot(e, context);
  if (started) {
    const at = show ? show.at.slice(11) : e.time;
    const when = show?.latestStart ? "between " + clockText(at) + " and " + clockText(show.latestStart.slice(11))
      : (show?.startKind === "approximate" ? "about " : "") + clockText(at);
    return (show ? show.label + " · " : "") + "Started " + when + " local time · end not listed";
  }
  if (show) return showLine(show) + " local time";
  if (!hours || !e.time) return "";
  const overnight = Boolean(e.endTime && e.endTime < e.time);
  const range = e.endTime
    ? clockText(e.time) + " – " + clockText(e.endTime) + (overnight ? " (+1 day)" : "")
    : clockText(e.time);
  return range + " local time";
}

export function sourceOf(e) {
  const href = httpUrl(e?.source);
  return href ? { href, host: new URL(href).hostname.replace(/^www\./, "") } : null;
}

export function sourcesOf(e) {
  const list = [e?.source, ...(Array.isArray(e?.sources) ? e.sources : [])];
  const out = [];
  const seenHref = new Set();
  const seenHost = new Set();
  for (const raw of list) {
    const href = httpUrl(raw);
    if (!href) continue;
    const normHref = href.replace(/\/$/, "");
    const host = new URL(href).hostname.replace(/^www\./, "");
    if (seenHref.has(normHref) || seenHost.has(host)) continue;
    seenHref.add(normHref);
    seenHost.add(host);
    out.push({ href, host });
  }
  return out;
}

export function weatherDay(e, day) {
  const [a, b] = span(e);
  return day >= a && day <= b ? day : a;
}

// A performance has its own civil date, even when it belongs to the previous
// evening's programme. Only the temperature grid is bounded to the edition.
export function eventScene(e, slot, fallbackDay) {
  // Live results drop finished shows. A visit to their detail page still
  // depicts that day's programme without making the show current again.
  if (!slot.show && !slot.hours && Number.isInteger(slot.day)) {
    slot = eventSlot(e, { day: slot.day });
  }
  if (slot.show) return { date: slot.show.at.slice(0, 10), time: slot.show.at.slice(11, 16), zone: e.zone };
  const day = weatherDay(e, slot.day ?? fallbackDay);
  const overnight = e.endTime && e.endTime < e.time;
  return { date: overnight && slot.hours ? e.start : isoDay(day), time: slot.hours ? e.time : undefined, zone: e.zone };
}

export const isRunning = (e, day) => {
  const s = span(e);
  return !!s && day >= s[0] && day <= s[1];
};
export const startsAfter = (e, day) => span(e)?.[0] > day;
export { isoDay };
