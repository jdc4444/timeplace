// What someone has said about themselves: the answers on the Me page and the events they keep.
// It stays in this browser and is never sent anywhere. Home, temperatures, cities and places are kept
// by the modes that use them (nicetime-mode.js, places-mode.js), so each has one home.
import { money } from "./money.js?v=2028.51";
import { NO_CEILING_USD, snapDailyBudget } from "./costs.js?v=2028.51";

const KEEP = "small-world.about-you";

export const PASSPORTS = "ad ae af ag al am ao ar at au az ba bb bd be bf bg bh bi bj bn bo br bs bt bw by bz ca cd cf cg ch ci cl cm cn co cr cu cv cy cz de dj dk dm do dz ec ee eg er es et fi fj fm fo fr ga gb gd ge gh gl gm gn gq gr gt gw gy hk hn hr ht hu id ie il in iq ir is it jm jo jp ke kg kh ki km kn kp kr kw kz la lb lc li lk lr ls lt lu lv ly ma mc md me mg mh mk ml mm mn mo mr mt mu mv mw mx my mz na ne ng ni nl no np nz om pa pe pg ph pk pl ps pt pw py qa ro rs ru rw sa sb sc sd se sg si sk sl sm sn so sr ss st sv sy sz td tg th tj tl tm tn to tr tt tv tw tz ua ug us uy uz vc ve vn vu ws xk ye za zm zw".split(" ");
const PASSPORT_SET = new Set(PASSPORTS);
const CAUTION_OPTIONS = [
  ["4", "Leave out Do not travel (Level 4)"],
  ["3", "Also leave out Reconsider travel (Level 3)"],
  ["all", "Include all countries"],
];

