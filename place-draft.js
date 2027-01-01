import { sourceNote } from "./source-note.js?v=2027.84";
// The owner's draft of a new place page, beside the one visitors see. It is loaded only where the address says
// ?draft=place, and a switch there turns between the two on the same place.
// From the old Nearest page: one large picture that keeps its frame, the facts always in the same order, and a
// text set large that ends on a whole line and opens where it stands. Short of room, the facts fold before the text.
import { venueContext } from "./place-events.js?v=2027.84";
import { statusLabel, timeLine } from "./events.js?v=2027.84";
import { dateLine, el, note, openable, streetLink } from "./panel.js?v=2027.84";
import { distance } from "./units.js?v=2027.84";
import { heart } from "./nicetime-view.js?v=2027.84";
import { allWays, button, creditsOf, fitted, link, photos, web, week } from "./places-view.js?v=2027.84";
import { guideFor, guideOf } from "./travel-guide.js?v=2027.74";
import { reviewsOf, written } from "./reviews.js?v=2027.81";

const looks = document.createElement("link");
looks.rel = "stylesheet";
looks.href = new URL("./place-draft.css?v=2027.81", import.meta.url).href;
document.head.append(looks);

// ── The switch ──

const KEEP = "small-world.draft-place";
let on = true;
try { on = localStorage.getItem(KEEP) !== "current"; } catch { /* the new one */ }
export const isOn = () => on;

export function addSwitch(again) {
  const box = el("div", "pl-trial");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "Place page");
  const turn = (to) => {
    on = to;
    try { localStorage.setItem(KEEP, on ? "new" : "current"); } catch { /* until the page is closed */ }
    [...box.children].forEach((b, k) => b.setAttribute("aria-pressed", String(Boolean(k) === on)));
    again();
  };
  box.append(button("", "Current", () => turn(false)), button("", "New", () => turn(true)));
  document.querySelector(".viewport").append(box);
  turn(on);
  addEventListener("keydown", (e) => {
    if (e.key !== "b" || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea, [contenteditable]") || !document.querySelector(".pl-page")) return;
    turn(!on);
  });
}

// ── What the reader chose, kept while the page of a place is written again ──

let kept = { of: null };
const choice = (p) => {
  const of = `${p.name}@${p.lat},${p.lng}`;
  if (kept.of !== of) kept = { of, open: false, voice: "", hours: false, map: false };
  return kept;
};

// The large picture stands beside the column, not in it: Safari cuts a fixed picture off at the edge of a scrolling parent.
// On a phone it stays between the words.
const stand = el("div", "pd-stand");
document.querySelector(".viewport").append(stand);
function hang(view) {
  const box = view.shot, beside = innerWidth > 640;
  if (!box) { stand.replaceChildren(); return; }
  if (beside ? box.parentElement === stand : box.parentElement === view) return;
  if (beside) stand.replaceChildren(box); else view.querySelector(".pl-facts").before(box);
}

// A picture that fills half a screen is asked for larger, once the first one is there.
function sharp(box) {
  const img = box.querySelector("img");
  if (!img || img.dataset.sharp) return box;
  img.dataset.sharp = "1";
  const larger = () => {
    const src = img.src, big = src.replace(/\/1280px-(?=[^/]+$)/, "/1920px-");
    if (big === src || img.clientWidth * devicePixelRatio < 1400) return;
    const next = Object.assign(new Image(), { crossOrigin: "anonymous" });
    next.onload = () => { if (img.src === src) img.src = big; };
    next.src = big;
  };
  img.addEventListener("load", larger);
  if (img.complete) larger();
  return box;
}

// ── The text ──

