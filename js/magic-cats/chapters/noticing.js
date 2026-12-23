// Magic cats — chapter 6, "And when the children have grown a little, the magic cats begin to bring the tales to them." You are a pair
// of eyes. The girl gets her tale and reads it; the last page of the book is empty, and from there on the tales are all around her: rest
// your gaze on an ordinary thing, hold still, and it slowly shows what it really is. Everything in this chapter is won by being
// patient: a stone, a street lamp, a slide, a puddle, the washing; the bench that is a bed; and at last, in the lavender sea she
// dreams herself into, the trust of a white calf.

import { Mesh, PlaneGeometry, ShaderMaterial, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Vector2, Color } from '../../vendor/three.min.js';
import { Chapter, Vector3 } from './chapter.js';
import { Meadow, Rider, Pool, Sleeper, Parade, PLACE, FOUND, overTown, overSea, constellation, wakeStars, lighten, snail, giraffe, dragon } from '../sets/meadow.js';
import { Cat } from '../actors/cat.js';
import { Doll } from '../actors/doll.js';
import { Calf } from '../actors/calf.js';
import { Road, Walker } from '../actors/walker.js';
import { Bundle } from '../actors/bundle.js';
import { Book } from '../world/props.js';
import { U } from '../engine/shade.js';
import { lerp, clamp, clamp01, ease, smooth, TAU } from '../util.js';

const T = {
  bring: { en: 'Bring her the tale', de: 'Bring ihr das Märchen', ru: 'Отнеси ей сказку' },
  open: { en: 'Open it', de: 'Mach es auf', ru: 'Развяжи узелок' },
  page: { en: 'Turn the page', de: 'Blättere um', ru: 'Переверни страницу' },
  stone: { en: 'Rest your gaze on the stone, and wait', de: 'Lass deinen Blick auf dem Stein ruhen und warte', ru: 'Задержи взгляд на камне и подожди' },
  stoneF: { en: 'Rest a finger on the stone, and watch', de: 'Leg den Finger auf den Stein und schau hin', ru: 'Положи палец на камень и смотри' },
  look: { en: 'Look at something for a long, long time', de: 'Schau dir etwas ganz, ganz lange an', ru: 'Смотри на любую вещь долго-долго' },
  lookF: { en: 'Rest a finger on anything, and keep watching', de: 'Leg den Finger auf etwas und schau lange hin', ru: 'Положи палец на любую вещь и долго смотри' },
  bench: { en: 'And now look at the bench', de: 'Und jetzt schau dir die Bank an', ru: 'А теперь посмотри на скамейку' },
  sleep: { en: 'Close your eyes: press and hold', de: 'Mach die Augen zu: drücken und halten', ru: 'Закрой глаза: нажми и держи' },
  still: { en: 'Hold out your hand and keep very still', de: 'Streck die Hand aus und halt ganz still', ru: 'Протяни руку и не шевелись' },
  ride: { en: 'Ride towards the light', de: 'Reite zum Licht', ru: 'Поезжай к свету' },
  stay: { en: 'Stay as long as you like. Then stroke the calf', de: 'Bleib, solange du magst. Dann streichle das Kälbchen', ru: 'Оставайся сколько хочешь. Потом погладь телёнка' }
};
const DAY = new Color('#c4bfdc'), NIGHT = new Color('#121a48');
const V = (x, y, z) => new Vector3(x, y, z);

// ── the gaze ── a ring of chalk. While it rests on something the rest of the world goes quiet, as if tissue paper lay over it
class Gaze {
  constructor() {
    this.x = this.y = 0; this.r = 90; this.veil = 0; this.ring = 0; this.k = 0; this.vw = this.rw = 0; const u = this.u = { uAt: { value: new Vector2() }, uRes: { value: new Vector2(1, 1) }, uR: { value: 90 }, uVeil: { value: 0 }, uRing: { value: 0 }, uK: { value: 0 }, uTint: { value: new Color('#c4bfdc') }, uTime: U.uTime, uGrain: U.uGrain };
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vU; uniform vec2 uAt, uRes; uniform float uR, uVeil, uRing, uK, uTime; uniform vec3 uTint; uniform sampler2D uGrain;
        void main() {
          vec2 p = vec2(vU.x * 0.5 + 0.5, 0.5 - vU.y * 0.5) * uRes, d = p - uAt; float r = length(d), a = atan(d.y, d.x);
          float q = r / (uR * (1.0 + (texture2D(uGrain, vec2(a * 0.159 + 0.5, uTime * 0.013)).g - 0.5) * 0.14 + 0.012 * sin(uTime * 1.7)));
          float fib = texture2D(uGrain, p / 560.0).r * 0.6 + texture2D(uGrain, p / 210.0).g * 0.4, v = uVeil * smoothstep(0.86, 1.75, q) * (0.78 + 0.44 * fib);
          float w = 2.6 / uR, tooth = texture2D(uGrain, vec2(a * 0.75, q * 1.7)).r * 0.6 + texture2D(uGrain, p / 170.0).a * 0.4, line = smoothstep(w * 2.0, w * 0.4, abs(q - 1.0)) * smoothstep(0.28, 0.6, tooth + 0.12);
          float on = smoothstep(0.012, 0.0, fract(0.25 - a / 6.2832) - uK) * step(0.001, uK); vec3 c = mix(vec3(0.62, 0.68, 0.85), vec3(1.9, 1.35, 0.5), on);
          gl_FragColor = vec4(uTint * v + c * line * uRing + vec3(1.0, 0.8, 0.4) * smoothstep(1.0, 0.7, q) * uK * uRing * 0.05, v); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 17; this.group = this.mesh;
  }
  // tissue by day, dusk by night
  tint(k) { const c = this.u.uTint.value; c.copy(DAY).lerp(NIGHT, k); this.deep = lerp(0.24, 0.5, k); }
  update(dt) { const f = 1 - Math.exp(-dt * 5); this.vw += (this.veil - this.vw) * f * 0.6; this.rw += (this.ring - this.rw) * f; this.mesh.visible = this.vw > 0.004 || this.rw > 0.004; const u = this.u; u.uRes.value.set(this.w, this.h); u.uAt.value.set(this.x, this.y); u.uR.value = this.r; u.uVeil.value = this.vw * this.deep; u.uRing.value = this.rw; u.uK.value = this.k; }
}

export default class Noticing extends Chapter {
  async build() {
    this.sky.set('afternoon'); this.sky.shadowSize = 12; const m = this.meadow = this.add(new Meadow({ show: this })), q = this.q = m.square, w = this.ws = q.w, a = this.audio; this.sea = m.sea;
    this.gaze = new Gaze(); this.scene.add(this.gaze.mesh); this.tickers((dt) => { this.gaze.w = this.cam.vw; this.gaze.h = this.cam.vh; this.gaze.tint(q.lit); this.gaze.update(dt); }); this.found = 0; this.world = 0; this.nv = V(0, 0, 0); this.ov = V(1.5, 2.75, 0); this.ovx = 1.5;
    // she sits on the bench and swings her legs
    const b = PLACE.bed, g = this.girl = this.add(lighten(new Doll('rose', { look: { tall: 1.15 } }))); g.pose = 'sit'; g.dangle = true; g.place(b[0] - 0.42, 0.52, b[1] + 0.03, 0.12); g.arms.L = g.arms.R = 'cheek'; g.mood = 'wistful'; this.legs = 1; this.tickers((dt) => { if (g.pose === 'sit' && this.legs) { g.leg.L.kn.rotation.x += Math.sin(this.t * 2.1) * 0.3 * this.legs; g.leg.R.kn.rotation.x += Math.sin(this.t * 2.1 + 2.6) * 0.3 * this.legs; } });
    // Papa comes down from the tree
    const c = this.papa = this.add(new Cat('papa', { seed: 2 })), road = this.road = new Road(); road.add('tree', { tree: q.tree }); road.add('path', { box: { x0: -6.0, x1: 2.4, z0: -0.1, z1: 1.2, y: 0.02 } }); road.add('seat', { box: { x0: b[0] - 0.85, x1: b[0] + 0.85, z0: b[1] - 0.16, z1: b[1] + 0.2, y: 0.5 } }); road.chain('tree', 'path', 'seat');
    this.b = new Bundle({ r: 0.17, sky: this.sky }); this.b.warm = 0.55; c.mouthNode.add(this.b.group); this.tickers((dt) => { if (!this.b.gone) this.b.update(dt); }); this.w = new Walker(c, road, road.get('tree'), { on: (k, d) => { if (k === 'leap') { a.sfx.hop(); a.playerNote({ vel: 0.45 }); } else if (k === 'land') { a.sfx.land(0, true); if (d.on.tree) this.fx.burst('leaves', c.pos, 0.8); } else if (k === 'step') a.sfx.step(); else if (k === 'edge') { a.sfx.mrrp(false); c.act('ears'); } } }); this.tickers((dt) => this.w.update(dt)); this.w.set(road.get('tree'), 0.7, 0.75, -0.35);
    // the book, with little ones of what she is going to meet
    const bk = this.book = this.add(new Book({ size: 1.25, color: '#7a4fa0', open: 0 })); bk.group.position.set(b[0] - 0.42, 0.74, b[1] + 0.42); bk.group.rotation.x = 0.12; bk.group.visible = false; const mini = (f, size, y, x) => { const o = f({ size, tier: this.tier }); o.set(1); o.group.position.set(x || 0, y || 0, 0); for (const e of o.eyes) e.want = 1; o.group.visible = false; o.chalk.group.visible = false; bk.figure(o.group); return o; }; this.minis = [mini(snail, 0.62, 0, 0.03), mini(giraffe, 0.108, 0, 0.04), mini(dragon, 0.145, 0, -0.06)]; this.minis[2].lift = 0.4; this.tickers((dt) => { for (const o of this.minis) if (o.group.visible && bk.group.visible) o.update(dt, this.t, 0.2); });
    this.leaf = new Mesh(new PlaneGeometry(0.35, 0.46).rotateX(-Math.PI / 2).translate(0.18, 0, 0), this.book.half[0].children[0].material.clone()); this.leaf.visible = false; this.leaf.position.y = 0.075; bk.group.add(this.leaf);
    q.front.visible = this.up; this.toysOfTheSquare(); this.cam.cut({ at: [2.2, 5.4, -2], w: this.up ? 9 : 19, h: 8, pitch: 0.12, yaw: 0.1, fov: 32 }); this.cam.farBlur = 1.0;
  }
  get up() { return this.cam.vh > this.cam.vw; }
  resize(w, h) { super.resize(w, h); if (this.q) this.q.front.visible = h > w; }
  draw() { const L = this.stage.look; L.sat *= lerp(0.8, 1.05, this.world); super.draw(); }                    // the more one has noticed, the more colour the world has
  // things that answer and are never needed
  toysOfTheSquare() {
    const q = this.q, a = this.audio, g = this.girl; this.toy(() => q.ball.position, 0.5, () => { q.bv = (q.ball.position.x > 1 ? -1 : 1) * 2.4; a.sfx.pop(); this.fx.emit({ n: 5, at: q.ball.position, kind: 'dot', color: '#fff3c0', size: 0.05, spread: 0.8, vy: 0.6, life: 0.6 }); }); this.toy(V(-12.2, 0.8, -1.6), 0.9, () => { q.swing.push(1.6); a.sfx.swish(); });
    this.toy(V(-8, 4.6, -0.6), 1.7, () => { q.tree.hit(V(-7.4, 5.4, 0.4), 2); a.sfx.rustle(); this.fx.emit({ n: 14, at: V(-7.4, 4.4, 0.6), jit: 2.4, kind: 'leaf', color: ['#e0702a', '#f3a23a', '#ffd066'], size: 0.12, spread: 0.5, grav: -0.7, drag: 1.4, flip: true, wind: 0.6, life: 3.2 }); }); this.toy(V(2.6, 0.2, -0.35), 0.5, () => { this.fx.emit({ n: 10, at: V(2.3, 0.3, -0.6), kind: 'dot', color: '#f3dfa8', size: 0.05, spread: 0.9, vy: 1.2, grav: -3, life: 0.8 }); a.sfx.pop(); });
    q.houses.forEach((h) => h.windows.forEach((w, i) => { const p = h.group.localToWorld(V(w.x, w.y + w.h / 2, 0.1)); this.toy(p, 0.65, () => { w.my = w.my ? 0 : 1; h.light(i, w.my); a.sfx.chime(2); }); })); this.toy(() => g.headAt(V()), 0.4, () => { if (g.mood !== 'sleep') { g.cheer(); a.sfx.giggle(); } }); this.toy(() => this.papa.anchor('back', V()).applyMatrix4(this.papa.group.matrixWorld), 0.45, () => { this.papa.act('purr'); this.papa.happy = 1; a.sfx.purr(1.6); this.tween(2, (k) => { this.papa.happy = 1 - k; }).catch(() => {}); });
    this.toy(() => this.ws.whale.look(V()), 1.0, (p) => { const h = this.unproject(p, this.ws.whale.group.position, true); this.ws.whale.splash(h.x - PLACE.whale[0], h.z - PLACE.whale[1]); a.sfx.plip(); });
  }