// Each question is one page. `many` keeps the order of the presses: the first counts most.
// Option grids are multiples of 3 so the 3-column dot layout stays visually balanced.
export const QUESTIONS = [
  { id: "home", ask: "Where is home?" },
  { id: "passports", ask: "Which passport do you travel on?", many: true },
  { id: "languages", ask: "Which languages do you speak?", many: true },
  { id: "temperature", ask: "What is your ideal temperature?" },
  {
    id: "getThere",
    ask: "How do you like to get there?",
    many: true,
    of: [
      ["plane", "Plane"],
      ["train", "Train & High-Speed Rail"],
      ["road-trip", "Road Trip"],
      ["ferry", "Ferry"],
      ["bus", "Coach & Bus"],
      ["cruise", "Cruise & Ship"],
    ],
  },
  {
    id: "getAround",
    ask: "And once you are there?",
    many: true,
    of: [
      ["walking", "Walking"],
      ["metro", "Metro"],
      ["bus", "Bus"],
      ["tram-rail", "Tram & Local Rail"],
      ["bicycle", "Bicycle"],
      ["ferry-boat", "Ferry & Water Taxi"],
      ["taxi", "Taxi & Ride-Hail"],
      ["rental-car", "Rental Car"],
      ["own-car", "Own Car"],
    ],
  },
  {
    id: "vibe",
    ask: "What kind of setting draws you?",
    many: true,
    of: [
      ["old-world", "Old World & Historic"],
      ["metropolis", "Big Metropolis"],
      ["small-towns", "Small Towns & Villages"],
      ["seaside", "Seaside & Islands"],
      ["alpine", "Mountain & Alpine"],
      ["countryside", "Countryside & Rural"],
      ["modern", "Modern & Cutting-Edge"],
      ["local-offbeat", "Local & Offbeat"],
      ["luxury", "Grand & Luxury"],
    ],
  },
  {
    id: "interests",
    ask: "What do you travel for?",
    many: true,
    of: [
      ["nature", "Nature & Landscapes"],
      ["beach", "Beaches & Coast"],
      ["food", "Food & Drink"],
      ["art", "Art & Museums"],
      ["architecture", "Architecture"],
      ["history", "History & Ruins"],
      ["music", "Music"],
      ["theater", "Theater & Dance"],
      ["film-books", "Film & Literature"],
      ["sport", "Sport & Adventure"],
      ["wellness", "Baths & Wellness"],
      ["spiritual", "Temples & Sacred"],
      ["festivals", "Festivals & Tradition"],
      ["shopping", "Markets & Craft"],
      ["party", "Nightlife & Party"],
    ],
  },
  {
    id: "nature",
    ask: "Which nature and landscapes?",
    many: true,
    under: "nature",
    of: [
      ["mountain", "Mountains & Peaks"],
      ["islands-coasts", "Islands & Sea Cliffs"],
      ["forest", "Forests & Old Growth"],
      ["lake", "Lakes & Fjords"],
      ["waterfalls-rivers", "Waterfalls & Rivers"],
      ["canyons-caves", "Canyons, Karst & Caves"],
      ["volcanoes-springs", "Volcanoes & Hot Springs"],
      ["reefs-marine", "Coral Reefs & Marine Life"],
      ["wildlife", "Wildlife & Safari"],
      ["desert", "Deserts & Dunes"],
      ["glacier", "Glaciers & Polar"],
      ["meadows-valleys", "Valleys, Meadows & Steppe"],
      ["gardens", "Botanical Gardens & Blossoms"],
      ["wetlands", "Jungles, Mangroves & Deltas"],
      ["night-sky", "Dark Skies, Eclipses & Aurora"],
    ],
  },
  {
    id: "beach",
    ask: "What kind of beach or coast?",
    many: true,
    under: "beach",
    of: [
      ["calm-lagoons", "Calm Bays & Lagoons"],
      ["wild-coves", "Wild Coves & Cliffs"],
      ["surf-breaks", "Surf Breaks"],
      ["reefs-snorkel", "Snorkeling & Reefs"],
      ["islands", "Island Hopping"],
      ["dunes-walks", "Long Walks & Dunes"],
      ["beach-towns", "Harbors & Promenades"],
      ["beach-clubs", "Seaside Cafés & Clubs"],
      ["swimming-holes", "Natural Pools & Lidos"],
    ],
  },
  {
    id: "food",
    ask: "Which food and drink?",
    many: true,
    under: "food",
    of: [
      ["street-food", "Street Food & Night Markets"],
      ["markets", "Produce & Food Halls"],
      ["cafes-bakeries", "Cafés & Roasters"],
      ["bakeries-pastry", "Bakeries & Pastry"],
      ["local-classics", "Regional Classics & Taverns"],
      ["seafood", "Fresh Seafood"],
      ["plant-based", "Vegetarian & Plant-Based"],
      ["fine-dining", "Fine Dining & Tasting Menus"],
      ["wine-bars", "Wine Bars & Vineyards"],
      ["beer-pubs", "Craft Beer & Historic Pubs"],
      ["cocktails", "Cocktail & Listening Bars"],
      ["tea-houses", "Tea Houses & Ceremonies"],
    ],
  },
  {
    id: "art",
    ask: "Which art and museums?",
    many: true,
    under: "art",
    of: [
      ["classical", "Ancient & Antiquities"],
      ["renaissance", "Renaissance & Old Masters"],
      ["impressionist", "Impressionist & 19th C."],
      ["modern", "Modern & 20th C."],
      ["contemporary", "Contemporary"],
      ["sculpture", "Sculpture & Gardens"],
      ["installation", "Installation & Light Art"],
      ["photography", "Photography & New Media"],
      ["design-craft", "Design, Ceramics & Textiles"],
      ["folk-global", "World, Folk & Indigenous"],
      ["street-art", "Street Art & Murals"],
      ["science-natural", "Science & Natural History"],
    ],
  },
  {
    id: "architecture",
    ask: "Which architecture?",
    many: true,
    under: "architecture",
    of: [
      ["ancient-monuments", "Ancient Monuments"],
      ["gothic-sacred", "Cathedrals, Temples & Mosques"],
      ["old-towns", "Old Towns & Vernacular"],
      ["palaces-castles", "Palaces, Castles & Forts"],
      ["nouveau-deco", "Art Nouveau & Art Deco"],
      ["modernist", "Modernist & Bauhaus"],
      ["brutalist", "Brutalist & Industrial"],
      ["contemporary-icons", "Contemporary Landmarks"],
      ["bridges-engineering", "Bridges, Towers & Stations"],
    ],
  },
  {
    id: "history",
    ask: "Which history?",
    many: true,
    under: "history",
    of: [
      ["ancient-ruins", "Ancient Civilizations & Ruins"],
      ["medieval", "Medieval & Walled Cities"],
      ["royal-imperial", "Royal & Imperial"],
      ["maritime-trade", "Maritime & Silk Road"],
      ["archaeology", "Archaeology & Rock Art"],
      ["literary-intellectual", "Literary & Scientific"],
      ["industrial-rail", "Industrial & Historic Rail"],
      ["modern-history", "20th-Century & Memorials"],
      ["living-traditions", "Living Heritage & Guilds"],
    ],
  },
  {
    id: "music",
    ask: "Which music?",
    many: true,
    under: "music",
    of: [
      ["classical-opera", "Classical & Symphony"],
      ["opera-choral", "Opera & Choral"],
      ["jazz-blues", "Jazz, Soul & Blues"],
      ["electronic", "Electronic & Club"],
      ["rock-indie", "Rock, Indie & Pop"],
      ["folk-traditional", "Folk & Traditional"],
      ["global-roots", "Global, Latin & Afrobeat"],
      ["intimate-venues", "Small Clubs & Listening Rooms"],
      ["outdoor-festivals", "Open-Air Music Festivals"],
    ],
  },
  {
    id: "sport",
    ask: "Which sport and adventure?",
    many: true,
    under: "sport",
    of: [
      ["hiking", "Hiking & Trekking"],
      ["golf", "Golf"],
      ["ski", "Ski & Alpine Snow"],
      ["surf", "Surf & Wind"],
      ["diving", "Diving & Snorkeling"],
      ["cycling", "Cycling & Gravel"],
      ["kayak", "Kayak, Raft & Paddle"],
      ["sailing", "Sailing & Regattas"],
      ["running", "Running, Marathons & Trails"],
      ["climbing", "Climbing & Mountaineering"],
      ["skate", "Skate & Action"],
      ["spectator", "Match Days, Tennis & Motorsport"],
    ],
  },
  {
    id: "wellness",
    ask: "Which baths and wellness?",
    many: true,
    under: "wellness",
    of: [
      ["onsen-springs", "Hot Springs & Onsen"],
      ["hammam-baths", "Hammams & Historic Baths"],
      ["sauna-plunge", "Saunas & Cold Plunge"],
      ["spas", "Spas & Treatments"],
      ["quiet-gardens", "Tea Gardens & Cloisters"],
      ["retreats", "Meditation & Retreats"],
    ],
  },
  { id: "caution", ask: "Travel advisories", one: true, of: CAUTION_OPTIONS },
  { id: "dailyBudget", ask: "Typical daily budget on the ground?" },
  { id: "energy", ask: "How lively should it be?" },
];

