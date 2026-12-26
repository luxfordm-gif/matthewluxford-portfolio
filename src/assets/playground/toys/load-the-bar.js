// Load the bar: drag numbered plates onto a barbell until it weighs what the log asks for.
// Every plate goes on both ends, the bar bends with the load, tap a plate to take it off.

const BAR = 20;
const MIN_LIFT = 40;
// w: thickness, r: half height, both as a share of the square. Competition plate colours.
const PLATES = [
  { kg: 25, w: .058, r: .150, disc: .074, fill: '#d0453c', text: '#fff' },
  { kg: 20, w: .052, r: .138, disc: .071, fill: '#2f62b8', text: '#fff' },
  { kg: 15, w: .048, r: .122, disc: .068, fill: '#f0bd3a', text: '#231a02' },
  { kg: 10, w: .044, r: .106, disc: .065, fill: '#3b8a57', text: '#fff' },
  { kg: 5, w: .040, r: .082, disc: .061, fill: '#ece9e2', text: '#26241f' },
  { kg: 2.5, w: .037, r: .066, disc: .057, fill: '#3a3a40', text: '#fff' },
];
const byKg = new Map(PLATES.map(p => [p.kg, p]));
const COLLAR = .2, HALF = .475, STAND = .135;
const CONFETTI = ['#d0453c', '#2f62b8', '#f0bd3a', '#3b8a57'];
const fmt = n => String(Math.round(n * 100) / 100);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export default function mount(root, api) {
  const play = api.mode === 'play';
  const reduced = !!api.reduced;
  const surface = document.createElement('div');
  surface.style.cssText = 'position:absolute;inset:0;overflow:hidden;border-radius:inherit;outline:none;' +
    (play ? 'touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;' : '');
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  surface.appendChild(canvas);
  let live = null;
  if (play) {
    surface.tabIndex = 0;
    surface.setAttribute('role', 'application');
    surface.setAttribute('aria-label', 'Load the bar. Left and right arrows choose a plate, Space adds it to both ends, Backspace takes the outside plate off.');
    live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    surface.appendChild(live);
  }
  root.appendChild(surface);
  const ctx = canvas.getContext('2d');

  let S = 0, dpr = 1, raf = 0, last = 0, visible = true, dead = false;
  let colors = null, colorsAt = 0;
  let side = [];                      // plates on one end, inside first: {p, x, vx, id}
  let ghost = null;                   // plate under the finger
  let flying = [];                    // plates on their way off
  let bits = [];                      // confetti
  let target = 100, log = [], done = 0, shake = 0, note = '', noteT = 0;
  let bend = 0, bendV = 0;
  let sel = 0, keyFocus = false, clock = 0, uid = 0;

  if (!play) side = [25, 15].map(k => ({ p: byKg.get(k), x: null, vx: 0, id: uid++ }));

  const total = () => BAR + 2 * side.reduce((a, s) => a + s.p.kg, 0);
  const restBend = () => Math.min(1.15, (total() - BAR) / 170) * .062;

  /* ---------- sound ---------- */
  function tone(ac, freq, t, dur, vol, type = 'sine') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .004);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + .02);
  }
  function clank(kg, soft) {
    const ac = api.audio(); if (!ac) return;
    const t = ac.currentTime + .005, base = 520 - kg * 9, v = soft ? .025 : .06;
    [[1, 1, .28], [2.76, .6, .16], [5.4, .35, .08]].forEach(([m, a, d]) => tone(ac, base * m, t, d, v * a));
    tone(ac, 95, t, .12, v * 1.3, 'triangle');
  }
  function fanfare() {
    const ac = api.audio(); if (!ac) return;
    const t = ac.currentTime + .12;
    [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => tone(ac, f, t + i * .085, .5, .045));
  }

  /* ---------- game ---------- */
  function say(s) { if (live) live.textContent = s; }
  function status() {
    const d = target - total();
    if (done > 0) return `Nice. ${fmt(total())} kg logged.`;
    if (noteT > 0) return note;
    if (d < 0) return `${fmt(-d)} kg over. Tap a plate to take it off.`;
    if (d === 0) return 'Spot on.';
    return `${fmt(d)} kg to go`;
  }
  function slotX(i) {                 // centre of the i-th plate, distance from the middle of the bar
    let x = COLLAR + .012;
    for (let k = 0; k < i; k++) x += side[k].p.w + .002;
    return x + side[i].p.w / 2;
  }
  function add(p, fromDist) {
    if (done > 0) return;
    const used = side.reduce((a, s) => a + s.p.w + .002, COLLAR + .012);
    if (used + p.w > HALF + .004) {
      note = 'No room left on the bar.'; noteT = 1.8; shake = reduced ? 0 : .3; say(note); wake(); return;
    }
    const plate = { p, x: 0, vx: 0, id: uid++, landed: false };
    let at = side.findIndex(s => s.p.kg < p.kg);
    if (at < 0) at = side.length;
    side.splice(at, 0, plate);
    const goal = slotX(at);
    plate.x = reduced ? goal : Math.max(goal, fromDist ?? HALF + .06);
    if (reduced) { plate.landed = true; clank(p.kg); }
    noteT = 0;
    check(); wake();
  }
  function remove(plate, dirX, dirY) {
    if (done > 0) return;
    const i = side.indexOf(plate); if (i < 0) return;
    const d = plate.x;
    side.splice(i, 1);
    if (!reduced) flying.push({ p: plate.p, d, y: 0, vx: dirX ?? .5, vy: dirY ?? -.7, a: 1 });
    clank(plate.p.kg, true);
    noteT = 0; bendV -= reduced ? 0 : .12;
    check(); wake();
  }
  function check() {
    const t = total();
    if (t === target) {
      done = 2.1; log.push(t); if (log.length > 4) log.shift();
      fanfare();
      if (!reduced) for (let i = 0; i < 46; i++) {
        const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = .45 + Math.random() * .75;
        bits.push({ x: .5 + (Math.random() - .5) * .2, y: .3, vx: Math.cos(a) * v * .8, vy: Math.sin(a) * v,
          r: .007 + Math.random() * .008, c: CONFETTI[i % 4], spin: Math.random() * 6, t: 0 });
      }
      say(`${fmt(t)} kilos. Target hit and logged.`);
    } else say(`${fmt(t)} kilos on the bar, target ${fmt(target)}. ${status()}`);
  }
  function nextTarget() {
    // always more than what's on the bar, so a win never turns into "over";
    // once the bar is heavy, strip it and start again
    if (total() > 120) {
      // the plates fly off rather than blink out
      if (!reduced) side.forEach((s, i) => flying.push({ p: s.p, d: s.x, y: 0, vx: .35 + i * .08, vy: -.7, a: 1 }));
      clank(side[0].p.kg, true);
      side.length = 0;
    }
    const low = Math.max(50, total() + 10);
    let n = target;
    while (n === target) n = low + 5 * Math.floor(Math.random() * ((170 - low) / 5 + 1));
    target = n;
    say(`New target ${fmt(target)} kilos.`);
  }

  /* ---------- geometry ---------- */
  // Height of the bar at signed distance x from the middle (share of S). Ends droop past the stands.
  function barY(x, b) {
    const a = STAND, ax = Math.abs(x), lift = b * .13;
    if (ax <= a) return -lift * (1 - (ax / a) ** 2);
    const s = 2 * lift / a, L = HALF - a, u = ax - a, q = (b - s * L) / (L * L);
    return s * u + q * u * u;
  }
  const barSlope = (x, b) => (barY(x + .004, b) - barY(x - .004, b)) / .008;
  const layout = () => play ? { barAt: .54, floor: .725, scale: 1 } : { barAt: .43, floor: .685, scale: 1.02 };

  /* ---------- drawing ---------- */
  function token(now) {
    if (!colors || now - colorsAt > 500) {
      colorsAt = now;
      colors = {};
      for (const k of ['bg', 'paper', 'ink', 'muted', 'muted-strong', 'line']) colors[k] = api.color('--' + k) || '#888';
    }
    return colors;
  }
  const px = v => v * S;
  const font = (w, size) => `${w} ${Math.max(12, size)}px Inter, system-ui, sans-serif`;
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }
  function text(s, x, y, size, weight, color, align = 'center') {
    ctx.font = font(weight, size); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }

  function edgePlate(p, cx, cy, angle, k) {
    const w = px(p.w) * k, h = px(p.r) * 2 * k;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    ctx.fillStyle = p.fill; rr(-w / 2, -h / 2, w, h, w * .32); ctx.fill();
    // rounded-rim shading
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.26)');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.stroke();
    const size = clamp(S * .036, 12, 20);
    ctx.font = font(700, size); ctx.fillStyle = p.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const s = fmt(p.kg);
    if (ctx.measureText(s).width > w - 4) ctx.rotate(-Math.PI / 2);
    ctx.fillText(s, 0, .5);
    ctx.restore();
  }
  function facePlate(p, x, y, r) {
    ctx.fillStyle = p.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.lineWidth = Math.max(1, r * .05); ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(x, y, r * .8, 0, 7); ctx.stroke();
    text(fmt(p.kg), x, y + .5, r * (p.kg === 2.5 ? .56 : .66), 700, p.text);
  }

  function drawBar(c, L) {
    const b = bend, y0 = px(L.barAt), cx = S / 2 + (shake > 0 ? Math.sin(shake * 60) * shake * S * .03 : 0);
    const k = L.scale;
    const X = d => cx + px(d) * k;
    const Y = d => y0 + px(barY(d, b)) * k;

    // floor shadow and stands
    ctx.fillStyle = 'rgba(0,0,0,.09)';
    ctx.beginPath(); ctx.ellipse(S / 2, px(L.floor), px(.42) * k, px(.014), 0, 0, 7); ctx.fill();
    for (const s of [-1, 1]) {
      const x = X(s * STAND), top = Y(s * STAND), bottom = px(L.floor);
      const post = ctx.createLinearGradient(x - px(.014), 0, x + px(.014), 0);
      post.addColorStop(0, '#6d6a65'); post.addColorStop(1, '#46443f');
      ctx.fillStyle = post;
      rr(x - px(.012), top, px(.024), bottom - top, px(.005)); ctx.fill();
      rr(x - px(.048), bottom - px(.016), px(.096), px(.02), px(.008)); ctx.fill();
      ctx.fillStyle = '#57544f';           // J-hook
      rr(x - px(.026), top + px(.006), px(.052), px(.018), px(.006)); ctx.fill();
      rr(x + s * px(.02) - px(.006), top - px(.02), px(.012), px(.04), px(.005)); ctx.fill();
    }

    // shaft, then sleeves
    const stroke = (from, to, width, color) => {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const d = from + (to - from) * i / 40; i ? ctx.lineTo(X(d), Y(d)) : ctx.moveTo(X(d), Y(d)); }
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    };
    stroke(-HALF, HALF, px(.017) * k, '#8d9096');
    stroke(-HALF, HALF, px(.005) * k, '#d6d8dc');
    for (const s of [-1, 1]) {
      stroke(s * COLLAR, s * HALF, px(.03) * k, '#a2a5ab');
      stroke(s * (COLLAR + .006), s * (HALF - .006), px(.008) * k, '#dfe1e4');
    }
    // knurling
    ctx.strokeStyle = 'rgba(40,42,48,.35)'; ctx.lineWidth = 1;
    for (const s of [-1, 1]) for (let d = .035; d < .11; d += .009) {
      ctx.beginPath(); ctx.moveTo(X(s * d) - 1.5, Y(s * d) - px(.007)); ctx.lineTo(X(s * d) + 1.5, Y(s * d) + px(.007)); ctx.stroke();
    }
    // inside collars
    for (const s of [-1, 1]) {
      const d = s * COLLAR;
      ctx.save(); ctx.translate(X(d), Y(d)); ctx.rotate(Math.atan(barSlope(d, b)));
      ctx.fillStyle = '#74777e'; rr(-px(.009) * k, -px(.034) * k, px(.018) * k, px(.068) * k, px(.006)); ctx.fill();
      ctx.restore();
    }
    for (const plate of side) for (const s of [-1, 1]) {
      if (ghost && ghost.plate === plate && ghost.moved) continue;
      const d = s * plate.x;
      edgePlate(plate.p, X(d), Y(d), Math.atan(barSlope(d, b)), k);
    }
    for (const f of flying) for (const s of [-1, 1]) {
      ctx.globalAlpha = Math.max(0, f.a);
      edgePlate(f.p, X(s * f.d), y0 + px(f.y), s * (1 - f.a) * 1.4, k);
      ctx.globalAlpha = 1;
    }
  }

  const rackPos = i => ({ x: px(.5 + (i - 2.5) * .158), y: px(.835) });

  function draw(now) {
    const c = token(now), L = layout();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);

    if (!play) {
      drawBar(c, L);
      text(`${fmt(total())} kg`, S / 2, px(.80), S * .1, 800, c.ink);
      return;
    }

    const t = total(), over = t > target;
    text(S < 300 ? '(drag plates on, tap to remove)' : '(drag a plate onto the bar, tap one to take it off)', S / 2, px(.055), S * .033, 400, c['muted-strong']);
    text(`Target ${fmt(target)} kg`, S / 2, px(.14), S * .045, 600, c['muted-strong']);
    // the logged number
    const big = S * .135;
    ctx.font = font(800, big); const num = fmt(t), nw = ctx.measureText(num).width;
    ctx.font = font(600, big * .42); const uw = ctx.measureText(' kg').width;
    const nx = (S - nw - uw) / 2;
    text(num, nx, px(.233), big, 800, over ? '#d0453c' : c.ink, 'left');
    text(' kg', nx + nw, px(.252), big * .42, 600, c['muted-strong'], 'left');
    if (done > 0) {                     // tick
      const tx = nx - px(.075), ty = px(.233);
      ctx.fillStyle = '#3b8a57'; ctx.beginPath(); ctx.arc(tx, ty, px(.038), 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = px(.01); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(tx - px(.017), ty); ctx.lineTo(tx - px(.004), ty + px(.014)); ctx.lineTo(tx + px(.019), ty - px(.013)); ctx.stroke();
    }
    text(status(), S / 2, px(.325), S * .038, 500, done > 0 || over ? c.ink : c['muted-strong']);

    drawBar(c, L);

    // rack
    ctx.fillStyle = c.line; ctx.fillRect(px(.04), px(.743), px(.92), 1);
    PLATES.forEach((p, i) => {
      const q = rackPos(i);
      if (keyFocus && i === sel) {
        ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, px(p.disc) + 4, 0, 7); ctx.stroke();
      }
      facePlate(p, q.x, q.y, px(p.disc));
    });
    const line = log.length ? `Logged  ${log.map(v => fmt(v) + ' kg').join('  ·  ')}` : `The bar alone is ${BAR} kg`;
    text(line, S / 2, px(.955), S * .033, 500, c['muted-strong']);

    for (const b of bits) {
      ctx.save(); ctx.translate(px(b.x), px(b.y)); ctx.rotate(b.spin + b.t * 7);
      ctx.globalAlpha = clamp((1.6 - b.t) * 2, 0, 1); ctx.fillStyle = b.c;
      ctx.fillRect(-px(b.r), -px(b.r) * .5, px(b.r) * 2, px(b.r));
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (ghost && ghost.moved) {
      ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.arc(ghost.x + 3, ghost.y - px(.05) + 8, px(ghost.p.disc) * 1.15, 0, 7); ctx.fill();
      facePlate(ghost.p, ghost.x, ghost.y - px(.05), px(ghost.p.disc) * 1.15);
    }
  }

  /* ---------- loop ---------- */
  function step(dt) {
    let moving = false;
    clock += dt;
    if (!play && !reduced) {
      // a slow settle-and-lift, like someone has just unracked it
      bend = restBend() * (1 + .42 * Math.sin(clock * 2.1) * (.72 + .28 * Math.sin(clock * .55)));
      moving = true;
    } else if (reduced) bend = restBend();
    else {
      bendV += ((restBend() - bend) * 210 - bendV * 7) * dt;
      bend += bendV * dt;
      if (Math.abs(bendV) > .0015 || Math.abs(restBend() - bend) > .0004) moving = true;
      else { bend = restBend(); bendV = 0; }
    }
    side.forEach((s, i) => {
      const goal = slotX(i);
      if (s.x === null) { s.x = goal; s.landed = true; }
      if (reduced) { s.x = goal; return; }
      if (!s.landed) {                 // slides down the sleeve, gathering speed
        s.vx -= 4.5 * dt; s.x += s.vx * dt; moving = true;
        if (s.x <= goal) { s.x = goal; s.landed = true; s.vx = 0; bendV += .05 + s.p.kg * .006; clank(s.p.kg); }
      } else if (Math.abs(s.x - goal) > .0005) { s.x += (goal - s.x) * Math.min(1, dt * 18); moving = true; }
      else s.x = goal;
    });
    for (const f of flying) { f.vy += 2.6 * dt; f.d += f.vx * dt * .5; f.y += f.vy * dt * .6; f.a -= dt * 2.4; }
    flying = flying.filter(f => f.a > 0);
    for (const b of bits) { b.t += dt; b.vy += 1.5 * dt; b.vx *= 1 - dt * 1.4; b.x += b.vx * dt; b.y += b.vy * dt; }
    bits = bits.filter(b => b.t < 1.6);
    if (shake > 0) { shake = Math.max(0, shake - dt); moving = true; }
    if (noteT > 0) { noteT -= dt; moving = true; }
    if (done > 0) { done -= dt; moving = true; if (done <= 0) { done = 0; nextTarget(); } }
    return moving || flying.length || bits.length;
  }
  function frame(now) {
    raf = 0;
    if (dead || !S) return;
    if (!play && last && now - last < 31) { raf = requestAnimationFrame(frame); return; }   // tile: 30fps is plenty
    const dt = last ? Math.min(.033, (now - last) / 1000) : .016;
    last = now;
    const moving = step(dt);
    draw(now);
    if (moving && visible && !document.hidden) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function wake() { if (!raf && !dead && visible && !document.hidden) raf = requestAnimationFrame(frame); }

  /* ---------- input ---------- */
  const local = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * S / r.width, y: (e.clientY - r.top) * S / r.height }; };
  function plateAt(q) {
    const L = layout();
    let best = null, bd = 1e9;
    for (const plate of side) for (const s of [-1, 1]) {
      const x = S / 2 + px(s * plate.x), y = px(L.barAt + barY(s * plate.x, bend));
      const dx = Math.abs(q.x - x), dy = Math.abs(q.y - y);
      // thin plates get a finger-sized strip
      if (dx <= Math.max(px(plate.p.w) / 2, 12) && dy <= Math.max(px(plate.p.r) + 6, 24) && dx < bd) { best = plate; bd = dx; }
    }
    return best;
  }
  function down(e) {
    if (ghost || e.button > 0) return;
    e.preventDefault();
    keyFocus = false;
    api.audio();
    const q = local(e);
    let i = -1;
    if (q.y > px(.755) && q.y < px(.92)) i = clamp(Math.round((q.x / S - .5) / .158 + 2.5), 0, 5);
    if (i >= 0) ghost = { p: PLATES[i], x: q.x, y: q.y, sx: q.x, sy: q.y, moved: false, id: e.pointerId };
    else {
      const plate = plateAt(q);
      if (!plate || done > 0) { wake(); return; }
      ghost = { p: plate.p, plate, x: q.x, y: q.y, sx: q.x, sy: q.y, moved: false, id: e.pointerId };
    }
    try { surface.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    wake();
  }
  function move(e) {
    if (!ghost || e.pointerId !== ghost.id) return;
    const q = local(e);
    ghost.x = q.x; ghost.y = q.y;
    if (Math.hypot(q.x - ghost.sx, q.y - ghost.sy) > 8) ghost.moved = true;
    wake();
  }
  function up(e) {
    if (!ghost || e.pointerId !== ghost.id) return;
    const g = ghost; ghost = null;
    if (e.type === 'pointercancel') { wake(); return; }
    const onBar = g.y - px(.05) < px(.72) && g.y > px(.2);
    if (g.plate) {
      if (!g.moved) remove(g.plate, .45, -.8);
      else if (!onBar) remove(g.plate, .15, .2);
    } else if (!g.moved) add(g.p);
    else if (onBar) add(g.p, Math.abs(g.x / S - .5));
    wake();
  }
  function key(e) {
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowLeft') { sel = (sel + (k === 'ArrowRight' ? 1 : 5)) % 6; say(`${fmt(PLATES[sel].kg)} kilo plate`); }
    else if (k === ' ' || k === 'Enter' || k === 'ArrowUp') { if (!e.repeat) add(PLATES[sel]); }
    else if (k === 'Backspace' || k === 'Delete' || k === 'ArrowDown') { if (side.length) remove(side[side.length - 1]); }
    else return;
    e.preventDefault(); keyFocus = true; wake();
  }
  const focus = () => { if (surface.matches(':focus-visible')) { keyFocus = true; wake(); } };
  const blur = () => { keyFocus = false; wake(); };
  if (play) {
    surface.addEventListener('pointerdown', down);
    surface.addEventListener('pointermove', move);
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', up);
    surface.addEventListener('keydown', key);
    surface.addEventListener('focus', focus);
    surface.addEventListener('blur', blur);
  }

  /* ---------- lifecycle ---------- */
  function resize() {
    const w = root.clientWidth;
    if (!w) return;
    S = w; dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(S * dpr);
    if (!raf) { side.forEach((s, i) => { if (s.x === null) { s.x = slotX(i); s.landed = true; } }); if (!bend) bend = restBend(); draw(performance.now()); }
    wake();
  }
  const ro = new ResizeObserver(resize); ro.observe(root);
  const io = new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting;
    if (visible) wake(); else { cancelAnimationFrame(raf); raf = 0; last = 0; }
  });
  io.observe(root);
  const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; } else wake(); };
  document.addEventListener('visibilitychange', vis);
  const repaint = () => { colors = null; if (!raf && S) draw(performance.now()); };
  const mo = new MutationObserver(repaint);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const mq = matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', repaint);
  document.fonts?.ready.then(() => { if (!dead) repaint(); });
  resize();

  return {
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      mq.removeEventListener('change', repaint);
      document.removeEventListener('visibilitychange', vis);
      root.textContent = '';
    },
  };
}
