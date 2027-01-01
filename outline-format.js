// A gzip stream containing the original GeoJSON with point lists replaced
// by their lengths, one newline, then pairs of longitude/latitude deltas.
// Negative lengths flag lines that need six decimals instead of three.
export async function unpackOutlines(response) {
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let offset = bytes.indexOf(10);
  if (offset < 0) throw new Error("Missing outline metadata");
  const geo = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset++)));
  function delta() {
    let n = 0;
    for (let shift = 0; shift <= 28 && offset < bytes.length; shift += 7) {
      const b = bytes[offset++];
      n |= (b & 127) << shift;
      if (b < 128) return (n >>> 1) ^ -(n & 1);
    }
    throw new Error("Invalid coordinate");
  }
  function line(size) {
    if (Array.isArray(size)) return size.map(line);
    const scale = size < 0 ? 1e6 : 1e3;
    const coords = [];
    let x = 0, y = 0;
    for (let i = 0; i < Math.abs(size); i++) {
      x += delta();
      y += delta();
      coords.push([x / scale, y / scale]);
    }
    return coords;
  }
  for (const { geometry } of geo.features) geometry.coordinates = line(geometry.coordinates);
  if (offset !== bytes.length) throw new Error("Extra outline data");
  return geo;
}
