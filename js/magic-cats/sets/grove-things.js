// Magic cats — what people have brought up into the trees: the striped hammock, the bags of books with their hand-lettered titles, books that
// flutter like birds, a page of night that stands up out of an open book, nests, and the scarf that was knitted for the old tree.

import {
  Group, Mesh, InstancedMesh, BufferGeometry, Float32BufferAttribute, BoxGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, TubeGeometry, PlaneGeometry, CatmullRomCurve3,
  Vector3, Matrix4, Quaternion, Color, BackSide, Sphere, mergeGeometries, DynamicDrawUsage
} from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { Pen, canvas, picture, tinted, at, tint, hex, sheet, outline } from '../world/kit.js';
import { Halo, Chalk } from '../world/fx.js';
import { rng, TAU, lerp, clamp, clamp01, smooth, ease } from '../util.js';

const V = (x, y, z) => new Vector3(x, y, z);
const INK = '#140c10';
const solid = (parts, o) => { const m = new Mesh(tinted(parts), paper(Object.assign({ vertexColors: true, grain: 0.6, wrap: 0.36 }, o || {}))); m.castShadow = m.receiveShadow = true; return m; };
const rope = (pts, r, n) => new TubeGeometry(new CatmullRomCurve3(pts), n || 16, r, 5);
// a marker line round any closed shape: the same shape a little larger, seen from inside
export const marker = (geo, w) => { const m = new Mesh(geo, paper({ color: INK, grain: 0, rim: 0, side: BackSide, key: 'mk' + w, vert: { begin: 'transformed += objectNormal * ' + w.toFixed(3) + ' * (0.8 + 0.3 * sin(position.x * 9.0 + position.y * 7.0));' } })); return m; };

// ── letters ── drawn with a marker by somebody who has just learned them: strokes in a box one high
const L = (s) => s.split('|').map((q) => q.trim().split(' ').map((p) => p.split(',').map(Number))), ring = (cx, rx) => Array.from({ length: 15 }, (_, i) => [cx + Math.sin(i / 14 * TAU) * rx, 0.5 + Math.cos(i / 14 * TAU) * 0.5]);
const G = {
  A: L('0,0 .45,1 .9,0|.18,.36 .73,.36'), B: L('0,0 0,1 .5,1 .74,.84 .68,.62 .45,.53 0,.53|.45,.53 .82,.4 .84,.16 .6,0 0,0'), C: L('.84,.84 .56,1 .22,.93 .02,.64 .02,.34 .24,.05 .56,0 .86,.16'), D: L('0,0 0,1 .46,1 .82,.74 .84,.3 .5,0 0,0'), E: L('.74,1 0,1 0,0 .76,0|0,.52 .6,.52'), H: L('0,0 0,1|.78,0 .78,1|0,.5 .78,.5'), I: L('.05,0 .05,1'), K: L('0,0 0,1|.72,1 0,.45 .78,0'), L: L('0,1 0,0 .68,0'), M: L('0,0 .08,1 .48,.34 .88,1 .96,0'), N: L('0,0 0,1 .8,0 .8,1'), O: [ring(0.42, 0.42)],
  R: L('0,0 0,1 .54,1 .76,.82 .7,.6 .46,.5 0,.5|.42,.5 .82,0'), S: L('.76,.88 .46,1 .14,.9 .1,.68 .42,.52 .76,.36 .76,.12 .42,0 .02,.12'), T: L('0,1 .84,1|.42,1 .42,0'), U: L('0,1 0,.26 .18,.03 .56,.03 .76,.26 .76,1'), V: L('0,1 .42,0 .84,1'), 'Ü': L('0,.86 0,.24 .18,.02 .56,.02 .76,.24 .76,.86|.2,1.08 .2,1.14|.56,1.08 .56,1.14'),
  'П': L('0,0 0,1 .78,1 .78,0'), 'Р': L('0,0 0,1 .54,1 .78,.8 .7,.56 .46,.47 0,.47'), 'И': L('0,1 0,0 .78,1 .78,0'), 'Й': L('0,.9 0,0 .78,.9 .78,0|.2,1.16 .38,1.04 .56,1.16'), 'Л': L('0,0 .4,1 .8,0'), 'Ю': [...L('0,0 0,1|0,.5 .3,.5'), ring(0.66, 0.35)], 'Ч': L('0,1 .02,.6 .24,.45 .74,.5|.74,1 .74,0'), 'Я': L('.74,0 .74,1 .24,1 .02,.8 .07,.56 .32,.47 .74,.47|.38,.47 0,0'), 'Г': L('0,0 0,1 .68,1'), 'З': L('.05,.88 .38,1 .7,.85 .66,.6 .38,.53 .74,.4 .78,.15 .42,0 .03,.12')
};
for (const [a, b] of [['А', 'A'], ['В', 'B'], ['Е', 'E'], ['К', 'K'], ['М', 'M'], ['Н', 'H'], ['О', 'O'], ['С', 'C'], ['Т', 'T']]) G[a] = G[b];          // (Cyrillic letters that look the same)
const wide = (ch) => (ch === ' ' ? 0.45 : Math.max(...G[ch].flat().map((p) => p[0])));
function letter(pen, words, cx, cy, w, h, c, o) {                  // lines of words fitted into a box w × h round (cx, cy), climbing a little to the right
  const lines = words.split('/'), lh = h / lines.length, gap = 0.26, widths = lines.map((t) => [...t].reduce((s, ch) => s + wide(ch) + gap, -gap)), size = Math.min(lh / 1.42, w / Math.max(...widths)), r = rng(words.length * 7 + 3), tilt = (o && o.tilt) || 0;
  lines.forEach((t, i) => { let x = cx - widths[i] * size / 2; const y0 = cy + h / 2 - lh * (i + 0.5) - size / 2; for (const ch of t) { if (ch !== ' ') { const j = (r() - 0.5) * 0.12 * size, k = 0.94 + r() * 0.14; for (const s of G[ch]) pen.ink(s.map((p) => { const X = x + p[0] * size, Y = y0 + j + p[1] * size * k; return [X, Y + (X - cx) * tilt]; }), size * 0.13, c, { close: false, wobble: size * 0.035 }); } x += (wide(ch) + gap) * size; } });
}
export const TITLES = { sea: { en: 'BOOKS/ABOUT/THE SEA', de: 'BÜCHER/VOM/MEER', ru: 'КНИГИ/О/МОРЕ' }, adventures: { en: 'ADVEN/TURES', de: 'ABEN/TEUER', ru: 'ПРИКЛЮ/ЧЕНИЯ' }, animals: { en: 'ALL/ABOUT/ANIMALS', de: 'VON/TIEREN', ru: 'ПРО/ЗВЕРЕЙ' } };

