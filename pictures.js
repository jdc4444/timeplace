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
  const box = el("div", "his-reel"), all = films.map((p) => { const v = film(p, true); seen.unobserve(v); return v; }); let n = 0, held = false; // held: the whole screen has one of its films
  const cut = (to) => { const was = all[n]; n = to; all.forEach((v, i) => v.classList.toggle("is-on", i === n)); if (was !== all[n]) { was.pause(); was.currentTime = 0; } };
  const awake = new Set([all[0]]), wake = (v) => { if (awake.has(v)) return; awake.add(v); v.preload = "auto"; v.play().then(() => setTimeout(() => { if (v !== all[n] && v !== light?.next) { v.pause(); v.currentTime = 0; } }, 180), () => {}); }; // Safari loads a film only when it is to play, and needs a moment to start it, so that happens out of sight. One that the light has asked for by then goes on
  all.forEach((v, i) => { if (i) v.preload = "none"; v.onplaying = () => { if (v === all[n]) wake(all[(i + 1) % all.length]); }; v.onended = () => { if (light?.busy || held) return; const to = (i + 1) % all.length; all[to].play().then(() => cut(to), () => {}); }; }); // the last picture stays until the next film runs
  let light = null; if (!calm.matches) import("./light-reel.js?v=2028.92").then((m) => { light = m.lightReel({ box, all, on: () => n, cut, sits: (i) => ({ x: films[i].x, y: films[i].y }) }); if (!all[n].paused) light?.play(); }).catch(() => {}); // the light from one film to the next
  const seen_ = () => Math.max(0, light?.next ? all.indexOf(light.next) : n); // in a turn: the film that has come in
  Object.assign(box, { play: () => { held = false; light?.play(); return all[n].play(); }, pause: () => { light?.rest(); all.forEach((v) => v.pause()); }, now: () => films[seen_()], bring: (p) => { held = true; cut(films.indexOf(p)); return all[n]; },
    hold: async () => { const glow = light?.busy ? await stands(box.querySelector("canvas")) : null, k = seen_(); held = true; light?.rest(); cut(k); all.forEach((v, i) => { if (i !== k) v.pause(); }); if (!all[k].ended) all[k].play().catch(() => {}); return { film: all[k], glow }; } }); // the one on the screen goes on alone; in the middle of a turn, with the light as it stands // not "cue": Safari has a switch of that name on every element, and then this would not be a function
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
const flight = view.querySelector(".his-flight"); // the app opens on it; index.html moves it itself
let back = null, turn = null, arrived = null;
const rectOf = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, whole = () => [0, 0, view.clientWidth, view.clientHeight];
// A picture fills the screen when little of it is lost that way. Otherwise all of it is shown.
const fills = (p) => { const k = (p.w / p.h) / (view.clientWidth / view.clientHeight); return k > .68 && k < 1.5; };
const standsAt = (p) => { const [, , W, H] = whole(); if (fills(p)) return whole(); const k = Math.min(W / p.w, H / p.h); return [(W - p.w * k) / 2, (H - p.h * k) / 2, p.w * k, p.h * k]; };
// One film takes over from another at the same moment: it stands ready a little further on and starts when the other gets there. Never longer than a second and a half, and a film that may not play leaves its first picture.
const drawn = (v) => new Promise((ok) => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(ok) : v.addEventListener("timeupdate", ok, { once: true })));
const meets = (v, film, lead) => Promise.race([new Promise((ok) => setTimeout(ok, 1500)), (async () => {
  v.preload = "auto"; await v.play(); const last = v.duration - 2.6, t = Math.max(0, Math.min(film.currentTime + lead, last)), there = new Promise((ok) => v.addEventListener("seeked", ok, { once: true })); // not so late that its own turn would come too soon
  if (t < last && !film.paused) v.pause(); v.currentTime = t; await there; if (v.paused) { const t0 = performance.now(); while (film.currentTime < t - .04 && !film.paused && performance.now() - t0 < 900) await new Promise(requestAnimationFrame); await v.play(); }
  await drawn(v);
})().catch(() => {})]);
// On an upright screen a film comes in its own upright cut, where there is one.
const upright = (p) => (p.tall && view.clientWidth < view.clientHeight * .75 ? { ...p, src: p.src + "-t", w: 1080, h: 1920, x: 50, y: 50 } : p);
// ── From the page to the whole screen and back, the layout makes room. The picture's frame grows where it stands, and what is above, below and beside it moves aside by just as much, so nothing lies over anything. The name rides on top of the frame and stays as the name of the room. A film goes on from the same moment.
const lerp = (a, b, e) => a.map((v, i) => v + (b[i] - v) * e), shared = (a, b) => { const l = Math.max(a[0], b[0]), t = Math.max(a[1], b[1]); return [l, t, Math.min(a[0] + a[2], b[0] + b[2]) - l, Math.min(a[1] + a[3], b[1] + b[3]) - t]; };
const cover = ([l, t, w, h], ratio, x = 50, y = 50) => { const W = Math.max(w, h * ratio), H = W / ratio; return [l - (W - w) * x / 100, t - (H - h) * y / 100, W, H]; };
const wordsOf = (e) => { const w = e && document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let t = null; while (w && (t = w.nextNode()) && !t.data.trim()); if (!t) return null; const r = document.createRange(); r.selectNodeContents(t); return rectOf(r); };
// The light between two pictures as it stands: taken just after it has drawn, while its canvas still holds the picture.
const stands = (lamp) => (!lamp || lamp.hidden ? null : new Promise((ok) => requestAnimationFrame(() => { const c = Object.assign(el("canvas"), { width: lamp.width, height: lamp.height }); try { c.getContext("2d").drawImage(lamp, 0, 0); ok(c); } catch { ok(null); } })));
const frames = async (n) => { while (n--) await new Promise(requestAnimationFrame); };
const smooth = (x) => x * x * (3 - 2 * x);
// It gathers quickly and settles slowly. In: how much of the time is gone. Out: how much of the way is behind.
const GOES = (() => { const s = (x) => smooth(Math.min(1, Math.max(0, x))), c = [0]; for (let i = 0; i < 90; i++) { const x = (i + .5) / 90; c.push(c[i] + s(x / .3) * s((1 - x) / .72)); } return c.map((v) => v / c[90]); })();
const goes = (x) => { x = Math.min(1, Math.max(0, x)) * 90; const i = Math.min(89, Math.floor(x)); return GOES[i] + (GOES[i + 1] - GOES[i]) * (x - i); };
const mirror = (v) => { const c = el("canvas"), g = c.getContext("2d"); c.width = v.videoWidth; c.height = v.videoHeight; let was = -1; c.look = () => { if (v.readyState > 1 && v.currentTime !== was) { was = v.currentTime; g.drawImage(v, 0, 0, c.width, c.height); } }; c.look(); return c; }; // a film, seen in a second place at the same moment
// shot: the picture's frame on the page. p: the picture there. q: the same on the whole screen
function wayOf(shot, strip, p, q) {
  const [, , W, H] = whole(), all = [0, 0, W, H], s = rectOf(shot), panel = strip.closest(".festival-info"), cut = [rectOf(strip), ...(panel ? [rectOf(panel)] : []), all].reduce(shared, s), from = cut[2] > 8 && cut[3] > 8 ? cut : s; // only the part of the frame that can be seen
  const ratio = p.w / p.h, here = cover(s, ratio, p.x, p.y), mid = (t) => { const c = q.tall.path, d = q.tall.lasts || 1; return c ? c.reduce((m, k, j) => m + k * Math.min(1, t / d) ** j, 0) : q.tall.mid; };
  const there = (t) => { if (q !== p) { const u = cover(all, q.w / q.h); return [u[0] + u[2] / 2 - mid(t) * u[3] * ratio, u[1], u[3] * ratio, u[3]]; } return fills(p) ? cover(all, ratio, p.x, p.y) : standsAt(p); }; // where all of the wide picture would be, once the screen is full
  const side = [-from[0], W - from[0] - from[2]], up = [-from[1], H - from[1] - from[3]], aside = [], e0 = 1;
  const push = (n, x, y) => { const own = getComputedStyle(n).transform; aside.push([n, x, y, own === "none" ? "" : own, n.style.transform]); n.classList.add("is-aside"); };
  if (panel) push(panel, 0, up[1]); // the words move down in one piece, which Safari can do without painting them anew; what stood above the picture goes under it at once
  for (let c = shot; c && c !== view; c = c.parentElement) for (const n of c.parentElement.children) {
    if (n === c || n === room || n === flight || (panel?.contains(n) && c !== shot)) continue; const [l, t, w, h] = rectOf(n); if (!w || !h || l > W || t > H || l + w < 0 || t + h < 0) continue;
    const by = t + h <= s[1] + e0 ? [0, up[0]] : t >= s[1] + s[3] - e0 ? [0, up[1]] : l >= s[0] + s[2] - e0 ? [side[1], 0] : l + w <= s[0] + e0 || wide.matches ? [side[0], 0] : [0, up[0]]; push(n, by[0], by[1] - (panel?.contains(n) ? up[1] : 0));
  }
  const frame = el("div", "his-way"), layers = [], title = strip.parentElement.querySelector(".pl-hero"), top = panel ? rectOf(panel)[1] : 0;
  const last = wordsOf(leave), first = title && title.textContent.trim() === leave.firstChild.data.trim() && rectOf(title)[1] > top - 4 ? wordsOf(title) : null, look0 = first && getComputedStyle(title), ink = look0?.color, size = first && parseFloat(look0.fontSize) / parseFloat(getComputedStyle(leave).fontSize), heavy = first && +look0.fontWeight, cross = leave.querySelector("span"); if (first) title.style.visibility = "hidden";
  shot.classList.add("is-away"); room.append(frame); room.classList.add("is-moving"); frame.style.background = fills(p) || q !== p ? "" : "#000";
  const me = {
    e: 0, run: 0, shot, frame, wide: 1,
    // node: a picture, lying exactly on the others. tall: the upright cut, which is a part of the wide one
    add(node, { tall, clock = () => 0, over, shown = 1 } = {}) { if (over) { const f = lerp(from, all, me.e); node.style.width = f[2] + "px"; node.style.height = f[3] + "px"; layers.push({ node, w: f[2], h: f[3], clock, over }); frame.append(node); me.set(me.e); return node; } const full = there(0), w = tall ? full[3] * q.w / q.h : full[2], a = tall ? q.w / q.h : ratio; Object.assign(node.style, { width: w + "px", height: w / a + "px", opacity: shown }); node.alt = ""; layers.push({ node, w, tall, clock, over }); frame.append(node); me.set(me.e); return node; },
    widen(ms) { const t0 = performance.now(), step = (now) => { const x = Math.min(1, Math.max(0, (now - t0) / ms)); me.wide = Math.max(me.wide, smooth(x)); if (x < 1 && way === me) requestAnimationFrame(step); }; requestAnimationFrame(step); },
    fade(node, to, ms, wait = 0) { return node.animate([{ opacity: getComputedStyle(node).opacity }, { opacity: to }], { duration: calm.matches ? 1 : ms, delay: wait, easing: "ease-in-out", fill: "both" }).finished.catch(() => {}); },
    set(e) {
      me.e = e; const f = lerp(from, all, e); for (const [n, x, y, own] of aside) n.style.transform = `translate(${x * e}px, ${y * e}px) ${own}`; Object.assign(frame.style, { transform: `translate(${f[0]}px, ${f[1]}px)`, width: f[2] + "px", height: f[3] + "px" });
      for (const { node, w, h, tall, clock, over } of layers) { if (over) { node.style.transform = `scale(${f[2] / w}, ${f[3] / h})`; continue; } node.look?.(); const t = clock(); let r = lerp(here, there(t), e); if (tall) { const u = r[3] * q.w / q.h; r = lerp(cover(f, q.w / q.h), [r[0] + mid(t) * r[2] - u / 2, r[1], u, r[3]], me.wide); } /* alone it fills the frame; over the wide one it lies on its own part of it */ node.style.transform = `translate(${r[0] - f[0]}px, ${r[1] - f[1]}px) scale(${r[2] / w})`; }
      if (first) { const k = size * (1 - e) + e, gap = first[1] - from[1], x = f[0] + (first[0] - from[0]) * (1 - e) + last[0] * e, y = Math.max(last[1], f[1] + gap); leave.style.transform = `translate(${x - last[0]}px, ${y - last[1]}px) scale(${k})`; leave.style.transformOrigin = `${last[0] - leave.offsetLeft}px ${last[1] - leave.offsetTop}px`; const cut = (f[1] - y) / k + last[1] - leave.offsetTop, on = f[1] <= y, part = !on && f[1] < y + first[3] * 1.2; leave.style.color = on ? "" : part ? "transparent" : ink; leave.style.backgroundImage = part ? `linear-gradient(${ink} ${cut}px, ${room.dataset.ink === "black" ? "#000" : "#fffaf1"} ${cut}px)` : ""; leave.style.fontWeight = Math.round((heavy + (400 - heavy) * e) / 5) * 5; leave.style.letterSpacing = `${-.02 * (1 - e)}em`; leave.style.textDecoration = e < .3 ? "" : "none"; leave.style.setProperty("--under", Math.max(0, 1 - e / .3)); cross.style.opacity = Math.max(0, (e - .7) / .3); }
      else leave.style.opacity = Math.max(0, (e - .7) / .3);
    },
    go(to, ms) { // it can be turned round on its way
      const id = ++me.run, a = me.e, time = calm.matches ? 1 : ms * Math.sqrt(Math.abs(to - a)); let last = 0, x = 0; return new Promise((ok) => { const step = (now) => { if (id !== me.run) return ok(false); x += last ? Math.min(50, now - last) / time : 0; last = now; me.set(a + (to - a) * goes(x)); x < 1 ? requestAnimationFrame(step) : ok(true); }; requestAnimationFrame(step); }).then((ok) => { const stay = () => { if (id !== me.run) return; for (const l of layers) l.node.look?.(); requestAnimationFrame(stay); }; if (ok) stay(); return ok; }); // the film goes on while it waits for the one below
    },
    async off() { for (const [n, , , , was] of aside) { n.style.transform = was; n.classList.remove("is-aside"); } if (title) title.style.visibility = ""; shot.classList.remove("is-away"); if (me.e < 1) await frames(3); me.run++; for (const k of ["transform", "transformOrigin", "color", "opacity", "fontWeight", "letterSpacing", "backgroundImage", "textDecoration"]) leave.style[k] = ""; leave.style.removeProperty("--under"); cross.style.opacity = ""; room.classList.remove("is-moving"); frame.remove(); way = null; },
  };
  return me;
}
let way = null, entering = false;
async function enter(place, pictures, n, strip) {
  if (way || entering || !room.hidden) return; entering = true; const list = pictures.map(upright);
  const shots = pictures.map((p) => [...strip.children].find((b) => b.holds.includes(p))), figures = list.map((p, i) => { const f = el("figure", fills(p) ? "" : "is-all"); f.append(Math.abs(i - n) < 2 ? show(p) : Object.assign(still(p), { loading: "lazy" })); return f; });
  const at = () => Math.max(0, Math.min(list.length - 1, Math.round(gallery.scrollLeft / gallery.clientWidth)));
  let dark = false; const write = () => { const p = list[at()]; room.dataset.ink = !dark && fills(p) ? (p !== pictures[at()] ? p.tall.ink : carries(p) ? ink(p) : "white") : "white"; };
  let light = null, ended = false, timer = 0;
  // While a film is on the whole screen, its small one on the page is made ready, so the way back needs no waiting.
  const prepare = (i) => { clearTimeout(timer); timer = setTimeout(() => { const own = !ended && !way && shots[i].reel?.bring(pictures[i]); if (own && own.readyState < 3) own.play().then(() => setTimeout(() => { if (!ended) own.pause(); }, 150), () => {}); }, 900); };
  // Only the picture on the screen and the ones beside it are there in full. The others wait as stills, so a long row of films stays light.
  const near = (i, from = i) => figures.forEach((f, k) => {
    const p = list[k], e = f.firstChild, d = Math.abs(k - i), close = k === from || Math.min(d, list.length - d) < 2, film = e.tagName === "VIDEO";
    if (close && p.film && !film) e.replaceWith(show(p));
    else if (close && !film && e.loading === "lazy" && !e.complete) e.replaceWith(still(p));
    else if (!close && film) { seen.unobserve(e); e.pause(); e.replaceWith(still(p)); e.removeAttribute("src"); e.load(); }
  });
  turn = (d) => { if (way?.e < 1) return; arrived?.(); const to = (at() + d + list.length) % list.length; light ? light.go(at(), to) : gallery.scrollTo({ left: gallery.clientWidth * to, behavior: calm.matches ? "auto" : "smooth" }); };
  leave.textContent = place.name; leave.append(el("span", "", { textContent: "×", ariaHidden: "true" })); leave.setAttribute("aria-label", `Back to ${place.name}`); room.setAttribute("aria-label", `Photographs of ${place.name}`);
  const closed = () => { room.hidden = true; room.classList.remove("is-full"); gallery.replaceChildren(); };
  back = async () => {
    back = arrived = null; ended = true; let mine = way, over = null, there = null; room.classList.remove("is-full"); mine?.frame.getAnimations().forEach((a) => a.cancel());
    if (!mine) {
      const i = light?.where() ?? at(), shot = shots[i], glow = light ? await stands(lamp) : null; light?.end(); light = null; if (!shot.isConnected) return closed();
      const own = shot.reel?.bring(pictures[i]) ?? shot.querySelector("video"), big = figures[i].firstChild, film = own && big.tagName === "VIDEO" && big.readyState > 1, tall = list[i] !== pictures[i], clock = film ? () => big.currentTime : undefined;
      strip.scrollTo({ left: shot.offsetLeft - strip.offsetLeft - (strip.clientWidth - shot.clientWidth) / 2 }); mine = way = wayOf(shot, strip, pictures[i], list[i]); mine.e = 1; mine.wide = 0;
      const base = mine.add(still(pictures[i], true), { clock }); over = mine.add(film ? mirror(big) : big, { tall, clock }); if (glow) mine.fade(mine.add(glow, { over: true }), 0, 240); if (film && !big.ended) big.play().catch(() => {});
      there = film ? meets(own, big, .2).then(() => (own.readyState > 1 ? 0 : Promise.race([drawn(own), new Promise((ok) => setTimeout(ok, 5000))]))).then(() => { // on a slow line the big one goes on in the frame until the small one runs
        if (own.readyState < 2) return; const under = mine.add(mirror(own), { clock, shown: 0 }); over.before(under); const ms = Math.abs(own.currentTime - big.currentTime) > .3 ? 360 : 160; mine.widen(ms); mine.fade(under, 1, ms); }) : Promise.race([base.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]); // its place in the row may not have loaded yet
    }
    const gone = Promise.resolve(there).then(() => over && mine.fade(over, 0, 260, 60)); await mine.go(0, 820); await gone; const landed = mine.off(); for (const b of strip.children) b.reel?.play().catch(() => {}); await landed; closed(); mine.shot.focus({ preventScroll: true });
  };
  // The picture in its place on the page grows; the big one comes over it as soon as it has the same moment.
  const shot = shots[n], held = await shot.reel?.hold(), own = held?.film ?? shot.querySelector("video"), runs = own?.readyState > 1 && own.currentTime > 0, first = runs ? mirror(own) : still(pictures[n], true);
  if (!runs) await Promise.race([first.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 250))]); entering = false; if (!shot.isConnected) return;
  room.classList.add("is-moving"); gallery.replaceChildren(...figures); room.hidden = false; gallery.scrollLeft = gallery.clientWidth * n; write(); gallery.focus({ preventScroll: true });
  const mine = way = wayOf(shot, strip, pictures[n], list[n]), big = figures[n].firstChild, film = big.tagName === "VIDEO", clock = film ? () => (runs ? own : big).currentTime : undefined; mine.add(first, { clock, shown: held?.glow ? 0 : 1 });
  if (held?.glow) { mine.fade(first, 1, 200); mine.fade(mine.add(held.glow, { over: true }), 0, 260, 80); }
  const met = (film ? (runs && !own.ended ? meets(big, own, .5) : Promise.resolve()).then(() => (big.readyState > 1 && big.currentTime ? 0 : drawn(big))) : big.decode().catch(() => {}));
  await frames(2); if (ended || !(await mine.go(1, 900)) || ended) return;
  const open = arrived = () => { if (arrived !== open || ended) return; arrived = null; mine.off(); room.classList.remove("is-full"); shot.reel?.pause(); own?.pause(); write();
    let on = n; gallery.onscroll = () => { if (ended) return; write(); light?.follow(); if (on !== at()) { on = at(); if (!light) near(on); prepare(on); } };
    between({ figures, at, near, sits: (i) => ({ all: !fills(list[i]), x: list[i].x, y: list[i].y }), ink: (d) => { if (d !== dark) { dark = d; write(); } } })?.then((x) => { if (ended) x?.end(); else light = x; }); };
  gallery.onscroll = () => { if (Math.abs(gallery.scrollLeft - gallery.clientWidth * n) > 2) arrived?.(); }; await met; if (ended) return; room.classList.add("is-full"); await mine.fade(mine.frame, 0, 260); arrived?.();
}
leave.onclick = () => back?.();
// Safari frames what gets the focus back, also after a touch. Only someone on the keyboard needs that frame.
addEventListener("pointerdown", () => document.documentElement.classList.add("by-hand"), true); addEventListener("keydown", () => document.documentElement.classList.remove("by-hand"), true);
gallery.onclick = (e) => turn?.(e.clientX < view.clientWidth * .3 ? -1 : 1);
addEventListener("keydown", (e) => { if (room.hidden) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) turn(d); else if (e.key === "Escape") back?.(); else return; e.preventDefault(); e.stopPropagation(); }, true);

view.append(room);
export const ready = fetch("./pictures/places.json?v=2028.92").then((r) => r.json()).then((d) => {
  all = d;
}).catch(() => {});
