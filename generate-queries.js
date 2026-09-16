/**
 * Query generator for Time + Place search engine.
 *
 * Generates natural-language search queries across all supported dimensions:
 *   1. Festival names (real names from the dataset)
 *   2. Dates & time (months, ranges, relative, seasons, holidays)
 *   3. Locations (cities, countries, subregions, continents)
 *   4. Categories (core 26 + sub-labels + adjective forms)
 *
 * Each query is 1–4 dimensions combined. "Size" controls how many dimensions
 * appear in a single query (1 = simplest, 4 = most complex).
 *
 * Usage:
 *   node generate-queries.js                 # prints 50 random queries
 *   node generate-queries.js --all           # writes ALL combos to queries.json
 *   node generate-queries.js --size 2 -n 100 # 100 random 2-dimension queries
 *   node generate-queries.js --size 1-3 -n 200
 *
 * Or import as a module:
 *   import { generateQueries, ALL_ATOMS } from "./generate-queries.js";
 *   const queries = generateQueries({ size: [1,2,3], count: 500 });
 */

import { readFileSync } from "fs";
import { writeFileSync } from "fs";

// ─────────────────────────────────────────────
// 1. Vocabulary pools (all possible atomic terms)
// ─────────────────────────────────────────────

// Cities — from search.js KNOWN_CITIES
const CITIES = [
  "New York", "Rio de Janeiro", "Rio", "Tokyo", "Kyoto", "Bangkok",
  "London", "Barcelona", "Madrid", "Paris", "Berlin", "Rome",
  "Lisbon", "Amsterdam", "Vienna", "Prague", "Istanbul", "Cairo",
  "Dubai", "Mumbai", "Delhi", "Singapore", "Hong Kong", "Seoul",
  "Beijing", "Shanghai", "Sydney", "Melbourne", "Buenos Aires",
  "Mexico City", "Havana", "Lima", "Bogota", "Cusco", "Marrakech",
  "Cape Town", "Nairobi", "Accra", "Dakar", "Lagos", "Edinburgh",
  "Dublin", "Montreal", "Toronto", "San Francisco", "Los Angeles",
  "New Orleans", "Austin", "Chicago", "Salvador", "Recife", "Oaxaca",
  "Venice", "Florence", "Seville", "Granada", "Porto", "Munich",
  "Cologne", "Zurich", "Bruges", "Nice", "Cannes", "Avignon",
  "Varanasi", "Jaipur", "Kathmandu", "Hanoi", "Bali", "Chiang Mai",
  "Luang Prabang", "Phnom Penh", "Lhasa", "Taipei", "Osaka",
  "Las Vegas",
];

// City abbreviations
const CITY_ABBREVS = ["NYC", "LA", "SF", "DC", "NOLA", "Vegas"];

// Countries — representative set from ALL_COUNTRIES_LOWER
const COUNTRIES = [
  "Japan", "Brazil", "France", "Germany", "Italy", "Spain", "Mexico",
  "India", "China", "Thailand", "Vietnam", "Indonesia", "South Korea",
  "Australia", "UK", "USA", "Canada", "Argentina", "Peru", "Colombia",
  "Egypt", "Morocco", "South Africa", "Kenya", "Nigeria", "Ghana",
  "Turkey", "Greece", "Portugal", "Netherlands", "Belgium", "Sweden",
  "Norway", "Finland", "Denmark", "Ireland", "Scotland", "Poland",
  "Czech Republic", "Hungary", "Austria", "Switzerland", "Croatia",
  "Romania", "Russia", "Ukraine", "Georgia", "Iran", "Israel",
  "Jordan", "UAE", "Saudi Arabia", "Oman", "Nepal", "Sri Lanka",
  "Myanmar", "Cambodia", "Laos", "Philippines", "Malaysia", "Singapore",
  "Taiwan", "Mongolia", "New Zealand", "Fiji", "Cuba", "Jamaica",
  "Trinidad", "Chile", "Bolivia", "Ecuador", "Guatemala", "Costa Rica",
  "Panama", "Uruguay", "Paraguay", "Ethiopia", "Tanzania", "Senegal",
  "Mali", "Tunisia", "Madagascar",
];

// Country aliases that also work
const COUNTRY_ALIASES = [
  "England", "Great Britain", "Holland", "America", "Korea", "Persia", "Burma",
];

