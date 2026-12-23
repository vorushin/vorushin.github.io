// Magic cats — people: cloth dolls with yarn hair and a drawn face. A doll stands on y = 0 and faces +z.
// A scene sets `mood` (the face), `pose` (what the body does), `arms.L / arms.R` (a point to reach for, in the doll's own
// space, or a name from ARMS) and `look` (a point in the world); springs do the rest.

import {
  Group, Mesh, SphereGeometry, CapsuleGeometry, LatheGeometry, TorusGeometry, BufferGeometry, Float32BufferAttribute, Vector2, Vector3, Quaternion,
  Matrix4, Color, CatmullRomCurve3, MeshBasicMaterial, mergeGeometries, CylinderGeometry
} from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { canvas, picture, tinted, at } from '../world/kit.js';
const joined = (list) => mergeGeometries(list.map(([g, m]) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); if (m) q.applyMatrix4(m); return q; }));      // (parts that never move against each other are one mesh)
import { rng, TAU, clamp, clamp01, lerp, smooth, hash } from '../util.js';

export const PEOPLE = {
  rose: { hair: ['pigtails', '#ef7426', '#ff9a3f'], skin: '#ffd9bf', dress: ['#3f86cf', 'dots', '#bfe0ff'], shoes: '#c9473c' },
  flame: { hair: ['spiky', '#f0541e', '#ffb02e'], skin: '#ffd6b8', shirt: ['#e0a528', 'plain'], legs: '#2f5fae', shoes: '#d8382e' },
  curly: { hair: ['curls', '#2a1a1c', '#4a2c26'], skin: '#a86c48', shirt: ['#4caf6a', 'stripes', '#e9f7d8'], legs: '#5a4a8e', shoes: '#f0b93a' },
  braid: { hair: ['braid', '#2b2030', '#4b3448'], skin: '#f1c39c', dress: ['#f2c13c', 'dots', '#fff3c8'], shoes: '#7a4fa0' },
  blond: { hair: ['bob', '#f3cf62', '#ffe79a'], skin: '#ffe0cc', dress: ['#e87fae', 'stripes', '#ffd3e4'], shoes: '#5a8fd0' },
  brother: { hair: ['short', '#7a4a2c', '#9a6238'], skin: '#ffd6bb', shirt: ['#5a7fd0', 'stripes', '#dfe9ff'], legs: '#4a4a62', shoes: '#c9473c', tall: 1.18 },
  papa: { adult: 1, hair: ['short', '#5f3f2c', '#7c553a'], skin: '#f7cfb0', shirt: ['#3f7f78', 'knit', '#5fa098'], legs: '#4c5470', shoes: '#6b4a36', beard: '#6b4833' },
  mama: { adult: 1, hair: ['long', '#7a4128', '#a55c34'], skin: '#fdd9c0', dress: ['#b8476a', 'dots', '#ffd0dc'], shoes: '#7a3f56' },
  grandma: { adult: 0.94, hair: ['bun', '#dfe0ea', '#ffffff'], skin: '#f6d2ba', dress: ['#7a6ab8', 'dots', '#d9d2ff'], shoes: '#5a4a7e', glasses: 1 },
  grandpa: { adult: 0.98, hair: ['cap', '#4f6f52', '#6a8f68'], skin: '#f3c9ab', shirt: ['#b8863c', 'knit', '#d9ab5c'], legs: '#5e5348', shoes: '#5a4030', moustache: '#f1f1f4' },
  sailor: { hair: ['short', '#6b4a2e', '#8b6238'], skin: '#ffdcc2', shirt: ['#ffffff', 'stripes', '#5f8fd6'], legs: '#d9b98a', shoes: '#d9b98a', tall: 1.2 }
};

