// Cargo Run: the course and the Jeep's physics. No DOM and no three.js, so a
// bot can drive it headless (scripts/check-cargo-run.mjs).
// Coordinates: s is metres along the course (world z = -s), x is to the right.

export const FINISH = 332;
export const CRATES = 6;
export const SECTIONS = [
  { id: 'track', name: 'Jungle track', tip: 'Ease in. Splash something.', from: 0 },
  { id: 'mud', name: 'The mud', tip: 'Keep your speed up or you sink.', from: 72 },
  { id: 'rocks', name: 'Rock crawl', tip: 'Slowly. Pick your line.', from: 132 },
  { id: 'bridge', name: 'Rickety bridge', tip: 'Stay central. Keep rolling.', from: 189 },
  { id: 'lake', name: 'The lake', tip: 'Gently, or the engine floods.', from: 243 },
  { id: 'falls', name: 'The falls', tip: 'Nearly there.', from: 310 },
];
export const BRIDGE = { from: 197, to: 237, half: 2.2 };
export const LAKE = { from: 248, to: 306, level: -0.12 };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the track's centre line: winding, but dead straight over the bridge
export function centre(s) {
  const wind = 1 - sst(170, 192, s) + sst(242, 264, s);
  const calm = 1 - sst(312, 328, s);
  return wind * calm * sst(8, 30, s) * (2.8 * Math.sin(s / 17) + 1.1 * Math.sin(s / 7.3 + 1));
}
export function halfWidth(s) {
  let w = 3.6;
  w += (2.4 - w) * sst(BRIDGE.from - 12, BRIDGE.from - 4, s) * (1 - sst(BRIDGE.to + 1, BRIDGE.to + 7, s));
  w += (6.5 - w) * sst(LAKE.from - 8, LAKE.from + 2, s);
  w += (6 - w) * sst(308, 316, s);
  return w;
}

const r = rng(7);
export const ROCKS = [];
for (let s = 136; s < 184; s += 2.3) {
  const side = r() < 0.5 ? -1 : 1;
  ROCKS.push({ s: s + r(), dx: side * (0.5 + r() * 1.2), r: 0.8 + r() * 0.6, h: 0.3 + r() * 0.26 });
  if (r() < 0.5) ROCKS.push({ s: s + 1.2, dx: -side * (1.8 + r()), r: 0.9 + r() * 0.5, h: 0.45 + r() * 0.35 });
}
for (const k of ROCKS) k.x = centre(k.s) + k.dx;

export const PUDDLES = [[18, 0.8, 1.7], [31, -1.2, 1.4], [46, 0.3, 2.1], [60, -0.9, 1.5], [128, 0.6, 1.8], [242, 0, 1.6], [316, -1.5, 2]]
  .map(([s, dx, rad]) => ({ s, x: centre(s) + dx, r: rad }));
// deep holes in the lake: darker water, flood much faster
export const HOLES = [[260, 2.2, 2.6], [275, -2.6, 3], [291, 1.4, 2.6]]
  .map(([s, dx, rad]) => ({ s, x: centre(s) + dx, r: rad }));

const noise = (x, s) => Math.sin(x * 1.7 + s * 0.9) * Math.sin(s * 1.3 - x * 0.6);

export function ground(x, s) {
  if (s > BRIDGE.from && s < BRIDGE.to) {
    // the gorge, with steep walls
    const edge = Math.min(s - BRIDGE.from, BRIDGE.to - s);
    return -9 * sst(0, 2.5, edge);
  }
  const d = Math.abs(x - centre(s));
  const hw = halfWidth(s);
  let h = 0.045 * noise(x, s);
  h += Math.min(3.2, Math.max(0, d - hw) * 0.55) * (1 + 0.18 * noise(x * 0.3, s * 0.3));
  if (s > 74 && s < 126) {
    const k = sst(74, 80, s) * (1 - sst(120, 126, s)) * (1 - sst(hw - 1, hw + 0.5, d));
    h -= k * (0.14 + 0.09 * Math.exp(-((d - 0.85) ** 2) * 8));
  }
  if (s > 133 && s < 188) {
    let top = 0;
    for (const k of ROCKS) {
      const ds = s - k.s;
      if (ds > 2 || ds < -2) continue;
      const q = 1 - Math.hypot(x - k.x, ds) / k.r;
      if (q > 0) top = Math.max(top, k.h * q * q * (3 - 2 * q));
    }
    h += top;
  }
  for (const p of PUDDLES) {
    const q = 1 - Math.hypot(x - p.x, s - p.s) / p.r;
    if (q > 0) h -= 0.16 * sst(0, 0.6, q);
  }
  if (s > LAKE.from && s < LAKE.to) {
    const k = sst(LAKE.from, LAKE.from + 8, s) * (1 - sst(LAKE.to - 8, LAKE.to, s)) * (1 - sst(hw + 1, hw + 4, d));
    let depth = 0.72;
    for (const p of HOLES) depth += 0.6 * sst(0, 0.7, 1 - Math.hypot(x - p.x, s - p.s) / p.r);
    h = h * (1 - k) - depth * k;
  }
  return h;
}

