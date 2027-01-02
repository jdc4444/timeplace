// The round pictures in Preferences. They lie flat and still, each in a round window that never moves. Touched, a ribbon of light runs through a photograph;
// and one question's pictures go into their light and the next one's open out of it, in one movement.
// The optics are those of his light pictures (futuro-identity/light-turn): every point crosses a sheet of glass of height h and lands at x - z (n - 1) grad h, one wavelength at a time, and the light adds up.
const HEAD = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;\n";
// n - 1 of SCHOTT N-SF11 for seven wavelengths, and how each one is seen; and, for a flat picture, all of them at once
const BANDS = [[0.780057,0.78852,0.11214,0.00785,-0.02902,-0.00267,-0.00026,-0.01746,-0.00267,-0.00018],[0.78791,0.19108,0.18279,0.00457,0.06756,0.45956,0.00849,-0.01412,-0.06339,-0.00121],[0.796884,0.01723,-0.25075,-0.01307,-0.03398,0.49425,0.02139,0.00125,-0.01757,0.0011],[0.8065,0.0014,-0.04533,-0.05054,-0.00188,0.05111,0.04874,0.0012,0.05394,0.13919],[0.816079,0.00013,-0.00017,0.00321,-0.00079,-0.00073,-0.02309,0.0138,0.01731,0.41447],[0.8248,0.00113,0.00091,0.03283,-0.00137,-0.00111,-0.04001,0.01142,0.00928,0.33288],[0.834102,0.00052,0.00041,0.01515,-0.00052,-0.00042,-0.01526,0.00391,0.00311,0.11375]], FLAT = [[.7912, 1, 0, 0, 0, 1, 0, 0, 0, 1]];
// The sheets of glass his light pictures were made with: one for each circle, in turn.
const SHEETS = [[1.421876, 1.074183], [1.627788, 1.048991], [1.290575, .645938], [1.557595, 1.066703], [1.925417, .568795]]; // each: how it stands, how deep its folds are
// The ways a picture goes. most: how far the glass bends (1 is all light). glide: how far it turns meanwhile. ms: how long it takes
const WAYS = { near: { most: .22, glide: 1.1, ms: 1100 }, touch: { most: .52, glide: 1.6, ms: 1300 }, turn: { most: .9, glide: 1.5, ms: 1700 } }, SWITCH = 480, LARGER = 1.07, KNOTS = 60, CLOSE = 1.38, DEEP = .175, TILE = 208, AIR = 26; // SWITCH: when the next question comes, under the light. LARGER: a chosen one. KNOTS: across one sheet
const H = (X, Y, ph, fold) => { const c = Math.cos(ph), s = Math.sin(ph); return (.88 + .27 * s) * ((.82 + .28 * c) * X * X + (.42 + .19 * s) * Y * Y + .14 * s * X * Y - .13 * c * X + .09 * s * Y) + fold * Math.max(0, (1 - X * X) * (1 - Y * Y)) * (.34 * Math.sin(5 * X + 2 * Y - ph) * Math.cos(4 * Y + ph) + .2 * X - .14 * Y); };

const NET = HEAD + `in vec2 q;uniform float phase,fold,bend,nd,size,view,keep;uniform vec2 at,eye,canvas;out vec2 uv,go,see;out vec3 b;
float high(vec2 p){vec2 P=2.*p;float X=P.x,Y=P.y,c=cos(phase),s=sin(phase);
 return (.88+.27*s)*((.82+.28*c)*X*X+(.42+.19*s)*Y*Y+.14*s*X*Y-.13*c*X+.09*s*Y)+fold*max(0.,(1.-X*X)*(1.-Y*Y))*(.34*sin(5.*X+2.*Y-phase)*cos(4.*Y+phase)+.2*X-.14*Y);}
void main(){vec2 p=q-.5;uv=q;go=vec2(0.);b=vec3(0.);
 if(bend>0.){const float E=.012;vec2 x=vec2(E,0.),y=vec2(0.,E);float o=high(p),r=high(p+x),l=high(p-x),u=high(p+y),d=high(p-y);
  go=bend*vec2(r-l,u-d)/(2.*E);b=bend*vec3(r+l-2.*o,(high(p+x+y)+high(p-x-y)-high(p+x-y)-high(p-x+y))*.25,u+d-2.*o)/(E*E);}
 // keep: the picture stays where it is and only its light moves over it, like the sun on the floor of a pool; or it goes along
 vec2 land=(p-nd*go-eye)/view,c=at+land*size;see=mix(uv,land+.5,keep);gl_Position=vec4(c.x/canvas.x*2.-1.,1.-c.y/canvas.y*2.,0.,1.);}`;
