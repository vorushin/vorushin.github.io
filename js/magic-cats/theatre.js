// Magic cats — the stage behind the reading page. The scroll position directs the play: which chapter is on (it changes while a painting
// covers the window, like scenery behind a curtain) and which beat of it the reader has reached. It also turns the pages by itself
// ("Read it to me") and sings. Loaded by book.js, and only where there is something to draw it with.

import { Stage, TIERS } from './engine/stage.js';
import { setStill } from './engine/shade.js';
import { AudioEngine } from './audio.js';
import { Cat } from './actors/cat.js';
import { Vector3 } from './engine/show.js';
import { clamp, clamp01, lerp, smooth, rng } from './util.js';

const root = document.documentElement, $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
const NAMES = ['town', 'candle', 'treetops', 'kitten', 'moonmilk', 'library', 'noticing', 'towers', 'clouds', 'garden', 'town'];
const SONG = { town: 'title', candle: 'candle', treetops: 'treetops', kitten: 'kitten', moonmilk: 'moonmilk', library: 'library', noticing: 'noticing', towers: 'towers', clouds: 'clouds', garden: 'garden' };
const AMB = { town: 'night', candle: 'room', treetops: 'night', kitten: 'night', moonmilk: 'night', library: 'day', noticing: 'dusk', towers: 'water', clouds: 'sky', garden: 'dream' };

class Theatre {
  constructor(canvas, audio) { this.canvas = canvas; this.audio = audio; this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; setStill(this.reduced); this.stage = new Stage(canvas, { tier: TIERS[q.get('tier')], debug: q.has('debug') }); Cat.quality(this.stage.tier); this.stage.onTier = (t) => { Cat.quality(t); for (const s of this.kept.values()) s.sky.resize(t); }; this.kept = new Map(); this.cur = null; this.name = ''; this.want = ''; this.busy = false; this.veil = $('mb-veil'); this.size(); }
  size() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (w === this.w && Math.abs(h - this.h) < 2) return; this.w = w; this.h = h; this.stage.resize(w, h, window.devicePixelRatio); for (const s of this.kept.values()) s.resize(w, h); }
  // side: where the words are
  safe(show, side) { const up = this.h > this.w, S = show.cam.safe; Object.assign(S, side === 'hero' ? (up ? { l: 0.02, r: 0.02, t: 0.36, b: 0.24 } : { l: 0.43, r: 0.0, t: 0.05, b: 0.05 }) : side === 'end' ? { l: 0.02, r: 0.02, t: up ? 0.24 : 0.3, b: 0.05 } : up ? { l: 0.02, r: 0.02, t: 0.07, b: 0.46 } : side === 'l' ? { l: 0.43, r: 0.03, t: 0.07, b: 0.05 } : { l: 0.02, r: 0.46, t: 0.07, b: 0.05 }); }
  async go(name, beat, side) {
    this.beat = beat; this.side = side; if (this.want === name) { const s = this.cur; if (s && !this.busy) { if (s.side !== side) { s.side = side; this.safe(s, side); } s.enter(beat); } return; } this.want = name; this.busy = true;
    let s = this.kept.get(name); if (!s) {
      this.veil.classList.remove('mb-up'); if (name !== 'town') this.veil.classList.remove('mb-first'); let mod; try { mod = await import('./spreads/' + name + '.js'); } catch (e) { console.error(e); this.busy = false; return; } if (this.want !== name) return; await new Promise((r) => setTimeout(r, 20)); if (this.want !== name) return;
      s = new mod.default({ stage: this.stage, audio: this.audio, story: null, reduced: this.reduced }); s.side = side; s.resize(this.w, this.h); this.safe(s, side); try { await s.open(); } catch (e) { console.error(e); this.busy = false; return; } s.built = true; this.kept.set(name, s); while (this.kept.size > (this.stage.tier.name === 'low' ? 1 : 2)) { const k = [...this.kept.keys()].find((x) => x !== name && x !== this.want); if (!k) break; const o = this.kept.get(k); this.kept.delete(k); if (o !== s) o.dispose(); }
    }
    if (this.want !== name) return; this.cur = s; this.name = name; this.busy = false; s.side = this.side; this.safe(s, this.side); s.i = -1; s.enter(this.beat, true); s.update(1 / 60); s.draw(); this.veil.classList.add('mb-up'); if (!this.firstAt) { this.firstAt = performance.now(); setTimeout(() => this.veil.classList.remove('mb-first'), 1500); } if (this.onShow) this.onShow(name);
  }
  tick(dt) { if (this.cur && !this.busy) { const n = Math.max(1, Math.ceil(dt / 0.034)); for (let i = 0; i < n; i++) this.cur.update(dt / n); } }
  draw() { if (this.cur && !this.busy) this.cur.draw(); }
}

