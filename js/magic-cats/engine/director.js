// Magic cats — the camera. A shot is described by what should be in the picture, not by where the camera is:
//   { at: [x, y, z] | () => Vector3, w, h: how much of the world must be visible there, yaw, pitch (radians; pitch > 0 looks down), fov, roll }
// `cut()` jumps to a shot, `move()` travels to it, `follow()` stays on something that moves. The part of the screen the
// caption covers is kept out of the way (`safe`), so the subject sits in the middle of what is really free.

import { PerspectiveCamera, Vector3 } from '../../vendor/three.min.js';
import { clamp01, lerp, ease } from '../util.js';

const D = { w: 8, h: 5, yaw: 0, pitch: 0.12, fov: 30, roll: 0 };
const V = new Vector3(), W = new Vector3();

export class Director {
  constructor() {
    this.cam = new PerspectiveCamera(30, 1.6, 0.1, 700);
    this.safe = { l: 0.03, r: 0.03, t: 0.09, b: 0.2 };               // fractions of the screen that are covered
    this.cur = { at: new Vector3(0, 2, 0), dist: 12, w: 8, h: 5, yaw: 0, pitch: 0.12, fov: 30, roll: 0 };
    this.goal = null; this.k = 1; this.dur = 1; this.from = null; this.ease = ease.inOutSine;
    this.farBlur = this.nearBlur = 1; this.fol = null; this.vw = 1280; this.vh = 800; this.t = 0; this.sway = 1; this.still = false; this.focus = null; this.fz = 12; this.shakeA = 0; this.vel = new Vector3();
    this.look = { x: 0, y: 0, tx: 0, ty: 0 };                           // a little parallax from the pointer (−1 … 1)
    this.parallax = 0.05;
  }
  resize(w, h) { this.vw = w; this.vh = h; }
  _full(s) { const o = Object.assign({}, D, s); o.at = typeof s.at === 'function' ? s.at : s.at instanceof Vector3 ? s.at : new Vector3(...(s.at || [0, 2, 0])); return o; }
  _point(s) { return typeof s.at === 'function' ? s.at() : s.at; }
  // distance from which a box of w × h (world units, at the subject) just fills the free part of the screen
  distance(s) {
    const S = this.safe, a = this.vw / this.vh, t = Math.tan(s.fov * Math.PI / 360), fw = Math.max(0.2, 1 - S.l - S.r), fh = Math.max(0.2, 1 - S.t - S.b);
    const near = this.vh < 480 && this.vw > this.vh ? 0.85 : 1;            // a phone held sideways is a small window: a step closer
    return Math.max(s.h / (2 * t * fh), s.w / (2 * t * a * fw)) * (s.zoom || 1) * near;
  }
  cut(s) { this.fz = 0; this.shot = this._full(s); this.goal = null; this.k = 1; this.fol = null; this._take(this.cur, this.shot); this.vel.set(0, 0, 0); return this; }
  // after going round something the camera does not go all the way back
  _unwind() { this.cur.yaw += Math.round((this.shot.yaw - this.cur.yaw) / (2 * Math.PI)) * 2 * Math.PI; }
  move(s, sec, e) {
    this.shot = this._full(s); this._unwind(); this.fol = null; this.from = Object.assign({}, this.cur, { at: this.cur.at.clone() }); this.goal = this.shot; this.k = 0; this.dur = Math.max(0.01, sec === undefined ? 2 : sec); this.ease = e || ease.inOutSine;
    if (this.still) this.dur = Math.min(this.dur, 0.6);
    return this.dur;
  }
  // stay on something: at() is asked every frame; soft: seconds of lag; lead: how far to look ahead along its movement
  follow(s, o) { this.shot = this._full(s); this._unwind(); this.fol = Object.assign({ soft: 0.45, lead: 0.5, in: 1.2 }, o || {}); this.fol.t = 0; this.fol.from = Object.assign({}, this.cur, { at: this.cur.at.clone() }); this.fol.p = this.cur.at.clone(); this.fol.last = null; this.goal = null; this.k = 1; return this; }
  _take(c, s) { c.at.copy(this._point(s)); for (const q of ['w', 'h', 'yaw', 'pitch', 'fov', 'roll']) c[q] = s[q]; c.dist = this.distance(s); }
  shake(a) { this.shakeA = Math.max(this.shakeA, a); }
  get busy() { return this.k < 1; }

