// Magic cats — chapter 1, "There is a town where the bedtime tales are delivered by magic cats." You are the light. You light Inese's candle, and its
// crayon rings run out and leave a room behind them. Then you are a spark of it and fly where the finger points: over the street to wake
// five windows, to the shelf for the last three books, under the bed and into Papa's beard to look for one more tale. There is none.
// So everybody lies very still, and it does not come to Papa either. But there are two eyes at the window.

import { Mesh, PlaneGeometry, ShaderMaterial } from '../../vendor/three.min.js';
import { Chapter } from './chapter.js';
import { Bedroom, AURA } from '../sets/bedroom.js';
import { V, PREMUL } from '../sets/bedroom-craft.js';
import { Halo, Chalk } from '../world/fx.js';
import { Cat } from '../actors/cat.js';
import { Bundle } from '../actors/bundle.js';
import { U } from '../engine/shade.js';
import { taleById } from '../tales.js';
import { lerp, clamp, clamp01, ease, smooth, TAU } from '../util.js';

const T = {
  light: { en: 'Press the candle and hold it', de: 'Halte die Kerze gedrückt', ru: 'Нажми на свечку и подержи' },
  fly: { en: 'You are the light. Fly to the dark windows', de: 'Du bist das Licht. Flieg zu den dunklen Fenstern', ru: 'Ты огонёк. Лети к тёмным окнам' },
  book: { en: 'Fly to a book on the shelf', de: 'Flieg zu einem Buch im Regal', ru: 'Лети к книжке на полке' },
  tale: { en: 'Press and hold: shine, and the tale comes alive', de: 'Halte gedrückt und leuchte, dann wird das Märchen lebendig', ru: 'Нажми и держи: свети, и сказка оживёт' },
  look: { en: 'Is there one more tale somewhere? Go and look', de: 'Gibt es irgendwo noch ein Märchen? Schau mal nach', ru: 'Нет ли где-нибудь ещё одной сказки? Поищи' },
  hush: { en: 'Lay your hand on the quilt and keep very still', de: 'Leg die Hand auf die Decke und sei ganz still', ru: 'Положи руку на одеяло и не шевелись, тихо-тихо' },
  lead: { en: 'Show the cat the way: it follows the light', de: 'Zeig der Katze den Weg: Sie folgt dem Licht', ru: 'Покажи коту дорогу: он идёт за огоньком' }
};
const A = V(0, 0, 0), B = V(0, 0, 0), RIGHT = V(0, 0, 0), UP = V(0, 0, 0);

// ── the little light ── a spark of the candle with small rings of its own. It is steered in the picture; `fit` keeps it near the things of the world
class Glim {
  constructor(ch) {
    this.ch = ch; this.halo = new Halo({ r: 0.8, color: '#ffae48', power: 0 }); this.group = this.halo.group; this.pos = this.group.position; this.vel = V(0, 0, 0); this.dir = { x: 0, y: 0 }; this.goal = null; this.frozen = true; this.k = 0; this.on = 0;
    this.speed = 2.6; this.size = 0.16; this.shine = 1; this.shy = 1; this.faces = []; this.fit = null; this.t = 0; this.tr = 0;
    this.u = { uTime: U.uTime, uGrain: U.uGrain, uStill: U.uStill, uK: { value: 0 }, uB: { value: 0 }, uR: { value: 0.95 }, uS: { value: this.size } };
    this.rings = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial(Object.assign({ uniforms: this.u }, AURA, PREMUL, { depthWrite: true }))); this.rings.frustumCulled = false; this.rings.renderOrder = 16; this.group.add(this.rings);
    this.lamp = ch.sky.lamp({ color: '#ffbe6e', power: 1.1, reach: 5, want: 0 }); this.group.visible = false;
  }
  drive(x, z) { this.dir.x = x; this.dir.y = -z; if (Math.hypot(x, z) > 0.15) this.goal = null; }
  go(p) { this.goal = p; this.dir.x = this.dir.y = 0; return this; }
  show(at) { this.pos.copy(at); this.vel.set(0, 0, 0); this.on = 1; this.group.visible = true; return this; }
  update(dt) {
    this.t += dt; this.k += (this.on - this.k) * (1 - Math.exp(-dt * 5)); if (this.k < 0.01 && !this.on) { this.group.visible = false; this.lamp.want = 0; return; }
    const c = this.ch.cam.cam, d = this.dir, m = this.frozen ? 0 : Math.hypot(d.x, d.y); RIGHT.setFromMatrixColumn(c.matrixWorld, 0); UP.setFromMatrixColumn(c.matrixWorld, 1);
    if (m > 0.15) A.copy(RIGHT).multiplyScalar(d.x * this.speed).addScaledVector(UP, d.y * this.speed); else if (this.goal) {
      A.copy(this.goal).sub(this.pos); const l = A.length(); A.multiplyScalar(Math.min(this.speed * 1.5, l * 4.2) / Math.max(l, 1e-4));
    } else A.set(0, 0, 0);
    this.vel.lerp(A, 1 - Math.exp(-dt * (m > 0.15 ? 5.5 : 7))); this.pos.addScaledVector(this.vel, dt); if (this.fit && !this.frozen) this.fit(this.pos, dt);
    const f = 1 + 0.06 * Math.sin(this.t * 9) + 0.04 * Math.sin(this.t * 14.3); this.u.uK.value = this.k * f; this.u.uS.value += (this.size - this.u.uS.value) * Math.min(1, dt * 3); this.lamp.pos.copy(this.pos).addScaledVector(c.getWorldDirection(A), -0.25); 
    // close to a face it holds back, or it would bleach it
    let n = 9; for (const q of this.faces) n = Math.min(n, A.setFromMatrixPosition(q.matrixWorld).distanceTo(this.pos)); this.shy += (lerp(0.2, 1, smooth(clamp01((n - 0.35) / 1.1))) - this.shy) * Math.min(1, dt * 7);
    this.lamp.want = this.k * f * this.shine * this.shy; this.halo.k.value = 0.42 * this.k * f * this.shy;
    this.tr += dt * (6 + this.vel.length() * 13) * this.k; while (this.tr > 1) {
      this.tr -= 1; this.ch.fx.one({ at: this.pos, jit: 0.05, kind: Math.random() < 0.3 ? 'star' : 'dot', color: ['#ffd76a', '#ff9a4a', '#8fc4ff', '#ff8a80'], glow: 1.1, size: 0.24 * this.size, spread: 0.22, vy: 0.05, grav: -0.25, life: 0.9 });
    }
  }
}

