// Magic cats — moonlight that can be poured. The yellow-green chalk moon of Inese's picture, the clouds of wool that hide it, the broad
// soft beam it sends down, and the saucers that fill under it. The beam is real light: a spot with its own shadows, seen through
// a slowly turning picture of ripples (`cookie`), so that everything it falls on looks like the bottom of a bowl of milk. The
// lawn keeps a little of what falls on it (`wet`, a coarse map of light that fades slowly): sweeping the beam paints the grass.
//
//   moon.aim(shot, x, y, r, sec)   hangs the moon at a place of the picture (fractions of the screen, as that camera shot will show it)
//   beam.at.copy(p); beam.on = 1   where the light falls and whether it does
//   beam.pour(dish)                the light gathers into a stream and runs into that saucer (null: it stops)
//   dish.fill = 0 … 1

import {
  Group, Mesh, BufferGeometry, InstancedBufferGeometry, InstancedBufferAttribute, Float32BufferAttribute, PlaneGeometry, CircleGeometry, LatheGeometry, ShaderMaterial, DataTexture, RedFormat,
  UnsignedByteType, LinearFilter, SpotLight, WebGLRenderTarget, Scene, OrthographicCamera, Vector2, Vector3, Vector4, Color, Sphere, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, NoBlending, DoubleSide
} from '../../vendor/three.min.js';
import { U, paper } from '../engine/shade.js';
import { Director } from '../engine/director.js';
import { Halo } from '../world/fx.js';
import { rng, TAU, lerp, clamp, clamp01, smooth, ease } from '../util.js';

