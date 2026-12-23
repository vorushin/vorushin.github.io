// Magic cats — the world of towers: a dream in which everything is covered with water. A sea of folded card (`Water`), round towers of painted
// card that go down through it into the ground (`Tower`, `Bottom`), ropes from tower to tower (`Rope`, `Ropes`), whoever hangs
// on one by a belt (`Rider`) and the camera that flies after them (`chase`). `Archipelago` puts the place together: everything lies along
// −z, towards a low moon: her tower, the friend's garden (Inese's picture of this dream), the school, the lighthouse.
// What a scene can send or hold: `Swell`, `Gust`, `Lantern`, `Loose`, `Basket`, `Stars`, `Bells`, `Streaks`, `Whale`.

import {
  Group, Mesh, InstancedBufferGeometry, InstancedBufferAttribute, InstancedMesh, BufferGeometry, Float32BufferAttribute, Vector2, Vector3, Vector4, Color, Sphere, Quaternion, Euler, Matrix4,
  TorusGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, ConeGeometry, TubeGeometry, LatheGeometry, CapsuleGeometry, CatmullRomCurve3, mergeGeometries, ShaderMaterial, MeshBasicMaterial, CustomBlending, OneFactor, OneMinusSrcAlphaFactor
} from '../../vendor/three.min.js';
import { paper, shadowTwin, U, DoubleSide } from '../engine/shade.js';
import { SKIES } from '../world/sky.js';
import { Lawn, MEADOWS } from '../world/ground.js';
import { Beam, Chalk } from '../world/fx.js';
import { EDGE, Pen, sheet, tinted, at, cut, outline, arch, hole, tint, picture, canvas } from '../world/kit.js';
import { TAU, lerp, clamp, clamp01, smooth, rng, noise1 } from '../util.js';

// the hour of this dream: her speckled blue night over green, with the moon low over the water; `deep` is the same place from below
SKIES.towers = Object.assign({}, SKIES.sea, { top: '#070d38', mid: '#14357e', low: '#3f7fa6', glow: '#8fc4ee', dir: [0.2, 0.19, -0.96], size: 6.2, key: '#eef3ff', kp: 2.35, hs: '#a4bdf6', hg: '#3f7488', hp: 1.12, stars: 1, air: 0.0066, mist: 0.2, rim: '#8fc4ff', rimp: 1.6, expo: 1.04, vig: 0.48 });
SKIES.deep = Object.assign({}, SKIES.sea, { top: '#8fe6cf', mid: '#2a93a0', low: '#0e4f66', glow: '#c9ffe9', dir: [0.12, 0.96, -0.26], orb: null, size: 5, key: '#e6fff4', kp: 2.3, kd: [-0.25, 0.8, 0.55], hs: '#9fe0dc', hg: '#5f8f94', hp: 1.7, stars: 0, air: 0.0125, mist: 0, rub: 0.7, rim: '#a8fff0', rimp: 1.3, expo: 1.04, vig: 0.44 });

// how high the long swell stands at a place (the same sum in the shader below, so that boats float on it)
export const swell = (x, z, t) => 0.24 * Math.sin(z * 0.21 + t * 0.8) + 0.18 * Math.sin(x * 0.17 - t * 0.62 + z * 0.07) + 0.1 * Math.sin((x + z) * 0.43 + t * 1.25);
const SWELL = 'float swell(vec2 p, float t) { return 0.24 * sin(p.y * 0.21 + t * 0.8) + 0.18 * sin(p.x * 0.17 - t * 0.62 + p.y * 0.07) + 0.1 * sin((p.x + p.y) * 0.43 + t * 1.25); }';

const WAVES = {
  wind: true,
  pars: `attribute float aRow; uniform vec4 uGrid, uMid, uHump[3]; uniform vec3 uCard[6]; varying vec4 vSea; varying vec3 vTint;
    float sh(float n) { return fract(sin(n * 91.345 + 0.17) * 47453.5453); } ${SWELL}
    // one row of waves: a folded ridge of card with leaning tips; j counts along it, v (0 … 4) across it
    vec3 seaAt(float j, float v, out float run) {
      float S = uGrid.x, t = uTime * (1.0 - 0.8 * uStill), k = floor(uMid.y / S + 0.5) + aRow, L = uGrid.y * (0.8 + 0.5 * sh(k + 0.3)), way = mod(k, 2.0) < 0.5 ? 1.0 : -1.0; run = way * (0.3 + 0.35 * sh(k + 7.0)) * t;
      float q = j / uGrid.z + floor((uMid.x - run) / L), x = q * L + run, id = floor(q + 0.5), f = abs(q - id) * 2.0, a = sh(id * 1.37 + k * 3.1), c = pow(1.0 - f, 1.45) * (0.35 + 0.85 * a), e = (v - 2.0) * 0.5, p = pow(1.0 - abs(e), 1.35);
      vec3 P = vec3(x + way * c * p * L * 0.2, 0.0, k * S - e * S * 0.55 + p * S * 0.2 * sin(x * 0.35 + k * 2.1)); P.y = swell(P.xz, t) + uMid.z * ((0.16 + c) * p - 0.1 * (1.0 - p));
      for (int i = 0; i < 3; i++) { vec2 d = (P.xz - uHump[i].xy) / vec2(uHump[i].w, uHump[i].w * 1.7); float h = uHump[i].z * exp(-dot(d, d)); P.y += h * (0.75 + 0.5 * c * p); }
      vSea = vec4(abs(e) * S * 0.55, c, sh(k + 3.0), a); float m = sh(k + 1.7) * 5.0; vTint = mix(uCard[int(m)], uCard[int(m) + 1], fract(m) * 0.5); return P; }`,
  normal: 'float sRun; vec3 sPos = seaAt(position.x, position.y, sRun); objectNormal = vec3(0.0, 1.0, 0.0);',
  begin: 'transformed = sPos; vOPos = vec3(sPos.x - sRun, sPos.y, sPos.z); vONor = vec3(0.0, 1.0, 0.0);'
};
const WET = {
  time: true,
  pars: 'uniform vec4 uHole; uniform float uUnder; varying vec4 vSea; varying vec3 vTint;',
  color: `if (vWPos.x > uHole.x && vWPos.x < uHole.y && vWPos.z > uHole.z && vWPos.z < uHole.w) discard;
    float far = length(vViewPosition), top = 1.0 - smoothstep(0.0, 0.75, vSea.x), px = far * 0.0011, w = 0.03 + 0.05 * vSea.y;
    diffuseColor.rgb *= vTint * mix(0.55, 1.25, top * (0.35 + 0.65 * vSea.y));
    float calm = texture2D(uGrain, vWPos.xz * 0.011 + 0.3).g * 0.65 + texture2D(uGrain, vWPos.xz * 0.027).g * 0.35;             // great soft patches, so that the water is not the same everywhere
    diffuseColor.rgb *= 0.62 + 0.9 * smoothstep(0.3, 0.7, calm);
    float cutE = (1.0 - smoothstep(w, w + 0.02 + px, vSea.x)) * smoothstep(0.1, 0.4, vSea.y) * min(1.0, w / (px * 1.4)) * mix(0.22, 1.0, smoothstep(0.3, 0.8, vSea.w));
    float chalk = texture2D(uGrain, vOPos.xz * vec2(0.5, 1.1)).a;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.95, 0.86), cutE * 0.85);
    diffuseColor.rgb += vec3(0.4, 0.6, 0.5) * step(0.975, chalk) * exp(-far * 0.07) * 0.35;`,
  end: `vec3 vv = normalize(vViewPosition), mv = normalize((viewMatrix * vec4(uMoonDir, 0.0)).xyz), upv = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    // the moon's road: chalk rubbed over the crests that lie towards the moon, and a glint on every fold that faces it
    vec2 away = normalize(vWPos.xz - uCamW[3].xz + 1e-4), md = normalize(uMoonDir.xz); float road = pow(max(dot(away, md), 0.0), 60.0), gl = pow(max(dot(reflect(-vv, normal), mv), 0.0), 9.0), tw = texture2D(uGrain, vOPos.xz * vec2(0.24, 0.8)).r * 0.7 + texture2D(uGrain, vOPos.xz * vec2(0.9, 2.3)).g * 0.3;
    float rub = smoothstep(0.46, 0.62, tw + top * 0.14) * (0.25 + 0.75 * top), off = smoothstep(4.0, 60.0, far); outgoingLight += (uMoonGlow * 1.2 + vec3(0.6, 0.58, 0.38)) * rub * (gl * (0.1 + (0.25 + 1.1 * off) * road) + road * 0.12 * off) * (1.0 - uUnder);
    if (uUnder > 0.01) { vec2 q = vWPos.xz * 0.05; float n1 = texture2D(uGrain, q + uTime * 0.008).g, n2 = texture2D(uGrain, q * 1.4 - uTime * 0.011 + 0.3).g, web = smoothstep(0.09, 0.0, abs(n1 - n2)); vec3 lid = mix(vec3(0.05, 0.33, 0.36), vec3(0.22, 0.72, 0.66), smoothstep(0.3, 0.65, n1)) + vec3(0.6, 0.95, 0.8) * web * 0.7; outgoingLight = mix(outgoingLight, lid * (0.55 + 0.9 * exp(-far * 0.03)), uUnder); }
    float look = abs(dot(vv, upv)); diffuseColor.a = mix(1.0, 0.7, smoothstep(0.12, 0.75, look) * (1.0 - cutE));`
};

export class Water {
  constructor(o) {
    o = o || {}; const name = o.tier ? o.tier.name : 'high', hi = name === 'high' ? 1 : 0, lo = name === 'low' ? 1 : 0; this.group = new Group(); this.humps = [new Vector4(0, 0, 0, 4), new Vector4(0, 0, 0, 4), new Vector4(0, 0, 0, 4)]; this.under = UNDER;
    const cards = ['#0b4a4a', '#0f5a47', '#176b4a', '#0c4c5e', '#1f7a50', '#103f5c'].map((c) => new Color(c));
    // three patches, each coarser and wider than the one inside it: [rows, spacing, wavelength, points in a wave, waves, height]
    this.rings = [[hi ? 34 : lo ? 22 : 30, 1.7, 2.5, hi ? 6 : 4, 22, 0.62], [hi ? 40 : lo ? 28 : 36, 4.4, 5.4, hi ? 4 : lo ? 2 : 3, hi ? 44 : 36, 0.8], [hi ? 44 : lo ? 26 : 36, 13, 15, hi ? 4 : 2, 40, 1.4]].map((g, i) => this._ring(g, cards, i));
  }
  _ring([rows, S, L, n, m, h], cards, i) {
    const g = new InstancedBufferGeometry(), M = n * m, p = [], nn = [], ix = []; for (let j = 0; j <= M; j++) for (let v = 0; v < 5; v++) { p.push(j - M / 2, v, 0); nn.push(0, 1, 0); if (j < M && v < 4) { const a = j * 5 + v, b = a + 5; ix.push(a, b, a + 1, b, b + 1, a + 1); } }
    g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(nn, 3)); g.setIndex(ix); g.setAttribute('aRow', new InstancedBufferAttribute(Float32Array.from({ length: rows }, (_, k) => k - Math.floor(rows / 2)), 1)); g.instanceCount = rows; g.boundingSphere = new Sphere(new Vector3(), 1e6);
    const u = { uGrid: { value: new Vector4(S, L, n, rows) }, uMid: { value: new Vector4(0, 0, h, 0) }, uHole: { value: new Vector4(1, -1, 1, -1) }, uHump: { value: this.humps }, uCard: { value: cards }, uUnder: this.under };
    const mat = paper({ side: DoubleSide, forceSinglePass: true, transparent: true, depthWrite: true, grain: 0.7, crayon: 0.55, scale: 0.21, wrap: 0.45, rim: 0.25, vert: WAVES, frag: WET, uniforms: u, key: 'water' }); mat.flatShading = true;
    const mesh = new Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = i === 0; mesh.renderOrder = 3 - i; this.group.add(mesh); return { mesh, u, S, half: S * (rows / 2 - 1), wide: L * 0.8 * (m / 2 - 1.5) };
  }
  // the patches lie where the camera looks
  place(cam) {
    const e = cam.matrixWorld.elements, dx = -e[8], dz = -e[10], l = Math.hypot(dx, dz) || 1; let hole = null;
    this.rings.forEach((r, i) => { const k = r.half * (i < 2 ? 0.62 : 0.5), S = r.S, x = e[12] + dx / l * k, z = Math.round((e[14] + dz / l * k) / S) * S; r.u.uMid.value.x = x; r.u.uMid.value.y = z; if (hole) r.u.uHole.value.copy(hole); hole = new Vector4(x - r.wide, x + r.wide, z - r.half, z + r.half); });
  }
  update() { if (this.cam) this.place(this.cam); }
  y(x, z) { return swell(x, z, U.uTime.value * (1 - 0.8 * U.uStill.value)); }
}

// ── ropes ── every rope is a path (`Rope`), all of them together are one mesh (`Ropes`). Whoever hangs on a rope pulls it down
// and sideways: the shader bends the span between its two hooks to where the rider is, as a loaded string bends.
export class Rope {
  // hooks: Vector3, …  · sag: how deep every span hangs (a number or one per span) · ease: how softly the way goes over a tower
  constructor(hooks, o) {
    o = o || {}; this.hooks = hooks; this.id = 0; const P = [], S = []; let L = 0;
    hooks.forEach((a, i) => { if (!i) return; const p = hooks[i - 1], sag = Array.isArray(o.sag) ? o.sag[i - 1] : o.sag === undefined ? p.distanceTo(a) * 0.045 : o.sag, n = Math.ceil(p.distanceTo(a) / 0.4); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const t = k / n; P.push(new Vector3().lerpVectors(p, a, t)); P[P.length - 1].y -= 4 * sag * t * (1 - t); } S.push(P.length - 1); });
    // over a tower the way is rounded
    if (hooks.length > 2) { const m = o.ease === undefined ? 9 : o.ease; for (let r = 0; r < 3; r++) { const Q = P.map((p) => p.clone()); for (const j of S.slice(0, -1)) for (let q = -m; q <= m; q++) { const k = j + q; if (k < 1 || k > P.length - 2) continue; P[k].copy(Q[k]).multiplyScalar(2).add(Q[Math.max(0, k - 3)]).add(Q[Math.min(P.length - 1, k + 3)]).multiplyScalar(0.25); } } }
    const D = [0]; for (let i = 1; i < P.length; i++) D.push(L += P[i].distanceTo(P[i - 1])); this.L = L; const n = this.n = Math.round(L / 0.5); this.ds = L / n; this.p = []; let k = 0; for (let i = 0; i <= n; i++) { const s = i * this.ds; while (k < P.length - 2 && D[k + 1] < s) k++; this.p.push(new Vector3().lerpVectors(P[k], P[k + 1], clamp01((s - D[k]) / Math.max(1e-6, D[k + 1] - D[k])))); }
    this.at = [0, ...S.map((j) => D[j])];                            // where along the rope its hooks are
  }
  pos(s, out) { const q = clamp(s / this.ds, 0, this.n - 1e-4), i = Math.floor(q); return (out || new Vector3()).lerpVectors(this.p[i], this.p[i + 1], q - i); }
  dir(s, out) { const q = clamp(s / this.ds - 0.5, 0, this.n - 1.001), i = Math.floor(q), a = this.p[i], b = this.p[i + 1], c = this.p[Math.min(this.n, i + 2)]; out = out || new Vector3(); const f = q - i; return out.set(lerp(b.x - a.x, c.x - b.x, f), lerp(b.y - a.y, c.y - b.y, f), lerp(b.z - a.z, c.z - b.z, f)).normalize(); }
  span(s) { for (let i = 1; i < this.at.length; i++) if (s <= this.at[i] || i === this.at.length - 1) return [this.at[i - 1], this.at[i]]; }
}
const LOADS = 4;
export class Ropes {
  constructor(list, o) {
    o = o || {}; this.list = list; const p = [], nn = [], a = [], ix = [], m = o.sides || 5, T = new Vector3(), A = new Vector3(), B = new Vector3(), UP = new Vector3(0, 1, 0), P = new Vector3(), r = o.r || 0.036; let base = 0;
    list.forEach((q, id) => { q.id = id; const n = Math.ceil(q.L / 1.35); for (let i = 0; i <= n; i++) { const s = q.L * i / n; q.pos(s, P); q.dir(s, T); A.crossVectors(T, UP).normalize(); B.crossVectors(A, T); for (let j = 0; j < m; j++) { const e = j / m * TAU, x = Math.cos(e), y = Math.sin(e); const nx = A.x * x + B.x * y, ny = A.y * x + B.y * y, nz = A.z * x + B.z * y; p.push(P.x + nx * r, P.y + ny * r, P.z + nz * r); nn.push(nx, ny, nz); a.push(id, s, e, s / q.L); if (i < n) { const u = base + i * m + j, v = base + i * m + (j + 1) % m; ix.push(u, u + m, v, v, u + m, v + m); } } } base += (n + 1) * m; });
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(nn, 3)); g.setAttribute('aRope', new Float32BufferAttribute(a, 4)); g.setIndex(ix); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.grow = { value: new Float32Array(24).fill(1) }; this.load = { value: Array.from({ length: LOADS }, () => new Vector4(-1, 0, 0, 1)) }; this.pull = { value: Array.from({ length: LOADS }, () => new Vector3()) }; this.twang = { value: new Float32Array(24) };
    this.mesh = new Mesh(g, paper({ color: o.color || '#f2dfae', grain: 0.3, rim: 0.9, wrap: 0.5, uniforms: { uGrow: this.grow, uLoad: this.load, uPull: this.pull, uTwang: this.twang }, key: 'rope',
      vert: { pars: `attribute vec4 aRope; uniform float uGrow[24], uTwang[24]; uniform vec4 uLoad[${LOADS}]; uniform vec3 uPull[${LOADS}]; varying vec2 vRope; uniform float uTime;`, begin: `vRope = aRope.yz; int rid = int(aRope.x + 0.5); float shut = step(uGrow[rid], aRope.w); transformed -= objectNormal * 0.2 * shut; for (int i = 0; i < ${LOADS}; i++) if (abs(uLoad[i].x - aRope.x) < 0.5) { vec4 q = uLoad[i]; float s = aRope.y; transformed += uPull[i] * (s < q.y ? clamp((s - q.z) / max(0.01, q.y - q.z), 0.0, 1.0) : clamp((q.w - s) / max(0.01, q.w - q.y), 0.0, 1.0)); } transformed.y += uTwang[rid] * sin(aRope.w * 9.42) * sin(uTime * 26.0) * 0.5;`, end: 'if (shut > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);' },
      frag: { pars: 'varying vec2 vRope;', color: 'float tw = fract(vRope.x * 3.2 + vRope.y * 0.159); diffuseColor.rgb *= mix(1.0, 0.62 + 0.5 * smoothstep(0.0, 0.3, tw) * smoothstep(1.0, 0.7, tw), smoothstep(30.0, 8.0, length(vViewPosition)));', end: 'outgoingLight += diffuseColor.rgb * 0.16;' } })); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.group = new Group(); this.group.add(this.mesh);
  }
  // rider slot i hangs on this rope at s and has moved it by v
  hang(i, rope, s, v) { const l = this.load.value[i]; if (!rope) { l.x = -1; return; } const [a, b] = rope.span(s); l.set(rope.id, s, a, b); this.pull.value[i].copy(v); }
  update(dt) { const T = this.twang.value; for (let i = 0; i < T.length; i++) T[i] *= Math.exp(-dt * 2.6); }
}

// ── a ride ── a doll that hangs from her belt under a rope. The scene sets `lean` (−1 … 1, to her left or right); gravity, the slope and
// the pendulum do the rest. `mid` is the middle of her body, `v` her speed; `free` = she is on the rope.
const EU = new Euler(), X = new Vector3(), Z = new Vector3(), M = new Matrix4(), Q = new Quaternion(), E = new Vector3(), UPV = new Vector3(0, 1, 0), AX = new Vector3(1, 0, 0), AZ = new Vector3(0, 0, 1);
export const DROP = 1.8;                                          // from the rope down to her soles
function beltGeo() {                                                // a strap over the rope, with a buckle and a tongue below either hand
  const pts = [[-0.29, -0.8], [-0.25, -0.62], [-0.13, -0.2], [-0.065, -0.02], [-0.045, 0.045], [0, 0.066], [0.045, 0.045], [0.065, -0.02], [0.13, -0.2], [0.25, -0.62], [0.29, -0.8]], w = 0.055, p = [], ix = [];
  const h = 0.014; pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * h, ny = (b[0] - a[0]) / l * h; p.push(q[0] - nx, q[1] - ny, -w, q[0] - nx, q[1] - ny, w, q[0] + nx, q[1] + ny, w, q[0] + nx, q[1] + ny, -w); if (i) for (let k = 0; k < 4; k++) { const u = (i - 1) * 4 + k, v = (i - 1) * 4 + (k + 1) % 4; ix.push(u, v, u + 4, v, v + 4, u + 4); } });
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(ix); const s = g.toNonIndexed(); s.computeVertexNormals(); return s;
}
export class Rider {
  constructor(doll, o) {
    o = o || {}; this.doll = doll; this.away = 0; this.ropes = o.ropes; this.slot = o.slot || 0; this.group = new Group(); this.tilt = new Group(); this.group.add(this.tilt); this.rope = null; this.s = 0; this.v = 0; this.sw = 0; this.swv = 0; this.th = 0; this.thv = 0; this.bow = 0; this.bowv = 0; this.lean = 0;
    this.twist = o.twist === undefined ? 0.9 : o.twist; this.tw = this.twist; this.cruise = 9.5; this.pull = new Vector3(); this.piv = new Vector3(); this.f = new Vector3(0, 0, -1); this.side = new Vector3(1, 0, 0); this.mid = new Vector3(); this.down = new Vector3(0, -1, 0); this.yaw = 0; this.yr = 0; this.k = 1; this.spin = 0;
    this.kick = 0; this.time = 0;
    const c = o.color || '#d6383c'; this.belt = new Mesh(tinted([[beltGeo(), c, null], ...[-1, 1].map((s) => [new TorusGeometry(0.05, 0.014, 6, 12), '#ffd66b', at(s * 0.262, -0.68, 0, 0, 0, -s * 0.2, 1, 1, 1.6)])]), paper({ vertexColors: true, grain: 0.5, rim: 0.6, side: DoubleSide })); this.belt.castShadow = true; this.hold = new Group(); this.tilt.add(this.hold); this.hold.add(this.belt); this.hl = new Vector3(); this.hr = new Vector3();
  }
  get free() { return !!this.rope; }
  // she lays the belt over a rope and lets go of the ground
  mount(rope, s, v) { this.rope = rope; this.s = s || 0; this.v = v || 0; this.yaw = this._head(); this.doll.pose = 'hang'; this.hold.add(this.doll.group); this.doll.place(0, -DROP, 0.02, 0); this.doll.arms.L = this.hl; this.doll.arms.R = this.hr; this.step(1e-3); return this; }
  // before the ride: she carries the belt by its middle, and as it goes up over her head her hands slide down to the rings
  carry() {
    const h = this.hold, d = this.doll, g = clamp(h.position.y - d.pos.y - 1.08, 0.07, 0.62), w = 0.06 + 0.31 * g; h.updateMatrix();
    d.arms.L = this.hl.set(w, -g, 0).applyMatrix4(h.matrix); d.arms.R = this.hr.set(-w, -g, 0).applyMatrix4(h.matrix);
  }
  _head() { this.rope.dir(this.s, Z); return Math.atan2(-Z.x, -Z.z); }
  // off the rope, onto her own feet: the doll goes back into the scene where she is
  leave(scene) { scene.attach(this.doll.group); const d = this.doll; this.rope = null; if (this.ropes) this.ropes.hang(this.slot, null); d.pose = 'stand'; d.legs = null; d.arms.L = d.arms.R = 'down'; return this; }
  step(dt) {
    const r = this.rope; if (!r) return; this.time += dt; const d = this.doll; r.dir(this.s, Z); const slope = -Z.y, a = 11.5 * slope + (this.cruise * this.k - this.v) * 0.55; this.acc = a; this.v = Math.max(this.v + a * dt, 0); this.s = Math.min(r.L, this.s + this.v * dt);
    const y0 = this.yaw, y1 = this._head(); let dy = y1 - y0; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU; this.yaw = y0 + dy * (1 - Math.exp(-dt * 7)); this.yr += ((this.yaw - y0) / Math.max(dt, 1e-3) - this.yr) * (1 - Math.exp(-dt * 6));
    this.f.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.side.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    // the pendulum: sideways by leaning (and outwards in a bend), backwards by speed
    this.swv += (-17 * Math.sin(this.sw) - 3.1 * this.swv + this.lean * 12.0 + this.v * this.yr * 1.1) * dt; this.sw += this.swv * dt; const tq = clamp(this.v * 0.03 + a * 0.05, -0.5, 0.75) + (this.trail || 0); this.thv += ((tq - this.th) * 26 - this.thv * 5.4) * dt; this.th += this.thv * dt;
    const [s0, s1] = r.span(this.s), u = clamp01((this.s - s0) / (s1 - s0)), env = Math.min(1, Math.sin(Math.PI * u) * 2.2); this.bowv += ((Math.sin(this.sw) * 0.95 - this.bow) * 30 - this.bowv * 6) * dt; this.bow += this.bowv * dt;
    this.pull.set(this.side.x * this.bow * env, -0.3 * env - 0.05 * Math.sin(this.time * 7) * env * Math.min(1, this.v * 0.1), this.side.z * this.bow * env); r.pos(this.s, this.piv).add(this.pull); if (this.ropes) this.ropes.hang(this.slot, r, this.s, this.pull);
    // her frame: z along the way, y up, then swung and trailed, then turned about herself
    X.crossVectors(UPV, this.f); M.makeBasis(X, UPV, this.f); this.group.position.copy(this.piv); this.group.quaternion.setFromRotationMatrix(M); this.tilt.quaternion.setFromAxisAngle(AZ, -this.sw).multiply(Q.setFromAxisAngle(AX, this.th));
    this.tw += (this.twist - this.tw) * (1 - Math.exp(-dt * 4)); if (this.spin) { const q = Math.min(Math.abs(this.spin), dt * (5 + Math.abs(this.spin) * 2.2)) * Math.sign(this.spin); this.spin -= q; this.turned = (this.turned || 0) + q; } this.hold.rotation.y = this.tw + (this.turned || 0);
    this.kick *= Math.exp(-dt * 1.6); const w = Math.min(1, this.v / 12), fl = Math.sin(this.time * 9) * 0.1 * w; d.legs = { L: 0.35 * w + fl - this.kick * (1 + 0.4 * Math.sin(this.time * 13)), R: 0.2 * w - fl - this.kick * (1 - 0.4 * Math.sin(this.time * 13)) };
    this.group.updateMatrixWorld(true); this.hold.localToWorld(this.hl.set(0.25, -0.62, 0.0)); this.hold.localToWorld(this.hr.set(-0.25, -0.62, 0.0)); this.hold.localToWorld(this.mid.set(0, -1.05, 0)); this.down.copy(this.mid).sub(this.piv).normalize();
  }
  get done() { return !!this.rope && this.s >= this.rope.L - 0.02; }
  update(dt) { if (this.rope) this.step(dt); }
}

