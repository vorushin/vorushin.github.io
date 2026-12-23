// Magic cats — the birds: soft felt bodies, wings and tails of cut paper. A bird faces +x, its right side is +z, and `pos` is the
// middle of its body. Nothing is keyframed: whoever moves `pos` moves the bird, and the bird works out for itself what a bird
// would do about it. It beats its wings when it climbs or starts, glides when it sinks, leans into a turn, keeps its head
// level, spreads its tail to brake, puts its feet down and folds up. A scene only says where to.
//
//   const b = show.add(new Bird('blue', { size: 0.8, seed: 3 }))      kinds: BIRDS
//     (also shadow: false, idle: false, nap: layers of felt; Bird.quality(tier) once before the first bird sets how fine they are)
//   b.perch(point | () => point, yaw)         sits there at once (and rides along, if the place moves)
//   b.flyTo(point | () => point, { speed, land: false, yaw, high, done })   goes there in one swoop; `b.busy` meanwhile
//   await b.arrive(point, { … })              the same for scripts: true when it is there, false if something came between
//   b.act('sing' | 'peck' | 'preen' | 'fluff' | 'shake' | 'nod' | 'stretch' | 'hop' | 'beg')      b.look = Vector3 | null
//   b.sleep = 0 … 1, b.happy = 0 … 1, b.feet(out), b.beak(out), b.back(out): points in the world
//   new Pilot(bird, air, { perches, on })     a bird the player steers: drive(x, z), go(perch | point), land(perch); `off` = true: it lets go of the bird
//   new Flock(leader)                         friends who fly behind: join(bird), settle(points), away()

import {
  Group, SkinnedMesh, Bone, Skeleton, BufferGeometry, InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Float32BufferAttribute, Vector3, Vector2, Matrix4, Quaternion, Color, Sphere,
  SphereGeometry, CylinderGeometry, TorusGeometry, LatheGeometry, CapsuleGeometry
} from '../../vendor/three.min.js';
import { sculpt } from './sculpt.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { TAU, clamp, clamp01, lerp, smooth, hash, rng } from '../util.js';

const v3 = (x, y, z) => new Vector3(x || 0, y || 0, z || 0);
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

// build: body (round), head, beak (length, height), tail (length, fork), wing (length), crest · colours: back, belly, cheek, chest, cap,
// wing, quill (the long feathers), rump, beak, leg · note: which tone of the chord it sings
export const BIRDS = {
  blue: { size: 0.8, back: '#3b7de0', belly: '#a9d6ff', cheek: '#d9efff', wing: '#2f5fc4', quill: '#3154bd', tailc: '#3560cc', band: '#cfe6ff', beakc: '#ff5f33', leg: '#ff7a3c', crest: 3, body: 1, head: 1, beak: [1, 1], tail: [1, 0], wingl: 1, note: 0 },
  red: { size: 0.92, back: '#e63a2c', belly: '#ff8a5e', cheek: '#ff7a55', wing: '#d02a20', quill: '#b8231f', tailc: '#e0362a', band: '#ffc06a', beakc: '#ffd02e', leg: '#e2552c', crest: 0, body: 1.03, head: 1.0, beak: [1.75, 1.7], tail: [1.12, -0.12], wingl: 1.0, note: 1 },
  sun: { size: 0.66, back: '#ffd038', belly: '#fff0a0', cheek: '#ffb04a', wing: '#f5b52a', quill: '#e59a24', tailc: '#eeae2e', band: '#fff3c0', beakc: '#ff8437', leg: '#f08a3a', crest: 2, body: 1.05, head: 1.08, beak: [0.8, 0.9], tail: [0.8, 0], wingl: 0.92, note: 4 },
  robin: { size: 0.72, back: '#8f6242', belly: '#f7ead2', cheek: '#ff8436', chest: '#ff7a2e', wing: '#7a5136', quill: '#684531', tailc: '#77503a', band: '#e8c79a', beakc: '#4b3a3a', leg: '#8a5a44', crest: 0, body: 1.12, head: 1.04, beak: [0.85, 0.75], tail: [0.8, 0], wingl: 0.9, note: 2 },
  tit: { size: 0.68, back: '#7fa84a', belly: '#ffdf45', cheek: '#ffffff', cap: '#26304f', stripe: '#26304f', wing: '#5c80bb', quill: '#46639f', tailc: '#4d6cab', band: '#ffffff', beakc: '#35304a', leg: '#5a6486', crest: 0, body: 1.02, head: 1.02, beak: [0.7, 0.75], tail: [0.95, 0.06], wingl: 0.92, note: 3 },
  rose: { size: 0.7, back: '#f28db2', belly: '#ffe1ea', cheek: '#ff6f98', wing: '#a267b8', quill: '#8a55aa', tailc: '#9a62b6', band: '#ffd9ea', beakc: '#ffb43c', leg: '#e8788a', crest: 4, body: 1, head: 1.04, beak: [0.85, 1.05], tail: [1.0, 0], wingl: 0.95, note: 5 },
  dove: { size: 0.94, back: '#f7f1ec', belly: '#ffffff', cheek: '#ffe3e0', wing: '#eee7ee', quill: '#d9d5e8', tailc: '#ebe6f0', band: '#ffc9cf', beakc: '#f59aa2', leg: '#ee7f8c', crest: 0, body: 1.05, head: 0.86, beak: [0.85, 0.7], tail: [1.15, -0.14], wingl: 1.1, note: 1 },
  swallow: { size: 0.72, back: '#2b3f8e', belly: '#fff3e4', cheek: '#e8663c', chest: '#e8663c', wing: '#263678', quill: '#1c2658', tailc: '#1f2c66', beakc: '#2e2a40', leg: '#5b4a4a', crest: 0, body: 0.86, head: 0.92, beak: [0.7, 0.6], tail: [1.0, 0.95], wingl: 1.28, note: 2 },
  green: { size: 0.86, back: '#46b64a', belly: '#dcee72', cheek: '#ffe15a', wing: '#2c9250', quill: '#24805e', tailc: '#2f8bb0', band: '#ffe66a', beakc: '#ff6d48', leg: '#c9785a', crest: 3, body: 0.96, head: 1.02, beak: [1.05, 1.6], tail: [1.55, -0.2], wingl: 1.02, note: 3 }
};

// ── bones ── written directly every frame, in the bird's own space
const B = { body: 0, neck: 1, head: 2, jaw: 3, eyeL: 4, eyeR: 5, lidL: 6, lidR: 7, crest: 8, legL: 9, footL: 10, legR: 11, footR: 12, tail: 13 };
const TAILS = 7, SEC = 5, PRI = 6, COV = 2 + SEC + PRI, WING = COV + 2, WL = B.tail + TAILS, WR = WL + WING, BONES = WR + WING;
const J = { neck: v3(0.085, 0.06, 0), head: v3(0.162, 0.142, 0), skull: v3(0.205, 0.186, 0), shoulder: v3(0.06, 0.075, 0.115), hip: v3(-0.03, -0.12, 0.062), rump: v3(-0.245, 0.05, 0) };
const ARM = 0.27, HAND = 0.19, LEG = 0.145;                                     // (lengths of the wing's two halves; how high the body stands over its feet: see `stand`)

// ── the model ── one felt piece (body, head, wing pads) and one paper piece (feathers, beak, legs, eyes) on one skeleton
const col = (c) => { const q = new Color(c); return [q.r, q.g, q.b]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const CREAM = [0.98, 0.93, 0.82], INK = [0.02, 0.016, 0.03];

class Mold {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.si = []; this.sw = []; }
  get count() { return this.p.length / 3; }
  // a rigid piece that rides on one bone; color: [r, g, b] or (x, y, z, i) => [r, g, b]
  add(g, color, bone, mirror) {
    const b0 = this.count, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, m = mirror ? -1 : 1;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); this.p.push(x, y, z * m); this.n.push(N.getX(i), N.getY(i), N.getZ(i) * m); this.c.push(...(typeof color === 'function' ? color(x, y, z * m, i) : C && !color ? [C.getX(i), C.getY(i), C.getZ(i)] : color)); this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); }
    const ix = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, i) => i); for (let i = 0; i < ix.length; i += 3) { this.i.push(b0 + ix[i], b0 + ix[i + (mirror ? 2 : 1)], b0 + ix[i + (mirror ? 1 : 2)]); }
    return this;
  }
  // a sculpted piece with its own weights (bone: shifts all of it onto one bone)
  soft(s, color, bone, mirror) {
    const b0 = this.count, m = mirror ? -1 : 1; for (let i = 0; i < s.count; i++) { const x = s.position[i * 3], y = s.position[i * 3 + 1], z = s.position[i * 3 + 2]; this.p.push(x, y, z * m); this.n.push(s.normal[i * 3], s.normal[i * 3 + 1], s.normal[i * 3 + 2] * m); this.c.push(...color(x, y, z * m, s.normal[i * 3 + 1], s.main[i], s.normal[i * 3])); if (bone !== undefined) { this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); } else for (let q = 0; q < 4; q++) { this.si.push(s.skinIndex[i * 4 + q]); this.sw.push(s.skinWeight[i * 4 + q]); } }
    for (let i = 0; i < s.index.length; i += 3) this.i.push(b0 + s.index[i], b0 + s.index[i + (mirror ? 2 : 1)], b0 + s.index[i + (mirror ? 1 : 2)]);
    return this;
  }
  geometry() { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(this.si), 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(this.sw, 4)); g.setIndex(this.i); g.userData.keep = true; return g; }
}

