// What someone has said about themselves: the answers on the Me page and the events they keep.
// It stays in this browser and is never sent anywhere. Home, temperatures, cities and places are kept
// by the modes that use them (nicetime-mode.js, places-mode.js), so each has one home.
const KEEP = "small-world.about-you";

// Each question is one page. `many` keeps the order of the presses: the first counts most.
const o = (text) => text.split(", ").map((name) => [name.toLowerCase().replace(/[^a-z]+/g, "-"), name]);
export const QUESTIONS = [
  { id: "home", ask: "Where is home?" },
  { id: "languages", ask: "Which languages do you speak?", many: true },
  { id: "temperature", ask: "What is your ideal temperature?" },
  { id: "getThere", ask: "How do you like to get there?", many: true, of: o("Plane, Train, Bus, Road trip, Cruise") },
  { id: "getAround", ask: "And once you are there?", many: true, of: o("Walking, Metro, Bus, Bicycle, Taxi, Rental car, Own car") },
  { id: "vibe", ask: "What kind of place?", many: true, of: o("Modern, Old World, Countryside, Seaside, Luxury, Metropolis") },
  { id: "interests", ask: "What do you travel for?", many: true, of: o("Beach, Art, Sport, History, Shopping, Nature, Music, Food, Architecture, Theater, Spiritual, Party") },
  { id: "art", ask: "Which art?", many: true, under: "art", of: o("Contemporary, Modern, Renaissance, Classical, Sculpture, Installation") },
  { id: "sport", ask: "Which sport?", many: true, under: "sport", of: o("Surf, Ski, Skate, Golf, Cycling, Kayak") },
  { id: "nature", ask: "Which nature?", many: true, under: "nature", of: o("Mountain, Field, Forest, Desert, Glacier, Lake") },
  { id: "energy", ask: "How lively should it be?" },
];
const LISTS = QUESTIONS.filter((q) => q.many);
const clean = () => ({ ...Object.fromEntries(LISTS.map((q) => [q.id, []])), energy: null, done: false, events: [] });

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
      : kept[q.id];
    if (Array.isArray(raw)) state[q.id] = [...new Set(raw)].filter((x) => typeof x === "string" && (known ? known.has(x) : /^[a-z]{2,3}$/.test(x)));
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
  ...Object.fromEntries(LISTS.map((q) => [q.id, q.under && !state.interests.includes(q.under) ? [] : state[q.id]])), energy: state.energy, home, temperature });

// ── In words ──

let names;
export const languageName = (code) => { try { return (names ??= new Intl.DisplayNames(["en"], { type: "language" })).of(code); } catch { return code; } };
export const nameOf = (id, value) => id === "languages" ? languageName(value) : QUESTIONS.find((q) => q.id === id)?.of?.find(([v]) => v === value)?.[1] ?? value;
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
