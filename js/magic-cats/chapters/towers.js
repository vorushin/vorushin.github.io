// Magic cats — chapter 7, "The world of towers." A dream in which everything is covered with water. You let a lantern down to see how deep a
// tower goes, send it a wave and a gust (it stands), pull the first rope across; and then you are the girl with the belt: a ride to visit a
// friend, where the steam of a red teapot turns into a fish; a ride to school, where the bell rope lifts her up to the belfry;
// and a long one, just for the joy of it, down through all the towers to the lighthouse.

import { Chapter, Vector3 } from './chapter.js';
import { Archipelago, Rider, Streaks, Stars, Bells, Lantern, Loose, Basket, chase, banking, windblown, steam, BED } from '../sets/sea.js';
import { Doll } from '../actors/doll.js';
import { Cat } from '../actors/cat.js';
import { Bundle } from '../actors/bundle.js';
import { Chalk } from '../world/fx.js';
import { taleById } from '../tales.js';
import { lerp, clamp, clamp01, ease, smooth, rng } from '../util.js';

const T = {
  lamp: { en: 'Hold, and let the lantern down', de: 'Halte gedrückt und lass die Laterne hinunter', ru: 'Держи и опускай фонарик' },
  wave: { en: 'Stroke the water and send a wave', de: 'Streich übers Wasser und mach eine Welle', ru: 'Проведи по воде и пусти волну' },
  wind: { en: 'Stroke the air and make some wind', de: 'Streich durch die Luft und mach Wind', ru: 'Проведи по воздуху и подними ветер' },
  rope: { en: 'Pull the rope to the lower hook', de: 'Zieh das Seil zum unteren Haken', ru: 'Протяни верёвку к нижнему крючку' },
  post: { en: 'Tap the basket, and off it goes', de: 'Tipp auf den Korb, und los!', ru: 'Нажми на корзинку, и она поедет' },
  belt: { en: 'Lay the belt over the rope', de: 'Leg den Gurt über das Seil', ru: 'Положи ремень на верёвку' },
  lean: { en: 'Hold left or right and gather stars', de: 'Halte links oder rechts und sammle Sterne', ru: 'Держи слева или справа и собирай звёзды' },
  pot: { en: 'Lift the lid of the teapot', de: 'Heb den Deckel der Teekanne hoch', ru: 'Подними крышку чайника' },
  school: { en: 'Belt over the rope, and off to school', de: 'Gurt übers Seil, und ab in die Schule', ru: 'Ремень на верёвку, и в школу' },
  bell: { en: 'Hold on tight to the bell rope', de: 'Halt dich gut am Glockenseil fest', ru: 'Держись покрепче за верёвку колокола' },
  fun: { en: 'And now once more, just for fun', de: 'Und jetzt noch einmal, einfach so', ru: 'А теперь ещё раз, просто так' }
};
const V = (x, y, z) => new Vector3(x, y, z), A = V(), B = V(), D = V();

export default class Towers extends Chapter {
  async build() {
    this.sky.set('towers'); this.sky.shadowSize = 14; banking(this.cam); this.cam.farBlur = 0.024; this.cam.nearBlur = this.soft = 0.3; this.wind = 0.4; const a = this.audio;
    const W = this.world = this.add(new Archipelago({ show: this })); W.onDive = (on) => { a.sfx.splash(); a.ambience(on ? 'dream' : 'water'); if (on) for (let i = 0; i < 26; i++) this.fx.one({ at: A.copy(this.cam.cam.position).add(D.set((Math.random() - 0.5) * 6, -1 - Math.random() * 3, -4 - Math.random() * 5)), kind: 'ring', color: '#d8fff4', glow: 0.5, size: 0.1, vy: 1.6, drag: 0.2, life: 1.8, spin: 0 }); };
    // she, her friend, and who sleeps in the grass
    const g = this.girl = windblown(this.add(new Doll('rose'))), f = this.boy = this.add(new Doll('curly')); g.mood = 'happy'; f.mood = 'happy'; f.place(-26.2, 8.21, -90.4, 0.6); this.cat = this.add(new Cat('kitten', { build: { base: '#f3c22c', dark: '#d8921c', light: '#ffe9a0', size: 0.8 } })); this.cat.mode = 'curl'; this.cat.sleepy = 1; this.cat.place(-29.8, 8.24, -91.0, 0.5); this.cat.group.visible = false;
    this.ra = new Rider(g, { ropes: W.ropes, slot: 0 }); this.rb = new Rider(f, { ropes: W.ropes, slot: 1, color: '#f0b83a' }); this.add(this.ra); this.add(this.rb); this.ra.belt.visible = this.rb.belt.visible = false;
    // how soft things in front of the subject may be: quickly sharp for a wide view, slowly soft again
    this.tickers((dt) => { const c = this.cam, e = this.soft - c.nearBlur; c.nearBlur += e * (1 - Math.exp(-dt * (e < 0 ? 8 : 0.9))); });
    // what she feels of the wind: that of the ride, or the gust
    this.air = V(); this.gust = V(); this.tickers((dt) => { const r = this.ra; A.copy(this.gust); if (r.rope) A.addScaledVector(r.f, -Math.min(1.1, r.v / 11)); A.x += 0.1 * Math.sin(this.t * 1.7); this.air.lerp(A, 1 - Math.exp(-dt * 5)); g.blow(this.air); });
    this.b = new Bundle({ r: 0.15, sky: this.sky, hang: false, power: 0.8 }); this.b.group.position.set(0, -0.06, -0.27); g.chest.add(this.b.group); this.tickers((dt) => this.b.update(dt));
    this.streaks = this.add(new Streaks(this.tier.name === 'low' ? 14 : 26)); this.tickers(() => { const r = this.ra; if (r.rope) this.streaks.ride(r.mid, r.f, r.side, r.v); else this.streaks.want = 0; });
    this.stars = this.add(new Stars(64)); this.stars.rider = this.ra; this.stars.on = (q) => { a.playerNote({ vel: 0.55, pan: clamp(q.x * 0.3, -0.6, 0.6) }); this.fx.burst('stars', q.at, 0.45); this.ra.glad = 1.1; }; this.bells = this.add(new Bells(20)); this.bells.rider = this.ra; this.bells.on = (b) => { a.chordNote(2 + (this.rung = (this.rung || 0) + 1) % 4, { vel: 0.5, inst: 'glass', octave: 2 }); this.fx.emit({ n: 5, at: b.at, kind: 'note', color: ['#ffe08a', '#cfe4ff'], glow: 0.8, size: 0.13, spread: 0.6, vy: 0.9, life: 1.4 }); };
    const near = this.sky.lamp({ power: 3.4, reach: 6.5, color: '#ffe2b4', want: 0 }); this.tickers(() => { const r = this.ra; near.want = r.rope ? 1 : this.lightOn ? 2.1 : 0; if (near.want) { near.pos.copy(r.rope ? r.mid : A.copy(g.pos).setY(g.pos.y + 0.9)).lerp(this.cam.cam.position, 0.36); near.pos.y += 0.7; } });
    this.lantern = this.add(new Lantern(this.sky)); this.lantern.group.visible = false; this.loose = this.add(new Loose()); this.basket = this.add(new Basket()); this.basket.rope = W.line.post; this.basket.ropes = W.ropes; this.basket.group.visible = false;
    // before the dream begins there is only water
    for (const id in W.towers) W.rise(id, 0); W.far.position.y = -42; W.ropes.grow.value.fill(0); W.traffic.on = W.traffic.k = 0; for (const l of this.sky.lamps) l.want = 0; W.glows.mesh.visible = false; f.group.visible = false;
    this.deckY = 15.5; this.toys0(); this.cam.cut({ at: [3, 2.2, 40], w: 12, h: 7, pitch: 0.035, yaw: 0, fov: 40 }); this.place0();
  }
  place0() { this.girl.place(2.3, this.deckY - 34, 2.78, 0.35); }
  onLang() {}
  // ── toys ── the moon, windows, boats, gulls, the mill, the cat, the fish: everything answers
  toys0() {
    const W = this.world, a = this.audio, s = a.sfx; for (const id in W.towers) { const t = W.towers[id]; t.wins.forEach((w, i) => this.toy(w.at, 0.8, () => { t.light(i, t.on[i] ? 0 : 1); s[t.on[i] ? 'chime' : 'tick'](3); if (t.on[i]) this.fx.burst('stars', w.at, 0.4); })); }
    W.boats.list.forEach((b) => this.toy(() => b.at || A.set(0, -99, 0), 1.2, () => { b.v = (b.v || 0) + 5; s.plip(); this.fx.burst('splash', b.at, 0.8); })); W.bottom.f.forEach((f) => this.toy(() => (W.under && f.p ? f.p : A.set(0, -99, 9999)), 0.8, () => { f.w *= -1; f.a += f.w * 3; s.plip(); this.fx.emit({ n: 5, at: f.p, kind: 'ring', color: '#d8fff4', glow: 0.4, size: 0.09, vy: 1.4, spread: 0.3, life: 1.4 }); }));
    for (const q of [W.sails, W.sails2]) this.toy(q.group.position, 2.6, () => { q.v += 5; s.whoosh(0.6); }); this.toy(() => this.cat.group.visible ? this.cat.pos : A.set(0, -99, 9999), 0.6, () => { s.purr(1.4); this.cat.act('ears'); this.fx.burst('hearts', A.copy(this.cat.pos).setY(this.cat.pos.y + 0.6)); }); this.toy(W.belfry.bell.position, 1.6, () => { W.belfry.ring(3); s.bell(); });
    this.toy(() => A.copy(this.sky.orb.position).sub(this.cam.cam.position).multiplyScalar(0.4).add(this.cam.cam.position), 13, () => { s.shimmer(); for (let i = 0; i < 9; i++) this.fx.one({ at: B.copy(this.sky.orb.position).sub(this.cam.cam.position).multiplyScalar(0.12).add(this.cam.cam.position), kind: 'star', color: '#fff6c8', glow: 1, size: 0.3, spread: 5, grav: -1.5, life: 1.9 }); });
  }
  // riding: a tap anywhere is a whoop and a turn about herself
  onTap() { const r = this.ra; if (!r.rope || r.v < 3) return false; if (!r.spin) { r.spin = Math.PI * 2 * (r.lean < 0 ? -1 : 1); r.kick = 1; r.glad = 1.6; this.audio.sfx.giggle(); this.audio.sfx.whoosh(0.5); this.fx.burst('stars', r.mid, 0.7); } return true; }
  get up() { return this.cam.vh > this.cam.vw; }

