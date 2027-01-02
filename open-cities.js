import { count, took } from "./measure.js?v=2028.86";
import { groundShapes } from "./drawn-ground.js?v=2028.78";
import { groundPhoto, layGround, layShapes } from "./ground.js?v=2028.78";
import { keepTrees, watchScenes } from "./trees.js?v=2028.76";
import { keepTraffic } from "./traffic.js?v=2028.78";
import { fillAir, watchCanvases } from "./air.js?v=2028.78";
import { HOME, listen, liveAt, liveShapes } from "./live-city.js?v=2028.78";
import { prepareLandmarkIndex, treeless } from "./landmark-models.js?v=2028.62";
import { orbitFromGaze } from "./landmark-camera.js?v=2028.57";
// OpenCities (opencities.dev): real cities in fine detail, made by many hands. Where it has a spot, the
// 3D view opens there. Code MIT, data ODbL: the credit in the corner of its map has to stay readable.
const SITE = "https://opencities.dev";
const EDGE = 250; // meters: this close to the end of its map there is too little around a spot

listen(); // our own landmarks join the cities as they come in
const coverage = /* @coverage */ null;
let places = coverage && Promise.resolve(coverage), kit = null;
const homeOf = (id) => id.includes("/live_") ? HOME : `${SITE}/places`;
const listed = () => places ??= fetch("./data/open-cities.json", { signal: AbortSignal.timeout(3500) }).then(r => {
  if (!r.ok) throw new Error("City index unavailable");
  return r.json();
}).catch(() => { places = null; return []; });

function loadKit() {
  watchCanvases();
  watchScenes();
  return kit ??= import(`${SITE}/opencities.js`).catch(error => { kit = null; throw error; });
}

let warm = null;
const backdrops = new Map();

// Start immutable terrain while the renderer and custom models download.
// Let the browser match the exact URL and enforce the viewer's fetch policy.
function preloadBase(manifest, id) {
  if (typeof document === "undefined" || navigator.connection?.saveData || warm?.id === id) return;
  const href = baseAsset(manifest, id);
  if (!href) return;
  const link = Object.assign(document.createElement("link"), {
    rel: "preload", as: "fetch", crossOrigin: "anonymous", href,
  });
  document.head.append(link);
  setTimeout(() => link.remove(), 12000);
}

// Keep only the camera and height hints from the manifest we already load.
// A missing or slow manifest must not delay opening the city.
function readScene(id, opts) {
  const result = fetch(`${homeOf(id)}/${id}/place.json`, { ...opts, cache: "no-cache", swBackdrop: true, swBase: preloadBase }).then(r => {
    if (!r.ok) throw new Error("City metadata unavailable");
    return r.json();
  });
  const entry = { id, scene: result.then(({ kind, view, squares, center, photos, photoSpots, files, look, style }) => ({
    kind, view, ground: { id, center, photos, sharpest: photoSpots?.near, look, style, map: liveShapes(id) ?? baseAsset({ files, squares }, id), homes: homesOf({ files, squares }, id) }, squares: { spots: (squares?.spots || []).map(({ key, high }) => ({ key, high })) },
  })).catch(() => {
    if (backdrops.get(id) === entry) backdrops.delete(id);
    return null;
  }) };
  backdrops.set(id, entry);
  if (backdrops.size > 4) backdrops.delete(backdrops.keys().next().value);
  return result;
}

export function cityBackdrop(id) {
  if (!backdrops.has(id)) readScene(id, { signal: AbortSignal.timeout(3500) }).catch(() => {});
  return backdrops.get(id).scene;
}

// Read the current release manifest. Only prefetch immutable base geometry
// from the map provider. The live renderer chooses its own street squares.
export function baseAsset(manifest, id) {
  const { files, squares } = manifest;
  if (!files || !squares || !/^[a-zA-Z0-9_-]+$/.test(squares.made)) return null;
  const base = new URL(files);
  if (base.origin !== "https://maps.opencities.dev" || !base.pathname.startsWith("/" + id + "/")) return null;
  return `${files}/squares/${squares.made}/${squares.floorSteps ? "base-steps" : squares.packed ? "base-packed" : "base"}.json`;
}