  onTap(p) {
    const a = this.audio, dream = !!this.calf, h = this.unproject(p, dream ? this.nv.set(0, 0.3, 0) : this.nv.set(0, 1, 0.5), dream); if (dream && h.distanceTo(this.calf.pos) < 13) { this.sea.press(h.x, h.z, 1.5, 1); a.sfx.rustle(); this.fx.emit({ n: 6, x: h.x, y: 0.8, z: h.z, jit: 0.8, kind: 'star', color: ['#ffffff', '#f0d2ff'], glow: 1.2, size: 0.07, spread: 0.6, vy: 1.1, life: 1.5 }); }
    else { a.sfx.tick(); this.fx.emit({ n: 5, at: h, kind: 'star', color: '#fff6d8', glow: 1, size: 0.05, spread: 0.5, vy: 0.4, life: 0.8 }); } return true;
  }

  // ── how to look ──
  overview(sec) { const s = this.up ? { at: () => this.ov, w: 6.5, h: 6.2, pitch: 0.17, yaw: 0, fov: 34 } : { at: [1.5, 2.85, 0], w: this.cam.vh < 480 ? 15.5 : 17, h: this.cam.vh < 480 ? 5.4 : 6.3, pitch: 0.15, yaw: 0, fov: 32 }; this.cam.focus = null; if (sec) this.cam.move(s, sec); return s; }
  frame(w, o) { const s = w.shotBox, k = this.up ? 0.82 : 1; return Object.assign({ at: w.world(V(...s.at)), w: s.w * k, h: s.h, pitch: s.pitch || 0.13, yaw: 0.06, fov: 30 }, o || {}); }
  // resolves with the wonder that has shown itself, after somebody has looked at it long enough (small impatient hands may also tap: it adds up)
  async notice(list, text, o) {
    const G = this.gaze, w0 = Object.assign({ need: list }, o || {}), L = { on: null, x: 0, y: 0, px: 0, py: 0, cam: false, n: -1, idle: 0, key: 0, mx: 0, my: 0 }, todo = () => list.filter((w) => !w.found), must = () => w0.need.filter((w) => !w.found), S = {}, P3 = V(); let got = null; G.k = 0; if (!G.x) { G.x = this.cam.vw / 2; G.y = this.cam.vh * 0.42; }
    const next = () => { let b = null, d = 1e9; for (const w of must()) { const s = this.cam.project(w.look(P3), S), e = Math.hypot(s.x - this.cam.vw / 2, (s.y - this.cam.vh / 2) * 0.6); if (e < d) { d = e; b = w; } } return b || list[0]; };
    // arrows: the gaze goes on to the next thing in that direction, and rests there
    const toward = (k) => {
      const W = this.want, cur = W.pick && !W.pick.found ? W.pick : null, l0 = Math.hypot(k.x, k.y); let x0 = G.x, y0 = G.y, b = null, bd = 1e9; if (cur) { const s = this.cam.project(cur.look(P3), S); x0 = s.x; y0 = s.y; }
      for (const w of todo()) { if (w === cur) continue; const s = this.cam.project(w.look(P3), S), x = s.x - x0, y = y0 - s.y, l = Math.hypot(x, y) || 1, c = (x * k.x + y * k.y) / l / l0; if (c > 0.35 && l / c < bd) { bd = l / c; b = w; } }
      W.pick = b || cur || next(); W.self = true; if (L.on !== W.pick) L.on = null; if (this.up && !w0.stay) this.ovx = clamp(W.pick.look(P3).x, -5.4, 9.2);
    };
    const test = (dt) => {
      const W = this.want, game = this.host.game, ptr = game && game.pointer, d = ptr && ptr.down, base = Math.min(this.cam.vw, this.cam.vh) * 0.15; let x = null, y = 0, free = false;
      if (this.key && !d) { L.key -= dt; if (L.key <= 0) { L.key = 0.6; toward(this.key); } } else L.key = 0; if (ptr && ptr.used === 'mouse') { if (W.self && !this.auto && L.mx && Math.hypot(ptr.pos.x - L.mx, ptr.pos.y - L.my) > 3) W.self = false; L.mx = ptr.pos.x; L.my = ptr.pos.y; }
      if (W.self) { if (!W.pick || W.pick.found) W.pick = next(); const s = this.cam.project(W.pick.look(P3), S), f = 1 - Math.exp(-dt * 3.4); x = G.x + (s.x - G.x) * f; y = G.y + (s.y - G.y) * f; free = Math.hypot(s.x - x, s.y - y) > 46; } else if (d) { x = d.x; y = d.y; } else if (ptr && ptr.used === 'mouse' && (ptr.pos.x || ptr.pos.y)) { x = ptr.pos.x; y = ptr.pos.y; }
      if (x === null) { G.ring = 0; L.on = null; } else {
        const v = Math.hypot(x - L.px, y - L.py) / Math.max(dt, 1e-3); L.px = x; L.py = y; G.ring = 1; if (!L.on) { let b = null, bd = 1.05; for (const w of todo()) { const e = this.near({ x, y }, w.look(P3), w.r); if (e < bd) { bd = e; b = w; } } if (b && !free) { L.on = b; L.x = x; L.y = y; L.n = -1; } } else if (!W.self && Math.hypot(x - L.x, y - L.y) > 84 && this.near({ x, y }, L.on.look(P3), L.on.r) > 1.2) L.on = null; else if (!W.self) { L.x += (x - L.x) * dt; L.y += (y - L.y) * dt; }
        const on = L.on; let gx = x, gy = y, gr = base; if (on) { const s = this.cam.project(on.look(P3), S), h = smooth(clamp01(on.see * 2.4)); gx = lerp(x, s.x, h); gy = lerp(y, s.y, h); gr = lerp(base, clamp(this.cam.scaleAt(P3) * on.r * 1.25, 46, this.cam.vh * 0.42), h); on.calm = v < 240 ? 1 : 0.25; }
        const f = 1 - Math.exp(-dt * (W.self ? 9 : 15)); G.x += (gx - G.x) * f; G.y += (gy - G.y) * f; G.r += (gr - G.r) * (1 - Math.exp(-dt * 6));
      }
      // the chalk first; then, if one goes on looking, the paper itself begins to stir
      for (const w of list) { if (w.found) continue; if (w === L.on) { if (w.see < 1) w.see = Math.min(1, w.see + dt / 1.9 * w.calm); else w.k = Math.min(0.24, w.k + dt / 5 * w.calm); } else if (w.rest > 0) w.rest -= dt; else { w.k = Math.max(0, w.k - dt * 0.35); if (w.k === 0) w.see = Math.max(0, w.see - dt * 0.7); } }
      const on = L.on, k = on ? clamp01(on.see * 0.62 + on.k / 0.24 * 0.38) : 0; G.veil = on ? smooth(clamp01(on.see * 2.2)) : 0; G.k += (k - G.k) * (1 - Math.exp(-dt * 10)); this.wind = lerp(0.35, 0.08, k); this.audio.setIntensity(lerp(w0.vol || 0.75, 0.3, k)); if (on) { const n = Math.floor(k * 9); if (n > L.n) { L.n = n; if (n) { this.audio.sfx.chalk(0.24); this.audio.scaleNote(n, { inst: 'glass', vel: 0.32, dur: 0.4 }); } } }
      if (on && on.see > 0.22 && !L.cam && !w0.stay) { L.cam = true; this.cam.focus = null; this.cam.move(this.frame(on), 2.8); } if (!on && L.cam) { L.idle += dt; if (L.idle > 0.5) { L.cam = false; this.overview(1.6); } } else L.idle = 0;
      const full = on && on.k >= 0.24 ? on : list.find((w) => !w.found && w.k >= 0.24); if (full) { got = full; return true; } return false;
    };
    await this.ask({ kind: 'free', text, at: () => next().look(this.nv), r: 0.9, after: w0.after, paw: w0.paw, pause: 0.9, press: () => { const W = this.want; W.self = false; }, act: (d) => { if (d) this.want.self = true; }, auto: () => { this.want.self = true; }, test, tap: (p) => { let b = null, bd = 1.1; for (const w of todo()) { const e = this.near(p, w.look(P3), w.r); if (e < bd) { bd = e; b = w; } } if (!b) return false; if (b.see < 1) b.see = Math.min(1, b.see + 0.3); else b.k = Math.min(0.24, b.k + 0.09); b.rest = 1.6; this.audio.sfx.chalk(0.2); this.audio.sfx.twinkle(); return true; }, drag: (p, dx) => { if (this.up && !L.on && !w0.stay) this.ovx = clamp(this.ovx - dx / 52, -5.4, 9.2); } });
    G.ring = 0; G.k = 0; G.veil = 0; this.wind = 0.35; return got;
  }
  steer(x, y) { const p = this.host.game && this.host.game.pointer; if (this.want && this.want.test && !this.riding) { this.key = !(p && p.down) && Math.hypot(x, y) > 0.3 ? { x, y } : null; return; } super.steer(x, y); }
  tick(dt) { super.tick(dt); this.ov.x += (this.ovx - this.ov.x) * (1 - Math.exp(-dt * 2.6)); }