export default class CandleChapter extends Chapter {
  async build() {
    const R = this.room = this.add(new Bedroom({ show: this })), X = this.across = R.across, a = this.audio; this.at = (x, y, z) => R.wall.localToWorld(V(x, y, z)); this.in = (x, y, z) => R.group.localToWorld(V(x, y, z));
    this.on = (x, y, z) => R.cot.localToWorld(V(x, y, z));          // points by the window, in the room, on the bed
    R.reveal(0); R.candle.lit = R.candle.k = 0; X.pop(0); X.group.visible = false; this.g = this.add(new Glim(this)); this.hero(this.g); this.lit = [];
    // the cat waits outside until it is wanted; its road leads over the sill onto the quilt, and out along the treetops
    const c = this.cat = this.add(new Cat('papa', { seed: 2 })); this.b = this.bundle(1.7); c.group.visible = false; this.g.faces.push(R.papa.skull, R.child.skull, c.head);
    const w = this.w = R.walk(c, {
      speed: 1.5,
      on: (k, d) => { if (k === 'leap') a.sfx.hop(); else if (k === 'step') a.sfx.step(); else if (k === 'land') { a.sfx.land(); if (d.on.tree) this.fx.burst('leaves', c.pos, 1.2); if (d.on === w.quilt) { R.bounce = 1; this.fx.burst('dust', c.pos, 0.4); } } }
    });
    w.frozen = true; this.tickers((dt) => { if (c.group.visible) { w.update(dt); for (const b of [this.b, this.b2]) if (b && !b.gone) b.update(dt); } });
    this.cam.cut(R.shot('window', { h: 2.95 })); this.cam.farBlur = 0.75; this.cam.nearBlur = 0.8; this.cam.sway = 1.4; this._toys();
  }
  bundle(power) { const b = new Bundle({ r: 0.17, sky: this.sky, power }); b.warm = 0; b.group.scale.setScalar(1 / this.cat.k.size); b.group.visible = false; this.cat.mouthNode.add(b.group); return b; }
  later(t, f) { this.wait(t).then(f).catch(() => {}); }

  // everything in the room answers a touch, whatever the story is doing
  _toys() {
    const R = this.room, a = this.audio, by = (...p) => { const q = this.at(...p); return () => q; }, inn = (...p) => { const q = this.in(...p); return () => q; }, toy = (at, r, fn) => this.indoor.push(this.toy(at, r, fn)); let n = 0; this.indoor = [];
    const note = () => a.scaleNote(n++ % 9, { vel: 0.4, inst: 'box' });
    toy(by(-0.38, 0.8, 0.34), 0.26, () => { R.hop(R.bear); a.sfx.pop(); note(); }); toy(by(0.42, 0.85, 0.34), 0.26, () => { R.hop(R.hare); a.sfx.pop(); a.sfx.chirp(0, 3000); }); toy(inn(-2.42, 0.6, 1.32), 0.55, () => { R.rock(); a.sfx.knock(); note(); });
    toy(inn(2.28, 2.95, -0.75), 0.5, () => { R.spin(); for (let i = 0; i < 4; i++) a.scaleNote(3 + ((n * 2 + i) % 6), { inst: 'glass', vel: 0.35, when: a.now + i * 0.12 }); n++; }); toy(inn(-0.09, 2.7, -1.8), 0.34, () => { R.call(); a.sfx.cuckoo(); });
    toy(() => R.train.cars[0].getWorldPosition(A), 0.42, () => { R.toot(); a.sfx.knock(); for (const i of [2, 3]) a.chordNote(i, { vel: 0.32, inst: 'flute' }); });
    for (const x of [-1.5, 1.4]) toy(by(x, 2.4, 0.15), 0.34, () => { R.gust(); a.sfx.swish(); }); toy(inn(1.72, 2.62, -1.7), 0.24, () => { a.chordNote(0, { inst: 'flute', vel: 0.4, octave: 0 }); this.fx.burst('stars', this.in(1.85, 2.75, -1.6), 0.4); });
    toy(inn(4.7, 0.9, -1.5), 0.5, () => { a.sfx.chime(3); this.fx.burst('stars', this.in(4.9, 1.1, -1.3), 0.5); });
    toy(() => R.papa.headAt(A), 0.34, () => { if (R.papa.mood !== 'sleep') { R.papa.waveT = 1.2; a.sfx.giggle(); } else a.sfx.purr(1.1); });
    toy(() => R.child.headAt(A), 0.34, () => { if (R.child.mood !== 'sleep') { R.child.cheer(); R.bounce = 0.8; a.sfx.giggle(); } else this.fx.burst('hearts', R.child.headAt(V(0, 0, 0)), 0.6); });
    toy(inn(0.9, 0.15, 0.6), 0.4, () => { R.squeak(); a.sfx.chirp(0, 3400); }); toy(() => R.flame, 0.34, () => { if (R.candle.lit > 0.05) { R.candle.blow(0.5); this.later(0.16, () => R.candle.blow(0)); note(); this.fx.burst('stars', R.flame, 0.4); } });
  }
  inside(on) { for (const t of this.indoor) t.on = on; }
  touch(p) { let b = null, d = 1; for (const q of this.toys) if (q.on) { const e = this.near(p, q.at, q.r); if (e < d) { d = e; b = q; } } if (b) b.fn(p); }

