# Portfolio — working notes for Claude

## Stack & dev workflow

The site is built with [Eleventy (11ty)](https://www.11ty.dev/) — a static-site generator. Source lives in `src/`, build output in `_site/` (gitignored), and Netlify runs `npm run build` on every deploy.

```bash
npm install         # one-time setup
npm run dev         # local dev server with hot reload (scene bundles in watch mode + eleventy --serve)
npm run build       # bundle the three.js scenes (scripts/build-scenes.mjs), then build to _site/
npm run check       # run the shared-CSS drift check (also runs in CI)
```

## Site map (source files)

- `src/index.njk` — homepage (hero, FYI note, photo-card intro `.hello` — the nav's About lands here, work deck, "What I do" `.skills` (a word wheel after a "creative toolkit for:" list Matthew liked: the h2 "What I do" with the things he does on a wheel beside it, turned by the page scroll through a pinned runway, a word per `--step` with a short hold on each; words curve back left and fade with distance; on phones the title sits above the wheel; reduced motion and no-JS get the title over a plain list. Edit the words in the `<ul>`. It replaced numbered accordion rows he found too wordy; no branding row: he doesn't do logos or identity work), "Work life" timeline `.tl` (parked with `hidden` since 19 Oct 2026: it ships switched off and only shows when flicked on in the panel), beyond, testimonials, lux-large-footer). The old About list (accordion job rows) was removed in #80: the timeline carries that now.
  - Work deck `.deck`: loops endlessly (each card picks the loop offset `--o` that suits the move about to happen, so cards leave and arrive from the right side; a jump of several cards riffles one at a time). On phones the front card is `min(74vw,330px)` with one card tucked behind each side and no arrows (drag and the bars). Matthew preferred the wider card with a tidier fan over a slimmer card (#69).
  - `.hello` on phones: `--pad` + 1rem gutters and 96px between the landed profile card and the lead (#87).
  - "Work life" `.tl`: the axis starts at 2007, with 2007–2015 squeezed (`--yr0` a year) so there's no empty desert. Going back, the years stop once 2007 reaches the left edge (sticky `.tl__inner`) and the needle walks the rest of the way, so the far end never leaves a blank screen. On screens wide enough to show every year (~2400px+), JS stretches `--yr` so the years fill the width and only the needle moves. The Ten London fan lists the ten studios from the CV (`.tl__card--list`, spread wider by `.tl__fan--wide`). Move the needle's parts with `--walk`, never a transform on `.tl__needle` itself: that makes it a layer and the axis paints over the pill. A sideways scroller on desktop; on phones (≤760px) it pins to the full screen (`.tl.is-pinned`, a tall runway with a sticky `.tl__pin`) and the page scroll travels back through the years. The staircase (#89, after four wrong turns): while the needle is inside a role that role sits in the top slot; going back, the top hands over where the *newer* role **starts** (its bar's left edge), as a ≤40px ramp plus the spring. Never key it to where a bar ends — `.tl__bar` has `min-width:max-content`, so a bar's right edge is its label's width (with the real fonts Yoppie "ends" in 2024). Holidays are rows but never take the top. Rows only ever climb; there's no hold, scale or glide, and rows that climb past the years are clipped at the axis (JS `clip-path`). The empty room under Ten London at the end is filled by pulling Beyond the screen up (`--tl-overlap`, a negative `margin-bottom` on `.tl.is-pinned`; the timeline is `z-index:3` so Beyond's fade-in doesn't grey the last row). While the pinned timeline holds the screen the nav stays hidden on scroll-up (`tlHoldsScreen` in the nav code), otherwise it shoves the whole thing down. Sideways swipes drive the same page scroll and coast on release. Don't shrink the pin to a "window of rows": the holidays take rows while sitting off-screen right, so a four-row window showed two roles (#87/#88, reverted).
- `src/cv.njk` — full CV / résumé (nav-cv variant, secret-footer)
- `src/jlr.html` — Jaguar Land Rover case study
- `src/lifecake.html` — Lifecake case study
- `src/collective.html` — The Collective case study
- `src/skatefarm.html` — The Skate Farm case study
- `src/reps.html` — Reps app side project case study
- `src/playground.njk` — **Playground** (`/playground.html`): animation ideas built to be looked at, not described. Not linked from the nav. A wall of work: the intro, then a tile per experiment (`.pg-tile`: a still, the number, title and a line under a hairline; two up on desktop, one on phones, widening past 1800 so an ultra-wide gets bigger tiles). The tiles come from the experiment pages' front matter, so the wall needs no editing. A tiny script sends the old one-page links (`#scroll-wall`, `#lights-on`) to the new pages. Each experiment is its own page so its assets and shader only load when it's opened.
  - Frame: `layouts/playground.njk` (extends base): the CV-style close button and theme toggle (`nav-cv.njk`, with `closeHref`/`closeLabel` sending experiments back to the wall), the `.pg-exp` head and `ruled` notes, the prev/next row (`.pg-pager`, with All experiments between) and the terms footer. Pages fill `styles`, `main` and `scripts`.
  - **Adding an experiment**: a page in `src/playground/` with `permalink: /playground/<slug>.html`, `tags: experiment`, `order`, `n` ("03"), `expTitle`, `blurb` (the tile's line), `still` (path without `.webp`) and `stillAlt`, plus its own pref flags. The tile and the prev/next links appear from that. The still is a 1600×1000 WebP q82 with an 800px `-sm` (or, for a dithered frame, `stillPixel: true` and the frame at its native 800×500, lossless, scaled up crisp on retina). Render it with Playwright, chrome and controls hidden. Asset paths on these pages are root-relative (`/assets/...`); so are the favicon and the panel script in the shared partials.
  - `src/playground/scroll-wall.njk` — **01 Scroll wall** (`.wall`, `prefWall`): a tall runway with a sticky full-screen stage; one scroll listener turns the page scroll into `--p` (0–1) and everything reads it. Eleven columns of Reps screens (rotations of one list, cloned by JS until tall enough) travel up at different speeds and are clipped by the stage, so an ultra-wide fills and a phone sees three. A hand rises in holding the CSS Pixel (the `@shared: phone` block from `layouts/case.njk`, with a `.phone__stack` of screens inside that hold then slide up; the panel's **Phone screens** group, `prefWall`, swaps the slide for a crossfade). The hand is two cut-out images either side of the phone, `assets/playground/hand-back.webp` and `hand-front.webp`, baked from the SVGs in `docs/playground/` (a runtime blur dropped frames in the trace; the baked front layer carries the thumb's shadow). It's drawn for now: a photo of Matthew's hand holding the Pixel, cut out, goes in the same two files (440×760 box, phone at x 120–320, y 30–486). Reduced motion gets one static screen. `html.is-wall` is set while the stage holds the screen so the chrome sits white on black in either theme.
  - `src/playground/home-alone.njk` — **02 Home Alone** (`/playground/home-alone.html`; called *Lights on* until 29 Nov 2026, when Matthew renamed it to match the Instagram Reel's cover; `netlify.toml` 301s `/playground/lights-on(.html)` and the wall's script forwards `#lights-on`. The scene code, the `scenes/lights-on/` folder and the built `/assets/playground/lights-on.js` keep the old name) (`.dusk`, `prefDither` and `prefDetail`): the Home Alone house in the snow in **three.js**, drawn small and dithered in one pass. The page keeps the markup, sliders, readout, notes and CSS; its script only toggles `html.is-dusk` and imports `/assets/playground/lights-on.js` (built, gitignored) when the stage is within 800px of the screen, then calls `mount(stage)`. No WebGL 2 (or the import fails) adds `.is-nogl`, which shows `.dusk__nogl`. Two vertical sliders: Light (blue dawn with the lights still on from the night, golden hour, white midday, then on to night; rooms light at random, then the warm strings come on left to right) and Colour (1-bit navy/cream up to full colour; the page opens in full colour; only brightness is dithered, colour laid back over it, or it breaks into RGB confetti). Panel groups: **Dither pattern** (Bayer or noise), **Window lights** (`outlined` rings every front window in bulbs; off by default), **Detail** (480 rows default, 340, 640). No lettering anywhere (van, car sign, shop bags); figures are costume and silhouette only. Screenshots in the cloud need SwiftShader (`--use-angle=swiftshader`); a 1280×736 night frame at 640×339 takes ~125–130 ms there (~90–100 ms before the look-around pass added the lamp pools, glints, rim, curtains and finer shrubs; the first three.js test took ~55 ms, the old SDF shader far more). Zoomed in, the same stage renders at 1280×678 and takes ~350 ms there (a dpr-3 phone at 3×: 585×1089, ~500 ms); a real GPU copes.
    - **Look around** (`scenes/kit/look.js`, `createLook`; Matthew asked to move the scene "very slightly" on his phone and for more detail when he zooms): a drag orbits the camera round its target, ±12° yaw and ±4° pitch, eased, coasting after a flick, staying where it's left; double tap / double click eases it all back. The stage is `touch-action: pan-y`: a finger that sets off up or down scrolls the page, one that sets off sideways orbits (decided over the first 8px). Two fingers (or ctrl + wheel, a Chrome/Firefox trackpad pinch, or Safari's gesture events) zoom the **camera** 1–3× towards the pinch: `camera.setViewOffset` takes a window of the full frame, so it's a real re-render, not bigger dots, and the stage's render rows go up with the zoom (`st.setZoom` in `renderer.js`: rows × zoom, capped at the device's pixels and ~1.1M dots) so the dither stays fine and the detail draws; the sun shadow map goes to 2048 past 1.6×. The sky shader takes the window (`uOff`, `uZ`) so the sun and moon stay put; bulb and glow sizes scale with it (glows read the projection's own y scale). Plain wheel still scrolls the page; the browser's own pinch never reaches the stage. The pointer/tilt lean shrinks with the zoom and holds still during a drag (`lean.hold`). Reduced motion: no easing or coasting. Keyboard users get the sliders only. A one-time hint pill (`.dusk__hint`, touch and mouse wordings by `pointer: coarse`) fades on first use and is remembered in `localStorage['lights-on:looked']`. Review scripts: `stage.__lightsOn.look({ yaw, pitch, zoom, cx, cy })` and `.view`.
    - **Detail for the zoom**: brick at 1024 with joint shading, a six-panel door with brass (no lettering), a leafy wreath with berries and a ribbon bow, carriage lanterns with corner posts and caps (`b.lantern` in `geo.js`, on the piers, lamp posts and porch), finer shrubs, curtains tied back in every lit sash, and the party guests as big shadows on the blinds (head in the top third; hats, buns, a raised glass). Figures are drawn at `FIGURE_SCALE` 1.1 and get a faint moonlit rim (`patch(m, { rim: true })`) and the lamps' pools (`POOLS` in `main.js`, `uPools` in the warm patch: warm light on the snow under each lamp and the porch, fading up anything standing in it). One bulb in twelve and every lamp halo is a four-pointed glint. By day the town takes an aerial haze by its distance up the hill (`patch(m, { haze: true })`), paler and cooler, so the house leads.
    - **Kit vs scene.** `scenes/kit/` is the engine every Christmas scene shares and knows nothing about this house: `renderer.js` (`createStage`: canvas sizing by rows, the half-float target, the dither post pass, pause off-screen, reduced motion draws on change only, re-sizes on the panel's prefs; `createLean`: pointer/tilt parallax), `shaders.js` (the post pass, copied line for line from the old `#dusk-fs`, the sky, the fairy-light Points with `twinkle()` and `bulbOn()`; bulb kinds are listed there), `sliders.js` (the Light/Colour sliders and readout; `set`, `ease(key, v, ms)` and `on(fn)` for code that drives them), `beats.js` (the story list under the stage, below), `turnaround.js` (`createTurnaround`: the turnaround sheets, below; review-only, never bundled), `cast-row.js` (an animated cast row, one shared WebGL context drawing a turntable tile per cast member; unused since the turnarounds replaced it on 29 Nov 2026, kept for a future scene, costs nothing as nothing imports it), `tod.js` (`lightKeys(N)`: sun/moon, key, ambient, horizon, sky, glass tint, falling snow for any Light value), `sky.js`, `bulbs.js`, `timeline.js` (`Route`, `Spline` with heading, `ramp`, `sst`), `geo.js` (a builder that bins static parts per material and merges them: `box`, `hipRoof`, `gableRoof` with an `aRoof` 0-eave to 1-ridge attribute, `lathe`, `prism`, `rod`…) and `tex.js` (brick, slate, clapboard, sash glass, fanlight, door, garage). `scenes/lights-on/` is this scene only: `main.js` (entry: builds, places the cast, sets the lights per frame, cameras `CAMS` P/R/W blended by the stage's shape), `materials.js` (the shader patches: warm spill, roof snow drifting along eaves and ridges, sash glass with the party guests, the town's windows; each patched material sets `customProgramCacheKey` or three hands it another material's program), `house.js`, `grounds.js` (the ground canvas with paving, ruts, contact shadows baked in, a specular map for the wet drive), `town.js` (near neighbours, the instanced town on `hill()`, the church at `CHURCH`, far trees), `trees.js` (trees and the treehouse), `story.js` (plus `BEATS`), `trees.js` (also `buildShrubs`, shared with the turnaround), `turnaround.js` (the turnaround sheets' subjects, below), `cast/`.
    - **Build step.** `npm run build` runs `scripts/build-scenes.mjs` (esbuild bundles every `scenes/<name>/main.js`, three tree-shaken, minified, to `src/assets/playground/<name>.js`) before Eleventy; `npm run dev` runs it in watch mode beside `eleventy --serve`. three and esbuild are devDependencies. The bundle is ~645 KB minified (~180 KB gzipped), almost all three.js.
    - **Story** (`story.js`, a pure function of Light and the clock, so it runs backwards and holds still): the door .00–.06 and .42–.48; Kevin out .015–.16 and back with a white bag in each hand .34–.455 (`KEVIN_ROUTE`); the neighbour walks out .07–.12 down his path and left along the gutter, shovels in front of the island (x 2.7, z 11.6, his bin at the kerb by the right inner pier: in shot on a phone too), home .455–.53; the pizza car .49–.67 in off the street, round the horseshoe to the steps, waits, round and away (`CAR_PATH`); the van slides in .675–.76 and parks at the kerb in front of the drive's left mouth (`VAN_AT` -7.4, 12.15) under the second street lamp (`STREET_LAMP` -3.3, 10.45, by the left inner pier), so a phone sees it and 16:9 has it up in the light rather than on the bottom edge; then the burglars get out (`MARV`/`HARRY` in `story.js`, routes in the van's own space, keyed `[N, distance]`): the cab doors open .765/.768, Marv climbs down crouched from the driver's door (the street side, facing the camera) .772–.786 and walks straight back down that side to the back by .84; Harry climbs down from the passenger's door on the hidden kerb side .776–.79, waits while it shuts (.796–.808), then goes round the nose (tight to the bumper so a phone keeps him) and down the street side after Marv, at the back .872; the driver's door shuts .792–.804; the rear doors swing open .842–.858; both turn to look up at the house by .884 and stand there (the walk phase is distance along the route, so a held slider holds the step); the party guests fade into five front windows (`aParty` on the glass) from .76. Every beat is in shot at the default framing on a phone, 4:5 and 16:9 (Kevin leaves a phone's frame on the left as he heads off down the street).
    - **Cast interface** (`scenes/lights-on/cast/*.js`, simple stand-ins for now; detailed ones drop in over them): each file imports only three and exports a `create…()` returning `{ object, update(state) }`, `object` a Group with its origin on the ground at the figure's centre, facing +z (house eave 6.45; Kevin ~1.3 tall, adults ~1.8). Figures get `{ walk: 0..1 phase or null, speed, t, night, props }`; vehicles get `{ lights: 0..1, wheels: distance }`, and the van also `doors: { driver, passenger, rear }` each 0 shut to 1 open (driver's door on the van's +x side, the passenger's on −x, both hinged on the front edge; the two rear doors hinge on their outer edges and open together, ~112°; the groups are on `object.userData.doors` as `driver`, `passenger`, `rearL`, `rearR`; a dark panel on the body shows through each opening). The burglars take `props.crouch` 0..1 (folded at hips and knees, head ducked) for climbing out of the cab. Files and exports: `kevin.js` `create()` (`props.bags`), `neighbour.js` `create()` (`props.shovel` phase) and optional `createBin()`, `burglars.js` `createTall()`/`createShort()`, `van.js` `createVan()` (after the owner's van sheets and the illustration: pale grey-blue late-70s full-size cargo van, blank sides, a lofted rounded roof, swage line, flared arches, steel wheels, chrome bumpers with guards, square grille and lamps, strut mirrors, rear doors with hinges, grime along the sills, a roof rack with a ladder, two pipe bundles and two duct fittings roped down; ~5k triangles), `pizza-car.js` `createPizzaCar()`. Keep all cast geometry in those files; `main.js` adds shadows, the warm patch (only to materials without their own `onBeforeCompile`), a contact blob, and lamp glows placed from the vehicle's bounding box.
    - **Under the stage** (Matthew, 29 Nov 2026: "cut down on a lot more of the copy. Just let the images sing"): the head is the title and one line; then, in order, *The day*, *Stills*, *Turnarounds*, three one-line *Notes* rows, the pager. No paragraphs anywhere. *The day*: a `ruled`-style list of seven beats, each row just the time and a bold line ("Morning / Kevin heads out."), each a real `<button data-beat>` (`aria-controls` the Light slider). A click eases the Light slider to the beat over 1.2 s (straight there with reduced motion) and scrolls the stage into view if under half of it is showing; the row the slider is in gets `aria-current="step"` and a dot, whoever moved the slider. The buttons ship `disabled` and read as plain rows until the scene is up. The beat values live in `story.js` `BEATS` (`at` mid-action, `to` where it hands over); the copy is on the page. *Stills*: eight frames from the scene through the day (morning Kevin, midday neighbour, sunset pizza car, dusk porch, the van, the party, night wide, night 1-bit), `assets/playground/home-alone/still-*.webp`, 540×675 dots, lossless, 2 across (1 on phones), lazy, `image-rendering: pixelated`. *Turnarounds*: one per subject, stacked, a name and nothing else: Kevin, the neighbour, the tall one, the short one, the van, the pizza car, the house. Each has the ChatGPT costume sheet it was built from on top (caption "ChatGPT reference"; `ref-*.webp` q82 + 800px `-sm`, srcset, lazy) and our model below ("three.js model"); the neighbour has no sheet. The ChatGPT sheets are AI images of the film's actors and logo. The character sheets go on whole, faces included: they were first cropped below the chin, and Matthew asked for the heads back (29 Nov 2026: "looks really weird how you've cut the characters' heads off"); only Kevin's "KEVIN / Character reference" heading and bullet list are painted out. Lettering still never goes on: the pizza car's signs and badges are painted blank, the van's grille badge swapped out, the house sheet's labels painted out. The model sheets (`turnaround-*.webp`, lossless at native dots: figures 960×320, the neighbour 960×268, the van 960×208, the car 960×194, the house 1152×214) show at the content width (≥1 CSS px a dot from 1280 up); on phones each sits at a dot per CSS pixel in a sideways scroller. *Notes*: Built with, Look around, No lettering, one short line each.
    - **Turnaround sheets** (`scenes/kit/turnaround.js` + `scenes/lights-on/turnaround.js`, rendered by `scripts/render-turnarounds.mjs`; the "character sheets" everyone posts with their 3D scenes): one subject four times in a row (front, three-quarter, side, back; the house, whose back wall is plain, gets front, three-quarter and both ends), one scale per sheet, feet or wheels on one line, an orthographic camera a few degrees above, a soft neutral key from the front left that stays put while the subject turns, a sky fill, a light ground shadow and a contact blob, all through the stage's dither pass at full colour minus the falling snow. The backdrop is a warm grey set just over one of the dither's levels, so it lies flat with a sparse speckle rather than a cross-hatch. `layout: 'cells'` spaces figures by even centres, `'gaps'` the van, car and house by even gaps; the neighbour's bin stands beside him without turning (`beside`). Re-render after a model changes: `NODE_PATH=$(npm root -g) node scripts/render-turnarounds.mjs [scene] [ids…]` (Playwright's Chromium through SwiftShader, a few seconds a sheet; lossless WebP via cwebp, else Pillow). Nothing on the site loads any of it: `build-scenes.mjs` only bundles `main.js`.
    - **Another Christmas scene**: make `scenes/<name>/main.js` exporting `mount(stage)` (copy lights-on's `mount`/`build` frame: `createStage`, `createSliders`, `lightKeys`, `createSky`, bulbs, a builder) returning `{ stage, sliders, dot }`, and `mountStory({ beats }, api)`, which calls the kit's `createBeats(list, api, BEATS)`. Give it its own house/grounds/story/cast files, a `BEATS` list in its story (`{ id, word, at, to }`, ids matching the page's `data-beat` rows) and a `turnaround.js` listing its `SHEETS` (copy lights-on's; `render-turnarounds.mjs <name>` renders them, add the page folder to its `PAGES` map). Add a page in `src/playground/` with the same `.dusk` markup, the day, stills and turnarounds blocks (copy home-alone's) and the loader script pointing at `/assets/playground/<name>.js`. The build picks the new folder up by itself; add the built file to `.gitignore`.

Case studies are still raw HTML — they get migrated to use layouts/partials in a follow-up PR.

## Shared partials & layout

- `src/_includes/layouts/base.njk` — doctype, `<head>`, `<body id="top">`, content slot. Used by index.njk and cv.njk.
- `src/_includes/partials/head-meta.njk` — meta tags, GA, fonts. Reads `title`, `description`, `canonical`, `ogImage`, etc. from page front-matter.
- `src/_includes/partials/nav.njk` — main nav. Links Work · About · CV, primary CTA **Contact** (jumps to the footer's `#contact`, where the email and LinkedIn are; on phones it leaves the bar and lives in the burger menu); the CV used to be the CTA. Theme toggle: a ringed sun/moon in the bar on desktop (the icon morphs through a half moon, `partials/theme-icon.njk`), a sliding sun/moon pill in the bar on phones after mzistudio.com (`.nav__theme--switch`; it replaced the "Dark theme" row in the burger menu). On phones the links collapse into a burger menu (full-screen list under the bar, `.nav__menu`, quiet 1.3rem/500 type: Matthew found the first 2.4rem/600 cut "shouty"); its and the toggle's CSS is the `@shared: nav-menu` block in `index.njk` and `layouts/case.njk`. Takes `navBrandHref` and `navLinkBase` for homepage's same-page anchors vs case studies' cross-page links.
- `src/_includes/partials/nav-cv.njk` — CV variant (close button + theme toggle).
- `src/_includes/partials/lux-large-footer.njk` — homepage big footer.
- `src/_includes/partials/secret-footer.njk` — the magic reveal footer (used on index + cv).
- `src/_includes/partials/terms-footer.njk` — small © + back-to-top row (used by case studies once migrated).

Pages set per-page CSS via `{% block pageStyles %}<style>...</style>{% endblock %}`. Page body lives in `{% block content %}...{% endblock %}`.

## Preference panel (review tool)

A draggable pill with Layout and Viewport toggles for reviewing pages at Mobile / Small laptop / 15-inch / HD and flicking between design variants. Full spec, setup and source: `docs/preference-panel.md`.

- Script: `src/assets/pref-panel.js`. Gate + config: `src/_includes/partials/pref-panel.njk`, included from `layouts/base.njk` so every page has it.
- Loads only on localhost / LAN / `*.netlify.app`, or on the live site after visiting with `?panel` (`?panel=off` forgets). Visitors never download it, so there's nothing to strip before going live.
- Layout groups write `data-pref-<group>` on `<html>`; add CSS against that. The homepage opts into the **Accent serif** group with `prefSerif: true` in its front matter (`html[data-pref-serif="fraunces"]` hook in `src/index.njk`). Delete the group once the serif is chosen.
- **About intro** group (`prefIntro: true`): "Card slides from hero" (default — the hero's centre profile card travels down half a screen on scroll and lands on the centred `.hello` copy) vs "Card beside copy" (the first take). Delete the group once one is picked.
- **Sections** button: every homepage section carries `data-pref-section="Label"`, so it can be switched off or dragged into a new order from the panel (saved per page, review-only). Don't delete or hide sections in the HTML to try a layout; use the panel. Tag new top-level sections the same way.
- Close with × or ⌥⇧P; same shortcut brings it back.

## Homepage sounds

All synthesised in one `sfx` helper in `src/index.njk` (Web Audio, filtered noise bursts; no files). Browsers only allow sound after a click or key press, so every call is silent until then. Each sound is tied to one thing — don't reuse one across sections, Matthew found that repetitive:

- `pop` — timeline fan opening (a soft, short paper puff; a longer rustle got repetitive hovering down the rows and a tonal bubble pop was "too much pop")
- `folder` — a case-study deck move (card-stock slide + tap)
- `fan` — the deck breathing out on the first hover over its cards (three quick rising flicks); plays again only after the pointer leaves the cards
- `lift` — a hero card lifting on hover / tap-to-pop (lighter, no tap)
- `pluck` / `thud` — a polaroid in the snake picked up / bumping the stage edge after a throw
- `detent` — the timeline needle: a notch per month as it passes (lower and woodier than the lens tick, throttled), a firmer double notch on a new year; silent on load/resize
- `roll` — the What I do wheel: a hollow tock as each word passes the line, either direction (throttled, and louder than the others so it carries on a phone speaker); silent on load/resize
- `tick` / `shutter` — the snake: a tick per word (throttled, both scroll directions), a shutter once per key phrase; silent on load/resize paints

## Scroll smoothness

Measure before and after any change meant to help it: an rAF frame-time trace over a scripted scroll (see the snake check in the wrap-up logs). `background-attachment:fixed` on `.page` is the known-good background; a fixed `::before` layer under a `clip-path` looked cheaper on a raster trace but dropped frames on the snake. The hero cards, deck, snake, profile-card slide and timeline all animate transforms only; keep it that way.

## Palette tokens and the dark theme

The palette is defined **once**, in `layouts/base.njk` `:root` (`--bg`, `--bg-rgb`, `--paper`, `--ink`, `--ink-2`, `--muted`, `--muted-strong`, `--line`, `--dot`, `--dot-soft`, `--glow`, `--paper-rgb`, `--bar`, `--bar-open`, `--dark`), with the night values under `:root[data-theme="dark"]`. Page CSS reads tokens and never repeats a value: `node scripts/check-tokens.js` (in `npm run check` and CI) fails on any palette literal outside base.njk. Translucent chrome uses `rgba(var(--bg-rgb), a)`. A colour that must stay the same in both themes (the black case-hero card, deck cards, hero polaroids, phone frames, the secret footer) is an *object* colour: use `--dark` or a literal and mark the line `/* fixed */` so the check skips it. Never pair `background:var(--ink)` with `color:#fff`: use `color:var(--bg)`, or it breaks when ink flips.

The theme is `html[data-theme]`, set before first paint by a script in base.njk's head (saved choice in `localStorage.theme`, else the system setting), and toggled by the sun/moon button in `partials/nav.njk` (and `nav-cv.njk`). `work-with-me.njk` opts out with `noTheme: true` (it has its own dark palette).

**Lesson (#97):** the palette was declared per page for the first weeks and a few chrome values were hardcoded, so the dark theme had to start with a tokenising pass. Tokenise the palette once in the base layout, with the check, on day one of any site.

## Type scale on laptops

The site is designed at 1920. Between 761px and 1599px wide every page drops the rem base to 93.75% (`html{font-size}` in `layouts/base.njk`) so copy, gaps and paddings come in ~6% together. On the homepage section titles use `--h2`, a step below the hero's `--h1`; `--h1` is in px so the rem nudge can't touch it. The case-study title token `--fs-h1` (also in `base.njk`) has a lighter rem share so it actually comes down on laptops (~101px at 1280, 144px at 1920). Check changes at 1280×800 with the panel's Small laptop preset.

## CV layout

Leave the CV's hero (four-up proof strip) and pill section headers as they are. A serif-ledger rework was tried and reverted in PR #71 — Matthew wants it classier but not that way. Any new direction gets mocked and approved before it's built.

## Wrap-up

Portfolio uses Claude memory; there is no wrap-up or open-threads file.

## Image pipeline

Whenever a new image is added to `src/assets/` (or a sub-folder), do all of this before wiring it into HTML — don't ask, just do it and include it in the same commit:

1. **Convert to WebP** with `cwebp -q 82` (installed at `/usr/local/bin/cwebp` on the Mac). Cloud containers don't have it: Pillow is the same libwebp — `Image.save(dst, "WEBP", quality=82, method=6)`. Big images get an 800px `-sm.webp` too, served to phones with `srcset`/`sizes` (the deck does this; #70).
2. **Rename** to descriptive, lowercase-kebab-case (e.g. `ChatGPT Image May 11.png` → `reps-thumb.webp`). Match the folder's naming convention.
3. **Write meaningful alt text** describing what's in the image, not the filename.
4. **Eager-load** (`loading="eager"`) when above the fold:
   - Anything inside the `src/index.njk` hero section
   - Homepage work-card thumbnails
   - The hero/cover image on a case-study detail page
   Use `loading="lazy"` only for clearly below-the-fold decorative imagery.
5. **Delete the original PNG/JPG** once the WebP is committed — don't double-carry bytes.

Why: image weight was hurting case-study load times. Goal is fast pages and a clean `src/assets/` directory.

## Copy tone

The voice across the site is direct and conversational — read the Skate Farm and Reps pages for the canonical tone. Rules of thumb:

- Short sentences. Fragments are fine.
- `<strong>` for the punch words, `<em>` (rendered in Fraunces italic) for asides and rhetorical lifts.
- **Keep `<em>` out of headings, titles and leads.** Section `h2`s, the `caseTitle` and the `caseLead` stay plain Inter — no Fraunces italic. `<em>` is for emphasis *inside body copy* and the coloured hero-card title (`case_hero`) only. (All existing case studies follow this; riverfox briefly didn't.)
- Anti-corporate: no "stakeholder alignment", "leveraging synergies", or strategy-deck phrasing.
- First person, honest, slightly self-deprecating where it fits.
- Lead with the thing, not the framing. ("A PDF lands in my inbox. Then the dance begins.")

## Layout tells to avoid

Matthew reads these as "AI generated layouts" (Reps, #92): a dark band with glassy bordered stat cards and serif-italic accents, a pill-and-arrow flow strip, and boxed big-number outcome cards. The quiet alternative is plain type between hairlines: the `ruled` / `ruled_row` shortcodes (facts, numbered steps with `"steps"`, big figures with `"big"`) inside a `case_body`, matching the reels' rules and the kester.work meta table. Prefer rules and type over boxes, pills and glass.

## Case-study template

All case-study pages follow the same shape — copy `skatefarm.html` or `reps.html` as the starting point. Sections, in order:

1. `<header class="case__head">` — title + lead + meta (Role / Timeline / Scope)
2. `<section class="case__hero">` — coloured/black card with a 2-up grid (headline + stats)
3. Repeated `<section class="case__body">` — `1fr 2fr` grid, h2 on the left, copy on the right
4. Optional `<section class="case__numbers">` for data-heavy pages (see Skate Farm)
5. `<section class="outcomes">` — three big numbers
6. `<section class="next">` — "Next project" CTA
7. `<footer class="terms-footer">` — small © + back-to-top row

**Reels (Reps, #92).** Phone and card carousels in the style of kester.work/work/streaks: `{% reel "label" %}…{% endreel %}` with `{% reel_phone src, alt, caption, bg %}` or `{% reel_card src, alt, caption %}` inside (`"cards"` as the reel's second arg, or `"shots"` for website screenshots in a hairline-bordered card). Styles and the drag-to-scroll JS live in `layouts/case.njk`. The phone is a Pixel 10 Pro XL drawn in CSS (frame, status bar with punch-hole camera, gesture bar), so a phone image is just the screen content at **1:1.965**: a 1080×2404 Pixel screenshot with its own bars cropped off (y 162–2284), nothing trimmed at the sides. An iPhone frame was tried first and cropped the bottom of every screen. `bg` is the screen's top colour (behind the status bar) and an optional fifth arg is its bottom colour (behind the gesture bar) when they differ, e.g. a dark hero over a light list. `{% reel_video src, poster, alt, caption, bg %}` is a phone playing a muted clip; JS attaches the src and plays it only while it's on screen. Reps' screens and the 38s walkthrough clip came from Matthew's Pixel screenshots and screen recording (the clip is the same crop, h264 at 540px wide, ~0.7 MB). Keep his email and other personal details out of the frames (the Profile screen shows them, so it isn't used). The getrepsapp.app shots were taken from the `reps-web` repo served locally at 1440×900: Fontshare is unreachable from the cloud, so Inter Display stood in for General Sans and Inter for SF Pro; retake them on the Mac for the real type. A case study that drops `prev` from its front matter gets a single "Next project" block.

Each page has its own accent palette in `:root` (`--accent`, `--accent-2`). Otherwise the CSS is mostly identical between pages.

## Case-sensitive paths

Production is case-sensitive (Linux). macOS dev is case-insensitive, so a path that works locally may 404 live. Always lowercase folder + filenames in `src/assets/` and match the casing exactly in HTML refs. We've been bitten by this once (`assets/Reps/` vs `assets/reps/`).

## GA tracking

`gtag` fires a `case_study_view` event on any click of `a.proj[href]`. New work cards must be `<a>` tags (not `<div>`) and have a real `href` for the click to track. The `.is-soon` class adds a "Coming soon" badge but does not remove tracking — cards stay clickable.

## Shared CSS blocks (drift guardrail)

Some CSS blocks are still duplicated across pages (e.g. `.secret-footer` lives in both `src/index.njk` and `src/cv.njk` — the partial only covers HTML markup, not the styles). To keep them in sync, wrap each shared block with sentinel comments:

```css
/* @shared: <name> */
.thing { ... }
/* @end-shared */
```

A CI check (`.github/workflows/check-shared-css.yml`) runs `node scripts/check-shared-css.js` on every PR. If any two `@shared: <name>` blocks differ — even by one byte — the check fails with a diff and blocks merge.

To resync after deliberately changing one copy:

```bash
npm run check                              # report drift
node scripts/check-shared-css.js --fix     # copy the first (alphabetical) file's version everywhere
```

Currently wrapped:
- `nav-menu` — in `src/index.njk`, `src/_includes/layouts/case.njk`, `src/cv.njk` and `src/_includes/layouts/playground.njk` (the phone burger menu and the theme toggle)
- `secret-footer` — in `src/index.njk`, `src/cv.njk`, `src/_includes/layouts/case.njk` (the case-study layout)
- `phone` — the CSS Pixel 10 Pro XL, in `src/_includes/layouts/case.njk` and `src/playground/scroll-wall.njk`
- `terms-footer` — in `src/_includes/layouts/case.njk` and `src/_includes/layouts/playground.njk`

The check walks `src/` recursively, so blocks inside `_includes/` (layouts, partials) are covered too — not just the page files in `src/` root. Extend by wrapping more blocks the same way; the script auto-picks them up.

## Deploys

Pushing to `main` deploys the live site (`matthewluxford.co.uk`). Treat `main` as production — no force pushes, no unreviewed risky changes. Netlify runs `npm run build` on every push and publishes `_site/`. If `git push` rejects, `git pull --rebase origin main` first.
