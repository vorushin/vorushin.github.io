// Magic cats — the cats.
//
// One anatomy (`parts`), several coats and builds (`CATS`), one rig. A cat faces +x, stands on y = 0 and has
// its right side towards +z; `cat.group` places it in the world. Nothing is keyframed: a scene says what the
// cat is doing (`mode`, `speed`, `look`, `act()`), that sets target values, and the drawn body follows them on
// springs. Paws are put down by a gait and reached with inverse kinematics, so they stay planted on
// whatever `cat.floor(x, z)` says is under them.

import {
  Group, SkinnedMesh, Mesh, Bone, Skeleton, Matrix4, Vector3, Vector4, Quaternion, Color, SphereGeometry, TubeGeometry, CatmullRomCurve3,
  MeshBasicMaterial, ShaderMaterial, BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, TorusGeometry, DoubleSide, Sphere
} from '../../vendor/three.min.js';
import { sculpt, field, furGeometry, plainGeometry, setShells } from './sculpt.js';
import { paper, U, airUniforms, SKY_GLSL } from '../engine/shade.js';
import { TAU, clamp, clamp01, lerp, smooth, hash } from '../util.js';

// ── bones ──
const B = { hips: 0, mid: 1, chest: 2, neck: 3, head: 4, jaw: 5, earL: 6, earR: 7, armL: 8, foreL: 9, pawL: 10, armR: 11, foreR: 12, pawR: 13, thighL: 14, shinL: 15, footL: 16, thighR: 17, shinR: 18, footR: 19, tail: 20 };
const TAIL = 7, BONES = 20 + TAIL;
const v3 = (x, y, z) => new Vector3(x, y, z);

// Joints of the standing cat. `k` = build: {leg, head, body, ear, tail}
function joints(k) {
  const L = k.leg, dy = 0.24 * (L - 1), H = k.head;
  const J = {
    hips: v3(-0.225, 0.37 + dy, 0), mid: v3(-0.06, 0.385 + dy, 0), chest: v3(0.105, 0.38 + dy, 0), neck: v3(0.2, 0.44 + dy, 0), head: v3(0.3, 0.55 + dy, 0),
    shoulder: v3(0.185, 0.315 + dy, 0.082), elbow: v3(0.088, 0.075 + 0.143 * L, 0.096), wrist: v3(0.122, 0.075, 0.094),
    hip: v3(-0.225, 0.325 + dy, 0.085), knee: v3(-0.13, 0.1 + 0.118 * L, 0.112), hock: v3(-0.262, 0.112, 0.104),
    handTip: v3(0.17, 0.034, 0.094), footTip: v3(-0.215, 0.032, 0.104), tail: v3(-0.365, 0.435 + dy, 0), seg: 0.108 * k.tail
  };
  J.skull = v3(J.head.x + 0.095 * H, J.head.y + 0.085 * H, 0);
  return J;
}

function parts(k, J) {
  const P = [], H = k.head, F = k.body, h = J.skull, dy = J.hips.y - 0.37;
  const E = (b, x, y, z, rx, ry, rz, kk, rot) => P.push({ b, e: [x, y, z], r: [rx, ry, rz], k: kk, rot });
  const C = (b, a, z, r, s, kk, o) => P.push(Object.assign({ b, a, z, r, s, k: kk }, o || {}));
  // trunk
  E(B.hips, -0.215, 0.365 + dy, 0, 0.172 * F, 0.15 * F, 0.142 * F, 0.09);
  E(B.mid, -0.06, 0.362 + dy, 0, 0.17, 0.148 * F, 0.142 * F, 0.09);
  E(B.chest, 0.105, 0.365 + dy, 0, 0.158, 0.158 * F, 0.138 * F, 0.09);
  E(B.chest, 0.2, 0.37 + dy, 0, 0.082, 0.112, 0.094, 0.07);
  C(B.neck, [0.17, 0.42 + dy, 0], [J.head.x + 0.03, J.head.y + 0.02, 0], 0.112, 0.105, 0.08);
  // head: a wide soft skull, full cheeks, a small muzzle
  E(B.head, h.x, h.y, 0, 0.168 * H, 0.158 * H, 0.186 * H, 0.07);
  for (const s of [-1, 1]) {
    E(B.head, h.x + 0.05 * H, h.y - 0.055 * H, s * 0.098 * H, 0.092 * H, 0.08 * H, 0.09 * H, 0.05);
    E(B.head, h.x + 0.162 * H, h.y - 0.062 * H, s * 0.032 * H, 0.046 * H, 0.037 * H, 0.043 * H, 0.03);
  }
  E(B.head, h.x + 0.128 * H, h.y - 0.05 * H, 0, 0.066 * H, 0.054 * H, 0.07 * H, 0.05);
  E(B.jaw, h.x + 0.142 * H, h.y - 0.095 * H, 0, 0.042 * H, 0.03 * H, 0.046 * H, 0.035);
  for (const s of [-1, 1]) {
    const b = s < 0 ? B.earL : B.earR, e = k.ear * H;
    const a0 = [h.x - 0.025 * H, h.y + 0.105 * H, s * 0.105 * H], a1 = [h.x - 0.05 * H, h.y + 0.105 * H + 0.15 * e, s * (0.105 * H + 0.06 * e)];
    C(b, a0, a1, 0.086 * e, 0.017, 0.04, { flat: [1.75, 1, 1] });
    P.push({ b, cut: true, k: 0.018, a: [a0[0] + 0.05 * e, a0[1] + 0.028 * e, a0[2]], z: [a1[0] + 0.036 * e, a1[1] - 0.045 * e, a1[2] - s * 0.004], r: 0.056 * e, s: 0.008, flat: [1.5, 1, 1] });
  }
  for (const s of [-1, 1]) {
    const Lf = s < 0, z = (p) => [p.x, p.y, p.z * s];
    const arm = Lf ? B.armL : B.armR, fore = Lf ? B.foreL : B.foreR, paw = Lf ? B.pawL : B.pawR, th = Lf ? B.thighL : B.thighR, sh = Lf ? B.shinL : B.shinR, ft = Lf ? B.footL : B.footR;
    C(arm, z(J.shoulder), z(J.elbow), 0.078, 0.054, 0.06);
    C(fore, z(J.elbow), z(J.wrist), 0.05, 0.043, 0.035);
    E(paw, J.wrist.x + 0.028, 0.041, s * J.wrist.z, 0.063, 0.041, 0.052, 0.035);
    E(th, J.hip.x + 0.02, J.hip.y - 0.035, s * (J.hip.z + 0.006), 0.112, 0.122, 0.07, 0.06, [0, 0, 0.35]);
    C(th, z(J.hip), z(J.knee), 0.08, 0.062, 0.06);
    C(sh, z(J.knee), z(J.hock), 0.058, 0.043, 0.04);
    C(ft, z(J.hock), [J.hock.x + 0.012, 0.045, s * J.hock.z], 0.043, 0.041, 0.035);
    E(ft, J.hock.x + 0.052, 0.038, s * J.hock.z, 0.068, 0.038, 0.05, 0.035);
  }
  for (let i = 0; i < TAIL; i++) {
    const a = tailAt(J, i), z = tailAt(J, i + 1), r = 0.046 - 0.0012 * i;
    C(B.tail + i, [a.x, a.y, 0], [z.x, z.y, 0], i === 0 ? 0.05 : r, i === TAIL - 1 ? 0.043 : r - 0.001, 0.03);
  }
  return P;
}
const TD = v3(-0.985, 0.172, 0);
const tailAt = (J, i) => v3(J.tail.x + TD.x * J.seg * i, J.tail.y + TD.y * J.seg * i, 0);

