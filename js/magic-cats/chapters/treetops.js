// Magic cats — chapter 2, "Nobody knows where the cats live." You are Papa cat. By night you learn to run and leap along the
// treetops; dawn shows how many trees this town has; then three sprouts grow under your paws, a house unfolds beside them, and
// the first tale is delivered at its window.

import { Chapter, Vector3 } from './chapter.js';
import { deliver } from './deliver.js';
import { Street } from '../sets/street.js';
import { House } from '../world/house.js';
import { Tree } from '../world/tree.js';
import { Cat } from '../actors/cat.js';
import { Doll } from '../actors/doll.js';
import { Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';

import { taleById } from '../tales.js';
import { UI } from '../story.js';
import { lerp, clamp01, ease } from '../util.js';

const T = {
  grow: { en: 'Stand on the sprout and hold: purr, and it grows', de: 'Stell dich auf den Keimling und halte: Schnurre, dann wächst er', ru: 'Встань на росток и держи: мурлычь, и он вырастет' },
  hop: { en: 'Down to the next sprout', de: 'Hinunter zum nächsten Keimling', ru: 'Вниз, к следующему ростку' },
  bring: { en: 'Somebody is waiting at the window', de: 'Am Fenster wartet jemand', ru: 'У окна кто-то ждёт' },
  on: { en: 'On along the treetops', de: 'Weiter über die Wipfel', ru: 'Дальше по вершинам' }
};

export default class Treetops extends Chapter {
  async build() {
    this.sky.set('moonlight'); this.sky.shadowSize = 13; const s = this.street = this.add(new Street({ show: this, from: -12, to: 34, turns: true, right: 40, deep: true })); const road = this.road = s.road;
    // the empty plot at the end of the street: three sprouts where a house is going to be
    this.plot = [[36.0, 0.1, 3.5, 1.55, 'fresh', 'heart'], [39.5, 0.3, 3.9, 1.65, 'leaf', 'blossom'], [43.0, 0.0, 3.6, 1.55, 'fresh', 'pear']].map((q, i) => { const t = new Tree({ x: q[0], z: q[1], h: q[2], r: q[3], colors: q[4], fruit: q[5], seed: 60 + i, tier: this.tier }); t.grow = 0.1; this.scene.add(t.group); s.things.push(t); const p = road.add('new' + i, { tree: t }); return { t, p, k: 0 }; }); road.link('t14', 'new0'); road.link('new0', 'new1'); road.link('new1', 'new2');
    this.house = new House({ x: 40.6, z: -3.0, w: 5, h: 7.3, d: 3, wall: '#ffc6a0', roof: { kind: 'side', h: 2, color: '#4f8f7a' }, rows: [{ y: 1.0, n: 2, w: 1.15, h: 1.35, box: true }, { y: 3.05, n: 2, w: 1.15, h: 1.35 }, { y: 5.25, n: 2, w: 1.3, h: 1.45 }], lit: [0, 0, 0, 0, 0, 0], chimney: 1.4, seed: 51, door: { x: 0, color: '#c9473c' } }); this.scene.add(this.house.group); this.house.group.updateMatrixWorld(); this.win = s._kid({ id: 'new' }, this.house, 5, 'blond'); this.win.doll.group.visible = false; this.house.pop(0);
    this.fam = [['mama', 38.0, 1.5, 0.5], ['papa', 42.0, 1.8, -0.4], ['blond', 40.9, 2.3, -0.2]].map(([k, x, z, y]) => { const d = this.add(new Doll(k)); d.place(x, 0, z, y); return d; });
    this.papa = this.add(new Cat('papa', { seed: 2 })); this.b = new Bundle({ r: 0.17, sky: this.sky }); this.papa.mouthNode.add(this.b.group); this.tickers((dt) => this.b.update(dt)); this.steps = 0;
    const c = this.papa, a = this.audio; this.w = new Walker(c, road, road.get('heart'), { on: (k, d) => { const pan = 0; if (k === 'leap') { a.sfx.hop(pan); a.playerNote({ vel: 0.5 }); } else if (k === 'land') { a.sfx.land(pan); if (d.on.tree) this.fx.burst('leaves', c.pos, 1); this.landed = d.on; } else if (k === 'step') a.sfx.step(pan); else if (k === 'edge') { a.sfx.mrrp(false, pan); c.act('ears'); } } }); this.tickers((dt) => this.w.update(dt)); this.w.set(road.get('heart'), 0.1, 0.45, -0.5); c.mode = 'curl';
    this.eye = new Vector3(); this.at = () => this.eye.set(c.pos.x, c.pos.y > 2.6 ? lerp(c.pos.y, 4.6, 0.35) + 0.55 : lerp(1.25, 4.4, clamp01(c.pos.y / 2.6)), 0);
    this.run3 = { at: this.at, w: 8.6, h: 5.0, pitch: 0.13, yaw: 0.1, fov: 32 }; this.cam.cut({ at: [c.pos.x - 0.6, 12.2, 0], w: 6, h: 6.4, pitch: -0.52, yaw: 0.52, fov: 32 });      // straight at the moon (sky.js: dir), then down to the tree this.cam.farBlur = 0.7;
    for (const w of s.win) this.toy(w.mid, 0.8, () => { s.wake(w, true); a.sfx.chime(3); });
    for (const id in s.trees) { const t = s.trees[id]; if (t.owl) this.toy(() => t.group.localToWorld(new Vector3(0, t.H * 0.4, 1)), 0.7, () => a.sfx.owl()); }
  }
  // children who are awake look out as he passes
  passing() { const x = this.papa.pos.x; for (const w of this.street.win) if (!w.seen && w.id !== 'new' && Math.abs(w.at.x - x) < 2.6) { w.seen = true; this.street.wake(w, true); this.audio.sfx.twinkle(); } }
  async run() {
    const s = this.street, c = this.papa, W = this.w, a = this.audio, road = this.road; a.play('treetops'); a.ambience('night'); a.setIntensity(0.4); s.watch(c.pos);
    // the moon, then down to a tree where somebody is asleep
    this.say(0); this.cam.move({ at: [c.pos.x + 0.3, c.pos.y + 0.6, 0], w: 5.2, h: 3.2, pitch: 0.12, yaw: 0.12, fov: 30 }, 5.2); await this.wait(5.4);
    c.mode = 'sit'; c.act('yawn'); a.sfx.yawn(); await this.wait(2.0); c.mode = 'stand'; c.act('stretch'); await this.wait(1.9);
    const touch = this.host.touch; this.cam.follow(this.run3, { soft: 0.4, lead: 0.45, in: 1.4 }); a.setIntensity(0.75); await this.ask({ kind: 'go', walker: W, to: road.get('old'), text: touch ? UI.move : UI.moveKeys, after: 0 });
    this.tickers(() => this.passing()); this.say(1, { wait: false }); a.setIntensity(1);
    await this.ask({ kind: 'go', walker: W, to: road.get('pear'), text: T.on, after: 6, paw: 6 }); await this.ask({ kind: 'go', walker: W, to: road.get('t10'), text: T.on, after: 6, paw: 6 });
    // dawn: the whole town, and nothing but trees
    W.frozen = true; W.stop(); c.speed = 0; c.mode = 'sit'; this.toys = []; this.sky.to('dawn', 4.5); a.ambience('dusk'); a.setIntensity(0.55); this.cam.move({ at: [15, 2.6, -9], w: this.cam.vh > this.cam.vw ? 26 : 38, h: 20, pitch: 0.42, yaw: 0.22, fov: 38 }, 4.6); this.tween(4.5, (k) => { s.turn(k * 0.55); s.front.group.visible = k > 0.3; }); await this.wait(1.8); await this.say(2); for (const w of s.win) if (w.id !== 'new' && w.lit) { w.lit = 0; w.waiting = false; }
    this.sky.to('yellow', 3.2); this.tween(3.2, (k) => { s.turn(0.55 + 0.45 * k); s.front.group.visible = k < 0.12; }); a.ambience('day'); this.b.warm = 0.35; a.play('kitten'); a.setIntensity(0.8);
    // the empty plot
    W.frozen = false; this.cam.follow(this.run3, { soft: 0.45, lead: 0.4, in: 2.2 }); this.say(3, { wait: false }); for (const d of this.fam) { d.look = c.pos; d.mood = 'happy'; } await this.ask({ kind: 'go', walker: W, to: road.get('t14'), text: T.on, after: 4, paw: 4 });
    for (let i = 0; i < 3; i++) { const q = this.plot[i], sx = q.t.group.position.x; this.cam.follow({ at: () => this.eye.set(lerp(c.pos.x, sx, 0.5), 2.35, 0), w: 7.6, h: 6.4, pitch: 0.12, yaw: 0.08, fov: 33 }, { soft: 0.4, lead: 0, in: 1.2 }); await this.ask({ kind: 'go', walker: W, to: q.p, spot: { x: 0, z: 0.1 }, text: i ? T.hop : T.hop, after: 1.2 }); await this.growTree(q, i); }
    // a house unfolds
    W.frozen = true; W.stop(); c.look = this.house.group.position.clone().setY(5); this.cam.move({ at: [40.2, 4.4, -1], w: 12, h: 8.4, pitch: 0.04, yaw: 0.06, fov: 34 }, 1.6); await this.wait(1.2); a.sfx.paper(); a.sfx.whoosh(0.7); await this.tween(1.7, (k) => this.house.pop(k), ease.linear); a.sfx.thump(); this.cam.shake(1); this.fx.burst('dust', { x: 38.4, y: 0.4, z: -2.6 }, 2); this.fx.burst('dust', { x: 42.8, y: 0.4, z: -2.6 }, 2); a.sfx.fanfare(); for (const d of this.fam) d.cheer(); await this.wait(1.3);
    // they move in, and evening comes: a house still needs one thing
    this.say(4, { wait: false }); this.sky.to('dusk', 3); this.tween(3, (k) => s.turn(1 - 0.6 * k)); this.fam.forEach((d, i) => this.spawn(async () => { const x0 = d.pos.x, z0 = d.pos.z; await this.wait(i * 0.4); d.look = null; d.speed = 0.9; await this.tween(1.7, (k) => { d.pos.x = lerp(x0, 40.6, k); d.pos.z = lerp(z0, -2.5, k); d.yaw = Math.atan2(40.6 - x0, -2.5 - z0); }, ease.linear); d.group.visible = false; })); await this.wait(3.2);
    this.sky.to('night', 3); this.tween(3, (k) => s.turn(0.4 * (1 - k))); a.ambience('night'); a.play('treetops'); a.setIntensity(0.6); this.b.warm = 1; await this.wait(1.6); this.win.doll.group.visible = true; s.win.push(this.win); s.wake(this.win, true); a.sfx.chime(4); const wp = road.add('win-new', { x: this.win.at.x, y: this.win.at.y, z: this.win.at.z, r: this.win.rx, rz: 0.15, window: this.win }); road.link(wp, this.plot[2].p, { cost: 0.1 }); road.link(wp, this.plot[1].p, { cost: 0.1 }); await this.wait(0.8);
    c.look = null; W.frozen = false; this.cam.follow(Object.assign({}, this.run3, { w: 9.4, h: 5.8 }), { soft: 0.5, lead: 0.2, in: 1.2 }); this.win.doll.look = c.pos; await this.ask({ kind: 'go', walker: W, to: wp, spot: this.win.spot, face: this.win.face, r: 0.7, text: T.bring, after: 0.4 }); W.frozen = true; W.stop(); c.mode = 'sit'; await this.tween(0.35, () => { c.yaw += (this.win.face - c.yaw) * 0.2; });
    await deliver(this, { cat: c, win: this.win, bundle: this.b, tale: taleById('hut') }); await this.wait(1.6);
  }
  async growTree(q, i) {
    const c = this.papa, W = this.w, a = this.audio, t = q.t; W.frozen = true; c.speed = 0; c.mode = 'sit'; const purr = a.loop('purr'); let n = -1; this.cam.follow({ at: () => this.eye.set(c.pos.x, Math.max(1.35, c.pos.y * 0.72 + 1.0), 0), w: 7.4, h: 5.6, pitch: 0.1, yaw: 0.06, fov: 32 }, { soft: 0.35, lead: 0, in: 0.9 });
    const place = () => { q.p.world(0, 0.1, c.pos); W.l.set(0, 0, 0.1); }; this.tickers(() => { if (W.perch === q.p && W.frozen && !q.done) place(); });
    await this.ask({ kind: 'hold', at: () => this.eye.copy(c.pos).setY(c.pos.y + 0.35), r: 0.9, sec: 2.1, keep: true, text: T.grow, after: 0.2, paw: 0.6, on: (k, on) => { t.grow = Math.max(t.grow, 0.1 + 0.9 * ease.outCubic(k)); c.happy = on ? 1 : 0.3; purr.set(on ? 1 : 0, k); const m = Math.floor(k * 9); if (m > n) { n = m; a.scaleNote(m, { vel: 0.45 }); this.fx.burst('leaves', c.pos, 0.8); t.hit(c.pos, 0.5); } } });
    purr.stop(); t.grow = 1; await this.wait(0.15); q.done = true; t.hit(c.pos, 2.2); this.fx.burst('petals', c.pos, 1.2); a.sfx.bell(); c.happy = 0; for (const d of this.fam) { d.cheer(); d.look = c.pos; } if (i > 0 || true) { const p = i ? this.plot[i - 1].t : this.street.trees.t14; p.hit(p.group.localToWorld(new Vector3(p.R * 0.8, p.H + 0.6, 0)), 1.2); } W.set(q.p, 0, 0.1); W.frozen = false; this.cam.follow(this.run3, { soft: 0.45, lead: 0.35, in: 1 }); await this.wait(0.35);
  }
}
