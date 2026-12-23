// Magic cats — the spread of "some children dream of the world of the magic cats": the angel asleep over the horizon and her bird waking, two cats
// who talk in pictures, the library that is a garden, the buds, the hundred years of the oldest tale, the harvest at dusk, the gardeners with
// water and light, and at last a line in the air that becomes a tree.

import { Spread } from './spread.js';
import { Garden, Bubble, Stroll, Lantern, dress, wateringCan, pour, basket, bulge, headOf, wave, tipHat, hop, speak, folk, cull } from '../sets/garden.js';
import { DreamTree, flow } from '../sets/quill.js';
import { Vector3 } from '../engine/show.js';
import { lerp, clamp01, ease, smooth } from '../util.js';

const quiet = () => {}, LINES = [[[0.1, 0.25], [-0.25, 1.1], [0.25, 2.0], [-0.1, 2.9], [0.4, 3.7], [1.2, 3.9]], [[-0.1, 1.7], [-0.75, 2.35], [-1.6, 2.5]], [[0.12, 2.3], [0.95, 2.75], [1.75, 2.45]]].map((l) => flow(l, 0.2));
// where everybody is when a beat begins: [x, z, yaw] (null: not there). Who has a long way to go goes it while nobody looks
const PLACES = {
  papa: [[-21.9, 1.0, -0.3], [-21.0, 0.7, -0.35], null, [-4.4, -5.1, 1.75], [-4.4, -5.1, 1.75], [-3.4, -1.4, -0.6], [-3.5, 0.6, -0.4], [-3.9, 0.9, -0.2]],
  kitten: [[-22.9, 1.5, -0.4], [-21.9, 1.3, -0.4], null, [-3.6, -4.9, 1.9], [-3.6, -4.9, 1.9], [-2.5, -0.9, -1.9], [-2.6, 1.0, -0.7], [-4.7, 1.3, -0.3]],
  night: [[-18.7, 0.4, -2.5], [-19.0, 0.4, -2.7], null, [-5.7, -5.2, 1.2], [-5.7, -5.2, 1.2], null, [0.3, 1.7, -0.6], [-1.6, 0.35, -0.15]],
  mama: [null, null, [7.4, 4.55, 1.9], [6.4, 0.3, -2.6], null, null, [2.1, 0.4, -0.55], [4.6, 0.4, 3.4]],
  cocoa: [null, null, [8.5, 4.5, 1.5], [1.2, -0.7, -0.5], null, null, [7.2, 0.9, 3.7], [5.6, 0.9, 3.5]]
};
const SHARP = [null, 0.7, null, -0.6, null, -1.3, 0.6, null];             // how deep in the picture the lens is sharp
const HOURS = ['dream', 'dream', 'dream', 'dream', 'dream', 'dreamdusk', 'dreamnight', 'dreamnight'], DARK = [0, 0, 0, 0, 0, 0.7, 0.85, 1];

