// Magic cats — quilling, the craft of the garden of tales. Inese drew her last picture with a thin blue pen, all in spirals; here every
// one of those lines is a strip of paper standing on its edge and rolled up at the end. Trees, hair, clouds and houses are made of it, and so is
// whatever becomes of a line that somebody draws in the air (`DreamTree`): the drawing and the tree are the same thing.
//
// Everything is printed with four inks (`INKS`). A colour in here only says how much of them there is: [pen, blue, rose], the rest is white
// paper. And every piece has a birthday: a strip draws itself along its length and a card pops up when the clock of its mesh (`grow`) gets there.

import { Group, Mesh, InstancedMesh, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, BufferGeometry, Float32BufferAttribute, Color, Vector3, Vector4, Matrix4, Matrix3, LatheGeometry, Vector2, ShapeGeometry } from '../../vendor/three.min.js';
import { paper, shadowTwin, DoubleSide, U } from '../engine/shade.js';
import { cut, outline, blobPts, canvas, picture } from '../world/kit.js';
import { TALES } from '../tales.js';
import { rng, TAU, lerp, clamp, clamp01, smooth } from '../util.js';

const ink = (c) => ({ value: new Color(c) });
export const INKS = { uPaper: ink('#fbfdff'), uBlue: ink('#9fd6e4'), uPen: ink('#2a86ae'), uRose: ink('#f39fb1'), uShine: { value: 0 } };
export const NIGHT = { uPaper: ink('#2a62a8'), uBlue: ink('#1c4a90'), uPen: ink('#eaf6ff'), uRose: ink('#ff9db3'), uShine: { value: 0.35 } };      // the page turned over: white lines on blue
export const PEN = [1, 0, 0], BLUE = [0, 1, 0], ROSE = [0, 0, 1], WHITE = [0, 0, 0], SKY = [0, 0.45, 0], DEEP = [0.32, 0.68, 0];

const PRINT = {
  pars: 'uniform vec3 uPaper, uBlue, uPen, uRose; uniform float uShine; uniform vec2 uTooth; float gPen = 0.0;',
  color: `{ vec3 s = clamp(diffuseColor.rgb, 0.0, 1.0); float fr = max(1.0 - s.r, 1e-3), sh = clamp(diffuseColor.a, 0.5, 1.0); diffuseColor.a = 1.0;                // (clamped: a strip seen edge-on would extrapolate to black dots)
    vec3 a = abs(vONor); vec2 u = a.y > a.x && a.y > a.z ? vOPos.xz : a.x > a.z ? vOPos.zy : vOPos.xy; vec4 g = texture2D(uGrain, u * uTooth.x), g2 = texture2D(uGrain, u * uTooth.x * 0.137 + 0.31);
    vec3 c = mix(mix(uPaper, uBlue, clamp(s.g / fr, 0.0, 1.0)), uRose, clamp(s.b / fr, 0.0, 1.0)); c *= 1.0 + ((g.r - 0.5) * 0.24 + (g.g - 0.5) * 0.1 + (g2.g - 0.5) * 0.24) * uTooth.y;
    diffuseColor.rgb = mix(c, uPen * (0.86 + 0.28 * g.b), s.r) * sh; gPen = s.r; }`,
  end: 'outgoingLight += uPen * gPen * uShine;'
};
const HOT = { pars: PRINT.pars + ' varying float vAge; uniform float uHot;', color: PRINT.color, end: PRINT.end + ' { float h = (exp(-max(vAge, 0.0) * 1.5) + 0.13) * uHot; outgoingLight = mix(outgoingLight, vec3(1.0, 0.86, 0.52), min(1.0, h)) + vec3(1.0, 0.6, 0.18) * h * 1.3; }' };
// a clock for every piece (aB: when it is born and the point it grows from, aD: how long it takes; below zero: it pops up like a card), and the wind
const GROW = {
  wind: true, pars: 'attribute vec4 aB; attribute float aD; uniform float uGrow, uDroop; uniform vec4 uSway; varying float vAge;',
  begin: `vAge = uGrow - aB.x; { float k = clamp((uGrow - aB.x) / max(abs(aD), 1e-4), 0.0, 1.0); if (aD < 0.0) { float q = k - 1.0; k = k <= 0.0 ? 0.0 : 1.0 + 2.5 * q * q * q + 1.5 * q * q; }
    transformed = aB.yzw + (transformed - aB.yzw) * k; if (uDroop > 0.001) { float q = uDroop * uSway.x, f = q * max(transformed.y, 0.0), x = transformed.x; transformed.x = (1.0 - cos(f)) / q + x * cos(f); transformed.y = sin(f) / q - x * sin(f); } float h = max(transformed.y, 0.0) * uSway.x, t = uTime * (1.0 - uStill);
    transformed.x += h * h * (uSway.w + uSway.z * uWind.y * (sin(t * 0.8 + uSway.y) + 0.45 * sin(t * 1.9 + uSway.y * 2.0 + transformed.y * 1.6)));
    transformed.z += h * h * uSway.z * uWind.y * 0.5 * sin(t * 1.1 + uSway.y * 3.0); }`
};
export function printed(o) { o = o || {}; const inks = o.inks || INKS; return paper(Object.assign({ grain: 0, wrap: 0.36, rim: 0.12, key: 'print' + (o.map ? 'm' : 'v') + (o.vert ? 'g' : ''), vertexColors: !o.map, frag: o.vert ? HOT : PRINT }, o, { uniforms: Object.assign({ uTooth: { value: new Vector2(o.tooth || 0.42, o.rough === undefined ? 1 : o.rough) } }, inks, o.uniforms) })); }
// a drawing in separations: pure red is pen, green blue, blue rose (canvas → texture without any colour management)
export function plate(c) { const t = picture(c); t.colorSpace = ''; return t; }

// ── lines ──
export function flow(p, step) {                                // a smooth line through points, in even steps
  const at = (i) => p[clamp(i, 0, p.length - 1)], o = []; for (let i = 0; i + 1 < p.length; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n, u = t * t, v = u * t; o.push([0, 1, 2].map((q) => 0.5 * (2 * (b[q] || 0) + ((c[q] || 0) - (a[q] || 0)) * t + (2 * (a[q] || 0) - 5 * (b[q] || 0) + 4 * (c[q] || 0) - (d[q] || 0)) * u + (3 * (b[q] || 0) - (a[q] || 0) - 3 * (c[q] || 0) + (d[q] || 0)) * v))); } }
  o.push(p[p.length - 1]); return o;
}
// a line that goes on from (x, y) in direction a and rolls itself up. r: how wide, dir: +1 to its left, −1 to its right, lead: a straighter piece first
export function curl(x, y, a, o) {
  const r = o.r || 0.3, T = o.turns || 2, dir = o.dir || 1, lead = o.lead || 0, n = Math.max(6, Math.round(T * (o.seg || 13) * clamp(Math.sqrt(r / 0.4), 0.8, 2))), da = TAU * T / n, tail = o.tail || 0.1, z = o.z || 0, out = [[x, y, z]];
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, q = r * lerp(1, tail, Math.pow(t, 0.82)) + lead * Math.pow(Math.max(0, 1 - t * T * 2.6), 2); a += da * dir / 2; x += Math.cos(a) * q * da; y += Math.sin(a) * q * da; a += da * dir / 2; out.push([x, y, z]); }
  return out;
}
export const heading = (p, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
export const reach = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };

// ── the craft table ── strips, cards and rolled things are collected here and become one mesh
const N3 = new Matrix3(), V = new Vector3();
export class Quill {
  constructor(o) { this.p = []; this.n = []; this.c = []; this.b = []; this.d = []; this.M = null; this.flat = !!(o && o.flat); }                 // (flat: far away, where nobody sees the flanks of a strip)
  on(m) { this.M = m || null; if (m) this.N = new Matrix3().getNormalMatrix(m); return this; }                 // where the next pieces are glued
  _v(x, y, z, nx, ny, nz, c, s, born, ax, ay, az, sec) {
    if (this.M) { V.set(x, y, z).applyMatrix4(this.M); this.p.push(V.x, V.y, V.z); V.set(nx, ny, nz).applyMatrix3(this.N).normalize(); this.n.push(V.x, V.y, V.z); V.set(ax, ay, az).applyMatrix4(this.M); this.b.push(born, V.x, V.y, V.z); }
    else { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.b.push(born, ax, ay, az); }
    this.c.push(c[0], c[1], c[2], s); this.d.push(sec);
  }
  // path: [[x, y, z?], …] · {w: how thick (or (u) => …), d: how deep, z, pen: the edge that is seen, side: its flanks, from, sec: when it draws itself}
  strip(path, o) {
    o = o || {}; const n = path.length; if (n < 2) return this; const w = typeof o.w === 'function' ? o.w : () => (o.w || 0.03), D = o.d || 0.16, z0 = o.z || 0, pen = o.pen || PEN, side = o.side || BLUE, from = o.from || 0, sec = o.sec || 0, S = [0], nx = [], ny = []; let L = 0;
    for (let i = 1; i < n; i++) S.push(L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); L = L || 1;
    for (let i = 0; i < n; i++) { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; nx.push(-dy / l); ny.push(dx / l); }
    for (let i = 0; i + 1 < n; i++) {
      const j = i + 1, a = path[i], b = path[j], ha = w(S[i] / L) / 2, hb = w(S[j] / L) / 2, za = z0 + (a[2] || 0), zb = z0 + (b[2] || 0), born = from + sec * S[i] / L, dt = sec * (S[j] - S[i]) / L + 1e-3, X = (e, k, s) => (e ? b[0] + nx[j] * hb * s : a[0] + nx[i] * ha * s), Y = (e, k, s) => (e ? b[1] + ny[j] * hb * s : a[1] + ny[i] * ha * s), h = D / 2;
      const v = (e, s, f, m, c, q) => this._v(X(e, 0, s), Y(e, 0, s), (e ? zb : za) + (f ? h : -h), m * (e ? nx[j] : nx[i]), m * (e ? ny[j] : ny[i]), m ? 0 : 1, c, q, born, a[0], a[1], za, dt);
      const quad = (l) => { for (const k of [0, 1, 2, 0, 2, 3]) v(...l[k]); };
      quad([[0, -1, 1, 0, pen, 1], [1, -1, 1, 0, pen, 1], [1, 1, 1, 0, pen, 1], [0, 1, 1, 0, pen, 1]]); if (o.flat || this.flat) continue;                             // (flat: only the line itself)
      quad([[0, 1, 1, 1, side, 1], [1, 1, 1, 1, side, 1], [1, 1, 0, 1, side, 0.62], [0, 1, 0, 1, side, 0.62]]); quad([[1, -1, 1, -1, side, 1], [0, -1, 1, -1, side, 1], [0, -1, 0, -1, side, 0.62], [1, -1, 0, -1, side, 0.62]]);
    }
    return this;
  }
  // a card cut out of paper: pts or a Shape · {t: how thick, z: its back, x, y, face, rim, at: the point it pops up from, from, sec, thin: only its face, back: it is also seen from behind}
  card(shape, o) { o = o || {}; const s = Array.isArray(shape) ? outline(shape) : shape; return this.solid(o.thin ? new ShapeGeometry(s, 4).translate(0, 0, o.t || 0) : cut(s, o.t || 0.05, { curve: o.curve || 8 }), Object.assign({ rim: WHITE, x: 0, y: 0, z: 0, noBack: !o.back }, o)); }
  // any body at all, in one colour (rim: the colour of what does not look at us)
  solid(g, o) {
    const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal, face = o.face || WHITE, rim = o.rim || face, x = o.x || 0, y = o.y || 0, z = o.z || 0, at = o.at || [x, y, z], sec = -(o.sec || 1e-3), sh = o.shade;
    for (let i = 0; i < P.count; i++) { const nz = N.getZ(i); if (o.noBack && nz < -0.5) continue; const px = P.getX(i) + x, py = P.getY(i) + y, pz = P.getZ(i) + z; this._v(px, py, pz, N.getX(i), N.getY(i), nz, nz > 0.5 || !o.rim ? face : rim, sh ? sh(px, py, pz) : 1, o.from || 0, at[0], at[1], at[2] === undefined ? z : at[2], sec); } return this;
  }
  get tris() { return this.p.length / 9; }
  // {inks, sway: how far the top moves, h: how high it is, cast}
  mesh(o) {
    o = o || {}; const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new Float32BufferAttribute(this.c, 4)); g.setAttribute('aB', new Float32BufferAttribute(this.b, 4)); g.setAttribute('aD', new Float32BufferAttribute(this.d, 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.1;
    const u = { uGrow: { value: 1e6 }, uHot: { value: o.hot || 0 }, uDroop: { value: 0 }, uSway: { value: new Vector4(1 / (o.h || 4), (o.phase || 0) * 1.7, o.sway === undefined ? 0 : o.sway, 0) } }, m = new Mesh(g, printed({ vert: GROW, uniforms: u, inks: o.inks, side: o.side, thin: o.thin, wrap: o.wrap === undefined ? 0.36 : o.wrap, fog: o.fog, tooth: o.tooth, rough: o.rough })); m.material.shadowSide = DoubleSide; if (o.cast !== false) { m.castShadow = true; m.customDepthMaterial = shadowTwin(GROW, u); } m.receiveShadow = o.receive !== false; m.u = u; this.p = this.n = this.c = this.b = this.d = null; return m;
  }
}

// ── tales on the tree ── lantern pods of thin paper, each with its drawing inside. All of them are one instanced mesh:
//   pod.k 0 a bud … 1 full · pod.ripe 0 pale … 1 gold · pod.light · pod.at: where its stalk hangs, in the space of the mesh · pods.amb: the light of the hour
let ATLAS = null;
export function atlas() {
  if (ATLAS) return ATLAS; const n = 160, c = canvas(n * 5, n * 4), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#f00'; x.lineWidth = 8; x.lineCap = x.lineJoin = 'round';
  TALES.forEach((t, i) => { const cx = (i % 5 + 0.5) * n, cy = (Math.floor(i / 5) + 0.5) * n; for (const s of t.art) { x.beginPath(); s.forEach((q, k) => x[k ? 'lineTo' : 'moveTo'](cx + q[0] * n * 0.4, cy - q[1] * n * 0.4)); x.stroke(); } }); ATLAS = plate(c); ATLAS.userData.keep = true; return ATLAS;
}
function husk(seg) {                                             // a physalis: five ribs, a cap, a point
  const pts = [[0, 0], [0.16, -0.05], [0.42, -0.16], [0.78, -0.44], [0.98, -0.86], [0.96, -1.22], [0.72, -1.62], [0.36, -1.92], [0.1, -2.12], [0, -2.22]], g = new LatheGeometry(pts.map((p) => new Vector2(p[0], p[1])).reverse(), seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), f = 1 + 0.075 * Math.cos(a * 5 + Math.PI / 2) * smooth(clamp01(r * 1.6)); p.setX(i, x * f); p.setZ(i, z * f); } g.computeVertexNormals(); return g;
}
const PODV = {
  pars: 'attribute vec4 aK; attribute vec4 aS; varying vec4 vK; varying float vCell;',
  begin: `{ vK = aK; vCell = aS.w; float k = aK.x, b = smoothstep(0.0, 0.5, k); transformed.xz *= mix(0.42, 1.0, b); transformed *= aS.z * (0.16 + 0.84 * k) * step(0.004, k);
    float a = aS.x + 0.06 * sin(uTime * (1.0 - uStill) * 1.7 + aS.w * 2.1 + instanceMatrix[3].x) * (0.4 + uWind.y), c = cos(a), s = sin(a); transformed.xy = mat2(c, s, -s, c) * transformed.xy; }`,
  wind: true
};
const PODF = {
  pars: 'uniform vec3 uPaper, uBlue, uPen, uRose; uniform sampler2D tArt; uniform float uDark; uniform vec3 uAmb; varying vec4 vK; varying float vCell;', time: true,
  color: `{ float a = atan(vOPos.z, vOPos.x), rib = smoothstep(0.93, 1.0, cos(a * 5.0 + 1.5708)) * smoothstep(-0.08, -0.4, vOPos.y); vec4 g = texture2D(uGrain, vec2(a * 0.5, vOPos.y * 0.6)); float ripe = vK.y;
    vec3 raw = mix(uPaper, uBlue, 0.25 + 0.5 * smoothstep(-0.9, 0.0, vOPos.y)), au = mix(vec3(1.0, 0.50, 0.05), vec3(1.0, 0.74, 0.16), smoothstep(-2.0, -0.5, vOPos.y)), c = mix(raw, mix(uRose, au, smoothstep(0.25, 0.8, ripe)), smoothstep(0.0, 0.7, ripe)); c *= 1.0 + (g.r - 0.5) * 0.4;
    c = mix(c, mix(uPen, vec3(0.72, 0.26, 0.03), ripe), rib * 0.75); diffuseColor.rgb = c; }`,
  end: `{ vec2 q = vec2(vOPos.x / 0.86, (vOPos.y + 1.06) / 0.86); float cx = mod(vCell, 5.0), cy = floor(vCell / 5.0 + 0.01), art = 0.0; if (abs(q.x) < 1.15 && abs(q.y) < 1.15 && vOPos.z > 0.0) art = texture2D(tArt, vec2((cx + 0.5 + q.x * 0.4) / 5.0, 1.0 - (cy + 0.5 - q.y * 0.4) / 4.0)).r;
    float f = saturate(dot(normalize(vViewPosition), normal)), w = vK.z, core = exp(-dot(q, q) * 0.9); float up = 0.5 + 0.5 * dot(normal, normalize((viewMatrix * vec4(-0.55, 0.65, 0.5, 0.0)).xyz)); outgoingLight = diffuseColor.rgb * uAmb * mix(vec3(0.66, 0.76, 0.9), vec3(1.0), up);
    vec3 glow = mix(vec3(0.75, 0.93, 1.0), vec3(1.0, 0.6, 0.15), vK.y) * (0.14 + mix(0.5, 1.2, uDark) * core * f) * w; outgoingLight += glow;
    float on = art * smoothstep(0.55, 0.95, vK.x); outgoingLight = mix(outgoingLight, mix(uPen * 0.8, vec3(0.42, 0.13, 0.02), vK.y), on * 0.88); }`
};
export class Pods {
  constructor(max, o) {                                            // {fine: more corners, and they throw shadows}
    this.n = max; this.list = []; const fine = !o || o.fine !== false, g = husk(fine ? 20 : 15), a = this.a = new Float32Array(max * 4), s = this.s = new Float32Array(max * 4); g.setAttribute('aK', this.A = new InstancedBufferAttribute(a, 4)); g.setAttribute('aS', this.S = new InstancedBufferAttribute(s, 4)); this.A.setUsage(35048); this.S.setUsage(35048);
    this.mesh = new InstancedMesh(g, paper({ grain: 0, wrap: 0.5, rim: 0.3, thin: 0.35, side: DoubleSide, vert: PODV, frag: PODF, key: 'pod', uniforms: Object.assign({ tArt: { value: atlas() }, uDark: this.dark = { value: 0 }, uAmb: this.amb = { value: new Color(1, 1, 1) } }, (o && o.inks) || INKS) }), max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = fine; if (fine) this.mesh.customDepthMaterial = shadowTwin(PODV); this.group = new Group(); this.group.add(this.mesh); this.m = new Matrix4();
    const h = new InstancedBufferGeometry(); h.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); h.setIndex([0, 1, 2, 0, 2, 3]); h.setAttribute('aH', this.H = new InstancedBufferAttribute(this.h = new Float32Array(max * 4), 4)); h.setAttribute('aG', this.G = new InstancedBufferAttribute(this.g = new Float32Array(max), 1)); this.H.setUsage(35048); this.G.setUsage(35048);
    this.halo = new Mesh(h, new ShaderMaterial({ transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { uDark: this.dark }, vertexShader: 'attribute vec4 aH; attribute float aG; varying vec2 vU; varying float vG; void main() { vU = position.xy; vG = aG; vec4 m = modelViewMatrix * vec4(aH.xyz, 1.0); m.xy += position.xy * aH.w; m.z += 0.1; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float uDark; varying vec2 vU; varying float vG; void main() { float r = length(vU), a = pow(max(0.0, 1.0 - r), 2.2) * vG; vec3 c = vec3(1.0, 0.66, 0.2); gl_FragColor = vec4(c * a * mix(0.55, 0.5, uDark), a * mix(0.55, 0.0, uDark)); }' })); this.halo.frustumCulled = false; this.halo.renderOrder = 12; this.group.add(this.halo);      // (by day it is painted on, by night it is light)
  }
  // {at: Vector3, r: how wide when it is full, cell: which tale (index), k, ripe}
  add(o) { const p = Object.assign({ at: new Vector3(), r: 0.2, cell: this.list.length * 7 % TALES.length, k: 0, ripe: 0, light: 0, on: true, a: 0, v: 0, tree: null }, o); this.list.push(p); return p; }
  push(p, v) { p.v += v; }
  // the middle of a pod, in the world
  mid(p, out) { out.copy(p.at); out.y -= p.r * 1.05 * (0.16 + 0.84 * p.k); out.x += Math.sin(p.a) * p.r; return this.group.localToWorld(out); }
  update(dt) {
    let n = 0; for (const p of this.list) { p.v += (-p.a * 34 - p.v * 1.7) * dt; p.a += p.v * dt; if (!p.on || n >= this.n) continue; this.mesh.setMatrixAt(n, this.m.makeTranslation(p.at.x, p.at.y, p.at.z)); this.a.set([p.k, p.ripe, p.light, 0], n * 4); this.s.set([p.a, 0, p.r, p.cell], n * 4); this.h.set([p.at.x + Math.sin(p.a) * p.r, p.at.y - p.r * 1.05, p.at.z + p.r * 0.5, p.r * 4.2], n * 4); this.g[n] = p.light * p.ripe * p.k; n++; }
    this.mesh.count = this.halo.geometry.instanceCount = n; this.mesh.instanceMatrix.needsUpdate = this.A.needsUpdate = this.S.needsUpdate = this.H.needsUpdate = this.G.needsUpdate = true;
  }
}

