// Magic cats — the world of clouds: clouds of carded wool that people live on, and far below them a sea of cut paper, islands stacked
// from card like the lines of a map, and mountains folded from one sheet, with snow. In this file, from the wool to the whole:
//
//   setHour            the hours of this world (a bluer morning, a more golden evening than elsewhere)
//   Cloud              a sculpted cushion one can stand on (`stand(x, z)`), covered with tufts of wool that turn to the camera, so that every edge
//                      is soft; `size` lets it swell and shrink to a wisp, `vel` makes it lean and trail; people and houses stand on `cloud.deck`
//   Below              sea, shore, villages, mountains, ships, birds, and the banks of cloud on the horizon; the clouds' shadows wander over it
//   Home, Suitcase     the yellow house and its garden: everything stands up out of the wool like a pop-up and can be packed again
//   Statue, Neighbour  the others, each busy with something; Crew: the girl, her cat who does not care, and how they walk and hop
//   Rain, Rainbow, Breeze, HighMeadow   the weather, and the thirsty meadow that blooms
//   Heavens            all of it together, for the chapter and for the page: `await new Heavens({ show }).build()`

import {
  Group, Mesh, BufferGeometry, BufferAttribute, Float32BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, Vector3, Vector4, Color, Sphere,
  Shape, ShapeGeometry, CircleGeometry, BoxGeometry, ConeGeometry, IcosahedronGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, PlaneGeometry,
  ShaderMaterial, InstancedMesh, Vector2, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, mergeGeometries
} from '../../vendor/three.min.js';
import { paper, U, shadowTwin, DoubleSide } from '../engine/shade.js';
import { canvas, picture, at, EDGE, tint, cut, outline } from '../world/kit.js';
import { solid, fence, ladder } from '../world/props.js';
import { Smoke, Halo } from '../world/fx.js';
import { House } from '../world/house.js';
import { Tree } from '../world/tree.js';
import { Doll } from '../actors/doll.js';
import { Cat } from '../actors/cat.js';
import { sculpt, field } from '../actors/sculpt.js';
import { rng, TAU, lerp, clamp, clamp01, smooth, ease, noise1 } from '../util.js';

export const ALT = 21;                                         // how high the clouds sail above the sea
// towards the sunset, to the right of it, and how the camera stands when it looks there
export const SUN = new Vector3(-0.727, 0, -0.687), SIDE = new Vector3(0.687, 0, -0.727), YAW = Math.atan2(0.727, 0.687);

// ── the hours of this world ── there is more air here than elsewhere: a bluer morning, a more golden evening
const HOURS = {
  morning: { top: '#3f86e4', mid: '#8cc3f8', low: '#dcedfb', glow: '#fff3d2', orb: '#fffbe6', key: '#fff1d4', kp: 2.8, kd: [0.72, 0.6, 0.35], hs: '#d6e8ff', hg: '#8fb2ea', hp: 1.45, air: 0.0052, mist: 0.12, sat: 1.12, vig: 0.2 },
  evening: { top: '#37399c', mid: '#cf5fa4', low: '#ffb489', glow: '#ffb653', orb: '#ffd680', key: '#ffcb8c', kp: 3.0, kd: [-0.84, 0.42, 0.34], hs: '#c4aaf8', hg: '#7a62c4', hp: 1.2, air: 0.0042, mist: 0.05, sat: 1.12, size: 5.6 },
  dusk: { of: 'evening', top: '#1c2070', mid: '#5b3f9c', low: '#f08a72', glow: '#ff9a4a', orb: '#ffc46a', dir: [-0.72, 0.035, -0.68], key: '#ffb98a', kp: 1.9, kd: [-0.84, 0.42, 0.34], hs: '#9f9af0', hg: '#5f58b4', hp: 1.15, air: 0.0042, mist: 0.05, stars: 0.85, sat: 1.12, size: 5.8 }
};
// the sky drifts to one of them (sec: 0 = at once); the base values are those of world/sky.js
export function setHour(sky, name, sec) {
  const h = HOURS[name] || {}, base = h.of || name; if (sec) sky.to(base, sec); else sky.set(base); const o = sec ? (sky.goal = sky._copy(sky.goal)) : sky.cur;
  for (const k in h) { if (k === 'of') continue; if (k === 'dir' || k === 'kd') o[k].set(...h[k]).normalize(); else if (o[k] instanceof Color) o[k].set(h[k]); else o[k] = h[k]; } if (!sec) sky.apply(sky.cur);
}

// ── wool ── four tufts on one picture: a soft body and a halo of fine curled fibres
let WOOL = null;
function wool() {
  if (WOOL) return WOOL; const n = 256, c = canvas(n * 2, n * 2), x = c.getContext('2d'), r = rng(31); x.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    x.save(); x.beginPath(); x.rect((k % 2) * n, (k >> 1) * n, n, n); x.clip(); x.translate((k % 2 + 0.5) * n, ((k >> 1) + 0.5) * n);
    const soft = (px, py, q, a) => { const g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, 'rgba(236,236,236,' + a + ')'); g.addColorStop(0.45, 'rgba(232,232,232,' + a * 0.62 + ')'); g.addColorStop(1, 'rgba(230,230,230,0)'); x.fillStyle = g; x.fillRect(px - q, py - q, 2 * q, 2 * q); };
    soft(0, 0, n * 0.37, 0.95); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = n * (0.08 + 0.13 * r()); soft(Math.cos(a) * d, Math.sin(a) * d, n * (0.14 + 0.1 * r()), 0.4); }
    for (let i = 0; i < 620; i++) {                             // fibres: most of them short curls inside, some reach out
      const a = r() * TAU, far = r() < 0.4, d = n * (far ? 0.12 + 0.16 * r() : 0.26 * Math.sqrt(r())), L = n * (0.05 + 0.13 * r()), b = a + (r() - 0.5) * (far ? 1.6 : 6), w = (r() - 0.5) * 2.4, px = Math.cos(a) * d, py = Math.sin(a) * d, v = Math.round(150 + 105 * Math.sqrt(r()));
      x.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.16 + 0.4 * r()) * (far ? 0.75 : 1) + ')'; x.lineWidth = 0.8 + 1.1 * r(); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(b) * L * 0.6, py + Math.sin(b) * L * 0.6, px + Math.cos(b + w) * L, py + Math.sin(b + w) * L); x.stroke();
    }
    x.globalCompositeOperation = 'destination-in'; const m = x.createRadialGradient(0, 0, n * 0.34, 0, 0, n * 0.49); m.addColorStop(0, '#fff'); m.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = m; x.fillRect(-n / 2, -n / 2, n, n); x.restore();
  }
  WOOL = picture(c, { aniso: 2 }); WOOL.userData.keep = true; return WOOL;
}

// The body of a cloud as soft volumes: a cushion whose top is level (y = 0 in the middle: that is where people live), a ring of
// billows round it, high behind and low in front so that the view stays open, and a heavy belly.
function billows(o) {
  const r = rng(o.seed * 7 + 1), W = o.w / 2, D = o.d / 2, H = o.h, P = [], E = (x, y, z, a, b, c, k) => P.push({ b: 0, e: [x, y, z], r: [a, b, c], k });
  if (!o.live) {                                               // nobody lives here: just a heap of billows
    const n = 6 + Math.round(o.w * 0.7); E(0, -H * 0.1, 0, W * 0.6, H * 0.44, D * 0.62, H * 0.3);
    for (let i = 0; i < n; i++) { const a = (i + r() * 0.7) / n * TAU, q = H * (0.26 + 0.17 * r()); E(Math.cos(a) * (W - q) * (0.72 + 0.28 * r()), -H * 0.2 + r() * H * 0.12, Math.sin(a) * (D - q * 0.8) * 0.8, q * 1.15, q * 0.9, q, H * 0.2); }
    for (let i = 0; i < 4; i++) { const u = r() * 1.2 - 0.6, q = H * (0.3 + 0.16 * r()); E(u * W * 0.8, H * (0.16 + 0.14 * r()), (r() - 0.6) * D * 0.5, q * 1.05, q, q, H * 0.2); }
    return P;
  }
  E(0, -H * 0.36, 0, W * 0.74, H * 0.36, D * 0.76, H * 0.16);
  const n = Math.round(9 + o.w * 0.5); for (let i = 0; i < n; i++) {
    const a = (i + (r() - 0.5) * 0.5) / n * TAU, back = 0.5 - 0.5 * Math.sin(a), q = H * (0.22 + 0.08 * r() + 0.13 * back); // (a = −90° is the far side)
    E(Math.cos(a) * (W - q * 1.05), -H * (0.13 + 0.2 * r() * (1 - back)) - q * 0.92 * (1 - back) + back * back * H * 0.1, Math.sin(a) * (D - q * 0.9), q * 1.18, q * 0.92, q * 1.05, H * 0.17);
  }
  for (let i = 0; i < 5; i++) { const a = Math.PI * (1.12 + 0.76 * (i + r() * 0.6) / 5), q = H * (0.26 + 0.16 * r()) * (o.tall || 1); E(Math.cos(a) * W * 0.68, H * (0.02 + 0.2 * r()) * (o.tall || 1), Math.sin(a) * D * 0.74, q * 1.1, q, q * 0.9, H * 0.18); }
  for (let i = 0; i < 6; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.55, q = H * (0.28 + 0.14 * r()); E(Math.cos(a) * W * d, -H * (0.6 + 0.12 * r()), Math.sin(a) * D * d, q * 1.35, q * 0.85, q * 1.2, H * 0.2); }
  return P;
}

// how a cloud moves: it swells from its middle, leans into the wind, and its edges are left a little behind
const DRIFT = 'uniform float uSize, uFluff; uniform vec2 uHeart; uniform vec3 uSail; uniform vec4 uBox; vec3 mcDrift(vec3 p) { float s = mix(0.12, 1.0, uSize); p.xz = uHeart * (1.0 - s) + p.xz * s; p.y *= mix(0.2, 1.0, uSize); float e = clamp(length(p.xz) / uBox.x, 0.0, 1.4), t = uTime * (1.0 - uStill); p -= uSail * e * e * uBox.x * 0.085; p.y += sin(t * 0.9 + p.x * 0.8 + uBox.w) * 0.035 * e + sin(t * 0.63 + p.z * 1.1 + uBox.w * 2.0) * 0.03 * e; return p; }';
const LINING = 'vec3 sv = normalize(vWPos - uCamW[3].xyz); float back = pow(max(dot(sv, uMoonDir), 0.0), 3.0), rimw = 1.0 - saturate(dot(normalize(vViewPosition), normal)), under = saturate(-(uCamW * vec4(normal, 0.0)).y * 0.8 + 0.12); outgoingLight = mix(outgoingLight, outgoingLight * uTint, vShade * 0.85); outgoingLight += uBounce * (0.3 + 0.7 * under) * (0.35 + 0.65 * vShade); outgoingLight += uMoonGlow * (back * (0.07 + 2.0 * rimw * rimw * rimw) + 0.1 * rimw * rimw) * uLining;';

// the colour of the hollows and what the sea throws back from below: one pair for all clouds, it follows the hour
export const LIGHT = { tint: { value: new Color('#86aaf2') }, bounce: { value: new Color('#22406e') }, lining: { value: 1 } };