// ── coats ── painted per vertex in the standing pose
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const col = (h) => { const c = new Color(h); return [c.r, c.g, c.b]; };
const band = (v, w) => smooth(clamp01((Math.abs(((v % 1) + 1) % 1 - 0.5) - (0.5 - w)) / 0.09));

export const CATS = {
  papa: { size: 1.12, leg: 1, head: 1, body: 1, ear: 1, tail: 1, base: '#c4c6d8', dark: '#7b7d9c', light: '#fffaf0', eye: '#ffcf4a', nose: '#e58a98', inner: '#dba6ae', socks: 1, bib: 1, stripes: 1, tip: 0 },
  kitten: { size: 0.66, leg: 0.8, head: 1.28, body: 1.02, ear: 1.02, tail: 0.86, base: '#f7a53a', dark: '#cf6a1c', light: '#fff0d6', eye: '#9fe07a', nose: '#e57f8c', inner: '#f2b3a4', socks: 1, bib: 1, stripes: 1, tip: 1 },
  mama: { size: 1.02, leg: 1, head: 0.98, body: 0.96, ear: 1, tail: 1.05, base: '#fbf3e6', dark: '#e59a4e', light: '#ffffff', eye: '#8fd0ff', nose: '#ee95a4', inner: '#f3b3bd', socks: 0, bib: 1, stripes: 0, patches: 1, tip: 2 },
  night: { size: 1.06, leg: 1.04, head: 0.96, body: 0.95, ear: 1.06, tail: 1.08, base: '#3a3f6e', dark: '#23264a', light: '#e9ecff', eye: '#b8ff8a', nose: '#7d6f9c', inner: '#8a6f9f', socks: 1, bib: 0.6, stripes: 0.35, tip: 1 },
  cocoa: { size: 1.0, leg: 0.96, head: 1.02, body: 1.08, ear: 0.92, tail: 0.95, base: '#a8714a', dark: '#6b4128', light: '#ffe9cf', eye: '#ffd97a', nose: '#c9707a', inner: '#dd9d92', socks: 0, bib: 1, stripes: 0.8, tip: 2 }
};

function coat(k, J, s) {
  const c = new Float32Array(s.count * 3), fur = new Float32Array(s.count), h = J.skull, H = k.head;
  const base = col(k.base), dark = col(k.dark), light = col(k.light), inner = col(k.inner), pad = mixc(col(k.nose), base, 0.35), dy = J.hips.y - 0.37;
  const eyes = eyeSpots(J, k);
  for (let i = 0; i < s.count; i++) {
    const x = s.position[i * 3], y = s.position[i * 3 + 1], z = s.position[i * 3 + 2], ny = s.normal[i * 3 + 1], nx = s.normal[i * 3], b = s.main[i], az = Math.abs(z);
    const wob = (Math.sin(y * 31 + z * 17) + Math.sin(z * 43 + x * 9)) * 0.016;
    let q = base, f = 1;
    const body = b <= B.chest || (b >= B.armL && b < B.tail), head = b === B.head || b === B.jaw || b === B.earL || b === B.earR;
    q = mixc(q, light, 0.16 * clamp01(-ny * 1.2));
    if (k.stripes) {
      let t = 0;
      if (b >= B.tail) t = band((x - J.tail.x) / (J.seg * 1.45) + 0.15, 0.24);
      else if (b <= B.chest) t = band((x + wob * 1.6 + az * 0.22) / 0.098, 0.23) * smooth(clamp01((y - 0.33 - dy) / 0.1));
      else if (b === B.neck) t = band((x + y + wob) / 0.12, 0.2) * smooth(clamp01((y - 0.42 - dy) / 0.12)) * 0.8;
      else if (b < B.tail && b >= B.armL) t = band((y + wob) / 0.082, 0.22) * clamp01((y - 0.08) / 0.05) * 0.85;
      else if (head) {
        const u = (y - h.y) / H, w = z / H, fw = clamp01((x - h.x + 0.06 * H) / (0.1 * H));
        t = band(w / 0.062 + 0.5, 0.2) * smooth(clamp01((u - 0.07) / 0.05)) * fw;                        // the "M" on the brow
        t = Math.max(t, band((u + az * 0.35 / H + 0.02) / 0.085, 0.2) * smooth(clamp01((az / H - 0.125) / 0.03)) * smooth(clamp01((0.03 - u) / 0.05)) * 0.8);   // cheek lines
        t = Math.max(t, band((x - h.x) / (0.085 * H), 0.2) * smooth(clamp01((u - 0.08) / 0.05)) * (1 - fw) * 0.9);
      }
      q = mixc(q, dark, t * k.stripes);
    }
    if (k.patches) {
      const n = Math.sin(x * 11 + 1.3) + Math.sin(y * 13 + z * 9 + 0.4) + Math.sin(z * 12 - x * 7);
      q = mixc(q, dark, smooth(clamp01((n - 0.75) / 0.35)) * clamp01((y - 0.28) / 0.08));
      const n2 = Math.sin(x * 9 - 0.6) + Math.sin(z * 11 + 2.1) + Math.sin(y * 12 + 1); q = mixc(q, [0.13, 0.11, 0.16], smooth(clamp01((n2 - 1.5) / 0.3)) * clamp01((y - 0.33) / 0.08));
    }
    if (k.bib && (b === B.chest || b === B.neck || b === B.armL || b === B.armR)) q = mixc(q, light, k.bib * smooth(clamp01((x - 0.155 - Math.max(0, y - 0.42 - dy) * 0.62 + (0.09 - az) * 0.5) / 0.05)) * clamp01((0.6 + dy - y) / 0.05) * clamp01((y - 0.2) / 0.07));
    if (body && b <= B.chest) q = mixc(q, light, 0.85 * smooth(clamp01((0.285 + dy - y) / 0.07)));
    if (k.socks && b >= B.armL && b < B.tail) q = mixc(q, light, smooth(clamp01((0.098 - y) / 0.022)));
    if (b >= B.tail && k.tip) { const e = tailAt(J, TAIL); q = mixc(q, k.tip === 2 ? dark : light, smooth(clamp01((0.2 * k.tail - (x - e.x)) / 0.05))); }
    if (head) {
      const mx = (x - h.x) / H, my = (y - h.y) / H, mz = az / H;
      q = mixc(q, light, 0.96 * smooth(clamp01((mx - 0.085 - Math.max(0, my + 0.015) * 1.6 - Math.max(0, mz - 0.05) * 0.9) / 0.03)));                     // muzzle and a blaze between the eyes
      q = mixc(q, light, 0.9 * smooth(clamp01((-0.085 - my) / 0.04)) * clamp01((mx + 0.03) / 0.06));
      if (b === B.earL || b === B.earR) { const hollow = smooth(clamp01((nx - 0.35) / 0.3)); q = mixc(mixc(q, dark, 0.35 * clamp01((my - 0.2) / 0.06)), inner, hollow); f = lerp(0.75, 0.25, hollow); }
      f *= clamp01(0.36 + (0.17 - mx) / 0.07);
      for (const e of eyes) { const d = Math.hypot(x - e.x, y - e.y, z - e.z) / e.r; f *= smooth(clamp01((d - 1.0) / 0.55)); q = mixc(q, dark, 0.35 * smooth(clamp01((1.32 - d) / 0.2))); }
    }
    if (b === B.pawL || b === B.pawR || b === B.footL || b === B.footR) { f *= 0.55; if (ny < -0.6) { q = pad; f = 0; } }
    if (b === B.chest && x > 0.15 || b === B.neck) f *= 1.5;
    if (b >= B.tail) f *= 1.35;
    if (head && Math.abs(z) > 0.12 * H && y < h.y) f *= 1.35;
    c[i * 3] = q[0]; c[i * 3 + 1] = q[1]; c[i * 3 + 2] = q[2]; fur[i] = f;
  }
  return { c, fur };
}
const eyeSpots = (J, k) => [-1, 1].map((s) => ({ s, x: J.skull.x + 0.106 * k.head, y: J.skull.y + 0.01 * k.head, z: s * 0.08 * k.head, r: 0.066 * k.head }));

