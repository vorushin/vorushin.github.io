// Magic cats — the camera and the darkroom: renders a scene in high dynamic range, then develops the
// picture (soft glow round every light, the shallow focus of a lens close to a small model, a gentle film
// curve, a little paper grain). One pyramid of ever smaller pictures serves both the glow and the blur.
//
// Three tiers of quality (`TIERS`) are picked from the device and then corrected by what frames really
// cost: `Stage.pace()` lowers or raises the resolution, and steps down a tier when that is not enough.

import {
  WebGLRenderer, WebGLRenderTarget, HalfFloatType, UnsignedByteType, UnsignedIntType, DepthTexture, DepthFormat, LinearFilter, NearestFilter, RGBAFormat,
  Scene, OrthographicCamera, Mesh, BufferGeometry, Float32BufferAttribute, RawShaderMaterial, NoBlending, Vector2, Vector3, Vector4, Color,
  LinearSRGBColorSpace, NoToneMapping, PCFShadowMap, Sphere
} from '../../vendor/three.min.js';
import { U, initShade } from './shade.js';

export const TIERS = {
  high: { name: 'high', pr: 2, pixels: 4.2e6, msaa: 4, shadow: 2048, shells: 18, leaves: 1, grass: 1, dof: 28, points: 4, cell: 0.0172 },
  mid: { name: 'mid', pr: 1.75, pixels: 2.1e6, msaa: 4, shadow: 1536, shells: 10, leaves: 0.72, grass: 0.55, dof: 20, points: 3, cell: 0.0212 },
  low: { name: 'low', pr: 1.25, pixels: 1.0e6, msaa: 2, shadow: 1024, shells: 6, leaves: 0.5, grass: 0.32, dof: 0, points: 2, cell: 0.025 }
};

// a first guess from what the browser tells; `pace()` corrects it while the pages run
export function guessTier(gl) {
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4; let chip = '';
  try { const x = gl && gl.getExtension('WEBGL_debug_renderer_info'); chip = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) {}
  if (/swiftshader|llvmpipe|software|basic render|mali-[t4]|mali-g[35][0-9]\b|adreno \(tm\) [3-5]|powervr/i.test(chip)) return TIERS.low;
  const touch = navigator.maxTouchPoints > 1 && window.matchMedia('(pointer: coarse)').matches;
  if (touch) return mem <= 4 || cores <= 4 ? TIERS.low : TIERS.mid;
  if (/intel(?!.*arc)|uhd graphics|iris/i.test(chip)) return TIERS.mid;
  return cores >= 8 && mem >= 8 ? TIERS.high : TIERS.mid;
}

