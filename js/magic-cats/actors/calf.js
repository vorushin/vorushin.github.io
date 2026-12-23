// Magic cats — the white calf of Inese's lavender meadow: chalk and wool, big ears, slow. The most tender creature in the book.
//
// It is made like the cats (sculpt.js: soft volumes on bones, a coat of shells) and moved like them: a scene says what it is doing
// (`speed`, `yaw`, `mode`, `look`, `act()`), springs do the rest, hooves are put down by a gait and stay where they were put.
// A calf faces +x and stands on y = 0. `calf.back(out)` is where a child sits, `calf.anchor('nose' | 'forehead' | 'neck')` where one strokes it.

import { Group, Mesh, SkinnedMesh, Bone, Skeleton, Matrix4, Vector3, Quaternion, Color, SphereGeometry, TubeGeometry, CatmullRomCurve3, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial } from '../../vendor/three.min.js';
import { sculpt, furGeometry, plainGeometry } from './sculpt.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { Halo } from '../world/fx.js';
import { TAU, clamp, clamp01, lerp, smooth, hash } from '../util.js';

const V = (x, y, z) => new Vector3(x, y, z);

// ── a button eye with a paper lid ── (also for the creatures of sets/meadow.js) `open`: 0 … 1
const BEAD = new SphereGeometry(1, 20, 14); BEAD.userData.keep = true;
export function bead(r, lid) {
  const open = { value: 1 }, m = new Mesh(BEAD, paper({ color: lid || '#f0d090', grain: 0.4, rim: 0.4, wrap: 0.5, key: 'bead', uniforms: { uOpen: open }, frag: { pars: 'uniform float uOpen;', end: `vec3 e = normalize(vOPos); float seam = -0.3 + 0.32 * e.x * e.x, up = mix(seam, 0.82 - 0.25 * e.x * e.x, uOpen), lo = mix(seam, -0.9, uOpen); float ball = smoothstep(up + 0.03, up - 0.03, e.y) * smoothstep(lo - 0.03, lo + 0.03, e.y);
    vec3 b = mix(vec3(0.022, 0.012, 0.02), vec3(0.2, 0.1, 0.07), smoothstep(0.35, -0.75, e.y) * smoothstep(0.25, 0.7, e.z)); b += smoothstep(0.35, 0.7, uOpen) * vec3(1.5) * smoothstep(0.93, 0.955, dot(e, normalize(vec3(-0.34, 0.46, 0.82)))) + vec3(0.55) * smoothstep(0.978, 0.988, dot(e, normalize(vec3(0.3, -0.3, 0.9))));
    float lash = smoothstep(0.13, 0.05, abs(e.y - up)) * smoothstep(-0.1, 0.2, e.z); outgoingLight = mix(mix(outgoingLight, vec3(0.045, 0.02, 0.035), lash), b, ball);` } }));
  m.scale.set(r, r, r * 0.62); m.open = open; return m;
}

