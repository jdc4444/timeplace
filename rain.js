// The rain and snow falling now, over the Weather globe. Where radars stand, as they measured it about ten minutes ago
// (RainViewer). Everywhere else, as NASA's satellites last saw it (IMERG), a few hours ago. Both come as colored pictures;
// their own color keys turn them back into millimeters an hour, so that one look does for both.
import { breaths, createLayer } from "./clouds.js?v=2027.93";

const NASA = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=IMERG_Precipitation_Rate_30min&SRS=EPSG:4326&BBOX=-180,-90,180,90&FORMAT=image/png&TRANSPARENT=true";
const RADAR = "https://api.rainviewer.com/public/weather-maps.json";
// From the first color on, each step is 10^.025 times more in NASA's keys, and 1 dBZ more in the radar's
const NASA_RAIN = "00764e00784b007b48007e4500814200833e00863a008936008c32008e2e00912900942400971f00991a009c14009f0f00a20900a50303a70009aa0010ad0017b0001eb20026b5002db80035bb003dbd0045c0004ec30056c6005fc80068cb0072ce007bd10085d4008fd60099d900a3dc00aedf00b8e100c3e400cfe700daea00e6ec00efed00f2e600f5e000f7d900fad200fdca00ffc201ffb904ffb006ffa809ffa00cff980fff9011ff8814ff8117ff7a1aff731cff6c1fff6522ff5f25ff5927ff532aff4d2dff4730ff4233ff342cff2626ff2020ff1a1aff1313ff0d0dff0707ff0101fa0000f30000ed0000e70000e10000da0000d40000ce0000c80000c20000bb0000b50000af0000a90000a200009c00009600009000008a00008300007d00007700007100006a00006400005e00005800005200004b00004500003f0000390000330000";
const NASA_SNOW = "b1faeeaefaefaaf9efa7f8f0a4f8f1a1f7f29ef6f39bf5f498f4f495f1f392eef28febf18ce7f089e4ef86e0ee84dded81d9ec7ed5ea7cd1e979cde876c9e674c5e571c1e46fbde26db8e16ab4df68b0dd66abdc63a7da61a2d85f9ed75d99d55b95d35990d1578ccf5587cd5383cb517ec94f7ac74d75c54f73c44d70c54c6dc64b6ac74a66c94963ca485fcb465ccc4558cd4454ce4350d0424cd14048d23f44d33e40d43f3dd5413cd7433bd84539d94838da4a37db4d36dc5035de5334df5632e05931e15c30e25f2fe4632ee5662de66a2be76a25e86a1fe86b19e96d14e96f12e57010e1720fdd740dd9750cd5770bd1780acc790ac77a0ac17a09bc7b09b77b09b27b09ac7a08a77a08a279089d78089877079276078d74078872068370067d6e06786c067369056e6605696305635e045d59045654044f4f044849034244033c3f03363a0330";
const RADAR_RAIN = "88ddee6cd1eb51c5e836bae51baee200a3e0009ad50091ca0088bf007fb40077aa0070a300699c006295005b8e005588005180004e78004a70004768ffee00ffe000ffd200ffc500ffb700ffaa00ff9f00ff9500ff8b00ff8100ff4400f23600e62800d91b00cd0d00c10000a800008f00007600005d0000ffaaffff9fffff95ffff8bffff81ffff77ffff6cffff62ffff58ffff4effffffff"; // from 15 dBZ; anything weaker is mostly birds, dust and noise
const RADAR_SNOW = "bfffffb8f8ffb2f2ffabebffa5e5ff9fdfff98d8ff92d2ff8bcbff85c5ff7fbfff78b8ff72b2ff6babff65a5ff5f9fff5b9bff5898ff5595ff5292ff4f8fff4b8bff4888ff4585ff4282ff3f7fff3b7bff3878ff3575ff3272ff2f6fff2b6bff2868ff2565ff2262ff1f5fff1b5bff1858ff1555ff1252ff0f4fff0c4bff0948ff0645ff0242ff003fff003bff0038ff0035ff0032ff002fff002bff0028ff0025ff0022ff001fff001bff0018ff0015ff0012ff000fff000cff0009ff0006ff0002ff0000ff"; // from 10 dBZ

// color -> how much, 1 to 255, and whether it is snow. 255 is 50 mm an hour, 1 is a tenth of one.
const level = (mm) => Math.max(1, Math.min(255, Math.round(1 + 254 * Math.log(mm / .1) / Math.log(500))));
function key(...parts) {
  const map = new Map();
  for (const [colors, snow, amount] of parts) for (let k = 0; k < colors.length / 6; k++) {
    const c = parseInt(colors.slice(6 * k, 6 * k + 6), 16);
    if (!map.has(c)) map.set(c, level(amount(k)) | (snow ? 256 : 0));
  }
  return map;
}
const nasaKey = key([NASA_RAIN, false, (k) => .1 * 10 ** (.025 * k)], [NASA_SNOW, true, (k) => .1 * 10 ** (.025 * k)]);
const fromRadar = (dbz) => (10 ** (dbz / 10) / 200) ** (1 / 1.6); // Marshall and Palmer, 1948
const radarKey = key([RADAR_RAIN, false, (k) => fromRadar(k + 15)], [RADAR_SNOW, true, (k) => fromRadar(k + 10)]);

