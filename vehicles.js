// The shapes that drive through the 3D cities, in meters, each looking along +z. Plain solids with flat faces: matte, no
// outlines, and light enough for a thousand at once. Every corner says what it is made of (PART), and traffic.js colors it.
export const PART = { paint: 0, glass: 1, dark: 2, head: 3, tail: 4, second: 5, skin: 6, steel: 7 };
const P = PART;

/** Collects flat faces. Corners run counterclockwise, seen from outside. */
function solid() {
  const position = [], normal = [], part = [];
  const face = (corners, kind) => {
    const [a, b, c] = corners, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    for (let i = 1; i < corners.length - 1; i++) for (const p of [a, corners[i], corners[i + 1]]) { position.push(...p); normal.push(n[0] / l, n[1] / l, n[2] / l); part.push(kind); }
  };
  /** From one level rectangle up to another: [half width, back, front] at y0 and at y1. A box when both are alike. */
  const block = (y0, y1, [w0, b0, f0], [w1, b1, f1], side, { top = side, front = side, back = side, x = 0, floor = false } = {}) => {
    const q = (w, y, z) => [x + w, y, z];
    face([q(w0, y0, b0), q(w1, y1, b1), q(w1, y1, f1), q(w0, y0, f0)], side);
    face([q(-w0, y0, f0), q(-w1, y1, f1), q(-w1, y1, b1), q(-w0, y0, b0)], side);
    face([q(-w0, y0, f0), q(w0, y0, f0), q(w1, y1, f1), q(-w1, y1, f1)], front);
    face([q(w0, y0, b0), q(-w0, y0, b0), q(-w1, y1, b1), q(w1, y1, b1)], back);
    if (top !== null) face([q(-w1, y1, f1), q(w1, y1, f1), q(w1, y1, b1), q(-w1, y1, b1)], top);
    if (floor) face([q(-w0, y0, b0), q(w0, y0, b0), q(w0, y0, f0), q(-w0, y0, f0)], side);
  };
  const box = (x, w, y0, y1, b, f, kind, more) => block(y0, y1, [w, b, f], [w, b, f], kind, { x, ...more });
  const wheels = (half, r, zs, wide = .22) => { for (const z of zs) for (const s of [-1, 1]) wheel(s * (half - wide / 2 + .03), r, z, wide / 2); };
  /** Eight-sided, standing on the road */
  const wheel = (x, r, z, w = .05) => {
    const ring = Array.from({ length: 8 }, (_, i) => [r + r * Math.sin((i + .5) * Math.PI / 4), z + r * Math.cos((i + .5) * Math.PI / 4)]);
    face(ring.map(([y, c]) => [x + w, y, c]).reverse(), P.dark); face(ring.map(([y, c]) => [x - w, y, c]), P.dark);
    ring.forEach(([y, c], i) => { const [v, d] = ring[(i + 1) % 8]; face([[x - w, y, c], [x - w, v, d], [x + w, v, d], [x + w, y, c]].reverse(), P.dark); });
  };
  const lamps = (half, y, front, back, w = .2, h = .15) => { for (const s of [-1, 1]) {
    const x = s * (half - w / 2 - .06), a = x - w / 2, b = x + w / 2;
    // They stand out a hand's width, so from above there is something to see at night
    const f = front + .16, r = back - .14, t = y + h;
    face([[a, y, f], [b, y, f], [b, t, f], [a, t, f]], P.head); face([[a, t, f], [b, t, f], [b, t, front - .06], [a, t, front - .06]], P.head);
    face([[b, y, r], [a, y, r], [a, t, r], [b, t, r]], P.tail); face([[b, t, r], [a, t, r], [a, t, back + .06], [b, t, back + .06]], P.tail);
  } };
  const lamp = (y, z, way, w = .1) => face(way > 0 ? [[-w, y, z], [w, y, z], [w, y + w * 2, z], [-w, y + w * 2, z]] : [[w, y, z], [-w, y, z], [-w, y + w * 2, z], [w, y + w * 2, z]], way > 0 ? P.head : P.tail);
  /** Someone sitting: hips at y, leaning forward by `lean`. `hat` is a helmet, or hair and skin without one. */
  const rider = (y, z, lean, hat, cloth = P.second, legs = true) => {
    block(y, y + .56, [.16, z - .13, z + .12], [.21, z - .12 + lean, z + .12 + lean], cloth);
    const hz = z + lean * 1.25;
    block(y + .6, y + .88, [.1, hz - .11, hz + .12], [.11, hz - .12, hz + .1], hat === null ? P.skin : hat, { front: P.skin, top: hat === null ? P.dark : hat, back: hat === null ? P.dark : hat });
    for (const s of [-1, 1]) {
      block(y + .28, y + .46, [.045, z + .1 + lean, z + .5 + lean], [.045, z + .05 + lean, z + .42 + lean], cloth, { x: s * .24 });
      if (legs) block(y - .42, y + .1, [.07, z + .2, z + .38], [.08, z - .05, z + .36], P.dark, { x: s * .15 });
    }
  };
  return { face, block, box, wheel, wheels, lamps, lamp, rider, done: () => ({ position, normal, part }) };
}

