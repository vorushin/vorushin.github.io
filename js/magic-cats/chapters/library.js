// Magic cats — chapter 5, "In that town, people love their trees dearly." You are the blue bird that sits on the reader's head in
// Inese's picture. The children have knitted a scarf for the old tree, far too long for them: you take its end and fly round and round
// and up, and it winds round the trunk wherever you have flown. From the top one sees how tall and how wide the trees have grown here.
// Then wings out and down through the great tree street, past people asleep in their hammocks; the bags of books open, books flutter
// out like birds and tales stand up from them; the other birds come along, everybody sits on the sleeping cat, and the readers share their biscuits.

import { Group, InstancedMesh, IcosahedronGeometry, CylinderGeometry, BoxGeometry, TorusGeometry, Matrix4, Quaternion, Sphere } from '../../vendor/three.min.js';
import { Chapter, Vector3 } from './chapter.js';
import { Grove } from '../sets/grove.js';
import { NightPage, solid } from '../sets/grove-things.js';
import { Bird, Pilot, Flock } from '../actors/bird.js';
import { Cat } from '../actors/cat.js';
import { at } from '../world/kit.js';
import { taleById } from '../tales.js';
import { TAU, lerp, clamp, clamp01, ease, smooth, hash } from '../util.js';

const V = (x, y, z) => new Vector3(x, y, z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const T = {
  fly: { en: 'Hold a finger where you want to fly', de: 'Halte den Finger dahin, wo du hinwillst', ru: 'Держи палец там, куда хочешь лететь' },
  flyKeys: { en: 'Arrow keys, or hold the mouse where you want to fly', de: 'Pfeiltasten, oder halte die Maus dorthin, wohin du fliegen willst', ru: 'Стрелки, или держи мышку там, куда хочешь лететь' },
  wind: { en: 'Fly round the tree, up and up', de: 'Flieg um den Baum, immer höher', ru: 'Кружи вокруг дерева, всё выше' },
  glide: { en: 'Spread your wings and steer', de: 'Breite die Flügel aus und lenke', ru: 'Расправь крылья и рули' },
  rock: { en: 'Hold, and the hammock rocks', de: 'Halte gedrückt, dann schaukelt es', ru: 'Держи, и гамак будет качаться' },
  bags: { en: 'Fly to the bags of books', de: 'Flieg zu den Büchertaschen', ru: 'Лети к сумкам с книгами' },
  birds: { en: 'Fly to the other birds', de: 'Flieg zu den anderen Vögeln', ru: 'Подлети к другим птицам' },
  cat: { en: 'Sit down on the sleeping cat', de: 'Setz dich auf den schlafenden Kater', ru: 'Садись на спящего кота' },
  feed: { en: 'Fly to the biscuits', de: 'Flieg zu den Keksen', ru: 'Лети за печеньем' }
};
const PARTS = ['intro', 'climb', 'top', 'ride', 'rock', 'bags', 'birds', 'nap', 'feed', 'end'];                // (?at=… starts there)

export default class Library extends Chapter {
  async build() {
    this.sky.set('green'); this.sky.shadowSize = 15; Bird.quality(this.tier); this.cam.parallax = 0.04; this.cam.farBlur = this.cam.nearBlur = 1;
    const g = this.grove = this.add(new Grove({ show: this, lang: this.story ? this.story.lang : 'en' })), a = this.audio, b = this.b = new Bird('blue', { size: 0.8, seed: 3, cell: this.tier.name === 'high' ? 0.0165 : 0.0195, nap: Bird.nap > 1 ? Bird.nap + 1 : 1 });
    const air = (p, f) => { g.air(p, f); f.rise = 0; if (this.leash && p.y < 18) f.wr = Math.min(f.wr, lerp(this.leash - p.x, 99, smooth(clamp01((p.y - 14.5) / 3)))); if (this.winding) { this.won = Math.max(this.won, p.y); f.lo = Math.max(f.lo, Math.min(this.won - 2.5, 47)); f.rise = 1.5; } return f; };      // (with the scarf the warm air carries it, whichever way it steers, and does not let it sink far below the height it has won) air.toward = (p, q, o) => g.toward(p, q, o);
    this.w = new Pilot(b, air, { perches: g.perches, on: (k, d) => this.heard(k, d) }); this.tickers((dt) => this.w.update(dt)); this.add(b); this.hero(this.w); this.w.frozen = true;
    // the others: each at home somewhere in the two trees, each with a note of its own
    this.friends = [['red', g.spot('red').at, -2.6], ['sun', g.nests[0].at, -0.6], ['rose', g.nests[1].at, -2.4], ['tit', g.nests[2].at, -0.4]].map(([k, p, yaw], i) => { const q = this.add(new Bird(k, { size: { red: 0.7, sun: 0.52, rose: 0.55, tit: 0.54 }[k], seed: i + 5, shadow: i === 0 })); q.perch(p, yaw); return { b: q, at: p, i }; }); g.spot('red').off = true; this.flock = new Flock(b); this.tickers((dt) => this.flock.update(dt));
    // a magic cat asleep after the night's work, his white sheet folded beside him
    const bed = this.bed = new Group(); bed.scale.setScalar(1.24); g.arm.cat.sit(-3.55, bed.position).y -= 0.03; this.scene.add(bed); const c = this.cat = new Cat('papa', { mode: 'loaf', seed: 7, shells: Math.max(5, Math.round(this.tier.shells * 0.7)) }); c.yaw = Math.PI + 0.16; c.sleepy = 1; c.lids = 0.02; c.idle = false; c.lookK = 0; c.wag = 0.08; bed.add(c.group); this.tickers((dt) => c.update(dt)); { const q = g.arm.cat.sit(-5.1); this.scene.add(solid([[new BoxGeometry(0.34, 0.07, 0.3), '#fffaf0', at(q.x, q.y + 0.03, q.z, 0, 0.3, 0.05)], [new BoxGeometry(0.3, 0.06, 0.26), '#f4eddd', at(q.x, q.y + 0.09, q.z, 0, 0.1, 0.03)]])); }
    this.eye = V(0, 0, 0); this.sp = 0; this.notes = 0; this.f3 = { n: V(0, 0, 1) }; this.t1 = V(0, 0, 0); this.t2 = V(0, 0, 0); this.roll = 0; this._head = V(0, 0, 0);
    this._extras(); this._toys(); b.perch(() => this.onHead(), -0.5); this.cam.cut(this.page()); this.cam.focus = () => b.pos; this.wind_ = null;
  }
  get up() { return this.cam.vh > this.cam.vw; }
  onLang(l) { this.grove.say(l); }
  // the top of the reader's head: where Inese drew the bird
  onHead() { const p = this.grove.sailor.headAt(this._head); p.y += 0.4; p.x += 0.02; p.z += 0.02; return p; }
  page() { return this.up ? { at: [4.9, 7.0, 0], w: 10.6, h: 13, pitch: 0.03, yaw: 0, fov: 44 } : { at: [4.9, 6.35, 0], w: 18.2, h: 12.0, pitch: 0.03, yaw: 0, fov: 32 }; }

  // things for the way down (dandelion clocks as big as the bird), the bow, biscuits
  _extras() {
    const g = this.grove, r = (i) => hash(i * 71 + 3), parts = []; for (let i = 0; i < 34; i++) { const y = 1 - 2 * (i + 0.5) / 34, q = Math.sqrt(1 - y * y), a = i * 2.39996, d = V(Math.cos(a) * q, y, Math.sin(a) * q), s = new CylinderGeometry(0.006, 0.006, 0.5, 3), k = new Quaternion().setFromUnitVectors(V(0, 1, 0), d), m = new Matrix4().compose(d.clone().multiplyScalar(0.27), k, V(1, 1, 1)); parts.push([s, '#fffdf2', m]); for (let j = 0; j < 3; j++) parts.push([new BoxGeometry(0.17, 0.006, 0.012), '#ffffff', new Matrix4().compose(d.clone().multiplyScalar(0.53), k.clone().multiply(new Quaternion().setFromAxisAngle(V(0, 1, 0), j * 1.05)), V(1, 1, 1))]); } parts.push([new IcosahedronGeometry(0.06, 1), '#c9a86a', null]);
    const one = solid(parts, { thin: 0.4 }), n = 11, m = this.clocks = new InstancedMesh(one.geometry, one.material, n); m.boundingSphere = new Sphere(V(0, 0, 0), 1e5); this.scene.add(m); const P = V(0, 0, 0), D = V(0, 0, 0); this.puffs = Array.from({ length: n }, (_, i) => { const u = 0.17 + i * 0.066, side = [0, -1.5, 1.6, 0.6, -1.7, 1.4, -0.5, 1.7, -1.4, 0.7, 0][i], h = [0.3, 0.5, -0.4, 0.8, 0, 0.6, -0.5, 0.2, 0.7, 0, 0.3][i]; g.rail.getPointAt(u, P); g.rail.getTangentAt(u, D); const l = Math.hypot(D.x, D.z) || 1; return { u, at: V(P.x - D.z / l * side, P.y + h, P.z + D.x / l * side), k: 1, s: 1.15 + r(i) * 0.35, ph: r(i + 9) * 6 }; }); m.visible = false;
    // a knitted bow for the very top
    const bow = this.bow = new Group(), loop = (s) => new TorusGeometry(0.34, 0.12, 8, 18).scale(1.15, 0.78, 0.8).translate(s * 0.4, 0, 0); bow.add(solid([[loop(1), '#e2453a', null], [loop(-1), '#f6b92f', null], [new IcosahedronGeometry(0.17, 2), '#3f7fd0', null], [new BoxGeometry(0.26, 0.9, 0.07), '#e2453a', at(0.26, -0.55, 0, 0, 0, 0.35)], [new BoxGeometry(0.26, 0.8, 0.07), '#f6b92f', at(-0.24, -0.5, 0.02, 0, 0, -0.3)]], { grain: 1, scale: 1.4 })); bow.position.set(0.14, 54.2, 0.12); bow.scale.setScalar(0.001); this.scene.add(bow);
    this.bow.k = { x: 0, v: 0, t: 0 }; this.tickers((dt) => { const k = this.bow.k; k.v += ((k.t - k.x) * 120 - k.v * 11) * dt; k.x += k.v * dt; bow.scale.setScalar(Math.max(0.001, k.x)); bow.rotation.z = Math.sin(this.t * 2) * 0.06; });
    // a biscuit for every reader
    this.cakes = [['flame', 'L'], ['girl', 'R'], ['sailor', 'R']].map(([who, hand], i) => { const d = g[who], h = new Group(), c = solid([[new CylinderGeometry(0.115, 0.12, 0.04, 14), '#d99a4e', null], ...[[0.04, 0.03], [-0.05, 0.02], [0.0, -0.055], [0.06, -0.03], [-0.03, 0.07]].map((q) => [new IcosahedronGeometry(0.017, 0), '#5b3320', at(q[0], 0.024, q[1])])]); h.add(c); h.visible = false; this.scene.add(h); return { d, hand, h, i }; });
    this.pages = []; this.mates = [-1, 1].map((q) => { const m = this.add(new Bird('swallow', { size: 0.56, seed: q + 7, shadow: false, nap: Math.min(3, Bird.nap) })); m.q = q; m.group.visible = false; return m; });
    this.tales = {}; for (const k of ['animals', 'adventures', 'sea']) { const q = this.tales[k] = this.book({ k, tale: { animals: 'hedgehog', adventures: 'elephant', sea: 'train' }[k] }); q.group.visible = false; this.scene.add(q.group); }
  }
  _toys() {
    const g = this.grove, a = this.audio, L = (p, k) => { g.u.uWake.value[(g._w = (g._w + 1) % 6)].set(p.x, p.y, p.z, 1.6); this.fx.burst('leaves', p, k || 1.4); a.sfx.rustle(); };
    for (const p of [V(-5.6, 11.4, 1.7), V(3.2, 12.6, 1.4), V(8.0, 11.6, 1.9), V(13.4, 11.2, 2.0), V(-2.6, 16.8, 2.4)]) this.toy(p, 1.6, () => L(p));
    for (const k of ['flame', 'girl']) { const d = g[k]; this.toy(() => d.headAt(this.t1), 0.55, () => { d.wave(1.6); d.mood = 'happy'; a.sfx.giggle(); d.look = this.b.pos; this.later(2.4, () => { d.mood = 'open'; d.look = d.down; }); }); }
    this.toy(() => g.hammock.on(0.7, 0.8, this.t1), 1.0, () => { g.hammock.push(0.7); a.sfx.swish(); a.chordNote(1); }); for (const k in g.bags) { const q = g.bags[k]; this.toy(() => q.mouth(this.t1).setY(q.o.at.y - 1.0), 0.7, () => { q.push(0.6, 1.4); a.sfx.paper(); a.scaleNote(3); }); }
    this.toy(() => this.cat.toWorld(this.cat.anchor('back', this.t1)), 0.7, () => { a.sfx.purr(1.6); this.cat.act('ears'); this.fx.burst('hearts', this.cat.toWorld(this.cat.anchor('headTop', V(0, 0, 0)))); }); for (const f of this.friends) this.toy(() => f.b.pos, 0.45, () => { f.b.act('sing'); a.sfx.chirp(0, 2300 + f.i * 260); a.chordNote(f.i + 1); });
    this.kids = ['rose', 'curly', 'nan'].map((k) => { const d = g[k]; return this.toy(() => d.headAt(this.t1), 0.6, () => { d.cheer(); a.sfx.giggle(); }); }); this.toy(V(0, 4.4, 2), 1.4, () => { a.sfx.knock(); this.fx.burst('leaves', V(-1, 10, 2.5), 1.6); });
  }
  goHome() { this.grove.foot.visible = false; for (const t of this.kids) t.on = false; }
  every(fn) { const o = { update: fn }; this.things.push(o); return () => { const i = this.things.indexOf(o); if (i >= 0) this.things.splice(i, 1); }; }
  later(sec, fn) { this.wait(sec).then(fn).catch(() => {}); }

  // travel to a shot by the short way round, however many times the tree has been circled
  look(s, sec, e) { const c = this.cam.cur; c.yaw = (s.yaw || 0) + wrap(c.yaw - (s.yaw || 0)); return this.cam.move(s, sec, e); }

  // ── what the flying sounds like ──
  heard(k, d) {
    const a = this.audio, pan = clamp((this.cam.project(this.b.pos).x / this.cam.vw) * 1.6 - 0.8, -0.8, 0.8);
    if (k === 'beat') a.noise({ type: 'bandpass', freq: 700, freqTo: 1500, q: 0.9, dur: 0.1, vel: 0.02, attack: 0.03, pan }); else if (k === 'off') a.sfx.flutter(pan); else if (k === 'turn') a.noise({ type: 'bandpass', freq: 500, freqTo: 1300, q: 1.1, dur: 0.4, vel: 0.045, attack: 0.15, pan });
    else if (k === 'land') { a.sfx.land(pan, true); const p = this.b.feet(this.t1); if (d.on && !d.on.calm) { this.fx.burst('leaves', p, 0.4); } }
  }

  // ── the eye that flies along ── it breathes with the speed, turns with the tree and leans a little into the bends
  flight(sec) { const s = this.shotFly(); s.yaw = wrap(this.cam.cur.yaw); this.cam.follow(s, { soft: 0.34, lead: 0.4, in: sec === undefined ? 1.5 : sec }); this.fs = this.cam.shot; }
  shotFly() { const u = this.up; return { at: () => this.eye.copy(this.b.pos).setY(Math.max(this.b.pos.y + 0.25, 1.9)), w: u ? 4.3 : 5.6, h: u ? 4.4 : 3.3, pitch: 0.07, yaw: 0, fov: u ? 46 : 34 }; }
  tick(dt) {
    super.tick(dt); if (this._was && !this.auto) this.w.drive(0, 0); this._was = this.auto; const b = this.b, S = this.fs, v = b.vel.length(); this.sp += (clamp01(v / 6) - this.sp) * (1 - Math.exp(-dt * 1.6)); this.grove.near(b.pos, b.vel, this.cam.cam, b.air); this.grove.above(this.cam);
    if (S && this.cam.shot === S) { const n = this.grove.air(b.pos, this.f3).n, d = wrap(Math.atan2(n.x, n.z) - S.yaw), u = this.up, high = smooth(clamp01((b.pos.y - 34) / 9)) * (1 - smooth(clamp01((b.pos.y - 48) / 5))); this.yawV = lerp(this.yawV || 0, d * 2.3, 1 - Math.exp(-dt * 4)); S.yaw += this.yawV * dt; S.w = lerp(u ? 4.1 : 5.0, u ? 5.0 : 6.4, this.sp) * (1 + 0.4 * high); S.h = lerp(3.0, 3.8, this.sp) * (1 + 0.4 * high); S.pitch += (0.07 - b.vel.y * 0.012 - high * 0.1 - S.pitch) * (1 - Math.exp(-dt * 1.4)); }
    this.roll += ((this.reduced ? 0 : b.s.roll.x * 0.075 * this.sp) - this.roll) * (1 - Math.exp(-dt * 2.4)); if (this.cam.fol) this.cam.shot.roll = this.roll;
    // the scarf follows the beak
    if (this.winding && b.air) { const A = this.grove.A, p = b.pos, y = Math.min(p.y, 43); this.sa += wrap(Math.atan2(p.x - A.x(y), p.z - A.z(y)) - this.sa); this.grove.scarf.wind(this.sa, y); const k = Math.floor((p.y - 2) / 2.6); if (k > this.notes) { this.notes = k; this.audio.scaleNote(k % 12, { vel: 0.4, inst: 'box' }); this.fx.burst('petals', p, 0.5); } }
    { const p = this.cam.project(this.t1.set(-3.6, 12.9, 2.9)), k = 260; this.bed.visible = p.z < 1 && p.x > -k && p.x < this.cam.vw + k && p.y > -k && p.y < this.cam.vh + k; }            // (a cat is a great many triangles: only while he can be seen)
    // petals in the air show the way to whatever is asked
    const w = this.want; if (w && w.kind === 'free' && w.lead && b.air && (this._pt = (this._pt || 0) - dt) < 0) { this._pt = 0.22; const q = w.lead(), o = this.grove.toward(b.pos, q, this._o || (this._o = {})), n = this.f3.n, l = Math.hypot(o.x, o.y) || 1, x = o.x / l, y = o.y / l; if (l > 2.5) this.fx.one({ x: b.pos.x + n.z * x * 1.3 + n.x * 0.3, y: b.pos.y + y * 1.3, z: b.pos.z - n.x * x * 1.3 + n.z * 0.3, kind: 'petal', color: ['#ffffff', '#ffd0e2', '#fff2b0'], size: 0.075, vx: n.z * x * 5.5, vy: y * 5.5, vz: -n.x * x * 5.5, spread: 0.7, drag: 0.7, flip: true, wind: 0.4, life: 1.5 }); }
  }

  // fly to one of `list` ({at, yaw, land}); resolves with the one that was reached
  toOne(list, o) {
    const w = this.w, b = this.b, t = V(0, 0, 0), P = (q) => b._at(q.at, t); let cur = null, done = false; const near = () => { let best = null, d = 1e9; for (const q of list) { const e = b.pos.distanceTo(P(q)) - (q === cur ? 1.5 : 0); if (e < d) { d = e; best = q; } } return (cur = best); }; w.goals = list; w.frozen = false;
    return this.ask(Object.assign({ kind: 'free', r: 0.8, at: () => P(near()), lead: () => P(near()), test: () => { for (const q of list) if (q.land === false ? this.grove.toward(b.pos, P(q), this._o2 || (this._o2 = {})) && Math.hypot(this._o2.x, this._o2.y) < (q.near || 1.25) && b.pos.distanceTo(t) < 5 : w.sitting && !b.path && w.on_ === q) { done = true; w.goals = null; w.way = null; this._ok(q); return false; } return false; },
      tap: (p) => { let best = null, d = 1.25; for (const q of list) { const e = this.near(p, q.at, 0.8); if (e < d) { d = e; best = q; } } if (!best) return false; w.go(best); return true; }, act: (down) => { if (down) w.go(near()); }, auto: () => { if (done) return; const q = near(); if (!w.way && !b.path && w.on_ !== q) w.go(q); } }, o || {}));
  }
  // a touch anywhere in the air: the bird flies there
  onTap(p) { const w = this.w, b = this.b; if (w.frozen || this.walker !== w) return false; const q = this.unproject(p, b.pos); const low = this.winding ? Math.max(1.2, this.won - 1.5) : 1.2; q.y = clamp(q.y, low, 55); let best = null, d = 1.5; for (const s of this.grove.perches) { if (s.off) continue; const e = b._at(s, this.t2).distanceTo(q); if (e < d && this.t2.y > low - 0.5) { d = e; best = s; } } w.go(best || { at: q, air: true }); return true; }

  async run() {
    const a = this.audio, q = this.host.game && this.host.game.q ? this.host.game.q.get('at') : null, from = Math.max(0, PARTS.indexOf(q)); a.play('library'); a.ambience('day'); a.setIntensity(0.55);
    this.tickers(() => { if (!this.wind_ && a.ready) this.wind_ = a.loop('wind'); if (this.wind_) { const v = this.b.air ? clamp01((this.b.vel.length() - 2) / 11) : 0; this.wind_.set(v * 0.55, v * 0.7); } });
    this.before(from); for (let i = from; i < PARTS.length; i++) await this[PARTS[i]]();
  }
  // everything as it is when part i begins (for starting in the middle)
  before(i) {
    const g = this.grove, b = this.b, f = (p, yaw) => { b.perch(p, yaw); this.w.fly = false; }; if (i <= 0) return; if (i >= 1) { this.say(0, { wait: false }); g.scarf.lay(0.42 - TAU, 0.95, 1.75, 1); this.sa = 0.42; f(V(2.2, 2.1, 5.2), 2.4); } if (i >= 2) { g.scarf.lay(0.42 - TAU, 0.95, 43, 5.4); g.scarf.end = (e) => e.copy(this.bow.position); this.bow.k.t = 1; g.bloom = 1; f(g.spot('top').at, -0.5); this.cam.cut(this.shotFly()); this.cam.snap(); } if (i >= 3) this.goHome(); if (i >= 4) { f(this.hamSeat(), Math.PI + 0.5); this.cam.cut(this.page()); } if (i >= 5) { this.asleep(1); f(g.spot('twigB').at, -0.4); }
    if (i >= 6) { for (const k of ['animals', 'adventures', 'sea']) { const o = this.bagPlan(k); this.hang(o, true); } this.asleep(0); } if (i >= 7) for (const q of this.friends) { q.b.perch(V(-6.5 + q.i * 0.7, 12.9, 3), 0.2); this.flock.join(q.b); } if (i >= 9) { this.flock.away(); }
  }

  // ── 0 · her picture, and the scarf ──
  async intro() {
    const g = this.grove, b = this.b, a = this.audio, S = g.scarf, R = g.rose; S.lay(0.42 - TAU, 0.95, 1.75, 1); const hands = V(0, 0, 0), h2 = V(0, 0, 0), held = (o) => { R.hand('L', hands); R.hand('R', h2); return (o || V(0, 0, 0)).copy(hands).add(h2).multiplyScalar(0.5); }; R.arms.L = R.arms.R = 'up'; R.look = b.pos; S.end = (o) => { held(o); o.y += 0.02; return o; }; g.nan.look = R.pos.clone().setY(1.6); g.nan.arms.L = g.nan.arms.R = 'clap';
    this.say(0); await this.wait(2.6); this.look(this.up ? { at: () => this.eye.copy(b.pos).add(V(0.5, 0.0, 0)), w: 3.3, h: 3.4, pitch: 0.06, yaw: 0.05, fov: 40 } : { at: () => this.eye.copy(b.pos).add(V(0.7, -0.05, 0)), w: 4.6, h: 2.7, pitch: 0.06, yaw: 0.05, fov: 32 }, 3.0); g.sailor.book.turn(); a.sfx.paper(); await this.wait(2.7); b.act('stretch'); await this.wait(1.2); b.act('sing', { dur: 1.3 }); a.sfx.chirp(0, 2700); a.playerNote({ vel: 0.5 }); await this.wait(1.2);
    b.look = held(); R.wave(0.1); await this.wait(0.5); b.look = null; this.flight(1.8); this.w.frozen = false; this.leash = 8; const spot = { at: () => { held(this.t2); this.t2.y += 0.1; return this.t2; }, yaw: 2.5, near: 1.6, calm: true };
    await this.toOne([spot], { text: this.host.touch ? T.fly : T.flyKeys, after: 0, r: 1.0 }); this.w.frozen = true; this.w.stop(); R.mood = 'happy'; a.sfx.giggle(); b.look = null; await this.wait(0.25); b.act('peck', { n: 1, dur: 0.7 }); a.sfx.pop(); await this.wait(0.42); S.end = (o) => b.beak(o); this.sa = 0.42; this.w.on_ = null;
  }
  // ── 1 · round and round and up ──
  async climb() {
    const g = this.grove, a = this.audio, w = this.w, b = this.b, S = g.scarf; if (!S.end) S.end = (o) => b.beak(o); if (this.fs !== this.cam.shot) this.flight(0.4); this.winding = true; this.won = b.pos.y; this.notes = 0; this.leash = 8; for (const d of [g.rose, g.curly, g.nan]) { d.arms.L = d.arms.R = 'down'; d.cheer(); d.look = b.pos; } a.setIntensity(0.9); this.say(1, { wait: false }); const top = g.spot('top'); top.near = 3.4; top.calm = true;
    this.tickers(() => { if (!this.winding) return; if (b.pos.y > 24 && g.foot.visible) this.goHome(); g.small(b.pos.y < 30); });
    await this.toOne([top], { text: T.wind, after: 0.2, lead: null, at: () => { const n = this.f3.n; return b.pos.y > 47 ? b._at(top.at, this.t2) : this.t2.set(b.pos.x - n.z * 1.3, b.pos.y + 1.5, b.pos.z + n.x * 1.3); }, act: (d) => { if (b.pos.y > 47) { if (d) w.go(top); } else w.drive(d ? -0.7 : 0, d ? -0.7 : 0); },
      tap: (p) => { if (this.near(p, this.spot(this.t1), 1.3) > 1.3) return false; const n = this.f3.n, low = b.pos.y < 17; if (b.pos.y > 47) w.go(top); else w.go({ at: V(low ? Math.max(b.pos.x - 1.8, -6) : b.pos.x - n.z * 1.8, Math.min(b.pos.y + 4.4, 53), b.pos.z + (low ? 0 : n.x * 1.8)), air: true }); return true; },      // (a tap on the paw: a good stretch further)
      auto: () => { if (!b.path) { const y = b.pos.y; if (y < 17) w.drive(b.pos.x > -5.5 ? -0.75 : 0, b.pos.x > -5.5 ? -0.5 : -0.8); else w.drive(y < 50 ? -0.9 : -0.2, y < 46 ? -0.42 : -0.75); } } }); w.frozen = true; w.stop(); this.winding = false;
  }
  // ── the top ── a bow, and the old tree is so pleased that it blossoms
  async top() {
    const g = this.grove, a = this.audio, b = this.b; if (!g.bloom) { b.act('peck', { n: 2, dur: 0.8 }); await this.wait(0.55); g.scarf.end = (e) => e.copy(this.bow.position); this.bow.k.t = 1; a.sfx.pop(); this.fx.burst('stars', this.bow.position, 1.4); a.sfx.bell(); await this.wait(0.7); }
    this.leash = 0; b.act('sing', { dur: 2.2 }); a.sfx.chirp(0, 2600); this.tween(5.0, (k) => { g.bloom = Math.max(g.bloom, k); }, ease.inOutSine).catch(() => {}); a.sfx.shimmer(); this.later(0.5, () => a.sfx.rise()); this.cam.farBlur = 0.5; this.cam.focus = null; this.look(this.up ? { at: [0.5, 28, 0], w: 30, h: 62, pitch: 0.06, yaw: 0.06, fov: 50 } : { at: [2.5, 28.4, 0], w: 44, h: 61, pitch: 0.06, yaw: 0.06, fov: 46 }, 4.2, ease.inOutCubic); await this.wait(1.2); this.fx.burst('petals', V(0, 54, 1), 2); this.goHome(); g.small(false); await this.wait(3.4); a.sfx.fanfare(); await this.wait(2.6);
    this.cam.farBlur = 1;
  }
  // ── 2 · down through the great tree street ──
  async ride() {
    const g = this.grove, a = this.audio, b = this.b, L = g.railL, R = g.rail, P = V(0, 0, 0), D = V(0, 0, 0), side = V(1, 0, 0), s = { x: 0, y: 0, vx: 0, vy: 0, u: 0, v: 3.4, ix: 0, iy: 0 }; this.w.frozen = this.w.off = true; const hero = { pos: b.pos, frozen: false, drive: (x, z) => { s.ix = x; s.iy = -z; } }, u = this.up; this.hero(hero); this.clocks.visible = true; g.street.visible = true;
    this.cam.focus = () => b.pos; R.getTangentAt(0.01, D); const yaw0 = Math.atan2(-D.x, -D.z), shot = { at: () => this.eye.copy(b.pos).addScaledVector(D, 1.5).setY(b.pos.y + 0.28 + D.y * 0.8), w: u ? 4.0 : 5.4, h: 3.0, pitch: 0.34, yaw: yaw0, fov: u ? 62 : 48 }; this.look(Object.assign({}, shot, { at: () => this.eye.copy(b.pos).setY(b.pos.y + 0.3) }), 2.6, ease.inOutCubic); b._wy = Math.PI / 2; this.later(1.4, () => this.say(2, { wait: false })); await this.wait(2.5); b.act('stretch', { dur: 0.7 }); await this.wait(0.55);
    // a pair of swallows for company
    const mates = this.mates; for (const m of mates) { m.group.visible = true; m.air = true; m.at = null; m.place(-9 * m.q, 44, -14, 0); }
    b.at = null; b.air = true; b.flap = true; b.phase = 0.6; b.heading = null; this.w.fly = false; a.sfx.whoosh(0.7); a.setIntensity(1); this.cam.follow(shot, { soft: 0.1, lead: 0.06, in: 1.6 }); const S = this.cam.shot; let over = false;
    const step = (dt) => {
      if (over) return; R.getPointAt(Math.min(1, s.u), P); R.getTangentAt(Math.min(1, s.u), D); s.v += ((-D.y * 13 + 5.2) - (s.v - 6.5) * 0.75 + (s.u < 0.05 ? 5 : 0) - Math.max(0, s.u - 0.9) * 60) * dt * 0.62; s.v = clamp(s.v, 4.2, 15.5); s.u += s.v * dt / L; const l = Math.hypot(D.x, D.z) || 1; side.set(-D.z / l, 0, D.x / l); const lim = 2.7 * smooth(clamp01(s.u / 0.06)) * smooth(clamp01((1 - s.u) / 0.08));
      let tx = s.ix * lim, ty = s.iy * lim * 0.62; for (const q of this.puffs) if (q.k > 0.5) { const du = (q.u - s.u) * L; if (du > 0 && du < 11) { const e = this.t1.copy(q.at).sub(P); e.addScaledVector(D, -e.dot(D)); const ex = e.dot(side), ey = e.y, pull = this.auto ? 0.95 : Math.hypot(ex - s.x, ey - s.y) < 1.7 ? 0.55 : 0; tx = lerp(tx, ex, pull); ty = lerp(ty, ey, pull); } }
      s.vx += ((tx - s.x) * 7.5 - s.vx * 4.6) * dt; s.vy += ((ty - s.y) * 6.5 - s.vy * 4.4) * dt; s.x += s.vx * dt; s.y += s.vy * dt; b.pos.copy(P).addScaledVector(side, s.x); b.pos.y = Math.max(1.4, b.pos.y + s.y);
      const y1 = Math.atan2(-D.x, -D.z); S.yaw += wrap(y1 - S.yaw) * (1 - Math.exp(-dt * 3.2)); S.pitch += (0.09 + Math.max(0, -Math.asin(clamp(D.y, -1, 1))) * 0.66 - S.pitch) * (1 - Math.exp(-dt * 2.6)); this.cam.farBlur = lerp(this.cam.farBlur, 0.045, 1 - Math.exp(-dt * 3)); this.cam.nearBlur = 0.4; S.fov = lerp(S.fov, (u ? 60 : 46) + clamp01((s.v - 6) / 9) * 12, 1 - Math.exp(-dt * 1.8));
      for (const m of mates) { const e = 3.4 + m.q * 0.6 + Math.sin(this.t * 0.8 + m.q) * 0.9, uu = Math.min(1, s.u + e / L); if (s.u > 0.86) { m.pos.y += 5 * dt; m.pos.x += m.q * 3 * dt; m.pos.z -= 5 * dt; continue; } R.getPointAt(uu, this.t1); this.t1.addScaledVector(side, m.q * (1.9 + 0.5 * Math.sin(this.t * 1.7 + m.q * 2))); this.t1.y += 0.7 + 0.5 * Math.sin(this.t * 1.3 + m.q * 3); m.pos.lerp(this.t1, 1 - Math.exp(-dt * 3.4)); }
      { const near = s.u > 0.5; g.crownA.visible = g.crownB.visible = near; g.small(near); }              // (what lies under the crown is not seen from up there)
      for (const h of g.naps) if (!h.rang && h.mid.distanceTo(b.pos) < 5.2) { h.rang = true; h.push(0.75); a.chordNote(++this.notes % 6, { vel: 0.42 }); for (let i = 0; i < 3; i++) this.fx.one({ at: h.mid, jit: 0.8, kind: 'note', color: ['#ffffff', '#ffe9a0', '#bfe0ff'], size: 0.17, vy: 1.1, spread: 0.4, spin: 0.6, life: 2.2, delay: i * 0.16 }); }
      if (s.v > 9 && (this._tr = (this._tr || 0) - dt) < 0) { this._tr = 0.05; for (const q of [-1, 1]) this.fx.one({ x: b.pos.x + side.x * q * 0.62, y: b.pos.y + 0.05, z: b.pos.z + side.z * q * 0.62, kind: 'dot', color: '#ffffff', size: 0.05, alpha: 0.55, life: 0.5, drag: 0, grow: -0.5 }); }
      if (s.u >= 1 && !over) { over = true; }
    };
    const off = { update: step }; this.things.splice(this.things.indexOf(b), 0, off); const spin = () => { const M = new Matrix4(), Q = new Quaternion(), Y = V(0, 1, 0); this.puffs.forEach((p, i) => { if (p.k > 0.5 && p.at.distanceTo(b.pos) < 1.35) { p.k = 0; a.playerNote({ vel: 0.62 }); a.sfx.sparkle(); this.fx.emit({ n: 20, at: p.at, kind: i % 2 ? 'spark' : 'feather', color: ['#ffffff', '#fffbe6'], size: 0.085, spread: 2.4, vx: D.x * s.v * 0.75, vy: D.y * s.v * 0.75 + 0.4, vz: D.z * s.v * 0.75, drag: 0.9, wind: 0.8, flip: true, life: 2.0 }); } const k = p.sc = lerp(p.sc === undefined ? 1 : p.sc, p.k, 0.35); M.compose(p.at, Q.setFromAxisAngle(Y, this.t * 0.4 + p.ph), this.t1.setScalar(p.s * Math.max(0.0001, k))); this.clocks.setMatrixAt(i, M); }); this.clocks.instanceMatrix.needsUpdate = true; }, stop = this.every(spin);
    await this.ask({ kind: 'free', at: () => this.t2.copy(b.pos).addScaledVector(D, 3), r: 1, text: T.glide, after: 0, paw: 1.2, quiet: true, eager: true, test: () => over, auto: () => {} }); const i = this.things.indexOf(off); if (i >= 0) this.things.splice(i, 1); stop(); this.clocks.visible = false;
    // out into the light, and down onto the edge of the hammock
    b.vel.copy(D).multiplyScalar(s.v); this.w.off = false; this.cam.farBlur = this.cam.nearBlur = 1; this.w.v.copy(b.vel); this.w.fly = false; this.hero(this.w); this.w.land({ at: () => this.hamSeat(), yaw: Math.PI + 0.55, calm: true }, { speed: 5 }); this.look(this.shotRock(), 2.4); this.later(2, () => { for (const m of mates) this.remove(m); }); await this.until(() => this.w.sitting, 5); g.hammock.push(0.5); g.hammock.sit(0.7); a.sfx.swish();
  }
  hamSeat() { const p = this.grove.hammock.on(0.7, 0.92, this._hs || (this._hs = V(0, 0, 0))); p.y += 0.02; return p; }
  shotRock() { return this.up ? { at: [5.8, 5.5, 0.9], w: 4.7, h: 5, pitch: 0.12, yaw: 0.06, fov: 40 } : { at: [5.9, 5.45, 0.9], w: 6.4, h: 3.7, pitch: 0.12, yaw: 0.06, fov: 32 }; }
  asleep(k) { const S = this.grove.sailor; S.book.lower = k; S.mood = k > 0.8 ? 'sleep' : k > 0.55 ? 'yawn' : k > 0.3 ? 'wistful' : 'open'; }
  async rock() {
    const g = this.grove, a = this.audio, h = g.hammock, S = g.sailor; if (!this.w.sitting) this.b.perch(() => this.hamSeat(), Math.PI + 0.55); this.w.frozen = true; a.setIntensity(0.5); this.b.look = S.headAt(V(0, 0, 0)); await this.wait(0.9); let dir = 0, n = 0;
    await this.ask({ kind: 'hold', at: () => this.t1.copy(this.b.pos), r: 1.3, sec: 5.2, keep: true, text: T.rock, after: 0.2, paw: 0.6, on: (k, on) => { if (on) { h.v += (Math.sign(h.v) || 1) * 0.018 * (1 - Math.abs(h.ang) / 0.42); if (Math.random() < 0.04) this.b.act('beg', { dur: 0.5 }); } const q = Math.sign(h.v); if (q !== dir && Math.abs(h.ang) > 0.12) { dir = q; n++; a.playerNote({ vel: 0.45, inst: 'glass' }); a.sfx.swish(); if (k > 0.35) this.fx.one({ at: S.headAt(V(0, 0, 0)), kind: 'note', color: ['#ffffff', '#cfe4ff'], size: 0.13, vy: 0.7, spin: 0.4, life: 2.2 }); } this.asleep(k); } });
    this.asleep(1); a.sfx.yawn(true); this.b.look = null; await this.wait(1.6); this.b.act('fluff');
  }

  // ── 3 · the libraries ──
  bagPlan(k) { const g = this.grove; return { animals: { k, bag: g.bags.animals, arm: g.arm.red, seats: [4.28, 4.6, 3.05, 2.72, 2.4], page: V(2.9, 10.9, 3.9), end: V(-6.0, 7.28, 2.5), who: g.flame, yaw: 0.25 }, adventures: { k, bag: g.bags.adventures, arm: g.arm.yellow, seats: [6.95, 6.66, 8.1, 8.42, 8.74], page: V(6.9, 11.0, 4.3), end: V(8.25, 9.98, 3.2), who: g.girl, yaw: -0.12 }, sea: { k, bag: g.bags.sea, arm: g.arm.sea, seats: [14.74, 15.04, 13.46, 13.14, 12.82], page: V(13.9, 9.7, 3.9), end: V(4.95, 8.3, 2.06), who: g.sailor, yaw: 0.1 } }[k]; }
  async bags() {
    const g = this.grove, a = this.audio, b = this.b; this.say(3, { wait: false }); this.flight(1.6); a.setIntensity(0.8); const left = ['animals', 'adventures', 'sea'].map((k) => { const o = this.bagPlan(k); o.at = () => o.bag.rim(this.t2); o.near = 1.6; return o; });
    while (left.length) { const o = await this.toOne(left, { text: T.bags, after: 0.6 }); left.splice(left.indexOf(o), 1); this.w.frozen = true; this.w.stop(); await this.open(o); this.flight(1.3); }
  }
  // books burst out, circle and sit down; one of them opens in the air, a page of night stands up in it and a tale is drawn there
  async open(o) {
    const g = this.grove, a = this.audio, B = o.bag, m = B.mouth(V(0, 0, 0)), b = this.b; B.gape = 1; B.push(0.5, -1.2); a.sfx.rustle(); await this.wait(0.35); g.books.burst(m, (i) => o.arm.sit(o.seats[i]).add(V(0, 0.03, 0)), { n: Math.round(g.books.n / 3), life: 2.4, round: { at: V(m.x, m.y + 0.6, m.z + 0.6), r: 1.35 } }); a.sfx.flutter(); a.sfx.rise(); for (let i = 0; i < 4; i++) this.later(0.15 + i * 0.16, () => a.sfx.flutter()); this.fx.emit({ n: 10, at: m, kind: 'scrap', color: ['#fff8e6', '#ffe9b0'], size: 0.09, spread: 1.6, vy: 2.2, grav: -1.4, flip: true, life: 1.8 });
    if (o.k === 'sea') { this.fx.burst('splash', m, 1.2); a.sfx.splash(); } const S = 0.86, mid = o.page.clone(), look = V(lerp(m.x, mid.x, 0.8), lerp(m.y, mid.y, 0.76) + 0.6, mid.z); this.look(this.up ? { at: look, w: 3.7, h: 5.2, pitch: 0.03, yaw: o.yaw, fov: 42 } : { at: look, w: 6.0, h: 4.4, pitch: 0.03, yaw: o.yaw, fov: 34 }, 1.7); b.look = mid;
    // the book that has a tale in it
    const book = this.tales[o.k], P = book.group, n = book.page; P.visible = true; P.position.copy(m); P.scale.setScalar(0.01); const p0 = m.clone(); await this.tween(1.15, (k) => { P.position.lerpVectors(p0, mid, k); P.position.y += Math.sin(Math.PI * k) * 0.5; P.scale.setScalar(lerp(0.12, S, k)); P.rotation.y = (1 - k) * 5; book.flap = 1 - k; }, ease.inOutCubic); book.open = 1; a.sfx.paper(); await this.wait(0.2); n.up = 1; a.sfx.pop(); this.fx.burst('stars', V(mid.x, mid.y + 0.7, mid.z + 0.2), 0.8); await this.wait(0.45); n.chalk.draw(2.3); a.sfx.chalk(1.7); a.sfx.shimmer(); this.fx.burst('letters', mid, 0.7); await this.wait(2.75); a.sfx.bell(); if (this.host.game) this.host.game.keep(book.tale); await this.wait(0.9);
    await this.hang(o, false, book);
  }
  book(o) {
    const c = { animals: '#4fa8c4', adventures: '#f3c43a', sea: '#e2392c' }[o.k], G = new Group(), half = [-1, 1].map((q) => { const h = new Group(), m = solid([[new BoxGeometry(1.24, 0.06, 1.0), c, at(q * 0.62, 0, 0)], [new BoxGeometry(1.16, 0.12, 0.92), '#fff8e6', at(q * 0.6, 0.09, 0)], ...Array.from({ length: 6 }, (_, i) => [new BoxGeometry(0.8 - (i % 3) * 0.14, 0.004, 0.03), '#a99a88', at(q * 0.6, 0.152, -0.34 + i * 0.13)])]); h.add(m); G.add(h); return h; }); const page = new NightPage(taleById(o.tale), { size: 1 }), k = { group: G, page, tale: o.tale, open: 0, flap: 1, k: 0 }; page.group.position.set(0, 0.12, -0.05); G.add(page.group);
    k.t = { update: (dt) => { k.k += (k.open - k.k) * (1 - Math.exp(-dt * 7)); const an = lerp(1.25 + 0.5 * k.flap * Math.sin(this.t * 17), 0.1, k.k); half[0].rotation.z = -an; half[1].rotation.z = an; if (!k.free) page.update(dt); } }; this.things.push(k.t); return k;
  }
  // the book flies into the reader's hands; its page of night stays in the tree, hung up on a thread
  async hang(o, quick, book) {
    const g = this.grove, a = this.audio, k = book || this.tales[o.k], n = k.page, D = o.who; if (quick) { k.group.visible = true; n.up = 1; n.k = 1; n.chalk.set(1); k.group.position.copy(o.page); k.group.updateMatrixWorld(true); }
    this.scene.attach(n.group); k.free = true; this.every((dt) => n.update(dt)); const thread = solid([[new CylinderGeometry(0.018, 0.018, 1.2, 4), '#fff3dc', at(0, 2.7, 0.02)], [new TorusGeometry(0.06, 0.02, 5, 8), '#fff3dc', at(0, 2.12, 0.02)]]); thread.visible = false; n.fold.add(thread); const p0 = n.group.position.clone(), s0 = n.group.scale.x, s1 = 0.4, put = (e) => { n.group.position.lerpVectors(p0, o.end, e); n.group.position.y += Math.sin(Math.PI * e) * 0.6; n.group.scale.setScalar(lerp(s0, s1, e)); }; const sway = Math.random() * 6; this.tickers(() => { if (thread.visible) n.group.rotation.z = Math.sin(this.t * 0.9 + sway) * 0.07; });
    const b0 = k.group.position.clone(), c0 = k.group.scale.x, mine = () => D.group.localToWorld(V(0, 0.68, 0.36)); D.book.on = false; const done = () => { this.scene.remove(k.group); this.things.splice(this.things.indexOf(k.t), 1); D.book.hold(true).turn(); D.mood = 'happy'; D.look = D.down || null; thread.visible = true; this.pages.push(n); };
    if (quick) { put(1); done(); return; }
    k.open = 0; k.flap = 1; a.sfx.whoosh(0.5); D.look = b0; this.tween(1.5, put, ease.inOutCubic).catch(() => {}); if (o.k === 'sea') this.asleep(0); await this.wait(0.95); await this.tween(1.5, (e) => { k.group.position.lerpVectors(b0, mine(), e); k.group.position.y += Math.sin(Math.PI * e) * 0.9; k.group.scale.setScalar(lerp(c0, 0.16, e)); k.group.rotation.y = e * 6.28; }, ease.inOutCubic); done(); a.sfx.pop(); a.chordNote(3); this.fx.burst('stars', o.end, 0.5);
  }

  // ── 4 · all sorts of birds ──
  async birds() {
    const a = this.audio, g = this.grove; this.say(4, { wait: false }); if (this.fs !== this.cam.shot) this.flight(1.5); a.setIntensity(1); const left = this.friends.map((q) => ({ at: () => q.b.pos, land: false, q })); this.b.look = null;
    while (left.length) { const o = await this.toOne(left, { text: T.birds, after: 0.6 }), i = left.indexOf(o), f = o.q; left.splice(i, 1); f.b.act('sing', { dur: 0.7 }); a.sfx.chirp(0, 2100 + f.i * 300); a.chordNote(f.i, { vel: 0.7 }); this.later(0.12, () => a.chordNote(f.i + 1, { vel: 0.5 })); this.fx.burst('hearts', f.b.pos, 0.7); this.flock.join(f.b); if (f.b.kind === 'red') g.spot('red').off = false; this.w.idle = 0; await this.wait(0.35); }
  }
  catSpots() { const c = this.cat, L = (x, y, z) => c.toWorld(V(x, y, z || 0)); return [L(-0.02, 0.305), L(-0.26, 0.31), L(-0.45, 0.24, 0.04), this.grove.arm.cat.sit(-1.85)].map((p, i) => ({ at: p, yaw: -0.9 - (i % 2) * 1.1 })); }
  async nap() {
    const a = this.audio, c = this.cat, b = this.b, H = V(0, 0, 0), head = { at: () => { c.toWorld(c.anchor('headTop', H)); H.y -= 0.03; return H; }, yaw: -1.9, near: 1.6, calm: true }; await this.toOne([head], { text: T.cat, after: 0.4 }); this.w.frozen = true; this.w.stop(); this.look(this.up ? { at: [-3.6, 13.3, 2.9], w: 3.8, h: 4, pitch: 0.06, yaw: -0.1, fov: 40 } : { at: [-3.6, 13.15, 2.9], w: 5.0, h: 2.9, pitch: 0.06, yaw: -0.1, fov: 32 }, 1.6); this.flock.settle(this.catSpots()); c.act('ears'); a.sfx.mrrp(false); await this.wait(1.5);
    c.sleepy = 0.4; c.lids = 0.62; c.lookK = 0.5; c.look = b.pos; await this.wait(1.0); a.sfx.purr(2.4); c.happy = 1; c.lids = 0.2; this.fx.burst('hearts', H, 1.2); b.act('nod'); for (const f of this.friends) this.later(0.4 + f.i * 0.22, () => { f.b.act('sing', { dur: 0.6 }); a.chordNote(f.i, { vel: 0.55 }); }); await this.wait(2.0); c.sleepy = 1; c.lids = 0.02; c.lookK = 0; c.look = null; await this.wait(1.0);
  }

  // ── 5 · biscuits ──
  async feed() {
    const g = this.grove, a = this.audio, b = this.b; this.say(5, { wait: false }); this.flock.away(); this.flight(1.6); const M = V(0, 0, 0), seats = this.cakes.map((c) => { const d = c.d, o = { c, near: 1.6, calm: true, yaw: c.i === 1 ? -2.6 : -0.7 }, see = V(0, 0, 0); d.mood = 'happy'; d.look = c.i < 2 ? see : b.pos; if (c.i < 2) { d.book.on = false; d.arms.L = d.arms.R = 'rest'; d.arms[c.hand] = d.group.localToWorld(c.i ? V(-0.42, 1.0, 0.24) : V(0.44, 0.62, 0.26)); o.at = () => { if (c.i) { d.headAt(M); M.y += 0.37; } else { d.hand(c.hand, M); M.y += 0.1; } return M; }; } else o.at = () => { d.book.group.getWorldPosition(M); M.y += 0.17; return M; }; c.h.visible = true; const q = V(0, 0, 0); this.tickers(() => { if (d.look === see) this.watch(d, see); if (!c.h.visible) return; if (c.i < 2) { d.hand(c.hand, q); c.h.position.set(q.x + 0.06, q.y + 0.09, q.z + 0.07); } else { d.book.group.getWorldPosition(q); c.h.position.set(q.x + 0.16, q.y + 0.19, q.z + 0.05); } }); return o; });
    while (seats.length) { const o = await this.toOne(seats, { text: T.feed, after: 0.6 }), c = o.c, p = c.h.position; seats.splice(seats.indexOf(o), 1); this.w.frozen = true; this.w.stop(); this.look({ at: [p.x, p.y + 0.25, p.z], w: this.up ? 3.2 : 4.4, h: 2.7, pitch: 0.07, yaw: 0.05, fov: this.up ? 40 : 32 }, 1.3); this.gather(p, c.i); await this.wait(0.7);
      for (let k = 0; k < 3; k++) { b.act('peck', { n: 1, dur: 0.42 }); await this.wait(0.22); a.sfx.tick(); a.playerNote({ vel: 0.5 }); this.fx.emit({ n: 5, at: p, kind: 'crumb', color: ['#d99a4e', '#e8b46a'], size: 0.035, spread: 0.9, vy: 1.0, grav: -5, drag: 0.3, life: 0.9 }); c.h.scale.setScalar(1 - (k + 1) * 0.24); await this.wait(0.24); }
      c.h.visible = false; if (c.i === 0) c.d.wave(1.6); else if (c.i === 1) { c.d.tilt = 0.18; c.d.arms[c.hand] = 'rest'; } a.sfx.giggle(); this.fx.burst('hearts', c.d.headAt(V(0, 0, 0)).setY(c.d.headAt(V(0, 0, 0)).y + 0.5), 1); b.act('sing', { dur: 0.8 }); a.sfx.chirp(); await this.wait(1.1); if (seats.length) { this.flock.away(); this.flight(1.2); } if (c.i < 2) this.later(2.2, () => { c.d.book.hold(true); c.d.look = c.d.down; c.d.tilt = 0; }); }
  }
  // a reader follows the bird with the eyes, but nobody bends the head back for one that sits on it
  watch(d, out) { const e = d.headAt(this.t1), x = this.b.pos.x - e.x, z = this.b.pos.z - e.z, h = Math.hypot(x, z); if (h < 0.7) { out.set(0, 0, 2); d.group.localToWorld(out); out.y = e.y + 0.1; } else out.set(this.b.pos.x, Math.min(this.b.pos.y, e.y + 0.1 + 0.42 * h), this.b.pos.z); }
  // the others sit down round about
  gather(p, i) { const g = this.grove, A = g.arm, S = [[A.boy.sit(-5.55), A.boy.sit(-6.1), A.boy.sit(-3.35), A.boy.sit(-2.75)], [A.girl.sit(8.74), A.girl.sit(8.36), A.girl.sit(10.12), A.girl.sit(8.05)], [0.62, 0.7, 0.78, 0.24].map((u) => this.brim(u))][i]; this.flock.settle(S.map((q, k) => ({ at: q, yaw: (q.x === undefined ? k < 3 ? 9 : 0 : q.x) < p.x ? -0.3 - k * 0.1 : -2.7 }))); }
  brim(u) { const q = V(0, 0, 0); return () => this.grove.hammock.on(u, 0.92, q); }

  // ── the picture once more, with everybody in it ── the light grows golden, the tales in the tree begin to shine
  async end() {
    const a = this.audio, g = this.grove, b = this.b, c = this.cat, u = this.up; this.w.frozen = true; this.w.off = true; a.setIntensity(0.42); this.cam.focus = null; this.look(this.page(), 4.8); this.sky.to('evening', 7); this.tween(7.5, (k) => g.dusk(k), ease.linear).catch(() => {}); for (const p of this.pages) this.tween(6, (k) => { p.chalk.u.uCol.value.setRGB(1.35 + k * 0.9, 1.5 + k * 1.0, 1.75 + k * 1.3); }).catch(() => {});
    this.flock.list.length = 0; b.flyTo(() => this.onHead(), { yaw: -0.5, speed: 4.6 }); const S = [this.brim(0.66), this.brim(0.73), this.brim(0.8), g.spot('stubA').at]; this.friends.forEach((f, i) => this.later(0.4 + i * 0.35, () => { f.b.at = null; f.b.flyTo(S[i], { yaw: Math.PI + 0.7, speed: 4.6 }); })); for (let i = 0; i < 7; i++) this.later(3.2 + i * 0.5, () => { a.scaleNote(i, { inst: 'glass', vel: 0.3 }); });
    // evening: time for the cat to go to work
    await this.wait(4.4); c.sleepy = 0; c.lids = 1; c.idle = true; c.lookK = 1; c.mode = 'stand'; c.act('stretch'); a.sfx.yawn(); await this.wait(2.3); c.mode = 'sit'; c.look = this.cam.cam.position.clone(); a.sfx.mrrp(false); this.look(u ? { at: [3.6, 8.8, 0], w: 9.0, h: 12, pitch: 0.03, yaw: 0, fov: 44 } : { at: [3.4, 9.1, 0], w: 15.4, h: 11.2, pitch: 0.02, yaw: 0, fov: 32 }, 5); for (const f of this.friends) this.later(0.3 + f.i * 0.35, () => { f.b.sleep = 1; }); b.act('sing', { dur: 1.3 }); await this.wait(1.4); b.sleep = 1; a.sfx.goodnight(); await this.wait(3.6);
  }
}