// ── pigtails and hem stream in the wind ── call once for a doll; `blow(v)` every frame with the wind it feels, in world units (1 = strong)
export function windblown(doll) {
  const R = doll.d.R, a = { value: new Vector3() }, b = { value: new Vector3() }, q = new Quaternion(), w = new Vector3(), map = doll.trunk.material.map, f = (v) => v.toFixed(4);
  const hair = { pars: 'uniform vec3 uBlow; uniform float uTime;', begin: `float hs = sign(position.x), on = step(${f(R * 1.1)}, abs(position.x)); vec3 he = vec3(hs * ${f(R * 1.08)}, ${f(R * 0.1)}, ${f(-R * 0.06)}), hd = position - he; float hl = max(length(hd), 1e-4), hm = on * smoothstep(${f(R * 0.12)}, ${f(R * 0.9)}, hl), hb = length(uBlow); vec3 hg = hd / hl + uBlow * 2.1 * hm + vec3(0.0, 1.0, 0.4) * sin(uTime * 15.0 + hs * 1.7 - hl * 11.0) * 0.22 * hb * hm; transformed = mix(position, he + normalize(hg) * hl, on);` },
    hem = { pars: hair.pars, begin: 'float ck = smoothstep(0.24, -0.12, position.y), ca = atan(position.x, position.z); transformed.xz += uBlow.xz * ck * 0.17; transformed.y += ck * 0.05 * dot(normalize(position.xz + 1e-4), uBlow.xz); transformed.xz *= 1.0 + ck * length(uBlow) * 0.12 * sin(ca * 3.0 + uTime * 13.0);' };
  doll.hair.material = paper({ vertexColors: true, grain: 0.9, scale: 3, wrap: 0.42, rim: 0.7, side: DoubleSide, uniforms: { uBlow: a }, key: 'blownhair', vert: hair }); doll.hair.customDepthMaterial = shadowTwin(hair, { uBlow: a });
  doll.trunk.material = paper({ map, grain: 0.5, wrap: 0.42, rim: 0.4, uniforms: { uBlow: b }, key: 'blowncloth', vert: hem }); doll.trunk.customDepthMaterial = shadowTwin(hem, { uBlow: b });
  doll.blow = (v) => { doll.skull.getWorldQuaternion(q).invert(); a.value.copy(v).applyQuaternion(q); doll.hips.getWorldQuaternion(q).invert(); b.value.copy(v).applyQuaternion(q); }; return doll;
}

// ── the camera of a ride ── behind her and a little beside her, wider and lower the faster she goes, banking when she leans
const MOON_AZ = Math.atan2(SKIES.towers.dir[0], -SKIES.towers.dir[2]);
export function chase(show, rider, o) {
  o = Object.assign({ w: 5.2, h: 3.8, off: 0.44, pitch: 0.1, fov: 46, lead: 2.0 }, o || {}); const c = show.cam, at0 = new Vector3().copy(rider.mid), pos = new Vector3().copy(rider.mid); let yaw = rider.yaw, off = 0, roll = 0, fast = 0, tight = 0, rise = o.start && o.start[2] || 0, first = true; const look = new Vector3();
  const tag = {}, first0 = { at: () => at0, w: o.w, h: o.h, yaw, pitch: o.pitch, fov: o.fov, roll: 0, tag };        // (the director works on a copy of a shot: `tag` tells that the copy is ours)
  const step = (dt) => {
    const shot = c.shot && c.shot.tag === tag ? c.shot : first0, calm = show.reduced ? 0.25 : 1, k = (r) => (first ? 1 : 1 - Math.exp(-dt * r)); let dy = rider.yaw - yaw; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU; yaw += dy * k(3.2); fast += (clamp01((rider.v - 6) / 9) - fast) * k(1.6);
    const r = rider.rope, gate = r && r.gates && r.gates.some((g) => rider.s > g[0] && rider.s < g[1]) ? 1 : 0; tight += (gate - tight) * k(gate ? 2.6 : 1.5); const near = o.start && rider.s < o.start[1] ? 1 : 0, want = near ? o.start[0] : clamp((-yaw - MOON_AZ) * 0.9 + (o.side || 0), -o.off, o.off); off += (want - off) * k(1.1); if (o.turn !== false) rider.twist = -clamp(off * 4, -1, 1) * 1.2 * (1 - tight * 0.4);
    // she looks where she is going, but so that one can see her face, and now and then over her shoulder at us
    { const g = Math.sin(show.t * 0.8) > 0.55 || rider.glad > 0 ? 2.45 : 1.95, a = Math.PI + shot.yaw + (off > 0 ? -g : g); look.set(Math.sin(a), 0.12, Math.cos(a)).multiplyScalar(6).add(rider.mid); if (o.turn !== false) rider.doll.look = look; rider.glad = Math.max(0, (rider.glad || 0) - dt); }
    rider.away = -clamp(off * 3, -1, 1) * (1 - tight);
    pos.lerp(E.copy(rider.piv).addScaledVector(rider.side, Math.sin(rider.sw) * 0.75 * (1 - tight * 0.7)).setY(rider.piv.y - lerp(0.95, 0.75, tight)), k(9)); at0.copy(pos).addScaledVector(rider.f, o.lead * (0.5 + 0.5 * fast)); roll += (rider.sw * 0.16 * calm * (1 - tight * 0.6) - roll) * k(3); first = false;
    const up = c.vh > c.vw, low = c.vh < 480 ? 0.84 : 1; rise += ((near && o.start[2] || 0) - rise) * k(1.3); shot.w = (up ? o.w * 0.78 : o.w * low) * (1 + 0.1 * fast) * (1 - 0.24 * tight); shot.h = o.h * low * (1 + 0.12 * fast) * (1 - 0.24 * tight); shot.yaw = yaw + off * (1 - tight); shot.pitch = lerp(o.pitch + rise, 0.03, tight); shot.fov = o.fov + 13 * fast * calm + 6 * tight; if (shot !== first0) Object.assign(first0, { yaw: shot.yaw }); c.bank = roll;
  };
  step(1e-3); return { shot: first0, step, stop() { c.bank = 0; }, o };
}
// the director's own `roll` only works when the camera looks along −z; this one turns the finished view about its own axis
export function banking(cam) { if (cam._bank) return; cam._bank = true; cam.bank = 0; let b = 0; const up = cam.update.bind(cam); cam.update = (dt, st, sky) => { up(dt, st, sky); b += (cam.bank - b) * (1 - Math.exp(-dt * 5)); if (Math.abs(b) > 1e-4) { cam.cam.rotateZ(-b); cam.cam.updateMatrixWorld(); } }; }

