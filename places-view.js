import { sourceNote } from "./source-note.js?v=2027.84";
import { t as tr } from "./app-language.js?v=2028.41";
import { venueContext } from "./place-events.js?v=2028.31";
import { articleSections } from "./wiki.js?v=2028.32";
// What Places shows beside the globe. Everything is set as text, never as HTML.
import { statusLabel, timeLine } from "./events.js?v=2027.84";
import { anticipateMap, dateLine, el, listHeader, note, openable, streetLink } from "./panel.js?v=2028.44";
import { distance } from "./units.js?v=2027.84";
import { heart } from "./nicetime-view.js?v=2028.44";

export const link = (text, href, className = "fi-link") => {
  const a = el("a", className, text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
};
export const web = (href) => { try { const u = new URL(href); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
export const button = (className, text, onPress, label) => {
  const b = el("button", className, text);
  b.type = "button";
  if (label) b.setAttribute("aria-label", label);
  b.addEventListener("click", onPress);
  return b;
};

// The place's own Instagram, as an icon that loads nothing from there until it is pressed.
export function instagramLink(account, name) {
  const a = link("", `https://www.instagram.com/${encodeURIComponent(account)}/`, "pl-insta");
  a.setAttribute("aria-label", `${name} on Instagram`);
  a.title = `@${account}`;
  a.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="4.8"/><circle cx="12" cy="12" r="4"/><circle cx="16.9" cy="7.1" r=".55" fill="currentColor"/></svg>';
  return a;
}

// ── How far, in distance or in time ──

// The straight line, lengthened as streets do, at the pace of each.
const BY = { walk: [4.8, 1.25], bike: [15, 1.3], car: [28, 1.4] };
const minutes = (m) => (m < 60 ? `${Math.max(1, Math.round(m))} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`);
const lasts = (km, how) => "≈ " + minutes((km * BY[how][1] * 60) / BY[how][0]);
export const HOW = [[null, "Distance"], ["walk", "Walk"], ["bike", "Bike"], ["car", "Car"]];
export const reach = (km, how) => (how ? lasts(km, how) : distance(km));
export const allWays = (km) => [["walk", 12], ["bike", 60], ["car", Infinity]].filter(([, most]) => km < most)
  .map(([how, ]) => `${lasts(km, how)} ${{ walk: "on foot", bike: "by bike", car: "by car" }[how]}`).join(" · ");

// ── The front: a large line, and the kinds ──

// The place name, in “Bangkok” or “Places near Wat Pho”, opens the location picker.
export function bigTitle(word, name, onPress) {
  const h = el("h2", "pl-hero", name && word ? `${word} ` : word);
  fitted(h);
  if (name) h.append(onPress ? button("pl-where", name, onPress, `${name}. Choose another place`) : name);
  return h;
}

// A small book at the end of the title's line opens and closes the notes under it. It stays away until there are some.
export function bookButton(notes) {
  const b = button("pl-book", "", () => { notes.hidden = !notes.hidden; b.setAttribute("aria-expanded", String(!notes.hidden)); });
  b.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 5.2C8.6 4 6.4 3.5 2 3.5v11.6c4.4 0 6.6.5 8 1.7 1.4-1.2 3.6-1.7 8-1.7V3.5c-4.4 0-6.6.5-8 1.7Zm0 0v11.6"/></svg>';
  b.hidden = notes.hidden = true;
  notes.id = "pl-guide-notes";
  b.setAttribute("aria-controls", notes.id);
  b.setAttribute("aria-expanded", "false");
  b.show = (where) => {
    b.title = [tr("Practical guide"), where].filter(Boolean).join(", ");
    b.setAttribute("aria-label", b.title);
    b.hidden = false;
  };
  return b;
}
// A small pin at the end of a list's title says that its starting point can be moved, and opens the choices under it.
export function pinButton(onPress) {
  const b = button("pl-book pl-pin", "", onPress, "Change the starting point");
  b.title = "Change the starting point";
  b.setAttribute("aria-expanded", "false");
  b.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17.5C6.6 13.6 4.9 10.7 4.9 8a5.1 5.1 0 0 1 10.2 0c0 2.7-1.7 5.6-5.1 9.5Z"/><circle cx="10" cy="8" r="1.8"/></svg>';
  return b;
}
export function titleLine(title, book) {
  const line = el("div", "pl-title-line");
  line.append(title, book);
  return line;
}

// A kind of place in large type. Pointing at it names the nearest one; on a phone that name stands under it.
export function bigKind(t, { how, onOpen, onPoint }) {
  const row = openable(el("div", "pl-kind"), () => t.place && onOpen(t.place));
  anticipateMap(row, () => t.place);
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
  anticipateMap(row, () => p);
  words.append(el("div", "pl-row-name", p.name));
  const badge = p.badge || p.worth?.badges?.[0] || null;
  const line = [badge, kind && p.kind, p.km != null && (Number.isFinite(p.times?.[how]) ? minutes(p.times[how])+" by route" : reach(p.km, how)), p.address || p.city].filter(Boolean).join(" · ");
  if (line) words.append(el("div", "pl-row-line", line));
  row.append(words);
  row.setShot = (s) => {
    if (!s || row.querySelector("img")) return;
    const img = el("img", "pl-thumb");
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => img.remove());
    img.title = [s.author,s.licence].filter(Boolean).join(", ");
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

function creditOf(s) {
  const text = [s.author, s.licence].filter(Boolean).join(", ") || "Photo";
  const page=web(s.page);
  return page ? link(text,page.href,"") : el("span","",text);
}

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
    credit.replaceChildren(creditOf(s));
    if (img.src === s.src && img.complete) box.classList.add("is-on");
    else { box.classList.remove("is-on"); img.src = s.src; }
  };
  return box;
}

// Plain marks on the picture, no box behind them: white on a dark edge, black on a light one.
function ink(img, prev, next) {
  let light = [null, null];
  try {
    const c = Object.assign(document.createElement("canvas"), { width: 24, height: 9 }), g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, 24, 9);
    light = [0, 22].map((x) => { const d = g.getImageData(x, 3, 2, 3).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return sum / (d.length / 4); });
  } catch { /* unreadable: the marks stay white */ }
  const { clientWidth: w, clientHeight: h, naturalWidth: a, naturalHeight: b } = img;
  const bare = getComputedStyle(img).objectFit === "contain" && a && (w - Math.min(w, (h * a) / b)) / 2 > 30; // the picture doesn't reach the marks
  [prev, next].forEach((mark, k) => mark.classList.toggle("is-dark", Boolean(bare || light[k] > 140)));
}

// All pictures of one place, one at a time. While they are the same the frame is kept, so a page
// that is written again neither blinks nor starts over.
let framed = null;
export function photos(shots, name) {
  const key = JSON.stringify([name, ...shots.map(s=>[s.src,s.page,s.author,s.licence])]);
  if (framed?.key === key) return framed.box;
  let k = 0;
  const box = el("figure", "pl-shot"), img = el("img"), credit = el("figcaption"), who = el("span"), count = el("span");
  const prev = button("pl-photo-nav pl-prev", "", () => turn(-1), "Previous photo"), next = button("pl-photo-nav pl-next", "", () => turn(1), "Next photo");
  const turn = (by) => { k = (k + by + shots.length) % shots.length; show(); };
  const show = () => {
    img.style.objectFit="contain";
    img.src = shots[k].src;
    if (img.complete && img.naturalWidth) box.classList.add("is-on");
    who.replaceChildren(creditOf(shots[k]));
    count.textContent = shots.length > 1 ? `${k + 1} of ${shots.length}` : "";
    box.classList.toggle("is-one", shots.length < 2);
    if (shots.length > 1) Object.assign(new Image(), { crossOrigin: "anonymous" }).src = shots[(k + 1) % shots.length].src; // the next one is ready when asked for
  };
  img.alt = name;
  img.crossOrigin = "anonymous"; // so that its brightness may be read; Wikimedia allows it
  img.addEventListener("load", () => { box.classList.add("is-on"); ink(img, prev, next); });
  img.addEventListener("error", () => {
    // Asked for once more without reading its brightness, and only then left out
    if (img.crossOrigin) { img.removeAttribute("crossorigin"); img.src = shots[k].src; return; }
    shots.splice(k, 1);
    img.crossOrigin = "anonymous";
    if (!shots.length) box.remove(); else { k %= shots.length; show(); }
  });
  img.addEventListener("click", (e) => { if (shots.length > 1) turn(e.offsetX < img.clientWidth / 3 ? -1 : 1); });
  credit.append(who, count);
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
  box.append(img, prev, next, credit);
  show();
  framed = { key, box };
  return box;
}

// ── Opening hours ──

// Keep the gallery and scroll position intact when the clock changes.
// Hide stale information while waiting, and stop once the page is gone.
export function watchOpening(node, answer, refresh) {
  const paint = ({openNow, openUntil}) => {
    const left = openUntil - Date.now();
    node.hidden = openNow == null || !(left > 0);
    node.classList.toggle("pl-open", openNow === true);
    node.textContent = node.hidden ? "" : openNow ? "Open now" : "Closed now";
    if (openNow != null) setTimeout(check, Math.max(0, left || 0) + 50);
  };
  async function check() {
    if (!node.isConnected) return;
    node.hidden = true;
    if (document.hidden) {
      document.addEventListener("visibilitychange", check, { once: true });
      return;
    }
    const next = await refresh?.().catch(() => null);
    if (node.isConnected && next?.openUntil > Date.now()) paint(next);
  }
  paint(answer);
}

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

// ── The story ──

// Its beginning, and the rest in the same place for who wants it. What was opened stays open while the page
// is written again.
let unfolded = null;
function story({ summary, story: whole = "" }, name) {
  const rest = whole.length > summary.length + 40 && whole.startsWith(summary.slice(0, 40));
  const box = el("div", "pl-story");
  const draw = () => {
    const open = rest && unfolded === name, parts = (open ? whole : summary.replace(/…$/, "")).split("\n").filter(Boolean).map((t) => el("p", "pl-summary", t));
    if (rest) {
      const more = button("pl-more", open ? "Less" : "More", () => { unfolded = open ? null : name; draw(); box.querySelector(".pl-more").focus({ preventScroll: true }); }, open ? `Less about ${name}` : `More about ${name}`);
      more.setAttribute("aria-expanded", String(open));
      parts.at(-1).append(open ? " " : " … ", more);
    }
    box.replaceChildren(...parts);
  };
  draw();
  return [box];
}

// The article stays in the place column. Reuse it across photo and weather
// redraws, with a language choice confined to this reading session.
// `opening` adds the article's first words, where the page doesn't already say them.
let reading;
export function readMore(url, { opening = false } = {}) {
  if (reading?.url === url && reading.node.isConnected) return reading.node;
  const node = el("details", "pl-reading");
  const body = el("div");
  node.append(el("summary", "pl-more", "Read more on Wikipedia"), body);
  reading = {url,node};
  let loading = false, ready = false;
  async function show(language) {
    if (loading) return;
    loading = true;
    body.replaceChildren(note("Loading article…"));
    const article = await articleSections(url,language,opening ? { opening } : {}).catch(() => null);
    loading = false;
    if (!article?.sections.length) {
      body.replaceChildren(link("Open Wikipedia ↗",article?.url || url));
      return;
    }
    ready = true;
    const select = el("select");
    select.setAttribute("aria-label","Article language");
    for (const [code,title] of [[language,new Intl.DisplayNames(["en"],{type:"language"}).of(language)], ...article.languages]) {
      const option = el("option","",title);
      option.value = code;
      select.append(option);
    }
    select.onchange = () => { ready = false; show(select.value); };
    const text = el("div");
    text.lang = language;
    text.dir = "auto";
    for (const {title,paragraphs,open} of article.sections) {
      const section = el("details");
      section.open = Boolean(open);
      section.append(el("summary","",title),...paragraphs.map(s=>el("p","pl-summary",s)));
      text.append(section);
    }
    body.replaceChildren(...(article.languages.length ? [select] : []),text,
      sourceNote(link("Wikipedia contributors", article.url), " · ", link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"),
      " · Edited for length and pronunciation"));
  }
  node.ontoggle = () => { if (node.open && !ready) show("en"); };
  return node;
}

// ── Titles ──

// No word of a title is ever split: when one is too long for its line the type gets smaller.
const TITLES = ".pl-page .pl-name, .pl-hero";
function fit(title) {
  title.style.fontSize = "";
  for (let k = 0; k < 3 && title.scrollWidth > title.clientWidth + 1; k++) title.style.fontSize = `${Math.max(10, Math.floor(parseFloat(getComputedStyle(title).fontSize) * (title.clientWidth / title.scrollWidth) * 0.985))}px`;
}
const widths = new WeakMap();
const fitting = typeof ResizeObserver === "function" && new ResizeObserver((seen) => {
  for (const { target, contentRect: { width } } of seen) if (width && widths.get(target) !== width) { widths.set(target, width); fit(target); }
});
export const fitted = (title) => { if (fitting) fitting.observe(title); return title; };
globalThis.document?.fonts?.ready.then(() => document.querySelectorAll(TITLES).forEach(fit));

// ── One place ──

const CREDITS = { Overture: ["Overture Maps", "https://overturemaps.org"], OpenStreetMap: ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright"], Wikipedia: ["Wikipedia", null], Wikimedia: ["Wikimedia Commons", null] };
export const OUTDOORS = /beach|park|garden|peak|mountain|volcano|lake|river|waterfall|spring|cave|forest|island|natur|view|trail|square|plaza|camp|reserve|landscape|pier|bridge/;

// `more` is what a lookup adds a moment later: photos, hours, summary. Null while it is on its way.
export function placePage(p, { up, from, eventDay, eventNow, events = [], onEvent, onNear, more, loading, at, of, onStep, onBack = true, onStreet, saved, onSave, weather, today, refreshHours }) {
  const view = el("article", "pl-page pl-tall");
  const full = { ...p, ...Object.fromEntries(Object.entries(more ?? {}).filter(([, v]) => v != null && v !== "")) };
  if (p.kind && p.kind !== "-") full.kind = p.kind; // a museum that is also a monument stays what it was opened as
  const bar = el("div", "pl-bar");
  bar.append(up ? openable(el("div", "pl-up", up.name), up.go) : el("span"));
  if (of > 1) {
    const steps = el("div", "pl-steps");
    const back = button("pl-step", "◀", () => onStep(-1), "Previous place");
    back.classList.toggle("is-away", !onBack); // its room is kept, so nothing moves when it comes
    back.disabled = !onBack;
    steps.append(back, el("span", "", `${at + 1} of ${of}`), button("pl-step", "▶", () => onStep(1), "Next place"));
    bar.append(steps);
  }
  view.append(bar);
  const copy = el("section", "pl-copy");
  view.append(copy);

  copy.append(fitted(el("h2", "pl-name", p.name)));
  if (full.local && full.local !== p.name) copy.append(el("div", "pl-local", full.local));

  // One line for each fact, hairlines between.
  const facts = el("div", "pl-facts");
  const fact = (...nodes) => { const kept = nodes.filter(Boolean); if (!kept.length) return; const d = el("div", "pl-fact"); d.append(...kept.map((n) => (typeof n === "string" ? el("span", "", n) : n))); facts.append(d); };
  fact(full.kind && el("strong", "", full.kind), p.km != null && from && `${distance(p.km)} from ${from}`, p.city && !from && p.city);
  if (p.km != null && from) fact(...allWays(p.km).split(" · "));
  fact(p.feature?.address || full.address);
  if (p.feature) {
    const {height,levels,provider} = p.feature;
    if (height || levels) fact(height && `${+height.toFixed(1)} m`, levels && `${levels} ${levels === 1 ? "floor" : "floors"}`, provider);
    if (p.feature.unnamed && !p.feature.address) fact(`${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`);
  }
  const site = web(full.website), phone = full.phone && link(full.phone, `tel:${full.phone.replace(/[^+\d]/g, "")}`);
  if (phone) phone.removeAttribute("target");
  fact(site && link(site.hostname.replace(/^www\./, ""), site.href), phone);
  const days = week(full.hours), now = full.hours && full.openNow != null && el("strong");
  if (now) watchOpening(now, full, refreshHours);
  if (days) fact(now, ...days.map(([d, h], k) => { const s = el(k === today && days.length > 6 ? "strong" : "span", "pl-day"); s.append(`${d} ${h}`.trim()); return s; }));
  else if (full.hours) fact(now, String(full.hours).replace(/\s*[;\n]\s*/g, " · "));
  if (full.wheelchair) fact(`Wheelchair: ${{ yes: "yes", limited: "partly", no: "no" }[full.wheelchair] ?? full.wheelchair}`);
  const accolades = full.accolades?.length ? full.accolades : p.accolades?.length ? p.accolades : null;
  if (accolades) {
    const accNodes = accolades.slice(0, 4).map((a) => {
      const txt = [a.label, a.rank].filter(Boolean).join(" ");
      const u = a.url && web(a.url);
      return u ? link(txt, u.href) : txt;
    });
    fact(...accNodes);
  }
  if (weather) fact(weather);
  copy.append(facts);

  const ways = el("div", "pl-ways"), spot = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
  ways.append(link(tr("Directions"), `https://www.openstreetmap.org/directions?to=${encodeURIComponent(spot)}`),
    link("Google Maps", `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: [p.name, full.address || p.city || spot].filter(Boolean).join(", ") })}`));
  if (onNear) ways.append(button("fi-link", tr("Nearby"), onNear));
  if (full.instagram) ways.append(instagramLink(full.instagram, p.name));
  if (onSave) ways.append(heart(p.name, saved, onSave));
  copy.append(ways, streetLink(p.type && !OUTDOORS.test(p.type) ? "Building" : "View", onStreet, p));
  if (full.photos?.length) copy.append(photos([...full.photos], p.name));
  if (events.length) {
    const programme = el("section", "pl-events");
    programme.append(el("h3", "", "At this place"));
    for (const e of events) {
      const context = venueContext(e, eventDay, eventNow);
      const row = button("pl-event", "", () => onEvent(e, context));
      row.append(el("strong", "", e.name), el("span", "", [dateLine(e), timeLine(e, context), e.building && e.building!==p.name && e.building, e.room,
        (e.status !== "confirmed" || e.state) && statusLabel(e)].filter(Boolean).join(" · ")));
      programme.append(row);
    }
    copy.append(programme);
  }
  if (full.summary) copy.append(...story(full, p.name));
  if (/^https:\/\/[a-z-]{2,12}\.wikipedia\.org\/wiki\//.test(full.wikipedia)) copy.append(readMore(full.wikipedia));
  if (loading) copy.append(note(more ? "Looking for photos…" : "Looking for photos and opening hours…"));

  copy.append(sourceNote(creditsOf(p, full)));
  return view;
}

export function creditsOf(p, full) {
  const credits = el("div", "pl-credits");
  const wiki = web(full.wikipedia);
  const seen = [[p.source, null], [full.osm && "OpenStreetMap", full.osm], [wiki && "Wikipedia", wiki?.href]].filter(([k]) => CREDITS[k]);
  [...new Map(seen).entries()].forEach(([k, href], i) => { if (i) credits.append(" · "); credits.append(link(CREDITS[k][0], web(href)?.href ?? CREDITS[k][1] ?? "https://en.wikipedia.org")); });
  if (p.credit) credits.append(p.credit.href ? link(p.credit.label, p.credit.href) : p.credit.label);
  return credits;
}

export { listHeader, note };