const LISTS = QUESTIONS.filter((q) => q.many);
const LEGACY_VALUE_MAP = {
  getAround: { "metro-or-bus": ["metro", "bus"] },
  nature: { field: ["meadows-valleys"] },
  music: { classical: ["classical-opera"] },
};
const clean = () => ({ ...Object.fromEntries(LISTS.map((q) => [q.id, []])), caution: null, dailyBudget: null, energy: null, done: false, events: [] });

// Anything odd in the storage is dropped, never shown. Legacy option slugs migrate cleanly.
export function read(text) {
  let kept;
  try { kept = JSON.parse(text); } catch { /* not ours */ }
  const state = clean();
  if (!kept || typeof kept !== "object") return state;
  for (const q of LISTS) {
    const known = q.of && new Set(q.of.map(([id]) => id));
    const mig = LEGACY_VALUE_MAP[q.id];
    const raw = Array.isArray(kept[q.id])
      ? kept[q.id].flatMap((x) => {
          const v = q.id === "passports" ? String(x || "").toLowerCase() : x;
          return mig && Object.hasOwn(mig, v) ? mig[v] : [v];
        })
      : null;
    if (Array.isArray(raw)) {
      state[q.id] = [...new Set(raw)].filter((x) =>
        typeof x === "string" && (q.id === "passports" ? PASSPORT_SET.has(x) : known ? known.has(x) : /^[a-z]{2,3}$/.test(x))
      );
    }
  }
  if (CAUTION_OPTIONS.some(([id]) => id === kept.caution)) state.caution = kept.caution;
  if (Number.isFinite(kept.dailyBudget) && kept.dailyBudget >= 25 && kept.dailyBudget <= 2000) {
    state.dailyBudget = snapDailyBudget(kept.dailyBudget);
  }
  if (Number.isFinite(kept.energy)) state.energy = Math.max(0, Math.min(100, kept.energy));
  state.done = typeof kept.done === "boolean" ? kept.done : Number.isFinite(state.energy);
  if (Array.isArray(kept.events)) state.events = kept.events.filter((e) => e && typeof e.id === "string" && typeof e.name === "string");
  return state;
}

