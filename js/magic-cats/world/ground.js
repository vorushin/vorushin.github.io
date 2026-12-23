// Magic cats — the ground: a sheet of rubbed colour with cut-paper grass standing on it. The same blades make
// the night lawn, the summer meadow and the lavender sea; they bend with the wind and away from whoever
// walks through them (`lawn.feet`), and the far horizon is a row of paper silhouettes with tiny lit windows.

import { Group, Mesh, InstancedMesh, InstancedBufferGeometry, InstancedBufferAttribute, BufferGeometry, Float32BufferAttribute, PlaneGeometry, Vector3, Vector4, Color, Sphere, MeshBasicMaterial } from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { Pen, outline, sheet, hex } from './kit.js';
import { rng, TAU, noise1 } from '../util.js';

export const MEADOWS = {
  // ground, dark spots, blades (root colours), tips, petals
  night: { soil: '#1d4a45', spot: '#12303f', blades: ['#1b5a48', '#23704f', '#2b7f5c', '#1d4f58', '#5b4a86'], tips: ['#3fa06c', '#57b98a', '#c79ad6', '#e7b9dc', '#f2ecff'], petals: ['#f3a6cf', '#c9b2ff', '#ffffff'] },
  day: { soil: '#7db83f', spot: '#4f9a35', blades: ['#4f9a30', '#5fb038', '#72c045', '#3f8a35'], tips: ['#a9dd55', '#c7ea6a', '#8fd04a', '#e6f07a'], petals: ['#ff5a5f', '#ff8fb8', '#ffffff', '#ffd23f'] },
  lavender: { soil: '#6d2f7c', spot: '#4a2470', blades: ['#7a3f9a', '#8a4fae', '#6a56b8', '#9a5aa8'], tips: ['#c49cf0', '#a9b4ff', '#f0c8f4', '#dfe4ff'], petals: ['#ffffff', '#ffd9fb'] },
  pale: { soil: '#c4e9f0', spot: '#a6dbe6', blades: ['#8fd0de', '#a9dfe9', '#bfe8ef', '#9fd2e2'], tips: ['#e4f8fb', '#ffffff', '#ffdfe8', '#d2f1f6'], petals: ['#ff9fb4', '#ffd76a', '#ffffff'] }
};

const BLADE = {
  wind: true,
  pars: 'attribute vec4 aAt; attribute vec4 aLook; attribute vec3 aRoot; attribute vec3 aTip; attribute vec3 aRoot2; attribute vec3 aTip2; varying vec3 vCol; uniform vec4 uFeet[4]; uniform float uUp, uTurn;',
  begin: `
    float bh = aLook.x * uUp, k = position.y, cs = cos(aLook.y), sn = sin(aLook.y);
    vec3 bp = vec3(position.x * aLook.z, k * bh, 0.0); float lean = aLook.w * k * k * bh;
    vec2 w = mcWind(aAt.xz) * k * k * bh * 0.55;
    vec3 off = vec3(cs * bp.x + sn * lean, bp.y, -sn * bp.x + cs * lean); off.xz += w; off.y -= dot(w, w) * 0.5 / max(bh, 0.05);
    for (int i = 0; i < 4; i++) { vec2 d = aAt.xz - uFeet[i].xz; float l = length(d), q = uFeet[i].w * smoothstep(uFeet[i].y, 0.0, l) * k; off.xz += d / max(l, 0.05) * q * bh * 0.75; off.y *= 1.0 - q * 0.55; }
    transformed = aAt.xyz + off; vCol = mix(mix(aRoot, aRoot2, uTurn), mix(aTip, aTip2, uTurn), k * k * 0.85 + 0.15 * k);`,
  normal: 'objectNormal = normalize(vec3(0.0, 1.0, 0.35));'
};
function bladeGeo(seg) { const p = [], ix = []; for (let i = 0; i <= seg; i++) { const t = i / seg, w = 0.5 * (1 - t * t * 0.92); p.push(-w, t, 0, w, t, 0); if (i < seg) { const c = i * 2; ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } } return { p, ix }; }