// ── anatomy ──
const B = { hips: 0, mid: 1, chest: 2, neck: 3, head: 4, earL: 5, earR: 6, fL: 7, fR: 10, hL: 13, hR: 16, tail: 19 }, TAIL = 4, BONES = B.tail + TAIL;
const J = {
  hips: V(-0.4, 0.98, 0), mid: V(-0.02, 0.99, 0), chest: V(0.34, 0.99, 0), neck: V(0.5, 1.1, 0), head: V(0.76, 1.42, 0), ear: V(0.8, 1.63, 0.17),
  fore: [V(0.36, 0.84, 0.17), V(0.33, 0.47, 0.17), V(0.36, 0.13, 0.17)], hind: [V(-0.42, 0.86, 0.17), V(-0.3, 0.55, 0.19), V(-0.47, 0.15, 0.17)], tail: V(-0.7, 1.12, 0), seg: 0.17
};
const tailAt = (i) => V(J.tail.x - 0.03 * i, J.tail.y - J.seg * i, 0);
function parts() {
  const P = [], E = (b, x, y, z, rx, ry, rz, k, rot) => P.push({ b, e: [x, y, z], r: [rx, ry, rz], k, rot }), C = (b, a, z, r, s, k, o) => P.push(Object.assign({ b, a, z, r, s, k }, o || {}));
  E(B.hips, -0.42, 0.98, 0, 0.32, 0.3, 0.29, 0.16); E(B.mid, -0.04, 0.96, 0, 0.36, 0.32, 0.31, 0.16); E(B.chest, 0.33, 0.98, 0, 0.28, 0.32, 0.27, 0.15); E(B.chest, 0.5, 0.94, 0, 0.13, 0.19, 0.16, 0.12);
  C(B.neck, [0.44, 1.08, 0], [0.76, 1.42, 0], 0.235, 0.17, 0.13);
  // a large soft head: round brow, long tender muzzle
  E(B.head, 0.88, 1.52, 0, 0.225, 0.215, 0.205, 0.09); C(B.head, [0.98, 1.485, 0], [1.22, 1.375, 0], 0.17, 0.142, 0.08); E(B.head, 1.265, 1.345, 0, 0.12, 0.125, 0.152, 0.06); E(B.head, 1.1, 1.36, 0, 0.13, 0.1, 0.11, 0.07); E(B.head, 0.93, 1.69, 0, 0.1, 0.06, 0.085, 0.07);
  for (const s of [-1, 1]) {
    const e = s < 0 ? B.earL : B.earR; C(e, [0.8, 1.61, s * 0.15], [0.76, 1.6, s * 0.36], 0.05, 0.115, 0.05, { flat: [1.9, 1, 1] }); C(e, [0.76, 1.6, s * 0.36], [0.73, 1.54, s * 0.58], 0.115, 0.045, 0.05, { flat: [1.9, 1, 1] });
    P.push({ b: e, cut: true, k: 0.03, a: [0.86, 1.6, s * 0.27], z: [0.82, 1.56, s * 0.52], r: 0.055, s: 0.02, flat: [1.6, 1, 1] });
    const z = (p) => [p.x, p.y, p.z * s], f = s < 0 ? B.fL : B.fR, h = s < 0 ? B.hL : B.hR, F = J.fore, H = J.hind;
    C(f, z(F[0]), z(F[1]), 0.125, 0.08, 0.1); E(f + 1, F[1].x + 0.01, F[1].y, s * F[1].z, 0.082, 0.085, 0.078, 0.05); C(f + 1, z(F[1]), z(F[2]), 0.07, 0.062, 0.04); C(f + 2, z(F[2]), [F[2].x + 0.02, 0.075, s * F[2].z], 0.066, 0.078, 0.035);
    E(h, -0.42, 0.84, s * 0.15, 0.2, 0.22, 0.13, 0.1, [0, 0, 0.2]); C(h, z(H[0]), z(H[1]), 0.15, 0.1, 0.1); C(h + 1, z(H[1]), [-0.5, 0.4, s * 0.18], 0.09, 0.07, 0.06); C(h + 1, [-0.5, 0.4, s * 0.18], z(H[2]), 0.068, 0.06, 0.04); C(h + 2, z(H[2]), [H[2].x + 0.03, 0.075, s * H[2].z], 0.064, 0.077, 0.035);
  }
  for (let i = 0; i < TAIL; i++) { const a = tailAt(i), z = tailAt(i + 1); C(B.tail + i, [a.x, a.y, 0], [z.x, z.y, 0], i === 0 ? 0.045 : i === 3 ? 0.055 : 0.03, i === 3 ? 0.04 : i === 2 ? 0.05 : 0.03, 0.03); }
  return P;
}