let state = clean();
try { state = read(localStorage.getItem(KEEP)); } catch { /* storage is blocked: it lasts as long as the page */ }
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(state)); } catch { /* as above */ } };

export const answer = (id) => state[id];
export function press(id, value) {
  state[id] = state[id].includes(value) ? state[id].filter((x) => x !== value) : [...state[id], value];
  keep();
}
export function clearQuestion(id) {
  if (Array.isArray(state[id])) state[id] = [];
  else if (id === "caution") state.caution = null;
  else if (id === "dailyBudget") state.dailyBudget = null;
  else if (id === "energy") state.energy = null;
  keep();
}
export function setCaution(v) { state.caution = state.caution === v ? null : (CAUTION_OPTIONS.some(([id]) => id === v) ? v : null); keep(); }
export function setDailyBudget(n) { state.dailyBudget = n == null ? null : snapDailyBudget(n); keep(); }
export function setEnergy(n) { state.energy = n; keep(); }
export const isDone = () => state.done;
export function finish(done = true) { state.done = Boolean(done); keep(); }
export function clearAnswers() { state = { ...clean(), events: state.events }; keep(); }

// The questions that apply: follow-ups appear only for chosen interests, ordered by the user's tap priority.
export function asked() {
  const before = [];
  const subs = [];
  const after = [];
  let seenInterests = false;
  for (const q of QUESTIONS) {
    if (q.under) {
      if (state.interests.includes(q.under)) subs.push(q);
      continue;
    }
    if (!seenInterests) {
      before.push(q);
      if (q.id === "interests") seenInterests = true;
    } else {
      after.push(q);
    }
  }
  subs.sort((a, b) => state.interests.indexOf(a.under) - state.interests.indexOf(b.under));
  return [...before, ...subs, ...after];
}

export const savedEvents = () => state.events;
export const isSavedEvent = (e) => state.events.some((s) => s.id === e.id);
export function toggleEvent(e) {
  const { id, name, city, country, start, end } = e;
  state.events = isSavedEvent(e) ? state.events.filter((s) => s.id !== id) : [...state.events, { id, name, city, country, start, end }];
  keep();
  return isSavedEvent(e);
}

// Everything the recommendations may use. Null or an empty list means not answered, and must change nothing.
export const answers = ({ home = null, temperature = null } = {}) => structuredClone({
  ...Object.fromEntries(LISTS.map((q) => [q.id, q.under && !state.interests.includes(q.under) ? [] : state[q.id]])),
  caution: state.caution,
  dailyBudget: state.dailyBudget,
  energy: state.energy,
  home,
  temperature,
});

// ── In words ──

let names, regionNames;
const SHORT_REGIONS = { hk: "Hong Kong", mo: "Macao", ps: "Palestine", xk: "Kosovo", mm: "Myanmar", cd: "DR Congo", cg: "Congo", ba: "Bosnia & Herzegovina", ag: "Antigua & Barbuda", kn: "St. Kitts & Nevis", lc: "St. Lucia", vc: "St. Vincent & Grenadines", st: "São Tomé & Príncipe", tt: "Trinidad & Tobago" };
export const languageName = (code) => { try { return (names ??= new Intl.DisplayNames(["en"], { type: "language" })).of(code); } catch { return code; } };
export const passportName = (code) => {
  const low = String(code || "").toLowerCase();
  if (SHORT_REGIONS[low]) return SHORT_REGIONS[low];
  try { return (regionNames ??= new Intl.DisplayNames(["en"], { type: "region" })).of(low.toUpperCase()) || code; } catch { return code; }
};
export const nameOf = (id, value) => id === "languages" ? languageName(value) : id === "passports" ? passportName(value) : QUESTIONS.find((q) => q.id === id)?.of?.find(([v]) => v === value)?.[1] ?? value;
export const energyName = (n) => ["Sleepy", "Quiet", "In between", "Lively", "Bustling"][Math.min(4, Math.floor(n / 20))];
const list = (words) => words.length < 3 ? words.join(" and ") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

