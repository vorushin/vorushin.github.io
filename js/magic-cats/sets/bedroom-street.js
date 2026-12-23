// Magic cats — what one sees from the child's window: the houses across the street, a treetop road that begins outside the window sill, and in five lit
// windows five ways of putting somebody to bed, acted by paper silhouettes.

import { Group, Mesh, PlaneGeometry, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, SphereGeometry, Vector3, mergeGeometries } from '../../vendor/three.min.js';
import { paper } from '../engine/shade.js';
import { Pen, rect, outline, cut, tinted, hex, picture, EDGE } from '../world/kit.js';
import { lampPost } from '../world/props.js';
import { Halo } from '../world/fx.js';
import { House } from '../world/house.js';
import { Tree } from '../world/tree.js';
import { horizon } from '../world/ground.js';
import { soft, star, crescent } from './bedroom-craft.js';
import { rng, TAU, clamp01, smooth } from '../util.js';

// ── who is being put to bed across the street ── paper silhouettes in lit windows, as in a shadow theatre: in every window something stands still and
// something moves (rocks, bobs, is thrown up and caught). Drawn on one sheet: five windows wide, still parts above, moving parts below
export function silhouettes(px) {
  const n = px || 300, c = document.createElement('canvas'); c.width = n * 5; c.height = n * 2; const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#2c1238'; x.lineCap = x.lineJoin = 'round';
  const cell = (i, j, f) => { x.save(); x.beginPath(); x.rect(i * n, j * n, n, n); x.clip(); x.translate((i + 0.5) * n, (j + 0.5) * n); x.scale(n / 2.08, -n / 2.08); f(); x.restore(); };
  const disc = (a, b, r, q, t) => { x.beginPath(); x.ellipse(a, b, r, q || r, t || 0, 0, TAU); x.fill(); }, line = (w, ...p) => { x.lineWidth = w; x.beginPath(); p.forEach((e, i) => (i ? x.lineTo(...e) : x.moveTo(...e))); x.stroke(); },
    bow = (w, a, b, d) => { x.lineWidth = w; x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(...b, ...d); x.stroke(); },
    blob = (...p) => { const q = soft(p, 6); x.beginPath(); q.forEach((e, i) => (i ? x.lineTo(...e) : x.moveTo(...e))); x.closePath(); x.fill(); };
  const light = (f) => { x.save(); x.globalCompositeOperation = 'destination-out'; f(); x.restore(); };
  // a grandma in her rocking chair, a child on her lap, a book
  cell(0, 1, () => {
    bow(0.05, [-0.66, -0.84], [0.02, -1.12], [0.78, -0.78]); line(0.05, [-0.34, -0.93], [-0.28, -0.42]); line(0.05, [0.42, -0.92], [0.42, -0.4]); line(0.07, [-0.34, -0.42], [0.46, -0.4]); line(0.055, [0.44, -0.42], [0.66, 0.62]);
    line(0.04, [0.34, -0.38], [0.52, 0.56]); bow(0.05, [0.46, 0.56], [0.6, 0.72], [0.7, 0.6]); blob([0.06, 0.4], [0.34, 0.34], [0.44, 0.0], [0.42, -0.4], [0.0, -0.44], [-0.4, -0.4], [-0.5, -0.86], [-0.3, -0.9], [-0.1, -0.5], [-0.06, -0.1]);
    disc(0.12, 0.56, 0.165, 0.175); disc(0.28, 0.74, 0.1); blob([-0.02, 0.6], [-0.1, 0.52], [-0.06, 0.48], [0.02, 0.46]); line(0.09, [0.3, 0.22], [0.02, -0.08], [-0.36, 0.04]); disc(-0.2, 0.2, 0.135); disc(-0.12, 0.34, 0.05); disc(-0.3, 0.33, 0.045);
    blob([-0.32, 0.08], [-0.06, 0.08], [0.02, -0.3], [-0.36, -0.36]); line(0.07, [-0.3, -0.3], [-0.52, -0.42], [-0.6, -0.56]); line(0.045, [-0.72, 0.18], [-0.52, 0.02], [-0.42, 0.24]); line(0.03, [-0.66, 0.2], [-0.5, 0.06]);
    light(() => { x.lineWidth = 0.014; for (const e of [-0.015]) { x.beginPath(); x.arc(e, 0.565, 0.045, 0, TAU); x.stroke(); } });
  });
  // a mama and a cradle
  cell(1, 0, () => {
    blob([0.3, 0.32], [0.56, 0.34], [0.62, 0.02], [0.78, -0.5], [0.86, -0.98], [0.16, -0.98], [0.26, -0.4], [0.28, 0.0]); disc(0.32, 0.56, 0.155, 0.17);
    blob([0.2, 0.7], [0.36, 0.78], [0.54, 0.66], [0.6, 0.3], [0.66, 0.0], [0.5, 0.02], [0.42, 0.3], [0.34, 0.56]); blob([0.2, 0.6], [0.12, 0.54], [0.15, 0.49], [0.22, 0.46]); line(0.085, [0.42, 0.24], [0.16, 0.0], [-0.04, -0.1]);
    line(0.016, [-0.42, 0.98], [-0.42, 0.62]); line(0.03, [-0.62, 0.62], [-0.22, 0.62]); line(0.012, [-0.6, 0.62], [-0.6, 0.42]); line(0.012, [-0.24, 0.62], [-0.24, 0.38]); line(0.012, [-0.42, 0.62], [-0.42, 0.34]);
    star(-0.6, 0.36, 0.075).forEach((e, i) => (i ? x.lineTo(...e) : (x.beginPath(), x.moveTo(...e)))); x.fill(); crescent(-0.42, 0.26, 0.08).forEach((e, i) => (i ? x.lineTo(...e) : (x.beginPath(), x.moveTo(...e)))); x.fill();
    star(-0.24, 0.32, 0.07).forEach((e, i) => (i ? x.lineTo(...e) : (x.beginPath(), x.moveTo(...e)))); x.fill();
  });
  cell(1, 1, () => {
    blob([-0.92, -0.2], [0.02, -0.2], [-0.02, -0.5], [-0.14, -0.72], [-0.74, -0.72], [-0.88, -0.48]); bow(0.055, [-0.84, -0.82], [-0.44, -1.04], [-0.02, -0.82]); line(0.05, [-0.66, -0.72], [-0.7, -0.88]); line(0.05, [-0.2, -0.72], [-0.16, -0.88]);
    blob([-0.94, -0.24], [-1.0, 0.12], [-0.8, 0.26], [-0.62, 0.16], [-0.8, 0.02], [-0.76, -0.24]); disc(-0.56, -0.13, 0.115); blob([-0.42, -0.2], [-0.3, -0.06], [-0.08, -0.12], [0.0, -0.22]); line(0.045, [-0.44, -0.16], [-0.36, 0.06]);
    light(() => { for (let i = 0; i < 5; i++) line(0.018, [-0.74 + i * 0.15, -0.36], [-0.7 + i * 0.13, -0.62]); });
  });
  // a big brother, and his sister who is an aeroplane
  cell(2, 1, () => {
    line(0.1, [-0.1, -0.5], [-0.17, -0.94]); line(0.1, [0.1, -0.5], [0.16, -0.94]); line(0.07, [-0.17, -0.95], [-0.27, -0.96]); line(0.07, [0.16, -0.95], [0.26, -0.96]); blob([-0.17, -0.02], [0.17, -0.02], [0.18, -0.56], [-0.18, -0.56]);
    disc(0, 0.13, 0.155, 0.16); blob([-0.17, 0.16], [-0.12, 0.3], [0.05, 0.32], [0.18, 0.18], [0.1, 0.24], [0, 0.22]); line(0.075, [-0.15, -0.08], [-0.3, 0.04], [-0.16, 0.2]); line(0.075, [0.15, -0.08], [0.3, 0.04], [0.16, 0.2]);
    line(0.07, [-0.12, 0.34], [-0.16, 0.14]); line(0.07, [0.12, 0.34], [0.16, 0.14]); blob([-0.13, 0.64], [0.13, 0.64], [0.2, 0.3], [-0.2, 0.3]); disc(0, 0.76, 0.125); line(0.07, [-0.1, 0.56], [-0.46, 0.62], [-0.72, 0.7]);
    line(0.07, [0.1, 0.56], [0.46, 0.62], [0.72, 0.7]); for (const s of [-1, 1]) { blob([s * 0.1, 0.84], [s * 0.24, 0.96], [s * 0.34, 0.86], [s * 0.2, 0.8]); }
  });
  // a grandpa who reads, and somebody who is supposed to lie down
  cell(3, 0, () => {
    line(0.07, [-0.98, -0.52], [0.16, -0.52]); line(0.06, [-0.94, -0.98], [-0.94, 0.02]); disc(-0.94, 0.06, 0.055); line(0.06, [0.14, -0.98], [0.14, -0.3]); disc(0.14, -0.26, 0.05); blob([-0.92, -0.5], [-0.94, -0.26], [-0.72, -0.22], [-0.62, -0.5]);
    blob([-0.5, -0.5], [-0.3, -0.28], [-0.06, -0.34], [0.1, -0.5]); line(0.06, [0.36, -0.44], [0.32, -0.98]); line(0.06, [0.78, -0.44], [0.82, -0.98]); line(0.07, [0.32, -0.44], [0.84, -0.44]);
    blob([0.42, 0.28], [0.74, 0.26], [0.84, -0.1], [0.8, -0.46], [0.4, -0.46], [0.42, -0.1]); line(0.1, [0.6, -0.4], [0.28, -0.42], [0.26, -0.92]); line(0.07, [0.27, -0.95], [0.14, -0.96]); disc(0.5, 0.46, 0.155, 0.165);
    blob([0.3, 0.52], [0.36, 0.68], [0.56, 0.7], [0.7, 0.54], [0.5, 0.56]); line(0.045, [0.24, 0.54], [0.44, 0.54]); blob([0.37, 0.46], [0.29, 0.42], [0.34, 0.37], [0.26, 0.33], [0.4, 0.32]); line(0.085, [0.64, 0.12], [0.44, -0.12], [0.22, 0.02]);
    line(0.05, [-0.02, 0.2], [0.14, -0.02], [0.32, 0.18]); line(0.035, [0.04, 0.22], [0.15, 0.03], [0.26, 0.2]);
  });
  cell(3, 1, () => {
    disc(-0.66, -0.1, 0.135); blob([-0.56, -0.18], [-0.44, -0.16], [-0.4, -0.5], [-0.72, -0.5]); line(0.06, [-0.5, -0.24], [-0.3, -0.1], [-0.26, 0.06]); line(0.06, [-0.6, -0.26], [-0.44, 0.0], [-0.42, 0.14]);
    for (let i = 0; i < 5; i++) line(0.04, [-0.74 + i * 0.04, 0.0], [-0.8 + i * 0.07, 0.11]);
  });
  // a papa who throws somebody up to the ceiling and catches them
  cell(4, 0, () => {
    line(0.12, [0.1, -0.46], [0.18, -0.94]); line(0.12, [-0.1, -0.46], [-0.14, -0.94]); line(0.08, [0.18, -0.95], [0.3, -0.96]); line(0.08, [-0.14, -0.95], [-0.27, -0.96]); blob([-0.21, 0.08], [0.21, 0.08], [0.2, -0.5], [-0.2, -0.5]);
    disc(0, 0.24, 0.15, 0.16); blob([-0.14, 0.2], [-0.12, 0.08], [0.12, 0.08], [0.14, 0.2], [0, 0.1]); blob([-0.16, 0.26], [-0.1, 0.42], [0.1, 0.42], [0.16, 0.26], [0, 0.34]); line(0.09, [-0.17, 0.02], [-0.34, 0.2], [-0.27, 0.46]);
    line(0.09, [0.17, 0.02], [0.34, 0.2], [0.27, 0.46]);
  });
  cell(4, 1, () => {
    blob([-0.12, 0.14], [0.12, 0.14], [0.2, -0.2], [-0.2, -0.2]); disc(0, 0.27, 0.125); line(0.06, [-0.1, 0.08], [-0.34, 0.24]); line(0.06, [0.1, 0.08], [0.34, 0.24]); line(0.065, [-0.08, -0.2], [-0.26, -0.4]); line(0.065, [0.08, -0.2], [0.26, -0.4]);
    blob([-0.12, 0.3], [-0.08, 0.42], [0.1, 0.42], [0.13, 0.3], [0, 0.36]); line(0.04, [0.06, 0.4], [0.16, 0.5]); line(0.04, [-0.04, 0.41], [-0.1, 0.52]);
  });
  return c;
}