  // the light glides over the relief of the room: how far from us it flies is a mixture of how far the things around it are
  relief(list) {
    const c = this.cam, F = V(0, 0, 0), P = {}, E = {};
    return (p, dt) => {
      c.project(p, P); const cam = c.cam; cam.getWorldDirection(F); let s = 0, d = 0; for (const q of list) { c.project(q, E); const w = 1 / (900 + Math.pow(E.x - P.x, 2) + Math.pow(E.y - P.y, 2)); s += w; d += w * B.copy(q).sub(cam.position).dot(F); } d /= s;
      const x = clamp(P.x, c.vw * 0.04, c.vw * 0.96), y = clamp(P.y, c.vh * 0.07, c.vh * (1 - c.safe.b) + 6); B.set(x / c.vw * 2 - 1, 1 - y / c.vh * 2, 0.5).unproject(cam).sub(cam.position); B.multiplyScalar((d - 0.12) / B.dot(F)).add(cam.position);
      p.lerp(B, 1 - Math.exp(-dt * 9));
    };
  }
  // fly the light to several places in any order (or to `n` of them); after each it lingers for a moment. list: [{at: Vector3, r, on}]
  async visit(list, o) {
    const g = this.g, left = list.slice(), end = o.n ? list.length - o.n : 0, next = () => { let b = null, d = 1e9; for (const q of left) { const e = g.pos.distanceTo(q.at); if (e < d) { d = e; b = q; } } return b; }; g.frozen = false; g.goal = null;
    let rest = 0;
    await this.ask(Object.assign({ kind: 'free', at: () => (next() || list[0]).at, r: 0.5, act: (down) => { const q = next(); if (down && q) g.go(q.at); }, auto: () => { const q = next(); if (q && !g.goal && rest <= 0) g.go(q.at); },
      tap: (p) => { let b = null, d = 1.4; for (const q of left) { const e = this.near(p, q.at, q.r || 0.5); if (e < d) { d = e; b = q; } } if (!b) this.touch(p); g.go(b ? b.at : this.unproject(p, g.pos)); return true; },
      test: (dt) => {
        rest -= dt; if (rest > 0) return false; const s = this.cam.project(g.pos); for (const q of left) if (this.near(s, q.at, q.r || 0.5) < 0.72) { left.splice(left.indexOf(q), 1); g.goal = null; q.on(q); this.idleT = 0; rest = o.linger || 0.35; break; }
        return left.length <= end;
      } }, o)); g.goal = null;
  }

  async run() {
    this.audio.play('candle'); this.audio.ambience('room'); this.audio.setIntensity(0.1);
    await this.evening(); await this.windows(); await this.shelf(); await this.search(); await this.hush(); await this.visitor(); await this.leave();
  }

  // ── 0 ── the window as Inese painted it, and nobody has lit the candle yet
  async evening() {
    const { room: R, audio: a } = this, wick = R.flame.clone().add(V(0, -0.06, 0)); this.cam.move(R.shot('window', { h: 2.35 }), 6.5); await this.wait(1.7); this.say(0, { wait: false }); await this.wait(0.8); let n = -1;
    await this.ask({ kind: 'hold', at: () => wick, r: 0.62, sec: 1.8, keep: true, text: T.light, after: 0.9, paw: 1.6, on: (k, on) => {
      R.candle.light(k > 0.55 ? (k - 0.5) * 0.3 : 0); if (!on) return; const m = Math.floor(k * 6); if (m > n) { n = m; a.scaleNote(m, { inst: 'glass', vel: 0.3 }); }
      if (Math.random() < 0.75) {
        const e = Math.random() * TAU, q = 0.35 + Math.random() * 0.5;
        this.fx.one({ x: wick.x + Math.cos(e) * q * 0.75, y: wick.y + Math.sin(e) * q, z: wick.z + Math.cos(e) * -0.5 * q, kind: 'dot', color: ['#ffd76a', '#ff9a4a', '#8fc4ff'], glow: 1.3, size: 0.035, life: 0.7, home: wick, drag: 0.4 });
      } } });
    // the rings open, and whatever they pass wakes up
    a.sfx.strike(); a.sfx.bell(); R.candle.light(1); this.fx.burst('stars', R.flame, 1.5); this.cam.move(R.shot('room'), 5.4, ease.inOutCubic); a.setIntensity(0.75); R.watch(R.flame);
    for (const [t, f] of [
      [0.7, () => R.hop(R.bear)], [0.95, () => R.hop(R.hare)], [1.5, () => R.rock(1.2)], [1.9, () => R.toot()], [2.5, () => R.call()], [2.9, () => { R.papa.mood = 'happy'; }], [3.3, () => { R.child.cheer(); R.bounce = 1; a.sfx.giggle(); }],
      [3.6, () => R.spin(1.5)]
    ]) this.later(t, f);
    for (let i = 0; i < 9; i++) this.later(0.35 + i * 0.5, () => a.scaleNote(i, { inst: i % 2 ? 'box' : 'glass', vel: 0.42 }));
    await this.tween(4.9, (k) => R.reveal(k), ease.linear); R.reveal(1); await this.wait(0.5); R.papa.mood = 'open'; R.watch('other'); await this.wait(1.2);
  }

