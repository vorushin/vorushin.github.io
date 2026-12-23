# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Development Commands

```bash
bundle install              # Install Ruby dependencies
bundle exec jekyll serve    # Local dev server (http://localhost:4000)
bundle exec jekyll build    # Production build (output: _site/)
```

Requires Ruby 3.3+ and Bundler. CI uses `bundle exec jekyll build --baseurl ""` with `JEKYLL_ENV=production`.

## Architecture

Jekyll 4.3 blog hosted on GitHub Pages. Deploys automatically on push to `master` via `.github/workflows/jekyll.yml`.

### Bilingual Post System

- **English posts** (primary, shown on homepage `/index.html`): use `layout: post-en`, set `lang: en`
- **Russian posts** (legacy archive at `/ru/`): use `layout: post` (default via `_config.yml`)
- Templates filter by `lang` field: `site.posts | where: "lang", "en"`
- Date formats differ: English `%B %d, %Y`, Russian `%d.%m.%Y`
- Use `published: false` in front matter for drafts
- Use `hidden: true` to publish a post accessible via direct link but hidden from the homepage

### Post Front Matter

```yaml
# English post
---
layout: post-en
title: "Post Title"
lang: en
permalink: /blog/slug-here
---

# Russian post (lang/layout from defaults)
---
layout: post
title: "Заголовок"
permalink: /blog/123-slug
---
```

Use `<!--more-->` separator for homepage excerpts.

### Interactive Canvas Visualizations

`_includes/` contains self-contained HTML+JS+CSS canvas visualizations (e.g., `all-gather-ring.html`, `reduce-scatter-ring.html`, `all-to-all-ring.html`, `all-to-all-ring-balanced.html`). Each follows the same pattern:

- IIFE-scoped to avoid conflicts when multiple diagrams appear on one page
- 720x680 logical canvas with DPR=2 for retina
- Element IDs and CSS classes prefixed per diagram (e.g., `allGather`, `reduceScatter`, `allToAllBalanced`)
- Precomputed simulation states, then animated with `requestAnimationFrame`
- Link traffic split into CW/CCW arrays; pills show "A + B" format; headers show CW/CCW breakdown
- Finish stats Y positions must match Hop stats Y positions (both at `CY + 30 * S` and `CY + 50 * S`) to avoid visual jumps
- Play/Pause and Reset controls: buttons use `<span class="btn-icon">` + `<span class="btn-label">` structure; label hides on narrow viewports (<540px) leaving icon-only buttons
- Header text: op name in teal `#0d9488` (22px semibold), state text in warm gray `#78716c` (20px regular)

Include in posts via `{% include diagram-name.html %}`.

### Magic Cats: storybook and game

A trilingual (EN/DE/RU) bedtime story with two faces: a reading page at `/books/magic-cats` and a game at `/books/magic-cats/play`. Since pass 5 (2026-12-22) both take place in one **handmade paper world in real 3D** (three.js on WebGL2): Inese Mecinska's drawings, standing up. The idea and the rules of the look are in `docs/superpowers/specs/2026-12-22-magic-cats-paper-world-design.md`.

**Text.** `_data/magic_cats.yml`. The Russian is the author's original and is **never edited**; English and German are translations of it (made anew in pass 5) and may be improved. Paragraphs contain `" || "` markers that split them into 62 "beats", the same number in every language per paragraph (`ruby _tools/magic_cats_check.rb`). The self-corrections of the father ("точнее даже…") are an echo in the original: "Or rather…" / "Oder eigentlich…"; children and gardener cats use the same verb (придумывать / make up / sich ausdenken).

**Language**: `data-lang` on `<html>` + CSS hides other `[lang]` nodes (not the buttons `[data-set-lang]`); priority `?lang=` > `localStorage['magic-cats-lang']` > browser > `en`. Fonts: Alegreya and Alice, self-hosted (`css/magic-cats-fonts.css`).

**Image filenames in `img/magic-cats/` are a stable contract.** PNG paintings have `.webp` siblings (regenerate them together). `town.jpg` is a crop of the printed book's town spread.

**three.js** is vendored: `js/vendor/three.min.js` (r188, tree-shaken and minified with esbuild from a list of exports; licence next to it). No build step for the site. To add an export, rebuild it with `_tools/vendor_three.sh`.

**Layers** (`js/magic-cats/`; everything is generated in code, no models, textures or sounds are downloaded):

