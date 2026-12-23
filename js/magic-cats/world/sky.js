// Magic cats — the sky, and with it the hour of the day: dome, stars, moon or sun, the light they throw and
// the colour of the air. `SKIES` holds one entry per hour (or dream); `sky.set(name)` jumps to one,
// `sky.to(name, seconds)` drifts there, and everything in the world follows, because every material reads
// the same uniforms (engine/shade.js).

import {
  Group, Mesh, SphereGeometry, PlaneGeometry, ShaderMaterial, BackSide, Color, Vector3, HemisphereLight, DirectionalLight, PointLight,
  AdditiveBlending, InstancedMesh, InstancedBufferAttribute, Matrix4, CustomBlending, OneFactor, OneMinusSrcAlphaFactor
} from '../../vendor/three.min.js';
import { U, SKY_GLSL, dummyFog } from '../engine/shade.js';
import { lerp, smooth, rng } from '../util.js';

// top, mid, low: the dome from zenith to horizon · glow: round the moon or sun · dir: where it stands
// orb: its colour (null: none), size: its radius in degrees · key: its light, hs/hg: light from sky and ground
// kd: where that light comes from (a stage lamp to the front, so that faces are lit; default: dir)
// stars 0…1 · air: thickness, mist: low haze · rub: how much pastel shows in the sky · expo, lift, gain, sat: the print
export const SKIES = {
  night: { top: '#070d34', mid: '#152870', low: '#3b539f', glow: '#7f96dd', dir: [-0.5, 0.46, -0.73], orb: '#fbffd0', size: 5.4, key: '#f3f1ff', kp: 2.35, kd: [-0.5, 0.7, 0.51], hs: '#c3c8f4', hg: '#74628f', hp: 1.12, stars: 1, air: 0.0135, mist: 0.16, rub: 1, rim: '#8fa4f0', rimp: 1.4, expo: 1.06, sat: 1.04, vig: 0.5 },
  moonlight: { top: '#0a133f', mid: '#1f3b8c', low: '#5a76bd', glow: '#b9cbf2', dir: [-0.42, 0.52, -0.74], orb: '#fdffd8', size: 9.5, key: '#f6f6ff', kp: 2.8, kd: [-0.5, 0.7, 0.51], hs: '#cbd4f8', hg: '#7c6fa0', hp: 1.18, stars: 0.8, air: 0.0125, mist: 0.22, rub: 1, rim: '#a4b8ff', rimp: 1.9, expo: 1.06, sat: 1.08, vig: 0.46 },
  dusk: { top: '#2c1a72', mid: '#8a3c9e', low: '#ff9a6e', glow: '#ffb27a', dir: [-0.7, 0.16, -0.7], orb: '#ffe2b0', size: 6, key: '#ffcfa6', kp: 2.5, kd: [-0.72, 0.45, 0.53], hs: '#cdb4ff', hg: '#8a5a92', hp: 1.4, stars: 0.35, air: 0.014, mist: 0.2, rub: 0.8, rim: '#ff9fb0', rimp: 1.3, expo: 1.0, sat: 1.08, vig: 0.38 },
  dawn: { top: '#5a74d6', mid: '#e39ac6', low: '#ffc8a2', glow: '#ffd59a', dir: [0.66, 0.16, -0.73], orb: '#fff2c0', size: 5.6, key: '#ffe6c4', kp: 2.9, kd: [0.66, 0.5, 0.56], hs: '#dcd6ff', hg: '#b08fa0', hp: 1.4, stars: 0.08, air: 0.0066, mist: 0.12, rub: 0.6, rim: '#ffd0c0', rimp: 1.1, expo: 1.1, sat: 1.1, vig: 0.24 },
  yellow: { top: '#ffb914', mid: '#ffd92e', low: '#fff08a', glow: '#fffbd8', dir: [-0.45, 0.62, 0.64], orb: null, size: 5, key: '#fffaf0', kp: 3.2, hs: '#ffffff', hg: '#ecca7a', hp: 1.45, stars: 0, air: 0.0056, mist: 0.05, rub: 0.35, rim: '#fff6c0', rimp: 0.7, expo: 1.02, sat: 1.12, vig: 0.16 },
  green: { top: '#3f97ea', mid: '#9ad4f5', low: '#fdf0a8', glow: '#fff6cf', dir: [-0.5, 0.66, 0.56], orb: null, size: 5, key: '#fff8e8', kp: 3.2, hs: '#eef8ff', hg: '#b9cc7a', hp: 1.45, stars: 0, air: 0.0052, mist: 0.05, rub: 0.45, rim: '#fdf7d0', rimp: 0.6, expo: 1.02, sat: 1.12, vig: 0.18 },
  lavender: { top: '#2a0c58', mid: '#7a1f92', low: '#c667c8', glow: '#e7a4ff', dir: [0.5, 0.3, -0.81], orb: '#fff0fb', size: 4.6, key: '#f6e0ff', kp: 2.5, kd: [-0.45, 0.7, 0.55], hs: '#c7adff', hg: '#7a55b4', hp: 1.45, stars: 1, air: 0.016, mist: 0.3, rub: 0.9, rim: '#e0a8ff', rimp: 1.5, expo: 1.05, sat: 1.08, vig: 0.42 },
  sea: { top: '#08123f', mid: '#184a86', low: '#55a3b4', glow: '#9fe0ff', dir: [0.4, 0.42, -0.81], orb: '#fbffd8', size: 7, key: '#e8f3ff', kp: 2.7, kd: [-0.45, 0.68, 0.58], hs: '#a9c8ff', hg: '#4f86a8', hp: 1.35, stars: 0.9, air: 0.0072, mist: 0.26, rub: 0.9, rim: '#8fd0ff', rimp: 1.5, expo: 1.05, sat: 1.08, vig: 0.44 },
  morning: { top: '#6fa6f0', mid: '#bfd8fa', low: '#ffe7c4', glow: '#fff0c8', dir: [0.7, 0.34, -0.62], orb: '#fffbe0', size: 4.6, key: '#fff0d2', kp: 3.0, kd: [0.55, 0.65, 0.52], hs: '#dfeaff', hg: '#b9b0d0', hp: 1.6, stars: 0, air: 0.0062, mist: 0.2, rub: 0.6, rim: '#ffffff', rimp: 0.9, expo: 0.98, sat: 1.05, vig: 0.22 },
  evening: { top: '#3b3f9e', mid: '#c0689e', low: '#ffb070', glow: '#ffcf8a', dir: [-0.72, 0.13, -0.68], orb: '#ffe9b0', size: 6.4, key: '#ffd2a4', kp: 2.7, kd: [-0.7, 0.45, 0.55], hs: '#d0bcff', hg: '#94709c', hp: 1.45, stars: 0.2, air: 0.0066, mist: 0.24, rub: 0.7, rim: '#ffc2a8', rimp: 1.2, expo: 1.0, sat: 1.08, vig: 0.32 },
  pale: { top: '#9cd6e6', mid: '#d6f0f4', low: '#ffffff', glow: '#ffffff', dir: [-0.4, 0.7, 0.59], orb: null, size: 5, key: '#ffffff', kp: 2.6, hs: '#ffffff', hg: '#a9d8e4', hp: 2.2, stars: 0, air: 0.014, mist: 0.34, rub: 0.35, rim: '#ffffff', rimp: 0.6, expo: 0.97, sat: 1.04, vig: 0.12 },
  room: { top: '#0a1038', mid: '#182a72', low: '#40529a', glow: '#7f93ff', dir: [-0.35, 0.42, -0.84], orb: '#fbffd0', size: 5, key: '#b9c8ff', kp: 0.9, hs: '#7a80c8', hg: '#4a3550', hp: 0.7, stars: 1, air: 0.004, mist: 0, rub: 1, rim: '#8a9cff', rimp: 0.7, expo: 1.08, sat: 1.08, vig: 0.6 }
};
const COLS = ['top', 'mid', 'low', 'glow', 'orb', 'key', 'hs', 'hg', 'rim'], NUMS = ['size', 'kp', 'hp', 'stars', 'air', 'mist', 'rub', 'rimp', 'expo', 'sat', 'vig'];
const parse = (d) => { const o = { dir: new Vector3(...d.dir).normalize(), kd: new Vector3(...(d.kd || d.dir)).normalize(), orbA: d.orb ? 1 : 0 }; for (const c of COLS) o[c] = new Color(d[c] || '#ffffff'); for (const n of NUMS) o[n] = d[n]; return o; };
const HOURS = {}; const hour = (n) => HOURS[n] || (HOURS[n] = parse(SKIES[n]));