const PRE = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }, FAR = 240;
const quads = (n) => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; g.boundingSphere = new Sphere(new Vector3(), 1e6); return g; };
const strip = (n) => { const p = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push(-1, t, 0, 1, t, 0); uv.push(0, t, 1, t); if (i < n) { const c = i * 2; ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new Sphere(new Vector3(), 1e6); return g; };
const free = (m, o) => { m.frustumCulled = false; m.renderOrder = o; return m; };
// lines of light as on the bottom of a pool: where two drifting cloths of noise cross
const RIPPLES = 'float mmRip(vec2 p, float t) { float w = texture2D(uGrain, p * 0.31 + t * 0.011).g; float a = texture2D(uGrain, p * 0.62 + vec2(t * 0.021, -t * 0.013) + w * 0.22).g, b = texture2D(uGrain, p * 0.47 - vec2(t * 0.017, t * 0.019) + 0.41 - w * 0.17).g; return pow(1.0 - min(1.0, abs(a - b) * 4.2), 4.0); }';

// ── the moon ──
export class Moon {
  constructor(show) {
    this.show = show; this.group = new Group(); this.dir = new Vector3(-0.42, 0.4, -0.8).normalize(); this.r = 0.16; this.k = 1; this.beat = 0; this.go = null; this.cover = 0; this.u = { uGrain: U.uGrain, uTime: U.uTime, uK: { value: 1 }, uA: { value: 1 }, uCover: { value: 0 } };
    this.disc = free(new Mesh(new PlaneGeometry(10, 10), new ShaderMaterial(Object.assign({ uniforms: this.u, vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vU; uniform sampler2D uGrain; uniform float uK, uA, uTime, uCover;
        void main() { float r = length(vU), a = atan(vU.y, vU.x), wob = (texture2D(uGrain, vec2(a * 0.31, 0.2)).g - 0.5) * 0.07;
          float disc = smoothstep(1.09 + wob, 0.9 + wob, r), blot = texture2D(uGrain, vU * 0.17 + 0.21).g * 0.6 + texture2D(uGrain, vU * 0.52 + 0.1).g * 0.4, chalk = texture2D(uGrain, vU * 0.42).r, tooth = texture2D(uGrain, vU * 0.9).a;
          vec3 c = mix(vec3(1.0, 1.0, 0.95), vec3(0.94, 1.0, 0.62), smoothstep(0.3, 0.86, r)); c = mix(c, vec3(0.56, 0.86, 0.2), smoothstep(0.76, 1.03, r) * 0.95);
          c *= (1.42 - 0.26 * smoothstep(0.44, 0.7, blot)) * (1.0 - 0.3 * smoothstep(0.62, 1.0, r)) * (0.86 + 0.28 * chalk) * (0.97 + 0.06 * tooth);
          float h = exp(-max(r - 0.95, 0.0) * 1.15) * 0.42 + exp(-max(r - 0.97, 0.0) * 5.0) * 0.55; h *= smoothstep(5.0, 2.4, r) * (0.82 + 0.36 * texture2D(uGrain, vU * 0.21 + 0.6).g);
          vec3 halo = mix(vec3(0.42, 0.62, 1.0), vec3(0.8, 1.0, 0.5), exp(-max(r - 0.95, 0.0) * 2.4));
          gl_FragColor = vec4(c * disc * uK + halo * h * (1.0 - disc) * uK * (1.0 - 0.55 * uCover), disc) * uA; }` }, PRE))), -97); this.group.add(this.disc);
    this.wool = new Wool(this); this.group.add(this.wool.mesh); this._f = new Vector3();
  }
  // where on the screen (x, y from the upper left corner, r: radius, all as fractions of the height) it will hang when the camera takes shot s
  aim(s, x, y, r, sec) {
    const C = this.show.cam, P = this.probe || (this.probe = new Director()); P.still = true; P.safe = C.safe; P.resize(C.vw, C.vh); P.cut(s); P.update(0);
    const d = new Vector3(x * C.vh / C.vw * 2 - 1, 1 - y * 2, 0.5).unproject(P.cam).sub(P.cam.position).normalize(); if (sec) this.go = { t: 0, sec, a: this.dir.clone(), b: d, r0: this.r, r1: r }; else { this.go = null; this.dir.copy(d); this.r = r; } return this;
  }
  touch() { this.beat = 1; }
  // its middle on the screen and its radius, in css pixels
  spot(out) { const C = this.show.cam, o = C.project(this.group.position, out); o.r = this.r * C.vh; return o; }
  update(dt) {
    const g = this.go, c = this.show.cam.cam; if (g) { g.t = Math.min(1, g.t + dt / g.sec); const e = ease.inOutSine(g.t); this.dir.lerpVectors(g.a, g.b, e).normalize(); this.r = lerp(g.r0, g.r1, e); if (g.t >= 1) this.go = null; }
    this.beat *= Math.exp(-dt * 2.2); this.u.uK.value = this.k * (1 + this.beat * 0.5); this.group.position.copy(c.position).addScaledVector(this.dir, FAR); this.group.quaternion.copy(c.quaternion); c.getWorldDirection(this._f); const z = FAR * this.dir.dot(this._f); this.group.visible = z > 1 && this.u.uA.value > 0.01; this.group.scale.setScalar(2 * Math.tan(c.fov * Math.PI / 360) * Math.max(1, z) * this.r * (1 + this.beat * 0.04));
    this.wool.update(dt); this.cover = this.wool.cover; this.u.uCover.value = this.cover;
  }
}

// ── clouds of wool ── soft tufts on the moon's own plane (its radius is 1), lit from behind; a finger pushes them
const SIX = 6;
class Wool {
  constructor(moon) {
    this.moon = moon; const r = rng(37), A = [], B = [], per = 15; this.list = []; this.C = Array.from({ length: SIX }, () => new Vector4(0, 0, 1, 0)); this.cover = 0; this.puffs = [];
    // each cloud: small tufts round the rim, bigger ones over them towards the middle, flat below, heaped above; no two alike
    for (let i = 0; i < SIX; i++) { const L = [], lean = (r() - 0.5) * 0.5, wide = 0.9 + r() * 0.35, heap = 0.2 + r() * 0.25; for (let k = 0; k < per; k++) { const u = 1 - k / per, a = k * 2.39996 + i * 1.7 + r() * 0.7, q = Math.sqrt(u) * (0.8 + r() * 0.2), x = Math.cos(a) * q * wide + lean * Math.sin(a) * 0.4, y = Math.sin(a) * q * 0.46 + (Math.sin(a) > 0 ? heap * (1 - Math.abs(x)) : 0.05), s = lerp(0.56, 0.27, Math.pow(q, 1.6)) * (0.8 + r() * 0.45); L.push([x, y, s]); A.push(x, y, s, r() * 6.28); B.push(i, r() * 6.28, 0.35 + 0.65 * r(), smooth(clamp01((q - 0.45) / 0.45))); } this.puffs.push(L); }
    const g = quads(SIX * per); g.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(B), 4));
    this.mesh = free(new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: { uC: { value: this.C }, uGrain: U.uGrain, uTime: U.uTime, uStill: U.uStill, uLow: { value: new Color('#30458f') }, uMid: { value: new Color('#a9bdf8') } },
      vertexShader: `attribute vec4 aA, aB; uniform vec4 uC[${SIX}]; uniform float uTime, uStill; varying vec2 vP, vN, vO; varying vec4 vK; void main() { vec4 C = uC[int(aB.x + 0.5)]; float t = uTime * (1.0 - uStill); vN = position.xy * 1.12; vK = vec4(aB.y, C.w, aB.z, aB.w); vO = (aA.xy + vN * aA.z * 0.8) / vec2(1.25, 0.85);
        vP = C.xy + aA.xy * C.z * (1.0 + 0.03 * sin(t * 0.6 + aB.y)) + vN * aA.z * C.z * (1.0 + 0.03 * sin(t * 0.8 + aB.y * 2.0)); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D uGrain; uniform vec3 uLow, uMid; varying vec2 vP, vN, vO; varying vec4 vK; void main() { float r = length(vN), a = atan(vN.y, vN.x), s = vK.x; if (r > 1.12) discard;
        float fib = texture2D(uGrain, vec2(a * 0.9 + s, r * 0.22 + s)).r - 0.5, lump = texture2D(uGrain, vN * 0.13 + s * 0.31).g - 0.5, e = r + fib * 0.34 * smoothstep(0.45, 1.0, r) + lump * 0.26, al = smoothstep(1.02, 0.7, e) * vK.y; if (al < 0.004) discard;
        vec3 n = normalize(mix(normalize(vec3(vN, 0.35 + sqrt(max(0.0, 1.0 - r * r)))), normalize(vec3(vO, 0.5)), 0.5)); float curl = texture2D(uGrain, vN * 0.34 + s).r * 0.55 + texture2D(uGrain, vN.yx * 0.8 + s * 1.7).r * 0.45, up = 0.5 + 0.5 * dot(n, normalize(vec3(-0.15, 0.9, 0.45)));
        vec3 c = mix(uLow, uMid, clamp(up * 1.15 - 0.22 + (curl - 0.5) * 0.8 - 0.3 * smoothstep(0.5, 1.0, r), 0.0, 1.0)) * (0.86 + 0.28 * vK.z); float d = length(vP), near = exp(-max(d - 0.75, 0.0) * 1.0), side = clamp(dot(n.xy, -vP / max(d, 0.15)), 0.0, 1.0);
        c += vec3(1.0, 1.0, 0.74) * near * (side * 0.5 * (0.35 + 0.65 * vK.w) + smoothstep(0.6, 1.0, e) * 0.75 * vK.w + 0.05); gl_FragColor = vec4(c * al, al); }` }, PRE))), -96);
    this._s = {}; this.pts = []; for (let i = 0; i < 24; i++) { const q = Math.sqrt((i + 0.5) / 24) * 0.95, a = i * 2.39996; this.pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
  }
  // n clouds before the moon (at once, or drifting in from the side)
  gather(n, drift) { const at = [[0.05, 0.42, 1.0], [-0.42, -0.32, 0.95], [0.5, -0.38, 0.9], [-0.1, -0.02, 0.8], [0.62, 0.3, 0.7], [-0.7, 0.24, 0.75]]; this.list = at.slice(0, n).map((q, i) => ({ x: drift ? q[0] - 5.4 - i * 0.9 : q[0], y: q[1] + (drift ? 0.2 : 0), hx: q[0], hy: q[1], s: q[2], vx: 0, vy: 0, a: 1, gone: false, come: !!drift })); return this; }
  get left() { let n = 0; for (const c of this.list) if (!c.gone) n++; return n; }
  // the finger at (x, y) px moved by (dx, dy): whatever wool is under it goes along
  push(p, dx, dy) { const m = this.moon.spot(this._s), x = (p.x - m.x) / m.r, y = -(p.y - m.y) / m.r, ux = dx / m.r, uy = -dy / m.r; let hit = 0; for (const c of this.list) { const d = Math.hypot((x - c.x) / 1.35, (y - c.y) / 0.95) / c.s; if (d < 1.25) { const k = (1 - smooth(clamp01((d - 0.5) / 0.75))) * 1.0; c.vx += ux * 7.5 * k; c.vy += uy * 7.5 * k; c.x += ux * 0.5 * k; c.y += uy * 0.5 * k; c.come = false; hit = Math.max(hit, k); } } return hit; }
  // a finger that rests there is warm: the wool draws back from it, slowly, to the side it is on already
  warm(p, dt) { const m = this.moon.spot(this._s), x = (p.x - m.x) / m.r, y = -(p.y - m.y) / m.r; let hit = 0; for (const c of this.list) { const dx = c.x - x + c.hx * 0.35, dy = c.y - y + c.hy * 0.35, d = Math.hypot(dx, dy) || 1e-3, k = 1 - smooth(clamp01((d - 0.9) / 1.3)); if (k <= 0) continue; c.come = false; c.vx += dx / d * k * dt * 2.9; c.vy += dy / d * k * dt * 1.9; hit = Math.max(hit, k); } return hit; }
  // one puff of wind for the cloud nearest to the middle (space key, self-play)
  blow() { let b = null; for (const c of this.list) if (!c.gone && (!b || Math.hypot(c.x, c.y) < Math.hypot(b.x, b.y))) b = c; if (b) { const s = b.hx < 0 ? -1 : 1; b.come = false; b.vx += s * 3.1; b.vy += (b.hy > 0 ? 0.8 : -0.5); } return b; }
  update(dt) {
    let i = 0; for (const c of this.list) {
      const d = Math.hypot(c.x, c.y); if (c.come) { c.x += (c.hx - c.x) * (1 - Math.exp(-dt * 0.75)); c.y += (c.hy - c.y) * (1 - Math.exp(-dt * 0.75)); if (Math.hypot(c.hx - c.x, c.hy - c.y) < 0.05) c.come = false; }
      const f = Math.exp(-dt * 1.7); c.vx *= f; c.vy *= f; c.x += c.vx * dt; c.y += c.vy * dt; if (!c.come && d > 1.55 + c.s * 0.5) { if (!c.gone) { c.gone = true; if (this.onGone) this.onGone(c); } c.vx += (c.x / d) * dt * 0.9; c.vy += (c.y / d) * dt * 0.16; } if (c.gone && d > 3.2) c.a = Math.max(0, c.a - dt * 0.35);
      this.C[i++].set(c.x, c.y, c.s, c.a); }
    for (; i < SIX; i++) this.C[i].w = 0; let n = 0; for (const q of this.pts) { let hid = 0; for (let k = 0; k < this.list.length && !hid; k++) { const c = this.list[k]; if (c.a < 0.3) continue; for (const f of this.puffs[k]) if (Math.hypot(q[0] - c.x - f[0] * c.s, q[1] - c.y - f[1] * c.s) < f[2] * c.s * 1.02) { hid = 1; break; } } n += hid; } this.cover = n / this.pts.length; this.mesh.visible = this.list.length > 0;
  }
}

// ── the beam ──
const V = new Vector3(), W = new Vector3(), D = new Vector3(), Q = new Vector3();
export class Moonbeam {
  // o: {show, moon, box: [x0, z0, x1, z1] the piece of lawn that keeps light}
  constructor(o) {
    const sh = this.show = o.show, hi = sh.tier.name === 'high'; this.moon = o.moon; this.group = new Group(); this.at = new Vector3(0, 0, 2); this.r = 1.15; this.on = 0; this.k = 0; this.S = new Vector3(); this.wall = 0; this.full = 0;
    const u = this.u = { uGrain: U.uGrain, uTime: U.uTime, uStill: U.uStill, uS: { value: this.S }, uT: { value: new Vector3() }, uW: { value: new Vector2(1, 1) }, uP: { value: 0 }, uLen: { value: 8 }, uV0: { value: 0.1 }, uX: { value: new Vector3() }, uY: { value: new Vector3() }, uG: { value: 0 } };
    // the band itself, always turned to the eye
    this.band = free(new Mesh(strip(12), new ShaderMaterial(Object.assign({ uniforms: u, side: DoubleSide,
      vertexShader: 'uniform vec3 uS, uT; uniform vec2 uW; varying vec2 vU; varying vec3 vP; void main() { float v = uv.y; vec3 d = normalize(uT - uS), c = mix(uS, uT + d * uW.y * 0.7, v), s = normalize(cross(d, cameraPosition - c)); vU = vec2(position.x, v); vP = c + s * position.x * mix(uW.x, uW.y, smoothstep(0.0, 1.0, v)) * 0.5; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
      fragmentShader: `uniform sampler2D uGrain; uniform float uTime, uP, uLen, uV0, uG; varying vec2 vU; varying vec3 vP;
        void main() { float x = vU.x, v = vU.y, L = v * uLen, ax = abs(x), body = smoothstep(1.0, 0.42, ax) * (1.0 - 0.18 * ax), core = smoothstep(0.78, 0.08, ax);
          float w = texture2D(uGrain, vec2(x * 0.16 + 0.31, L * 0.035 - uTime * 0.012)).g, ray = texture2D(uGrain, vec2(x * 0.24 + w * 0.08 + uTime * 0.0021, L * 0.009)).g * 0.62 + texture2D(uGrain, vec2(x * 0.72 + 0.4 - uTime * 0.0013, L * 0.014)).g * 0.38;
          float silk = texture2D(uGrain, vec2(x * 0.36 + w * 0.55, L * 0.075 - uTime * 0.045)).g, chalk = texture2D(uGrain, vec2(x * 0.62, L * 0.15)).r;
          float k = (0.72 + 0.42 * smoothstep(0.34, 0.68, ray)) * (0.84 + 0.46 * smoothstep(0.44, 0.7, silk)) * (0.82 + 0.36 * chalk);
          float a = smoothstep(uV0 * 0.5, uV0 * 1.12, v) * mix(0.7, 1.0, smoothstep(0.0, 0.8, v)) * smoothstep(uG - 0.05, uG + 0.7, vP.y);
          vec3 c = mix(vec3(0.05, 0.42, 1.0), vec3(0.42, 0.84, 1.0), smoothstep(0.1, 0.9, body)) * body * 0.5 + vec3(1.0, 1.0, 0.95) * core * 0.62; float q = a * k * uP;
          gl_FragColor = vec4(c * q, clamp((body * 0.3 + core * 0.22) * q, 0.0, 0.62)); }` }, PRE))), 12); this.group.add(this.band);
    // dust in it
    const n = Math.round((hi ? 120 : 64)), r = rng(8), g = quads(n), a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a.set([Math.sqrt(r()), r() * TAU, r(), 0.012 + r() * 0.03], i * 4); b.set([0.5 + r() * 1.1, r() * TAU, 0.6 + r() * 2.2, r()], i * 4); } g.setAttribute('aA', new InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new InstancedBufferAttribute(b, 4));
    this.motes = free(new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: u,
      vertexShader: 'attribute vec4 aA, aB; uniform vec3 uS, uT, uX, uY; uniform vec2 uW; uniform float uTime, uStill, uP, uV0; varying vec2 vU; varying float vA; void main() { float t = uTime * (1.0 - uStill), v = fract(aA.z + t * aA.w), a = aA.y + t * 0.12 * aB.x, rr = aA.x * mix(uW.x, uW.y, v) * 0.46; vec3 p = mix(uS, uT, v) + (uX * cos(a) + uY * sin(a)) * rr; vU = position.xy; vA = uP * smoothstep(uV0, uV0 + 0.2, v) * smoothstep(1.0, 0.86, v) * (0.12 + 0.88 * pow(0.5 + 0.5 * sin(uTime * aB.z + aB.y), 3.0)); vec4 m = viewMatrix * vec4(p, 1.0); m.xy += position.xy * 0.034 * aB.x; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vU; varying float vA; void main() { float r = length(vU), a = (exp(-r * r * 9.0) * 1.5 + exp(-r * 4.0) * 0.3) * smoothstep(1.0, 0.7, r) * vA; gl_FragColor = vec4(vec3(1.0, 1.0, 0.86) * a, 0.0); }' }, PRE))), 13); this.group.add(this.motes);
    // the stream it gathers into over a saucer: wide and faint above, a thread of thick milk below
    this.su = { uGrain: U.uGrain, uTime: U.uTime, uA: { value: new Vector3() }, uB: { value: new Vector3() }, uC: { value: new Vector3() }, uHead: { value: 0 }, uTail: { value: 0 }, uS: { value: 1 } };
    this.stream = free(new Mesh(strip(30), new ShaderMaterial(Object.assign({ uniforms: this.su, side: DoubleSide,
      vertexShader: 'uniform vec3 uA, uB, uC; uniform float uTime, uS; varying vec2 vU; void main() { float v = uv.y, w = 1.0 - v; vec3 p = uA * w * w + uB * 2.0 * w * v + uC * v * v, t = normalize((uB - uA) * w + (uC - uB) * v), s = normalize(cross(t, cameraPosition - p)); float r = mix(0.78, 0.098, pow(v, 0.46)) * (1.0 + 0.15 * sin(v * 15.0 - uTime * 9.0) * v) + 0.09 * smoothstep(0.93, 1.0, v); p += s * (position.x * r + sin(v * 5.0 - uTime * 2.3) * 0.028 * v * w * 4.0) * uS; vU = vec2(position.x, v); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: `uniform sampler2D uGrain; uniform float uTime, uHead, uTail; varying vec2 vU; void main() { float x = vU.x, v = vU.y; if (v > uHead || v < uTail) discard; float e = pow(max(0.0, 1.0 - x * x), 0.9), y = pow(v, 0.7) * 9.0 - uTime * 4.2, s = 0.0;
        for (int i = 0; i < 3; i++) { float q = (x - sin(y * 0.8 + float(i) * 2.1) * 0.5) * (2.6 + float(i) * 0.7); s += exp(-q * q) * (0.6 - 0.12 * float(i)); }
        float n = texture2D(uGrain, vec2(x * 0.22 + 0.5, v * 0.9 - uTime * 0.55)).g, a = e * smoothstep(0.0, 0.5, v) * mix(0.3, 1.0, v * v) * smoothstep(0.0, 0.05, uHead - v) * smoothstep(0.0, 0.12, v - uTail + 0.12 * step(uTail, 0.001));
        vec3 c = mix(vec3(0.42, 0.74, 1.0), vec3(1.0, 1.0, 0.93), clamp(s * 0.9 + n * 0.5 - 0.1, 0.0, 1.0)); gl_FragColor = vec4(c * a * (0.8 + s * 0.9) * 1.35, a * 0.82); }` }, PRE))), 16); this.stream.visible = false; this.group.add(this.stream);
    // the light: a spot, looked at through a dish of ripples
    this.cookie = new WebGLRenderTarget(128, 128, { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false }); const tri = new BufferGeometry(); tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.cs = new Scene(); this.cc = new OrthographicCamera(-1, 1, 1, -1, 0, 1); this.cu = { uGrain: U.uGrain, uT: { value: 0 }, uK: { value: 1 } };
    const cm = new Mesh(tri, new ShaderMaterial({ uniforms: this.cu, depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D uGrain; uniform float uT, uK; varying vec2 vU; ${RIPPLES} void main() { float r = length(vU), a = atan(vU.y, vU.x), wob = (texture2D(uGrain, vec2(cos(a), sin(a)) * 0.21 + uT * 0.006).g - 0.5) * 0.42; float e = smoothstep(0.98, 0.3, r + wob), c = mmRip(vU * 0.62, uT * 1.7) + 0.6 * mmRip(vU.yx * 0.95 + 0.3, uT * 2.1); vec3 l = mix(vec3(0.42, 0.68, 1.0), vec3(1.0, 1.0, 0.92), smoothstep(0.05, 0.9, e)) * e * (0.3 + 0.95 * c); gl_FragColor = vec4(clamp(l, 0.0, 1.0), 1.0); }` })); cm.frustumCulled = false; this.cs.add(cm);
    const l = this.light = new SpotLight(0xffffff, 0, 0, 0.1, 0.25, 0); l.castShadow = true; l.map = this.cookie.texture; const s = l.shadow; s.mapSize.set(hi ? 1024 : 512, hi ? 1024 : 512); s.bias = -0.0012; s.normalBias = 0.03; s.radius = 3; s.camera.near = 2; s.camera.far = 34; s.autoUpdate = false; this.group.add(l, l.target); this.bright = 24;
    // the light the lawn keeps
    const B = this.box = o.box, nx = this.nx = 72, nz = this.nz = 40; this.wet = new Float32Array(nx * nz); this.px = new Uint8Array(nx * nz); this.tex = new DataTexture(this.px, nx, nz, RedFormat, UnsignedByteType); this.tex.minFilter = this.tex.magFilter = LinearFilter; this.tex.needsUpdate = true; this.uWet = { value: this.tex }; this.uBox = { value: new Vector4(B[0], B[1], 1 / (B[2] - B[0]), 1 / (B[3] - B[1])) };
    this.keeps = []; this.waves = []; this.into = null; this.dir = new Vector3(0, -1, 0); this.ct = 0;
  }
  // a thing lying on the lawn takes up the light that is left there: grass brightens towards its tips
  drink(m, blade) {
    const f = m.onBeforeCompile, k = m.customProgramCacheKey, key = (blade ? 'wetb' : 'wet'); m.customProgramCacheKey = () => k.call(m) + key;
    m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.uniforms.uWet = this.uWet; s.uniforms.uWetBox = this.uBox; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uWet; uniform vec4 uWetBox;').replace('#include <opaque_fragment>', `{ vec2 wq = (vWPos.xz - uWetBox.xy) * uWetBox.zw; float wi = texture2D(uWet, wq).r * step(0.0, wq.x) * step(wq.x, 1.0) * step(0.0, wq.y) * step(wq.y, 1.0); ${blade ? 'float wt = smoothstep(0.1, 1.0, vOPos.y); outgoingLight += (diffuseColor.rgb * vec3(1.0, 1.9, 2.2) * (0.4 + 1.1 * wt) + vec3(0.36, 0.72, 0.9) * wt * wt * wi * 0.8) * wi;' : 'outgoingLight += (diffuseColor.rgb * vec3(1.1, 1.8, 2.1) + vec3(0.015, 0.05, 0.075)) * wi;'} }\n#include <opaque_fragment>`); }; return m;
  }
  // a saucer (or anything else) that goes on shining where it stands: {pos, k, r}
  keep(q) { this.keeps.push(q); return q; }
  // a ring of light that runs out through the grass
  wave(p, o) { this.waves.push(Object.assign({ x: p.x, z: p.z, t: 0, speed: 2.6, life: 1.5, a: 0.9, w: 0.34 }, o || {})); }
  pour(d) { if (d === this.into) return; if (d) { this.into = d; this.su.uHead.value = 0; this.su.uTail.value = 0; } else if (this.into) { this.last = this.into; this.into = null; } }
  get running() { return this.into ? smooth(clamp01((this.su.uHead.value - 0.7) / 0.3)) : 0; }

  update(dt) {
    const c = this.show.cam.cam, m = this.moon, u = this.u, T = u.uT.value; this.k += (this.on - this.k) * (1 - Math.exp(-dt * 3.4)); const p = u.uP.value = this.k * Math.pow(1 - m.cover, 1.4) * (1 + m.beat * 0.25);
    T.copy(this.at); u.uG.value = this.wall ? -9 : T.y;
    // it leaves from where the moon stands in the picture, but close by, in front of the house: light that comes over the viewer's left shoulder
    D.copy(m.dir); const zS = this.wall ? 3.1 : Math.max(1.3, T.z - 1.7), t = (zS - c.position.z) / Math.min(-0.05, D.z); this.S.copy(c.position).addScaledVector(D, Math.max(2, t)); V.copy(T).sub(this.S); const len = V.length(), rad = m.r * 2 * Math.tan(c.fov * Math.PI / 360) * Math.max(2, t) * 0.96; V.divideScalar(len);
    u.uLen.value = len; u.uW.value.set(rad * 1.95, this.r * 2.5); u.uV0.value = clamp(rad / len * 0.95, 0.02, 0.5); W.set(0, 0, 1); u.uX.value.crossVectors(V, W).normalize(); u.uY.value.crossVectors(V, u.uX.value).normalize(); this.band.visible = this.motes.visible = p > 0.01; this.dir.copy(V);
    const l = this.light; l.position.copy(T).addScaledVector(V, -15); l.target.position.copy(T); l.target.updateMatrixWorld(); l.angle = Math.atan(this.r * 1.35 / 15); l.intensity = this.bright * p; l.shadow.autoUpdate = p > 0.02 && !this.noShadow; l.shadow.camera.up.set(0, 1, 0);
    this.ct += dt; if (p > 0.01 && this.ct > 0.028) { this.cu.uT.value += this.ct; this.ct = 0; const gl = this.show.stage.gl, was = gl.getRenderTarget(); gl.setRenderTarget(this.cookie); gl.render(this.cs, this.cc); gl.setRenderTarget(was); }
    // the stream
    const q = this.su, on = this.into || this.last; if (on) { const h = on.pos3(Q); q.uS.value = clamp(c.position.distanceTo(h) / 8.5, 1, 2); q.uC.value.copy(h); q.uA.value.copy(h).addScaledVector(V, -3.6); q.uB.value.copy(h).addScaledVector(V, -1.25); q.uB.value.y += 0.55; q.uHead.value = Math.min(1.06, q.uHead.value + dt * 2.6); if (!this.into) { q.uTail.value += dt * 4; if (q.uTail.value > 1) this.last = null; } } this.stream.visible = !!on && p > 0.02;
    this._soak(dt, p);
  }
  _soak(dt, p) {
    const N = this.nx, M = this.nz, B = this.box, w = this.wet, px = this.px, dx = (B[2] - B[0]) / N, dz = (B[3] - B[1]) / M, f = Math.exp(-dt * 0.27), T = this.u.uT.value, R = this.r, on = p > 0.02 && !this.wall ? p : 0, K = this.keeps.filter((q) => q.k > 0.01 && !q.off); for (const q of this.waves) q.t += dt; this.waves = this.waves.filter((q) => q.t < q.life);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const n = j * N + i, x = B[0] + (i + 0.5) * dx, z = B[1] + (j + 0.5) * dz; let v = w[n] * f; if (on) { const d = Math.hypot(x - T.x, z - T.z) / R; if (d < 1.4) v = Math.max(v, on * 0.68 * (1 - smooth(d / 1.4))); } w[n] = v; for (const q of K) { const d2 = ((x - q.pos.x) * (x - q.pos.x) + (z - q.pos.z) * (z - q.pos.z)) / (q.r * q.r); if (d2 < 4) v += q.k * 0.85 * Math.exp(-d2 * 1.7); } for (const q of this.waves) { const d = (Math.hypot(x - q.x, z - q.z) - q.t * q.speed) / q.w; if (d > -2.4 && d < 2.4) v += q.a * Math.exp(-d * d) * (1 - q.t / q.life); } px[n] = v >= 1 ? 255 : v * 255; }
    this.tex.needsUpdate = true;
  }
  dispose() { this.cookie.dispose(); this.tex.dispose(); if (this.light.shadow.map) this.light.shadow.map.dispose(); }
}

// ── rings of chalk light that lie where something is wanted ── at: functions → world point
export class Rings {
  constructor(at) {
    this.at = at; const n = this.n = at.length, g = quads(n); g.setAttribute('aI', new InstancedBufferAttribute(new Float32Array(at.map((_, i) => i)), 1)); this.c = at.map(() => new Vector4(0, 0, 0, 0)); this.want = at.map(() => 0); this.pop = at.map(() => 0);
    this.group = new Group(); this.mesh = free(new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: { uC: { value: this.c }, uGrain: U.uGrain, uTime: U.uTime }, side: DoubleSide,
      vertexShader: `attribute float aI; uniform vec4 uC[${n}]; varying vec2 vU; varying float vA; void main() { vec4 c = uC[int(aI + 0.5)]; vU = position.xy; vA = c.w; vec4 m = viewMatrix * vec4(c.xyz + vec3(position.x, 0.0, -position.y) * 0.62, 1.0); m.z += 0.06; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform sampler2D uGrain; uniform float uTime; varying vec2 vU; varying float vA; void main() { if (vA < 0.004) discard; float r = length(vU), a = atan(vU.y, vU.x), p = 0.5 + 0.5 * sin(uTime * 2.6), w = (texture2D(uGrain, vec2(a * 0.32, 0.3)).g - 0.5) * 0.09, q = r + w - 0.05 * p;
        float ring = smoothstep(0.075, 0.0, abs(q - 0.7)) * smoothstep(0.2, 0.6, texture2D(uGrain, vec2(a * 0.9 + uTime * 0.03, r * 1.6)).b + 0.2), in2 = smoothstep(0.05, 0.0, abs(q - 0.5)) * 0.45, glow = pow(max(0.0, 1.0 - r), 1.6) * 0.3; gl_FragColor = vec4((vec3(0.86, 0.95, 1.0) * (ring * 1.25 + in2) + vec3(0.42, 0.66, 1.0) * glow) * vA, 0.0); }` }, PRE))), 4); this.group.add(this.mesh);
  }
  show(k) { this.want.fill(k); } close(i) { this.want[i] = 0; this.pop[i] = 1; }
  update(dt) { let any = false; for (let i = 0; i < this.n; i++) { const c = this.c[i], p = this.at[i](V); this.pop[i] *= Math.exp(-dt * 4); c.set(p.x, p.y + 0.012, p.z, c.w + (this.want[i] - c.w) * (1 - Math.exp(-dt * 3.5)) + this.pop[i] * dt * 6); if (c.w > 0.01) any = true; } this.mesh.visible = any; }
}

