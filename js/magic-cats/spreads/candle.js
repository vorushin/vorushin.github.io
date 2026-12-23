// Magic cats — the spread of "There is a town where the bedtime tales are delivered by magic cats": Inese's candle in the dark window, whose rings run out
// and leave a room; the street where somebody is put to bed behind every window; a papa who sings and a book that stands up; the last tales
// flying out over the sill; "one more!"; everybody asleep, and a thread of chalk that does not find Papa; and then two eyes, and a cat.

import { Spread } from './spread.js';
import { Bedroom } from '../sets/bedroom.js';
import { V } from '../sets/bedroom-craft.js';
import { Cat } from '../actors/cat.js';
import { Bundle } from '../actors/bundle.js';
import { Chalk } from '../world/fx.js';
import { taleById } from '../tales.js';
import { lerp, clamp01, smooth, ease } from '../util.js';

const SKY = [[0.4, 3.5, -14], [2.4, 4.3, -14.5], [4.3, 3.6, -14]];          // where the told tales hang, seen from the bed (in the window wall's space)
const A = V(0, 0, 0);

export default class CandleSpread extends Spread {
  async build() {
    const R = this.room = this.add(new Bedroom({ show: this })); this.at = (x, y, z) => R.wall.localToWorld(V(x, y, z)); this.in = (x, y, z) => R.group.localToWorld(V(x, y, z));
    const c = this.cat = this.add(new Cat('papa', { seed: 2 })); this.w = R.walk(c, { speed: 1.7, on: (k, d) => { if (k === 'land' && d.on === this.w.quilt) { R.bounce = 1; this.fx.burst('dust', c.pos, 0.4); } } });
    this.b = new Bundle({ r: 0.17, sky: this.sky, power: 1.7 }); this.gold = this.sky.lamp({ color: '#ffb45a', power: 3.4, reach: 7, want: 0, pos: this.at(1.75, 2.1, 1.9) });
    this.tickers((dt) => { if (c.group.visible) { this.w.update(dt); this.b.update(dt); } });
    const chalk = (id) => this.add(new Chalk(taleById(id).art, { size: 0.42, width: 0.036, at: R.flame, face: this.cam.cam, glow: 0.9 })); this.told = R.books.map((b) => chalk(b.id)); this.hare = chalk('hare'); this.outside = false; this.cam.sway = 1.5;
    this.cam.farBlur = 0.7;
  }
  // the free part of the page is about as wide as it is high
  shots() {
    const R = this.room, up = this.cam.vh > this.cam.vw, p = (x, y, z) => this.in(x, y, z);
    return [
      R.shot('window', { w: 2.7, h: 2.9 }), this.street(up ? 0.4 : -1.2), { at: p(1.22, 1.5, 0.1), w: up ? 2.7 : 3.1, h: 2.9, yaw: 0.1, pitch: 0.22, fov: 30, sec: 2.4 }, { at: p(1.05, 2.12, -1.2), w: 2.7, h: 2.5, yaw: 0.12, pitch: 0.02, fov: 30, sec: 2.4 },
      R.shot('bed', { w: 3.0, h: 2.6 }), R.shot('bed', { w: 3.0, h: 2.3 }), Object.assign(R.shot('sill', { w: 2.7, h: 2.3 }), { sec: 1.6 })
    ];
  }
  // over the street the camera must stand outside whatever the shape of the window: it steps back only as far as our own sill
  street(x) { const s = this.room.shot('street', { w: this.cam.vh > this.cam.vw ? 4.8 : 9.6, h: 5.6, pitch: 0.05, fov: 62 }), d = this.cam.distance(s); s.at = this.at(x, -1.9, Math.min(-10.9, -0.9 - d)); return s; }
  // from the room to the street and back: through the window, not through the wall
  async pass($, out, shot, sec) {
    const R = this.room, c = this.cam.cur, z = R.wall.worldToLocal(A.set(c.at.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.at.y, c.at.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist)).z, was = z < 0; this.outside = out;
    if (was === out) { R.air = out ? 1 : 0; R.veil(out); return; } R.veil(false);
    this.cam.move(R.shot('gate'), 1.05); if (!out) $.tween(1.2, (k) => { R.air = 1 - k; }).catch(() => {}); await $.wait(1.0); this.cam.move(shot, sec || 1.9); if (out) { $.tween(1.5, (k) => { R.air = k; }).catch(() => {}); await $.wait(1.3); R.veil(true); }
  }

