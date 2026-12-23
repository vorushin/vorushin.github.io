// Magic cats — the last three books on the child's shelf, and what stands up when they are opened. Each is a small paper theatre after the
// title of its tale (tales.js): a mitten with a window, a lighthouse who winks, a moon who cannot fall asleep.

import { Group, Mesh, PlaneGeometry, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, ShaderMaterial } from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { rect, arch, at } from '../world/kit.js';
import { Halo, Smoke } from '../world/fx.js';
import { Cards, V, PREMUL, soft, ring, star, crescent } from './bedroom-craft.js';
import { lerp, clamp01, smooth, ease } from '../util.js';

// ── the last three books ── They stand on the shelf with their backs to us; taken down, a book opens and its picture stands up out of the fold. `play(k)`
// (0 … 1) moves the paper: a mitten in the snow takes in guests, a lighthouse winks at one particular cloud, the moon counts sheep until it sleeps.
const BW = 0.64, BH = 0.8, BT = 0.15;                                // a page, and how thick the book is
class PopUp {
  constructor(id, C, o) {
    this.id = id; Object.defineProperty(this, 'mat', { get: () => C.mat }); this.group = new Group(); this.open = 0; this.k = 0; this.pop = 0; this.p = 0; this.out = false; this.l = 0; this.tilt = 0.3; this.t = 0; this.half = [];
    const g = this.group, M = (l) => C.mesh(l), cov = o.cover;
    for (const s of [-1, 1]) { // board, pages, the picture on them; outside the sign of the tale between two golden bands, upright for whoever takes the book from the shelf (right) or sees it on the pile (left)
      const h = new Group(), turn = s > 0 ? 0 : Math.PI, line = (z) => C.cut(o.band, rect(0, 0, 1, 0.1), 0.004, at(s * 0.01, -0.0185, z, Math.PI / 2, 0, turn, BW - 0.02, 0.2, 1)); h.position.x = s * BT / 2; g.add(h); this.half.push(h);
      h.add(M([
        C.box(cov, 0.1, BW, 0.018, BH, at(s * BW / 2, -0.009, 0)), C.box(o.pages, 0.1, BW * 0.96, BT / 2, BH * 0.94, at(s * BW * 0.48, BT / 4, 0)),
        C.cut({ ox: o.art.ox + (s > 0 ? (0.6 + BT) * o.art.k : 0), oy: o.art.oy, k: o.art.k }, rect(0, 0, 0.6, BH * 0.93), 0.002, at(s < 0 ? -BW * 0.955 : 0.005, BT / 2 + 0.001, BH * 0.465, -Math.PI / 2)),
        C.cut(o.sign, rect(0, 0, 0.24, 0.24), 0.004, at(s * (BW / 2 - 0.21), -0.0185, s * -0.21, Math.PI / 2, 0, turn, 1.75)), line(-0.34), line(0.34)
      ]));
    }
    g.add(M([
      C.box(cov, 0.1, BT + 0.02, 0.02, BH, at(0, -0.01, 0)), C.cut(o.sign, rect(0, 0, 0.24, 0.24), 0.004, at(-0.07, -0.0215, -0.18, Math.PI / 2, 0, 0, 0.58)),
      C.cut(o.band, rect(0, 0, 1, 0.1), 0.004, at(-BT / 2, -0.0215, -0.32, Math.PI / 2, 0, 0, BT, 0.24, 1)), C.cut(o.band, rect(0, 0, 1, 0.1), 0.004, at(-BT / 2, -0.0215, 0.3, Math.PI / 2, 0, 0, BT, 0.24, 1))
    ]));
    // shut, all of it is one mesh
    const q = this.half.map((h, i) => h.children[0].geometry.clone().applyMatrix4(at(h.position.x, 0, 0, 0, 0, i ? Math.PI / 2 : -Math.PI / 2))); this.back = g.children[2]; q.push(this.back.geometry.clone()); this.shut = M(q); g.add(this.shut);
    this.gutter = M([C.cut({ ox: o.art.ox + 0.6 * o.art.k, oy: o.art.oy, k: o.art.k }, rect(-0.008, 0, BT + 0.016, BH * 0.93), 0.002, at(-BT / 2, BT / 2 - 0.0005, BH * 0.465, -Math.PI / 2))]); g.add(this.gutter); this.fig = new Group();
    this.fig.position.y = BT / 2; g.add(this.fig); this.halo = new Halo({ r: 1.0, color: '#ffd08a', power: 0 }); this.halo.mesh.renderOrder = 1; this.halo.group.position.set(0, 0.36, -0.42); g.add(this.halo.group); this.mv = {}; this.scene = o.scene;
    o.build(this.fig, this.mv, M); this.k1 = 0; this.update(0);
  }
  play(k) { this.k1 = k; }
  update(dt) {
    this.t += dt; this.p += (this.pop - this.p) * (1 - Math.exp(-dt * (this.pop ? 5 : 8))); this.k += ((this.p > 0.04 ? 1 : this.open) - this.k) * (1 - Math.exp(-dt * 6));          // (it does not shut before its paper lies flat)
    const a = (1 - this.k) * Math.PI / 2; this.half[0].rotation.z = -a; this.half[1].rotation.z = a; this.gutter.visible = this.k > 0.9; const shut = this.k < 0.004; this.shut.visible = shut;
    this.half[0].visible = this.half[1].visible = this.back.visible = !shut;
    const e = ease.outBack(clamp01(this.p)); this.fig.visible = this.p > 0.03; this.fig.rotation.x = lerp(-1.52, -this.tilt, e); this.fig.scale.set(1, Math.max(0.02, e), 1); this.halo.k.value = 0.2 * this.p; this.halo.group.visible = this.p > 0.01;
    this.l += ((this.out ? 1 : 0) - this.l) * (1 - Math.exp(-dt * 4)); if (this.l > 0.004) this.mat.emissiveIntensity = 0.5 * this.l; if (this.fig.visible) this.scene(this.mv, this.k1, this.t, dt, this);
  }
}
const over = (k, a, b) => smooth(clamp01((k - a) / (b - a)));          // a part of the way
export function popups(tier) {
  const C = new Cards(10, 7.2, tier.name === 'high' ? 150 : 110, 77); C.lit = true;
  const ink = '#241a30', plain = (x, y, c, c2) => C.area(x, y, 1, (p) => { p.fill(rect(0, 0, 0.3, 0.3), c); p.hatch(rect(0, 0, 0.3, 0.3), c2, 0.35, 0.02, 0.7); }),
    pages = C.area(0.1, 0.1, 1, (p) => { p.fill(rect(0, 0, 0.3, 0.3), '#fbf1da'); for (let i = 0; i < 12; i++) p.ink([[0, i * 0.025], [0.3, i * 0.025]], 0.004, '#d8c6a0', { close: false }); }),
    band = C.area(0.1, 0.5, 1, (p) => { p.fill(rect(0, 0, 1, 0.1), '#ffd76a'); });
  const spread = (ox, oy, f) => C.area(ox, oy, 1.5, (p, r) => { f(p, r); p.spray(0.675, 0.4, 0.09, '#24304a', 0.3); p.ink([[0.675, 0], [0.675, 0.76]], 0.007, '#6a5a5a', { close: false }); }),
    sign = (x, c, f) => C.area(x, 0.75, 2.2, (p) => { p.fill(rect(0, 0, 0.26, 0.26), c); f(p); }),
    wave = (y, a, ph) => [[-0.64, 0]].concat(Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [lerp(-0.64, 0.64, t), y + a * Math.abs(Math.sin(t * 13 + ph)) + 0.4 * a * Math.sin(t * 5)]; }), [[0.64, 0]]), out = [];

  // ── the mitten with a window ──
  const red = '#d9382f', mit = soft([[-0.2, 0.0], [-0.235, 0.22], [-0.2, 0.44], [-0.03, 0.58], [0.13, 0.46], [0.155, 0.27], [0.24, 0.37], [0.345, 0.39], [0.37, 0.27], [0.28, 0.14], [0.17, 0.06], [0.17, 0.0]], 5),
    aM = C.area(1.55 + 0.4, 4.55, 2.2, (p) => {
      const q = (e) => e.map((v) => [v[0] + 0.3, v[1] + 0.03]); p.fill(rect(0, 0, 0.75, 0.66), red); p.hatch(rect(0, 0, 0.75, 0.66), '#f26a55', 0.4, 0.02, 1.5);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
        const x = 0.09 + i * 0.075, y = 0.19 + j * 0.27; p.ink([[x - 0.02, y - 0.02], [x + 0.02, y + 0.02]], 0.011, '#fff4e0', { close: false }); p.ink([[x - 0.02, y + 0.02], [x + 0.02, y - 0.02]], 0.011, '#fff4e0', { close: false });
      }
      for (let j = 0; j < 3; j++) p.ink([[0, 0.145 + j * 0.2], [0.75, 0.145 + j * 0.2]], 0.008, '#fff4e0', { close: false }); p.fill(rect(0, 0, 0.75, 0.12), '#fff6e6');
      for (let i = 0; i < 20; i++) p.ink([[0.05 + i * 0.034, 0], [0.05 + i * 0.034, 0.12]], 0.007, '#e0b9a0', { close: false }); p.fill(rect(0.18, 0.24, 0.17, 0.17), '#6e2a22'); p.fill(rect(0.2, 0.26, 0.13, 0.13), '#ffe27a');
      p.ink(rect(0.19, 0.25, 0.15, 0.15), 0.014, '#fff6e6'); p.fill(arch(0.41, 0.0, 0.11, 0.15), '#7a4a2c'); p.ink(arch(0.41, 0.0, 0.11, 0.15), 0.01, ink); p.ink(q(mit), 0.016, ink);
    });
  const small = (x, y, w, h, f) => C.area(x, y, 2.6, (p) => { f(p, w, h); }),
    aMouse = small(3.95, 5.9, 0.2, 0.2, (p) => {
      p.fill(rect(0, 0, 0.22, 0.22), '#9d97a8'); p.fill(ring(0.04, 0.15, 0.022), '#f2b3bd'); p.fill(ring(0.15, 0.15, 0.022), '#f2b3bd'); p.fill(ring(0.065, 0.085, 0.011), ink); p.fill(ring(0.125, 0.085, 0.011), ink);
      p.fill(ring(0.095, 0.052, 0.011), '#e58a98');
    }),
    mouse = soft([[0.03, 0.0], [0.02, 0.07], [0.0, 0.14], [0.035, 0.18], [0.075, 0.13], [0.115, 0.13], [0.155, 0.18], [0.19, 0.14], [0.17, 0.07], [0.16, 0.0]], 4),
    aHare = small(4.6, 5.9, 0.2, 0.42, (p) => {
      p.fill(rect(0, 0, 0.24, 0.44), '#f6efe6'); p.ink([[0.07, 0.26], [0.06, 0.38]], 0.022, '#f2a9b4', { close: false }); p.ink([[0.15, 0.26], [0.17, 0.38]], 0.022, '#f2a9b4', { close: false }); p.fill(ring(0.075, 0.14, 0.012), ink);
      p.fill(ring(0.145, 0.14, 0.012), ink); p.fill(ring(0.11, 0.1, 0.012), '#e58a98'); p.spray(0.05, 0.1, 0.03, '#f5a5a5', 0.7); p.spray(0.17, 0.1, 0.03, '#f5a5a5', 0.7);
    }),
    hare = soft([[0.03, 0.0], [0.02, 0.12], [0.045, 0.21], [0.03, 0.34], [0.06, 0.42], [0.095, 0.32], [0.1, 0.22], [0.125, 0.22], [0.14, 0.33], [0.185, 0.41], [0.2, 0.32], [0.175, 0.21], [0.2, 0.12], [0.19, 0.0]], 4),
    aBird = small(
      5.25, 6.3, 0.2, 0.16,
      (p) => { p.fill(rect(0, 0, 0.24, 0.2), '#6a7fb8'); p.spray(0.05, 0.05, 0.075, '#f0573a', 1); p.spray(0.06, 0.07, 0.05, '#f0573a', 1); p.fill(ring(0.07, 0.115, 0.01), ink); p.fill([[0.0, 0.1], [0.035, 0.12], [0.035, 0.085]], '#ffc23a'); }
    ),
    bird = soft([[0.0, 0.1], [0.04, 0.14], [0.09, 0.145], [0.13, 0.1], [0.22, 0.12], [0.2, 0.06], [0.13, 0.02], [0.06, 0.02], [0.03, 0.06]], 4),
    aHog = small(5.25, 5.75, 0.24, 0.16, (p) => {
      p.fill(rect(0, 0, 0.28, 0.2), '#8a5a3a'); for (let i = 0; i < 26; i++) p.ink([[0.09 + (i % 7) * 0.026, 0.03 + Math.floor(i / 7) * 0.035], [0.105 + (i % 7) * 0.026, 0.065 + Math.floor(i / 7) * 0.035]], 0.007, '#3f2618', { close: false });
      p.fill(soft([[0.0, 0.03], [0.05, 0.085], [0.09, 0.08], [0.09, 0.0], [0.03, 0.0]]), '#e9c69a'); p.fill(ring(0.055, 0.055, 0.009), ink); p.fill(ring(0.008, 0.035, 0.011), ink);
    }),
    hog = [[0.0, 0.03], [0.05, 0.09], [0.08, 0.12], [0.1, 0.1], [0.12, 0.15], [0.145, 0.12], [0.17, 0.155], [0.19, 0.115], [0.225, 0.13], [0.23, 0.09], [0.265, 0.08], [0.25, 0.04], [0.26, 0.0], [0.03, 0.0]];
  const aFir = C.area(3.95, 4.5, 1.6, (p, r) => { p.fill(rect(0, 0, 0.9, 0.7), '#2f7a5a'); p.hatch(rect(0, 0, 0.9, 0.7), '#5aa67c', 0.4, 0.02, 1.2); for (let i = 0; i < 40; i++) p.spray(r() * 0.9, r() * 0.6, 0.03, '#ffffff', 0.7); }),
    fir = (h, w) => [[-w, 0], [-w * 0.45, h * 0.36], [-w * 0.72, h * 0.34], [-w * 0.3, h * 0.68], [-w * 0.46, h * 0.67], [0, h], [w * 0.46, h * 0.67], [w * 0.3, h * 0.68], [w * 0.72, h * 0.34], [w * 0.45, h * 0.36], [w, 0]].map((e) => [e[0] + 0.3, e[1]]),
    aSnow = C.area(5.6, 4.5, 1.6, (p) => { p.fill(rect(0, 0, 1.3, 0.3), '#f4f8ff'); for (let i = 0; i < 14; i++) p.spray(i * 0.1, 0.02, 0.12, '#a9c4f0', 0.6); });
  out.push(new PopUp('mitten', C, {
    cover: plain(1.2, 0.1, '#2f6fa8', '#6aa6da'), pages, band, sign: sign(1.3, '#2f6fa8', (p) => { p.fill(mit.map((e) => [e[0] * 0.36 + 0.105, e[1] * 0.36 + 0.02]), '#ff6a52'); }),
    art: spread(0.1, 1.35, (p, r) => {
      p.fill(rect(0, 0, 1.36, 0.78), '#e4eefc'); for (let i = 0; i < 30; i++) p.spray(r() * 1.36, r() * 0.78, 0.2, i % 2 ? '#ffffff' : '#b9d0f2', 0.5);
      for (let i = 0; i < 11; i++) { p.fill(ring(0.95 - i * 0.052, 0.12 + Math.sin(i * 0.6) * 0.05 + (i % 2) * 0.03, 0.013, 0.009), '#8fabdc'); }
    }),
    build(f, m, M) {
      f.add(M([
        C.cut(aFir, fir(0.5, 0.17), 0.012, at(-0.78, 0, -0.27)), C.cut(aFir, fir(0.64, 0.2), 0.012, at(-0.1, 0, -0.3)), C.cut(aFir, fir(0.42, 0.15), 0.012, at(0.17, 0, -0.24)),
        C.cut(aSnow, wave(0.06, 0.02, 1).map((e) => [e[0] + 0.64, e[1]]), 0.012, at(-0.64, 0, -0.16))
      ]));
      m.hare = M([C.cut(aHare, hare, 0.012, at(-0.11, 0, 0))]); m.hare.position.set(0.0, 0.2, -0.045); f.add(m.hare);
      m.mit = M([C.cut({ ox: aM.ox + 0.3 * 2.2, oy: aM.oy + 0.03 * 2.2, k: 2.2 }, mit, 0.03), C.box(plain(1.6, 0.1, '#6a5a70', '#9a8aa0'), 0.1, 0.05, 0.13, 0.03, at(-0.12, 0.58, 0.012))]); f.add(m.mit);
      m.win = new Mesh(new PlaneGeometry(0.128, 0.128), new MeshBasicMaterial({ color: 0xffc23a })); m.win.position.set(-0.035, 0.295, 0.0315); m.mit.add(m.win); m.mouse = M([C.cut(aMouse, mouse, 0.01, at(-0.095, 0, 0, 0, 0, 0, 0.62))]);
      m.mouse.position.set(0.0, 0.232, 0.036); m.mit.add(m.mouse); m.smoke = new Smoke({ at: V(-0.12, 0.65, 0.01), h: 0.55, w: 0.02, seed: 2, color: '#a9c4ff' }); f.add(m.smoke.group); m.bird = M([C.cut(aBird, bird, 0.01, at(-0.1, 0, 0, 0, 0, 0, 0.8))]);
      f.add(m.bird); m.hog = M([C.cut(aHog, hog, 0.012)]); f.add(m.hog); f.add(M([C.cut(aSnow, wave(0.035, 0.018, 0.2).map((e) => [e[0] + 0.64, e[1]]), 0.012, at(-0.64, 0, 0.17))])); m.glow = new Halo({ r: 0.3, color: '#ffc24a', power: 0 });
      m.glow.group.position.set(-0.035, 0.3, 0.06); m.mit.add(m.glow.group);
    },
    scene(m, k, t) {
      const w = over(k, 0.12, 0.24); m.mit.rotation.z = 0.03 * Math.sin(t * 1.4) + 0.07 * Math.sin(t * 13) * over(k, 0.05, 0.1) * (1 - over(k, 0.13, 0.22)); m.win.material.color.setRGB(lerp(0.12, 1.5, w), lerp(0.05, 0.95, w), lerp(0.05, 0.22, w));
      m.glow.k.value = 0.7 * w; m.mouse.scale.y = Math.max(0.01, ease.outBack(clamp01((k - 0.26) * 9))); m.mouse.rotation.z = 0.1 * Math.sin(t * 3); m.smoke.power.value = 1.5 * over(k, 0.4, 0.55);
      m.hare.position.y = lerp(0.16, 0.44, ease.outBack(clamp01((k - 0.52) * 7))) + 0.008 * Math.sin(t * 2.2); m.hare.rotation.z = -0.12 + 0.05 * Math.sin(t * 1.7); const b = clamp01((k - 0.68) * 7), e = smooth(b);
      m.bird.position.set(lerp(0.75, 0.3, e), lerp(0.75, 0.385, e) + 0.08 * Math.sin(Math.PI * b), 0.02); m.bird.rotation.z = 0.35 * Math.sin(t * 18) * (1 - e) + 0.05 * Math.sin(t * 2.6) * e; m.bird.visible = b > 0.01;
      m.hog.position.set(lerp(0.75, 0.2, over(k, 0.76, 0.96)), 0.03 + 0.008 * Math.abs(Math.sin(t * 8)) * (1 - over(k, 0.94, 0.97)), 0.12);
    }
  }));

  // ── the lighthouse who winked ──
  const aSea = (x, y, c, c2) => C.area(
    x, y, 1.6, (p) => { p.fill(rect(0, 0, 1.3, 0.24), c); p.hatch(rect(0, 0, 1.3, 0.24), c2, 0.5, 0.02, 0.1); p.ink(wave(0.09, 0.05, 0.4).slice(1, -1).map((e) => [e[0] + 0.64, e[1] - 0.012]), 0.012, '#f4fbff', { close: false }); }
  ),
    s1 = aSea(0.1, 2.75, '#2a6fa8', '#5aa0d8'), s2 = aSea(0.1, 3.2, '#3f8fc4', '#7fc0e8'), s3 = aSea(0.1, 3.65, '#5fb0d8', '#a8def4'), sea = wave(0.09, 0.05, 0.4).map((e) => [e[0] + 0.64, e[1]]);
  const tower = [[0.03, 0], [0.27, 0], [0.225, 0.5], [0.075, 0.5]],
    aTow = C.area(7.75, 4.5, 2.1, (p) => {
      p.fill(rect(0, 0, 0.3, 0.8), '#fff8ec'); for (let i = 0; i < 3; i++) p.fill([[0, 0.04 + i * 0.17], [0.3, 0.09 + i * 0.17], [0.3, 0.175 + i * 0.17], [0, 0.125 + i * 0.17]], '#db3f36'); p.fill(rect(0.05, 0.5, 0.2, 0.035), '#3a4a7a');
      p.fill(rect(0.075, 0.535, 0.15, 0.12), '#ffe9a0'); p.fill([[0.04, 0.655], [0.15, 0.78], [0.26, 0.655]], '#db3f36'); p.ink([[0.04, 0.655], [0.15, 0.78], [0.26, 0.655]], 0.012, ink);
      p.ink([[0.1, 0.4], [0.15, 0.375], [0.2, 0.4]], 0.014, ink, { close: false }); p.ink(tower, 0.013, ink); p.ink(rect(0.075, 0.535, 0.15, 0.12), 0.011, ink); p.fill(arch(0.15, 0, 0.07, 0.11), '#3a4a7a');
    }),
    lampS = [[0.03, 0], [0.27, 0], [0.225, 0.5], [0.25, 0.5], [0.25, 0.535], [0.225, 0.535], [0.225, 0.655], [0.26, 0.655], [0.15, 0.78], [0.04, 0.655], [0.075, 0.655], [0.075, 0.535], [0.05, 0.535], [0.05, 0.5], [0.075, 0.5]];
  const aBoat = C.area(8.6, 5.7, 2.2, (p) => {
    p.fill(rect(0, 0, 0.32, 0.3), '#fff8ec'); p.fill([[0, 0.1], [0.3, 0.1], [0.25, 0], [0.05, 0]], '#e0862c'); p.ink([[0, 0.1], [0.3, 0.1], [0.25, 0], [0.05, 0]], 0.01, ink); p.fill(rect(0.17, 0.1, 0.055, 0.1), '#db3f36');
    p.ink(rect(0.08, 0.1, 0.08, 0.055), 0.008, ink);
  }),
    boat = [[0, 0.1], [0.07, 0.1], [0.07, 0.165], [0.17, 0.165], [0.17, 0.215], [0.23, 0.215], [0.23, 0.1], [0.3, 0.1], [0.25, 0], [0.05, 0]],
    cloud = soft([[0.0, 0.05], [0.03, 0.12], [0.1, 0.13], [0.15, 0.21], [0.25, 0.2], [0.3, 0.13], [0.38, 0.12], [0.4, 0.05], [0.34, 0.0], [0.06, 0.0]], 5),
    aCl = C.area(
      8.6, 4.6, 2.2,
      (p) => { p.fill(rect(0, 0, 0.42, 0.24), '#ffffff'); p.ink(cloud, 0.012, '#7f97cf'); p.fill(ring(0.16, 0.085, 0.01), ink); p.fill(ring(0.25, 0.085, 0.01), ink); p.ink([[0.18, 0.055], [0.205, 0.045], [0.23, 0.055]], 0.009, ink, { close: false }); }
    );
  out.push(new PopUp('lighthouse', C, {
    cover: plain(2.0, 0.1, '#1f8a80', '#6accbd'), pages, band,
    sign: sign(1.95, '#1f8a80', (p) => {
      p.fill(tower.map((e) => [e[0] * 0.42 + 0.06, e[1] * 0.42 + 0.02]), '#fff8ec'); p.fill([[0.08, 0.235], [0.125, 0.255], [0.17, 0.235]], '#ff6a52'); p.ink([[0.17, 0.215], [0.24, 0.235]], 0.02, '#ffe27a', { close: false });
      p.ink([[0.08, 0.215], [0.01, 0.235]], 0.02, '#ffe27a', { close: false }); p.ink([[0.085, 0.1], [0.165, 0.12]], 0.03, '#ff6a52', { close: false });
    }),
    art: spread(2.15, 1.35, (p, r) => {
      p.fill(rect(0, 0, 1.36, 0.78), '#2f7ab4'); for (let i = 0; i < 26; i++) p.spray(r() * 1.36, r() * 0.78, 0.16, i % 2 ? '#5aa8d8' : '#1f5a94', 0.5);
      for (let i = 0; i < 12; i++) { const x = r() * 1.0, y = r() * 0.7; p.ink([[x, y], [x + 0.05, y + 0.02], [x + 0.1, y], [x + 0.15, y + 0.02]], 0.01, '#d8f2ff', { close: false }); }
    }),
    build(f, m, M) {
      m.a = M([C.cut(s1, sea, 0.012, at(-0.64, 0, -0.26))]); m.b = M([C.cut(s2, sea, 0.012, at(-0.64, -0.02, -0.04))]); m.c = M([C.cut(s3, sea, 0.012, at(-0.64, -0.045, 0.17))]); f.add(m.a, m.b, m.c); m.tow = M([C.cut(aTow, lampS, 0.03, at(-0.15, 0, 0))]);
      m.tow.position.set(-0.3, 0.06, -0.13); f.add(m.tow); m.lamp = new Mesh(new PlaneGeometry(0.13, 0.1), new MeshBasicMaterial({ color: 0xffe27a })); m.lamp.position.set(0, 0.595, 0.0315); m.tow.add(m.lamp);
      m.ha = new Halo({ r: 0.34, color: '#ffd45a', power: 0 }); m.ha.group.position.set(0, 0.595, 0.06); m.tow.add(m.ha.group); m.boat = M([C.cut(aBoat, boat, 0.012, at(-0.15, 0, 0))]); f.add(m.boat);
      m.cloud = new Mesh(C.cut(aCl, cloud, 0.014, at(-0.2, -0.1, 0)), paper({ map: C.mat.map, grain: 0.5, wrap: 0.5, rim: 0.2 })); m.cloud.castShadow = true; f.add(m.cloud); const w = new BufferGeometry();
      w.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1.15, 0.17, 0, 1.15, -0.17, 0], 3)); w.setAttribute('uv', new Float32BufferAttribute([0, 0.5, 1, 1, 1, 0], 2));
      m.ray = new Mesh(
        w,
        new ShaderMaterial(Object.assign(
          {
            side: DoubleSide, uniforms: { uP: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: 'uniform float uP; varying vec2 vU; void main() { float x = max(vU.x, 0.02), e = abs(vU.y - 0.5) / (0.5 * x); float a = smoothstep(1.0, 0.3, e) * pow(1.0 - vU.x, 0.8) * uP; gl_FragColor = vec4(vec3(1.0, 0.8, 0.36) * a, a * 0.12); }'
          },
          PREMUL
        ))
      );
      m.ray.position.set(-0.3, 0.655, -0.08); m.ray.renderOrder = 17; f.add(m.ray);
    },
    scene(m, k, t) {
      m.a.position.x = 0.05 * Math.sin(t * 0.9); m.b.position.x = 0.06 * Math.sin(t * 1.1 + 2); m.c.position.x = 0.07 * Math.sin(t * 1.0 + 4);
      const n = k * 3.0, blink = (a) => over(n, a, a + 0.06) * (1 - over(n, a + 0.16, a + 0.22)), wink = 1 - Math.max(blink(0.35), blink(1.05), blink(1.75), blink(2.2)), on = over(k, 0.0, 0.06), pw = on * wink;
      m.lamp.material.color.setRGB(lerp(0.16, 1.7, pw), lerp(0.09, 1.15, pw), lerp(0.05, 0.4, pw)); m.ha.k.value = 0.8 * pw; m.tow.rotation.z = -0.05 * (1 - wink) + 0.012 * Math.sin(t * 1.1); const aim = lerp(-0.42, 0.11, over(k, 0.3, 0.42));
      m.ray.rotation.z = aim + 0.05 * Math.sin(t * 0.8); m.ray.material.uniforms.uP.value = 1.1 * pw; const x = lerp(0.62, 0.16, over(k, 0.02, 0.95)); m.boat.position.set(x, 0.075 + 0.014 * Math.sin(t * 2.1), 0.07);
      m.boat.rotation.z = 0.08 * Math.sin(t * 1.7); const bl = over(k, 0.42, 0.62), near = over(k, 0.7, 0.98);
      m.cloud.position.set(lerp(0.36, -0.29, near) + 0.015 * Math.sin(t * 0.7), lerp(0.66, 0.93, near) + 0.012 * Math.sin(t * 1.3) + 0.05 * Math.sin(Math.PI * near), lerp(-0.1, -0.06, near));
      m.cloud.material.color.setRGB(1, lerp(1, 0.55, bl), lerp(1, 0.66, bl)); m.cloud.rotation.z = 0.05 * Math.sin(t * 1.6) * (1 + bl);
    }
  }));

  // ── the moon who could not fall asleep ──
  const aHill = C.area(2.35, 2.75, 1.6, (p, r) => {
    p.fill(rect(0, 0, 1.3, 0.3), '#3c7a5e'); for (let i = 0; i < 16; i++) p.spray(r() * 1.3, r() * 0.3, 0.13, i % 2 ? '#5aa07a' : '#2a5a56', 0.5);
    for (let i = 0; i < 40; i++) { const x = r() * 1.28, y = r() * 0.2; p.ink([[x, y], [x + 0.01, y + 0.035]], 0.008, '#9ad0a0', { close: false }); }
  }),
    aFence = C.area(2.35, 3.35, 1.6, (p) => { p.fill(rect(0, 0, 0.6, 0.3), '#fbf3e0'); p.hatch(rect(0, 0, 0.6, 0.3), '#d8c39a', 0.4, 0.015, 1.5); }),
    fence = [
      [0, 0], [0.03, 0], [0.03, 0.06], [0.11, 0.06], [0.11, 0], [0.14, 0], [0.14, 0.06], [0.22, 0.06], [0.22, 0], [0.25, 0], [0.25, 0.15], [0.235, 0.17], [0.22, 0.15], [0.22, 0.12], [0.14, 0.12], [0.14, 0.15], [0.125, 0.17], [0.11, 0.15], [0.11, 0.12],
      [0.03, 0.12], [0.03, 0.15], [0.015, 0.17], [0, 0.15]
    ];
  const aSh = C.area(3.5, 3.35, 2.4, (p) => {
    p.fill(rect(0, 0, 0.26, 0.2), '#fffaf0'); for (let i = 0; i < 12; i++) p.ink(ring(0.09 + (i % 4) * 0.035, 0.07 + Math.floor(i / 4) * 0.032, 0.016, 0.016, 8), 0.005, '#c9bfae'); p.fill(rect(0.075, 0, 0.022, 0.05), ink);
    p.fill(rect(0.155, 0, 0.022, 0.05), ink); p.fill(soft([[0.0, 0.08], [0.02, 0.125], [0.065, 0.12], [0.06, 0.06], [0.02, 0.05]]), '#3a2c3c'); p.fill(ring(0.034, 0.1, 0.007), '#ffffff');
  }),
    sheep = [
      [0.0, 0.08], [0.02, 0.13], [0.06, 0.135], [0.09, 0.165], [0.13, 0.155], [0.17, 0.165], [0.2, 0.135], [0.23, 0.12], [0.225, 0.075], [0.18, 0.045], [0.18, 0], [0.155, 0], [0.15, 0.045], [0.1, 0.045], [0.097, 0], [0.075, 0], [0.072, 0.05], [0.02, 0.05]
    ];
  const moonS = [[0.23, 0.56], [0.1, 0.52], [0.02, 0.38], [0.02, 0.22], [0.1, 0.08], [0.23, 0.01], [0.38, 0.04], [0.29, 0.1], [0.235, 0.18], [0.29, 0.22], [0.25, 0.26], [0.245, 0.33], [0.27, 0.44]],
    capS = [[0.08, 0.44], [0.12, 0.6], [0.24, 0.7], [0.38, 0.66], [0.47, 0.52], [0.44, 0.5], [0.36, 0.58], [0.3, 0.55], [0.29, 0.45]],
    aMo = C.area(4.35, 2.75, 1.9, (p) => {
      p.fill(rect(0, 0, 0.55, 0.75), '#ffe07a'); p.hatch(rect(0, 0, 0.55, 0.75), '#fff4c0', 0.5, 0.025, 0.9); p.spray(0.13, 0.24, 0.07, '#ff9a6a', 0.8); p.ink([[0.17, 0.155], [0.2, 0.14], [0.225, 0.15]], 0.013, ink, { close: false }); p.ink(moonS, 0.016, ink);
      p.fill(capS, '#d9382f'); for (const e of [[0.17, 0.55], [0.26, 0.62], [0.24, 0.52], [0.36, 0.62]]) p.fill(star(e[0], e[1], 0.026), '#fff6dc'); p.ink(capS, 0.014, ink); p.fill(rect(0.06, 0.42, 0.26, 0.05), '#fff6e6');
      p.ink(rect(0.06, 0.42, 0.26, 0.05), 0.011, ink);
    }),
    full = soft(moonS, 3), aStar = C.area(5.6, 3.0, 2, (p) => { p.fill(rect(0, 0, 0.3, 0.3), '#ffe890'); p.hatch(rect(0, 0, 0.3, 0.3), '#ffffff', 0.4, 0.02, 0.7); }), aDark = C.area(5.6, 3.7, 1, (p) => { p.fill(rect(0, 0, 0.3, 0.3), ink); }),
    aWh = C.area(6.0, 3.7, 1, (p) => { p.fill(rect(0, 0, 0.3, 0.3), '#ffffff'); });
  out.push(new PopUp('moon', C, {
    cover: plain(2.4, 0.1, '#6a479c', '#a386d0'), pages, band, sign: sign(2.6, '#6a479c', (p) => { p.fill(crescent(0.12, 0.13, 0.09), '#ffe07a'); p.fill(star(0.2, 0.2, 0.03), '#fff6dc'); }),
    art: spread(4.2, 1.35, (p, r) => {
      p.fill(rect(0, 0, 1.36, 0.78), '#2f5a64'); for (let i = 0; i < 28; i++) p.spray(r() * 1.36, r() * 0.78, 0.18, ['#4a8a70', '#24405e', '#3f6f7a'][i % 3], 0.5);
      for (let i = 0; i < 60; i++) { const x = r() * 1.2, y = r() * 0.7; p.ink([[x, y], [x + 0.008, y + 0.04]], 0.009, '#8fc8a0', { close: false }); }
    }),
    build(f, m, M) {
      const th = (x, y0, y1, z) => C.box(aDark, 0.1, 0.004, y1 - y0, 0.004, at(x, (y0 + y1) / 2, z));
      f.add(M([C.cut(aHill, wave(0.16, 0.05, 2).map((e) => [e[0] + 0.64, e[1]]), 0.012, at(-0.64, 0, -0.28)), C.cut(aHill, wave(0.05, 0.02, 0).map((e) => [e[0] + 0.64, e[1]]), 0.012, at(-0.64, 0, 0.18)), C.cut(aFence, fence, 0.012, at(0.12, 0.04, 0.05))]));
      m.stars = [[-0.52, 0.62, 0.05], [0.28, 0.78, 0.06], [0.5, 0.56, 0.045]].map(([x, y, q]) => { const s = M([C.cut(aStar, star(0.15, 0.15, q), 0.01, at(-0.15, -0.15, 0)), th(0, q * 0.8, 0.5, 0.004)]); s.position.set(x, y, -0.2); f.add(s); return s; });
      m.moon = new Group(); m.moon.position.set(-0.14, 1.28, -0.12); f.add(m.moon);
      m.moon.add(
        M([C.cut(aMo, full, 0.026, at(-0.22, -1.02, 0, 0, 0, 0, 0.92)), C.cut(aMo, soft(capS, 3), 0.034, at(-0.22, -1.02, 0, 0, 0, 0, 0.92)), C.cut(aMo, rect(0.06, 0.42, 0.26, 0.05), 0.042, at(-0.22, -1.02, 0, 0, 0, 0, 0.92)), th(0, -0.4, 0.1, 0.01)])
      );
      m.eye = new Group(); m.eye.position.set(-0.055, -0.725, 0.028); m.eye.add(M([C.cut(aWh, ring(0.15, 0.15, 0.036, 0.042), 0.006, at(-0.15, -0.15, 0))])); m.pup = M([C.cut(aDark, ring(0.15, 0.15, 0.018, 0.022), 0.006, at(-0.15, -0.15, 0.005))]);
      m.eye.add(m.pup);
      m.lid = M([C.cut(
        aDark,
        Array.from(
          { length: 9 }, (_, i) => [0.15 + 0.04 * Math.cos(Math.PI + i / 8 * Math.PI), 0.15 + 0.026 * Math.sin(Math.PI + i / 8 * Math.PI)]
        ).concat(Array.from({ length: 9 }, (_, i) => [0.15 + 0.04 * Math.cos(-i / 8 * Math.PI), 0.15 + 0.016 * Math.sin(-i / 8 * Math.PI)])),
        0.006, at(-0.15, -0.15, 0)
      )]);
      m.lid.position.copy(m.eye.position); m.moon.add(m.eye, m.lid); m.maw = M([C.cut(aDark, ring(0.15, 0.15, 0.03, 0.034), 0.004, at(-0.15, -0.15, 0))]); m.maw.position.set(-0.035, -0.875, 0.03); m.moon.add(m.maw);
      m.sheep = [0, 1, 2].map(() => { const s = M([C.cut(aSh, sheep, 0.014, at(-0.12, 0, 0))]); f.add(s); return s; });
    },
    scene(m, k, t) {
      m.moon.rotation.z = 0.05 * Math.sin(t * 1.1); const sl = over(k, 0.78, 0.92), ya = over(k, 0.62, 0.7) * (1 - over(k, 0.76, 0.82)); m.eye.scale.y = Math.max(0.03, (1 - sl) * (1 - 0.75 * ya) * (Math.sin(t * 0.9) > 0.985 ? 0.1 : 1));
      m.eye.visible = sl < 0.97; m.lid.visible = sl >= 0.9; m.maw.scale.setScalar(Math.max(0.01, ya)); m.maw.visible = ya > 0.03; m.pup.position.x = 0.012 * Math.sin(t * 1.3); m.stars.forEach((s, i) => { s.rotation.z = 0.12 * Math.sin(t * 1.2 + i * 2); });
      m.sheep.forEach((s, i) => {
        const u = clamp01((k - 0.05 - i * 0.17) / 0.34), x = lerp(0.72, -0.42 + i * 0.22, u), j = clamp01((0.38 - x) / 0.32), up = Math.sin(Math.PI * j) * 0.24, hop = 0.02 * Math.abs(Math.sin(t * 9 + i)) * (u > 0 && u < 1 ? 1 : 0);
        s.position.set(x, 0.05 + up + (j <= 0 || j >= 1 ? hop : 0), 0.075 - i * 0.02); s.rotation.z = (j > 0 && j < 1 ? (j - 0.5) * 0.7 : 0) + 0.03 * Math.sin(t * 2 + i); s.visible = u > 0;
      });
    }
  }));
  return { C, list: out };
}
