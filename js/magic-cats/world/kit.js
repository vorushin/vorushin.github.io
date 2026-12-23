// Magic cats — the craft table: cut paper, folded card, and the pens, crayons and airbrush that decorate it.
// Shapes are cut with `cut()` (a thin sheet with a white cut edge), pictures are drawn on canvases with a
// wobbling hand (`Pen`), in the manner of Inese Mecinska's drawings: airbrushed colour, black marker lines.

import {
  Shape, Path, ExtrudeGeometry, BufferGeometry, Float32BufferAttribute, CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter, LinearFilter,
  Mesh, Color, Vector2, Vector3, Matrix4, mergeGeometries, BoxGeometry, PlaneGeometry
} from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { rng, TAU, lerp, clamp01, noise1 } from '../util.js';

// ── cutting ──
// a closed outline through points, slightly uneven like anything cut by hand
export function outline(pts, o) {
  o = o || {}; const s = new Shape(), r = rng(o.seed || 1), j = o.jitter || 0;
  pts.forEach((p, i) => { const x = p[0] + (r() - 0.5) * j, y = p[1] + (r() - 0.5) * j; if (i) s.lineTo(x, y); else s.moveTo(x, y); });
  s.closePath(); return s;
}
export function arch(cx, y, w, h, o) {                    // a window or door with a round top, as an array of points
  o = o || {}; const r = w / 2, k = o.round === undefined ? 1 : o.round, n = o.n || 12, pts = [[cx - r, y], [cx + r, y]], top = y + h - r * k;
  for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push([cx + Math.cos(a) * r, top + Math.sin(a) * r * k]); }
  return pts;
}
export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const hole = (pts) => { const p = new Path(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; };
export function blobPts(rx, ry, bumps, depth, seed, n) {  // a cloud, a bush, a crown: a ring of scallops
  const r = rng(seed || 1), off = Array.from({ length: bumps }, () => 0.75 + r() * 0.5), m = n || bumps * 7, pts = [], ph = r() * 6;
  for (let i = 0; i < m; i++) { const u = i / m, k = u * bumps, q = k % 1, b = Math.sin(Math.PI * q) * depth * off[Math.floor(k) % bumps], a = u * TAU + ph; pts.push([Math.cos(a) * rx * (1 - depth + b), Math.sin(a) * ry * (1 - depth + b)]); }
  return pts;
}
// a sheet of card cut to a shape, `t` thick, back on z = 0; the face can be mapped 1:1 on a picture (uv = position / size)
export function cut(shape, t, o) {
  o = o || {};
  const g = new ExtrudeGeometry(shape, { depth: t, bevelEnabled: !!o.bevel, bevelThickness: o.bevel || 0, bevelSize: o.bevel || 0, bevelOffset: -(o.bevel || 0), bevelSegments: 1, curveSegments: o.curve || 10 });
  if (o.uv) { const p = g.attributes.position, uv = g.attributes.uv, b = o.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b[0]) / b[2], (p.getY(i) - b[1]) / b[3]); }
  return g;
}
export const EDGE = 0xfdf8ee;                               // the colour of a cut
let edgeMat = null; export const edge = () => edgeMat || (edgeMat = paper({ color: EDGE, grain: 0.35, wrap: 0.35 }));
export function sheet(shape, t, mat, o) { const m = new Mesh(cut(shape, t, o), [mat, (o && o.edge) || edge()]); m.castShadow = !(o && o.noCast); m.receiveShadow = true; return m; }

// several geometries, each with one colour, in one mesh
export function tinted(list) {
  const out = [];
  for (const [g, c, m] of list) {
    const q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m);
    for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
    q.clearGroups();
    const n = q.attributes.position.count, a = new Float32Array(n * 3), x = c instanceof Color ? c : new Color(c), sh = g.userData.shade; for (let i = 0; i < n; i++) { const e = sh ? sh[i] : 1; a[i * 3] = x.r * e; a[i * 3 + 1] = x.g * e; a[i * 3 + 2] = x.b * e; }
    q.setAttribute('color', new Float32BufferAttribute(a, 3)); out.push(q);
  }
  return mergeGeometries(out, false);
}
export const at = (x, y, z, rx, ry, rz, sx, sy, sz) => { const m = new Matrix4(), e = at.o || (at.o = new Mesh()); e.position.set(x || 0, y || 0, z || 0); e.rotation.set(rx || 0, ry || 0, rz || 0); e.scale.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz); e.updateMatrix(); return m.copy(e.matrix); };

