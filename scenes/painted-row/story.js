// The evening, as a pure function of Light (N) and the clock (t), so it
// runs backwards and holds still when the slider does:
//   .52-.60   the Mini drives in from the left with the tree on the roof,
//             headlamps on, and parks at the kerb in front of the yellow
//             house, one along from the sage house's door (so nothing parked
//             hides the owner on the way in)
//   .605-.62  the driver's door opens (the road side, towards the camera)
//   .62-.635  the owner climbs out; the door shuts .635-.645
//   .645-.655 a step back to the middle of the car
//   .655-.68  unties the ropes, reaching up (they go at .675)
//   .68-.695  lifts the tree off the roof onto a shoulder
//   .695-.745 carries it round the front of the car and up to the sage
//             house's front door, which opens .735-.745; in .745-.76, the
//             door shuts .76-.77
//   .78-.82   the tree goes up in the front-room window, then lights
//   .86-.93   very late: a black cat pads along the pavement from the right,
//             out round the Mini's nose to its road side; .935-.95 it jumps up onto
//             the roof; .955-.985 it lies down, then curls up asleep
import * as THREE from 'three';
import { sst, ramp } from '../kit/timeline.js';
import { houseX, HOUSES, DOOR } from './row.js';
import { KERB, LANE } from './street.js';

export const PARK_X = -1.85, CAR_SCALE = 1.15;
// the sage house (the one with the story door) and its front door's x
export const STORY_HOUSE = HOUSES.findIndex(h => h.story);
export const DOOR_X = houseX(STORY_HOUSE) - .75;

export const T = {
  in: [.52, .6], doorOpen: [.605, .62], out: [.62, .635], doorShut: [.635, .645],
  step: [.645, .655], untie: [.655, .68], ropes: .675, lift: [.68, .695], carry: [.695, .745],
  front: [.735, .745], inside: [.745, .76], frontShut: [.76, .77], tree: [.78, .82],
  cat: [.86, .93], jump: [.935, .95], curl: [.955, .985],
};

const FAR = 34;
const easeOut = x => 1 - (1 - x) * (1 - x);

// a walk along a polyline of [x, z] at a steady pace: where, which way, and
// the distance gone (the stride phase reads it, so a held slider holds the
// step)
function along(pts, u){
  const seg = [];
  let L = 0;
  for (let i = 0; i < pts.length - 1; i++){ const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(d); L += d; }
  let d = Math.max(0, Math.min(1, u)) * L;
  for (let i = 0; i < seg.length; i++){
    if (d <= seg[i] || i === seg.length - 1){
      const k = seg[i] ? Math.min(1, d / seg[i]) : 0, a = pts[i], b = pts[i + 1];
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, heading: Math.atan2(b[0] - a[0], b[1] - a[1]), dist: u * L };
    }
    d -= seg[i];
  }
}

// the driver's door, in the world: the car faces +x, its driver's side
// (the car's -x) is towards the camera (+z). The owner unties the tree from
// that side, in view, then carries it round the car's nose to the door
const OUT_AT = [PARK_X + .1, LANE + 1.25];
const UNTIE = [PARK_X - .25, LANE + 1.3];
const STEP = [OUT_AT, UNTIE];
const TO_DOOR = [UNTIE, [PARK_X + 2.05, LANE + 1.1], [DOOR_X - .1, KERB - .4], [DOOR_X, 1.1], [DOOR_X, .55]];
const IN = [[DOOR_X, .55], [DOOR_X, -.3]];
const STRIDE = 1.35;

// along the pavement, then out round the Mini's nose into the road so it's
// in view on the camera side, and up from there
const CAT_AT = [PARK_X + .1, LANE + 1.05];
const CAT_WALK = [[15.5, 2.1], [PARK_X + 3.2, 2.3], [PARK_X + 2.6, LANE + 1.1], CAT_AT];
const CAT_STRIDE = .32;