// one paper feather along +x, its upper side +y: a dark rib, colour that deepens towards the tip, a cream cut edge
const FS = [[0, 0.3], [0.1, 0.58], [0.3, 0.88], [0.56, 1], [0.78, 0.92], [0.92, 0.62], [1, 0]];
function feather(L, W, c, tip, o) {
  o = o || {}; const p = [], cl = [], ix = [], w = W / 2, rim = mix(c, CREAM, o.rim === undefined ? 0.72 : o.rim), rib = mix(c, INK, 0.45), cam = o.camber === undefined ? 0.1 : o.camber;
  const at = (k, s, e) => { const [u, h] = FS[k]; return [L * u, -cam * L * u * u * u - 0.16 * w * Math.pow(h * e, 2) + (e ? 0 : 0.012 * (1 - u)), s * w * h * e]; };
  const put = (q, c1) => { p.push(...q); cl.push(...c1); return p.length / 3 - 1; };
  for (const s of [-1, 1]) for (let k = 0; k + 1 < FS.length; k++) {
    const u0 = FS[k][0], u1 = FS[k + 1][0], tone = (u) => { const q = mix(c, tip, smooth(u) * 0.9); return o.band && u > 0.7 && u < 0.85 ? mix(q, o.band, 0.8) : q; }, c0 = tone(u0), c1 = tone(u1), last = k + 2 === FS.length, e = 0.84, eL = last ? 0.0 : e;
    const a = put(at(k, s, 0), mix(rib, c0, u0 * 0.5)), b = put(at(k, s, e), c0), d = put(at(k + 1, s, 0).map((v, i) => (last && i === 0 ? L * 0.97 : v)), mix(rib, c1, u1 * 0.5)), f = put(at(k + 1, s, eL).map((v, i) => (last && i === 0 ? L * 0.97 : v)), c1);
    const t = (x, y, z) => (s > 0 ? ix.push(x, z, y) : ix.push(x, y, z)); t(a, d, b); if (!last) t(d, f, b);
    const g = put(at(k, s, e), rim), h = put(at(k, s, 1), rim), i = put(at(k + 1, s, eL).map((v, q) => (last && q === 0 ? L * 0.97 : v)), rim), j = put(at(k + 1, s, last ? 0 : 1), rim); t(g, i, h); t(i, j, h);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(cl, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

const MODELS = {};
function model(kind, k, cell) {
  const id = kind + cell; if (MODELS[id]) return MODELS[id]; const F = k.body, H = k.head, h = J.skull, r = rng(kind.length * 77 + 5);
  const E = (b, x, y, z, rx, ry, rz, kk) => ({ b, e: [x, y, z], r: [rx, ry, rz], k: kk }), C = (b, a, z, ra, rz, kk) => ({ b, a, z, r: ra, s: rz, k: kk });
  const parts = [E(0, 0, 0, 0, 0.222, 0.172 * F, 0.168 * F, 0.08), E(0, 0.075, -0.018, 0, 0.165, 0.162 * F, 0.158 * F, 0.08), C(0, [-0.1, 0.012, 0], [-0.275, 0.052, 0], 0.128 * F, 0.05, 0.09), C(1, [0.085, 0.055, 0], [0.17, 0.145, 0], 0.138, 0.128 * H, 0.08), E(2, h.x, h.y, 0, 0.15 * H, 0.145 * H, 0.148 * H, 0.05), ...[-1, 1].map((s) => E(2, h.x + 0.04, h.y - 0.035, s * 0.05, 0.075 * H, 0.07 * H, 0.075 * H, 0.05))];
  const back = col(k.back), belly = col(k.belly), cheek = col(k.cheek), chest = k.chest ? col(k.chest) : null, cap = k.cap ? col(k.cap) : null, stripe = k.stripe ? col(k.stripe) : null;
  const paint = (x, y, z, ny) => {
    const wob = 0.012 * Math.sin(x * 31 + z * 13) + 0.01 * Math.sin(z * 37 - y * 19), az = Math.abs(z), hx = x - h.x, hy = y - h.y, headish = smooth(clamp01((x * 0.75 + y - 0.19) / 0.05));
    let c = mix(back, belly, smooth(clamp01((-y - ny * 0.055 - 0.0 + wob + 0.035 * smooth(clamp01((x - 0.02) / 0.1)) * (1 - headish)) / 0.06)));
    if (chest) c = mix(c, chest, smooth(clamp01((x - 0.075 + wob) / 0.05)) * smooth(clamp01((0.225 - y + hx * 0.8) / 0.05)) * smooth(clamp01((y + 0.1 + wob) / 0.05)));
    if (stripe) c = mix(c, stripe, smooth(clamp01((0.028 - az + wob * 0.6) / 0.016)) * smooth(clamp01((-0.01 - y + (x - 0.1) * 0.7) / 0.05)));
    c = mix(c, cheek, smooth(clamp01((0.078 * H - Math.hypot(hx - 0.045, hy + 0.045, (az - 0.09) * 0.8) + wob * 0.7) / 0.03)) * (chest ? 0.9 : 1));
    if (cap) c = mix(c, cap, headish * smooth(clamp01((hy - 0.035 + az * 0.1 + wob * 0.5) / 0.02)));
    return mix(c, back, 0) .map((v) => v * (0.94 + 0.12 * hash(Math.floor(x * 900) * 31 + Math.floor(z * 900) * 17 + Math.floor(y * 900))));
  };
  const felt = new Mold(); felt.soft(sculpt(parts, { bones: 3, cell, sigma: 0.045, cutoff: 0.13 }), paint);
  // the pads of the wing: span along +x, the hind edge towards +z
  const W = k.wingl, wing = col(k.wing), quill = col(k.quill), light = mix(wing, CREAM, 0.42);
  const pad1 = sculpt([E(0, ARM * W * 0.5, 0, 0.03, ARM * W * 0.62, 0.034, 0.078, 0.03), E(0, ARM * W * 0.12, 0.004, 0.02, 0.07, 0.042, 0.075, 0.04)], { bones: 1, cell: cell * 0.95 }), pad2 = sculpt([E(0, HAND * W * 0.46, 0, 0.022, HAND * W * 0.66, 0.024, 0.052, 0.02)], { bones: 1, cell: cell * 0.95 });
  const pad = (x, y, z) => mix(wing, light, 0.32 * smooth(clamp01((Math.abs(z) - 0.03) / 0.07)) * (y > 0 ? 1 : 0)).map((v) => v * (0.94 + 0.12 * hash(Math.floor(x * 700) * 31 + Math.floor(z * 700) * 17)));
  for (const s of [-1, 1]) { const b0 = s < 0 ? WL : WR; felt.soft(pad1, pad, b0, s < 0); felt.soft(pad2, pad, b0 + 1, s < 0); }
  // paper: feathers of wings and tail, crest
  const sheet = new Mold(), qt = mix(quill, INK, 0.3), sl = [0.27, 0.29, 0.305, 0.32, 0.335], pl = [0.36, 0.395, 0.42, 0.435, 0.42, 0.37], tint = (c) => mix(c, [r(), r(), r()], 0.03), band = k.band ? col(k.band) : null, lie = (g, x, z, a) => { g.rotateY(-Math.PI / 2 + a); g.translate(x, -0.004, z); return g; };
  for (const s of [-1, 1]) { const b0 = s < 0 ? WL : WR; for (let i = 0; i < SEC; i++) sheet.add(feather(sl[i] * lerp(1, W, 0.4), 0.132, tint(mix(wing, quill, 0.4)), quill, { band }), null, b0 + 2 + i); for (let i = 0; i < PRI; i++) sheet.add(feather(pl[i] * W, 0.122 - i * 0.007, tint(quill), qt, { band }), null, b0 + 2 + SEC + i);
    for (let i = 0; i < 4; i++) sheet.add(lie(feather(0.13, 0.092, tint(mix(wing, light, 0.18)), wing, { rim: 0.8 }), ARM * W * (0.06 + 0.27 * i), 0.052, 0.12 - i * 0.05), null, b0 + COV, s < 0); for (let i = 0; i < 3; i++) sheet.add(lie(feather(0.12 - i * 0.012, 0.08, tint(mix(wing, light, 0.12)), wing, { rim: 0.8 }), HAND * W * (0.16 + 0.34 * i), 0.034 - i * 0.004, 0.18 + i * 0.32), null, b0 + COV + 1, s < 0); }
  const tc = col(k.tailc), tt = mix(tc, INK, 0.3); for (let i = 0; i < TAILS; i++) { const u = Math.abs(i - (TAILS - 1) / 2) / ((TAILS - 1) / 2), L = 0.36 * k.tail[0] * (1 + k.tail[1] * (k.tail[1] > 0 ? Math.pow(u, 2.2) : u * u)); sheet.add(feather(L, 0.112 - 0.025 * Math.max(0, k.tail[1]) * u, tint(tc), tt, { camber: 0.05, band }), null, B.tail + i); }
  for (let i = 0; i < k.crest; i++) { const g = feather(0.115 - Math.abs(i - (k.crest - 1) / 2) * 0.014, 0.05, back, mix(back, quill, 0.7), { camber: -0.25 }); g.rotateZ(Math.PI - 0.95 - i * 0.3); g.translate(0.02 - i * 0.022, 0.128 * H, 0); sheet.add(g, null, B.crest); }
  // beak: two halves of a little cone, a ridge along the top
  const bk = col(k.beakc), bl = k.beak[0], bh = k.beak[1], beak = (up) => { const g = new LatheGeometry([[0, 0], [0.012, 0], [0.026, 0.02], [0.041, 0.062], [0.047, 0.1], [0.04, 0.115], [0, 0.118]].map((q) => new Vector2(q[0], q[1])), 14); g.rotateZ(-Math.PI / 2); g.translate(-0.118, 0, 0); g.scale(-1, 1, 1); { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } } const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const u = clamp01(x / 0.118); x *= bl; y = (up ? Math.max(y, -0.004) : Math.min(y, 0.004) * 0.62) * bh; z *= lerp(1, bh, 0.45); y -= up ? 0.02 * u * u * bh : 0.004; if (up) y += 0.006 * bh * (1 - u) * Math.max(0, 1 - Math.abs(z) * 40); p.setXYZ(i, x, y, z); } g.computeVertexNormals(); return g; };
  sheet.add(beak(true), (x, y, z) => mix(bk, INK, y < 0.002 && Math.abs(z) > 0.01 ? 0.25 : 0), B.head); sheet.add(beak(false), mix(bk, [0.5, 0.1, 0.05], 0.22), B.jaw);
  // the upper half of the beak is part of the head: its vertices are moved to the front of the skull once
  const off = v3(h.x + 0.133 * H, h.y - 0.022 * H, 0); for (let i = 0; i < sheet.count; i++) if (sheet.si[i * 4] === B.head) { sheet.p[i * 3] += off.x; sheet.p[i * 3 + 1] += off.y; }
  // eyes: a white ring, a black bead, a spark of light · lids: a small curved line, seen when they are shut
  const ball = new SphereGeometry(1, 14, 9), bead = new SphereGeometry(1, 7, 5); for (const s of [-1, 1]) {
    const e = s < 0 ? B.eyeL : B.eyeR, l = s < 0 ? B.lidL : B.lidR, put = (sx, sy, sz, x, y, z, c) => { const g = (sy < 0.02 ? bead : ball).clone(); g.scale(sx, sy, sz); g.translate(x, y, z); sheet.add(g, c, e); };
    put(0.012, 0.052 * H, 0.052 * H, 0, 0, 0, [1.05, 1.04, 1.0]); put(0.018, 0.037 * H, 0.037 * H, 0.006, 0, 0, INK); put(0.007, 0.0125 * H, 0.0125 * H, 0.021, 0.014 * H, 0.011 * H * s, [2.4, 2.4, 2.3]); put(0.005, 0.006 * H, 0.006 * H, 0.0225, -0.013 * H, -0.011 * H * s, [1.5, 1.5, 1.5]);
    const g = new TorusGeometry(0.036 * H, 0.0068, 6, 12, Math.PI * 0.8); g.rotateZ(Math.PI * 1.1); g.rotateY(Math.PI / 2); sheet.add(g, INK, l);
  }
  const lg = col(k.leg); for (const s of [-1, 1]) { const g = new CylinderGeometry(0.0095, 0.0115, 1, 7); g.translate(0, -0.5, 0); sheet.add(g, lg, s < 0 ? B.legL : B.legR); for (const a of [-0.55, 0, 0.55, Math.PI]) { const L = a > 2 ? 0.04 : 0.06, q = new CapsuleGeometry(0.0098, L, 3, 6); q.rotateZ(Math.PI / 2); q.translate(L / 2 + 0.004, 0.009, 0); q.rotateY(a); sheet.add(q, lg, s < 0 ? B.footL : B.footR); } }
  const body = felt.geometry(); return (MODELS[id] = { body, nap: {}, sheet: sheet.geometry() });
}

// felt has a nap: the same body drawn a few times more, each time a little further out and with fewer hairs left standing
const NAP = {
  vert: { pars: 'attribute float aNap; varying float vNap;', begin: 'vNap = aNap; transformed += objectNormal * (aNap * 0.0175 + aNap * aNap * 0.006 * sin(position.x * 90.0 + position.y * 70.0)); transformed.y -= aNap * aNap * 0.004;' },
  frag: { pars: 'varying float vNap; float napH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }',
    color: 'if (vNap > 0.001) { vec3 q = vOPos * 118.0, c = floor(q); float h = napH(c), l = 1.0 - vNap / (0.2 + 0.8 * h * h), d = length(fract(q) - 0.5 + (vec3(napH(c + 7.1), napH(c + 3.7), napH(c + 1.3)) - 0.5) * 0.4); float cov = clamp((sqrt(max(l, 0.0)) * 0.72 - d) / max(fwidth(d), 0.02) * 0.7 + 0.5, 0.0, 1.0); if (l <= 0.0 || cov < 0.05) discard; diffuseColor.a *= cov; diffuseColor.rgb *= 0.92 + 0.22 * h; } diffuseColor.rgb *= mix(0.9, 1.08, vNap);' }
};
let FELT = null, SHEET = null;
const felt = () => FELT || (FELT = paper({ vertexColors: true, grain: 0.95, scale: 3.4, crayon: 0.16, wrap: 0.5, rim: 0.55, alphaToCoverage: true, vert: NAP.vert, frag: NAP.frag, key: 'nap' }));
// (in this order, so that the first two, three, … of them are a nap as well)
const LAYERS = [0, 0.55, 1, 0.3, 0.78, 0.15, 0.9];
function layered(g, n) { const q = new InstancedBufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setAttribute('aNap', new InstancedBufferAttribute(new Float32Array(LAYERS.slice(0, n)), 1)); q.instanceCount = n; q.userData.keep = true; return q; }
const cardm = () => SHEET || (SHEET = paper({ vertexColors: true, side: DoubleSide, grain: 0.5, scale: 2.2, wrap: 0.42, thin: 0.55, rim: 0.35, key: 'quill', frag: { color: 'if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 1.0), 0.56);' } }));   // (painted on one side only)

// ── small maths, no garbage ──
const QA = new Quaternion(), QB = new Quaternion(), QC = new Quaternion(), QT = new Quaternion(), QS = new Quaternion(), V0 = v3(), V1 = v3(), V2 = v3(), V3 = v3(), VX = v3(), VY = v3(), VZ = v3(), E1 = v3(), C1 = v3(), N1 = v3(), E2 = v3(), C2 = v3(), N2 = v3(), WR0 = v3(), M0 = new Matrix4(), M1 = new Matrix4();
const AX = v3(1, 0, 0), AY = v3(0, 1, 0), AZ = v3(0, 0, 1), ONE = v3(1, 1, 1);
const basisQ = (out, x, y) => { VZ.crossVectors(x, y).normalize(); VY.crossVectors(VZ, x); return out.setFromRotationMatrix(M0.makeBasis(x, VY, VZ)); };
class Spring { constructor(x, k, d) { this.x = this.t = x; this.v = 0; this.k = k || 90; this.d = d || 15; } step(dt) { this.v += ((this.t - this.x) * this.k - this.v * this.d) * dt; this.x += this.v * dt; return this.x; } set(x) { this.x = this.t = x; this.v = 0; } }

export class Bird {
  constructor(kind, o) {
    o = o || {}; const k = this.k = Object.assign({}, BIRDS[kind]); this.kind = kind; this.size = o.size || k.size; const g = model(kind, k, o.cell || Bird.cell);
    this.group = new Group(); this.group.scale.setScalar(this.size); this.pos = this.group.position; this.skin = new Group(); this.group.add(this.skin);
    this.bones = Array.from({ length: BONES }, () => { const b = new Bone(); b.matrixAutoUpdate = false; return b; }); const inv = this.bones.map((_, i) => (i === B.neck ? new Matrix4().makeTranslation(-J.neck.x, -J.neck.y, 0) : i === B.head ? new Matrix4().makeTranslation(-J.head.x, -J.head.y, 0) : new Matrix4())); this.skeleton = new Skeleton(this.bones, inv);
    const mesh = (geo, mat) => { const m = new SkinnedMesh(geo, mat); m.bindMode = 'detached'; m.bind(this.skeleton, new Matrix4()); m.boundingSphere = new Sphere(new Vector3(), 1.3); m.castShadow = o.shadow !== false; m.receiveShadow = true; this.skin.add(m); return m; };
    const n = Math.min(LAYERS.length, o.nap === undefined ? Bird.nap : o.nap), nap = g.nap[n] || (g.nap[n] = layered(g.body, n)); this.felt = mesh(nap, felt()); this.sheet = mesh(g.sheet, cardm());
    // small in the picture: fewer layers; the shadow is thrown by the plain body
    this.felt.onBeforeRender = (r, s, c) => { const f = this.size / (2 * Math.tan(c.fov * Math.PI / 360) * c.position.distanceTo(this.pos)); nap.instanceCount = f > 0.105 ? n : f > 0.05 ? Math.min(2, n) : 1; }; this.felt.onBeforeShadow = () => { nap.instanceCount = 1; };
    this.t = hash((o.seed || 1) * 977 + kind.length) * 30; this.rnd = rng((o.seed || 1) * 131 + kind.length * 7); this.yaw = 0; this.vel = v3(); this.acc = v3(); this._last = v3(NaN); this.turn = 0;
    this.at = null; this.path = null; this._wait = []; this.air = false; this.look = null; this.sleep = 0; this.happy = 0; this.act_ = null; this.phase = this.rnd(); this.flap = false; this.beats = 0; this.rest = 0; this.need = 0; this.brake = 0; this.on = o.on || null; this.heading = null; this.idle = o.idle !== false; this.stance = o.stance === undefined ? 0.6 : o.stance;
    this.s = { pitch: new Spring(this.stance, 80, 14), roll: new Spring(0, 70, 13), fold: new Spring(1, 190, 22), amp: new Spring(0, 160, 24), neck: new Spring(1.3, 90, 16), ly: new Spring(0, 260, 27), lp: new Spring(0, 220, 25), tilt: new Spring(0, 200, 22), fluff: new Spring(0, 60, 12), sink: new Spring(0, 260, 17), fan: new Spring(0.1, 90, 15), tail: new Spring(0, 90, 13), rud: new Spring(0, 60, 11), leg: new Spring(1, 120, 17), jaw: new Spring(0, 420, 34), heave: new Spring(0, 14, 5), crest: new Spring(0, 90, 11), lid: new Spring(1, 320, 32) };
    this._next = 1 + this.rnd() * 2; this._bl = 1 + this.rnd() * 3; this._fid = 3 + this.rnd() * 6; this._ly = 0; this._lp = 0; this._ti = 0; this.update(1e-3); for (const q of Object.values(this.s)) q.set(q.t); this.update(1e-3);
  }
  get stand() { return (LEG + 0.055 * Math.sin(this.s.pitch.x) + 0.055) * this.size; }                      // the middle of the body over its feet
  get busy() { return !!this.path; }
  // ── places on the bird, in the world ──
  _p(out, x, y, z) { this.group.updateMatrixWorld(); return out.set(x, y + this.skin.position.y, z).applyMatrix4(this.group.matrixWorld); }
  feet(out) { return (out || v3()).copy(this.pos).setY(this.pos.y - this.stand); }
  beak(out) { return this._p(out || v3(), 0.13, 0, 0).sub(this._p(V3, 0, 0, 0)).add(V2.set(0.17, 0.04, 0).applyMatrix4(this.bones[B.head].matrixWorld).applyMatrix4(this.group.matrixWorld)).sub(V3.set(0.13, 0, 0).applyQuaternion(this.group.quaternion).multiplyScalar(this.size)); }
  back(out) { return this._p(out || v3(), -0.04, 0.16, 0); }
  // ── what a scene asks ──
  place(x, y, z, yaw) { this.pos.set(x, y, z); if (yaw !== undefined) this.yaw = yaw; this._last.copy(this.pos); this.vel.set(0, 0, 0); return this; }
  perch(at, yaw) { this.at = at; this.path = null; this.air = false; if (yaw !== undefined) this.yaw = yaw; this._seat(); this._last.copy(this.pos); this.vel.set(0, 0, 0); this.s.fold.set(1); this.s.amp.set(0); this.s.leg.set(1); this.s.pitch.set(this.stance); return this; }
  _at(at, out) { return typeof at === 'function' ? out.copy(at()) : at.isVector3 ? out.copy(at) : at.at ? this._at(at.at, out) : out.set(at.x, at.y, at.z); }
  _seat() { this._at(this.at, V0); this.pos.set(V0.x, V0.y + this.stand - this.s.sink.x * 0.05 * this.size, V0.z); }
  // one swoop: leaves the way it is going, dips a little and rises into the place, as small birds do
  flyTo(to, o) {
    o = Object.assign({ speed: 6.5, land: true }, o || {}); const A = this.pos.clone(), b = this._at(to, v3()), was = !this.air; if (o.land) b.y += (LEG + 0.09) * this.size; const d = A.distanceTo(b), h = v3(b.x - A.x, 0, b.z - A.z), hl = h.length() || 1; h.divideScalar(hl);
    const dur = o.dur || clamp(0.5 + d / o.speed, 0.55, 9), m0 = was ? h.clone().multiplyScalar(Math.min(d, 3) * 0.9).setY(Math.min(1.6, 0.7 + d * 0.16)) : this.vel.clone().multiplyScalar(dur / 1.5), rise = o.high === undefined ? clamp(d * 0.28, 0.12, 1.5) : -o.high; const lim = d * 1.6 + 0.6; if (m0.length() > lim) m0.setLength(lim);
    this.path = { to, o, A, m0, m1: h.multiplyScalar(Math.min(d * 0.55, 3.5)).setY(o.land ? rise : 0), t: was ? -0.13 : 0, dur, d }; if (was) this.s.sink.v += 9; this.at = null; return this;
  }
  // a promise for scripts: true on arrival, false if something else came between (another flight, the player's hand); it never stays open
  arrive(to, o) { return new Promise((r) => { this.flyTo(to, Object.assign({}, o, { done: () => r(true) })); this._wait.push({ p: this.path, r }); }); }
  act(kind, o) { const D = { sing: 1.1, peck: 0.9, preen: 2.2, fluff: 1.3, shake: 0.7, nod: 0.7, stretch: 1.5, hop: 0.32, beg: 1.4 }; this.act_ = Object.assign({ kind, t: 0, dur: D[kind] || 1 }, o || {}); return this.act_.dur; }

  _go(dt) {
    const p = this.path; if (!p) { if (this.at) this._seat(); return; }
    p.t += dt; if (p.t < 0) return;                                               // (it crouches first)
    if (!this.air) { this.air = true; this.phase = 0.62; this.flap = true; this.beats = 0; if (this.on) this.on('off', this); }
    const u = clamp01(p.t / p.dur), e = p.o.land ? 1 - Math.pow(1 - u, 1.5) : u, b = this._at(p.to, V0); if (p.o.land) b.y += this.stand; const e2 = e * e, e3 = e2 * e, h0 = 2 * e3 - 3 * e2 + 1, h1 = e3 - 2 * e2 + e, h2 = -2 * e3 + 3 * e2, h3 = e3 - e2;
    this.pos.set(p.A.x * h0 + p.m0.x * h1 + b.x * h2 + p.m1.x * h3, p.A.y * h0 + p.m0.y * h1 + b.y * h2 + p.m1.y * h3, p.A.z * h0 + p.m0.z * h1 + b.z * h2 + p.m1.z * h3);
    this.brake = p.o.land ? smooth(clamp01((p.t - (p.dur - Math.min(0.62, p.dur * 0.45))) / 0.35)) : 0;
    if (u >= 1) { this.path = null; this.brake = 0; if (p.o.land) this._down(p.to, p.o.yaw); if (p.o.done) p.o.done(this); }
  }
  _down(at, yaw) { this.at = at; this.air = false; this.brake = 0; this.s.sink.v += 11; this.s.fold.t = 1; this._shuf = 0.5; this._wy = yaw; this._seat(); if (this.on) this.on('land', this); }

  update(dt) {
    dt = Math.min(dt, 0.05); const t = (this.t += dt), S = this.s, P = this.pos, k = this.k; this._go(dt); if (this._wait.length) this._wait = this._wait.filter((w) => w.p === this.path || w.r(false));
    // how it has really moved since the last picture
    if (!(this._last.x === this._last.x)) this._last.copy(P); V1.copy(P).sub(this._last); this._last.copy(P); const far = V1.length(); if (far > 2.5) V1.copy(this.vel); else V1.divideScalar(Math.max(dt, 1e-3));
    V2.copy(this.vel); this.vel.lerp(V1, 1 - Math.exp(-dt * 16)); V2.sub(this.vel).divideScalar(-Math.max(dt, 1e-3)); this.acc.lerp(V2, 1 - Math.exp(-dt * 7));
    const V = this.vel, vh = Math.hypot(V.x, V.z), sp = V.length(), air = this.air, a = this.act_;
    // the way it faces: where it is going; the lean of a turn comes from how hard it turns
    let dy = 0; if (air) { if (this.heading !== null) dy = wrap(this.heading - this.yaw); else if (vh > 0.35) dy = wrap(Math.atan2(-V.z, V.x) - this.yaw); } else if (this._wy !== undefined) { dy = wrap(this._wy - this.yaw); if (Math.abs(dy) < 0.02) this._wy = undefined; }
    const st = dy * (1 - Math.exp(-dt * (air ? 10 : 6))); this.yaw += st; this.turn = lerp(this.turn, st / Math.max(dt, 1e-3), 1 - Math.exp(-dt * 9)); S.roll.t = air ? clamp(-Math.atan(this.turn * vh / 8.5) * 0.95, -1.15, 1.15) : 0;
    // ── the work of the wings ──
    const climb = V.y, slow = clamp01(1 - sp / 3), fwd = vh > 0.2 ? (this.acc.x * V.x + this.acc.z * V.z) / vh : 0; let need = air ? clamp01(0.3 + climb * 0.15 + fwd * 0.035 + slow * 0.7 + this.brake * 0.6) : 0; need = this.need = lerp(this.need, need, 1 - Math.exp(-dt * 9));
    if (!air) this.flap = false; else if (need > 0.56) { this.flap = true; this.rest = 0; } else if (need < 0.13) this.flap = false; else if (this.flap && this.beats >= 3 + need * 6 && this.phase > 0.86) { this.flap = false; this.rest = lerp(1.25, 0.3, (need - 0.13) / 0.43) * (0.8 + this.rnd() * 0.4); } else if (!this.flap) { this.rest -= dt; if (this.rest <= 0) { this.flap = true; this.beats = 0; if (S.amp.x < 0.2) this.phase = 0.58; } }
    const hz = lerp(2.7, 4.9, smooth(need)) * lerp(1, 0.8 / this.size, 0.45), p0 = this.phase; if (this.flap || S.amp.x > 0.08) { this.phase = (this.phase + dt * hz) % 1; if (this.phase < p0) { this.beats++; if (this.on && this.flap) this.on('beat', this); } }
    let beg = 0, spread = 0, peck = 0, sing = 0, preen = 0, flu = 0, shake = 0, nod = 0, hopy = 0, str = 0;
    if (a) { a.t += dt; const u = clamp01(a.t / a.dur), bell = Math.sin(Math.PI * u); if (a.kind === 'sing') sing = smooth(clamp01(u * 5)) * smooth(clamp01((1 - u) * 5)) * (0.55 + 0.45 * Math.sin(a.t * (a.trill || 21))); else if (a.kind === 'peck') peck = Math.pow(Math.abs(Math.sin(u * Math.PI * (a.n || 3))), 0.7) * smooth(clamp01((1 - u) * 9)); else if (a.kind === 'preen') preen = smooth(bell * 2.2); else if (a.kind === 'fluff') flu = smooth(bell * 1.6); else if (a.kind === 'shake') shake = Math.sin(u * TAU * 6) * (1 - u); else if (a.kind === 'nod') nod = Math.sin(u * TAU * 2) * (1 - u); else if (a.kind === 'stretch') str = smooth(bell * 1.7); else if (a.kind === 'hop') hopy = bell; else if (a.kind === 'beg') beg = smooth(bell * 3); if (a.t >= a.dur) { this.act_ = null; if (a.done) a.done(); } }
    S.amp.t = this.flap ? lerp(0.72, 1.12, need) + this.brake * 0.2 : 0; S.amp.step(dt); const amp = Math.max(0, S.amp.x);
    this._shuf = Math.max(0, (this._shuf || 0) - dt); S.fold.t = air ? clamp01((sp - 6.5) / 9) * 0.5 * (1 - Math.min(1, amp)) * (1 - this.brake) : 1 - beg * 0.42 - (this._shuf > 0.1 ? 0.12 * Math.abs(Math.sin(this._shuf * 26)) : 0) - Math.abs(shake) * 0.25; S.fold.step(dt);
    // the beat: down is quicker than up, the hand follows the arm, the wing closes a little on its way up
    const c = this.phase, cu = c < 0.44 ? c / 0.88 : 0.5 + (c - 0.44) / 1.12, wv = (u) => Math.cos(TAU * u), dn = Math.sin(TAU * cu), mid = lerp(0.12, 0.2, slow), gl = 0.14 + 0.035 * Math.sin(t * 2.3) + 0.02 * Math.sin(t * 5.1), A = 0.82;
    const f1 = lerp(gl, mid + A * wv(cu), Math.min(1, amp)) * Math.max(1, amp), f2 = lerp(gl * 0.55, mid + A * 1.32 * wv(cu - 0.085), Math.min(1, amp)) * Math.max(1, amp), up = Math.max(0, -Math.sin(TAU * (cu - 0.03))) * Math.min(1, amp), tw = lerp(0.02, 0.24 * dn, Math.min(1, amp)), sw = lerp(-0.05 - 0.12 * clamp01((sp - 5) / 8), 0.2 * Math.sin(TAU * (cu - 0.2)), Math.min(1, amp)) + this.brake * 0.16, bend = -0.3 * Math.sin(TAU * (cu - 0.1)) * Math.min(1, amp) - 0.05;
    // ── the body ──
    S.heave.t = air ? (this.flap ? 0.1 : -0.12) * clamp01(1 - Math.abs(climb) / 3) : 0; S.heave.step(dt); const g = Math.atan2(climb, Math.max(vh, 0.9));
    S.pitch.t = air ? clamp(g * 0.62, -0.8, 0.8) + slow * 0.42 + this.brake * 0.42 + S.heave.v * 0.22 : this.stance - peck * 1.15 + sing * 0.16 - preen * 0.1 + nod * 0.14 - str * 0.35 - this.sleep * 0.12 + 0.02 * Math.sin(t * 1.9); S.pitch.step(dt); S.roll.step(dt); S.sink.t = 0; S.sink.step(dt);
    S.fluff.t = flu * 0.9 + this.sleep * 0.75 + preen * 0.25 + (air ? -0.15 : 0); S.fluff.step(dt); this.skin.position.y = air || amp > 0.05 ? -0.055 * amp * wv(cu - 0.12) + S.heave.x : hopy * 0.22; if (!air) this.skin.position.y += S.heave.x;
    QA.setFromAxisAngle(AY, this.yaw); QB.setFromAxisAngle(AZ, S.pitch.x); QT.copy(QB); QB.setFromAxisAngle(AX, S.roll.x + shake * 0.3); QT.multiply(QB); this.group.quaternion.copy(QA).multiply(QT); QT.invert();                    // QT: from the body back to level
    const br = 1 + 0.012 * Math.sin(t * (this.sleep > 0.5 ? 1.6 : 3.1)), fl = 1 + 0.13 * S.fluff.x, sk = 1 - 0.13 * clamp(S.sink.x, -0.6, 0.9); this._bone(B.body, V0.set(0, 0, 0), QA.identity(), (1 + 0.05 * S.fluff.x) * (2 - sk) * 0.5 + 0.5 * br, fl * sk * br, fl * br);
    // ── head ── level whatever the body does; it does not swing round, it snaps
    this._head(dt, t, air, peck, preen, sing, nod, beg, vh);
    // ── wings, tail, legs ──
    for (const s of [-1, 1]) this._wing(s, f1 + (s > 0 ? -1 : 1) * S.roll.x * 0.12 + (s > 0 ? str * 0.5 : 0), f2, sw, tw, clamp01(S.fold.x + up * 0.24 - (s > 0 ? str * 0.62 : 0)), bend, up, beg);
    S.fan.t = air ? 0.3 + 0.3 * slow + 0.75 * this.brake + 0.3 * Math.min(1, Math.abs(S.roll.x)) : 0.05 + 0.25 * beg + str * 0.4; S.tail.t = air ? 0.02 - 0.5 * this.brake - 0.18 * slow + clamp(-g * 0.25, -0.3, 0.3) : 0.24 + (this._tw || 0) + peck * 0.3 - sing * 0.12; S.rud.t = air ? S.roll.x * 0.55 : 0; S.fan.step(dt); S.tail.step(dt); S.rud.step(dt); this._tail();
    S.leg.t = air ? Math.max(this.brake, 0) : 1; S.leg.step(dt); this._legs(t, air);
    this._live(dt, t, air, a);
  }
  _bone(i, p, q, sx, sy, sz) { this.bones[i].matrixWorld.compose(p, q, V3.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz)); }

  _head(dt, t, air, peck, preen, sing, nod, beg, vh) {
    const S = this.s, H = this.k.head; let ly = 0, lp = 0, ti = 0;
    if (this.look) { V0.copy(this.look).sub(this.pos); const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), x = V0.x * cy - V0.z * sy, z = V0.x * sy + V0.z * cy; ly = Math.atan2(-z, x); lp = Math.atan2(V0.y - 0.15 * this.size, Math.hypot(x, z)); if (Math.abs(ly) > 2.4) ly *= 0.3; if (!air) ly += this._ly * 0.16; } else { ly = air ? clamp(this.turn * 0.16, -0.5, 0.5) : this._ly; lp = air ? clamp(this.vel.y * 0.05, -0.35, 0.3) : this._lp; }
    ti = air ? 0 : this._ti; if (this.sleep > 0.02) { ly = lerp(ly, 2.5, this.sleep); lp = lerp(lp, -0.45, this.sleep); ti *= 1 - this.sleep; } if (preen) { ly = lerp(ly, 2.25, preen); lp = lerp(lp, -0.75 + 0.22 * Math.sin(t * 19), preen); } if (peck) { ly *= 1 - peck; lp = lerp(lp, -1.15, peck); } if (sing) lp += 0.42; if (beg) lp += 0.5 * beg; lp += nod * 0.5;
    S.ly.t = clamp(ly, -2.6, 2.6); S.lp.t = clamp(lp, -1.35, 1.0); S.tilt.t = ti + (this.tilt || 0); S.ly.step(dt); S.lp.step(dt); S.tilt.step(dt);
    // the neck: stretched forward in flight, upright on a branch, drawn in for sleep
    S.neck.t = air ? 0.34 + this.brake * 0.5 : lerp(1.36, 1.12, this.sleep) - peck * 1.5 + sing * 0.1; S.neck.step(dt); const el = S.neck.x - S.pitch.x - 0.82 * 0 - Math.atan2(J.head.y - J.neck.y, J.head.x - J.neck.x); QB.setFromAxisAngle(AZ, clamp(el, -1.15, 0.75)); const draw = 1 - 0.2 * this.sleep - 0.12 * clamp01(S.fluff.x) + (air ? 0.1 : 0);
    V1.copy(J.head).sub(J.neck).multiplyScalar(draw).applyQuaternion(QB).add(J.neck); QC.setFromAxisAngle(AY, S.ly.x); QS.setFromAxisAngle(AZ, S.lp.x); QC.multiply(QS); QS.setFromAxisAngle(AX, S.tilt.x + S.roll.x * 0.2); QC.multiply(QS); QC.premultiply(QT); // the head in the body's space
    this._bone(B.neck, J.neck, QS.copy(QB).slerp(QC, 0.35), 1 + 0.06 * S.fluff.x); const hs = 1 + 0.05 * S.fluff.x; this._bone(B.head, V1, QC, hs); this._hp = (this._hp || v3()).copy(V1); (this._hq = this._hq || new Quaternion()).copy(QC);
    // beak and eyes ride on the head
    S.jaw.t = Math.max(sing, beg * (0.5 + 0.5 * Math.sin(t * 17)), peck > 0.75 ? 0.5 : 0, this.gape || 0); S.jaw.step(dt); const hq = this._hq, j = clamp01(S.jaw.x); V0.set(J.skull.x - J.head.x + 0.131 * H, J.skull.y - J.head.y - 0.026 * H, 0).multiplyScalar(hs).applyQuaternion(hq).add(V1); QS.setFromAxisAngle(AZ, -0.62 * j).premultiply(hq); this._bone(B.jaw, V0, QS);
    this._bl -= dt; if (this._bl < 0) { this._bl = 1.6 + this.rnd() * 4; S.lid.v = -34; } S.lid.t = clamp01(1 - this.sleep * 1.1 - (preen > 0.5 ? 0.75 : 0) - this.happy * 1.05); S.lid.step(dt); if (S.lid.x < 0.02) { S.lid.x = 0.02; S.lid.v = 0; } const op = clamp01(S.lid.x);
    for (const s of [-1, 1]) { const az = s * 0.92, eh = 0.2; V2.set(Math.cos(az) * Math.cos(eh), Math.sin(eh), Math.sin(az) * Math.cos(eh)); V0.copy(V2).multiplyScalar(0.1445 * H).add(V3.set(J.skull.x - J.head.x + 0.006, J.skull.y - J.head.y - 0.004, 0)).multiplyScalar(hs).applyQuaternion(hq).add(V1); QS.setFromAxisAngle(AY, -az); QB.setFromAxisAngle(AZ, eh * 0.8); QS.multiply(QB).premultiply(hq); this._bone(s < 0 ? B.eyeL : B.eyeR, V0, QS, 1, 0.06 + 0.94 * smooth(op * 1.15), 1); const li = smooth(clamp01((0.42 - op) / 0.3)), hap = this.happy > 0.5 && this.sleep < 0.5; if (hap) { QB.setFromAxisAngle(AX, Math.PI); QS.multiply(QB); } V2.applyQuaternion(hq); V0.addScaledVector(V2, 0.012); this._bone(s < 0 ? B.lidL : B.lidR, V0, QS, Math.max(0.001, li)); }
    S.crest.t = (this.happy * 0.3 + sing * 0.5 + (air ? -0.3 : 0) + beg * 0.4 + (this._up || 0)); S.crest.step(dt); V0.set(J.skull.x - J.head.x - 0.02, J.skull.y - J.head.y, 0).multiplyScalar(hs).applyQuaternion(hq).add(V1); QS.setFromAxisAngle(AZ, -S.crest.x * 0.6).premultiply(hq); this._bone(B.crest, V0, QS);
  }

  // s: −1 left, +1 right · f1, f2: how high arm and hand are raised · fold: 0 spread … 1 shut along the flank
  _wing(s, f1, f2, sweep, twist, fold, bend, up, beg) {
    const b0 = s < 0 ? WL : WR, W = this.k.wingl, L1 = ARM * W, L2 = HAND * W, f = smooth(fold), qk = beg ? Math.sin(this.t * 34) * 0.2 * beg : 0; f1 += qk; f2 += qk;
    const frame = (e, c, n, fl, sw, tw) => { e.set(sw, Math.sin(fl), s * Math.cos(fl)).normalize(); c.set(-1, 0, 0).addScaledVector(e, e.x).normalize(); if (s > 0) n.crossVectors(c, e); else n.crossVectors(e, c); V0.copy(c); c.multiplyScalar(Math.cos(tw)).addScaledVector(n, Math.sin(tw)); n.multiplyScalar(Math.cos(tw)).addScaledVector(V0, -Math.sin(tw)); };
    frame(E1, C1, N1, f1, sweep, twist); frame(E2, C2, N2, f2, sweep - 0.16 - up * 0.35, twist * 1.35);
    const sx = J.shoulder.x, sy = J.shoulder.y, sz = J.shoulder.z * s; WR0.set(sx, sy, sz).addScaledVector(E1, L1);
    // put piece i: spread at root (V1) along VX with upper side V2; shut at (fx, fy, fz) along (−1, dy, −s·dz)
    const put = (i, fx, fy, fz, dy, dz, ny, sc) => { basisQ(QA, VX, V2); VX.set(-1, dy, -s * dz).normalize(); V2.set(0, ny, s); V2.addScaledVector(VX, -V2.dot(VX)).normalize(); basisQ(QB, VX, V2); QA.slerp(QB, f); V1.x = lerp(V1.x, fx, f); V1.y = lerp(V1.y, fy, f); V1.z = lerp(V1.z, s * fz, f) + s * 0.05 * Math.sin(Math.PI * f); this._bone(b0 + i, V1, QA, lerp(1, sc || 1, f), 1, 1); }, tuck = (i, fx, fy, fz, sc) => { basisQ(QA, VX, V2); VX.set(0.1, -1, 0).normalize(); V2.set(0, 0.16, s); V2.addScaledVector(VX, -V2.dot(VX)).normalize(); basisQ(QB, VX, V2); QA.slerp(QB, f); V1.x = lerp(V1.x, fx, f); V1.y = lerp(V1.y, fy, f); V1.z = lerp(V1.z, s * fz, f); this._bone(b0 + i, V1, QA, lerp(1, sc, f), 1, lerp(1, 0.9, f)); };
    V1.set(sx, sy, sz); VX.copy(E1); V2.copy(N1); put(0, 0.112, 0.022, 0.166, -0.07, 0.05, 0.22); V1.set(sx, sy, sz); VX.copy(E1); V2.copy(N1); tuck(COV, 0.03, 0.088, 0.196, 0.44);
    V1.copy(WR0).addScaledVector(E1, -0.02); VX.copy(E2); V2.copy(N2); put(1, 0.13, -0.02, 0.162, 0.04, 0.02, 0.1); V1.copy(WR0).addScaledVector(E1, -0.02); VX.copy(E2); V2.copy(N2); tuck(COV + 1, 0.02, 0.0, 0.196, 0.4);
    for (let i = 0; i < SEC; i++) { const u = (i + 0.5) / SEC, al = lerp(1.78, 1.42, u), d = 0.02 * bend; V1.set(sx, sy, sz).addScaledVector(E1, L1 * (0.1 + 0.9 * u)).addScaledVector(C1, 0.055).addScaledVector(N1, -0.006 - 0.0022 * i); VX.copy(E1).multiplyScalar(Math.cos(al)).addScaledVector(C1, Math.sin(al)).addScaledVector(N1, -0.06 + d).normalize(); V2.copy(N1); put(2 + i, 0.045 - 0.014 * i, 0.1 - 0.027 * i, 0.172 + 0.0036 * i, -0.09 + 0.02 * i, 0.27, 0.42 - 0.05 * i, 0.86); }
    for (let i = 0; i < PRI; i++) { const u = i / (PRI - 1), al = lerp(1.34, 0.24, u), bd = bend * (0.25 + 0.75 * u); V1.copy(WR0).addScaledVector(E2, L2 * (0.02 + 0.86 * u)).addScaledVector(C2, lerp(0.045, 0.012, u)).addScaledVector(N2, -0.012 - 0.0022 * i); VX.copy(E2).multiplyScalar(Math.cos(al)).addScaledVector(C2, Math.sin(al)).addScaledVector(N2, bd).normalize(); V2.copy(N2).addScaledVector(C2, -up * 0.35 * u); put(2 + SEC + i, 0.03 + 0.005 * i, -0.02 - 0.0055 * i, 0.184 - 0.002 * i, 0.055 + 0.008 * i, 0.25, 0.12, 0.84); }
  }
  _tail() { const S = this.s, n = TAILS, m = (n - 1) / 2; QA.setFromAxisAngle(AZ, -S.tail.x); QB.setFromAxisAngle(AX, S.rud.x); QA.multiply(QB); for (let i = 0; i < n; i++) { const u = (i - m) / m, a = u * (0.055 + S.fan.x * 0.62); VX.set(-Math.cos(a), 0, Math.sin(a)); V2.set(0, 1, 0).addScaledVector(AZ, -u * 0.12); basisQ(QB, VX, V2); QB.premultiply(QA); V1.set(J.rump.x + 0.03, J.rump.y - 0.004 * Math.abs(i - m), u * 0.018); this._bone(B.tail + i, V1, QB); } }
  // legs: straight down to where the feet hold on, or tucked under the belly
  _legs(t, air) {
    const S = this.s, d = clamp01(S.leg.x), sit = this.at && !air, size = this.size; for (const s of [-1, 1]) {
      const l = s < 0 ? B.legL : B.legR, f = s < 0 ? B.footL : B.footR; V1.set(J.hip.x, J.hip.y, J.hip.z * s);                                          // the hip
      if (sit) V2.set(0.012 * s * 0, -(this.pos.y - this._at(this.at, V0).y) / size, s * 0.05).applyQuaternion(QT).sub(this.skin.position); else V2.set(lerp(-0.1, 0.16, d), J.hip.y - lerp(0.035, 0.14, d), J.hip.z * s * lerp(0.7, 1, d));
      VX.copy(V2).sub(V1); const L = VX.length() || 0.01; VX.divideScalar(L); QA.setFromUnitVectors(V0.set(0, -1, 0), VX); this._bone(l, V1, QA, lerp(0.6, 1, d), L, lerp(0.6, 1, d)); if (sit) QB.copy(QT); else QB.setFromAxisAngle(AZ, lerp(-2.4, 0.5, d)); this._bone(f, V2, QB, lerp(0.55, 1, d));
    }
  }
  // when nothing is asked of it: looking about in little snaps, preening, a flick of the tail
  _live(dt, t, air, a) {
    this._tw = (this._tw || 0) * Math.exp(-dt * 9); this._up = (this._up || 0) * Math.exp(-dt * 2); if (air || !this.idle || this.sleep > 0.4) return; const r = this.rnd;
    this._next -= dt; if (this._next < 0) { this._next = 0.35 + r() * r() * 2.6; const q = r(); this._ly = q < 0.25 ? 0 : (r() - 0.5) * 2.2; this._lp = (r() - 0.45) * 0.5; this._ti = r() < 0.4 ? (r() - 0.5) * 0.9 : 0; if (r() < 0.3) this._tw = 0.35; }
    this._fid -= dt; if (this._fid < 0 && !a) { this._fid = 4 + r() * 8; const q = r(); this.act(q < 0.35 ? 'preen' : q < 0.55 ? 'fluff' : q < 0.7 ? 'shake' : q < 0.85 ? 'stretch' : 'nod'); }
  }
}
Bird.cell = 0.0165;
Bird.nap = 6;
// how fine the felt is: called once per device tier
Bird.quality = (tier) => { Bird.cell = tier.name === 'high' ? 0.0175 : tier.name === 'mid' ? 0.021 : 0.026; Bird.nap = tier.name === 'high' ? 6 : tier.name === 'mid' ? 3 : 1; };

