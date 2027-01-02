// The opening's pictures turn into each other through their light, and the last one goes out as light. This runs beside the page (a worker), so it keeps time while the app loads.
import { FoldLight, pace } from "./fold-light.js"; import { deck, look } from "./sheets.js";
const LASTS = 1600, LEAVES = 1100, have = new Map(); let L = null, sheet = null, n = 0, before = null;
const next = self.requestAnimationFrame?.bind(self) ?? ((f) => setTimeout(() => f(performance.now()), 16));
const deal = deck();
const teach = (src, p) => { const see = () => look(p), G = deal(L.asp, see), O = deal(L.asp, see); p.src = src; have.set(src, p); L.warm(p, {}, G); L.warm(p, {}, O); L.path(p, p, {}, {}, O); if (before) { L.warm(before, {}, G); L.path(before, p, {}, {}, G); } p.glass = G; p.away = O; before = p; postMessage({ knows: src }); };
// from the first moment drawn to the last; a busy computer gets fewer points of light rather than fewer moments
const run = (ms, show, id) => new Promise((ok) => { show(0); next(() => { postMessage({ id, begun: true }); let q = 0, last = 0, beat = 12, longest = 0, drawn = 0; const step = (now) => { const dt = last ? Math.min(60, now - last) : 0; last = now; longest = Math.max(longest, dt); drawn++; beat += (dt - beat) * .15; if (beat > 24 && L.budget > 1.6e5) { L.budget *= .6; beat = 12; } q = Math.min(1, q + dt / ms); show(q); q < 1 ? next(step) : ok({ longest: Math.round(longest), drawn }); }; next(step); }); });
let line = Promise.resolve(); // one thing after another: a picture that arrives during a turn waits for its end
self.onmessage = ({ data }) => {
  const picture = data.learn && fetch(data.learn.url).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((b) => createImageBitmap(b)); picture?.catch(() => {});
  line = line.then(() => work(data, picture)).catch((e) => postMessage({ id: data.id, off: String(e) }));
};
async function work({ canvas, small, open, size, learn, turn, leave, id }, picture) {
  if (canvas) { sheet = canvas; L = new FoldLight(canvas, { fixed: true, sharp: 1, small, open, knots: small ? 130 : 180, budget: small ? 3e5 : 9e5 }); return; }
  if (!L) throw "no light here";
  if (size) { [sheet.width, sheet.height] = size; L.size(); const all = [...have]; before = null; for (const [src, p] of all) teach(src, p); } // another window: every picture gets its glass anew
  if (learn) { const p = await picture; if (!L.asp) throw "no size yet"; teach(learn.src, p); }
  if (turn) { const [a, b] = turn.map((s) => have.get(s)), G = b.glass, way = L.path(a, b, {}, {}, G); const how = await run(LASTS, (q) => L.draw({ a, b, glass: G, ...way.at(pace(q)), seed: ++n }), id); L.drop(a); have.delete(turn[0]); postMessage({ id, done: true, ...how }); }
  if (leave) { const a = have.get(leave), G = a.away, way = L.path(a, a, {}, {}, G); const how = await run(LEAVES, (q) => { const o = Math.min(1, Math.max(0, (q - .3) / .7)); L.draw({ a, glass: G, ...way.at(.56 * q * q * (1.6 - .6 * q)), out: o * o * (3 - 2 * o), seed: ++n }); }, id); postMessage({ id, done: true, ...how }); }
}