export class Lawn {
  // {x0, x1, z0, z1, n: blades, h: height, w: width, look, look2: what it can `turn` into (0 … 1), seed, bare(x, z) → 0…1, y(x, z)}
  constructor(o) {
    const M = o.look || MEADOWS.night, N = o.look2 || M, r = rng((o.seed || 1) * 17 + 5), n = Math.round((o.n || 3000) * (o.tier ? o.tier.grass : 1)), G = this.group = new Group(), y = o.y || (() => 0);
    const W = o.x1 - o.x0, D = o.z1 - o.z0;
    // the sheet underneath
    const soil = (M) => { const r = rng((o.seed || 1) * 17 + 6), pen = new Pen(16, 8, 64, o.seed || 1); pen.fill([[0, 0], [16, 0], [16, 8], [0, 8]], M.soil);
    for (let i = 0; i < 60; i++) pen.spray(r() * 16, r() * 8, 0.5 + r() * 1.6, r() < 0.6 ? M.spot : M.blades[Math.floor(r() * M.blades.length)], 0.3);
    for (let i = 0; i < 260; i++) { const x = r() * 16, z = r() * 8; pen.ink([[x, z], [x + (r() - 0.5) * 0.1, z + 0.12 + r() * 0.25]], 0.03 + r() * 0.03, hex(r() < 0.24 ? M.tips[Math.floor(r() * M.tips.length)] : M.blades[Math.floor(r() * M.blades.length)], 0.5), { close: false }); }
    if (o.paths) for (const p of o.paths) { /* a smudged yellow path, as on the cover */ for (let i = 0; i < 90; i++) { const t = i / 90; pen.spray(((p.x - o.x0) / W * 16 + 16) % 16 + Math.sin(t * 3) * 0.3, t * 8, 0.4 + r() * 0.3, r() < 0.7 ? '#cfc26a' : '#b79ac0', 0.4); } }
    const tex = pen.texture(); tex.wrapS = tex.wrapT = 1000; tex.repeat.set(Math.max(1, Math.round(W / 16)), Math.max(1, Math.round(D / 8))); return tex; }, tex = soil(M), tex2 = o.look2 ? soil(N) : null; this.turnU = { value: 0 };
    const pg = new PlaneGeometry(W, D, o.y ? 60 : 1, o.y ? 30 : 1); pg.rotateX(-Math.PI / 2); pg.translate((o.x0 + o.x1) / 2, 0, (o.z0 + o.z1) / 2); if (o.y) { const q = pg.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, y(q.getX(i), q.getZ(i))); pg.computeVertexNormals(); }
    this.soil = new Mesh(pg, paper(Object.assign({ map: tex, grain: 1, crayon: 0.25, scale: 0.3, wrap: 0.4, rim: 0 }, tex2 ? { key: 'soil2', uniforms: { uMap2: { value: tex2 }, uTurn: this.turnU }, frag: { pars: 'uniform sampler2D uMap2; uniform float uTurn;', color: 'diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uMap2, vMapUv).rgb * (0.9 + 0.2 * gT.r), uTurn);' } } : {}))); this.soil.receiveShadow = true; G.add(this.soil);
    // the blades: some short, some tall, some flowering
    const g = new InstancedBufferGeometry(), b = bladeGeo(o.seg || 3); g.setAttribute('position', new Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(b.p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(b.ix);
    const A = new Float32Array(n * 4), L = new Float32Array(n * 4), R = new Float32Array(n * 3), T = new Float32Array(n * 3), R2 = o.look2 ? new Float32Array(n * 3) : R, T2 = o.look2 ? new Float32Array(n * 3) : T, pal2 = N.blades.map((c) => new Color(c)), tips2 = N.tips.map((c) => new Color(c)), pal = M.blades.map((c) => new Color(c)), tips = M.tips.map((c) => new Color(c)), c1 = new Color(), h0 = o.h || 0.34, w0 = o.w || 0.055;
    let k = 0, guard = 0; while (k < n && guard++ < n * 6) {
      const cx = o.x0 + r() * W, cz = o.z0 + D * (o.back ? Math.pow(r(), 1 / o.back) : r()), m = o.tuft === undefined ? 5 : o.tuft; if (o.bare && r() < o.bare(cx, cz)) continue;
      const pi = Math.floor(r() * pal.length), ti = r() < 0.72 ? Math.min(1, Math.floor(r() * 2)) : Math.floor(r() * tips.length), patch = 0.5 + 0.5 * noise1(cx * 0.35 + cz * 0.8, 5);
      for (let i = 0; i < m && k < n; i++, k++) {
        const x = cx + (r() - 0.5) * 0.24, z = cz + (r() - 0.5) * 0.2, hh = h0 * (0.45 + 0.85 * Math.pow(r(), 1.5)) * (0.7 + 0.6 * patch);
        A.set([x, y(x, z), z, 0], k * 4); L.set([hh, (r() - 0.5) * 2.2, w0 * (0.7 + r() * 0.7), (r() - 0.5) * 1.1], k * 4);
        c1.copy(pal[pi]).multiplyScalar(0.72 + r() * 0.3); R.set([c1.r, c1.g, c1.b], k * 3); c1.copy(tips[ti]).lerp(pal[pi], 0.25 + r() * 0.3); T.set([c1.r, c1.g, c1.b], k * 3);
        if (o.look2) { c1.copy(pal2[pi % pal2.length]).multiplyScalar(0.72 + r() * 0.3); R2.set([c1.r, c1.g, c1.b], k * 3); c1.copy(tips2[ti % tips2.length]).lerp(pal2[pi % pal2.length], 0.25 + r() * 0.3); T2.set([c1.r, c1.g, c1.b], k * 3); }
      }
    }
    g.setAttribute('aAt', new InstancedBufferAttribute(A, 4)); g.setAttribute('aLook', new InstancedBufferAttribute(L, 4)); g.setAttribute('aRoot', new InstancedBufferAttribute(R, 3)); g.setAttribute('aTip', new InstancedBufferAttribute(T, 3)); g.setAttribute('aRoot2', new InstancedBufferAttribute(R2, 3)); g.setAttribute('aTip2', new InstancedBufferAttribute(T2, 3)); g.instanceCount = k; g.boundingSphere = new Sphere(new Vector3((o.x0 + o.x1) / 2, 0, (o.z0 + o.z1) / 2), Math.hypot(W, D) / 2 + 1);
    this.feet = [0, 1, 2, 3].map(() => new Vector4(0, 0.7, -999, 0)); this.up = { value: 1 };
    this.blades = new Mesh(g, paper({ side: DoubleSide, grain: 0, wrap: 0.6, rim: 0.05, vert: BLADE, frag: { pars: 'varying vec3 vCol;', color: 'diffuseColor.rgb = vCol;' }, uniforms: { uFeet: { value: this.feet }, uUp: this.up, uTurn: this.turnU }, key: 'blade' })); this.blades.receiveShadow = true; G.add(this.blades);
    // petals: small flat flowers among the grass
    if (o.flowers) {
      const m = Math.round(o.flowers * (o.tier ? Math.max(0.5, o.tier.grass) : 1)), fg = new InstancedBufferGeometry(), fp = [], pet = 5; for (let i = 0; i < pet; i++) { const a = i / pet * TAU, q = 0.42; fp.push(0, 0, 0, Math.cos(a - q) * 0.75, 0.16, Math.sin(a - q) * 0.75, Math.cos(a) * 1.05, 0.2, Math.sin(a) * 1.05, 0, 0, 0, Math.cos(a) * 1.05, 0.2, Math.sin(a) * 1.05, Math.cos(a + q) * 0.75, 0.16, Math.sin(a + q) * 0.75); }
      const f = new Mesh(new BufferGeometry(), new MeshBasicMaterial()), F = new InstancedMesh((() => { const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(fp, 3)); q.computeVertexNormals(); return q; })(), paper({ side: DoubleSide, grain: 0, thin: 0.5, wrap: 0.5 }), m), pc = M.petals.map((c) => new Color(c)), o3 = new Mesh();
      for (let i = 0; i < m; i++) { const x = o.x0 + r() * W, z = o.z0 + D * r(), s = 0.05 + r() * 0.05; o3.position.set(x, y(x, z) + h0 * (0.5 + r() * 0.6), z); o3.rotation.set((r() - 0.2) * 0.9, r() * 6, (r() - 0.5) * 0.7); o3.scale.setScalar(o.bare && o.bare(x, z) > 0.5 ? 1e-4 : s); o3.updateMatrix(); F.setMatrixAt(i, o3.matrix); F.setColorAt(i, pc[Math.floor(r() * pc.length)]); }
      F.boundingSphere = g.boundingSphere; this.flowers = F; G.add(F);
    }
  }
  set turn(k) { this.turnU.value = k; } get turn() { return this.turnU.value; }
  // someone is standing here: i 0…3
  foot(i, x, z, reach, press) { this.feet[i].set(x, reach === undefined ? 0.7 : reach, z, press === undefined ? 1 : press); }
}

