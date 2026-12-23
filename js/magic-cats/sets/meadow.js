// Magic cats — the two places of "Learning to notice": an ordinary little square with a playground, and Inese's lavender sea.
//
// In the square nothing is only what it seems. A `Wonder` is a thing and a creature at once: both are laid out with the same rings
// of paper (`Shift`), so the one becomes the other under your eyes and nothing is ever swapped. `wonder.see` (0 … 1) is how far
// the chalk has drawn what somebody notices there, `wonder.k` (0 … 1) how far the paper has followed.

import {
  Group, Mesh, BufferGeometry, BufferAttribute, Float32BufferAttribute, DynamicDrawUsage, SphereGeometry, TorusGeometry, ConeGeometry, CylinderGeometry, BoxGeometry, ShapeGeometry, TubeGeometry, CatmullRomCurve3,
  mergeGeometries, InstancedMesh, InstancedBufferGeometry, InstancedBufferAttribute, PlaneGeometry, DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping, MirroredRepeatWrapping, LinearFilter, Vector2, ShaderMaterial, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Vector3, Vector4, Matrix4, Quaternion, Color, Sphere
} from '../../vendor/three.min.js';
import { paper, U, DoubleSide, SKY_GLSL, airUniforms } from '../engine/shade.js';
import { Chalk, Halo, Smoke, Beam } from '../world/fx.js';
import { solid, bush, fence, swing } from '../world/props.js';
import { at, blobPts, outline, hole, sheet, cut, Pen, hex } from '../world/kit.js';
import { Lawn, MEADOWS, horizon } from '../world/ground.js';
import { House } from '../world/house.js';
import { SKIES } from '../world/sky.js';
import { Tree } from '../world/tree.js';
import { Calf, bead } from '../actors/calf.js';
import { taleById } from '../tales.js';
import { rng, TAU, clamp, clamp01, lerp, smooth, ease, noise1 } from '../util.js';

const V = (x, y, z) => new Vector3(x, y, z);
const REF = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

// ── one sheet of paper, two shapes ───────────────────────────────────────────────────────────────────────────────────────
// A part is a tube: `A` the thing, `B` the creature, `more` other poses of it, each a list of control points [x, y, z, r, r2]
// (r: half height in the plane of the drawing, r2: half depth) with the same meaning from one end to the other.
//   n, m: rings, sides · ca / cb: [colour, second colour, pattern] · d: when its first and its last ring change (0 … 1)
//   pa / pb: outline of a ring (default: round) · ref: the axis a ring keeps level · live(q, u, k, t, shift): moves one ring q
//   on: [part, u0, u1, lift]: B is given in the frame of that part (forward, up, sideways), `lift` of its radii above its middle
// or a cloth: { grid: [nx, ny], a(u, v, o), b(u, v, o), live(o, u, v, k, t) }.
export const PAT = { plain: 0, patch: 1, scale: 2, wicker: 3, plank: 4, band: 5, whale: 6, stripe: 7, dots: 8, quilt: 9, stone: 10 };
const ROUND = (m) => Array.from({ length: m + 1 }, (_, s) => { const a = Math.PI + s / m * TAU; return [Math.cos(a), Math.sin(a)]; });      // (the seam lies at the back)
export const BOXY = (p) => (m) => ROUND(m).map(([x, y]) => { const f = 1 / Math.pow(Math.pow(Math.abs(x), p) + Math.pow(Math.abs(y), p), 1 / p); return [x * f, y * f]; });
export const POLY = (q) => (m) => Array.from({ length: m + 1 }, (_, s) => { const x = s / m * q.length, i = Math.floor(x) % q.length, f = x - Math.floor(x), a = q[i], b = q[(i + 1) % q.length]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; });
function rings(p, n) {
  const o = new Float32Array(n * 5), m = p.length, g = (i, e) => { const q = p[clamp(i, 0, m - 1)]; return q[e] === undefined ? (e === 4 ? q[3] : 0) : q[e]; };
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * (m - 1), j = Math.min(m - 2, Math.floor(x)), t = x - j; for (let e = 0; e < 5; e++) { const a = g(j - 1, e), b = g(j, e), c = g(j + 1, e), d = g(j + 2, e), v = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); o[i * 5 + e] = e > 2 ? Math.max(4e-4, v) : v; } }
  return o;
}
const COL = new Color(), shade = (c, u, a) => COL.set(typeof c === 'function' ? c(u, a) : c || '#ffffff');
const PATTERNS = /* glsl */`
  varying vec4 vTx, vSz; varying vec3 vC1, vD1, vC2, vD2; varying float vK; uniform float uSee;
  vec2 mcH2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  vec3 mcPat(float id, vec2 p, vec2 q, vec3 c, vec3 d, vec4 g) {                 // p: on the paper, in world units · q: 0 … 1 along and round
    if (id < 0.5) return c;
    if (id < 1.5) { vec2 u = p / 0.21, n = floor(u); float a = 9.0, b = 9.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 o = n + vec2(float(i), float(j)); float e = distance(u, o + 0.18 + 0.64 * mcH2(o)); if (e < a) { b = a; a = e; } else b = min(b, e); } float f = b - a + (g.g - 0.5) * 0.1; return mix(c, mix(d * 0.82, d * 1.08, smoothstep(0.3, 0.7, f)), smoothstep(0.13, 0.19, f)); }
    if (id < 2.5) { vec2 u = p / vec2(0.105, 0.15); u.y += 0.5 * mod(floor(u.x), 2.0); vec2 f = vec2(fract(u.x), fract(u.y) - 0.5); float e = length(vec2(f.x * 0.9, f.y)); vec3 sc = c * mix(1.06, 0.66, smoothstep(0.4, 0.52, e)) * (0.92 + 0.2 * (1.0 - f.x)); float be = smoothstep(0.15, 0.135, abs(q.y - 0.25)); return mix(sc, d * (1.0 - 0.28 * smoothstep(0.4, 0.5, abs(fract(p.x / 0.13) - 0.5))), be); }
    if (id < 3.5) { vec2 u = p / vec2(0.055, 0.075), n = floor(u); float o = mod(n.x + n.y, 2.0); vec2 f = fract(u) - 0.5; float s = o < 0.5 ? abs(f.y) : abs(f.x); return mix(c, d, smoothstep(0.28, 0.5, s)) * (o < 0.5 ? 1.05 : 0.9); }
    if (id < 4.5) { float w = 0.115, n = floor(p.y / w), f = abs(fract(p.y / w) - 0.5); vec2 h = mcH2(vec2(n, 3.0)); float j = abs(fract(p.x / 0.9 + h.x) - 0.5); return mix(c * (0.88 + 0.24 * h.y), d, max(smoothstep(0.43, 0.47, f), smoothstep(0.488, 0.494, j) * 0.8)); }
    if (id < 5.5) { float f = fract(p.x / 0.3); return mix(c, d, smoothstep(0.46, 0.5, f) * smoothstep(1.0, 0.96, f)); }
    if (id < 6.5) { float dn = abs(q.y - 0.25), be = smoothstep(0.17, 0.145, dn + 0.05 * smoothstep(0.62, 0.95, 1.0 - q.x) + (g.g - 0.5) * 0.02); float gr = smoothstep(0.3, 0.48, abs(fract(q.y * 34.0) - 0.5)) * smoothstep(0.34, 0.5, q.x); vec2 u = p / 0.13, n = floor(u); vec2 h = mcH2(n); float st = (1.0 - smoothstep(0.03, 0.05 + 0.14 * h.x * h.x, distance(fract(u), 0.25 + 0.5 * mcH2(n + 4.0)))) * step(0.5, h.y); return mix(c + st * vec3(0.75, 0.8, 0.9), d * (1.0 - 0.24 * gr), be); }
    if (id < 7.5) { float f = fract(p.x / 0.2); return mix(c, d, smoothstep(0.5, 0.54, f) * smoothstep(1.0, 0.96, f)); }
    if (id < 8.5) { vec2 u = p / 0.15; u.x += 0.5 * mod(floor(u.y), 2.0); return mix(c, d, smoothstep(0.24, 0.19, length(fract(u) - 0.5))); }
    if (id < 9.5) { vec2 u = p / 0.2, n = floor(u), f = abs(fract(u) - 0.5); float h = mcH2(n + 2.0).x; vec3 k = h < 0.2 ? vec3(0.62, 0.09, 0.1) : h < 0.4 ? vec3(0.95, 0.62, 0.16) : h < 0.6 ? vec3(0.16, 0.36, 0.62) : h < 0.8 ? vec3(0.9, 0.84, 0.72) : vec3(0.82, 0.32, 0.46); float dt = smoothstep(0.17, 0.13, length(fract(u * 2.0) - 0.5)) * step(0.5, fract(h * 7.3)); k = mix(k, vec3(0.96, 0.92, 0.84), dt * 0.7); float e = max(f.x, f.y); return mix(k, k * 0.45, smoothstep(0.455, 0.49, e)) + vec3(0.3) * smoothstep(0.03, 0.01, abs(e - 0.41)) * step(0.5, fract((p.x + p.y) * 22.0)); }
    float n = g.g * 0.6 + g.r * 0.4; return mix(c, d, smoothstep(0.52, 0.62, n)) * (0.85 + 0.3 * g.a);
  }`;

export class Shift {
  constructor(parts, o) {
    o = o || {}; this.parts = parts; this.k = 0; this.mix = {}; this.t = 0; this.see = { value: 0 }; let nv = 0; const ix = [];
    for (const p of parts) {
      p.v0 = nv; p.d = p.d || [0, 0.3];
      if (p.grid) { const [nx, ny] = p.grid; p.count = (nx + 1) * (ny + 1); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = nv + j * (nx + 1) + i; ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
      else {
        const n = p.n = p.n || 12, m = p.m = p.m || 10, R = n + 4; p.A5 = rings(p.A, n); p.B5 = rings(p.B, n); p.more5 = {}; for (const q in p.more || {}) p.more5[q] = rings(p.more[q], n); p.qa = (p.pa || ROUND)(m); p.qb = (p.pb || ROUND)(m); p.cap = p.cap || [1, 1]; p.ref = REF[p.ref || 'z'];
        p.c = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, r: 0, q: 0, k: 0, T: V(1, 0, 0), N: V(0, 1, 0), S: V(0, 0, 1) })); p.count = R * (m + 1);
        for (let i = 0; i < R - 1; i++) for (let s = 0; s < m; s++) { const a = nv + i * (m + 1) + s, b = a + m + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      }
      nv += p.count;
    }
    const F = (n) => new Float32Array(nv * n), P = this.P = F(3), N = this.N = F(3), K = this.K = F(1), c1 = F(3), d1 = F(3), c2 = F(3), d2 = F(3), tx = F(4), sz = F(4);
    const paint = (i, u, a, p, la, ga, lb, gb) => { const A = p.ca || [], B = p.cb || p.ca || []; shade(A[0], u, a).toArray(c1, i * 3); shade(A[1] || A[0], u, a).toArray(d1, i * 3); shade(B[0], u, a).toArray(c2, i * 3); shade(B[1] || B[0], u, a).toArray(d2, i * 3); tx.set([u, a, PAT[A[2]] || 0, PAT[B[2]] || 0], i * 4); const z = p.ps || 1; sz.set([la * z, ga * z, lb * z, gb * z], i * 4); };
    for (const p of parts) {
      if (p.grid) { const [nx, ny] = p.grid; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) paint(p.v0 + j * (nx + 1) + i, i / nx, j / ny, p, p.w || 0.6, p.h || 0.6, p.w2 || p.w || 0.6, p.h2 || p.h || 0.6); continue; }
      const len = (Q) => { let l = 0; for (let i = 1; i < p.n; i++) l += Math.hypot(Q[i * 5] - Q[i * 5 - 5], Q[i * 5 + 1] - Q[i * 5 - 4], Q[i * 5 + 2] - Q[i * 5 - 3]); return l; }, la = len(p.A5), lb = len(p.B5);
      for (let i = 0; i < p.n + 4; i++) { const e = clamp(i - 2, 0, p.n - 1); for (let s = 0; s <= p.m; s++) paint(p.v0 + i * (p.m + 1) + s, e / (p.n - 1), s / p.m, p, la, TAU * (p.A5[e * 5 + 3] + p.A5[e * 5 + 4]) / 2, lb, TAU * (p.B5[e * 5 + 3] + p.B5[e * 5 + 4]) / 2); }
    }
    const g = this.geo = new BufferGeometry(), dyn = (a, n) => { const q = new BufferAttribute(a, n); q.setUsage(DynamicDrawUsage); return q; };
    g.setAttribute('position', dyn(P, 3)); g.setAttribute('normal', dyn(N, 3)); g.setAttribute('aK', dyn(K, 1)); for (const [q, a, n] of [['aC1', c1, 3], ['aD1', d1, 3], ['aC2', c2, 3], ['aD2', d2, 3], ['aTx', tx, 4], ['aSz', sz, 4]]) g.setAttribute(q, new Float32BufferAttribute(a, n)); g.setIndex(ix); g.boundingSphere = new Sphere(V(0, o.mid || 1.5, 0), o.reach || 5);
    this.mesh = new Mesh(g, paper({ side: DoubleSide, grain: 0.8, crayon: 0.16, scale: 0.9, wrap: 0.42, thin: o.thin || 0.12, rim: 0.5, key: 'shift', uniforms: { uSee: this.see },
      vert: { pars: 'attribute vec4 aTx, aSz; attribute vec3 aC1, aD1, aC2, aD2; attribute float aK; varying vec4 vTx, vSz; varying vec3 vC1, vD1, vC2, vD2; varying float vK;', begin: 'vTx = aTx; vSz = aSz; vC1 = aC1; vD1 = aD1; vC2 = aC2; vD2 = aD2; vK = aK; vOPos = vec3(aTx.x * mix(aSz.x, aSz.z, aK), (aTx.y - 0.5) * mix(aSz.y, aSz.w, aK), 0.0); vONor = vec3(0.0, 0.0, 1.0);' },
      frag: { pars: PATTERNS, color: 'float kc = smoothstep(0.4, 0.6, vK + (gT.r - 0.5) * 0.5 * (1.0 - abs(vK * 2.0 - 1.0))); diffuseColor.rgb *= mix(mcPat(vTx.z, vec2(vTx.x * vSz.x, (vTx.y - 0.5) * vSz.y), vTx.xy, vC1, vD1, gT), mcPat(vTx.w, vec2(vTx.x * vSz.z, (vTx.y - 0.5) * vSz.w), vTx.xy, vC2, vD2, gT), kc);',
        // where the paper is just turning into something else it is all chalk dust and light
        end: 'float fr = 1.0 - abs(vK * 2.0 - 1.0); fr *= fr; outgoingLight += vec3(0.86, 0.9, 1.0) * (fr * (0.25 + 1.5 * smoothstep(0.45, 0.75, gT.r + fr * 0.2)) + uSee * 0.22 * smoothstep(0.55, 0.8, gT.b)) * (1.0 - 0.6 * kc * (1.0 - fr));' } }));
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.dirty = true;
  }
  // when does ring u of a part change?
  _k(p, u) { const d = lerp(p.d[0], p.d[1], u) * 0.62; return clamp01((this.k - d) / 0.38); }
  update(dt, t) {
    if (!this.dirty && this.k === this._was && (this.k === 0 && !this.lively)) return; this._was = this.k; this.dirty = false; const P = this.P, N = this.N, K = this.K, O = this._o || (this._o = V()), O2 = this._o2 || (this._o2 = V()); this.t = t;
    for (const p of this.parts) {
      if (p.grid) { const [nx, ny] = p.grid; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, k0 = this._k(p, v), k = ease.inOutCubic(k0), q = p.v0 + j * (nx + 1) + i; O.set(0, 0, 0); p.a(u, v, O, t, this); if (k > 0) { p.b(u, v, O2, t, this); O.lerp(O2, k); O.z += Math.sin(Math.PI * k) * 0.35 * Math.sin(u * 5 + v * 3); } P[q * 3] = O.x; P[q * 3 + 1] = O.y; P[q * 3 + 2] = O.z; K[q] = k0; } this._gridN(p, nx, ny); continue; }
      const n = p.n, m = p.m, A = p.A5, B = p.B5, c = p.c, X = p.ref;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), k0 = this._k(p, u), k = ease.inOutCubic(k0), e = i * 5, q = c[i], pop = 1 + 0.3 * Math.sin(Math.PI * k); if (p.on) this._ride(p, u, B[e], B[e + 1], B[e + 2], O); else O.set(B[e], B[e + 1], B[e + 2]); q.x = lerp(A[e], O.x, k); q.y = lerp(A[e + 1], O.y, k); q.z = lerp(A[e + 2], O.z, k); q.r = lerp(A[e + 3], B[e + 3], k) * pop; q.q = lerp(A[e + 4], B[e + 4], k) * pop; q.k = k; q.k0 = k0;
        for (const w in p.more5) { const g = this.mix[w]; if (g > 0) { const C = p.more5[w], h = g * k; q.x = lerp(q.x, C[e], h); q.y = lerp(q.y, C[e + 1], h); q.z = lerp(q.z, C[e + 2], h); q.r = lerp(q.r, C[e + 3], h); q.q = lerp(q.q, C[e + 4], h); } }
        if (p.live) p.live(q, u, k, t, this, i);
      }
      for (let i = 0; i < n; i++) { const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)], q = c[i], T = q.T.set(b.x - a.x, b.y - a.y, b.z - a.z); if (T.lengthSq() < 1e-12) T.set(0, 1, 0); T.normalize(); O.set(X[0], X[1], X[2]); q.N.crossVectors(T, O); if (q.N.lengthSq() < 1e-6) q.N.set(T.y, -T.x, 0.01); if (p.level && q.y > 1.4) { q.N.set(-T.x * T.y, 1 - T.y * T.y, -T.z * T.y); if (q.N.lengthSq() < 1e-4) q.N.set(1, 0, 0); } q.N.normalize(); q.S.crossVectors(q.N, T); }
      for (let i = 0; i < n + 4; i++) {                                          // two more rings at either end round it off
        const e = clamp(i - 2, 0, n - 1), q = c[e], cp = i < 2 ? p.cap[0] : i > n + 1 ? p.cap[1] : 0, o = i < 2 ? 2 - i : i > n + 1 ? i - n - 1 : 0, sg = i < 2 ? -1 : 1, off = o === 2 ? cp : o === 1 ? cp * 0.72 : 0, f = o === 2 ? 0.001 : o === 1 ? (cp ? 0.72 : 0.98) : 1, rr = Math.min(q.r, q.q) * off * sg;
        for (let s = 0; s <= m; s++) { const j = (p.v0 + i * (m + 1) + s), y = lerp(p.qa[s][1], p.qb[s][1], q.k) * q.r * f, z = lerp(p.qa[s][0], p.qb[s][0], q.k) * q.q * f; P[j * 3] = q.x + q.N.x * y + q.S.x * z + q.T.x * rr; P[j * 3 + 1] = q.y + q.N.y * y + q.S.y * z + q.T.y * rr; P[j * 3 + 2] = q.z + q.N.z * y + q.S.z * z + q.T.z * rr; K[j] = q.k0; }
      }
      this._tubeN(p, n + 4, m);
    }
    const g = this.geo.attributes; g.position.needsUpdate = g.normal.needsUpdate = g.aK.needsUpdate = true;
  }
  _ride(p, u, x, y, z, o) { const w = p.on, h = p.host || (p.host = this.parts.find((q) => q.id === w[0])), a = lerp(w[1], w[2] === undefined ? w[1] : w[2], u) * (h.n - 1), i = Math.min(h.n - 2, Math.floor(a)), f = a - i, A = h.c[i], B = h.c[i + 1], l = y + (w[3] || 0) * lerp(A.r, B.r, f); for (const e of ['x', 'y', 'z']) o[e] = lerp(A[e], B[e], f) + lerp(A.T[e], B.T[e], f) * x + lerp(A.N[e], B.N[e], f) * l + lerp(A.S[e], B.S[e], f) * z; }
  _cross(j, a, b, c, d, fx, fy, fz) { const P = this.P, N = this.N, ax = P[b * 3] - P[a * 3], ay = P[b * 3 + 1] - P[a * 3 + 1], az = P[b * 3 + 2] - P[a * 3 + 2], bx = P[d * 3] - P[c * 3], by = P[d * 3 + 1] - P[c * 3 + 1], bz = P[d * 3 + 2] - P[c * 3 + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z); if (l < 1e-12) { x = fx; y = fy; z = fz; } else { x /= l; y /= l; z /= l; } N[j * 3] = x; N[j * 3 + 1] = y; N[j * 3 + 2] = z; }
  _tubeN(p, R, m) { const w = m + 1; for (let i = 0; i < R; i++) { const q = p.c[clamp(i - 2, 0, p.n - 1)], e = i < 2 ? -1 : 1; for (let s = 0; s <= m; s++) { const j = p.v0 + i * w + s, l = p.v0 + i * w + (s === 0 ? m - 1 : s - 1), r = p.v0 + i * w + (s === m ? 1 : s + 1); if (i === 0 || i === R - 1) { this.N[j * 3] = q.T.x * e; this.N[j * 3 + 1] = q.T.y * e; this.N[j * 3 + 2] = q.T.z * e; } else this._cross(j, l, r, j - w, j + w, q.N.x, q.N.y, q.N.z); } } }
  _gridN(p, nx, ny) { const w = nx + 1; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const q = p.v0 + j * w + i; this._cross(q, j < ny ? q + w : q, j > 0 ? q - w : q, i > 0 ? q - 1 : q, i < nx ? q + 1 : q, 0, 0, 1); } }
  // a place on a tube: ring u (0 … 1), a turns round it (0.5: towards us, 0.75: its back), `out` radii from the middle → position, and which way is out / along
  at(p, u, a, out, pos, quat) {
    if (typeof p === 'string') p = this.parts.find((q) => q.id === p); const x = u * (p.n - 1), i = Math.min(p.n - 2, Math.floor(x)), f = x - i, A = p.c[i], B = p.c[i + 1], an = Math.PI + a * TAU, r = lerp(A.r, B.r, f), q = lerp(A.q, B.q, f), N = this._n || (this._n = V()), S = this._s || (this._s = V()), T = this._t || (this._t = V()); N.lerpVectors(A.N, B.N, f).normalize(); S.lerpVectors(A.S, B.S, f).normalize(); T.lerpVectors(A.T, B.T, f).normalize();
    pos.set(lerp(A.x, B.x, f), lerp(A.y, B.y, f), lerp(A.z, B.z, f)).addScaledVector(N, Math.sin(an) * r * out).addScaledVector(S, Math.cos(an) * q * out);
    if (quat) { const o = this._q || (this._q = V()), w = this._w || (this._w = V()), M = this._M || (this._M = new Matrix4()); o.copy(N).multiplyScalar(Math.sin(an) / Math.max(r, 1e-3)).addScaledVector(S, Math.cos(an) / Math.max(q, 1e-3)).normalize(); w.crossVectors(N, o); if (w.lengthSq() < 1e-4) w.copy(T); w.normalize(); T.crossVectors(o, w); M.makeBasis(w, T, o); quat.setFromRotationMatrix(M); }
    return pos;
  }
  // what the chalk draws: the edge of the finished creature, without the lines that would run through its inside
  outline() {
    const k0 = this.k, o = []; this.k = 1; this.dirty = true; this.update(0, 0); const T = this.parts.filter((p) => !p.grid && p.B5.some((v, i) => i % 5 === 3 && v > 0.012));
    const inside = (x, y, me) => T.some((p) => p !== me && p.line !== false && p.c.some((q) => Math.hypot(q.x - x, q.y - y) < q.r * 0.93)), put = (pts, me) => { let run = []; const end = () => { if (run.length > 1) o.push(run); run = []; }; for (const q of pts) { if (inside(q[0], q[1], me)) end(); else run.push(q); } end(); };
    for (const p of this.parts) { if (p.line === false) continue; if (p.grid) { const [nx, ny] = p.grid, w = nx + 1, g = (i, j) => { const q = (p.v0 + j * w + i) * 3; return [this.P[q], this.P[q + 1]]; }, e = []; for (let i = 0; i <= nx; i++) e.push(g(i, 0)); for (let j = 1; j <= ny; j++) e.push(g(nx, j)); for (let i = nx - 1; i >= 0; i--) e.push(g(i, ny)); for (let j = ny - 1; j >= 0; j--) e.push(g(0, j)); o.push(e); continue; }
      if (T.indexOf(p) < 0) continue; const L = [], R = []; for (const q of p.c) { const nx = -q.T.y, ny = q.T.x, l = Math.hypot(nx, ny) || 1; L.push([q.x + nx / l * q.r, q.y + ny / l * q.r]); R.push([q.x - nx / l * q.r, q.y - ny / l * q.r]); } const z = p.c[p.n - 1], a = p.c[0], arc = (q, s) => { const c = Math.atan2(q.T.y, q.T.x), e = []; for (let i = 1; i < 7; i++) { const w = c + s * (Math.PI / 2 - Math.PI * i / 7); e.push([q.x + Math.cos(w) * q.r, q.y + Math.sin(w) * q.r]); } return e; };
      put([...L, ...(p.cap[1] ? arc(z, 1) : []), ...R.slice().reverse(), ...(p.cap[0] ? arc(a, 1).map(([x, y]) => [2 * a.x - x, 2 * a.y - y]) : []), L[0]], p); }
    this.k = k0; this.dirty = true; this.update(0, 0); return o;
  }
}

