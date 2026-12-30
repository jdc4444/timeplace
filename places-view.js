// What Nearest and Anywhere show beside the globe. Everything is set as text, never as HTML.
import { el, listHeader, note, openable, streetLink } from "./panel.js";
import { distance, heart } from "./nicetime-view.js";

const link = (text, href, className = "fi-link") => {
  const a = el("a", className, text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
};
const web = (href) => { try { const u = new URL(href); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };

// A kind of place, and the best one nearby.
export function kindRow(p, onOpen) {
  const row = openable(el("div", "fi-top-entry nt-row pl-row"), onOpen);
  row.append(el("div", "fi-name", p.kind), el("div", "fi-location", p.name), el("div", "fi-date", [distance(p.km), p.address].filter(Boolean).join(" · ")));
  return row;
}

// One place in a list of the same kind.
export function placeRow(p, onOpen, { kind = true } = {}) {
  const row = openable(el("div", "fi-top-entry nt-row pl-row"), onOpen);
  row.append(el("div", "fi-name", p.name));
  const line = [kind && p.kind, p.km != null && distance(p.km), p.address || p.city].filter(Boolean).join(" · ");
  if (line) row.append(el("div", "fi-date", line));
  return row;
}

// Kinds as small buttons, each a press away from a search.
export function kindButtons(types, onPick) {
  const row = el("div", "fi-kinds");
  for (const t of types) {
    const b = el("button", "cat-toggle", t.kind);
    b.type = "button";
    b.addEventListener("click", () => onPick(t));
    row.append(b);
  }
  return row;
}

// Every kind there is, by group. The groups open one at a time.
export function kindGroups(groups, onPick, opened) {
  const view = document.createDocumentFragment();
  groups.forEach((g, k) => {
    const box = el("details", "pl-group");
    box.open = k < opened;
    box.append(el("summary", "fi-item-name", g.group), kindButtons(g.types, onPick));
    view.append(box);
  });
  return view;
}

// How long it takes to get there: the straight line, lengthened as streets do.
const BY = [["walk", 4.8, 1.25], ["by bike", 15, 1.3], ["by car", 28, 1.4]];
const minutes = (m) => (m < 60 ? `${Math.max(1, Math.round(m))} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`);
export const travel = (km) => BY.filter(([how]) => how !== "walk" || km < 12).filter(([how]) => how !== "by bike" || km < 60)
  .map(([how, speed, bend]) => `${minutes((km * bend * 60) / speed)} ${how}`).join(" · ");

function photo(shots, name) {
  let k = 0;
  const box = el("figure", "pl-photo"), img = el("img"), credit = el("figcaption");
  const show = () => {
    const s = shots[k];
    img.src = s.src;
    img.alt = name;
    if (s.width && s.height) img.style.aspectRatio = `${s.width} / ${s.height}`;
    credit.replaceChildren(link([s.author, s.licence].filter(Boolean).join(", ") || "Photo", s.page, ""));
    if (shots.length > 1) credit.append(el("span", "pl-count", `${k + 1} of ${shots.length}`));
  };
  img.loading = "lazy";
  img.addEventListener("error", () => { shots.splice(k, 1); if (!shots.length) box.remove(); else { k %= shots.length; show(); } });
  if (shots.length > 1) {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.title = "Next photo";
    const next = () => { k = (k + 1) % shots.length; show(); };
    img.addEventListener("click", next);
    img.addEventListener("keydown", (e) => { if (e.key === "Enter") next(); });
  }
  show();
  box.append(img, credit);
  return box;
}

const CREDITS = { Overture: ["Overture Maps", "https://overturemaps.org"], OpenStreetMap: ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright"], Wikipedia: ["Wikipedia", null], Wikimedia: ["Wikimedia Commons", null] };

// One place. `more` is what a lookup adds a moment later: photo, hours, summary. Null while it is on its way.
export function placePage(p, { up, from, more, loading, at, of, onStep, onClose, onStreet, saved, onSave, weather }) {
  const view = document.createDocumentFragment();
  const full = { ...p, ...Object.fromEntries(Object.entries(more ?? {}).filter(([, v]) => v != null && v !== "")) };
  if (up) view.append(openable(el("div", "fi-link nt-up", up.name), up.go));

  if (of > 1) {
    const row = el("div", "fi-stepper pl-step");
    const arrow = (sign, by, label) => {
      const b = el("button", "fi-step", sign);
      b.type = "button";
      b.setAttribute("aria-label", label);
      b.addEventListener("click", () => onStep(by));
      return b;
    };
    row.append(arrow("‹", -1, "Previous place"), el("span", "fi-date", `${at + 1} of ${of}`), arrow("›", 1, "Next place"));
    view.append(row);
  }

  const title = el("div", "nt-top");
  const name = openable(el("h2", "fi-name", p.name), onClose);
  name.setAttribute("aria-label", `${p.name}. Back to the list`);
  title.append(name);
  if (onSave) title.append(heart(p.name, saved, onSave));
  view.append(title, el("div", "fi-location", [full.local, full.kind, p.city].filter(Boolean).join(" · ")));
  if (full.photos?.length) view.append(photo([...full.photos], p.name));

  if (p.km != null && from) view.append(el("div", "fi-date", `${distance(p.km)} from ${from} · about ${travel(p.km)}`));
  const facts = el("div", "pl-facts");
  const fact = (label, node) => { const d = el("div"); d.append(el("div", "nt-unit", label), node); facts.append(d); };
  if (full.address) fact("Address", el("div", "", full.address));
  if (full.hours) fact(full.openNow == null ? "Hours" : full.openNow ? "Open now" : "Closed now", el("div", "", String(full.hours).replace(/;\s*/g, "\n")));
  if (full.phone) { const a = el("a", "fi-link", full.phone); a.href = `tel:${full.phone.replace(/[^+\d]/g, "")}`; fact("Phone", a); }
  const site = web(full.website);
  if (site) fact("Website", link(site.hostname.replace(/^www\./, ""), site.href));
  if (full.wheelchair) fact("Wheelchair", el("div", "", { yes: "Yes", limited: "Partly", no: "No" }[full.wheelchair] ?? full.wheelchair));
  if (facts.firstChild) view.append(facts);
  if (weather) view.append(el("div", "fi-weather", weather));

  const ways = el("div", "nt-choices");
  ways.append(streetLink(p.type && !OUTDOORS.test(p.type) ? "Building" : "View", onStreet), link("Directions", `https://www.openstreetmap.org/directions?to=${p.lat.toFixed(5)}%2C${p.lng.toFixed(5)}`));
  view.append(ways);
  if (full.summary) view.append(el("p", "fi-desc", full.summary));
  if (loading) view.append(note(more ? "Looking for photos…" : "Looking for photos and opening hours…"));

  const credits = el("div", "fi-status pl-credits");
  const wiki = web(full.wikipedia);
  const seen = [[p.source, null], [full.osm && "OpenStreetMap", full.osm], [wiki && "Wikipedia", wiki?.href]].filter(([k]) => CREDITS[k]);
  [...new Map(seen).entries()].forEach(([k, href], i) => { if (i) credits.append(" · "); credits.append(link(CREDITS[k][0], web(href)?.href ?? CREDITS[k][1] ?? "https://en.wikipedia.org")); });
  if (p.credit) credits.append(p.credit.href ? link(p.credit.label, p.credit.href) : p.credit.label);
  view.append(credits);
  return view;
}

const OUTDOORS = /beach|park|garden|peak|mountain|volcano|lake|river|waterfall|spring|cave|forest|island|natur|view|trail|square|plaza|camp|reserve|landscape|pier|bridge/;

export { listHeader, note };
