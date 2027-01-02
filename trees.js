// Real trees in every detailed city and every town made here. OpenCities draws fine trees but knows only some of them:
// the Battery in New York had 60. tree-finder.js reads where they stand, and here they are planted into the city's own
// scene with its own trunks, leaves and shade, so light, wind, seasons and snow treat them alike. They come after the city
// has opened, nearest first, and follow the eye. Without them the city stays as it was.
const SIDE = 2 ** 16, METERS = 111320, RAD = Math.PI / 180;
const scenes = new Set();
let worker = null, turn = 0;
const waiting = new Map();

/** Has to run before the first city is made: three.js tells its developer tools of each scene it makes. */
export function watchScenes() {
  const tools = window.__THREE_DEVTOOLS__ ??= new EventTarget();
  if (tools.sw) return;
  tools.sw = true;
  tools.addEventListener("observe", ({ detail: scene }) => {
    if (!scene?.isScene) return;
    const one = { scene: new WeakRef(scene), canvas: null, each: null };
    scene.onBeforeRender = (renderer, _, camera) => { one.canvas = renderer.domElement; one.each?.(camera); };
    scenes.add(one);
    for (const s of scenes) if (!s.scene.deref()) scenes.delete(s);
  });
}

function send(job, hand = []) {
  if (!worker) {
    worker = new Worker("./tree-finder.js?v=2028.70");
    worker.onmessage = ({ data }) => { waiting.get(data.turn)?.(data); waiting.delete(data.turn); };
    worker.onerror = () => { for (const done of waiting.values()) done({ error: "No finder" }); waiting.clear(); worker = null; };
  }
  worker.postMessage(job, hand);
}
const ask = (job) => new Promise((done) => { waiting.set(++turn, done); send({ ...job, turn }); });

const isTree = (m) => m.isMesh && m.geometry?.attributes?.aTree && m.geometry.isInstancedBufferGeometry;
/** What a city plants with: each shape close by, the one shape for far away, and the shade. */
function kitOf(scene) {
  const near = new Map(), kit = { near, far: null, shade: null, all: [] };
  for (const m of scene.children) {
    if (!isTree(m) || m.userData.sw) continue;
    const simple = m.material.uniforms?.uSimple?.value, first = Math.floor(m.geometry.attributes.aTree.array[2] / 100);
    if (simple === undefined) kit.shade ??= m;
    else if (simple) { if (!kit.far || first < 2) kit.far = m; kit.all.push(m); }
    else if (!near.has(first < 2 ? 0 : first)) near.set(first < 2 ? 0 : first, m);
  }
  return near.size && kit.far ? kit : null;
}

