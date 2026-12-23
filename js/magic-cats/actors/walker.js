// Magic cats — running and leaping. A `Perch` is anything a cat can stand on (a crown, a roof, a sill, a branch, the
// ground); a `Road` is a set of perches and the leaps between them; a `Walker` drives one cat over the road:
//   walker.drive(x, z)      a direction (−1 … 1) held by the player: the cat runs there and leaps by itself at the edge
//   walker.go(perch, spot)  goes there by the shortest way; `done` is called on arrival
//   walker.tail(leader)     a kitten: follows the way the leader went, a little later, with its own small leaps

import { Vector3 } from '../../vendor/three.min.js';
import { clamp, clamp01, lerp, TAU } from '../util.js';

const V = new Vector3(), W = new Vector3();
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

export class Perch {
  // tree: a Tree · or flat: {x, y, z, r, rz, rot} · or box: {x0, x1, z0, z1, y | y(x, z)}
  constructor(id, o) {
    Object.assign(this, o); this.id = id; this.links = [];
    if (o.tree) { const t = o.tree, p = t.perch; this.r = p.r; this.rz = p.rz; }
    else if (o.box) { const b = o.box; this.x = (b.x0 + b.x1) / 2; this.z = (b.z0 + b.z1) / 2; this.r = (b.x1 - b.x0) / 2; this.rz = (b.z1 - b.z0) / 2; this.yf = typeof b.y === 'function' ? b.y : null; this.y = this.yf ? this.yf(this.x, this.z) : b.y; this.square = true; }
    else { this.r = o.r || 0.6; this.rz = o.rz || this.r; }
  }
  // local (from the middle) → world
  world(lx, lz, out) {
    if (this.tree) { const t = this.tree, y = t.top(lx, lz), s = t.crown.scale.y; out.set(lx * s, Math.max(0.03, (y === null ? t.perch.y - 0.4 : y) * s + t.crown.position.y), lz * s); return t.group.localToWorld(out); }
    if (this.frame) { out.set(lx + (this.lx || 0), this.ly || 0, lz + (this.lz || 0)); return this.frame.localToWorld(out); }
    const x = this.x + lx, z = this.z + lz; return out.set(x, this.yf ? this.yf(x, z) : this.y, z);
  }
  mid(out) { return this.world(0, 0, out || new Vector3()); }
  // how far out (1 = the edge)
  out(lx, lz) { return this.square ? Math.max(Math.abs(lx) / this.r, Math.abs(lz) / this.rz) : Math.hypot(lx / this.r, lz / this.rz); }
  clampIn(p, k) { const e = this.out(p.x, p.z), m = k || 1; if (e > m) { if (this.square) { p.x = clamp(p.x, -this.r * m, this.r * m); p.z = clamp(p.z, -this.rz * m, this.rz * m); } else { p.x *= m / e; p.z *= m / e; } } return p; }
  local(w, out) { if (this.tree) { out.copy(w); this.tree.group.worldToLocal(out); return out; } if (this.frame) { out.copy(w); this.frame.worldToLocal(out); out.x -= this.lx || 0; out.z -= this.lz || 0; return out; } return out.set(w.x - this.x, 0, w.z - this.z); }
  hit(p, power) { if (this.tree) this.tree.hit(p, power); }
}

export class Road {
  constructor() { this.perches = []; }
  add(id, o) { const p = new Perch(id, o); this.perches.push(p); return p; }
  get(id) { return this.perches.find((p) => p.id === id); }
  link(a, b, o) { const A = typeof a === 'string' ? this.get(a) : a, B = typeof b === 'string' ? this.get(b) : b; if (!A.links.some((l) => l.to === B)) A.links.push(Object.assign({ to: B }, o || {})); if (!(o && o.oneWay) && !B.links.some((l) => l.to === A)) B.links.push(Object.assign({ to: A }, o || {})); return this; }
  unlink(a, b) { a.links = a.links.filter((l) => l.to !== b); b.links = b.links.filter((l) => l.to !== a); }
  chain(...ids) { for (let i = 0; i + 1 < ids.length; i++) this.link(ids[i], ids[i + 1]); return this; }
  // the way from a to b as a list of perches (a excluded)
  way(a, b) { if (a === b) return []; const D = new Map([[a, 0]]), from = new Map(), Q = [a]; while (Q.length) { Q.sort((p, q) => D.get(p) - D.get(q)); const p = Q.shift(); if (p === b) break; for (const l of p.links) { if (l.shut) continue; const d = D.get(p) + p.mid(V).distanceTo(l.to.mid(W)); if (!D.has(l.to) || d < D.get(l.to)) { D.set(l.to, d); from.set(l.to, p); if (Q.indexOf(l.to) < 0) Q.push(l.to); } } } if (!from.has(b)) return null; const o = []; for (let p = b; p !== a; p = from.get(p)) o.unshift(p); return o; }
}