export class Cloud {
  // {x, y, z, w, d, h, seed, live: people live on it (level top), tall: height of the billows behind, tier, cell, tufts: density}
  constructor(o) {
    this.o = o; const tier = o.tier || { name: 'high' }, low = tier.name === 'low', mid = tier.name === 'mid', cell = (o.cell || 0.16) * (low ? 1.35 : mid ? 1.15 : 1);
    this.group = new Group(); this.pos = this.group.position; this.pos.set(o.x || 0, o.y || 0, o.z || 0); this.body = new Group(); this.group.add(this.body); this.deck = new Group(); this.group.add(this.deck);
    const P = billows(o), s = sculpt(P, { bones: 1, cell }), f = this.f = field(P), n = s.count, shade = new Float32Array(n), X = s.position, N = s.normal, H = o.h;
    for (let i = 0; i < n; i++) { const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]; let q = 0; for (const [d, w] of [[0.12, 0.5], [0.3, 0.32], [0.65, 0.18]]) { const e = d * H * 0.5; q += w * clamp01(1 - f(x + a * e, y + b * e, z + c * e) / e); } shade[i] = clamp01(q * 1.5 + 0.55 * clamp01(-b * 0.8 + 0.1) * smooth(clamp01((-H * 0.12 - y) / (H * 0.6)))); }
    this.u = { uSize: { value: 1 }, uFluff: { value: 1 }, uHeart: { value: new Vector2(...(o.heart || [0, 0])) }, uHut: { value: [new Vector4(0, 0, -9, -9), new Vector4(0, 0, -9, -9)] }, uSail: { value: new Vector3() }, uBox: { value: new Vector4(Math.max(o.w, o.d) / 2, H, 0, (o.seed || 1) * 1.7) }, uLining: LIGHT.lining, uTint: LIGHT.tint, uBounce: LIGHT.bounce };
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(X, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('aShade', new BufferAttribute(shade, 1)); g.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setIndex(new BufferAttribute(s.index, 1)); g.boundingSphere = new Sphere(new Vector3(0, -H * 0.2, 0), Math.max(o.w, o.d) * 0.75);
    const vert = { wind: true, pars: 'attribute float aShade; varying float vShade; ' + DRIFT, begin: 'vShade = aShade; transformed = mcDrift(position);' }, frag = { pars: 'varying float vShade; uniform float uLining; uniform vec3 uTint, uBounce;', end: LINING };
    this.core = new Mesh(g, paper({ color: '#f4f6fc', vertexColors: true, grain: 0.5, scale: 0.9, wrap: 0.75, rim: 0.15, thin: 0.25, vert, frag, uniforms: this.u, key: 'cloud' })); this.core.receiveShadow = true; this.core.castShadow = o.cast !== false; this.core.customDepthMaterial = shadowTwin({ wind: true, pars: DRIFT, begin: 'transformed = mcDrift(position);' }, this.u); this.body.add(this.core);
    this._tufts(s, shade, low ? 0.5 : mid ? 0.72 : 1); this.info = n + ' v ' + s.index.length / 3 + ' t ' + this.count + ' tufts';
    this.t = (o.seed || 1) * 3.7; this.vel = new Vector3(); this.lean = new Vector3(); this.size = 1; this.k = 1; this.bob = o.bob === undefined ? 0.07 : o.bob; this.sp = { x: 0, v: 0 }; this.yaw = o.yaw || 0;
  }
  // tufts, spread evenly over the skin, far ones first
  _tufts(s, shade, dens) {
    const o = this.o, r = rng(o.seed * 13 + 5), X = s.position, N = s.normal, I = s.index, step = (o.step || 0.3) / Math.sqrt(dens) * Math.pow(o.h / 2.2, 0.55), size = step * (o.puff || 1.75), cum = []; let A = 0;
    for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2]; A += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; cum.push(A); }
    const grid = new Map(), key = (x, y, z) => Math.floor(x / step) + ',' + Math.floor(y / step) + ',' + Math.floor(z / step), L = [], tries = Math.round(A / (step * step) * 5);
    for (let k = 0; k < tries; k++) {
      const u = r() * A; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < u) lo = m + 1; else hi = m; }
      const a = I[lo * 3], b = I[lo * 3 + 1], c = I[lo * 3 + 2]; let p = r(), q = r(); if (p + q > 1) { p = 1 - p; q = 1 - q; } const w = 1 - p - q, mix = (V, j) => V[a * 3 + j] * w + V[b * 3 + j] * p + V[c * 3 + j] * q, x = mix(X, 0), y = mix(X, 1), z = mix(X, 2);
      let ok = true; const gx = Math.floor(x / step), gy = Math.floor(y / step), gz = Math.floor(z / step); for (let i = -1; i < 2 && ok; i++) for (let j = -1; j < 2 && ok; j++) for (let l = -1; l < 2 && ok; l++) { const e = grid.get((gx + i) + ',' + (gy + j) + ',' + (gz + l)); if (e) for (const t of e) if (Math.hypot(t.x - x, t.y - y, t.z - z) < step) { ok = false; break; } } if (!ok) continue;
      const t = { x, y, z, nx: mix(N, 0), ny: mix(N, 1), nz: mix(N, 2), s: size * (0.75 + 0.55 * r()) * (o.live ? 1 - 0.62 * smooth(clamp01((mix(N, 1) - 0.72) / 0.2)) * smooth(clamp01((0.86 - Math.hypot(x / (o.w / 2), z / (o.d / 2))) / 0.16)) * (y < 0.25 ? 1 : 0) : 1), a: shade[a] * w + shade[b] * p + shade[c] * q }; const h = key(x, y, z); if (grid.has(h)) grid.get(h).push(t); else grid.set(h, [t]); L.push(t);
    }
    L.sort((a, b) => a.z - b.z); const m = this.count = L.length, at = new Float32Array(m * 4), no = new Float32Array(m * 4), lk = new Float32Array(m * 4); L.forEach((t, i) => { const e = t.s * 0.16; at.set([t.x + t.nx * e, t.y + t.ny * e, t.z + t.nz * e, t.s], i * 4); no.set([t.nx, t.ny, t.nz, r() * TAU], i * 4); lk.set([t.a, Math.floor(r() * 4), r(), 0], i * 4); });
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); g.setAttribute('aNor', new InstancedBufferAttribute(no, 4)); g.setAttribute('aLook', new InstancedBufferAttribute(lk, 4)); g.instanceCount = m; g.boundingSphere = this.core.geometry.boundingSphere;
    const vert = { wind: true, pars: 'attribute vec4 aAt, aNor, aLook; varying vec4 vT; varying vec2 vQ; varying float vShade; uniform vec4 uHut[2]; ' + DRIFT, normal: 'objectNormal = aNor.xyz;',
      begin: 'transformed = mcDrift(aAt.xyz); vOPos = aAt.xyz; vShade = aLook.x; float ca = cos(aNor.w + sin(uTime * (1.0 - uStill) * 0.35 + aLook.z * 40.0) * 0.16), sa = sin(aNor.w); vec2 qr = vec2(ca * position.x - sa * position.y, sa * position.x + ca * position.y); vT.xy = (vec2(mod(aLook.y, 2.0), floor(aLook.y * 0.5)) + 0.5 + qr * 0.5) * 0.5; vQ = position.xy;',
      project: 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); vec3 tn = normalize(normalMatrix * objectNormal), tv = normalize(-mvPosition.xyz); float fc = dot(tn, tv), ts = aAt.w * uFluff * mix(0.45, 1.0, uSize) * mix(1.12, 0.86, clamp(fc, 0.0, 1.0)) * step(-0.45, fc); for (int i = 0; i < 2; i++) { vec2 hd = max(abs(transformed.xz - uHut[i].xy) - uHut[i].zw, 0.0); ts *= smoothstep(0.05, 0.42, length(hd)); } vT.z = mix(1.0, 0.62, clamp(fc, 0.0, 1.0)); vT.w = aLook.z; mvPosition.xy += position.xy * ts; mvPosition.xyz += tv * ts * 0.35; gl_Position = projectionMatrix * mvPosition;' };
    const frag = { pars: 'varying vec4 vT; varying vec2 vQ; varying float vShade; uniform sampler2D uWool; uniform float uLining; uniform vec3 uTint, uBounce;', color: 'if (dot(vQ, vQ) > 0.98) discard; vec4 wt = texture2D(uWool, vT.xy); diffuseColor.rgb *= 0.8 + 0.24 * wt.r + 0.05 * vT.w; diffuseColor.a = wt.a * vT.z; if (diffuseColor.a < 0.16) discard;', normal: 'normal = normalize(normal + vec3(vQ * 0.7, 0.0));', end: LINING };
    this.fluff = new Mesh(g, paper({ color: '#f6f8fd', grain: 0, wrap: 0.75, rim: 0.12, thin: 0.25, transparent: true, vert, frag, uniforms: Object.assign({ uWool: { value: wool() } }, this.u), key: 'tuft' })); this.fluff.receiveShadow = true; this.fluff.renderOrder = 3; this.body.add(this.fluff);
  }
  // spirals of blue yarn on the roundest billows of the front, as Inese draws them in the angel's hair
  yarn(n, R) {
    const f = this.f, o = this.o, W = o.w / 2, H = o.h, geo = [], P = new Vector3(), e = 0.02, hit = (x, y) => { let z = o.d * 0.9; for (let k = 0; k < 60; k++) { const d = f(x, y, z); if (d < 0.006) return z; if (z < 0) break; z -= Math.max(0.01, d * 0.8); } return null; }, spots = [], L = []; R = R || H * 0.16;
    for (let i = 0; i <= 26; i++) for (let j = 0; j <= 7; j++) { const x = lerp(-W * 0.86, W * 0.86, i / 26), y = lerp(-H * 0.66, -H * 0.2, j / 7), z = hit(x, y); if (z === null) continue; let m = 0; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, q = hit(x + Math.cos(a) * R, y + Math.sin(a) * R); m = Math.max(m, q === null ? 9 : Math.abs(q - z)); } L.push([m, x, y]); } L.sort((a, b) => a[0] - b[0]);
    for (const q of L) { if (spots.length >= n) break; if (spots.every((c) => Math.hypot(c[1] - q[1], c[2] - q[2]) > W * 0.42)) spots.push(q); }
    spots.forEach(([, x0, y0], j) => { const pts = [], s = j % 2 ? -1 : 1, r0 = R * (0.85 + 0.3 * ((j * 7) % 3) / 2); for (let i = 0; i <= 46; i++) { const u = i / 46, a = u * TAU * 2.4 * s + x0 * 3, q = r0 * (0.1 + 0.9 * u), x = x0 + Math.cos(a) * q, y = y0 + Math.sin(a) * q, z = hit(x, y); if (z === null) continue; P.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); pts.push(new Vector3(x + P.x * 0.34, y + P.y * 0.34, z + P.z * 0.34)); } if (pts.length > 8) geo.push(new TubeGeometry(new CatmullRomCurve3(pts), 90, 0.022, 5)); });
    if (geo.length) { const c = new Color('#7fa9f0'), y = mergeGeometries(geo), m = y.attributes.position.count, old = this.core.geometry; y.deleteAttribute('uv'); y.setAttribute('aShade', new Float32BufferAttribute(new Float32Array(m), 1)); y.setAttribute('color', new Float32BufferAttribute(Array.from({ length: m * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); if (old.index.array instanceof Uint32Array !== y.index.array instanceof Uint32Array) for (const q of [old, y]) q.setIndex(new BufferAttribute(new Uint32Array(q.index.array), 1)); const g = mergeGeometries([old, y]); g.boundingSphere = old.boundingSphere; this.core.geometry = g; } return this;
  }
  // where feet stand on the wool at (x, z), in the cloud's own space
  stand(x, z) { const y = this.top(x, z), e = Math.hypot(x / (this.o.w / 2), z / (this.o.d / 2)); return (y === null ? 0 : y) + lerp(0.07, 0.3, smooth(clamp01((e - 0.7) / 0.18))); }
  // the height of the wool at (x, z), in the cloud's own space (null: beside it)
  top(x, z) { const f = this.f, H = this.o.h; let y = H * 1.6; for (let i = 0; i < 40 && y > -H; i++) { const d = f(x, y, z); if (d < 0.004) return y; y -= Math.max(0.01, d * 0.8); } return null; }
  // a house stands here (i: 0 or 1): no tufts against its walls
  hut(i, x, z, hw, hd) { this.u.uHut.value[i].set(x, z, hw, hd); }
  squash(v) { this.sp.v += v; }
  update(dt) {
    this.t += dt; const u = this.u, g = this.group, s = this.sp; this.k += (this.size - this.k) * (1 - Math.exp(-dt * 3)); s.v += (-s.x * 60 - s.v * 5.5) * dt; s.x += s.v * dt; u.uSize.value = this.k; u.uSail.value.lerp(this.vel, 1 - Math.exp(-dt * 1.6)).clampLength(0, 5.5); const l = u.uSail.value;
    g.rotation.set(l.z * 0.014 + Math.sin(this.t * 0.5) * 0.008, this.yaw, -l.x * 0.014 + Math.sin(this.t * 0.43 + 1) * 0.01); this.body.scale.set(1 + s.x * 0.1, 1 - s.x * 0.2, 1 + s.x * 0.1); this.body.position.y = this.deck.position.y = Math.sin(this.t * 0.8) * this.bob - s.x * 0.12;
  }
}

// ── far below ── everything is cut from sheets of card and stacked, one mesh for all of it
// the shadows of the clouds wander over land and sea: x, z, radius, strength
export const SHADOWS = { value: Array.from({ length: 12 }, () => new Vector4(0, 0, 1, 0)) };
const SHADOW_GLSL = 'uniform vec4 uShadow[12]; float mcShadow(vec2 p) { float s = 1.0; for (int i = 0; i < 12; i++) { vec4 c = uShadow[i]; if (c.w > 0.01) { float d = length((p - c.xy) / vec2(1.35, 1.0)) / c.z; s *= 1.0 - c.w * smoothstep(1.15, 0.3, d); } } return s; }';
const CARD_PARS = 'varying float vCut;', CARD = 'if (vCut > -0.5) { float cu = (vOPos.x - vOPos.z * 0.7) * 8.0, cw = fwidth(cu), cv = vCut - 0.5 - 0.33 * sin(cu), ce = max(fwidth(vCut) * 1.4, 0.05), ln = smoothstep(ce * 2.4, ce, abs(cv)) * 0.5 + smoothstep(0.4, 0.44, abs(vCut - 0.5)) * 0.25; diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.68, 0.54), ln * smoothstep(1.6, 0.5, cw)); } ';
const DIM = 'diffuseColor.rgb *= mix(vec3(0.56, 0.64, 0.92), vec3(1.0), mcShadow(vWPos.xz));';

class Stack {                                                 // collects coloured triangles
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.col = new Color(); }
  _v(x, y, z, a, b, c, q, k, e) { this.p.push(x, y, z); this.n.push(a, b, c); this.c.push(q.r * k, q.g * k, q.b * k); this.e.push(e === undefined ? -1 : e); }
  // a sheet cut along an outline [[x, z], …], from height y0 to y1: painted on top, the cut edge cream; `under`: the colour of the
  // sheet below, on which it throws a soft shadow
  sheet(pts, y0, y1, top, o) {
    o = o || {}; let A = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; A += p[0] * -q[1] + q[0] * p[1]; } if (A < 0) pts = pts.slice().reverse();
    const sh = new Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], -p[1]) : sh.moveTo(p[0], -p[1]))); const g = new ShapeGeometry(sh), P = g.attributes.position, I = g.index, c = this.col.set(top), n = pts.length;
    for (let i = 0; i < I.count; i++) { const v = I.getX(i); this._v(P.getX(v), y1, -P.getY(v), 0, 1, 0, c, 1); } g.dispose();
    if (o.under) { const u = new Color(o.under), w = o.shadow || 0.5, h = y0 + 0.012, K = [0.62, 0.62, 1, 0.62, 1, 1]; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], na = nrm(pts[(i + n - 1) % n], b), nb = nrm(a, pts[(i + 2) % n]), A2 = [a[0] + na[0] * w, a[1] + na[1] * w], B2 = [b[0] + nb[0] * w, b[1] + nb[1] * w]; [a, b, B2, a, B2, A2].forEach((q, k) => this._v(q[0], h, q[1], 0, 1, 0, u, K[k])); } }
    const e = this.col.set(o.edge || EDGE), thick = y1 - y0 > 0.3; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], q = nrm(a, b); [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]].forEach(([v, y]) => this._v(v[0], y, v[1], q[0], 0.45, q[1], e, y === y0 ? 0.8 : 1.04, thick ? (y === y0 ? 0 : 1) : -1)); }
    return this;
  }
  add(g, c, m, k) { const q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m); const P = q.attributes.position, N = q.attributes.normal, col = this.col.set(c); for (let i = 0; i < P.count; i++) this._v(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), col, k || 1); q.dispose(); return this; }
  geo() { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3)); g.setAttribute('aCut', new Float32BufferAttribute(this.e, 1)); this.p = this.n = this.c = this.e = null; return g; }
  mesh(o) { const m = new Mesh(this.geo(), paper(Object.assign({ vertexColors: true, grain: 0.9, crayon: 0.28, scale: 0.16, wrap: 0.4, rim: 0.1, key: 'below', uniforms: { uShadow: SHADOWS }, vert: { pars: 'attribute float aCut; varying float vCut;', begin: 'vCut = aCut;' }, frag: { pars: SHADOW_GLSL + CARD_PARS, color: CARD + DIM } }, o || {}))); m.frustumCulled = false; return m; }
}
const nrm = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };      // outward direction of an edge
// an uneven round outline; a smooth line through points; a strip along a line
const blob = (cx, cz, rx, rz, seed, wob, n) => Array.from({ length: n || 40 }, (_, i) => { const a = i / (n || 40) * TAU, k = 1 + (wob === undefined ? 0.2 : wob) * (noise1(Math.cos(a) * 1.6 + 7, seed) + 0.5 * noise1(Math.sin(a) * 3.1 + Math.cos(a) * 1.3, seed + 5)); return [cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]; });
const curve = (p, m) => { const o = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < m; k++) { const t = k / m, u = t * t, v = u * t; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * v))); } } o.push(p[p.length - 1]); return o; };
const strip = (p, w, w1) => { const L = [], R = []; p.forEach((q, i) => { const n = nrm(p[Math.max(0, i - 1)], p[Math.min(p.length - 1, i + 1)]), k = lerp(w, w1 === undefined ? w : w1, i / (p.length - 1)) / 2; L.push([q[0] + n[0] * k, q[1] + n[1] * k]); R.unshift([q[0] - n[0] * k, q[1] - n[1] * k]); }); return L.concat(R); };