export class Page {
  constructor(story) { this.story = story;
    this.audio = new AudioEngine({ enabled: false }); this.theatre = new Theatre($('mb-canvas'), this.audio); this.theatre.onShow = (n) => this.song(n); this.ch = [...document.querySelectorAll('.mb-ch')]; this.night = $('mb-nightfall'); this.end = $('mb-end'); this.after = document.querySelector('.mb-after'); this.lamps = [...document.querySelectorAll('.mb-lamps a')]; this.at = -1; this.beat = -1; this.last = 0; this.manualOn = false; this.y0 = 0; this.reader = new Reader(this); this.singing = false;
    document.querySelectorAll('.mb-strip').forEach((s, i) => { const r = rng(i * 17 + 3), P = [], j = () => (r() * 4).toFixed(1); for (let k = 0; k <= 7; k++) P.push((k / 7 * 100).toFixed(1) + '% ' + j() + 'px'); P.push('calc(100% - ' + j() + 'px) 50%'); for (let k = 7; k >= 0; k--) P.push((k / 7 * 100).toFixed(1) + '% calc(100% - ' + j() + 'px)'); P.push(j() + 'px 50%'); s.style.setProperty('--cut', 'polygon(' + P.join(',') + ')'); s.style.setProperty('--tilt', ((r() - 0.5) * 1.5).toFixed(2) + 'deg'); });
    this.measure(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.keepPlace(() => this.measure())); window.addEventListener('resize', () => { clearTimeout(this._rs); this._rs = setTimeout(() => this.keepPlace(() => { this.theatre.size(); this.measure(); }), 120); });
    document.addEventListener('visibilitychange', () => { this.last = 0; if (document.hidden) this.audio.suspend(); else if (this.singing) this.audio.resume(); }); setInterval(() => { if (!document.hidden) this.audio.pump(); }, 60);
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.nx = e.clientX / window.innerWidth * 2 - 1; this.ny = 1 - e.clientY / window.innerHeight * 2; } }, { passive: true });
    document.addEventListener('click', (e) => { if (!e.target.closest('a, button, .mb-after')) this.sparkle(e.clientX, e.clientY); });
    window.addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); this.reader.stop(); this.step(e.key === 'ArrowRight' ? 1 : -1); } });
    const m = $('mb-music'); m.hidden = false; m.addEventListener('click', () => this.sing(!this.singing)); for (const id of ['mb-read', 'mb-read2']) { const b = $(id); b.hidden = false; b.addEventListener('click', () => { if (this.reader.on) this.reader.stop(); else this.reader.start(); }); }
    this.frame = this.frame.bind(this); requestAnimationFrame(this.frame);
  }
  // where everything is, in page coordinates
  measure() {
    const sy = window.scrollY, box = (e) => { const r = e.getBoundingClientRect(); return { top: r.top + sy, h: r.height, mid: r.top + sy + r.height / 2 }; }; this.vh = window.innerHeight; this.up = this.theatre.h > this.theatre.w; this.line = this.up ? 0.75 : 0.5;
    this.map = this.ch.map((c, i) => { const p = c.querySelector('.mb-words > p[lang="' + root.getAttribute('data-lang') + '"]'); return { el: c, side: i % 2 ? 'l' : 'r', cur: box(c.querySelector('.mb-curtain')), sheet: c.querySelector('.mb-sheet'), beats: [...p.querySelectorAll('.mb-beat')].map((b) => Object.assign(box(b), { el: b, strip: b.firstElementChild })) }; }); this.nightBox = box(this.night); this.afterBox = box(this.after); this.stops = this.map.flatMap((m, c) => [{ c: c + 1, i: -1, y: m.cur.top + (m.cur.h - this.vh) * 0.2 }].concat(m.beats.map((b, i) => ({ c: c + 1, i, y: b.mid - this.line * this.vh, text: b.strip.textContent })))); this.stops.unshift({ c: 0, i: 0, y: 0 }); this.stops.push({ c: 10, i: 0, y: this.nightBox.top + this.nightBox.h - this.vh * 0.1 }); this.dirty = true;
  }
  // the page changed shape or language: the reader stays at the same beat
  keepPlace(f) { const c = this.at, i = this.beat; f(); if (c > 0 && c < 10 && this.map[c - 1]) { const b = this.map[c - 1].beats[Math.min(i, this.map[c - 1].beats.length - 1)]; if (b && i >= 0 && window.scrollY > this.map[c - 1].cur.top + this.vh * 0.6) window.scrollTo({ top: b.mid - this.line * this.vh, behavior: 'instant' }); } }
  look() {
    const y = window.scrollY, vh = this.vh; if (y === this.y0 && !this.dirty) return; const dy = y - this.y0; this.y0 = y; this.dirty = false; const N = this.map; let c = 0; for (let k = 0; k < N.length; k++) if (N[k].cur.top - y <= 1) c = k + 1; if (this.nightBox.top + this.nightBox.h * 0.3 - y <= 0) c = 10;
    let i = 0; if (c > 0 && c < 10) { const B = N[c - 1].beats, l = y + (this.line + 0.14) * vh; for (let k = 0; k < B.length; k++) if (B[k].mid <= l) i = k; for (let k = 0; k < B.length; k++) { const s = B[k].strip, p = (B[k].mid - y) / vh, on = k === i ? 1 : 0; if (s._on !== on) { s._on = on; s.style.setProperty('--on', on); } if (this.up) { const a = smooth(clamp01((p - 0.5) / 0.1)); if (s._a !== a) { s._a = a; s.style.setProperty('--a', a.toFixed(2)); } } } }
    // the painting opens: it rests for a moment, then the holes grow until nothing of it is left
    for (let k = 0; k < N.length; k++) { const m = N[k], u = (y - m.cur.top) / Math.max(1, m.cur.h - vh), o = this.theatre.reduced ? 0 : clamp01((u - 0.34) / 0.5); if (m.o === o) continue; m.o = o; const s = m.sheet; s.classList.toggle('mb-open', o > 0 && o < 1); s.classList.toggle('mb-gone', o >= 1); s.style.setProperty('--k', (o * o * (1.6 - 0.6 * o)).toFixed(4)); s.style.setProperty('--s', Math.min(1, o * 7).toFixed(3)); }
    if (c === 10) i = 1; if (c !== this.at || i !== this.beat) { const ch = c !== this.at; this.at = c; this.beat = i; this.theatre.go(NAMES[c], i, c === 0 ? 'hero' : c === 10 ? 'end' : N[c - 1].side); if (ch) { this.lamps.forEach((l, k) => { l.className = k + 1 === c ? 'mb-on' : k + 1 < c ? 'mb-was' : ''; }); if (c > 0 && c < 9) import('./spreads/' + NAMES[c + 1] + '.js').catch(() => {}); } }
    this.covered = y >= this.afterBox.top || (c > 0 && c < 10 && N[c - 1].cur.top - y <= 0 && N[c - 1].cur.top + N[c - 1].cur.h - y >= vh && !N[c - 1].o); const cl = root.classList; cl.toggle('mb-plainly', c === 0 || c === 10 || y >= this.afterBox.top - vh * 0.5); if (dy > 4 && c > 0 && !this.reader.on) cl.add('mb-away'); else if (dy < -4 || y < 80) cl.remove('mb-away');
  }
  frame(now) { requestAnimationFrame(this.frame); if (document.hidden || this.manualOn) { this.last = 0; return; } const ms = this.last ? now - this.last : 16.7; this.last = now; this.look(); this.step1(Math.min(0.1, ms / 1000)); if (!this.covered) { this.theatre.draw(); this.theatre.stage.pace(ms); } }
  step1(dt) { const s = this.theatre.cur; if (s) { s.cam.look.tx = this.nx || 0; s.cam.look.ty = this.ny || 0; } if (!this.covered || this.manualOn) this.theatre.tick(dt); this.reader.tick(dt); }
  sparkle(x, y) { const s = this.theatre.cur; if (!s || this.covered) return; const c = s.cam, v = new Vector3(x / this.theatre.w * 2 - 1, 1 - y / this.theatre.h * 2, 0.5).unproject(c.cam).sub(c.cam.position).normalize().multiplyScalar(c.cur.dist * 0.72).add(c.cam.position); s.fx.emit({ at: v, n: 9, kind: 'star', color: ['#ffe9a8', '#ffd05a', '#ffffff'], glow: 1.4, size: 0.012 * c.cur.dist, spread: 0.1 * c.cur.dist, vy: 0.06 * c.cur.dist, grav: -0.08 * c.cur.dist, life: 1.1 }); this.audio.sfx.twinkle(); }
  step(d) { const y = window.scrollY, S = this.stops.filter((s) => s.i >= 0 || s.c === 0); let k = 0; S.forEach((s, i) => { if (s.y <= y + 8) k = i; }); const t = S[clamp(k + d, 0, S.length - 1)]; this.reader.glide(t.y, 0.9); }
  sing(on) { this.singing = on; if (on) { this.audio.unlock(); this.audio.setEnabled(true); this.song(this.theatre.name); } else this.audio.setEnabled(false); $('mb-music').setAttribute('aria-pressed', on ? 'true' : 'false'); }
  song(n) { if (!this.singing || !n) return; this.audio.play(this.at === 10 ? 'lullaby' : SONG[n]); this.audio.ambience(AMB[n]); this.audio.setIntensity(0.62); }
}