// ── a hammock ── tied at a and b, sagging in the middle. It swings and dips when somebody lands on it; `on(u, v)` is a point of its cloth
// (u from a to b, v from the far edge −1 to the near edge 1), `lay(doll)` puts somebody in it.
export class Hammock {
  // {a, b, sag, w, look: [cloth, stripe], fine: drawn stripes (else cut ones), nap: a colour → a sleeper under a blanket}
  constructor(o) {
    this.a = o.a.clone(); this.b = o.b.clone(); this.sag = o.sag === undefined ? 1.6 : o.sag; this.w = o.w || 0.62; this.group = new Group(); const g = this.inner = new Group(); g.matrixAutoUpdate = false; this.group.add(g); this.axis = this.b.clone().sub(this.a).normalize(); this.ang = 0; this.v = 0; this.dip = 0; this.dv = 0; this.load = 0; this.seed = o.seed || 1; this.still = 0.035; this.mid = this.rest(0.5, 0, V(0, 0, 0));
    const nu = o.fine ? 56 : 40, nv = 10, p = [], uv = [], ix = [], q = V(0, 0, 0), look = o.look || ['#fbfbff', '#5f8fd6']; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { this.rest(i / nu, j / nv * 2 - 1, q); p.push(q.x, q.y, q.z); uv.push(i / nu, j / nv); if (i < nu && j < nv) { const c = i * (nv + 1) + j; ix.push(c, c + 1, c + nv + 1, c + 1, c + nv + 2, c + nv + 1); } }
    const edges = [-1, 1].map((v) => [rope(Array.from({ length: 15 }, (_, i) => this.rest(0.004 + i / 14 * 0.992, v, V(0, 0, 0))), 0.034, 40), INK, null]), ties = [this.a, this.b].map((e, i) => [new TorusGeometry(0.13, 0.045, 6, 12), '#f7f1e2', at(e.x, e.y, e.z, 0, Math.PI / 2 + (i ? 0.2 : -0.2), 0)]);
    if (o.fine) {
      const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals(); const pen = new Pen(9, 1.5, 100, 7), r = pen.r; pen.fill([[0, 0], [9, 0], [9, 1.5], [0, 1.5]], look[0]); for (let i = 0; i < 30; i++) pen.spray(r() * 9, r() * 0.5 + 0.9, 0.5, '#9fc4ee', 0.22);
      for (let i = -3; i < 66; i++) { const x = i * 0.145 + (r() - 0.5) * 0.03; pen.ink([[x, -0.05], [x + 0.12, 0.45], [x + 0.2, 1.0], [x + 0.36, 1.55]], 0.034 + r() * 0.018, look[1], { close: false, wobble: 0.012 }); } pen.speckle(0.12, '#ffffff');
      this.cloth = new Mesh(geo, paper({ map: pen.texture({ aniso: 8 }), side: DoubleSide, thin: 0.6, grain: 0.5, wrap: 0.5, emissive: '#8fa0b8', emissiveIntensity: 0.16 })); this.cloth.castShadow = this.cloth.receiveShadow = true; g.add(this.cloth, solid([...edges, ...ties]));
    } else {                                                          // far ones: one mesh, every stripe a strip of its own
      const strips = []; for (let i = 0; i < nu; i++) { const s = new BufferGeometry(), pp = [], xx = []; for (const k of [i, i + 1]) for (let j = 0; j <= nv; j += 2) { this.rest(k / nu, j / nv * 2 - 1, q); pp.push(q.x, q.y, q.z); } const m = nv / 2 + 1; for (let j = 0; j + 1 < m; j++) xx.push(j, j + 1, j + m, j + 1, j + m + 1, j + m); s.setAttribute('position', new Float32BufferAttribute(pp, 3)); s.setIndex(xx); s.computeVertexNormals(); strips.push([s, look[i % 2], null]); }
      const nap = []; if (o.nap) { // somebody fast asleep: a head on a pillow, a blanket with a hill in it, an arm hanging out
        const len = this.a.distanceTo(this.b), yaw = Math.atan2(-this.axis.z, this.axis.x), Q = (x, y, z) => this.rest(0.5 + x / len, 0, V(0, 0, 0)).add(V(-this.axis.z * z, y, this.axis.x * z)), put = (geo, col, x, y, z, sx, sy, sz, rx, rz) => { const e = Q(x, y, z), m = new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeRotationZ(rz || 0)).multiply(new Matrix4().makeRotationX(rx || 0)).scale(V(sx, sy, sz)); m.setPosition(e); nap.push([geo, col, m]); }, S = new SphereGeometry(1, 14, 10), skin = o.skin || '#ffd9bf';
        put(S, o.nap, 0.35, 0.24, 0, 0.92, 0.33, 0.42); put(S, o.nap, 0.95, 0.38, 0.05, 0.3, 0.24, 0.3); for (let i = 0; i < 3; i++) put(new TorusGeometry(1, 0.05, 5, 16), '#fffaf0', -0.05 + i * 0.36, 0.23, 0, 0.36, 0.36 - i * 0.02, 1, 0, 0); put(S, '#fffaf0', -1.02, 0.26, 0, 0.46, 0.17, 0.44); put(S, skin, -0.78, 0.5, 0, 0.36, 0.35, 0.36); put(S, o.hair || '#7a4a2c', -0.9, 0.53, 0, 0.35, 0.36, 0.385);
        for (const s of [-1, 1]) { put(new TorusGeometry(0.075, 0.016, 5, 9, Math.PI), INK, -0.62, 0.8, s * 0.13, 1, 1, 1, -Math.PI / 2 + 0.2, -0.5); put(S, '#f59a92', -0.53, 0.68, s * 0.2, 0.05, 0.05, 0.06); } put(S, skin, -0.44, 0.65, 0, 0.045, 0.05, 0.05); nap.push([rope([Q(-0.35, 0.36, 0.3), Q(-0.2, 0.62, 0.72), Q(-0.12, 0.42, 1.0), Q(-0.1, 0.02, 1.08)], 0.085, 10), skin, null]);
      }
      const m = solid([...strips, ...edges, ...ties, ...nap], { side: DoubleSide, thin: 0.3 }); g.add(m); this.cloth = m;
    }
    this.update(0.016, 0, 0.3);
  }
  rest(u, v, out) { const a = this.a, b = this.b, w = this.w * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.55) + 0.03, nx = -this.axis.z, nz = this.axis.x, l = Math.hypot(nx, nz) || 1; return out.set(lerp(a.x, b.x, u) + nx / l * v * w * 0.92, lerp(a.y, b.y, u) - 4 * this.sag * u * (1 - u) + Math.pow(Math.abs(v), 1.9) * w * 0.62, lerp(a.z, b.z, u) + nz / l * v * w * 0.92); }
  on(u, v, out) { return this.rest(u, v, out || V(0, 0, 0)).applyMatrix4(this.inner.matrix); }
  push(k) { this.v += k; } sit(k) { this.dv -= k; }
  // on their back, head towards a, a little turned to whoever looks; o: {u, up, tilt}
  lay(doll, o) { o = Object.assign({ u: 0.36, up: 0.2, tilt: 0.42 }, o || {}); const h = this.bed = new Group(), sc = doll.group.scale.x, p = this.rest(o.u, 0, V(0, 0, 0)), q = this.rest(o.u + 0.2, 0, V(0, 0, 0)), y = p.clone().sub(q).normalize(), z = V(0, 1, 0).multiplyScalar(Math.cos(o.tilt)).add(V(-this.axis.z, 0, this.axis.x).multiplyScalar(Math.sin(o.tilt))); z.addScaledVector(y, -z.dot(y)).normalize(); const x = V(0, 0, 0).crossVectors(y, z); h.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)); h.position.copy(p).addScaledVector(y, -1.0 * sc).add(V(0, o.up, 0)); doll.place(0, 0, 0, 0); h.add(doll.group); this.inner.add(h); return h; }
  update(dt, t, w) {
    const k = Math.min(dt, 0.04); this.v += (-this.ang * 5.4 - this.v * 0.5 + Math.sin(t * 0.8 + this.seed * 2) * this.still * (0.6 + (w || 0.3))) * k; this.ang = clamp(this.ang + this.v * k, -0.75, 0.75); this.dv += (-(this.dip + this.load * 0.09) * 60 - this.dv * 4.5) * k; this.dip += this.dv * k;
    const m = this.inner.matrix.makeRotationAxis(this.axis, this.ang), a = this.a, tx = a.x - (m.elements[0] * a.x + m.elements[4] * a.y + m.elements[8] * a.z), ty = a.y - (m.elements[1] * a.x + m.elements[5] * a.y + m.elements[9] * a.z), tz = a.z - (m.elements[2] * a.x + m.elements[6] * a.y + m.elements[10] * a.z); m.setPosition(tx, ty + this.dip, tz); this.inner.matrixWorldNeedsUpdate = true;
  }
}