// The files with a city's buildings, each with the box it covers
const homesOf = (manifest, id) => baseAsset(manifest, id) ? (manifest.squares.spots ?? []).filter(({ key, box }) => box && /^[\w-]+$/.test(key))
  .map(({ key, box, steps, packed }) => ({ box, url: `${manifest.files}/squares/${manifest.squares.made}/${key}${steps ? "-steps" : packed ? "-packed" : ""}.json` })) : [];

export async function prepareDetailed(at) {
  // Leave the network and memory budget to the foreground on phones.
  if (typeof navigator !== "undefined" && (navigator.connection?.saveData ||
      (navigator.deviceMemory ?? 8) <= 4 || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent))) return false;
  let place;
  if (at.hint) {
    const hits = (await listed()).filter(([, name]) => name === at.hint);
    if (hits.length === 1) place = { id: hits[0][0] };
  } else {
    place = await detailedAt(at, false);
  }
  if (!place) return false;
  return warmPlace(place.id);
}

async function warmPlace(id) {
  if (warm?.id === id && performance.now() - warm.since < 120000) return true;
  warm?.controller.abort();
  const controller = new AbortController();
  const entry = warm = { id, controller, since: performance.now() };
  const timeout = setTimeout(() => controller.abort(), 12000);
  const opts = { priority: "low", signal: controller.signal };

  try {
    // A speculative fetch must never own the opening promise or alter the renderer.
    const response = await fetch(homeOf(id) + "/" + id + "/place.json", { ...opts, swPassive: true });
    if (!response.ok) throw new Error("No manifest");
    const url = baseAsset(await response.json(), id);
    entry.validated = true;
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

// Resolve the same coverage as detailedAt, without building an unlisted city.
export async function beginHosted(at) {
  const place = await detailedAt(at, false);
  if (!place || document.hidden) return;
  loadKit().catch(() => {});
  cityBackdrop(place.id).catch(() => {});
}

/** The place on OpenCities that has this spot, { id, name }, or null. */
export async function detailedAt(at, opening = true) {
  // Both the hosted and live paths need the renderer. Overlap its module
  // graph with the coordinate lookup and the landmark model index.
  if (opening && typeof window !== "undefined") {
    loadKit().catch(() => {});
    prepareLandmarkIndex().catch(() => {});
  }
  const best = (await listed()).map((p) => [inside(p, at), p]).filter(([m]) => m > EDGE).sort((a, b) => b[0] - a[0])[0];
  if (best) {
    const [id, name, lat, lng, reach] = best[1];
    if (opening && typeof window !== "undefined") {
      if (warm && !warm.validated) { warm.controller.abort(); warm = null; }
      cityBackdrop(id).catch(() => {});
    }
    return { id, name, lat, lng, reach };
  }
  if (!opening) return null;
  // Elsewhere the city is made here, from the open map. The nearest city says which country's building colors fit.
  let country = "xx", least = Infinity;
  for (const [id, , lat, lng] of await listed()) {
    const far = Math.hypot(lat - at.lat, (lng - at.lng) * Math.cos(lat * RAD));
    if (far < least) { least = far; country = id.split("/")[0]; }
  }
  // A specific landmark was opened (a building, a site, a named venue), not a city or a district: build it even where
  // its streets run short of houses, since the flat regional fallback serves a stadium or a monument worst of all.
  const named = at.coordPrecision ? !["city", "district", "region", "country"].includes(at.coordPrecision) : Boolean(at.building || at.venue);
  return liveAt({ lat: at.lat, lng: at.lng, name: at.name || at.city || "", country, force: named });
}

/** How high the sun stands at a moment, in degrees, and whether it is still rising. */
export function sunAt(date, { lat, lng }) {
  const days = date / 864e5 - 10957.5, g = (357.529 + 0.98560028 * days) * RAD, q = 280.459 + 0.98564736 * days;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, tilt = 23.439 * RAD;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(l)), ra = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
  const hour = (((18.697374558 + 24.06570982441908 * days) * 15 + lng) * RAD - ra) % (2 * Math.PI);
  return {
    height: Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(hour)) / RAD, rising: Math.sin(hour) < 0,
  };
}
// One parked renderer, only for an explicit selection. Cancel on another
// city, tab hide or inactivity. Never pin a running render loop off screen.
let staged = null;
function discard(entry) {
  if (staged === entry) staged = null;
  clearTimeout(entry.timer);
  entry.controller.abort();
  entry.scene?.close();
  entry.box.remove();
}

