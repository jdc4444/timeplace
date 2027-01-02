// Between two pictures is their light: the first bends into it, the second opens out of it, and back the same way.
// The row of pictures underneath moves as any row does. The light goes where the row goes, but with a weight of its own: it gathers, keeps one speed and settles, however hard the row was thrown.
// The light runs the films: one plays until it is gone from the light, the next starts as it is first seen in it. A film never starts over: when it runs out it turns into the next picture. A photograph stays, and keeps the slightest movement if there is a canvas for it.
import { FoldLight, pace, unpace } from "./fold-light.js"; import { Sway } from "./sway.js"; import { deck, look } from "./sheets.js";
const LASTS = 2400, FILM = { from: .3, over: .4 }; // one turn, in milliseconds; with a film in it, the part of the way in which both are seen
const lead = (gone) => unpace(gone) * LASTS / 1000 + .1, OUT = lead(.8); // a film starts to turn this many seconds before its end, so it still runs when it is last seen. Each glass hides it at its own moment; OUT is for when that is not known yet
let L = null, S = null, none = false;
// gallery: the row, one picture to a screen. lamp: the canvas over it. still: the canvas for the slight movement, if it is wanted. figures: the pictures in the row. at: which one is nearest. sits: how a picture stands on the screen. near: brings in the picture on the screen and the ones beside it. ink: told when the dark is behind the words
export function lightBetween({ gallery, lamp, still, figures, at, sits, near = () => {}, ink = () => {} }) {
  if (none) return null; try { L ??= new FoldLight(lamp); } catch { none = true; return null; } if (still && !S) try { S = new Sway(still); } catch { S = null; } const sway = still ? S : null;
  const all = figures.length, late = new Map(), woken = new WeakSet(), full = L.budget; let gone = false, broken = false, going = "", frame = 0, n = 0, more = 0, held = false, X = at(), V = 0, watch = 0, swayed = null, quiet = false;
  const inside = (i) => figures[i].firstChild, isFilm = (e) => e.tagName === "VIDEO", there = (e) => (isFilm(e) ? e.readyState > 1 : e.complete && e.naturalWidth > 0), tallness = (i) => { const e = inside(i); return sits(i).all ? (e.videoHeight || e.naturalHeight || 1) / (e.videoWidth || e.naturalWidth || 1) : L.asp; };
  const deal = deck(), sheets = new Map(), used = new Set(), glass = (i, j) => { const k = `${i}|${j}`; let G = sheets.get(k); if (!G) { const e = [inside(i), inside(j)].filter(there); if (Math.random() < .5) e.reverse(); sheets.set(k, G = deal((tallness(i) + tallness(j)) / 2, () => e.length && look(L.first(e[0])))); } return G; }; // each pair of pictures has its own sheet, the same there and back; once it has been seen, the next one is new
  const renew = (i) => { for (const k of sheets.keys()) if (used.has(k) || !k.split("|").includes(String(i))) sheets.delete(k); used.clear(); };
  const wake = () => { lamp.hidden = false; L.size(); };
  const moving = (i, j, s) => { if (!swayed) return {}; const d = i === swayed.i ? s : j === swayed.i ? 1 - s : 1, k = Math.max(0, 1 - d / .22); return { sway: swayed.amount * k * k * (3 - 2 * k), time: swayed.time + (performance.now() - swayed.at) / 1000 }; }; // the slight movement goes on into the turn and is lost in it
  let nearest = -1; const come = (i, from = i) => { nearest = i; near(i, from); for (const k of figures.keys()) if (isFilm(inside(k))) inside(k).inLight = true; }; // the next ones are brought in as soon as it is known where this goes
  const ways = (i, j) => (isFilm(inside(i)) || isFilm(inside(j)) ? FILM : undefined);
  const run = (v, seen) => { if (isFilm(v) && seen && v.paused && !v.ended) v.play()?.catch(() => {}); };
  const draw = (i, j, s) => { // s: how much of the way from i to j
    const A = inside(i), B = inside(j), a = there(A), b = there(B), now = performance.now(), one = b ? j : i; if (!a && !b) return false; if (!b) late.set(j, 0); else if (late.get(j) === 0) late.set(j, now); ink(s > .05 && s < .95);
    try {
      const G = a && b ? glass(i, j) : glass(one, one); if (s > .02 && s < .98) used.add(a && b ? `${i}|${j}` : `${one}|${one}`); const both = a && b, way = both ? L.path(A, B, sits(i), sits(j), G, ways(i, j)) : L.path(inside(one), inside(one), sits(one), sits(one), G), { u, m, t, asp, norm, view } = way.at(s); run(A, s < (both ? way.gone : .75)); run(B, s > (both ? way.seen : .3) - .1); const how = { glass: G, u, t, asp, norm, view, seed: ++n, ...moving(i, j, s) };
      const ok = L.draw(a && b ? { a: A, b: B, fa: sits(i), fb: sits(j), m: m * Math.min(1, (now - (late.get(j) ?? -1e4)) / 600), ...how } : { a: inside(one), fa: sits(one), ...how }); if (sway && !still.hidden) sway.hide(); return ok; // a picture that comes late runs in once it is there
    } catch (e) { console.warn("The light between the pictures stopped:", e); broken = true; lamp.hidden = true; sway?.hide(); return false; } // a picture it may not read: the row moves plainly
  };
  // a busy computer gets fewer points of light rather than fewer moments. If that does not help, the moments are few for another reason, and the light is given back
  const load = { beat: 12, n: 0, tried: 0 }, beats = []; const keep = (dt) => { beats.push(dt); if (beats.length > 240) beats.shift(); load.beat += (Math.min(dt, 60) - load.beat) * .12; if (++load.n < 20 || load.beat < 20) return; load.n = 0; if (load.tried && load.beat > load.tried * .93) { L.budget = full; load.tried = 1e9; } else if (load.tried < 1e9 && L.budget > 1.6e5) { load.tried = load.beat; L.budget *= .6; } };
  const fresh = (v) => { if (isFilm(v) && (v.ended || v.currentTime > v.duration - OUT - 1)) { v.currentTime = 0; return true; } return false; }; // a film that was over and is wanted again starts from its beginning, or it would turn away at once
  const tend = (i) => { // the film on the screen plays; the others go back to their beginning
    for (const k of figures.keys()) { const v = inside(k); if (!isFilm(v)) continue; v.loop = false; if (k !== i) { v.pause(); if (v.currentTime) v.currentTime = 0; } else if (!v.ended) v.play()?.catch(() => {}); }
    const v = inside(i); cancelAnimationFrame(watch); if (!isFilm(v) || all < 2) return; // the only picture there is rests on its last moment
    const look = () => { if (gone || broken || going || frame || at() !== i) return; if (!held && (v.ended || v.currentTime >= v.duration - (sheets.get(`${i}|${(i + 1) % all}`)?.out ?? OUT))) return me.go(i, (i + 1) % all); watch = requestAnimationFrame(look); }; watch = requestAnimationFrame(look);
  };
  const rest = () => {
    lamp.hidden = true; ink(false); if (gone) return; const i = at(); renew(i); X = i; V = 0; swayed = null; for (const [k] of figures.entries()) if (Math.abs(k - i) > 1) L.drop(inside(k)); come(i); tend(i);
    if (sway && !quiet && !isFilm(inside(i))) setTimeout(() => { if (gone || broken || going || frame || quiet || at() !== i || !there(inside(i))) return; sway.start(inside(i), sits(i)); swayed = { i, get amount() { return this.held ?? sway.amount; }, get time() { return this.then ?? sway.time; }, at: 0 }; }, 420);
    [...new Set([i, (i + 1) % all, (i - 1 + all) % all])].forEach((k, q) => setTimeout(function ready() { // ready before it is needed
      if (gone || broken || going || !lamp.hidden || !figures[k] || !there(inside(i))) return; const v = inside(k); if (!there(v)) { if (!isFilm(v) || !v.readyState) v.addEventListener(isFilm(v) ? "loadedmetadata" : "load", ready, { once: true }); else if (k !== i && isFilm(v) && !woken.has(v)) { woken.add(v); v.play()?.then(() => setTimeout(() => { if (gone || going || frame || at() === k) return; v.pause(); v.currentTime = 0; setTimeout(ready, 120); }, 180), () => {}); } return; } // Safari shows a film only once it has run; paused in the very moment it starts, its clock would go on unseen
      const round = all > 2 && Math.abs(k - i) === all - 1, a = round ? Math.max(k, i) : Math.min(k, i), b = round ? Math.min(k, i) : Math.max(k, i), G = glass(a, b); const steps = [() => L.warm(inside(k), sits(k), G), () => L.warm(inside(i), sits(i), G), () => { if (a !== b) G.out = lead(L.path(inside(a), inside(b), sits(a), sits(b), G, ways(a, b)).gone); }];
      const step = () => { if (gone || broken || going || frame || at() !== i || !steps.length) return; try { lamp.hidden = false; L.size(); lamp.hidden = true; steps.shift()(); } catch { broken = true; } setTimeout(step, 50); }; step(); // one thing at a time: a film is playing
    }, 90 + 190 * q));
  };
  const leave = () => { cancelAnimationFrame(watch); if (!sway) return; sway.stop(); if (swayed) { swayed.held = sway.amount; swayed.then = sway.time; swayed.at = performance.now(); } };
  const hand = (e) => { held = e.type === "touchstart" || (e.type !== "touchcancel" && e.touches.length > 0); }; for (const k of ["touchstart", "touchend", "touchcancel"]) gallery.addEventListener(k, hand, { passive: true });
  let taken = false, spot = null; const take = (e) => { if (going && spot && (e.type !== "wheel" || Math.abs(e.deltaX) > Math.abs(e.deltaY))) taken = true; }; for (const k of ["touchmove", "wheel"]) gallery.addEventListener(k, take, { passive: true }); // a hand that moves the row during a turn has it from there
  let was = 0; const ride = (now) => { // after the row: close behind a hand, at its own pace once it is let go
    if (gone || broken || going) return; const dt = Math.min(100, Math.max(0, now - was)) / 1000; was = now; keep(dt * 1000); const x = gallery.scrollLeft / gallery.clientWidth, lag = held ? .035 : .09, most = held ? 9 : .8 * Math.max(1, Math.abs(x - X)), pull = 1 / (4 * lag);
    for (let k = 0; k < 4; k++) { V += (most * Math.tanh((x - X) * pull / most) - V) * (1 - Math.exp(-dt / 4 / lag)); X += V * dt / 4; } X = Math.min(all - 1, Math.max(0, X));
    const flat = Math.round(x), here = Math.round(X), last = inside(flat); if (!held && fresh(last)) last.play()?.catch(() => {});
    if (here !== nearest) come(here, flat); if (!held && Math.abs(x - flat) < .002 && Math.abs(X - flat) < .004 && Math.abs(V) < .03) { frame = 0; rest(); return; }
    const i = Math.min(all - 2, Math.floor(X)), f = X - i; if (!draw(i, i + 1, f - Math.sin(2 * Math.PI * f) / (2 * Math.PI) * .35)) lamp.hidden = true; frame = requestAnimationFrame(ride);
  };
  const me = {
    follow() { if (gone || broken || all < 2) return; if (going || frame || Math.abs(gallery.scrollLeft / gallery.clientWidth - X) < .002) return; leave(); wake(); was = performance.now(); ride(was); },
    where() { return going || !frame ? at() : Math.round(X); }, // the picture that is mostly there
    async go(from, to) { // a press or a key; pressed again while it turns, it remembers, and takes those in one
      if (broken) return gallery.scrollTo({ left: gallery.clientWidth * to, behavior: "smooth" }); const d = (to - from + all) % all === 1 ? 1 : -1; if (going) { more += d; return; } if (from === to) return rest(); going = "turn"; cancelAnimationFrame(frame); frame = 0; leave(); come(to, from); fresh(inside(to));
      const round = all > 2 && Math.abs(from - to) === all - 1, back = (to < from) !== round, i = back ? to : from, j = back ? from : to, f = inside(to), show = (q) => { const s = back ? 1 - pace(q) : pace(q); spot = round ? null : i + s; return draw(i, j, s); }; wake(); if (!isFilm(f)) f.loading = "eager";
      show(0); let q = 0, hold = 1, last = 0, over = false, waited = 0; // the clock starts once the first moment is drawn; the row goes over in the middle, unseen
      await new Promise((ok) => { const run = (now) => { if (gone || broken || taken) return ok(); const dt = last ? Math.min(100, Math.max(0, now - last)) : 0; last = now; if (dt) keep(dt); if (!there(f)) waited += dt; if (waited > 4000) { lamp.hidden = true; return ok(); } hold += ((there(f) || q < .42 ? 1 : 0) - hold) * (1 - Math.exp(-dt / 220)); q = Math.min(1, q + dt / LASTS * hold); show(q); if (!over && pace(q) > .5) { over = true; gallery.scrollLeft = gallery.clientWidth * to; } q < 1 ? requestAnimationFrame(run) : ok(); }; requestAnimationFrame(run); }); // until the picture is there, the light slows and waits
      if (gone) return; if (taken && spot !== null) { taken = false; going = ""; more = 0; V = 0; const i = Math.floor(spot), s = spot - i; let f = s; for (let k = 0; k < 20; k++) f = s + Math.sin(2 * Math.PI * f) / (2 * Math.PI) * .35; X = i + f; spot = null; was = performance.now(); return ride(was); }
      taken = false; spot = null; gallery.scrollLeft = gallery.clientWidth * to; await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); going = ""; X = to; V = 0; const on = (((to + more) % all) + all) % all; more = 0; if (on !== to) return this.go(to, on); rest();
    },
    end() { gone = true; cancelAnimationFrame(frame); cancelAnimationFrame(watch); sway?.hide(); for (const k of ["touchstart", "touchend", "touchcancel"]) gallery.removeEventListener(k, hand); for (const k of ["touchmove", "wheel"]) gallery.removeEventListener(k, take); lamp.hidden = true; for (const k of figures.keys()) { L.drop(inside(k)); delete inside(k).inLight; } },
    get light() { return L; },
    get moves() { return !!sway && !quiet; }, set moves(on) { quiet = !on; if (quiet) { sway?.hide(); swayed = null; } else if (!going && !frame) rest(); }, // the slight movement of a photograph, on or off
    get speed() { if (beats.length < 30) return 0; const s = beats.reduce((a, b) => a + b, 0); return Math.round(1000 * beats.length / s); }, // how many pictures a second the last turns had
  };
  for (const k of figures.keys()) if (isFilm(inside(k))) inside(k).inLight = true; wake(); rest(); return me;
}
