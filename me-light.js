// The round pictures in Preferences. Chosen, the edge of a photograph folds a little way into its own light, and the picture stays what it is;
// let go, it lies flat again; and one question's pictures turn softly through their light into the next one's. Standing still, a picture keeps the slightest movement.
// The optics are those of his light pictures (futuro-identity/light-turn): every point crosses a sheet of SCHOTT N-SF11 glass of height h and lands at
// x - z (n - 1) grad h, one wavelength at a time, and the light adds up. Nothing else decides where it goes. Here the sheet is round.
const HEAD = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n";
// n - 1, and how each wavelength carries red, green and blue
const BANDS = { 1: [[0.7912, 1, 0, 0, 0, 1, 0, 0, 0, 1]],
  7: [[0.780057,0.78852,0.11214,0.00785,-0.02902,-0.00267,-0.00026,-0.01746,-0.00267,-0.00018],[0.78791,0.19108,0.18279,0.00457,0.06756,0.45956,0.00849,-0.01412,-0.06339,-0.00121],[0.796884,0.01723,-0.25075,-0.01307,-0.03398,0.49425,0.02139,0.00125,-0.01757,0.0011],[0.8065,0.0014,-0.04533,-0.05054,-0.00188,0.05111,0.04874,0.0012,0.05394,0.13919],[0.816079,0.00013,-0.00017,0.00321,-0.00079,-0.00073,-0.02309,0.0138,0.01731,0.41447],[0.8248,0.00113,0.00091,0.03283,-0.00137,-0.00111,-0.04001,0.01142,0.00928,0.33288],[0.834102,0.00052,0.00041,0.01515,-0.00052,-0.00042,-0.01526,0.00391,0.00311,0.11375]],
  13: [[0.777442,0.28567,0.03614,0.00277,-0.02932,-0.00371,-0.00028,-0.00384,-0.00049,-4e-05],[0.781918,0.56895,0.09542,0.00591,0.01468,0.00533,0.0002,-0.01729,-0.00328,-0.00019],[0.786737,0.12379,0.1764,0.00397,0.06631,0.19399,0.00384,-0.01204,-0.03004,-0.00061],[0.791954,0.00364,-0.04905,-0.00088,-0.02058,0.37118,0.00645,0.00238,-0.04388,-0.00076],[0.796614,0.01075,-0.15429,-0.0048,-0.02083,0.29889,0.00886,0.0012,-0.01726,-0.00039],[0.801616,0.00555,-0.08743,-0.01888,-0.00754,0.11805,0.024,-0.00163,0.02735,0.00891],[0.806745,0.00013,-0.01725,-0.03043,-0.00019,0.01784,0.02987,0.00041,0.03066,0.0715],[0.811861,-0.00049,-0.00159,-0.01661,0.00013,0.0007,0.00493,0.00579,0.01493,0.18902],[0.816693,0.00018,0.00016,0.00524,-0.00051,-0.00051,-0.01495,0.00716,0.00743,0.21201],[0.821495,0.00071,0.00059,0.02063,-0.00085,-0.00071,-0.02493,0.00753,0.00631,0.21987],[0.826324,0.00053,0.00043,0.01553,-0.00067,-0.00054,-0.01965,0.00555,0.00446,0.16179],[0.83111,0.00036,0.00028,0.01041,-0.00041,-0.00033,-0.01208,0.00325,0.00259,0.09463],[0.837658,0.00025,0.00019,0.00714,-0.00022,-0.00017,-0.00626,0.00152,0.00121,0.04426]] };