const CARRY = HEAD + `in vec2 uv,go,see;in vec3 b;uniform sampler2DArray A,B;uniform float layer,front,nd,step_,gain,keep;uniform mat3 M;out vec4 o;
void main(){vec2 gx=dFdx(see),gy=dFdy(see);float m=smoothstep(0.,1.,(front*1.5-see.x)/.5);vec3 at=vec3(see,layer),a=mix(textureGrad(A,at,gx,gy).rgb,textureGrad(B,at,gx,gy).rgb,m);
 // the light of a piece over the area it lands on. Where the sheet folds over, that area goes to nothing: the line is as wide as the step to the next wavelength, at least a pixel
 float d=(1.-nd*b.x)*(1.-nd*b.z)-nd*nd*b.y*b.y,px=max(1.3,step_*length(go)),e=2.*abs(d)*length(vec2(dFdx(d),dFdy(d)))*px;
 vec2 rim=clamp(min(uv,1.-uv)/max(fwidth(uv),1e-6),0.,1.);o=vec4(a*M*gain*rim.x*rim.y/sqrt(d*d+e+.11*keep*keep*min(1.,dot(go,go)*400.)+1e-5),1.);}`; // over a picture that stays, the lines are soft
const QUAD = HEAD + "in vec2 q;out vec2 uv;void main(){uv=q;gl_Position=vec4(q*2.-1.,0.,1.);}";
const MAT = `const mat3 DI=mat3(1.0752689,0.,-.0752688,0.,1.1235955,-.1235955,0.,0.,1.),CI=mat3(1.0482981,-.0417438,-.0065542,-.0286029,1.0572057,-.0286029,-.0053938,-.0440647,1.0494585),CR=mat3(.955,.038,.007,.026,.948,.026,.006,.040,.954),DY=mat3(.93,0.,.07,0.,.89,.11,0.,0.,1.);
vec3 s2l(vec3 a){return mix(pow((a+.055)/1.055,vec3(2.4)),a/12.92,vec3(lessThanEqual(a,vec3(.04045))));}
vec3 l2s(vec3 a){return mix(1.055*pow(max(a,1e-9),vec3(1./2.4))-.055,a*12.92,vec3(lessThanEqual(a,vec3(.0031308))));}`;
// a photograph back to the light that develops to it
const LIFT = HEAD + `in vec2 uv;uniform sampler2D T;uniform vec4 part;out vec4 o;${MAT}void main(){vec3 c=s2l(texture(T,uv*part.xy+part.zw).rgb);o=vec4(-log(1.-clamp(c*DI,0.,.985))*CI,1.);}`;
// and developed: 1 - exp(-E), in its round window; where no light lands it is dark
const ROUND = HEAD + "in vec2 q;uniform vec2 at,canvas;uniform float r;out vec2 p;void main(){p=(q*2.-1.)*(r+1.);vec2 c=at+p;gl_Position=vec4(c.x/canvas.x*2.-1.,1.-c.y/canvas.y*2.,0.,1.);}";
const FILM = HEAD + `in vec2 p;uniform sampler2D E;uniform float r,show;out vec4 o;${MAT}
void main(){vec3 e=texelFetch(E,ivec2(gl_FragCoord.xy),0).rgb;float a=clamp(r-length(p)+.5,0.,1.)*show;o=vec4(l2s(clamp((1.-exp(-max(e*CR,0.)))*DY,0.,1.))*a,a);}`;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches, smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10); };
// how a turn goes in time: it gathers, keeps one speed, and settles
const PACE = (() => { const e = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, c = [0]; for (let i = 0; i < 120; i++) { const x = (i + .5) / 120; c.push(c[i] + e(x / .38) * e((1 - x) / .46)); } return c.map((v) => v / c[120]); })();
const pace = (x) => { x = Math.min(1, Math.max(0, x)) * 120; const i = Math.min(119, Math.floor(x)); return PACE[i] + (PACE[i + 1] - PACE[i]) * (x - i); };

