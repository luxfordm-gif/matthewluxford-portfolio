// Load the bar: drag plates onto a barbell until it weighs what the log asks for.
// Every plate goes on both ends, the bar gives under the load, tap a plate to take it off.
// Monochrome on purpose: graphite plates told apart by size, one accent for "too heavy".

const BAR = 20;
// w: thickness, r: half height, disc: rack radius, all as a share of the square
const PLATES = [
  { kg: 25, w: .054, r: .152, disc: .074 },
  { kg: 20, w: .050, r: .136, disc: .070 },
  { kg: 15, w: .046, r: .119, disc: .066 },
  { kg: 10, w: .043, r: .101, disc: .062 },
  { kg: 5, w: .040, r: .080, disc: .058 },
  { kg: 2.5, w: .037, r: .064, disc: .054 },
];
const byKg = new Map(PLATES.map(p => [p.kg, p]));
const COLLAR = .2, HALF = .475, STAND = .135;
const ACCENT = '#b5503f';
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
  let target = 100, log = [], done = 0, note = '', noteT = 0;
  let settle = 0;                     // seconds since the target was hit
  let bend = 0, bendV = 0;
  let sel = 0, keyFocus = false, clock = 0, uid = 0;

  if (!play) side = [25, 15].map(k => ({ p: byKg.get(k), x: null, vx: 0, id: uid++ }));

  const total = () => BAR + 2 * side.reduce((a, s) => a + s.p.kg, 0);
  const restBend = () => Math.min(1.15, (total() - BAR) / 170) * .048;

  /* ---------- sound ---------- */
  function tone(ac, freq, t, dur, vol, type = 'sine') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .005);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + .02);
  }
  // iron on iron: a dull thud with a little ring, lower for heavier plates
  function clank(kg, soft) {
    const ac = api.audio(); if (!ac) return;
    const t = ac.currentTime + .005, base = 300 - kg * 4, v = soft ? .018 : .04;
    tone(ac, base, t, .14, v); tone(ac, base * 2.76, t, .07, v * .3); tone(ac, 80, t, .13, v * 1.4, 'triangle');
  }
  function finish() {                  // one low plate settling
    const ac = api.audio(); if (!ac) return;
    const t = ac.currentTime + .25;
    tone(ac, 98, t, .7, .09, 'triangle'); tone(ac, 196, t, .5, .03); tone(ac, 541, t, .18, .008);
  }

  /* ---------- game ---------- */
  function say(s) { if (live) live.textContent = s; }
  function status() {
    const d = target - total();
    if (done > 0) return 'Logged';
    if (noteT > 0) return note;
    if (d < 0) return `${fmt(-d)} kg over. Tap a plate to remove it.`;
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
      note = 'No room left on the bar'; noteT = 1.8; say(note); wake(); return;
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
  function remove(plate) {
    if (done > 0) return;
    const i = side.indexOf(plate); if (i < 0) return;
    const d = plate.x;
    side.splice(i, 1);
    if (!reduced) flying.push({ p: plate.p, d, a: 1 });
    clank(plate.p.kg, true);
    noteT = 0; bendV -= reduced ? 0 : .05;
    check(); wake();
  }
  function check() {
    const t = total();
    if (t === target) {
      done = 2.4; settle = reduced ? 9 : 0; log.push(t); if (log.length > 4) log.shift();
      finish();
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
  const layout = () => play ? { barAt: .545, floor: .725, grow: 1 } : { barAt: .575, floor: .82, grow: 1.3 };

  /* ---------- drawing ---------- */
  function token(now) {
    if (!colors || now - colorsAt > 500) {
      colorsAt = now;
      colors = {};
      for (const k of ['ink', 'muted', 'muted-strong', 'line']) colors[k] = api.color('--' + k) || '#888';
    }
    return colors;
  }
  const px = v => v * S;
  const font = (w, size) => `${w} ${Math.max(12, size)}px Inter, system-ui, sans-serif`;
  const ease = v => 1 - Math.pow(1 - clamp(v, 0, 1), 3);
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }
  function text(s, x, y, size, weight, color, align = 'center', track = 0) {
    ctx.font = font(weight, size); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.letterSpacing = track + 'px';
    ctx.fillText(s, x, y);
    ctx.letterSpacing = '0px';
  }
  // the weight, with every digit on the same width so it does not jitter as it changes
  function figure(value, cx, cy, size, color, unit) {
    ctx.font = font(600, size);
    const cell = Math.max(...'0123456789'.split('').map(d => ctx.measureText(d).width)) * .96;
    const chars = fmt(value).split('');
    const widths = chars.map(ch => ch === '.' || !play ? ctx.measureText(ch).width : cell);
    const nw = widths.reduce((a, b) => a + b, 0);
    ctx.font = font(500, size * .32);
    const uw = ctx.measureText('kg').width, gap = size * .12;
    let x = cx - (nw + gap + uw) / 2;
    chars.forEach((ch, i) => { text(ch, x + widths[i] / 2, cy, size, 600, color); x += widths[i]; });
    text('kg', x + gap, cy + size * .22, size * .32, 500, unit, 'left');
    return nw + gap + uw;
  }

  // machined graphite, seen edge on: a raised rim each side and a thin engraved number
  function edgePlate(p, cx, cy, angle, k) {
    const w = px(p.w) * k, h = px(p.r) * 2 * k;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#4a4c51'); g.addColorStop(.16, '#2e3034'); g.addColorStop(.5, '#3a3c41'); g.addColorStop(.84, '#232427'); g.addColorStop(1, '#17181a');
    ctx.fillStyle = g; rr(-w / 2, -h / 2, w - 1, h, Math.max(2, w * .14)); ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.11)';
    ctx.fillRect(-w / 2 + 2, -h / 2 + 2, 1, h - 4);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(w / 2 - 4, -h / 2 + 2, 1, h - 4);
    ctx.rotate(-Math.PI / 2);
    text(fmt(p.kg), 0, .5, clamp(S * .033 * k, 12, 18), 400, '#c3c5ca', 'center', .5);
    ctx.restore();
  }
  // the same plate face on, for the rack
  function facePlate(p, x, y, r) {
    const g = ctx.createLinearGradient(x - r * .7, y - r, x + r * .7, y + r);
    g.addColorStop(0, '#45474c'); g.addColorStop(.5, '#2a2c2f'); g.addColorStop(1, '#1c1d20');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x, y, r - .5, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.arc(x, y, r * .8, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.arc(x, y, r * .8 - 1, 0, 7); ctx.stroke();
    text(fmt(p.kg), x, y + .5, r * .52, 500, '#e4e5e8', 'center', .3);
  }

  function drawBar(c, L) {
    const b = bend, y0 = px(L.barAt), k = L.grow;
    const X = d => S / 2 + px(d);
    const Y = d => y0 + px(barY(d, b));
    const thick = play ? 1 : 1.2;

    // the rack: two slim uprights on a floor line
    ctx.fillStyle = c.line; ctx.fillRect(px(.08), Math.round(px(L.floor)), px(.84), 1);
    ctx.fillStyle = c.muted;
    for (const s of [-1, 1]) {
      const x = X(s * STAND), top = Y(s * STAND) + px(.008);
      ctx.fillRect(x - px(.007), top, px(.014), px(L.floor) - top);
      ctx.fillRect(x - px(.038), px(L.floor) - px(.008), px(.076), px(.008));
      rr(x - px(.022), top, px(.044), px(.012), 2); ctx.fill();
    }

    const path = (from, to) => {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const d = from + (to - from) * i / 40; i ? ctx.lineTo(X(d), Y(d)) : ctx.moveTo(X(d), Y(d)); }
    };
    const stroke = (from, to, width, color, dy = 0) => {
      ctx.save(); ctx.translate(0, dy); path(from, to);
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
    };
    // a steel cylinder: dark edge, body, one highlight above centre
    const rod = (from, to, t) => {
      stroke(from, to, t, '#6b6e74');
      stroke(from, to, t * .68, '#a4a7ad', -t * .06);
      stroke(from, to, t * .2, '#e6e8eb', -t * .18);
    };
    rod(-HALF, HALF, px(.015) * thick);
    for (const s of [-1, 1]) rod(s * COLLAR, s * HALF, px(.028) * thick);
    // knurling: fine crossed cuts between the uprights and out to the hands
    const half = px(.0068) * thick, pitch = Math.max(2.5, px(.006));
    ctx.lineWidth = .8; ctx.strokeStyle = 'rgba(30,32,38,.6)';
    ctx.beginPath();
    for (const [from, to] of [[-.12, .12]]) {
      for (let x = px(from); x < px(to); x += pitch) {
        const d = x / S, y = Y(d);
        ctx.moveTo(X(d) - half * .6, y - half); ctx.lineTo(X(d) + half * .6, y + half);
        ctx.moveTo(X(d) + half * .6, y - half); ctx.lineTo(X(d) - half * .6, y + half);
      }
    }
    ctx.stroke();
    // inside collars and end caps
    for (const s of [-1, 1]) for (const [d, w, h] of [[s * COLLAR, .016, .056], [s * (HALF - .005), .01, .034]]) {
      ctx.save(); ctx.translate(X(d), Y(d)); ctx.rotate(Math.atan(barSlope(d, b)));
      const g = ctx.createLinearGradient(0, -px(h) * thick / 2, 0, px(h) * thick / 2);
      g.addColorStop(0, '#d3d5d9'); g.addColorStop(.45, '#94979d'); g.addColorStop(1, '#5b5e64');
      ctx.fillStyle = g; rr(-px(w) / 2, -px(h) * thick / 2, px(w), px(h) * thick, 2); ctx.fill();
      ctx.restore();
    }
    const onBar = (p, d, rot) => edgePlate(p, X(d), Y(d), rot, k);
    side.forEach((plate, i) => {
      if (ghost && ghost.plate === plate && ghost.moved) return;
      // the tile draws its plates thicker, so they stack outwards by the same factor
      const at = COLLAR + .012 + (plate.x - COLLAR - .012) * k;
      for (const s of [-1, 1]) onBar(plate.p, s * at, Math.atan(barSlope(s * at, b)));
    });
    for (const f of flying) {
      ctx.globalAlpha = ease(f.a);
      for (const s of [-1, 1]) onBar(f.p, s * f.d, Math.atan(barSlope(s * f.d, b)));
      ctx.globalAlpha = 1;
    }
  }

  const rackPos = i => ({ x: px(.5 + (i - 2.5) * .158), y: px(.838) });

  function draw(now) {
    const c = token(now), L = layout();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);

    if (!play) {
      drawBar(c, L);
      figure(total(), S / 2, px(.21), S * .15, c.ink, c['muted-strong']);
      return;
    }

    const t = total(), over = t > target;
    text('(drag a plate onto the bar, tap one to remove it)', S / 2, px(.05), S * .032, 400, c['muted-strong']);
    text(`TARGET ${fmt(target)} KG`, S / 2, px(.133), S * .032, 600, c['muted-strong'], 'center', 1.4);
    // the number settles into place when the target is met
    const k = done > 0 && !reduced ? 1 + .06 * (1 - ease(settle / .7)) : 1;
    ctx.save(); ctx.translate(S / 2, px(.225)); ctx.scale(k, k);
    figure(t, 0, 0, S * .13, over ? ACCENT : c.ink, c['muted-strong']);
    ctx.restore();
    // how far along, as a hairline
    const lx = px(.35), lw = px(.3), ly = Math.round(px(.312));
    ctx.fillStyle = c.line; ctx.fillRect(lx, ly, lw, 2);
    ctx.fillStyle = over ? ACCENT : c.ink;
    ctx.fillRect(lx, ly, lw * (done > 0 ? Math.max(.0, ease(settle / .7)) : Math.min(1, t / target)), 2);
    const label = status(), sy = px(.362), size = Math.max(12, S * .033);
    text(label, S / 2, sy, size, 500, done > 0 || over ? c.ink : c['muted-strong']);
    if (done > 0) {                     // a drawn tick beside "Logged"
      const p = ease((settle - .35) / .45);
      ctx.font = font(500, size);
      const x = S / 2 - ctx.measureText(label).width / 2 - size * 1.1;
      const pts = [[x, sy], [x + size * .25, sy + size * .28], [x + size * .75, sy - size * .3]];
      if (p > 0) {
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(...pts[0]);
        const a = Math.min(1, p * 2.5), z = clamp((p - .4) / .6, 0, 1);
        ctx.lineTo(pts[0][0] + (pts[1][0] - pts[0][0]) * a, pts[0][1] + (pts[1][1] - pts[0][1]) * a);
        if (z > 0) ctx.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * z, pts[1][1] + (pts[2][1] - pts[1][1]) * z);
        ctx.stroke();
      }
    }

    drawBar(c, L);

    // rack
    PLATES.forEach((p, i) => {
      const q = rackPos(i);
      if (keyFocus && i === sel) {
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(q.x, q.y, px(p.disc) + 4, 0, 7); ctx.stroke();
      }
      facePlate(p, q.x, q.y, px(p.disc));
    });
    const line = log.length ? `Logged  ${log.map(v => fmt(v) + ' kg').join('   ')}` : `Empty bar ${BAR} kg`;
    text(line, S / 2, px(.95), S * .031, 500, c['muted-strong']);

    if (ghost && ghost.moved) facePlate(ghost.p, ghost.x, ghost.y - px(.05), px(ghost.p.disc) * 1.1);
  }

  /* ---------- loop ---------- */
  function step(dt) {
    let moving = false;
    clock += dt;
    if (!play && !reduced) {
      // a slow settle-and-lift, like someone has just unracked it
      bend = restBend() * (1 + .16 * Math.sin(clock * 1.25));
      moving = true;
    } else if (reduced) bend = restBend();
    else {
      bendV += ((restBend() - bend) * 150 - bendV * 13) * dt;
      bend += bendV * dt;
      if (Math.abs(bendV) > .0015 || Math.abs(restBend() - bend) > .0004) moving = true;
      else { bend = restBend(); bendV = 0; }
    }
    side.forEach((s, i) => {
      const goal = slotX(i);
      if (s.x === null) { s.x = goal; s.landed = true; }
      if (reduced) { s.x = goal; return; }
      if (!s.landed) {                 // slides down the sleeve and seats
        s.x = Math.max(goal, s.x - Math.max(.12, (s.x - goal) * 9) * dt); moving = true;
        if (s.x === goal) { s.landed = true; bendV += .02 + s.p.kg * .002; clank(s.p.kg); }
      } else if (Math.abs(s.x - goal) > .0005) { s.x += (goal - s.x) * Math.min(1, dt * 18); moving = true; }
      else s.x = goal;
    });
    for (const f of flying) { f.d += .3 * dt; f.a -= dt * 3.2; }
    flying = flying.filter(f => f.a > 0);
    if (noteT > 0) { noteT -= dt; moving = true; }
    if (done > 0) { settle += dt; done -= dt; moving = true; if (done <= 0) { done = 0; nextTarget(); } }
    return moving || flying.length;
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
      if (!g.moved || !onBar) remove(g.plate);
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
