// Magic cats — houses, folded from card. The front is one sheet with real window holes; behind every hole is
// a little room that can be lit (`house.light(i, 0…1)`), so a street at night is a row of paper lanterns.
// The picture on the front is drawn with the pens of kit.js after Inese's cover: soft airbrushed colour, black
// marker, a smudge of yellow light under every bright window.

import { Group, Mesh, BoxGeometry, CylinderGeometry, BufferGeometry, Float32BufferAttribute, Vector3, Color, Matrix4 } from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { Pen, outline, arch, rect, hole, cut, sheet, tinted, at, tint, EDGE, picture, canvas } from './kit.js';
import { rng, TAU, lerp, clamp01, ease } from '../util.js';

// ── the rooms ── four little interiors on one picture, painted in lamplight
let ROOMS = null;
function rooms() {
  if (ROOMS) return ROOMS;
  const n = 256, c = canvas(n * 4, n), x = c.getContext('2d'), r = rng(12);
  const walls = [['#ffd94f', '#f2a93b'], ['#ffcf5e', '#e98d4a'], ['#ffe37a', '#eeb04c'], ['#ffd25a', '#e59a55']];
  for (let i = 0; i < 4; i++) {
    x.save(); x.translate(i * n, 0); x.beginPath(); x.rect(0, 0, n, n); x.clip();
    const g = x.createRadialGradient(n * 0.5, n * 0.36, 10, n * 0.5, n * 0.45, n * 0.8); g.addColorStop(0, '#fff6b8'); g.addColorStop(0.35, walls[i][0]); g.addColorStop(1, walls[i][1]); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.globalAlpha = 0.2; x.fillStyle = '#c96a2a';
    if (i === 0) for (let k = 0; k < 9; k++) x.fillRect(k * 30 + 8, 0, 9, n);
    if (i === 1) for (let k = 0; k < 60; k++) { x.beginPath(); x.arc(r() * n, r() * n, 5, 0, TAU); x.fill(); }
    if (i === 2) for (let k = 0; k < 40; k++) { const a = r() * n, b = r() * n; x.beginPath(); for (let q = 0; q < 5; q++) { const t = q / 5 * TAU * 2; x.lineTo(a + Math.sin(t) * 8, b - Math.cos(t) * 8); } x.fill(); }
    if (i === 3) for (let k = 0; k < 8; k++) x.fillRect(0, k * 34 + 10, n, 5);
    x.globalAlpha = 1;
    const ink = '#6e3416';
    // a hanging lamp, a shelf of books, a picture, curtains
    x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.moveTo(n * 0.5, 0); x.lineTo(n * 0.5, 46); x.stroke();
    x.fillStyle = '#fffbe0'; x.beginPath(); x.arc(n * 0.5, 72, 17, 0, TAU); x.fill(); x.fillStyle = i % 2 ? '#d9503a' : '#e0762f'; x.beginPath(); x.moveTo(n * 0.5 - 34, 72); x.quadraticCurveTo(n * 0.5, 22, n * 0.5 + 34, 72); x.fill();
    const sx = i % 2 ? 26 : 160; x.fillStyle = '#9a5a2c'; x.fillRect(sx, 142, 74, 6); let bx = sx + 4; while (bx < sx + 66) { const w = 6 + r() * 7, h = 22 + r() * 16; x.fillStyle = ['#c9473c', '#3f7fae', '#5a9a4a', '#8a4f9e', '#e0a03a'][Math.floor(r() * 5)]; x.fillRect(bx, 142 - h, w, h); bx += w + 1; }
    x.strokeStyle = ink; x.lineWidth = 4; x.fillStyle = '#bfe0ee'; const px = i % 2 ? 170 : 36; x.fillRect(px, 100, 48, 38); x.strokeRect(px, 100, 48, 38); x.fillStyle = '#f7f3dc'; x.beginPath(); x.arc(px + 32, 112, 6, 0, TAU); x.fill();
    const cc = ['#e2614f', '#4f8fc9', '#d97fae', '#6aa35a'][i]; for (const s of [0, 1]) { x.fillStyle = cc; x.beginPath(); const X = (v) => (s ? n - v : v); x.moveTo(X(0), 0); x.lineTo(X(70), 0); x.quadraticCurveTo(X(56), 120, X(20), 168); x.quadraticCurveTo(X(26), 220, X(18), n); x.lineTo(X(0), n); x.fill(); x.strokeStyle = 'rgba(80,20,20,.35)'; x.lineWidth = 3; for (const q of [16, 34, 50]) { x.beginPath(); x.moveTo(X(q), 0); x.quadraticCurveTo(X(q * 0.86), 110, X(q * 0.34), 166); x.stroke(); } }
    x.restore();
  }
  ROOMS = picture(c); ROOMS.userData.keep = true; return ROOMS;
}