  async run() {
    const a = this.audio; a.play('towers'); a.ambience('water'); a.setIntensity(0.35);
    await this.dream(); await this.deep(); await this.stand(); await this.stretch(); await this.belt(); await this.tea(); await this.school(); await this.joy();
  }

  // beat 0 · only the sea and the moon; then towers come up out of the water, one after the other, and she with hers
  async dream() {
    const W = this.world, a = this.audio, still = this.reduced; await this.wait(0.9); this.say(0, { wait: false }); this.cam.move({ at: [1.8, 12.6, -2], w: this.up ? 17 : 27, h: 26.5, pitch: 0.06, yaw: 0.1, fov: 38 }, still ? 0.6 : 7.4, ease.inOutSine);
    const order = ['light', 'east', 'cove', 'vane', 'wool', 'silk', 'gate', 'reed', 'hill', 'dune', 'peak', 'moss', 'tide', 'school', 'friend', 'plum', 'rust', 'sage', 'rock', 'fern', 'baker', 'mill', 'home']; W.glows.mesh.visible = true; const B4 = W.glows.B.array, k0 = W.glows.k0; for (let i = 0; i < k0.length; i++) B4[i * 4 + 3] = 0; W.glows.B.needsUpdate = true;
    this.spawn(() => this.tween(5.5, (k) => { W.far.position.y = -42 * (1 - k); }, ease.outCubic)); const near = { rock: 1, fern: 1, baker: 1, mill: 1, home: 1, sage: 1, rust: 1, plum: 1 };
    order.forEach((id, i) => this.spawn(async () => { await this.wait(still ? 0 : id === 'home' ? 3.3 : 0.2 + i * 0.13); const t = W.towers[id], foot = V(t.x, 0.6, t.z), pan = clamp(t.x / 40, -0.8, 0.8); if (near[id]) { a.sfx.splash(pan); this.fx.emit({ n: 16, at: foot, jit: t.r * 2.4, kind: 'drop', color: ['#d8f4ff', '#ffffff'], glow: 0.3, size: 0.16, spread: 2.6, vy: 6.5, grav: -9, drag: 0.3, life: 1.5, spin: 0 }); } a.scaleNote(i % 10, { vel: near[id] ? 0.4 : 0.16, inst: 'glass', pan });
      await this.tween(id === 'home' ? 2.9 : 2.3, (k) => { W.rise(id, k); if (id === 'home') this.girl.pos.y = this.deckY - 34 * (1 - k); }, (u) => 1 - Math.pow(1 - u, 3) * (1 - 0.9 * u) + 0.025 * Math.sin(u * 9) * (1 - u)); }));
    this.girl.mood = 'wonder'; this.girl.look = this.sky.orb.position; this.gust.set(0, -0.9, 0); await this.wait(still ? 3.4 : 6.1); this.gust.set(0, 0, 0); for (const l of this.sky.lamps) if (l !== this.lantern.lamp) l.want = 1; this.boy.group.visible = true; this.girl.mood = 'happy';
    this.spawn(() => this.tween(2.4, (k) => { for (let i = 0; i < k0.length; i++) B4[i * 4 + 3] = k0[i] * smooth(clamp01(k * 2 - (i % 7) / 7)); W.glows.B.needsUpdate = true; })); a.sfx.shimmer(); await this.wait(1.7);
  }

