// Magic cats — who lives at the cottage, besides the cats: a felt mouse, and the girl Rose with her saucers. `Stroll` walks somebody over
// the lawn (steered or sent, round the furniture); `Rose` carries empty saucers in a wobbling stack and leads the full ones behind
// her like ducklings, because moonlight weighs nothing; `Bottle` is the white bottle from Inese's window.

import { Group, Mesh, SphereGeometry, LatheGeometry, BufferGeometry, Float32BufferAttribute, Vector2, Vector3, Color, MeshBasicMaterial, BackSide } from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { sculpt, plainGeometry } from '../actors/sculpt.js';
import { Doll } from '../actors/doll.js';
import { tinted, at } from '../world/kit.js';
import { TAU, clamp, clamp01, lerp, smooth, ease } from '../util.js';

const V = new Vector3(), W = new Vector3(), Q = new Vector3(), wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

// ── walking ── who: anything with pos, yaw and (perhaps) speed. face: how its yaw follows a direction (a doll looks along +z, a mouse along +x)
export class Stroll {
  // o: {speed, accel, r: own girth, blocks: [{x, z, r}], box: [x0, z0, x1, z1], floor(x, z), along: true → faces +x}
  constructor(who, o) { this.who = who; this.pos = who.pos; this.o = Object.assign({ speed: 1.9, accel: 8, r: 0.24, blocks: [], box: null, floor: null }, o || {}); this.v = new Vector3(); this.dir = { x: 0, z: 0 }; this.goal = null; this.frozen = false; this.on = this.o.on || (() => {}); this.step = 0; }
  drive(x, z) { this.dir.x = x; this.dir.z = z; if (Math.hypot(x, z) > 0.12) { const g = this.goal; this.goal = null; if (g && g.done) g.done(false); } }
  // o: {speed, face: yaw on arrival, free: may leave the box, done(arrived): always called, also when something else comes in between}
  go(x, z, o) { this.stop(); this.goal = Object.assign({ x, z }, o || {}); this.near = 1e9; this.lost = 0; return this; }
  stop() { const g = this.goal; this.goal = null; this.dir.x = this.dir.z = 0; if (g && g.done) g.done(false); }
  get busy() { return !!this.goal; }
  // the way round whatever stands in it: on the nearer side, but not between the tree and the house. A walk to a goal looks `far` ahead, a hand that steers only slides along what it touches
  _round(gx, gz, far) {
    const P = this.pos, o = this.o, out = this.way || (this.way = { x: 0, z: 0 }); for (const b of o.blocks) { const R = b.r + o.r + 0.06, ox = b.x - P.x, oz = b.z - P.z, al = ox * gx + oz * gz, la = -ox * gz + oz * gx; if (al <= 0 || al >= (far === undefined ? R + 0.2 : far) || Math.abs(la) >= R) continue; let s = la > 0 ? -1 : 1; if (o.box && b.z + gx * s * R < o.box[1] + 0.04) s = gx > 0 ? 1 : -1;
      const k = (1 - s * -la / R) * 0.9 + 0.3, x = gx - gz * s * k, z = gz + gx * s * k, l = Math.hypot(x, z); gx = x / l; gz = z / l; }
    out.x = gx; out.z = gz; return out;
  }
  update(dt) {
    const w = this.who, P = this.pos, o = this.o, v = this.v; if (this.frozen) { v.set(0, 0, 0); w.speed = 0; return; } let gx = 0, gz = 0, max = o.speed, free = false; const m = Math.hypot(this.dir.x, this.dir.z), g = this.goal;
    if (m > 0.12) { const q = this._round(this.dir.x / m, this.dir.z / m); gx = q.x; gz = q.z; max *= clamp(m, 0.3, 1); }
    else if (g) {
      free = !!g.free; const dx = g.x - P.x, dz = g.z - P.z, d = Math.hypot(dx, dz); if (g.speed) max = g.speed; this.lost = d < this.near - 0.02 ? 0 : this.lost + dt; this.near = Math.min(this.near, d);
      if (d < 0.05 || this.lost > 2.5) { this.goal = null; if (g.face !== undefined) this.turn = g.face; if (g.done) g.done(true); } else { const q = this._round(dx / d, dz / d, Math.min(d, 1.7)); gx = q.x; gz = q.z; max = Math.min(max, 0.3 + d * 3.6); }
    }
    const a = 1 - Math.exp(-dt * (gx || gz ? o.accel : 10)); v.x += (gx * max - v.x) * a; v.z += (gz * max - v.z) * a; P.x += v.x * dt; P.z += v.z * dt;
    for (const b of o.blocks) { const dx = P.x - b.x, dz = P.z - b.z, d = Math.hypot(dx, dz) || 1e-3, R = b.r + o.r; if (d < R) { P.x = b.x + dx / d * R; P.z = b.z + dz / d * R; } }
    if (o.box && (m > 0.12 || (g && !free))) { P.x = clamp(P.x, o.box[0], o.box[2]); P.z = clamp(P.z, o.box[1], o.box[3]); } if (o.floor) { const y = o.floor(P.x, P.z); P.y += (y - P.y) * (1 - Math.exp(-dt * 16)); }
    const sp = Math.hypot(v.x, v.z); w.speed = sp < 0.04 ? 0 : sp; if (sp > 0.12 && (gx || gz)) { this.turn = undefined; const y = o.along ? Math.atan2(-v.z, v.x) : Math.atan2(v.x, v.z); w.yaw += wrap(y - w.yaw) * (1 - Math.exp(-dt * 10)); this.step -= dt * sp; if (this.step < 0) { this.step = o.stride || 0.42; this.on('step'); } }
    else if (this.turn !== undefined) w.yaw += wrap(this.turn - w.yaw) * (1 - Math.exp(-dt * 7));
  }
}

