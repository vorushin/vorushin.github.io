// Magic cats — the first and the last page: the town of the cover on a warm evening, the cats at home on the old tree; and the same
// town much later, the windows dark, the cats asleep, and tonight's tale drawn in the sky over the roofs.

import { Spread } from './spread.js';
import { Street } from '../sets/street.js';
import { Cat } from '../actors/cat.js';
import { Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { Chalk } from '../world/fx.js';
import { taleForTonight } from '../tales.js';
import { Vector3 } from '../engine/show.js';

export default class Town extends Spread {
  async build() {
    this.sky.set('moonlight'); this.sky.shadowSize = 15; const s = this.street = this.add(new Street({ show: this, from: -11, to: 13 })), road = this.road = s.road; this.papa = this.add(new Cat('papa', { seed: 2 })); this.kit = this.add(new Cat('kitten', { seed: 5 })); const on = (c, k) => (e) => { if (e === 'land') this.fx.burst('leaves', c.pos, k); };
    this.pw = new Walker(this.papa, road, road.get('old'), { on: on(this.papa, 0.9) }); this.kw = new Walker(this.kit, road, road.get('old'), { on: on(this.kit, 0.5), speed: 3.2 }); this.tickers((dt) => { this.pw.update(dt); this.kw.update(dt); }); this.b = new Bundle({ r: 0.17, sky: this.sky }); this.scene.add(this.b.group); this.tickers((dt) => this.b.update(dt));
    this.tale = this.add(new Chalk(taleForTonight().art, { size: 2.3, width: 0.022, at: new Vector3(-13, 13.2, -8), face: this.cam.cam, glow: 0.8, drift: 0.025 })); this.cam.sway = 2.2; this.cam.parallax = 0.1; this.cam.nearBlur = 0.5; this.cam.front = 0.2;
  }
  shots() { const up = this.cam.vh > this.cam.vw; return [up ? { at: [0.4, 4.6, 0], w: 8, h: 6.6, pitch: 0.03, yaw: 0.08, fov: 34 } : { at: [1.5, 5.7, 0], w: 13, h: 10.4, pitch: -0.13, yaw: 0.36, fov: 40 }, up ? { at: [0.3, 7.2, 0], w: 9, h: 12, pitch: 0.0, yaw: 0.05, fov: 36, sec: 4 } : { at: [0.8, 7.0, 0], w: 19, h: 12.5, pitch: 0.0, yaw: 0.05, fov: 36, sec: 4 }]; }
  settle(i) {
    const s = this.street, o = this.road.get('old'); for (const w of [this.pw, this.kw]) { w.stop(); w.frozen = false; } this.papa.look = this.kit.look = null; this.papa.act_ = this.kit.act_ = null; this.sky.set(i ? 'night' : 'moonlight'); this.tale.set(0); if (this.cam.vh > this.cam.vw) this.tale.group.position.set(0.2, 15.4, -8); else this.tale.group.position.set(-13, 13.2, -8);
    if (!i) { this.pw.set(o, 0.55, 0.35, -0.35); this.kw.set(o, -0.45, 0.5, -0.4); this.papa.mode = this.kit.mode = 'sit'; this.pw.sit = this.kw.sit = true; this.b.group.visible = true; this.b.warm = 1; o.world(1.42, 0.5, this.b.group.position); this.b.group.position.y += 0.16; for (const w of s.win) { w.lit = w.k = 0; w.house.light(w.i, 0); w.doll.mood = 'sleep'; } s.wake(s.window('blue'), true); }
    else { this.pw.set(o, 0.25, 0.35, 0.2); this.kw.set(o, -0.35, 0.62, 0.5); this.papa.mode = this.kit.mode = 'curl'; this.b.warm = 0; this.b.group.visible = false; for (const w of s.win) s.wake(w, true); }
  }
  async act(i, $) {
    const s = this.street, road = this.road; if (!i) { s.watch(this.papa.pos); const ids = ['berry', 'pear', 'berry', 'old', 'heart', 'old']; let k = 0; for (;;) { await $.wait(6 + Math.random() * 4); const r = Math.random(); if (r < 0.45) this.kw.go(road.get(ids[k++ % ids.length]), { at: { x: (Math.random() - 0.5), z: 0.45 } }); else if (r < 0.7) this.papa.act('yawn'); else this.kit.act(['stretch', 'shake'][Math.floor(Math.random() * 2)]); } }
    // one window after another goes dark; then the sky draws tonight's tale
    await $.wait(1.4); for (const w of s.win.slice().sort((a, b) => Math.sin(a.at.x * 9) - Math.sin(b.at.x * 9))) { w.lit = 0; w.doll.mood = 'sleep'; await $.wait(0.75); } this.tale.draw(4); this.audio.sfx.chalk(1.5);
  }
}