- `engine/` `stage.js` renderer and "darkroom" (HDR, glow and shallow focus from one blur pyramid, film curve, grain; three quality `TIERS`, corrected by `pace()` from real frame times) · `shade.js` the one lighting model for all solid things (`paper({...})` = Lambert with rewritten chunks: wrapped light, translucency, moonlit rim, paper grain, air that takes the sky's colour) and the shared uniforms `U` · `show.js` a scene with its own clock; scripts are async functions waiting on `wait / until / tween`; leaving a show abandons them (`ABORT`); `scope()` for scripts that can be dropped singly · `director.js` the camera: a shot says **what must be in the picture** (`{at, w, h, yaw, pitch, fov}`), `cut / move / follow`; `safe` is the part of the screen covered by words, and the lens is shifted so the subject sits in the middle of what is free · `pointer.js` touch, mouse, keys, gamepad.
- `world/` `kit.js` cutting (`sheet`, `cut`, `outline`), drawing (`Pen`: airbrush, crayon, wobbly marker), `tinted()` merges coloured parts into one mesh · `sky.js` the hour of the day (`SKIES`, `sky.set / to`), shadows, and a few real lamps handed to whoever needs them most (`sky.lamp()`) · `tree.js` (a cat can stand on any crown: `top(x, z)`; `hit()`, `grow`) · `house.js` (`light(i, k)`, `pop(k)` unfolds it) · `ground.js` (`Lawn`, `MEADOWS`, `horizon`) · `far.js` the rest of the town, instanced · `fx.js` (`Sparks`, `Fireflies`, `Chalk` drawings, `Beam`, `Smoke`, `Halo`) · `props.js` (lamps, bridges, lanterns, Inese's candle with crayon rings, saucers, pop-up books …).
- `actors/` `sculpt.js` turns a list of soft volumes on bones into one smooth skinned mesh (distance field + surface nets, at load) · `cat.js` anatomy, coats, fur shells and a fully procedural rig (`mode`, `speed`, `look`, `act()`, `anchor()`; faces +x) · `walker.js` `Road` / `Perch` / `Walker`: running and leaping, `drive`, `go`, `tail` · `doll.js` people (yarn hair, drawn faces, `ARMS`; faces +z) · `bundle.js` a tale in its white sheet, with its own lamp · `bird.js`, `calf.js`.
- `sets/` the places, each used by both faces: `street.js` (Inese's cover is its middle), and one per world.
- `chapters/` the game, one file per paragraph (`title` = 0), on `chapter.js`. `spreads/` the reading page, one file per paragraph (+ `town` for the first and last page), on `spread.js`.
- `tales.js` twenty chalk drawings with a title and a first sentence; a delivered tale becomes its drawing. `taleForTonight()` picks one per evening; the rest of that tale is left to whoever puts the child to bed.
- `audio.js` (generative lullaby engine, untouched in pass 5; `SONGS` are named like the chapters), `story.js` (caption strip, reading time on the show's clock, read-aloud voice, UI strings), `util.js`.

**The game** (`books/magic-cats-play.html`, `css/magic-cats-play.css`, shell `play.js`). One control: hold and the hero goes there, tap a thing and it happens; arrows / WASD, space, gamepad do the same. **Everything required goes through `this.ask({kind: 'tap' | 'hold' | 'drag' | 'go' | 'free', …})`**; the same request drives the paw on the screen, the space key, "watch the story" (`game.auto`, `_selfPlay`) and the tests. The paw points from the edge of the free part of the screen at things outside it, and a tap there counts. Captions never block for longer than reading takes (a tap on the paper or space goes on). Nothing can be lost. Save: `localStorage['magic-cats-play-v3']` (`reached`, `done`, `tales`, `tree`, `sound`, `voice`). Between chapters Inese's paintings are the curtain (`CURTAINS` in `story.js`). After five minutes without a touch (25 in "watch the story") the game dozes: light and music fade, the wake lock is released, any touch brings them back. URL: `?scene=<n|name>`, `?watch`, `?lang=`, `?tier=high|mid|low`, `?fast`, `?debug`.

**The reading page** (`books/magic-cats.html`, `_layouts/book.html`, `css/magic-cats.css`, `book.js`, `theatre.js`). The HTML is complete without the stage: paintings and text ("plain" mode: no graphics chip, no JS, saved data, `?plain`, print; `book.js` alone gives it its languages and tonight's tale). With the stage (`html.mb-live`, set in the head, which also preloads the modules of the first picture) `book.js` raises `theatre.js`: a fixed canvas lies behind everything, each beat is a strip of paper, and each painting is a full-screen curtain that opens in five growing holes (CSS masks driven by `--k`; the game's curtain does the same). `theatre.js` maps the scroll position to a chapter (it changes while its painting covers the window, `top <= 0`) and a beat (`spread.enter(i)`); two spreads are kept alive. A spread first puts the scene in place (`settle(i)`), then asks for the shot, so jumps in any direction work. "Read it to me" turns the pages by itself (device voice if there is one). The hand-measured living details on the paintings (`.mc-fx`) work in both modes.

**Rules learned the hard way**: faces want light from the front (`kd` in `SKIES`), the moon only gives the rim; windows where tales are delivered must be higher than the crowns in front of them; nobody stands inside anybody (`win.spot`, `win.small`); check every request on 390×844 and 844×390, where the target may lie outside the picture; an actor is ~25 draw calls unless its fixed parts are joined; phones: ≈ 150 draw calls, ≈ 450 k triangles. **A first visitor waits for every shader program**, so what differs from paper to paper goes into `paper()` as numbers (`uPap`, `uGra`), never as baked code; the key of a program is the fingerprint of its code. Until the stage is up, a picture of a few hundred bytes (data URI in the CSS, `.mb-first` / `.mc-first`, made by `posters.js`; remake it when the opening shot changes) shows the town out of focus. **Nothing may be drawn for the first time in the middle of the play**: building its shader stops the picture for 150–480 ms even on a fast Mac. `Show.warm()` therefore draws the whole scene once, tiny, behind the curtain; what a script makes only later belongs in `samples()`, and a scene that changes the number of lamps or shadows (every such change means other programs) is rehearsed with `warm([objects])`, see `chapters/garden.js`. A mesh that is only there for its shadow sits on layer 1, which only the lamps see. `Show.dispose()` frees geometry, textures (also those in a material's own uniforms) and the shadow map; textures the whole visit shares carry `userData.keep`. A script must never wait for something the player can cancel (`Walker.arrive()` ignores steering until it is there), and every `until()` has a time limit. A carried thing (`kind: 'drag'`) is judged by what the eye sees, not by distance in the world. A finger that rests on the goal, or steers towards it and gets nowhere, is helped (`_rests`, `_led` in `chapter.js`).

**Testing.** Everything runs on a virtual clock: `window.__mc.manual()`, `__mc.run(sec)`, `__mc.draw()`, `__mc.state()` in the game, `window.__mb.to(chapter, beat)` on the page (beat −1 = the painting). The local-only tools in `book_cats/tools/paper/` (README there) play a chapter in a few seconds and photograph every beat: `all.sh "1 2 3" desk|phone|land auto|hand|real|keys|chaos en|de|ru <tag>` (by itself, a pointer at the paw, a pointer only, keys only, a toddler), `spread.js <name> desk|phone`, `book.js`, `plain.js`; `hitch.js` / `hitchbook.js` list every slow frame, `leak.js` watches the graphics memory, `perf.js` measures in real time, `engines.js` opens the pages in WebKit and Firefox, `cold.js` imitates a true first visit (no shader cache), `look.js` takes the same moments with a fixed dice to compare the look before and after a change of the engine. Headless Chrome needs the real GPU (`--use-angle=metal`) and does not start inside the command sandbox. **Look at the pictures**; logic tests pass on ugly or hidden things.

### Styling

`css/main.css` — custom theme with CSS variables, dark mode support (`prefers-color-scheme: dark`), Bootstrap 5.3 for layout. Fonts: Iowan Old Style BT/Georgia (body serif), Space Grotesk (UI sans — navbar, footer, dates, TOC, diagram canvas text), Roboto Mono (code, diagram buttons). Space Grotesk and Roboto Mono loaded from Google Fonts. Diagram containers have `max-width: 600px` set in main.css.

### SEO & Metadata

- `jekyll-seo-tag` generates `<title>`, Open Graph, and Twitter Card meta tags
- `jekyll-sitemap` auto-generates `sitemap.xml`; `jekyll-last-modified-at` populates `<lastmod>` from git history
- `robots.txt` points to the sitemap
- Default `og:image` set to `/apple-touch-icon.png` via front matter defaults in `_config.yml`
- Favicons: `/img/favicon.ico`, `/favicon-32x32.png`, `/favicon-16x16.png`, `/apple-touch-icon.png`
- `404.html` provides a custom not-found page for GitHub Pages
- CI checkout uses `fetch-depth: 0` (full git history) so `jekyll-last-modified-at` can read commit dates