// ── an eye ── a glossy bead with a paper lid; `open` 0 … 1
export class Eye {
  constructor(o) { Object.assign(this, { out: 0.9, tilt: 0 }, o); this.mesh = bead(o.r, o.lid); this.open = this.mesh.open; this.k = 0; this.want = 0; this.wink = 2 + Math.random() * 3; }      // {part, u, a, r, out, lid: colour, tilt}
  place(s) { s.at(this.part, this.u, this.a, this.out, this.mesh.position, this.mesh.quaternion); if (this.tilt) this.mesh.rotateZ(this.tilt); }
  update(dt) { this.wink -= dt; if (this.wink < -0.13) this.wink = 1.8 + Math.random() * 4; const w = this.wink < 0 && this.want > 0.5 ? 0 : this.want; this.k += (w - this.k) * (1 - Math.exp(-dt * (this.wink < 0.05 ? 34 : 7))); this.open.value = this.k; }
}

// ── things that are something else ──
export class Wonder {
  // {id, parts, eyes, marks: more chalk lines, mid: where to look, r: its size for a finger, shot: {at, w, h}, restless: moves while it is still only a thing}
  constructor(o) {
    this.id = o.id; this.group = new Group(); this.group.position.set(o.x || 0, o.y || 0, o.z || 0); this.group.rotation.y = o.rot || 0; this.group.scale.setScalar(o.size || 1); this.shift = new Shift(o.parts, o); this.group.add(this.shift.mesh); this.see = 0; this.k = 0; this.t = 0; this.mid = o.mid || V(0, 1, 0); this.r = o.r || 1; this.shotBox = o.shot;
    this.eyes = (o.eyes || []).map((e) => { const q = new Eye(e); this.group.add(q.mesh); return q; }); this.shift.update(0, 0); const art = o.art || this.shift.outline().concat(o.marks || []);
    this.chalk = new Chalk(art, { width: o.pen || 0.026, glow: 1.1, color: '#e4ecff', drift: 0.006 }); this.chalk.group.position.z = (o.front || 0.45) * (Math.cos(o.rot || 0) < 0 ? -1 : 1); this.chalk.mesh.geometry.boundingSphere.radius = 9; this.chalk.mesh.material.depthWrite = true; this.group.add(this.chalk.group); this.chalk.set(0); this.live = o.live || null; this.restless = !!o.restless;
  }
  get found() { return this.k >= 1; }
  show(on) { this.group.visible = on; if (!on && this.lantern && this.lantern.lamp) this.lantern.lamp.want = 0; }
  // where a point of its own space is in the world
  world(p, out) { this.group.updateMatrixWorld(); return this.group.localToWorld((out || V()).copy(p)); }
  look(out) { return this.world(this.mid, out); }
  set(k) { this.k = k; this.see = k > 0 ? 1 : 0; return this; }
  update(dt, t, wind) {
    this.t += dt; const s = this.shift; s.k = this.k; s.wind = wind; s.lively = this.k > 0 || this.restless; if (this.live) this.live(dt, this.t, wind); s.see.value = this.see * (1 - clamp01(this.k * 2)); s.update(dt, this.t);
    if (this.chalk.k !== this.see) this.chalk.set(this.see); this.chalk.u.uA.value = clamp01(this.see * 6) * (1 - smooth(clamp01((this.k - 0.55) / 0.45))); this.chalk.mesh.visible = this.chalk.u.uA.value > 0.01;
    for (const e of this.eyes) { e.mesh.visible = this.k > 0.55; if (e.mesh.visible) { e.update(dt); e.place(s); const g = smooth(clamp01((this.k - 0.55) / 0.3)); e.mesh.scale.set(e.r * g, e.r * g, e.r * 0.62 * g); } }
  }
}

// A lantern on a hook: glass, a little roof, a light of its own.
class Lantern {
  constructor(sky, o) {
    o = o || {}; const g = this.group = new Group(), c = o.color || '#34465e', s = o.size || 1; this.s = s; this.hang = new Group(); g.add(this.hang); this.hang.scale.setScalar(s);
    this.hang.add(solid([[new TorusGeometry(0.045, 0.012, 6, 14), c, at(0, -0.045, 0)], [new ConeGeometry(0.21, 0.15, 6), c, at(0, -0.165, 0)], [new CylinderGeometry(0.09, 0.06, 0.05, 6), c, at(0, -0.575, 0)], [new SphereGeometry(0.028, 8, 6), c, at(0, -0.62, 0)], ...Array.from({ length: 6 }, (_, i) => { const a = (i + 0.5) / 6 * TAU; return [new CylinderGeometry(0.011, 0.011, 0.33, 5), c, at(Math.cos(a) * 0.14, -0.4, Math.sin(a) * 0.14, Math.sin(a) * 0.18, 0, Math.cos(a) * -0.18)]; })]));
    this.hang.children[0].castShadow = false; this.glass = new Mesh(new CylinderGeometry(0.165, 0.105, 0.32, 6), paper({ color: '#ffe9ac', grain: 0.5, emissive: '#ffb53e', emissiveIntensity: 3.4 })); this.glass.position.y = -0.4; this.hang.add(this.glass); this.halo = new Halo({ r: 1.15 * s, color: '#ffbf5a', power: 0.42 }); this.halo.group.position.y = -0.4 * s; g.add(this.halo.group);
    this.lamp = sky ? sky.lamp({ color: '#ffbe62', power: o.power || 6, reach: o.reach || 7.5 }) : null; this.on = 1; this.k = 1; this.a = 0; this.v = 0; this.x = null; this.t = 0;
  }
  // p: where it hangs from, in its parent's space
  update(dt, p) {
    this.t += dt; this.group.position.copy(p); if (this.x === null) this.x = p.x; const ax = (p.x - this.x) / Math.max(dt, 1e-3); this.x = p.x; this.v += (-this.a * 26 - this.v * 1.5 - clamp(ax, -4, 4) * 2.2 + Math.sin(this.t * 1.1) * 0.35) * dt; this.a = clamp(this.a + this.v * dt, -0.9, 0.9); this.hang.rotation.z = this.a;
    this.k += (this.on - this.k) * (1 - Math.exp(-dt * 4)); const f = this.k * (0.95 + 0.05 * Math.sin(this.t * 7.1) * Math.sin(this.t * 3.3)); this.glass.material.emissiveIntensity = 0.12 + 3.4 * f; this.halo.k.value = 0.6 * f; if (this.lamp) { this.group.updateWorldMatrix(true, false); this.lamp.pos.set(0, -0.42 * this.s, 0.2).applyMatrix4(this.group.matrixWorld); this.lamp.want = f; }
  }
}

// small features that only the creature has: nostrils and the like, hidden inside the thing
const dot = (on, x, y, z, r, c, o) => Object.assign({ n: 3, m: 8, d: [0.55, 0.6], line: false, ref: 'x', A: [[0, 1, 0, 0.001], [0, 1, 0, 0.001]], B: [[x, y, z - r * 0.3, r], [x, y, z + r * 0.3, r]], on, ca: [c], cb: [c] }, o || {});

// The street lamp is a giraffe who carries a lantern in her teeth.
export function giraffe(o) {
  const CREAM = '#ffe09c', PATCH = '#d5722c', IRON = '#3b5872', BRASS = '#d9a844', HOOF = '#8a4f2c', foot = (x, z) => [[0, 0.52, 0, 0.05], [x * 0.55, 0.45, z * 0.55, 0.045], [x, 0.17, z, 0.04], [x * 1.3, 0.05, z * 1.3, 0.055]], leg = (x, z) => [[x, 1.5, z * 0.8, 0.15], [x, 0.98, z, 0.1], [x + 0.02, 0.48, z, 0.075], [x, 0.08, z, 0.095]];
  const L = new Lantern(o.sky, { size: 1.05 }), P = V();
  const w = new Wonder(Object.assign({
    id: 'giraffe', r: 1.1, mid: V(-0.2, 2.3, 0), shot: { at: [-0.3, 2.05, 0], w: 4.4, h: 4.7 }, front: 0.45,
    parts: [
      { id: 'spine', n: 52, m: 18, d: [0, 0.55], cap: [1, 0.7], ca: [(u) => (Math.abs(u - 0.375) < 0.012 || Math.abs(u - 0.2) < 0.012 || Math.abs(u - 0.74) < 0.012 ? BRASS : IRON)], cb: [(u) => (u > 0.93 ? '#fff0cf' : CREAM), (u) => (u > 0.77 ? '#f3bf72' : PATCH), 'patch'],
        A: [[0, 0.02, 0, 0.25], [0, 0.12, 0, 0.24], [0, 0.34, 0, 0.13], [0, 0.62, 0, 0.1], [0, 0.84, 0, 0.13], [0, 1.02, 0, 0.055], [0, 1.6, 0, 0.05], [0, 2.3, 0, 0.05], [0, 2.95, 0, 0.055], [-0.07, 3.3, 0, 0.048], [-0.3, 3.48, 0, 0.045], [-0.56, 3.38, 0, 0.042], [-0.66, 3.16, 0, 0.036]],
        B: [[0.95, 1.55, 0, 0.13], [0.82, 1.62, 0, 0.31], [0.44, 1.6, 0, 0.4], [0.04, 1.63, 0, 0.385], [-0.25, 1.86, 0, 0.29], [-0.45, 2.25, 0, 0.185], [-0.56, 2.68, 0, 0.15], [-0.62, 3.08, 0, 0.14], [-0.66, 3.42, 0, 0.18], [-0.82, 3.64, 0, 0.255], [-1.05, 3.58, 0, 0.225], [-1.27, 3.42, 0, 0.17], [-1.42, 3.34, 0, 0.15]],
        more: { bow: [[0.95, 1.55, 0, 0.13], [0.82, 1.62, 0, 0.31], [0.44, 1.6, 0, 0.4], [0.04, 1.63, 0, 0.385], [-0.27, 1.84, 0, 0.29], [-0.6, 2.1, 0, 0.185], [-1.0, 2.34, 0, 0.15], [-1.4, 2.46, 0, 0.14], [-1.74, 2.42, 0, 0.18], [-1.98, 2.24, 0, 0.255], [-2.06, 2.0, 0, 0.225], [-2.05, 1.76, 0, 0.17], [-2.04, 1.6, 0, 0.15]] },      // the lantern lowered to somebody who is asleep
        live: (q, u, k, t, s) => { const h = smooth(clamp01((u - 0.3) / 0.7)) * k; q.x += h * (Math.sin(t * 0.8) * 0.05 - (s.nod || 0) * 0.12); q.y -= h * h * (s.nod || 0) * 0.3; q.z += h * (Math.sin(t * 0.53 + 1) * 0.05 + (s.turn || 0)); if (u < 0.33) { q.y += Math.sin(t * 1.5) * 0.008 * k; q.r *= 1 + 0.012 * k * Math.sin(t * 1.5); } } },
      ...[[-0.1, 0.2], [-0.1, -0.2], [0.74, 0.19], [0.74, -0.19]].map(([x, z], i) => ({ n: 12, m: 10, d: [0.1 + i * 0.03, 0.3], cap: [0, 0.35], A: foot(x > 0 ? 0.24 : -0.24, z > 0 ? 0.24 : -0.24), B: leg(x, z), ca: [IRON], cb: [(u) => (u > 0.88 ? HOOF : u > 0.6 ? '#fff1cc' : CREAM)] })),
      ...[-1, 1].map((s) => ({ n: 7, m: 8, d: [0.5, 0.6], ref: 'x', on: ['spine', 0.745, 0.745, 0.85], A: [[-0.07, 3.38, 0, 0.012], [-0.06, 3.47, 0, 0.018], [-0.05, 3.55, 0, 0.045], [-0.045, 3.6, 0, 0.03]], B: [[0, 0, s * 0.09, 0.036], [-0.02, 0.14, s * 0.12, 0.03], [-0.05, 0.27, s * 0.14, 0.058], [-0.055, 0.32, s * 0.145, 0.04]], ca: [BRASS], cb: [(u) => (u > 0.55 ? HOOF : CREAM)] })),
      ...[-1, 1].map((s) => ({ n: 9, m: 10, ref: 'x', d: [0.52, 0.62], line: s > 0 ? undefined : false, on: ['spine', 0.7, 0.7, 0.35], A: [[0, 3.0, 0, 0.02], [0, 3.02, s * 0.02, 0.05, 0.02], [0, 3.04, s * 0.03, 0.05, 0.02], [0, 3.05, s * 0.04, 0.01]], B: [[0, 0, s * 0.19, 0.04, 0.03], [-0.1, 0.06, s * 0.3, 0.1, 0.032], [-0.22, 0.09, s * 0.42, 0.08, 0.026], [-0.33, 0.08, s * 0.5, 0.01, 0.01]], ca: [BRASS], cb: [(u) => (u > 0.2 && u < 0.8 ? '#ffd0a0' : CREAM)], live: (q, u, k, t) => { q.y += u * k * 0.06 * Math.sin(t * 5 + s) * smooth(clamp01(Math.sin(t * 0.7 + s * 2) * 3 - 1.6)); } })),
      { n: 20, m: 8, d: [0.2, 0.55], on: ['spine', 0.34, 0.72, 0.95], A: [[0, 0.95, 0, 0.02], [0, 1.6, 0, 0.02], [0, 2.2, 0, 0.02], [0, 2.7, 0, 0.02], [-0.02, 3.1, 0, 0.02]], B: [[0, -0.02, 0, 0.02, 0.02], [0, 0.02, 0, 0.07, 0.026], [0, 0.03, 0, 0.085, 0.026], [0, 0.03, 0, 0.085, 0.026], [0, 0.02, 0, 0.05, 0.024]], ca: [IRON], cb: ['#a4552a'], live: (q, u, k) => { q.r *= 1 + 0.2 * k * Math.sin(u * 66); } },
      { n: 12, m: 8, d: [0.1, 0.4], A: [[0, 0.3, 0, 0.01], [0, 0.25, 0, 0.01], [0, 0.2, 0, 0.01], [0, 0.15, 0, 0.01]], B: [[1.0, 1.7, 0, 0.04], [1.2, 1.46, 0, 0.026], [1.25, 1.12, 0, 0.022], [1.22, 0.94, 0, 0.065], [1.2, 0.76, 0, 0.006]], ca: [IRON], cb: [(u) => (u > 0.6 ? HOOF : CREAM)], live: (q, u, k, t) => { q.x += u * u * k * 0.12 * Math.sin(t * 1.7); q.z += u * u * k * 0.1 * Math.cos(t * 1.3); } },
      dot(['spine', 0.985], 0.05, 0.05, 0.075, 0.022, HOOF), dot(['spine', 0.985], 0.05, 0.05, -0.075, 0.022, HOOF)
    ],
    eyes: [1, -1].map((s) => ({ part: 'spine', u: 0.815, a: s > 0 ? 0.555 : 0.945, out: 0.86, r: 0.086, lid: '#f1c678' })),
    live: (dt) => { const s = w.shift; s.at('spine', 1, 0.25, w.k > 0.5 ? 0.6 : 0.2, P); L.update(dt, P); s.mix.bow = w.bow; s.nod = w.nod; s.turn = w.turn; }
  }, o));
  w.bow = w.nod = w.turn = 0; w.lantern = L; w.group.add(L.group); return w;
}

