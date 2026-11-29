// The day's story, as a pure function of the Light value N (0 morning, 1
// night) and the clock t for walk cycles and the shovel. Ported from the
// original shader's story():
//   .00-.06  the door opens, Kevin steps out, the door shuts behind him
//   .015-.16 Kevin down the steps, along the drive and off down the street
//   .07-.12  the neighbour walks out and along the gutter to the front of
//            the McCallisters' island; shovels there; .455-.53 home
//   .34-.455 Kevin back with a white bag in each hand; .42-.48 the door
//   .49-.67  the pizza car: in off the street, round the drive to the steps,
//            waits, then on round the horseshoe and away
//   .675-.76 the van rolls in and parks at the kerb in front of the left
//            mouth of the drive, under the new street lamp
//   .765-.88 the burglars get out: the cab doors open (.765, .768), Marv
//            (the tall one) climbs down from the driver's side, facing the
//            street, and Harry (the short one) from the passenger's side;
//            the doors shut behind them (.792, .796); Marv walks straight
//            back down his side, Harry round the front of the van and down
//            the same side after him; the rear doors swing open (.842-.858)
//            and they stand at the back looking up at the house (from .88)
//   .76-.84  the party guests fade into five front windows (in the glass)
import * as THREE from 'three';
import { sst, ramp, Route, Spline, easeIn, easeOut } from '../kit/timeline.js';

// Kevin's route, from inside the hall to off the left of the picture
export const KEVIN_ROUTE = new Route([
  [0, 1.05, -.35], [0, 1.05, 1.6], [0, .05, 3.3], [0, 0, 4.1], [-1.9, 0, 4.45], [-3.8, 0, 6.1],
  [-5.6, 0, 8], [-6.7, 0, 10], [-7.6, 0, 11.8], [-30, 0, 11.8],
]);
// the neighbour: from his front door down his path to the kerb, then left
// along the gutter to the front of the McCallisters' island, where he
// shovels facing left (in shot on a phone as well as on a wide screen); his
// bin stands at the kerb by the right inner pier
export const NEIGHBOUR_ROUTE = new Route([[20.2, .3, .4], [20.2, 0, 2], [20.2, 0, 11.4], [12, 0, 11.55], [2.7, 0, 11.6]]);
export const NEIGHBOUR_FACE = -Math.PI / 2;
export const BIN = new THREE.Vector3(4.15, 0, 11.3);
// the pizza car: in from the street on the left, up the left arm of the
// horseshoe, a stop at the foot of the steps nose to the right, then round
// the right arm and away to the right
export const CAR_PATH = new Spline([
  [-48, 12.6], [-28, 12.6], [-14, 12.5], [-9.2, 11.8], [-7.1, 9.9], [-6.4, 7.6], [-4.9, 5.9], [-2.4, 5.15], [.6, 5.05],
  [3.4, 5.35], [5.6, 6.7], [6.6, 8.9], [7.4, 11.1], [9.6, 12.4], [14, 12.6], [28, 12.6], [48, 12.6],
]);
const CAR_STOP = CAR_PATH.nearest(.6, 5.05);
// the van parks along the kerb in front of the drive's left mouth, nose to
// the left, under the street lamp by the inner pier (STREET_LAMP); the
// burglars stand by its back doors in the light
export const VAN_AT = new THREE.Vector3(-7.4, 0, 12.15);
export const STREET_LAMP = [-3.3, 10.45];
export const VAN_HEADING = -Math.PI / 2;

// the burglars' routes, in the van's own space (x to its left, the driver's
// side, which faces the street and the camera; z to its nose), from the cab
// floor at the door down to the back doors. Marv climbs out of the driver's
// door and walks back down his side; Harry climbs out of the passenger's door
// on the kerb side, waits for it to shut, then goes round the nose and down
// the street side after him (the kerb side is hidden behind the van).
const vanToWorld = ([x, y, z]) => [VAN_AT.x + x * Math.cos(VAN_HEADING) + z * Math.sin(VAN_HEADING), y, VAN_AT.z - x * Math.sin(VAN_HEADING) + z * Math.cos(VAN_HEADING)];
const MARV = {
  route: new Route([[.74, .42, 1.05], [1.38, 0, .95], [1.6, 0, .5], [1.62, 0, -2.5], [1.4, 0, -3.3], [.05, 0, -3.95]].map(vanToWorld)),
  stride: 1.5, face: 2.1,
  // [N, how far along the route]: a distance, 'climb' (the foot of the
  // step down), 'p<i>' (the route's point i) or 'end'
  keys: [[.772, 0], [.786, 'climb'], [.84, 'end']],
};
const HARRY = {
  route: new Route([[-.74, .42, 1.05], [-1.38, 0, .95], [-1.55, 0, .7], [-1.6, 0, 2.3], [-1.2, 0, 3.18], [0, 0, 3.34], [1.2, 0, 3.18],
    [1.65, 0, 2.4], [1.7, 0, -2.5], [1.6, 0, -3.25], [1.4, 0, -3.85]].map(vanToWorld)),
  stride: 1.25, face: 2.5,
  // out, a step back from the door while it shuts, then round the front
  keys: [[.776, 0], [.79, 'climb'], [.795, 'p2'], [.806, 'p2'], [.872, 'end']],
};
for (const b of [MARV, HARRY]){
  const r = b.route;
  b.climbLen = r.cum[1];
  b.keys = b.keys.map(([n, d]) => [n, d === 'climb' ? r.cum[1] : d === 'end' ? r.length : typeof d === 'string' ? r.cum[+d.slice(1)] : d]);
}
// the doors: the cab doors open as each gets out and shut once he's clear;
// the rear doors swing open when Marv gets to the back
function vanDoors(N){
  return {
    driver: sst(.765, .776, N) * (1 - sst(.792, .804, N)),
    passenger: sst(.768, .779, N) * (1 - sst(.796, .808, N)),
    rear: sst(.842, .858, N),
  };
}
// a burglar at N: off until he's at the door, crouched as he climbs down,
// walking (stride phase by distance, so a held slider holds the step), then
// turning to look up at the house once he's at the back
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function burglar(b, N){
  const k = b.keys;
  if (N < k[0][0]) return { on: false };
  let d = k[k.length - 1][1];
  for (let i = 1; i < k.length; i++) if (N < k[i][0]){ d = k[i - 1][1] + (k[i][1] - k[i - 1][1]) * ramp(k[i - 1][0], k[i][0], N); break; }
  const r = b.route, end = d >= r.length - 1e-4;
  const pos = r.at(d, new THREE.Vector3()).pos;
  // the heading from a little either side, so he turns into the bends
  const p0 = r.at(Math.max(0, d - .3), _a).pos, p1 = r.at(Math.min(r.length, d + .3), _b).pos;
  let heading = Math.atan2(p1.x - p0.x, p1.z - p0.z);
  const tEnd = k[k.length - 1][0];
  if (end){
    let dh = b.face - heading;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    heading += dh * sst(tEnd, tEnd + .012, N);
  }
  const moving = !end && k.some((q, i) => i > 0 && N >= k[i - 1][0] && N < q[0] && q[1] > k[i - 1][1]);
  return { on: true, pos, heading, walk: moving ? (d / b.stride) % 1 : null, crouch: 1 - sst(0, b.climbLen, d) };
}

