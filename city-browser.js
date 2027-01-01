import { canPreload } from "./city-preload.js?v=2027.25";

let catalog;
const directory = "./data/city-posters/";
const clean = text => String(text || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

// A city overview is useful for a city, never a substitute for a specific
// building. Limit unnamed matches to the actual footprint of the poster.
export function posterFor(at, entries) {
  const names = [at.venue, at.building, at.name, at.city].filter(Boolean).map(clean);
  let best, score = Infinity;
  for (const [lat,lng,file,name] of entries) {
    const landmark = file.startsWith("landmark-");
    if (!landmark && at.coordPrecision !== "city") continue;
    const meters = 111320 * Math.hypot(lat-at.lat,(lng-at.lng)*Math.cos(lat*Math.PI/180));
    const named = names.includes(clean(name));
    if (meters > (named ? (landmark ? 450 : 5500) : landmark ? 65 : 320)) continue;
    const cost = meters + (named ? 0 : 10000) + (at.coordPrecision === "city" && landmark ? 20000 : 0);
    if (cost < score) { best = file; score = cost; }
  }
  return best;
}

function readCatalog() {
  catalog ??= fetch(directory + "index.json").then(r => r.json()).then(c => c.places)
    .catch(() => { catalog = null; return []; });
  return catalog;
}

// Keep one decoded map ready. A place address or a deliberate hover can
// start this before the panel exists, without loading the rest of the atlas.
let prepared;
export async function preparePoster(at) {
  if (!at || document.hidden || !canPreload(navigator)) return;
  const file = posterFor(at, await readCatalog());
  if (!file || file === prepared?.file) return;
  const image = new Image();
  prepared = {file, image};
  image.src = directory + file;
  try { await image.decode(); }
  catch { if (prepared?.image === image) prepared = null; }
}

export function connectBrowser(host, at, open) {
  const title = at.venue || at.building || at.name || at.city || "this place";
  host.setAttribute("aria-label", "3D view of " + title);
  const expand = host.querySelector(".fi-street");
  expand.setAttribute("aria-label", "Expand 3D view of " + title);
  expand.title = "Expand";
  const play = host.querySelector(".sw-preview-play");
  const start = full => {
    if (!host.isConnected) return;
    play.hidden = true;
    host.classList.add("requested");
    open(host, full).catch(() => host.retry());
  };
  host.retry = () => {
    host.classList.remove("requested", "ready");
    play.textContent = "Retry 3D";
    play.hidden = false;
  };
  expand.onclick = () => start(true);
  play.onclick = () => start(false);
  let image = host.querySelector("img");
  readCatalog().then(entries => {
    if (!host.isConnected || host.classList.contains("ready")) return;
    const file = posterFor(at, entries);
    if (!file) return;
    if (prepared?.file === file && prepared.image.naturalWidth) {
      const ready = prepared.image;
      prepared = null;
      ready.className = image.className;
      ready.alt = "";
      image.replaceWith(ready);
      image = ready;
    }
    image.onload = () => {
      host.classList.add("pictured");
      const enlarged = document.querySelector(".sw-expanded-poster img");
      if (host.isConnected && enlarged) enlarged.src = image.src;
    };
    if (!image.src) image.src = directory + file;
    if (image.complete && image.naturalWidth) image.onload();
  });
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || document.hidden || !host.isConnected) return;
    observer.disconnect();
    if (host.classList.contains("requested")) return;
    if (canPreload(navigator)) start(false);
    else play.hidden = false;
  });
  observer.observe(host);
  const resume = () => {
    if (document.hidden || host.classList.contains("requested")) return;
    observer.disconnect();
    observer.observe(host);
  };
  document.addEventListener("visibilitychange", resume);
  host.stopObserving = () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", resume);
  };
}

if (globalThis.customElements && !customElements.get("sw-city-browser")) {
  customElements.define("sw-city-browser", class extends HTMLElement {
    disconnectedCallback() {
      // The same place can redraw when weather or photos arrive.
      setTimeout(() => {
        if (!this.isConnected) { this.stopObserving?.(); this.release?.(); }
      }, 250);
    }
  });
}
