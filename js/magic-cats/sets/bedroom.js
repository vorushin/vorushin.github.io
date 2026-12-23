// Magic cats — the child's room: the first place of the story and the last. An attic cut open like a doll's house: on the left Inese's window with
// the candle in its crayon rings, on the right the bed with the patchwork quilt, the papa on his chair, and the shelf whose books have
// nearly run out. Nearly all the light is the candle's own: a real lamp that throws real shadows. When it is lit, its rings run out
// over walls, floor and people and leave the room behind them (`reveal`).
//
//   group, candle (Candle), child (Doll in her bed), papa (Doll on his chair)
//   sill: where a cat sits, bed: her pillow (points in the world) · shot(name): how the camera looks at a part of the room
//   reveal(k)   0 only the night in the window … 1 the whole room        recline(k)  0 she sits up … 1 she lies down
//   hush(k)     0 awake … 1 everybody asleep, breathing together, the candle low
//   watch(p, who)   what the two of them look at: a point, a thing, 'other' (each other) or null; who: 'child' | 'papa' | both
//   walk(cat)   a Walker for a cat: sill, quilt, treetops · handOver(show, {cat, bundle, tale})   a cat gives her a tale · thread(show)   chalk light looks for Papa
//   books: the last three (bedroom-books.js); shelve(b, i) on the shelf, fetch(b, who) down to the bed, pile(b, i) read · across: the street (bedroom-street.js)
//   enter() / leave()   the hour and the lamps of the room, for a show that also has another world

import {
  Group, Mesh, BoxGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, BufferGeometry, Float32BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, SpotLight, ShaderMaterial,
  BackSide, Vector4, Matrix4, Quaternion, Euler, Color, CatmullRomCurve3, TubeGeometry, Sphere, mergeGeometries
} from '../../vendor/three.min.js';
import { paper, shadowTwin, U, DoubleSide } from '../engine/shade.js';
import { Pen, outline, rect, arch, hole, sheet, at, tint, EDGE } from '../world/kit.js';
import { Candle, solid } from '../world/props.js';
import { Smoke, Halo, Chalk } from '../world/fx.js';
import { Doll } from '../actors/doll.js';
import { Walker, Road, Perch } from '../actors/walker.js';
import { V, PREMUL, soft, ring, star, heart, crescent, spiral } from './bedroom-craft.js';
import { pictures } from './bedroom-pictures.js';
import { popups } from './bedroom-books.js';
import { Across } from './bedroom-street.js';
import { rng, TAU, lerp, clamp, clamp01, smooth, ease } from '../util.js';

const PHI = 0.84, EAVES = 3.95, PEAK = 6.0;                          // how far the window wall is turned towards us; how high the walls and the gable are
const CX = -0.55, CZ = -1.9, WR = 1.75, WL = 3.4, MR = 5.7, FRONT = 2.2;   // the corner; the window wall to the right and left of the window's middle; the right end; the open side
const WIN = { x0: -1.05, x1: 1.05, y0: 1.2, y1: 3.45 };              // the opening, in the window wall's own space
const BED = { x: 0.38, len: 2.4, z: -0.28, w: 1.16, top: 0.62, turn: 0.34 };          // in a space of its own (`cot`), which stands a little askew in the room
const FLAME = V(-0.44, WIN.y0 + 0.68, 0.18);                         // (there too)

// ── the light of the candle, running out over the room ── every material of the room gets this: dark outside the wave, crayon rings on its front, and
// the moon falling through the window onto whatever lies in its way
const WAVE = {
  pars: 'uniform vec4 uWave; uniform float uRings, uWT; uniform mat4 uWinM; uniform vec4 uMoonL;',
  end: `{ vec3 wp = vWPos; float wq = uWave.w - distance(wp, uWave.xyz) + (texture2D(uGrain, vec2(wp.x * 0.17 + wp.y * 0.1, wp.z * 0.17 - wp.y * 0.13)).g - 0.5) * 0.42 * min(1.0, uWave.w * 0.5);
    outgoingLight *= mix(vec3(0.05, 0.06, 0.13), vec3(1.0), smoothstep(0.0, 0.85, wq));
    if (uRings > 0.001) { float st = smoothstep(0.2, 0.62, texture2D(uGrain, vec2(wq * 0.62, (wp.x * 0.6 + wp.y - wp.z * 0.6) * 0.11)).b);
      vec3 rg = vec3(1.0, 0.42, 0.08) * smoothstep(0.1, 0.04, abs(wq - 0.12)) + vec3(1.0, 0.8, 0.14) * smoothstep(0.1, 0.03, abs(wq - 0.38)) + vec3(0.16, 0.42, 1.0) * smoothstep(0.08, 0.03, abs(wq - 0.62)) + vec3(1.0, 0.26, 0.24) * smoothstep(0.08, 0.03, abs(wq - 0.84));
      outgoingLight = mix(outgoingLight, rg * 1.15, clamp(max(rg.r, rg.b), 0.0, 1.0) * st * uRings); }
    vec3 lp = (uWinM * vec4(wp, 1.0)).xyz, ld = mat3(uWinM) * uMoonL.xyz; float mt = -lp.z / min(ld.z, -0.05);
    if (mt > 0.0 && uMoonL.w > 0.0) { vec2 hh = lp.xy + ld.xy * mt; float sf = 0.015 + 0.03 * mt, iw = smoothstep(-sf, sf, hh.x - (${WIN.x0.toFixed(2)})) * smoothstep(-sf, sf, ${WIN.x1.toFixed(2)} - hh.x) * smoothstep(-sf, sf, hh.y - ${WIN.y0.toFixed(2)}) * smoothstep(-sf, sf, ${WIN.y1.toFixed(2)} - hh.y);
      iw *= 0.35 + 0.65 * smoothstep(0.3, 0.6, texture2D(uGrain, hh * 0.14 + vec2(sin(uWT * 0.23) * 0.012, sin(uWT * 0.31) * 0.02)).g);
      outgoingLight += (diffuseColor.rgb * 0.85 + 0.1) * vec3(0.5, 0.64, 1.0) * iw * uMoonL.w * saturate(dot(normal, normalize((viewMatrix * vec4(uMoonL.xyz, 0.0)).xyz))); } }`
};
export function enchant(o, u) {
  o.traverse((m) => { if (m.isMesh) for (const q of [].concat(m.material)) { if (!q.isMeshLambertMaterial || q.userData.waved) continue; q.userData.waved = true; const was = q.onBeforeCompile, key = q.customProgramCacheKey();
    q.onBeforeCompile = (s) => {
      was(s); for (const k in u) s.uniforms[k] = u[k]; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WAVE.pars).replace('#include <opaque_fragment>', WAVE.end + '\n#include <opaque_fragment>');
    };
    q.customProgramCacheKey = () => key + 'wave'; } }); return o;
}

// ── her candle ── the rings of Inese's first picture: white paper and yellow crayon, broken strokes that go round and round, thin scalloped lines,
// dashed stitches, a spray of mustard outside. Like an animated film on paper it is drawn anew a few times a second.
export const AURA = {
  vertexShader: 'uniform float uR, uB, uS; varying vec2 vU; varying float vNear; void main() { vU = position.xy * uR; vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vNear = smoothstep(0.9, 2.1, -m.z / uS); m.xy += vU * uS + vec2(uB * 0.05, 0.0); vec4 p = projectionMatrix * m, q = projectionMatrix * vec4(m.xy, m.z + 0.42 * uS, 1.0); gl_Position = vec4(p.xy, q.z / q.w * p.w, p.w); }',
  fragmentShader: `uniform sampler2D uGrain; uniform float uTime, uK, uB, uR, uS, uStill; varying vec2 vU; varying float vNear;
    float band(float d, float w) { return smoothstep(w, w * 0.5, abs(d)); }
    void main() {
      float t = uTime * (1.0 - uStill), bo = floor(t * 5.0), k = uK * (1.0 + 0.018 * sin(t * 7.0) + 0.014 * sin(t * 11.3 + 1.0)); if (uK < 0.01) discard;
      if (vNear < 0.99 && texture2D(uGrain, vU * 0.9).a > vNear * 1.05) discard;       // whoever flies past it flies through loose crayon, not through a wall
      float r = length(vU) / max(0.1, k), A = atan(vU.y, vU.x) / 6.2831853; if (r > uR) discard;
      if (uS > 0.9 && ((abs(vU.x) < 0.118 && vU.y < -0.13 && vU.y > -0.68) || (abs(vU.x) < 0.3 && vU.y < -0.585 && vU.y > -0.7))) discard;       // the candle itself stands in front
      float w1 = texture2D(uGrain, vec2(A + 0.13, 0.31 + bo * 0.071)).g - 0.5, w2 = texture2D(uGrain, vec2(A * 2.0 + 0.57, 0.77 + bo * 0.113)).g - 0.5, q = r + w1 * 0.05, p = r + w2 * 0.045;
      float wax = smoothstep(0.16, 0.5, texture2D(uGrain, vec2(q * 1.05 + bo * 0.31, A * 2.0 + bo * 0.17)).b), wax2 = smoothstep(0.2, 0.55, texture2D(uGrain, vec2(p * 0.9 + bo * 0.23, A * 3.0 + 0.4)).b), blot = texture2D(uGrain, vec2(q * 0.7, A * 2.0 + bo * 0.05)).g, press = 0.62 + 0.5 * texture2D(uGrain, vec2(A * 2.0 + bo * 0.11, 0.6)).g;
      vec3 c = mix(vec3(0.86, 0.82, 0.64), vec3(0.93, 0.68, 0.08), clamp(smoothstep(0.4, 0.6, blot) * 0.75 + band(q - 0.44, 0.05) * 0.5 + band(q - 0.25, 0.05) * 0.4, 0.0, 0.92)); float a = smoothstep(0.55, 0.52, q);
      #define INK(col, cov) { float z = clamp(cov, 0.0, 1.0); c = mix(c, col, z); a = max(a, z); }
      float sc = 0.008 * sin(A * 6.2831853 * 34.0), dash = step(0.42, fract(A * 24.0 + bo * 0.3)), dash2 = step(0.45, fract(A * 17.0 - bo * 0.2));
      INK(vec3(0.98, 0.7, 0.06), band(p - 0.442, 0.03) * wax2 * 0.85)
      INK(vec3(0.95, 0.29, 0.015), band(q - 0.503, 0.038) * (0.62 + 0.38 * wax) * min(1.0, press * 1.15))
      INK(vec3(0.96, 0.4, 0.03), band(p - 0.392, 0.025) * (0.4 + 0.6 * wax) * press)
      INK(vec3(0.94, 0.36, 0.04), band(q + sc - 0.468, 0.0055)) INK(vec3(0.94, 0.4, 0.05), band(p + sc - 0.418, 0.005) * 0.85) INK(vec3(0.94, 0.36, 0.04), band(q - sc - 0.545, 0.005))
      INK(vec3(0.95, 0.58, 0.02), band(q - 0.356, 0.0085) * dash) INK(vec3(0.95, 0.58, 0.02), band(q - 0.268, 0.0085) * dash2)
      INK(vec3(0.03, 0.22, 0.82), band(q - 0.314, 0.026) * (0.45 + 0.55 * wax) * min(1.0, press * 1.1))
      INK(vec3(0.88, 0.06, 0.08), band(p - 0.218, 0.028) * (0.5 + 0.5 * wax2) * min(1.0, press * 1.1))
      INK(vec3(1.0, 0.76, 0.1), smoothstep(0.185, 0.15, p)) INK(vec3(0.98, 0.42, 0.05), band(q - 0.115, 0.018) * wax2)
      c += vec3(1.0, 0.86, 0.5) * 0.9 * smoothstep(0.17, 0.02, r);
      // the spray outside: dots of mustard, fewer and fewer, over a soft glow
      float sp = smoothstep(uR, 0.6, r) * smoothstep(0.535, 0.6, q), n = texture2D(uGrain, vU * 1.05 + bo * vec2(0.37, 0.19)).a, n2 = texture2D(uGrain, vU * 0.62 + bo * vec2(0.13, 0.41)).a, on = max(step(1.0 - pow(sp, 1.7) * 0.6, n), step(1.0 - pow(sp, 1.5) * 0.4, n2));
      if (q > 0.545) { c = mix(vec3(0.72, 0.46, 0.05), vec3(0.98, 0.76, 0.22), n); a = max(a, on * 0.85); } float live = smoothstep(0.0, 0.25, uK); a *= live; if (a < 0.3) discard; gl_FragColor = vec4(c * a, a); }`          // (what is left out stays blurred behind it: the lens looks at depth)
};
const COVER = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)));          // a shut book that shows us its cover
const FLAMELET = {
  vertexShader: 'uniform float uTime, uK, uB, uStill; varying vec2 vU; void main() { vU = position.xy; float t = position.y * 0.5 + 0.5, T = uTime * (1.0 - uStill); vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); m.x += position.x * 0.115 * (0.5 + 0.5 * uK) + (sin(T * 5.7 + t * 2.0) * 0.012 + sin(T * 9.1) * 0.007 + uB * 0.16) * t * t; m.y += (t * 0.34 - 0.045) * (0.3 + 0.7 * uK) * (1.0 + 0.05 * sin(T * 8.3)) * (1.0 - 0.3 * abs(uB)); m.z += 0.03; vec4 p = projectionMatrix * m, q = projectionMatrix * vec4(m.xy, m.z + 0.44, 1.0); gl_Position = vec4(p.xy, q.z / q.w * p.w, p.w); }',
  fragmentShader: `uniform float uK; varying vec2 vU; void main() { float t = clamp(vU.y * 0.5 + 0.5, 0.0, 1.0), w = 1.42 * pow(t, 0.55) * pow(1.0 - t, 0.85) + 0.001, d = abs(vU.x) / w, a = smoothstep(1.0, 0.86, d) * smoothstep(0.02, 0.15, uK);
      vec3 c = mix(vec3(1.0, 0.97, 0.72) * 1.9, vec3(1.0, 0.72, 0.1) * 1.5, smoothstep(0.25, 0.62, d + t * 0.28)); c = mix(c, vec3(1.0, 0.3, 0.06) * 1.25, smoothstep(0.68, 0.84, d)); c = mix(vec3(0.24, 0.36, 0.95), c, smoothstep(0.02, 0.16, t)); if (a < 0.3) discard; gl_FragColor = vec4(c * a, a); }`
};