// ── drawing ──
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
export function picture(c, o) { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = (o && o.aniso) || 6; return t; }
let GR = null;                                              // a tile of tooth: speckle the pens and the airbrush leave behind
function tooth() {
  if (GR) return GR; const n = 256, c = canvas(n, n), x = c.getContext('2d'), d = x.createImageData(n, n), r = rng(77);
  for (let i = 0; i < n * n; i++) { const v = r(); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = v > 0.82 ? 255 * (v - 0.82) * 4 : 0; }
  x.putImageData(d, 0, 0); return (GR = c);
}
export const hex = (c, a) => { const q = new Color(c); return 'rgba(' + Math.round(q.getHex() >> 16 & 255) + ',' + Math.round(q.getHex() >> 8 & 255) + ',' + Math.round(q.getHex() & 255) + ',' + (a === undefined ? 1 : a) + ')'; };
export const tint = (c, k) => { const q = new Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, h.s, Math.max(0, Math.min(1, h.l + k))); return '#' + q.getHexString(); };

export class Pen {
  // u: pixels per world unit; the origin is the lower left corner and y points up, as in the world
  constructor(w, h, u, seed) { this.w = w; this.h = h; this.u = u; this.c = canvas(w * u, h * u); this.x = this.c.getContext('2d'); this.r = rng(seed || 5); this.seed = seed || 5; this.x.lineCap = this.x.lineJoin = 'round'; }
  X(x) { return x * this.u; } Y(y) { return (this.h - y) * this.u; }
  path(pts, close) { const x = this.x; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(this.X(p[0]), this.Y(p[1])) : x.moveTo(this.X(p[0]), this.Y(p[1])))); if (close !== false) x.closePath(); return this; }
  fill(pts, c) { this.path(pts); this.x.fillStyle = c; this.x.fill(); return this; }
  // airbrush: a soft spot of colour
  spray(x, y, r, c, a) { const q = this.x, g = q.createRadialGradient(this.X(x), this.Y(y), 0, this.X(x), this.Y(y), r * this.u); g.addColorStop(0, hex(c, a)); g.addColorStop(0.55, hex(c, a * 0.45)); g.addColorStop(1, hex(c, 0)); q.fillStyle = g; q.fillRect(this.X(x - r), this.Y(y + r), 2 * r * this.u, 2 * r * this.u); return this; }
  // marker line: a hand that wobbles and presses unevenly
  ink(pts, w, c, o) {
    o = o || {}; const q = this.x, u = this.u, P = [], s = this.seed * 31 + pts.length * 7 + Math.round(pts[0][0] * 100), wob = o.wobble === undefined ? 0.012 : o.wobble, src = o.close === false ? pts : pts.concat([pts[0]]);
    let L = 0; for (let i = 0; i + 1 < src.length; i++) { const a = src[i], b = src[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.045)); for (let k = 0; k < n; k++) { const t = k / n; P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), L + l * t]); } L += l; }
    P.push([src[src.length - 1][0], src[src.length - 1][1], L]);
    q.strokeStyle = c || '#1c1626';
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], n = (d) => noise1(d * 2.3, s) * wob, m = (d) => noise1(d * 2.1, s + 9) * wob; q.lineWidth = u * w * (0.82 + 0.3 * noise1(a[2] * 1.9, s + 3)); q.beginPath(); q.moveTo(this.X(a[0] + n(a[2])), this.Y(a[1] + m(a[2]))); q.lineTo(this.X(b[0] + n(b[2])), this.Y(b[1] + m(b[2]))); q.stroke(); }
    return this;
  }
  // wax crayon hatching inside a shape
  hatch(pts, c, a, gap, ang) {
    const q = this.x; q.save(); this.path(pts); q.clip(); q.strokeStyle = hex(c, a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2, ca = Math.cos(ang), sa = Math.sin(ang);
    for (let d = -R; d < R; d += gap * (0.7 + this.r() * 0.6)) { q.lineWidth = this.u * gap * (0.35 + this.r() * 0.5); q.beginPath(); for (let i = 0; i <= 8; i++) { const e = -R + 2 * R * i / 8, w = (this.r() - 0.5) * gap * 0.5, px = cx + ca * e - sa * (d + w), py = cy + sa * e + ca * (d + w); if (i) q.lineTo(this.X(px), this.Y(py)); else q.moveTo(this.X(px), this.Y(py)); } q.stroke(); }
    q.restore(); return this;
  }
  speckle(a, c) { const q = this.x; q.save(); q.globalAlpha = a; const t = tooth(); if (c) { const k = canvas(256, 256), z = k.getContext('2d'); z.drawImage(t, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = c; z.fillRect(0, 0, 256, 256); q.fillStyle = q.createPattern(k, 'repeat'); } else q.fillStyle = q.createPattern(t, 'repeat'); q.fillRect(0, 0, this.c.width, this.c.height); q.restore(); return this; }
  texture(o) { return picture(this.c, o); }
}
export { Shape, Mesh, Vector2, Vector3, Matrix4, Color, BoxGeometry, PlaneGeometry, BufferGeometry, Float32BufferAttribute, DoubleSide, TAU, clamp01 };