  // ── 1 ── over the street: a papa, a mama, a grandma, a grandpa, a big brother
  async windows() {
    const { room: R, audio: a, g, across: X, at } = this, up = this.cam.vh > this.cam.vw, W = R.wall; this.say(1, { wait: false }); X.group.visible = true;
    // a spark jumps out of the candle, says good evening, and is off through the window
    a.sfx.sparkle(); this.fx.burst('stars', R.flame, 0.6); g.show(R.flame); R.watch(g.pos); g.go(R.child.headAt(V(0, 0, 0)).add(V(-0.75, 0.25, 0.45))); await this.wait(1.35); a.sfx.giggle(); R.child.mood = 'happy'; g.go(at(0.3, 2.15, 0.5));
    this.cam.move(R.shot('gate'), 1.7); await this.wait(1.25);
    this.inside(false); g.speed = 4.4; g.go(at(0.5, 0.6, -7)); a.sfx.whoosh(0.6); R.gust(0.7); a.ambience('night'); a.setIntensity(1); this.cam.farBlur = 0.45; this.cam.focus = at(0.5, -1, -10.9); this.cam.move(R.shot('out'), 2.3);
    this.tween(2.4, (k) => { R.air = k; }).catch(() => {});
    // the houses stand up like the pages of a pop-up book
    await this.wait(1.25); for (let i = 0; i < 5; i++) this.later(0.15 + i * 0.4, () => { a.sfx.paper(); a.scaleNote(i * 2, { inst: 'pluck', vel: 0.35 }); if (i === 4) a.sfx.thump(); }); await this.tween(2.7, (k) => X.pop(k), ease.linear);
    const L = V(0, 0, 0), eye = V(0, 0, 0); g.size = 0.24; g.speed = 5; g.lamp.power = 3;
    g.fit = (p, dt) => { W.worldToLocal(L.copy(p)); L.z += (-9.9 - L.z) * (1 - Math.exp(-dt * 4)); L.x = clamp(L.x, -11, 12.4); L.y = clamp(L.y, -5.4, 1.4); p.copy(W.localToWorld(L)); };
    this.cam.focus = null;
    this.cam.follow(
      { at: () => { W.worldToLocal(eye.copy(g.pos)); eye.y = lerp(eye.y, -1.7, 0.45); eye.z = -10.8; return W.localToWorld(eye); }, w: up ? 4.6 : 8.4, h: 4.9, yaw: W.rotation.y, pitch: 0.07, fov: up ? 62 : 42 }, { soft: 0.4, lead: 0.35, in: 1.6 }
    );
    let n = 0;
    await this.visit(
      X.wins.map((q, i) => ({
        at: X.worldAt(i), r: 1.0,
        on: () => {
          X.wake(i); a.chordNote(n, { vel: 0.7 }); a.chordNote(n + 2, { vel: 0.4, when: a.now + 0.1 }); a.sfx.chime(2); n++; const p = W.worldToLocal(X.worldAt(i)); this.fx.burst('stars', at(p.x, p.y, p.z + 0.5), 1.3);
          const l = this.sky.lamp({ color: '#ffc45a', power: 2.4, reach: 4.5, want: 0, pos: at(p.x, p.y, p.z + 1.1) }); this.tween(0.6, (k) => { l.want = k; }).catch(() => {}); this.lit.push(l);
        }
      })),
      { text: T.fly, linger: 0.8, after: 0.3, paw: 1.5 }
    );
    await this.wait(1.6);
  }