// ── the night of her picture ── navy and violet, spattered with blue …
const NIGHT = {
  vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `varying vec3 vD; uniform sampler2D uGrain; uniform float uDawn; void main() { vec3 d = normalize(vD); vec2 u = vec2(atan(d.z, d.x), d.y * 1.15); float b = texture2D(uGrain, u * 0.42).g * 0.6 + texture2D(uGrain, u * 1.1 + 0.3).g * 0.4, e = smoothstep(0.36, 0.62, b);
    vec3 c = mix(vec3(0.0062, 0.0036, 0.036), vec3(0.0085, 0.012, 0.085), e); c += vec3(0.006, 0.016, 0.075) * smoothstep(0.5, -0.12, d.y);
    float s = texture2D(uGrain, u * 2.9).a, z = texture2D(uGrain, u * 4.7 + 0.37).a; c += vec3(0.018, 0.045, 0.3) * (smoothstep(0.66, 1.0, s) * (0.2 + 0.8 * e) + smoothstep(0.8, 1.0, z) * 0.7 * e) * 0.8; c -= c * 0.45 * smoothstep(0.25, 0.0, s);
    gl_FragColor = vec4(c, 1.0); }`
};
// … and flecks of dull gold; a few have flown over the window sill into the room
class Flecks {
  constructor(o) {
    const n = o.n, r = rng(o.seed || 5), g = new InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), B = o.box; g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < n; i++) {
      const big = r() < 0.05; a.set([lerp(B[0], B[3], r()), lerp(B[1], B[4], r()), lerp(B[2], B[5], r()), (big ? 1.9 : 0.4 + r() * 0.8) * (o.size || 0.05)], i * 4);
      b.set([r() * TAU, big ? 0.95 : 0.42 + r() * 0.4, big ? 0.9 : Math.pow(r(), 1.8) * 0.8, r() * 40], i * 4);
    }
    g.setAttribute('aA', new InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new InstancedBufferAttribute(b, 4)); g.instanceCount = n; g.boundingSphere = new Sphere(V(0, 0, 0), 1e6); this.amount = { value: 1 };
    this.group = new Group(); this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: { uTime: U.uTime, uStill: U.uStill, uGrain: U.uGrain, uAmt: this.amount, uFar: { value: o.far ? 1 : 0 } },
      vertexShader: 'attribute vec4 aA, aB; uniform float uTime, uStill, uFar; varying vec2 vU; varying vec3 vK; void main() { float t = uTime * (1.0 - uStill), c = cos(aB.x + t * 0.03), s = sin(aB.x + t * 0.03); vec3 p = aA.xyz + vec3(sin(t * 0.11 + aB.w) * 0.22, sin(t * 0.13 + aB.w * 1.7) * 0.16, cos(t * 0.09 + aB.w) * 0.14); vU = position.xy; vK = vec3(aB.z, aB.w, 0.72 + 0.28 * sin(t * (0.5 + aB.z) + aB.w)); vec4 m = modelViewMatrix * vec4(p, 1.0); vec2 q = position.xy * vec2(1.0, aB.y) * aA.w * mix(1.0, max(1.0, -m.z * 0.09), uFar); m.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform sampler2D uGrain; uniform float uAmt; varying vec2 vU; varying vec3 vK; void main() { float r = length(vU) + (texture2D(uGrain, vU * 0.09 + vK.y * 0.13).r - 0.5) * 0.9; float a = smoothstep(1.0, 0.62, r) * (0.55 + 0.45 * vK.x) * uAmt; if (a < 0.01) discard; vec3 c = mix(vec3(0.2, 0.13, 0.07), vec3(0.98, 0.6, 0.13), vK.x * vK.z) * (0.7 + 0.5 * vK.x); gl_FragColor = vec4(c * a, a * 0.85); }' }, PREMUL)));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = o.order || -50; this.group.add(this.mesh);
  }
}

// ── what is painted on the walls ──
function wallpaper(w, h, u, seed, more) {
  const p = new Pen(w, h, u, seed), r = rng(seed), base = '#efcb86'; p.fill(rect(0, 0, w, h), base);
  for (let i = 0; i < 30; i++) p.spray(r() * w, r() * h, 0.5 + r() * 0.9, r() < 0.5 ? '#f8dfa4' : '#dca75f', 0.34);
  p.hatch(rect(0, 0, w, h), '#fbe6b2', 0.22, 0.05, 1.45);
  const S = 0.46;
  for (let j = 0; j * S < h + S; j++) for (let i = 0; i * S < w + S; i++) {
    const x = (i + (j % 2) * 0.5) * S + (r() - 0.5) * 0.05, y = j * S * 0.9 + (r() - 0.5) * 0.05, k = (i * 2 + j * 3) % 5;
    if (k === 0) p.fill(star(x, y, 0.066, 5, r() * 2), '#fff6d8'); else if (k === 2) p.fill(crescent(x, y, 0.062), '#fff3cf'); else if (k === 4) p.fill(heart(x, y, 0.045), '#e58d6c'); else p.spray(x, y, 0.036, k % 2 ? '#7fa3cf' : '#e58d6c', 0.95);
  }
  for (let i = 0; i < 9; i++) p.spray(i / 8 * w, 0.05, 0.7, '#b9793f', 0.3); if (more) more(p, r); p.speckle(0.2, '#b9793f'); p.speckle(0.12, '#ffffff'); return p.texture();
}

// a flat place for paws that lies askew: offsets on it are meant along the world's axes, its edges lie as the thing itself lies
class Slab extends Perch {
  constructor(id, o) { super(id, Object.assign({ square: true }, o)); this.top = o.top || (() => this.c.y); }
  world(x, z, out) { const u = this.c.x + x, w = this.c.z + z; return out.set(u, this.top(u, w), w); }
  local(w, out) { return out.set(w.x - this.c.x, 0, w.z - this.c.z); }
  _in(x, z) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [x * c - z * s, x * s + z * c]; }
  along(d, z) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return { x: d * c + (z || 0) * s, z: -d * s + (z || 0) * c }; }          // a spot d further along the thing
  out(x, z) { const p = this._in(x, z); return Math.max(Math.abs(p[0]) / this.r, Math.abs(p[1]) / this.rz); }
  clampIn(p, k) { const m = k || 1, q = this._in(p.x, p.z), e = this.along(clamp(q[0], -this.r * m, this.r * m), clamp(q[1], -this.rz * m, this.rz * m)); p.x = e.x; p.z = e.z; return p; }
}

export class Bedroom {
  // o: {show, at: [x, y, z] where the room stands}
  constructor(o) {
    const sh = this.show = o.show; this.group = new Group(); if (o.at) this.group.position.set(...o.at); sh.scene.add(this.group); this.things = []; this.t = 0; this.dim = 1; this.calm = 0; this.br = 0; this.air = 0; this.bounce = 0; this.held = null;
    this.tip = null; this.sees = { child: null, papa: null };
    const g = this.group, add = this._add = (x, par) => { (par || g).add(x.isObject3D ? x : x.group); if (x.update) this.things.push(x); return x; };
    // the window wall has a space of its own: x to the right, y up, z into the room
    const W = this.wall = new Group(); W.position.set(CX - Math.cos(PHI) * WR, 0, CZ + Math.sin(PHI) * WR); W.rotation.y = PHI; g.add(W); const MW = new Matrix4().makeRotationY(PHI).setPosition(W.position);
    this.onW = (...a) => new Matrix4().multiplyMatrices(MW, at(...a));
    const cot = this.cot = new Group(), px = BED.x + BED.len / 2, cs = Math.cos(BED.turn), sn = Math.sin(BED.turn); cot.rotation.y = BED.turn; cot.position.set(px - px * cs - BED.z * sn, 0, BED.z + px * sn - BED.z * cs); g.add(cot); cot.updateMatrix();
    this.onC = (...a) => new Matrix4().multiplyMatrices(cot.matrix, at(...a)); g.updateMatrixWorld(true);
    this.u = { uWave: { value: new Vector4(0, 0, 0, 99) }, uRings: { value: 0 }, uWT: U.uTime, uWinM: { value: new Matrix4() }, uMoonL: { value: new Vector4(-0.55, 0.7, -0.455, 1.1) } };
    const card = this.card = paper({ color: EDGE, grain: 0.35, wrap: 0.35 });
    this._walls(card); this._wood(); this._pictures(); this._curtains(); this._bed(); this._people(); this._outside(card);
    this.books = popups(sh.tier).list; this.books.forEach((b, i) => { g.add(b.group); this.things.push(b); this.shelve(b, i); });
    this._candle();
    // the same flame once more as a lamp that throws shadows into the room
    const s = this.spot = new SpotLight('#ffc682', 0, 14, 1.22, 0.7, 0.85); s.castShadow = true; s.shadow.mapSize.setScalar(sh.tier.name === 'high' ? 1024 : 640); s.shadow.camera.near = 0.35; s.shadow.camera.far = 12; s.shadow.bias = -0.002;
    s.shadow.normalBias = 0.03; s.shadow.radius = 5; sh.scene.add(s, s.target); this.flame = V(0, 0, 0);
    for (const q of [...this.books.map((b) => b.group), this.mouse.m, this.cuckoo.m, this.pendulum, ...this.train.cars]) q.traverse((m) => { m.castShadow = false; }); enchant(g, this.u); this.across = new Across(this); W.add(this.across.group);
    this.things.push(this.across); this.sill = W.localToWorld(V(0.56, WIN.y0, 0.06)); this.bed = cot.localToWorld(V(BED.x + 2.0, BED.top + 0.16, BED.z));
    // bowed over in their sleep the two faces would be dark: the quilt gives them back a little of the candle
    this.lull = sh.sky.lamp({ color: '#ffb98c', power: 1.6, reach: 3, want: 0, pos: cot.localToWorld(V(1.35, 1.12, 0.75)) });
    this.recline(0); this.reveal(1); this.enter(); this.update(0.001, 0, 0.3);
  }