// ── faces ── eight on one picture: open, blink, happy, asleep, wonder, wistful, talking, yawn
const FACE = { open: 0, blink: 1, happy: 2, sleep: 3, wonder: 4, wistful: 5, talk: 6, yawn: 7 };
let FACES = null;
function faces() {
  if (FACES) return FACES; const n = 256, c = canvas(n * 4, n * 2), x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; const ink = '#33202c';
  for (let i = 0; i < 8; i++) {
    x.save(); x.translate((i % 4) * n + n / 2, Math.floor(i / 4) * n + n / 2); x.scale(n / 256, n / 256);
    for (const s of [-1, 1]) { const g = x.createRadialGradient(s * 74, 34, 0, s * 74, 34, 34); g.addColorStop(0, 'rgba(244,110,110,.55)'); g.addColorStop(1, 'rgba(244,110,110,0)'); x.fillStyle = g; x.fillRect(s * 74 - 36, -2, 72, 72); }
    x.strokeStyle = x.fillStyle = ink; x.lineWidth = 7;
    const eye = (s, r) => { x.fillStyle = ink; x.beginPath(); x.ellipse(s * 47, -4, r, r * 1.2, 0, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(s * 47 - r * 0.28, -4 - r * 0.5, r * 0.36, 0, TAU); x.fill(); x.beginPath(); x.arc(s * 47 + r * 0.34, -4 + r * 0.44, r * 0.17, 0, TAU); x.fill(); };
    const arcE = (s, up) => { x.beginPath(); x.arc(s * 47, up ? 8 : -12, 20, up ? Math.PI * 1.12 : Math.PI * 0.12, up ? Math.PI * 1.88 : Math.PI * 0.88); x.stroke(); };
    const mouth = (w, d, o) => { x.beginPath(); x.moveTo(-w, 52); x.quadraticCurveTo(0, 52 + d, w, 52); if (o) { x.closePath(); x.fillStyle = '#8e2f3f'; x.fill(); x.stroke(); x.fillStyle = '#ff9aa4'; x.beginPath(); x.ellipse(0, 52 + d * 0.44, w * 0.5, d * 0.14, 0, 0, TAU); x.fill(); } else x.stroke(); };
    const brow = (s, h, t) => { x.lineWidth = 5; x.beginPath(); x.moveTo(s * 62, -40 - h + t); x.quadraticCurveTo(s * 47, -48 - h, s * 32, -41 - h - t); x.stroke(); x.lineWidth = 7; };
    if (i === 0) { eye(-1, 15); eye(1, 15); mouth(22, 22); brow(-1, 0, 0); brow(1, 0, 0); }
    if (i === 1) { arcE(-1, 0); arcE(1, 0); mouth(22, 22); brow(-1, -2, 0); brow(1, -2, 0); }
    if (i === 2) { arcE(-1, 1); arcE(1, 1); mouth(30, 46, 1); brow(-1, 6, 0); brow(1, 6, 0); }
    if (i === 3) { arcE(-1, 0); arcE(1, 0); mouth(13, 9); }
    if (i === 4) { eye(-1, 19); eye(1, 19); x.fillStyle = '#8e2f3f'; x.beginPath(); x.ellipse(0, 62, 11, 14, 0, 0, TAU); x.fill(); x.stroke(); brow(-1, 13, 0); brow(1, 13, 0); }
    if (i === 5) { eye(-1, 14); eye(1, 14); mouth(16, -9); brow(-1, 2, 6); brow(1, 2, 6); }
    if (i === 6) { eye(-1, 15); eye(1, 15); mouth(18, 30, 1); brow(-1, 4, 0); brow(1, 4, 0); }
    if (i === 7) { arcE(-1, 0); arcE(1, 0); x.fillStyle = '#8e2f3f'; x.beginPath(); x.ellipse(0, 64, 20, 25, 0, 0, TAU); x.fill(); x.stroke(); brow(-1, 8, 0); brow(1, 8, 0); }
    x.restore();
  }
  FACES = picture(c); FACES.userData.keep = true; return FACES;
}
const CLOTH = {};
function cloth(c, kind, c2) {
  const k = c + kind + c2; if (CLOTH[k]) return CLOTH[k]; const n = 128, q = canvas(n, n), x = q.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, n, n); x.fillStyle = x.strokeStyle = c2 || '#fff';
  if (kind === 'dots') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc((i + (j % 2 ? 0.75 : 0.25)) * 32, (j + 0.5) * 32, 5.5, 0, TAU); x.fill(); }
  if (kind === 'stripes') for (let j = 0; j < 4; j++) x.fillRect(0, j * 32 + 6, n, 13);
  if (kind === 'knit') { x.lineWidth = 3; x.globalAlpha = 0.5; for (let i = 0; i < 8; i++) for (let j = 0; j < 10; j++) { x.beginPath(); x.moveTo(i * 16 + 2, j * 13); x.lineTo(i * 16 + 8, j * 13 + 8); x.lineTo(i * 16 + 14, j * 13); x.stroke(); } }
  const t = picture(q); t.wrapS = t.wrapT = 1000; t.userData.keep = true; return (CLOTH[k] = t);
}

