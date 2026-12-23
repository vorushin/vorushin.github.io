// Magic cats — the town. Its heart is Inese's cover: the red cottage, the blue house with the white roof, the pink one, and the
// row of trees in front of them with the eyes in the hollow, the red ladder and the rope bridge. The rest of the street is built
// in the same hand to the left and to the right. `street.road` is the treetop road; `street.win[…]` are the windows where children wait.

import { Group, Mesh, Vector3, Color, BoxGeometry } from '../../vendor/three.min.js';
import { House } from '../world/house.js';
import { Tree } from '../world/tree.js';
import { Lawn, MEADOWS, horizon } from '../world/ground.js';
import { FarTown } from '../world/far.js';
import { Road } from '../actors/walker.js';
import { Doll } from '../actors/doll.js';
import { Smoke, Fireflies } from '../world/fx.js';
import { lampPost, bench, bush, ladder, ropeBridge, lanterns, laundry, swing, fence } from '../world/props.js';
import { paper } from '../engine/shade.js';
import { EDGE, tinted, at } from '../world/kit.js';
import { rng, clamp01 } from '../util.js';

const R3 = (y, n, w, h, o) => Object.assign({ y, n, w, h }, o || {});
// houses, left to right. wins: which windows have a child: [index, kind of child]
const HOUSES = [
  { id: 'mint', x: -31.5, z: -3.2, w: 4.6, h: 7.4, d: 3, wall: '#8fd0b4', roof: { kind: 'side', h: 1.8, color: '#c4553d' }, rows: [R3(1.0, 2, 1.1, 1.3), R3(3.0, 2, 1.1, 1.3), R3(5.2, 2, 1.25, 1.45)], lit: [1, 0, 0, 1, 0, 0], chimney: 1.2, seed: 21, kids: [[5, 'braid']] },
  { id: 'honey', x: -25.6, z: -2.9, w: 4.4, h: 5.0, d: 3, wall: '#f0c667', roof: { kind: 'front', h: 3.0, color: '#a34a3c' }, rows: [R3(0.95, 2, 1.0, 1.25, { square: true, box: true }), R3(2.85, 2, 1.0, 1.25, { square: true }), R3(5.05, 1, 1.35, 1.4)], lit: [0, 1, 1, 0, 0], timber: true, seed: 23, kids: [[4, 'curly']] },
  { id: 'lilac', x: -19.9, z: -3.3, w: 5, h: 7.4, d: 3, wall: '#b9a2e6', roof: { kind: 'mansard', h: 1.6, color: '#5f6cb0' }, rows: [R3(1.1, 2, 1.1, 1.35), R3(3.2, 2, 1.1, 1.35), R3(5.35, 2, 1.25, 1.4)], lit: [1, 0, 0, 1, 0, 0], seed: 25, chimney: -1.4, kids: [[4, 'blond']] },
  { id: 'teal', x: -13.6, z: -2.9, w: 4.8, h: 7.3, d: 3, wall: '#58a5ae', roof: { kind: 'side', h: 2.0, color: '#d98a3f' }, rows: [R3(1.0, 2, 1.15, 1.35, { box: true }), R3(3.0, 2, 1.1, 1.3), R3(5.15, 2, 1.25, 1.42)], lit: [0, 1, 0, 0, 0, 0], seed: 27, chimney: 1.4, kids: [[5, 'brother']], door: { x: 0, color: '#c9473c' } },
  { id: 'red', x: -6.6, z: -2.5, w: 5.2, h: 3.5, d: 3.4, wall: '#a4433f', roof: { kind: 'side', h: 1.9, color: '#d0613f' }, rows: [R3(1.15, 1, 2.1, 1.5, { xs: [-0.5], square: true })], lit: [1], chimney: 1.2, bricks: true, seed: 4, kids: [] },
  { id: 'blue', x: -0.3, z: -3.3, w: 5.4, h: 7.4, d: 3, wall: '#7ba4e6', roof: { kind: 'mansard', h: 1.7, color: '#f1f3fb' }, rows: [R3(1.0, 2, 1.25, 1.35, { round: 0.5 }), R3(3.05, 2, 1.25, 1.35, { round: 0.5 }), R3(5.4, 2, 1.35, 1.45, { round: 0.5 })], lit: [0, 0, 0, 0, 0, 1], seed: 7, kids: [[5, 'rose']] },
  { id: 'pink', x: 5.4, z: -3.0, w: 4.9, h: 8.6, d: 3, wall: '#f7b0d4', roof: { kind: 'front', h: 2.1, color: '#f7c6dc' }, rows: [R3(1.2, 2, 1.15, 1.5, { round: 1 }), R3(3.25, 2, 1.15, 1.5, { round: 1 }), R3(5.35, 2, 1.25, 1.55, { round: 0.9 }), R3(7.35, 1, 0.9, 1.05, { round: 1 })], lit: [0, 1, 1, 0, 0, 0, 1], chimney: -1.2, chimneyColor: '#e79cc0', door: { x: 0, color: '#8a3f5e' }, seed: 9, kids: [[5, 'flame']] },
  { id: 'cream', x: 11.6, z: -3.1, w: 4.8, h: 7.2, d: 3, wall: '#f3e2bd', roof: { kind: 'side', h: 1.9, color: '#4f7fae' }, rows: [R3(1.05, 2, 1.1, 1.3, { square: true, box: true }), R3(3.0, 2, 1.05, 1.3, { square: true }), R3(5.1, 2, 1.25, 1.42)], lit: [1, 0, 0, 1, 0, 0], timber: true, seed: 31, chimney: -1.3, kids: [[5, 'grandma']] },
  { id: 'plum', x: 17.6, z: -3.3, w: 5, h: 8.0, d: 3, wall: '#8d5a9e', roof: { kind: 'front', h: 2.2, color: '#e0a13f' }, rows: [R3(1.1, 2, 1.1, 1.4), R3(3.3, 2, 1.1, 1.4), R3(5.4, 2, 1.25, 1.45)], lit: [0, 1, 0, 0, 0, 0], seed: 33, kids: [[4, 'braid']], door: { x: 0, color: '#4a7a5a' } },
  { id: 'green', x: 23.8, z: -2.9, w: 4.8, h: 7.2, d: 3, wall: '#9cc46a', roof: { kind: 'side', h: 2.1, color: '#a34a6c' }, rows: [R3(1.0, 2, 1.15, 1.3, { box: true }), R3(3.0, 2, 1.1, 1.3), R3(5.1, 2, 1.25, 1.42)], lit: [0, 1, 0, 0, 0, 0], seed: 35, chimney: 1.3, kids: [[4, 'curly']] },
  { id: 'peach', x: 29.8, z: -3.2, w: 5, h: 7.0, d: 3, wall: '#f5a77e', roof: { kind: 'mansard', h: 1.6, color: '#7a4a5e' }, rows: [R3(1.05, 2, 1.1, 1.35), R3(3.1, 2, 1.1, 1.35), R3(5.3, 2, 1.25, 1.4)], lit: [1, 0, 0, 1, 0, 0], seed: 37, chimney: -1.4, kids: [[4, 'brother']] }
];
const TREES = [
  { id: 't0', x: -33.6, z: 0.1, h: 3.7, r: 1.7, colors: 'leaf', fruit: 'orange' }, { id: 't1', x: -30.0, z: -0.3, h: 3.4, r: 1.5, colors: 'olive' }, { id: 't2', x: -26.6, z: 0.2, h: 3.1, r: 1.6, colors: 'fresh', fruit: 'pear' }, { id: 't3', x: -23.0, z: 0.0, h: 3.9, r: 1.7, colors: 'dark' },
  { id: 't4', x: -19.2, z: 0.3, h: 4.2, r: 1.75, colors: 'leaf', fruit: 'plum' }, { id: 't5', x: -15.5, z: -0.1, h: 3.4, r: 1.55, colors: 'blue' }, { id: 't6', x: -12.0, z: 0.2, h: 3.1, r: 1.6, colors: 'fresh', fruit: 'blossom' }, { id: 't7', x: -8.8, z: 0.4, h: 3.4, r: 1.5, colors: 'olive' },
  { id: 'heart', x: -5.2, z: 0.0, h: 3.6, r: 1.75, colors: 'leaf', fruit: 'heart', seed: 2, trunk: '#a57a3e' }, { id: 'old', x: -0.9, z: 0.2, h: 4.1, r: 2.15, colors: 'dark', seed: 3, trunk: '#5d4632', hollow: { y: 0.4 }, tw: 0.62, lean: 0 },
  { id: 'berry', x: 3.3, z: 0.2, h: 3.1, r: 1.35, colors: 'leaf', fruit: 'berry', seed: 8, trunk: '#c2622e' }, { id: 'pear', x: 7.2, z: 0.3, h: 3.4, r: 1.35, colors: 'fresh', fruit: 'pear', seed: 6, trunk: '#c79a48' },
  { id: 't8', x: 10.6, z: 0.0, h: 3.7, r: 1.65, colors: 'olive' }, { id: 't9', x: 14.2, z: 0.3, h: 3.4, r: 1.6, colors: 'leaf', fruit: 'heart' }, { id: 't10', x: 17.8, z: 0.0, h: 3.9, r: 1.7, colors: 'blue' }, { id: 't11', x: 21.4, z: 0.2, h: 3.6, r: 1.55, colors: 'fresh', fruit: 'blossom' },
  { id: 't12', x: 24.9, z: 0.1, h: 3.2, r: 1.6, colors: 'leaf', fruit: 'orange' }, { id: 't13', x: 28.6, z: 0.3, h: 3.9, r: 1.7, colors: 'dark' }, { id: 't14', x: 32.4, z: 0.0, h: 3.6, r: 1.6, colors: 'olive', fruit: 'plum' }
];

