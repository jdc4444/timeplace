// The clouds over the Weather globe: the world as the ring of weather satellites last saw it, a new picture every three hours.
// Heat pictures, so they work by night too. Contains modified EUMETSAT data.
// Drawn as a soft white with fine white strands combed through it. The strands lie along the wind of that hour (NOAA's global model).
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

// Which way the air moves, every two degrees: east and north, in meters a second. Two grids of plain numbers, as OPeNDAP sends them.
const AIR = "https://pae-paha.pacioos.hawaii.edu/erddap/griddap/ncep_global.dods", NX = 180, NY = 91;
async function wind(when) {
  const part = (name) => `${name}.${name}%5B(${when})%5D%5B(-90):4:(90)%5D%5B(0):4:(358)%5D`;
  const resp = await fetch(`${AIR}?${part("ugrd10m")},${part("vgrd10m")}`, { signal: AbortSignal.timeout(45000) });
  if (!resp.ok) throw new Error(`No wind (${resp.status})`);
  const bytes = await resp.arrayBuffer(), head = new TextDecoder("latin1").decode(bytes.slice(0, 4000)).indexOf("\nData:\n") + 7;
  const size = 4 * NX * NY, grid = head < 7 ? 0 : (bytes.byteLength - head) / 2; // each: its length twice, its numbers, and then maybe its axes
  const view = new DataView(bytes), field = new Float32Array(2 * NX * NY);
  if (grid < size + 8 || view.getUint32(head) !== NX * NY || view.getUint32(head + grid) !== NX * NY) throw new Error("Wind in another shape");
  for (let k = 0; k < NX * NY; k++) for (let n = 0; n < 2; n++) field[2 * k + n] = view.getFloat32(head + n * grid + 8 + 4 * k);
  return field;
}

const STRANDS = 11000, STEPS = 12, WIDTH = .55; // a little over half a pixel to each side
/** The strands for one cloud picture: where they run, how thick the cloud is there. Worked out once; the graphics card moves the light along them. */
async function comb({ data, width: w, height: h }, field, radius) {
  const points = STRANDS * STEPS, spot = new Float32Array(points * 6), side = new Float32Array(points * 6), run = new Float32Array(points * 6), ink = new Float32Array(points * 2), index = [];
  const cover = (x, y, z) => {
    const lon = (-Math.atan2(z, x) / (2 * Math.PI) + .5) * w - .5, lat = (.5 - Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI) * h - .5;
    const i = Math.floor(lon), j = Math.max(0, Math.min(h - 2, Math.floor(lat))), a = lon - i, b = Math.max(0, Math.min(1, lat - j)), at = (m, n) => data[n * w + (m % w + w) % w];
    return ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b) / 255;
  };
  const breathe = breaths();
  for (let i = 0; i < STRANDS; i++) {
    if (!(i % 100)) await breathe();
    let x, y, z, tries = 0;
    do { // more of them where the cloud is thicker
      y = 2 * Math.random() - 1;
      const l = 2 * Math.PI * Math.random(), c = Math.sqrt(1 - y * y);
      x = c * Math.cos(l); z = c * Math.sin(l);
    } while (cover(x, y, z) < .07 + .6 * Math.random() ** 1.6 && ++tries < 60);
    const seed = Math.random(), pace = .7 + .6 * Math.random(), bend = 2 * Math.PI * Math.random(), far = (.06 + .05 * Math.random()) / (STEPS - 1);
    for (let k = 0; k < STEPS; k++) {
      const n = 2 * (i * STEPS + k), s = k / (STEPS - 1), c = Math.max(.02, Math.hypot(x, z));
      const lat = Math.round(Math.asin(Math.max(-1, Math.min(1, y))) * 90 / Math.PI + 45), lon = Math.round((-Math.atan2(z, x) * 90 / Math.PI + NX) % NX) % NX, q = 2 * (lat * NX + lon);
      const u = field[q], v = field[q + 1], speed = Math.hypot(u, v) || 1e-6;
      const dx = (z * u - y * x * v) / c / speed, dy = c * v / speed, dz = (-x * u - y * z * v) / c / speed; // along the wind
      const ox = y * dz - z * dy, oy = z * dx - x * dz, oz = x * dy - y * dx, sway = .0022 * Math.sin(5 * s + bend), thick = Math.min(1, cover(x, y, z) * 1.7); // and across it
      for (let e = 0; e < 2; e++) {
        const sign = e ? 1 : -1;
        spot.set([radius * (x + ox * sway), radius * (y + oy * sway), radius * (z + oz * sway)], 3 * (n + e));
        side.set([sign * ox, sign * oy, sign * oz], 3 * (n + e));
        run.set([s, seed, pace], 3 * (n + e));
        ink[n + e] = thick;
      }
      if (k < STEPS - 1) index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      x += dx * far; y += dy * far; z += dz * far;
      const len = Math.hypot(x, y, z); x /= len; y /= len; z /= len;
    }
  }
  return { position: spot, side, run, ink, index };
}