// roofY: the height of the Mini's roof rack, measured by main.js
export function story(N, t, roofY = 1.7){
  const s = {};
  // the Mini
  const u = ramp(T.in[0], T.in[1], N);
  s.car = { on: N >= T.in[0], x: -FAR + (PARK_X + FAR) * easeOut(u), moving: u > 0 && u < 1 };
  s.car.lights = s.car.moving ? 1 : 1 - ramp(T.in[1], T.doorShut[1], N);
  s.car.driver = sst(T.doorOpen[0], T.doorOpen[1], N) * (1 - sst(T.doorShut[0], T.doorShut[1], N));
  s.ropes = N < T.ropes;
  // the owner
  const o = s.owner = { on: N >= T.out[0] && N < T.inside[1], pos: new THREE.Vector3(), heading: 0, walk: null, props: {} };
  if (o.on){
    let p;
    if (N < T.step[0]){
      // climbing out: from inside the car's line to beside the open door
      const k = sst(T.out[0], T.out[1], N);
      p = { x: OUT_AT[0], z: LANE + .55 + .7 * k, heading: 0 };
      o.props.crouch = 1 - k;
    } else if (N < T.step[1]){
      p = along(STEP, ramp(T.step[0], T.step[1], N)); o.walk = p.dist / STRIDE;
      // ending up facing the car
      p.heading = Math.PI * sst(T.step[0], T.step[1], N);
    } else if (N < T.lift[1]){
      p = { x: UNTIE[0], z: UNTIE[1], heading: Math.PI };
      o.props.reach = sst(T.untie[0], T.untie[0] + .006, N) * (1 - sst(T.lift[0], T.lift[1], N));
      o.props.carry = sst(T.lift[0], T.lift[1], N);
      // facing the car to untie it, turning to set off as the tree comes down
      p.heading = Math.PI - (Math.PI / 2) * sst(T.lift[0] + .006, T.lift[1], N);
    } else if (N < T.carry[1]){
      p = along(TO_DOOR, ramp(T.carry[0], T.carry[1], N)); o.walk = p.dist / STRIDE; o.props.carry = 1;
    } else {
      p = along(IN, ramp(T.inside[0], T.inside[1], N)); o.walk = p.dist / STRIDE; o.props.carry = 1;
    }
    // up on the pavement past the kerb
    // up on the pavement past the kerb, then the door's two steps (row.js:
    // the lower out to z .78, the upper to .48, DOOR.y0 at the sill)
    let y = p.z < KERB ? .14 : 0;
    if (Math.abs(p.x - DOOR_X) < .9){
      if (p.z < .48) y = DOOR.y0 + .04; else if (p.z < .78) y = DOOR.y0 * .5 + .04;
    }
    o.pos.set(p.x, y, p.z);
    o.heading = p.heading;
  }
  // the tree: on the roof, lifting (0..1), carried, inside
  s.tree = N < T.lift[0] ? 'roof' : N < T.lift[1] ? 'lift' : N < T.inside[1] ? 'carry' : 'gone';
  s.treeLift = sst(T.lift[0], T.lift[1], N);
  s.front = sst(T.front[0], T.front[1], N) * (1 - sst(T.frontShut[0], T.frontShut[1], N));
  s.hall = sst(T.front[0], T.front[1], N) * (1 - sst(T.frontShut[0] + .004, T.frontShut[1], N));
  s.treeIn = sst(T.tree[0], T.tree[1], N);
  // the cat
  const c = s.cat = { on: N >= T.cat[0], pos: new THREE.Vector3(), heading: 0, walk: null, props: {} };
  if (c.on){
    if (N < T.cat[1]){
      const p = along(CAT_WALK, ramp(T.cat[0], T.cat[1], N));
      c.pos.set(p.x, p.z < KERB ? .14 : 0, p.z); c.heading = p.heading; c.walk = p.dist / CAT_STRIDE;
    } else if (N < T.jump[0]){
      c.pos.set(CAT_AT[0], 0, CAT_AT[1]); c.heading = -Math.PI / 2 + Math.PI * .5 * sst(T.cat[1], T.jump[0], N);
    } else {
      // up and over in an arc onto the roof, landing facing the street
      const k = ramp(T.jump[0], T.jump[1], N), e = sst(.3, .85, k);
      const a = new THREE.Vector3(CAT_AT[0], 0, CAT_AT[1]), b = new THREE.Vector3(PARK_X - .15, roofY, LANE + .1);
      c.pos.copy(a.lerp(b, e)).add(new THREE.Vector3(0, .55 * Math.sin(e * Math.PI), 0));
      c.heading = 0;
      c.props.jump = k;
      c.props.curl = sst(T.curl[0], T.curl[1], N);
    }
  }
  return s;
}