// ── across the street ── seven houses stand up out of the dark like the pages of a pop-up book, with trees before them that make a road for cats.
// All in the window wall's space: x to the right, z away from us is negative. `wins`: the five windows, `wake(i, on)`
export const GROUND = -8;
const ROW = (y, n, w, h, o) => Object.assign({ y, n, w, h, round: 0.7 }, o || {}), BIG = (y) => ROW(y, 1, 1.95, 1.8, { round: 0.42 });
const ACROSS = [
  { x: -13.7, w: 4.8, h: 7.2, wall: '#58a5ae', roof: { kind: 'side', h: 2.0, color: '#d98a3f' }, rows: [ROW(3.1, 2, 1.1, 1.3), ROW(5.2, 2, 1.1, 1.3)], lit: [0, 0, 0.7, 0], seed: 27, chimney: 1.4 },
  { x: -8.7, w: 4.7, h: 7.5, wall: '#f7b0d4', roof: { kind: 'front', h: 2.3, color: '#f7c6dc' }, rows: [ROW(0.9, 2, 1.1, 1.4), ROW(2.95, 2, 1.1, 1.4), BIG(5.0)], lit: [0, 0, 0, 0.6, 0], seed: 9, chimney: -1.3, chimneyColor: '#e79cc0', who: 0 },
  { x: -4.0, w: 4.3, h: 8.7, wall: '#8fd0b4', roof: { kind: 'side', h: 1.8, color: '#c4553d' }, rows: [ROW(1.9, 2, 1.05, 1.3), ROW(4.1, 2, 1.05, 1.3), BIG(6.2)], lit: [0, 0, 0.5, 0, 0], seed: 21, chimney: 1.2, who: 4 },
  { x: 0.4, w: 4.1, h: 6.5, wall: '#c4544a', roof: { kind: 'front', h: 2.7, color: '#7a3a44' }, rows: [ROW(1.5, 2, 1.0, 1.3), BIG(4.1)], lit: [0, 0, 0], seed: 4, bricks: true, who: 1 },
  { x: 5.1, w: 4.8, h: 7.9, wall: '#f3dfb2', roof: { kind: 'side', h: 1.9, color: '#4f7fae' }, rows: [ROW(1.1, 2, 1.1, 1.3), ROW(3.2, 2, 1.05, 1.3), BIG(5.45)], lit: [0, 0, 0, 0.5, 0], timber: true, seed: 31, chimney: -1.4, who: 3 },
  { x: 10.1, w: 4.7, h: 6.9, wall: '#b9a2e6', roof: { kind: 'mansard', h: 1.6, color: '#5f6cb0' }, rows: [ROW(0.8, 2, 1.1, 1.3), ROW(2.7, 2, 1.1, 1.3), BIG(4.6)], lit: [0, 0, 0.6, 0, 0], seed: 25, chimney: 1.3, who: 2 },
  { x: 15.1, w: 4.8, h: 7.8, wall: '#f0c667', roof: { kind: 'side', h: 2.1, color: '#a34a3c' }, rows: [ROW(3.3, 2, 1.1, 1.35), ROW(5.5, 2, 1.1, 1.35)], lit: [0, 0.6, 0, 0], seed: 23, chimney: -1.2 }
];
// the edge of the front, the walls and the window bars of a house in one mesh
function weld(h) {
  const f = h.face, g = f.geometry, [a, b] = g.groups, cutOut = new BufferGeometry(), part = (n) => new Float32BufferAttribute(g.attributes[n].array.slice(b.start * 3, (b.start + b.count) * 3), 3); cutOut.setAttribute('position', part('position'));
  cutOut.setAttribute('normal', part('normal')); f.updateMatrix(); const list = [tinted([[cutOut, EDGE, f.matrix]]), h.body.geometry]; if (h.bars) { list.push(h.bars.geometry); h.group.remove(h.bars); h.bars = null; }
  h.body.geometry = mergeGeometries(list); g.clearGroups(); g.setDrawRange(a.start, a.count); f.material = f.material[0]; h.group.traverse((m) => { m.castShadow = false; });
}
export class Across {
  constructor(room) {
    const sh = room.show, tier = sh.tier; this.show = sh; this.group = new Group(); this.wins = []; this.houses = []; this.t = 0; this.up = 1;
    const map = picture(silhouettes(tier.name === 'high' ? 320 : 240)), ink = new MeshBasicMaterial({ map, transparent: true, depthWrite: false }), S = 1.86,
      quad = (i, j) => { const g = new PlaneGeometry(S, S), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (i + uv.getX(k)) / 5, (1 - j + uv.getY(k)) / 2); return g; };
    for (const q of ACROSS) {
      const h = new House(Object.assign({ tier, px: 72 }, q, { x: q.x, y: GROUND, z: -11 + (q.seed % 3) * 0.12, d: 3 })); weld(h); this.group.add(h.group); this.houses.push(h); h.up = 1;
      if (q.who !== undefined) {
        const w = h.windows[h.windows.length - 1], i = q.who, g = new Group(), k = i === 4 ? 0.8 : 0.96; g.position.set(w.x, w.y + 0.985 * k * S / 2.08 * 1.02 + 0.02, -0.3); g.scale.setScalar(k);
        const still = new Mesh(quad(i, 0), ink), piv = [[0.05, -1.0], [-0.44, -0.95], [0, -0.98], [-0.6, -0.5], [0, 0]][i], u = S / 2.08, move = new Group(), mv = new Mesh(quad(i, 1), ink); mv.position.set(-piv[0] * u, -piv[1] * u, 0);
        move.position.set(piv[0] * u, piv[1] * u, 0.02); move.add(mv); still.renderOrder = 3; mv.renderOrder = 4; g.add(still, move); h.group.add(g); g.visible = false; const halo = new Halo({ r: 2.3, color: '#ffb84a', power: 0 });
        halo.group.position.set(w.x, w.y + 0.85, 0.25); h.group.add(halo.group); this.wins[[0, 4, 1, 3, 2].indexOf(i)] = { i: 0, who: i, h, w, g, move, base: move.position.clone(), halo, on: 0, k: 0, at: new Vector3(q.x + w.x, GROUND + w.y + 0.9, -10.9) };
      }
    }
    this.wins.forEach((w, i) => { w.i = i; });
    // the street: a dark meadow with a yellow path, two lamps, bushes; far roofs behind
    const p = new Pen(16, 8, 40, 5), r = rng(8); p.fill(rect(0, 0, 16, 8), '#1c4347'); for (let i = 0; i < 70; i++) p.spray(r() * 16, r() * 8, 0.6 + r() * 1.4, ['#12303f', '#23604f', '#3a2f66', '#1b5a48'][i % 4], 0.36);
    for (let i = 0; i < 70; i++) p.spray(i / 70 * 16, 4 + Math.sin(i * 0.2) * 0.5 + r() * 0.3, 0.45, r() < 0.7 ? '#cfc26a' : '#b79ac0', 0.34);
    for (let i = 0; i < 260; i++) { const a = r() * 16, b = r() * 8; p.ink([[a, b], [a + (r() - 0.5) * 0.12, b + 0.14 + r() * 0.2]], 0.04, hex(['#3fa06c', '#57b98a', '#c79ad6', '#2b7f5c'][i % 4], 0.5), { close: false }); }
    const tex = p.texture(); tex.wrapS = tex.wrapT = 1000; tex.repeat.set(4, 2); const land = new PlaneGeometry(72, 30); land.rotateX(-Math.PI / 2); const G = new Mesh(land, paper({ map: tex, grain: 1, crayon: 0.25, scale: 0.3, wrap: 0.4, rim: 0 }));
    G.position.set(0, GROUND, -9); this.group.add(G); this.far = horizon({ seed: 6, w: 150, layers: [{ z: -20, h: 9, c: '#1d2a6c' }, { z: -30, h: 13, c: '#24347c' }] }); this.far.position.y = GROUND; this.group.add(this.far);
    this.lamps = [-6.3, 7.6].map((x) => { const l = lampPost({ x, y: GROUND, z: -8.2, h: 2.6 }); this.group.add(l.group); return l; });
    // the treetop road that begins outside our window: every tree stands square to the world, whichever way this wall is turned
    const turn = room.wall.rotation.y;
    this.trees = [[2.9, -3.3, 6.5, 1.35, 'olive'], [6.3, -6.2, 5.3, 1.5, 'leaf', 'heart'], [10.2, -7.2, 4.6, 1.45, 'fresh', 'pear'], [14.4, -7.0, 5.0, 1.55, 'leaf', 'blossom'], [-2.2, -7.4, 4.0, 1.4, 'leaf', 'berry'], [-7.0, -7.0, 4.6, 1.5, 'fresh']].map((q, i) => {
      const t = new Tree({ h: q[2], r: q[3], colors: q[4], fruit: q[5], seed: 31 + i, tier, density: 0.8, round: true, hollow: i === 4 ? { y: 0.42 } : null, tw: i === 4 ? 0.42 : 0 }), g = new Group(); g.position.set(q[0], GROUND, q[1]); g.rotation.y = -turn;
      g.add(t.group); this.group.add(g); g.traverse((m) => { m.castShadow = false; }); g.visible = false; t.stand = g; return t;
    });
    // cats on the far roofs: little cut-outs with a light in their teeth, who hop from ridge to ridge
    const cat = outline(soft(
      [
        [-0.5, 0.2], [-0.62, 0.42], [-0.74, 0.5], [-0.7, 0.4], [-0.52, 0.12], [-0.6, -0.08], [-0.48, -0.1], [-0.36, 0.06], [0.0, 0.05], [0.2, 0.0], [0.34, -0.1], [0.42, -0.04], [0.28, 0.12], [0.36, 0.24], [0.54, 0.24], [0.58, 0.32], [0.5, 0.42], [0.48, 0.54],
        [0.4, 0.44], [0.32, 0.45], [0.28, 0.56], [0.22, 0.42], [0.14, 0.3], [-0.2, 0.3]
      ],
      4
    )),
      skin = paper({ color: '#141a4a', grain: 0.6, rim: 0.6 });
    this.cats = [0, 1, 2].map((i) => {
      const g = new Group(), m = new Mesh(cut(cat, 0.05), skin), h = new Halo({ r: 0.75, color: '#ffb84a', power: 0.9 }), b = new Mesh(new SphereGeometry(0.13, 12, 10), new MeshBasicMaterial({ color: 0xffe2a0 })); h.group.position.set(0.62, 0.12, 0.1);
      b.position.set(0.62, 0.1, 0.04); g.add(m, b, h.group); g.visible = false; this.group.add(g); return { g, u: -1, v: 0.16 + i * 0.03 };
    });
    this.ridge = ACROSS.map((q) => new Vector3(q.x, GROUND + q.h + q.roof.h, -12.1));
  }
  // 0 flat on the ground … 1 all the houses stand; from the middle outwards
  pop(k) {
    this.up = k; this.houses.forEach((h, i) => { h.pop(clamp01(k * 1.9 - Math.abs(i - 3) * 0.3)); }); this.far.visible = k > 0.02; this.far.position.y = GROUND - (1 - smooth(clamp01(k * 1.4))) * 9; for (const l of this.lamps) { l.group.visible = k > 0.3; }
  }
  // from inside the room only the houses that the window frames are drawn. e: the eye, in the window wall's space; l, r: the edges of the opening
  through(e, l, r) {
    const f = (x) => e.x + (x - e.x) * (e.z + 12) / Math.max(0.05, e.z), a = f(l) - 0.6, b = f(r) + 0.6;
    this.houses.forEach((h) => { const x = h.group.position.x, w = h.w / 2 + 0.3; h.group.visible = this.up > 0.01 && (e.z < 0.1 || (x + w > a && x - w < b)); });
  }
  grove(on) { for (const t of this.trees) t.stand.visible = on; } prowl(i) { this.cats[i].u = 0; }
  wake(i, on) { const w = this.wins[i]; w.on = on === undefined || on ? 1 : 0; return w; }
  worldAt(i, out) { return this.group.localToWorld((out || new Vector3()).copy(this.wins[i].at)); }
  update(dt, t, wind) {
    if (!this.group.visible) return; this.t += dt; const T = this.t; for (const q of this.trees) if (q.stand.visible) q.update(dt, t, wind);
    for (const c of this.cats) if (c.u >= 0) {
      c.u += dt * c.v; const n = this.ridge.length - 1, f = c.u * n, i = Math.min(n - 1, Math.floor(f)), e = f - i, a = this.ridge[i], b = this.ridge[i + 1]; if (c.u >= 1) { c.u = -1; c.g.visible = false; continue; } c.g.visible = true;
      const y = a.y + (b.y - a.y) * smooth(e) + Math.sin(Math.PI * e) * 0.9, d = (b.y - a.y) * 1.2 + Math.cos(Math.PI * e) * 1.6; c.g.position.set(a.x + (b.x - a.x) * e, y + 0.12, a.z + 0.4); c.g.rotation.z = Math.atan2(d, b.x - a.x) * 0.8;
    }
    for (const w of this.wins) { if (w.k !== w.on) { w.k += (w.on - w.k) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(w.k - w.on) < 0.004) w.k = w.on; w.h.light(w.w.i, w.k); w.halo.k.value = 0.3 * w.k; w.g.visible = w.k > 0.03; } if (!w.g.visible) continue;
      const m = w.move, b = w.base;
      if (w.who === 0) m.rotation.z = 0.085 * Math.sin(T * 1.7); else if (w.who === 1) m.rotation.z = 0.15 * Math.sin(T * 1.6); else if (w.who === 2) {
        m.position.y = b.y + 0.05 * Math.abs(Math.sin(T * 3.1)); m.position.x = b.x + 0.09 * Math.sin(T * 1.55); m.rotation.z = -0.1 * Math.sin(T * 1.55 + 0.5);
      } else if (w.who === 3) { m.position.y = b.y + 0.09 * Math.max(0, Math.sin(T * 1.3)); m.rotation.z = -0.12 * Math.max(0, Math.sin(T * 1.3)); } else { m.position.y = b.y + 0.5 + 0.34 * Math.abs(Math.sin(T * 2.0)); m.rotation.z = 0.16 * Math.sin(T * 1.0);
      } }
  }
}