  // ── small pieces of acting ──
  // on foot across the square: between the stone and the puddle, and round the dragon's tail
  async walk(d, x, z, o) {
    o = o || {}; const lane = (q) => { const P = [[-9, 0.45], [-1.0, 0.45], [6.4, 0.5], [7.2, 1.05], [8.9, 1.05], [9.5, 0.6], [13, 0.6]]; for (let i = 1; i < P.length; i++) if (q < P[i][0]) return lerp(P[i - 1][1], P[i][1], smooth(clamp01((q - P[i - 1][0]) / (P[i][0] - P[i - 1][0])))); return 0.6; };
    const x0 = d.pos.x, z0 = d.pos.z, L = Math.hypot(x - x0, z - z0), v = o.speed || 1.25, wrap = (e) => { while (e > Math.PI) e -= TAU; while (e < -Math.PI) e += TAU; return e; }; if (L < 0.05) return; d.look = null; const tok = (this._walk = (this._walk || 0) + 1); let px = x0, pz = z0;
    await this.tween(L / v, (k, u) => { if (tok !== this._walk) return; const nx = lerp(x0, x, u), w = smooth(clamp01(Math.abs(nx - x0) / 0.9)) * smooth(clamp01(Math.abs(x - nx) / 0.9)), nz = lerp(lerp(z0, z, u), lane(nx), w); d.speed = v; const dx = nx - px, dz = nz - pz; if (Math.hypot(dx, dz) > 1e-4) d.yaw += wrap(Math.atan2(dx, dz) - d.yaw) * 0.22; px = nx; pz = nz; d.pos.x = nx; d.pos.z = nz; }, ease.linear); if (tok !== this._walk) return; d.speed = 0; if (o.face !== undefined) { const y0 = d.yaw; await this.tween(0.35, (k) => { if (tok === this._walk) d.yaw = y0 + wrap(o.face - y0) * k; }); }
  }
  // a tale that has been found goes up as a drawing and stays in the sky over the square
  drawing(id, from) { const i = FOUND.indexOf(id), at = overTown(i, V(0, 0, 0)), c = constellation(i, this.cam.cam); c.i = i; this.add(c); c.draw(1.8); (this.chalks || (this.chalks = [])).push(c); this.spawn(async () => { this.audio.sfx.chalk(1.2); await this.tween(3.6, (k) => { c.group.position.lerpVectors(from, at, k); c.group.position.y += Math.sin(Math.PI * k) * 0.8; c.group.scale.setScalar(k < 0.4 ? lerp(0.3, 0.75, k / 0.4) : lerp(0.75, 0.5, (k - 0.4) / 0.6)); }, ease.inOutCubic); }); return c; }
  hour(name, lit, sec) { this.sky.to(name, sec || 5); const l0 = this.q.lit; this.tween(sec || 5, (k) => this.q.lights(lerp(l0, lit, k))).catch(() => {}); }

