import { pictureFor } from "./pictures.js?v=2028.79";
import { sourceNote } from "./source-note.js?v=2027.84";
import { language, locale } from "./app-language.js?v=2028.44";
import { eventSlot } from "./event-time.js?v=2027.25";
import { canPreload } from "./city-preload.js?v=2028.87";
// Event list rows and the single-event view. Everything is set as text, never
// as HTML, because names and descriptions come from outside sources.
import { civilDay, dayDate, span, dayIndex, isoDay } from "./calendar.js?v=2027.25";
import { rarityBadge } from "./event-rank.js?v=2028.31";
import { sourcesOf, ACCESS_LABELS, accessLine, placeLine, statusLabel, showLine, timeLine } from "./events.js?v=2027.84";

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function dateLine(e) {
  const day = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
  const s = day(e.start), t = day(e.end || e.start);
  const full = { month: "long", day: "numeric", year: "numeric" };
  if (language() !== "en" && +s <= +t) return new Intl.DateTimeFormat(locale(),full).formatRange(s,t);
  if (+s === +t) return s.toLocaleDateString("en-US", full);
  if (s.getFullYear() !== t.getFullYear()) return `${s.toLocaleDateString("en-US", full)} – ${t.toLocaleDateString("en-US", full)}`;
  const month = s.toLocaleDateString("en-US", { month: "long" });
  if (s.getMonth() === t.getMonth()) return `${month} ${s.getDate()}–${t.getDate()}, ${s.getFullYear()}`;
  return `${month} ${s.getDate()} – ${t.toLocaleDateString("en-US", full)}`;
}

const whenLine = (e, context) => [dateLine(e), timeLine(e, context)].filter(Boolean).join(" · ");
const cityLine = (e) => [e.city, e.country].filter(Boolean).join(", ");

const certainty = (e) => statusLabel(e, civilDay(new Date()));
// Who can come, and whether entry is free or ticketed (with price where published).
const access = (e) => (e.access || e.price ? accessLine(e) : "");
const shortDay = (iso, k, all) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", k && all[k - 1].slice(0, 7) === iso.slice(0, 7) ? { day: "numeric" } : { month: "long", day: "numeric" });
function peakLine(e) {
  const days = [...(e.peaks ?? [])].sort().map(shortDay);
  const when = days.length ? `Peak ${days.length > 1 ? "days" : "day"}: ${days.length > 1 ? `${days.slice(0, -1).join(", ")} and ${days.at(-1)}` : days[0]}` : "";
  return [when, e.peakNote].filter(Boolean).join(" · ");
}

function tagRow(tags) {
  const row = el("div", "fi-tags");
  for (const t of tags) row.append(el("span", "fi-tag", t));
  return row;
}

export function openable(node, onOpen) {
  node.tabIndex = 0;
  node.setAttribute("role", "button");
  node.addEventListener("click", onOpen);
  node.addEventListener("keydown", (k) => {
    if (k.key !== "Enter" && k.key !== " ") return;
    k.preventDefault();
    onOpen();
  });
  return node;
}

let hoverTimer;
export function anticipateMap(row, selected) {
  const cancel = () => clearTimeout(hoverTimer);
  const start = () => {
    cancel();
    hoverTimer = setTimeout(() => {
      if (row.isConnected && canPreload(navigator)) import("./open-cities.js?v=2028.87").then(m => m.prepareDetailed(selected())).catch(() => {});
    }, 250);
  };
  row.addEventListener("pointerenter", start);
  row.addEventListener("pointerleave", cancel);
  row.addEventListener("focusin", start);
  row.addEventListener("focusout", cancel);
  return row;
}