  // ── 2 ── songs, and the tales that somebody once read: three books are left
  async shelf() {
    const { room: R, audio: a, g, across: X, at } = this, p = R.papa, c = R.child; g.frozen = true; g.fit = null; g.speed = 5; g.go(at(0.4, 1.9, -1.4)); this.cam.move(R.shot('out'), 1.4); await this.wait(1.15); for (const l of this.lit) l.want = 0;
    this.cam.focus = R.flame; this.cam.move(R.shot('gate'), 1.6); this.tween(1.6, (k) => { R.air = 1 - k; }).catch(() => {}); g.go(at(0.4, 2.3, 1.2)); await this.wait(1.0);
    a.ambience('room'); this.say(2, { wait: false }); a.setIntensity(0.8); g.size = 0.15; g.speed = 2.8; g.lamp.power = 1.1; g.go(this.in(1.1, 2.15, -0.6)); this.cam.farBlur = 0.75; this.cam.move(R.shot('tales'), 2.4); await this.wait(1.1);
    this.cam.focus = null; this.inside(true); X.group.visible = false; R.watch('other');
    // Papa sings; the notes go up like bubbles, and she rocks to them
    p.arms.L = p.arms.R = 'hold';
    for (let i = 0; i < 8; i++) {
      p.mood = i % 2 ? 'open' : 'talk'; p.headAt(A); this.fx.one({ x: A.x - 0.1, y: A.y + 0.1, z: A.z + 0.35, kind: 'note', color: ['#ffd76a', '#8fc4ff', '#ff9fb0'], glow: 0.8, size: 0.085, vx: 0.25, vy: 0.42, wind: 0.5, drag: 0.4, spin: 0.6, life: 2.2 });
      a.playerNote({ inst: 'flute', vel: 0.4 }); c.tilt = i % 2 ? 0.16 : -0.16; await this.wait(0.42);
    }
    p.mood = 'open'; c.tilt = 0;
    const spots = R.books.map((b) => ({ b, at: R.group.localToWorld(b.group.position.clone()).add(V(0, 0, 0.2)), r: 0.26 })),
      over = this.relief([this.in(1.15, 2.7, -1.5), this.in(1.3, 1.6, -0.6), this.in(1.4, 0.8, 0.5), this.in(-0.3, 1.4, -0.9), this.in(2.8, 1.6, -0.8)]);
    for (let i = 0; i < 3; i++) {
      let got = null; g.fit = over; await this.visit(spots.map((q) => ({ at: q.at, r: q.r, on: () => { got = q; } })), { n: 1, text: T.book, after: i ? 0.8 : 0.2, paw: i ? 2.2 : 1.2 }); spots.splice(spots.indexOf(got), 1); await this.tell(got.b, i);
    }
  }
  // a book floats down, opens, and plays as long as the light shines on it; then its tale draws itself in chalk and leaves by the window
  async tell(b, i) {
    const { room: R, audio: a, g } = this, G = b.group, at = R.float(), eye = at.clone().add(V(0, 0.35, 0));
    g.frozen = true; g.fit = null; g.go(eye.clone().add(V(-0.82, 0.52, 0))); a.sfx.paper(); a.scaleNote(4 + i, { inst: 'box', vel: 0.5 }); R.watch(G); this.cam.focus = at; this.tween(1.4, (k) => { R.dim = lerp(1, 0.4, k); }).catch(() => {});
    await R.fetch(b, this); this.cam.move(R.shot('book'), 1.7); a.sfx.paper(); R.watch(eye); R.child.mood = 'wonder'; await this.wait(0.45); b.pop = 1; a.sfx.flutter(); a.sfx.bell(); this.fx.burst('stars', eye, 0.8); await this.wait(0.7); let n = -1;
    g.shine = 0.5;
    await this.ask({
      kind: 'hold', at: () => eye, r: 1.05, sec: 5.2, keep: true, text: T.tale, after: i ? 0.8 : 0.2, paw: 1.0, pause: 0.5,
      on: (k, on) => {
        b.play(k); g.shine += ((on ? 1.2 : 0.45) - g.shine) * 0.1; const m = Math.floor(k * 10);
        if (on && m > n) { n = m; a.scaleNote([0, 2, 4, 5, 4, 6, 7, 6, 8, 9][m] || 0, { inst: i === 2 ? 'glass' : 'box', vel: 0.42 }); if (m % 3 === 0) { R.child.mood = m > 4 ? 'happy' : 'wonder'; R.papa.mood = m > 4 ? 'happy' : 'open'; } }
      }
    });
    R.child.mood = 'happy'; R.child.cheer(); a.sfx.giggle(); await this.wait(0.6);
    const from = eye.clone().add(V(0, 0.1, 0.1)), over = this.in(0.42, 1.92, 0.2), c = this.add(new Chalk(taleById(b.id).art, { size: 0.2, width: 0.036, at: from, face: this.cam.cam, glow: 0.9 })); c.draw(1.6); a.sfx.chalk(1.3); a.sfx.rise(); R.watch(c);
    await this.tween(1.7, (k) => { c.group.position.lerpVectors(from, over, k); c.group.scale.setScalar(lerp(0.2, 0.42, k)); }); if (this.host.game) this.host.game.keep(b.id); await this.wait(0.35);
    b.pop = 0; a.sfx.paper(); const sky = this.at(...[[0.4, 3.5, -14], [2.4, 4.3, -14.5], [4.3, 3.6, -14]][i]), gate = this.at(0.25, 2.5, 0);
    this.tween(2.8, (k) => {
      const u = clamp01(k / 0.42), v = clamp01((k - 0.42) / 0.58); if (v > 0) c.group.position.lerpVectors(gate, sky, Math.pow(v, 1.6)); else c.group.position.lerpVectors(over, gate, smooth(u));
      c.group.scale.setScalar(v > 0 ? lerp(0.32, 0.72, v) : lerp(0.42, 0.32, u));
    }).catch(() => {});
    await this.wait(0.35); b.open = 0; this.cam.move(R.shot('tales'), 1.6); this.cam.focus = null; this.tween(1.2, (k) => { R.dim = lerp(0.4, 1, k); }).catch(() => {}); await this.wait(0.45);
    const p2 = G.position.clone(), q2 = G.quaternion.clone(); R.pile(b, i, 1); const p3 = G.position.clone(), q3 = G.quaternion.clone();
    await this.tween(1.0, (k) => { G.position.lerpVectors(p2, p3, k); G.position.y += Math.sin(Math.PI * k) * 0.35; G.quaternion.slerpQuaternions(q2, q3, k); G.scale.setScalar(lerp(1, 0.66, k)); }); a.sfx.thump(); R.child.mood = R.papa.mood = 'open';
    R.watch('other'); g.shine = 1;
  }