export const deckY = (s) => -0.3 * Math.sin((Math.PI * clamp(s - BRIDGE.from, 0, 40)) / 40);
function surface(x, s) {
  if (s > BRIDGE.from && s < BRIDGE.to && Math.abs(x - centre(s)) < BRIDGE.half) return deckY(s);
  return ground(x, s);
}

export const sectionAt = (s) => {
  let i = 0;
  while (i < SECTIONS.length - 1 && s >= SECTIONS[i + 1].from) i++;
  return i;
};

export function createSim() {
  const st = {
    x: 0, s: 2, psi: 0, v: 0, y: 0, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0,
    crates: CRATES, strain: 0, mud: 0, sink: 0, flood: 0, linger: 0, creak: 0,
    section: 0, restarts: 0, floods: 0, t: 0,
    stuck: false, stuckT: 0, mark: 2, winch: null, dead: null, done: false,
    wheels: [0, 0, 0, 0], inWater: 0, grace: 1.5, cool: 0,
  };
  let events = [];
  const emit = (type, data) => events.push({ type, ...data });

  function wheelHeights() {
    const fx = Math.sin(st.psi), fs = Math.cos(st.psi);
    // front-left, front-right, rear-left, rear-right
    return [[1.2, -0.85], [1.2, 0.85], [-1.2, -0.85], [-1.2, 0.85]].map(([f, side]) =>
      surface(st.x + fx * f + fs * side, st.s + fs * f - fx * side));
  }

  function place(s) {
    Object.assign(st, {
      s, x: centre(s), psi: Math.atan(centre(s + 2) - centre(s)) * 0.5,
      v: 0, vy: 0, vp: 0, vr: 0, pitch: 0, roll: 0, strain: 0, sink: 0, flood: 0,
      linger: 0, stuck: false, stuckT: 0, mark: s, winch: null, dead: null, grace: 1.5,
    });
    st.wheels = wheelHeights();
    st.y = (st.wheels[0] + st.wheels[1] + st.wheels[2] + st.wheels[3]) / 4;
  }
  place(2);

  function die(reason) {
    st.dead = { reason, t: 0 };
    emit('dead', { reason });
  }

  function step(dt, input) {
    st.t += dt;
    st.grace = Math.max(0, st.grace - dt);
    st.cool = Math.max(0, st.cool - dt);
    if (st.done) input = { steer: 0, throttle: 0 };
    if (st.dead) {
      st.dead.t += dt;
      if (st.dead.reason === 'fell') st.y -= dt * 7;
      if (st.dead.reason === 'tipped') st.roll += Math.sign(st.roll || 1) * dt * 1.8 * (Math.abs(st.roll) < 1.5);
      if (st.dead.t > 1.6) {
        const at = SECTIONS[st.section].from;
        st.restarts++;
        if (st.dead.reason === 'flooded') st.floods++;
        st.crates = Math.max(0, st.crates - 1);
        place(at ? at + 1.5 : 2);
        emit('restart');
      }
      return;
    }
    if (st.winch) {
      const w = st.winch;
      w.t = Math.min(1, w.t + dt / 1.8);
      const k = w.t * w.t * (3 - 2 * w.t);
      st.s = w.s0 + (w.s1 - w.s0) * k;
      st.x = w.x0 + (w.x1 - w.x0) * k;
      st.psi *= 1 - dt * 2;
      pose(dt);
      if (w.t === 1) { st.winch = null; st.v = 2; st.sink = 0; st.stuck = false; st.mark = st.s; st.grace = 0.8; }
      return;
    }

    const t = clamp(input.throttle, -1, 1);
    const steer = clamp(input.steer, -1, 1);
    const sec = SECTIONS[st.section].id;
    const d = Math.abs(st.x - centre(st.s));

    // water under the Jeep
    let depth = 0;
    if (st.s > LAKE.from && st.s < LAKE.to) depth = Math.max(0, LAKE.level - ground(st.x, st.s));
    for (const p of PUDDLES) if (Math.hypot(st.x - p.x, st.s - p.s) < p.r * 0.8) depth = Math.max(depth, 0.1);
    if (depth > 0.04 && st.inWater <= 0.04 && Math.abs(st.v) > 1.5) emit('splash', { power: Math.abs(st.v) / 9 });
    st.inWater = depth;

    const inMud = st.s > 77 && st.s < 123;
    let top = t > 0 ? 9 : 3;
    if (inMud) {
      st.mud = Math.min(1, st.mud + dt * Math.abs(st.v) * 0.03);
      if (st.v < 2.4) st.sink += dt * (st.v < 1.2 ? 0.55 : 0.3);
      else st.sink -= dt * 0.6;
      st.sink = clamp(st.sink, 0, 1);
      top *= 0.68 * (1 - 0.95 * st.sink);
    } else st.sink = Math.max(0, st.sink - dt * 2);
    if (depth > 0.3) {
      top *= 0.75;
      st.mud = Math.max(0, st.mud - dt * 0.25);
      const limit = (depth > 0.9 ? 2.6 : 4.6) + st.floods * 0.9;
      st.flood += dt * (Math.abs(st.v) > limit ? (Math.abs(st.v) - limit) * 0.3 : -0.22);
    } else st.flood -= dt * 0.4;
    st.flood = clamp(st.flood, 0, 1);
    if (st.flood >= 1) return die('flooded');

    // drive
    const before = st.v;
    const want = t * top;
    if (Math.abs(t) < 0.06) {
      // thumb off: brake and hold
      st.v -= Math.sign(st.v) * Math.min(Math.abs(st.v), 6 * dt);
    } else {
      const braking = (t < 0 && st.v > 0.3) || (t > 0 && st.v < -0.3);
      const rate = braking ? 4 + 9 * Math.abs(t) : 1.8 + 5 * Math.abs(t);
      st.v += clamp(want - st.v, -rate * dt, rate * dt);
      // the hill pulls back; a gentle thumb will not make a steep step
      st.v -= 7.5 * Math.sin(st.pitch) * dt;
    }
    const decel = (Math.abs(before) - Math.abs(st.v)) / Math.max(dt, 1e-4);

    const turn = steer * clamp(st.v / 2.2, -1, 1) * (1.25 - 0.45 * clamp(Math.abs(st.v) / 9, 0, 1));
    st.psi = clamp(st.psi + turn * dt, -1.25, 1.25);
    // a little self-centring so a lifted thumb does not leave it sideways
    if (Math.abs(steer) < 0.06) st.psi -= st.psi * Math.min(1, dt * 0.9 * clamp(Math.abs(st.v) / 3, 0, 1));
    st.x += Math.sin(st.psi) * st.v * dt;
    st.s = Math.max(1, st.s + Math.cos(st.psi) * st.v * dt);

    // jungle walls
    const onBridge = st.s > BRIDGE.from && st.s < BRIDGE.to;
    const c = centre(st.s), limit = halfWidth(st.s) - 0.5;
    if (!onBridge && Math.abs(st.x - c) > limit) {
      const over = st.x - c - Math.sign(st.x - c) * limit;
      st.x -= over;
      if (Math.abs(st.v) > 3.5 && Math.abs(st.psi) > 0.2) { emit('thud'); st.strain += 0.25; st.v *= 0.7; }
      st.psi -= Math.sign(over) * dt * 1.5;
    }

    if (onBridge && Math.abs(steer) < 0.25) {
      const ease = Math.min(1, dt * 1.2 * clamp(Math.abs(st.v) / 3, 0, 1));
      st.psi -= st.psi * ease;
      st.x += (centre(st.s) - st.x) * ease * 0.6;
    }

    const acc = pose(dt);

    // cargo strain: jolts, lurches and hard stops
    let jolt = Math.abs(acc.y) / 9 + Math.abs(acc.p) / 14 + Math.abs(acc.r) / 9;
    jolt += Math.max(0, Math.abs(st.roll) - 0.2) * 4;
    jolt += Math.max(0, decel - 8) / 5;
    jolt += Math.abs(turn * st.v) > 6.5 ? (Math.abs(turn * st.v) - 6.5) / 3 : 0;
    if (!st.grace) st.strain += Math.max(0, jolt - 0.62) * dt * 1.5;
    st.strain = clamp(st.strain - dt * 0.3, 0, 1.2);
    if (st.strain >= 1) {
      st.strain = 0.25;
      if (st.crates > 0 && !st.cool) { st.crates--; st.cool = 1.4; emit('crate'); }
    }

    if (Math.abs(st.roll) > 0.47) return die('tipped');
    if (onBridge) {
      const off = st.x - centre(st.s);
      // the ends are fenced; the middle is not
      if (st.s < BRIDGE.from + 2 || st.s > BRIDGE.to - 2) st.x = centre(st.s) + clamp(off, -1.1, 1.1);
      else if (Math.abs(off) > 1.2) return die('fell');
      // loiter and the planks give way
      if (Math.abs(st.v) < 1) st.linger += dt;
      else st.linger = Math.max(0, st.linger - dt * 2);
      st.creak -= dt * (0.4 + Math.abs(st.v));
      if (st.creak <= 0) { st.creak = 1.6; emit('creak', { bad: st.linger > 1.2 }); }
      if (st.linger > 3) return die('fell');
      if (st.v > 6 && !st.grace) st.strain += dt * (st.v - 6) * 0.45;
    } else st.linger = 0;

    // stuck: asking to move and going nowhere
    st.stuckT += dt;
    if (st.sink > 0.9) st.stuck = true;
    if (st.stuckT > 2.2) {
      if (Math.abs(st.s - st.mark) < 0.5 && Math.abs(t) > 0.35) st.stuck = true;
      else if (Math.abs(st.s - st.mark) > 1.5) st.stuck = false;
      st.mark = st.s;
      st.stuckT = 0;
    }

    const now = sectionAt(st.s);
    if (now > st.section) {
      st.section = now;
      emit('section', { index: now });
    }
    if (!st.done && st.s >= FINISH) { st.done = true; emit('finish'); }
  }

  // the body on its springs, over the four wheels
  function pose(dt) {
    const w = (st.wheels = wheelHeights());
    let ty = (w[0] + w[1] + w[2] + w[3]) / 4;
    let tp = Math.atan((w[0] + w[1] - w[2] - w[3]) / 2 / 2.4);
    let tr = Math.atan((w[1] + w[3] - w[0] - w[2]) / 2 / 1.7);
    if (st.s > BRIDGE.from && st.s < BRIDGE.to) { ty = deckY(st.s); tp = 0; tr = Math.sin(st.t * 3.1) * 0.02 * Math.min(1, Math.abs(st.v)); }
    const ay = 90 * (ty - st.y) - 12 * st.vy;
    const ap = 70 * (tp - st.pitch) - 11 * st.vp;
    const ar = 70 * (tr - st.roll) - 9 * st.vr;
    st.vy += ay * dt; st.y += st.vy * dt;
    st.vp += ap * dt; st.pitch += st.vp * dt;
    st.vr += ar * dt; st.roll += st.vr * dt;
    return { y: ay, p: ap, r: ar };
  }

  return {
    state: st,
    step,
    winch() {
      if (!st.stuck || st.winch || st.dead) return;
      const s1 = st.s + 6;
      st.winch = { t: 0, s0: st.s, x0: st.x, s1, x1: centre(s1) };
      emit('winch');
    },
    // the events since the last call
    take() { const e = events; events = []; return e; },
    // for checks and screenshots
    jump(s) { st.section = sectionAt(s); place(s); },
  };
}