const PLACE = {
  modern: "modern places",
  "old-world": "the Old World",
  countryside: "the countryside",
  seaside: "the seaside and islands",
  alpine: "mountain and alpine towns",
  "small-towns": "small towns and villages",
  luxury: "grand and luxury stays",
  metropolis: "the metropolis",
  "local-offbeat": "local and offbeat spots",
};
const THERE = {
  plane: "by plane",
  train: "by train",
  bus: "by coach",
  "road-trip": "by road",
  ferry: "by ferry",
  cruise: "by ship",
};
const AROUND = {
  walking: "on foot",
  metro: "by metro",
  bus: "by bus",
  "tram-rail": "by tram and local rail",
  bicycle: "by bicycle",
  "ferry-boat": "by ferry",
  taxi: "by taxi",
  "rental-car": "in a rental car",
  "own-car": "in your own car",
};
const FOR = {
  nature: "nature",
  beach: "beaches",
  food: "food and drink",
  art: "art",
  architecture: "architecture",
  history: "history",
  music: "music",
  theater: "theater and dance",
  "film-books": "film and literature",
  sport: "sport and adventure",
  wellness: "baths and wellness",
  spiritual: "sacred places",
  festivals: "festivals and tradition",
  shopping: "markets and craft",
  party: "nightlife",
};
const SUB_QUESTION_BY_INTEREST = Object.fromEntries(
  QUESTIONS.filter((q) => q.under).map((q) => [q.under, q.id])
);
const MOOD = ["sleepy places", "quiet places", "places neither quiet nor busy", "lively places", "bustling places"];

function formatInterestWithSubs(interestId, a, includeSubs) {
  const base = FOR[interestId] ?? interestId;
  if (!includeSubs) return base;
  const subId = SUB_QUESTION_BY_INTEREST[interestId];
  const picked = subId && Array.isArray(a[subId]) ? a[subId].slice(0, 2) : [];
  if (!picked.length) return base;
  const labels = picked.map((v) => nameOf(subId, v).toLowerCase());
  return `${base} (${list(labels)})`;
}

// One or two sentences about the person, from what they answered and nothing else.
export function inWords(a = {}, { between = "" } = {}) {
  const some = [];
  if (a.home) some.push(`live in ${a.home.name}`);
  if (a.passports?.length) some.push(`hold ${a.passports.length === 1 ? "a passport" : "passports"} from ${list(a.passports.map(passportName))}`);
  if (a.languages?.length) some.push(`speak ${list(a.languages.map(languageName))}`);
  const does = [some.length ? `You ${list(some)}.` : "", between ? `You like it ${between}.` : ""].filter(Boolean).join(" ");
  const go = [];
  if (a.interests?.length) {
    go.push(`for ${list(a.interests.map((x, idx) => formatInterestWithSubs(x, a, idx < 2)))}`);
  }
  if (a.getThere?.length && THERE[a.getThere[0]]) go.push(`${go.length ? "preferably " : ""}${THERE[a.getThere[0]]}`);
  const travels = go.length ? `You travel ${go.join(", ")}.` : "";
  const ways = (a.getAround ?? []).map((x) => AROUND[x]).filter(Boolean);
  const around = ways.length ? `Once there, you get around ${list(ways)}.` : "";
  const likes = [...(a.vibe ?? []).map((x) => PLACE[x]).filter(Boolean), ...(a.energy == null ? [] : [MOOD[Math.min(4, Math.floor(a.energy / 20))]])];
  const place = likes.length ? `You like ${list(likes)}.` : "";
  const budget = Number.isFinite(a.dailyBudget)
    ? a.dailyBudget >= NO_CEILING_USD
      ? "On the ground, you travel without a fixed daily budget."
      : `On the ground, you aim for around ${money(a.dailyBudget)} a day.`
    : "";
  return [does, travels, around, place, budget].filter(Boolean).join(" ");
}
