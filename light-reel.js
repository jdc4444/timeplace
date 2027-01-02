// Several films share one frame. Where there was a straight cut, the end of one now bends into its light and the next opens out of it.
import { FoldLight, pace, unpace } from "./fold-light.js"; import { deck, look as lightOf } from "./sheets.js";
const LASTS = 2200, OUT = unpace(.8) * LASTS / 1000 + .1, BEND = { most: .85, from: .3, over: .4 }, deal = deck(); let none = false; const lamps = {};
// On a dark page the light falls on black. On a light page there is nothing but the picture, and the page shows around it
const lampFor = (open) => lamps[open] ??= (() => { const lamp = Object.assign(document.createElement("canvas"), { className: "his-light", hidden: true }); lamp.setAttribute("aria-hidden", "true"); return { lamp, L: null, open }; })();
// box: the frame. all: its films. on: which one is showing. cut: show another. sits: how each stands in the frame. Returns null where there is no light: then the films cut, as before
export function lightReel({ box, all, on, cut, sits }) {
  if (none) return null; let busy = false, rested = false, next = null, frame = 0, lamp = null, L = null; const away = () => { if (lamp?.parentNode === box) { lamp.hidden = true; box.classList.remove("is-turning"); } };
  const turn = async (i, j) => {
    busy = true; const A = all[i], B = all[j]; const one = lampFor(document.documentElement.dataset.look !== "dark"); lamp = one.lamp; lamp.parentNode?.classList.remove("is-turning"); box.append(lamp); lamp.hidden = false; try { L = one.L ??= new FoldLight(lamp, { knots: 110, open: one.open }); L.size(); } catch { none = true; away(); busy = false; return; }
    const G = deal(L.asp, () => lightOf(L.first(A))); let q = 0, last = 0, started = false, fine = true, seen = .3;
    const show = () => { const ready = B.readyState > 1, b = ready ? B : A, to = sits(ready ? j : i); const way = L.path(A, b, sits(i), to, G, BEND); seen = way.seen - .1; L.draw({ a: A, b, fa: sits(i), fb: to, glass: G, ...way.at(pace(q)), seed: performance.now() % 89 }); }; try { show(); } catch { none = true; away(); busy = false; return; } if (one.open) box.classList.add("is-turning"); // at once, or the canvas would appear with its last picture
    await new Promise((ok) => { const run = (now) => { if (rested || !box.isConnected || lamp.parentNode !== box) { fine = false; return ok(); } const dt = last ? Math.min(100, Math.max(0, now - last)) : 0; last = now; const ready = B.readyState > 1; if (ready || pace(q) < seen + .06) q = Math.min(1, q + dt / LASTS); if (!started && pace(q) > seen) { started = true; next = B; B.style.opacity = ".001"; if (B.currentTime) B.currentTime = 0; B.play()?.then(() => { if (B.currentTime > .4) B.currentTime = 0; }, () => {}); }
      try { show(); } catch { none = true; fine = false; return ok(); } q < 1 ? requestAnimationFrame(run) : ok(); }; requestAnimationFrame(run); });
    L.drop(A); L.drop(B); if (fine || !rested) { cut(j); if (B.paused && !rested) B.play()?.catch(() => {}); } await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); B.style.opacity = ""; next = null; away(); busy = false;
  };
  const look = () => { frame = 0; if (none || rested || !box.isConnected) return; const i = on(), v = all[i]; if (!busy && v.duration > 2.5 && !v.paused && v.currentTime >= v.duration - OUT) turn(i, (i + 1) % all.length); frame = requestAnimationFrame(look); };
  return { get busy() { return busy; }, get next() { return next; }, /* the film that is on its way in */ play() { rested = false; if (!frame) frame = requestAnimationFrame(look); }, rest() { rested = true; cancelAnimationFrame(frame); frame = 0; away(); } };
}
