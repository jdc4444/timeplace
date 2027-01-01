// Google's own elements. Their content stays inside the widget, separate from the open map, saved places and
// photo collection: Google allows its lists beside another map, but nothing in them may be copied or kept, only a place's id.
import { mayAskGoogle } from "./lookups.js?v=2027.25";

let library;
const places = () => (library ??= loadKit().catch((e) => { library = null; throw e; }));
async function loadKit() {
  if (!globalThis.google?.maps?.importLibrary) {
    const response = await fetch(new URL("./places-browser.json", import.meta.url), { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw Error("No browser configuration");
    const { browserKey } = await response.json();
    if (!browserKey) throw Error("Missing browser key");
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const timer = setTimeout(() => reject(Error("Maps timeout")), 12000);
      window.smallWorldMapsReady = () => {
        clearTimeout(timer);
        delete window.smallWorldMapsReady;
        resolve();
      };
      script.async = true;
      script.onerror = () => { clearTimeout(timer); script.remove(); reject(Error("Maps unavailable")); };
      script.src = "https://maps.googleapis.com/maps/api/js?" + new URLSearchParams({
        key: browserKey, v: "weekly", loading: "async", callback: "smallWorldMapsReady",
      });
      document.head.append(script);
    });
  }
  return google.maps.importLibrary("places");
}

export function googleUrl(p) {
  return "https://www.google.com/maps/search/?" + new URLSearchParams({
    api: "1", query: [p.name, p.address || p.city || [p.lat, p.lng].join(",")].filter(Boolean).join(", "),
  });
}

export function kitWidget(p, { onLoad, onFail, onSelect }, place = null) {
  const root = document.createElement(place ? "gmp-place-details" : "gmp-place-search");
  const request = document.createElement(place ? "gmp-place-details-place-request" : "gmp-place-text-search-request");
  root.addEventListener("gmp-error", onFail);
  root.addEventListener("gmp-load", () => onLoad(!place && root.places?.length === 0));
  if (place) request.place = place;
  else {
    root.setAttribute("selectable", "");
    request.setAttribute("max-result-count", "3");
    request.locationBias = { lat: p.lat, lng: p.lng };
    request.textQuery = [p.name, p.city].filter(Boolean).join(", ");
    root.addEventListener("gmp-select", (e) => { if (e.place) onSelect(e.place); });
  }
  root.append(request, document.createElement("gmp-place-all-content"));
  return root;
}

// ── Google's list, first on a page of Places ──

// The same spot and kind again is the same list, put back: that asks Google nothing. Twelve are kept while the page is open.
const shown = new Map();
const KEPT = 12, AROUND = [1200, 3000, 8000]; // what is well known close by comes first, as in the standalone Nearest
const FARTHEST = 50000; // one kind is sorted by distance, so one wide question finds the same nearest places
let noMore = ""; // why Google isn't asked any more today

/** An empty box that opens when Google's list is there, and stays shut when there is none. */
export function googleList({ lat, lng }, { type = null, text = null } = {}) {
  const key = [Number(lat).toFixed(3), Number(lng).toFixed(3), type ?? "", text ?? ""].join("|");
  let box = shown.get(key);
  if (box) shown.delete(key);
  else { box = document.createElement("section"); box.className = "pl-first"; box.setAttribute("aria-label", "From Google Maps"); fill(box, key, { lat: Number(lat), lng: Number(lng) }, type, text); }
  shown.set(key, box);
  if (shown.size > KEPT) shown.delete(shown.keys().next().value);
  return box;
}

async function fill(box, key, center, type, text) {
  const gone = () => shown.get(key) === box && shown.delete(key);
  try {
    // A page that is left at once asks nothing.
    await new Promise((done) => setTimeout(done, 400));
    if (!box.isConnected) { gone(); return; }
    await places();
    for (const radius of text ? [0] : type ? [FARTHEST] : AROUND) {
      if (!box.isConnected) { gone(); return; }
      noMore ||= await mayAskGoogle();
      if (noMore) { if (noMore === "uncounted") noMore = ""; gone(); return; }
      const list = document.createElement("gmp-place-search"), ask = document.createElement(text ? "gmp-place-text-search-request" : "gmp-place-nearby-search-request");
      list.setAttribute("orientation", "HORIZONTAL");
      list.setAttribute("selectable", "");
      if (text) { ask.textQuery = text; ask.locationBias = { center, radius: 8000 }; }
      else { ask.locationRestriction = { center, radius }; ask.rankPreference = type ? "DISTANCE" : "POPULARITY"; if (type) ask.includedTypes = [type]; }
      ask.maxResultCount = 20;
      list.append(ask, document.createElement("gmp-place-standard-content"));
      list.addEventListener("gmp-select", (e) => { if (e.place) showGoogle(null, e.place); });
      const came = new Promise((ok, no) => { list.addEventListener("gmp-load", ok); list.addEventListener("gmp-error", () => no(Error("Google didn't answer"))); setTimeout(() => no(Error("Google took too long")), 15000); });
      box.replaceChildren(list);
      await came;
      // A few around the corner are enough; with fewer it looks further out.
      if (list.places.length >= (type || text ? 1 : 5)) { box.classList.add("is-here"); return; }
    }
    if (box.firstChild?.places?.length) box.classList.add("is-here"); else box.replaceChildren();
  } catch (error) { console.warn("Google's list:", error.message); box.replaceChildren(); gone(); }
}