// It fills the room that is left and ends on a whole line. What is just a line longer is shown whole.
function settle(view) {
  const text = view.querySelector(".pd-text"), info = view.closest(".festival-info");
  if (!info || !view.offsetParent) return;
  const wide = innerWidth > 640, mine = choice(view.place);
  const room = () => {
    const after = view.nextElementSibling?.childElementCount || view.querySelector(".pl-events") ? 104 : 26;
    const top = text.getBoundingClientRect().top - info.getBoundingClientRect().top + info.scrollTop;
    return (parseFloat(getComputedStyle(info).maxHeight) || innerHeight) - top - after - 34;
  };
  info.style.removeProperty("--pd-cut");
  view.classList.toggle("is-folded", !wide && !mine.hours);
  view.classList.remove("is-tight");
  if (!text) return trim(view, info, wide);
  const line = parseFloat(getComputedStyle(text).lineHeight);
  if (wide && !mine.hours && room() < line * 6) view.classList.add("is-folded");
  if (wide && room() < line * 5) view.classList.add("is-tight");
  text.style.webkitLineClamp = "none";
  const all = Math.round(text.scrollHeight / line), fits = wide ? Math.max(4, Math.floor(room() / line)) : 8, whole = all <= fits + 1;
  if (!whole && !mine.open) text.style.webkitLineClamp = String(fits);
  text.classList.toggle("is-cut", !whole && !mine.open);
  const more = view.querySelector(".pd-more");
  more.hidden = whole;
  more.textContent = mine.open ? "Less" : "More";
  more.setAttribute("aria-expanded", String(mine.open));
  trim(view, info, wide);
}
// The column never ends in the middle of a row.
function trim(view, info, wide) {
  if (!wide || info.scrollTop) return;
  const end = info.getBoundingClientRect().bottom;
  for (const row of view.parentElement.querySelectorAll(".pl-events h3, .pl-event, .pl-group, .pl-row, .pl-act, .pl-credits")) {
    const { top, bottom } = row.getBoundingClientRect();
    if (top < end && bottom > end + 1) { info.style.setProperty("--pd-cut", `${Math.ceil(end - top)}px`); return; }
  }
}
const settling = new ResizeObserver(() => document.querySelectorAll(".pl-page.is-new").forEach((view) => { hang(view); settle(view); }));
settling.observe(document.documentElement);
document.fonts?.ready.then(() => document.querySelectorAll(".pl-page.is-new").forEach(settle));

function voices(view, texts, mine) {
  const box = el("div", "pd-voices"), text = el("p", "pd-text"), foot = el("div", "pd-foot"), tabs = el("div", "pd-tabs");
  const say = () => {
    const k = Math.max(0, texts.findIndex((t) => t.name === mine.voice)), voice = texts[k];
    [...tabs.children].forEach((b, n) => b.setAttribute("aria-pressed", String(n === k)));
    view.classList.toggle("is-reviews", Boolean(voice.ask));
    if (!voice.ask) { text.textContent = voice.text; return; }
    if (!text.textContent) text.textContent = "Looking for reviews…"; // else what was there stays until they come
    voice.ask().then((nodes) => { if (mine.voice === voice.name && view.isConnected) { text.replaceChildren(...nodes); settle(view); } });
  };
  const open = () => { mine.open = !mine.open; settle(view); };
  text.addEventListener("click", (e) => { if (!e.target.closest("a") && !view.querySelector(".pd-more").hidden && !String(getSelection())) open(); });
  if (texts.length > 1) tabs.append(...texts.map((t) => button("", t.name, () => { mine.voice = t.name; say(); settle(view); })));
  foot.append(button("pd-more", "More", open), tabs);
  box.append(text, foot);
  say();
  return box;
}

// ── The page ──

