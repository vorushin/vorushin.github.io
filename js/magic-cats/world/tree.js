// Magic cats — trees. A trunk of rolled brown paper and a crown of a few soft balls covered with cut-paper
// leaves. A cat can walk on any crown: `tree.top(x, z)` is the height of the leaves in the tree's own
// (swaying) space, `tree.perch` says where the middle of the walkable part is and how wide it is. The tree
// answers: `hit()` bends it on a spring and sends a ripple through the leaves; `grow` (0 … 1) unrolls it.

import {
  Group, Mesh, InstancedMesh, BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, SphereGeometry, CatmullRomCurve3, Vector3, Vector4, Matrix4, Quaternion, Color, CircleGeometry,
  MeshBasicMaterial, mergeGeometries, LatheGeometry, Vector2, Sphere
} from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { Pen, cut, outline, at } from './kit.js';
import { rng, TAU, lerp, clamp, clamp01, smooth, ease } from '../util.js';

export const GREENS = {
  leaf: ['#1f7a3d', '#2f9a48', '#4cb552', '#8fd35a'], dark: ['#0f4a34', '#17633c', '#227a45', '#3f9a4c'], fresh: ['#3a9a3a', '#5fbf45', '#93d84e', '#d4ec6a'], olive: ['#4f7a2c', '#6f9a35', '#9bbd45', '#cfdc6c'],
  blue: ['#1c5c6e', '#2a7f86', '#46a59a', '#8fd6b4'], autumn: ['#b8481e', '#e0702a', '#f3a23a', '#ffd66b'], pink: ['#c8568c', '#e57fae', '#f7abc9', '#ffdbe6'], dream: ['#5fb4cf', '#86cde0', '#b4e4ee', '#ecfbff'], gold: ['#c98a1c', '#e9ae2c', '#fbd050', '#fff0a0']
};
// one leaf: folded along its rib, base at the origin, pointing along +x, face up (+y)
function leafGeo(long, wide, simple) {
  // u along the rib → [half width, height of the rib, height of the rim]: widest before the middle, tip turned down
  const L = long, W = wide * 0.5, S = [[0, 0.03, 0, 0], [0.12, 0.6, 0.035, 0.07], [0.3, 0.98, 0.07, 0.115], [0.52, 0.94, 0.08, 0.12], [0.72, 0.66, 0.06, 0.09], [0.88, 0.32, 0.02, 0.035], [1, 0, -0.04, -0.04]].filter((_, i) => !simple || i % 2 === 0), p = [], c = [];
  const v = (k, s, dark) => { const e = S[k]; p.push(L * e[0], L * (s ? e[3] : e[2]), s * W * e[1]); const q = dark ? 0.72 : 0.92 + 0.16 * e[0]; c.push(q, q, q); };
  for (let k = 0; k + 1 < S.length; k++) for (const s of [1, -1]) { const t = (...a) => (s > 0 ? a : [a[0], a[2], a[1]]).forEach((f) => f()); t(() => v(k, 0, 1), () => v(k, s), () => v(k + 1, 0, 1)); if (k + 2 < S.length) t(() => v(k, s), () => v(k + 1, s), () => v(k + 1, 0, 1)); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
const LEAF = {}; const leafShape = (simple) => { const k = simple ? 's' : 'f'; if (!LEAF[k]) { LEAF[k] = leafGeo(0.31, 0.2, simple); LEAF[k].userData.keep = true; } return LEAF[k]; };
const RIPPLE = {
  wind: true,
  pars: 'uniform vec4 uHit; uniform float uHitT; uniform float uGrow;',
  begin: `
    #ifdef USE_INSTANCING
      vec3 lp = instanceMatrix[3].xyz; float lh = fract(sin(dot(lp, vec3(12.9, 78.2, 37.7))) * 43758.5);
      float lk = length(transformed.xz) / 0.36, lt = uTime * (1.0 - uStill);
      float flap = sin(lt * (2.1 + 2.3 * lh) + lh * 40.0) * 0.045 * (0.4 + uWind.y) + sin(lt * 0.9 - lp.x * 1.4 + lh * 3.0) * 0.03;
      float hd = distance(lp, uHit.xyz), hr = uHit.w * exp(-uHitT * 3.4) * exp(-hd * 0.75);
      flap += hr * (sin(uHitT * 20.0 - hd * 5.0) * 0.17 + 0.12 * exp(-uHitT * 7.0));
      transformed.y += flap * lk * 0.9;
      transformed *= smoothstep(0.0, 0.25, uGrow * 1.25 - lh * 0.25);
    #endif`
};
const barkCache = {};
function bark(c, seed) {
  const k = c + seed % 3; if (barkCache[k]) return barkCache[k];
  const p = new Pen(2, 4, 128, seed), q = new Color(c), d = '#' + q.clone().multiplyScalar(0.45).getHexString(), l = '#' + q.clone().lerp(new Color('#ffdf9a'), 0.35).getHexString();
  p.fill([[0, 0], [2, 0], [2, 4], [0, 4]], c);
  for (let i = 0; i < 16; i++) p.spray(p.r() * 2, p.r() * 4, 0.3 + p.r() * 0.5, i % 2 ? d : l, 0.24);
  for (let i = 0; i < 13; i++) { const x = p.r() * 2, y0 = p.r() * 3.4 - 0.2, h = 0.4 + p.r() * 1.5, pts = []; for (let j = 0; j <= 6; j++) pts.push([x + Math.sin(j * 0.9 + i) * 0.05, y0 + h * j / 6]); p.ink(pts, 0.024 + p.r() * 0.024, '#2a1a1c', { close: false, wobble: 0.02 }); }
  p.speckle(0.35, d); const t = barkCache[k] = p.texture(); t.userData.keep = true; return t;
}

export class Tree {
  // {x, z, h: height of the crown's middle, r: its radius, colors, trunk, fruit, seed, tier, wide, lean, hollow, balls}
  constructor(o) {
    this.o = o; const r = rng((o.seed || 1) * 7919 + 13), R = this.R = o.r || 1.6, H = this.H = o.h || 4.6, tier = o.tier || { leaves: 1 };
    this.group = new Group(); this.group.position.set(o.x || 0, o.y || 0, o.z || 0);
    const wide = o.wide || 1.15, balls = this.balls = [];
    // the crown: one flat-topped cushion to walk on, and a ring of balls round it
    balls.push({ x: 0, y: H, z: 0, rx: R * 0.92 * wide, ry: R * 0.8, rz: R * 0.84 });
    const n = o.balls || 6; for (let i = 0; i < n; i++) { const a = (i + r() * 0.5) / n * TAU, q = R * (0.44 + r() * 0.13); balls.push({ x: Math.cos(a) * R * 0.74 * wide, y: H + (r() - 0.55) * R * 0.42, z: Math.sin(a) * R * 0.62, rx: q, ry: q * 0.92, rz: q }); }
    for (let i = 0; i < 2; i++) { const a = r() * TAU, q = R * (0.36 + r() * 0.1); balls.push({ x: Math.cos(a) * R * 0.4, y: H - R * (0.42 + r() * 0.12), z: Math.sin(a) * R * 0.3 + R * 0.12, rx: q, ry: q, rz: q }); }
    this.perch = { x: 0, z: 0, r: R * 0.92 * wide * 0.86, rz: R * 0.6, y: 0 }; this.perch.y = this.top(0, 0);
    const pal = (Array.isArray(o.colors) ? o.colors : GREENS[o.colors || 'leaf']).map((c) => new Color(c));
    // the inside: dark, so that gaps between leaves read as depth
    const core = mergeGeometries(balls.map((b) => { const g = new IcosahedronGeometry(1, 3); g.applyMatrix4(new Matrix4().makeScale(b.rx * 0.93, b.ry * 0.93, b.rz * 0.93).setPosition(b.x, b.y, b.z)); g.deleteAttribute('uv'); return g; }));
    this.core = new Mesh(core, paper({ color: pal[0].clone().multiplyScalar(0.6), grain: 0.8, wrap: 0.4 })); this.core.castShadow = true; this.core.receiveShadow = true;
    this.crown = new Group(); this.group.add(this.crown); this.crown.add(this.core);
    // leaves, laid like feathers: from the top down, tips out
    const spots = [], P = new Vector3(), N = new Vector3(), dens = 40 * (tier.leaves || 1) * (o.density || 1);
    for (const b of balls) {
      const area = 4 * Math.PI * Math.pow((Math.pow(b.rx * b.ry, 1.6) + Math.pow(b.rx * b.rz, 1.6) + Math.pow(b.ry * b.rz, 1.6)) / 3, 1 / 1.6), m = Math.round(area * dens);
      for (let i = 0; i < m; i++) {
        const y = 1 - 2 * (i + 0.5) / m, q = Math.sqrt(1 - y * y), a = i * 2.39996 + r() * 0.5;
        N.set(Math.cos(a) * q / b.rx, y / b.ry, Math.sin(a) * q / b.rz).normalize(); P.set(b.x + Math.cos(a) * q * b.rx * 0.97, b.y + y * b.ry * 0.97, b.z + Math.sin(a) * q * b.rz * 0.97);
        if (N.y < -0.75 || (N.z < -0.35 && N.y < 0.55 && !o.round)) continue;                    // (undersides and backs are never seen)
        let deep = 9; for (const c of balls) if (c !== b) { const e = Math.hypot((P.x - c.x) / c.rx, (P.y - c.y) / c.ry, (P.z - c.z) / c.rz); deep = Math.min(deep, e); }
        if (deep < 0.96) continue;
        spots.push({ p: P.clone(), n: N.clone(), deep });
      }
    }
    const mat = this.leafMat = paper({ vertexColors: true, side: DoubleSide, grain: 0, wrap: 0.42, thin: 0.55, rim: 0.12, vert: RIPPLE, key: 'leaf', uniforms: { uHit: { value: new Vector4(0, H, 0, 0) }, uHitT: { value: 9 }, uGrow: { value: 1 } } });
    const L = this.leaves = new InstancedMesh(leafShape((tier.leaves || 1) < 0.9), mat, spots.length), M = new Matrix4(), Q = new Quaternion(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), S = new Vector3(), C = new Color(), size = o.leaf || 1;
    spots.forEach((s, i) => {
      Y.copy(s.n); X.set(r() - 0.5, -1.15 + r() * 0.5, r() - 0.5).addScaledVector(Y, -Y.dot(X.set((r() - 0.5) * 1.5 + s.n.x * 0.8, -0.9, (r() - 0.5) * 1.5 + s.n.z * 0.8))).normalize();
      X.addScaledVector(Y, 0.24 + r() * 0.3).normalize(); Z.crossVectors(X, Y).normalize(); Y.crossVectors(Z, X);
      M.makeBasis(X, Y, Z); Q.setFromRotationMatrix(M); const k = size * (0.82 + r() * 0.5) * (R > 2 ? 1.1 : 1); S.set(k, k, k * (0.85 + r() * 0.3)); M.compose(s.p, Q, S); L.setMatrixAt(i, M);
      const h = clamp01((s.p.y - (H - R * 0.7)) / (R * 1.5)), v = clamp01(h * 0.8 + (r() - 0.5) * 0.46 + (s.n.y > 0.7 ? 0.1 : 0)), a = v * 3, j = Math.min(2, Math.floor(a));
      C.copy(pal[j]).lerp(pal[j + 1], a - j).multiplyScalar(lerp(0.62, 1.04, clamp01((s.deep - 0.96) / 0.3)) * lerp(0.75, 1.05, h)); L.setColorAt(i, C);
    });
    L.receiveShadow = true; L.boundingSphere = new Sphere(new Vector3(0, H, 0), R * 1.9 * wide); this.crown.add(L); this.spots = spots;
    // the trunk: rolled paper, wide at the foot, a little bent
    const tc = o.trunk || '#8a5a34', lean = (o.lean === undefined ? (r() - 0.5) * 0.35 : o.lean), tw = o.tw || R * 0.17, pts = [];
    for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push(new Vector2(tw * (1 + 1.25 * Math.pow(1 - t, 5) + 0.16 * Math.pow(1 - t, 1.5) + (t > 0.86 ? (t - 0.86) * 2.4 : 0)), t * (H - R * 0.38))); }
    const tg = new LatheGeometry(pts, 14), tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const t = tp.getY(i) / H, a = Math.atan2(tp.getZ(i), tp.getX(i)), f = 1 + Math.pow(1 - t, 6) * 0.34 * Math.sin(a * 5 + (o.seed || 1)); tp.setX(i, tp.getX(i) * f + Math.sin(t * 2.6) * lean * (1 - t) * 1.2); tp.setZ(i, tp.getZ(i) * f); } tg.computeVertexNormals();
    const tm = bark(tc, o.seed || 1); this.trunk = new Mesh(tg, paper({ map: tm, grain: 0.7, crayon: 0.2, wrap: 0.35 })); this.trunk.castShadow = true; this.trunk.receiveShadow = true; this.group.add(this.trunk);
    if (o.hollow) this._hollow(tw, o.hollow, lean);
    if (o.fruit) this._fruit(o.fruit, r);
    { const g = new Group(), stem = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.02, 0.14, 0), new Vector3(-0.01, 0.27, 0.01)]), pts2 = stem.getPoints(8), sg = mergeGeometries(pts2.slice(1).map((p, i) => { const q = new IcosahedronGeometry(0.02 - i * 0.0009, 0); q.translate(p.x, p.y, p.z); q.deleteAttribute('uv'); return q; })), gm = paper({ color: '#7ccf4a', grain: 0.3, side: DoubleSide, thin: 0.5, rim: 0.5 }); g.add(new Mesh(sg, gm)); for (const s of [-1, 1]) { const l = new Mesh(leafShape(), paper({ vertexColors: true, color: s < 0 ? '#8fe052' : '#a8ec66', side: DoubleSide, thin: 0.6, rim: 0.4 })); l.position.set(-0.01, 0.26, 0.01); l.rotation.set(0, s < 0 ? Math.PI : 0, 0.5); l.scale.setScalar(0.95); l.castShadow = true; g.add(l); } const soil = new Mesh(new SphereGeometry(0.24, 14, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.28, 0.8), paper({ color: '#6b4a34', grain: 1 })); g.add(soil); g.visible = false; this.sprout = g; this.group.add(g); }
    this.sx = { x: 0, v: 0 }; this.sz = { x: 0, v: 0 }; this.dip = { x: 0, v: 0 }; this.load = 0; this.grow = 1; this.seed = o.seed || 1; this._g = 1;
  }
  // height of the leaves over (x, z) in the tree's own space; null beside the crown
  top(x, z) { let y = -1e9; for (const b of this.balls) { const u = (x - b.x) / b.rx, w = (z - b.z) / b.rz, q = 1 - u * u - w * w; if (q > 0) y = Math.max(y, b.y + b.ry * Math.sqrt(q)); } return y < -1e8 ? null : y + 0.035; }
  _hollow(tw, k, lean) {                                         // someone lives in the old tree
    const g = new Group(), y = this.H * (k.y || 0.44), h = new Mesh(new CircleGeometry(1, 26), new MeshBasicMaterial({ color: 0x07060f })); h.scale.set(tw * 0.62, tw * 0.86, 1); g.add(h);
    const ring = new Mesh(new CircleGeometry(1, 26), paper({ color: '#5b3b2a', grain: 1 })); ring.scale.set(tw * 0.76, tw * 1.02, 1); ring.position.z = -0.012; g.add(ring);
    this.owl = []; for (const s of [-1, 1]) { const e = new Group(), w = new Mesh(new SphereGeometry(1, 16, 12), new MeshBasicMaterial({ color: 0xffffff })), p = new Mesh(new SphereGeometry(1, 12, 10), new MeshBasicMaterial({ color: 0x0b0910 })); w.scale.set(tw * 0.16, tw * 0.17, tw * 0.06); p.scale.set(tw * 0.065, tw * 0.07, tw * 0.05); p.position.z = tw * 0.04; e.add(w, p); e.position.set(s * tw * 0.22, 0, 0.02); e.p = p; g.add(e); this.owl.push(e); }
    g.position.set(Math.sin(y / this.H * 2.6) * lean * (1 - y / this.H) * 1.2, y, tw * (1.02 + 0.16 * (1 - y / this.H) + 1.25 * Math.pow(1 - y / this.H, 5) + 0.16)); g.rotation.x = -0.12; this.group.add(g); this._bl = 2;
  }
  _fruit(kind, r) {
    const F = { heart: ['#e8333c', '#ff5b55', 0.13], berry: ['#d8303a', '#f2545b', 0.055], pear: ['#d9c93a', '#f0e35a', 0.12], blossom: ['#ffc4dc', '#fff2f7', 0.12], orange: ['#ff9a2e', '#ffc04d', 0.11], plum: ['#7a3fa0', '#a566c8', 0.09], lantern: ['#ffd66b', '#fff0a8', 0.13] }[kind], s = F[2];
    let g;
    if (kind === 'heart') { const sh = outline(Array.from({ length: 26 }, (_, i) => { const t = i / 26 * TAU; return [0.062 * 16 * Math.pow(Math.sin(t), 3) * 0.135 / 0.13 * s * 7.6 / 8, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.0625 * s]; })); g = cut(sh, 0.05, { bevel: 0.02 }); g.translate(0, 0, -0.02); }
    else if (kind === 'blossom') { const sh = outline(Array.from({ length: 30 }, (_, i) => { const t = i / 30 * TAU, q = s * (0.62 + 0.38 * Math.abs(Math.cos(t * 2.5))); return [Math.cos(t) * q, Math.sin(t) * q]; })); g = cut(sh, 0.015); }
    else if (kind === 'pear') { g = new LatheGeometry([[0, -1], [0.62, -0.86], [0.8, -0.4], [0.62, 0.08], [0.36, 0.5], [0.24, 0.86], [0, 0.95]].map((p) => new Vector2(p[0] * s, p[1] * s * 1.15)), 12); }
    else g = new IcosahedronGeometry(s, 2);
    const want = Math.round((kind === 'berry' ? 60 : kind === 'blossom' ? 46 : 17) * Math.min(1.6, this.R / 1.5)), list = this.spots.filter((p) => p.n.z > 0.1 && p.n.y < 0.86 && p.deep > 1.02), I = this.fruit = new InstancedMesh(g, paper({ color: '#ffffff', grain: 0.4, wrap: 0.4, rim: 0.5, emissive: kind === 'lantern' ? '#ffb84a' : undefined, emissiveIntensity: 1.6 }), Math.min(want, list.length)), M = new Matrix4(), Q = new Quaternion(), used = [], Zz = new Vector3(0, 0, 1), C = new Color();
    let n = 0; for (let k = 0; k < 900 && n < I.count; k++) { const p = list[Math.floor(r() * list.length)]; if (used.some((u) => u.distanceTo(p.p) < s * (kind === 'berry' ? 3.4 : 3.1))) continue; used.push(p.p); const q = p.n.clone().multiplyScalar(0.12 + s * 0.35).add(p.p); Q.setFromUnitVectors(Zz, p.n.clone().setY(p.n.y * 0.5).normalize()); M.compose(q, Q, new Vector3(1, 1, 1).multiplyScalar(0.85 + r() * 0.35)); I.setMatrixAt(n, M); I.setColorAt(n, C.set(F[0]).lerp(new Color(F[1]), r())); n++; }
    I.count = n; I.boundingSphere = new Sphere(new Vector3(0, this.H, 0), this.R * 2); this.crown.add(I);
  }
  // someone lands, jumps off, brushes past: p in world space
  hit(p, power) {
    const l = this.group.worldToLocal(new Vector3(p.x, p.y, p.z)), u = this.leafMat.userData.own; u.uHit.value.set(l.x, l.y, l.z, power); u.uHitT.value = 0;
    this.sx.v += clamp(l.x / this.R, -1, 1) * power * 0.32; this.sz.v += clamp(l.z / this.R, -1, 1) * power * 0.2; this.dip.v -= power * 0.75;
  }
  update(dt, t, wind) {
    const u = this.leafMat.userData.own; u.uHitT.value += dt; u.uGrow.value = this.grow;
    for (const s of [this.sx, this.sz]) { s.v += (-s.x * 46 - s.v * 3.3) * dt; s.x += s.v * dt; }
    this.dip.v += (-(this.dip.x + this.load * 0.035) * 90 - this.dip.v * 6) * dt; this.dip.x += this.dip.v * dt;
    const w = (wind === undefined ? 0.35 : wind) * 0.03, a = Math.sin(t * 0.8 + this.seed * 1.7) + 0.4 * Math.sin(t * 1.9 + this.seed);
    this.group.rotation.set(this.sz.x * 0.12, 0, -(this.sx.x * 0.12 + a * w * 0.5));
    this.crown.position.y = this.dip.x * 0.22;
    const baby = this.grow < 0.14; if (baby !== this._baby) { this._baby = baby; this.sprout.visible = baby; this.crown.visible = this.trunk.visible = !baby; } if (baby) { this.sprout.rotation.z = Math.sin(t * 2.1) * 0.08; this.sprout.scale.setScalar(0.9 + 2.2 * Math.max(0, this.grow - 0.1) / 0.04 * 0.2); }
    if (this.grow !== this._g) { this._g = this.grow; const g = this.grow, e = ease.outBack(clamp01(g * 1.05)); this.trunk.scale.set(lerp(0.25, 1, smooth(g)), Math.max(0.001, lerp(0, 1, ease.outCubic(clamp01(g * 1.5)))), lerp(0.25, 1, smooth(g))); this.crown.scale.setScalar(Math.max(0.001, e)); this._cy = -(1 - ease.outCubic(clamp01(g * 1.5))) * this.H * 0.98; }
    if (this._g < 1) { this.crown.position.y += this.H * (1 - this.crown.scale.y) + this._cy * 1; }
    if (this.owl) { this._bl -= dt; if (this._bl < -0.14) this._bl = 1.5 + Math.random() * 4; const q = this._bl < 0 ? 0.08 : 1; for (const e of this.owl) { e.scale.y += (q - e.scale.y) * Math.min(1, dt * 26); if (this.watch) { const v = this.group.worldToLocal(this._wv ? this._wv.copy(this.watch) : (this._wv = this.watch.clone())), d = Math.atan2(v.x - e.parent.position.x, 3), f = Math.atan2(v.y - e.parent.position.y, 5); e.p.position.x = Math.sin(d) * 0.045 * this.R * 0.5; e.p.position.y = Math.sin(f) * 0.05 * this.R * 0.5; } } }
  }
}
