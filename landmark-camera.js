import { originals, imported } from "./camera-transfer.js?v=2027.84";
// OpenCities orbit coordinates: latitude/longitude, compass degrees, radians above
// the horizon and slant distance in metres. These are new defaults, never saves.
// Prefer open sight lines across water, parks, forecourts and long streets.
export const landmarkShots = new Map(Object.entries({
  // Look back across the Chao Phraya, with Bangkok behind the prang.
  "Wat Arun": [86, .18, 365],
  "Grand Palace": [110, .46, 990],
  "CentralWorld": [253, .29, 510],
  "Empire State Building": [299, .225, 1010],
  "Statue of Liberty": [318, .105, 255],
  "Eiffel Tower": [313, .105, 790],
  "Colosseum": [115, .33, 470],
  "St. Peter's Basilica": [274, .18, 570],
  "Big Ben": [268, .14, 275],
  "Tower of London": [346, .49, 610],
  "Sagrada Família": [310, .17, 430],
  "Burj Khalifa": [307, .13, 1890],
  "Tokyo Tower": [305, .16, 780],
  "Sydney Opera House": [174, .09, 480],
  "Taj Mahal": [0, .09, 360],
  "Louvre Museum": [113, .41, 700],
  "One World Trade Center": [107, .155, 1320],
  "Chrysler Building": [29, .235, 745],
  "Marina Bay Sands": [119, .105, 855],
  "Petronas Towers": [295, .18, 1120],
  "Burj Al Arab": [57, .09, 830],
  "Flatiron Building": [209, .15, 245],
  "Golden Gate Bridge": [76, .22, 2950],
  "Brooklyn Bridge": [38, .125, 1360],
  "Tower Bridge": [98, .11, 560],
  "Sydney Harbour Bridge": [283, .14, 1460],
  "Times Square": [29, .14, 395],
  "Central Park": [29, .64, 4320],
  "National Mall": [91, .38, 3700],
  "Palm Jumeirah": [324, .99, 7600],
  "Great Wall of China": [67, .47, 1480],
  "Forbidden City": [0, .57, 1930],
  "Machu Picchu": [23, .5, 1050],
  "Christ the Redeemer": [272, .15, 218],
  "Petra": [232, .21, 211],
  "Chichen Itza": [146, .26, 270],
  "Pyramid of the Sun": [105, .25, 563],
  "Great Pyramid of Giza": [246, .21, 660],
  "Guggenheim Museum": [105, .31, 189],
  "Hagia Sophia": [39, .33, 361],
  "Angkor Wat": [90, .31, 780],
  "Zócalo": [17, .62, 646],
  "Acropolis of Athens": [127, .35, 650],
  "Buckingham Palace": [242, .24, 471],
  "Notre-Dame de Paris": [65, .26, 402],
  "Brandenburg Gate": [268, .16, 206],
  "Leaning Tower of Pisa": [102, .15, 175],
  "Kremlin": [17, .46, 1590],
  "Neuschwanstein Castle": [323, .26, 485],
  "Palace of Versailles": [99, .35, 997],
  "CN Tower": [348, .14, 1300],
  "Willis Tower": [71, .18, 1120],
  "Shanghai Tower": [117, .12, 1580],
  "Space Needle": [37, .16, 455],
  "Arc de Triomphe": [296, .17, 237],
  "Pantheon": [184, .39, 191],
  "Alhambra": [143, .39, 1110, 0],
  "Blue Mosque": [205, .27, 437],
  "Westminster Abbey": [132, .37, 329],
  "Lincoln Memorial": [270, .12, 326],
  "Washington Monument": [92, .11, 541],
  "US Capitol": [89, .21, 732],
  "White House": [8, .24, 294],
  "Grand Central Terminal": [29, .36, 327],
  "Rockefeller Center": [295, .3, 680],
  "Hollywood Sign": [355, .27, 494],
  "Gateway Arch": [277, .12, 637],
  "Alcatraz Island": [312, .29, 1140],
  "Independence Hall": [187, .21, 232],
  "Mount Rushmore": [316, .18, 420],
  "Château Frontenac": [308, .27, 455],
  "Metropolitan Museum": [294, .41, 598],
  "Las Vegas Strip": [3, .33, 3150],
  "Sistine Chapel": [32, .65, 222],
  "Trevi Fountain": [348, .32, 159],
  "Florence Cathedral": [75, .31, 431],
  "Rialto Bridge": [32, .23, 188],
  "St Mark's Basilica": [94, .25, 261],
  "Pompeii": [52, .76, 2580],
  "Milan Cathedral": [92, .21, 378],
  "Palace of Westminster": [291, .18, 624],
  "Stonehenge": [236, .43, 163],
  "Edinburgh Castle": [210, .27, 670],
  "Windsor Castle": [133, .41, 705],
  "Prague Castle": [320, .32, 940],
  "Charles Bridge": [26, .26, 979],
  "Cologne Cathedral": [261, .23, 468],
  "Reichstag Building": [86, .21, 419],
  "Berlin Wall Memorial": [42, .65, 337],
  "Anne Frank House": [116, .29, 132],
  "Rijksmuseum": [24, .29, 379],
  "Atomium": [30, .19, 302],
  "Mont Saint-Michel": [344, .21, 762],
  "Sacré-Cœur": [4, .18, 310],
  "Musée d'Orsay": [203, .28, 418],
  "Pont du Gard": [329, .23, 574],
  "Château de Chambord": [142, .3, 488],
  "La Pedrera": [310, .31, 201],
  "Park Güell": [334, .53, 770],
  "Royal Palace of Madrid": [12, .29, 555],
  "Prado Museum": [101, .33, 450],
  "Belém Tower": [18, .1, 209],
  "Parthenon": [286, .22, 257],
  "Dubrovnik City Walls": [334, .49, 1330],
  "St Basil's Cathedral": [137, .19, 292],
  "Hermitage Museum": [312, .31, 614],
  "Vienna State Opera": [346, .36, 292],
  "Schönbrunn Palace": [355, .23, 665],
  "Hungarian Parliament": [74, .13, 651],
  "Sensō-ji": [355, .24, 294],
  "Meiji Shrine": [0, .58, 383],
  "Fushimi Inari Shrine": [93, .45, 295],
  "Kinkaku-ji": [346, .16, 169],
  "Himeji Castle": [22, .24, 499],
  "Osaka Castle": [301, .27, 390],
  "Gyeongbokgung": [359, .51, 1120],
  "Taipei 101": [302, .14, 1250],
  "Victoria Peak": [207, .34, 1730],
  "Temple of Heaven": [0, .22, 282],
  "Summer Palace": [15, .3, 1660],
  "Terracotta Army": [279, .66, 860],
  "Potala Palace": [358, .22, 787],
  "Shwedagon Pagoda": [28, .21, 449],
  "Borobudur": [275, .5, 378],
  "Prambanan": [258, .29, 373],
  "Merlion": [236, .12, 138],
  "Gardens by the Bay": [248, .36, 896],
  "Gateway of India": [302, .16, 182],
  "Red Fort": [91, .42, 1450],
  "Lotus Temple": [214, .31, 296],
  "Amber Fort": [305, .32, 781],
  "Sigiriya": [93, .38, 852],
  "Mecca Clock Tower": [173, .18, 1540],
  "Sheikh Zayed Mosque": [268, .29, 845],
  "Dome of the Rock": [1, .28, 231],
  "Western Wall": [82, .39, 240],
  "Baalbek": [263, .44, 616],
  "Mount Fuji": [156, .38, 23500],
  "Great Sphinx": [263, .13, 221],
  "Abu Simbel": [293, .18, 241],
  "Valley of the Kings": [256, .67, 1430],
  "Karnak Temple": [112, .47, 1230],
  "Luxor Temple": [163, .39, 581],
  "Hassan II Mosque": [124, .18, 700],
  "Table Mountain": [176, .33, 6700],
  "Victoria Falls": [352, .46, 3410],
  "Lalibela Churches": [41, .78, 283],
  "Iguazu Falls": [210, .44, 3390],
  "Plaza de Mayo": [103, .47, 529],
  "Easter Island Moai": [195, .18, 406],
  "Uluru": [87, .25, 6290],
  "Sky Tower": [201, .17, 798],
  "Sugarloaf Mountain": [77, .28, 1850],
  "Copacabana": [323, .27, 4560],
  "Hoover Dam": [22, .48, 898],
  "Dubai Frame": [128, .145, 410],
  "Panama Canal": [320, .78, 6800],
  "Library of Congress": [111, .31, 347],
  "Pearl Harbor Memorial": [41, .34, 499],
  "Niagara Falls": [235, .41, 1560],
  "Walt Disney World": [351, .65, 2850],
  "Guggenheim Bilbao": [199, .21, 413],
  "Helsinki Cathedral": [1, .215, 287],
  "Stockholm Palace": [246, .32, 472],
  "Wawel Castle": [62, .34, 583],
  "Chartres Cathedral": [81, .24, 372],
  "Bagan Temples": [49, .28, 2170],
}));

