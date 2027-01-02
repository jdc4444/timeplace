// Keeps the land of every town that live-city.js builds for a listed place, so opening one doesn't wait for a far server.
// node scripts/build-land.mjs [part] [parts]: what is already kept stays. `node scripts/build-land.mjs index` then writes the list.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gzipSync, inflateSync } from "node:zlib";

const DATA = new URL("../data/", import.meta.url), OUT = new URL("land/", DATA);
mkdirSync(OUT, { recursive: true });
if (process.argv[2] === "index") {
  const spots = readdirSync(OUT).filter((f) => f.endsWith(".gz")).sort().map((f) => f.slice(0, -3).split("_").map(Number));
  writeFileSync(new URL("index.json", OUT), JSON.stringify(spots));
  console.log(spots.length, "kept");
  process.exit();
}
// The little of a browser that the heights need: a picture read into pixels
globalThis.window = globalThis;
globalThis.createImageBitmap = async (blob) => {
  const b = Buffer.from(await blob.arrayBuffer()), idat = [];
  const width = b.readUInt32BE(16), height = b.readUInt32BE(20), size = { 2: 3, 6: 4 }[b[25]];
  if (b[24] !== 8 || !size || b[28]) throw new Error("Another kind of picture");
  for (let at = 8; at < b.length;) { const n = b.readUInt32BE(at); if (b.toString("latin1", at + 4, at + 8) === "IDAT") idat.push(b.subarray(at + 8, at + 8 + n)); at += n + 12; }
  const raw = inflateSync(Buffer.concat(idat)), row = width * size, out = new Uint8ClampedArray(width * height * 4), px = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const kind = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const a = x >= size ? px[y * row + x - size] : 0, u = y ? px[(y - 1) * row + x] : 0, c = x >= size && y ? px[(y - 1) * row + x - size] : 0, p = a + u - c;
      const guess = [0, a, u, (a + u) >> 1, Math.abs(p - a) <= Math.abs(p - u) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - u) <= Math.abs(p - c) ? u : c][kind];
      px[y * row + x] = raw[y * (row + 1) + 1 + x] + guess;
    }
  }
  for (let i = 0; i < width * height; i++) { for (let k = 0; k < 3; k++) out[i * 4 + k] = px[i * size + k]; out[i * 4 + 3] = 255; }
  return { data: out, close() {} };
};
globalThis.OffscreenCanvas = class { getContext() { let image; return { drawImage(b) { image = b; }, getImageData: () => image }; } };
globalThis.URL.createObjectURL = () => "";

const { landName, make, packLand, surveyLand } = await import("../live-city.js");
const read = (f) => JSON.parse(readFileSync(new URL(f, DATA), "utf8")), cos = (lat) => Math.cos((lat * Math.PI) / 180);
const detailed = read("open-cities.json"), spots = [];
for (const { lat, lng } of [...read("events-2027.json"), ...read("acclaimed-places.json").places]) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  const within = (a, b, far) => Math.max(Math.abs(a - lat), Math.abs(b - lng) * cos(lat)) * 111195 < far;
  if (detailed.some(([, , a, b, reach]) => within(a, b, reach - 250)) || spots.some(([a, b]) => within(a, b, 600))) continue;
  spots.push([+lat.toFixed(4), +lng.toFixed(4)]);
}
const part = Number(process.argv[2]) || 0, parts = Number(process.argv[3]) || 1, todo = spots.filter((_, i) => i % parts === part), real = fetch, n = { built: 0, open: 0, failed: 0 };
// Whether the map has the town's houses is asked without its land
const offLand = (u, o) => String(u).includes("elevation-tiles") ? Promise.reject(new Error("not now")) : real(u, o);
const again = async (job) => { for (let t = 0; ; t++) try { return await job(); } catch (e) { if (t === 3) throw e; await new Promise((go) => setTimeout(go, 800 * (t + 1))); } };
console.log(spots.length, "spots,", todo.length, "here");
for (const [lat, lng] of todo) {
  const file = landName(lat, lng);
  if (existsSync(new URL(file, OUT))) continue;
  try {
    globalThis.fetch = offLand;
    const town = await again(() => make({ lat, lng, country: "xx", name: "" }, file, AbortSignal.timeout(20000)));
    globalThis.fetch = real;
    if (!town) { n.open++; continue; }
    writeFileSync(new URL(file, OUT), gzipSync(packLand(await again(() => surveyLand(lat, lng, AbortSignal.timeout(20000)))), { level: 9 }));
    n.built++;
  } catch (e) { n.failed++; console.warn(file, e.message); }
  if ((n.built + n.open) % 25 === 0) console.log(JSON.stringify(n));
}
console.log("done", JSON.stringify(n));