// ── trees ──
const beside = (p, k) => p.map((a, i) => { const h = heading(p, i) + Math.PI / 2, d = typeof k === 'function' ? k(i / (p.length - 1)) : k; return [a[0] + Math.cos(h) * d, a[1] + Math.sin(h) * d, a[2] || 0]; });
export const leafPts = (l, w) => { const o = []; for (let i = 0; i <= 7; i++) { const t = i / 7; o.push([t * l, Math.sin(Math.PI * Math.pow(t, 0.75)) * w / 2]); } for (let i = 6; i > 0; i--) { const t = i / 7; o.push([t * l, -Math.sin(Math.PI * Math.pow(t, 0.75)) * w / 2]); } return o; };
const M4 = (x, y, z, rz, s, ry) => new Matrix4().makeRotationZ(rz || 0).multiply(new Matrix4().makeRotationY(ry || 0)).scale(new Vector3(s || 1, s || 1, s || 1)).setPosition(x, y, z || 0);
// a cord: a band of paper with the pen line running along it
export function cord(q, path, o) {
  const w = o.w || 0.07, end = o.end === undefined ? 0.45 : o.end, th = (u) => w * lerp(1, end, Math.pow(u, 1.3)); q.strip(path, { w: th, d: o.d || 0.22, z: o.z || 0, pen: o.face || SKY, side: o.side || BLUE, from: o.from, sec: o.sec });
  q.strip(beside(path, (u) => (th(u) / 2 + 0.008) * (o.edge || 1)), { w: (u) => (o.pen || 0.022) * lerp(1, 0.6, u), d: (o.d || 0.22) + 0.016, z: o.z || 0, pen: PEN, flat: true, from: o.from, sec: o.sec }); return path;
}
const lowest = (p, a, b) => { let k = a; for (let i = a; i < Math.min(b, p.length); i++) if (p[i][1] < p[k][1]) k = i; return p[k]; };