// ── a bird the player steers ──
// `air(p, out)` says what the air is like at a place: n (level, unit): towards the camera · off: how far p is in front of the sheet of
// air one flies in (+: too near the camera) · lo, hi: the lowest and highest one may go · wl, wr: room left on either side (in the
// picture) · lift, swirl: a draught that carries it up, and round, while it climbs. `air.toward(p, g, out)`: the way from p to g in the picture (x to the right, y up), round whatever
// stands between. The player only ever says "there"; weight, lean, wide turns and the landing come from here.
const W2 = { x: 0, y: 0, d: 0 };
const plain = (p, out) => { out.n.set(0, 0, 1); out.off = p.z; return out; };
export class Pilot {
  // o: { speed, up, down, perches: [{ at, yaw }] to rest on, on(kind, data): 'off' | 'land' | 'beat' | 'turn' }
  constructor(bird, air, o) {
    this.bird = bird; this.pos = bird.pos; this.air = air || plain; this.o = Object.assign({ speed: 5.4, up: 3.9, down: 6.2 }, o || {}); this.on = this.o.on || (() => {}); this.perches = this.o.perches || [];
    this.v = v3(); this.dir = { x: 0, y: 0 }; this.idle = 0; this.held = 0; this.frozen = false; this.goals = null; this.way = null; this.sure = false; this.f = { n: v3(0, 0, 1), off: 0, lo: 0.6, hi: 99, wl: 99, wr: 99, lift: 0, swirl: 0, rise: 0 }; this.fly = false; this.s = this.a = this.d = 0; this.on_ = null; this._sat = 0; this._x = this._y = 0;
    bird.on = (k, b) => { if (k === 'land') { this._sat = 0; this._sx = this.dir.x; this._sy = this.dir.y; this.sure = false; const g = this.to; this.to = null; this.on_ = g || null; this.v.set(0, 0, 0); this.on('land', { on: g }); } else this.on(k, b); };
  }
  drive(x, z) { this.dir.x = x; this.dir.y = -z; }
  // fly there and sit down: a place { at, yaw, near: how near it must be in the picture to settle there by itself } or a point (done: called on arrival). land: false: only past it; air: true: just there
  go(t, done) { if (this.way && this.way.t === t) return; if (this.on_ === t) { if (done) done(); return; } this.way = { t, done: done || null }; this.sure = false; if (this.bird.path) this._break(); }
  land(t, o) { const b = this.bird; this.to = t; this.sure = true; this._free(); if (b.air) b.vel.copy(this.v); b.flyTo(t.at || t, Object.assign({ yaw: t.yaw, speed: 5.4 }, o || {})); }
  stop() { this.way = null; this.dir.x = this.dir.y = 0; this.goals = null; }
  _free() { this.fly = false; this.bird.heading = null; }
  _break() { const b = this.bird; b.path = null; b.brake = 0; this.v.copy(b.vel); this.fly = false; this.to = null; this.sure = false; }
  _off() { const b = this.bird, l = this.on_; b.at = null; b.air = true; b.flap = true; b.phase = 0.62; b.beats = 0; b.s.sink.v += 6; this.v.set(0, 2.6, 0); this.fly = false; this.on_ = null; this.on('off', { from: l }); }
  get sitting() { return !!this.bird.at; }
  // how the way to a place looks from here: x, y in the picture, d: how far
  look(g, out) { const p = this.pos, a = this.air; out = out || {}; if (a.toward) a.toward(p, g, out); else { this.air(p, this.f); out.x = (g.x - p.x) * this.f.n.z - (g.z - p.z) * this.f.n.x; out.y = g.y - p.y; } out.d = Math.hypot(out.x, out.y); return out; }