  settle(i) {
    const R = this.room, X = R.across, c = this.cat, ch = R.child, p = R.papa, b = this.b, w = this.w;
    // light and sleep
    R.reveal(i ? 1 : 0); R.candle.blow(0); R.held = R.tip = null; R.bounce = 0; if (R._tl) R._tl.want = 0; if (i === 6) { R.hush(1); R.candle.k = R.candle.lit; } else { R.hush(0); R.dim = i === 3 ? 0.55 : 1; R.candle.light(1); if (!i) R.candle.k = 1; }
    ch.arms.L = ch.arms.R = 'rest'; ch.tilt = p.tilt = 0; if (i < 6) { p.arms.L = R.cot.localToWorld(V(1.5, 0.86, -0.62)); p.arms.R = R.cot.localToWorld(V(1.14, 0.84, -0.66)); ch.mood = p.mood = i === 3 ? 'happy' : 'open'; R.watch(i ? 'other' : R.flame); }
    // the street: it stands up during the first beat, and its windows wake during the second
    X.pop(i ? 1 : 0); X.group.visible = true; X.wins.forEach((q, k) => { q.on = i > 1 ? 1 : 0; });
    // books: on the shelf, one open before the bed, or all read
    R.books.forEach((q, k) => { if (i > 3) R.pile(q, k); else R.shelve(q, k); });
    if (i === 3) { const q = R.books[1]; q.group.position.copy(R.group.worldToLocal(R.float())); q.group.rotation.set(0.3, 0.1, 0); q.group.scale.setScalar(1); q.open = q.k = q.pop = q.p = 1; q.out = true; q.play(1); }
    this.told.forEach((q, k) => { q.set(i > 3 ? 1 : 0); q.group.position.copy(this.at(...SKY[k])); q.group.scale.setScalar(0.72); }); this.hare.set(0);
    // the cat is somewhere out there
    c.group.visible = false; c.act_ = null; c.mode = 'stand'; c.happy = 0; c.air = null; c.look = null; w.set(w.sill, 0, 0, 0.5); w.stop(); w.frozen = true; if (b.group.parent !== c.mouthNode) c.mouthNode.add(b.group); b.group.position.set(0, 0, 0);
    b.group.rotation.set(0, 0, 0); b.group.scale.setScalar(1 / c.k.size); b.open = 0; b.warm = 0; b.group.visible = false; b.lamp.want = 0; this.gold.want = 0; this.cam.focus = null;
  }