// The slide is a dragon, asleep, with his chin on the sand. (He is always cold; the children who slide down his neck warm him.)
export function dragon(o) {
  const TEAL = '#2fa197', DEEP = '#ffd98c', RAIL = '#f4c33f', POST = '#ee6b4d', CORAL = '#ff7d52', chute = POLY([[-1, 0.2], [-0.97, -0.5], [0, -0.56], [0.97, -0.5], [1, 0.2], [1, 0.75], [0.84, 0.75], [0.8, -0.2], [0, -0.27], [-0.8, -0.2], [-0.84, 0.75], [-1, 0.75]]);
  const SP = [[0.74, 0.13], [0.7, 0.17], [0.66, 0.2], [0.62, 0.23], [0.54, 0.26], [0.46, 0.27], [0.385, 0.25], [0.31, 0.21], [0.24, 0.17], [0.17, 0.13], [0.1, 0.1]], rung = (i) => { const u = (i + 0.7) / 6.4, x = lerp(1.62, 2.3, u), y = lerp(1.72, 0, u); return [[x, y, -0.27, 0.03], [x, y, 0, 0.03], [x, y, 0.27, 0.03]]; };
  const wing = (s) => { const arm = [[0.78, 1.52, 0.34], [1.02, 1.9, 0.44], [1.5, 1.86, 0.54], [2.08, 1.46, 0.62]], up = [[0.78, 1.52, 0.3], [0.86, 2.2, 0.62], [1.18, 2.72, 1.05], [1.7, 2.9, 1.5]], pt = (L, u, o) => { const x = u * 3, i = Math.min(2, Math.floor(x)), f = x - i; o.set(lerp(L[i][0], L[i + 1][0], f), lerp(L[i][1], L[i + 1][1], f), lerp(L[i][2], L[i + 1][2], f)); }; const O = V();
    return { grid: [16, 5], line: false, d: [0.35, 0.6], ca: [RAIL], cb: ['#ffc06a', CORAL, 'stripe'], w: 1.6, h: 0.9, a: (u, v, q) => { q.set(lerp(1.42, 0.72, u), 2.3, s * 0.27); }, b: (u, v, q, t, S) => { pt(arm, u, q); const w = S.mix.wings || 0; pt(up, u, O); const f = ((Math.round(u * 16)) % 2 ? 1 : -1) * 0.055 * v, sc = 1 - 0.2 * Math.abs(Math.sin(u * Math.PI * 4)) * v, br = Math.sin(t * 1.2) * 0.02; q.y += br; const x1 = q.x + v * (0.16 - u * 0.12), y1 = q.y - v * (0.92 - 0.42 * u) * sc, z1 = q.z + 0.42 * Math.sin(v * 1.5) * (1 - 0.5 * u) + f; const x2 = O.x + v * (0.55 - 0.2 * u), y2 = O.y - v * (1.05 - 0.2 * u) * sc, z2 = O.z + f * 1.4 - 0.1 * v; q.set(lerp(x1, x2, w), lerp(y1, y2, w), s * lerp(z1, z2, w)); } }; };
  const w = new Wonder(Object.assign({
    id: 'dragon', r: 1.5, mid: V(0.5, 1.15, 0.2), shot: { at: [0.55, 1.15, 0], w: 6.2, h: 3.9 }, front: 0.75, reach: 5,
    parts: [
      { id: 'spine', n: 60, m: 24, d: [0.45, 0], cap: [1, 0.55], pa: chute, ca: [(u, a) => (a > 0.52 && a < 0.98 ? '#48b8ab' : TEAL), '#fff'], cb: [TEAL, (u) => (u < 0.2 ? TEAL : DEEP), 'scale'],
        A: [[2.36, 0.02, 0, 0.02, 0.02], [2.28, 0.25, 0, 0.02, 0.02], [2.1, 0.6, 0, 0.02, 0.02], [1.92, 1.05, 0, 0.02, 0.02], [1.76, 1.45, 0, 0.02, 0.02], [1.62, 1.72, 0, 0.09, 0.34], [1.22, 1.76, 0, 0.13, 0.36], [0.82, 1.72, 0, 0.16, 0.36], [0.4, 1.42, 0, 0.17, 0.36], [-0.05, 1.02, 0, 0.17, 0.36], [-0.5, 0.66, 0, 0.17, 0.36], [-0.95, 0.38, 0, 0.17, 0.36], [-1.25, 0.29, 0, 0.16, 0.36], [-1.5, 0.27, 0, 0.14, 0.36], [-1.76, 0.28, 0, 0.12, 0.35]],
        B: [[2.35, 0.09, 1.32, 0.03], [2.95, 0.1, 1.0, 0.07], [3.22, 0.14, 0.42, 0.11], [3.02, 0.24, 0.05, 0.17], [2.5, 0.46, 0, 0.27], [1.95, 0.76, 0, 0.44], [1.32, 0.96, 0, 0.58], [0.72, 1.04, 0, 0.52], [0.22, 1.05, 0, 0.36], [-0.2, 0.88, 0, 0.255], [-0.6, 0.6, 0, 0.205], [-0.98, 0.45, 0, 0.32, 0.34], [-1.38, 0.37, 0, 0.29, 0.31], [-1.72, 0.24, 0, 0.18, 0.22], [-1.94, 0.24, 0, 0.19, 0.235]],
        more: { fly: [[4.3, 1.75, 0, 0.03], [3.75, 1.5, 0, 0.07], [3.2, 1.32, 0, 0.11], [2.65, 1.25, 0, 0.17], [2.1, 1.28, 0, 0.27], [1.6, 1.36, 0, 0.42], [1.1, 1.42, 0, 0.52], [0.6, 1.42, 0, 0.48], [0.14, 1.46, 0, 0.34], [-0.28, 1.62, 0, 0.25], [-0.64, 1.86, 0, 0.21], [-1.0, 2.0, 0, 0.32, 0.34], [-1.4, 1.96, 0, 0.29, 0.31], [-1.74, 1.84, 0, 0.18, 0.22], [-1.96, 1.84, 0, 0.19, 0.235]] },
        live: (q, u, k, t, s) => { const fl = s.mix.fly || 0; if (fl) { q.y += fl * (0.16 * Math.sin(t * 2.4 - (1 - u) * 6.5) * (0.35 + Math.abs(u - 0.5)) + 0.1 * Math.sin(t * 2.4 + 0.6)); q.z += fl * 0.12 * Math.sin(t * 1.1 - (1 - u) * 5) * (1 - u); } const b = Math.sin(t * 1.2), c = Math.exp(-Math.pow((u - 0.47) / 0.14, 2)); q.r *= 1 + 0.05 * k * b * c; q.q *= 1 + 0.05 * k * b * c; q.y += 0.035 * k * b * c; const e = smooth(clamp01((u - 0.62) / 0.3)) * k; q.y += e * ((s.lift || 0) * (0.62 + 0.25 * u) + Math.max(0, b) * 0.012); q.x += e * (s.lift || 0) * 0.12; if (u < 0.2) q.x += (0.2 - u) * k * 0.5 * Math.sin(t * 0.9 - u * 8); } },
      // posts of the slide: his legs
      ...[[0.95, 0.3, 0], [0.95, -0.3, 0], [1.5, 0.3, 1], [1.5, -0.3, 1]].map(([x, z, h]) => { const s = Math.sign(z); return { n: 14, m: 10, d: [0.15, 0.35], cap: [1, 0.9], line: z > 0 ? undefined : false, A: [[x, 1.66, z, 0.045], [x, 1.1, z, 0.045], [x, 0.5, z * 1.08, 0.045], [x, 0.02, z * 1.16, 0.05]], B: h ? [[1.82, 0.72, s * 0.34, 0.3], [1.46, 0.5, s * 0.6, 0.27], [1.62, 0.18, s * 0.66, 0.13], [1.18, 0.1, s * 0.68, 0.115]] : [[0.62, 0.86, s * 0.36, 0.22], [0.72, 0.42, s * 0.56, 0.15], [0.42, 0.13, s * 0.6, 0.11], [-0.02, 0.1, s * 0.6, 0.115]], more: { fly: h ? [[1.62, 1.24, s * 0.3, 0.26], [1.85, 0.98, s * 0.4, 0.2], [2.3, 0.96, s * 0.38, 0.12], [2.7, 0.9, s * 0.36, 0.1]] : [[0.5, 1.3, s * 0.32, 0.19], [0.62, 1.0, s * 0.42, 0.13], [0.95, 0.92, s * 0.42, 0.1], [1.22, 0.84, s * 0.4, 0.1]] }, ca: [POST], cb: [TEAL, TEAL, 'scale'] }; }),
      // ladder and handrail: the arms of his wings
      ...[-1, 1].map((s) => ({ n: 26, m: 7, d: [0.3, 0.55], line: s > 0 ? undefined : false, A: [[2.36, 0, s * 0.27, 0.032], [2.0, 0.86, s * 0.27, 0.032], [1.62, 1.75, s * 0.27, 0.032], [1.5, 2.3, s * 0.27, 0.032], [1.25, 2.5, s * 0.27, 0.032], [0.9, 2.36, s * 0.27, 0.032], [0.7, 1.9, s * 0.28, 0.032], [0.68, 1.72, s * 0.29, 0.032]], B: [[0.66, 1.3, s * 0.28, 0.07], [0.76, 1.5, s * 0.33, 0.065], [0.92, 1.76, s * 0.4, 0.058], [1.02, 1.9, s * 0.44, 0.055], [1.26, 1.92, s * 0.49, 0.048], [1.5, 1.86, s * 0.54, 0.042], [1.8, 1.68, s * 0.58, 0.034], [2.1, 1.44, s * 0.62, 0.02]], more: { wings: [[0.66, 1.3, s * 0.26, 0.07], [0.78, 1.56, s * 0.32, 0.065], [0.82, 1.9, s * 0.47, 0.058], [0.86, 2.2, s * 0.62, 0.055], [1.0, 2.48, s * 0.84, 0.048], [1.18, 2.72, s * 1.05, 0.042], [1.44, 2.84, s * 1.28, 0.034], [1.76, 2.92, s * 1.54, 0.02]] }, ca: [RAIL], cb: [TEAL] })),
      wing(1), wing(-1),
      // rungs: the crest along his back
      ...SP.map(([u, h], i) => ({ n: 6, m: 8, ref: 'x', d: [0.4, 0.45], cap: [0, 0.4], on: ['spine', u, u, 0.86], A: i < 6 ? rung(i) : [[1.2, 1.7, 0, 0.001], [1.2, 1.7, 0, 0.001]], B: [[0, 0, 0, 0.035, h * 0.52], [-0.03, h * 0.5, 0, 0.028, h * 0.36], [-0.09, h * 1.06, 0, 0.008, 0.012]], ca: [RAIL], cb: [CORAL] })),
      // horns, ears, nostrils
      ...[-1, 1].map((s) => ({ n: 9, m: 8, ref: 'y', d: [0.1, 0.15], on: ['spine', 0.79, 0.79, 0.78], line: s > 0 ? undefined : false, A: [[-1.6, 0.34, s * 0.36, 0.03], [-1.6, 0.36, s * 0.37, 0.04], [-1.6, 0.37, s * 0.39, 0.03]], B: [[0, 0, s * 0.14, 0.055], [-0.13, 0.13, s * 0.2, 0.046], [-0.32, 0.2, s * 0.22, 0.03], [-0.46, 0.33, s * 0.2, 0.008]], ca: [RAIL], cb: ['#fff0cf'] })),
      ...[-1, 1].map((s) => ({ n: 7, m: 8, ref: 'x', d: [0.1, 0.2], on: ['spine', 0.785, 0.785, 0.15], line: false, A: [[-1.3, 0.3, s * 0.3, 0.001], [-1.3, 0.3, s * 0.3, 0.001]], B: [[0, 0, s * 0.27, 0.05, 0.03], [-0.13, 0.05, s * 0.38, 0.1, 0.022], [-0.3, 0.12, s * 0.46, 0.012, 0.01]], ca: [TEAL], cb: ['#ffb35c'] })),
      dot(['spine', 0.99, 0.99, 0.55], 0.02, 0, 0.085, 0.035, '#1f6f6a', { d: [0, 0] }), dot(['spine', 0.99, 0.99, 0.55], 0.02, 0, -0.085, 0.035, '#1f6f6a', { d: [0, 0] })
    ],
    eyes: [1, -1].map((s) => ({ part: 'spine', u: 0.868, a: s > 0 ? 0.6 : 0.9, out: 0.87, r: 0.1, lid: '#3bb0a4' })),
    live: (dt, t) => { const s = w.shift; s.lift = w.lift; s.mix.fly = w.fly; s.mix.wings = w.fly ? 0.62 + 0.38 * Math.sin(t * 2.4) : w.wings; }
  }, o));
  w.lift = w.wings = w.fly = 0; return w;
}