  async run() {
    const a = this.audio, W = this.w, c = this.papa, g = this.girl, road = this.road, q = this.q, w = this.ws; a.play('noticing'); a.ambience('day'); a.setIntensity(0.5); this.world = 0.35;
    // ── 1 ── the cat brings the tale to her herself
    this.say(0, { wait: false }); this.cam.move(this.up ? { at: [-3.6, 2.9, 0], w: 6.8, h: 6.4, pitch: 0.12, yaw: 0.05, fov: 34 } : { at: [-3.4, 2.9, 0], w: 9.4, h: 6.4, pitch: 0.12, yaw: 0.06, fov: 32 }, 4.2); g.look = c.pos; await this.wait(3.2); c.look = g.headAt(V()); a.sfx.meow(false); c.act('meow'); g.mood = 'wonder'; g.arms.L = g.arms.R = 'down';
    await this.ask({ kind: 'go', walker: W, to: road.get('seat'), spot: { x: 0.42, z: 0.02 }, face: Math.PI - 0.25, r: 0.7, text: T.bring, after: 0.3 }); W.frozen = true; W.stop(); c.mode = 'sit'; c.look = g.headAt(V()); await this.tween(0.4, () => { c.yaw += (Math.PI - 0.25 - c.yaw) * 0.18; }); await this.give();
    // ── 2 ── she reads it by herself
    await this.read();
    // ── 3 ── the last page is empty. So where are the tales?
    await this.first();
    // ── 4 ── everywhere
    await this.square();
    // ── 5 ── and whoever has seen that begins to dream of it
    await this.toBed();
    // ── 6 … 9 ── the lavender sea
    await this.dream();
  }

  async give() {
    const a = this.audio, c = this.papa, g = this.girl, b = this.b, A = V(), B = V(), H = V(), M = V(), nose = () => c.anchor('nose', V()).applyMatrix4(c.group.matrixWorld); this.cam.move({ at: [PLACE.bed[0] - 0.05, 1.22, -0.4], w: 3.7, h: 2.3, pitch: 0.14, yaw: 0.05, fov: 30 }, 1.6); g.look = nose(); g.arms.L = g.arms.R = 'reach'; a.sfx.mrrp(false); await this.wait(0.9);
    b.group.getWorldPosition(A); this.scene.attach(b.group); b.group.rotation.set(0, 0, 0); a.sfx.shimmer(); const lap = V(g.pos.x, 1.1, g.pos.z + 0.4); await this.tween(1.0, (k) => { M.lerpVectors(A, lap, k); M.y += Math.sin(Math.PI * k) * 0.35; b.group.position.copy(M); }); g.arms.L = B.set(lap.x + 0.17, 0.86, lap.z); g.arms.R = H.set(lap.x - 0.17, 0.86, lap.z); g.look = V(lap.x, 0.8, lap.z + 0.25); g.mood = 'happy'; c.happy = 1; c.act('blink'); a.sfx.purr(1.4); this.legs = 0.3;
    await this.ask({ kind: 'tap', at: () => M.copy(lap).setY(0.92), r: 0.36, text: T.open, after: 0.4, paw: 1.4 });
    // the sheet falls open, and inside it is a book
    const bk = this.book; a.sfx.paper(); bk.group.visible = true; bk.open = 0; this.tween(0.8, (k) => { b.open = k; b.group.position.y = lerp(lap.y, lap.y - 0.12, k); }); await this.tween(0.9, (k) => { bk.group.scale.setScalar(lerp(0.2, 1, ease.outBack(k))); }); this.fx.burst('stars', lap, 1.1); a.sfx.bell(); bk.open = 1; this.tween(0.7, (k) => { b.warm = 0.55 * (1 - k); b.group.scale.setScalar(1 - 0.98 * k); }).then(() => { b.gone = true; b.dispose(); }).catch(() => {}); g.arms.L = V(lap.x + 0.36, 0.78, lap.z); g.arms.R = V(lap.x - 0.36, 0.78, lap.z); await this.wait(0.5);
  }
  async leafOver(i) { const bk = this.book, a = this.audio, L = this.leaf, m = this.minis; bk.pop = 0; a.sfx.paper(); a.sfx.swish(); L.visible = true; await this.tween(0.5, (k) => { L.rotation.z = Math.PI * k; L.position.y = 0.075 + Math.sin(Math.PI * k) * 0.02; }, ease.inOutSine); L.visible = false; m.forEach((o, k) => { o.group.visible = k === i; }); if (i < m.length) { bk.pop = 1; const p = bk.group.position.clone().setY(1.0); this.fx.burst('letters', p, 1); this.fx.burst('stars', p, 0.5); a.sfx.chime(4); } }
  async read() {
    const a = this.audio, c = this.papa, g = this.girl, bk = this.book, at = bk.group.position; this.say(1, { wait: false }); this.cam.move({ at: [at.x + 0.3, 1.17, at.z - 0.1], w: this.up ? 2.2 : 3.0, h: 1.72, pitch: 0.3, yaw: -0.08, fov: 30 }, 1.8); c.look = V(at.x, 1.0, at.z); await this.leafOver(0); g.mood = 'talk'; this.drawing('snail', at.clone().setY(1.3)); this.host.game.keep('snail'); a.setIntensity(0.7);
    for (let i = 1; i <= 3; i++) { await this.wait(0.7); await this.ask({ kind: 'tap', at: () => this.nv.copy(at).setY(1.0), r: 0.5, text: T.page, after: i > 1 ? 1.6 : 0.8, paw: 2, pause: 1.9 }); await this.leafOver(i); g.mood = ['', 'wonder', 'talk', 'wistful'][i]; if (i < 3) { g.waveT = 0; this.minis[i].nod = 1; a.sfx[i === 1 ? 'sparkle' : 'twinkle'](); c.act('ears'); } }
  }
  async first() {
    const a = this.audio, c = this.papa, g = this.girl, s = this.ws.snail, S = V(PLACE.snail[0], 0.25, PLACE.snail[1]); g.look = V(this.book.group.position.x, 0.85, this.book.group.position.z); g.tilt = 0.25; await this.wait(1.2); this.say(2, { wait: false }); c.act('ears'); a.sfx.mrrp(false); c.look = S; await this.wait(1.0); g.tilt = 0; g.look = S; g.mood = 'open';
    this.cam.move({ at: [-0.35, 0.78, 0.2], w: this.up ? 3.3 : 4.2, h: 2.1, pitch: 0.22, yaw: -0.06, fov: 30 }, 2.0); await this.wait(1.7); await this.notice([s], this.host.touch ? T.stoneF : T.stone, { stay: true, after: 0.2, paw: 1.0, vol: 0.55 }); await this.wake(s);
  }

