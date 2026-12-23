import { quad } from './gl.js';
// Woven cloth, lit from the side. As a cover it drops into the shape of the night; as a curtain it gathers when pulled.
const WEAVE = `
float weave(vec2 p){ vec2 w = p * 1.15; w += (vec2(vn(p * .05), vn(p * .05 + 9.)) - .5) * 3.; float a = sin(w.x * 3.14159), b = sin(w.y * 3.14159), k = step(.5, fract((floor(w.x) + floor(w.y)) * .5));
  float slub = vn(vec2(p.x * .02, floor(w.y) * 3.1)) * vn(vec2(floor(w.x) * 2.7, p.y * .02)); return mix(a * a, b * b, k) * .55 + slub * .9 + vn(p * .7) * .25; }
`;
const COVER = WEAVE + `uniform sampler2D T0; uniform vec2 m; uniform float push;
float top(float x){ return texture(T0, vec2(clamp(x, .002, .998), .5)).r; }
float H(vec2 p){ // p in 0..1 across, px height below the edge matters
  float e = top(p.x), y = p.y - (1. - e), sl = (top(p.x + .012) - top(p.x - .012)) * 30.;
  float n = fbm(vec2(p.x * 9., y * 2.2)) ; float f = sin(p.x * 46. + n * 6.5 + y * (2. + sl)) * .5 + sin(p.x * 21. - y * 3.4 + n * 4.) * .8;
  float roll = 1. - exp(-max(y, 0.) * 26.); vec2 d = (p - m) * vec2(S.x / S.y, 1.); float dent = exp(-dot(d, d) * 60.) * push;
  return (f * .27 * smoothstep(0., .22, y) + n * .34) * (.4 + y) + roll * -.0 + (roll) * .55 - dent * .55; }
void main(){
  vec2 p = q; float y = p.y - (1. - top(p.x)); float px1 = 1. / S.y; float a = smoothstep(-px1, px1 * 1.5, y); if (a < .001) { o = vec4(0); return; }
  vec2 e = vec2(2.5 / S.x, 0.), g = vec2(0., 2.5 / S.y); float h = H(p);
  vec3 n = normalize(vec3((H(p - e) - H(p + e)) * 13., (H(p - g) - H(p + g)) * 13., 1.));
  vec2 P = p * S; float w = weave(P * .62), wx = weave((P + vec2(1.4, 0.)) * .62), wy = weave((P + vec2(0., 1.4)) * .62); n = normalize(n + vec3(w - wx, w - wy, 0.) * .16);
  vec3 l = normalize(vec3(-.55, -.62, .62)); float d = max(dot(n, l), 0.), rim = exp(-y * 34.);
  vec3 lin = vec3(.80, .715, .62) * (.80 + w * .20); vec3 c = lin * (.10 + d * .92) * mix(vec3(1.05, .86, .70), vec3(.62, .52, .62), smoothstep(.0, .75, y));
  c += vec3(.95, .62, .38) * rim * .20 * d; c *= 1. - smoothstep(.45, 1., p.y) * .45; o = vec4(c + (h1(P + fract(t)) - .5) * .02, a);
}`;
const CURTAIN = WEAVE + `uniform float open, sway; uniform vec2 m;
void main(){ // one curtain, fixed on the left, gathers as it opens
  float edge = 1. - open * .90 + (fbm(vec2(q.y * 2.3, t * .16)) - .5) * .05 * (sway + .35) + sway * .035 * sin(q.y * 3.4 + t * 2.2) * q.y; float x = q.x / edge; float a = 1. - smoothstep(1. - 2. / S.x, 1. + 1. / S.x, x); if (a < .001) { // light and shadow next to the cloth
    float s = exp(-(q.x - edge) * 26.); o = vec4(vec3(.10, .03, .02), s * .5); return; }
  float K = 58., z = x * K, wob = fbm(vec2(x * 7., q.y * 1.1 + t * .03)) * 5. + sway * sin(q.y * 4. - t * 2. + x * 7.) * .8; float amp = .55 + open * 1.5;
  float f = sin(z + wob), f2 = sin(z * .43 + wob * 1.7 + 2.); float dx = (cos(z + wob) + .5 * cos(z * .43 + wob * 1.7 + 2.)) * amp;
  vec2 P = vec2(x * S.x, q.y * S.y); float w = weave(P * .62), wx = weave((P + vec2(1.4, 0.)) * .62); vec3 n = normalize(vec3(-dx * .75 + (w - wx) * .16, 0., 1.)); 
  float d = max(dot(n, normalize(vec3(.72, -.1, .55))), 0.); float thin = .5 + .5 * f; // sun behind the cloth shows through where it is one layer
  float sun = exp(-pow((q.y - .42) * 1.5, 2.)) * (.45 + .55 * smoothstep(-.2, 1., x));
  vec3 c = vec3(.66, .50, .40) * (.8 + w * .22) * (.16 + d * .62); c += vec3(1., .56, .30) * thin * sun * (.30 + .24 * w) * (1. - open * .35); c *= .72 + .28 * (.5 + .5 * f2);
  vec2 k = (q - m) * vec2(S.x / S.y, 1.); c += vec3(1., .66, .4) * exp(-dot(k, k) * 14.) * .14; c += vec3(1., .75, .5) * exp(-(1. - x) * 60.) * .35;
  o = vec4(c + (h1(P + fract(t)) - .5) * .02, a);
}`;
export async function Cover(cv) {
  const G = await quad(cv, COVER, { uni: ['m', 'push'], alpha: true }); if (!G) return null; const { gl, u } = G, n = 256, y = new Float32Array(n).fill(.5), v = new Float32Array(n), goal = new Float32Array(n).fill(.5), px = new Uint8Array(n * 4);
  const up = first => { gl.activeTexture(gl.TEXTURE0); for (let i = 0; i < n; i++) px[i * 4] = px[i * 4 + 3] = Math.max(0, Math.min(255, y[i] * 255)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, n, 1, 0, gl.RED, gl.FLOAT, y); }; G.tex(0); up();
  return Object.assign(G, { y, goal, mx: -9, my: -9, push: 0, hit(x, f) { for (let i = 0; i < n; i++) v[i] += f * Math.exp(-((i / n - x) ** 2) * 900); },
    draw(t, dt) { const s = 3; for (let k = 0; k < s; k++) { for (let i = 0; i < n; i++) { const a = y[Math.max(0, i - 1)], b = y[Math.min(n - 1, i + 1)]; v[i] += ((goal[i] - y[i]) * 62 + (a + b - 2 * y[i]) * 420) * dt / s; v[i] *= 1 - 7.5 * dt / s; } for (let i = 0; i < n; i++) y[i] += v[i] * dt / s; }
      up(); gl.uniform2f(u.m, this.mx, this.my); gl.uniform1f(u.push, this.push); G.go(t); } });
}
export async function Curtain(cv) {
  const G = await quad(cv, CURTAIN, { uni: ['open', 'sway', 'm'], alpha: true }); if (!G) return null; const { gl, u } = G;
  return Object.assign(G, { open: 0, goal: 0, sway: 0, mx: .5, my: .5, draw(t, dt) { const o = this.open; this.open += (this.goal - this.open) * (1 - Math.exp(-dt * 4)); this.sway += (Math.min(1.4, Math.abs(this.open - o) / dt * 1.3) - this.sway) * (1 - Math.exp(-dt * 2.4)); gl.uniform1f(u.open, this.open); gl.uniform1f(u.sway, this.sway); gl.uniform2f(u.m, this.mx, this.my); G.go(t); } });
}
