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
- **Carousel:** a framed print first (hand the 2400×3000 artwork to ChatGPT for a photo-style mock-up), then 4:5 close-ups rendered zoomed in, not upscaled.
- **Captions:** point to the bio link; the direct link is `matthewluxford.co.uk/playground/<scene>`.
- **The tools are in `scripts/social/`:** `render-reel.cjs` + `reel-plan.cjs` + `encode-reel.sh` (the Reel), `render-crops.mjs` + `crops-home-alone.json` (the 4:5 close-ups and the print artwork), `print-mockup.py` (the framed print), `render-cover.mjs` + `cover-home-alone.json` + `cover-title.py` (the Reel cover: same angle, navy fade, title and warm line). Usage is at the top of each. For a new scene, copy the plan, the crops list and the cover settings, and move the keys and words to its story.
- **The finished files** (Reels, covers, crops, framed print) are in Google Drive under *Work / Personal work / Playground / Home Alone*, not in the repo: video bloats git for good.
