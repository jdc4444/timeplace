// Where everything on the page comes from. One page of words that opens over any mode and changes nothing else.
import { el } from "./panel.js?v=2027.25";

const LIST = [
  ["Temperatures", [
    ["ECMWF", "https://www.ecmwf.int", " forecasts and seasonal outlook, and ERA5 from the "],
    ["Copernicus Climate Change Service", "https://climate.copernicus.eu", ", through "],
    ["Open-Meteo", "https://open-meteo.com", " (CC BY 4.0), averaged and blended here"],
  ]],
  ["Sun and rain", [["NASA POWER", "https://power.larc.nasa.gov", " and ERA5, 2006–2025. Hours of sun matched to station averages from "], ["Deutscher Wetterdienst", "https://opendata.dwd.de/climate_environment/CDC/", " (CC BY 4.0)"]]],
  ["Events", [["", "", "Each event links to the page its dates come from"]]],
  ["Places", [
    ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright", ", "],
    ["Overture Maps Foundation", "https://docs.overturemaps.org/attribution", ""],
  ]],
  ["Summaries and photos", [
    ["Wikipedia", "https://en.wikipedia.org", " ("], ["CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", ") and "],
    ["Wikimedia Commons", "https://commons.wikimedia.org", ", each photo with its own credit"],
  ]],
  ["Cities and regions", [["GeoNames", "https://www.geonames.org", " (CC BY 4.0)"]]],
  ["Borders, rivers and lakes", [["Natural Earth", "https://www.naturalearthdata.com", ""]]],
  ["Relief", [["ETOPO1, NOAA", "https://www.ncei.noaa.gov/products/etopo-global-relief-model", ""]]],
  ["Opening maps", [["OpenFreeMap", "https://openfreemap.org/", ", "], ["© OpenMapTiles", "https://openmaptiles.org/", ", "], ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright", " and "], ["Mapzen Terrain Tiles on AWS", "./data/city-posters/credits.txt", ""]]],
  ["3D city", [["OpenCities", "https://opencities.dev", " and "], ["Esri", "https://www.esri.com", ", with their own credits on the map"]]],
  ["Type", [["Raleway", "https://fonts.google.com/specimen/Raleway", ", SIL Open Font License"]]],
];

export function setupSources(button, panel) {
  const root = panel.closest(".viewport");
  const show = (on) => {
    panel.hidden = !on;
    root.classList.toggle("sources-open", on);
    button.setAttribute("aria-expanded", String(on));
    (on ? panel.querySelector("button") : button).focus({ preventScroll: true });
  };
  const back = el("button", "fi-link src-back", "Close");
  back.type = "button";
  back.addEventListener("click", () => show(false));
  panel.prepend(back, el("div", "fi-name", "Sources"));
  for (const [what, parts] of LIST) {
    const line = el("div", "fi-date");
    for (const [name, url, after] of parts) {
      if (name) { const a = el("a", "fi-link", name); Object.assign(a, { href: url, target: "_blank", rel: "noopener" }); line.append(a); }
      if (after) line.append(after);
    }
    panel.append(el("div", "src-what", what), line);
  }
  button.addEventListener("click", () => show(panel.hidden));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || panel.hidden) return;
    e.preventDefault(); e.stopImmediatePropagation(); show(false);
  }, true);
  root.querySelector("#modes")?.addEventListener("click", () => { if (!panel.hidden) show(false); });
}