// Subregions / continents — from SUBREGION_ALIASES
const SUBREGIONS = [
  "Southeast Asia", "SE Asia", "East Asia", "South Asia", "Central Asia",
  "Middle East", "Northern Europe", "Western Europe", "Eastern Europe",
  "Southern Europe", "Scandinavia", "Nordic", "Balkans", "Mediterranean",
  "North Africa", "West Africa", "East Africa", "Central Africa",
  "Southern Africa", "Sub-Saharan Africa",
  "North America", "Central America", "South America", "Latin America",
  "Caribbean", "Oceania", "Pacific Islands",
  "Europe", "Asia", "Africa", "Americas",
];

// Months — full and abbreviated
const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_ABBREV = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Seasons
const SEASONS = ["winter", "spring", "summer", "fall", "autumn"];
const SEASON_MODIFIERS = ["early", "mid", "late"];

// Relative time expressions
const RELATIVE_TIME = [
  "today", "now", "tonight", "tomorrow", "soon", "upcoming",
  "this week", "next week", "this weekend", "this month", "next month",
  "next 2 weeks", "next 3 weeks", "next few weeks", "next couple weeks",
  "next 2 months", "next 3 months", "next few months",
  "anytime", "this year", "year round", "whenever",
];

// Holiday names
const HOLIDAYS = [
  "New Year", "New Year's", "Epiphany", "Three Kings",
  "Valentine's Day", "Valentines", "St Patrick's Day",
  "May Day", "Independence Day", "4th of July", "Bastille Day",
  "Halloween", "Guy Fawkes", "Bonfire Night",
  "Day of the Dead", "Dia de Muertos",
  "Thanksgiving", "Christmas", "Xmas", "Boxing Day",
  "New Year's Eve", "NYE",
  "Chinese New Year", "Lunar New Year", "Tet",
  "Mardi Gras", "Carnival", "Holi",
  "Easter", "Passover", "Ramadan",
  "Eid al-Fitr", "Eid", "Eid al-Adha",
  "Vesak", "Songkran", "Diwali", "Deepavali",
  "Hanukkah", "Chanukah",
  "Mid-Autumn Festival", "Moon Festival",
  "Oktoberfest", "Mother's Day", "Father's Day",
];

// Core categories (26)
const CORE_CATEGORIES = [
  "Music", "Art", "Architecture", "Design", "Craft", "Film", "Literary",
  "Dance", "Theater", "Fashion", "Culture", "Religious", "Historical",
  "Folk", "Carnival", "Heritage", "National", "Holiday", "Education",
  "Sports", "Adventure", "Science", "Technology", "Food", "Nature", "Wellness",
];

// Sub-label categories
const SUB_CATEGORIES = [
  // Music sub-genres
  "Jazz", "Blues", "Rock", "Electronic", "Techno", "EDM", "Reggae", "Samba",
  "Tango", "Opera", "Classical", "Indie", "Punk", "Metal", "Soul", "Funk",
  "Gospel", "Flamenco", "Fado", "Hip-Hop",
  // Food sub-genres
  "Wine", "Beer", "Coffee", "Chocolate", "Cheese", "Seafood", "Gastronomy",
  "Whisky", "Sake", "Truffle", "BBQ", "Oyster",
  // Art sub-genres
  "Sculpture", "Photography", "Graffiti", "Ceramics", "Puppet", "Circus",
  "Comedy", "Poetry", "Cabaret",
  // Other
  "Lantern", "Fireworks", "Snow", "Kite", "Flower", "Garden", "Tulip",
  "Illumination", "Parade", "Procession", "Marathon", "Surf",
  "Indigenous", "Pride", "UNESCO",
];

// Category adjective forms
const CATEGORY_ADJECTIVES = [
  "musical", "artistic", "literary", "cultural", "religious", "historical",
  "educational", "scientific", "technological", "culinary", "gastronomic",
  "sporting",
];

// All categories combined
const ALL_CATEGORIES = [...CORE_CATEGORIES, ...SUB_CATEGORIES, ...CATEGORY_ADJECTIVES];

// ─────────────────────────────────────────────
// 2. Date expression generators
// ─────────────────────────────────────────────

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickN(arr, n) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

