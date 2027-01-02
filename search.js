// Search engine for globesparse festival data
// Parses natural-language queries into structured filters and matches festivals

import { YEAR } from "./calendar.js?v=2028.51";
import { HOLIDAYS } from "./holidays.js?v=2028.51";
import { inferAccess, isOff } from "./events.js?v=2028.51";
import {
  COUNTRY_REGIONS,
  SUBREGION_ALIASES,
  lookupRegion,
  countryMatches,
  resolveCountryName,
  resolveSubregion,
} from "./data/un-subregions.js";

// ── Month / date parsing helpers ──

const MONTH_NAMES = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2,
  april: 3, apr: 3, may: 4, june: 5, jun: 5, july: 6, jul: 6,
  august: 7, aug: 7, september: 8, sep: 8, sept: 8,
  october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11,
};

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Regex fragment for matching any month name
const MONTH_RE = "(?:january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)";

// Category names used in the dataset
const CATEGORY_NAMES = new Set([
  // Core categories (match cat field directly)
  "Music", "Art", "Architecture", "Design", "Craft", "Film", "Literary",
  "Dance", "Theater", "Fashion", "Culture", "Religious", "Historical",
  "Folk", "Carnival", "Heritage", "National", "Holiday", "Education",
  "Sports", "Adventure", "Science", "Technology", "Food", "Nature", "Wellness",
  // Sub-labels (matched via name/desc/details text search)
  "Jazz", "Blues", "Rock", "Electronic", "Techno", "EDM", "Reggae", "Samba",
  "Tango", "Opera", "Classical", "Orchestra", "Symphonic", "Chamber", "Choral",
  "Indie", "Punk", "Metal", "Soul", "Funk",
  "Gospel", "Flamenco", "Fado", "Hip-Hop",
  "Wine", "Beer", "Coffee", "Chocolate", "Cheese", "Seafood", "Gastronomy",
  "Whisky", "Sake", "Truffle", "BBQ", "Oyster",
  "Biennale", "Biennial", "Triennial", "Sculpture", "Photography", "Typography", "Graffiti",
  "Ceramics", "Documentary", "Animation", "Ballet", "Puppet", "Circus",
  "Comedy", "Poetry", "Cabaret",
  "Eclipse", "Solstice", "Pilgrimage", "Lantern", "Fireworks", "Snow", "Kite",
  "Flower", "Garden", "Tulip",
  "Illumination", "Parade", "Procession", "Marathon", "Cycling", "Surf", "Sailing",
  "Indigenous", "Pride", "UNESCO",
]);

// Map supercategory → all sub-categories it contains (for search scoring)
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

// Words to strip from the NAME portion only (after dates/locations/categories extracted)
const STOP_WORDS = new Set([
  "in", "the", "of", "and", "or", "for", "a", "an", "this", "that",
  "on", "at", "to", "from", "with", "near", "around", "during",
  "festivals", "festival", "events", "event", "celebrations", "celebration",
  "year", String(YEAR), "anywhere", "worldwide", "global", "all",
]);

// ── Season parsing ──

const SEASON_NAMES = new Set(["winter", "spring", "summer", "fall", "autumn"]);

// Northern Hemisphere defaults — months are 0-indexed
const NH_SEASONS = {
  winter:  { months: [11, 0, 1], early: [11], mid: [0], late: [1] }, // Dec, Jan, Feb
  spring:  { months: [2, 3, 4],  early: [2],  mid: [3], late: [4] }, // Mar, Apr, May
  summer:  { months: [5, 6, 7],  early: [5],  mid: [6], late: [7] }, // Jun, Jul, Aug
  fall:    { months: [8, 9, 10], early: [8],  mid: [9], late: [10] }, // Sep, Oct, Nov
  autumn:  { months: [8, 9, 10], early: [8],  mid: [9], late: [10] },
};

// Southern Hemisphere — seasons flipped
const SH_SEASONS = {
  winter:  { months: [5, 6, 7],  early: [5],  mid: [6], late: [7] }, // Jun, Jul, Aug
  spring:  { months: [8, 9, 10], early: [8],  mid: [9], late: [10] }, // Sep, Oct, Nov
  summer:  { months: [11, 0, 1], early: [11], mid: [0], late: [1] }, // Dec, Jan, Feb
  fall:    { months: [2, 3, 4],  early: [2],  mid: [3], late: [4] }, // Mar, Apr, May
  autumn:  { months: [2, 3, 4],  early: [2],  mid: [3], late: [4] },
};

// Countries predominantly in the Southern Hemisphere
const SOUTHERN_HEMISPHERE_COUNTRIES = new Set([
  "Argentina", "Australia", "Bolivia", "Botswana", "Brazil", "Chile",
  "Ecuador", "Indonesia", "Kenya", "Madagascar", "Malawi", "Mozambique",
  "Namibia", "New Zealand", "Paraguay", "Peru", "South Africa",
  "Tanzania", "Uruguay", "Zambia", "Zimbabwe",
]);

// Cities predominantly in the Southern Hemisphere (from KNOWN_CITIES)
const SOUTHERN_HEMISPHERE_CITIES = new Set([
  "Buenos Aires", "Sydney", "Melbourne", "Cape Town", "Lima",
  "Salvador", "Recife", "Cusco", "Nairobi",
]);

// Build a set of all country names (lowercase) for matching
const ALL_COUNTRIES_LOWER = new Map();
for (const name of COUNTRY_REGIONS.keys()) {
  ALL_COUNTRIES_LOWER.set(name.toLowerCase(), name);
  ALL_COUNTRIES_LOWER.set(name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), name); // typed without accents
}
// Also add common short forms and aliases
// countryMatches() knows the aliases, so any name of a country will do here
ALL_COUNTRIES_LOWER.set("czech republic", "Czechia");
ALL_COUNTRIES_LOWER.set("drc", "DRC");
ALL_COUNTRIES_LOWER.set("ivory coast", "Côte d'Ivoire");
ALL_COUNTRIES_LOWER.set("the gambia", "Gambia");
ALL_COUNTRIES_LOWER.set("uae", "UAE");
ALL_COUNTRIES_LOWER.set("united arab emirates", "UAE");
ALL_COUNTRIES_LOWER.set("uk", "UK");
ALL_COUNTRIES_LOWER.set("united kingdom", "UK");
ALL_COUNTRIES_LOWER.set("usa", "USA");
ALL_COUNTRIES_LOWER.set("us", "USA");
ALL_COUNTRIES_LOWER.set("united states", "USA");
ALL_COUNTRIES_LOWER.set("united states of america", "USA");
ALL_COUNTRIES_LOWER.set("st. lucia", "Saint Lucia");
ALL_COUNTRIES_LOWER.set("korea", "South Korea");
ALL_COUNTRIES_LOWER.set("saudi", "Saudi Arabia");
ALL_COUNTRIES_LOWER.set("britain", "UK");
ALL_COUNTRIES_LOWER.set("great britain", "UK");
ALL_COUNTRIES_LOWER.set("england", "UK");
ALL_COUNTRIES_LOWER.set("scotland", "UK");
ALL_COUNTRIES_LOWER.set("wales", "UK");
ALL_COUNTRIES_LOWER.set("holland", "Netherlands");
ALL_COUNTRIES_LOWER.set("burma", "Myanmar");
ALL_COUNTRIES_LOWER.set("persia", "Iran");
ALL_COUNTRIES_LOWER.set("congo", "Democratic Republic of Congo");
ALL_COUNTRIES_LOWER.set("vietnam", "Vietnam");
ALL_COUNTRIES_LOWER.set("laos", "Laos");
ALL_COUNTRIES_LOWER.set("america", "USA");
ALL_COUNTRIES_LOWER.set("states", "USA");

