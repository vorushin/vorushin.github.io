// Magic cats — the game's shell: boot, the loop, going from chapter to chapter (Inese's paintings are the curtains), the few
// buttons, hints, saving, and "watch the story". Chapters live in ./chapters/ and are loaded when they are needed.

import { Stage, TIERS } from './engine/stage.js';
import { setStill } from './engine/shade.js';
import { Pointer } from './engine/pointer.js';
import { AudioEngine } from './audio.js';
import { Story, UI, LANGS, CURTAINS } from './story.js';
import { Cat } from './actors/cat.js';
import { taleForTonight, TALES } from './tales.js';
import { Vector3, where } from './chapters/chapter.js';
import { clamp } from './util.js';

export const CHAPTERS = ['title', 'candle', 'treetops', 'kitten', 'moonmilk', 'library', 'noticing', 'towers', 'clouds', 'garden'];
const KEY = 'magic-cats-play-v3', $ = (id) => document.getElementById(id);

class Game {
  constructor() {
    this.q = new URLSearchParams(location.search); const mq = this.mq = window.matchMedia('(prefers-reduced-motion: reduce)'); this.reduced = mq.matches; this.save = this.load();
    const t = this.q.get('tier'); this.stage = new Stage($('mc-canvas'), { tier: TIERS[t], debug: this.q.has('debug') }); Cat.quality(this.stage.tier); setStill(this.reduced);
    this.stage.onTier = (tier) => { Cat.quality(tier); if (this.show) this.show.sky.resize(tier); };
    this.audio = new AudioEngine({ enabled: this.save.sound });
    this.story = new Story(JSON.parse($('mc-story').textContent), { caption: $('mc-caption'), paper: $('mc-paper'), text: $('mc-text'), hint: $('mc-hint') });
    this.story.voiceOn = !!this.save.voice; this.story.fast = this.q.has('fast'); this.story.onSpeak = (on) => this.audio.duck(on && this.save.sound); this.story.onShow = () => this.audio.sfx.paper(); this.story.maxPaper = () => Math.max(64, window.innerHeight * (window.innerHeight > window.innerWidth ? 0.26 : 0.32));
    this.show = null; this.index = -1; this.auto = false; this.busy = false; this.last = 0; this.speed = Number(this.q.get('speed')) || 1; this.manualOn = false; this.touch = window.matchMedia('(pointer: coarse)').matches; this.lazy = 0; this.token = 0; this.acc = 0;
    this._frame = this.frame.bind(this);
  }
  load() {
    const d = { v: 3, reached: 1, done: [], tales: [], sound: true, voice: false, tree: null, moves: 0 };
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'), o = JSON.parse(localStorage.getItem('magic-cats-play-v2') || 'null'); if (s && s.v === 3) Object.assign(d, s); else if (o) { d.sound = o.sound !== false; d.voice = !!o.voice; } } catch (e) {}
    d.reached = clamp(Math.round(Number(d.reached)) || 1, 1, 9); d.done = Array.isArray(d.done) ? d.done.map((x) => x === true).slice(0, 10) : []; d.tales = Array.isArray(d.tales) ? d.tales.filter((x) => TALES.some((q) => q.id === x)) : []; d.sound = d.sound !== false; d.voice = !!d.voice; if (d.tree && (typeof d.tree !== 'object' || JSON.stringify(d.tree).length > 60000)) d.tree = null; d.moves = Number(d.moves) || 0; return d;
  }
  persist() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch (e) {} }
  // a tale is delivered: it stays in the sky over the title
  keep(id) { if (this.save.tales.indexOf(id) < 0) { this.save.tales.push(id); this.persist(); } }

  boot() {
    document.body.classList.add('mc-ready'); this.resize(); window.addEventListener('resize', () => this.resize());
    const onM = (e) => { this.reduced = e.matches; setStill(e.matches); if (this.show) { this.show.reduced = this.show.cam.still = e.matches; } }; if (this.mq.addEventListener) this.mq.addEventListener('change', onM);
    this.pointer = new Pointer($('mc-canvas'), {
      any: () => this.stir(true), press: (p) => { this.stir(true); return this.live() && this.show.press ? this.show.press(p) : null; }, drag: (p, dx, dy, ph) => { if (this.live() && this.show.drag) this.show.drag(p, dx, dy, ph); }, lift: (p) => { if (this.live() && this.show.lift) this.show.lift(p); },
      tap: (p) => { this.ripple(p); if (this.live() && this.show.tap) this.show.tap(p); }, act: (d) => { if (!this.live()) return; if (d && !this.show.want) this.story.skip(); if (this.show.act) this.show.act(d); }, escape: () => { if (this.index > 0) this.go(0); }
    });
    this.pointer.anchor = () => { const w = this.show && this.show.walker; if (!w || w.frozen) return null; const p = this.show.cam.project(w.cat ? w.cat.pos : w.pos); p.y -= 18; return p; };
    for (const ev of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(ev, () => { this.audio.unlock(); this.story.prime(); }, { passive: true });
    document.addEventListener('pointermove', () => this.stir(false), { passive: true });
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; if (document.hidden) { this.audio.suspend(); this.story.hush(); } else { this.last = 0; this.audio.resume(); if (this.index > 0) this.awake(true); } });
    setInterval(() => { if (!this.hidden) this.audio.pump(); }, 60);
    this.initHud(); this.setLang(document.documentElement.getAttribute('data-lang') || 'en', true);
    const s = this.q.get('scene'), n = CHAPTERS.indexOf(s), k = Math.round(Number(s)); if (this.q.has('watch') && s) this.setAuto(true); if (this.q.has('watch')) document.body.classList.add('mc-prefer-watch');
    this.go(s === null ? 0 : n >= 0 ? n : Number.isFinite(k) ? clamp(k, 0, 9) : 0, { first: true }); requestAnimationFrame(this._frame);
  }
  live() { return !!this.show && !this.busy; }
  resize() { const w = window.innerWidth, h = window.innerHeight; this.stage.resize(w, h, window.devicePixelRatio); if (this.show) { this.show.resize(w, h); this.frameSafe(); } this.story.refit(); }
  // how much of the screen the chrome covers: the camera keeps its subject clear of it
  frameSafe() {
    if (!this.show) return; const w = window.innerWidth, h = window.innerHeight, up = h > w, S = this.show.cam.safe, title = this.index === 0; S.l = S.r = up ? 0.02 : 0.03; S.t = title ? (up ? 0.36 : 0.05) : Math.min(0.14, 64 / h); S.b = title ? (up ? 0.16 : 0.12) : up ? Math.min(0.27, 215 / h) : Math.min(0.32, 168 / h); if (title && !up) { S.l = 0.36; S.r = 0.0; S.t = 0.04; S.b = 0.17; }
  }

  // ── from chapter to chapter ──
  async go(i, o) {
    o = o || {}; const tok = ++this.token; this.busy = true; if (this.auto && i === 0) this.setAuto(false); this.story.clear(); this.pointer.steering = true; document.body.classList.toggle('mc-playing', i > 0);
    $('mc-end').hidden = true; $('mc-title').hidden = true; const cur = $('mc-curtain'), t0 = performance.now(); this.curtain(i, true, o.first && i === 0);
    if (this.show && !o.first) await this.sleep(650); if (tok !== this.token) return; this.audio.stopLoops();
    if (this.show) { const s = this.show; this.show = null; s.dispose(); }
    let mod; try { mod = await import('./chapters/' + CHAPTERS[i] + '.js'); } catch (e) { console.error(e); if (i > 0 && !this.lost) { this.lost = true; this.go(0); } else this.fail(); return; } this.lost = false; if (tok !== this.token) return;
    await this.sleep(30); this.index = i; let show; try { show = new mod.default(this.host(), i); this.show = show; show.resize(window.innerWidth, window.innerHeight); this.frameSafe(); await show.build(); if (tok === this.token) await show.warm(); } catch (e) { if (tok !== this.token) return; console.error(e); this.fail(); return; }      // (whoever has left meanwhile does not need to know)
    if (tok !== this.token) { return; }
    for (let k = 0; k < 3; k++) show.update(1 / 60); show.draw(); if (!this.manualOn) await this.sleep(60); show.draw();
    this.marks(); if (i > 0) { this.save.reached = Math.max(this.save.reached, i); this.persist(); this.awake(true); }
    const min = o.first && i === 0 ? 0 : i === 0 ? 700 : this.q.has('fast') ? 50 : 2300; while (performance.now() - t0 < min && !this.skip && tok === this.token) await this.sleep(40); this.skip = false; if (tok !== this.token) return;
    this.busy = false; this.curtain(i, false); if (i === 0) this.titleUp(); this.lazy = 0;
    show.spawn(async () => { await show.run(); show.finished = true; if (this.show === show && i > 0) await this.done(i, show); });
  }
  host() { const g = this; return { stage: this.stage, audio: this.audio, story: this.story, game: this, get auto() { return g.auto; }, get touch() { return g.touch || g.pointer.used === 'touch'; }, reduced: this.reduced, save: this.save, onScriptError: () => {} }; }
  async done(i) { this.save.done[i] = true; this.persist(); this.marks(); if (i < 9) { this.save.reached = Math.max(this.save.reached, i + 1); this.persist(); this.go(i + 1); } else this.finale(); }
  sleep(ms) { return new Promise((r) => setTimeout(r, this.manualOn ? 0 : ms)); }
  fail() { $('mc-fail').hidden = false; $('mc-curtain').classList.remove('mc-down'); }
  curtain(i, down, plain) {
    const c = $('mc-curtain'); if (down) { const img = CURTAINS[i]; c.classList.toggle('mc-plain', !img || !!plain); if (img) { const p = $('mc-curtain-art'); p.style.backgroundImage = 'url(/img/magic-cats/' + img + ')'; c.setAttribute('data-ch', i); } $('mc-curtain-name').textContent = i ? this.story.t(UI.scenes[i]) : ''; $('mc-night').hidden = !(i > 1) || this.auto; $('mc-curtain-dots').querySelectorAll('i').forEach((d, k) => { d.className = k + 1 === i ? 'mc-on' : this.save.done[k + 1] ? 'mc-was' : ''; }); }
    c.classList.toggle('mc-down', down); if (!down && c.classList.contains('mc-first')) setTimeout(() => c.classList.remove('mc-first'), 1500); if (down && i > 0) this.audio.sfx.paper(); if (!down && i > 0) this.audio.sfx.whoosh(0.5);
  }
  titleUp() { const t = $('mc-title'); t.hidden = false; const a = this.save.done.some(Boolean) || this.save.reached > 1; $('mc-begin').classList.toggle('mc-again', a); $('mc-resume').hidden = !(a && this.save.reached > 1); document.body.classList.toggle('mc-been', a); const n = taleForTonight(); $('mc-tonight-title').textContent = this.story.t(n.title); this.audio.play('title'); this.audio.ambience('night'); }
  finale() { const t = taleForTonight(); this.keep(t.id); $('mc-end-tale').textContent = this.story.t(t.title); $('mc-end-first').textContent = this.story.t(t.first); $('mc-end').hidden = false; this.still = 0; this.awake(false); this.story.clear(); const b = $('mc-again'); if (b) b.focus({ preventScroll: true }); this.setAuto(false); }

  // ── the loop ──
  frame(now) {
    requestAnimationFrame(this._frame); if (this.hidden || this.manualOn) { this.last = 0; return; } const ms = this.last ? now - this.last : 16.7; this.last = now; if (this.last && !this.busy) this.stage.pace(ms);
    this.tick(Math.min(0.1, ms / 1000) * this.speed); if (this.show && (!this.busy || $('mc-curtain').classList.contains('mc-plain'))) this.show.draw();
  }
  tick(dt) {
    const s = this.show; if (!s || (this.busy && !this.manualOn && !this.show.cam.shot)) return; const n = Math.max(1, Math.ceil(dt / 0.034)); if (!this.busy) { const st = this.pointer.update(dt); if (s.steer) { if (st) { this.takeOver(); this.stir(false); } if (st || this._st) s.steer(this.pointer.steer.x, this.pointer.steer.y); this._st = st; } }
    s.cam.look.tx = this.pointer.used === 'mouse' ? this.pointer.pos.nx : 0; s.cam.look.ty = this.pointer.used === 'mouse' ? this.pointer.pos.ny : 0;
    for (let i = 0; i < n; i++) if (!s.dead) s.update(dt / n); this.hints(dt); this.lazy += dt; if (this.lazy > 4 && this.index > 0) document.body.classList.add('mc-quiet'); this.still = (this.still || 0) + dt; if (!this.dozing && !this.manualOn && this.index > 0 && this.still > (this.auto ? 1500 : $('mc-end').hidden ? 300 : 150)) this.doze(true);
  }
  stir(hand) { this.lazy = 0; this.still = 0; document.body.classList.remove('mc-quiet'); if (this.dozing) this.doze(false); if (hand) { this.takeOver(); } }
  // nobody has touched anything for a long while, so somebody has probably fallen asleep: the light goes down, the music with it, and
  // the screen may go to sleep too. Any touch brings everything back.
  doze(on) {
    if (!!this.dozing === on) return; this.dozing = on; document.body.classList.toggle('mc-doze', on); clearTimeout(this._dz); const a = this.audio;
    if (on) { this._was = { song: a.songName, amb: a._ambName, k: a.intensity }; a.stopMusic(16); this.story.hush(); this._dz = setTimeout(() => { if (this.dozing) a.ambience('none'); }, 12000); this.awake(false); }
    else { const w = this._was; if (w && w.song) a.play(w.song, { intensity: w.k }); if (w && w.amb && w.amb !== 'none') a.ambience(w.amb); if (this.index > 0) this.awake(true); }
  }
  takeOver() { if (this.auto) this.setAuto(false); }

  // ── the paw that shows what can be done ──
  hints(dt) {
    const s = this.show, w = s && s.want, paw = $('mc-paw'); let on = false;
    if (w && !this.busy && w.text) { if (this._hinted !== w) { this._hinted = w; } const late = s.idleT > (w.after === undefined ? 0.9 : w.after); this.story.hint(late || this.auto ? w.text : null); } else if (this._hinted !== null) { this._hinted = null; this.story.hint(null); }
    if (w && !this.busy && w.quiet !== true) { const p = s.spot(this._pv || (this._pv = new Vector3())); if (p && (s.idleT > (w.paw === undefined ? 2.4 : w.paw) || this.auto) && !w.grab) { const q = s.cam.project(p); { on = true; const { x, y } = s.edge(q); paw.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; paw.className = 'mc-paw mc-on mc-do-' + w.kind; if (w.kind === 'drag' && w.to) { const e = s.cam.project(where(w.to, this._pw || (this._pw = new Vector3()))); paw.style.setProperty('--dx', (e.x - q.x).toFixed(0) + 'px'); paw.style.setProperty('--dy', (e.y - q.y).toFixed(0) + 'px'); } } } }
    if (!on && paw.classList.contains('mc-on')) paw.classList.remove('mc-on');
  }
  ripple(p) { const r = document.createElement('i'); r.className = 'mc-ripple'; r.style.left = p.x + 'px'; r.style.top = p.y + 'px'; $('mc-stage').appendChild(r); setTimeout(() => r.remove(), 700); }

  // ── buttons ──
  initHud() {
    const on = (id, f) => $(id).addEventListener('click', f); on('mc-home', () => this.go(0)); on('mc-begin', () => this.go(1)); on('mc-resume', () => this.go(this.save.reached)); on('mc-watch', () => { this.setAuto(true); this.go(this.save.reached > 1 && !this.save.done[9] ? this.save.reached : 1); }); on('mc-auto', () => { const v = !this.auto; this.setAuto(v); }); on('mc-again', () => { $('mc-end').hidden = true; this.go(0); }); on('mc-night', () => { this.token++; this.go(0); });
    on('mc-paper', (e) => { this.stir(true); if (!this.live()) return; if (this.show.want) this.show.tap({ x: e.clientX, y: e.clientY, touch: this.touch }); else this.story.skip(); }); on('mc-curtain', (e) => { if (!e.target.closest('button')) this.skip = true; });
    on('mc-sound', () => { this.save.sound = !this.save.sound; this.persist(); this.audio.setEnabled(this.save.sound); this.marks(); }); on('mc-speak', () => { this.save.voice = !this.save.voice; this.persist(); this.story.setVoice(this.save.voice, true); this.marks(); });
    const f = $('mc-full'), root = document.documentElement, can = root.requestFullscreen || root.webkitRequestFullscreen; if (can && document.fullscreenEnabled !== false && !/iPhone/.test(navigator.userAgent)) { f.hidden = false; on('mc-full', () => { if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const p = can.call(root); if (p && p.catch) p.catch(() => {}); } }); }
    document.querySelectorAll('[data-set-lang]').forEach((b) => b.addEventListener('click', () => this.setLang(b.getAttribute('data-set-lang')))); if (this.story.synth) { const v = () => { $('mc-speak').hidden = !this.story.canSpeak(); }; v(); if (this.story.synth.addEventListener) this.story.synth.addEventListener('voiceschanged', v); }
    const ul = $('mc-lamps'); for (let i = 1; i <= 9; i++) { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span class="mc-lamp-l"></span><span class="mc-lamp-t"></span>'; b.addEventListener('click', () => this.go(i)); li.appendChild(b); ul.appendChild(li); }
  }
  setAuto(on) { this.auto = !!on; this.story.readK = on ? 1.12 : 1; document.body.classList.toggle('mc-watching', this.auto); this.marks(); }
  setLang(l, first) {
    if (LANGS.indexOf(l) < 0) l = 'en'; const r = document.documentElement; r.setAttribute('data-lang', l); r.setAttribute('lang', l); this.story.setLang(l); if (!first) { try { localStorage.setItem('magic-cats-lang', l); } catch (e) {} }
    document.querySelectorAll('[data-set-lang]').forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-set-lang') === l ? 'true' : 'false')); const t = this.story.data.title; if (t && t[l]) document.title = t[l]; if (this.show && this.show.onLang) this.show.onLang(l); this.marks(); if (this.index === 0) $('mc-tonight-title').textContent = this.story.t(taleForTonight().title); $('mc-speak').hidden = !this.story.canSpeak();
  }
  marks() {
    const s = this.story, lab = (id, o) => { const e = $(id), t = s.t(o); e.setAttribute('aria-label', t); e.title = t; }; lab('mc-home', UI.home); lab('mc-sound', UI.sound); lab('mc-speak', UI.speak); lab('mc-full', UI.full); lab('mc-back', UI.book); lab('mc-auto', this.auto ? UI.autoOn : UI.autoOff);
    $('mc-sound').setAttribute('aria-pressed', this.save.sound ? 'true' : 'false'); $('mc-speak').setAttribute('aria-pressed', this.save.voice ? 'true' : 'false'); $('mc-auto').setAttribute('aria-pressed', this.auto ? 'true' : 'false'); $('mc-home').hidden = this.index < 1; $('mc-back').hidden = this.index > 0; $('mc-auto').hidden = this.index < 1;
    $('mc-lamps').querySelectorAll('button').forEach((b, i) => { const n = i + 1, d = !!this.save.done[n]; b.className = (d ? 'mc-done' : '') + (n === this.save.reached ? ' mc-next' : ''); const name = s.t(UI.scenes[n]); b.lastChild.textContent = name; b.setAttribute('aria-label', n + '. ' + name); });
    if (this.index > 0 && $('mc-curtain').classList.contains('mc-down')) $('mc-curtain-name').textContent = s.t(UI.scenes[this.index]);
  }
  async awake(on) { try { if (on && 'wakeLock' in navigator && !this.lock) { this.lock = await navigator.wakeLock.request('screen'); this.lock.addEventListener('release', () => { this.lock = null; }); } else if (!on && this.lock) { this.lock.release(); this.lock = null; } } catch (e) { this.lock = null; } }
}

