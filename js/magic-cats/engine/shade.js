// Magic cats — how everything is lit and what it is made of.
//
// The world is a handmade miniature: painted paper, felt, wool and lantern light. All solid things use one
// small lighting model (three's Lambert with its chunks rewritten below): light that wraps softly round a
// shape, paper that glows a little when it is lit from behind, a moonlit rim, and air that takes on the
// colour of the sky behind it. The uniforms in `U` are shared by every material, so the hour of the day is
// changed in one place (sky.js).

import {
  ShaderChunk, MeshLambertMaterial, MeshDepthMaterial, DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping,
  LinearMipmapLinearFilter, LinearFilter, Color, Vector3, Vector4, Matrix4, Fog, DoubleSide, FrontSide
} from '../../vendor/three.min.js';
import { rng } from '../util.js';

// ── a tile of paper: R fine fibres, G soft blotches, B wax-crayon streaks, A plain grain ──
function paperTile(n) {
  const r = rng(4711), px = new Uint8Array(n * n * 4);
  const lattice = (cx, cy) => { const a = new Float32Array(cx * cy); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const layer = (cx, cy) => {
    const a = lattice(cx, cy), s = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const u = x / n * cx, v = y / n * cy, i = Math.floor(u), j = Math.floor(v), f = s(u - i), g = s(v - j);
      const at = (p, q) => a[(q % cy) * cx + (p % cx)];
      return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
    };
  };
  const f1 = layer(128, 20), f2 = layer(20, 128), f3 = layer(96, 96), g1 = layer(6, 6), g2 = layer(14, 14), g3 = layer(34, 34), b1 = layer(90, 7), b2 = layer(150, 12), b3 = layer(60, 60);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4, w = r();
    px[k] = 255 * Math.min(1, Math.max(0, 0.36 * f1(x, y) + 0.36 * f2(x, y) + 0.2 * f3(x, y) + 0.08 * w));
    px[k + 1] = 255 * (0.5 * g1(x, y) + 0.32 * g2(x, y) + 0.18 * g3(x, y));
    const st = b1(x, y) * 0.6 + b2(x, y) * 0.4, wax = st * 0.62 + b3(x, y) * 0.2 + w * 0.18;
    px[k + 2] = 255 * Math.min(1, Math.max(0, (wax - 0.28) * 2.1));
    px[k + 3] = 255 * w;
  }
  const t = new DataTexture(px, n, n, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export const U = {
  uTime: { value: 0 },
  uGrain: { value: null },
  uCamW: { value: new Matrix4() },
  uSkyTop: { value: new Color(0x0b1550) }, uSkyMid: { value: new Color(0x1f3a9c) }, uSkyLow: { value: new Color(0x5a63c8) },
  uAir: { value: new Vector4(0.016, 0.0, 0.35, 0.92) },        // density, ground level, how fast the mist thins with height, most it may hide
  uMist: { value: 0.0 },
  uMoonDir: { value: new Vector3(-0.4, 0.5, -0.75).normalize() },
  uMoonGlow: { value: new Color(0x8fa6ff) },
  uRim: { value: new Color(0x6f86ff) },
  uWind: { value: new Vector4(1, 0.35, 0, 0) },                // direction x/z (unused z), strength, phase
  uStill: { value: 0 }
};

export function initShade() { if (!U.uGrain.value) U.uGrain.value = paperTile(256); }
export const setStill = (on) => { U.uStill.value = on ? 1 : 0; };

// The sky's own colour in a direction: the dome paints it, and far things dissolve into it.
export const SKY_GLSL = /* glsl */`
uniform vec3 uSkyTop, uSkyMid, uSkyLow, uMoonDir, uMoonGlow;
vec3 mcSky(vec3 d) {
  float h = d.y;
  vec3 c = mix(uSkyLow, uSkyMid, smoothstep(-0.02, 0.26, h));
  c = mix(c, uSkyTop, smoothstep(0.16, 0.8, h));
  float m = max(dot(d, uMoonDir), 0.0);
  return c + uMoonGlow * (0.16 * pow(m, 5.0) + 0.34 * pow(m, 40.0));
}
`;

// One breath of wind for the whole world: x/z sway at a place (used by leaves, grass, cloth, smoke).
export const WIND_GLSL = /* glsl */`
uniform float uTime, uStill; uniform vec4 uWind;
vec2 mcWind(vec2 p) {
  float t = uTime * (1.0 - uStill);
  float g = sin(p.x * 0.23 - t * 0.9 + p.y * 0.11) * 0.5 + 0.5;
  float a = sin(p.x * 0.9 - t * 1.7 + p.y * 0.7) * 0.6 + sin(p.x * 2.1 - t * 2.9 - p.y * 1.3) * 0.25;
  return vec2(0.35 + g * 0.9, 0.0) * uWind.y + vec2(a, a * 0.45) * uWind.y * (0.45 + 0.55 * g);
}
`;

ShaderChunk.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
  varying float vFogDepth; varying vec3 vWPos; uniform mat4 uCamW;
#endif
`;
ShaderChunk.fog_vertex = /* glsl */`
#ifdef USE_FOG
  vFogDepth = -mvPosition.z; vWPos = (uCamW * vec4(mvPosition.xyz, 1.0)).xyz;
#endif
`;
ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
  varying float vFogDepth; varying vec3 vWPos; uniform mat4 uCamW; uniform vec4 uAir; uniform float uMist;
  ${SKY_GLSL}
  vec3 mcAir(vec3 c) {
    vec3 v = vWPos - uCamW[3].xyz; float d = length(v); vec3 dir = v / max(d, 1e-3);
    float f = 1.0 - exp(-pow(d * uAir.x, 1.5));
    float low = exp(-max(vWPos.y - uAir.y, 0.0) * uAir.z) * uMist * (1.0 - exp(-d * 0.09));
    f = min(uAir.w, 1.0 - (1.0 - f) * (1.0 - low));
    return mix(c, mcSky(normalize(vec3(dir.x, max(dir.y, 0.02) * 0.8, dir.z))), f);
  }
#endif
`;
ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
  gl_FragColor.rgb = mcAir(gl_FragColor.rgb);
#endif
`;
ShaderChunk.lights_lambert_pars_fragment = /* glsl */`
varying vec3 vViewPosition;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
uniform vec4 uPap;       // of what paper this is: wrap, thin, rim
#define MC_WRAP uPap.x
#define MC_THIN uPap.y
void RE_Direct_Lambert(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  float ndl = dot(geometryNormal, directLight.direction);
  float w = saturate((ndl + MC_WRAP) / (1.0 + MC_WRAP));
  w = mix(w, w * w * (3.0 - 2.0 * w), 0.5);
  reflectedLight.directDiffuse += w * directLight.color * BRDF_Lambert(material.diffuseColor);
  // light that comes through: warmer and more saturated than the light that bounces off
  vec3 thru = material.diffuseColor * (0.55 + material.diffuseColor);
  reflectedLight.directDiffuse += MC_THIN * saturate(-ndl) * directLight.color * BRDF_Lambert(thru);
}
void RE_IndirectDiffuse_Lambert(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`;

const AIR = ['uCamW', 'uAir', 'uMist', 'uSkyTop', 'uSkyMid', 'uSkyLow', 'uMoonDir', 'uMoonGlow'];
export const airUniforms = () => { const o = {}; for (const k of AIR) o[k] = U[k]; return o; };
export const dummyFog = () => new Fog(0x000000, 1, 1000);      // (only switches the chunk above on: its colours come from the sky)

// (what differs from paper to paper goes in as numbers, not as code: a program has to be built only for what is really written
// differently, and a first visit waits for every one of them. The key of a program is the fingerprint of its code.)
const mark = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); };
// A Lambert material made of paper.
//   color, map, side, vertexColors, emissive, emissiveIntensity, transparent, opacity, alphaTest … as in three
//   grain   how much of the paper shows (0 … 1), scale  size of the grain (world units → tile)
//   crayon  wax streaks in the colour, thin  how much light comes through, wrap  softness of the terminator, rim
//   vert / frag  GLSL inserted: {pars, normal, begin, end} / {pars, color, normal, light, end}; uniforms  extra ones
export function paper(o) {
  o = o || {};
  const m = new MeshLambertMaterial({ color: o.color === undefined ? 0xffffff : o.color });
  for (const k of ['map', 'side', 'vertexColors', 'emissiveMap', 'transparent', 'opacity', 'alphaTest', 'depthWrite', 'depthTest', 'alphaMap', 'blending', 'alphaToCoverage', 'fog', 'forceSinglePass', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'premultipliedAlpha', 'toneMapped']) if (o[k] !== undefined) m[k] = o[k];
  if (o.emissive !== undefined) { m.emissive = new Color(o.emissive); m.emissiveIntensity = o.emissiveIntensity === undefined ? 1 : o.emissiveIntensity; }
  const grain = o.grain === undefined ? 0.5 : o.grain, crayon = o.crayon || 0, scale = o.scale || 0.55, rim = o.rim === undefined ? 0.35 : o.rim;
  const v = o.vert || {}, f = o.frag || {}, own = o.uniforms || {};
  if (o.defines) m.defines = Object.assign({}, o.defines);
  m.userData.own = own; const pap = { value: new Vector4(o.wrap === undefined ? 0.28 : o.wrap, o.thin || 0, rim, 0) }, gra = { value: new Vector3(grain, crayon, scale) }, G = !!(grain || crayon), C = !!crayon;
  m.onBeforeCompile = (s) => {
    for (const k of AIR) s.uniforms[k] = U[k];
    s.uniforms.uGrain = U.uGrain; s.uniforms.uRim = U.uRim; s.uniforms.uTime = U.uTime; s.uniforms.uWind = U.uWind; s.uniforms.uStill = U.uStill;
    s.uniforms.uPap = pap; s.uniforms.uGra = gra; for (const k in own) s.uniforms[k] = own[k];
    let vs = s.vertexShader, fs = s.fragmentShader;
    vs = vs.replace('#include <common>', '#include <common>\nvarying vec3 vOPos; varying vec3 vONor;\n' + (v.wind ? WIND_GLSL : '') + (v.pars || ''));
    vs = vs.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (v.normal || ''));
    vs = vs.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOPos = position; vONor = normal;\n' + (v.begin || ''));
    vs = vs.replace('#include <project_vertex>', (v.project || '#include <project_vertex>'));
    vs = vs.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + (v.end || ''));
    fs = fs.replace('#include <common>', '#include <common>\nvarying vec3 vOPos; varying vec3 vONor; uniform sampler2D uGrain; uniform vec3 uRim, uGra;' + (f.time ? ' uniform float uTime;' : '') + '\n' + (f.pars || ''));
    fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + (G ? /* glsl */`
      vec3 gA = abs(vONor); vec2 gUv = gA.y > gA.x && gA.y > gA.z ? vOPos.xz : gA.x > gA.z ? vOPos.zy : vOPos.xy;
      vec4 gT = texture2D(uGrain, gUv * uGra.z);
      diffuseColor.rgb *= 1.0 + ((gT.r - 0.5) * 0.34 + (gT.g - 0.5) * 0.3) * uGra.x;
      ${C ? 'diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 1.32 + 0.045, diffuseColor.rgb * 0.8, gT.b), uGra.y);' : ''}
    ` : '') + (f.color || ''));
    fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (f.normal || ''));
    fs = fs.replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      { float rk = 1.0 - saturate(dot(geometryViewDir, geometryNormal)); rk *= rk * rk;
        #ifdef USE_FOG
        rk *= smoothstep(-0.55, 0.75, dot(geometryNormal, (viewMatrix * vec4(uMoonDir.x, abs(uMoonDir.y) + 0.35, uMoonDir.z, 0.0)).xyz));   // it comes from where the moon is
        #endif
        reflectedLight.directDiffuse += rk * uPap.z * uRim * (0.25 + material.diffuseColor); }
      ` + (f.light || ''));
    fs = fs.replace('#include <opaque_fragment>', (f.end || '') + '\n#include <opaque_fragment>');
    s.vertexShader = vs; s.fragmentShader = fs;
    m.userData.shader = s;
  };
  const key = 'p' + (G ? 'g' : '') + (C ? 'c' : '') + (v.wind ? 'w' : '') + (f.time ? 't' : '') + '_' + mark([v.pars, v.normal, v.begin, v.project, v.end, f.pars, f.color, f.normal, f.light, f.end].map((x) => x || '').join('\u0001'));
  m.customProgramCacheKey = () => key;
  return m;
}

// A depth material that moves its vertices the same way (for shadows of things that sway).
export function shadowTwin(vert, uniforms) {
  const m = new MeshDepthMaterial(), k = 'd' + (vert.wind ? 'w' : '') + mark((vert.pars || '') + '\u0001' + (vert.begin || ''));
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime; s.uniforms.uWind = U.uWind; s.uniforms.uStill = U.uStill;
    for (const q in uniforms || {}) s.uniforms[q] = uniforms[q];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (vert.wind ? WIND_GLSL : '') + (vert.pars || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 objectNormal = normal;\n' + (vert.begin || ''));
  };
  m.customProgramCacheKey = () => k;
  return m;
}

export { DoubleSide, FrontSide };
