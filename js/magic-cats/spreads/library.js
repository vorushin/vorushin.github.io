// Magic cats — the spread of "In that town, people love trees very much": the children's scarf goes round the old tree, the tree goes on and on,
// a hammock rocks somebody to sleep, books fly out of their bags, birds sit in a row on a sleeping cat, and there is biscuit for everybody.

import { Group, BoxGeometry, CylinderGeometry, IcosahedronGeometry } from '../../vendor/three.min.js';
import { Spread } from './spread.js';
import { Grove } from '../sets/grove.js';
import { NightPage, solid } from '../sets/grove-things.js';
import { Bird } from '../actors/bird.js';
import { Cat } from '../actors/cat.js';
import { at } from '../world/kit.js';
import { taleById } from '../tales.js';
import { Vector3 } from '../engine/show.js';
import { TAU, lerp, clamp01, ease, smooth } from '../util.js';

const V = (x, y, z) => new Vector3(x, y, z), A0 = 0.42;

export default class Library extends Spread {
  async build() {
    this.sky.set('green'); this.sky.shadowSize = 15; Bird.quality(this.tier); const g = this.grove = this.add(new Grove({ show: this, lang: this.lang || document.documentElement.getAttribute('data-lang') || 'en' }));
    for (const q of g.beams.slice(3)) q.group.visible = false;                                         // (the light in the tree street belongs to the ride in the game)
    this.b = this.add(new Bird('blue', { size: 0.8, seed: 3 })); this.homes = [[g.spot('red').at, -2.6], [g.nests[0].at, -0.6], [g.nests[1].at, -2.4], [g.nests[2].at, -0.4]]; this.mates = ['red', 'sun', 'rose', 'tit'].map((k, i) => this.add(new Bird(k, { size: [0.7, 0.52, 0.55, 0.54][i], seed: i + 5, shadow: false })));
    const bed = this.bed = new Group(); bed.scale.setScalar(1.24); g.arm.cat.sit(-3.55, bed.position).y -= 0.03; this.scene.add(bed); const c = this.cat = new Cat('papa', { mode: 'loaf', seed: 7, shells: Math.max(5, Math.round(this.tier.shells * 0.7)) }); c.yaw = Math.PI + 0.16; c.sleepy = 1; c.lids = 0.02; c.idle = false; c.lookK = 0; c.wag = 0.08; bed.add(c.group); this.tickers((dt) => { if (bed.visible) c.update(dt); });
    const q = g.arm.cat.sit(-5.1); this.scene.add(solid([[new BoxGeometry(0.34, 0.07, 0.3), '#fffaf0', at(q.x, q.y + 0.03, q.z, 0, 0.3, 0.05)], [new BoxGeometry(0.3, 0.06, 0.26), '#f4eddd', at(q.x, q.y + 0.09, q.z, 0, 0.1, 0.03)]]));                      // (his white sheet, folded)
    const n = this.night = this.add(new NightPage(taleById('elephant'), { size: 0.4 })); this.thread = solid([[new CylinderGeometry(0.018, 0.018, 1.2, 4), '#fff3dc', at(0, 2.7, 0.02)]]); n.fold.add(this.thread); this.cake = solid([[new CylinderGeometry(0.115, 0.12, 0.04, 14), '#d99a4e', null], ...[[0.04, 0.03], [-0.05, 0.02], [0, -0.055]].map((q) => [new IcosahedronGeometry(0.017, 0), '#5b3320', at(q[0], 0.024, q[1])])]); this.scene.add(this.cake);
    this.sa = A0; this.winding = false; this.q = V(0, 0, 0); this.h1 = V(0, 0, 0); this.tickers((dt) => this.follow(dt));
  }
  onLang(l) { this.lang = l; if (this.grove) this.grove.say(l); }
  shots() {
    const u = this.cam.vh > this.cam.vw; return [
      u ? { at: [1.4, 3.6, 2], w: 8.2, h: 7.6, pitch: 0.08, yaw: 0.05, fov: 40 } : { at: [1.9, 3.7, 1.6], w: 11.4, h: 7.8, pitch: 0.07, yaw: 0.05, fov: 32 },
      u ? { at: [0.6, 28.4, 0], w: 28, h: 60, pitch: 0.06, yaw: 0.06, fov: 50, sec: 5 } : { at: [2, 28.4, 0], w: 36, h: 60, pitch: 0.06, yaw: 0.06, fov: 46, sec: 5 },
      u ? { at: [5.9, 5.6, 0.9], w: 4.9, h: 4, pitch: 0.22, yaw: 0.05, fov: 40, sec: 4.5 } : { at: [6.0, 5.4, 0.9], w: 7.4, h: 4.6, pitch: 0.21, yaw: 0.05, fov: 32, sec: 4.5 },
      u ? { at: [6.6, 10.0, 3], w: 4.8, h: 5.2, pitch: 0.04, yaw: -0.05, fov: 40 } : { at: [6.3, 9.9, 2.6], w: 8.0, h: 6.2, pitch: 0.04, yaw: -0.05, fov: 32 },
      u ? { at: [-3.7, 13.3, 2.9], w: 4.0, h: 3.2, pitch: 0.06, yaw: -0.08, fov: 40 } : { at: [-3.7, 13.2, 2.9], w: 5.6, h: 3.4, pitch: 0.06, yaw: -0.08, fov: 32 },
      u ? { at: [-4.1, 9.5, 2.2], w: 4.4, h: 3.6, pitch: 0.05, yaw: 0.04, fov: 40 } : { at: [-4.1, 9.4, 2.2], w: 6.2, h: 4.0, pitch: 0.05, yaw: 0.04, fov: 32 }];
  }
  // where the bird is on its way round the tree: k 0 … 1 the first round, 1 … 2 the rest of the way to the top
  way(k, out) { const u = clamp01(k), v = clamp01(k - 1), a = A0 - TAU * u - (v > 0 ? 1.1 * clamp01(v / 0.28) + TAU * 2.4 * clamp01((v - 0.28) / 0.72) : 0), y = lerp(2.3, 4.0, smooth(u)) + (v > 0 ? 14.5 * clamp01(v / 0.28) + 36.4 * Math.pow(clamp01((v - 0.28) / 0.72), 1.05) : 0), r = y > 20 ? this.grove._rho(a, y) : 5.7; out.set(Math.sin(a) * r, y, Math.cos(a) * r); return a; }
  follow() { const g = this.grove, b = this.b, S = g.scarf; g.near(b.pos, b.vel, this.cam.cam, false); g.above(this.cam); if (this.winding) { const A = g.A, y = Math.min(b.pos.y, 43), a = Math.atan2(b.pos.x - A.x(y), b.pos.z - A.z(y)); this.sa += Math.atan2(Math.sin(a - this.sa), Math.cos(a - this.sa)); S.wind(this.sa, y); } if (this.cake.visible) { g.flame.hand('L', this.q); this.cake.position.set(this.q.x + 0.06, this.q.y + 0.09, this.q.z + 0.07); } }
  held(o) { const R = this.grove.rose; R.hand('L', this.h1); R.hand('R', o); return o.add(this.h1).multiplyScalar(0.5); }
  seat(u) { const p = this.grove.hammock.on(u, 0.92, V(0, 0, 0)); p.y += 0.02; return p; }
  catSpots() { const c = this.cat, L = (x, y, z) => c.toWorld(V(x, y, z || 0)); return [L(-0.02, 0.305), L(-0.26, 0.31), L(-0.45, 0.24, 0.04), this.grove.arm.cat.sit(-1.85)]; }
  nap(k) { const S = this.grove.sailor; S.book.lower = k; S.mood = k > 0.85 ? 'sleep' : k > 0.6 ? 'yawn' : k > 0.35 ? 'wistful' : 'open'; }

