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
const seen = new IntersectionObserver((list) => { for (const { target, intersectionRatio } of list) if (!target.inLight) intersectionRatio > 0 ? target.play().catch(() => {}) : target.pause(); }, { threshold: [0, .01] }); // one that only touches the edge is not seen yet
function film(p, small) {
  const v = el("video", "", { src: file(p, small ? "-s.mp4" : ".mp4"), muted: true, playsInline: true, preload: "auto", poster: file(p, small ? "-s.webp" : ".webp") }); v.style.objectPosition = at(p); seen.observe(v); return v;
}
// Several films of one city share one frame: each plays to its end, then a straight cut to the next, and round again.
function reel(films) {
  const box = el("div", "his-reel"), all = films.map((p) => { const v = film(p, true); seen.unobserve(v); return v; }); let n = 0;
  const cut = (to) => { const was = all[n]; n = to; all.forEach((v, i) => v.classList.toggle("is-on", i === n)); if (was !== all[n]) { was.pause(); was.currentTime = 0; } };
  const awake = new Set([all[0]]), wake = (v) => { if (awake.has(v)) return; awake.add(v); v.preload = "auto"; v.play().then(() => setTimeout(() => { if (v !== all[n] && v !== light?.next) { v.pause(); v.currentTime = 0; } }, 180), () => {}); }; // Safari loads a film only when it is to play, and needs a moment to start it, so that happens out of sight. One that the light has asked for by then goes on
  all.forEach((v, i) => { if (i) v.preload = "none"; v.onplaying = () => { if (v === all[n]) wake(all[(i + 1) % all.length]); }; v.onended = () => { if (light?.busy) return; const to = (i + 1) % all.length; all[to].play().then(() => cut(to), () => {}); }; }); // the last picture stays until the next film runs
  let light = null; if (!calm.matches) import("./light-reel.js?v=2028.92").then((m) => { light = m.lightReel({ box, all, on: () => n, cut, sits: (i) => ({ x: films[i].x, y: films[i].y }) }); if (!all[n].paused) light?.play(); }).catch(() => {}); // the light from one film to the next
  Object.assign(box, { play: () => { light?.play(); return all[n].play(); }, pause: () => { light?.rest(); all.forEach((v) => v.pause()); }, now: () => films[n], bring: (p) => { cut(films.indexOf(p)); return all[n]; } }); // not "cue": Safari has a switch of that name on every element, and then this would not be a function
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
const room = el("div", "his-room"), gallery = el("div", "his-gallery"), leave = el("button", "his-leave", { type: "button" }), lamp = el("canvas", "his-light"), still_ = el("canvas", "his-light"); room.hidden = true; lamp.hidden = true; still_.hidden = true; room.append(gallery, still_, lamp, leave);
const between = (what) => (calm.matches ? null : import("./light-room.js?v=2028.92").then((m) => m.lightBetween({ gallery, lamp, still: still_, ...what })).catch(() => null)); // the light from one picture to the next
room.setAttribute("role", "dialog"); room.setAttribute("aria-modal", "true"); gallery.tabIndex = -1;
let back = null, turn = null, arrived = null;
const rectOf = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, whole = () => [0, 0, view.clientWidth, view.clientHeight];
// A picture fills the screen when little of it is lost that way. Otherwise all of it is shown.
const fills = (p) => { const k = (p.w / p.h) / (view.clientWidth / view.clientHeight); return k > .68 && k < 1.5; };
const standsAt = (p) => { const [, , W, H] = whole(); if (fills(p)) return whole(); const k = Math.min(W / p.w, H / p.h); return [(W - p.w * k) / 2, (H - p.h * k) / 2, p.w * k, p.h * k]; };
// On the way back the film on the page goes on from the same moment. The big one stays over it until it has drawn. Never longer than a second and a half, and a film that may not play leaves its first picture.
const meets = (v, film) => Promise.race([new Promise((ok) => setTimeout(ok, 1500)), (async () => {
  v.preload = "auto"; await v.play(); const t = Math.max(0, Math.min(film.currentTime + .1, v.duration - 2.6)); // not so late that its own turn would come too soon
  if (Math.abs(v.currentTime - t) > .1) { const there = new Promise((ok) => v.addEventListener("seeked", ok, { once: true })); v.currentTime = t; await there; }
  await new Promise((ok) => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(ok) : setTimeout(ok, 80));
})().catch(() => {})]);
async function enter(place, list, n, strip) {
  const shots = list.map((p) => [...strip.children].find((b) => b.holds.includes(p))), from = rectOf(shots[n]), figures = list.map((p, i) => { const f = el("figure", fills(p) ? "" : "is-all"); f.append(Math.abs(i - n) < 2 ? show(p) : Object.assign(still(p), { loading: "lazy" })); return f; });
  const at = () => Math.max(0, Math.min(list.length - 1, Math.round(gallery.scrollLeft / gallery.clientWidth)));
  let dark = false; const write = () => { const p = list[at()]; room.dataset.ink = !dark && fills(p) && carries(p) ? ink(p) : "white"; };
  let light = null, ended = false;
  // Only the picture on the screen and the ones beside it are there in full. The others wait as stills, so a long row of films stays light.
  const near = (i, from = i) => figures.forEach((f, k) => {
    const p = list[k], e = f.firstChild, d = Math.abs(k - i), close = k === from || Math.min(d, list.length - d) < 2, film = e.tagName === "VIDEO";
    if (close && p.film && !film) e.replaceWith(show(p));
    else if (close && !film && e.loading === "lazy" && !e.complete) e.replaceWith(still(p));
    else if (!close && film) { seen.unobserve(e); e.pause(); e.replaceWith(still(p)); e.removeAttribute("src"); e.load(); }
  });
  turn = (d) => { arrived?.(); const to = (at() + d + list.length) % list.length; light ? light.go(at(), to) : gallery.scrollTo({ left: gallery.clientWidth * to, behavior: calm.matches ? "auto" : "smooth" }); };
  leave.textContent = place.name; leave.append(el("span", "", { textContent: "×", ariaHidden: "true" })); leave.setAttribute("aria-label", `Back to ${place.name}`); room.setAttribute("aria-label", `Photographs of ${place.name}`);
  back = async () => {
    back = null; const i = at(), shot = shots[i]; light?.end(); light = null; ended = true; if (!shot.isConnected) { room.hidden = true; gallery.replaceChildren(); return; }
    const own = shot.reel?.bring(list[i]) ?? shot.querySelector("video"); strip.scrollTo({ left: shot.offsetLeft - strip.offsetLeft - (strip.clientWidth - shot.clientWidth) / 2 }); const node = figures[i].firstChild, start = standsAt(list[i]); shot.classList.add("is-away");
    const small = shot.querySelector("img"), film = own && node.tagName === "VIDEO" ? node : null; if (small) small.loading = "eager"; const there = film ? meets(own, film) : Promise.race([small?.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]); // its place in the row may not have loaded yet
    fly(node, start, [() => rectOf(shot), calm.matches ? 1 : 700]).then(async (ok) => { await there; shot.classList.remove("is-away"); for (const b of strip.children) b.reel?.play().catch(() => {}); if (!ok || back !== null) return; if (film) await flight.animate([{ opacity: 1 }, { opacity: 0 }], 160).finished.catch(() => {}); if (id === flying) land(); }); const id = flying; if (film && !film.ended) film.play().catch(() => {}); room.hidden = true; gallery.replaceChildren(); shot.focus({ preventScroll: true });
  };
  const node = el("div", "his-carry"), first = still(list[n], true); node.append(first, still(list[n])); await Promise.race([first.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 250))]); if (!shots[n].isConnected) return; shots[n].classList.add("is-away"); for (const b of strip.children) b.reel?.pause(); // the picture is ready before its place is left empty
  const ok = await fly(node, from, [() => standsAt(list[n]), calm.matches ? 1 : 800]); shots[n].classList.remove("is-away"); if (!ok) return;
  gallery.replaceChildren(...figures); room.hidden = false; gallery.scrollLeft = gallery.clientWidth * n; let on = n; gallery.onscroll = () => { if (ended) return; if (Math.abs(gallery.scrollLeft - gallery.clientWidth * n) > 2) arrived?.(); write(); if (light) light.follow(); else if (on !== at()) near(on = at()); }; write(); between({ figures, at, near, sits: (i) => ({ all: !fills(list[i]), x: list[i].x, y: list[i].y }), ink: (d) => { if (d !== dark) { dark = d; write(); } } })?.then((x) => { if (ended) x?.end(); else light = x; }); gallery.focus({ preventScroll: true });
  // The picture that flew here stays until the one under it has drawn. On a slow line that takes longer than a blink.
  const film = figures[n].firstChild, id = flying, drawn = film.tagName !== "VIDEO" ? film.decode().catch(() => {}) : new Promise((ok) => film.requestVideoFrameCallback ? film.requestVideoFrameCallback(ok) : film.addEventListener("timeupdate", ok, { once: true }));
  const mine = arrived = () => { arrived = null; if (id === flying) land(); }; Promise.race([drawn, new Promise((ok) => setTimeout(ok, 1500))]).then(() => setTimeout(() => { if (arrived === mine) mine(); }, 80));
}
leave.onclick = () => back?.();
// Safari frames what gets the focus back, also after a touch. Only someone on the keyboard needs that frame.
addEventListener("pointerdown", () => document.documentElement.classList.add("by-hand"), true); addEventListener("keydown", () => document.documentElement.classList.remove("by-hand"), true);
gallery.onclick = (e) => turn?.(e.clientX < view.clientWidth * .3 ? -1 : 1);
addEventListener("keydown", (e) => { if (room.hidden) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) turn(d); else if (e.key === "Escape") back?.(); else return; e.preventDefault(); e.stopPropagation(); }, true);

// ── A picture on its way from one place to another. index.html opens the app on one and lifts it itself.
const flight = view.querySelector(".his-flight");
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
view.append(room);
export const ready = fetch("./pictures/places.json?v=2028.92").then((r) => r.json()).then((d) => {
  all = d;
}).catch(() => {});