// ── towers ── rolled from painted card. Everything on a tower is one mesh: wall, roof, stairs, balconies, windows, flags. `aSkin` says
// what a point belongs to: (u, v, 1) painted wall · (x, y, 2) a window, seen into · (x, phase, 3) a flag in the wind · (strength, 0, 4) card that glows · 0 plain card.
const TILE = 12;                                                  // how many units of wall one picture covers
const WALLS = {};
function wallPicture(kind) {
  if (WALLS[kind]) return WALLS[kind]; const P = new Pen(TILE, TILE, 84, { blocks: 11, plaster: 23, scales: 37 }[kind]), r = P.r, W = TILE, ink = 'rgba(28,22,38,.85)';
  const twice = (f) => { for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) f(dx, dy); }, dab = (x, y, q, c, a) => twice((dx, dy) => { if (x + dx > -q && x + dx < W + q && y + dy > -q && y + dy < W + q) P.spray(x + dx, y + dy, q, c, a); });
  P.fill([[0, 0], [W, 0], [W, W], [0, W]], '#f4f1ee'); for (let i = 0; i < 70; i++) dab(r() * W, r() * W, 0.6 + r() * 1.5, r() < 0.5 ? '#b9b0bd' : '#ffffff', 0.34);
  if (kind === 'blocks') { const h = 0.6, n = Math.round(W / h); for (let j = 0; j < n; j++) { let x = (j % 2) * 0.55 - 1.2; while (x < W) { const w = 0.8 + r() * 0.75, y = j * h, k = r(), pts = [[x + 0.05, y + 0.08], [x + w - 0.05, y + 0.05], [x + w - 0.03, y + h - 0.08], [x + 0.06, y + h - 0.05]]; if (k < 0.62) { P.fill(pts, k < 0.2 ? 'rgba(150,140,160,.26)' : k < 0.4 ? 'rgba(255,255,255,.5)' : 'rgba(190,175,180,.2)'); } if (r() < 0.6) P.ink(r() < 0.5 ? pts : pts.slice(0, 3), 0.028, ink, { close: false, wobble: 0.02 }); x += w; } } }
  if (kind === 'plaster') { P.hatch([[0, 0], [W, 0], [W, W], [0, W]], '#cfc4cc', 0.3, 0.1, 1.35); for (let i = 0; i < 9; i++) { const x = 0.8 + r() * 10, y = 0.6 + r() * 10.6;
      for (let j = 0; j < 4; j++) for (let k = 0; k < 3; k++) if (r() < 0.72) P.ink([[x + k * 0.46 + (j % 2) * 0.22, y + j * 0.22], [x + k * 0.46 + (j % 2) * 0.22 + 0.36, y + j * 0.22]], 0.03, 'rgba(60,40,60,.6)', { close: false }); } for (let i = 0; i < 7; i++) {
      const x = 1 + r() * 10, y = 1 + r() * 10, q = 0.26 + r() * 0.24, t = 2.1 + r(), s = []; for (let k = 0; k <= 44; k++) { const u = k / 44, a = u * t * TAU; s.push([x + Math.cos(a) * q * (1 - u * 0.9), y + Math.sin(a) * q * (1 - u * 0.9)]); }
      P.ink(s, 0.034, i % 2 ? 'rgba(255,255,255,.9)' : 'rgba(80,60,90,.5)', { close: false, wobble: 0.01 }); } }
  if (kind === 'scales') { const s = 0.75, h = 0.5, m = Math.round(W / s), n = Math.round(W / h); for (let j = 0; j < n; j++) for (let i = -1; i <= m; i++) { const x = (i + (j % 2) * 0.5) * s, y = j * h, k = r(), pts = []; for (let q = 0; q <= 10; q++) { const a = Math.PI + q / 10 * Math.PI; pts.push([x + s / 2 + Math.cos(a) * s * 0.48, y + h + Math.sin(a) * h * 0.92]); } P.fill(pts, k < 0.3 ? 'rgba(150,140,160,.28)' : k < 0.6 ? 'rgba(255,255,255,.55)' : 'rgba(200,185,190,.2)'); if (r() < 0.8) P.ink(pts, 0.026, ink, { close: false }); } }
  P.speckle(0.2, '#8f8496'); P.speckle(0.25, '#ffffff'); const t = P.texture(); t.wrapS = t.wrapT = 1000; t.userData.keep = true; return (WALLS[kind] = t);
}
// four rooms, and four who look out of them
let ROOMS = null;
function rooms() {
  if (ROOMS) return ROOMS; const n = 256, c = canvas(n * 4, n * 2), x = c.getContext('2d'), r = rng(31), ink = '#6e3416'; x.lineCap = x.lineJoin = 'round'; const box = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); }, disc = (col, a, b, q, e) => { x.fillStyle = col; x.beginPath(); x.ellipse(a, b, q, e || q, 0, 0, TAU); x.fill(); };
  [['#ffd84f', '#f0a23c'], ['#ffd06a', '#e98a4e'], ['#ffdf86', '#e79a5e'], ['#ffcf55', '#ec9a3e']].forEach((w, i) => {
    x.save(); x.translate(i * n, 0); x.beginPath(); x.rect(0, 0, n, n); x.clip(); const g = x.createRadialGradient(n / 2, n * 0.3, 8, n / 2, n * 0.42, n * 0.82); g.addColorStop(0, '#fff7c0'); g.addColorStop(0.36, w[0]); g.addColorStop(1, w[1]); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.globalAlpha = 0.18; x.fillStyle = '#c0602a'; if (i % 2) for (let k = 0; k < 9; k++) x.fillRect(k * 30 + 6, 0, 10, n * 0.72); else for (let k = 0; k < 46; k++) { x.beginPath(); x.arc(r() * n, r() * n * 0.7, 5, 0, TAU); x.fill(); } x.globalAlpha = 1; box('#a8683a', 0, n * 0.8, n, n * 0.2); box('#8a4f2c', 0, n * 0.8, n, 5);
    x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.moveTo(n / 2, 0); x.lineTo(n / 2, 34); x.stroke(); disc('#fffbe0', n / 2, 60, 15); x.fillStyle = ['#d9503a', '#3f8f9a', '#c95f9a', '#5a8f4a'][i]; x.beginPath(); x.moveTo(n / 2 - 32, 60); x.quadraticCurveTo(n / 2, 14, n / 2 + 32, 60); x.fill();
    const shelf = (a, b, w) => { box('#9a5a2c', a, b, w, 6); let q = a + 3; while (q < a + w - 9) { const e = 6 + r() * 7, h = 20 + r() * 16; box(['#c9473c', '#3f7fae', '#5a9a4a', '#8a4f9e', '#e0a03a'][Math.floor(r() * 5)], q, b - h, e, h); q += e + 1; } };
    if (i === 0) { shelf(14, 110, 80); shelf(14, 156, 80); box('#b8476a', 150, 140, 84, 70); disc('#c95f7e', 192, 140, 42, 26); box('#a03a5a', 142, 162, 14, 48); box('#a03a5a', 228, 162, 14, 48); }
    if (i === 1) { box('#5a6a8e', 24, 140, 66, 66); disc('#d8483a', 56, 124, 19, 16); x.strokeStyle = '#d8483a'; x.lineWidth = 6; x.beginPath(); x.arc(56, 110, 15, Math.PI, 0); x.stroke(); for (let k = 0; k < 4; k++) disc(['#c98a4a', '#9aa2b4', '#c98a4a', '#e9e2d4'][k], 158 + k * 24, 96, 9 + (k % 2) * 3); box(ink, 146, 80, 96, 4); box('#e9d9b8', 140, 150, 104, 8); box('#c99a5a', 152, 158, 8, 48); box('#c99a5a', 226, 158, 8, 48); disc('#ffffff', 188, 146, 14, 5); }
    if (i === 2) { box('#7a4a2c', 16, 92, 8, 114); box('#7a4a2c', 128, 92, 8, 114); for (const b of [120, 176]) { box('#fff4e0', 20, b - 12, 34, 14); box(b < 150 ? '#4f8fc9' : '#d97fae', 20, b, 112, 20); for (let k = 0; k < 5; k++) box(b < 150 ? '#8fc0f0' : '#ffc4dc', 30 + k * 22, b, 9, 20); } disc('#a55c34', 38, 104, 11); for (let k = 0; k < 6; k++) { const a = 150 + k * 18, b = 84 + Math.sin(k / 5 * Math.PI) * 14; x.fillStyle = ['#e8455a', '#ffd14d', '#4f9fd0'][k % 3]; x.beginPath(); x.moveTo(a, b); x.lineTo(a + 14, b); x.lineTo(a + 7, b + 17); x.fill(); } }
    if (i === 3) { box('#6a4a7e', 26, 128, 92, 74); box('#fffaf0', 32, 152, 80, 12); for (let k = 0; k < 7; k++) box('#2a1a2e', 38 + k * 11, 152, 5, 7); disc('#fff7dc', 190, 104, 23); x.strokeStyle = ink; x.lineWidth = 4; x.beginPath(); x.arc(190, 104, 23, 0, TAU); x.moveTo(190, 104); x.lineTo(190, 90); x.moveTo(190, 104); x.lineTo(200, 108); x.stroke(); shelf(152, 172, 78); }
    const cc = ['#4f8fc9', '#e2614f', '#6aa35a', '#d97fae'][i]; for (const s of [0, 1]) { const X = (v) => (s ? n - v : v); x.fillStyle = cc; x.beginPath(); x.moveTo(X(0), 0); x.lineTo(X(58), 0); x.quadraticCurveTo(X(46), 110, X(14), 160); x.quadraticCurveTo(X(18), 220, X(10), n); x.lineTo(X(0), n); x.fill(); x.strokeStyle = 'rgba(70,20,30,.35)'; x.lineWidth = 3; for (const q of [14, 28, 42]) { x.beginPath(); x.moveTo(X(q), 0); x.quadraticCurveTo(X(q * 0.84), 100, X(q * 0.3), 158); x.stroke(); } }
    x.restore();
    // who is at home: a child who waves, a cat, a plant, a grandmother with a cup
    x.save(); x.translate(i * n, n); x.beginPath(); x.rect(2, 2, n - 4, n - 4); x.clip(); x.strokeStyle = '#33202c'; x.lineWidth = 5; const face = (a, b, q, s) => { disc(s || '#f3c49c', a, b, q); x.fillStyle = '#33202c'; for (const e of [-1, 1]) { x.beginPath(); x.arc(a + e * q * 0.36, b, q * 0.1, 0, TAU); x.fill(); } x.lineWidth = 4; x.beginPath(); x.arc(a, b + q * 0.18, q * 0.34, 0.3, Math.PI - 0.3); x.stroke(); };
    if (i === 0) { x.strokeStyle = '#3f9a6a'; x.lineWidth = 22; x.beginPath(); x.moveTo(150, 200); x.lineTo(196, 128); x.stroke(); disc('#f3c49c', 202, 116, 13); x.strokeStyle = '#33202c'; x.fillStyle = '#4caf6a'; x.beginPath(); x.moveTo(74, n); x.quadraticCurveTo(80, 172, 124, 172); x.quadraticCurveTo(168, 172, 176, n); x.fill(); disc('#4a2c26', 124, 112, 50); face(124, 124, 42, '#d99a70'); for (let k = 0; k < 9; k++) disc('#4a2c26', 80 + k * 11, 84 - Math.sin(k / 8 * Math.PI) * 18, 11); }
    if (i === 1) { x.fillStyle = '#3a3048'; x.beginPath(); x.ellipse(150, 206, 44, 58, 0, 0, TAU); x.fill(); disc('#3a3048', 142, 130, 36); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(142 + s * 32, 118); x.lineTo(142 + s * 28, 74); x.lineTo(142 + s * 6, 102); x.fill(); } for (const s of [-1, 1]) disc('#ffe36e', 142 + s * 14, 128, 8, 9); disc('#1d1428', 128, 128, 3, 8); disc('#1d1428', 156, 128, 3, 8); x.strokeStyle = '#3a3048'; x.lineWidth = 13; x.beginPath(); x.moveTo(186, 236); x.quadraticCurveTo(232, 210, 214, 160); x.stroke(); }
    if (i === 2) { box('#c4643c', 60, 196, 60, 60); box('#d97a4c', 54, 190, 72, 14); x.strokeStyle = '#2f7a44'; x.lineWidth = 7; for (let k = 0; k < 9; k++) { const a = -1.35 + k * 0.34, l = 60 + r() * 46; x.beginPath(); x.moveTo(90, 192); x.quadraticCurveTo(90 + Math.sin(a) * l * 0.4, 192 - l * 0.8, 90 + Math.sin(a) * l, 192 - Math.cos(a) * l); x.stroke(); disc('#4cae5c', 90 + Math.sin(a) * l, 192 - Math.cos(a) * l, 11, 7); } }
    if (i === 3) { x.fillStyle = '#7a6ab8'; x.beginPath(); x.moveTo(70, n); x.quadraticCurveTo(74, 170, 124, 168); x.quadraticCurveTo(174, 170, 180, n); x.fill(); disc('#e9e9f2', 124, 68, 20); disc('#e9e9f2', 124, 108, 48); face(124, 120, 41); x.strokeStyle = '#6a4a3a'; x.lineWidth = 4; for (const s of [-1, 1]) { x.beginPath(); x.arc(124 + s * 16, 119, 13, 0, TAU); x.stroke(); } box('#ffffff', 176, 190, 28, 24); x.beginPath(); x.arc(206, 202, 8, -1.4, 1.4); x.stroke(); }
    x.restore();
  }); ROOMS = picture(c); ROOMS.userData.keep = true; return ROOMS;
}
const HOUSE = {
  vert: { wind: true, pars: 'attribute vec3 aSkin; attribute vec4 aWin; varying vec3 vSkin; varying vec4 vWin; varying vec3 vOut, vWp;', begin: `vSkin = aSkin; vWin = aWin; vOut = mat3(modelMatrix) * normal;
    if (aSkin.z > 2.5 && aSkin.z < 3.5) { float t = uTime * (1.0 - uStill), q = aSkin.x, a = 0.55 + 0.5 * uWind.y; transformed.y -= q * q * 0.16 * (1.3 - uWind.y); vec3 fl = vec3(0.0, sin(q * 3.6 - t * 5.0 + aSkin.y) * 0.13 * q, sin(q * 2.9 - t * 6.1 + aSkin.y) * 0.24 * q) * a; transformed += fl; } vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;` },
  frag: { time: true, pars: `varying vec3 vSkin; varying vec4 vWin; varying vec3 vOut, vWp; uniform sampler2D uWall, uRooms; uniform float uLit[24]; uniform float uUnder, uShow;
    vec3 roomIn(out float cutA) {
      vec3 n = normalize(vOut), tt = vec3(n.z, 0.0, -n.x), ve = vWp - cameraPosition, rd = normalize(vec3(dot(ve, tt), ve.y, min(dot(ve, n), -0.02))), ro = vec3(vSkin.xy, 0.0); float hw = vWin.x * 0.5, ry = vSkin.y - vWin.y + hw * 0.9; cutA = ry > 0.0 ? step(length(vec2(vSkin.x, ry / 0.9)), hw) : 1.0;
      float W = hw + 0.3, lo = -0.25, hi = vWin.y + 0.25, D = 1.3, tx = ((rd.x > 0.0 ? W : -W) - ro.x) / (abs(rd.x) < 1e-4 ? 1e-4 : rd.x), ty = ((rd.y > 0.0 ? hi : lo) - ro.y) / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y), tz = -D / rd.z, t = min(tz, min(tx, ty)); vec3 h = ro + rd * t; vec2 u = vec2(h.x / W * 0.5 + 0.5, (h.y - lo) / (hi - lo)); float sh = 1.0, z = -h.z / D;
      if (t < tz) { if (tx < ty) { u.x = rd.x > 0.0 ? 0.985 - 0.05 * z : 0.015 + 0.05 * z; sh = 0.62 + 0.2 * z; } else { u.y = rd.y > 0.0 ? 0.97 : 0.04 + 0.1 * z; sh = rd.y > 0.0 ? 0.8 : 0.55 + 0.2 * z; } }
      vec2 gx = dFdx(vSkin.xy) * vec2(0.5 / W, 1.0 / (hi - lo)) * vec2(0.25, 0.5), gy = dFdy(vSkin.xy) * vec2(0.5 / W, 1.0 / (hi - lo)) * vec2(0.25, 0.5); float k = floor(vWin.w), f = floor(fract(vWin.w) * 10.0 + 0.5);
      vec3 c = textureGrad(uRooms, (clamp(u, 0.01, 0.99) + vec2(k, 1.0)) * vec2(0.25, 0.5), gx, gy).rgb * sh;
      if (f > 0.5) { vec3 q = ro + rd * (-0.3 / rd.z); vec2 v = vec2(q.x / (hw * 1.25) * 0.5 + 0.5, (q.y + 0.06) / (hw * 2.5)); if (v.x > 0.01 && v.x < 0.99 && v.y > 0.0 && v.y < 0.99) { vec4 p = textureGrad(uRooms, (v + vec2(f - 1.0, 0.0)) * vec2(0.25, 0.5), gx, gy); c = mix(c, p.rgb * 0.82, p.a); } }
      return c;
    }
    // under the surface everything takes on the colour of the water, and nets of light run over it
    vec3 sunk(vec3 c) { float d = -vWp.y; if (d < -1.4) return c; float slime = smoothstep(-4.5, -1.5, vWp.y) * smoothstep(1.3, 0.0, vWp.y + (texture2D(uGrain, vec2(vWp.x + vWp.z, vWp.y) * 0.31).g - 0.5) * 2.4) * step(0.5, vSkin.z) * step(vSkin.z, 1.5); c = mix(c, c * vec3(0.32, 0.62, 0.42), slime * 0.8); d = max(d, 0.0); vec3 sea = mix(vec3(0.012, 0.075, 0.095), vec3(0.03, 0.2, 0.22), uUnder); c = mix(c, sea, (1.0 - exp(-d * mix(0.22, 0.014, uUnder))) * smoothstep(0.0, 0.8, d)); c *= mix(vec3(1.0), vec3(0.94, 1.03, 1.0), uUnder);
      vec2 q = vWp.xz * 0.33 + vWp.y * vec2(0.13, 0.21); float a = texture2D(uGrain, q * 0.16 + uTime * 0.012).g, b = texture2D(uGrain, q * 0.21 - uTime * 0.015 + 0.4).g, net = smoothstep(0.075, 0.0, abs(a - b)); return c + vec3(0.45, 0.8, 0.62) * net * exp(-d * 0.12) * 0.24 * uUnder * step(0.3, d); }`,
    color: 'if (uShow < 0.999 && texture2D(uGrain, gl_FragCoord.xy / 97.0).a > uShow) discard; vec3 wl = texture2D(uWall, vSkin.xy).rgb; diffuseColor.rgb *= mix(vec3(1.0), wl * 1.06, step(0.5, vSkin.z) * step(vSkin.z, 1.5));',
    end: `if (vSkin.z > 1.5 && vSkin.z < 2.5) { float ca; vec3 pic = roomIn(ca); if (ca < 0.5) discard; float lit = uLit[int(vWin.z + 0.5)], dk = dot(pic, vec3(0.3, 0.5, 0.2)); outgoingLight = mix(pic * vec3(0.09, 0.08, 0.17) + vec3(0.012, 0.01, 0.03), pic * (0.5 + 1.1 * dk) * 1.65, lit); outgoingLight += uMoonGlow * 0.05 * (1.0 - lit); }
      if (vSkin.z > 3.5) outgoingLight += diffuseColor.rgb * vSkin.x;
      outgoingLight = sunk(outgoingLight);` }
};
// parts of a tower: [geometry, colour, matrix], the skin and window data kept where a geometry brings its own
function bake(list) {
  const out = []; for (const [g, c, m, glow] of list) { const q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m); q.clearGroups(); const n = q.attributes.position.count, x = c instanceof Color ? c : new Color(c), sh = g.userData.shade, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) {
      const e = sh ? sh[i] : 1; col[i * 3] = x.r * e; col[i * 3 + 1] = x.g * e; col[i * 3 + 2] = x.b * e; } if (!q.attributes.aSkin || glow) q.setAttribute('aSkin', new Float32BufferAttribute(glow ? Array(n).fill([glow, 0, 4]).flat() : new Float32Array(n * 3), 3));
    if (!q.attributes.aWin) q.setAttribute('aWin', new Float32BufferAttribute(new Float32Array(n * 4), 4)); for (const k of Object.keys(q.attributes)) if (['position', 'normal', 'aSkin', 'aWin'].indexOf(k) < 0) q.deleteAttribute(k); q.setAttribute('color', new Float32BufferAttribute(col, 3)); out.push(q); }
  return mergeGeometries(out, false);
}
// something that goes round: profile [[radius, y], …] from below, between two angles (0 looks at us, π/2 to the right)
function turned(prof, o) {
  o = o || {}; const n = o.seg || 40, a0 = o.a0 || 0, a1 = o.a1 === undefined ? TAU : o.a1, p = [], nn = [], sk = [], ix = [], k = Math.max(1, Math.round((o.r || prof[0][0]) * TAU / TILE)); let base = 0;
  for (let j = 0; j + 1 < prof.length; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, pj = prof[j - 1], q = prof[j + 2], soft = o.soft, n0 = soft && pj ? [y1 - pj[1], pj[0] - r1] : [nr, ny], n1 = soft && q ? [q[1] - y0, r0 - q[0]] : [nr, ny], N = (v) => { const e = Math.hypot(v[0], v[1]) || 1; return [v[0] / e, v[1] / e]; }, A = N(n0), B = N(n1);
    for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), s = Math.sin(a), c = Math.cos(a); p.push(s * r0, y0, c * r0, s * r1, y1, c * r1); nn.push(s * A[0], A[1], c * A[0], s * B[0], B[1], c * B[0]); sk.push(a / TAU * k, y0 / TILE, o.paint ? 1 : 0, a / TAU * k, y1 / TILE, o.paint ? 1 : 0); if (i < n) { const u = base + i * 2; ix.push(u, u + 2, u + 1, u + 2, u + 3, u + 1); } } base += (n + 1) * 2; }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(nn, 3)); g.setAttribute('aSkin', new Float32BufferAttribute(sk, 3)); g.setIndex(ix); return g;
}
// a matrix that hangs a flat thing on a round wall: at angle a, radius r, height y; dx along the wall, tilt forward, roll
export const onWall = (a, r, y, dx, rx, rz, s) => { const m = at(0, 0, 0, rx || 0, 0, rz || 0, s === undefined ? 1 : s), q = at(Math.sin(a) * r + Math.cos(a) * (dx || 0), y, Math.cos(a) * r - Math.sin(a) * (dx || 0), 0, a, 0); return q.multiply(m); };
// a cone of scalloped tiles; the tip leans a little, as if somebody had bent it with a finger
function coneRoof(R, H, c, o) {
  o = o || {}; const out = [], rows = o.rows || Math.round(H / 0.52), base = new Color(c), r = rng(o.seed || 4), bend = o.bend === undefined ? 0.5 : o.bend, rad = (t) => R * Math.pow(1 - t, o.curve || 1.16) + 0.02, X = (t) => bend * t * t * t * H * 0.16; const seg = o.seg || 5;
  for (let j = 0; j < rows; j++) { const t0 = j / rows, t1 = Math.min(1, (j + 1.5) / rows), r0 = rad(t0) + 0.07, r1 = rad(t1), y0 = t0 * H, y1 = t1 * H, m = Math.max(5, Math.round(TAU * r0 / (o.tile || 0.62))), p = [], sh = [], col = base.clone().multiplyScalar(0.88 + r() * 0.2), n = m * seg, off = (j % 2) * 0.5, dn = Math.min(0.3, r0 * TAU / m * 0.5);
    for (let i = 0; i < n; i++) { const P = (k) => { const u = k / n, a = u * TAU, q = ((k / seg + off) % 1 + 1) % 1, d = Math.sin(Math.PI * q) * dn; return { a, d };
        }, A = P(i), B = P(i + 1), low = (e) => [Math.sin(e.a) * (r0 + e.d * 0.35) + X(t0), y0 - e.d, Math.cos(e.a) * (r0 + e.d * 0.35)], top = (e) => [Math.sin(e.a) * r1 + X(t1), y1, Math.cos(e.a) * r1], a0 = low(A), b0 = low(B), a1 = top(A), b1 = top(B), u0 = (e) => [Math.sin(e.a) * (r0 + e.d * 0.35 - 0.05) + X(t0), y0 - e.d - 0.012, Math.cos(e.a) * (r0 + e.d * 0.35 - 0.05)], a2 = u0(A), b2 = u0(B);
      p.push(...a0, ...b0, ...a1, ...b0, ...b1, ...a1, ...a2, ...b2, ...a0, ...b2, ...b0, ...a0); sh.push(1.08, 1.08, 0.46, 1.08, 0.46, 0.46, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.userData.shade = sh; out.push([g, col]); }
  out.tip = new Vector3(X(1), H, 0); return out;
}
const sector = (r0, r1, a0, a1, y, t, n) => turned([[r0, y - t], [r1, y - t], [r1, y], [r0, y], [r0, y - t]], { seg: n || Math.max(3, Math.round((a1 - a0) * 5)), a0, a1 });

export class Tower {
  // {x, z, r, h: top of the wall, wall: colour, skin: 'blocks' | 'plaster' | 'scales', bands: [colours] (striped), roof: {c, h, bend, over}, wins: [[angle, y, w, h, lit, room, who]], decks: [{y, a0, a1, w, rail}], doors: [[a, y, colour]],
  //  stairs: {y0, y1, a0, dir}, flag: colour, chimney: angle, cornice: [y], shut: colour of the shutters, deep: how far it goes down, plain: no small things}
  constructor(o) {
    this.show = { value: 1 }; this.o = o; const r = rng((o.seed || 1) * 977 + 5), R = this.r = o.r, H = this.h = o.h, deep = o.deep === undefined ? 12 : o.deep, L = []; this.group = new Group(); this.group.position.set(o.x, 0, o.z); this.x = o.x; this.z = o.z; const add = (g, c, m, glow) => L.push([g, c, m, glow]), ink = '#1c1626', plain = !!o.plain;
    const rad = this.rad = (y) => R * (1.05 - 0.07 * clamp01((y + 2) / (H + 2)) + 0.018 * noise1(y * 0.35, o.seed || 1) + 0.12 * smooth(clamp01((1.5 - y) / 3.5)));
    // the wall, floor by floor
    const seg = plain ? 26 : 44; if (o.bands) { const bh = o.band || 2.1; let k = 0; for (let y = -deep; y < H; y += bh, k++) { const y1 = Math.min(H, y + bh), pf = [0, 0.5, 1].map((t) => { const q = lerp(y, y1, t); return [rad(q), q]; }); add(turned(pf, { seg, paint: true, soft: true, r: R }), o.bands[k % o.bands.length]); }
      } else for (const [ya, yb] of o.open ? [[-deep, o.open[0]], [o.open[1], H]] : [[-deep, H]]) { const pf = [], n = Math.round((yb - ya) / 1.6); for (let i = 0; i <= n; i++) { const y = lerp(ya, yb, i / n); pf.push([rad(y), y]); } add(turned(pf, { seg, paint: true, soft: true, r: R }), o.wall); }
    for (const y of o.cornice || []) { const q = rad(y); add(turned([[q - 0.02, y - 0.12], [q + 0.1, y - 0.07], [q + 0.13, y + 0.05], [q - 0.02, y + 0.1]], { seg }), o.trim || EDGE); }
    // roof
    if (o.roof) { const f = o.roof, q = rad(H), ov = f.over === undefined ? 0.5 : f.over, y = H - 0.05; add(turned([[q - 0.05, y - 0.35], [q + 0.16, y - 0.22], [q + 0.16, y - 0.05], [q + ov, y + 0.02]], { seg }), o.trim || EDGE);
      const T = coneRoof(q + ov, f.h, f.c, { bend: f.bend, seed: o.seed, seg: plain ? 3 : 5, rows: f.rows, tile: f.tile, curve: f.curve }); for (const [g, c] of T) add(g, c, at(0, y, 0)); this.tip = new Vector3(T.tip.x, y + f.h, 0); const t = this.tip, pole = o.flag ? 1.5 : 0.35;
      add(new CylinderGeometry(0.03, 0.045, pole, 6), '#4a3040', at(t.x, t.y + pole / 2 - 0.1, 0)); add(new SphereGeometry(0.1, 8, 6), '#ffd14d', at(t.x, t.y + pole - 0.08, 0)); if (o.flag) this._flag(add, o.flag, t.x, t.y + pole - 0.42, 0, r() * 6); }
    // windows: a hole one can look into, a black line, a card frame, a sill, shutters, flowers
    this.wins = []; this.lit = { value: new Float32Array(24) }; (o.wins || []).forEach((w, i) => this._window(add, w, i, r, plain));
    for (const d of o.doors || []) { const [a, y, c] = d, q = rad(y + 0.8) + 0.03, dw = 0.96, dh = 1.7, ar = arch(0, 0, dw, dh, { round: 0.9, n: 9 }), big = arch(0, -0.02, dw + 0.24, dh + 0.14, { round: 0.9, n: 9 }), M = (z, dy) => onWall(a, q + z, y + (dy || 0)); add(cut(outline(big), 0.07), ink, M(-0.05));
      add(cut(outline(arch(0, 0, dw + 0.14, dh + 0.08, { round: 0.9, n: 9 })), 0.07), tint(c, 0.22), M(-0.02)); add(cut(outline(ar), 0.07), c, M(0.02)); for (const e of [-0.22, 0, 0.22]) add(new BoxGeometry(0.02, dh * 0.86, 0.02), ink, onWall(a, q + 0.1, y + dh * 0.44, e));
      add(new SphereGeometry(0.05, 8, 6), '#ffd66b', onWall(a, q + 0.12, y + dh * 0.45, dw * 0.34)); }
    this.decks = (o.decks || []).map((d) => this._deck(add, d, plain)); if (o.stairs) this._stairs(add, o.stairs); if (o.chimney !== undefined) { const a = o.chimney, q = rad(H) * 0.62, y = H + o.roof.h * 0.3, c = '#b5533c'; add(new CylinderGeometry(0.2, 0.24, 1.7, 10), c, at(Math.sin(a) * q, y + 0.5, Math.cos(a) * q)); add(new CylinderGeometry(0.29, 0.29, 0.15, 10), tint(c, 0.12), at(Math.sin(a) * q, y + 1.35, Math.cos(a) * q)); this.chimney = new Vector3(Math.sin(a) * q, y + 1.45, Math.cos(a) * q); }
    if (o.more) o.more(add, this, onWall);
    this.parts = L; this.mesh = new Mesh(bake(L), towerMat(o.skin || 'plaster', this.lit, this.show)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.group.add(this.mesh); this.on = this.wins.map((w) => w.lit); this.on.forEach((v, i) => { this.lit.value[i] = v; });
  }
  _flag(add, c, x, y, z, ph) { const p = [], sk = [], n = 7, L = 1.5, h = 0.46; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, H = (t) => h * (1 - t * 0.55), cutE = (t) => (t > 0.99 ? 0.12 : 0), v = (t, s) => { p.push(x + t * L - (s === 0 ? cutE(t) : 0), y + s * H(t) / 2, z); sk.push(t * L, ph, 3); };
      for (const [s0, s1] of [[-1, 0], [0, 1]]) { v(a, s0); v(b, s0); v(b, s1); v(a, s0); v(b, s1); v(a, s1); } } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('aSkin', new Float32BufferAttribute(sk, 3)); add(g, c); }
  _window(add, w, i, r, plain) {
    const [a, y, ww, wh, lit, room, who] = w, o = this.o, q = this.rad(y + wh / 2), ink = '#1c1626', far = q + 0.02 - (q - Math.sqrt(Math.max(0, q * q - ww * ww / 4))) * 0.35, sh = arch(0, 0, ww, wh, { round: 0.9, n: plain ? 6 : 9 }), big = (e, d) => arch(0, -d, ww + e * 2, wh + e + d, { round: 0.9, n: plain ? 6 : 9 });
    { const g = new BufferGeometry(), x0 = -ww / 2, x1 = ww / 2; g.setAttribute('position', new Float32BufferAttribute([x0, 0, 0, x1, 0, 0, x1, wh, 0, x0, 0, 0, x1, wh, 0, x0, wh, 0], 3)); g.setAttribute('normal', new Float32BufferAttribute(Array(6).fill([0, 0, 1]).flat(), 3));
      g.setAttribute('aSkin', new Float32BufferAttribute([x0, 0, 2, x1, 0, 2, x1, wh, 2, x0, 0, 2, x1, wh, 2, x0, wh, 2], 3)); g.setAttribute('aWin', new Float32BufferAttribute(Array(6).fill([ww, wh, i, (room || 0) + (who ? who * 0.1 : 0)]).flat(), 4)); add(g, '#ffffff', onWall(a, far + 0.045, y)); }
    const ring = (e, d, t, c, z) => { const s = outline(big(e, d)); s.holes.push(hole(sh)); add(cut(s, t), c, onWall(a, far + z, y)); }; ring(0.17, 0.14, 0.05, ink, -0.04); ring(0.115, 0.1, 0.1, o.trim || EDGE, -0.02);
    if (!plain) { add(new BoxGeometry(ww + 0.42, 0.09, 0.34), o.trim || EDGE, onWall(a, far + 0.14, y - 0.1)); add(new BoxGeometry(0.045, wh - 0.05, 0.035), o.trim || EDGE, onWall(a, far + 0.075, y + wh / 2)); add(new BoxGeometry(ww - 0.02, 0.045, 0.035), o.trim || EDGE, onWall(a, far + 0.075, y + wh * 0.56));
      if (o.shut && (i + (o.seed || 0)) % 3) for (const s of [-1, 1]) { const da = s * (ww / 2 + 0.36) / q; add(new BoxGeometry(ww * 0.5, wh * 0.92, 0.05), o.shut, onWall(a + da, q + 0.06, y + wh * 0.47));
        for (let k = 0; k < 5; k++) add(new BoxGeometry(ww * 0.36, 0.035, 0.02), tint(o.shut, -0.16), onWall(a + da, q + 0.095, y + wh * (0.17 + k * 0.15))); } if (o.boxes && (i % 2 === 0)) { add(new BoxGeometry(ww + 0.16, 0.24, 0.22), '#a5663a', onWall(a, far + 0.3, y - 0.24)); for (let k = 0; k < 6; k++) {
          const dx = -ww / 2 + (k + 0.5) / 6 * ww; add(new ConeGeometry(0.075, 0.24, 5), k % 2 ? '#3f9a4c' : '#5fb552', onWall(a, far + 0.3, y - 0.03, dx)); add(new SphereGeometry(0.062, 6, 5), ['#ff6f91', '#ffd14d', '#ffffff', '#ff8f5a'][(k + (o.seed || 0)) % 4], onWall(a, far + 0.33 + (k % 2) * 0.05, y + 0.11 + (k % 3) * 0.03, dx)); }
        } }
    this.wins.push({ a, y, w: ww, h: wh, lit: lit ? 1 : 0, at: new Vector3(this.x + Math.sin(a) * (q + 0.2), y + wh / 2, this.z + Math.cos(a) * (q + 0.2)) });
  }
  // a gallery round a part of the wall: planks, brackets, posts and a rope to hold on to
  _deck(add, d, plain) {
    const q = this.rad(d.y), w = d.w || 1.6, a0 = d.a0, a1 = d.a1, R1 = q + w, n = Math.max(3, Math.round((a1 - a0) * R1 / 0.42)), c = d.c || '#c98f52', trim = this.o.trim || EDGE; for (let i = 0; i < n; i++) add(sector(q - 0.12, R1, lerp(a0, a1, (i + 0.04) / n), lerp(a0, a1, (i + 0.96) / n), d.y, 0.12, 2), tint(c, ((i * 7) % 5 - 2) * 0.022)); add(sector(R1 - 0.03, R1 + 0.06, a0, a1, d.y + 0.03, 0.2), trim);
    const m = Math.max(2, Math.round((a1 - a0) * q / 1.5)); for (let i = 0; i <= m; i++) { const a = lerp(a0 + 0.08, a1 - 0.08, i / m); add(new BoxGeometry(0.12, 0.14, w * 0.95), '#8a5a34', onWall(a, q + w * 0.47, d.y - 0.18)); add(new BoxGeometry(0.11, 0.12, w * 0.86), '#7a4e2e', onWall(a, q + w * 0.3, d.y - 0.2 - w * 0.29, 0, -0.72)); }
    if (d.rail !== false) { const gaps = d.gaps || [], open = (a) => gaps.some((g) => Math.abs(a - g[0]) < g[1]), k = Math.max(2, Math.round((a1 - a0) * R1 / 0.62)), pc = d.post || '#f1ead9'; for (let i = 0; i <= k; i++) { const a = lerp(a0 + 0.02, a1 - 0.02, i / k); if (open(a)) continue;
        add(new CylinderGeometry(0.035, 0.045, 0.66, 6), pc, at(Math.sin(a) * (R1 - 0.07), d.y + 0.33, Math.cos(a) * (R1 - 0.07))); add(new SphereGeometry(0.06, 7, 5), d.knob || '#e8b23f', at(Math.sin(a) * (R1 - 0.07), d.y + 0.68, Math.cos(a) * (R1 - 0.07))); if (i < k) { const b = lerp(a0 + 0.02, a1 - 0.02, (i + 1) / k);
          if (!open(b)) for (const h of plain ? [0.58] : [0.32, 0.58]) { const f = (e) => new Vector3(Math.sin(e) * (R1 - 0.07), d.y + h, Math.cos(e) * (R1 - 0.07)), mid = f((a + b) / 2); mid.y -= 0.045; add(new TubeGeometry(new CatmullRomCurve3([f(a), mid, f(b)]), 3, 0.018, 4), '#e8d7a8'); } } } }
    return { y: d.y, a0, a1, r0: q, r1: R1 };
  }
  // steps that wind round the outside
  _stairs(add, s) { const dir = s.dir || 1, w = s.w || 0.85, rise = 0.24, n = Math.round((s.y1 - s.y0) / rise), c = s.c || '#e9e1cf', rail = []; let a = s.a0; this.steps = []; for (let i = 0; i < n; i++) { const y = s.y0 + i * rise, q = this.rad(y), da = dir * 0.4 / (q + w * 0.5);
      add(sector(q - 0.1, q + w, a - Math.abs(da) * 0.54, a + Math.abs(da) * 0.54, y, 0.13, 1), tint(c, ((i * 5) % 7 - 3) * 0.018)); this.steps.push([a, y, q + w * 0.55]); if (i % 3 === 0) { add(new CylinderGeometry(0.022, 0.028, 0.72, 5), '#8a5a34', at(Math.sin(a) * (q + w - 0.06), y + 0.36, Math.cos(a) * (q + w - 0.06)));
        rail.push(new Vector3(Math.sin(a) * (q + w - 0.06), y + 0.72, Math.cos(a) * (q + w - 0.06))); } a += da; } if (rail.length > 2) add(new TubeGeometry(new CatmullRomCurve3(rail), rail.length * 3, 0.02, 4), '#e8d7a8'); }
  light(i, v) { this.on[i] = v; }
  update(dt) { const L = this.lit.value; for (let i = 0; i < this.on.length; i++) L[i] += (this.on[i] - L[i]) * (1 - Math.exp(-dt * 4)); }
  // a place on the tower in the world: angle, distance from the axis, height
  spot(a, d, y, out) { return (out || new Vector3()).set(this.x + Math.sin(a) * d, y, this.z + Math.cos(a) * d); }
}
export const UNDER = { value: 0 };
function towerMat(skin, lit, show) { return paper({ vertexColors: true, side: DoubleSide, grain: 0.55, crayon: 0.12, wrap: 0.36, rim: 0.4, vert: HOUSE.vert, frag: HOUSE.frag, uniforms: { uWall: { value: wallPicture(skin) }, uRooms: { value: rooms() }, uLit: lit, uShow: show || { value: 1 }, uUnder: UNDER }, key: 'tower' }); }

// ── small things that come in numbers ──
const r2 = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
const PRE = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
const QUAD = () => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new Sphere(new Vector3(), 1e6); return g; };
// soft light round every lamp and window: [{at, r, c, k}], one mesh; `set(i, k)` turns one up or down
export class Glows {
  constructor(list) {
    const n = list.length, g = QUAD(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Color(); list.forEach((q, i) => { a.set([q.at.x, q.at.y, q.at.z, q.r || 1], i * 4); c.set(q.c || '#ffbf5a'); b.set([c.r, c.g, c.b, q.k === undefined ? 0.3 : q.k], i * 4); }); this.k0 = list.map((q) => (q.k === undefined ? 0.3 : q.k)); this.on = new Float32Array(n).fill(1);
    g.setAttribute('aA', this.A = new InstancedBufferAttribute(a, 4)); g.setAttribute('aB', this.B = new InstancedBufferAttribute(b, 4)); g.instanceCount = n;
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: { uTime: U.uTime, uAir: U.uAir }, vertexShader: 'attribute vec4 aA, aB; uniform float uTime; uniform vec4 uAir; varying vec2 vU; varying vec3 vC; void main() { vU = position.xy; vec4 m = modelViewMatrix * vec4(aA.xyz, 1.0); float d = length(m.xyz); m.xy += position.xy * aA.w * (1.0 + d * 0.004); vC = aB.rgb * aB.a * (0.94 + 0.06 * sin(uTime * 3.0 + aA.x * 5.0)) * exp(-pow(d * uAir.x * 0.8, 1.5)); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 vU; varying vec3 vC; void main() { float a = pow(max(0.0, 1.0 - length(vU)), 2.3); gl_FragColor = vec4(vC * a, 0.0); }' }, PRE)));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 13; this.group = new Group(); this.group.add(this.mesh);
  }
  set(i, k) { this.B.array[i * 4 + 3] = this.k0[i] * k; this.B.needsUpdate = true; }
}
// foam: ruffs of cut paper round the foot of every tower, two turning against each other
class Ruffs {
  constructor(feet, fine) { const m = 22, p = [], c = [], T = fine ? 7 : 5; for (let i = 0; i < m * T; i++) { const f = (k) => { const u = k / T, q = u % 1, a = k / (m * T) * TAU, h = Math.pow(Math.sin(Math.PI * q), 0.42) * (0.74 + 0.26 * Math.sin(Math.floor(u) % m * 2.4)); return [a, h];
        }, [a, h] = f(i), [b, e] = f(i + 1), lo = (x) => [Math.sin(x) * 0.97, -0.34, Math.cos(x) * 0.97], hi = (x, y) => [Math.sin(x) * (1.0 + y * 0.3), y * 0.27 - 0.06, Math.cos(x) * (1.0 + y * 0.3)]; p.push(...lo(a), ...lo(b), ...hi(a, h), ...lo(b), ...hi(b, e), ...hi(a, h)); for (const y of [0, 0, h, 0, e, h]) {
        const k = 0.3 + 0.95 * y; c.push(0.7 * k, 0.95 * k + 0.05, 0.93 * k + 0.05); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.computeVertexNormals(); this.feet = feet; this.mesh = new InstancedMesh(g, paper({ vertexColors: true, side: DoubleSide, grain: 0.7, thin: 0.5, wrap: 0.6, rim: 0.8 }), feet.length * 2); this.mesh.frustumCulled = false; this.group = new Group(); this.group.add(this.mesh); this.o = new Mesh(); }
  update(dt, t) { const o = this.o; this.feet.forEach((f, i) => { const y = swell(f.x, f.z, U.uTime.value) + (f.up || 0); for (let k = 0; k < 2; k++) { const s = f.r * (k ? 1.17 : 1.04) * (1 + 0.035 * Math.sin(t * 1.3 + i + k * 2.4)) * (f.k === undefined ? 1 : f.k); o.position.set(f.x, y + (k ? 0.0 : 0.16) + 0.1 * Math.sin(t * 1.1 + k * 3 + i), f.z); o.rotation.y = (k ? -1 : 1) * t * 0.06 + i; o.scale.set(s, k ? 1.35 : 1.8, s); o.updateMatrix(); this.mesh.setMatrixAt(i * 2 + k, o.matrix); } }); this.mesh.instanceMatrix.needsUpdate = true; }
}
// towers far away on all sides, with a few lit windows
function farTowers(places) {
  const tall = 10, parts = []; const w = []; for (let k = 0; k < 9; k++) if (k % 3 !== 1) w.push([new BoxGeometry(0.26, 0.42, 0.1), '#ffffff', at(Math.sin(k * 2.2) * 0.84, 1.2 + k * 0.92, Math.cos(k * 2.2) * 0.84, 0, k * 2.2, 0)]);
  const body = tinted([[new CylinderGeometry(0.88, 1, tall + 6, 12, 1, true), '#ffffff', at(0, tall / 2 - 3, 0)], [new ConeGeometry(1.24, 2.7, 12), '#5a4a6a', at(0, tall + 1.3, 0)]]), wins = tinted(w), P = [new InstancedMesh(body, paper({ vertexColors: true, grain: 0.6, crayon: 0.3, rim: 0.2 }), places.length), new InstancedMesh(wins, new MeshBasicMaterial({ vertexColors: true, color: new Color(2.1, 1.35, 0.5) }), places.length)], o = new Mesh(), c = new Color(), G = new Group();
  places.forEach((q, i) => { o.position.set(q[0], 0, q[1]); o.rotation.y = i * 1.3; o.scale.set(q[2], q[3] / tall, q[2]); o.updateMatrix(); P[0].setMatrixAt(i, o.matrix); P[1].setMatrixAt(i, o.matrix); P[0].setColorAt(i, c.set(q[4])); }); for (const m of P) { m.frustumCulled = false; G.add(m); } return G;
}
// ── little people ── a figure of a few pieces: for those who live here and whom one meets in passing. Hands that wave do it in the shader
// pose: 'hang' (under a rope, the hands at y 0) | 'wave' | 'stand' | 'sit'
export function mini(o) {
  const L = [], skin = o.skin || '#ffd9bf', hair = o.hair || '#6b4326', dress = o.dress || '#e8b23f', hang = o.pose === 'hang', sit = o.pose === 'sit', y0 = hang ? -1.72 : sit ? -0.24 : 0, S = (g, c, m, arm) => { g.userData.arm = arm; L.push([g, c, m]); }, tube = (a, b, r0, r1, c, arm) => {
    const d = new Vector3().subVectors(b, a), g = new CylinderGeometry(r1, r0, d.length(), 6); g.applyQuaternion(new Quaternion().setFromUnitVectors(UPV, d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); S(g, c, null, arm); }, V = (x, y, z) => new Vector3(x, y0 + y, z);
  S(new CylinderGeometry(0.09, o.pants ? 0.17 : 0.27, 0.52, 10), dress, at(0, y0 + 0.58, 0)); S(new SphereGeometry(0.27, 12, 9), skin, at(0, y0 + 1.1, 0)); S(new SphereGeometry(0.29, 12, 7, 0, TAU, 0, 1.5), hair, at(0, y0 + 1.13, -0.03, -0.42)); if (o.tails) for (const s of [-1, 1]) S(new SphereGeometry(0.1, 7, 5), hair, at(s * 0.34, y0 + 1.12, -0.06, 0, 0, 0, 1.5, 1, 1)); if (o.hat) S(new ConeGeometry(0.26, 0.34, 9), o.hat, at(0, y0 + 1.46, -0.03)); if (o.bun) S(new SphereGeometry(0.13, 8, 6), hair, at(0, y0 + 1.4, -0.08));
  for (const s of [-1, 1]) { S(new SphereGeometry(0.032, 6, 5), '#2a1a28', at(s * 0.1, y0 + 1.1, 0.255)); S(new SphereGeometry(0.045, 6, 4), '#f29a8e', at(s * 0.16, y0 + 1.02, 0.21, 0, 0, 0, 1, 0.7, 0.5)); if (hang) tube(V(s * 0.12, 0.8, 0), new Vector3(s * 0.2, 0.0, 0), 0.05, 0.045, o.sleeve || dress);
    else if ((o.pose === 'wave' || o.wave) && s === (o.side || 1)) tube(V(s * 0.12, 0.8, 0), V(s * 0.42, 1.18, 0.04), 0.05, 0.05, o.sleeve || dress, [s * 0.12, y0 + 0.8, 0]); else tube(V(s * 0.12, 0.8, 0), V(s * 0.27, 0.5, 0.1), 0.05, 0.045, o.sleeve || dress);
    tube(V(s * 0.09, 0.36, 0), sit ? V(s * 0.1, 0.32, 0.3) : V(s * 0.1, 0.05, hang ? -0.12 : 0), 0.055, 0.05, o.pants || '#f6efe6'); S(new SphereGeometry(0.075, 7, 5), o.shoes || '#c9473c', sit ? at(s * 0.1, y0 + 0.3, 0.36) : at(s * 0.1, y0 + 0.04, hang ? -0.08 : 0.05, 0, 0, 0, 0.9, 0.7, 1.4)); }
  S(new TorusGeometry(0.07, 0.014, 4, 8, Math.PI), '#8e2f3f', at(0, y0 + 1.03, 0.255, 0.2, 0, Math.PI)); if (hang) { S(new BoxGeometry(0.035, 0.6, 0.07), o.belt || '#d6383c', at(-0.11, 0.18, 0, 0, 0, -0.42)); S(new BoxGeometry(0.035, 0.6, 0.07), o.belt || '#d6383c', at(0.11, 0.18, 0, 0, 0, 0.42)); }
  return L;
}
const KINDS = [{ hair: '#ef7426', dress: '#3f86cf', tails: 1 }, { hair: '#2a1a1c', dress: '#4caf6a', skin: '#a86c48', pants: '#5a4a8e' }, { hair: '#f3cf62', dress: '#e87fae' }, { hair: '#7a4a2c', dress: '#e0a528', pants: '#2f5fae' }, { hair: '#2b2030', dress: '#c95fb0', skin: '#f1c39c', tails: 1 }, { hair: '#dfe0ea', dress: '#7a6ab8', bun: 1 }, { hair: '#6b4326', dress: '#d9524a', hat: '#ffd14d', pants: '#3f5f7e' }, { hair: '#a8562c', dress: '#59b6b0', hat: '#c9473c' }];
const armed = (list) => { const out = []; for (const [g, c, m] of list) { const q = tinted([[g, c, m]]), n = q.attributes.position.count, a = new Float32Array(n * 4), v = g.userData.arm; if (v) { const p = new Vector3(...v); if (list.at) p.applyMatrix4(list.at); for (let i = 0; i < n; i++) a.set([p.x, p.y, p.z, 1], i * 4); } if (list.at) q.applyMatrix4(list.at); q.setAttribute('aArm', new Float32BufferAttribute(a, 4)); out.push(q); } return out; };
const WAVING = { pars: 'attribute vec4 aArm; uniform float uTime, uStill;', begin: 'if (aArm.w > 0.5) { float a = sin(uTime * 7.0 + aArm.x * 3.0 + aArm.z) * 0.42 * (1.0 - uStill) * smoothstep(-0.3, 0.5, sin(uTime * 0.7 + aArm.x + aArm.z * 0.3)); vec3 d = transformed - aArm.xyz; transformed = aArm.xyz + vec3(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y, d.z); }' };
export function crowd(list) { const G = []; for (const q of list) { const L = mini(Object.assign({ pose: 'wave' }, KINDS[q.k % KINDS.length], q)); L.at = at(q.x, q.y, q.z, 0, q.yaw || 0, 0, q.s || 0.95); G.push(...armed(L)); } const m = new Mesh(mergeGeometries(G, false), paper({ vertexColors: true, grain: 0.5, wrap: 0.42, rim: 0.6, vert: WAVING, key: 'crowd' })); m.castShadow = true; return m; }
// children on the other ropes: every kind is one instanced mesh; runs: [{rope, kind, v, s0, gap}] go down again and again
export class Traffic {
  constructor(runs, o) { this.runs = runs; const by = {}; runs.forEach((r) => { (by[r.kind] || (by[r.kind] = [])).push(r); }); this.group = new Group();
    this.sets = Object.keys(by).map((k) => { const m = new InstancedMesh(tinted(mini(Object.assign({ pose: 'hang' }, KINDS[k]))), paper({ vertexColors: true, grain: 0.5, wrap: 0.42, rim: 0.7 }), by[k].length); m.frustumCulled = false; this.group.add(m); return { m, list: by[k] }; }); this.o = new Mesh(); this.p = new Vector3();
    this.d = new Vector3(); this.on = o && o.on === false ? 0 : 1; this.k = this.on; for (const r of runs) { r.s = r.s0 || 0; r.at = new Vector3(0, -99, 0); r.wait = r.idle ? 1e9 : 0; } }
  update(dt, t) { const { o, p, d } = this; this.k += (this.on - this.k) * (1 - Math.exp(-dt * 1.5)); for (const { m, list } of this.sets) {
      list.forEach((r, i) => { const L = r.rope.L; if (r.wait > 0) r.wait -= dt; else { r.s += (r.v || 7) * dt * (0.35 + 0.65 * smooth(clamp01(r.s / 9))); if (r.s > L - 0.6) { r.s = 0.4; r.wait = r.gap || 3; } } const e = Math.min(smooth(clamp01(r.s / 1.2)), smooth(clamp01((L - r.s) / 1.6))) * (r.wait > 0 ? 0 : 1) * this.k; r.rope.pos(r.s, p); r.rope.dir(r.s, d); r.at.copy(p); o.position.copy(p); o.position.y -= 0.42; o.rotation.set(0.24, Math.atan2(d.x, d.z) + Math.sin(t * 0.7 + i) * 0.5, Math.sin(t * 2.1 + i * 2) * 0.16, 'YXZ'); o.scale.setScalar(Math.max(0.001, e)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.instanceMatrix.needsUpdate = true; } }
}
// paper boats with a light on board
class Boats {
  constructor(list) {
    const s = [[-0.95, 0.52], [0.95, 0.52], [0.62, 0], [-0.62, 0]], hull = (z, r) => cut(outline(s), 0.03).applyMatrix4(at(0, 0, z, r)), L = [[hull(0.24, -0.42), '#fbf5e6'], [hull(-0.27, 0.42), '#e9dfcb'], [cut(outline([[-0.42, 0.3], [0.42, 0.3], [0, 1.15]]), 0.03), '#fffaf0', at(0, 0, 0)], [new CylinderGeometry(0.09, 0.09, 0.16, 8), '#ffd66b', at(0.6, 0.72, 0)], [new CylinderGeometry(0.012, 0.012, 0.4, 4), '#6a4a3a', at(0.6, 0.5, 0)]].map(([g, c, m]) => [g, c, m || null]);
    this.list = list; this.m = new InstancedMesh(tinted(L), paper({ vertexColors: true, side: DoubleSide, grain: 0.7, thin: 0.4, rim: 0.7, wrap: 0.5 }), list.length); this.m.castShadow = true; this.m.frustumCulled = false; this.group = new Group(); this.group.add(this.m); this.o = new Mesh(); }
  update(dt, t) { const o = this.o;
    this.list.forEach((b, i) => { const x = b.x + Math.sin(t * 0.07 + i * 2) * (b.way || 3), z = b.z + Math.cos(t * 0.05 + i) * 1.6, T = U.uTime.value, y = swell(x, z, T); b.v = (b.v || 0) + ((0 - (b.j || 0)) * 40 - (b.v || 0) * 3) * dt; b.j = (b.j || 0) + b.v * dt; o.position.set(x, y + 0.16 + Math.max(-0.2, b.j), z); o.rotation.set(0.1 * Math.sin(t * 1.2 + i), i * 1.7 + 0.2 * Math.sin(t * 0.3 + i), (swell(x + 0.7, z, T) - swell(x - 0.7, z, T)) * 0.6 + 0.12 * Math.sin(t * 1.5 + i)); o.scale.setScalar(b.s || 1); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); b.at = b.at || new Vector3(); b.at.set(x, y + 0.6, z); });
    this.m.instanceMatrix.needsUpdate = true; }
}
// folded gulls that wheel round the towers: [{x, y, z, r, w}]
class Gulls {
  constructor(list) { const p = [], a = [], T = (...v) => { for (const q of v) { p.push(q[0], q[1], q[2]); a.push(Math.abs(q[2])); } }; for (const s of [-1, 1]) { const w = (x, y, z) => [x, y, z * s]; T(w(0.2, 0.02, 0), w(-0.14, 0.02, 0), w(0.06, 0.07, 0.42)); T(w(-0.14, 0.02, 0), w(-0.12, 0.05, 0.4), w(0.06, 0.07, 0.42));
      T(w(0.06, 0.07, 0.42), w(-0.12, 0.05, 0.4), w(-0.16, 0.0, 0.92)); T(w(0.46, 0.0, 0), w(-0.42, 0.03, 0), w(0.0, -0.11, 0)); T(w(-0.3, 0.02, 0), w(-0.62, 0.05, 0.14), w(-0.6, 0.03, 0)); } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3));
    g.setAttribute('aW', new Float32BufferAttribute(a, 1)); g.computeVertexNormals(); this.list = list;
    this.m = new InstancedMesh(g, paper({ color: '#fffdf6', side: DoubleSide, grain: 0.4, thin: 0.6, wrap: 0.6, rim: 1, vert: { pars: 'attribute float aW; uniform float uTime, uStill;', begin: '#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z; float gl = smoothstep(-0.2, 0.5, sin(uTime * 0.45 + float(gl_InstanceID) * 1.7)); float b = sin(uTime * 8.5 + float(gl_InstanceID) * 2.1) * gl * (1.0 - uStill); transformed.y += aW * aW * 0.18 + aW * b * 0.62 - max(0.0, aW - 0.42) * b * 0.5; transformed.z *= 1.0 - 0.12 * abs(b) * aW;\n#endif' }, key: 'gull' }), list.length);
    this.m.frustumCulled = false; this.group = new Group(); this.group.add(this.m); this.o = new Mesh(); this.t = 0; }
  update(dt) { this.t += dt; const o = this.o, t = this.t;
    this.list.forEach((b, i) => { b.k = (b.k || 0) + ((b.hold ? 1 : 0) - (b.k || 0)) * (1 - Math.exp(-dt * 1.6)); const w = (b.w || 0.3) * (i % 2 ? -1 : 1), a = t * w + i * 1.9, r = b.r || 7; o.position.set(b.x + Math.cos(a) * r, b.y + Math.sin(a * 1.7 + i) * 1.2, b.z + Math.sin(a) * r * 0.8); o.rotation.set(0, -a - (w > 0 ? Math.PI / 2 : -Math.PI / 2), 0); o.rotateX((w > 0 ? 1 : -1) * 0.42); if (b.k > 0.01) { if (b.hold) b.last = (b.last || new Vector3()).copy(b.hold); E.copy(b.last); E.y += 0.12 + 0.12 * Math.sin(t * 8.5); E.x += 0.42; o.position.lerp(E, smooth(b.k)); o.quaternion.slerp(Q.setFromEuler(EU.set(0, -0.25, 0.3)), smooth(b.k)); } o.scale.setScalar((b.s || 0.8) * (1 + 0.55 * b.k)); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); });
    this.m.instanceMatrix.needsUpdate = true; }
}

// ── what flies past ──
// wind, drawn in chalk: strokes that lie still in the air while she rushes by, some of them with a curl at the end
let GUSTS = null;
function gustPicture() { if (GUSTS) return GUSTS; const w = 512, h = 128, c = canvas(w, h * 4), x = c.getContext('2d'), r = rng(12); x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let k = 0; k < 4; k++) { const y0 = h * (k + 0.5), P = []; if (k < 2) { for (let i = 0; i <= 60; i++) { const u = i / 60;
        P.push([20 + u * 470, y0 + Math.sin(u * 5 + k) * 9]); } } else { const cx = k === 2 ? 420 : 380, q = k === 2 ? 40 : 34; for (let i = 0; i <= 40; i++) { const u = i / 40; P.push([20 + u * (cx - 20), y0 + q * Math.pow(u, 1.6) * 0.98 - q * 0.2 * Math.sin(u * 3.1)]); } for (let i = 1; i <= 70; i++) {
        const u = i / 70, a = TAU / 4 - u * TAU * 1.7; P.push([cx + Math.cos(a) * q * (1 - u * 0.86), y0 + Math.sin(a) * q * (1 - u * 0.86)]); } } for (let i = 0; i + 1 < P.length; i++) { const u = i / P.length, e = Math.sin(Math.PI * Math.pow(u, 0.7)); for (let d = 0; d < 3; d++) {
        x.globalAlpha = 0.5 * (0.35 + 0.65 * e) * (0.5 + 0.5 * r()); x.lineWidth = (2 + 7 * e) * (0.5 + 0.5 * r()); const j = (r() - 0.5) * 3; x.beginPath(); x.moveTo(P[i][0], P[i][1] + j); x.lineTo(P[i + 1][0], P[i + 1][1] + j); x.stroke(); } } } x.globalAlpha = 1; return (GUSTS = picture(c)); }
export class Streaks {
  constructor(n) { const g = QUAD(), r = this.r = rng(4); this.n = n || 26; this.a = new Float32Array(this.n * 4); this.b = new Float32Array(this.n * 4); this.p = Array.from({ length: this.n }, (_, i) => ({ u: i / this.n, on: false, at: new Vector3() })); g.setAttribute('aA', this.A = new InstancedBufferAttribute(this.a, 4)); g.setAttribute('aB', this.B = new InstancedBufferAttribute(this.b, 4)); g.instanceCount = this.n; this.dir = { value: new Vector3(0, 0, -1) }; this.k = 0; this.want = 0;
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ side: DoubleSide, uniforms: { uMap: { value: gustPicture() }, uDir: this.dir }, vertexShader: 'attribute vec4 aA, aB; uniform vec3 uDir; varying vec2 vU; varying float vA; void main() { vec3 v = normalize(cameraPosition - aA.xyz), s = normalize(cross(uDir, v)); vec3 p = aA.xyz - uDir * position.x * aA.w * 0.5 + s * position.y * aA.w * 0.125 * aB.z; vU = vec2(position.x * 0.5 + 0.5, (floor(aB.x) + position.y * 0.49 + 0.5) / 4.0); vA = aB.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }', fragmentShader: 'uniform sampler2D uMap; varying vec2 vU; varying float vA; void main() { float a = texture2D(uMap, vU).a * vA; gl_FragColor = vec4(vec3(0.8, 0.92, 1.0) * a, a * 0.12); }' }, PRE)));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 17; this.group = new Group(); this.group.add(this.mesh); }
  // at: the middle of what moves, v: its speed
  ride(at, f, side, v) { this.at = at; this.f = f; this.side = side; this.want = clamp01((v - 5) / 9); }
  update(dt) { this.k += (this.want - this.k) * (1 - Math.exp(-dt * 2)); this.mesh.visible = this.k > 0.02 && !!this.at; if (!this.mesh.visible) return; this.dir.value.copy(this.f); const r = this.r;
    this.p.forEach((q, i) => { let d = q.on ? E.copy(q.at).sub(this.at).dot(this.f) : -99; if (d < -7) { q.on = true; const a = r() * TAU, w = 1.5 + r() * 3.4; d = 7 + r() * 15; q.at.copy(this.at).addScaledVector(this.f, d).addScaledVector(this.side, Math.cos(a) * w); q.at.y += Math.sin(a) * w * 0.8 + 0.3; q.kind = Math.floor(r() * 4); q.len = 2.4 + r() * 2.6; q.w = r() < 0.5 ? 1 : -1; q.al = 0.3 + r() * 0.5; } this.a.set([q.at.x, q.at.y, q.at.z, q.len * (0.6 + 0.6 * this.k)], i * 4); this.b.set([q.kind, q.al * this.k * smooth(clamp01((d + 7) / 5)) * smooth(clamp01((24 - d) / 9)), q.w, 0], i * 4); });
    this.A.needsUpdate = this.B.needsUpdate = true; }
}
// stars of gold paper that hang along a rope to the left and to the right; those she reaches follow her in a long tail
const starShape = (R, q, n) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * TAU / 2 + TAU / 4, e = i % 2 ? q : R; return [Math.cos(a) * e, Math.sin(a) * e]; });
export class Stars {
  constructor(max) { const n = this.max = max || 60, core = cut(outline(starShape(0.21, 0.098, 5)), 0.05), rim = cut(outline(starShape(0.262, 0.125, 5)), 0.03); core.translate(0, 0, -0.025); rim.translate(0, 0, -0.015);
    this.m = new InstancedMesh(tinted([[core, '#ffc93c'], [rim, '#fff3cf']]), paper({ vertexColors: true, grain: 0.5, emissive: '#ff9f1a', emissiveIntensity: 0.55, rim: 0.8 }), n); this.m.frustumCulled = false; this.m.castShadow = true; this.list = []; this.tail = []; this.trail = []; this.o = new Mesh(); this.group = new Group();
    this.group.add(this.m); this.glow = new Glows(Array.from({ length: n }, () => ({ at: new Vector3(0, -99, 0), r: 0.8, k: 0.34, c: '#ffc04a' }))); this.group.add(this.glow.group); this.reach = 1.05; this.pull = 2.1; }
  // spots: [[how far along, how far to the side, height against her middle], …]
  hang(rope, spots) { const d = new Vector3(); for (const [s, x, y] of spots) { const p = rope.pos(s), q = rope.dir(s, d), l = Math.hypot(q.x, q.z) || 1; p.x += -q.z / l * x; p.z += q.x / l * x; p.y += -1.35 + (y || 0); this.list.push({ s, x, rope, at: p.clone(), home: p, k: 0, ph: this.list.length * 1.7, wait: 0 }); } return this; }
  clear() { this.list = []; this.tail = []; this.trail = []; }
  next(rope, s) { let b = null; for (const q of this.list) if (!q.got && q.rope === rope && q.s > s + 0.8 && (!b || q.s < b.s)) b = q; return b; }
  update(dt, t) {
    const r = this.rider, T = this.trail; if (r && r.rope) { const last = T[T.length - 1]; if (!last || last.distanceTo(r.mid) > 0.18) { T.push(r.mid.clone()); if (T.length > 170) T.shift(); } }
    const o = this.o, g = this.glow.A.array; let i = 0; for (const q of this.list) { if (i >= this.max) break; let sc = 1, spin = t * 1.1 + q.ph; q.k = Math.min(1, q.k + dt * 1.6);
      if (q.got) { q.gt += dt; const n = this.tail.indexOf(q), d = 0.7 + 2.5 * (1 - Math.exp(-n * 0.13)), p = this.home ? this.home(q, n, E) : r && r.rope ? E.copy(T[Math.max(0, T.length - 1 - Math.round(d / 0.18))]) : null; if (p) { if (!this.home) { const a = n * 0.85 - t * 2.4, w = 0.3 + 0.09 * Math.sqrt(n), aw = r.away || 0;
            E.addScaledVector(r.side, Math.cos(a) * w + aw * 0.95); E.y += lerp(-1.15, 0.35, Math.abs(aw)) + Math.sin(a) * w * 0.8; } q.at.lerp(E, Math.min(1, 1 - Math.exp(-dt * (5 + q.gt * 9)))); } sc = (this.home ? 0.6 : 0.46 * Math.exp(-n * 0.035) * smooth(clamp01((14 - n) / 4))) + 0.7 * Math.exp(-q.gt * 5); spin = t * 4 + q.ph; }
      else if (r && r.rope === q.rope) { if (r.s > q.s + 1.2) { q.gone = (q.gone || 0) + dt * 2.6; sc = Math.max(0, 1 - q.gone); } const d = q.at.distanceTo(r.mid); if (d < this.reach) { q.got = true; q.gt = 0; this.tail.unshift(q); if (this.on) this.on(q); } else if (d < this.pull && r.s < q.s + 1.4) q.at.lerp(r.mid, 1 - Math.exp(-dt * 7)); else { q.at.lerp(q.home, 1 - Math.exp(-dt * 4)); q.at.y += Math.sin(t * 1.6 + q.ph) * 0.12 * dt * 4; } }
      const s = Math.max(0.001, smooth(q.k) * sc * (q.fade === undefined ? 1 : q.fade)); o.position.copy(q.at); o.rotation.set(0.2 * Math.sin(t + q.ph), Math.sin(spin) * 0.9, 0.16 * Math.sin(t * 1.3 + q.ph)); o.scale.setScalar(s); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); g[i * 4] = q.at.x; g[i * 4 + 1] = q.at.y; g[i * 4 + 2] = q.at.z; g[i * 4 + 3] = 0.8 * s; i++; }
    this.m.count = i; this.glow.mesh.geometry.instanceCount = i; this.m.instanceMatrix.needsUpdate = true; this.glow.A.needsUpdate = true;
  }
}
// little brass bells on a thread, to be touched in passing
export class Bells {
  constructor(max) { const b = turned([[0.0, 0.0], [0.07, -0.01], [0.115, -0.08], [0.13, -0.2], [0.2, -0.33], [0.215, -0.36], [0.17, -0.35], [0.0, -0.22]], { seg: 16, soft: true });
    this.m = new InstancedMesh(tinted([[b, '#f0b83a'], [new SphereGeometry(0.055, 8, 6), '#8a5a2a', at(0, -0.36, 0)], [new TorusGeometry(0.045, 0.014, 5, 10), '#d9a441', at(0, 0.04, 0)], [new CylinderGeometry(0.008, 0.008, 1.5, 4), '#f2dfae', at(0, 0.8, 0)]]), paper({ vertexColors: true, grain: 0.2, rim: 1.2, side: DoubleSide, emissive: '#c97a1a', emissiveIntensity: 0.18 }), max || 24);
    this.m.castShadow = true; this.m.frustumCulled = false; this.group = new Group(); this.group.add(this.m); this.list = []; this.o = new Mesh(); }
  hang(rope, spots) { const d = new Vector3(); for (const [s, x] of spots) { const p = rope.pos(s), q = rope.dir(s, d), l = Math.hypot(q.x, q.z) || 1; p.x += -q.z / l * x; p.z += q.x / l * x; p.y -= 0.75; this.list.push({ s, rope, at: p, a: 0, v: 0, yaw: Math.atan2(-q.x, -q.z), rung: 0 }); } return this; }
  update(dt, t) { const r = this.rider, o = this.o;
    this.list.forEach((b, i) => { b.rung = Math.max(0, b.rung - dt); if (r && r.rope === b.rope && !b.rung && Math.abs(r.s - b.s) < 0.9 && r.mid.distanceTo(b.at) < 1.15) { b.rung = 1.2; b.v += 5 * Math.sign(b.x || 1) + 3; if (this.on) this.on(b); } b.v += (-b.a * 34 - b.v * 1.6 + Math.sin(t * 1.4 + i) * 0.4) * dt; b.a += b.v * dt; o.position.copy(b.at); o.rotation.set(b.a * 0.7, b.yaw, b.a, 'YXZ'); o.scale.setScalar(1.35); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); });
    this.m.count = this.list.length; this.m.instanceMatrix.needsUpdate = true; }
}