// ── a bag of books ── hangs from a branch by its handles, its title written on it in big letters; books look out at the top
export class Bag {
  // {at: where it hangs, c: cloth, ink, title: a key of TITLES, lang, size, books: colours}
  constructor(o) {
    const s = this.s = o.size || 1; this.o = o; this.group = new Group(); this.group.position.copy(o.at); const g = this.body = new Group(); g.scale.setScalar(s); this.group.add(g); this.a = { x: 0, z: 0, vx: 0, vz: 0 }; this.gape = 0; this.k = 0; this.seed = o.seed || 1; this.lang = o.lang || 'en';
    const W = 1.12, H = 1.12, top = -0.5, nu = 12, nv = 12, P = (u, v, sd) => { const c = Math.sin(Math.PI * clamp(u, 0, 1)), low = clamp01(1 - v / 0.22), x = (u - 0.5) * W * (0.93 + 0.12 * Math.sin(Math.PI * (1 - v) * 0.8)) * (1 - 0.16 * low * low), z = sd * (0.03 + 0.21 * Math.pow(c, 0.55) * (0.32 + 0.68 * Math.sin(Math.PI * Math.min(1, 0.1 + (1 - v) * 0.86)))); return [x, top - H * (1 - v) + 0.035 * low * Math.cos((u - 0.5) * 6), z]; };
    const face = (sd) => { const p = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...P(i / nu, j / nv, sd)); uv.push(i / nu, j / nv); if (i < nu && j < nv) { const c = j * (nu + 1) + i; if (sd > 0) ix.push(c, c + 1, c + nu + 1, c + 1, c + nu + 2, c + nu + 1); else ix.push(c, c + nu + 1, c + 1, c + 1, c + nu + 1, c + nu + 2); } } const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(p, 3)); q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); return q; };
    const front = face(1), back = face(-1); this.front = new Mesh(front, paper({ map: this._draw(this.lang), side: DoubleSide, grain: 0.8, crayon: 0.25, wrap: 0.42, thin: 0.15 })); this.front.castShadow = this.front.receiveShadow = true; g.add(this.front);
    const hd = (z) => rope([V(-0.27, top - 0.04, z), V(-0.25, top + 0.22, z * 0.8), V(-0.1, top + 0.52, z * 0.3), V(0.1, top + 0.52, z * 0.3), V(0.25, top + 0.22, z * 0.8), V(0.27, top - 0.04, z)], 0.036, 22), hands = [hd(0.13), hd(-0.13)], r = rng(this.seed * 13);
    g.add(solid([[back, tint(o.c, -0.12), null], ...hands.map((h) => [h, tint(o.c, -0.04), null])], { side: DoubleSide })); this.books = new Group(); const bs = (o.books || ['#3f7fae', '#c9473c', '#f2c13c', '#4f9a5a', '#8a5ab0']).map((c, i, a) => { const x = (i - (a.length - 1) / 2) * 0.17, h = 0.26 + r() * 0.14, t = 0.1 + r() * 0.04; return [[new BoxGeometry(t, h + 0.4, 0.24), c, at(x, top + h * 0.5 - 0.2, 0, (r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.2)], [new BoxGeometry(t * 0.7, h + 0.38, 0.215), '#fbf4e2', at(x, top + h * 0.5 - 0.185, 0.02, 0, 0, 0)]]; }).flat(); this.books.add(solid(bs)); g.add(this.books); for (const m of [g.children[1], this.books.children[0]]) m.castShadow = false;      // (the front is shadow enough)
    const all = mergeGeometries([front, back].map((q) => { const e = q.clone(); e.deleteAttribute('uv'); return e; })); g.add(marker(all, 0.045), marker(mergeGeometries(hands), 0.026)); this.halo = new Halo({ r: 1.3, color: '#ffdf8a', power: 0 }); this.halo.group.position.y = top + 0.15; g.add(this.halo.group);
  }
  _draw(lang) {
    const o = this.o, W = 1.12, H = 1.12, p = new Pen(W, H, 260, this.seed), r = p.r, k = TITLES[o.title][lang] || TITLES[o.title].en; p.fill([[0, 0], [W, 0], [W, H], [0, H]], o.c); for (let i = 0; i < 12; i++) p.spray(r() * W, r() * H, 0.3 + r() * 0.3, tint(o.c, i % 2 ? 0.1 : -0.12), 0.35); p.spray(W * 0.5, 0.0, 0.6, tint(o.c, -0.2), 0.4); p.hatch([[0, 0], [W, 0], [W, H], [0, H]], tint(o.c, 0.12), 0.25, 0.03, 0.9);
    p.ink([[0.02, H - 0.1], [W * 0.5, H - 0.115], [W - 0.02, H - 0.1]], 0.014, hex(INK, 0.55), { close: false }); for (let i = 0; i < 17; i++) p.ink([[0.05 + i * 0.062, H - 0.06], [0.08 + i * 0.062, H - 0.06]], 0.012, hex('#ffffff', 0.7), { close: false });
    letter(p, k, W / 2, H * 0.47, W * 0.8, H * 0.62, o.ink || INK, { tilt: o.tilt === undefined ? 0.1 : o.tilt }); return p.texture({ aniso: 8 });
  }
  say(lang) { if (lang === this.lang) return; this.lang = lang; const m = this.front.material, q = m.map; m.map = this._draw(lang); m.needsUpdate = true; if (q) q.dispose(); }
  push(x, z) { this.a.vx += x; this.a.vz += z || 0; }
  // the mouth of the bag, in the world
  mouth(out) { this.group.updateMatrixWorld(); return (out || V(0, 0, 0)).set(0, -0.42, 0).applyMatrix4(this.body.matrixWorld); }
  rim(out) { this.group.updateMatrixWorld(); return (out || V(0, 0, 0)).set(0.02, -0.0, 0.1).applyMatrix4(this.body.matrixWorld); }
  update(dt, t, w) { const a = this.a, k = Math.min(dt, 0.04); a.vz += (-a.z * 13 - a.vz * 1.5 + Math.sin(t * 1.1 + this.seed) * 0.12 * (w || 0.3)) * k; a.z += a.vz * k; a.vx += (-a.x * 13 - a.vx * 1.6) * k; a.x += a.vx * k; this.body.rotation.set(a.x, 0, a.z); this.k += (this.gape - this.k) * (1 - Math.exp(-dt * 7)); this.body.scale.set(this.s * (1 + 0.06 * this.k), this.s * (1 - 0.03 * this.k), this.s * (1 + 0.25 * this.k)); this.halo.k.value = 0.5 * this.k; }
}

