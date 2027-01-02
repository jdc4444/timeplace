// The round pictures in Preferences. They lie flat and still. Touched, a little glass passes through a photograph and is gone again;
// and one question's pictures turn into the next one's under the same glass. A chosen one stands slightly larger.
// The optics are those of his light pictures (futuro-identity/light-turn): every point crosses a sheet of glass of height h and lands at x - z (n - 1) grad h.
// There each colour bends by its own amount. Here they all bend together: split, they leave a yellow line around a small picture on a pale page.
const HEAD = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n";
const BEND = .7912; // n - 1 of SCHOTT N-SF11, for green
// The sheets of glass his light pictures were made with: one for each circle, in turn.
const SHEETS = [[1.421876, 1.074183, .2489], [1.627788, 1.048991, .1641], [1.557595, 1.066703, .1979], [3.87606, 1.212353, .2313], [1.925417, .568795, .1798], [3.111163, .772331, .1785], [4.593658, 1.229984, .164]];
const TOUCH = .17, NEAR = .07, TURN = .2, LARGER = 1.07, PULL = 8.5, KNOTS = 72, TILE = 208, AIR = 26; // how far the glass bends when a picture is pressed, when the pointer comes near, and between questions (1 is all light); a chosen one's size; how soon it lies flat again; points across one circle; pixels across one picture; room around the row, in CSS pixels
const H = (X, Y, ph, fold) => { const c = Math.cos(ph), s = Math.sin(ph), e = Math.max(0, 1 - X * X - Y * Y); return (.88 + .27 * s) * ((.82 + .28 * c) * X * X + (.42 + .19 * s) * Y * Y + .14 * s * X * Y - .13 * c * X + .09 * s * Y) + fold * e * (.34 * Math.sin(5 * X + 2 * Y - ph) * Math.cos(4 * Y + ph) + .2 * X - .14 * Y); };

const NET = HEAD + `in vec2 q;uniform float phase,fold,bend,size,grow;uniform vec2 at,eye,canvas;out vec2 uv;out vec3 b;
float high(vec2 p){vec2 P=2.*p;float X=P.x,Y=P.y,c=cos(phase),s=sin(phase),r=dot(P,P),e=max(0.,1.-r);
 return bend*r*r*((.88+.27*s)*((.82+.28*c)*X*X+(.42+.19*s)*Y*Y+.14*s*X*Y-.13*c*X+.09*s*Y)+fold*e*(.34*sin(5.*X+2.*Y-phase)*cos(4.*Y+phase)+.2*X-.14*Y));}
void main(){vec2 p=q*.5;const float E=.014,nd=.7912;vec2 x=vec2(E,0.),y=vec2(0.,E);float o=high(p),r=high(p+x),l=high(p-x),u=high(p+y),d=high(p-y);
 vec2 go=vec2(r-l,u-d)/(2.*E);b=vec3(r+l-2.*o,(high(p+x+y)+high(p-x-y)-high(p+x-y)-high(p-x+y))*.25,u+d-2.*o)/(E*E);uv=p+.5;
 vec2 c=at+(p-nd*go-eye)*grow*size;gl_Position=vec4(c.x/canvas.x*2.-1.,1.-c.y/canvas.y*2.,0.,1.);}`;
const CARRY = HEAD + `in vec2 uv;in vec3 b;uniform sampler2DArray A,B;uniform float layer,front;out vec4 o;
void main(){vec2 gx=dFdx(uv),gy=dFdy(uv);float s=max(1.,max(length(gx),length(gy))*13.);gx/=s;gy/=s;float m=smoothstep(0.,1.,front*1.6/.6-uv.x/.6);
 vec3 at=vec3(uv,layer),a=mix(textureGrad(A,at,gx,gy).rgb,textureGrad(B,at,gx,gy).rgb,m);
 // light gathers a little where the sheet draws it together
 const float nd=.7912;float d=(1.-nd*b.x)*(1.-nd*b.z)-nd*nd*b.y*b.y,e=2.*abs(d)*length(vec2(dFdx(d),dFdy(d))),r=length(uv-.5)*2.,rim=clamp((1.-r)/max(fwidth(r),1e-5),0.,1.);
 o=vec4(a*rim/pow(d*d+e+1e-5,.06),rim);}`;