// Paper hills and far houses, one behind the other, each a little more dissolved in the air.
export function horizon(o) {
  const G = new Group(), r = rng(o.seed || 8), W = o.w || 120;
  (o.layers || [{ z: -16, h: 5.5, c: '#2a3b86' }, { z: -26, h: 8, c: '#31479a' }, { z: -40, h: 11, c: '#3f57ae' }]).forEach((L, li) => {
    const pts = [[-W / 2, -1]], wins = []; let x = -W / 2;
    if (L.hills) { for (let i = 0; i <= 60; i++) { const q = -W / 2 + W * i / 60; pts.push([q, L.h * (0.55 + 0.45 * noise1(q * 0.055 + li * 9, 3 + li))]); } }
    else while (x < W / 2) {
      const w = 2.2 + r() * 2.6, h = L.h * (0.5 + r() * 0.5), t = r();
      if (t < 0.3) { const n = 7, y0 = h * 0.42; for (let i = 0; i <= n; i++) pts.push([x + w * i / n, y0 + Math.sin(Math.PI * i / n) * w * 0.42 + (i % 2) * 0.16]); }
      else { if (t < 0.65) pts.push([x, h], [x + w / 2, h + w * 0.42], [x + w, h]); else pts.push([x, h], [x + w * 0.18, h + 1], [x + w * 0.82, h + 1], [x + w, h]); for (let k = 0; k < 6; k++) if (r() < 0.42) wins.push([x + w * (0.28 + 0.44 * (k % 2)), h * (0.35 + 0.24 * Math.floor(k / 2)), 0.24 + r() * 0.08]); }
      x += w + (r() < 0.25 ? 0.6 : 0);
    }
    pts.push([W / 2, -1]); const pm = paper({ color: L.c, grain: 0.8, crayon: 0.3, scale: 0.14, rim: 0 }), m = sheet(outline(pts, { jitter: 0.04, seed: li }), 0.1, pm, { noCast: true, edge: pm }); m.position.set(0, 0, L.z); m.receiveShadow = false; G.add(m);
    if (wins.length && o.lights !== false) { const p = [], ix = [], c = []; wins.forEach((q, i) => { const s = q[2]; p.push(q[0] - s, q[1] - s * 1.2, 0, q[0] + s, q[1] - s * 1.2, 0, q[0] + s, q[1] + s * 1.2, 0, q[0] - s, q[1] + s * 1.2, 0); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); const e = 0.7 + r() * 0.7; for (let k = 0; k < 4; k++) c.push(1.6 * e, 1.02 * e, 0.36 * e); }); const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.setIndex(ix); const wm = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, fog: true })); wm.position.set(0, 0, L.z + 0.14); G.add(wm); (G.userData.windows || (G.userData.windows = [])).push(wm); }
  });
  return G;
}
