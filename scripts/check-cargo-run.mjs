#!/usr/bin/env node
// Drives Cargo Run headless. A careful driver must finish with most of the
// cargo; a flat-out one must pay for it.
import { createSim, centre, SECTIONS } from '../scenes/cargo-run/sim.js';

function drive(name, speeds) {
  const sim = createSim(), st = sim.state, log = [];
  let t = 0;
  while (!st.done && t < 300) {
    const id = SECTIONS[st.section].id;
    const aim = centre(st.s + 4) - st.x;
    const steer = Math.max(-1, Math.min(1, (Math.atan(aim / 4) - st.psi) * 2.5));
    if (st.stuck) sim.winch();
    sim.step(1 / 60, { steer, throttle: speeds[id] });
    t += 1 / 60;
    for (const e of sim.take()) {
      if (['crate', 'dead', 'winch'].includes(e.type)) log.push(`${id}@${st.s.toFixed(0)}:${e.reason || e.type}`);
    }
    if (st.restarts > 4) break;
  }
  console.log(`${name}: ${st.done ? 'finished' : 'DID NOT FINISH (at ' + st.s.toFixed(0) + ' m)'} in ${t.toFixed(0)}s, ${st.crates} crates, ${st.restarts} restarts\n  ${log.join(' ')}`);
  return st;
}
const careful = drive('careful', { track: 0.75, mud: 1, rocks: 0.48, bridge: 0.55, lake: 0.45, falls: 0.7 });
const flat = drive('flat out', { track: 1, mud: 1, rocks: 1, bridge: 1, lake: 1, falls: 1 });
const timid = drive('timid', { track: 0.3, mud: 0.3, rocks: 0.3, bridge: 0.3, lake: 0.3, falls: 0.3 });
const bad = !careful.done || careful.crates < 5 || (flat.done && flat.crates >= careful.crates && !flat.restarts) || !timid.done;
process.exit(bad ? 1 : 0);
