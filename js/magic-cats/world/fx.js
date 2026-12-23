// Magic cats — light that moves: sparks and drifting bits of paper, fireflies, beams, chimney smoke, and the chalk-light
// drawings a tale turns into when it is delivered.

import {
  Mesh, Group, InstancedBufferGeometry, InstancedBufferAttribute, BufferGeometry, Float32BufferAttribute, ShaderMaterial, Color, Vector3, Vector4,
  Sphere, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, DoubleSide, PlaneGeometry
} from '../../vendor/three.min.js';
import { U } from '../engine/shade.js';
import { canvas, picture } from './kit.js';
import { rng, TAU, lerp, clamp01, smooth } from '../util.js';

const PREMUL = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
const QUAD = () => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

// ── one picture with sixteen small things on it (white; the colour comes with each spark) ──
export const BITS = { star: 0, dot: 1, petal: 2, leaf: 3, heart: 4, note: 5, scrap: 6, feather: 7, ring: 8, drop: 9, crumb: 10, a: 11, b: 12, c: 13, puff: 14, spark: 15 };
let SHEET = null;
function bits() {
  if (SHEET) return SHEET; const n = 128, c = canvas(n * 4, n * 4), x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const on = (i, f) => { x.save(); x.translate((i % 4 + 0.5) * n, (Math.floor(i / 4) + 0.5) * n); x.scale(n / 2, n / 2); f(); x.restore(); };
  const soft = (r, a) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(0.35, 'rgba(255,255,255,' + a * 0.42 + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.fillStyle = '#fff'; };
  const star = (k, r, q) => { x.beginPath(); for (let i = 0; i < k * 2; i++) { const a = i / k / 2 * TAU - Math.PI / 2, e = i % 2 ? q : r; x.lineTo(Math.cos(a) * e, Math.sin(a) * e); } x.closePath(); x.fill(); };
  on(0, () => { soft(0.7, 0.5); star(5, 0.72, 0.32); }); on(1, () => soft(0.96, 1));
  on(2, () => { x.beginPath(); x.moveTo(0, 0.8); x.bezierCurveTo(-0.8, 0.2, -0.5, -0.8, 0, -0.62); x.bezierCurveTo(0.5, -0.8, 0.8, 0.2, 0, 0.8); x.fill(); });
  on(3, () => { x.beginPath(); x.moveTo(-0.85, 0); x.bezierCurveTo(-0.3, -0.62, 0.4, -0.52, 0.85, 0); x.bezierCurveTo(0.4, 0.52, -0.3, 0.62, -0.85, 0); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 0.05; x.beginPath(); x.moveTo(-0.8, 0); x.lineTo(0.7, 0); x.stroke(); });
  on(4, () => { x.beginPath(); x.moveTo(0, 0.75); x.bezierCurveTo(-1.1, -0.1, -0.6, -0.95, 0, -0.32); x.bezierCurveTo(0.6, -0.95, 1.1, -0.1, 0, 0.75); x.fill(); });
  on(5, () => { x.beginPath(); x.ellipse(-0.24, 0.5, 0.28, 0.21, -0.4, 0, TAU); x.fill(); x.lineWidth = 0.12; x.beginPath(); x.moveTo(0.0, 0.42); x.lineTo(0.0, -0.7); x.quadraticCurveTo(0.5, -0.5, 0.42, -0.05); x.stroke(); });
  on(6, () => { x.beginPath(); x.moveTo(-0.7, -0.45); x.lineTo(0.62, -0.6); x.lineTo(0.7, 0.45); x.lineTo(-0.55, 0.56); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 0.06; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-0.45, -0.24 + i * 0.25); x.lineTo(0.45 - i * 0.1, -0.3 + i * 0.25); x.stroke(); } });
  on(7, () => { x.beginPath(); x.moveTo(-0.9, 0.16); x.quadraticCurveTo(-0.1, -0.62, 0.9, -0.16); x.quadraticCurveTo(0.2, 0.42, -0.9, 0.16); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 0.045; x.beginPath(); x.moveTo(-0.9, 0.16); x.quadraticCurveTo(0, -0.12, 0.8, -0.14); x.stroke(); });
  on(8, () => { x.lineWidth = 0.12; x.beginPath(); x.arc(0, 0, 0.78, 0, TAU); x.stroke(); }); on(9, () => { x.beginPath(); x.moveTo(0, -0.8); x.bezierCurveTo(0.62, 0.1, 0.5, 0.75, 0, 0.75); x.bezierCurveTo(-0.5, 0.75, -0.62, 0.1, 0, -0.8); x.fill(); });
  on(10, () => { x.beginPath(); [[-0.5, -0.3], [0.1, -0.6], [0.6, -0.2], [0.5, 0.4], [0, 0.6], [-0.6, 0.3]].forEach((p) => x.lineTo(p[0], p[1])); x.fill(); });
  ['А', 'e', 'ß'].forEach((t, i) => on(11 + i, () => { x.font = '1.5px Alice, Georgia, serif'; x.fillText(t, 0, 0.08); }));
  on(14, () => { for (const p of [[0, 0, 0.62], [-0.4, 0.1, 0.42], [0.4, 0.12, 0.44], [0.1, -0.34, 0.4]]) { const g = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], p[2]); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); } });
  on(15, () => { soft(0.5, 0.8); star(4, 0.95, 0.12); });
  SHEET = picture(c); SHEET.userData.keep = true; return SHEET;
}

