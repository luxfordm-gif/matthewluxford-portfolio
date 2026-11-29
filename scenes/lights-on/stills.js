// The Stills under the Home Alone stage: one frame per moment of the day,
// rendered by scripts/render-stills.mjs (review-only, never bundled: the
// scene's main.js doesn't import this). Each still is rendered twice at 4:5,
// 540×675 and 1080×1350 dots, to src/assets/playground/home-alone/<name>.webp
// and <name>@2x.webp; the page's Stills reel lists them in this order.
//
//   light   the Light slider, 0 dawn to 1 night (story beats in story.js)
//   colour  the Colour slider, 1 full colour (default) to 0 1-bit
//   t       the clock in seconds (twinkle, snow, walk phase); 12 unless given
//   look    the look-around view, { yaw, pitch, zoom, cx, cy } (kit/look.js):
//           zoom 1–3 towards cx, cy (0–1 across and down the full frame)
export const STILLS = [
  { name: 'still-morning-kevin', light: .05, look: { zoom: 2.2, cx: .47, cy: .7 } },
  { name: 'still-midday-neighbour', light: .2, look: { zoom: 2.4, cx: .7, cy: .74 } },
  { name: 'still-afternoon-kevin', light: .42, look: { zoom: 3, cx: .42, cy: .69 } },
  // the car coming up the drive, the jockey it's about to knock over standing
  // by the steps (STATUE_HIT in story.js); the sledge against the bed wall
  { name: 'still-sunset-pizza', light: .547, look: { zoom: 2.4, cx: .57, cy: .62 } },
  { name: 'still-dusk-porch', light: .74, look: { zoom: 2.4, cx: .555, cy: .55 } },
  { name: 'still-night-van', light: .9, look: { zoom: 2.3, cx: .43, cy: .78 } },
  { name: 'still-night-party', light: .95, t: 15.3, look: { zoom: 2.2, cx: .5, cy: .5 } },
  { name: 'still-night-wide', light: 1 },
  { name: 'still-night-1bit', light: 1, colour: 0 },
];
