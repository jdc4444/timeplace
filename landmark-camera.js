import { originals, imported } from "./camera-transfer.js?v=2027.84";
// OpenCities orbit coordinates: latitude/longitude, compass degrees, radians above
// the horizon and slant distance in metres, then where given the height aimed at and the width to fit. These are new defaults, never saves.
// Prefer open sight lines across water, parks, forecourts and long streets.
export const landmarkShots = new Map(Object.entries({
  // Look back across the Chao Phraya, with Bangkok behind the prang.
  "Wat Arun": [86, .115, 250, 39, 90],
  "Grand Palace": [60, 0.3, 250, 15, 170, 130, -180],
  "CentralWorld": [253, .29, 510],
  "Empire State Building": [299, .225, 1010],
  "Statue of Liberty": [340, 0.21, 260, 26, 105],
  "Eiffel Tower": [313, .105, 790],
  "Colosseum": [50, 0.11, 370, 43, 176],
  "St. Peter's Basilica": [274, .18, 570],
  "Big Ben": [80, 0.11, 350, 58, 17],
  "Tower of London": [345, 0.27, 430, 27],
  "Sagrada Família": [310, .17, 430],
  "Burj Khalifa": [307, .13, 1890],
  "Tokyo Tower": [305, .16, 780],
  "Sydney Opera House": [170, 0.16, 320, 32, 154],
  "Taj Mahal": [0, 0.17, 420, 44, 160],
  "Louvre Museum": [113, .41, 700],
  "One World Trade Center": [107, .155, 1320],
  "Chrysler Building": [330, 0.27, 600, 150, 87],
  "Marina Bay Sands": [120, 0.11, 720, 110, 268],
  "Petronas Towers": [295, .18, 1120],
  "Burj Al Arab": [57, 0.11, 640, 125],
  "Flatiron Building": [205, 0.32, 300, 50],
  "Golden Gate Bridge": [75, 0.16, 2000, 70, 1350],
  "Brooklyn Bridge": [38, .125, 1360],
  "Tower Bridge": [300, 0.11, 660, 35, 315],
  "Sydney Harbour Bridge": [130, 0.16, 1050, 70, 502],
  "Times Square": [29, .22, 420],
  "Central Park": [29, 0.5, 3300, 39],
  "National Mall": [91, 0.3, 2200, 15],
  "Palm Jumeirah": [324, .99, 7600],
  "Great Wall of China": [250, 0.25, 1080, 560],
  "Forbidden City": [0, 0.25, 500, 61],
  "Machu Picchu": [340, 0.3, 830, 2459],
  "Christ the Redeemer": [95, 0.2, 700, 692],
  "Petra": [120, 0.25, 420, 380],
  "Chichen Itza": [50, 0.11, 250, 31, 71],
  "Pyramid of the Sun": [40, 0.21, 800, 2373, 320],
  "Great Pyramid of Giza": [246, .21, 660],
  "Guggenheim Museum": [120, 0.16, 230, 56],
  "Hagia Sophia": [110, 0.21, 420, 60, 166],
  "Angkor Wat": [20, 0.21, 260, 62, 90],
  "Zócalo": [320, 0.3, 620, 3],
  "Acropolis of Athens": [45, 0.2, 670, 148],
  "Buckingham Palace": [225, 0.2, 340, 26],
  "Notre-Dame de Paris": [65, .26, 402],
  "Brandenburg Gate": [268, .16, 206],
  "Leaning Tower of Pisa": [60, 0.11, 240, 26, 18],
  "Kremlin": [20, 0.24, 830, 171],
  "Neuschwanstein Castle": [140, 0.16, 380, 986],
  "Palace of Versailles": [310, 0.27, 1050, 152, 420],
  "CN Tower": [348, .14, 1300],
  "Willis Tower": [71, .18, 1120],
  "Shanghai Tower": [117, 0.12, 1950, 272],
  "Space Needle": [37, .16, 455],
  "Arc de Triomphe": [80, 0.11, 210, 59, 54],
  "Pantheon": [180, .20, 158, 24, 72],
  "Alhambra": [140, 0.2, 480, 154],
  "Blue Mosque": [10, 0.27, 360, 61, 129],
  "Westminster Abbey": [132, .37, 329],
  "Lincoln Memorial": [80, 0.16, 170, 28, 83],
  "Washington Monument": [92, .11, 541],
  "US Capitol": [90, 0.16, 490, 56, 230],
  "White House": [8, .24, 294],
  "Grand Central Terminal": [29, 0.62, 300, 25],
  "Rockefeller Center": [300, 0.2, 560, 149],
  "Hollywood Sign": [110, 0.3, 900, 486],
  "Gateway Arch": [277, .12, 637],
  "Alcatraz Island": [50, 0.3, 1000, 44, 476],
  "Independence Hall": [187, .21, 232],
  "Mount Rushmore": [316, 0.18, 500, 1715],
  "Château Frontenac": [280, 0.16, 370, 93, 149],
  "Metropolitan Museum": [100, 0.11, 700, 56, 334],
  "Las Vegas Strip": [3, 0.24, 1500, 661],
  "Sistine Chapel": [140, 0.22, 160, 38, 48],
  "Trevi Fountain": [348, 0.75, 160, 29],
  "Florence Cathedral": [350, 0.21, 480, 100, 162],
  "Rialto Bridge": [40, 0.24, 270, 6],
  "St Mark's Basilica": [70, 0.11, 210, 20, 67],
  "Pompeii": [335, 0.3, 1080, 33],
  "Milan Cathedral": [92, .21, 378],
  "Palace of Westminster": [300, 0.22, 600, 68, 287],
  "Stonehenge": [45, 0.25, 240, 104],
  "Edinburgh Castle": [40, 0.27, 520, 142],
  "Windsor Castle": [160, 0.27, 470, 75],
  "Prague Castle": [330, 0.11, 770, 92, 366],
  "Charles Bridge": [26, .26, 979],
  "Cologne Cathedral": [261, .23, 468],
  "Reichstag Building": [60, 0.11, 350, 24, 167],
  "Berlin Wall Memorial": [300, 0.35, 190, 5, 70],
  "Anne Frank House": [100, 0.34, 130, 8, 40],
  "Rijksmuseum": [30, 0.16, 330, 26, 157],
  "Atomium": [10, 0.21, 460, 99, 105],
  "Mont Saint-Michel": [340, 0.14, 510, 82],
  "Sacré-Cœur": [4, .18, 310],
  "Musée d'Orsay": [180, 0.11, 420, 31, 200],
  "Pont du Gard": [220, 0.11, 650, 44, 260],
  "Château de Chambord": [120, 0.11, 460, 94, 182],
  "La Pedrera": [0, 0.16, 170, 57, 70],
  "Park Güell": [340, 0.3, 210, 152, 99],
  "Royal Palace of Madrid": [70, 0.25, 620, 654],
  "Prado Museum": [90, 0.38, 410, 641, 200],
  "Belém Tower": [70, 0.11, 170, 17, 41],
  "Parthenon": [130, 0.16, 240, 154, 78],
  "Dubrovnik City Walls": [20, 0.3, 950, 18],
  "St Basil's Cathedral": [350, 0.11, 210, 155, 57],
  "Hermitage Museum": [160, 0.11, 720, 14, 290],
  "Vienna State Opera": [0, 0.22, 260, 46, 115],
  "Schönbrunn Palace": [20, 0.11, 390, 57, 185],
  "Hungarian Parliament": [60, 0.22, 520, 56, 245],
  "Sensō-ji": [320, 0.11, 170, 22, 65],
  "Meiji Shrine": [90, 0.11, 340, 50, 160],
  "Fushimi Inari Shrine": [93, .45, 295],
  "Kinkaku-ji": [10, 0.14, 130, 91],
  "Himeji Castle": [20, 0.2, 390, 69],
  "Osaka Castle": [301, .27, 390],
  "Gyeongbokgung": [0, 0.33, 560, 34],
  "Taipei 101": [302, 0.12, 1370, 248],
  "Victoria Peak": [20, 0.3, 1500, 447],
  "Temple of Heaven": [60, 0.16, 210, 65, 32],
  "Summer Palace": [20, 0.25, 830, 102],
  "Terracotta Army": [150, 0.11, 240, 485, 16],
  "Potala Palace": [0, 0.11, 930, 3691, 370],
  "Shwedagon Pagoda": [70, 0.21, 310, 80, 125],
  "Borobudur": [150, 0.11, 360, 277, 144],
  "Prambanan": [90, 0.11, 240, 153, 15],
  "Merlion": [236, .12, 138],
  "Gardens by the Bay": [0, 0.4, 900, 15],
  "Gateway of India": [330, 0.11, 160, 13, 50],
  "Red Fort": [90, 0.28, 1080, 217],
  "Lotus Temple": [90, 0.11, 210, 250, 70],
  "Amber Fort": [300, 0.24, 420, 75, 200],
  "Sigiriya": [93, 0.25, 950, 295],
  "Mecca Clock Tower": [173, 0.14, 1820, 560],
  "Sheikh Zayed Mosque": [0, 0.21, 650, 48, 260],
  "Dome of the Rock": [280, 0.11, 170, 368, 56],
  "Western Wall": [350, 0.11, 160, 353, 76],
  "Baalbek": [300, 0.28, 480, 1146],
  "Mount Fuji": [156, 0.25, 14000, 2487],
  "Great Sphinx": [265, 0.17, 190, 17],
  "Abu Simbel": [300, 0.17, 300, 197],
  "Valley of the Kings": [256, .67, 1430],
  "Karnak Temple": [110, 0.28, 770, 80],
  "Luxor Temple": [90, 0.11, 580, 78, 230],
  "Hassan II Mosque": [140, 0.11, 720, 31, 248],
  "Table Mountain": [180, 0.2, 5200, 844],
  "Victoria Falls": [352, .46, 3410],
  "Lalibela Churches": [40, 0.35, 480, 2478],
  "Iguazu Falls": [210, 0.4, 2600, 183],
  "Plaza de Mayo": [103, .47, 529],
  "Easter Island Moai": [160, 0.2, 310, 9],
  "Uluru": [87, 0.2, 4500, 925],
  "Sky Tower": [160, 0.11, 780, 148, 40],
  "Sugarloaf Mountain": [77, .28, 1850],
  "Copacabana": [290, 0.3, 1090, 27, 516],
  "Hoover Dam": [22, .48, 898],
  "Dubai Frame": [180, 0.11, 550, 75, 90],
  "Panama Canal": [320, 0.3, 1790, 18],
  "Library of Congress": [70, 0.11, 370, 45, 175],
  "Pearl Harbor Memorial": [90, 0.11, 240, 2, 50],
  "Niagara Falls": [160, 0.28, 950, 104],
  "Walt Disney World": [0, 0.11, 210, 45, 35],
  "Guggenheim Bilbao": [200, 0.2, 390, 21],
  "Helsinki Cathedral": [30, 0.16, 240, 66, 63],
  "Stockholm Palace": [246, .32, 472],
  "Wawel Castle": [20, 0.11, 270, 50, 126],
  "Chartres Cathedral": [350, 0.21, 390, 181, 144],
  "Bagan Temples": [60, 0.25, 830, 171],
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
    return { at: [41.89885, 12.47682], facing: 175, rise: .31, distance: fitted(146, 72, sel.frame), height: 20 };
  }
}

// Half the height of the picture, one metre away. OpenCities looks through a 38° lens, 54° on
// a phone held upright; the white map spreads its 55° across the diagonal.
export function lens({ width, height } = {}, detailed = true) {
  if (!(width > 0 && height > 0)) [width, height] = [1200, 800];
  return detailed ? Math.tan((width < 640 && width / height < .8 ? 27 : 19) * rad)
    : Math.tan(27.5 * rad) * height / Math.hypot(width, height);
}

// A viewpoint measured among the real buildings round a spot (data/place-views.json):
// [lat, lng, facing, rise, height and width of the subject as seen, metres east and north to its
// middle, height of the aim above sea or city level, 1 for an OpenCities city].
export function viewFor(at, list, detailed) {
  let best = null, off = 45;
  for (const row of list) {
    if (Math.abs(row[0] - at.lat) > .0005 || Boolean(row[9]) !== Boolean(detailed)) continue;
    const d = metres(at.lat, at.lng, row[0], row[1]);
    if (d < off) { off = d; best = row; }
  }
  return best;
}

// How much of the width a subject may take: more on a phone held upright.
const across = aspect => Math.min(.8, Math.max(.46, .46 + (1.3 - aspect) * .5));

// The landmark views are composed for a wide window. A narrow one steps back until its subject fits.
function fitted(distance, wide, frame) {
  if (!(frame?.width > 0 && frame.height > 0)) return distance;
  const aspect = frame.width / frame.height, seen = 2 * lens(frame, frame.detailed !== false) * aspect * across(aspect);
  return Math.round(Math.max(distance, wide ? wide / seen : aspect < 1 ? distance * .2375 * 2 / seen : 0));
}

// The subject takes about two fifths of the picture: large enough to read, with its city round it.
export function viewPose([lat, lng, facing, rise, tall, wide, east, north, aim, detailed], frame) {
  const half = lens(frame, detailed), aspect = frame?.width > 0 && frame.height > 0 ? frame.width / frame.height : 1.5;
  return {
    at: [lat + north / 111320, lng + east / (111320 * Math.cos(lat * rad))], facing, rise,
    distance: Math.max(130, tall / (2 * half * .38), wide / (2 * half * aspect * across(aspect))), height: aim,
  };
}

// OpenCities places/index.json, kind=park, and each place.json view.
// [lat, lng, heading, elevation, range]. Keep the opening independent of network timing.
const parks = new Map([
  ["se/abisko", [68.3583, 18.7842, 139, 0.16, 330]],
  ["ca/banff", [51.1652, -115.5617, 356, 0.2, 1150]],
  ["np/bardiya-national-park", [28.4573, 81.24, 35, 0.35, 900]],
  ["np/chitwan-national-park", [27.57078, 84.44668, 25, 0.35, 320]],
  ["th/doi-inthanon", [18.55265, 98.47965, 278, 0.25, 400]],
  ["fr/ecrins", [44.92216, 6.359547, 90, 0.15, 4000]],
  ["gb/exmoor-national-park", [51.2335, -3.853, 120, 0.2, 900]],
  ["nz/fiordland", [-44.653, 167.895, 308, 0.13, 3600]],
  ["us/grand-canyon", [36.07, -112.1375, 355, 0.25, 2600]],
  ["th/khao-sok", [8.99708, 98.70899, 336, 0.3, 170]],
  ["th/khao-yai", [14.2905, 101.3873, 190, 0.36, 420]],
  ["np/khaptad-national-park", [29.3833, 81.1167, 35, 0.35, 900]],
  ["th/koh-chang", [11.967444, 102.316778, 20, 0.26, 260]],
  ["gb/lake-district-national-park", [54.433, -3.202, 345, 0.13, 3400]],
  ["np/langtang-national-park", [28.2118, 85.568, 300, 0.3, 1200]],
  ["jp/mount-fuji", [35.512, 138.757, 189, 0.16, 4200]],
  ["np/parsa-national-park", [27.2835, 84.984, 330, 0.3, 1400]],
  ["jo/petra", [30.32208, 35.45154, 247, 0.32, 88]],
  ["np/rara-national-park", [29.5289, 82.0833, 35, 0.35, 900]],
  ["np/sagarmatha-everest", [27.985, 86.895, 93, 0.14, 6800]],
  ["np/shey-phoksundo-national-park", [29.2053, 82.9489, 35, 0.35, 900]],
  ["cl/torres-del-paine", [-51.028, -73, 350, 0.09, 3000]],
  ["us/yosemite", [37.7235, -119.638, 72, 0.13, 3500]],
]);

export function landscapeView(sel, place) {
  const view = parks.get(place?.id);
  if (!view || sel.landmark || sel.view || sel.mark || sel.savedView || sel.building ||
      sel.coordPrecision === "building" || sel.coordPrecision === "room") return null;
  const title = norm(sel.venue || sel.name || sel.city);
  const whole = title === norm(place.name) || title === norm(place.name + " National Park");
  const feature = /\b(valley|national park|canyon|vallee|valle|tal|fjord|gorge|peak|dome|mount|mountain|lake|fall|falls|pass|glacier|rim|ridge|summit|overlook|vista|waterfall|capitan)\b/;
  if (!whole && !feature.test(title) && !["park", "natural", "mountain", "peak", "viewpoint"].includes(sel.kind)) return null;
  if (!whole && /\b(inn|lodge|hotel|cafe|shop|museum|restaurant|station|center|centre|store|campground|parking)\b/.test(title)) return null;
  const [lat, lng, facing, rise, distance] = view;
  if (whole) return { at: [lat, lng], facing, rise, distance };
  const north = (sel.lat - lat) * 111320, east = (sel.lng - lng) * 111320 * Math.cos(lat * rad);
  const offset = Math.hypot(north, east);
  // Look back towards the subject of the survey if we have crossed it.
  // Within the same valley retain the original sightline.
  let heading = facing;
  const depth = north * Math.cos(facing * rad) + east * Math.sin(facing * rad);
  if (offset > 500 && (depth > 1.6 * distance || Math.abs(east * Math.cos(facing*rad) - north * Math.sin(facing*rad)) > distance)) {
    heading = Math.atan2(distance * Math.sin(facing*rad) - east, distance * Math.cos(facing*rad) - north) / rad;
  }
  const margin = place.reach - 111320 * Math.max(Math.abs(sel.lat-place.lat), Math.abs(sel.lng-place.lng)*Math.cos(place.lat*rad));
  // A viewpoint on a cliff or at the map edge has less room behind it.
  const steep = /\b(falls?|waterfall|rim|cliff)\b/.test(title);
  const range = Math.min(margin * .8, steep ? 750 : 4500, Math.max(700, distance * .6));
  if (!(range > 150)) return null;
  return { at: [sel.lat, sel.lng], facing: heading, rise: steep ? .32 : Math.min(.32, Math.max(.14, rise)), distance: range };
}

export function framing(sel) {
  if (sel.landscape) return sel.landscape;
  if (sel.mark && !sel.testShot) {  // our own landmark: how high the aim is over its foot, and how far east and north of its spot
    const { at, foot, view: [facing, rise, far, over, wide, east = 0, north = 0] } = sel.mark;
    return { at: [at[0] + north / 111320, at[1] + east / (111320 * Math.cos(at[0] * rad))], facing, rise, distance: fitted(far, wide, sel.frame), height: foot + over };
  }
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
  if (!shot && sel.view) return viewPose(sel.view, sel.frame);
  if (!shot) {
    // Towards the skyline. Without one, away from the afternoon sun, which then falls on what we see.
    const facing = (!area && sel.skyline != null) ? sel.skyline : lat < 0 ? 145 : 35;
    if (area) shot = [facing, .36, 1500];
    // Open foreground lets us see the skyline. Keep enough elevation to
    // clear the opposite roofline when a square has no authored view.
    else if (/\b(plaza|piazza|square|platz|praca|plein|maydan|zocalo)\b/.test(norm(name)) || /platz$/.test(norm(name)))
      shot = [facing, .36, 175];
    else if (/bridge|harbour|waterfront|beach|bayfront/i.test(name)) shot = [facing, .19, Math.max(770, h * 6)];
    else if (/park\b|palace|complex|ruins|stadium|fortress|national mall|gardens|acropolis|great wall/i.test(name)) shot = [facing, .36, Math.max(620, h * 4)];
    else if (h >= 150) shot = [facing, .18, h * 2.4];
    else if (h >= 30) shot = [facing, .26, Math.max(260, h * 3.6)];
    else {
      shot = [facing, .42, sel.coordPrecision === "site" ? 420 : 260];
      checkContext = !landmark;
    }
  }
  // A shot may say at what height it aims, how wide its subject is, and how far east and north of its spot the middle lies.
  const [facing, rise, far, height, wide, east = 0, north = 0] = shot, distance = landmark ? fitted(far, wide, sel.frame) : far;
  // Its aim counts from the sea, and a city made here from its own lowest ground
  const aim = landmark && sel.low ? height - sel.low : height;
  const y = landmark?.lat ?? lat, x = landmark?.lng ?? lng;
  return { at: [y + north / 111320, x + east / (111320 * Math.cos(y * rad))], facing, rise, distance, ...(height != null && { height: aim }), ...(checkContext && { checkContext }) };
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

export function regionalFraming(pose, height = 1100, width = height * 1.5) {
  const [lat, lng] = pose.at;
  const heading = pose.facing, tilt = Math.min(84, 90 - pose.rise / rad);
  // A known height to aim at: stand exactly there
  if (pose.height != null) {
    const back = pose.distance * Math.cos(pose.rise) / 111320;
    return { position: {
      latitude: lat - Math.cos(heading * rad) * back,
      longitude: lng - Math.sin(heading * rad) * back / Math.cos(lat * rad),
      z: pose.height + pose.distance * Math.sin(pose.rise) }, heading, tilt };
  }
  // ArcGIS uses zoom at the target, for a picture of this many pixels: the small preview shows as
  // much as the full window, and both as much as OpenCities from the same distance.
  const seen = pose.distance * 2 * lens({ width, height });
  const zoom = Math.log2(156543 * Math.cos(lat * rad) * Math.max(120, height) / seen);
  return { target: [lng, lat], heading, tilt, zoom: Math.max(11, Math.min(19.5, zoom)) };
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