// The washing on its line is a ship under sail: the basket is the hull, the sheets are the sails, and the socks are her signal flags.
export function ship(o) {
  const ROPE = '#e8d7a8', WOOD = '#b98a4c', ra = (u) => [lerp(-2, 2, u), 2.3 - 0.2 * Math.sin(Math.PI * u)], rb = (u) => (u < 0.5 ? [lerp(-2.55, 0, u * 2), lerp(1.42, 3.92, u * 2)] : [lerp(0, 2.1, u * 2 - 1), lerp(3.92, 1.45, u * 2 - 1)]), line = (f) => Array.from({ length: 25 }, (_, i) => { const [x, y] = f(i / 24); return [x, y, 0.02, 0.016]; });
  const flap = (u, v, t, w, k) => Math.sin(t * 2.1 + v * 4 + u * 3 + k) * 0.075 * v * (0.4 + w * 2) + w * v * 0.28;
  const cloth = (u0, u1, h, B, ca, cb, k) => ({ grid: [14, 12], d: [0.15, 0.5], w: 4 * (u1 - u0), h, w2: 1.6, h2: 2.2, ca, cb, a: (u, v, q, t, s) => { const [x, y] = ra(lerp(u0, u1, u)); q.set(x, y - 0.02 - v * h, 0.02 + flap(u, v, t, s.wind || 0.35, k)); }, b: B });
  const small = (u, pts, c, ub, more) => { const [x, y] = ra(u), [X, Y] = rb(ub); return Object.assign({ n: 9, m: 8, d: [0.25, 0.4], cap: [0.3, 0.8], A: pts.map((p) => [x + p[0], y + p[1], 0.03, p[2], p[3] || 0.022]), B: pts.map((p) => [X + p[0] * 0.9, Y + p[1] * 0.9 - 0.02, 0.03, p[2] * 0.9, p[3] || 0.02]), ca: c, cb: c, line: false, live: (q, v, k, t) => { q.z += Math.sin(t * 2.6 + x * 3 + v * 2) * 0.06 * v; q.x += k * v * 0.05 * (1 + Math.sin(t * 3.1 + x)); } }, more || {}); };
  const sock = [[0, 0, 0.055], [0, -0.13, 0.055], [0.005, -0.25, 0.06], [-0.05, -0.32, 0.06], [-0.15, -0.34, 0.045]], shirt = [[0, 0.0, 0.1], [0, -0.1, 0.15], [0, -0.24, 0.14], [0, -0.42, 0.155]], sleeves = (u) => { const [x, y] = ra(u); return [x, y]; };
  const arms = (u, ub, c) => { const [x, y] = ra(u), [X, Y] = rb(ub), f = (x, y) => [[x - 0.27, y - 0.17, 0.03, 0.05, 0.02], [x - 0.12, y - 0.06, 0.03, 0.065, 0.02], [x + 0.12, y - 0.06, 0.03, 0.065, 0.02], [x + 0.27, y - 0.17, 0.03, 0.05, 0.02]]; return { n: 9, m: 8, d: [0.25, 0.4], cap: [0, 0], A: f(x, y), B: f(X, Y), ca: c, cb: c, line: false }; };
  const hull = POLY([[-1, 0.5], [-0.94, -0.15], [-0.62, -0.72], [0, -1], [0.62, -0.72], [0.94, -0.15], [1, 0.5], [0.97, 0.62], [0.5, 0.52], [0, 0.5], [-0.5, 0.52], [-0.97, 0.62]]), tub = POLY([[-0.92, 0.7], [-0.84, -0.3], [-0.74, -1], [0, -1.02], [0.74, -1], [0.84, -0.3], [0.92, 0.7], [0.9, 0.86], [0.5, 0.94], [0, 1.06], [-0.5, 0.94], [-0.9, 0.86]]);
  const RED = '#d0493a', w = new Wonder(Object.assign({
    id: 'ship', r: 1.5, mid: V(0, 1.7, 0), shot: { at: [0, 1.95, 0], w: 6.0, h: 4.6 }, front: 0.5, reach: 6, restless: true,
    parts: [
      { id: 'hull', n: 34, m: 24, d: [0.1, 0.2], cap: [0, 0.2], pa: tub, pb: hull, ca: [(u, a) => (a > 0.54 && a < 0.96 ? '#fffdf6' : '#dba968'), (u, a) => (a > 0.54 && a < 0.96 ? '#dfe4f2' : '#94602f'), 'wicker'], cb: [(u, a) => (a > 0.46 && a < 0.57 || a < 0.03 || a > 0.93 ? '#fff3d6' : a > 0.5 ? '#d8a45c' : RED), (u, a) => (a > 0.5 && a < 0.96 ? '#8a5a2c' : '#8f2a22'), 'plank'],
        A: [[0.52, 0.27, 0.4, 0.27, 0.33], [0.4, 0.27, 0.4, 0.28, 0.35], [0, 0.27, 0.4, 0.28, 0.36], [-0.4, 0.27, 0.4, 0.28, 0.35], [-0.52, 0.27, 0.4, 0.27, 0.33]], B: [[1.95, 1.2, 0, 0.22, 0.3], [1.72, 0.9, 0, 0.46, 0.44], [0.9, 0.66, 0, 0.56, 0.58], [0, 0.6, 0, 0.58, 0.6], [-0.9, 0.68, 0, 0.52, 0.5], [-1.6, 0.96, 0, 0.34, 0.26], [-2.05, 1.26, 0, 0.12, 0.06]] },
      // the poles: mast and boom
      { n: 16, m: 8, d: [0.2, 0.35], cap: [0, 0.6], A: [[-2, 0, 0, 0.05], [-2, 1.2, 0, 0.045], [-2, 2.42, 0, 0.042]], B: [[0, 0.7, 0, 0.065], [0, 2.4, 0, 0.055], [0, 4.0, 0, 0.034]], ca: [WOOD], cb: [WOOD] }, { n: 12, m: 8, d: [0.2, 0.35], line: false, A: [[2, 0, 0, 0.05], [2, 1.2, 0, 0.045], [2, 2.42, 0, 0.042]], B: [[0.0, 1.5, 0, 0.034], [0.8, 1.48, 0, 0.034], [1.75, 1.46, 0, 0.026]], ca: [WOOD], cb: [WOOD] },
      { n: 8, m: 8, d: [0.35, 0.4], A: [[-0.5, 0.42, 0.4, 0.012], [-0.6, 0.5, 0.4, 0.014], [-0.5, 0.58, 0.4, 0.012]], B: [[-1.7, 1.16, 0, 0.05], [-2.15, 1.32, 0, 0.04], [-2.6, 1.45, 0, 0.024]], ca: ['#94602f'], cb: [WOOD] }, { n: 8, m: 8, d: [0.35, 0.4], A: [[0.5, 0.42, 0.4, 0.012], [0.6, 0.5, 0.4, 0.014], [0.5, 0.58, 0.4, 0.012]], cap: [0, 0], B: [[0.95, 1.12, 0, 0.24, 0.27], [1.2, 1.14, 0, 0.24, 0.27], [1.45, 1.16, 0, 0.24, 0.27]], pb: BOXY(9), ca: ['#94602f'], cb: ['#fff3d6', '#8a5a2c', 'plank'] }, ...[1.05, 1.32].map((x) => ({ n: 3, m: 12, d: [0.6, 0.6], line: false, ref: 'x', cap: [0, 0.2], A: [[0.6, 0.5, 0.4, 0.001], [0.6, 0.5, 0.4, 0.001]], B: [[x, 1.18, 0.262, 0.075], [x, 1.18, 0.285, 0.07]], ca: ['#94602f'], cb: ['#ffd76a'] })), { n: 4, m: 12, d: [0.5, 0.55], cap: [0.2, 0.2], pb: BOXY(9), A: [[0.6, 0.5, 0.4, 0.001], [0.6, 0.5, 0.4, 0.001]], B: [[0.86, 1.38, 0, 0.03, 0.33], [1.54, 1.42, 0, 0.03, 0.33]], ca: ['#94602f'], cb: ['#4f86b8'] },
      { n: 25, m: 6, d: [0.2, 0.45], A: line(ra), B: line(rb), ca: [ROPE], cb: [ROPE], line: false },
      cloth(0.62, 0.92, 1.35, (u, v, q, t, s) => { const f = v * 0.98 + 0.02; q.set(0.05 + u * f * 1.62, 3.72 - v * 2.2, 0.03 + 0.42 * Math.sin(Math.PI * (0.15 + 0.7 * u)) * Math.sin(Math.PI * Math.min(1, v * 0.9)) + Math.sin(t * 1.9 + v * 3) * 0.02); }, ['#ffffff', '#a9c8f0', 'stripe'], ['#fffaf0', '#f2c9a0', 'plain'], 0.4),
      cloth(0.12, 0.37, 1.15, (u, v, q, t, s) => { const f = v * 0.98 + 0.02; q.set(-0.05 - (1 - u) * f * 1.72, 3.5 - v * 1.98, 0.03 + 0.34 * Math.sin(Math.PI * (0.15 + 0.7 * u)) * Math.sin(Math.PI * Math.min(1, v * 0.9)) + Math.sin(t * 2.2 + v * 3 + 1) * 0.02); }, ['#ffe9a6', '#f0a63c', 'dots'], ['#ffe9a6', '#f0a63c', 'dots'], 1.7),
      small(0.055, sock, ['#e8506a', '#ffffff', 'stripe'], 0.2), small(0.42, sock, ['#5a8fd8', '#ffffff', 'stripe'], 0.31), small(0.95, sock, ['#e8506a', '#ffffff', 'stripe'], 0.83), small(0.52, shirt, ['#58b7a2'], 0.68), arms(0.52, 0.68, ['#58b7a2']), small(0.585, sock, ['#5a8fd8', '#ffffff', 'stripe'], 0.76),
      { grid: [10, 3], d: [0.4, 0.5], w: 0.3, h: 0.3, line: false, ca: ['#ff8a7a'], cb: ['#ff5f4f'], a: (u, v, q, t) => { const [x, y] = ra(0.46); q.set(x + (u - 0.5) * 0.24, y - v * 0.26, 0.03 + Math.sin(t * 2.3 + v * 3) * 0.03 * v); }, b: (u, v, q, t) => { q.set(0.03 + u * 0.85, 4.0 - v * 0.3 * (1 - u * 0.86) - 0.03 - 0.1 * u, Math.sin(t * 5 - u * 5) * 0.09 * u); } }
    ],
    live: (dt, t) => { const s = w.shift; w.waves.u.uK.value = 1; w.waves.u.uA.value += ((w.dry ? 0 : 1) * smooth(clamp01((w.k - 0.8) * 5)) * (0.55 + 0.45 * clamp01(w.sail * 2)) - w.waves.u.uA.value) * Math.min(1, dt * 3); w.waves.mesh.visible = w.waves.u.uA.value > 0.01; w.waves.group.position.x = Math.sin(t * 0.7) * 0.14; w.group.rotation.z = w.k * Math.sin(t * 0.9) * 0.035 * (0.4 + w.sail); s.wind = (w.wind || 0.35) + (w.gust || 0); }
  }, o));
  const wave = (y, x0, x1, p) => { const q = []; for (let i = 0; i <= 60; i++) { const x = lerp(x0, x1, i / 60); q.push([x, y + 0.085 * Math.abs(Math.sin(x * 3.1 + p)) - 0.04]); } return q; };
  w.sail = 0; w.waves = new Chalk([wave(0.12, -2.7, 2.6, 0), wave(-0.1, -2.1, 2.9, 1.2), wave(-0.3, -1.4, 1.7, 2.2)], { width: 0.024, glow: 0.9, color: '#cfe4ff', drift: 0.03 }); w.waves.group.position.z = 0.75; w.waves.mesh.geometry.boundingSphere.radius = 9; w.waves.u.uA.value = 0; w.group.add(w.waves.group); return w;
}

// The stone by the path is a snail.
export function snail(o) {
  const coil = (R, k, fr, sy, y0, cx) => Array.from({ length: 23 }, (_, i) => { const u = i / 22, a = -0.35 - u * TAU * 2.55, q = R * Math.exp(-u * 2.5); return [cx - Math.cos(a) * q, y0 + Math.sin(a) * q * sy, 0, fr(u, q), k * fr(u, q) * (1 - 0.1 * u)]; }), PINK = '#ff9f7e', w = new Wonder(Object.assign({
    id: 'snail', r: 0.42, mid: V(-0.02, 0.24, 0), shot: { at: [-0.08, 0.34, 0], w: 1.9, h: 1.15 }, front: 0.24, reach: 1.2, pen: 0.011,
    parts: [
      { id: 'coil', n: 70, m: 14, ps: 2.4, d: [0.1, 0.5], cap: [1, 0.6], ca: ['#a39bb0', '#857c98', 'stone'], cb: [(u) => COL2.set('#ffd9a8').lerp(COL3.set('#ff8f80'), u), (u) => COL2.set('#e8705e').lerp(COL3.set('#b8476a'), u), 'band'], A: coil(0.115, 1.15, (u, q) => 0.085 + 0.5 * q * (1 - u * 0.3), 0.72, 0.13, 0.03), B: coil(0.19, 1.05, (u, q) => 0.52 * q + 0.012, 1, 0.3, 0.05), live: (q, u, k, t) => { q.y += 0.008 * k * Math.sin(t * 2.2); } },
      { id: 'foot', n: 26, m: 12, d: [0.35, 0.6], cap: [1, 1], ca: ['#857c98'], cb: [(u) => COL2.set('#ffd2b0').lerp(COL3.set('#ffe9d2'), u)], A: [[0.12, 0.08, 0, 0.03], [0.06, 0.08, 0, 0.04], [0, 0.08, 0, 0.04], [-0.04, 0.09, 0, 0.04], [-0.08, 0.1, 0, 0.03]], B: [[0.48, 0.022, 0, 0.016, 0.03], [0.26, 0.05, 0, 0.05, 0.085], [0.02, 0.065, 0, 0.066, 0.1], [-0.2, 0.08, 0, 0.066, 0.09], [-0.33, 0.17, 0, 0.066, 0.075], [-0.4, 0.31, 0, 0.074, 0.08], [-0.45, 0.37, 0, 0.062, 0.07]], live: (q, u, k, t, s) => { q.y += 0.01 * k * Math.sin(u * 16 - t * 4) * (1 - u); const h = smooth(clamp01((u - 0.62) / 0.38)) * k; q.x += h * (0.02 * Math.sin(t * 1.1) + (s.shy || 0) * 0.12); q.y -= h * (s.shy || 0) * 0.12; } },
      ...[-1, 1].map((s) => ({ id: 'horn' + s, n: 10, m: 8, d: [0.55, 0.62], line: s > 0 ? undefined : false, on: ['foot', 0.93, 0.93, 0.7], A: [[-0.05, 0.12, 0, 0.003], [-0.05, 0.12, 0, 0.003]], B: [[0, 0, s * 0.035, 0.018], [0.03, 0.09, s * 0.055, 0.013], [0.05, 0.18, s * 0.07, 0.012], [0.055, 0.215, s * 0.075, 0.03]], ca: ['#857c98'], cb: ['#ffd2b0'], live: (q, u, k, t, z) => { const y = z.parts[1].c[24].y; q.y = lerp(q.y, y, (z.shy || 0) * 0.85); q.x += u * k * 0.025 * Math.sin(t * 1.3 + s); } })),
      ...[-1, 1].map((s) => ({ n: 5, m: 6, d: [0.6, 0.64], line: false, on: ['foot', 0.99, 0.99, -0.2], A: [[-0.05, 0.1, 0, 0.002], [-0.05, 0.1, 0, 0.002]], B: [[0, 0, s * 0.03, 0.012], [0.05, -0.03, s * 0.045, 0.008], [0.08, -0.03, s * 0.05, 0.011]], ca: ['#857c98'], cb: ['#ffc09a'] }))
    ],
    eyes: [1, -1].map((s) => ({ part: 'horn' + s, u: 0.98, a: 0.5, out: 0.5, r: 0.034, lid: '#ffc09a' })), live: () => { w.shift.shy = w.shy; }
  }, o)); w.shy = 0; return w;
}
const COL2 = new Color(), COL3 = new Color();

// The bench is a bed: its slats become the frame, its back the headboard, and the plaid over the back is a patchwork quilt.
export function bed(o) {
  const OAK = '#c9a14e', DARK = '#8a6a34', PAINT = '#7fa8dc', B8 = BOXY(9), plank = (A, B, ca, cb, d, more) => Object.assign({ n: 4, m: 16, d: d || [0.1, 0.2], cap: [0, 0], pa: B8, pb: B8, A, B, ca, cb }, more || {});
  const seat = (z, B) => plank([[-0.95, 0.47, z, 0.024, 0.058], [0.95, 0.47, z, 0.024, 0.058]], B, [OAK, DARK, 'plank'], [PAINT]), back = (y, z, B, d) => plank([[-0.95, y, z, 0.02, 0.06], [0.95, y, z, 0.02, 0.06]], B, [OAK, DARK, 'plank'], [PAINT], d, { ref: 'y', n: 15 });
  const leg = (x, z, X, Z, h) => ({ n: 9, m: 12, d: [0.15, 0.3], cap: [0, 1], pa: B8, A: [[x, 0, z, 0.036], [x, 0.24, z, 0.036], [x, 0.45, z, 0.036]], B: [[X, 0, Z, 0.045], [X, h * 0.7, Z, 0.045], [X, h - 0.03, Z, 0.04], [X, h + 0.07, Z, 0.062]], ca: ['#6f5426'], cb: [(u) => (u > 0.8 ? '#ffd76a' : PAINT)] });
  const quilt = { grid: [26, 18], d: [0.45, 0.7], line: false, w: 1.0, h: 0.75, w2: 1.62, h2: 1.75, ps: 1, ca: ['#fff', '#fff', 'quilt'], cb: ['#fff', '#fff', 'quilt'],
    // folded over the backrest … spread over whoever sleeps underneath
    a: (u, v, q) => { const y = 1.02 - 0.42 * Math.abs(v * 2 - 1); q.set(0.18 + u * 0.62, y + 0.012, -0.33 + (v - 0.5) * 0.12 + (v > 0.5 ? 0.05 : -0.05)); },
    b: (u, v, q, t, s) => { const x = lerp(-1.02, 0.5, u), z = lerp(-0.86, 0.86, v), w = 0.55, a = Math.abs(z), over = Math.max(0, a - w), body = s.sleeper || 0, br = 0.012 * Math.sin(t * 1.35) * body, h = body * (lerp(0.13, 0.33, smooth(clamp01((x + 0.75) / 1.1))) * Math.exp(-Math.pow(z / 0.27, 2)) * smooth(clamp01((x + 1.02) / 0.3)) + br * Math.exp(-Math.pow(z / 0.3, 2)) * smooth(u)); q.set(x + Math.sin(z * 9) * 0.012, 0.71 + h - over * 1.25 + 0.012 * Math.sin(x * 11 + z * 5), Math.sign(z) * (Math.min(a, w) + over * 0.36) + Math.sin(x * 14) * 0.02 * (over > 0 ? 1 : 0)); } };
  const w = new Wonder(Object.assign({
    id: 'bed', r: 1.05, mid: V(0, 0.75, 0), shot: { at: [0, 0.95, 0], w: 3.7, h: 2.5 }, front: 0.7, reach: 3, pen: 0.02,
    parts: [
      seat(0.2, [[-1.08, 0.42, 0.56, 0.085, 0.022], [1.08, 0.42, 0.56, 0.085, 0.022]]), seat(0.07, [[-1.05, 0.46, 0.2, 0.02, 0.16], [1.05, 0.46, 0.2, 0.02, 0.16]]), seat(-0.06, [[-1.05, 0.46, -0.2, 0.02, 0.16], [1.05, 0.46, -0.2, 0.02, 0.16]]), seat(-0.19, [[-1.08, 0.42, -0.56, 0.085, 0.022], [1.08, 0.42, -0.56, 0.085, 0.022]]),
      // three boards of the back: headboard with a round top, footboard
      back(0.68, -0.29, [[1.1, 0.74, -0.56, 0.024, 0.32], [1.1, 0.83, -0.42, 0.024, 0.41], [1.1, 0.9, -0.16, 0.024, 0.48], [1.1, 0.9, 0.16, 0.024, 0.48], [1.1, 0.83, 0.42, 0.024, 0.41], [1.1, 0.74, 0.56, 0.024, 0.32]], [0.2, 0.3]), back(0.83, -0.315, [[-1.1, 0.5, -0.56, 0.022, 0.16], [-1.1, 0.55, 0, 0.022, 0.21], [-1.1, 0.5, 0.56, 0.022, 0.16]], [0.2, 0.3]), back(0.98, -0.34, [[1.12, 1.06, -0.58, 0.036, 0.03], [1.12, 1.24, -0.42, 0.036, 0.03], [1.12, 1.39, -0.16, 0.036, 0.03], [1.12, 1.39, 0.16, 0.036, 0.03], [1.12, 1.24, 0.42, 0.036, 0.03], [1.12, 1.06, 0.58, 0.036, 0.03]], [0.25, 0.3]),
      leg(-0.78, 0.2, -1.1, 0.58, 0.72), leg(0.78, 0.2, 1.1, 0.58, 1.18), leg(-0.78, -0.22, -1.1, -0.58, 0.72), leg(0.78, -0.22, 1.1, -0.58, 1.18), ...[-0.78, 0.78].map((x) => plank([[x, 0.42, -0.25, 0.036], [x, 1.04, -0.36, 0.03]], [[x, 0.42, -0.2, 0.02], [x, 0.44, 0.2, 0.02]], ['#6f5426'], [PAINT])),
      { n: 12, m: 16, d: [0.35, 0.5], cap: [0.3, 0.3], pb: BOXY(3.4), A: [[-0.9, 0.46, 0, 0.004, 0.1], [0.9, 0.46, 0, 0.004, 0.1]], B: [[-1.05, 0.58, 0, 0.1, 0.52], [0, 0.585, 0, 0.115, 0.54], [1.05, 0.58, 0, 0.1, 0.52]], ca: [OAK], cb: ['#fff6e8', '#f0dfe8', 'stripe'], ps: 1.6 },
      { n: 12, m: 14, d: [0.5, 0.6], cap: [0.7, 0.7], ref: 'x', pb: BOXY(3), A: [[0.7, 0.46, 0.05, 0.004], [0.7, 0.46, -0.05, 0.004]], B: [[0.8, 0.79, 0.34, 0.03, 0.16], [0.81, 0.8, 0.26, 0.085, 0.2], [0.82, 0.8, 0, 0.1, 0.21], [0.81, 0.8, -0.26, 0.085, 0.2], [0.8, 0.79, -0.34, 0.03, 0.16]], ca: [OAK], cb: ['#ffffff'] },
      quilt
    ], live: () => { w.shift.sleeper = w.sleeper; }
  }, o)); w.sleeper = 0; return w;
}

