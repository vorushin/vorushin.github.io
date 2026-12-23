// Magic cats — the spread of "a world where people live on the clouds": a cloud with a yellow house sails from the sea to the mountains while its
// garden stands up out of the wool; it rains itself away over a thirsty meadow and everything moves over to grandma's; then sea, mountains
// and everybody on their way between them, the wind that turns in the evening, and the view from the best seat of all.

import { Spread } from './spread.js';
import { Heavens, Cloud, Crew, ALT, MEADOW, SUN, SIDE, YAW } from '../sets/heavens.js';
import { Chalk } from '../world/fx.js';
import { taleById } from '../tales.js';
import { Vector3 } from '../engine/show.js';
import { lerp, ease, smooth } from '../util.js';

const START = new Vector3(-3, ALT, 0.4), SPOT = new Vector3(MEADOW.x - 0.2, ALT, -1), DOCK = new Vector3(SPOT.x - 8.1, ALT, -1), OUT = DOCK.clone().addScaledVector(SUN, 26);        // where we come from, the meadow, grandma's place beside it, far out at sea
const off = (s, r, y) => new Vector3(0, y || 0, 0).addScaledVector(SUN, s).addScaledVector(SIDE, r), by = (p, s, r, y) => off(s, r, y).add(p);
// the neighbours: in the morning, on their way, and round us in the evening
const FOLK = { grandpa: [new Vector3(-8, ALT + 1.6, -17), by(DOCK, 16, -9.5, 0.8), by(OUT, 40, -15, 1)], mama: [new Vector3(8, ALT + 3.6, -22), by(DOCK, 40, -10, 1.6), by(OUT, 52, -13, 2)], flame: [new Vector3(16, ALT + 2.8, -26), by(DOCK, 54, 8, 2.6), by(OUT, 58, 6, 2.4)], curly: [new Vector3(-20, ALT + 4, -24), by(DOCK, 30, 9, 2), by(OUT, 45, 7, 1.6)] };
// the empty clouds by day and in the evening
const DAY = [new Vector3(-26, ALT - 6, -26), new Vector3(34, ALT + 6, -34), new Vector3(-10, ALT - 9, -46), new Vector3(8, ALT - 4, -56)], EVE = [by(OUT, 40, 30, 4), by(OUT, 60, -34, -3), by(OUT, 24, 26, -8), by(OUT, 70, 22, 6)];

