// Fairy lights: sagging strings of bulbs over an evening sky. Rope physics between fixed pins,
// bulbs brighten under a finger, a flick sends a ripple of light and soft chimes down the line.

// ends as shares of the square, slack = rope length over span, n = bulbs
const STRINGS = [
  { a: [-.03, .17], b: [1.03, .22], slack: 1.065, n: 13 },
  { a: [-.03, .36], b: [1.03, .29], slack: 1.08, n: 12 },
  { a: [-.03, .45], b: [1.03, .52], slack: 1.075, n: 13 },
  { a: [-.03, .65], b: [1.03, .58], slack: 1.06, n: 12 },
];
const CEIL = .14;                     // no cord above this, so the instruction line stays clear
const PTS = 40;
const COLOURS = ['#ffc56b', '#ff6f61', '#ffc56b', '#6fd39a', '#ffc56b', '#73b4ff', '#ffc56b', '#ff8fc4'];
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];
const STEP = 1 / 120;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export default function mount(root, api) {
  const play = api.mode === 'play';
  const reduced = !!api.reduced;
  const surface = document.createElement('div');
  surface.style.cssText = 'position:absolute;inset:0;overflow:hidden;border-radius:inherit;outline:none;background:linear-gradient(#111638,#232a58 45%,#4a3f6e 72%,#8a5873 88%,#c9785f);' +
    (play ? 'touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;' : '');
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  surface.appendChild(canvas);
  if (play) {
    surface.tabIndex = 0;
    surface.setAttribute('role', 'application');
    surface.setAttribute('aria-label', 'Fairy lights. Arrow keys move along and between the strings, Space flicks the chosen bulb.');
  }
  root.appendChild(surface);
  const ctx = canvas.getContext('2d');
  const sky = document.createElement('canvas');

  let S = 0, dpr = 1, raf = 0, last = 0, acc = 0, clock = 0, visible = true, dead = false;
  let strings = [], pulses = [], touched = false, lastChime = 0, voices = 0;
  const pointers = new Map();
  const key = { s: 1, b: 5, on: false };

  /* ---------- sprites ---------- */
  function sprite(size, paint) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    paint(c.getContext('2d'), size / 2); return c;
  }
  const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5), 16)},${a})`;
  const paintGlows = () => new Map([...new Set(COLOURS)].map(col => [col, sprite(128, (g, r) => {
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, rgba(col, .75)); gr.addColorStop(.18, rgba(col, .34)); gr.addColorStop(.5, rgba(col, .09)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
  })]));
  let glows = null, painted = 0;     // painted: the frame that draws the backdrop, after mount has returned

  let bodies = new Map(), bodyU = 0;
  function body(col, u) {
    if (u !== bodyU) { bodyU = u; bodies = new Map(); }
    let c = bodies.get(col);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = Math.ceil(u * 2.8 * dpr); c.height = Math.ceil(u * 3.5 * dpr);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, u * 1.4 * dpr, u * .2 * dpr);
    g.fillStyle = '#2c3052'; g.fillRect(-u * .48, -u * .1, u * .96, u * .95);
    g.beginPath(); g.moveTo(-u * .5, u * .8);
    g.bezierCurveTo(-u * 1.3, u * 1.5, -u * .85, u * 2.9, 0, u * 3.15);
    g.bezierCurveTo(u * .85, u * 2.9, u * 1.3, u * 1.5, u * .5, u * .8);
    g.fillStyle = col; g.fill();
    g.globalAlpha = .4; g.fillStyle = '#fff6df'; g.beginPath(); g.ellipse(0, u * 1.85, u * .42, u * .75, 0, 0, 7); g.fill();
    g.globalAlpha = .75; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-u * .42, u * 1.5, u * .14, u * .34, .35, 0, 7); g.fill();
    bodies.set(col, c);
    return c;
  }

  /* ---------- rope ---------- */
  // each string starts exactly at rest (a catenary), so nothing has to be simulated to mount
  function hang(ax, ay, bx, by, len) {
    const w = bx - ax, rise = ay - by;
    const want = Math.sqrt(len * len - rise * rise);
    let lo = w / 40, hi = w * 40;
    for (let i = 0; i < 40; i++) { const a = (lo + hi) / 2; if (2 * a * Math.sinh(w / (2 * a)) > want) lo = a; else hi = a; }
    const a = (lo + hi) / 2, x0 = (ax + bx) / 2 - a * Math.atanh(rise / len);
    const s0 = Math.sinh((ax - x0) / a), c0 = Math.cosh((ax - x0) / a);
    return Array.from({ length: PTS }, (_, i) => {
      const u = s0 + len * i / (PTS - 1) / a;
      const x = x0 + a * Math.asinh(u), y = ay - a * (Math.sqrt(1 + u * u) - c0);
      return { x, y, px: x, py: y, rx: x, ry: y };
    });
  }
  function build() {
    strings = STRINGS.map((cfg, si) => {
      const ax = cfg.a[0] * S, ay = cfg.a[1] * S, bx = cfg.b[0] * S, by = cfg.b[1] * S;
      const len = Math.hypot(bx - ax, by - ay) * cfg.slack;
      const seg = len / (PTS - 1);
      const p = hang(ax, ay, bx, by, len);
      const bulbs = [];
      for (let k = 0; k < cfg.n; k++) {
        const i = 3 + Math.round(k * (PTS - 7) / (cfg.n - 1));
        bulbs.push({ i, col: COLOURS[(k + si * 3) % COLOURS.length], lit: 0, phase: (k * 2.399 + si * 1.7) % 6.28, speed: .5 + ((k * 7 + si * 3) % 11) / 14 });
      }
      return { p, seg, bulbs };
    });
  }
  // the tile only sways, so it skips the rope simulation altogether
  function sway() {
    for (let si = 0; si < strings.length; si++) {
      const p = strings[si].p, dx = Math.sin(clock * 1.05 + si * 1.9) * S * .009, dy = Math.sin(clock * .8 + si * 2.7) * S * .006;
      for (let i = 1; i < PTS - 1; i++) {
        const q = p[i], env = 4 * i * (PTS - 1 - i) / ((PTS - 1) * (PTS - 1));
        q.px = q.x; q.x = q.rx + dx * env; q.y = q.ry + dy * env;
      }
    }
  }
  function physics(dt, damping, wind) {
    const top = S * CEIL;
    const g = S * 1.5 * dt * dt;
    for (let si = 0; si < strings.length; si++) {
      const s = strings[si], p = s.p;
      for (let i = 1; i < PTS - 1; i++) {
        const q = p[i];
        const vx = (q.x - q.px) * damping, vy = (q.y - q.py) * damping;
        q.px = q.x; q.py = q.y;
        q.x += vx; q.y += vy + g;
        if (wind) {
          const env = Math.sin(Math.PI * i / (PTS - 1));
          q.x += Math.sin(clock * 1.05 + si * 1.9 + i * .06) * env * S * .34 * dt * dt;
          q.y += Math.sin(clock * .8 + si * 2.7 + i * .11) * env * S * .14 * dt * dt;
        }
      }
      for (const ptr of pointers.values()) if (ptr.s === si) {
        const q = p[ptr.i]; q.x = ptr.x + ptr.ox; q.y = ptr.y + ptr.oy;
      }
      for (let k = 0; k < 14; k++) {
        const back = k & 1;
        for (let n = 0; n < PTS - 1; n++) {
          const i = back ? PTS - 2 - n : n;
          const a = p[i], b = p[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          if (d <= s.seg) continue;       // cord goes slack, never pushes
          const fa = i === 0 || held(si, i) ? 0 : 1, fb = i + 1 === PTS - 1 || held(si, i + 1) ? 0 : 1;
          if (!fa && !fb) continue;
          const f = (d - s.seg) / d / (fa + fb);
          a.x += dx * f * fa; a.y += dy * f * fa; b.x -= dx * f * fb; b.y -= dy * f * fb;
        }
      }
      for (let i = 1; i < PTS - 1; i++) if (p[i].y < top) p[i].y = p[i].py = top;
    }
  }
  function held(si, i) {
    for (const ptr of pointers.values()) if (ptr.s === si && ptr.i === i) return true;
    return false;
  }

  /* ---------- light and sound ---------- */
  function chime(si, k, vol) {
    const ac = api.audio(); if (!ac) return;
    const now = ac.currentTime;
    if (now - lastChime < .045 || voices > 9) return;
    lastChime = now;
    const f = SCALE[(k + (3 - si) * 2) % SCALE.length];
    for (const [mult, amp, dur] of [[1, 1, .9], [3.01, .16, .3]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f * mult;
      g.gain.setValueAtTime(.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(.0005, vol * amp), now + .012);
      g.gain.exponentialRampToValueAtTime(.0001, now + dur);
      o.connect(g).connect(ac.destination); o.start(now); o.stop(now + dur + .02);
      if (mult === 1) { voices++; o.onended = () => { voices--; }; }
    }
  }
  // light runs both ways along the string from one bulb
  function pulse(si, k, strength) {
    const b = strings[si].bulbs[k];
    b.lit = 1; chime(si, k, .05 * strength);
    if (reduced) {
      for (const d of [-1, 1]) { const n = strings[si].bulbs[k + d]; if (n) n.lit = Math.max(n.lit, .6); }
      return;
    }
    if (pulses.length > 8) pulses.shift();
    pulses.push({ si, k, r: 0, done: 0, strength });
  }
  function pluck(si, i, vx, vy) {
    const p = strings[si].p;
    for (let j = 1; j < PTS - 1; j++) {
      const w = Math.exp(-(((j - i) / 3.2) ** 2));
      if (w < .02) continue;
      p[j].px -= vx * w; p[j].py -= vy * w;
    }
  }
  const nearestBulb = (si, i) => strings[si].bulbs.reduce((best, b, k, a) => Math.abs(b.i - i) < Math.abs(a[best].i - i) ? k : best, 0);

  /* ---------- backdrop (painted once per size) ---------- */
  function paintSky() {
    sky.width = sky.height = canvas.width;
    const g = sky.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#111638'); gr.addColorStop(.45, '#232a58'); gr.addColorStop(.72, '#4a3f6e'); gr.addColorStop(.88, '#8a5873'); gr.addColorStop(1, '#c9785f');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const r = rand(1987);
    for (let i = 0; i < 90; i++) {
      const x = r() * S, y = r() * r() * S * .72, big = r() > .93;
      g.fillStyle = `rgba(255,246,230,${.18 + r() * .5})`;
      g.beginPath(); g.arc(x, y, (big ? 1.4 : .7) * Math.max(.8, S / 480), 0, 7); g.fill();
    }
    // two rows of rooftops with snow on them and a few lit windows
    const row = (base, col, snow, seed, tall, windows) => {
      const q = rand(seed);
      let x = -S * .04;
      while (x < S) {
        const w = S * (.11 + q() * .1), h = S * (.03 + q() * tall), roof = w * (.24 + q() * .18), top = base - h;
        g.fillStyle = col;
        if (q() > .4) g.fillRect(x + w * .68, top - roof * .85, w * .1, roof);
        g.beginPath(); g.moveTo(x, S + 2); g.lineTo(x, top); g.lineTo(x + w / 2, top - roof); g.lineTo(x + w, top); g.lineTo(x + w, S + 2); g.fill();
        g.strokeStyle = snow; g.lineWidth = Math.max(2, S * .008); g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x + w * .03, top); g.lineTo(x + w / 2, top - roof); g.lineTo(x + w * .97, top); g.stroke();
        if (windows) for (let c = 0; c < 2; c++) {
          const lit = q() > .45;
          g.fillStyle = lit ? '#ffcd7a' : 'rgba(150,160,210,.16)';
          const wx = x + w * (.2 + c * .41), wy = top + S * .016, ww = w * .19, wh = S * .032;
          g.fillRect(wx, wy, ww, wh);
          g.fillStyle = col; g.fillRect(wx + ww / 2 - .5, wy, 1, wh); g.fillRect(wx, wy + wh / 2 - .5, ww, 1);
        }
        x += w * .97;
      }
    };
    row(S * .90, '#2b2850', 'rgba(205,205,240,.34)', 71, .06, false);
    row(S * .945, '#15163a', 'rgba(228,230,255,.62)', 233, .045, true);
  }

  /* ---------- drawing ---------- */
  function draw() {
    if (!glows || painted) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sky, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const u = S * (play ? .0185 : .021);       // bulb radius
    const list = [];
    strings.forEach((s, si) => {
      const p = s.p;
      ctx.strokeStyle = 'rgba(6,8,24,.9)'; ctx.lineWidth = Math.max(1.4, S * .004); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
      for (let i = 1; i < PTS - 1; i++) ctx.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
      ctx.lineTo(p[PTS - 1].x, p[PTS - 1].y); ctx.stroke();
      s.bulbs.forEach((b, k) => {
        const q = p[b.i], a = p[b.i - 1], c = p[b.i + 1];
        // hangs off the wire, swinging a little with its own speed
        const ang = clamp(Math.atan2(c.y - a.y, c.x - a.x) * .5 - (q.x - q.px) * .22, -.9, .9);
        const tw = reduced ? 0 : Math.sin(clock * b.speed * 1.7 + b.phase);
        const glow = clamp(.62 + tw * .2 + b.lit * .5, 0, 1.15);
        list.push({ si, k, b, x: q.x, y: q.y, ang, glow, cx: q.x - Math.sin(ang) * u * 1.85, cy: q.y + Math.cos(ang) * u * 1.85 });
      });
    });
    ctx.globalCompositeOperation = 'lighter';
    for (const l of list) {
      const r = u * (3.9 + l.b.lit * 3);
      ctx.globalAlpha = clamp(l.glow * .95, 0, 1);
      ctx.drawImage(glows.get(l.b.col), l.cx - r, l.cy - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const l of list) {
      const k = 1 + l.b.lit * .14, cos = Math.cos(l.ang) * k, sin = Math.sin(l.ang) * k;
      ctx.setTransform(cos * dpr, sin * dpr, -sin * dpr, cos * dpr, l.x * dpr, l.y * dpr);
      ctx.drawImage(body(l.b.col, u), -u * 1.4, -u * .2, u * 2.8, u * 3.5);
      const hot = clamp(l.glow - .7, 0, .6);
      if (hot > .02) {
        ctx.globalAlpha = hot; ctx.fillStyle = '#fff6df';
        ctx.beginPath(); ctx.ellipse(0, u * 1.85, u * .42, u * .75, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (play) {
      if (key.on) {
        const l = list.find(o => o.si === key.s && o.k === key.b);
        if (l) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(l.cx, l.cy, u * 2.4, 0, 7); ctx.stroke(); }
      }
      ctx.font = `400 ${Math.max(12, S * .033)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(244,240,255,.85)';
      ctx.fillText('(run your finger along the lights, or give one a flick)', S / 2, S * .045);
    }
  }

  /* ---------- loop ---------- */
  function frame(now) {
    raf = 0;
    if (dead || !S) return;
    if (!play && last && now - last < 31) { raf = requestAnimationFrame(frame); return; }   // tile: 30fps is plenty
    const dt = last ? Math.min(.05, (now - last) / 1000) : STEP * 2;
    last = now;
    if (!reduced) clock += dt;
    if (!play) { if (!reduced) sway(); }
    else {
      acc += dt;
      while (acc >= STEP) { physics(STEP, reduced ? .8 : .992, !reduced); acc -= STEP; }
    }
    for (const p of pulses) {
      p.r += dt * 17;                  // bulbs per second
      while (p.done < Math.floor(p.r)) {
        p.done++;
        const fade = Math.max(0, 1 - p.done / 13) * p.strength;
        let any = false;
        for (const d of [-1, 1]) {
          const b = strings[p.si].bulbs[p.k + d * p.done];
          if (!b) continue;
          any = true; b.lit = Math.max(b.lit, fade);
          if (fade > .12) chime(p.si, p.k + d * p.done, .035 * fade);
        }
        if (!any) p.r = -1;
      }
    }
    pulses = pulses.filter(p => p.r >= 0 && p.r < 13);
    let lit = false;
    for (const s of strings) for (const b of s.bulbs) if (b.lit > 0) { b.lit = Math.max(0, b.lit - dt * 1.1); lit = true; }
    for (const ptr of pointers.values()) if (ptr.s >= 0) strings[ptr.s].bulbs[nearestBulb(ptr.s, ptr.i)].lit = 1;
    draw();
    // with reduced motion nothing moves on its own, so rest once the response has settled
    let still = reduced && !lit && !pointers.size;
    if (still) for (const s of strings) for (const q of s.p) if (Math.abs(q.x - q.px) + Math.abs(q.y - q.py) > .03) { still = false; break; }
    if (!still && visible && !document.hidden) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function wake() { if (!raf && !dead && visible && !document.hidden && S) raf = requestAnimationFrame(frame); }

  /* ---------- input ---------- */
  const local = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * S / r.width, y: (e.clientY - r.top) * S / r.height }; };
  function nearest(q) {
    let best = null;
    strings.forEach((s, si) => {
      for (let i = 2; i < PTS - 2; i++) {
        // bulbs hang below the cord, so aim a touch under it
        const d = Math.hypot(s.p[i].x - q.x, s.p[i].y + S * .025 - q.y);
        if (!best || d < best.d) best = { si, i, d };
      }
    });
    return best;
  }
  function down(e) {
    if (e.button > 0) return;
    e.preventDefault();
    key.on = false;
    api.audio();
    const q = local(e), n = nearest(q);
    const grab = n && n.d < Math.max(36, S * .12);
    pointers.set(e.pointerId, {
      x: q.x, y: q.y, lx: q.x, ly: q.y, t: e.timeStamp, vx: 0, vy: 0,
      s: grab ? n.si : -1, i: grab ? n.i : 0,
      ox: grab ? strings[n.si].p[n.i].x - q.x : 0, oy: grab ? strings[n.si].p[n.i].y - q.y : 0,
    });
    if (grab) pulse(n.si, nearestBulb(n.si, n.i), 1);
    try { surface.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    wake();
  }
  function move(e) {
    const ptr = pointers.get(e.pointerId);
    if (!ptr) return;
    const q = local(e);
    const dx = q.x - ptr.lx, dy = q.y - ptr.ly;
    const ms = Math.max(8, e.timeStamp - ptr.t);
    ptr.vx = dx / ms; ptr.vy = dy / ms; ptr.t = e.timeStamp;
    ptr.x = q.x; ptr.y = q.y;
    // a held cord stretches only so far, then slips out from under the finger
    if (ptr.s >= 0) {
      const p = strings[ptr.s].p, rest = p[ptr.i];
      const t = ptr.i / (PTS - 1), ay = p[0].y + (p[PTS - 1].y - p[0].y) * t;
      if (Math.abs(q.y + ptr.oy - ay) > S * .26 || Math.abs(q.x + ptr.ox - (p[0].x + (p[PTS - 1].x - p[0].x) * t)) > S * .2) {
        rest.px = rest.x; rest.py = rest.y;
        pulse(ptr.s, nearestBulb(ptr.s, ptr.i), 1);
        ptr.s = -1;
      }
    }
    // brushing past the other strings plucks them
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (S * .03)));
    for (let n = 1; n <= steps; n++) {
      const x = ptr.lx + dx * n / steps, y = ptr.ly + dy * n / steps;
      strings.forEach((s, si) => {
        if (si === ptr.s) return;
        s.bulbs.forEach((b, k) => {
          const c = s.p[b.i];
          if (Math.hypot(c.x - x, c.y + S * .03 - y) > S * .05 || b.lit > .7) return;
          const speed = Math.min(1.6, Math.hypot(ptr.vx, ptr.vy));
          if (!reduced) pluck(si, b.i, clamp(dx / steps, -8, 8) * .16, clamp(dy / steps, -8, 8) * .2 + speed * .5);
          if (speed > .5 && Math.abs(dy) > Math.abs(dx)) pulse(si, k, Math.min(1, speed));
          else { b.lit = 1; chime(si, k, .035); }
        });
      });
    }
    ptr.lx = q.x; ptr.ly = q.y;
    wake();
  }
  function up(e) {
    const ptr = pointers.get(e.pointerId);
    if (!ptr) return;
    pointers.delete(e.pointerId);
    if (ptr.s >= 0) {
      const flick = e.timeStamp - ptr.t < 90 ? Math.hypot(ptr.vx, ptr.vy) : 0;
      if (!reduced && flick > .25) {
        const k = S * .0042;
        pluck(ptr.s, ptr.i, clamp(ptr.vx, -2, 2) * k, clamp(ptr.vy, -2, 2) * k * 1.3);
        pulse(ptr.s, nearestBulb(ptr.s, ptr.i), Math.min(1, .6 + flick * .4));
      }
    }
    wake();
  }
  function keydown(e) {
    const k = e.key, n = () => strings[key.s].bulbs.length;
    if (k === 'ArrowLeft' || k === 'ArrowRight') key.b = clamp(key.b + (k === 'ArrowRight' ? 1 : -1), 0, n() - 1);
    else if (k === 'ArrowUp' || k === 'ArrowDown') { key.s = clamp(key.s + (k === 'ArrowDown' ? 1 : -1), 0, strings.length - 1); key.b = clamp(key.b, 0, n() - 1); }
    else if (k !== ' ' && k !== 'Enter') return;
    e.preventDefault();
    key.on = true;
    if (k === ' ' || k === 'Enter') {
      if (!reduced) pluck(key.s, strings[key.s].bulbs[key.b].i, 0, S * .009);
      pulse(key.s, key.b, 1);
    } else { strings[key.s].bulbs[key.b].lit = 1; chime(key.s, key.b, .035); }
    wake();
  }
  const focus = () => { if (surface.matches(':focus-visible')) { key.on = true; wake(); } };
  const blur = () => { key.on = false; wake(); };
  if (play) {
    surface.addEventListener('pointerdown', down);
    surface.addEventListener('pointermove', move);
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', up);
    surface.addEventListener('keydown', keydown);
    surface.addEventListener('focus', focus);
    surface.addEventListener('blur', blur);
  }

  /* ---------- lifecycle ---------- */
  function resize() {
    const w = root.clientWidth;
    if (!w) return;
    const d = Math.min(play ? 2 : 1.5, window.devicePixelRatio || 1);
    if (w === S && d === dpr) return;
    S = w; dpr = d;
    pointers.clear(); pulses = [];
    canvas.width = canvas.height = Math.round(S * dpr);
    bodyU = 0; build();
    cancelAnimationFrame(painted);
    painted = requestAnimationFrame(() => {
      painted = 0;
      glows ||= paintGlows();
      paintSky(); draw(); wake();
    });
  }
  const ro = new ResizeObserver(resize); ro.observe(root);
  const io = new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting;
    if (visible) wake(); else { cancelAnimationFrame(raf); raf = 0; last = 0; }
  });
  io.observe(root);
  const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; } else wake(); };
  document.addEventListener('visibilitychange', vis);
  document.fonts?.ready.then(() => { if (!dead && S) draw(); });
  resize();

  return {
    destroy() {
      dead = true;
      cancelAnimationFrame(raf); cancelAnimationFrame(painted);
      ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', vis);
      pointers.clear();
      root.textContent = '';
    },
  };
}
