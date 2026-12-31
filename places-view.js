// What Nearest and Anywhere show beside the globe. Everything is set as text, never as HTML.
import { showGoogle } from "./places-kit.js?v=2027.13";
import { statusLabel, timeLine } from "./events.js?v=2027.13";
import { dateLine, el, listHeader, note, openable, streetLink } from "./panel.js?v=2027.13";
import { distance, heart } from "./nicetime-view.js?v=2027.13";

const link = (text, href, className = "fi-link") => {
  const a = el("a", className, text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
};
const web = (href) => { try { const u = new URL(href); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
const button = (className, text, onPress, label) => {
  const b = el("button", className, text);
  b.type = "button";
  if (label) b.setAttribute("aria-label", label);
  b.addEventListener("click", onPress);
  return b;
};

// ── How far, in distance or in time ──

// The straight line, lengthened as streets do, at the pace of each.
const BY = { walk: [4.8, 1.25], bike: [15, 1.3], car: [28, 1.4] };
const minutes = (m) => (m < 60 ? `${Math.max(1, Math.round(m))} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`);
const lasts = (km, how) => minutes((km * BY[how][1] * 60) / BY[how][0]);
export const HOW = [[null, "Distance"], ["walk", "Walk"], ["bike", "Bike"], ["car", "Car"]];
export const reach = (km, how) => (how ? lasts(km, how) : distance(km));
const allWays = (km) => [["walk", 12], ["bike", 60], ["car", Infinity]].filter(([, most]) => km < most)
  .map(([how, ]) => `${lasts(km, how)} ${{ walk: "on foot", bike: "by bike", car: "by car" }[how]}`).join(" · ");

// ── The front: a large line, and the kinds ──

// "Nearest: Bangkok". The second word is a press away from being another one.
export function bigTitle(word, name, onPress) {
  const h = el("h2", "pl-hero", name ? `${word}: ` : word);
  if (name) h.append(onPress ? button("pl-where", name, onPress, `${name}. Choose another place`) : name);
  return h;
}

// A kind of place in large type. Pointing at it names the nearest one; on a phone that name stands under it.
export function bigKind(t, { how, onOpen, onPoint }) {
  const row = openable(el("div", "pl-kind"), () => t.place && onOpen(t.place));
  const name = el("span", "pl-kind-name", t.kind), place = el("span", "pl-kind-place"), far = el("span", "pl-kind-far");
  row.append(name, place, far);
  row.setPlace = (p) => {
    t.place = p;
    row.classList.toggle("is-empty", !p);
    row.setAttribute("aria-disabled", String(!p));
    place.textContent = p ? p.name : "";
    far.replaceChildren(...(p ? [el("span", "", reach(p.km, how())), el("span", "pl-kind-at", p.address || "")] : []));
  };
  row.setPlace(t.place);
  const point = () => { if (t.place) onPoint(t.place); };
  row.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") point(); });
  row.addEventListener("focus", point);
  row.addEventListener("pointerleave", () => onPoint(null));
  row.addEventListener("blur", () => onPoint(null));
  return row;
}

// Every kind there is, in columns under its group.
export function kindColumns(groups, onPick, { tiny = false } = {}) {
  const view = document.createDocumentFragment();
  for (const g of groups) {
    if (!g.types.length) continue;
    if (g.group) view.append(el("h3", tiny ? "pl-group is-tiny" : "pl-group", g.group));
    const box = el("div", "pl-columns");
    box.append(...g.types.map((t) => button("pl-cell", t.kind, () => onPick(t))));
    view.append(box);
  }
  return view;
}

// ── Lists ──

// One place in a list, its picture beside it once there is one.
export function placeRow(p, onOpen, { kind = true, how = null, onPoint = null } = {}) {
  const row = openable(el("div", "pl-row"), onOpen), words = el("div", "pl-row-words");
  words.append(el("div", "pl-row-name", p.name));
  const line = [kind && p.kind, p.km != null && reach(p.km, how), p.address || p.city].filter(Boolean).join(" · ");
  if (line) words.append(el("div", "pl-row-line", line));
  row.append(words);
  row.setShot = (s) => {
    if (!s || row.querySelector("img")) return;
    const img = el("img", "pl-thumb");
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => img.remove());
    img.src = s.small;
    row.append(img);
  };
  if (onPoint) {
    row.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") onPoint(p); });
    row.addEventListener("focus", () => onPoint(p));
    row.addEventListener("pointerleave", () => onPoint(null));
    row.addEventListener("blur", () => onPoint(null));
  }
  return row;
}

// ── Pictures ──

const creditOf = (s) => link([s.author, s.licence].filter(Boolean).join(", ") || "Photo", s.page, "");

// The picture that stands where the globe is while a name is pointed at.
export function peek() {
  const box = el("figure", "pl-shot pl-peek"), img = el("img"), credit = el("figcaption");
  let now = null;
  img.alt = "";
  img.addEventListener("load", () => box.classList.toggle("is-on", Boolean(now)));
  img.addEventListener("error", () => box.classList.remove("is-on"));
  box.append(img, credit);
  box.show = (s) => {
    if (s === now) return;
    now = s;
    if (!s) { box.classList.remove("is-on"); return; }
    credit.replaceChildren(el("span", "", [s.author, s.licence].filter(Boolean).join(", ")));
    if (img.src === s.src && img.complete) box.classList.add("is-on");
    else { box.classList.remove("is-on"); img.src = s.src; }
  };
  return box;
}

// All pictures of one place, one at a time. While they are the same the frame is kept, so a page
// that is written again neither blinks nor starts over.
let framed = null;
function photos(shots, name) {
  const key = [name, ...shots.map((s) => s.src)].join(" ");
  if (framed?.key === key) return framed.box;
  let k = 0;
  const box = el("figure", "pl-shot"), img = el("img"), credit = el("figcaption"), who = el("span"), count = el("span");
  const turn = (by) => { k = (k + by + shots.length) % shots.length; show(); };
  const show = () => {
    img.src = shots[k].src;
    if (img.complete && img.naturalWidth) box.classList.add("is-on");
    who.replaceChildren(creditOf(shots[k]));
    count.textContent = shots.length > 1 ? `${k + 1} of ${shots.length}` : "";
    box.classList.toggle("is-one", shots.length < 2);
    if (shots.length > 1) new Image().src = shots[(k + 1) % shots.length].src; // the next one is ready when asked for
  };
  img.alt = name;
  img.addEventListener("load", () => box.classList.add("is-on"));
  img.addEventListener("error", () => { shots.splice(k, 1); if (!shots.length) box.remove(); else { k %= shots.length; show(); } });
  img.addEventListener("click", (e) => { if (shots.length > 1) turn(e.offsetX < img.clientWidth / 3 ? -1 : 1); });
  const turns = el("span", "pl-steps");
  turns.append(button("pl-step", "◀", () => turn(-1), "Previous photo"), count, button("pl-step", "▶", () => turn(1), "Next photo"));
  credit.append(who, turns);
  box.tabIndex = 0;
  box.setAttribute("aria-label", name + " photos");
  box.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key) || shots.length < 2) return;
    event.stopPropagation();
    event.preventDefault();
    turn(event.key === "ArrowRight" ? 1 : -1);
  });
  let touch;
  box.addEventListener("touchstart", e => { touch = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  box.addEventListener("touchend", e => {
    if (!touch || shots.length < 2 || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - touch.clientX, dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.5)) turn(dx < 0 ? 1 : -1);
    touch = null;
  }, { passive: true });
  const prev = button("pl-photo-nav pl-prev", "‹", () => turn(-1), "Previous image");
  const next = button("pl-photo-nav pl-next", "›", () => turn(1), "Next image");
  box.append(img, prev, next, credit);
  show();
  framed = { key, box };
  return box;
}

