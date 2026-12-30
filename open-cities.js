// OpenCities (opencities.dev): real cities in fine detail, made by many hands. Where it has a spot, the
// 3D view opens there. Code MIT, data ODbL: the credit in the corner of its map has to stay readable.
const SITE = "https://opencities.dev";
const EDGE = 250; // meters: this close to the end of its map there is too little around a spot

let places = null, kit = null;
const listed = () => (places ??= fetch("./data/open-cities.json").then((r) => (r.ok ? r.json() : [])).catch(() => { places = null; return []; }));

const RAD = Math.PI / 180;
// How far inside a place's square a spot is, in meters. Below zero is outside.
const inside = ([, , lat, lng, reach], at) => reach - 111195 * Math.max(Math.abs(at.lat - lat), Math.abs(at.lng - lng) * Math.cos(lat * RAD));

/** The place on OpenCities that has this spot, { id, name }, or null. */
export async function detailedAt(at) {
  const best = (await listed()).map((p) => [inside(p, at), p]).filter(([m]) => m > EDGE).sort((a, b) => b[0] - a[0])[0];
  return best ? { id: best[1][0], name: best[1][1] } : null;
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

/** Opens a place inside `box`. Gives { id, goTo, mark, environment, close }, or fails after 20 seconds. */
export async function openDetailed(box, place, { at, distance, label, onPick, onCredit }) {
  kit ??= import(`${SITE}/opencities.js`).catch((error) => { kit = null; throw error; });
  const { mountCity } = await kit;
  const holder = document.createElement("div");
  holder.className = "sw-detailed";
  holder.style.cssText = "position:absolute;inset:0";
  box.append(holder);
  let remove = null, light = "", sky;
  const close = () => { try { remove?.(); } finally { holder.remove(); } };
  try {
    const city = await new Promise((ready, fail) => {
      setTimeout(() => fail(new Error("OpenCities took too long")), 20000);
      remove = mountCity(holder, {
        place: place.id, label, onReady: ready, onError: fail, onPick,
        camera: { at: [at.lat, at.lng], facing: 20, rise: 0.5, distance },
      });
    });
    // Its credit has to stay readable, so whoever puts controls over the map hears how tall it is
    const credit = holder.querySelector('a[href*="opencities"]')?.parentElement;
    const watch = credit && new ResizeObserver(() => onCredit?.(credit.offsetHeight));
    watch?.observe(credit);
    return {
      id: place.id,
      setCamera: city.setCamera && (pose => city.setCamera(pose)),
      goTo: (to, meters) => city.goTo([to.lat, to.lng], meters),
      mark(name, to, meters) { // a pin with its name, or at least the way there
        if (city.point) city.point(name, [to.lat, to.lng], meters);
        else city.goTo([to.lat, to.lng], meters);
      },
      environment(date, spot, weather) {
        const now = lightAt(date, spot), falling = { rainy: "rain", snowy: "snow" }[weather] ?? null;
        if (now !== light) city.time(light = now);
        if (falling !== sky) city.weather(sky = falling);
      },
      close,
    };
  } catch (error) { close(); throw error; }
}