const car = (L, W, H, hood, trunk, waist = .84) => () => {
  const s = solid(), l = L / 2, w = W / 2;
  s.block(.28, waist, [w, -l, l], [w * .97, -l + .05, l - .12], P.paint);
  s.block(waist, H - .07, [w * .93, -l + trunk, l - hood], [w * .76, -l + trunk + .42, l - hood - .72], P.glass, { top: null });
  s.block(H - .07, H, [w * .78, -l + trunk + .4, l - hood - .7], [w * .7, -l + trunk + .5, l - hood - .82], P.second);
  s.wheels(w, .32, [-l + .82, l - .86]); s.lamps(w, .56, l, -l, .4, .17);
  return s.done();
};
const coach = (L, W, H, { double = false, axle = 1.6 } = {}) => () => {
  const s = solid(), l = L / 2, w = W / 2, same = [w, -l, l];
  s.block(.3, 1.05, same, same, P.paint, { top: null });
  const band = double ? [[1.05, 1.9], [2.65, 3.5]] : [[1.05, H - .65]];
  let y = 1.05;
  for (const [a, b] of band) { if (a > y) s.block(y, a, same, same, P.paint, { top: null }); s.block(a, b, [w - .03, -l + .06, l - .02], [w - .03, -l + .06, l - .04], P.glass, { top: null }); y = b; }
  s.block(y, H, same, [w - .08, -l + .1, l - .1], P.paint, { top: P.second });
  s.wheels(w, .48, [-l + axle * 1.5, l - axle * 1.5], .3); s.lamps(w, .6, l, -l, .34, .2);
  return s.done();
};