export function eventRow(e, { context, tags, onOpen }) {
  const row = openable(el("div", "fi-top-entry"), onOpen);
  anticipateMap(row, () => e);
  const photo = pictureFor(e.lat, e.lng);
  if (photo) row.append(photo);
  row.append(el("div", "fi-name", e.name));
  if (e.subtitle) row.append(el("div", "fi-status", e.subtitle));
  row.append(el("div", "fi-location", cityLine(e)), el("div", "fi-date", whenLine(e, context)));
  const { upcomingMain } = eventSlot(e, context);
  if (upcomingMain) row.append(el("div", "fi-date", showLine(upcomingMain) + " local time"));
  const notes = [rarityBadge(e), access(e)].filter(Boolean).join(" · ");
  if (notes) row.append(el("div", "fi-status", notes));
  if (e.status !== "confirmed" || e.state) row.append(el("div", "fi-status", certainty(e)));
  if (tags.length) row.append(tagRow(tags));
  if (e.desc) row.append(el("p", "fi-desc", e.desc));
  return row;
}

// The way into the 3D city, from an event, a city or a place.
export function streetLink(what, onStreet, place, scene) {
  // The place page redraws when weather, hours and photos resolve. Carry
  // its existing viewer through that synchronous DOM replacement.
  const key = JSON.stringify([what, place.lat, place.lng, place.name, place.id]);
  const clock = scene && JSON.stringify([scene.date, scene.time, scene.zone]);
  const previous = document.querySelector?.("sw-city-browser");
  if (what !== "City" && previous?.previewKey === key) {
    previous.openStreet = onStreet;
    if (previous.sceneClock !== clock) {
      previous.sceneClock = clock;
      if (previous.classList.contains("requested")) queueMicrotask(() => {
        if (previous.isConnected) previous.openStreet(previous, false).catch(() => previous.retry?.());
      });
    }
    return previous;
  }
  const host = el("sw-city-browser", "sw-preview");
  host.previewKey = key;
  host.sceneClock = clock;
  // A page drawn again keeps its open map open, rather than opening it once more.
  if (previous?.previewKey === key && previous.classList.contains("ready")) host.classList.add("ready");
  host.openStreet = onStreet;
  const button = el("button", "fi-street");
  button.type = "button";
  const play = el("button", "sw-preview-play");
  play.title = "Start 3D";
  play.setAttribute("aria-label", play.title);
  play.type = "button";
  play.hidden = true;
  host.append(play, button);
  if (globalThis.customElements) {
    button.onclick = () => host.openStreet();
    import("./city-browser.js?v=2028.87").then(({ connectBrowser }) => {
      if (host.isConnected) connectBrowser(host, { ...place, ...(what === "City" ? {coordPrecision:"city"} : {}) }, (...args) => host.openStreet(...args));
    }).catch(() => { host.remove(); dispatchEvent(new Event("small-world:file-missing")); });
  }
  return host;
}

const STAGES = ["venue_stage", "fan_zone", "public_viewing"];