// rows of scalloped paper tiles on a slope: w wide, len from eave to ridge
function tiles(w, len, c, seed, rows) {
  const r = rng(seed), n = rows || Math.max(3, Math.round(len / 0.34)), step = len / n, m = Math.max(4, Math.round(w / 0.36)), s = w / m, out = [], base = new Color(c);
  for (let j = 0; j < n; j++) {
    const pts = [], y1 = step * 1.45; pts.push([-w / 2, y1], [-w / 2, 0]); const off = j % 2 ? 0.5 : 0;
    for (let i = 0; i < m * 6; i++) { const u = i / 6 + off, q = (u % 1), x = -w / 2 + (i / 6) * s; pts.push([x, -Math.sin(Math.PI * q) * s * 0.34]); }
    pts.push([w / 2, 0], [w / 2, y1]); const g = cut(outline(pts), 0.05), gp = g.attributes.position; g.userData.shade = Array.from({ length: gp.count }, (_, i) => (gp.getZ(i) < 0.02 ? 0.4 : lerp(1.06, 0.5, clamp01((gp.getY(i) + s * 0.34) / (step + s * 0.34))))); g.rotateX(-0.12); g.translate(0, j * step, 0.012 + 0.004 * (n - j)); out.push([g, base.clone().multiplyScalar(0.9 + r() * 0.16)]);
  }
  return out;
}

