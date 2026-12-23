// Magic cats — the spread of "The cats carry the tales in their teeth": Papa with his bundles, a kitten in the leaves, the window it
// has to learn, its first tiny tale, two at once, and a whole street delivered without Papa.

import { Spread } from './spread.js';
import { Street } from '../sets/street.js';
import { Cat } from '../actors/cat.js';
import { Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { Chalk } from '../world/fx.js';
import { taleById } from '../tales.js';
import { Vector3 } from '../engine/show.js';
import { lerp, ease } from '../util.js';

export default class Kitten extends Spread {
  async build() {
    this.sky.set('night'); this.sky.shadowSize = 13; const s = this.street = this.add(new Street({ show: this, from: -21, to: 16 })), road = this.road = s.road; const mk = (k, seed, speed) => { const c = this.add(new Cat(k, { seed })), w = new Walker(c, road, road.get('t4'), { speed, on: (e, d) => { if (e === 'land' && d.on.tree) this.fx.burst('leaves', c.pos, k === 'papa' ? 0.9 : 0.5); } }); this.tickers((dt) => w.update(dt)); return [c, w]; };
    [this.papa, this.pw] = mk('papa', 2, 3.2); [this.kit, this.kw] = mk('kitten', 5, 3.5); const held = (cat, r, side) => { const b = new Bundle({ r, sky: this.sky }); cat.mouthNode.add(b.group); b.group.scale.setScalar(1 / cat.k.size); b.group.position.set(-0.02, 0, side * r * 0.62 / cat.k.size); this.tickers((dt) => { if (b.group.visible) b.update(dt); else if (b.lamp) b.lamp.want = 0; }); return b; };
    this.big = [held(this.papa, 0.18, -1), held(this.papa, 0.19, 1)]; this.tiny = held(this.kit, 0.11, 0); this.mid = held(this.kit, 0.15, 0); this.two = [held(this.kit, 0.16, -1), held(this.kit, 0.16, 1)]; this.eye = new Vector3(); s.watch(this.papa.pos);
    const slots = [['lilac', 'mushroom'], ['teal', 'umbrella'], ['blue', 'ship'], ['pink', 'clock'], ['cream', 'balloon']]; this.art = slots.map(([id, t]) => { const c = this.add(new Chalk(taleById(t).art, { size: 1.3, width: 0.03, at: s.window(id).roof.clone().add(new Vector3(0, 1.35, 0)), face: this.cam.cam, glow: 0.8 })); c.win = s.window(id); return c; });
  }
  shots() {
    const up = this.cam.vh > this.cam.vw, mid = () => this.eye.set((this.papa.pos.x + this.kit.pos.x) / 2 + 0.3, lerp((this.papa.pos.y + this.kit.pos.y) / 2, 4.6, 0.25) + 0.45, 0), kit = () => this.eye.set(this.kit.pos.x + 0.2, lerp(this.kit.pos.y, 4.6, 0.25) + 0.4, 0), w = this.street.window('lilac');
    return [{ at: mid, w: 4.6, h: 3.2, pitch: 0.12, yaw: 0.2, fov: 30 }, { at: mid, w: 4.4, h: 3.1, pitch: 0.14, yaw: 0.05, fov: 30 }, { at: w.shot, w: 4.8, h: 3.2, pitch: 0.05, yaw: w.side * -0.22, fov: 30 }, { at: kit, w: 3.6, h: 2.6, pitch: 0.1, yaw: 0.28, fov: 30 }, { at: mid, w: up ? 5.4 : 6.6, h: 4.2, pitch: 0.1, yaw: 0.12, fov: 32 }, { at: kit, w: 5, h: 3.4, pitch: 0.1, yaw: 0.14, fov: 32 }, { at: [0.6, 7.0, -1], w: up ? 11 : 19, h: 10.4, pitch: 0.0, yaw: 0.05, fov: 36, sec: 3 }];
  }
  hold(big, tiny, mid, two) { this.big.forEach((b, i) => { b.group.visible = i < big; }); this.tiny.group.visible = tiny; this.mid.group.visible = mid; this.two.forEach((b) => { b.group.visible = two; }); }
  settle(i) {
    const s = this.street, r = this.road, { papa, kit, pw, kw } = this, lil = s.window('lilac'), free = (w) => { w.lead = null; w.frozen = false; w.stop(); w.trail.length = 0; w.air = null; w.gather = 0; w.cat.air = null; w.cat.pitchG = 0; }; free(pw); free(kw); papa.look = kit.look = null; papa.act_ = kit.act_ = null; papa.happy = kit.happy = 0; kit.group.visible = i > 0; kit.k.size = kit.size = [0.66, 0.66, 0.66, 0.66, 0.66, 0.78, 0.98][i];
    const P = [['t4', -0.1, 0.35, 0], ['t4', -0.5, 0.35, 0], null, ['t5', 0.75, 0.2, Math.PI], ['t5', -0.6, 0.3, 0], ['t7', 0.5, 0.2, Math.PI], ['old', 0.2, 0.4, 0]][i], K = [['t4', 0.8, 0.5, Math.PI], ['t4', 0.75, 0.5, Math.PI], ['t4', -0.4, 0.1, 0], ['t5', -0.35, 0.4, 0], ['t4', 0.3, 0.3, 0], ['t6', -0.6, 0.3, 0], ['heart', 0, 0.4, 0]][i];
    if (P) pw.set(r.get(P[0]), P[1], P[2], P[3]); else { pw.set(lil.perch, lil.spot.x, 0.02, lil.face); papa.mode = 'sit'; } kw.set(r.get(K[0]), K[1], K[2], K[3]); papa.mode = i === 6 || i === 2 ? 'sit' : 'stand'; kit.mode = i === 1 ? 'sit' : 'stand';
    this.hold(i < 2 ? 2 : i === 4 ? 2 : i === 2 ? 1 : 0, i === 3 || i === 4, i === 5, i === 6); for (const w of s.win) if (!w.lit !== !(w.id === 'lilac' || i > 3)) s.wake(w, w.id === 'lilac' || i > 3); this.art.forEach((c) => c.set(0));
  }
  async act(i, $) {
    const { papa, kit, pw, kw } = this, r = this.road, s = this.street, lil = s.window('lilac');
    if (i === 0) { await $.wait(0.9); papa.act('nod'); await $.wait(1.4); papa.look = lil.doll.headAt(new Vector3()); lil.doll.look = papa.pos; }
    if (i === 1) { kit.group.visible = false; const t = s.trees.t4, y = kit.pos.y; for (let k = 0; k < 4; k++) { t.hit(kit.pos, 0.8); this.fx.burst('leaves', kit.pos, 0.5); await $.wait(0.3); } kit.group.visible = true; kw.frozen = true; await $.tween(0.6, (k) => { kit.air = k; kit.pos.y = y - 0.5 * (1 - k) + Math.sin(Math.PI * k) * 0.7; }, ease.linear); kit.air = null; kit.squash(3); kw.frozen = false; kit.act('shake'); papa.look = kit.pos; await $.wait(1); kit.act('meow'); }
    if (i === 2) { const L = lil.at.y, from = kit.pos.clone(), hang = new Vector3(lil.at.x + lil.small.x, L - 0.46, lil.at.z + 0.27); kw.frozen = true; papa.look = hang; lil.doll.look = hang; lil.doll.mood = 'wonder'; await $.wait(0.8); await $.tween(0.6, (k) => { kit.air = k * 0.6; kit.pos.lerpVectors(from, hang, k); kit.pos.y += Math.sin(Math.PI * k) * 0.6; kit.yaw = Math.PI / 2; kit.pitchG = 0.95 * k; }, ease.linear); lil.doll.arms.L = lil.doll.arms.R = 'reach'; await $.tween(2.2, () => { kit.air = 0.25 + 0.12 * Math.sin(this.t * 14); kit.pitchG = 1 + 0.08 * Math.sin(this.t * 11); kit.pos.x = hang.x + Math.sin(this.t * 9) * 0.02; }); const top = new Vector3(lil.at.x + lil.small.x, L, lil.at.z + lil.small.z), h0 = kit.pos.clone(); await $.tween(0.6, (k) => { kit.pos.lerpVectors(h0, top, k); kit.pos.y += Math.sin(Math.PI * k) * 0.3; kit.pitchG = lerp(1, 0, k); kit.yaw = lerp(Math.PI / 2, -0.9, k); kit.air = 0.4 + 0.6 * k; }, ease.linear); kit.air = null; kit.pitchG = 0; kit.squash(2.4); kit.mode = 'sit'; kit.happy = 1; lil.doll.cheer(); this.fx.burst('stars', top.setY(L + 0.4), 0.8); }
    if (i === 3) { await $.wait(0.6); kit.act('shake'); papa.look = kit.pos; await $.wait(1.2); kit.look = papa.anchor('headTop', new Vector3()).applyMatrix4(papa.group.matrixWorld); kit.happy = 1; }
    if (i === 4) { pw.o.speed = 2.6; kw.o.speed = 2.7; kw.tail(pw, 1.2); let t = 0; $.ticker((dt) => { t += dt; if (t > 0.6 && kit.speed > 0.4) { t = 0; this.fx.emit({ at: kit.toWorld(kit.anchor('nose', new Vector3())), n: 2, kind: 'puff', color: '#ffffff', size: 0.07, alpha: 0.5, vy: 0.4, spread: 0.2, life: 0.6, grow: 1.5 }); } }); for (const id of ['t6', 't7', 'heart']) { pw.go(r.get(id), { at: { x: 0.4, z: 0.3 } }); await $.until(() => !pw.busy, 6); await $.wait(0.5); } }
    if (i === 5) { kw.o.speed = 3.2; await $.wait(0.5); kw.go(r.get('t7'), { at: { x: 0.2, z: 0.35 } }); await $.until(() => !kw.busy, 5); this.fx.burst('stars', kit.pos.clone().setY(kit.pos.y + 0.4), 1); await $.tween(1, (k) => { kit.k.size = kit.size = lerp(0.78, 0.9, k); }, ease.outBack); this.hold(0, false, false, true); kw.go(r.get('heart'), { at: { x: 0, z: 0.4 } }); }
    if (i === 6) { kw.o.speed = 4; papa.look = kit.pos; this.art.forEach((c, k) => $.spawn(async () => { await $.wait([2.6, 1.7, 0.5, 1.0, 2.1][k]); c.draw(1.8); c.win.doll.cheer(); this.fx.burst('stars', c.win.mid, 0.8); })); for (const id of ['old', 'berry', 'pear', 't8']) { kw.go(r.get(id), { at: { x: 0, z: 0.4 } }); await $.until(() => !kw.busy, 5); } await $.wait(1); kw.go(r.get('pear'), { at: { x: 0, z: 0.4 } }); }
  }
}