export function cancelStagedCity() {
  if (staged) discard(staged);
}

export function stageDetailed(place, camera) {
  if (staged?.id === place.id) return;
  if (staged) discard(staged);
  const box = document.createElement("div");
  box.inert = true;
  box.style.cssText = "position:fixed;inset:0;visibility:hidden;pointer-events:none";
  document.body.append(box);
  const controller = new AbortController();
  const entry = staged = { box, id: place.id, controller };
  const stop = () => { if (staged === entry) discard(entry); };
  entry.timer = setTimeout(stop, 30000);
  document.addEventListener("visibilitychange", stop, { once: true, signal: controller.signal });
  cityBackdrop(place.id);
  entry.ready = mountDetailed(box, place, {
    camera, label: place.name + " in 3D", signal: controller.signal,
  }).then(scene => {
    entry.scene = scene;
    if (controller.signal.aborted) { scene.close(); return null; }
    // Let the provider present its first frame and begin street streaming.
    // A click during this pair of frames already owns the renderer.
    if (staged === entry) requestAnimationFrame(() => requestAnimationFrame(() => {
      if (staged === entry && !scene.park()) stop();
    }));
    return scene;
  }).catch(() => { stop(); return null; });
}

export async function openDetailed(box, place, options) {
  if (staged && staged.id !== place.id) discard(staged);
  const entry = staged;
  if (!entry) return mountDetailed(box, place, options);
  staged = null;
  clearTimeout(entry.timer);
  const cancel = () => discard(entry);
  const { signal } = options;
  if (signal?.aborted) cancel();
  else signal?.addEventListener("abort", cancel, { once: true });
  try {
    const scene = await entry.ready;
    if (signal?.aborted) throw new DOMException("Flight cancelled", "AbortError");
    if (!scene?.attach(box, options)) {
      discard(entry);
      return mountDetailed(box, place, options);
    }
    return scene;
  } catch (error) {
    discard(entry);
    if (signal?.aborted) throw error;
    return mountDetailed(box, place, options);
  } finally {
    signal?.removeEventListener("abort", cancel);
    entry.controller.abort();
    entry.box.remove();
  }
}

// Keep the subject photo fixed. Shift only the streamed tree and ground plots
// into the strip between the camera and subject, using the same plot count.
export function foreground({at, distance, rise, facing}) {
  const step = Math.min(3200, Math.max(0, distance * Math.cos(rise) - 700) * .85);
  if (!(distance > 1200 && step > 0 && Number.isFinite(facing))) return at;
  return [at[0] - Math.cos(facing * RAD) * step / 111320,
    at[1] - Math.sin(facing * RAD) * step / (111320 * Math.max(.01, Math.cos(at[0] * RAD)))];
}