export class MagicTree {
  // {x, z, h: how high its crown sits, r: how wide it spreads, kind: 'fountain' | 'cloud' | 'crook', seed, inks, seg}
  constructor(o) {
    this.o = o; const q = this.q = new Quill(), r = this.r = rng((o.seed || 1) * 7919 + 3); this.f = o.fine ? q : new Quill();                // (f: curls, leaves and flowers; they throw a shadow only where there is power to spare)
    this.H = o.h || 3; this.R = o.r || 1.6; this.group = new Group(); this.group.position.set(o.x || 0, o.y || 0, o.z || 0); this.hooks = []; this.seg = o.seg || 13;
    this[o.kind || 'fountain'](q, r, this.H, this.R); this.phase = (o.seed || 1) * 1.7; this.amp = o.sway === undefined ? 0.055 : o.sway; this.top = this.H * 1.25; const mo = { h: this.top, phase: o.seed || 1, sway: this.amp, inks: o.inks }; this.mesh = q.mesh(mo); this.group.add(this.mesh); this.fineMesh = o.fine ? null : this.f.mesh(Object.assign({ cast: false }, mo)); if (this.fineMesh) this.group.add(this.fineMesh); this.q = this.f = null; this.bend = { x: 0, v: 0 }; this.clock = 1e6;
  }
  get grow() { return this.mesh.u.uGrow.value; } set grow(t) { this.mesh.u.uGrow.value = t; if (this.fineMesh) this.fineMesh.u.uGrow.value = t; }
  roots(q, n, w, from) { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) + 1, x = s * w * (0.7 + k * 0.45); cord(q, [[x * 0.55, 0.5 + 0.12 * k]].concat(flow([[x * 0.62, 0.3], [x * 0.9, 0.1], [x * 1.35, 0.035]], 0.12)).concat(curl(x * 1.35, 0.035, s > 0 ? -0.1 : Math.PI + 0.1, { r: 0.13 + 0.05 * k, turns: 1.5, dir: s, seg: 9 }).slice(1)), { w: 0.05, d: 0.2, z: 0.02 * k, from: from || 0, sec: 0.7, face: k % 2 ? BLUE : SKY }); } }
  hook(p, z, l, from) { const k = l || 0.12; this.q.strip([[p[0], p[1], z], [p[0] + 0.01, p[1] - k * 0.5, z], [p[0], p[1] - k, z]], { w: 0.018, d: 0.03, pen: PEN, from: from || 1.8, sec: 0.3 }); this.hooks.push(new Vector3(p[0], p[1] - k, z)); }
  leaves(_, path, n, o) { const r = this.r, q = this.f; for (let i = 0; i < n; i++) { const u = lerp(o.a, o.b, (i + r()) / n), k = Math.floor(u * (path.length - 1)), p = path[k], s = r() < 0.5 ? -1 : 1, a = heading(path, k) + s * (0.7 + r() * 0.5), l = (o.l || 0.2) * (0.7 + r() * 0.6); q.on(M4(p[0] + Math.cos(a) * 0.03, p[1] + Math.sin(a) * 0.03, (o.z || 0) + 0.1 + r() * 0.05, a, 1, (r() - 0.5) * 0.9)).card(leafPts(l, l * 0.52), { t: 0.018, thin: true, face: r() < 0.22 ? ROSE : r() < 0.5 ? WHITE : r() < 0.6 ? BLUE : SKY, rim: WHITE, from: (o.from || 0) + u * (o.sec || 1) + 0.25, sec: 0.5 }).on(null); } }

  // strands leave the trunk to both sides like water and roll up at their ends
  fountain(q, r, H, R) {
    const n = 9, m = (n - 1) / 2, w = 0.075; this.roots(q, 4, w * n * 0.5);
    for (let i = 0; i < n; i++) {
      const k = i - m, s = k === 0 ? (r() < 0.5 ? -1 : 1) : Math.sign(k), e = Math.abs(k) / m, x0 = k * w, hl = H * lerp(0.86, 0.4, e), far = R * lerp(0.2, 0.86, Math.pow(e, 0.8)) * (0.9 + r() * 0.2), up = H * lerp(0.42, 0.34, e) * (0.9 + r() * 0.2), z = ((i * 5) % 4 - 1.5) * 0.05;
      const line = flow([[x0 * 1.7, 0], [x0 * 1.15, H * 0.12], [x0 * 0.92, H * 0.3], [x0 * 0.95, hl], [x0 + s * far * 0.28, hl + up * 0.6], [x0 + s * far * 0.72, hl + up * 0.98], [x0 + s * far, hl + up * 0.92]], 0.16), hd = heading(line, line.length - 1), cr = R * lerp(0.26, 0.33, r()) * (e < 0.2 ? 0.9 : 1), roll = curl(line[line.length - 1][0], line[line.length - 1][1], hd, { r: cr, turns: 2.1, dir: -s, lead: cr * 0.5, seg: this.seg }); const path = line.concat(roll.slice(1)), from = e * 0.12, sec = 1.5;
      cord(q, path, { w, z, d: 0.26 - e * 0.05, face: i % 3 === 0 ? WHITE : i % 3 === 1 ? SKY : BLUE, edge: s, from, sec });
      const L = path.length; for (let j = 0; j < (e > 0.2 ? 3 : 2); j++) { const u = lerp(0.42, 0.74, (j + r() * 0.6) / 3), g = Math.floor(u * L), side = j % 2 ? 1 : -1, p = path[g], a = heading(path, g) + side * 0.75, c = curl(p[0], p[1], a, { r: 0.13 + r() * 0.12, turns: 1.7, dir: side, lead: 0.1 + r() * 0.2, seg: this.seg - 3 }); this.f.strip(c, { w: (v) => 0.036 * lerp(1, 0.6, v), d: 0.14, z: z + (j - 1) * 0.06, pen: j % 2 ? PEN : DEEP, side: SKY, from: from + sec * u, sec: 0.7 }); }
      this.leaves(q, path, 4, { a: 0.4, b: 0.8, z, from, sec }); if (e > 0.2) this.hook(lowest(path, line.length + 2, line.length + this.seg), z + 0.06, 0.1 + r() * 0.12);
    }
  }
  // the crown is a cloud like the angel's hair: scalloped, outlined with a thick pen, spirals all over it
  cloud(q, r, H, R) {
    const n = 7, w = 0.075, m = (n - 1) / 2; this.roots(q, 4, w * n * 0.5);
    for (let i = 0; i < n; i++) { const k = i - m, e = k / m, x0 = k * w, line = flow([[x0 * 1.7, 0], [x0 * 1.1, H * 0.12], [x0 * 0.9, H * 0.34], [x0 * 1.1 + e * 0.1, H * 0.55], [e * R * 0.5, H * 0.78], [e * R * 0.62, H * 0.98]], 0.16); cord(q, line, { w, z: 0.02 * (i % 2), d: 0.24, face: i % 3 === 0 ? WHITE : i % 3 === 1 ? BLUE : SKY, edge: e < 0 ? 1 : -1, from: 0, sec: 0.8 }); }
    const puffs = [[0, H + R * 0.12, R * 1.02, R * 0.82, 13, 0.0, SKY], [-R * 0.62, H - R * 0.2, R * 0.62, R * 0.52, 9, 0.16, BLUE], [R * 0.64, H - R * 0.12, R * 0.6, R * 0.54, 9, 0.1, WHITE], [R * 0.05, H - R * 0.34, R * 0.56, R * 0.42, 8, 0.24, SKY]];
    puffs.forEach((p, i) => {
      const b = blobPts(p[2], p[3], p[4], 0.13, (this.o.seed || 1) * 10 + i, p[4] * 6), from = 0.55 + i * 0.16, at = [p[0], p[1] - p[3] * 0.6]; q.card(b, { x: p[0], y: p[1], z: p[5], t: 0.05, face: p[6], rim: WHITE, at, from, sec: 0.6 });
      q.strip(b.concat([b[0], b[1]]).map((c) => [c[0] + p[0], c[1] + p[1]]), { w: i ? 0.034 : 0.05, d: 0.09, z: p[5] + 0.06, pen: PEN, side: DEEP, from: from + 0.25, sec: 0.9 });
      const c = i ? 2 : 4; for (let j = 0; j < c; j++) { const a = (j + 0.3 + r() * 0.4) / c * TAU + i, x = p[0] + Math.cos(a) * p[2] * 0.42, y = p[1] + Math.sin(a) * p[3] * 0.42, cr = p[2] * (0.17 + r() * 0.1); this.f.strip(curl(x + cr, y, Math.PI / 2, { r: cr, turns: 2.2, dir: j % 2 ? 1 : -1, seg: this.seg }), { w: (u) => 0.028 * lerp(1, 0.6, u), d: 0.08, z: p[5] + 0.08, pen: PEN, side: DEEP, from: from + 0.5 + r() * 0.4, sec: 0.9 }); }
    });
    for (const [x, y, z] of [[-R * 0.92, H - R * 0.62, 0.24], [-R * 0.42, H - R * 0.72, 0.28], [R * 0.16, H - R * 0.74, 0.34], [R * 0.62, H - R * 0.62, 0.24], [R * 1.0, H - R * 0.5, 0.2]]) this.hook([x, y], z, 0.1 + r() * 0.14);
  }
  // one great shepherd's crook, with small ones along its back
  crook(q, r, H, R) {
    const n = 5, w = 0.085, s = this.o.dir || 1, base = flow([[0, 0], [-s * 0.1, H * 0.22], [-s * 0.02, H * 0.5], [-s * 0.22, H * 0.86], [-s * 0.1, H * 1.06]], 0.16), hd = heading(base, base.length - 1), e = base[base.length - 1], path = base.concat(curl(e[0], e[1], hd, { r: R * 0.72, turns: 1.95, dir: -s, lead: R * 0.1, seg: this.seg + 5 }).slice(1)); this.roots(q, 4, w * n * 0.5);
    for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2, cutAt = Math.floor(path.length * [0.62, 0.78, 1, 0.86, 0.7][i]), lane = beside(path.slice(0, cutAt), (u) => k * w * (u < 0.1 ? lerp(1.9, 1, smooth(u * 10)) : lerp(1, 0.75, u))), end = lane[lane.length - 1], h = heading(lane, lane.length - 1), side = k * s > 0 ? 1 : -1; const full = i === 2 ? lane : lane.concat(curl(end[0], end[1], h, { r: 0.16 + r() * 0.08, turns: 1.6, dir: k > 0 ? 1 : -1, lead: 0.12, seg: this.seg - 2 }).slice(1)); cord(q, full, { w, z: 0.015 * (i % 2), d: 0.28, face: [BLUE, WHITE, SKY, WHITE, BLUE][i], edge: k >= 0 ? 1 : -1, from: 0, sec: 1.7 }); }
    const L = path.length; for (let j = 0; j < 9; j++) { const u = lerp(0.2, 0.8, (j + r() * 0.5) / 9), g = Math.floor(u * L), p = path[g], a = heading(path, g) + s * 0.8, c = curl(p[0] + Math.cos(a) * 0.2, p[1] + Math.sin(a) * 0.2, a, { r: 0.14 + r() * 0.13, turns: 1.8, dir: s, lead: 0.12 + r() * 0.2, seg: this.seg - 3 }); this.f.strip(c, { w: (v) => 0.036 * lerp(1, 0.6, v), d: 0.15, z: (j % 3 - 1) * 0.06, pen: j % 2 ? PEN : DEEP, side: SKY, from: 1.7 * u + 0.1, sec: 0.7 }); if (j % 3 === 1) this.leaves(q, path, 3, { a: u, b: u + 0.08, z: 0, from: 0, sec: 1.7 }); }
    const c0 = base.length, at = (u) => path[Math.min(L - 1, c0 + Math.floor((L - c0) * u))], far = lowest(path, c0 + 4, L); for (const [p, l] of [[at(0.3), 0.55], [at(0.37), 0.12], [far, 0.16], [at(0.62), 0.1]]) this.hook([p[0] + (p === far ? 0 : -s * 0.02), p[1] - 0.08], 0.14, l + r() * 0.05);
  }
  // a sapling: a stem with curls to both sides like a young fern, and a bud at its tip. `droop` lets its head hang
  sprig(q, r, H, R) {
    const line = flow([[0, 0], [0.03 * H, H * 0.35], [-0.02 * H, H * 0.7], [0.02 * H, H * 0.95]], 0.06), e = line[line.length - 1], s = r() < 0.5 ? 1 : -1, path = line.concat(curl(e[0], e[1], heading(line, line.length - 1), { r: R * 0.24, turns: 1.9, dir: s, lead: R * 0.06, seg: 17 }).slice(1)); cord(q, path, { w: 0.055, d: 0.13, face: SKY, end: 0.5, from: 0, sec: 1.2 });
    for (let j = 0; j < 8; j++) { const u = 0.2 + j * 0.1, g = Math.min(line.length - 2, Math.round(u * line.length)), p = line[g], side = j % 2 ? 1 : -1, k = 1 - j * 0.07; q.strip(curl(p[0], p[1], heading(line, g) + side * 1.05, { r: R * 0.19 * k, turns: 1.8, dir: side, lead: R * 0.2 * k, seg: 16 }), { w: (v) => 0.034 * lerp(1, 0.6, v), d: 0.1, z: (j % 3 - 1) * 0.03, pen: PEN, side: SKY, from: 0.3 + u * 0.8, sec: 0.8 }); }
    for (let j = 0; j < 12; j++) { const g = 2 + Math.floor(r() * (line.length - 3)), p = line[g], v = r() < 0.5 ? 1 : -1, a = heading(line, g) + v * (0.6 + r() * 0.7), l = 0.16 + r() * 0.1; this.f.on(M4(p[0] + Math.cos(a) * 0.02, p[1] + Math.sin(a) * 0.02, 0.09 + r() * 0.05, a, 1, (r() - 0.5) * 0.8)).card(leafPts(l, l * 0.55), { t: 0.016, thin: true, face: r() < 0.3 ? ROSE : r() < 0.6 ? WHITE : SKY, from: 1.3 + r() * 0.8, sec: 0.5 }).on(null); }
    for (const k of [-1, 1]) q.strip(curl(k * 0.03, 0.03, k > 0 ? 0.1 : Math.PI - 0.1, { r: 0.09, turns: 1.4, dir: k, seg: 12 }), { w: 0.035, d: 0.14, side: BLUE }); this.hook(lowest(path, line.length, path.length), 0.06, 0.03);
  }
  // someone brushes past
  hit(v) { this.bend.v += v; }
  set droop(k) { this._dr = k; this.mesh.u.uDroop.value = k; if (this.fineMesh) this.fineMesh.u.uDroop.value = k; } get droop() { return this._dr || 0; }
  // how far the crown has moved at a height (the same sum as in the shader)
  drift(y) { const h = Math.max(0, y) / this.top, t = U.uTime.value * (1 - U.uStill.value); return h * h * (this.bend.x + this.amp * U.uWind.value.y * (Math.sin(t * 0.8 + this.phase) + 0.45 * Math.sin(t * 1.9 + this.phase * 2 + y * 1.6))); }
  hookAt(i, out) { const h = this.hooks[i], k = this.droop; out.set(h.x + this.drift(h.y), h.y, h.z); if (k > 0.001) { const q = k / this.top, f = q * h.y; out.x = (1 - Math.cos(f)) / q + h.x * Math.cos(f); out.y = Math.sin(f) / q - h.x * Math.sin(f); } return this.group.localToWorld(out); }
  update(dt) { const b = this.bend; b.v += (-b.x * 40 - b.v * 2.6) * dt; b.x += b.v * dt; this.mesh.u.uSway.value.w = b.x; if (this.fineMesh) this.fineMesh.u.uSway.value.w = b.x; }
}

