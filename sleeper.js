import { quad } from './gl.js';
// The photograph breathes: the chest is pushed up and down inside the picture.
const FS = `uniform sampler2D T0; uniform vec4 chest; uniform vec2 face; uniform float br, hold, wake;
void main(){
  vec2 px = q * S, uv = (px - fit.xy) / fit.zw, d = (uv - chest.xy) / chest.zw; float g = exp(-dot(d, d) * 1.6);
  uv.y += br * .017 * g; uv.x += br * .003 * g * d.x;
  vec3 c = texture(T0, uv).rgb; float L = dot(c, vec3(.3, .59, .11));
  float r = distance(px, fit.xy + face * fit.zw) / S.y;
  float dark = smoothstep(0., .55, r - (1.25 - hold * 1.15)); // the room closes in on the face
  c = mix(c, vec3(L * .8, L * .86, L) * .9, hold * .75);
  c *= 1. - dark * hold * .97; c *= 1. - .12 * g * (1. - br) ;
  c += vec3(1., .62, .34) * wake * (.10 + L * 1.1) * exp(-r * .8);
  o = vec4(c + (h1(px + fract(t)) - .5) * .022, 1);
}`;
export async function Sleeper(cv, o) {
  const G = await quad(cv, FS, { img: ['img/sleeper.webp'], uni: ['chest', 'face', 'br', 'hold', 'wake'], focus: o.focus, zoom: o.zoom }); if (!G) return null; const { gl, u } = G;
  gl.uniform4f(u.chest, ...o.chest); gl.uniform2f(u.face, ...o.face);
  return Object.assign(G, { br: 0, hold: 0, wake: 0, draw(t) { gl.uniform1f(u.br, this.br); gl.uniform1f(u.hold, this.hold); gl.uniform1f(u.wake, this.wake); G.go(t); } });
}