// The whole way of one picture. The glass bends and turns at once, like a hand going round, so the light never stops and never springs back. What is even is the speed seen: the way is measured where the light lands.
const paths = new Map();
function path(n, kind) {
  const key = `${n}|${kind}`; if (paths.has(key)) return paths.get(key);
  const [ph, fold] = SHEETS[n], z = DEEP, { most, glide } = WAYS[kind], K = 40, N = 16, T = [], knob = (i) => { const c = i / K, x = Math.min(1, Math.max(0, (c - .3) / .4)); return { u: most * Math.sin(Math.PI * c), t: -glide / 2 * Math.cos(Math.PI * c), m: x * x * (3 - 2 * x) }; };
  for (let i = 0; i <= K; i++) {
    const o = knob(i), P = [], f = ph + o.t; let sum = 0; for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) { const x = a / N - .5, y = b / N - .5, gx = (H(2 * x + .02, 2 * y, f, fold) - H(2 * x - .02, 2 * y, f, fold)) / .02, gy = (H(2 * x, 2 * y + .02, f, fold) - H(2 * x, 2 * y - .02, f, fold)) / .02; sum += gx * gx + gy * gy; P.push(x, y, gx, gy); }
    o.norm = Math.sqrt(P.length / 4 / sum); const k = z * o.u * o.norm * .7912; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; o.P = []; for (let n = 0; n < P.length; n += 4) { const x = P[n] - k * P[n + 2], y = P[n + 1] - k * P[n + 3]; o.P.push(x, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const c = smooth(o.u / .5); o.x = (x0 + x1) / 2 * c; o.y = (y0 + y1) / 2 * c; let near = 9; for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) if (!a || !b || a === N || b === N) { const n = 2 * (b * (N + 1) + a); near = Math.min(near, Math.hypot(o.P[n] - o.x, o.P[n + 1] - o.y)); }
    // the picture fills its window for as long as it can; all light, it is seen from so near that there are a few broad ribbons and little dark
    const all = smooth((o.u - .35) / .45); o.v = Math.log(Math.min(1, 1.97 * near)) * (1 - all) + Math.log(Math.max(x1 - x0, y1 - y0) / CLOSE) * all; T.push(o);
  }
  const eye = T.map((_, i) => { const e = [0, 0, 0]; let w = 0; for (let d = -7; d <= 7; d++) { const n = i + d, end = n < 0 ? T[0] : n > K ? T[K] : null, o = T[end ? (n < 0 ? -n : 2 * K - n) : n], c = Math.exp(-d * d / 10); w += c; ["x", "y", "v"].forEach((k, q) => { e[q] += c * (end ? 2 * end[k] - o[k] : o[k]); }); } return e.map((v) => v / w); }); // the eye follows without a twitch
  let was = null, sum = 0; T.forEach((o, i) => { o.e = eye[i]; const v = Math.exp(o.e[2]), c = o.P.map((x, n) => (x - o.e[n & 1]) / v); if (was) { let q = 0; for (let n = 0; n < c.length; n++) q += (c[n] - was[n]) ** 2; sum += Math.sqrt(q / (c.length / 2)); } was = c; o.s = sum; o.P = null; });
  const S = T.map((o) => o.s / sum), L = S.map((_, i) => { const l = S[i] - S[Math.max(0, i - 1)], h = S[Math.min(K, i + 1)] - S[i]; return i === 0 ? 1 / h : i === K ? 1 / l : l * h ? 2 / (l + h) : 0; });
  const mix = (x, pick) => { const i = Math.min(K - 1, Math.max(0, Math.floor(x))), f = x - i, p = pick(T[Math.max(0, i - 1)]), a = pick(T[i]), b = pick(T[i + 1]), q = pick(T[Math.min(K, i + 2)]), da = i ? (b - p) / 2 : b - a, db = i + 2 > K ? b - a : (q - a) / 2, f2 = f * f, f3 = f2 * f; return a * (2 * f3 - 3 * f2 + 1) + da * (f3 - 2 * f2 + f) + b * (3 * f2 - 2 * f3) + db * (f3 - f2); };
  const at = (s) => { s = Math.min(1, Math.max(0, s)); let lo = 0, hi = K; while (hi - lo > 1) { const c = (lo + hi) >> 1; S[c] <= s ? lo = c : hi = c; } const h = S[hi] - S[lo], f = (s - S[lo]) / h, f2 = f * f, f3 = f2 * f, x = lo + (L[lo] * h * (f3 - 2 * f2 + f) + (3 * f2 - 2 * f3) + L[hi] * h * (f3 - f2)); return { ...knob(x), norm: mix(x, (o) => o.norm), x: mix(x, (o) => o.e[0]), y: mix(x, (o) => o.e[1]), v: mix(x, (o) => o.e[2]) }; };
  paths.set(key, at); return at;
}
const REST = { u: 0, t: 0, m: 1, norm: 1, x: 0, y: 0, v: Math.log(.985), keep: 1 }; // the sheet reaches a little past its window