// ── a tree that somebody draws ── The line is the tree: behind the finger it is already a strip of paper, still hot, and curls and leaves come out of
// it. When the finger is lifted, a stem rises from the soil to meet it. Every further line is a new branch, and its strand runs all the way down
// to the root, so the trunk grows thicker with every line. Nothing one can draw is wrong; a dot becomes a flower on a stalk.
//   begin(x, y) · to(x, y) · end()   in the tree's own space: x from its foot, y up      finish()   it blossoms, and `hook` says where its tale will hang
//   data   what is kept of it: { v: 2, seed, s: [[x, y, x, y, …], …] } (hundredths)      new DreamTree({ data })   the same tree again, grown
const STEP = 0.1, LANE = 0.088;
class Growing {                                                 // a mesh more pieces can be glued to while it is shown
  constructor(max, o) { const q = new Quill(); q.strip([[0, 0], [0, 0.001]], { flat: true }); this.mesh = q.mesh(o); const g = this.g = new BufferGeometry(); this.max = max; this.n = 0; for (const [k, s] of [['position', 3], ['normal', 3], ['color', 4], ['aB', 4], ['aD', 1]]) { const a = new Float32BufferAttribute(new Float32Array(max * s), s); a.setUsage(35048); g.setAttribute(k, a); } g.setDrawRange(0, 0); this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.frustumCulled = false; }
  add(q) { const n = q.d.length; if (this.n + n > this.max) return false; [['position', q.p], ['normal', q.n], ['color', q.c], ['aB', q.b], ['aD', q.d]].forEach(([k, a]) => { const t = this.g.attributes[k]; t.array.set(a, this.n * t.itemSize); t.addUpdateRange(this.n * t.itemSize, a.length); t.needsUpdate = true; }); this.n += n; this.g.setDrawRange(0, this.n); return true; }
  flushed() { for (const k in this.g.attributes) this.g.attributes[k].clearUpdateRanges(); }
}
export class DreamTree {
  // {x, y, z, seed, data, inks, on(kind, at): 'leaf' | 'curl' | 'root' … for sounds and sparks}
  constructor(o) {
    o = o || {}; const D = o.data && o.data.v === 2 && Array.isArray(o.data.s) ? o.data : null; this.group = new Group(); this.group.position.set(o.x || 0, o.y || 0, o.z || 0); this.seed = D ? Math.abs(Math.round(Number(D.seed))) || 1 : o.seed || 1 + Math.floor(Math.random() * 9999); this.r = rng(this.seed * 31 + 7); this.on = o.on || (() => {});
    this.live = new Growing(D ? 60000 : 90000, { h: 6, sway: 0.05, phase: this.seed % 7, hot: 1, inks: o.inks }); this.mesh = this.live.mesh; this.group.add(this.mesh); this.t = 0; this.lines = []; this.cur = null; this.hook = null; this.tips = []; this.bend = { x: 0, v: 0 }; this.total = 0; this.idle = 0; this.done = false;
    if (D) { for (const s of D.s.slice(0, 20)) { const p = []; if (Array.isArray(s)) for (let i = 0; i + 1 < s.length && i < 500; i += 2) { const x = Number(s[i]) / 100, y = Number(s[i + 1]) / 100; if (Number.isFinite(x + y)) p.push([clamp(x, -6, 6), clamp(y, 0.05, 6)]); } if (p.length) this._line(p); } this.finish(); this.t = 1e6; }
  }
  get data() { return { v: 2, seed: this.seed, s: this.lines.slice(0, 20).map((l) => l.p.map((q) => [Math.round(q[0] * 100), Math.round(q[1] * 100)]).flat()) }; }
  _glue(fn) { const q = new Quill(); fn(q); return this.live.add(q); }
  // ── the finger ──
  begin(x, y) { if (this.cur) this.end(); this.cur = { p: [[x, y]], tip: [x, y], to: [x, y], L: 0, side: this.r() < 0.5 ? 1 : -1, next: 0.34, leaf: 0.16, z: ((this.lines.length * 2) % 5 - 2) * 0.05, made: 0 }; this.idle = 0; }
  to(x, y) { if (this.cur) this.cur.to = [x, y]; this.idle = 0; }
  end() { const c = this.cur; if (!c) return; for (let i = 0; i < 14; i++) this._follow(1 / 60); this.cur = null; this._cord(c, true); this._root(c); this.idle = 0; }
  // a whole line at once (a saved tree)
  _line(p) { const c = { p: [p[0]], tip: p[0], to: p[0], L: 0, side: this.r() < 0.5 ? 1 : -1, next: 0.34, leaf: 0.16, z: ((this.lines.length * 2) % 5 - 2) * 0.05, made: 0 }; for (let i = 1; i < p.length; i++) { c.L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); c.p.push(p[i]); this._cord(c); } this._cord(c, true); this._root(c); }
  // the pen follows the finger a little behind it, which takes the trembling out of the line
  _follow(dt) { const c = this.cur, k = 1 - Math.exp(-dt * 13), e = c.p[c.p.length - 1]; c.tip[0] += (c.to[0] - c.tip[0]) * k; c.tip[1] += (c.to[1] - c.tip[1]) * k; let d = Math.hypot(c.tip[0] - e[0], c.tip[1] - e[1]); let x = e[0], y = e[1]; while (d >= STEP && this.total < 46) { x += (c.tip[0] - x) / d * STEP; y += (c.tip[1] - y) / d * STEP; c.p.push([x, y]); c.L += STEP; this.total += STEP; d -= STEP; this._cord(c); } }
  // the last pieces of the line become paper, and things begin to grow out of them
  _cord(c, last) {
    const P = c.p, n = P.length, face = [WHITE, SKY, WHITE, BLUE][this.lines.length % 4], T = this.t, zz = (i) => c.z + 0.07 * Math.sin(i * 0.31 + this.seed), one = (q, i) => { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(n - 1, i + 2)], nrm = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; }, N = [nrm(a, d), nrm(b, e)], w = 0.09; this._seg(q, b, d, N, w, face, zz(i), zz(i + 1), T); };
    this._glue((q) => { for (let i = c.made; i < (last ? n - 1 : n - 2); i++) { one(q, i); c.made = i + 1; } });
    while (c.L - 0.2 > c.next) {
      const i = Math.min(n - 2, Math.round(c.next / STEP)), p = P[i], a = heading(P, i), s = c.side, r = 0.11 + this.r() * 0.13; this._glue((q) => q.strip(curl(p[0], p[1], a + s * 0.85, { r, turns: 1.8, dir: s, lead: 0.08 + this.r() * 0.2, seg: 11 }), { w: (v) => 0.04 * lerp(1, 0.55, v), d: 0.13, z: zz(i) + (this.r() - 0.5) * 0.16, pen: PEN, side: SKY, from: T, sec: 0.8 })); c.side = -s; c.next += 0.36 + this.r() * 0.3; this.on('curl', p);
    }
    while (c.L - 0.1 > c.leaf) { const i = Math.min(n - 2, Math.round(c.leaf / STEP)), p = P[i], s = this.r() < 0.5 ? 1 : -1, a = heading(P, i) + s * (0.7 + this.r() * 0.6), l = 0.17 + this.r() * 0.13, k = this.r(); this._glue((q) => q.on(M4(p[0] + Math.cos(a) * 0.05, p[1] + Math.sin(a) * 0.05, zz(i) + 0.13 + this.r() * 0.06, a, 1, (this.r() - 0.5) * 1.1)).card(leafPts(l, l * 0.55), { t: 0.016, thin: true, face: k < 0.26 ? ROSE : k < 0.62 ? WHITE : BLUE, from: T + 0.12, sec: 0.5 })); c.leaf += 0.15 + this.r() * 0.16; }
  }
  _seg(q, a, b, N, w, face, za, zb, born) {
    const D = 0.13, v = (p, n, s, z, nx, ny, nz, c, sh) => q._v(p[0] + n[0] * s, p[1] + n[1] * s, z, nx, ny, nz, c, sh, born, a[0], a[1], za, 0.12), h = w / 2, quad = (l) => { for (const k of [0, 1, 2, 0, 2, 3]) v(...l[k]); };
    quad([[a, N[0], -h, za + D, 0, 0, 1, face, 1], [b, N[1], -h, zb + D, 0, 0, 1, face, 1], [b, N[1], h, zb + D, 0, 0, 1, face, 1], [a, N[0], h, za + D, 0, 0, 1, face, 1]]); for (const s of [1, -1]) { const l = [[a, N[0], h * s, za + D, N[0][0] * s, N[0][1] * s, 0, BLUE, 1], [b, N[1], h * s, zb + D, N[1][0] * s, N[1][1] * s, 0, BLUE, 1], [b, N[1], h * s, zb - D, N[1][0] * s, N[1][1] * s, 0, BLUE, 0.62], [a, N[0], h * s, za - D, N[0][0] * s, N[0][1] * s, 0, BLUE, 0.62]]; quad(s > 0 ? l : [l[1], l[0], l[3], l[2]]); }
    for (const s of [1, -1]) quad([[a, N[0], h * s - 0.011, za + D + 0.008, 0, 0, 1, PEN, 1], [b, N[1], h * s - 0.011, zb + D + 0.008, 0, 0, 1, PEN, 1], [b, N[1], h * s + 0.011, zb + D + 0.008, 0, 0, 1, PEN, 1], [a, N[0], h * s + 0.011, za + D + 0.008, 0, 0, 1, PEN, 1]]);
  }
  // the line is finished: where does it hang on? A way for its strand from the soil, along what is there already, to its nearest end
  _root(c) {
    let P = c.p; const T = this.t, k = this.lines.length, slot = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * LANE, face = [SKY, WHITE, BLUE, WHITE][k % 4]; if (P.length < 4) { const p = P[0]; this._flower(p[0], p[1], T); P = c.p = [p, [p[0] + 0.02, p[1] + 0.06], [p[0], p[1] + 0.12]]; c.dot = true; }
    const A = P[0], Z = P[P.length - 1]; let way = null, rootAt = 0;
    if (!this.lines.length) { let low = 0; P.forEach((p, i) => { if (p[1] < P[low][1] - 0.02) low = i; }); rootAt = Math.min(A[1], Z[1]) - P[low][1] < 0.35 ? (A[1] <= Z[1] ? 0 : P.length - 1) : low; const E = P[rootAt], x0 = clamp(E[0] * 0.25, -0.7, 0.7); way = [[x0, 0], [x0 + (E[0] - x0) * 0.1, E[1] * 0.34], [x0 + (E[0] - x0) * 0.42, E[1] * 0.7], E]; this.foot = x0; this._mound(x0, T); }
    else {
      let best = 1e9, bl = null, bi = 0, be = 0; for (const l of this.lines) for (let i = 0; i < l.way.length; i += 2) for (const e of [0, P.length - 1]) { const q = l.way[i], d = Math.hypot(q[0] - P[e][0], q[1] - P[e][1]) + Math.max(0, q[1] - P[e][1]) * 0.35 + (i < 3 ? 0.25 : 0); if (d < best) { best = d; bl = l; bi = i; be = e; } }
      rootAt = be; const E = P[be], N = bl.way[bi]; way = bl.way.slice(0, bi + 1).filter((_, i) => i % 4 === 0 || i === bi); const d = Math.hypot(E[0] - N[0], E[1] - N[1]); if (d > 0.12) way.push([lerp(N[0], E[0], 0.45), lerp(N[1], E[1], 0.35) + Math.min(0.3, d * 0.2)], E); else way.push(E);
    }
    // on past the joint for a little, so that strand and line melt into one another
    const dir = rootAt === 0 ? 1 : -1, over = []; for (let i = 1; i < 5; i++) { const q = P[rootAt + dir * i]; if (q) over.push(q); } const stem = flow(way.map((p) => [p[0], Math.max(0, p[1])]), STEP), all = stem.concat(over), sec = 0.35 + reach(all) * 0.16; if (reach(all) > 0.14) this._glue((q) => cord(q, beside(all, (u) => slot * (1 - Math.pow(u, 6)) * (1 + 0.8 * Math.pow(1 - u, 8))), { w: 0.085, d: 0.24, z: -0.03 - 0.012 * k, face, end: 0.75, from: T + 0.05, sec }));
    // the free ends roll themselves up
    const rolls = [];
    const ends = c.dot ? [] : rootAt === 0 ? [P.length - 1] : rootAt === P.length - 1 ? [0] : [0, P.length - 1]; for (const e of ends) { const a = e ? heading(P, P.length - 1) : heading(P, 0) + Math.PI, p = P[e], b = P[e ? Math.max(0, e - 6) : Math.min(P.length - 1, 6)], a0 = Math.atan2(p[1] - b[1], p[0] - b[0]); let turn = a - a0; while (turn > Math.PI) turn -= TAU; while (turn < -Math.PI) turn += TAU; const s = Math.abs(turn) > 0.12 ? Math.sign(turn) : p[0] >= (this.foot || 0) ? -1 : 1, r = clamp(0.2 + c.L * 0.035, 0.22, 0.42), roll = curl(p[0], p[1], a, { r, turns: 2, dir: s, lead: r * 0.5, seg: 15 }); this._glue((q) => cord(q, roll, { w: 0.09, d: 0.24, z: c.z, face: WHITE, end: 0.5, edge: s, from: T, sec: 0.7 })); let lo = roll[0]; for (let i = 3; i < Math.min(roll.length, 20); i++) if (roll[i][1] < lo[1]) lo = roll[i]; rolls.push(roll); this.tips.push({ x: lo[0], y: lo[1], z: c.z + 0.14 }); }
    const route = rootAt === 0 ? P : rootAt === P.length - 1 ? P.slice().reverse() : P.slice(rootAt); this.lines.push({ p: P, way: stem.concat(route), other: rootAt > 0 && rootAt < P.length - 1 ? P.slice(0, rootAt).reverse() : null, rolls }); if (c.dot) this.tips.push({ x: P[0][0], y: P[0][1] - 0.1, z: 0.14 }); this.on('root', P[rootAt]); this.bend.v += 0.35 * (this.r() < 0.5 ? 1 : -1);
  }
  _mound(x, T) { this._glue((q) => { for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2); q.strip([[x + s * (0.05 + k * 0.06), 0.3 - k * 0.07], [x + s * (0.12 + k * 0.1), 0.1]].concat(curl(x + s * (0.2 + k * 0.14), 0.03, s > 0 ? 0 : Math.PI, { r: 0.12 + 0.04 * k, turns: 1.5, dir: s, seg: 10 })), { w: 0.05, d: 0.2, z: 0.05 * k, pen: k % 2 ? BLUE : SKY, side: BLUE, from: T + 0.1 * k, sec: 0.6 }); } }); }
  _flower(x, y, T, s) { const b = s || 0.13 + this.r() * 0.05, a0 = this.r() * TAU, c = this.r() < 0.6 ? ROSE : WHITE; this._glue((q) => { q.card(Array.from({ length: 25 }, (_, e) => { const t = e / 25 * TAU, v = b * (0.52 + 0.48 * Math.abs(Math.cos(t * 2.5))); return [Math.cos(t + a0) * v, Math.sin(t + a0) * v]; }), { x, y, z: 0.2 + this.r() * 0.06, t: 0.016, thin: true, face: c, from: T, sec: 0.6 }); q.strip(curl(x + b * 0.34, y, Math.PI / 2, { r: b * 0.34, turns: 1.6, dir: 1, seg: 9 }), { w: 0.016, d: 0.04, z: 0.26, pen: PEN, from: T + 0.2, sec: 0.5 }); }); }
  // it blossoms. The tale will hang from the roll of one of its ends: high up, but not out of the picture
  finish() {
    if (this.done) return this.hook; this.done = true; const T = this.t; this._twigs(T); for (const l of this.lines) for (const p of [l.p]) for (let i = 4; i < p.length - 2; i += 5 + Math.floor(this.r() * 4)) this._flower(p[i][0] + (this.r() - 0.5) * 0.34, p[i][1] + (this.r() - 0.5) * 0.34, T + this.r() * 1.4);
    let b = null, bs = -1e9; for (const t of this.tips) { const s = Math.min(t.y, 3.4) - Math.max(0, t.y - 4.2) - Math.abs(t.x) * 0.16 - (t.y < 1.1 ? 3 : 0); if (s > bs) { bs = s; b = t; } } if (!b || b.y < 1.0) { let hi = [0, 1.4]; for (const l of this.lines) for (const p of l.p) if (p[1] > hi[1]) hi = p; b = { x: hi[0], y: Math.max(1.2, hi[1] - 0.05), z: 0.2 }; }
    const l = 0.14; this._glue((q) => q.strip([[b.x, b.y, 0], [b.x + 0.008, b.y - l * 0.5, 0], [b.x, b.y - l, 0]], { w: 0.022, d: 0.03, z: b.z, pen: PEN, from: T + 0.6, sec: 0.4 })); this.hook = new Vector3(b.x, b.y - l, b.z); return this.hook;
  }
  _twigs(T) {
    let j = 0; const few = clamp(9 / Math.max(2, this.total || this.lines.reduce((a, l) => a + reach(l.p), 0)), 0.6, 1.5); for (const l of this.lines) { const P = l.p, L = reach(P); if (L < 0.9) continue; for (let u = 0.3 * L; u < L * 0.97; u += (0.5 + this.r() * 0.35) / few) {
      const i = Math.min(P.length - 2, Math.round(u / L * (P.length - 1))), p = P[i], s = j++ % 2 ? 1 : -1, a = heading(P, i) + s * (0.7 + this.r() * 0.35), len = (0.35 + this.r() * 0.5) * (0.8 + 0.4 * few), z = ((j * 3) % 5 - 2) * 0.09, e = [p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len + 0.05], m = [p[0] + Math.cos(a - s * 0.3) * len * 0.5, p[1] + Math.sin(a - s * 0.3) * len * 0.5 + 0.04]; if (e[1] < 0.5) continue; const line = flow([p, m, e], 0.12), r = 0.16 + this.r() * 0.16, path = line.concat(curl(e[0], e[1], heading(line, line.length - 1), { r, turns: 2, dir: s, lead: r * 0.5, seg: 12 }).slice(1)), born = T + 0.9 * (i / P.length) + this.r() * 0.3;
      this._glue((q) => { cord(q, path, { w: 0.055, d: 0.17, z, face: j % 3 ? WHITE : SKY, edge: s, pen: 0.018, from: born, sec: 0.8 }); for (let k = 0; k < 7; k++) { const g = Math.min(path.length - 2, 1 + Math.floor(this.r() * path.length * 0.7)), c = path[g], v = this.r() < 0.5 ? 1 : -1, b = heading(path, g) + v * (0.7 + this.r() * 0.6), w = 0.15 + this.r() * 0.14, n = this.r(); q.on(M4(c[0] + Math.cos(b) * 0.03, c[1] + Math.sin(b) * 0.03, z + 0.1 + this.r() * 0.08, b, 1, (this.r() - 0.5) * 1.1)).card(leafPts(w, w * 0.56), { t: 0.016, thin: true, face: n < 0.24 ? ROSE : n < 0.62 ? WHITE : BLUE, from: born + 0.4 + this.r() * 0.6, sec: 0.5 }).on(null); } }); } }
  }
  get art() {
    const S = []; const thin = (s, k) => s.filter((_, i) => i % k === 0 || i === s.length - 1); for (const l of this.lines) { S.push(thin(l.way, 4)); if (l.other) S.push(thin(l.other, 4)); for (const r of l.rolls) S.push(thin(r.slice(0, Math.ceil(r.length * 0.66)), 2)); } let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const s of S) for (const q of s) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const f = 2 / Math.max(x1 - x0, y1 - y0, 1), n = (q) => [(q[0] - (x0 + x1) / 2) * f, (q[1] - (y0 + y1) / 2) * f]; return S.map((s) => s.map(n));
  }
  drift(y) { const h = Math.max(0, y) / 6, t = U.uTime.value * (1 - U.uStill.value), ph = (this.seed % 7) * 1.7; return h * h * (this.bend.x + 0.05 * U.uWind.value.y * (Math.sin(t * 0.8 + ph) + 0.45 * Math.sin(t * 1.9 + ph * 2 + y * 1.6))); }
  hookAt(i, out) { const h = this.hook; out.set(h.x + this.drift(h.y), h.y, h.z); return this.group.localToWorld(out); }
  hit(v) { this.bend.v += v; }
  update(dt) { this.t += dt; if (this.cur) this._follow(dt); else this.idle += dt; this.mesh.u.uGrow.value = this.t; const b = this.bend; b.v += (-b.x * 40 - b.v * 2.6) * dt; b.x += b.v * dt; this.mesh.u.uSway.value.w = b.x; }
}
export { rng, TAU, lerp, clamp, clamp01, smooth, blobPts, M4 };