const QUAD = HEAD + "in vec2 q;out vec2 uv;void main(){uv=q;gl_Position=vec4(q*2.-1.,0.,1.);}";
const MAT = `const mat3 DI=mat3(1.0752689,0.,-.0752688,0.,1.1235955,-.1235955,0.,0.,1.),CI=mat3(1.0482981,-.0417438,-.0065542,-.0286029,1.0572057,-.0286029,-.0053938,-.0440647,1.0494585),CR=mat3(.955,.038,.007,.026,.948,.026,.006,.040,.954),DY=mat3(.93,0.,.07,0.,.89,.11,0.,0.,1.);
vec3 s2l(vec3 a){return mix(pow((a+.055)/1.055,vec3(2.4)),a/12.92,vec3(lessThanEqual(a,vec3(.04045))));}
vec3 l2s(vec3 a){return mix(1.055*pow(max(a,1e-9),vec3(1./2.4))-.055,a*12.92,vec3(lessThanEqual(a,vec3(.0031308))));}`;
// a photograph back to the light that develops to it
const LIFT = HEAD + `in vec2 uv;uniform sampler2D T;uniform vec4 part;out vec4 o;${MAT}void main(){vec3 c=s2l(texture(T,uv*part.xy+part.zw).rgb);o=vec4(-log(1.-clamp(c*DI,0.,.985))*CI,1.);}`;
// and developed: 1 - exp(-E). Around the photographs there is nothing
const FILM = HEAD + `in vec2 uv;uniform sampler2D E;out vec4 o;${MAT}
void main(){vec4 e=texture(E,uv);vec3 P=l2s(clamp((1.-exp(-max(e.rgb*CR,0.)))*DY,0.,1.));float a=clamp(e.a,0.,1.);o=vec4(min(P,vec3(a)),a);}`;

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
    // a few pictures at a time, each sent off at once: left to pile up, they would hold up the first press
    const ready = (async () => {
      const im = new Image(); im.src = src; await im.decode(); const bits = await createImageBitmap(im), breath = () => { gl.flush(); return new Promise((ok) => setTimeout(ok, 24)); };
      const gl = this.gl, tex = gl.createTexture(), raw = gl.createTexture(), fb = gl.createFramebuffer(), down = Math.ceil(count / across);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bits); bits.close(); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(TILE)), gl.RGBA16F, TILE, TILE, count); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
      for (let i = 0; i < count;) {
        await breath(); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, TILE, TILE); gl.useProgram(this.lift.p); gl.uniform1i(this.lift.u.T, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.bindVertexArray(this.quad);
        for (const end = Math.min(count, i + 4); i < end; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); gl.uniform4f(this.lift.u.part, 1 / across, 1 / down, (i % across) / across, Math.floor(i / across) / down); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      }
      await breath(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.deleteTexture(raw); gl.deleteFramebuffer(fb); gl.flush(); return { tex, count };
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
  // the sheet's slope is even over the circle; it bends the edge of a picture and leaves the middle as it is; and the picture keeps its size and place
  measure(G, t, u) {
    const [ph0, fold, z] = G, ph = ph0 + t, e = .01, S = []; let sum = 0, n = 0; const W = (X, Y) => H(X, Y, ph, fold) * (X * X + Y * Y) ** 2;
    for (let j = 1; j <= 4; j++) for (let i = 0; i < 8 * j; i++) { const v = j / 4, f = Math.PI * i / 4 / j, X = v * Math.cos(f), Y = v * Math.sin(f), gx = (H(X + e, Y, ph, fold) - H(X - e, Y, ph, fold)) / e, gy = (H(X, Y + e, ph, fold) - H(X, Y - e, ph, fold)) / e; sum += (gx * gx + gy * gy) * (j < 4 ? 1 : .5); n += j < 4 ? 1 : .5; S.push(X / 2, Y / 2, (W(X + e, Y) - W(X - e, Y)) / e, (W(X, Y + e) - W(X, Y - e)) / e); }
    const norm = 1 / Math.sqrt(sum / n), k = z * u * norm * BEND; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < S.length; i += 4) { const x = S[i] - k * S[i + 2], y = S[i + 1] - k * S[i + 3]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { bend: z * u * norm, eye: [(x0 + x1) / 2, (y0 + y1) / 2], grow: 1 / Math.sqrt((x1 - x0) * (y1 - y0)) };
  }
  // one circle's picture, added to the rest
  cast(i, A, B, { u, m, t, big }) {
    const gl = this.gl, n = this.net.u, G = SHEETS[i % SHEETS.length], w = this.measure(G, t, u);
    gl.uniform1f(n.phase, G[0] + t); gl.uniform1f(n.fold, G[1]); gl.uniform1f(n.bend, w.bend); gl.uniform2fv(n.eye, w.eye); gl.uniform1f(n.grow, w.grow * big); gl.uniform1f(n.size, this.across); gl.uniform2fv(n.at, this.spots[i]); gl.uniform1f(n.layer, i); gl.uniform1f(n.front, m);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, A.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, B.tex);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
  }
  open(fb, W, H) { const gl = this.gl, n = this.net; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(n.p); gl.uniform1i(n.u.A, 0); gl.uniform1i(n.u.B, 1); gl.uniform2f(n.u.canvas, W, H); gl.bindVertexArray(this.disc); }
  // one pixel nobody sees, now and then: left alone for a second, the graphics fall asleep, and the next press waits for them to wake
  stir() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST); gl.flush(); }
  draw(states) {
    const gl = this.gl, { width: W, height: H } = this.canvas; this.open(this.fine?.fb ?? this.fb, W, H);
    states.forEach((s, i) => { this.cast(i, i < this.A.count ? this.A : this.B, this.B, s); });
    if (this.fine) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fine.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(this.film.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(this.film.u.E, 0); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

// row: the circles, each with a .me-face. on(i): is it chosen. next: the sheet of the question after this one. Returns null where it cannot be drawn: then the photographs stand as they are.
export function light(row, { src, across, count, on, next }) {
  if (none) return null; try { lamp ??= new Lamp(); } catch { none = true; return null; }
  const L = lamp, calm = still(), size = (i) => on(i) ? LARGER : 1, S = Array.from({ length: count }, (_, i) => ({ u: TURN, v: 0, to: 0, m: 0, t: i * .37, big: size(i), larger: size(i), wait: 14 * i })); let gone = false, here = false, was = 0;
  row.classList.add("me-lit");
  const wake = () => { if (here && !gone && L.row === row && !L.frame) { was = 0; L.frame = requestAnimationFrame(run); } };
  const touch = (s, far) => { if (!calm) s.v += far * Math.E * PULL; }; // a push that bends the glass just so far; the glass draws itself flat again, and pushes add up without a jump
  const step = (ms) => { let moving = false; for (const s of S) { if (s.wait > 0) { s.wait -= ms; moving = true; continue; } const dt = ms / 1000, n = Math.ceil(ms / 10); for (let k = 0; k < n; k++) { s.v += (-2 * PULL * s.v - PULL * PULL * (s.u - s.to)) * dt / n; s.u = Math.max(0, s.u + s.v * dt / n); } s.m = Math.min(1, s.m + ms / 380); s.big += (s.larger - s.big) * (1 - Math.exp(-ms / 110)); s.t += s.u * dt * 2;
      if (Math.abs(s.u - s.to) < .002 && Math.abs(s.v) < .02 && s.m === 1 && Math.abs(s.larger - s.big) < .001) { s.u = s.to; s.v = 0; s.big = s.larger; } else moving = true; } return moving; };
  // was: the time of the last frame, 0 after a rest. A slow device shows fewer steps, in the same time
  const run = (now) => { L.frame = 0; if (gone || L.row !== row || !row.isConnected) return; const moving = step(was ? Math.min(250, now - was) : 16); was = now; try { L.draw(S); } catch (e) { return fail(e); } if (moving) L.frame = requestAnimationFrame(run); }; // and then it rests
  const fail = (e) => { console.warn("Preferences: the photographs stand as they are.", e); none = true; gone = true; here = false; lamp = null; row.classList.remove("me-lit"); L.canvas.remove(); };
  const fit = new ResizeObserver(() => { if (!row.isConnected) return fit.disconnect(); if (here && !gone && L.row === row && row.clientWidth) try { L.size(); L.draw(S); } catch (e) { fail(e); } });
  L.load(src, across, count).then((P) => {
    if (gone || !row.isConnected) return; const before = L.B; L.row = row; L.A = before ?? P; L.B = P; row.prepend(L.canvas); L.size(); here = true; cancelAnimationFrame(L.frame); L.frame = 0; fit.observe(row);
    if (calm || !before) for (const s of S) { s.u = calm ? 0 : TURN / 2; s.m = 1; s.wait = 0; } L.draw(S); wake();
    const beat = setInterval(() => { if (gone || L.row !== row || !row.isConnected) clearInterval(beat); else if (!L.frame && !document.hidden) L.stir(); }, 400);
    if (next) setTimeout(() => { if (!gone && !none) L.load(next.src, across, next.count).catch(() => {}); }, 900); // ready before it is needed
  }).catch(fail);
  row.addEventListener("pointerdown", () => { if (here && !gone && L.row === row && !L.frame) L.stir(); });
  row.querySelectorAll(".me-dot").forEach((b, i) => b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && S[i].u < .02) { touch(S[i], NEAR); wake(); } }));
  return {
    set() { S.forEach((s, i) => { const to = size(i); if (s.larger === to) return; s.larger = to; if (calm) s.big = to; touch(s, TOUCH); wake(); }); },
    // the glass comes over the pictures before the next question's appear under it
    leave() { if (!here || calm) return Promise.resolve(); for (const s of S) { s.to = TURN; s.wait = 0; } wake(); return new Promise((ok) => setTimeout(ok, 170)); },
  };
}
