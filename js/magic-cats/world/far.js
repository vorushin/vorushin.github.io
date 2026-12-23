// Magic cats — the rest of the town: street behind street of little houses and hundreds of trees, joined crown to crown, all of it a few
// instanced meshes. Close to the ground it is the depth behind the first row of houses; from above it is the answer to "why are
// there so many trees in this town".

import { Group, InstancedMesh, BoxGeometry, IcosahedronGeometry, CylinderGeometry, BufferGeometry, Float32BufferAttribute, Matrix4, Quaternion, Euler, Vector3, Color, Sphere, mergeGeometries } from '../../vendor/three.min.js';
import { paper } from '../engine/shade.js';
import { Pen, arch } from './kit.js';
import { GREENS } from './tree.js';
import { rng, lerp, clamp01, TAU } from '../util.js';

const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), C = new Color(), D = new Color();
const WALLS = ['#f2a9cf', '#7ba4e6', '#f0c667', '#8fd0b4', '#b9a2e6', '#f5a77e', '#58a5ae', '#f3e2bd', '#c46a62', '#9cc46a'], ROOFS = ['#c4553d', '#5f6cb0', '#d98a3f', '#a34a6c', '#4f7fae', '#7a4a5e', '#e9e6f2'];

function crown(seed) { // a few balls, darker below, lighter on top
  const r = rng(seed), g = []; for (let i = 0; i < 6; i++) { const b = new IcosahedronGeometry(i ? 0.56 + r() * 0.12 : 0.8, 1), a = i / 5 * TAU; if (i) b.translate(Math.cos(a) * 0.56, (r() - 0.4) * 0.34, Math.sin(a) * 0.5); else b.scale(1.05, 0.86, 1); b.deleteAttribute('uv'); g.push(b); }
  const m = mergeGeometries(g), p = m.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = lerp(0.5, 1.22, clamp01((p.getY(i) + 0.75) / 1.5)) * (0.88 + r() * 0.24); c.push(k, k, k); } m.setAttribute('color', new Float32BufferAttribute(c, 3)); return m;
}
function facade(seed, lit) { const w = 2, h = 3, u = 72, pen = new Pen(w, h, u, seed), r = rng(seed); pen.fill([[0, 0], [w, 0], [w, h], [0, h]], '#ffffff'); pen.spray(w / 2, 0, 1.4, '#8f86a8', 0.4); for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) { const q = arch(0.52 + x * 0.96, 0.32 + y * 0.92, 0.46, 0.58, { round: r() < 0.6 ? 1 : 0.4 }); pen.fill(q, '#4a1f33'); pen.ink(q, 0.055, '#1c1626'); } pen.ink([[0.03, 0.02], [w - 0.03, 0.02], [w - 0.03, h - 0.03], [0.03, h - 0.03]], 0.06, '#1c1626'); const map = pen.texture(); const e = new Pen(w, h, u, seed); e.fill([[0, 0], [w, 0], [w, h], [0, h]], '#000000'); for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) if (r() < lit) e.fill(arch(0.52 + x * 0.96, 0.32 + y * 0.92, 0.43, 0.55, { round: 1 }), '#ffc84a'); return { map, glow: e.texture() }; }
function roofGeo() { const g = new BufferGeometry(), a = [-0.56, 0, 0.56], b = [0.56, 0, 0.56], c = [0.56, 0, -0.56], d = [-0.56, 0, -0.56], e = [-0.56, 1, 0], f = [0.56, 1, 0], p = [...a, ...b, ...f, ...a, ...f, ...e, ...c, ...d, ...e, ...c, ...e, ...f, ...d, ...a, ...e, ...b, ...c, ...f]; g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }

export class FarTown {
  // o: {x0, x1, rows: [z, …] of streets, orchard: true → trees only, tier, seed, clear(x, z) → true where nothing may stand, lit: how many windows are bright}
  constructor(o) {
    const r = rng(o.seed || 41), G = this.group = new Group(), trees = [], houses = [], k = o.tier ? lerp(0.6, 1, o.tier.leaves) : 1, W = o.x1 - o.x0;
    for (const z of o.rows) { let x = o.x0 + r() * 2; while (x < o.x1) { const w = 3 + r() * 1.7; if (!o.orchard && !(o.clear && o.clear(x + w / 2, z)) && r() < 0.86) houses.push([x + w / 2, z - 1.6 - r() * 0.6, w, 4.2 + r() * 3.4, (r() - 0.5) * 0.08]); x += w + 0.5 + r() * 1.3; } for (let t = o.x0 + r() * 2; t < o.x1; t += (2.4 + r() * 0.9) / k) if (!(o.clear && o.clear(t, z + 1))) trees.push([t, z + 1.1 + (r() - 0.5) * 0.9, 1.15 + r() * 0.55, 2.5 + r() * 1.1]); if (o.loose) for (let i = 0; i < W * o.loose * k; i++) { const x2 = o.x0 + r() * W, z2 = z + (o.orchard ? 3 + r() * 3.5 : 2.1 + r() * 1.2); if (!(o.clear && o.clear(x2, z2))) trees.push([x2, z2, 0.9 + r() * 0.7, 1.8 + r() * 1.3]); } }
    const kinds = Object.keys(GREENS).filter((q) => q !== 'dream' && q !== 'gold'), parts = [0, 1].map((i) => { const list = trees.filter((_, j) => j % 2 === i), m = new InstancedMesh(crown(5 + i), paper({ vertexColors: true, grain: 1, crayon: 0.55, scale: 0.9, wrap: 0.45, rim: 0.15 }), list.length); list.forEach((t, j) => { E.set(0, r() * 6, 0); M.compose(P.set(t[0], t[3], t[1]), Q.setFromEuler(E), S.set(t[2], t[2] * (0.86 + r() * 0.2), t[2])); m.setMatrixAt(j, M); const g = GREENS[r() < 0.72 ? ['leaf', 'dark', 'fresh', 'olive'][Math.floor(r() * 4)] : kinds[Math.floor(r() * kinds.length)]]; C.set(g[1]).lerp(D.set(g[2]), r()); m.setColorAt(j, C); }); m.boundingSphere = new Sphere(P.set((o.x0 + o.x1) / 2, 2, o.rows[Math.floor(o.rows.length / 2)]).clone(), W); m.castShadow = false; m.receiveShadow = false; G.add(m); return m; });
    const tg = new CylinderGeometry(0.1, 0.17, 1, 7); tg.translate(0, 0.5, 0); tg.deleteAttribute('uv'); const tr = new InstancedMesh(tg, paper({ color: '#ffffff', grain: 0.8 }), trees.length); trees.forEach((t, j) => { M.compose(P.set(t[0], 0, t[1]), Q.identity(), S.set(1, t[3] - t[2] * 0.4, 1)); tr.setMatrixAt(j, M); tr.setColorAt(j, C.set(['#8a5a34', '#a57a3e', '#6b5234', '#c2622e'][Math.floor(r() * 4)])); }); tr.boundingSphere = parts[0].boundingSphere; G.add(tr);
    this.glow = { value: 1 }; this.count = { trees: trees.length, houses: houses.length }; if (!houses.length) return;
    const box = new BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); { const uv = box.attributes.uv, n = box.attributes.normal; for (let i = 0; i < uv.count; i++) if (n.getZ(i) < 0.5) uv.setXY(i, 0.5, 0.985); }
    for (let v = 0; v < 3; v++) { const list = houses.filter((_, j) => j % 3 === v), f = facade(70 + v, o.lit === undefined ? 0.45 : o.lit), m = new InstancedMesh(box, paper({ map: f.map, grain: 0.7, key: 'farhouse', uniforms: { uGl: { value: f.glow }, uOn: this.glow }, frag: { pars: 'uniform sampler2D uGl; uniform float uOn;', end: 'outgoingLight += texture2D(uGl, vMapUv).rgb * uOn * 1.5;' } }), list.length); list.forEach((h, j) => { E.set(0, h[4], 0); M.compose(P.set(h[0], 0, h[1]), Q.setFromEuler(E), S.set(h[2], h[3], 2.4)); m.setMatrixAt(j, M); m.setColorAt(j, C.set(WALLS[Math.floor(r() * WALLS.length)])); }); m.boundingSphere = parts[0].boundingSphere; G.add(m); }
    const ro = new InstancedMesh(roofGeo(), paper({ color: '#ffffff', grain: 0.9, crayon: 0.4, scale: 0.8 }), houses.length); houses.forEach((h, j) => { E.set(0, h[4], 0); M.compose(P.set(h[0], h[3], h[1]), Q.setFromEuler(E), S.set(h[2], 1.1 + r() * 0.9, 2.5)); ro.setMatrixAt(j, M); ro.setColorAt(j, C.set(ROOFS[Math.floor(r() * ROOFS.length)])); }); ro.boundingSphere = parts[0].boundingSphere; G.add(ro);
  }
  // windows: 1 night … 0 day
  set lit(k) { this.glow.value = k; }
}