// ── Well-known city names (from the festival dataset's most common cities) ──
// Used to extract city queries like "new york", "rio", "tokyo" from search text
const KNOWN_CITIES = new Map([
  ["new york city", "New York"], ["cdmx", "Mexico City"],
  ["saigon", "Ho Chi Minh City"], ["hcmc", "Ho Chi Minh City"], ["ho chi minh city", "Ho Chi Minh City"],
  ["new york", "New York"], ["rio de janeiro", "Rio de Janeiro"], ["rio", "Rio de Janeiro"],
  ["tokyo", "Tokyo"], ["kyoto", "Kyoto"], ["bangkok", "Bangkok"], ["danang", "Da Nang"],
  ["london", "London"], ["barcelona", "Barcelona"], ["madrid", "Madrid"],
  ["paris", "Paris"], ["berlin", "Berlin"], ["rome", "Rome"],
  ["lisbon", "Lisbon"], ["amsterdam", "Amsterdam"], ["vienna", "Vienna"],
  ["prague", "Prague"], ["istanbul", "Istanbul"], ["cairo", "Cairo"],
  ["dubai", "Dubai"], ["mumbai", "Mumbai"], ["delhi", "Delhi"],
  ["singapore", "Singapore"], ["hong kong", "Hong Kong"], ["seoul", "Seoul"],
  ["beijing", "Beijing"], ["shanghai", "Shanghai"], ["sydney", "Sydney"],
  ["melbourne", "Melbourne"], ["buenos aires", "Buenos Aires"],
  ["mexico city", "Mexico City"], ["havana", "Havana"], ["lima", "Lima"],
  ["bogota", "Bogotá"], ["cusco", "Cusco"], ["marrakech", "Marrakech"],
  ["cape town", "Cape Town"], ["nairobi", "Nairobi"], ["accra", "Accra"],
  ["dakar", "Dakar"], ["lagos", "Lagos"], ["edinburgh", "Edinburgh"],
  ["dublin", "Dublin"], ["montreal", "Montreal"], ["toronto", "Toronto"],
  ["san francisco", "San Francisco"], ["los angeles", "Los Angeles"],
  ["new orleans", "New Orleans"], ["austin", "Austin"], ["chicago", "Chicago"],
  ["salvador", "Salvador"], ["recife", "Recife"], ["oaxaca", "Oaxaca"],
  ["venice", "Venice"], ["florence", "Florence"], ["seville", "Seville"],
  ["granada", "Granada"], ["porto", "Porto"], ["munich", "Munich"],
  ["cologne", "Cologne"], ["zurich", "Zurich"], ["bruges", "Bruges"],
  ["nice", "Nice"], ["cannes", "Cannes"], ["avignon", "Avignon"],
  ["varanasi", "Varanasi"], ["jaipur", "Jaipur"], ["kathmandu", "Kathmandu"],
  ["hanoi", "Hanoi"], ["bali", "Bali"], ["chiang mai", "Chiang Mai"],
  ["luang prabang", "Luang Prabang"], ["phnom penh", "Phnom Penh"],
  ["lhasa", "Lhasa"], ["taipei", "Taipei"], ["osaka", "Osaka"],
  ["las vegas", "Las Vegas"], ["vegas", "Las Vegas"],
  ["la", "Los Angeles"], ["ny", "New York"], ["nyc", "New York"],
  ["sf", "San Francisco"], ["dc", "Washington"], ["nola", "New Orleans"],
]);

// ── Holidays (dates for the edition live in holidays.js) ──
// Build a quick-lookup: lowercase pattern → holiday entry
const HOLIDAY_MAP = new Map();
for (const h of HOLIDAYS) {
  for (const p of h.patterns) {
    HOLIDAY_MAP.set(p.toLowerCase(), h);
  }
}

/**
 * Check if text contains a known holiday. Returns { holiday, start, end } or null.
 */
function matchHoliday(text) {
  const lower = text.toLowerCase().trim();
  // Try longest patterns first (multi-word) to avoid partial matches
  const sorted = [...HOLIDAY_MAP.entries()].sort((a, b) => b[0].length - a[0].length);
  for (const [pattern, holiday] of sorted) {
    if (lower.includes(pattern)) {
      return holiday;
    }
  }
  return null;
}

// ── Lightweight spell correction ──

// Damerau-Levenshtein distance (handles transpositions like "japsn" → "japan")
function dlDist(a, b) {
  const la = a.length, lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;
  const d = Array.from({ length: la + 1 }, () => new Uint8Array(lb + 1));
  for (let i = 0; i <= la; i++) d[i][0] = i;
  for (let j = 0; j <= lb; j++) d[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + cost);
      }
    }
  }
  return d[la][lb];
}

// Build spell-check dictionary: lowercase → canonical form
const _SPELL_DICT = new Map();
function _addWord(lower, canonical) {
  if (lower.length >= 3 && !_SPELL_DICT.has(lower)) _SPELL_DICT.set(lower, canonical);
}
// Countries
for (const [lower, canonical] of ALL_COUNTRIES_LOWER) _addWord(lower, canonical.toLowerCase());
// Cities
for (const [lower, canonical] of KNOWN_CITIES) {
  // Multi-word cities: add both full and individual words
  _addWord(lower, canonical.toLowerCase());
  if (lower.includes(" ")) for (const w of lower.split(" ")) _addWord(w, w);
}
// Months
for (const m of Object.keys(MONTH_NAMES)) _addWord(m, m);
// Categories
for (const c of CATEGORY_NAMES) _addWord(c.toLowerCase(), c.toLowerCase());
// Seasons
for (const s of SEASON_NAMES) _addWord(s, s);
// Holiday patterns
for (const [p] of HOLIDAY_MAP) {
  _addWord(p, p);
  if (p.includes(" ")) for (const w of p.split(" ")) _addWord(w, w);
}
// Subregion aliases
for (const alias of SUBREGION_ALIASES.keys()) {
  _addWord(alias, alias);
  if (alias.includes(" ")) for (const w of alias.split(" ")) _addWord(w, w);
}
// Common search terms
for (const w of ["festival", "festivals", "music", "art", "culture", "food", "film",
  "dance", "carnival", "heritage", "theater", "theatre", "literary", "religious",
  "sports", "nature", "craft", "design", "fashion", "architecture", "adventure",
  "wellness", "science", "technology", "education", "historical", "folk", "national",
  // Time/date keywords — must be recognized so spell-check doesn't mangle them
  "today", "now", "tonight", "tomorrow", "soon", "upcoming", "coming", "anytime", "whenever",
  "this", "next", "week", "month", "weekend", "year", "early", "mid", "late",
  "through", "thru", "until", "free", "paid", "ticketed", "admission"]) {
  _addWord(w, w);
}

// "São Paulo" and "sao paulo" are the same words
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[øØ]/g, "o").replace(/ł/g, "l").replace(/Ł/g, "L").replace(/ß/g, "ss").replace(/ı/g, "i").replace(/[’‘]/g, "'");
const _plain = new Map();
function fold(s) {
  let out = _plain.get(s);
  if (out === undefined) _plain.set(s, out = plain(s).toLowerCase());
  return out;
}

// The words and cities of the events themselves: never misspellings, whatever they resemble
const _EVENT_WORDS = new Set([...ALL_COUNTRIES_LOWER.keys()].flatMap((name) => fold(name).split(/[^\p{L}]+/u)).filter((w) => w.length > 2));
const _NAMES = []; // [name as typed words, event, the same with its city]
const nameKey = (s) => ` ${fold(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w && w !== String(YEAR)).join(" ")} `;
export function learnEvents(festivals) {
  const cities = new Map();
  _NAMES.length = 0;
  for (const f of festivals) {
    for (const name of [f.name, ...(f.aliases || [])]) _NAMES.push([nameKey(name), f, nameKey(`${name} ${f.city || ""}`)]);
    for (const text of [f.name, f.city, f.country, f.venue, f.building, ...(f.aliases || [])]) {
      for (const w of fold(text || "").split(/[^\p{L}\p{N}]+/u)) if (w.length > 2) _EVENT_WORDS.add(w);
    }
    if (f.city) cities.set(fold(f.city), [f.city, (cities.get(fold(f.city))?.[1] ?? 0) + 1]);
  }
  for (const [key, [name, events]] of cities) {
    if (events > 1 && key.length > 3 && !KNOWN_CITIES.has(key) && !_SPELL_DICT.has(key) && !STOP_WORDS.has(key)) KNOWN_CITIES.set(key, name);
  }
}