export class House {
  // {w, h, d, wall, roof: {kind: 'front' | 'side' | 'mansard', h, color}, rows: [{y, n | xs, w, h, round, square}], lit: [..], door: {x, color}, chimney: x, bricks, timber, seed, pane}
  constructor(o) {
    this.o = o; const r = rng((o.seed || 3) * 131), w = o.w || 4, h = o.h || 6, d = o.d || 2.4, T = 0.09, roof = o.roof || { kind: 'side', h: 1.5, color: '#c4553d' };
    this.w = w; this.h = h; this.group = new Group(); this.group.position.set(o.x || 0, o.y || 0, o.z || 0); if (o.rot) this.group.rotation.y = o.rot;
    const gable = roof.kind === 'front' ? roof.h : 0, W = w + 0.4, Hh = h + gable + 0.2;
    // windows
    this.windows = []; let k = 0;
    for (const row of o.rows || []) { const xs = row.xs || Array.from({ length: row.n || 2 }, (_, i) => (i + 0.5) / (row.n || 2) * w - w / 2); for (const x of xs) { const ww = row.w || 1, wh = row.h || 1.3; this.windows.push({ i: k, x, y: row.y, w: ww, h: wh, lit: o.lit ? (o.lit[k] || 0) : 0, square: !!row.square, pts: row.square ? rect(x - ww / 2, row.y, ww, wh) : arch(x, row.y, ww, wh, { round: row.round === undefined ? 0.8 : row.round }), box: !!row.box }); k++; } }
    // the drawing
    const front = gable ? [[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + gable], [-w / 2, h]] : [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    const u = o.px || 88, pen = new Pen(W, Hh, u, o.seed || 3), S = (p) => p.map((q) => [q[0] + W / 2, q[1] + 0.1]), wall = o.wall || '#f2a9cf', deep = tint(wall, -0.2), pale = tint(wall, 0.12);
    pen.fill([[0, 0], [W, 0], [W, Hh], [0, Hh]], wall);
    pen.spray(W * 0.5, h * 0.55, Math.max(w, h) * 0.55, pale, 0.75);
    for (let i = 0; i < 14; i++) pen.spray(i % 2 ? 0.1 + r() * 0.3 : W - 0.1 - r() * 0.3, r() * h, 0.7 + r() * 0.8, deep, 0.32);
    for (let i = 0; i < 5; i++) pen.spray(r() * W, 0.1, 1.1, deep, 0.4);
    pen.hatch(S(front), r() > 0.5 ? pale : deep, 0.12, 0.09, 1.2 + r() * 0.7);
    if (o.bricks) { const c = tint(wall, -0.16); for (let y = 0.2, j = 0; y < h; y += 0.24, j++) { for (let x = (j % 2) * 0.24; x < w; x += 0.5) if (r() < 0.6) pen.ink(S([[x - w / 2, y], [x - w / 2 + 0.4, y]]), 0.022, c, { close: false }); } }
    if (o.timber) { const c = '#6a4630', bar = (a, b) => { pen.ink(S([a, b]), 0.17, c, { close: false, wobble: 0.01 }); }; bar([-w / 2 + 0.1, 0], [-w / 2 + 0.1, h]); bar([w / 2 - 0.1, 0], [w / 2 - 0.1, h]); for (const row of o.rows) { bar([-w / 2, row.y - 0.22], [w / 2, row.y - 0.22]); } bar([-w / 2, h - 0.08], [w / 2, h - 0.08]); bar([-w / 2 + 0.1, o.rows[0].y - 0.2], [-w / 2 + 0.75, h - 0.1]); bar([w / 2 - 0.1, o.rows[0].y - 0.2], [w / 2 - 0.75, h - 0.1]); if (gable) { bar([-w / 2 + 0.2, h], [0, h + gable * 0.86]); bar([w / 2 - 0.2, h], [0, h + gable * 0.86]); } }
    for (const q of this.windows) { if (q.lit) { for (let i = 0; i < 4; i++) pen.spray(q.x + W / 2 + (r() - 0.3) * q.w * 0.9, q.y - 0.12 - r() * 0.2, 0.42, '#ffd23a', 0.42); } const big = q.pts.map((p) => [p[0] + W / 2 + Math.sign(p[0] - q.x) * 0.075, p[1] + 0.1 + (p[1] > q.y + 0.05 ? 0.075 : -0.02)]); pen.fill(big, tint(wall, 0.17)); pen.ink(big, 0.075); pen.ink(S(q.pts), 0.05); }
    if (o.door) { const q = o.door, dw = q.w || 0.95, dh = q.h || 1.55, p = arch(q.x, 0, dw, dh, { round: 0.8 }), c = q.color || '#7a4a2c'; pen.fill(S(p.map((e) => [e[0] + Math.sign(e[0] - q.x) * 0.08, e[1] + (e[1] > 0.1 ? 0.08 : 0)])), tint(c, 0.25)); pen.fill(S(p), c); pen.hatch(S(p), tint(c, -0.12), 0.4, 0.07, 1.57); pen.ink(S(p), 0.05); pen.ink(S([[q.x, 0.05], [q.x, dh - 0.08]]), 0.028, '#1c1626', { close: false }); pen.spray(q.x + dw * 0.32 + W / 2, dh * 0.45 + 0.1, 0.09, '#ffd66b', 1); }
    pen.ink(S(front.map((p) => [p[0] * (1 - 0.1 / w * 1.0), p[1] === 0 ? 0.03 : p[1] - (gable ? 0.08 : 0.05)])), 0.11);
    pen.speckle(0.2, deep); pen.speckle(0.14, '#ffffff');
    const map = pen.texture(), sh = outline(front); for (const q of this.windows) sh.holes.push(hole(q.pts));
    const face = this.face = sheet(sh, T, paper({ map, grain: 0.7, wrap: 0.32, rim: 0.2 }), { uv: [-W / 2, -0.1, W, Hh] }); face.position.z = -T; this.group.add(face);
    // body, floors, roof, sills: one mesh with tinted parts
    const parts = [], side = new Color(tint(wall, -0.1)), back = new Color(tint(wall, -0.2)), add = (g, c, m) => parts.push([g, c, m]);
    add(new BoxGeometry(0.08, h, d - T), side, at(-w / 2 + 0.04, h / 2, -T - (d - T) / 2)); add(new BoxGeometry(0.08, h, d - T), side, at(w / 2 - 0.04, h / 2, -T - (d - T) / 2)); add(new BoxGeometry(w, h, 0.08), back, at(0, h / 2, -d));
    const rc = roof.color || '#c4553d', ov = roof.over === undefined ? 0.24 : roof.over, light = tint(rc, 0.06);
    if (roof.kind === 'front') {
      const sl = Math.hypot(w / 2 + ov, gable * (1 + 2 * ov / w)), an = Math.atan2(gable, w / 2);
      for (const s of [-1, 1]) { const Tn = tiles(d + ov * 2, sl, rc, (o.seed || 1) + s, o.far ? 3 : 0); for (const [g, c] of Tn) { g.rotateX(-Math.PI / 2); g.rotateY(s * Math.PI / 2 + (s < 0 ? 0 : 0)); g.rotateZ(0); const M = new Matrix4().makeRotationZ(-s * an).setPosition(s * (w / 2 + ov), h - ov * gable / (w / 2), -d / 2 + 0.02); add(g, c, M); } add(new BoxGeometry(sl, 0.07, d + ov * 2 - 0.05), light, at(s * (w / 4 + ov / 2 - 0.05 * Math.sin(an)), h + gable / 2 - ov * gable / w - 0.05 * Math.cos(an), -d / 2, 0, 0, -s * an)); }
      add(new BoxGeometry(0.16, 0.12, d + ov * 2 + 0.06), EDGE, at(0, h + gable + 0.05, -d / 2));
    } else {
      const m = roof.kind === 'mansard', rh = roof.h, run = m ? d * 0.28 : d / 2 + ov, sl = Math.hypot(run, rh), an = Math.atan2(rh, run);
      for (const [g, c] of tiles(w + ov * 2, sl, rc, o.seed || 1, o.far ? 3 : 0)) add(g, c, new Matrix4().makeRotationX(an - Math.PI / 2).setPosition(0, h - (m ? 0.02 : ov * rh / (d / 2)) , ov * (m ? 0.6 : 1)));
      add(new BoxGeometry(w + ov * 2 - 0.02, 0.07, sl), light, at(0, h + rh / 2 - (m ? 0.02 : ov * rh / d * 2.0) - 0.07 * Math.cos(an) - 0.02, ov * (m ? 0.6 : 1) - run / 2 - 0.09 * Math.sin(an), an, 0, 0));
      if (m) add(new BoxGeometry(w + ov * 2, 0.1, d - run + 0.3), tint(rc, 0.08), at(0, h + rh, -run / 1 - (d - run) / 2 + 0.2)); else add(new BoxGeometry(w + ov * 2, 0.07, sl), tint(rc, -0.06), at(0, h + rh / 2 - ov * rh / d, -d / 2 - run / 2, -an, 0, 0));
      if (!m) for (const s of [-1, 1]) { const g = new BufferGeometry(), pk = rh - ov * rh / (d / 2) - 0.06; g.setAttribute('position', new Float32BufferAttribute(s < 0 ? [0, 0, 0, 0, pk, -d / 2, 0, 0, -d] : [0, 0, 0, 0, 0, -d, 0, pk, -d / 2], 3)); g.setIndex([0, 1, 2]); g.computeVertexNormals(); add(g, side, at(s * (w / 2 - 0.02), h, 0)); }
      else for (const s of [-1, 1]) { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(s < 0 ? [0, 0, ov * 0.6, 0, rh, -run + ov, 0, rh, -d, 0, 0, -d] : [0, 0, ov * 0.6, 0, 0, -d, 0, rh, -d, 0, rh, -run + ov], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); add(g, tint(rc, -0.05), at(s * (w / 2 + ov - 0.02), h - 0.02, 0)); }
    }
    this.ridge = h + roof.h;
    if (o.chimney !== undefined) { const cx = o.chimney, cy = h + roof.h * (roof.kind === 'front' ? 1 - Math.abs(cx) / (w / 2) : 0.72), cz = roof.kind === 'front' ? -d * 0.45 : -d * 0.34, c = o.chimneyColor || '#b5533c'; add(new BoxGeometry(0.46, 1.15, 0.42), c, at(cx, cy + 0.35, cz)); add(new BoxGeometry(0.6, 0.13, 0.56), tint(c, 0.1), at(cx, cy + 0.95, cz)); add(new BoxGeometry(0.3, 0.06, 0.26), '#1d1418', at(cx, cy + 1.02, cz)); this.chimney = new Vector3(cx, cy + 1.08, cz); }
    for (const q of this.windows) {
      const sd = q.sill = o.sill || 0.34; add(new BoxGeometry(q.w + 0.36, 0.09, sd + 0.08), EDGE, at(q.x, q.y - 0.05, sd / 2 - 0.05)); q.at = new Vector3(q.x, q.y, sd * 0.5);
      if (q.box) { const c = '#a5663a'; add(new BoxGeometry(q.w + 0.1, 0.24, 0.2), c, at(q.x, q.y - 0.2, 0.2)); for (let i = 0; i < 7; i++) { const x = q.x - q.w / 2 + (i + 0.5) / 7 * q.w; add(new CylinderGeometry(0.0, 0.075, 0.2, 5), i % 2 ? '#3f9a4c' : '#5fb552', at(x, q.y - 0.02, 0.21)); const f = cut(outline(Array.from({ length: 20 }, (_, j) => { const t = j / 20 * TAU, e = 0.085 * (0.62 + 0.38 * Math.abs(Math.cos(t * 2.5))); return [Math.cos(t) * e, Math.sin(t) * e]; })), 0.02); add(f, ['#ff6f91', '#ffd14d', '#ffffff', '#ff8f5a'][(i + (o.seed || 0)) % 4], at(x + (r() - 0.5) * 0.04, q.y + 0.08 + r() * 0.05, 0.27, -0.2, 0, r())); } }
    }
    if (o.door) add(new BoxGeometry((o.door.w || 0.95) + 0.5, 0.12, 0.42), '#d9cfc4', at(o.door.x, 0.05, 0.2));
    const body = this.body = new Mesh(tinted(parts), paper({ vertexColors: true, grain: 0.75, wrap: 0.32, side: DoubleSide })); body.castShadow = body.receiveShadow = true; this.group.add(body);
    // the rooms behind the holes
    this.uLit = { value: new Float32Array(16) }; const rp = [], ru = [], ri = [], ra = [], dp = 0.85, wall3 = (a, b, c, e, ua, ub, uc, ue, i, sh2) => { const n = rp.length / 3; rp.push(...a, ...b, ...c, ...e); ru.push(...ua, ...ub, ...uc, ...ue); for (let z = 0; z < 4; z++) ra.push(i, sh2); ri.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    for (const q of this.windows) {
      const x0 = q.x - q.w * 0.72, x1 = q.x + q.w * 0.72, y0 = q.y - 0.12, y1 = q.y + q.h * 1.12, z0 = -T - 0.01, z1 = -T - dp, v = (q.i + (o.seed || 0)) % 4, U0 = v / 4 + 0.004, U1 = (v + 1) / 4 - 0.004, e = 0.03;
      wall3([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [U0, 0], [U1, 0], [U1, 1], [U0, 1], q.i, 1);
      wall3([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [U0, 0], [U0 + e, 0], [U0 + e, 1], [U0, 1], q.i, 0.72); wall3([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [U1 - e, 0], [U1, 0], [U1, 1], [U1 - e, 1], q.i, 0.72);
      wall3([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [U0, 0.02], [U1, 0.02], [U1, 0.05], [U0, 0.05], q.i, 0.55); wall3([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [U0, 0.95], [U1, 0.95], [U1, 0.98], [U0, 0.98], q.i, 0.8);
      this.uLit.value[q.i] = q.lit;
    }
    if (rp.length) {
      const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(rp, 3)); g.setAttribute('uv', new Float32BufferAttribute(ru, 2)); g.setAttribute('aWin', new Float32BufferAttribute(ra, 2)); g.setIndex(ri); g.computeVertexNormals();
      this.roomsMesh = new Mesh(g, paper({ map: rooms(), grain: 0, rim: 0, side: DoubleSide, key: 'room', uniforms: { uLit: this.uLit }, vert: { pars: 'attribute vec2 aWin; varying vec2 vWin; uniform float uLit[16];', begin: 'vWin = vec2(uLit[int(aWin.x + 0.5)], aWin.y);' }, frag: { pars: 'varying vec2 vWin;', end: 'vec3 pic = diffuseColor.rgb; float dk = dot(pic, vec3(0.3, 0.5, 0.2)); outgoingLight = mix(outgoingLight * vec3(0.16, 0.1, 0.2) + vec3(0.02, 0.006, 0.022), pic * (0.55 + 1.15 * dk) * 1.75 * vWin.y, vWin.x);' } }));
      this.group.add(this.roomsMesh);
    }
    // window bars
    const bars = []; for (const q of this.windows) if (!q.child) { bars.push([new BoxGeometry(0.045, q.h - 0.02, 0.04), EDGE, at(q.x, q.y + q.h / 2, -T / 2)]); bars.push([new BoxGeometry(q.w - 0.02, 0.045, 0.04), EDGE, at(q.x, q.y + q.h * 0.56, -T / 2)]); }
    if (bars.length && o.bars !== false) { this.bars = new Mesh(tinted(bars), paper({ vertexColors: true, grain: 0.3 })); this.group.add(this.bars); }
  }
  light(i, v) { this.uLit.value[i] = v; }
  // 0: a flat sheet lying in the grass … 1: a house. First the front stands up, then the rest unfolds behind it.
  pop(k) { const a = ease.outBack(clamp01(k / 0.55)), b = ease.outBack(clamp01((k - 0.42) / 0.58)); this.group.rotation.x = -(1 - a) * Math.PI / 2; this.group.scale.z = Math.max(0.02, b); this.group.visible = k > 0.001; }
  // where a window's sill is in the world
  sill(i, out) { const q = this.windows[i]; out = out || new Vector3(); return this.group.localToWorld(out.copy(q.at)); }
}