const VERT = `precision highp float; attribute vec2 position; varying vec2 vUv; void main(){ vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;
const HEAD = `precision highp float; precision highp int; precision highp sampler2D; varying vec2 vUv; uniform vec2 uPx;\n`;

// signed focus: −1 near and soft … 0 sharp … +1 far and soft
const COC = `
uniform sampler2D tDepth; uniform vec4 uLens; uniform vec4 uFocus;            // near, far, –, – · distance, sharp range, near rate, far rate
float eyeZ(float d) { float z = d * 2.0 - 1.0; return 2.0 * uLens.x * uLens.y / (uLens.y + uLens.x - z * (uLens.y - uLens.x)); }
float coc(vec2 uv) { float e = eyeZ(texture2D(tDepth, uv).r), z = e - uFocus.x; if (e > 170.0) return 0.0; float s = sign(z), a = max(abs(z) - uFocus.y, 0.0); return s * min(1.0, a * (s < 0.0 ? uFocus.z : uFocus.w)); }
`;

const FRAG = {
  // full → half: thirteen taps, very bright single pixels calmed; the focus travels in alpha
  first: HEAD + COC + `uniform sampler2D tMap; uniform float uDof;
    vec3 s(vec2 o) { vec3 c = min(texture2D(tMap, vUv + o * uPx).rgb, vec3(24.0)); return c / (1.0 + max(c.r, max(c.g, c.b)) * 0.12); }
    void main() {
      vec3 c = (s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0))) * 0.25;
      c = c / max(0.35, 1.0 - max(c.r, max(c.g, c.b)) * 0.12);
      float k = 0.0;
      if (uDof > 0.0) { vec2 e = uPx; float a = coc(vUv + vec2(-e.x, -e.y)), b = coc(vUv + vec2(e.x, -e.y)), d = coc(vUv + vec2(-e.x, e.y)), f = coc(vUv + e); k = min(min(a, b), min(d, f)); if (k > 0.0) k = (a + b + d + f) * 0.25; }
      gl_FragColor = vec4(max(c, vec3(0.0)), k * 0.5 + 0.5);
    }`,
  down: HEAD + `uniform sampler2D tMap;
    vec3 s(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uPx).rgb; }
    void main() {
      vec3 a = s(-2.0, 2.0) + s(2.0, 2.0) + s(-2.0, -2.0) + s(2.0, -2.0), b = s(0.0, 2.0) + s(-2.0, 0.0) + s(2.0, 0.0) + s(0.0, -2.0), c = s(-1.0, 1.0) + s(1.0, 1.0) + s(-1.0, -1.0) + s(1.0, -1.0);
      gl_FragColor = vec4(a * 0.03125 + b * 0.0625 + c * 0.125 + s(0.0, 0.0) * 0.125, 1.0);
    }`,
  up: HEAD + `uniform sampler2D tMap; uniform sampler2D tLow; uniform float uMix;
    void main() {
      vec3 u = texture2D(tLow, vUv).rgb * 4.0;
      u += (texture2D(tLow, vUv + vec2(uPx.x, 0.0)).rgb + texture2D(tLow, vUv - vec2(uPx.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(0.0, uPx.y)).rgb + texture2D(tLow, vUv - vec2(0.0, uPx.y)).rgb) * 2.0;
      u += texture2D(tLow, vUv + uPx).rgb + texture2D(tLow, vUv - uPx).rgb + texture2D(tLow, vUv + vec2(uPx.x, -uPx.y)).rgb + texture2D(tLow, vUv + vec2(-uPx.x, uPx.y)).rgb;
      gl_FragColor = vec4(mix(texture2D(tMap, vUv).rgb, u / 16.0, uMix), 1.0);
    }`,
  // a disc of samples on a sunflower spiral; nothing sharp bleeds into what lies behind it
  dof: HEAD + `uniform sampler2D tMap; uniform float uMaxR;
    void main() {
      vec4 c = texture2D(tMap, vUv); float cs = c.a * 2.0 - 1.0, ca = abs(cs);
      vec3 acc = c.rgb; float w = 1.0, near = 0.0;
      for (int i = 1; i <= TAPS; i++) {
        float fi = float(i), r = sqrt(fi / float(TAPS)), th = fi * 2.39996323;
        vec4 s = texture2D(tMap, vUv + vec2(cos(th), sin(th)) * r * uMaxR * uPx);
        float ss = s.a * 2.0 - 1.0, sa = abs(ss);
        if (ss > cs) sa = min(sa, ca * 1.6);
        float m = smoothstep(r - 0.12, r + 0.06, sa);
        acc += s.rgb * m; w += m; near += m * step(ss, -0.02) * step(ss, cs - 0.02);
      }
      gl_FragColor = vec4(acc / w, max(ca, clamp(near / float(TAPS) * 2.4, 0.0, 1.0)));
    }`,
  fill: HEAD + `uniform sampler2D tMap;
    void main() { vec4 a = texture2D(tMap, vUv) * 2.0; float w = 2.0; for (int i = 0; i < 8; i++) { float t = float(i) * 0.785398, r = mod(float(i), 2.0) < 0.5 ? 1.5 : 2.4; vec4 s = texture2D(tMap, vUv + vec2(cos(t), sin(t)) * r * uPx); float k = 0.25 + s.a; a += s * k; w += k; } gl_FragColor = a / w; }`,
  last: HEAD + `uniform sampler2D tMap, tGlow, tSoft, uGrain; uniform vec4 uLook; uniform vec3 uLift, uGain; uniform vec4 uVig; uniform float uTime, uDof, uFade, uPaper; uniform vec3 uFadeCol; uniform vec2 uRes;
    vec3 neutral(vec3 c) {                                                    // keeps painted colours as they were painted, rolls the lights off softly
      float x = min(c.r, min(c.g, c.b)), off = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= off;
      float p = max(c.r, max(c.g, c.b)); const float s = 0.72; if (p < s) return c;
      const float d = 1.0 - s; float np = 1.0 - d * d / (p + d - s); c *= np / p;
      float g = 1.0 - 1.0 / (0.12 * (p - np) + 1.0); return mix(c, vec3(np), g);
    }
    void main() {
      vec3 c = texture2D(tMap, vUv).rgb;
      if (uDof > 0.0) { vec4 s = texture2D(tSoft, vUv); c = mix(c, s.rgb, smoothstep(0.02, 0.32, s.a)); }
      vec3 g = texture2D(tGlow, vUv).rgb;
      c = mix(c, g, uLook.y) + g * uLook.z;
      c *= uLook.x;
      vec2 q = (vUv - uVig.xy) * vec2(min(1.0, uRes.x / uRes.y * 0.75), 1.0);
      c *= mix(1.0, smoothstep(1.05, 0.22, length(q)), uVig.z);
      c = neutral(max(c, 0.0));
      c = pow(c, vec3(1.0 / 2.2));
      c = uLift * (1.0 - c) + c * uGain;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uLook.w);
      vec4 t = texture2D(uGrain, gl_FragCoord.xy / 256.0 * uPaper);
      c *= 1.0 + ((t.r - 0.5) * 0.05 + (t.g - 0.5) * 0.03) * (1.0 - 0.6 * l);
      c += (texture2D(uGrain, gl_FragCoord.xy / 256.0 + fract(uTime * vec2(7.13, 3.71))).a - 0.5) / 160.0;
      c = mix(c, uFadeCol, uFade);
      gl_FragColor = vec4(c, 1.0);
    }`
};

export class Stage {
  constructor(canvas, o) {
    o = o || {};
    initShade();
    this.canvas = canvas;
    const r = this.gl = new WebGLRenderer({ canvas, antialias: false, alpha: !!o.alpha, powerPreference: 'high-performance', stencil: false, depth: false });
    this.tier = Object.assign({}, o.tier || guessTier(r.getContext()));
    r.outputColorSpace = LinearSRGBColorSpace; r.toneMapping = NoToneMapping; r.autoClear = false;
    r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.debug.checkShaderErrors = !!o.debug;
    r.info.autoReset = false;
    this.w = 1; this.h = 1; this.scale = 1; this.rt = null;
    this.focus = { z: 12, range: 1.6, near: 0.34, far: 0.085, max: 11 };          // distance, sharp depth, softening rates, largest disc (half-res px at 800 px)
    this.look = { exposure: 1, bloom: 0.16, glow: 0.1, sat: 1.06, vignette: 0.42, vx: 0.5, vy: 0.52, lift: new Color(0, 0, 0), gain: new Color(1, 1, 1) };
    this.fade = 0; this.fadeCol = new Color(0x070b2a);
    this.dofOn = true;
    const tri = new BufferGeometry(); tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 3, -1, -1, 3], 2));
    tri.boundingSphere = new Sphere(new Vector3(), 2); this.quad = new Mesh(tri); this.quad.frustumCulled = false;
    this.qs = new Scene(); this.qs.add(this.quad); this.qc = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = (f, u, defines) => new RawShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: Object.assign({ uPx: { value: new Vector2() }, tMap: { value: null } }, u), depthTest: false, depthWrite: false, blending: NoBlending, defines: defines || {} });
    const lens = { uLens: { value: new Vector4() }, uFocus: { value: new Vector4() }, tDepth: { value: null } };
    this.m = {
      first: mat(FRAG.first, Object.assign({ uDof: { value: 1 } }, lens)),
      down: mat(FRAG.down, {}),
      up: mat(FRAG.up, { tLow: { value: null }, uMix: { value: 0.6 } }),
      dof: mat(FRAG.dof, { uMaxR: { value: 12 } }, { TAPS: Math.max(8, this.tier.dof) }),
      fill: mat(FRAG.fill, {}),
      last: mat(FRAG.last, { tGlow: { value: null }, tSoft: { value: null }, uGrain: U.uGrain, uLook: { value: new Vector4() }, uLift: { value: new Color() }, uGain: { value: new Color() }, uVig: { value: new Vector4() }, uTime: U.uTime, uDof: { value: 1 }, uFade: { value: 0 }, uFadeCol: { value: this.fadeCol }, uPaper: { value: 1 }, uRes: { value: new Vector2() } })
    };
    this.frames = 0; this.cost = 0; this.slow = 0; this.fast = 0;
    this.onTier = null;
  }
  get webgl2() { return true; }

  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr || window.devicePixelRatio || 1;
    this._alloc();
  }
  _alloc() {
    const T = this.tier;
    let pr = Math.min(this.dpr, T.pr);
    pr = Math.min(pr, Math.sqrt(T.pixels / Math.max(1, this.w * this.h)));
    pr = Math.max(0.5, pr * this.scale);
    const W = Math.max(2, Math.round(this.w * pr)), H = Math.max(2, Math.round(this.h * pr));
    if (this.rt && this.rt.width === W && this.rt.height === H) return;
    this.pr = pr;
    this.gl.setPixelRatio(1); this.gl.setSize(W, H, false);
    this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px';
    this._free();
    const can = this.can || (this.can = this._able(T.msaa)), big = (w, h, type, samples) => { const t = new WebGLRenderTarget(w, h, { type, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, samples, generateMipmaps: false }); t.depthTexture = new DepthTexture(w, h, UnsignedIntType); t.depthTexture.format = DepthFormat; t.depthTexture.minFilter = t.depthTexture.magFilter = NearestFilter; return t; };
    this.rt = big(W, H, can.type, Math.min(can.samples, T.msaa));
    const small = (k) => new WebGLRenderTarget(Math.max(2, Math.ceil(W / k)), Math.max(2, Math.ceil(H / k)), { type: can.type, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false });
    this.downs = []; this.ups = [];
    for (let k = 2, i = 0; i < 6 && Math.min(W, H) / k > 6; i++, k *= 2) this.downs.push(small(k));
    for (let i = 0; i < this.downs.length - 1; i++) this.ups.push(small(2 << i));
    this.soft = small(2); this.soft0 = small(2);
  }
  // light brighter than white, and smooth edges: a chip that cannot draw into such a picture gets the best one it can
  _able(samples) {
    const r = this.gl, G = r.getContext(); for (const [type, n] of [[HalfFloatType, samples], [HalfFloatType, 0], [UnsignedByteType, samples], [UnsignedByteType, 0]]) {
      const t = new WebGLRenderTarget(16, 16, { type, format: RGBAFormat, samples: n }); t.depthTexture = new DepthTexture(16, 16, UnsignedIntType); t.depthTexture.format = DepthFormat; r.setRenderTarget(t); const ok = G.checkFramebufferStatus(G.FRAMEBUFFER) === G.FRAMEBUFFER_COMPLETE; r.setRenderTarget(null); t.depthTexture.dispose(); t.dispose(); if (ok) return { type, samples: n };
    }
    return { type: UnsignedByteType, samples: 0 };
  }
  _free() {
    if (!this.rt) return;
    if (this.rt.depthTexture) this.rt.depthTexture.dispose();
    this.rt.dispose(); this.soft.dispose(); this.soft0.dispose(); for (const t of this.downs) t.dispose(); for (const t of this.ups) t.dispose();
  }
  _pass(m, target) { this.quad.material = m; this.gl.setRenderTarget(target); this.gl.render(this.qs, this.qc); }

  // the programs of a whole scene, built side by side while the page goes on
  async compile(list, camera, scene) { const r = this.gl; let id; try { r.setRenderTarget(this.rt); const p = Promise.all(list.map((o) => r.compileAsync(o, camera, scene))).then(() => {}); r.setRenderTarget(null); await Promise.race([p, new Promise((q) => { id = setTimeout(q, 5000); })]); } catch (e) { r.setRenderTarget(null); } clearTimeout(id); }
  // one picture, a few pixels small, that nobody sees
  once(scene, camera) { const r = this.gl, t = this.rt, v = t.viewport.clone(); r.shadowMap.needsUpdate = true; t.viewport.set(0, 0, 24, 24); try { r.setRenderTarget(t); r.render(scene, camera); } finally { t.viewport.copy(v); r.setRenderTarget(null); } }
  render(scene, camera, o) {
    if (!this.rt) return;
    const r = this.gl, M = this.m, D = this.downs, L = this.look, dof = this.dofOn && this.tier.dof > 0;
    r.info.reset();
    camera.updateMatrixWorld();
    U.uCamW.value.copy(camera.matrixWorld);
    this.nth = (this.nth || 0) + 1; r.shadowMap.needsUpdate = this.tier.name === 'high' || this.nth % 2 === 1;
    r.setRenderTarget(this.rt); r.clear(true, true, false);
    r.render(scene, camera);
    // develop
    const W = this.rt.width, H = this.rt.height;
    M.first.uniforms.tMap.value = this.rt.texture; M.first.uniforms.uPx.value.set(0.5 / W * 1.0, 0.5 / H * 1.0); M.first.uniforms.tDepth.value = this.rt.depthTexture;
    M.first.uniforms.uDof.value = dof ? 1 : 0;
    M.first.uniforms.uLens.value.set(camera.near, camera.far, 0, 0);
    M.first.uniforms.uFocus.value.set(this.focus.z, this.focus.range, this.focus.near, this.focus.far);
    this._pass(M.first, D[0]);
    for (let i = 1; i < D.length; i++) { M.down.uniforms.tMap.value = D[i - 1].texture; M.down.uniforms.uPx.value.set(1 / D[i - 1].width, 1 / D[i - 1].height); this._pass(M.down, D[i]); }
    let low = D[D.length - 1];
    for (let i = this.ups.length - 1; i >= 0; i--) {
      M.up.uniforms.tMap.value = D[i].texture; M.up.uniforms.tLow.value = low.texture; M.up.uniforms.uPx.value.set(1 / low.width, 1 / low.height); M.up.uniforms.uMix.value = 0.62;
      this._pass(M.up, this.ups[i]); low = this.ups[i];
    }
    if (dof) {
      M.dof.uniforms.tMap.value = D[0].texture; M.dof.uniforms.uPx.value.set(1 / D[0].width, 1 / D[0].height); M.dof.uniforms.uMaxR.value = this.focus.max * Math.sqrt(D[0].height * D[0].width) / 506;
      this._pass(M.dof, this.soft0); M.fill.uniforms.tMap.value = this.soft0.texture; M.fill.uniforms.uPx.value.copy(M.dof.uniforms.uPx.value); this._pass(M.fill, this.soft);
    }
    const u = M.last.uniforms;
    u.tMap.value = this.rt.texture; u.tGlow.value = low.texture; u.tSoft.value = this.soft.texture; u.uDof.value = dof ? 1 : 0;
    u.uLook.value.set(L.exposure, L.bloom, L.glow, L.sat); u.uLift.value.copy(L.lift); u.uGain.value.copy(L.gain); u.uVig.value.set(L.vx, L.vy, L.vignette, 0);
    u.uFade.value = this.fade; u.uRes.value.set(W, H); u.uPaper.value = Math.min(1, 1 / Math.max(0.6, this.pr));
    this._pass(M.last, null);
  }

  // Called with the real time between frames: keeps the picture moving on slow devices.
  pace(ms) {
    if (ms > 200) return;                                    // (a hiccup, not a pace)
    this.cost = this.cost ? this.cost * 0.94 + ms * 0.06 : ms;
    if (++this.frames < 90) return;
    if (this.cost > 24) { this.slow++; this.fast = 0; } else if (this.cost < 17.4) { this.fast++; this.slow = 0; } else { this.slow = this.fast = 0; }
    if (this.slow > 60) {
      this.slow = 0; this.frames = 30; this.cost = 0;
      if (this.scale > 0.72) { this.scale = Math.max(0.7, this.scale - 0.15); this._alloc(); }
      else if (this.tier.dof) { this.tier.dof = 0; }
      else if (this.tier.name !== 'low' && this.onTier) { const t = this.tier.name === 'high' ? 'mid' : 'low'; this.tier = Object.assign({}, TIERS[t], { dof: 0 }); this.onTier(this.tier); this._alloc(); }
    }
  }
  dispose() { this._free(); this.gl.dispose(); }
}
