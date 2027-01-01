// Metric or standard, for every figure on the site: temperatures, distances, heights, wind and rain.
// Until someone chooses in Me, it is what their browser's region uses. The choice stays in this browser.
const KEEP = "small-world.units";
export const SYSTEMS = [["metric", "Metric"], ["standard", "Standard"]];

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } }; // private browsing
function first() {
  const kept = read(KEEP);
  if (SYSTEMS.some(([name]) => name === kept)) return kept;
  // What was chosen when this was a setting of Weather alone.
  try { const old = JSON.parse(read("small-world.nicetime"))?.unit; if (old === "c") return "metric"; if (old === "f") return "standard"; } catch { /* nothing readable */ }
  try { const old = JSON.parse(read("sunseeker.pref.temp_unit.v1"))?.prefTempUnit; if (old === "C") return "metric"; if (old === "F") return "standard"; } catch { /* ignore an unreadable legacy choice */ }
  return /-(US|PR|GU|VI|AS|MP|LR)\b/i.test(globalThis.navigator?.language ?? "") ? "standard" : "metric";
}
let system = first();
export const units = () => system;
export function setUnits(name) {
  system = name;
  try { localStorage.setItem(KEEP, name); } catch { /* private browsing */ }
}
const standard = () => system === "standard";

const tidy = (n) => (n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString("en-US"));
const celsius = (f) => ((f - 32) * 5) / 9, fahrenheit = (c) => (c * 9) / 5 + 32;
export const degrees = (f) => (standard() ? `${Math.round(f)} °F` : `${Math.round(celsius(f))} °C`);          // from °F
export const degreesC = (c) => (standard() ? `${Math.round(fahrenheit(c))} °F` : `${Math.round(c)} °C`);      // from °C
export const figure = (f) => `${Math.round(standard() ? f : celsius(f))}°`;                                  // from °F, for a table
export const shown = (c) => (standard() ? fahrenheit(c) : c);                                                // from °C, for a chart
export const distance = (km) => `${tidy(Math.max(0.1, standard() ? km * 0.621371 : km))}\u00a0${standard() ? "mi" : "km"}`;
export const height = (m) => (standard() ? `${Math.round(m * 3.28084).toLocaleString("en-US")}\u00a0ft` : `${Math.round(m).toLocaleString("en-US")}\u00a0m`);
export const speed = (kmh) => (standard() ? `${Math.round(kmh * 0.621371)} mph` : `${Math.round(kmh)} km/h`);
export const wetness = (mm) => (standard() ? `${(mm / 25.4).toFixed(2)} in` : `${mm < 10 ? mm.toFixed(1) : Math.round(mm)} mm`);
// For a question typed into the search bar, which reads both.
export const within = (km) => (standard() ? `${Math.round(km * 0.621371)} miles` : `${Math.round(km)} km`);