// Called only on an empty search. One unambiguous city typo is a choice,
// never a rewrite of an event name, a date, or the text being typed.
export function suggestCity(query) {
  const match = /^(.*?\bin\s+)?([\p{L}]{5,32})$/iu.exec(query.trim());
  if (!match) return null;
  const word = fold(match[2]);
  if (_EVENT_WORDS.has(word) || _SPELL_DICT.has(word) || KNOWN_CITIES.has(word)) return null;
  let city;
  for (const [key, name] of KNOWN_CITIES) {
    if (Math.abs(key.length - word.length) > 1 || key.includes(" ") || dlDist(word, key) !== 1) continue;
    if (city && city !== name) return null;
    city = name;
  }
  return city ? (match[1] || "") + city : null;
}

// "Viña del Mar" is not a day in March, nor "La Tomatina" in Los Angeles. When the
// words are an event's name, and reading them as a place or a date would miss that
// very event, they are the name.
function readAsName(query, result) {
  const key = nameKey(query), words = key.trim().split(" ");
  if (words.length < 2) return result;
  const exact = _NAMES.filter(([name]) => name === key).map(([, f]) => f);
  // Part of a name counts only if the other reading left words over: "South Korea" is a country, not a match.
  const told = words.filter((w) => !STOP_WORDS.has(w));
  const telling = result.name && told.length > 1 && told.some((w) => w.length > 3);
  const having = telling || exact.length ? _NAMES.filter(([, , all]) => told.every((w) => all.includes(` ${w} `))).map(([, f]) => f) : [];
  const named = exact.length ? exact : having;
  if (named.length && !searchFestivals(named, result).length) result = { raw: result.raw, name: result.raw, named: new Set([...exact, ...having].map((f) => f.id)) };
  if (exact.length) result.exact = new Set(exact.map((f) => f.id));
  return result;
}

/**
 * Correct typos in query text. Only fixes single words that are close to a known term.
 * Returns the corrected string.
 */
function spellCorrect(text, skipLastWord = false) {
  const words = text.split(/(\s+)/); // preserve whitespace tokens
  // Optionally skip the last non-whitespace token (user may still be typing it)
  let lastWordIdx = -1;
  if (skipLastWord) {
    for (let i = words.length - 1; i >= 0; i--) {
      if (!/^\s*$/.test(words[i])) { lastWordIdx = i; break; }
    }
  }
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^\s*$/.test(w)) continue; // whitespace separator
    if (i === lastWordIdx) continue; // skip word being typed
    const lower = w.toLowerCase();
    if (lower.length < 3) continue; // too short to correct
    if (_SPELL_DICT.has(lower) || _EVENT_WORDS.has(fold(lower))) continue; // already known
    if (STOP_WORDS.has(lower)) continue;

    // Find closest match — distance 1 only to avoid false positives
    let bestWord = null;
    for (const [dictWord] of _SPELL_DICT) {
      if (Math.abs(dictWord.length - lower.length) > 1) continue;
      if (dlDist(lower, dictWord) <= 1) {
        bestWord = dictWord;
        break;
      }
    }
    if (bestWord) {
      // Preserve original casing style (all-lower, Title, UPPER)
      if (w === w.toUpperCase() && w.length > 1) {
        words[i] = bestWord.toUpperCase();
      } else if (w[0] === w[0].toUpperCase()) {
        words[i] = bestWord[0].toUpperCase() + bestWord.slice(1);
      } else {
        words[i] = bestWord;
      }
    }
  }
  return words.join("");
}

// ── Query parser ──

/**
 * Parse a natural-language search string into structured filter dimensions.
 * Returns: { name?, cities?, countries?, subregions?, categories?, dateRange?, months?, raw }
 */