// ── the mouse ── one piece of grey-lilac felt that faces +x; it runs, sits up, and rides on things that move
let MOUSE = null;
function mouseGeo() {
  if (MOUSE) return MOUSE; const E = (x, y, z, a, b, c, k, rot) => ({ b: 0, e: [x, y, z], r: [a, b, c], k: k || 0.03, rot }), P = [E(-0.02, 0.082, 0, 0.11, 0.072, 0.066, 0.05), E(-0.085, 0.08, 0, 0.075, 0.072, 0.068, 0.05), E(0.085, 0.112, 0, 0.066, 0.056, 0.055, 0.045), { b: 0, a: [0.1, 0.108, 0], z: [0.172, 0.094, 0], r: 0.04, s: 0.014, k: 0.03 }];
  for (const s of [-1, 1]) P.push(E(0.056, 0.186, s * 0.056, 0.017, 0.049, 0.045, 0.014, [s * -0.25, s * 0.25, 0]), { cut: true, b: 0, e: [0.076, 0.188, s * 0.058], r: [0.014, 0.036, 0.032], k: 0.01 }, E(0.055, 0.014, s * 0.036, 0.028, 0.013, 0.015, 0.012), E(-0.05, 0.014, s * 0.05, 0.04, 0.014, 0.019, 0.014));
  const s = sculpt(P, { bones: 1, cell: 0.0088 }), n = s.count, c = new Float32Array(n * 3), base = new Color('#a596b8'), belly = new Color('#f3e6ea'), pink = new Color('#f2a0b0'), q = new Color(); for (let i = 0; i < n; i++) { const x = s.position[i * 3], y = s.position[i * 3 + 1], z = Math.abs(s.position[i * 3 + 2]); q.copy(base).lerp(belly, smooth(clamp01((0.062 - y) / 0.03)) * 0.9); q.lerp(belly, smooth(clamp01((x - 0.115) / 0.03)) * smooth(clamp01((0.108 - y) / 0.02))); if (y < 0.026) q.copy(pink); if (y > 0.15 && s.normal[i * 3] > 0.45 && z > 0.02) q.copy(pink); if (x > 0.176) q.set('#ee6f8a'); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; }
  MOUSE = plainGeometry(s, c); MOUSE.userData.keep = true; return MOUSE;
}
export class Mouse {
  constructor(o) {
    o = o || {}; this.group = new Group(); this.pos = this.group.position; this.size = o.size || 1.35; this.group.scale.setScalar(this.size); this.yaw = 0; this.speed = 0; this.t = Math.random() * 9; this.up = 0; this.uk = 0; this.look = null; this.seat = null; this.hop = null; this.hy = 0; this.body = new Group(); this.group.add(this.body);
    const m = new Mesh(mouseGeo(), paper({ vertexColors: true, grain: 1, scale: 4, crayon: 0.25, wrap: 0.5, rim: 0.9 })); m.castShadow = m.receiveShadow = true; this.body.add(m); const dot = new SphereGeometry(1, 12, 9);
    const E = []; for (const s of [-1, 1]) E.push([dot, '#1c1420', at(0.128, 0, s * 0.036, 0, 0, 0, 0.0135)], [dot, '#ffffff', at(0.1375, 0.0075, s * 0.0394, 0, 0, 0, 0.0049)]); this.eyes = new Mesh(tinted(E), new MeshBasicMaterial({ vertexColors: true })); this.eyes.position.y = 0.13; this.body.add(this.eyes);
    const wp = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = 0.094, a = [0.165, y, s * 0.012], b = [0.15 - i * 0.012, y + 0.03 - i * 0.022, s * 0.09]; wp.push(...a, ...b, b[0], b[1] - 0.0022, b[2]); } const wg = new BufferGeometry(); wg.setAttribute('position', new Float32BufferAttribute(wp, 3)); this.body.add(new Mesh(wg, new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, transparent: true, opacity: 0.7 })));
    this.n = 11; const tg = new BufferGeometry(), ix = []; for (let i = 0; i < this.n; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; ix.push(a, b, a + 4, b, b + 4, a + 4); } tg.setAttribute('position', new Float32BufferAttribute(new Float32Array((this.n + 1) * 12), 3)); tg.setAttribute('normal', new Float32BufferAttribute(new Float32Array((this.n + 1) * 12).fill(0.577), 3)); tg.setIndex(ix); this.tail = new Mesh(tg, paper({ color: '#ee9db0', grain: 0.4, wrap: 0.6 })); this.tail.frustumCulled = false; this.body.add(this.tail); this._bl = 2;
  }
  place(x, y, z, yaw) { this.pos.set(x, y, z); if (yaw !== undefined) this.yaw = yaw; this.seat = null; this.hop = null; return this; }
  // jumps to a place (a point, or a function if it moves) and stays there
  leap(to, sec, h, done) { this.hop = { a: this.pos.clone(), to, t: 0, sec: sec || 0.42, h: h || 0.35, done }; this.seat = null; return this; }
  get busy() { return !!this.hop; }
  update(dt) {
    this.t += dt; const t = this.t, P = this.pos, b = this.body; const f = (q) => (typeof q === 'function' ? q(W) : W.copy(q));
    if (this.hop) { const h = this.hop, to = f(h.to); h.t = Math.min(1, h.t + dt / h.sec); const x = to.x - h.a.x, z = to.z - h.a.z; if (Math.hypot(x, z) > 0.08) this.yaw += wrap(Math.atan2(-z, x) - this.yaw) * (1 - Math.exp(-dt * 18)); P.lerpVectors(h.a, to, h.t); P.y += Math.sin(Math.PI * h.t) * h.h; if (h.t >= 1) { this.seat = h.to; this.hop = null; this.sq = 1; if (h.done) h.done(); } } else if (this.seat) P.copy(f(this.seat));
    const run = clamp01(this.speed / 0.5), ph = t * (9 + this.speed * 7); this.uk += (this.up - this.uk) * (1 - Math.exp(-dt * 9)); this.sq = (this.sq || 0) * Math.exp(-dt * 9); b.position.y = run * Math.abs(Math.sin(ph)) * 0.032 + Math.sin(t * 5) * 0.0016; b.rotation.z = this.uk * 0.86 + run * Math.sin(ph) * 0.12 + (this.hop ? 0.5 - this.hop.t : 0); b.position.x = -this.uk * 0.02; b.rotation.x = Math.sin(t * 2.3) * 0.02; b.scale.set(1 + this.sq * 0.12, 1 - this.sq * 0.25 + Math.sin(t * 6) * 0.012, 1 + this.sq * 0.12);
    this._bl -= dt; if (this._bl < -0.1) this._bl = 1.4 + Math.random() * 3.4; const s = this._bl < 0 || this.shut ? 0.12 : 1; this.eyes.scale.y += (s - this.eyes.scale.y) * Math.min(1, dt * 30);
    if (this.look && !this.hop && run < 0.1) { const l = f(this.look), a = Math.atan2(-(l.z - P.z), l.x - P.x); this.yaw += wrap(a - this.yaw) * (1 - Math.exp(-dt * 5)); } this.group.rotation.set(0, this.yaw, 0);
    // the tail is drawn afresh: a pink string that trails and curls
    const p = this.tail.geometry.attributes.position; let x = -0.145, y = 0.062, z = 0, el = 0.1 - this.uk * 0.8; for (let i = 0; i <= this.n; i++) { const u = i / this.n, r = lerp(0.0125, 0.004, u), a = Math.sin(t * (2 + run * 9) - u * 4.2) * (0.35 + u * 0.8) * 0.75; for (let j = 0; j < 4; j++) { const q = j / 4 * TAU; p.setXYZ(i * 4 + j, x, y + Math.cos(q) * r, z + Math.sin(q) * r); } const e = el + u * (1.35 + this.uk * 0.8), l = 0.0275; x -= Math.cos(e) * Math.cos(a) * l; y = Math.max(0.012, y + Math.sin(e) * l * (this.seat ? 0.4 : 1) - (u < 0.35 ? 0.006 : 0)); z += Math.sin(a) * Math.cos(e) * l; } p.needsUpdate = true;
  }
}