  // beat 1 · how deep? she lets a lantern down on a string, past the windows, through the surface, to the bed of the sea and into the ground
  async deep() {
    const g = this.girl, L = this.lantern, a = this.audio, up = this.up, x = 2.02, z = 3.18; g.look = null; this.cam.move({ at: [2.1, 16.5, 1.6], w: up ? 4.6 : 6.4, h: 4.3, pitch: 0.12, yaw: 0.42, fov: 34 }, 2.6); L.top.set(x, 16.5, z); L.y = 15.85; await this.wait(0.9); g.arms.R = L.top; await this.wait(0.5); L.group.visible = true; g.look = L.inner.position; a.sfx.chime(3); await this.wait(1.4); this.say(1, { wait: false });
    let cy = 16.5; const p = V(), y1 = BED + 1.25, shot = { at: () => p.set(lerp(2.1, 1.0, smooth(clamp01((16 - cy) / 6))), cy, 1.2), w: up ? 7.2 : 12, h: 8.6, pitch: 0.05, yaw: 0.24, fov: 38 }; let n = 0, on = false;
    await this.ask({ kind: 'hold', at: () => L.inner.position, r: 3.4, roam: true, sec: this.reduced ? 3 : 7.2, keep: true, text: T.lamp, after: 0.3, eager: true, pause: 2.6, on: (k, held) => { if (held && !on) { on = true; this.cam.move(shot, 1.8); a.ambience('water'); } const e = ease.inOutSine(clamp01(k)); L.y = lerp(15.85, y1, e); cy += (L.y + 0.3 - cy) * 0.14; if (L.y < 0) this.world.bottom.lure = L.inner.position; const m = Math.floor(e * 16); if (m > n) { n = m; a.scaleNote(15 - m, { vel: 0.3, inst: 'glass' }); if (L.y < -0.5) this.fx.emit({ n: 5, at: L.inner.position, kind: 'ring', color: '#d8fff4', glow: 0.4, size: 0.09, vy: 1.3, spread: 0.4, life: 1.6, spin: 0 }); } } });
    // the ground, cut open: the tower goes on and on
    a.sfx.thump(); this.fx.emit({ n: 14, at: A.set(x, BED + 0.5, z - 1.5), kind: 'puff', color: '#e8d8a0', size: 0.5, spread: 1.2, alpha: 0.4, grow: 1, life: 1.8 }); const t = this.world.towers.home, w = t.wins.length; for (let i = 12; i < 14; i++) if (i < w) t.light(i, 1); this.cam.move({ at: [0.8, -17.2, 0], w: up ? 12 : 21, h: up ? 21 : 14.5, pitch: 0.03, yaw: 0.1, fov: 36 }, 2.8); await this.wait(5.2);
    g.look = null; a.sfx.rise(); this.spawn(async () => { const y0 = L.y; await this.tween(2.6, (k) => { L.y = lerp(y0, 15.85, k); }, ease.inOutCubic); g.arms.R = 'down'; L.group.visible = false; this.world.bottom.lure = null; });
  }

  // still beat 1, and beat 2 · a wave, and one that is much too big; then the wind. The tower stands.
  async stand() {
    const W = this.world, a = this.audio, up = this.up, g = this.girl; this.cam.move({ at: [up ? 0.3 : 0.8, up ? 8.6 : 7.4, 0], w: up ? 13.5 : 24, h: up ? 23 : 16, pitch: 0.055, yaw: 0.06, fov: 36 }, 3.2); await this.wait(2.7);
    const S = W.swell, home = W.towers.home; S.onHit = (d) => { const p = V(-d * 2.6, 2.6, 1.6); a.sfx.splash(-d * 0.3); a.sfx.thump();
      this.fx.emit({ n: 64 * S.size, at: p, jit: 2.4, kind: 'drop', color: ['#d8f4ff', '#ffffff', '#a8e8dc'], glow: 0.35, size: 0.2, spread: 4.2, vx: d * 1.4, vy: 5.6, grav: -9, drag: 0.4, life: 1.5, spin: 0 });
      this.fx.emit({ n: 10, at: p, jit: 2, kind: 'puff', color: '#eafffb', size: 0.8, spread: 1.4, vy: 1.6, alpha: 0.5, grow: 1, life: 1.3 }); W.feet.forEach((q) => { if (q.t === home) { q.up = 0.9; this.tween(1.6, (k) => { q.up = 0.9 * (1 - k); }).catch(() => {}); } });
      for (const b of W.boats.list) if (b.at && Math.hypot(b.at.x, b.at.z) < 16) b.v = (b.v || 0) + 3.2 * S.size; this.cam.shake(0.8 * S.size); };
    let sent = 0; const roll = (d) => { if (S.roll(0, 0, 2.1, d, sent ? 1 : 0.95)) { sent = d; a.sfx.whoosh(1.2, -d * 0.5); g.look = V(-d * 9, 2, 2); } };
    await this.ask(this._stroke(T.wave, () => A.set(up ? -4.4 : -9.5, 1.3, 3), roll, () => sent && S.k > 0.66)); await this.wait(0.7); const d = -sent; S.k = -1; S.roll(0, 0, 2.1, d, 1.55); a.sfx.whoosh(1.7, -d * 0.5); g.look = V(-d * 9, 4, 2); g.mood = 'wonder'; await this.until(() => S.hit, 6); await this.wait(0.35); g.mood = 'happy'; g.cheer(); a.sfx.giggle(); await this.wait(1.5); g.look = null;
    // wind
    this.say(2, { wait: false }); this.cam.move({ at: [up ? 1.1 : 1.6, 15.2, 0], w: up ? 12 : 21, h: 15, pitch: 0.03, yaw: 0.1, fov: 36 }, 2.6); await this.wait(2.0); let blown = 0; const blow = (d) => { if (!W.wisps.blow(d)) return; blown = d; a.sfx.whoosh(1.6, -d * 0.6);
      this.spawn(async () => { await this.wait(0.7); const l = a.loop('wind'); l.set(0.9, 0.6); W.gust = 1; this.gust.set(d * 1.15, 0.1, 0); this.wind = 1.3; g.mood = 'wonder'; g.look = V(-d * 9, 17, 3); this.sway(d); await this.wait(2.3); l.set(0.2, 0.3); W.gust = 0; this.gust.set(0, 0, 0); this.wind = 0.4; g.mood = 'happy'; g.look = null; g.cheer(); await this.wait(0.8); l.stop(); });
      };
    await this.ask(this._stroke(T.wind, () => A.set(up ? -3.6 : -8, 17.5, 2), blow, () => blown && W.wisps.k.value > 0.82)); await this.wait(0.9);
  }
  sway() { for (let i = 0; i < 26; i++) this.fx.one({ x: -this.gust.x * 9 + (Math.random() - 0.5) * 8, y: 11 + Math.random() * 10, z: 2 + Math.random() * 3, kind: Math.random() < 0.4 ? 'leaf' : 'petal', color: ['#ffc4dc', '#fff2f7', '#8fd35a', '#ffd76a'], size: 0.13, vx: this.gust.x * 9, vy: 0.4, drag: 0.15, flip: true, wind: 1, life: 2.6, delay: Math.random() * 1.2 }); }
  // a stroke of the finger (or an arrow key): `go(dir)` is called with its direction
  _stroke(text, at, go, test) { let sx = 0; const key = { pos: A.clone(), frozen: false, drive: (x) => { if (Math.abs(x) > 0.5) go(Math.sign(x)); } }; this.hero(key); return { kind: 'free', at, r: 2, text, after: 0.6, press: () => { sx = 0; return 'drag'; }, drag: (p, dx) => { sx += dx; if (Math.abs(sx) > 54) { go(Math.sign(sx)); sx = 0; } }, tap: () => { go(1); return true; }, act: (d) => { if (d) go(1); }, eager: true, pause: 2.2, auto: () => go(1), test: () => { if (!test()) return false; this.hero(null); return true; } }; }

