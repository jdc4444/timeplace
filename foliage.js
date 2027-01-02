// Change leaves before petals and snow cover them. Both tree detail levels
// keep their own silhouettes, species colors and the same shadow sample.
const TREE = "vec3 treeColor(vec3 tint, float through, vec3 n) {";
const COLOR = "vec3 c = (vLeaf > 0.5 ? green * leafShade(clump, close) : bark) * tint;";
const SUN = "float sun = (max(dot(n, uSun) * 0.75 + 0.25, 0.0) + through) * (1.0 - uStorm * 0.75) * reached(vPos, n);";
const LEAVES = /* glsl */ `
  vec3 swFoliage(vec3 green, vec3 n, vec3 eye, float clump, float light) {
    vec3 seed = fract(vSeed * vec3(17.31, 31.73, 53.17)) - 0.5;
    vec3 tint = vec3(1.0, 0.98, 1.08) + seed.x * vec3(0.38, 0.026, -0.29)
              + seed.y * vec3(0.08, 0.03, 0.29) + seed.z * 0.21;
    float crown = smoothstep(0.22, 0.91, vUp);
    float pocket = (1.0 - crown) * (0.7 - 0.46 * clump);
    float rim = crown * (1.0 - abs(dot(n, eye))) * max(dot(n, uSun), 0.0);
    float back = pow(clamp(dot(eye, -uSun), 0.0, 1.0), 3.0) * (1.0 - uStorm * 0.8);
    vec3 leaf = green * tint * (1.0 - 0.34 * pocket + 0.045 * crown);
    return leaf + green * light * (1.0 - uNight) *
      (0.24 * rim * (1.0 - uStorm) + vec3(0.53, 0.31, 0.09) * back * crown);
  }
`;

export function foliageIn(source) {
  if (!source.includes(TREE) || source.includes("swFoliage")) return source;
  if (![COLOR, SUN, "float leafShade(float clump, float close)", "vec3 eye = normalize(cameraPosition - vPos);",
    "float vSeed;", "float vUp;", "float vLeaf;", "vec3 uSun;", "float uNight;", "float uStorm;", "bool blooms()"].every(s => source.includes(s))) return source;
  // The viewer fades leaf grain out at 1100 m. Keep the original sample
  // for bark, snow and festive lights that still depend on it beyond there.
  const grain = "float close = 1.0 - smoothstep(350.0, 1100.0, vDist), clump = noise(vPos * scale);";
  if (!/^\s*#define FESTIVE\b/m.test(source) && source.includes("float frostAt(float y)") && source.includes(grain)) {
    source = source.replace("clump = noise(vPos * scale);",
      "clump = close > 0.0 || vLeaf <= 0.5 || frostAt(vPos.y) > 0.0 ? noise(vPos * scale) : 0.5;");
  }
  return source.replace(TREE, LEAVES + TREE)
    .replace(COLOR, `float swLight = reached(vPos, n);
    if (vLeaf > 0.5) green = swFoliage(green, n, eye, mix(0.5, clump, close), swLight);
    ${COLOR}`)
    .replace(SUN, SUN.replace("reached(vPos, n)", "swLight"));
}