  settle(i) {
    const g = this.grove, b = this.b, S = g.scarf, R = g.rose, F = g.flame; this.winding = false; b.path = null; b.look = null; b.act_ = null; b.heading = null; b.brake = 0; b.happy = 0; this.mates.forEach((m) => { m.path = null; m.look = null; m.act_ = null; }); g.books.hide(); this.cam.farBlur = i === 1 ? 0.5 : 0.8;
    // the scarf: one turn, then two, then all the way up
    if (i === 0) { S.lay(A0 - TAU, 0.95, 1.75, 1); S.end = (o) => this.held(o); this.sa = A0; } else if (i === 1) { S.lay(A0 - TAU, 0.95, 1.75, 1); const p = V(0, 0, 0); for (let k = 0; k <= 60; k++) { const a = this.way(k / 60, p); S.wind(a, p.y); this.sa = a; } S.end = (o) => b.beak(o); } else { if (S.pts.length < 200) S.lay(A0 - TAU, 0.95, 43, -3.6); S.end = null; } S.done = 0;
    R.arms.L = R.arms.R = i ? 'down' : 'up'; for (const d of [R, g.curly, g.nan]) d.look = i < 2 ? b.pos : null; g.nan.arms.L = g.nan.arms.R = 'clap'; g.foot.visible = i < 2; if (i !== 2) g.small(true); g.bloom = i > 1 ? 1 : 0; this.nap(i === 3 ? 1 : 0);
    // the birds
    const sit = (q, p, yaw) => q.perch(p, yaw), home = (k) => sit(this.mates[k], this.homes[k][0], this.homes[k][1]); if (i === 0) sit(b, () => { const p = g.sailor.headAt(this.q); p.y += 0.4; return p; }, -0.5); else if (i === 1) { this.way(1, b.pos); b.place(b.pos.x, b.pos.y, b.pos.z, Math.PI); b.at = null; b.air = true; this.winding = true; } else if (i === 2) { b.place(12.5, 9.5, 7, Math.PI); b.at = null; b.air = true; b.vel.set(-4, -2, -2); } else if (i === 3) sit(b, this.seat(0.7), Math.PI + 0.5); else if (i === 4) sit(b, () => { this.cat.toWorld(this.cat.anchor('headTop', this.q)); this.q.y -= 0.03; return this.q; }, -1.9); else { b.place(0.5, 11.5, 5, Math.PI); b.at = null; b.air = true; b.vel.set(-4, 0, 0); }
    if (i === 5) { const s = this.catSpots(); [0, 1, 2, 3].forEach((k) => sit(this.mates[k], s[k], -0.9 - (k % 2) * 1.1)); } else [0, 1, 2, 3].forEach(home); this.bed.visible = i !== 1 && i !== 2;
    // page of night, biscuit, the boy's hand
    const n = this.night; n.up = i > 3 ? 1 : 0; n.k = n.up; n.group.position.set(8.25, 9.98, 3.2); n.group.scale.setScalar(0.4); n.group.rotation.set(0, 0, 0); n.chalk.set(i > 3 ? 1 : 0); this.thread.visible = i > 3; g.girl.look = g.girl.down; g.girl.mood = 'open';
    this.cake.visible = i === 5; F.book.hold(i !== 5); F.mood = i === 5 ? 'happy' : 'open'; F.look = i === 5 ? b.pos : F.down; if (i === 5) { F.arms.R = 'rest'; F.arms.L = F.group.localToWorld(V(0.44, 0.62, 0.26)); }
  }
  async act(i, $) {
    const g = this.grove, b = this.b, S = g.scarf, P = V(0, 0, 0);
    if (i === 0) { // down to the girl, the end of the scarf, and once round the tree with it
      await $.wait(1.0); b.act('sing', { dur: 0.7 }); await $.wait(0.8); let there = false; b.flyTo(() => { this.held(this.q); this.q.y += 0.1; return this.q; }, { yaw: 2.4, speed: 6, done: () => { there = true; } }); await $.until(() => there, 4); g.rose.mood = 'happy'; b.act('peck', { n: 1, dur: 0.6 }); await $.wait(0.4); S.end = (o) => b.beak(o); g.rose.arms.L = g.rose.arms.R = 'down'; g.rose.cheer(); b.at = null; b.air = true; b.flap = true; b.phase = 0.6; const p0 = b.pos.clone(); this.sa = A0; this.winding = true;
      await $.tween(5.2, (k) => { this.way(k, P); b.pos.lerpVectors(p0, P, smooth(clamp01(k * 7))); }, ease.inOutSine); for (const d of [g.rose, g.curly]) d.cheer();
      await $.tween(60, (k) => { b.pos.y = 4.0 + 0.25 * Math.sin(k * 60 * 1.6); b.pos.x = P.x + 0.5 * Math.sin(k * 60 * 0.9); }, ease.linear);                      // (it waits in the air for the reader)
    }
    if (i === 1) { $.wait(1.3).then(() => { g.small(false); }).catch(() => {}); await $.tween(7.2, (k) => { this.way(1 + k, b.pos); }, ease.inOutSine); this.winding = false; S.end = null; let ok = false; b.flyTo(g.spot('top').at, { yaw: -0.4, done: () => { ok = true; } }); this.fx.burst('petals', b.pos, 2); await $.tween(2.6, (k) => { g.bloom = k; }, ease.outCubic); await $.until(() => ok, 2); b.act('sing', { dur: 1.6 }); }
    if (i === 2) { $.wait(1.2).then(() => { g.small(true); }).catch(() => {}); let ok = false; b.flyTo(() => this.seat(0.7), { yaw: Math.PI + 0.5, speed: 5.5, done: () => { ok = true; } }); await $.until(() => ok, 5); const h = g.hammock; h.push(0.6); h.sit(0.6); await $.wait(0.6); $.ticker((dt) => { h.v += (Math.sign(h.v) || 1) * 0.4 * dt * (1 - Math.abs(h.ang) / 0.24); }); await $.tween(4.4, (k) => this.nap(k), ease.linear); for (;;) { this.fx.one({ at: g.sailor.headAt(this.q), kind: 'note', color: ['#ffffff', '#cfe4ff'], size: 0.13, vy: 0.7, spin: 0.4, life: 2.4 }); await $.wait(1.5); } }
    if (i === 3) { // out they come, beating their covers
      await $.wait(1.1); const B = g.bags.adventures, m = B.mouth(V(0, 0, 0)), n = this.night, mid = V(6.4, 10.4, 4.2), end = V(8.25, 9.98, 3.2); B.gape = 1; B.push(0.5, -1.2); await $.wait(0.3); g.books.burst(m, (k) => g.arm.yellow.sit([6.95, 6.66, 8.1, 8.42, 8.74][k]).add(V(0, 0.03, 0)), { n: 5, life: 2.2, round: { at: V(m.x, m.y + 0.6, m.z + 0.6), r: 1.3 } }); this.fx.emit({ n: 10, at: m, kind: 'scrap', color: ['#fff8e6', '#ffe9b0'], size: 0.09, spread: 1.6, vy: 2.2, grav: -1.4, flip: true, life: 1.8 }); g.girl.look = mid; g.girl.mood = 'wonder';
      n.group.position.copy(m); n.up = 1; await $.tween(1.0, (k) => { n.group.position.lerpVectors(m, mid, k); n.group.scale.setScalar(lerp(0.1, 0.72, k)); }, ease.outCubic); this.fx.burst('stars', V(mid.x, mid.y + 0.7, mid.z + 0.2), 0.8); n.chalk.draw(2.1); await $.wait(2.9); g.girl.mood = 'happy'; await $.tween(1.5, (k) => { n.group.position.lerpVectors(mid, end, k); n.group.scale.setScalar(lerp(0.72, 0.4, k)); }, ease.inOutCubic); B.gape = 0; this.thread.visible = true; b.act('fluff'); await $.tween(60, (k) => { n.group.rotation.z = Math.sin(k * 60 * 0.9) * 0.07; }, ease.linear);
    }
    if (i === 4) { const s = this.catSpots(), c = this.cat; await $.wait(0.7); for (let k = 0; k < 4; k++) { const m = this.mates[k]; m.flyTo(s[k], { yaw: -0.9 - (k % 2) * 1.1, speed: 6.5 }); if (k === 1) c.act('ears'); await $.wait(0.65); } await $.wait(1.5); this.fx.burst('hearts', c.toWorld(c.anchor('headTop', V(0, 0, 0))), 1); c.happy = 1; for (let k = 0; k < 4; k++) { this.mates[k].act('sing', { dur: 0.6 }); await $.wait(0.3); } b.act('nod'); await $.wait(2); c.happy = 0; }
    if (i === 5) { // onto the outstretched hand, as in the picture; and then the whole picture
      let ok = false; const F = g.flame, u = this.cam.vh > this.cam.vw; b.flyTo(() => { F.hand('L', this.q); this.q.y += 0.1; return this.q; }, { yaw: -0.7, speed: 5, done: () => { ok = true; } }); const S4 = [-5.55, -6.1, -3.35, -2.75].map((x) => g.arm.boy.sit(x)); this.mates.forEach((m, k) => { $.wait(0.5 + k * 0.3).then(() => m.flyTo(S4[k], { yaw: k < 2 ? -0.3 : -2.7, speed: 5 })).catch(() => {}); }); await $.until(() => ok, 5); await $.wait(0.4);
      for (let k = 0; k < 3; k++) { b.act('peck', { n: 1, dur: 0.42 }); await $.wait(0.24); this.fx.emit({ n: 5, at: this.cake.position, kind: 'crumb', color: ['#d99a4e', '#e8b46a'], size: 0.035, spread: 0.9, vy: 1, grav: -5, drag: 0.3, life: 0.9 }); await $.wait(0.3); } this.cake.visible = false; this.fx.burst('hearts', F.headAt(V(0, 0, 0)).setY(F.headAt(V(0, 0, 0)).y + 0.5), 1); b.act('sing', { dur: 0.9 }); await $.wait(2.4);
      this.cam.move(u ? { at: [4.4, 7.2, 0], w: 10.4, h: 12, pitch: 0.03, yaw: 0, fov: 44 } : { at: [4.7, 6.7, 0], w: 17.6, h: 12.4, pitch: 0.03, yaw: 0, fov: 32 }, 5);
    }
  }
}