  // beats 3 and 4 · a gull brings the first rope across; then they are everywhere, and the post shows what they are good for
  async stretch() {
    const W = this.world, H = W.hook, a = this.audio, G = W.ropes.grow.value, up = this.up, g = this.girl, b = this.basket, side = { at: up ? [15, 12.6, -4] : [16.8, 11.8, -4], w: up ? 25 : 41, h: 19, pitch: 0.07, yaw: up ? -0.62 : -0.05, fov: 36 }; this.say(3, { wait: false }); this.cam.move(side, 2.8); await this.wait(2.5);
    // the loose end, and the gull that holds it
    const L = this.loose, bird = W.gulls.list[0], end = V(6.6, 17.3, 1.4), home = Object.assign({}, bird); L.group.visible = true; let held = false, live = null; bird.hold = end; const upd = this.tickers.bind(this); let alive = true; upd((dt) => { if (!alive) return; if (live) end.lerp(live, 1 - Math.exp(-dt * 14)); else { end.y += (17.3 + 0.25 * Math.sin(this.t * 2.2) - end.y) * dt * 3; end.x += (6.6 - end.x) * dt * 3; end.z += (1.4 - end.z) * dt * 3; } L.set(H.post, end, Math.max(0.5, 3.4 - H.post.distanceTo(end) * 0.08)); });
    const rest = end.clone(), mark = V(), n = V(), over = () => { const k = this.cam.cam; k.getWorldDirection(n); mark.copy(H.postEnd).sub(k.position); return mark.multiplyScalar(rest.clone().sub(k.position).dot(n) / Math.max(1, mark.dot(n))).add(k.position); };       // (the hook lies deeper than the hand can reach: what counts is the place on the screen)
    g.look = end; await this.ask({ kind: 'drag', from: () => end, to: over, r: 1.7, reach: up ? 5.5 : 9, arc: 1.5, slow: 2.2, text: T.rope, eager: true, pause: 2.4, lift: () => { held = true; a.sfx.flutter(); a.sfx.rustle(); }, on: (p) => { live = p; }, drop: (ok) => { if (!ok) { live = null; a.sfx.swish(); } } });
    const from = end.clone(); live = null; alive = false; await this.tween(0.55, (k) => { end.lerpVectors(from, H.postEnd, k); L.set(H.post, end, lerp(1.2, 1.5, k)); }, ease.outCubic); L.group.visible = false; const R = W.line; G[R.post.id] = 1; W.ropes.twang.value[R.post.id] = 1; a.sfx.knock(); a.chordNote(2, { vel: 0.6 }); a.chordNote(4, { vel: 0.5, when: a.now + 0.12 }); this.fx.burst('stars', H.postEnd, 1.2); bird.hold = null; g.look = null; g.cheer();
    // all the others follow
    this.soft = 0.08; this.cam.move({ at: up ? [0, 13, -34] : [2, 9.5, -30], w: up ? 34 : 62, h: 30, pitch: 0.26, yaw: up ? 0.16 : 0.22, fov: 40 }, 3.6); await this.wait(0.7); const ids = ['mh', 'hf', 'fb', 'visit', 'rf', 'pm', 'st', 'ms', 'ts', 'school', 'ps', 'hd', 'gr', 'cv', 'el', 'joy'];
    ids.forEach((k, i) => this.spawn(async () => { await this.wait(i * 0.17); const id = R[k].id; await this.tween(0.95, (u) => { G[id] = u; }, ease.outCubic); G[id] = 1.01; W.ropes.twang.value[id] = 0.8; if (i < 11) a.chordNote(i % 5, { vel: 0.32, octave: 1 + (i > 5 ? 1 : 0), inst: 'pluck', pan: clamp((i % 5 - 2) * 0.3, -0.7, 0.7) }); }));
    await this.wait(1.6); W.traffic.on = 1; a.setIntensity(0.7); await this.wait(2.6);
    // up there the rope is high, over there it is low
    this.soft = 0.3; this.cam.focus = () => b.at; this.say(4, { wait: false }); b.group.visible = true; b.s = 0.75; b.v = 0; b.go = false; g.look = b.at; this.cam.move({ at: () => A.set(b.at.x + (up ? 0.4 : 1.4), b.at.y - 0.7, b.at.z), w: up ? 5.6 : 8.6, h: 5.6, pitch: 0.12, yaw: -0.2, fov: 36 }, 2.6); await this.wait(2.0);
    await this.ask({ kind: 'tap', at: () => A.copy(b.at).setY(b.at.y - 0.8), r: 1.0, text: T.post, after: 0.4, eager: true, pause: 2.6 }); b.go = true; a.sfx.swish(); g.waveT = 2; const zip = a.loop('zip'), run = { at: () => A.set(b.at.x + 1.8, b.at.y - 1.2, b.at.z), w: up ? 8.5 : 15, h: 9, pitch: 0.1, yaw: -0.32, fov: 42 };
    this.cam.move(run, 1.6); this.streaks.ride(b.at, b.d, V(0, 0, 1), 12); let far = false; const st = this.tickers.bind(this); let live2 = true; st(() => { if (live2) this.streaks.ride(b.at, b.d, D.set(0, 0, 1), b.v); });
    await this.until(() => { zip.set(clamp01(b.v / 12), clamp01(b.v / 14)); if (!far && b.s > b.rope.L * 0.45) { far = true; this.cam.move({ at: [27.4, 8.2, -8], w: up ? 8 : 13.5, h: 8, pitch: 0.12, yaw: -0.3, fov: 38 }, 1.8); } return b.s > b.rope.L - 0.75; }, 9); live2 = false; zip.stop(); a.sfx.thump(); a.sfx.bell();
    this.fx.burst('hearts', A.copy(b.at).setY(b.at.y), 1.6); await this.wait(1.6);
  }

  // beat 5 · the belt; and her first ride
  async belt() {
    const W = this.world, H = W.hook, a = this.audio, g = this.girl, r = this.ra, up = this.up; W.ropes.hang(2, null); this.basket.rope = null; this.cam.focus = null; this.lightOn = true; this.say(5, { wait: false }); this.cam.move({ at: [3.15, 16.72, -1.7], w: up ? 3.4 : 5.0, h: 3.5, pitch: 0.06, yaw: 1.72, fov: 36 }, 3.2);
    g.look = null; await this.walk(g, [[0.95, 3.3], [1.4, 3.3], [1.85, 3.45], [2.02, 3.62]].map(([e, d]) => W.towers.home.spot(e, d, this.deckY)), 1.5); await this.face(g, 1.45, 0.3);
    // the belt in her hands
    const belt = r.belt, hold = r.hold, from = V(), p = V(); belt.visible = true; r.group.position.set(0, 0, 0); r.group.quaternion.identity(); r.tilt.quaternion.identity(); hold.rotation.set(0, 1.45, 0); const rest = () => from.set(g.pos.x + 0.34, g.pos.y + 0.84 + 0.012 * Math.sin(this.t * 2.2), g.pos.z + 0.02); hold.position.copy(rest()); hold.scale.setScalar(0.05); let q = null;
    g.mood = 'open'; let on = true, t = 0;                         /* (until the belt moves she looks at you, and now and then up at the rope) */
    this.tickers((dt) => { if (!on) return; p.copy(q || rest()); hold.position.lerp(p, 1 - Math.exp(-dt * 13)); r.carry(); t = q ? 0 : t + dt; g.look = q ? hold.position : t % 4.2 > 3 ? H.visit : this.cam.cam.position; });
    a.sfx.rustle(); await this.tween(0.45, (k) => { hold.scale.setScalar(lerp(0.05, 1, k)); }, ease.outBack);
    await this.ask({ kind: 'drag', from: () => A.copy(hold.position).setY(hold.position.y - 0.2), to: () => A.set(H.visit.x - 0.05, H.visit.y - 0.05, H.visit.z), r: 0.7, reach: 0.85, slow: 1.3, arc: 0.12, text: T.belt, after: 0.4, eager: true, pause: 2.2, lift: () => a.sfx.rustle(), on: (e) => { q = e.clone(); q.y += 0.2; }, drop: (ok) => { if (!ok) q = null; } });
    q = V(H.visit.x, H.visit.y, H.visit.z); a.sfx.knock(); a.chordNote(3, { vel: 0.5 }); this.fx.burst('stars', H.visit, 0.6); await this.wait(0.45); on = false; g.mood = 'happy'; this.lightOn = false;
    const L = W.line.visit; this.stars.hang(L, [[13, 0.2], [18, 1.0], [23, 1.5], [28, 1.0], [33, -0.3], [38, -1.3], [43, -1.5], [48, -0.6], [54, 0.9], [59, 1.5], [64, 0.8], [70, -0.7], [75, -1.2], [80, 0]]); this.bells.hang(L, [[25.5, 1.5], [51, 1.5], [61.5, 1.6], [77, 1.4]]);
    await this.ride(r, L, { text: T.lean, start: [0.24, 8], from: 1.9, each: () => { if (r.s > 58) this.cat.group.visible = true; } }); await this.land(g, r, [[-24.2, -90.1]], V(-24.9, 9.5, -90.4), { w: up ? 5.2 : 8, h: 5, yaw: 0.35 });
  }