export function parseSearchQuery(query) {
  const corrected = spellCorrect(plain(query.trim()));
  const raw = corrected;
  if (!raw) return { raw };

  let remaining = raw;
  const result = { raw };

  // Pass 1: Extract date ranges and months
  remaining = extractDates(remaining, result);

  // Pass 2: Extract locations (cities, subregions, countries)
  remaining = extractLocations(remaining, result);

  // Pass 2.5: Resolve season → dateRange (needs location for hemisphere)
  if (result._season) {
    resolveSeason(result);
    delete result._season;
  }

  // Pass 3: Extract categories
  remaining = extractCategories(remaining, result);

  // Pass 3.5: Extract Free vs Paid / Ticketed admission filter
  remaining = extractAccess(remaining, result);

  // Pass 4: Whatever remains is the name search
  const nameClean = remaining
    .replace(/[,;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(w => !STOP_WORDS.has(w.toLowerCase()))
    .join(" ")
    .trim();

  if (nameClean.length > 1) {
    result.name = nameClean;
  }

  // NOTE: categories stay as category filters, not copied into name.
  // "music" → categories:["Music"], matches all music-tagged events.
  // "rio carnival" → city=Rio, categories:["Carnival"], matches carnival events in Rio.

  // Pass 5: Holiday awareness — if no date was set, check if query matches a known holiday
  // This lets "thanksgiving", "valentines day europe", "diwali" etc. move the slider
  if (!result.dateRange && !result.months?.length && !result.snapToToday) {
    const holiday = matchHoliday(raw);
    if (holiday) {
      result.dateRange = { start: holiday.start, end: holiday.end };
      result.holidayDate = true; // soft filter — don't exclude festivals with missing dates
    }
  }

  return readAsName(query, result);
}

function extractDates(text, result) {
  let remaining = text;

  // Pattern A: Full-year keywords — "anytime", "whenever", "year round", "this year", "soon", etc.
  const anytimePattern = /\b(anytime|any\s*time|any\s*date|whenever|year[\s-]*round|all\s*year|this\s*year|soon|upcoming|coming\s*up)\b/gi;
  if (anytimePattern.test(remaining)) {
    result.fullYear = true;
    result.dateRange = { start: `${YEAR}-01-01`, end: `${YEAR}-12-31` };
    remaining = remaining.replace(anytimePattern, " ");
    return remaining;
  }

  // Pattern R: Relative-to-today keywords
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  // "today", "now", "tonight" → snap slider to today, no date filtering
  const todayPattern = /\b(today|now|tonight)\b/gi;
  if (todayPattern.test(remaining)) {
    result.snapToToday = true;
    result.period = remaining.match(todayPattern)[0].toLowerCase();
    remaining = remaining.replace(todayPattern, " ");
    return remaining;
  }

  // "tomorrow" → snap slider to tomorrow, no date filtering (use location fallback)
  const tomorrowPattern = /\btomorrow\b/gi;
  if (tomorrowPattern.test(remaining)) {
    const tmrw = new Date(now); tmrw.setDate(now.getDate() + 1);
    result.snapToDay = fmtDate(tmrw);
    remaining = remaining.replace(tomorrowPattern, " ");
    return remaining;
  }

  // "soon", "upcoming", "coming up" → today + 3 weeks
  const soonPattern = /\b(soon|upcoming|coming\s+up)\b/gi;
  if (soonPattern.test(remaining)) {
    const end = new Date(now);
    end.setDate(now.getDate() + 21);
    result.dateRange = { start: fmtDate(now), end: fmtDate(end) };
    remaining = remaining.replace(soonPattern, " ");
    return remaining;
  }

  // "this week"
  const thisWeekPattern = /\bthis\s+week\b/gi;
  if (thisWeekPattern.test(remaining)) {
    const dayOfWeek = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    result.dateRange = { start: fmtDate(monday), end: fmtDate(sunday) };
    remaining = remaining.replace(thisWeekPattern, " ");
    return remaining;
  }

  // "next week"
  const nextWeekPattern = /\bnext\s+week\b/gi;
  if (nextWeekPattern.test(remaining)) {
    const dayOfWeek = now.getDay();
    const nextMon = new Date(now);
    nextMon.setDate(now.getDate() + (7 - (dayOfWeek + 6) % 7));
    const nextSun = new Date(nextMon);
    nextSun.setDate(nextMon.getDate() + 6);
    result.dateRange = { start: fmtDate(nextMon), end: fmtDate(nextSun) };
    remaining = remaining.replace(nextWeekPattern, " ");
    return remaining;
  }

  // "this weekend"
  const thisWeekendPattern = /\bthis\s+weekend\b/gi;
  if (thisWeekendPattern.test(remaining)) {
    const dayOfWeek = now.getDay();
    const saturday = new Date(now);
    saturday.setDate(now.getDate() + ((6 - dayOfWeek + 7) % 7));
    const sunday = new Date(saturday);
    sunday.setDate(saturday.getDate() + 1);
    result.dateRange = { start: fmtDate(saturday), end: fmtDate(sunday) };
    remaining = remaining.replace(thisWeekendPattern, " ");
    return remaining;
  }

  // "this month"
  const thisMonthPattern = /\bthis\s+month\b/gi;
  if (thisMonthPattern.test(remaining)) {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    result.dateRange = { start: fmtDate(first), end: fmtDate(last) };
    remaining = remaining.replace(thisMonthPattern, " ");
    return remaining;
  }

  // "next month"
  const nextMonthPattern = /\bnext\s+month\b/gi;
  if (nextMonthPattern.test(remaining)) {
    const first = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth() + 2, 0);
    result.dateRange = { start: fmtDate(first), end: fmtDate(last) };
    remaining = remaining.replace(nextMonthPattern, " ");
    return remaining;
  }

  // "next N weeks", "next few weeks", "next couple weeks", "coming weeks"
  const nextWeeksPattern = /\b(?:next|coming)\s+(\d+|few|couple(?:\s+of)?)\s+weeks\b/gi;
  const nextWeeksMatch = remaining.match(nextWeeksPattern);
  if (nextWeeksMatch) {
    const inner = nextWeeksMatch[0].toLowerCase();
    let n = 3; // default for "few"/"couple"
    const numMatch = inner.match(/(\d+)/);
    if (numMatch) n = parseInt(numMatch[1], 10);
    const end = new Date(now);
    end.setDate(now.getDate() + n * 7);
    result.dateRange = { start: fmtDate(now), end: fmtDate(end) };
    remaining = remaining.replace(nextWeeksPattern, " ");
    return remaining;
  }

  // "next N months", "next few months", "next couple months", "coming months", "next months"
  const nextMonthsPattern = /\b(?:next|coming)\s+(\d+|few|couple(?:\s+of)?)?\s*months\b/gi;
  const nextMonthsMatch = remaining.match(nextMonthsPattern);
  if (nextMonthsMatch) {
    const inner = nextMonthsMatch[0].toLowerCase();
    let n = 3; // default for "few"/"couple"/"next months"
    const numMatch = inner.match(/(\d+)/);
    if (numMatch) n = parseInt(numMatch[1], 10);
    else if (/couple/.test(inner)) n = 2;
    const end = new Date(now);
    end.setMonth(now.getMonth() + n);
    result.dateRange = { start: fmtDate(now), end: fmtDate(end) };
    remaining = remaining.replace(nextMonthsPattern, " ");
    return remaining;
  }

  // Pattern S: Season keywords — "winter", "early summer", "late fall", etc.
  const seasonPattern = /(?<![-\w])(early|mid|late)?\s*(winter|spring|summer|fall|autumn)(?![-\w])/gi;
  const seasonMatch = remaining.match(seasonPattern);
  if (seasonMatch) {
    const m = seasonMatch[0].trim().toLowerCase().split(/\s+/);
    const modifier = m.length > 1 ? m[0] : null;
    const seasonName = m.length > 1 ? m[1] : m[0];
    result._season = { name: seasonName, modifier };
    remaining = remaining.replace(seasonPattern, " ");
    return remaining; // seasons override other date patterns
  }

  // Pattern 0: Relative date modifiers — "early/mid/late [month]"
  // e.g. "mid may", "late july", "early march", "mid may, late july"
  const relativePattern = new RegExp(
    "\\b(early|mid|late)\\s+(" + MONTH_RE + ")\\b", "gi"
  );
  const relativeMatches = [...remaining.matchAll(relativePattern)];
  if (relativeMatches.length > 0) {
    const dateRanges = [];
    for (const m of relativeMatches) {
      const modifier = m[1].toLowerCase();
      const month = MONTH_NAMES[m[2].toLowerCase()];
      const lastDay = DAYS_IN_MONTH[month];
      let startDay, endDay;
      if (modifier === "early") { startDay = 1; endDay = 10; }
      else if (modifier === "mid") { startDay = 10; endDay = 20; }
      else { startDay = 20; endDay = lastDay; }
      dateRanges.push({
        start: `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(startDay).padStart(2, "0")}`,
        end: `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`,
        month,
      });
      remaining = remaining.replace(m[0], " ");
    }
    if (dateRanges.length === 1) {
      result.dateRange = { start: dateRanges[0].start, end: dateRanges[0].end };
    } else {
      // Multiple relative dates → combine into a broader date range
      // Sort by start date and span from earliest to latest
      dateRanges.sort((a, b) => a.start.localeCompare(b.start));
      result.dateRange = {
        start: dateRanges[0].start,
        end: dateRanges[dateRanges.length - 1].end,
      };
      // Also store individual months for broader matching
      result.months = [...new Set(dateRanges.map(d => d.month))];
    }
    return remaining;
  }

  // Range separator: dash, en-dash, em-dash, "to", "through", "thru", "until"
  const SEP = "(?:\\s*[-–—]\\s*|\\s+(?:to|through|thru|until)\\s+)";

  // Pattern 1: "Month DD - DD" (same month range)
  const sameMonthRange = remaining.match(
    new RegExp("\\b(" + MONTH_RE + ")\\s+(\\d{1,2})" + SEP + "(\\d{1,2})\\b", "i")
  );
  if (sameMonthRange) {
    const month = MONTH_NAMES[sameMonthRange[1].toLowerCase()];
    const d1 = parseInt(sameMonthRange[2]);
    const d2 = parseInt(sameMonthRange[3]);
    result.dateRange = {
      start: `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(d1).padStart(2, "0")}`,
      end: `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(d2).padStart(2, "0")}`,
    };
    remaining = remaining.replace(sameMonthRange[0], " ");
    return remaining;
  }

  // Pattern 2: "Month DD - Month DD" (cross-month range)
  const crossMonthRange = remaining.match(
    new RegExp("\\b(" + MONTH_RE + ")\\s+(\\d{1,2})" + SEP + "(" + MONTH_RE + ")\\s+(\\d{1,2})\\b", "i")
  );
  if (crossMonthRange) {
    const m1 = MONTH_NAMES[crossMonthRange[1].toLowerCase()];
    const d1 = parseInt(crossMonthRange[2]);
    const m2 = MONTH_NAMES[crossMonthRange[3].toLowerCase()];
    const d2 = parseInt(crossMonthRange[4]);
    result.dateRange = {
      start: `${YEAR}-${String(m1 + 1).padStart(2, "0")}-${String(d1).padStart(2, "0")}`,
      end: `${YEAR}-${String(m2 + 1).padStart(2, "0")}-${String(d2).padStart(2, "0")}`,
    };
    remaining = remaining.replace(crossMonthRange[0], " ");
    return remaining;
  }

  // Pattern 2b: Numeric date range "M/D - M/D" (e.g. "8/5 - 11/6")
  const numericRange = remaining.match(
    new RegExp("\\b(\\d{1,2})/(\\d{1,2})" + SEP + "(\\d{1,2})/(\\d{1,2})\\b")
  );
  if (numericRange) {
    const m1 = parseInt(numericRange[1]) - 1; // 0-indexed
    const d1 = parseInt(numericRange[2]);
    const m2 = parseInt(numericRange[3]) - 1;
    const d2 = parseInt(numericRange[4]);
    if (m1 >= 0 && m1 <= 11 && m2 >= 0 && m2 <= 11 && d1 >= 1 && d1 <= 31 && d2 >= 1 && d2 <= 31) {
      const startYear = YEAR;
      const endYear = m2 < m1 ? YEAR + 1 : YEAR; // wrap if end month < start month
      result.dateRange = {
        start: `${startYear}-${String(m1 + 1).padStart(2, "0")}-${String(d1).padStart(2, "0")}`,
        end: `${endYear}-${String(m2 + 1).padStart(2, "0")}-${String(d2).padStart(2, "0")}`,
      };
      remaining = remaining.replace(numericRange[0], " ");
      return remaining;
    }
  }

  // Pattern 2c: Single numeric date "M/D" (e.g. "8/5")
  const numericSingle = remaining.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (numericSingle) {
    const month = parseInt(numericSingle[1]) - 1;
    const day = parseInt(numericSingle[2]);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      result.dateRange = {
        start: `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        end: `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      };
      remaining = remaining.replace(numericSingle[0], " ");
      return remaining;
    }
  }

  // Pattern 3: Single date "Month DD"
  const singleDate = remaining.match(
    new RegExp("\\b(" + MONTH_RE + ")\\s+(\\d{1,2})\\b", "i")
  );
  if (singleDate) {
    const month = MONTH_NAMES[singleDate[1].toLowerCase()];
    const day = parseInt(singleDate[2]);
    result.dateRange = {
      start: `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      end: `${YEAR}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    };
    remaining = remaining.replace(singleDate[0], " ");
    return remaining;
  }

  // Pattern 4: Month names (possibly comma-separated)
  const months = [];
  const monthTokens = [];
  const words = remaining.split(/[\s,;]+/);
  for (const word of words) {
    const lower = word.toLowerCase();
    if (MONTH_NAMES[lower] !== undefined) {
      months.push(MONTH_NAMES[lower]);
      monthTokens.push(word);
    }
  }
  if (months.length > 0) {
    result.months = months;
    for (const token of monthTokens) {
      remaining = remaining.replace(new RegExp("\\b" + escapeRegex(token) + "\\b", "i"), " ");
    }
  }

  return remaining;
}