// ── books that fly ── a small flock: they burst out of a bag, beat their covers, circle, and sit down like birds on a branch, half open
const M = new Matrix4(), M2 = new Matrix4(), Q = new Quaternion(), Q2 = new Quaternion(), S1 = V(1, 1, 1), P1 = V(0, 0, 0), X1 = V(0, 0, 0), Y1 = V(0, 0, 0), Z1 = V(0, 0, 0), AZ = V(0, 0, 1), AX = V(1, 0, 0), HALF = new Quaternion(0, 1, 0, 0);
export class BookFlock {
  constructor(n, o) {
    o = o || {}; this.n = n; this.group = new Group(); const w = 0.21, h = 0.3, half = (parts) => tinted(parts), cs = o.colors || ['#c9473c', '#3f7fae', '#f2c13c', '#4f9a5a', '#8a5ab0', '#ef7f3a', '#e87fae', '#2f8f8a'], mk = (geo, mat) => { const m = new InstancedMesh(geo, mat, n * 2); m.instanceMatrix.setUsage(DynamicDrawUsage); m.boundingSphere = new Sphere(V(0, 0, 0), 1e5); m.castShadow = true; this.group.add(m); return m; };
    // half a book: the spine on z, the cover towards +x, pages on top of it
    this.cover = mk(new BoxGeometry(w, 0.016, h).translate(w / 2, 0, 0), paper({ grain: 0.6, wrap: 0.4 })); this.pages = mk(half([[new BoxGeometry(w * 0.93, 0.035, h * 0.92).translate(w * 0.465, 0.024, 0), '#fff8e6', null], ...Array.from({ length: 5 }, (_, i) => [new PlaneGeometry(w * 0.62, 0.012).rotateX(-Math.PI / 2).translate(w * 0.5, 0.0425, (i - 2) * 0.045), '#a99a88', null])]), paper({ vertexColors: true, grain: 0.3, wrap: 0.45, thin: 0.3 }));
    const c = new Color(); this.b = Array.from({ length: n }, (_, i) => { for (const k of [0, 1]) this.cover.setColorAt(i * 2 + k, c.set(cs[i % cs.length])); return { on: false, p: V(0, 0, 0), v: V(0, 0, 0), ph: Math.random() * 6, yaw: 0, open: 0, s: 0.0, to: null, sit: null, t: 0, i }; }); this.t = 0; this.update(0.01);
  }
  // k books out of the mouth of a bag; home(i): Vector3 where each sits down in the end · round: {at, r} they circle there first
  burst(from, home, o) { o = o || {}; let k = 0; for (const b of this.b) { if (b.on || k >= (o.n || this.n)) continue; b.on = true; b.p.copy(from); b.v.set((Math.random() - 0.5) * 2.4, 3.4 + Math.random() * 1.6, 1.6 + Math.random() * 1.4); b.s = 0.2; b.t = -k * 0.07; b.to = home(k); b.sit = null; b.round = o.round || { at: from, r: 1.6 }; b.life = (o.life || 2.6) + k * 0.22; b.k = k; k++; } return k; }
  // everybody up again, to other places
  up(home) { this.b.forEach((b) => { if (b.on) { b.to = home(b.k); b.sit = null; b.t = 0; b.life = 0.5 + b.k * 0.15; b.v.y += 2; } }); }
  hide() { for (const b of this.b) b.on = false; }
  get free() { return this.b.filter((b) => !b.on).length; }
  update(dt) {
    this.t += dt; const t = this.t; let any = false; for (const b of this.b) {
      const i = b.i * 2; if (!b.on) { if (b.zero) continue; b.zero = true; M.makeScale(0, 0, 0); for (const k of [0, 1]) { this.cover.setMatrixAt(i + k, M); this.pages.setMatrixAt(i + k, M); } any = true; continue; }
      b.zero = false; b.t += dt; any = true; let lift, roll = 0; if (b.t < 0) { lift = 1.35; }
      else if (b.sit) { b.p.lerp(b.sit, 1 - Math.exp(-dt * 9)); b.v.set(0, 0, 0); b.open += (0.95 + 0.12 * Math.sin(t * 0.9 + b.ph) - b.open) * (1 - Math.exp(-dt * 5)); lift = b.open; b.yaw += (0.5 * Math.sin(b.ph) - b.yaw) * (1 - Math.exp(-dt * 3)); }   // (settled on its spine, covers half raised, like a bird that has just sat down)
      else {
        b.s += (1 - b.s) * (1 - Math.exp(-dt * 5)); const g = P1, late = b.t > b.life; if (late) g.copy(b.to); else { const a = t * 2.1 + b.k * 1.3, r = b.round.r; g.copy(b.round.at).add(X1.set(Math.cos(a) * r, 0.9 + Math.sin(a * 1.7) * 0.4 + b.k * 0.05, Math.sin(a) * r * 0.6 + 0.8)); }
        X1.copy(g).sub(b.p); const d = X1.length(); if (late && d < 0.12) { b.sit = b.to; b.open = 0; } X1.multiplyScalar(late ? 3.0 : 2.4); if (X1.length() > 5.2) X1.setLength(5.2); b.v.lerp(X1, 1 - Math.exp(-dt * 3.4)); b.p.addScaledVector(b.v, dt); lift = 0.35 + 0.85 * Math.sin(t * 15 + b.ph); roll = clamp(-b.v.x * 0.09, -0.5, 0.5); const w = Math.atan2(b.v.x, b.v.z); if (Math.hypot(b.v.x, b.v.z) > 0.5) b.yaw += Math.atan2(Math.sin(w - b.yaw), Math.cos(w - b.yaw)) * (1 - Math.exp(-dt * 6));
      }
      Q.setFromAxisAngle(Y1.set(0, 1, 0), b.yaw); Q2.setFromAxisAngle(AX, b.sit ? 0 : clamp(-b.v.y * 0.08, -0.5, 0.5)); Q.multiply(Q2); Q2.setFromAxisAngle(AZ, roll); Q.multiply(Q2); const s = b.t < 0 ? 0.001 : b.s; for (const k of [0, 1]) { Q2.setFromAxisAngle(AZ, k ? lift : -lift); if (!k) Q2.multiply(HALF); M.compose(b.p, Q, S1.setScalar(s)); M.multiply(M2.makeRotationFromQuaternion(Q2)); this.cover.setMatrixAt(i + k, M); this.pages.setMatrixAt(i + k, M); } S1.set(1, 1, 1);
    }
    if (any) { this.cover.instanceMatrix.needsUpdate = this.pages.instanceMatrix.needsUpdate = true; if (this.cover.instanceColor && !this._c) { this._c = true; this.cover.instanceColor.needsUpdate = true; } }
  }
}

