// Magic cats — the spread of "The world of towers": towers come up out of a moonlit sea; a lantern goes down along one of them to see how deep
// it stands; the wind parts at its round wall; ropes fly across; the post rolls from the high hook to the low one; the girl lays
// her belt over the rope and is gone; and in the friend's garden the steam of the red teapot turns into Inese's fish.

import { Spread } from './spread.js';
import { Archipelago, Rider, Streaks, Stars, Lantern, Basket, chase, banking, windblown, steam, BED } from '../sets/sea.js';
import { Doll } from '../actors/doll.js';
import { Cat } from '../actors/cat.js';
import { Chalk } from '../world/fx.js';
import { taleById } from '../tales.js';
import { Vector3 } from '../engine/show.js';
import { lerp, clamp, clamp01, ease, smooth } from '../util.js';

const V = (x, y, z) => new Vector3(x, y, z), A = V(), B = V(), D = V(), DECK = 15.5, SUNK = 34;

export default class Towers extends Spread {
  async build() {
    this.sky.set('towers'); this.sky.shadowSize = 14; banking(this.cam); this.cam.farBlur = 0.024; this.cam.nearBlur = 0.25; this.wind = 0.4; const W = this.world = this.add(new Archipelago({ show: this, part: 'home' }));
    const g = this.girl = windblown(this.add(new Doll('rose'))), f = this.boy = this.add(new Doll('curly')); this.ra = this.add(new Rider(g, { ropes: W.ropes, slot: 0 })); this.ra.belt.visible = false; this.cat = this.add(new Cat('kitten', { build: { base: '#f3c22c', dark: '#d8921c', light: '#ffe9a0', size: 0.8 } })); this.cat.mode = 'curl'; this.cat.sleepy = 1; this.cat.place(-29.8, 8.24, -91.0, 0.5);
    this.gust = V(); this.air = V(); this.tickers((dt) => { const r = this.ra; A.copy(this.gust); if (r.rope) A.addScaledVector(r.f, -Math.min(1.1, r.v / 11)); A.x += 0.1 * Math.sin(this.t * 1.7); this.air.lerp(A, 1 - Math.exp(-dt * 5)); g.blow(this.air); });
    this.streaks = this.add(new Streaks(this.tier.name === 'high' ? 24 : 14)); this.stars = this.add(new Stars(24)); this.stars.rider = this.ra; this.stars.on = (q) => { this.fx.burst('stars', q.at, 0.4); this.ra.glad = 1; }; this.lantern = this.add(new Lantern(this.sky)); this.basket = this.add(new Basket()); this.basket.ropes = W.ropes;
    const near = this.near = this.sky.lamp({ power: 3.4, reach: 6.5, color: '#ffe2b4', want: 0 }); this.tickers(() => { if (!near.want) return; near.pos.copy(this.ra.rope ? this.ra.mid : A.copy(g.pos).setY(g.pos.y + 0.9)).lerp(this.cam.cam.position, 0.36); near.pos.y += 0.7; });
    const size = this.fishSize = 6.6; this.fish = this.add(new Chalk(taleById('fish').art, { size, width: 0.03, face: this.cam.cam, glow: 0.75, drift: 0.025 })); this.smoke = null; this.swim = 0; this.home = V();
    this.tickers((dt) => { this.swim += dt; const k = this.fish.k; if (k >= 1 && this.free) { const t = this.swim; this.fish.group.position.set(this.home.x + Math.sin(t * 0.3) * 1.6, this.home.y + Math.sin(t * 0.55) * 0.5, this.home.z); const e = this.fishNow || size; this.fish.group.scale.set(e * (1 + 0.03 * Math.sin(t * 4)), e * (1 - 0.025 * Math.sin(t * 4)), e); } });
    this.lampK = W.glows.k0.slice(); this.towers = Object.keys(W.towers).sort((a, b) => W.towers[a].z - W.towers[b].z).filter((id) => id !== 'home').concat('home');
  }
  shots() {
    const C = this.world.garden.at, up = this.cam.vh > this.cam.vw;
    return [{ at: [up ? 1.4 : 2.6, 12.8, -4], w: up ? 19 : 25, h: 27.5, pitch: 0.055, yaw: up ? -0.12 : 0.1, fov: 38, sec: 3 }, { at: [1.0, -13.4, 0], w: 17.5, h: up ? 17 : 20, pitch: 0.03, yaw: 0.1, fov: 36, sec: 3.4 }, { at: [up ? 0.9 : 1.2, 15.2, 0], w: up ? 12.5 : 16, h: 16, pitch: 0.03, yaw: up ? -0.1 : 0.1, fov: 36, sec: 3 }, { at: up ? [3, 12.5, -18] : [5, 11.5, -26], w: up ? 25 : 40, h: up ? 27 : 33, pitch: up ? 0.16 : 0.2, yaw: up ? -0.06 : 0.14, fov: 42, sec: 3 },
      { at: [14.8, 12.2, -4], w: up ? 26 : 31, h: 18, pitch: 0.08, yaw: -0.52, fov: 38, sec: 2.6 }, { at: [3.3, 16.62, -1.8], w: 4.0, h: 3.7, pitch: 0.05, yaw: 1.72, fov: 36, sec: 2.6 }, { at: [C.x - 0.6, C.y + 3.5, C.z - 1], w: 9.6, h: up ? 9.4 : 10.2, pitch: 0.06, yaw: 0.42, fov: 38, sec: 3 }];
  }
  // ── the state in which a beat begins ──
  _towers(k) { const W = this.world; for (const id in W.towers) W.rise(id, k); W.far.position.y = -42 * (1 - k); this._lamps(k); }
  _lamps(k) { const g = this.world.glows; for (let i = 0; i < this.lampK.length; i++) g.B.array[i * 4 + 3] = this.lampK[i] * smooth(clamp01(k * 2 - (i % 7) / 7)); g.B.needsUpdate = true; for (const l of this.sky.lamps) if (l !== this.near && l !== this.lantern.lamp && l !== this.world.swell) l.want = k; }
  _ropes(k) { const W = this.world, G = W.ropes.grow.value; for (const q of W.lines) G[q.id] = k ? 1.01 : 0; W.ropes.twang.value.fill(0); W.traffic.on = W.traffic.k = k; }
  settle(i) {
    const W = this.world, g = this.girl, f = this.boy, r = this.ra, C = W.garden.at, s = W.garden.seats, up = i > 0;
    // who reads on in the middle of the ride leaves a small stand-in on the rope, until the camera is gone
    W.double.wait = 1e9; if (r.rope) { if (i !== 5) { W.double.s = r.s; W.double.wait = 0; } r.leave(this.scene); } r.belt.visible = false; r.hold.scale.setScalar(1); this.cam.bank = 0; this.cam.focus = null; this.near.want = 0; this.gust.set(0, 0, 0); this.wind = 0.4; W.gust = 0; W.wisps.k.value = -1; W.wisps.mesh.visible = false; this.streaks.want = 0; W.ropes.hang(2, null); this.free = false;
    this._towers(up ? 1 : 0); this._ropes(i > 3 ? 1 : 0); for (const d of [g, f]) { d.pose = 'stand'; d.speed = 0; d.legs = null; d.look = null; d.tilt = 0; d.arms.L = d.arms.R = 'down'; d.mood = 'happy'; d.cheerT = d.waveT = 0; } this.cat.group.visible = i > 4; f.group.visible = i > 4;
    g.group.visible = true; if (i < 6) { const q = W.towers.home.spot(i > 3 ? 2.02 : 0.69, 3.6, DECK); g.place(q.x, i ? DECK : DECK - SUNK, q.z, i > 3 ? 1.45 : 0.45); } f.place(C.x + 1.0, 8.21, C.z + 1.6, 0.9);
    const L = this.lantern; L.group.visible = i === 1; L.top.set(2.02, 16.5, 3.18); L.y = i === 1 ? -1.5 : 15.8; L.lamp.want = 0; W.bottom.lure = i === 1 ? L.inner.position : null; const b = this.basket; b.group.visible = i === 4; b.rope = i === 4 ? W.line.post : null; b.s = 0.75; b.v = b.sw = b.swv = 0; b.go = false;
    this.stars.clear(); this.stars.home = null; if (i === 5) this.stars.hang(W.line.visit, [[13, 0.2], [18, 1.1], [23, 1.5], [28, 0.8], [33, -0.5], [38, -1.4], [43, -1.4], [48, -0.4], [54, 1.0], [59, 1.5], [64, 0.7], [70, -0.7], [76, -1.1]]);
    this.fish.set(0); if (this.smoke) { this.remove(this.smoke); this.smoke = null; } W.garden.boil = 0; if (i === 6) { for (const [d, q, y] of [[g, s[0], 1.35], [f, s[1], 0.5]]) { d.pose = 'sit'; d.place(C.x + q.x, C.y + 0.12, C.z + q.z, y); } g.arms.L = g.arms.R = f.arms.L = f.arms.R = 'cheek'; W.garden.boil = 0.4; }
  }

