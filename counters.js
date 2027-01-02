// The traffic counters of cities that let everyone read them: what they say is turned here into one form, for the map
// (live-traffic.js) and for the hourly collector (scripts/keep-traffic.mjs). `full` is how much of its room a street uses,
// 0 to 1, and `pace` how fast it moves against an open street.
const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const inside = (t, tag) => new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(t)?.[1];
const num = (t, tag) => { const v = inside(t, tag); return v == null || v === "" ? NaN : Number(v.replace(",", ".")); };
const each = (t, tag) => t.match(new RegExp(`<${tag}>[\\s\\S]*?</${tag}>`, "g")) ?? [];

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

export const CITIES = {
  hk: {
    box: [22.13, 113.82, 22.57, 114.45], zone: "Asia/Hong_Kong", name: "Hong Kong Transport Department", href: "https://data.gov.hk/en-data/dataset/hk-td-sm_4-traffic-data-strategic-major-roads",
    url: "https://resource.data.one.gov.hk/td/traffic-detectors/rawSpeedVol-all.xml",
    posts: "https://static.data.gov.hk/td/traffic-data-strategic-major-roads/info/traffic_speed_volume_occ_info.csv",
    // Every minute: each lane's speed and how many passed in 30 seconds
    read(page, posts) {
      const where = new Map(posts.split(/\r?\n/).slice(1).map((line) => { const p = line.split(","), [lat, lng, , turn] = p.slice(-4); return [p[0], { lat: +lat, lng: +lng, turn: +turn }]; })), sum = new Map();
      for (const d of each(page, "detector")) {
        const id = inside(d, "detector_id"), one = sum.get(id) ?? { lanes: 0, passed: 0, speed: 0, times: 0 }, lanes = each(d, "lane").filter((l) => inside(l, "valid") === "Y");
        one.times++; one.lanes = Math.max(one.lanes, lanes.length);
        for (const l of lanes) { const v = num(l, "volume"); if (v > 0) { one.passed += v; one.speed += v * num(l, "speed"); } }
        sum.set(id, one);
      }
      return [...sum].flatMap(([id, { lanes, passed, speed, times }]) => {
        const at = where.get(id);
        if (!at || !lanes || !Number.isFinite(at.lat)) return [];
        const pace = passed ? speed / passed / 3.6 : 15, many = passed / lanes / (30 * times); // a second, in each lane
        return [{ id, ...at, pace: clamp(pace / 11, .12, 1.5), full: clamp(many / Math.max(pace, 2) * 30, .04, 1) }]; // one every 30 m is a full street
      });
    },
  },
  madrid: {
    box: [40.3, -3.85, 40.56, -3.52], zone: "Europe/Madrid", name: "Ayuntamiento de Madrid", href: "https://datos.madrid.es/dataset/202087-0-trafico-intensidad",
    url: "https://informo.madrid.es/informo/tmadrid/pm.xml",
    // Every five minutes: how much of its room a street uses, and how freely it flows
    read(page) {
      return each(page, "pm").flatMap((p) => {
        const load = num(p, "carga"), flow = num(p, "nivelServicio"), x = num(p, "st_x"), y = num(p, "st_y");
        if (inside(p, "error") === "S" || !(load >= 0) || !(x > 0)) return [];
        const [lat, lng] = fromGrid(x, y);
        return [{ id: inside(p, "idelem"), lat, lng, full: clamp(load / 70, .03, 1), pace: [1.1, .7, .4, .15][flow] ?? 1 }];
      });
    },
  },
};