const rad = Math.PI / 180;
const norm = s => String(s || "").trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
function metres(lat, lng, y, x) {
  return 111320 * Math.hypot(lat - y, (lng - x) * Math.cos(lat * rad));
}

// Event ids change each year. Match the *named* venue within its neighbourhood,
// never an unrelated landmark that happens to be next door.
export function landmarkFor(sel, list) {
  const titles = [sel.building, sel.venue, sel.wikiTitle, sel.name].filter(Boolean).map(norm);
  return list.find(lm => titles.includes(norm(lm.name)) && metres(sel.lat, sel.lng, lm.lat, lm.lng) < 1200);
}

export function cameraKey(sel) {
  if (sel.landmark) return "landmark:" + norm(sel.landmark.name);
  const name = sel.building || sel.venue;
  return name ? [norm(name), sel.lat.toFixed(3), sel.lng.toFixed(3)].join(":")
    : norm(sel.id || sel.name || [sel.lat.toFixed(3), sel.lng.toFixed(3)]);
}

// Read only the original records on this origin. Match both the old key and
// geography. In particular a namesake across town must not capture the view.
export function savedView(sel, read = key => localStorage.getItem(key)) {
  const {lat, lng} = sel.landmark || sel;
  if (![lat, lng].every(Number.isFinite)) return null;
  const title = String(sel.landmark?.name || sel.building || sel.venue || sel.name || "").trim().toLowerCase();
  const old = String(sel.id || sel.building || sel.venue || sel.name || "").trim().toLowerCase();
  const keys = [cameraKey(sel), old, title].filter(Boolean);
  const valid = pose => {
    if (!Array.isArray(pose?.at) || pose.at.length !== 2) return false;
    const [y,x] = pose.at;
    return [y,x,pose.facing,pose.rise,pose.distance,pose.height ?? 0].every(Number.isFinite)
      && Math.abs(y) <= 90 && Math.abs(x) <= 180 && metres(lat,lng,y,x) <= 1200
      && pose.rise > 0 && pose.rise < Math.PI / 2 && pose.distance >= 10 && pose.distance <= 25000
      && Math.abs(pose.height ?? 0) < 10000;
  };
  for (const store of [imported,...originals]) {
    let records;
    try { records = JSON.parse(read(store) || "null"); } catch { continue; }
    if (!records || typeof records !== "object") continue;
    for (const key of store === imported || store === originals[0] ? keys : [title]) {
      if (!key || !Object.hasOwn(records,key)) continue;
      const record = records[key];
      const eye = eyeCamera(record, sel);
      const aim = eye && detailFromEye(eye, sel);
      const orbit = valid(record?.orbit) ? record.orbit : aim;
      if (!valid(orbit)) continue;
      const {at, facing, rise, distance, height = 0} = orbit;
      return { orbit: {at, facing, rise, distance, height}, eye: valid(aim) ? eye : null };
    }
  }
  return null;
}