// ── a saucer ── white, with a thin blue line, and milk that knows whether it is being poured, carried or drunk
// (the line is painted on rings of its own that lie exactly on their neighbours: a colour that changes within a sliver would sparkle)
export class Dish {
  constructor(o) {
    o = o || {}; const s = this.s = o.size || 1, P = [[0, 0.014], [0.12, 0.014], [0.135, 0], [0.165, 0.003], [0.262, 0.053], [0.286, 0.076], [0.286, 0.076], [0.295, 0.086], [0.295, 0.086], [0.309, 0.104], [0.311, 0.112], [0.306, 0.116], [0.299, 0.113], [0.292, 0.106], [0.292, 0.106], [0.283, 0.096], [0.283, 0.096], [0.252, 0.068], [0.155, 0.027], [0, 0.022]], n = 40, g = new LatheGeometry(P.map((p) => new Vector2(p[0] * s, p[1] * s)), n), base = new Color(o.color || '#fdfcf8'), line = new Color(o.line || '#4d86e0'), C = new Float32Array((n + 1) * P.length * 3);
    for (let i = 0; i <= n; i++) for (let j = 0; j < P.length; j++) { const c = j === 6 || j === 7 || j === 14 || j === 15 ? line : base, k = (i * P.length + j) * 3; C[k] = c.r; C[k + 1] = c.g; C[k + 2] = c.b; } g.setAttribute('color', new Float32BufferAttribute(C, 3));
    this.group = new Group(); this.pos = this.group.position; if (o.at) this.pos.copy(o.at); this.body = new Group(); this.group.add(this.body); this.china = new Mesh(g, paper({ vertexColors: true, grain: 0.18, wrap: 0.42, rim: 0.9, side: DoubleSide, thin: 0.25 })); this.china.castShadow = this.china.receiveShadow = true; this.body.add(this.china);
    this.u = { uGrain: U.uGrain, uTime: U.uTime, uG: { value: 0 }, uPour: { value: 0 }, uMoon: { value: 0 }, uSeed: { value: (o.seed || 1) * 1.7 }, uTouch: { value: 0 } };
    this.milk = new Mesh(new CircleGeometry(1, 40), new ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uGrain; uniform float uTime, uG, uPour, uMoon, uSeed, uTouch; varying vec2 vU; ${RIPPLES}
        void main() { float r = length(vU), a = atan(vU.y, vU.x), t = uTime; vec2 q = mat2(cos(r * 1.4 - t * 0.35), -sin(r * 1.4 - t * 0.35), sin(r * 1.4 - t * 0.35), cos(r * 1.4 - t * 0.35)) * vU;
          float c = mmRip(q * 0.55 + uSeed, t * (1.2 + uPour * 2.0)), ring = sin(r * 21.0 - t * 15.0) * exp(-r * 2.2) * uPour + sin(r * 26.0 - t * 12.0) * exp(-r * 3.0) * uTouch, rim = smoothstep(0.8, 1.0, r);
          vec3 m = mix(vec3(0.66, 0.84, 1.0), vec3(1.0, 1.0, 0.95), clamp(0.45 + 0.5 * c + ring * 0.4 + 0.35 * (1.0 - r), 0.0, 1.0)); m *= 0.62 + 0.34 * c + 0.3 * ring + 0.26 * rim + uPour * 0.5 * exp(-r * 3.5);
          vec2 mp = vU - vec2(-0.26, 0.24) + vec2(sin(vU.y * 9.0 + t * 1.6), cos(vU.x * 8.0 + t * 1.3)) * 0.018; float md = smoothstep(0.33, 0.27, length(mp)) * uMoon; m = mix(m, vec3(0.99, 1.0, 0.56) * 1.25, md * 0.82); m += vec3(0.8, 1.0, 0.45) * exp(-length(mp) * 5.0) * uMoon * 0.18;
          gl_FragColor = vec4(m * (0.42 + 1.12 * uG), 1.0); }` })); this.milk.rotation.x = -Math.PI / 2; this.body.add(this.milk);
    this.halo = new Halo({ r: 0.95 * s, color: '#a9d0ff', power: 0 }); this.halo.group.position.y = 0.16 * s; this.halo.mesh.material.depthTest = !!o.indoors;       // (on the lawn the ground would cut it in half)
    this.group.add(this.halo.group); this.fill = 0; this.f = 0; this.glow = 1; this.shed = 0.75;      // (shed: how much of a real lamp it is; there are only two to four of them for everybody)
     this.pouring = 0; this.touch = 0; this.moon = 0; this.sl = { x: 0, z: 0, vx: 0, vz: 0 }; this._p = new Vector3().copy(this.pos); this._v = new Vector3(); this.k = 0; this.r = 0.9 * s; this.sky = o.sky || null; this.lamp = o.sky ? o.sky.lamp({ color: '#b9d6ff', power: o.power || 1.9, reach: 3.2, want: 0 }) : null;
  }
  // the middle of the milk, in the world
  pos3(out) { this.group.updateMatrixWorld(); return this.body.localToWorld((out || new Vector3()).set(0, this.milk.position.y, 0)); }
  slosh(x, z) { this.sl.vx += x; this.sl.vz += z; }
  update(dt) {
    this.f += (this.fill - this.f) * (1 - Math.exp(-dt * 7)); const f = clamp01(this.f), s = this.s, r = lerp(0.09, 0.283, Math.sqrt(f)) * s, S = this.sl, u = this.u; this.milk.visible = f > 0.012; this.milk.scale.set(r, r, r); this.milk.position.y = lerp(0.025, 0.09, f) * s;
    if (dt > 1e-4) { V.copy(this.pos).sub(this._p).divideScalar(dt); this._p.copy(this.pos); if (V.lengthSq() < 200) { const ax = clamp((V.x - this._v.x) / dt, -14, 14), az = clamp((V.z - this._v.z) / dt, -14, 14); S.vx += ax * dt * 0.5; S.vz += az * dt * 0.5; } this._v.copy(V); }
    S.vx += (-S.x * 120 - S.vx * 3.2) * dt; S.vz += (-S.z * 120 - S.vz * 3.2) * dt; S.x = clamp(S.x + S.vx * dt, -0.2, 0.2); S.z = clamp(S.z + S.vz * dt, -0.2, 0.2); this.milk.rotation.set(-Math.PI / 2 + S.z * 0.8, S.x * 0.8, 0);
    this.touch *= Math.exp(-dt * 2.6); u.uTouch.value = clamp01(this.touch + (Math.abs(S.vx) + Math.abs(S.vz)) * 0.12); u.uPour.value += (this.pouring - u.uPour.value) * (1 - Math.exp(-dt * 9)); this.moon += ((f > 0.93 && !this.pouring ? 1 : f > 0.5 ? this.moon : 0) - this.moon) * (1 - Math.exp(-dt * 2)); u.uMoon.value = this.moon; const k = this.k = f * this.glow; u.uG.value = this.glow * (0.5 + 0.5 * f); this.halo.k.value = 0.42 * k * (1 + 0.5 * u.uPour.value); if (this.lamp) { this.group.getWorldPosition(this.lamp.pos); this.lamp.pos.y += 0.34 * s; this.lamp.want = k * this.shed; }
  }
}
