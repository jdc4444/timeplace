// What visitors do here, counted and nothing more: how many visits opened a tab, a city or an event, how long things took to
// show and what broke. No cookie, no number for a visitor, no address, no words somebody typed and no spot on the map leave
// the browser, and no other company is told. Each thing is counted once a visit. lookups.futuro.studio adds it to the day's
// totals. Read them with scripts/visits.mjs. Somebody whose browser asks not to be tracked is not counted at all.
const HOME = "https://lookups.futuro.studio/api/tally";
const page = globalThis.document, here = globalThis.location?.hostname ?? "";
const off = () => !page || here !== "world.futuro.studio" || navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === "1" || mine();
const mine = () => { try { return Boolean(localStorage.getItem("sw.owner")); } catch { return false; } }; // owner.js: our own visits
const silent = off(), seen = new Set();
const behind = page?.hidden; // opened in a tab nobody looks at: the browser draws it late, which says nothing about speed
let waiting = [], first = true, shift = 0, slowest = 0, painted = 0;

/** One visit did this. A second time in the same visit adds nothing. */
export function count(what, value) {
  const key = `${what}\n${value}`;
  if (silent || seen.has(key)) return;
  seen.add(key); waiting.push([what, String(value).slice(0, 80)]);
}
const STEPS = [.1, .2, .5, 1, 2, 3, 5, 8, 13, 30];
/** How long something took, as a step: "phone 3" is a phone that waited between 2 and 3 seconds. */
export const took = (what, ms) => behind || count(what, `${device()} ${STEPS.find((s) => ms / 1000 <= s) ?? "more"}`);
const device = () => matchMedia("(pointer: coarse)").matches ? Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet" : "computer";

function send() {
  if (painted) took("first picture", painted);
  if (slowest) took("slowest press", slowest);
  if (!first && !waiting.length) return;
  if (first) {
    count("page moved", shift < .1 ? "steady" : shift < .25 ? "a little" : "a lot");
    let from = ""; try { from = new URL(page.referrer).hostname.replace(/^www\./, ""); } catch {}
    count("device", device()); count("language", (navigator.language ?? "").slice(0, 2)); count("from", from === here ? "" : from || "directly");
    count("release", /\/r\/(\w+)\//.exec(import.meta.url)?.[1] ?? "");
  }
  const body = JSON.stringify({ first, list: waiting });
  if (navigator.sendBeacon(HOME, body)) { first = false; waiting = []; }
}
// An error is told by its kind and its line, without anything in it that could be somebody's: no numbers, addresses or quoted words
function broke(error, file = "", line = "") {
  const text = String(error?.message ?? error ?? "").replace(/https?:\S+/g, "…").replace(/(["'“`]).*?["'”`]/g, "…").replace(/\d+/g, "#").slice(0, 50), name = error?.name ?? "";
  if (name === "AbortError" || name === "TimeoutError" || /ResizeObserver loop|^Script error|aborted/i.test(text)) return;
  const at = file ? [file, line] : /\/([\w.-]+\.js)[^:]*:(\d+)/.exec(error?.stack ?? "")?.slice(1) ?? [];
  count("error", `${(at[0] ?? "").split("/").pop().split("?")[0]}:${at[1] ?? ""} ${text}`);
}
if (!silent) {
  addEventListener("error", (e) => { if (e.message) broke(e.error ?? e.message, e.filename, e.lineno); });
  addEventListener("unhandledrejection", (e) => broke(e.reason));
  const watch = (type, each, more) => { try { new PerformanceObserver((l) => l.getEntries().forEach(each)).observe({ type, buffered: true, ...more }); } catch {} };
  watch("paint", (e) => { if (e.name === "first-contentful-paint") painted = e.startTime; }); // not the largest: the opening shows photos for a while on purpose
  watch("layout-shift", (e) => { if (!e.hadRecentInput) shift += e.value; });
  watch("event", (e) => { if (e.interactionId) slowest = Math.max(slowest, e.duration); }, { durationThreshold: 40 });
  addEventListener("visibilitychange", () => { if (page.hidden) send(); });
  addEventListener("pagehide", send);
}
