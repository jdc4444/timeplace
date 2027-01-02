// Light, until someone picks dark or "Same as this device" on the Me page.
const KEY = "small-world.look", device = matchMedia("(prefers-color-scheme: dark)"), heard = new Set();
const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const LOOKS = [["light", "Light"], ["dark", "Dark"], ["auto", "Same as this device"]];
export const chosen = () => kept() || "light";
export const isDark = () => (chosen() === "auto" ? device.matches : chosen() === "dark");
export function onLook(tell) { heard.add(tell); tell(isDark()); }
function apply() {
  const dark = isDark(), root = document.documentElement;
  root.style.colorScheme = dark ? "dark" : "light";
  root.dataset.look = dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", dark ? "#000000" : "#f2f4f7");
  for (const tell of heard) tell(dark);
}
export function setLook(name) {
  try { localStorage.setItem(KEY, name); } catch {}
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(apply); else apply();
}
device.addEventListener("change", apply);
apply();
