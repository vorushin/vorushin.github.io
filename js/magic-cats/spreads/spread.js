// Magic cats — a spread of the reading page: one paragraph of the book acted out on the stage while it is read. The page tells
// it which beat the reader has reached; the spread answers with a camera shot and a little scene.
//
//   class Moonmilk extends Spread {
//     async build() { … }               the world, as it is before the first beat
//     shots() { return [ … ] }          one camera shot per beat (engine/director.js); asked again when the window changes shape
//     settle(i) { … }                   puts everything at once into the state in which beat i BEGINS (no waiting, no history)
//     async act(i, $) { … }             plays beat i. Use $.wait, $.tween, $.until, $.spawn, $.ticker: when the reader goes on (or
//                                       back), whatever is still running is dropped and settle(next) is called
//   }
//
// So a reader may go slowly, rush, or scroll back, and the picture always fits the words. Reading forward at an ordinary
// pace, the end of act(i) should look the same as settle(i + 1), so that nothing jumps.

import { Show, ABORT } from '../engine/show.js';
import { Sparks, Chalk } from '../world/fx.js';
import { Bundle } from '../actors/bundle.js';

export class Spread extends Show {
  constructor(host) { super(host); this.fx = this.add(new Sparks(this.tier.name === 'low' ? 160 : 320)); this.i = -1; this.$ = null; this.cam.farBlur = 0.8; this.cam.parallax = 0.07; }
  get beats() { return this.shots().length; }
  samples() { return [new Chalk([[[-1, 0], [1, 0.4]]], { size: 0.5, face: this.cam.cam }), new Bundle({ r: 0.1 })]; }      // (show.js: warm)
  shots() { return [{}]; }
  settle() {}
  async act() {}
  async open() { await this.build(); this.settle(0); this.cam.cut(this.shots()[0]); this.cam.update(0, null, null); await this.warm(); this.i = -1; }
  resize(w, h) { super.resize(w, h); if (this.built && this.i >= 0) { this.cam.cut(this.shots()[Math.min(this.i, this.beats - 1)]); } }
  // the reader has reached beat i
  enter(i, quick) {
    i = Math.max(0, Math.min(this.beats - 1, i)); if (i === this.i) return; const from = this.i; if (this.$) this.$.end(); this.i = i; this.settle(i); const S = this.shots();      // (in this order: a shot may ask where things are)
    if (quick || Math.abs(i - from) > 2) this.cam.cut(S[i]); else this.cam.move(S[i], S[i].sec || 2.2); const $ = this.$ = this.scope(); this.act(i, $).catch((e) => { if (e !== ABORT) console.error(e); });
  }
}