// The sheets of glass his light pictures were made with: one for each circle, in turn.
const SHEETS = [[1.421876, 1.074183, .2489], [1.627788, 1.048991, .1641], [1.557595, 1.066703, .1979], [3.87606, 1.212353, .2313], [1.925417, .568795, .1798], [3.111163, .772331, .1785], [4.593658, 1.229984, .164]];
const CHOSEN = .34, TURN = .5, LENS = .07, KNOTS = 72, TILE = 208, AIR = 26; // the lens at rest; points across one circle; pixels across one picture; room around the row, in CSS pixels
const H = (X, Y, ph, fold) => { const c = Math.cos(ph), s = Math.sin(ph), e = Math.max(0, 1 - X * X - Y * Y); return (.88 + .27 * s) * ((.82 + .28 * c) * X * X + (.42 + .19 * s) * Y * Y + .14 * s * X * Y - .13 * c * X + .09 * s * Y) + fold * e * (.34 * Math.sin(5 * X + 2 * Y - ph) * Math.cos(4 * Y + ph) + .2 * X - .14 * Y); };

const NET = HEAD + `in vec2 q;uniform float phase,fold,bend,lens,nd,size,grow,calm;uniform vec2 at,eye,canvas;out vec2 uv;out vec3 b;out vec2 go;
float high(vec2 p){vec2 P=2.*p;float X=P.x,Y=P.y,c=cos(phase),s=sin(phase),r=dot(P,P),e=max(0.,1.-r);
 return bend*mix(1.,r*r,calm)*((.88+.27*s)*((.82+.28*c)*X*X+(.42+.19*s)*Y*Y+.14*s*X*Y-.13*c*X+.09*s*Y)+fold*e*(.34*sin(5.*X+2.*Y-phase)*cos(4.*Y+phase)+.2*X-.14*Y))+lens*r*r*r*r/32.;}
void main(){vec2 p=q*.5;const float E=.014;vec2 x=vec2(E,0.),y=vec2(0.,E);float o=high(p),r=high(p+x),l=high(p-x),u=high(p+y),d=high(p-y);
 go=vec2(r-l,u-d)/(2.*E);b=vec3(r+l-2.*o,(high(p+x+y)+high(p-x-y)-high(p+x-y)-high(p-x+y))*.25,u+d-2.*o)/(E*E);uv=p+.5;
 vec2 c=at+(p-nd*go-eye)*grow*size;gl_Position=vec4(c.x/canvas.x*2.-1.,1.-c.y/canvas.y*2.,0.,1.);}`;
const CARRY = HEAD + `in vec2 uv;in vec3 b;in vec2 go;uniform sampler2DArray A,B;uniform float nd,layer,front,gain,law,step_,solid;uniform vec3 sway;uniform mat3 M;out vec4 o;
// almost flat glass, moving slowly in front of a photograph that stands still (light-turn/sway.js, for a picture this small). Its edge never moves
vec3 swaying(vec2 p){float r=dot(p,p)*4.,w=max(0.,1.-r*r)*sway.x,t=sway.y;vec2 k1=vec2(7.1,5.2),k2=vec2(-6.3,11.4),k3=vec2(15.2,-7.9);float f1=dot(k1,p)+t*.57+.4+sway.z,f2=dot(k2,p)-t*.43+2.1+sway.z*1.7,f3=dot(k3,p)+t*.71+4.4,A=.0021,B=.00085,C=.0003;
 return vec3(A*k1*cos(f1)+B*k2*cos(f2)+C*k3*cos(f3),(A*dot(k1,k1)*sin(f1)+B*dot(k2,k2)*sin(f2)+C*dot(k3,k3)*sin(f3))*.3)*w;}
void main(){vec2 gx=dFdx(uv),gy=dFdy(uv);float s=max(1.,max(length(gx),length(gy))*13.);gx/=s;gy/=s;float m=smoothstep(0.,1.,front*1.6/.6-uv.x/.6);
 vec3 y=swaying(uv-.5),at=vec3(uv+y.xy,layer),a=mix(textureGrad(A,at,gx,gy).rgb,textureGrad(B,at,gx,gy).rgb,m)*(1.+y.z);
 // the light of a piece over the area it lands on; where the sheet folds over, the line is as wide as the step to the next wavelength
 float d=(1.-nd*b.x)*(1.-nd*b.z)-nd*nd*b.y*b.y,px=max(1.3,step_*length(go)),e=2.*abs(d)*length(vec2(dFdx(d),dFdy(d)))*px,r=length(uv-.5)*2.,rim=clamp((1.-r)/max(fwidth(r),1e-5),0.,1.);
 o=vec4(a*M*gain*rim/pow(d*d+e+1e-5,.5*law),solid*rim);}`;