// ── the hanging garden ── Inese's picture of this dream, standing up: a green lawn under a speckled blue night, a dark round table with
// a red teapot, a stool, a yellow cat asleep in the grass (the chapter puts it there); the steam of the pot draws a fish in the sky.
export class Garden {
  constructor(o) {
    const R = this.R = 4.4, g = this.group = new Group(), L = [], add = (a, c, m, glow) => L.push([a, c, m, glow]), dark = '#3a2620', r = rng(15); g.position.set(o.x, o.y, o.z); this.at = g.position;
    // a clay bowl of earth on two beams, a lawn, a hem of flowers and a low rope fence
    add(turned([[0.5, -2.9], [1.7, -2.5], [3.1, -1.6], [4.1, -0.7], [R + 0.12, -0.34]], { seg: 44, soft: true, paint: true, r: 3 }), '#d9764e'); add(turned([[R + 0.12, -0.34], [R + 0.26, -0.3], [R + 0.26, -0.02], [R + 0.02, 0.03]], { seg: 44 }), EDGE); add(turned([[R + 0.04, 0.0], [0, 0.01]], { seg: 44 }), '#2f7d46'); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; add(turned([[2.5 + (k % 2) * 0.5, -1.98 + (k % 2) * 0.28], [2.62 + (k % 2) * 0.5, -1.9 + (k % 2) * 0.28]], { seg: 2, a0: a, a1: a + 0.12 }), '#8f4632'); }
    for (let k = 0; k < 62; k++) { const a = r() * TAU, q = R - 0.12 - r() * 0.5; if (a > 0.9 && a < 1.9) continue; const x = Math.sin(a) * q, z = Math.cos(a) * q, h = 0.16 + r() * 0.2; add(new CylinderGeometry(0.012, 0.016, h, 4), '#4c9a50', at(x, h / 2, z)); add(new SphereGeometry(0.06 + r() * 0.03, 7, 5), ['#ff8fb0', '#fff3cf', '#ffd14d', '#e8455a', '#c9b2ff'][Math.floor(r() * 5)], at(x, h + 0.03, z, 0, 0, 0, 1, 0.7, 1)); }
    const N = 26, post = (a) => V3(Math.sin(a) * (R - 0.02), 0, Math.cos(a) * (R - 0.02)); for (let k = 0; k < N; k++) { const a = k / N * TAU, b = (k + 1) / N * TAU; if (a > 0.72 && a < 3.05) continue; const p = post(a), q = post(b); add(new CylinderGeometry(0.035, 0.05, 0.6, 6), '#f1ead9', at(p.x, 0.3, p.z));
      add(new SphereGeometry(0.06, 7, 5), '#e8b23f', at(p.x, 0.62, p.z)); if (b < 0.72 || a > 3.0) { p.y = 0.52; q.y = 0.52; const m = p.clone().lerp(q, 0.5); m.y -= 0.07; add(new TubeGeometry(new CatmullRomCurve3([p, m, q]), 4, 0.018, 4), '#e8d7a8'); } }
    // the table with its curled foot, two stools
    const T = this.table = V3(1.05, 0, -0.85); add(new CylinderGeometry(0.86, 0.82, 0.1, 30), '#4a3026', at(T.x, 0.74, T.z)); add(new TorusGeometry(0.85, 0.035, 6, 32), dark, at(T.x, 0.76, T.z, TAU / 4)); add(new CylinderGeometry(0.07, 0.1, 0.68, 10), dark, at(T.x, 0.38, T.z)); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5, f = (u, y) => V3(T.x + Math.cos(a) * u, y, T.z + Math.sin(a) * u); add(new TubeGeometry(new CatmullRomCurve3([f(0.05, 0.3), f(0.26, 0.2), f(0.46, 0.07), f(0.6, 0.06), f(0.63, 0.15), f(0.55, 0.18)]), 14, 0.04, 6), dark); }
    this.seats = [V3(-0.5, 0.42, 0.14), V3(-0.1, 0.42, -1.66)]; for (const s of this.seats) { add(new CylinderGeometry(0.29, 0.27, 0.09, 18), dark, at(s.x, 0.38, s.z)); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; add(new CylinderGeometry(0.03, 0.036, 0.38, 6), dark, at(s.x + Math.cos(a) * 0.2, 0.18, s.z + Math.sin(a) * 0.2, Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16)); } }
    // two cups; a string of lanterns between a post and the tower
    const cup = new LatheGeometry([[0, 0.012], [0.07, 0.0], [0.09, 0.02], [0.115, 0.09], [0.125, 0.16], [0.112, 0.155], [0.095, 0.07], [0, 0.05]].map((p) => new Vector2(p[0], p[1])), 16); for (const [x, z] of [[-0.45, 0.18], [0.02, -0.5]]) { add(cup, '#e0301f', at(T.x + x, 0.79, T.z + z)); add(new TorusGeometry(0.045, 0.014, 6, 12), '#e0301f', at(T.x + x - 0.14, 0.87, T.z + z)); add(new CylinderGeometry(0.1, 0.1, 0.01, 14), '#7a3a1a', at(T.x + x, 0.9, T.z + z)); }
    const pa = V3(-3.5, 2.9, -2.1), pb = V3(3.6, 4.5, -0.6); add(new CylinderGeometry(0.045, 0.07, 3.0, 7), '#6a4632', at(pa.x, 1.45, pa.z)); const S = []; for (let k = 0; k <= 14; k++) { const t = k / 14; S.push(V3().lerpVectors(pa, pb, t).add(V3(0, -Math.sin(Math.PI * t) * 1.25, 0))); }
    add(new TubeGeometry(new CatmullRomCurve3(S), 28, 0.014, 4), '#2a2440'); this.lamps = [];
    [2, 5, 8, 11].forEach((k, i) => { const p = S[k], c = ['#ffc04a', '#ff8a5a', '#ffd76a', '#ff9ab0'][i]; add(new SphereGeometry(0.17, 14, 10), c, at(p.x, p.y - 0.27, p.z, 0, 0, 0, 1, 1.15, 1), 1.35); add(new CylinderGeometry(0.07, 0.07, 0.04, 8), '#4a3048', at(p.x, p.y - 0.06, p.z)); this.lamps.push({ at: V3(p.x + o.x, p.y - 0.27 + o.y, p.z + o.z), r: 1.15, k: 0.5, c }); });
    this.mesh = new Mesh(bake(L), towerMat('plaster', { value: new Float32Array(24) })); this.mesh.castShadow = this.mesh.receiveShadow = true; g.add(this.mesh);
    const lawn = this.lawn = new Lawn({ x0: -R, x1: R, z0: -R, z1: R, n: 2300, tier: o.tier, h: 0.24, w: 0.05, look: Object.assign({}, MEADOWS.night, { blades: ['#1f6b3f', '#2a8049', '#38934f', '#246f52'], tips: ['#58b45a', '#7cc864', '#a5d873', '#d9e8a0', '#e7b9dc'] }), seed: 4, bare: (x, z) => (Math.hypot(x, z) > R - 0.15 || Math.hypot(x - T.x, z - T.z) < 0.25 ? 1 : 0) }); lawn.soil.visible = false; g.add(lawn.group);
    // the teapot
    const pot = this.pot = new Group(), red = '#e0301f', P = []; pot.position.set(T.x + 0.12, 0.79, T.z + 0.02); P.push([new LatheGeometry([[0, 0], [0.16, 0], [0.18, 0.02], [0.27, 0.12], [0.3, 0.24], [0.26, 0.36], [0.17, 0.43], [0, 0.43]].map((p) => new Vector2(p[0], p[1])), 24), red]);
    P.push([new TubeGeometry(new CatmullRomCurve3([V3(-0.24, 0.15, 0), V3(-0.38, 0.2, 0), V3(-0.42, 0.34, 0), V3(-0.52, 0.42, 0)]), 12, 0.05, 8), red]); P.push([new TorusGeometry(0.14, 0.032, 8, 18, 4.2), red, at(0.32, 0.25, 0, 0, 0, -2.1)]);
    for (const [a, y] of [[0.3, 0.2], [1.3, 0.28], [2.2, 0.16], [3.0, 0.3], [4.2, 0.22], [5.2, 0.26]]) P.push([new SphereGeometry(0.035, 7, 5), '#fff3e0', at(Math.cos(a) * 0.292, y, Math.sin(a) * 0.292, 0, 0, 0, 0.6, 1, 0.6)]); const pm = paper({ vertexColors: true, grain: 0.25, rim: 1.1, wrap: 0.4 });
    const pb0 = new Mesh(tinted(P), pm); pb0.castShadow = pb0.receiveShadow = true; pot.add(pb0); this.lid = new Mesh(tinted([[new LatheGeometry([[0.185, 0], [0.17, 0.03], [0.1, 0.075], [0, 0.09]].map((p) => new Vector2(p[0], p[1])), 20), red], [new SphereGeometry(0.045, 10, 8), '#ffd14d', at(0, 0.12, 0)]]), pm);
    this.lid.position.y = 0.43; pot.add(this.lid); g.add(pot); this.boil = 0;
  }
  spout(out) { return this.pot.localToWorld((out || new Vector3()).set(-0.55, 0.45, 0)); }
  update(dt, t) { const b = this.boil; this.lid.position.y = 0.43 + Math.max(0, Math.sin(t * 23)) * 0.035 * b; this.lid.rotation.z = Math.sin(t * 31) * 0.09 * b; this.pot.rotation.z = Math.sin(t * 17) * 0.015 * b; }
}
// Inese's fish: how the steam of a teapot goes up and becomes one (strokes in the fish's own box, −1 … 1; the steam begins at `from`)
export function steam(from) {
  const o = [], n = 150, end = [0.44, -0.44]; for (let i = 0; i <= n; i++) { const u = i / n, k = smooth(u), w = Math.sin(Math.PI * Math.min(1, u * 1.04)), a = u * TAU * 5, q = 0.035 + 0.15 * Math.pow(u, 0.8); o.push([lerp(from[0], end[0], k) + (Math.sin(a) * q + Math.sin(u * 5.0) * 0.1) * w, lerp(from[1], end[1], u) + (1 - Math.cos(a)) * q * 0.9 * w - 0.06 * w]); } return [o];
}

