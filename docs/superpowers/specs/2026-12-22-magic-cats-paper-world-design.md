# Magic Cats: the paper world (pass 5)

Roman, 2026-12-22: "1. Update the translations (original is Russian). 2. Make the book much more visual and
magical. 3. Completely revamp the game. … don't ask me, act." No questions were asked; every decision
below is mine and can be changed.

## The idea

Inese's drawings stand up. The story takes place in a **handmade miniature world in real 3D**: houses folded
from painted card with lantern light behind the windows, trees of cut-paper leaves, a chalk moon, and cats of
soft felt that really run, leap and curl up. The reading page and the game are two ways into the same world:

- **the book** acts out every sentence as you reach it (62 beats), with her paintings as the curtains between chapters;
- **the game** lets you be the cat: run along the treetops, carry the glowing bundles, hand them in at the windows.

One motif ties everything together, and it is Inese's: in her pictures the smoke of a chimney draws a ship and the
steam of a teapot draws a fish. So **a tale is light**. Wrapped, it is a glowing bundle; delivered, it rises over the
roof as a chalk-light drawing and stays in the sky. The sky over the title fills with the tales you have delivered.

## Approaches considered

1. *Polish the 2D canvas game again.* Four passes have been there; more of the same. Rejected.
2. *A literal pop-up book, everything flat paper.* Charming, but a flat cat cannot be loved the way a soft one can, and
   nothing can be walked on. Its material idea survives (card, cut edges, unfolding houses).
3. *A real-time 3D miniature world, shared by page and game.* **Chosen.** Costs: a vendored three.js (MIT, 160 kB
   gzipped, one file, still no build step) and WebGL2. Without WebGL2, without JS, in print and for reduced data the
   reading page stays what it is: her paintings and the text.

## Rules of the look

- Paper, card, felt, wool, chalk, wax crayon, lamplight. Cut edges are cream-white; lines are black marker, wobbly.
- Night is navy, never electric. Things keep their painted colours at night; blue lives in the shadows and the air.
- Every scene has one large light to look at (moon, candle, window, bundle) and small ones answering it.
- Shallow focus, as in a photograph of a small model. The hero is always sharp.
- Nothing is empty: every surface has a trace of the hand (grain, hatching, smudged yellow under a lit window).
- Everything answers a touch. Nothing can be lost, failed or broken.

## Structure

    js/vendor/three.min.js         tree-shaken three.js r188 (+ licence)
    js/magic-cats/engine/          stage (renderer, glow, focus, print), shade (light and paper), show (scene + clock + scripts),
                                   director (camera), pointer (touch, mouse, keys, pad)
    js/magic-cats/actors/          sculpt (volumes → skinned mesh), cat, doll (children, grown-ups), bird, bundle, walker (running and leaping)
    js/magic-cats/world/           kit (cutting, pens), sky (the hour), tree, house, ground, fx (sparks, chalk drawings, beams), props
    js/magic-cats/sets/            the eight places, shared by page and game
    js/magic-cats/chapters/        the game: one file per paragraph of the book
    js/magic-cats/spreads/         the page: how each paragraph is acted out, beat by beat
    js/magic-cats/play.js          the game's shell; book.js (languages, tonight's tale) and theatre.js (the stage) make the page;
                                   audio.js, story.js, util.js stay

## The game

One control everywhere: **press and hold, and the hero goes there; tap a thing, and the hero goes and does it.** Arrow
keys / WASD, space, and a gamepad do the same. No timers, no failing, no counters. "Watch the story" plays it by itself.

| chapter | you are | what you do |
| --- | --- | --- |
| 1 Evening | the light | light the candle, let the last tales out of the books, stroke the child to sleep; a cat lands on the sill |
| 2 The treetop road | Papa cat | learn to run and leap; at dawn stand on a sprout and purr: the tree grows under you; a house unfolds |
| 3 The kitten | Papa, then the kitten | show it the way; then be the kitten: one tiny tale, a bigger one, two, and at last the whole street alone |
| 4 Moon milk | the girl's hands and the moon | push the clouds aside, pour moonlight into saucers, bring them in before sunrise, let the kitten drink first |
| 5 The tree library | a blue bird | fly round the giant trees, rock hammocks, open bags of books, gather the flock, visit the readers for crumbs |
| 6 Learning to notice | a pair of eyes | look long enough and ordinary things show what they are; then sleep, and the lavender sea with the white calf |
| 7 The world of towers | the girl with the belt | ride the ropes from tower to tower above the sea |
| 8 The world of clouds | a cloud with a house | sail on the wind, rain on the meadows, move house when the cloud is used up |
| 9 The garden of tales | a cat on two legs | tend the trees, pick what is ripe, draw a tree of your own; carry its tale home, blow out the candle |

**A tale for tonight.** At the end the cats leave one tale on the windowsill: a chalk drawing, a title and a first
sentence, a different one every night. The rest is for whoever is putting the child to bed to make up, because that is
what the book is about ("and they learn to make up their own").

## The page

A fixed stage fills the window; the text is set over it on paper, one beat bright at a time. Each chapter opens
with Inese's painting, large, in which holes with a glowing edge then open onto the world behind it. Scrolling back plays back. All HTML text stays in the
document (search, print, screen readers, no JS), and the page still works without WebGL.

## Text

The Russian is the original and is not touched. English and German are translated anew from it: the voice of a father making
the story up at the bedside, simple words, nothing added. The `" || "` beats stay aligned (62; `_tools/magic_cats_check.rb`).

## Budgets

160 kB gz three.js; about 150 draw calls and 450 k triangles in a phone frame; three tiers of quality, chosen by device and
corrected by measured frame time; first picture under two seconds on a laptop. Everything is generated: no downloads of
models, sounds or textures.

## How it is checked

`window.__mc` steps a virtual clock, so a whole chapter can be played through by a script in seconds and any moment can be
photographed. Every chapter is played with real pointer input, with keys, and by itself, on desktop, phone and
landscape phone, in three languages; pictures are looked at, not only taken.
