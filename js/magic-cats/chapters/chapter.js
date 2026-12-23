// Magic cats — what every chapter of the game shares. A chapter is a Show (engine/show.js) that tells one paragraph of the
// book while it is played: `build()` makes the world, `run()` is its script. In a script:
//
//   await this.say(2)                       beat 2 goes onto the paper; resolves when it has had time to be read
//   this.say(2)                             (without await: the story goes on while the words are read)
//   await this.ask({ kind: 'tap', at, r, text })          touch a thing          at: Vector3 | Object3D | () => Vector3
//   await this.ask({ kind: 'tap', list: [{ at, r, on }], text })   touch each of several, in any order (`n`: only so many)
//   await this.ask({ kind: 'hold', at, r, sec, on: (k) => … })     keep a finger on it (progress k 0 … 1)
//   await this.ask({ kind: 'drag', from, to, r, on: (p) => … })    carry it there (p: where the finger is, in the world)
//   await this.ask({ kind: 'go', walker, to: perch, spot })        bring the hero there (steering or tapping)
//   await this.ask({ kind: 'free', test: () => bool, auto: (dt) => … })  anything else; `auto` plays it in "watch the story"
//
// Everything asked is also what the paw on the screen points at, what the space key does, what "watch the story" does by
// itself, and what the test scripts read (`chapter.want`). So nothing is ever required that was not asked.
//   this.toy(at, r, fn)                     something that answers a touch at any time and is never required
//   this.hero(walker)                       who the arrow keys, the stick and a resting finger steer

import { Vector3, Plane, Raycaster, Vector2 } from '../../vendor/three.min.js';
import { Show, ABORT } from '../engine/show.js';
import { Sparks, Chalk } from '../world/fx.js';
import { Bundle } from '../actors/bundle.js';
import { clamp, clamp01 } from '../util.js';

const A = new Vector3(), HERE = new Vector3(), RAY = new Raycaster(), NDC = new Vector2(), PL = new Plane(), HIT = new Vector3();
export const where = (at, out) => { const o = out || new Vector3(); if (typeof at === 'function') return o.copy(at()); if (at.isVector3) return o.copy(at); if (at.isObject3D) return at.getWorldPosition(o); if (at.group) return at.group.getWorldPosition(o); return o.set(at.x, at.y, at.z); };

export class Chapter extends Show {
  constructor(host, index) { super(host); this.index = index; this.want = null; this.toys = []; this.walker = null; this.fx = this.add(new Sparks(this.tier.name === 'low' ? 260 : 520)); this.cur = -1; this.idleT = 0; this.autoT = 0; this.held = false; this.finished = false; }
  get auto() { return !!this.host.auto; }
  samples() { return [new Chalk([[[-1, 0], [1, 0.4]]], { size: 0.5, face: this.cam.cam }), new Bundle({ r: 0.1 })]; }      // (show.js: warm)
  // ── telling ──
  say(i, o) { this.cur = i; return this.story ? this.story.show(this.index, i, Object.assign({}, o), this) : Promise.resolve(); }
  get beats() { return this.story ? this.story.count(this.index) : 0; }
  t_(s) { return this.story ? this.story.t(s) : s.en; }
  // ── asking ──
  ask(o) {
    if (this.dead) return Promise.reject(ABORT);
    const w = Object.assign({ r: 0.6, k: 0, left: null, since: this.t }, o); if (w.list) { w.left = w.list.slice(); w.need = Math.min(w.n || w.list.length, w.list.length); w.got = 0; } this.want = w; this.idleT = 0; this.autoT = 0; if (w.kind === 'go' && w.walker) this.hero(w.walker);
    return this._job(() => { if (this.want !== w && !w.ok) { return false; } return !!w.ok; }).then(() => w.value);
  }
  _ok(v) { const w = this.want; if (!w) return; w.ok = true; w.value = v; this.want = null; this.held = false; }
  forget() { if (this.want) { this.want.ok = true; this.want = null; } }
  hero(walker) { this.walker = walker; }
  toy(at, r, fn) { const t = { at, r, fn, on: true }; this.toys.push(t); return t; }
  // the point the paw points at right now (world), or null
  spot(out) { const w = this.want; if (!w) return null; if (w.kind === 'tap' && w.left) { const near = this._nearest(w.left); return near ? where(near.at, out) : null; } if (w.kind === 'drag') return where(w.live || w.from, out); if (w.kind === 'go') return w.spot && w.to ? w.to.world(w.spot.x, w.spot.z, out || new Vector3()) : w.to.mid(out || new Vector3()); return w.at ? where(w.at, out) : null; }
  _nearest(list) { let b = null, d = 1e9; for (const q of list) { const s = this.cam.project(where(q.at, A)); const e = Math.hypot(s.x - this.cam.vw / 2, s.y - this.cam.vh / 2); if (e < d) { d = e; b = q; } } return b; }
  // how near a touch is to a thing (0 centre, 1 edge); small things still get a finger's width
  near(p, at, r) { const w = where(at, A), s = this.cam.project(w), px = Math.max(this.host.touch ? 38 : 28, this.cam.scaleAt(w) * r); return s.z > 1 ? 9 : Math.hypot(s.x - p.x, s.y - p.y) / px; }
  // where the paw is drawn: a place outside the picture, or under the caption, is pointed at from the edge of what is free
  // (above the picture means under the line of the hint)
  edge(q) { const c = this.cam, low = c.vh * (1 - c.safe.b) - 8, out = q.z > 1 || q.x < 0 || q.y < 0 || q.x > c.vw || q.y > low + 20; return { x: clamp(q.x, 26, c.vw - 26), y: clamp(q.y, out ? 122 : 44, low), out }; }
  // screen → world on the plane through `at` that faces the camera (or a level one: flat = true)
  unproject(p, at, flat, out) { NDC.set(p.x / this.cam.vw * 2 - 1, 1 - p.y / this.cam.vh * 2); const c = this.cam.cam; RAY.setFromCamera(NDC, c); const w = where(at, A); if (flat) PL.setFromNormalAndCoplanarPoint(HIT.set(0, 1, 0), w); else PL.setFromNormalAndCoplanarPoint(c.getWorldDirection(HIT), w); const h = RAY.ray.intersectPlane(PL, out || new Vector3()); return h || w.clone(); }