// ── Opening hours ──

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], SAY = ["M", "T", "W", "Th", "F", "Sa", "Su"];
const clock = (h, m) => { const n = h % 24; return `${n % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${n < 12 ? "am" : "pm"}`; };
const span = (s) => { const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(s.trim()); return m && `${clock(+m[1], +m[2])}–${clock(+m[3], +m[4])}`; };

// "Tu-Su 10:00-18:00; Mo off" as one entry a day, or null when it says more than that.
export function week(text) {
  const t = String(text || "").trim().replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g, (d) => d.slice(0, 2)).replace(/[–—]/g, "-");
  if (t === "24/7") return [["Open", "day and night"]];
  const days = Array(7).fill(null), also = [];
  for (const rule of t.split(/\s*[;\n]\s*/).filter(Boolean)) {
    if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d+.*\b(off|closed)$/i.test(rule)) { also.push(["", rule.replace(/\b0(?=\d)/g, "").replace(/off$/, "closed")]); continue; }
    const m = /^(?:((?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:\s*[-,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su|PH))*)\s+)?(off|closed|[\d:,\s-]+)$/i.exec(rule);
    if (!m) { if (/^(PH|SH)\b/.test(rule)) continue; return null; }
    const hours = /off|closed/i.test(m[2]) ? "closed" : m[2].split(",").map(span);
    if (Array.isArray(hours) && hours.some((x) => !x)) return null;
    const on = m[1] ? m[1].split(/\s*,\s*/).flatMap((part) => {
      const [a, b] = part.split(/\s*-\s*/).map((d) => DAYS.indexOf(d));
      if (a < 0) return [];
      if (b == null) return [a];
      return Array.from({ length: ((b - a + 7) % 7) + 1 }, (_, k) => (a + k) % 7);
    }) : [0, 1, 2, 3, 4, 5, 6];
    for (const d of on) days[d] = Array.isArray(hours) ? hours.join(", ") : hours;
  }
  if (!days.some(Boolean)) return null;
  return [...(days.every((h) => h === days[0]) ? [["Every day", days[0]]] : days.map((h, d) => [SAY[d], h ?? "closed"])), ...also];
}

// ── One place ──

