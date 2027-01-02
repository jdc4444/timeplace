// Where everything on the page comes from. One page of words that opens over any mode and changes nothing else.
import { el } from "./panel.js?v=2028.91";

const LIST = [
  ["Temperatures", [
    ["ECMWF", "https://www.ecmwf.int", " forecasts and seasonal outlook, and ERA5 from the "],
    ["Copernicus Climate Change Service", "https://climate.copernicus.eu", ", through "],
    ["Open-Meteo", "https://open-meteo.com", " (CC BY 4.0), averaged and blended here"],
  ]],
  ["Sun and rain", [["NASA POWER", "https://power.larc.nasa.gov", " and ERA5, 2006–2025. Hours of sun matched to station averages from "], ["Deutscher Wetterdienst", "https://opendata.dwd.de/climate_environment/CDC/", " (CC BY 4.0)"]]],
  ["Clouds on the globe", [["EUMETSAT", "https://view.eumetsat.int", ", contains modified EUMETSAT data 2027, a new picture every three hours. Combed along the wind of "], ["NOAA GFS", "https://www.nco.ncep.noaa.gov/pmb/products/gfs/", ", by way of "], ["PacIOOS", "https://www.pacioos.hawaii.edu", ""]]],
  ["Air in 3D cities", [["Open-Meteo", "https://open-meteo.com", " and "], ["Copernicus Atmosphere Monitoring Service", "https://atmosphere.copernicus.eu", " (CC BY 4.0)"]]],
  ["Exchange rates", [["European Central Bank", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/", ", daily, by way of "], ["Frankfurter", "https://frankfurter.dev", ""]]],
  ["Events", [["", "", "Each event links to the pages its dates and details come from"]]],
  ["Visits", [["", "", "Counted as daily totals, without cookies and without anything you type. Nobody else is told"]]],
  ["Places in Plan", [["Wikidata", "https://www.wikidata.org", " and "], ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright", " ("], ["ODbL", "https://opendatacommons.org/licenses/odbl/", "). Every city scored by how many places of a kind it has and how well known they are"]]],
  ["Places", [
    ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright", " and "],
    ["Overture Maps Foundation", "https://docs.overturemaps.org/attribution"],
  ]],
  ["Summaries and photos", [
    ["Wikipedia", "https://en.wikipedia.org", " ("], ["CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", ") and "],
    ["Wikimedia Commons", "https://commons.wikimedia.org", ", each photo with its own credit"],
  ]],
  ["Ratings and reviews of places", [["Google Maps", "https://www.google.com/maps", ", asked for as a place is opened and not kept ("], ["terms", "https://maps.google.com/help/terms_maps/", ", "], ["privacy", "https://policies.google.com/privacy", ")"]]],
  ["Good to know about a city", [["Wikivoyage", "https://en.wikivoyage.org", " ("], ["CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", "), "], ["GeoNames", "https://www.geonames.org", " and "], ["IEC World Plugs", "https://www.iec.ch/world-plugs", ", shortened. A day's cost from "], ["World Bank ICP", "https://www.worldbank.org/en/programs/icp", " and "], ["U.S. State Department per diem", "https://aoprals.state.gov/web920/per_diem.asp", ""]]],
  ["Visas", [["Wikipedia", "https://en.wikipedia.org/wiki/Category:Visa_requirements_by_nationality", " ("], ["CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", ") and official immigration sites, checked January 1, 2027. Confirm with the embassy or airline before travel"]]],
  ["Travel advice", [["U.S. Department of State", "https://travel.state.gov", ", checked January 1, 2027. What it advises not to visit isn't suggested"]]],
  ["Cities and regions", [["GeoNames", "https://www.geonames.org", " (CC BY 4.0)"]]],
  ["Borders, rivers and lakes", [["Natural Earth", "https://www.naturalearthdata.com", ""]]],
  ["Relief", [["ETOPO1, NOAA", "https://www.ncei.noaa.gov/products/etopo-global-relief-model", ""]]],
  ["3D city", [["OpenCities", "https://opencities.dev", " and "], ["Esri", "https://www.esri.com", ", with their own credits on the map"]]],
  ["Type", [["Raleway", "https://fonts.google.com/specimen/Raleway", ", SIL Open Font License"]]],
];

// A page that its button opens over any mode. Only one is open at a time.
const sheets = [];
export function setupSheet(button, panel, { onShow, onHide } = {}) {
  const root = panel.closest(".viewport");
  const show = (on, { focus = true } = {}) => {
    if (on === !panel.hidden) return;
    if (on) for (const other of sheets) if (other !== show) other(false, { focus: false });
    panel.hidden = !on;
    root.classList.toggle("sources-open", on);
    button.setAttribute("aria-expanded", String(on));
    if (focus) (on ? panel.querySelector("button") : button)?.focus({ preventScroll: true });
    (on ? onShow : onHide)?.();
  };
  sheets.push(show);
  button.addEventListener("click", () => show(panel.hidden));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || panel.hidden) return;
    e.preventDefault(); e.stopImmediatePropagation(); show(false);
  }, true);
  root.querySelector("#modes")?.addEventListener("click", () => show(false));
  return show;
}

export function setupSources(panel) {
  for (const [what, parts] of LIST) {
    const line = el("div", "fi-date");
    for (const [name, url, after] of parts) {
      if (name) { const a = el("a", "fi-link", name); Object.assign(a, { href: url, target: "_blank", rel: "noopener" }); line.append(a); }
      if (after) line.append(after);
    }
    panel.append(el("div", "src-what", what), line);
  }
}