  // ── what each of them does when it has been seen ──
  async wake(w) {
    const a = this.audio, g = this.girl, k0 = w.k, id = w.id, P = w.look(V()); a.sfx.shimmer(); a.setIntensity(1); this.world = Math.min(1, this.world + 0.14); g.look = P; g.mood = 'wonder'; this.papa.look = P; if (id !== 'snail' && id !== 'bed') this.found++;
    const sec = { snail: 1.6, giraffe: 2.3, dragon: 2.4, ship: 2.5, whale: 1.5, bed: 2.1, fox: 2.2 }[id]; this.fx.emit({ n: 26, at: P, jit: w.r * 1.7, kind: 'star', color: ['#fff6d8', '#cfe2ff', '#ffe08a'], glow: 1.4, size: 0.07, spread: 0.6, vy: 0.5, grav: -0.2, life: 1.8 }); if (id === 'dragon' || id === 'ship' || id === 'giraffe') a.sfx.paper();
    await this.tween(sec, (k) => { w.k = lerp(k0, 1, k); w.see = 1; }, ease.linear); w.set(1); a.sfx.fanfare(); this.fx.burst('stars', P, 1.4); this.cam.shake(0.5); for (const e of w.eyes) e.want = id === 'dragon' ? 0 : 1; if (id !== 'bed') { g.cheer(); a.sfx.giggle(); }
    await this['meet_' + id](w); this.audio.setIntensity(0.8);
  }
  async meet_snail(w) { const a = this.audio; await this.wait(0.9); w.shy = 0; a.sfx.sparkle(); this.toy(() => w.look(V()), 0.45, () => { a.sfx.pop(); this.tween(0.25, (k) => { w.shy = k; }).then(() => this.wait(1.1)).then(() => this.tween(0.9, (k) => { w.shy = 1 - k; })).catch(() => {}); }); this.spawn(async () => { const x0 = w.group.position.x; await this.tween(150, (k) => { w.group.position.x = x0 - k * 0.45; }, ease.linear); }); await this.wait(0.9); }
  async meet_giraffe(w) { const a = this.audio; this.drawing('giraffe', w.look(V()).setY(4.6)); this.host.game.keep('giraffe'); await this.tween(0.8, (k) => { w.nod = Math.sin(Math.PI * k); }); a.sfx.chime(5); await this.tween(1.7, (k) => { w.bow = 0.8 * k; }); this.girl.arms.L = 'up'; await this.wait(0.7); await this.tween(1.5, (k) => { w.bow = 0.8 * (1 - k); }); this.girl.arms.L = 'down'; this.toy(() => w.look(V()), 1.0, () => { a.sfx.bell(); this.tween(1, (k) => { w.nod = Math.sin(Math.PI * k); w.turn = 0.25 * Math.sin(Math.PI * k); }).catch(() => {}); }); }
  async meet_dragon(w) {
    const a = this.audio, nose = V(), puff = (n) => { w.shift.at('spine', 1, 0.75, 1, nose); w.group.localToWorld(nose); this.fx.emit({ n, at: nose, kind: 'puff', color: '#f3eefc', size: 0.16, vx: -0.5, vy: 0.45, spread: 0.12, alpha: 0.5, grow: 2.2, drag: 0.8, life: 2.0, spin: 0.4 }); }; this.drawing('dragon', w.look(V()).setY(3.4)); this.host.game.keep('dragon'); puff(4); a.sfx.purr(1.6); await this.wait(1.0); w.eyes[0].want = 1; this.tween(0.8, (k) => { w.lift = 0.32 * Math.sin(Math.PI * k); }); a.sfx.mrrp(false); await this.wait(1.1); w.eyes[0].want = 0; this.spawn(async () => { for (;;) { await this.wait(3.6); if (!this.meadow.square.group.visible) return; puff(2); } }); await this.wait(0.4);
    this.toy(() => w.look(V()), 1.4, () => { a.sfx.purr(1.2); puff(5); w.eyes[0].want = 1; this.tween(1.6, (k) => { w.wings = Math.sin(Math.PI * k) * 0.9; }).then(() => { w.eyes[0].want = 0; }).catch(() => {}); });
  }
  async meet_ship(w) { const a = this.audio, p = w.group.position, y0 = p.y, x0 = p.x; this.drawing('ship', w.look(V()).setY(4.6)); a.sfx.whoosh(0.9); this.cam.move({ at: [x0 - 0.9, 3.3, 0], w: this.up ? 6.4 : 11, h: 7, pitch: 0.12, yaw: 0, fov: 32 }, 3.2); this.tween(5.5, (k) => { p.y = y0 + 2.7 * k; w.sail = k; p.x = x0 - 0.7 * k; }); this.spawn(async () => { await this.wait(5.6); let t = 0; const S = this.scope(); S.ticker((dt) => { if (this.sailing) return; t += dt; p.y = y0 + 2.7 + Math.sin(t * 0.7) * 0.16; p.x = x0 - 0.7 + Math.sin(t * 0.16) * 0.7; }); }); await this.wait(2.7); a.sfx.bell(); this.toy(() => w.look(V()), 1.3, () => { a.sfx.bell(); this.tween(1.4, (k) => { w.group.rotation.y = Math.sin(k * TAU) * 0.2; }).catch(() => {}); }); }
  async meet_whale(w) {
    const a = this.audio, S = w.whale.shift, d0 = S.d; a.sfx.plip(); this.tween(1.8, (k) => { w.roll = 0.95 * k; }).catch(() => {}); this.tween(2.4, (k) => { S.d = lerp(d0, 7.6, k); }, ease.inOutSine); await this.wait(1.9); w.whale.eyes.forEach((e) => { e.want = 1; }); a.sfx.mrrp(false); await this.wait(0.7);
    // under the hole he looks up; then he turns below and comes out through it
    this.cam.move({ at: () => { S.at('body', 0.7, 0.5, 0, this.nv); return this.nv.setY(Math.max(0.6, this.nv.y * 0.62)).add(w.group.position); }, w: 6.4, h: 5.0, pitch: 0.24, yaw: 0, fov: 34 }, 2.2); let out = false, off = false; this.tween(1.6, (k) => { w.roll = 0.95 * (1 - k); }).catch(() => {}); await this.tween(4.6, (k, u) => { S.d = lerp(7.6, w.way.surf + 9.5, k); S.scale = lerp(0.62, 1.15, smooth(clamp01((S.d - w.way.surf) / 6))); if (!out && S.d > w.way.surf - 0.5) { out = true; a.sfx.splash(); w.splash(0.1, 0); this.fx.emit({ n: 34, at: w.group.position.clone().setY(0.2), jit: 0.9, kind: 'drop', color: ['#bfe4ff', '#ffffff'], glow: 0.8, size: 0.09, spread: 1.6, vy: 4.4, grav: -6, drag: 0.3, spin: 0, life: 1.5 }); this.fx.emit({ n: 22, at: w.group.position.clone().setY(0.3), jit: 1, kind: 'star', color: '#fff3c0', glow: 1.5, size: 0.08, spread: 1.2, vy: 2.6, grav: -1.2, life: 2.2 }); } if (!off && S.d > w.way.surf + 3) { off = true; w.splash(0, 0); a.sfx.plip(); } }, ease.inOutSine);
    this.drawing('whale', V(1.4, 5.2, -1)); this.tickers((dt) => { if (!this.sailing) { S.d += dt * 2.3 * (this.hurry || 1); S.scale += (1.3 - S.scale) * dt * 0.3; } }); await this.wait(0.8);
  }
  async meet_fox(w) { const a = this.audio; a.sfx.rustle(); await this.tween(0.9, (k) => { w.up = k; }); a.sfx.mrrp(true); await this.wait(1.3); this.toy(() => w.look(V()), 0.9, () => { a.sfx.rustle(); const u = w.up > 0.5 ? 0 : 1, v = w.up; this.tween(0.8, (k) => { w.up = lerp(v, u, k); }).catch(() => {}); for (const e of w.eyes) e.want = u; }); }
  async meet_bed() {}
  // ordinary things give themselves away now and then, to whoever has eyes for it: the lantern winks, the slide breathes, something stirs in the leaves
  async beckon() {
    const w = this.ws, a = this.audio, all = [w.giraffe, w.whale, w.dragon, w.ship, w.fox]; for (;;) {
      await this.wait(3.2 + Math.random() * 2.4); if (this.inBed) return; const L = all.filter((x) => !x.found && x.see < 0.05); if (!L.length || !this.want) continue; const x = L[Math.floor(Math.random() * L.length)], P = x.look(V());
      if (x === w.giraffe) for (let i = 0; i < 2; i++) { const on = x.lantern.on || 0.6; x.lantern.on = 0; await this.wait(0.2); x.lantern.on = on; await this.wait(0.24); } else if (x === w.whale) { x.splash((Math.random() - 0.5) * 0.8, 0.1); a.sfx.plip(); }
      else if (x === w.dragon) this.fx.emit({ n: 3, x: PLACE.dragon[0] - 1.8, y: 0.42, z: PLACE.dragon[1] + 0.1, kind: 'puff', color: '#f3eefc', size: 0.13, vx: -0.35, vy: 0.4, spread: 0.1, alpha: 0.45, grow: 1.9, drag: 0.8, life: 1.6, spin: 0.4 }); else if (x === w.ship) this.tween(1.8, (k) => { x.gust = 0.8 * Math.sin(Math.PI * k); }).catch(() => {});
      else { a.sfx.rustle(); this.fx.emit({ n: 5, at: P.setY(0.6), jit: 0.7, kind: 'leaf', color: ['#e0702a', '#f3a23a', '#ffd066'], size: 0.1, spread: 0.5, vy: 0.9, grav: -1.4, drag: 1.4, flip: true, life: 1.6 }); }
    }
  }

  async square() {
    const a = this.audio, g = this.girl, w = this.ws, c = this.papa, need = [w.giraffe, w.whale, w.dragon, w.ship]; const spots = { giraffe: [-2.55, 0.42, -1.3], whale: [0.1, 0.62, 0.9], dragon: [2.5, 0.5, 1.4], ship: [9.7, 0.75, -0.35], fox: [-5.0, 0.7, -1.7] };
    // she gets up and looks round
    this.book.pop = 0; g.arms.L = g.arms.R = 'down'; this.spawn(async () => { this.book.open = 0; await this.wait(0.3); await this.tween(0.6, (k) => { this.book.group.scale.setScalar(Math.max(0.01, 1 - k)); }); this.book.group.visible = false; }); await this.wait(0.35); g.pose = 'stand'; this.legs = 0; const y0 = g.pos.y, z0 = g.pos.z, x0 = g.pos.x; await this.tween(0.55, (k) => { g.pos.y = lerp(y0, 0, k) + Math.sin(Math.PI * k) * 0.18; g.pos.z = lerp(z0, 0.25, k); g.pos.x = lerp(x0, x0 + 0.1, k); }); g.look = null; g.mood = 'open'; c.look = null; c.mode = 'loaf'; this.w.sit = false;
    this.say(3, { wait: false }); this.ovx = this.up ? -2.0 : 1.5; this.ov.x = this.up ? -0.9 : 1.5; this.overview(2.4); this.hour('gloaming', 0.5, 14); a.ambience('dusk'); this.spawn(() => this.beckon()); await this.wait(1.8);
    while (need.some((x) => !x.found)) {
      const x = await this.notice([...need, w.fox].filter((q) => !q.found), this.host.touch ? T.lookF : T.look, { need, after: 0.4, paw: 1.6 }); const s = spots[x.id]; this.spawn(async () => { await this.walk(g, s[0], s[1], { speed: 2.1, face: s[2] }); g.look = x.look(V()); }); await this.wake(x);
      if (this.found >= 2 && this.sky.name !== 'nightfall') { this.hour('nightfall', 1, 9); a.ambience('night'); } const left = need.filter((q) => !q.found); if (left.length) { let b = left[0]; for (const q of left) if (Math.abs(q.look(V()).x - this.ov.x) < Math.abs(b.look(V()).x - this.ov.x)) b = q; this.ovx = clamp(b.look(V()).x, -4.6, 8.6); this.overview(1.9); g.look = null; g.mood = 'happy'; await this.wait(this.up ? 1.7 : 1.1); }
    }
  }

