// Magic cats — the title: the town of the cover on a warm night. The cats are at home on the old tree; every window, every tree and
// the moon answer a touch, and the tales that have been delivered hang in the sky.

import { Chapter, Vector3 } from './chapter.js';
import { Street } from '../sets/street.js';
import { Cat } from '../actors/cat.js';
import { Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { Chalk } from '../world/fx.js';
import { taleById } from '../tales.js';
import { rng } from '../util.js';

export default class Title extends Chapter {
  async build() {
    this.sky.set('moonlight'); this.sky.shadowSize = 15; const s = this.street = this.add(new Street({ show: this, from: -11, to: 13 }));
    const road = s.road, on = (cat, k) => (kind, d) => { if (kind === 'land') { this.audio.sfx.land(0, k); this.fx.burst('leaves', cat.pos, k ? 0.5 : 0.9); } };
    this.papa = this.add(new Cat('papa', { seed: 2 })); this.kit = this.add(new Cat('kitten', { seed: 5 })); this.pw = new Walker(this.papa, road, road.get('old'), { on: on(this.papa) }); this.kw = new Walker(this.kit, road, road.get('old'), { on: on(this.kit, 1), speed: 3.2 }); this.pw.set(road.get('old'), 0.55, 0.35, -0.35); this.kw.set(road.get('old'), -0.45, 0.5, -0.4); this.papa.mode = 'sit'; this.kit.mode = 'sit'; this.tickers((dt) => { this.pw.update(dt); this.kw.update(dt); });
    this.b = new Bundle({ r: 0.17, sky: this.sky }); this.pw.perch.world(1.42, 0.5, this.b.group.position); this.b.group.position.y += 0.16; this.scene.add(this.b.group); this.tickers((dt) => this.b.update(dt));
    this.wide = () => { const up = this.cam.vh > this.cam.vw; return up ? { at: [0.4, 4.5, 0], w: 8.2, h: 8.4, pitch: 0.03, yaw: 0.08, fov: 34 } : { at: [1.5, 5.7, 0], w: 13, h: 10.4, pitch: -0.13, yaw: 0.36, fov: 40 }; }; this.cam.cut(this.wide()); this.cam.sway = 2.4; this.cam.parallax = 0.09; this.cam.farBlur = 0.8; this.cam.nearBlur = 0.5; this.cam.front = 0.2;
    for (const w of s.win) { this.toy(w.mid, 0.8, () => { s.wake(w, !w.lit); this.audio.sfx[w.lit ? 'chime' : 'tick'](3); if (w.lit) this.fx.burst('stars', w.mid, 0.6); }); } s.wake(s.window('blue'), true); s.window('blue').doll.waveT = 0;
    for (const id in s.trees) { const t = s.trees[id]; this.toy(() => t.group.localToWorld(new Vector3(0, t.H, 0)), t.R * 0.8, () => { t.hit(t.group.localToWorld(new Vector3(0.5, t.H, 0.6)), 2.4); this.fx.burst('leaves', t.group.localToWorld(new Vector3(0, t.H + t.R * 0.6, 0.8)), 1.4); this.audio.sfx.rustle(); if (t.owl) this.audio.sfx.owl(); }); }
    const purr = (c, k) => () => { c.happy = 1; c.act('blink'); this.audio.sfx.purr(1.4); this.audio.sfx.mrrp(k); this.fx.burst('hearts', c.pos.clone().setY(c.pos.y + 0.9)); this.wait(2.5).then(() => { c.happy = 0; }).catch(() => {}); }; this.toy(() => this.papa.pos.clone().setY(this.papa.pos.y + 0.45), 0.6, purr(this.papa)); this.toy(() => this.kit.pos.clone().setY(this.kit.pos.y + 0.3), 0.45, purr(this.kit, true));
    // the sky of tales
    const kept = (this.host.save ? this.host.save.tales : []).slice(-12), r = rng(5), slots = [[-7.4, 10.6], [7.6, 11.4], [-3.4, 12.6], [3.4, 12.9], [-10.6, 13.2], [11.2, 9.6], [0.2, 15.2], [-6.6, 15.8], [6.8, 15.0], [-12.4, 9.2], [12.8, 13.6], [-1.6, 10.4]];
    kept.forEach((id, i) => { const c = new Chalk(taleById(id).art, { size: 0.95 + r() * 0.3, width: 0.03, at: new Vector3(slots[i][0], slots[i][1], -9), face: this.cam.cam, glow: 0.35, drift: 0.03 }); this.add(c); this.wait(0.8 + i * 0.5).then(() => c.draw(2.6)).catch(() => {}); this.toy(() => c.group.position, 1.2, () => { c.set(0); c.draw(1.8); this.audio.sfx.chalk(0.8); this.audio.sfx.twinkle(); }); });
  }
  // the tree the player has made up in the garden of tales (chapter 9) grows in the town from then on
  async plant(data) {
    const { DreamTree, INKS } = await import('../sets/quill.js'); if (this.dead) return; const up = this.cam.vh > this.cam.vw, t = this.dream = new DreamTree({ x: up ? 3.0 : -3.1, y: -0.04, z: up ? 3.4 : 2.5, data, inks: Object.assign({}, INKS, { uShine: { value: 0.62 } }) }), s = up ? 0.38 : 0.56; t.group.scale.setScalar(s); t.group.rotation.y = up ? 0.1 : 0.3; this.scene.add(t.group); this.tickers((dt) => t.update(dt));
    const top = new Vector3(), mid = () => top.copy(t.group.position).setY(1.9 * s * 1.3); this.toy(mid, 1.1, () => { t.hit(0.8); this.fx.burst('stars', mid(), 1); this.audio.sfx.chime(5); }); this.tickers((dt) => { if (Math.random() < dt * 1.6) this.fx.one({ at: mid(), jit: 0.9, kind: 'spark', color: '#eaf6ff', glow: 1.2, size: 0.04, vy: 0.12, spread: 0.15, life: 2.2 }); });
  }
  resize(w, h) { super.resize(w, h); if (this.wide) this.cam.cut(this.wide()); }
  async run() {
    if (this.host.save && this.host.save.tree) this.plant(this.host.save.tree).catch((e) => console.warn(e));
    const s = this.street, road = s.road, ids = ['old', 'berry', 'pear', 'berry', 'old', 'heart']; let k = 0; s.watch(this.papa.pos);
    for (;;) { // the cats go about their evening
      await this.wait(7 + Math.random() * 5); const who = Math.random(); if (who < 0.4) { k = (k + 1) % ids.length; const p = road.get(ids[k]); this.kw.go(p, { at: { x: (Math.random() - 0.5) * 1.1, z: 0.4 } }); await this.wait(4); if (Math.random() < 0.5) this.kit.look = this.papa.pos; }
      else if (who < 0.6) this.papa.act('yawn'); else if (who < 0.8) this.kit.act(['stretch', 'shake', 'meow'][Math.floor(Math.random() * 3)]); else this.papa.act('groom');
    }
  }
}