const LAND = { sand: '#f8e6b8', green: ['#c9e07a', '#9fce5e', '#79b856', '#5aa257', '#4a8d5e'], shallow: ['#62bfd0', '#9adfd6'] };
const TREES = ['#2f8a4e', '#3fa058', '#59b35a', '#227a52', '#8cc255'], ROOFS = ['#d9523f', '#e0703f', '#c9473c', '#e9a03f', '#4f7fae'], WALLS = ['#fff6e6', '#ffe6c4', '#f7d3d8', '#e4ecff'];
const CONE = new ConeGeometry(1, 1, 6), BALL = new IcosahedronGeometry(1, 1), STICK = new CylinderGeometry(0.06, 0.09, 0.4, 4, 1, true), BOX = new BoxGeometry(1, 1, 1), ROOF = new CylinderGeometry(0.62, 0.62, 1, 3, 1).rotateX(Math.PI / 2).rotateY(Math.PI / 2); for (const g of [CONE, BALL, STICK, BOX, ROOF]) g.userData.keep = true;
function tree(S, x, y, z, s, r) { const c = TREES[Math.floor(r() * TREES.length)]; if (r() < 0.55) { S.add(CONE, c, at(x, y + s * 0.62, z, 0, r() * 3, 0, s * 0.42, s * 0.95, s * 0.42)); S.add(CONE, tint(c, 0.05), at(x, y + s, z, 0, r() * 3, 0, s * 0.3, s * 0.7, s * 0.3)); } else { S.add(BALL, c, at(x, y + s * 0.62, z, 0, r() * 3, 0, s * 0.44, s * 0.46, s * 0.44)); S.add(STICK, '#7a5238', at(x, y + s * 0.15, z, 0, 0, 0, s)); } }
function hut(S, x, y, z, s, r) { const a = (r() - 0.5) * 1.2, w = s * (0.8 + r() * 0.5), h = s * (0.55 + r() * 0.4); S.add(BOX, WALLS[Math.floor(r() * 4)], at(x, y + h / 2, z, 0, a, 0, w, h, s * 0.7)); S.add(ROOF, ROOFS[Math.floor(r() * 5)], at(x, y + h + s * 0.14, z, 0, a, 0, w * 1.12, s * 0.62, s * 0.74)); }

// an island: two rings of shallow water (in a mesh of their own, they change with the hour), a beach, and meadows stacked like the
// lines of a map
function island(S, W, x, z, r, seed, o) {
  o = o || {}; const q = rng(seed * 11), rz = r * (o.flat || 0.72), n = o.layers || 3, G = LAND.green, d0 = o.dark || 0; W.sheet(blob(x, z, r * 1.62, rz * 1.7, seed, 0.18), 0, 0.05, LAND.shallow[0], { edge: LAND.shallow[1] }); W.sheet(blob(x, z, r * 1.3, rz * 1.34, seed, 0.19), 0.05, 0.1, LAND.shallow[1], { edge: '#e6fbf4' }); S.sheet(blob(x, z, r, rz, seed, 0.2), 0.1, 0.42, LAND.sand, { under: LAND.shallow[1], shadow: 0.6 });
  let y = 0.42, k = 0.82, below = LAND.sand; const cx = x + (q() - 0.5) * r * 0.2, cz = z - rz * 0.06, top = []; for (let i = 0; i < n; i++) { const h = 0.4 + 0.12 * i, c = G[Math.min(4, i + d0)]; S.sheet(blob(lerp(x, cx, i / n), lerp(z, cz, i / n), r * k, rz * k, seed + i, 0.2), y, y + h, c, { under: below, shadow: 0.4 }); below = c; y += h; top.push([k * 0.86, y]); k *= 0.72; }
  const m = Math.round(r * r * (o.trees === undefined ? 2 : o.trees)); for (let i = 0; i < m; i++) { const a = q() * TAU, d = 0.7 * Math.sqrt(q()), e = top.filter((t) => d < t[0]).pop(); if (e) tree(S, x + Math.cos(a) * d * r, e[1], z + Math.sin(a) * d * rz, 0.5 + q() * 0.45, q); }
  return y;
}

