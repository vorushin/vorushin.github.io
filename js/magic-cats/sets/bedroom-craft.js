// Magic cats — the craft box of the child's room (sets/bedroom.js, bedroom-books.js, bedroom-street.js): a few outlines that keep coming back,
// and `Cards`, one big painted sheet out of which everything flat is cut, so that a whole room of pictures is one texture and one material.

import { BoxGeometry, CatmullRomCurve3, Mesh, Vector3, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, mergeGeometries } from '../../vendor/three.min.js';
import { paper } from '../engine/shade.js';
import { Pen, outline, rect, cut } from '../world/kit.js';
import { TAU } from '../util.js';

export const V = (x, y, z) => new Vector3(x, y, z);
export const PREMUL = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
export const soft = (pts, n) => new CatmullRomCurve3(pts.map((p) => V(p[0], p[1], 0)), true, 'catmullrom', 0.5).getPoints(pts.length * (n || 5)).slice(0, -1).map((p) => [p.x, p.y]);      // a smooth outline through a few points
export const ring = (x, y, rx, ry, n) => Array.from({ length: n || 24 }, (_, i) => [x + Math.cos(i / (n || 24) * TAU) * rx, y + Math.sin(i / (n || 24) * TAU) * (ry || rx)]);
export const star = (x, y, q, k, tw) => Array.from({ length: (k || 5) * 2 }, (_, i) => { const a = i / (k || 5) / 2 * TAU + (tw === undefined ? 0.3 : tw), e = i % 2 ? q * 0.46 : q; return [x + Math.cos(a) * e, y + Math.sin(a) * e]; });
export const heart = (x, y, q) => Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU; return [x + q * 0.062 * 16 * Math.pow(Math.sin(a), 3), y + q * 0.062 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; });
export const crescent = (x, y, q) => Array.from({ length: 16 }, (_, i) => { const a = i / 15 * Math.PI * 1.34 + 0.72; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }).concat(
  Array.from({ length: 12 }, (_, i) => { const a = (1 - i / 11) * Math.PI * 1.12 + 1.02; return [x + q * 0.42 + Math.cos(a) * q * 0.74, y + q * 0.12 + Math.sin(a) * q * 0.74]; })
);
export const spiral = (x, y, q, n, a0) => Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = (a0 || 0) + t * n * TAU; return [x + Math.cos(a) * q * (0.08 + 0.92 * t), y + Math.sin(a) * q * (0.08 + 0.92 * t)]; });

// ── one big painted sheet ── everything flat in the room is cut out of it: one picture, one material, and whatever stands still is one mesh
export class Cards {
  constructor(w, h, u, seed) { this.w = w; this.h = h; this.p = new Pen(w, h, u, seed); this.p.fill(rect(0, 0, w, h), '#fdf8ee'); this.still = []; }
  // a place on the sheet with its lower left corner at (ox, oy), painted k times larger than life
  area(ox, oy, k, draw) { const p = this.p, q = Object.create(p); q.u = p.u * k; q.X = (x) => x * q.u + ox * p.u; q.Y = (y) => p.c.height - y * q.u - oy * p.u; draw(q, p.r); return { ox, oy, k }; }
  cut(a, shape, t, m) {
    const g = cut(Array.isArray(shape) ? outline(shape) : shape, t), uv = g.attributes.uv, p = g.attributes.position, n = g.groups[0].count;
    for (let i = 0; i < uv.count; i++) if (i < n) uv.setXY(i, (a.ox + p.getX(i) * a.k) / this.w, (a.oy + p.getY(i) * a.k) / this.h); else uv.setXY(i, 0.002, 0.002); g.clearGroups(); if (m) g.applyMatrix4(m); return g;
  }
  // a box with the same little picture (s wide) on every side
  box(a, s, w, h, d, m) {
    const g = new BoxGeometry(w, h, d).toNonIndexed(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (a.ox + uv.getX(i) * s * a.k) / this.w, (a.oy + uv.getY(i) * s * a.k) / this.h); g.clearGroups(); return m ? g.applyMatrix4(m) : g;
  }
  // any other shape, in the cream of the bare card
  plain(geometry, m) { const g = geometry.index ? geometry.toNonIndexed() : geometry, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.002, 0.002); g.clearGroups(); return m ? g.applyMatrix4(m) : g; }
  add(...a) { this.still.push(this.cut(...a)); }
  mesh(list) {
    if (!this.mat) { const map = this.p.texture(); this.mat = paper(Object.assign({ map, grain: 0.65, crayon: 0.1, wrap: 0.42, rim: 0.12 }, this.lit ? { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0 } : {})); }
    const m = new Mesh(mergeGeometries(list), this.mat); m.castShadow = m.receiveShadow = true; return m;
  }
}