// The puddle is a window. Its edge is cut out of the ground; below it, instead of the bottom, there is another sky, and somebody lives there.
export const PUDDLE = { pts: blobPts(1.32, 0.78, 7, 0.1, 12, 70), cx: 0, cz: 0 };
export function whale(o) {
  const NAVY = '#35579c', BELLY = '#f2f5ff', L = 3.35, w = new Wonder(Object.assign({
    id: 'whale', r: 1.2, reach: 60,
    parts: [
      { id: 'body', n: 46, m: 22, level: true, cap: [1, 0.55], ca: [NAVY, BELLY, 'whale'], cb: [NAVY, BELLY, 'whale'], A: [[1.8, 0.1, 0, 0.05, 0.03], [1.45, 0.06, 0, 0.085, 0.06], [1.0, 0.02, 0, 0.2, 0.16], [0.45, 0, 0, 0.38, 0.34], [-0.15, 0, 0, 0.5, 0.5], [-0.7, 0, 0, 0.53, 0.55], [-1.15, 0, 0, 0.45, 0.48], [-1.45, 0.02, 0, 0.27, 0.32]],
        live: (q, u, k, t, s) => { if (s.d === undefined) { s.d = 0; s.scale = 1; } const back = q.x + 1.45, d = s.d - back * s.scale, y = q.y, wig = Math.sin(t * 1.7 - back * 1.25) * 0.165 * Math.pow(Math.max(0, back) / 3, 1.4); if (s.path) s.path(d, q); else { q.x = -d; q.y = q.z = 0; } const f = s.scale * (s.pinch ? s.pinch(q) : 1); q.r *= f; q.q *= f; q.y += (y + wig) * s.scale; } },
      ...[-1, 1].map((s) => ({ n: 10, m: 10, ref: 'x', on: ['body', 0.66, 0.66, 0], line: s > 0 ? undefined : false, B: [[0.1, -0.18, s * 0.4, 0.07, 0.17], [-0.1, -0.34, s * 0.66, 0.045, 0.17], [-0.36, -0.5, s * 0.9, 0.03, 0.12], [-0.56, -0.58, s * 1.02, 0.012, 0.03]], ca: [NAVY], cb: [NAVY], live: (q, u, k, t) => { q.y += Math.sin(t * 1.7 - 1 - u) * 0.16 * u; } })),
      ...[-1, 1].map((s) => ({ n: 9, m: 10, ref: 'x', on: ['body', 0.02, 0.02, 0], B: [[0.1, 0, s * 0.02, 0.03, 0.09], [-0.1, 0.02, s * 0.24, 0.032, 0.17], [-0.34, 0.05, s * 0.5, 0.022, 0.13], [-0.52, 0.06, s * 0.66, 0.008, 0.02]], ca: [NAVY], cb: [NAVY], live: (q, u, k, t) => { q.y += Math.sin(t * 1.7 - 4.3 - u * 0.8) * 0.12 * u; } })),
      { n: 6, m: 8, on: ['body', 0.33, 0.33, 0.9], line: false, B: [[0.14, 0, 0, 0.03, 0.02], [-0.02, 0.1, 0, 0.05, 0.02], [-0.14, 0.13, 0, 0.01, 0.01]], ca: [NAVY], cb: [NAVY] }
    ].map((p) => Object.assign({ B: p.A, A: p.A || p.B }, p)),
    eyes: [1, -1].map((s) => ({ part: 'body', u: 0.845, a: s > 0 ? 0.475 : 0.025, out: 0.95, r: 0.075, lid: '#4467ad' }))
  }, o)), S = w.shift; w.set(1); w.L = L; for (const e of w.eyes) e.want = 1; return w;
}

// The heap of leaves under the tree is a fox: every leaf finds its place on him and lies down as fur.
const LEAF = (() => { const g = new BufferGeometry(), S = [[0, 0], [0.22, 0.3], [0.5, 0.36], [0.78, 0.22], [1, 0]], p = [], q = (k, s) => p.push(S[k][0], s ? 0.07 * Math.sin(k) + 0.05 : 0.09 * Math.sin(k * 0.8), s * S[k][1]); for (let k = 0; k < 4; k++) for (const s of [1, -1]) { const t = s > 0 ? [[k, 0], [k, s], [k + 1, s]] : [[k, 0], [k + 1, s], [k, s]], u = s > 0 ? [[k, 0], [k + 1, s], [k + 1, 0]] : [[k, 0], [k + 1, 0], [k + 1, s]]; for (const [a, b] of [...t, ...u]) q(a, b); } g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.userData.keep = true; return g; })();
export function fox(o) {
  const FUR = '#e87a2c', PALE = '#fff3e0', DARK = '#5a2c1c', r = rng(41), N = Math.round(460 * (o.tier ? Math.max(0.6, o.tier.leaves) : 1)), HEAP = ['#b8481e', '#e0702a', '#f3a23a', '#ffd066', '#c95a24'], Q = [];
  const cheek = (u, a) => u > 0.9 || (u > 0.76 && Math.abs(a - 0.5) > 0.29), w = new Wonder(Object.assign({
    id: 'fox', r: 0.95, mid: V(-0.05, 0.42, 0.2), shot: { at: [0, 0.55, 0.1], w: 3.0, h: 1.7 }, front: 0.95, reach: 2, pen: 0.014,
    parts: [
      { id: 'body', n: 50, m: 16, d: [0, 0.3], cap: [0.8, 0.8], ref: 'y', ca: ['#a8502a'], cb: [(u, a) => (u > 0.965 ? '#3a2024' : cheek(u, a) ? PALE : FUR)], A: [[0.3, 0.05, 0, 0.02], [0.2, 0.05, 0, 0.03], [0, 0.05, 0, 0.03], [-0.1, 0.05, 0, 0.03], [-0.2, 0.05, 0, 0.03], [-0.2, 0.05, 0, 0.03], [-0.1, 0.05, 0, 0.02], [0, 0.05, 0, 0.01], [0, 0.05, 0, 0.01]],
        B: [[0.5, 0.2, 0.16, 0.15], [0.46, 0.33, -0.08, 0.27], [0.08, 0.38, -0.2, 0.34], [-0.34, 0.36, -0.12, 0.28], [-0.6, 0.33, 0.12, 0.19], [-0.56, 0.38, 0.4, 0.215, 0.2], [-0.36, 0.36, 0.58, 0.18, 0.165], [-0.14, 0.31, 0.68, 0.085, 0.08], [0.03, 0.29, 0.73, 0.045]],
        more: { up: [[0.5, 0.2, 0.16, 0.15], [0.46, 0.33, -0.08, 0.27], [0.08, 0.38, -0.2, 0.34], [-0.32, 0.46, -0.08, 0.28], [-0.5, 0.74, 0.08, 0.17], [-0.56, 0.98, 0.24, 0.215, 0.2], [-0.66, 0.98, 0.46, 0.18, 0.165], [-0.76, 0.92, 0.66, 0.085, 0.08], [-0.82, 0.9, 0.8, 0.045]] },
        live: (q, u, k, t) => { if (u < 0.6) { const b = 1 + 0.035 * k * Math.sin(t * 1.4) * Math.sin(Math.PI * clamp01(u / 0.6)); q.r *= b; q.q *= b; } } },
      { id: 'tail', n: 26, m: 14, d: [0.1, 0.35], cap: [0.4, 0.5], ref: 'y', ca: ['#a8502a'], cb: [(u) => (u > 0.74 ? PALE : FUR)], A: [[0.3, 0.05, 0, 0.02], [0.2, 0.04, 0.2, 0.02], [0, 0.04, 0.3, 0.02], [-0.2, 0.04, 0.2, 0.02]], B: [[0.52, 0.16, 0.1, 0.07], [0.72, 0.14, 0.36, 0.12], [0.5, 0.15, 0.7, 0.165], [0.06, 0.14, 0.86, 0.17], [-0.32, 0.12, 0.86, 0.12], [-0.58, 0.1, 0.78, 0.02]], live: (q, u, k, t, s) => { const h = (s.mix.up || 0) * k * u * u; q.y += h * 0.1 * (1 + Math.sin(t * 2.6)); q.x += h * 0.12 * Math.sin(t * 2.6); } },
      ...[-1, 1].map((s) => ({ n: 7, m: 9, ref: 'x', d: [0.45, 0.5], on: ['body', 0.625, 0.625, 0], cap: [0, 0.3], A: [[0, 0.05, 0, 0.002], [0, 0.05, 0, 0.002]], B: [[0, s * 0.11, 0.13, 0.05, 0.095], [-0.03, s * 0.15, 0.26, 0.03, 0.075], [-0.05, s * 0.18, 0.42, 0.008, 0.012]], ca: ['#a8502a'], cb: [(u) => (u > 0.55 ? DARK : FUR)], live: (q, u, k, t) => { q.x += 0.03 * u * k * smooth(clamp01(Math.sin(t * 0.9 + s) * 4 - 3)) * Math.sin(t * 30); } }))
    ],
    eyes: [1, -1].map((s) => ({ part: 'body', u: 0.735, a: 0.5 + s * 0.135, out: 0.94, r: 0.046, lid: '#ff9a4c' })),
    live: (dt, t) => { const S = w.shift; S.mix.up = w.up; w.leaves(t); }
  }, o));
  // the leaves: {pa, qa: in the heap; part, u, a: on the fox; s: size}
  for (let i = 0; i < N; i++) {
    const loose = i > N * 0.9, a = r() * TAU, e = Math.sqrt(r()), R = loose ? 0.9 + r() * 0.6 : 0.86 * e, h = loose ? 0.02 : 0.62 * Math.pow(Math.cos(e * 1.45), 0.8) + 0.02, tail = r() < 0.32;
    Q.push({ pa: V(Math.cos(a) * R, h * (0.9 + r() * 0.15), 0.16 + Math.sin(a) * R * 0.82), qa: new Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.cos(a) * e * (loose ? 0.1 : 0.9) + (r() - 0.5) * 0.7, 0.85, Math.sin(a) * e * (loose ? 0.1 : 0.9) + (r() - 0.5) * 0.7).normalize()).multiply(new Quaternion().setFromAxisAngle(V(0, 1, 0), r() * TAU)), part: loose ? null : w.shift.parts[tail ? 1 : 0], u: tail ? 0.06 + r() * 0.66 : 0.02 + 0.56 * r(), a: 0.5 + (r() - 0.5) * 0.86, s: loose ? 0.17 + r() * 0.08 : 0.13 + r() * 0.07, d: r() * 0.4, c: new Color(HEAP[Math.floor(r() * HEAP.length)]) });
  }
  const I = new InstancedMesh(LEAF, paper({ side: DoubleSide, grain: 0.4, wrap: 0.45, thin: 0.4, rim: 0.3 }), N), M = new Matrix4(), P = V(), P2 = V(), q2 = new Quaternion(), S3 = V(), flip = new Quaternion().setFromAxisAngle(V(0, 1, 0), 0), lay = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(0, 0.94, 0.34), V(0, -0.34, 0.94), V(1, 0, 0))), fur = new Color(FUR), c = new Color(); I.castShadow = I.receiveShadow = true; I.boundingSphere = new Sphere(V(0, 0.5, 0), 2.4); w.group.add(I); w.pile = I;
  w.leaves = (t) => {
    if (w.k === 0 && w._leafK === 0) return; w._leafK = w.k; const S = w.shift;
    for (let i = 0; i < N; i++) { const L = Q[i], k = L.part ? ease.inOutCubic(clamp01((w.k - 0.1 - L.d) / 0.5)) : 0; P.copy(L.pa); q2.copy(L.qa); let s = L.s; if (k > 0) { S.at(L.part, L.u, L.a, 1.0, P2, flip); flip.multiply(lay); P.lerp(P2, k); q2.slerp(flip, k); const f = Math.sin(Math.PI * k); P.y += f * (0.5 + L.d * 1.3); P.x += f * Math.sin(i * 2.4 + k * 5) * 0.5; P.z += f * Math.cos(i * 2.4 + k * 5) * 0.4; s *= lerp(1, 0.92, k); } M.compose(P, q2, S3.set(s, s, s)); I.setMatrixAt(i, M); I.setColorAt(i, c.copy(L.c).lerp(fur, k * 0.45)); }
    I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true;
  };
  w._leafK = -1; w.up = 0; w.leaves(0); return w;
}

// a way through points, measured by its length: track(d, o) → where one is after d
export function track(pts) {
  const c = new CatmullRomCurve3(pts.map((p) => V(...p))), n = pts.length * 14, P = c.getPoints(n), D = [0]; for (let i = 1; i <= n; i++) D.push(D[i - 1] + P[i].distanceTo(P[i - 1])); const L = D[n];
  const f = (d, o) => { if (d <= 0 || d > L) { const a = d <= 0 ? P[0] : P[n], b = d <= 0 ? P[1] : P[n - 1], e = (d <= 0 ? -d : d - L) / (a.distanceTo(b) || 1); o.x = a.x + (a.x - b.x) * e; o.y = a.y + (a.y - b.y) * e; o.z = a.z + (a.z - b.z) * e; return o; } let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] <= d) lo = m; else hi = m; } const t = (d - D[lo]) / (D[hi] - D[lo] || 1), a = P[lo], b = P[hi]; o.x = lerp(a.x, b.x, t); o.y = lerp(a.y, b.y, t); o.z = lerp(a.z, b.z, t); return o; };
  f.len = L; return f;
}