export function reverseOrbit(pose) {
  return { ...pose, facing: ((pose.facing + 180) % 360 + 360) % 360 };
}

// Treat the provider's chosen view as a hint only when it points at this
// exact site. Otherwise look for a cluster of tall blocks across the site.
// Tile heights describe a neighbourhood, not a particular building.
export function skylineBearing(at, scene) {
  const [lat, lng] = at;
  const view = scene?.view;
  if (Array.isArray(view?.at) && Number.isFinite(view.facing) &&
      metres(lat, lng, ...view.at) < 60) return view.facing;

  const skyline = [];
  for (const { key, high } of scene?.squares?.spots || []) {
    if (typeof key !== "string" || !(high >= 70)) continue;
    // XYZ tile centres in Web Mercator.
    const [z, x, y] = key.split("_").map(Number);
    const n = 2 ** z;
    const north = (Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / n))) / rad - lat) * 111320;
    const east = ((x + .5) / n * 360 - 180 - lng) * 111320 * Math.cos(lat * rad);
    const range = Math.hypot(north, east);
    if (!(range > 550 && range < 8500)) continue;
    skyline.push({ bearing: Math.atan2(east, north) / rad, weight: Math.min(.12, high / range) });
  }
  if (!skyline.length) return null;
  let best = 0, facing = null;
  for (let heading = 0; heading < 360; heading += 5) {
    let score = 0;
    for (const { bearing, weight } of skyline) {
      const offset = Math.abs((bearing - heading + 540) % 360 - 180);
      // Leave the middle of the frame for the subject, favour the flanks.
      score += weight * Math.max(0, 1 - Math.abs(offset - 10) / 13);
    }
    if (score > best) { best = score; facing = heading; }
  }
  return facing;
}

