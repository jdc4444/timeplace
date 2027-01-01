// Geolocation is a one-shot hint for choosing a download. It never moves the
// globe, changes "Where I am", or persists coordinates.
export async function startupHint(browser, readHome, timeZone) {
  let permission;
  try {
    permission = await browser.permissions?.query({ name: "geolocation" });
  } catch { /* Some browsers do not expose geolocation permission state. */ }
  if (permission?.state === "granted" && browser.geolocation) {
    try {
      const { coords } = await new Promise((yes, no) =>
        browser.geolocation.getCurrentPosition(yes, no, {
          enableHighAccuracy: false, maximumAge: 300000, timeout: 3500,
        }));
      if (permission.state === "granted" && coords.accuracy <= 25000 &&
          Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude)) {
        return { lat: coords.latitude, lng: coords.longitude };
      }
    } catch { /* Use a city the visitor already chose. */ }
  }
  const home = readHome();
  if (Number.isFinite(home?.lat) && Number.isFinite(home?.lng)) return { lat: home.lat, lng: home.lng };
  // A zone is a weak prefetch hint only. It is never presented as a location.
  if (permission?.state === "denied" || !timeZone?.includes("/")) return null;
  return { hint: timeZone.split("/").pop().replaceAll("_", " ") };
}

export function canPreload(browser) {
  return !browser.connection?.saveData && !["slow-2g", "2g"].includes(browser.connection?.effectiveType);
}

// An explicit choice always wins over a late location result. Debounce arrow
// key navigation and avoid downloading a succession of cities while browsing.
export function cityPreloader(prepare) {
  let selected = false, timer;
  const run = at => { if (at) prepare(at, selected).catch(() => {}); };
  return {
    async start(find) {
      const hint = await find();
      if (!selected) run(hint);
    },
    select(at, immediate = false) {
      if (!at) return;
      selected = true;
      clearTimeout(timer);
      if (immediate) run(at);
      else timer = setTimeout(() => run(at), 90);
    },
  };
}

// The URL is available before the map, event list or landmarks. Start the
// city lookup without waiting for any of them. Only the matched city's
// public ID is needed to prefetch its base geometry.
export function placeFromHash(hash) {
  const match = /^#place\/(-?[\d.]+),(-?[\d.]+)\//.exec(hash);
  if (!match || !(Math.abs(+match[1]) <= 90 && Math.abs(+match[2]) <= 180)) return null;
  return { lat: +match[1], lng: +match[2] };
}

export const linkedPlace = placeFromHash(globalThis.location?.hash);
if (linkedPlace && canPreload(navigator) && !document.hidden) {
  const hash = location.hash;
  import("./city-browser.js?v=2027.24").then(({ preparePoster }) => {
    if (hash !== location.hash) return;
    const [, , kind, name] = hash.split("/");
    return preparePoster({ ...linkedPlace, name: decodeURIComponent(name || ""), coordPrecision: kind });
  }).catch(() => {});
  import("./open-cities.js?v=2027.24").then(city => city.prepareDetailed(linkedPlace)).catch(() => {});
}