/** Generate a random date expression. */
function randomDateExpr() {
  const type = randomInt(0, 12);
  switch (type) {
    case 0: // Single month: "March"
      return pick(MONTHS_FULL);
    case 1: // Month abbreviated: "Sep"
      return pick(MONTHS_ABBREV);
    case 2: // Multiple months: "August, September"
      return pickN(MONTHS_FULL, randomInt(2, 3)).join(", ");
    case 3: { // Same-month range: "April 10 - 20"
      const m = pick(MONTHS_FULL);
      const d1 = randomInt(1, 20);
      const d2 = d1 + randomInt(2, 10);
      return `${m} ${d1} - ${Math.min(d2, 28)}`;
    }
    case 4: { // Cross-month range: "March 25 - April 5"
      const mi = randomInt(0, 10);
      const d1 = randomInt(15, 28);
      const d2 = randomInt(1, 15);
      return `${MONTHS_FULL[mi]} ${d1} - ${MONTHS_FULL[mi + 1]} ${d2}`;
    }
    case 5: { // Single date: "June 15"
      const m = pick(MONTHS_FULL);
      return `${m} ${randomInt(1, 28)}`;
    }
    case 6: { // Numeric date: "8/5"
      return `${randomInt(1, 12)}/${randomInt(1, 28)}`;
    }
    case 7: { // Numeric range: "3/15 - 4/10"
      const m1 = randomInt(1, 11);
      const m2 = m1 + randomInt(0, 1);
      return `${m1}/${randomInt(1, 28)} - ${m2}/${randomInt(1, 28)}`;
    }
    case 8: // Relative modifier: "early May", "late October"
      return `${pick(SEASON_MODIFIERS)} ${pick(MONTHS_FULL)}`;
    case 9: // Season: "summer", "early spring"
      return Math.random() > 0.5
        ? `${pick(SEASON_MODIFIERS)} ${pick(SEASONS)}`
        : pick(SEASONS);
    case 10: // Relative time: "this week", "next month", "soon"
      return pick(RELATIVE_TIME);
    case 11: // Holiday
      return pick(HOLIDAYS);
    case 12: // Month + "anywhere": "February, anywhere"
      return `${pick(MONTHS_FULL)}, anywhere`;
  }
}

/** Generate a random location expression. */
function randomLocationExpr() {
  const type = randomInt(0, 5);
  switch (type) {
    case 0: return pick(CITIES);
    case 1: return pick(CITY_ABBREVS);
    case 2: return pick(COUNTRIES);
    case 3: return pick(COUNTRY_ALIASES);
    case 4: return pick(SUBREGIONS);
    case 5: return "anywhere";
  }
}

/** Generate a random category expression. */
function randomCategoryExpr() {
  const cat = pick(ALL_CATEGORIES);
  // Sometimes add "festivals" or "events" suffix
  if (Math.random() > 0.7) return `${cat} festivals`;
  if (Math.random() > 0.8) return `${cat} events`;
  return cat;
}

/** Generate a random name fragment (from real festival names or generic). */
function randomNameExpr(festivals) {
  if (festivals && festivals.length > 0 && Math.random() > 0.3) {
    const f = pick(festivals);
    // Sometimes use full name, sometimes partial
    if (Math.random() > 0.5) return f.name;
    const words = f.name.split(/\s+/);
    if (words.length > 2) {
      return words.slice(0, randomInt(1, words.length - 1)).join(" ");
    }
    return f.name;
  }
  // Generic name fragments
  const fragments = [
    "Carnival", "Biennale", "Mardi Gras", "Inti Raymi", "Cherry Blossom",
    "Lantern", "Dragon Boat", "Harvest", "Solstice", "Burning Man",
    "Fringe", "Berlinale", "Sundance", "SXSW", "Coachella", "Glastonbury",
    "Tomorrowland", "Sonar", "Primavera", "Lollapalooza",
    "Day of the Dead", "Songkran", "Obon", "Naadam", "Pushkar",
    "Hogmanay", "Up Helly Aa", "La Tomatina", "Running of the Bulls",
    "Dia de los Muertos", "Midsommar", "Walpurgis",
  ];
  return pick(fragments);
}

// ─────────────────────────────────────────────
// 3. Query assembly
// ─────────────────────────────────────────────

// Dimension IDs
const DIM = { NAME: "name", DATE: "date", LOCATION: "location", CATEGORY: "category" };
const ALL_DIMS = [DIM.NAME, DIM.DATE, DIM.LOCATION, DIM.CATEGORY];

/** Generate a single atom for a dimension. */
function atomForDim(dim, festivals) {
  switch (dim) {
    case DIM.NAME: return randomNameExpr(festivals);
    case DIM.DATE: return randomDateExpr();
    case DIM.LOCATION: return randomLocationExpr();
    case DIM.CATEGORY: return randomCategoryExpr();
  }
}

// Connectors between dimensions (natural-sounding glue)
const LOCATION_PREPS = ["in", "in", "in", "near", "around", ""];
const DATE_PREPS = ["", "during", ""];