export function placePage(p, { up, from, eventDay, eventNow, events = [], onEvent, onNear, more, loading, at, of, onStep, onBack = true, onClose, onStreet, saved, onSave, weather, today, again, looking = loading }) {
  const view = el("article", "pl-page pl-tall is-new"), mine = choice(p);
  view.place = p;
  const full = { ...p, ...Object.fromEntries(Object.entries(more ?? {}).filter(([, v]) => v != null && v !== "")) };
  if (p.kind && p.kind !== "-") full.kind = p.kind;

  const bar = el("div", "pl-bar");
  bar.append(up ? openable(el("div", "pl-up", up.name), up.go) : el("span"));
  if (of > 1) {
    const steps = el("div", "pl-steps"), back = button("pl-step", "◀", () => onStep(-1), "Previous place");
    back.classList.toggle("is-away", !onBack);
    back.disabled = !onBack;
    steps.append(back, el("span", "", `${at + 1} of ${of}`), button("pl-step", "▶", () => onStep(1), "Next place"));
    bar.append(steps);
  }
  const name = openable(el("h2", "pl-name", p.name), onClose);
  name.setAttribute("aria-label", `${p.name}. Back to the list`);
  view.append(bar, fitted(name));
  if (full.local && full.local !== p.name) view.append(el("div", "pl-local", full.local));

  // The picture, or the map in its place. The 3D map starts only when it is asked for, or where there is no photo.
  const pictured = full.photos?.length > 0, map = pictured ? mine.map : !looking;
  view.classList.toggle("has-photos", pictured);
  view.shot = pictured && !mine.map ? sharp(photos([...full.photos], p.name)) : null;

  // The facts: what and how far, where, how to reach it, when.
  const facts = el("div", "pl-facts");
  const fact = (className, ...nodes) => {
    const all = nodes.filter(Boolean);
    if (!all.length) return;
    const d = el("div", `pl-fact ${className}`);
    d.append(...all.map((n) => (typeof n === "string" ? el("span", "", n) : n)));
    facts.append(d);
  };
  fact("is-lead", full.kind && el("strong", "", full.kind), p.km != null && from && `${distance(p.km)} from ${from}`, p.city && !from && p.city);
  if (p.km != null && from) fact("is-extra", ...allWays(p.km).split(" · "));
  fact("", full.address);
  const site = web(full.website), phone = full.phone && link(full.phone, `tel:${full.phone.replace(/[^+\d]/g, "")}`);
  if (phone) phone.removeAttribute("target");
  fact("", site && link(site.hostname.replace(/^www\./, ""), site.href), phone);
  const days = week(full.hours), now = full.openNow != null && el("strong", full.openNow ? "pl-open" : "", full.openNow ? "Open now" : "Closed now");
  if (days?.length > 6) {
    fact("pd-week", now, ...days.map(([d, h], k) => { const s = el(k === today ? "strong" : "span", "pl-day"); s.append(`${d} ${h}`.trim()); return s; }));
    fact("pd-today", now && now.cloneNode(true), `Today ${days[today][1]}`, button("fi-link", "All hours", () => { mine.hours = true; settle(view); }));
  } else if (days) fact("", now, ...days.map(([d, h]) => `${d} ${h}`.trim()));
  else if (full.hours) fact("", now, String(full.hours).replace(/\s*[;\n]\s*/g, " · "));
  fact("is-extra", weather, full.wheelchair && `Wheelchair: ${{ yes: "yes", limited: "partly", no: "no" }[full.wheelchair] ?? full.wheelchair}`);
  view.append(facts);
  hang(view);

  const ways = el("div", "pl-ways"), spot = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
  const maps = `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: [p.name, full.address || p.city || spot].filter(Boolean).join(", ") })}`;
  ways.append(link("Directions", `https://www.openstreetmap.org/directions?to=${encodeURIComponent(spot)}`), link("Google Maps", maps));
  if (onNear) ways.append(button("fi-link", "Nearby", onNear));
  if (pictured) ways.append(button("fi-link", mine.map ? "Photos" : "3D map", () => { mine.map = !mine.map; again(); }));
  if (onSave) ways.append(heart(p.name, saved, onSave));
  view.append(ways);
  if (map) view.append(streetLink("Building", onStreet, p));

  // What is written about it, each source a text of its own.
  const guide = guideOf(p), texts = [];
  if (full.summary) texts.push({ name: full.wikipedia ? "Wikipedia" : "About", text: full.story || full.summary });
  if (guide) texts.push({ name: "Travel guide", text: guide.text });
  // Google allows its reviews only where no other map is in sight: beside the photo, never beside the globe or the 3D map
  if (view.shot) texts.push({ name: "Reviews", ask: () => reviewsOf(p).then((found) => written(found, maps)) });
  if (texts.length) view.append(voices(view, texts, mine));
  else if (looking) view.append(note("Looking for photos and texts…"));
  if (guide === undefined) guideFor(p).then((found) => { if (found && view.isConnected) again(); });

  if (events.length) {
    const programme = el("section", "pl-events");
    programme.append(el("h3", "", "At this place"));
    for (const e of events) {
      const context = venueContext(e, eventDay, eventNow), row = button("pl-event", "", () => onEvent(e, context));
      row.append(el("strong", "", e.name), el("span", "", [dateLine(e), timeLine(e, context), e.room, (e.status !== "confirmed" || e.state) && statusLabel(e)].filter(Boolean).join(" · ")));
      programme.append(row);
    }
    view.append(programme);
  }
  const credits = creditsOf(p, full);
  if (guide) credits.append(" · ", link("Wikivoyage", guide.href), " (", link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"), ")");
  view.append(sourceNote(credits));
  requestAnimationFrame(() => settle(view));
  return view;
}

/** The list of other places under the page came or went: the text takes the room that is left. */
export const resettle = () => document.querySelectorAll(".pl-page.is-new").forEach(settle);