  // ── a ride ── she hangs, the camera flies after her, you lean; it ends by itself where the rope ends
  async ride(r, rope, o) {
    const a = this.audio, d = r.doll; r.hold.position.set(0, 0, 0); r.hold.rotation.set(0, 0, 0); r.group.quaternion.identity(); r.belt.visible = true; r.turned = 0; r.tw = o.start ? -r.twist : r.twist; r.mount(rope, 0.3, 0.6); r.kick = 1; const c = chase(this, r, { start: o.start, w: this.up ? 5.6 : 5.2 }), zip = a.loop('zip'), wind = a.loop('wind'); this.cam.focus = () => r.mid; this.cam.move(c.shot, o.from || 1.2); a.sfx.whoosh(0.8); a.sfx.giggle(); a.setIntensity(1); this.chasing = c; let run = true, skim = 0;
    this.tickers((dt) => { if (!run) return; c.step(dt); zip.set(0.25 + 0.6 * clamp01(r.v / 13), clamp01(r.v / 15)); wind.set(0.25 + 0.6 * clamp01((r.v - 4) / 9), clamp01(r.v / 14)); if (o.each) o.each(dt, r);
      // toes in the water
      const y = r.mid.y - 0.85 - this.world.water.y(r.mid.x, r.mid.z); if (y < 0.75 && r.v > 4) { skim -= dt; if (skim < 0) { skim = 0.05; this.fx.emit({ n: 3, at: A.copy(r.mid).setY(r.mid.y - 0.9 - y * 0.6).addScaledVector(r.f, -0.3), jit: 0.3, kind: 'drop', color: ['#d8f4ff', '#ffffff'], glow: 0.4, size: 0.085, spread: 0.9, vx: r.f.x * r.v * 0.25, vz: r.f.z * r.v * 0.25, vy: 2.1, grav: -6, life: 0.8, spin: 0 }); if (Math.random() < 0.06) a.sfx.splash(); } } });
    const hero = { pos: r.mid, frozen: false, drive: (x) => { r.lean = clamp(x * 1.3, -1, 1); if (Math.abs(x) > 0.15) this.idleT = 0; } }; this.hero(hero); const next = V();
    await this.ask({ kind: 'free', at: () => { const n = this.stars.next(rope, r.s + 2); if (n) { const q = this.cam.project(n.at, this._q || (this._q = {})); if (q.z < 1 && q.x > 20 && q.x < this.cam.vw - 20 && q.y > 60 && q.y < this.cam.vh * 0.72) return n.at; } return next.copy(r.mid); }, r: 1, text: o.text, after: 1.2, paw: 2.2, eager: true, pause: 0.3, auto: () => { const n = this.stars.next(rope, r.s); r.lean = n && n.s - r.s < 9 ? clamp((clamp(n.x, -1.4, 1.4) * 0.75 - r.sw) * 2.2, -1, 1) : 0; }, act: (on) => { if (on) this.onTap(); }, test: () => r.done });
    run = false; this.hero(null); r.lean = 0; zip.stop(); wind.stop(); c.stop(); this.chasing = null; this.cam.focus = null; a.setIntensity(0.7); d.look = null;
  }
  // she lets go, drops the last bit onto the planks and runs a few steps
  async land(d, r, way, at, shot) {
    const f = r.f, floor = this.floorAt(r.mid); const yaw = Math.atan2(f.x, f.z); r.leave(this.scene); d.yaw = yaw + r.hold.rotation.y; r.belt.visible = false; this.cam.move(Object.assign({ at, pitch: 0.12, fov: 34 }, shot), 1.8); const y0 = d.pos.y, x0 = d.pos.x, z0 = d.pos.z, a = this.audio; d.mood = 'happy'; a.sfx.land(0);
    const y1 = d.yaw; await this.tween(0.34, (k, u) => { d.pos.y = lerp(y0, floor, u * u); d.pos.x = x0 + f.x * 0.55 * u; d.pos.z = z0 + f.z * 0.55 * u; d.yaw = lerp(y1, yaw, u); }, ease.linear); d.pos.y = floor; this.fx.burst('dust', d.pos, 0.6); d.cheer(); if (way) await this.walk(d, way.map((q) => V(q[0], floor, q[1])), 2.4);
  }
  floorAt(p) { if (p.z > -60) return this.deckY; if (p.z > -120) return 8.17; if (p.z > -200) return 4.02; return 3.42; }
  // a walk from point to point at a child's pace
  async walk(d, pts, v) { v = v || 1.5; for (const q of pts) { const x0 = d.pos.x, z0 = d.pos.z, y0 = d.pos.y, L = Math.hypot(q.x - x0, q.z - z0); if (L < 0.05) continue; const yaw = Math.atan2(q.x - x0, q.z - z0); d.speed = v; await this.tween(L / v, (k, u) => { d.pos.set(lerp(x0, q.x, u), lerp(y0, q.y, u), lerp(z0, q.z, u)); this.turn(d, yaw, 0.16); }, ease.linear); } d.speed = 0; }
  turn(d, yaw, k) { let e = yaw - d.yaw; while (e > Math.PI) e -= Math.PI * 2; while (e < -Math.PI) e += Math.PI * 2; d.yaw += e * k; }
  async face(d, yaw, sec) { const y0 = d.yaw; let e = yaw - y0; while (e > Math.PI) e -= Math.PI * 2; while (e < -Math.PI) e += Math.PI * 2; await this.tween(sec || 0.4, (k) => { d.yaw = y0 + e * k; }); }