function extractLocations(text, result) {
  let remaining = text;

  // Check for "anywhere" / "worldwide"
  if (/\banywhere\b|\bworldwide\b|\bglobal\b/i.test(remaining)) {
    remaining = remaining.replace(/\b(anywhere|worldwide|global)\b/gi, " ");
    return remaining;
  }

  // A country's whole name comes first, or South Africa turns into southern Africa and Puerto Rico into Rio
  const countries = [];
  const countryNames = [...ALL_COUNTRIES_LOWER.entries()]
    .filter(([, v]) => v !== null)
    .sort((a, b) => b[0].length - a[0].length);
  const takeCountry = (names) => {
    if (countries.length) return;
    const low = remaining.toLowerCase();
    for (const [lowerName, name] of names) {
      if (!low.includes(lowerName)) continue; // a pattern for every name in the world took longer than all the rest
      const pattern = new RegExp("(?<![\\p{L}])(?:in\\s+)?" + escapeRegex(lowerName) + "(?![\\p{L}])", "iu");
      if (!pattern.test(remaining)) continue;
      countries.push(name);
      remaining = remaining.replace(pattern, " ");
      return;
    }
  };
  takeCountry(countryNames.filter(([name]) => /[\s-]/.test(name)));

  // Then city names (multi-word, longest first)
  const cities = [];
  const sortedCities = [...KNOWN_CITIES.keys()].sort((a, b) => b.length - a.length);
  const lowText = remaining.toLowerCase();
  for (const cityKey of sortedCities) {
    if (!lowText.includes(cityKey.toLowerCase())) continue;
    const pattern = new RegExp("\\b(?:in\\s+)?" + escapeRegex(cityKey) + "\\b", "i");
    if (pattern.test(remaining)) {
      cities.push(KNOWN_CITIES.get(cityKey));
      remaining = remaining.replace(pattern, " ");
      break; // Usually one city per query
    }
  }
  if (cities.length > 0) result.cities = cities;

  // Check for subregion aliases (multi-word, check longest first)
  const subregions = [];
  const sortedAliases = [...SUBREGION_ALIASES.keys()].sort((a, b) => b.length - a.length);
  for (const alias of sortedAliases) {
    const pattern = new RegExp("\\b(?:in\\s+)?" + escapeRegex(alias) + "\\b", "i");
    if (pattern.test(remaining)) {
      const resolved = SUBREGION_ALIASES.get(alias);
      if (resolved) subregions.push(...resolved);
      remaining = remaining.replace(pattern, " ");
    }
  }

  takeCountry(countryNames);

  if (subregions.length > 0) result.subregions = [...new Set(subregions)];
  if (countries.length > 0) result.countries = countries;

  return remaining;
}

function extractCategories(text, result) {
  let remaining = text;
  const categories = [];

  for (const cat of CATEGORY_NAMES) {
    const pattern = new RegExp("\\b" + escapeRegex(cat) + "\\b", "i");
    if (pattern.test(remaining)) {
      categories.push(cat);
      remaining = remaining.replace(pattern, " ");
    }
  }

  // Also check adjective forms
  const adjectives = {
    "musical": "Music", "artistic": "Art", "literary": "Literary",
    "cultural": "Culture", "religious": "Religious", "historical": "Historical",
    "educational": "Education", "scientific": "Science", "technological": "Technology",
    "tech": "Technology", "typographic": "Design",
    "culinary": "Food", "gastronomic": "Food", "sporting": "Sports",
  };
  for (const [adj, cat] of Object.entries(adjectives)) {
    const pattern = new RegExp("\\b" + adj + "\\b", "i");
    if (pattern.test(remaining)) {
      if (!categories.includes(cat)) categories.push(cat);
      remaining = remaining.replace(pattern, " ");
    }
  }

  if (categories.length > 0) result.categories = categories;
  return remaining;
}

function extractAccess(text, result) {
  let remaining = text;
  const freeRe = /\b(?:free\s+(?:public\s+)?(?:admission|entry)|admission[- ]free|free)\b/i;
  const paidRe = /\b(?:ticketed|paid\s+(?:admission|entry)|paid)\b/i;
  if (freeRe.test(remaining) && !/\bvisa[- ]?free\b/i.test(remaining)) {
    result.access = "free";
    remaining = remaining.replace(freeRe, " ");
  } else if (paidRe.test(remaining)) {
    result.access = "paid";
    remaining = remaining.replace(paidRe, " ");
  }
  return remaining;
}

// ── Season resolution ──

/**
 * Resolve a stored _season into dateRange/months based on hemisphere of the location.
 */
