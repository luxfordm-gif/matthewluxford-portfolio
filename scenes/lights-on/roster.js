// The cast row under the stage (kit/cast-row.js): which model each tile
// turns, what it's doing while it turns, and how it's framed. Keys match the
// tiles' data-cast-id on the page, where the names and lines live.
//   make()            a cast member, by the cast interface (cast/*.js)
//   anim(t, k, still) its update state at clock t and light keys k; still is
//                     true for the reduced-motion pose (no walking, no swing)
//   elev, yaw         the camera's height (radians) and the held turn
//   fit               the radius to frame, when the full sweep is too wide
import * as THREE from 'three';
import * as Kevin from './cast/kevin.js';
import * as Neighbour from './cast/neighbour.js';
import * as Burglars from './cast/burglars.js';
import * as Van from './cast/van.js';
import * as PizzaCar from './cast/pizza-car.js';

// the burglars take a few steps, stop and look, a few more
const pace = (t, off) => ((t * .8 + off) % 2 < 1 ? null : (t * .8) % 1);
const lamps = k => (k.lOn > .05 ? Math.min(1, .35 + k.lOn) : 0);

// the neighbour and his bin share a turntable
function neighbourAndBin(){
  const n = Neighbour.create(), bin = Neighbour.createBin();
  const g = new THREE.Group();
  n.object.position.x = -.22;
  bin.object.position.set(.5, 0, -.12);
  g.add(n.object, bin.object);
  return { object: g, update(s){ n.update(s); bin.update(s); } };
}

export const ROSTER = {
  kevin: { make: Kevin.create, elev: .18, anim: (t, k, still) => ({ walk: still ? null : (t * .9) % 1, speed: 1, t, night: k.K2, props: { bags: 1 } }) },
  neighbour: { make: neighbourAndBin, elev: .2, yaw: -.5, fit: 1.15, anim: (t, k, still) => ({ walk: null, t, night: k.K2, props: { shovel: still ? .4 : (t * .32) % 1 } }) },
  tall: { make: Burglars.createTall, elev: .18, anim: (t, k, still) => ({ walk: still ? null : pace(t, 0), speed: 1, t, night: k.K2, props: {} }) },
  short: { make: Burglars.createShort, elev: .18, anim: (t, k, still) => ({ walk: still ? null : pace(t, 1), speed: 1, t, night: k.K2, props: {} }) },
  van: { make: Van.createVan, elev: .34, yaw: -.7, anim: (t, k) => ({ lights: lamps(k), wheels: 0 }) },
  car: { make: PizzaCar.createPizzaCar, elev: .34, yaw: -.7, anim: (t, k) => ({ lights: lamps(k), wheels: 0 }) },
};
// where the turntable stands: far behind the house, out of reach of the
// scene's warm spill and lamp pools (materials.js), which the cast's shared
// materials carry once the scene has patched them
export const ROSTER_ORIGIN = [0, 0, -800];