export class Sparks {
  constructor(max) {
    const n = this.n = max || 500, g = this.g = QUAD(); this.p = []; this.free = []; for (let i = 0; i < n; i++) { this.p.push({ on: false }); this.free.push(n - 1 - i); }
    this.a = new Float32Array(n * 4); this.b = new Float32Array(n * 4); this.c = new Float32Array(n * 4);
    g.setAttribute('aA', this.A = new InstancedBufferAttribute(this.a, 4)); g.setAttribute('aB', this.B = new InstancedBufferAttribute(this.b, 4)); g.setAttribute('aC', this.C = new InstancedBufferAttribute(this.c, 4)); for (const q of [this.A, this.B, this.C]) q.setUsage(35048);
    g.instanceCount = 0; g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: { tBits: { value: bits() } }, side: DoubleSide,
      vertexShader: 'attribute vec4 aA, aB, aC; varying vec2 vU; varying vec4 vC; varying float vS; void main() { float f = floor(aB.y + 0.5), c = cos(aB.x), s = sin(aB.x); vec2 q = position.xy * vec2(aB.z, 1.0); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); vU = (vec2(mod(f, 4.0), floor(f / 4.0)) + vec2(position.x, -position.y) * 0.48 + 0.5) / 4.0; vU.y = 1.0 - vU.y; vC = aC; vS = aB.w; vec4 m = viewMatrix * vec4(aA.xyz, 1.0); m.xy += q * aA.w; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform sampler2D tBits; varying vec2 vU; varying vec4 vC; varying float vS; void main() { float a = texture2D(tBits, vU).a * vC.a; if (a < 0.004) discard; gl_FragColor = vec4(vC.rgb * a, a * vS); }' }, PREMUL)), n);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.group = new Group(); this.group.add(this.mesh); this.r = Math.random; this.k = new Color();
  }
  // {x, y, z | at, kind, color, glow (0 paper … 3 bright), size, life, vx vy vz, spread, grav, drag, spin, flip, wind, grow, delay, home: Vector3 (flies there)}
  one(o) {
    const i = this.free.pop(); if (i === undefined) return null; const p = this.p[i], r = this.r, at = o.at || o, sp = o.spread || 0; this.k.set(Array.isArray(o.color) ? o.color[Math.floor(r() * o.color.length)] : o.color || '#ffd76a');
    const g = o.glow || 0, a = r() * TAU, e = r() * 2 - 1, q = Math.sqrt(1 - e * e) * sp * r();
    Object.assign(p, { on: true, t: -(o.delay || 0), life: (o.life || 1.2) * (0.75 + r() * 0.5), x: at.x + (o.jit || 0) * (r() - 0.5), y: at.y + (o.jit || 0) * (r() - 0.5), z: at.z + (o.jit || 0) * (r() - 0.5), vx: (o.vx || 0) + Math.cos(a) * q, vy: (o.vy || 0) + e * sp * r(), vz: (o.vz || 0) + Math.sin(a) * q, grav: o.grav || 0, drag: o.drag === undefined ? 1.2 : o.drag, size: (o.size || 0.08) * (0.7 + r() * 0.6), rot: r() * TAU, spin: (r() - 0.5) * (o.spin === undefined ? 4 : o.spin), kind: BITS[o.kind || 'star'], flip: o.flip ? 2 + r() * 5 : 0, wind: o.wind || 0, grow: o.grow || 0, solid: g > 0 ? 0 : 1, a: o.alpha === undefined ? 1 : o.alpha, R: this.k.r * (1 + g), G: this.k.g * (1 + g), B: this.k.b * (1 + g), ph: r() * TAU, home: o.home || null, done: o.done || null });
    return p;
  }
  emit(o) { for (let i = 0; i < (o.n || 1); i++) this.one(o); }
  burst(style, at, k) {
    const m = k || 1, P = { at };
    if (style === 'stars') { this.emit(Object.assign({ n: 16 * m, kind: 'star', color: ['#ffd76a', '#fff3c0', '#ffb84a'], glow: 1.6, size: 0.085, spread: 1.9, vy: 1.1, grav: -1.5, life: 1.3 }, P)); this.emit(Object.assign({ n: 10 * m, kind: 'dot', color: '#ffc55a', glow: 1.2, size: 0.05, spread: 2.4, vy: 0.6, grav: -0.8, life: 1.0 }, P)); }
    else if (style === 'leaves') this.emit(Object.assign({ n: 9 * m, kind: 'leaf', color: ['#4cb552', '#2f9a48', '#8fd35a'], size: 0.1, spread: 1.3, vy: 1.1, grav: -1.6, drag: 1.7, flip: true, wind: 0.6, life: 1.7 }, P));
    else if (style === 'hearts') this.emit(Object.assign({ n: 5 * m, kind: 'heart', color: ['#ff6f7d', '#ff9fb0'], glow: 0.5, size: 0.085, spread: 0.5, vy: 0.9, grav: 0.1, drag: 1.0, spin: 0.8, life: 1.7 }, P));
    else if (style === 'milk') this.emit(Object.assign({ n: 10 * m, kind: 'drop', color: ['#f3f8ff', '#cfe0ff'], glow: 0.9, size: 0.045, spread: 0.7, vy: 1.3, grav: -4.5, drag: 0.4, spin: 0, life: 0.8 }, P));
    else if (style === 'dust') this.emit(Object.assign({ n: 8 * m, kind: 'puff', color: '#e8e2f2', size: 0.24, spread: 0.7, vy: 0.35, alpha: 0.32, grow: 1.2, spin: 0.6, life: 1.0 }, P));
    else if (style === 'petals') this.emit(Object.assign({ n: 12 * m, kind: 'petal', color: ['#ffc4dc', '#fff2f7', '#ff9fc0'], size: 0.075, spread: 1.1, vy: 0.9, grav: -0.9, drag: 1.4, flip: true, wind: 0.8, life: 2.4 }, P));
    else if (style === 'splash') this.emit(Object.assign({ n: 14 * m, kind: 'drop', color: ['#bfe9ff', '#ffffff'], glow: 0.3, size: 0.06, spread: 1.4, vy: 2.4, grav: -6, drag: 0.4, spin: 0, life: 1.0 }, P));
    else if (style === 'letters') this.emit(Object.assign({ n: 8 * m, kind: ['a', 'b', 'c'][Math.floor(this.r() * 3)], color: ['#ffe7a0', '#ffffff'], glow: 1.1, size: 0.12, spread: 0.7, vy: 0.9, grav: 0.1, spin: 1, life: 2.2 }, P));
  }
  update(dt, t, wind) {
    const w = wind || 0.35; let n = 0;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i]; if (!p.on) continue; p.t += dt; if (p.t < 0) continue; const u = p.t / p.life;
      if (u >= 1) { p.on = false; this.free.push(i); if (p.done) p.done(); continue; }
      const d = Math.exp(-p.drag * dt); p.vx = p.vx * d + p.wind * w * dt * 3; p.vy = p.vy * d + p.grav * dt; p.vz *= d;
      if (p.home) { const h = p.home, k = u * u * 9 * dt; p.x += (h.x - p.x) * Math.min(1, k); p.y += (h.y - p.y) * Math.min(1, k); p.z += (h.z - p.z) * Math.min(1, k); }
      p.x += (p.vx + Math.sin(p.t * 2.3 + p.ph) * p.wind * 0.4) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      const j = n * 4, fade = Math.min(1, u * 9) * (1 - smooth(clamp01((u - 0.55) / 0.45))), s = p.size * (1 + p.grow * u) * (p.solid ? 1 : 0.75 + 0.25 * Math.sin(p.t * 17 + p.ph));
      this.a[j] = p.x; this.a[j + 1] = p.y; this.a[j + 2] = p.z; this.a[j + 3] = s; this.b[j] = p.rot; this.b[j + 1] = p.kind; this.b[j + 2] = p.flip ? Math.cos(p.t * p.flip + p.ph) : 1; this.b[j + 3] = p.solid; this.c[j] = p.R; this.c[j + 1] = p.G; this.c[j + 2] = p.B; this.c[j + 3] = p.a * fade; n++;
    }
    this.g.instanceCount = n; if (n) for (const q of [this.A, this.B, this.C]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = true; }
  }
}