function resolveSeason(result) {
  const season = result._season;
  if (!season) return;

  // Determine hemisphere from extracted location
  let isSouthern = false;
  if (result.countries?.length) {
    isSouthern = result.countries.some(c => SOUTHERN_HEMISPHERE_COUNTRIES.has(c));
  }
  if (!isSouthern && result.cities?.length) {
    isSouthern = result.cities.some(c => SOUTHERN_HEMISPHERE_CITIES.has(c));
  }

  const seasonTable = isSouthern ? SH_SEASONS : NH_SEASONS;
  const entry = seasonTable[season.name];
  if (!entry) return;

  // Get the month(s) based on modifier
  const months = season.modifier ? entry[season.modifier] : entry.months;
  if (!months || months.length === 0) return;

  // Convert to dateRange spanning start of first month to end of last month
  const sortedMonths = [...months].sort((a, b) => a - b);
  // Handle winter wrapping (Dec=11, Jan=0, Feb=1)
  const hasWrap = sortedMonths.includes(11) && sortedMonths.includes(0);
  let startMonth, endMonth;
  if (hasWrap) {
    // Wrapping range: keep same year so dateScore uses year-wrap logic (start > end)
    // e.g. winter → start Dec 1, end Feb 28 (same year = intentional wrap signal)
    startMonth = 11;
    endMonth = Math.max(...sortedMonths.filter(m => m < 6));
  } else {
    startMonth = sortedMonths[0];
    endMonth = sortedMonths[sortedMonths.length - 1];
  }

  const lastDay = new Date(YEAR, endMonth + 1, 0).getDate();
  result.dateRange = {
    start: `${YEAR}-${String(startMonth + 1).padStart(2, "0")}-01`,
    end: `${YEAR}-${String(endMonth + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
  };
  result.months = months;
}

// ── Festival matching ──

/**
 * Keep search and the rotating suggestions on the same eligibility rules.
 */
function hasSearchCriteria(parsed) {
  return parsed.name || parsed.cities || parsed.countries ||
    parsed.subregions || parsed.categories || parsed.dateRange || parsed.months || parsed.access;
}

export function searchFestivals(festivals, parsed) {
  if (!festivals || !parsed || !hasSearchCriteria(parsed)) return [];

  const scored = [];
  for (const f of festivals) {
    const s = scoreFestival(f, parsed);
    if (s > 0) scored.push({ festival: f, score: s });
  }

  // A tour or a talk of an event that is itself in the list comes after the events, unless a name was typed
  if (!parsed.name) {
    const listed = new Set(scored.map((s) => s.festival.id));
    for (const s of scored) if (s.festival.parentId && listed.has(s.festival.parentId)) s.score -= 100;
  }

  scored.sort((a, b) => b.score - a.score || (b.festival.rank ?? 0) - (a.festival.rank ?? 0) || String(a.festival.start).localeCompare(b.festival.start));
  return scored.map(s => s.festival);
}

// How well an event answers the words typed; 0 when it does not. The score says only what was asked for:
// this name, this place, this kind. Among the events that answer equally, the most remarkable comes first (its rank).
// So nothing about the event itself belongs here: not its length, its category within the kind, its price or how sure
// its dates are. The rank knows those already, and any point here would outweigh all of it.
function scoreFestival(festival, parsed) {
  if (parsed.named && !parsed.named.has(festival.id)) return 0; // a name was typed: only what has its words
  let score = 0;
  let hasAnyFilter = false;

  // 1. Name match — checks against festival.name AND festival.city (0–40)
  if (parsed.name) {
    hasAnyFilter = true;
    const nameScore = nameAndCityScore(festival, parsed.name);
    if (nameScore === 0) return 0;
    score += nameScore;
  }

  // 2. City match (0–25)
  if (parsed.cities?.length) {
    hasAnyFilter = true;
    const ctyScore = cityScore(festival, parsed);
    if (ctyScore === 0) return 0;
    score += ctyScore;
  }

  // 3. Location match — country/subregion (0–25)
  if (parsed.countries?.length || parsed.subregions?.length) {
    hasAnyFilter = true;
    const locScore = locationScore(festival, parsed);
    if (locScore === 0) return 0;
    score += locScore;
  }

  // 4. Date match (0–20)
  // When date comes from holiday awareness, treat as soft filter (bonus) if name also matches
  // so festivals with missing dates (e.g. Macy's Thanksgiving Parade) still appear
  if (parsed.dateRange || parsed.months?.length) {
    hasAnyFilter = true;
    const dScore = dateScore(festival, parsed);
    if (dScore === 0 && !parsed.holidayDate) return 0;
    if (parsed.holidayDate) score += dScore;
  }

  // 5. Category match (0–15)
  // When name search is active (e.g. "rio carnival"), category is a bonus not a hard filter
  // because the same word may match festival names, not just category metadata
  if (parsed.categories?.length) {
    hasAnyFilter = true;
    const cScore = categoryScore(festival, parsed);
    if (cScore === 0 && !parsed.name) return 0; // hard filter only without name
    score += parsed.name ? cScore : cScore > 8 ? 1 : 0; // of this kind, before what only mentions it
  }

  // 5.5. Free vs Paid admission filter (0–15)
  if (parsed.access) {
    hasAnyFilter = true;
    const kind = inferAccess(festival);
    if (parsed.access === "free") {
      if (kind !== "public" && kind !== "mixed") return 0;
    } else if (parsed.access === "paid") {
      if (kind !== "ticketed" && kind !== "lottery") return 0;
    }
  }

  if (!hasAnyFilter) return 0;

  // 6. What was called off comes last
  score += isOff(festival) ? 1 : 200;

  // 7. The event with exactly this name comes first
  if (parsed.exact?.has(festival.id)) score += 100;

  return score;
}

/**
 * Score a festival name + city against a query name string.
 * Much stricter than before: no accidental substring matches on short words.
 */
// The same feast under the names it goes by.
const TRADITIONS = [
  ["christmas", "xmas", "christkindl", "weihnacht", "navidad", "natale", "noel", "posadas", "simbang gabi", "rabanos"],
  ["easter", "semana santa", "holy week", "pascua", "pasqua"],
  ["ramadan", "iftar"],
  ["eid al-adha", "hajj"],
  ["new year's eve", "new years eve", "nye", "hogmanay", "silvester"],
  ["carnival", "carnaval", "carnevale", "karneval", "fasnacht", "mardi gras"],
];
function traditionScore(festival, query) {
  const asked = fold(query), name = fold(festival.name), occasion = fold(festival.occasion || "").split(/[^\p{L}\p{N}]+/u);
  const feast = TRADITIONS.find((names) => names.includes(asked));
  const says = (n) => new RegExp(`(?<!\\p{L})${escapeRegex(n)}${n.length < 4 ? "(?!\\p{L})" : ""}`, "u").test(name); // Christkindlesmarkt, but not Nyepi
  return feast?.some(says) || asked.split(" ").every((w) => occasion.includes(w)) ? 12 : 0; // after what has the very word in its name
}

let _whole = ["", null];
function wholeWords(text) {
  if (_whole[0] !== text) _whole = [text, new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(text)}(?![\\p{L}\\p{N}])`, "u")];
  return _whole[1];
}

function nameAndCityScore(festival, queryName) {
  // Try the festival's names first, then where it is held
  for (const name of [festival.name, ...(festival.aliases || [])]) {
    const nameScore = strictFuzzyScore(name, queryName);
    if (nameScore > 0) return nameScore;
  }
  for (const place of [festival.venue, festival.building, festival.room]) {
    const placeScore = place ? strictFuzzyScore(place, queryName) : 0;
    if (placeScore > 0) return Math.min(placeScore, 25);
  }

  // Also try matching against "name + city" combined and city alone
  if (festival.city) {
    const cityScore = strictFuzzyScore(festival.city, queryName);
    if (cityScore > 0) return Math.min(cityScore, 25); // city-only match capped lower
    // Try combined "City Festival Name"
    const combined = festival.name + " " + festival.city;
    const combinedScore = strictFuzzyScore(combined, queryName);
    if (combinedScore > 0) return combinedScore;
  }

  const tScore = traditionScore(festival, queryName);
  if (tScore > 0) return tScore;

  // Match distinctive 4+ char terms inside verified editorial prose (desc + details), capped below title/venue hits
  const qFold = fold(queryName).trim();
  if (qFold.length >= 3) {
    const prose = fold(`${festival.desc || ""} ${festival.details || ""} ${festival.highlights?.shows.map(s => s.label).join(" ") || ""}`);
    // Also "Kerala’s" and "Kerala,". Three letters only as a name: Goa, but not any sea or sun.
    if (qFold.length > 3 ? wholeWords(qFold).test(prose) : wholeWords(qFold[0].toUpperCase() + qFold.slice(1)).test(plain(`${festival.desc || ""} ${festival.details || ""}`))) return 18;
    const qWords = qFold.split(/\s+/).filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
    if (qWords.length >= 2 && qWords.every((w) => prose.includes(w))) return 15;
  }

  return 0;
}

/**
 * Strict fuzzy name scoring — avoids false positives from short substring matches.
 */