export class Below {
  constructor(o) {
    this.group = new Group(); const r = rng(41), S = new Stack(), W = new Stack(), tier = o.tier || { name: 'high' }, dens = tier.name === 'high' ? 1 : tier.name === 'mid' ? 0.7 : 0.45, G = LAND.green;
    this.u = { uSeaA: { value: new Color() }, uSeaB: { value: new Color() }, uSeaC: { value: new Color() }, uCrest: { value: new Color() }, uRoad: { value: 1 }, uShadow: SHADOWS }; this.shoal = { value: new Color(1, 1, 1) }; this.shoalK = { value: 0 };
    const sg = new CircleGeometry(390, 72); sg.rotateX(-Math.PI / 2); this.sea = new Mesh(sg, paper({ color: '#ffffff', grain: 0, wrap: 0.6, rim: 0, key: 'sea', uniforms: this.u, frag: SEA })); this.sea.frustumCulled = false; this.sea.renderOrder = -2; this.group.add(this.sea);
    // ── the shore ── sand, then meadow upon meadow, rising to the right and to the back
    const C = this.coast = (z, off) => { const far = clamp01(-z / 200); return 5 + Math.sin(z * 0.075 + 0.6) * 7 + Math.sin(z * 0.031) * 9 - far * 12 + (off || 0); };
    const line = (off, wob, seed) => { const p = []; for (let z = 40; z > -250; z -= z > -110 ? 2.6 : 8) p.push([C(z, off * (1 - clamp01(-z / 200) * 0.35)) + noise1(z * 0.13, seed) * wob + noise1(z * 0.37, seed + 3) * wob * 0.45, z]); const q = curve(p, 3); q.push([330, -250], [330, 40]); return q; };
    W.sheet(line(-8, 2.6, 3), 0, 0.05, LAND.shallow[0], { edge: LAND.shallow[1] }); W.sheet(line(-3.9, 1.7, 4), 0.05, 0.1, LAND.shallow[1], { edge: '#e6fbf4' }); S.sheet(line(0, 1.2, 5), 0.1, 0.5, LAND.sand, { under: LAND.shallow[1], shadow: 0.9 });
    S.sheet(line(2.6, 1.4, 6), 0.5, 1.0, G[0], { under: LAND.sand, shadow: 0.6 }); S.sheet(line(15, 4, 7), 1.0, 1.6, G[1], { under: G[0], shadow: 0.7 }); S.sheet(line(33, 6, 8), 1.6, 2.4, G[2], { under: G[1], shadow: 0.9 });
    const lift = (off) => (off > 33 ? 2.4 : off > 16 ? 1.6 : 1.0);
    // a river out of the mountains, a yellow road from village to village
    const river = curve([[52, -50], [40, -47], [33, -52], [25, -49], [18, -54], [C(-56, 6), -55], [C(-58, -3), -58]], 8); S.sheet(strip(river, 0.8, 2.6), 1.6, 1.66, '#6cc3d6', { edge: '#e6fbf4' }); S.sheet(strip(river.slice(24), 1.8, 2.8), 0.98, 1.05, '#6cc3d6', { edge: '#e6fbf4' });
    const road = []; for (let z = 10; z > -128; z -= 5) road.push([C(z, 7.5 + Math.sin(z * 0.2) * 1.3), z]); S.sheet(strip(curve(road, 4), 0.42), 1.0, 1.04, '#f6e7a4', { edge: '#e3cf83' });
    // fields, sewn on like patches
    const F = ['#f4e070', '#e9f096', '#dfcc5e', '#8ac65e', '#f3bf64', '#bcdc6e'];
    for (let i = 0; i < 84; i++) { const z = 4 - Math.pow(r(), 1.1) * 120, off = 10 + r() * 34, x = C(z, off), w = 1.6 + r() * 2.8, h = 1.3 + r() * 2, a = (r() - 0.5) * 0.9, y = lift(off - 2.5), c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + u * c - v * s, z + u * s + v * c], q = F[Math.floor(r() * F.length)], q2 = tint(q, -0.08); S.sheet([P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2)], y, y + 0.06, q); for (let k = 0; k < 4; k++) { const v = -h / 2 + h * (k + 0.5) / 4; S.sheet([P(-w / 2 + 0.12, v - 0.06), P(w / 2 - 0.12, v - 0.06), P(w / 2 - 0.12, v + 0.06), P(-w / 2 + 0.12, v + 0.06)], y + 0.06, y + 0.07, q2, { edge: q2 }); } }
    // villages by the bays, woods between them
    for (const [z, off, n] of [[-20, 7, 9], [-36, 5.5, 13], [-62, 8, 12], [-88, 7, 10], [-116, 9, 9]]) { const x = C(z, off); for (let i = 0; i < n; i++) hut(S, x + (r() - 0.5) * 7, 1.0, z + (r() - 0.5) * 5, 0.66 + r() * 0.26, r); S.add(BOX, '#fff6e6', at(x, 1.9, z, 0, 0.3, 0, 0.5, 1.9, 0.5)); S.add(CONE, '#4f7fae', at(x, 3.4, z, 0, 0.3, 0, 0.46, 1.2, 0.46)); }
    for (let i = 0; i < 620 * dens; i++) { const z = 14 - Math.pow(r(), 0.85) * 140, off = 4.5 + r() * 48, x = C(z, off) + r(); if (noise1(x * 0.13 + z * 0.09, 9) + noise1(z * 0.21, 4) * 0.5 < 0.02) continue; tree(S, x, lift(off - 1.5), z, 0.6 + r() * 0.55, r); }
    // islands out at sea
    for (const [x, z, R, seed, q] of [[-13, -36, 5, 5, { layers: 3 }], [-33, -52, 8, 9, { layers: 4, dark: 1 }], [-9, -78, 5, 13, { layers: 2 }], [-56, -38, 5.4, 17, { layers: 3 }], [-28, -104, 9, 21, { layers: 4, trees: 1 }], [-78, -84, 11, 25, { layers: 4, dark: 1, trees: 1 }], [-108, -52, 8, 29, { layers: 3, trees: 1 }], [-52, -146, 13, 33, { layers: 4, trees: 0.6 }], [-31, -18, 4.2, 37, { layers: 2 }], [-140, -110, 12, 41, { layers: 3, trees: 0.6 }], [-24, 9, 5, 45, { layers: 3 }]]) island(S, W, x, z, R, seed, Object.assign(q, { trees: (q.trees || 2) * dens }));
    { // a lighthouse on the nearest one
      const x = -16, z = -35.4, y = 0.82; for (let i = 0; i < 5; i++) S.add(new CylinderGeometry(0.36 - i * 0.036, 0.39 - i * 0.036, 0.56, 12), i % 2 ? '#e0483c' : '#fffaf0', at(x, y + 0.28 + i * 0.56, z)); S.add(new CylinderGeometry(0.2, 0.2, 0.36, 10), '#ffe58a', at(x, y + 2.96, z)); S.add(CONE, '#c9473c', at(x, y + 3.4, z, 0, 0, 0, 0.36, 0.5, 0.36)); this.light = new Vector3(x, y + 2.96, z); hut(S, -11.6, 1.3, -36, 0.8, r); hut(S, -10.4, 0.82, -34.8, 0.7, r); }
    // the high meadow: terraces up to a green shoulder of the mountain, just under the road of the clouds
    const M = MEADOW, N = 15, g0 = new Color('#6fb052'), g1 = new Color('#a9b78a'), hx = (k) => '#' + g0.clone().lerp(g1, k / N).getHexString(); for (let k = 0, y = 2.4; k < N; k++) {
      const h = (M.y - 0.4 - 2.4) / N, q = 1 - k / (N - 1), R = M.r + 0.8 + 12 * Math.pow(q, 1.25), P = blob(M.x + q * 3, M.z - q * 2, R, R * 0.8, 60 + (k >> 2), 0.15 + 0.02 * (k % 3), 52); S.sheet(P, y, y + h, hx(k), { under: k ? hx(k - 1) : G[2], shadow: 0.45, edge: k % 2 ? '#fdf8ee' : '#efe6d6' }); y += h;
      for (let i = 0; i < 12 * dens; i++) { const [px, pz] = P[Math.floor(r() * 52)], u = 0.05 + r() * 0.05; if (k > N - 4 && pz > M.z - 1) continue; tree(S, lerp(px, M.x + q * 3, u), y, lerp(pz, M.z - q * 2, u), 0.5 + r() * 0.4, r); }
    }
    this.land = S.mesh(); this.water = W.mesh({ key: 'shoal', uniforms: { uShadow: SHADOWS, uShoal: this.shoal, uShoalK: this.shoalK }, frag: { pars: SHADOW_GLSL + CARD_PARS + ' uniform vec3 uShoal; uniform float uShoalK;', color: 'diffuseColor.rgb = mix(diffuseColor.rgb, uShoal * (0.55 + 0.6 * diffuseColor.g), uShoalK); ' + DIM } }); this.group.add(this.water, this.land);
    this._peaks(); this._banks(); this._boats(); this._birds(tier); this.hour(0);
  }
  // mountains, folded from one sheet: ridge, valley, ridge … with snow above a jagged line
  _peaks() {
    const p = [], n = [], c = [], b = [], A = new Vector3(), B = new Vector3(), C = new Vector3(), N = new Vector3(), T = new Vector3(), col = new Color(), r = rng(77);
    const tri = (q, w, e, k) => { A.set(...q); B.set(...w); C.set(...e); N.copy(B).sub(A).cross(T.copy(C).sub(A)).normalize(); if (N.y < 0) { T.copy(B); B.copy(C); C.copy(T); N.negate(); } for (const v of [A, B, C]) { p.push(v.x, v.y, v.z); n.push(N.x, N.y, N.z); c.push(k.r, k.g, k.b); } b.push(1, 0, 0, 0, 1, 0, 0, 0, 1); };
    const peak = (x, z, R, h, y0, o) => {
      o = o || {}; const m = o.n || 14, L = 5, ph = r() * TAU, V = [], rock = o.c || ['#8b98d2', '#7787c6', '#a2aadc'], snow = h * (o.snow || 0.5); for (let i = 0; i < m; i++) { const ridge = i % 2 === 0, a = ph + (i + (r() - 0.5) * 0.3) / m * TAU, q = R * (ridge ? 1 : 0.7) * (0.82 + r() * 0.36), row = []; for (let j = 0; j <= L; j++) { const t = j / L, w = (r() - 0.5) * 0.12 * (j && j < L ? 1 : 0), rr = q * (Math.pow(1 - t, 0.92) + w * 0.5), y = h * (Math.pow(t, ridge ? 1.0 : 1.35) + w * 0.5); row.push([x + Math.cos(a) * rr, y0 + (j === L ? h : y), z + Math.sin(a) * rr * 0.85]); } V.push(row); }
      const paint = (my, u) => { if (my > snow) return col.set('#ffffff'); return col.set(my < h * 0.2 ? (o.foot || '#7fae8c') : rock[Math.floor(u * 3)]).multiplyScalar(0.92 + u * 0.16); };
      for (let i = 0; i < m; i++) for (let j = 0; j < L; j++) { const a = V[i], d = V[(i + 1) % m], my = (a[j][1] + d[j + 1][1]) / 2 - y0; if ((i + j) % 2) { tri(a[j], d[j], d[j + 1], paint(my, r())); if (j < L - 1) tri(a[j], d[j + 1], a[j + 1], paint(my, r())); } else { tri(a[j], d[j], a[j + 1], paint(my, r())); if (j < L - 1) tri(d[j], d[j + 1], a[j + 1], paint(my, r())); } }
    };
    // the near range stands round the high meadow, the others follow one behind the other
    for (const q of [[33, -21, 12, 20, 2], [45, -17, 15, 26, 2], [24, -27, 9, 13, 2], [40, -36, 17, 29, 2], [56, -30, 18, 25, 2], [28, -46, 11, 13, 2], [62, -56, 22, 31, 2], [44, -64, 17, 22, 2], [84, -44, 24, 30, 2], [30, -82, 13, 14, 2], [58, -88, 22, 29, 2], [82, -88, 26, 37, 2], [44, -112, 20, 23, 2], [108, -76, 30, 36, 2], [66, -124, 25, 32, 2], [98, -126, 32, 42, 2], [24, -138, 17, 17, 1.4], [44, -158, 24, 28, 2], [140, -104, 36, 44, 2], [70, -4, 20, 24, 2], [98, -14, 26, 30, 2]]) peak(...q);
    const far = ['#a8b4e2', '#b6bfe8', '#9dabdd']; for (let i = 0; i < 16; i++) peak(-6 + i * 15 + (r() - 0.5) * 7, -206 - r() * 26, 22 + r() * 12, 15 + r() * 15 + i * 1.1, 0, { c: far, n: 12, snow: 0.55, foot: far[0] });
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(n, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.setAttribute('aBar', new Float32BufferAttribute(b, 3));
    this.peaks = new Mesh(g, paper({ vertexColors: true, grain: 0.8, crayon: 0.2, scale: 0.12, wrap: 0.12, rim: 0.1, key: 'peaks', uniforms: { uShadow: SHADOWS }, vert: { pars: 'attribute vec3 aBar; varying vec3 vBar;', begin: 'vBar = aBar;' }, frag: { pars: 'varying vec3 vBar; ' + SHADOW_GLSL, color: 'vec3 bd = vBar / max(fwidth(vBar) * 1.3, vec3(0.012)); float fold = 1.0 - smoothstep(0.0, 1.0, min(bd.x, min(bd.y, bd.z))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.96, 1.0), fold * 0.5); ' + DIM } })); this.peaks.frustumCulled = false; this.group.add(this.peaks);
  }
  // banks of cloud on the edge of the world: three rings of paper with scalloped tops, coloured by the hour
  _banks() {
    this.bank = { uLowC: { value: new Color() }, uTopC: { value: new Color() }, uEdgeC: { value: new Color() } }; const p = [], uv = [], ix = [], n = 900, r = rng(19);
    [[332, 4, 34], [300, 2, 25], [268, 0, 15]].forEach(([R, y0, h], k) => { const heaps = Array.from({ length: 26 + k * 8 }, () => [r() * TAU, (0.07 + 0.13 * r()) * (1 - k * 0.12), h * (0.3 + 0.7 * r() * r()), 3 + Math.floor(r() * 4), r()]); for (let i = 0; i <= n; i++) { const a = i / n * TAU; let top = y0 + h * 0.12; for (const [c, w, H, m, f] of heaps) { let d = a - c; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; d /= w; if (Math.abs(d) < 1) top = Math.max(top, y0 + H * Math.pow(1 - d * d, 0.6) * (0.8 + 0.2 * Math.abs(Math.sin((d * m + f) * 2.2)))); } const b = p.length / 3; p.push(Math.cos(a) * R, -3, Math.sin(a) * R, Math.cos(a) * R, top, Math.sin(a) * R); uv.push(k, top + 3, k, top + 3); if (i < n) ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('aB', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    this.banks = new Mesh(g, paper({ side: DoubleSide, grain: 0, rim: 0, fog: false, key: 'bank', uniforms: this.bank, vert: { pars: 'attribute vec2 aB; varying vec3 vB;', begin: 'vB = vec3(aB, position.y + 3.0);' }, frag: { pars: 'varying vec3 vB; uniform vec3 uLowC, uTopC, uEdgeC, uSkyLow, uMoonDir, uMoonGlow;', end: 'float dn = vB.y - vB.z, g0 = texture2D(uGrain, vec2(atan(vOPos.z, vOPos.x) * 3.0, vOPos.y * 0.03) + vB.x * 0.3).g; vec3 bd = normalize(vec3(vOPos.x, 0.0, vOPos.z)); float sun = pow(max(dot(bd.xz, normalize(uMoonDir.xz)), 0.0), 7.0); vec3 bc = mix(uLowC, uTopC, smoothstep(14.0, 1.0, dn + (g0 - 0.5) * 9.0)); bc = mix(bc, uSkyLow, 0.42 - 0.16 * vB.x); bc = mix(bc, uEdgeC * (0.9 + 0.7 * sun), (smoothstep(4.5, 0.0, dn + (g0 - 0.5) * 4.0) * 0.4 + smoothstep(0.7, 0.2, dn) * 0.35) * (0.3 + 0.7 * sun)); outgoingLight = bc * (0.94 + 0.12 * g0) + uMoonGlow * sun * 0.3;' } })); this.banks.frustumCulled = false; this.banks.renderOrder = -3; this.group.add(this.banks);
  }
  // little ships with paper sails, each on its own round
  _boats() {
    this.boats = []; const sail = (a) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(a.concat(a.slice(0, 3), a.slice(6, 9), a.slice(3, 6)), 3)); g.computeVertexNormals(); return g; };
    const S = new Stack(); S.sheet([[-0.9, -0.24], [0.7, -0.3], [1.15, 0], [0.7, 0.3], [-0.9, 0.24]], 0.02, 0.42, '#8a5a3a', { edge: '#c98a4e' }); S.add(new CylinderGeometry(0.03, 0.04, 2.3, 5), '#6a4630', at(0, 1.4, 0)); S.add(sail([0.06, 0.62, 0, 1.0, 0.66, 0.1, 0.06, 2.5, 0]), '#ffffff'); S.add(sail([-0.06, 0.62, 0, -0.06, 2.2, 0, -0.75, 0.66, 0.1]), '#ffffff'); S.sheet([[-1.0, -0.2], [-3.4, -0.9], [-2.6, 0], [-3.4, 0.9], [-1.0, 0.2]], 0.02, 0.05, '#ffffff', { edge: '#ffffff' });
    const L = [[-3, -46, 5, 0.07, '#fff1d8'], [-42, -34, 8, -0.05, '#ffc2b0'], [-52, -64, 12, 0.045, '#ffe9a8'], [-16, -92, 8, 0.05, '#ffffff'], [-84, -62, 12, -0.035, '#ffd3e0']], one = S.mesh(), I = this.ships = new InstancedMesh(one.geometry, one.material, L.length); I.frustumCulled = false; this.group.add(I); this._m = new Mesh(); L.forEach(([x, z, R, v, c], i) => { I.setColorAt(i, new Color(c)); this.boats.push({ x, z, R, v, a: x }); });
  }
  // birds of folded paper, far below us
  _birds(tier) {
    const n = 27, g = new InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), r = rng(23); g.setAttribute('position', new Float32BufferAttribute([0, 0, 0.34, 0, 0, -0.3, -0.95, 0, -0.16, 0, 0, 0.34, 0.95, 0, -0.16, 0, 0, -0.3], 3)); g.computeVertexNormals();
    for (let i = 0; i < n; i++) { const f = i % 3, k = Math.floor(i / 3), s = k % 2 ? 1 : -1, m = Math.ceil(k / 2); a.set([[-14, -44, -4][f], [9, 12, 7][f], [-30, -58, -64][f], [15, 22, 17][f]], i * 4); b.set([f * 2.1 - m * 0.075, s * m * 0.85, 0.055 + f * 0.012, r() * 6], i * 4); }
    g.setAttribute('aA', new InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new InstancedBufferAttribute(b, 4)); g.instanceCount = n;
    this.birds = new Mesh(g, paper({ color: '#ffffff', side: DoubleSide, grain: 0.3, wrap: 0.7, rim: 0, key: 'gull', vert: { wind: true, pars: 'attribute vec4 aA, aB;', begin: 'float bt = uTime * (1.0 - uStill), ba = aB.x + bt * aB.z, fl = sin(bt * 5.5 + aB.w) * smoothstep(0.25, 0.6, sin(bt * 0.5 + aB.w * 0.3) * 0.5 + 0.5); vec3 q = position * 0.62; q.y += abs(q.x) * fl * 0.55; float R = aA.w + aB.y, cb = cos(ba), sb = sin(ba); transformed = aA.xyz + vec3(cb * R, sin(ba * 3.0) * 0.8, sb * R * 0.6) + vec3(q.x * cb - q.z * sb, q.y, q.x * sb + q.z * cb);', normal: 'objectNormal = vec3(0.0, 1.0, 0.0);' } })); this.birds.frustumCulled = false; this.group.add(this.birds);
  }
  // 0 morning … 1 evening: the colours of the sea, the shallows and the banks
  hour(k) {
    const T = HUES, q = this._q || (this._q = new Color()), set = (u, n) => u.value.set(T[n][0]).lerp(q.set(T[n][1]), k); for (const n of ['uSeaA', 'uSeaB', 'uSeaC', 'uCrest']) set(this.u[n], n); for (const n of ['uLowC', 'uTopC', 'uEdgeC']) set(this.bank[n], n); set(this.shoal, 'shoal'); set(LIGHT.tint, 'tint'); set(LIGHT.bounce, 'bounce'); LIGHT.lining.value = lerp(1, 2.7, k); this.u.uRoad.value = lerp(0.45, 1.5, k); this.shoalK.value = 0.85 * k; this.k = k;
  }
  update(dt, t) { const m = this._m; m.scale.setScalar(0.8); this.boats.forEach((b, i) => { b.a += b.v * dt; const s = b.v < 0 ? -1 : 1; m.position.set(b.x + Math.cos(b.a) * b.R, 0.06 + Math.sin(t * 0.8 + b.x) * 0.05, b.z + Math.sin(b.a) * b.R * 0.5); m.rotation.set(Math.sin(t * 0.7 + b.x) * 0.05, -Math.atan2(Math.cos(b.a) * 0.5 * s, -Math.sin(b.a) * s), Math.sin(t * 0.9 + b.z) * 0.04); m.updateMatrix(); this.ships.setMatrixAt(i, m.matrix); }); this.ships.instanceMatrix.needsUpdate = true; }
  // where a ship is
  ship(i, out) { const b = this.boats[i]; return out.set(b.x + Math.cos(b.a) * b.R, 1, b.z + Math.sin(b.a) * b.R * 0.5); }
}
export const MEADOW = { x: 27, y: 12.6, z: -1.5, r: 7 };         // the high meadow where the rain is wanted
// morning, evening
const HUES = { uSeaA: ['#2b84c4', '#2f45a6'], uSeaB: ['#52aedb', '#5a5cc2'], uSeaC: ['#93dcec', '#c58ad0'], uCrest: ['#ffffff', '#ffe6c4'], shoal: ['#f7a8b8', '#f7a8b8'], uLowC: ['#e8f3fd', '#f09a86'], uTopC: ['#ffffff', '#b8649c'], uEdgeC: ['#ffffff', '#ffe2a0'], tint: ['#86aaf2', '#a99df2'], bounce: ['#22406e', '#5a3a62'] };

// strips of blue card with scalloped edges, one in front of the other, pushed to and fro as in a toy theatre
const SEA = { time: true, pars: `uniform vec3 uSeaA, uSeaB, uSeaC, uCrest; uniform float uRoad, uStill; ${SHADOW_GLSL} vec3 gFoil;
  float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float crest(float n, float x, float w) { float t = uTime * 0.9 * (1.0 - uStill), a = h1(n), s = a * 7.0 + sin(t * (0.2 + 0.14 * h1(n + 3.0)) + n * 1.9) * 0.4, k = 0.5 + 0.5 * sin(x * 0.11 / w + n * 1.7 + t * 0.12); return abs(sin((x / (2.2 * w) + s) * 3.14159)) * (0.2 + 0.55 * k * k); }
  // x: how far under its own cut edge a point lies, y: the shadow of the strip in front, z: which strip
  vec3 strip(vec2 p, float S, float w) { float z = -p.y / S, j = floor(z), f = z - j, c = crest(j - 1.0, p.x, w), near = step(f, c); return vec3(mix(1.0 + crest(j, p.x, w) - f, c - f, near), (1.0 - near) * smoothstep(0.5, 0.0, f - c), j - near); }`,
  color: `
  vec2 wp = vWPos.xz; float fw = fwidth(wp.y), l1 = smoothstep(0.35, 1.3, fw), l2 = smoothstep(2.4, 7.0, fw), t0 = texture2D(uGrain, wp * vec2(0.03, 0.11)).b, t1 = texture2D(uGrain, wp * 0.021).g;
  vec3 a = strip(wp, 1.6, 1.0), b = strip(wp + 3.7, 8.5, 4.4); float e = mix(a.x, b.x, l1), sh = mix(a.y, b.y * 0.7, l1), n = mix(a.z, b.z + 40.0, step(0.5, l1)), k = 1.0 - l2;
  vec3 col = mix(uSeaA, uSeaB, 0.18 + 0.64 * h1(n * 3.1) * k + 0.32 * (1.0 - k)); col = mix(col, uSeaC, smoothstep(1.3, 0.0, e) * 0.5 * k); col *= 1.0 - 0.3 * sh * k; col *= 0.9 + 0.2 * t0; col *= 0.86 + 0.28 * t1;
  float cut = smoothstep(0.085, 0.045, e) * (1.0 - smoothstep(0.1, 0.8, fw)); col = mix(col, uCrest, cut * 0.85);
  col *= mix(vec3(0.5, 0.58, 0.86), vec3(1.0), mcShadow(wp)); diffuseColor.rgb = col;
  // gold foil where the sun looks
  vec3 sv = normalize(vWPos - uCamW[3].xyz); float az = dot(normalize(sv.xz), normalize(uMoonDir.xz)), road = smoothstep(0.93, 1.0, az) * 0.55 + smoothstep(0.988, 1.0, az), cell = h1(floor(wp.x * 0.7 + n * 3.0) * 1.7 + n * 9.1), tw = 0.5 + 0.5 * sin(uTime * (1.0 - uStill) * (0.7 + cell * 1.6) + cell * 40.0);
  gFoil = uMoonGlow * uRoad * road * (0.25 + smoothstep(0.7, 0.05, e) * (0.5 + 2.4 * step(0.52, cell) * tw * tw));`,
  end: 'outgoingLight += gFoil;' };

// ── houses on clouds ── everything that belongs to one stands up out of the wool like a pop-up, and can be packed again
const RED = '#d8321f', DARK = '#4a2f1c', INKY = '#1d1712';
// the table from Inese's picture: red teapot, red cups, a black stool beside it
function teaTable() {
  const p = [[new CylinderGeometry(0.44, 0.42, 0.055, 20), DARK, at(0, 0.48, 0)], [new CylinderGeometry(0.05, 0.06, 0.4, 8), DARK, at(0, 0.27, 0)]]; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4; p.push([new TorusGeometry(0.15, 0.03, 6, 10, Math.PI), DARK, at(Math.cos(a) * 0.17, 0.06, Math.sin(a) * 0.17, 0, -a, 0)]); }
  p.push([new SphereGeometry(0.135, 16, 12), RED, at(0.02, 0.62, 0, 0, 0, 0, 1.08, 0.9, 1)], [new SphereGeometry(0.03, 8, 6), RED, at(0.02, 0.765, 0)], [new CylinderGeometry(0.075, 0.085, 0.025, 14), '#ef5a3a', at(0.02, 0.735, 0)], [new CylinderGeometry(0.018, 0.04, 0.17, 8), RED, at(-0.165, 0.655, 0, 0, 0, 0.85)], [new TorusGeometry(0.07, 0.017, 6, 14), RED, at(0.175, 0.63, 0)]);
  for (const [x, z] of [[-0.24, 0.2], [0.25, 0.22]]) p.push([new CylinderGeometry(0.05, 0.035, 0.07, 12), RED, at(x, 0.54, z)], [new CylinderGeometry(0.075, 0.06, 0.012, 14), '#ffe9d8', at(x, 0.512, z)]);
  p.push([new CylinderGeometry(0.19, 0.18, 0.05, 16), INKY, at(-0.72, 0.33, 0.16)]); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.7; p.push([new CylinderGeometry(0.02, 0.02, 0.32, 6), INKY, at(-0.72 + Math.cos(a) * 0.13, 0.16, 0.16 + Math.sin(a) * 0.13, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12)]); }
  return solid(p, { grain: 0.5 });
}
function flowerbed() { const g = new Group(), r = rng(8), p = [[new SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2), '#7a5038', at(0, 0, -0.02, 0, 0, 0, 0.92, 0.1, 0.27)]]; for (let i = 0; i < 17; i++) { const x = -0.78 + 1.56 * (i + r()) / 17, z = (r() - 0.5) * 0.3, h = 0.2 + r() * 0.2, c = ['#ff6f7d', '#ffd23f', '#ffffff', '#ff9fc0', '#a98cf0'][i % 5]; p.push([new CylinderGeometry(0.012, 0.014, h, 5), '#3f9a4c', at(x, h / 2 + 0.06, z)]); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + i; p.push([new SphereGeometry(0.036, 6, 5), c, at(x + Math.cos(a) * 0.045, h + 0.08 + Math.sin(a) * 0.045, z + 0.01)]); } p.push([new SphereGeometry(0.028, 6, 5), '#ffb52e', at(x, h + 0.08, z + 0.03)]); } g.add(solid(p)); const f = fence(-1.55, 1.55, 0.62); f.scale.setScalar(0.62); g.add(f); return g; }
// whatever hangs and sways, in one mesh: [geometry, colour, matrix, true: cloth hanging from its own y = 0]
const SWAY = { wind: true, pars: 'attribute float aSway;', begin: 'float sy = aSway, st = uTime * (1.0 - uStill); transformed.z += sin(st * 2.3 + position.x * 3.0 - sy * 3.4) * 0.1 * sy + uWind.y * sy * 0.3; transformed.x += sin(st * 1.3 - sy * 1.6) * 0.05 * sy;' };
function hanging(list) { const w = [], g = mergeGeometries(list.map(([geo, c, m, cloth]) => { const q = geo.index ? geo.toNonIndexed() : geo.clone(), P = q.attributes.position, n = P.count, a = new Float32Array(n * 3), k = new Color(c); for (let i = 0; i < n; i++) { w.push(cloth ? Math.max(0, -P.getY(i)) : 0); a.set([k.r, k.g, k.b], i * 3); } if (m) q.applyMatrix4(m); for (const e of Object.keys(q.attributes)) if (e !== 'position' && e !== 'normal') q.deleteAttribute(e); q.clearGroups(); q.setAttribute('color', new Float32BufferAttribute(a, 3)); return q; })); g.setAttribute('aSway', new Float32BufferAttribute(w, 1)); const m = new Mesh(g, paper({ vertexColors: true, side: DoubleSide, grain: 0.8, scale: 1.4, wrap: 0.45, thin: 0.4, vert: SWAY, key: 'hang' })); m.castShadow = m.receiveShadow = true; return m; }
function washing(items) { const L = items || ['#ffffff', '#ff8f9f', '#8fc0f0'], p = [[new CylinderGeometry(0.026, 0.034, 1.16, 6), '#a5764a', at(-0.84, 0.54, 0, 0, 0, 0.05)], [new CylinderGeometry(0.026, 0.034, 1.2, 6), '#a5764a', at(0.84, 0.57, 0, 0, 0, -0.05)], [new TubeGeometry(new CatmullRomCurve3([new Vector3(-0.86, 1.08, 0), new Vector3(0, 0.98, 0), new Vector3(0.86, 1.14, 0)]), 12, 0.01, 4), '#e8d7a8', null]]; L.forEach((c, i) => { const u = (i + 0.8) / (L.length + 0.6), w = 1.25 / L.length, h = 0.44 + (i % 2) * 0.12; p.push([new PlaneGeometry(w, h, 4, 6).translate(0, -h / 2, 0), c, at(lerp(-0.8, 0.8, u), 1.0 + 0.05 * Math.abs(u - 0.5), 0), true]); }); return hanging(p); }
// a telescope to look at other people's clouds, and a lantern for the evening
function telescope() { const p = [], B = '#d9a03f', K = '#7a5238'; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; p.push([new CylinderGeometry(0.018, 0.022, 0.74, 6), K, at(Math.cos(a) * 0.13, 0.35, Math.sin(a) * 0.13, Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34)]); } const T = at(0, 0.76, 0, 0, 0.7, 0.36), q = (g, c, x) => p.push([g.rotateZ(Math.PI / 2).translate(x, 0, 0), c, T]); q(new CylinderGeometry(0.075, 0.062, 0.36, 14), B, 0.16); q(new CylinderGeometry(0.05, 0.05, 0.3, 14), '#3f7fae', -0.12); q(new CylinderGeometry(0.036, 0.036, 0.16, 12), B, -0.33); q(new CylinderGeometry(0.086, 0.086, 0.035, 14), '#b87f2a', 0.34); q(new CylinderGeometry(0.07, 0.07, 0.01, 14), '#cfeaff', 0.362); return solid(p, { grain: 0.4, rim: 0.7 }); }
function lantern() { const g = new Group(), c = '#2f3560'; g.add(solid([[new CylinderGeometry(0.022, 0.034, 1.25, 7), c, at(0, 0.62, 0)], [new TorusGeometry(0.13, 0.017, 6, 12, Math.PI), c, at(0.13, 1.24, 0)], [new ConeGeometry(0.12, 0.1, 6), c, at(0.26, 1.17, 0)]])); const k = new Mesh(new SphereGeometry(0.1, 12, 10), paper({ color: '#ffe3a0', grain: 0.4, emissive: '#ffb648', emissiveIntensity: 0.2 })), h = new Halo({ r: 1.25, color: '#ffb95a', power: 0, at: new Vector3(0.26, 1.06, 0) }); k.position.set(0.26, 1.06, 0); k.scale.y = 1.15; g.add(k, h.group); h.mesh.visible = false; g.userData.lit = (v) => { k.material.emissiveIntensity = 0.2 + 1.9 * v; h.k.value = 0.5 * v; h.mesh.visible = v > 0.02; }; return g; }
// a cat on the roof that turns with the wind
function vane() { const g = new Group(), c = '#2a2440', S = (p) => cut(outline(p), 0.02), e = (cx, cy, rx, ry, n) => Array.from({ length: n || 18 }, (_, i) => { const a = i / (n || 18) * TAU; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; }), tail = strip(curve([[-0.2, 0.2], [-0.32, 0.26], [-0.34, 0.42], [-0.26, 0.52]], 5), 0.055, 0.035); g.add(solid([[S(e(0, 0.2, 0.23, 0.085)), c, null], [S(e(0.24, 0.32, 0.095, 0.085)), c, null], [S([[0.16, 0.36], [0.17, 0.47], [0.235, 0.4]]), c, null], [S([[0.25, 0.4], [0.32, 0.47], [0.325, 0.35]]), c, null], [S(tail), c, null], ...[-0.17, -0.09, 0.1, 0.17].map((x) => [S([[x - 0.022, 0], [x + 0.022, 0], [x + 0.022, 0.2], [x - 0.022, 0.2]]), c, null]), [new BoxGeometry(0.86, 0.022, 0.022), '#e0a53a', at(0.02, -0.01, 0.01)], [cut(outline([[0.43, -0.075], [0.62, -0.01], [0.43, 0.055]]), 0.02), '#e0a53a', null], [new CylinderGeometry(0.014, 0.014, 0.36, 6), '#e0a53a', at(0, -0.18, 0.01)]])); return g; }

