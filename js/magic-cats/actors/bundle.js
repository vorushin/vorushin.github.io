// Magic cats — a tale, wrapped in a little white sheet: a knotted cloth with four ears and a warm light inside. It carries a
// lamp of its own (sky.lamp), so whoever carries it is lit by the story. `open` (0 … 1) lets the cloth fall away.

import { Group, Mesh, SphereGeometry, TorusGeometry, BufferGeometry, Float32BufferAttribute, mergeGeometries } from '../../vendor/three.min.js';
import { paper, DoubleSide } from '../engine/shade.js';
import { Halo } from '../world/fx.js';
import { TAU, lerp, clamp01, smooth } from '../util.js';

let BODY = null, EARS = null;
function body() {
  if (BODY) return BODY; const g = new SphereGeometry(1, 40, 26), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x), u = clamp01((y + 0.2) / 1.2), q = Math.hypot(x, z); const f = 1 + 0.12 * Math.sin(a * 9 + Math.sin(a * 2) * 1.2) * u * u + 0.03 * Math.sin(a * 5 + y * 3); x *= f * (1 - 0.18 * u * u); z *= f * (1 - 0.18 * u * u); y = y * 0.9 + 0.22 * Math.pow(u, 5) * (1 - q * 0.4); if (y < -0.72) y = lerp(y, -0.74, 0.6); p.setXYZ(i, x, y, z); }
  g.deleteAttribute('uv'); g.computeVertexNormals(); g.userData.keep = true; return (BODY = g);
}
function ears() {
  if (EARS) return EARS; const out = [];
  const knot = new TorusGeometry(0.17, 0.1, 8, 14); knot.rotateX(Math.PI / 2 + 0.2); knot.translate(0, 1.06, 0); knot.deleteAttribute('uv'); out.push(knot.toNonIndexed());
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.6, L = k % 2 ? 0.5 : 0.64, p = [], n = 5, at = (u, v) => { const w = 0.27 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - u * 0.25), r = 0.05 + L * u, y = 1.1 + 0.26 * Math.sin(u * 2.5) - 0.2 * u * u + v * v * 0.08, c = Math.cos(a), s = Math.sin(a); return [c * r - s * v * w, y, s * r + c * v * w]; }; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u0 = i / n, u1 = (i + 1) / n, A = at(u0, 0), B = at(u0, s), C = at(u1, 0), D = at(u1, s); p.push(...A, ...B, ...C, ...B, ...D, ...C); } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); out.push(g); }
  EARS = mergeGeometries(out); EARS.userData.keep = true; return EARS;
}

export class Bundle {
  // {r: radius, sky, tale, power}
  constructor(o) {
    o = o || {}; this.r = o.r || 0.17; this.group = new Group(); this.sky = o.sky || null; this.tale = o.tale || null; this.warm = 1; this.open = 0; this.t = Math.random() * 9;
    const heart = this.heart = { value: 1 }, m = paper({ color: '#fffaf0', grain: 0.55, wrap: 0.5, rim: 0.5, thin: 0.4, side: DoubleSide, key: 'bundle', uniforms: { uHeart: heart }, frag: { pars: 'uniform float uHeart;', end: 'float gl = 0.55 + 0.45 * saturate(dot(normalize(vViewPosition), normal)); float fold = 0.5 + 0.5 * sin(atan(vOPos.z, vOPos.x) * 9.0 + sin(atan(vOPos.z, vOPos.x) * 2.0) * 1.2), lowr = smoothstep(1.25, -0.5, vOPos.y), upw = 0.5 + 0.5 * dot(normal, normalize((viewMatrix * vec4(-0.35, 0.85, 0.4, 0.0)).xyz)); /* shaded by hand: its own lamp would bleach it */ outgoingLight = diffuseColor.rgb * mix(vec3(0.34, 0.33, 0.44), vec3(0.8, 0.79, 0.84), upw) * (0.7 + 0.3 * mix(1.0, fold, smoothstep(-0.3, 0.8, vOPos.y))); outgoingLight += vec3(1.0, 0.56, 0.17) * uHeart * (0.1 + 0.85 * pow(gl, 4.0) * lowr) * mix(1.0, 0.55 + 0.45 * fold, smoothstep(-0.2, 0.7, vOPos.y));' } });
    this.inner = new Group(); this.group.add(this.inner); this.body = new Mesh(body(), m); this.ears = new Mesh(ears(), m); this.body.castShadow = true; this.inner.add(this.body, this.ears); this.inner.scale.setScalar(this.r); this.mat = m;
    this.halo = new Halo({ r: this.r * 5.2, color: '#ffb04a', power: 0.3 }); this.group.add(this.halo.group);
    this.hang = o.hang !== false; this.inner.position.y = this.hang ? -this.r * 1.42 : 0; this.halo.group.position.y = this.inner.position.y;
    this.lamp = this.sky ? this.sky.lamp({ color: '#ffb45a', power: o.power || 2.0, reach: 4.2 }) : null;
  }
  update(dt) {
    this.t += dt; const b = 0.86 + 0.1 * Math.sin(this.t * 2.1) + 0.05 * Math.sin(this.t * 5.3), w = this.warm * b, op = this.open;
    this.heart.value = w * (1 + op * 2.2); this.halo.k.value = 0.3 * w * (1 + op * 1.6); this.inner.scale.set(this.r * (1 + op * 0.75), this.r * lerp(1, 0.22, smooth(op)), this.r * (1 + op * 0.75)); this.ears.scale.setScalar(1 - op * 0.9);
    if (this.lamp) { this.group.updateMatrixWorld(); this.lamp.pos.setFromMatrixPosition(this.halo.group.matrixWorld); this.lamp.want = w; }
  }
  dispose() { if (this.lamp) this.sky.unlamp(this.lamp); if (this.group.parent) this.group.parent.remove(this.group); }
}