  async act(i, $) {
    const R = this.room, X = R.across, S = this.shots(), ch = R.child, p = R.papa, a = this.audio, G = (...q) => this.in(...q); await this.pass($, i === 1, S[i], S[i].sec);
    if (i === 0) {
      // there is a town: it rises behind the candle; and something hops over its roofs with a light in its teeth
      await $.wait(0.7); $.tween(2.6, (k) => X.pop(k), ease.linear).catch(() => {}); a.sfx.paper(); await $.wait(1.1); X.prowl(0); this.cam.move(R.shot('room', { w: 5.0, h: 4.0 }), 5.2, ease.inOutCubic);
      $.tween(4.4, (k) => R.reveal(k), ease.linear).then(() => R.reveal(1)).catch(() => {}); await $.wait(2.2); X.prowl(1); R.rock(1); await $.wait(1.4); R.papa.mood = 'happy'; ch.cheer(); R.bounce = 0.8; await $.wait(1.2); R.watch('other');
      for (let k = 2; ; k++) { X.prowl(k % 3); await $.wait(3.6); if (k % 3 === 0) R.call(); if (k % 3 === 1) R.toot(); }
    }
    if (i === 1) { // one window after another
      this.cam.move(this.street(this.cam.vh > this.cam.vw ? 0.4 : 2.6), 9, ease.inOutSine);
      for (const [k, x] of [[2, 0.4], [1, -4], [3, 5.1], [4, 10], [0, -8.7]]) {
        if (this.cam.vh > this.cam.vw) this.cam.move(this.street(x), 1.3); X.wake(k); const q = R.wall.worldToLocal(X.worldAt(k)); this.fx.burst('stars', this.at(q.x, q.y, q.z + 0.5), 0.8); a.sfx.chime(2); await $.wait(1.15);
      }
      if (this.cam.vh > this.cam.vw) this.cam.move(this.street(0.4), 2.4); }
    if (i === 2) { // he sings; then a book comes down, opens, and stands up
      const b = R.books[1]; p.arms.L = p.arms.R = 'hold';
      for (let k = 0; k < 5; k++) {
        p.mood = k % 2 ? 'open' : 'talk'; p.headAt(A); this.fx.one({ x: A.x - 0.1, y: A.y + 0.1, z: A.z + 0.35, kind: 'note', color: ['#ffd76a', '#8fc4ff', '#ff9fb0'], glow: 0.8, size: 0.085, vx: 0.25, vy: 0.42, wind: 0.5, drag: 0.4, spin: 0.6, life: 2.2 });
        ch.tilt = k % 2 ? 0.16 : -0.16; await $.wait(0.4);
      }
      ch.tilt = 0; p.mood = 'open'; R.watch(b.group); $.tween(1.2, (k) => { R.dim = lerp(1, 0.55, k); }).catch(() => {});
      await R.fetch(b, $); const eye = R.float().add(V(0, 0.35, 0)); R.watch(eye); ch.mood = 'wonder'; await $.wait(0.35); b.pop = 1; a.sfx.flutter(); this.fx.burst('stars', eye, 0.8); await $.wait(0.5);
      await $.tween(6.5, (k) => { b.play(k); if (k > 0.5) ch.mood = p.mood = 'happy'; }, ease.linear); ch.cheer(); }
    if (i === 3) { // the tales are told, and leave by the window; the books go to the pile, and the shelf is empty
      $.tween(1.4, (k) => { R.dim = lerp(0.55, 1, k); }).catch(() => {}); for (const [n, k] of [[0, 1], [1, 0], [2, 2]]) { $.spawn(() => this.away($, k, n)); await $.wait(n ? 0.75 : 1.0); } R.watch(G(1.0, 2.7, -1.6)); await $.wait(1.6);
      ch.mood = p.mood = 'wistful';
      for (let k = 0; k < 9; k++) this.fx.one({ x: G(0.65 + Math.random() * 0.8, 0, 0).x, y: 2.9, z: G(0, 0, -1.5).z, kind: 'dot', color: '#ffe9b8', glow: 0.3, size: 0.018, vy: -0.05, spread: 0.06, wind: 0.2, life: 2.6, delay: Math.random() }); }
    if (i === 4) { // one more! please, one more!
      ch.mood = 'happy'; await $.wait(0.3);
      for (let k = 0; ; k++) {
        ch.cheer(); R.bounce = 1; await $.wait(0.85); if (k === 1) { p.arms.L = 'cheek'; p.tilt = -0.16; p.mood = 'open'; } if (k === 2) R.call(); if (k === 3) R.squeak(); if (k > 2) { ch.mood = 'open'; await $.wait(3.2); ch.mood = 'happy'; }
      } }
    if (i === 5) { // very, very quietly
      await $.tween(4.0, (k) => R.hush(k)); this.cam.move(R.shot('both', { w: 4.7, h: 3.7 }), 3.4); await $.wait(0.8); await R.thread(this, { $, sec: 7.5 }); }
    if (i === 6) await this.visitor($);
  }
  // one read book: its tale draws itself in the air and flies out over the sill, while the book lies down on the pile
  async away($, k, n) {
    const R = this.room, b = R.books[k], g = b.group, c = this.told[k], from = k === 1 ? R.float().add(V(0, 0.5, 0.1)) : R.group.localToWorld(g.position.clone()).add(V(0, 0.1, 0.5)), over = this.in(0.75 + n * 0.12, 2.0 + n * 0.1, 0.1),
      gate = this.at(0.25, 2.5, 0), sky = this.at(...SKY[k]);
    b.pop = 0; c.set(0); c.group.position.copy(from); c.group.scale.setScalar(0.2); c.draw(0.9); R.watch(c); await $.tween(0.9, (u) => { c.group.position.lerpVectors(from, over, u); c.group.scale.setScalar(lerp(0.2, 0.36, u)); });
    $.tween(2.3, (u) => {
      const e = clamp01(u / 0.45), v = clamp01((u - 0.45) / 0.55); if (v > 0) c.group.position.lerpVectors(gate, sky, Math.pow(v, 1.6)); else c.group.position.lerpVectors(over, gate, smooth(e));
      c.group.scale.setScalar(v > 0 ? lerp(0.3, 0.72, v) : lerp(0.36, 0.3, e));
    }).catch(() => {});
    b.open = 0; if (k === 1) await $.wait(0.25); const p0 = g.position.clone(), q0 = g.quaternion.clone(), s0 = g.scale.x; R.pile(b, k, 1); const p1 = g.position.clone(), q1 = g.quaternion.clone();
    await $.tween(1.0, (u) => { g.position.lerpVectors(p0, p1, u); g.position.y += Math.sin(Math.PI * u) * 0.3; g.position.z += Math.sin(Math.PI * u) * (k === 1 ? 0 : 0.7); g.quaternion.slerpQuaternions(q0, q1, u); g.scale.setScalar(lerp(s0, 0.66, u)); });
  }
  // two eyes behind the sill; then it is up, and the whole room is golden, and she has a tale after all
  async visitor($) {
    const R = this.room, c = this.cat, w = this.w, b = this.b, ch = R.child, p = R.papa, turn = R.wall.rotation.y, inward = Math.atan2(-Math.cos(turn), Math.sin(turn)), side = turn - 0.35,
      glow = (k, e) => { c.mat.color.setScalar(k); c.whiskers.visible = k > 0.5; for (const q of c.eyes) q.u.uLit.value = e; };
    c.place(0, -9, 0, inward); c.group.visible = true; c.pupil = 1; c.idle = false; glow(0.1, 3); c.look = this.cam.cam.position; await $.wait(0.7); R.gust(0.4);
    await $.tween(0.9, (k) => { c.pos.copy(this.at(0.62, lerp(-0.1, 0.7, k), -0.98)); }, ease.outCubic); await $.wait(0.5); c.act('blink'); await $.wait(1.0);
    const from = c.pos.clone(), to = w.sill.world(0, 0, V(0, 0, 0)); b.group.visible = true; b.warm = 1; this.gold.want = 1;
    await $.tween(0.55, (k) => { glow(lerp(0.1, 1, k), lerp(3, 1, k)); c.pos.lerpVectors(from, to, k); c.pos.y += Math.sin(Math.PI * k) * 0.42; c.air = k; c.yaw = lerp(inward, side, smooth(k)); }, ease.linear); c.air = null; c.squash(2.4); c.idle = true;
    w.set(w.sill, 0, 0, side); c.mode = 'sit'; R.gust(1.1); R.candle.blow(0.8); this.fx.burst('stars', c.pos.clone().add(V(0.3, 0.4, 0.2)), 1.6); await $.wait(0.3); R.candle.blow(0); await $.wait(0.7);
    // she is awake at once; Papa needs a moment
    const face = () => A.copy(c.pos).setY(c.pos.y + 0.5); this.cam.move(R.shot('both', { w: 4.4, h: 3.2 }), 1.8); ch.mood = 'wonder'; R.watch(face, 'child'); $.tween(1.2, (k) => { R.recline(1 - k); R.calm = 1 - k; R.dim = lerp(0.5, 0.8, k); }).catch(() => {});
    ch.arms.L = ch.arms.R = 'rest'; await $.wait(0.9); p.tilt = 0; p.mood = 'yawn'; R.watch(null, 'papa'); await $.wait(0.6); p.mood = 'wonder'; R.watch(face); p.lean = 0.2; c.look = ch.headAt(V(0, 0, 0)); await $.wait(0.3);
    const Q = w.quilt; w.frozen = false; w.go(Q, { at: Q.along(-0.6) }); await $.until(() => w.perch === Q && !w.air, 3); w.go(Q, { at: Q.along(-0.1, -0.02), face: Q.yaw }); $.tween(1.2, (k) => { this.gold.want = 1 - k; }).catch(() => {});
    this.cam.move(R.shot('give', { w: 2.4, h: 2.2 }), 1.8); await $.until(() => !w.busy, 3); await $.wait(0.2); w.frozen = true; c.speed = 0; c.mode = 'stand';
    $.wait(3.3).then(() => { this.cam.move(R.shot('tale', { w: 3.4, h: 3.2 }), 2.0); c.mode = 'loaf'; }).catch(() => {}); await R.handOver(this, { cat: c, bundle: b, tale: taleById('hare'), chalk: this.hare, over: this.in(1.42, 2.5, -0.5), $, keep: true });
    p.mood = 'happy'; c.look = null;
  }
}