  // ── 3, 4 ── the shelf is empty; and little ones do so love a tale before they fall asleep
  async search() {
    const { room: R, audio: a, g } = this, up = this.cam.vh > this.cam.vw, c = R.child, p = R.papa, shelf = this.in(1.0, 2.7, -1.6); g.frozen = true; g.fit = null; a.setIntensity(0.45); a.sfx.fall(); this.say(3, { wait: false });
    this.cam.move(R.shot('shelf', { h: 1.35 }), 2.0); R.watch(shelf); c.mood = p.mood = 'wistful'; g.go(shelf.clone().add(V(-0.1, 0.05, 0.35))); await this.wait(2.0);
    for (let i = 0; i < 10; i++) this.fx.one({ x: shelf.x - 0.35 + Math.random() * 0.8, y: shelf.y + 0.2, z: shelf.z + 0.1, kind: 'dot', color: '#ffe9b8', glow: 0.3, size: 0.018, vy: -0.05, spread: 0.06, wind: 0.2, life: 2.6, delay: Math.random() });
    await this.wait(2.2);
    // one more!
    this.say(4, { wait: false }); this.cam.move(R.shot('bed', { h: 2.2 }), 1.8); R.watch('other'); c.mood = 'happy'; await this.wait(0.9); for (let i = 0; i < 3; i++) { c.cheer(); R.bounce = 1; a.sfx.giggle(); await this.wait(0.85); } p.arms.L = 'cheek';
    p.mood = 'open'; p.tilt = -0.16; await this.wait(0.6);
    // is there one under the bed? in the clock? in Papa's beard? Every find gets a closer look
    a.setIntensity(0.8); a.play('kitten');
    const wide = R.shot('room', up ? {} : { w: 6.0, h: 3.5 }),
      near = (q, k, y) => { this.cam.move(Object.assign({}, wide, { at: V(0, y || 0, 0).add(A.lerpVectors(wide.at, q, lerp(0.9, 0.62, k))), w: (up ? 3.1 : 3.7) * k, h: (up ? 2.6 : 2.15) * k }), 0.75); this.later(1.75, () => this.cam.move(wide, 1.1)); };
    this.cam.move(wide, 1.6); await this.wait(0.9); g.speed = 3; R.watch(g.pos);
    g.fit = this.relief([[1.0, 0.2, 0.7], [-0.09, 2.7, -1.6], [1.15, 1.45, -0.7], [-0.5, 0.3, 0.9], [-1.6, 2.0, 0.0], [-2.3, 0.8, 1.4], [2.4, 1.3, -0.4], [3.5, 1.2, -1.6], [1.2, 2.7, -1.5]].map((q) => this.in(...q)));
    await this.visit([
      { at: this.in(0.95, 0.22, 0.62), r: 0.42, on: (q) => { near(q.at, 0.9); R.squeak(); a.sfx.chirp(0, 3300); this.later(0.35, () => a.sfx.chirp(0, 3700)); c.mood = 'happy'; a.sfx.giggle(); } },
      { at: this.in(0.02, 2.5, -1.6), r: 0.36, on: (q) => { near(q.at, 0.76, 0.24); R.call(); a.sfx.cuckoo(); c.cheer(); R.bounce = 0.7; } },
      {
        at: p.headAt(V(0, 0, 0)).add(V(0.05, -0.16, 0.25)), r: 0.3,
        on: (z) => {
          near(z.at, 0.8); p.arms.L = 'rest'; p.mood = 'happy'; const q = p.headAt(V(0, 0, 0)).add(V(0, -0.18, 0.3)); this.fx.burst('stars', q, 0.7);
          this.fx.emit({ n: 5, at: q, kind: 'crumb', color: '#e8c48a', size: 0.03, spread: 0.5, vy: 0.3, grav: -2.4, life: 1.1 }); a.sfx.giggle();
          this.spawn(async () => { for (let i = 0; i < 6; i++) { p.tilt = i % 2 ? 0.13 : -0.13; await this.wait(0.13); } p.tilt = 0; });
        }
      }
    ], { text: T.look, linger: 1.9, after: 0.1, paw: 1.6 }); await this.wait(2.1); a.play('candle'); g.frozen = true; g.fit = null; g.go(R.flame); await this.wait(0.8); g.on = 0; this.fx.burst('stars', R.flame, 0.4); R.watch('other'); await this.wait(0.4);
  }

