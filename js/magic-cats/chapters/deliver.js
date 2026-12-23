// Magic cats — the heart of the story: a cat hands a tale to a child. The bundle floats from its mouth into the child's hands, the
// cloth falls open, and the tale rises over the roof as a chalk-light drawing that stays in the sky.

import { Vector3 } from '../../vendor/three.min.js';
import { Chalk } from '../world/fx.js';
import { lerp, ease, clamp01 } from '../util.js';

// o: {cat, win (from sets/street.js), bundle, tale, size, shot: false → leave the camera alone, sky: where the drawing goes, quick: shorter}
export async function deliver(ch, o) {
  const { cat, win, bundle, tale } = o, d = win.doll, A = new Vector3(), B = new Vector3(), M = new Vector3(), H = new Vector3(), a = ch.audio, q = o.quick ? 0.55 : 1, pan = clamp01((ch.cam.project(win.mid).x) / ch.cam.vw) * 1.4 - 0.7;
  if (o.shot !== false) ch.cam.move({ at: win.shot, w: o.w || 5.0, h: o.h || 2.9, pitch: 0.1, yaw: win.side * -0.16, fov: 30 }, 1.3 * q);
  cat.look = d.headAt(new Vector3()); d.look = null; const look = () => cat.anchor('nose', new Vector3()).applyMatrix4(cat.group.matrixWorld); d.look = look(); d.mood = 'wonder'; d.arms.L = d.arms.R = 'reach'; a.sfx.mrrp(cat.kind === 'kitten', pan);
  await ch.wait(0.95 * q);
  // from mouth to hands
  bundle.group.getWorldPosition(A); ch.scene.attach(bundle.group); bundle.group.rotation.set(0, 0, 0); const held = cat.carrying; if (held) cat.carrying = null; a.sfx.shimmer(pan);
  await ch.tween(0.95 * (o.quick ? 0.75 : 1), (k) => { d.hand('L', B); d.hand('R', H); B.add(H).multiplyScalar(0.5); B.y += bundle.r * 1.7; B.z += 0.1; M.lerpVectors(A, B, k); M.y += Math.sin(Math.PI * k) * 0.34; bundle.group.position.copy(M); d.arms.L = d.arms.R = k > 0.5 ? 'hold' : 'reach'; }, ease.inOutSine);
  let holding = true; ch.tickers(() => { if (!holding) return; d.hand('L', B); d.hand('R', H); bundle.group.position.copy(B.add(H).multiplyScalar(0.5)); bundle.group.position.y += bundle.r * 1.7; bundle.group.position.z += 0.08; });
  d.mood = 'happy'; cat.happy = 1; cat.act('blink'); a.sfx.purr(1.6); await ch.wait(0.55 * q);
  // it opens
  a.sfx.paper(pan); ch.tween(0.9, (k) => { bundle.open = k; }); bundle.group.getWorldPosition(A); ch.fx.burst('stars', A, 1.3); a.sfx.bell(pan); await ch.wait(0.3 * q);
  const size = o.size || 1.15, at = o.sky ? o.sky.clone() : win.roof.clone().add(new Vector3(0, size + 0.25, 0)), start = A.clone().add(new Vector3(0, 0.4, 0.2)), c = new Chalk(tale.art, { size: 0.3, width: 0.034, at: start, face: ch.cam.cam, glow: 0.9 }); ch.add(c); c.draw(o.quick ? 1.5 : 2.3); win.done = true;
  if (o.shot !== false) ch.cam.move({ at: new Vector3().lerpVectors(win.shot, at, 0.55), w: 6.6, h: Math.max(4.6, at.y - win.shot.y + 3.0), pitch: 0.0, yaw: win.side * -0.12, fov: 32 }, o.quick ? 1.5 : 2.4);
  d.look = at; cat.look = at; d.cheer(); a.sfx.chalk(1.6, pan); a.sfx.rise(pan); const tip = new Vector3(); let on = true; ch.tickers(() => { if (on && c.k < 1 && Math.random() < 0.7) { c.tip(tip); ch.fx.one({ at: tip, kind: 'dot', color: '#ffe9b0', glow: 1, size: 0.05, spread: 0.3, life: 0.8 }); } });
  await ch.tween(o.quick ? 1.6 : 2.5, (k) => { c.group.position.lerpVectors(start, at, k); c.group.scale.setScalar(lerp(0.3, size, k)); }, ease.inOutCubic); on = false;
  if (ch.host.game) ch.host.game.keep(tale.id); if (ch.onTale) ch.onTale(tale, c); await ch.wait(0.9 * q);
  holding = false; ch.tween(0.7, (k) => { bundle.warm = 1 - k; bundle.group.scale.setScalar(1 - 0.98 * k); }).then(() => bundle.dispose()).catch(() => {}); d.arms.L = d.arms.R = 'cheek'; d.mood = 'happy'; d.look = null; cat.look = null; ch.tween(2.5, (k) => { cat.happy = 1 - k; }).catch(() => {});
  return c;
}