// ── weather one can send ── a great wave out of the toy theatre: three sheets of card with a curl, one behind the other, that rock over the sea
function curl(seed) {
  const P = [[-8.4, -3.2], [-8.4, 0.0]]; for (let i = 0; i <= 16; i++) { const u = i / 16; P.push([lerp(-8.4, 0.9, u), 0.1 + 4.9 * Math.pow(u, 2.1) + 0.12 * noise1(u * 9, seed)]); } for (let i = 1; i <= 22; i++) { const u = i / 22, a = TAU / 4 - u * TAU * 0.62, q = lerp(1.62, 0.95, u); P.push([1.3 + Math.cos(a) * q, 3.42 + Math.sin(a) * q]); } for (let i = 1; i <= 12; i++) { const u = i / 12; P.push([lerp(0.72, 7.6, Math.pow(u, 1.55)), lerp(2.35, -0.75, Math.pow(u, 0.52))]); } P.push([7.6, -3.2]); return P;
}
let WAVE = null;
function wavePicture() { if (WAVE) return WAVE; const W = 17.6, H = 9, P = new Pen(W, H, 56, 19), T = (q) => q.map((p) => [p[0] + 9, p[1] + 3.4]), c = curl(1), r = P.r; P.fill([[0, 0], [W, 0], [W, H], [0, H]], '#14706a'); P.spray(9, 6.8, 4.2, '#4fc09a', 0.6); P.spray(4, 2.4, 4, '#0c4a5c', 0.6);
  P.spray(12.5, 2.4, 3, '#0a3f52', 0.5); P.hatch(T(c), '#7fd8b4', 0.3, 0.12, 0.5); P.hatch(T(c), '#0a3a4c', 0.25, 0.16, 0.9); for (let k = 0; k < 7; k++) { const s = []; for (let i = 0; i <= 30; i++) { const u = i / 30, d = 0.35 + k * 0.42; s.push([lerp(-8, 1.2, u) + d * 0.3 * u, 4.9 * Math.pow(u, 2.1) - d * (0.5 + 0.5 * u)]); }
    P.ink(T(s), 0.06, k % 2 ? 'rgba(235,255,240,.75)' : 'rgba(10,50,66,.6)', { close: false, wobble: 0.03 }); }
  const sp = (x, y, q, t, col, w) => { const s = []; for (let k = 0; k <= 60; k++) { const u = k / 60, a = TAU / 4 - u * t * TAU; s.push([x + Math.cos(a) * q * (1 - u * 0.93), y + Math.sin(a) * q * (1 - u * 0.93)]); } P.ink(T(s), w, col, { close: false, wobble: 0.015 }); }; sp(1.3, 3.42, 1.3, 2.4, '#f4fff4', 0.13);
  for (const [x, y, q] of [[-2.4, 0.5, 0.62], [-5.2, -0.6, 0.5], [0.2, -0.9, 0.7], [3.4, -1.3, 0.5]]) sp(x, y, q, 2.1, 'rgba(235,255,240,.8)', 0.07); P.ink(T(c), 0.3, '#fbfff6', { wobble: 0.06 }); P.ink(T(c), 0.07, '#17303c'); for (let i = 0; i < 90; i++) { const u = r(), x = lerp(-5, 2.2, u);
    P.spray(x + 9, 3.4 + 4.9 * Math.pow(clamp01((x + 8.4) / 9.3), 2.1) - r() * 0.9, 0.05 + r() * 0.09, '#ffffff', 0.9); } P.speckle(0.3, '#ffffff'); return (WAVE = P.texture()); }
export class Swell {
  constructor(water) { this.water = water; this.group = new Group(); const m = paper({ map: wavePicture(), side: DoubleSide, grain: 0.6, crayon: 0.3, thin: 0.35, wrap: 0.5, rim: 0.5 }); this.sheets = [0, 1, 2].map((k) => { const s = sheet(outline(curl(k + 1), { jitter: 0.02, seed: k }), 0.09, m, { uv: [-9, -3.4, 17.6, 9] }); const g = new Group(); g.add(s); this.group.add(g); return g; }); this.group.visible = false; this.k = -1; this.dir = 1; }
  // towards the tower at (x, z) from the left (dir 1) or the right (−1)
  roll(x, z, r, dir, size) { if (this.k >= 0 && this.k < 0.86) return false; this.k = 0; this.dir = dir; this.x = x; this.z = z; this.r = r; this.size = (size || 1) * 1.3; this.hit = false; this.group.visible = true; return true; }
  update(dt, t) {
    if (this.k < 0) return; const T = 4.6; this.k += dt / T; const u = this.k, d = this.dir, S = this.size, hitAt = 0.56, go = u < hitAt ? 1 - Math.pow(1 - u / hitAt, 1.25) : 1, far = 21, x = this.x - d * (this.r + 1.4 * S + (1 - go) * far), up = smooth(clamp01(u / 0.2)) * (1 - smooth(clamp01((u - hitAt - 0.02) / 0.26)));
    this.sheets.forEach((g, i) => { const ph = i * 1.9, lag = (i - 1) * 0.7; g.position.set(x - d * (lag + 0.9 * Math.sin(t * 1.7 + ph)) - d * Math.max(0, u - hitAt) * 9, -4.6 * S * (1 - up) - 0.35 + 0.35 * Math.sin(t * 2.1 + ph), this.z + (i - 1) * -1.5 + 0.9); g.rotation.z = d * (0.09 * Math.sin(t * 1.9 + ph) - 0.1 * (1 - up)); g.scale.set(d * S * (1 - 0.06 * i), S * (0.9 + 0.1 * i), 1); });
    const h = this.water.humps[0]; h.set(x - d * 2.5, this.z, 2.2 * S * up, 6); if (!this.hit && u >= hitAt) { this.hit = true; if (this.onHit) this.onHit(d); } if (u >= 1) { this.k = -1; this.group.visible = false; h.z = 0; }
  }
}
// a gust, drawn in chalk: lines that come across the sea, part at a round wall, close behind it again and end in a curl
export class Gust {
  constructor(tw, o) {
    o = o || {}; const n = 90, pos = [], tan = [], s = [], look = [], ix = [], r = rng(o.seed || 7), R = tw.r; let base = 0; for (let j = 0; j < (o.n || 15); j++) {
      const y = lerp(o.y0 || 5, o.y1 || 20, (j + r() * 0.8) / (o.n || 15)), b = (r() < 0.62 ? 1 : -1) * (0.15 + r() * 2.4), P = [], len = 15 + r() * 5, q = 0.7 + r() * 0.8, sg = r() < 0.5 ? 1 : -1; const wall = tw.rad ? tw.rad(y) : R; for (let i = 0; i <= n; i++) { const u = i / n; if (u < 0.78) {
          const x = lerp(-16, 9 + j % 3, u / 0.78), k = Math.exp(-Math.pow(x / (wall * 1.25), 2)); P.push(V3(x, y + 0.35 * Math.sin(x * 0.35 + j) + k * 0.25 * sg, Math.sign(b) * lerp(Math.abs(b), Math.max(Math.abs(b), Math.sqrt(Math.pow(wall + 0.38, 2) - Math.min(0, 0)) * 1.0), k))); } else {
          const e = (u - 0.78) / 0.22, a = -TAU / 4 * sg + e * TAU * 1.6 * sg, l = P[P.length - 1], c = this._c || l; if (e < 0.05) this._c = V3(l.x + 0.1, l.y + q * sg, l.z); const m = this._c || l; P.push(V3(m.x + Math.cos(a) * q * (1 - e * 0.85), m.y + Math.sin(a) * q * (1 - e * 0.85), m.z)); } } this._c = null;
      for (let i = 0; i <= n; i++) { const a = P[Math.max(0, i - 1)], c = P[Math.min(n, i + 1)], t = V3().subVectors(c, a).normalize(); for (const e of [-1, 1]) { pos.push(P[i].x, P[i].y, P[i].z); tan.push(t.x, t.y, t.z); s.push(i / n, e); look.push(r2(j), 0.05 + 0.05 * r2(j + 9), len); } if (i < n) { const v = base + i * 2; ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } } base += (n + 1) * 2; }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new Float32BufferAttribute(tan, 3)); g.setAttribute('aS', new Float32BufferAttribute(s, 2)); g.setAttribute('aL', new Float32BufferAttribute(look, 3)); g.setIndex(ix); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.k = { value: -1 };
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ side: DoubleSide, uniforms: { uK: this.k, uGrain: U.uGrain, uCol: { value: new Color(o.color || '#dcefff') } }, vertexShader: 'attribute vec3 aT, aL; attribute vec2 aS; uniform float uK; varying vec3 vS; varying vec2 vL; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); vec2 t = normalize((modelViewMatrix * vec4(aT, 0.0)).xy + 1e-5); vS = vec3(aS, aL.x); vL = vec2(uK * 1.9 - aL.x * 0.45, 0.0); m.xy += vec2(-t.y, t.x) * aS.y * aL.y * (0.5 + 0.9 * sin(3.14159 * aS.x)); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform sampler2D uGrain; uniform vec3 uCol; varying vec3 vS; varying vec2 vL; void main() { float h = vL.x, x = vS.x; float a = smoothstep(h, h - 0.02, x) * smoothstep(h - 0.55, h - 0.18, x) * smoothstep(1.0, 0.25, abs(vS.y)); float g = texture2D(uGrain, vec2(x * 7.0 + vS.z * 3.0, vS.y * 0.1 + vS.z)).r; a *= smoothstep(0.3, 0.6, g + 0.16); gl_FragColor = vec4(uCol * a * 1.15, a * 0.2); }' }, PRE)));
    this.mesh.renderOrder = 17; this.mesh.frustumCulled = false; this.mesh.visible = false; this.group = new Group(); this.group.add(this.mesh); this.group.position.set(tw.x, 0, tw.z);
  }
  blow(dir) { if (this.k.value >= 0 && this.k.value < 0.98) return false; this.k.value = 0; this.dir = dir; this.group.scale.x = dir; this.mesh.visible = true; return true; }
  update(dt) { if (this.k.value < 0) return; this.k.value += dt / 3.6; if (this.k.value > 1.05) { this.k.value = -1; this.mesh.visible = false; } }
}