async function mountDetailed(box, place, { camera, label, onPick, onCredit, signal }) {
  if (warm && warm.id !== place.id) warm.controller.abort();
  const holder = document.createElement("div");
  holder.className = "sw-detailed";
  holder.style.cssText = "position:absolute;inset:0";
  box.append(holder);
  const leaving = new AbortController();
  // The sharp photo of its ground is fetched while the city is built
  const photoAt = ([lat, lng]) => cityBackdrop(place.id).then((scene) => scene && groundPhoto(scene.ground, { lat, lng }, leaving.signal));
  const photo = photoAt(camera.at);
  photo.catch(() => {});
  let remove = null, sky = "", turn = 0, looking, timer, abort, watch, waiting;
  const close = () => {
    clearTimeout(looking);
    clearTimeout(waiting);
    leaving.abort();
    try { watch?.disconnect(); remove?.(); }
    finally { remove = null; holder.remove(); }
  };
  try {
    const began = performance.now();
    const city = await new Promise((ready, fail) => {
      let stopped = false;
      const stop = error => { stopped = true; if (!signal?.aborted) count("map", "3D city failed"); fail(error); };
      abort = () => stop(new DOMException("Flight cancelled", "AbortError"));
      if (signal?.aborted) return abort();
      signal?.addEventListener("abort", abort, { once: true });
      // Include the dynamic import in the deadline, not only mesh construction.
      timer = setTimeout(() => stop(new Error("OpenCities took too long")), 12000);
      loadKit().then(({ mountCity }) => {
        if (stopped) return;
        remove = mountCity(holder, {
          // Allow the provider to use a manifest we just revalidated.
          preloaded: warm?.id === place.id && warm.validated && performance.now() - warm.since < 120000,
          base: homeOf(place.id), place: place.id, label, onReady: ready, onError: fail, onPick: item => onPick?.(item),
          camera,
        });
      }).catch(fail);
    });
    // Its credit has to stay readable, so whoever puts controls over the map hears how tall it is
    const credit = holder.querySelector('a[href*="opencities"]')?.parentElement;
    watch = credit && new ResizeObserver(() => onCredit?.(credit.offsetHeight));
    watch?.observe(credit);
    count("map", "3D city shown"); took("map shown", performance.now() - began);
    let height = camera.height, dotted = null;
    let still = false, near = camera.at, focus = foreground(camera);
    const rest = (on) => { still = on; city.rest?.(on); };
    // A map that rests, or that is out of sight, does not notice that its box grew, and its small picture would be stretched.
    // So once it is seen and its picture does not fit, it wakes until it does.
    let fitting = 0;
    const fits = () => { const c = holder.querySelector("canvas"); return !c?.clientWidth || Math.abs(c.width - c.clientWidth * Math.min(devicePixelRatio, 2)) < 3 && Math.abs(c.height - c.clientHeight * Math.min(devicePixelRatio, 2)) < 3; };
    const fit = () => {
      if (!still || fits()) return;
      clearInterval(fitting); city.rest?.(false);
      let tries = 0;
      fitting = setInterval(() => {
        if (!fits() && ++tries < 20) return;
        clearInterval(fitting);
        setTimeout(() => { if (still) city.rest?.(true); }, 300); // one more moment, for the sharp picture to be drawn
      }, 150);
    };
    const size = new ResizeObserver(fit), seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) fit(); });
    size.observe(holder); seen.observe(holder);
    leaving.signal.addEventListener("abort", () => { clearInterval(fitting); size.disconnect(); seen.disconnect(); }, { once: true });
    const name = (text, href) => {
      if (credit && ![...credit.querySelectorAll("a")].some((a) => a.textContent === text)) credit.append(" ", Object.assign(document.createElement("a"), { href, textContent: text }));
    };
    // The sharp ground fades in once the city stands. A small preview that already rests is woken for it.
    const sharpen = async (coming) => {
      const mine = near, [photo, scene] = await Promise.all([coming, cityBackdrop(place.id)]);
      if (!photo || mine !== near || leaving.signal.aborted) return;
      name(photo.name, photo.href);
      await layGround(holder.querySelector("canvas"), {
        photo, center: scene.ground.center,
        redraw: (going) => { if (still) city.rest?.(!going); if (city.gaze) city.adopt?.(city.gaze()); },
      });
    };
    // Another place in the same city gets its own ground, once the camera has come to it
    const moved = (pose) => {
      const { at } = pose;
      clearTimeout(waiting);
      waiting = setTimeout(() => {
        focus = foreground(pose);
        plant(focus);
        draw(focus).catch(() => {});
        if (Math.hypot(at[0] - near[0], at[1] - near[1]) * 111320 > 60) {
          near = at;
          sharpen(photoAt(at)).catch(() => {});
        }
      }, 400);
    };
    sharpen(photo).catch(() => {});
    // The drawn ground follows the eye: once it has come to rest away from the last spot, the shapes are painted again there
    let drawn = null;
    const redraw = (going) => { if (still) city.rest?.(!going); if (city.gaze) city.adopt?.(city.gaze()); };
    const draw = async ([lat, lng]) => {
      if (drawn && Math.hypot(lat - drawn[0], (lng - drawn[1]) * Math.cos(lat * RAD)) * 111320 < 90) return;
      const mine = drawn = [lat, lng], scene = await cityBackdrop(place.id), shapes = scene && await groundShapes(scene.ground, { lat, lng });
      if (!shapes || mine !== drawn || leaving.signal.aborted) return;
      await layShapes(holder.querySelector("canvas"), shapes, redraw);
    };
    draw(focus).catch(() => {});
    // Its trees, where the map of the world's trees knows more of them than the city does
    let trees = null;
    const plant = (at) => trees?.look(at);
    cityBackdrop(place.id).then(async (scene) => {
      const kept = scene && await treeless(scene.ground.center).catch(() => []); // a landmark of our own keeps its ground
      if (!scene || leaving.signal.aborted) return;
      const { center, map, homes } = scene.ground;
      trees = keepTrees(holder.querySelector("canvas"), { id: place.id, center, map, squares: homes, guessed: place.id.includes("/live_"), kept }, { redraw, signal: leaving.signal, credit: () => name("Meta & WRI CC BY 4.0", "https://registry.opendata.aws/dataforgood-fb-forestsv2/") });
      plant(focus);
    }).catch(() => {});
    // What drives through it
    const list = city.traffic?.(place.id), [home] = place.id.split("/");
    let traffic = null, told = null;
    if (list?.length) cityBackdrop(place.id).then((scene) => {
      if (!scene || leaving.signal.aborted) return;
      traffic = keepTraffic(holder.querySelector("canvas"), { center: scene.ground.center, map: scene.ground.map, country: home, cars: list }, {
        signal: leaving.signal, credit: name, eye: () => { const g = city.gaze?.().cam; return g && { at: g.at, distance: g.distance }; },
      });
      if (told) traffic.time(...told);
    }).catch(() => {});
    return {
      id: place.id,
      park() {
        if (!city.rest || !city.setCamera) return false;
        rest(true);
        return true;
      },
      attach(target, options) {
        const canvas = holder.querySelector("canvas");
        if (!canvas || !city.setCamera || canvas.getContext("webgl2")?.isContextLost()) return false;
        onPick = options.onPick;
        onCredit = options.onCredit;
        target.append(holder);
        rest(false);
        this.setCamera(options.camera);
        if (credit) onCredit?.(credit.offsetHeight);
        return true;
      },
      // Resting keeps the last picture and draws nothing.
      rest,
      setCamera: city.setCamera && (pose => { height = pose.height; city.setCamera(pose); moved(pose); }),
      getCamera: city.gaze && (() => ({ ...orbitFromGaze(city.gaze().cam), height })),
      goTo: (to, meters) => city.goTo([to.lat, to.lng], meters),
      // One light over a place, or none. The provider keeps it in place as the camera turns.
      mark(to) {
        if (!city.point || !city.gaze || !city.adopt) return;
        const key = to && [to.lat, to.lng].join();
        if (key === dotted) return;
        dotted = key;
        holder.querySelectorAll(".sw-dot").forEach((e) => e.classList.add("is-gone"));
        if (!to) return;
        const before = new Set(holder.querySelectorAll("span"));
        // point() also turns the camera to the place. Put back both the live eye and its goal.
        const previous = city.gaze();
        city.point(to.name || "Here", [to.lat, to.lng], previous.goal.distance);
        city.adopt(previous);
        [...holder.querySelectorAll("span")].filter((e) => !before.has(e)).at(-1)?.classList.add("sw-dot");
      },
      // The sun and the moon stand where they stand at that moment, in the air that is there
      environment(date, spot, air) {
        city.time(date);
        told = [date, spot]; traffic?.time(...told);
        const see = () => fillAir(holder.querySelector("canvas"), air, sunAt(date, spot).height, city.gaze?.().goal.distance ?? 1500);
        see();
        holder.onwheel = holder.onpointerup = () => { clearTimeout(looking); looking = setTimeout(() => { see(); const gaze = city.gaze?.(); if (gaze) { focus = foreground(orbitFromGaze(gaze.cam)); plant(focus); draw(focus).catch(() => {}); } }, 200); };
        const key = JSON.stringify(air);
        if (key === sky) return;
        sky = key;
        // How much of the sky is covered. High thin cloud darkens nothing. The last digits only tell it to draw the sky anew.
        const cover = air ? 1 - (1 - air.low) * (1 - air.mid) : null;
        city.weather(air?.rain ? "rain" : air?.snow ? "snow" : null, cover == null ? null : cover * .9999 + (turn = (turn + 1) % 9) * 1e-6);
      },
      close,
    };
  } catch (error) { close(); throw error; }
  finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