  // ── 5 ── so we lie down very, very quietly, close our eyes, and wait for a tale to come to Papa
  async hush() {
    const { room: R, audio: a } = this, up = this.cam.vh > this.cam.vw, c = R.child, p = R.papa, quilt = this.on(1.35, 0.85, -0.15); this.say(5, { wait: false }); a.setIntensity(0.4); this.cam.move(R.shot('bed'), 3.2); c.mood = p.mood = 'open'; p.tilt = 0;
    p.arms.L = this.on(1.5, 0.86, -0.62); p.arms.R = this.on(1.14, 0.84, -0.66); await this.wait(1.6); let yawn = 0, n = 0;
    await this.ask({
      kind: 'hold', at: () => quilt, r: 0.95, sec: 6, keep: true, text: T.hush, after: 0.3, paw: 1.2, pause: 0.4,
      on: (k, on) => {
        R.hush(k); R.press(2, quilt, 0.24, on ? 0.05 : 0); a.setIntensity(lerp(0.4, 0.12, k)); if (!yawn && k > 0.1) { yawn = 1; a.sfx.yawn(true); } if (yawn === 1 && k > 0.42) { yawn = 2; a.sfx.yawn(); } const m = Math.floor(k * 5);
        if (on && m > n) { n = m; a.chordNote(4 - m, { inst: 'glass', vel: 0.32, octave: 0 }); }
      }
    });
    R.press(2, null, 0, 0); a.play('lullaby', { intensity: 0.25 });
    this.cam.move(R.shot('both', up ? {} : { w: 5.3, h: 2.95 }), 3.6); await this.wait(0.9); await R.thread(this); await this.wait(0.3);          // a tale looks for Papa, and does not find him
  }
  // ── 6 ── two eyes behind the window sill
  async visitor() {
    const { room: R, audio: a, cat: c, w, g, across: X, at } = this, turn = R.wall.rotation.y, p = R.papa, ch = R.child, Q = w.quilt, gold = this.sky.lamp({ color: '#ffb45a', power: 3.4, reach: 7, want: 0, pos: at(1.75, 2.1, 1.9) });
    this.cam.move(R.shot('sill'), 2.6); X.group.visible = true; await this.wait(1.4);
    // it stands on something out there and looks over the edge
    const inward = Math.atan2(-Math.cos(turn), Math.sin(turn)), side = turn - 0.35; c.group.visible = true; c.mode = 'stand'; c.place(0, -9, 0, inward); c.pupil = 1; c.idle = false; c.mat.color.setScalar(0.1); c.whiskers.visible = false;
    for (const e of c.eyes) e.u.uLit.value = 3; c.look = this.cam.cam.position; this.cam.focus = c.pos; a.sfx.rustle(); R.gust(0.4); await this.tween(1.5, (k) => { c.pos.copy(at(0.62, lerp(-0.1, 0.7, k), -0.98)); }, ease.outCubic); await this.wait(0.6);
    c.act('blink'); await this.wait(1.3); c.look = R.bed; c.act('ears'); a.sfx.mrrp(); await this.wait(0.8);
    // and up it is, and the whole room is golden
    this.say(6, { wait: false }); a.setIntensity(0.7); a.play('candle'); const from = c.pos.clone(), to = w.sill.world(0, 0, V(0, 0, 0)); a.sfx.hop(); this.b.group.visible = true; this.b.warm = 1; gold.want = 1; c.whiskers.visible = true;
    await this.tween(0.55, (k) => { c.mat.color.setScalar(lerp(0.1, 1, k)); c.pos.lerpVectors(from, to, k); c.pos.y += Math.sin(Math.PI * k) * 0.42; c.air = k; c.yaw = lerp(inward, side, smooth(k)); }, ease.linear); c.air = null; c.squash(2.4); a.sfx.land();
    a.sfx.bell(); R.gust(1.1); R.candle.blow(0.8); this.later(0.25, () => R.candle.blow(0)); this.fx.burst('stars', c.pos.clone().add(V(0.3, 0.4, 0.2)), 1.6); for (const e of c.eyes) e.u.uLit.value = 1; w.set(w.sill, 0, 0, side); c.mode = 'sit';
    await this.wait(1.1);
    // she is awake at once; Papa needs a moment
    this.cam.focus = null; this.cam.move(R.shot('bed', { h: 1.8 }), 1.3); ch.mood = 'wonder'; await this.wait(0.5); a.sfx.chime(3); this.tween(1.2, (k) => { R.recline(1 - k); R.calm = 1 - k; R.dim = lerp(0.5, 0.8, k); }).catch(() => {});
    const face = () => A.copy(c.pos).setY(c.pos.y + 0.5); R.watch(face, 'child'); ch.arms.L = ch.arms.R = 'rest'; ch.sway = p.sway = 1; await this.wait(0.9); p.tilt = 0; p.mood = 'yawn'; R.watch(null, 'papa'); await this.wait(0.7); p.mood = 'wonder';
    R.watch(face); p.lean = 0.2; await this.wait(0.8);
    // a cat follows a light: show it the way to her
    g.size = 0.13; g.show(at(-0.05, 1.95, 0.45)); g.go(at(1.16, 1.62, 0.85)); g.speed = 2.2; c.idle = true; c.look = g.pos; a.sfx.sparkle(); this.cam.move(R.shot('both'), 1.4); w.frozen = false; await this.wait(0.9);
    const lap = this.on(1.72, 1.12, -0.12), L = V(0, 0, 0); g.fit = this.relief([at(0.5, 2.0, 0.4), this.in(0.7, 1.05, 0.1), lap, this.in(-0.5, 0.6, 0.6), this.in(1.1, 2.2, -0.9)]); g.frozen = false; g.goal = null; let think = 0;
    await this.ask({
      kind: 'free', at: () => lap, r: 0.6, text: T.lead, after: 0.1, paw: 1.2, tap: (q) => { this.touch(q); g.go(this.near(q, lap, 0.7) < 1.3 ? lap : this.unproject(q, g.pos)); return true; }, act: (down) => { if (down) g.go(lap); },
      auto: () => { if (!g.goal) g.go(lap); },
      test: (dt) => {
        c.look = g.pos; think -= dt; if (think > 0 || w.air || w.gather) return false; think = 0.2; R.cot.worldToLocal(L.copy(g.pos)); if (w.perch === w.sill) { if (L.x > 0.35 && L.x < 3) w.go(Q, { at: Q.along(-0.62) }); return false; }
        const x = clamp(L.x - 0.45, 0.62, 1.2) - 1.32, s = Q.along(x), d = Math.hypot(s.x - w.l.x, s.z - w.l.z); if (d > 0.1) w.go(Q, { at: s }); return x > -0.15 && d < 0.2;
      }
    });
    g.frozen = true; g.fit = null; g.go(this.in(0.2, 2.1, 0.2)); g.on = 0; this.tween(1, (k) => { gold.want = 1 - k; }).catch(() => {}); w.go(Q, { at: Q.along(-0.1, -0.02), face: Q.yaw }); await this.wait(0.7); w.frozen = true; w.stop(); c.speed = 0;
    c.mode = 'stand'; await this.tween(0.3, () => { let d = Q.yaw - c.yaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; c.yaw += d * 0.25; }); this.cam.move(R.shot('give'), 1.5);
    this.later(3.3, () => { this.cam.move(R.shot('tale'), 1.9); }); this.later(3.6, () => { c.mode = 'loaf'; }); this.hareLight = await R.handOver(this, { cat: c, bundle: this.b, tale: taleById('hare') }); this.b.gone = true; await this.wait(1.0);
  }