// ── a page of night ── stands up in an open book: navy paper with gold flecks, cut round at the top, and on it a tale in chalk light
let NIGHT = null;
export class NightPage {
  constructor(tale, o) {
    o = o || {}; const s = this.s = o.size || 1; this.group = new Group(); this.fold = new Group(); this.group.add(this.fold);
    if (!NIGHT) { const p = new Pen(2.4, 2.4, 128, 12), r = p.r; p.fill([[0, 0], [2.4, 0], [2.4, 2.4], [0, 2.4]], '#0d1a55'); for (let i = 0; i < 16; i++) p.spray(r() * 2.4, r() * 2.4, 0.4 + r() * 0.5, ['#1c3488', '#0a1240', '#28459e'][i % 3], 0.5); for (let i = 0; i < 90; i++) { const x = r() * 2.4, y = r() * 2.4, q = 0.006 + r() * r() * 0.022; p.fill([[x - q, y], [x, y - q], [x + q, y], [x, y + q]], r() < 0.75 ? '#ffd35a' : '#ffffff'); } p.speckle(0.25, '#3a58b8'); NIGHT = p.texture(); NIGHT.userData.keep = true; }
    const pts = [[-1.12, 0], [1.12, 0], [1.12, 1.1]]; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI, b = 1 + 0.03 * Math.sin(i * 2.4); pts.push([Math.cos(a) * 1.12 * b, 1.1 + Math.sin(a) * 1.0 * b]); } pts.push([-1.12, 1.1]);
    const m = sheet(outline(pts, { jitter: 0.02, seed: 4 }), 0.05, paper({ map: NIGHT, grain: 0.6, wrap: 0.5, emissive: '#1a2c7a', emissiveIntensity: 0.35 }), { uv: [-1.2, -0.05, 2.4, 2.4] }); this.fold.add(m); this.chalk = new Chalk(tale.art, { size: 0.84, width: 0.04, glow: 0.9, drift: 0.012 }); this.chalk.group.position.set(0, 1.06, 0.09); this.fold.add(this.chalk.group); this.halo = new Halo({ r: 1.7, color: '#bcd2ff', power: 0 }); this.halo.group.position.set(0, 1.1, -0.05); this.group.add(this.halo.group); this.k = 0; this.up = 0; this.group.scale.setScalar(s); this.update(0.01);
  }
  update(dt) { this.k += (this.up - this.k) * (1 - Math.exp(-dt * 5)); const e = ease.outBack(clamp01(this.k)); this.fold.rotation.x = -(1 - e) * 1.5; this.fold.visible = this.k > 0.02; this.fold.scale.setScalar(0.3 + 0.7 * clamp01(e)); this.halo.k.value = 0.35 * this.k; this.chalk.update(dt); }
}