// ── coat ── white where Inese left the paper white: the blaze, the ears, the muzzle; a breath of lilac everywhere else
const col = (h) => { const c = new Color(h); return [c.r, c.g, c.b]; }, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function coat(s) {
  const c = new Float32Array(s.count * 3), fur = new Float32Array(s.count), WHITE = col('#ffffff'), LILAC = col('#f0dcf2'), ROSE = col('#ffc4d8'), SOFT = col('#fffafd'), HOOF = col('#b79ac2');
  for (let i = 0; i < s.count; i++) {
    const x = s.position[i * 3], y = s.position[i * 3 + 1], z = s.position[i * 3 + 2], az = Math.abs(z), nx = s.normal[i * 3], ny = s.normal[i * 3 + 1], b = s.main[i]; let q = SOFT, f = 1;
    const n = Math.sin(x * 5.1 + 0.7) + Math.sin(y * 6.3 + z * 4.2 + 1.9) + Math.sin(z * 7.4 - x * 3.1); if (b <= B.neck) q = mix(SOFT, LILAC, 0.85 * smooth(clamp01((n - 0.15) / 0.9)) * clamp01((y - 0.72) / 0.12));
    if (b === B.head) { const u = clamp01((x - 0.74) / 0.5); q = mix(LILAC, WHITE, smooth(clamp01((0.085 + 0.03 * u - az) / 0.05)) * clamp01((ny + 0.75) / 0.4)); q = mix(q, WHITE, smooth(clamp01((x - 1.1) / 0.08))); q = mix(q, ROSE, 0.8 * smooth(clamp01((x - 1.27) / 0.08)) * clamp01((1.45 - y) / 0.05)); f = clamp01(0.3 + (1.24 - x) / 0.2); if (y > 1.66 && x > 0.8) f = 1.7; }
    if (b === B.earL || b === B.earR) { const hollow = smooth(clamp01((nx - 0.25) / 0.4)); q = mix(WHITE, ROSE, hollow * 0.8); f = lerp(1.25, 0.45, hollow); }
    if (b >= B.fL && b < B.tail) { q = mix(SOFT, WHITE, smooth(clamp01((0.5 - y) / 0.2))); f = 0.75; if (y < 0.085) { q = HOOF; f = 0; } }
    if (b >= B.tail + 2) f = 1.9; if (b === B.chest && x > 0.45 || b === B.neck) f = 1.45; if (b <= B.chest && ny < -0.5) f = 1.5;
    c.set(q, i * 3); fur[i] = f;
  }
  return { c, fur };
}
// soft wool: thick at the root, thin and feathery at the tips, lit through where it is thin
const WOOL_V = { pars: 'attribute float aShell; attribute float aFur; varying float vSh, vFl; uniform float uFur;', begin: 'vSh = aShell; vFl = aFur; transformed += (objectNormal * aShell + vec3(-0.3, -0.5, 0.0) * aShell * aShell * 0.6) * aFur * uFur;' };
const WOOL_F = {
  pars: 'varying float vSh, vFl; uniform float uGlow; float wH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }',
  color: `if (vSh > 0.001) { vec3 q = vOPos * 74.0; q.xy += 0.35 * sin(vOPos.yz * 41.0); vec3 c = floor(q), fr = fract(q) - 0.5; float rn = wH(c), rl = 1.0 - vSh / (0.35 + 0.65 * rn); if (rl <= 0.0 || vFl < 0.02) discard;
      float d = length(fr + (vec3(wH(c + 7.1), wH(c + 3.7), wH(c + 1.3)) - 0.5) * 0.4), fw = max(fwidth(d), 0.03), cov = clamp((sqrt(rl) * 0.74 - d) / fw * 0.6 + 0.5, 0.0, 1.0); cov = mix(cov, rl, clamp(fw * 1.5 - 0.4, 0.0, 1.0)); if (cov < 0.05) discard; diffuseColor.a *= cov; }
    diffuseColor.rgb *= mix(vec3(0.8, 0.74, 0.86), vec3(1.05), mix(1.0, vSh, clamp(vFl, 0.0, 1.0)));`,
  end: 'outgoingLight += diffuseColor.rgb * uGlow * (0.55 + 0.45 * vSh);'
};