  // a visit · tea on the lawn; the tale she has brought goes into the pot, and its steam draws Inese's fish into the sky
  async tea() {
    const W = this.world, Gd = W.garden, a = this.audio, g = this.girl, f = this.boy, up = this.up, s = Gd.seats, C = Gd.at; this.say(6, { wait: false }); f.look = g.pos; f.cheer(); a.sfx.giggle(); this.stars.home = (q, n, out) => out.set(C.x + Math.sin(this.t * 0.5 + n * 0.45) * 3.4, C.y + 3.4 + 0.5 * Math.sin(this.t + n), C.z + Math.cos(this.t * 0.5 + n * 0.45) * 2.6);
    await this.wait(0.5); this.cam.move({ at: [C.x - 0.1, C.y + 1.5, C.z - 0.2], w: up ? 6.0 : 8.6, h: 5.2, pitch: 0.17, yaw: 0.42, fov: 34 }, 3.0); this.spawn(async () => { await this.walk(f, [V(C.x + 0.2, 8.21, C.z + 0.2), V(C.x - 0.75, 8.21, C.z - 0.9), V(C.x + s[1].x - 0.05, 8.21, C.z + s[1].z + 0.35)], 1.9); await this.sit(f, s[1], 0.5); });
    await this.walk(g, [V(-25.3, 8.21, -91.2), V(C.x + 0.55, 8.21, C.z + 0.9), V(C.x + s[0].x - 0.02, 8.21, C.z + s[0].z + 0.34)], 1.9); await this.sit(g, s[0], 1.35); await this.wait(0.6);
    // the bundle comes into her hands
    const b = this.b, m = V(); b.group.getWorldPosition(A); this.scene.attach(b.group); const p0 = A.clone(), hands = (o) => { g.hand('L', A); g.hand('R', B); return o.copy(A).add(B).multiplyScalar(0.5).setY((A.y + B.y) / 2 + 0.16); }; g.arms.L = g.arms.R = 'hold'; a.sfx.shimmer();
    await this.tween(0.9, (k) => { b.group.position.lerpVectors(p0, hands(m), k); b.group.position.y += Math.sin(Math.PI * k) * 0.35; }); let inHand = true; this.tickers(() => { if (inHand) b.group.position.copy(hands(m)); }); f.look = b.group.position; f.mood = 'wonder'; g.look = f.headAt(V());
    const pot = () => Gd.pot.getWorldPosition(A).setY(C.y + 1.25); await this.ask({ kind: 'tap', at: pot, r: 0.55, text: T.pot, after: 0.5, eager: true, pause: 1.8 });
    // lid up; the tale streams into the pot
    a.sfx.knock(); Gd.boil = 0.4; a.sfx.paper(); this.tween(0.8, (k) => { b.open = k; }).catch(() => {}); const spout = Gd.spout(V()), mouth = Gd.pot.getWorldPosition(V()).setY(C.y + 1.35); g.look = f.look = mouth;
    for (let i = 0; i < 44; i++) this.fx.one({ at: b.group.position, jit: 0.2, kind: i % 3 ? 'star' : 'dot', color: ['#ffd76a', '#fff3c0', '#ffb84a'], glow: 1.5, size: 0.075, spread: 0.8, vy: 1.0, home: mouth, life: 1.5, delay: i * 0.022 }); a.sfx.rise(); await this.wait(1.1); inHand = false;
    this.tween(0.5, (k) => { b.warm = 1 - k; b.group.scale.setScalar(1 - 0.98 * k); }).then(() => b.dispose()).catch(() => {}); g.arms.L = g.arms.R = 'cheek'; Gd.boil = 1; a.chordNote(1, { vel: 0.5 });
    // the steam goes up: loop after loop, and becomes a fish (placed on the free piece of the sky, whatever the shape of the screen)
    const wide = up ? { at: [C.x - 0.4, C.y + 4.6, C.z - 1], w: 8.4, h: 11.5, pitch: 0.06, yaw: 0.42, fov: 40 } : { at: [C.x - 0.7, C.y + 3.4, C.z - 1], w: 12.5, h: 8.8, pitch: 0.06, yaw: 0.42, fov: 38 }; this.cam.focus = null; this.cam.move(wide, 2.4); await this.wait(2.2);
    const size = up ? 5.2 : 7.4, place = (nx, ny, dist) => { const c = this.cam.cam; return V(nx, ny, 0.5).unproject(c).sub(c.position).normalize().multiplyScalar(dist).add(c.position);
      }, at = up ? place(-0.2, 0.55, 38) : place(-0.3, 0.52, 38), fish = this.fish = this.add(new Chalk(taleById('fish').art, { size, width: 0.03, at, face: this.cam.cam, glow: 0.75, drift: 0.02 })); fish.set(0); fish.group.quaternion.copy(this.cam.cam.quaternion); fish.group.updateMatrixWorld();
    const n = this.cam.cam.getWorldDirection(V()), c = this.cam.cam.position, dir = spout.clone().sub(c), pp = c.clone().addScaledVector(dir, at.clone().sub(c).dot(n) / dir.dot(n)), q = fish.group.worldToLocal(pp);
    const st = this.steam = this.add(new Chalk(steam([q.x, q.y]), { size, width: 0.022, at, face: this.cam.cam, glow: 0.6, drift: 0.02 }));
    a.sfx.chalk(2.0); st.draw(2.2); this.spawn(async () => { for (let i = 0; i < 9; i++) { a.scaleNote(i, { vel: 0.35, inst: 'glass' }); await this.wait(0.24); } }); await this.wait(2.0); g.look = f.look = at; g.mood = f.mood = 'wonder'; a.sfx.chalk(2.6); fish.draw(3.0); await this.wait(3.0); if (this.host.game) this.host.game.keep('fish'); a.sfx.bell(); g.cheer(); f.cheer(); this.cat.sleepy = 0.4; await this.wait(1.0);
    // it is a fish: it shakes itself and swims away
    this.swim(fish, at, size); this.spawn(async () => { await this.tween(1.6, (k) => { st.u.uA.value = 1 - k; }); this.remove(st); Gd.boil = 0.15; }); await this.wait(1.5); g.look = f.look = null;
  }
  // the fish goes ahead of her wherever she rides, a little to the side, now higher, now lower, and looks round for her
  swim(fish, at, size) { this.fishSpot = null; fish.u.uDrift.value = 0.045; let v = V(), sx = 1, k = size, t = 0;
    this.tickers((dt) => { if (this.fish !== fish) return; t += dt; const r = this.ra, c = this.cam.cam, up = this.up, spot = this.fishSpot, goal = spot ? A.set(spot[0] + 0.05 * Math.sin(t * 0.5), spot[1] + 0.04 * Math.sin(t * 0.8), 0.5).unproject(c).sub(c.position).normalize().multiplyScalar(40).add(c.position) : r.rope ? A.set((up ? 0.28 : 0.56) * Math.sin(t * 0.23 + 0.6) + (up ? 0.06 : 0.1) * Math.sin(t * 0.7), (up ? 0.52 : 0.5) + (up ? 0.06 : 0.1) * Math.sin(t * 0.6), 0.5).unproject(c).sub(c.position).normalize().multiplyScalar(36).add(c.position) : A.copy(at).add(D.set(Math.sin(t * 0.35) * 5, Math.sin(t * 0.6) * 1.2, 0)); B.copy(goal).sub(fish.group.position); const l = B.length(), top = 4 + l * 0.9; if (l > 0.01) B.multiplyScalar(Math.min(top, l * 1.1) / l); v.lerp(B, 1 - Math.exp(-dt * 1.2)); fish.group.position.addScaledVector(v, dt); D.setFromMatrixColumn(c.matrixWorld, 0); const side = v.dot(D); if (Math.abs(side) > 0.35) sx += ((side < 0 ? 1 : -1) - sx) * (1 - Math.exp(-dt * 2.4)); const want = this.fishSize || (r.rope ? (up ? 3.8 : 4.6) : size); k += (want - k) * (1 - Math.exp(-dt * 0.8)); fish.group.scale.set(k * (Math.abs(sx) < 0.12 ? 0.12 * Math.sign(sx || 1) : sx) * (1 + 0.04 * Math.sin(t * 5)), k * (1 - 0.03 * Math.sin(t * 5)), k); });
    }
  async sit(d, s, yaw) { const C = this.world.garden.at; d.pose = 'sit'; const p = d.pos.clone(), q = V(C.x + s.x, C.y + 0.12, C.z + s.z); this.audio.sfx.step(); const y0 = d.yaw; let e = yaw - y0; while (e > Math.PI) e -= Math.PI * 2; while (e < -Math.PI) e += Math.PI * 2; await this.tween(0.55, (k) => { d.pos.lerpVectors(p, q, k); d.pos.y += Math.sin(Math.PI * k) * 0.16; d.yaw = y0 + e * k; }); }
  async stand1(d, p) { d.pose = 'stand'; const q = d.pos.clone(); await this.tween(0.45, (k) => { d.pos.lerpVectors(q, p, k); }); }

