// Both the sea plane and painted inland water share this function. Keep the
// viewer's sky, cloud visibility and filtered gravity waves in the same pass.
const START = "vec3 rippled(vec3 c, vec3 at, float far, float px, float open) {";
const END = "return mix(near + uGlare * glint, plain, off);\n  }";
// The flat shader adds a periodic tint *after* rippled, even on still water.
const STRIPES = "c *= 1.0 + 0.045 * sin(vPos.x * 0.021 + 1.3 * sin(vPos.z * 0.013)) * sin(vPos.z * 0.027 + sin(vPos.x * 0.017));";
const WATER = /* glsl */ `
  // Normalize GGX to its peak, then reduce that peak as a pixel covers more facets.
  float swWaterGlint(vec3 n, vec3 eye, float gust, float px) {
    vec3 h = normalize(eye + uDisc);
    float nh = clamp(dot(n, h), 0.0, 1.0);
    float width = 0.024 + 0.045 * gust + 0.14 * uStorm;
    float a2 = width * width + 0.009 * smoothstep(0.05, 3.5, px);
    float peak = a2 / (1.0 - nh * nh * (1.0 - a2));
    return peak * peak * width * width / a2;
  }

  ${START}
    vec3 eye = normalize(cameraPosition - at);
    float off = smoothstep(900.0, STILL, far);
    vec2 tip = vec2(0.0);
    // Two crossed fields break up the wind without lining up their grids.
    float view = (1.0 - smoothstep(18.0, 62.0, px)) * (1.0 - smoothstep(5200.0, 11500.0, far));
    float gust = 0.5;
    if (view > 0.0) {
      vec2 q = mat2(0.96, -0.28, 0.28, 0.96) * at.xz;
      vec2 crosswind = mat2(0.6, 0.8, -0.8, 0.6) * q;
      float bed = eddy(crosswind / 239.0) - 0.5;
      vec2 warp = vec2(bed, eddy(q / 127.0 + 19.0) - 0.5);
      float wind = eddy(q / 158.0 + warp * 0.85 - vec2(0.012, 0.005) * uTime) - 0.5;
      float drift = 0.0;
      if (px < 18.0) {
        drift = eddy(crosswind / 57.0 + vec2(warp.y, wind) * 1.2 - vec2(0.008, 0.034) * uTime) - 0.5;
        drift *= 1.0 - smoothstep(5.0, 18.0, px);
      }
      gust += view * (0.76 * wind + 0.24 * drift);
      c *= 1.0 - view * (vec3(0.125, 0.10, 0.082) + bed * vec3(0.085, 0.06, 0.04));
      if (px < 3.84 && off < 1.0) {
        vec2 chop = vec2(eddy(q / 14.0 + uTime * 0.08), eddy(crosswind / 11.0 - uTime * 0.12)) - 0.5;
        vec2 p = at.xz + vec2(wind, drift) * 24.0 + chop * 8.0;
        #ifdef RIVER
        p -= vec2(0.71, 0.32) * uTime;
        tip = lean(p, vec2(0.91, 0.41), 11.5, 0.019, px) + lean(p, vec2(0.56, 0.83), 4.8, 0.033, px);
        #else
        tip = lean(p, vec2(0.83, 0.56), 16.0, 0.024, px) + lean(p, vec2(-0.16, 0.99), 7.6, 0.037, px);
        #endif
        tip += chop * 0.076 * (1.0 - smoothstep(1.2, 3.84, px));
        if (px < 0.77) {
          vec2 bend = vec2(eddy(p / 6.8), eddy(p / 4.6 + 33.0)) - 0.5;
          p += 2.3 * bend;
          tip += lean(p, vec2(0.97, 0.24), 3.2, 0.045, px) + lean(p, vec2(-0.47, 0.88), 1.24, 0.042, px);
          #ifndef FEW_WAVES
          tip += lean(p, vec2(0.35, -0.94), 0.39, 0.038, px);
          #endif
          tip += bend * 0.073 * (1.0 - smoothstep(0.22, 0.77, px));
        }
        tip *= (0.42 + gust) * (1.0 - off) * (1.0 - 0.48 * uStorm);
      }
    }
    vec3 N = normalize(vec3(-tip.x, 1.0, -tip.y));
    vec3 r = reflect(-eye, N);
    vec3 sky = mix(airAt(r), mix(uMid, uSky, smoothstep(0.25, 0.82, r.y)),
                   smoothstep(0.03, 0.48, r.y) * (1.0 - 0.68 * uStorm));
    float fresnel = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, eye), 0.0, 1.0), 5.0);
    float sheen = (gust - 0.5) * (1.0 - 0.6 * uStorm);
    c *= 1.0 + 1.45 * dot(N.xz, uDisc.xz) + 0.12 * sheen;
    vec3 water = mix(c, sky, fresnel);
    water += (sky - c) * (0.09 * sheen * (1.0 - fresnel));
    if (open > 0.0 && off < 1.0 && uDisc.y > 0.0) {
      float glint = swWaterGlint(N, eye, gust, px) * open * (1.0 - off) * (1.0 - uStorm);
      if (glint > 0.002 && uAir > 0.0) glint *= mix(1.0, sqrt(clamp(domeAt(uDisc).a, 0.0, 1.0)), uAir);
      water += uGlare * glint;
    }
    return water;
  }`;

export function waterIn(source) {
  const start = source.indexOf(START);
  if (start < 0 || source.includes("swWaterGlint")) return source;
  const end = source.indexOf(END, start);
  const river = source.includes("dry < 1.0 ? rippled(c, vPos, vDist, px, open)");
  if (end < 0 || !source.slice(start, end).includes("#ifdef RIVER") || (!river && !source.includes("rippled(c * uGround, vPos, vDist, px, open)"))) return source;
  const header = source.slice(0, start);
  if (!["vec3 airAt(vec3 d)", "vec4 domeAt(vec3 d)", "float eddy(vec2 p)", "vec2 lean(vec2 p, vec2 way, float crest, float much, float px)",
    "const float STILL", "float uStorm;", "float uTime;", "vec3 uDisc;", "vec3 uGlare;", "vec3 uMid;", "vec3 uSky;", "float uAir;"].every(s => header.includes(s))) return source;
  // Some hill programs have no RIVER define. Scope it to this routine.
  const inland = river && !/^\s*#define RIVER\b/m.test(header);
  const tail = source.slice(end + END.length);
  return header + (inland ? "\n#define RIVER\n" : "") + WATER + (inland ? "\n#undef RIVER\n" : "") + (river ? tail : tail.replace(STRIPES, ""));
}
