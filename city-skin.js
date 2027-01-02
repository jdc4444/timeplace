// What the walls and roofs of a 3D city are made of. OpenCities paints every face one clean, even color, which reads as
// plastic. Here the color ages: plaster bleaches in patches, rain runs down from the eaves, the street splashes the
// lowest courses, roofs collect dirt, and a rough face never takes the sun evenly. It is worked out in the program that
// draws them, for each dot, so it needs no pictures and nothing to load. Each mark fades before it is too small to see.
// Should that program ever read differently, nothing matches and it looks as it always did.
const MARKS = `
  // Soft patches from 0 to 1, about one to a unit
  float swDotty(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float swPatch(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(swDotty(i), swDotty(i + vec2(1, 0)), f.x), mix(swDotty(i + vec2(0, 1)), swDotty(i + 1.), f.x), f.y); }
`;
const AGED = `
    float swRough = 1.0, swDeep = 1.0;
    if (!yard) {
      float seedy = mod(seed, 97.0) * 3.7, m = max(length(dFdx(vPos)), length(dFdy(vPos)));
      bool level = abs(n.y) > 0.5;
      float along = dot(vPos.xz, vec2(-n.z, n.x) / max(length(n.xz), 0.001));
      vec2 q = (level ? vPos.xz : vec2(along, vPos.y)) + seedy;
      float broad = 0.6 * swPatch(q * 0.075) + 0.4 * swPatch(q * 0.21 + 9.0);
      float patchy = mix(swPatch(q * 0.85 + 4.0), 0.5, smoothstep(0.45, 1.3, m)), grit = mix(swPatch(q * 7.0), 0.5, smoothstep(0.05, 0.18, m));
      float age = 0.45 + 0.55 * hash(vec3(seed, 2.2, 9.1));
      bool sheer = facade > 0.5 && facade < 1.5;
      if (sheer && !roof) age *= 0.25;
      #ifdef MODEL
      age *= 0.87;
      #endif
      // No wall is as pure as its paint, and none as white as paper
      float l = dot(paint, vec3(0.3, 0.59, 0.11));
      paint = mix(vec3(l) * vec3(1.02, 1.0, 0.965), paint, SATURATION);
      paint *= 1.0 - 0.07 * smoothstep(0.6, 0.95, l);
      // Bleached and stained in broad patches, worn in small ones
      paint *= 1.0 + age * (0.23 * (broad - 0.5) + 0.20 * (patchy - 0.5) + 0.16 * (grit - 0.5));
      paint *= mix(vec3(1.0), vec3(0.97, 0.945, 0.90), age * smoothstep(0.52, 0.80, broad));
      if (!level) {
        float drop = max(tall - vWall.y, 0.0), run = 1.0 - smoothstep(0.25, 0.9, m);
        // Rain carries soot down from the eaves in streaks
        float streak = smoothstep(0.50, 0.86, 0.65 * swPatch(vec2(along * 1.5 + seedy, vPos.y * 0.07)) + 0.35 * swPatch(vec2(along * 5.0 + seedy, vPos.y * 0.16)));
        #ifndef MODEL
        paint *= 1.0 - age * run * streak * (0.05 + 0.22 * exp(-drop / 3.5));
        // The street splashes the lowest courses
        paint = mix(paint, paint * vec3(0.66, 0.62, 0.56), age * 0.6 * exp(-max(wallHeight, 0.0) / (0.9 + 1.5 * patchy)));
        swDeep = 1.0 - 0.29 * exp(-drop / 1.4);
        #else
        paint *= 1.0 - 0.16 * run * streak;
        // Masonry: courses of stone with joints between them, no two blocks quite the same
        if (!sheer && !roof && abs(n.y) < 0.12 && m < 0.5) {
          float row = vPos.y / 0.62, line = along / 1.25 + 0.5 * mod(floor(row), 2.0), seen2 = 1.0 - smoothstep(0.14, 0.42, m);
          paint *= 1.0 + seen2 * (0.18 * (swDotty(vec2(floor(line), floor(row))) - 0.5) - 0.21 * max(band(row, 0.0, 0.07, m / 0.62), band(line, 0.0, 0.035, m / 1.25)) * (1.0 - smoothstep(0.08, 0.25, m)));
        }
        #endif
      } else if (roof) paint *= mix(vec3(1.0), vec3(0.76, 0.76, 0.74), 0.5 * age * smoothstep(0.50, 0.85, 0.5 * broad + 0.5 * patchy));
      swRough = 1.0 + 0.20 * (broad - 0.5) + 0.26 * (patchy - 0.5) + 0.26 * (grit - 0.5);
    }
`;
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
  return source.replace(start, MARKS + "  " + start).replace(TONE, (all) => AGED.replace("SATURATION", "0.80") + all)
    // A face turned from the sun lies in real shade, and deeper the closer it is to the ground and the eaves
    .replace(light, `vec3 ambient = uShade * skylight(n) * (roof ? 0.97 : mix(0.84, 0.99, smoothstep(0.0, 20.0, max(wallHeight, 0.0)))) * swDeep;
    vec3 light = ambient + uBeam * sun * 0.77 * swRough;`)
    // Bright faces keep their marks instead of burning out to white
    .replace(END, (all) => "\n    lit = mix(lit, min(lit, 0.68 + 0.27 * (1.0 - exp(-max(lit - 0.68, 0.0) / 0.27))), 1.0 - uNight);" + all);
}