  update(dt) {
    if (this.off) return; const b = this.bird, P = this.pos, o = this.o, f = this.air(P, this.f), w = this.way; let dx = this.frozen ? 0 : this.dir.x, dy = this.frozen ? 0 : this.dir.y, m = Math.hypot(dx, dy); const hand = m > 0.12; dt = Math.min(dt, 0.05);
    if (hand) { this.idle = 0; this.held += dt; if (w && this.held > 0.12) { this.way = null; } } else { this.idle += dt; this.held = 0; }
    // sitting: a fresh push (not the one it landed with) takes it into the air again
    if (b.at && !b.path) { this._sat += dt; const fresh = !hand ? false : this._sat > 0.75 || dx * (this._sx || 0) + dy * (this._sy || 0) < 0.25 * m; if (!hand) this._sx = this._sy = 0; if ((hand && fresh) || (this.way && this._sat > 0.12)) this._off(); else return; }
    if (b.path) { if (hand && !this.sure && b.path.t > 0.15) this._break(); else { this.v.copy(b.vel); return; } }
    // on the way to somebody: the same steering, done by itself
    if (this.way) { const g = b._at(this.way.t, V0); this.look(g, W2); const d = W2.d, t = this.way.t; if (t.air && d < 0.7) this.way = null; if (d < 2.6 && t.land !== false && !t.air) { const dn = this.way.done; this.way = null; this.land(t); if (dn) this.bird.path.o.done = dn; return; } const l = W2.d || 1; dx = W2.x / l; dy = W2.y / l; m = 1; }
    // a little help: whoever flies roughly towards one of the places that are asked for flies there, and sits down when near
    else if (this.goals) {
      let best = null, bs = -1e9, bc = 0, bl = 0, gx = 0, gy = 0; for (const q of this.goals) { this.look(b._at(q, V0), W2); const l = W2.d || 0.01, c = m > 0.05 ? (dx * W2.x + dy * W2.y) / l / m : 0, sc = c * 5 - l; if (sc > bs) { bs = sc; best = q; bc = c; bl = l; gx = W2.x / l; gy = W2.y / l; } }
      const nr = best ? best.near || 1.5 : 0; if (best && best.land !== false && bl < nr && (hand ? bc > -0.35 || bl < nr * 0.5 : this.idle > 0.12)) { this.land(best); return; } if (best && hand && bc > 0.15) { const k = (bl < 4.5 ? 0.72 : 0.42) * smooth((bc - 0.15) / 0.6); dx = lerp(dx, gx * m, k); dy = lerp(dy, gy * m, k); }
    }
    // nobody steers: it glides on for a moment and then sits down on the nearest branch
    if (!hand && !this.way && this.idle > 0.7 && this.perches.length) { let best = null, bd = 1e9; for (const q of this.perches) { if (q.off) continue; const g = b._at(q, V0); if (g.y < f.lo - 0.3) continue; const d = P.distanceTo(g) + (V1.copy(g).sub(P).dot(this.v) < 0 ? 1.4 : 0); if (d < bd) { bd = d; best = q; } } if (best && bd < 16) { if (bd < 4) this.land(best); else this.go(best); return; } }
    if (f.swirl && dy > 0.1 && !this.way) dx += f.swirl * dy * (1 - Math.min(1, Math.abs(dx) * 1.2));
    this._x = lerp(this._x, dx, 1 - Math.exp(-dt * 9)); this._y = lerp(this._y, dy, 1 - Math.exp(-dt * 9)); dx = this._x; dy = this._y;
    // nothing to bump into: the air gets thick near the edges of the world
    dx *= dx > 0 ? clamp01(f.wr / 2.4) : clamp01(f.wl / 2.4); if (f.wr < 0) dx = Math.min(dx, Math.max(-1, f.wr * 0.5)); if (f.wl < 0) dx = Math.max(dx, Math.min(1, -f.wl * 0.5)); dy *= dy > 0 ? clamp01((f.hi - P.y) / 1.8) : clamp01((P.y - f.lo) / 1.5); if (P.y < f.lo) dy = Math.max(dy, Math.min(1, (f.lo - P.y) * 1.2)); if (P.y > f.hi) dy = Math.min(dy, Math.max(-1, (f.hi - P.y) * 0.8));
    if (!this.fly) { this.fly = true; this.s = Math.hypot(this.v.x, this.v.z); this.a = this.s > 0.3 ? Math.atan2(-this.v.z, this.v.x) : b.yaw; this.d = 0; }
    const v = this.v, n = f.n, dive = clamp01(-v.y / o.down), V = o.speed * (1 + 0.3 * dive), tow = clamp(-f.off * 1.35, -2.6, 2.6), wx = n.z * dx * V + n.x * tow * 0.6, wz = -n.x * dx * V + n.z * tow * 0.6, want = Math.hypot(wx, wz), side0 = Math.abs(dx) > 0.12; let s = this.s, a = this.a, goal = 0.35;
    if (side0 && want > 0.3) {                                                               // it flies a curve into the new direction, round the front, so that one sees its face
      let q = wrap(Math.atan2(-wz, wx) - a); if (Math.abs(q) > 2.1) { const r = wrap(Math.atan2(-n.z, n.x) - a), side = (f.off > 1.1 ? -1 : 1) * (Math.sign(r) || 1); if (Math.sign(q) !== side) q += side * TAU; if (!this._turning) { this._turning = true; this.on('turn', { side }); } } else this._turning = false;
      const rate = 3.3 + 2.4 / (0.5 + s); a += clamp(q, -rate * dt, rate * dt); goal = want * lerp(1, 0.56, clamp01((Math.abs(q) - 0.5) / 1.5));
    }
    s += (goal - s) * (1 - Math.exp(-dt * (goal > s ? 2.5 : 1.7))); const vy = (dy > 0 ? dy * o.up + f.lift * dy : dy * o.down + (m < 0.12 ? -0.3 : 0)) + (m > 0.12 && f.rise ? f.rise * clamp01(1 - dy * 2.5) : 0); this.s = s; this.a = a; this.d += ((side0 ? 0.4 : 1) * tow - this.d) * (1 - Math.exp(-dt * 3)); v.x = Math.cos(a) * s + n.x * this.d; v.z = -Math.sin(a) * s + n.z * this.d; v.y += (vy - v.y) * (1 - Math.exp(-dt * (dy < 0 ? 2.3 : 3.1))); b.heading = a;
    P.addScaledVector(v, dt);
    // whoever is out there all the same is brought back gently, whatever way it faces (a pull on the speed would only make it faster)
    const e = f.wr < 0 ? f.wr : f.wl < 0 ? -f.wl : 0; if (e) { const k = e * (1 - Math.exp(-dt * 1.6)); P.x += n.z * k; P.z -= n.x * k; }
  }
}