const QUAD = HEAD + "in vec2 q;out vec2 uv;void main(){uv=q;gl_Position=vec4(q*2.-1.,0.,1.);}";
const MAT = `const mat3 DI=mat3(1.0752689,0.,-.0752688,0.,1.1235955,-.1235955,0.,0.,1.),CI=mat3(1.0482981,-.0417438,-.0065542,-.0286029,1.0572057,-.0286029,-.0053938,-.0440647,1.0494585),CR=mat3(.955,.038,.007,.026,.948,.026,.006,.040,.954),DY=mat3(.93,0.,.07,0.,.89,.11,0.,0.,1.);
vec3 s2l(vec3 a){return mix(pow((a+.055)/1.055,vec3(2.4)),a/12.92,vec3(lessThanEqual(a,vec3(.04045))));}
vec3 l2s(vec3 a){return mix(1.055*pow(max(a,1e-9),vec3(1./2.4))-.055,a*12.92,vec3(lessThanEqual(a,vec3(.0031308))));}`;
// a photograph back to the light that develops to it
const LIFT = HEAD + `in vec2 uv;uniform sampler2D T;uniform vec4 part;out vec4 o;${MAT}void main(){vec3 c=s2l(texture(T,uv*part.xy+part.zw).rgb);o=vec4(-log(1.-clamp(c*DI,0.,.985))*CI,1.);}`;
// and developed: 1 - exp(-E). Around the photographs there is nothing, so the light lies on whatever is behind it
const FILM = HEAD + `in vec2 uv;uniform sampler2D E;uniform float paper;out vec4 o;${MAT}
void main(){vec4 e=texture(E,vec2(uv.x,uv.y));vec3 P=l2s(clamp((1.-exp(-max(e.rgb*CR,0.)))*DY,0.,1.));float a=clamp(e.a,0.,1.),l=max(P.r,max(P.g,P.b));
 a=max(a,mix(l,pow(l,.5),paper*smoothstep(.08,.45,l)));o=vec4(min(P,vec3(a)),a);}`;

const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10); };
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let lamp = null, none = false; // one canvas for the whole page: it moves from question to question and keeps the last pictures, to turn out of them

