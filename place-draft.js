import { t as tr } from "./app-language.js?v=2028.44";
import { sourceNote } from "./source-note.js?v=2027.84";
// The page of one place. It was the owner's draft until 2027-01-02 and is everyone's since. Where the address says
// ?draft=place a switch turns between it and the page before (placePage in places-view.js) on the same place.
// The 3D preview and the full place details share a single scroll.
import { venueContext } from "./place-events.js?v=2028.31";
import { statusLabel, timeLine } from "./events.js?v=2027.84";
import { dateLine, el, note, openable, streetLink } from "./panel.js?v=2028.60";
import { distance } from "./units.js?v=2027.84";
import { heart } from "./nicetime-view.js?v=2028.60";
import { allWays, button, creditsOf, fitted, instagramLink, link, OUTDOORS, photos, watchOpening, web, week } from "./places-view.js?v=2028.60";
import { reviewed, reviewsOf } from "./reviews.js?v=2028.60";
import { guideFor, guideOf } from "./travel-guide.js?v=2027.74";

// Called once places.css is in, because this one comes after it.
export function dress() {
  const looks = document.createElement("link");
  looks.rel = "stylesheet";
  looks.href = new URL("./place-draft.css?v=2028.51", import.meta.url).href;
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

function voice({ name, text, href }) {
  const box = el("div", "pd-voice"), foot = el("div", "pd-foot");
  foot.append(href ? link(name, href, "pd-from") : el("span", "pd-from", name));
  box.append(el("p", "pd-text", text), foot);
  return box;
}

function addReviews(view, bar, content, place, maps, state) {
  const panel = el("div", "pd-review-panel");
  panel.id = "place-reviews";
  panel.setAttribute("aria-label", tr("Reviews"));
  const toggle = button("pd-review-switch", "", () => switchTo(!state.active));
  toggle.setAttribute("aria-controls", panel.id);
  bar.append(toggle);
  view.append(panel);

  function paint(found) {
    const focused = panel.contains(document.activeElement);
    const reviews = reviewed(found, maps, state.expanded, () => {
      state.expanded = !state.expanded;
      paint(found);
    });
    let status = "Loading reviews…";
    if (found?.why === "day" || found?.why === "visitor") status = "Daily review limit reached. Try again tomorrow.";
    else if (found?.failed) status = "Reviews couldn’t load.";
    else if (found) status = "No reviews available here.";
    panel.replaceChildren(el("h3", "pl-group", tr("Reviews")), reviews || note(tr(status)));
    if (focused) panel.querySelector(".pd-more")?.focus({ preventScroll: true });
  }

  function draw() {
    toggle.textContent = tr(state.active ? "Back to place" : "Reviews");
    toggle.setAttribute("aria-expanded", String(state.active));
    // Google's reviews have their own view, away from the map.
    view.classList.toggle("is-reviewing", state.active);
    content.hidden = state.active;
    panel.hidden = !state.active;
    if (!state.active) return;
    paint(state.found);
    if (!state.found) reviewsOf(place).then(found => {
      state.found = found;
      if (view.isConnected && state.active) paint(found);
    });
  }

  function switchTo(active) {
    if (active === state.active || view.closest(".map-full")) return;
    const scroller = view.closest(".festival-info");
    if (active) state.placeScroll = scroller.scrollTop;
    const focusWasInside = content.contains(document.activeElement) || panel.contains(document.activeElement);
    state.active = active;
    draw();
    scroller.scrollTop = active ? 0 : state.placeScroll;
    if (focusWasInside) toggle.focus({ preventScroll: true });
  }

  const onMedia = (target) => target.closest(".pd-inline-map, .pl-shot, input, textarea, select");
  let start;
  view.addEventListener("touchstart", (e) => {
    start = e.touches.length === 1 && !onMedia(e.target) ? e.touches[0] : null;
  }, { passive: true });
  view.addEventListener("touchcancel", () => { start = null; });
  view.addEventListener("touchend", (e) => {
    if (!start || e.touches.length) return;
    const end = e.changedTouches[0];
    const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(64, Math.abs(dy) * 1.8)) switchTo(dx < 0);
  }, { passive: true });

  let across = 0, last = 0;
  view.addEventListener("wheel", (e) => {
    if (e.ctrlKey || onMedia(e.target) || Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.5) return;
    const toReviews = e.deltaX > 0;
    if (state.active === toReviews || view.closest(".map-full")) return;
    e.preventDefault();
    if (e.timeStamp - last > 180 || Math.sign(across) !== Math.sign(e.deltaX)) across = 0;
    last = e.timeStamp;
    across += e.deltaX;
    if (Math.abs(across) > 70) {
      across = 0;
      switchTo(toReviews);
    }
  }, { passive: false });
  draw();
}