  // ── the bench is a bed ──
  async toBed() {
    const a = this.audio, g = this.girl, w = this.ws, c = this.papa, b = PLACE.bed; this.ovx = 0.4; if (this.sky.name !== 'nightfall') this.hour('nightfall', 1, 5); this.cam.move(this.up ? { at: [-0.5, 4.2, -1], w: 10.4, h: 10, pitch: 0.06, yaw: 0, fov: 38 } : { at: [0.8, 4.2, -1], w: 19.4, h: 9.6, pitch: 0.07, yaw: 0, fov: 36 }, 3.2); g.look = V(1, 7, -8); g.mood = 'wonder'; this.say(4, { wait: false }); a.setIntensity(0.7); { const o = V(), S = w.whale.whale.shift, seen = () => { w.whale.way(S.d - 1.5, o); return o.x > -5.5 && o.x < 4 && S.d > w.whale.way.out; }; this.hurry = 3.2; await this.until(seen, 3.4); this.hurry = 1; }
    // whoever has not been noticed is there all the same: under the tree somebody wakes by himself
    if (!w.fox.found) this.spawn(async () => { const f = w.fox, k0 = f.k; await this.wait(0.8); a.sfx.rustle(); await this.tween(2.4, (k) => { f.k = lerp(k0, 1, k); f.see = 0; }, ease.linear); f.set(1); for (const e of f.eyes) e.want = 1; this.tween(1, (k) => { f.up = k; }).catch(() => {}); }); await this.wait(4.4);
    g.look = null; await this.walk(g, b[0] - 1.45, 0.45, { speed: 1.9, face: 0.9 }); g.mood = 'yawn'; a.sfx.yawn(); g.arms.R = 'cheek'; this.cam.move({ at: [b[0], 1.15, 0], w: this.up ? 4.2 : 5.6, h: 3.0, pitch: 0.16, yaw: 0.04, fov: 30 }, 2.0); await this.wait(1.5); g.mood = 'open'; g.look = V(b[0], 0.6, b[1]);
    if (c.mode === 'loaf') { c.mode = 'stand'; this.w.frozen = false; this.w.go(this.road.get('path'), { at: { x: 2.0, z: 0.1 }, face: Math.PI }); c.look = null; } await this.wait(0.8); await this.notice([w.bed], T.bench, { stay: true, after: 0.2, paw: 1.0, vol: 0.5 }); await this.wake(w.bed); a.setIntensity(0.45);
    // she climbs in; the cat curls up at her feet; the giraffe holds the lantern
    g.arms.R = 'down'; await this.walk(g, b[0] + 0.55, 0.32, { speed: 1.5, face: Math.PI }); g.look = null; g.sway = 0; const Z = this.zzz = this.add(new Sleeper(w.bed, g)).from(); a.sfx.whoosh(0.5); await this.tween(1.15, (k, u) => { Z.k = u; }, ease.linear); this.inBed = true; g.mood = 'happy'; a.sfx.land(0, true); w.giraffe.eyes.forEach((e) => { e.want = 0.62; });
    this.w.go(this.road.get('seat'), { at: { x: -0.42, z: 0.04 }, face: 0 }); this.road.get('seat').y = 0.86; this.cam.move({ at: [b[0] - 0.1, 1.05, b[1]], w: this.up ? 3.0 : 4.4, h: 2.5, pitch: 0.4, yaw: -0.14, fov: 30 }, 1.8); this.tween(2.4, (k) => { w.giraffe.bow = k; }); await this.until(() => !this.w.busy && this.w.perch === this.road.get('seat'), 4); this.w.frozen = true; c.floor = null; c.pitchG = 0; c.mode = 'curl'; { const y = Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)); this.tween(0.5, (k) => { c.yaw = y * (1 - k); }).catch(() => {}); } await this.wait(0.9);
  }

  // ── asleep: the page closes, the lavender grows, the bed is a boat ──
  async dream() {
    const a = this.audio, g = this.girl, w = this.ws, c = this.papa, b = PLACE.bed, bed = w.bed.group, m = this.meadow, sea = this.sea; this.toys = []; this.zzz.off.copy(c.pos).sub(bed.position); this.zzz.cat = c; this.scene.attach(bed); this.tickers((dt) => { if (!this.q.group.visible) w.bed.update(dt, this.t, 0.35); });     // (it leaves the square, which is about to fold up)
    const h0 = V(b[0], 0, b[1]); this.say(5, { wait: false });
    const lift = (y) => { bed.position.y = y; w.giraffe.bow = clamp01(1 - y * 1.15); bed.rotation.z = Math.sin(this.t * 0.9) * 0.03 * Math.min(1, y); };
    a.setIntensity(0.3); await this.ask({ kind: 'hold', at: () => g.headAt(this.nv), r: 0.6, sec: 3.4, keep: true, text: T.sleep, after: 0.3, paw: 0.8, on: (k) => { g.mood = k > 0.1 ? 'sleep' : 'happy'; w.giraffe.lantern.on = 1 - 0.75 * k; this.wind = lerp(0.35, 0.12, k); lift(0.5 * smooth(clamp01((k - 0.45) / 0.55))); } }); g.mood = 'sleep';
    a.ambience('dream'); a.setIntensity(0.65); a.sfx.goodnight(); this.wind = 0.4; sea.center(h0.x, h0.z); const at = () => this.nv.copy(bed.position).setY(bed.position.y + 0.75);
    // up …
    this.cam.move({ at, w: this.up ? 4.4 : 6.0, h: 4.0, pitch: 0.02, yaw: -0.1, fov: 32 }, 3.0); this.sky.to('meadow', 5.5); this.world = 1; this.fx.emit({ n: 40, at: V(h0.x, 1.2, h0.z + 0.4), jit: 3.4, kind: 'star', color: ['#fff', '#f0d8ff', '#ffe8a8'], glow: 1.3, size: 0.08, spread: 0.5, vy: 1.4, grav: 0.1, drag: 0.5, life: 3.6 }); this.tween(7.4, (k) => m.turn(k * 0.999), ease.inOutSine); for (const x of [w.giraffe, w.dragon, w.fox, w.snail]) { const y0 = x.group.position.y; this.tween(4.4, (k) => { x.group.position.y = y0 - 4.6 * smooth(clamp01(k * 1.25 - 0.25)); }, ease.linear); } this.sailing = true; const sp = w.ship.group.position.clone(); this.tween(6, (k) => { w.ship.group.position.set(sp.x + 14 * k, sp.y + 1.5 * k, sp.z - 9 * k); }, ease.inOutSine);
    await this.tween(3.6, (k) => lift(lerp(0.5, 5.2, k)), ease.inOutSine);
    // … and down again into the grass
    this.cam.move({ at: () => this.nv.set(bed.position.x + (this.up ? 0 : 1.6), bed.position.y * 0.72 + 1.0, bed.position.z), w: this.up ? 7 : 13, h: 7.5, pitch: 0.3, yaw: 0.05, fov: 36 }, 3.6); await this.tween(4.8, (k) => lift(lerp(5.2, 0.16, k)), ease.inOutSine); m.turn(1); for (const x of ['whale', 'giraffe', 'dragon', 'ship']) w[x].show(false); for (const q of this.chalks) q.group.visible = false; a.sfx.rustle(); this.sea.press(bed.position.x, bed.position.z, 1.5, 1); await this.calf0(h0);
  }
  async calf0(h) {
    // she wakes, inside the tale
    const a = this.audio, sea = this.sea, w = this.ws, day = this.girl, c0 = this.papa, up = this.up, g = this.dreamer = this.add(lighten(new Doll('rose', { size: 0.95, look: { tall: 1.1, dress: ['#fff6fb', 'dots', '#d9b3ea'], shoes: '#ffd9bf' } }))), bed = w.bed.group, k0 = this.calf = this.add(new Calf({ size: 1.3 }));

    k0.place(h.x + 9.0, 0, h.z + 1.15, Math.PI); k0.group.visible = false; const lamp = this.lamp = this.sky.lamp({ color: '#f3dcff', power: 3.4, reach: 6.5 }), hero = this.hero0 = { pos: k0.pos, frozen: true, dir: V(0, 0, 0), v: 0, drive: (x, z) => { const y = this.cam.cur.yaw; hero.dir.set(x * Math.cos(y) + z * Math.sin(y), 0, -x * Math.sin(y) + z * Math.cos(y)); } };
    this.tickers((dt) => { const c = k0, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), M = this.ctr || c.pos; sea.hero = c.pos; sea.center(M.x, M.z); sea.press(c.pos.x + 0.5 * cy, c.pos.z - 0.5 * sy, 0.95, 0.85); sea.press(c.pos.x - 0.45 * cy, c.pos.z + 0.45 * sy, 0.85, 0.85); if (this.bedIn) sea.press(bed.position.x, bed.position.z, 1.6, 1); if (this.rider) this.rider.update(dt); lamp.pos.copy(c.pos).setY(2.1); lamp.pos.z += 0.9; }); this.ctr = V(h.x, 0, h.z); this.bedIn = true; let n = 0; sea.onStar = (s) => { a.playerNote({ inst: n++ % 3 ? 'glass' : 'box', vel: 0.34 }); this.fx.emit({ n: 5, x: s.x, y: s.y, z: s.z, kind: 'dot', color: ['#ffffff', '#f3d2ff'], glow: 1.2, size: 0.045, spread: 0.5, vy: 0.7, life: 1.2 }); };
    this.papa.mode = 'curl'; g.pose = 'sit'; g.place(h.x + 0.1, 0.86, h.z + 0.06, 0.75); g.group.visible = false; g.mood = 'wonder'; this.cam.move({ at: [h.x + (up ? 0.4 : 1.4), 1.45, h.z], w: up ? 3.8 : 6.6, h: 3.4, pitch: 0.17, yaw: 0.06, fov: 34 }, 2.4); await this.wait(0.9); day.group.visible = false; g.group.visible = true; this.zzz.k = 0; a.sfx.sparkle(); this.fx.burst('stars', g.headAt(V()), 0.9); g.look = V(h.x + 3, 1.6, h.z + 4); await this.wait(1.7);
    // two ears in the grass. It comes only as long as one keeps still
    const nose = V(), stop = h.x + 2.7, x0 = k0.pos.x; k0.group.visible = true; const face = V(0, 0, 0); k0.look = g.headAt(V()).add(V(0, 0, 0.9)); g.look = face; a.sfx.rustle(); const hand = V(h.x + 0.62, 1.5, h.z + 0.68); this.cam.move({ at: [h.x + (up ? 1.1 : 1.9), 1.5, h.z + 0.4], w: up ? 4.2 : 6.8, h: 3.5, pitch: 0.17, yaw: 0.05, fov: 34 }, 3.4); let want = 0, near = false; const S = this.scope(); S.ticker((dt) => { const x = lerp(x0, stop, want), d = k0.pos.x - x; k0.speed += (clamp(d * 1.6, 0, 1.7) - k0.speed) * (1 - Math.exp(-dt * 4)); if (d < 0.02) k0.speed *= 0.9; k0.pos.x -= k0.speed * dt; k0.anchor('nose', nose); face.set(nose.x, nose.y, nose.z + 0.8); if (!near && d < 0.12 && want >= 1) near = true; }); g.arms.L = hand; want = 0.3; await this.wait(1.6);
    await this.ask({ kind: 'hold', at: () => hand, r: 0.7, sec: 3.6, keep: true, text: T.still, after: 0.3, paw: 0.9, on: (k, on) => { want = Math.max(want, 0.3 + 0.7 * k); k0.earMood = on ? 0.3 : -0.35; if (on && Math.random() < 0.02) k0.act('sniff'); a.setIntensity(on ? 0.35 : 0.5); } }); await this.until(() => near, 7); S.end(); k0.speed = 0; k0.earMood = 0; k0.act('nuzzle'); g.mood = 'happy'; a.setIntensity(0.9); a.sfx.chime(6); this.fx.burst('hearts', nose, 1); await this.wait(1.7);
    // it kneels, and she climbs on
    k0.mode = 'lie'; k0.look = null; await this.wait(1.2); g.arms.L = g.arms.R = 'down'; const p0 = g.pos.clone(), y0 = g.yaw, r = this.rider = new Rider(k0, g); r.on = 0; const p1 = V(0, 0, 0), y1 = k0.yaw + Math.PI / 2; a.sfx.hop(); await this.tween(0.95, (k) => { k0.back(p1); p1.y -= 0.13; g.pos.lerpVectors(p0, p1, k); g.pos.y += Math.sin(Math.PI * k) * 0.55; g.yaw = lerp(y0, y1, k); }); r.on = 1; g.cheer(); a.sfx.giggle(); k0.mode = 'stand'; g.look = null; this.bedIn = true; this.toy(() => k0.anchor('forehead', V(0, 0, 0)), 0.9, () => { k0.act('nuzzle'); a.sfx.chime(4); this.fx.burst('hearts', k0.anchor('forehead', V(0, 0, 0)), 0.8); }); this.toy(() => g.headAt(V(0, 0, 0)), 0.45, () => { g.cheer(); a.sfx.giggle(); }); this.toy(() => c0.pos, 0.6, () => { a.sfx.purr(1.6); c0.act('ears'); }); await this.wait(1.0); await this.wade(h);
  }
  // ── riding ── heavy and soft: it turns slowly, and the grass closes behind it
  async wade(h) {
    const a = this.audio, k0 = this.calf, H = this.hero0, g = this.dreamer, sea = this.sea, up = this.up, w = this.ws, ahead = V(0, 0, 0), face = V(0, 0, 0); this.riding = true; const M = this.ctr = V(k0.pos.x, 0, k0.pos.z); let wrap = (e) => { while (e > Math.PI) e -= TAU; while (e < -Math.PI) e += TAU; return e; }, step = 0;
    this.tickers((dt) => {
      const m = H.frozen ? 0 : Math.min(1, H.dir.length()); if (m > 0.12) { const y = Math.atan2(-H.dir.z, H.dir.x), e = wrap(y - k0.yaw), r = clamp(e * 2.2, -1.5, 1.5); k0.yaw += r * dt; k0.turnRate += (r - k0.turnRate) * Math.min(1, dt * 4); H.v += (m * 2.15 * clamp(0.35 + 0.65 * Math.cos(e), 0.3, 1) - H.v) * (1 - Math.exp(-dt * 1.7)); } else { H.v *= Math.exp(-dt * 1.6); k0.turnRate *= Math.exp(-dt * 4); } if (H.v < 0.02) H.v = 0;
      k0.speed = H.v; k0.pos.x += Math.cos(k0.yaw) * H.v * dt; k0.pos.z -= Math.sin(k0.yaw) * H.v * dt; M.x += (k0.pos.x - M.x) * Math.min(1, dt * 3); M.z += (k0.pos.z - M.z) * Math.min(1, dt * 3); step += H.v * dt; if (step > 1.15) { step = 0; if (Math.random() < 0.6) a.sfx.rustle(); }
      if (!this.gazeAt) { face.set(k0.pos.x + Math.cos(k0.yaw) * 3.2, 1.7, k0.pos.z - Math.sin(k0.yaw) * 3.2 + 2.6); k0.look = face; g.look = ahead.set(k0.pos.x + Math.cos(k0.yaw) * 1.7, 2.5, k0.pos.z - Math.sin(k0.yaw) * 1.7 + 3.6); }
    });
    const W0 = up ? 4.7 : 8.2, lean = { x: 0, z: 0 }, shot = { at: () => this.nv.set(k0.pos.x + lean.x, 1.62, k0.pos.z + lean.z), w: W0, h: 4.5, pitch: 0.18, yaw: 0.05, fov: 34 }; this.tickers((dt) => { const p = this.goal, dx = p ? p.x - k0.pos.x : 0, dz = p ? p.z - k0.pos.z : 0, f = 1 - Math.exp(-dt * 1.3), near = p ? 1 : 0; lean.x += (dx * 0.42 * near - lean.x) * f; lean.z += (dz * 0.16 * near - lean.z) * f; const S = this.cam.shot; if (S && S.ride) S.w += (Math.max(W0, 2 * (Math.abs(dx) * 0.58 + (up ? 1.3 : 2.2)) * near) - S.w) * f; }); shot.ride = true; this.cam.focus = () => k0.anchor('forehead', this.fv || (this.fv = V(0, 0, 0))); this.cam.follow(shot, { soft: 0.7, lead: 0.9, in: 2.4 }); this.hero(H); this.say(6, { wait: false }); a.setIntensity(1);
    const [papa, mama, bro, pal] = ['papa', 'mama', 'brother', 'curly'].map((k) => lighten(new Doll(k))); papa.place(-0.44, 0, 0, 0.1); mama.place(0.44, 0, 0.1, -0.1); bro.place(-0.75, 0, 0.1, 0.3); pal.place(0.7, 0, 0.25, -0.3); const pools = [new Pool(sea, 0, { r: 2.9, cast: [papa, mama] }), new Pool(sea, 1, { r: 2.9, cast: [bro, pal] })]; this.pools = pools; for (const p of pools) this.tickers((dt) => { if (p.seen && Math.hypot(p.x - k0.pos.x, p.z - k0.pos.z) > (up ? 5.8 : 8.4)) p.want = 0; p.update(dt, this.t); }); H.frozen = false;     // (the day stays where it is until one has ridden out of sight)
    const reach = async (p, dx, dz) => {
      p.put(k0.pos.x + dx, k0.pos.z + dz); p.want = 1; this.goal = p; const at = V(p.x, 1.2, p.z), to = () => { const x = p.x - k0.pos.x, z = p.z + 1.25 - k0.pos.z, d = Math.hypot(x, z) || 1; return [x / d, z / d, d]; };
      await this.ask({ kind: 'free', at: () => at, r: 1.5, text: T.ride, after: 0.8, paw: 3, pause: 0.6, auto: () => { this.want.self = true; }, press: () => { this.want.self = false; }, act: (d) => { this.want.self = !!d || this.auto; }, tap: (q) => { if (this.near(q, at, 1.8) < 1.3) { this.want.self = true; return true; } return false; }, test: (dt) => { const [x, z, d] = to(); if (this.want.self) H.dir.set(x, 0, z); else if (H.dir.lengthSq() > 0.05 && d < 6 && x * H.dir.x + z * H.dir.z > 0) { H.dir.x += x * 0.5; H.dir.z += z * 0.5; } if (d > 17 || (d > 7 && H.v > 1.2 && x * Math.cos(k0.yaw) - z * Math.sin(k0.yaw) < -0.1)) { p.k = 0; p.put(k0.pos.x + Math.cos(k0.yaw) * 10, k0.pos.z - Math.sin(k0.yaw) * 10); at.set(p.x, 1.2, p.z); } return d < 5.0; } });
      const s = p.x > k0.pos.x ? 1 : -1, stop = V(p.x - 3.3 * s, 0, p.z + 1.25), S = this.scope(); this.gazeAt = at; S.ticker((dt) => { const x = stop.x - k0.pos.x, z = stop.z - k0.pos.z, d = Math.hypot(x, z), m = clamp(d * 0.75 - 0.12, 0, 0.8); H.dir.set(x / (d || 1) * m, 0, z / (d || 1) * m); if (d < 0.9 || m === 0) { const y = Math.atan2(-(p.z + 0.75 - k0.pos.z), p.x - k0.pos.x), e = wrap(y - k0.yaw); k0.yaw += clamp(e * 2.4, -1.3, 1.3) * dt; } }); this.walker = null; k0.look = at; g.look = at; this.goal = null; this.cam.move({ at: [lerp(stop.x, p.x, 0.5), 1.7, p.z + 0.4], w: up ? 5.9 : 8.6, h: 4.4, pitch: 0.17, yaw: -0.04 * s, fov: 34 }, 2.2); this.cam.focus = null; await this.wait(2.6); H.dir.set(0, 0, 0); this.spawn(async () => { await this.wait(1.6); S.end(); }); H.frozen = true; };
    // the day: Papa and Mama …
    await this.wait(2.2); await reach(pools[0], up ? 5.0 : 9.5, up ? -6.5 : -4.2); this.say(7, { wait: false }); a.setIntensity(0.8); for (const d of [papa, mama]) { d.look = g.headAt(V()); d.mood = 'happy'; } mama.wave(3); g.wave(2.4); a.sfx.chime(5); await this.wait(1.4); papa.wave(2.2); k0.act('nod'); this.fx.burst('petals', V(pools[0].x, 1.6, pools[0].z), 1.6); this.fx.burst('hearts', V(pools[0].x, 2.3, pools[0].z + 0.4), 1.4); await this.wait(2.6); pools[0].seen = true;
    // … and the others on the playground
    this.go(H); this.cam.follow(shot, { soft: 0.7, lead: 0.9, in: 1.8 }); await reach(pools[1], up ? 6.4 : 9.5, up ? 1.3 : 1.0); for (const d of [bro, pal]) { d.look = g.headAt(V()); d.mood = 'happy'; } a.sfx.giggle(); bro.cheer(); await this.wait(0.6); pal.cheer(); g.cheer(); this.fx.burst('petals', V(pools[1].x, 1.5, pools[1].z), 1.6); await this.wait(2.8); pools[1].seen = true;
    await this.finale(H);
  }
  // ── the whole new world ── everything she has noticed today is here; one may stay as long as one likes
  go(H) { H.frozen = false; this.gazeAt = null; this.cam.focus = () => this.calf.anchor('forehead', this.fv); this.hero(H); }
  async finale(H) {
    const a = this.audio, k0 = this.calf, g = this.dreamer, sea = this.sea, up = this.up; this.say(8, { wait: false }); a.setIntensity(1); a.sfx.rise(); this.go(H); H.dir.set(1, 0, 0.1); for (const p of this.pools) this.tickers(() => { p.want = Math.hypot(p.x - k0.pos.x, p.z - k0.pos.z) > 4.4 ? 0 : p.want; }); this.cam.move({ at: () => this.nv.set(k0.pos.x + 0.6, 1.9, k0.pos.z), w: up ? 5.4 : 9, h: 5, pitch: 0.16, yaw: 0.04, fov: 35 }, 2.4); await this.wait(3.3);
    const wake = (n) => wakeStars(sea, k0.pos.x, k0.pos.z, n), X = k0.pos.x + (up ? 0 : 1.5), parade = new Parade(this.meadow, { fx: this.fx }).start(X, k0.pos.z, up); wake(18); this.tickers((dt) => { parade.update(dt, this.t, k0.pos.x, k0.pos.z); if (Math.random() < dt * 0.8) wake(1); });
    for (const c of this.chalks) { c.set(0); c.group.visible = true; c.group.scale.setScalar(up ? 0.85 : 0.95); this.spawn(async () => { await this.wait(1.2 + c.i * 0.5); c.draw(1.7); }); this.tickers(() => { overSea(c.i, up, this.ctr.x + (up ? 0 : 1.5), this.ctr.z, c.group.position); const h = this.want && this.want.text && this.idleT > 3.2 ? 0.3 : 1; c.u.uA.value += (h - c.u.uA.value) * 0.06; }); }     // (they step back while there is something to read up there)
    this.cam.focus = null; this.cam.farBlur = 0.32; this.cam.deep = 0.35; H.dir.set(0.5, 0, 0.16); this.cam.follow({ at: () => this.nv.set(k0.pos.x + (up ? 0 : 1.5), up ? 3.6 : 3.05, k0.pos.z - 1), w: up ? 6.6 : 12.5, h: up ? 8 : 6.6, pitch: 0.13, yaw: 0, fov: 38 }, { soft: 0.8, lead: 0.5, in: 4 }); await this.wait(1.3); H.dir.set(0, 0, 0); g.cheer(); a.sfx.giggle(); await this.wait(3.4);
    await this.ask({ kind: 'tap', at: () => k0.anchor('forehead', this.nv), r: 1.0, text: T.stay, after: 3.5, paw: 9, pause: 6, on: () => { a.sfx.chime(5); } });
    H.frozen = true; H.dir.set(0, 0, 0); k0.act('nuzzle'); a.setIntensity(0.4); await this.wait(1.3); k0.mode = 'lie'; g.mood = 'sleep'; g.look = null; this.gazeAt = k0.pos.clone().setY(1.4); await this.wait(0.7); k0.lids = 0; wake(12); this.cam.move({ at: [k0.pos.x + (up ? 0 : 1), up ? 5 : 4.1, k0.pos.z - 3], w: up ? 8 : 14, h: 8.6, pitch: 0.05, yaw: 0, fov: 40 }, 5.5); a.sfx.goodnight(); await this.wait(5.4);
  }
}