  async act(i, $) {
    const W = this.world, H = W.hook, g = this.girl, f = this.boy, r = this.ra;
    if (i === 0) { // only water; then the towers, one after the other, and she rides up on hers
      this._lamps(0); g.mood = 'wonder'; g.look = this.sky.orb.position; this.gust.set(0, -0.9, 0); $.tween(4.6, (k) => { W.far.position.y = -42 * (1 - k); }, ease.outCubic).catch(() => {}); const rise = (u) => 1 - Math.pow(1 - u, 3) * (1 - 0.9 * u) + 0.025 * Math.sin(u * 9) * (1 - u);
      this.towers.forEach((id, n) => { $.spawn(async () => { await $.wait(0.4 + n * 0.11); const t = W.towers[id]; if (t.z > -60) this.fx.emit({ n: 12, x: t.x, y: 0.6, z: t.z, jit: t.r * 2.4, kind: 'drop', color: ['#d8f4ff', '#ffffff'], glow: 0.3, size: 0.17, spread: 2.6, vy: 6.5, grav: -9, drag: 0.3, life: 1.5, spin: 0 }); await $.tween(2.0, (k) => { W.rise(id, k); if (id === 'home') g.pos.y = DECK - SUNK * (1 - k); }, rise); }); });
      await $.wait(3.5); this.gust.set(0, 0, 0); g.mood = 'happy'; g.look = null; g.wave(2.4); await $.tween(2.0, (k) => this._lamps(k));
    }
    if (i === 1) { // the lantern goes down to the bed of the sea; in the ground below, somebody lights a lamp too
      const L = this.lantern, t = W.towers.home; g.arms.R = L.top; t.light(12, 0); t.light(13, 0); let n = 0; await $.wait(1.1);
      await $.tween(4.6, (k) => { L.y = lerp(-1.5, BED + 1.25, k); if (k * 9 > n) { n++; this.fx.emit({ n: 4, at: L.inner.position, kind: 'ring', color: '#d8fff4', glow: 0.4, size: 0.1, vy: 1.3, spread: 0.4, life: 1.7, spin: 0 }); } }, ease.inOutSine);
      this.fx.emit({ n: 10, x: 2, y: BED + 0.5, z: 1.8, kind: 'puff', color: '#e8d8a0', size: 0.5, spread: 1.2, alpha: 0.4, grow: 1, life: 1.8 }); await $.wait(0.4); t.light(12, 1); await $.wait(0.7); t.light(13, 1);
    }
    if (i === 2) { // a gust from the left, and one from the right
      W.towers.home.light(12, 1); W.towers.home.light(13, 1); for (const d of [1, -1, 1]) { await $.wait(d > 0 ? 1.1 : 1.6); W.wisps.k.value = -1; W.wisps.blow(d); await $.wait(0.7); W.gust = 1; this.wind = 1.3; this.gust.set(d * 1.15, 0.1, 0); g.mood = 'wonder'; g.look = V(-d * 9, 17, 3); await $.wait(2.3); W.gust = 0; this.wind = 0.4; this.gust.set(0, 0, 0); g.mood = 'happy'; g.look = null; g.cheer(); }
    }
    if (i === 3) { // the ropes fly across, one after another, and people are on them at once
      const G = W.ropes.grow.value; await $.wait(1.4); g.cheer(); ['post', 'mh', 'hf', 'visit', 'fb', 'rf', 'pm', 'st', 'ms'].filter((k) => W.line[k]).forEach((k, n) => $.spawn(async () => { await $.wait(n * 0.26); const id = W.line[k].id; await $.tween(0.9, (u) => { G[id] = u; }, ease.outCubic); G[id] = 1.01; W.ropes.twang.value[id] = 0.9; })); await $.wait(1.9); W.traffic.on = 1; g.speed = 1.6; await $.tween(2.9, (k) => { const e = lerp(0.69, 2.02, k); W.towers.home.spot(e, 3.6, DECK, g.pos); g.yaw = e + 1.35; }, ease.linear); g.speed = 0; await $.tween(0.3, (k) => { g.yaw = lerp(3.37, 1.45, k); });
    }
    if (i === 4) { // from the high hook to the low one, faster and faster
      const b = this.basket; g.look = b.at; for (;;) { await $.wait(1.9); g.wave(1.6); b.go = true; await $.until(() => { this.streaks.ride(b.at, b.d, D.set(0, 0, 1), b.v); return b.s > b.rope.L - 0.75; }, 9); this.streaks.want = 0; this.fx.burst('hearts', b.at, 1.4); await $.wait(3.4); await $.tween(0.4, (k) => b.group.scale.setScalar(Math.max(0.01, 1 - k))); b.go = false; b.v = 0; b.s = 0.75; await $.tween(0.5, (k) => b.group.scale.setScalar(Math.max(0.01, k)), ease.outBack); }
    }
    if (i === 5) await this.away($);
    if (i === 6) { // tea; the steam draws, the fish wakes up and swims
      const Gd = W.garden, up = this.cam.vh > this.cam.vw, S = this.cam.safe, size = up ? 3.9 : this.fishSize; g.mood = f.mood = 'happy'; await $.wait(1.3); W.double.wait = 1e9; await $.wait(1.5);
      const cx = S.l + (1 - S.l - S.r) * (up ? 0.37 : 0.34), cy = S.t + (1 - S.t - S.b) * (up ? 0.21 : 0.23), c = this.cam.cam, at = V(cx * 2 - 1, 1 - cy * 2, 0.5).unproject(c).sub(c.position).normalize().multiplyScalar(34).add(c.position), F = this.fish; this.home.copy(at); this.fishNow = size; F.group.position.copy(at);
      F.group.scale.setScalar(size); F.group.quaternion.copy(c.quaternion); F.group.updateMatrixWorld(); F.u.uA.value = 1;
      const n = c.getWorldDirection(V()), dir = Gd.spout(V()).sub(c.position), q = F.group.worldToLocal(c.position.clone().addScaledVector(dir, at.clone().sub(c.position).dot(n) / dir.dot(n))); const st = this.smoke = this.add(new Chalk(steam([q.x, q.y]), { size, width: 0.024, at, face: c, glow: 0.6, drift: 0.02 })); Gd.boil = 1;
      g.look = f.look = at; st.draw(1.9); await $.wait(1.8); g.mood = f.mood = 'wonder'; F.draw(2.8); await $.wait(2.9); g.cheer(); f.cheer(); this.swim = 0; this.free = true; g.mood = f.mood = 'happy'; await $.wait(2.4); await $.tween(1.6, (k) => { st.u.uA.value = 1 - k; Gd.boil = 1 - 0.7 * k; });
    }
  }
  // the belt over the rope, her feet off the planks, and the camera flies after her across to the friend's garden
  async away($) {
    const W = this.world, H = W.hook, g = this.girl, f = this.boy, r = this.ra, hold = r.hold, L = W.line.visit, p = V(); this.near.want = 2.1; r.belt.visible = true; r.group.position.set(0, 0, 0); r.group.quaternion.identity(); r.tilt.quaternion.identity(); hold.rotation.set(0, 1.45, 0);
    const rest = V(g.pos.x + 0.34, g.pos.y + 0.84, g.pos.z + 0.02), top = V(H.visit.x, H.visit.y, H.visit.z); hold.position.copy(rest); hold.scale.setScalar(0.05); let u = 0;
    const off = $.ticker(() => { hold.position.lerpVectors(rest, top, u); hold.position.y += Math.sin(Math.PI * u) * 0.2; r.carry(); g.look = u > 0 ? p.copy(hold.position) : this.cam.cam.position; });
    await $.tween(0.45, (k) => { hold.scale.setScalar(lerp(0.05, 1, k)); }, ease.outBack); await $.wait(2.1); await $.tween(1.0, (k) => { u = k; }, ease.inOutSine); this.fx.burst('stars', H.visit, 0.6); await $.wait(0.7); off(); hold.position.set(0, 0, 0); hold.rotation.set(0, 0, 0); r.turned = 0; r.mount(L, 0.3, 0.6); r.tw = -r.twist; r.kick = 1; this.near.want = 1; const up = this.cam.vh > this.cam.vw, c = chase(this, r, { start: [0.24, 8], w: up ? 5.4 : 5.0, h: 3.9 }); this.cam.focus = () => r.mid; this.cam.move(c.shot, 1.9); f.look = r.mid; f.waveT = 14;
    const stop = $.ticker((dt) => { c.step(dt); this.streaks.ride(r.mid, r.f, r.side, r.v); const n = this.stars.next(L, r.s); r.lean = n && n.s - r.s < 9 ? clamp((clamp(n.x, -1.4, 1.4) * 0.75 - r.sw) * 2.2, -1, 1) : 0; });
    await $.until(() => r.done, 30); stop(); c.stop(); this.cam.focus = null; this.streaks.want = 0; r.leave(this.scene); r.belt.visible = false; g.look = null; const yaw = Math.atan2(r.f.x, r.f.z), y0 = g.pos.y, x0 = g.pos.x, z0 = g.pos.z; this.cam.move(this.shots()[6], 3);
    await $.tween(0.34, (k, q) => { g.pos.set(x0 + r.f.x * 0.55 * q, lerp(y0, 8.17, q * q), z0 + r.f.z * 0.55 * q); g.yaw = yaw; }, ease.linear); g.cheer(); f.cheer();
    this.stars.home = (q, n, out) => out.set(W.garden.at.x + Math.sin(this.t * 0.5 + n * 0.45) * 3.4, 11.6 + 0.5 * Math.sin(this.t + n), W.garden.at.z + Math.cos(this.t * 0.5 + n * 0.45) * 2.6);
  }
}
