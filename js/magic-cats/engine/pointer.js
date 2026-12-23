// Magic cats — hands: touch, mouse, keys and gamepad, turned into three things a scene understands:
//   steer {x, y}   a direction being held (−1 … 1, y up on the screen): arrow keys, WASD, a stick — or a finger resting on the
//                  screen, which steers towards itself (the scene says where its hero is with `anchor`)
//   tap(p)         a short touch · drag(p, dx, dy, phase)  a moving one · press(p) / lift(p)  any touch at all
//   act()          space, enter, the A button
// A finger that rests (a thumb holding the phone) never blocks another: the newest finger counts.

import { clamp, clamp01 } from '../util.js';

const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1] };

export class Pointer {
  constructor(el, h) {
    this.el = el; this.h = h || {}; this.down = null; this.keys = new Set(); this.steer = { x: 0, y: 0 }; this.pos = { x: 0, y: 0, nx: 0, ny: 0 }; this.anchor = null; this.steering = true; this.hold = 0; this.used = 'mouse'; this.pts = new Map(); this.lastKey = 0;
    const at = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId, t: performance.now(), touch: e.pointerType !== 'mouse' }; };
    const start = (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; const p = at(e); if (e.cancelable) e.preventDefault(); this.used = p.touch ? 'touch' : 'mouse'; if (this.down) { const q = this.down; if (q.mode === 'drag' && q.kept) return; this._up(q, true); } try { el.setPointerCapture(e.pointerId); } catch (x) {} this.down = { id: p.id, x: p.x, y: p.y, x0: p.x, y0: p.y, t0: p.t, mode: '', moved: 0, touch: p.touch }; this._pos(p); this.hold = 0; if (this.h.press) { const r = this.h.press(this.down); if (r === 'drag') { this.down.mode = 'drag'; this.down.kept = true; } } };
    const move = (e) => { const p = at(e); if (!this.down || this.down.id !== p.id) { if (!this.down) this._pos(p); return; } const d = this.down, dx = p.x - d.x, dy = p.y - d.y; d.moved = Math.max(d.moved, Math.hypot(p.x - d.x0, p.y - d.y0)); d.x = p.x; d.y = p.y; this._pos(p); if (!d.mode && d.moved > 10) d.mode = 'drag'; if (this.h.drag && (d.mode === 'drag')) this.h.drag(d, dx, dy, 'move'); };
    const end = (e) => { if (!this.down || this.down.id !== e.pointerId) return; const p = at(e); this.down.x = p.x; this.down.y = p.y; this._up(this.down, e.type === 'pointercancel'); };
    el.addEventListener('pointerdown', start); el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const tag = (e.target && e.target.tagName) || '', ctl = tag === 'BUTTON' || tag === 'A' || tag === 'INPUT'; if (KEYS[e.code]) { if (this.h.any) this.h.any(); this.keys.add(e.code); this.used = 'keys'; this.lastKey = performance.now(); e.preventDefault(); return; } if (e.repeat) return; if ((e.code === 'Space' || e.code === 'Enter') && !ctl) { this.used = 'keys'; if (this.h.any) this.h.any(); this.spaceDown = true; if (this.h.act) this.h.act(true); e.preventDefault(); } else if (e.code === 'Escape' && this.h.escape) this.h.escape(); });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if ((e.code === 'Space' || e.code === 'Enter') && this.spaceDown) { this.spaceDown = false; if (this.h.act) this.h.act(false); } }); window.addEventListener('blur', () => { this.keys.clear(); if (this.down) this._up(this.down, true); });
  }
  _pos(p) { const r = this.el.getBoundingClientRect(); this.pos.x = p.x; this.pos.y = p.y; this.pos.nx = clamp(p.x / Math.max(1, r.width) * 2 - 1, -1, 1); this.pos.ny = clamp(1 - p.y / Math.max(1, r.height) * 2, -1, 1); }
  _up(d, cancelled) { this.down = null; const dt = performance.now() - d.t0; d.dt = dt; if (this.h.lift) this.h.lift(d, cancelled); if (d.mode === 'drag' && this.h.drag) this.h.drag(d, 0, 0, cancelled ? 'cancel' : 'end'); if (!cancelled && dt < 340 && d.moved < 14 && this.h.tap) this.h.tap(d); }
  update(dt) {
    let x = 0, y = 0; for (const k of this.keys) { x += KEYS[k][0]; y += KEYS[k][1]; }
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of pads) if (g && g.connected) { const ax = g.axes[0] || 0, ay = -(g.axes[1] || 0); if (Math.hypot(ax, ay) > 0.25) { x += ax; y += ay; this.used = 'pad'; if (this.h.any) this.h.any(); } const b = g.buttons, on = !!(b[0] && b[0].pressed); if (b[14] && b[14].pressed) x -= 1; if (b[15] && b[15].pressed) x += 1; if (b[12] && b[12].pressed) y += 1; if (b[13] && b[13].pressed) y -= 1; if (on !== !!this._pa) { this._pa = on; if (this.h.act) this.h.act(on); if (on && this.h.any) this.h.any(); } }
    if (this.down) { this.hold += dt; if (this.steering && this.anchor && !this.down.kept && (this.hold > 0.16 || this.down.mode === 'drag')) { const a = this.anchor(); if (a) { const dx = this.down.x - a.x, dy = a.y - this.down.y, l = Math.hypot(dx, dy); if (l > 26) { const m = clamp01((l - 20) / 90); x += dx / l * m; y += dy / l * m; } } } }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.steer.x = x; this.steer.y = y; return l > 0.1;
  }
}