// ── friends who fly behind ── each keeps its own place in the air a little later than the leader, and its own branch when he sits
export class Flock {
  constructor(leader, o) { this.lead = leader; this.o = Object.assign({ gap: 0.72 }, o || {}); this.list = []; this.trail = []; this.t = 0; this.group = null; this.spots = null; }
  join(b) { if (this.list.some((m) => m.b === b)) return; const i = this.list.length, r = Math.floor(i / 2) + 1, s = i % 2 ? 1 : -1; this.list.push({ b, i, v: b.vel.clone(), back: 0.16 * r + 0.05 * (i % 2), side: s * (0.62 + 0.42 * (r - 1)), up: [0.25, -0.2, 0.42, 0.1, -0.32, 0.3, 0][i % 7], ph: i * 1.9, sit: false }); if (b.at) { b.at = null; b.air = true; b.flap = true; b.phase = 0.6; this.list[i].v.set(0, 2.4, 0); } b.path = null; return this; }
  // the leader has sat down: everybody finds a place of their own
  settle(points) { this.spots = points; this.list.forEach((m, i) => { const p = points[i % points.length]; m.sit = true; const go = () => m.b.flyTo(p.at || p, { yaw: p.yaw, speed: 5.2 }); m.wait = 0.12 + i * 0.13; m.go = go; }); }
  away() { this.spots = null; for (const m of this.list) { m.sit = false; m.go = null; if (m.b.at || m.b.path) { m.v.copy(m.b.vel); if (m.b.at) m.v.set(0, 2.2 + hash(m.i) * 1.2, 0); m.b.at = null; m.b.path = null; m.b.brake = 0; m.b.air = true; m.b.flap = true; m.hold = 0.05 * m.i; } } }
  update(dt) {
    const L = this.lead, T = this.trail; this.t += dt; T.push({ t: this.t, x: L.pos.x, y: L.pos.y, z: L.pos.z, a: L.yaw }); while (T.length > 2 && T[1].t < this.t - 1.4) T.shift();
    const lv = L.vel.length();
    for (const m of this.list) {
      const b = m.b; if (m.sit) { if (m.go && (m.wait -= dt) <= 0) { m.go(); m.go = null; } else if (!m.go) continue; if (!m.go) continue; }
      let q = T[0]; for (let i = T.length - 1; i >= 0; i--) if (T[i].t <= this.t - m.back) { q = T[i]; break; } const w = 0.5 + 0.5 * Math.min(1, lv / 4), c = Math.cos(q.a), s = Math.sin(q.a), sd = m.side * (1.15 - 0.15 * w) + 0.12 * Math.sin(this.t * 1.3 + m.ph), bk = this.o.gap * (0.5 + Math.abs(m.side) * 0.7);
      V0.set(q.x - c * bk + s * sd, q.y + m.up + 0.14 * Math.sin(this.t * 1.7 + m.ph), q.z + s * bk + c * sd); V1.copy(V0).sub(b.pos); for (const n of this.list) if (n !== m) { V2.copy(b.pos).sub(n.b.pos); const d = V2.length(); if (d < 0.75 && d > 0.01) V1.addScaledVector(V2, (0.75 - d) / d * 0.8); }
      { V2.copy(b.pos).sub(L.pos); const d = V2.length(); if (d < 0.85 && d > 0.01) V1.addScaledVector(V2, (0.85 - d) / d * 1.3); }                 // (nor through the leader)
      const d = V1.length(), sp = Math.min(3 + lv * 1.25 + d * 0.5, 11); V1.multiplyScalar(2.6); if (V1.length() > sp) V1.setLength(sp); V1.addScaledVector(L.vel, 0.62 * clamp01(1.6 - d * 0.3)); m.v.lerp(V1, 1 - Math.exp(-dt * 4.2)); b.pos.addScaledVector(m.v, Math.min(dt, 0.05));
    }
  }
}
