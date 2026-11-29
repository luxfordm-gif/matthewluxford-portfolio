// The Stills under the Painted row stage: one frame per moment of the day,
// rendered by scripts/render-stills.mjs (review-only, never bundled: the
// scene's main.js doesn't import this). Each still is rendered twice at 4:5,
// 540×675 and 1080×1350 dots, to src/assets/playground/painted-row/<name>.webp
// and <name>@2x.webp; the page's Stills reel lists them in this order.
//
//   NODE_PATH=$(npm root -g) node scripts/render-stills.mjs painted-row [names…]
//
//   light   the Light slider, 0 dawn to 1 night (story beats in story.js)
//   colour  the Colour slider, 1 full colour (default) to 0 1-bit
//   t       the clock in seconds; 12 unless given. The walkers (crowd.js), the
//           kids and the traffic (setTraffic in main.js, a 45 s round) all run
//           on it, so each still picks the t that puts its subject in frame
//   look    the look-around view, { yaw, pitch, zoom, cx, cy } (kit/look.js):
//           zoom 1–3 towards cx, cy (0–1 across and down the full frame)
export const STILLS = [
  // the first shopper stopped at the yellow house's shop window (t 20–25 s);
  // framed high enough to leave the kids out
  { name: 'still-morning-shops', light: .1, t: 22.5, look: { zoom: 2.8, cx: .4, cy: .597 } },
  // t a multiple of 21: a snowball in the air, the big one half rolled
  { name: 'still-midday-snowballs', light: .25, t: 21, look: { zoom: 3, cx: .17, cy: .775 } },
  // the couple and the retriever passing the yellow house's door
  { name: 'still-midday-dog', light: .3, t: 9, look: { zoom: 3, cx: .47, cy: .625 } },
  // the bus at x 0 in the kerb lane (t 7 s of its round)
  { name: 'still-afternoon-bus', light: .4, t: 7, look: { zoom: 2, cx: .53, cy: .63 } },
  // the Mini coming in, turned a touch so its lamps show
  { name: 'still-sunset-mini', light: .58, look: { yaw: .2, zoom: 2.4, cx: .34, cy: .63 } },
  { name: 'still-dusk-untie', light: .668, look: { zoom: 3, cx: .41, cy: .655 } },
  // up the sage house's steps as its door swings open
  { name: 'still-dusk-carry', light: .742, look: { zoom: 3, cx: .53, cy: .64 } },
  { name: 'still-night-window', light: .85, look: { zoom: 2.5, cx: .523, cy: .655 } },
  // the cab passing in the outer lane (t 28.4 s), the Eye beyond the roofs
  { name: 'still-night-eye', light: .9, t: 28.4, look: { zoom: 1.5, cx: .42, cy: .5 } },
  { name: 'still-late-cat', light: .99, look: { zoom: 3, cx: .41, cy: .655 } },
  { name: 'still-night-1bit', light: 1, colour: 0 },
];