// ── materials ──
const FUR_VERT = {
  pars: 'attribute float aShell; attribute float aFur; varying float vSh; varying float vFl; uniform float uFur;',
  begin: 'vSh = aShell; vFl = aFur; transformed += (objectNormal * aShell + vec3(-0.55, -0.42, 0.0) * aShell * aShell * 0.75) * aFur * uFur;'
};
const FUR_FRAG = {
  pars: `varying float vSh; varying float vFl; uniform vec3 uGlow;
    float mcH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`,
  color: `
    if (vSh > 0.001) {
      vec3 q = vOPos * 138.0; vec3 c = floor(q), fr = fract(q) - 0.5; float rn = mcH(c), rl = 1.0 - vSh / (0.32 + 0.68 * rn);
      if (rl <= 0.0 || vFl < 0.02) discard;
      float d = length(fr + (vec3(mcH(c + 7.1), mcH(c + 3.7), mcH(c + 1.3)) - 0.5) * 0.35), fw = max(fwidth(d), 0.02);
      float cov = clamp((sqrt(rl) * 0.66 - d) / fw * 0.7 + 0.5, 0.0, 1.0); cov = mix(cov, rl, clamp(fw * 1.6 - 0.5, 0.0, 1.0));
      if (cov < 0.06) discard;
      diffuseColor.a *= cov;
      diffuseColor.rgb *= 0.86 + 0.3 * rn;
    }
    diffuseColor.rgb *= mix(0.74, 1.1, mix(1.0, vSh, clamp(vFl, 0.0, 1.0)));`,
  end: 'outgoingLight += uGlow * diffuseColor.rgb;'
};

const EYE = {
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vFogDepth; varying vec3 vWPos; uniform mat4 uCamW;
    void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -m.xyz; vFogDepth = -m.z; vWPos = (uCamW * m).xyz; gl_Position = projectionMatrix * m; }`,
  fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform vec3 uIris; uniform vec4 uEye; uniform vec3 uKey; uniform float uLit;     // look x/y, pupil, sheen
    varying float vFogDepth; varying vec3 vWPos; uniform mat4 uCamW; uniform vec4 uAir; uniform float uMist; ${SKY_GLSL}
    void main() {
      vec3 p = normalize(vP); vec2 q = p.zy - uEye.xy; float r = length(q), f = step(0.0, p.x);
      float aa = fwidth(r) + 0.01, iris = 1.0 - smoothstep(0.86 - aa, 0.86 + aa, r);
      float pr = length(q * vec2(mix(2.6, 1.0, uEye.z), 1.0)), pup = 1.0 - smoothstep(mix(0.46, 0.62, uEye.z) - aa, mix(0.46, 0.62, uEye.z) + aa, pr);
      float ray = 0.85 + 0.15 * sin(atan(q.y, q.x) * 23.0 + sin(r * 17.0)) ;
      vec3 c = mix(uIris * 0.42, uIris * 1.25, smoothstep(0.82, 0.3, r)) * ray * mix(0.75, 1.15, smoothstep(0.5, -0.6, q.y));
      c = mix(vec3(0.05, 0.03, 0.07), c, iris * f); c = mix(c, vec3(0.012, 0.008, 0.03), pup * f);
      vec3 n = normalize(vN), v = normalize(vV), h = normalize(v + normalize(vec3(-0.45, 0.75, 0.55)));
      float s1 = smoothstep(0.955, 0.985, dot(n, h)), s2 = smoothstep(0.975, 0.995, dot(n, normalize(v + normalize(vec3(0.7, -0.25, 0.6)))));
      c = c * (uLit + 0.25) + vec3(1.0, 0.98, 0.94) * (s1 * 1.35 + s2 * 0.4) * uEye.w + uKey * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.35;
      vec3 vv = vWPos - uCamW[3].xyz; float d = length(vv); vec3 dir = vv / max(d, 1e-3); float a = min(uAir.w, 1.0 - exp(-pow(d * uAir.x, 1.5)));
      gl_FragColor = vec4(mix(c, mcSky(normalize(vec3(dir.x, max(dir.y, 0.02) * 0.8, dir.z))), a), 1.0);
    }`
};

// ── small maths, no garbage ──
const QA = new Quaternion(), QB = new Quaternion(), QC = new Quaternion(), V0 = v3(), V1 = v3(), V2 = v3(), V3 = v3(), V4 = v3(), V5 = v3(), M0 = new Matrix4(), M1 = new Matrix4(), M2 = new Matrix4();
const AX = v3(1, 0, 0), AY = v3(0, 1, 0), AZ = v3(0, 0, 1);
const qAxis = (out, ax, a) => out.setFromAxisAngle(ax, a);
function basis(m, dir, pole) { V3.crossVectors(dir, pole).normalize(); V4.crossVectors(V3, dir); return m.makeBasis(dir, V4, V3); }
// rotation that carries (dir0, pole0) to (dir1, pole1)
function turn(out, d0, p0, d1, p1) { basis(M0, d0, p0); basis(M1, d1, p1); M0.transpose(); return out.multiplyMatrices(M1, M0); }

class Spring { constructor(x, k, d) { this.x = x; this.t = x; this.v = 0; this.k = k || 90; this.d = d || 15; } step(dt) { this.v += ((this.t - this.x) * this.k - this.v * this.d) * dt; this.x += this.v * dt; return this.x; } set(x) { this.x = this.t = x; this.v = 0; } }

// target values of the body for each thing a cat can be doing (offsets from the standing cat, in cat units / radians)
//   y, x: the back · pitch: nose up · arch: a round back · neck, head: pitch · fx fy fz / hx hy hz: paws · hand, foot: paw pitch
//   tail: height of its root, curl: per joint, side: to which side it lies
const POSE = {
  stand: { y: 0, x: 0, pitch: 0, arch: 0, bend: 0, neck: 0, head: 0, fx: 0, fy: 0, fz: 0, hx: 0, hy: 0, hz: 0, hand: 0, foot: 0, tail: 0.95, curl: 0.1, side: 0, up: 0 },
  crouch: { y: -0.1, x: -0.015, pitch: -0.1, arch: 0.1, bend: 0, neck: -0.35, head: 0, fx: 0.045, fy: 0, fz: 0.01, hx: 0.03, hy: 0, hz: 0.015, hand: 0, foot: 0, tail: 0.1, curl: 0.08, side: 0, up: 0 },
  sit: { y: -0.128, x: -0.02, pitch: 0.8, arch: 0.3, bend: 0, neck: -0.12, head: 0, fx: -0.075, fy: 0, fz: -0.032, hx: 0.092, hy: 0, hz: 0.035, hand: 0, foot: 0, tail: -0.3, curl: 0.1, side: 1.9, up: 0 },
  loaf: { y: -0.205, x: 0, pitch: 0.02, arch: 0.12, bend: 0, neck: -0.05, head: 0, fx: -0.02, fy: 0.012, fz: -0.03, hx: 0.12, hy: 0, hz: 0.03, hand: 0, foot: 0, tail: -0.36, curl: 0.06, side: 2.0, up: 0 },
  curl: { y: -0.215, x: 0, pitch: 0.0, arch: 0.25, bend: 1.25, neck: -0.95, head: -0.2, fx: 0.02, fy: 0.012, fz: -0.03, hx: 0.12, hy: 0, hz: 0.02, hand: 0, foot: 0, tail: -0.4, curl: 0.05, side: 2.4, up: 0 },
  upright: { y: 0.185, x: -0.2, pitch: 1.42, arch: -0.1, bend: 0, neck: -0.2, head: 0, fx: 0, fy: 0, fz: 0, hx: 0.0, hy: 0, hz: 0.012, hand: 0, foot: 0, tail: -0.35, curl: 0.34, side: 0, up: 1 },
  stretch: { y: -0.07, x: -0.05, pitch: -0.42, arch: -0.32, bend: 0, neck: 0.5, head: 0.12, fx: 0.17, fy: 0, fz: 0.01, hx: 0.01, hy: 0, hz: 0, hand: 0, foot: 0, tail: 1.25, curl: 0.05, side: 0, up: 0 },
  drink: { y: -0.075, x: 0.0, pitch: -0.24, arch: 0.05, bend: 0, neck: -1.08, head: -0.42, fx: 0.0, fy: 0, fz: 0.01, hx: 0.01, hy: 0, hz: 0, hand: 0, foot: 0, tail: 0.35, curl: 0.12, side: 0.2, up: 0 }
};
const KEYS = Object.keys(POSE.stand);