function carPhase(n){
  if (n < .49 || n > .67) return -1;
  if (n < .56) return CAR_STOP * easeOut((n - .49) / .07);
  if (n < .615) return CAR_STOP;
  return CAR_STOP + (1 - CAR_STOP) * easeIn((n - .615) / .055);
}

// the whole cast's state at N, t; positions are world, headings radians
// about y (0 facing +z)
export function story(N, t){
  const s = {};
  // the door opens as he comes out and as he gets home
  s.door = sst(0, .015, N) * (1 - sst(.035, .06, N)) + sst(.42, .44, N) * (1 - sst(.46, .48, N));

  // Kevin
  const back = N >= .25;
  const f = back ? ramp(.34, .455, N) : ramp(.015, .16, N);
  const fk = back ? 1 - f : f;
  const L = KEVIN_ROUTE.length;
  const k = KEVIN_ROUTE.at(fk * L, new THREE.Vector3());
  s.kevin = {
    on: fk > .001 && fk < .999, pos: k.pos, heading: k.heading + (back ? Math.PI : 0),
    walk: (fk * L / .9 + t * 1.15) % 1, bags: back,
  };

  // the neighbour
  const nIn = ramp(.07, .12, N), nOut = ramp(.455, .53, N);
  const nl = NEIGHBOUR_ROUTE.length;
  const nr = NEIGHBOUR_ROUTE.at((nIn - nOut) * nl, new THREE.Vector3());
  const walking = nIn < .999 || nOut > .001;
  s.neighbour = {
    on: N >= .07 && N <= .53, pos: nr.pos, walking,
    heading: walking ? nr.heading + (nOut > .001 ? Math.PI : 0) : NEIGHBOUR_FACE,
    walk: walking ? ((nIn + nOut) * nl / 1.1 + t * 1) % 1 : null,
    shovel: walking ? null : (t * .45 + N * 40) % 1,
  };

  // the pizza car
  const ph = carPhase(N);
  if (ph >= 0){
    const c = CAR_PATH.at(ph, new THREE.Vector3());
    s.car = { on: true, pos: c.pos, heading: c.heading, wheels: ph * CAR_PATH.length, waiting: Math.abs(ph - CAR_STOP) < 1e-4 };
  } else s.car = { on: false };

  // the van: slides in along its own length once the pizza car's gone
  const park = sst(.675, .76, N);
  const back2 = (1 - park) * (1 - park) * 34;
  s.van = { on: park > .001, pos: VAN_AT.clone().add(new THREE.Vector3(back2, 0, 0)), heading: VAN_HEADING, wheels: -back2, park, doors: vanDoors(N) };
  // the burglars get out and go round to the back
  s.marv = burglar(MARV, N);
  s.harry = burglar(HARRY, N);
  return s;
}

// The day in beats: at: a Light value mid-action and in shot, picked from
// the windows above; to: where the beat hands over to the next; word: a
// name for it. The page's list of beats (kit/beats.js) was taken off on
// 29 Nov 2026, the Stills captions carry the day now, so nothing in the
// bundle reads these (they're tree-shaken out); kept as the story's map
// for review scripts and for a beats list if one comes back.
export const BEATS = [
  { id: 'morning', word: 'Morning', at: .05, to: .1 },       // Kevin on the drive, the door shutting
  { id: 'midday', word: 'Midday', at: .15, to: .3 },         // the neighbour shovelling by the kerb
  { id: 'afternoon', word: 'Afternoon', at: .42, to: .47 },  // Kevin back up the drive, a bag in each hand
  { id: 'sunset', word: 'Sunset', at: .585, to: .655 },      // the pizza car waiting at the steps
  { id: 'dusk', word: 'Dusk', at: .685, to: .725 },          // the strings all on, the street still empty
  { id: 'night', word: 'Night', at: .75, to: .8 },           // the van pulling in under the lamp
  { id: 'then', word: 'Night', at: .92 },                    // the party in the windows, the burglars out
];
// the readout's word for a Light value, from the beats
export const beatWord = v => (BEATS.find((b, i) => i === BEATS.length - 1 || v < b.to) || BEATS[0]).word;