// Where a whole city is best looked at: [city lat, lng, spot lat, lng, facing, tallest building]
// from data/city-views.json. The listed point of a city is often only a road junction.
export function outlookFor(at, list) {
  let best = null, off = 3000;
  for (const row of list) {
    if (Math.abs(row[0] - at.lat) > .03) continue;
    const d = metres(at.lat, at.lng, row[0], row[1]);
    if (d < off) { off = d; best = row; }
  }
  return best && { lat: best[2], lng: best[3], facing: best[4], high: best[5] };
}

// A square can have an architectural backdrop beyond its centre. Aim at
// the facade without moving the actual place, its directions or its events.
export function courtyardView(sel) {
  const name = norm(sel.venue || sel.building || sel.name);
  if (metres(sel.lat, sel.lng, 41.89929, 12.47689) < 140 &&
      name === "piazza della rotonda") {
    return { at: [41.89885, 12.47682], facing: 175, rise: .31, distance: 164, height: 20 };
  }
}

export function framing(sel) {
  const courtyard = courtyardView(sel);
  if (courtyard) return courtyard;
  const { lat, lng, landmark } = sel;
  const name = landmark?.name || sel.building || sel.venue || sel.name || "";
  const h = Number(landmark?.height || sel.height) || 0;
  const area = !landmark && (["city", "district"].includes(sel.coordPrecision) || (!sel.coordPrecision && !sel.building && !sel.venue));
  if (area && sel.outlook) {
    const { lat, lng, facing, high } = sel.outlook;
    return { at: [lat, lng], facing, rise: .36, distance: Math.min(2200, Math.max(1250, high * 6)) };
  }
  let checkContext = false;
  let shot = landmark && landmarkShots.get(landmark.name);
  if (!shot) {
    // A consistent approach for the same place, even on a different tour.
    const facing = (!area && sel.skyline != null) ? sel.skyline : Math.round((lat * 1009 + lng * 997) % 360 + 360) % 360;
    if (area) shot = [facing, .53, 1500];
    // Open foreground lets us see the skyline. Keep enough elevation to
    // clear the opposite roofline when a square has no authored view.
    else if (/\b(plaza|piazza|square|platz|praca|plein|maydan|zocalo)\b/.test(norm(name)) || /platz$/.test(norm(name)))
      shot = [facing, .36, 175];
    else if (/bridge|harbour|waterfront|beach|bayfront/i.test(name)) shot = [facing, .19, Math.max(770, h * 6)];
    else if (/park\b|palace|complex|ruins|stadium|fortress|national mall|gardens|acropolis|great wall/i.test(name)) shot = [facing, .63, Math.max(780, h * 4)];
    else if (h >= 150) shot = [facing, .18, h * 2.4];
    else if (h >= 30) shot = [facing, .33, Math.max(225, h * 3.1)];
    else {
      shot = [facing, .68, sel.coordPrecision === "site" ? 420 : 235];
      checkContext = !landmark;
    }
  }
  // On a hill a shot may say how far above the ground it aims.
  const [facing, rise, distance, height] = shot;
  return { at: [landmark?.lat ?? lat, landmark?.lng ?? lng], facing, rise, distance, ...(height != null && { height }), ...(checkContext && { checkContext }) };
}

