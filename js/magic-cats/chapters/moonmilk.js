// Magic cats — chapter 4, "Everyone is glad when the cats come". You are the girl's hands, a brave mouse, and the moon. Papa cat is stroked;
// a mouse and a bird find out that he is far too polite to eat anybody; saucers are carried out into the garden; the clouds of
// wool are pushed off the moon; and then her light is poured, saucer by saucer, wherever the finger leads it. Before
// sunrise the full saucers fly home behind the girl into the dark room, in the evening one stands on the sill, and the kitten gets there first.

import { Chapter, Vector3, where } from './chapter.js';
import { deliver } from './deliver.js';
import { Cottage, DOOR, FLOOR } from '../sets/cottage.js';
import { Dish, Rings } from '../sets/moonbeam.js';
import { Rose, Mouse, Stroll, Bottle, MilkDrop } from '../sets/cottage-folk.js';
import { Cat } from '../actors/cat.js';
import { Bird } from '../actors/bird.js';
import { Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { taleById } from '../tales.js';
import { lerp, clamp, clamp01, ease, smooth } from '../util.js';

const T = {                                                    // (short: on a phone they stand between two buttons)
  stroke: { en: 'Stroke the cat: hold a finger on him', de: 'Streichle ihn: Finger drauf und halten', ru: 'Погладь кота: держи на нём палец' },
  mouse: { en: 'Be the mouse! Run to the cat', de: 'Sei die Maus! Lauf zum Kater', ru: 'Ты мышка! Беги к коту' },
  set: { en: 'Walk to the shining rings', de: 'Lauf zu den leuchtenden Ringen', ru: 'Иди к светящимся колечкам' },
  wool: { en: 'Push the woolly clouds off the moon', de: 'Schieb die Wollwolken vom Mond', ru: 'Отодвинь шерстяные облака от луны' },
  pour: { en: 'Lead the moonlight with your finger', de: 'Führe das Mondlicht mit dem Finger', ru: 'Веди лунный свет пальцем' },
  pourKeys: { en: 'Lead the moonlight: arrows or mouse', de: 'Führe das Mondlicht: Pfeile oder Maus', ru: 'Веди лунный свет: стрелки или мышка' },
  blue: { en: 'One more: the blue bowl in the window', de: 'Noch eins: das blaue im Fenster', ru: 'И ещё одно: голубое блюдце в окне' },
  gather: { en: 'Walk past them, and they will follow', de: 'Geh vorbei, dann kommen sie mit', ru: 'Пройди мимо, и они полетят следом' },
  dark: { en: 'Now lead them into the dark room', de: 'Jetzt ab in die dunkle Kammer', ru: 'А теперь веди их в тёмную комнату' },
  sill: { en: 'Carry the saucer to the windowsill', de: 'Trag das Schälchen aufs Fensterbrett', ru: 'Перенеси блюдечко на подоконник' },
  roof: { en: 'Papa cat is coming over the roof', de: 'Papa Kater kommt übers Dach', ru: 'По крыше идёт папа-кот' },
  down: { en: 'Down to the window', de: 'Hinunter zum Fenster', ru: 'Вниз, к окну' },
  lap: { en: 'Tap the kitten: lap, lap, lap', de: 'Tippe das Kätzchen an: schlapp, schlapp', ru: 'Нажимай на котёнка: лак, лак, лак' },
  rest: { en: 'The rest is for Papa: hold', de: 'Der Rest ist für Papa: gedrückt halten', ru: 'Остальное папе: подержи его' }
};
const V = (x, y, z) => new Vector3(x, y, z), A = V(0, 0, 0), B = V(0, 0, 0), SPOT = V(0, 0, 0), PLACES = ['stump', 'table', 'step', 'grass', 'swing'];

// ── pictures ── each for a wide, an upright and a very flat screen; m: where the moon hangs in it (x, y, radius in screen heights)
const SHOTS = {
  sky: [{ at: [-1.6, 8.0, -1], w: 9, h: 6, pitch: -0.05, yaw: 0.03, fov: 32, m: [0.5, 0.4, 0.2] }, { at: [-1.2, 8.4, -1], w: 5.4, h: 6, pitch: -0.05, yaw: 0.03, fov: 34, m: [0.17, 0.34, 0.13] }, { at: [-1.6, 7.4, -1], w: 13, h: 4.6, pitch: -0.05, yaw: 0.03, fov: 32, m: [0.75, 0.42, 0.27] }],
  paint: [{ at: [-0.55, 3.1, 0], w: 9.8, h: 7.2, pitch: 0.1, yaw: 0.03, fov: 32, m: [0.33, 0.18, 0.125] }, { at: [-1.2, 3.1, 0], w: 6.6, h: 7.6, pitch: 0.1, yaw: 0.03, fov: 34, m: [0.125, 0.17, 0.078] }, { at: [-0.7, 2.65, 0], w: 15, h: 5.6, pitch: 0.1, yaw: 0.03, fov: 32, m: [0.46, 0.3, 0.19] }],
  window: [{ at: [-1.75, 2.0, 0.1], w: 4.4, h: 2.45, pitch: 0.07, yaw: -0.08, fov: 30, m: [0.12, 0.2, 0.17] }, { at: [-1.78, 2.0, 0.1], w: 3.3, h: 3, pitch: 0.07, yaw: -0.05, fov: 30, m: [0.05, 0.14, 0.1] }, { at: [-1.75, 2.02, 0.1], w: 5, h: 1.9, pitch: 0.07, yaw: -0.08, fov: 30, m: [0.2, 0.3, 0.22] }],
  sill: [{ at: [-1.85, 1.86, 0.2], w: 3.7, h: 1.95, pitch: 0.13, yaw: -0.05, fov: 30, m: [0.1, 0.2, 0.18] }, { at: [-1.84, 1.9, 0.2], w: 3.35, h: 2.7, pitch: 0.13, yaw: -0.04, fov: 30, m: [0.04, 0.13, 0.1] }, { at: [-1.85, 1.84, 0.2], w: 4.4, h: 1.5, pitch: 0.13, yaw: -0.05, fov: 30, m: [0.2, 0.3, 0.24] }],
  mouse: [{ at: [-2.95, 0.4, 0.5], w: 2.5, h: 1.3, pitch: 0.12, yaw: 0.16, fov: 30, m: [0.16, 0.12, 0.17] }, { at: [-2.95, 0.42, 0.5], w: 1.9, h: 1.7, pitch: 0.12, yaw: 0.12, fov: 32, m: [0.05, 0.1, 0.09] }, { at: [-2.95, 0.4, 0.5], w: 3, h: 1.05, pitch: 0.12, yaw: 0.16, fov: 30, m: [0.3, 0.16, 0.2] }],
  lawn: [{ at: [-1.25, 0.72, 1.7], w: 4.9, h: 2.2, pitch: 0.2, yaw: 0.04, fov: 32, m: [0.16, 0.12, 0.15] }, { at: [-1.2, 0.95, 1.7], w: 4.5, h: 3.2, pitch: 0.22, yaw: 0.02, fov: 34, m: [0.07, 0.1, 0.085] }, { at: [-1.25, 0.7, 1.7], w: 6, h: 1.85, pitch: 0.18, yaw: 0.04, fov: 32, m: [0.3, 0.16, 0.2] }],
  walk: [{ at: [-0.5, 1.05, 1.7], w: 6.8, h: 3.3, pitch: 0.21, yaw: 0.02, fov: 34, m: [0.17, 0.13, 0.14] }, { at: [-0.5, 1.1, 1.8], w: 4.2, h: 4.2, pitch: 0.23, yaw: 0.01, fov: 36, m: [0.07, 0.11, 0.085] }, { at: [-0.5, 0.95, 1.7], w: 8.6, h: 2.5, pitch: 0.2, yaw: 0.02, fov: 34, m: [0.3, 0.16, 0.19] }],
  wool: [{ at: [-1.7, 5.4, 0], w: 9, h: 6.4, pitch: 0.0, yaw: 0.02, fov: 34, m: [0.62, 0.38, 0.19] }, { at: [-1.9, 5.2, 0], w: 5.6, h: 7, pitch: 0.0, yaw: 0.02, fov: 36, m: [0.21, 0.36, 0.125] }, { at: [-1.7, 4.8, 0], w: 13, h: 5, pitch: 0.02, yaw: 0.02, fov: 34, m: [0.95, 0.42, 0.25] }],
  pour: [{ at: [-0.1, 1.7, 1.6], w: 10.3, h: 5.2, pitch: 0.21, yaw: 0, fov: 40, m: [0.165, 0.165, 0.122] }, { at: [-1.0, 2.35, 1.7], w: 5.3, h: 6.2, pitch: 0.19, yaw: 0, fov: 44, m: [0.17, 0.16, 0.072] }, { at: [-0.1, 1.35, 1.7], w: 12, h: 3.6, pitch: 0.21, yaw: 0, fov: 38, m: [0.3, 0.2, 0.16] }],
  blue: [{ at: [-2.05, 3.0, 0], w: 7.4, h: 4.9, pitch: 0.08, yaw: -0.03, fov: 32, m: [0.2, 0.2, 0.145] }, { at: [-1.95, 2.95, 0], w: 5.0, h: 6.2, pitch: 0.08, yaw: -0.02, fov: 34, m: [0.105, 0.18, 0.082] }, { at: [-1.6, 2.6, 0], w: 11, h: 4.1, pitch: 0.08, yaw: -0.02, fov: 32, m: [0.4, 0.28, 0.2] }],
  door: [{ at: [0.72, 1.18, 0], w: 4.2, h: 2.3, pitch: 0.05, yaw: -0.06, fov: 30, m: [0.1, 0.2, 0.12] }, { at: [0.72, 1.25, 0], w: 2.7, h: 2.6, pitch: 0.05, yaw: -0.04, fov: 32, m: [0.02, 0.12, 0.07] }, { at: [0.72, 1.18, 0], w: 5, h: 2.05, pitch: 0.05, yaw: -0.06, fov: 30, m: [0.2, 0.2, 0.16] }],
  roof: [{ at: [-0.1, 5.0, -0.4], w: 8.8, h: 5.2, pitch: 0.05, yaw: 0.05, fov: 32, m: [0.42, 0.3, 0.22] }, { at: [-0.6, 4.8, -0.4], w: 5.6, h: 5.6, pitch: 0.05, yaw: 0.04, fov: 34, m: [0.15, 0.27, 0.13] }, { at: [-0.1, 4.9, -0.4], w: 12, h: 4.7, pitch: 0.05, yaw: 0.05, fov: 32, m: [0.62, 0.4, 0.3] }],
  whale: [{ at: [-1.5, 4.3, 0], w: 8, h: 6.1, pitch: -0.01, yaw: -0.04, fov: 32, m: [0.21, 0.27, 0.13] }, { at: [-1.75, 4.3, 0], w: 4.9, h: 6.6, pitch: -0.01, yaw: -0.02, fov: 34, m: [0.1, 0.2, 0.075] }, { at: [-1.4, 4.1, 0], w: 12, h: 5.6, pitch: -0.01, yaw: -0.02, fov: 32, m: [0.42, 0.32, 0.19] }],
  last: [{ at: [-1.9, 4.0, 0], w: 7.8, h: 6.1, pitch: 0.05, yaw: 0.0, fov: 32, m: [0.2, 0.24, 0.135] }, { at: [-1.85, 3.7, 0], w: 4.9, h: 6.6, pitch: 0.05, yaw: 0.0, fov: 34, m: [0.11, 0.17, 0.078] }, { at: [-1.3, 4.05, 0], w: 12, h: 5.9, pitch: 0.05, yaw: 0.0, fov: 32, m: [0.44, 0.3, 0.19] }]
};

export default class Moonmilk extends Chapter {
  async build() {
    const s = this.set = this.add(new Cottage({ show: this })), a = this.audio; s.hour('milknight'); s.lamp = s.lk = 1; this.sky.shadowSize = 10; this.cam.deep = 0.17; this.cam.nearBlur = 0.6; this.cam.farBlur = 0.8;
    this.rose = new Rose(this, s, { on: (k) => { if (k === 'step') a.sfx.step(); } }); this.rose.place(-1.3, FLOOR, -0.5, -0.12); this.rose.walk.frozen = true; this.girl = this.rose.doll; this.girl.mood = 'happy';
    this.papa = this.add(new Cat('papa', { seed: 2 })); const on = (c, k) => (kind, d) => { if (kind === 'leap') { a.sfx.hop(0); if (!k) a.playerNote({ vel: 0.4 }); } else if (kind === 'land') { a.sfx.land(0, k); if (d.on.tree) this.fx.burst('leaves', c.pos, k ? 0.5 : 1); } else if (kind === 'step') { if (!k) a.sfx.step(0); } else if (kind === 'edge') { a.sfx.mrrp(k, 0); c.act('ears'); } };
    this.w = new Walker(this.papa, s.road, s.road.get('tree'), { on: on(this.papa) }); this.w.set(s.road.get('tree'), -0.6, 0.4, 2.6); this.tickers((dt) => this.w.update(dt));
    // the kitten and the tale come last, but they are made now, behind the curtain
    this.cub = this.add(new Cat('kitten', { seed: 5 })); this.cub.group.visible = false; this.kw = new Walker(this.cub, s.road, s.road.get('old'), { speed: 3.7, on: on(this.cub, true) }); this.kw.frozen = true; this.tickers((dt) => { if (this.cub.group.visible) this.kw.update(dt); }); this.bd = new Bundle({ r: 0.17, sky: this.sky }); this.bd.group.visible = false; this.papa.mouthNode.add(this.bd.group); this.tickers((dt) => { if (this.bd.group.visible) this.bd.update(dt); else this.bd.lamp.want = 0; }); this.drop = new MilkDrop(this, this.cub);
    this.mouse = this.add(new Mouse()); this.mouse.place(s.mouseDoor.x, 0.05, -0.2, -1.3); this.mouse.group.visible = false; this.mw = new Stroll(this.mouse, { speed: 2.9, accel: 13, r: 0.12, along: true, blocks: s.blocks().map((q, i) => (i === 1 ? Object.assign({}, q, { r: 0.12 }) : q)), box: [-4.4, 0.35, 3.0, 4.2], stride: 0.3, on: () => a.sfx.tick() }); this.tickers((dt) => this.mw.update(dt));
    Bird.quality(this.tier);
    this.bird = this.add(new Bird('green', { size: 0.5, seed: 3 })); this.bird.perch(V(1.75, 5.62, 1.9), 2.6);
    this.dishes = PLACES.map((_, i) => { const d = this.add(new Dish({ size: 1.06, seed: i + 1, sky: this.sky })); d.group.visible = false; return d; }); this.blue = this.add(new Dish({ size: 1.02, color: '#58cbdc', line: '#1f8fa8', at: s.spots.dish(), seed: 9, sky: this.sky, indoors: true })); this.bottle = new Bottle(1.35); this.bottle.group.visible = false; this.scene.add(this.bottle.group);
    s.treads([{ who: this.girl, r: 0.5 }, { who: this.papa, r: 0.6 }, { who: this.mouse, r: 0.42 }]); this.rings = this.add(new Rings(PLACES.map((k) => s.spots[k]))); this.tickers(() => { for (const d of this.dishes) if (d.seat) d.pos.copy(d.seat(A)); }); this._toys(); this._folk(); const o = this.shot('sky'); this.cam.cut(o); this.hang('sky');
  }
  resize(w, h) { super.resize(w, h); const n = this.view, t = this.along; if (n) { this.view = null; this.look(n, 0); } else if (t) this.trail(...t); }

  shot(n) { const c = this.cam, r = c.vw / c.vh; return SHOTS[n][r < 1 ? 1 : r > 1.9 ? 2 : 0]; }
  hang(n, sec) { const s = this.shot(n), r = this.cam.vw / this.cam.vh; this.set.moon.aim(s, r < 1 ? s.m[0] * r / 0.462 : s.m[0], s.m[1], s.m[2], sec); }
  look(n, sec, e) { if (this.view === n) return; this.view = n; this.along = null; const s = this.shot(n); if (sec === 0) this.cam.cut(s); else this.cam.move(s, sec === undefined ? 1.8 : sec, e); this.hang(n, sec === 0 ? 0 : sec === undefined ? 1.8 : sec); }
  // a shot that keeps somebody in the picture: only as far as it must
  trail(n, who, o) { this.view = null; this.along = [n, who, o]; const s = Object.assign({}, this.shot(n)), c = V(...s.at), up = this.cam.vh > this.cam.vw, m = (o && o.m) || (up ? 0.92 : 0.7), p = V(0, 0, 0), lim = (o && o.lim) || [-3.6, 3.2]; s.at = () => p.set(clamp(lerp(c.x, who().x, m), lim[0], lim[1]), c.y, c.z); this.cam.follow(s, { soft: 0.6, lead: 0.15, in: (o && o.in) || 1.5 }); this.hang(n, 1.5); }

  // the finger, as long as it is down: also one that lay there before anything was asked, or went down while the curtain was still up
  get finger() { const g = this.host.game, q = g && g.pointer; return (q && q.down) || null; }
  // what it rests on is asked in every frame: a finger that lies still sends no events, and close to the hero the stick says nothing (its dead zone)
  update(dt) {
    const f = this.finger, k = this.walker, w = this.want;
    if (f && this.host.game.pointer.hold > 0.16) { if (w && w.kind === 'hold' && !w.grab && !f.kept && super.near(f, w.at, w.r) < 1.1) { if (this.press(f) === 'drag') { f.mode = 'drag'; f.kept = true; } } else if (!f.kept && k && k.rest && !k.frozen) k.rest(); }
    super.update(dt);
  }
  // has the finger kept still since it chose (x, y)? The picture may have moved on under it; what it meant has not
  rests(q) { const f = this.finger; return !!(f && q && Math.hypot(f.x - q.x, f.y - q.y) < 28); }
  // the one of these things the finger is on; for one outside the free picture the place at the edge counts, where the paw points
  under(list, r) {
    const f = this.finger; let q = null, e = 1.15; if (f) for (const d of list) { let k = super.near(f, d.at || d.pos, r); const s = this.cam.project(where(d.at || d.pos, SPOT)), o = this.edge(s); if (o.out) k = Math.min(k, Math.hypot(o.x - f.x, o.y - f.y) / 56 + Math.hypot(o.x - s.x, o.y - s.y) * 1e-4); if (k < e) { e = k; q = d; } }
    return q;
  }
  // a finger that rests on something wanted means "go there": then `to(thing)` is called instead of steering. list: () => [{ at | pos }]
  guide(walk, list, r, to) {
    let c = null; const rest = () => { if (!(c && this.rests(c) && list().indexOf(c.q) >= 0)) { const f = this.finger, q = this.under(list(), r); c = q && { q, x: f.x, y: f.y }; } if (c) to(c.q); return !!c; }, drive = (x, z) => { if (!rest()) walk.drive(x, z); };
    return { cat: walk.cat, road: walk.road, drive, rest, go: (...a) => walk.go(...a), pick: walk.pick && ((...a) => walk.pick(...a)), get air() { return walk.air; }, get pos() { return walk.pos; }, get frozen() { return walk.frozen; } };
  }
  // is p beside (x, z)? Within d steps, or, for a finger that rests on the place, as good as there on the screen (where a little up means a lot of lawn)
  by(p, x, z, d) { const w = Math.hypot(p.x - x, p.z - z), k = clamp(36 / this.cam.scaleAt(p) - 0.28, 0, 0.5); if (w < d + k) return true; if (w > d * 1.25 + 0.75) return false; const a = this.cam.project(p, this._p1 || (this._p1 = {})), b = this.cam.project(A.set(x, p.y, z), this._p2 || (this._p2 = {})); return Math.hypot(a.x - b.x, (a.y - b.y) * 1.3) < Math.max(34, d * 0.5 * this.cam.scaleAt(p)); }

  dispose() { this.set.beam.dispose(); super.dispose(); }

  // ── things that answer a touch ──
  _toys() {
    const s = this.set, a = this.audio, fx = this.fx, t = s.tree, w = (p) => () => p;
    this.toy(() => t.group.localToWorld(A.set(0, t.H, 0.4)), 1.5, () => { const p = t.group.localToWorld(V(-0.4, t.H + 0.5, 0.8)); t.hit(p, 2.2); fx.burst('leaves', p, 1.3); a.sfx.rustle(); this._apple(); });
    this.toy(() => s.swing.seat.localToWorld(A.set(0, -2.1, 0)), 0.55, () => { s.swing.push(1.7); a.sfx.swish(); a.scaleNote(3, { vel: 0.3 }); });
    this.toy(() => s.moon.group.position, 1, () => { s.moon.touch(); a.sfx.shimmer(); });
    this.toy(() => A.copy(s.chimney).add(B.set(0.7, 2.6, 0)), 0.9, () => { s.smoke.draw(3); a.sfx.chalk(1.6); });
    [0.875, 0.625, 0.375, 0.125].forEach((v, i) => { const p = s.pane(i); this.toy(w(p), 0.22, () => { s.uPane.value[i] = 1; a.chordNote(i, { inst: 'glass', vel: 0.5 }); fx.emit({ n: 4, at: p, kind: 'spark', color: ['#ff5a62', '#58d67c', '#ff7a84', '#6fa4ff'][i], glow: 0.8, size: 0.07, spread: 0.6, vz: 0.6, life: 0.9 }); }); });
    for (const f of s.flowers.list) this.toy(w(f.top), 0.26, () => this._bloom(f));
    this.toy(() => this.bird.pos, 0.34, () => { this.bird.act('sing'); a.sfx.chirp(); }); this.toy(() => A.copy(s.mouseDoor).setY(0.25), 0.3, () => { a.sfx.knock(); if (!this.mouse.group.visible) this._peek(); });
    this.toy(() => s.leaf.localToWorld(A.set(-0.58, 1.2, 0.05)), 0.5, () => { a.sfx.knock(); fx.emit({ n: 5, at: A.copy(s.leaf.localToWorld(B.set(-0.58, 1.46, 0.1))), kind: 'star', color: '#cfe2ff', glow: 1, size: 0.06, spread: 0.6, life: 0.9 }); });
  }
  _folk() { const a = this.audio, c = this.papa, g = this.girl; this.toy(() => g.headAt(A), 0.36, () => { g.wave(1.6); a.sfx.giggle(); this.fx.burst('hearts', g.headAt(V(0, 0, 0)).add(B.set(0, 0.4, 0.2)), 0.5); }); this.toy(() => (c.group.visible ? A.copy(c.pos).setY(c.pos.y + 0.5) : A.set(0, -99, 0)), 0.55, () => { c.act('blink'); a.sfx.mrrp(); this.fx.burst('hearts', B.copy(c.pos).setY(c.pos.y + 1), 0.6); }); }
  near(p, at, r) { if (r === 1 && typeof at === 'function' && at() === this.set.moon.group.position) { const m = this.set.moon.spot(); return Math.hypot(m.x - p.x, m.y - p.y) / Math.max(30, m.r); } return super.near(p, at, r); }
  _bloom(f) { if (f.open) return; this.set.flowers.open(f); this.audio.sfx.twinkle(); this.fx.emit({ n: 5, at: f.top, kind: 'dot', color: ['#dfeaff', '#fff3b8'], glow: 1.3, size: 0.04, spread: 0.5, vy: 0.5, grav: -0.2, life: 1.3 }); }
  async _peek() { const m = this.mouse, d = this.set.mouseDoor; m.group.visible = true; m.place(d.x, 0.05, -0.16, -1.57); this.spawn(async () => { await this.tween(0.35, (k) => { m.pos.z = lerp(-0.16, 0.1, k); }); m.up = 1; await this.wait(1.1); m.up = 0; await this.tween(0.35, (k) => { if (!this.mw.goal && !m.away) m.pos.z = lerp(0.1, -0.2, k); }); if (!m.away) m.group.visible = false; }); }
  _apple() { if (this._ap && this._ap > this.t) return; this._ap = this.t + 2; const p = V(2.0 + Math.random() * 0.9, 3.2, 2.5), fx = this.fx; fx.one({ at: p, kind: 'heart', color: '#ff4a55', size: 0.17, vy: 0.2, grav: -5, drag: 0.1, spin: 2, life: 1.15 }); this.wait(0.9).then(() => { this.audio.sfx.pop(); fx.burst('hearts', { x: p.x, y: 0.3, z: p.z }, 0.6); }).catch(() => {}); }

  async run() {
    const s = this.set, a = this.audio, c = this.papa, W = this.w, g = this.girl, road = s.road; a.play('moonmilk'); a.ambience('night'); a.setIntensity(0.45);
    // ── 0 ── the moon and the smoke that draws a ship; then down to the house, where somebody is expected
    s.smoke.draw(4.6); this.say(0, { wait: false }); g.look = c.pos; await this.wait(1.5); this.look('paint', 4.2); await this.wait(1.1); this.w.go(road.get('ridge'), { at: { x: -2.1, z: 0 } }); await this.wait(2.7); g.wave(2.4); this.girl.arms.L = 'rest';
    await this.until(() => !W.busy, 6); this.look('window', 2.1); W.go(road.get('ledge'), { at: { x: -0.55, z: -0.12 }, face: 0.42 }); g.cheer(); a.sfx.giggle(); await this.until(() => !W.busy, 5); W.frozen = true; c.speed = 0; c.mode = 'sit'; await this.wait(0.7);
    await this._stroke();
    // ── 1 ── he does not eat mice, he does not eat birds
    await this._tease();
    // ── 2 ── white saucers
    await this._setOut();
    // ── 3 ── the clouds, and the light
    await this._clouds(); await this._pour(); await this._blue();
    // ── 4 ── before the sun is up
    await this._bringIn();
    // ── 5, 6, 7 ── evening
    await this._evening(); await this._visit(); await this._drink();
  }

  async _stroke() {
    const c = this.papa, a = this.audio, g = this.girl, purr = a.loop('purr'), top = () => c.toWorld(c.anchor('neck', A)); g.look = c.pos; g.lean = 0.3; c.look = null; g.arms.R = V(0, 0, 0); let on = true; this.tickers(() => { if (!on) return; const p = top(); g.arms.R.copy(p).add(B.set(0.06 + Math.sin(this.t * 4) * 0.05 * (this.pet || 0), 0.02 + Math.sin(this.t * 4) * 0.06 * (this.pet || 0), -0.08)); }); let n = 0;
    await this.ask({ kind: 'hold', at: () => B.copy(c.pos).setY(c.pos.y + 0.55), r: 0.62, sec: 2.3, keep: true, text: T.stroke, after: 0.3, paw: 0.8, on: (k, h) => { this.pet = lerp(this.pet || 0, h ? 1 : 0, 0.1); c.happy = h ? 1 : 0.35; c.tilt = h ? 0.18 * Math.sin(this.t * 2.2) : 0; purr.set(h ? 0.9 : 0, k); if (h && k > n) { n += 0.24; this.fx.burst('hearts', top().clone(), 0.7); a.scaleNote(Math.round(n * 8), { vel: 0.35 }); } } });
    purr.stop(); on = false; this.pet = 0; c.tilt = 0; g.arms.R = g.arms.L = 'down'; g.lean = 0; a.sfx.bell(); await this.wait(0.5); this.tween(1.5, (k) => { c.happy = 1 - k; }).catch(() => {});
  }

  async _tease() {
    const s = this.set, a = this.audio, c = this.papa, W = this.w, m = this.mouse, b = this.bird, road = s.road; W.frozen = false; this.say(1, { wait: false }); a.setIntensity(0.65); this.look('lawn', 2.0); W.go(road.get('lawn'), { at: { x: 0.36, z: -0.42 }, face: Math.PI + 0.35 }); this.girl.look = null; m.away = true; m.group.visible = true; m.place(s.mouseDoor.x, 0.05, -0.18, -1.4);
    await this.until(() => !W.busy, 5); W.frozen = true; c.speed = 0; c.mode = 'sit';
    // somebody very small has a door of her own
    this.look('mouse', 1.5); await this.wait(0.8); a.sfx.knock(); await this.wait(0.45); m.yaw = -1.3; await this.tween(0.5, (k) => { m.pos.z = lerp(-0.18, 0.4, k); m.pos.y = lerp(0.05, 0, k); }); a.sfx.tick(); m.up = 1; m.look = V(-2.6, 0.4, 4); await this.wait(0.8); m.look = c.pos; a.sfx.chirp(0, 3400); await this.wait(0.65); this.look('lawn', 1.5); c.look = m.pos; await this.wait(0.8); m.up = 0;
    // the mouse is the hero now
    let go = false; const to = () => B.copy(c.pos).add(A.set(-0.62, 0.12, 0.2)), run = () => { if (!this.mw.goal) this.mw.go(c.pos.x - 0.55, c.pos.z + 0.22); }, him = [{ at: () => B.copy(c.pos).add(A.set(-0.2, 0.35, 0)) }]; this.hero(this.guide(this.mw, () => him, 0.75, run));
    await this.ask({ kind: 'free', at: to, r: 0.7, text: T.mouse, after: 0.3, paw: 0.9, act: (d) => { if (d) run(); }, auto: run, test: () => { const w = this.want; if (w.self) run(); const d = Math.hypot(m.pos.x - c.pos.x, m.pos.z - c.pos.z); c.look = d < 1.5 ? null : m.pos; if (d < 1.5 && !go) { go = true; c.act('blink'); a.sfx.mrrp(false); } return this.by(m.pos, c.pos.x - 0.45, c.pos.z + 0.15, 0.62); } });
    this.mw.stop(); this.mw.frozen = true; this.walker = null; m.look = null; a.sfx.giggle();
    // up his chest and onto his head; he looks the other way
    c.lookK = 1; c.look = V(c.pos.x - 1.6, 2.2, c.pos.z + 3.2); m.leap(() => c.toWorld(c.anchor('neck', A)).add(B.set(-0.1, 0.16, 0.06)), 0.34, 0.2); a.sfx.hop(); await this.wait(0.55); m.leap(() => c.toWorld(c.anchor('headTop', A)).add(B.set(0.02, -0.035, 0)), 0.36, 0.22); a.sfx.hop(); await this.wait(0.6); m.up = 1; m.look = V(-3, 1, 4); a.scaleNote(6, { vel: 0.4 });
    b.flyTo(() => c.toWorld(c.anchor('back', A)).add(B.set(0.06, 0.0, 0.05)), { speed: 5, yaw: 2.9 }); await this.until(() => !b.busy, 4); a.sfx.chirp(); b.act('sing'); c.act('yawn'); a.sfx.yawn(); await this.wait(1.9); b.act('nod'); m.up = 0; c.act('blink'); await this.wait(0.9);
    // what he does like stands in the sky
    const o = s.moon.group.position; c.look = m.look = b.look = o; s.moon.touch(); a.sfx.shimmer(); this.look('paint', 2.6); await this.wait(1.4); c.act('lick'); await this.wait(1.5);
  }

  async _setOut() {
    const s = this.set, a = this.audio, c = this.papa, W = this.w, m = this.mouse, b = this.bird, g = this.girl, R = this.rose, road = s.road; this.say(2, { wait: false }); a.setIntensity(0.75);
    // everybody off; the cats have a round to make
    m.look = b.look = c.look = null; b.flyTo(V(1.75, 5.62, 1.9), { yaw: 2.6 }); m.leap(V(c.pos.x - 0.7, 0, c.pos.z + 0.5), 0.4, 0.2, () => { this.mw.frozen = false; this.mw.o.box = null; this.mw.go(s.mouseDoor.x, 0.3, { free: true, done: (ok) => { if (!ok) return; m.away = false; this.mw.frozen = true; this.tween(0.4, (k) => { m.pos.z = lerp(0.3, -0.2, k); }).then(() => { m.group.visible = false; }).catch(() => {}); } }); }); await this.wait(0.5); W.frozen = false; W.go(road.get('old'), { at: { x: 0.6, z: 0 } }, (ok) => { if (ok) { c.group.visible = false; W.frozen = true; } });
    // she comes out with the pile
    R.walk.frozen = false; R.walk.go(-0.45, -0.8, { free: true }); await this.wait(1.0); R.place(DOOR.x, DOOR.y, -1.1, 0); for (const d of this.dishes) d.group.visible = true; R.hold(this.dishes); g.mood = 'open'; s.door = 1; a.sfx.knock(); this.trail('walk', () => R.pos, { lim: [-3.0, 3.3], in: 1.8 }); await this.wait(0.45); R.walk.go(DOOR.x - 0.1, 1.45, { free: true, speed: 1.6 }); await this.until(() => !R.walk.busy, 4); s.door = 0; this.rings.show(1); a.sfx.twinkle();
    const left = PLACES.map((k, i) => ({ k, i, at: s.spots[k], near: { stump: 0.98, table: 1.12, step: 0.85, grass: 0.85, swing: 0.95 }[k] })), next = () => { let q = null, e = 1e9; for (const p of left) { const w = p.at(A), d = Math.hypot(w.x - R.pos.x, w.z - R.pos.z); if (d < e) { e = d; q = p; } } return q; }; let giving = 0, n = 0;
    const visit = (q) => { if (!q || R.walk.goal && R.walk.goal.q === q) return; const w = q.at(A), dx = R.pos.x - w.x, dz = Math.max(0.35, R.pos.z - w.z), l = Math.hypot(dx, dz), e = q.near - 0.14; R.walk.go(clamp(w.x + dx / l * e, -5.4, 5.0), clamp(w.z + dz / l * e, 0.98, 4.6), { q }); };
    this.hero(this.guide(R.walk, () => left, 0.7, visit)); this.onTap = (p) => { const h = this.unproject(p, A.set(0, 0, 0), true, V(0, 0, 0)); if (h.z > 6 || h.z < -1) return false; R.walk.go(clamp(h.x, -5.4, 5.0), clamp(h.z, 1, 4.6)); return true; };
    await this.ask({ kind: 'free', at: () => { const q = next(); return q ? q.at(B) : B.copy(R.pos); }, r: 0.7, text: T.set, after: 0.2, paw: 1.6, act: (d) => { if (d) visit(next()); }, auto: () => { if (!giving) visit(next()); },
      tap: (p) => { for (const q of left) if (this.near(p, q.at, 0.7) < 1) { visit(q); return true; } return false; },
      test: () => { if (this.want.self && !giving) visit(next()); for (const q of left) { const w = q.at(A); if (this.by(R.pos, w.x, w.z, q.near + 0.12)) { left.splice(left.indexOf(q), 1); giving++; this.rings.close(q.i); g.look = q.at(V(0, 0, 0)); R.give((o) => q.at(o), this).then((d) => { giving--; d.place = q.k; a.sfx.tick(); a.chordNote(n++, { vel: 0.55 }); this.fx.emit({ n: 6, at: q.at(A), kind: 'dot', color: '#dfeaff', glow: 0.8, size: 0.04, spread: 0.7, vy: 0.4, life: 0.8 }); if (q.k === 'swing') s.swing.push(0.5); g.look = null; }).catch(() => {}); break; } } return !left.length && !giving; } });
    this.hero(null); this.onTap = null; R.walk.stop(); g.look = s.moon.group.position; g.mood = 'happy'; await this.wait(0.7);
  }

  async _clouds() {
    const s = this.set, a = this.audio, wool = s.moon.wool, R = this.rose, g = this.girl; wool.gather(5, true); s.dim = 0.5; a.setIntensity(0.25); a.sfx.whoosh(1.4); this.look('wool', 2.6); g.mood = 'wistful'; R.walk.go(DOOR.x, 1.0, {}); await this.wait(2.7);
    const wind = a.loop('wind'); let blowT = 0, sp = 0; wool.onGone = () => { a.chordNote(5 - wool.left, { inst: 'glass', vel: 0.5 }); s.moon.touch(); }; const blow = (dt) => { blowT -= dt; if (blowT < 0) { blowT = 0.95; wool.blow(); a.sfx.whoosh(0.6); } };
    s.beam.on = 1; s.beam.r = 1.2; s.beam.at.set(0, 0, 3.7); this.hero({ pos: V(0, 0, 0), frozen: false, drive: (x, z) => { if (Math.hypot(x, z) > 0.2) { const m = s.moon.spot(); wool.push(m, x * 9, z * 9); sp = 1; } } });
    await this.ask({ kind: 'free', at: () => s.moon.group.position, r: 1, text: T.wool, after: 0.1, paw: 1.2, press: () => 'drag', drag: (p, dx, dy) => { sp = Math.min(1, sp + wool.push(p, dx, dy) * Math.hypot(dx, dy) * 0.05); }, act: (d) => { if (d) blow(9); }, auto: blow, test: (dt) => { if (this.want.self) blow(dt); if (this.finger) sp = Math.min(0.6, sp + wool.warm(this.finger, dt) * dt * 5); sp *= Math.exp(-dt * 4); wind.set(sp * 0.8, 0.4 + sp * 0.4); a.setIntensity(0.25 + 0.5 * (1 - s.moon.cover)); return wool.left === 0; } });
    wind.stop(); this.hero(null); g.mood = 'wonder'; s.moon.touch(); a.sfx.fanfare(); await this.wait(0.6);
  }

  // the heart of it: the finger leads the light, and where it rests on a saucer it runs in
  async _pour() {
    const s = this.set, a = this.audio, b = s.beam, R = this.rose, H = this.pool = { pos: V(0, 0, 0), frozen: false, x: 0, s: 3.7, vx: 0, vy: 0, dir: { x: 0, z: 0 }, goal: null, on: null, rest: () => { if (!(H.held && this.rests(H.held) && !H.held.q.full)) { const f = this.finger, q = this.under(this.all.filter((d) => !d.full), 0.5); H.held = q && { q, x: f.x, y: f.y }; } if (H.held) { H.goal = H.held.q; H.dir.x = H.dir.z = 0; } return !!H.held; }, drive: (x, z) => { if (H.rest()) return; H.dir.x = x; H.dir.z = z; if (Math.hypot(x, z) > 0.12) H.goal = null; } }; s.lamp = 0.22; s.dim = 0.55; a.setIntensity(0.9); this.say(3, { wait: false }); this.trail('pour', () => b.at, { lim: [-2.9, 2.6], in: 2.0, m: this.cam.vh > this.cam.vw ? 0.72 : 0.12 }); this.girl.look = b.at; R.walk.frozen = false;
    this.all = this.dishes.slice(); this.sound = a.loop('pour'); this.tickers((dt) => this._lead(dt)); await this.wait(1.6); this.hero(H);
    // she watches from the step, then runs in for the blue bowl
    const next = this.next = () => { let q = null, e = 1e9; for (const d of this.all) if (!d.full) { const w = d.pos, k = Math.abs(w.x - H.x) + Math.abs(w.z - H.s) * 0.5; if (k < e) { e = k; q = d; } } return q; };
    await this.ask({ kind: 'free', at: () => { const q = next(); return q ? B.copy(q.pos) : B.copy(b.at); }, r: 0.9, text: this.host.touch ? T.pour : T.pourKeys, after: 0, paw: 1.4, act: (d) => { if (d) H.goal = next(); }, auto: () => { if (!H.goal) H.goal = next(); }, tap: (p) => this._aimAt(p), test: () => { if (this.want.self && !H.goal) H.goal = next(); return this.all.every((d) => d.full); } });
    H.goal = null; this.flood();
  }
  // tapping a saucer, or any place on the lawn, sends the light there
  _aimAt(p) { let q = null, e = 1.1; for (const d of this.all) { const k = super.near(p, d.pos, 0.6); if (k < e) { e = k; q = d; } } if (q) { this.pool.goal = q; return true; } const h = this.unproject(p, A.set(0, 0, 0), true, V(0, 0, 0)); if (h.z > 0.2 && h.z < 6) { this.pool.goal = { pos: h, point: true }; return true; } return false; }
  _lead(dt) {
    const s = this.set, b = s.beam, H = this.pool, cam = this.cam; if (!H || H.off) return; const p = this._pa || (this._pa = {}), w = this._pb || (this._pb = {}), T = A, fast = cam.vh * 0.78, g = H.goal;
    // everything happens on the screen, where the finger is: the light glides over it and falls on whatever lies there
    cam.project(this._under(H, T), p); let wx = H.dir.x * fast, wy = H.dir.z * fast; if (g) { cam.project(g.pos, w); wx = (w.x - p.x) * 4; wy = (w.y - p.y) * 4; const m = Math.hypot(wx, wy); if (m > fast * 0.8) { wx *= fast * 0.8 / m; wy *= fast * 0.8 / m; } if ((g.point || g.full) && m < 14) H.goal = null; }
    else { const slow = 1 - 0.6 * (H.m || 0); wx *= slow; wy *= slow; }      // (over an empty saucer the light is in no hurry)
    const k = 1 - Math.exp(-dt * 6.5); H.vx += (wx - H.vx) * k; H.vy += (wy - H.vy) * k; if (Math.abs(H.vx) + Math.abs(H.vy) > 0.5) { p.x = clamp(p.x + H.vx * dt, 16, cam.vw - 16); p.y = clamp(p.y + H.vy * dt, cam.vh * 0.1, cam.vh * (1 - cam.safe.b * 0.6)); this._land(p, H); } this._under(H, T); cam.project(T, p);
    // a saucer draws the light to itself
    const px = cam.scaleAt(T); let q = null, e = 1.3; for (const d of this.all) { if (d.full && d !== H.on) continue; cam.project(d.pos, w); const l = Math.hypot(w.x - p.x, w.y - p.y) / px; if (l < e) { e = l; q = d; } } const m = q && !q.full ? smooth(clamp01((1.2 - e) / 0.75)) : 0; H.m = m; if (q) T.lerp(q.pos, m * 0.95);
    b.at.lerp(T, 1 - Math.exp(-dt * 16)); b.wall = b.at.y > 1.0 && b.at.z < 0.4 ? 1 : 0; s.flies.near.set(b.at.x, b.at.y + 0.3, b.at.z, 0.75);
    cam.project(b.at, p); p.y += this.host.touch ? 62 : 18; H.pos.copy(this.unproject(p, b.at, false, B));
    // pouring
    const pour = q && !q.full && m > 0.7 && s.moon.cover < 0.4; if (pour && H.on !== q) { H.on = q; b.pour(q); q.note = Math.floor(q.fill * 8); if (this.finger) H.held = { q, x: this.finger.x, y: this.finger.y }; } if (!pour && H.on) { b.pour(null); H.on.pouring = 0; H.on = null; }
    if (pour) { const f = b.running; q.pouring = f; q.fill = Math.min(1, q.fill + dt * f / 1.75); this.sound.set(f * 0.9, q.fill); const n = Math.floor(q.fill * 8); if (n > q.note) { q.note = n; this.audio.scaleNote(n, { inst: 'glass', vel: 0.4 }); } if (f > 0.5 && Math.random() < dt * 16) this.fx.one({ at: q.pos3(B), kind: 'drop', color: ['#ffffff', '#dcebff'], glow: 1.0, size: 0.032, spread: 0.55, vy: 1.35, grav: -5, drag: 0.3, spin: 0, life: 0.6 }); if (q.fill >= 1) this._full(q); } else this.sound.set(0, 0);
    if (b.k > 0.3 && !H.up) for (const f of s.flowers.list) if (!f.open && Math.hypot(f.pos.x - b.at.x, f.pos.z - b.at.z) < b.r * 0.9) this._bloom(f);
  }
  // the aim: { x, s }, the lawn for s > 0 (s: how far it is from the house) and, unrolled, the front of the house for s < 0
  _under(H, out) { return H.s < 0 && H.x > -3.6 && H.x < 3.0 ? out.set(H.x, -H.s, 0.03) : out.set(H.x, 0, H.s); }
  _land(p, H) { const c = this.cam.cam, o = c.position, r = V(p.x / this.cam.vw * 2 - 1, 1 - p.y / this.cam.vh * 2, 0.5).unproject(c).sub(o); let k = r.y < -1e-3 ? -o.y / r.y : 1e9, x = o.x + r.x * k, z = o.z + r.z * k; if (z < 0 || k > 1e8) { const j = (0.03 - o.z) / r.z, wx = o.x + r.x * j; if (wx > -3.6 && wx < 3.0) { H.x = wx; H.s = -clamp(o.y + r.y * j, 0.001, H.up ? 2.7 : 0.9); return; } if (z < -5 || k > 1e8) { k = (-5 - o.z) / r.z; x = o.x + r.x * k; z = -5; } } H.x = clamp(x, -7, 7); H.s = Math.min(z, 4.9); }
  _full(d) { const s = this.set, a = this.audio, p = d.pos.clone(); d.full = true; d.pouring = 0; s.beam.pour(null); this.pool.on = null; if (this.pool.goal === d) this.pool.goal = null; s.beam.keep(d); s.beam.wave(p); s.moon.touch(); d.touch = 1; a.sfx.bell(); const n = this.all.filter((q) => q.full).length; if (!this.pool.up) { s.dim = 0.55 + 0.07 * n; s.flies.amount.value = 1 + 0.25 * n; } this.fx.emit({ n: 14, at: p.setY(p.y + 0.12), kind: 'star', color: ['#f6ffd0', '#dcebff', '#ffffff'], glow: 1.3, size: 0.07, spread: 1.3, vy: 1.5, grav: -1.4, life: 1.4 }); this.girl.cheer(); this.idleT = 0; }
  // all of them: the light runs out over the whole lawn
  flood() { const s = this.set; for (const d of this.dishes) s.beam.wave(d.pos, { speed: 3.4, life: 2.6, w: 0.5 }); s.flowers.all(true); this.audio.sfx.rise(); }

  // the picture itself: the beam goes in at the window, and the blue bowl fills
  async _blue() {
    const s = this.set, a = this.audio, R = this.rose, g = this.girl, H = this.pool, b = s.beam; H.frozen = H.off = true; H.dir.x = H.dir.z = 0; b.on = 0; s.lamp = 0.8; for (const d of this.dishes) d.shed = 0.15; R.walk.frozen = false; s.door = 1; R.walk.go(DOOR.x, 1.0, {}); this.look('blue', 2.6); await this.wait(0.7); R.walk.go(DOOR.x, -1.0, { free: true, speed: 2.6 }); await this.wait(1.0); s.door = 0; await this.wait(0.35); R.walk.stop(); R.walk.frozen = true; R.place(-0.75, FLOOR, -0.75, -1.2); const bt = this.bottle; bt.group.visible = true; this.pourK = 0; let on = true; this.tickers((dt) => { if (on) this._bottle(dt); });
    R.walk.frozen = false; R.walk.go(-1.36, -0.66, { free: true, speed: 1.1, face: -0.42 }); g.look = V(-2.5, 1.95, 0.9); await this.wait(0.6); this.all = [this.blue]; H.up = true; b.r = 1.05; H.x = -3.4; H.s = 1.5; H.vx = H.vy = 0; b.at.set(-3.4, 0, 1.5); b.on = 1.35; H.frozen = H.off = false; this.hero(H); const go = () => { H.goal = this.blue; };
    await this.ask({ kind: 'free', at: () => B.copy(this.blue.pos), r: 0.9, text: T.blue, after: 0, paw: 0.8, act: (d) => { if (d) go(); }, auto: go, tap: (p) => this._aimAt(p), test: (dt) => { if (this.want.self) go(); this.pourK += ((H.on ? 1 : 0) - this.pourK) * (1 - Math.exp(-dt * 3)); return this.blue.full; } });
    H.off = true; this.hero(null); this.sound.set(0, 0); b.on = 1.9; b.r = 1.2; s.lamp = 1; s.dim = 0.8; b.at.copy(this.blue.pos); b.wall = 1; a.sfx.fanfare(); a.setIntensity(1); g.mood = 'happy'; s.smoke.draw(3.4); this.cam.move(Object.assign({}, this.shot('blue'), { zoom: 0.93 }), 4.5); for (let i = 0; i < 4; i++) { s.uPane.value[i] = 1; a.chordNote(i, { inst: 'glass', vel: 0.4 }); await this.wait(0.35); } await this.wait(3); this.tween(0.6, (k) => { this.pourK = 1 - k; }).catch(() => {}); await this.wait(0.8); on = false; bt.group.visible = false; g.arms.L = g.arms.R = 'down'; this.sound.stop();
  }
  _bottle(dt) { const g = this.girl, bt = this.bottle, k = this.pourK, p = this.blue.pos; g.arms.R = (g.arms.R && g.arms.R.isVector3 ? g.arms.R : V(0, 0, 0)).set(g.pos.x - 0.48, FLOOR + lerp(0.6, 0.76, k), g.pos.z + 0.24); g.arms.L = (g.arms.L && g.arms.L.isVector3 ? g.arms.L : V(0, 0, 0)).set(g.pos.x - 0.36, FLOOR + lerp(0.54, 0.66, k), g.pos.z + 0.3); g.hand('R', bt.group.position); bt.group.position.y += 0.04; bt.group.rotation.set(0.1, 0, lerp(0.15, 2.2, k)); if (k > 0.75 && Math.random() < dt * 14) this.fx.one({ at: bt.mouth(B), kind: 'drop', color: '#ffffff', glow: 0.7, size: 0.03, vx: (p.x - B.x) * 1.4, vy: 0, vz: (p.z - B.z) * 1.4, grav: -3.2, drag: 0.1, spin: 0, spread: 0.05, life: 0.62 }); }

  async _bringIn() {
    const s = this.set, a = this.audio, R = this.rose, g = this.girl, b = s.beam; this.say(4, { wait: false }); b.on = 0; g.look = null; for (const d of this.dishes) d.shed = 0.75; s.hour('milkdawn', 5); s.dim = 0.9; a.ambience('dusk'); a.setIntensity(0.55); this.tween(5, (k) => { s.moon.u.uA.value = lerp(1, 0.42, k); s.moon.k = lerp(1, 0.75, k); s.beam.keeps.forEach((q) => { q.glow = lerp(1, 0.92, k); }); }).catch(() => {}); s.flies.amount.value = 0.4; this.bird.act('stretch'); R.walk.frozen = false; R.walk.go(-0.45, -0.8, { free: true }); await this.wait(1.1); a.sfx.chirp(); this.bird.act('sing'); s.lamp = 0; R.place(DOOR.x, DOOR.y, -1.1, 0); s.door = 1; g.mood = 'open'; this.trail('walk', () => R.pos, { lim: [-3.0, 3.3], in: 1.8 }); await this.wait(0.5); R.walk.go(DOOR.x - 0.15, 1.35, { free: true, speed: 1.8 }); await this.until(() => !R.walk.busy, 4);
    const left = this.dishes.slice(), next = () => { let q = null, e = 1e9; for (const d of left) { const k = Math.hypot(d.pos.x - R.pos.x, d.pos.z - R.pos.z); if (k < e) { e = k; q = d; } } return q; }, reach = { stump: 1.02, table: 1.14, step: 0.9, grass: 0.85, swing: 1.0 };
    const visit = (d) => { if (!d || R.walk.goal && R.walk.goal.q === d) return; const w = d.pos, dx = R.pos.x - w.x, dz = Math.max(0.35, R.pos.z - w.z), l = Math.hypot(dx, dz), e = reach[d.place] - 0.16; R.walk.go(clamp(w.x + dx / l * e, -5.4, 5.0), clamp(w.z + dz / l * e, 0.98, 4.6), { q: d }); }; let n = 0;
    this.hero(this.guide(R.walk, () => left, 0.6, visit)); this.onTap = (p) => { const h = this.unproject(p, A.set(0, 0, 0), true, V(0, 0, 0)); if (h.z > 6 || h.z < -1) return false; R.walk.go(clamp(h.x, -5.4, 5.0), clamp(h.z, 1, 4.6)); return true; };
    await this.ask({ kind: 'free', at: () => { const d = next(); return d ? B.copy(d.pos) : B.copy(R.pos); }, r: 0.7, text: T.gather, after: 0.2, paw: 1.4, act: (d) => { if (d) visit(next()); }, auto: () => visit(next()), tap: (p) => { for (const d of left) if (super.near(p, d.pos, 0.6) < 1) { visit(d); return true; } return false; },
      test: () => { if (this.want.self) visit(next()); for (const d of left) if (this.by(R.pos, d.pos.x, d.pos.z, reach[d.place])) { left.splice(left.indexOf(d), 1); R.follow(d); d.touch = 1; a.chordNote(n++, { inst: 'glass', vel: 0.55 }); a.sfx.twinkle(); this.fx.emit({ n: 7, at: d.pos3(A), kind: 'dot', color: '#e8f2ff', glow: 1.1, size: 0.04, spread: 0.6, vy: 0.7, life: 1.0 }); g.look = d.pos; this.wait(0.8).then(() => { g.look = null; }).catch(() => {}); if (d.place === 'swing') s.swing.push(0.8); break; } return !left.length; } });
    // to the door, and in
    s.door = 1; const home = () => { if (!R.walk.goal) R.walk.go(DOOR.x, 1.05); }, door = [{ at: V(DOOR.x, 1.1, 0.2) }]; this.hero(this.guide(R.walk, () => door, 0.85, home)); await this.ask({ kind: 'free', at: () => B.set(DOOR.x, 1.0, 0.3), r: 0.8, text: T.dark, after: 0, paw: 0.6, act: (d) => { if (d) home(); }, auto: home, test: () => { if (this.want.self) home(); return this.by(R.pos, DOOR.x, 1.0, 0.5); } });
    this.hero(null); this.onTap = null; this.look('door', 1.9); s.hour('dawn', 6); R.walk.go(DOOR.x + 0.02, -0.72, { free: true, speed: 1.5, face: Math.PI }); await this.wait(1.0); const T0 = R.train.slice(); for (let i = 0; i < T0.length; i++) { this.spawn(this._shelve(T0[i], i)); await this.wait(0.55); } await this.wait(0.7); R.walk.go(DOOR.x + 0.92, 0.62, { free: true, speed: 1.3, face: -2.3 }); g.mood = 'happy'; await this.wait(1.1); a.sfx.shimmer(); g.look = V(DOOR.x, 1.3, -1.4); for (const d of this.dishes) d.touch = 1; await this.wait(1.5); g.look = null; R.walk.turn = 0.2; await this.wait(0.35); g.mood = 'yawn'; a.sfx.yawn(true); s.door = 0; await this.wait(0.7); a.sfx.thump(); await this.wait(0.6); g.mood = 'open';
  }
  async _shelve(d, i) { const s = this.set, R = this.rose, to = s.shelf(i), p = d.pos.clone(), mid = V(DOOR.x + (i % 2 ? 0.34 : -0.34), 1.62, 0.1); d.busy = true; s.beam.keeps = s.beam.keeps.filter((q) => q !== d); await this.tween(1.05, (k) => { const u = 1 - k; d.pos.set(p.x * u * u + 2 * mid.x * u * k + to.x * k * k, p.y * u * u + 2 * mid.y * u * k + to.y * k * k, p.z * u * u + 2 * mid.z * u * k + to.z * k * k); if (k > 0.45) d.halo.mesh.material.depthTest = true; }, ease.inOutSine); R.train.splice(R.train.indexOf(d), 1); d.touch = 1; s.stored.push(d); this.audio.scaleNote(4 + i, { inst: 'glass', vel: 0.5 }); this.audio.sfx.tick(); s.pantryGlow = Math.min(1, s.pantryGlow + 0.2); }

  async _evening() {
    const s = this.set, a = this.audio, R = this.rose, g = this.girl; // a whole day goes over the house in a few seconds; only the stars in the door keep shining
    this.look('paint', 2.2); s.flowers.all(false); this.tween(2.4, (k) => { s.lawn.turn = 0.75 * k; }).catch(() => {}); s.hour('green', 2.2); a.ambience('day'); R.walk.go(2.2, 2.4, {}); await this.wait(2.5); s.hour('dusk', 2.0); a.ambience('dusk'); this.tween(3.6, (k) => { s.lawn.turn = 0.75 * (1 - k); }).catch(() => {}); R.walk.go(DOOR.x, 1.05, {}); await this.wait(1.9); s.moon.u.uA.value = 0; this.hang('paint', 0); s.hour('milknight', 2.6); a.ambience('night'); this.tween(2.4, (k) => { s.moon.u.uA.value = k; s.moon.k = 0.8 + 0.2 * k; }).catch(() => {}); s.flies.amount.value = 1; s.dim = 0.85; s.door = 1; R.walk.go(DOOR.x, -0.9, { free: true }); await this.wait(1.0); s.lamp = 1; const d = this.milk = this.dishes[0]; s.stored = s.stored.filter((q) => q !== d); d.group.visible = true; s.door = 0; this.say(5, { wait: false }); a.setIntensity(0.6);
    // she brings one saucer to the window
    R.walk.frozen = false; R.walk.stop(); R.place(-0.72, FLOOR, -0.8, -1.3); d.busy = true; R.hold([d]); this.dishes = this.dishes.filter((q) => q !== d); s.pantryGlow = 0.8; d.halo.mesh.material.depthTest = true; this.blue.group.visible = false; this.look('sill', 2.2); R.walk.go(-1.75, -0.74, { free: true, speed: 0.9, face: 0.05 }); await this.until(() => !R.walk.busy, 3); await this.wait(0.8); g.look = d.pos;
    const from = d.pos.clone(), to = s.spots.sill(), Z = V(0, 0, 0), want = from.clone(); let held = true; R.stack = []; this.tickers((dt) => { if (!held) return; d.pos.lerp(want, 1 - Math.exp(-dt * 13)); g.arms.L = (g.arms.L.isVector3 ? g.arms.L : V(0, 0, 0)).copy(d.pos).add(Z.set(0.22, 0.02, -0.12)); g.arms.R = (g.arms.R.isVector3 ? g.arms.R : V(0, 0, 0)).copy(d.pos).add(Z.set(-0.22, 0.02, -0.12)); });
    const path = (p) => { const k = clamp01((from.y - p.y) / (from.y - to.y)); want.set(clamp(p.x, -2.75, -1.2), clamp(p.y, to.y, 2.35), lerp(from.z, to.z, smooth(k))); if (k > 0.55) want.y = Math.max(want.y, s.sillY + 0.02); };
    await this.ask({ kind: 'drag', from: () => d.pos, to: () => to, r: 0.55, reach: 1.25, arc: 0.18, slow: 1.5, text: T.sill, after: 0.1, paw: 0.7, on: path, drop: (ok) => { if (!ok) want.copy(from); } });
    want.copy(to); await this.wait(0.35); held = false; d.pos.copy(to); d.seat = s.spots.sill; this.dishes.push(d); d.halo.mesh.material.depthTest = false; d.touch = 1; a.sfx.tick(); a.sfx.bell(); this._lean(); g.mood = 'happy'; await this.wait(1.0);
  }

  async _visit() {
    const s = this.set, a = this.audio, c = this.papa, W = this.w, g = this.girl, road = s.road; this.say(6, { wait: false }); a.setIntensity(0.85); const k = this.cub, kw = this.kw, bd = this.bd; k.group.visible = bd.group.visible = true; kw.frozen = false; if (this.tier.name !== 'high') this.bird.group.visible = false;      // (birds sleep at night, and two cats are plenty for a phone)
   
    c.group.visible = true; W.frozen = false; const up = this.cam.vh > this.cam.vw; if (up) { W.set(road.get('ridge'), 1.5, 0, Math.PI); kw.set(road.get('ridge'), 2.5, 0, Math.PI); } else { W.set(road.get('tree'), -0.75, 0.5, Math.PI); kw.set(road.get('old'), -0.9, 0.3, Math.PI); } kw.tail(W, 0.95); this.look('roof', 1.8); g.look = c.pos; g.mood = 'wonder'; await this.wait(1.3);
    const lead = (o) => { const q = this.ask(Object.assign({ kind: 'go', walker: W }, o)), at = [{ at: () => o.to.world(o.spot.x, o.spot.z, V(0, 0, 0)) }]; this.hero(this.guide(W, () => at, 0.8, () => { if (!W.busy) W.go(o.to, { at: o.spot, face: o.face }); })); return q; };
    await lead({ to: road.get('ridge'), spot: { x: -1.7, z: 0 }, r: 0.8, text: T.roof, after: 0.1, paw: 0.8 }); W.stop(); await this.wait(0.7); this.look('window', 1.7);
    await lead({ to: road.get('ledge'), spot: { x: 0.92, z: 0.02 }, face: Math.PI - 0.1, r: 0.7, text: T.down, after: 0.2, paw: 0.7 }); await this._stay(W, road.get('ledge'), { x: 0.92, z: 0.02 }, Math.PI - 0.1); c.speed = 0; c.mode = 'sit'; kw.lead = null; this.spawn(async () => { await this.until(() => !kw.air && !kw.gather, 3); if (kw.perch !== road.get('ledge')) kw.go(road.get('ledge'), { at: { x: -1.2, z: 0.02 }, face: 0 }); });
    await this.tween(0.35, () => { c.yaw += (Math.PI - 0.1 - c.yaw) * 0.2; });
    const sky = up ? V(-0.85, 6.55, 0.9) : V(-1.15, 6.15, 0.9), win = { doll: g, mid: V(-1.9, 2.1, 0), shot: V(-1.6, 2.05, 0), side: 0.4, roof: sky, done: false }; this.spawn(async () => { this.tween(2, (u) => { s.smoke.a = 1 - u; }).catch(() => {}); await this.wait(2.7); this.look('whale', 2.4); }); await deliver(this, { cat: c, win, bundle: bd, tale: taleById('whale'), size: up ? 0.9 : 1.05, sky, shot: false }).then((q) => { this.whale = q; }); this._lean();
  }

  // whoever was asked to come here stays here: a tap somewhere else during the last leap has already sent him on (the leap is gathered, and freezing would only put it off)
  async _stay(w, perch, spot, face) {
    this.hero(null); if (w.gather) { w.gather = 0; w.pend = null; w.cat.mode = 'stand'; } w.stop();
    if (w.air || w.perch !== perch) { w.go(perch, { at: spot, face }); await this.until(() => !w.busy, 3); if (w.air || w.perch !== perch) w.set(perch, spot.x, spot.z, face); }
    w.frozen = true;
  }
  // both hands on the sill
  _lean() { const g = this.girl, y = this.set.sillY + 0.05; g.arms.L = V(g.pos.x + 0.24, y, 0.0); g.arms.R = V(g.pos.x - 0.24, y, 0.0); g.lean = 0.12; }
  async _drink() {
    const s = this.set, a = this.audio, c = this.papa, W = this.w, k = this.cub, kw = this.kw, d = this.milk, g = this.girl, road = s.road; this.look('sill', 1.8); await this.until(() => !kw.busy && kw.perch === road.get('ledge'), 4); if (kw.air || kw.perch !== road.get('ledge')) kw.set(road.get('ledge'), -1.2, 0.02, 0); kw.frozen = true; k.speed = 0; k.sleepy = 0; this.say(7, { wait: false });
    // Papa turns round, and somebody is already sitting there
    const mouth = (q) => q.toWorld(q.anchor('mouth', V(0, 0, 0))), kx = d.pos.x - 0.74; k.yaw = 0; await this.tween(0.5, (u) => { k.pos.x = lerp(k.pos.x, kx, u); k.pos.z = lerp(k.pos.z, 0.3, u); }); k.mode = 'crouch'; k.look = d.pos; await this.wait(0.7); k.act('sniff'); c.look = k.pos; await this.wait(0.8);
    let lapT = 0; this.tickers((dt) => { lapT = Math.max(0, lapT - dt); if (kw.frozen && !this.over) k.mode = lapT > 0 ? 'drink' : 'crouch'; if (lapT > 0) d.touch = Math.max(d.touch, 0.45); });
    for (let i = 0; i < 5; i++) { await this.ask({ kind: 'tap', at: () => A.copy(k.pos).add(B.set(0.1, 0.36, 0)), r: 0.6, text: T.lap, after: i ? 2.5 : 0.1, paw: i ? 1.6 : 0.6, pause: 0.7, eager: i > 0, on: () => { lapT = Math.max(lapT, 0) + 0.85; k.look = null; a.sfx.lap(); a.scaleNote(i, { vel: 0.4 }); } }); this.tween(0.8, () => { d.fill = Math.max(0.16, d.fill - 0.0065); }).catch(() => {}); this.wait(0.3).then(() => a.sfx.lap()).catch(() => {}); await this.wait(i === 4 ? 1.0 : 0.35); }
    // milk on its nose; and moonlight inside
    lapT = 0; this.over = true; k.mode = 'sit'; const drop = this.drop; drop.show(true); k.look = V(-1.4, 1.9, 4); k.happy = 1; a.sfx.meow(true); this.tween(1.2, (u) => { k.uGlow.value.setRGB(0.2 * u, 0.26 * u, 0.36 * u); }).catch(() => {}); await this.wait(0.9); g.look = k.pos; a.sfx.giggle(); for (let i = 0; i < 2; i++) { k.act('hop'); k.squash(2.4); a.sfx.plip(); a.sfx.sparkle(); this.fx.emit({ n: 5, at: mouth(k), kind: 'star', color: ['#f8ffcf', '#dcebff'], glow: 1.4, size: 0.075, spread: 0.6, vx: 0.4, vy: 0.9, grav: -0.5, life: 1.2 }); await this.wait(0.65); }
    // the rest is Papa's
    c.look = d.pos; W.frozen = false; W.go(road.get('ledge'), { at: { x: d.pos.x + 0.86 - W.perch.x, z: 0.0 }, face: Math.PI }); await this.until(() => !W.busy, 3); W.frozen = true; c.speed = 0; c.look = null; const f0 = d.fill; let m = -1; const loop = a.loop('purr');
    await this.ask({ kind: 'hold', at: () => A.copy(c.pos).add(B.set(0, 0.5, 0)), r: 0.75, sec: 2.6, keep: true, text: T.rest, after: 0.1, paw: 0.6, on: (u, h) => { c.mode = h ? 'drink' : 'stand'; d.fill = lerp(f0, 0, u); loop.set(h ? 0.5 : 0, u); if (h) d.touch = Math.max(d.touch, 0.4); const n = Math.floor(u * 7); if (n > m) { m = n; a.sfx.lap(); a.scaleNote(6 - n, { vel: 0.32 }); } } });
    d.fill = 0; c.mode = 'stand'; loop.stop(); await this.wait(0.35); this.tween(1.2, (u) => { c.uGlow.value.setRGB(0.12 * u, 0.16 * u, 0.24 * u); }).catch(() => {});
    // he cleans the small nose, and they sit and look at what hangs in the sky
    c.look = k.pos.clone().setY(k.pos.y + 0.4); k.look = c.pos.clone().setY(c.pos.y + 0.5); c.act('groom'); a.sfx.purr(1.6); await this.wait(0.9); drop.show(false); await this.wait(0.9); this.fx.burst('hearts', A.copy(k.pos).setY(k.pos.y + 0.8), 1); c.mode = 'sit'; k.happy = c.happy = 1; const o = s.moon.group.position; c.look = k.look = o; this.look('last', 4.2); a.setIntensity(0.4); await this.wait(1.4); g.mood = 'yawn'; a.sfx.yawn(true); if (this.whale) { this.whale.set(0); this.whale.draw(2.6); } await this.wait(1.4); g.mood = 'sleep'; s.lamp = 0.45; a.sfx.goodnight(); await this.wait(3.8);
  }
}