// ── fireflies ── wander in a box, glow and go dark; some follow whoever they like (`near`)
export class Fireflies {
  constructor(o) {
    const n = o.n || 40, r = rng(o.seed || 3), g = QUAD(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), B = o.box || [-10, 0.4, -4, 10, 5, 3]; this.near = new Vector4(0, 0, 0, 0);
    for (let i = 0; i < n; i++) { a.set([lerp(B[0], B[3], r()), lerp(B[1], B[4], r()), lerp(B[2], B[5], r()), r() * 100], i * 4); b.set([0.5 + r() * 0.8, 0.7 + r() * 0.7, r() < (o.tame || 0.2) ? 1 : 0, r()], i * 4); }
    g.setAttribute('aA', new InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new InstancedBufferAttribute(b, 4)); g.instanceCount = n; g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.amount = { value: 1 };
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: { uTime: U.uTime, uNear: { value: this.near }, uCol: { value: new Color(o.color || '#ffe07a') }, uAmt: this.amount, uSize: { value: o.size || 0.13 } },
      vertexShader: 'attribute vec4 aA, aB; uniform float uTime, uAmt, uSize; uniform vec4 uNear; varying vec2 vU; varying float vA; void main() { float t = uTime * 0.35 * aB.x + aA.w; vec3 w = vec3(sin(t * 1.3) + sin(t * 2.9) * 0.4, sin(t * 1.7 + 2.0) * 0.6 + sin(t * 3.7) * 0.2, cos(t * 1.1) * 0.8); vec3 p = aA.xyz + w * 1.1; p = mix(p, uNear.xyz + w * 0.75 + vec3(0.0, 0.5, 0.0), aB.z * uNear.w); vU = position.xy; vA = uAmt * aB.y * (0.15 + 0.85 * smoothstep(0.1, 0.8, 0.5 + 0.5 * sin(uTime * (0.8 + aB.w * 1.6) + aA.w * 7.0))); vec4 m = viewMatrix * vec4(p, 1.0); m.xy += position.xy * uSize; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform vec3 uCol; varying vec2 vU; varying float vA; void main() { float r = length(vU); float a = (exp(-r * r * 40.0) * 2.6 + exp(-r * 5.0) * 0.32) * smoothstep(1.0, 0.7, r) * vA; gl_FragColor = vec4(mix(uCol, vec3(1.0, 1.0, 0.85), exp(-r * r * 60.0)) * a, 0.0); }' }, PREMUL)));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 19; this.group = new Group(); this.group.add(this.mesh);
  }
}

