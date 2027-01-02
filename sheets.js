// A new sheet of glass for every turn, so no two are the same. Each is a sum of up to 26 waves, which is what the glass is made of anyway: a new one costs nothing to draw.
// still: the sheets his light pictures were made with. own: the picture's own light and dark is the height of the glass, so it folds along its own shapes. water: the net of light on the floor of a pool.
// curtain: pleats that lie one way and travel. whirl: petals round a point, turning. drop: rings round a point. fold: broad folds, as in the stills, but never the same.
import { TALL, WIDE } from "./glasses.js";
const TAU = 2 * Math.PI, dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// from, to: how fine the waves are; fall: how much weaker the fine ones; across: how far they stray from one direction; folded: how much of the picture lies folded over when the light is fullest; run, glide: how far the waves travel
const KINDS = {
  fold: { from: 6, to: 16, fall: 2.3, folded: .46, glide: 1.7 }, water: { from: 11, to: 27, fall: 1.9, folded: .44, glide: 1.5, run: .55 }, curtain: { from: 11, to: 24, fall: 1.7, across: .22, folded: .48, glide: 1.6, run: .9 },
  whirl: { folded: .46, glide: 1.9, run: 1 }, drop: { folded: .42, glide: 1.4 }, own: { folded: .42, glide: 1.5 },
};
const waves = { // the sheet as waves: [across, down, where it starts, how high]
  drift(r, a, K) { const th = r() * Math.PI, w = [], s = .75 / Math.sqrt(a); for (let i = 0; i < 26; i++) { const k = s * K.from * (K.to / K.from) ** r(), d = K.across ? th + (r() + r() + r() - 1.5) * 2 * K.across : r() * TAU; w.push([k * Math.cos(d), k * Math.sin(d), r() * TAU, (.35 + .65 * r()) * (k / s / K.from) ** -K.fall]); } return w; },
  round(r, a, petals) { // waves from all sides that meet in one point: rings round it, or petals that turn
    const s = .75 / Math.sqrt(a), x = (r() - .5) * .34, y = (r() - .5) * .34 * a, w = [], k0 = s * (petals ? 9 + 2 * petals : 12), off = r() * TAU, e = .55 + .5 * r(); for (let i = 0; i < 26; i++) { const ring = i % 2, d = TAU * (i + r() * .25) / 26, k = k0 * (ring ? 1.75 : 1), p = k * Math.cos(d), q = k * Math.sin(d); w.push([p, q, off - p * x - q * y + petals * d + ring * e, ring ? (petals ? .12 : .3) : 1]); } return w; },
  own(r, a, seen) { // the picture's broad shapes
    let mean = 0; for (const v of seen.v) mean += v / seen.v.length; const all = []; const { w: W, h: H } = seen;
    for (let m = 0; m <= 4; m++) for (let n = -4; n <= 4; n++) { if (!m && n <= 0) continue; let c = 0, s = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (i + .5) / W, v = (j + .5) / H, f = TAU * (m * (u - .5) + n * (v - .5)), l = (seen.v[j * W + i] - mean) * Math.sin(Math.PI * u) * Math.sin(Math.PI * v); c += l * Math.cos(f); s += l * Math.sin(f); } const p = TAU * m, q = TAU * n / a, k = Math.hypot(p, q); all.push([p, q, Math.atan2(-s, c), Math.hypot(c, s) * k ** -.4 * Math.exp(-((k * Math.sqrt(a) / 20) ** 2)), k]); }
    all.sort((x, y) => y[3] * y[4] - x[3] * x[4]); const top = all[0][3] || 1; return all.slice(0, 26).map(([p, q, f, A]) => [p * (.94 + .12 * r()), q * (.94 + .12 * r()), f, A / top]);
  },
};
// what the sheet does to the frame: where its light goes and how it bends, over a small net. a: the frame's height over its width
const field = (w, a, N = 18) => { const M = Math.max(11, Math.round(N * Math.min(2.2, Math.max(.45, a)))), out = []; let sum = 0; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const x = i / N - .5, y = (j / M - .5) * a; let gx = 0, gy = 0, xx = 0, xy = 0, yy = 0; for (const [p, q, f, A] of w) { const h = p * x + q * y + f, s = A * Math.sin(h), c = A * Math.cos(h); gx -= p * s; gy -= q * s; xx -= p * p * c; xy -= p * q * c; yy -= q * q * c; } sum += gx * gx + gy * gy; const t = (xx + yy) / 2; out.push([x, y, gx, gy, t + Math.hypot((xx - yy) / 2, xy), Math.max(Math.abs(x), Math.abs(y / a)) < .3]); } const n = 1 / Math.sqrt(sum / out.length); for (const o of out) { o[2] *= n; o[3] *= n; o[4] *= n; } return out; };
const judge = (w, a, want) => { // how strong it has to be, and whether it is any good: folds in the middle and not only along the edge, and light that fills the frame
  const F = field(w, a); let lo = .03, hi = .5; for (let i = 0; i < 12; i++) { const z = (lo + hi) / 2, n = F.reduce((c, o) => c + (z * .7912 * o[4] > 1), 0); n / F.length < want ? lo = z : hi = z; } const z = (lo + hi) / 2, k = z * .7912; let x0 = 9, x1 = -9, y0 = 9, y1 = -9, mid = 0, all = 0, out = 0; for (const o of F) { const x = o[0] - k * o[2], y = o[1] - k * o[3]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (o[5]) { all++; mid += k * o[4] > 1; } }
  const X = x1 - x0, Y = (y1 - y0) / a, even = Math.min(X, Y) / Math.max(X, Y), size = Math.max(X, Y); return { z, good: Math.min(1, even / .68) * Math.min(1, mid / all / .28) * Math.min(1, .46 / z) * Math.min(1, 1.5 / size) * Math.min(1, size / .62) };
};
export function sheet(kind, seed, a = 1, seen) {
  const r = dice(seed), K = KINDS[kind], side = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, .6], [1, -.6], [0, 0]][Math.floor(r() * 7)], more = { from: side, kind };
  if (!K || (kind === "own" && !seen)) { const set = a > 1 ? TALL : WIDE, G = set[Math.floor(r() * set.length)], flip = [r() < .5 ? -1 : 1, r() < .5 ? -1 : 1], glide = r() < .5 ? 1.7 : -1.7; return { ...G, ...more, kind: "still", flip, glide, n: `still${G.n}${flip}${glide}${side}` }; }
  let best = null; for (let i = 0; i < 7; i++) { const w = kind === "own" ? waves.own(r, a, seen) : kind === "whirl" ? waves.round(r, a, 2 + Math.floor(r() * 3)) : kind === "drop" ? waves.round(r, a, 0) : waves.drift(r, a, K), j = judge(w, a, K.folded + (r() - .5) * .1); if (!best || j.good > best.good) best = { ...j, w }; if (j.good > .97 || (kind === "own" && i > 1)) break; }
  while (best.w.length < 26) best.w.push([1, 1, 0, 0]); const turn = r() < .5 ? -1 : 1; return { ...more, n: `${kind}${seed}@${a.toFixed(2)}`, w: best.w, z: best.z, good: best.good, glide: K.glide * turn, run: K.run || 0 };
}
// a deck of them, shuffled: every family comes round before one comes again, and never twice in a row. deal(a, see): see gives the picture's light and dark, or nothing if it cannot
export function deck() {
  let pile = [], last = ""; const seed = () => Math.floor(Math.random() * 4294967296);
  return (a, see) => { let seen = null; for (let n = 0; n < 9; n++) { if (!pile.length) { pile = ["own", "still", "curtain", "drop", "water", "own", "whirl", "fold"]; for (let i = pile.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; } } const at = pile.findIndex((k) => k !== last); if (at < 0) { pile = []; continue; } const [kind] = pile.splice(at, 1); if (kind === "own") { try { seen = see?.(); } catch { seen = null; } if (!seen) continue; } last = kind; return sheet(kind, seed(), a, seen); } return sheet("still", seed(), a); };
}
// how light a picture is, over a small grid
export const look = (el, W = 20) => { const w0 = el.videoWidth || el.naturalWidth || el.width, h0 = el.videoHeight || el.naturalHeight || el.height, H = Math.max(8, Math.round(W * h0 / w0)), c = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H }), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(el, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, v = []; for (let i = 0; i < d.length; i += 4) v.push((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255); return { v, w: W, h: H }; };