let lamp = null, none = false; // one canvas for the whole page: it moves from question to question and keeps the last pictures, to turn out of them

class Lamp {
  constructor() {
    const c = this.canvas = Object.assign(document.createElement("canvas"), { className: "me-lamp" }); c.setAttribute("aria-hidden", "true");
    const gl = this.gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) throw new Error("no webgl2");
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float light");
    c.addEventListener("webglcontextlost", () => { none = true; lamp = null; this.row?.classList.remove("me-lit"); c.remove(); });
    const mk = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, "q"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
    this.net = mk(NET, CARRY); this.lift = mk(QUAD, LIFT); this.film = mk(ROUND, FILM);
    const strip = (d) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return v; };
    this.quad = strip(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); const n = KNOTS, q = [], ix = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) q.push(i / n, j / n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i, p = o + n + 1; (i + j) & 1 ? ix.push(o, o + 1, p, o + 1, p + 1, p) : ix.push(o, o + 1, p + 1, o, p + 1, p); }
    this.sheet = strip(new Float32Array(q)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); this.count = ix.length; gl.bindVertexArray(null);
    this.sheets = new Map(); this.frame = 0; this.left = -1e9;
  }
  // a question's pictures, each on a layer of its own
  load(src, across, count) {
    if (this.sheets.has(src)) return this.sheets.get(src);
    // a few pictures at a time, each sent off at once: left to pile up, they would hold up the first press
    const ready = (async () => {
      const im = new Image(); im.src = src; await im.decode(); const bits = await createImageBitmap(im), breath = () => { gl.flush(); return new Promise((ok) => setTimeout(ok, 24)); };
      const gl = this.gl, tex = gl.createTexture(), raw = gl.createTexture(), fb = gl.createFramebuffer(), down = Math.ceil(count / across);
      // the exposure, by the bright parts of each picture: the more it is light, the more a pale one is held back and a dark one helped
      const few = 10, eye = Object.assign(document.createElement("canvas"), { width: few * across, height: few * down }).getContext("2d", { willReadFrequently: true }); eye.imageSmoothingQuality = "high"; eye.drawImage(bits, 0, 0, few * across, few * down); const px = eye.getImageData(0, 0, few * across, few * down).data;
      const gains = Array.from({ length: count }, (_, i) => { const v = []; for (let y = 0; y < few; y++) for (let x = 0; x < few; x++) { const n = 4 * ((Math.floor(i / across) * few + y) * few * across + (i % across) * few + x); v.push(-Math.log(1 - Math.min(.985, (Math.max(px[n], px[n + 1], px[n + 2]) / 255) ** 2.2))); } v.sort((a, b) => a - b); return Math.min(3, Math.max(.3, .7 / v[Math.floor(v.length * .9)])); });
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bits); bits.close(); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(TILE)), gl.RGBA16F, TILE, TILE, count); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
      for (let i = 0; i < count;) {
        await breath(); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, TILE, TILE); gl.useProgram(this.lift.p); gl.uniform1i(this.lift.u.T, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.bindVertexArray(this.quad);
        for (const end = Math.min(count, i + 4); i < end; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); gl.uniform4f(this.lift.u.part, 1 / across, 1 / down, (i % across) / across, Math.floor(i / across) / down); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      }
      await breath(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.deleteTexture(raw); gl.deleteFramebuffer(fb); gl.flush(); return { tex, count, gains };
    })();
    this.sheets.set(src, ready); ready.catch(() => this.sheets.delete(src)); return ready;
  }
  size() {
    const gl = this.gl, c = this.canvas, d = Math.min(devicePixelRatio || 1, 2), w = this.row.clientWidth + 2 * AIR, h = this.row.clientHeight + 2 * AIR, W = Math.round(w * d), H = Math.round(h * d);
    const f = this.row.querySelector(".me-face"); this.d = d; this.across = f.offsetWidth * d; this.spots = [...this.row.querySelectorAll(".me-face")].map((e) => { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let p = e; p && p !== this.row; p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop; } return [(x + AIR) * d, (y + AIR) * d]; });
    if (c.width === W && c.height === H && this.tex) return; c.width = W; c.height = H; c.style.width = `${w}px`; c.style.height = `${h}px`;
    if (this.tex) { gl.deleteTexture(this.tex); gl.deleteFramebuffer(this.fb); } this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    // smooth edges: a few samples for each pixel, where the device can
    if (this.fine) { gl.deleteRenderbuffer(this.fine.rb); gl.deleteFramebuffer(this.fine.fb); this.fine = null; } const n = [...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) ?? [])].filter((x) => x <= 4)[0];
    if (n > 1) { const rb = gl.createRenderbuffer(), fb = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) this.fine = { rb, fb }; else { gl.deleteRenderbuffer(rb); gl.deleteFramebuffer(fb); } }
  }
  // one pixel nobody sees, now and then: left alone for a second, the graphics fall asleep, and the next press waits for them to wake
  stir() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST); gl.flush(); }
  draw(states) {
    const gl = this.gl, { width: W, height: H } = this.canvas, n = this.net.u, f = this.film.u; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fine?.fb ?? this.fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST); gl.useProgram(this.net.p); gl.uniform1i(n.A, 0); gl.uniform1i(n.B, 1); gl.uniform2f(n.canvas, W, H); gl.bindVertexArray(this.sheet);
    states.forEach((s, i) => {
      const A = i < this.A.count ? this.A : this.B, B = this.B, o = s.o, G = SHEETS[i % SHEETS.length], size = this.across * s.big, [x, y] = this.spots[i], view = Math.exp(o.v), bands = o.u > .004 ? BANDS : FLAT, r = Math.ceil(size / 2) + 1;
      gl.scissor(Math.floor(x - r), Math.floor(H - y - r), 2 * r, 2 * r); gl.uniform1f(n.phase, G[0] + o.t); gl.uniform1f(n.fold, G[1]); gl.uniform1f(n.bend, o.u > .004 ? DEEP * o.u * o.norm : 0); gl.uniform2f(n.eye, o.x, o.y); gl.uniform1f(n.view, view); gl.uniform1f(n.size, size); gl.uniform2f(n.at, x, y); gl.uniform1f(n.layer, i); gl.uniform1f(n.front, o.m); gl.uniform1f(n.step_, .064 / bands.length / view * size); gl.uniform1f(n.gain, (A.gains[i] * (1 - o.m) + B.gains[i] * o.m) ** (o.u * (1 - .6 * o.keep))); gl.uniform1f(n.keep, o.keep);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, A.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, B.tex);
      for (const b of bands) { gl.uniform1f(n.nd, b[0]); gl.uniformMatrix3fv(n.M, false, b.slice(1)); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0); }
    });
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); if (this.fine) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fine.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.film.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(f.E, 0); gl.uniform2f(f.canvas, W, H); gl.bindVertexArray(this.quad);
    states.forEach((s, i) => { gl.uniform2fv(f.at, this.spots[i]); gl.uniform1f(f.r, this.across * s.big / 2); gl.uniform1f(f.show, smooth(s.show)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
  }
}

// row: the circles, each with a .me-face. on(i): is it chosen. next: the sheet of the question after this one. Returns null where it cannot be drawn: then the photographs stand as they are.
export function light(row, { src, across, count, on, next }) {
  if (none) return null; try { lamp ??= new Lamp(); } catch { none = true; return null; }
  // way: what a picture is doing, if anything. q: how much of it is done. o: how the glass stands. from: how it stood when it began something else
  const L = lamp, calm = still(), size = (i) => on(i) ? LARGER : 1, S = Array.from({ length: count }, (_, i) => ({ way: "", q: 0, o: REST, from: null, back: 0, big: size(i), larger: size(i), wait: 0, show: 1 })); let gone = false, here = false, was = 0;
  row.classList.add("me-lit");
  const wake = () => { if (here && !gone && L.row === row && !L.frame) { was = 0; L.frame = requestAnimationFrame(run); } };
  const begin = (s, way, q = 0) => { if (calm) return; s.from = s.way ? s.o : null; s.back = s.from ? 1 : 0; s.way = way; s.q = q; };
  const stand = (s, i) => { if (!s.way) return s.o = REST; const o = path(i % SHEETS.length, s.way)(pace(s.q)); o.keep = s.way === "turn" ? 1 - smooth((o.u - .3) / .4) : 1; if (s.way !== "turn") o.m = 1; if (s.back > 0) { const b = smooth(s.back); for (const k of ["u", "t", "norm", "x", "y", "v", "keep"]) o[k] += (s.from[k] - o[k]) * b; } return s.o = o; };
  const step = (ms) => { let moving = false; S.forEach((s, i) => { if (s.wait > 0) { s.wait -= ms; moving = true; } else if (s.way) { s.q += ms / WAYS[s.way].ms; s.back -= ms / 260; if (s.q >= 1) s.way = ""; else moving = true; } if (s.show < 1) { s.show = Math.min(1, s.show + ms / 420); moving = true; }
      s.big += (s.larger - s.big) * (1 - Math.exp(-ms / 130)); if (Math.abs(s.larger - s.big) < .001) s.big = s.larger; else moving = true; stand(s, i); }); return moving; };
  // was: the time of the last frame, 0 after a rest. A slow device shows fewer steps, in the same time
  const run = (now) => { L.frame = 0; if (gone || L.row !== row || !row.isConnected) return; const moving = step(was ? Math.min(250, now - was) : 16); was = now; try { L.draw(S); } catch (e) { return fail(e); } if (moving) L.frame = requestAnimationFrame(run); }; // and then it rests
  const fail = (e) => { console.warn("Preferences: the photographs stand as they are.", e); none = true; gone = true; here = false; lamp = null; row.classList.remove("me-lit"); L.canvas.remove(); };
  const fit = new ResizeObserver(() => { if (!row.isConnected) return fit.disconnect(); if (here && !gone && L.row === row && row.clientWidth) try { L.size(); L.draw(S); } catch (e) { fail(e); } });
  L.load(src, across, count).then((P) => {
    if (gone || !row.isConnected) return; const before = !calm && performance.now() - L.left < 4000 && L.B !== P ? L.B : null, old = before ? L.S : []; L.left = -1e9; L.row = row; L.A = before ?? P; L.B = P; L.S = S; row.prepend(L.canvas); L.size(); here = true; cancelAnimationFrame(L.frame); L.frame = 0; fit.observe(row);
    if (!calm) S.forEach((s, i) => { const o = old[i]; if (o) Object.assign(s, { way: "turn", q: o.q, wait: o.wait, from: o.from, back: o.back, big: o.big }); else Object.assign(s, { way: "turn", q: before ? Math.max(.5, old.at(-1)?.q ?? .5) : .55, show: 0, wait: before ? 0 : 22 * i }); stand(s, i); }); // out of the last ones, or out of light
    L.draw(S); wake();
    const beat = setInterval(() => { if (gone || L.row !== row || !row.isConnected) clearInterval(beat); else if (!L.frame && !document.hidden) L.stir(); }, 400);
    if (next) setTimeout(() => { if (!gone && !none) L.load(next.src, across, next.count).catch(() => {}); }, 1500); // ready before it is needed
    SHEETS.forEach((_, n) => setTimeout(() => { path(n, "touch"); path(n, "near"); }, 900 + 60 * n));
  }).catch(fail);
  row.addEventListener("pointerdown", () => { if (here && !gone && L.row === row && !L.frame) L.stir(); });
  row.querySelectorAll(".me-dot").forEach((b, i) => b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !S[i].way) { begin(S[i], "near"); wake(); } }));
  return {
    set() { S.forEach((s, i) => { const to = size(i); if (s.larger === to) return; s.larger = to; if (calm) s.big = to; if (s.way !== "turn" && s.way !== "touch") begin(s, "touch"); wake(); }); },
    // the pictures go into their light, and the next question's come out of it
    leave() { if (!here || calm) return Promise.resolve(); L.A = L.B; S.forEach((s, i) => { begin(s, "turn"); s.wait = 16 * i; }); L.left = performance.now(); wake(); return new Promise((ok) => setTimeout(ok, SWITCH)); },
  };
}
