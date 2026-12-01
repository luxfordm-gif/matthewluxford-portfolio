# Playground scenes: what we've learned

From 02 Home Alone and 03 Painted row (29 Nov 2026). The working detail and the step-by-step playbook are in `CLAUDE.md` under "Making a Playground scene"; this is the short version to read before starting the next location.

## How long they took
- **Home Alone:** most of two days. It invented everything as it went: a single hand-written shader first (a dead end), the camera moved several times, the page layout had four versions, and the stills and turnarounds were re-rendered after every detail pass.
- **Painted row:** about an evening. It reused the three.js kit, the shared stage pieces and the finished page pattern.

## Already decided (don't ask again)
- three.js, dithered into dots. Not the "soft miniature" full-resolution look (tried on Painted row, dropped).
- Opens in full colour at dawn.
- Light slider left, Colour slider right, Zoom slider along the bottom with no label.
- Sliders pulse with "Drag for night" until first touched.
- Drag turns the scene a little; once zoomed in, drag moves around.
- Detail sized to the screen, stepping down on slow devices.
- A still image of the opening view shows while the 3D loads.
- Page: case-study header with "← Back to playground", Stills and Turnarounds as carousels with dividers, a short first-person note.
- Stills captions carry the story ("Morning · …"). No separate list of beats.
- No lettering anywhere in a scene. Characters by costume and silhouette only.
- ChatGPT reference sheets keep faces; every word, plate and logo is painted out.

## Order of work
1. **Brief:** the place in one line, 6–9 story beats from dawn to night, one hero vehicle, up to six characters, one landmark.
2. **References:** one mood illustration; a ChatGPT turnaround sheet for each character, vehicle and the main building (1536px+ wide, plain background, no text); photos for props.
3. **Start from Painted row** (the newest), not Home Alone.
4. **Lock the camera first** on laptop, 4:5 and phone, with the landmark and every beat in shot. Sign it off on a screenshot before any detail.
5. **Story** with stand-in characters → **cast** (one agent per hero object, then a review against its sheet) → **detail** (about +15% frame time a pass at most) → page copy.
6. **Assets last:** stills, turnarounds, loading image, tile, then Instagram. Doing them earlier means doing them again.

## Things that cost time
- Changing the camera late: it redoes framing, stills, the loading image and social crops.
- Small reference sheets: they come out soft on desktop.
- A landmark that's off-frame in the 4:5 stills (Painted row's clock tower).
- Parallel agents editing the same files: give each its own files and merge as each lands.
- Frame rate: only a real phone tells you. Check early.

## Social
- **Reel:** rendered frame by frame from the page with a still camera, the real sliders moving, ending on two colours with the URL. 1080×1920, no music (add it in Instagram).
  - **Camera:** the page's own default for the phone, held still from start to finish. A London Christmas tried opening on Home Alone's three-quarter angle and swinging round to front-on; Matthew preferred front-on only.
  - **End card:** the scene dims to 60% black as the URL fades in. Without it the URL was hard to read over the 1-bit roofs (Home Alone's first Reel had this problem).
  - **Length:** about 23–25 s. Slow the Light slider down where the story happens; the clock-driven extras (walkers, traffic) can go by quickly.
- **Cover:** a night frame zoomed in a little, a navy fade from the top, the title in Inter Display Bold 122px and a warm line under it. The title always starts at y 450 so it lines up with the other covers on the profile grid; a title too wide for one line goes onto two lines, downwards from there. Keep the warm line from repeating the title ("A London Christmas" got "A scene in three.js", not "A Christmas scene…").
- **Scene angles:** a scene built as a stage set (London Christmas: a row of fronts and a flat skyline) only holds up from near the front. From Home Alone's 30° height the back of the set shows; about 9° up is the most it allows.
- **Carousel:** a framed print first (hand the 2400×3000 artwork to ChatGPT for a photo-style mock-up), then 4:5 close-ups rendered zoomed in, not upscaled. When the page's Stills are current, they're the carousel already: `stills-carousel.py` scales them ×2 to 1080×1350 (Instagram's 4:5, so it doesn't resample them), opens on a night shot, runs through the day and ends on the 1-bit URL slide, like the Reel.
- **Captions:** point to the bio link; the direct link is `matthewluxford.co.uk/playground/<scene>`.
- **The tools are in `scripts/social/`:** `render-reel.cjs` + a plan per scene (`reel-plan.cjs` for Home Alone, `reel-plan-london-christmas.cjs`; pick one with `--plan`) + `encode-reel.sh` (the Reel), `stills-carousel.py` (a carousel from the page's Stills), `render-crops.mjs` + `crops-home-alone.json` (the 4:5 close-ups and the print artwork), `print-mockup.py` (the framed print), `render-cover.mjs` + `cover-<scene>.json` + `cover-title.py` (the Reel cover: navy fade, title and warm line; `cam` in the JSON for another angle, as in `cover-london-christmas-angle.json`). Usage is at the top of each. For a new scene, copy the plan, the crops list and the cover settings, and move the keys and words to its story.
- **The finished files** (Reels, covers, crops, framed print) are in Google Drive under *Work / Personal work / Playground / <scene>*, not in the repo: video bloats git for good.
- **Posted so far:** Home Alone (29 Nov 2026) and A London Christmas (1 Dec 2026), each a Reel with its cover and a carousel. London Christmas's caption, as a pattern for the next one:

  > A London Christmas 🎄
  >
  > Six painted houses in the snow, built in three.js and drawn in dots. Shoppers by day, a Mini bringing the tree home at dusk, and a cat who's claimed the roof by midnight.
  >
  > Drag it from dawn to night yourself. Link in bio.
  >
  > #threejs #webgl #creativecoding #dithering #pixelart #christmas #london
