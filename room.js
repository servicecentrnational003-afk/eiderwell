import { quad } from './gl.js';
// One bedroom, three aligned photographs. Rain and mist live on the window only.
const FS = `uniform sampler2D T0, T1, T2, T3, T4; uniform vec4 win; uniform vec2 m, lamp; uniform float lit, dawn, rain, night;
// running drops: a grid of columns, each with its own speed; returns offset and coverage
vec3 drops(vec2 p, float sc){
  p *= sc; vec2 g = vec2(1., .34); p.y -= t * .16 * (.7 + sc * .02); vec2 id = floor(p * g); float c = h1(vec2(id.x, 3.)); p.y -= c * 9.; id = floor(p * g);
  vec3 r = h3(id + sc); vec2 f = fract(p * g) - .5; f.x += (vn(vec2(p.y * 1.4, id.x * 7.)) - .5) * .3;
  float s = fract(t * (.10 + r.z * .16) + r.x), y = (.5 - s) * .8; y = -.42 + .84 * (s * s * (3. - 2. * s));
  vec2 d = (f - vec2((r.y - .5) * .5, y)) / g; float on = step(.35, r.x) * smoothstep(0., .08, s) * (1. - smoothstep(.9, 1., s));
  float a = (1. - smoothstep(.04, .19 * (.5 + r.z), length(d * vec2(1., .8)))) * on;
  float tr = (1. - smoothstep(0., .07, abs(d.x))) * smoothstep(0., .1, -d.y) * (1. - smoothstep(0., 1.7, -d.y)) * on;
  vec2 b = vec2(d.x, fract(d.y * 3.) - .5) ; float bead = (1. - smoothstep(.02, .09, length(b * vec2(1., .36)))) * tr;
  return vec3(d * a * 2.4 + b * bead, max(a, max(bead, tr * .35)));
}
vec3 still(vec2 p, float sc){ p *= sc; vec2 id = floor(p), f = fract(p) - .5; vec3 r = h3(id + 3.); vec2 d = f - (r.xy - .5) * .6; float life = fract(t * .04 + r.z);
  float a = (1. - smoothstep(.03, .10 + .18 * r.z, length(d))) * step(.45, r.x) * smoothstep(0., .1, life) * (1. - smoothstep(.6, 1., life)); return vec3(d * a * 2., a); }
void main(){
  vec2 px = q * S, uv = (px - fit.xy) / fit.zw;
  vec2 k = (uv - win.xy) / win.zw; float gl = step(0., k.x) * step(k.x, 1.) * step(0., k.y) * step(k.y, 1.) * texture(T3, uv).r;
  vec2 c = uv; float mist = 0., dr = 0.; vec2 off = vec2(0.);
  if (gl > .02 && rain > .01) {
    vec2 w = uv * vec2(1.5, 1.);
    vec3 a = drops(w, 15.), b = drops(w + 3.7, 26.), e = still(w, 46.), g = still(w + 1.3, 80.);
    off = a.xy * .05 + b.xy * .026 + e.xy * .02 + g.xy * .011; dr = clamp(a.z + b.z * .9 + e.z * .8 + g.z * .6, 0., 1.);
    float wiped = texture(T4, q).r; mist = (1. - wiped) * (1. - dr) * (.72 + .28 * fbm(uv * 9.)) * rain * gl; c -= off * gl * rain * 1.5;
  }
  float lod = mist * 4.2;
  vec3 ev = textureLod(T0, c, lod).rgb, ni = textureLod(T1, c, lod).rgb, da = textureLod(T2, c, lod).rgb;
  // the lamp dies outward: far corners lose the light first
  float r = distance(px, fit.xy + lamp * fit.zw) / S.y, on = smoothstep(0., .5, lit * 2.6 - r);
  float hand = exp(-pow(distance(px, m) / (S.y * .30), 2.)) * night * (.92 + .05 * sin(t * 5.) + .03 * sin(t * 13.));
  vec3 col = mix(ni, ev, max(on, hand * .85 * (1. - gl)));
  col = mix(col, da, dawn);
  float L = dot(col, vec3(.3, .59, .11));
  col = mix(col, col * .82 + vec3(.13, .115, .12) * (.35 + L * 1.4), mist * .75);
  col += dr * gl * rain * (.03 + .55 * L) * smoothstep(-.4, .9, off.y * 40.);
  col += vec3(1., .62, .3) * exp(-r * 9.) * .10 * on * (1. - dawn);
  o = vec4(col + (h1(px + fract(t)) - .5) * .02, 1);
}`;
export async function Room(cv, o) {
  const G = await quad(cv, FS, { img: ['img/evening.webp', 'img/night.webp', 'img/dawn.webp', 'img/glass.png'], uni: ['win', 'm', 'lamp', 'lit', 'dawn', 'rain', 'night'], focus: o.focus, zoom: o.zoom }); if (!G) return null;
  const { gl, u } = G, wc = document.createElement('canvas'); wc.width = 256; wc.height = 144; const w = wc.getContext('2d', { willReadFrequently: true }); w.fillStyle = '#000'; w.fillRect(0, 0, 256, 144); G.tex(4, wc);
  gl.uniform4f(u.win, ...o.win); gl.uniform2f(u.lamp, ...o.lamp); let fade = 0;
  return Object.assign(G, { lit: o.lit ?? 1, goal: o.lit ?? 1, dawn: o.dawn ?? 0, rain: 1, mx: -999, my: -999, tx: -999, ty: -999,
    wipe(x, y, x0, y0) { const a = 256 / G.W, b = 144 / G.H; w.lineCap = 'round'; for (const [s, c] of [[13, .25], [8, .5], [5, .8]]) { w.strokeStyle = `rgba(255,255,255,${c})`; w.lineWidth = s * Math.max(1, 900 / G.W); w.beginPath(); w.moveTo(x0 * a, y0 * b); w.lineTo(x * a + .01, y * b); w.stroke(); } },
    draw(t, dt) {
      const R = this; R.lit += (R.goal - R.lit) * (1 - Math.exp(-dt * (R.goal > R.lit ? 3.4 : 2.1))); R.mx += (R.tx - R.mx) * (1 - Math.exp(-dt * 6)); R.my += (R.ty - R.my) * (1 - Math.exp(-dt * 6));
      if ((fade += dt) > .12) { w.fillStyle = 'rgba(0,0,0,.02)'; w.fillRect(0, 0, 256, 144); fade = 0; } G.upload(4, wc);
      gl.uniform2f(u.m, R.mx, R.my); gl.uniform1f(u.lit, R.lit); gl.uniform1f(u.dawn, R.dawn); gl.uniform1f(u.rain, R.rain); gl.uniform1f(u.night, 1 - Math.min(1, R.lit * 1.4)); G.go(t);
    } });
}