// a strand of yarn through points, thinning from r0 to r1
function strand(pts, r0, r1, seg) {
  const c = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), n = seg || 7, m = 5, p = [], nn = [], ix = [], P = new Vector3(), T = new Vector3(), A = new Vector3(), B = new Vector3(), up = new Vector3(0.3, 0.2, 1).normalize();
  for (let i = 0; i <= n; i++) { const t = i / n, r = lerp(r0, r1, t * t); c.getPoint(t, P); c.getTangent(t, T); A.crossVectors(T, up).normalize(); B.crossVectors(T, A); for (let j = 0; j < m; j++) { const a = j / m * TAU, x = Math.cos(a), y = Math.sin(a), q = [A.x * x + B.x * y, A.y * x + B.y * y, A.z * x + B.z * y]; p.push(P.x + q[0] * r, P.y + q[1] * r, P.z + q[2] * r); nn.push(...q); if (i < n) { const u = i * m + j, v = i * m + (j + 1) % m; ix.push(u, v, u + m, v, v + m, u + m); } } }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(nn, 3)); g.setIndex(ix); return g;
}
const onHead = (R, th, ph, k) => { const q = R * (k || 1.02); return [Math.sin(ph) * Math.sin(th) * q, Math.cos(th) * q, Math.cos(ph) * Math.sin(th) * q]; };       // th from the crown down, ph round from the face

// the skin under the hair, in the hair's colour, down to a soft hairline: high over the face, low at the neck
function scalp(R, k, low) { const p = [], ix = [], n = 40, m = 9; for (let i = 0; i <= n; i++) { const ph = i / n * TAU, f = Math.min(ph, TAU - ph), lim = lerp(0.92, low, smooth(clamp01((f - 0.8) / 1.1))); for (let j = 0; j <= m; j++) p.push(...onHead(R, lim * j / m, ph, j === m ? 0.985 : k)); if (i < n) for (let j = 0; j < m; j++) { const c = i * (m + 1) + j; ix.push(c, c + 1, c + m + 1, c + 1, c + m + 2, c + m + 1); } } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }

function hairOf(kind, c1, c2, R, seed) {
  const r = rng(seed), out = [], a = new Color(c1), b = new Color(c2), col = () => a.clone().lerp(b, r()).multiplyScalar(0.86 + r() * 0.24), S = (pts, r0, r1, n) => out.push([strand(pts, r0 * R, r1 * R, n), col()]);
  const w = 0.078;
  if (kind === 'pigtails' || kind === 'braid' || kind === 'bun' || kind === 'long' || kind === 'bob') {
    out.push([scalp(R, 1.035, 2.0), a.clone().multiplyScalar(0.72)]);
  }
  if (kind === 'pigtails') {
    for (const s of [-1, 1]) { for (let i = 0; i < 15; i++) { const u = i / 14, ph = lerp(0.0, Math.PI, u); S([onHead(R, 0.12 + 0.5 * Math.abs(u - 0.3), ph * s * 0.05 + (u > 0.5 ? Math.PI : 0), 1.04), onHead(R, 0.95, s * lerp(0.62, 2.5, u), 1.07), onHead(R, 1.42, s * lerp(1.2, 1.85, u), 1.08)], w, w * 0.9); }
      const e = [s * R * 1.08, R * 0.1, -R * 0.06]; for (let i = 0; i < 13; i++) { const q = i / 13 * TAU, d = 0.1 + r() * 0.1, y = Math.cos(q) * d, z = Math.sin(q) * d; S([e, [e[0] + s * R * 0.42, e[1] + (0.2 + y * 1.6) * R, e[2] + z * 1.7 * R], [e[0] + s * R * 0.92, e[1] + (0.12 + y * 2.6 + (r() - 0.5) * 0.12) * R, e[2] + z * 2.8 * R], [e[0] + s * R * (1.2 + r() * 0.16), e[1] + (-0.12 + y * 2.6) * R, e[2] + z * 2.4 * R]], w * 1.12, w * 0.3, 8); }
      out.push([new TorusGeometry(R * 0.15, R * 0.065, 8, 14).rotateY(Math.PI / 2).translate(e[0] + s * R * 0.05, e[1], e[2]), new Color('#d8383e')]); }
    for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9 * 2 - 1; S([onHead(R, 0.2, u * 0.4, 1.04), onHead(R, 0.7, u * 0.72, 1.1), onHead(R, 1.06 + 0.06 * Math.abs(u), u * 0.86, 1.05)], w, w * 0.6); }
  } else if (kind === 'bob' || kind === 'long' || kind === 'braid' || kind === 'bun') {
    const L = kind === 'long' ? 2.15 : kind === 'bob' ? 1.95 : 1.6;
    for (let i = 0; i < 40; i++) { const ph = lerp(0.82, TAU - 0.82, i / 39), back = Math.abs(ph - Math.PI) < 1.4; if (kind === 'bun') S([onHead(R, L * 0.98, ph, 1.05), onHead(R, 0.95, ph, 1.08), onHead(R, 0.3, ph, 1.12)], w, w * 0.8); else S([onHead(R, 0.1, ph, 1.04), onHead(R, 0.8, ph, 1.09), onHead(R, 1.45, ph, 1.1), onHead(R, L, ph, kind === 'long' && back ? 1.28 : 1.14)], w, w * 0.75); if (kind === 'long' && back) { const p = onHead(R, L, ph, 1.28); S([p, [p[0] * 1.02, p[1] - R * 0.5, p[2] - R * 0.03], [p[0] * 0.9, p[1] - R * (0.95 + r() * 0.2), p[2]]], w, w * 0.4, 5); } }
    for (let i = 0; i < 12; i++) { const u = (i + 0.5) / 12 * 2 - 1; if (kind === 'bun') S([onHead(R, 0.96, u * 0.95, 1.05), onHead(R, 0.6, u * 0.8, 1.1), onHead(R, 0.24, u * 0.6, 1.12)], w, w * 0.8); else S([onHead(R, 0.12, u * 0.5, 1.04), onHead(R, 0.68, u * 0.78, 1.11), onHead(R, 1.12 + r() * 0.05, u * 0.92, 1.06)], w, w * 0.6); }
    if (kind === 'bun') for (let i = 0; i < 13; i++) { const q = i / 13 * TAU; out.push([new TorusGeometry(R * 0.2, R * 0.07, 6, 14).rotateX(q).rotateY(q * 1.7).translate(0, R * 1.24, -R * 0.12), col()]); }
    if (kind === 'braid') { for (let k = 0; k < 7; k++) for (const s of [-1, 1]) out.push([new SphereGeometry(R * (0.17 - k * 0.011), 9, 7).scale(1.15, 0.86, 0.8).rotateZ(s * 0.7).translate(R * 0.56 + s * R * 0.07 + k * R * 0.02, -R * (0.42 + k * 0.2 + (s > 0 ? 0.1 : 0)), R * (0.62 - k * 0.01)), col()]); out.push([new SphereGeometry(R * 0.1, 8, 6).translate(R * 0.7, -R * 1.88, R * 0.56), new Color('#e8455a')]); }
  } else if (kind === 'curls') {
    out.push([scalp(R, 1.04, 1.95), a.clone().multiplyScalar(0.7)]); for (let i = 0; i < 92; i++) { const y = 1 - (i + 0.5) / 92 * 1.24, th = Math.acos(clamp(y, -1, 1)), ph = i * 2.39996; const front = Math.cos(ph) * Math.sin(th); if (th > 1.02 && front > 0.42) continue; const p = onHead(R, th, ph, 1.12 + r() * 0.05); out.push([new TorusGeometry(R * (0.1 + r() * 0.035), R * 0.062, 6, 9).rotateX(r() * 3).rotateY(r() * 3).translate(...p), col()]); }
  } else if (kind === 'spiky') {
    out.push([scalp(R, 1.03, 1.75), a.clone().multiplyScalar(0.75)]); for (let i = 0; i < 64; i++) { const u = (i + 0.5) / 64, th = 1.28 * Math.sqrt(u), ph = i * 2.39996, p = onHead(R, th, ph, 1.0), up = 0.46 + r() * 0.42; if (th > 0.98 && Math.cos(ph) > 0.35) continue; const lean = [p[0] * 0.32, 0, p[2] * 0.3 + (r() - 0.5) * R * 0.1]; S([p, [p[0] + lean[0] * 0.6, p[1] + R * up * 0.62, p[2] + lean[2] * 0.6], [p[0] + lean[0] * 0.8 + (r() - 0.5) * R * 0.14, p[1] + R * up * 1.25, p[2] + lean[2] * 0.6]], w * 1.55, w * 0.1, 5); }
  } else if (kind === 'short') {
    out.push([scalp(R, 1.035, 1.85), a.clone().multiplyScalar(0.72)]); for (let i = 0; i < 84; i++) { const u = (i + 0.5) / 84, th = 1.62 * Math.sqrt(u), ph = i * 2.39996, f = Math.cos(ph); if (th > 0.98 && f > 0.4) continue; const e = 0.34; S([onHead(R, th * 0.86, ph, 1.05), onHead(R, th + e * 0.5, ph + 0.18, 1.1), onHead(R, th + e, ph + 0.3, 1.05)], w * 1.02, w * 0.45, 4); }
    for (let i = 0; i < 8; i++) { const u = (i + 0.5) / 8 * 2 - 1; S([onHead(R, 0.34, u * 0.7 - 0.3, 1.05), onHead(R, 0.72, u * 0.72, 1.14), onHead(R, 0.96 + r() * 0.06, u * 0.86 + 0.16, 1.06)], w, w * 0.45, 5); }
  } else if (kind === 'cap') {
    const g = new SphereGeometry(R * 1.1, 24, 10, 0, TAU, 0, 1.18).scale(1.04, 0.9, 1.06).rotateX(0.1); out.push([g, a.clone()]); out.push([new CylinderGeometry(R * 0.72, R * 0.8, R * 0.08, 20, 1, false, -1.1, 2.2).translate(0, R * 0.42, R * 0.5).rotateX(0.16), a.clone().multiplyScalar(0.8)]); out.push([new SphereGeometry(R * 0.09, 8, 6).translate(0, R * 1.0, -R * 0.1), a.clone().multiplyScalar(0.8)]);
    for (let i = 0; i < 18; i++) { const ph = lerp(1.35, TAU - 1.35, i / 17); out.push([strand([onHead(R, 1.12, ph, 1.05), onHead(R, 1.35, ph, 1.1), onHead(R, 1.56, ph, 1.05)], w * R, w * R * 0.5, 4), new Color('#eceaf0')]); }
  }
  return tinted(out);
}