const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true });
async function image(url) {
  const resp = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!resp.ok || !/image/.test(resp.headers.get("content-type"))) throw new Error(`No picture (${resp.status})`);
  return createImageBitmap(await resp.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
}

let last = null;
async function satellites(day, wide) {
  const when = day ? `&TIME=${day}T12:00:00Z` : `&hour=${Math.floor(Date.now() / 18e5)}`; // a new one every half hour
  if (last?.when === when) return last.data;
  const ctx = canvas(wide, wide / 2);
  ctx.drawImage(await image(`${NASA}&WIDTH=${wide}&HEIGHT=${wide / 2}${when}`), 0, 0);
  last = { when, data: ctx.getImageData(0, 0, wide, wide / 2).data };
  return last.data;
}

// The whole world in tiles: the newest measurement, and how far the radars reach
async function radars(wide) {
  const { host, radar } = await (await fetch(RADAR, { signal: AbortSignal.timeout(15000) })).json();
  const path = radar.past.at(-1).path, z = wide > 1024 ? 2 : 1, n = 2 ** z, size = 512 * n;
  const sheet = async (address) => {
    const ctx = canvas(size, size);
    await Promise.all(Array.from({ length: n * n }, async (_, k) => ctx.drawImage(await image(address(k % n, Math.floor(k / n))), 512 * (k % n), 512 * Math.floor(k / n))));
    return ctx;
  };
  const [fell, blind] = await Promise.all([
    sheet((x, y) => `${host}${path}/512/${z}/${x}/${y}/2/0_1.png`),
    sheet((x, y) => `${host}/v2/coverage/0/512/${z}/${x}/${y}/0/0_0.png`),
  ]);
  // Blurred, so that one source passes into the other without a line
  const small = canvas(256, 256), soft = canvas(size, size);
  small.imageSmoothingQuality = soft.imageSmoothingQuality = "high";
  small.drawImage(blind.canvas, 0, 0, 256, 256);
  soft.drawImage(small.canvas, 0, 0, size, size);
  return { size, fell: fell.getImageData(0, 0, size, size).data, blind: soft.getImageData(0, 0, size, size).data };
}

const read = (data, at, map) => data[at + 3] < 255 ? 0 : map.get(data[at] << 16 | data[at + 1] << 8 | data[at + 2]) ?? 0;

// The radars answer first. Their part shows at once, and the satellites' joins it.
async function picture(day, wide, credit, put) {
  const safe = (p) => p.catch((error) => { console.warn("Rain:", error.message); return null; });
  const sky = safe(satellites(day, wide)), ground = day ? null : safe(radars(wide));
  if (ground) {
    const first = await Promise.race([sky.then(() => null), ground]);
    if (first) put(await joined(null, first, wide, credit));
  }
  const [nasa, radar] = await Promise.all([sky, ground]);
  if (!nasa && !radar) throw new Error("No rain picture");
  return joined(nasa, radar, wide, credit);
}

async function joined(nasa, radar, wide, credit) {
  const width = wide, height = wide / 2, data = new Uint8Array(width * height * 2), breathe = breaths();
  for (let y = 0; y < height; y++) {
    if (!(y % 16)) await breathe();
    const lat = Math.PI * (.5 - (y + .5) / height), m = radar && Math.floor(radar.size * (.5 - Math.asinh(Math.tan(lat)) / (2 * Math.PI)));
    for (let x = 0; x < width; x++) {
      const k = y * width + x;
      let much = nasa ? read(nasa, 4 * k, nasaKey) : 0, share = 0, snow = much >> 8;
      much &= 255;
      if (radar && m >= 0 && m < radar.size) {
        const at = 4 * (m * radar.size + Math.floor((x + .5) / width * radar.size));
        share = Math.max(0, 1 - radar.blind[at + 3] / 128); // 1 well inside the radars' reach, 0 at its edge
        const v = read(radar.fell, at, radarKey);
        if ((v & 255) * share > much * (1 - share)) snow = v >> 8;
        much = much * (1 - share) + (v & 255) * share;
      }
      data[2 * k] = much;
      data[2 * k + 1] = snow ? 255 : 0;
    }
  }
  credit({ radar: !!radar, nasa: !!nasa });
  return { data, width, height };
}

// A wash of blue that deepens with the rain; snow is paler and cooler
const FRAGMENT = `uniform sampler2D seen; uniform float much; uniform vec2 texel; varying vec2 at; varying float facing;
void main() {
  vec2 v = vec2(0.);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) v += texture2D(seen, at + texel * vec2(float(i), float(j))).rg * (i == 0 && j == 0 ? .2 : .1);
  float r = v.r, a = (.5 * smoothstep(.02, .25, r) + .32 * smoothstep(.3, .8, r)) * much * smoothstep(0., .25, facing);
  vec3 rain = mix(vec3(.45, .62, .82), vec3(.13, .24, .55), smoothstep(.2, .85, r)), snow = mix(vec3(.72, .76, .9), vec3(.5, .52, .76), smoothstep(.15, .8, r));
  gl_FragColor = vec4(mix(rain, snow, smoothstep(.1, .5, v.g)), a);
}`;

export const createRain = (THREE, parent, radius, today, credit, prepare) => createLayer(THREE, parent, radius, today, {
  name: "Rain", prepare, fragment: FRAGMENT, channels: 2, minutes: 10, order: 2.2, read: (day, wide, put) => picture(day, wide, credit, put),
});
