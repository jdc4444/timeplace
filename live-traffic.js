// Traffic as it is right now, from cities that count it in the street and let everyone read it. Each counter says how many
// drive past and how fast, and is matched to the street it stands on.
const METERS = 111320, RAD = Math.PI / 180;
const within = ([lat, lng], [s, w, n, e]) => lat > s && lat < n && lng > w && lng < e;
const text = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(12000), cache: "no-store" }); if (!r.ok) throw new Error(`No counts (${r.status})`); return r.text(); };
const xml = async (url) => new DOMParser().parseFromString(await text(url), "text/xml");
const num = (node, tag) => { const v = node.getElementsByTagName(tag)[0]?.textContent; return v == null || v === "" ? NaN : Number(v.replace(",", ".")); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** From the grid Spanish cities use (UTM, zone 30) to latitude and longitude. */
export function fromGrid(east, north, zone = 30) {
  const a = 6378137, f = 1 / 298.257223563, k = .9996, e = f * (2 - f), n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
  const xi = north / (k * A), eta = (east - 500000) / (k * A), b = [n / 2 - 2 * n * n / 3 + 37 * n ** 3 / 96, n * n / 48 + n ** 3 / 15, 17 * n ** 3 / 480];
  let x = xi, y = eta;
  b.forEach((c, i) => { const j = 2 * (i + 1); x -= c * Math.sin(j * xi) * Math.cosh(j * eta); y -= c * Math.cos(j * xi) * Math.sinh(j * eta); });
  const chi = Math.asin(Math.sin(x) / Math.cosh(y));
  let lat = chi;
  for (let i = 0; i < 6; i++) lat = 2 * Math.atan(Math.tan(Math.PI / 4 + chi / 2) * ((1 + Math.sqrt(e) * Math.sin(lat)) / (1 - Math.sqrt(e) * Math.sin(lat))) ** (Math.sqrt(e) / 2)) - Math.PI / 2;
  return [lat / RAD, zone * 6 - 183 + Math.atan(Math.sinh(y) / Math.cos(x)) / RAD];
}

let posts = null;
const CITIES = [{
  box: [22.13, 113.82, 22.57, 114.45], name: "Transport Department, Hong Kong", href: "https://data.gov.hk/en-data/dataset/hk-td-sm_4-traffic-data-strategic-major-roads",
  // Every 30 seconds: each lane's speed and how many passed
  async read() {
    posts ??= text("https://static.data.gov.hk/td/traffic-data-strategic-major-roads/info/traffic_speed_volume_occ_info.csv").then((t) => new Map(t.split(/\r?\n/).slice(1).map((line) => {
      const p = line.split(","), [lat, lng, , turn] = p.slice(-4);
      return [p[0], { lat: +lat, lng: +lng, turn: +turn }];
    }))).catch((e) => { posts = null; throw e; });
    const [where, page] = await Promise.all([posts, xml("https://resource.data.one.gov.hk/td/traffic-detectors/rawSpeedVol-all.xml")]), sum = new Map();
    for (const d of page.getElementsByTagName("detector")) {
      const id = d.getElementsByTagName("detector_id")[0]?.textContent, one = sum.get(id) ?? { lanes: 0, passed: 0, speed: 0, times: 0 };
      one.times++;
      const lanes = [...d.getElementsByTagName("lane")].filter((l) => l.getElementsByTagName("valid")[0]?.textContent === "Y");
      one.lanes = Math.max(one.lanes, lanes.length);
      for (const l of lanes) { const v = num(l, "volume"); if (v > 0) { one.passed += v; one.speed += v * num(l, "speed"); } }
      sum.set(id, one);
    }
    return [...sum].flatMap(([id, { lanes, passed, speed, times }]) => {
      const at = where.get(id);
      if (!at || !lanes || !Number.isFinite(at.lat)) return [];
      const pace = passed ? speed / passed / 3.6 : 15, each = passed / lanes / (30 * times); // a second, in each lane
      return [{ ...at, pace: clamp(pace / 11, .12, 1.5), full: clamp(each / Math.max(pace, 2) * 30, .04, 1) }]; // one every 30 m is a full street
    });
  },
}, {
  box: [40.3, -3.85, 40.56, -3.52], name: "Ayuntamiento de Madrid", href: "https://datos.madrid.es/dataset/202087-0-trafico-intensidad",
  // Every five minutes: how much of its room a street uses, and how freely it flows
  async read() {
    const page = await xml("https://informo.madrid.es/informo/tmadrid/pm.xml"), list = [];
    for (const p of page.getElementsByTagName("pm")) {
      const load = num(p, "carga"), flow = num(p, "nivelServicio"), x = num(p, "st_x"), y = num(p, "st_y");
      if (p.getElementsByTagName("error")[0]?.textContent === "S" || !(load >= 0) || !(x > 0)) continue;
      const [lat, lng] = fromGrid(x, y);
      list.push({ lat, lng, full: clamp(load / 70, .03, 1), pace: [1.1, .7, .4, .15][flow] ?? 1 });
    }
    return list;
  },
}];

/** Readings for the streets of a city: `near(route, way, at)` is the closest one on that street, or null. */
export async function readings(center, routes) {
  const city = CITIES.find((c) => within(center, c.box));
  if (!city) return null;
  const list = await city.read(), kx = METERS * Math.cos(center[0] * RAD), cells = new Map(), key = (x, y) => `${Math.floor(x / 60)},${Math.floor(y / 60)}`;
  for (const d of list) {
    d.x = (d.lng - center[1]) * kx; d.y = (d.lat - center[0]) * METERS;
    const k = key(d.x, d.y); cells.has(k) ? cells.get(k).push(d) : cells.set(k, [d]);
  }
  const on = new Map();
  for (const r of routes) {
    const found = new Map();
    let run = 0;
    r.points.slice(1).forEach((b, i) => {
      const a = r.points[i], l = r.lengths[i] || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
      for (let d = 0; d <= l; d += 40) {
        const x = a.x + ux * d, y = a.y + uy * d;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of cells.get(key(x + i * 60, y + j * 60)) ?? []) {
          const along = (p.x - a.x) * ux + (p.y - a.y) * uy, off = Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux);
          if (along < -15 || along > l + 15 || off > 28 || found.get(p)?.off <= off) continue;
          // Which way it counts, where that is known: a compass bearing
          const way = Number.isFinite(p.turn) ? Math.sign(Math.sin(p.turn * RAD) * ux + Math.cos(p.turn * RAD) * uy) : 0;
          found.set(p, { off, way, at: run + clamp(along, 0, l), p });
        }
      }
      run += l;
    });
    if (found.size) on.set(r.route, [...found.values()]);
  }
  const mean = list.length ? list.reduce((n, d) => n + d.full, 0) / list.length : null;
  return {
    name: city.name, href: city.href, counters: list.length, streets: on.size, mean,
    near(r, way, at) {
      let best = null, least = 700;
      for (const f of on.get(r?.route) ?? []) { const far = Math.abs(f.at - at); if (far < least && (!f.way || f.way === way)) { least = far; best = f.p; } }
      return best;
    },
  };
}