// ── The page ──

export function placePage(p, { up, from, eventDay, eventNow, events = [], onEvent, onNear, more, loading, at, of, onStep, onBack = true, onStreet, saved, onSave, weather, today, refreshHours, again, reviewState, looking = loading }) {
  const view = el("article", "pl-page pl-tall is-new");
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
  const title = fitted(el("h2", "pl-name", p.name));
  view.append(bar, title);
  if (full.local && full.local !== p.name) view.append(el("div", "pl-local", full.local));

  const content = el("div", "pd-place-content");
  view.append(content);
  const map = streetLink(p.type && !OUTDOORS.test(p.type) ? "Building" : "View", onStreet, p);
  if (map) map.classList.add("pd-inline-map");
  // The landmark photo leads: it is usually better than the 3D city map, which drops below the text. Where there is
  // no photo, the 3D map leads in its place.
  const shot = full.photos?.length ? sharp(photos([...full.photos], p.name)) : null;
  if (shot) content.append(shot);
  else if (map) content.append(map);

  // The facts: what and how far, where, how to reach it, when.
  const facts = el("div", "pl-facts");
  facts.id = "place-facts";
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
  content.append(facts);

  const ways = el("div", "pl-ways"), spot = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
  const maps = `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: [p.name, full.address || p.city || spot].filter(Boolean).join(", ") })}`;
  ways.append(link(tr("Directions"), `https://www.openstreetmap.org/directions?to=${encodeURIComponent(spot)}`));
  if (onNear) ways.append(button("fi-link", tr("Nearby"), onNear));
  if (full.instagram) ways.append(instagramLink(full.instagram, p.name));
  if (onSave) ways.append(heart(p.name, saved, onSave));
  content.append(ways);

  // What is written about it, each source a text of its own.
  const guide = guideOf(p), texts = [];
  if (full.summary) texts.push({ name: full.wikipedia ? "Wikipedia" : "About", text: full.story || full.summary, href: web(full.wikipedia)?.href });
  if (guide) texts.push({ name: "Travel guide", text: guide.text, href: guide.href });
  view.classList.toggle("has-two", texts.length > 1);
  if (texts.length) {
    const section = el("div");
    section.id = "place-text";
    section.append(...texts.map(voice));
    content.append(section);
  }
  else if (looking) content.append(note("Looking for photos and texts…"));
  if (guide === undefined && !nameless) guideFor(p).then((found) => { if (found) again(); });

  if (events.length) {
    const programme = el("section", "pl-events");
    programme.append(el("h3", "", "At this place"));
    for (const e of events) {
      const context = venueContext(e, eventDay, eventNow), row = button("pl-event", "", () => onEvent(e, context));
      row.append(el("strong", "", e.name), el("span", "", [dateLine(e), timeLine(e, context), e.building && e.building !== p.name && e.building, e.room, (e.status !== "confirmed" || e.state) && statusLabel(e)].filter(Boolean).join(" · ")));
      programme.append(row);
    }
    content.append(programme);
  }
  if (shot && map) content.append(map); // the 3D map, now below the text

  if (!nameless) addReviews(view, bar, content, p, maps, reviewState);

  const credits = creditsOf(p, full);
  if (guide) credits.append(" · ", link("Wikivoyage", guide.href), " (", link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"), ")");
  view.append(sourceNote(credits));
  return view;
}