export class Suitcase {
  constructor(s) {
    this.group = new Group(); const c = '#a3603a', d = '#7a4427', W = 0.64, D = 0.44, wall = (y0, h, y) => [[new BoxGeometry(W, h, 0.03), c, at(0, y, D / 2)], [new BoxGeometry(W, h, 0.03), c, at(0, y, -D / 2)], [new BoxGeometry(0.03, h, D), c, at(-W / 2, y, 0)], [new BoxGeometry(0.03, h, D), c, at(W / 2, y, 0)], [new BoxGeometry(W, 0.03, D), y0 ? c : '#f3d9c4', at(0, y0 ? y + h / 2 : y - h / 2, 0)]];
    this.group.add(solid([...wall(0, 0.14, 0.085), [new BoxGeometry(0.05, 0.15, D + 0.03), d, at(-0.19, 0.085, 0)], [new BoxGeometry(0.05, 0.15, D + 0.03), d, at(0.19, 0.085, 0)], [new TorusGeometry(0.075, 0.016, 6, 12, Math.PI), d, at(0, 0.12, D / 2 + 0.01, Math.PI / 2 + 0.2, 0, 0)]]));
    this.lid = new Group(); this.lid.position.set(0, 0.16, -D / 2); this.lid.add(solid([...wall(1, 0.08, 0.04), [new BoxGeometry(0.05, 0.095, D + 0.03), d, at(-0.19, 0.045, 0)], [new BoxGeometry(0.05, 0.095, D + 0.03), d, at(0.19, 0.045, 0)], [new CylinderGeometry(0.07, 0.07, 0.012, 14), '#9fd0ff', at(-0.02, 0.1, 0.05)], [new SphereGeometry(0.03, 8, 6), '#ffffff', at(-0.04, 0.107, 0.05, 0, 0, 0, 1.2, 0.3, 0.8)], [new BoxGeometry(0.12, 0.012, 0.08), '#ffd23f', at(0.06, 0.1, -0.1, 0, 0.4, 0)]].map((q) => [q[0], q[1], at(0, 0, D / 2).multiply(q[2])]))); this.group.add(this.lid); this.open = 0; this.k = 0; this.group.scale.setScalar(s || 1); this.glow = new Halo({ r: 0.9, color: '#ffd58a', power: 0 }); this.glow.group.position.y = 0.2; this.group.add(this.glow.group);
  }
  update(dt) { this.k += (this.open - this.k) * (1 - Math.exp(-dt * 8)); this.lid.rotation.x = -this.k * 1.85; this.glow.k.value = 0.34 * this.k; }
}

// a house in fewer pieces: the cut edge of its front and the bars of its windows join the body (two meshes less for every house)
function fuse(h) {
  const g = h.face.geometry, q = g.groups.find((e) => e.materialIndex === 1), P = g.attributes.position.array, N = g.attributes.normal.array, e = new BufferGeometry(), c = new Color(EDGE), n = q.count; e.setAttribute('position', new Float32BufferAttribute(P.slice(q.start * 3, (q.start + n) * 3), 3)); e.setAttribute('normal', new Float32BufferAttribute(N.slice(q.start * 3, (q.start + n) * 3), 3)); e.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); e.translate(0, 0, h.face.position.z);
  const L = [h.body.geometry, e]; if (h.bars) { L.push(h.bars.geometry); h.group.remove(h.bars); h.bars = null; } h.body.geometry = mergeGeometries(L); const f = g.groups.find((k) => k.materialIndex === 0); g.clearGroups(); g.setDrawRange(f.start, f.count); h.face.material = h.face.material[0]; return h;
}
const COTTAGE = { w: 2.3, h: 1.5, d: 1.7, wall: '#ffe3a8', roof: { kind: 'front', h: 1.2, color: '#d9483b', over: 0.2 }, rows: [{ y: 0.5, xs: [0.56], w: 0.64, h: 0.68, round: 0.8, box: true }], lit: [0.25], door: { x: -0.48, w: 0.62, h: 1.08, color: '#3f8fa0' }, chimney: 0.62, seed: 16, sill: 0.16 };
export class Home {
  // {cloud, tier, house, dx, dz: where on the cloud, garden: false → only the house}: things stand on the wool of the cloud
  constructor(o) {
    const c = this.cloud = o.cloud, g = this.group = new Group(); c.deck.add(g); this.items = []; this.things = []; const y = (x, z) => c.stand(x, z) - 0.04;
    const h = this.house = fuse(new House(Object.assign({ tier: o.tier }, COTTAGE, o.house || {}))), H = this.box = new Group(), dx = o.dx || 0, dz = o.dz || 0; H.position.set(-1.05 + dx, y(-1.05 + dx, -0.4 + dz), -0.35 + dz); H.rotation.y = o.rot === undefined ? 0.16 : o.rot; this.place = H.position.clone(); H.add(h.group); g.add(H); this.k = this.want = 1; this.slot = o.slot || 0; this.o = o;
    this.smoke = new Smoke({ at: h.chimney.clone(), h: 1.7, seed: 4, w: 0.05, color: '#ffffff', power: 0.75 }); h.group.add(this.smoke.group); this.vane = vane(); this.vane.position.set(0, h.ridge + 0.34, -0.25); this.vane.scale.setScalar(0.8); h.group.add(this.vane); this.wind = 0; this.wa = 0;
    if (o.garden === false) return; const item = (name, x0, z0, rot, node, up) => { const x = x0 + dx, z = z0 + dz, q = new Group(), w = new Group(); q.position.set(x, up === undefined ? y(x, z) : up, z); q.rotation.y = rot; w.add(node.isObject3D ? node : node.group); q.add(w); g.add(q); const it = { name, g: q, p: w, k: 1, on: 1, node, home: q.position.clone(), rot, delay: 0 }; this.items.push(it); return it; };
    item('flowers', -1.35, 1.35, 0.1, flowerbed()); this.tree = new Tree({ h: 1.35, r: 0.62, colors: 'leaf', fruit: 'heart', seed: 4, trunk: '#a57a3e', leaf: 0.56, density: 2.6, balls: 5, tier: o.tier }); item('tree', 1.75, -0.55, 0, this.tree); this.things.push(this.tree);
    const tea = new Group(); tea.add(teaTable()); this.steam = new Smoke({ at: new Vector3(-0.24, 0.72, 0), h: 1.1, seed: 9, w: 0.035, color: '#ffffff', power: 0.7 }); tea.add(this.steam.group); item('tea', 2.05, 0.75, -0.25, tea); item('washing', -2.6, 0.15, 0.85, washing()); const L = ladder(new Vector3(0, 0, 0), new Vector3(0.16, -2.5, 0.1), '#d9483b'); L.scale.set(1, 1, 1); item('ladder', 3.02, 1.05, 0.7, L, (c.top(3.02 + dx, 1.05 + dz) || -0.3) + 0.12);
    item('telescope', 1.35, 1.72, -0.3, telescope()); this.lantern = item('lantern', -2.95, 0.95, 0.2, lantern()).node; for (const q of this.things) if (q.update) q.update(0.01, 0, 0.3);
  }
  // as it was before any packing
  reset(k, n) { const h = this.box; h.visible = true; h.position.copy(this.place); h.scale.setScalar(1); h.rotation.z = 0; return this.fold(k, true).show(n, true); }
  // how many of the garden things are standing (in the order above); quick: at once
  show(n, quick) { this.items.forEach((q, i) => { q.on = i < n ? 1 : 0; if (quick) q.k = q.on; }); return this; }
  fold(k, quick) { this.want = k; if (quick) this.k = k; return this; }
  light(v) { this.house.light(0, v); if (this.lantern) this.lantern.userData.lit(clamp01((v - 0.25) / 0.75)); }
  update(dt, t, wind) {
    for (const q of this.things) if (q.update) q.update(dt, t, wind);
    for (const q of this.items) { q.k += clamp(q.on - q.k, -dt * 1.9, dt * 1.5); const k = clamp01(q.k), e = q.on ? ease.outBack(k) : smooth(k); q.p.visible = k > 0.01; q.p.scale.set(Math.max(0.01, e), Math.max(0.01, e), Math.max(0.01, k * k)); q.p.rotation.x = -(1 - Math.min(1, e)) * 1.3; }
    this.k += clamp(this.want - this.k, -dt * 0.95, dt * 0.75); this.house.pop(this.k); { const b = this.box, H = this.house, q = b.visible ? smooth(this.k) : 0; this.cloud.hut(this.slot, b.position.x, b.position.z - H.o.d / 2, q > 0.05 ? (H.w / 2 + 0.1) * q : -9, q > 0.05 ? (H.o.d / 2 + 0.12) * q : -9); } this.wa += (this.wind - this.wa) * (1 - Math.exp(-dt * 1.2)); this.vane.rotation.y = this.wa + Math.sin(t * 1.7) * 0.12 + Math.sin(t * 0.6) * 0.1; const L = this.items[4]; if (L) L.p.rotation.z = Math.sin(t * 0.9) * 0.05 + clamp(this.cloud.vel.x * 0.05, -0.3, 0.3);
  }
}

