// The clouds over the Weather globe: the world as the ring of weather satellites last saw it, a new picture every three hours.
// Heat pictures, so they work by night too. Contains modified EUMETSAT data.
const SEEN = "https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.1.1&request=GetMap&layers=mumi:worldcloudmap_ir108&srs=EPSG:4326&bbox=-180,-90,180,90&format=image/jpeg";
const CELLS = [72, 36]; // pieces of five degrees

async function picture(day, wide) {
  // Without a time it sends its newest. The hour in the address keeps the browser from showing last week's.
  const when = day ? `&time=${day}T12:00:00Z` : `&hour=${Math.floor(Date.now() / 36e5)}`;
  const resp = await fetch(`${SEEN}&width=${wide}&height=${wide / 2}${when}`, { signal: AbortSignal.timeout(45000) });
  if (!resp.ok || !/jpeg/.test(resp.headers.get("content-type"))) throw new Error("No cloud picture");
  const image = await createImageBitmap(await resp.blob()), canvas = document.createElement("canvas");
  canvas.width = image.width; canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  image.close();
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/** A breath between slices of work, so that the page keeps moving */
export function breaths(ms = 5) {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < ms) return;
    await new Promise((go) => setTimeout(go));
    since = performance.now();
  };
}

// Cold ground is as pale as a low cloud. What counts is how much colder a point is than the ground around it.
async function onlyClouds({ data, width, height }) {
  const [nx, ny] = CELLS, w = width / nx, h = height / ny, warm = new Float32Array(nx * ny), out = new Uint8Array(width * height);
  const breathe = breaths();
  for (let j = 0; j < ny; j++) { await breathe(); for (let i = 0; i < nx; i++) {
    const count = new Uint32Array(256);
    let all = 0;
    for (let y = Math.floor((j - 1) * h); y < (j + 2) * h; y += 3) for (let x = Math.floor((i - 1) * w); x < (i + 2) * w; x += 3) {
      if (y < 0 || y >= height) continue;
      const v = data[4 * (y * width + (x + width) % width)];
      if (v > 8) { count[v]++; all++; } // black is where no satellite looks
    }
    let v = 0;
    for (let n = 0; v < 255 && n < all * .2; v++) n += count[v];
    warm[j * nx + i] = all ? v : 255;
  } }
  const at = (i, j) => warm[Math.max(0, Math.min(ny - 1, j)) * nx + (i + nx) % nx], ease = (t) => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
  for (let y = 0; y < height; y++) {
    const edge = ease((66 - Math.abs(90 - 180 * (y + .5) / height)) / 12), v = y / h - .5, j = Math.floor(v), b = v - j; // the satellites see the far north and south too slantwise
    if (!edge) continue;
    if (!(y % 16)) await breathe();
    for (let x = 0; x < width; x++) {
      const k = y * width + x, seen = data[4 * k];
      if (seen < 9) continue;
      const u = x / w - .5, i = Math.floor(u), a = u - i;
      const ground = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
      out[k] = 255 * edge * ease((seen - ground - 14) / 80);
    }
  }
  return out;
}

const VERTEX = "varying vec2 at; varying float facing; void main() { at = uv; vec4 p = modelViewMatrix * vec4(position, 1.); facing = dot(normalize(normalMatrix * normal), normalize(-p.xyz)); gl_Position = projectionMatrix * p; }";
// White, and a little grey on the side away from the light, which is what makes them stand out from a pale sea
const FRAGMENT = `uniform sampler2D seen; uniform float much; uniform vec2 texel; varying vec2 at; varying float facing;
void main() {
  float c = texture2D(seen, at).r, lit = texture2D(seen, at + texel * vec2(-3., 3.)).r, shade = clamp((lit - c) * 1.5, 0., 1.);
  float a = max(c * .86, shade * .26) * much * smoothstep(0., .25, facing);
  gl_FragColor = vec4(mix(vec3(1.), vec3(.52, .57, .65), shade * (1. - c * .5)), a);
}`;

export const createClouds = (THREE, parent, radius, today, prepare) => createLayer(THREE, parent, radius, today, {
  name: "Clouds", prepare, fragment: FRAGMENT, channels: 1, minutes: 60, order: 2,
  read: async (day, wide) => { const map = await picture(day, wide); return { data: await onlyClouds(map), width: map.width, height: map.height }; },
});

/** One see-through shell over the globe with what was seen from above. `read` gives its picture for a day, or the newest. */
export function createLayer(THREE, parent, radius, today, { name, prepare, fragment, channels, minutes, order, read }) {
  const isNow = (key) => key?.startsWith("now ");
  let mesh = null, asked = "", shown = false, wanted = null, moving = 0;
  const wide = matchMedia("(pointer: coarse)").matches ? 1024 : 2048;
  function fade() {
    cancelAnimationFrame(moving);
    const from = performance.now(), start = mesh?.material.uniforms.much.value ?? 0, goal = shown && wanted && (asked === wanted || (isNow(asked) && isNow(wanted))) ? 1 : 0; // the last picture stays until the newer one is here
    const step = (now) => {
      if (!mesh) return;
      const t = Math.min(1, (now - from) / 700), m = start + (goal - start) * t;
      mesh.material.uniforms.much.value = m;
      mesh.visible = m > 0;
      if (t < 1) moving = requestAnimationFrame(step);
    };
    moving = requestAnimationFrame(step);
  }
  function draw(key, map) {
    const texture = new THREE.DataTexture(map.data, map.width, map.height, channels === 2 ? THREE.RGFormat : THREE.RedFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.flipY = true;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    if (!mesh) {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 64), new THREE.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: fragment, transparent: true, depthWrite: false,
        uniforms: { seen: { value: null }, much: { value: 0 }, texel: { value: new THREE.Vector2(1 / map.width, 1 / map.height) } },
      }));
      mesh.renderOrder = order; // over the land, under every city and name
      parent.add(mesh);
      mesh.visible = false;
    }
    mesh.material.uniforms.seen.value?.dispose();
    mesh.material.uniforms.seen.value = texture;
    asked = key;
    prepare?.(mesh, texture); // on the graphics card before it is looked at
    fade();
  }
  let waiting, turn = 0, loading = null;
  /** Shown on a day that has been seen: this one, or an earlier one. Nobody has seen tomorrow's.
      `early` fetches the newest before anyone looks, so that it is there at once. */
  return function show(on, day, early) {
    const now = today(), key = day > now ? null : day === now ? `now ${Math.floor(Date.now() / 6e4 / minutes)}` : day;
    const changed = on !== shown || key !== wanted;
    shown = on; wanted = key;
    if (changed) fade();
    if (!key || key === asked || key === loading || !(on || (early && !asked && isNow(key)))) return;
    clearTimeout(waiting);
    const mine = ++turn;
    loading = key;
    waiting = setTimeout(async () => {
      const put = (map) => { if (mine === turn) draw(key, map); };
      try { put(await read(day === now ? "" : day, wide, put)); }
      catch (error) { console.warn(name + ":", error.message); } // asked again later
      if (mine === turn) loading = null;
    }, isNow(key) ? 0 : 300); // the slider passes many days on its way to one
  };
}