class Lamp {
  constructor() {
    const c = this.canvas = Object.assign(document.createElement("canvas"), { className: "me-lamp" }); c.setAttribute("aria-hidden", "true");
    const gl = this.gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) throw new Error("no webgl2");
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float light");
    c.addEventListener("webglcontextlost", () => { none = true; lamp = null; this.row?.classList.remove("me-lit"); c.remove(); });
    const mk = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, "q"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
    this.net = mk(NET, CARRY); this.lift = mk(QUAD, LIFT); this.film = mk(QUAD, FILM);
    const strip = (d) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return v; };
    this.quad = strip(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    const n = KNOTS, q = [], ix = []; // a square net drawn round
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = 2 * i / n - 1, b = 2 * j / n - 1; let r = 0, f = 0; if (a || b) Math.abs(a) > Math.abs(b) ? (r = a, f = Math.PI / 4 * b / a) : (r = b, f = Math.PI / 2 - Math.PI / 4 * a / b); q.push(r * Math.cos(f), r * Math.sin(f)); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i, p = o + n + 1; (i < n / 2) === (j < n / 2) ? ix.push(o, o + 1, p + 1, o, p + 1, p) : ix.push(o, o + 1, p, o + 1, p + 1, p); }
    this.disc = strip(new Float32Array(q)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); this.count = ix.length; gl.bindVertexArray(null);
    this.sheets = new Map(); this.glass = new Map(); this.frame = 0;
  }
  // a question's pictures, each on a layer of its own
  load(src, across, count) {
    if (this.sheets.has(src)) return this.sheets.get(src);
    const ready = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }).then((im) => {
      const gl = this.gl, tex = gl.createTexture(), raw = gl.createTexture(), fb = gl.createFramebuffer(), down = Math.ceil(count / across);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(TILE)), gl.RGBA16F, TILE, TILE, count); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, TILE, TILE); gl.useProgram(this.lift.p); gl.uniform1i(this.lift.u.T, 0); gl.bindVertexArray(this.quad);
      for (let i = 0; i < count; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); gl.uniform4f(this.lift.u.part, 1 / across, 1 / down, (i % across) / across, Math.floor(i / across) / down); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.deleteTexture(raw); gl.deleteFramebuffer(fb); return { tex, count, gains: [] };
    });
    this.sheets.set(src, ready); ready.catch(() => this.sheets.delete(src)); return ready;
  }
  size() { // and whether the page is pale: then its words are dark
    const gl = this.gl, c = this.canvas, d = Math.min(devicePixelRatio || 1, 2), w = this.row.clientWidth + 2 * AIR, h = this.row.clientHeight + 2 * AIR, W = Math.round(w * d), H = Math.round(h * d);
    const f = this.row.querySelector(".me-face"), ink = getComputedStyle(this.row.querySelector(".me-dot")).color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; this.d = d; this.paper = ink[0] + ink[1] + ink[2] < 380 ? 1 : 0; this.across = f.offsetWidth * d; this.spots = [...this.row.querySelectorAll(".me-face")].map((e) => { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let p = e; p && p !== this.row; p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop; } return [(x + AIR) * d, (y + AIR) * d]; });
    if (c.width === W && c.height === H && this.tex) return; c.width = W; c.height = H; c.style.width = `${w}px`; c.style.height = `${h}px`;
    if (this.tex) { gl.deleteTexture(this.tex); gl.deleteFramebuffer(this.fb); } this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    // smooth edges: a few samples for each pixel, where the device can
    if (this.fine) { gl.deleteRenderbuffer(this.fine.rb); gl.deleteFramebuffer(this.fine.fb); this.fine = null; } const n = [...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) ?? [])].filter((x) => x <= 4)[0];
    if (n > 1) { const rb = gl.createRenderbuffer(), fb = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) this.fine = { rb, fb }; else { gl.deleteRenderbuffer(rb); gl.deleteFramebuffer(fb); } }
  }
  // the sheet's slope is even over the circle, and the eye keeps all of its light in view, so a picture is as large folded as flat
  measure(G, t, u, calm) {
    const [ph0, fold, z] = G, ph = ph0 + t, e = .01, S = []; let sum = 0, n = 0; const flat = (X, Y) => 1 + ((X * X + Y * Y) ** 2 - 1) * calm, W = (X, Y) => H(X, Y, ph, fold) * flat(X, Y);
    for (let j = 1; j <= 4; j++) for (let i = 0; i < 8 * j; i++) { const v = j / 4, f = Math.PI * i / 4 / j, X = v * Math.cos(f), Y = v * Math.sin(f), gx = (H(X + e, Y, ph, fold) - H(X - e, Y, ph, fold)) / e, gy = (H(X, Y + e, ph, fold) - H(X, Y - e, ph, fold)) / e; sum += (gx * gx + gy * gy) * (j < 4 ? 1 : .5); n += j < 4 ? 1 : .5; S.push(X / 2, Y / 2, (W(X + e, Y) - W(X - e, Y)) / e, (W(X, Y + e) - W(X, Y - e)) / e); }
    const norm = 1 / Math.sqrt(sum / n), k = z * u * norm * .7912; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < S.length; i += 4) { const x = S[i] - k * S[i + 2], y = S[i + 1] - k * S[i + 3]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { bend: z * u * norm, eye: [(x0 + x1) / 2, (y0 + y1) / 2], grow: 1.02 / Math.sqrt(Math.max(x1 - x0, y1 - y0) * Math.sqrt((x1 - x0) * (y1 - y0))) };
  }
  // one circle's light, added to the rest
  cast(i, A, B, { u, m, t, lens, sway = 0, time = 0 }, gain, at = this.spots[i], across = this.across) {
    const gl = this.gl, n = this.net.u, G = SHEETS[i % SHEETS.length], calm = 1 - ease((u - .3) / .5), w = this.measure(G, t, u, calm), N = u > .02 ? 13 : 1, s = ease((u - .34) / .5), grow = w.grow;
    gl.uniform1f(n.phase, G[0] + t); gl.uniform1f(n.fold, G[1]); gl.uniform1f(n.bend, w.bend); gl.uniform1f(n.calm, calm); gl.uniform1f(n.lens, lens * (1 - s)); gl.uniform2fv(n.eye, w.eye); gl.uniform1f(n.grow, grow); gl.uniform1f(n.size, across); gl.uniform2fv(n.at, at); gl.uniform1f(n.layer, i); gl.uniform3f(n.sway, sway, time, i * 1.9); gl.uniform1f(n.front, m); gl.uniform1f(n.gain, gain); gl.uniform1f(n.law, .12 + .88 * ease((u - .25) / .5)); gl.uniform1f(n.step_, .064 / N * grow * across); gl.uniform1f(n.solid, (1 - s) / N);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, A.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, B.tex);
    for (const b of BANDS[N]) { gl.uniform1f(n.nd, b[0]); gl.uniformMatrix3fv(n.M, false, b.slice(1)); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0); }
  }
  open(fb, W, H) { const gl = this.gl, n = this.net; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(n.p); gl.uniform1i(n.u.A, 0); gl.uniform1i(n.u.B, 1); gl.uniform2f(n.u.canvas, W, H); gl.bindVertexArray(this.disc); }
  // how bright each picture's light is, once: its brightest twentieth is brought to the same height
  meter(P) {
    const gl = this.gl, S = 64, W = S * P.count, tex = gl.createTexture(), fb = gl.createFramebuffer(), d = new Float32Array(W * S * 4); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, S); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    this.open(fb, W, S); for (let i = 0; i < P.count; i++) this.cast(i, P, P, { u: 1, m: 0, t: 0, lens: 0 }, 1, [S * (i + .5), S / 2], S * .86); gl.readPixels(0, 0, W, S, gl.RGBA, gl.FLOAT, d); gl.deleteTexture(tex); gl.deleteFramebuffer(fb);
    P.gains = Array.from({ length: P.count }, (_, i) => { const v = []; for (let y = 0; y < S; y++) for (let x = S * i; x < S * (i + 1); x++) { const k = (y * W + x) * 4; v.push(Math.max(d[k], d[k + 1], d[k + 2])); } v.sort((a, b) => a - b); return Math.min(8, Math.max(.4, 1.35 / Math.max(.02, v[Math.floor(v.length * .95)]))); });
  }
  draw(states) {
    const gl = this.gl, { width: W, height: H } = this.canvas; if (!this.B.gains.length) this.meter(this.B); if (!this.A.gains.length) this.meter(this.A); this.open(this.fine?.fb ?? this.fb, W, H);
    states.forEach((s, i) => { const A = i < this.A.count ? this.A : this.B, g = (A.gains[i] * (1 - s.m) + this.B.gains[i] * s.m) ** s.u; this.cast(i, A, this.B, s, g); });
    if (this.fine) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fine.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(this.film.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(this.film.u.E, 0); gl.uniform1f(this.film.u.paper, this.paper * ease((Math.max(...states.map((s) => s.u)) - .34) / .2)); // light alone is faint on a pale page: it gets some body while pictures turn
    gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

// row: the circles, each with a .me-face. on(i): is it chosen. Returns null where there is no light: then the photographs stand as they are.
export function light(row, { src, across, count, on, next }) {
  if (none) return null; try { lamp ??= new Lamp(); } catch { none = true; return null; }
  const L = lamp, S = Array.from({ length: count }, (_, i) => ({ u: TURN, m: 0, t: i * .37, lens: LENS, from: TURN, to: TURN, at: 0, long: 1 })); const calm = still(); let gone = false, here = false, was = 0, busy = false;
  row.classList.add("me-lit");
  const aim = (s, to, long, wait = 0) => { s.from = s.u; s.to = to; s.at = performance.now() + wait; s.long = long; busy = true; wake(); };
  const wake = () => { if (here && !gone && L.row === row && !L.frame) { was = performance.now(); L.frame = requestAnimationFrame(run); } };
  const step = (now, dt) => { let busy = false; for (const s of S) { const x = Math.min(1, Math.max(0, (now - s.at) / s.long)); if (x < 1) busy = true; s.u = s.from + (s.to - s.from) * ease(x); if (s.turning) { s.m = Math.min(1, x / .5); if (x >= 1) s.turning = false; } s.t += dt / 1000 * (.5 * Math.sin(Math.PI * x) + .02); s.time = (s.time ?? 7) + dt / 1000; s.sway = calm ? 0 : Math.min(1, (s.sway ?? 0) + dt / 2500); } return busy; };
  const run = (now) => { L.frame = 0; if (gone || L.row !== row || !row.isConnected) return; if (!busy && now - was < 30) { L.frame = requestAnimationFrame(run); return; } busy = step(now, Math.min(60, now - was)); was = now; try { L.draw(S); } catch (e) { return fail(e); } if (busy || !calm) L.frame = requestAnimationFrame(run); }; // thirty pictures a second while nothing turns
  const fail = (e) => { console.warn("Preferences: the photographs stand without their light.", e); none = true; gone = true; here = false; lamp = null; row.classList.remove("me-lit"); L.canvas.remove(); };
  const fit = new ResizeObserver(() => { if (!row.isConnected) return fit.disconnect(); if (here && !gone && L.row === row && row.clientWidth) try { L.size(); L.draw(S); } catch (e) { fail(e); } });
  L.load(src, across, count).then((P) => {
    if (gone || !row.isConnected) return; const before = L.B; L.row?.classList.remove("me-lit"); L.row = row; row.classList.add("me-lit"); L.A = before ?? P; L.B = P; row.prepend(L.canvas); L.size(); here = true; cancelAnimationFrame(L.frame); L.frame = 0; fit.observe(row); const quick = still();
    S.forEach((s, i) => { s.turning = true; s.m = 0; s.u = TURN; aim(s, on(i) ? CHOSEN : 0, quick ? 1 : 760, quick ? 0 : 14 * i); }); wake();
    if (next) setTimeout(() => { if (!gone && !none) L.load(next.src, across, next.count).then((N) => { if (!none && !N.gains.length) L.meter(N); }).catch(() => {}); }, 1100); // ready before it is needed
  }).catch(fail);
  return {
    set() { S.forEach((s, i) => { const to = on(i) ? CHOSEN : 0; if (here && s.to !== to) { s.turning = false; s.m = 1; aim(s, to, still() ? 1 : 520); } }); },
    // the pictures fold into their light before the next question opens out of it
    leave() { if (!here || still()) return Promise.resolve(); S.forEach((s, i) => { s.turning = false; s.m = 1; aim(s, TURN, 300); }); return new Promise((ok) => setTimeout(ok, 210)); },
    end() { gone = true; fit.disconnect(); },
  };
}
