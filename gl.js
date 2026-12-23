// Small WebGL helper: one quad, one shader, photos as textures.
const VS = `#version 300 es
in vec2 p; out vec2 q; void main(){ q = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0, 1); }`;
export const HEAD = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform vec2 S; uniform vec4 fit; uniform float t;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 h3(vec2 p){ return vec3(h1(p), h1(p + 7.7), h1(p + 19.1)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.; a *= .5; } return s; }
`;
const pic = s => new Promise((r, j) => { const i = new Image; i.onload = () => r(i); i.onerror = j; i.src = s; });
const cache = {}; export const photo = s => cache[s] ??= pic(s);
export async function quad(cv, frag, { img = [], uni = [], dpr = 1.5, alpha = false, focus = [.5, .5], zoom = 1 } = {}) {
  const im = await Promise.all(img.map(photo)), gl = cv.getContext('webgl2', { antialias: false, alpha, premultipliedAlpha: false }); if (!gl) return null;
  const P = gl.createProgram();
  for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, HEAD + frag]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); }
  gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  const u = {}; for (const k of ['S', 'fit', 't', ...uni]) u[k] = gl.getUniformLocation(P, k);
  const tex = (n, src, mip) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); }
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.uniform1i(gl.getUniformLocation(P, 'T' + n), n); };
  im.forEach((x, n) => tex(n, x, true));
  const G = { gl, u, tex, focus, zoom, fit: [0, 0, 1, 1], W: 1, H: 1,
    size() { const d = Math.min(devicePixelRatio || 1, dpr); G.W = cv.clientWidth; G.H = cv.clientHeight; cv.width = Math.max(1, G.W * d); cv.height = Math.max(1, G.H * d); gl.viewport(0, 0, cv.width, cv.height);
      if (im[0]) { const r = im[0].width / im[0].height, z = typeof G.zoom === 'function' ? G.zoom() : G.zoom, f = typeof G.focus === 'function' ? G.focus() : G.focus, w = Math.max(G.W, G.H * r) * z, h = w / r; G.fit = [(G.W - w) * f[0], (G.H - h) * f[1], w, h]; } },
    at(x, y) { return [G.fit[0] + G.fit[2] * x, G.fit[1] + G.fit[3] * y]; },
    upload(n, src) { gl.activeTexture(gl.TEXTURE0 + n); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); },
    go(t) { gl.uniform2f(u.S, G.W, G.H); gl.uniform4f(u.fit, ...G.fit); gl.uniform1f(u.t, t % 3600); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
  G.size(); return G;
}