// ── a book in somebody's hands ── it follows the two hands; `turn()` turns a page, `on` = false: no book (yet)
export class Held {
  constructor(doll, o) {
    this.d = doll; this.o = o = o || {}; this.group = new Group(); this.size = 1; this.on = o.on !== false; this.k = this.on ? 1 : 0; this.t = 0; this.flip = 1; const c = o.c || '#c9473c', w = 0.21, h = 0.29, an = 0.5, half = (q) => [[new BoxGeometry(w, 0.014, h), c, at(q * w / 2 * Math.cos(an), w / 2 * Math.sin(an), 0, 0, 0, q * an)], [new BoxGeometry(w * 0.93, 0.03, h * 0.93), '#fff8e6', at(q * (w / 2 * Math.cos(an) - 0.02 * Math.sin(an)), w / 2 * Math.sin(an) + 0.02 * Math.cos(an), 0, 0, 0, q * an)], ...Array.from({ length: 6 }, (_, i) => [new PlaneGeometry(w * (0.68 - (i % 3) * 0.12), 0.011).rotateX(-Math.PI / 2), '#8f8072', at(q * (w / 2 * Math.cos(an) - 0.0362 * Math.sin(an)), w / 2 * Math.sin(an) + 0.0362 * Math.cos(an), (i - 2.5) * 0.038, 0, 0, q * an)])];
    const m = this.mesh = solid([...half(-1), ...half(1)]); m.add(marker(mergeGeometries([half(-1)[0], half(1)[0]].map(([g, , M0]) => { const q = g.clone().applyMatrix4(M0); q.deleteAttribute('uv'); return q; })), 0.012)); this.group.add(m); this.page = new Group(); const pg = new Mesh(new PlaneGeometry(w * 0.92, h * 0.9).rotateX(-Math.PI / 2).translate(w * 0.46, 0, 0), paper({ color: '#fff8e6', side: DoubleSide, thin: 0.4, grain: 0.3 })); this.page.add(pg); this.page.position.y = 0.036; this.page.rotation.z = an; this.group.add(this.page); this.an = an;
    this.lower = 0; this.hold(this.on);
  }
  turn() { this.flip = 0; }
  hold(on) { this.on = on; if (on) for (const n of ['L', 'R']) this.d.arms[n] = V(0, 0, 0); return this; }                    // (the arms belong to the book while there is one)
  // the hands hold it before the face; `lower` 0 … 1: it sinks onto the chest
  update(dt) {
    this.t += dt; const d = this.d, D = d.d, lie = this.o.lie, k = this.lower, sit = this.d.pose === 'sit' ? D.hip - D.lr - 0.03 : 0, y = D.chest - sit + lerp(lie ? 0.2 : -0.07, lie ? -0.06 : -0.2, k), z = lerp(lie ? 0.34 : 0.31, lie ? 0.19 : 0.26, k) + 0.008 * Math.sin(this.t * 1.3); this.k += ((this.on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 7)); this.group.visible = this.k > 0.02;
    this.group.position.set(0, y, z); this.group.rotation.set(lerp(lie ? -1.25 : 0.5, lie ? -1.5 : 0.1, k), 0, 0); this.group.scale.setScalar(Math.max(0.01, this.k) * this.size * 0.96); if (this.on) for (const [n, s] of [['L', 1], ['R', -1]]) { const a = d.arms[n]; if (a && a.isVector3) d.group.localToWorld(a.set(s * 0.165, y - 0.045, z - 0.03)); }
    if (this.flip < 1) { this.flip = Math.min(1, this.flip + dt / 0.8); const u = smooth(this.flip); this.page.rotation.z = lerp(this.an, Math.PI - this.an, u); this.page.scale.y = 1; if (this.flip >= 1) this.page.rotation.z = this.an; }
  }
}

// ── nests ── wound from twigs, with something soft in the middle
export function nest(x, y, z, s, seed) {
  const r = rng((seed || 1) * 51), p = [], c = ['#8a5a34', '#a9744a', '#6b4328', '#c79a5e', '#94713a']; for (let i = 0; i < 40; i++) { const k = i / 40, R = lerp(0.33, 0.54, Math.pow(k, 0.7)) + (r() - 0.5) * 0.05, h = lerp(-0.24, 0.12, k) + (r() - 0.5) * 0.05; p.push([new TorusGeometry(R, 0.016 + r() * 0.012, 4, 9, 1.3 + r() * 1.9), c[i % 5], at(0, h, 0, Math.PI / 2 + (r() - 0.5) * 0.26, (r() - 0.5) * 0.26, r() * TAU)]); }
  for (let i = 0; i < 7; i++) { const a = r() * TAU; p.push([new CylinderGeometry(0.008, 0.014, 0.34, 4), c[i % 5], at(Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55, (r() - 0.5) * 0.7, 0, 1.2 * Math.cos(a) * -1)]); }
  p.push([new SphereGeometry(0.5, 16, 6, 0, TAU, Math.PI * 0.5, Math.PI * 0.5).scale(1, 0.62, 1).translate(0, 0.06, 0), '#5e3a24', null], [new SphereGeometry(0.4, 14, 6).scale(1, 0.24, 1).translate(0, -0.03, 0), '#f4e6c8', null]); const m = solid(p, { grain: 0.9, side: DoubleSide }); m.position.set(x, y, z); m.scale.setScalar(s || 1); m.castShadow = false; return m;
}