export function eventView(e, { context, tags, weather, heart, parent, programme, plan, article, related = [], onOpen, onClose, onStreet, onCity, onVenue, scene }) {
  const view = document.createDocumentFragment();
  const name = openable(el("h2", "fi-name", e.name), onClose);
  name.setAttribute("aria-label", `${e.name}. Back to the list`);
  if (heart) { const top = el("div", "nt-top"); top.append(name, heart); view.append(top); }
  else view.append(name);
  if (e.subtitle) view.append(el("div", "fi-status", e.subtitle));
  if (parent) view.append(openable(el("div", "fi-link", `Part of ${parent.name}`), () => onOpen(parent)));

  const where = el("div", "fi-location", onCity ? "" : cityLine(e));
  if (onCity) {
    const city = el("button", "fi-city", e.city);
    city.type = "button";
    city.addEventListener("click", onCity);
    where.append(city, e.country ? `, ${e.country}` : "");
  }
  view.append(where);
  const place = placeLine(e);
  if (place) {
    const label = el(onVenue ? "button" : "div", onVenue ? "fi-place fi-venue" : "fi-place", place);
    if (onVenue) {
      label.type = "button";
      label.title = "Open this place";
      label.setAttribute("aria-label", `${place}. Open this place`);
      label.addEventListener("click", onVenue);
    }
    view.append(label);
  }
  view.append(el("div", "fi-date", whenLine(e, context)));
  // The map comes before whatever can be long, so the column never ends halfway through it.
  view.append(streetLink(["building", "entrance"].includes(e.coordPrecision) ? "Building" : e.coordPrecision && e.coordPrecision !== "city" ? "Site" : "City", onStreet, e, scene));
  if (e.highlights && !e.state) {
    const shows = e.highlights.shows;
    const schedule = el("div", "fi-showtimes");
    if (shows.length > 1) schedule.append(el("div", "fi-search-header", e.city + " · local time"));
    const { show: selected, day } = eventSlot(e, context);
    const other = shows.filter(s => s !== selected);
    const evening = selected?.at.endsWith("T00:00") ? isoDay(dayIndex(selected.at) - 1)
      : selected?.at.slice(0,10) || isoDay(day);
    const past = el("details", "fi-status");
    past.append(el("summary", "Earlier shows"));
    for (const show of other) {
      const section = show.at.slice(0,10) < evening ? past : schedule;
      section.append(el("div", "fi-date", showLine(show)));
    }
    if (past.childElementCount > 1) schedule.append(past);
    if (selected && e.time && e.endTime) schedule.append(el("div", "fi-date", "Event hours · " + timeLine({...e, highlights:null})));
    const source = el("a", "fi-link", "Showtimes ↗");
    source.href = e.highlights.source;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    schedule.append(source);
    view.append(schedule);
  }
  for (const line of [peakLine(e), rarityBadge(e), access(e)]) if (line) view.append(el("div", "fi-status", line));

  // Where the dates come from is kept with the listing. Here only what could still change is said.
  const unsure = certainty(e).replace(/^Dates confirmed(?: · )?/, "");
  if (unsure) view.append(el("div", "fi-status", unsure));
  if (weather) view.append(el("div", "fi-weather", weather));
  if (plan) view.append(plan);

  if (tags.length) view.append(tagRow(tags));
  if (e.desc) view.append(el("p", "fi-desc", e.desc));
  if (e.details) view.append(el("p", "fi-details", e.details));
  if (article) view.append(article);

  const group = (title, items) => {
    if (!items.length) return;
    view.append(el("div", "fi-search-header fi-programme", title));
    for (const item of items) {
      const row = openable(el("div", "fi-item"), () => onOpen(item));
      row.append(el("div", "fi-item-name", item.name), el("div", "fi-date", [whenLine(item), item.room || item.venue, item.city !== e.city && item.city].filter(Boolean).join(" · ")));
      view.append(row);
    }
  };
  group("Where it happens", programme.filter((item) => STAGES.includes(item.role)));
  group("Programme", programme.filter((item) => !STAGES.includes(item.role)));
  group("Also around it", related);
  const references = sourcesOf(e).map(({ href, host }) => {
    const a = el("a", "", host);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  });
  if (references.length) view.append(sourceNote(...references.flatMap((a, i) => i ? [" · ", a] : [a])));
  return view;
}

export const listHeader = (text) => el("div", "fi-search-header", text);
export const dayName = (day) => dayDate(day).toLocaleDateString(locale(), { month: "long", day: "numeric" });
export const duration = (e) => { const [a, b] = span(e); return b - a + 1; };

const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2027, m, 1));
export const monthName = (m) => MONTHS[m].toLocaleDateString(locale(), { month: "long" });

// ── Nearest and Anywhere ──

export function textRow(name, where, onOpen) {
  const row = openable(el("div", "fi-top-entry nt-row"), onOpen);
  row.append(el("div", "fi-name", name));
  if (where) row.append(el("div", "fi-location", where));
  return row;
}

export const note = (text) => el("p", "fi-note", text);
