// World-space mineral grain. Triangular gradient noise avoids square cells. Two
// inclined projections keep the pattern continuous across corners and domes.
const MARKS = `
  float swStone(vec2 p) {
    vec2 cell = floor(p + dot(p,vec2(.3660254)));
    vec2 a = p - cell + dot(cell,vec2(.21132487));
    vec2 step1 = a.x > a.y ? vec2(1,0) : vec2(0,1);
    vec2 b = a - step1 + .21132487, c = a - .57735027;
    vec3 x = vec3(a.x,b.x,c.x), y = vec3(a.y,b.y,c.y);
    vec3 fall = max(.5 - x*x - y*y, 0.);
    fall *= fall;
    vec3 i = cell.x + vec3(0.,step1.x,1.);
    vec3 j = cell.y + vec3(0.,step1.y,1.);
    vec3 h = fract(i*.3183099 + j*.7548777);
    h = fract(h * (h + 33.33) * (h + 7.17));
    vec3 gx = 2.*fract(h*13.7)-1., gy = 2.*fract(h*37.1)-1.;
    return 52. * dot(fall*fall, gx*x + gy*y);
  }
`;
const AGED = `
    float swRough = 1.0, swDeep = 1.0;
    float swPixel = max(length(dFdx(vPos)), length(dFdy(vPos)));
    if (!yard) {
      float l = dot(paint, vec3(0.3, 0.59, 0.11));
      paint = mix(vec3(l) * vec3(1.02, 1.0, 0.965), paint, 0.80);
      paint *= 1.0 - 0.07 * smoothstep(0.6, 0.95, l);
      bool sheer = !roof && facade > 0.5 && facade < 1.5;
      float age = (sheer ? .16 : .65 + .35 * pick) * (1. - smoothstep(.65, 2.5, swPixel));
      #ifdef MODEL
      age *= 1.2;
      #endif
      if (age > 0.) {
        vec2 q = vec2(vPos.x + .47*vPos.y, vPos.z - .81*vPos.y) + pick*29.;
        vec2 r = vec2(.74*vPos.x - .67*vPos.z, vPos.y + .31*vPos.z + .34*vPos.x);
        float patina = swStone(q*.062);
        // Keep roof aggregate isotropic even on wide horizontal spans.
        if (roof) r = vec2(.8*q.x-.6*q.y,.6*q.x+.8*q.y);
        float mineral = swPixel < .65 ? swStone(r*.39 + patina*.16) * (1.-smoothstep(.2,.65,swPixel)) : 0.;
        float grit = swPixel < .09 ? swStone(q*3.1) * (1.-smoothstep(.025,.09,swPixel)) : 0.;
        paint *= 1. + age * (vec3(.093,.104,.12)*patina + .06*mineral + .08*grit);
        swRough += age * (.045*mineral + .12*grit);
        #ifdef MODEL
        // Individual stones on upright masonry, with mortar thinner than a block.
        if (!roof && !sheer && abs(n.y) < .12 && swPixel < .32) {
          float row = vPos.y / .62;
          float line = dot(vPos.xz,vec2(-n.z,n.x)) / 1.25 + .5*mod(floor(row),2.);
          float joint = max(band(row,0.,.052,swPixel/.62),band(line,0.,.026,swPixel/1.25));
          float stone = hash(vec3(floor(line),floor(row),pick)) - .5;
          paint *= 1. + (1.-smoothstep(.10,.32,swPixel))*(.14*stone - .20*joint*(1.-smoothstep(.06,.20,swPixel)));
        }
        #else
        if (!roof && !inner && tall > 0. && abs(n.y) < .15) {
          float drop = max(tall - vWall.y, 0.);
          float damp = exp(-max(wallHeight,0.) / (1.3 + .6*mineral));
          paint *= 1. - age * vec3(.15,.17,.21)*damp;
          swDeep -= age * .28 * exp(-drop/1.35);
          // Subtle joint shadows on large blank masonry faces only.
          if (known && facade > 4.5 && use < 4.5 && tall > 9. && swPixel < .38) {
            float course = .52 + .22*pick;
            float row = vPos.y/course;
            float seam = band(row,0.,.06,swPixel/course);
            float edge = smoothstep(.16,.32,drop) - smoothstep(.33,.68,drop);
            paint *= 1. - (.18*seam + .14*edge)*(1.-smoothstep(.12,.38,swPixel));
          }
          if (drop < 6. && swPixel < .32) {
            float runoff = swStone(vec2(dot(vPos.xz,vec2(-n.z,n.x)),vPos.y*.085));
            paint *= 1. - age*.17*max(runoff,0.)*(1.-smoothstep(0.,6.,drop))*(1.-smoothstep(.08,.32,swPixel));
          }
        }
        #endif
      }
    }
`;
// Replace only the synthetic membrane pass. Preserve photo roofs, regional
// metalwork, pitched tiles, snow and near-field material maps.
const MEMBRANE = /      \/\/ A flat roof is coated in strips[^\n]*\n      if [^\n]+\{\n        vec2 at = [^\n]*\n        float size = [^\n]*\n        float strip = [^\n]*\n(?:        [^\n]*\n){4}      \}/;
const TONE = /\n\s*\/\/ The "needs help" view tints each building[^\n]*\n\s*vec3 tone = uTone\[0\];/;
const END = /\n\s*gl_FragColor = vec4\(haze\(lit, vDist, vPos\) \+ lamps/;
// The picture of the country round a town says in its transparency where lamps stand (see country-round.js). Other pictures have none.
const ROUND = "vec3 c = mix(uWild, texture2D(uBeyond, vec2(vPos.x, -vPos.z) / (2.0 * uHalf) + 0.5).rgb, uSeen);", LAST = "gl_FragColor = vec4(haze(c, vDist, vPos), 1.0);";
export function lit(source) {
  if (!source.includes(ROUND) || !source.includes(LAST) || !source.includes("uniform float uNight")) return source;
  return source.replace(ROUND, "vec4 swRound = texture2D(uBeyond, vec2(vPos.x, -vPos.z) / (2.0 * uHalf) + 0.5); vec3 c = mix(uWild, swRound.rgb, uSeen);")
    .replace(LAST, "gl_FragColor = vec4(haze(c, vDist, vPos) + vec3(1.0, 0.66, 0.30) * (1.0 - swRound.a) * 2.2 * uSeen * uNight, 1.0);");
}
export function weathered(source) {
  const light = "vec3 ambient = uShade * skylight(n);\n    vec3 light = ambient + uBeam * sun * 0.7;", start = "// Soft uneven patches, one to a unit.";
  if (!TONE.test(source) || !END.test(source) || !source.includes(light) || !source.includes(start)) return source;
  return source.replace(MEMBRANE, "")
    // Metal seams belong on slopes. Wash out subpixel highlights before they flicker.
    .replace("paint*=1.0+.45*roofSeam*fade;", "paint*=1.0+.17*roofSeam*fade*(1.-smoothstep(.85,.99,n.y))*(1.-pictured);")
    .replace("1.03 - 0.2 * band(at.x / 0.9, 0.0, 0.12, px.x / 0.9)", "1.0 + (0.012 - 0.10 * band(at.x / 0.9, 0.0, 0.12, px.x / 0.9)) * (1.0 - smoothstep(0.1,0.34,px.x))")
    .replace(start, MARKS + "  " + start).replace(TONE, (all) => AGED + all)
    // A face turned from the sun lies in real shade, and deeper the closer it is to the ground and the eaves
    .replace(light, `vec3 ambient = uShade * skylight(n) * (roof ? 0.97 : mix(0.84, 0.99, smoothstep(0.0, 20.0, max(wallHeight, 0.0)))) * swDeep;
    vec3 light = ambient + uBeam * sun * 0.77 * swRough;`)
    // Bright faces keep their marks instead of burning out to white
    .replace(END, (all) => "\n    lit = mix(lit, min(lit, 0.68 + 0.27 * (1.0 - exp(-max(lit - 0.68, 0.0) / 0.27))), 1.0 - uNight);" + all);
}

// The city builder emits independent faces for each tier of a dome. Share their
// lighting at coincident vertices before the first GPU upload. Never weld the
// geometry itself or change its silhouette, colour, UVs or building identifiers.
export function softenDomes({ child }) {
  const a = child.geometry?.attributes;
  if (!a?.aTurn || !a.aWall || !a.aLow || !a.position || child.material?.defines?.MODEL !== undefined) return;
  const { aTurn: turn, aWall: wall, aLow: low, position } = a;
  const n = turn.array, w = wall.array, id = low.array, p = position.array;
  if (!(n instanceof Int16Array) || !turn.normalized || turn.itemSize !== 4 ||
      !(p instanceof Float32Array) || position.itemSize !== 3 ||
      !(w instanceof Float32Array) || wall.itemSize !== 2 ||
      !(id instanceof Float32Array) || low.itemSize !== 2) return;
  // Domes use (0,-1) throughout, unlike pitched roofs with eave distances.
  // Skip through ordinary city blocks without allocating per vertex.
  const cap = i => w[i*2] === 0 && w[i*2+1] === -1 && n[i*4+1] > 0 && n[i*4+1] < 32767;
  for (let i = 0; i < turn.count; i += 16) {
    if (!cap(i)) continue;
    const same = j => cap(j) && id[j*2] === id[i*2] && id[j*2+1] === id[i*2+1];
    let start = i, end = i+1;
    while (start > 0 && same(start-1)) start--;
    while (end < turn.count && same(end)) end++;
    i = end-1;
    if (end-start < 48) continue;
    let min = 32767, max = 0;
    for (let j = start; j < end; j++) {
      min = Math.min(min,n[j*4+1]);
      max = Math.max(max,n[j*4+1]);
    }
    // Require both steep sides and a shallow crown. Exclude cones and hips.
    if (min > 13000 || max < 29000) continue;
    const groups = new Map();
    for (let j = start; j < end; j++) {
      const k = j*3, key = p[k]+','+p[k+1]+','+p[k+2];
      let group = groups.get(key);
      if (!group) groups.set(key, group = []);
      group.push(j*4);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      let x = 0, y = 0, z = 0;
      for (const k of group) { x += n[k]; y += n[k+1]; z += n[k+2]; }
      const length = Math.hypot(x,y,z);
      // Preserve sharp folds, including ribs on a compound roof.
      if (group.some(k => n[k]*x + n[k+1]*y + n[k+2]*z < .82*32767*length)) continue;
      for (const k of group) {
        n[k] = Math.round(32767*x/length);
        n[k+1] = Math.round(32767*y/length);
        n[k+2] = Math.round(32767*z/length);
      }
    }
  }
}