function strictFuzzyScore(targetStr, queryStr) {
  const target = fold(targetStr);
  const query = fold(queryStr);

  // Exact match
  if (target === query) return 40;

  // Full query is a substring of target; a short one only from the start of a word ("Goa" is not in "Ingoa")
  if (query.length > 3 || /[^a-z0-9]/.test(query) ? target.includes(query) : new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(query)}`, "u").test(target)) return 35;

  // Word overlap with strict rules
  const queryWords = query.split(/\s+/).filter(w => w.length > 1);
  if (queryWords.length === 0) return 0;

  // Split target on word boundaries (spaces, hyphens, parens, punctuation)
  const targetWords = target.split(/[\s\-–—(),'.:;!?]+/).filter(w => w.length > 1);

  let matched = 0;
  for (const qw of queryWords) {
    if (wordMatchesAny(qw, targetWords)) matched++;
  }

  const ratio = matched / queryWords.length;

  // Stricter thresholds depending on query length
  if (queryWords.length <= 2) {
    // For short queries (1-2 words), require ALL words to match
    if (ratio >= 1.0) return 30;
    return 0;
  }
  // For 3+ word queries, allow some slack
  if (ratio >= 0.85) return 30;
  if (ratio >= 0.65) return 20;

  return 0;
}

/**
 * Check if a query word matches any target word, with strict rules:
 * - Exact word match always works
 * - One word starts with the other (for prefix matching like "carn" in "carnival")
 * - Substring match only if the shorter string is >= 4 chars (prevents "al" matching "carnevale")
 * - Edit distance fallback for cross-language spellings (e.g. "carnevale" ↔ "carnival")
 */
function wordMatchesAny(queryWord, targetWords) {
  for (const tw of targetWords) {
    // Exact
    if (tw === queryWord) return true;
    // Prefix: one starts with the other
    if (tw.startsWith(queryWord) && queryWord.length >= 3) return true;
    // "marathons" is still a marathon, but "Mara" isn't one
    const nearly = tw.length >= 3 && tw.length >= queryWord.length * 0.7;
    if (nearly && queryWord.startsWith(tw)) return true;
    // Substring containment: only if shorter word is >= 4 chars
    if (queryWord.length >= 4 && tw.includes(queryWord)) return true;
    if (nearly && tw.length >= 4 && queryWord.includes(tw)) return true;
    // Edit distance: for words >= 5 chars, allow up to 30% character difference
    // Handles cross-language spellings: "carnevale" ↔ "carnival", "carnaval" ↔ "carnival"
    if (tw.length >= 5 && queryWord.length >= 5) {
      const maxLen = Math.max(tw.length, queryWord.length);
      const dist = levenshtein(tw, queryWord);
      if (dist / maxLen <= 0.3) return true;
    }
  }
  return false;
}

/**
 * Levenshtein edit distance between two strings.
 */
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function cityScore(festival, parsed) {
  if (!parsed.cities?.length || !festival.city) return 0;
  const fc = fold(festival.city);
  for (const searchCity of parsed.cities) {
    const sc = fold(searchCity);
    if (fc === sc) return 25;
    // Festival city contains search city (e.g. "Rio de Janeiro" contains "Rio")
    if (` ${fc} `.includes(` ${sc} `)) return 22; // whole words: "Nice" isn't in Venice
    // Reverse: only if festival city is a substantial word match
    // (prevents "York" matching "New York" while allowing "New York" to match "New York City")
    if (sc.includes(fc) && fc.length >= sc.length * 0.7) return 20;
  }
  return 0;
}

function locationScore(festival, parsed) {
  if (parsed.countries?.length) {
    for (const searchCountry of parsed.countries) {
      if (countryMatches(festival.country, searchCountry)) return 25;
    }
  }

  if (parsed.subregions?.length) {
    const festRegion = lookupRegion(festival.country);
    if (festRegion) {
      for (const sub of parsed.subregions) {
        if (festRegion.subregion === sub || countryMatches(festival.country, sub)) return 25;
      }
      for (const sub of parsed.subregions) {
        if (festRegion.region === sub) return 20;
      }
    }
  }

  return 0;
}

function dateScore(festival, parsed) {
  if (!festival.start) return 0;

  const fStart = new Date(festival.start);
  if (isNaN(fStart.getTime())) return 0;
  let fEnd = festival.end ? new Date(festival.end) : new Date(fStart);

  // Handle cross-year festivals where end < start (e.g. Dec 30 → Jan 3 same year = data error)
  if (fEnd < fStart) {
    fEnd.setUTCFullYear(fEnd.getUTCFullYear() + 1);
  }

  if (parsed.dateRange) {
    const qStart = new Date(parsed.dateRange.start);
    const qEnd = new Date(parsed.dateRange.end);
    if (qStart <= qEnd) {
      // Normal range — tiered scoring
      const overlaps = fStart <= qEnd && fEnd >= qStart;
      if (!overlaps) return 0;
      // Festival entirely within query range → highest score
      if (fStart >= qStart && fEnd <= qEnd) return 20;
      // Festival overlaps but extends outside → medium score
      return 12;
    } else {
      // Year-wrapping range (e.g., winter: Dec 1 → Feb 28 same year)
      // Festival must overlap Dec→Dec31 OR Jan1→Feb28
      if (fEnd >= qStart || fStart <= qEnd) return 20;
    }
    return 0;
  }

  if (parsed.months?.length) {
    // Use full date-range overlap (not just month numbers) to respect the year
    for (const m of parsed.months) {
      const mStart = new Date(Date.UTC(YEAR, m, 1));
      const mEnd = new Date(Date.UTC(YEAR, m + 1, 0)); // last day of month
      if (fStart <= mEnd && fEnd >= mStart) return 20;
    }
    return 0;
  }

  return 0;
}

function categoryScore(festival, parsed) {
  const festCats = (festival.cat || "").split(/[,;]/).map(c => c.trim()).filter(Boolean);
  const festSupers = festCats.map(c => SUPER_MAP[c] || "Culture");

  for (const searchCat of parsed.categories) {
    // Exact subcategory match
    if (festCats.some(fc => fc.toLowerCase() === searchCat.toLowerCase())) return 15;
    // Supercategory match
    if (festSupers.some(fs => fs.toLowerCase() === searchCat.toLowerCase())) return 12;
    // In the name, other spellings too: "ELBJAZZ" for "jazz", "carnaval" and "carnevale" for "carnival"
    if (strictFuzzyScore(festival.name || "", searchCat) > 0) return 13;
    if (festival.highlights?.shows.some(s => s.label.toLowerCase().includes(searchCat.toLowerCase()))) return 12;
    // Text match: category word appears in name, description, or details (e.g. "orchestra" or "chamber")
    const text = ((festival.name || "") + " " + (festival.desc || "") + " " + (festival.details || "")).toLowerCase();
    if (text.includes(searchCat.toLowerCase())) return 8;
  }

  return 0;
}

// ── Utilities ──

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ── Auto-capitalize known words ──

// Build a lookup of all capitalizable words
const CAPITALIZE_MAP = new Map();

// Month names
for (const [key] of Object.entries(MONTH_NAMES)) {
  if (key.length >= 3) {
    const canonical = key.charAt(0).toUpperCase() + key.slice(1);
    CAPITALIZE_MAP.set(key, canonical);
  }
}

// Country names — capitalize the typed word only, don't replace with aliases
// e.g. "korea" → "Korea" (not "South Korea"), "us" → "US" (not "USA")
for (const [lower, canonical] of ALL_COUNTRIES_LOWER.entries()) {
  if (!canonical) continue;
  // If key equals the lowered canonical, use canonical capitalization
  if (lower === canonical.toLowerCase()) {
    CAPITALIZE_MAP.set(lower, canonical);
  } else {
    // It's an alias — title-case the alias itself, don't replace with canonical
    // Short abbreviations (≤3 chars) go UPPERCASE: us→US, uk→UK, uae→UAE, drc→DRC
    const capitalized = lower.length <= 3
      ? lower.toUpperCase()
      : lower.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    CAPITALIZE_MAP.set(lower, capitalized);
  }
}

// City names — capitalize the typed word only, don't expand aliases
// e.g. "rio" → "Rio" (not "Rio de Janeiro"), always title-case (never all-caps)
// Skip ambiguous short words like "la" (could be Spanish/French article, not Los Angeles)
const SKIP_CAPITALIZE_CITIES = new Set(["la"]);
for (const [lower, canonical] of KNOWN_CITIES.entries()) {
  if (SKIP_CAPITALIZE_CITIES.has(lower)) continue;
  if (lower === canonical.toLowerCase()) {
    CAPITALIZE_MAP.set(lower, canonical);
  } else {
    // Alias — true abbreviations go UPPERCASE (ny→NY, sf→SF), real words title-case (rio→Rio)
    // Heuristic: if alias appears as a word in canonical name, it's a real word, not an abbreviation
    const isAbbrev = lower.length <= 3 && !canonical.toLowerCase().split(/\s+/).some(w => w === lower);
    const capitalized = isAbbrev
      ? lower.toUpperCase()
      : lower.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    CAPITALIZE_MAP.set(lower, capitalized);
  }
}

// Category names
for (const cat of CATEGORY_NAMES) {
  CAPITALIZE_MAP.set(cat.toLowerCase(), cat);
}

// Sort by key length (longest first) for multi-word matching
const CAPITALIZE_ENTRIES = [...CAPITALIZE_MAP.entries()].sort((a, b) => b[0].length - a[0].length);

/**
 * Auto-capitalize known words in a search string.
 * Returns the corrected string, or null if no changes needed.
 */
export function autoCapitalize(text) {
  // First apply spell correction (skip last word — user may still be typing), then capitalize
  let result = spellCorrect(text, true);
  let changed = result !== text;
  for (const [lower, canonical] of CAPITALIZE_ENTRIES) {
    const pattern = new RegExp("\\b" + escapeRegex(lower) + "\\b", "gi");
    result = result.replace(pattern, (match) => {
      if (match !== canonical) {
        changed = true;
        return canonical;
      }
      return match;
    });
  }
  return changed ? result : null;
}

// ── Placeholder examples ──

// ── Search placeholder pool ──
// Built from actual festival data so every suggestion returns results.
// The fallback covers the short interval before the calendar arrives.
export const SEARCH_PLACEHOLDERS = [
  "Music in Barcelona", "Carnival", "Food in Tokyo", "Art in Paris",
  "Diwali, India", "Film in Cannes", "Art in Shanghai", "Jazz", "Holi",
  "summer in Spain", "Religious festivals in Mexico",
];

/**
 * Build a large pool of search suggestions from actual festival data.
 * Every generated query is guaranteed to return ≥1 result.
 * Validate suggestions as they rotate into view, instead of ranking the whole
 * calendar hundreds of times before the first frame.
 */
export function* buildPlaceholders(festivals) {
  function pick(arr) { return arr[Math.random() * arr.length | 0]; }
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.random() * (i + 1) | 0;
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // ── Extract real vocabulary from festival data ──
  const cityCount = {}, countryCount = {}, catCount = {};
  // Track which (cat, country) and (cat, city) pairs actually exist
  const catCountryPairs = new Set();
  const catCityPairs = new Set();
  const monthCountryPairs = new Set();

  const MONTHS = ["January","February","March","April","May","June",
    "July","August","September","October","November","December"];

  for (const f of festivals) {
    if (f.city) cityCount[f.city] = (cityCount[f.city] || 0) + 1;
    if (f.country) countryCount[f.country] = (countryCount[f.country] || 0) + 1;

    const cats = f.cat ? f.cat.split(/[;,]/).map(c => c.trim()).filter(Boolean) : [];
    for (const c of cats) catCount[c] = (catCount[c] || 0) + 1;

    // Track real pairs
    for (const c of cats) {
      if (f.country) catCountryPairs.add(`${c}|||${f.country}`);
      if (f.city) catCityPairs.add(`${c}|||${f.city}`);
    }

    // Track month + country from festival dates
    if (f.start && f.country) {
      const m = parseInt(f.start.slice(5, 7), 10) - 1;
      if (m >= 0 && m < 12) monthCountryPairs.add(`${m}|||${f.country}`);
    }
  }

  // Only use cities/countries/categories that have enough festivals
  const cities = Object.entries(cityCount).filter(([,n]) => n >= 5)
    .sort((a,b) => b[1] - a[1]).map(e => e[0]);
  const countries = Object.entries(countryCount).filter(([,n]) => n >= 10)
    .sort((a,b) => b[1] - a[1]).map(e => e[0]);
  const categories = Object.entries(catCount).filter(([,n]) => n >= 10)
    .sort((a,b) => b[1] - a[1]).map(e => e[0]);

  const pool = new Set();

  // ── 1-dim: bare categories, countries, cities ──
  for (const c of categories) pool.add(c);
  for (let i = 0; i < 25; i++) pool.add(pick(cities));
  for (let i = 0; i < 15; i++) pool.add(pick(countries));

  // Well-known festival names (hand-picked, all present in data)
  const knownNames = [
    "Carnival","Oktoberfest","Mardi Gras","Diwali","Holi","Songkran",
    "Day of the Dead","Hanami","Mid-Autumn Festival","Inti Raymi",
    "Primavera Sound","Tomorrowland","Lollapalooza",
    "Edinburgh Fringe","Berlinale","Venice Biennale",
  ];
  for (const n of knownNames) pool.add(n);

  // ── 2-dim: category + place (only real pairs) ──
  const catCountryArr = [...catCountryPairs].map(s => s.split("|||"));
  const catCityArr = [...catCityPairs].map(s => s.split("|||"));

  // Filter to cities/countries in our pools for quality
  const citySet = new Set(cities);
  const countrySet = new Set(countries);
  const goodCatCity = catCityArr.filter(([,city]) => citySet.has(city));
  const goodCatCountry = catCountryArr.filter(([,ctry]) => countrySet.has(ctry));

  shuffle(goodCatCity);
  shuffle(goodCatCountry);

  for (let i = 0; i < Math.min(50, goodCatCity.length); i++) {
    const [cat, city] = goodCatCity[i];
    pool.add(`${cat} in ${city}`);
  }
  for (let i = 0; i < Math.min(35, goodCatCountry.length); i++) {
    const [cat, ctry] = goodCatCountry[i];
    pool.add(`${cat} in ${ctry}`);
  }

  // month + country (only real pairs)
  const monthCountryArr = [...monthCountryPairs].map(s => s.split("|||"));
  const goodMC = monthCountryArr.filter(([,ctry]) => countrySet.has(ctry));
  shuffle(goodMC);
  for (let i = 0; i < Math.min(25, goodMC.length); i++) {
    const [mIdx, ctry] = goodMC[i];
    pool.add(`${MONTHS[+mIdx]} in ${ctry}`);
  }

  // Seasons + country — map seasons to month ranges and only use verified months
  const seasonMonths = { spring: [2,3,4], summer: [5,6,7], fall: [8,9,10], winter: [11,0,1] };
  for (const [season, mIdxs] of Object.entries(seasonMonths)) {
    const matching = goodMC.filter(([mIdx]) => mIdxs.includes(+mIdx));
    shuffle(matching);
    for (let i = 0; i < Math.min(3, matching.length); i++) {
      pool.add(`${season} in ${matching[i][1]}`);
    }
  }

  // ── 3-dim: category + month + place (fully verified) ──
  // Find festivals that match both category AND city, then use the festival's actual month
  const triplePool = [];
  for (const f of festivals) {
    if (!f.city || !f.start || !f.cat) continue;
    if (!citySet.has(f.city)) continue;
    const cats = f.cat.split(/[;,]/).map(c => c.trim()).filter(Boolean);
    const m = parseInt(f.start.slice(5, 7), 10) - 1;
    if (m < 0 || m >= 12) continue;
    for (const c of cats) {
      triplePool.push(`${c} ${MONTHS[m]} ${f.city}`);
    }
  }
  // Deduplicate and sample
  const uniqueTriples = [...new Set(triplePool)];
  shuffle(uniqueTriples);
  for (let i = 0; i < Math.min(30, uniqueTriples.length); i++) {
    pool.add(uniqueTriples[i]);
  }

  // About one person in three lives in India or China, so every ten suggestions name a city of each.
  const theirs = [
    ["Carnival in Goa", "Marathon in Mumbai", "Art in Kochi", "Music in Chennai", "Design in New Delhi", "Kites in Jaipur",
      "Holi in Mathura", "Yoga in Rishikesh", "Durga Puja in Kolkata", "Music in Pune", "Craft in New Delhi"],
    ["Art in Shanghai", "Ice in Harbin", "Books in Beijing", "Marathon in Xiamen", "Folk in Dali", "Design in Shanghai",
      "Tennis in Wuhan", "Art in Beijing", "Animation in Chongqing", "Music in Shanghai", "Art in Suzhou"],
  ].map(shuffle);
  for (const q of theirs.flat()) pool.delete(q);
  const rest = shuffle([...pool]), validated = [];
  const places = [];
  while (rest.length) {
    const at = validated.length % 10;
    if (!at && places.length !== validated.length / 10 + 1) places.push(shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));
    const due = theirs.find((list, i) => list.length && places.at(-1)[i] === at);
    const q = (due ?? rest).pop();
    const parsed = parseSearchQuery(q);
    if (!hasSearchCriteria(parsed) || !festivals.some(f => scoreFestival(f, parsed) > 0)) continue;
    const text = q.charAt(0).toUpperCase() + q.slice(1);
    validated.push(text);
    yield text;
  }
  while (validated.length) yield* validated;
}
