// Home Alone 2: the camera. One angle all day, Home Alone's: from the front,
// a touch to the left (12°), looking down 30°. It never orbits; like an edit
// it opens wide on each place, pushes in close on the action and follows
// Kevin between places, all as a function of the story's seconds, so the
// Light slider drives it. The visitor's look-around (drag, zoom) sits on top.
//
// Each shot: [move starts, arrives, target, width in metres to fit on 16:9,
// tall]. target is [map x, map y, height] or 'K' (follow Kevin). tall is the
// phone's own framing where the 16:9 one doesn't carry: { w, at } (width to
// fit and target), either one optional. Between shots the camera eases
// across, pulling back mid-way when the move is long so it never runs into
// the Plaza or loses the scene.
import * as THREE from 'three';
import { BROWN_X } from './block.js';

const D = Math.PI / 180;
export const AZ = -12 * D, EL = 30 * D;
export const F = 1.87;             // focal length: 30° vertical field of view
const LIFT = .17;                  // tall screens: the action this far below the middle
export const DIR = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));

export const SHOTS = [
  [0, 0, [-2, 22, 20], 150],              // wide: the Plaza at dawn
  [1.5, 3.5, [10, 17, 1.5], 46],          // close: the cab drifts in to the kerb, Kevin out
  [7.5, 9.5, [-2, 18, 4], 95],            // the pavement fills
  [10.5, 12, [3, 18, 1.5], 34],           // close: the limo, the driver with the pizza
  [18.8, 20.3, 'K', 60],                  // follow the limo round to the back street
  [23.5, 25, [-122, 93, 3], 44, { w: 30 }],        // close: Kevin into the toy shop
  [28.6, 29.8, [-120, 94, 3.5], 56, { w: 34 }],        // Kevin out and away; lights off; Harry and Marv slip in
  [34.8, 35.6, [-116, 93, 2.5], 38, { w: 28 }],        // close: Kevin back, the brick
  [37.6, 38.4, 'K', 44],                  // follow the chase, three doors down
  [41, 42.2, [BROWN_X, 96, 9], 50],       // the brownstone, roof and stoop
  [44.6, 45.4, [BROWN_X, 95, 10], 42],    // close: bricks from the roof, Marv down
  [50, 50.8, [BROWN_X, 95, 6], 36],      // they go up the stoop and in
  [53, 54, [BROWN_X, 96.5, 9.5], 24],     // close: the rooms light up, the blowtorch in the window
  [57.4, 58.4, [-72.5, 95, 9], 34],       // the rope down the front, the scaffold under it
  [64.4, 65.2, 'K', 48],                  // follow Kevin to the park
  [70.4, 71.2, [-39, -3, 1.5], 30],       // close: the slip on the ice; they catch him
  [74.6, 75.4, 'K', 40],                  // marched into the park, under the bridge
  [77.8, 78.6, [-44, -29, 2], 30],        // close: the bird lady's pigeons; Kevin breaks free
  [81.6, 82.4, [-80, -40, 17], 84],       // Kevin at the lawn: fireworks
  [83.6, 85.6, [-52, -12, 8], 160],       // wide: the police arrive, fireworks
];

const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const W2 = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

// the target and how far back for the story's seconds and the screen's
// aspect: { ta, dist }. kevinAt is Kevin's spot (or the limo's) in world space
export function shotAt(sec, asp, kevinAt){
  const tall = asp < 1;
  const tgt = s => {
    const at = tall && s[4] && s[4].at ? s[4].at : s[2];
    return at === 'K' ? kevinAt.clone().setY(1.5) : W2(at[0], at[1], at[2]);
  };
  const wid = s => tall && s[4] && s[4].w ? s[4].w : s[3];
  let i = 0; while (i + 1 < SHOTS.length && sec >= SHOTS[i + 1][0]) i++;
  const cur = SHOTS[i], prev = SHOTS[Math.max(0, i - 1)];
  const k = i ? sst(cur[0], cur[1], sec) : 1;
  const A = tgt(prev), B = tgt(cur), ta = A.clone().lerp(B, k);
  let w = lerp(wid(prev), wid(cur), k);
  const far = A.distanceTo(B) * .9;
  if (far > w) w += (far - w) * Math.sin(Math.PI * k);
  const tanH = .5 / F * asp;
  // a tall screen fits 60% of the width on wide shots and 85% on close ones
  const fit = tall ? w * lerp(.85, .6, sst(40, 120, w)) : w;
  const dist = fit / (2 * tanH);
  // a tall screen sees much more above and below: aim a little higher so
  // the action sits lower in the frame, under the buildings, rather than
  // over a band of empty road
  if (tall) ta.y += LIFT * sst(1, .55, asp) * (dist / F) / Math.cos(EL);
  return { ta, dist, w };
}