// ── for the test scripts: a clock that only moves when told to ──
function hooks(g) {
  const ch = new MessageChannel(); let res = null; ch.port1.onmessage = () => { const r = res; res = null; r(); }; const flush = () => new Promise((r) => { res = r; ch.port2.postMessage(0); });
  window.__mc = {
    game: g, get show() { return g.show; }, manual(on) { g.manualOn = on !== false; document.body.classList.toggle('mc-manual', g.manualOn); }, draw() { if (g.show) { g.show.cam.update(0, g.stage, g.show.sky); g.show.draw(); } return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); },
    // play sec seconds in steps of dt; each(show) may return true to stop early
    async run(sec, o) { o = o || {}; const dt = o.dt || 1 / 30; let t = 0; for (; t < sec; t += dt) { g.tick(dt); await flush(); if (o.each && o.each(g.show, t)) break; } return t; },
    async ready(i) { for (let k = 0; k < 2000; k++) { if (g.index === i && !g.busy) return true; await new Promise((r) => setTimeout(r, 10)); } return false; },
    state() { const s = g.show, w = s && s.want; return { index: g.index, busy: g.busy, beat: s ? s.cur : -1, t: s ? +s.t.toFixed(2) : 0, want: w ? w.kind : null, text: w && w.text ? w.text.en : null, end: !$('mc-end').hidden, caption: g.story.caption(), tier: g.stage.tier.name, scale: g.stage.scale }; }
  };
}

const ok = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })();
if (ok) { const g = new Game(); hooks(g); if (/[?&]manual/.test(location.search)) window.__mc.manual(true); g.boot(); } else { document.body.classList.add('mc-ready'); $('mc-fail').hidden = false; }