// ── chalk light ── strokes that draw themselves and hang in the air
export class Chalk {
  // strokes: [[[x, y], …], …] · {size, width, color, glow, at, face: the camera to turn to}
  constructor(strokes, o) {
    o = o || {}; const seg = []; let L = 0; for (const s of strokes) { for (let i = 0; i + 1 < s.length; i++) { const a = s[i], b = s[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-5) continue; seg.push([a[0], a[1], b[0], b[1], L, L + l]); L += l; } L += 0.12; }
    const n = seg.length, g = QUAD(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), r = rng(n + 7); seg.forEach((s, i) => { a.set([s[0], s[1], s[2], s[3]], i * 4); b.set([s[4] / L, s[5] / L, r(), r()], i * 4); });
    g.setAttribute('aA', new InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new InstancedBufferAttribute(b, 4)); g.instanceCount = n; g.boundingSphere = new Sphere(new Vector3(), 1.6);
    this.u = { uTime: U.uTime, uGrain: U.uGrain, uStill: U.uStill, uK: { value: 0 }, uW: { value: (o.width || 0.03) }, uCol: { value: new Color(o.color || '#cfe4ff').multiplyScalar(1 + (o.glow === undefined ? 0.5 : o.glow)) }, uA: { value: 1 }, uDrift: { value: o.drift === undefined ? 0.02 : o.drift }, uSeed: { value: r() * 50 } };
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: this.u, side: DoubleSide,
      vertexShader: `attribute vec4 aA, aB; uniform float uTime, uW, uDrift, uSeed, uStill; varying vec2 vU; varying vec3 vQ;
        vec2 dr(vec2 p) { float t = uTime * (1.0 - uStill) + uSeed; return p + uDrift * vec2(sin(p.y * 3.1 + t * 0.7) + 0.5 * sin(p.y * 7.3 - t * 1.1), cos(p.x * 2.7 + t * 0.6) + 0.5 * cos(p.x * 6.1 + t * 0.9)); }
        void main() { vec2 a = dr(aA.xy), b = dr(aA.zw), d = b - a; float l = max(length(d), 1e-4); d /= l; vec2 n = vec2(-d.y, d.x), c = mix(a - d * uW * 0.8, b + d * uW * 0.8, position.x * 0.5 + 0.5) + n * position.y * uW; vU = vec2(position.x * (l * 0.5 + uW * 0.8) / uW, position.y); vQ = vec3(mix(aB.x, aB.y, position.x * 0.5 + 0.5), l * 0.5 / uW, aB.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(c, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D uGrain; uniform float uK, uA, uTime; uniform vec3 uCol; varying vec2 vU; varying vec3 vQ;
        void main() { vec2 q = vec2(max(abs(vU.x) - vQ.y, 0.0), vU.y); float r = length(q); if (vQ.x > uK || r > 1.0) discard;
          float g = texture2D(uGrain, vec2(vQ.x * 9.0 + vU.x * 0.03, vU.y * 0.11 + vQ.z)).r * 0.6 + texture2D(uGrain, gl_FragCoord.xy / 170.0).a * 0.5;
          float a = smoothstep(1.0, 0.25, r) * smoothstep(0.24, 0.62, g + (1.0 - r) * 0.3); float head = exp(-(uK - vQ.x) * 46.0) * step(uK, 0.999);
          a *= uA; gl_FragColor = vec4(uCol * a * (0.8 + head * 5.0) + vec3(1.0, 0.8, 0.4) * head * a * 2.0, 0.0); }` }, PREMUL)));
    this.mesh.renderOrder = 18; this.group = new Group(); this.group.add(this.mesh); this.group.scale.setScalar(o.size || 1); if (o.at) this.group.position.copy(o.at); this.seg = seg; this.L = L; this.face = o.face || null; this.goal = 1; this.speed = 0; this.k = 0;
  }
  draw(sec) { this.speed = 1 / (sec || 2.5); return this; }
  set(k) { this.k = this.u.uK.value = k; this.speed = 0; return this; }
  // the point of the chalk, in world space
  tip(out) { const k = this.k * this.L; let s = this.seg[0]; for (const q of this.seg) { if (q[4] <= k) s = q; else break; } const u = clamp01((k - s[4]) / Math.max(1e-4, s[5] - s[4])); out.set(lerp(s[0], s[2], u), lerp(s[1], s[3], u), 0); return this.group.localToWorld(out); }
  update(dt) { if (this.speed && this.k < this.goal) { this.k = Math.min(this.goal, this.k + dt * this.speed); this.u.uK.value = this.k; } if (this.face) this.group.quaternion.copy(this.face.quaternion); }
}