// ── Inese's white bottle ── its mouth is up (+y); tip it and drops come out. White before white light: so it is drawn with a black line, as hers is
export class Bottle {
  constructor(s) { this.group = new Group(); const P = [[0, 0], [0.075, 0], [0.082, 0.012], [0.082, 0.17], [0.066, 0.215], [0.034, 0.25], [0.032, 0.29], [0.04, 0.297], [0.038, 0.31], [0, 0.308]].map((p) => new Vector2(p[0], p[1])); const m = new Mesh(tinted([[new LatheGeometry(P, 20), '#fdfdfb', null], ...[0.05, 0.09, 0.13].map((y, i) => [new SphereGeometry(0.011, 7, 5), '#7fa8ef', at(Math.sin(i * 2.1 - 1) * 0.081, y, Math.cos(i * 2.1 - 1) * 0.081)])]), paper({ vertexColors: true, grain: 0.2, wrap: 0.45, rim: 1, thin: 0.4 })); m.castShadow = true; m.position.y = -0.13; const o = new Mesh(new LatheGeometry(P.map((p, i) => new Vector2(p.x + (p.x ? 0.0085 : 0), p.y + (i < 2 ? -0.0085 : i > 7 ? 0.0085 : 0))), 20), new MeshBasicMaterial({ color: 0x241a2c, side: BackSide })); o.position.y = -0.13; this.group.add(m, o); this.group.scale.setScalar(s || 1); }
  mouth(out) { this.group.updateMatrixWorld(); return this.group.localToWorld(out.set(0, 0.18, 0)); }
}