/** Assemble a multi-dimension query string. */
function assembleQuery(dims, festivals) {
  const parts = {};
  for (const d of dims) {
    parts[d] = atomForDim(d, festivals);
  }

  // Order: name → category → date → location (most natural reading order)
  const ordered = [];

  if (parts[DIM.NAME]) ordered.push(parts[DIM.NAME]);
  if (parts[DIM.CATEGORY]) ordered.push(parts[DIM.CATEGORY]);
  if (parts[DIM.DATE]) {
    const prep = pick(DATE_PREPS);
    ordered.push(prep ? `${prep} ${parts[DIM.DATE]}` : parts[DIM.DATE]);
  }
  if (parts[DIM.LOCATION]) {
    const prep = pick(LOCATION_PREPS);
    ordered.push(prep ? `${prep} ${parts[DIM.LOCATION]}` : parts[DIM.LOCATION]);
  }

  // Join with comma or space
  let query = ordered.join(Math.random() > 0.6 ? ", " : " ");
  // Clean up double spaces and leading/trailing commas
  query = query.replace(/\s+/g, " ").replace(/^[,\s]+|[,\s]+$/g, "").trim();
  return query;
}

// ─────────────────────────────────────────────
// 4. Public API
// ─────────────────────────────────────────────

/**
 * Generate an array of query strings.
 *
 * @param {Object} opts
 * @param {number|number[]} opts.size - Dimension count(s): 1, 2, 3, 4 or array like [1,2,3]
 * @param {number} opts.count - Number of queries to generate
 * @param {Array} [opts.festivals] - Festival data array (for name sampling)
 * @param {boolean} [opts.dedupe] - Remove duplicate queries (default true)
 * @returns {string[]}
 */
export function generateQueries({ size = [1, 2, 3, 4], count = 50, festivals = null, dedupe = true } = {}) {
  const sizes = Array.isArray(size) ? size : [size];
  const results = new Set();
  const maxAttempts = count * 5; // prevent infinite loops
  let attempts = 0;

  while (results.size < count && attempts < maxAttempts) {
    attempts++;
    const s = pick(sizes);
    const dims = pickN(ALL_DIMS, s);
    const q = assembleQuery(dims, festivals);
    if (q.length > 0) {
      if (dedupe) {
        results.add(q);
      } else {
        results.add(q + `_${attempts}`); // force unique for non-dedupe
      }
    }
  }

  return dedupe ? [...results] : [...results].map(q => q.replace(/_\d+$/, ""));
}

/**
 * Generate ALL possible single-dimension queries (exhaustive).
 * Useful for coverage testing.
 */
export function generateExhaustive(festivals = null) {
  const queries = { name: [], date: [], location: [], category: [] };

  // Names: from festival data if available
  if (festivals) {
    for (const f of festivals) {
      queries.name.push(f.name);
    }
  }

  // Dates: all months
  for (const m of MONTHS_FULL) queries.date.push(m);
  for (const m of MONTHS_ABBREV) queries.date.push(m);
  // All month pairs
  for (let i = 0; i < MONTHS_FULL.length; i++) {
    for (let j = i + 1; j < MONTHS_FULL.length; j++) {
      queries.date.push(`${MONTHS_FULL[i]}, ${MONTHS_FULL[j]}`);
    }
  }
  // Modifiers × months
  for (const mod of SEASON_MODIFIERS) {
    for (const m of MONTHS_FULL) queries.date.push(`${mod} ${m}`);
  }
  // Seasons + modified seasons
  for (const s of SEASONS) {
    queries.date.push(s);
    for (const mod of SEASON_MODIFIERS) queries.date.push(`${mod} ${s}`);
  }
  // Relative time
  for (const r of RELATIVE_TIME) queries.date.push(r);
  // Holidays
  for (const h of HOLIDAYS) queries.date.push(h);

  // Locations
  for (const c of CITIES) queries.location.push(c);
  for (const a of CITY_ABBREVS) queries.location.push(a);
  for (const c of COUNTRIES) queries.location.push(c);
  for (const a of COUNTRY_ALIASES) queries.location.push(a);
  for (const s of SUBREGIONS) queries.location.push(s);
  queries.location.push("anywhere", "worldwide");

  // Categories
  for (const c of ALL_CATEGORIES) queries.category.push(c);

  return queries;
}

/**
 * Generate structured combos for every size level.
 * Returns { size1: [...], size2: [...], size3: [...], size4: [...] }
 */
