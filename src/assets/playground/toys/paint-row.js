// Paint the row: four London townhouses in the snow and a dial that repaints them.
// One full turn clockwise lights the windows; one back puts them out.

const PAINTS = ['#e58f98', '#eab54a', '#7fa284', '#6f93c4', '#cc5a43', '#9a8cc4', '#3f8c8a', '#e9d8bd'];
const DOORS = ['#2f4d7a', '#a8322b', '#2f5c43', '#2b2b30'];
const OFFSET = [0, 1, 3, 4];               // neighbours never match
const STEP = 45;
const SNOW = '#fbfaf7', SNOW_SHADE = '#d9e0ea', TRIM = '#f7f0e2', IRON = '#23252b', GREEN = '#2f5c3f', RED = '#b8362c';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (v, n) => ((v % n) + n) % n;
const hex = h => h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number);
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };

export default function mount(root, api) {
  const play = api.mode === 'play', reduced = api.reduced;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  const g = cv.getContext('2d');
  root.appendChild(cv);
  let surface, hint;
  if (play) {
    surface = document.createElement('div');
    surface.style.cssText = 'position:absolute;inset:0;touch-action:none;outline:none;-webkit-user-select:none;user-select:none';
    surface.tabIndex = 0;
    surface.setAttribute('role', 'slider');
    surface.setAttribute('aria-label', 'Paint dial. Arrow keys or space repaint the houses; a full turn lights the windows.');
    surface.setAttribute('aria-valuemin', '1');
    surface.setAttribute('aria-valuemax', String(PAINTS.length));
    hint = document.createElement('div');
    hint.style.cssText = 'position:absolute;left:0;right:0;top:4%;text-align:center;font:500 13px/1.4 Inter,system-ui,sans-serif;color:var(--dark);pointer-events:none';
    hint.textContent = '(turn the dial all the way round)';
    surface.appendChild(hint);
    root.appendChild(surface);
  }

  const base = play ? 752 : 884;           // pavement line, in a 1000 square
  const dial = { x: 500, y: 876, r: 92 };
  let size = 0, raf = 0, dead = false, visible = true, now = performance.now(), prev = now;
  let angle = 0, shown = 0, turn = 0, step = 0, lit = !play, night = play ? 0 : 1, focus = false;
  let dragging = false;
  // each house keeps its old coat while the new one rolls down over it
  const houses = OFFSET.map((o) => ({ from: PAINTS[o], to: PAINTS[o], t: 1, delay: 0 }));
  const flakes = Array.from({ length: 70 }, (_, i) => ({ x: (i * 137.5) % 1000, y: (i * 251.3) % 1000, r: 2 + (i % 4), v: 18 + (i % 7) * 5, p: i }));

  const ctxRect = (x, y, w, h, c, r = 0) => { g.fillStyle = c; g.beginPath(); r ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
  const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const glow = (x, y, r, a) => {
    if (a <= .01) return;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,190,90,${a})`); gr.addColorStop(1, 'rgba(255,190,90,0)');
    ctxRect(x - r, y - r, r * 2, r * 2, gr);
  };

  // how lit a window is: they come on one after another
  const on = i => clamp(night * 2.4 - (mod(i * 7, 17) / 17) * 1.4, 0, 1);
  let win = 0;

  function sash(x, y, w, h, arched, tree) {
    const a = on(++win), r = arched ? w / 2 : 3;
    const pane = mix(mix('#7f93ab', '#44546e', night), '#ffd27a', a);
    glow(x + w / 2, y + h / 2, w * 1.25, a * .3);
    ctxRect(x - 7, y - 7, w + 14, h + 12, TRIM, [r + 7, r + 7, 3, 3]);
    ctxRect(x, y, w, h, pane, [r, r, 1, 1]);
    if (a < 1) { g.globalAlpha = .28 * (1 - a); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 4, y + h * .62); g.lineTo(x + w * .6, y + (arched ? r * .4 : 4)); g.lineTo(x + w * .85, y + (arched ? r * .4 : 4)); g.lineTo(x + 4, y + h * .9); g.fill(); g.globalAlpha = 1; }
    if (tree) {
      g.fillStyle = mix('#2c4a40', GREEN, a);
      g.beginPath(); g.moveTo(x + w / 2, y + h * .3); g.lineTo(x + w * .82, y + h * .9); g.lineTo(x + w * .18, y + h * .9); g.fill();
      [[.5, .48, RED], [.4, .72, '#ffe9a8'], [.62, .7, RED], [.5, .28, '#ffe9a8']].forEach(p => disc(x + w * p[0], y + h * p[1], 3.4, p[2]));
    } else if (a > 0) {                     // curtains
      g.globalAlpha = a; g.fillStyle = '#c0563c';
      for (const s of [0, 1]) { const e = x + s * w, d = s ? -1 : 1; g.beginPath(); g.moveTo(e, y + (arched ? r : 2)); g.quadraticCurveTo(e + d * w * .34, y + h * .32, e + d * w * .1, y + h * .62); g.lineTo(e + d * w * .2, y + h); g.lineTo(e, y + h); g.fill(); }
      g.globalAlpha = 1;
    }
    ctxRect(x + w / 2 - 2, y, 4, h, TRIM);
    ctxRect(x, y + h / 2 - 3, w, 6, TRIM);
    ctxRect(x - 11, y + h + 3, w + 22, 9, SNOW_SHADE, 3);
    ctxRect(x - 11, y + h, w + 22, 8, SNOW, 4);
  }

  // gable outlines, from the left eave to the right, over a house w wide
  function gable(kind, x, w, y) {
    const c = x + w / 2;
    g.lineTo(x, y);
    if (kind === 0) {                       // bell
      g.bezierCurveTo(x + w * .2, y - 6, x + w * .2, y - 40, x + w * .24, y - 66);
      g.bezierCurveTo(x + w * .3, y - 126, x + w * .7, y - 126, x + w * .76, y - 66);
      g.bezierCurveTo(x + w * .8, y - 40, x + w * .8, y - 6, x + w, y);
    } else if (kind === 1) {                // stepped
      const s = [[0, -34], [.17, -34], [.17, -70], [.33, -70], [.33, -108], [.67, -108], [.67, -70], [.83, -70], [.83, -34], [1, -34]];
      s.forEach(p => g.lineTo(x + w * p[0], y + p[1]));
      g.lineTo(x + w, y);
    } else if (kind === 2) {                // pointed
      g.lineTo(c, y - 122); g.lineTo(x + w, y);
    } else {                                // neck
      g.quadraticCurveTo(x + w * .24, y - 6, x + w * .24, y - 46);
      g.lineTo(x + w * .24, y - 86); g.quadraticCurveTo(c, y - 140, x + w * .76, y - 86);
      g.lineTo(x + w * .76, y - 46); g.quadraticCurveTo(x + w * .76, y - 6, x + w, y);
    }
  }

  function house(i) {
    const h = houses[i], w = 226, x = 48 + i * w;
    const top = base - [392, 430, 372, 408][i];
    const front = () => { g.beginPath(); g.moveTo(x, base); gable(i, x, w, top); g.lineTo(x + w, base); g.closePath(); };

    // chimney behind the gable
    const cx = x + (i % 2 ? 18 : w - 54);
    ctxRect(cx, top - 76, 36, 90, '#8e4a3a');
    ctxRect(cx + 5, top - 92, 10, 18, '#b4654a'); ctxRect(cx + 21, top - 92, 10, 18, '#b4654a');
    ctxRect(cx - 4, top - 80, 44, 10, SNOW, 5);

    // the paint: old coat, then the new one rolling down
    front(); g.fillStyle = h.from; g.fill();
    if (h.t > 0) {
      const e = 1 - Math.pow(1 - clamp(h.t, 0, 1), 3), y0 = top - 150, ly = y0 + (base - y0) * e;
      g.save(); front(); g.clip();
      ctxRect(x, y0, w, ly - y0, h.to);
      if (h.t < 1) {
        for (let k = 0; k < 6; k++) disc(x + 18 + k * 38, ly, 19, h.to);
        ctxRect(x + 31, ly, 12, 26, h.to, 6); ctxRect(x + 150, ly, 10, 38, h.to, 5);
      }
      g.restore();
    }
    ctxRect(x + w - 10, top, 10, base - top, 'rgba(40,20,30,.14)');

    // snow along the gable
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, top); gable(i, x, w, top);
    g.strokeStyle = SNOW_SHADE; g.lineWidth = 19; g.stroke();
    g.save(); g.translate(0, -5); g.strokeStyle = SNOW; g.lineWidth = 15; g.stroke(); g.restore();

    // attic window
    sash(x + w / 2 - 25, top - 44, 50, 66, true, false);
    // cornice with icicles
    ctxRect(x, top + 40, w, 12, TRIM);
    g.fillStyle = SNOW;
    for (let k = 0; k < 11; k++) { const ix = x + 12 + k * 20 + (k % 3) * 3; g.beginPath(); g.moveTo(ix - 4, top + 50); g.lineTo(ix + 4, top + 50); g.lineTo(ix, top + 60 + ((k * 7 + i * 3) % 4) * 4); g.fill(); }

    const floor = top + 88;
    sash(x + 34, floor, 60, 84, false, i === 2);
    sash(x + w - 94, floor, 60, 84, false, i === 0);

    // ground floor
    const gy = base - 162, shop = i === 1 || i === 3, left = i === 3;
    const dx = shop ? (left ? x + 20 : x + w - 86) : (i ? x + w - 98 : x + 26);
    if (shop) {
      const sx = left ? x + 100 : x + 18, sw = 108, a = on(++win);
      glow(sx + sw / 2, gy + 80, 110, a * .38);
      ctxRect(sx - 6, gy + 34, sw + 12, 100, TRIM, 4);
      ctxRect(sx, gy + 40, sw, 88, mix(mix('#7f93ab', '#44546e', night), '#ffd98c', a));
      // presents and a little tree in the window
      [[10, 28, RED], [44, 22, '#2f4d7a'], [74, 34, GREEN]].forEach(([px, ph, c]) => {
        ctxRect(sx + px, gy + 128 - ph, 24, ph, c, 2); ctxRect(sx + px + 10, gy + 128 - ph, 4, ph, '#ffe6a3'); disc(sx + px + 12, gy + 126 - ph, 5, '#ffe6a3');
      });
      ctxRect(sx + sw / 2 - 2, gy + 40, 4, 40, TRIM);
      for (let k = 0; k < 6; k++) {          // striped awning
        const c = k % 2 ? TRIM : (i === 1 ? '#3f6d9e' : RED), ax = sx - 12 + k * 22;
        g.fillStyle = c; g.beginPath(); g.moveTo(ax + 6, gy + 6); g.lineTo(ax + 6 + 20, gy + 6); g.lineTo(ax + 22, gy + 40); g.lineTo(ax, gy + 40); g.fill();
        g.beginPath(); g.arc(ax + 11, gy + 40, 11, 0, Math.PI); g.fill();
      }
      ctxRect(sx - 8, gy, sw + 16, 11, SNOW, 6);
    } else {
      sash(i ? x + 30 : x + w - 100, gy + 28, 68, 92, false, false);
      const bx = i ? x + 20 : x + w - 110;   // window box
      ctxRect(bx + 8, gy + 128, 72, 18, IRON, 3);
      for (let k = 0; k < 6; k++) disc(bx + 14 + k * 12, gy + 127, 10, GREEN);
      for (let k = 0; k < 3; k++) disc(bx + 22 + k * 25, gy + 124, 4.5, RED);
    }

    // door with fanlight and wreath
    const a = on(++win);
    ctxRect(dx - 9, gy + 2, 84, 160, TRIM, [42, 42, 0, 0]);
    ctxRect(dx, gy + 11, 66, 151, DOORS[i], [33, 33, 0, 0]);
    g.fillStyle = mix('#8fa1b8', '#ffd27a', a);
    g.beginPath(); g.arc(dx + 33, gy + 44, 26, Math.PI, 0); g.fill();
    g.strokeStyle = TRIM; g.lineWidth = 3;
    for (const t of [.25, .5, .75]) { g.beginPath(); g.moveTo(dx + 33, gy + 44); g.lineTo(dx + 33 - Math.cos(t * Math.PI) * 26, gy + 44 - Math.sin(t * Math.PI) * 26); g.stroke(); }
    g.strokeStyle = GREEN; g.lineWidth = 9; g.beginPath(); g.arc(dx + 33, gy + 82, 17, 0, 7); g.stroke();
    ctxRect(dx + 26, gy + 96, 14, 7, RED, 3);
    disc(dx + 52, gy + 118, 4.5, '#e6c268');
    ctxRect(dx + 17, gy + 122, 32, 6, '#e6c268', 2);
    ctxRect(dx - 14, base - 8, 94, 10, SNOW, 5);
  }

  function lamp(x) {
    glow(x, base - 190, 110, night * .6);
    ctxRect(x - 5, base - 166, 10, 196, IRON, 3); ctxRect(x - 12, base + 20, 24, 14, IRON, 4);
    g.fillStyle = IRON; g.beginPath(); g.moveTo(x - 22, base - 212); g.lineTo(x + 22, base - 212); g.lineTo(x + 14, base - 164); g.lineTo(x - 14, base - 164); g.fill();
    g.fillStyle = mix('#cfd8e4', '#ffe2a0', night);
    g.beginPath(); g.moveTo(x - 15, base - 207); g.lineTo(x + 15, base - 207); g.lineTo(x + 9, base - 170); g.lineTo(x - 9, base - 170); g.fill();
    ctxRect(x - 25, base - 222, 50, 11, IRON, 4); ctxRect(x - 20, base - 231, 40, 12, SNOW, 7);
    g.fillStyle = RED; g.beginPath(); g.moveTo(x, base - 150); g.lineTo(x - 20, base - 160); g.lineTo(x - 18, base - 138); g.lineTo(x, base - 150); g.lineTo(x + 20, base - 160); g.lineTo(x + 18, base - 138); g.fill();
    disc(x, base - 150, 6, '#8f241d');
  }

  function scene() {
    const sky = g.createLinearGradient(0, 0, 0, base);
    sky.addColorStop(0, mix('#a9c8e6', '#1d2a4d', night));
    sky.addColorStop(1, mix('#f3e3dc', '#8d7298', night));
    ctxRect(0, 0, 1000, base, sky);
    // sun by day, moon by night
    const mx = 866, my = play ? 176 : 190;
    glow(mx, my, 90, .25 + night * .1);
    disc(mx, my, 34, mix('#fff1c9', '#f4f1e4', night));
    disc(mx - 16, my - 10, 30 * night, mix('#a9c8e6', '#2b3359', night));
    // far rooftops
    g.fillStyle = mix('#c2cde0', '#3c3f63', night);
    g.beginPath(); g.moveTo(0, base);
    const far = [430, 380, 380, 340, 400, 400, 310, 360, 360, 420, 330, 390, 390, 350];
    far.forEach((h, i) => { const x = i * 74, y = base - h - 110; g.lineTo(x, y); g.lineTo(x + 37, y - (i % 3 ? 0 : 40)); g.lineTo(x + 74, y); });
    g.lineTo(1000, base); g.fill();
    // bare trees at both ends
    g.strokeStyle = mix('#8d7b78', '#2c2538', night); g.lineCap = 'round';
    for (const [x, d] of [[14, 1], [986, -1]]) {
      const b = (x1, y1, x2, y2, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x + d * x1, base - y1); g.lineTo(x + d * x2, base - y2); g.stroke(); };
      b(0, 0, 8, 340, 16); b(6, 200, 46, 300, 8); b(8, 270, -20, 390, 8); b(8, 340, 34, 430, 6); b(30, 270, 58, 278, 4); b(22, 390, 14, 448, 4);
    }

    win = 0;
    for (let i = 0; i < 4; i++) house(i);

    // pavement, kerb, road
    ctxRect(0, base, 1000, 44, mix('#eef0f4', '#c4c3da', night));
    ctxRect(0, base + 40, 1000, 12, mix('#c7ccd6', '#8a89a6', night));
    ctxRect(0, base + 52, 1000, 1000 - base - 52, mix('#a3aab8', '#454763', night));
    g.fillStyle = mix('#e8ebf1', '#8f8fb0', night);
    g.beginPath(); g.moveTo(0, base + 52);
    for (let x = 0; x <= 1000; x += 100) g.quadraticCurveTo(x + 50, base + 76 + (x % 300) / 25, x + 100, base + 56);
    g.lineTo(1000, base + 52); g.fill();
    for (let i = 0; i < 4; i++) glow(161 + i * 226, base + 26, 80, night * .22);

    // potted firs, bollards, lamps
    for (const x of [278, 724]) {
      ctxRect(x - 17, base - 6, 34, 30, '#a5523c', [2, 2, 8, 8]);
      for (const [y, w] of [[6, 27], [28, 22], [48, 16]]) {
        g.fillStyle = GREEN; g.beginPath(); g.moveTo(x - w, base - y); g.lineTo(x, base - y - 40); g.lineTo(x + w, base - y); g.fill();
        g.strokeStyle = SNOW; g.lineWidth = 4; g.beginPath(); g.moveTo(x - w + 4, base - y - 2); g.quadraticCurveTo(x, base - y - 9, x + w - 4, base - y - 2); g.stroke();
      }
      disc(x, base - 90, 6, '#f1c552');
    }
    for (const x of [172, 396, 604, 828]) { ctxRect(x - 6, base + 2, 12, 40, IRON, 5); disc(x, base + 2, 7, SNOW); }
    lamp(58); lamp(942);
  }

  function drawDial() {
    const { x, y, r } = dial, ink = api.color('--ink'), paper = api.color('--paper'), line = api.color('--line');
    disc(x, y + 7, r + 16, 'rgba(10,10,20,.22)');
    disc(x, y, r + 16, paper);
    g.lineCap = 'butt';
    // how far round: the outer ring fills as you turn
    g.lineWidth = 6; g.strokeStyle = line; g.beginPath(); g.arc(x, y, r + 8, 0, 7); g.stroke();
    if (turn > .5) { g.strokeStyle = '#eea63a'; g.beginPath(); g.arc(x, y, r + 8, -Math.PI / 2, -Math.PI / 2 + turn / 360 * Math.PI * 2); g.stroke(); }
    const rad = a => (a - 90) * Math.PI / 180;
    g.save(); g.translate(x, y); g.rotate(shown * Math.PI / 180);
    PAINTS.forEach((c, i) => {
      // turning clockwise brings the next paint round to the pointer
      g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r - 2, rad(-i * STEP - STEP / 2), rad(-i * STEP + STEP / 2)); g.fill();
    });
    g.strokeStyle = paper; g.lineWidth = 3;
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(rad(i * STEP + STEP / 2)) * r, Math.sin(rad(i * STEP + STEP / 2)) * r); g.stroke(); }
    disc(0, 0, r * .56, paper);
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; disc(Math.cos(a) * r * .46, Math.sin(a) * r * .46, 3, line); }
    disc(0, -r * .3, 7, ink);
    g.restore();
    disc(x, y, 9, line);
    g.fillStyle = ink; g.strokeStyle = paper; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x - 15, y - r - 22); g.lineTo(x + 15, y - r - 22); g.lineTo(x, y - r + 6); g.closePath(); g.stroke(); g.fill();
    if (focus) { g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r + 26, 0, 7); g.stroke(); }
  }

  function draw() {
    if (!size) return;
    g.setTransform(size / 1000, 0, 0, size / 1000, 0, 0);
    g.save();
    if (!play) { g.translate(500, 1000); g.scale(1.07, 1.07); g.translate(-500, -1000); }
    if (hint) hint.style.color = night > .45 ? '#fff' : 'var(--dark)';   // plain words on the sky
    scene();
    g.restore();
    const t = reduced ? 0 : now / 1000;
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath();
    for (const f of flakes) {
      const y = mod(f.y + t * f.v, 1000), x = mod(f.x + Math.sin(t * .6 + f.p) * 14, 1000);
      g.moveTo(x + f.r, y); g.arc(x, y, f.r, 0, 7);
    }
    g.fill();
    if (play) drawDial();
  }

  function loop(ts) {
    raf = 0;
    if (dead || !visible || document.hidden) return;
    // nothing being turned: 30fps is plenty for snow and slow repaints
    if ((!play || (!dragging && shown === angle && night === (lit ? 1 : 0) && houses.every(h => h.t >= 1))) && ts - prev < 32) {
      raf = requestAnimationFrame(loop); return;
    }
    now = ts;
    const dt = clamp(ts - prev, 0, 64); prev = ts;
    let busy = false;
    for (const h of houses) {
      if (h.delay > 0) { h.delay -= dt; busy = true; }
      else if (h.t < 1) { h.t = Math.min(1, h.t + dt / (play ? 420 : 1100)); busy = true; }
    }
    const goal = lit ? 1 : 0;
    if (night !== goal) { night = goal > night ? Math.min(1, night + dt / 1400) : Math.max(0, night - dt / 900); busy = true; }
    if (shown !== angle) {
      shown += (angle - shown) * (dragging ? 1 : 1 - Math.exp(-dt / 70));
      if (Math.abs(angle - shown) < .2) shown = angle;
      busy = true;
    }
    if (!play && !reduced && ts >= nextCoat) { nextCoat = ts + 3200; step++; repaint(140); }
    draw();
    if (busy || !reduced) raf = requestAnimationFrame(loop);
  }
  let nextCoat = now + 2000;
  const kick = () => { if (!raf && !dead) { prev = performance.now(); raf = requestAnimationFrame(loop); } };

  function repaint(stagger) {
    houses.forEach((h, i) => {
      const c = PAINTS[mod(step + OFFSET[i], PAINTS.length)];
      if (c === h.to) return;
      if (h.t > .5) h.from = h.to;
      h.to = c;
      h.t = reduced ? 1 : 0; h.delay = reduced ? 0 : i * stagger;
      if (reduced) h.from = c;
    });
  }

  // --- sound
  function tone(freq, at, dur, vol, type) {
    const ac = api.audio(); if (!ac) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + .004);
    v.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur + .02);
  }
  let lastClick = 0;
  function click() {
    const t = performance.now(); if (t - lastClick < 45) return; lastClick = t;
    const scale = [392, 440, 494, 587, 659, 784, 880, 988];
    tone(2100, 0, .018, .035, 'square');
    tone(scale[mod(step, 8)], .004, .11, .05, 'sine');
  }

  function setAngle(a) {
    const d = a - angle;
    if (!d) return;
    angle = a;
    turn = clamp(turn + d, 0, 360);
    if (!lit && turn >= 359.5) {
      lit = true; hint.textContent = '(turn it back to switch them off)';
      [523, 659, 784, 1047].forEach((f, i) => tone(f, .08 + i * .11, .7, .04, 'sine'));
    } else if (lit && turn <= .5) {
      lit = false; hint.textContent = '(turn the dial all the way round)';
      tone(330, .05, .3, .04, 'sine');
    }
    const s = Math.round(angle / STEP);
    if (s !== step) { step = s; repaint(55); click(); }
    surface.setAttribute('aria-valuenow', String(mod(step, 8) + 1));
    surface.setAttribute('aria-valuetext', `Colour set ${mod(step, 8) + 1} of 8, ${lit ? 'windows lit' : 'windows dark'}`);
    if (reduced) { shown = angle; night = lit ? 1 : 0; }
    kick();
  }
  const snap = () => setAngle(Math.round(angle / STEP) * STEP);

  if (play) {
    let id = null, last = 0, lastX = 0, onDial = false, moved = 0;
    const local = e => { const b = surface.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * 1000, y: (e.clientY - b.top) / b.height * 1000 }; };
    const bearing = p => Math.atan2(p.y - dial.y, p.x - dial.x) * 180 / Math.PI;
    surface.addEventListener('pointerdown', e => {
      if (id !== null) return;
      const p = local(e);
      id = e.pointerId; surface.setPointerCapture(id); e.preventDefault();
      surface.focus({ preventScroll: true, focusVisible: false }); focus = false;
      onDial = Math.hypot(p.x - dial.x, p.y - dial.y) < dial.r * 1.6;
      last = bearing(p); lastX = p.x; moved = 0; dragging = true; kick();
    });
    surface.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      const p = local(e);
      let d;
      if (onDial) { const b = bearing(p); d = mod(b - last + 180, 360) - 180; last = b; }
      else d = (p.x - lastX) * .45;          // a swipe anywhere spins it too
      lastX = p.x; moved += Math.abs(d);
      setAngle(angle + d);
    });
    const up = e => {
      if (e.pointerId !== id) return;
      id = null; dragging = false;
      if (e.type === 'pointerup' && moved < 6 && onDial) setAngle(Math.round(angle / STEP) * STEP + (local(e).x < dial.x ? -STEP : STEP));
      else snap();
    };
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', up);
    surface.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowUp: 1, ' ': 1, Enter: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); focus = true;
      setAngle(Math.round(angle / STEP) * STEP + d * STEP); draw();
    });
    surface.addEventListener('blur', () => { focus = false; draw(); });
    surface.setAttribute('aria-valuenow', '1');
  }

  const resize = () => {
    const s = Math.round(root.clientWidth * Math.min(2, window.devicePixelRatio || 1));
    if (!s || s === size) return;
    size = cv.width = cv.height = s;
    draw();
  };
  const ro = new ResizeObserver(resize); ro.observe(root);
  const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible) kick(); });
  io.observe(root);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', onVis);
  const mo = new MutationObserver(() => draw());
  mo.observe(document.documentElement, { attributes: true });
  resize(); kick();

  return {
    destroy() {
      dead = true; cancelAnimationFrame(raf); raf = 0;
      ro.disconnect(); io.disconnect(); mo.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      root.textContent = '';
    }
  };
}
