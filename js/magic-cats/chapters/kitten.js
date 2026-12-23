// Magic cats — chapter 3, "The kittens help them." First you are Papa, with two big tales, and a kitten runs along behind you. Then
// you are the kitten: with one tiny tale, puffing; with a bigger one; with two at once. And one day the whole street is yours, and
// Papa only watches from the old tree while the sky fills with tales.

import { Chapter, Vector3 } from './chapter.js';
import { deliver } from './deliver.js';
import { Street } from '../sets/street.js';
import { Cat } from '../actors/cat.js';
import { Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { taleById } from '../tales.js';
import { lerp, clamp01, ease } from '../util.js';

const T = {
  take: { en: 'Two big tales for Papa', de: 'Zwei große Märchen für Papa', ru: 'Две большие сказки для папы' },
  who: { en: 'Somebody is hiding in the leaves', de: 'Da versteckt sich jemand im Laub', ru: 'Кто-то прячется в листве' },
  show: { en: 'Show the kitten the way to the lit window', de: 'Zeig dem Kätzchen den Weg zum hellen Fenster', ru: 'Покажи котёнку дорогу к светлому окну' },
  push: { en: 'Give it a little push', de: 'Hilf ihm ein bisschen hoch', ru: 'Подтолкни его чуть-чуть' },
  tiny: { en: 'One tiny little tale', de: 'Ein winzig kleines Märchen', ru: 'Одна маленькая сказочка' },
  follow: { en: 'Now you are the kitten. After Papa!', de: 'Jetzt bist du das Kätzchen. Hinter Papa her!', ru: 'Теперь котёнок — это ты. За папой!' },
  bigger: { en: 'A bigger one!', de: 'Ein größeres!', ru: 'Побольше!' },
  two: { en: 'Two at once!', de: 'Zwei auf einmal!', ru: 'Целых две!' },
  alone: { en: 'Every lit window is waiting for you', de: 'Jedes helle Fenster wartet auf dich', ru: 'Каждое светлое окно ждёт тебя' }
};

export default class Kitten extends Chapter {
  async build() {
    this.sky.set('night'); this.sky.shadowSize = 13; const s = this.street = this.add(new Street({ show: this, from: -34.5, to: 33 })), road = this.road = s.road, a = this.audio;
    const cat = (kind, at, o) => { const c = this.add(new Cat(kind, { seed: o.seed })), w = new Walker(c, road, road.get(at), { speed: o.speed, on: (k, d) => { if (k === 'leap') { a.sfx.hop(); if (this.walker === w) a.playerNote({ vel: 0.45 }); } else if (k === 'land') { a.sfx.land(0, kind === 'kitten'); if (d.on.tree) this.fx.burst('leaves', c.pos, kind === 'kitten' ? 0.5 : 0.9); } else if (k === 'step' && this.walker === w) a.sfx.step(); else if (k === 'edge') a.sfx.mrrp(kind === 'kitten'); } }); this.tickers((dt) => w.update(dt)); return [c, w]; };
    [this.papa, this.pw] = cat('papa', 't1', { seed: 2, speed: 3.4 }); [this.kit, this.kw] = cat('kitten', 't1', { seed: 5, speed: 3.6 }); this.pw.set(road.get('t1'), -0.3, 0.35, 0); this.kw.set(road.get('t1'), 0.75, 0.55, Math.PI); this.kit.group.visible = false; this.kw.frozen = true;
    // tales waiting among the leaves, like white fruit
    const t = s.trees.t1; this.pile = [[-0.75, 0.62, 0.19], [0.2, 0.95, 0.2], [1.02, 0.5, 0.115]].map(([x, z, r]) => { const b = new Bundle({ r, sky: this.sky, hang: false, power: 0.8 }); b.home = new Vector3(x, (t.top(x, z) || t.H) + r * 0.9, z); b.group.position.copy(b.home); t.crown.add(b.group); this.tickers((dt) => { if (!b.gone) b.update(dt); }); return b; });
    this.eye = new Vector3(); const near = (c, k) => () => this.eye.set(c.pos.x, lerp(c.pos.y, 4.5, k) + 0.5, 0); this.asPapa = { at: near(this.papa, 0.35), w: 8.4, h: 4.9, pitch: 0.13, yaw: 0.1, fov: 32 }; this.asKit = { at: near(this.kit, 0.25), w: 6.4, h: 3.9, pitch: 0.1, yaw: 0.12, fov: 34 };
    this.cam.cut({ at: [this.papa.pos.x + 0.2, this.papa.pos.y + 0.5, 0], w: 5.6, h: 3.4, pitch: 0.16, yaw: 0.16, fov: 30 }); this.cam.farBlur = 0.75; this.drawn = [];
    this.toy(() => this.papa.pos.clone().setY(this.papa.pos.y + 0.4), 0.6, () => { this.papa.act('blink'); a.sfx.purr(1.2); this.fx.burst('hearts', this.papa.pos.clone().setY(this.papa.pos.y + 0.9)); }); for (const id in s.trees) if (s.trees[id].owl) this.toy(() => s.trees[id].group.localToWorld(new Vector3(0, s.trees[id].H * 0.4, 1)), 0.7, () => a.sfx.owl());
    for (const w of s.win) this.toy(w.mid, 0.7, () => { if (w.lit) { w.doll.wave(1.6); a.sfx.giggle(); } else a.sfx.tick(); });
  }
  // a bundle floats from where it lies into a mouth; side: −1 / 1 when two hang there
  async pick(b, cat, side) { const A = b.group.getWorldPosition(new Vector3()), M = new Vector3(), P = new Vector3(); this.scene.attach(b.group); this.audio.sfx.shimmer(); await this.tween(0.7, (k) => { cat.anchor('mouth', P); cat.toWorld(P); M.lerpVectors(A, P, k); M.y += Math.sin(Math.PI * k) * 0.3 - b.r * k; b.group.position.copy(M); }); cat.mouthNode.add(b.group); b.group.position.set(0, 0, 0); b.group.rotation.set(0, 0, 0); b.hang = true; b.inner.position.y = b.halo.group.position.y = -b.r * 1.42; const s = 1 / cat.k.size; b.group.scale.setScalar(s); if (side) b.group.position.set(-0.02, 0, side * b.r * 0.62 * s); }
  fresh(r, cat, side, tale) { const b = new Bundle({ r, sky: this.sky }); this.tickers((dt) => { if (!b.gone) b.update(dt); }); cat.mouthNode.add(b.group); const s = 1 / cat.k.size; b.group.scale.setScalar(s); if (side) b.group.position.set(-0.02, 0, side * r * 0.62 * s); this.tween(0.5, (k) => { b.warm = k; }).catch(() => {}); return b; }
  // walk up to a window, stand in the cat's own place on the ledge, hand the tale over
  async bring(w, win, bundle, tale, o) {
    o = o || {}; const c = w.cat; await this.ask({ kind: 'go', walker: w, to: win.perch, spot: win.spot, face: win.face, r: 0.8, text: o.text, after: o.after === undefined ? 1.5 : o.after, paw: 3.2 }); await this.hand(w, win, bundle, tale, o); }
  async hand(w, win, bundle, tale, o) { const c = w.cat; w.frozen = true; w.stop(); c.speed = 0; c.mode = 'sit'; await this.tween(0.25, () => { let d = win.face - c.yaw; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; c.yaw += d * 0.25; }); const ch = await deliver(this, Object.assign({ cat: c, win, bundle, tale: taleById(tale) }, o)); this.drawn.push(ch); w.frozen = false; }
  wake(id) { const w = this.street.window(id); this.street.wake(w, true); this.audio.sfx.chime(3); w.doll.look = this.walker ? this.walker.cat.pos : this.papa.pos; return w; }

  async run() {
    const { street: s, papa, pw, kit, kw, road, audio: a } = this; a.play('kitten'); a.ambience('night'); a.setIntensity(0.55);
    // two big tales
    this.say(0, { wait: false }); papa.mode = 'stand'; papa.look = this.pile[0].group.getWorldPosition(new Vector3()); await this.wait(1.6); const [b1, b2, b3] = this.pile; let n = 0;
    await this.ask({ kind: 'tap', list: [b1, b2].map((b) => ({ at: () => b.group.getWorldPosition(this.eye), r: 0.42, on: () => { this.spawn(() => this.pick(b, papa, n++ ? 1 : -1)); } })), text: T.take, after: 0.4 }); papa.look = null; await this.wait(1.1);
    // somebody small
    await this.say(1, { wait: false }); const t1 = s.trees.t1; let rustle = true; this.tickers(() => { if (rustle && Math.random() < 0.05) { const p = new Vector3(); kit.group.getWorldPosition(p); t1.hit(p, 0.7); this.fx.burst('leaves', p, 0.4); a.sfx.rustle(); } }); papa.look = kit.pos; await this.ask({ kind: 'tap', at: () => this.eye.copy(kit.pos).setY(kit.pos.y + 0.15), r: 0.6, text: T.who, after: 0.3 }); rustle = false;
    kit.group.visible = true; const y = kit.pos.y; kit.air = 0; a.sfx.meow(true); this.fx.burst('leaves', kit.pos, 2); await this.tween(0.62, (k) => { kit.air = k; kit.pos.y = y - 0.5 * (1 - k) + Math.sin(Math.PI * k) * 0.75; }, ease.linear); kit.air = null; kit.squash(3); kw.frozen = false; kit.act('shake'); await this.wait(0.9); papa.look = null;
    // side by side
    this.say(2, { wait: false }); kw.tail(pw); this.cam.follow(this.asPapa, { soft: 0.42, lead: 0.4, in: 1.4 }); a.setIntensity(0.85); const w1 = this.wake('honey'); await this.bring(pw, w1, b1, 'castle', { text: T.show, after: 0.2 });
    // the kitten tries the window too: two paws on the ledge and a lot of wriggling
    await this.climb(w1);
    // a tiny one for the kitten, and from now on the player is the kitten
    this.say(3, { wait: false }); this.cam.move({ at: [w1.at.x + 1.2, w1.at.y + 0.2, 0], w: 5.6, h: 3.4, pitch: 0.14, yaw: 0.1, fov: 32 }, 1.2); kw.lead = null; const tree = w1.tree; pw.go(tree, { at: { x: 0.7, z: 0.25 }, face: Math.PI }); kw.go(tree, { at: { x: -0.35, z: 0.35 }, face: 0 }); await this.until(() => !pw.busy && !kw.busy, 5); this.scene.attach(b3.group); { const p = new Vector3(); papa.toWorld(papa.anchor('mouth', p)); b3.group.position.copy(p).add(new Vector3(-0.35, -0.42, 0.25)); b3.home = b3.group.position.clone(); }
    await this.ask({ kind: 'tap', at: () => b3.group.position, r: 0.45, text: T.tiny, after: 0.2 }); await this.pick(b3, kit); kit.happy = 1; kit.act('shake'); a.sfx.mrrp(true); await this.wait(0.6); kit.happy = 0;
    this.say(4, { wait: false }); this.hero(kw); kw.o.speed = 2.7; kw.o.hop = 0.8; this.puffing(true); this.cam.follow(this.asKit, { soft: 0.38, lead: 0.4, in: 1.4 }); this.guide(); const w2 = this.wake('lilac'); await this.bring(kw, w2, b3, 'mushroom', { text: T.follow, after: 0.2, size: 0.8 }); this.puffing(false); a.sfx.fanfare(); this.leadOn = false;
    // bigger, then two
    this.say(5, { wait: false }); await this.grow(0.79); let b = this.fresh(0.15, kit); this.story.hint(null); kw.o.speed = 3.2; kw.o.hop = 0.9; this.cam.follow(this.asKit, { soft: 0.38, lead: 0.4, in: 1.2 }); this.guide(); const w3 = this.wake('teal'); await this.bring(kw, w3, b, 'umbrella', { text: T.bigger, after: 0.2, size: 1.0 });
    await this.grow(0.9); this.cam.follow(Object.assign({}, this.asKit, { w: 7.2, h: 4.3 }), { soft: 0.38, lead: 0.4, in: 1.2 }); const c1 = this.fresh(0.165, kit, -1), c2 = this.fresh(0.165, kit, 1); this.guide(); const w4 = this.wake('blue'), w5 = this.wake('pink'); kw.o.speed = 3.5; kw.o.hop = 1; await this.bring(kw, w4, c1, 'ship', { text: T.two, after: 0.2 }); this.cam.follow(Object.assign({}, this.asKit, { w: 7.2, h: 4.3 }), { soft: 0.38, lead: 0.4, in: 1.1 }); await this.bring(kw, w5, c2, 'clock', { quick: true, after: 2 }); this.leadOn = false;
    // and one day, without Papa
    kw.stop(); pw.go(road.get('old'), { at: { x: 0.2, z: 0.4 }, face: 0 }); await this.grow(0.98); papa.look = kit.pos; this.say(6, { wait: false }); a.setIntensity(1); const tall = this.cam.vh > this.cam.vw; this.cam.move({ at: [tall ? 12.5 : 17, 5.4, -1], w: tall ? 13 : 31, h: 10.5, pitch: 0.05, yaw: 0.05, fov: 36 }, 2.4); if (tall) this.wait(1.4).then(() => this.cam.move({ at: [25, 5.4, -1], w: 13, h: 10.5, pitch: 0.05, yaw: 0.05, fov: 36 }, 2.6)).catch(() => {}); const rest = []; for (const id of ['cream', 'plum', 'green', 'peach']) { await this.wait(0.45); rest.push(this.wake(id)); } await this.wait(tall ? 2.2 : 1.2);
    const tales = ['balloon', 'hare', 'teapot', 'fish'], sacks = [[0.15, -1], [0.17, 1], [0.13, 0], [0.12, 0]].map(([r, side], i) => { const q = this.fresh(r, kit, side); if (i > 1) q.group.position.x = -0.12 + i * 0.05; return q; }); this.cam.follow(Object.assign({}, this.asKit, { w: 9, h: 5.4 }), { soft: 0.36, lead: 0.5, in: 1.2 }); kw.o.speed = 4.0; kw.o.hop = 1.15; const first = () => rest.filter((w) => !w.done).sort((p, q) => Math.abs(p.at.x - kit.pos.x) - Math.abs(q.at.x - kit.pos.x))[0];
    while (rest.some((w) => !w.done)) {
      const here = () => { const w = kw.perch.window; return w && !w.done && rest.indexOf(w) >= 0 && !kw.air ? w : null; }; await this.ask({ kind: 'free', at: () => first().mid, r: 0.8, text: T.alone, after: 1.2, paw: 5, test: () => !!here(), act: () => { const w = first(); kw.go(w.perch, { at: w.spot, face: w.face }); }, auto: () => { if (!kw.busy) { const w = first(); kw.go(w.perch, { at: w.spot, face: w.face }); } } });
      const w = here(); kw.dir.x = kw.dir.z = 0; kw.frozen = false; await kw.arrive(w.perch, { at: w.spot, face: w.face }); await this.hand(kw, w, sacks.shift(), tales.shift(), { quick: true, size: 1.05 }); this.cam.follow(Object.assign({}, this.asKit, { w: 9, h: 5.4 }), { soft: 0.36, lead: 0.5, in: 1.0 });
    }
    // the whole street under a sky full of tales
    kw.frozen = false; a.sfx.fanfare(); this.cam.move({ at: [tall ? 22 : 4, 7.4, -3], w: tall ? 15 : 46, h: tall ? 13 : 17, pitch: -0.02, yaw: 0.03, fov: 38 }, tall ? 2 : 4.5); if (tall) this.wait(2.2).then(() => this.cam.move({ at: [-6, 7.4, -3], w: 15, h: 13, pitch: -0.02, yaw: 0.03, fov: 38 }, 5)).catch(() => {}); for (const w of s.win) if (w.lit) w.doll.cheer(); kw.go(road.get('old'), { at: { x: -0.75, z: 0.45 }, face: 0 }); this.drawn.forEach((c, i) => { this.wait(0.8 + i * 0.22).then(() => { c.set(0); c.draw(1.8); a.sfx.twinkle(); }).catch(() => {}); }); await this.wait(tall ? 7.4 : 5.2);
    this.cam.move({ at: () => this.eye.copy(papa.pos).add(new Vector3(-0.25, 0.75, 0)), w: 5, h: 3.4, pitch: 0.02, yaw: 0.14, fov: 32 }, 3); await this.until(() => !kw.busy, 14); kit.mode = 'sit'; papa.mode = 'sit'; papa.look = kit.anchor('headTop', new Vector3()).applyMatrix4(kit.group.matrixWorld); await this.wait(1.2); papa.act('groom'); papa.happy = 1; kit.happy = 1; a.sfx.purr(2.4); this.fx.burst('hearts', kit.pos.clone().setY(kit.pos.y + 1)); await this.wait(3.2);
  }
  // Papa goes ahead and waits at the next tree
  guide() { this.leadOn = true; if (this._g) return; this._g = true; this.tickers(() => { if (!this.leadOn || this.pw.busy || this.pw.frozen) return; const w = this.want; if (!w || w.kind !== 'go' || !w.to.window) return; const goal = w.to.window.tree, me = this.kw.perch.window ? this.kw.perch.window.tree : this.kw.perch, ps = this.road.perches.filter((p) => p.tree), i = ps.indexOf(me), j = ps.indexOf(goal), next = ps[Math.min(j, i + 1)] || goal; if (this.pw.perch !== next && ps.indexOf(this.pw.perch) <= i) { this.pw.go(next, { at: { x: 0.65, z: -0.15 }, face: Math.PI }); } else if (this.pw.still) this.papa.look = this.kit.pos; }); }
  puffing(on) { this.puff = on; if (this._pf) return; this._pf = true; let t = 0; this.tickers((dt) => { if (!this.puff || this.kit.speed < 0.5) return; t += dt; if (t > 0.55) { t = 0; const p = this.kit.toWorld(this.kit.anchor('nose', new Vector3())); this.fx.emit({ at: p, n: 2, kind: 'puff', color: '#ffffff', size: 0.07, alpha: 0.5, vy: 0.4, spread: 0.2, life: 0.6, grow: 1.5 }); this.audio.sfx.blow(); } }); }
  async grow(to) { const k = this.kit.k, from = k.size; this.audio.sfx.rise(); this.fx.burst('stars', this.kit.pos.clone().setY(this.kit.pos.y + 0.4), 1); this.kit.act('stretch'); await this.tween(1.3, (u) => { k.size = lerp(from, to, u); this.kit.size = k.size; }, ease.outBack); }
  async climb(win) {
    const { kit, kw, audio: a } = this; kw.lead = null; const side = win.side, x = win.at.x + (win.spot.x - side * -0.05), ledge = win.at.y; await kw.arrive(win.tree, { at: { x: clamp01(0.5) * 0, z: -0.3 } }); await this.wait(0.2); kw.frozen = true; const from = kit.pos.clone(), hang = new Vector3(win.at.x + win.small.x, ledge - 0.46, win.at.z + 0.27); kit.look = null; this.cam.move({ at: win.shot, w: 5, h: 3, pitch: 0.06, yaw: win.side * -0.2, fov: 30 }, 0.9);
    // too short
    a.sfx.mrrp(true); kit.mode = 'crouch'; await this.wait(0.35); kit.mode = 'stand'; a.sfx.hop(); await this.tween(0.55, (k) => { kit.air = k * 0.6; kit.pos.lerpVectors(from, hang, k); kit.pos.y += Math.sin(Math.PI * k) * 0.55; kit.yaw = Math.PI / 2; kit.pitchG = 0.9 * k; }, ease.linear); a.sfx.thump(); let hold = true; this.tickers(() => { if (!hold) return; kit.air = 0.25 + 0.12 * Math.sin(this.t * 14); kit.pitchG = 1.0 + 0.08 * Math.sin(this.t * 11); kit.pos.x = hang.x + Math.sin(this.t * 9) * 0.02; }); this.papa.look = hang; win.doll.look = hang; win.doll.mood = 'wonder'; win.doll.arms.L = win.doll.arms.R = 'reach';
    await this.ask({ kind: 'tap', at: () => this.eye.copy(hang).setY(hang.y + 0.15), r: 0.6, text: T.push, after: 0.2 }); hold = false; a.sfx.meow(true); const top = new Vector3(win.at.x + win.small.x, ledge, win.at.z + win.small.z), h0 = kit.pos.clone(); await this.tween(0.6, (k) => { kit.pos.lerpVectors(h0, top, k); kit.pos.y += Math.sin(Math.PI * k) * 0.3; kit.pitchG = lerp(1, 0, k); kit.yaw = lerp(Math.PI / 2, -0.9, k); kit.air = 0.4 + k * 0.6; }, ease.linear); kit.air = null; kit.pitchG = 0; kit.squash(2.5); a.sfx.bell(); this.fx.burst('stars', kit.pos.clone().setY(kit.pos.y + 0.4), 0.8); win.doll.mood = 'happy'; win.doll.cheer(); kit.mode = 'sit'; kit.happy = 1; await this.wait(1.4); kit.happy = 0; win.doll.arms.L = win.doll.arms.R = 'cheek'; kw.set(win.perch, win.small.x, win.small.z, -0.9); kw.frozen = false; this.papa.look = null;
  }
}