const CREDITS = { Overture: ["Overture Maps", "https://overturemaps.org"], OpenStreetMap: ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright"], Wikipedia: ["Wikipedia", null], Wikimedia: ["Wikimedia Commons", null] };
const OUTDOORS = /beach|park|garden|peak|mountain|volcano|lake|river|waterfall|spring|cave|forest|island|natur|view|trail|square|plaza|camp|reserve|landscape|pier|bridge/;

// `more` is what a lookup adds a moment later: photos, hours, summary. Null while it is on its way.
export function placePage(p, { up, from, mode, events = [], onEvent, onNear, more, loading, at, of, onStep, onClose, onStreet, saved, onSave, weather, today }) {
  const view = el("article", "pl-page pl-tall");
  const full = { ...p, ...Object.fromEntries(Object.entries(more ?? {}).filter(([, v]) => v != null && v !== "")) };
  const bar = el("div", "pl-bar");
  bar.append(up ? openable(el("div", "pl-up", up.name), up.go) : el("span"));
  if (of > 1) {
    const steps = el("div", "pl-steps");
    steps.append(button("pl-step", "◀", () => onStep(-1), "Previous place"), el("span", "", `${at + 1} of ${of}`), button("pl-step", "▶", () => onStep(1), "Next place"));
    bar.append(steps);
  }
  view.append(bar);
  const kind = full.kind && full.kind !== "-" ? full.kind : "Place";
  const heading = mode === "anywhere" ? "Anywhere" : "Nearest";
  view.append(el("h1", "pl-mast", heading + (kind === "Place" ? "" : ": " + kind)));
  const copy = el("section", "pl-copy");
  view.append(copy);

  const name = openable(el("h2", "pl-name", p.name), onClose);
  name.setAttribute("aria-label", `${p.name}. Back to the list`);
  copy.append(name);
  if (full.local && full.local !== p.name) copy.append(el("div", "pl-local", full.local));

  // One line for each fact, hairlines between.
  const facts = el("div", "pl-facts");
  const fact = (...nodes) => { const kept = nodes.filter(Boolean); if (!kept.length) return; const d = el("div", "pl-fact"); d.append(...kept.map((n) => (typeof n === "string" ? el("span", "", n) : n))); facts.append(d); };
  fact(full.kind && el("strong", "", full.kind), p.km != null && from && `${distance(p.km)} from ${from}`, p.city && !from && p.city);
  if (p.km != null && from) fact(...allWays(p.km).split(" · "));
  fact(full.address);
  const site = web(full.website), phone = full.phone && link(full.phone, `tel:${full.phone.replace(/[^+\d]/g, "")}`);
  if (phone) phone.removeAttribute("target");
  fact(site && link(site.hostname.replace(/^www\./, ""), site.href), phone);
  const days = week(full.hours), now = full.openNow != null && el("strong", "", full.openNow ? "Open now" : "Closed now");
  if (days) fact(now, ...days.map(([d, h], k) => { const s = el(k === today && days.length > 6 ? "strong" : "span", "pl-day"); s.append(`${d} ${h}`.trim()); return s; }));
  else if (full.hours) fact(now, String(full.hours).replace(/\s*[;\n]\s*/g, " · "));
  if (full.wheelchair) fact(`Wheelchair: ${{ yes: "yes", limited: "partly", no: "no" }[full.wheelchair] ?? full.wheelchair}`);
  if (weather) fact(weather);
  copy.append(facts);

  const ways = el("div", "pl-ways"), spot = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
  ways.append(streetLink(p.type && !OUTDOORS.test(p.type) ? "Building" : "View", onStreet), link("Directions", `https://www.openstreetmap.org/directions?to=${encodeURIComponent(spot)}`),
    button("fi-link", "Google photos & reviews", () => showGoogle({ ...p, address: full.address })));
  if (onNear) ways.append(button("fi-link", "Nearby", onNear));
  if (onSave) ways.append(heart(p.name, saved, onSave));
  copy.append(ways);
  if (full.photos?.length) copy.append(photos([...full.photos], p.name));
  if (events.length) {
    const programme = el("section", "pl-events");
    programme.append(el("h3", "", "At this place"));
    for (const e of events) {
      const row = button("pl-event", "", () => onEvent(e));
      row.append(el("strong", "", e.name), el("span", "", [dateLine(e), timeLine(e), e.room,
        (e.status !== "confirmed" || e.state) && statusLabel(e)].filter(Boolean).join(" · ")));
      programme.append(row);
    }
    copy.append(programme);
  }
  if (full.summary) copy.append(el("p", "pl-summary", full.summary));
  if (loading) copy.append(note(more ? "Looking for photos…" : "Looking for photos and opening hours…"));

  const credits = el("div", "pl-credits");
  const wiki = web(full.wikipedia);
  const seen = [[p.source, null], [full.osm && "OpenStreetMap", full.osm], [wiki && "Wikipedia", wiki?.href]].filter(([k]) => CREDITS[k]);
  [...new Map(seen).entries()].forEach(([k, href], i) => { if (i) credits.append(" · "); credits.append(link(CREDITS[k][0], web(href)?.href ?? CREDITS[k][1] ?? "https://en.wikipedia.org")); });
  if (p.credit) credits.append(p.credit.href ? link(p.credit.label, p.credit.href) : p.credit.label);
  copy.append(credits);
  return view;
}

export { listHeader, note };