export default class GardenOfTales extends Spread {
  samples() { return super.samples().concat(new Bubble('heart', 1)); }
  async build() {
    this.sky.set('dream'); this.sky.shadowSize = 13; const g = this.g = this.add(new Garden({ show: this, lang: this.lang() })); this.fp = new Vector3(); this.cam.nearBlur = 0.55; this.cast = {};
    for (const [n, wear, seed] of [['papa', null, 2], ['kitten', 'flower', 5], ['night', 'hat', 8], ['mama', 'scarf', 7], ['cocoa', 'apron', 9]]) { const c = this.add(folk(n, this.tier, { mode: 'upright', seed })), w = new Stroll(c, g, { speed: 2.0, hero: n === 'papa' }); if (wear) dress(c, wear); w.set(0, 30, 0); c.gone = true; this.cast[n] = { c, w }; }
    this.cats = Object.values(this.cast).map((q) => q.c); this.tickers((dt) => { for (const n in this.cast) this.cast[n].w.update(dt); cull(this.cam, this.cats); this.cam.farBlur += ((this.far || 0.2) - this.cam.farBlur) * (1 - Math.exp(-dt * 2)); }); const b = g.bird; this.tickers(() => { if (this.nested) g.angel.spot(278, 266, 0.75, b.pos); });
    this.can = wateringCan(); this.can.scale.setScalar(1.05); this.scene.add(this.can); this.bask = basket(1); this.cast.kitten.c.group.add(this.bask); this.bask.scale.setScalar(1.05); this.bask.position.set(0.32, 0.3, 0); this.lights = ['#ffd27a', '#ff9f8a', '#ffe08a'].map((q) => this.add(new Lantern(this.sky, q)));
    const L = [[1, 1], [2, 1], [3, 5]]; this.lights.forEach((l, i) => { l.hook = (p) => g.trees[L[i][0]].hookAt(Math.min(L[i][1], g.trees[L[i][0]].hooks.length - 1), p); }); this.list = g.pods.list.filter((p) => p !== g.great && !g.young.includes(p.tree)); for (const p of this.list) p.r0 = p.r; this.gold = [g.trees[1].pods[0], g.trees[1].pods[2], g.trees[0].pods[3], g.trees[2].pods[2], g.trees[4].pods[1]].filter(Boolean); this.mine = g.pods.add({ r: 0.32, cell: 3, own: true, on: false }); this.tree = null;
  }
  lang() { return document.documentElement.getAttribute('data-lang') || 'en'; }
  onLang(l) { this.g.book.title(l); }
  shots() {
    const up = this.cam.vh > this.cam.vw; return [
      { at: [-19.4, up ? 7.6 : 8.6, -8], w: up ? 19 : 21, h: 18.6, pitch: 0.012, yaw: 0, fov: 34, sec: 3 }, { at: [-20.1, up ? 1.7 : 1.62, -0.4], w: up ? 5.0 : 5.6, h: 3.9, pitch: 0.08, yaw: 0.07, fov: 31, sec: 2.8 }, { at: [up ? 0.6 : 0.2, 3.7, -2.4], w: up ? 14 : 18.6, h: 11.5, pitch: 0.2, yaw: 0.05, fov: 34, sec: 3 }, { at: [3.7, 2.35, -2.6], w: up ? 6.6 : 8.0, h: 5.4, pitch: 0.09, yaw: 0.04, fov: 32 },
      { at: [-4.4, 5.8, -10.6], w: up ? 11 : 14, h: 13.4, pitch: 0, yaw: 0, fov: 34, sec: 2.8 }, { at: [-2.4, 1.95, -2.2], w: up ? 5.6 : 6.6, h: 4.4, pitch: 0.09, yaw: 0.05, fov: 31 }, { at: [up ? 3.4 : 2.7, 1.85, -0.6], w: up ? 7.4 : 9.6, h: 4.8, pitch: 0.09, yaw: 0.04, fov: 32 }, { at: [0, 2.75, -0.8], w: up ? 6.2 : 7.8, h: 6.2, pitch: 0.05, yaw: 0.0, fov: 32, sec: 3 }];
  }
  settle(i) {
    const g = this.g, S = this.sky, b = g.bird; g.stopYears(); g.old.age(i > 4 ? 1 : 0); g.wheel.visible = false; this.far = [0.03, 0.3, 0.08, 0.3, 0.12, 0.35, 0.3, 0.25][i]; { const s = SHARP[i], a = this.shots()[i].at; this.fp.set(a[0], a[1], s || 0); this.cam.focus = s === null ? null : () => this.fp; } this._sky(HOURS[i]); g.evening(DARK[i]); g.angel.shine(i > 5 ? 1 : 0); g.angel.lead = [0, 0, 17, 17, 17, 17, 15, 12][i]; g.angel.home.y = i > 6 ? 1.1 : 2.6;
    g.book.open(i > 2 ? 1 : 0); g.book.turn(i > 6 ? 1 : 0); g.stand(i > 2 && i < 7 ? 1 : 0); for (const p of this.list) { p.on = i > 1 && i < 7; p.k = i < 3 ? 0 : i === 3 ? 0.2 : 1; p.ripe = p.light = 0; p.free = p.taken = false; p.r = p.r0; } g.great.k = i > 4 ? 1 : 0.3; g.great.ripe = g.great.light = i > 4 ? 1 : 0; for (let k = 0; k < 3; k++) g.water(k, i > 6 ? 1 : 0); for (const y of g.young) for (const p of y.pods || []) p.k = 0;
    // the bird
    b.path = null; b.flap = 0; this.nested = i === 0; if (this.nested) { b.group.scale.setScalar(9.06); b.dirX = -1; b.yaw = Math.PI; } else { b.group.scale.setScalar(1); const q = [null, [-22.0, 2.55, -2.7], [8.2, 0.78, 2.6], [5.6, bulge(5.6), 0.9], [-7.2, 0.4, -0.2], [-0.4, bulge(0.4), 0.6], [6.6, bulge(6.6), 1.9], [2.6, bulge(2.6), 1.6]][i]; b.pos.set(...q); }
    // the cats: whoever is in the picture already walks, everybody else is simply there
    for (const n in this.cast) { const { c, w } = this.cast[n], p = PLACES[n][i]; w.o.speed = 2.0; c.look = null; c.happy = 0; c.hands.L = c.hands.R = null; c.act_ = null; c.gone = !p; if (p) { if (Math.hypot(c.pos.x - p[0], c.pos.z - p[1]) < 1.6 && c.group.visible) w.go(p[0], p[1], { face: p[2] }).catch(quiet); else w.set(p[0], p[1], p[2]); } }
    const K = this.cast.kitten.c, M = this.cast.mama.c; this.bask.visible = i === 5; if (i === 5) K.hands.L = K.hands.R = { x: 0.2, y: -0.06, z: -0.02 }; this.can.visible = i === 6; if (i === 6) { M.group.add(this.can); this.can.position.set(0.2, 0.46, 0.02); this.can.rotation.set(0, 0, 0); M.hands.R = { x: 0.15, y: -0.07, z: 0.01 }; M.hands.L = { x: 0.15, y: -0.07, z: 0.01 }; } this.lights.forEach((l) => { l.group.visible = i === 6; l.on = 0; l.k = i === 6 ? l.k : 0; });
    if (this.tree) { this.remove(this.tree); this.tree.live.g.dispose(); this.tree.mesh.material.dispose(); this.tree = null; } this.mine.on = false; this.mine.k = this.mine.ripe = this.mine.light = 0; if (i === 7) { this.tree = this.add(new DreamTree({ x: 0, y: bulge(0), z: -0.8, seed: 5 })); }
  }
  _sky(n) { if (this.sky.name !== n || this.sky.goal) { if (this.i > 0) this.sky.to(n, 1.6); else this.sky.set(n); } }

