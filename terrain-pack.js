// Lossless transfer representation for the elevation samples used by the
// globe. Zero is reserved for unrepresented ocean, never for a land height.
// The encoder and coverage checks live in scripts/pack-terrain.mjs.
export function predictionContext(left, above, corner, right) {
  return 32 - Math.clz32(Math.abs(left - corner) + Math.abs(above - corner) + Math.abs(right - above));
}

export async function unpackTerrain(response, width, onDownloaded) {
  if (!response.ok) throw new Error("Terrain request failed");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const buffer = await new Response(stream).arrayBuffer();
  onDownloaded?.();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let p = 0;
  function word() {
    const value = view.getUint32(p, true);
    p += 4;
    return value;
  }
  if (word() !== width) throw new Error("Wrong terrain resolution");
  const length = word();
  const regions = JSON.parse(new TextDecoder().decode(bytes.subarray(p, p + length)));
  p += length;
  const runs = word();
  const cursors = new Uint32Array(11);
  let end = p + cursors.byteLength + 8 * runs;
  for (let c = 0; c < cursors.length; ++c) {
    cursors[c] = end;
    end += word();
  }
  if (end !== buffer.byteLength) throw new Error("Truncated terrain");
  const data = new Uint8Array((width * width) / 2);
  for (let r = 0; r < runs; ++r) {
    const first = word(),
      last = word();
    if (last > data.length || first >= last) throw new Error("Invalid terrain run");
    let left = 0;
    for (let i = first; i < last; ++i) {
      const above = i >= width ? data[i - width] : 0;
      const c =
        i >= width + 1 ? predictionContext(left, above, data[i - width - 1], data[i - width + 1]) : 0;
      left = data[i] = (((left + above) >> 1) + bytes[cursors[c]++]) & 255;
    }
  }
  return { data, regions };
}

// The active browser rasterizes its own coastlines. Each nonzero land pixel
// must have the entire bilinear footprint, even at anti-aliased edges.
export function coversLand(data, mask, width) {
  if (!mask || mask.length !== data.length) return false;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const x = i % width;
    const left = x ? i - 1 : i,
      right = x + 1 === width ? i : i + 1;
    if (!data[i] || !data[left] || !data[right]) return false;
    if (i >= width && !(data[i - width] && data[left - width] && data[right - width])) return false;
    if (i + width < mask.length && !(data[i + width] && data[left + width] && data[right + width]))
      return false;
  }
  return true;
}
