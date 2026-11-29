# Portfolio — working notes for Claude

## Stack & dev workflow

The site is built with [Eleventy (11ty)](https://www.11ty.dev/) — a static-site generator. Source lives in `src/`, build output in `_site/` (gitignored), and Netlify runs `npm run build` on every deploy.

```bash
npm install         # one-time setup
npm run dev         # local dev server with hot reload (eleventy --serve)
npm run build       # build to _site/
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
  - `src/playground/lights-on.njk` — **02 Lights on** (`.dusk`, `prefDither` and `prefDetail`): the Home Alone house in the snow, built, lit and dithered in one WebGL fragment shader (`#dusk-fs`, raymarched SDFs: `houseMap`, `frontMap`, `treesMap`, `vanMap`). It renders at ~340 rows and scales up with `image-rendering:pixelated`. Two vertical sliders on the stage: Light (midday to night; rooms light at random, then the warm strings come on left to right) and Colour (1-bit navy/cream up to full colour; only brightness is dithered, colour laid back over it, or it breaks into RGB confetti). The panel's **Dither pattern** group (`prefDither`) swaps Bayer for noise. The van is the plumber's van without the lettering; the decorated fir was dropped because the film hasn't got one. The Light slider also runs the story (`story()` in the shader): Kevin out and back with his shopping by .48, the pizza car calls .49 to .67 (drives in, waits with its lamps on, drives off), the van parks .66 to .75, the burglars and the fake party (silhouettes in five front windows, `party()`) from .76. On phones the camera puts the house first, under the sliders; the street runs off the bottom. Shader screenshots in the cloud need SwiftShader (`--use-angle=swiftshader`) and take one at a time.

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