const PREMUL = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
class Puddle {
  constructor(o) {
    this.id = 'whale'; const g = this.group = new Group(); g.position.set(o.x, 0, o.z); this.see = 0; this.k = 0; this.t = 0; this.r = 1.15; this.mid = V(0, 0, 0); this.shotBox = { at: [0, 0.1, 0], w: 4.2, h: 2.5, pitch: 0.78 }; this.eyes = [];
    const shape = outline(PUDDLE.pts), rim = new Mesh(new TubeGeometry(new CatmullRomCurve3(PUDDLE.pts.map((p) => V(p[0], 0, -p[1])), true), 90, 0.028, 6, true), paper({ color: '#fdf8ee', grain: 0.5 })); rim.receiveShadow = true; g.add(rim);
    this.deep = { value: 0 }; this.drop = { value: new Vector4(0, 0, 9, 0) }; const wg = new ShapeGeometry(shape, 4); wg.rotateX(-Math.PI / 2);
    this.water = new Mesh(wg, new ShaderMaterial(Object.assign({ uniforms: Object.assign({ uGrain: U.uGrain, uTime: U.uTime, uDeep: this.deep, uDrop: this.drop }, airUniforms()), vertexShader: 'varying vec3 vW; varying vec2 vP; void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW; varying vec2 vP; uniform sampler2D uGrain; uniform float uTime, uDeep; uniform vec4 uDrop; ${SKY_GLSL}
        void main() { vec3 v = normalize(vW - cameraPosition); vec2 d = vP - uDrop.xy; float r = length(d), ring = sin(r * 21.0 - uDrop.z * 9.0) * exp(-abs(r - uDrop.z * 0.43) * 5.0) * uDrop.w;
          vec2 n = (vec2(texture2D(uGrain, vP * 0.23 + uTime * 0.008).g, texture2D(uGrain, vP * 0.23 + 0.4 - uTime * 0.007).g) - 0.5) * 0.35 + d / max(r, 0.05) * ring * 0.55;
          vec3 q = reflect(v, normalize(vec3(n.x, 1.0, n.y))); vec3 c = mcSky(normalize(vec3(q.x, abs(q.y) + 0.08, q.z))) * 0.95; float e = texture2D(uGrain, vP * vec2(0.6, 1.4)).r; c += (smoothstep(0.62, 0.8, e) * 0.12 + max(ring, 0.0) * 0.5) * vec3(0.9, 0.95, 1.0);
          float a = mix(0.95, 0.12 + max(ring, 0.0) * 0.4, uDeep); gl_FragColor = vec4(c * a, a); }` }, PREMUL))); this.water.position.y = -0.03; this.water.renderOrder = 3; g.add(this.water);
    // the other sky: a bowl under the ground, seen only through the hole
    const bg = new SphereGeometry(1, 30, 14, 0, TAU, Math.PI / 2, Math.PI / 2); this.bowl = new Mesh(bg, new ShaderMaterial({ side: DoubleSide, uniforms: { uGrain: U.uGrain, uTime: U.uTime, uDeep: this.deep }, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP; uniform sampler2D uGrain; uniform float uTime, uDeep; float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float st(vec3 d, float n, float t) { vec3 c = floor(d * n); float r = h3(c); if (r < t) return 0.0; vec3 s = (c + 0.5 + (vec3(h3(c + 1.7), h3(c + 5.1), h3(c + 9.4)) - 0.5) * 0.5) / n; return smoothstep(0.24, 0.0, distance(d, s) * n) * (0.4 + 0.6 * sin(uTime * (0.8 + r * 2.0) + r * 60.0) * 0.5 + 0.3); }
        void main() { vec3 d = normalize(vP); float n = texture2D(uGrain, d.xz * 0.5 + 0.1).g * 0.6 + texture2D(uGrain, d.xz * 1.3).g * 0.4; vec3 c = mix(vec3(0.012, 0.03, 0.14), vec3(0.05, 0.13, 0.42), smoothstep(0.3, 0.75, n)); c += vec3(0.10, 0.05, 0.22) * smoothstep(0.52, 0.8, texture2D(uGrain, d.xz * 0.36 + 0.5).g); c += (st(d, 9.0, 0.72) * 1.6 + st(d.zxy, 17.0, 0.78)) * mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.85, 0.5), step(0.8, h3(floor(d * 9.0)))); gl_FragColor = vec4(c * (0.35 + 1.0 * uDeep), 1.0); }` })); this.bowl.scale.set(6.5, 5.4, 4.6); this.bowl.position.y = -0.06; g.add(this.bowl);
    this.chalk = new Chalk(taleById('whale').art, { size: 0.86, width: 0.024, glow: 1.2, color: '#e4f0ff', drift: 0.02 }); this.chalk.group.rotation.x = -Math.PI / 2; this.chalk.group.position.set(-0.03, 0.012, 0.05); this.chalk.set(0); g.add(this.chalk.group);
    this.lamp = o.sky.lamp({ color: '#a9d4ff', power: 5, reach: 4.6, want: 0, pos: V(o.x, 0.15, o.z + 0.2) }); this.roll = 0; this.whale = whale({}); g.add(this.whale.group); this.whale.group.visible = false; const S = this.whale.shift; const up = track([[5.5, -2.4, -2.2], [3.4, -1.5, -1.5], [1.4, -1.0, -1.05], [-0.6, -0.95, -1.0], [-2.4, -1.6, -1.2], [-3.2, -2.8, -1.0], [-2.0, -4.0, -0.7], [-0.6, -3.4, -0.35], [0.12, -2.0, -0.1], [0.22, -0.6, 0], [0.18, 0.8, 0], [-0.1, 2.3, -0.4], [-0.8, 4.0, -1.8], [-1.8, 5.5, -4.6], [-3.2, 6.6, -8.2], [-5.2, 7.1, -10.6]]), sky = track(Array.from({ length: 17 }, (_, i) => { const f = -1.02 - i / 16 * TAU; return [-0.4 + Math.sin(f) * 10.5, 7.0 + 0.5 * Math.sin(f * 2), -13.2 + Math.cos(f) * 3.6]; })); this.way = (d, q) => (d < up.len ? up(d, q) : sky((d - up.len) % sky.len, q)); this.way.out = up.len; { const o = V(); let d = 9; while (d < 22 && up(d, o).y < 0.1) d += 0.1; this.way.surf = d; } S.path = this.way; S.d = 0; S.scale = 0.62; S.pinch = this.pinch = (q) => 1 - 0.16 * Math.exp(-Math.pow(q.y / 0.35, 2)) * (Math.abs(q.x) < 1.4 ? 1 : 0);
  }
  get found() { return this.k >= 1; } look(out) { return this.group.localToWorld((out || V()).copy(this.mid)); } world(p, out) { return this.group.localToWorld((out || V()).copy(p)); }
  set(k) { this.k = k; this.see = k > 0 ? 1 : 0; return this; }
  show(on) { this.group.visible = on; if (!on) this.lamp.want = 0; }
  splash(x, z) { this.drop.value.set(x || 0, z || 0, 0, 1); }
  update(dt, t, wind) {
    this.t += dt; const D = this.drop.value; D.z += dt; D.w = Math.max(0, D.w - dt * 0.55); if (this.k < 1 && D.w <= 0 && Math.random() < dt * 0.4) this.splash((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.8);
    this.deep.value = smooth(clamp01(this.see * 0.35 + this.k * 1.3)); if (this.chalk.k !== this.see) this.chalk.set(this.see); this.chalk.u.uA.value = clamp01(this.see * 6) * (1 - smooth(clamp01(this.k * 2.4))); this.chalk.mesh.visible = this.chalk.u.uA.value > 0.01; this.chalk.update(dt);
    this.lamp.want = this.group.visible && !this.out ? this.deep.value * 0.9 : 0; this.whale.shift.parts[0].ref = [0, Math.sin(this.roll), Math.cos(this.roll)]; this.whale.group.visible = this.k > 0.02; if (this.whale.group.visible) this.whale.update(dt, t, wind); this.bowl.visible = this.see > 0.01 || this.k > 0;
  }
}

// everything that never moves, in one mesh (the colours of the card and of its cut edges go into the vertices)
function bake(list) {
  const out = []; for (const o of list) { o.updateMatrixWorld(true); o.traverse((m) => { if (!m.isMesh) return; const M = Array.isArray(m.material) ? m.material : [m.material], g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, c = g.attributes.color, n = g.attributes.position.count, a = new Float32Array(n * 3); const gs = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]; for (const q of gs) { const k = M[q.materialIndex].color; for (let i = q.start; i < q.start + q.count; i++) { a[i * 3] = k.r * (c ? c.getX(i) : 1); a[i * 3 + 1] = k.g * (c ? c.getY(i) : 1); a[i * 3 + 2] = k.b * (c ? c.getZ(i) : 1); } } const q = new BufferGeometry(); q.setAttribute('position', g.attributes.position.clone()); q.setAttribute('normal', g.attributes.normal.clone()); q.setAttribute('color', new Float32BufferAttribute(a, 3)); q.applyMatrix4(m.matrixWorld); out.push(q); }); if (o.parent) o.parent.remove(o); }
  const m = new Mesh(mergeGeometries(out, false), paper({ vertexColors: true, grain: 0.75, crayon: 0.25, wrap: 0.34 })); m.castShadow = m.receiveShadow = true; return m;
}

// ── the square ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// World coordinates: the path runs along the front, the lamp and the bench stand behind it, the slide to the right on its sand.
export const PLACE = { fox: [-6.7, 0.75], giraffe: [-3.9, -0.55], bed: [-1.35, -0.75], snail: [0.66, -0.24], whale: [1.9, 1.75], dragon: [5.3, -0.95], ship: [9.4, -2.3] };
const onPath = (x, z) => { const m = 0.35 * noise1(x * 0.35, 4) + 0.12 * noise1(x * 1.3, 9); return z > 0.12 + m && z < 3.5 + 0.4 * noise1(x * 0.3 + 40, 4); }, onSand = (x, z) => Math.pow((x - 5.1) / 4.1, 2) + Math.pow((z + 1.05) / 1.5, 2) < 1 + 0.12 * noise1(Math.atan2(z + 1, x - 5) * 3, 6);
function groundPicture() {
  const u = 64, p = new Pen(32, 16, u, 9), r = rng(23), X = (x) => x + 16, Y = (z) => 8 - z, GR = ['#7fb648', '#5f9f3c', '#93c455', '#a9d064', '#6aa845']; p.fill([[0, 0], [32, 0], [32, 16], [0, 16]], '#7bb246');
  for (let i = 0; i < 150; i++) p.spray(r() * 32, r() * 16, 0.5 + r() * 1.5, GR[Math.floor(r() * 5)], 0.34); for (let i = 0; i < 1100; i++) { const x = r() * 32, y = r() * 16; p.ink([[x, y], [x + (r() - 0.5) * 0.12, y + 0.12 + r() * 0.22]], 0.026 + r() * 0.03, hex(GR[Math.floor(r() * 5)], 0.75), { close: false }); }
  // sand under the slide
  const sand = []; for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, k = Math.sqrt(1 + 0.12 * noise1(Math.atan2(Math.sin(a) * 1.5, Math.cos(a) * 4.1) * 3, 6)); sand.push([X(5.1 + Math.cos(a) * 4.1 * k), Y(-1.05 + Math.sin(a) * 1.5 * k)]); } p.fill(sand, '#efd9a2'); p.x.save(); p.path(sand); p.x.clip(); for (let i = 0; i < 60; i++) p.spray(X(1 + r() * 8.4), Y(-2.7 + r() * 3.4), 0.3 + r() * 0.8, r() < 0.5 ? '#dcb878' : '#fbecc6', 0.4); for (let i = 0; i < 500; i++) { p.x.fillStyle = r() < 0.5 ? 'rgba(170,120,60,.5)' : 'rgba(255,250,230,.8)'; p.x.fillRect(p.X(X(1 + r() * 8.4)), p.Y(Y(-2.7 + r() * 3.4)), 2, 2); } p.x.restore(); p.ink(sand, 0.07, '#a98a4e');
  // the path: paving stones laid by hand
  const top = [], bot = []; for (let x = -16; x <= 16; x += 0.25) { top.push([X(x), Y(0.12 + 0.35 * noise1(x * 0.35, 4) + 0.12 * noise1(x * 1.3, 9))]); bot.push([X(x), Y(3.5 + 0.4 * noise1(x * 0.3 + 40, 4))]); } const path = top.concat(bot.slice().reverse()); p.fill(path, '#a89bb8'); p.x.save(); p.path(path); p.x.clip(); const ST = ['#d9cbe0', '#cdbfd8', '#e6d8de', '#c3b7d3', '#dfd0c8'];
  for (let j = 0; j < 7; j++) { let x = -16.6 - r() * 0.6; const z0 = -0.35 + j * 0.62; while (x < 16.4) { const w = 0.62 + r() * 0.62, h = 0.54, c = [[x, z0], [x + w - 0.07, z0], [x + w - 0.07, z0 + h], [x, z0 + h]].map((q) => [X(q[0]) + (r() - 0.5) * 0.09, Y(q[1]) + (r() - 0.5) * 0.09]); p.fill(c, ST[Math.floor(r() * 5)]); p.x.save(); p.path(c); p.x.clip(); p.spray(X(x + w * r()), Y(z0 + h * r()), 0.4, r() < 0.5 ? '#f3e8ec' : '#a898c0', 0.5); p.x.restore(); p.ink(c, 0.022, 'rgba(70,52,92,.75)', { wobble: 0.02 }); x += w; } } p.x.restore(); p.ink(path, 0.05, '#6c5a7e');
  // somebody has drawn on it with chalk: hopscotch, a sun, a flower
  const ch = (pts, c, w) => p.ink(pts.map((q) => [X(q[0]), Y(q[1])]), w || 0.05, c, { close: false, wobble: 0.03 }), box = (x, z, w, h, c) => ch([[x, z], [x + w, z], [x + w, z + h], [x, z + h], [x, z]], c); [[-10.6, 0], [-9.95, 1], [-9.95, -1], [-9.3, 0], [-8.65, 1], [-8.65, -1], [-8.0, 0]].forEach((q, i) => box(q[0], 1.62 + q[1] * 0.32, 0.62, 0.6, ['#ffffff', '#ffe27a', '#9fd6ff', '#ffb0c8'][i % 4])); { const s = [-2.9, 1.7]; ch(Array.from({ length: 19 }, (_, i) => [s[0] + Math.cos(i / 18 * TAU) * 0.26, s[1] + Math.sin(i / 18 * TAU) * 0.26]), '#ffe27a', 0.06); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ch([[s[0] + Math.cos(a) * 0.36, s[1] + Math.sin(a) * 0.36], [s[0] + Math.cos(a) * 0.52, s[1] + Math.sin(a) * 0.52]], '#ffe27a', 0.05); } const f = [-1.55, 1.9]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ch(Array.from({ length: 11 }, (_, k) => [f[0] + Math.cos(a) * 0.2 + Math.cos(k / 10 * TAU) * 0.11, f[1] + Math.sin(a) * 0.17 + Math.sin(k / 10 * TAU) * 0.1]), '#ffb0c8', 0.045); } ch([[f[0], f[1] + 0.2], [f[0] + 0.06, f[1] + 0.5], [f[0], f[1] + 0.85]], '#a8f0b0', 0.05); }
  // wet stones round the puddle, leaves under the tree
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; p.spray(X(PLACE.whale[0] + Math.cos(a) * 1.35), Y(PLACE.whale[1] + Math.sin(a) * 0.84), 0.34, '#5a4c78', 0.3); } for (let i = 0; i < 90; i++) { const a = r() * TAU, e = Math.sqrt(r()) * 3.2, x = X(-7.4 + Math.cos(a) * e), y = Y(-0.6 + Math.sin(a) * e * 0.6); p.x.save(); p.x.translate(p.X(x), p.Y(y)); p.x.rotate(r() * 6); p.x.fillStyle = ['#d8622a', '#f0a03a', '#ffcf62', '#b9481f'][Math.floor(r() * 4)]; p.x.beginPath(); p.x.ellipse(0, 0, 8, 4.4, 0, 0, TAU); p.x.fill(); p.x.restore(); }
  p.speckle(0.16, '#ffffff'); p.speckle(0.12, '#4a3a5e'); return p.texture();
}

export class Square {
  constructor(o) {
    const sh = this.show = o.show, tier = sh.tier, sky = sh.sky, G = this.group = new Group(); this.things = []; const add = (x) => { G.add(x.isObject3D ? x : x.group); if (x.update && !x.isObject3D) this.things.push(x); return x; };
    // the ground, with the puddle cut out of it (beyond its picture it goes on as its own mirror image)
    const W = 32, D = 16, rect2 = (x0, z0, x1, z1) => [[x0, -z0], [x1, -z0], [x1, -z1], [x0, -z1]], inner = outline(rect2(-48, 8, 48, -8)); inner.holes.push(hole(PUDDLE.pts.map((p) => [p[0] + PLACE.whale[0], p[1] - PLACE.whale[1]]))); const ig = new ShapeGeometry(inner, 4); { const q = ig.attributes.position, uv = ig.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, (q.getX(i) + 16) / W, (q.getY(i) + 8) / D); } ig.rotateX(-Math.PI / 2); const gp = groundPicture(); gp.wrapS = MirroredRepeatWrapping; this.floor = new Mesh(ig, paper({ map: gp, grain: 0.8, wrap: 0.4, rim: 0 })); this.floor.receiveShadow = true; G.add(this.floor);
    this.lawn = add(new Lawn({ x0: -26, x1: 26, z0: -7.5, z1: 13, n: 9000, tier, look: MEADOWS.day, h: 0.3, w: 0.05, tuft: 6, flowers: 170, seed: 4, bare: (x, z) => (onPath(x, z) || onSand(x, z) ? 1 : z > 7 ? 0.5 : 0) })); { const F = this.lawn.flowers, M = new Matrix4(), p = V(); for (let i = 0; i < F.count; i++) { F.getMatrixAt(i, M); p.setFromMatrixPosition(M); if (onPath(p.x, p.z) || onSand(p.x, p.z)) F.setMatrixAt(i, M.makeScale(0, 0, 0)); } } const soil = this.lawn.soil, og = outline(rect2(-90, 40, 90, -60)); og.holes.push(hole(rect2(-47.98, 7.98, 47.98, -7.98))); const oq = new ShapeGeometry(og, 1); { const q = oq.attributes.position, uv = oq.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, q.getX(i) / 16, q.getY(i) / 8); } oq.rotateX(-Math.PI / 2); soil.geometry.dispose(); soil.geometry = oq; soil.material.map.repeat.set(1, 1); soil.position.y = -0.004;
    // houses round the square, and the town behind them
    this.far = horizon({ seed: 12, w: 170, layers: [{ z: -20, h: 3.4, c: '#8f7fc0' }, { z: -30, h: 5.6, c: '#a08bca' }, { z: -44, h: 9, c: '#b39ad4', hills: true }] }); add(this.far); const H = (q) => { const h = new House(Object.assign({ px: 56, d: 2.6 }, q)); add(h); if (h.chimney) add(new Smoke({ at: h.group.localToWorld(h.chimney.clone()), h: 2.8, seed: q.seed, color: '#e9d8ee' })); return h; };
    this.houses = [H({ x: -11.6, z: -7.0, w: 5, h: 5.6, wall: '#efc27a', roof: { kind: 'side', h: 1.9, color: '#b4503f' }, rows: [{ y: 0.95, n: 2, w: 1.0, h: 1.25 }, { y: 3.2, n: 2, w: 1.05, h: 1.35 }], lit: [1, 0, 0, 1], chimney: 1.3, seed: 71 }), H({ x: -5.9, z: -7.5, w: 5.2, h: 6.6, wall: '#f3a7bd', roof: { kind: 'front', h: 2.3, color: '#7f5f9e' }, rows: [{ y: 1.0, n: 2, w: 1.05, h: 1.35 }, { y: 3.9, n: 2, w: 1.15, h: 1.5 }], lit: [0, 1, 0, 1], chimney: -1.3, seed: 73, door: { x: 0, color: '#4a7f8e' } }), H({ x: 8.3, z: -7.6, w: 5.2, h: 6.4, wall: '#b7a5e2', roof: { kind: 'mansard', h: 1.6, color: '#54689f' }, rows: [{ y: 1.0, n: 2, w: 1.1, h: 1.35 }, { y: 3.8, n: 2, w: 1.15, h: 1.5 }], lit: [0, 1, 1, 0], seed: 77, chimney: 1.4 }), H({ x: 14.2, z: -7.0, w: 5, h: 5.4, wall: '#f2dfae', roof: { kind: 'front', h: 2.6, color: '#a5483d' }, rows: [{ y: 1.0, n: 2, w: 1.05, h: 1.3, box: true }, { y: 3.2, n: 2, w: 1.05, h: 1.3 }], lit: [0, 1, 1, 0], seed: 79, door: { x: 0, color: '#c9473c' } })];
    for (const i of [0, 3]) { let n = 0; this.houses[i].group.traverse((m) => { if (m.isMesh && m.castShadow && n++) m.castShadow = false; }); }      // (of the outermost houses only the walls throw a shadow)
    this.tree = add(new Tree({ x: -8.0, z: -1.5, h: 4.3, r: 1.95, colors: 'autumn', seed: 31, tier, trunk: '#7a5236', tw: 0.36 })); this.tree2 = add(new Tree({ x: 13.2, z: -2.6, h: 4.0, r: 1.8, colors: 'olive', seed: 33, tier })); this.trees = [this.tree, this.tree2];
    const still = [], keep = (o) => { G.add(o); still.push(o); }; for (const [x, z, k, w] of [[-14.2, -3.4, 5, 1.7], [-2.9, -5.2, 7, 1.7], [0.2, -5.6, 9, 2.2], [3.2, -5.2, 8, 1.8], [5.0, -5.4, 11, 1.5], [12.4, -4.6, 6, 1.6]]) keep(bush({ x, z, seed: k, w, h: 0.85, colors: ['#3f8f3a', '#58ab45', '#79c552'] })); for (const [x, z, w, h, c] of [[-2.2, -13, 3.4, 3.3, '#5f9f58'], [1.0, -15.5, 4.2, 4.2, '#6fae62'], [4.6, -13.5, 3.6, 3.5, '#58975a'], [7.4, -16, 4.4, 4.6, '#79b56a'], [-5.2, -16, 4.0, 4.4, '#77b26a'], [11.6, -14, 3.4, 4.0, '#62a25c']]) { const m = sheet(outline(blobPts(w / 2, h * 0.36, 9, 0.16, Math.round(x * 7) + 60).map((p) => [p[0], p[1] + h * 0.7])), 0.12, paper({ color: c })), t = solid([[new CylinderGeometry(0.13, 0.2, h * 0.5, 7), '#7a5a44', at(0, h * 0.24, -0.05)]]); m.position.set(x, 0, z); t.position.set(x, 0, z); keep(m); keep(t); } keep(fence(-15, -9.4, -4.6)); keep(fence(-3.0, 5.6, -5.9));
    // everything that is something else
    const P = PLACE, at2 = (k, more) => Object.assign({ x: P[k][0], z: P[k][1], sky, tier }, more || {}); this.w = { fox: fox(at2('fox')), giraffe: giraffe(at2('giraffe', { rot: Math.PI })), bed: bed(at2('bed')), snail: snail(at2('snail')), whale: new Puddle(at2('whale')), dragon: dragon(at2('dragon')), ship: ship(at2('ship')) }; for (const k in this.w) add(this.w[k]); this.group.updateMatrixWorld(true);
    this.swing = add(swing({ x: -12.2, y: 2.3, z: -1.6, len: 1.75 })); keep(solid([[new CylinderGeometry(0.05, 0.05, 2.5, 7), '#5f8fc9', at(-12.75, 1.2, -1.2, 0.18)], [new CylinderGeometry(0.05, 0.05, 2.5, 7), '#5f8fc9', at(-12.75, 1.2, -2.0, -0.18)], [new CylinderGeometry(0.05, 0.05, 2.5, 7), '#5f8fc9', at(-11.65, 1.2, -1.2, 0.18)], [new CylinderGeometry(0.05, 0.05, 2.5, 7), '#5f8fc9', at(-11.65, 1.2, -2.0, -0.18)], [new CylinderGeometry(0.045, 0.045, 1.3, 7), '#e8654a', at(-12.2, 2.4, -1.6, 0, 0, Math.PI / 2)]]));
    // sand toys, a ball
    keep(solid([[new CylinderGeometry(0.17, 0.12, 0.26, 14), '#e8463c', at(2.55, 0.13, -0.35)], [new CylinderGeometry(0.15, 0.15, 0.02, 14), '#f6e3b0', at(2.55, 0.25, -0.35)], [new CylinderGeometry(0.02, 0.02, 0.36, 6), '#4a8fd0', at(3.0, 0.16, -0.1, 0.4, 0, -0.5)], [new BoxGeometry(0.12, 0.16, 0.03), '#4a8fd0', at(3.1, 0.02, -0.04, 0.4, 0, -0.5)], ...[[2.0, -0.75, 0.16], [2.34, -0.95, 0.2], [1.86, -1.05, 0.14]].map(([x, z, s]) => [new ConeGeometry(s, s * 1.5, 12), '#f1dca6', at(x, s * 0.75, z)])]));
    this.ball = new Mesh(new SphereGeometry(0.24, 24, 18), paper({ color: '#ffffff', grain: 0.4, rim: 0.6, key: 'ball', frag: { color: 'float bb = step(0.0, sin(atan(vOPos.z, vOPos.x) * 3.0)); diffuseColor.rgb *= mix(vec3(0.9, 0.1, 0.09), vec3(1.0, 0.94, 0.85), bb); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.72, 0.12), step(0.21, abs(vOPos.y)));' } })); this.ball.castShadow = this.ball.receiveShadow = true; this.ball.position.set(-2.55, 0.24, 1.1); this.ball.rotation.set(0.4, 0.3, 0.5); G.add(this.ball); this.bv = 0; this.props = bake(still); G.add(this.props); this.front = this._garden(tier); G.add(this.front); this.front.visible = false; this.pop = this.houses.map(() => 1); this.lit = 0; this.lights(0);
  }
  // tall flowers and grass in front, right at the lower edge of an upright picture
  _garden(tier) {
    const g = new Group(), r = rng(61), l = this.tall = new Lawn({ x0: -10, x1: 15, z0: 3.9, z1: 9.5, n: 3800, tier, look: MEADOWS.day, h: 0.62, w: 0.055, tuft: 7, seed: 8 }); l.soil.visible = false; g.add(l.group); const petals = (n, a, b) => outline(Array.from({ length: n * 6 }, (_, i) => { const t = i / (n * 6) * TAU, q = b * (1 - a * Math.pow(Math.abs(Math.sin(t * n / 2)), 0.7)); return [Math.cos(t) * q, Math.sin(t) * q]; })), P = [], KIND = [['#ffffff', '#ffc93a', 9, 0.5], ['#ff5a4c', '#5a2030', 4, 0.22], ['#ffd23f', '#e8862a', 8, 0.45], ['#6d8df0', '#33408f', 7, 0.5], ['#ff9ac2', '#ffe27a', 5, 0.35]];
    for (let i = 0; i < 74; i++) { const [c, d, n, a] = KIND[Math.floor(r() * 5)], x = -9.5 + r() * 24, z = 4.1 + r() * 4.8, h = 0.4 + r() * 0.6, s = 0.11 + r() * 0.08, tx = (r() - 0.5) * 0.24, M = new Matrix4().compose(V(x + tx * 0.6, h, z + 0.03), new Quaternion().setFromAxisAngle(V(1, 0, 0), -0.45 - r() * 0.4), V(1, 1, 1)), Mc = M.clone().multiply(new Matrix4().makeTranslation(0, 0, 0.025)); P.push([new CylinderGeometry(0.011, 0.015, h, 5), '#4f9a35', at(x + tx * 0.3, h / 2, z, 0, 0, -tx * 0.6 / h)], [cut(petals(n, a, s), 0.014), c, M], [new SphereGeometry(s * 0.32, 8, 6).scale(1, 1, 0.5), d, Mc]); }
    const m = solid(P); m.castShadow = false; g.add(m); return g;
  }
  // evening comes on: 0 … 1 the windows and the lantern
  lights(k) { this.lit = k; this.houses.forEach((h, j) => h.windows.forEach((q, i) => { if (q.lit) h.light(i, smooth(clamp01(k * 2.2 - ((j * 3 + i * 5) % 7) * 0.17))); })); for (const m of this.far.userData.windows || []) m.visible = k > 0.35; this.w.giraffe.lantern.on = k > 0.02 ? 0.35 + 0.65 * k : 0; }
  // the page closes: houses fold down, trees draw in, the lawn goes back into the ground (0 … 1)
  fold(k) { this.houses.forEach((h, i) => { h.pop(1 - clamp01((k - 0.1 - (i % 4) * 0.07) / 0.45)); }); for (const t of this.trees) t.grow = Math.max(0.001, 1 - clamp01((k - 0.05) / 0.5)); this.lawn.up.value = this.tall.up.value = Math.max(0.001, 1 - clamp01(k / 0.4)); this.lawn.blades.visible = this.tall.blades.visible = k < 0.4; if (this.front.children[1]) this.front.children[1].position.y = -2 * clamp01(k / 0.3); this.far.position.y = -11 * smooth(clamp01((k - 0.2) / 0.6)); const d = -6.5 * smooth(clamp01((k - 0.06) / 0.46)); this.props.position.y = this.swing.group.position.y = d; this.swing.group.position.y += 2.3; this.ball.position.y = 0.24 + d; if (this.lawn.flowers) this.lawn.flowers.visible = k < 0.2; for (const q of this.things) if (q instanceof Smoke) q.power.value = 1 - clamp01(k * 4); const c = smooth(clamp01((k - 0.08) * 2.6)); for (const m of [this.floor, this.lawn.soil, this.props]) { m.material.color.setScalar(1 - 0.92 * c); m.material.emissive.setRGB(0.2 * c, 0.07 * c, 0.29 * c); } }      // (ground, hedges and trees dissolve into the violet of the field)
  get wonders() { return Object.values(this.w); }
  update(dt, t, wind) {
    for (const q of this.things) { if (q.shift || q.whale) q.wind = wind; q.update(dt, t, wind); }
    if (Math.abs(this.bv) > 0.01) { this.bv *= Math.exp(-dt * 0.9); this.ball.position.x += this.bv * dt; this.ball.rotation.z -= this.bv * dt / 0.24; }
  }
}