// a doll that holds one pose: three meshes instead of twenty, and an arm to wave with
export class Statue {
  constructor(kind, o) {
    o = o || {}; const d = new Doll(kind, { pose: o.pose, mood: o.mood }); d.sway = 0; d.dangle = !!o.dangle; d.arms.L = o.L || 'down'; d.arms.R = 'wave'; if (o.head) d.look = o.head; for (let i = 0; i < 70; i++) d.update(1 / 30); d.group.updateMatrixWorld(true); this.group = new Group(); this.inner = new Group(); this.group.add(this.inner);
    const body = [], arm = [], keep = [d.face, d.trunk], bake = (m) => { let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); const c0 = g.attributes.color, n = g.attributes.position.count, c = m.material.color, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r * (c0 ? c0.getX(i) : 1); a[i * 3 + 1] = c.g * (c0 ? c0.getY(i) : 1); a[i * 3 + 2] = c.b * (c0 ? c0.getZ(i) : 1); } for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.clearGroups(); g.setAttribute('color', new Float32BufferAttribute(a, 3)); return g.applyMatrix4(m.matrixWorld); };
    d.group.traverse((m) => { if (!m.isMesh || keep.indexOf(m) >= 0) return; let q = m, inArm = false; while (q) { if (q === d.arm.R.a) inArm = true; q = q.parent; } (inArm ? arm : body).push(bake(m)); });
    const mat = paper({ vertexColors: true, grain: 0.5, wrap: 0.44, rim: 0.5, side: DoubleSide }), S = d.arm.R.a.getWorldPosition(new Vector3()), A = mergeGeometries(arm).translate(-S.x, -S.y, -S.z); this.inner.add(new Mesh(mergeGeometries(body), mat)); this.arm = new Mesh(A, mat); this.arm.position.copy(S); this.inner.add(this.arm);
    for (const m of keep) { const q = new Mesh(m.geometry, m.material); q.matrixAutoUpdate = false; q.matrix.copy(m.matrixWorld); q.renderOrder = m.renderOrder; this.inner.add(q); } this.face = d.uF; this.inner.children.forEach((m) => { m.receiveShadow = true; }); this.a = 2.4; this.waveT = 0; this.group.scale.setScalar(o.size || 0.74); this.t = Math.random() * 9; this.sit = o.pose === 'sit';
  }
  wave(sec) { this.waveT = sec || 2; } mood(i) { this.face.value.set(i % 4, Math.floor(i / 4)); }
  update(dt) { this.t += dt; this.waveT = Math.max(0, this.waveT - dt); const on = this.waveT > 0; this.a += ((on ? 0 : 2.4) - this.a) * (1 - Math.exp(-dt * 7)); this.arm.rotation.z = this.a + (on ? Math.sin(this.t * 10) * 0.26 : 0); this.inner.rotation.z = Math.sin(this.t * 1.1) * 0.02; this.inner.position.y = on && !this.sit ? Math.abs(Math.sin(this.t * 8)) * 0.05 : 0; }
}

// ── weather ──
const AIRY = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }, FLAT = () => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new Sphere(new Vector3(), 1e6); return g; };

// rain as silver threads with a bead of light here and there: from a disc under a cloud (`from`, `r`) down to `ground`
export class Rain {
  constructor(n) {
    const g = FLAT(), a = new Float32Array(n * 4), r = rng(12); for (let i = 0; i < n; i++) { const t = r() * TAU, d = Math.sqrt(r()); a.set([Math.cos(t) * d, Math.sin(t) * d, r(), r()], i * 4); } g.setAttribute('aA', new InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    this.u = { uTime: U.uTime, uFrom: { value: new Vector4(0, 0, 0, 1) }, uGround: { value: 0 }, uAmt: { value: 0 }, uCol: { value: new Color('#6fa6ea') } }; this.amt = 0; this.want = 0;
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: this.u, side: DoubleSide, vertexShader: 'attribute vec4 aA; uniform vec4 uFrom; uniform float uTime, uGround, uAmt; varying vec2 vU; varying float vA; void main() { float f = fract(aA.z + uTime * (0.62 + 0.25 * aA.w)), H = uFrom.y - uGround; vec3 p = vec3(uFrom.x + aA.x * uFrom.w - f * 0.5, uFrom.y - f * H, uFrom.z + aA.y * uFrom.w * 0.7); vU = vec2(position.x, position.y); vA = step(aA.w, uAmt) * smoothstep(0.0, 0.1, f) * smoothstep(1.0, 0.94, f) * (0.45 + 0.55 * aA.z); vec4 m = viewMatrix * vec4(p, 1.0); m.x += position.x * 0.03 + position.y * 0.035; m.y += position.y * (0.42 + 0.3 * aA.w); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform vec3 uCol; varying vec2 vU; varying float vA; void main() { float a = smoothstep(1.0, 0.2, abs(vU.x)) * smoothstep(0.0, 0.05, vU.y) * pow(max(0.0, 1.0 - vU.y), 0.7) * vA, bead = smoothstep(0.24, 0.05, vU.y); gl_FragColor = vec4(mix(uCol, vec3(1.3), bead) * a, a * 0.92); }' }, AIRY))); this.mesh.renderOrder = 9; this.mesh.frustumCulled = false; this.group = new Group(); this.group.add(this.mesh);
  }
  set(x, y, z, r, ground) { this.u.uFrom.value.set(x, y, z, r); this.u.uGround.value = ground; return this; }
  update(dt) { this.amt += (this.want - this.amt) * (1 - Math.exp(-dt * 3.2)); this.u.uAmt.value = this.amt; this.mesh.visible = this.amt > 0.01; }
}