// ── the page turns by itself: the voice of the device reads if there is one, otherwise every beat gets the time it takes ──
class Reader {
  constructor(p) { this.p = p; this.story = p.story; this.on = false; this.g = null; const stop = (e) => { if (this.on && !(e.target.closest && e.target.closest('#mb-read, #mb-read2, #mb-music'))) this.stop(); }; for (const ev of ['wheel', 'touchstart', 'mousedown']) window.addEventListener(ev, stop, { passive: true }); window.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Escape', 'Home', 'End'].indexOf(e.key) >= 0) stop(e); }); }
  start() { const p = this.p, y = window.scrollY; this.on = true; p.singing || p.sing(true); const story = this.story; story.voiceOn = true; story.prime(); story.onSpeak = (v) => p.audio.duck(v); let k = 0; p.stops.forEach((s, i) => { if (s.y <= y + 20) k = i; }); this.k = k; this.left = 0.3; this.mark(); root.classList.remove('mb-away'); }
  stop() { if (!this.on) return; this.on = false; this.g = null; this.story.hush(); this.mark(); }
  mark() { $('mb-read').setAttribute('aria-pressed', this.on ? 'true' : 'false'); }
  glide(y, sec) { this.g = { a: window.scrollY, b: Math.max(0, y), t: 0, d: this.p.theatre.reduced ? 0.01 : sec }; }
  tick(dt) {
    if (this.g) { const g = this.g; g.t += dt; const u = clamp01(g.t / g.d), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; window.scrollTo({ top: lerp(g.a, g.b, e), behavior: 'instant' }); if (u >= 1) this.g = null; if (this.on) return; }
    const story = this.story; if (!this.on) return; if (story.speaking || this.p.theatre.busy) return; this.left -= dt; if (this.left > 0) return; const S = this.p.stops; if (this.k >= S.length - 1) { this.stop(); return; } const s = S[++this.k], far = Math.abs(s.y - window.scrollY); this.glide(s.y, clamp(far / this.p.vh * 1.1, 1.1, 2.6)); this.left = s.i < 0 ? 4.2 : s.text ? Math.max(3.2, 1.4 + s.text.split(/\s+/).length * 0.36) : 2; if (s.text) { const t = s.text, k = this.k; if (story.canSpeak()) { this.left = 1.1; setTimeout(() => { if (this.on && this.k === k) story.speak(t); }, 900); } }
  }
}

// ── for the test scripts ──
export function hooks(page) {
  const ch = new MessageChannel(); let res; ch.port1.onmessage = () => { const r = res; r(); }; const flush = () => new Promise((r) => { res = r; ch.port2.postMessage(0); });
  window.__mb = { page, manual(on) { page.manualOn = on !== false; root.classList.toggle('mb-manual', page.manualOn); }, async run(sec) { for (let t = 0; t < sec; t += 1 / 30) { page.look(); page.step1(1 / 30); await flush(); } }, async to(c, i, sec) { const m = page.map[c - 1], y = c === 0 ? 0 : c === 10 ? page.nightBox.top + page.nightBox.h * (i ? 1.02 : 0.95) : i < 0 ? m.cur.top + (m.cur.h - page.vh) * (i === -1 ? 0.2 : -i / 100) : m.beats[i].mid - page.line * page.vh; window.scrollTo({ top: y, behavior: 'instant' }); page.dirty = true; page.look(); for (let k = 0; k < 900 && (page.theatre.busy || page.theatre.name !== NAMES[c]); k++) await new Promise((r) => setTimeout(r, 10)); await window.__mb.run(sec === undefined ? 3 : sec); page.theatre.draw(); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, state() { return { at: page.at, beat: page.beat, name: page.theatre.name, busy: page.theatre.busy, covered: page.covered, y: window.scrollY, h: document.documentElement.scrollHeight, calls: page.theatre.stage.gl.info.render.calls, tris: page.theatre.stage.gl.info.render.triangles }; } }; }