  // beat 6 · to school; everybody comes on ropes. The bell rope takes her up to the belfry
  async school() {
    const W = this.world, H = W.hook, a = this.audio, g = this.girl, f = this.boy, r = this.ra, r2 = this.rb, up = this.up, C = W.garden.at, L = W.line.school, hook = V(H.school.x, 8.21, H.school.z + 0.1); this.cam.move({ at: [-24.95, 9.45, -94.5], w: up ? 3.7 : 5.2, h: 3.5, pitch: 0.1, yaw: 0.02, fov: 50 }, 2.6); g.arms.L = g.arms.R = f.arms.L = f.arms.R = 'down'; g.look = f.look = null;
    this.fishSpot = up ? [-0.36, 0.45] : [-0.77, 0.79]; this.fishSize = up ? 2.5 : 3.8;                                     // (the fish waits in the piece of sky that this view leaves free)
    this.stars.home = null; this.stars.clear(); const s = Object.assign({}, W.garden.seats); this.spawn(async () => { await this.stand1(f, V(C.x + s[1].x - 0.1, 8.21, C.z + s[1].z - 0.45)); await this.walk(f, [V(C.x + 1.3, 8.21, C.z - 2.35), hook], 2.0); await this.face(f, Math.PI - 0.45, 0.25); r2.belt.visible = true; r2.mount(L, 0.3, 0.8); r2.kick = 1; this.friendGo = this.t; a.sfx.whoosh(0.6); a.sfx.giggle(); });
    await this.stand1(g, V(C.x + s[0].x + 0.1, 8.21, C.z + s[0].z - 0.5)); await this.walk(g, [V(C.x - 0.2, 8.21, C.z - 1.35), V(C.x + 0.1, 8.21, C.z - 2.3), V(C.x + 1.35, 8.21, C.z - 2.5)], 1.7); await this.until(() => r2.rope && r2.s > 5, 9); await this.walk(g, [hook], 1.7); await this.face(g, Math.PI - 0.45, 0.25); this.friend(L, 9);
    this.stars.hang(L, [[14, 0], [19, -1.0], [24, -1.5], [29, -0.8], [34, 0.8], [39, 1.5], [44, 0.9], [50, -0.4], [56, -1.4], [61, -1.0], [67, 0.6], [73, 1.3], [79, 0.4]]); this.bells.hang(L, [[36, -1.5], [54, -1.5], [64, -1.4]]);
    await this.ask({ kind: 'tap', at: () => g.headAt(A).setY(A.y - 0.3), r: 0.9, text: T.school, after: 0.3, eager: true }); a.sfx.knock(); a.chordNote(3, { vel: 0.5 });
    this.cat.group.visible = false; this.spawn(async () => { await this.until(() => r2.done); r2.leave(this.scene); r2.belt.visible = false; const y0 = f.pos.y, w0 = r2.hold.rotation.y, h = Math.atan2(r2.f.x, r2.f.z); await this.tween(0.32, (k, u) => { f.pos.y = lerp(y0, 4.02, u * u); f.pos.x += r2.f.x * 0.012; f.yaw = h + w0 * (1 - u); }); await this.walk(f, [V(14.2, 4.02, -174.0), V(15.5, 4.02, -173.2)], 2.2); f.look = g.pos; await this.face(f, -1.2, 0.3); f.cheer(); });
    this.fishSpot = null; this.fishSize = 0; await this.ride(r, L, { text: T.lean, start: [-0.32, 17, 0.2], from: 1.4 });
    // the school yard
    const y = 4.02; this.land(g, r, [[13.1, -174.4]], V(13.6, 6.4, -174.2), { w: up ? 7 : 11, h: 6.6, yaw: -0.42, fov: 36 }).catch(() => {}); this.stars.home = (q, n, out) => out.set(12.65 + Math.sin(this.t * 1.6 + n * 0.5) * (0.9 + n * 0.02), W.belfry.y + 0.4 + n * 0.32, -176 + Math.cos(this.t * 1.6 + n * 0.5) * (0.9 + n * 0.02)); await this.wait(2.0);
    const Bf = W.belfry, at = V(Bf.top.x, y, Bf.top.z); await this.walk(g, [V(12.75, y, at.z + 0.42)], 1.7); await this.face(g, -0.75, 0.3); const hy = (d, h) => { const e = V(Bf.top.x + Math.sin(Bf.sway) * (Bf.top.y - Bf.y) + d * 0.05, Bf.y + h, Bf.top.z + 0.05); return e; }; g.arms.L = hy(1, 0.15); g.arms.R = hy(-1, 0.42); Bf.y = 5.1; g.look = V(12.6, 25, -176); let rung = 0;
    // each swing of the bell lifts her a little higher
    const lift = V(); this.cam.move({ at: () => lift.set(13.3, g.pos.y + 1.7, -176.2), w: up ? 6.4 : 9.5, h: 7.0, pitch: 0.05, yaw: -0.5, fov: 40 }, 1.4); let k0 = 0; const y1 = 22.05, ystart = Bf.y;
    await this.ask({ kind: 'hold', at: () => A.copy(g.pos).setY(g.pos.y + 0.9), r: 2.6, roam: true, sec: 5.4, keep: true, text: T.bell, after: 0.2, eager: true, on: (k) => { const e = k * 4, i = Math.floor(e), u = e - i, st = i + smooth(clamp01((u - 0.18) / 0.82)) - 0.06 * Math.sin(Math.PI * clamp01(u / 0.36)) * (k < 0.98 ? 1 : 0), h = clamp01(st / 4); Bf.y = lerp(ystart, y1 + (ystart - y), h); g.pos.y = Bf.y - (ystart - y); g.pose = k > 0.01 && k < 0.995 ? 'hang' : 'stand'; g.pos.x = Bf.top.x + 0.05; g.arms.L.set(Bf.top.x + 0.06, Bf.y + 0.12, Bf.top.z + 0.06); g.arms.R.set(Bf.top.x - 0.06, Bf.y + 0.36, Bf.top.z + 0.06); if (i >= rung && k > 0.02) { rung = i + 1; Bf.ring(rung % 2 ? 2.6 : -2.6); a.sfx.bell(-0.2); this.fx.emit({ n: 8, at: Bf.bell.position, jit: 1.2, kind: 'note', color: ['#ffe08a', '#ffffff'], glow: 0.9, size: 0.26, spread: 2, vy: 1.2, life: 2 }); if (rung === 1) a.sfx.giggle(); } this.gust.set(0, k > 0.02 && k < 0.97 ? -0.7 : 0, 0); } });
    this.gust.set(0, 0, 0); g.pose = 'stand'; g.pos.y = 22.03; g.arms.L = g.arms.R = 'down'; g.look = null; a.sfx.land(0); await this.walk(g, [V(12.3, 22.03, -177.4), V(12.75, 22.03, -179.2)], 1.8); Bf.y = 5; f.group.visible = false;
  }
  // the friend rides ahead and keeps his distance
  friend(rope, gap) { const r2 = this.rb, r = this.ra; this.friendOn = rope; this.tickers((dt) => { if (this.friendOn !== rope || !r2.rope) return; r2.lean = Math.sin(this.t * 0.9) * 0.55; const d = r2.s - (r.rope === rope ? r.s : 0); r2.k = r.rope === rope ? clamp(1 + (gap - d) * 0.12, 0.5, 1.7) : clamp(1.4 - d * 0.05, 0.25, 1); this.boy.look = this.t % 5 < 2.2 ? r.mid : null; }); }

