// The daytime street: walkers up and down the pavement on the clock (so the
// street stays busy while the Light slider holds still), each on its own
// loop, some stopping at a shop window for a look. Who's out depends on the
// Light: the street fills after dawn and empties at dusk, before the Mini
// comes. A walker is a pure function of (N, t).
//
// Lanes: walking right (+x) along z 1.6, walking left along z 2.1, clear of
// the potted firs (z .55), the lamp posts (z 2.55) and the bollards (2.8).
import { houseX, HOUSES } from './row.js';
import { hash } from '../kit/tex.js';
import { sst } from '../kit/tod.js';

export const PAVE_Y = .14;
const X = 24, STRIDE = 1.5;
// the three shop windows, for window-shopping
export const SHOP_X = HOUSES.map((h, i) => (h.shop ? houseX(i) - .62 : null)).filter(x => x != null);

// a walker: dir +1 or -1, speed m/s, offset s, stops [{ x, dur }], seed
export function walker(w){
  const stops = (w.stops || []).slice().sort((a, b) => (a.x - b.x) * w.dir);
  const legs = [];
  let x = -X * w.dir, time = 0;
  for (const s of stops){
    const d = Math.abs(s.x - x);
    legs.push({ x0: x, x1: s.x, t0: time, t1: time + d / w.speed });
    time += d / w.speed;
    legs.push({ x0: s.x, x1: s.x, t0: time, t1: time + s.dur, stop: true });
    time += s.dur;
    x = s.x;
  }
  const d = Math.abs(X * w.dir - x);
  legs.push({ x0: x, x1: X * w.dir, t0: time, t1: time + d / w.speed });
  time += d / w.speed;
  // a gap off screen before coming round again
  const cycle = time + (w.gap ?? 6);
  const h = hash(w.seed || 1);
  return {
    ...w,
    at(N, t){
      // out from a little after dawn until a little before dusk, a touch
      // different for each
      const out = N > .025 + .03 * h && N < .43 + .08 * h;
      const u = (((t + (w.offset || 0)) % cycle) + cycle) % cycle;
      const leg = legs.find(l => u >= l.t0 && u < l.t1);
      if (!out || !leg) return { on: false };
      const k = (u - leg.t0) / Math.max(leg.t1 - leg.t0, 1e-6);
      const xx = leg.x0 + (leg.x1 - leg.x0) * k;
      // walked distance for the stride, so a step never jumps
      const dist = Math.abs(xx - (-X * w.dir));
      const z = w.z + .06 * Math.sin(xx * .3 + h * 9);
      if (leg.stop){
        // turn to the window and back over the first and last second
        const turn = sst(0, 1, u - leg.t0) * (1 - sst(leg.t1 - leg.t0 - 1, leg.t1 - leg.t0, u - leg.t0));
        return { on: true, x: xx, z, heading: faceWindow(w.dir, turn), walk: null };
      }
      return { on: true, x: xx, z, heading: w.dir * Math.PI / 2, walk: dist / STRIDE };
    },
  };
}

// from walking along (+-pi/2) round to face the houses (pi)
function faceWindow(dir, turn){
  const a = dir * Math.PI / 2, b = dir * Math.PI;
  return a + (b - a) * turn;
}