// Measure detail across the whole white map. One busy cluster on a bare
// field should count less than streets and roofs spread across the frame.
export function contextZoomOut(frame, updating, name = "") {
  // Before geometry loads, only identifiable open-air grounds warrant
  // a wider shot. A dense city block can still be waiting for its roofs.
  const fallback = /\b(?:mini[ -]?golf|golf (?:club|course)|driving range|sports grounds?|playing fields?|athletics track|racecourse|airfield|fairgrounds?|campground|baseball field|soccer field|tennis courts?)\b/i.test(name) ? 1.25 : 0;
  if (!frame) return fallback;
  const { data, width, height } = frame;
  if (width < 32 || height < 32 || data.length !== width * height * 4) return fallback;
  let occupied = 0, edges = 0;
  for (let row = 0; row < 8; row++) {
    const top = Math.floor(row * (height - 1) / 8);
    const bottom = Math.floor((row + 1) * (height - 1) / 8);
    for (let col = 0; col < 8; col++) {
      const left = Math.floor(col * (width - 1) / 8);
      const right = Math.floor((col + 1) * (width - 1) / 8);
      let count = 0;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          // Green approximates brightness on this near-monochrome layer.
          const i = (y * width + x) * 4 + 1;
          if (data[i + 2] < 255) return fallback;
          if (Math.abs(data[i] - data[i + 4]) >= 11 || Math.abs(data[i] - data[i + 4 * width]) >= 11) count++;
        }
      }
      edges += count;
      if (count >= .06 * (right - left) * (bottom - top)) occupied++;
    }
  }
  // Terrain can arrive before any buildings. Don't infer emptiness from it.
  if (edges < width * height * (updating ? .06 : .005)) return fallback;
  if (occupied >= 44) return 0;
  return Math.min(1.4, (44 - occupied) / 10);
}

export function regionalFraming(pose, height = 1100) {
  const [lat, lng] = pose.at;
  // ArcGIS uses zoom at the target, for a picture of this many pixels: the
  // small preview must stand as far off as the full window. A higher tilt brings the eye lower.
  const zoom = Math.log2(156543 * Math.cos(lat * rad) * Math.max(120, height) / pose.distance);
  return { target: [lng, lat], heading: pose.facing, tilt: Math.min(84, 90 - pose.rise / rad),
    zoom: Math.max(11, Math.min(19, zoom)) };
}

// Older Small World and WikiWorld use ArcGIS eye positions. Localworld saved
// Cesium pitch from the horizon. Preserve the eye and lens in the native view.
export function eyeCamera(raw, sel) {
  if (!raw) return null;
  const longitude = raw.position?.longitude ?? raw.position?.x ?? raw.lng;
  const latitude = raw.position?.latitude ?? raw.position?.y ?? raw.lat;
  const z = raw.position?.z ?? raw.z;
  const heading = raw.heading;
  const tilt = raw.tilt ?? (90 + raw.pitch);
  if (![latitude, longitude, z, heading, tilt].every(Number.isFinite) ||
      metres(sel.lat, sel.lng, latitude, longitude) > 25000) return null;
  return { position: { longitude, latitude, z }, heading, tilt,
    ...(raw.fov > 1 && raw.fov < 170 ? { fov: raw.fov } : {}) };
}

export function detailFromEye(cam, sel) {
  const { position: p, heading, tilt } = cam;
  const { lat, lng } = sel.landmark || sel;
  const rise = Math.max(.07, Math.min(1.45, (90 - tilt) * rad));
  const range = metres(lat, lng, p.latitude, p.longitude);
  const distance = Math.max(55, range / Math.cos(rise));
  const forward = distance * Math.cos(rise) / 111320;
  return {
    at: [p.latitude + Math.cos(heading * rad) * forward,
      p.longitude + Math.sin(heading * rad) * forward / Math.cos(p.latitude * rad)],
    facing: heading, rise, distance, height: p.z - distance * Math.sin(rise),
  };
}

export function orbitFromGaze(cam) {
  return { at: cam.at, facing: -cam.angle / rad, rise: cam.rise, distance: cam.distance };
}

export function interpolateOrbit(start, end, t) {
  if (t >= 1) return end;
  const turn = ((end.facing - start.facing) % 360 + 540) % 360 - 180;
  return {
    at: start.at.map((v, i) => v + (end.at[i] - v) * t),
    facing: start.facing + turn * t,
    rise: start.rise + (end.rise - start.rise) * t,
    distance: start.distance * (end.distance / start.distance) ** t,
    ...(end.height != null ? { height: end.height } : {}),
  };
}
