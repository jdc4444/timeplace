// Both “near” views use the same offline city index and accessible controls.
import { city, findCities } from "./nicetime.js?v=2027.43";

export function locationButton(onLocate) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "city-locate";
  button.title = "Use my location";
  button.setAttribute("aria-label", button.title);
  button.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.8" fill="currentColor" stroke="none"/><path d="M12 1.5v3m0 15v3M1.5 12h3m15 0h3"/></svg>';
  button.addEventListener("click", onLocate);
  return button;
}

export function cityField(select, locate) {
  const box = document.createElement("form");
  box.className = "city-field";
  const input = document.createElement("input");
  input.type = "search";
  input.autocomplete = "off";
  input.enterKeyHint = "search";
  input.placeholder = "Search for a city";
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
    if (query && !hits.length) options.textContent = "No matching city";
  });
  box.addEventListener("submit", e => {
    e.preventDefault();
    if (hits.length) select(hits[0].i);
    else input.focus();
  });
  box.addEventListener("keydown", e => {
    if (!["ArrowDown","ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const buttons = [input, ...options.children];
    buttons[(buttons.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length].focus();
  });
  box.append(input, locationButton(locate), options);
  return box;
}