  // it looks back once and is gone; and we are outside with it, where the tales wait among the leaves like white fruit
  async leave() {
    const { room: R, audio: a, cat: c, w, g, across: X } = this, up = this.cam.vh > this.cam.vw, W = R.wall; g.on = 0; c.mode = 'stand'; await this.wait(0.35); w.frozen = false; w.o.speed = 2.2; c.look = null; c.happy = 0; X.grove(true);
    this.cam.move(R.shot('both'), 1.4); w.go(w.sill, { at: { x: 0, z: 0 } }); R.watch(() => A.copy(c.pos).setY(c.pos.y + 0.5)); await this.until(() => !w.busy, 5); c.mode = 'stand'; c.look = R.child.headAt(V(0, 0, 0));
    this.cam.move(R.shot('sill', { h: 1.9 }), 1.2); await this.wait(1.1); c.act('blink'); a.sfx.purr(1.2); R.child.wave(2); await this.wait(1.2); c.look = null;
    a.setIntensity(1); a.ambience('night'); this.inside(false); w.o.speed = 3.4; this.cam.move(R.shot('gate', { h: 1.9 }), 1.0); await this.wait(0.45); w.go(w.road.get('t0'), { at: { x: 0.1, z: 0.35 } }); R.gust(1.2); await this.wait(0.5);
    this.cam.farBlur = 0.4; this.cam.move(R.shot('out'), 1.9); this.tween(1.8, (k) => { R.air = k; }).catch(() => {}); await this.wait(1.35);
    // a new tale from the tree
    R.veil(true); const b = this.b2 = this.bundle(2.4); b.group.visible = true; a.sfx.shimmer(); this.fx.burst('stars', c.pos.clone().add(V(0.2, 0.5, 0.2)), 1.2);
    this.tween(0.5, (k) => { b.warm = k; b.group.scale.setScalar(k / c.k.size); }, ease.outBack).catch(() => {}); X.prowl(0); const h = this.hareLight; h.group.position.copy(this.at(6.3, 4.4, -14.5)); h.group.scale.setScalar(0.72); h.set(0); h.draw(3);
    this.cam.follow({ at: () => A.copy(c.pos).setY(c.pos.y + 0.7), w: up ? 4.6 : 8, h: 4.6, yaw: W.rotation.y + 0.08, pitch: 0.14, fov: 38 }, { soft: 0.5, lead: 0.5, in: 1.7 }); await this.wait(0.9); w.go(w.road.get('t1'), { at: { x: 0, z: 0.35 } });
    await this.until(() => !w.busy, 3); await this.wait(0.25); w.go(w.road.get('t2'), { at: { x: -0.2, z: 0.35 } }); X.prowl(1); await this.until(() => !w.busy, 3);
    this.cam.move(R.shot('town'), 4.4); X.wins.forEach((q, i) => { if (!q.on) X.wake(i); }); await this.wait(0.8); w.go(w.road.get('t3'), { at: { x: 0, z: 0.35 } }); X.prowl(2); a.sfx.twinkle(); await this.wait(4.4);
  }
}
