import { t as tr } from "./app-language.js?v=2027.91";
import { sourceNote } from "./source-note.js?v=2027.84";
// The page of one place. It was the owner's draft until 2027-01-02 and is everyone's since. Where the address says
// ?draft=place a switch turns between it and the page before (placePage in places-view.js) on the same place.
// From the old Nearest page: one large picture that keeps its frame, the facts always in the same order, and a
// text set large that ends on a whole line and opens where it stands. Short of room, the facts fold before the text.
import { venueContext } from "./place-events.js?v=2027.84";
import { statusLabel, timeLine } from "./events.js?v=2027.84";
import { dateLine, el, note, openable, streetLink } from "./panel.js?v=2027.99";
import { distance } from "./units.js?v=2027.84";
import { heart } from "./nicetime-view.js?v=2027.99";
import { allWays, button, creditsOf, fitted, link, OUTDOORS, photos, watchOpening, web, week } from "./places-view.js?v=2027.100";
import { guideFor, guideOf } from "./travel-guide.js?v=2027.74";
import { reviewed, reviewsOf, without } from "./reviews.js?v=2027.100";

// Called once places.css is in, because this one comes after it.
export function dress() {
  const looks = document.createElement("link");
  looks.rel = "stylesheet";
  looks.href = new URL("./place-draft.css?v=2027.100", import.meta.url).href;
  document.head.append(looks);
}

// ── The switch ──

const KEEP = "small-world.draft-place";
let on = true; // the page before shows only where the switch is
export const isOn = () => on;

export function addSwitch(again) {
  try { on = localStorage.getItem(KEEP) !== "current"; } catch { /* the new one */ }
  const box = el("div", "pl-trial");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "Place page");
  const turn = (to) => {
    on = to;
    try { localStorage.setItem(KEEP, on ? "new" : "current"); } catch { /* until the page is closed */ }
    [...box.children].forEach((b, k) => b.setAttribute("aria-pressed", String(Boolean(k) === on)));
    again();
  };
  box.append(button("", "Before", () => turn(false)), button("", "New", () => turn(true)));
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
  if (kept.of !== of) kept = { of, open: {}, hours: false, map: null, found: null };
  return kept;
};

// ── Two screens ──
// One has everything in one layout: photo, facts, texts, reviews. The other is the 3D map. They are never there together,
// because Google allows its reviews only away from maps that aren't its own. A swipe or the button goes from one to the other.

const viewport = document.querySelector(".viewport");
// The photo and the reviews stand beside the column, not in it: Safari cuts a fixed picture off at the edge of a scrolling parent.
// On a phone they stay between the words.
const stand = el("div", "pd-stand");
viewport.append(stand);
function hang(view) {
  const parts = [view.shot, view.said].filter(Boolean), beside = innerWidth > 640;
  if (!beside) {
    if (view.shot && view.shot.parentElement !== view) view.querySelector(".pl-facts").before(view.shot);
    if (view.said && view.said.parentElement !== view) view.querySelector(".context-credit").before(view.said);
  }
  const here = beside ? parts : [];
  if (here.length !== stand.children.length || here.some((x, k) => stand.children[k] !== x)) stand.replaceChildren(...here);
  stand.classList.toggle("is-bare", !view.shot);
}

function flip(view, toMap, way = -1) {
  if (view.onMap === toMap || stand.matches(".is-going, .is-coming")) return;
  choice(view.place).map = toMap;
  stand.style.setProperty("--way", toMap ? way : -way); // it leaves the way the hand went, and comes in from the other side
  const move = (way, ms, then) => { stand.classList.add(way); setTimeout(() => { stand.classList.remove(way); then?.(); }, ms); };
  if (toMap) move("is-going", 220, view.again);
  else { view.again(); move("is-coming", 320); }
}
// There are only two, so a swipe either way turns to the other.
const swiped = (way) => { const view = document.querySelector(".pl-page.is-new"); if (view?.querySelector(".pd-flip")) flip(view, !view.onMap, way); };

// Two fingers on a trackpad. Without this the browser would take it for Back.
let far = 0, rest = 0, done = false;
viewport.addEventListener("wheel", (e) => {
  if (e.ctrlKey || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.5 || !document.querySelector(".pl-page.is-new")) return;
  e.preventDefault();
  e.stopPropagation();
  clearTimeout(rest);
  rest = setTimeout(() => { far = 0; done = false; }, 180);
  far += e.deltaX;
  if (done || Math.abs(far) < 70) return;
  done = true; // one swipe, one turn, however long it rolls on
  swiped(far > 0 ? -1 : 1);
}, { capture: true, passive: false });
// A finger, except on the photo, where it turns to the next one, and on the map, where it moves the map.
let finger = null;
viewport.addEventListener("touchstart", (e) => { finger = e.touches.length === 1 && !e.target.closest(".pl-shot, .sw-preview, #local-city-stage, .stage, input") ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true }); // the numbers, as Safari moves the touch itself along
viewport.addEventListener("touchend", (e) => {
  if (!finger || e.touches.length) return;
  const dx = e.changedTouches[0].clientX - finger.x, dy = e.changedTouches[0].clientY - finger.y;
  finger = null;
  if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 1.8)) swiped(Math.sign(dx));
}, { passive: true });

