// Magic cats — the spread of "Nobody knows where the cats live": the night street, the treetop road, all the trees of the town from above, a
// new plot where trees grow first and a house unfolds after them, and the light that goes on in its window.

import { Spread } from './spread.js';
import { Street } from '../sets/street.js';
import { House } from '../world/house.js';
import { Tree } from '../world/tree.js';
import { Cat } from '../actors/cat.js';
import { Doll } from '../actors/doll.js';
import { Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { Vector3 } from '../engine/show.js';
import { lerp, ease } from '../util.js';

export default class Treetops extends Spread {
  async build() {
    this.sky.set('moonlight'); this.sky.shadowSize = 14; const s = this.street = this.add(new Street({ show: this, from: -9, to: 18.5, turns: true, right: 40, deep: true })); this.road = s.road;
    // the plot: three young trees and a house that is not there yet
    this.young = [[21.4, 0.1, 3.5, 1.55, 'fresh', 'heart'], [24.9, 0.3, 3.9, 1.65, 'leaf', 'blossom'], [28.4, 0, 3.6, 1.55, 'fresh', 'pear']].map((q, i) => { const t = new Tree({ x: q[0], z: q[1], h: q[2], r: q[3], colors: q[4], fruit: q[5], seed: 60 + i, tier: this.tier }); this.scene.add(t.group); s.things.push(t); this.road.add('new' + i, { tree: t }); return t; }); this.road.chain('t10', 'new0', 'new1', 'new2');
    this.house = new House({ x: 25.8, z: -3.0, w: 5, h: 7.3, d: 3, wall: '#ffc6a0', roof: { kind: 'side', h: 2, color: '#4f8f7a' }, rows: [{ y: 1.0, n: 2, w: 1.15, h: 1.35, box: true }, { y: 3.05, n: 2, w: 1.15, h: 1.35 }, { y: 5.25, n: 2, w: 1.3, h: 1.45 }], lit: [0, 0, 0, 0, 0, 0], chimney: 1.4, seed: 51, door: { x: 0, color: '#c9473c' } }); this.scene.add(this.house.group); this.house.group.updateMatrixWorld(); this.win = s._kid({ id: 'new' }, this.house, 5, 'blond');
    this.fam = [['mama', 23.2, 1.7, 0.5], ['papa', 27.0, 1.9, -0.4]].map(([k, x, z, y]) => { const d = this.add(new Doll(k)); d.place(x, 0, z, y); return d; });
    this.papa = this.add(new Cat('papa', { seed: 2 })); this.b = new Bundle({ r: 0.17, sky: this.sky }); this.papa.mouthNode.add(this.b.group); this.w = new Walker(this.papa, this.road, this.road.get('heart'), { on: (k, d) => { if (k === 'land' && d.on.tree) this.fx.burst('leaves', this.papa.pos, 1); } }); this.tickers((dt) => { this.b.update(dt); this.w.update(dt); });
    this.eye = new Vector3(); s.watch(this.papa.pos); s.wake(s.window('blue'), true);
  }
  shots() {
    const c = this.papa, up = this.cam.vh > this.cam.vw, near = () => this.eye.set(c.pos.x + 0.4, lerp(c.pos.y, 4.6, 0.3) + 0.5, 0);
    return [{ at: [-1.4, 6.0, 0], w: up ? 5.6 : 7.2, h: 4.4, pitch: 0.1, yaw: 0.14, fov: 32 }, { at: near, w: up ? 6 : 8, h: 4.8, pitch: 0.13, yaw: 0.1, fov: 32 }, { at: [5, 2.2, -9], w: up ? 20 : 30, h: 19, pitch: 0.44, yaw: 0.26, fov: 38, sec: 3.4 }, { at: [24.9, 3.6, -0.6], w: up ? 9 : 11.5, h: 8, pitch: 0.06, yaw: 0.05, fov: 34, sec: 3 }, { at: [26.4, 5.3, -1.4], w: up ? 5.6 : 6.6, h: 5, pitch: 0.08, yaw: 0.16, fov: 32 }];
  }
  // day: 0 night … 1 the yellow page; grown: how far the plot has come
  hour(sky, day, sec) { if (sec) this.sky.to(sky, sec); else this.sky.set(sky); this.day = day; this.street.turn(day); this.b.warm = day > 0.5 ? 0.35 : 1; }
  settle(i) {
    const s = this.street, r = this.road, w = this.w, c = this.papa; w.frozen = false; c.look = null; c.act_ = null; c.mode = 'stand';
    const at = [['old', 0.35, 0.4, -0.35], ['old', 0.35, 0.4, 0], ['t8', 0, 0.3, 0], ['new0', 0, 0.2, 0], ['new2', -0.2, 0.2, Math.PI]][i]; if (w.perch !== r.get(at[0]) || w.air) w.set(r.get(at[0]), at[1], at[2], at[3]); w.stop();
    this.hour(['moonlight', 'moonlight', 'moonlight', 'yellow', 'dusk'][i], [0, 0, 0, 1, 0.3][i]);
    s.front.group.visible = false; const g = i > 3 ? 1 : 0.1; this.young.forEach((t, k) => { t.grow = i === 3 && k === 0 ? 1 : g; }); if (i === 3) this.young[0].grow = 1; this.house.pop(i > 3 ? 1 : 0); this.win.doll.group.visible = i > 3; s.wake(this.win, false); this.fam.forEach((d) => { d.group.visible = i === 3; d.look = c.pos; }); if (i === 0) c.mode = 'sit';
  }
  async act(i, $) {
    const c = this.papa, w = this.w, r = this.road, s = this.street;
    if (i === 0) { await $.wait(1.2); c.act('yawn'); await $.wait(2.4); c.look = this.sky.orb.position; }
    if (i === 1) { for (const id of ['berry', 'pear', 't8']) { w.go(r.get(id), { at: { x: 0.1, z: 0.3 } }); await $.until(() => !w.busy, 6); s.win.forEach((q) => { if (q !== this.win && Math.abs(q.at.x - c.pos.x) < 3) s.wake(q, true); }); } }
    if (i === 2) { this.sky.to('dawn', 4.5); await $.tween(4.5, (k) => { s.turn(k * 0.5); s.front.group.visible = k > 0.22; }); }
    if (i === 3) { await $.wait(1.3); for (let k = 1; k < 3; k++) { const t = this.young[k]; this.fam.forEach((d) => d.cheer()); await $.tween(1.5, (u) => { t.grow = 0.1 + 0.9 * u; }, ease.outCubic); this.fx.burst('petals', { x: t.group.position.x, y: t.H + 1, z: 1 }, 1); w.go(r.get('new' + k), { at: { x: 0, z: 0.2 } }); await $.wait(0.5); } await $.tween(1.6, (k) => this.house.pop(k), ease.linear); this.cam.shake(0.8); this.fx.burst('dust', { x: 23.6, y: 0.4, z: -2.6 }, 2); this.fx.burst('dust', { x: 28, y: 0.4, z: -2.6 }, 2); }
    if (i === 4) { this.sky.to('night', 2.6); $.tween(2.6, (k) => s.turn(0.3 * (1 - k))).catch(() => {}); await $.wait(1.6); s.wake(this.win, true); this.b.warm = 1; c.look = this.win.doll.headAt(new Vector3()); this.win.doll.look = c.pos; await $.wait(0.8); this.win.doll.cheer(); }
  }
}