export const SHAPES = {
  car: car(4.5, 1.8, 1.45, 1.0, .45),
  small: car(3.75, 1.66, 1.53, .55, .06),
  suv: car(4.6, 1.9, 1.74, .95, .05, .98),
  pickup() {
    const s = solid(), w = .93;
    s.block(.38, .98, [w, -2.6, 2.6], [w * .98, -2.58, 2.5], P.paint, { top: P.paint });
    s.block(.98, 1.68, [w * .93, -.55, 1.5], [w * .78, -.38, .75], P.glass, { top: null });
    s.block(1.68, 1.76, [w * .8, -.4, .78], [w * .74, -.34, .66], P.second);
    s.face([[-w * .84, .99, -.7], [w * .84, .99, -.7], [w * .84, .99, -2.48], [-w * .84, .99, -2.48]], P.dark);
    s.wheels(w, .38, [-1.65, 1.68]); s.lamps(w, .68, 2.6, -2.6, .32, .16);
    return s.done();
  },
  van() {
    const s = solid(), w = .97;
    s.block(.3, 1.05, [w, -2.5, 2.5], [w, -2.5, 2.34], P.paint, { top: null });
    s.block(1.05, 1.62, [w, -2.5, 2.34], [w * .95, -2.46, 1.62], P.glass, { top: null, back: P.paint });
    s.block(1.62, 2.05, [w * .95, -2.46, 1.62], [w * .88, -2.4, 1.3], P.paint, { top: P.second });
    s.wheels(w, .34, [-1.55, 1.55]); s.lamps(w, .62, 2.5, -2.5, .26, .2);
    return s.done();
  },
  /** A small truck with benches or a closed body: songthaew, jeepney, matatu, dala-dala */
  minibus: coach(6.2, 2.05, 2.6, { axle: .85 }),
  bus: coach(11.6, 2.5, 3.1),
  double: coach(10.8, 2.5, 4.35, { double: true }),
  truck() {
    const s = solid(), w = 1.12;
    s.block(.42, 1.35, [w, 1.9, 3.5], [w, 1.9, 3.46], P.paint, { top: null });
    s.block(1.35, 2.1, [w, 1.9, 3.46], [w * .94, 1.95, 3.15], P.glass, { top: P.paint, back: P.paint });
    s.box(0, w + .05, .85, 3.0, -3.6, 1.72, P.steel, { top: P.second });
    s.box(0, .5, .45, .85, -3.5, 1.9, P.dark);
    s.wheels(w, .45, [-2.35, 2.65], .28); s.lamps(w, .7, 3.5, -3.6, .26, .18);
    return s.done();
  },
  /** Tuk-tuk and auto-rickshaw: one wheel ahead, a canopy on thin posts, the driver in front */
  threewheeler() {
    const s = solid(), w = .64;
    s.block(.28, .82, [w, -1.35, .3], [w, -1.35, .2], P.paint, { top: P.dark });
    s.block(.3, 1.02, [.42, .3, 1.3], [.5, .55, 1.02], P.paint);
    s.block(1.02, 1.62, [.5, .98, 1.02], [.48, .7, .74], P.glass);
    s.block(.82, 1.3, [w * .94, -1.33, -1.12], [w * .9, -1.3, -1.16], P.dark);
    s.block(1.66, 1.8, [w + .03, -1.4, .84], [w * .84, -1.24, .66], P.second, { floor: true });
    for (const x of [-1, 1]) { s.box(x * (w - .03), .03, .82, 1.68, -1.3, -1.22, P.dark); s.box(x * (w - .05), .03, .82, 1.68, .1, .17, P.dark); }
    s.rider(.72, .12, .02, null, P.skin, false);
    s.wheels(w, .24, [-.9], .14); s.wheel(0, .24, .98, .07);
    s.lamp(.68, 1.33, 1, .1); s.lamp(.5, -1.38, -1, .1);
    return s.done();
  },
  motorcycle() {
    const s = solid();
    s.wheel(0, .29, .62, .06); s.wheel(0, .29, -.58, .07);
    s.block(.42, .74, [.11, -.82, .12], [.13, -.78, .02], P.paint, { top: P.dark });
    s.block(.3, .48, [.13, -.3, .42], [.1, -.3, .4], P.paint);
    s.block(.4, 1.04, [.16, .36, .52], [.1, .3, .42], P.paint);
    s.box(0, .33, 1.0, 1.05, .26, .33, P.dark);
    s.rider(.76, -.22, .1, P.paint);
    s.lamp(.84, .56, 1, .08); s.lamp(.6, -.85, -1, .07);
    return s.done();
  },
  bicycle() {
    const s = solid();
    for (const z of [.52, -.52]) s.wheel(0, .34, z, .02);
    s.block(.5, .58, [.025, -.5, .46], [.025, -.3, .4], P.paint);
    s.block(.3, .54, [.02, -.06, .06], [.02, -.3, -.2], P.paint);
    s.block(.54, .98, [.02, .4, .48], [.02, .34, .42], P.paint);
    s.box(0, .27, .98, 1.02, .28, .34, P.dark);
    s.rider(.88, -.2, .12, null);
    s.lamp(.72, .5, 1, .06); s.lamp(.56, -.56, -1, .05);
    return s.done();
  },
  cyclerickshaw() {
    const s = solid(), w = .5;
    s.wheel(0, .34, 1.1, .02); s.wheels(w + .06, .36, [-.55], .05);
    s.block(.56, .64, [.03, -.4, 1.02], [.03, -.4, .9], P.paint);
    s.block(.55, .88, [w, -.95, -.15], [w, -.98, -.2], P.paint, { top: P.dark });
    s.block(.88, 1.42, [w, -1.0, -.86], [w, -.98, -.84], P.second);
    s.block(1.42, 1.66, [w, -1.0, -.1], [w * .8, -.86, -.22], P.second, { floor: true });
    s.rider(.9, .42, .1, null);
    s.lamp(.78, 1.12, 1, .06); s.lamp(.6, -1.02, -1, .06);
    return s.done();
  },
};
/** How long and how wide each one is, in meters. */
export const SIZE = { car: [4.5, 1.8], small: [3.75, 1.66], suv: [4.6, 1.9], pickup: [5.2, 1.86], van: [5, 1.94], minibus: [6.2, 2.05], bus: [11.6, 2.5], double: [10.8, 2.5], truck: [7.1, 2.3], threewheeler: [2.75, 1.34], motorcycle: [1.9, .7], bicycle: [1.72, .6], cyclerickshaw: [2.5, 1.15] };