// ── below ── the bed of the sea round her tower: in front it is cut open like a cake, so that one sees how deep the tower goes on in the ground
export const BED = -15;
const SUNK = { time: true, pars: HOUSE.frag.pars.slice(HOUSE.frag.pars.indexOf('// under the surface')).replace('vec3 sunk', 'uniform float uUnder; varying vec3 vWp; const vec3 vSkin = vec3(0.0);\n vec3 sunk'), end: 'outgoingLight = sunk(outgoingLight);' }, WPOS = 'vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;';
const bedY = (x, z) => BED + 0.55 * noise1(x * 0.21 + 3, 4) + 0.35 * noise1(x * 0.55 + z * 0.3, 9) + 0.5 * noise1(z * 0.27, 6) * smooth(clamp01(-z / 4)) - 0.9 * Math.exp(-(x * x + z * z) / 14) * 0.2;
export class Bottom {
  constructor(o) {
    const G = this.group = new Group(), r = rng(66), W = 76, H = 22, x0 = -W / 2, y0 = BED - 19, u = 25, P = new Pen(W, H, u, 8), top = []; for (let i = 0; i <= 180; i++) { const x = x0 + W * i / 180; top.push([x, bedY(x, 0)]); }
    // the cut: sand, clay, stones and all that has sunk into it since the beginning of the world
    const L = (y, k, s) => top.map((p) => [p[0] - x0, p[1] - y - y0 + noise1(p[0] * 0.17 + s, s) * k]), lay = (a, c) => P.fill([[0, 0], ...a, [W, 0]], c); lay(L(0, 0, 1), '#d9b56a'); lay(L(0.9, 0.3, 2), '#c98a4a'); lay(L(2.6, 0.7, 3), '#a85f3e'); lay(L(5.0, 1.0, 4), '#8a4a40'); lay(L(8.2, 1.2, 5), '#6a3c44'); lay(L(12, 1.4, 6), '#4a3040'); for (let i = 0; i < 40; i++) P.spray(r() * W, r() * 1.6, 1.8, '#33222f', 0.5);
    for (let i = 0; i < 380; i++) P.spray(r() * W, r() * H, 0.4 + r() * 1.6, r() < 0.5 ? '#2a1a2a' : '#f0c98a', 0.13); for (const [y, k, s] of [[0.9, 0.3, 2], [2.6, 0.7, 3], [5.0, 1.0, 4], [8.2, 1.2, 5], [12, 1.4, 6]]) P.ink(L(y, k, s), 0.05, 'rgba(30,18,30,.55)', { close: false, wobble: 0.05 });
    const dep = (x) => bedY(x, 0) - y0, ink = '#241626'; for (let i = 0; i < 190; i++) { const x = r() * W, y = dep(x + x0) - 1.2 - Math.pow(r(), 0.8) * 15, a = 0.16 + r() * 0.36, b = a * (0.55 + r() * 0.3), q = []; if (y < 0.3) continue; for (let k = 0; k < 14; k++) { const e = k / 14 * TAU; q.push([x + Math.cos(e) * a * (0.85 + r() * 0.3), y + Math.sin(e) * b * (0.85 + r() * 0.3)]); } P.fill(q, ['#8f8494', '#b8a99a', '#6f7f8e', '#a98a7a', '#d9c6a0'][Math.floor(r() * 5)]); P.ink(q, 0.045, ink); }
    const spiral = (x, y, q, t, c, w) => { const s = []; for (let k = 0; k <= 60; k++) { const e = k / 60, a = e * t * TAU; s.push([x + Math.cos(a) * q * (1 - e * 0.92), y + Math.sin(a) * q * (1 - e * 0.92)]); } P.ink(s, w || 0.07, c, { close: false, wobble: 0.01 }); };
    for (const [x, d, q] of [[-9, 3.4, 0.9], [7.4, 4.4, 1.15], [-4.6, 7.4, 0.8], [13.6, 7.0, 0.7], [-15, 6.4, 1.1], [4.6, 10.4, 0.9], [-9.5, 11.4, 1.2], [18.5, 4.0, 0.9], [24, 7.6, 1.1], [30, 3.6, 0.8], [-22, 4.2, 0.9], [-28, 8.4, 1.1], [27.5, 12, 0.8]]) { const c = [x - x0, dep(x) - d], b = []; for (let k = 0; k < 26; k++) {
        const e = k / 26 * TAU; b.push([c[0] + Math.cos(e) * q * 1.1, c[1] + Math.sin(e) * q * 1.1]); } P.fill(b, '#f0dcb4'); P.ink(b, 0.07, ink); spiral(c[0], c[1], q, 2.6, ink); }
    // a buried teapot, a bone, a key, a mole's room with a lamp and a bed
    { const c = [5.2 - x0, dep(5.2) - 2.2], e = (a, b, q, w, col) => { const s = []; for (let k = 0; k < 24; k++) { const t = k / 24 * TAU; s.push([c[0] + a + Math.cos(t) * q, c[1] + b + Math.sin(t) * w]); } P.fill(s, col); P.ink(s, 0.055, ink); }; e(0, 0, 0.55, 0.42, '#5f8fc0'); e(0, 0.44, 0.2, 0.09, '#5f8fc0'); P.ink([[c[0] - 0.5, c[1]], [c[0] - 0.8, c[1] + 0.12], [c[0] - 0.9, c[1] + 0.4]], 0.13, '#5f8fc0', { close: false }); }
    { const x = -6.4 - x0, y = dep(-6.4) - 5.0; P.ink([[x, y], [x + 1.2, y + 0.4]], 0.17, '#f4ead2', { close: false }); for (const [a, b] of [[-0.05, 0.1], [0.05, -0.1], [1.16, 0.52], [1.26, 0.3]]) P.spray(x + a, y + b, 0.17, '#fff6e0', 1); P.ink([[-13.2 - x0, dep(-13.2) - 2.4], [-12.2 - x0, dep(-13.2) - 2.7]], 0.09, '#ffd14d', { close: false }); spiral(-13.4 - x0, dep(-13.2) - 2.36, 0.2, 1, '#ffd14d', 0.08); }
    const mole = this.mole = V3(7.2, BED - 7.6, 0); { const x = mole.x - x0, y = mole.y - y0, q = []; for (let k = 0; k < 40; k++) { const t = k / 40 * TAU; q.push([x + Math.cos(t) * 2.0, y + Math.sin(t) * 1.15 + 0.2]); } P.fill(q, '#ffcf66'); for (let k = 0; k < 6; k++) P.spray(x, y + 0.5, 1.7, '#fff0b0', 0.3); P.ink(q, 0.12, ink);
      P.fill([[x - 1.5, y - 0.75], [x + 1.5, y - 0.75], [x + 1.3, y - 0.9], [x - 1.3, y - 0.9]], '#8a4f2c'); P.fill([[x - 1.35, y - 0.75], [x - 0.1, y - 0.75], [x - 0.1, y - 0.4], [x - 1.35, y - 0.36]], '#5f8fc0'); P.fill([[x - 1.4, y - 0.74], [x - 1.28, y - 0.74], [x - 1.28, y - 0.05], [x - 1.4, y - 0.05]], '#6a3c24'); const h = [];
      for (let k = 0; k < 20; k++) { const t = k / 20 * TAU; h.push([x - 1.0 + Math.cos(t) * 0.24, y - 0.24 + Math.sin(t) * 0.19]); } P.fill(h, '#3a2c3a'); P.spray(x - 0.78, y - 0.22, 0.08, '#ff9aa4', 1); P.ink([[x, y + 1.3], [x, y + 0.75]], 0.04, ink, { close: false }); P.spray(x, y + 0.6, 0.26, '#fffbe0', 1);
      P.fill([[x + 0.6, y - 0.75], [x + 1.25, y - 0.75], [x + 1.2, y - 0.3], [x + 0.65, y - 0.3]], '#c9473c'); }
    P.speckle(0.35, '#2a1a2a'); P.speckle(0.2, '#ffe9b8'); const face = sheet(outline([[x0, y0], ...top, [x0 + W, y0]]), 0.12, paper({ map: P.texture(), grain: 0.7, wrap: 0.5, rim: 0, uniforms: { uUnder: UNDER }, key: 'bedcut', vert: { pars: 'varying vec3 vWp;', begin: WPOS }, frag: SUNK }), { uv: [x0, y0, W, H], noCast: true }); face.position.z = -0.12; G.add(face);
    const below = new Mesh(new PlaneGeometry(W, 40), paper({ color: '#33222f', grain: 1, crayon: 0.4, scale: 0.16, rim: 0, uniforms: { uUnder: UNDER }, key: 'bedlow', vert: { pars: 'varying vec3 vWp;', begin: WPOS }, frag: SUNK })); below.position.set(0, y0 - 19.9, -0.06); G.add(below);
    const soil = (o2) => paper(Object.assign({ vertexColors: true, side: DoubleSide, grain: 0.9, crayon: 0.4, wrap: 0.5, rim: 0.2, uniforms: { uUnder: UNDER }, key: 'bed', vert: { pars: 'varying vec3 vWp;', begin: WPOS }, frag: SUNK }, o2 || {}));
    // the floor behind the cut, with stones, shells, starfish
    const F = new PlaneGeometry(130, 64, 90, 34); F.rotateX(-Math.PI / 2); F.translate(0, 0, -32.1); { const q = F.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, bedY(q.getX(i), q.getZ(i)) + Math.max(0, Math.abs(q.getX(i)) - 23) * 0.02); F.computeVertexNormals();
      } const parts = [[F, '#c9a866']], on = (x, z, d) => bedY(x, z) + (d || 0); for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * 76, z = -0.6 - r() * 34, q = 0.2 + Math.pow(r(), 2) * 1.1; if (Math.hypot(x, z) < 3.2) continue; const g = new SphereGeometry(q, 9, 6);
      parts.push([g, ['#7f8a9a', '#9a8a8e', '#5f7a86', '#b8a08a'][i % 4], at(x, on(x, z, q * 0.2), z, r(), r() * 6, r(), 1, 0.65, 0.9)]); }
    for (const [x, z, c] of [[-3.6, -0.6, '#f0703f'], [4.4, -0.5, '#e8455a'], [9.4, -1.6, '#ffb03a'], [-10, -2.4, '#f08ab0']]) parts.push([cut(outline(starShape(0.55, 0.24, 5)), 0.1), c, at(x, on(x, z, 0.1), z, -1.3, 0, x)]); for (const [x, z] of [[-5.4, -0.8], [6.6, -0.7], [12, -1.2]]) parts.push([new TorusGeometry(0.2, 0.12, 6, 12), '#ffe0c8', at(x, on(x, z, 0.16), z, 0.4, x, 0)], [new ConeGeometry(0.22, 0.5, 8), '#ffd0b8', at(x + 0.3, on(x, z, 0.2), z, 0, 0, -1.3)]);
    const floor = new Mesh(tinted(parts), soil()); floor.receiveShadow = true; G.add(floor);
    // weeds of cut paper that lean with the water
    const n = 270, wg = new InstancedBufferGeometry(), wp = [], wi = [], S = 9; for (let i = 0; i <= S; i++) { const t = i / S, w = 0.5 * (0.55 + 0.6 * Math.sin(t * 2.6)) * (1 - t * t * 0.9); wp.push(-w, t, 0, w, t, 0); if (i < S) { const c = i * 2; wi.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } }
    wg.setAttribute('position', new Float32BufferAttribute(wp, 3)); wg.setAttribute('normal', new Float32BufferAttribute(wp.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); wg.setIndex(wi); const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Color(); let k = 0; while (k < n) {
      const cx = (r() - 0.5) * 66, cz = -0.35 - Math.pow(r(), 1.6) * 26; if (Math.hypot(cx, cz) < 3 || (Math.abs(cx) < 4.4 && cz > -2)) continue; const c0 = ['#2f9a5a', '#5fb84a', '#c9473c', '#8a4f9e', '#e08a3c', '#2a8f8a'][Math.floor(r() * 6)], h0 = 1.4 + r() * 4.2; for (let j = 0; j < 5 && k < n; j++, k++) {
        const x = cx + (r() - 0.5) * 0.9, z = cz + (r() - 0.5) * 0.7; A.set([x, bedY(x, z) - 0.1, z, r() * 6], k * 4); C.set(c0).multiplyScalar(0.7 + r() * 0.5); B.set([C.r, C.g, C.b, h0 * (0.6 + r() * 0.6)], k * 4); } }
    wg.setAttribute('aA', new InstancedBufferAttribute(A, 4)); wg.setAttribute('aB', new InstancedBufferAttribute(B, 4)); wg.instanceCount = n; wg.boundingSphere = new Sphere(new Vector3(0, BED, -12), 60);
    const wm = new Mesh(wg, paper({ side: DoubleSide, grain: 0.5, thin: 0.4, wrap: 0.6, rim: 0.3, uniforms: { uUnder: UNDER }, key: 'weed', vert: { pars: 'attribute vec4 aA, aB; uniform float uTime, uStill; varying vec3 vWp, vC;', begin: `float q = position.y, h = aB.w, t = uTime * (1.0 - uStill); vec3 p = vec3(position.x * 0.34, q * h, 0.0); p.x += q * q * h * 0.3 * sin(t * 0.8 + aA.w + q * 2.6) + q * h * 0.1 * sin(t * 0.37 + aA.x * 0.2); p.z += q * h * 0.12 * cos(t * 0.6 + aA.w - q * 3.0); float cs = cos(aA.w * 0.25 - 0.7), sn = sin(aA.w * 0.25 - 0.7); transformed = aA.xyz + vec3(cs * p.x + sn * p.z, p.y, -sn * p.x + cs * p.z); vC = aB.rgb * (0.6 + 0.6 * q); ${WPOS}` }, frag: Object.assign({}, SUNK, { pars: SUNK.pars + ' varying vec3 vC;', color: 'diffuseColor.rgb = vC;' }) }));
    G.add(wm);
    // paper fish that go about their business round the tower
    const m = this.n = 34, fp = [], fc = [], T = (z, ...v) => { for (const q of v) { fp.push(q[0], q[1], z); const e = q[2] || 1; fc.push(e, e, e); } }, body = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return [Math.cos(a) * 0.5, Math.sin(a) * 0.29 * (1 - 0.25 * Math.cos(a) * -1), 0.86 + 0.24 * Math.sin(a)]; });
    for (let i = 0; i < 12; i++) T(0, [0, 0, 1.15], body[i], body[i + 1]); T(0, [-0.42, 0, 0.9], [-0.86, 0.3, 0.7], [-0.72, 0, 0.8]); T(0, [-0.42, 0, 0.9], [-0.72, 0, 0.8], [-0.86, -0.3, 0.7]); T(0, [-0.1, 0.26, 0.8], [0.14, 0.27, 0.8], [-0.14, 0.46, 0.7]); for (const s of [0.012, -0.012]) { for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU, b = (i + 1) / 6 * TAU; T(s, [0.27, 0.06, 3], [0.27 + Math.cos(a) * 0.075, 0.06 + Math.sin(a) * 0.075, 3], [0.27 + Math.cos(b) * 0.075, 0.06 + Math.sin(b) * 0.075, 3]);
        T(s * 1.6, [0.285, 0.06, 0.02], [0.285 + Math.cos(a) * 0.036, 0.06 + Math.sin(a) * 0.036, 0.02], [0.285 + Math.cos(b) * 0.036, 0.06 + Math.sin(b) * 0.036, 0.02]); } } const fg = new BufferGeometry(); fg.setAttribute('position', new Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new Float32BufferAttribute(fc, 3));
    fg.computeVertexNormals();
    this.fish = new InstancedMesh(fg, soil({ grain: 0.6, crayon: 0.5, thin: 0.5, key: 'bedfish', vert: { pars: 'varying vec3 vWp; uniform float uTime, uStill;', begin: 'float ft = uTime * (1.0 - uStill) * 7.0 + float(gl_InstanceID) * 1.7; transformed.z += sin(ft + position.x * 5.0) * 0.1 * (0.6 - position.x); vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;' } }), m);
    this.fish.frustumCulled = false; const fcs = ['#ff8a3a', '#ffd14d', '#f08ab0', '#7fd0c0', '#e8455a', '#ffffff'];
    this.f = Array.from({ length: m }, (_, i) => { this.fish.setColorAt(i, C.set(fcs[i % 6])); const shoal = i < 14; return { a: shoal ? i * 0.09 : r() * TAU, r: shoal ? 4.6 + (i % 4) * 0.32 : 3.4 + r() * 11, y: shoal ? -6.4 + (i % 5) * 0.42 : -2.2 - r() * 11.5, w: (shoal ? 0.16 : 0.06 + r() * 0.12) * (shoal || i % 2 ? 1 : -1), s: shoal ? 0.5 : 0.6 + r() * 0.8, ph: r() * 9 }; });
    G.add(this.fish, this._shafts()); this.o = new Mesh(); this.lure = null; this.v = V3();
  }
  // broad shafts of moonlight that wander through the water
  _shafts() { const p = [], uv = [], ix = [], r = rng(5); for (let i = 0; i < 9; i++) { const x = -17 + i * 4.3 + r() * 2, z = -9 + r() * 13, w0 = 0.8 + r() * 1.3, w1 = w0 * 2.2, dx = 2.4 + r() * 1.5, n = i * 4; p.push(x - w0, 0.4, z, x + w0, 0.4, z, x + dx + w1, -16.5, z, x + dx - w1, -16.5, z);
      uv.push(0, i, 1, i, 1, i + 0.99, 0, i + 0.99); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new Mesh(g, new ShaderMaterial(Object.assign({ side: DoubleSide, uniforms: { uTime: U.uTime, uGrain: U.uGrain, uUnder: UNDER }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D uGrain; uniform float uTime, uUnder; varying vec2 vU; void main() { float i = floor(vU.y), y = fract(vU.y), x = abs(vU.x * 2.0 - 1.0); float n = texture2D(uGrain, vec2(vU.x * 0.3 + i * 0.37 + uTime * 0.006, i * 0.21 + y * 0.04)).g; float a = smoothstep(1.0, 0.0, x) * smoothstep(0.34, 0.62, n) * pow(1.0 - y, 1.2) * (0.6 + 0.4 * sin(uTime * 0.35 + i * 2.0)); gl_FragColor = vec4(vec3(0.55, 1.0, 0.86) * a * 0.34 * uUnder, 0.0); }' }, PRE)));
    m.renderOrder = 12; m.frustumCulled = false; return m; }
  update(dt, t) {
    this.group.visible = UNDER.value > 0.02 || this.show; if (!this.group.visible) return; const o = this.o, v = this.v;
    this.f.forEach((f, i) => { f.a += f.w * dt; let q = f.r + 0.4 * Math.sin(t * 0.4 + f.ph); v.set(Math.sin(f.a) * q, f.y + 0.4 * Math.sin(t * 0.5 + f.ph), Math.cos(f.a) * q); if (this.lure && i % 3 === 0) { const L = this.lure, a = t * 0.7 + i, e = V3(L.x + Math.cos(a) * 1.5, L.y + Math.sin(a * 1.3) * 0.7, L.z + 0.7 + Math.sin(a) * 0.7), k = clamp01(1 - (v.distanceTo(L) - 4) / 5); v.lerp(e, k * 0.85); } if (!f.p) f.p = v.clone(); const dx = v.x - f.p.x, dz = v.z - f.p.z; if (Math.hypot(dx, dz) > 1e-4) { let y = Math.atan2(-dz, dx) - (f.yaw || 0); while (y > Math.PI) y -= TAU; while (y < -Math.PI) y += TAU; f.yaw = (f.yaw || 0) + y * (1 - Math.exp(-dt * 4)); } f.p.copy(v); o.position.copy(v); o.rotation.set(0, f.yaw || 0, 0.12 * Math.sin(t + f.ph)); o.scale.setScalar(f.s); o.updateMatrix(); this.fish.setMatrixAt(i, o.matrix); });
    this.fish.instanceMatrix.needsUpdate = true;
  }
}

// ── things on ropes ──
const strap = (g, c) => new Mesh(tinted([[g, c, null]]), paper({ vertexColors: true, grain: 0.4, side: DoubleSide }));
export class Lantern { // hangs from `top` (a point) at height y
  constructor(sky) { const g = this.group = new Group(), L = [[new CylinderGeometry(0.15, 0.17, 0.05, 6), '#6a3a2a', at(0, -0.24, 0)], [new ConeGeometry(0.22, 0.2, 6), '#c9473c', at(0, 0.28, 0)], [new TorusGeometry(0.06, 0.016, 6, 12), '#d9a441', at(0, 0.42, 0)]]; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU;
      L.push([new CylinderGeometry(0.014, 0.014, 0.42, 4), '#6a3a2a', at(Math.sin(a) * 0.15, -0.02, Math.cos(a) * 0.15)]); } this.body = new Mesh(tinted(L), paper({ vertexColors: true, grain: 0.4 }));
    this.glass = new Mesh(new CylinderGeometry(0.135, 0.145, 0.38, 6), paper({ color: '#ffdf8a', emissive: '#ffb03a', emissiveIntensity: 2.2, grain: 0.2 })); this.glass.position.y = -0.02; this.inner = new Group(); this.inner.add(this.body, this.glass);
    this.string = strap(new CylinderGeometry(0.012, 0.012, 1, 5).translate(0, 0.5, 0), '#f2dfae'); g.add(this.inner, this.string); this.glow = new Glows([{ at: V3(0, 0, 0), r: 2.6, k: 0.62 }]); this.inner.add(this.glow.group); this.lamp = sky.lamp({ power: 5, reach: 9, color: '#ffbe62', want: 0 }); this.top = V3(0, 0, 0);
    this.y = 0; this.sw = 0; this.k = 1; }
  update(dt, t) { const L = Math.max(0.3, this.top.y - this.y); this.sw = 0.05 * Math.sin(t * 1.5) * Math.min(1, 4 / L); this.inner.position.set(this.top.x + Math.sin(this.sw) * Math.min(L, 4), this.y, this.top.z); this.inner.rotation.set(0, t * 0.25, this.sw * 1.5);
    this.string.position.set(this.inner.position.x, this.y + 0.42, this.top.z); this.string.scale.y = Math.max(0.05, L - 0.42); this.string.rotation.z = Math.atan2(this.inner.position.x - this.top.x, L); this.lamp.pos.copy(this.inner.position); this.lamp.pos.z += 1.5; this.lamp.pos.x -= 0.3; this.lamp.pos.y -= 0.35;
    this.lamp.want = this.group.visible ? this.k * (0.92 + 0.08 * Math.sin(t * 7)) : 0; this.glow.set(0, this.k); }
}
export class Loose { // a rope with one end in the hand
  constructor() { const n = this.n = 26, m = 5, ix = []; this.p = new Float32Array((n + 1) * m * 3); this.q = new Float32Array((n + 1) * m * 3); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = i * m + j, v = i * m + (j + 1) % m; ix.push(u, u + m, v, v, u + m, v + m); } const g = this.g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.q, 3)); g.setIndex(ix); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.mesh = new Mesh(g, paper({ color: '#f2dfae', grain: 0.4, rim: 0.9, wrap: 0.5, emissive: '#f2dfae', emissiveIntensity: 0.14 })); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.group = new Group(); this.group.add(this.mesh); this.group.visible = false; }
  set(a, b, sag) { const P = this.g.attributes.position, N = this.g.attributes.normal, c = V3(), d = V3(), A = V3(), B = V3(), f = (t, o) => o.lerpVectors(a, b, t).setY(lerp(a.y, b.y, t) - 4 * sag * t * (1 - t)); for (let i = 0; i <= this.n; i++) { const t = i / this.n; f(t, c); f(Math.min(1, t + 0.01), d);
      f(Math.max(0, t - 0.01), A); d.sub(A).normalize(); A.crossVectors(d, UPV).normalize(); B.crossVectors(A, d); for (let j = 0; j < 5; j++) { const e = j / 5 * TAU, x = Math.cos(e), y = Math.sin(e), nx = A.x * x + B.x * y, ny = A.y * x + B.y * y, nz = A.z * x + B.z * y, k = i * 5 + j;
        P.setXYZ(k, c.x + nx * 0.05, c.y + ny * 0.05, c.z + nz * 0.05); N.setXYZ(k, nx, ny, nz); } } P.needsUpdate = N.needsUpdate = true; }
}
export class Basket { // the post: bread, apples and letters on a little wheel
  constructor() { const L = [[turned([[0.0, -1.32], [0.26, -1.32], [0.34, -1.12], [0.38, -0.92], [0.34, -0.92], [0.28, -1.2], [0, -1.24]], { seg: 18 }), '#c98a4a', null]]; for (let k = 0; k < 3; k++) L.push([new TorusGeometry(0.3 + k * 0.035, 0.022, 5, 22), k % 2 ? '#b0713a' : '#e0a860', at(0, -1.22 + k * 0.13, 0, TAU / 4)]);
    for (const s of [-1, 1]) L.push([new BoxGeometry(0.03, 0.98, 0.05), '#d6383c', at(s * 0.18, -0.47, 0, 0, 0, s * 0.4)]); L.push([new TorusGeometry(0.085, 0.03, 7, 16), '#d9a441', at(0, 0.05, 0)]);
    for (const [x, z, c, q] of [[-0.14, 0.08, '#e23b32', 0.11], [0.05, -0.13, '#e23b32', 0.1], [0.16, 0.1, '#7fc04a', 0.1]]) L.push([new SphereGeometry(q, 10, 8), c, at(x, -0.9, z)]);
    L.push([new CapsuleGeometry(0.07, 0.36, 4, 8), '#e0a050', at(0.02, -0.78, 0.02, 0.5, 0, 0.5)], [new BoxGeometry(0.3, 0.2, 0.02), '#fffaf0', at(-0.1, -0.76, 0.18, -0.4, 0.3, 0.2)], [new BoxGeometry(0.05, 0.05, 0.03), '#d6383c', at(-0.1, -0.76, 0.195, -0.4, 0.3, 0.2)]);
    this.mesh = new Mesh(tinted(L), paper({ vertexColors: true, grain: 0.6, side: DoubleSide })); this.mesh.castShadow = true; this.group = new Group(); this.group.add(this.mesh); this.s = 0.5; this.v = 0; this.sw = 0; this.swv = 0; this.go = false; this.at = this.group.position; this.d = V3(); this.pull = V3(); }
  update(dt) { const r = this.rope; if (!r) return; const v0 = this.v; if (this.go) { r.dir(this.s, this.d); this.v = Math.max(this.s < r.L - 5 ? 1.5 : 0, this.v + (15 * -this.d.y + (6 - this.v) * 0.35) * dt); this.s = Math.min(r.L - 0.7, this.s + this.v * dt); if (this.s >= r.L - 0.72) this.v = 0;
      } const a = (this.v - v0) / Math.max(dt, 1e-3); this.swv += (-14 * Math.sin(this.sw) - 1.7 * this.swv - a * 0.9) * dt; this.sw += this.swv * dt; r.pos(this.s, this.at); this.pull.set(0, -0.12, 0); this.at.add(this.pull); if (this.ropes) this.ropes.hang(2, r, this.s, this.pull); r.dir(this.s, this.d);
    this.group.rotation.set(0, Math.atan2(-this.d.z, this.d.x), clamp(-this.sw, -1.1, 1.1)); }
}
class Belfry { // the big bell of the school and the rope that rings it
  constructor(x, y, z, px, pz) { const b = turned([[0, 0], [0.3, -0.04], [0.52, -0.3], [0.6, -0.8], [0.78, -1.26], [1.02, -1.56], [1.0, -1.66], [0.86, -1.6], [0.5, -1.2], [0, -0.9]], { seg: 28, soft: true }); this.bell = new Group(); this.bell.position.set(x, y, z);
    const m = new Mesh(tinted([[b, '#eab13a'], [new TorusGeometry(0.72, 0.03, 6, 28), '#b8771f', at(0, -1.18, 0, TAU / 4)], [new SphereGeometry(0.17, 12, 9), '#7a4a22', at(0, -1.72, 0)], [new CylinderGeometry(0.03, 0.03, 0.7, 6), '#7a4a22', at(0, -1.4, 0)], [new BoxGeometry(3.4, 0.22, 0.24), '#7a4a2c', at(0, 0.12, 0)], [new TorusGeometry(0.95, 0.05, 6, 24, 1.6), '#8a5a34', at(-0.95, 0.12, 0, 0, 0, TAU * 0.28)]]), paper({ vertexColors: true, grain: 0.3, rim: 1.2, side: DoubleSide }));
    m.castShadow = true; this.bell.add(m); this.rope = new Mesh(tinted([[new CylinderGeometry(0.045, 0.045, 1, 7).translate(0, -0.5, 0), '#f2dfae', null]]), paper({ vertexColors: true, grain: 0.5 }));
    this.knot = new Mesh(tinted([[new SphereGeometry(0.1, 10, 8), '#d6383c', null], [new ConeGeometry(0.12, 0.34, 9), '#f0b83a', at(0, -0.22, 0)]]), paper({ vertexColors: true, grain: 0.5 })); this.rope.castShadow = this.knot.castShadow = true; this.group = new Group(); this.group.add(this.bell, this.rope, this.knot);
    this.top = V3(px, 25.1, pz); this.y = 5.0; this.a = 0; this.v = 0; this.sway = 0; }
  ring(k) { this.v += k || 2.2; }
  update(dt, t) { this.v += (-this.a * 9 - this.v * 0.5) * dt; this.a += this.v * dt; this.bell.rotation.x = this.a; const L = this.top.y - this.y, s = Math.sin(t * 1.1) * 0.02 + this.sway; this.rope.position.copy(this.top); this.rope.scale.y = L; this.rope.rotation.z = s; this.knot.position.set(this.top.x + Math.sin(s) * L, this.y, this.top.z); }
}
let SKIN = null;
function whaleSkin() { // along the body from the nose, down from the back to the belly
  if (SKIN) return SKIN; const P = new Pen(14, 6, 64, 44), r = P.r, ink = '#16203c'; P.fill([[0, 0], [14, 0], [14, 6], [0, 6]], '#4a74b8'); for (let i = 0; i < 50; i++) P.spray(r() * 14, 2.4 + r() * 3.6, 0.5 + r(), r() < 0.5 ? '#2f4f92' : '#6f9bd6', 0.4); const line = []; for (let i = 0; i <= 40; i++) { const u = i / 40;
    line.push([u * 14, 2.25 + 0.5 * Math.sin(u * 5.2 + 0.4) - 1.5 * Math.pow(u, 3)]); } P.fill([[0, 0], ...line, [14, 0]], '#f3ead6'); for (let i = 0; i < 22; i++) P.spray(r() * 9, r() * 1.8, 0.8, '#e2c9b8', 0.3); for (let k = 0; k < 7; k++) { const y = 0.16 + k * 0.29;
    P.ink([[0.7 + k * 0.1, y], [3, y + 0.05], [5.6 - k * 0.24, y + 0.1]], 0.05, 'rgba(90,90,130,.75)', { close: false, wobble: 0.03 }); } P.ink(line, 0.1, ink, { close: false, wobble: 0.03 });
  for (let i = 0; i < 46; i++) { const x = 1.2 + r() * 12, y = 3.1 + r() * 2.7; P.spray(x, y, 0.07 + r() * 0.13, '#eaf4ff', 0.95); } const sp = (x, y, q, t) => { const e = []; for (let k = 0; k <= 60; k++) { const u = k / 60, a = u * t * TAU + 0.6;
      e.push([x + Math.cos(a) * q * (1 - u * 0.92), y + Math.sin(a) * q * (1 - u * 0.92)]); } P.ink(e, 0.08, '#eaf4ff', { close: false, wobble: 0.015 }); }; sp(5.6, 3.95, 0.72, 2.4); sp(8.6, 3.7, 0.5, 2.1); sp(10.8, 4.0, 0.34, 1.8); P.ink([[0.05, 2.75], [0.9, 2.5], [1.9, 2.62], [2.7, 3.02], [3.0, 3.3]], 0.11, ink, { close: false });
  P.spray(3.25, 3.0, 0.4, '#ff9fa8', 0.7); P.speckle(0.3, '#1f3468'); P.speckle(0.2, '#ffffff'); return (SKIN = P.texture());
}
export class Whale {
  constructor(o) {
    const n = 40, m = 22, p = [], uv = [], ix = [], prof = (t) => { const w = Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.62) * 0.995)), 0.72); return [w * 2.05 + 0.05, w * 1.85 + 0.12]; }; for (let i = 0; i <= n; i++) { const t = i / n, [w, h] = prof(t); for (let j = 0; j <= m; j++) {
        const a = j / m * TAU, s = Math.sin(a), c = Math.cos(a), low = c < 0 ? 0.82 : 1; p.push(6.4 - t * 13.2, c * h * low + 0.55 * t * t, s * w); uv.push(t * 0.96 + 0.01, 0.5 + 0.49 * c); if (i < n && j < m) { const u = i * (m + 1) + j; ix.push(u, u + 1, u + m + 1, u + 1, u + m + 2, u + m + 1); } } }
    const body = new BufferGeometry(); body.setAttribute('position', new Float32BufferAttribute(p, 3)); body.setAttribute('uv', new Float32BufferAttribute(uv, 2)); body.setIndex(ix); body.computeVertexNormals(); const flat = (pts, t, M) => { const g = cut(outline(pts), t); g.applyMatrix4(M); const c = g.attributes.uv; for (let i = 0; i < c.count; i++) c.setXY(i, 0.9, 0.8 + (i % 3) * 0.02); g.clearGroups(); return g.toNonIndexed ? g : g; };
    const fluke = [[0.2, 0], [-0.5, 0.5], [-1.0, 1.4], [-1.9, 2.5], [-2.3, 2.3], [-1.95, 1.2], [-1.55, 0.25], [-1.35, 0], [-1.55, -0.25], [-1.95, -1.2], [-2.3, -2.3], [-1.9, -2.5], [-1.0, -1.4], [-0.5, -0.5]], fin = [[0, 0], [-0.9, -0.1], [-1.7, 1.5], [-1.95, 2.8], [-1.5, 2.9], [-0.5, 1.7]];
    const parts = [body.toNonIndexed(), flat(fluke, 0.16, at(-6.4, 0.62, 0, TAU / 4))]; for (const s of [-1, 1]) parts.push(flat(fin, 0.14, at(3.0, -0.9, s * 1.7, s * 1.15 + TAU / 4, 0, 0, 1, s, 1)));
    for (const g of parts) for (const k of Object.keys(g.attributes)) if (['position', 'normal', 'uv'].indexOf(k) < 0) g.deleteAttribute(k); this.u = { value: 0 };
    this.mesh = new Mesh(mergeGeometries(parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.clearGroups(); return q; }), false), paper({ map: whaleSkin(), side: DoubleSide, grain: 0.6, crayon: 0.3, wrap: 0.5, rim: 1.1, uniforms: { uBeat: this.u }, key: 'whale', vert: { pars: 'uniform float uBeat;', begin: 'float bk = smoothstep(2.0, -7.0, position.x); transformed.y += sin(uBeat + position.x * 0.32) * bk * bk * 1.5; transformed.z += sin(uBeat * 0.5 + position.x * 0.2) * bk * 0.3;' } }));
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.group = new Group(); this.group.add(this.mesh);
    this.eyes = [-1, 1].map((s) => { const g = new Group(), e = new Mesh(tinted([[new SphereGeometry(0.2, 14, 10), '#1a1626', null], [new SphereGeometry(0.065, 8, 6), '#ffffff', at(0.05, 0.08, 0.16)], [new SphereGeometry(0.03, 6, 5), '#ffffff', at(-0.06, -0.05, 0.18)]]), paper({ vertexColors: true, grain: 0, rim: 1 })); g.add(e); g.position.set(3.5, 0.55, s * 1.86); g.rotation.y = s > 0 ? 0 : Math.PI; g.scale.set(1.15, 1.15, 0.6); this.group.add(g); return g; });
    this.group.visible = false; this.k = 0; this.v = V3(0, 0, 0); this.p = V3(0, -30, 0); this.blink = 2; this.spat = false; this.want = 0; this.cam = o.cam;
    this.jet = new Chalk([[[0, 0], [0.01, 0.4], [-0.01, 0.8], [0, 1.1]], ...[-1, 1].map((s) => { const q = [[0, 1.0]]; for (let i = 0; i <= 44; i++) { const u = i / 44, a = TAU / 2 - u * TAU * 1.5, e = 0.46 * (1 - u * 0.86); q.push([s * (0.52 + Math.cos(a) * e), 1.18 + Math.sin(a) * e]); } return q; }), ...[-1, 1].map((s) => { const q = [[0, 0.7]]; for (let i = 0; i <= 30; i++) { const u = i / 30, a = TAU / 2 - u * TAU * 1.25, e = 0.27 * (1 - u * 0.84); q.push([s * (0.31 + Math.cos(a) * e), 0.74 + Math.sin(a) * e]); } return q; })], { size: 2.5, width: 0.04, face: o.cam, glow: 0.8, drift: 0.03 });
    this.jet.set(0); this.fx = o.fx;
  }
  hole(out) { return this.group.localToWorld(out.set(2.6, 1.8, 0)); }
  // it swims beside whoever rides over the sea: goal in the world, heading, how far it has come up (0 … 1)
  go(goal, yaw, k) { this.goal = goal; this.yaw = yaw; this.want = k; }
  spout() { this.spat = true; this.jet.set(0); this.jet.u.uA.value = 1; this.jet.draw(0.55); this.jt = 0; if (this.onSpout) this.onSpout(this.hole(V3(0, 0, 0))); }
  update(dt, t) {
    this.k += (this.want - this.k) * (1 - Math.exp(-dt * 1.7)); const g = this.group, on = this.k > 0.015; g.visible = on; this.jet.group.visible = on && this.jt !== undefined && this.jt < 2.2; if (!on) { this.at = null; return; } if (!this.goal) return; if (!this.at) { this.at = this.goal.clone(); this.yw = this.yaw; } this.at.lerp(this.goal, 1 - Math.exp(-dt * 3.4)); let e = this.yaw - this.yw; while (e > Math.PI) e -= TAU; while (e < -Math.PI) e += TAU; this.yw += e * (1 - Math.exp(-dt * 2)); this.u.value += dt * 3.4;
    g.position.set(this.at.x, swell(this.at.x, this.at.z, U.uTime.value) + lerp(-5.4, 1.15, smooth(this.k)) + 0.35 * Math.sin(t * 1.5), this.at.z); g.rotation.set(0.05 * Math.sin(t * 0.9), this.yw, lerp(-0.42, 0.1, smooth(this.k)) * (this.want > 0.5 ? -1 : 1) + 0.05 * Math.sin(t * 1.5 + 1), 'YXZ'); this.blink -= dt; if (this.blink < 0) this.blink = 1.6 + Math.random() * 2.6; const b = this.blink < 0.16 ? 0.12 : 1; for (const q of this.eyes) q.scale.y = 1.15 * b;
    if (this.jt !== undefined) { this.jt += dt; this.hole(this.jet.group.position); this.jet.update(dt); this.jet.u.uA.value = 1 - smooth(clamp01((this.jt - 1.3) / 0.8)); }
    if (this.fx && this.k > 0.4 && Math.random() < 0.5) this.fx.one({ x: g.position.x + (Math.random() - 0.5) * 9, y: 0.4, z: g.position.z + (Math.random() - 0.5) * 3, kind: 'drop', color: ['#d8f4ff', '#ffffff'], glow: 0.3, size: 0.12, vy: 2.2 + Math.random(), grav: -6, life: 0.8, spin: 0 });
  }
}
class Lamplight { // the lighthouse: dark, until it is given a light
  constructor(x, y, z, cam, sky) { this.k = 0; this.want = 0.12; this.c = V3(x, y, z); this.glass = new Mesh(new CylinderGeometry(1.08, 1.08, 1.9, 20), paper({ color: '#ffe9b0', emissive: '#ffc65a', emissiveIntensity: 0.2, grain: 0.3 })); this.glass.position.copy(this.c);
    this.glow = new Glows([{ at: this.c, r: 6.5, k: 0.6, c: '#ffd48a' }]); this.beams = [0, 1].map(() => new Beam({ a: this.c, b: this.c, wa: 1.0, wb: 13, cam, color: '#ffe6b0', power: 0, end: 0.35, start: 0.01, order: 11 })); this.group = new Group(); this.group.add(this.glass, this.glow.group, ...this.beams.map((b) => b.group));
    this.lamp = sky.lamp({ pos: this.c.clone(), power: 16, reach: 14, color: '#ffd68a', want: 0 }); }
  update(dt, t) { this.k += (this.want - this.k) * (1 - Math.exp(-dt * 1.8)); const k = this.k; this.glass.material.emissiveIntensity = 0.15 + 2.1 * k; this.glow.set(0, k); this.lamp.want = k;
    this.beams.forEach((b, i) => { const a = t * 0.42 + i * Math.PI; b.power.value = Math.max(0, k - 0.15) * 0.62 * (1 - 0.75 * Math.pow(Math.abs(V3().subVectors(b.cam.position, this.c).normalize().dot(V3(Math.sin(a), 0, Math.cos(a)))), 3)); b.b.set(this.c.x + Math.sin(a) * 85, this.c.y - 3, this.c.z + Math.cos(a) * 85); b.mesh.visible = k > 0.2; if (b.mesh.visible) b.update(); });
    }
}