// ── a drop of milk that has stayed on a cat's nose ──
export class MilkDrop {
  constructor(show, cat) { const m = this.group = new Mesh(new SphereGeometry(0.03, 12, 9), new MeshBasicMaterial({ color: 0xffffff })); m.material.color.setRGB(1.5, 1.6, 1.8); m.scale.set(0.8, 0.75, 1.1); m.visible = false; show.scene.add(m); show.tickers(() => { if (m.visible) cat.toWorld(cat.anchor('nose', m.position)); }); }
  show(on) { this.group.visible = on; }
}

// ── the girl ──
export class Rose {
  constructor(show, set, o) {
    this.show = show; this.set = set; const d = this.doll = show.add(new Doll('rose', o)); if (show.tier.name !== 'high') d.group.traverse((m) => { if (m.isMesh && m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere(); if (m.isMesh && m.geometry.boundingSphere.radius * m.scale.x < 0.09) m.castShadow = false; }); this.pos = d.pos; const b = set.blocks(); this.walk = new Stroll(d, Object.assign({ speed: 2.3, accel: 7, r: 0.26, blocks: b, box: [-5.6, 0.95, 5.2, 4.7], floor: (x, z) => set.floor(x, z), stride: 0.44 }, o || {})); this.stack = []; this.train = []; this.sw = { x: 0, z: 0, vx: 0, vz: 0 }; this.lv = new Vector3(); this.lp = new Vector3(); this.t = 0; show.tickers((dt) => this.update(dt));
  }
  place(x, y, z, yaw) { this.doll.place(x, y, z, yaw); this.walk.stop(); this.lp.copy(this.pos); return this; }
  // where a stack is carried: before the chest, between the hands
  lap(out) { const d = this.doll; d.hand('L', V); d.hand('R', Q); return (out || W).copy(V).add(Q).multiplyScalar(0.5).add(V.set(Math.sin(d.yaw) * 0.1, 0.03, Math.cos(d.yaw) * 0.1)); }
  hold(list) { this.stack = list.slice(); this.doll.arms.L = this.doll.arms.R = 'hold'; }
  // the topmost saucer flies to its place in a small arc
  async give(to, $, o) { const c = this.stack.pop(); if (!c) return null; const s = $ || this.show, a = c.pos.clone(), q = to(V).clone(); this.doll.lean = 0.42; await s.tween((o && o.sec) || 0.5, (k) => { q.copy(to(V)); c.pos.lerpVectors(a, q, k); c.pos.y += Math.sin(Math.PI * k) * 0.28; c.body.rotation.x = Math.sin(Math.PI * k) * 0.3; }, ease.inOutSine); c.seat = to; c.body.rotation.x = 0; c.slosh(0.5, 0.3); this.doll.lean = 0; if (!this.stack.length) this.doll.arms.L = this.doll.arms.R = 'down'; return c; }
  // a full saucer lifts off and joins the procession
  follow(c) { c.seat = null; c.lift = 0; this.train.push(c); }
  update(dt) {
    this.t += dt; this.walk.update(dt); const s = this.sw, d = this.doll; V.copy(this.pos).sub(this.lp).divideScalar(Math.max(dt, 1e-3)); this.lp.copy(this.pos); if (V.length() < 12) { s.vx += -(V.x - this.lv.x) * 0.55; s.vz += -(V.z - this.lv.z) * 0.55; this.lv.copy(V); } s.vx += (-s.x * 90 - s.vx * 4.2) * dt; s.vz += (-s.z * 90 - s.vz * 4.2) * dt; s.x = clamp(s.x + s.vx * dt, -0.16, 0.16); s.z = clamp(s.z + s.vz * dt, -0.16, 0.16);
    if (this.stack.length) { const p = this.lap(new Vector3()), n = this.stack.length, j = Math.sin(this.t * 15) * 0.004 * clamp01(d.speed); this.stack.forEach((c, i) => { const u = Math.pow((i + 0.4) / 5, 1.5); c.pos.set(p.x + s.x * u * 1.5 + Math.sin(i * 2.4) * 0.012, p.y + i * 0.062 * c.s + j * i, p.z + s.z * u * 1.5 + Math.cos(i * 1.7) * 0.012); c.body.rotation.set(s.z * u * 1.2, 0, -s.x * u * 1.2); }); }
    let px = this.pos.x - Math.sin(d.yaw) * 0.12, pz = this.pos.z - Math.cos(d.yaw) * 0.12; this.train.forEach((c, i) => { if (c.busy) return; c.lift = Math.min(1, c.lift + dt * 0.9); const dx = px - c.pos.x, dz = pz - c.pos.z, l = Math.hypot(dx, dz) || 1e-3, L = i ? 0.68 : 0.72, k = l > L ? (1 - L / l) * (1 - Math.exp(-dt * 9)) : 0; c.pos.x += dx * k; c.pos.z += dz * k; const y = 0.86 + 0.07 * Math.sin(this.t * 2.1 - i * 0.9); c.pos.y += (y - c.pos.y) * (1 - Math.exp(-dt * (2.2 + c.lift * 3))); c.body.rotation.set(dz * k * 1.6, 0, -dx * k * 1.6); px = c.pos.x; pz = c.pos.z; });
  }
}