// ── a shaft of light from a to b ──
export class Beam {
  constructor(o) {
    this.a = o.a.clone(); this.b = o.b.clone(); this.wa = o.wa || 0.6; this.wb = o.wb || 0.8; this.cam = o.cam; this.power = { value: o.power === undefined ? 1 : o.power };
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: { uTime: U.uTime, uGrain: U.uGrain, uCol: { value: new Color(o.color || '#cfe2ff') }, uP: this.power, uEnd: { value: o.end === undefined ? 0.75 : o.end }, uStart: { value: o.start || 0.06 } }, side: DoubleSide,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D uGrain; uniform vec3 uCol; uniform float uTime, uP, uEnd, uStart; varying vec2 vU; void main() { float x = abs(vU.x * 2.0 - 1.0); float n = texture2D(uGrain, vec2(vU.x * 0.5 + 0.1, vU.y * 0.7 - uTime * 0.012)).g * 0.6 + texture2D(uGrain, vec2(vU.x * 1.7, vU.y * 2.6 - uTime * 0.03)).g * 0.4; float a = smoothstep(1.0, 0.1, x) * (0.5 + 0.9 * n) * smoothstep(0.0, uStart, vU.y) * smoothstep(1.0, uEnd, vU.y); float core = smoothstep(0.62, 0.0, x); float m = step(0.972, texture2D(uGrain, vec2(vU.x * 2.3 + sin(vU.y * 9.0) * 0.01, vU.y * 5.0 - uTime * 0.02)).a) * core; gl_FragColor = vec4(uCol * (a * (0.3 + 0.34 * core) + m * 0.35) * uP, 0.0); }' }, PREMUL)));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = o.order || 12; this.group = new Group(); this.group.add(this.mesh); this._v = [new Vector3(), new Vector3(), new Vector3()];
  }
  update() {
    const [d, v, s] = this._v; d.copy(this.b).sub(this.a); v.copy(this.cam.position).sub(this.a); s.crossVectors(d, v).normalize(); const p = this.mesh.geometry.attributes.position, W = (i, c, w) => p.setXYZ(i, c.x + s.x * w, c.y + s.y * w, c.z + s.z * w);
    W(0, this.a, -this.wa / 2); W(1, this.a, this.wa / 2); W(2, this.b, this.wb / 2); W(3, this.b, -this.wb / 2); p.needsUpdate = true;
  }
}