/** Keeps the trees of one city. `look` tells where the eye rests, `redraw` asks for a picture, `credit` names the map once. */
export function keepTrees(canvas, { id, center, map, squares, guessed, kept }, { redraw, credit, signal }) {
  const phone = Math.min(screen.width, screen.height) < 600, REACH = phone ? 750 : 1800, [near, most, shade] = phone ? [320, 2400, 700] : [650, 4200, 1800];
  const plots = new Map(), kx = METERS * Math.cos(center[0] * RAD);
  let one = null, kit = null, started = null, at = null, busy = 0;
  const nearest = (a, b) => a.priority - b.priority;
  const ready = () => started ??= (async () => {
    // Poll promptly during startup, backing off while the scene is absent.
    // Wait for both detail levels and a quiet interval before taking the census.
    const deadline = performance.now() + 18000;
    let delay = 32, count = -1;
    while (!signal.aborted && performance.now() < deadline) {
      one ??= [...scenes].find(s => s.canvas === canvas && s.scene.deref()?.children.some(isTree));
      const scene = one?.scene.deref();
      if (scene) {
        if (scene.children.length === count && (kit = kitOf(scene))) break;
        count = scene.children.length;
        delay = 96;
      }
      await new Promise(done => setTimeout(done, delay));
      delay = Math.min(320, delay * 2);
    }
    if (!kit || signal.aborted) return false;
    const stood = [];
    if (!guessed) for (const m of kit.all) { const a = m.geometry.attributes.aTree.array; for (let i = 0; i < a.length; i += 4) stood.push(a[i], a[i + 1], a[i + 2]); }
    const list = new Float32Array(stood);
    send({ city: id, stood: list }, [list.buffer]);
    one.each = (camera) => {
      const { x, y, z } = camera.position;
      for (const p of plots.values()) {
        if (!p.meshes?.length) continue;
        const [a, b, c] = p.middle, d2 = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2;
        for (const m of p.meshes) {
          const { part } = m.userData;
          m.visible = part === "near" ? d2 < near * near : part === "far" ? d2 >= near * near && d2 < most * most : d2 < shade * shade;
        }
      }
    };
    return true;
  })();

  // All arriving plots share one animation clock and one camera redraw.
  const growing = new Map();
  function grow() {
    if (signal.aborted) return;
    const now = performance.now();
    for (const [plot, { start, grown }] of growing) {
      const t = Math.min(1, (now - start) / 900);
      grown.value = 1 - (1 - t) ** 3;
      if (t < 1) continue;
      for (const m of plot.meshes) {
        const own = m.material;
        m.material = m.userData.settled;
        own.dispose();
      }
      growing.delete(plot);
    }
    redraw(growing.size > 0);
    if (growing.size) requestAnimationFrame(grow);
  }

  function plant(plot, trees) {
    const scene = one?.scene.deref(), count = trees.length / 7;
    if (!scene || !count) return [];
    const Many = kit.far.geometry.constructor, Each = kit.far.geometry.attributes.aTree.constructor, Ball = kit.far.geometry.boundingSphere.constructor;
    const groups = new Map(), heights = [];
    for (let i = 0; i < count; i++) {
      let shape = Math.floor(trees[i * 7 + 2] / 100);
      if (!kit.near.has(shape < 2 ? 0 : shape)) { trees[i * 7 + 2] -= 100 * shape; shape = 0; }
      const key = shape < 2 ? kit.near.has(0) ? 0 : [...kit.near.keys()][0] : shape;
      if (shape < 2 && key) trees[i * 7 + 2] += 100 * (key - shape);
      groups.has(key) ? groups.get(key).push(i) : groups.set(key, [i]);
      heights.push(trees[i * 7 + 4]);
    }
    const middle = plot.middle = [plot.x, heights.reduce((a, b) => a + b, 0) / count + 8, plot.z], grown = { value: 0 }, meshes = [];
    const ball = new Ball(kit.far.geometry.boundingSphere.center.clone().set(...middle), plot.wide * .72 + (Math.max(...heights) - Math.min(...heights)) / 2 + 30);
    const shape = (model, list) => {
      const g = new Many(), spots = new Float32Array(list.length * 4), feet = new Float32Array(list.length * 3);
      for (const name of ["position", "normal", "aLeaf"]) g.setAttribute(name, model.geometry.attributes[name].clone());
      g.setIndex(model.geometry.index.clone());
      list.forEach((i, k) => { spots.set(trees.subarray(i * 7, i * 7 + 4), k * 4); feet.set(trees.subarray(i * 7 + 4, i * 7 + 7), k * 3); });
      g.setAttribute("aTree", new Each(spots, 4)); g.setAttribute("aGround", new Each(feet, 3));
      g.instanceCount = list.length; g.boundingSphere = ball;
      if (Number.isFinite(model.geometry.drawRange.count)) g.setDrawRange(0, model.geometry.drawRange.count);
      return g;
    };
    const show = (model, g, part) => {
      // The same material, but these grow by themselves
      const { uniforms } = model.material;
      model.material.uniforms = {}; // they are shared, not copied
      const material = model.material.clone();
      model.material.uniforms = uniforms;
      material.uniforms = { ...uniforms, uGrown: grown };
      const m = new model.constructor(g, material);
      m.renderOrder = model.renderOrder; m.userData = { ...model.userData, sw: true, part, settled: model.material }; m.visible = false;
      scene.add(m); meshes.push(m);
    };
    for (const [key, list] of groups) show(kit.near.get(key), shape(kit.near.get(key), list), "near");
    const indices = Array.from({ length: count }, (_, i) => i), all = shape(kit.far, indices);
    show(kit.far, all, "far");
    // On a steep slope the light runs along the ground, and a flat shade would stretch up into the sky
    const level = kit.shade && indices.filter(i => trees[i * 7 + 5] ** 2 + trees[i * 7 + 6] ** 2 < .16);
    if (kit.shade && level.length) show(kit.shade, level.length === count ? all : shape(kit.far, level), "shade");
    if (!growing.size) requestAnimationFrame(grow);
    growing.set(plot, { start: performance.now(), grown });
    return meshes;
  }
  /** A town made here only guessed where its trees stand. Where they are known, the guesses go. */
  const clear = ({ x, z, wide }) => {
    for (const m of one.scene.deref()?.children ?? []) if (isTree(m) && !m.userData.sw) {
      const a = m.geometry.attributes.aTree;
      let gone = false;
      for (let i = 0; i < a.array.length; i += 4) if (Math.abs(a.array[i] - x) <= wide / 2 && Math.abs(a.array[i + 1] - z) <= wide / 2 && a.array[i + 2] % 100 > .01) { a.array[i + 2] = Math.floor(a.array[i + 2] / 100) * 100 + .001; gone = true; }
      if (gone) a.needsUpdate = true;
    }
  };
  const drop = (key, plot) => {
    const scene = one?.scene.deref();
    growing.delete(plot);
    for (const m of plot.meshes ?? []) {
      scene?.remove(m);
      if (m.material !== m.userData.settled) m.material.dispose();
      m.geometry.dispose();
    }
    plots.delete(key);
  };
  signal.addEventListener("abort", () => { for (const [key, plot] of [...plots]) drop(key, plot); }, { once: true });

  async function work() {
    if (!await ready()) return;
    while (busy < (phone ? 4 : 8) && !signal.aborted) {
      let next;
      for (const p of plots.values()) if (!p.asked && (!next || p.priority < next.priority)) next = p;
      if (!next) return;
      next.asked = true; busy++;
      ask({ city: id, x: next.i, y: next.j }).then(({ trees, error }) => {
        busy--;
        if (signal.aborted || plots.get(next.key) !== next) return;
        if (error) { if ((next.tries = (next.tries ?? 0) + 1) < 3) setTimeout(() => { next.asked = false; work(); }, 1500 * next.tries); return; }
        if (guessed) clear(next);
        next.meshes = plant(next, trees);
        if (trees.length) credit();
        work();
      });
    }
  }
  return {
    look([lat, lng], angle) {
      if (navigator.connection?.saveData || typeof DecompressionStream !== "function" || typeof OffscreenCanvas !== "function" || !map) return;
      const x = (lng + 180) / 360 * SIDE, y = (1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2 * SIDE, wide = 360 / SIDE * kx, reach = REACH / wide;
      at = [(lng - center[1]) * kx, -(lat - center[0]) * METERS];
      const latOf = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / SIDE))) / RAD;
      for (let i = Math.floor(x - reach); i <= x + reach; i++) for (let j = Math.floor(y - reach); j <= y + reach; j++) {
        const key = `${i},${j}`, px = ((i + .5) / SIDE * 360 - 180 - center[1]) * kx, pz = -(latOf(j + .5) - center[0]) * METERS;
        if (plots.has(key) || Math.hypot(px - at[0], pz - at[1]) > REACH) continue;
        plots.set(key, { key, i, j, x: px, z: pz, wide, middle: [px, 0, pz] });
      }
      // Gaze angle is the negative compass bearing, and world z runs south.
      // Rank once per look. A nearer plot still wins over a distant one ahead.
      const dx = Number.isFinite(angle) ? -Math.sin(angle) : 0;
      const dz = Number.isFinite(angle) ? -Math.cos(angle) : 0;
      for (const p of plots.values()) if (!p.asked) {
        const east = p.x - at[0], south = p.z - at[1];
        p.priority = Math.hypot(east, south) - 0.32 * (east * dx + south * dz);
      }
      const first = [...plots.values()].filter((p) => !p.asked).sort(nearest).slice(0, 12);
      if (first.length) send({ early: { id, center, url: map, homes: squares, kept, plots: first.map((p) => [p.i, p.j]), sparse: phone } });
      // What lies far behind makes room
      for (const [key, p] of plots) if (Math.hypot(p.x - at[0], p.z - at[1]) > REACH * 2.6 && !guessed) drop(key, p);
      work().catch(() => {});
    },
  };
}