  async act(i, $) {
    const g = this.g, C = this.cast, b = g.bird, T = (sec, fn, e) => $.tween(sec, fn, e).catch(quiet);
    // she breathes; her bird opens its wings, and off it goes
    if (i === 0) { await $.wait(2.2); b.flap = 1; await $.wait(0.5); this.nested = false; this.fx.emit({ n: 10, at: b.pos, kind: 'feather', color: ['#bfe6f2', '#ffffff'], size: 0.5, spread: 4, grav: -0.6, flip: true, life: 2.4 }); b.fly(new Vector3(-22.0, 2.55, -2.7), 3.6, { h: 2.4, size: 1, side: 4 }); }
    // they bow and talk in pictures
    if (i === 1) { const P = C.papa.c, N = C.night.c, K = C.kitten.c; P.look = headOf(N); N.look = headOf(P); K.look = headOf(N); await $.wait(0.9); tipHat($, N); wave($, N, 1.1); $.spawn(() => speak($, this, N, 1, 1, 2.6)); await $.wait(1.3); wave($, P, 1.0); $.spawn(() => speak($, this, P, 'heart', -1, 2.4)); await $.wait(1.0); hop($, C.kitten.w, 0.22, 0.4).catch(quiet); await $.wait(1.6); for (;;) { $.spawn(() => speak($, this, N, 'note', 1, 2.2)); await $.wait(3.2); $.spawn(() => speak($, this, P, 'paw', -1, 2.0)); await $.wait(3.4); } }
    // a book is opened, and it is a garden
    if (i === 2) {
      const M = C.mama, O = C.cocoa, B = g.book; for (const q of [M, O]) { q.c.look = new Vector3(6, 0.8, 2); } await $.wait(0.6); await $.tween(0.7, (k) => { B.open(0.07 * k); for (const q of [M, O]) q.c.hands.L = q.c.hands.R = { x: 0.17, y: 0.08 + 0.14 * k, z: 0 }; }); for (const q of [M, O]) { q.c.hands.L = q.c.hands.R = null; q.c.look = null; } let up = false;
      await $.tween(1.6, (k) => { B.open(lerp(0.07, 1, k)); if (!up && k > 0.3) { up = true; T(2.5, (u) => { g.stand(u); for (const p of this.list) p.k = 0.2 * smooth((u - 0.55) / 0.45); }, ease.linear); } }, ease.inOutCubic); this.cam.shake(1); for (let k = 0; k < 4; k++) this.fx.burst('dust', { x: -8.6 + k * 1.5, y: 0.3, z: 3.6 }, 1.2); hop($, M.w, 0.3).catch(quiet); await $.wait(1.4); for (let k = 0; k < 5; k++) this.fx.burst('petals', { x: -7 + k * 3.4, y: 3, z: -2 }, 0.8);
    }
    // one bud after the other opens over the two who stroll by
    if (i === 3) { const L = this.list.filter((p) => p.tree.group.position.x > 0).sort((p, q) => q.at.x - p.at.x), rest = this.list.filter((p) => !L.includes(p)), bloom = (p) => { g.pods.push(p, (Math.random() - 0.5) * 5); T(0.9, (k) => { p.k = lerp(0.2, 1, k); }, ease.outBack); this.fx.emit({ n: 5, at: p.at, kind: 'petal', color: ['#ffb3c2', '#ffffff', '#9fd6e4'], size: 0.07, spread: 1, grav: -0.8, flip: true, life: 1.6 }); }; C.mama.w.o.speed = 0.9; C.mama.w.go(3.6, 0.0, { face: -2.2 }).catch(quiet); C.cocoa.c.look = new Vector3(3, 2.4, -3); for (const p of rest) T(1.2, (k) => { p.k = lerp(0.2, 1, k); }); await $.wait(0.7); for (const p of L) { bloom(p); await $.wait(0.24); } }
    // sun and moon chase each other round the oldest tree
    if (i === 4) { for (const n of ['papa', 'kitten', 'night']) C[n].c.look = g.great.at; await $.wait(0.5); g.startYears(); await $.tween(5.2, (k) => g.years(k, true), ease.inOutSine); g.stopYears(); g.pods.push(g.great, 3); this.fx.burst('stars', g.pods.mid(g.great, new Vector3()), 2.4); this.sky.to('dreamdusk', 2.8); await $.tween(2.7, (k) => { g.evening(0.7 * k); g.wheel.position.y = lerp(2.2, -12, ease.inQuad(k)); }); g.wheel.visible = false; }
    // golden: now!
    if (i === 5) {
      const P = C.papa, K = C.kitten, B = new Vector3(), A = new Vector3(), inside = []; $.ticker(() => { inside.forEach((p, k) => { this.bask.getWorldPosition(p.at); p.at.x += [0, 0.07, -0.08, 0.03][k % 4]; p.at.z += [0.06, -0.05, 0.03, -0.08][k % 4]; p.at.y += 0.29; }); }); for (const p of this.gold.slice(3)) T(3, (k) => { p.ripe = p.light = k; });
      for (const p of this.gold.slice(0, 3)) { await $.tween(1.0, (k) => { p.ripe = p.light = k; }); g.pods.push(p, 3); this.fx.burst('stars', p.at, 0.6); const x = p.at.x - 0.14, z = Math.min(2, p.at.z + 0.45); P.w.go(x, z, { near: 0.14, speed: 2.4 }).catch(quiet); K.w.go(x + 0.95, z + 0.35, { face: Math.PI + 0.5, speed: 2.6 }).catch(quiet); await $.until(() => !P.w.busy, 3.4); g.pods.mid(p, A); P.c.look = A; P.c.hands.L = P.c.hands.R = { world: A.clone() }; await $.wait(0.25); hop($, P.w, Math.max(0.05, A.y - P.c.pos.y - 1.15), 0.55).catch(quiet); await $.wait(0.26); p.free = p.taken = true; p.tree.hit(0.5); const s = p.at.clone(), r = p.r; await $.tween(0.7, (k) => { this.bask.getWorldPosition(B); p.at.lerpVectors(s, B, k); p.at.y += Math.sin(Math.PI * k) * 0.5; p.r = lerp(r, 0.105, k); }); inside.push(p); K.c.squash(1.4); P.c.hands.L = P.c.hands.R = null; P.c.look = null; }
    }
    // water for the young ones, light for all of them
    if (i === 6) {
      const M = C.mama, c = M.c; this.lights.forEach((l, k) => { $.spawn(async () => { await $.wait(2.6 + k * 1.1); l.on = 1; this.fx.burst('stars', l.group.position, 0.6); }); }); C.night.c.look = this.lights[0].group.position; await $.wait(0.9); M.w.frozen = true;
      await $.tween(5.2, (k) => { const x = lerp(2.1, 5.15, k); c.speed = k < 1 ? 0.6 : 0; c.pos.x = x; c.pos.z = 0.4 + 0.2 * Math.sin(k * Math.PI); c.yaw = -0.55; this.can.rotation.z += ((k < 0.97 ? -0.62 : 0) - this.can.rotation.z) * 0.12; if (k > 0.03 && k < 0.97) pour(this.can, this.fx); g.young.forEach((t, j) => { const u = clamp01((k - 0.04 - j * 0.3) / 0.32); g.water(j, u); for (const p of t.pods || []) p.k = u; }); }, ease.linear).finally(() => { M.w.frozen = false; c.speed = 0; });
    }
    // the last page is empty. A line in the air …
    if (i === 7) {
      const N = C.night, t = this.tree, tip = new Vector3(), y0 = t.group.position.y; for (const n of ['papa', 'kitten', 'mama', 'cocoa']) C[n].c.look = tip; N.c.look = tip; tip.set(0, 1.5, 0); await $.wait(0.7);
      for (const l of LINES) { t.begin(l[0][0], l[0][1]); await $.tween(l === LINES[0] ? 2.0 : 0.9, (k) => { const u = k * (l.length - 1), j = Math.min(l.length - 2, Math.floor(u)), f = u - j; if (t.cur) { t.to(lerp(l[j][0], l[j + 1][0], f), lerp(l[j][1], l[j + 1][1], f)); tip.set(t.cur.tip[0], t.cur.tip[1] + y0, -0.5); } N.c.hands.R = { world: tip }; if (Math.random() < 0.8) this.fx.one({ at: tip, jit: 0.08, kind: 'dot', color: ['#ffe9b0', '#ffc870'], glow: 1.6, size: 0.05, spread: 0.7, grav: -0.9, life: 1 }); }, ease.linear); t.end(); await $.wait(0.15); } N.c.hands.R = null;
      await $.wait(0.25); t.finish(); const p = this.mine; p.tree = t; p.i = 0; p.on = true; p.free = false; hop($, C.kitten.w, 0.25).catch(quiet); await $.wait(0.6); await $.tween(1.2, (k) => { p.k = k; }, ease.outBack); await $.tween(1.2, (k) => { p.ripe = p.light = k; }); g.pods.push(p, 3); this.fx.burst('stars', g.pods.mid(p, new Vector3()), 1.4);
    }
  }
}