// ── the place ── everything lies along −z, towards the moon: her tower, the friend's garden, the school, and a long way down to the lighthouse
const PI = Math.PI, V3 = (x, y, z) => new Vector3(x, y, z);
// windows in a loose spiral up a wall; `clear(a, y)` keeps doors and galleries free
function panes(seed, y0, y1, o) {
  o = o || {}; const r = rng(seed * 31 + 7), out = [], n = o.n || 2, w = o.w || 0.92; let k = seed; for (let y = y0; y < y1 - 1.5 && out.length < 23; y += (o.step || 3) * (0.9 + r() * 0.2)) for (let i = 0; i < n && out.length < 23; i++) { const a = lerp(-1.75, 1.75, (i + 0.15 + r() * 0.7) / n), h = y + (r() - 0.5) * 0.7; k++; if (o.clear && o.clear(a, h)) continue; const lit = r() < (o.lit || 0.66) ? 1 : 0; out.push([a, h, w * (0.94 + r() * 0.14), w * 1.42, lit, k % 4, r() < 0.42 ? 1 + k % 4 : 0]); } return out;
}
// a gallows with a wheel that holds a rope clear of the wall: from a point on the wall to the hook (both in the tower's own space)
function arm(add, a, b, c) {
  const col = c || '#8a5a34', d = V3().subVectors(b, a), l = Math.hypot(d.x, d.z), yaw = Math.atan2(-d.z, d.x), top = b.y + 0.2, on = (u, y) => [lerp(a.x, b.x, u), y, lerp(a.z, b.z, u)], bar = (u0, y0, u1, y1, w, c2) => { const p = on(u0, y0), q = on(u1, y1), L = Math.hypot((u1 - u0) * l, y1 - y0); add(new BoxGeometry(L, w, w), c2, at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, yaw, Math.atan2(y1 - y0, (u1 - u0) * l))); };
  bar(-0.05, top, 1 + 0.18 / l, top, 0.15, col); bar(0, top - Math.min(1.1, l * 0.55), Math.min(0.72, 1.5 / l), top - 0.03, 0.1, tint(col, -0.05)); if (l > 2.6) bar(0, top + 0.75, 0.8, top + 0.04, 0.035, '#d9c08a'); add(new TorusGeometry(0.15, 0.045, 7, 16), '#d9a441', at(b.x, b.y + 0.07, b.z, 0, yaw, 0)); add(new CylinderGeometry(0.03, 0.03, 0.26, 6), '#4a3040', at(b.x, b.y + 0.07, b.z, 0, yaw, PI / 2));
}
// washing on a line between two points (in the tower's own space): sheets, shirts and socks that move in the wind like the flags
function wash(add, a, b, seed, n) {
  const r = rng(seed), sag = a.distanceTo(b) * 0.05, P = (t) => V3().lerpVectors(a, b, t).add(V3(0, -4 * sag * t * (1 - t), 0)), pts = []; for (let i = 0; i <= 12; i++) pts.push(P(i / 12)); add(new TubeGeometry(new CatmullRomCurve3(pts), 20, 0.018, 4), '#e8d7a8'); const yaw = Math.atan2(-(b.z - a.z), b.x - a.x), cs = ['#ffffff', '#8fc0f0', '#ffd0dc', '#fff1b8', '#ff9f8a', '#bfe8cf'], L = a.distanceTo(b); let x = L * 0.1; const c = Math.cos(yaw), sn = -Math.sin(yaw);
  for (let i = 0; i < n && x < L * 0.88; i++) {
    const k = r(), w = k < 0.5 ? 1.1 + r() * 0.5 : k < 0.8 ? 0.85 : 0.3, h = k < 0.5 ? 1.0 + r() * 0.5 : k < 0.8 ? 0.95 : 0.55, col = cs[Math.floor(r() * 6)], q = P((x + w / 2) / L), shape = k < 0.5 ? null : k < 0.8 ? [[-0.42, 0], [0.42, 0], [0.5, 0.3], [0.32, 0.34], [0.28, 0.95], [-0.28, 0.95], [-0.32, 0.34], [-0.5, 0.3]] : [[-0.13, 0], [0.13, 0], [0.13, 0.36], [0.3, 0.42], [0.28, 0.55], [-0.1, 0.55], [-0.13, 0.4]], p = [], sk = [], ph = r() * 6, put = (u, v) => {
      p.push(q.x + c * u, q.y - v, q.z + sn * u); sk.push(v * 0.8, ph + u, 3); };
    if (!shape) { const N = 5, M = 5; for (let e = 0; e < N; e++) for (let f = 0; f < M; f++) { const u0 = (e / N - 0.5) * w, u1 = ((e + 1) / N - 0.5) * w, v0 = f / M * h, v1 = (f + 1) / M * h; put(u0, v1); put(u1, v1); put(u1, v0); put(u0, v1); put(u1, v0); put(u0, v0); } } else { const m = shape.length; for (let e = 0; e < m; e++) { const f = shape[e], g = shape[(e + 1) % m]; put(0, h * 0.4); put(g[0], g[1]); put(f[0], f[1]); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('aSkin', new Float32BufferAttribute(sk, 3)); add(g, col); for (const u of [-w * 0.4, w * 0.4]) add(new BoxGeometry(0.035, 0.12, 0.05), '#e0a860', at(q.x + c * u, q.y - 0.01, q.z + sn * u, 0, yaw, 0)); x += w + 0.22 + r() * 0.3; }
}
const SPOTS = {
  home: { x: 0, z: 0, r: 2.1, h: 21, seed: 3, wall: '#f39cc0', skin: 'plaster', shut: '#7fc4b4', boxes: true, flag: '#ffd14d', deep: 62, roof: {
      c: '#c9403a', h: 6.4, bend: 0.9, over: 0.62 }, cornice: [6.2, 12.6, 18.9], wins: [[0.2, 2.2, 0.9, 1.3, 0, 1, 0], [-0.75, 4.2, 0.9, 1.3, 1, 0, 3], [0.62, 7.4, 0.95, 1.4, 1, 2, 1], [-0.5, 9.2, 0.95, 1.4, 0, 3, 0], [0.05, 13.6, 1.0, 1.5, 1, 0, 2], [-0.95, 15.6, 0.95, 1.4, 1, 1, 4], [0.35, 18.9, 0.85, 1.2, 1, 2, 0], [-0.55, 19.1, 0.85, 1.2, 0, 3, 0], [2.0, 19.0, 0.85, 1.2, 1, 3, 0], [-0.1, -3.4, 0.8, 0.8, 1, 1, 0], [0.5, -6.6, 0.8, 0.8, 1, 2, 2], [-0.45, -10.2, 0.8, 0.8, 1, 0, 0], [0.12, -17.6, 0.9, 1.0, 1, 1, 0], [-0.5, -20.6, 0.9, 1.0, 1, 3, 3]], doors: [[1.16, 15.5, '#3f7f9a']], decks: [{ y: 15.5, a0: 0.62, a1: 2.62, w: 2.05, gaps: [[2.06, 0.34], [1.42, 0.12]] }], stairs: {
      y0: -2, y1: 13.2, a0: 1.2, dir: -1 } },
  baker: { x: 33, z: -9, r: 2.4, h: 12.5, seed: 5, wall: '#f3c456', skin: 'blocks', shut: '#c9543c', flag: '#e8455a', chimney: 0.7, roof: { c: '#2f8f94', h: 5.4, bend: -0.7 }, cornice: [5.6, 11.4], wins: [[0, 2.4, 1, 1.4, 1, 1, 1], [-0.7, 7.6, 1, 1.4, 1, 0, 0], [0.5, 7.2, 1, 1.4, 0, 2, 0], [-0.2, 9.7, 0.9, 1.2, 1, 3, 2], [-1.6, 9.4, 0.9, 1.2, 1, 2, 0]], doors: [[-1.15, 5.8, '#7a4a8e']], decks: [{ y: 5.8, a0: -2.5, a1: -0.5, w: 2.3, gaps: [[-1.5, 0.3]] }] },
  mill: { x: -19, z: -15, r: 2.5, h: 15.5, seed: 8, wall: '#f4ecdc', skin: 'plaster', shut: '#4f7fc4', roof: { c: '#3f5fae', h: 4.0, bend: 0.3 }, cornice: [5.2, 10.4], wins: [[0.3, 3, 0.9, 1.3, 1, 0, 0], [-0.4, 7.2, 0.9, 1.3, 1, 2, 4], [0.75, 8.2, 0.9, 1.3, 0, 1, 0], [-0.9, 12.2, 0.9, 1.3, 1, 3, 1]] },
  rock: { x: -6.0, z: -46.5, r: 2.0, h: 16.5, seed: 13, bands: ['#f6f1e6', '#d9524a'], flag: '#7fd0e8', roof: { c: '#3f5fae', h: 4.6, bend: 0.6 }, n: 3, decks: [{ y: 8.2, a0: -2.7, a1: -0.45, w: 1.3 }], doors: [[-1.25, 8.2, '#3f6f9a']] },
  fern: { x: 15, z: -42, r: 2.3, h: 19, seed: 17, wall: '#8ccbb2', skin: 'scales', shut: '#e08a3c', flag: '#ffd14d', roof: { c: '#d97a3c', h: 5, bend: -0.5 }, cornice: [7, 13.4], n: 2 },
  plum: { x: -44, z: -36, r: 2.6, h: 22, seed: 19, wall: '#a884c4', skin: 'blocks', flag: '#ffd14d', roof: { c: '#e0a13f', h: 5.6, bend: 0.5 }, cornice: [9, 16], plain: 1 },
  rust: { x: 50, z: -40, r: 2.4, h: 25, seed: 21, wall: '#e07a56', skin: 'scales', roof: { c: '#5a6cb4', h: 6, bend: -0.4 }, cornice: [10, 18], flag: '#ffffff', plain: 1 },
  friend: { x: -21.4, z: -92.4, r: 2.6, h: 15.5, seed: 6, wall: '#7fb2e8', skin: 'blocks', shut: '#f0c24a', boxes: true, flag: '#f08ab0', chimney: -0.5, roof: {
      c: '#d9663a', h: 5.6, bend: -0.8, over: 0.6 }, cornice: [7.6, 14.4], wins: [[0.5, 3.4, 0.95, 1.4, 1, 1, 0], [-0.25, 4.6, 0.95, 1.4, 0, 2, 0], [0.75, 9.8, 0.95, 1.4, 1, 0, 0], [-0.3, 10.8, 0.95, 1.4, 1, 3, 4], [0.15, 13.2, 0.85, 1.15, 1, 2, 2], [-1.5, 12.4, 0.85, 1.15, 1, 1, 0]], doors: [[-1.05, 8.2, '#c9473c']], decks: [{ y: 8.13, a0: -1.2, a1: 0.25, w: 2.5, gaps: [[-1.1, 0.42], [-0.42, 0.3]] }] },
  sage: { x: 9, z: -84, r: 2.1, h: 13, seed: 23, wall: '#b9cf7a', skin: 'plaster', roof: { c: '#a34a6c', h: 5.4, bend: 0.9 }, shut: '#f4ecdc', cornice: [6], n: 2, flag: '#7fd0e8' },
  tide: { x: -12.2, z: -133, r: 2.1, h: 18, seed: 27, wall: '#58b4b4', skin: 'plaster', shut: '#f3c456', boxes: true, roof: { c: '#c9403a', h: 5.2, bend: -0.6 }, cornice: [6.4, 12.4], n: 3, flag: '#ffd14d' },
  moss: { x: -36, z: -132, r: 2.6, h: 20, seed: 29, wall: '#e8a0b8', skin: 'scales', roof: { c: '#4f7fae', h: 5.6 }, cornice: [8, 14], plain: 1, flag: '#ffffff' },
  peak: { x: 34, z: -148, r: 2.4, h: 26, seed: 33, wall: '#f0c667', skin: 'blocks', roof: { c: '#8a4f9e', h: 6.4, bend: 0.5 }, cornice: [9, 18], plain: 1, flag: '#e8455a' },
  school: { x: 17, z: -177, r: 3.6, h: 22, seed: 9, wall: '#93a9ec', skin: 'blocks', shut: '#f4ecdc', boxes: true, deep: 12, cornice: [8.6, 15.4], n: 3, y0: 4.6, decks: [{ y: 4, a0: -2.2, a1: 0.95, w: 4.3, gaps: [[-0.78, 0.24]] }, { y: 22, a0: -PI, a1: PI, w: 1.7, gaps: [[-2.06, 0.3], [-1.35, 0.2]] }], doors: [[-0.3, 4, '#c9473c']] },
  hill: { x: -5.7, z: -239, r: 2.6, h: 27, seed: 35, wall: '#f5a77e', skin: 'plaster', shut: '#58a5ae', boxes: true, roof: { c: '#4f8f7a', h: 6, bend: 0.7 }, cornice: [10, 17.4], n: 3, y0: 6, flag: '#ffd14d', decks: [{ y: 18.3, a0: -2.9, a1: -0.25, w: 1.5 }], doors: [[-1.0, 18.3, '#7a4a8e']] },
  dune: { x: 16, z: -226, r: 2.3, h: 18, seed: 37, wall: '#f3e2bd', skin: 'scales', roof: { c: '#c4553d', h: 5 }, cornice: [8], plain: 1, flag: '#7fd0e8' },
  reed: { x: -46, z: -262, r: 2.4, h: 24, seed: 39, wall: '#8fd0b4', skin: 'blocks', roof: { c: '#a34a3c', h: 6 }, cornice: [9, 17], plain: 1 },
  gate: { x: -20, z: -300, r: 4.4, h: 31, seed: 41, wall: '#e9b04e', skin: 'blocks', shut: '#c9543c', roof: { c: '#c9403a', h: 6.6, bend: 0.4, over: 0.7 }, cornice: [9, 24.6], flag: '#ffffff', yaw: 0.1, wins: [], open: [14.7, 19.9] },
  silk: { x: -29.0, z: -350, r: 2.3, h: 21, seed: 43, bands: ['#f6f1e6', '#4f9ac4'], roof: { c: '#e0a13f', h: 5, bend: 0.5 }, n: 3, y0: 5, flag: '#e8455a' },
  wool: { x: -15.4, z: -362, r: 2.3, h: 22, seed: 45, wall: '#e78bb0', skin: 'plaster', roof: { c: '#5f6cb0', h: 5.4, bend: -0.6 }, n: 3, y0: 5, cornice: [9, 16], shut: '#f3e2bd', flag: '#ffd14d' },
  vane: { x: -0.6, z: -411, r: 2.4, h: 16, seed: 47, wall: '#f4ecdc', skin: 'plaster', shut: '#c9473c', roof: { c: '#3f8f9a', h: 4.2 }, cornice: [5.4, 10.8], n: 2 },
  cove: { x: -34, z: -426, r: 2.5, h: 19, seed: 49, wall: '#9a7fc4', skin: 'scales', roof: { c: '#d9793a', h: 5.4 }, cornice: [8], plain: 1, flag: '#ffffff' },
  east: { x: 30, z: -432, r: 2.4, h: 23, seed: 51, wall: '#58a5ae', skin: 'blocks', roof: { c: '#c9403a', h: 6 }, cornice: [8, 16], plain: 1, flag: '#ffd14d' },
  light: { x: 12.2, z: -489, r: 2.2, h: 12.5, seed: 53, bands: ['#f6f1e6', '#d9524a'], band: 2.6, n: 2, y0: 6.4, decks: [{ y: 3.4, a0: -3.3, a1: 0.1, w: 4.6, gaps: [[-1.02, 0.26], [-2.94, 0.27]] }, { y: 12.5, a0: -PI, a1: PI, w: 1.0 }], doors: [[-0.6, 3.4, '#3f7f9a']] }
};
export const RISE = 34;

export class Archipelago {
  // o: {show, part: 'home' (only what can be seen from her tower: the spread) | undefined (all of it)}
  constructor(o) {
    const sh = this.show = o.show, tier = sh.tier, small = o.part === 'home', G = this.group = new Group(); sh.scene.add(G); this.things = []; const add = this._add = (x) => { G.add(x.isObject3D ? x : x.group); if (x.update && !x.isObject3D) this.things.push(x); return x; };
    this.water = add(new Water({ tier })); this.water.cam = sh.cam.cam; this.towers = {}; const ids = Object.keys(SPOTS).filter((k) => !small || SPOTS[k].z > -140);
    const pit = this.pit = new Mesh(new CylinderGeometry(130, 130, 0.1, 24), new MeshBasicMaterial({ color: 0x03222c, fog: true })); pit.position.y = -10; G.add(pit);
    this._ropes(small); for (const id of ids) { const q = Object.assign({}, SPOTS[id]); if (q.z > -60 && !q.deep) q.deep = 18; if (!q.wins) q.wins = panes(q.seed, q.y0 || 2.4, q.h - 1.2, { n: q.n || 2, step: q.plain ? 4 : 3, clear: (a, y) => (q.decks || []).some((d) => a > d.a0 - 0.2 && a < d.a1 + 0.2 && y > d.y - 1.9 && y < d.y + 1.9 && d.y < q.h) || (id === 'gate') }); if (this['_' + id]) q.more = (ad, t) => this['_' + id](ad, t); const t = this.towers[id] = new Tower(q); if (q.yaw) t.group.rotation.y = q.yaw; add(t); }
    this.ropes = add(new Ropes(this.lines));
    this.bottom = add(new Bottom({ tier })); this.swell = add(new Swell(this.water)); this.wisps = add(new Gust(Object.assign({ x: 0, z: 0 }, { r: 2.1, rad: (y) => 2.16 }), { y0: 4, y1: 23, n: 17 })); this.garden = add(new Garden({ x: -27.2, y: 8.2, z: -92.4, tier })); (this.glowList || (this.glowList = [])).push(...this.garden.lamps);
    // light, foam, distance, life
    const T = Object.values(this.towers), gl = this.glowList || (this.glowList = []); for (const t of T) for (const w of t.wins) if (w.lit && w.y > 0) gl.push({ at: w.at, r: w.w * 1.7, k: 0.26 }); this.glows = add(new Glows(gl));
    this.feet = T.map((t) => ({ x: t.x, z: t.z, r: t.rad(0), k: 1, t })); this.ruffs = add(new Ruffs(this.feet, tier.name === 'high')); const r = rng(8), far = []; for (let i = 0; i < (small ? 46 : 96); i++) {
      const z = small ? 60 - r() * 380 : 60 - r() * 760, side = r() < 0.5 ? -1 : 1, x = side * (58 + Math.pow(r(), 1.4) * 170) + (small ? 0 : -8), az = Math.atan2(x + 24, -(z + 80)); const row = [x, z]; if (z < -84 && az > -1.0 && az < 0.02 && Math.hypot(x + 24, z + 80) < 170) row[1] = z - 190;
      far.push([row[0], row[1], 1.9 + r() * 1.4, 13 + r() * 20, ['#e78bb0', '#7fa6e0', '#e8c060', '#8fc8b0', '#b094d0', '#e08a66', '#e9dcc0'][Math.floor(r() * 7)]]); }
    for (let i = 0; i < 22; i++) far.push([(r() - 0.5) * 260, (small ? -190 : -560) - r() * 160, 2 + r() * 1.4, 14 + r() * 18, ['#7fa6e0', '#e8c060', '#8fc8b0', '#b094d0'][i % 4]]); this.far = farTowers(far); G.add(this.far);
    this.boats = add(new Boats([[6.5, 7, 1.15], [-9, 4, 0.9], [15, -17, 1.1], [-27, -30, 1], [2, -56, 1], [-37, -84, 1.1], [-8, -100, 0.9], [4, -166, 1.1], [27, -160, 1], [-30, -230, 1], [3, -300, 1.1], [-12, -385, 1], [6, -452, 1.2], [18, -474, 1]].filter((b) => !small || b[1] > -120).map((b) => ({ x: b[0], z: b[1], s: b[2] }))));
    this.gulls = add(new Gulls([[4, 24, 2, 6], [2, 13, -4, 8], [-17, 21, -14, 7], [30, 17, -9, 6], [-12, 12, -44, 7], [14, 20, -42, 6], [-22, 18, -92, 7], [-24, 14, -90, 9], [-2, 15, -130, 7], [17, 31, -177, 8], [12, 27, -178, 10], [-12, 27, -238, 7], [-20, 33, -300, 8], [-22, 20, -352, 9], [-4, 18, -410, 7], [10, 17, -486, 6], [8, 9, -470, 9]].filter((b) => !small || b[2] > -140).map((b, i) => ({ x: b[0], y: b[1], z: b[2], r: b[3], s: 0.62 + (i % 3) * 0.12 }))));
    { const L = this.line, runs = [['mh', 1, 7, 3, 4], ['fb', 3, 8, 12, 5], ['hf', 4, 7.5, 5, 6], ['pm', 6, 8, 9, 3], ['rf', 0, 7, 4, 7], ['st', 2, 8, 20, 5], ['ps', 1, 8.5, 30, 4], ['ms', 6, 8, 8, 5], ['ts', 4, 7.5, 2, 4], ['hd', 2, 8, 6, 5], ['gr', 7, 8, 14, 4], ['cv', 3, 8, 10, 4], ['el', 0, 8, 20, 4]].filter((q) => L[q[0]]).map((q) => ({ rope: L[q[0]], kind: q[1], v: q[2], s0: q[3], gap: q[4] })); this.double = { rope: L.visit, kind: 0, v: 11, s0: 0, gap: 1e9, idle: true }; runs.push(this.double); /* a stand-in for the girl, see the spread */ this.traffic = add(new Traffic(runs)); }
    this.folk = new Group(); const P = (q) => ({ x: q[0], y: q[1], z: q[2], k: q[3], yaw: q[4] }); this.folk.add(crowd([[29.9, 5.8, -6.9, 5, -0.6], [31.0, 5.8, -5.75, 6, -0.3]].map(P)), crowd([[-8.2, 8.2, -44.3, 3, -0.8]].map(P)));
    if (!small) this.folk.add(crowd([[15.4, 4, -170.4, 4, -0.5], [18.2, 4, -170.2, 1, -0.2], [20.6, 4, -171.8, 6, 0], [10.6, 4, -174.4, 2, -0.9]].map(P)), crowd([[-8.4, 18.3, -236.4, 3, -0.7], [-9.2, 18.3, -238.0, 0, -1.0], [-9.3, 18.3, -240.0, 7, -1.5]].map(P)), crowd([[-2.02, 0.55, 5, 1.57], [-2.02, -0.35, 3, 1.57], [2.02, -0.55, 1, -1.57], [2.02, 0.4, 2, -1.57]].map(([x, z, k, yaw], i) => ({ x: -20 + x * 0.995 + z * 0.1, y: 15.13, z: -300 - x * 0.1 + z * 0.995, k, yaw: yaw + 0.1, pose: 'sit', wave: i !== 0, side: x < 0 ? -1 : 1 }))));
    G.add(this.folk);
    const lamp = (x, y, z, power, reach, c) => sh.sky.lamp({ pos: V3(x, y, z), power, reach: reach || 6, color: c || '#ffb95a' }); lamp(3.2, 17.4, 3.3, 3.0, 6); lamp(30.8, 8.4, -6.8, 5, 6); lamp(-24.6, 10.8, -89.4, 3.6, 6); lamp(-26.9, 10.6, -92.4, 6.5, 7); if (!small) { lamp(13.6, 6.6, -171.4, 7, 8); lamp(20.0, 6.6, -170.8, 7, 8); lamp(-20, 18.4, -300, 13, 8); lamp(-20.2, 18.0, -302.6, 9, 7); lamp(6.4, 5.8, -488.2, 7, 7); }
    if (!small) { this.belfry = add(new Belfry(17, 25.7, -177, 12.65, -176.0)); this.beacon = add(new Lamplight(12.2, 13.6, -489, sh.cam.cam, sh.sky)); }
    if (!small) { this.whale = add(new Whale({ cam: sh.cam.cam, fx: sh.fx })); G.add(this.whale.jet.group); }
    this.sails = this._sails(); G.add(this.sails.group); if (!small) { this.sails2 = this._sails(); this.sails2.group.position.set(-1.5, 13.4, -407.9); this.sails2.group.rotation.y = -0.2; G.add(this.sails2.group); } this.gust = 0; this.under = false; UNDER.value = 0;
    const F = this.folk.children; this.own = { friend: [this.garden.group], mill: [this.sails.group], baker: [F[0]], rock: [F[1]] }; if (!small) Object.assign(this.own, { vane: [this.sails2.group], school: [F[2], this.belfry.group], hill: [F[3]], gate: [F[4]], light: [this.beacon.group] });
  }
  // ── ropes ── line.*: visit, school, joy are hers; post runs to the baker; the others belong to everybody
  _ropes(small) {
    const L = this.line = {}, S = SPOTS, W = (id, y, to, out) => { const a = S[id], b = S[to], d = Math.hypot(b.x - a.x, b.z - a.z); return V3(a.x + (b.x - a.x) / d * (a.r + (out || 0)), y, a.z + (b.z - a.z) / d * (a.r + (out || 0))); }, net = (k, a, ya, b, yb, sag) => { if (small && (S[a].z < -140 || S[b].z < -140)) return; L[k] = new Rope([W(a, ya, b), W(b, yb, a)], { sag }); };
    this.hook = { post: V3(4.15, 17.5, 0.55), postEnd: V3(29.0, 7.75, -8.4), visit: V3(3.45, 17.42, -1.75), visitEnd: V3(-23.9, 10.4, -89.2), school: V3(-24.9, 10.1, -94.9), schoolEnd: V3(12.3, 6.3, -172.2), joy: V3(12.75, 23.95, -179.4), joyEnd: V3(7.6, 5.55, -486.2) }; const H = this.hook;
    L.visit = new Rope([H.visit, H.visitEnd], { sag: 3.9 }); L.post = new Rope([H.post, H.postEnd], { sag: 1.5 }); if (!small) { L.school = new Rope([H.school, H.schoolEnd], { sag: 3.6 }); L.joy = new Rope([H.joy, V3(-10, 20.6, -238.4), V3(-20.1, 17.7, -300), V3(-22.4, 14.8, -356), V3(-8.4, 10.6, -410), H.joyEnd], { sag: [2.2, 2.2, 1.7, 1.9, 4.5] }); const g = L.joy.at[2]; L.joy.gates = [[g - 13, g + 13]]; }
    net('mh', 'mill', 14.8, 'home', 7.4); net('fb', 'fern', 16, 'baker', 9.4); net('hf', 'home', 20.2, 'fern', 12.4, 1.2); net('pm', 'plum', 19, 'mill', 11); net('rf', 'rust', 21, 'fern', 10); net('st', 'sage', 11, 'tide', 6); net('ps', 'peak', 21, 'school', 11.4); net('ms', 'moss', 18, 'friend', 12); net('ts', 'tide', 15.6, 'school', 8.6); net('hd', 'hill', 24, 'dune', 11); net('gr', 'gate', 27, 'reed', 15); net('cv', 'cove', 17, 'vane', 8); net('el', 'east', 19, 'light', 9.4);
    this.lines = Object.values(L);
  }
  _home(add, t) { const H = this.hook, l = (p) => V3(p.x - t.x, p.y, p.z - t.z); arm(add, V3(1.5, 0, -1.3), l(H.visit)); arm(add, V3(1.95, 0, 0.5), l(H.post)); { const m = SPOTS.mill, q = V3(m.x, 0, m.z), u = q.clone().normalize();
      wash(add, u.clone().multiplyScalar(t.r).setY(11.6), q.clone().addScaledVector(u, -m.r).setY(10.9), 33, 11); } for (const [a, y] of [[0.78, 17.2]]) { add(new CylinderGeometry(0.11, 0.08, 0.26, 6), '#ffd98a', onWall(a, t.rad(y) + 0.3, y), 2.2); add(new ConeGeometry(0.17, 0.14, 6), '#3a2f55', onWall(a, t.rad(y) + 0.3, y + 0.2));
      (this.glowList || (this.glowList = [])).push({ at: t.spot(a, t.rad(y) + 0.32, y), r: 1.9, k: 0.55 }); } }
  _baker(add, t) { const H = this.hook, l = (p) => V3(p.x - t.x, p.y, p.z - t.z); arm(add, V3(-2.2, 0, 0.4), l(H.postEnd)); }
  _friend(add, t) { const H = this.hook, l = (p) => V3(p.x - t.x, p.y, p.z - t.z); arm(add, V3(-1.6, 0, 1.9), l(H.visitEnd)); arm(add, V3(-2.0, 0, -1.4), l(H.school)); (this.glowList || (this.glowList = [])).push({ at: V3(-22.6, 10.6, -89.7), r: 1.9, k: 0.5 }); add(new CylinderGeometry(0.11, 0.08, 0.26, 6), '#ffd98a', onWall(-0.42, t.rad(10) + 0.3, 10.6), 2.2); add(new ConeGeometry(0.17, 0.14, 6), '#3a2f55', onWall(-0.42, t.rad(10) + 0.3, 10.8)); }
  // the belfry on the school: columns, a cone, and the arm over which the bell rope runs
  _school(add, t) {
    const H = t.h; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.39; add(new CylinderGeometry(0.17, 0.2, 4, 9), '#f4ecdc', at(Math.sin(a) * 2.7, H + 2, Math.cos(a) * 2.7)); add(new BoxGeometry(0.5, 0.2, 0.5), EDGE, at(Math.sin(a) * 2.7, H + 3.95, Math.cos(a) * 2.7, 0, a, 0)); }
    add(turned([[0, H + 0.02], [3.55, H + 0.02]], { seg: 32 }), '#c98f52'); add(turned([[2.35, H + 4], [3.05, H + 4], [3.1, H + 4.3], [3.6, H + 4.34]], { seg: 32 }), EDGE); for (const [g, c] of coneRoof(3.7, 6, '#d9663a', { seed: 9, bend: 0.5 })) add(g, c, at(0, H + 4.3, 0));
    add(new CylinderGeometry(0.03, 0.045, 1.5, 6), '#4a3040', at(0.48, H + 10.9, 0)); t._flag(add, '#ffd14d', 0.48, H + 11.3, 0, 1);
    const y = 18.4, q = t.rad(y) + 0.04, a = -0.35; add(new CylinderGeometry(1.42, 1.42, 0.12, 30), '#1c1626', onWall(a, q, y, 0, PI / 2)); add(new CylinderGeometry(1.3, 1.3, 0.16, 30), '#fff6dc', onWall(a, q + 0.02, y, 0, PI / 2));
    for (let k = 0; k < 12; k++) add(new BoxGeometry(0.07, k % 3 ? 0.14 : 0.26, 0.04), '#1c1626', onWall(a, q + 0.12, y, 0, 0, -k / 12 * TAU).multiply(at(0, 1.05, 0))); add(new BoxGeometry(0.1, 0.72, 0.05), '#c9473c', onWall(a, q + 0.14, y, 0, 0, 0.9).multiply(at(0, 0.3, 0)));
    add(new BoxGeometry(0.07, 1.0, 0.05), '#1c1626', onWall(a, q + 0.16, y, 0, 0, -0.5).multiply(at(0, 0.44, 0)));
    const l = (p) => V3(p.x - t.x, p.y, p.z - t.z); arm(add, V3(-3.3, 0, -1.9), l(this.hook.joy)); arm(add, V3(-2.6, 0, 0.6), V3(-4.35, 25.2, 1.0)); for (const [px, pz] of [[-3.6, 5.3], [3.2, 5.9]]) { add(new CylinderGeometry(0.05, 0.07, 2.3, 7), '#3a2f55', at(px, 5.15, pz)); add(new CylinderGeometry(0.16, 0.11, 0.32, 6), '#ffd98a', at(px, 6.4, pz), 2.2); add(new ConeGeometry(0.24, 0.18, 6), '#3a2f55', at(px, 6.65, pz)); (this.glowList || (this.glowList = [])).push({ at: V3(px + t.x, 6.4, pz + t.z), r: 2.4, k: 0.6 }); }
  }
  _hill(add, t) { arm(add, V3(-2.3, 0, 0.3), V3(-10 - t.x, 20.6, -238.4 - t.z)); }
  _vane(add, t) { arm(add, V3(-2.1, 0, 0.6), V3(-8.4 - t.x, 10.6, -410 - t.z)); }
  _silk(add, t) { arm(add, V3(1.9, 0, -1.2), V3(-22.4 - t.x, 14.8, -356 - t.z)); const w = SPOTS.wool, q = V3(w.x - t.x, 0, w.z - t.z), u = q.clone().normalize(), s = V3(-u.z, 0, u.x), P = (k, e, y) => V3().copy(k ? q : V3(0, 0, 0)).addScaledVector(u, k ? -w.r : t.r).addScaledVector(s, e).setY(y); wash(add, P(0, 0.4, 18.6), P(1, 0.6, 18.1), 5, 8); wash(add, P(0, -1.2, 17.6), P(1, -1.1, 18.4), 9, 8); wash(add, P(0, 1.1, 11.4), P(1, 1.2, 10.9), 12, 8); }

  // a room to fly through: the wall is open at the front and at the back, inside are two walls with doors, shelves, pictures and people
  _gate(add, t) {
    const y0 = 14.7, y1 = 19.9, hw = 2.35, q = t.rad(17), ao = Math.asin(hw / q), ink = '#1c1626';
    for (const s of [0, PI]) add(turned([[q, y0], [q, y1]], { seg: 14, a0: s + ao, a1: s + PI - ao, paint: true, r: t.r }), t.o.wall);
    for (const [y, c, f] of [[y0, '#c98f52', 1], [y1, '#f4e3b4', -1]]) add(turned(f > 0 ? [[q + 0.35, y - 0.3], [q + 0.35, y], [0, y]] : [[0, y], [q, y]], { seg: 36 }), c, null, 0.4);
    for (const s of [-1, 1]) { const x = s * (hw + 0.02), L = 2 * Math.sqrt(q * q - hw * hw) - 0.2, wall = s > 0 ? '#f0b45a' : '#e9906a', M = (z, y, d) => at(x - s * (d || 0), y, z, 0, -s * PI / 2, 0); add(new BoxGeometry(L, y1 - y0, 0.08), wall, M(0, (y0 + y1) / 2), 0.55); for (let k = 0; k < 9; k++) add(new BoxGeometry(0.2, y1 - y0, 0.02), tint(wall, 0.07), M(-L / 2 + (k + 0.5) * L / 9, (y0 + y1) / 2, 0.06), 0.55); add(new BoxGeometry(L, 0.24, 0.1), '#8a4f2c', M(0, y0 + 0.12, 0.05));
      const pic = (z, y, w, h, c) => { add(new BoxGeometry(w + 0.16, h + 0.16, 0.05), ink, M(z, y, 0.08)); add(new BoxGeometry(w + 0.08, h + 0.08, 0.05), '#f4ecdc', M(z, y, 0.1)); add(new BoxGeometry(w, h, 0.05), c, M(z, y, 0.12), 0.6); add(new SphereGeometry(h * 0.17, 8, 6), '#fff6c8', at(x - s * 0.15, y + h * 0.16, z + w * 0.2, 0, 0, 0, 0.3, 1, 1)); };
      pic(-1.7 * s, y0 + 2.5, 0.8, 0.62, '#3f7fae'); pic(0.1, y0 + 2.75, 0.6, 0.76, '#5a9a4a'); const dz = 1.95 * s; add(cut(outline(arch(0, 0, 1.06, 1.9, { round: 0.9, n: 9 })), 0.06), ink, M(dz, y0 + 0.02, 0.05)); add(cut(outline(arch(0, 0, 0.94, 1.8, { round: 0.9, n: 9 })), 0.08), s > 0 ? '#3f8f9a' : '#8a4f9e', M(dz, y0 + 0.02, 0.05)); add(new SphereGeometry(0.05, 8, 6), '#ffd66b', at(x - s * 0.16, y0 + 0.85, dz + 0.3));
      const r = rng(5 + s); for (const y of [y0 + 3.6]) { add(new BoxGeometry(3.0, 0.07, 0.3), '#7a4a2c', M(0, y, 0.16)); let z = -1.4; while (z < 1.3) { const w = 0.1 + r() * 0.1, h = 0.34 + r() * 0.26; add(new BoxGeometry(w, h, 0.24), ['#c9473c', '#3f7fae', '#5a9a4a', '#8a4f9e', '#e0a03a', '#f4ecdc'][Math.floor(r() * 6)], M(z + w / 2, y + 0.04 + h / 2, 0.17), 0.4); z += w + 0.015 + (r() < 0.12 ? 0.3 : 0); } }
      add(new BoxGeometry(1.9, 0.1, 0.5), '#a5663a', M(-0.35 * s, y0 + 0.46, 0.32)); for (const z of [-1.2, 0.5]) add(new BoxGeometry(0.1, 0.44, 0.4), '#7a4a2c', M(z * s, y0 + 0.23, 0.3)); }
    for (const [z, f] of [[q * 0.95, 1], [-q * 0.95, -1]]) { const door = arch(0, y0 - 0.02, 2 * (hw - 0.08), y1 - y0 - 0.32, { round: 0.62, n: 14 }), W = hw + 0.5, face = outline([[-W, y0 - 0.36], [W, y0 - 0.36], [W, y1 + 0.36], [-W, y1 + 0.36]]); face.holes.push(hole(door)); add(cut(face, 0.24), t.o.wall, at(0, 0, z - 0.12));
      const rim = (e, d) => { const o1 = outline(arch(0, y0 - d, 2 * (hw - 0.08 + e), y1 - y0 - 0.32 + e, { round: 0.62, n: 14 })); o1.holes.push(hole(door)); return o1; }; add(cut(rim(0.32, 0.2), 0.05), ink, at(0, 0, z + f * 0.145 - 0.025)); add(cut(rim(0.24, 0.14), 0.16), EDGE, at(0, 0, z + f * 0.17 - 0.08)); }
    for (const z of [-1.7, 1.7]) { const x = 1.1 * Math.sign(z), ly = y1 - 0.72; add(new CylinderGeometry(0.012, 0.012, 0.6, 4), ink, at(x, y1 - 0.3, z)); add(new SphereGeometry(0.25, 14, 10), '#ffc97a', at(x, ly, z, 0, 0, 0, 1, 1.15, 1), 2.4); add(new CylinderGeometry(0.1, 0.1, 0.06, 8), '#4a3048', at(x, ly + 0.3, z)); const w = V3(x, ly, z).applyAxisAngle(UPV, t.o.yaw || 0); (this.glowList || (this.glowList = [])).push({ at: V3(t.x + w.x, w.y, t.z + w.z), r: 2.2, k: 0.6 }); }
    // the house above
    for (const w of panes(77, 21.4, 30, { n: 3, step: 3.4, lit: 0.8 })) t._window(add, w, t.wins.length, rng(3), false); for (const w of panes(78, 3, 13.4, { n: 3, step: 3.6 })) t._window(add, w, t.wins.length, rng(4), false);
  }
  _light(add, t) {
    const H = t.h; add(turned([[0, H + 0.02], [2.2, H + 0.02]], { seg: 28 }), '#c98f52'); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; add(new BoxGeometry(0.09, 2.2, 0.09), '#f4ecdc', at(Math.sin(a) * 1.34, H + 1.1, Math.cos(a) * 1.34, 0, a, 0)); }
    add(turned([[1.2, H + 2.1], [1.55, H + 2.16], [1.6, H + 2.34], [1.75, H + 2.36]], { seg: 28 }), EDGE); for (const [g, c] of coneRoof(1.85, 2.5, '#3f5fae', { seed: 6, bend: 0.2 })) add(g, c, at(0, H + 2.3, 0)); add(new SphereGeometry(0.13, 8, 6), '#ffd14d', at(0.05, H + 4.85, 0));
    arm(add, V3(-1.6, 0, 1.4), V3(this.hook.joyEnd.x - t.x, this.hook.joyEnd.y, this.hook.joyEnd.z - t.z));
    for (const [px, pz] of [[-6.1, 0.6], [-1.6, 5.9]]) { add(new CylinderGeometry(0.05, 0.07, 1.9, 7), '#3a2f55', at(px, 4.35, pz)); add(new CylinderGeometry(0.15, 0.1, 0.3, 6), '#ffd98a', at(px, 5.4, pz), 2.2); add(new ConeGeometry(0.22, 0.17, 6), '#3a2f55', at(px, 5.63, pz)); (this.glowList || (this.glowList = [])).push({ at: V3(px + t.x, 5.4, pz + t.z), r: 2.2, k: 0.55 }); }
  }
  // four sails of cloth on a wooden cross
  _sails() { const L = [], g = new Group(), s = new Group(); for (let k = 0; k < 4; k++) { const m = (x, y, z, rz) => at(0, 0, 0, 0, 0, k * PI / 2).multiply(at(x, y, z, 0, 0, rz || 0)); L.push([new BoxGeometry(0.14, 5.2, 0.12), '#7a4a2c', m(0, 2.6, 0)]);
      for (let i = 0; i < 7; i++) L.push([new BoxGeometry(1.15, 0.06, 0.06), '#8a5a34', m(0.55, 1.1 + i * 0.62, 0.02)]); L.push([new BoxGeometry(0.06, 3.9, 0.06), '#8a5a34', m(1.1, 2.95, 0.02)]); L.push([new BoxGeometry(1.0, 3.75, 0.03), ['#fff6e2', '#ffd9d2', '#fff6e2', '#d9ecff'][k], m(0.56, 2.96, 0.07)]); }
    L.push([new SphereGeometry(0.34, 12, 9), '#ffd14d', at(0, 0, 0.12)]); const M = new Mesh(tinted(L), paper({ vertexColors: true, grain: 0.7, side: DoubleSide, thin: 0.3 })); M.castShadow = true; s.add(M); g.add(s); g.position.set(-18.1, 13.4, -11.9); g.rotation.y = 0.32; return { group: g, s, v: 0.4, a: 0 }; }
  // how far a tower has risen out of the sea (0 … 1)
  rise(id, k) { const t = this.towers[id]; if (!t) return; for (const o of [t.group].concat(this.own[id] || [])) { if (o.userData.y0 === undefined) o.userData.y0 = o.position.y; o.position.y = o.userData.y0 - RISE * (1 - k); o.visible = k > 0.002; } const f = this.feet.find((q) => q.t === t); if (f) f.k = k <= 0.002 ? 0.001 : 1 + 0.9 * Math.sin(PI * clamp01(k)); }
  update(dt, t, wind) {
    for (const q of this.things) q.update(dt, t, wind); const y = this.show.cam.cam.position.y, u = y < (this.under ? 0.25 : -0.25);
    if (u !== this.under) { this.under = u; this.show.sky.to(u ? 'deep' : 'towers', 0.5); if (this.onDive) this.onDive(u); } UNDER.value += ((this.under ? 1 : 0) - UNDER.value) * (1 - Math.exp(-dt * 7)); this.pit.visible = UNDER.value < 0.5; this.pit.position.x = this.show.cam.cam.position.x; this.pit.position.z = this.show.cam.cam.position.z; this.far.visible = !this.under;
    { const c = this.show.cam.cam.position; for (const id in this.towers) { const t = this.towers[id], d = Math.hypot(t.x - c.x, t.z - c.z), k = clamp01((205 - d) / 34); t.show.value = k; t.mesh.visible = k > 0.01; } }
    for (const s of [this.sails, this.sails2]) if (s) { s.v += ((0.35 + this.gust * 4.2) - s.v) * (1 - Math.exp(-dt * 1.1)); s.a -= s.v * dt; s.s.rotation.z = s.a; }
  }
}