// ── chimney smoke ── one wavering chalk line, as Inese draws it
export class Smoke {
  constructor(o) {
    const n = 34, p = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push(-1, t, 0, 1, t, 0); uv.push(0, t, 1, t); if (i < n) { const c = i * 2; ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.power = { value: o.power === undefined ? 1 : o.power };
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: { uTime: U.uTime, uStill: U.uStill, uWind: U.uWind, uGrain: U.uGrain, uCol: { value: new Color(o.color || '#8fb4e6') }, uH: { value: o.h || 3 }, uS: { value: o.seed || 0 }, uP: this.power, uW: { value: o.w || 0.06 } }, side: DoubleSide,
      vertexShader: 'uniform float uTime, uH, uS, uStill, uW; uniform vec4 uWind; varying vec2 vU; void main() { vU = uv; float t = uTime * (1.0 - uStill), y = position.y, k = y * uH; vec3 c = vec3((sin(k * 1.9 - t * 1.1 + uS) * 0.2 + sin(k * 0.8 - t * 0.6 + uS * 2.0) * 0.32) * y * 1.4 + uWind.y * y * y * uH * 0.45, k, cos(k * 1.4 - t * 0.9 + uS) * 0.1 * y); vec4 m = modelViewMatrix * vec4(c, 1.0); m.x += position.x * uW * (0.55 + y * 1.6); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform sampler2D uGrain; uniform vec3 uCol; uniform float uTime, uP, uS; varying vec2 vU; void main() { float x = abs(vU.x * 2.0 - 1.0), g = texture2D(uGrain, vec2(vU.x * 0.2 + uS, vU.y * 1.3 - uTime * 0.05)).r; float a = smoothstep(1.0, 0.2, x) * smoothstep(0.3, 0.62, g + (1.0 - x) * 0.25) * smoothstep(0.0, 0.08, vU.y) * smoothstep(1.0, 0.45, vU.y); gl_FragColor = vec4(uCol * a * 0.75 * uP, a * 0.18 * uP); }' }, PREMUL)));
    this.mesh.renderOrder = 11; this.mesh.frustumCulled = false; this.group = new Group(); this.group.add(this.mesh); if (o.at) this.group.position.copy(o.at);
  }
}

// ── a soft halo that always faces the camera (lamps, candles, bundles) ──
export class Halo {
  constructor(o) { this.k = { value: o.power === undefined ? 1 : o.power }; this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial(Object.assign({ uniforms: { uCol: { value: new Color(o.color || '#ffb84a') }, uK: this.k, uR: { value: o.r || 1 } }, vertexShader: 'uniform float uR; varying vec2 vU; void main() { vU = position.xy; vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); m.xy += position.xy * uR; gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform vec3 uCol; uniform float uK; varying vec2 vU; void main() { float r = length(vU); float a = pow(max(0.0, 1.0 - r), 2.4) * uK; gl_FragColor = vec4(uCol * a, 0.0); }' }, PREMUL))); this.mesh.renderOrder = 13; this.group = new Group(); this.group.add(this.mesh); if (o.at) this.group.position.copy(o.at); }
}
export { Vector3, Color };
