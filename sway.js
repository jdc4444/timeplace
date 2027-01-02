// The slightest movement on a photograph that is standing still: a sheet of glass, almost flat, moving slowly in front of it.
// It shifts the picture by a pixel or two and gathers its light by a few hundredths. The frame itself never moves. One look-up for each point of the screen, thirty times a second: less work than playing a film.
export const SWAY = `uniform vec4 sway;
vec3 swaying(vec2 uv){ float a=sway.z,m=max(a,1.),t=sway.y;vec2 p=vec2(uv.x-.5,(uv.y-.5)*a)/m,e=2.*uv-1.;e*=e;e*=e;float w=(1.-e.x)*(1.-e.y)*sway.x;
 vec2 k1=vec2(7.1,5.2),k2=vec2(-6.3,11.4),k3=vec2(15.2,-7.9);float f1=dot(k1,p)+t*.57+.4,f2=dot(k2,p)-t*.43+2.1,f3=dot(k3,p)+t*.71+4.4,A=.00021,B=.000085,C=.00005;
 vec2 d=A*k1*cos(f1)+B*k2*cos(f2)+C*k3*cos(f3);float l=A*dot(k1,k1)*sin(f1)+B*dot(k2,k2)*sin(f2)+C*dot(k3,k3)*sin(f3);return vec3(d*m,l*1.7)*w;}`;
const HEAD = "#version 300 es\nprecision highp float;\n", TOP = HEAD + "in vec2 q;out vec2 uv;void main(){uv=q;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}";
const LOOK = HEAD + SWAY + `in vec2 uv;uniform sampler2D T;uniform vec4 at,box;uniform float seed;out vec4 o;float rnd(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){vec2 u=(uv-box.zw)/box.xy;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){o=vec4(0.,0.,0.,1.);return;}vec3 s=swaying(u),c=texture(T,(u+s.xy*vec2(1.,1./sway.z))*at.xy+at.zw).rgb;c=pow(pow(c,vec3(2.2))*(1.+s.z),vec3(1./2.2));vec3 g=floor(vec3(gl_FragCoord.xy,seed));o=vec4(c+(rnd(g)+rnd(g+19.7)-1.)*min(1.,sway.x)/255.,1.);}`;
export class Sway {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" }); if (!gl) throw 0; this.canvas = canvas; const p = this.p = gl.createProgram();
    for (const [k, t] of [[gl.VERTEX_SHADER, TOP], [gl.FRAGMENT_SHADER, LOOK]]) { const s = gl.createShader(k); gl.shaderSource(s, t); gl.compileShader(s); gl.attachShader(p, s); } gl.bindAttribLocation(p, 0, "q"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p); this.u = (n) => gl.getUniformLocation(p, n);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); this.time = Math.random() * 40; this.amount = 0; this.n = 0;
  }
  // el: a picture that has loaded. how: { all, x, y }, as it stands on the screen
  start(el, how = {}) {
    this.stop(); const gl = this.gl, c = this.canvas, r = c.parentNode.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 3), W = Math.round(r.width * d), H = Math.round(r.height * d); if (!W || !el.naturalWidth) return; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    if (this.el !== el) { if (this.t) gl.deleteTexture(this.t); this.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, el); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.el = el; }
    const S = H / W, P = el.naturalHeight / el.naturalWidth, { all, x = 50, y = 50 } = how; let at = [1, 1, 0, 0], box = [1, 1, 0, 0]; if (all) { const w = Math.min(1, S / P), h = w * P / S; box = [w, h, (1 - w) / 2, (1 - h) / 2]; this.tall = P; } else { const s = S / P, [w, h] = s < 1 ? [1, s] : [1 / s, 1]; at = [w, h, (1 - w) * x / 100, (1 - h) * y / 100]; this.tall = S; }
    gl.viewport(0, 0, W, H); gl.uniform4fv(this.u("at"), at); gl.uniform4fv(this.u("box"), box); this.amount = 0; this.on = true; let was = performance.now(), age = 0, owed = 0; const run = (now) => {
      if (!this.on) return; this.frame = requestAnimationFrame(run); const dt = Math.min(100, Math.max(0, now - was)); was = now; owed += dt; if (owed < 30 && age) return; this.time += owed / 1000; age += owed / 1000; owed = 0; const k = Math.min(1, age / 3.5); this.amount = k * k * (3 - 2 * k); this.show(); c.hidden = false;
    }; this.frame = requestAnimationFrame(run);
  }
  show() { const gl = this.gl; gl.uniform4f(this.u("sway"), this.amount, this.time, this.tall, 0); gl.uniform1f(this.u("seed"), ++this.n % 61); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  stop() { this.on = false; cancelAnimationFrame(this.frame); } // it stands still; whoever takes over hides it
  hide() { this.stop(); this.canvas.hidden = true; }
}
