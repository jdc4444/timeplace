// Both “near” views use the same offline city index and accessible controls.
import { cityOfConnection } from "./lookups.js?v=2027.25";
import { city, cityFor, findCities } from "./nicetime.js?v=2027.48";

export function locationButton(onLocate) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "city-locate";
  button.title = "Use my location";
  button.setAttribute("aria-label", button.title);
  button.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="6"/><circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none"/><path d="M10 1.5V4m0 12v2.5M1.5 10H4m12 0h2.5"/></svg>';
  button.addEventListener("click", onLocate);
  return button;
}

// A browser may refuse, not know, or take too long; each asks something else of the visitor.
export const whyNoLocation = (error) => !error || error.code === 1 ? "This browser isn't sharing your location."
  : error.code === 3 ? "Finding your location took too long." : "The browser got no location from this device. Check that its Wi-Fi and Location Services are on.";

// Where someone is: what the browser knew in the last minutes comes at once, a precise answer replaces it when it is there.
// A Mac often answers "unavailable" at first, meaning "not yet": that alone is no reason to give up, so it is asked again
// for a while. Nothing is counted while the browser waits for its owner's yes.
export function whereIAm(here, no, patience = 12000) {
  const where = navigator.geolocation;
  if (!where) { setTimeout(no); return; }
  let best = null, why, watch, last, again, over = false;
  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(last); clearTimeout(again); where.clearWatch(watch);
    if (!best) no(why);
  };
  const found = ({ coords: c }) => {
    if (over) return;
    last ??= setTimeout(end, patience);
    const spot = { lat: c.latitude, lng: c.longitude, within: c.accuracy };
    // another answer counts only when it is better and somewhere else
    if (!best || (spot.within < best.within && Math.hypot(spot.lat - best.lat, (spot.lng - best.lng) * Math.cos(spot.lat * Math.PI / 180)) * 111195 > 60)) {
      best = spot;
      here(spot);
    }
    if (c.accuracy <= 100) end();
  };
  const lost = (error) => {
    if (over) return;
    why = error;
    if (error.code !== 2) { end(); return; }
    last ??= setTimeout(end, patience);
    clearTimeout(again);
    if (!best) again = setTimeout(quick, 1500);
  };
  // Only the watch may say that it took too long.
  const quick = () => where.getCurrentPosition(found, (error) => { if (error.code !== 3) lost(error); }, { maximumAge: 300000, timeout: 10000 });
  quick();
  watch = where.watchPosition(found, lost, { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 });
}

export function cityField(select, locate, findPlace) {
  const box = document.createElement("form");
  box.className = "city-field";
  const input = document.createElement("input");
  input.type = "search";
  input.autocomplete = "off";
  input.enterKeyHint = "search";
  input.placeholder = findPlace ? "Search for a city or landmark" : "Search for a city";
  input.setAttribute("aria-label", input.placeholder);
  const options = document.createElement("div");
  options.className = "city-options";
  options.setAttribute("aria-live", "polite");
  let hits = [];
  input.addEventListener("input", () => {
    const query = input.value.trim();
    hits = query ? findCities(query).slice(0, 5) : [];
    options.replaceChildren(...hits.map(({i}) => {
      const p = city(i);
      const row = document.createElement("button");
      row.type = "button";
      row.textContent = [p.city, p.state, p.country].filter(Boolean).join(", ");
      row.onclick = () => select(i);
      return row;
    }));
    if (findPlace && query && !hits[0]?.exact) {
      const row = document.createElement("button");
      row.type = "button";
      row.textContent = `Search for “${query}”`;
      row.onclick = () => findPlace(query);
      options.append(row);
    } else if (query && !hits.length) options.textContent = "No matching city";
  });
  box.addEventListener("submit", e => {
    e.preventDefault();
    if (findPlace && input.value.trim() && !hits[0]?.exact) findPlace(input.value.trim());
    else if (hits.length) select(hits[0].i);
    else input.focus();
  });
  box.addEventListener("keydown", e => {
    if (!["ArrowDown","ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const buttons = [input, ...options.children];
    buttons[(buttons.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length].focus();
  });
  // Only after someone asked for their location and the browser gave none.
  box.guess = async () => {
    const there = await cityOfConnection();
    if (!there || !box.isConnected || input.value.trim()) return;
    const i = cityFor(there), p = city(i), row = document.createElement("button"), how = document.createElement("span");
    row.type = "button";
    how.className = "city-guess";
    how.textContent = "a guess from your internet connection";
    row.append([p.city, p.state, p.country].filter(Boolean).join(", "), how);
    row.onclick = () => select(i);
    options.replaceChildren(row);
  };
  box.append(input, locationButton(() => locate(box.guess)), options);
  return box;
}
