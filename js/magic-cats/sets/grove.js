// Magic cats — the tree library: Inese's picture with the two trees, standing up and grown enormously tall. In front is her page: the
// great dark tree on the left (its trunk is the axis x = z = 0), the light green one on the right, the striped hammock between them
// with the barefoot reader, the boy with the flaming hair on his branch, the red bird, the bags of books, and behind it all the
// yellow field, the orange hill and the blue sky. Then the tree goes on: up a winding stair, past clouds of leaves, to the very top.
// Black marker lines run round trunks and branches, as she draws them, from wherever one looks.
//
// Everything stands in world space (all groups lie at the origin). A bird flies in a thin sheet of air (`air`, for actors/bird.js) that
// lies in front of the picture and, above its top edge, closes round the great tree, so the player only ever steers left, right, up and down.

import {
  Group, Mesh, InstancedMesh, BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, CylinderGeometry, Vector3, Vector4, Matrix4, Quaternion, Color,
  CatmullRomCurve3, SphereGeometry, TubeGeometry, mergeGeometries, BackSide, MeshBasicMaterial, DataTexture, RGBAFormat, UnsignedByteType, LinearMipmapLinearFilter, LinearFilter, PlaneGeometry
} from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { Pen, canvas, picture, hex, at } from '../world/kit.js';
import { Lawn } from '../world/ground.js';
import { House } from '../world/house.js';
import { Beam, Fireflies } from '../world/fx.js';
import { ladder } from '../world/props.js';
import { Doll } from '../actors/doll.js';
import { Hammock, Bag, BookFlock, Scarf, Held, nest, thrifty, solid, INK } from './grove-things.js';
import { rng, TAU, lerp, clamp, clamp01, smooth, noise1 } from '../util.js';

const V = (x, y, z) => new Vector3(x, y, z);
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

