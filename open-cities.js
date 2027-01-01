import { orbitFromGaze } from "./landmark-camera.js?v=2027.19";
// OpenCities (opencities.dev): real cities in fine detail, made by many hands. Where it has a spot, the
// 3D view opens there. Code MIT, data ODbL: the credit in the corner of its map has to stay readable.
const SITE = "https://opencities.dev";
const EDGE = 250; // meters: this close to the end of its map there is too little around a spot

let places = null, kit = null;
const listed = () => places ??= fetch("./data/open-cities.json", { signal: AbortSignal.timeout(3500) })
  .then(r => {
    if (!r.ok) throw new Error("City index unavailable");
    return r.json();
  })
  .catch(() => { places = null; return []; });

function loadKit() {
  return kit ??= import(`${SITE}/opencities.js`).catch(error => { kit = null; throw error; });
}

let warm = null;
let backdrop = null;

// Keep only the camera and height hints from the manifest we already load.
// A missing or slow manifest must not delay opening the city.
function readScene(id, opts) {
  const result = fetch(`${SITE}/places/${id}/place.json`, opts).then(r => {
    if (!r.ok) throw new Error("City metadata unavailable");
    return r.json();
  });
  const entry = backdrop = { id, scene: result.then(({ view, squares }) => ({
    view, squares: { spots: (squares?.spots || []).map(({ key, high }) => ({ key, high })) },
  })).catch(() => {
    if (backdrop === entry) backdrop = null;
    return null;
  }) };
  return result;
}

export function cityBackdrop(id) {
  if (backdrop?.id !== id) readScene(id, { signal: AbortSignal.timeout(3500) }).catch(() => {});
  return backdrop.scene;
}

// Read the current release manifest. Only prefetch immutable base geometry
// from the map provider. The live renderer chooses its own street squares.
export function baseAsset(manifest, id) {
  const { files, squares } = manifest;
  if (!files || !squares || !/^[a-zA-Z0-9_-]+$/.test(squares.made)) return null;
  const base = new URL(files);
  if (base.origin !== "https://maps.opencities.dev" || !base.pathname.startsWith("/" + id + "/")) return null;
  return `${files}/squares/${squares.made}/${squares.packed ? "base-packed" : "base"}.json`;
}

export async function prepareDetailed(at) {
  let place;
  if (at.hint) {
    const hits = (await listed()).filter(([, name]) => name === at.hint);
    if (hits.length === 1) place = { id: hits[0][0] };
  } else {
    place = await detailedAt(at);
  }
  if (!place) return false;
  const { id } = place;
  if (warm?.id === id && performance.now() - warm.since < 120000) return true;
  warm?.controller.abort();
  const controller = new AbortController();
  const entry = warm = { id, controller, since: performance.now() };
  const timeout = setTimeout(() => controller.abort(), 12000);
  const opts = { priority: "low", signal: controller.signal };
  loadKit().catch(() => {});
  try {
    const url = baseAsset(await readScene(id, opts), id);
    if (url) {
      const base = await fetch(url, opts);
      if (!base.ok) throw new Error("City base unavailable");
      await base.arrayBuffer();
    }
  } catch {
    if (warm === entry) warm = null;
  } finally { clearTimeout(timeout); }
  return true;
}

const RAD = Math.PI / 180;
// How far inside a place's square a spot is, in meters. Below zero is outside.
const inside = ([, , lat, lng, reach], at) => reach - 111195 * Math.max(Math.abs(at.lat - lat), Math.abs(at.lng - lng) * Math.cos(lat * RAD));

/** The place on OpenCities that has this spot, { id, name }, or null. */
export async function detailedAt(at) {
  const best = (await listed()).map((p) => [inside(p, at), p]).filter(([m]) => m > EDGE).sort((a, b) => b[0] - a[0])[0];
  return best ? { id: best[1][0], name: best[1][1], reach: best[1][4] } : null;
}

/** How high the sun stands at a moment, in degrees, and whether it is still rising. */
export function sunAt(date, { lat, lng }) {
  const days = date / 864e5 - 10957.5, g = (357.529 + 0.98560028 * days) * RAD, q = 280.459 + 0.98564736 * days;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, tilt = 23.439 * RAD;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(l)), ra = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
  const hour = (((18.697374558 + 24.06570982441908 * days) * 15 + lng) * RAD - ra) % (2 * Math.PI);
  return { height: Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(hour)) / RAD, rising: Math.sin(hour) < 0 };
}
export function lightAt(date, at) {
  const { height, rising } = sunAt(date, at);
  return height < -4 ? "night" : height < 9 ? (rising ? "sunrise" : "sunset") : height < 35 && !rising ? "afternoon" : "noon";
}

/** Opens a place inside `box`. Gives { id, goTo, mark, environment, close }, or fails after 12 seconds. */
export async function openDetailed(box, place, { camera, label, onPick, onCredit, signal }) {
  if (warm && warm.id !== place.id) warm.controller.abort();
  const holder = document.createElement("div");
  holder.className = "sw-detailed";
  holder.style.cssText = "position:absolute;inset:0";
  box.append(holder);
  let remove = null, light = "", sky, timer, abort;
  const close = () => { try { remove?.(); } finally { holder.remove(); } };
  try {
    const city = await new Promise((ready, fail) => {
      let stopped = false;
      const stop = error => { stopped = true; fail(error); };
      abort = () => stop(new DOMException("Flight cancelled", "AbortError"));
      if (signal?.aborted) return abort();
      signal?.addEventListener("abort", abort, { once: true });
      // Include the dynamic import in the deadline, not only mesh construction.
      timer = setTimeout(() => stop(new Error("OpenCities took too long")), 12000);
      loadKit().then(({ mountCity }) => {
        if (stopped) return;
        remove = mountCity(holder, {
          place: place.id, label, onReady: ready, onError: fail, onPick,
          camera,
        });
      }).catch(fail);
    });
    // Its credit has to stay readable, so whoever puts controls over the map hears how tall it is
    const credit = holder.querySelector('a[href*="opencities"]')?.parentElement;
    const watch = credit && new ResizeObserver(() => onCredit?.(credit.offsetHeight));
    watch?.observe(credit);
    let height = camera.height;
    return {
      id: place.id,
      setCamera: city.setCamera && (pose => { height = pose.height; city.setCamera(pose); }),
      getCamera: city.gaze && (() => ({ ...orbitFromGaze(city.gaze().cam), height })),
      goTo: (to, meters) => city.goTo([to.lat, to.lng], meters),
      mark(name, to) {
        // point() also changes the orbit goal. Keep the pin but restore both
        // the live eye and its goal, including any drag during a slow lookup.
        if (!city.point || !city.gaze || !city.adopt) return;
        const previous = city.gaze();
        city.point(name, [to.lat, to.lng], previous.goal.distance);
        city.adopt(previous);
      },
      environment(date, spot, weather) {
        const now = lightAt(date, spot), falling = { rainy: "rain", snowy: "snow" }[weather] ?? null;
        if (now !== light) city.time(light = now);
        if (falling !== sky) city.weather(sky = falling);
      },
      close,
    };
  } catch (error) { close(); throw error; }
  finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
