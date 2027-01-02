// What this browser keeps of what it has read elsewhere, in one place and under one set of rules, so that a second visit,
// another tab or a place opened again asks nobody twice. Files with a year's life (OpenCities' maps, this site's own
// numbered files) are kept by the browser itself and need nothing here. This is for sources that say nothing about it, or
// forbid it only because they never thought of a second visit. If storage is blocked or full, everything works as before.
const MINUTE = 60000, DAY = 1440 * MINUTE;
/** How long each kind may be used. `late`: how much older it may still be when its source does not answer. */
export const SHELVES = {
  trees: { life: 365 * DAY }, // heights of trees, measured once; the files never change
  articles: { life: 7 * DAY, late: 60 * DAY }, // Wikipedia, Wikidata and Commons
  counters: { life: 30 * DAY, late: 365 * DAY }, // where the traffic counters stand
  "traffic-hk": { life: MINUTE }, // as often as each city measures anew
  "traffic-madrid": { life: 5 * MINUTE },
};
// Never here: Google's ratings and reviews (its terms forbid it), a visitor's own things, and forecasts, which must be new.
const NAME = "world-kept-1", WHEN = "x-kept";
const address = (shelf, key) => `${globalThis.location?.origin ?? "https://localhost"}/kept/${shelf}/${encodeURIComponent(key)}`;
const open = () => { try { return globalThis.caches ? caches.open(NAME).catch(() => null) : Promise.resolve(null); } catch { return Promise.resolve(null); } };
// Articles show which places someone looked at, so they follow "Remember recent places and searches" in the preferences.
const PERSONAL = new Set(["articles"]);
const remembers = () => { try { return JSON.parse(localStorage.getItem("small-world.places"))?.historyEnabled !== false; } catch { return true; } };
const allowed = (shelf) => !PERSONAL.has(shelf) || remembers();
/** Takes away everything that shows where someone has been. */
export async function forget() {
  const shelf = await open();
  for (const q of await shelf?.keys() ?? []) if (PERSONAL.has(new URL(q.url).pathname.split("/")[2])) await shelf.delete(q);
}
const asking = new Map();
let swept = !globalThis.document; // once a visit, by the page and not by its workers

/** The answer to `ask` (a function that gives a Response), or the one kept under `key`. Always a fresh Response to read. */
export function kept(shelf, key, ask) {
  const id = address(shelf, key);
  if (!swept) { swept = true; setTimeout(() => tidy().catch(() => {}), MINUTE); }
  if (!asking.has(id)) asking.set(id, find(SHELVES[shelf], id, ask, allowed(shelf)).finally(() => asking.delete(id)));
  return asking.get(id).then((r) => r.clone());
}
async function find({ life, late = 0 }, id, ask, may) {
  const shelf = may ? await open() : null, old = await shelf?.match(id).catch(() => null), age = old ? Date.now() - Number(old.headers.get(WHEN)) : Infinity;
  if (age >= 0 && age < life) return old;
  let fresh;
  try { fresh = await ask(); } catch (e) { if (age < life + late) return old; throw e; }
  if (!fresh.ok) return age < life + late ? old : fresh;
  const body = await fresh.arrayBuffer(), headers = { "content-type": fresh.headers.get("content-type") ?? "application/octet-stream", [WHEN]: String(Date.now()) };
  const made = () => new Response(body, { headers });
  if (shelf) shelf.put(id, made()).catch(() => tidy(0.5)); // full: the older half goes, this one is asked for again next time
  return made();
}
/** Takes away what has outlived its use, and with `share` that part of the rest, the oldest first. */
export async function tidy(share = 0) {
  const shelf = await open();
  if (!shelf) return;
  const all = [];
  for (const q of await shelf.keys()) {
    const rule = SHELVES[new URL(q.url).pathname.split("/")[2]], r = await shelf.match(q), age = Date.now() - Number(r?.headers.get(WHEN));
    if (!rule || !(age < rule.life + (rule.late ?? 0))) await shelf.delete(q); else all.push([age, q]);
  }
  all.sort((a, b) => b[0] - a[0]);
  for (const [, q] of all.slice(0, Math.ceil(all.length * share))) await shelf.delete(q);
}
