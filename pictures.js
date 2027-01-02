// His photographs and films in the app. It opens on one, the lists show them, and on a city's page they stand with the words, beside the 3D city. They never stand on the globe or cover the 3D city.
import { onLook, isDark } from "./look.js?v=2028.51";
const km = (a, b, c, d) => Math.hypot(a - c, ((b - d + 540) % 360 - 180) * Math.cos((a + c) / 2 * Math.PI / 180)) * 111;
const view = document.querySelector(".viewport"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const el = (tag, className, more) => Object.assign(document.createElement(tag), { className }, more);
let all = null; // places.json
const look = () => (isDark() ? "dark" : "light"), at = (p) => `${p.x ?? 50}% ${p.y ?? 50}%`, file = (p, kind = ".webp") => "./pictures/" + p.src + kind;
const placeNear = (lat, lng) => all?.places.map((p) => [km(lat, lng, ...p.at), p]).filter(([d, p]) => d < (p.within || 30)).sort((a, b) => a[0] - b[0])[0]?.[1];
const wide = matchMedia("(min-width: 641px)");

// A few seconds of film. Alone, it plays once when it comes on screen and rests on its last picture.
const seen = new IntersectionObserver((list) => { for (const { target, isIntersecting } of list) isIntersecting ? target.play().catch(() => {}) : target.pause(); });
function film(p, small) {
  const v = el("video", "", { src: file(p, small ? "-s.mp4" : ".mp4"), muted: true, playsInline: true, preload: "auto", poster: file(p, small ? "-s.webp" : ".webp") }); v.style.objectPosition = at(p); seen.observe(v); return v;
}
// Several films of one city share one frame: each plays to its end, then a straight cut to the next, and round again.
function reel(films) {
  const box = el("div", "his-reel"), all = films.map((p) => { const v = film(p, true); seen.unobserve(v); return v; }); let n = 0;
  const cut = (to) => { const was = all[n]; n = to; all.forEach((v, i) => v.classList.toggle("is-on", i === n)); if (was !== all[n]) { was.pause(); was.currentTime = 0; } };
  const awake = new Set([all[0]]), wake = (v) => { if (awake.has(v)) return; awake.add(v); v.preload = "auto"; v.addEventListener("canplay", () => v.play().then(() => { if (v !== all[n]) { v.pause(); v.currentTime = 0; } }, () => {}), { once: true }); }; // Safari needs a moment to start a film for the first time, so that happens out of sight
  all.forEach((v, i) => { if (i) v.preload = "none"; v.onplaying = () => { if (v === all[n]) wake(all[(i + 1) % all.length]); }; v.onended = () => { const to = (i + 1) % all.length; all[to].play().then(() => cut(to), () => {}); }; }); // the last picture stays until the next film runs
  Object.assign(box, { play: () => all[n].play(), pause: () => all.forEach((v) => v.pause()), now: () => films[n], cue: (p) => cut(films.indexOf(p)) });
  box.append(...all); cut(0); seen.observe(box); return box;
}
const still = (p, small) => { const i = el("img", "", { draggable: false, src: file(p, small ? "-s.webp" : ".webp"), alt: "", decoding: "async" }); i.style.objectPosition = at(p); return i; };
const show = (p, small) => (p.film && !calm.matches ? film(p, small) : still(p, small));

// ── In a list: the city as he saw it, over its name. Once for each city in a list.
const given = new Set(); // the rows of one list are drawn in one go
export function pictureFor(lat, lng) {
  const place = placeNear(lat, lng); if (!place || given.has(place)) return null;
  if (!given.size) setTimeout(() => given.clear()); given.add(place);
  const p = all.pictures[place[look()][0]], box = el("div", "row-picture"); box.dataset.city = place.name;
  box.style.aspectRatio = Math.max(.8, p.w / p.h); box.append(show(p, true)); box.setAttribute("aria-hidden", "true"); return box;
}

// ── On a city's page: all his pictures of it in one row under its name. The 3D city keeps its place beside them. A press opens that picture on the whole screen.
const CLEAR = 4.5, ink = (p) => (wide.matches ? p.ink : p.band[0]), carries = (p) => (wide.matches ? p.corner : p.band[1]) >= CLEAR;
const sized = new ResizeObserver((list) => { for (const { target } of list) {
  const n = target.children.length, W = target.clientWidth - 6 * (n - 1), tall = W / [...target.children].reduce((s, c) => s + +c.style.getPropertyValue("--ratio"), 0);
  target.classList.toggle("is-few", n === 1 || tall > 220); // too few to scroll: together they fill the row
  target.style.setProperty("--tall", Math.min(tall, innerHeight * .5) + "px"); target.style.setProperty("--most", target.clientWidth * .9 + "px");
} });
export function photosOf(at) {
  const slot = el("div", "his-strip"); slot.hidden = true;
  ready.then(() => {
    const place = Number.isFinite(at?.lat) && placeNear(at.lat, at.lng); if (!place) return;
    const list = [...place[look()], ...place.more].map((s) => all.pictures[s]); slot.hidden = false; slot.setAttribute("role", "group"); slot.setAttribute("aria-label", `Photographs of ${place.name}`); sized.observe(slot);
    const films = list.filter((p) => p.film), one = films.length > 1 && !calm.matches;
    slot.append(...list.filter((p) => !one || !p.film || p === films[0]).map((p, k) => {
      const b = el("button", "his-shot", { type: "button" }), many = one && p === films[0] ? reel(films) : null; b.holds = many ? films : [p]; b.reel = many;
      b.style.setProperty("--ratio", p.w / p.h); b.setAttribute("aria-label", many ? `${place.name}, ${films.length} films` : `${place.name}, photograph ${list.indexOf(p) + 1} of ${list.length}`);
      const inside = many || (k && !p.film ? Object.assign(still(p, true), { loading: "lazy" }) : show(p, true)); if (k && inside.tagName === "VIDEO") inside.preload = "none"; b.append(inside);
      b.onclick = () => enter(place, list, list.indexOf(many?.now() || p), slot); return b;
    }));
  });
  return slot;
}

// ── One picture on the whole screen, the others beside it: swipe, press an edge, or use the arrow keys.
const room = el("div", "his-room"), gallery = el("div", "his-gallery"), leave = el("button", "his-leave", { type: "button" }); room.hidden = true; room.append(gallery, leave);
room.setAttribute("role", "dialog"); room.setAttribute("aria-modal", "true"); gallery.tabIndex = -1;
let back = null, turn = null;
const rectOf = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, whole = () => [0, 0, view.clientWidth, view.clientHeight];
// A picture fills the screen when little of it is lost that way. Otherwise all of it is shown.
const fills = (p) => { const k = (p.w / p.h) / (view.clientWidth / view.clientHeight); return k > .68 && k < 1.5; };
const standsAt = (p) => { const [, , W, H] = whole(); if (fills(p)) return whole(); const k = Math.min(W / p.w, H / p.h); return [(W - p.w * k) / 2, (H - p.h * k) / 2, p.w * k, p.h * k]; };
async function enter(place, list, n, strip) {
  const shots = list.map((p) => [...strip.children].find((b) => b.holds.includes(p))), from = rectOf(shots[n]), figures = list.map((p, i) => { const f = el("figure", fills(p) ? "" : "is-all"); f.append(Math.abs(i - n) < 2 ? show(p) : Object.assign(still(p), { loading: "lazy" })); return f; });
  const at = () => Math.max(0, Math.min(list.length - 1, Math.round(gallery.scrollLeft / gallery.clientWidth)));
  const write = () => { const p = list[at()]; room.dataset.ink = fills(p) && carries(p) ? ink(p) : "white"; };
  turn = (d) => gallery.scrollTo({ left: gallery.clientWidth * ((at() + d + list.length) % list.length), behavior: calm.matches ? "auto" : "smooth" });
  leave.textContent = place.name; leave.append(el("span", "", { textContent: "×", ariaHidden: "true" })); leave.setAttribute("aria-label", `Back to ${place.name}`); room.setAttribute("aria-label", `Photographs of ${place.name}`);
  back = async () => {
    back = null; const i = at(), shot = shots[i]; if (!shot.isConnected) { room.hidden = true; gallery.replaceChildren(); return; }
    shot.reel?.cue(list[i]); strip.scrollTo({ left: shot.offsetLeft - strip.offsetLeft - (strip.clientWidth - shot.clientWidth) / 2 }); const node = figures[i].firstChild, start = standsAt(list[i]); shot.classList.add("is-away");
    const small = shot.querySelector("img"); if (small) small.loading = "eager"; const there = Promise.race([small?.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]); // its place in the row may not have loaded yet
    fly(node, start, [() => rectOf(shot), calm.matches ? 1 : 700]).then(async (ok) => { await there; shot.classList.remove("is-away"); for (const b of strip.children) b.reel?.play().catch(() => {}); if (ok && back === null) land(); }); room.hidden = true; gallery.replaceChildren(); shot.focus({ preventScroll: true });
  };
  const node = el("div", "his-carry"); node.append(still(list[n], true), still(list[n])); shots[n].classList.add("is-away"); for (const b of strip.children) b.reel?.pause();
  const ok = await fly(node, from, [() => standsAt(list[n]), calm.matches ? 1 : 800]); shots[n].classList.remove("is-away"); if (!ok) return;
  gallery.replaceChildren(...figures); room.hidden = false; gallery.scrollLeft = gallery.clientWidth * n; gallery.onscroll = write; write(); gallery.focus({ preventScroll: true }); setTimeout(land, 80);
}
leave.onclick = () => back?.();
gallery.onclick = (e) => turn?.(e.clientX < view.clientWidth * .3 ? -1 : 1);
addEventListener("keydown", (e) => { if (room.hidden) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) turn(d); else if (e.key === "Escape") back?.(); else return; e.preventDefault(); e.stopPropagation(); }, true);