// Which of Google's places a place is, once it has been picked. Google lets its ids be kept.
const IDS = "small-world.google";
const ids = () => { try { return JSON.parse(localStorage.getItem(IDS)) ?? {}; } catch { return {}; } };
const nameOf = (p) => `${p.name}@${Number(p.lat).toFixed(4)},${Number(p.lng).toFixed(4)}`;
function keepId(p, id) {
  if (!id) return;
  const all = Object.entries({ ...ids(), [nameOf(p)]: id }).slice(-500);
  try { localStorage.setItem(IDS, JSON.stringify(Object.fromEntries(all))); } catch { /* private browsing */ }
}

// The dialog lives outside the place card, which updates as weather and
// Commons arrive. Rebuilding the card must never repeat a Google request.
export function showGoogle(p, place = p && (p.googlePlaceId ?? ids()[nameOf(p)])) {
  if (document.querySelector(".pl-google")) return;
  const node = (tag, label) => Object.assign(document.createElement(tag), { textContent: label || "" });
  const dialog = node("dialog"), head = node("header"), status = node("p"), body = node("div");
  dialog.className = "pl-google";
  dialog.setAttribute("aria-label", p ? "Google Maps · " + p.name : "Google Maps");
  status.setAttribute("role", "status");
  const close = node("button", "Close"), back = node("button", "‹ Results");
  close.onclick = () => dialog.close();
  back.hidden = true;
  const link = node("a", "Open in Google Maps ↗");
  if (p) Object.assign(link, { href: googleUrl(p), target: "_blank", rel: "noopener noreferrer" });
  link.hidden = !p; // Google's own card has its link
  head.append(back, node("strong", p?.name ?? "Google Maps"), close);
  dialog.append(head, status, body, link);
  document.body.append(dialog);
  let timer, current;
  const message = (s) => { status.textContent = s; status.hidden = !s; };
  const fail = () => { clearTimeout(timer); message("Google Maps is unavailable right now. You can still open the map directly."); };
  const wait = () => { clearTimeout(timer); message("Loading Google Maps…"); timer = setTimeout(fail, 18000); };
  const controller = new AbortController();
  dialog.onclose = () => { controller.abort(); clearTimeout(timer); dialog.remove(); };
  dialog.addEventListener("keydown", event => event.stopPropagation());
  window.addEventListener("popstate", () => dialog.close(), { signal: controller.signal });
  dialog.showModal();
  wait();
  places().then(async () => {
    const counted = async () => {
      const why = await mayAskGoogle();
      if (!why) return dialog.open;
      clearTimeout(timer);
      message(`${why === "uncounted" ? "Google Maps is unavailable right now." : "That was today’s share of Google’s free cards."} You can still open ${p ? "the map directly" : "Google Maps itself"}.`);
      return false;
    };
    if (!dialog.open || !(await counted())) return;
    const mount = (place) => {
      const widget = kitWidget(p, {
        onLoad(empty) {
          if (current !== widget) return;
          clearTimeout(timer);
          message(empty ? "No matching place found." : place ? "" : "Select the place to see photos and reviews.");
        },
        onFail() {
          if (current !== widget) return;
          if (typeof place !== "string") { fail(); return; }
          widget.remove(); // the id kept for it no longer leads anywhere
          mount(null);
        },
        async onSelect(selected) {
          if (current !== widget || !(await counted())) return;
          keepId(p, selected.id);
          body.hidden = true;
          dialog.scrollTop = 0;
          back.hidden = false;
          wait();
          const detail = mount(selected);
          back.focus();
          back.onclick = () => {
            detail.remove();
            clearTimeout(timer);
            current = widget;
            close.focus();
            body.hidden = false;
            back.hidden = true;
            message("Select the place to see photos and reviews.");
          };
        },
      }, place);
      current = widget;
      if (place) link.before(widget);
      else body.append(widget);
      return widget;
    };
    mount(place || null);
  }).catch(fail);
}