export function generateBySizeLevel({ countPerSize = 200, festivals = null } = {}) {
  return {
    size1: generateQueries({ size: 1, count: countPerSize, festivals }),
    size2: generateQueries({ size: 2, count: countPerSize, festivals }),
    size3: generateQueries({ size: 3, count: countPerSize, festivals }),
    size4: generateQueries({ size: 4, count: countPerSize, festivals }),
  };
}

/** Expose all vocabulary pools for external use. */
export const ALL_ATOMS = {
  cities: CITIES,
  cityAbbrevs: CITY_ABBREVS,
  countries: COUNTRIES,
  countryAliases: COUNTRY_ALIASES,
  subregions: SUBREGIONS,
  monthsFull: MONTHS_FULL,
  monthsAbbrev: MONTHS_ABBREV,
  seasons: SEASONS,
  seasonModifiers: SEASON_MODIFIERS,
  relativeTime: RELATIVE_TIME,
  holidays: HOLIDAYS,
  coreCategories: CORE_CATEGORIES,
  subCategories: SUB_CATEGORIES,
  categoryAdjectives: CATEGORY_ADJECTIVES,
  allCategories: ALL_CATEGORIES,
};

// ─────────────────────────────────────────────
// 5. CLI
// ─────────────────────────────────────────────

function printUsage() {
  console.log(`
Usage: node generate-queries.js [options]

Options:
  --size N      Dimension count (1-4) or range like "1-3" (default: 1-4)
  -n N          Number of queries to generate (default: 50)
  --all         Generate exhaustive single-dimension lists + sized combos
  --json FILE   Write output to JSON file instead of stdout
  --festivals F Path to festivals-2026.json for name sampling
  --help        Show this message
  `);
}

// Check if running as main module
const isMain = process.argv[1]?.endsWith("generate-queries.js");

if (isMain) {
  const args = process.argv.slice(2);

  if (args.includes("--help")) {
    printUsage();
    process.exit(0);
  }

  // Load festivals if available
  let festivals = null;
  const festIdx = args.indexOf("--festivals");
  const defaultPath = new URL("./data/festivals-2026.json", import.meta.url).pathname;
  try {
    const fPath = festIdx >= 0 ? args[festIdx + 1] : defaultPath;
    festivals = JSON.parse(readFileSync(fPath, "utf-8"));
    console.error(`Loaded ${festivals.length} festivals from ${fPath}`);
  } catch {
    console.error("No festival data loaded (name sampling will use generic fragments)");
  }

  if (args.includes("--all")) {
    // Exhaustive mode
    const exhaustive = generateExhaustive(festivals);
    const sized = generateBySizeLevel({ countPerSize: 500, festivals });

    const output = {
      _meta: {
        generated: new Date().toISOString(),
        festivalCount: festivals?.length || 0,
        counts: {
          exhaustive: {
            name: exhaustive.name.length,
            date: exhaustive.date.length,
            location: exhaustive.location.length,
            category: exhaustive.category.length,
          },
          sized: {
            size1: sized.size1.length,
            size2: sized.size2.length,
            size3: sized.size3.length,
            size4: sized.size4.length,
          },
        },
      },
      exhaustive,
      sized,
    };

    const jsonIdx = args.indexOf("--json");
    const outFile = jsonIdx >= 0 ? args[jsonIdx + 1] : "queries.json";
    writeFileSync(outFile, JSON.stringify(output, null, 2));
    console.log(`Written to ${outFile}`);
    console.log(`  Exhaustive atoms: ${Object.values(exhaustive).reduce((a, b) => a + b.length, 0)}`);
    console.log(`  Sized combos: ${Object.values(sized).reduce((a, b) => a + b.length, 0)}`);
  } else {
    // Random generation mode
    let sizeArg = [1, 2, 3, 4];
    const sizeIdx = args.indexOf("--size");
    if (sizeIdx >= 0) {
      const val = args[sizeIdx + 1];
      if (val.includes("-")) {
        const [lo, hi] = val.split("-").map(Number);
        sizeArg = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
      } else {
        sizeArg = [parseInt(val)];
      }
    }

    let count = 50;
    const nIdx = args.indexOf("-n");
    if (nIdx >= 0) count = parseInt(args[nIdx + 1]);

    const queries = generateQueries({ size: sizeArg, count, festivals });
    for (const q of queries) console.log(q);
    console.error(`\n${queries.length} queries generated (size: ${sizeArg.join("-")})`);
  }
}