// ── the scarf ── knitted for the tree, and long enough: it winds round the trunk wherever the bird has flown with its end
let KNIT = null;
function knit() {
  if (KNIT) return KNIT; const w = 128, h = 1024, c = canvas(w, h), x = c.getContext('2d'), cs = ['#e2453a', '#fff3dc', '#f6b92f', '#3f7fd0', '#fff3dc', '#ef7a3a', '#54a85a', '#fff3dc', '#e2453a', '#8a5ab8', '#f7d04a', '#3f7fd0'], n = cs.length, b = h / n;
  for (let i = 0; i < n; i++) { x.fillStyle = cs[i]; x.fillRect(0, i * b, w, b + 1); } x.lineCap = 'round'; for (let j = 0; j < h / 10.66; j++) for (let i = 0; i < 8; i++) { const X = i * 16, Y = j * 10.66; x.strokeStyle = 'rgba(20,10,30,.24)'; x.lineWidth = 3; x.beginPath(); x.moveTo(X + 1, Y); x.lineTo(X + 8, Y + 9); x.lineTo(X + 15, Y); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 2; x.beginPath(); x.moveTo(X + 3, Y - 3); x.lineTo(X + 8, Y + 4); x.lineTo(X + 13, Y - 3); x.stroke(); }
  KNIT = picture(c, { aniso: 8 }); KNIT.wrapS = KNIT.wrapT = 1000; KNIT.userData.keep = true; return KNIT;
}
const ACROSS = 5, FREE = 22, PERIOD = 6.4;
export class Scarf {
  // trunk: { x(y), z(y), R(y) } (where the trunk is and how thick) · from: {a, y} the first turn starts here
  constructor(trunk, o) {
    o = o || {}; this.tr = trunk; this.w = o.w || 0.94; this.max = o.max || 420; this.pts = []; this.end = null; this.t = 0; this.group = new Group(); const n = this.max + FREE + 1, g = this.geo = new BufferGeometry(), ix = []; this.pos = new Float32Array(n * ACROSS * 3); this.nor = new Float32Array(n * ACROSS * 3); this.uv = new Float32Array(n * ACROSS * 2);
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < ACROSS; j++) { const c = i * ACROSS + j; ix.push(c, c + 1, c + ACROSS, c + 1, c + ACROSS + 1, c + ACROSS); } this.aP = new Float32BufferAttribute(this.pos, 3); this.aN = new Float32BufferAttribute(this.nor, 3); this.aU = new Float32BufferAttribute(this.uv, 2); for (const [k, q] of [['position', this.aP], ['normal', this.aN], ['uv', this.aU]]) { q.setUsage(DynamicDrawUsage); g.setAttribute(k, q); } this.pos = this.aP.array; this.nor = this.aN.array; this.uv = this.aU.array; g.setIndex(ix); g.setDrawRange(0, 0); g.boundingSphere = new Sphere(V(0, 25, 0), 60);
    this.mesh = new Mesh(g, paper({ map: knit(), side: DoubleSide, grain: 0.7, scale: 1.4, wrap: 0.45, thin: 0.15, rim: 0.4 })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.group.add(this.mesh); this.len = 0; this.done = 0; this.start(o.from || { a: 0.2, y: 1.2 });
  }
  start(p) { this.pts = [{ a: p.a, y: p.y, l: 0 }]; this.len = 0; this.done = 0; }
  _on(a, y, lift, out) { const T = this.tr, r = T.R(y, a) + lift; return out.set(T.x(y) + Math.sin(a) * r, y, T.z(y) + Math.cos(a) * r); }
  // the bird is at angle a (going on past a full turn), height y: the scarf follows on the bark, and comes off again if it flies back
  wind(a, y) {
    const P = this.pts, q = P[P.length - 1], T = this.tr, r = T.R(y, a), d = (p) => Math.hypot((p.a - a) * r, p.y - y); if (P.length > 6 && d(P[P.length - 5]) < d(q) * 0.8) { P.length -= 4; this.done = Math.min(this.done, P.length - 2); return; }
    let k = d(q), guard = 0; while (k > 0.26 && P.length < this.max && guard++ < 12) { const e = P[P.length - 1], f = Math.min(1, 0.24 / k); P.push({ a: lerp(e.a, a, f), y: lerp(e.y, y, f), l: e.l + 0.24 }); k = d(P[P.length - 1]); }
  }
  // all of it at once: a neat spiral from y0 to y1
  lay(a0, y0, y1, turns) { this.start({ a: a0, y: y0 }); for (let i = 1; i <= 400; i++) { const u = i / 400; this.wind(a0 + turns * TAU * u, lerp(y0, y1, u)); } return this; }
  // one row across, every stitch of it on the bark itself (the foot of the tree is far from round)
  _lie(i, p, q, o, n) { const r = this.tr.R(p.y, p.a) + 0.1; let u = (q.a - o.a) * r, v = q.y - o.y; const l = Math.hypot(u, v) || 1; u /= l; v /= l; const w = this.w * Math.min(1, 0.55 + i * 0.1); for (let j = 0; j < ACROSS; j++) { const e = j / (ACROSS - 1) * 2 - 1, k = i * ACROSS + j, c = this._on(p.a + v * e * w / 2 / r, p.y - u * e * w / 2, 0.09 + 0.05 * (1 - e * e), X1); this.pos[k * 3] = c.x; this.pos[k * 3 + 1] = c.y; this.pos[k * 3 + 2] = c.z; this.nor[k * 3] = n.x + v * e * 0.4 * Math.cos(p.a); this.nor[k * 3 + 1] = n.y - u * e * 0.4; this.nor[k * 3 + 2] = n.z - v * e * 0.4 * Math.sin(p.a); this.uv[k * 2] = e * 0.5 + 0.5; this.uv[k * 2 + 1] = p.l / PERIOD; } }
  _row(i, c, t, n, l, w, cup) { const b = X1.crossVectors(n, t).normalize(); for (let j = 0; j < ACROSS; j++) { const v = j / (ACROSS - 1) * 2 - 1, k = i * ACROSS + j, e = cup * (1 - v * v); this.pos[k * 3] = c.x + b.x * v * w / 2 + n.x * e; this.pos[k * 3 + 1] = c.y + b.y * v * w / 2 + n.y * e; this.pos[k * 3 + 2] = c.z + b.z * v * w / 2 + n.z * e; this.nor[k * 3] = n.x + b.x * v * 0.45; this.nor[k * 3 + 1] = n.y + b.y * v * 0.45; this.nor[k * 3 + 2] = n.z + b.z * v * 0.45; this.uv[k * 2] = v * 0.5 + 0.5; this.uv[k * 2 + 1] = l / PERIOD; } }
  update(dt) {
    this.t += dt; const P = this.pts, n = P.length, A = Y1, B = Z1, T = P1, N = this._n || (this._n = V(0, 0, 0)); if (n < 2 && !this.end) { this.geo.setDrawRange(0, 0); return; }
    for (let i = Math.max(0, Math.min(this.done, n - 1) - 2); i < n; i++) { const p = P[i], q = P[Math.min(n - 1, i + 1)], o = P[Math.max(0, i - 1)]; this._on(q.a, q.y, 0.1, A); this._on(o.a, o.y, 0.1, B); T.copy(A).sub(B); if (T.lengthSq() < 1e-8) T.set(0, 1, 0); T.normalize(); N.set(Math.sin(p.a), 0, Math.cos(p.a)); N.addScaledVector(T, -N.dot(T)).normalize(); this._lie(i, p, q, o, N); } this.done = n;
    let rows = n; if (this.end) {                                    // the loose piece between the bark and the beak: pulled, and blown about a little
      const e = this.end(this._e || (this._e = V(0, 0, 0))), p = P[n - 1], o = P[Math.max(0, n - 4)], a = this._a || (this._a = V(0, 0, 0)), d = this._d || (this._d = V(0, 0, 0)), c = this._c || (this._c = V(0, 0, 0)), h = this._h || (this._h = V(0, 0, 0)); this._on(p.a, p.y, 0.12, a); this._on(o.a, o.y, 0.12, d); d.subVectors(a, d); if (d.lengthSq() < 1e-6) d.set(Math.sin(p.a), 0.3, Math.cos(p.a)); d.normalize(); const L = a.distanceTo(e), u0 = V0a.copy(d).multiplyScalar(L * 0.34).add(a), u1 = V0b.copy(e).lerp(a, 0.3); u1.y -= Math.min(0.9, L * 0.16); let l = p.l; h.copy(a);
      for (let k = 1; k <= FREE; k++) { const u = k / FREE, q = 1 - u, w0 = q * q * q, w1 = 3 * q * q * u, w2 = 3 * q * u * u, w3 = u * u * u, amp = 0.16 * Math.sin(Math.PI * u) * Math.min(1, L * 0.25); c.set(a.x * w0 + u0.x * w1 + u1.x * w2 + e.x * w3, a.y * w0 + u0.y * w1 + u1.y * w2 + e.y * w3 + amp * Math.sin(this.t * 6 - u * 9), a.z * w0 + u0.z * w1 + u1.z * w2 + e.z * w3); T.copy(c).sub(h); const dl = T.length(); if (dl > 1e-5) T.divideScalar(dl); else T.copy(d); l += dl; h.copy(c); N.set(Math.sin(p.a), 0, Math.cos(p.a)).lerp(Y1.set(0.15 * Math.sin(this.t * 5 - u * 7), 1, 0.2), smooth(u)); N.addScaledVector(T, -N.dot(T)).normalize(); this._row(n - 1 + k, c, T, N, l, this.w * lerp(1, 0.2, smooth(clamp01((u - 0.2) / 0.75))), 0.05); } rows = n + FREE;
    }
    this.geo.setDrawRange(0, Math.max(0, rows - 1) * (ACROSS - 1) * 6); this.aP.needsUpdate = this.aN.needsUpdate = this.aU.needsUpdate = true;
  }
}
const V0a = V(0, 0, 0), V0b = V(0, 0, 0);

