// Magic cats — a show: one world on the stage, with its own clock. Scripts are plain async functions that wait on that
// clock (`wait`, `until`, `tween`), so a paused, hidden or sped-up page pauses, hides or speeds up the story with it, and
// leaving a show simply abandons whatever its scripts were waiting for (they throw ABORT, which `spawn` swallows).

import { Scene, Vector3 } from '../../vendor/three.min.js';
import { Sky } from '../world/sky.js';
import { Director } from './director.js';
import { U } from './shade.js';
import { clamp01, ease } from '../util.js';

export const ABORT = { abort: true };

export class Show {
  // host: { stage, audio, story, tier, reduced, lang() }
  constructor(host) {
    this.host = host; this.stage = host.stage; this.tier = host.stage.tier; this.audio = host.audio; this.story = host.story; this.reduced = !!host.reduced;
    this.scene = new Scene(); this.sky = new Sky(this.scene, this.tier); this.cam = new Director(); this.cam.still = this.reduced;
    this.t = 0; this.things = []; this.jobs = []; this.dead = false; this.wind = 0.35;
  }
  // anything with a `group` and/or an `update(dt, t)`; or a plain Object3D
  add(x) { const o = x.isObject3D ? x : x.group; if (o && !o.parent) this.scene.add(o); if (typeof x.update === 'function' && !x.isObject3D) this.things.push(x); return x; }
  remove(x) { const o = x.isObject3D ? x : x.group; if (o && o.parent) o.parent.remove(o); const i = this.things.indexOf(x); if (i >= 0) this.things.splice(i, 1); }
  tickers(fn) { this.things.push({ update: fn }); }
  resize(w, h) { this.cam.resize(w, h); }

  update(dt) {
    this.t += dt; U.uTime.value += dt; U.uWind.value.y = this.wind;
    if (this.tick) this.tick(dt);
    for (let i = 0; i < this.things.length; i++) this.things[i].update(dt, this.t, this.wind);
    this.cam.update(dt, this.stage, this.sky); this.sky.update(dt, this.cam.cam, this.stage);
    const J = this.jobs; for (let i = 0; i < J.length; i++) { const j = J[i]; if (j.done) continue; j.t += dt; if (j.step(dt)) j.done = true; }
    if (J.length) this.jobs = J.filter((j) => !j.done);
  }
  draw() { this.stage.render(this.scene, this.cam.cam); }
  // Behind the curtain everything that is there, seen or not yet seen, is drawn once and very small: its programs are built and its
  // pictures sent to the graphics chip now, not in the middle of the play (where each new thing would stop the picture for a moment).
  // `samples()`: one of each thing a script makes only later; they stay, unseen, so that their programs do too.
  // `only`: a few objects of the scene, for a chapter that lights another lamp later on (with every lamp the programs are others).
  samples() { return []; }
  async warm(only) {
    this.scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow) o.shadow.camera.layers.enable(1); });      // what is only there for its shadow stays out of the picture
    if (!only) for (const x of this.samples()) { const o = x.isObject3D ? x : x.group; if (!o.parent) this.scene.add(o); o.visible = false; o.userData.sample = true; }
    if (only) only = only.concat(this.scene.children.filter((c) => c.userData.sample));
    await this.stage.compile(only || [this.scene], this.cam.cam, this.scene); if (this.dead) return; const undo = [], set = (o, k, v) => { undo.push([o, k, o[k]]); o[k] = v; };
    const walk = (o, seen) => { const v = seen && o.visible; if (o.isLight) { if (o.visible && !v) set(o, 'visible', false); } else { if (!o.visible) set(o, 'visible', true); if (o.frustumCulled) set(o, 'frustumCulled', false); } for (const c of o.children) walk(c, v); };
    if (only) { for (const c of this.scene.children) if (!c.isLight) { if (only.includes(c)) walk(c, true); else if (c.visible) set(c, 'visible', false); } } else walk(this.scene, true);
    try { this.stage.once(this.scene, this.cam.cam); } finally { for (const [o, k, v] of undo) o[k] = v; }
  }

  // ── scripts ──
  // a scope is a script's own copy of wait / until / tween / spawn / ticker; scope.end() abandons all of it at once
  scope() { const sh = this, S = { dead: false, jobs: [], ticks: [] }, wrap = (p, j) => { S.jobs.push(j); return p; }; const mk = (f) => (...a) => { if (S.dead) return Promise.reject(ABORT); let j; const n = sh.jobs.length, p = f.apply(sh, a); j = sh.jobs[n]; return wrap(p, j || {}); }; S.wait = mk(sh.wait); S.until = mk(sh.until); S.tween = mk(sh.tween); S.frame = mk(sh.frame); S.spawn = (fn) => sh.spawn(fn); S.ticker = (fn) => { const t = { update: fn }; S.ticks.push(t); sh.things.push(t); return () => { const i = sh.things.indexOf(t); if (i >= 0) sh.things.splice(i, 1); }; }; S.end = () => { S.dead = true; for (const j of S.jobs) if (j.rej && !j.done) { j.done = true; j.rej(ABORT); } S.jobs = []; for (const t of S.ticks) { const i = sh.things.indexOf(t); if (i >= 0) sh.things.splice(i, 1); } S.ticks = []; }; return S; }
  _job(step) { return new Promise((res, rej) => { if (this.dead) { rej(ABORT); return; } const j = { t: 0, done: false, rej, step: (dt) => { if (step(j, dt)) { res(); return true; } return false; } }; this.jobs.push(j); }); }
  wait(sec) { return this._job((j) => j.t >= sec); }
  until(fn, max) { return this._job((j) => fn() || (max !== undefined && j.t >= max)); }
  tween(sec, fn, e) { const E = e || ease.inOutSine; fn(E(0), 0); return this._job((j) => { const u = clamp01(j.t / sec); fn(E(u), u); return u >= 1; }); }
  frame() { return this._job(() => true); }
  spawn(fn) { const p = typeof fn === 'function' ? fn() : fn; p.catch((e) => { if (e !== ABORT) { console.error(e); if (this.host.onScriptError) this.host.onScriptError(e); } }); return p; }

  dispose() {
    this.dead = true; for (const j of this.jobs) if (!j.done) j.rej(ABORT); this.jobs = [];
    const seenG = new Set(), seenM = new Set(), shared = new Set(Object.values(U)), drop = (t) => { if (t && t.isTexture && !t.userData.keep) t.dispose(); };      // (`keep`: textures the whole visit shares)
    const mat = (q) => { if (!q || seenM.has(q)) return; seenM.add(q); q.dispose(); for (const k of ['map', 'emissiveMap', 'alphaMap', 'normalMap']) drop(q[k]); for (const set of [q.uniforms, q.userData.own]) for (const k in set || {}) if (!shared.has(set[k])) drop(set[k] && set[k].value); };
    this.scene.traverse((o) => {
      if (o.geometry && !o.geometry.userData.keep && !seenG.has(o.geometry)) { seenG.add(o.geometry); o.geometry.dispose(); }
      for (const q of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) mat(q); mat(o.customDepthMaterial); mat(o.customDistanceMaterial);
      if (o.isInstancedMesh || o.isSkinnedMesh) { if (o.dispose) o.dispose(); if (o.skeleton) o.skeleton.dispose(); }
    });
    this.sky.freeShadow();
    this.things = []; this.jobs = []; this.scene.clear();
  }
}
export { Vector3 };
