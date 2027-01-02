// Reads the map's vector tiles, in the page and in a worker.
// ---- Vector tiles: the small part of the format that is needed ----
function reader(bytes) {
  let at = 0;
  const int = () => { let v = 0, s = 1, b; do { b = bytes[at++]; v += (b & 127) * s; s *= 128; } while (b > 127); return v; };
  return {
    int, get more() { return at < bytes.length; },
    bytes() { const n = int(); return bytes.subarray(at, at += n); },
    skip(kind) { if (kind === 0) int(); else if (kind === 1) at += 8; else if (kind === 2) at += int(); else at += 4; },
    double() { at += 8; return new DataView(bytes.buffer, bytes.byteOffset + at - 8, 8).getFloat64(0, true); },
    float() { at += 4; return new DataView(bytes.buffer, bytes.byteOffset + at - 4, 4).getFloat32(0, true); },
  };
}
const text = new TextDecoder(), zig = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
function each(bytes, on) { const r = reader(bytes); while (r.more) { const k = r.int(); if (!on[k >> 3]) r.skip(k & 7); else on[k >> 3](r); } }
function valueOf(bytes) {
  let v = null;
  each(bytes, { 1: (r) => { v = text.decode(r.bytes()); }, 2: (r) => { v = r.float(); }, 3: (r) => { v = r.double(); }, 4: (r) => { v = r.int(); }, 5: (r) => { v = r.int(); }, 6: (r) => { v = zig(r.int()); }, 7: (r) => { v = !!r.int(); } });
  return v;
}
export function decode(bytes, wanted) {
  const out = {};
  each(bytes, { 3: (r) => {
    const layer = r.bytes(), features = [], keys = [], values = [];
    let name = "", extent = 4096;
    each(layer, { 1: (q) => { name = text.decode(q.bytes()); }, 2: (q) => features.push(q.bytes()), 3: (q) => keys.push(text.decode(q.bytes())), 4: (q) => values.push(q.bytes()), 5: (q) => { extent = q.int(); } });
    if (!wanted.has(name)) return;
    const known = [];
    out[name] = features.map((f) => {
      const tags = {}, lines = [];
      let type = 0;
      each(f, {
        2: (q) => { const list = reader(q.bytes()); while (list.more) { const k = list.int(), v = list.int(); tags[keys[k]] = known[v] ??= valueOf(values[v]); } },
        3: (q) => { type = q.int(); },
        4: (q) => {
          const g = reader(q.bytes());
          let x = 0, y = 0, line = null;
          while (g.more) {
            const c = g.int(), times = c >> 3;
            if ((c & 7) === 7) continue; // a ring closes by itself
            for (let n = 0; n < times; n++) {
              x += zig(g.int()); y += zig(g.int());
              if ((c & 7) === 1) lines.push(line = []);
              line.push([x / extent, y / extent]);
            }
          }
        },
      });
      return { type, tags, lines };
    });
  } });
  return out;
}