// ── a doll of fewer pieces ── a doll is some twenty small meshes; whatever moves together and is one plain colour becomes one of them
// (cast: how many of them throw a shadow, the largest first)
export function thrifty(doll, o) {
  o = o || {}; const mat = paper({ vertexColors: true, grain: 0.55, scale: 1.6, wrap: 0.44, rim: 0.5, side: DoubleSide }), nodes = [], ones = []; doll.group.traverse((x) => { if (x.isGroup) nodes.push(x); });
  for (const g of nodes) {
    const take = g.children.filter((m) => m.isMesh && !m.material.map && !m.material.transparent && m !== doll.face); if (take.length < 1) continue; const list = [], walk = (m, M0) => { m.updateMatrix(); const W = M0 ? M0.clone().multiply(m.matrix) : m.matrix.clone(); const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); q.applyMatrix4(W); const n = q.attributes.position.count, c = new Float32Array(n * 3), k = m.material.color, vc = m.material.vertexColors && q.attributes.color; for (let i = 0; i < n; i++) { c[i * 3] = k.r * (vc ? vc.getX(i) : 1); c[i * 3 + 1] = k.g * (vc ? vc.getY(i) : 1); c[i * 3 + 2] = k.b * (vc ? vc.getZ(i) : 1); } for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a); q.setAttribute('color', new Float32BufferAttribute(c, 3)); list.push(q); for (const ch of m.children) if (ch.isMesh) walk(ch, W); };
    for (const m of take) walk(m, null); const one = new Mesh(mergeGeometries(list), mat); one.castShadow = g === doll.skull || o.shadow === 'all' || take.length > 1; one.receiveShadow = true; one.geometry.computeBoundingSphere(); if (one.castShadow) ones.push(one); for (const m of take) { if (m === doll.arm.L.h || m === doll.arm.R.h) m.visible = false; else g.remove(m); } g.add(one);           // (the hands stay where they are, unseen: scenes ask for them)
  }
  ones.sort((a, b) => b.geometry.boundingSphere.radius - a.geometry.boundingSphere.radius).slice(o.cast || 99).forEach((m) => { m.castShadow = false; }); return doll;
}
export { solid, rope, INK };
