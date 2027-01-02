// "Where should I go in mid December near Hong Kong?"
// Reads such a question, and answers it with cities where the weather is usually nice and something worth
// the trip is on. Nothing here touches the page, and nothing is asked of any server.
import { dayIndex, isoDay, LAST, civilDay } from "./calendar.js?v=2028.51";
import { dayRankScore, eventDurationDays } from "./event-rank.js?v=2028.51";
import { inferAccess, isOff, VALID_CATEGORIES } from "./events.js?v=2028.51";
import { parseSearchQuery, searchFestivals } from "./search.js?v=2028.51";
import { lookupRegion, countryMatches } from "./data/un-subregions.js";
import * as nicetime from "./nicetime.js?v=2028.51";
import { around, kindOf, kindsFor, takeKinds } from "./place-kinds.js?v=2028.51";
import { bestVisaFor, isNoAdvanceVisa } from "./visas.js?v=2028.51";

const clamp = (low, high, v) => Math.max(low, Math.min(high, v));
const km = nicetime.kmBetween;

// ── Is it this kind of question? ──

const SUPER = "best|nicest|greatest|warmest|hottest|sunniest|coolest|driest|prettiest|most\\s+(?:interesting|beautiful|fun|exciting|important|famous|unusual)|top|biggest";
const PLACES = "places?|spots?|cit(?:y|ies)|towns?|countr(?:y|ies)|destinations?|trips?|getaways?|holidays?|vacations?";
const THINGS = "festivals?|events?|carnivals?|celebrations?|marathons?|races?|concerts?|parad(?:e|es)";
const ASKS = [
  /\b(?:where|which\s+(?:city|place|country|town|part\s+of\s+the\s+world))\b.{0,40}\b(?:go|goes|travel|visit|fly|head|holiday|vacation|be)\b/,
  /\bwhere\b.{0,24}\b(?:nicest|best|warm|warmest|sunny|sunniest|hot|hottest|cool|coolest|nice|dry|driest|good)\b/,
  /^(?:take|send)\s+me\s+(?:somewhere|anywhere)\b/,
  /^(?:somewhere|someplace|some\s+place|a\s+(?:nice\s+|warm\s+|sunny\s+)?place)\b/,
];
const LOOSE = [ // these only count when everything in them was understood
  new RegExp(`^(?:the\\s+)?(?:${SUPER})\\s+(?:${PLACES})\\b`),
  new RegExp(`^(?:the\\s+)?(?:${SUPER})\\s+(?:weather|climate)\\b`),
  new RegExp(`^(?:the\\s+)?(?:${SUPER})\\b.{0,40}\\b(?:${THINGS})\\b`),
];
const OTHER = /\b(?:eat|dinner|lunch|breakfast|brunch|drink|coffee|sleep|stay|park|buy)\b/; // a question for Places