const VERTEX = "varying vec2 at; varying float facing; void main() { at = uv; vec4 p = modelViewMatrix * vec4(position, 1.); facing = dot(normalize(normalMatrix * normal), normalize(-p.xyz)); gl_Position = projectionMatrix * p; }";
// Only white. Fainter once the strands are there to carry it.
const FRAGMENT = `uniform sampler2D seen; uniform float much, combed; uniform vec2 texel; varying vec2 at; varying float facing;
void main() {
  float c = 0.;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) c += texture2D(seen, at + 2.5 * texel * vec2(float(i), float(j))).r * (3. - abs(float(i))) * (3. - abs(float(j))) / 81.;
  gl_FragColor = vec4(vec3(1.), smoothstep(.04, .8, c) * mix(.85, .5, combed) * much * smoothstep(0., .35, facing));
}`;
const STRAND_VERTEX = `attribute vec3 side, run; attribute float ink; uniform float px, time; varying float a;
void main() {
  float turn = fract(time * .09 * run.z + run.y), head = mix(.15, .85, turn), body = 1. - smoothstep(.1, .55, abs(run.x - head));
  vec4 p = modelViewMatrix * vec4(position + side * px * (.5 + ink), 1.);
  float facing = dot(normalize(normalMatrix * normalize(position)), normalize(-p.xyz));
  a = ink * body * sin(3.14159 * turn) * smoothstep(0., .3, facing) * smoothstep(0., .08, run.x) * (1. - smoothstep(.92, 1., run.x));
  gl_Position = projectionMatrix * p;
}`;
const STRAND_FRAGMENT = "uniform float much, combed; varying float a; void main() { gl_FragColor = vec4(vec3(1.), a * much * combed); }";

/** The clouds over the globe: `show(on, day, early)` */
export function createClouds(THREE, parent, radius, today, prepare) {
  const isNow = (key) => key?.startsWith("now ");
  const still = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(pointer: coarse)").matches ? 1024 : 2048;
  const much = { value: 0 }, combed = { value: 0 }, time = { value: 0 }, px = { value: .002 };
  let mesh = null, strands = null, asked = "", shown = false, wanted = null, moving = 0, before = 0;
  function fade() {
    cancelAnimationFrame(moving);
    const from = performance.now(), start = much.value, goal = shown && wanted && (asked === wanted || (isNow(asked) && isNow(wanted))) ? 1 : 0; // the last picture stays until the newer one is here
    const step = (now) => {
      if (!mesh) return;
      const t = Math.min(1, (now - from) / 700), m = start + (goal - start) * t;
      much.value = m;
      mesh.visible = m > 0;
      if (t < 1) moving = requestAnimationFrame(step);
    };
    moving = requestAnimationFrame(step);
  }
  function draw(key, map) {
    const texture = new THREE.DataTexture(map.data, map.width, map.height, THREE.RedFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.flipY = true;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    if (!mesh) {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 64), new THREE.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
        uniforms: { seen: { value: null }, much, combed, texel: { value: new THREE.Vector2(1 / map.width, 1 / map.height) } },
      }));
      mesh.renderOrder = 2; // over the land, under every city and name
      parent.add(mesh);
      mesh.visible = false;
    }
    mesh.material.uniforms.seen.value?.dispose();
    mesh.material.uniforms.seen.value = texture;
    if (strands && !(isNow(key) && isNow(asked))) { strands.visible = false; combed.value = 0; } // another day's strands do not fit
    asked = key;
    prepare?.(mesh, texture); // on the graphics card before it is looked at
    fade();
  }
  function lay(hair) {
    const shape = new THREE.BufferGeometry();
    for (const name of ["position", "side", "run", "ink"]) shape.setAttribute(name, new THREE.BufferAttribute(hair[name], name === "ink" ? 1 : 3));
    shape.setIndex(hair.index);
    if (!strands) {
      strands = new THREE.Mesh(shape, new THREE.ShaderMaterial({
        vertexShader: STRAND_VERTEX, fragmentShader: STRAND_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { much, combed, time, px },
      }));
      strands.frustumCulled = false;
      strands.renderOrder = 2.1;
      strands.onBeforeRender = (renderer, scene, camera) => {
        const now = performance.now(), dt = Math.min(.05, (now - before) / 1000);
        before = now;
        combed.value = Math.min(1, combed.value + dt);
        if (!still.matches) time.value = (time.value + dt) % 1e4;
        px.value = WIDTH * 2 * Math.max(.05, camera.position.length() - radius) * Math.tan(camera.fov * Math.PI / 360) / (renderer.domElement.clientHeight || 800);
      };
      mesh.add(strands);
    } else {
      strands.geometry.dispose();
      strands.geometry = shape;
    }
    strands.visible = true;
  }
  let waiting, turn = 0, loading = null;
  /** Shown on a day that has been seen: this one, or an earlier one. Nobody has seen tomorrow's.
      `early` fetches the newest before anyone looks, so that it is there at once. */
  return function show(on, day, early) {
    const now = today(), key = day > now ? null : day === now ? `now ${Math.floor(Date.now() / 36e5)}` : day;
    const changed = on !== shown || key !== wanted;
    shown = on; wanted = key;
    if (changed) fade();
    if (!key || key === asked || key === loading || !(on || (early && !asked && isNow(key)))) return;
    clearTimeout(waiting);
    const mine = ++turn;
    loading = key;
    waiting = setTimeout(async () => {
      const hour = isNow(key) ? new Date(Math.round(Date.now() / 108e5) * 108e5).toISOString().slice(0, 19) + "Z" : `${day}T12:00:00Z`;
      const air = wind(hour).catch((error) => { console.warn("Cloud strands:", error.message); return null; }); // the soft white does without
      let map = null;
      try {
        const seen = await picture(isNow(key) ? "" : day, wide);
        map = { data: await onlyClouds(seen), width: seen.width, height: seen.height };
        if (mine === turn) draw(key, map);
      } catch (error) { console.warn("Clouds:", error.message); } // asked again later
      if (mine === turn) loading = null;
      const field = map && await air;
      if (!field || mine !== turn) return;
      const hair = await comb(map, field, radius * 1.001);
      if (mine === turn) lay(hair);
    }, isNow(key) ? 0 : 300); // the slider passes many days on its way to one
  };
}