export class Walker {
  // o: {speed, on(kind, data): 'step' | 'leap' | 'land' | 'arrive' | 'edge', size}
  constructor(cat, road, perch, o) {
    this.cat = cat; this.road = road; this.o = Object.assign({ speed: 3.4, accel: 11, hop: 1 }, o || {}); this.on = this.o.on || (() => {});
    this.v = new Vector3(); this.dir = { x: 0, z: 0 }; this.path = null; this.spot = null; this.air = null; this.gather = 0; this.idle = 0; this.sit = true; this.frozen = false; this.trail = []; this.lead = null; this.stepT = 0; this.sk = 1;
    this.l = new Vector3(); this.at = null; this.set(perch, 0, 0);
    cat.floor = (x, z) => { const p = this.perch; if (!p) return null; V.set(x, this.cat.pos.y, z); p.local(V, V); if (p.out(V.x, V.z) > 1.25) return null; return p.world(V.x, V.z, W).y; };
  }
  set(perch, lx, lz, yaw) { this.perch = perch; this.l.set(lx || 0, 0, lz || 0); this.air = null; this.gather = 0; this.path = null; this.v.set(0, 0, 0); perch.world(this.l.x, this.l.z, this.cat.pos); if (yaw !== undefined) this.cat.yaw = yaw; this.cat.air = null; this.cat.speed = 0; this.trail.length = 0; return this; }
  // (on an errand for the script, `arrive`, the cat does not listen: otherwise the script would wait for ever)
  drive(x, z) { if (this.done) return; this.dir.x = x; this.dir.z = z; if (Math.hypot(x, z) > 0.15) { this.path = null; this.spot = null; } }
  // o: {at: {x, z} local spot on the last perch, face: yaw on arrival, run}
  go(perch, o, done) { o = o || {}; const w = this.air ? this.road.way(this.air.to, perch) : this.road.way(this.perch, perch); if (!w) return false; this.dir.x = this.dir.z = 0; this.path = this.air ? w : w; this.spot = o.at || null; this.face = o.face; const was = this.done; this.done = done || null; this.run = o.run; if (was) was(false); return true; }
  arrive(perch, o) { return new Promise((r) => { if (!this.go(perch, o, r)) r(false); }); }
  stop() { if (this.gather) { this.gather = 0; this.pend = null; this.cat.mode = 'stand'; }      // (or it would still leap, whenever it is let go again)
    this.path = null; this.spot = null; this.dir.x = this.dir.z = 0; const was = this.done; this.done = null; if (was) was(false); }
  tail(leader, gap) { this.lead = leader; this.gap = gap || 0.85; }
  get busy() { return !!(this.air || this.gather || (this.path && this.path.length) || this.spot || this.done); }
  get still() { return !this.air && !this.gather && this.v.lengthSq() < 0.01; }

  leap(to, spot, o) {
    o = o || {}; const from = this.cat.pos.clone(), l = new Vector3(spot ? spot.x : 0, 0, spot ? spot.z : 0); to.clampIn(l, 0.88); const goal = to.world(l.x, l.z, new Vector3()), d = Math.hypot(goal.x - from.x, goal.z - from.z), up = goal.y - from.y;
    this.pend = { to, l, d, up, h: (o.h || 0.34 + 0.13 * d + Math.max(0, up) * 0.12) * this.o.hop, dur: (o.dur || 0.34 + 0.085 * d + Math.abs(up) * 0.05) / Math.max(0.8, this.o.quick || 1), from: this.perch };
    this.gather = Math.hypot(this.v.x, this.v.z) > 1.6 ? 0.06 : 0.17; this.wantYaw = Math.atan2(-(goal.z - from.z), goal.x - from.x); return this;
  }
  _launch() { const p = this.pend; this.pend = null; this.gather = 0; this.air = { t: 0, dur: p.dur, from: this.cat.pos.clone(), to: p.to, l: p.l, h: p.h, up: p.up }; this.perch.hit(this.cat.pos, 1.1 * this.cat.size); this.cat.act_ = null; this.on('leap', { d: p.d, up: p.up, from: this.perch, to: p.to }); }
  // the best neighbour to leap to in a direction
  pick(dx, dz) { let best = null, bs = 0.28; for (const l of this.perch.links) { if (l.shut) continue; l.to.mid(W); const ex = W.x - this.cat.pos.x, ez = W.z - this.cat.pos.z, d = Math.hypot(ex, ez) || 1, c = (ex * dx + ez * dz) / d - (l.cost || 0); if (c > bs) { bs = c; best = l.to; } } return best; }