  update(dt, stage, sky) {
    this.t += dt; const c = this.cur, s = this.shot;
    if (s) {
      if (this.goal) {
        this.k = Math.min(1, this.k + dt / this.dur); const e = this.ease(this.k), f = this.from, p = this._point(s), d1 = this.distance(s);
        c.at.lerpVectors(f.at, p, e); for (const q of ['w', 'h', 'yaw', 'pitch', 'fov', 'roll']) c[q] = lerp(f[q], s[q], e);
        c.dist = Math.exp(lerp(Math.log(f.dist), Math.log(d1), e)); if (this.k >= 1) this.goal = null;
      } else if (this.fol) {
        const F = this.fol, p = this._point(s); F.t += dt; if (!F.last) F.last = p.clone();
        W.copy(p).sub(F.last).divideScalar(Math.max(dt, 1e-3)); F.last.copy(p); if (W.length() > 30) W.set(0, 0, 0);
        this.vel.lerp(W, 1 - Math.exp(-dt * 2.2)); V.copy(p).addScaledVector(this.vel, F.lead); if (F.clamp) F.clamp(V);
        const r = 1 - Math.exp(-dt / Math.max(0.02, F.soft)); F.p.x += (V.x - F.p.x) * r; F.p.y += (V.y - F.p.y) * r * 0.85; F.p.z += (V.z - F.p.z) * r;
        const e = ease.inOutSine(clamp01(F.t / F.in)), f = F.from; c.at.copy(F.p); for (const q of ['w', 'h', 'yaw', 'pitch', 'fov', 'roll']) c[q] = lerp(f[q], s[q], e); c.dist = Math.exp(lerp(Math.log(f.dist), Math.log(this.distance(s)), e));
      } else { this._take(c, s); }
    }
    const L = this.look; L.x += (L.tx - L.x) * (1 - Math.exp(-dt * 2.5)); L.y += (L.ty - L.y) * (1 - Math.exp(-dt * 2.5));
    const m = this.still ? 0 : this.sway, t = this.t, sh = this.shakeA; this.shakeA *= Math.exp(-dt * 5);
    const yaw = c.yaw + Math.sin(t * 0.23) * 0.007 * m + (this.still ? 0 : L.x * this.parallax), pitch = c.pitch + Math.sin(t * 0.31 + 1) * 0.004 * m - (this.still ? 0 : L.y * this.parallax * 0.5);
    const k = this.cam, cp = Math.cos(pitch); k.position.set(c.at.x + Math.sin(yaw) * cp * c.dist, c.at.y + Math.sin(pitch) * c.dist, c.at.z + Math.cos(yaw) * cp * c.dist);
    if (sh > 0.001) k.position.x += Math.sin(t * 50) * sh * 0.05, k.position.y += Math.cos(t * 43) * sh * 0.05;
    k.up.set(Math.sin(c.roll) * Math.cos(yaw), Math.cos(c.roll), -Math.sin(c.roll) * Math.sin(yaw)); k.lookAt(c.at); k.fov = c.fov; k.aspect = this.vw / this.vh;
    // the lens is shifted so that the subject lies in the middle of the free part of the screen
    const S = this.safe, ox = (S.l - S.r) / 2, oy = (S.t - S.b) / 2; k.setViewOffset(this.vw, this.vh, -ox * this.vw, -oy * this.vh, this.vw, this.vh);
    k.updateMatrixWorld();
    const fz = this.focus ? k.position.distanceTo(typeof this.focus === 'function' ? this.focus() : this.focus) : c.dist; this.fz = this.fz ? this.fz + (fz - this.fz) * (1 - Math.exp(-dt * 5)) : fz;      // (after a cut it is sharp at once)
   
    if (stage) { const f = stage.focus, ex = this.front === undefined ? 0.12 : this.front; f.z = this.fz * (1 - ex / 2); f.range = this.fz * ((this.deep || 0.1) + ex / 2);   // (a little more is sharp in front of the subject than behind it: a cat stands on a deep crown)
      f.far = this.farBlur * 1.05 / this.fz; f.near = this.nearBlur * 3.2 / this.fz; stage.look.vx = 0.5 + ox; stage.look.vy = 0.5 - oy; }
    if (sky) sky.focus.lerp(c.at, 1);
  }
  // world → css pixels ({x, y, z: behind the camera if > 1})
  project(p, out) { out = out || {}; V.copy(p).project(this.cam); out.x = (V.x + 1) / 2 * this.vw; out.y = (1 - V.y) / 2 * this.vh; out.z = V.z; return out; }
  // css pixels per world unit at a place
  scaleAt(p) { return this.vh / (2 * Math.tan(this.cam.fov * Math.PI / 360) * Math.max(0.1, this.cam.position.distanceTo(p))); }
  snap() { if (this.fol) { this.fol.p.copy(this._point(this.shot)); this.fol.t = 99; } this.k = 1; this.goal = null; this._take(this.cur, this.shot); this.fz = this.cur.dist; }
}