// arms: where a hand goes, from its own shoulder, in arm lengths (x outwards, y up, z forward)
export const ARMS = { down: [0.13, -0.97, 0.07], wave: [0.5, 0.74, 0.22], up: [0.32, 0.92, 0.08], hold: [-0.16, -0.32, 0.74], reach: [-0.08, 0.05, 0.95], hug: [-0.42, -0.16, 0.6], read: [-0.18, -0.36, 0.56], hang: [-0.1, 0.98, 0.06], cheek: [-0.12, 0.42, 0.5], hips: [0.3, -0.6, 0.0], point: [0.12, 0.18, 0.95], clap: [-0.36, -0.06, 0.66], sleep: [-0.05, 0.12, 0.42], rest: [0.1, -0.42, 0.62] };
const QX = new Quaternion(), QY = new Quaternion(), V = new Vector3(), W = new Vector3(), D = new Vector3(), N = new Vector3(), DN = new Vector3(0, -1, 0), M = new Matrix4();
const sp = (x, k, d) => ({ x, v: 0, t: x, k: k || 80, d: d || 14, step(dt) { this.v += ((this.t - this.x) * this.k - this.v * this.d) * dt; this.x += this.v * dt; return this.x; } });

export class Doll {
  constructor(kind, o) {
    o = o || {}; const K = this.k = Object.assign({}, PEOPLE[kind], o.look || {}); this.kind = kind; const ad = K.adult || 0, sc = (K.tall || 1) * (ad || 1);
    this.group = new Group(); this.group.scale.setScalar(sc * (o.size || 1)); this.pos = this.group.position; this.yaw = o.yaw || 0;
    const D0 = this.d = ad ? { hip: 0.82, chest: 1.36, neck: 1.52, head: 1.8, R: 0.265, sh: 0.2, a1: 0.32, a2: 0.3, l1: 0.4, l2: 0.38, ar: 0.062, lr: 0.075 } : { hip: 0.36, chest: 0.76, neck: 0.87, head: 1.14, R: 0.275, sh: 0.145, a1: 0.185, a2: 0.18, l1: 0.17, l2: 0.16, ar: 0.052, lr: 0.06 };
    const skin = paper({ color: K.skin, grain: 0.3, wrap: 0.45, rim: 0.5 }), top = K.dress || K.shirt, cl = paper({ map: cloth(top[0], top[1], top[2]), grain: 0.5, wrap: 0.42, rim: 0.4 }), sleeve = paper({ color: top[0], grain: 0.6, wrap: 0.42, rim: 0.4 }), legM = K.dress ? paper({ color: '#f6efe6', grain: 0.4, wrap: 0.4 }) : paper({ color: K.legs, grain: 0.6, wrap: 0.4 }), shoe = paper({ color: K.shoes, grain: 0.3, wrap: 0.4, rim: 0.6 });
    const mesh = (g, m, par) => { const q = new Mesh(g, m); q.castShadow = q.receiveShadow = true; par.add(q); return q; };
    // trunk
    const hips = this.hips = new Group(); hips.position.y = D0.hip; this.group.add(hips); const H = D0.neck - D0.hip, prof = K.dress ? (ad ? [[0.0, -0.36], [0.34, -0.36], [0.27, -0.06], [0.185, H * 0.38], [0.2, H * 0.66], [0.17, H * 0.88], [0.075, H * 1.02], [0, H * 1.03]] : [[0, -0.12], [0.28, -0.12], [0.225, 0.08], [0.165, H * 0.52], [0.155, H * 0.76], [0.075, H * 1.0], [0, H * 1.02]]) : (ad ? [[0, -0.08], [0.17, -0.07], [0.205, 0.05], [0.205, H * 0.4], [0.215, H * 0.7], [0.17, H * 0.9], [0.08, H * 1.02], [0, H * 1.03]] : [[0, -0.06], [0.15, -0.05], [0.172, 0.05], [0.165, H * 0.5], [0.155, H * 0.78], [0.075, H * 1.0], [0, H * 1.02]]);
    const tg = new LatheGeometry(new CatmullRomCurve3(prof.map((p) => new Vector3(p[0], p[1], 0))).getPoints(22).map((p) => new Vector2(Math.max(0, p.x), p.y)), 22); tg.scale(1, 1, 0.84); { const uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 2.4); } this.trunk = mesh(tg, cl, hips);
    const chest = this.chest = new Group(); chest.position.y = D0.chest - D0.hip; hips.add(chest);
    // head
    const head = this.head = new Group(); head.position.y = D0.neck - D0.chest; chest.add(head); const R = D0.R, sk = this.skull = new Group(); sk.position.y = D0.head - D0.neck; head.add(sk);
    const sg = new SphereGeometry(R, 28, 20); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / R; const f = 1 + 0.05 * smooth(clamp01((0.1 - y))) - 0.05 * Math.max(0, y); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f * 0.97); } sg.computeVertexNormals(); }
    mesh(joined([[sg], [new CylinderGeometry(R * 0.26, R * 0.3, R * 0.6, 12), at(0, 0.02 - sk.position.y, 0)], [new SphereGeometry(R * 0.17, 10, 8), at(-R, -R * 0.08, 0, 0, 0, 0, 0.5, 1, 0.8)], [new SphereGeometry(R * 0.17, 10, 8), at(R, -R * 0.08, 0, 0, 0, 0, 0.5, 1, 0.8)], [new SphereGeometry(R * 0.09, 10, 8), at(0, -R * 0.1, R * 0.99, 0, 0, 0, 1.1, 0.85, 0.7)]]), skin, sk);
    const fg = new SphereGeometry(R * 1.012, 20, 16, Math.PI * 0.5 - 0.86, 1.72, 0.76, 1.62); fg.scale(1.012, 1, 0.985); this.uF = { value: new Vector2(0, 0) };
    this.face = new Mesh(fg, paper({ map: faces(), transparent: true, depthWrite: false, grain: 0, wrap: 0.6, rim: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, key: 'face', uniforms: { uF: this.uF }, vert: { pars: 'uniform vec2 uF;', end: 'vMapUv = (vec2(uv.x, uv.y) + vec2(uF.x, 1.0 - uF.y)) * vec2(0.25, 0.5);' } })); this.face.renderOrder = 2; sk.add(this.face);
    const hr = mesh(hairOf(K.hair[0], K.hair[1], K.hair[2], R, (kind.length * 37 + 5)), paper({ vertexColors: true, grain: 0.9, scale: 3, wrap: 0.42, rim: 0.7, side: DoubleSide }), sk); this.hair = hr;
    if (K.beard) { const l = []; const rr = rng(3); for (let i = 0; i < 34; i++) { const u = (i % 17) / 16 * 2 - 1, k = i < 17 ? 0 : 1; l.push([strand([onHead(R, 2.12 + 0.12 * k - 0.62 * u * u, u * 1.22, 1.02), onHead(R, 2.36 + 0.1 * k - 0.4 * u * u, u * 1.16, 1.09), onHead(R, 2.66 - 0.3 * u * u, u * 1.05, 1.03)], R * 0.07, R * 0.03, 4), new Color(K.beard).multiplyScalar(0.85 + rr() * 0.3)]); } mesh(tinted(l), hr.material, sk); }
    if (K.moustache) { const l = []; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) l.push([strand([[s * R * 0.03, -R * (0.24 + i * 0.02), R * 0.98], [s * R * 0.24, -R * (0.27 + i * 0.03), R * 1.02], [s * R * 0.44, -R * (0.28 + i * 0.05), R * 0.9]], R * 0.075, R * 0.02, 5), new Color(K.moustache)]); mesh(tinted(l), hr.material, sk); }
    if (K.glasses) { const gm = new MeshBasicMaterial({ color: 0x6a4a3a }); for (const s of [-1, 1]) { const g = new Mesh(new TorusGeometry(R * 0.26, R * 0.028, 6, 22), gm); g.position.set(s * R * 0.33, R * 0.02, R * 0.98); g.rotation.y = s * 0.28; sk.add(g); } }
    // limbs: every piece hangs down from its joint
    const limb = (len, r0, r1, m) => { const g = new CapsuleGeometry((r0 + r1) / 2, len, 5, 10); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = clamp01((p.getY(i) + len / 2) / len), k = lerp(r1, r0, t) / ((r0 + r1) / 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } g.translate(0, -len / 2, 0); return new Mesh(g, m); };
    this.arm = {}; this.leg = {}; const S0 = D0.sh;
    for (const [n, s] of [['L', 1], ['R', -1]]) {                    // (her left hand is on +x, because she faces us)
      const a = new Group(); a.position.set(s * S0, H * (ad ? 0.92 : 0.86) - (D0.chest - D0.hip), 0); chest.add(a); const u = limb(D0.a1, D0.ar * 1.15, D0.ar, sleeve); u.castShadow = true; a.add(u); const e = new Group(); e.position.y = -D0.a1; a.add(e); const f = limb(D0.a2, D0.ar, D0.ar * 0.86, sleeve); f.castShadow = true; e.add(f); const h = mesh(joined([[new SphereGeometry(D0.ar * 1.18, 12, 9)], [new SphereGeometry(D0.ar * 0.5, 8, 6), at(0, 0.02, D0.ar * 1.1)]]), skin, e); h.position.y = -D0.a2 - D0.ar * 0.5; h.scale.set(1, 1.12, 0.78);
      this.arm[n] = { s, a, e, h, x: sp(0, 70, 13), y: sp(-1.6, 70, 13), z: sp(0.25, 70, 13) };
      const l = new Group(); l.position.set(s * (ad ? 0.095 : 0.078), 0, 0); hips.add(l); const lu = limb(D0.l1, D0.lr * 1.1, D0.lr, legM); lu.castShadow = true; l.add(lu); const kn = new Group(); kn.position.y = -D0.l1; l.add(kn); const ll = limb(D0.l2, D0.lr, D0.lr * 0.85, legM); ll.castShadow = true; kn.add(ll); const ft = mesh(new SphereGeometry(D0.lr * 1.25, 12, 9), shoe, kn); ft.position.set(0, -D0.l2 - 0.005, D0.lr * 0.62); ft.scale.set(0.92, 0.72, 1.55); this.leg[n] = { s, l, kn, ft };
    }
    if (o.bust) { for (const n of ['L', 'R']) this.leg[n].l.visible = false; this.group.traverse((m) => { m.castShadow = false; }); }      // seen in a window: no legs, no shadow of its own
    this.arms = { L: 'down', R: 'down' }; this.pose = o.pose || 'stand'; this.mood = o.mood || 'open'; this.look = null; this.speed = 0; this.phase = 0; this.t = hash(kind.length * 91 + (o.seed || 1)) * 30; this.cheerT = 0; this.waveT = 0;
    this.s = { ly: sp(0, 60, 13), lp: sp(0, 60, 13), lean: sp(0), tilt: sp(0, 50, 10), hy: sp(0), sit: sp(0, 70, 15), bob: sp(0, 160, 13) }; this._bl = 1 + Math.random() * 3; this.sway = 1;
    this.update(0.001); for (const q of Object.values(this.s)) { q.x = q.t; q.v = 0; } for (const n of ['L', 'R']) for (const q of ['x', 'y', 'z']) this.arm[n][q].x = this.arm[n][q].t; this.update(0.001);
  }
  place(x, y, z, yaw) { this.pos.set(x, y, z); if (yaw !== undefined) this.yaw = yaw; return this; }
  cheer() { this.cheerT = 1.5; } wave(sec) { this.waveT = sec || 1.8; }
  hand(n, out) { this.group.updateMatrixWorld(); return this.arm[n].h.getWorldPosition(out || new Vector3()); }
  headAt(out) { this.group.updateMatrixWorld(); return this.skull.getWorldPosition(out || new Vector3()); }
  update(dt) {
    dt = Math.min(dt, 0.05); const t = (this.t += dt), S = this.s, d = this.d, P = this.pose; let mood = this.mood;
    this.cheerT = Math.max(0, this.cheerT - dt); this.waveT = Math.max(0, this.waveT - dt); const ch = this.cheerT > 0, sit = P === 'sit', lie = P === 'lie', hang = P === 'hang', kneel = P === 'kneel';
    this._bl -= dt; if (this._bl < 0) this._bl = 2 + Math.random() * 3.6; if (ch && mood !== 'sleep') mood = 'happy'; else if (this._bl < 0.13 && (mood === 'open' || mood === 'wonder' || mood === 'wistful')) mood = 'blink'; const fi = FACE[mood] || 0; this.uF.value.set(fi % 4, Math.floor(fi / 4));
    // head
    let ly = 0, lp = 0; if (this.look && !lie) { this.group.updateMatrixWorld(); V.copy(this.look); this.chest.worldToLocal(V).sub(this.head.position); V.y -= 0.24; ly = Math.atan2(V.x, V.z); lp = Math.atan2(V.y, Math.hypot(V.x, V.z)); if (Math.abs(ly) > 2.2) ly *= 0.3; } else if (!lie) { ly = Math.sin(t * 0.37 + 1) * 0.12 * this.sway; lp = Math.sin(t * 0.29) * 0.05 * this.sway; }
    S.ly.t = clamp(ly, -1.1, 1.1); S.lp.t = clamp(lp, -0.7, 0.75); S.tilt.t = (this.tilt || 0) + Math.sin(t * 0.9) * 0.025 * this.sway; S.ly.step(dt); S.lp.step(dt); S.tilt.step(dt); this.head.rotation.set(-S.lp.x, S.ly.x, S.tilt.x, 'YXZ');
    // body
    S.sit.t = sit || kneel ? 1 : 0; S.sit.step(dt); const jump = ch && !sit && !lie && !hang ? Math.abs(Math.sin(t * 9)) * 0.09 : 0; S.lean.t = this.lean || 0; S.lean.step(dt); S.bob.t = jump; S.bob.step(dt);
    const w = clamp01(this.speed / 0.4), stride = d.l1 * 2.6; this.phase = (this.phase + dt * this.speed / stride) % 1; const a = this.phase * TAU, br = Math.sin(t * (lie ? 1.3 : 1.8)) * 0.012;
    this.hips.position.y = lerp(d.hip, d.lr + 0.03, S.sit.x) + S.bob.x - w * 0.012 * Math.cos(a * 2) + (this.lift || 0); this.hips.rotation.set(S.lean.x, 0, w * Math.sin(a) * 0.05 + (hang ? Math.sin(t * 2.2) * 0.05 : 0)); this.chest.rotation.set(0, -w * Math.sin(a) * 0.12, 0); this.chest.scale.setScalar(1 + br);
    for (const n of ['L', 'R']) { const g = this.leg[n], q = Math.sin(a + (n === 'L' ? 0 : Math.PI)), si = S.sit.x; const hipA = lerp(-q * 0.62 * w, kneel ? 0.2 : -1.45, si) + (hang ? -0.22 + Math.sin(t * 2.6 + g.s) * 0.12 : 0) + (this.legs ? this.legs[n] || 0 : 0), kneeA = lerp(Math.max(0, Math.cos(a + (n === 'L' ? 0 : Math.PI))) * 0.75 * w, kneel ? 2.3 : (this.dangle ? 1.35 : 0.12), si) + (hang ? 0.5 + Math.sin(t * 2.2 + g.s) * 0.1 : 0) + (jump ? 0.3 : 0); g.l.rotation.set(hipA, 0, g.s * lerp(0.03, 0.1, si)); g.kn.rotation.x = kneeA; }
    // arms: two pieces that find their way to the hand's goal
    for (const n of ['L', 'R']) {
      const A = this.arm[n]; let g = this.arms[n], q; if (ch) g = 'up'; else if (this.waveT > 0 && n === (this.waveHand || 'R')) g = 'wave';
      if (typeof g === 'string') { const e = ARMS[g] || ARMS.down, S0 = d.a1 + d.a2 + d.ar * 0.5; q = [e[0] * S0 * A.s + A.s * d.sh, e[1] * S0, e[2] * S0]; if (g === 'wave') q[0] += A.s * Math.sin(t * 11) * S0 * 0.24; if (g === 'up') { q[0] += Math.sin(t * 12 + A.s) * 0.03; } if (g === 'down') { q[2] += Math.sin(a + (n === 'L' ? Math.PI : 0)) * 0.13 * w; q[1] += 0.01 * Math.sin(t * 1.8); } if (g === 'clap') q[0] = A.s * (0.03 + 0.1 * Math.abs(Math.sin(t * 10))); V.set(q[0], q[1] + A.a.position.y, q[2]); }
      else if (g && g.isVector3) { this.group.updateMatrixWorld(); V.copy(g); this.chest.worldToLocal(V); } else V.set(A.s * d.sh * 1.4, A.a.position.y - 0.3, 0.05);
      A.x.t = V.x; A.y.t = V.y; A.z.t = V.z; V.set(A.x.step(dt), A.y.step(dt), A.z.step(dt)).sub(A.a.position);
      const l1 = d.a1, l2 = d.a2 + d.ar * 0.5, L = clamp(V.length(), 0.05, l1 + l2 - 0.004); D.copy(V).normalize(); const ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sa = Math.sqrt(1 - ca * ca); W.set(A.s * 0.75, -0.75, -0.5); N.copy(W).addScaledVector(D, -W.dot(D)).normalize();
      W.copy(D).multiplyScalar(ca).addScaledVector(N, sa); QX.setFromUnitVectors(DN, W); A.a.quaternion.copy(QX); V.copy(D).multiplyScalar(L).addScaledVector(W, -l1).normalize(); QX.invert(); V.applyQuaternion(QX); QY.setFromUnitVectors(DN, V); A.e.quaternion.copy(QY);
    }
    if (lie) this.group.rotation.set(-Math.PI / 2, 0, this.yaw, 'YXZ'); else this.group.rotation.set(0, this.yaw, 0);
  }
}