export class Cat {
  constructor(kind, o) {
    o = o || {};
    const k = this.k = Object.assign({}, CATS[kind], o.build || {});
    this.kind = kind; this.o = o;
    const J = this.J = joints(k);
    const made = Cat.cache[kind] && !o.build ? Cat.cache[kind] : (() => {
      const s = sculpt(parts(k, J), { bones: BONES, cell: o.cell || Cat.cell, sigma: 0.026, cutoff: 0.07 }), c = coat(k, J, s);
      const r = { s, c }; if (!o.build) Cat.cache[kind] = r; return r;
    })();
    this.group = new Group(); this.group.scale.setScalar(k.size);
    this.size = k.size;
    this.pos = this.group.position; this.yaw = 0; this.pitchG = 0; this.rollG = 0;
    // skeleton: matrices are written directly, in the cat's own space
    this.bones = []; for (let i = 0; i < BONES; i++) { const b = new Bone(); b.matrixAutoUpdate = false; this.bones.push(b); }
    const bind = this.bind = this._binds(J), inv = bind.map((p) => new Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    this.skeleton = new Skeleton(this.bones, inv);
    this.uGlow = { value: new Color(0, 0, 0) };
    this.mat = paper({ vertexColors: true, grain: 0.25, wrap: 0.5, rim: 0.9, alphaToCoverage: true, vert: FUR_VERT, frag: FUR_FRAG, uniforms: { uFur: { value: o.fur || 0.034 }, uGlow: this.uGlow }, key: 'fur' });
    const geo = furGeometry(made.s, o.shells || Cat.shells, made.c.c, made.c.fur);
    this.mesh = new SkinnedMesh(geo, this.mat); this.mesh.bindMode = 'detached'; this.mesh.bind(this.skeleton, new Matrix4()); this.mesh.boundingSphere = new Sphere(new Vector3(0, 0.5, 0), 1.25); this.mesh.receiveShadow = true;
    this.caster = new SkinnedMesh(plainGeometry(made.s), Cat.shadowMat || (Cat.shadowMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); this.caster.bindMode = 'detached'; this.caster.bind(this.skeleton, new Matrix4()); this.caster.boundingSphere = this.mesh.boundingSphere; this.caster.castShadow = true; this.caster.layers.set(1);      // (layer 1: only the lamps see it, sky.js and show.js)
   
    this.group.add(this.mesh, this.caster);
    this._face();
    // state
    this.mode = o.mode || 'stand';
    this.speed = 0; this.phase = hash(kind.length * 31 + (o.seed || 0)) ; this.floor = null; this.turnRate = 0;
    this.look = null; this.gaze = v3(); this.lookK = 1;
    this.lids = 1; this.happy = 0; this.sleepy = 0; this.pupil = 0.85; this.earMood = 0;
    this.air = null; this.act_ = null; this.t = hash((o.seed || 1) * 977) * 40; this.idle = true;
    this.p = {}; for (const q of KEYS) this.p[q] = new Spring(POSE[this.mode][q], 70, 14);
    this.sp = { lookY: new Spring(0, 60, 13), lookP: new Spring(0, 60, 13), tilt: new Spring(0, 60, 11), lid: new Spring(1, 260, 28), smile: new Spring(0, 80, 16), mouth: new Spring(0, 160, 20), earL: new Spring(0, 140, 14), earR: new Spring(0, 140, 14), squash: new Spring(0, 190, 13), swayX: new Spring(0, 60, 9), roll: new Spring(0, 60, 12) };
    this.tailA = new Float32Array(TAIL).fill(0.5); this.tailS = new Float32Array(TAIL);
    this.hands = { L: null, R: null };
    this._blink = 2 + Math.random() * 3; this._ear = 1 + Math.random() * 4; this._fid = 5 + Math.random() * 8; this._ps = v3(); this._lastV = v3(); this.wag = 0.25;
    this.mouthNode = new Group(); this.group.add(this.mouthNode);
    this.carryT = 0; this.swing = { x: 0, z: 0, vx: 0, vz: 0 };
    this.update(1e-3); for (const q of KEYS) this.p[q].set(POSE[this.mode][q]); this.update(1e-3);
  }
  _binds(J) {
    const b = [], m = (p, s) => v3(p.x, p.y, p.z * s), h = J.skull, H = this.k.head;
    b[B.hips] = J.hips; b[B.mid] = J.mid; b[B.chest] = J.chest; b[B.neck] = J.neck; b[B.head] = J.head; b[B.jaw] = v3(h.x + 0.05 * H, h.y - 0.07 * H, 0);
    b[B.earL] = v3(h.x - 0.025 * H, h.y + 0.1 * H, -0.105 * H); b[B.earR] = v3(h.x - 0.025 * H, h.y + 0.1 * H, 0.105 * H);
    b[B.armL] = m(J.shoulder, -1); b[B.foreL] = m(J.elbow, -1); b[B.pawL] = m(J.wrist, -1); b[B.armR] = m(J.shoulder, 1); b[B.foreR] = m(J.elbow, 1); b[B.pawR] = m(J.wrist, 1);
    b[B.thighL] = m(J.hip, -1); b[B.shinL] = m(J.knee, -1); b[B.footL] = m(J.hock, -1); b[B.thighR] = m(J.hip, 1); b[B.shinR] = m(J.knee, 1); b[B.footR] = m(J.hock, 1);
    for (let i = 0; i < TAIL; i++) b[B.tail + i] = tailAt(J, i);
    return b;
  }
  // eyes, lids, nose, mouth, whiskers: solid little things that ride on the head bone
  _face() {
    const k = this.k, J = this.J, H = k.head, h = J.skull;
    this.head = new Group(); this.head.matrixAutoUpdate = false; this.group.add(this.head);
    const loc = (x, y, z) => v3(x - J.head.x, y - J.head.y, z);          // head-bone space
    const ink = new MeshBasicMaterial({ color: 0x3a2433 });
    this.eyes = [];
    const lidCol = new Color(k.base).lerp(new Color(k.dark), 0.12), lidMat = paper({ color: lidCol, grain: 1, scale: 5, crayon: 0.35, wrap: 0.5, rim: 0.4, side: DoubleSide });
    for (const e of eyeSpots(J, k)) {
      const g = new Group(); g.position.copy(loc(e.x, e.y, e.z)); g.rotation.set(0, -e.s * 0.33, 0.05); g.scale.x = 0.7;
      const u = Object.assign({ uIris: { value: new Color(k.eye) }, uEye: { value: new Vector4(0, 0, 0.85, 1) }, uKey: U.uRim, uLit: { value: 1 } }, airUniforms());
      const ball = new Mesh(Cat.eyeGeo || (Cat.eyeGeo = new SphereGeometry(1, 28, 20)), new ShaderMaterial(Object.assign({ uniforms: u }, EYE)));
      ball.scale.set(e.r * 0.97, e.r, e.r);
      const lid = (geo) => { const m = new Mesh(geo, lidMat); m.scale.setScalar(e.r * 1.035); return m; };
      // half shells hinged on the ear-to-ear axis
      const half = Cat.lidGeo || (Cat.lidGeo = new SphereGeometry(1, 24, 10, 0, TAU, 0, Math.PI / 2));
      const up = new Group(), lo = new Group(); up.add(lid(half)); lo.add(lid(half)); lo.children[0].rotation.x = Math.PI;
      const lash = new Mesh(Cat.lashGeo || (Cat.lashGeo = new TorusGeometry(1, 0.05, 6, 22, Math.PI * 0.86)), ink); lash.scale.setScalar(e.r * 1.03); lash.rotation.set(Math.PI / 2, 0, -Math.PI * 0.43); up.add(lash);
      g.add(ball, up, lo); this.head.add(g);
      this.eyes.push({ s: e.s, g, ball, up, lo, u });
    }
    const n0 = loc(h.x + 0.202 * H, h.y - 0.036 * H, 0);
    const nose = new Mesh(Cat.noseGeo || (Cat.noseGeo = (() => { const g = new IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setZ(i, z * (0.62 + 0.42 * y)); } g.computeVertexNormals(); return g; })()), paper({ color: k.nose, grain: 0.1, wrap: 0.4, rim: 0.8 }));
    nose.position.copy(n0); nose.scale.set(0.013 * H, 0.0125 * H, 0.0215 * H); this.head.add(nose); this.nose = nose;
    const line = (pts, r) => new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 14, r, 5), ink);
    const skin = field(parts(k, J)), touch = (y, z) => { let x = h.x + 0.3 * H; for (let i = 0; i < 40; i++) { const d = skin(x, y, z); if (d < 0.0006) break; x -= Math.max(d * 0.8, 0.0008); } return x + 0.0012 * H; };
    this.smile = new Group(); this.head.add(this.smile);
    for (const s of [-1, 1]) {
      const at = (u, w) => loc(touch(h.y + u * H, s * w * H), h.y + u * H, s * w * H);
      this.smile.add(line([at(-0.05, 0.0004), at(-0.066, 0.002), at(-0.0795, 0.014), at(-0.0815, 0.0275), at(-0.073, 0.043), at(-0.058, 0.053)], 0.0026 * H));
    }
    // the inside of the mouth: hidden until a yawn or a meow
    const maw = new Mesh(Cat.eyeGeo, new MeshBasicMaterial({ color: 0x6d2338 })); this.maw = maw; maw.position.copy(loc(h.x + 0.172 * H, h.y - 0.088 * H, 0)); this.head.add(maw);
    const tongue = new Mesh(Cat.eyeGeo, new MeshBasicMaterial({ color: 0xf08a98 })); this.tongue = tongue; tongue.position.copy(loc(h.x + 0.19 * H, h.y - 0.098 * H, 0)); this.head.add(tongue);
    const wm = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, side: DoubleSide }), wp = [], wi = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const a = loc(h.x + 0.168 * H, h.y - (0.05 + i * 0.012) * H, s * 0.062 * H), len = (0.19 - i * 0.015) * H, up = (0.34 - i * 0.3), n = 8, b0 = wp.length / 3;
      for (let j = 0; j <= n; j++) { const t = j / n, x = a.x + 0.03 * H * t - 0.05 * H * t * t, y = a.y + len * (up * t * 0.45 - 0.3 * t * t), z = a.z + s * len * t, r = 0.0021 * (1 - t * 0.85) * H; wp.push(x, y + r, z, x, y - r, z); if (j < n) { const c = b0 + j * 2; wi.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } }
    }
    const wg = new BufferGeometry(); wg.setAttribute('position', new Float32BufferAttribute(wp, 3)); wg.setIndex(wi);
    this.whiskers = new Mesh(wg, wm); this.head.add(this.whiskers);
  }
  setShells(n) { setShells(this.mesh.geometry, n); }

  // where a part of the cat is, in the cat's own space ('mouth', 'nose', 'headTop', 'back', 'handL', 'handR', 'tail') → world with toWorld()
  anchor(name, out) {
    out = out || v3(); const H = this.k.head, h = this.J.skull, d = this.J.head;
    if (name === 'mouth') out.set(h.x + 0.205 * H - d.x, h.y - 0.088 * H - d.y, 0).applyMatrix4(this.bones[B.head].matrixWorld);
    else if (name === 'nose') out.set(h.x + 0.21 * H - d.x, h.y - 0.035 * H - d.y, 0).applyMatrix4(this.bones[B.head].matrixWorld);
    else if (name === 'headTop') out.set(h.x - d.x, h.y + 0.17 * H - d.y, 0).applyMatrix4(this.bones[B.head].matrixWorld);
    else if (name === 'neck') out.set(0.02, 0.0, 0).applyMatrix4(this.bones[B.neck].matrixWorld);
    else if (name === 'back') out.set(0, 0.15, 0).applyMatrix4(this.bones[B.mid].matrixWorld);
    else if (name === 'handL') out.set(0.05, -0.04, 0).applyMatrix4(this.bones[B.pawL].matrixWorld);
    else if (name === 'handR') out.set(0.05, -0.04, 0).applyMatrix4(this.bones[B.pawR].matrixWorld);
    else if (name === 'tail') out.copy(this._tip);
    return out;
  }
  toWorld(v) { this.group.updateMatrixWorld(); return v.applyMatrix4(this.group.matrixWorld); }
  place(x, y, z, yaw) { this.pos.set(x, y, z); if (yaw !== undefined) this.yaw = yaw; return this; }
  // one-off bits of acting: yawn, meow, stretch, groom, blink, nod, shake, lick, sniff, wave, pounce
  act(kind, o) { const D = { yawn: 1.9, meow: 0.6, stretch: 2.1, blink: 0.9, nod: 0.7, shake: 0.8, groom: 2.6, sniff: 1.1, wave: 1.5, hop: 0.5, ears: 0.6, purr: 2.4, lick: 0.8 }; this.act_ = Object.assign({ kind, t: 0, dur: D[kind] || 1 }, o || {}); return this.act_.dur; }
  get acting() { return !!this.act_; }
  // the body in the air: from, to in world space; h = height of the arc above the higher end
  leapPose(u) { this.air = u; }

  update(dt) {
    const P = this.p, S = this.sp, k = this.k, J = this.J, t = (this.t += dt);
    dt = Math.min(dt, 0.05);
    const a = this.act_; let mode = this.mode, mouth = 0, lid = 1 - this.sleepy * 0.45, tiltT = 0, nod = 0, shakeA = 0, extraNeck = 0, ear = this.earMood, lap = 0;
    if (a) {
      a.t += dt; const u = clamp01(a.t / a.dur), bell = Math.sin(Math.PI * u);
      if (a.kind === 'yawn') { mouth = smooth(clamp01(u * 2.6)) * smooth(clamp01((1 - u) * 3)); lid = 1 - mouth * 0.95; extraNeck = 0.35 * mouth; ear = -0.5 * mouth; }
      else if (a.kind === 'meow') { mouth = Math.pow(bell, 0.7) * 0.6; extraNeck = 0.15 * bell; }
      else if (a.kind === 'stretch') { mode = u < 0.82 ? 'stretch' : mode; lid = 1 - 0.8 * smooth(bell * 1.4); mouth = 0.5 * smooth(clamp01((u - 0.25) * 4)) * smooth(clamp01((0.7 - u) * 5)); }
      else if (a.kind === 'blink') lid = 1 - Math.pow(bell, 0.5);
      else if (a.kind === 'nod') nod = Math.sin(u * TAU) * 0.22 * (1 - u);
      else if (a.kind === 'shake') { shakeA = Math.sin(u * TAU * 5) * 0.5 * (1 - u); ear = Math.sin(u * 40) * 0.5 * (1 - u); }
      else if (a.kind === 'groom') { extraNeck = -0.5 * smooth(bell * 2); tiltT = 0.35 * bell; mouth = 0.18; lid = 0.35; }
      else if (a.kind === 'sniff') nod = Math.sin(t * 26) * 0.03;
      else if (a.kind === 'purr') lid = 1 - 0.78 * smooth(bell * 2);
      if (a.t >= a.dur) { const done = a.done; this.act_ = null; if (done) done(); }
    }
    const pose = POSE[mode] || POSE.stand, air = this.air;
    const moving = clamp01((this.speed - 0.05) / 0.25);
    for (const q of KEYS) {
      let v = pose[q];
      if (moving && mode !== 'upright' && mode !== 'stand') v = lerp(v, POSE.stand[q], moving);
      P[q].t = v;
    }
    if (mode === 'stand' && moving) { P.y.t = -0.012 - 0.03 * clamp01(this.speed / 3); P.neck.t = -0.18 * clamp01(this.speed / 2.5); P.tail.t = lerp(0.95, 0.28, clamp01((this.speed - 0.8) / 2.4)); P.curl.t = lerp(0.1, 0.05, clamp01(this.speed / 3)); }
    if (mode === 'drink') lap = 1;
    // in the air: gather, stretch, reach for the landing
    let airPitch = 0, fxA = 0, hxA = 0, fyA = 0, hyA = 0, archA = 0, handA = 0, footA = 0;
    if (air !== null) {
      const u = air, up = smooth(clamp01(1 - u * 2.2)), dn = smooth(clamp01((u - 0.52) * 2.3)), md = 1 - Math.max(up, dn);
      airPitch = 0.62 * up - 0.5 * dn; archA = -0.2 * up + 0.28 * md * 0.4 - 0.05 * dn;
      fxA = 0.1 * up + 0.16 * md + 0.13 * dn; fyA = 0.15 * up + 0.16 * md + 0.02 * dn; hxA = -0.2 * up - 0.12 * md + 0.16 * dn; hyA = 0.02 * up + 0.1 * md + 0.15 * dn;
      handA = -0.9 * up - 0.7 * md + 0.2 * dn; footA = -1.1 * up - 0.9 * md - 0.2 * dn; P.tail.t = lerp(0.1, 1.15, u); P.y.t = 0; P.neck.t = 0.05;
    }
    const lie = mode === 'loaf' || mode === 'curl' || mode === 'sit';
    for (const q of KEYS) P[q].step(dt);
    // ── gait ──
    const sp = this.speed / k.size, up = P.up.x, gallop = smooth(clamp01((sp - 1.7) / 1.0)), trot = smooth(clamp01((sp - 0.75) / 0.5)) * (1 - gallop);
    const stride = (0.36 + 0.25 * Math.min(sp, 4.4)) * lerp(1, k.leg, 0.5) * lerp(1, 0.72, up);
    this.phase = (this.phase + dt * sp / stride) % 1;
    const ph = this.phase, w = moving, duty = lerp(lerp(0.64, 0.5, trot), 0.36, gallop), L = stride * duty;
    const off = [0, lerp(0.5, 0.09, gallop), lerp(lerp(0.25, 0.5, trot), 0.47, gallop), lerp(lerp(0.75, 1.0, trot), 0.57, gallop)];   // hind L, hind R, fore L, fore R
    const c1 = Math.cos(TAU * ph), s1 = Math.sin(TAU * ph), c2 = Math.cos(2 * TAU * ph);
    const gBob = w * (gallop * 0.042 * Math.cos(2 * TAU * (ph - 0.45)) + (1 - gallop) * lerp(0.007, 0.016, trot) * -c2), gPitch = w * gallop * 0.17 * Math.sin(TAU * (ph - 0.03)), gFlex = w * gallop * 0.34 * c1, gSway = w * (1 - gallop) * 0.055 * s1;
    const breath = Math.sin(t * (lie ? 1.5 : 2.1)) * (lie ? 0.007 : 0.004);
    S.squash.step(dt); S.swayX.step(dt); S.roll.step(dt);
    // ── trunk ── the middle of the back carries hips and chest
    const pitch = P.pitch.x + gPitch + airPitch, arch = P.arch.x + gFlex + archA + S.squash.x * 0.6, bend = P.bend.x + clamp(this.turnRate * 0.12, -0.4, 0.4) * (1 - up);
    const mY = J.mid.y + P.y.x + gBob + breath - S.squash.x * 0.12, mX = J.mid.x + P.x.x + up * 0.0;
    const fr = this._fr || (this._fr = { m: new Matrix4(), h: new Matrix4(), c: new Matrix4(), n: new Matrix4(), pm: v3(), ph: v3(), pc: v3(), pn: v3(), pd: v3(), qm: new Quaternion(), qh: new Quaternion(), qc: new Quaternion(), qn: new Quaternion(), qd: new Quaternion() });
    fr.pm.set(mX, mY, 0);
    const eul = (q, yaw, pit, rol) => { q.setFromAxisAngle(AY, yaw); QA.setFromAxisAngle(AZ, pit); q.multiply(QA); if (rol) { QA.setFromAxisAngle(AX, rol); q.multiply(QA); } return q; };
    eul(fr.qm, 0, pitch, S.roll.x + gSway * 0.4);
    eul(fr.qh, bend * 0.62 + gSway, pitch + arch * 0.62, S.roll.x - gSway * 0.6);
    eul(fr.qc, -bend * 0.62 - gSway, pitch - arch * 0.62, S.roll.x + gSway * 0.6);
    fr.ph.copy(J.hips).sub(J.mid).applyQuaternion(fr.qh).add(fr.pm);
    fr.pc.copy(J.chest).sub(J.mid).applyQuaternion(fr.qc).add(fr.pm);
    const bone = (i, pos, q) => { this.bones[i].matrixWorld.makeRotationFromQuaternion(q).setPosition(pos); };
    bone(B.hips, fr.ph, fr.qh); bone(B.mid, fr.pm, fr.qm); bone(B.chest, fr.pc, fr.qc);
    // ── neck and head ── the head keeps its own level and turns to what the cat looks at
    const chestPitch = pitch - arch * 0.62;
    eul(fr.qn, -bend * 0.9 + S.lookY.x * 0.3, chestPitch * 0.52 + P.neck.x + extraNeck + S.lookP.x * 0.25, 0);
    fr.pn.copy(J.neck).sub(J.chest).applyQuaternion(fr.qc).add(fr.pc);
    fr.pd.copy(J.head).sub(J.neck).applyQuaternion(fr.qn).add(fr.pn);
    if (lap) { const l = Math.sin(t * 13); fr.pd.y += l * 0.005; this._lap = l; }
    let ly = 0, lp = 0;
    if (this.look) {
      this.group.updateMatrixWorld();
      M2.copy(this.group.matrixWorld).invert(); V0.copy(this.look).applyMatrix4(M2).sub(fr.pd);
      ly = Math.atan2(-V0.z, V0.x); lp = Math.atan2(V0.y - 0.08, Math.hypot(V0.x, V0.z));
      if (Math.abs(ly) > 2.3) ly = ly * 0.2;
      this.gaze.set(clamp(ly, -1.5, 1.5), clamp(lp, -0.9, 0.95), 0);
    } else if (this.idle && !moving && mode !== 'curl') {                       // a cat that is asked nothing looks about
      if (t > (this._nextLook || 0)) { this._nextLook = t + 1.4 + Math.random() * 3.4; this._ly = (Math.random() - 0.5) * 1.5; this._lp = (Math.random() - 0.35) * 0.5; }
      ly = this._ly || 0; lp = this._lp || 0;
    }
    S.lookY.t = clamp(ly, -1.25, 1.25) * this.lookK; S.lookP.t = clamp(lp, -0.75, 0.8) * this.lookK; S.tilt.t = tiltT + (this.tilt || 0); S.lookY.step(dt); S.lookP.step(dt); S.tilt.step(dt);
    eul(fr.qd, -bend * 1.3 + S.lookY.x + shakeA * 0.5, P.head.x + S.lookP.x * 0.85 + nod + airPitch * 0.35 + w * gallop * 0.05 * s1, S.tilt.x + shakeA);
    bone(B.neck, fr.pn, fr.qn); bone(B.head, fr.pd, fr.qd);
    const hang = (i, bindP, extra) => { V0.copy(bindP).sub(J.head).applyQuaternion(fr.qd).add(fr.pd); QB.copy(fr.qd).multiply(extra); bone(i, V0, QB); };
    S.mouth.t = Math.max(mouth, this.talk || 0); S.mouth.step(dt); const mo = clamp01(S.mouth.x);
    hang(B.jaw, this.bind[B.jaw], qAxis(QC, AZ, -0.62 * mo));
    // ears turn towards sounds, flatten a little at speed
    this._ear -= dt; if (this._ear < 0) { this._ear = 1.5 + Math.random() * 5; const r = Math.random(); if (r < 0.7) (r < 0.35 ? S.earL : S.earR).v += 9; }
    const flat = clamp01(sp / 4) * 0.45 + (air !== null ? 0.3 : 0);
    S.earL.t = S.earR.t = ear; S.earL.step(dt); S.earR.step(dt);
    for (const s of [-1, 1]) { const e = s < 0 ? S.earL.x : S.earR.x; QC.setFromAxisAngle(AZ, flat + Math.max(0, -e) * 0.5); QA.setFromAxisAngle(AY, s * -e * 0.45); QC.multiply(QA); QA.setFromAxisAngle(AX, s * (flat * 0.35 + Math.max(0, -e) * 0.35)); QC.multiply(QA); hang(s < 0 ? B.earL : B.earR, this.bind[s < 0 ? B.earL : B.earR], QC); }
    this.head.matrix.copy(this.bones[B.head].matrixWorld); this.head.matrixWorldNeedsUpdate = true;
    // ── legs ──
    const leg = (hind, s, li) => {
      const g = (ph + off[li]) % 1; let gx = 0, gy = 0, gr = 0;
      if (w > 0) {
        if (g < duty) { gx = lerp(L / 2, -L / 2, g / duty); }
        else { const q = (g - duty) / (1 - duty), e = q * q * (3 - 2 * q); gx = lerp(-L / 2, L / 2, e); gy = Math.sin(Math.PI * Math.pow(q, 0.85)) * lerp(0.05, 0.085, Math.max(trot, gallop)); gr = -Math.sin(Math.PI * Math.min(1, q * 1.35)) * 0.7; }
        gx *= w; gy *= w; gr *= w;
      }
      const root = hind ? J.hip : J.shoulder, knee = hind ? J.knee : J.elbow, ank = hind ? J.hock : J.wrist, from = hind ? fr.ph : fr.pc, q0 = hind ? fr.qh : fr.qc, c0 = hind ? J.hips : J.chest;
      V0.set(root.x, root.y, root.z * s).sub(c0).applyQuaternion(q0).add(from);                                       // the joint on the trunk
      const A = this._A || (this._A = v3()), K = this._K || (this._K = v3()), T = this._T || (this._T = v3()), D = this._D || (this._D = v3()), Q = this._Q || (this._Q = v3());
      A.copy(V0);
      const arms = !hind && up > 0.02;
      let tx, ty, tz, tr;
      if (hind) { tx = ank.x + P.hx.x + gx + hxA; ty = ank.y + P.hy.x + gy + hyA; tz = (ank.z + P.hz.x) * s; tr = P.foot.x + gr + footA; if (up > 0.02) { tx = lerp(tx, -0.225 + 0.075 + gx - 0.047, up); } }
      else { tx = ank.x + P.fx.x + gx + fxA; ty = ank.y + P.fy.x + gy + fyA; tz = (ank.z + P.fz.x) * s; tr = P.hand.x + gr + handA; }
      if (this.floor && air === null && !arms) { V1.set(tx + 0.03, 0, tz); this.group.localToWorld(V1); const fl = this.floor(V1.x, V1.z); if (fl !== null && fl !== undefined) ty += clamp((fl - V1.y) / k.size, -0.07, 0.055); }      // (only what the tilt of the whole cat has not already taken up)
      T.set(tx, ty, tz);
      if (hind && this.speed > 0.05 || tr) { /* the paw rolls over its toes */ const back = hind ? 0.05 : 0.03; T.y += Math.max(0, -tr) * 0.03; T.x += Math.min(0, tr) * back * 0.4; }
      if (arms) {                                                                    // upright: arms hang, swing with the walk, or reach for something
        const hnd = s < 0 ? this.hands.L : this.hands.R;
        const sw = Math.sin(TAU * (ph + (s < 0 ? 0.5 : 0))) * 0.1 * w;
        Q.set(A.x + 0.05 + sw, A.y - 0.2 + Math.abs(sw) * 0.2, A.z + s * 0.045);
        if (hnd) { if (hnd.world) { V1.copy(hnd.world); M2.copy(this.group.matrixWorld).invert(); V1.applyMatrix4(M2); } else V1.set(A.x + hnd.x, A.y + hnd.y, A.z + (hnd.z || 0) * s); this['_h' + li] = lerp(this['_h' + li] || 0, 1, 1 - Math.exp(-dt * 9)); this['_hv' + li] = (this['_hv' + li] || v3().copy(V1)).lerp(V1, 1 - Math.exp(-dt * 14)); }
        else this['_h' + li] = lerp(this['_h' + li] || 0, 0, 1 - Math.exp(-dt * 7));
        if (this['_h' + li] > 0.01) Q.lerp(this['_hv' + li], this['_h' + li]);
        T.lerp(Q, up);
      }
      const l1 = root.distanceTo(knee), l2 = knee.distanceTo(ank);
      D.copy(T).sub(A); const far = D.length(), d = clamp(far, Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.002); D.divideScalar(far || 1);
      const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
      const pole = V5.set(hind ? 1 : -1, hind ? 0.25 : 0.1, hind ? s * 0.45 : s * 0.12); if (arms) pole.set(lerp(-1, -0.7, up), lerp(0.1, -0.55, up), s * lerp(0.12, 0.6, up));
      V2.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
      K.copy(A).addScaledVector(D, l1 * ca).addScaledVector(V2, l1 * sa);
      const W = Q.copy(A).addScaledVector(D, d);
      const bi = hind ? (s < 0 ? B.thighL : B.thighR) : (s < 0 ? B.armL : B.armR);
      const d0 = this._d0 || (this._d0 = v3()), d1 = this._d1 || (this._d1 = v3()), p0 = this._p0 || (this._p0 = v3());
      p0.set(hind ? 1 : -1, hind ? 0.25 : 0.1, hind ? s * 0.45 : s * 0.12);
      d0.set(knee.x - root.x, knee.y - root.y, (knee.z - root.z) * s).normalize(); d1.copy(K).sub(A).normalize();
      turn(M2, d0, p0, d1, pole); M2.setPosition(A); this.bones[bi].matrixWorld.copy(M2);
      d0.set(ank.x - knee.x, ank.y - knee.y, (ank.z - knee.z) * s).normalize(); d1.copy(W).sub(K).normalize();
      turn(M2, d0, p0, d1, pole); M2.setPosition(K); this.bones[bi + 1].matrixWorld.copy(M2);
      // the paw stays level (or rolls) whatever the leg does
      if (arms && up > 0.5) { d0.set(0.2, -1, 0).normalize(); QB.setFromUnitVectors(d0, d1); } else QB.setFromAxisAngle(AZ, tr);
      bone(bi + 2, W, QB);
    };
    leg(true, -1, 0); leg(true, 1, 1); leg(false, -1, 2); leg(false, 1, 3);
    // ── tail ── each joint follows the one before it, a moment later
    const root = V0.copy(J.tail).sub(J.hips).applyQuaternion(fr.qh).add(fr.ph), wagA = this.wag * (moving ? 0.5 : 1) * (mode === 'curl' ? 0.1 : 1);
    const prev = this._tp || (this._tp = v3()); prev.copy(root);
    for (let i = 0; i < TAIL; i++) {
      const want = P.tail.x + P.curl.x * i * (1 + i * 0.12) + (gallop * w * 0.22 * Math.sin(TAU * ph - i * 0.55)) + Math.sin(t * 1.3 - i * 0.5) * 0.05 * (i / TAIL);
      const side = P.side.x * (0.32 + i * 0.19) + Math.sin(t * (1.1 + (this.happy ? 0.9 : 0)) - i * 0.62) * wagA * (0.25 + i * 0.13) - clamp(this.turnRate, -4, 4) * 0.09 * (i + 1) * 0.5;
      const r = 1 - Math.exp(-dt * (15 - i * 1.5));
      this.tailA[i] += (want - this.tailA[i]) * r; this.tailS[i] += (side - this.tailS[i]) * r;
      const el = this.tailA[i], az = this.tailS[i];
      V1.set(-Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
      if (prev.y + V1.y * J.seg < 0.042) { V1.y = (0.042 - prev.y) / J.seg; V1.y = clamp(V1.y, -0.9, 0.9); const q = Math.sqrt(1 - V1.y * V1.y) / (Math.hypot(V1.x, V1.z) || 1); V1.x *= q; V1.z *= q; }   // it lies on the ground, never in it
      QB.setFromUnitVectors(TD, V1); bone(B.tail + i, prev, QB); prev.addScaledVector(V1, J.seg);
    }
    (this._tip || (this._tip = v3())).copy(prev);
    // ── face ──
    this._blink -= dt; if (this._blink < 0) { this._blink = Math.random() < 0.2 ? 0.25 : 2.2 + Math.random() * 4.2; S.lid.v = -30; }
    S.lid.t = mode === 'curl' ? 0 : lid * this.lids; S.lid.step(dt); if (S.lid.x < 0) { S.lid.x = 0; S.lid.v = 0; }
    S.smile.t = this.happy; S.smile.step(dt);
    const open = clamp01(S.lid.x), hp = clamp01(S.smile.x);
    for (const e of this.eyes) {
      const seam = lerp(-0.42, 0.34, hp), uo = open * (1 - hp * 0.2), lo = open * (1 - hp * 0.7);      // asleep the seam hangs down, content it arches up
      e.up.rotation.z = lerp(seam, 1.0, uo); e.lo.rotation.z = lerp(seam + 0.03, -0.95, lo);
      e.up.rotation.x = e.s * 0.13;
      const q = e.u.uEye.value; q.x += (clamp(-(ly - S.lookY.x) * 0.5, -0.24, 0.24) - q.x) * Math.min(1, dt * 16); q.y += (clamp((lp - S.lookP.x) * 0.5, -0.2, 0.2) - q.y) * Math.min(1, dt * 16); q.z += (this.pupil - q.z) * Math.min(1, dt * 5);
    }
    const H = k.head; this.maw.scale.set(0.024 * H, 0.05 * H * mo + 1e-4, 0.034 * H * Math.min(1, mo * 1.6) + 1e-4); this.maw.visible = mo > 0.03; this.smile.visible = mo < 0.25;
    const lick = lap ? clamp01(0.5 + 0.7 * (this._lap || 0)) : a && (a.kind === 'groom' || a.kind === 'lick') ? clamp01(0.5 + 0.6 * Math.sin(t * 12)) : 0;
    this.tongue.visible = mo > 0.2 || lick > 0.05; this.tongue.scale.set(0.02 * H + 0.028 * H * lick, 0.007 * H, 0.02 * H); this.tongue.position.y = this.J.skull.y - 0.098 * H - J.head.y - 0.02 * mo * H - 0.014 * lick * H;
    // ── place ──
    QA.setFromAxisAngle(AY, this.yaw); QB.setFromAxisAngle(AZ, this.pitchG); QA.multiply(QB); QB.setFromAxisAngle(AX, this.rollG); QA.multiply(QB); this.group.quaternion.copy(QA);
    const q = 1 - S.squash.x * 0.28; this.group.scale.set(k.size * (1 + S.squash.x * 0.1), k.size * q, k.size * (1 + S.squash.x * 0.1));
    // ── what hangs from the mouth ──
    const mn = this.mouthNode; this.anchor('mouth', mn.position);
    const vx = (this.group.position.x - this._ps.x) / dt, vz = (this.group.position.z - this._ps.z) / dt, vy = (this.group.position.y - this._ps.y) / dt; this._ps.copy(this.group.position);
    if (Math.abs(vx) + Math.abs(vz) + Math.abs(vy) < 40 && dt > 2e-3) {
      const ax = clamp((vx - this._lastV.x) / dt, -30, 30), az2 = clamp((vz - this._lastV.z) / dt, -30, 30), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), sw = this.swing;
      const fx = ax * cy - az2 * sy, fz = ax * sy + az2 * cy;
      sw.vx += (-sw.x * 70 - sw.vx * 3.6 - fx * 1.5 + w * gallop * 9 * s1 + w * trot * 5 * c2) * dt; sw.vz += (-sw.z * 70 - sw.vz * 3.6 - fz * 1.5 + gSway * 90 * w) * dt; sw.x = clamp(sw.x + sw.vx * dt, -1.1, 1.1); sw.z = clamp(sw.z + sw.vz * dt, -0.9, 0.9);
      mn.rotation.set(sw.z, 0, sw.x);
    }
    this._lastV.set(vx, vy, vz);
  }
  squash(v) { this.sp.squash.v += v; }
}
Cat.cache = {};
Cat.shells = 14;
Cat.cell = 0.0172;
// the coat follows the device: called once by the shell
Cat.quality = (tier) => { Cat.shells = tier.shells; Cat.cell = tier.cell; Cat.cache = {}; };