// ── wood ── the great trees are rolled from one sheet of painted bark
let BARK = null;
function bark() {                                                  // 6 × 12 units, seamless both ways: airbrushed brown and orange, long wavering marker lines, a few knots
  if (BARK) return BARK; const W = 6, H = 12, p = new Pen(W, H, 112, 41), r = p.r, all = (f) => { for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) f(dx, dy); };
  p.fill([[0, 0], [W, 0], [W, H], [0, H]], '#9a5630');
  for (let k = 0; k < 3; k++) { const x = 0.7 + k * 2; for (let i = 0; i < 16; i++) { const y = i * 0.75, q = x + Math.sin(i * 0.8 + k * 2) * 0.22; all((dx, dy) => { p.spray(q + dx, y + dy, 1.05, '#4a2114', 0.3); p.spray(q + 1.05 + dx, y + dy, 0.8, '#d27a3e', 0.26); }); } }
  for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, c = r() < 0.5 ? '#6b3520' : '#c9763f'; all((dx, dy) => p.spray(x + dx, y + dy, 0.4 + (i % 5) * 0.1, c, 0.22)); }
  for (let i = 0; i < 30; i++) { const x = (i + r() * 0.8) / 30 * W, y = r() * H, L = 1.2 + r() * 3.6, a = 0.07 + r() * 0.09, ph = r() * 6, w = 0.03 + r() * r() * 0.055, pts = []; for (let j = 0; j <= 12; j++) pts.push([x + Math.sin(j * 0.55 + ph) * a, y + L * j / 12]); for (const dx of [-W, 0, W]) for (const dy of [-H, 0]) if (x + dx > -0.5 && x + dx < W + 0.5) p.ink(pts.map((q) => [q[0] + dx, q[1] + dy]), w, '#1d1013', { close: false, wobble: 0.02 }); }
  for (const [x, y, s] of [[1.6, 3.1, 0.34], [4.4, 7.6, 0.42], [2.9, 10.3, 0.26]]) { for (let k = 0; k < 3; k++) { const o = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; o.push([x + Math.cos(a) * s * (1 - k * 0.3) * 0.72, y + Math.sin(a) * s * (1 - k * 0.3) * 1.2]); } if (!k) { p.fill(o, '#6a3520'); p.spray(x, y, s, '#2a120e', 0.7); } p.ink(o, 0.05 - k * 0.008, '#1d1013'); } }
  p.speckle(0.3, '#4a2114'); p.speckle(0.16, '#ffd9a0'); BARK = p.texture(); BARK.wrapS = BARK.wrapT = 1000; BARK.userData.keep = true; return BARK;
}
// rings round a line of points: rad(t, a) its thickness, tone(t, a, y) its shade. `line` > 0 gives the marker line instead: the same shape, a little wider, seen from inside
function rolled(pts, rad, o) {
  const n = pts.length - 1, m = o.m || 14, p = [], c = [], uv = [], ix = [], T = V(0, 0, 0), N = V(1, 0, 0), Q = V(0, 0, 0); let L = 0; const w = o.line || 0, tone = o.tone;
  for (let i = 0; i <= n; i++) {
    T.copy(pts[Math.min(n, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); if (!i) { N.set(1, 0, 0); if (Math.abs(T.x) > 0.8) N.set(0, 1, 0); } N.addScaledVector(T, -N.dot(T)).normalize(); Q.crossVectors(T, N); if (i) L += pts[i].distanceTo(pts[i - 1]); const t = i / n;
    for (let j = 0; j <= m; j++) { const a = j / m * TAU, r = rad(t, a, pts[i].y) + (w ? w * (0.72 + 0.34 * Math.sin(a * 2 + L * 0.9 + (o.seed || 0)) + 0.28 * Math.sin(L * 2.3 + a)) : 0), x = Math.cos(a), z = Math.sin(a); p.push(pts[i].x + (N.x * x - Q.x * z) * r, pts[i].y + (N.y * x - Q.y * z) * r, pts[i].z + (N.z * x - Q.z * z) * r); uv.push((o.u0 || 0) + j / m * (o.ru || 1), (o.v0 || 0) + L / 12); const s = tone ? tone(t, a, pts[i].y) : 1; if (s.isColor) c.push(s.r, s.g, s.b); else c.push(s, s, s); }
    if (i < n) for (let j = 0; j < m; j++) { const q = i * (m + 1) + j; ix.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  { const q = g.attributes.normal; for (let i = 0; i <= n; i++) { const a = i * (m + 1), b = a + m; T.set(q.getX(a) + q.getX(b), q.getY(a) + q.getY(b), q.getZ(a) + q.getZ(b)).normalize(); q.setXYZ(a, T.x, T.y, T.z); q.setXYZ(b, T.x, T.y, T.z); } }
  if (!w) { g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); } return g;
}
class Wood {                                                       // collects trunks and limbs of one part of the grove into two meshes: the bark and the marker line
  constructor() { this.wood = []; this.line = []; }
  // {x, z, h, r (at a man's height above the roots), top, seed, lean}: roots spread like toes
  trunk(o) {
    const r = rng((o.seed || 1) * 97), h = o.h, ph = r() * 6, k = o.roots || 5, lean = o.lean || 0.35, ax = (y) => Math.sin(y * 0.11 + ph) * lean * smooth(clamp01(y / 9)), az = (y) => Math.cos(y * 0.087 + ph * 2) * lean * 0.8 * smooth(clamp01(y / 9)), R = (t, a, y) => { const L = Math.pow(0.5 + 0.5 * Math.cos(k * a + ph + 0.7 * Math.sin(2 * a + ph)), 1.4), up = clamp01(y / h); return o.r * (lerp(1, o.top || 0.45, Math.pow(up, 1.25)) + 0.62 * Math.exp(-y / (o.r * 1.0)) + 0.95 * L * Math.exp(-y / (o.r * 1.15)) + 0.04 * Math.cos(9 * a + Math.sin(y * 0.35) * 1.4) + 0.025 * Math.sin(y * 1.1 + a * 2)); };
    const ys = []; for (let y = -0.25; y < h; y += o.step || lerp(0.42, 1.1, clamp01(y / 7))) ys.push(y); ys.push(h); const pts = ys.map((y) => V(o.x + ax(Math.max(0, y)), y, o.z + az(Math.max(0, y)))), rad = (t, a, y) => R(t, a, Math.max(0, y)), moss = new Color(0.62, 0.86, 0.42), one = new Color(1, 1, 1), c = new Color(), dim = o.dim || (() => 1);
    this.wood.push(rolled(pts, rad, { m: o.m || 30, ru: Math.max(1, Math.round(o.r * TAU / 6)), u0: r(), v0: r(), tone: (t, a, y) => c.copy(one).lerp(moss, 0.75 * Math.exp(-Math.max(0, y) / 0.75) * (0.6 + 0.4 * Math.sin(a * 3 + ph))).multiplyScalar(dim(y) * (0.8 + 0.2 * clamp01(y / 1.2))) }));
    this.line.push(rolled(pts, rad, { m: Math.round((o.m || 30) * 0.7), line: o.line || 0.13, seed: ph })); return { x: (y) => o.x + ax(Math.max(0, y)), z: (y) => o.z + az(Math.max(0, y)), R: (y, a) => R(0, Math.PI / 2 - (a || 0), Math.max(0, y)) };              // (a: 0 towards the reader, growing to the right)
  }
  // a branch through points, thick at the start and growing out of its trunk (o.of)
  limb(pts, r0, r1, o) {
    o = o || {}; const T = o.of, c = new CatmullRomCurve3(pts), n = o.n || Math.max(6, Math.round(c.getLength() / 0.45)), P = c.getPoints(n), E = P.map((q) => { if (!T) return 0; const x = q.x - T.x(q.y), z = q.z - T.z(q.y); return 0.85 * Math.exp(-Math.max(0, Math.hypot(x, z) - T.R(q.y, Math.atan2(x, z)) + 0.1) / 0.42); }), rad = (t, a) => lerp(r0, r1, Math.pow(t, 0.8)) * (1 + E[Math.round(t * n)]) * (1 + 0.07 * Math.sin(a * 3 + t * 9)) * (t > 0.93 ? Math.sqrt(Math.max(0, (1 - t) / 0.07)) * 0.92 + 0.08 : 1), dim = o.dim === undefined ? 0.95 : o.dim;
    this.wood.push(rolled(P, rad, { m: o.m || 10, ru: 0.5, u0: (o.seed || 1) * 0.37 % 1, v0: (o.seed || 1) * 0.61 % 1, tone: (t, a) => dim * (0.86 + 0.18 * Math.cos(a)) })); this.line.push(rolled(P, rad, { m: 8, line: o.line || 0.075, seed: o.seed }));
    // where one can sit on it: the upper side of the branch above the place x
    c.sit = (x, out) => { const up = pts[pts.length - 1].x > pts[0].x; let a = 0, b = 1; out = out || V(0, 0, 0); for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (c.getPoint(m, out).x < x === up) a = m; else b = m; } c.getPoint((a + b) / 2, out); out.y += lerp(r0, r1, Math.pow((a + b) / 2, 0.8)) + 0.01; return out; }; return c;
  }
  meshes(mats) { const g = new Group(), a = new Mesh(mergeGeometries(this.wood), mats.wood), b = new Mesh(mergeGeometries(this.line), mats.line); a.castShadow = a.receiveShadow = true; g.add(a, b); return g; }
}

// ── leaves ── clouds of cut-paper leaves as long as the bird: round soft balls, dark inside, the leaves laid like feathers
export const LEAVES = { dark: ['#0b4a2b', '#146a36', '#1f8a42', '#53b34f'], light: ['#1f9430', '#3dbb36', '#66d63f', '#b9ee5a'], mid: ['#17713a', '#2a9443', '#4db24a', '#96d256'], olive: ['#4c7a28', '#6f9a32', '#9dbf43', '#d6e06a'], teal: ['#12606a', '#1f8480', '#43a894', '#93d9b2'] };
// Four leaves cut from painted paper, on one sheet: R how light the paint is, G the pale cut edge, B rib and veins in ink, A the shape
let LEAF = null;
function leafSheet() {
  if (LEAF) return LEAF; const n = 256, N = n * 2, px = new Uint8Array(N * N * 4), r = rng(61);
  const draw = (f) => { const c = canvas(N, N), x = c.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < 4; i++) { x.save(); x.beginPath(); x.rect((i % 2) * n, (i >> 1) * n, n, n); x.clip(); x.translate((i % 2) * n, (i >> 1) * n); f(x, i); x.restore(); } return x.getImageData(0, 0, N, N).data; };
  const shape = [[0.34, 0.92, 0.75], [0.4, 0.8, 0.95], [0.3, 0.98, 0.62], [0.46, 0.86, 1.1]], half = (u, i) => { const [m, w, e] = shape[i]; const q = u < m ? Math.pow(Math.sin(u / m * Math.PI / 2), 0.72) : Math.pow(Math.cos((u - m) / (1 - m) * Math.PI / 2), e); return w * q * 0.47 * n * (1 + 0.018 * Math.sin(u * 23 + i * 2)); };
  const out = (x, i) => { x.beginPath(); for (let k = 0; k <= 40; k++) { const u = k / 40; x.lineTo((0.02 + 0.96 * u) * n, n / 2 - half(u, i)); } for (let k = 40; k >= 0; k--) { const u = k / 40; x.lineTo((0.02 + 0.96 * u) * n, n / 2 + half(u, i)); } x.closePath(); };
  const A = draw((x, i) => { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.fillStyle = '#fff'; out(x, i); x.fill(); });
  const E = draw((x, i) => { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.strokeStyle = '#fff'; x.lineWidth = 15; x.lineJoin = 'round'; out(x, i); x.stroke(); });
  const I = draw((x, i) => { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let k = 0; k < 24; k++) { x.lineWidth = 9 - k * 0.27; x.beginPath(); x.moveTo((0.02 + k * 0.038) * n, n / 2 + Math.sin(k * 0.5 + i) * 1.6); x.lineTo((0.06 + k * 0.038) * n, n / 2 + Math.sin(k * 0.5 + 0.5 + i) * 1.6); x.stroke(); } for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const u = 0.12 + k * 0.155 + r() * 0.02, h = half(Math.min(0.96, u + 0.2), i) * 0.8; x.lineWidth = 3.6 - k * 0.4; x.globalAlpha = 0.75; x.beginPath(); x.moveTo((0.02 + 0.96 * u) * n, n / 2); x.quadraticCurveTo((0.09 + 0.96 * u) * n, n / 2 + s * h * 0.62, (0.02 + 0.96 * (u + 0.17)) * n, n / 2 + s * h); x.stroke(); } x.globalAlpha = 1; });
  const S = draw((x, i) => { x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, n, n); let g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, 'rgba(255,255,255,.24)'); g.addColorStop(0.49, 'rgba(255,255,255,.06)'); g.addColorStop(0.51, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,.02)'); x.fillStyle = g; x.fillRect(0, 0, n, n); g = x.createLinearGradient(0, 0, n, 0); g.addColorStop(0, 'rgba(0,0,0,.4)'); g.addColorStop(0.35, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,.2)'); x.fillStyle = g; x.fillRect(0, 0, n, n); for (let k = 0; k < 70; k++) { const u = r() * n, s = r() < 0.5 ? -1 : 1, v = r() * n * 0.45; x.strokeStyle = r() < 0.55 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.13)'; x.lineWidth = 2 + r() * 4; x.beginPath(); x.moveTo(u, n / 2 + s * v); x.lineTo(u + 16 + r() * 26, n / 2 + s * (v + 16 + r() * 22)); x.stroke(); } });
  for (let k = 0; k < N * N * 4; k += 4) { px[k] = S[k]; px[k + 1] = E[k]; px[k + 2] = I[k]; px[k + 3] = A[k]; }
  const t = LEAF = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.userData.keep = true; return t;
}
function leafGeo(simple) {                                          // folded along its rib and bent over; base at 0, pointing along +x, face up
  const S = simple ? [0, 0.45, 1] : [0, 0.3, 0.66, 1], p = [], uv = [], ix = []; for (const u of S) for (const s of [-1, 0, 1]) { p.push(u, 0.1 * Math.sin(u * 2.6) - 0.07 * u * u + (s ? 0.055 * Math.sin(Math.PI * Math.min(1, u * 1.1)) : 0), s * 0.34); uv.push(u, s * 0.5 + 0.5); }
  for (let k = 0; k + 1 < S.length; k++) for (let q = 0; q < 2; q++) { const a = k * 3 + q; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// what stands between the eye and the bird is cut away with a soft-edged hole (and so is anything that brushes the lens)
const HOLE = { pars: 'uniform vec4 uHole;', cut: `
    { vec3 hv = vWPos - uCamW[3].xyz; float ht = dot(hv, uHole.xyz), hr = length(hv - uHole.xyz * ht), hs = min(smoothstep(1.2, 4.2, length(hv)), uHole.w > 0.0 && ht < uHole.w - 1.6 ? smoothstep(0.8, 2.2, hr) : 1.0); if (hs < 0.999 && hs < texture2D(uGrain, gl_FragCoord.xy / 256.0).a * 0.96 + 0.03) discard; }` };
const PAINTED = `vec4 lf = texture2D(uLeaf, vLf); float la = clamp((lf.a - 0.5) / max(fwidth(lf.a), 0.001) + 0.5, 0.0, 1.0); if (la < 0.02) discard; diffuseColor.a = la; diffuseColor.rgb *= (0.42 + lf.r * 1.16) * (1.0 - 0.5 * lf.b); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.88, 0.5) * (0.35 + 0.65 * dot(diffuseColor.rgb, vec3(1.0))), lf.g * 0.42);`;
const RUSTLE = {
  wind: true, pars: 'uniform vec4 uWake[6]; varying vec2 vLf;',
  begin: `
    #ifdef USE_INSTANCING
      vec3 lp = instanceMatrix[3].xyz; float lh = fract(sin(dot(lp, vec3(12.9, 78.2, 37.7))) * 43758.5), lk = position.x; vLf = (uv + floor(vec2(lh * 2.0, fract(lh * 7.31) * 2.0))) * 0.5; float lt = uTime * (1.0 - uStill);
      float flap = sin(lt * (1.7 + 2.0 * lh) + lh * 40.0) * 0.07 * (0.4 + uWind.y) + sin(lt * 0.8 - lp.x * 0.5 + lp.y * 0.3 + lh * 2.0) * 0.06;
      for (int i = 0; i < 6; i++) { float d = distance(lp, uWake[i].xyz); flap += uWake[i].w * exp(-d * d * 0.45) * (0.5 * sin(lt * 21.0 + lh * 30.0 - d * 3.0) + 0.35); }
      transformed.y += flap * lk * lk; transformed.z += flap * 0.25 * lk;
    #endif` };

// people a little larger than in the town, so that they can be seen on their branches
const SIZE = 1.18;

export class Grove {
  // o: { show, lang, page: true → only what the picture shows (the spread needs no avenue) }
  constructor(o) {
    const sh = this.show = o.show, tier = this.tier = sh.tier; this.o = o; this.lang = o.lang || 'en'; this.group = new Group(); sh.scene.add(this.group); this.things = [];
    this.u = { uWake: { value: Array.from({ length: 6 }, () => new Vector4(0, -99, 0, 0)) }, uHole: { value: new Vector4(0, 0, -1, 0) }, uBloom: { value: 0 } }; this._w = 0; this._wp = V(0, -99, 0); this.sway = [];
    const own = { uHole: this.u.uHole }, holed = (q) => Object.assign({ uniforms: own, frag: { pars: HOLE.pars, color: HOLE.cut } }, q);
    this.mats = {
      wood: paper(holed({ map: bark(), vertexColors: true, grain: 0.7, crayon: 0.22, wrap: 0.36, rim: 0.3, key: 'gwood' })), line: paper(holed({ color: INK, grain: 0.2, rim: 0, side: BackSide, key: 'gline' })),
      leaf: paper({ side: DoubleSide, grain: 0, wrap: 0.42, thin: 0.6, rim: 0.12, alphaToCoverage: true, vert: RUSTLE, key: 'gleaf', uniforms: { uWake: this.u.uWake, uHole: this.u.uHole, uLeaf: { value: leafSheet() } }, frag: { pars: HOLE.pars + ' uniform sampler2D uLeaf; varying vec2 vLf;', color: PAINTED + HOLE.cut } }),
      core: paper(holed({ vertexColors: true, grain: 0.8, wrap: 0.45, rim: 0, key: 'gcore' })),
      round: paper(holed({ color: INK, grain: 0, rim: 0, side: BackSide, key: 'gcrown', vert: { begin: 'transformed += objectNormal * (mix(0.42, 0.16, smoothstep(0.1, 0.9, objectNormal.y)) + 0.08 * sin(position.x * 1.9 + position.y * 2.7) + 0.05 * sin(position.y * 5.0 - position.z * 3.0));' } }))
    };
    this.leafG = leafGeo(tier.leaves < 0.9); this.perches = []; this.beams = []; this._land(); this._back(); this._page(); this._people(); this._high(); if (!o.page) { this._avenue(); this._town(); }
  }
  add(x, to) { (to || this.group).add(x.isObject3D ? x : x.group); if (x.update) this.things.push(x); return x; }
  perch(id, x, y, z, yaw) { const p = { id, at: x.isVector3 || typeof x === 'function' ? x : V(x, y, z), yaw: x.isVector3 || typeof x === 'function' ? y : yaw }; this.perches.push(p); return p; }
  spot(id) { return this.perches.find((p) => p.id === id); }

  // clouds of leaves. balls: [[x, y, z, rx, ry, rz], …] · o: {c: LEAVES key, leaf: length of a leaf, cover: how many times over, seed}
  foliage(balls, o) {
    const r = rng((o.seed || 1) * 7919 + 3), pal = LEAVES[o.c || 'dark'].map((c) => new Color(c)), size = o.leaf || 0.62, B = balls.map((b) => ({ x: b[0], y: b[1], z: b[2], rx: b[3], ry: b[4], rz: b[5] })), g = new Group(), low = Math.min(...B.map((b) => b.y - b.ry)), high = Math.max(...B.map((b) => b.y + b.ry)), M = new Matrix4(), core = [];
    for (const b of B) { const q = new IcosahedronGeometry(1, o.far ? 2 : 3); q.applyMatrix4(M.makeScale(b.rx * 0.93, b.ry * 0.93, b.rz * 0.93).setPosition(b.x, b.y, b.z)); const n = q.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = clamp01((q.attributes.position.getY(i) - b.y) / b.ry * 0.5 + 0.5), k = lerp(0.34, 0.72, u); c.set([pal[0].r * k, pal[0].g * k, pal[0].b * k], i * 3); } q.setAttribute('color', new Float32BufferAttribute(c, 3)); q.deleteAttribute('uv'); core.push(q); }
    const cm = new Mesh(mergeGeometries(core), this.mats.core); cm.castShadow = o.cast !== false; cm.receiveShadow = true; g.add(cm); if (o.line !== false) g.add(new Mesh(cm.geometry, this.mats.round));
    const spots = [], N = V(0, 0, 0), P = V(0, 0, 0), dens = (o.cover || 2.5) * lerp(1, this.tier.leaves || 1, 0.85) / (size * size * 0.68 * 0.66);
    for (const b of B) {
      const area = 4 * Math.PI * Math.pow((Math.pow(b.rx * b.ry, 1.6) + Math.pow(b.rx * b.rz, 1.6) + Math.pow(b.ry * b.rz, 1.6)) / 3, 1 / 1.6), m = Math.round(area * dens);
      for (let i = 0; i < m * 1.22; i++) { const y = i < m ? 1 - 2 * (i + 0.5) / m : 1 - 0.6 * r(), q = Math.sqrt(1 - y * y), a = i * 2.39996 + r() * 0.5; if (y < -0.35 && r() < 0.35) continue; P.set(b.x + Math.cos(a) * q * b.rx * 0.97, b.y + y * b.ry * 0.97, b.z + Math.sin(a) * q * b.rz * 0.97); N.set(Math.cos(a) * q / b.rx, y / b.ry, Math.sin(a) * q / b.rz).normalize(); if (o.hide && o.hide(P, N)) continue; let deep = 9; for (const c of B) if (c !== b) deep = Math.min(deep, Math.hypot((P.x - c.x) / c.rx, (P.y - c.y) / c.ry, (P.z - c.z) / c.rz)); if (deep < 0.97) continue; spots.push([P.x, P.y, P.z, N.x, N.y, N.z, deep, y]); }
    }
    const L = new InstancedMesh(o.far ? this.leafF || (this.leafF = leafGeo(true)) : this.leafG, this.mats.leaf, spots.length), Q = new Quaternion(), X = V(0, 0, 0), Y = V(0, 0, 0), Z = V(0, 0, 0), S = V(0, 0, 0), C = new Color();
    spots.forEach((s, i) => {
      Y.set(s[3], s[4], s[5]); X.set((r() - 0.5) * 1.3 + s[3] * 0.9, -0.95, (r() - 0.5) * 1.3 + s[5] * 0.9); X.addScaledVector(Y, -Y.dot(X)).normalize(); X.addScaledVector(Y, 0.2 + r() * 0.32).normalize(); Z.crossVectors(X, Y).normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z); Q.setFromRotationMatrix(M); const k = size * (0.78 + r() * 0.5); S.set(k, k, k * (0.85 + r() * 0.3)); P.set(s[0], s[1], s[2]); M.compose(P, Q, S); L.setMatrixAt(i, M);
      const hh = clamp01((s[1] - low) / (high - low)), own1 = s[7] * 0.5 + 0.5, v = clamp01(own1 * 0.62 + hh * 0.26 + (r() - 0.5) * 0.42 + (s[4] > 0.7 ? 0.1 : 0)) * 3, j = Math.min(2, Math.floor(v)); C.copy(pal[j]).lerp(pal[j + 1], v - j).multiplyScalar(lerp(0.55, 1.04, clamp01((s[6] - 0.97) / 0.35)) * lerp(0.6, 1.06, own1)); L.setColorAt(i, C);
    });
    L.receiveShadow = true; L.computeBoundingSphere(); g.add(L); (o.to || this.group).add(g); g.leaves = L; g.spots = spots; return g;
  }

  // ── the ground ──
  _land() {
    const tier = this.tier, day = { soil: '#63b43c', spot: '#37933a', blades: ['#3f9630', '#4fae38', '#66bf42', '#36853a'], tips: ['#9ddb52', '#bfe865', '#83cf4a', '#e6f07a'], petals: ['#ff5a5f', '#ff8fb8', '#ffffff', '#ffd23f'] }; this.day = day;
    this.lawn = this.add(new Lawn({ x0: -15, x1: 25, z0: -11, z1: 17, n: 9500, back: 0.6, tier, look: day, flowers: 170, h: 0.52, w: 0.066, seed: 4, bare: (x, z) => (Math.hypot(x, z) < 3.3 || Math.hypot(x - 11.2, z) < 1.7 ? 1 : 0) })); this.lawn.soil.visible = false;
    { // the page's own ground: airbrushed greens and the broad yellow stroke of the path
      const W = 44, H = 30, q = new Pen(W, H, 40, 15), r = rng(31), X = (x) => x + 17, Z = (z) => 18 - z; q.fill([[0, 0], [W, 0], [W, H], [0, H]], '#5fb23c'); for (let i = 0; i < 150; i++) q.spray(r() * W, r() * H, 1.4 + r() * 3, ['#2f8c3a', '#79c645', '#4aa43c', '#8fd04e'][i % 4], 0.34);
      const way = [[-17, 6.6], [-10, 7.3], [-4, 6.8], [2, 7.2], [8, 8.2], [14, 7.2], [20, 8.8], [27, 8.0]], up = [[9, 7.8], [8.2, 3.8], [5.4, 0.2], [5.8, -4], [8.2, -8], [7.4, -12]]; for (const l of [way, up]) for (let k = 0; k + 1 < l.length; k++) for (let i = 0; i < 16; i++) { const t = i / 16, x = lerp(l[k][0], l[k + 1][0], t), z = lerp(l[k][1], l[k + 1][1], t); q.spray(X(x + (r() - 0.5) * 0.5), Z(z + (r() - 0.5) * 0.5), (l === up ? lerp(1.0, 0.6, (k + t) / l.length) : 1.2) * (0.8 + r() * 0.5), r() < 0.7 ? '#f0de5a' : '#e2c94e', 0.42); }
      for (let i = 0; i < 900; i++) { const x = r() * W, z = r() * H; q.ink([[x, z], [x + (r() - 0.5) * 0.25, z + 0.16 + r() * 0.34]], 0.035 + r() * 0.03, hex(['#2f8a36', '#a6dc55', '#3f9a38', '#d8ea6a'][i % 4], 0.5), { close: false }); }
      { const x = q.x, w = q.c.width, h = q.c.height; x.globalCompositeOperation = 'destination-out'; for (const [a, b, c, d] of [[0, 0, 0, h * 0.14], [0, h, 0, h * 0.86], [0, 0, w * 0.1, 0], [w, 0, w * 0.9, 0]]) { const g = x.createLinearGradient(a, b, c, d); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } x.globalCompositeOperation = 'source-over'; }          // (its edges fade into the land)
      const m = new Mesh(new PlaneGeometry(W, H), paper({ map: q.texture(), grain: 1, crayon: 0.3, scale: 0.3, wrap: 0.42, rim: 0, transparent: true, depthWrite: false })); m.geometry.rotateX(-Math.PI / 2); m.geometry.translate(-17 + W / 2, 0, 18 - H / 2); m.receiveShadow = true; m.renderOrder = -20; this.group.add(m);
    }
    // the wide land round it: green near by, her yellow field beyond
    const pen = new Pen(16, 16, 32, 9), r = rng(12); pen.fill([[0, 0], [16, 0], [16, 16], [0, 16]], '#ffffff'); for (let i = 0; i < 130; i++) pen.spray(r() * 16, r() * 16, 0.6 + r() * 1.8, r() < 0.5 ? '#d2e8b0' : '#ffffff', 0.3); for (let i = 0; i < 260; i++) { const x = r() * 16, y = r() * 16; pen.ink([[x, y], [x + (r() - 0.5) * 0.4, y + 0.2 + r() * 0.4]], 0.05, hex('#b9d99a', 0.6), { close: false }); }
    const tex = pen.texture(); tex.wrapS = tex.wrapT = 1000; tex.repeat.set(22, 22); const green = new Color('#8fc94a'), gold = new Color('#f3df62'), radii = [0, 14, 22, 30, 42, 60, 90, 130, 175], n = 48, R = 175, p = [], c = [], uv = [], ix = [], C = new Color();
    radii.forEach((d, i) => { for (let j = 0; j <= n; j++) { const a = j / n * TAU, x = Math.cos(a) * d, z = Math.sin(a) * d, north = clamp01((-z / Math.max(1, d) - 0.45) / 0.4); p.push(x, 0, z); uv.push(x / (2 * R) + 0.5, z / (2 * R) + 0.5); C.set('#63b43c').lerp(green, clamp01((d - 14) / 14)).lerp(gold, smooth(clamp01((d - 18) / 24)) * (0.25 + 0.75 * north)); c.push(C.r, C.g, C.b); if (i + 1 < radii.length && j < n) { const q = i * (n + 1) + j; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } } });
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.setIndex(ix);
    const m = new Mesh(g, paper({ map: tex, vertexColors: true, grain: 0.9, crayon: 0.25, scale: 0.12, wrap: 0.45, rim: 0 })); m.position.y = -0.03; m.receiveShadow = true; this.group.add(m);
  }
  // the painted land round about: one long picture on the inside of a cylinder, soft as pastel
  _back() {
    const W = 4096, H = 1024, half = this.tier.name === 'low' ? 0.5 : 1, c = canvas(W * half, H), x = c.getContext('2d'), r = rng(23), U = (deg) => ((0.5 - deg / 360) % 1 + 1) % 1 * W, soft = (cx, cy, rx, ry, col, a) => { for (const q of [-W, 0, W]) { x.save(); x.translate(cx + q, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, hex(col, a)); g.addColorStop(0.6, hex(col, a * 0.55)); g.addColorStop(1, hex(col, 0)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); } };
    // (0° is due north, straight behind the hammock, 90° east; seen from inside, so it is drawn in the mirror)
    const ridge = (base, amp, seed, col, col2) => { x.beginPath(); x.moveTo(0, H); const f = (u) => base + amp * (0.6 * noise1(u * 9, seed) + 0.4 * noise1(u * 23, seed + 1)); for (let i = 0; i <= 256; i++) { const u = i / 256, k = smooth(clamp01((u - 0.94) / 0.06)); x.lineTo(u * W, H - lerp(f(u), f(u - 1), k)); } x.lineTo(W, H); x.closePath(); const g = x.createLinearGradient(0, H - base - amp, 0, H); g.addColorStop(0, col); g.addColorStop(1, col2); x.fillStyle = g; x.fill(); };
    x.scale(half, 1);                                                // (weak devices get it at half the width)
    { // her sky: blue rubbed on with the flat of the chalk, white where the paper shows through
      const g = x.createLinearGradient(0, 0, 0, H); for (const [k, q] of [[0, 'rgba(88,168,236,0)'], [0.12, 'rgba(88,168,236,.55)'], [0.34, 'rgba(98,178,238,.95)'], [0.62, '#93cdf0'], [0.78, '#c3e4ee'], [0.9, '#eef0cc']]) g.addColorStop(k, q); x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) soft(r() * W, H * (0.12 + r() * 0.5), 60 + r() * 160, 14 + r() * 34, r() < 0.55 ? '#3f8fe0' : '#ffffff', 0.13); for (let i = 0; i < 17; i++) { const cx = (i + r() * 0.7) / 17 * W, cy = H * (0.3 + r() * 0.36), s = 60 + r() * 90; for (let k = 0; k < 18; k++) { const u = (r() - 0.5) * 2, h = 1 - u * u * 0.8; soft(cx + u * s * 1.0, cy - r() * s * 0.62 * h, s * (0.2 + r() * 0.24) * (0.6 + 0.4 * h), s * (0.3 + r() * 0.4) * (0.6 + 0.4 * h), '#ffffff', 0.62); } for (let k = 0; k < 6; k++) soft(cx + (r() - 0.5) * s * 1.7, cy + s * 0.24, s * 0.4, s * 0.13, '#8fbce6', 0.5); }
    }
    ridge(120, 40, 5, '#a9c7e0', '#cfe0dc'); ridge(86, 34, 9, '#c3d98a', '#e6e27c');
    // her orange hill, a long soft hump with a violet shadow, and the yellow field before it
    for (const [d, w, h, col] of [[14, 560, 176, '#d8874a'], [-16, 420, 118, '#e2a066'], [44, 360, 120, '#cf8a5c']]) { const cx = U(d), hump = (k) => { x.beginPath(); x.moveTo(cx - w, H); x.bezierCurveTo(cx - w * 0.55, H - 10, cx - w * 0.42, H - h - k, cx, H - h - k); x.bezierCurveTo(cx + w * 0.4, H - h - k, cx + w * 0.6, H - 14, cx + w, H); x.closePath(); x.fill(); }; for (let k = 5; k >= 0; k--) { x.fillStyle = hex(col, k ? 0.22 : 1); hump(k * 2.2); } }
    soft(U(14) + 120, H - 120, 330, 80, '#f0b070', 0.55); soft(U(14) - 190, H - 90, 260, 90, '#9a6a86', 0.4); soft(U(-2), H - 60, 420, 60, '#f0a860', 0.5);
    const g = x.createLinearGradient(0, H - 74, 0, H); g.addColorStop(0, 'rgba(246,226,96,0)'); g.addColorStop(0.35, 'rgba(246,228,110,.95)'); g.addColorStop(1, '#f8eb92'); x.fillStyle = g; x.fillRect(0, H - 74, W, 74); soft(U(-34), H - 40, 420, 90, '#f3b6b0', 0.75); soft(U(-30), H - 70, 300, 60, '#f6cfc0', 0.6);
    for (let i = 0; i < 90; i++) { const u = r() * W, dn = Math.abs(((0.5 - u / W) * 360)); if (dn < 24) continue; const s = 16 + r() * 26, y = H - 22 - r() * 30; x.fillStyle = ['#4f9a46', '#6fb04a', '#3f8a58', '#86bd52'][i % 4]; x.beginPath(); for (let k = 0; k <= 20; k++) { const a = Math.PI + k / 20 * Math.PI, q = s * (1 + 0.13 * Math.abs(Math.sin(k * 0.95))); x.lineTo(u + Math.cos(a) * q, y + Math.sin(a) * q * 0.86); } x.closePath(); x.fill(); x.strokeStyle = 'rgba(28,20,30,.55)'; x.lineWidth = 2; x.stroke(); }
    const tex = picture(c); tex.wrapS = 1000; const cy = new CylinderGeometry(168, 168, H / 8, 64, 1, true, 0, TAU); cy.translate(0, H / 16 - 2, 0); const m = new Mesh(cy, new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: BackSide, fog: false })); m.renderOrder = -60; this.group.add(m); this.pano = m;
  }

  // ── her page ──
  _page() {
    const w = new Wood(); this.A = w.trunk({ x: 0, z: 0, h: 52, r: 2.0, top: 0.36, seed: 3, lean: 0.3, m: 40, roots: 5, line: 0.17, dim: (y) => 1 - 0.3 * smooth(clamp01((y - 7) / 4)) * smooth(clamp01((21 - y) / 4)) - 0.35 * smooth(clamp01((y - 38) / 6)) }); this.B = w.trunk({ x: 11.2, z: -0.3, h: 12, r: 0.86, top: 0.6, seed: 8, lean: 0.12, m: 24, roots: 4, line: 0.13 });
    w.limb([V(0.7, 5.9, 0.4), V(1.8, 6.4, 0.95), V(2.9, 6.95, 1.15)], 0.32, 0.08, { seed: 2, of: this.A }); w.limb([V(10.9, 5.9, 0.0), V(10.2, 6.25, 0.5), V(9.4, 6.75, 0.75)], 0.22, 0.06, { seed: 3, of: this.B });     // where the hammock is tied
    const arm = this.arm = {}; arm.boy = w.limb([V(-0.5, 7.2, 0.3), V(-2.9, 8.05, 1.65), V(-5.0, 8.3, 2.35), V(-6.6, 8.7, 2.5)], 0.42, 0.07, { seed: 4, of: this.A }); arm.red = w.limb([V(0.5, 8.3, 0.3), V(2.6, 9.15, 1.5), V(4.2, 9.3, 2.0), V(5.4, 9.75, 2.0)], 0.36, 0.06, { seed: 5, of: this.A });                   // the boy's branch, the red bird's
    arm.yellow = w.limb([V(11.0, 7.4, -0.1), V(9.2, 8.65, 1.5), V(7.6, 8.95, 2.2), V(6.4, 9.35, 2.4)], 0.26, 0.05, { seed: 6, of: this.B }); arm.sea = w.limb([V(11.4, 6.6, -0.1), V(13.0, 7.6, 1.3), V(14.4, 7.95, 1.9), V(15.7, 8.5, 2.0)], 0.27, 0.05, { seed: 7, of: this.B });             // the bags' branches
    arm.girl = w.limb([V(11.2, 9.6, 0.2), V(10.6, 10.5, 2.0), V(9.4, 10.9, 3.0), V(7.9, 11.4, 3.2)], 0.25, 0.06, { seed: 9, of: this.B });                                                                                                        // the girl's
    arm.cat = w.limb([V(-0.3, 10.8, 0.4), V(-2.2, 11.9, 2.4), V(-4.8, 12.2, 3.1), V(-7.6, 12.8, 2.9)], 0.52, 0.12, { seed: 10, of: this.A });                                                                                                      // broad enough for a cat
    w.limb([V(0.2, 15.8, 0.8), V(1.2, 16.9, 2.4), V(2.3, 17.3, 3.3), V(3.1, 17.9, 3.5)], 0.26, 0.06, { seed: 11, of: this.A }); w.limb([V(12.4, 12.0, 0.6), V(13.2, 12.8, 2.0), V(14.0, 13.0, 2.9), V(14.8, 13.5, 3.0)], 0.2, 0.05, { seed: 12, of: this.B }); w.limb([V(-6.0, 14.4, 0.4), V(-7.6, 15.0, 1.6), V(-8.8, 15.2, 2.4), V(-9.8, 15.8, 2.5)], 0.22, 0.05, { seed: 13, of: this.A });       // three with nests
    this.group.add(w.meshes(this.mats));
    const hide = (p, n) => n.z < -0.2 && n.y < 0.45 && p.y < 16;                                     // (from behind one only ever looks down on them)
    this.crownA = this.foliage([[-5.4, 11.7, -1.6, 4.6, 3.3, 3.2], [-8.6, 13.6, -2.4, 3.6, 3.0, 3.0], [-0.6, 14.2, -3.0, 5.0, 4.2, 3.2], [4.2, 13.3, -1.7, 3.9, 3.0, 2.9], [-3.6, 16.6, -0.9, 4.4, 3.0, 3.4], [2.8, 17.2, -0.8, 3.9, 2.7, 3.2], [-8.0, 16.8, -1.6, 3.0, 2.4, 2.8]], { c: 'dark', seed: 2, leaf: 0.66, hide });
    this.crownB = this.foliage([[11.2, 12.0, -0.8, 4.1, 3.7, 3.5], [8.0, 11.2, -0.7, 2.7, 2.4, 2.5], [14.6, 11.3, -0.6, 2.8, 2.5, 2.5], [9.4, 14.2, -0.8, 2.6, 2.2, 2.4], [13.2, 14.4, -0.9, 2.6, 2.2, 2.4], [11.0, 9.4, 0.0, 2.5, 1.6, 2.2]], { c: 'light', seed: 5, leaf: 0.6, hide });
    this.group.add(ladder(V(-3.4, 0.1, 5.0), V(-3.0, 7.9, 2.35), '#c8553c'));
    // what hangs in them
    this.hammock = this.add(new Hammock({ a: V(2.55, 6.86, 1.1), b: V(9.65, 6.62, 0.72), sag: 1.95, w: 0.92, fine: true, seed: 1 }));
    this.bags = { adventures: new Bag({ at: V(7.5, 9.08, 2.22), c: '#f3c43a', ink: '#c8351f', title: 'adventures', lang: this.lang, seed: 3, size: 1.18, tilt: 0.22 }), sea: new Bag({ at: V(14.1, 8.0, 1.8), c: '#e2392c', ink: INK, title: 'sea', lang: this.lang, seed: 5, size: 1.24, tilt: 0.05 }), animals: new Bag({ at: V(3.7, 9.3, 1.88), c: '#4fa8c4', ink: '#fff6dc', title: 'animals', lang: this.lang, seed: 8, size: 1.12, tilt: 0.1 }) };
    for (const k in this.bags) this.add(this.bags[k]); this.books = this.add(new BookFlock(this.tier.name === 'low' ? 9 : 15)); this.nests = [[2.35, 17.62, 3.3, 5], [14.05, 13.3, 2.85, 6], [-8.8, 15.5, 2.4, 7]].map((q) => { const m = nest(q[0], q[1], q[2], 0.92, q[3]); this.group.add(m); return { mesh: m, at: V(q[0], q[1] + 0.02, q[2]) }; });
    // sunlight that comes through, and what floats in it
    const cam = this.show.cam.cam; for (const [a, b, wa, wb, p] of [[V(-9, 21, 4), V(-1.4, 1.0, 3.2), 1.0, 3.0, 0.3], [V(-1, 20, 6), V(5.4, 1.0, 1.8), 0.9, 2.6, 0.26], [V(3.6, 21, 5), V(10.2, 0.6, 2.6), 0.8, 2.4, 0.2]]) this.beams.push(this.add(new Beam({ a, b, wa, wb, cam, color: '#fff0b8', power: p, end: 0.6 }))); for (const q of this.beams) q.p0 = q.power.value;
    this.motes = this.add(new Fireflies({ n: 46, box: [-7, 1.2, 0.5, 15, 12, 5.5], size: 0.055, color: '#fff4c2', tame: 0.12, seed: 8 }));
    { // paper lanterns between the two trees; nobody notices them until the evening (this.dusk)
      const pts = [], n = 9, A = V(1.55, 8.9, 0.75), B = V(10.5, 8.5, 0.35); for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push(V(lerp(A.x, B.x, t), lerp(A.y, B.y, t) - Math.sin(Math.PI * t) * 0.75, lerp(A.z, B.z, t))); } const cu = new CatmullRomCurve3(pts); this.group.add(solid([[new TubeGeometry(cu, 40, 0.014, 4), '#3a2a34', null], ...Array.from({ length: n }, (_, i) => { const q = cu.getPointAt((i + 0.6) / (n + 0.2)); return [new CylinderGeometry(0.075, 0.075, 0.035, 8), '#4a3048', at(q.x, q.y - 0.07, q.z)]; })], { grain: 0.2 }));
      const g = new SphereGeometry(1, 16, 11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.05 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 12); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 1.14, p.getZ(i) * k); } g.computeVertexNormals(); const u = this.u.uLamps = { value: 0 }, L = this.lamps = new InstancedMesh(g, paper({ grain: 0.8, thin: 0.4, wrap: 0.5, key: 'glamp', uniforms: { uLamps: u }, vert: { pars: 'uniform float uLamps; varying float vOn;', begin: '\n#ifdef USE_INSTANCING\n vOn = smoothstep(0.0, 1.0, uLamps * 10.0 - instanceMatrix[3].x + 1.0);\n#endif' }, frag: { pars: 'varying float vOn;', end: 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(2.7, 2.0, 1.25) * (0.75 + 0.5 * saturate(dot(normalize(vViewPosition), normal))), vOn);' } }), n), M = new Matrix4(), C = new Color(), cs = ['#ffcf5a', '#ff8f6a', '#ffe08a', '#ff9fb8', '#bfe3a0']; for (let i = 0; i < n; i++) { const q = cu.getPointAt((i + 0.6) / (n + 0.2)), s = 0.2 + (i % 3) * 0.025; L.setMatrixAt(i, M.makeScale(s, s, s).setPosition(q.x, q.y - 0.08 - s * 1.12, q.z)); L.setColorAt(i, C.set(cs[i % 5])); } L.castShadow = true; this.group.add(L);
      this.glow = [V(3.6, 7.8, 1.3), V(8.4, 7.7, 1.1)].map((pos) => this.show.sky.lamp({ pos, color: '#ffb858', power: 16, reach: 9, want: 0 }));
    }
    // places to sit
    for (const [id, a, x, yaw] of [['boy', 'boy', -5.9, 0.35], ['red', 'red', 5.05, -2.6], ['twigB', 'yellow', 6.62, -0.4], ['twigR', 'sea', 15.35, -2.7], ['girl', 'girl', 8.3, -0.5], ['cats', 'cat', -6.9, 0.2]]) this.perch(id, arm[a].sit(x), yaw); this.perch('stubA', 2.85, 7.02, 1.15, 0.2); this.perch('high', 2.95, 17.9, 3.48, -2.6); this.perch('east', 14.7, 13.52, 2.98, -2.7); this.perch('west', -9.6, 15.76, 2.5, 0.3);
    this.scarf = this.add(new Scarf(this.A, { from: { a: 0.75 - TAU, y: 1.0 } }));
  }
  // the readers of the picture, and the people at the foot of the tree
  _people() {
    const skin = '#ffdcc2', S = this.sailor = new Doll('sailor', { size: SIZE * 0.92, look: { shoes: skin, legs: '#4c78b8' } }); for (const n of ['L', 'R']) { const f = S.leg[n].ft; for (let i = 0; i < 5; i++) { const t = new Mesh(new IcosahedronGeometry(0.021 - i * 0.0018, 1), f.material); t.position.set((i - 2) * 0.03 * (n === 'L' ? 1 : -1) + 0.0, 0.008 + (i === 0 ? 0.006 : 0), 0.082 - Math.abs(i - 1.2) * 0.008); f.add(t); } }          // (barefoot, with toes)
    const few = { cast: this.tier.name === 'high' ? 99 : 4 }; thrifty(S, few); this.hammock.lay(S, { u: 0.41, up: 0.5, tilt: 0.7 }); S.legs = { L: -0.42, R: -0.24 }; this.things.push(S); S.book = this.add(new Held(S, { c: '#5f8a4c', lie: true }), S.group);
    const F = this.flame = thrifty(new Doll('flame', { size: SIZE, pose: 'sit' }), few); F.dangle = true; F.place(-4.35, 8.42, 2.28, 0.28); this.group.add(F.group); this.things.push(F); F.book = this.add(new Held(F, { c: '#3f9a55' }), F.group); const G1 = this.girl = thrifty(new Doll('braid', { size: SIZE, pose: 'sit', look: { dress: ['#7a5ac0', 'dots', '#e8d9ff'] } }), few); G1.dangle = true; G1.place(9.55, 11.02, 3.0, -0.12); this.group.add(G1.group); this.things.push(G1); G1.book = this.add(new Held(G1, { c: '#d8574a' }), G1.group);
    const book = (d) => d.group.localToWorld(V(0, 0.4, 0.42)); F.group.updateMatrixWorld(true); G1.group.updateMatrixWorld(true); F.down = book(F); G1.down = book(G1); F.look = F.down; G1.look = G1.down;                        // (what a reader looks at)
    const foot = this.foot = new Group(); this.group.add(foot); const put = (k, x, z, yaw, o) => { const d = thrifty(new Doll(k, Object.assign({ size: SIZE }, o || {})), few); d.place(x, 0, z, yaw); foot.add(d.group); this.things.push(d); return d; };
    this.rose = put('rose', 2.7, 5.4, -0.5); const ca = -0.72, cr = this.A.R(0.7, ca) + 0.2; this.curly = put('curly', Math.sin(ca) * cr, Math.cos(ca) * cr, ca + Math.PI, { seed: 4 }); this.curly.arms.L = this.curly.arms.R = 'hug'; this.nan = put('grandma', 5.0, 5.7, -0.75, { pose: 'sit' });
    const yarn = [[new CylinderGeometry(0.52, 0.42, 0.62, 16), '#b98a4c', at(4.05, 0.31, 6.3)], [new CylinderGeometry(0.56, 0.56, 0.1, 16), '#d0a662', at(4.05, 0.62, 6.3)], [new CylinderGeometry(0.4, 0.44, 0.52, 14), '#c9833f', at(5.0, 0.24, 5.68)]], bc = ['#e2453a', '#f6b92f', '#3f7fd0', '#54a85a', '#fff3dc']; for (let i = 0; i < 7; i++) yarn.push([new IcosahedronGeometry(0.24, 2), bc[i % 5], at(4.05 + Math.cos(i * 0.9) * 0.26 * (i ? 1 : 0), 0.78 + (i % 2) * 0.1, 6.3 + Math.sin(i * 0.9) * 0.26 * (i ? 1 : 0))]); const box = solid(yarn); foot.add(box); this.nan.pos.y = 0.42;
  }

  // ── and on it goes ── up from the picture: clouds of leaves round the trunk, the great crown, the topmost twig
  _high() {
    const r = rng(17), w = new Wood(), pads = this.pads = [], balls = []; for (let i = 0; i < 9; i++) { const y = 22 + i * 2.2, a = 0.75 + i * 2.4, q = 4.1 + r() * 0.5, R = 2.0 + r() * 0.5, x = Math.sin(a) * q, z = Math.cos(a) * q; pads.push({ a, y, r: q + R }); balls.push([x, y, z, R, R * 0.52, R]); balls.push([x + Math.cos(a) * 1.2, y - 0.3, z - Math.sin(a) * 1.2, R * 0.66, R * 0.4, R * 0.66]); balls.push([x - Math.cos(a) * 1.3, y + 0.2, z + Math.sin(a) * 1.3, R * 0.55, R * 0.36, R * 0.55]); w.limb([V(Math.sin(a) * 0.4, y - 2.4, Math.cos(a) * 0.4), V(Math.sin(a) * 2.1, y - 1.3, Math.cos(a) * 2.1), V(x * 0.98, y - 0.4, z * 0.98)], 0.4, 0.12, { seed: 20 + i, of: this.A }); }
    this.padsF = this.foliage(balls, { c: 'mid', seed: 21, leaf: 0.64, cover: 2.4 });
    const top = [[0, 47.4, 0, 8.4, 5.8, 8.4]]; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r() * 0.3, q = 7.2 + r() * 0.9; top.push([Math.sin(a) * q, 45 + r() * 1.7, Math.cos(a) * q, 4.6, 3.4 + r() * 0.6, 4.6]); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4; top.push([Math.sin(a) * 4.5, 50.4 + r() * 0.7, Math.cos(a) * 4.5, 3.8, 2.6, 3.8]); }
    this.crownT = this.foliage(top, { c: 'mid', seed: 31, leaf: 0.95, cover: 2.2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; w.limb([V(Math.sin(a) * 0.3, 36.8 + i * 0.5, Math.cos(a) * 0.3), V(Math.sin(a) * 3.2, 40.0 + i * 0.4, Math.cos(a) * 3.2), V(Math.sin(a) * 6.6, 43.2 + i * 0.3, Math.cos(a) * 6.6)], 0.5, 0.18, { seed: 40 + i, of: this.A }); }
    w.limb([V(0, 50, 0), V(0.05, 53, 0), V(0.18, 54.9, 0)], 0.24, 0.06, { seed: 50, line: 0.032 }); w.limb([V(0.05, 53.0, 0), V(-0.5, 53.8, 0.1), V(-0.8, 54.3, 0.15)], 0.1, 0.03, { seed: 51, line: 0.028 }); this.group.add(w.meshes(this.mats)); this.perch('top', 0.18, 54.95, 0, -0.5);
    // blossom: closed until the tree is happy; it opens from the top down (this.bloom 0 … 1)
    const p = [], c = [], put = (a, k) => { const q = 0.5, ca = (e, s) => [Math.cos(a + e) * s, Math.sin(a + e) * s]; const A = ca(-q, 0.78), B0 = ca(0, 1.06), C = ca(q, 0.78); p.push(0, 0, 0.05, A[0], A[1], 0.17, B0[0], B0[1], 0.2, 0, 0, 0.05, B0[0], B0[1], 0.2, C[0], C[1], 0.17); for (let i = 0; i < 6; i++) c.push(...(i % 3 ? [1, 1, 1] : [0.95, 0.5, 0.62])); }; for (let i = 0; i < 5; i++) put(i / 5 * TAU); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU; p.push(0, 0, 0.16, Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.1, Math.cos(b) * 0.24, Math.sin(b) * 0.24, 0.1); for (let k = 0; k < 3; k++) c.push(1.1, 0.8, 0.2); }
    const fg = new BufferGeometry(); fg.setAttribute('position', new Float32BufferAttribute(p, 3)); fg.setAttribute('color', new Float32BufferAttribute(c, 3)); fg.computeVertexNormals(); const pick = [...this.crownT.spots.filter((s) => s[4] > -0.3 && r() < 0.075), ...this.padsF.spots.filter((s) => s[4] > 0 && r() < 0.05), ...this.crownA.spots.filter((s) => s[4] > -0.1 && s[2] > -3 && r() < 0.03)], F = this.blossom = new InstancedMesh(fg, paper({ vertexColors: true, side: DoubleSide, grain: 0.4, thin: 0.45, wrap: 0.5, key: 'gbloom', uniforms: { uBloom: this.u.uBloom }, vert: { pars: 'uniform float uBloom;', begin: '\n#ifdef USE_INSTANCING\n float bd = clamp((uBloom * 62.0 - (55.0 - instanceMatrix[3].y)) * 0.22 + fract(instanceMatrix[3].x * 7.7) * 0.5 - 0.5, 0.0, 1.0); transformed *= bd * (1.0 + 0.5 * sin(3.14159 * bd));\n#endif' } }), pick.length), M = new Matrix4(), Q = new Quaternion(), N = V(0, 0, 0), C = new Color(), Z1 = V(0, 0, 1);
    pick.forEach((s, i) => { N.set(s[3], s[4], s[5]); Q.setFromUnitVectors(Z1, N); const big = s[1] > 40 ? 1.5 : 1; M.compose(V(s[0], s[1], s[2]).addScaledVector(N, 0.3 * big), Q, V(1, 1, 1).multiplyScalar((0.2 + r() * 0.1) * big)); F.setMatrixAt(i, M); F.setColorAt(i, C.set(['#ffc2d9', '#ffffff', '#ffd9e8', '#ff9fc4'][i % 4])); }); F.computeBoundingSphere(); this.group.add(F); this.bloom = 0;
  }

  // ── the great tree street ── two rows of old trees along a bend; the way down from the top leads through it (`rail`)
  _avenue() {
    const beams = this.beams.length;
    const g = this.street = new Group(); this.group.add(g); this.rail = new CatmullRomCurve3([[0.2, 55.2, 0], [1.2, 55.4, -6], [6, 50, -17], [17, 38, -29], [32, 25.5, -33], [44.5, 15.5, -24], [50, 9.6, -8], [47, 7.4, 8], [36, 7.0, 18], [23, 6.9, 16.5], [13, 6.5, 9.5], [7.8, 6.1, 5.2]].map((q) => V(...q)), false, 'centripetal'); this.rail.arcLengthDivisions = 400; const L = this.railL = this.rail.getLength();
    const w = new Wood(), balls = [[], [], [], []], r = rng(29), P = V(0, 0, 0), T = V(0, 0, 0), trees = this.old = [], N = 7; for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
      const u = (61 + i * 9.6 + (s > 0 ? 4.4 : 0)) / L; this.rail.getPointAt(u, P); this.rail.getTangentAt(u, T); const l = Math.hypot(T.x, T.z), nx = -T.z / l * s, nz = T.x / l * s, off = 5.5 + r() * 0.8, x = P.x + nx * off, z = P.z + nz * off, R = 1.05 + r() * 0.45, y = Math.max(16.5, P.y + 8), t = w.trunk({ x, z, h: y + 6, r: R, top: 0.55, seed: 60 + i * 2 + (s > 0 ? 1 : 0), m: 16, step: 1.7, line: 0.13, lean: 0.2 }), tie = V(P.x + nx * 3.0, P.y - 0.1 + (r() - 0.5) * 0.7, P.z + nz * 3.0); trees.push({ x, z, r: R, s, i, u, tie });
      w.limb([V(x - nx * R * 0.3, tie.y - 0.9, z - nz * R * 0.3), V(x - nx * 1.6, tie.y - 0.35, z - nz * 1.6), V(tie.x - nx * 0.25, tie.y + 0.05, tie.z - nz * 0.25)], 0.24, 0.07, { seed: 100 + i, of: t, m: 7, n: 7 }); const B0 = balls[i >> 1], k = 4.0 + r() * 1.1; B0.push([x, y + 5, z, k + 0.6, 4.1, k + 0.6]); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + r(); B0.push([x + Math.cos(a) * 3.2, y + 2.4 + r() * 1.8, z + Math.sin(a) * 3.2, 3.0 + r() * 0.8, 2.4, 3.0 + r() * 0.8]); }
      w.limb([V(x, y - 4.2, z), V(x - nx * 2, y - 2.4, z - nz * 2), V(x - nx * 4.2, y - 0.9, z - nz * 4.2)], 0.32, 0.1, { seed: 90 + i, of: t, m: 7, n: 7 });
    }
    g.add(w.meshes(this.mats)); balls.forEach((b, i) => this.foliage(b, { c: i > 1 ? 'light' : 'olive', seed: 70 + i, leaf: 1.2, cover: 1.7, far: true, to: g }));
    // hammocks from branch to branch on both sides, just under the eye of whoever flies by: people love to sleep there
    const looks = [['#fff6e2', '#e2553c'], ['#ffffff', '#4f9a5a'], ['#fff0b8', '#ef8a3a'], ['#fbfbff', '#5f8fd6'], ['#ffe9f0', '#c05a94'], ['#fffbe8', '#8a6ac0'], ['#ffffff', '#e2a52c'], ['#eafaf0', '#2f9a8a']], naps = ['#e87f5a', '#5f8fd6', '#f2c13c', '#8a6ac0', '#54a85a', '#ef9fc0', '#4fa8c4', '#d8574a'], hair = ['#7a4a2c', '#ef7426', '#2b2030', '#f3cf62', '#dfe0ea', '#5f3f2c', '#2a1a1c', '#c9763f'], tan = ['#ffd9bf', '#a86c48', '#f1c39c', '#ffe0cc']; this.naps = []; let k = 0;
    for (const s of [-1, 1]) { const row = trees.filter((t) => t.s === s); for (let i = 0; i + 1 < row.length; i++) { if (i === (s < 0 ? 4 : 2)) continue; const h = new Hammock({ a: row[i].tie, b: row[i + 1].tie, sag: 1.35, w: 0.95, look: looks[k % 8], nap: naps[k % 8], hair: hair[(k * 3) % 8], skin: tan[k % 4], seed: k + 3 }); this.add(h, g); this.naps.push(h); k++; } }
    for (const u of [0.47, 0.56, 0.655]) { this.rail.getPointAt(u, P); this.beams.push(this.add(new Beam({ a: V(P.x - 6, P.y + 15, P.z + 5), b: V(P.x + 2, 0.4, P.z - 1), wa: 1.4, wb: 4.2, cam: this.show.cam.cam, color: '#fff0b8', power: 0.34, end: 0.6 }), g)); }
    // strings of paper flags over the way, the yellow path under it, grass on both sides
    const fl = [], fc = ['#e2453a', '#f6b92f', '#3f7fd0', '#fff3dc', '#54a85a', '#ef7a3a']; for (let i = 0; i < 6; i++) { const a = trees[i * 2], b = trees[i * 2 + 1]; this.rail.getPointAt((a.u + b.u) / 2, P); const y = P.y + 4.2, A = V(a.x, y + 1.4, a.z), Z = V(b.x, y + 1.4, b.z), pts = []; for (let j = 0; j <= 12; j++) { const t = j / 12; pts.push(V(lerp(A.x, Z.x, t), lerp(A.y, Z.y, t) - Math.sin(Math.PI * t) * 1.2, lerp(A.z, Z.z, t))); } const cu = new CatmullRomCurve3(pts), yaw = Math.atan2(-(Z.z - A.z), Z.x - A.x); for (let j = 0; j < 14; j++) { const q = cu.getPointAt((j + 0.5) / 14), tri = new BufferGeometry(); tri.setAttribute('position', new Float32BufferAttribute([-0.3, 0, 0, 0, -0.62, 0.04, 0.3, 0, 0], 3)); tri.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); fl.push([tri, fc[(i + j) % 6], at(q.x, q.y, q.z, 0, yaw, 0)]); } for (let j = 0; j < 12; j++) { const q = pts[j], e = pts[j + 1], m = q.clone().add(e).multiplyScalar(0.5), len = q.distanceTo(e), c = new CylinderGeometry(0.02, 0.02, len, 4); c.applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), e.clone().sub(q).normalize())); c.translate(m.x, m.y, m.z); fl.push([c, '#4a3a4a', null]); } }
    g.add(solid(fl, { side: DoubleSide, thin: 0.5 }));
    { const p = [], uv = [], ix = [], n = 70; for (let i = 0; i <= n; i++) { const u = lerp(0.3, 0.985, i / n); this.rail.getPointAt(u, P); this.rail.getTangentAt(u, T); const l = Math.hypot(T.x, T.z), hw = 1.9 + 0.3 * Math.sin(i); for (const s of [-1, 1]) { p.push(P.x - T.z / l * s * hw, 0.012, P.z + T.x / l * s * hw); uv.push(s * 0.5 + 0.5, i / 7); } if (i < n) { const c = i * 2; ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } } const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(p, 3)); q.setAttribute('normal', new Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); q.setIndex(ix); const pen = new Pen(4, 4, 64, 3), e = pen.r; for (let i = 0; i < 80; i++) pen.spray(0.8 + e() * 2.4, e() * 4, 0.5 + e() * 0.4, e() < 0.7 ? '#f0de5a' : '#e2c94e', 0.45); const tex = pen.texture(); tex.wrapT = 1000; const m = new Mesh(q, paper({ map: tex, transparent: true, depthWrite: false, grain: 1, rim: 0 })); m.renderOrder = -19; m.receiveShadow = true; g.add(m); }
    const lawn = new Lawn({ x0: 27, x1: 61, z0: -32, z1: 26, n: 5200, tier: this.tier, look: this.day, flowers: 160, h: 0.75, w: 0.1, seed: 9 }); lawn.soil.visible = false; g.add(lawn.group); for (const q of this.beams.slice(beams)) q.p0 = q.power.value;
  }

  // ── the town ── nothing but trees as far as one can see, a few roofs among them
  _town() {
    const g = this.town = new Group(); this.group.add(g); const r = rng(53), houses = [[-30, 34, '#f2a9cf', '#c4553d', 7], [-15, 44, '#7ba4e6', '#f1f3fb', 9], [16, 46, '#f3d98a', '#a34a3c', 11], [31, 37, '#9cd0b4', '#d98a3f', 13], [-46, 22, '#f5a77e', '#5f6cb0', 15]]; this.houses = [...houses, [31, 33.4, '#f7c6a0', '#5f8fb8', 14, Math.PI], [16, 42.4, '#9cc46a', '#a34a6c', 12, Math.PI], [61, 13, '#f5b0d0', '#c4553d', 18, -1.9], [60, -20, '#8fd0c4', '#d0613f', 20, -1.3]].map(([x, z, wall, roof, seed, rot]) => { const h = new House({ x, z, rot, w: 5, h: 6 + (seed % 3), d: 3.4, wall, roof: { kind: seed % 4 === 3 ? 'side' : 'front', h: 2.4, color: roof }, rows: [{ y: 1.1, n: 2, w: 1.1, h: 1.35 }, { y: 3.4, n: 2, w: 1.15, h: 1.4 }], lit: [0, 1, 1, 0], door: { x: 0, color: '#8a4a34', h: 1.4 }, seed, chimney: 1.2, far: true, px: 40 }); g.add(h.group); return h; });
    const crown = []; for (const [x, y, z, s] of [[0, 1.0, 0, 1], [0.72, 0.72, 0.2, 0.62], [-0.66, 0.8, 0.3, 0.6], [0.1, 0.74, -0.7, 0.62], [-0.2, 1.5, 0.05, 0.62], [0.3, 0.62, 0.72, 0.56]]) { const q = new IcosahedronGeometry(1, s === 1 ? 2 : 1); q.applyMatrix4(new Matrix4().makeScale(s, s * 0.82, s).setPosition(x, y, z)); q.deleteAttribute('uv'); const n = q.attributes.position.count, c = []; for (let i = 0; i < n; i++) { const k = lerp(0.45, 1.12, smooth(clamp01((q.attributes.position.getY(i) - 0.1) / 1.7))); c.push(k, k, k * 0.9); } q.setAttribute('color', new Float32BufferAttribute(c, 3)); crown.push(q); }
    const tr = new CylinderGeometry(0.1, 0.17, 2.2, 7).toNonIndexed(); tr.translate(0, -0.9, 0); tr.deleteAttribute('uv'); { const n = tr.attributes.position.count, c = []; for (let i = 0; i < n; i++) c.push(1.1, 0.42, 0.3); tr.setAttribute('color', new Float32BufferAttribute(c, 3)); } const geo = mergeGeometries([...crown, tr]);
    const leafy = paper({ vertexColors: true, grain: 0.6, wrap: 0.5, rim: 0, key: 'gfar', uniforms: { uLeaf: { value: leafSheet() } }, frag: { pars: 'uniform sampler2D uLeaf;', color: 'vec3 na = abs(vONor); vec2 lq = (na.y > na.x && na.y > na.z ? vOPos.xz : na.x > na.z ? vOPos.zy : vOPos.xy) * 4.7; vec4 l1 = texture2D(uLeaf, lq), l2 = texture2D(uLeaf, lq * 0.77 + 0.31); diffuseColor.rgb *= 0.74 + 0.2 * l1.a * (0.5 + l1.r) + 0.2 * l2.a * (0.3 + l2.r) - 0.12 * l1.g;' } }), line = paper({ color: INK, grain: 0, rim: 0, side: BackSide, key: 'gfarl', vert: { begin: 'transformed += objectNormal * 0.045;' } });
    const spots = [[], [], [], []], keep = (x, z, d) => houses.every((h) => Math.hypot(h[0] - x, h[1] - z) > 4.5 + d) && !(Math.abs(x) < 11 && z > 12) && !(Math.abs(x + 2) < 26 && z > 60); let n = 0, guard = 0; const P = Array.from({ length: 60 }, (_, i) => this.rail.getPointAt(i / 59)); while (n < Math.round(150 * lerp(1, this.tier.grass, 0.4)) && guard++ < 4000) { const a = r() * TAU, d = 30 + 118 * Math.pow(r(), 0.75), x = Math.sin(a) * d, z = -Math.cos(a) * d, north = Math.abs(wrap(a)) < 0.42 && d < 112; if (north || !keep(x, z, 2)) continue; if (P.some((q) => Math.hypot(q.x - x, q.z - z) < 13)) continue; if (spots.flat().some((q) => Math.hypot(q[0] - x, q[1] - z) < 5.5)) continue; const s = d < 40 ? 3 + r() * 1.2 : 3.6 + r() * 2.6; spots[Math.floor(a / TAU * 4) % 4].push([x, z, s, r()]); n++; }
    const M = new Matrix4(), Q = new Quaternion(), C = new Color(), pal = ['#2f8a3e', '#4fae46', '#7fc64a', '#1f7450', '#a9d45a', '#3f9a5a', '#c9d85e'], Y = V(0, 1, 0); for (const S of spots) { if (!S.length) continue; const rich = this.tier.name === 'high', a = new InstancedMesh(geo, leafy, S.length), b = new InstancedMesh(geo, line, S.length); S.forEach((q, i) => { Q.setFromAxisAngle(Y, q[3] * 6.28); M.compose(V(q[0], q[2] * (1.45 + q[3] * 0.5), q[1]), Q, V(q[2], q[2] * (0.95 + q[3] * 0.2), q[2])); a.setMatrixAt(i, M); b.setMatrixAt(i, M); a.setColorAt(i, C.set(pal[Math.floor(q[3] * 6.99)])); }); a.computeBoundingSphere(); g.add(a); if (rich) { b.computeBoundingSphere(); g.add(b); } }
  }

  // ── the air ── see actors/bird.js, Pilot. In front of the page it is a flat sheet, above it a cylinder round the great tree that swells round leaves and crown
  _rho(a, y) { let r = 6; const c = (y - 46.4) / 8.8; if (c > -1.25 && c < 1.1) r = Math.max(r, 13.6 * Math.sqrt(Math.max(0, 1 - c * c)) + 0.4); if (y > 50) r = Math.max(1.2, lerp(r, 1.2, smooth(clamp01((y - 52.5) / 2.2)))); for (const p of this.pads) { const d = wrap(a - p.a) * 6 / 2.8, e = (y - p.y) / 1.6; r += Math.max(0, p.r + 1.0 - 6) * Math.exp(-d * d - e * e); } return r; }
  air(p, f) {
    const r = Math.hypot(p.x, p.z) || 0.01, up = smooth(clamp01((p.y - 17.5) / 3)), a = Math.atan2(p.x, p.z), t = clamp(p.x - 4.5, -14, 12) * 0.012;      // (the picture is a little curved, like a stage)
    f.n.set(lerp(Math.sin(t), p.x / r, up), 0, lerp(Math.cos(t), p.z / r, up)).normalize(); f.off = up * (r - this._rho(a, p.y)) + (1 - up) * (p.z - 5.1 + 0.7 * Math.exp(-Math.pow((p.x - 6) / 3.4, 2))); f.lo = lerp(0.9, 19.8, smooth(clamp01((2.6 - p.z) / 2)) * clamp01((p.y - 16.5) / 1.5)); f.hi = 55.6;
    f.wl = lerp(p.x + 11, 99, up); f.wr = lerp(16.5 - p.x, 99, up); f.swirl = -0.6 * up; f.lift = 0.5 * up; return f;                                      // (a warm draught winds up round the trunk)
  }
  // the way from p to g as it looks in the picture; round the trunk, not through it
  toward(p, g, out) { if (Math.min(p.y, g.y) > 18 || p.y > 20.5) { const a = Math.atan2(p.x, p.z), b = Math.atan2(g.x, g.z), r = Math.hypot(g.x, g.z), k = Math.hypot(p.x, p.z); out.x = r < 1.6 ? 0 : wrap(b - a) * Math.max(3, Math.min(k, 9)); } else out.x = g.x - p.x; out.y = g.y - p.y; return out; }

  // people and small things are left out of the picture when it is seen from far away
  small(on) { if (this._small === on) return; this._small = on; this.lawn.blades.visible = this.lawn.flowers.visible = on; for (const d of [this.flame, this.girl, this.sailor]) d.group.visible = on; for (const k in this.bags) this.bags[k].group.visible = on; for (const n of this.nests) n.mesh.visible = on; for (const q of this.naps || []) q.group.visible = on; }
  // evening in the grove (0 … 1): the painted land and sky take on its colour, the lanterns light up from left to right, pollen turns
  // into fireflies. (The sky's own hour, and with it the light, is changed by the scene.)
  dusk(k) { const c = this.pano.material.color, m = this.motes.mesh.material.uniforms, l = clamp01((k - 0.35) / 0.65); c.setRGB(lerp(1, 0.84, k), lerp(1, 0.46, k), lerp(1, 0.5, k)); for (const b of this.beams) b.power.value = b.p0 * (1 + Math.sin(Math.PI * k) * 1.2) * (1 - 0.75 * k); this.u.uLamps.value = l * 1.3; for (const q of this.glow) q.want = l; this.show.sky.expo = 1 - 0.17 * k; m.uSize.value = lerp(0.055, 0.13, k); m.uCol.value.set('#fff4c2').lerp(FLY, k); }
  say(lang) { this.lang = lang; for (const k in this.bags) this.bags[k].say(lang); }
  update(dt, t, wind) { for (const q of this.things) q.update(dt, t, wind); for (const w of this.u.uWake.value) w.w *= Math.exp(-dt * 1.5); this.u.uBloom.value = this.bloom; this.blossom.visible = this.bloom > 0.001; }
  // what is far above the picture is not drawn (its parts are large, and touch the picture's edge long before they can be seen)
  above(cam) { const c = cam.cur, top = c.at.y + c.dist * (Math.tan(c.fov * Math.PI / 360) - Math.sin(c.pitch) * 0.2) * 1.12; this.padsF.visible = top > 20; this.crownT.visible = top > 40; }
  // the bird is here: leaves near it flutter, and nothing may stand between it and the eye
  near(p, vel, cam, flying) {
    const h = this.u.uHole.value; _a.copy(p).sub(cam.position); const d = _a.length(); h.set(_a.x / d, _a.y / d, _a.z / d, flying ? d : 0);
    if (this._wp.distanceTo(p) > 0.8) { this._wp.copy(p); this._w = (this._w + 1) % 6; const q = this.u.uWake.value[this._w]; q.set(p.x, p.y, p.z, clamp01(vel.length() / 5)); }
  }
}
const _a = V(0, 0, 0), FLY = new Color('#ffd76a');