  _walls(card) {
    const g = this.group, T = 0.12, W = this.wall, ww = WR + WL, mw = MR - CX;
    // the window wall: as in Inese's picture the night has sprayed its blue and gold over the edge of the frame
    const spray = (p, r) => {
      const c = p.x;
      for (let i = 0; i < 90; i++) {
        const t = i / 45 % 1, k = Math.floor(i / 45);
        for (const s of [0, 1]) p.spray(k ? lerp(WIN.x0, WIN.x1, t) + WL : (s ? WIN.x1 + 0.08 : WIN.x0 - 0.08) + WL, k ? (s ? WIN.y1 + 0.1 : WIN.y0 - 0.1) : lerp(WIN.y0 - 0.1, WIN.y1 + 0.1, t), 0.36, '#fffaf0', 0.3);
      }
      for (let i = 0; i < 3400; i++) {
        const side = Math.floor(r() * 4), e = Math.pow(r(), 2.4) * 0.34, t = r(), x = side === 0 ? WIN.x0 - e : side === 1 ? WIN.x1 + e : lerp(WIN.x0 - 0.1, WIN.x1 + 0.1, t),
          y = side === 2 ? WIN.y1 + e * 1.2 : side === 3 ? WIN.y0 - e : lerp(WIN.y0, WIN.y1 + 0.1, t), gold = r() < 0.05;
        c.fillStyle = gold ? '#e2a02c' : ['#3a4ee0', '#5a72ee', '#7f95f6'][Math.floor(r() * 3)]; c.globalAlpha = gold ? 0.9 : 0.7 * (1 - e * 2.4); c.beginPath();
        c.ellipse(p.X(x + WL), p.Y(y), (gold ? 0.011 + r() * 0.012 : 0.004 + r() * 0.007) * p.u, (gold ? 0.008 : 0.004 + r() * 0.006) * p.u, r() * 3, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
    };
    const s1 = outline([[-WL, 0], [WR, 0], [WR, EAVES], [-WL, EAVES]], { jitter: 0.03, seed: 4 }); s1.holes.push(hole(rect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0)));
    const m1 = sheet(s1, T, paper({ map: wallpaper(ww, EAVES, 170, 7, spray), grain: 0.8, wrap: 0.42, rim: 0 }), { uv: [-WL, 0, ww, EAVES], edge: card }); m1.position.z = -T; m1.castShadow = false; W.add(m1);
    // the gable wall, with the frame of the door on which somebody's growing is pencilled, and a spiral that nobody was supposed to draw there
    const more = (p) => {
      const x = 3.52, q = (a) => a.map((e) => [e[0] - CX, e[1]]); p.ink(q(spiral(2.98, 0.62, 0.13, 3, 1)), 0.014, '#4a78c8', { close: false, wobble: 0.006 }); p.ink(q(spiral(-0.18, 0.5, 0.1, 2.6, 2)), 0.014, '#c8553f', { close: false, wobble: 0.006 });
      for (let i = 0; i < 7; i++) { const y = 0.72 + i * 0.115; p.ink(q([[x - 0.42, y], [x - 0.26 - (i % 2) * 0.03, y + 0.006]]), 0.016, i % 2 ? '#4a5c9c' : '#a83c36', { close: false, wobble: 0.004 }); }
    };
    const m2 = sheet(outline([[0, 0], [mw, 0], [mw, EAVES], [mw / 2, PEAK], [0, EAVES]], { jitter: 0.03, seed: 5 }), T, paper({ map: wallpaper(mw, PEAK, 150, 11, more), grain: 0.8, wrap: 0.42, rim: 0 }), { uv: [0, 0, mw, PEAK], edge: card });
    m2.position.set(CX, 0, CZ - T); m2.castShadow = false; g.add(m2);
    // the floor: long boards, coloured with crayons
    const lx = this.left = CX - Math.cos(PHI) * ww, lz = CZ + Math.sin(PHI) * ww, fw = MR - lx, fd = FRONT - CZ, p = new Pen(fw, fd, 120, 3), r = rng(5), bw = 0.34;
    for (let j = 0; j * bw < fd; j++) {
      let x = -r() * 1.4; while (x < fw) {
        const L = 1.3 + r() * 1.3, c = tint('#c08a5a', (r() - 0.5) * 0.09), q = rect(x, j * bw, L, bw); p.fill(q, c); p.hatch(q, tint(c, r() < 0.5 ? 0.09 : -0.09), 0.4, 0.035, 0.02);
        p.ink([[x + L, j * bw], [x + L, (j + 1) * bw]], 0.012, '#6a4028', { close: false }); x += L;
      }
      p.ink([[0, j * bw], [fw, j * bw]], 0.016, '#6a4028', { close: false, wobble: 0.008 });
    }
    p.speckle(0.2, '#7a4a30'); const fs = sheet(outline([[CX, -CZ], [lx, -lz], [lx, -FRONT], [MR, -FRONT], [MR, -CZ]]), 0.18, paper({ map: p.texture(), grain: 0.9, crayon: 0.25, wrap: 0.4, rim: 0 }), { uv: [lx, -FRONT, fw, fd], edge: card });
    fs.rotation.x = -Math.PI / 2; fs.position.y = -0.18; fs.castShadow = false; g.add(fs);
    // a round rug in the colours of the crayon rings
    const q = new Pen(2.4, 2.4, 200, 9), cs = ['#d9573f', '#f0a23c', '#f6d25c', '#4f86cf', '#f3e6cf', '#d9573f', '#f0a23c', '#f6d25c', '#4f86cf'];
    for (let i = 0; i < 9; i++) {
      const R = 1.18 - i * 0.13; q.fill(ring(1.2, 1.2, R, R, 60), cs[i]);
      for (let k = 0; k < 90 * R; k++) {
        const a = k / (90 * R) * TAU; q.ink([[1.2 + Math.cos(a) * (R - 0.02), 1.2 + Math.sin(a) * (R - 0.02)], [1.2 + Math.cos(a + 0.05 / R) * (R - 0.11), 1.2 + Math.sin(a + 0.05 / R) * (R - 0.11)]], 0.012, tint(cs[i], -0.13), { close: false });
      }
    }
    const rug = sheet(outline(ring(0, 0, 1.17, 1.17, 60), { jitter: 0.02 }), 0.025, paper({ map: q.texture(), grain: 1, crayon: 0.3, scale: 1.2, wrap: 0.45, rim: 0 }), { uv: [-1.2, -1.2, 2.4, 2.4], edge: card }); rug.rotation.x = -Math.PI / 2;
    rug.position.set(-0.5, 0, 0.85); rug.castShadow = false; g.add(rug);
  }

  // everything of wood and wool that never moves: one mesh
  _wood() {
    const P = [], onW = this.onW, b = (w, h, d, c, m) => P.push([new BoxGeometry(w, h, d), c, m]), cyl = (r0, r1, h, c, m, n) => P.push([new CylinderGeometry(r0, r1, h, n || 10), c, m]), ball = (r, c, m) => P.push([new SphereGeometry(r, 14, 10), c, m]),
      cream = '#fbf4e4', blue = '#e6ecfb', wood = '#b9773f', y0 = WIN.y0, wy = (WIN.y0 + WIN.y1) / 2, wh = WIN.y1 - WIN.y0, r = rng(12);
    for (const s of [-1, 1]) b(0.05, wh + 0.1, 0.4, blue, onW(s * 1.06, wy, -0.2)); b(2.16, 0.05, 0.4, blue, onW(0, WIN.y1 + 0.02, -0.2)); b(2.62, 0.07, 0.84, blue, onW(0, y0 - 0.045, 0.07));
    for (const s of [-1, 1]) b(0.1, 0.2, 0.3, cream, onW(s * 0.95, y0 - 0.18, 0.15));
    b(0.09, EAVES, 0.09, '#e9c88c', at(CX + 0.02, EAVES / 2, CZ + 0.02, 0, 0.42)); b(WR + WL, 0.2, 0.05, cream, onW((WR - WL) / 2, 0.1, 0.025)); b(MR - CX, 0.2, 0.05, cream, at((MR + CX) / 2, 0.1, CZ + 0.025));
    // the curtain rail
    P.push([new CylinderGeometry(0.025, 0.025, 3.42, 8), wood, onW(-0.11, 3.7, 0.16, 0, 0, Math.PI / 2)]); ball(0.07, '#f2b84a', onW(-1.84, 3.7, 0.16)); ball(0.07, '#f2b84a', onW(1.62, 3.7, 0.16));
    for (const x of [-1.46, 1.37]) P.push([new TorusGeometry(0.115, 0.028, 8, 16), '#f2b84a', onW(x, 1.5, 0.13, 1.45, 0, 0, 1.1, 0.8, 1)]);
    // the bed
    const bx = BED.x, bz = BED.z, bl = BED.len, onC = this.onC; for (const s of [-1, 1]) b(bl, 0.2, 0.07, cream, onC(bx + bl / 2, 0.36, bz + s * BED.w / 2)); b(bl - 0.04, 0.24, BED.w - 0.06, '#f3ece0', onC(bx + bl / 2, 0.46, bz));
    for (const x of [bx, bx + bl]) for (const s of [-1, 1]) { const hp = x > 1 ? 1.42 : 0.92; cyl(0.05, 0.06, hp, cream, onC(x, hp / 2, bz + s * BED.w / 2)); ball(0.085, '#f2b84a', onC(x, hp + 0.05, bz + s * BED.w / 2)); }
    // a bench for the toy houses, a pair of boots
    b(1.5, 0.06, 0.52, wood, at(4.95, 0.33, CZ + 0.36)); for (const s of [-1, 1]) b(0.07, 0.32, 0.46, tint(wood, -0.05), at(4.95 + s * 0.62, 0.16, CZ + 0.36));
    for (const s of [-1, 1]) {
      P.push(
        [new CylinderGeometry(0.075, 0.07, 0.26, 12), '#d8483c', onW(-2.78 + s * 0.12, 0.15, 0.24)], [new SphereGeometry(1, 12, 9), '#d8483c', onW(-2.78 + s * 0.12, 0.05, 0.33, 0, 0, 0, 0.075, 0.06, 0.13)],
        [new CylinderGeometry(0.08, 0.08, 0.03, 12), '#fff0dc', onW(-2.78 + s * 0.12, 0.28, 0.24)]
      );
    }
    // his chair
    const K = (...a) => new Matrix4().multiplyMatrices(at(1.13, 0, -1.2, 0, 0.42), at(...a)), kc = '#6f9e63', kd = '#5b8851'; b(0.54, 0.06, 0.48, kc, K(0, 0.4, 0));
    for (const s of [-1, 1]) { cyl(0.028, 0.032, 0.42, kd, K(s * 0.22, 0.2, 0.18), 7); cyl(0.028, 0.032, 1.28, kd, K(s * 0.24, 0.64, -0.24), 7); ball(0.045, '#f2b84a', K(s * 0.24, 1.31, -0.24)); }
    for (let i = 0; i < 3; i++) b(0.46, 0.13, 0.03, i % 2 ? kc : tint(kc, 0.06), K(0, 0.68 + i * 0.23, -0.24));
    // the shelf: two boards, three books, and room for the many that have been read; what else stands there is no help
    b(1.72, 0.055, 0.36, wood, at(1.15, 2.38, CZ + 0.18)); b(1.72, 0.055, 0.36, wood, at(1.15, 3.04, CZ + 0.18)); for (const s of [-1, 1]) b(0.055, 0.74, 0.36, tint(wood, -0.04), at(1.15 + s * 0.85, 2.71, CZ + 0.18));
    const E = (...a) => new Matrix4().multiplyMatrices(at(1.72, 2.41, CZ + 0.2, 0, -0.5), at(...a)), ec = '#8d9ccf'; P.push([new SphereGeometry(0.11, 14, 10), ec, E(0, 0.16, 0, 0, 0, 0, 1.25, 1, 0.9)]); ball(0.075, ec, E(0.14, 0.23, 0));
    for (const s of [-1, 1]) { P.push([new SphereGeometry(0.07, 10, 8), tint(ec, 0.07), E(0.11, 0.24, s * 0.075, 0, 0, 0, 0.5, 1, 0.35)]); for (const q of [-0.07, 0.06]) cyl(0.03, 0.034, 0.12, ec, E(q, 0.05, s * 0.05), 8); }
    P.push([new TubeGeometry(new CatmullRomCurve3([V(0.2, 0.22, 0), V(0.25, 0.15, 0), V(0.24, 0.08, 0), V(0.29, 0.07, 0)]), 10, 0.022, 7), ec, E()]);
    // books that have been read already: a leaning tower in the corner
    let y = 0; const cs = ['#c9473c', '#3f7fae', '#e0a03a', '#5a9a4a', '#8a4f9e', '#d97fae', '#2f7f86', '#c96a3a'];
    for (let i = 0; i < 13; i++) {
      const w = 0.42 + r() * 0.1, d = 0.32 + r() * 0.06, h = 0.05 + r() * 0.045,
        M = (a, c, e) => new Matrix4().multiplyMatrices(at(-0.32 + Math.sin(i * 0.5) * 0.035, y, -1.42 + Math.cos(i * 0.8) * 0.03, 0, 0.5 + (r() - 0.5) * 0.01 + Math.sin(i * 1.7) * 0.3), at(a, c, e)), c = cs[(i * 3 + 1) % 8];
      b(w, 0.014, d, c, M(0, 0.007, 0)); b(w, 0.014, d, c, M(0, h - 0.007, 0)); b(0.016, h, d, tint(c, -0.05), M(-w / 2, h / 2, 0)); b(w * 0.95, h - 0.02, d * 0.94, '#f7eeda', M(0, h / 2, 0)); y += h;
    }
    this.pileTop = V(-0.34, y, -1.42);
    // under the window a chest for toys; a hare and a bear on its lid
    b(1.52, 0.5, 0.5, '#4d99a2', onW(0.02, 0.27, 0.37)); b(1.6, 0.07, 0.56, '#63b2b5', onW(0.02, 0.555, 0.38)); for (const s of [-1, 1]) b(0.12, 0.08, 0.5, wood, onW(0.02 + s * 0.6, 0.04, 0.37));
    const plush = (c, l, ear) => {
      const P = [], e = (x, yy, z, rx, ry, rz, k, a) => P.push([new SphereGeometry(1, 16, 12), k, at(x, yy, z, 0, 0, a || 0, rx, ry, rz)]); e(0, 0.15, 0, 0.12, 0.15, 0.11, c); e(0, 0.14, 0.05, 0.08, 0.1, 0.075, l); e(0, 0.35, 0.02, 0.115, 0.105, 0.1, c);
      e(0, 0.325, 0.095, 0.05, 0.036, 0.035, l); e(0, 0.342, 0.13, 0.016, 0.012, 0.01, '#3a2430');
      for (const s of [-1, 1]) {
        e(s * 0.04, 0.375, 0.108, 0.012, 0.015, 0.008, '#22161e'); e(s * 0.13, 0.18, 0.05, 0.04, 0.085, 0.04, c, s * 0.7); e(s * 0.085, 0.045, 0.12, 0.05, 0.05, 0.085, c); e(s * 0.085, 0.05, 0.2, 0.03, 0.032, 0.012, l);
        if (ear > 1) { e(s * 0.055, 0.53, 0, 0.032, 0.12, 0.02, c, s * -0.18); e(s * 0.055, 0.53, 0.012, 0.018, 0.09, 0.016, '#f2a9b4', s * -0.18); } else { e(s * 0.085, 0.44, 0, 0.042, 0.042, 0.024, c); e(s * 0.085, 0.44, 0.014, 0.024, 0.024, 0.016, l); }
      }
      return solid(P, { grain: 1, wrap: 0.5, rim: 0.5 });
    };
    const toy = (m, x, yaw) => { m.scale.setScalar(0.84); m.position.set(x, 0.59, 0.34); m.rotation.y = yaw; this.wall.add(m); return { m, y: 0.59, h: 0, v: 0, r: yaw }; }; this.bear = toy(plush('#a8713f', '#e9c48f', 1), -0.38, 0.35);
    this.hare = toy(plush('#f3eee8', '#ffffff', 2), 0.42, -0.25);
    // on the floor: a wooden train that can go round the rug
    const car = (c, loco) => {
      const P = [], b = (w, h, d, c, m) => P.push([new BoxGeometry(w, h, d), c, m]); b(0.3, 0.05, 0.16, tint(c, -0.1), at(0, 0.1, 0));
      for (const s of [-1, 1]) for (const q of [-0.09, 0.09]) P.push([new CylinderGeometry(0.05, 0.05, 0.03, 14), '#f2c64a', at(q, 0.05, s * 0.085, Math.PI / 2)]);
      if (loco) {
        P.push([new CylinderGeometry(0.062, 0.062, 0.2, 14), c, at(0.04, 0.19, 0, 0, 0, Math.PI / 2)]); b(0.11, 0.18, 0.15, c, at(-0.09, 0.21, 0)); b(0.14, 0.025, 0.18, '#3f6fb0', at(-0.09, 0.31, 0));
        P.push([new CylinderGeometry(0.03, 0.018, 0.09, 10), '#3a3350', at(0.1, 0.28, 0)]);
      } else { b(0.28, 0.1, 0.15, c, at(0, 0.17, 0)); for (let i = 0; i < 3; i++) P.push([new SphereGeometry(0.05, 12, 9), ['#e8b13f', '#c9473c', '#6fb06a'][i], at(-0.08 + i * 0.08, 0.24, (i % 2) * 0.03)]); }
      const m = solid(P, { grain: 0.6 }); this.group.add(m); return m;
    };
    this.train = { a: 0.95, v: 0, cars: [car('#c9473c', 1), car('#5a9ac0'), car('#6fae62')] };
    // somebody who lives under the bed, and somebody who lives in the clock
    const mo = [
      [new SphereGeometry(1, 14, 10), '#8f8a9c', at(0, 0.05, 0, 0, 0, 0, 0.085, 0.05, 0.055)], [new SphereGeometry(1, 12, 9), '#8f8a9c', at(0.075, 0.055, 0, 0, 0, 0, 0.045, 0.036, 0.036)], [new SphereGeometry(0.01, 8, 6), '#e58a98', at(0.12, 0.052, 0)],
      [new TubeGeometry(new CatmullRomCurve3([V(-0.08, 0.04, 0), V(-0.14, 0.02, 0.02), V(-0.2, 0.03, -0.02), V(-0.25, 0.02, 0.01)]), 12, 0.006, 5), '#d9a0a8', null]
    ];
    for (const q of [-1, 1]) mo.push([new SphereGeometry(1, 10, 8), '#c9a0aa', at(0.055, 0.1, q * 0.032, 0, 0, 0, 0.008, 0.028, 0.026)], [new SphereGeometry(0.007, 8, 6), '#15101a', at(0.1, 0.066, q * 0.02)]);
    this.mouse = { m: solid(mo, { grain: 1, wrap: 0.5, rim: 0.5 }), k: 1 }; this.mouse.m.visible = false; this.group.add(this.mouse.m);
    const cu = solid(
      [
        [new SphereGeometry(1, 12, 9), '#4f9be0', at(0, 0, 0, 0, 0, 0, 0.036, 0.034, 0.055)], [new SphereGeometry(0.03, 12, 9), '#4f9be0', at(0, 0.035, 0.045)], [new CylinderGeometry(0, 0.012, 0.035, 7), '#ffc23a', at(0, 0.033, 0.086, Math.PI / 2)],
        [new SphereGeometry(0.006, 6, 5), '#15101a', at(-0.017, 0.043, 0.068)], [new SphereGeometry(0.006, 6, 5), '#15101a', at(0.017, 0.043, 0.068)], [new BoxGeometry(0.012, 0.012, 0.24), '#8a5630', at(0, -0.04, -0.09)]
      ],
      { grain: 0.5 }
    );
    cu.position.set(-0.09, 2.87, CZ); cu.scale.setScalar(1.4); cu.visible = false; this.group.add(cu); this.cuckoo = { m: cu, t: 9 };
    const pe = solid([[new CylinderGeometry(0.008, 0.008, 0.34, 6), '#8a5630', at(0, -0.17, 0)], [new CylinderGeometry(0.055, 0.055, 0.015, 18), '#f2c64a', at(0, -0.36, 0, Math.PI / 2)]], { grain: 0.4 }); pe.position.set(-0.09, 2.37, CZ + 0.06);
    this.group.add(pe); this.pendulum = pe;
    this.stuff = solid(P, { grain: 0.7 }); this.group.add(this.stuff);
  }

  // everything that was painted flat and cut out (bedroom-pictures.js); the horse and the mobile move
  _pictures() {
    const p = pictures({ px: this.show.tier.name === 'high' ? 165 : 120, onW: this.onW, onC: this.onC, back: CZ, win: WIN, flame: FLAME, bed: BED }), g = this.group; g.add(p.still);
    this.rocker = p.horse; const stand = new Group(); stand.position.set(-2.42, 0, 1.32); stand.rotation.y = -0.35; stand.add(this.rocker); g.add(stand); this._horse = { a: 0, v: 0 };
    this.mobile = p.mobile; this.mobile.position.set(2.28, 3.42, -0.75); g.add(this.mobile); this._mob = { a: 0, v: 0.12 };
  }

  _curtains() {
    const nu = 22, nv = 22, pos = [], uv = [], ix = [], bl = (y, a, b, c) => { const t = clamp01((3.7 - y) / 2.2), u = clamp01((1.5 - y) / 1.25); return y > 1.5 ? lerp(a, b, smooth(t)) : lerp(b, c, smooth(u)); };
    for (const s of [-1, 1]) {
      const b0 = pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, y = 3.7 - 3.45 * j / nv, xi = bl(y, 1.0, s < 0 ? 1.36 : 1.29, 1.2), xo = s < 0 ? bl(y, 1.78, 1.58, 1.82) : bl(y, 1.6, 1.47, 1.6), w = (xo - xi);
        pos.push(s * lerp(xi, xo, u), y, 0.14 + Math.sin(u * TAU * 3.5 + 0.6 + s) * lerp(0.028, 0.06, w / 0.82) * (0.6 + 0.4 * Math.sin(y * 1.3))); uv.push(u * 2.0 + (s > 0 ? 0 : 0.4), y * 1.7);
        if (i < nu && j < nv) { const c = b0 + j * (nu + 1) + i; if (s > 0) ix.push(c, c + nu + 1, c + 1, c + 1, c + nu + 1, c + nu + 2); else ix.push(c, c + 1, c + nu + 1, c + 1, c + nu + 2, c + nu + 1); }
      }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const p = new Pen(1, 1, 256, 8); p.fill(rect(0, 0, 1, 1), '#d9604f'); p.hatch(rect(0, 0, 1, 1), '#ee8a72', 0.35, 0.025, 1.5);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p.fill(star((i + (j % 2 ? 0.75 : 0.25)) / 4, (j + 0.5) / 4, 0.045), '#ffe9b8'); const t = p.texture(); t.wrapS = t.wrapT = 1000;
    this.draft = { value: 0 };
    const vert = {
      pars: 'uniform float uCT, uDraft;',
      begin: 'float cq = 1.0 - smoothstep(0.3, 3.6, position.y); transformed.z += (sin(uCT * 1.1 + position.x * 2.4 + position.y * 1.3) * 0.022 + sin(uCT * 2.3 + position.y * 3.1) * 0.01 + uDraft * (0.22 + 0.06 * sin(uCT * 7.0 + position.y * 4.0))) * cq; transformed.x += sign(position.x) * uDraft * 0.05 * cq;'
    };
    this.curtain = new Mesh(g, paper({ map: t, grain: 0.8, wrap: 0.5, thin: 0.35, rim: 0.2, side: DoubleSide, vert, uniforms: { uCT: U.uTime, uDraft: this.draft }, key: 'curtain' })); this.curtain.receiveShadow = true; this.wall.add(this.curtain);
  }

  // the quilt: a sheet of patches over the bed; whoever lies under it, breathes in it or walks on it shapes it (`press`)
  _bed() {
    const nx = 56, nz = 44, x0 = BED.x + 0.05, L = 1.84, half = BED.w / 2 + 0.03, drop = 0.36, S = half + drop, pos = [], uv = [], top = [], ix = [], r = rng(3);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + L * i / nx, s = -S + 2 * S * j / nz, a = Math.abs(s), k = clamp01((a - half + 0.06) / (drop + 0.06)), out = smooth(clamp01((a - half + 0.08) / 0.12)), y = BED.top - 0.36 * Math.pow(k, 1.15) + (1 - out) * 0.012 * Math.sin(x * 9 + s * 5),
        z = BED.z + Math.sign(s) * (Math.min(a, half) + out * (0.035 + 0.03 * Math.sin(x * 17 + (s > 0 ? 0 : 2)) * k + 0.03 * k));
      pos.push(x, y, z); uv.push(i / nx, j / nz); top.push(1 - smooth(clamp01((a - half + 0.2) / 0.22))); if (i < nx && j < nz) { const c = j * (nx + 1) + i; ix.push(c, c + nx + 1, c + 1, c + 1, c + nx + 1, c + nx + 2); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('aTop', new Float32BufferAttribute(top, 1)); g.setIndex(ix); g.computeVertexNormals();
    // seven by seven patches, every one from another dress
    const n = 7, u = this.show.tier.name === 'high' ? 146 : 110, p = new Pen(n, n, u, 21), cols = ['#df5548', '#f4b942', '#4f8bd0', '#6fb06a', '#f6ead2', '#ee9ab6', '#7d66bd', '#f28d4e'];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const c = cols[(i * 3 + j * 5 + Math.floor(r() * 3)) % 8], pale = c === '#f6ead2', d = pale ? '#df8f6a' : tint(c, 0.2), sq = rect(i, j, 1, 1), k = Math.floor(r() * 7), mx = i + 0.5, my = j + 0.5; p.fill(sq, c);
      p.hatch(sq, tint(c, pale ? -0.05 : 0.08), 0.4, 0.07, r() * 3); if (k === 0) for (let e = 0; e < 9; e++) p.spray(i + 0.2 + (e % 3) * 0.3, j + 0.2 + Math.floor(e / 3) * 0.3, 0.12, d, 1);
      if (k === 1) for (let e = 0; e < 4; e++) p.ink([[i + 0.14 + e * 0.24, j + 0.05], [i + 0.14 + e * 0.24, j + 0.95]], 0.09, d, { close: false }); if (k === 2) p.fill(star(mx, my, 0.34), d); if (k === 3) p.fill(heart(mx, my - 0.02, 0.33), d);
      if (k === 4) { for (let e = 0; e < 5; e++) p.fill(ring(mx + Math.cos(e / 5 * TAU) * 0.19, my + Math.sin(e / 5 * TAU) * 0.19, 0.13), d); p.fill(ring(mx, my, 0.1), pale ? '#f4b942' : '#fff2cc'); } if (k === 5) p.fill(crescent(mx - 0.06, my, 0.29), d);
      if (k === 6) { p.fill(soft([[mx - 0.3, my], [mx - 0.05, my + 0.18], [mx + 0.16, my + 0.04], [mx + 0.34, my + 0.17], [mx + 0.34, my - 0.17], [mx + 0.16, my - 0.04], [mx - 0.05, my - 0.18]]), d); p.fill(ring(mx - 0.15, my + 0.04, 0.03), '#2a2038'); }
      p.ink(sq, 0.055, tint(c, -0.2), { wobble: 0.01 });
      for (const e of [0.07, 0.93]) for (let s = 0; s < 8; s++) {
        const q = 0.09 + s * 0.112; p.ink([[i + q, j + e], [i + q + 0.055, j + e]], 0.024, '#fff6e2', { close: false }); p.ink([[i + e, j + q], [i + e, j + q + 0.055]], 0.024, '#fff6e2', { close: false });
      }
    }
    this.uq = { uLie: { value: 0 }, uBreath: { value: 0 }, uPress: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 0.2, 0)) } };
    const vert = { pars: `attribute float aTop; uniform float uLie, uBreath; uniform vec4 uPress[4];
      float qg(float a, float b) { return exp(-a * a / b); }
      float qH(vec2 p) { float z = p.y - (${(BED.z - 0.06).toFixed(3)}), x = p.x - ${BED.x.toFixed(3)}, w = qg(z, mix(0.03, 0.05, uLie)); float feet = 0.17 * qg(x - mix(0.62, 0.42, uLie), 0.02), legs = 0.12 * smoothstep(0.4, 0.8, x), body = uLie * 0.2 * smoothstep(1.02, 1.42, x), lap = (1.0 - uLie) * 0.07 * smoothstep(1.25, 1.6, x);
        float h = w * (feet + legs + body + lap) + uBreath * qg(z, 0.07) * qg(x - mix(1.6, 1.5, uLie), 0.16); h += 0.016 * sqrt(abs(sin(p.x * ${(Math.PI * 7 / L).toFixed(4)} - ${(x0 * Math.PI * 7 / L).toFixed(4)}) * sin((p.y - ${(BED.z - S).toFixed(3)}) * ${(Math.PI * 7 / (2 * S)).toFixed(4)}))); for (int i = 0; i < 4; i++) { vec2 d = p - uPress[i].xy; h -= uPress[i].w * exp(-dot(d, d) / (uPress[i].z * uPress[i].z)); } return h; }`,
      normal: 'if (aTop > 0.001) { float e = 0.018, h0 = qH(position.xz), hx = qH(position.xz + vec2(e, 0.0)), hz = qH(position.xz + vec2(0.0, e)); objectNormal = normalize(objectNormal + vec3(-(hx - h0) / e, 0.0, -(hz - h0) / e) * aTop); }',
        begin: 'transformed.y += qH(position.xz) * aTop;' };
    this.quilt = new Mesh(g, paper({ map: p.texture(), grain: 0.8, crayon: 0.15, wrap: 0.45, rim: 0.25, side: DoubleSide, vert, uniforms: this.uq, key: 'quilt' })); this.quilt.castShadow = this.quilt.receiveShadow = true;
    this.quilt.customDepthMaterial = shadowTwin(vert, this.uq); this.cot.add(this.quilt);
    // pillows, and the sheet turned down over the edge of the quilt
    const pil = (w, h, d) => {
      const s = new SphereGeometry(1, 30, 22), v = s.attributes.position, f = (t, e) => Math.sign(t) * Math.pow(Math.abs(t), e);
      for (let i = 0; i < v.count; i++) {
        const x = f(v.getX(i), 0.5), z = f(v.getZ(i), 0.5), e = Math.max(Math.abs(x), Math.abs(z)), y = f(v.getY(i), 0.85) * (1 - 0.42 * Math.pow(e, 6)); v.setXYZ(i, x * w * (1 + 0.05 * Math.abs(z)), y * h, z * d * (1 + 0.04 * Math.abs(x)));
      }
      s.computeVertexNormals(); s.deleteAttribute('uv'); return s;
    };
    this.pillows = solid([[pil(0.31, 0.1, 0.47), '#fbf3e6', at(BED.x + 2.02, BED.top + 0.03, BED.z)]], { wrap: 0.5, grain: 0.6 }); this.cushion = solid([[pil(0.31, 0.12, 0.44), '#cfdcf7', null]], { wrap: 0.5, grain: 0.6 });
    this.cot.add(this.pillows, this.cushion);
  }
  // how high the quilt is at a place in the world (the same sum as in its shader), for whoever walks on it
  onBed(x, z) {
    const p = this._q || (this._q = V(0, 0, 0)); this.cot.worldToLocal(p.set(x, 0, z)); const g = (a, b) => Math.exp(-a * a / b), st = (a, b, v) => smooth(clamp01((v - a) / (b - a))), L = this.uq.uLie.value, zz = p.z - (BED.z - 0.06), xx = p.x - BED.x;
    return this.group.position.y + BED.top + 0.01 + g(zz, lerp(0.03, 0.05, L)) * (
      0.17 * g(xx - lerp(0.62, 0.42, L), 0.02) + 0.12 * st(0.4, 0.8, xx) + L * 0.2 * st(1.02, 1.42, xx) + (1 - L) * 0.07 * st(1.25, 1.6, xx)
    ) + this.uq.uBreath.value * g(zz, 0.07) * g(xx - lerp(1.6, 1.5, L), 0.16);
  }

  _people() {
    // she sits in a cradle of her own, so that she can sink back into the pillow; what is under the quilt is not drawn
    const c = this.child = new Doll('rose', { pose: 'sit' }), lap = this.lap = new Group(); lap.add(c.group); this.cot.add(lap); this.things.push(c); for (const n of ['L', 'R']) c.leg[n].l.visible = false; c.place(0, 0, 0, -Math.PI / 2 + 0.36);
    c.arms.L = c.arms.R = 'rest';
    const p = this.papa = new Doll('papa', { pose: 'sit' }); p.dangle = 1; p.place(1.14, 0.41, -1.12, 0.5); this._add(p); p.lean = 0.2; p.arms.L = this.cot.localToWorld(V(1.62, 0.9, -0.6)); p.arms.R = this.cot.localToWorld(V(1.2, 0.84, -0.66));
    for (const n of ['L', 'R']) p.leg[n].l.visible = false;
  }
  // 0 she sits up … 1 she lies on her pillow
  recline(k) { this.lie = k; const e = smooth(k); this.lap.position.set(BED.x + lerp(1.74, 1.24, e), BED.top - 0.04 + 0.05 * Math.sin(Math.PI * e), BED.z - 0.05); this.lap.rotation.z = -lerp(0.2, 1.2, e); this.uq.uLie.value = e;
    this.cushion.position.set(BED.x + lerp(2.24, 2.12, e), BED.top + lerp(0.4, 0.17, e), BED.z - 0.02); this.cushion.rotation.z = lerp(1.22, 0.24, e); }

  // Inese's candle: yellow wax with orange crayon on it, a melted rim with two horns, a dish with little loops; her rings and her flame
  _candle() {
    const S = 1.12, c = this.candle = new Candle({ x: FLAME.x, y: WIN.y0, z: 0.16, size: S, sky: this.show.sky, power: 4.4, reach: 8 }); this.wall.add(c.group); this.things.push(c); c.lamp.color.set('#ffbe70'); c.wax.visible = false;
    Object.assign(c.u, { uR: { value: 0.95 }, uS: { value: 1 }, uStill: U.uStill });
    c.rings.material.dispose(); c.rings.material = new ShaderMaterial(Object.assign({ uniforms: c.u }, AURA, PREMUL, { depthWrite: true })); c.flame.material.dispose();
    c.flame.material = new ShaderMaterial(Object.assign({ uniforms: c.u }, FLAMELET, PREMUL, { depthWrite: true })); this.aura = new Halo({ r: 1.75, color: '#ff9f36', power: 0 }); this.aura.group.position.set(0, 0.66, 0.06); c.group.add(this.aura.group);
    c.rings.position.y = c.flame.position.y = 0.66;
    const p = new Pen(2, 1.5, 128, 6), r = rng(4); p.fill(rect(0, 0, 2, 1.5), '#ffdf2e'); for (let i = 0; i < 18; i++) p.spray(r() * 2, r() * 0.9, 0.16 + r() * 0.16, i % 3 ? '#fff07a' : '#f7a81e', 0.6); p.hatch(rect(0, 0, 2, 0.95), '#f59a1c', 0.4, 0.05, 1.52);
    for (let i = 0; i < 6; i++) p.ink(Array.from({ length: 21 }, (_, k) => [k / 10, 0.16 + i * 0.135 + Math.sin(k * 0.9 + i * 2) * 0.016]), 0.017, '#ee7f12', { close: false, wobble: 0.02 }); p.fill(rect(0, 1.0, 2, 0.5), '#ffe23a');
    for (let i = 0; i < 22; i++) p.ink(ring(0.045 + i * 0.091, 1.25, 0.03, 0.05, 9), 0.014, '#5a9a7a'); p.ink([[0, 1.06], [2, 1.06]], 0.03, '#f0a01c', { close: false }); p.ink([[0, 1.44], [2, 1.44]], 0.02, '#e0901c', { close: false });
    const lathe = (pts, n, v0, v1, warp) => {
      const pos = [], uv = [], ix = [], m = pts.length - 1;
      for (let i = 0; i <= n; i++) {
        const a = i / n * TAU; for (let k = 0; k <= m; k++) { const [x, y] = warp ? warp(pts[k][0], pts[k][1], a) : pts[k]; pos.push(Math.sin(a) * x * S, y * S, Math.cos(a) * x * S); uv.push(i / n, lerp(v0, v1, k / m)); }
        if (i < n) for (let k = 0; k < m; k++) { const q = i * (m + 1) + k; ix.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); }
      }
      const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
    };
    const wax = lathe(
      [[0.118, 0.02], [0.104, 0.07], [0.1, 0.2], [0.102, 0.36], [0.1, 0.44], [0.092, 0.475], [0.07, 0.47], [0.03, 0.44], [0, 0.435]], 26, 0, 0.62,
      (x, y, a) => [x * (1 + 0.03 * Math.sin(a * 3 + y * 9)), y + (y > 0.4 && x > 0.05 ? 0.045 * Math.pow(Math.max(0, Math.sin(a * 1.0 + 0.4) * Math.sin(a * 1.0 + 0.4)), 3) : 0)]
    ),
      dish = lathe([[0, 0.012], [0.19, 0.01], [0.25, 0.035], [0.275, 0.075], [0.262, 0.078], [0.235, 0.05], [0.18, 0.026], [0, 0.026]], 30, 0.68, 0.98);
    const wt = p.texture(); this.wax = new Mesh(mergeGeometries([wax, dish]), paper({ map: wt, grain: 0.5, crayon: 0.2, wrap: 0.5, thin: 0.4, rim: 0.2, side: DoubleSide, emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: 0 }));
    this.wax.receiveShadow = true; c.group.add(this.wax); c.group.add(new Mesh(new CylinderGeometry(0.008, 0.006, 0.075, 6).translate(0, 0.53, 0), paper({ color: '#2a1c1a' })));
  }

  // the roof over the gable, the floor below ours, the night all round
  _outside(card) {
    const g = this.group, P = [], mw = MR - CX, mx = CX + mw / 2, rise = PEAK - EAVES, sl = Math.hypot(mw / 2, rise), an = Math.atan2(rise, mw / 2), rc = '#c4553d';
    for (const s of [-1, 1]) {
      const len = sl + (s > 0 ? 0.42 : 0.04), off = (len - sl) / 2, cx = mx + s * (mw / 4 + off * Math.cos(an)), cy = (EAVES + PEAK) / 2 - off * Math.sin(an); P.push([new BoxGeometry(len, 0.1, 0.5), '#f3e4c8', at(cx, cy + 0.05, CZ - 0.05, 0, 0, -s * an)]);
      const n = 11;
      for (let i = 0; i < n; i++) {
        const x = mx + s * (sl + (len - sl) - (i + 0.5) / n * len) * Math.cos(an), y = PEAK - (sl + (len - sl) - (i + 0.5) / n * len) * Math.sin(an);
        P.push([new CylinderGeometry(0.2, 0.2, 0.52, 12, 1, false, 0, Math.PI), tint(rc, (i % 3) * 0.03 - 0.03), at(x, y + 0.1, CZ - 0.05, Math.PI / 2, 0, Math.PI / 2 - s * an, 1, 1, 0.45)]);
      }
    }
    P.push([new BoxGeometry(0.5, 1.2, 0.5), '#b5533c', at(mx + 1.25, PEAK - 0.35, CZ - 0.25)], [new BoxGeometry(0.64, 0.13, 0.64), '#cf6a4c', at(mx + 1.25, PEAK + 0.28, CZ - 0.25)]);
    P.push([new BoxGeometry(WR + WL + 0.3, 0.1, 0.6), '#f3e4c8', this.onW((WR - WL) / 2, EAVES + 0.05, -0.12)]);
    for (let i = 0; i < 11; i++) P.push([new CylinderGeometry(0.2, 0.2, 0.62, 14, 1, false, 0, Math.PI), tint(rc, (i % 3) * 0.03 - 0.03), this.onW(-WL + 0.02 + i * 0.41, EAVES + 0.1, -0.12, Math.PI / 2, 0, Math.PI / 2, 1, 1, 0.5)]);
    const roof = solid(P, { grain: 0.8 }); roof.castShadow = false; g.add(roof); this.smoke = this._add(new Smoke({ at: V(mx + 1.25, PEAK + 0.35, CZ - 0.25), h: 2.6, seed: 4 }));
    // below: the front of the house as on the cover, blue, with round-topped windows
    const w = MR - this.left, h = 7.8, p = new Pen(w, h, 60, 13), r = rng(13), wall = '#6f97dd'; p.fill(rect(0, 0, w, h), wall); for (let i = 0; i < 26; i++) p.spray(r() * w, r() * h, 0.6 + r() * 0.8, i % 2 ? '#8db2ee' : '#4868b4', 0.4);
    p.hatch(rect(0, 0, w, h), '#a9c6f4', 0.16, 0.08, 1.3);
    for (const [x, y, lit] of [[1.2, 5.1, 0], [3.2, 5.1, 1], [5.4, 5.1, 0], [7.6, 5.1, 0], [1.2, 1.9, 0], [3.2, 1.9, 0], [6.6, 1.9, 1], [8.2, 1.9, 0]]) {
      const q = arch(x, y, 1.15, 1.5, { round: 0.6 }); for (let i = 0; i < 4; i++) if (lit) p.spray(x + (r() - 0.4) * 0.9, y - 0.2 - r() * 0.2, 0.5, '#ffd23a', 0.5);
      p.fill(q.map((e) => [e[0] + Math.sign(e[0] - x) * 0.08, e[1] + (e[1] > y + 0.05 ? 0.08 : -0.03)]), '#9cbcf0'); p.fill(q, lit ? '#ffd860' : '#26346e'); p.ink(q, 0.06); p.ink([[x, y + 0.03], [x, y + 1.45]], 0.035, '#f3ead8', { close: false });
      p.ink([[x - 0.55, y + 0.75], [x + 0.55, y + 0.75]], 0.035, '#f3ead8', { close: false });
    }
    const d = arch(4.9, 0, 0.95, 2.1, { round: 0.8 }); p.fill(d, '#c9473c'); p.ink(d, 0.06); p.ink(rect(0.05, 0.02, w - 0.1, h - 0.06), 0.1);
    const f = sheet(
      outline(rect(0, 0, w, h)), 0.1, paper({ map: p.texture(), grain: 0.8, wrap: 0.35, rim: 0.1, key: 'below', frag: { end: 'outgoingLight += diffuseColor.rgb * 2.2 * smoothstep(0.02, 0.4, min(diffuseColor.r, diffuseColor.g) - diffuseColor.b * 1.4);' } }),
      { uv: [0, 0, w, h], edge: card }
    );
    f.position.set(this.left, -0.18 - h, FRONT - 0.1); f.castShadow = false; g.add(f);
    // the night
    this.dome = new ShaderMaterial(Object.assign({ side: BackSide, depthWrite: false, uniforms: { uGrain: U.uGrain, uStars: { value: 0 }, uRub: { value: 0 }, uDawn: { value: 0 } } }, NIGHT));
    this.flecks = new Flecks({ n: Math.round(1300 * Math.max(0.6, this.show.tier.grass)), seed: 4, box: [-19, -3, -30, 19, 17, -8], size: 0.036, far: 1 }); this.wall.add(this.flecks.group);
    this.motes = new Flecks({ n: 34, seed: 8, box: [-1.2, 1.7, 0.15, 1.7, 3.9, 0.8], size: 0.014, order: 16 }); this.wall.add(this.motes.group);
  }

  // As on a stage: a head turns to what it looks at, but never so far to the window that we lose its face
  watch(p, who) { for (const n of ['child', 'papa']) if (!who || who === n) { this.sees[n] = p || null; if (!p) this[n].look = null; } return this; }          // (whoever sets `look` on a doll directly is left alone)
  _gaze() {
    for (const [n, q, yaw, lo, o] of this._gz || (this._gz = [['child', this.child, this.child.yaw + BED.turn, -0.22, this.papa], ['papa', this.papa, this.papa.yaw, -1.05, this.child]])) {
      const s = this.sees[n], A = this._ga || (this._ga = V(0, 0, 0)), B = this._gb || (this._gb = V(0, 0, 0)); if (!s) continue; q.headAt(B);
      if (s === 'other') o.headAt(A); else if (typeof s === 'function') A.copy(s()); else if (s.isVector3) A.copy(s); else (s.group || s).getWorldPosition(A);
      A.sub(B); let d = Math.atan2(A.x, A.z) - yaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const h = Math.max(0.4, Math.hypot(A.x, A.z)), e = yaw + clamp(d, lo, 1.1);
      q.look = (q.eye || (q.eye = V(0, 0, 0))).set(B.x + Math.sin(e) * h, B.y + A.y, B.z + Math.cos(e) * h);
    }
  }
  // 0 wide awake … 1 everybody is asleep, all breathe together, and the candle has burned low
  hush(k) {
    this.calm = k; this.recline(clamp01(k * 1.3)); this.candle.light(lerp(1, 0.3, smooth(k))); this.dim = lerp(1, 0.5, smooth(k)); const c = this.child, p = this.papa; c.mood = k < 0.1 ? 'open' : k < 0.3 ? 'yawn' : k < 0.66 ? 'open' : 'sleep';
    p.mood = k < 0.42 ? 'open' : k < 0.6 ? 'yawn' : k < 0.82 ? 'open' : 'sleep'; c.arms.L = c.arms.R = k > 0.3 ? 'hug' : 'rest';
    p.lean = lerp(0.2, 0.34, k); p.tilt = lerp(0, 0.3, smooth(clamp01((k - 0.6) / 0.4))); this.watch(k > 0.1 ? null : 'other', 'child').watch(k > 0.6 ? this._nod || (this._nod = this.group.localToWorld(V(1.7, 0.95, 0.1))) : 'other', 'papa');
    c.sway = p.sway = 1 - 0.8 * k;
  }
  // a road for a cat: `sill`, her `quilt`, and outside the treetops t0 … t3. Resolves to a Walker (actors/walker.js) that starts on the sill and has these places as `w.sill`, `w.quilt`
  walk(cat, o) {
    const road = new Road(), W = this.wall, add = (p) => { road.perches.push(p); return p; }, sill = add(new Slab('sill', { c: this.sill.clone(), yaw: W.rotation.y, r: 0.42, rz: 0.2 })),
      quilt = add(new Slab('quilt', { c: this.cot.localToWorld(V(1.32, 0, BED.z - 0.04)), yaw: BED.turn, r: 0.82, rz: 0.34, top: (x, z) => this.onBed(x, z) }));
    this.across.trees.forEach((t, i) => road.add('t' + i, { tree: t })); road.link(sill, quilt).link(sill, 't0').chain('t0', 't1', 't2', 't3');
    const w = new Walker(cat, road, sill, o); w.sill = sill; w.quilt = quilt; this.paws = w; return w;
  }
  // a cat (on the sill, on the quilt …) gives her a tale: the bundle floats from its mouth into her hands, the cloth falls open, and what was in it draws itself
  // in chalk light over the bed. o: {cat, bundle, tale, chalk: a drawing that exists already, size, over: where it hangs, $: a spread's scope, keep: the bundle will be needed again}
  async handOver(ch, o) {
    const { cat, bundle, tale } = o, $ = o.$ || ch, d = this.child, a = ch.audio, A = V(0, 0, 0), B = V(0, 0, 0), M = V(0, 0, 0); cat.look = d.headAt(V(0, 0, 0)); this.watch(cat.toWorld(cat.anchor('nose', V(0, 0, 0)))); d.mood = 'wonder';
    d.arms.L = d.arms.R = 'reach'; a.sfx.mrrp(cat.kind === 'kitten'); await $.wait(0.8);
    bundle.group.getWorldPosition(A); const far = A.distanceTo(this._hands(B)), s0 = bundle.group.getWorldScale(M).x; ch.scene.attach(bundle.group); bundle.group.rotation.set(0, 0, 0); a.sfx.shimmer();
    await $.tween(
      0.8 + far * 0.32,
      (k) => { this._hands(B); B.y += bundle.r * 1.5; M.lerpVectors(A, B, k); M.y += Math.sin(Math.PI * k) * (0.2 + far * 0.16); bundle.group.position.copy(M); bundle.group.scale.setScalar(lerp(s0, 1, k)); if (k > 0.5) d.arms.L = d.arms.R = 'hold'; }
    );
    this.held = bundle; d.mood = 'happy'; cat.happy = 1; cat.act('blink'); a.sfx.purr(1.6); await $.wait(0.7);
    a.sfx.paper(); $.tween(0.9, (k) => { bundle.open = k; }).catch(() => {}); bundle.group.getWorldPosition(A); ch.fx.burst('stars', A, 1.4); a.sfx.bell(); await $.wait(0.3);
    const size = o.size || 0.62, to = o.over ? o.over.clone() : this.group.localToWorld(V(1.42, 2.45, -0.5)), from = A.clone().add(V(0, 0.25, 0.1)), c = o.chalk || ch.add(new Chalk(tale.art, { size: 0.2, width: 0.036, at: from, face: ch.cam.cam, glow: 1.0 }));
    c.set(0); c.group.position.copy(from); c.draw(2.4); this.tip = { c, fx: ch.fx, p: V(0, 0, 0) }; this.watch(to); cat.look = to; a.sfx.chalk(1.6); a.sfx.rise();
    await $.tween(2.5, (k) => { c.group.position.lerpVectors(from, to, k); c.group.scale.setScalar(lerp(0.2, size, k)); }, ease.inOutCubic); if (ch.host.game) ch.host.game.keep(tale.id); await $.wait(0.7);
    await $.tween(0.8, (k) => { bundle.warm = 1 - k; bundle.group.scale.setScalar(1 - 0.98 * k); }); this.held = null; if (!o.keep) bundle.dispose(); d.arms.L = d.arms.R = 'cheek'; d.cheer(); a.sfx.giggle(); return c;
  }
  _hands(out) { const d = this.child, H = this._hh || (this._hh = V(0, 0, 0)); d.hand('L', out); d.hand('R', H); return out.add(H).multiplyScalar(0.5); }
  // a thread of chalk light comes in at the window and looks for Papa: among the toys, in the clock, on the shelf, twice right round his head. It does not find him.
  async thread(ch, o) {
    const $ = (o && o.$) || ch, a = ch.audio, by = (...p) => this.wall.localToWorld(V(...p)), inn = (...p) => this.group.localToWorld(V(...p)), l = this._tl || (this._tl = ch.sky.lamp({ color: '#a9c8ff', power: 1.3, reach: 3, want: 0 })), tip = V(0, 0, 0);
    let last = 0, n = 0;
    const path = this._path || (this._path = new CatmullRomCurve3(
      [
        by(0.7, 3.6, -1.6), by(0.55, 2.9, 0.1), by(0.1, 2.2, 0.75), by(-0.38, 1.25, 0.75), by(0.42, 1.3, 0.8), inn(-0.3, 1.9, -0.6), inn(-0.05, 2.75, -1.35), inn(0.5, 2.55, -1.2), inn(1.0, 2.75, -1.3), inn(1.6, 2.4, -1.1), inn(1.55, 1.95, -0.6),
        inn(1.0, 2.1, -0.45), inn(0.75, 1.75, -0.5), inn(1.15, 2.25, -0.35), inn(1.6, 2.0, -0.2), inn(2.6, 1.9, 0.0), inn(3.1, 1.5, -0.6), inn(2.7, 2.3, -0.4), inn(1.2, 2.5, 0.2), inn(-0.4, 2.3, 0.1), by(0.5, 2.6, 0.6), by(0.3, 2.9, -0.6), by(0.8, 4.2, -3)
      ],
      false, 'centripetal'
    ));
    await $.tween(
      (o && o.sec) || 8.2,
      (k) => {
        for (let i = 0; i < 4; i++) {
          path.getPointAt(clamp01(last + (k - last) * (i + 1) / 4), tip); ch.fx.one({ at: tip, jit: 0.012, kind: 'dot', color: ['#cfe4ff', '#a9c8ff', '#ffffff'], glow: 0.9, size: 0.03, spread: 0.02, drag: 3, life: 1.9, wind: 0.05 });
        }
        last = k; l.pos.copy(tip); l.want = Math.min(1, k * 8, (1 - k) * 6); if (k > n / 13) { a.scaleNote([4, 5, 4, 2, 3, 4, 6, 5, 4, 2, 1, 2, 0][n % 13], { inst: 'glass', vel: 0.24, octave: 1 }); n++; }
      },
      ease.linear
    );
    l.want = 0;
  }

  // where an open book floats: before the bed, so that two faces look at it, and we see them over its edge
  float(out) { return this.group.localToWorld((out || V(0, 0, 0)).set(1.36, 0.82, 1.02)); }
  // where a book stands on the shelf (its back to us), and where it lies when it has been read
  shelve(b, i) {
    b.open = b.k = b.pop = b.p = 0; b.out = false; b.play(0); b.group.scale.setScalar(0.66); b.group.position.set(0.62 + i * 0.125 + (i === 2 ? 0.035 : 0), 2.41 + 0.4 * 0.66 + 0.002, CZ + 0.3); b.group.rotation.set(-Math.PI / 2, i === 2 ? 0.14 : 0, 0);
  }
  // a book comes down from the shelf: it shows its cover on the way, turns round and opens. who: whose `tween` it is, the show's or a script's
  fetch(b, who, sec) {
    const g = b.group, p0 = g.position.clone(), q0 = g.quaternion.clone(), p1 = this.group.worldToLocal(this.float()), mid = p0.clone().lerp(p1, 0.35).add(V(-0.1, 0.3, 1.0)), q1 = new Quaternion().setFromEuler(new Euler(0.3, 0.1, 0)); b.out = true;          // (out of the shelf it glows)
    return who.tween(sec || 1.9, (k) => {
      const u = 1 - k; g.position.set(0, 0, 0).addScaledVector(p0, u * u).addScaledVector(mid, 2 * u * k).addScaledVector(p1, k * k);
      if (k < 0.6) g.quaternion.slerpQuaternions(q0, COVER, smooth(clamp01(k / 0.38))); else g.quaternion.slerpQuaternions(COVER, q1, smooth((k - 0.6) / 0.4)); g.scale.setScalar(lerp(0.66, 1, k)); if (k > 0.72) b.open = 1;
    });
  }
  readAll() { this.books.forEach((b, i) => this.pile(b, i)); }          // the shelf is empty, as it is after the first chapter
  pile(b, i, k) {
    b.out = false; if (k === undefined) { b.open = b.k = b.pop = b.p = 0; } b.group.scale.setScalar(0.66); b.group.position.set(this.pileTop.x - 0.18 + (i % 2) * 0.03, this.pileTop.y + 0.055 + i * 0.112, this.pileTop.z + 0.02);
    b.group.rotation.set(0, 0.5 + i * 0.35, -Math.PI / 2, 'YXZ');
  }

  // things that answer a touch
  hop(q) { if (q.h < 0.01) { q.v = 0.95; q.w = 1; } }          // (low: there is a window sill over their ears)
  rock(k) { this._horse.v += k || 1.6; } spin(k) { this._mob.v += k || 2.4; } call() { this.cuckoo.t = 0; } squeak() { this.mouse.k = 0; } toot() { this.train.v = Math.min(3.4, this.train.v + 2.2); }
  gust(k) { this.draft.value = Math.min(1.4, this.draft.value + (k || 0.8)); }
  press(i, p, r, depth) { const q = this.uq.uPress.value[i]; if (p) { const l = this.cot.worldToLocal(this._pr ? this._pr.copy(p) : (this._pr = p.clone())); q.x = l.x; q.y = l.z; q.z = r || 0.16; } q.w = depth || 0; }

  reveal(k) { this.shown = k; const e = clamp01(k); this.u.uWave.value.w = k >= 1 ? 99 : Math.pow(e, 1.35) * 10; this.u.uRings.value = k <= 0 || k >= 1 ? 0 : smooth(clamp01(e * 8)) * smooth(clamp01((1 - e) * 4)); }
  enter() {
    const S = this.show.sky; if (!this.on) this._dome = S.dome.material; S.set('room'); for (const [k, c] of [['top', '#070828'], ['mid', '#0f1148'], ['low', '#1c2a78'], ['glow', '#2c3a9c']]) S.cur[k].set(c); S.cur.stars = 0; S.dome.material = this.dome;
    S.apply(S.cur); S.cur.dir.set(-0.62, 0.185, -0.78).normalize(); this.on = true; this.group.visible = true;
    S.key.castShadow = false; S.keyDir = V(-0.35, 0.62, 0.7).normalize(); this.hemi = [S.hemi.color.clone(), S.hemi.groundColor.clone(), new Color('#a08fc0'), new Color('#b87440')];
  }
  leave() { const S = this.show.sky; S.key.castShadow = true; S.keyDir = null; S.orbScale = 1; if (this._dome) S.dome.material = this._dome; this.on = false; this.group.visible = false; this.spot.intensity = 0; this.candle.lamp.want = this.lull.want = 0; }

  // the camera stands outside, where the room is: only the street is drawn
  veil(on) { for (const o of this.group.children) if (o !== this.wall) o.visible = !on; for (const o of this.wall.children) if (o !== this.across.group && o !== this.flecks.group) o.visible = !on; }

  // {at, w, h, yaw, pitch, fov} for the director; up: an upright screen
  shot(name, o) {
    const up = this.show.cam.vh > this.show.cam.vw, p = (x, y, z) => this.group.localToWorld(V(x, y, z)), w = (x, y, z) => this.wall.localToWorld(V(x, y, z));
    const S = {
      window: { at: w(0, 2.26, 0), w: up ? 2.5 : 3.0, h: 2.75, yaw: PHI, pitch: 0.02, fov: 30 },
      room: up ? { at: p(0.02, 1.55, -0.5), w: 4.9, h: 4.2, yaw: 0.56, pitch: 0.27, fov: 32 } : { at: p(0.35, 1.72, -0.7), w: 6.6, h: 3.75, yaw: 0.3, pitch: 0.12, fov: 32 },
      bed: { at: p(1.72, 1.24, -0.5), w: up ? 2.7 : 3.4, h: 2.0, yaw: 0.2, pitch: 0.16, fov: 30 }, sill: { at: w(0.2, 1.85, 0), w: up ? 2.3 : 3.2, h: 2.0, yaw: PHI - 0.25, pitch: 0.08, fov: 30 },
      both: up ? { at: p(0.15, 1.35, -0.55), w: 4.1, h: 3.2, yaw: 0.6, pitch: 0.24, fov: 30 } : { at: p(0.2, 1.5, -0.6), w: 4.9, h: 2.7, yaw: 0.34, pitch: 0.12, fov: 30 },
      tales: { at: p(1.2, up ? 1.72 : 1.66, -0.2), w: up ? 2.9 : 4.4, h: 3.2, yaw: 0.12, pitch: 0.16, fov: 30 }, gate: { at: w(0.2, 2.15, 0), w: 1.5, h: 1.7, yaw: PHI, pitch: 0.0, fov: 42 },
      out: { at: w(0.5, 0.5, -10.9), w: up ? 4.6 : 8, h: 5, yaw: PHI, pitch: 0.13, fov: up ? 62 : 42 }, give: { at: this.cot.localToWorld(V(1.5, 1.18, -0.3)), w: up ? 2.1 : 2.7, h: 1.62, yaw: -0.06, pitch: 0.1, fov: 30 },
      tale: { at: p(1.55, 1.6, -0.4), w: up ? 2.7 : 3.8, h: 2.8, yaw: -0.1, pitch: 0.12, fov: 30 }, shelf: { at: p(1.15, 2.5, CZ), w: 2.4, h: 1.6, yaw: 0.1, pitch: 0.0, fov: 30 },
      book: { at: p(1.42, 1.22, 0.1), w: up ? 2.5 : 3.3, h: 2.15, yaw: 0.1, pitch: 0.3, fov: 30 }, street: { at: w(0.4, -1.9, -10.9), w: up ? 4.8 : 10, h: 5.2, yaw: PHI, pitch: 0.03, fov: up ? 62 : 44 },
      town: { at: w(5.4, -0.3, -9), w: up ? 11 : 20, h: 10.6, yaw: PHI + 0.12, pitch: 0.12, fov: 40 }
    }[name] || {};
    return Object.assign(S, o || {});
  }

  update(dt, t, wind) {
    if (!this.group.visible) return; this.t += dt; this._gaze(); for (const q of this.things) q.update(dt, t, wind); const T = this.t, S = this.show.sky; this.wax.material.emissiveIntensity = 0.62 * this.candle.k;
    this.aura.k.value = 0.5 * smooth(clamp01((this.show.cam.cam.position.distanceTo(this.flame) - 0.9) / 1.8)) * this.candle.k * (1 + 0.04 * Math.sin(T * 9) + 0.03 * Math.sin(T * 14.7));
    this.wall.updateWorldMatrix(true, false); const f = this.wall.localToWorld(this.flame.copy(FLAME)), k = this.on ? this.candle.lamp.want : 0; this.u.uWinM.value.copy(this.wall.matrixWorld).invert();
    if (this.across.group.visible) this.across.through((this._ey || (this._ey = V(0, 0, 0))).copy(this.show.cam.cam.position).applyMatrix4(this.u.uWinM.value), WIN.x0 - 0.05, WIN.x1 + 0.05); this.u.uWave.value.x = f.x; this.u.uWave.value.y = f.y;
    this.u.uWave.value.z = f.z;
    this.spot.position.set(f.x + 0.012 * Math.sin(T * 7.3), f.y + 0.02 + 0.014 * Math.sin(T * 9.1 + 1), f.z + 0.012 * Math.sin(T * 6.1 + 2)); this.spot.target.position.copy(this.group.position).add(this._tg || (this._tg = V(1.7, 1.2, -0.5)));
    this.spot.target.updateMatrixWorld(); const lit = k * smooth(clamp01(this.shown * 3)) * this.dim; this.spot.intensity = 11.5 * lit; this.candle.lamp.want = k * lerp(0.55, 1, this.dim); this.lull.want = this.on ? this.calm * (1 - this.air) : 0;
    if (this.on) {
      const e = clamp01(this.candle.k) * clamp01(this.shown * 1.5) * this.dim; S.hemi.color.copy(this.hemi[0]).lerp(this.hemi[2], e); S.hemi.groundColor.copy(this.hemi[1]).lerp(this.hemi[3], e); S.hemi.intensity = lerp(lerp(0.6, 0.85, e), 1.15, this.air);
      S.key.intensity = lerp(0.36, 1.25, this.air); S.orbScale = 0.95; S.orb.material.uniforms.uA.value = S.cur.orbA * smooth(clamp01(this.air * 1.6));
    }
    // the horse and the mobile are on springs; the draught in the curtains dies away
    const h = this._horse; h.v += (-h.a * 9 - h.v * 0.7) * dt; h.a += h.v * dt; this.rocker.rotation.z = h.a; this.rocker.position.x = -h.a * 0.5; const m = this._mob; m.v += (0.12 + 0.1 * Math.sin(T * 0.3) - m.v) * dt * 0.7; m.a += m.v * dt;
    this.mobile.rotation.set(Math.sin(T * 0.9) * 0.02, m.a, Math.cos(T * 0.7) * 0.02); this.draft.value *= Math.exp(-dt * 1.4);
    // her bed springs, four paws leave dimples, what she was given stays in her hands
    this.bounce *= Math.exp(-dt * 3.2); this.child.lift = 0.09 * this.bounce * Math.abs(Math.sin(T * 13)); const w = this.paws;
    if (w) {
      const c = w.cat, on = w.perch === w.quilt && !w.air && c.group.visible, p = this._pp || (this._pp = V(0, 0, 0));
      for (const i of [0, 1]) { const d = i ? -0.2 : 0.13; this.press(i, on ? p.set(c.pos.x + Math.cos(c.yaw) * d, 0, c.pos.z - Math.sin(c.yaw) * d) : null, 0.13, on ? 0.035 : 0); }
    }
    if (this.held) { this._hands(this.held.group.position); this.held.group.position.y += this.held.r * 1.5; } const tp = this.tip;
    if (tp && tp.c.k > 0 && tp.c.k < 1 && Math.random() < 0.7) { tp.c.tip(tp.p); tp.fx.one({ at: tp.p, kind: 'dot', color: '#ffe9b0', glow: 1, size: 0.035, spread: 0.2, life: 0.8 }); }
    // breath: quick and shallow awake, slow and deep asleep
    this.br += dt * TAU / lerp(2.6, 4.6, this.calm); this.uq.uBreath.value = lerp(0.01, 0.036, this.calm) * Math.sin(this.br); this.pendulum.rotation.z = 0.22 * Math.sin(T * 3.1);
    // toys that were touched
    for (const q of [this.bear, this.hare]) {
      if (q.h > 0 || q.v > 0) { q.v -= 9 * dt; q.h = Math.max(0, q.h + q.v * dt); if (q.h === 0) q.v = q.v < -0.8 ? -q.v * 0.42 : 0; } q.w = (q.w || 0) * Math.exp(-dt * 2.6); const j = q.w * Math.sin(T * 17); q.m.position.y = q.y + q.h;
      q.m.rotation.set(0, q.r + j * 0.35, j * 0.12); q.m.scale.set(0.84 + Math.abs(j) * 0.04, 0.84 - Math.abs(j) * 0.05, 0.84 + Math.abs(j) * 0.04);
    }
    const tr = this.train;
    if (tr.v > 0.01 || !tr.set) {
      tr.set = true; tr.v *= Math.exp(-dt * 0.42); tr.a += tr.v * dt;
      tr.cars.forEach((c, i) => { const a = tr.a - i * 0.268; c.position.set(-0.5 + Math.cos(a) * 1.3, 0, 0.85 + Math.sin(a) * 1.02); c.rotation.y = Math.atan2(-Math.cos(a) * 1.02, -Math.sin(a) * 1.3); });
    }
    const cu = this.cuckoo;
    if (cu.t < 2.4) { cu.t += dt; cu.m.visible = cu.t < 2.4; const e = smooth(clamp01(cu.t * 5)) * smooth(clamp01((2.3 - cu.t) * 5)); cu.m.position.z = CZ - 0.05 + 0.28 * e; cu.m.rotation.x = 0.5 * Math.pow(Math.max(0, Math.sin(cu.t * 5.6)), 2) * e; }
    const mo = this.mouse;
    if (mo.k < 1) {
      mo.k = Math.min(1, mo.k + dt / 2.6);
      const P = this._run || (this._run = new CatmullRomCurve3([V(1.35, 0, 0.42), V(0.9, 0, 0.98), V(0.2, 0, 0.35), V(-0.62, 0, 0.1), V(-1.25, 0, -0.42)])), e = mo.k < 0.22 ? mo.k * 0.7 : mo.k < 0.42 ? 0.154 : lerp(0.154, 1, (mo.k - 0.42) / 0.58),
        q = P.getPointAt(clamp01(e), this._rp || (this._rp = V(0, 0, 0))), d = P.getTangentAt(clamp01(e), this._rt || (this._rt = V(0, 0, 0)));
      mo.m.position.copy(q); mo.m.position.y = 0.012 * Math.abs(Math.sin(T * 26)) * (e === 0.154 ? 0 : 1); mo.m.rotation.y = Math.atan2(-d.z, d.x); mo.m.visible = mo.k < 0.99;
    }
  }
  dispose() { this.show.scene.remove(this.group, this.spot, this.spot.target); for (const l of [this.candle.lamp, this.lull, this._tl]) if (l) this.show.sky.unlamp(l); }
}
