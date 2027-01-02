// Light or dark. It follows the device until someone picks one on the Me page.
const KEY = "small-world.look", device = matchMedia("(prefers-color-scheme: dark)"), heard = new Set();
const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const LOOKS = [["light", "Light"], ["dark", "Dark"], ["auto", "Same as this device"]];
export const chosen = () => kept() || "auto";
export const isDark = () => (kept() ? kept() === "dark" : device.matches);
export function onLook(tell) { heard.add(tell); tell(isDark()); }
function apply() {
  const dark = isDark(), root = document.documentElement;
  root.style.colorScheme = dark ? "dark" : "light";
  root.dataset.look = dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", dark ? "#24272c" : "#f2f4f7");
  for (const tell of heard) tell(dark);
}
export function setLook(name) {
  try { name === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, name); } catch {}
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(apply); else apply();
}
device.addEventListener("change", apply);
apply();