// ── the lavender sea ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Inese's field: long soft strokes of chalk, blue and white over magenta, as far as one can see. It has no end: the blades stand
// in a window that goes along with whoever walks (`sea.center`), and a blade that leaves it on one side comes in on the other,
// far off in the haze. Whoever walks presses the grass apart (`sea.press`); it closes slowly behind them. Small white stars rest
// in it and rise when they are brushed. `sea.pools`: places where it is day.
const ROOTS = ['#754679', '#834f86', '#6b5790', '#8d5382', '#6461a0'], TIPS = ['#b7a0d2', '#98addf', '#d6c4e4', '#8cb0e2', '#f1e9fb', '#c4a6cf'];     // measured in her picture
const FIELD = (o) => ({
  wind: true,
  pars: `attribute vec4 aAt, aLk; attribute vec3 aRoot, aTip; varying vec3 vCol; varying vec2 vH; uniform vec4 uMid, uGrow; uniform vec4 uPool[3]; uniform vec2 uTile; uniform sampler2D tPress; uniform float uPs;`,
  begin: `
    vec2 c0 = uMid.xy + vec2(0.0, ${(-(o.back || 0)).toFixed(1)}), w0 = c0 + (fract(aAt.xy - c0 / uTile) - 0.5) * uTile, ed = abs(w0 - c0) / uTile * 2.0; float k = position.y, t0 = uTime * (1.0 - uStill), hh = aAt.z * (1.0 - smoothstep(0.8, 1.0, max(ed.x, ed.y))) * smoothstep(uGrow.z, uGrow.z - 4.0, distance(w0, uGrow.xy)) * uGrow.w;
    ${o.inner ? `hh *= smoothstep(${(o.inner * 0.72).toFixed(1)}, ${o.inner.toFixed(1)}, distance(w0, uMid.xy));` : ''}
    float day = 0.0; for (int i = 0; i < 3; i++) day = max(day, uPool[i].w * smoothstep(uPool[i].z, uPool[i].z * 0.62, distance(w0, uPool[i].xy))); hh *= mix(1.0, 0.34, day);
    float wv = sin(w0.x * 0.24 + w0.y * 0.11 - t0 * 0.62 + 0.9 * sin(w0.y * 0.23 + t0 * 0.1)), roll = smoothstep(0.1, 1.0, wv);
    vec2 bv = vec2(cos(aLk.x), sin(aLk.x)) * aLk.y + (mcWind(w0) * 0.75 + vec2(0.35 * roll, 0.0)) * mix(1.0, 0.5, day); float fl = 0.0;
    ${o.inner ? '' : 'vec4 pr = texture2D(tPress, w0 / uPs); float on = step(distance(w0, uMid.xy), uPs * 0.47); bv += (pr.xy * 2.0 - 1.0) * 1.7 * on; fl = pr.z * on;'}
    float be = clamp(length(bv), 0.02, 2.1), an = be * k, rr = hh / be; vec2 bd = normalize(bv + vec2(1e-4)); vec3 p0 = vec3(w0.x + bd.x * rr * (1.0 - cos(an)), rr * sin(an) * (1.0 - 0.45 * fl), w0.y + bd.y * rr * (1.0 - cos(an)));
    vec3 Td = vec3(bd.x * sin(an), cos(an), bd.y * sin(an)), Sd = normalize(cross(Td, normalize(cameraPosition - p0))); transformed = p0 + Sd * position.x * aLk.z * (1.0 - 0.94 * k * k) * step(0.02, hh);
    vec3 lav = mix(aRoot, aTip, k * (0.35 + 0.65 * k)) + vec3(0.13, 0.15, 0.2) * roll * k * k, sun = mix(vec3(0.2, 0.36, 0.05), mix(vec3(0.72, 0.8, 0.2), vec3(1.0, 0.86, 0.36), fract(aAt.w * 7.0)), k); vCol = mix(lav, sun, day); vH = vec2(k, roll);`,
  normal: 'objectNormal = normalize(vec3(0.0, 1.0, 0.45));'
});
const CROSS = { vertexShader: 'attribute vec4 aP; attribute vec2 aB; varying vec2 vU; varying float vA; uniform float uTime, uStill; void main() { vU = position.xy; vA = aB.x * (0.62 + 0.38 * sin(uTime * (1.0 - uStill) * (0.9 + aB.y * 1.7) + aB.y * 40.0)); vec4 m = viewMatrix * vec4(aP.xyz, 1.0); m.xy += position.xy * aP.w; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 vU; varying float vA; void main() { vec2 p = abs(vU); float r = length(vU), s = exp(-p.x * 30.0) * exp(-p.y * 4.4) + exp(-p.y * 30.0) * exp(-p.x * 4.4); vec2 d = abs(vec2(vU.x + vU.y, vU.x - vU.y)) * 0.707; s += 0.35 * (exp(-d.x * 34.0) * exp(-d.y * 10.0) + exp(-d.y * 34.0) * exp(-d.x * 10.0)); float a = clamp(s, 0.0, 1.0) * smoothstep(1.0, 0.3, r) + exp(-r * 11.0) * 0.9; gl_FragColor = vec4(vec3(1.0, 0.95, 1.0) * a * vA * 1.7, 0.0); }' };

export class Sea {
  constructor(o) {
    const sh = this.show = o.show, tier = sh.tier, q = tier.name === 'high' ? 1 : tier.name === 'mid' ? 0.55 : 0.32, G = this.group = new Group(); this.mid = new Vector4(0, 0, 0, 0); this.grow = new Vector4(0, 0, 200, 1); this.pools = [0, 1, 2].map(() => new Vector4(0, 0, 0.01, 0)); this.t = 0; this.ax = this.az = 0;
    const N = this.N = 64, S = this.S = 19; this.P = new Float32Array(N * N * 3); this.px = new Uint8Array(N * N * 4).fill(128); this.map = new DataTexture(this.px, N, N, RGBAFormat, UnsignedByteType); this.map.wrapS = this.map.wrapT = RepeatWrapping; this.map.magFilter = this.map.minFilter = LinearFilter; for (let i = 0; i < N * N; i++) { this.px[i * 4 + 2] = 0; this.px[i * 4 + 3] = 255; } this.map.needsUpdate = true;
    const U0 = { uMid: { value: this.mid }, uGrow: { value: this.grow }, uPool: { value: this.pools }, tPress: { value: this.map }, uPs: { value: S } };
    const field = (n, tile, seg, h, w, inner, seed, back) => {
      const r = rng(seed), g = new InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= seg; i++) { p.push(-0.5, i / seg, 0, 0.5, i / seg, 0); if (i < seg) { const c = i * 2; ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } } g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix);
      const A = new Float32Array(n * 4), L = new Float32Array(n * 4), R = new Float32Array(n * 3), T = new Float32Array(n * 3), c = new Color(), rt = ROOTS.map((x) => new Color(x)), tp = TIPS.map((x) => new Color(x)); let i = 0;
      while (i < n) { const cx = r(), cz = r(), a0 = 0.15 + (r() - 0.5) * 2.4, k0 = Math.floor(r() * 5), patch = 0.5 + 0.5 * noise1((cx * tile[0] + cz * tile[1] * 2) * 0.31, 7); for (let m = 0; m < 5 && i < n; m++, i++) { const hero = !inner && r() < 0.05, hh = h * (0.5 + 0.8 * Math.pow(r(), 1.4)) * (0.75 + 0.5 * patch) * (hero ? 1.7 : 1); A.set([cx + (r() - 0.5) * 0.42 / tile[0], cz + (r() - 0.5) * 0.36 / tile[1], hh, r()], i * 4); L.set([a0 + (r() - 0.5) * 1.5, (hero ? 1.1 : 0.34) + r() * 0.7, w * (hero ? 0.85 : 0.6 + r() * 0.8), r()], i * 4); c.copy(rt[(k0 + (r() < 0.3 ? 1 : 0)) % 5]).multiplyScalar(0.72 + r() * 0.36); R.set([c.r, c.g, c.b], i * 3); c.copy(hero ? tp[r() < 0.6 ? 4 : 3] : tp[Math.floor(r() * tp.length)]); if (!hero) c.lerp(rt[k0], 0.12 + r() * 0.36); T.set([c.r, c.g, c.b], i * 3); } }
      g.setAttribute('aAt', new InstancedBufferAttribute(A, 4)); g.setAttribute('aLk', new InstancedBufferAttribute(L, 4)); g.setAttribute('aRoot', new InstancedBufferAttribute(R, 3)); g.setAttribute('aTip', new InstancedBufferAttribute(T, 3)); g.instanceCount = n; g.boundingSphere = new Sphere(V(), 1e6);
      const m = new Mesh(g, paper({ side: DoubleSide, grain: 0, wrap: 0.7, rim: 0, vert: FIELD({ inner, back }), key: 'field' + (inner ? 'F' : 'N'), uniforms: Object.assign({ uTile: { value: new Vector2(tile[0], tile[1]) } }, U0), frag: { pars: 'varying vec3 vCol; varying vec2 vH;', color: 'diffuseColor.rgb = vCol * (0.86 + 0.28 * texture2D(uGrain, vec2(vH.x * 0.6 + vCol.r, vCol.g * 3.0)).r);', end: 'outgoingLight += vCol * vH.x * vH.x * (0.1 + 0.3 * vH.y);' } })); m.frustumCulled = false; m.receiveShadow = !inner; G.add(m); return m;
    };
    this.near = field(Math.round(21000 * q), [27, 20], tier.name === 'low' ? 3 : 5, 0.98, tier.name === 'low' ? 0.085 : 0.05, 0, 11, 1); this.farB = field(Math.round(20000 * Math.sqrt(q) * (q < 1 ? 0.85 : 1)), [130, 104], 2, 1.1, 0.15, 10.5, 12, 34);
    // the ground: rubbed colour in broad bands
    const pg = new PlaneGeometry(420, 300); pg.rotateX(-Math.PI / 2); this.soil = new Mesh(pg, paper({ color: '#ffffff', grain: 0, rim: 0, wrap: 0.6, key: 'seabed', uniforms: U0, vert: { pars: 'varying vec2 vG;', begin: 'vG = (modelMatrix * vec4(position, 1.0)).xz;' }, frag: { pars: 'varying vec2 vG; uniform vec4 uGrow, uMid; uniform vec4 uPool[3];', color: 'float n = texture2D(uGrain, vG * vec2(0.012, 0.03)).g * 0.6 + texture2D(uGrain, vG * vec2(0.05, 0.11)).g * 0.4, s = texture2D(uGrain, vG * vec2(0.35, 0.09)).b; vec3 c = mix(vec3(0.2, 0.075, 0.21), vec3(0.17, 0.13, 0.33), smoothstep(0.42, 0.62, n)) * (0.8 + 0.5 * s); c = mix(c, vec3(0.3, 0.17, 0.38) * (0.75 + 0.5 * n), smoothstep(8.0, 14.0, distance(vG, uMid.xy))); float day = 0.0; for (int i = 0; i < 3; i++) day = max(day, uPool[i].w * smoothstep(uPool[i].z, uPool[i].z * 0.62, distance(vG, uPool[i].xy))); c = mix(c, vec3(0.3, 0.46, 0.08) * (0.7 + 0.6 * s), day); if (distance(vG, uGrow.xy) > (uGrow.z - 1.4) * (1.0 + uGrow.z * 0.08) + (n - 0.5) * 5.0) discard; diffuseColor.rgb = c;' } })); this.soil.receiveShadow = true; this.soil.position.y = 0.012; G.add(this.soil);
    // stars that rest in the grass, and those that have gone up
    const M = 78, r = this.r = rng(5), sg = new InstancedBufferGeometry(); sg.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); this.sp = new Float32Array(M * 4); this.sb = new Float32Array(M * 2); sg.setAttribute('aP', new InstancedBufferAttribute(this.sp, 4)); sg.setAttribute('aB', new InstancedBufferAttribute(this.sb, 2)); sg.instanceCount = M; sg.boundingSphere = new Sphere(V(), 1e6);
    this.crosses = new Mesh(sg, new ShaderMaterial(Object.assign({ uniforms: { uTime: U.uTime, uStill: U.uStill } }, CROSS, PREMUL))); this.crosses.frustumCulled = false; this.crosses.renderOrder = 16; G.add(this.crosses); this.stars = Array.from({ length: M }, (_, i) => ({ i, up: i >= 34, x: 0, y: 0, z: 0, k: 0, s: 0.2, ph: r(), t: 0 })); for (const s of this.stars) { this._rest(s, true); if (s.up) { s.up = 0; s.off = true; } } this.onStar = null;
  }
  // a new star in the grass, somewhere round about (or ahead)
  _rest(s, any) { const r = this.r, a = r() * TAU, d = any ? 1.8 + r() * 10 : 9 + r() * 3; s.x = this.ax + Math.cos(a) * d * 1.25; s.z = this.az + Math.sin(a) * d * 0.8; s.y = 0.72 + r() * 0.4; s.k = 0; s.s = 0.13 + 0.17 * r() * r(); s.rise = 0; s.off = false; }
  // the dense grass is a wide strip on a wide screen and a deep one on an upright screen, which looks far down in front
  center(x, z) { const c = this.show.cam, up = c.vh > c.vw; if (up !== this.up) { this.up = up; this.near.material.userData.own.uTile.value.set(up ? 16.5 : 27, up ? 33 : 20); } this.ax = x; this.az = z; this.mid.x = x; this.mid.y = z + (up ? 7 : 0); this.soil.position.x = x; this.soil.position.z = z - 40; }
  press(x, z, r, power) {
    const N = this.N, S = this.S, c = S / N, P = this.P, R = Math.ceil(r / c), i0 = Math.floor(x / c), j0 = Math.floor(z / c), w = power === undefined ? 1 : power; for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) { const dx = (i + 0.5) * c - x, dz = (j + 0.5) * c - z, d = Math.hypot(dx, dz); if (d > r) continue; const k = smooth(1 - d / r) * w, e = (((j % N) + N) % N * N + ((i % N) + N) % N) * 3; if (k > P[e + 2]) { const l = Math.max(d, 0.12), a = clamp01((k - P[e + 2]) * 4); P[e] += (dx / l * k - P[e]) * a; P[e + 1] += (dz / l * k - P[e + 1]) * a; P[e + 2] = k; } }
  }
  // what goes up stays up: the sky fills with the stars one has woken
  _brush(s) { s.rise = 1e-4; s.x0 = s.x; s.z0 = s.z; s.y0 = s.y; const a = -Math.PI / 2 + (this.r() - 0.5) * 2.1; s.gx = Math.cos(a) * 42; s.gz = Math.sin(a) * 42; s.gy = 7 + this.r() * 17; if (this.onStar) this.onStar(s); }
  update(dt, t, wind, hero) {
    this.t += dt; const P = this.P, X = this.px, f = Math.exp(-dt / 2.6); let live = false; for (let i = 0, n = this.N * this.N; i < n; i++) { const s = P[i * 3 + 2]; if (s > 0.004) { live = true; P[i * 3] *= f; P[i * 3 + 1] *= f; P[i * 3 + 2] = s * f; } else if (s) { P[i * 3] = P[i * 3 + 1] = P[i * 3 + 2] = 0; } X[i * 4] = 128 + P[i * 3] * 127; X[i * 4 + 1] = 128 + P[i * 3 + 1] * 127; X[i * 4 + 2] = P[i * 3 + 2] * 255; } if (live || this._live) this.map.needsUpdate = true; this._live = live;
    const g = this.grow, H = this.hero; let resting = 0; for (const s of this.stars) {
      const e = s.i * 4; if (s.off) { this.sp[e + 3] = 0; continue; }
      if (!s.rise) { resting++; const d = Math.hypot(s.x - this.ax, s.z - this.az); if (d > 15) this._rest(s); const on = Math.hypot(s.x - g.x, s.z - g.y) < g.z - 2 && g.w > 0.6 ? 1 : 0; s.k += (on * (1 - clamp01((d - 11) / 3)) - s.k) * Math.min(1, dt * 1.6); if (H && on && Math.hypot(s.x - H.x, s.z - H.z) < 1.0) this._brush(s); this.sp.set([s.x, s.y + 0.05 * Math.sin(this.t * 1.1 + s.ph * 9), s.z, s.s], e); this.sb.set([s.k, s.ph], s.i * 2); }
      else { s.rise += dt; const u = clamp01(s.rise / 7), v = u * u * (3 - 2 * u), a = s.rise * 1.5 + s.ph * 6, w = 0.55 * Math.min(1, s.rise) * (1 - v), far = v * v; this.sp.set([lerp(s.x0, this.ax + s.gx, far) + Math.cos(a) * w, s.y0 + s.rise * 0.55 * (1 - v) + (s.gy - s.y0) * v, lerp(s.z0, this.az + s.gz, far) + Math.sin(a) * w, lerp(s.s * 1.5, 0.55 + 0.5 * s.ph, far)], e); this.sb.set([1.25, s.ph], s.i * 2); }
    }
    if (resting < 26 && Math.random() < dt * 3) { const s = this.stars.find((q) => q.off) || this.stars.reduce((a, b) => (b.rise > a.rise ? b : a)); if (s && (s.off || s.rise > 24)) this._rest(s); }
    const A = this.crosses.geometry.attributes; A.aP.needsUpdate = A.aB.needsUpdate = true;
  }
}