const DOME = {
  vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `varying vec3 vD; uniform sampler2D uGrain; uniform float uTime, uStars, uRub, uStill; ${SKY_GLSL}
    float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float stars(vec3 d, float n, float thr, float sz) {
      vec3 p = d * n, c = floor(p); float r = h3(c); if (r < thr) return 0.0;
      vec3 s = normalize(c + 0.5 + (vec3(h3(c + 1.7), h3(c + 5.1), h3(c + 9.4)) - 0.5) * 0.6);
      float a = length(cross(d, s)) * n, k = (r - thr) / (1.0 - thr);
      float tw = 0.65 + 0.35 * sin(uTime * (0.6 + 2.0 * h3(c + 2.2)) * (1.0 - uStill) + k * 40.0);
      return smoothstep(sz * (0.35 + 0.65 * k), 0.0, a) * (0.25 + 0.75 * k) * tw;
    }
    void main() {
      vec3 d = normalize(vD), c = mcSky(d);
      vec2 u = vec2(atan(d.z, d.x) * 0.9, d.y * 1.5 + 0.13 * sin(d.x * 3.0));
      // rubbed pastel: broad uneven strokes, and the tooth of the paper where the chalk skipped
      float n = texture2D(uGrain, u * vec2(0.55, 1.2)).g * 0.62 + texture2D(uGrain, u * vec2(1.7, 3.1) + 0.37).g * 0.38;
      float tooth = texture2D(uGrain, u * 5.0).r * 0.55 + texture2D(uGrain, u * 8.0 + 0.2).a * 0.45;
      c *= 1.0 + (n - 0.5) * 0.62 * uRub; c += c * (smoothstep(0.62, 0.95, tooth) * smoothstep(0.42, 0.62, n) * 0.34 - smoothstep(0.42, 0.1, tooth) * 0.12) * uRub;
      if (uStars > 0.01) {
        float s = stars(d, 46.0, 0.86, 0.16) * 0.8 + stars(d.zxy, 90.0, 0.9, 0.2) * 0.5 + stars(d.yzx, 21.0, 0.9, 0.075) * 1.6;
        float gold = step(0.72, h3(floor(d * 46.0) + 3.3));
        c += mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.82, 0.42), gold) * s * uStars * smoothstep(-0.02, 0.24, d.y) * 1.5;
      }
      gl_FragColor = vec4(c, 1.0);
    }`
};
const ORB = {
  vertexShader: 'varying vec2 vU; void main() { vU = position.xy; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p; }',
  fragmentShader: `varying vec2 vU; uniform vec3 uCol, uHalo; uniform sampler2D uGrain; uniform float uA, uTime;
    void main() {
      float r = length(vU) * 5.0, a = atan(vU.y, vU.x);
      float edge = 1.0 + (texture2D(uGrain, vec2(a * 0.32, 0.2)).g - 0.5) * 0.05;
      float disc = smoothstep(edge + 0.045, edge - 0.035, r);
      float m = texture2D(uGrain, vU * 1.5 + 0.21).g * 0.6 + texture2D(uGrain, vU * 4.2).g * 0.4, chalk = texture2D(uGrain, vU * 3.2).r;
      vec3 c = uCol * (1.42 - 0.34 * smoothstep(0.44, 0.66, m) - 0.16 * smoothstep(0.25, 1.0, r)) * (0.86 + 0.28 * chalk);
      float halo = exp(-max(r - 0.9, 0.0) * 1.05) * 0.5 + exp(-max(r - 0.95, 0.0) * 4.2) * 0.45; halo *= smoothstep(5.0, 2.6, r);
      gl_FragColor = vec4(c * disc + uHalo * halo * (1.0 - disc) * (0.86 + 0.3 * m), disc) * uA;
    }`
};
const SPARK = {
  vertexShader: 'attribute vec3 aAt; attribute vec4 aK; varying vec2 vU; varying float vA; uniform float uTime, uStars, uStill; void main() { vU = position.xy; float t = uTime * (1.0 - uStill); vA = uStars * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * aK.y + aK.z), 2.0)); vec4 c = viewMatrix * vec4(cameraPosition + aAt * 260.0, 1.0); c.xy += position.xy * aK.x * (0.85 + 0.15 * vA); gl_Position = projectionMatrix * c; }',
  fragmentShader: 'varying vec2 vU; varying float vA; void main() { vec2 p = abs(vU); float r = length(vU); float s = exp(-p.x * 26.0) * exp(-p.y * 4.6) + exp(-p.y * 26.0) * exp(-p.x * 4.6); float a = clamp(s, 0.0, 1.0) * smoothstep(1.0, 0.3, r) + exp(-r * 13.0) * 0.8; gl_FragColor = vec4(vec3(0.93, 0.96, 1.0) * a * vA * 1.7, 0.0); }'
};