export default class Clouds extends Spread {
  async build() {
    const H = this.h = this.add(await new Heavens({ show: this, drift: this.tier.name === 'high' ? 4 : 2 }).build()); this.sky.shadowSize = 9; this.cam.farBlur = 0.1; this.cam.nearBlur = 0.3; this.cam.parallax = 0.05; const c = this.crew = this.add(new Crew(H)); this.girl = c.girl; this.cat = c.cat;
    this.seat = this.add(new Cloud({ tier: this.tier, live: true, w: 5.2, d: 4, h: 1.7, tall: 0.45, seed: 64, yaw: -0.757 })).yarn(1); this.bits = [51, 52, 53].map((seed) => this.add(new Cloud({ tier: this.tier, w: 2.1, d: 1.6, h: 1.15, seed, cast: false, bob: 0.14 })));
    this.chalk = this.add(new Chalk(taleById('balloon').art, { size: 2.2, width: 0.034, glow: 0.9, face: this.cam.cam })); this.eye = new Vector3(); this.off = new Vector3(); this.off0 = new Vector3(-8.4, -0.1, 1.9); this.off1 = off(23, -5.6, 0.2);
    // the seat keeps its distance from grandma's cloud, whatever that does
    this.tickers((dt) => { if (!this.seat.group.visible) return; const p = this.seat.pos, q = this._q || (this._q = new Vector3()); q.copy(p); p.copy(H.next.cloud.pos).add(this.off); this.seat.vel.copy(p).sub(q).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 6); });
  }
  get up() { return this.cam.vh > this.cam.vw; }
  shots() {
    const H = this.h, up = this.up, E = this.eye, big = H.next.cloud, wide = { at: [up ? 11 : 9.5, 18, -9], w: up ? 26 : 36, h: 21, pitch: 0.2, yaw: 0.42, fov: 40 };
    return [{ at: () => E.copy(H.mine.cloud.pos).setY(ALT + 1.15), w: up ? 9.2 : 11.8, h: 6.6, pitch: 0.16, yaw: 0.05, fov: 38 }, { at: [SPOT.x - 0.4, 17.4, -0.8], w: up ? 9.4 : 12.4, h: 12.2, pitch: 0.12, yaw: 0.05, fov: up ? 44 : 36, sec: 2.8 }, Object.assign({ sec: 3.4 }, wide), wide, { at: () => E.copy(big.pos).add(this.off).addScaledVector(SIDE, -0.25).setY(ALT + 1), w: up ? 4.8 : 6.2, h: 3.8, pitch: 0.11, yaw: YAW, fov: up ? 50 : 34, sec: 3 }];
  }
  // the two of them on a cloud: standing about, or watching the sun
  _on(cloud, watch) { const c = this.crew, g = this.girl, k = this.cat; k.air = null; k.act_ = null; g.speed = k.speed = 0; g.look = k.look = null; g.arms.L = g.arms.R = watch ? 'rest' : 'down'; g.pose = watch ? 'sit' : 'stand'; g.mood = watch ? 'happy' : 'open'; k.mode = watch ? 'sit' : 'curl'; if (watch) { c.put(g, cloud, -0.6, 0.28, -Math.PI / 2); c.put(k, cloud, -0.55, -0.42, Math.PI); } else if (cloud === this.h.mine.cloud) { c.put(g, cloud, 0.45, 0.75, 0.25); c.put(k, cloud, -0.55, 1, 0.5); } else { c.put(g, cloud, 2.7, 1.35, 0.2); c.put(k, cloud, 1.95, 1.95, 0.5); } }
  settle(i) {
    const H = this.h, M = H.mine, N = H.next, S = this.seat, eve = i > 3; H.hour(eve ? 'evening' : 'morning'); if (eve) H.blow(-0.96, -0.28, 0.35); else H.blow(1, 0.12, 0.5); H.lamps(eve ? 1 : 0); N.home.light(eve ? 1 : 0.25); M.home.light(0.25);
    M.cloud.group.visible = i < 2; M.cloud.pos.copy(i ? SPOT : START); M.cloud.vel.set(0, 0, 0); M.cloud.size = M.cloud.k = i ? 1 : 0.86; M.home.reset(1, i ? 7 : 0); N.home.reset(i > 1 ? 1 : 0, i > 1 ? 7 : 0); this.crew.box.group.visible = false; this.crew.box.open = 0; this.crew.box.group.scale.setScalar(0.92);
    H.folk.grandma.shadows(i > 1); N.cloud.vel.set(0, 0, 0); N.cloud.pos.copy(i > 3 ? OUT : i > 1 ? DOCK : new Vector3(-34, ALT - 0.3, -4)); for (const id in FOLK) { const c = H.folk[id].cloud; c.pos.copy(FOLK[id][i < 3 ? 0 : i < 4 ? 1 : 2]); c.vel.set(0, 0, 0); }
    H.alp.group.visible = !eve; H.alp.snap(i > 1 ? 1 : 0); H.bow.k.value = i > 1 ? 1 : 0; H.bow.a.value = eve ? 0 : 1; H.rain.want = H.rain.amt = 0; S.group.visible = i > 2; this.off.copy(this.off1); this.bits.forEach((c) => { c.group.visible = false; }); this.chalk.set(0); this.chalk.group.visible = eve; if (this.eve !== eve) { this.eve = eve; H.scatter(eve ? EVE : DAY, true); }
    this._on(i < 2 ? M.cloud : i < 3 ? N.cloud : S, i > 2); this.cam.focus = null; H.update(0.001, this.t, 0.35);
  }
  async act(i, $) {
    const H = this.h, M = H.mine, N = H.next, c = this.crew, g = this.girl, cat = this.cat, S = this.seat, up = this.up, P = new Vector3();
    // the morning wind takes them from the sea to the mountains, and on the way the garden stands up
    if (i === 0) { $.spawn(async () => { for (let k = 1; k <= 7; k++) { await $.wait(k > 1 ? 0.42 : 0.8); M.home.show(k); M.cloud.squash(0.9); } M.cloud.size = 1; }); $.spawn(async () => { await $.wait(1.4); g.wave(2.4); g.mood = 'happy'; }); let x = START.x; const z0 = START.z; await $.tween(9, (k) => { const p = M.cloud.pos, q = lerp(START.x, SPOT.x, k); M.cloud.vel.x = (q - x) * 30; x = q; p.x = q; p.z = lerp(z0, SPOT.z, k); }, ease.inOutSine); M.cloud.vel.set(0, 0, 0); }
    // rain, bloom, a wisp; the house packs itself, over they go, and up it stands again
    if (i === 1) {
      const R = H.rain, w = N.cloud, from = new Vector3(SPOT.x - 30, ALT - 0.3, -1); await $.wait(0.6); g.mood = 'wonder'; g.look = new Vector3(MEADOW.x, MEADOW.y, 2); R.want = 1; $.ticker(() => R.set(M.cloud.pos.x - 0.6, ALT - 1.5 * M.cloud.k, M.cloud.pos.z, 3.1 * M.cloud.k, MEADOW.y)); w.pos.copy(from); H.folk.grandma.shadows(true); $.tween(3.6, (k) => { w.pos.lerpVectors(from, DOCK, k); w.vel.set(6 * (1 - k), 0, 0); }, ease.outCubic).catch(() => {});
      await $.tween(2.7, (k) => { H.alp.bloom = k; M.cloud.size = 1 - 0.76 * smooth(k); M.home.show(7 - Math.floor(k * 8)); }, ease.linear); R.want = 0; $.tween(1.8, (k) => { H.bow.k.value = k; }).catch(() => {}); g.look = null; g.mood = 'happy'; H.folk.grandma.greet();
      this.cam.move({ at: [SPOT.x - (up ? 2.4 : 3.6), ALT + 0.6, -0.4], w: up ? 9.6 : 12.6, h: 6.4, pitch: 0.13, yaw: 0.03, fov: 36 }, 1.8); c.put(c.box, M.cloud, -0.4, 0.55); c.box.group.visible = true; c.box.open = 1; await $.wait(0.25); await c.pack($, M.home); this.fx.burst('stars', c.box.group.getWorldPosition(P), 0.8); await $.wait(0.15);
      await c.hop($, [g, c.box], w, 3.6, 1.5, 0.85); w.squash(2.2); this.cam.move({ at: [DOCK.x + (up ? 1.9 : 0.7), ALT + 0.95, -0.4], w: up ? 8.8 : 13.4, h: 6.4, pitch: 0.14, yaw: 0.03, fov: 36 }, 2); cat.mode = 'stand'; $.spawn(async () => { await c.hop($, [cat], w, 2.2, 2.35, 0.95, 2.2); M.cloud.group.visible = false; await c.walk($, cat, w, 1.95, 1.95, 0.4); cat.mode = 'curl'; }); M.cloud.size = 0; c.bring($, w, 1.95, 1.0, 0.55); await c.walk($, g, w, 2.7, 1.35, 0.55); c.turn($, g, 0.2, 0.3); c.box.open = 1; N.home.fold(1); for (let k = 1; k <= 7; k++) { await $.wait(k > 1 ? 0.13 : 0.9); N.home.show(k); } c.box.open = 0; g.cheer(); await $.tween(0.5, (k) => c.box.group.scale.setScalar(0.92 * (1 - k) + 0.001)); c.box.group.visible = false;
    }
    // everybody drifts by; the two of them move over to the smallest cloud of all
    if (i === 2) {
      const f0 = {}; for (const id in FOLK) f0[id] = H.folk[id].cloud.pos.clone(); $.tween(7.5, (k) => { for (const id in FOLK) { const q = H.folk[id].cloud; q.pos.lerpVectors(f0[id], FOLK[id][1], k); q.vel.set(FOLK[id][1].x > f0[id].x ? 2 : -2, 0, 0).multiplyScalar(Math.sin(Math.PI * k)); } }).catch(() => {}); for (const id in FOLK) H.folk[id].who.wave(5);
      S.group.visible = true; const a = this.off0.clone().add(new Vector3(-16, -0.4, 7)), lane = off(10, -13, 0.1); this.off.copy(a); $.tween(2.8, (k) => this.off.lerpVectors(a, this.off0, k), ease.outCubic).catch(() => {}); await c.walk($, g, N.cloud, -4.3, 1.4, 2.7); await c.hop($, [g], S, 0.55, 0.3, 0.8); S.squash(1.8); cat.mode = 'stand'; $.spawn(async () => { await c.walk($, g, S, -0.6, 0.28, 0.8); c.turn($, g, -Math.PI / 2, 0.4); g.pose = 'sit'; g.arms.L = g.arms.R = 'rest'; }); await c.walk($, cat, N.cloud, -4.2, 1.55, 1.3); await c.hop($, [cat], S, 0.9, -0.5, 0.8); $.spawn(async () => { await c.walk($, cat, S, -0.55, -0.42, 0.8); cat.mode = 'sit'; c.turn($, cat, Math.PI, 0.4); });
      await $.tween(5, (k) => { const u = 1 - k; this.off.set(0, 0, 0).addScaledVector(this.off0, u * u).addScaledVector(lane, 2 * u * k).addScaledVector(this.off1, k * k); });
    }
    // to the shore … the sun goes over … and out to sea
    if (i === 3) {
      const all = [N.cloud].concat(Object.keys(FOLK).map((id) => H.folk[id].cloud)), p0 = all.map((q) => q.pos.clone()), p1 = [OUT].concat(Object.keys(FOLK).map((id) => FOLK[id][2])), E = this.eye; H.blow(1, 0.1, 1); const east = p0.map((p) => p.clone().add(new Vector3(4.2, 0, 0.3))); await $.tween(2.7, (k) => all.forEach((q, j) => { q.pos.lerpVectors(p0[j], east[j], k); q.vel.set(3 * Math.sin(Math.PI * k), 0, 0); }));
      H.hour('evening', 3); H.blow(-0.96, -0.28, 1); H.scatter(EVE); this.eve = true; H.lamps(1); $.tween(2.6, (k) => { N.home.light(0.25 + 0.75 * k); H.bow.a.value = 1 - k; }).catch(() => {}); this.cam.move({ at: () => E.copy(N.cloud.pos).addScaledVector(SUN, 9).setY(ALT + 1.6), w: up ? 15 : 23, h: 12, pitch: 0.17, yaw: up ? YAW - 0.06 : 0.62, fov: 40 }, 3.6); await $.tween(6.4, (k) => all.forEach((q, j) => { q.pos.lerpVectors(east[j], p1[j], k); q.vel.copy(p1[j]).sub(east[j]).multiplyScalar(0.18 * Math.sin(Math.PI * k)); })); all.forEach((q) => q.vel.set(0, 0, 0));
    }
    // the sun goes down, somebody tells a tale of a balloon, and the camera rises until everybody is in the picture
    if (i === 4) {
      H.hour('dusk', 8); const sky = by(OUT, 32, up ? -7 : -9.6, 5.4); this.chalk.group.position.copy(sky); await $.wait(2.4); this.chalk.draw(2.6); g.look = sky; cat.look = sky; cat.happy = 1; await $.wait(1.2);
      this.bits.forEach((q, j) => { q.group.visible = true; q.group.scale.setScalar(0.66); const a = by(sky, 0, [-22, 24, -20][j], [-1, 1, -4][j]), z = by(sky, 0, [-2.7, 2.4, -1.4][j], [-0.7, -2.2, -3.2][j]); $.tween(3.8 + j * 0.4, (k) => q.pos.lerpVectors(a, z, k), ease.outCubic).catch(() => {}); });
      this.cam.move({ at: () => this.eye.copy(this.seat.pos).addScaledVector(SUN, 2).addScaledVector(SIDE, -0.8).setY(ALT + 1.9), w: up ? 8 : 11.5, h: 8.4, yaw: YAW, pitch: 0.22, fov: up ? 50 : 38 }, 3); await $.wait(3.4); this.cam.move({ at: () => this.eye.copy(OUT).addScaledVector(SUN, 13).addScaledVector(SIDE, up ? -1.5 : -3).setY(ALT + 2.6), w: up ? 20 : 30, h: 18, yaw: YAW, pitch: 0.18, fov: 40 }, 6.5); await $.wait(6.5);
    }
  }
}