// ── small maths ──
const AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1), QA = new Quaternion(), QB = new Quaternion(), V0 = V(), V1 = V(), V2 = V(), V3 = V(), V4 = V(), M0 = new Matrix4(), M1 = new Matrix4(), M2 = new Matrix4();
const basis = (m, d, p) => { V3.crossVectors(d, p).normalize(); V4.crossVectors(V3, d); return m.makeBasis(d, V4, V3); }, turn = (o, d0, p0, d1, p1) => { basis(M0, d0, p0); basis(M1, d1, p1); M0.transpose(); return o.multiplyMatrices(M1, M0); };
class Spring { constructor(x, k, d) { this.x = this.t = x; this.v = 0; this.k = k; this.d = d; } step(dt) { this.v += ((this.t - this.x) * this.k - this.v * this.d) * dt; return (this.x += this.v * dt); } }
//          back height, nose up, neck, head, how far the legs are folded away
const POSE = { stand: [0, 0, 0, 0, 0], graze: [-0.05, -0.1, -1.3, -0.35, 0], lie: [-0.66, 0, 0.02, 0.05, 1], sleep: [-0.67, 0, -0.95, -0.15, 1], bow: [-0.13, -0.2, -0.55, -0.3, 0] };

export class Calf {
  constructor(o) {
    o = o || {}; const made = Calf.made || (Calf.made = (() => { const s = sculpt(parts(), { bones: BONES, cell: Calf.cell, sigma: 0.05, cutoff: 0.13 }); return { s, c: coat(s) }; })());
    this.group = new Group(); this.size = o.size || 1; this.group.scale.setScalar(this.size); this.pos = this.group.position; this.yaw = o.yaw || 0; this.bones = Array.from({ length: BONES }, () => { const b = new Bone(); b.matrixAutoUpdate = false; return b; });
    const bind = this._bind(), sk = this.skeleton = new Skeleton(this.bones, bind.map((p) => new Matrix4().makeTranslation(-p.x, -p.y, -p.z))); this.bindP = bind; this.uGlow = { value: 0.3 };
    const skin = (g, m) => { const q = new SkinnedMesh(g, m); q.bindMode = 'detached'; q.bind(sk, new Matrix4()); q.frustumCulled = false; this.group.add(q); return q; };
    this.mesh = skin(furGeometry(made.s, Calf.shells, made.c.c, made.c.fur), paper({ vertexColors: true, grain: 0.3, wrap: 0.6, rim: 1.1, alphaToCoverage: true, vert: WOOL_V, frag: WOOL_F, uniforms: { uFur: { value: 0.062 }, uGlow: this.uGlow }, key: 'wool' })); this.mesh.receiveShadow = true;
    this.caster = skin(plainGeometry(made.s), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); this.caster.castShadow = true;
    // the blur of soft chalk round the animal
    this.halo = [new Halo({ r: 1.5, color: '#f3d9ff', power: 0.2 }), new Halo({ r: 0.85, color: '#fff0fb', power: 0.22 })]; for (const h of this.halo) this.group.add(h.group); this.shine = 1;
    this._face(); this.mode = o.mode || 'stand'; this.speed = 0; this.phase = 0; this.t = hash(o.seed || 7) * 20; this.look = null; this.lids = 1; this.turnRate = 0; this.air = 0; this.act_ = null; this.earMood = 0; this.idle = true; this._bl = 2; this._ear = 1;
    this.p = POSE[this.mode].map((x) => new Spring(x, 26, 10)); this.s = { ly: new Spring(0, 26, 9.5), lp: new Spring(0, 26, 9.5), tilt: new Spring(0, 24, 7), eL: new Spring(0, 60, 7), eR: new Spring(0, 60, 7), lid: new Spring(1, 150, 24) }; this.tailA = new Float32Array(TAIL); this.update(1e-3); this.update(1e-3);
  }
  _bind() { const b = [], m = (p, s) => V(p.x, p.y, p.z * s); b[B.hips] = J.hips; b[B.mid] = J.mid; b[B.chest] = J.chest; b[B.neck] = J.neck; b[B.head] = J.head; b[B.earL] = m(J.ear, -1); b[B.earR] = m(J.ear, 1); for (const [i, s] of [[B.fL, -1], [B.fR, 1]]) J.fore.forEach((p, k) => { b[i + k] = m(p, s); }); for (const [i, s] of [[B.hL, -1], [B.hR, 1]]) J.hind.forEach((p, k) => { b[i + k] = m(p, s); }); for (let i = 0; i < TAIL; i++) b[B.tail + i] = tailAt(i); return b; }
  _face() {
    const h = this.head = new Group(); h.matrixAutoUpdate = false; this.group.add(h); const loc = (x, y, z) => V(x - J.head.x, y - J.head.y, z), ink = new MeshBasicMaterial({ color: 0x5b3a55 }); this.eyes = [];
    for (const s of [-1, 1]) {
      const g = new Group(), e = bead(0.062, '#ecd3ee'); g.position.copy(loc(1.02, 1.56, s * 0.166)); g.rotation.set(0, 0, 0); g.lookAt(g.position.clone().add(V(0.62, 0.05, s * 0.95))); g.add(e);
      // three long lashes
      const p = []; for (let i = 0; i < 4; i++) { const a = 0.35 + i * 0.36, c = Math.cos(a) * s, y = Math.sin(a), r0 = 0.05, r1 = 0.093 - i * 0.004, w = 0.0065; p.push(c * r0 - y * w, y * r0 + c * w, 0.026, c * r0 + y * w, y * r0 - c * w, 0.026, c * r1 * 1.06, y * r1 * 0.8 + 0.012, 0.042); } const lg = new BufferGeometry(); lg.setAttribute('position', new Float32BufferAttribute(p, 3)); const L = new Mesh(lg, new MeshBasicMaterial({ color: 0x4a2c46, side: DoubleSide })); g.add(L); h.add(g); this.eyes.push({ g, e, L, s });
    }
    for (const s of [-1, 1]) { const n = new Mesh(BEAD, ink); n.position.copy(loc(1.378, 1.385, s * 0.066)); n.scale.set(0.012, 0.024, 0.02); n.rotation.set(0, 0, 0.5); h.add(n); }
    const m = [[1.372, 1.285, 0], [1.352, 1.268, 0.05], [1.3, 1.272, 0.104], [1.235, 1.3, 0.138], [1.185, 1.335, 0.15]]; for (const s of [-1, 1]) h.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(m.map((q) => loc(q[0], q[1], q[2] * s))), 14, 0.0052, 5), ink));
  }
  place(x, y, z, yaw) { this.pos.set(x, y, z); if (yaw !== undefined) this.yaw = yaw; return this; }
  act(kind) { this.act_ = { kind, t: 0, d: { sniff: 1.6, shake: 1.0, nuzzle: 1.8, blink: 1.0, ears: 0.8, nod: 1.0, moo: 1.4 }[kind] || 1 }; return this.act_.d; }
  // places on the animal, in the world
  anchor(name, out) { const p = { nose: [B.head, 0.62, -0.06, 0], forehead: [B.head, 0.2, 0.3, 0], neck: [B.neck, 0.08, 0.24, 0], back: [B.mid, 0.02, 0.32, 0], chest: [B.chest, 0.3, -0.05, 0] }[name]; out = out || V(); this.group.updateMatrixWorld(); return out.set(p[1], p[2], p[3]).applyMatrix4(this.bones[p[0]].matrixWorld).applyMatrix4(this.group.matrixWorld); }
  back(out) { return this.anchor('back', out); }

  update(dt) {
    dt = Math.min(dt, 0.05); const t = (this.t += dt), S = this.s, P = this.p, a = this.act_, T = POSE[this.mode] || POSE.stand; let lid = this.lids, neck = 0, nod = 0, tilt = 0, shake = 0, ear = this.earMood;
    if (a) { a.t += dt; const u = clamp01(a.t / a.d), b = Math.sin(Math.PI * u); if (a.kind === 'sniff') { neck = 0.16 * b; nod = Math.sin(t * 17) * 0.02 * b; ear = 0.5 * b; } else if (a.kind === 'shake') { shake = Math.sin(u * TAU * 4) * 0.4 * (1 - u); ear = Math.sin(u * 34) * (1 - u); } else if (a.kind === 'nuzzle') { neck = -0.1 * b; tilt = 0.34 * Math.sin(u * TAU) * b; nod = 0.14 * Math.sin(u * TAU * 2) * b; lid *= 1 - smooth(clamp01(b * 1.8)); } else if (a.kind === 'blink') lid *= 1 - Math.pow(b, 0.5); else if (a.kind === 'nod') nod = Math.sin(u * TAU * 1.5) * 0.18 * (1 - u); else if (a.kind === 'moo') { neck = 0.3 * b; nod = 0.18 * b; ear = -0.4 * b; } else if (a.kind === 'ears') ear = Math.sin(u * 22) * (1 - u); if (u >= 1) this.act_ = null; }
    const w = clamp01(this.speed / 0.35); P.forEach((q, i) => { q.t = T[i]; q.step(dt); }); const [dy, pit, nk, hd, fold] = P.map((q) => q.x), lie = clamp01(fold);
    // ── an unhurried walk ──
    const sp = this.speed / this.size, stride = 0.95 + 0.35 * Math.min(sp, 2); this.phase = (this.phase + dt * sp / stride) % 1; const ph = this.phase, s1 = Math.sin(TAU * ph), c2 = Math.cos(2 * TAU * ph), br = Math.sin(t * (lie > 0.5 ? 1.1 : 1.5)) * 0.007, F = this._f || (this._f = { qm: new Quaternion(), qh: new Quaternion(), qc: new Quaternion(), qn: new Quaternion(), qd: new Quaternion(), m: V(), h: V(), c: V(), n: V(), d: V() });
    const eul = (q, y, p, r) => { q.setFromAxisAngle(AY, y); QA.setFromAxisAngle(AZ, p); q.multiply(QA); if (r) { QA.setFromAxisAngle(AX, r); q.multiply(QA); } return q; }, bone = (i, p, q) => { this.bones[i].matrixWorld.makeRotationFromQuaternion(q).setPosition(p); };
    const sway = w * 0.045 * s1, bend = clamp(this.turnRate * 0.16, -0.3, 0.3); F.m.set(J.mid.x, J.mid.y + dy + br - w * 0.014 * c2 + this.air, 0); eul(F.qm, 0, pit, sway); eul(F.qh, bend + sway * 0.7, pit + 0.02 * w * c2, sway * 1.2); eul(F.qc, -bend - sway * 0.7, pit - 0.02 * w * c2, -sway * 0.4);
    F.h.copy(J.hips).sub(J.mid).applyQuaternion(F.qh).add(F.m); F.c.copy(J.chest).sub(J.mid).applyQuaternion(F.qc).add(F.m); bone(B.hips, F.h, F.qh); bone(B.mid, F.m, F.qm); bone(B.chest, F.c, F.qc);
    // ── neck and head ──
    let ly = 0, lp = 0; if (this.look) { this.group.updateMatrixWorld(); M2.copy(this.group.matrixWorld).invert(); V0.copy(this.look).applyMatrix4(M2).sub(V1.copy(J.head).setY(J.head.y + dy)); ly = Math.atan2(-V0.z, V0.x); lp = Math.atan2(V0.y, Math.hypot(V0.x, V0.z)); if (Math.abs(ly) > 2.4) ly *= 0.3; } else if (this.idle) { if (t > (this._nl || 0)) { this._nl = t + 2.4 + Math.random() * 4; this._ly = (Math.random() - 0.5) * (w ? 0.5 : 1.3); this._lp = (Math.random() - 0.6) * 0.3; } ly = this._ly || 0; lp = this._lp || 0; }
    S.ly.t = clamp(ly, -1.5, 1.5); S.lp.t = clamp(lp, -0.8, 0.7); S.tilt.t = tilt + (this.tilt || 0); S.ly.step(dt); S.lp.step(dt); S.tilt.step(dt); const bob = w * 0.05 * Math.sin(2 * TAU * ph + 0.6);
    eul(F.qn, S.ly.x * 0.45 - bend, pit * 0.4 + nk + neck + S.lp.x * 0.35 + bob, 0); F.n.copy(J.neck).sub(J.chest).applyQuaternion(F.qc).add(F.c); F.d.copy(J.head).sub(J.neck).applyQuaternion(F.qn).add(F.n); eul(F.qd, S.ly.x * 0.95 - bend + shake * 0.4, hd + S.lp.x * 0.7 + nod - bob * 0.6 + nk * 0.3, S.tilt.x + shake); bone(B.neck, F.n, F.qn); bone(B.head, F.d, F.qd);
    this.head.matrix.copy(this.bones[B.head].matrixWorld); this.head.matrixWorldNeedsUpdate = true;
    // ── ears ── they hang a little, turn towards sounds, swing with every step
    this._ear -= dt; if (this._ear < 0) { this._ear = 1.4 + Math.random() * 4; (Math.random() < 0.5 ? S.eL : S.eR).v += (Math.random() < 0.5 ? 5 : -4); } S.eL.t = S.eR.t = ear; S.eL.step(dt); S.eR.step(dt);
    for (const s of [-1, 1]) { const e = s < 0 ? S.eL.x : S.eR.x, i = s < 0 ? B.earL : B.earR; V0.copy(this.bindP[i]).sub(J.head).applyQuaternion(F.qd).add(F.d); QB.copy(F.qd); QA.setFromAxisAngle(AX, s * (0.16 - e * 0.45 + w * 0.09 * Math.sin(2 * TAU * ph + 1.4) + lie * 0.1)); QB.multiply(QA); QA.setFromAxisAngle(AY, -s * (0.1 + e * 0.35)); QB.multiply(QA); bone(i, V0, QB); }
    // ── legs ──
    const off = [0, 0.5, 0.25, 0.75]; for (let l = 0; l < 4; l++) { const hind = l < 2, s = l % 2 ? 1 : -1; this._leg(hind, s, (ph + off[l]) % 1, stride * 0.62, w, lie, hind ? F.h : F.c, hind ? F.qh : F.qc, hind ? J.hips : J.chest, bone); }
    // ── tail ──
    V0.copy(J.tail).sub(J.hips).applyQuaternion(F.qh).add(F.h); const lo = V1.copy(V0); for (let i = 0; i < TAIL; i++) { const want = Math.sin(t * (1.1 + w) - i * 0.7) * (0.12 + 0.1 * i) + sway * 2; this.tailA[i] += (want - this.tailA[i]) * (1 - Math.exp(-dt * 9)); QB.setFromAxisAngle(AX, this.tailA[i]); QA.setFromAxisAngle(AZ, -0.12 - lie * 0.3 - 0.05 * Math.sin(t * 0.8 - i)); QB.premultiply(QA); bone(B.tail + i, lo, QB); V2.set(-0.03, -J.seg, 0).applyQuaternion(QB); lo.add(V2); if (lo.y < 0.05) lo.y = 0.05; }
    // ── eyes ──
    this._bl -= dt; if (this._bl < 0) { this._bl = 2.6 + Math.random() * 4; S.lid.v = -17; } S.lid.t = this.mode === 'sleep' ? 0 : lid; S.lid.step(dt); S.lid.x = clamp(S.lid.x, 0, 1.02); for (const e of this.eyes) { e.e.open.value = S.lid.x; e.L.scale.y = lerp(-0.72, 1, S.lid.x); e.L.position.y = lerp(0.012, 0, S.lid.x); }
    QA.setFromAxisAngle(AY, this.yaw); this.group.quaternion.copy(QA); this.halo[0].group.position.copy(F.m).setY(F.m.y - 0.05); this.halo[1].group.position.copy(F.d); this.halo[0].k.value = 0.2 * this.shine; this.halo[1].k.value = 0.22 * this.shine;
  }
  _leg(hind, s, g, L, w, lie, from, q0, c0, bone) {
    const R = hind ? J.hind : J.fore, i0 = hind ? (s < 0 ? B.hL : B.hR) : (s < 0 ? B.fL : B.fR), duty = 0.64; let gx = 0, gy = 0, roll = 0; if (g < duty) gx = lerp(L / 2, -L / 2, g / duty); else { const u = (g - duty) / (1 - duty); gx = lerp(-L / 2, L / 2, u * u * (3 - 2 * u)); gy = Math.sin(Math.PI * Math.pow(u, 0.8)) * 0.13; roll = -Math.sin(Math.PI * Math.min(1, u * 1.3)) * 0.8; } gx *= w; gy *= w; roll *= w;
    const A = this._A || (this._A = V()), K = this._K || (this._K = V()), W = this._W || (this._W = V()), D = this._D || (this._D = V()), pole = this._P || (this._P = V()), d0 = this._d0 || (this._d0 = V()), d1 = this._d1 || (this._d1 = V()), p0 = this._p0 || (this._p0 = V());
    A.set(R[0].x, R[0].y, R[0].z * s).sub(c0).applyQuaternion(q0).add(from); W.set(R[2].x + gx, R[2].y + gy + this.air * 0.8, R[2].z * s);
    if (lie > 0) { V2.set(hind ? -0.02 : 0.76 + s * 0.07, 0.075, s * (hind ? 0.33 : 0.2)); W.lerp(V2, lie); roll = lerp(roll, hind ? 0.2 : -0.9, lie); }
    const l1 = R[0].distanceTo(R[1]), l2 = R[1].distanceTo(R[2]); D.copy(W).sub(A); const far = D.length(), d = clamp(far, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.003); D.divideScalar(far || 1); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); p0.set(hind ? 1 : 1, 0.1, 0); pole.set(1, lerp(0.1, hind ? 0.3 : -0.3, lie), s * lerp(0.05, hind ? 0.5 : 0.3, lie)); V2.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); K.copy(A).addScaledVector(D, l1 * ca).addScaledVector(V2, l1 * sa); W.copy(A).addScaledVector(D, d);
    d0.set(R[1].x - R[0].x, R[1].y - R[0].y, (R[1].z - R[0].z) * s).normalize(); d1.copy(K).sub(A).normalize(); turn(M2, d0, p0, d1, pole); M2.setPosition(A); this.bones[i0].matrixWorld.copy(M2); d0.set(R[2].x - R[1].x, R[2].y - R[1].y, (R[2].z - R[1].z) * s).normalize(); d1.copy(W).sub(K).normalize(); turn(M2, d0, p0, d1, pole); M2.setPosition(K); this.bones[i0 + 1].matrixWorld.copy(M2); QB.setFromAxisAngle(AZ, roll); bone(i0 + 2, W, QB);
  }
}
Calf.shells = 11; Calf.cell = 0.037; Calf.made = null;
// the coat follows the device, like the cats': called before the first calf is made
Calf.quality = (tier) => { Calf.shells = tier.name === 'high' ? 12 : tier.name === 'mid' ? 8 : 5; Calf.cell = tier.name === 'high' ? 0.035 : tier.name === 'mid' ? 0.043 : 0.05; Calf.made = null; };