  // ── hands (called by the shell) ──
  press(p) {
    this.idleT = 0; const w = this.want; if (!w) return;
    if (w.kind === 'hold' && this.near(p, w.at, w.r) < 1.25) { this.held = true; w.grab = true; return 'drag'; }
    if (w.kind === 'drag' && this.near(p, w.live || w.from, w.r) < 1.35) { w.grab = true; this.held = true; if (w.lift) w.lift(); return 'drag'; }
    if (w.kind === 'free' && w.press) return w.press(p);
  }
  drag(p, dx, dy, phase) {
    this.idleT = 0; const w = this.want; if (this.onDrag) this.onDrag(p, dx, dy, phase); if (!w) return;
    if (w.kind === 'drag' && w.grab) { // on its way it takes on the depth of the place where it belongs, so that what looks right is right
      const o = w.org || (w.org = where(w.from, new Vector3()).clone()), to = where(w.to, new Vector3()), a = this.cam.project(o), b = this.cam.project(to), ex = b.x - a.x, ey = b.y - a.y, u = clamp01(((p.x - a.x) * ex + (p.y - a.y) * ey) / Math.max(1, ex * ex + ey * ey)), q = this.unproject(p, w.flat ? o : a.z > 1 || b.z > 1 ? w.live || o : to.lerp(o, 1 - u), w.flat);
      if (!w.live) w.live = new Vector3(); w.live.copy(q); w.last = p; if (w.on) w.on(w.live, phase); if (phase === 'end' || phase === 'cancel') this._drop(w); }
    if (w.kind === 'hold' && w.grab && w.roam !== true && this.near(p, w.at, w.r) > 2.2) { w.grab = false; this.held = false; }
    if (w.kind === 'free' && w.drag) w.drag(p, dx, dy, phase);
  }
  // let go: near enough to where it belongs, in the world or to the eye (a place outside the picture is reached at the edge)
  _home(w) { const to = where(w.to, new Vector3()), l = w.live, reach = w.reach || Math.max(0.9, w.r * 1.6); if (!l) return false; if (l.distanceTo(to) < reach) return true; const p = w.last; if (!p) return false; const s = this.cam.project(to), e = this.edge(s); return s.z <= 1 && !e.out ? Math.hypot(s.x - p.x, s.y - p.y) < Math.max(this.host.touch ? 40 : 30, Math.min(90, this.cam.scaleAt(to) * reach)) : Math.hypot(e.x - p.x, e.y - p.y) < 72; }
  _drop(w) { w.grab = false; this.held = false; w.org = null; if (this._home(w)) { if (w.drop) w.drop(true); this._ok(); } else { if (w.drop) w.drop(false); w.live = null; } }
  lift(p) {
    const w = this.want; if (w && w.kind === 'hold') { w.grab = false; this.held = false; } if (w && w.kind === 'drag' && w.grab) this._drop(w); if (w && w.kind === 'free' && w.lift) w.lift(p);
    // small hands press long and slide a little: on the thing that is asked for, that is a tap as well
    if (w && w.kind === 'tap' && p && (p.dt >= 340 || p.moved >= 14) && p.moved < 48 && (w.left ? w.left.some((q) => this.near(p, q.at, q.r || w.r) < 1) : this.near(p, w.at, w.r) < 1.15)) this.tap(p);
  }
  tap(p) {
    this.idleT = 0; const w = this.want;
    if (w && w.kind === 'tap') { if (w.left) { let b = null, d = 1; for (const q of w.left) { const e = this.near(p, q.at, q.r || w.r); if (e < d) { d = e; b = q; } } if (b) { this._take(w, b); return true; } } else if (this.near(p, w.at, w.r) < 1.15) { if (w.on) w.on(); this._ok(); return true; } }
    if (w && w.kind === 'free' && w.tap && w.tap(p)) return true;
    if (w && (w.kind === 'go' || (w.kind === 'free' && w.act))) { const q = this.spot(new Vector3()), s = q && this.cam.project(q), e = s && this.edge(s); if (q && (this.near(p, q, w.r + 0.5) < 1.2 || (e.out && Math.hypot(e.x - p.x, e.y - p.y) < 64))) { if (w.kind === 'go') w.walker.go(w.to, { at: w.spot, face: w.face }); else this._poke(w); return true; } }
    let b = null, d = 1; for (const q of this.toys) { if (!q.on) continue; const e = this.near(p, q.at, q.r); if (e < d) { d = e; b = q; } } if (b) { b.fn(p); return true; }
    if (this.onTap && this.onTap(p)) return true;
    // on a road, a tap is "go there"
    if (this.walker && !this.walker.frozen && !this.walker.done && this.walker.road) { let best = null, bd = 1.2; for (const q of this.walker.road.perches) { if (q.hidden) continue; const e = this.near(p, () => q.mid(A), Math.max(q.r, 0.5)); if (e < bd) { bd = e; best = q; } } if (best) { const at = this.unproject(p, () => best.mid(A), true); best.local(at, at); best.clampIn(at, 0.85); this.walker.go(best, { at: { x: at.x, z: at.z } }); return true; }
      // nothing there: then "that way"
      const h = this.cam.project(this.walker.cat ? this.walker.cat.pos : this.walker.pos), dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy); if (d > 46 && this.walker.pick && !this.walker.air) { const n = this.walker.pick(dx / d, dy / d * 0.6); if (n) { this.walker.go(n); return true; } } }
    return false;
  }
  _take(w, q) { w.left.splice(w.left.indexOf(q), 1); w.got++; if (q.on) q.on(q); if (w.got >= w.need) this._ok(); this.idleT = 0; this.autoT = 0; }
  act(down) { // the space key, the A button: does whatever the paw is pointing at
    this.idleT = 0; const w = this.want; if (!w) { if (down && this.onAct) this.onAct(); return; }
    if (w.kind === 'tap' && down) { if (w.left) { const q = this._nearest(w.left); if (q) this._take(w, q); } else { if (w.on) w.on(); this._ok(); } }
    else if (w.kind === 'hold') { w.grab = down; this.held = down; } else if (w.kind === 'drag' && down) w.self = true; else if (w.kind === 'go' && down) w.walker.go(w.to, { at: w.spot, face: w.face }); else if (w.kind === 'free' && w.act) w.act(down);
  }
  // a finger that rests on the place where the hero should go means just that (steering alone would stop a little short of it)
  _rests() { const w = this.want, g = this.host.game, p = g && g.pointer && g.pointer.down; return !!(p && !p.kept && w && w.kind === 'go' && w.walker && !w.walker.frozen && g.pointer.hold > 0.2 && this.near(p, this.spot(HERE) || HERE, w.r + 0.25) < 1); }
  // a tap that stands for the button: pressed, and let go again
  _poke(w) { w.act(true); this.wait(0.25).then(() => { if (this.want === w) w.act(false); }).catch(() => {}); }
  steer(x, y) { const k = this.walker; if (!k || k.frozen || (this.want && this.want.walker === k && this._rests()) || this._led(k, x, y)) return; k.drive(x, -y); }
  // steering towards the goal and getting nowhere (on a window sill whose tree lies the other way): then the hero finds the way by itself,
  // for as long as the hand goes on meaning it
  _led(k, x, y) {
    const w = this.want, l = Math.hypot(x, y); if (!w || !k.road || l < 0.15 || !((w.kind === 'go' && w.walker === k) || (w.kind === 'free' && w.act && !w.press))) { this.led = null; return false; }
    const q = this.spot(HERE); if (!q) return false; const s = this.cam.project(q), h = this.cam.project(k.cat.pos), dx = s.x - h.x, dy = h.y - s.y, d = Math.hypot(dx, dy), agree = d > 8 && (x * dx + y * dy) / (d * l) > (this.led === w ? 0.3 : 0.55);
    if (!agree) { this.led = null; this.ledT = this.t; return false; } if (this.led === w) { if (!k.busy) this.led = null; return true; } if (!k.still || k.busy) this.ledT = this.t; if (this.t - (this.ledT || 0) < 0.35) return false; this.led = w; if (w.kind === 'go') k.go(w.to, { at: w.spot, face: w.face }); else this._poke(w); return true;
  }

  tick(dt) {
    this.idleT += dt; const w = this.want; if (!w) return;
    if (w.kind === 'hold') { const P = this.host.game && this.host.game.pointer, d = P && P.down; if (d && !w.grab && !w.self && this.near(d, w.at, w.r) < 1.25) { w.grab = this.held = d.kept = true; d.mode = 'drag'; }      // a finger that lies there already holds as well
      const on = w.grab || w.self; w.k = clamp01(w.k + (on ? dt / (w.sec || 1.4) : -dt / ((w.sec || 1.4) * (w.keep ? 1e9 : 2.5)))); if (w.on) w.on(w.k, on); if (w.k >= 1) { if (d) d.kept = false; this._ok(); return; } }      // (and the finger may lead the way again)
    if (w.kind === 'go') { const k = w.walker, s = w.spot; if (!k.busy && this._rests()) k.go(w.to, { at: w.spot, face: w.face }); if (k.perch === w.to && !k.air && !k.gather && (!s || Math.hypot(k.l.x - s.x, k.l.z - s.z) < Math.max(0.45, w.r * 0.6))) { this._ok(); return; } }
    if (w.kind === 'free' && w.test && w.test(dt)) { this._ok(); return; }
    if (w.kind === 'drag' && w.self) { if (!w.st) { w.st = 0; w.a = where(w.from, new Vector3()); if (w.lift) w.lift(); } w.st = Math.min(1, w.st + dt / (w.slow || 1.1)); const e = w.st * w.st * (3 - 2 * w.st), b = where(w.to, new Vector3()); if (!w.live) w.live = new Vector3(); w.live.lerpVectors(w.a, b, e); w.live.y += Math.sin(Math.PI * e) * (w.arc === undefined ? 0.35 : w.arc); if (w.on) w.on(w.live, 'move'); if (w.st >= 1) { if (w.drop) w.drop(true); this._ok(); return; } }
    if (this.auto) this._selfPlay(w, dt);
  }
  // "watch the story": after a moment's pause the paw does it
  _selfPlay(w, dt) {
    this.autoT += dt; const wait = w.pause === undefined ? 1.15 : w.pause; if (this.story && this.story.reading && this.story.reading() && !w.eager) { this.autoT = Math.min(this.autoT, wait * 0.6); return; } if (this.autoT < wait) return;
    if (w.kind === 'tap') { this.autoT = wait - 0.55; this.act(true); } else if (w.kind === 'hold' || w.kind === 'drag') w.self = true; else if (w.kind === 'go') { if (!w.walker.busy) w.walker.go(w.to, { at: w.spot, face: w.face }); } else if (w.kind === 'free' && w.auto) w.auto(dt);
  }
}
export { Vector3, ABORT };