  update(dt) {
    const c = this.cat, P = c.pos; if (this.frozen) { c.speed = 0; return; }
    if (this.lead) this._follow(dt);
    if (this.air) {
      const a = this.air; a.t += dt; const u = clamp01(a.t / a.dur), g = a.to.world(a.l.x, a.l.z, W); P.x = lerp(a.from.x, g.x, u); P.z = lerp(a.from.z, g.z, u);
      const top = Math.max(a.from.y, g.y) + a.h, A = top - a.from.y, B = top - g.y, k = Math.sqrt(A) / (Math.sqrt(A) + Math.sqrt(B)); P.y = u < k ? a.from.y + A * (1 - Math.pow(1 - u / k, 2)) : top - B * Math.pow((u - k) / (1 - k), 2);      // rises to the top of the arc and falls from it, as thrown things do
      c.air = u; c.speed = 0; this._turn(this.wantYaw, dt, 14); const sl = 0.0; c.pitchG += (sl - c.pitchG) * Math.min(1, dt * 10);
      if (u >= 1) { this.perch = a.to; this.l.copy(a.l); const vx = (g.x - a.from.x) / a.dur, vz = (g.z - a.from.z) / a.dur; this.v.set(vx * 0.55, 0, vz * 0.55); this.air = null; c.air = null; c.squash(2.6); a.to.hit(P, 1.7 * c.size); this.on('land', { on: a.to }); }
      return;
    }
    if (this.gather) { this.gather -= dt; c.speed *= 0.8; this._turn(this.wantYaw, dt, 16); if (c.mode !== 'crouch') { this._m = c.mode; c.mode = 'crouch'; } this.perch.world(this.l.x, this.l.z, P); if (this.gather <= 0) { c.mode = 'stand'; this._launch(); } return; }
    // where to?
    let gx = 0, gz = 0, max = this.o.speed; const mag = Math.hypot(this.dir.x, this.dir.z);
    if (mag > 0.15) { gx = this.dir.x / mag; gz = this.dir.z / mag; max *= clamp(mag, 0.35, 1); }
    else if (this.path && this.path.length) { const n = this.path[0]; n.mid(W); const ex = W.x - P.x, ez = W.z - P.z, d = Math.hypot(ex, ez) || 1; gx = ex / d; gz = ez / d; V.set(this.l.x + gx * 0.5, 0, this.l.z + gz * 0.5); if (this.perch.out(V.x, V.z) > 0.92 || d < this.perch.r * 0.6 + 0.7) { const last = this.path.length === 1; this.path.shift(); const sp = last && this.spot ? this.spot : { x: clamp(-gx * n.r * 0.55, -n.r, n.r), z: clamp(-gz * n.rz * 0.4, -n.rz, n.rz) }; this.leap(n, sp); return; } }
    else if (this.spot || this.done) { const s = this.spot || { x: this.l.x, z: this.l.z }, ex = s.x - this.l.x, ez = s.z - this.l.z, d = Math.hypot(ex, ez); if (d > 0.07) { gx = ex / d; gz = ez / d; max = Math.min(max, 0.5 + d * 3.2); } else { this.spot = null; this.path = null; if (this.face !== undefined) this.wantFace = this.face; this.face = undefined; const f = this.done; this.done = null; this.on('arrive', { on: this.perch }); if (f) f(true); } }
    const tx = gx * max, tz = gz * max, acc = 1 - Math.exp(-dt * (gx || gz ? this.o.accel : 9)); this.v.x += (tx - this.v.x) * acc; this.v.z += (tz - this.v.z) * acc; let sp = Math.hypot(this.v.x, this.v.z); if (sp < 0.03 && !gx && !gz) { this.v.set(0, 0, 0); sp = 0; }
    // over the edge?
    const nx = this.l.x + this.v.x * dt, nz = this.l.z + this.v.z * dt; V.set(nx, 0, nz);
    if (this.perch.out(nx, nz) > 1) {
      if (mag > 0.15 && this.perch.out(nx, nz) > this.perch.out(this.l.x, this.l.z)) { const to = this.pick(gx, gz); if (to) { to.mid(W); const ex = W.x - P.x, ez = W.z - P.z, d = Math.hypot(ex, ez) || 1; this.leap(to, { x: -ex / d * to.r * 0.62, z: clamp(this.l.z * 0.6, -to.rz * 0.6, to.rz * 0.6) }); return; } if (!this._edge) { this._edge = true; this.on('edge', { on: this.perch }); } }
      this.perch.clampIn(V, 1); const dx = V.x - this.l.x, dz = V.z - this.l.z; this.v.x = dx / Math.max(dt, 1e-3) * 0.8; this.v.z = dz / Math.max(dt, 1e-3) * 0.8; sp = Math.min(sp, Math.hypot(dx, dz) / Math.max(dt, 1e-3));
    } else this._edge = false;
    this.l.x = V.x; this.l.z = V.z; const y0 = P.y; this.perch.world(this.l.x, this.l.z, W); P.x = W.x; P.z = W.z; P.y = lerp(y0, W.y, 1 - Math.exp(-dt * 26));
    c.speed += (sp - c.speed) * (1 - Math.exp(-dt * 16)); if (sp < 0.02) c.speed = sp;
    if (sp > 0.12) { this._turn(Math.atan2(-this.v.z, this.v.x), dt, 9); this.idle = 0; this.wantFace = undefined; if (c.mode !== 'stand' && c.mode !== 'upright') c.mode = 'stand'; this.stepT -= dt * sp; if (this.stepT < 0) { this.stepT = 0.62; this.perch.hit(P, 0.13 * c.size); this.on('step', {}); } }
    else { this.idle += dt; if (this.wantFace !== undefined) this._turn(this.wantFace, dt, 7); else c.turnRate *= 0.9; if (this.idle > (this.o.sitAfter || 1.1) && this.sit && c.mode === 'stand' && !c.acting) c.mode = 'sit'; }
    // the slope under the paws
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), e = 0.24; const h = (dx, dz) => { V.set(this.l.x + dx, 0, this.l.z + dz); if (this.perch.out(V.x, V.z) > 1.3) return null; return this.perch.world(V.x, V.z, W).y; }; const a = h(cy * e, -sy * e), b = h(-cy * e, sy * e); const pg = a !== null && b !== null ? clamp(Math.atan2(a - b, 2 * e), -0.45, 0.45) * 0.7 : 0; c.pitchG += (pg - c.pitchG) * (1 - Math.exp(-dt * 9));
  }
  _turn(y, dt, k) { const c = this.cat, d = wrap(y - c.yaw), s = clamp(d * (1 - Math.exp(-dt * k)), -dt * 12, dt * 12); c.yaw += s; const r = s / Math.max(dt, 1e-3); c.turnRate = lerp(c.turnRate || 0, r, 1 - Math.exp(-dt * 10)); }

  // ── a kitten behind its papa ── it goes where he went: same perches, own feet
  _follow(dt) {
    const L = this.lead, T = this.trail, last = T[T.length - 1], p = L.air ? L.air.to : L.perch; if (!last || last !== p) { T.push(p); if (T.length > 12) T.shift(); }
    if (this.air || this.gather) return; const i = T.lastIndexOf(this.perch); let next = null; if (i >= 0 && i < T.length - 1) next = T[i + 1]; else if (i < 0) { const w = this.road.way(this.perch, p); next = w && w[0]; }
    if (next) { if (!L.air || L.air.to !== next || L.air.t > L.air.dur * 0.72) { if (!this.path) { next.mid(W); const back = L.perch === next ? this._behind(next) : null; this.path = [next]; this.spot = back; } } }
    else if (p === this.perch && !L.air) { const s = this._behind(p), d = Math.hypot(s.x - this.l.x, s.z - this.l.z); if (d > 0.3 && (L.cat.speed > 0.2 || d > 0.75)) { this.path = null; this.spot = s; } }
  }
  _behind(p) { const c = this.lead.cat, l = this.lead.l, g = this.gap; const o = new Vector3(l.x - Math.cos(c.yaw) * g, 0, l.z + Math.sin(c.yaw) * g + 0.12); p.clampIn(o, 0.9); if (Math.hypot(o.x - l.x, o.z - l.z) < g * 0.7) { const s = l.z > 0 ? -1 : 1; o.set(l.x - Math.cos(c.yaw) * g * 0.4, 0, l.z + s * g * 0.8); p.clampIn(o, 0.95); } return o; }
}
