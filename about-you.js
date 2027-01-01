// What someone has said about themselves: the answers on the Me page and the events they keep.
// It stays in this browser and is never sent anywhere. Home, temperatures, cities and places are kept
// by the modes that use them (nicetime-mode.js, places-mode.js), so each has one home.
const KEEP = "small-world.about-you";

export const PASSPORTS = "ad ae af ag al am ao ar at au az ba bb bd be bf bg bh bi bj bn bo br bs bt bw by bz ca cd cf cg ch ci cl cm cn co cr cu cv cy cz de dj dk dm do dz ec ee eg er es et fi fj fm fo fr ga gb gd ge gh gl gm gn gq gr gt gw gy hk hn hr ht hu id ie il in iq ir is it jm jo jp ke kg kh ki km kn kp kr kw kz la lb lc li lk lr ls lt lu lv ly ma mc md me mg mh mk ml mm mn mo mr mt mu mv mw mx my mz na ne ng ni nl no np nz om pa pe pg ph pk pl ps pt pw py qa ro rs ru rw sa sb sc sd se sg si sk sl sm sn so sr ss st sv sy sz td tg th tj tl tm tn to tr tt tv tw tz ua ug us uy uz vc ve vn vu ws xk ye za zm zw".split(" ");
const PASSPORT_SET = new Set(PASSPORTS);
const CAUTION_OPTIONS = [["4", "Leave out Do not travel (Level 4)"], ["3", "Also leave out Reconsider travel (Level 3)"], ["all", "Include all countries"]];

// Each question is one page. `many` keeps the order of the presses: the first counts most.
const o = (text) => text.split(", ").map((name) => [name.toLowerCase().replace(/[^a-z]+/g, "-"), name]);
export const QUESTIONS = [
  { id: "home", ask: "Where is home?" },
  { id: "passports", ask: "Which passport do you travel on?", many: true },
  { id: "languages", ask: "Which languages do you speak?", many: true },
  { id: "temperature", ask: "What is your ideal temperature?" },
  { id: "getThere", ask: "How do you like to get there?", many: true, of: o("Plane, Train, Bus, Road trip, Cruise") },
  { id: "getAround", ask: "And once you are there?", many: true, of: o("Walking, Metro, Bus, Bicycle, Taxi, Rental car, Own car") },
  { id: "vibe", ask: "What kind of place?", many: true, of: o("Modern, Old World, Countryside, Seaside, Luxury, Metropolis") },
  { id: "interests", ask: "What do you travel for?", many: true, of: o("Beach, Art, Sport, History, Shopping, Nature, Music, Food, Architecture, Theater, Spiritual, Party") },
  { id: "art", ask: "Which art?", many: true, under: "art", of: o("Contemporary, Modern, Renaissance, Classical, Sculpture, Installation") },
  { id: "sport", ask: "Which sport?", many: true, under: "sport", of: o("Surf, Ski, Skate, Golf, Cycling, Kayak") },
  { id: "nature", ask: "Which nature?", many: true, under: "nature", of: o("Mountain, Field, Forest, Desert, Glacier, Lake") },
  { id: "caution", ask: "Travel advisories", one: true, of: CAUTION_OPTIONS },
  { id: "energy", ask: "How lively should it be?" },
];
const LISTS = QUESTIONS.filter((q) => q.many);
const clean = () => ({ ...Object.fromEntries(LISTS.map((q) => [q.id, []])), caution: null, energy: null, done: false, events: [] });

// Anything odd in the storage is dropped, never shown.
export function read(text) {
  let kept;
  try { kept = JSON.parse(text); } catch { /* not ours */ }
  const state = clean();
  if (!kept || typeof kept !== "object") return state;
  for (const q of LISTS) {
    const known = q.of && new Set(q.of.map(([id]) => id));
    const raw = q.id === "getAround" && Array.isArray(kept[q.id])
      ? kept[q.id].flatMap((x) => (x === "metro-or-bus" ? ["metro", "bus"] : [x]))
      : q.id === "passports" && Array.isArray(kept[q.id])
        ? kept[q.id].map((x) => String(x || "").toLowerCase())
        : kept[q.id];
    if (Array.isArray(raw)) {
      state[q.id] = [...new Set(raw)].filter((x) =>
        typeof x === "string" && (q.id === "passports" ? PASSPORT_SET.has(x) : known ? known.has(x) : /^[a-z]{2,3}$/.test(x))
      );
    }
  }
  if (CAUTION_OPTIONS.some(([id]) => id === kept.caution)) state.caution = kept.caution;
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
export function setCaution(v) { state.caution = state.caution === v ? null : (CAUTION_OPTIONS.some(([id]) => id === v) ? v : null); keep(); }
export function setEnergy(n) { state.energy = n; keep(); }
export const isDone = () => state.done;
export function finish(done = true) { state.done = Boolean(done); keep(); }
export function clearAnswers() { state = { ...clean(), events: state.events }; keep(); }

// The questions that apply: what kind of art is only asked of someone who travels for art.
export const asked = () => QUESTIONS.filter((q) => !q.under || state.interests.includes(q.under));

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
  ...Object.fromEntries(LISTS.map((q) => [q.id, q.under && !state.interests.includes(q.under) ? [] : state[q.id]])), caution: state.caution, energy: state.energy, home, temperature });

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

const PLACE = { modern: "modern places", "old-world": "the Old World", countryside: "the countryside", seaside: "the seaside", luxury: "luxury", metropolis: "the metropolis" };
const THERE = { plane: "by plane", train: "by train", bus: "by bus", "road-trip": "by road", cruise: "by ship" };
const AROUND = { walking: "on foot", metro: "by metro", bus: "by bus", bicycle: "by bicycle", taxi: "by taxi", "rental-car": "in a rental car", "own-car": "in your own car" };
const FOR = { sport: "sport", spiritual: "the spiritual", beach: "beaches", party: "parties", theater: "theater" };
const MOOD = ["sleepy places", "quiet places", "places neither quiet nor busy", "lively places", "bustling places"];

// One or two sentences about the person, from what they answered and nothing else.
export function inWords(a, { between = "" } = {}) {
  const some = [];
  if (a.home) some.push(`live in ${a.home.name}`);
  if (a.passports?.length) some.push(`hold ${a.passports.length === 1 ? "a passport" : "passports"} from ${list(a.passports.map(passportName))}`);
  if (a.languages.length) some.push(`speak ${list(a.languages.map(languageName))}`);
  const does = [some.length ? `You ${list(some)}.` : "", between ? `You like it ${between}.` : ""].filter(Boolean).join(" ");
  const go = [];
  if (a.interests.length) go.push(`for ${list(a.interests.map((x) => FOR[x] ?? x))}`);
  if (a.getThere.length) go.push(`${go.length ? "preferably " : ""}${THERE[a.getThere[0]]}`);
  const travels = go.length ? `You travel ${go.join(", ")}.` : "";
  const ways = a.getAround.map((x) => AROUND[x]).filter(Boolean);
  const around = ways.length ? `Once there, you get around ${list(ways)}.` : "";
  const likes = [...a.vibe.map((x) => PLACE[x]), ...(a.energy == null ? [] : [MOOD[Math.min(4, Math.floor(a.energy / 20))]])];
  const place = likes.length ? `You like ${list(likes)}.` : "";
  return [does, travels, around, place].filter(Boolean).join(" ");
}
