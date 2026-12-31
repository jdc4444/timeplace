// Only load the Google-provided elements on request. Their content stays inside
// the widget, separate from the open map, saved places and photo collection.
let library;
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

// The dialog lives outside the place card, which updates as weather and
// Commons arrive. Rebuilding the card must never repeat a Google request.
export function showGoogle(p) {
  if (document.querySelector(".pl-google")) return;
  const node = (tag, label) => Object.assign(document.createElement(tag), { textContent: label || "" });
  const dialog = node("dialog"), head = node("header"), status = node("p"), body = node("div");
  dialog.className = "pl-google";
  dialog.setAttribute("aria-label", "Google Maps · " + p.name);
  status.setAttribute("role", "status");
  const close = node("button", "Close"), back = node("button", "‹ Results");
  close.onclick = () => dialog.close();
  back.hidden = true;
  const link = node("a", "Open in Google Maps ↗");
  Object.assign(link, { href: googleUrl(p), target: "_blank", rel: "noopener noreferrer" });
  head.append(back, node("strong", p.name), close);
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
  library ??= loadKit().catch((e) => { library = null; throw e; });
  library.then(() => {
    if (!dialog.open) return;
    const mount = (place) => {
      const widget = kitWidget(p, {
        onLoad(empty) {
          if (current !== widget) return;
          clearTimeout(timer);
          message(empty ? "No matching place found." : place ? "" : "Select the place to see photos and reviews.");
        },
        onFail() { if (current === widget) fail(); },
        onSelect(selected) {
          if (current !== widget) return;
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
    mount();
  }).catch(fail);
}
