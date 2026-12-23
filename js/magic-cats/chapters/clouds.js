// Magic cats — chapter 8, "a world where people live on the clouds". You sail a cloud with a little house on it: hold, and it drifts there,
// heavy and soft. Small clouds make it grow, and with every one another piece of the garden stands up out of the wool. Over the thirsty
// meadow it rains itself away under your hand until the house stands on a wisp; everything packs itself into a suitcase, and there is
// room at grandma's. In the evening the wind turns: out to sea with the whole neighbourhood, into the sunset, where a tale is delivered.

import { Chapter, Vector3 } from './chapter.js';
import { deliver } from './deliver.js';
import { Heavens, Cloud, Crew, ALT, MEADOW, SUN, SIDE, YAW } from '../sets/heavens.js';
import { Cat } from '../actors/cat.js';
import { Road, Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { taleById } from '../tales.js';
import { lerp, clamp, clamp01, ease, smooth } from '../util.js';

const T = {
  sail: { en: 'Hold a finger where you want to sail', de: 'Halte den Finger dorthin, wohin du willst', ru: 'Держи палец там, куда хочешь плыть' },
  sailKeys: { en: 'Arrow keys, or hold the mouse where you want to sail', de: 'Pfeiltasten, oder halte die Maus dorthin, wohin du segeln willst', ru: 'Стрелки, или держи мышку там, куда хочешь плыть' },
  gather: { en: 'Gather little clouds, and yours will grow', de: 'Sammle kleine Wolken, dann wächst deine', ru: 'Собирай облачка, и твоё вырастет' },
  dry: { en: 'The meadow is thirsty. Sail over to it', de: 'Die Wiese hat Durst. Segle zu ihr', ru: 'Луг хочет пить. Плыви к нему' },
  rain: { en: 'Hold your cloud and let it rain', de: 'Halte deine Wolke und lass es regnen', ru: 'Держи своё облако, и пойдёт дождь' },
  pack: { en: 'Tap the suitcase: it packs itself', de: 'Tippe auf den Koffer: Er packt sich selbst', ru: 'Нажми на чемодан: он соберётся сам' },
  hop: { en: 'There is room at Grandma’s. Hop over!', de: 'Bei Oma ist noch Platz. Spring hinüber!', ru: 'У бабушки есть место. Прыгай к ней!' },
  wind: { en: 'Out to sea! Take the neighbours along', de: 'Hinaus aufs Meer! Nimm die Nachbarn mit', ru: 'Плыви в море! Бери с собой соседей' },
  seat: { en: 'Hop onto the little cloud', de: 'Spring auf die kleine Wolke', ru: 'Прыгай на маленькое облачко' }
};
const FAR = [[-64, ALT - 4, -34], [-30, ALT + 5, -92], [-86, ALT - 8, -66], [2, ALT - 6, -78], [-62, ALT + 3, -98]];               // where the empty clouds go in the evening: out of the way

// a cloud under sail: it gathers way slowly and never stops at once
class Sail {
  constructor(ch, cloud) { this.ch = ch; this.cloud = cloud; this.dir = { x: 0, z: 0 }; this.goal = null; this.frozen = true; this.max = 4.9; this.wind = new Vector3(); this.y = ALT; this.box = [-32, -8, 32, 6]; }
  get pos() { return this.cloud.pos; }
  // a direction on the screen, turned into the world by the way the camera looks
  drive(x, z) { const a = this.ch.cam.cur.yaw, c = Math.cos(a), s = Math.sin(a); this.dir.x = x * c + z * s; this.dir.z = z * c - x * s; if (Math.hypot(x, z) > 0.15) { this.goal = null; if (this.ch.want) this.ch.want.self = false; } }
  to(p, near) { this.goal = p; this.near = near || 0.35; }
  stop() { this.goal = null; this.dir.x = this.dir.z = 0; }
  update(dt) {
    const v = this.cloud.vel, p = this.cloud.pos, B = this.box; let x = 0, z = 0; if (!this.frozen && Math.hypot(this.dir.x, this.dir.z) > 0.1) { x = this.dir.x * this.max; z = this.dir.z * this.max; }
    else if (this.goal) { const ex = this.goal.x - p.x, ez = this.goal.z - p.z, d = Math.hypot(ex, ez), sp = Math.min(this.max, d * 1.25); if (d > this.near) { x = ex / d * sp; z = ez / d * sp; } else this.goal = null; }
    if (B) { x += clamp(B[0] - p.x, 0, 4) * 2 - clamp(p.x - B[2], 0, 4) * 2; z += clamp(B[1] - p.z, 0, 4) * 2 - clamp(p.z - B[3], 0, 4) * 2; }
    const k = 1 - Math.exp(-dt * 1.5); v.x += (x + this.wind.x - v.x) * k; v.z += (z + this.wind.z - v.z) * k; p.x += v.x * dt; p.z += v.z * dt; p.y += (this.y - p.y) * (1 - Math.exp(-dt * 0.9));
  }
}

export default class Clouds extends Chapter {
  async build() {
    const H = this.h = this.add(await new Heavens({ show: this, drift: this.tier.name === 'high' ? 5 : 2 }).build()), M = H.mine, A = this.audio; H.hour('morning'); H.blow(1, 0.12, 0.5); this.sky.shadowSize = 9; Object.assign(this.cam, { farBlur: 0.1, nearBlur: 0.3, parallax: 0.045 }); this.up = this.cam.vh > this.cam.vw;
    M.cloud.pos.set(-28, ALT, 0.6); M.cloud.size = M.cloud.k = 0.7; M.home.show(0, true); this.home = M.home; this.sail = new Sail(this, M.cloud); this.tickers((dt) => this.sail.update(dt)); this.hero(this.sail); this.eye = new Vector3(); this.see = new Vector3();
    // she and her cat, who does not care
    const C = this.crew = this.add(new Crew(H)); this.girl = C.girl; this.cat = C.cat; this.walk = (...a) => C.walk(this, ...a); this.turn = (...a) => C.turn(this, ...a); this.hop = (...a) => C.hop(this, ...a);
    // small clouds on the way from the sea to the shore
    this.puffs = [[-21.4, -2.8], [-14.6, 2.4], [-8, -3.6], [-1.4, 1.8], [4.8, -3.4], [11.2, 1.6], [17.4, -2.2]].map(([x, z], i) => { const c = new Cloud({ tier: this.tier, x, y: ALT + 0.2 + (i % 3) * 0.12, z, w: 2.1 + (i % 2) * 0.4, d: 1.6, h: 1.15, seed: 51 + i, cast: false, bob: 0.14 }); this.add(c); return { c, on: true }; });
    // Papa cat waits behind the scenes until the evening (made only then, he would stop the picture for a moment)
    this.papa = new Cat('papa', { seed: 2, mode: 'sit' }); this.papa.group.visible = false; this.scene.add(this.papa.group);
    this.perch = this.add(new Cloud({ tier: this.tier, live: true, w: 5.2, d: 4, h: 1.7, tall: 0.45, seed: 64, yaw: -0.757 })).yarn(1); this.perch.group.visible = false;       // the best seat, for the evening
    for (const [id, x, y, z] of [['grandpa', -39, 1.2, -14], ['mama', -15, 3.4, -21], ['flame', 2, 2.4, -17], ['curly', 13.5, 4.2, -23], ['grandma', -62, -0.4, -8]]) H.folk[id].cloud.pos.set(x, ALT + y, z);
    this.morning = 0.16; this.tickers((dt) => { if (this.morning) for (const id of ['grandpa', 'mama', 'flame', 'curly']) { const c = H.folk[id].cloud; c.vel.set(this.morning, 0, 0); c.pos.x += this.morning * dt; } });
    this.tickers((dt) => { for (const q of this.puffs) if (q.on && Math.random() < dt * 2.4) this.fx.one({ at: q.c.pos, jit: 1.7, kind: 'star', color: ['#ffd76a', '#ffffff'], glow: 1.2, size: 0.09, vy: 0.25, spread: 0.2, life: 1.2 }); });
    this.view = (o) => Object.assign({ at: () => this.eye.copy(this.sail.pos).setY(this.sail.pos.y + 1.05), w: this.up ? 9.4 : 13.6, h: 7.2, pitch: 0.17, yaw: 0.04, fov: 38 }, o || {});
    this.evening = () => this.view({ w: this.up ? 11.4 : 21, h: 10.5, yaw: this.up ? YAW - 0.05 : 0.52, pitch: 0.16 });      // the sun stands in the left third (upright: over the middle)
    this.tickers((dt) => { const v = this.sail.cloud.vel, sp = Math.hypot(v.x, v.z); if (!this.gust && sp > 1.2 && A.ready) this.gust = A.loop('wind'); if (this.gust) this.gust.set(clamp01((sp - 1.2) / 6) * 0.4, clamp01(sp / 9)); if (sp > 2.4 && Math.random() < dt * sp * 1.1) { const W = this.sail.cloud.o.w * 0.42; this.fx.one({ x: this.sail.pos.x - v.x / sp * W, y: this.sail.pos.y - 0.7, z: this.sail.pos.z - v.z / sp * W * 0.6, jit: 2.2, kind: 'puff', color: '#ffffff', size: 0.34, vx: v.x * 0.35, vz: v.z * 0.35, alpha: 0.34, grow: 1.5, life: 1.8, drag: 0.6 }); } if (sp > 1.2 && this.girl.free) this.see.copy(this.sail.pos).addScaledVector(v, 3).setY(ALT + 1.6); });
    this._toys(); this.cam.cut({ at: [-26.7, ALT - 0.72, 2.2], w: 2.4, h: 1.5, pitch: 0.12, yaw: 0.2, fov: 34 });
  }
  // everything that answers a touch and is never required
  _toys() {
    const H = this.h, a = this.audio, P = new Vector3(), top = (g, y) => () => g.getWorldPosition(P).setY(P.y + y);
    ['grandpa', 'mama', 'flame', 'curly', 'grandma'].forEach((id, i) => { const n = H.folk[id]; this.toy(id === 'curly' ? top(n.who.group, 0.4) : () => P.copy(n.cloud.pos).setY(n.cloud.pos.y + 0.8), 2.0, () => { n.greet(); a.chordNote(i, { vel: 0.5 }); if (id === 'grandpa') a.sfx.splash(); else if (i % 2) a.sfx.giggle(); this.fx.burst('hearts', P.copy(n.cloud.pos).setY(n.cloud.pos.y + 1.6), 0.8); }); });
    // our own cloud: a small shower
    this.toy(() => P.copy(this.sail.pos).setY(this.sail.pos.y - 1), 1.5, () => { const c = this.sail.cloud, R = H.rain; c.squash(2.2); a.sfx.plip(); a.scaleNote(Math.floor(Math.random() * 6), { inst: 'glass', vel: 0.3 }); R.set(c.pos.x, c.pos.y - 1.6, c.pos.z, 2.2 * c.k, c.pos.y - 9); R.want = 0.3; this.wait(1.1).then(() => { R.want = 0; }).catch(() => {}); });
    this.toy(top(this.cat.group, 0.2), 0.42, () => { this.cat.act(this.cat.mode === 'curl' ? 'ears' : 'blink'); a.sfx.purr(1.2); this.fx.burst('hearts', top(this.cat.group, 0.5)(), 0.5); });
    this.toy(top(this.girl.group, 0.6), 0.5, () => { this.girl.cheer(); a.sfx.giggle(); });
    this.toy(() => this.home.box.getWorldPosition(P).setY(P.y + 0.9), 0.9, () => { if (this.home.k < 0.9) return; this.lit = !this.lit; this.home.light(this.lit ? 1 : 0.25); a.sfx.knock(); });
    this.toy(() => this.home.tree.group.getWorldPosition(P).setY(P.y + 1.4), 0.6, () => { if (this.home.items[1].k < 0.9) return; this.home.tree.hit(P, 2); this.fx.burst('leaves', P, 1); this.fx.burst('hearts', P, 0.8); a.sfx.rustle(); });
    this.toy(() => this.home.items[2].g.getWorldPosition(P).setY(P.y + 0.6), 0.4, () => { if (this.home.items[2].k < 0.9) return; this.fx.emit({ n: 7, at: P, kind: 'puff', color: '#ffffff', size: 0.16, vy: 0.9, spread: 0.3, alpha: 0.5, grow: 1.4, life: 1.6 }); a.sfx.chime(3); });
    for (let i = 0; i < 5; i++) this.toy(() => H.below.ship(i, P), 2.4, () => { a.sfx.bell(); this.fx.burst('stars', H.below.ship(i, new Vector3()), 2.4); });
    this.toy(() => this.sky.orb.position, 14, () => { a.sfx.shimmer(); this.sky.orbScale = 1.12; this.tween(0.9, (k) => { this.sky.orbScale = 1.12 - 0.12 * k; }, ease.outElastic).catch(() => {}); });
    this.toy(() => P.copy(H.below.light), 2.2, () => { this.fx.burst('stars', H.below.light, 3); a.sfx.twinkle(); });
  }
  // a tap on the open sky: sail there; and while we cannot, a tuft of wool
  onTap(p) { const s = this.sail; if (s.frozen) { this.fx.emit({ n: 5, at: this.unproject(p, () => s.pos), kind: 'puff', color: '#ffffff', size: 0.3, spread: 0.5, alpha: 0.5, grow: 1, life: 1 }); this.audio.sfx.tick(); return true; } s.to(this.unproject(p, () => s.pos, true).clone()); return true; }
  resize(w, h) { super.resize(w, h); this.up = h > w; }
  // a small cloud comes along: it flies into the big one, which swells
  _take(puff, i) {
    puff.on = false; const c = puff.c, S = this.sail, A = this.audio, from = c.pos.clone(), n = this.got = (this.got || 0) + 1; A.playerNote({ vel: 0.6 }); A.sfx.whoosh(0.4); const V = new Vector3(); if (this.want) this.want.text = T.gather;
    this.spawn(async () => { await this.tween(0.55, (k) => { V.copy(S.pos); V.y -= 0.7; V.x += (i % 2 ? 1 : -1) * 1.4; c.pos.lerpVectors(from, V, k); c.group.scale.setScalar(lerp(1, 0.55, k)); }, ease.inCubic); c.group.visible = false; S.cloud.size = Math.min(1, 0.7 + 0.044 * n); S.cloud.squash(3.4); A.sfx.pop(); this.fx.emit({ n: 14, at: S.pos, kind: 'puff', color: '#ffffff', size: 0.5, spread: 2.6, alpha: 0.4, grow: 1, life: 1.1, jit: 3 }); this.girl.cheer(); await this.wait(0.35); this.home.show(n); A.sfx.paper(); A.scaleNote(n + 1, { vel: 0.4 }); });
  }

  async run() {
    const H = this.h, A = this.audio, S = this.sail, M = H.mine, girl = this.girl, cat = this.cat, touch = this.host.touch; A.play('clouds'); A.ambience('sky'); A.setIntensity(0.45);
    // white wool, and then how high up we are
    this.say(0); await this.wait(0.7); this.cam.move(this.view({ w: this.up ? 9.4 : 14.5 }), 5.2, ease.inOutCubic); await this.wait(2.6); girl.wave(2.6); girl.mood = 'happy'; A.sfx.shimmer(); await this.wait(2.8); girl.mood = 'open';
    this.cam.follow(this.view(), { soft: 0.55, lead: 0.7, in: 1.4 }); S.frozen = false; girl.look = this.see; girl.free = true; A.setIntensity(0.7);
    const near = () => { let b = null, d = 1e9; for (const q of this.puffs) if (q.on) { const e = q.c.pos.distanceTo(S.pos); if (e < d) { d = e; b = q; } } return b || this.puffs[0]; };
    this.tickers(() => { if (S.frozen) return; this.puffs.forEach((q, i) => { if (q.on && Math.hypot(q.c.pos.x - S.pos.x, (q.c.pos.z - S.pos.z) * 1.1) < 3.6) this._take(q, i); }); });
    await this.ask(this._free({ at: () => this.way(near().c.pos), r: 1.4, text: touch ? T.sail : T.sailKeys, test: () => this.puffs.every((q) => !q.on), auto: () => S.to(near().c.pos, 0.2) })); await this.wait(0.9);

    // the thirsty meadow
    this.say(1, { wait: false }); const spot = new Vector3(MEADOW.x - 0.2, ALT, -1.0); this.morning = 0.14; await this.ask(this._free({ at: () => this.way(spot), r: 1.6, text: T.dry, test: () => Math.hypot(S.pos.x - spot.x, S.pos.z - spot.z) < 2.3, auto: () => S.to(spot) }));
    S.stop(); S.frozen = true; S.to(spot, 0.05); girl.free = false; girl.look = new Vector3(MEADOW.x, MEADOW.y, 1.5); this.cam.move({ at: [MEADOW.x - 0.3, 17.4, -0.8], w: this.up ? 9.6 : 14, h: 12.4, pitch: 0.12, yaw: 0.05, fov: 36 }, 2.2); this.walk(girl, M.cloud, 0.12, 0.98, 0.6).then(() => this.turn(girl, 0.1)).catch(() => {}); await this.wait(2.3);
    const pour = A.loop('rain'), R = H.rain; let n = -1, wet = 0; R.set(S.pos.x - 0.5, ALT - 1.5, S.pos.z, 3.1, MEADOW.y); this.tickers(() => R.set(S.pos.x - 0.5 - 0.2 * (1 - M.cloud.k), ALT - 1.5 * M.cloud.k, S.pos.z, 3.1 * M.cloud.k, MEADOW.y));
    await this.ask({ kind: 'hold', at: () => this.eye.copy(S.pos).setY(ALT - 0.4), r: 2.5, sec: 7, keep: true, roam: true, text: T.rain, after: 0.3, paw: 0.8, on: (k, on) => {
      R.want = on ? 1 : 0; pour.set(on ? 1 : 0, 0.4 + 0.3 * k); H.alp.bloom = Math.max(H.alp.bloom, k * 1.02); M.cloud.size = 1 - 0.72 * smooth(clamp01(k * 1.05)); this.home.show(Math.max(0, 7 - Math.floor(k * 8.4))); if (on && !wet) { wet = 1; A.sfx.splash(); girl.mood = 'wonder'; } const m = Math.floor(k * 11); if (m > n) { n = m; A.scaleNote(m, { inst: 'glass', vel: 0.4 }); this.fx.burst('splash', { x: MEADOW.x - 1.5 + 3 * Math.random(), y: MEADOW.y + 0.1, z: 1.5 * Math.random() }, 0.5); } } });
    R.want = 0.12; pour.stop(); H.alp.bloom = 1; A.sfx.rise(); A.setIntensity(0.9); this.tween(2.2, (k) => { H.bow.k.value = k; }).catch(() => {}); girl.mood = 'happy'; girl.cheer(); await this.wait(2.4); R.want = 0;

    // … and only a wisp is left. Grandma comes by on a big fresh cloud
    girl.mood = 'wonder'; girl.look = new Vector3(S.pos.x, ALT - 3, 3); this.cam.move({ at: [S.pos.x - 0.6, ALT + 0.75, 0], w: this.up ? 5.4 : 7.4, h: 4.6, pitch: 0.1, yaw: 0.06, fov: 34 }, 1.8); M.cloud.size = 0.24; M.cloud.squash(2.2); A.sfx.mrrp(false); await this.wait(2.0); cat.act('ears');
    await this._move();

    // sea and mountains, and between them everybody on their way
    this.say(2, { wait: false }); const f = H.folk, home = [18, -0.6], place = (s, r) => new Vector3(home[0] + SUN.x * s + SIDE.x * r, 0, home[1] + SUN.z * s + SIDE.z * r), W = [['grandpa', 17, -9.5, 0.6], ['curly', 31, 8.6, 1.8], ['mama', 45, -9.5, 1.0], ['flame', 59, 8.4, 2.2]]; this.morning = 0; S.to(new Vector3(home[0], 0, home[1]), 0.2);
    this.cam.focus = () => S.pos; this.cam.move({ at: [this.up ? 11.5 : 4.5, 17.6, -10], w: this.up ? 29 : 47, h: 24, pitch: 0.2, yaw: 0.42, fov: 40 }, 4); for (const [id, s, r, y] of W) { const c = f[id].cloud, p0 = c.pos.clone(), p1 = place(s, r).setY(ALT + y); this.tween(8.5, (k) => { c.pos.lerpVectors(p0, p1, k); c.vel.copy(p1).sub(p0).multiplyScalar(0.12 * Math.sin(Math.PI * k)); }).catch(() => {}); } await this.wait(3.4); for (const [id] of W) f[id].who.wave(3); await this.wait(5.4);

    // the sun goes over to the sea, and the wind turns
    this.say(3, { wait: false }); H.blow(1, 0.1, 1); await this.wait(2.4); H.hour('evening', 5.5); H.blow(-0.96, -0.28, 1); H.scatter(FAR); A.setIntensity(0.6); A.sfx.whoosh(1.4); this.cam.move(this.evening(), 5.4); f.grandma.lamp(1); this.tween(4, (k) => { this.home.light(0.25 + 0.75 * k); H.bow.a.value = 1 - k; }).catch(() => {}); await this.wait(5.4); this.cam.focus = null;
    await this._ride(W, place);
    await this._view();
  }
  // where the paw points: the goal itself, or, when that lies outside the picture, a place on the way to it
  way(goal, far, lift) { const p = this.sail.pos, G = this._w || (this._w = new Vector3()), m = far || (this.up ? 3.7 : 6.6); G.copy(goal).sub(p); const d = Math.hypot(G.x, G.z); if (d > m) G.multiplyScalar(m / d); G.y = lift || 0.3; return G.add(p); }
  // a free request that also plays itself for the space key and the test scripts (`self`)
  _free(o) { const w = Object.assign({ kind: 'free' }, o), test = o.test; w.test = (dt) => { if (w.self) w.auto(dt); return test(dt); }; w.act = (d) => { if (d) w.self = true; }; w.drag = () => { w.self = false; }; return w; }

  // ── moving house ── the house folds flat, slips into the suitcase, and unfolds again on the other cloud
  async _move() {
    const H = this.h, A = this.audio, S = this.sail, M = H.mine, N = H.next, G = H.folk.grandma, girl = this.girl, cat = this.cat, C = this.crew, box = C.box, g = N.cloud, wide = this.up ? 9.6 : 14;
    // she fetches the suitcase from behind the house
    box.group.visible = true; box.group.scale.setScalar(0.01); this.tween(0.5, (k) => box.group.scale.setScalar(0.92 * k), ease.outBack).catch(() => {}); A.sfx.pop(); G.shadows(true); H.fine(G.who.group); g.pos.set(S.pos.x - 27, ALT - 0.3, -1.4); const dock = new Vector3(S.pos.x - 8.1, ALT - 0.12, -1.0), p0 = g.pos.clone();
    await this.wait(0.7); this.cam.move({ at: [S.pos.x - (this.up ? 2.3 : 3.7), ALT + 0.7, -0.4], w: wide, h: 6.4, pitch: 0.13, yaw: 0.03, fov: 36 }, 3.6); this.spawn(async () => { await this.tween(4.4, (k) => { g.pos.lerpVectors(p0, dock, k); g.vel.set(5 * (1 - k), 0, 0); }, ease.outCubic); g.vel.set(0, 0, 0); g.squash(1.4); }); await this.wait(1.7); girl.look = g.pos.clone().setY(ALT + 1); girl.wave(2.2); girl.mood = 'happy'; G.greet(); A.sfx.chime(3); await this.wait(2.2);
    box.open = 1; A.sfx.knock(); await this.wait(0.35); const P = new Vector3(); await this.ask({ kind: 'tap', at: () => box.group.getWorldPosition(P).setY(P.y + 0.2), r: 0.7, text: T.pack, after: 0.2 });
    // flat, and in
    girl.look = null; A.sfx.paper(); this.wait(0.85).then(() => A.sfx.whoosh(0.6)).catch(() => {}); await C.pack(this, this.home); box.group.getWorldPosition(P); this.fx.burst('stars', P, 0.8); this.fx.emit({ n: 7, at: P, kind: 'scrap', color: ['#ffd23f', '#d9483b', '#3f8fa0'], size: 0.07, spread: 1.2, vy: 1.4, grav: -3, flip: true, life: 1 }); A.sfx.pop(); await this.wait(0.45); A.sfx.knock(); M.cloud.size = 0.13;
    // over she goes, the cat at the very last moment
    girl.mood = 'happy'; const land = new Vector3(3.6, 0, 1.5); await this.ask({ kind: 'tap', at: () => g.deck.localToWorld(P.set(3.4, 0.2, 1.3)), r: 1.7, text: T.hop, after: 0.2 }); await this.hop([girl, box], g, land.x, land.z, 1.05); g.squash(2.4); A.sfx.land(); this.fx.emit({ n: 10, at: g.deck.localToWorld(P.set(land.x, 0.1, land.z)), kind: 'puff', color: '#ffffff', size: 0.35, spread: 1.2, alpha: 0.5, grow: 1, life: 0.9 }); A.playerNote();
    this.turn(girl, 1.4, 0.4); girl.look = cat.group.getWorldPosition(new Vector3()); girl.arms.L = 'reach'; girl.arms.R = 'reach'; cat.mode = 'stand'; cat.act('yawn'); A.sfx.yawn(); await this.wait(1.5); cat.act('stretch'); M.cloud.size = 0.0; await this.wait(1.55); cat.mode = 'crouch'; await this.wait(0.22); A.sfx.hop(); await this.hop([cat], g, 2.2, 2.35, 0.95, 2.2); cat.squash(2.2); A.sfx.land(0, true); g.squash(0.8); this.fx.emit({ n: 12, at: M.cloud.pos, kind: 'puff', color: '#ffffff', size: 0.4, spread: 1.6, alpha: 0.4, grow: 1, life: 1.2 }); M.cloud.group.visible = false; girl.arms.L = girl.arms.R = 'down'; cat.mode = 'sit';
    // and up it all goes again
    this.spawn(async () => { await this.wait(0.5); await this.walk(cat, g, 1.95, 1.95, 1.2); cat.mode = 'loaf'; await this.wait(0.8); cat.mode = 'curl'; }); girl.look = null; C.bring(this, g, 1.95, 1.0, 0.8); await this.walk(girl, g, 2.7, 1.35, 0.8); this.turn(girl, 0.2, 0.3); this.home = N.home; box.open = 1; A.sfx.knock(); await this.wait(0.35); A.sfx.whoosh(0.7); this.fx.burst('stars', box.group.getWorldPosition(P), 1); N.home.fold(1); await this.wait(1.35); A.sfx.thump(); this.fx.burst('dust', g.deck.localToWorld(P.set(0.8, 0.2, 0.6)), 1.4); this.cam.shake(0.5);
    for (let i = 1; i <= 7; i++) { N.home.show(i); A.scaleNote(i + 1, { vel: 0.4 }); if (i % 2) A.sfx.paper(); await this.wait(0.2); } girl.cheer(); G.greet(); A.sfx.fanfare(); box.open = 0; this.tween(0.6, (k) => box.group.scale.setScalar(0.92 * (1 - k) + 0.001), ease.inCubic).then(() => { box.group.visible = false; }).catch(() => {}); await this.wait(1.3); this.sail.cloud = g; this.sail.stop(); this.sail.y = ALT; this.turn(girl, 0.1, 0.4);
  }

  // ── the ride ── the wind carries everybody out; whoever we pass comes along
  async _ride(W, place) {
    const H = this.h, A = this.audio, S = this.sail, f = H.folk, order = [], slots = this.slots = [[9, -11], [12, 9.5], [21, -8], [23, 7]], goal = new Vector3(); S.box = null; S.frozen = false; S.max = 6.4; S.wind.copy(SUN).multiplyScalar(1.6); this.girl.look = this.see; this.girl.free = true; this.girl.mood = 'happy'; A.setIntensity(1);
    this.cam.follow(this.evening(), { soft: 0.6, lead: 0.75, in: 1 }); H.alp.group.visible = false; const along = (p) => (p.x - 18) * SUN.x + (p.z + 0.6) * SUN.z, left = () => W.filter(([id]) => !f[id].joined);
    // side to side there is only so much room; and the fleet keeps its places round us
    this.tickers((dt) => { const p = S.pos, r = (p.x - 18) * SIDE.x + (p.z + 0.6) * SIDE.z; if (Math.abs(r) > 7) { const e = (Math.abs(r) - 7) * Math.sign(r) * dt * 1.4; p.x -= SIDE.x * e; p.z -= SIDE.z * e; } order.forEach((n, i) => { const c = n.cloud, q = slots[i], tx = p.x + SUN.x * q[0] + SIDE.x * q[1], tz = p.z + SUN.z * q[0] + SIDE.z * q[1], k = 1 - Math.exp(-dt * 0.9); c.vel.x += (clamp((tx - c.pos.x) * 0.8, -9, 9) - c.vel.x) * k; c.vel.z += (clamp((tz - c.pos.z) * 0.8, -9, 9) - c.vel.z) * k; c.pos.x += c.vel.x * dt; c.pos.z += c.vel.z * dt; }); });
    const join = (id) => { const n = f[id]; n.joined = true; order.push(n); n.lamp(1); n.greet(); const i = order.length; A.chordNote(i, { vel: 0.7 }); A.sfx.bell(); this.fx.burst('stars', n.cloud.pos.clone().setY(n.cloud.pos.y + 1.8), 2); this.girl.wave(1.6); };
    await this.ask(this._free({ at: () => { const q = left()[0]; return this.way(q ? goal.copy(f[q[0]].cloud.pos).addScaledVector(SIDE, q[2] > 0 ? -7 : 7) : S.pos, 13, 4.2); }, r: 2.4, text: T.wind, after: 0.4, auto: () => { const q = left()[0]; if (q) S.to(goal.copy(f[q[0]].cloud.pos).addScaledVector(SIDE, q[2] > 0 ? -7 : 7), 0.3); }, test: () => { for (const [id, s] of left()) { const c = f[id].cloud.pos, d = Math.hypot(c.x - S.pos.x, c.z - S.pos.z); if (d < 10.5 || along(S.pos) > s + 1) join(id); } return !left().length; } }));
    S.stop(); S.frozen = true; S.wind.multiplyScalar(0.5); await this.wait(2.2);
  }

  // ── the view ── the best seat is a small cloud ahead of all the others. There she sits with her cat, and somebody comes sailing on a
  // cloud no bigger than himself, to deliver a tale
  async _view() {
    const H = this.h, A = this.audio, S = this.sail, g = S.cloud, c = this.perch, girl = this.girl, cat = this.cat, up = this.up, P = new Vector3(), Q = new Vector3(), off = new Vector3(), at = (s, r, y) => P.copy(c.pos).addScaledVector(SUN, s).addScaledVector(SIDE, r).setY(ALT + y); girl.free = false; girl.look = null; H.hour('dusk', 13); H.wind.amount = 0.3; A.play('lullaby'); A.setIntensity(0.5); this.say(4, { wait: false });
    // the others sail on ahead, and leave the middle to the sun
    this.slots.splice(0, 4, ...(up ? [[50, -9.4], [56, 3.6], [66, -9], [74, 3.4]] : [[43, -15.4], [47, 5.8], [55, -14.4], [59, 4.4]])); const dock = new Vector3(-8.4, -0.1, 1.9), from = dock.clone().add(new Vector3(-15, -0.4, 6)), lane = SUN.clone().multiplyScalar(10).addScaledVector(SIDE, up ? -9 : -13).setY(0.1), front = SUN.clone().multiplyScalar(up ? 27 : 23).addScaledVector(SIDE, up ? -3.4 : -5.6).setY(0.2); off.copy(from); c.group.visible = true;
    this.tickers((dt) => { Q.copy(c.pos); c.pos.copy(g.pos).add(off); c.vel.copy(c.pos).sub(Q).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 6); });
    this.cam.move({ at: () => this.eye.copy(g.pos).addScaledVector(SUN, 6).setY(ALT + 2.3), w: up ? 17 : 34, h: 15, yaw: YAW - 0.02, pitch: 0.11, fov: 38 }, 3.6); this.tween(3.8, (k) => off.lerpVectors(from, dock, k), ease.outCubic).catch(() => {}); await this.walk(girl, g, -2.4, 1.9, 2.6); await this.walk(girl, g, -4.3, 1.4, 1.1); girl.wave(1.4); await this.wait(0.3);
    await this.ask({ kind: 'tap', at: () => P.copy(c.pos).setY(ALT + 0.3), r: 2, text: T.seat, after: 0.1 }); A.sfx.hop(); await this.hop([girl], c, 0.55, 0.3, 0.9); c.squash(2); A.sfx.land(0, true); A.playerNote();
    // off they go, the cat again at the very last moment
    this.tween(7.6, (k) => { const u = 1 - k; off.set(0, 0, 0).addScaledVector(dock, u * u).addScaledVector(lane, 2 * u * k).addScaledVector(front, k * k); }, ease.inOutSine).catch(() => {}); this.cam.move({ at: () => this.eye.copy(at(0, up ? -0.25 : -0.2, 0.85)), w: up ? 4.6 : 6.6, h: 3.6, yaw: YAW, pitch: 0.12, fov: up ? 50 : 34 }, 5.6); this.spawn(async () => { await this.walk(girl, c, -0.6, 0.28, 1.0); this.turn(girl, -Math.PI / 2, 0.5); girl.pose = 'sit'; girl.arms.L = girl.arms.R = 'rest'; girl.mood = 'happy'; });
    cat.mode = 'stand'; await this.walk(cat, g, -4.2, 1.55, 1.5); A.sfx.mrrp(true); await this.hop([cat], c, 0.9, -0.5, 0.85); cat.squash(2); c.squash(1.4); A.sfx.land(0, true); await this.walk(cat, c, -0.55, -0.42, 1.0); cat.mode = 'sit'; this.turn(cat, Math.PI, 0.5); await this.wait(2.4);
    // Papa cat
    const ferry = this.puffs[0].c, papa = this.add(this.papa), b = new Bundle({ r: 0.17, sky: this.sky }), road = new Road(), a0 = new Vector3(), a1 = new Vector3(); let sail = 0, moored = true; papa.group.visible = true; papa.mouthNode.add(b.group); ferry.group.visible = true; ferry.group.scale.setScalar(1); ferry.size = ferry.k = 1;
    const p0 = road.add('ferry', { frame: ferry.deck, lx: 0, ly: ferry.top(0, 0) + 0.12, lz: 0, r: 0.4 }), here = road.add('here', { frame: c.deck, lx: -0.55, ly: c.stand(-0.55, 1.5) - 0.05, lz: 1.5, r: 0.4 }); road.link(p0, here); const w = new Walker(papa, road, p0, { on: (k) => { if (k === 'leap') { A.sfx.hop(); A.playerNote({ vel: 0.5 }); ferry.squash(1.6); } else if (k === 'land') { A.sfx.land(0, true); c.squash(1.6); this.fx.emit({ n: 8, at: papa.pos, kind: 'puff', color: '#ffd9cf', size: 0.3, spread: 0.9, alpha: 0.45, grow: 1, life: 0.8 }); } } }); H.coat(papa); w.sit = false; papa.mode = 'sit'; const right = Math.atan2(-SIDE.z, SIDE.x);
    this.tickers((dt) => { if (moored) { a0.copy(at(3, up ? -7 : -11, 0.5)); a1.copy(at(0.9, up ? -3.1 : -4.1, 0.1)); Q.copy(ferry.pos); ferry.pos.lerpVectors(a0, a1, sail); ferry.vel.copy(ferry.pos).sub(Q).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 5); } if (!w.frozen) w.update(dt); b.update(dt); }); papa.yaw = right; A.sfx.mrrp(false); A.sfx.shimmer(); await this.tween(3.8, (k) => { sail = k; }, ease.outCubic); girl.look = papa.pos; girl.mood = 'wonder'; cat.look = papa.pos; papa.look = girl.headAt(new Vector3()); await this.wait(0.8);
    await w.arrive(here, { at: { x: 0, z: 0 }, face: right - 0.2 }); await this.wait(0.3); w.frozen = true; papa.speed = 0; papa.mode = 'sit'; this.turn(papa, right - 0.15, 0.4); this.tickers(() => here.world(0, 0, papa.pos)); moored = false;
    girl.pose = 'stand'; await this.turn(girl, -0.3, 0.6); const head = girl.headAt(new Vector3()), sky = at(9, up ? -1.4 : -4.2, up ? 6.6 : 5.6).clone();
    this.spawn(async () => { await this.wait(3.0); this.cam.move({ at: () => this.eye.copy(at(3, up ? -0.4 : -1.1, 2.6)), w: up ? 8 : 14.5, h: 8.6, yaw: YAW, pitch: 0.04, fov: up ? 50 : 36 }, 3.2); });
    const chalk = await deliver(this, { cat: papa, win: { doll: girl, mid: head, shot: head, side: 1, roof: head }, bundle: b, tale: taleById('balloon'), shot: false, sky, size: up ? 1.7 : 2 });
    // the balloon that collected clouds
    this.puffs.slice(0, 3).forEach(({ c: q }, i) => { q.group.visible = true; const a = i ? sky.clone().addScaledVector(SIDE, i > 1 ? 26 : -22).setY(ALT + 2 + i) : q.pos.clone(), z = sky.clone().addScaledVector(SIDE, [-2.5, -1.3, 2.2][i] * (up ? 0.75 : 1)).add(new Vector3(0, [-0.7, -3.1, -2.2][i], 0)); q.size = q.k = 1; this.tween(4.2 + i * 0.5, (k) => { q.pos.lerpVectors(a, z, k); q.group.scale.setScalar(lerp(1, up ? 0.5 : 0.66, k)); }).then(() => { A.scaleNote(5 + i, { inst: 'glass', vel: 0.4 }); this.fx.burst('stars', q.pos, 0.8); }).catch(() => {}); });
    girl.pose = 'sit'; this.turn(girl, -Math.PI / 2, 0.8); girl.arms.L = girl.arms.R = 'rest'; girl.mood = 'happy'; girl.look = sky; cat.look = sky; cat.happy = 1; papa.look = sky; A.sfx.purr(2); await this.wait(2.6);
    // up over the roofs, until everybody is in the picture
    this.cam.move({ at: () => this.eye.copy(at(2, up ? -0.4 : -0.8, 1.8)), w: up ? 8.5 : 16, h: 9, yaw: YAW, pitch: 0.34, fov: up ? 50 : 38 }, 3.2, ease.inOutSine); await this.wait(2.9); this.cam.move({ at: () => this.eye.copy(g.pos).addScaledVector(SUN, 13).addScaledVector(SIDE, up ? -1.5 : -3).setY(ALT + 3), w: up ? 21 : 46, h: 20, yaw: YAW, pitch: 0.17, fov: 40 }, 6.4, ease.inOutSine); await this.wait(4.6); A.sfx.goodnight(); chalk.u.uDrift.value = 0.035; await this.wait(3.6);
  }
}