// ── The app opens on one of his films or photographs, edge to edge. When the app is ready the picture lifts, as the app's own cover does.
const flight = view.querySelector(".his-flight"); // index.html has put the picture in it
let flying = 0;
const put = (r) => { flight.style.transform = `translate(${r[0]}px, ${r[1]}px)`; flight.style.width = r[2] + "px"; flight.style.height = r[3] + "px"; };
async function fly(node, from, ...legs) {
  const id = ++flying; let a = from; if (node.parentNode !== flight) flight.replaceChildren(node); flight.hidden = false; put(a);
  for (const [to, ms] of legs) {
    const s = a, t0 = performance.now();
    await new Promise((ok) => { const step = (now) => { if (id !== flying) return ok(); const t = Math.min(1, Math.max(0, now - t0) / ms), e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, b = to(); a = s.map((v, i) => v + (b[i] - v) * e); put(a); t < 1 ? requestAnimationFrame(step) : ok(); }; requestAnimationFrame(step); });
    if (id !== flying) return false;
  }
  return true;
}
const land = () => { flight.hidden = true; flight.replaceChildren(); };
new MutationObserver(async (_, me) => {
  if (view.inert) return; me.disconnect(); if (flight.hidden) return;
  await flight.calm; // index.html says when the app draws evenly
  if (flying) return;
  const lift = flight.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm.matches ? 1 : 900, easing: "ease-in-out", fill: "forwards" });
  lift.finished.then(() => { if (!flying) land(); lift.cancel(); });
}).observe(view, { attributeFilter: ["inert"] });

view.append(room);
export const ready = fetch("./pictures/places.json?v=2028.61").then((r) => r.json()).then((d) => {
  all = d;
}).catch(() => {});