export class Street {
  // o: {show, from, to (x range), look: 'night' | 'day', kids: false → nobody at the windows}
  constructor(o) {
    const sh = this.show = o.show, tier = sh.tier, x0 = this.x0 = o.from === undefined ? -36 : o.from, x1 = this.x1 = o.to === undefined ? 36 : o.to, inR = (x, m) => x > x0 - (m || 0) && x < x1 + (m || 0); this.o = o; const day = o.look === 'day';
    this.group = new Group(); sh.scene.add(this.group); this.road = new Road(); this.houses = {}; this.trees = {}; this.win = []; this.things = []; const add = (x) => { this.group.add(x.isObject3D ? x : x.group); if (x.update) this.things.push(x); return x; };
    this.lawn = add(new Lawn({ x0: x0 - 14, x1: x1 + (o.right || 14), z0: -7, z1: 32, n: (x1 - x0 + 28) * 230, back: 0.34, tier, look: day ? MEADOWS.day : MEADOWS.night, look2: o.turns ? (day ? MEADOWS.night : MEADOWS.day) : null, flowers: (x1 - x0) * 4, h: 0.42, paths: [{ x: 0 }] })); this.back = add(new Lawn({ x0: -120, x1: 120, z0: -56, z1: 70, n: 0, tier, look: day ? MEADOWS.day : MEADOWS.night, look2: o.turns ? (day ? MEADOWS.night : MEADOWS.day) : null }));
    this.far = horizon({ seed: 5, w: 190, lights: !day, layers: day ? [{ z: -40, h: 7, c: '#a9cf52' }, { z: -46, h: 10, c: '#c6dc62' }, { z: -52, h: 14, c: '#e6ea86', hills: true }] : [{ z: -24, h: 7.5, c: '#2a3b86' }, { z: -40, h: 10, c: '#31479a' }, { z: -50, h: 13, c: '#3f57ae' }] }); this.group.add(this.far);
    // more streets behind this one (o.deep: enough of them to look down on)
    this.town = add(new FarTown({ x0: x0 - (o.deep ? 34 : 18), x1: x1 + (o.deep ? 34 : 18), rows: o.deep ? [-10.5, -18, -26, -35] : [-10.5, -18.5], tier, loose: o.deep ? 0.5 : 0.22, lit: 0.5 })); if (day) this.town.lit = 0; this.back.group.position.y = -0.04;
    if (o.deep) { this.front = add(new FarTown({ x0: x0 - 34, x1: x1 + 34, rows: [6.5, 11.5, 17, 23], orchard: true, loose: 0.55, seed: 77, tier })); this.front.group.visible = false; }      // (only for the look from above: at eye level these would stand in the way)
    for (const q of HOUSES) if (inR(q.x, 2)) {
      const kids = o.kids === false ? [] : q.kids; const h = new House(Object.assign({}, q, { tier })); this.houses[q.id] = h; add(h); if (h.chimney) { const s = add(new Smoke({ at: h.group.localToWorld(h.chimney.clone()), h: 2.6 + (q.seed % 3) * 0.5, seed: q.seed })); h.smoke = s; }
      h.group.updateMatrixWorld(); for (const [i, kind] of kids) this._kid(q, h, i, kind);
    }
    let last = null; for (const q of TREES) if (inR(q.x)) { const t = new Tree(Object.assign({ tier, seed: Math.round(Math.abs(q.x) * 7) + 1 }, q)); this.trees[q.id] = t; add(t); const p = this.road.add(q.id, { tree: t }); if (last) this.road.link(last, p); last = p; }
    for (const w of this.win) { let best = null, bd = 9; for (const p of this.road.perches) { if (!p.tree) continue; const m = p.mid(new Vector3()), d = Math.hypot(m.x - w.at.x, (m.y - w.at.y) * 0.7); if (d < bd) { bd = d; best = p; } } w.perch = this.road.add('win-' + w.id, { x: w.at.x, y: w.at.y, z: w.at.z, r: w.rx, rz: 0.15, window: w }); this.road.link(w.perch, best, { cost: 0.12 }); w.tree = best; }
    // the ladder and the rope bridge of the cover
    const T = this.trees; if (T.old && T.berry) { this.ladder = ladder(new Vector3(0.84, 4.84, 1.0), new Vector3(2.7, 3.98, 0.72)); this.group.add(this.ladder); } if (T.berry && T.pear) { this.bridge = ropeBridge(new Vector3(4.45, 3.7, 0.35), new Vector3(6.1, 3.85, 0.4), { sag: 0.16, w: 0.36 }); this.group.add(this.bridge.group); }
    // life in the street
    const r = rng(77); if (!day) { this.lamps = [-29, -17.2, -10.4, 1.6, 9.0, 15.9, 26.6].filter((x) => inR(x)).map((x, i) => add(lampPost({ x, z: 1.5 + (i % 2) * 0.5, sky: sh.sky, h: 2.3 }))); this.flies = add(new Fireflies({ n: Math.round((x1 - x0) * 1.5), box: [x0, 0.4, -1.5, x1, 6.2, 3], tame: 0.12 })); }
    if (inR(-2.4)) this.group.add(bench({ x: 1.5, z: -1.0, rot: -0.2 })); if (inR(13)) this.group.add(bench({ x: 12.6, z: 0.9, rot: -0.2, color: '#8fb0c9' }));
    for (const x of [-28.4, -21.5, -16.4, -9.6, 7.0, 9.7, 13.9, 20.6, 26.6]) if (inR(x)) this.group.add(bush({ x: x + r(), z: -1.7 + r() * 0.7, seed: Math.round(x * 3) + 90, w: 1.2 + r() * 0.6, h: 0.65 + r() * 0.3, colors: day ? ['#3f8f3a', '#58ab45', '#79c552'] : undefined }));
    if (T.t6 && T.t7) this.lantern1 = add(lanterns(new Vector3(-10.8, 2.9, 0.9), new Vector3(-9.9, 3.0, 1.0), { n: 3, sag: 0.35 })); if (T.t9 && T.t10) add(lanterns(new Vector3(15.5, 3.0, 0.9), new Vector3(16.5, 3.2, 0.9), { n: 2, sag: 0.3 })); if (T.t3 && T.t4) add(lanterns(new Vector3(-21.6, 3.2, 0.9), new Vector3(-20.6, 3.4, 1.0), { n: 2, sag: 0.3 }));
    if (inR(-16)) add(laundry(new Vector3(-17.4, 2.6, -2.2), new Vector3(-15.4, 2.7, -2.0))); if (inR(27)) add(laundry(new Vector3(26.2, 2.6, -2.2), new Vector3(27.6, 2.7, -2.1), { items: ['#ffd0dc', '#ffffff', '#8fc0f0'] })); if (T.heart) add(swing({ x: -4.1, y: 2.75, z: 0.35, len: 1.9 }));
    if (inR(-7)) this.group.add(fence(-9.4, -4.2, -0.9 - 0.2));
    this.foot = 0;
  }
  // a child at an open window: a doll behind the sill, the shutters folded back, and a long ledge that leaves the cat a place
  // of its own beside the opening (`w.spot` on the perch, `w.face` the way it looks), so that both faces can be seen; `w.small`: where a kitten fits in besides
  _kid(q, h, i, kind) {
    const w = h.windows[i], g = h.group, id = q.id, led = 0.52, side = w.x > 0.2 ? -1 : w.x < -0.2 ? 1 : -1, L = 1.05, x0 = side < 0 ? w.x - w.w / 2 - L : w.x - w.w / 2 - 0.16, x1 = side < 0 ? w.x + w.w / 2 + 0.16 : w.x + w.w / 2 + L, cx = (x0 + x1) / 2, W = x1 - x0;
    const c = new Mesh(tinted([[new BoxGeometry(W, 0.09, led + 0.1), EDGE, at(cx, w.y - 0.05, led / 2 - 0.05)], [new BoxGeometry(0.1, 0.24, 0.34), '#d9cbb8', at(x0 + 0.25, w.y - 0.2, 0.14)], [new BoxGeometry(0.1, 0.24, 0.34), '#d9cbb8', at(x1 - 0.25, w.y - 0.2, 0.14)]]), paper({ vertexColors: true, grain: 0.5 })); c.castShadow = c.receiveShadow = true; g.add(c);
    const sh = [], sc0 = ['#e9f3e2', '#f7e9c8', '#dfe8fb'][i % 3]; for (const s of [-1, 1]) { sh.push([new BoxGeometry(w.w * 0.46, w.h * 0.9, 0.05), sc0, at(w.x + s * (w.w / 2 + w.w * 0.23 + 0.07), w.y + w.h * 0.47, 0.05, 0, -s * 0.14, 0)]); for (let k = 0; k < 6; k++) sh.push([new BoxGeometry(w.w * 0.34, 0.03, 0.02), '#b9b4c4', at(w.x + s * (w.w / 2 + w.w * 0.23 + 0.07), w.y + w.h * (0.14 + k * 0.13), 0.085, 0, -s * 0.14, 0)]); } const S = new Mesh(tinted(sh), paper({ vertexColors: true, grain: 0.5 })); S.castShadow = S.receiveShadow = true; g.add(S);
    if (h.bars) h.bars.visible = false; const d = new Doll(kind, { bust: true, size: Math.min(0.94, w.h / 1.4) * (kind === 'grandma' ? 0.72 : 1) }), sc = d.group.scale.y, low = kind === 'grandma' ? 1.0 : 0.5; d.place(w.x - side * -0.08, w.y - low * sc, -0.36, side * 0.35); g.add(d.group); this.things.push(d);
    const lamp = this.show.sky.lamp({ color: '#ffc45a', power: 2.6, reach: 5, want: 0, pos: g.localToWorld(new Vector3(w.x, w.y + w.h * 0.8, 1.0)) });
    const o = { id, i, house: h, doll: d, side, w: W, rx: W / 2 - 0.1, at: g.localToWorld(new Vector3(cx, w.y, led * 0.46)), mid: g.localToWorld(new Vector3(w.x, w.y + w.h * 0.45, 0)), shot: g.localToWorld(new Vector3(w.x + side * 0.42, w.y + w.h * 0.42, 0)), spot: { x: (side < 0 ? x0 + 0.62 : x1 - 0.62) - cx, z: 0.02 }, face: side < 0 ? -0.12 : Math.PI + 0.12, lamp, lit: 0, k: 0, waiting: false, done: false, roof: g.localToWorld(new Vector3(0, h.ridge + 0.4, 0)), small: { x: w.x + side * 0.16 - cx, z: 0.08 } }; h.light(i, 0); this.win.push(o); d.mood = 'sleep'; return o;
  }
  // 0 the hour it was built for … 1 the other one: grass, far roofs, lamps
  turn(k) { this.lawn.turn = k; this.back.turn = k; if (!this._fc) { this._fc = []; this.far.traverse((m) => { if (m.isMesh && Array.isArray(m.material)) this._fc.push([m.material[0], m.material[0].color.clone(), new Color(['#a9cf52', '#c6dc62', '#e6ea86'][this._fc.length % 3])]); }); } for (const f of this._fc) f[0].color.copy(f[1]).lerp(f[2], k); for (const w of this.far.userData.windows || []) { w.visible = k < 0.6; } for (const l of this.lamps || []) l.set(1 - clamp01(k * 1.6)); if (this.flies) this.flies.amount.value = 1 - clamp01(k * 1.5); this.town.lit = 1 - clamp01(k * 1.3); }
  window(id) { return this.win.find((w) => w.id === id); }
  // the light in a window goes up or down; a lit window has somebody waiting in it
  wake(w, on) { w.lit = on ? 1 : 0; w.waiting = !!on; w.doll.mood = on ? 'open' : 'sleep'; if (on) w.doll.wave(2.2); }
  y(x, z) { return 0; }
  update(dt, t, wind) {
    for (const q of this.things) q.update(dt, t, wind);
    for (const w of this.win) { if (w.k !== w.lit) { w.k += (w.lit - w.k) * (1 - Math.exp(-dt * 3)); if (Math.abs(w.k - w.lit) < 0.003) w.k = w.lit; w.house.light(w.i, w.k); w.lamp.want = w.k * (w.done ? 1.35 : 1); } }
  }
  // everybody awake watches the cat; the eyes in the hollow too
  watch(p) { for (const w of this.win) w.doll.look = w.lit && w.doll.mood !== 'sleep' ? p : null; for (const k in this.trees) if (this.trees[k].owl) this.trees[k].watch = p; }
}