const tidy = (text) => text.toLowerCase().replace(/[’`]/g, "'").replace(/[?!.]+(?=\s|$)/g, " ").replace(/\bmid-(?=\w)/g, "mid ").replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/g, "$1").replace(/\s+/g, " ").trim();
// "Plan a trip to Japan in April", "a weekend getaway near Lisbon": what is left is the question. Null when it isn't one.
const TRIP = "(?:trips?|travels?|holidays?|vacations?|getaways?|journeys?|weekends?|weeks?|days?|months?|summers?|winters?|springs?|autumns?)";
const SOME = "(?:(?:a|an|my|our|the|some|few|one|two|three|four|\\d+|long|short|little|nice|quick|week|weekend|day|days|road|city|summer|winter|spring|autumn|family|next)[\\s-]+){0,4}";
const PLANS = new RegExp(`^(?:please\\s+)?(?:(?:help\\s+(?:me|us)\\s+(?:to\\s+)?|i\\s+want\\s+to\\s+|let's\\s+)?plan(?:\\s+(?:me|us))?(?:\\s+${SOME}${TRIP})?|${SOME}(?:trip|vacation|getaway))\\s+(?=(?:to|in|at|near|around|for|from|somewhere|within|during|next|this|early|mid|late)\\b)`);
const planned = (text) => { const q = tidy(text), rest = q.replace(PLANS, ""); return rest === q ? null : rest; };
// "Plan", "plan a trip" and no more: it opens Plan, once it is entered.
export const opensPlan = (text) => new RegExp(`^plan(?:\\s+(?:me|us))?(?:\\s+${SOME}${TRIP})?$`).test(tidy(text));
// Quick, and without any data: is this worth loading the cities for?
export const asksWhere = (text) => { const q = tidy(text); return planned(text) != null || !OTHER.test(q) && (ASKS.some((r) => r.test(q)) || LOOSE.some((r) => r.test(q))); };

// ── What does it say? ──

const MONTHS = "january february march april may june july august september october november december".split(" ");
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const monthAt = (word) => MONTHS.findIndex((m) => m.startsWith(word.slice(0, 3)));
const monthDays = (m) => new Date(Date.UTC(2027, m + 1, 0)).getUTCDate();
const on = (m, d) => dayIndex(`2027-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);

// Times that depend on today, and weeks of a month. Everything else is read by the search itself.
function when(text, now) {
  const today = civilDay(now), weekday = (now.getDay() + 6) % 7; // Monday is 0
  const sunday = today - weekday + 6;
  const RULES = [
    [new RegExp(`\\b(${MONTH})\\s+(\\d{1,2})\\s*(?:to|until|till|through|and|-|–)\\s*(?:(${MONTH})\\s+)?(\\d{1,2})\\b`), (m) => { const a = on(monthAt(m[1]), m[2]), b = on(monthAt(m[3] ?? m[1]), m[4]); return b >= a ? [a, b] : null; }],
    [new RegExp(`\\b(\\d{1,2})\\s*(?:to|until|till|through|and|-|–)\\s*(\\d{1,2})\\s+(?:of\\s+)?(${MONTH})\\b`), (m) => { const a = on(monthAt(m[3]), m[1]), b = on(monthAt(m[3]), m[2]); return b >= a ? [a, b] : null; }],
    [/\b(?:this|the)\s+weekend\b/, () => [Math.max(today, sunday - 1), sunday]],
    [/\bnext\s+weekend\b/, () => [sunday + 6, sunday + 7]],
    [/\b(?:this\s+week)\b/, () => [today, sunday]],
    [/\bnext\s+week\b/, () => [sunday + 1, sunday + 7]],
    [/\btomorrow\b/, () => [today + 1, today + 1]],
    [/\b(?:today|tonight|now|right\s+now)\b/, () => [today, today]],
    [/\bthis\s+month\b/, () => [today, on(now.getMonth(), monthDays(now.getMonth()))]],
    [/\bnext\s+month\b/, () => { const m = now.getMonth() + 1; return m > 11 ? null : [on(m, 1), on(m, monthDays(m))]; }],
    [/\b(?:in\s+the\s+)?next\s+(\d+|two|three|four|few|couple\s+of)\s+(days|weeks|months)\b/, (m) => [today, today + ({ two: 2, three: 3, four: 4, few: 3, "couple of": 2 }[m[1].replace(/\s+/g, " ")] ?? Number(m[1])) * { days: 1, weeks: 7, months: 30 }[m[2]]]],
    [new RegExp(`\\b(?:the\\s+)?(first|second|third|last)\\s+(?:week|half)\\s+(?:of|in)\\s+(${MONTH})\\b`), (m) => { const k = monthAt(m[2]), n = { first: 0, second: 1, third: 2 }[m[1]], half = /half/.test(m[0]), end = monthDays(k);
      return half ? (n ? [on(k, 16), on(k, end)] : n === 0 ? [on(k, 1), on(k, 15)] : [on(k, 16), on(k, end)]) : n == null ? [on(k, end - 6), on(k, end)] : [on(k, 1 + 7 * n), on(k, 7 + 7 * n)]; }],
  ];
  for (const [rule, days] of RULES) {
    const hit = text.match(rule), found = hit && days(hit);
    if (found) return { from: found[0], to: found[1], rest: text.replace(hit[0], " ") };
  }
  return null;
}

const KNOWN = { "new york": "New York City", nyc: "New York City", la: "Los Angeles", sf: "San Francisco", bali: "Denpasar", saigon: "Ho Chi Minh City", dc: "Washington", "washington dc": "Washington" };
const point = (i) => { const c = nicetime.city(i); return { name: c.city, country: c.country, lat: c.lat, lng: c.lng, i }; };
// The longest run of words from the start that is a place: "hong kong in mid december" is Hong Kong.
function placeAt(words, here) {
  if (/^(?:me|here|home|my\s+(?:place|home|city))\b/.test(words)) return here ? { place: here, rest: words.replace(/^(?:me|here|home|my\s+\w+)\b/, " ") } : { missing: true, rest: words.replace(/^(?:me|here|home|my\s+\w+)\b/, " ") };
  const list = words.replace(/^the\s+/, "").split(" ");
  for (let n = Math.min(5, list.length); n; n--) {
    const name = list.slice(0, n).join(" ").replace(/[,;]$/, ""), rest = list.slice(n).join(" ");
    if (name.length < 2) continue;
    const known = KNOWN[name] ?? name, hit = nicetime.findCities(known)[0];
    const area = nicetime.findAreas(name).find((a) => a.name.toLowerCase() === name);
    if (hit?.exact && (!area || area.country === nicetime.city(hit.i).country)) return { place: point(hit.i), rest };
    if (area) { const at = nicetime.area(area); return { place: { name: area.name, country: area.country ?? "", lat: at.lat, lng: at.lng, area: true }, rest }; }
  }
  return null;
}

const FILL = new RegExp(`\\b(?:${SUPER}|${PLACES}|${THINGS}|where|which|what|whats|what's|is|are|it|its|it's|has|have|the|a|an|i|we|you|me|my|us|should|could|can|do|does|did|would|will|shall|might|to|go|goes|going|travel|traveling|travelling|visit|fly|head|be|think|recommend|suggest|for|of|at|on|in|during|around|about|and|or|with|weather|climate|somewhere|someplace|some|anywhere|worldwide|world|whole|there|that|this|take|send|week|weeks|days?|weekend|long|short|nice|good|great|best|part|from|by|during|please|worth|see|happening|really|very|trip|year)\\b`, "g");
const WARM = /\b(?:warm|warmest|hot|hottest|sunny|sunniest|sun|sunshine|beach|tropical)\b/, WEATHER = /\b(?:weather|climate|warm|warmest|hot|hottest|sunny|sunniest|sun|sunshine|cool|coolest|mild|dry|driest|beach|tropical)\b/;
const RUN = /\b(?:marathons?|triathlons?|running|run|races?|cycling|ironman)\b/;
const VISA_FREE = /\b(?:visa[- ]?free|without\s+a\s+visa|no\s+visa(?:\s+needed|\s+required)?)\b/;
const FREE_ADMISSION = /\b(?:free(?:\s+admission|\s+entry)?|without\s+tickets?)\b/;

// For Plan, where any words are a question: "Art in Asia in March" asks for the cities. Null when nothing in them was read.
export function readWish(text, options) {
  const trip = planned(text);
  if (trip != null) text = trip.replace(/^to\s+/, "in ");
  const asked = readQuestion(text, options);
  if (asked) return asked;
  // A city in it means the cities around it: "Art in Paris", "Singapore in June".
  const near = text.replace(new RegExp(`\\b(?:in|at)\\s+(?!(?:the\\s+)?(?:early|mid|late|summer|winter|spring|autumn|fall|${MONTH})\\b)`, "i"), "near ");
  options = { ...options, sure: true };
  const q = readQuestion(`where should I go ${text}`, options) ?? readQuestion(`where should I go ${near === text ? `near ${text}` : near}`, options);
  return q && (q.categories.length || q.kinds.length || q.run || q.weather || q.visaFree || q.free || q.region || !q.open || (q.near && !q.fromHome)) ? q : null;
}

// Miami Beach is a city, and so is Surf City after "in"; a "warm beach" is not the village of that name.
function isCity(name, sure) {
  const hit = nicetime.isLoaded() ? nicetime.findCities(name)[0] : null;
  return Boolean(hit?.exact && (sure || hit.pop >= 50_000));
}

// Null when it is an ordinary search. `here` is what "near me" and no place at all mean: home, if it is known.
export function readQuestion(text, { now = new Date(), home = null, here = home, sure = false } = {}) {
  if (!sure && planned(text) != null) return readWish(text, { now, home, here });
  if (!sure && !asksWhere(text)) return null;
  const all = tidy(text), loose = !ASKS.some((r) => r.test(all));
  let rest = all, near = null, within = null, missing = false;

  const far = rest.match(/\b(?:within|less\s+than|under|up\s+to|max(?:imum)?)\s+([\d.,]+)\s*(km|kms|kilomet(?:er|re)s?|mi|miles?)\s+(?:of|from|around|away\s+from)\s+(.+)$/);
  const close = far ?? rest.match(/\b(near|nearby|close\s+to|closest\s+to|around|not\s+(?:too\s+)?far\s+from|from)\s+(.+)$/);
  if (close) {
    const found = new RegExp(`^(?:${MONTH}|\\d|mid|early|late|now|today|the\\s+(?:first|second|third|last))\\b`).test(close.at(-1)) ? null : placeAt(close.at(-1), here);
    if (found) {
      near = found.place ?? null;
      missing = !!found.missing;
      if (far) within = Number(far[1].replace(/,/g, "")) * (/^mi/.test(far[2]) ? 1.609 : 1);
      rest = `${rest.slice(0, close.index)} ${found.rest}`;
    }
  }

  const { kinds: explicitKinds, rest: others } = takeKinds(rest, isCity);
  rest = others;
  const tone = { weather: WEATHER.test(rest), warm: WARM.test(rest), run: RUN.test(rest), visaFree: VISA_FREE.test(rest), free: false };
  if (tone.visaFree) rest = rest.replace(new RegExp(VISA_FREE, "g"), " ");
  if (FREE_ADMISSION.test(rest)) {
    tone.free = true;
    rest = rest.replace(new RegExp(FREE_ADMISSION, "g"), " ");
  }
  tone.event = !tone.weather && (tone.free || new RegExp(`\\b(?:${THINGS}|interesting|happening)\\b`).test(rest));

  let days = when(rest, now);
  if (days) rest = days.rest;
  rest = rest.replace(new RegExp(`\\b(\\d{1,2})\\s+(?:of\\s+)?(${MONTH})\\b`, "g"), "$2 $1");

  // "in Tuscany", "in Europe", "in California": what the search knows, and the American states.
  let state = null;
  for (const a of rest.matchAll(/\b(?:in|to|across)\s+([a-z ]+)/g)) {
    const list = a[1].trim().split(" ");
    for (let n = Math.min(3, list.length); n && !state; n--) {
      const name = list.slice(0, n).join(" "), hit = nicetime.isLoaded() ? nicetime.findAreas(name).find((x) => x.state && x.name.toLowerCase() === name) : null;
      if (hit && !/^(?:georgia|washington|new york)$/.test(name)) { state = hit.name; rest = rest.replace(name, " "); }
    }
  }
  const words = rest.replace(FILL, " ").replace(new RegExp(WEATHER, "g"), " ").replace(/\s+/g, " ").trim();
  const carnival = /\bcarnivals?\b/.test(rest);
  const p = parseSearchQuery([words, carnival && "carnival"].filter(Boolean).join(" "));
  const categories = (p.categories ?? []).filter(c => !(tone.run && /marathon|sport/i.test(c)));
  if (explicitKinds.includes("food") && /\bfood\b(?!\s+places?\b)/.test(all) && !categories.includes("Food")) categories.push("Food");
  // A broad subject is useful both for things to see and for things on during these dates.
  const placeFor = { Art: "artmuseum", Architecture: "architecture", Food: "food", Film: "cinema", Folk: "heritage",
    Religious: "sacred", Music: "concert", Sports: "sportsite", Nature: "park", Theater: "theater", Literary: "books",
    History: "heritage", Culture: "heritage", Gastronomy: "food", Coffee: "coffee_shop", Wine: "winery" };
  const placesAsked = !tone.run && !tone.free && !/\b(?:festivals?|events?|exhibitions?|expos?|fairs?|shows?|concerts?)\b/.test(rest);
  const inferredKinds = placesAsked ? [...new Set(categories.map(c => placeFor[c]).filter(Boolean))].filter(id => !explicitKinds.includes(id)) : [];
  const kinds = [...explicitKinds, ...inferredKinds];
  // "City" is usually filler, but belongs to names such as Mexico City.
  const cityQuestion = kinds.length || categories.includes("Food");
  const namedCity = cityQuestion && /\bcity\b/.test(rest) ? parseSearchQuery(rest).cities?.[0] : null;
  const name = namedCity ?? p.cities?.[0] ?? p.name;
  const cityHit = !near && !state && cityQuestion && name && nicetime.isLoaded() && nicetime.findCities(name)[0];
  const city = cityHit?.exact ? nicetime.city(cityHit.i) : null;
  if (!near && p.cities?.length && !state && !city) return null;

  if (!days && p.dateRange && !(carnival && p.holidayDate)) {
    days = { from: dayIndex(p.dateRange.start), to: dayIndex(p.dateRange.end) };
    if (days.to < days.from) days = civilDay(now) <= days.to ? { from: 0, to: days.to } : { from: days.from, to: LAST }; // a winter: what is left of this one, or the next
  }
  if (!days && p.months?.length) { const first = Math.min(...p.months), last = Math.max(...p.months); days = { from: on(first, 1), to: on(last, monthDays(last)) }; }
  const open = !days, today = civilDay(now);
  days ??= { from: today, to: today + 30 };
  const over = days.to < today;
  const from = clamp(0, LAST, over ? days.from : Math.max(days.from, today)), to = clamp(from, LAST, days.to);

  const unread = (city ? "" : p.name ?? "").split(" ").filter((w) => w.length > 2 && !new RegExp(`^(?:${THINGS}|new|next|week)$`).test(w) && !RUN.test(w));
  if (loose && unread.length) return null;
  const region = city ? { city, name: city.city } : state ? { state, name: state } : p.countries?.length ? { countries: p.countries, name: p.countries.join(" and ") }
    : p.subregions?.length ? { subregions: p.subregions, name: title(all, p.subregions) } : null;
  const anywhere = /\b(?:anywhere|worldwide|in\s+the\s+world)\b/.test(all);
  const fromHome = !near && !region && !anywhere && home && !missing;
  return { from, to, open, over, near: fromHome ? home : near, fromHome: !!fromHome, missing, within, region, categories, kinds, inferredKinds,
    weather: tone.weather, warm: tone.warm, event: tone.event || (!tone.weather && categories.length > 0), run: tone.run, visaFree: tone.visaFree, free: tone.free, unread };
}
const CONTINENTS = ["southeast asia", "south east asia", "east asia", "south asia", "central asia", "middle east", "northern europe", "western europe", "eastern europe", "southern europe", "north america", "south america", "central america", "latin america", "north africa", "west africa", "east africa", "southern africa", "central africa", "europe", "africa", "asia", "oceania", "caribbean", "scandinavia", "balkans", "americas"];
const capital = (s) => s.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
const title = (text, subregions) => { const name = CONTINENTS.find((c) => text.includes(c)); return name ? capital(name) : subregions.join(", "); };

// ── The answer ──

// "Do not travel", the highest level of the United States Department of State, as it stood on this day.
// Left out of what is suggested, unless the country itself was asked about. Searching is never limited by it.
export const ADVICE = { checked: "2027-01-01", source: "https://travel.state.gov/content/travel/en/traveladvisories/traveladvisories.html",
  countries: ["Afghanistan", "Belarus", "Burkina Faso", "Central African Republic", "Chad", "Democratic Republic of the Congo", "Haiti", "Iran", "Iraq", "Lebanon", "Libya", "Mali", "Myanmar", "Niger", "North Korea", "Russia", "Somalia", "South Sudan", "Sudan", "Syria", "Uganda", "Ukraine", "Yemen"] };
const remember = (f) => { const known = new Map(); return (x) => { if (!known.has(x)) known.set(x, f(x)); return known.get(x); }; };
const warned = remember((country) => ADVICE.countries.some((c) => countryMatches(country, c)));

const INDOOR = /\b(?:museum|gallery|galleries|hall|opera|theat(?:er|re)|arena|library|auditorium|cinema|conservator(?:y|io)|philharmon\w*|palais|messe|cent(?:er|re))\b/i;
const MIXED = /\b(?:biennale|biennial|triennial|triennale|design\s+week|film\s+festival|book\s+fair|literary|expo)\b/i;
const TAKES_PART = /\b(?:marathon|maratón|maratona|triathlon|ironman|duathlon|gran\s*fondo|half[- ]marathon|ultra[- ]?trail|fun\s+run|parkrun|ekiden|\d+\s?k\s+run|trail\s+run)\b/i;
const MEETING = /\b(?:congress|conference|symposium|summit|convention|trade\s+(?:fair|show)|workshop|colloqui\w+)\b/i;
const indoors = (e) => (e.room || INDOOR.test(`${e.venue ?? ""} ${e.building ?? ""}`) ? 0.6 : MIXED.test(`${e.name} ${e.desc}`) ? 0.35 : 0);

// From the calendar's score for the day to 0–100. The listed hour of a show counts for nothing here:
// it says what was written down, not what is worth a journey.
const curve = (s) => clamp(0, 100, Math.round(100 * ((clamp(22, 98, s) - 22) / 76) ** 0.85));
const worked = new WeakMap(); // event → its interest per day, so a slider can move freely
function interest(e, day, q) {
  let days = worked.get(e);
  if (!days) worked.set(e, days = new Map());
  const key = q.run ? -1 - day : day;
  if (!days.has(key)) days.set(key, interestOf(e, day, q));
  return days.get(key);
}
function interestOf(e, day, q) {
  const length = eventDurationDays(e), start = dayIndex(e.start), end = dayIndex(e.end || e.start), peaks = e.peaks ?? [];
  let s = dayRankScore(e.time ? { ...e, time: undefined } : e, day, {});
  // The calendar lifts the first two days of a long run, as news. To someone who travels they are like any opening: 4.
  if (length > 21 && !peaks.length) s -= day === start ? 9 : day === start + 1 ? 3 : 0;
  let v = curve(s);
  if (length > 21 && day > start + 2 && day < end - 1 && !peaks.some((d) => dayIndex(d) === day)) v *= Math.max(0.45, (21 / length) ** 0.45);
  if (!q.run && TAKES_PART.test(e.name)) v *= 0.85;
  return v;
}

// What can be a reason to go. An event of many cities counts through its days in each, never as a whole.
function candidates(events, q) {
  const byId = new Map(events.map((e) => [e.id, e])), spread = new Set();
  for (const e of events) { const parent = e.parentId && byId.get(e.parentId); if (parent && km(parent, e) > 50) spread.add(parent.id); }
  const specific = q.categories.filter((c) => !VALID_CATEGORIES.has(c)), broad = q.categories.filter((c) => VALID_CATEGORIES.has(c));
  const kind = specific.length ? new Set(searchFestivals(events, { categories: specific }).map((e) => e.id)) : null;
  if (specific.includes("Classical")) for (const e of events) if (e.cat === "Music" && /philharmon|symphon|orchest|chamber music|baroque|\b(?:bach|mozart|beethoven|wagner)\b/i.test(e.name)) kind.add(e.id);
  return events.filter((e) => {
    const start = dayIndex(e.start), end = dayIndex(e.end || e.start);
    if (end < q.from || start > q.to || isOff(e) || !Number.isFinite(e.lat)) return false;
    if (e.parentId ? !spread.has(e.parentId) : spread.has(e.id)) return false;
    if (["accreditation", "permit"].includes(inferAccess(e)) || (MEETING.test(e.name) && !/festival/i.test(e.name))) return false;
    if (q.free && !["public", "mixed"].includes(inferAccess(e))) return false;
    if (q.run && !TAKES_PART.test(e.name) && !/\b(?:race|rally|grand prix|regatta|tour|cycling|run|ski)\b/i.test(e.name)) return false;
    if ((kind && !kind.has(e.id)) || (broad.length && !broad.includes(e.cat))) return false;
    return true;
  });
}

// A place keeps its own name; its weather and its size come from the closest city in the list.
const places = new Map();
function placeOf(e) {
  const key = `${e.city}|${e.country}`;
  if (!places.has(key)) {
    let i = nicetime.cityFor(e), c = nicetime.city(i);
    if (km(c, e) > 40) c = nicetime.city(i = nicetime.closestCity(e));
    places.set(key, { ...c, pop: km(c, e) > 40 ? 0 : c.pop, city: e.city, country: e.country, lat: e.lat, lng: e.lng, i, code: nicetime.codeOf(i) });
  }
  return places.get(key);
}
// Looks the cities up a few at a time, so that the page goes on moving; `suggest` then finds them all known.
export async function learnPlaces(q, events, breathe) {
  for (const e of candidates(events, q)) { placeOf(e); await breathe(); }
}
const CODES = { "Türkiye": "Turkey", "Congo - Kinshasa": "Democratic Republic of the Congo", "Congo - Brazzaville": "Republic of the Congo", "Bosnia & Herzegovina": "Bosnia and Herzegovina", Macao: "Macau", "Palestinian Territories": "Palestine", "Trinidad & Tobago": "Trinidad and Tobago", "São Tomé & Príncipe": "São Tomé and Príncipe", "Antigua & Barbuda": "Antigua and Barbuda", "U.S. Virgin Islands": "United States Virgin Islands", "St. Vincent & Grenadines": "Saint Vincent and the Grenadines", "St. Kitts & Nevis": "Saint Kitts and Nevis", "Myanmar (Burma)": "Myanmar" };
const country = (name) => CODES[name] ?? name;
const matches = remember((c) => remember((x) => countryMatches(x, c)));
const regionOf = remember((name) => lookupRegion(name)?.subregion);
function inRegion(where, region) {
  if (!region) return true;
  if (region.city) return matches(region.city.country)(country(where.country)) && km(where, region.city) <= 30;
  if (region.state) return where.state === region.state;
  if (region.countries) return region.countries.some((c) => matches(c)(country(where.country)));
  const its = regionOf(country(where.country));
  return region.subregions.some((s) => s === its || matches(s)(country(where.country)));
}

// A day between the middles of two months is a bit of both.
const lastOf = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function usualOn(i, day) {
  const d = new Date(Date.UTC(2027, 0, 1 + day)), m = d.getUTCMonth(), at = m + (d.getUTCDate() - 0.5) / lastOf[m] - 0.5, a = Math.floor(at), t = at - a;
  const x = nicetime.usual(i, (a + 12) % 12), y = nicetime.usual(i, (a + 1) % 12);
  return Object.fromEntries(Object.keys(x).map((k) => [k, x[k] * (1 - t) + y[k] * t]));
}
function weatherOn(i, day, forecast) {
  const k = forecast ? forecast.dates.findIndex((d) => civilDay(d) === day) : -1;
  if (k >= 0 && forecast.max[k] != null) {
    const one = Object.fromEntries(["max", "min", "rain", "wind", "cloud", "humidity"].map((x) => [x, forecast[x][k]]));
    const { score } = nicetime.dayScore({ ...one, sun: forecast.model[k] });
    if (Number.isFinite(score)) return { source: "forecast", score, day: one.max * 1.8 + 32, night: one.min * 1.8 + 32, rain: one.rain };
  }
  const key = i * 400 + day;
  if (!usuals.has(key)) usuals.set(key, usually(i, day));
  return usuals.get(key);
}
const usuals = new Map(); // the slider asks for the same days again and again
function usually(i, day) {
  const w = usualOn(i, day);
  return { source: "usual", score: nicetime.niceness(w), day: w.day, night: w.night, sunny: w.sunny, wet: w.wet };
}

// ── What someone said about themselves. Unanswered is 1, and stays 1. ──

const LIKES = { art: ["Art", "Design"], sport: ["Sports", "Adventure"], history: ["Historical", "Heritage"], nature: ["Nature"], music: ["Music"], food: ["Food"], architecture: ["Architecture"], theater: ["Theater", "Dance"], spiritual: ["Religious"], party: ["Carnival"] };
const place = (k) => 0.72 ** k; // the first answer counts most
export const USED = new Set(["home", "passports", "temperature", "languages", "getAround", "vibe", "interests", "caution", "energy"]); // the questions that reach this file
const firstOf = (list, test) => { const k = list.findIndex(test); return k < 0 ? 0 : place(k); };
function personal(me, q, event, where, languages, transitSets, visa) {
  if (!me) return 1;
  let by = 1;
  if (event && !q.categories.length && !q.run && me.interests?.length) by *= 1 + 0.14 * firstOf(me.interests, (x) => LIKES[x]?.includes(event.cat));
  if (languages && me.languages?.length) by *= 1 + 0.04 * firstOf(me.languages, (l) => languages[where.code]?.includes(l));
  if (transitSets && me.getAround?.length) by *= 1 + 0.06 * firstOf(me.getAround, (m) => (m === "metro" ? transitSets.metro.has(where.i) : m === "bus" ? transitSets.bus.has(where.i) : false));
  if (visa) by *= visa.s === "home" || visa.s === "free_movement" || visa.s === "visa_free" ? 1.04 : visa.s === "eta" || visa.s === "voa" ? 1.02 : visa.s === "visa_required" ? 0.95 : visa.s === "restricted" ? 0.88 : 1;
  if (me.vibe?.length) by *= 1 + 0.1 * firstOf(me.vibe, (v) => (v === "metropolis" ? where.pop >= 1e6 : v === "countryside" ? where.pop < 5e4 : false));
  if (me.energy != null) by *= 1 + 0.08 * ((me.energy - 50) / 50) * clamp(-1, 1, (Math.log10(Math.max(2e4, where.pop)) - 5.4) / 1.3);
  return clamp(0.88, 1.22, by);
}

const NEAR = 3000; // km: what is further is shown apart
export const EVENTS_SHARE = 0.55; // what events count for, and weather the rest

// How much events count for: what was set by hand, else what the question asks for, else the usual.
export const shareOf = (q, usual = EVENTS_SHARE) => (q.weather ? 0.3 : q.event || q.run || q.kinds?.length ? 0.75 : usual);

// Which files of places an answer needs: what was asked for, or what someone likes, and the sights of a city.
export const kindsNeeded = (q, me) => (q.kinds.length ? q.kinds : [...kindsFor(me).map((k) => k.id), ...(q.run || q.categories.length ? [] : ["sights"])]);

// What a day is like for skiing: the cold that keeps the snow, in the valley, 41 °F or less, and no use from 59 °F.
const snow = (w) => ({ ...w, score: clamp(0, 100, (100 * (59 - w.day)) / 18) });
// The months asked about, each as its days and the one in its middle.
function parts({ from, to }) {
  const list = [];
  for (let a = from; a <= to;) {
    const d = new Date(Date.UTC(2027, 0, 1 + a)), b = Math.min(to, a + monthDays(d.getUTCMonth()) - d.getUTCDate());
    list.push({ from: a, to: b, middle: Math.round((a + b) / 2) });
    a = b + 1;
  }
  // A few days at the edge of a month belong to the longer part beside them.
  return to - from < 31 ? [{ from, to, middle: Math.round((from + to) / 2) }] : list;
}
// Places already in a list, so that the next one can be told to be far enough from all of them.
function spread() {
  const cells = new Map(), cell = (w, a = 0, b = 0) => `${Math.floor(w.lat) + a},${Math.floor(w.lng) + b}`;
  return {
    add(w) { const k = cell(w); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(w); },
    near(w, reach) {
      const wide = Math.ceil(reach / 111 / Math.max(0.1, Math.cos((w.lat * Math.PI) / 180))), tall = Math.ceil(reach / 111), list = [];
      for (let a = -tall; a <= tall; a++) for (let b = -wide; b <= wide; b++) for (const x of cells.get(cell(w, a, b)) ?? []) if (km(x, w) <= reach) list.push(x);
      return list;
    },
  };
}
// What is on near a city that has the places: the same for every position of the slider.
const ons = new WeakMap();
// Two good things in one place: the better one, and a little of the other.
const both = (a, b, little = 0.18) => { const [x, y] = a > b ? [a, b] : [b, a]; return x + (100 - x) * little * (y / 100); };
// The sights of a city, next to what is on: the most famous are worth a very good event, and only a big one is worth more.
const SIGHTS = 0.75;
// A town beside a famous city shares its sights, but less the farther it is.
const sightsWorth = (h, where, reach) => h.score * SIGHTS * (1 - km(h, where) / (2 * reach));

// { picks, further, more, others }: the picks, best first. `forecastFor(i)` may give a city's fifteen days.
export function suggest(q, { events, me = null, share = shareOf(q), forecastFor = () => null, languages = null, transit = null, visas = null, advisories = null, kinds = null } = {}) {
  const transitSets = transit ? { metro: new Set(transit.metro ?? []), bus: new Set(transit.bus ?? []) } : null;
  const cities = new Map();
  for (const e of candidates(events, q)) {
    const where = placeOf(e);
    if (!cities.has(where)) cities.set(where, []);
    cities.get(where).push(e);
  }
  const limit = q.within ?? Infinity, named = (c) => q.region?.countries?.some((x) => countryMatches(country(c), x));
  const caution = me?.caution ?? "4";
  const blockedByAdvisory = (w) => {
    if (caution === "all") return false;
    const advLevel = advisories?.[w.code]?.l;
    if (caution === "3") return advLevel != null ? advLevel >= 3 : warned(country(w.country));
    return advLevel != null ? advLevel >= 4 : warned(country(w.country));
  };
  const visaOf = (w) => (visas?.length && w.code ? bestVisaFor(w.code, visas) : null);
  const from = (c) => ({ ...c, km: q.near ? km(q.near, c) : null });
  const allowed = (w, v = visaOf(w)) =>
    (w.km ?? 0) <= limit &&
    inRegion(w, q.region) &&
    (!blockedByAdvisory(w) || named(w.country)) &&
    (!v || v.s !== "restricted" || named(w.country)) &&
    (!q.visaFree || !visas?.length || isNoAdvanceVisa(v));
  const scoreOf = (weather, thing) => Math.max(15, weather) ** (1 - share) * Math.max(15, thing) ** share;

  // "Art in Asia in March" asks for what is on as much as for museums: these places count like the sights of a city, so a
  // very good event wins. Only who asks for museums by name gets the cities with the best museums.
  const implied = q.kinds.length > 0 && q.kinds.every((id) => q.inferredKinds?.includes(id));
  const found = [], docs = kinds ?? new Map(), liked = (implied ? q.kinds.map((id) => ({ id, w: SIGHTS })) : q.kinds.length || q.run || q.categories.length ? [] : kindsFor(me)).filter((k) => docs.has(k.id)), sights = q.run || q.categories.length ? null : docs.get("sights"), leads = sights && !q.event; // who asks for festivals gets festivals
  // Asked for a kind of place: the cities are those that have it, and what is on there comes second.
  if (q.kinds.length && !implied) {
    const asked = q.kinds.map((id) => docs.get(id)).filter(Boolean), had = spread(), spans = parts(q), flags = q.kinds.map(kindOf);
    const inside = flags.every((k) => k.inside) ? 0.6 : 0, cold = flags.every((k) => k.snow), warm = q.warm || flags.some((k) => k.warm), on = ons.get(q) ?? new Map(), busy = spread();
    ons.set(q, on);
    for (const [at, list] of cities) busy.add({ lat: at.lat, lng: at.lng, list });
    for (const doc of asked) for (const h of doc.list) {
      if (asked.length > 1 && had.near(h, doc.reach).length) continue;
      had.add(h);
      const where = from({ ...nicetime.city(h.i), code: nicetime.codeOf(h.i) }), visa = visaOf(where);
      if (!allowed(where, visa)) continue;
      const places = asked.map((d) => (d === doc ? h : around(d, h))).filter(Boolean), good = places.reduce((a, p) => a + p.score, 0) / asked.length;
      let best = null;
      for (const s of spans) {
        const usual = weatherOn(h.i, s.middle, forecastFor(h.i)), weather = cold ? snow(usual) : usual;
        if (warm && weather.day < 68) continue;
        const score = scoreOf(weather.score + inside * (Math.max(weather.score, 62) - weather.score), good) * personal(me, q, null, where, languages, transitSets, visa);
        if (!best || score > best.score) best = { score, weather, ...s };
      }
      if (best) found.push({ score: best.score, day: best.middle, from: best.from, to: best.to, stay: [best.middle, Math.min(LAST, best.middle + 4)], weather: best.weather, where, visa, advisory: advisories?.[where.code] ?? null, event: null, others: [], places });
    }
    // Something worth being there for lifts a city a little.
    for (const c of found) {
      const key = `${c.where.i} ${c.from}`;
      if (!on.has(key)) {
        let top = null;
        for (const e of busy.near(c.where, 30).flatMap((x) => x.list)) {
          const day = Math.max(c.from, dayIndex(e.start));
          if (day > c.to || day > dayIndex(e.end || e.start)) continue;
          const v = interest(e, day, q);
          if (!top || v > top.v) top = { e, v, day };
        }
        on.set(key, top);
      }
      const top = on.get(key);
      if (top?.v >= 38) { c.also = top.e; c.alsoDay = top.day; c.score *= 1 + (0.06 * top.v) / 100; }
      // "Golf near Lisbon" is a drive away, not a flight.
      if (q.near && !q.fromHome) c.score /= 1 + c.where.km / 400;
    }
  }
  // A matching event is still useful in a city with no indexed places for this subject.
  const joint = !implied && q.kinds.length && q.categories.length;
  const venueCities = joint ? spread() : null;
  if (venueCities) for (const c of found) venueCities.add(c.where);
  if (!q.kinds.length || implied || joint) for (const [at, list] of cities) {
    if (venueCities?.near(at, 30).length) continue;
    const where = from(at), { i } = where, visa = visaOf(where);
    if (!allowed(where, visa)) continue;
    const forecast = forecastFor(i), sight = sights && around(sights, where), seen = sight ? sightsWorth(sight, where, sights.reach) : 0;
    let best = null, here = null; // the kind of place someone likes that this city is best for
    for (const k of liked) { const h = around(docs.get(k.id), where); if (h && (!here || h.score * k.w > here.score * here.w)) here = { ...h, w: k.w }; }
    for (let day = q.from; day <= q.to; day++) {
      const today = list.filter((e) => dayIndex(e.start) <= day && dayIndex(e.end || e.start) >= day).map((e) => ({ e, v: interest(e, day, q) })).sort((a, b) => b.v - a.v || a.e.name.localeCompare(b.e.name));
      if (!today.length) continue;
      const weather = weatherOn(i, day, forecast), inside = indoors(today[0].e); let thing = Math.min(100, today[0].v + 0.18 * (today[1]?.v ?? 0) + 0.08 * (today[2]?.v ?? 0));
      const felt = weather.score + inside * (Math.max(weather.score, 62) - weather.score);
      const reasons = [...(here ? [here] : []), ...(leads && seen > thing && sight.i === i && sight.names.length ? [sight] : [])]; // the sights are named where they are the better reason
      if (here) thing = both(thing, here.score * here.w, implied ? 0.35 : undefined);
      if (leads && seen) thing = both(thing, seen, 0.35);
      else if (sight && !here) thing += (100 - thing) * 0.18 * (sight.score / 100);
      const score = scoreOf(felt, thing) * personal(me, q, today[0].e, where, languages, transitSets, visa);
      if (!best || score > best.score + 1e-9) best = { score, day, weather, event: today[0].e, others: today.slice(1).map((t) => t.e), thing, ...(reasons.length && { places: reasons }) };
    }
    if (!best || (q.warm && best.weather.day < 68)) continue;
    // The days to be there: as long as it lasts, up to five, and within what was asked.
    const start = Math.max(q.from, dayIndex(best.event.start)), end = Math.min(q.to, dayIndex(best.event.end || best.event.start));
    const first = Math.max(start, Math.min(best.day, end - 4));
    found.push({ ...best, where, visa, advisory: advisories?.[where.code] ?? null, from: first, to: Math.min(end, first + 4) });
  }

  // And cities for what someone likes, or for their sights, when nothing is on there.
  const taken = spread(), spans = liked.length || leads ? parts(q) : [];
  for (const c of found) taken.add(c.where);
  for (const k of [...liked, ...(leads ? [{ id: "sights", w: SIGHTS }] : [])]) for (const h of docs.get(k.id).list) {
    if (k.id === "sights" && h.score * k.w <= 38) break; // best first: from here on it is a nice place where nothing is on
    if ((k.id === "sights" && !h.names.length) || taken.near(h, 40).length) continue;
    const where = from({ ...nicetime.city(h.i), code: nicetime.codeOf(h.i) }), visa = visaOf(where), kind = kindOf(k.id);
    if (!allowed(where, visa)) continue;
    const sight = k.id !== "sights" && leads && around(sights, where), good = sight ? both(h.score * k.w, sightsWorth(sight, where, sights.reach), 0.35) : h.score * k.w;
    let best = null;
    for (const s of spans) {
      const usual = weatherOn(h.i, s.middle, forecastFor(h.i)), weather = kind?.snow ? snow(usual) : usual;
      if ((q.warm || kind?.warm) && weather.day < 68) continue;
      const felt = implied && kind?.inside ? weather.score + 0.6 * (Math.max(weather.score, 62) - weather.score) : weather.score;
      const score = scoreOf(felt, good) * personal(me, q, null, where, languages, transitSets, visa);
      if (!best || score > best.score) best = { score, weather, ...s };
    }
    if (!best) continue;
    taken.add(where);
    found.push({ score: best.score, day: best.middle, from: best.from, to: best.to, stay: [best.middle, Math.min(LAST, best.middle + 4)], weather: best.weather, where, visa, advisory: advisories?.[where.code] ?? null, event: null, others: [], thing: good, places: [h] });
  }

  // "Art near Kyoto" is a drive away, not a flight.
  if (implied && q.near && !q.fromHome) for (const c of found) c.score /= 1 + c.where.km / 400;

  // Going outward: a city is worth it when it beats everything closer. Nearly as good will do while it is near.
  const order = (a, b) => b.score - a.score || (a.where.km ?? 0) - (b.where.km ?? 0) || a.where.city.localeCompare(b.where.city);
  let picks, further = [], more;
  if (q.near && q.kinds.length && !q.fromHome) { more = found.filter((c) => c.where.km <= NEAR).sort(order); picks = []; }
  else if (q.near) {
    let bar = scoreOf(70, 38); // and it has to beat a nice place where nothing is on
    picks = [];
    for (const c of [...found].sort((a, b) => a.where.km - b.where.km || order(a, b))) {
      const close = c.where.km <= NEAR || q.within;
      if (c.score >= bar - (close ? 2 : 0) && (close || c.score > bar)) { (close ? picks : further).push(c); c.beats = true; }
      bar = Math.max(bar, c.score);
    }
    picks.sort(order);
    further = further.sort(order).slice(0, 3);
    more = found.filter((c) => !c.beats && c.where.km <= Math.max(NEAR, q.within ?? 0)).sort(order);
  } else { more = [...found].sort(order); picks = []; }

  // Somewhere for the weather alone, when that was asked or when little is on. It says so itself.
  const sun = [], away = [];
  const good = found.filter((c) => c.score >= 65 && (c.where.km ?? 0) <= NEAR).length;
  if (!q.run && !q.categories.length && !q.kinds.length && (1 - share >= 0.6 || good < 5)) {
    const middle = Math.round((q.from + q.to) / 2), busy = new Set(found.map((c) => c.where.i));
    for (const i of nicetime.rankedCities()) {
      if (busy.has(i)) continue;
      const where = from({ ...nicetime.city(i), code: nicetime.codeOf(i) }), visa = visaOf(where);
      const beyond = (where.km ?? 0) > (q.within ?? NEAR);
      if ((beyond && q.within) || !allowed(where, visa)) continue;
      const weather = weatherOn(i, middle, forecastFor(i));
      if ((q.warm && weather.day < 68) || (beyond && weather.score < 80)) continue;
      (beyond ? away : sun).push({ where, visa, advisory: advisories?.[where.code] ?? null, weather, day: middle, from: Math.max(q.from, middle - 2), to: Math.min(q.to, middle + 2), event: null, others: [], score: scoreOf(weather.score, 38) * personal(me, q, null, where, languages, transitSets, visa) });
    }
    sun.sort(order);
    // None near enough: then the closest ones where it is really nice.
    const two = [];
    for (const c of sun.length || !away.length ? sun : away.sort((a, b) => a.where.km - b.where.km)) { if (two.length === 2) break; if (two.every((x) => km(x.where, c.where) > 300)) two.push(c); }
    sun.splice(0, sun.length, ...two);
  }
  return { picks, more, further, sun, advice: !!q.region?.countries?.some(warned) };
}

// How good a stay in one place is, from any day to any other, 0–100: for choosing the dates of a trip.
export function stays(where, events, share = EVENTS_SHARE) {
  const q = { from: 0, to: LAST, categories: [] }, i = nicetime.cityFor(where);
  const near = candidates(events, q).filter((e) => Math.abs(e.lat - where.lat) < 0.5 && km(e, where) <= 45);
  const sky = Array.from({ length: LAST + 1 }, (_, day) => weatherOn(i, day).score);
  const on = sky.map((_, day) => {
    const v = near.filter((e) => dayIndex(e.start) <= day && dayIndex(e.end || e.start) >= day).map((e) => interest(e, day, q)).sort((a, b) => b - a);
    return Math.min(100, (v[0] ?? 0) + 0.18 * (v[1] ?? 0) + 0.08 * (v[2] ?? 0));
  });
  return (from, to) => {
    const days = sky.slice(from, to + 1);
    return Math.max(15, days.reduce((a, b) => a + b, 0) / days.length) ** (1 - share) * Math.max(15, ...on.slice(from, to + 1)) ** share;
  };
}

// The question again, in plain words: what the search bar holds after a part of it is changed.
const DAY = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const named = (day) => DAY.format(new Date(Date.UTC(2027, 0, 1 + day)));
export const daysInWords = (a, b) => {
  const [x, y] = [named(a), named(b)], m = x.split(" ")[0];
  if (a === b) return x;
  return m === y.split(" ")[0] ? (isoDay(a).endsWith("-01") && Number(y.split(" ")[1]) === monthDays(MONTHS.indexOf(m.toLowerCase())) ? m : `${x}–${y.split(" ")[1]}`) : `${x} – ${y}`;
};
