// Magic cats — everything in the child's room that was painted flat and cut out: the frame of Inese's window, the ends of the bed, the door, the toy chest's
// front, the back of the bookshelf, a child's drawings, the raincoat, the cuckoo's house, the rocking horse, the mobile, and the two houses
// of the book's cover as a toy. All of it lies on one painted sheet (`Cards`), so what stands still is one mesh.

import { Matrix4, BoxGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3 } from '../../vendor/three.min.js';
import { rect, arch, outline, at, tint } from '../world/kit.js';
import { Cards, V, soft, ring, star, heart, crescent, spiral } from './bedroom-craft.js';
import { TAU } from '../util.js';

const INK = '#241a30', OPEN = { close: false }, HAND = { close: false, wobble: 0.014 };
const PENCIL = '#4a5c9c';                                     // her frame is a line of slate-blue crayon
const rays = (x, y, a, b, n, f) => { for (let i = 0; i < n; i++) { const c = Math.cos(i / n * TAU), s = Math.sin(i / n * TAU); f([[x + c * a, y + s * a], [x + c * b, y + s * b]]); } };

// o: {px, onW, onC: places on the window wall and on the bed, back: where the gable wall stands, win, flame, bed (sets/bedroom.js)}
// → {still: a mesh, horse: a mesh that rocks about its own feet, mobile: a mesh that turns about its hook}
export function pictures(o) {
  const C = new Cards(12, 7.6, o.px, 31), { onW, onC, back, win, flame, bed } = o, wall = (x, y, z, rz, k) => at(x, y, back + (z || 0), 0, 0, rz || 0, k || 1);
  // a wash of one colour with crayon over it, the ground of nearly everything here
  const ground = (p, r, w, h, c, chalk, spots, ang) => {
    p.fill(rect(0, 0, w, h), c); if (spots) for (let i = 0; i < spots; i++) p.spray(r() * w, r() * h, 0.12 + 0.2 * Math.min(w, h), tint(c, i % 2 ? 0.1 : -0.1), 0.45); if (chalk) p.hatch(rect(0, 0, w, h), chalk, 0.25, 0.035, ang || 0.8);
  };

  // ── the window ── cream card and slate-blue crayon, a double line that runs past its corners, a wash of blue along the inside; and the sill, sprayed
  // blue, with a yellow glow under the candle that is as much paint as light
  const frame = C.area(0.15, 4.95, 1, (p) => {
    p.fill(rect(0, 0, 2.5, 2.6), '#fcf6e8'); for (let i = 0; i < 26; i++) { const t = i / 25; for (const x of [0.13, 2.27]) p.spray(x, t * 2.5, 0.16, '#a9b8ea', 0.4); p.spray(t * 2.4, 2.42, 0.16, '#a9b8ea', 0.4); }
    for (const d of [0.05, 0.1]) { p.ink([[0.195 - d, 0], [0.195 - d, 2.56]], 0.02, PENCIL, HAND); p.ink([[2.205 + d, 0], [2.205 + d, 2.58]], 0.02, PENCIL, HAND); p.ink([[0, 2.35 + d], [2.4, 2.36 + d]], 0.02, PENCIL, HAND); }
  });
  C.add(frame, outline([[0, 0], [0.15, 0], [0.15, 2.36], [2.25, 2.36], [2.25, 0], [2.4, 0], [2.4, 2.53], [0, 2.53]], { jitter: 0.012 }), 0.05, onW(-1.2, win.y0 - 0.11, 0));
  const sill = C.area(2.75, 6.55, 1, (p, r) => {
    p.fill(rect(0, 0, 2.66, 0.9), '#f4f6ff'); for (let i = 0; i < 40; i++) p.spray(r() * 2.6, r() * 0.9, 0.2, '#8ea4e8', 0.28); for (let i = 0; i < 16; i++) p.spray(1.31 + flame.x + (r() - 0.5) * 0.5, 0.33 + (r() - 0.5) * 0.3, 0.26, '#ffd23a', 0.4);
    p.ink([[0.02, 0.05], [2.6, 0.06]], 0.02, PENCIL, OPEN); p.ink([[0.02, 0.8], [2.6, 0.79]], 0.014, PENCIL, OPEN);
  });
  C.add(sill, rect(0, 0, 2.62, 0.84), 0.012, onW(-1.31, win.y0 - 0.011, 0.49, -Math.PI / 2));

  // ── the bed ── at its head a moon who has gone to sleep already, at its foot hearts
  const moon = crescent(0.58, 0.62, 0.27),
    head = C.area(0.15, 3.35, 1.3, (p, r) => {
      ground(p, r, 1.3, 1.2, '#7fb0dd', '#dcecfb', 12); p.fill(moon, '#ffe488'); p.ink(moon, 0.022, INK); p.ink([[0.38, 0.66], [0.42, 0.63], [0.47, 0.64]], 0.018, INK, OPEN);
      for (const e of [[0.98, 0.86, 0.075], [0.22, 0.3, 0.06], [0.92, 0.3, 0.05], [0.24, 0.92, 0.05]]) p.fill(star(...e), '#fff4c8');
    });
  C.add(head, [[0, 0], [1.14, 0], [1.14, 0.7], [1.02, 0.84], [0.84, 0.95], [0.57, 1.02], [0.3, 0.95], [0.12, 0.84], [0, 0.7]], 0.05, onC(bed.x + bed.len + 0.02, 0.42, bed.z - 0.57, 0, -Math.PI / 2));
  const foot = C.area(
    1.8, 3.35, 1.3, (p, r) => { ground(p, r, 1.3, 0.7, '#7fb0dd', '#dcecfb', 0); for (let i = 0; i < 4; i++) p.fill(heart(0.18 + i * 0.26, 0.24, 0.085), i % 2 ? '#fff4e0' : '#e8604f'); p.ink([[0.02, 0.06], [1.12, 0.06]], 0.02, '#f6eedd', OPEN); }
  );
  C.add(foot, [[0, 0], [1.14, 0], [1.14, 0.3], [0.86, 0.43], [0.57, 0.47], [0.28, 0.43], [0, 0.3]], 0.05, onC(bed.x + 0.02, 0.42, bed.z - 0.57, 0, -Math.PI / 2));

  // ── the door, not quite shut, and its frame ──
  const door = C.area(3.45, 3.2, 1.12, (p, r) => {
    ground(p, r, 1, 2.3, '#5f97c9', '#cfe4f7', 14, 1.5); for (const e of [[0.12, 0.16, 0.3, 0.72], [0.52, 0.16, 0.3, 0.72], [0.12, 1.06, 0.3, 0.92], [0.52, 1.06, 0.3, 0.92]]) { p.fill(rect(...e), '#6ea6d6'); p.ink(rect(...e), 0.022, INK); }
    p.fill(ring(0.86, 1.0, 0.035), '#f6c64c'); p.ink(ring(0.86, 1.0, 0.035), 0.014, INK); p.ink(rect(0.02, 0.02, 0.9, 2.12), 0.03, INK);
  });
  C.add(door, rect(0, 0, 0.94, 2.16), 0.05, at(3.16, 0.02, back + 0.05, 0, -0.1));
  const lath = C.area(5.55, 6.75, 1, (p) => { p.fill(rect(0, 0, 2.6, 0.7), '#fcf6e8'); p.hatch(rect(0, 0, 2.6, 0.7), '#efdcb8', 0.4, 0.03, 0.05); for (const y of [0.04, 0.12]) p.ink([[0, y], [2.5, y]], 0.018, PENCIL, OPEN); });
  for (const x of [3.0, 4.1]) C.add(lath, rect(0, 0, 2.3, 0.14), 0.07, wall(x + 0.14, 0, 0, Math.PI / 2)); C.add(lath, rect(0, 0, 1.3, 0.16), 0.08, wall(2.97, 2.22));

  // ── the front of the toy chest: a sun that has nothing against bedtime ──
  const chest = C.area(5.5, 5.95, 1.15, (p, r) => {
    ground(p, r, 1.52, 0.52, '#57a6ad', '#c8ece4', 9, 0.4); p.ink(rect(0.03, 0.03, 1.46, 0.45), 0.026, INK); p.fill(ring(0.76, 0.26, 0.15), '#ffe28a'); p.ink(ring(0.76, 0.26, 0.15), 0.02, INK);
    rays(0.76, 0.26, 0.18, 0.225, 9, (l) => p.ink(l, 0.02, '#ffe28a', OPEN)); p.ink([[0.7, 0.28], [0.72, 0.29]], 0.024, INK, OPEN); p.ink([[0.8, 0.29], [0.82, 0.28]], 0.024, INK, OPEN); p.ink([[0.7, 0.21], [0.76, 0.185], [0.82, 0.21]], 0.016, INK, OPEN);
    for (const x of [0.28, 1.24]) p.fill(star(x, 0.26, 0.09), '#fff6d8');
  });
  C.add(chest, rect(0, 0, 1.52, 0.5), 0.012, onW(-0.74, 0.02, 0.62));

  // ── the back of the bookshelf: where a book has stood for years the wood has kept its colour ──
  const shelf = C.area(7.4, 5.95, 1.1, (p, r) => {
    p.fill(rect(0, 0, 1.7, 0.64), '#a9713f'); p.hatch(rect(0, 0, 1.7, 0.64), '#c98f57', 0.45, 0.03, 0.03); let x = 0.05; while (x < 1.25) { const w = 0.08 + r() * 0.06, h = 0.36 + r() * 0.16; p.fill(rect(x, 0, w, h), '#8a5630'); x += w + 0.012; }
    p.ink([[0, 0.62], [1.7, 0.62]], 0.03, '#5e3820', OPEN);
  });
  C.add(shelf, rect(0, 0, 1.68, 0.62), 0.02, wall(0.31, 2.41, 0.005));

  // ── a child's drawings ── a fish with a spiral for an eye, the red cottage, the tree with hearts; a cat with his bundle, and the three of us
  const drawing = (x, y, m, f) => C.add(C.area(x, y, 2.2, (p) => { p.fill(rect(0, 0, 0.62, 0.48), '#fffdf4'); f(p); }), rect(0, 0, 0.58, 0.44), 0.012, m);
  drawing(9.4, 6.4, wall(2.42, 1.98, 0.012, 0.05), (p) => {
    const q = (e) => [e[0] * 0.24 + 0.3, e[1] * 0.24 + 0.22]; for (let i = 0; i < 5; i++) p.spray(0.1 + i * 0.1, 0.2, 0.14, '#7fb6ec', 0.5);
    p.ink([[0.42, -0.34], [-0.2, -0.5], [-0.62, -0.34], [-0.92, 0], [-0.84, 0.32], [-0.5, 0.56], [-0.05, 0.62], [0.46, 0.36], [0.88, 0.6], [0.8, 0.1], [0.9, -0.4]].map(q), 0.02, '#2f62b8'); p.ink(spiral(-0.56, 0.08, 0.2, 2.4).map(q), 0.013, '#e0603c', OPEN);
  });
  drawing(10.8, 6.4, wall(2.36, 2.56, 0.012, -0.06), (p) => {
    const house = rect(0.14, 0.06, 0.3, 0.17), roof = [[0.08, 0.22], [0.29, 0.36], [0.5, 0.22]]; p.fill(house, '#d6493c'); p.fill(roof, '#f0913c'); p.fill(rect(0.24, 0.1, 0.1, 0.09), '#ffe27a'); p.ink(house, 0.012, INK); p.ink(roof, 0.012, INK);
    p.ink([[0.42, 0.3], [0.45, 0.36], [0.41, 0.4], [0.47, 0.43]], 0.01, '#6a8fd6', OPEN); p.ink([[0, 0.05], [0.58, 0.05]], 0.025, '#5fae4a', OPEN); p.fill(ring(0.08, 0.37, 0.045), '#ffd23a');
  });
  drawing(9.4, 5.25, wall(2.98, 2.62, 0.012, 0.09, 0.8), (p) => {
    p.fill(ring(0.29, 0.28, 0.16, 0.13), '#4fae55'); p.ink([[0.27, 0.02], [0.28, 0.2]], 0.04, '#9a6238', OPEN); for (const e of [[0.2, 0.3], [0.3, 0.24], [0.38, 0.32], [0.29, 0.36]]) p.fill(heart(e[0], e[1], 0.034), '#e23a3a');
    p.ink([[0, 0.03], [0.58, 0.03]], 0.025, '#7cc24a', OPEN);
  });
  drawing(10.8, 5.25, onW(-2.12, 1.5, 0.012, 0, 0, -0.07, 0.95), (p) => {
    const c = '#9aa4cc'; p.fill(soft([[0.14, 0.05], [0.12, 0.2], [0.2, 0.24], [0.33, 0.22], [0.36, 0.05]]), c); p.fill(ring(0.38, 0.29, 0.085, 0.075), c); p.fill([[0.32, 0.33], [0.33, 0.42], [0.38, 0.36]], c);
    p.fill([[0.39, 0.36], [0.44, 0.42], [0.45, 0.32]], c); p.ink([[0.13, 0.1], [0.06, 0.2], [0.08, 0.34]], 0.03, c, OPEN); for (const x of [0.35, 0.41]) p.fill(ring(x, 0.3, 0.012), INK); p.fill(ring(0.5, 0.19, 0.055), '#ffd76a');
    p.ink(ring(0.5, 0.19, 0.055), 0.01, '#e0862c');
  });
  drawing(9.4, 4.1, onW(-1.98, 2.16, 0.012, 0, 0, 0.06, 0.8), (p) => {
    const one = (x, h, c, hair) => {
      const y = h * 0.62; p.ink([[x, 0.06], [x, y]], 0.055, c, OPEN); p.fill(ring(x, y + 0.06, 0.05), '#ffd9bf'); p.ink([[x - 0.05, y + 0.09], [x, y + 0.115], [x + 0.05, y + 0.09]], 0.026, hair, OPEN);
      p.ink([[x - 0.1, h * 0.36], [x, h * 0.46], [x + 0.1, h * 0.36]], 0.018, c, OPEN);
    };
    one(0.13, 0.46, '#3f7f78', '#5f3f2c'); one(0.44, 0.44, '#b8476a', '#7a4128'); one(0.29, 0.26, '#3f86cf', '#ef7426'); p.fill(ring(0.29, 0.4, 0.04), '#ffd23a');
  });

  // ── on their hooks a raincoat and a scarf ──
  const coat = C.area(7.4, 2.3, 1.7, (p, r) => {
    ground(p, r, 0.72, 0.95, '#f6c22e', '#fff0a0', 12, 1.4); p.ink([[0.36, 0.05], [0.36, 0.72]], 0.016, INK, OPEN); for (let i = 0; i < 4; i++) p.fill(ring(0.4, 0.16 + i * 0.15, 0.022), '#c9473c'); p.ink([[0.1, 0.3], [0.26, 0.28]], 0.016, INK, OPEN);
    p.ink([[0.46, 0.28], [0.6, 0.3]], 0.016, INK, OPEN);
  }),
    scarf = C.area(8.8, 2.3, 1.7, (p) => { for (let i = 0; i < 8; i++) p.fill(rect(0, i * 0.11, 0.18, 0.11), i % 2 ? '#fff4e0' : '#d8483c'); });
  C.add(
    coat, soft([[0.13, 0.02], [0.59, 0.02], [0.55, 0.44], [0.68, 0.3], [0.71, 0.4], [0.55, 0.68], [0.43, 0.76], [0.45, 0.88], [0.36, 0.94], [0.27, 0.88], [0.29, 0.76], [0.17, 0.68], [0.01, 0.4], [0.04, 0.3], [0.17, 0.44]], 4), 0.07, onW(-3.12, 1.35, 0.05)
  );
  C.add(scarf, [[0.02, 0], [0.13, 0], [0.15, 0.76], [0.04, 0.8]], 0.05, onW(-2.42, 1.42, 0.05, 0, 0, 0.04));

  // ── the pink house and the blue one from the cover, to play with ── lit windows are lit there too
  const toyHouse = (x, y, k, shape, h, colour, roof, wins, t, m) => {
    const w = shape[1][0], top = Math.max(...shape.map((e) => e[1]));
    C.add(
      C.area(x, y, k, (p, r) => {
        ground(p, r, w, h, colour, null, 10); p.fill(rect(0, h, w, top - h), roof);
        for (const [a, b, lit] of wins) { const e = arch(a, b, 0.13, 0.17, { round: 0.8, n: 7 }); p.fill(e, lit ? '#ffe44a' : '#4a2038'); p.ink(e, 0.014, INK); if (lit) p.spray(a + 0.05, b - 0.03, 0.06, '#ffd23a', 0.8); }
        p.ink([[0.01, h], [w - 0.01, h]], 0.02, INK, OPEN); p.ink(shape, 0.02, INK);
      }),
      shape, t, m
    );
  };
  toyHouse(
    8.4, 3.85, 1.55, [[0, 0], [0.56, 0], [0.56, 0.82], [0.28, 1.04], [0, 0.82]], 0.82, '#f3a9cf', '#f9cfe2', [[0.15, 0.14, 0], [0.41, 0.14, 1], [0.15, 0.37, 0], [0.41, 0.37, 0], [0.15, 0.6, 0], [0.41, 0.6, 1]], 0.3, at(4.98, 0.36, back + 0.12, 0, -0.12)
  );
  toyHouse(6.7, 3.3, 1.35, [[0, 0], [0.62, 0], [0.62, 0.64], [0.52, 0.84], [0.08, 0.84], [0, 0.64]], 0.64, '#7ba4e6', '#f4f6ff', [[0.16, 0.1, 0], [0.46, 0.1, 0], [0.16, 0.38, 0], [0.46, 0.38, 1]], 0.32, at(4.36, 0.36, back + 0.2, 0, 0.1));

  // ── wooden blocks ── star, moon, heart, spiral
  const block = (i, c, f, m) => C.still.push(C.box(C.area(3.3, 0.2 + i * 0.75, 2.3, (p, r) => { ground(p, r, 0.3, 0.3, c, '#ffffff', 0); f(p); p.ink(rect(0.015, 0.015, 0.27, 0.27), 0.016, INK); }), 0.3, 0.21, 0.21, 0.21, m));
  block(0, '#e4574a', (p) => p.fill(star(0.15, 0.15, 0.1), '#fff6dc'), at(-1.72, 0.105, 1.05, 0, 0.3)); block(1, '#4f8bd0', (p) => p.fill(crescent(0.15, 0.15, 0.09), '#fff0b8'), at(-1.5, 0.105, 1.18, 0, -0.2));
  block(2, '#f2b740', (p) => p.fill(heart(0.15, 0.15, 0.1), '#d8433a'), at(-1.62, 0.315, 1.12, 0, 0.6)); block(3, '#66ad63', (p) => p.ink(spiral(0.15, 0.15, 0.1, 2.4), 0.022, '#fff6dc', OPEN), at(-1.24, 0.105, 0.98, 0, 0.9));

  // ── the cuckoo's house ──
  const clock = C.area(5.55, 3.3, 2, (p) => {
    p.fill(rect(0, 0, 0.6, 0.8), '#b0603a'); p.hatch(rect(0, 0, 0.6, 0.8), '#d08a55', 0.4, 0.03, 1.5); p.fill([[0, 0.44], [0.27, 0.72], [0.54, 0.44], [0.54, 0.52], [0.27, 0.8], [0, 0.52]], '#5f9a58'); p.fill(ring(0.27, 0.24, 0.155), '#fff8e6');
    p.ink(ring(0.27, 0.24, 0.155), 0.02, INK); rays(0.27, 0.24, 0.13, 0.108, 12, (l) => p.ink(l, 0.01, INK, OPEN)); p.ink([[0.27, 0.24], [0.2, 0.3]], 0.018, INK, OPEN); p.ink([[0.27, 0.24], [0.29, 0.35]], 0.012, INK, OPEN);
    p.fill(arch(0.27, 0.46, 0.13, 0.15), '#4a2a1c'); p.ink(arch(0.27, 0.46, 0.13, 0.15), 0.014, INK);
  });
  C.add(clock, [[0.04, 0], [0.5, 0], [0.5, 0.44], [0.54, 0.44], [0.54, 0.52], [0.27, 0.78], [0, 0.52], [0, 0.44], [0.04, 0.44]], 0.12, wall(-0.36, 2.35));

  // ── the rocking horse ── a dappled card between two blue rockers
  const horse = soft(
    [
      [1.0, 0.8], [0.97, 0.71], [0.87, 0.71], [0.8, 0.64], [0.8, 0.48], [0.82, 0.32], [0.93, 0.13], [0.83, 0.1], [0.69, 0.3], [0.5, 0.33], [0.36, 0.29], [0.27, 0.1], [0.16, 0.12], [0.18, 0.36], [0.14, 0.54], [0.24, 0.65], [0.42, 0.62], [0.58, 0.67],
      [0.66, 0.86], [0.77, 1.0], [0.85, 1.09], [0.9, 0.98], [0.98, 0.9]
    ],
    4
  ),
    arc = (y) => Array.from({ length: 15 }, (_, i) => [i / 14 * 1.14, y + 0.2 * Math.pow(i / 7 - 1, 2)]), rocker = arc(0).concat(arc(0.075).reverse());
  const hide = C.area(0.2, 0.2, 1.75, (p, r) => {
    p.fill(rect(0, 0, 1.2, 1.2), '#f6ead6'); for (let i = 0; i < 16; i++) p.spray(0.15 + r() * 0.8, 0.2 + r() * 0.7, 0.07 + r() * 0.05, '#c9a9b8', 0.7); p.fill([[0.36, 0.7], [0.6, 0.72], [0.58, 0.42], [0.38, 0.42]], '#d8483c');
    p.ink([[0.36, 0.44], [0.6, 0.44]], 0.02, '#ffd76a', OPEN); for (let i = 0; i < 9; i++) p.ink([[0.83 - i * 0.032, 1.06 - i * 0.05], [0.74 - i * 0.03, 0.98 - i * 0.055], [0.72 - i * 0.022, 0.9 - i * 0.05]], 0.03, i % 2 ? '#e8833a' : '#f2a24a', OPEN);
    p.fill(ring(0.88, 0.88, 0.018), INK); p.ink([[0.95, 0.74], [0.91, 0.755]], 0.012, INK, OPEN); p.ink([[0.98, 0.84], [0.8, 0.7]], 0.018, '#4f86cf', OPEN); p.ink(horse, 0.026, INK);
  }),
    blue = C.area(0.2, 2.4, 1.75, (p, r) => ground(p, r, 1.3, 0.35, '#4f86cf', '#a9cdf0', 0, 0.2));
  const steed = [C.cut(hide, horse, 0.07, at(-0.57, 0.03, -0.035))].concat([-0.15, 0.11].map((z) => C.cut(blue, rocker, 0.04, at(-0.57, 0, z))));

  // ── the mobile over the bed ── a moon, three stars and a ship on threads from a hoop; its hook is a bent rod in the wall
  const ship = [[0.86, 0.12], [1.02, 0.12], [1.02, 0.38], [1.18, 0.14], [1.2, 0.12], [1.12, 0.02], [0.94, 0.02]],
    paint = C.area(5.0, 0.2, 2.2, (p) => {
      p.fill(rect(0, 0, 1.55, 0.42), '#ffe08a'); p.hatch(rect(0, 0, 0.8, 0.42), '#fff6d0', 0.5, 0.03, 0.8); p.fill(rect(0.8, 0, 0.75, 0.42), '#7fb6ec'); p.fill([[0.86, 0.12], [1.2, 0.12], [1.12, 0.02], [0.94, 0.02]], '#d8483c');
      p.fill([[1.02, 0.14], [1.02, 0.38], [1.18, 0.14]], '#fff8e8');
    }),
    thread = (x, z, y, l) => C.plain(new BoxGeometry(0.006, l, 0.006), at(x, y - l / 2, z));
  const mobile = [C.plain(new TorusGeometry(0.42, 0.014, 6, 40), at(0, 0, 0, Math.PI / 2)), thread(0, 0, 0.5, 0.5)];
  [[0.62, crescent(0.2, 0.2, 0.17), 0], [0.42, star(0.55, 0.2, 0.12), 0.7], [0.7, ship, 0.3], [0.36, star(0.55, 0.2, 0.1), 1.8], [0.56, star(0.55, 0.2, 0.09, 6), 2.4]].forEach(([l, shape, turn], i) => {
    const a = i / 5 * TAU, x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42, cx = shape.reduce((m, e) => m + e[0], 0) / shape.length, top = Math.max(...shape.map((e) => e[1]));
    mobile.push(thread(x, z, 0, l), C.cut(paint, shape, 0.02, new Matrix4().multiplyMatrices(at(x, -l, z, 0, turn + a), at(-cx, 0.015 - top, -0.01))));
  });
  C.still.push(C.plain(new TubeGeometry(new CatmullRomCurve3([V(2.28, 3.6, back), V(2.28, 3.95, back + 0.3), V(2.28, 4.06, back + 0.75), V(2.28, 3.92, back + 1.15)]), 14, 0.025, 7)));
  return { still: C.mesh(C.still), horse: C.mesh(steed), mobile: C.mesh(mobile) };
}