  // just for the joy of it: past the clapping children, through somebody's living room, under the mill, over the crests of the waves, to the lighthouse
  async joy() {
    const W = this.world, H = W.hook, a = this.audio, g = this.girl, r = this.ra, up = this.up, L = W.line.joy; this.cam.move({ at: [12.9, 23.3, -179.6], w: up ? 4.4 : 6.8, h: 4.4, pitch: 0.1, yaw: -0.4, fov: 40 }, 2.2); this.lightOn = true; await this.face(g, Math.PI + 0.35, 0.3); await this.wait(1.0); this.stars.home = null;
    const R = rng(12), st = []; for (let s = 16; s < L.L - 6; s += 5.2) { const gate = Math.abs(s - L.at[2]) < 9; st.push([s, gate ? 0 : 1.5 * Math.sin(s * 0.105) * (0.75 + 0.25 * R())]); } this.stars.clear(); this.stars.hang(L, st); this.bells.hang(L, [[28, 1.5], [50, 1.5], [84, 1.4], [104, 1.4], [150, 1.4], [172, 1.4], [192, 1.4], [214, 1.5]]);
    await this.ask({ kind: 'tap', at: () => g.headAt(A).setY(A.y - 0.3), r: 0.9, text: T.fun, after: 0.2, eager: true }); a.sfx.knock(); const f = this.boy, wh = W.whale, s0 = L.at[4], p = V(), q = V(); wh.onSpout = (h) => { a.sfx.splash(0.4); a.sfx.whoosh(0.7, 0.4); a.sfx.shimmer(); this.fx.emit({ n: 60, at: h, jit: 0.4, kind: 'drop', color: ['#d8f4ff', '#ffffff', '#cfe4ff'], glow: 0.6, size: 0.13, spread: 1.9, vy: 7.4, grav: -8, drag: 0.3, life: 1.9, spin: 0 }); r.glad = 2.5; };
    this.lightOn = false; await this.ride(r, L, { text: T.lean, from: 1.6, each: () => { // over the last stretch of open water somebody comes up to have a look at her
      if (r.s > s0 - 20 && !wh.away) { L.pos(s0 + 41, p); L.dir(s0 + 41, q); const e = up ? 6.4 : 7.8; p.x += r.side.x * e; p.z += r.side.z * e; wh.go(p, Math.atan2(-q.z, q.x) + 2.25 - 0.9 * smooth(clamp01((r.s - s0 - 26) / 18)), r.s > s0 + 2 && r.s < s0 + (up ? 45 : 54) ? 1 : 0); if (!wh.spat && r.s > s0 + 21) wh.spout(); } if (r.s > L.L - 60 && !f.group.visible) { f.group.visible = true; f.pose = 'stand'; f.place(8.2, 3.42, -488.6, -0.5); f.mood = 'happy'; f.waveT = 9; f.look = r.mid; } } });
    f.cheer(); this.land(g, r, [[7.3, -487.8]], V(8.4, 6.0, -487.6), { w: up ? 6.6 : 10, h: 6.6, yaw: 0.34, fov: 36 }).catch(() => {}); a.sfx.giggle(); await this.wait(1.6);
    // the stars she has gathered light the lamp
    const lamp = W.beacon.c; g.look = f.look = lamp; this.stars.home = (e, i, out) => out.set(lamp.x + Math.sin(this.t * 1.8 + i * 0.6) * 1.5, lamp.y + ((i * 0.37) % 1.6) - 0.8, lamp.z + Math.cos(this.t * 1.8 + i * 0.6) * 1.5);
    this.cam.move({ at: [10.6, 10.4, -488.4], w: up ? 9.5 : 17, h: 13.5, pitch: -0.02, yaw: -0.34, fov: 38 }, 2.4); a.sfx.rise(); await this.wait(1.7); W.beacon.want = 1; a.sfx.fanfare(); this.fx.burst('stars', lamp, 3); g.cheer(); f.cheer();
    for (const e of this.stars.list) if (e.got) this.tween(1.6, (k) => { e.fade = 1 - k; }).catch(() => {}); await this.wait(1.7);
    // and then they sit down on the edge, with their feet over the water, and the great fish swims past the moon
    a.setIntensity(0.5); this.cam.move({ at: up ? [10.3, 5.7, -495.6] : [10.3, 4.75, -495.4], w: up ? 4.4 : 6.2, h: up ? 6.4 : 4.2, pitch: 0.05, yaw: -0.4, fov: 40 }, 3.4); W.beacon.want = 0.75; g.look = f.look = null; const edge = (e) => V(12.2 + Math.sin(e) * 6.55, 3.42, -489 + Math.cos(e) * 6.55), sit = async (d, e, way) => {
      await this.walk(d, way, 2.6); const y = 3.42 - 0.19, to = edge(e), at = d.pos.clone(), y0 = d.yaw; d.pose = 'sit'; d.dangle = true; let w = e - y0; while (w > Math.PI) w -= Math.PI * 2; while (w < -Math.PI) w += Math.PI * 2;
      await this.tween(0.6, (k) => { d.pos.lerpVectors(at, to, k); d.pos.y = lerp(3.42, y, k) + Math.sin(Math.PI * k) * 0.12; d.yaw = y0 + w * k; }); d.arms.L = d.arms.R = 'rest'; };
    this.cat.place(8.75, 3.44, -493.1, 2.3); this.cat.group.visible = true; this.cat.sleepy = 1; const L2 = this.lantern; L2.group.visible = true; L2.string.visible = false; L2.k = 0.36; L2.top.set(9.75, 3.8, -493.4); L2.y = 3.68;
    this.fishSpot = [up ? -0.6 : -0.75, 0.62]; this.fishSize = 5.2; this.spawn(() => sit(f, -3.02, [V(7.5, 3.42, -491.4), V(9.0, 3.42, -494.0), V(11.2, 3.42, -494.9)])); await this.wait(0.35); await sit(g, -2.86, [V(7.0, 3.42, -490.6), V(8.4, 3.42, -493.6), V(10.2, 3.42, -494.7)]);
    this.fishSpot = up ? [0.02, 0.36] : [0.3, 0.52]; if (up) this.fishSize = 3.9; const swing = (d, o) => { d.legs = { L: 0, R: 0 }; this.tickers(() => { d.legs.L = 0.34 * Math.sin(this.t * 2.3 + o); d.legs.R = 0.34 * Math.sin(this.t * 2.3 + o + 2); }); }; swing(g, 0); swing(f, 1.3); await this.wait(1.4);
    g.look = f.look = this.fish ? this.fish.group.position : null; await this.wait(2.2); g.look = f.headAt(V()); f.look = g.headAt(V()); g.tilt = 0.12; f.tilt = -0.12; a.sfx.twinkle(); await this.wait(1.4); g.look = f.look = null; wh.away = true; wh.spat = false; wh.go(V(-3, 0, -512), 0.5, 1);
    this.spawn(async () => { await this.wait(2.6); wh.spout(); g.look = f.look = wh.group.position; g.waveT = 2.4; });
    this.cam.move({ at: [8.6, 9.4, -500], w: up ? 13 : 24, h: 17, pitch: 0.03, yaw: -0.16, fov: 40 }, 5.4); a.setIntensity(0.35); await this.wait(4.6); a.sfx.goodnight(); await this.wait(1.6);
  }
}
