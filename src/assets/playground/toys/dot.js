// Dot: a ball of ordered-dither dots with two solid eyes.
// Drawn on a tiny grid (N x N) and scaled up with hard edges.

const N = 96;                 // dots across the square
const R = 27;                 // ball radius, in dots
const CX = N / 2, CY = 52;    // where it rests
const FLOOR = CY + R + 5;
const HOLD_MS = 550, WAKE_MS = 3000, NOD_MS = 20000;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// 8 x 8 Bayer thresholds, 0..1
const BAYER = (() => {
  let m = [[0]];
  for (let n = 1; n < 8; n *= 2) {
    const o = [];
    for (let y = 0; y < n * 2; y++) {
      o.push([]);
      for (let x = 0; x < n * 2; x++) o[y].push(4 * m[y % n][x % n] + [[0, 2], [3, 1]][y / n | 0][x / n | 0]);
    }
    m = o;
  }
  return Float32Array.from(m.flat(), v => (v + .5) / 64);
})();
const hash = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

function rgb(str, fallback) {
  str = (str || '').trim();
  let m = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  }
  m = str.match(/^rgba?\(\s*(\d+)[, ]+(\d+)[, ]+(\d+)/);
  return m ? [+m[1], +m[2], +m[3]] : fallback;
}
const pack = c => (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0;

export default function mount(root, api) {
  const reduced = !!api.reduced;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;touch-action:pan-y;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;border-radius:12px;';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'button');
  canvas.setAttribute('aria-label', 'Dot, a ball with two eyes. Space to poke it, hold space to send it to sleep, left and right arrows to stretch it.');
  canvas.className = 'toy-dot';
  const ringCss = document.createElement('style');
  ringCss.textContent = '.toy-dot:focus-visible{outline:2px solid var(--ink);outline-offset:-2px}';
  root.appendChild(ringCss);
  root.appendChild(canvas);
  const g = canvas.getContext('2d');
  const small = document.createElement('canvas');
  small.width = small.height = N;
  const sg = small.getContext('2d');
  const img = sg.createImageData(N, N);
  const px = new Uint32Array(img.data.buffer);

  let raf = 0, visible = true, dead = false, last = 0;
  let size = 0;
  const now = () => performance.now();

  // light and gaze, both in -1..1
  let tx = -.45, ty = -.55, lx = tx, ly = ty;
  let gx = 0, gy = 0, gtx = 0, gty = 0;
  const trail = [];                       // the eyes look where the finger was a moment ago
  let pointerSeen = -1e9, attention = now();
  // body
  let pull = 0, pullV = 0, pullTo = 0;    // sideways stretch
  let squash = 0, squashV = 0;
  let scatter = 0, scatterV = 0;
  let cross = 0, crossUntil = 0;
  let night = false, dusk = 0;
  let blinkAt = now() + 2400, blinkFrom = -1e9, glanceAt = now() + 1600;
  let doubleBlink = false, lids = 1, doze = 0, startled = 0;
  // input
  let press = null, holdTimer = 0, wakeTimer = 0, keyTimer = 0;
  let lastDir = 0, swing = 0, turns = [];

  // ---------- theme ----------
  let theme = null, themeAt = -1e9;
  function colours() {
    if (theme && now() - themeAt < 800) return theme;
    themeAt = now();
    const ink = rgb(api.color('--ink'), [10, 10, 10]);
    const paper = rgb(api.color('--paper'), [255, 255, 255]);
    const muted = rgb(api.color('--muted'), [154, 149, 141]);
    const darkTheme = ink[0] + ink[1] + ink[2] > paper[0] + paper[1] + paper[2];
    theme = {
      darkTheme,
      lo: pack(darkTheme ? [38, 36, 33] : ink),
      hi: pack(darkTheme ? ink : [252, 250, 245]),
      ink: pack(ink), muted: pack(muted),
      black: pack([12, 12, 12]), white: pack([255, 255, 255]),
      sky: pack([14, 14, 13]), moon: pack([243, 236, 216]),
      nightLo: pack([34, 33, 31]), nightHi: pack([168, 164, 154]),
    };
    return theme;
  }

  // ---------- drawing ----------
  function put(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < N && y < N) px[y * N + x] = c;
  }
  // a solid pill shape: rectangle with its corners rounded off
  function pill(x0, y0, w, h, r, c, lid) {
    r = Math.min(r, w / 2, h / 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ex = Math.max(r - x - .5, x + .5 - (w - r), 0), ey = Math.max(r - y - .5, y + .5 - (h - r), 0);
      if (ex * ex + ey * ey > r * r + .2) continue;
      if (lid && y < lid(x)) continue;
      put(x0 + x, y0 + y, c);
    }
  }

  function render(t) {
    const C = colours();
    px.fill(0);
    const bayer = (x, y) => BAYER[(y & 7) * 8 + (x & 7)];

    // night sky: a disc that dithers in
    if (dusk > .01) {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const d = Math.hypot(x + .5 - N / 2, y + .5 - N / 2);
        if (d > 47) continue;
        const a = clamp(dusk * 1.3 - d / 47 * .3) ;
        if (a <= bayer(x, y)) continue;
        // a faint ring so the disc still reads on a dark page
        px[y * N + x] = (d > 45.5 && C.darkTheme && bayer(x + 3, y + 1) < .4) ? C.nightLo : C.sky;
      }
      if (dusk > .5) {
        const mx = 27, my = 19;
        for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
          if (x * x + y * y > 52 || (x - 3.6) ** 2 + (y + 2.6) ** 2 < 42) continue;
          put(mx + x, my + y, C.moon);
        }
        [[70, 16, 2], [42, 9, 1], [57, 11, 1], [14, 46, 1], [83, 40, 2], [12, 65, 1], [84, 63, 1], [46, 17, 1], [78, 76, 1], [19, 77, 1]]
          .forEach(([x, y, s], i) => {
            const tw = reduced ? 1 : Math.sin(t / 520 + i * 2.3);
            if (tw < -.82) return;
            put(x, y, C.moon);
            if (s === 2 && tw > .1) { put(x - 1, y, C.moon); put(x + 1, y, C.moon); put(x, y - 1, C.moon); put(x, y + 1, C.moon); }
          });
      }
    }

    // shape
    const breathe = reduced ? 0 : Math.sin(t / (night || doze > .5 ? 900 : 620)) * (night || doze > .5 ? .03 : .012);
    const sq = squash + breathe + doze * .07 + dusk * .05;
    const ap = Math.abs(pull), dir = pull < 0 ? -1 : 1;
    const front = R * (1 + ap * .62 + sq * .5), back = R * (1 - ap * .04 + sq * .5);
    const ry = R * (1 - sq * .7) / (1 + ap * .22);
    const cx = CX + pull * R * .3;
    const cy = CY + (R - ry) * .9 + (reduced ? 0 : doze * Math.max(0, Math.sin(t / 1400)) * 1.5);

    // contact shadow
    const sw = (front + back) / 2 * .86;
    for (let y = -3; y <= 3; y++) for (let x = -Math.ceil(sw) - 8; x <= sw + 8; x++) {
      const gx_ = Math.round(cx - lx * 3 + x), gy_ = FLOOR + y;
      const q = (x / sw) ** 2 + (y / 3.4) ** 2;
      if (q < 1 && bayer(gx_, gy_) < (1 - q) * (C.darkTheme ? .34 : .42) * (1 - dusk * .6)) put(gx_, gy_, C.darkTheme ? C.muted : C.ink);
    }

    // body: each dot is shaded where it belongs, then thrown outwards when scattered
    const Lx = lerp(lx, .6, dusk) * .78, Ly = lerp(ly, -.6, dusk) * .78;
    const Lz = Math.sqrt(Math.max(.12, 1 - Lx * Lx - Ly * Ly));
    const x0 = Math.floor(cx - (dir < 0 ? front : back)) - 1, x1 = Math.ceil(cx + (dir < 0 ? back : front)) + 1;
    const lo = dusk > .5 ? C.nightLo : C.lo, hi = dusk > .5 ? C.nightHi : C.hi;
    for (let y = Math.floor(cy - ry) - 1; y <= cy + ry + 1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + .5 - cx;
      const rx = dx * dir > 0 ? front : back;
      const u = dx / rx;
      // the stretched side necks in a little, like toffee
      const neck = dx * dir > 0 ? 1 - ap * .2 * Math.sin(Math.min(1, Math.abs(u)) * Math.PI) : 1;
      const v = (y + .5 - cy) / (ry * neck);
      const q = u * u + v * v;
      if (q > 1) continue;
      const z = Math.sqrt(1 - q);
      const diff = Math.max(0, u * Lx + v * Ly + z * Lz);
      const spec = Math.pow(diff, 24);
      let light = .06 + diff * diff * .84 + spec * .4;
      light += Math.max(0, -(u * Lx + v * Ly)) * Math.pow(q, 3) * .55; // bounce light on the far rim
      let c = light > bayer(x, y) ? hi : lo;
      if (q > .885) {                                                    // a clean edge
        const lit = u * Lx + v * Ly > .45;
        if (!C.darkTheme || dusk > .5) c = dusk > .5 ? (lit ? hi : lo) : lo;
        else c = lit ? hi : (bayer(x, y) < .55 ? C.muted : lo);
      }
      let ox = x, oy = y;
      if (Math.abs(scatter) > .01) {
        const i = y * N + x, h = hash(i), h2 = hash(i + 7919);
        const a = Math.atan2(v, u) + (h - .5) * 1.8;
        const m = scatter * (2 + h2 * h2 * 17);
        ox += Math.cos(a) * m; oy += Math.sin(a) * m * .8;
      }
      put(ox, oy, c);
    }

    // eyes
    const faceX = cx + gx * 5.5 + pull * R * .24;
    const faceY = cy - 3 + gy * 4 + doze * 2;
    const open = lids;
    const wide = startled > t ? 2 : 0;
    const H = 14 + wide, W = 10;
    [-1, 1].forEach(side => {
      const ex = Math.round(faceX + side * (8 + ap * 2) - W / 2);
      const h = Math.max(0, Math.round(H * open));
      const ey = Math.round(faceY - h / 2 + (1 - open) * 3);
      if (h <= 2) {
        // shut: a contented arc when asleep, a flat bar for a blink
        const asleep = night || doze > .5;
        const dots = [];
        for (let x = 0; x < W; x++) {
          const dip = asleep ? Math.round(2 - ((x - (W - 1) / 2) / (W / 2)) ** 2 * 2) : 0;
          dots.push([ex + x, Math.round(faceY) + 1 + dip], [ex + x, Math.round(faceY) + 2 + dip]);
        }
        dots.forEach(([x, y]) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) put(x + i, y + j, dusk > .5 ? C.nightHi : C.white); });
        dots.forEach(([x, y]) => put(x, y, C.black));
        return;
      }
      // cross: the lid cuts down towards the middle
      const lid = cross > .05 ? x => cross * (side < 0 ? x : W - 1 - x) / (W - 1) * 6 + cross * 1.5 : null;
      pill(ex - 1, ey - 1, W + 2, h + 2, 5, C.black, lid && (x => lid(clamp(x - 1, 0, W - 1))));
      pill(ex, ey, W, h, 4, C.white, lid && (x => lid(x) + 1));
      const pw = 6, ph = Math.max(1, Math.min(h - 2, 9 + wide));
      const bx = ex + Math.round((W - pw) / 2 + clamp(gx * 2.4 - side * cross, -2, 2));
      const by = ey + Math.round((h - ph) / 2 + clamp(gy * 2.4 + cross * 1.5, -2, 2));
      pill(bx, by, pw, ph, 2.5, C.black, lid && (x => lid(clamp(x + bx - ex, 0, W - 1)) + 1 - (by - ey)));
      if (h > 7 && dusk < .5) { put(bx + 1, by + 1, C.white); put(bx + 2, by + 1, C.white); put(bx + 1, by + 2, C.white); put(bx + 2, by + 2, C.white); }
      // brows slant in
      if (cross > .25) {
        for (let x = -1; x <= W; x++) {
          const inward = side < 0 ? x : W - 1 - x;
          const y = Math.round(faceY - H / 2 - 7 + inward * .55 * cross + (1 - cross) * -2);
          put(ex + x, y - 1, C.white);
          put(ex + x, y, C.black); put(ex + x, y + 1, C.black); put(ex + x, y + 2, C.black);
          put(ex + x, y + 3, C.white);
        }
      }
    });

    // a few z's drift up while it sleeps
    if ((night && dusk > .7) || doze > .85) {
      const col = dusk > .5 ? C.moon : C.ink;
      for (let i = 0; i < 3; i++) {
        const k = reduced ? i / 3 + .1 : (t / 2600 + i / 3) % 1;
        const s = 3 + Math.round(k * 2);
        const zx = Math.round(cx + R * .6 + k * 12 + Math.sin(k * 6) * 2), zy = Math.round(cy - R * .75 - k * 20);
        if (k > .82 && bayer(i, i) < .5) continue;
        for (let j = 0; j < s; j++) { put(zx + j, zy, col); put(zx + j, zy + s - 1, col); put(zx + s - 1 - j, zy + j, col); }
      }
    }

    sg.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, size, size);
    g.drawImage(small, 0, 0, size, size);
  }

  // ---------- behaviour ----------
  function update(t, dt) {
    const k = f => 1 - Math.pow(1 - f, dt * 60);
    const idleFor = t - attention;
    const engaged = press || t - pointerSeen < 2500;
    if (!reduced && !engaged && !night && t > glanceAt) {
      // glance about
      const home = Math.random() < .35;
      gtx = home ? 0 : (Math.random() * 2 - 1);
      gty = home ? 0 : (Math.random() * 1.2 - .5);
      glanceAt = t + 1100 + Math.random() * 2200;
    }
    while (trail.length && t - trail[0].t > 170) { const s = trail.shift(); gtx = s.x; gty = s.y; }
    lx += (tx - lx) * (reduced ? 1 : k(.16));
    ly += (ty - ly) * (reduced ? 1 : k(.16));
    gx += (gtx - gx) * (reduced ? 1 : k(.2));
    gy += (gty - gy) * (reduced ? 1 : k(.2));

    const nodding = !reduced && !press && !night && idleFor > NOD_MS;
    doze += ((nodding ? 1 : 0) - doze) * (nodding ? k(.012) : k(.3));

    if (t > crossUntil && !(press && press.rubbing)) cross += (0 - cross) * (reduced ? 1 : k(.08));
    else cross += (1 - cross) * (reduced ? 1 : k(.3));

    // springs, in small steps so they stay calm on a slow frame
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      if (reduced) { pull = pullTo; squash = 0; scatter = 0; break; }
      if (press) { pull += (pullTo - pull) * Math.min(1, h * 22); pullV = 0; }
      else { pullV += (-pull * 210 - pullV * 9) * h; pull += pullV * h; }
      const sqTo = press && !night ? .09 : 0;
      squashV += ((sqTo - squash) * 320 - squashV * 13) * h; squash += squashV * h;
      scatterV += (-scatter * 60 - scatterV * (press && press.rubbing ? 6 : 8.5)) * h; scatter += scatterV * h;
    }

    dusk += ((night ? 1 : 0) - dusk) * (reduced ? 1 : k(.07));

    // lids
    if (!reduced && !night && t > blinkAt) {
      blinkFrom = t;
      doubleBlink = !doubleBlink && Math.random() < .2;
      blinkAt = t + (doubleBlink ? 260 : 2600 + Math.random() * 3200);
    }
    const b = (t - blinkFrom) / 160;
    let want = b >= 0 && b < 1 ? Math.abs(b * 2 - 1) : 1;
    if (night) want = 0;
    else if (doze > .02) want *= 1 - clamp(doze * 1.15 + Math.sin(t / 700) * .12 * (doze < .8 ? 1 : 0));
    lids = reduced || (b >= 0 && b < 1) ? want : lids + (want - lids) * k(.28);
  }

  function frame(t) {
    raf = 0;
    if (dead || !visible || document.hidden) return;
    // left to itself it runs at 30fps; a finger or a moving spring gets every frame
    const idle = !press && Math.abs(pull) + Math.abs(squash) + Math.abs(scatter) < .03;
    if (idle && last && t - last < 32) { wake(); return; }
    const dt = last ? clamp((t - last) / 1000, 0, .05) : 1 / 60;
    last = t;
    const n = now();
    update(n, dt);
    render(n);
    // with reduced motion nothing idles: stop once settled
    const busy = !reduced || press || n - blinkFrom < 250 || Math.abs(gx - gtx) + Math.abs(dusk - (night ? 1 : 0)) + trail.length > .01 || n < crossUntil + 100;
    if (busy) wake(); else last = 0;
  }
  function wake() {
    if (!raf && !dead && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  // ---------- sound ----------
  function tone(f0, f1, dur, vol, type = 'sine', delay = 0) {
    const a = api.audio && api.audio(); if (!a) return;
    const t = a.currentTime + delay, o = a.createOscillator(), v = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + .012); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(v).connect(a.destination); o.start(t); o.stop(t + dur + .02);
  }
  const pip = () => { tone(660, 700, .09, .07); tone(990, 1040, .13, .06, 'sine', .09); };
  const grumble = () => { tone(150, 92, .22, .05, 'triangle'); tone(128, 80, .26, .045, 'triangle', .14); };
  const lullaby = () => { tone(523, 520, .5, .04); tone(392, 388, .8, .035, 'sine', .28); };
  const boing = p => tone(190 + p * 90, 380 + p * 60, .2, .045, 'triangle');

  // ---------- input ----------
  function look(x, y) {
    tx = clamp(x, -1, 1); ty = clamp(y, -1, 1);
    pointerSeen = now();
    if (reduced) { gtx = tx; gty = ty; } else trail.push({ t: now(), x: tx, y: ty });
  }
  function aim(e) {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    look((e.clientX - r.left - r.width * CX / N) / r.width * 1.7, (e.clientY - r.top - r.height * CY / N) / r.height * 1.7);
  }
  function rouse() {
    if (doze > .5) { startled = now() + 500; squashV -= 2.2; blinkFrom = now() + 120; }
    attention = now();
  }
  function sleep() {
    holdTimer = 0;
    if (!press) return;
    if (!night) lullaby();
    night = true; crossUntil = 0;
    gtx = 0; gty = .3; trail.length = 0;
    wake();
  }
  function wakeUp() {
    clearTimeout(wakeTimer); wakeTimer = 0;
    if (!night) return;
    night = false;
    attention = now(); doze = 0;
    startled = now() + 700; blinkFrom = now() + 500; blinkAt = now() + 2500;
    if (!reduced) squashV -= 2;
    wake();
  }
  function begin(x) {
    clearTimeout(wakeTimer); wakeTimer = 0;
    clearTimeout(holdTimer);
    rouse();
    press = { x, last: x, moved: false, rubbing: false, at: now() };
    turns = []; lastDir = 0; swing = 0;
    holdTimer = setTimeout(sleep, HOLD_MS);
    wake();
  }
  // x in ball radii from where the press began
  function drag(x) {
    if (!press) return;
    const d = x - press.last;
    press.last = x;
    const off = x - press.x;
    if (Math.abs(off) > .22 && !press.moved) {
      press.moved = true;
      clearTimeout(holdTimer); holdTimer = 0;
      if (night) wakeUp();
    }
    if (!press.moved) return;
    // a rub is several quick changes of direction
    const dir = Math.sign(d);
    if (dir) {
      if (dir !== lastDir) {
        if (lastDir && swing > .3) turns.push(now());
        lastDir = dir; swing = 0;
      }
      swing += Math.abs(d);
    }
    turns = turns.filter(t => now() - t < 1100);
    if (turns.length >= 3) {
      if (!press.rubbing) grumble();
      press.rubbing = true;
      crossUntil = now() + 1800;
      scatterV += Math.min(Math.abs(d), .8) * 5.5;
      scatterV = Math.min(scatterV, 9);
    }
    pullTo = clamp(off * .6, -.74, .74) * (press.rubbing ? .3 : 1);
    attention = now();
    wake();
  }
  function end(cancelled) {
    if (!press) return;
    clearTimeout(holdTimer); holdTimer = 0;
    const p = press; press = null;
    const stretched = Math.abs(pull);
    pullTo = 0;
    attention = now();
    if (night) {
      if (!cancelled && now() - p.at < 300) { wakeUp(); pip(); }
      else wakeTimer = setTimeout(wakeUp, WAKE_MS);
    } else if (!cancelled) {
      if (!p.moved) {
        blinkFrom = now(); blinkAt = now() + 2500;
        if (!reduced) squashV += 4.6;
        if (now() < crossUntil) grumble(); else pip();
      } else if (!p.rubbing && stretched > .25) {
        boing(stretched);
      }
    }
    wake();
  }

  const ac = new AbortController();
  const on = (t, type, fn, opts) => t.addEventListener(type, fn, { signal: ac.signal, ...opts });
  let pid = null;
  const unit = e => { const r = canvas.getBoundingClientRect(); return (e.clientX - r.left) / (r.width * R / N || 1); };
  on(canvas, 'pointerdown', e => {
    if (e.button > 0 || pid !== null) return;
    pid = e.pointerId;
    try { canvas.setPointerCapture(pid); } catch {}
    aim(e); begin(unit(e));
  });
  on(canvas, 'pointermove', e => { if (e.pointerId === pid) { aim(e); drag(unit(e)); } });
  const up = e => { if (e.pointerId !== pid) return; pid = null; end(e.type !== 'pointerup'); };
  on(canvas, 'pointerup', up);
  on(canvas, 'pointercancel', up);
  on(canvas, 'lostpointercapture', up);
  on(canvas, 'contextmenu', e => e.preventDefault());
  // a mouse elsewhere on the page: it watches, and the light moves
  on(window, 'pointermove', e => {
    if (!visible || pid !== null || e.pointerType !== 'mouse' || reduced) return;
    attention = now(); aim(e); wake();
  }, { passive: true });
  let scrollY = window.scrollY;
  on(window, 'scroll', () => {
    const d = window.scrollY - scrollY;
    scrollY = window.scrollY;
    if (!visible || !d || press || night) return;
    rouse();
    if (!reduced) { gtx = 0; gty = Math.sign(d) * .8; glanceAt = now() + 700; }
    wake();
  }, { passive: true, capture: true });

  // keyboard: space is a finger, arrows are a sideways drag
  let keyDown = false, keyX = 0;
  on(canvas, 'keydown', e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat && !press) { keyDown = true; begin(0); }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (pid !== null || keyDown) return;
      const s = e.key === 'ArrowLeft' ? -1 : 1;
      if (!press) { begin(0); keyX = 0; }
      clearTimeout(holdTimer); holdTimer = 0;
      clearTimeout(keyTimer);
      keyX = s * 1.1;
      look(s, 0);
      drag(keyX);
      keyTimer = setTimeout(() => end(false), 420);
    }
  });
  on(canvas, 'keyup', e => {
    if ((e.key === ' ' || e.key === 'Enter') && keyDown) { e.preventDefault(); keyDown = false; end(false); }
  });
  on(canvas, 'blur', () => { if (keyDown) { keyDown = false; end(true); } });

  function pause() {
    cancelAnimationFrame(raf); raf = 0; last = 0;
    if (press) { pid = null; keyDown = false; end(true); }
  }
  on(document, 'visibilitychange', () => document.hidden ? pause() : wake());
  const io = new IntersectionObserver(es => {
    const v = es[es.length - 1].isIntersecting;
    if (v === visible) return;
    visible = v;
    if (v) { attention = now(); wake(); } else pause();
  });
  io.observe(root);
  const mo = new MutationObserver(() => { theme = null; render(now()); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  function resize() {
    const d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(Math.min(root.clientWidth, root.clientHeight || root.clientWidth) * d);
    if (!w || w === size) return;
    size = canvas.width = canvas.height = w;
    render(now());
  }
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  resize();
  wake();

  return {
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(holdTimer); clearTimeout(wakeTimer); clearTimeout(keyTimer);
      ac.abort(); io.disconnect(); ro.disconnect(); mo.disconnect();
      root.textContent = '';
    },
  };
}
