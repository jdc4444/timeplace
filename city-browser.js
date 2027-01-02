import { canPreload } from "./city-preload.js?v=2028.55";

export function connectBrowser(host, at, open) {
  const title = at.venue || at.building || at.name || at.city || "this place";
  host.setAttribute("aria-label", "3D view of " + title);
  const expand = host.querySelector(".fi-street");
  expand.setAttribute("aria-label", "Expand 3D view of " + title);
  expand.title = "Expand";
  const play = host.querySelector(".sw-preview-play");
  const say = (title, { retry = false, waiting = false } = {}) => {
    play.title = title;
    play.setAttribute("aria-label", title);
    play.classList.toggle("is-retry", retry);
    play.disabled = waiting;
    play.hidden = false;
  };
  const inline = host.classList.contains("pd-inline-map");
  const start = full => {
    if (!host.isConnected) return;
    play.hidden = true;
    host.classList.add("requested");
    open(host, full).catch(() => host.retry());
    if (!full && inline && !host.classList.contains("ready")) {
      say("Loading 3D…", { waiting: true });
    }
  };
  host.retry = () => {
    host.classList.remove("requested", "ready");
    say("Retry 3D", { retry: true });
  };
  expand.onclick = () => start(true);
  play.onclick = () => {
    start(false);
    say("Loading 3D…", { waiting: true });
  };
  // In Places the map occupies the viewport even when its expand button
  // is below the fold. Only inline previews wait for the button itself.
  // Photos and weather may replace the article before the first frame.
  // The results scroller survives those redraws, just like the viewer.
  // In full screen the map is already there and only moves on to this page.
  if (document.querySelector(".viewport.map-full")) { host.stopObserving = () => {}; start(true); return; }
  // The same city, drawn again with its map already open: nothing to wait for.
  if (host.classList.contains("ready")) { host.stopObserving = () => {}; start(false); return; }
  if (inline) {
    // Ordinary wheel and trackpad scrolling continue down the place page.
    // The expanded map retains all its own gestures.
    host.addEventListener("wheel", event => {
      if (!event.ctrlKey) event.stopPropagation();
    }, { capture: true, passive: true });
  }
  const observed = inline ? host : host.closest(".in-places #festival-info") || host;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || document.hidden || !host.isConnected) return;
    observer.disconnect();
    if (host.classList.contains("requested")) return;
    if (canPreload(navigator)) start(false);
    else play.hidden = false;
  });
  observer.observe(observed);
  const resume = () => {
    if (document.hidden || host.classList.contains("requested")) return;
    observer.disconnect();
    observer.observe(observed);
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
      // The same place can redraw when weather or photos arrive. Where nothing more is shown of it, its map goes at once.
      const gone = () => { if (!this.isConnected) { this.stopObserving?.(); this.release?.(); } };
      const spot = (host) => JSON.parse(host.previewKey ?? "[]").slice(1, 3).join();
      setTimeout(() => {
        if ([...document.querySelectorAll("sw-city-browser")].some((host) => spot(host) === spot(this))) setTimeout(gone, 250);
        else gone();
      });
    }
  });
}