// ── the hours of this chapter ──
Object.assign(SKIES, {
  // an ordinary late afternoon, the light going pink, and a night with a big low moon between the roofs
  afternoon: { top: '#6aa7e2', mid: '#b9d7ee', low: '#ffe9c0', glow: '#fff0c8', dir: [-0.5, 0.5, 0.7], orb: null, size: 5, key: '#fff0d2', kp: 2.9, kd: [-0.55, 0.62, 0.56], hs: '#e6efff', hg: '#b7b48c', hp: 1.35, stars: 0, air: 0.0052, mist: 0.05, rub: 0.55, rim: '#fff2d0', rimp: 0.6, expo: 0.98, sat: 1.0, vig: 0.26 },
  gloaming: { top: '#35409c', mid: '#8a78c8', low: '#ffbfa0', glow: '#ffc79a', dir: [0.115, 0.035, -0.992], orb: '#fff0c4', size: 3.7, key: '#ffd9b4', kp: 2.3, kd: [-0.6, 0.55, 0.58], hs: '#c9c0f6', hg: '#8c7a96', hp: 1.3, stars: 0.35, air: 0.0066, mist: 0.12, rub: 0.8, rim: '#ffc0b0', rimp: 1.1, expo: 1.02, sat: 1.06, vig: 0.36 },
  nightfall: { top: '#0a1242', mid: '#1f3787', low: '#5672ba', glow: '#a9bdf0', dir: [0.115, 0.07, -0.99], orb: '#fdffd8', size: 3.9, key: '#f1f1ff', kp: 2.1, kd: [-0.5, 0.7, 0.51], hs: '#bcc7f6', hg: '#74669a', hp: 1.05, stars: 1, air: 0.0085, mist: 0.16, rub: 1, rim: '#9db2ff', rimp: 1.7, expo: 1.08, sat: 1.08, vig: 0.5 },
  // the lavender world has no moon: the calf is the light in it
  meadow: { top: '#3d0a42', mid: '#651464', low: '#782f78', glow: '#c98ad0', dir: [0.3, 0.1, -0.95], orb: null, size: 5, key: '#fff6fb', kp: 2.3, kd: [-0.42, 0.75, 0.5], hs: '#e4dcf4', hg: '#a88cba', hp: 1.6, stars: 1, air: 0.0072, mist: 0.12, rub: 1, rim: '#f2dcff', rimp: 1.3, expo: 1.07, sat: 1.05, vig: 0.44 }
});

// ── a child on the calf's back ── astride, leaning on its neck, both arms in the wool
export class Rider {
  constructor(calf, doll) { this.calf = calf; this.doll = doll; doll.pose = 'sit'; this.on = 1; this.hug = 1; this.a = V(); this.l = V(); this.r = V(); doll.lean = 0.3; }
  update() {
    const c = this.calf, d = this.doll; if (!this.on) return; c.back(this.a); const f = 0.16 * c.size, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); d.place(this.a.x + cy * f, this.a.y - 0.13, this.a.z - sy * f, c.yaw + Math.PI / 2);
    c.anchor('neck', this.l); this.r.copy(this.l); const w = 0.17 * c.size; this.l.x += sy * w; this.l.z -= cy * w; this.r.x -= sy * w; this.r.z += cy * w; d.lean = lerp(0.12, 0.42, this.hug); if (d.waveT <= 0 && d.cheerT <= 0) { d.arms.L = this.l; d.arms.R = this.r; }
    d.group.updateMatrixWorld(); for (const n of ['L', 'R']) { const g = d.leg[n]; g.l.rotation.set(-0.75 + 0.06 * Math.sin(c.phase * TAU * 2 + g.s), 0, g.s * 1.02); g.kn.rotation.x = 0.85; }
  }
}

// ── a place where it is day ── a shaft of sun falls into the night meadow, and in it those with whom one was today stand up out of
// the grass like the figures of a pop-up book
export const lighten = (d) => { d.group.traverse((m) => { if (m.isMesh) m.castShadow = m === d.trunk || m === d.hair; }); return d; };
export class Pool {
  constructor(sea, i, o) { this.sea = sea; this.u = sea.pools[i]; this.o = o; const sh = sea.show; this.x = 0; this.z = 0; this.r = o.r || 3; this.k = 0; this.want = 0; this.group = new Group(); sea.group.add(this.group); this.cast = o.cast || []; for (const q of this.cast) this.group.add(q.group); this.beam = new Beam({ a: V(-7, 19, -9), b: V(0, 0.1, 0), wa: 2.2, wb: this.r * 2.1, color: '#ffd873', power: 0, end: 0.72, cam: sh.cam.cam }); this.halo = new Halo({ r: this.r * 1.7, color: '#ffc94f', power: 0 }); sea.group.add(this.beam.group, this.halo.group); this.lamp = sh.sky.lamp({ color: '#ffdf9a', power: 7, reach: 8, want: 0 }); this.group.visible = false; }
  put(x, z) { this.x = x; this.z = z; this.group.position.set(x, 0, z); this.u.set(x, z, this.r, this.u.w); this.beam.a.set(x - 7, 19, z - 9); this.beam.b.set(x, 0.1, z); this.halo.group.position.set(x, 1.3, z - 0.6); this.lamp.pos.set(x + 0.7, 3.5, z + 0.9); return this; }
  update(dt, t) { this.k += (this.want - this.k) * (1 - Math.exp(-dt * (this.want ? 1.5 : 2.8))); if (this.want === 0 && this.k < 0.004) this.k = 0; const k = this.k; this.u.w = smooth(k); this.beam.power.value = 0.52 * k; this.beam.group.visible = this.halo.group.visible = this.group.visible = k > 0.004; this.halo.k.value = 0.2 * k; this.lamp.want = k; if (!k) return; this.beam.update(); const e = ease.outBack(clamp01(k * 1.3)); this.group.rotation.x = -1.5 * (1 - e); this.group.position.y = -0.25 * (1 - e); for (const q of this.cast) q.update(dt, t); }
}

// ── both places ── `turn(k)`: 0 the square … 1 the lavender sea, the one closing while the other grows out from under the bed
export class Meadow {
  constructor(o) { const sh = this.show = o.show; Calf.quality(sh.tier); this.group = new Group(); this.square = new Square({ show: sh }); this.sea = new Sea({ show: sh }); this.group.add(this.square.group, this.sea.group); this.k = -1; this.turn(0); }
  turn(k) {
    if (k === this.k) return; this.k = k; const q = this.square, s = this.sea, b = PLACE.bed; q.group.visible = k < 0.995; s.group.visible = k > 0.001; s.farB.visible = k > 0.33; const g = s.near.geometry; s.full = s.full || g.instanceCount; g.instanceCount = Math.round(s.full * lerp(0.5, 1, smooth(clamp01((k - 0.3) / 0.45)))); if (k < 1) q.fold(k); s.grow.set(b[0], b[1], k < 1 ? 0.6 + 46 * Math.pow(k, 1.7) : 400, lerp(0.35, 1, smooth(clamp01(k * 1.6))));
  }
  update(dt, t, wind) { if (this.square.group.visible) this.square.update(dt, t, wind); if (this.sea.group.visible) this.sea.update(dt, t, wind); }
}

// ── going to bed ── `k`: 0 standing beside it … 1 under the quilt, arms on top. From then on the child goes wherever the bed goes
const LIE = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)));
export class Sleeper {
  constructor(bed, doll) { this.bed = bed; this.d = doll; this.k = 0; this.p0 = V(); this.q0 = new Quaternion(); this.to = V(); this.L = V(); this.R = V(); this.cat = null; this.off = V(-0.42, 0.86, 0.06); }
  from() { this.p0.copy(this.d.pos); this.q0.setFromAxisAngle(V(0, 1, 0), this.d.yaw); return this; }
  update() {
    const d = this.d, b = this.bed.group.position, u = this.k, under = u > 0.55; d.trunk.visible = !under; d.leg.L.l.visible = d.leg.R.l.visible = !under; this.bed.sleeper = smooth(clamp01((u - 0.45) / 0.5)); if (this.cat) this.cat.pos.copy(b).add(this.off); if (!u) return;
    d.pos.lerpVectors(this.p0, this.to.set(b.x - 0.52, b.y + 1.03, b.z), smooth(u)); d.pos.y += Math.sin(Math.PI * u) * 0.55; d.group.quaternion.slerpQuaternions(this.q0, LIE, smooth(u)); if (u > 0.9) { d.arms.L = this.L.set(b.x + 0.1, b.y + 1.16, b.z + 0.13); d.arms.R = this.R.set(b.x + 0.06, b.y + 1.16, b.z - 0.13); }
  }
}

// ── the tales she has found ── small constellations: in the gap between the roofs, and later over the lavender sea
export const FOUND = ['giraffe', 'whale', 'dragon', 'ship', 'snail'];
// over the gap between the roofs, left of the moon and above the way of the whale
export const overTown = (i, o) => o.set([-2.1, -0.95, 0.2, 1.35, -3.05][i], [7.95, 7.2, 8.0, 7.25, 7.15][i], -9);
export const overSea = (i, up, x, z, o, high) => { const q = up ? [[-0.1, 7.95], [3.3, 7.8], [1.6, 6.4], [-1.7, 6.2], [-3.3, 7.5]][i] : [[2.7, 5.9], [-4.6, 5.9], [-1.0, 5.3], [6.4, 5.2], [-7.8, 5.2]][i]; return o.set(x + q[0], q[1] + (high || 0), z - 13); };
// (a little opaque as well as glowing, so that it also shows on a bright sky)
export function constellation(i, face) { const c = new Chalk(taleById(FOUND[i]).art, { size: 0.56, width: 0.036, face, glow: 1.0, color: '#ffe6b8' }), m = c.mesh.material; m.fragmentShader = m.fragmentShader.replace(', 0.0); }', ', a * 0.4); }'); return c; }

// ── everybody comes along ── the ship ploughs the grass, the whale leaps in it, the giraffe wades by with her lantern, and the dragon has learnt to fly
export class Parade {
  constructor(m, o) { this.m = m; this.w = m.square.w; this.sea = m.sea; this.on = false; this.fx = (o || {}).fx; this.P = 10.5; const P = this.P; this.way = (d, q) => { q.x = 5.2 - d * 0.98; q.y = d > P + 1.5 ? -4 : 4.1 * Math.sin(d / P * Math.PI) - 0.7; q.z = 0; }; }
  // x, z: the middle of the picture · up: upright screen · from: how far off they start (nobody appears out of nothing: they come sailing and wading in)
  start(x, z, up, from) {
    const { ship: S, whale: W, giraffe: G, dragon: D } = this.w, sea = this.sea.group; this.on = true; this.x = x; this.z = z; this.ox = null; this.up = up; for (const q of [S, W, G, D]) { if (q.group.parent !== sea) sea.add(q.group); q.show(true); q.set(1); q.group.rotation.set(0, 0, 0); }
    S.sail = 1; S.dry = true; const F = from || (up ? 8.5 : 15); S.group.position.set(x + F, 0.15, z - (up ? 12 : 11.5)); G.group.position.set(x + F + (up ? 0.5 : 2), -0.35, z - (up ? 5.4 : 4.2)); G.bow = G.nod = 0; G.lantern.on = 1; D.fly = 1; D.lift = 0; D.group.position.set(x + F + 6, 2.4, z - 13); for (const e of [...G.eyes, ...D.eyes, ...W.whale.eyes]) e.want = 1;
    W.out = true; W.water.visible = W.bowl.visible = W.group.children[0].visible = false; W.group.position.set(x - (up ? 2.6 : 5.4), 0, z - (up ? 8 : 9)); const B = W.whale.shift; B.scale = 1.55; B.pinch = null; B.path = this.way; B.d = 1.5; W.roll = 0; return this;
  }
  // hx, hz: where the rider is. Everybody goes along: who has fallen behind comes in again on the other side, out of sight; and
  // nobody stands in the way of a calf that comes too close
  update(dt, t, hx, hz) {
    if (!this.on) return; const { ship: S, whale: W, giraffe: G, dragon: D } = this.w, B = W.whale.shift, up = this.up, far = up ? 8 : 17, P = this.P; if (this.ox === null) { this.ox = this.x - hx; this.oz = this.z - (hz === undefined ? this.z : hz); }
    const X = hx + this.ox, Z = (hz === undefined ? this.z : hz) + this.oz, s = S.group.position, g = G.group.position, d = D.group.position, near = (q, at) => smooth(clamp01((q.x - X - at) / 3.5)), back = (q, gap) => smooth(clamp01((gap - (Z - q.z)) / 1.2));
    B.d += dt * 2.7; if (B.d > P + 7) { B.d = -1; W.group.position.set(X - (up ? 2.6 : 5.4), 0, Z - (up ? 8 : 9)); }
    s.x -= dt * (0.55 + 2.2 * near(s, up ? 1.5 : 5)); if (s.x < X - far) { s.x = X + far; s.z = Z - (up ? 12 : 11.5); } this.sea.press(s.x, s.z, 1.4, 0.9);
    const v = 2.3 * near(g, up ? 3.1 : 7), room = Math.max(back(g, 1.6), back(g, 3.2) * smooth(clamp01((3.4 - Math.abs(g.x - hx)) / 1.2))); for (const [q, gap] of [[s, 7.5], [W.group.position, 6.5], [d, 9]]) q.z -= dt * 2.4 * back(q, gap); g.x -= dt * v; g.z -= dt * 2.2 * room; g.y = -0.35 + 0.05 * Math.min(1, v + room) * Math.sin(t * 5.2); if (g.x < X - far) { g.x = X + far; g.z = Z - (up ? 5.4 : 4.2); } if (v + room > 0.1) this.sea.press(g.x, g.z, 1.1, 0.8);
    d.x -= dt * 1.9; d.y = 2.3 + Math.sin(t * 0.5) * 0.4; if (d.x < X - 19) { d.x = X + 21; d.z = Z - 13; }
    if (this.fx && (Math.abs(B.d - 1.2) < 1.4 || Math.abs(B.d - P + 0.3) < 1.2)) this.fx.emit({ n: 1, x: W.group.position.x + 6.2 - B.d * 0.98, y: 0.8, z: W.group.position.z + 0.6, jit: 1.6, kind: 'star', color: ['#ffffff', '#e9c9ff'], glow: 1.2, size: 0.12, spread: 1.4, vy: 2.4, grav: -2.2, life: 1.6 });
    for (const q of [S, W, G, D]) { q.wind = 0.35; q.update(dt, t, 0.35); }
  }
  // back to the square, each to its own place
  stop() { if (!this.on) return; this.on = false; const { ship: S, whale: W, giraffe: G, dragon: D } = this.w, sq = this.m.square.group; for (const [k, q] of [['ship', S], ['whale', W], ['giraffe', G], ['dragon', D]]) { sq.add(q.group); q.group.position.set(PLACE[k][0], 0, PLACE[k][1]); q.group.rotation.set(0, k === 'giraffe' ? Math.PI : 0, 0); } S.dry = false; D.fly = 0; W.out = false; W.water.visible = W.group.children[0].visible = true; const B = W.whale.shift; B.path = W.way; B.pinch = W.pinch; }
}
// stars rise in numbers
export function wakeStars(sea, x, z, n) { for (let i = 0; i < n; i++) { const s = sea.stars.find((q) => q.off || (!q.rise && Math.hypot(q.x - x, q.z - z) < 9)); if (!s) return; if (s.off) { sea._rest(s, true); s.k = 1; } sea._brush(s); } }
