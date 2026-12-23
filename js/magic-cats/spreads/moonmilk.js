// Magic cats — the spread of "Everyone is glad when the cats come": Papa cat is stroked at the window; a mouse and a bird climb all over
// him, and he looks at the moon; the girl carries out her pile of saucers; the beam goes from one to the next and fills them; before
// sunrise they fly behind her into the dark room; in the evening one stands on the sill; the tale is handed over; the kitten is first at the milk.

import { Spread } from './spread.js';
import { deliver } from '../chapters/deliver.js';
import { Cottage, DOOR, FLOOR } from '../sets/cottage.js';
import { Dish } from '../sets/moonbeam.js';
import { Rose, Mouse, Stroll, MilkDrop } from '../sets/cottage-folk.js';
import { Cat } from '../actors/cat.js';
import { Bird } from '../actors/bird.js';
import { Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { taleById } from '../tales.js';
import { Vector3 } from '../engine/show.js';
import { lerp, ease } from '../util.js';

const V = (x, y, z) => new Vector3(x, y, z), A = V(0, 0, 0), B = V(0, 0, 0), PLACES = ['table', 'grass', 'step', 'stump', 'swing'], SEAT = { x: 0.3, z: 0.42 };      // where Papa sits on the lawn (on his perch)

export default class Moonmilk extends Spread {
  async build() {
    const s = this.set = this.add(new Cottage({ show: this })); this.sky.shadowSize = 10; this.cam.deep = 0.17; this.cam.nearBlur = 0.6; s.smoke.done();
    this.rose = new Rose(this, s); this.rose.walk.o.blocks.push({ x: SEAT.x - 0.6, z: SEAT.z + 2.675, r: 0.55 }); this.girl = this.rose.doll; this.papa = this.add(new Cat('papa', { seed: 2 })); this.cub = this.add(new Cat('kitten', { seed: 5 })); const land = (c, k) => (e, d) => { if (e === 'land' && d.on.tree) this.fx.burst('leaves', c.pos, k); };
    this.w = new Walker(this.papa, s.road, s.road.get('ledge'), { on: land(this.papa, 1) }); this.kw = new Walker(this.cub, s.road, s.road.get('ledge'), { speed: 3.7, on: land(this.cub, 0.5) }); this.tickers((dt) => { this.w.update(dt); this.kw.update(dt); });
    Bird.quality(this.tier);
    this.mouse = this.add(new Mouse()); this.mw = new Stroll(this.mouse, { speed: 2.7, accel: 13, r: 0.12, along: true, blocks: s.blocks().filter((_, i) => i !== 1) }); this.tickers((dt) => { if (this.mouse.group.visible) this.mw.update(dt); }); this.bird = this.add(new Bird('green', { size: 0.5, seed: 3 }));
    this.dishes = PLACES.map((k, i) => { const d = this.add(new Dish({ size: 1.06, seed: i + 1, sky: this.sky })); d.place = k; return d; }); this.blue = this.add(new Dish({ size: 1.02, color: '#58cbdc', line: '#1f8fa8', at: s.spots.dish(), seed: 9, sky: this.sky, indoors: true })); this.tickers(() => { for (const d of this.dishes) if (d.seat) d.pos.copy(d.seat(A)); });
    s.treads([{ who: this.girl, r: 0.5 }, { who: this.papa, r: 0.6 }, { who: this.mouse, r: 0.42 }]); this.drop = new MilkDrop(this, this.cub); this.extra = []; s.hour('milknight');
  }
  // m: where the moon hangs, in the free part of the picture (0 … 1 from its upper left corner; r: radius in its height)
  shots() {
    const up = this.cam.vh > this.cam.vw, k = (a, b) => (up ? b : a);
    return [
      { at: [-0.95, 3.1, 0], w: k(7.6, 6.6), h: 6.6, pitch: 0.09, yaw: 0.02, fov: 32, m: [0.08, 0.1, 0.115] },
      { at: [-0.75, 0.95, 2.6], w: 3.9, h: 2.8, pitch: 0.17, yaw: 0.02, fov: 30, m: [0.02, 0.1, 0.15] },
      { at: [-0.35, 1.3, 1.7], w: k(5.8, 5.2), h: 4.2, pitch: 0.2, yaw: 0, fov: 34, m: [0.0, 0.05, 0.13] },
      { at: [-0.95, 1.7, 1.6], w: k(6.2, 5.6), h: 4.9, pitch: 0.2, yaw: 0, fov: 40, m: [0.03, 0.03, 0.12] },
      { at: [0.35, 1.25, 0.7], w: 4.7, h: 3.4, pitch: 0.12, yaw: -0.02, fov: 32, m: [0.0, 0.1, 0.12] },
      { at: [-1.85, 2.0, 0.15], w: 3.5, h: 2.6, pitch: 0.1, yaw: -0.05, fov: 30, m: [-0.08, 0.14, 0.15] },
      { at: [-1.7, 2.3, 0.1], w: 4.2, h: 3.5, pitch: 0.07, yaw: -0.06, fov: 30, m: [-0.04, 0.1, 0.13] },
      { at: [-1.85, 1.95, 0.2], w: 3.7, h: 2.4, pitch: 0.12, yaw: -0.05, fov: 30, m: [-0.08, 0.14, 0.15] }
    ];
  }
  hang(s, sec) { const C = this.cam, S = C.safe, r = C.vw / C.vh, fh = 1 - S.t - S.b, m = s.m; this.set.moon.aim(s, (S.l + (1 - S.l - S.r) * m[0]) * r, S.t + fh * m[1], m[2] * Math.min(fh, (1 - S.l - S.r) * r), sec); }
  resize(w, h) { super.resize(w, h); if (this.built && this.i >= 0) this.hang(this.shots()[this.i]); }
  // closer, at the window: where stories are exchanged
  near() { return { at: [-1.7, 2.75, 0], w: this.cam.vh > this.cam.vw ? 4.9 : 5.0, h: 4.6, pitch: 0.08, yaw: 0, fov: 32, m: [0.04, 0.09, 0.13] }; }
  dispose() { this.set.beam.dispose(); super.dispose(); }
  view(s, sec) { this.cam.move(s, sec); this.hang(s, sec); }

  // the girl at the window; both hands on the sill
  lean() { const g = this.girl, y = this.set.sillY + 0.05; g.arms.L = V(g.pos.x + 0.24, y, 0); g.arms.R = V(g.pos.x - 0.24, y, 0); g.lean = 0.12; }
  settle(i) {
    const s = this.set, r = s.road, { papa, cub: kit, w, kw, girl: g, rose: R, mouse: m, bird: b } = this, ledge = r.get('ledge'), lawn = r.get('lawn'), night = i !== 4; for (const x of this.extra) this.remove(x); this.extra = []; if (this.bd) { this.bd.dispose(); this.bd = null; }
    for (const q of [w, kw]) { q.lead = null; q.frozen = false; q.stop(); q.air = null; q.gather = 0; q.trail.length = 0; q.wantFace = undefined; } for (const c of [papa, kit]) { c.act_ = null; c.look = null; c.happy = 0; c.sleepy = 0; c.tilt = 0; c.mode = 'sit'; c.air = null; c.pitchG = 0; c.uGlow.value.setRGB(0, 0, 0); }
    // the hour and the moon
    s.hour(night ? 'milknight' : 'milkdawn', this.i < 0 ? 0 : 2.2); s.moon.wool.list = []; s.moon.u.uA.value = night ? 1 : 0.45; s.moon.k = night ? 1 : 0.8; this.hang(this.shots()[i], this.cam.busy || this.i > 0 ? 2.2 : 0); s.lamp = i === 3 ? 0.25 : i === 4 ? 0 : 1; s.dim = i === 3 ? 0.55 : i === 2 ? 0.8 : 1; s.lawn.turn = 0; const bm = s.beam; bm.on = 0; bm.pour(null); bm.keeps = []; bm.waves = []; bm.wall = 0; bm.r = 1.15; if (i !== 3) bm.at.set(-1.72, 0.6, 2.5); s.smoke.a = i > 5 ? 0 : 1; s.smoke.done(); s.flies.amount.value = night ? 1 : 0.4; s.flies.near.w = 0; this.drop.show(false);
    // the light in the saucers, the dark room
    this.dishes.forEach((d) => { d.seat = null; d.busy = false; d.pouring = 0; d.glow = 1; d.group.visible = false; d.fill = d.f = i > 3 ? 1 : 0; d.moon = i > 3 ? 1 : 0; d.body.rotation.set(0, 0, 0); d.halo.mesh.material.depthTest = false; }); this.blue.fill = this.blue.f = i > 3 ? 1 : 0; this.blue.moon = 0; this.blue.group.visible = i < 5; s.stored = []; R.stack = []; R.train = []; s.door = i === 4 || i === 2 ? 1 : 0; s.pantryGlow = i > 4 ? 0.8 : 0; s.flowers.all(i === 4, true); if (i > 4) s.pantryLamp.want = 0;
    // the girl
    R.walk.stop(); R.walk.frozen = true; g.lean = 0; g.look = null; g.arms.L = g.arms.R = 'down'; g.mood = i === 4 ? 'open' : 'happy'; g.cheerT = g.waveT = 0;
    if (i < 2) R.place(-1.3, FLOOR, -0.5, -0.12); else if (i === 2) { R.place(DOOR.x, DOOR.y, -0.35, 0); R.walk.frozen = false; this.dishes.forEach((d) => { d.group.visible = true; }); R.hold(this.dishes.slice().reverse()); } else if (i === 3) { R.place(0.35, 0, 1.15, -0.5); g.look = bm.at; this.dishes.forEach((d) => this._seat(d)); }
    else if (i === 4) { R.place(-0.9, 0, 1.7, 1.6); R.walk.frozen = false; this.dishes.forEach((d, k) => { d.group.visible = true; d.pos.set(-1.6 - k * 0.66, 0.9, 1.75 + Math.sin(k) * 0.1); d.lift = 1; bm.keep(d); }); R.train = this.dishes.slice(); } else R.place(-1.75, FLOOR, -0.62, 0.05);
    // the cats and their friends
    papa.group.visible = i !== 4 && i !== 5; kit.group.visible = i > 5; m.group.visible = i > 0 && i < 4; m.up = 0; m.look = null; this.mw.stop(); this.mw.frozen = false; b.look = null; b.perch(V(1.75, 5.62, 1.9), 2.6);
    if (i === 0) { w.set(r.get('ridge'), 0.2, 0, Math.PI); papa.mode = 'stand'; } else if (i === 1) { w.set(ledge, -0.55, -0.12, 0.42); m.place(s.mouseDoor.x, 0, 0.4, -1.2); }
    else if (i < 4) { w.set(lawn, SEAT.x, SEAT.z, Math.PI + 0.4); w.frozen = true; papa.update(1e-3); m.leap(this._crown(), 0.01, 0); b.perch(this._back(), 2.9); m.up = 1; papa.look = i === 3 ? bm.at : null; }
    if (i > 4) { const d = this.dishes[0]; d.group.visible = true; if (i === 5) { R.hold([d]); g.look = d.pos; } else { this._seat(d, 'sill'); this.lean(); } }
    if (i > 5) { w.set(ledge, i === 6 ? 0.1 : 0.92, 0.02, Math.PI - 0.1); kw.set(ledge, i === 6 ? -1.25 : -1.2, 0.02, 0); if (i === 6) { w.set(r.get('ridge'), -0.6, 0, Math.PI); kw.set(r.get('ridge'), 1.4, 0, Math.PI); papa.mode = kit.mode = 'stand'; const bd = this.bd = new Bundle({ r: 0.17, sky: this.sky }); papa.mouthNode.add(bd.group); g.look = papa.pos; } }
  }
  _seat(d, k) { d.group.visible = true; d.seat = this.set.spots[k || d.place]; d.pos.copy(d.seat(A)); }
  _crown() { const c = this.papa; return () => c.toWorld(c.anchor('headTop', A)).add(B.set(0.02, -0.035, 0)); }
  _back() { const c = this.papa; return () => c.toWorld(c.anchor('back', A)).add(B.set(0.06, 0, 0.05)); }

  async act(i, $) {
    const s = this.set, r = s.road, a = this.audio, { papa, cub: kit, w, kw, girl: g, rose: R, mouse: m, bird: b } = this, bm = s.beam;
    if (i === 0) {
      s.smoke.draw(5); g.look = papa.pos; await $.wait(0.5); w.go(r.get('ridge'), { at: { x: -2.1, z: 0 } }); await $.wait(0.8); g.wave(2); await $.until(() => !w.busy, 4); w.go(r.get('ledge'), { at: { x: -0.55, z: -0.12 }, face: 0.42 }); this.view(this.near(), 3.4); await $.until(() => !w.busy, 3); w.frozen = true; papa.speed = 0; papa.mode = 'sit'; await $.wait(0.35);
      const p = V(0, 0, 0); g.lean = 0.3; g.arms.R = p; let k = 0; $.ticker((dt) => { k = Math.min(1, k + dt); papa.toWorld(papa.anchor('neck', p)).add(A.set(0.06 + Math.sin(this.t * 4) * 0.05, 0.02 + Math.sin(this.t * 4) * 0.06, -0.08)); papa.happy = k; papa.tilt = 0.18 * Math.sin(this.t * 2.2); }); for (;;) { await $.wait(1.1); this.fx.burst('hearts', papa.toWorld(papa.anchor('headTop', V(0, 0, 0))), 0.7); }
    }
    if (i === 1) {
      w.go(r.get('lawn'), { at: SEAT, face: Math.PI + 0.4 }); m.up = 1; m.look = papa.pos; await $.until(() => !w.busy, 3); w.frozen = true; papa.speed = 0; papa.mode = 'sit'; m.up = 0; m.look = null; this.mw.go(papa.pos.x - 0.5, papa.pos.z + 0.22); await $.until(() => !this.mw.busy, 2.4); this.mw.frozen = true; papa.look = V(papa.pos.x - 1.4, 1.9, 6);
      m.leap(() => papa.toWorld(papa.anchor('neck', A)).add(B.set(-0.1, 0.16, 0.06)), 0.34, 0.2); await $.wait(0.5); m.leap(this._crown(), 0.36, 0.22); b.flyTo(this._back(), { speed: 5.4, yaw: 2.9 }); await $.wait(0.7); m.up = 1; m.look = V(-3, 1, 5); await $.until(() => !b.busy, 3); b.act('sing'); papa.act('yawn'); await $.wait(2.1); papa.look = b.look = m.look = s.moon.group.position; s.moon.touch(); papa.act('lick');
    }
    if (i === 2) {
      s.moon.touch(); papa.look = g.pos; const go = async (k, x, z) => { R.walk.go(x, z, { free: true, speed: 2.4 }); await $.until(() => !R.walk.busy, 3); const d = await R.give((o) => s.spots[k](), $); if (d) { d.place = k; d.seat = s.spots[k]; } }; await $.wait(0.5); await go('table', -0.72, 1.72); s.door = 0; await go('grass', 0.95, 2.2); await go('step', 0.62, 1.32); await go('stump', -3.42, 1.9); await go('swing', 3.95, 2.05); g.look = s.moon.group.position; s.moon.touch(); g.cheer();
    }
    if (i === 3) {
      await $.wait(0.25); bm.on = 1; bm.at.set(-2.4, 0, 3.0); const to = V(0, 0, 0), D = this.dishes; $.ticker((dt) => { s.flies.near.set(bm.at.x, bm.at.y + 0.3, bm.at.z, 0.7); if (this.aim) bm.at.lerp(to.copy(this.aim.pos), 1 - Math.exp(-dt * 5.2)); for (const f of s.flowers.list) if (!f.open && Math.hypot(f.pos.x - bm.at.x, f.pos.z - bm.at.z) < 1.05) s.flowers.open(f); }); this.aim = null; await $.wait(0.35);
      for (const d of D) { this.aim = d; await $.until(() => bm.at.distanceTo(d.pos) < 0.3, 0.9); bm.pour(d); d.pouring = 1; await $.wait(0.22); let t = 0; await $.tween(d === D[0] ? 1.1 : 0.62, (k) => { d.fill = k; if (k > t && k < 0.96) { t = k + 0.07; this.fx.one({ at: d.pos3(A), kind: 'drop', color: ['#ffffff', '#dcebff'], glow: 1, size: 0.032, spread: 0.55, vy: 1.35, grav: -5, drag: 0.3, spin: 0, life: 0.6 }); } }, ease.linear); d.pouring = 0; d.touch = 1; bm.pour(null); bm.keep(d); bm.wave(d.pos); this.fx.emit({ n: 10, at: d.pos3(A), kind: 'star', color: ['#f6ffd0', '#dcebff'], glow: 1.3, size: 0.065, spread: 1.1, vy: 1.3, grav: -1.3, life: 1.3 }); }
      g.cheer(); s.flowers.all(true); for (const d of D) bm.wave(d.pos, { speed: 3.4, life: 2.6, w: 0.5 }); this.view(this.near(), 2.6); bm.on = 0; this.aim = null; await $.wait(0.9); bm.wall = 1; bm.r = 1.05; bm.at.copy(this.blue.pos); s.lamp = 1; bm.on = 1.7; await $.wait(0.8); bm.pour(this.blue); await $.tween(1.6, (k) => { this.blue.fill = k; }, ease.linear); bm.pour(null);
    }
    if (i === 4) {
      R.walk.go(DOOR.x, 1.05, { free: true, speed: 1.7 }); await $.until(() => !R.walk.busy, 3.5); R.walk.go(DOOR.x + 0.02, -0.72, { free: true, speed: 1.5, face: Math.PI }); await $.wait(0.8); const T = R.train.slice(); T.forEach((d, k) => $.spawn(async () => { await $.wait(k * 0.42); await this._shelve(d, k, $); })); await $.wait(2.6); R.walk.go(DOOR.x - 0.86, 0.86, { free: true, speed: 1.3, face: 2.3 }); await $.wait(1.0); g.look = V(DOOR.x, 1.3, -1.4); for (const d of T) d.touch = 1; await $.wait(1.4); g.mood = 'yawn'; s.hour('dawn', 4);
    }
    if (i === 5) {
      const d = this.dishes[0], from = V(0, 0, 0), to = s.spots.sill(), p = V(0, 0, 0); await $.wait(1.2); R.stack = []; from.copy(d.pos); let on = true; $.ticker(() => { if (!on) return; g.arms.L = (g.arms.L.isVector3 ? g.arms.L : V(0, 0, 0)).copy(d.pos).add(p.set(0.22, 0.02, -0.12)); g.arms.R = (g.arms.R.isVector3 ? g.arms.R : V(0, 0, 0)).copy(d.pos).add(p.set(-0.22, 0.02, -0.12)); }); await $.tween(1.5, (k) => { d.pos.lerpVectors(from, to, k); d.pos.y += Math.sin(Math.PI * k) * 0.24; }, ease.inOutSine); on = false; d.seat = s.spots.sill; d.touch = 1; this.lean(); g.look = null; await $.wait(1); g.look = V(-1.2, 4.6, 5);
    }
    if (i === 6) {
      w.go(r.get('ledge'), { at: { x: 0.92, z: 0.02 }, face: Math.PI - 0.1 }); await $.wait(0.7); kw.go(r.get('ledge'), { at: { x: -1.2, z: 0.02 }, face: 0 }); await $.until(() => !w.busy, 3); w.frozen = true; papa.speed = 0; papa.mode = 'sit'; await $.wait(0.2);
      const up = this.cam.vh > this.cam.vw, sky = V(up ? -1.75 : -2.0, up ? 6.0 : 5.95, 0.9), S = this, ch = Object.create(this, { wait: { value: $.wait }, tween: { value: $.tween }, until: { value: $.until }, tickers: { value: (f) => $.ticker(f) }, add: { value: (x) => { S.extra.push(x); return S.add(x); } } }), win = { doll: g, mid: V(-1.9, 2.1, 0), shot: V(-1.6, 2.05, 0), side: 0.4, roof: sky, done: false }, bd = this.bd; $.ticker((dt) => { if (this.bd === bd) bd.update(dt); }); $.spawn(async () => { await $.wait(1.6); this.view({ at: [-1.6, 3.9, 0], w: up ? 5.2 : 5.6, h: 5.9, pitch: 0.02, yaw: -0.04, fov: 32, m: [0.04, 0.12, 0.12] }, 2.2); });
      await deliver(ch, { cat: papa, win, bundle: bd, tale: taleById('whale'), size: 0.95, sky, shot: false, quick: true }); this.lean(); papa.look = this.dishes[0].pos;
    }
    if (i === 7) {
      const d = this.dishes[0], drop = this.drop; let lap = true; await $.wait(0.4); papa.look = kit.pos; kw.go(r.get('ledge'), { at: { x: d.pos.x - 0.74 - kw.perch.x, z: 0 }, face: 0 }); await $.until(() => !kw.busy, 2); kw.frozen = true; kit.speed = 0; kit.mode = 'drink'; $.ticker(() => { if (lap) d.touch = Math.max(d.touch, 0.45); }); await $.tween(2.4, (k) => { d.fill = lerp(1, 0.5, k); }); kit.mode = 'sit'; kit.look = V(-1.4, 1.9, 5); drop.show(true); kit.happy = 1; $.tween(1, (k) => { kit.uGlow.value.setRGB(0.2 * k, 0.26 * k, 0.36 * k); }).catch(() => {}); await $.wait(0.8); kit.act('hop'); kit.squash(2.4); this.fx.emit({ n: 5, at: kit.toWorld(kit.anchor('mouth', V(0, 0, 0))), kind: 'star', color: ['#f8ffcf', '#dcebff'], glow: 1.4, size: 0.075, spread: 0.6, vx: 0.4, vy: 0.9, grav: -0.5, life: 1.2 });
      papa.look = d.pos; w.frozen = false; w.go(r.get('ledge'), { at: { x: d.pos.x + 0.86 - w.perch.x, z: 0 }, face: Math.PI }); await $.until(() => !w.busy, 2.5); w.frozen = true; papa.speed = 0; papa.look = null; papa.mode = 'drink'; await $.tween(2.2, (k) => { d.fill = lerp(0.5, 0, k); }); lap = false; papa.mode = 'sit'; drop.show(false); papa.look = kit.pos.clone().setY(kit.pos.y + 0.4); kit.look = papa.pos.clone().setY(papa.pos.y + 0.5); papa.happy = 1; this.fx.burst('hearts', A.copy(kit.pos).setY(kit.pos.y + 0.8), 1); await $.wait(0.8); g.mood = 'sleep'; s.lamp = 0.5; this.view(this.near(), 4); await $.wait(1.4); papa.look = kit.look = s.moon.group.position;
    }
  }
  async _shelve(d, k, $) { const s = this.set, to = s.shelf(k), p = d.pos.clone(), mid = V(DOOR.x + (k % 2 ? 0.34 : -0.34), 1.62, 0.1); d.busy = true; s.beam.keeps = s.beam.keeps.filter((q) => q !== d); await $.tween(1.0, (u) => { const v = 1 - u; d.pos.set(p.x * v * v + 2 * mid.x * v * u + to.x * u * u, p.y * v * v + 2 * mid.y * v * u + to.y * u * u, p.z * v * v + 2 * mid.z * v * u + to.z * u * u); if (u > 0.45) d.halo.mesh.material.depthTest = true; }, ease.inOutSine); d.touch = 1; s.pantryGlow = Math.min(1, s.pantryGlow + 0.2); }
}