// The reviews of a place are asked for once its page has been looked at for a moment, so turning through places uses none up.
let listening = 0;
function listen(p, mine, chosen) {
  clearTimeout(listening);
  if (mine.found) return;
  listening = setTimeout(async () => {
    const view = document.querySelector(".pl-page.is-new");
    if (kept !== mine || !view || view.onMap) return;
    if (document.hidden) { listen(p, mine, chosen); return; }
    mine.found = await reviewsOf(p);
    if (kept === mine) document.querySelector(".pl-page.is-new")?.hear();
  }, chosen ? 0 : 1200);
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

// The texts share the room that is left and each ends on a whole line. What is just a line longer is shown whole.
function settle(view) {
  const texts = [...view.querySelectorAll(".pd-text")], info = view.closest(".festival-info");
  if (!info || !view.offsetParent) return;
  const wide = innerWidth > 640, mine = choice(view.place), n = texts.length;
  info.style.removeProperty("--pd-cut");
  view.classList.toggle("is-folded", !wide && !mine.hours);
  view.classList.remove("is-tight");
  if (!n) return trim(view, info, wide);
  const line = parseFloat(getComputedStyle(texts[0]).lineHeight), foot = 42;
  const room = () => {
    const after = view.nextElementSibling?.childElementCount || view.querySelector(".pl-events") ? 104 : 26;
    const top = texts[0].getBoundingClientRect().top - info.getBoundingClientRect().top + info.scrollTop;
    return Math.floor(((parseFloat(getComputedStyle(info).maxHeight) || innerHeight) - top - after - foot * n) / line);
  };
  if (wide && !mine.hours && room() < 5 * n) view.classList.add("is-folded");
  if (wide && room() < 4 * n) view.classList.add("is-tight");
  texts.forEach((t) => { t.style.webkitLineClamp = "none"; });
  const all = texts.map((t) => Math.round(t.scrollHeight / line)), left = Math.max(3 * n, room());
  // The first is given more, and each gets what the other doesn't need
  const first = Math.min(all[0], Math.max(Math.ceil(left * (n > 1 ? 0.58 : 1)), left - (all[1] ?? 0)));
  const fits = wide ? [first, left - first] : [8, 5];
  texts.forEach((t, k) => {
    const open = mine.open[t.dataset.of], whole = all[k] <= fits[k] + 1, more = t.parentElement.querySelector(".pd-more");
    if (!whole && !open) t.style.webkitLineClamp = String(fits[k]);
    t.classList.toggle("is-cut", !whole && !open);
    more.hidden = whole;
    more.textContent = open ? "Less" : "More";
    more.setAttribute("aria-expanded", String(Boolean(open)));
  });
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

function voice(view, { name, text, href }, mine) {
  const box = el("div", "pd-voice"), words = el("p", "pd-text", text), foot = el("div", "pd-foot");
  words.dataset.of = name;
  const open = () => { mine.open[name] = !mine.open[name]; settle(view); };
  words.addEventListener("click", () => { if (!foot.querySelector(".pd-more").hidden && !String(getSelection())) open(); });
  foot.append(button("pd-more", "More", open), href ? link(name, href, "pd-from") : el("span", "pd-from", name));
  box.append(words, foot);
  return box;
}

// ── The page ──

export function placePage(p, { up, from, eventDay, eventNow, events = [], onEvent, onNear, more, loading, at, of, onStep, onBack = true, onClose, onStreet, saved, onSave, weather, today, refreshHours, again, looking = loading }) {
  const view = el("article", "pl-page pl-tall is-new"), mine = choice(p);
  view.place = p;
  const full = { ...p, ...Object.fromEntries(Object.entries(more ?? {}).filter(([, v]) => v != null && v !== "")) };
  if (p.kind && p.kind !== "-") full.kind = p.kind;
  const nameless = p.feature?.unnamed || (p.type === "building" && p.name === "Building"); // a house pressed on the 3D map: nobody wrote about it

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

  // The photo and the reviews, or the map in their place. The 3D map starts only when it is asked for, or where there is no photo.
  const pictured = full.photos?.length > 0, map = mine.map ?? (!pictured && !looking);
  view.classList.toggle("has-photos", pictured);
  view.onMap = map;
  view.again = again;
  view.shot = pictured && !map ? sharp(photos([...full.photos], p.name)) : null;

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
  fact("", p.feature?.address || full.address);
  if (p.feature) {
    const { height, levels, provider } = p.feature;
    if (height || levels) fact("", height && `${+height.toFixed(1)} m`, levels && `${levels} ${levels === 1 ? "floor" : "floors"}`, provider);
    if (p.feature.unnamed && !p.feature.address) fact("", `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`);
  }
  const site = web(full.website), phone = full.phone && link(full.phone, `tel:${full.phone.replace(/[^+\d]/g, "")}`);
  if (phone) phone.removeAttribute("target");
  fact("", site && link(site.hostname.replace(/^www\./, ""), site.href), phone);
  const days = week(full.hours);
  let checking = null; // the two lines that say so ask together
  const recheck = refreshHours && (() => (checking ??= refreshHours().finally(() => { checking = null; })));
  const open = () => { if (!full.hours || full.openNow == null) return null; const said = el("strong"); watchOpening(said, full, recheck); return said; };
  if (days?.length > 6) {
    fact("pd-week", open(), ...days.map(([d, h], k) => { const s = el(k === today ? "strong" : "span", "pl-day"); s.append(`${d} ${h}`.trim()); return s; }));
    fact("pd-today", open(), `Today ${days[today][1]}`, button("fi-link", "All hours", () => { mine.hours = true; settle(view); }));
  } else if (days) fact("", open(), ...days.map(([d, h]) => `${d} ${h}`.trim()));
  else if (full.hours) fact("", open(), String(full.hours).replace(/\s*[;\n]\s*/g, " · "));
  const accolades = full.accolades?.length ? full.accolades : p.accolades?.length ? p.accolades : null;
  if (accolades) {
    const accNodes = accolades.slice(0, 4).map((a) => {
      const txt = [a.label, a.rank].filter(Boolean).join(" ");
      const u = a.url && web(a.url);
      return u ? link(txt, u.href) : txt;
    });
    fact("", ...accNodes);
  }
  fact("is-extra", weather, full.wheelchair && `Wheelchair: ${{ yes: "yes", limited: "partly", no: "no" }[full.wheelchair] ?? full.wheelchair}`);
  view.append(facts);

  const ways = el("div", "pl-ways"), spot = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
  const maps = `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: [p.name, full.address || p.city || spot].filter(Boolean).join(", ") })}`;
  ways.append(link(tr("Directions"), `https://www.openstreetmap.org/directions?to=${encodeURIComponent(spot)}`), link("Google Maps", maps));
  if (onNear) ways.append(button("fi-link", tr("Nearby"), onNear));
  if ((!looking || pictured) && (pictured || !nameless)) ways.append(button("fi-link pd-flip", tr(!map ? "3D map" : pictured ? "Photos and reviews" : "Reviews"), () => flip(view, !map)));
  if (onSave) ways.append(heart(p.name, saved, onSave));
  view.append(ways);
  if (map) view.append(streetLink(p.type && !OUTDOORS.test(p.type) ? "Building" : "View", onStreet, p));

  // What is written about it, each source a text of its own.
  const guide = guideOf(p), texts = [];
  if (full.summary) texts.push({ name: full.wikipedia ? "Wikipedia" : "About", text: full.story || full.summary, href: web(full.wikipedia)?.href });
  if (guide) texts.push({ name: "Travel guide", text: guide.text, href: guide.href });
  view.classList.toggle("has-two", texts.length > 1);
  if (texts.length) view.append(...texts.map((t) => voice(view, t, mine)));
  else if (looking) view.append(note("Looking for photos and texts…"));
  if (guide === undefined && !nameless) guideFor(p).then((found) => { if (found && kept === mine) document.querySelector(".pl-page.is-new")?.again(); }); // the page may have been drawn again since

  if (events.length) {
    const programme = el("section", "pl-events");
    programme.append(el("h3", "", "At this place"));
    for (const e of events) {
      const context = venueContext(e, eventDay, eventNow), row = button("pl-event", "", () => onEvent(e, context));
      row.append(el("strong", "", e.name), el("span", "", [dateLine(e), timeLine(e, context), e.building && e.building !== p.name && e.building, e.room, (e.status !== "confirmed" || e.state) && statusLabel(e)].filter(Boolean).join(" · ")));
      programme.append(row);
    }
    view.append(programme);
  }
  const credits = creditsOf(p, full);
  if (guide) credits.append(" · ", link("Wikivoyage", guide.href), " (", link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"), ")");
  view.append(sourceNote(credits));
  view.hear = () => {
    const chosen = !pictured && mine.map === false;
    view.said?.remove();
    view.said = map ? null : reviewed(mine.found, maps, Boolean(mine.open.reviews), () => { mine.open.reviews = !mine.open.reviews; view.hear(); }) ?? (chosen ? without(mine.found, maps) : null);
    hang(view);
  };
  view.hear();
  if (!map && (pictured || mine.map === false)) listen(p, mine, mine.map === false);
  requestAnimationFrame(() => settle(view));
  return view;
}

/** The list of other places under the page came or went: the text takes the room that is left. */
export const resettle = () => document.querySelectorAll(".pl-page.is-new").forEach(settle);