export class Sky {
  constructor(scene, tier) {
    this.scene = scene; scene.fog = dummyFog();
    this.group = new Group(); scene.add(this.group);
    const dome = this.dome = new Mesh(new SphereGeometry(400, 32, 20), new ShaderMaterial(Object.assign({ side: BackSide, depthWrite: false, depthTest: true, uniforms: { uGrain: U.uGrain, uTime: U.uTime, uStill: U.uStill, uStars: { value: 1 }, uRub: { value: 1 }, uSkyTop: U.uSkyTop, uSkyMid: U.uSkyMid, uSkyLow: U.uSkyLow, uMoonDir: U.uMoonDir, uMoonGlow: U.uMoonGlow } }, DOME)));
    dome.frustumCulled = false; dome.renderOrder = -100; this.group.add(dome);
    const orb = this.orb = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { uCol: { value: new Color() }, uHalo: { value: new Color() }, uGrain: U.uGrain, uA: { value: 1 }, uTime: U.uTime } }, ORB)));
    orb.renderOrder = -98; orb.frustumCulled = false; this.group.add(orb);
    const n = 46, sg = new PlaneGeometry(2, 2), at = new Float32Array(n * 3), ak = new Float32Array(n * 4), r = rng(91);
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, y = 0.12 + 0.78 * Math.pow(r(), 1.3), q = Math.sqrt(1 - y * y); at.set([Math.cos(a) * q, y, Math.sin(a) * q], i * 3); ak.set([2.2 + 4.2 * Math.pow(r(), 3), 0.5 + r() * 1.7, r() * 6.28, 0], i * 4); }
    sg.setAttribute('aAt', new InstancedBufferAttribute(at, 3)); sg.setAttribute('aK', new InstancedBufferAttribute(ak, 4));
    const sp = this.sparks = new InstancedMesh(sg, new ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: U.uTime, uStill: U.uStill, uStars: { value: 1 } } }, SPARK)), n);
    const I = new Matrix4(); for (let i = 0; i < n; i++) sp.setMatrixAt(i, I); sp.frustumCulled = false; sp.renderOrder = -99; this.group.add(sp);
    // lights
    this.hemi = new HemisphereLight(0xffffff, 0x000000, 1); this.key = new DirectionalLight(0xffffff, 1);
    const sh = this.key.shadow; this.key.castShadow = true; sh.camera.layers.enable(1); sh.mapSize.set(tier.shadow, tier.shadow); sh.bias = -0.0006; sh.normalBias = 0.035; sh.radius = 2.6;
    this.shadowSize = 11; this.focus = new Vector3();
    scene.add(this.hemi, this.key, this.key.target);
    this.points = []; for (let i = 0; i < tier.points; i++) { const p = new PointLight(0xffc36a, 0, 7, 1.6); scene.add(p); this.points.push(p); }
    this.lamps = [];                       // everything that would like to be a light: {pos: Vector3, color, power, reach, want}
    this.cur = parse(SKIES.night); this.from = null; this.goal = null; this.k = 1; this.look = null;
    this.keyDir = null;                    // a key light from somewhere else than the orb (set per scene)
    this.apply(this.cur);
  }
  set(name) { this.cur = this._copy(hour(name)); this.goal = null; this.name = name; this.apply(this.cur); return this; }
  to(name, sec) { this.from = this._copy(this.cur); this.goal = hour(name); this.k = 0; this.dur = sec || 3; this.name = name; return this; }
  _copy(s) { const o = { dir: s.dir.clone(), kd: s.kd.clone(), orbA: s.orbA }; for (const c of COLS) o[c] = s[c].clone(); for (const n of NUMS) o[n] = s[n]; return o; }
  apply(s) {
    U.uSkyTop.value.copy(s.top); U.uSkyMid.value.copy(s.mid); U.uSkyLow.value.copy(s.low); U.uMoonGlow.value.copy(s.glow).multiplyScalar(0.55); U.uMoonDir.value.copy(s.dir);
    U.uAir.value.x = s.air; U.uMist.value = s.mist; U.uRim.value.copy(s.rim).multiplyScalar(s.rimp);
    this.hemi.color.copy(s.hs); this.hemi.groundColor.copy(s.hg); this.hemi.intensity = s.hp; this.key.color.copy(s.key); this.key.intensity = s.kp;
    this.dome.material.uniforms.uStars.value = s.stars; this.dome.material.uniforms.uRub.value = s.rub; this.sparks.material.uniforms.uStars.value = s.stars; this.sparks.visible = s.stars > 0.02;
    const o = this.orb.material.uniforms; o.uCol.value.copy(s.orb); o.uHalo.value.copy(s.glow).multiplyScalar(0.62); o.uA.value = s.orbA; this.orb.visible = s.orbA > 0.01;
  }
  update(dt, camera, stage) {
    if (this.goal) {
      this.k = Math.min(1, this.k + dt / this.dur); const t = smooth(this.k), a = this.from, b = this.goal, c = this.cur;
      for (const q of COLS) c[q].copy(a[q]).lerp(b[q], t); for (const q of NUMS) c[q] = lerp(a[q], b[q], t);
      c.dir.copy(a.dir).lerp(b.dir, t).normalize(); c.kd.copy(a.kd).lerp(b.kd, t).normalize(); c.orbA = lerp(a.orbA, b.orbA, t);
      if (this.k >= 1) this.goal = null;
      this.apply(c);
    }
    const s = this.cur;
    const R = 300, sz = Math.tan(s.size * Math.PI / 180) * R * 5;                                 // (the disc is a fifth of its quad: the rest is halo)
    this.orb.position.copy(camera.position).addScaledVector(s.dir, R); this.orb.quaternion.copy(camera.quaternion); this.orb.scale.setScalar(sz * (this.orbScale || 1));
    // the shadow box travels with the focus, in whole texels
    const d = this.keyDir || s.kd, f = this.focus, S = this.shadowSize, cam = this.key.shadow.camera;
    if (cam.right !== S) { cam.left = -S; cam.right = S; cam.top = S; cam.bottom = -S; cam.near = 1; cam.far = 90; cam.updateProjectionMatrix(); }
    const px = 2 * S / this.key.shadow.mapSize.x, snap = (v) => Math.round(v / (px * 8)) * px * 8;
    this.key.target.position.set(snap(f.x), snap(f.y), snap(f.z)); this.key.position.copy(this.key.target.position).addScaledVector(d, 45); this.key.target.updateMatrixWorld();
    this._lamps(dt, camera);
    // without a lens that blurs what is far, the air has to do the separating
    if (stage) { const hz = stage.tier.dof > 0 && stage.dofOn ? 1 : s.air > 0.01 ? 1.75 : 1.1; this.hz = this.hz === undefined ? hz : this.hz + (hz - this.hz) * Math.min(1, dt * 1.5); U.uAir.value.x = s.air * this.hz; }
    if (stage) { const L = stage.look; L.exposure = s.expo * (this.expo || 1); L.sat = s.sat; L.vignette = s.vig; }
  }
  // the few real lamps go to whoever needs them most near the focus; the others are painted glows
  _lamps(dt, camera) {
    const P = this.points, f = this.focus;
    for (const l of this.lamps) l.score = (l.want === undefined ? 1 : l.want) * l.power / (4 + l.pos.distanceToSquared(f) * 0.25) + (l.held ? 0.05 : 0);
    const best = this.lamps.filter((l) => l.score > 0.002).sort((a, b) => b.score - a.score).slice(0, P.length);
    for (const l of this.lamps) if (l.held && best.indexOf(l) < 0) { l.held.lamp = null; l.held = null; }
    for (const l of best) if (!l.held) { const p = P.find((q) => !q.lamp && q.intensity < 0.02); if (p) { p.lamp = l; l.held = p; p.position.copy(l.pos); } }
    for (const p of P) {
      const l = p.lamp, goal = l ? l.power * (l.want === undefined ? 1 : l.want) : 0;
      p.intensity += (goal - p.intensity) * (1 - Math.exp(-dt * 7)); if (!l && p.intensity < 0.01) p.intensity = 0;
      if (l) { p.position.copy(l.pos); p.color.copy(l.color); p.distance = l.reach || 7; }
    }
  }
  lamp(o) { const l = Object.assign({ pos: new Vector3(), color: new Color(0xffb95a), power: 6, reach: 7, want: 1, held: null }, o); if (!(l.color instanceof Color)) l.color = new Color(l.color); this.lamps.push(l); return l; }
  unlamp(l) { const i = this.lamps.indexOf(l); if (i >= 0) this.lamps.splice(i, 1); if (l.held) { l.held.lamp = null; l.held = null; } }
  resize(tier) { this.key.shadow.mapSize.set(tier.shadow, tier.shadow); this.freeShadow(); }
  freeShadow() { const s = this.key.shadow; if (s.map) { if (s.map.depthTexture) s.map.depthTexture.dispose(); s.map.dispose(); s.map = null; } }
}