// a rainbow drawn with wax crayons, from one foot to the other (`k`)
export class Rainbow {
  constructor(o) { this.k = { value: 0 }; this.a = { value: 1 }; const m = this.mesh = new Mesh(new PlaneGeometry(2.4, 1.3).translate(0, 0.6, 0), new ShaderMaterial(Object.assign({ uniforms: { uGrain: U.uGrain, uK: this.k, uA: this.a }, side: DoubleSide, vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform sampler2D uGrain; uniform float uK, uA; varying vec2 vU;
    void main() { float r = length(vU), an = atan(vU.y, vU.x) / 3.14159, w = (texture2D(uGrain, vec2(an * 1.3, 0.3)).g - 0.5) * 0.03, b = (1.0 + w - r) / 0.25; if (b < -0.03 || b > 1.03 || vU.y < 0.0) discard; float i = clamp(floor(b * 6.0), 0.0, 5.0), f = b * 6.0 - i;
      vec3 c = i < 1.0 ? vec3(0.95, 0.22, 0.2) : i < 2.0 ? vec3(1.0, 0.52, 0.12) : i < 3.0 ? vec3(1.0, 0.85, 0.2) : i < 4.0 ? vec3(0.32, 0.78, 0.35) : i < 5.0 ? vec3(0.22, 0.55, 0.95) : vec3(0.55, 0.32, 0.85);
      float wax = texture2D(uGrain, vec2(an * 5.0 + i * 0.37, r * 3.1)).b * 0.75 + texture2D(uGrain, vec2(an * 17.0, r * 9.0)).r * 0.4, a = smoothstep(0.18, 0.62, wax + 0.12) * smoothstep(0.0, 0.1, f) * smoothstep(1.0, 0.9, f); a = max(a * 0.62, 0.17) * smoothstep(-0.03, 0.03, b) * smoothstep(1.03, 0.97, b);
      a *= smoothstep(0.0, 0.05, uK * 1.05 - (1.0 - an)) * smoothstep(0.0, 0.2, vU.y) * uA; gl_FragColor = vec4(c * a * 1.05, a * 0.8); }` }, AIRY))); m.scale.setScalar(o.r); m.renderOrder = 2; m.position.set(o.x, o.y, o.z); this.group = new Group(); this.group.add(m); }
  update() { this.mesh.visible = this.k.value > 0.005 && this.a.value > 0.01; }
}

// wind as Inese would draw it: long pencil lines that end in a curl. `dir`: where it blows to, `amount` 0 … 1
export class Breeze {
  constructor(n) {
    const N = 84, p = [], ix = []; for (let i = 0; i <= N; i++) { p.push(i / N, -1, 0, i / N, 1, 0); if (i < N) { const c = i * 2; ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } } const g = new InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), r = rng(6); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(ix); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    for (let i = 0; i < n; i++) { a.set([(r() - 0.5) * 30, (i + r()) / n * 11 - 5, (r() - 0.62) * 20, r()], i * 4); b.set([6 + r() * 6, 0.32 + r() * 0.36, r() < 0.5 ? -1 : 1, 0.13 + r() * 0.06], i * 4); } g.setAttribute('aA', new InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new InstancedBufferAttribute(b, 4)); g.instanceCount = n;
    this.dir = new Vector3(1, 0, 0); this.u = { uTime: U.uTime, uStill: U.uStill, uGrain: U.uGrain, uMid: { value: new Vector3() }, uDir: { value: new Vector3(1, 0, 0) }, uAmt: { value: 0 }, uCol: { value: new Color('#ffffff') } }; this.amount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial(Object.assign({ uniforms: this.u, side: DoubleSide, vertexShader: `attribute vec4 aA, aB; uniform vec3 uMid, uDir; uniform float uTime, uStill; varying vec2 vU; varying float vW;
      vec2 line(float u) { float L = aB.x; if (u < 0.62) { float q = u / 0.62; return vec2(q * L, sin(q * 4.2 + aA.w * 6.0) * 0.28 * q); } float q = (u - 0.62) / 0.38, a = q * 8.6, R = 0.95 * aB.y * (1.0 - q * 0.86); vec2 e = vec2(L, sin(4.2 + aA.w * 6.0) * 0.28); return e + vec2(sin(a) * R, aB.z * (0.95 * aB.y - cos(a) * R)); }
      void main() { float ph = fract(uTime * aB.w + aA.w), u = position.x; vec2 q = line(u), q2 = line(min(1.0, u + 0.012)) - line(max(0.0, u - 0.012)); vec3 o = aA.xyz + uDir * (ph - 0.5) * 5.0; vec3 s = vec3(-uDir.z, 0.0, uDir.x), c = uMid + uDir * o.x + s * o.z + vec3(0.0, o.y, 0.0); vec3 P = c + uDir * q.x + vec3(0.0, q.y, 0.0), T = normalize(uDir * q2.x + vec3(0.0, q2.y, 0.0)); vec3 n = normalize(cross(T, cameraPosition - P));
        float head = ph * 1.6, w = smoothstep(head - 0.62, head - 0.3, u) * smoothstep(head + 0.02, head - 0.02, u); vW = w * smoothstep(0.0, 0.12, ph) * smoothstep(1.0, 0.8, ph) * smoothstep(9.0, 17.0, distance(P, cameraPosition)) * (1.0 - uStill); vU = vec2(u, position.y); gl_Position = projectionMatrix * viewMatrix * vec4(P + n * position.y * 0.062 * (0.5 + 0.5 * sin(3.14159 * clamp(u, 0.05, 0.95))), 1.0); }`,
      fragmentShader: 'uniform sampler2D uGrain; uniform float uAmt; uniform vec3 uCol; varying vec2 vU; varying float vW; void main() { float g = texture2D(uGrain, vec2(vU.x * 6.0, vU.y * 0.15)).r, a = smoothstep(1.0, 0.3, abs(vU.y)) * smoothstep(0.25, 0.6, g + 0.15) * vW * uAmt; if (a < 0.01) discard; gl_FragColor = vec4(uCol * a * 1.05, a * 0.82); }' }, AIRY))); this.mesh.renderOrder = 8; this.mesh.frustumCulled = false; this.group = new Group(); this.group.add(this.mesh);
  }
  update(dt) { const u = this.u; u.uDir.value.lerp(this.dir, 1 - Math.exp(-dt * 1.2)).normalize(); u.uAmt.value += (this.amount - u.uAmt.value) * (1 - Math.exp(-dt * 1.5)); this.mesh.visible = u.uAmt.value > 0.01; }
}

// ── the thirsty meadow ── `bloom` 0: dry, cracked, every flower with its head down … 1: green, with a pond, and the sheep dance
export class HighMeadow {
  constructor(o) {
    const M = MEADOW, r = rng(33), t = o.tier || {}, dens = t.name === 'low' ? 0.5 : t.name === 'mid' ? 0.75 : 1; this.group = new Group(); this.u = { value: 0 }; this.bloom = 0; this.k = 0;
    const S = new Stack(), rim = blob(M.x, M.z, M.r, M.r * 0.8, 64, 0.14, 60); S.sheet(rim, M.y - 0.4, M.y, '#ffffff', {}); this.floor = S.mesh({ key: 'alp', crayon: 0.4, uniforms: { uShadow: SHADOWS, uBloom: this.u }, frag: { pars: SHADOW_GLSL + CARD_PARS + 'uniform float uBloom;', color: CARD + 'if (vONor.y > 0.6) { vec2 mp = vWPos.xz - vec2(' + M.x.toFixed(1) + ', ' + M.z.toFixed(1) + '); float n1 = texture2D(uGrain, vWPos.xz * 0.045).g, n2 = texture2D(uGrain, vWPos.xz * 0.13 + 0.3).g, b = smoothstep(-0.7, 0.7, uBloom * 10.5 - length(mp * vec2(1.0, 1.25)) + (n1 - 0.5) * 5.0 - 0.8), ck = smoothstep(0.022, 0.004, abs(n2 - 0.5)) * 0.4; vec3 dry = mix(vec3(0.78, 0.6, 0.32), vec3(0.88, 0.74, 0.45), n1) * (1.0 - ck), wet = mix(vec3(0.2, 0.5, 0.13), vec3(0.42, 0.68, 0.2), n1 * 1.2); diffuseColor.rgb *= mix(dry, wet, b); } ' + DIM } }); this.floor.receiveShadow = true; this.group.add(this.floor);
    this.pond = new Group(); { const q = new Stack(); q.sheet(blob(0, 0, 1.5, 0.95, 8, 0.2), 0, 0.03, '#fdf3d8', { edge: '#fdf8ee' }); q.sheet(blob(0, 0, 1.3, 0.78, 8, 0.2), 0.03, 0.05, '#5fb9e0', { edge: '#8fd8f0' }); q.sheet(blob(-0.2, 0.05, 0.6, 0.3, 11, 0.2), 0.05, 0.06, '#9fe0f4', { edge: '#c8f2fb' }); this.pond.add(q.mesh()); this.pond.position.set(M.x - 3.4, M.y, M.z + 2.6); this.group.add(this.pond); }
    this._flowers(r, dens, M); this._sheep(M);
  }
  _flowers(r, dens, M) {
    // one flower: a stem that bends as a whole, and a head of seven petals that open
    const p = [], k = [], ix = [], n = 7, v = (x, y, z, u, part) => { p.push(x, y, z); k.push(u, part); return p.length / 3 - 1; }; for (let i = 0; i <= n; i++) for (let j = 0; j < 4; j++) { const a = j / 4 * TAU; v(Math.cos(a), 0, Math.sin(a), i / n, 0); if (i < n) { const b = i * 4 + j, c = i * 4 + (j + 1) % 4; ix.push(b, b + 4, c, c, b + 4, c + 4); } }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = [[0.03, 0], [0.24, -0.16], [0.24, 0.16], [0.42, -0.1], [0.42, 0.1], [0.5, 0]].map(([d, w]) => v(d, w, a, 1, 1)); ix.push(q[0], q[1], q[2], q[1], q[3], q[2], q[2], q[3], q[4], q[3], q[5], q[4]); }
    { const g = new IcosahedronGeometry(0.13, 1), P = g.attributes.position, b = p.length / 3; for (let i = 0; i < P.count; i++) { v(P.getX(i), P.getY(i) * 0.7 + 0.03, P.getZ(i), 1, 2); ix.push(b + i); } }
    const g = new InstancedBufferGeometry(), m = Math.round(64 * dens), A = new Float32Array(m * 4), B = new Float32Array(m * 4), cs = ['#ff5f6f', '#ffd23f', '#ffffff', '#ff9fc6', '#a78bf5', '#ff8f3f', '#7fc4ff'].map((c) => new Color(c)), used = []; g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(p.map(() => 0.577), 3)); g.setAttribute('aK', new Float32BufferAttribute(k, 2)); g.setIndex(ix);
    for (let i = 0; i < m; i++) { let x, z, tries = 0; do { const a = r() * TAU, d = Math.sqrt(r()) * 0.86; x = Math.cos(a) * d * M.r; z = Math.sin(a) * d * M.r * 0.8; } while (tries++ < 40 && (used.some((q) => Math.hypot(q[0] - x, q[1] - z) < (i < 9 ? 2.1 : 0.7)) || Math.hypot(x + 3.4, (z - 2.6) * 1.4) < 1.9)); used.push([x, z]); const big = i < 9, H = big ? 1.5 + r() * 0.9 : 0.5 + r() * 0.5, c = cs[i % cs.length]; A.set([M.x + x, M.z + z, H, 1.57 + (r() - 0.5) * 1.5], i * 4); B.set([0.1 + 0.62 * Math.hypot(x, z * 1.25) / M.r + r() * 0.1, c.r, c.g, c.b], i * 4); }
    g.setAttribute('aA', new InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new InstancedBufferAttribute(B, 4)); g.instanceCount = m; const V = { wind: true, pars: 'attribute vec2 aK; attribute vec4 aA, aB; uniform float uBloom; varying vec3 vFc;', begin: `
      float g = smoothstep(aB.x, aB.x + 0.26, uBloom * 1.12), H = aA.z * mix(0.6, 1.0, g) * (1.0 + 0.1 * sin(g * 3.14159)), sz = sqrt(aA.z) * 0.95; vec2 w = mcWind(aA.xy); float Bn = mix(2.75, 0.85, g) + w.y * 0.25 + 0.001, u = aK.x; vec3 d = vec3(cos(aA.w + w.x * 0.1), 0.0, sin(aA.w + w.x * 0.1)), up = vec3(0.0, 1.0, 0.0), T = d * sin(Bn * u) + up * cos(Bn * u), N = d * cos(Bn * u) - up * sin(Bn * u), S = cross(T, N); vec3 c = vec3(aA.x, ${M.y.toFixed(2)}, aA.y) + H * (d * (1.0 - cos(Bn * u)) + up * sin(Bn * u)) / Bn;
      if (aK.y < 0.5) { transformed = c + (N * position.x + S * position.z) * 0.032 * sz; vFc = mix(vec3(0.5, 0.42, 0.18), vec3(0.16, 0.5, 0.17), g); }
      else if (aK.y < 1.5) { float a = position.z, ph = mix(0.4, 1.42, g) + sin(a * 3.0 + aA.x) * 0.06; vec3 R = N * cos(a) + S * sin(a), Q = S * cos(a) - N * sin(a); transformed = c + (T * cos(ph) * position.x + R * sin(ph) * position.x + Q * position.y * mix(0.55, 1.0, g)) * sz; vFc = mix(vec3(0.62, 0.5, 0.3), aB.yzw, g) * (0.7 + 0.75 * position.x); }
      else { transformed = c + (N * position.x + T * position.y + S * position.z) * sz; vFc = mix(vec3(0.45, 0.33, 0.16), vec3(1.0, 0.7, 0.12), g); }`, normal: 'objectNormal = normalize(vec3(0.15, 0.75, 0.65));' };
    this.flowers = new Mesh(g, paper({ side: DoubleSide, grain: 0, wrap: 0.6, thin: 0.4, rim: 0.1, vert: V, frag: { pars: 'varying vec3 vFc;', color: 'diffuseColor.rgb = vFc;' }, uniforms: { uBloom: this.u }, key: 'thirst' })); this.flowers.frustumCulled = false; this.group.add(this.flowers);
  }
  // sheep: the same wool as the clouds, on four black legs
  _sheep(M) {
    const p = [], c = '#2a2438', w = '#fbfaf6', r = rng(4); for (let i = 0; i < 22; i++) { const y = 1 - 2 * (i + 0.5) / 22, q = Math.sqrt(1 - y * y), a = i * 2.39996; p.push([new IcosahedronGeometry(0.15 + r() * 0.03, 1), w, at(Math.cos(a) * q * 0.34, 0.46 + y * 0.2, Math.sin(a) * q * 0.22)]); } for (const x of [-0.2, 0.2]) for (const z of [-0.12, 0.12]) p.push([new CylinderGeometry(0.035, 0.03, 0.3, 6), c, at(x, 0.15, z)]); p.push([new SphereGeometry(0.13, 12, 9), c, at(0.47, 0.6, 0, 0, 0, -0.35, 1.25, 0.95, 0.85)]); for (const s of [-1, 1]) p.push([new SphereGeometry(0.06, 8, 6), c, at(0.42, 0.66, s * 0.14, 0, 0, 0, 0.6, 0.5, 1.2)], [new SphereGeometry(0.022, 6, 5), '#ffffff', at(0.57, 0.63, s * 0.075)]); p.push([new IcosahedronGeometry(0.1, 1), w, at(0.4, 0.74, 0)]);
    const g = solid(p, { grain: 0.7, wrap: 0.5 }); this.herd = [[-1.6, 0.6, 0.2], [0.9, 1.9, 2.7], [2.6, 0.2, -0.5], [-0.3, -1.6, 1.2], [4.0, 1.7, 3.4]].map((q, i) => ({ x: M.x + q[0], z: M.z + q[1], a: q[2], s: 1.05 + 0.2 * ((i * 3) % 4) / 3, ph: i * 1.7 })); this.sheep = new InstancedMesh(g.geometry, g.material, this.herd.length); this.sheep.castShadow = this.sheep.receiveShadow = true; this.sheep.frustumCulled = false; this._m = new Mesh(); this.group.add(this.sheep);
  }
  snap(k) { this.bloom = this.k = k; this.update(0.001, 0); }
  update(dt, t) {
    this.k += (this.bloom - this.k) * (1 - Math.exp(-dt * 4)); this.u.value = this.k; const p = smooth(clamp01((this.k - 0.35) / 0.5)); this.pond.scale.set(Math.max(0.01, p), 1, Math.max(0.01, p)); this.pond.visible = p > 0.02;
    this.herd.forEach((s, i) => { const joy = smooth(clamp01((this.k - 0.2 - i * 0.07) / 0.25)), h = Math.abs(Math.sin(t * 4.2 + s.ph)) * 0.34 * joy, m = this._m; m.position.set(s.x, MEADOW.y + h, s.z); m.rotation.set(0, s.a + Math.sin(t * 0.5 + s.ph) * 0.3 * (0.3 + joy), Math.sin(t * 8.4 + s.ph * 2) * 0.12 * joy); m.scale.setScalar(s.s); m.updateMatrix(); this.sheep.setMatrixAt(i, m.matrix); }); this.sheep.instanceMatrix.needsUpdate = true;
  }
}

// ── the neighbours ── who they are and what they are doing up here
const LIVES = {
  grandma: { cloud: { w: 10.8, d: 6.2, h: 2.7, seed: 21, tall: 0.75 }, dx: -2.45, dz: -0.1, house: { w: 2.5, h: 1.55, d: 1.8, wall: '#cbb4f4', roof: { kind: 'front', h: 1.1, color: '#5f6cb0', over: 0.2 }, door: { x: 0.5, w: 0.64, h: 1.1, color: '#c9473c' }, rows: [{ y: 0.52, xs: [-0.56], w: 0.66, h: 0.66, round: 1 }], seed: 32 }, at: [-2.0, 2.4, 0.12], pose: { pose: 'sit', dangle: true, L: 'hold' } },
  grandpa: { cloud: { w: 6.8, d: 4.6, h: 2.1, seed: 27 }, dx: 1.4, house: { w: 2.0, h: 1.35, wall: '#a9dcc0', roof: { kind: 'front', h: 1.05, color: '#3f8f7a', over: 0.18 }, door: { x: 0.36, w: 0.58, h: 1.02, color: '#a5663a' }, rows: [{ y: 0.52, xs: [-0.48], w: 0.54, h: 0.56, round: 1 }], seed: 36 }, at: [-2.1, 1.45, -0.55], pose: { pose: 'sit', dangle: true, L: 'reach' } },
  curly: { cloud: { w: 6, d: 4.4, h: 2.2, seed: 33 }, dx: 0.9, house: { w: 1.75, h: 2.0, wall: '#ffb78c', roof: { kind: 'front', h: 1.05, color: '#3f7fae', over: 0.18 }, door: { x: 0, w: 0.6, h: 1.05, color: '#5a4a8e' }, rows: [{ y: 1.3, xs: [0], w: 0.5, h: 0.52, round: 1 }], seed: 42 }, at: null, pose: { pose: 'sit', dangle: true, L: 'up' } },
  mama: { cloud: { w: 6.8, d: 4.6, h: 2.1, seed: 36 }, dx: 0.2, house: { w: 2.2, h: 1.45, wall: '#a5caf8', roof: { kind: 'front', h: 1.1, color: '#f3f5fd', over: 0.2 }, door: { x: 0.5, w: 0.6, h: 1.05, color: '#d8567a' }, rows: [{ y: 0.52, xs: [-0.44], w: 0.6, h: 0.6, square: true }], seed: 48 }, at: [1.35, 1.15, -0.2], pose: { L: 'hips' } },
  flame: { cloud: { w: 5.8, d: 4.2, h: 2.0, seed: 43 }, dx: 0.3, house: { w: 1.7, h: 1.35, wall: '#f9b4d6', roof: { kind: 'front', h: 1.35, color: '#e9a53f', over: 0.18 }, door: { x: 0, w: 0.6, h: 1.0, color: '#3f7f78' }, rows: [], seed: 53 }, at: [0.95, 1.05, 0.2], pose: { L: 'up' } }
};
export class Neighbour {
  constructor(id, o) {
    const L = LIVES[id], tier = o.tier; this.id = id; this.cloud = new Cloud(Object.assign({ tier, live: true, x: 0, y: ALT, z: 0 }, L.cloud)).yarn(id === 'grandma' ? 4 : 2); this.group = this.cloud.group; this.things = []; const c = this.cloud, D = c.deck; this.home = new Home({ cloud: c, tier, dx: L.dx, dz: L.dz || 0, garden: false, house: Object.assign({ bars: false }, L.house) });
    const w = this.who = new Statue(id, Object.assign({ size: /grand|mama/.test(id) ? 0.62 : 0.72 }, L.pose)); this.lit = 0; this.want = 0; const win = this.home.house.windows[0], p = win ? new Vector3(win.x, win.y + win.h / 2, 0.12) : new Vector3(0.5, 1.3, 0.1); this.halo = new Halo({ r: 1.5, color: '#ffbf5e', power: 0, at: p }); this.home.house.group.add(this.halo.group);
    const add = (m) => { D.add(m); return m; }; if (L.at) { w.group.position.set(L.at[0], c.stand(L.at[0], L.at[1]) + (L.pose.pose === 'sit' ? 0.02 : 0), L.at[1]); w.group.rotation.y = L.at[2]; D.add(w.group); }
    if (id === 'grandma') { const y = w.group.position.y, x0 = L.at[0], z0 = L.at[1], cs = ['#e8455a', '#fff1d8', '#ffb52e', '#fff1d8', '#5fb0e8', '#fff1d8'], p = cs.concat(cs, cs).map((c, i) => [new PlaneGeometry(0.36, 0.17, 2, 1).translate(0, -0.085 - i * 0.17, 0), c, at(x0 - 0.02, y + 0.15, z0 + 0.4), true]); add(hanging(p.concat([[new SphereGeometry(0.13, 12, 9), '#5fb0e8', at(x0 + 0.62, y + 0.1, z0 - 0.5)], [new SphereGeometry(0.1, 12, 9), '#ffb52e', at(x0 + 0.42, y + 0.07, z0 - 0.34)], [new CylinderGeometry(0.008, 0.008, 0.5, 5), '#8a5a34', at(x0 - 0.1, y + 0.26, z0 + 0.36, 0.4, 0, 1.1)], [new CylinderGeometry(0.008, 0.008, 0.5, 5), '#8a5a34', at(x0 + 0.08, y + 0.26, z0 + 0.36, 0.4, 0, -1.1)]]))); }
    if (id === 'grandpa') { const a = new Vector3(-2.35, c.stand(-2.1, 1.45) + 0.42, 1.75), b = new Vector3(-4.3, a.y + 1.15, 2.5), rod = new TubeGeometry(new CatmullRomCurve3([a, a.clone().lerp(b, 0.5).add(new Vector3(0, 0.16, 0)), b]), 12, 0.02, 5); add(solid([[rod, '#a5663a', null], [new CylinderGeometry(0.2, 0.16, 0.26, 12), '#7fb4d8', at(-1.35, c.stand(-1.35, 1.3) + 0.12, 1.3)]])); const l = new Group(); l.position.copy(b); l.add(solid([[new CylinderGeometry(0.007, 0.007, 4.6, 4), '#ffffff', at(0, -2.3, 0)], [new SphereGeometry(0.07, 10, 8), '#e8333c', at(0, -4.3, 0)], [new TorusGeometry(0.06, 0.012, 5, 10, 4), '#7a7f94', at(0, -4.68, 0)]])); add(l); this.line = l; }
    if (id === 'curly') { const s = this.swing = new Group(), y = -1.35; s.position.set(-1.7, y, 0.7); s.add(solid([[new CylinderGeometry(0.014, 0.014, 2.5, 5), '#e8c98a', at(-0.26, -1.25, 0)], [new CylinderGeometry(0.014, 0.014, 2.5, 5), '#e8c98a', at(0.26, -1.25, 0)], [new BoxGeometry(0.66, 0.05, 0.26), '#e8453c', at(0, -2.5, 0)]])); w.group.position.set(0, -2.46, 0.02); s.add(w.group); add(s); }
    if (id === 'mama') { const m = washing(['#ffffff', '#ffd23f', '#ff9fb8', '#8fd0b4']); m.position.set(-2.1, c.stand(-2.1, 0.5), 0.5); m.rotation.y = 0.35; add(m); }
    if (id === 'flame') { const k = this.kite = new Group(), d = [[0, 0.62], [0.42, 0.1], [0, -0.7], [-0.42, 0.1]], f = new Group(); f.add(solid([[cut(outline(d), 0.03), '#e8333c', null], [cut(outline([[0, 0.62], [0.42, 0.1], [0, 0.1]]), 0.035), '#ffd23f', null], [cut(outline([[0, 0.1], [0, -0.7], [-0.42, 0.1]]), 0.035), '#ffd23f', null], ...[1, 2, 3, 4].map((i) => [cut(outline([[-0.12, 0.05], [0.12, -0.05], [0.12, 0.05], [-0.12, -0.05]]), 0.02), i % 2 ? '#5fb0e8' : '#ff8f3f', at(Math.sin(i * 1.4) * 0.1, -0.72 - i * 0.24, 0, 0, 0, i)])])); k.add(f); this.face = f; this.string = new Mesh(new CylinderGeometry(0.007, 0.007, 1, 4).translate(0, 0.5, 0), paper({ color: '#ffffff', grain: 0 })); add(k); add(this.string); this.hand = new Vector3(0.72, c.stand(0.95, 1.05) + 0.95, 1.1); }
    if (id === 'curly' || id === 'flame') this.home.smoke.mesh.visible = false; this.shadows(false); this.t = o.t || 0; this.wind = 0; this.joined = false;
  }
  // far houses throw no shadows (each costs as much again as the house itself)
  shadows(on) { this.group.traverse((m) => { if (m.isMesh && m !== this.cloud.fluff && !m.material.transparent) m.castShadow = on; }); return this; }
  lamp(k) { this.want = k; }
  greet() { this.who.wave(2.4); this.who.mood(2); this.cloud.squash(1.4); this.calm = 2.6; }
  update(dt, t, wind) {
    this.cloud.update(dt, t); this.home.wind = this.wind; this.home.update(dt, t, wind); this.who.update(dt); for (const q of this.things) q.update(dt, t, wind); if (this.calm > 0) { this.calm -= dt; if (this.calm <= 0) this.who.mood(0); }
    this.lit += (this.want - this.lit) * (1 - Math.exp(-dt * 2.5)); this.home.light(0.15 + 0.85 * this.lit); this.halo.k.value = 0.5 * this.lit; this.halo.mesh.visible = this.lit > 0.02;
    if (this.line) this.line.rotation.set(Math.sin(t * 0.8) * 0.05, 0, Math.sin(t * 0.63) * 0.06 - this.cloud.vel.x * 0.05); if (this.swing) this.swing.rotation.set(Math.sin(t * 1.9) * 0.42, 0, -this.cloud.vel.x * 0.04);
    if (this.kite) { const a = this.wind, r = 1.9, k = this.kite; k.position.set(0.72 + Math.cos(a) * r + Math.sin(t * 0.7) * 0.3, 3.7 + Math.sin(t * 0.9) * 0.22, 0.6 - Math.sin(a) * r * 0.6); this.face.rotation.set(-0.35, 0.2 * Math.sin(t), -Math.cos(a) * 0.5 + Math.sin(t * 1.3) * 0.14); const s = this.string, d = (this._d || (this._d = new Vector3())).copy(k.position).sub(this.hand); s.position.copy(this.hand); s.scale.set(1, d.length(), 1); s.quaternion.setFromUnitVectors(UP, d.normalize()); }
  }
}
const UP = new Vector3(0, 1, 0);

// ── she, her cat who does not care, and the suitcase ── on foot over the wool and in the air from cloud to cloud. `run` is whose clock it
// goes by: a chapter, or the scope of a beat on the reading page
const GOLD = { size: 0.72, leg: 1, head: 1.05, base: '#ffca2c', dark: '#e59a12', light: '#fff0b8', stripes: 0.5, tip: 0 };       // the yellow cat from the corner of Inese's picture
const swing = (a, b) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
export class Crew {
  constructor(heavens) { this.group = new Group(); this.girl = new Doll('blond', { size: 0.74 }); this.cat = new Cat('kitten', { mode: 'curl', build: GOLD }); this.box = new Suitcase(0.92); this.box.group.visible = false; this.put(this.girl, heavens.mine.cloud, 0.45, 0.75, 0.25); this.put(this.cat, heavens.mine.cloud, -0.55, 1.0, 0.5); this.put(this.box, heavens.mine.cloud, -0.4, 0.55); heavens.fine(this.girl.group); heavens.coat(this.cat); }
  update(dt) { this.girl.update(dt); this.cat.update(dt); this.box.update(dt); }
  put(who, cloud, x, z, yaw) { cloud.deck.add(who.group); who.group.position.set(x, cloud.stand(x, z), z); if (yaw !== undefined && who !== this.box) who.yaw = yaw; }
  turn(run, who, yaw, sec) { const a = who.yaw, d = swing(a, yaw); return run.tween(sec || 0.5, (k) => { who.yaw = a + d * k; }).catch(() => {}); }
  async walk(run, who, cloud, x, z, sec) { const p = who.group.position, x0 = p.x, z0 = p.z, y0 = p.y, y1 = cloud.stand(x, z), L = Math.hypot(x - x0, z - z0), s = sec || Math.max(0.3, L / 1.1); this.turn(run, who, who === this.girl ? Math.atan2(x - x0, z - z0) : Math.atan2(-(z - z0), x - x0), 0.3); who.speed = L / s; await run.tween(s, (k) => { const u = lerp(x0, x, k), v = lerp(z0, z, k); p.set(u, Math.max(cloud.stand(u, v), lerp(y0, y1, k) - 0.06), v); }, ease.linear); who.speed = 0; }          // (over the hollows, not through them)
  // several at once in one arc onto another cloud (the second keeps its place beside the first)
  async hop(run, list, cloud, x, z, dur, high) {
    const A = list.map((o, i) => { cloud.deck.attach(o.group); const u = x + i * 0.55; return { o, from: o.group.position.clone(), to: new Vector3(u, cloud.stand(u, z), z) }; }), g = this.girl, c = this.cat; for (const q of A) { const dx = q.to.x - q.from.x, dz = q.to.z - q.from.z; if (q.o === c) { c.yaw = Math.atan2(-dz, dx); c.mode = 'stand'; } else if (q.o === g) { g.yaw = Math.atan2(dx, dz); g.arms.L = g.arms.R = 'up'; } }
    await run.tween(dur, (k) => { for (const q of A) { q.o.group.position.lerpVectors(q.from, q.to, k); q.o.group.position.y += Math.sin(Math.PI * k) * (high || 1.35); if (q.o === c) c.air = k; } }, ease.linear); for (const q of A) { if (q.o === c) c.air = null; else if (q.o === g) g.arms.L = g.arms.R = 'down'; }
  }
  // the suitcase comes along, swinging, to another place on the same cloud
  bring(run, cloud, x, z, sec) { const p = this.box.group.position, a = p.clone(), b = new Vector3(x, cloud.stand(x, z), z); return run.tween(sec, (k) => { p.lerpVectors(a, b, k); p.y += Math.abs(Math.sin(Math.PI * 2 * k)) * 0.16; }).catch(() => {}); }
  // the house folds flat and slips into the open suitcase (both stand on the same cloud)
  async pack(run, home) {
    const h = home.box, a = home.place, b = this.box.group.position.clone().add(new Vector3(0, 0.25, -0.1)); home.fold(0.44); await run.wait(0.85); home.house.group.scale.z = 0.03; home.want = home.k; await run.tween(0.85, (k) => { h.position.lerpVectors(a, b, k); h.position.y += Math.sin(Math.PI * k) * 1.5; h.scale.setScalar(Math.max(0.01, 1 - k * 0.97)); h.rotation.z = k * 2.2; }, ease.inOutCubic); h.visible = false; this.box.open = 0;
  }
}

// ── the whole place ── below, clouds with and without houses, the meadow, the wind and the hour. The cloud with the yellow house is
// `mine` (cloud and home); after the move it is the free half of grandma's (`next`).
export class Heavens {
  // {show, folk: ids of the neighbours, drift: how many empty clouds}
  constructor(o) { this.o = o; this.show = o.show; this.tier = o.show.tier; this.group = new Group(); this.things = []; this.folk = {}; this.free = []; this.shy = []; this.cats = []; this.near = true; this.k = this.goal = this.rate = 0; for (const s of SHADOWS.value) s.w = 0; }
  // a dozen clouds are sculpted and seven houses painted: between two pieces the page gets to breathe. It is always built to the end, even if
  // somebody has left meanwhile: whoever waits for it may count on every part
  async build() {
    const o = this.o, tier = this.tier, add = (x) => { this.group.add(x.group); this.things.push(x); return x; }, rest = () => new Promise((r) => setTimeout(r, 0)), r = rng(15), n = o.drift === undefined ? 5 : o.drift;
    this.below = add(new Below({ tier })); await rest(); this.mine = { cloud: add(new Cloud({ tier, live: true, x: 0, y: ALT, z: 0, w: 8.6, d: 5.8, h: 2.4, seed: 3, heart: [-1.2, 0.3] })).yarn(4) }; await rest(); this.mine.home = new Home({ cloud: this.mine.cloud, tier }); this.things.push(this.mine.home);
    for (const id of o.folk || Object.keys(LIVES)) { await rest(); this.folk[id] = add(new Neighbour(id, { tier })); } if (this.folk.grandma) { await rest(); this.next = { cloud: this.folk.grandma.cloud, home: new Home({ cloud: this.folk.grandma.cloud, tier, dx: 1.8, dz: 0, slot: 1 }) }; this.next.home.fold(0, true).show(0, true); this.things.push(this.next.home); }
    for (let i = 0; i < n; i++) { await rest(); const c = add(new Cloud({ tier, cell: 0.22, step: 0.42, x: [-34, 34, -8, 14, -52, 44][i % 6], y: ALT + [-6, 4, -9, -4, 3, -7][i % 6], z: [-26, -30, -44, -52, -48, -14][i % 6], w: 6 + r() * 5, d: 3.6 + r() * 2, h: 2 + r() * 0.8, seed: 70 + i, cast: false })); c.home0 = c.pos.clone(); c.pace = 0.35 + r() * 0.3; this.free.push(c); }
    await rest(); this.alp = add(new HighMeadow({ tier })); this.rain = add(new Rain(tier.name === 'high' ? 760 : tier.name === 'mid' ? 520 : 300)); this.bow = add(new Rainbow({ x: MEADOW.x - 1, y: MEADOW.y - 2.5, z: -9.5, r: 12 })); this.wind = add(new Breeze(tier.name === 'low' ? 9 : 14)); this.blow(1, 0, 0.6);
    for (const h of [this.mine.home].concat(this.next ? [this.next.home] : [])) this.fine(h.vane, ...h.items.map((q) => q.g)); return this;
  }
  // small things that throw a shadow only while the camera is near enough to show it (from afar each shadow would cost as much as the thing itself)
  // … and cats that show their eyes and their full coat only then
  coat(cat) { this.cats.push(cat); this._coat(cat); }
  _coat(c) { c.head.visible = this.near; c.setShells(this.near ? Math.round(this.tier.shells * (c.size < 0.9 ? 0.7 : 0.9)) : 4); }
  fine(...list) { for (const g of list) g.traverse((m) => { if (m.isMesh && m.castShadow) this.shy.push(m); }); return this; }
  // the hour: 'morning' | 'evening' | 'dusk' (sec: 0 = at once)
  hour(name, sec) { setHour(this.show.sky, name, sec); this.goal = name === 'morning' ? 0 : 1; this.rate = sec ? 1 / sec : 0; if (!sec) { this.k = this.goal; this.below.hour(this.k); } }
  // the wind blows towards (x, z)
  blow(x, z, amount) { this.wind.dir.set(x, 0, z).normalize(); this.wind.amount = amount; const a = Math.atan2(-this.wind.dir.z, this.wind.dir.x); this.mine.home.wind = a; if (this.next) this.next.home.wind = a; for (const id in this.folk) this.folk[id].wind = a; }
  scatter(list, quick) { this.free.forEach((c, i) => { const q = list[i % list.length], g = q.isVector3 ? q.clone() : new Vector3(...q); if (quick) { c.pos.copy(g); c.home0.copy(g); c.goal = null; } else c.goal = g; }); }
  lamps(k) { for (const id in this.folk) this.folk[id].lamp(k); }
  update(dt, t, wind) {
    if (this.k !== this.goal && this.rate) { this.k += clamp(this.goal - this.k, -dt * this.rate, dt * this.rate); this.below.hour(smooth(this.k)); }
    const d = this.wind.dir; for (const c of this.free) { c.vel.set(d.x * c.pace, 0, d.z * c.pace * 0.4); if (c.goal) { c.vel.copy(c.goal).sub(c.pos).multiplyScalar(0.55).clampLength(0, 9); if (c.pos.distanceTo(c.goal) < 1.5) { c.home0.copy(c.goal); c.goal = null; c.pace *= 0.4; } } c.pos.addScaledVector(c.vel, dt); const e = c.pos.x - c.home0.x; if (!c.goal && Math.abs(e) > 26) c.pos.x -= Math.sign(e) * 52; }
    this.wind.u.uMid.value.copy(this.show.cam.cur.at); for (const q of this.things) q.update(dt, t, wind === undefined ? 0.35 : wind);
    const near = this.show.cam.cur.dist < 34; if (near !== this.near) { this.near = near; for (const m of this.shy) m.castShadow = near; for (const c of this.cats) this._coat(c); }
    let i = 0; const S = SHADOWS.value, put = (c, k) => { if (i < 12) S[i++].set(c.pos.x - 6, c.pos.z - 25, c.o.w * 0.6 * (0.25 + 0.75 * c.k), c.group.visible ? 0.8 * k : 0); }; put(this.mine.cloud, clamp01(this.mine.cloud.k * 3)); for (const id in this.folk) put(this.folk[id].cloud, 1); for (const c of this.free) put(c, 0.8); while (i < 12) S[i++].w = 0;
  }
}
