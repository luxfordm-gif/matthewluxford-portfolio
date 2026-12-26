// Dither torch: the porcelain Mini in ink dots; a torch you drag puts the colour back.

const SRC = new URL('../porcelain/mini-navy.webp', import.meta.url).href;
const BAYER = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,
  3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];

const el = (tag, css) => { const n = document.createElement(tag); if (css) n.style.cssText = css; return n; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Everything heavy is baked in a worker (this same file), and kept for the next
// mount: the wall tile and the overlay share it. Where there's no OffscreenCanvas
// the same work runs here in short idle slices.
const IN_WORKER = typeof document === 'undefined';
const canvas = (w, h) => IN_WORKER ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
const SW = 720, GRID = 22;
const later = fn => window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 80 }) : setTimeout(fn, 16);
const sliced = gen => new Promise((ok, fail) => {
  const step = () => {
    try {
      const t = performance.now();
      let r;
      do r = gen.next(); while (!r.done && performance.now() - t < 5);
      if (r.done) ok(r.value); else later(step);
    } catch (e) { fail(e); }
  };
  later(step);
});

// Cut the car off its pale blue backdrop. Gives the cut-out (with its own soft
// shadow) and, per pixel, what the dots need: lightness, car alpha, shadow.
function* cutOut(img) {
  const W = SW, c = canvas(W, W);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, W);
  yield;
  const id = g.getImageData(0, 0, W, W), d = id.data;
  yield;
  const rows = [];
  for (let y = 0; y < W; y++) {
    const s = [0, 0, 0];
    for (let x = 0; x < 12; x++) for (const xx of [x, W - 1 - x]) for (let k = 0; k < 3; k++) s[k] += d[(y * W + xx) * 4 + k];
    rows.push(s.map(v => v / 24));
    if (!(y % 120)) yield;
  }
  yield;
  const lum = (r, gg, b) => .299 * r + .587 * gg + .114 * b;
  const like = i => {
    const p = i * 4, b = rows[(i / W) | 0], L = lum(d[p], d[p + 1], d[p + 2]), Lb = lum(b[0], b[1], b[2]);
    const k = L / Lb;
    if (k < .48 || k > 1.12) return false;
    const dr = d[p] - b[0] * k, dg = d[p + 1] - b[1] * k, db = d[p + 2] - b[2] * k;
    return Math.hypot(dr, dg, db) < (k > .93 ? 20 : 17);
  };
  const back = new Uint8Array(W * W), stack = [];
  const push = i => { if (!back[i] && like(i)) { back[i] = 1; stack.push(i); } };
  for (let i = 0; i < W; i++) { push(i); push(W * (W - 1) + i); push(i * W); push(i * W + W - 1); }
  yield;
  let n = 0;
  while (stack.length) {
    const i = stack.pop(), x = i % W;
    if (x > 0) push(i - 1); if (x < W - 1) push(i + 1);
    if (i >= W) push(i - W); if (i < W * (W - 1)) push(i + W);
    if (!(++n % 1500)) yield;
  }
  const L = new Float32Array(W * W), A = new Uint8Array(W * W), S = new Float32Array(W * W);
  let x0 = W, y0 = W, x1 = 0, y1 = 0;
  for (let i = 0; i < W * W; i++) {
    const p = i * 4, y = (i / W) | 0, x = i % W;
    L[i] = lum(d[p], d[p + 1], d[p + 2]) / 255;
    if (back[i]) {
      const b = rows[y], sh = clamp((1 - lum(d[p], d[p + 1], d[p + 2]) / lum(b[0], b[1], b[2]) - .035) * 1.25, 0, .7);
      S[i] = sh; d[p] = 30; d[p + 1] = 20; d[p + 2] = 14; d[p + 3] = sh * 255;
    } else {
      A[i] = 1;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (!(i % (W * 16))) yield;
  }
  g.putImageData(id, 0, 0);
  yield;
  // the patches of car the torch has to visit
  const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, step = box.w / GRID, parts = [];
  for (let cy = y0; cy < y1; cy += step) {
    for (let cx = x0; cx < x1; cx += step) {
      let hit = 0, all = 0;
      for (let y = cy | 0; y < cy + step && y < W; y += 3) for (let x = cx | 0; x < cx + step && x < W; x += 3) { all++; hit += A[y * W + x]; }
      if (hit > all * .4) parts.push([(cx + step / 2) / W, (cy + step / 2) / W]);
    }
    yield;
  }
  return { canvas: c, W, L, A, S, box, parts };
}

// decoded and scaled off the main thread where the browser can
async function picture() {
  try {
    const blob = await (await fetch(SRC)).blob();
    return await createImageBitmap(blob, { resizeWidth: SW, resizeHeight: SW, resizeQuality: 'high' });
  } catch (e) {
    const img = new Image();
    img.src = SRC;
    await img.decode();
    return img;
  }
}

// where the photo sits: the car fills most of the square, a little low
function frame(art, size) {
  const b = art.box, s = size * .8 / b.w;
  return { s: s * art.W, x: size / 2 - (b.x + b.w / 2) * s, y: size * .5 - (b.y + b.h / 2) * s };
}

function* dither(art, size, dark, colour) {
  const f = frame(art, size), cell = Math.max(2, Math.round(size / 270));
  const n = Math.ceil(size / cell), low = canvas(n, n);
  const g2 = low.getContext('2d', { willReadFrequently: true });
  g2.fillStyle = colour; g2.fillRect(0, 0, 1, 1);
  const ink = g2.getImageData(0, 0, 1, 1).data.slice(0, 3);
  const id = g2.createImageData(n, n), d = id.data, W = art.W, k = W + 1;
  // local average, to pull edges and detail out of the flat darks
  const sum = new Float64Array(k * k);
  for (let y = 0; y < W; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      row += art.A[i] ? art.L[i] : (dark ? .1 : .85);
      sum[(y + 1) * k + x + 1] = sum[y * k + x + 1] + row;
    }
    if (!(y % 24)) yield;
  }
  const near = (u, w, r) => {
    const a = Math.max(0, u - r), b = Math.min(W, u + r + 1), c = Math.max(0, w - r), e = Math.min(W, w + r + 1);
    return (sum[e * k + b] - sum[c * k + b] - sum[e * k + a] + sum[c * k + a]) / ((b - a) * (e - c));
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // average the few source pixels under this dot
      let v = 0;
      for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
        const u = Math.floor(((x + .25 + sx * .5) * cell - f.x) / f.s * W);
        const w = Math.floor(((y + .25 + sy * .5) * cell - f.y) / f.s * W);
        if (u < 0 || w < 0 || u >= W || w >= W) continue;
        const i = w * W + u;
        if (art.A[i]) {
          const L = clamp((art.L[i] - .5) * 1.15 + .5 + (art.L[i] - near(u, w, 7)) * 1.3, 0, 1);
          v += dark ? .06 + Math.pow(L, 1.5) * .86 : .04 + Math.pow(1 - L, 1.45) * .82;
        } else if (!dark) v += art.S[i] * .8;
      }
      v /= 4;
      if (v > (BAYER[(y & 7) * 8 + (x & 7)] + .5) / 64) {
        const p = (y * n + x) * 4;
        d[p] = ink[0]; d[p + 1] = ink[1]; d[p + 2] = ink[2]; d[p + 3] = 255;
      }
    }
    if (!(y % 4)) yield;
  }
  g2.putImageData(id, 0, 0);
  return { low, side: n * cell };
}

// --- the worker's side
if (IN_WORKER) {
  const drain = gen => { let r; do r = gen.next(); while (!r.done); return r.value; };
  let art = null;
  const load = () => art || (art = picture().then(img => drain(cutOut(img))));
  self.onmessage = async ({ data: m }) => {
    try {
      const a = await load();
      if (m.type === 'art') {
        const bitmap = await createImageBitmap(a.canvas);
        self.postMessage({ n: m.n, out: { canvas: bitmap, W: a.W, box: a.box, parts: a.parts } }, [bitmap]);
      } else {
        const { low, side } = drain(dither(a, m.size, m.dark, m.ink)), bitmap = low.transferToImageBitmap();
        self.postMessage({ n: m.n, out: { low: bitmap, side } }, [bitmap]);
      }
    } catch (e) { self.postMessage({ n: m.n, error: String(e) }); }
  };
}

// --- the page's side
let worker = null, asked = 0;
const waiting = new Map();
function ask(msg) {
  if (worker === null) {
    try {
      if (!window.Worker || !window.OffscreenCanvas) throw 0;
      worker = new Worker(import.meta.url, { type: 'module' });
      worker.onmessage = ({ data }) => {
        const p = waiting.get(data.n); waiting.delete(data.n);
        if (p) data.error ? p.fail(new Error(data.error)) : p.ok(data.out);
      };
      worker.onerror = () => { worker = false; waiting.forEach(p => p.fail(new Error('worker'))); waiting.clear(); };
    } catch (e) { worker = false; }
  }
  if (!worker) return Promise.reject(new Error('no worker'));
  return new Promise((ok, fail) => { const n = ++asked; waiting.set(n, { ok, fail }); worker.postMessage({ ...msg, n }); });
}

let localJob = null;
const localArt = () => localJob || (localJob = picture().then(img => sliced(cutOut(img))).catch(e => { localJob = null; throw e; }));

let artJob = null;
const loadArt = () => artJob || (artJob = ask({ type: 'art' }).catch(localArt).catch(e => { artJob = null; throw e; }));

const baked = new Map();
function loadDots(size, dark, ink) {
  const key = size + '|' + dark + '|' + ink;
  if (!baked.has(key)) {
    if (baked.size > 5) baked.delete(baked.keys().next().value);
    baked.set(key, ask({ type: 'dots', size, dark, ink })
      .catch(() => localArt().then(a => sliced(dither(a, size, dark, ink))))
      .catch(e => { baked.delete(key); throw e; }));
  }
  return baked.get(key);
}

export default function mount(root, api) {
  const play = api.mode === 'play', reduced = api.reduced;
  const START = '(light up the whole car)';
  const cv = el('canvas', 'position:absolute;inset:0;width:100%;height:100%;display:block');
  const g = cv.getContext('2d');
  const dotsFull = el('canvas'), dotsLayer = el('canvas'), colLayer = el('canvas'), carFull = el('canvas');
  root.appendChild(cv);
  let hint, surface;
  if (play) {
    surface = el('div', 'position:absolute;inset:0;touch-action:none;cursor:grab;outline-offset:-3px;-webkit-user-select:none;user-select:none');
    surface.tabIndex = 0;
    surface.setAttribute('role', 'application');
    surface.setAttribute('aria-label', 'Torch over a porcelain Mini. Use the arrow keys to move the torch and light up the whole car. Space starts again.');
    hint = el('div', 'position:absolute;left:0;right:0;top:4%;text-align:center;font:500 13px/1.4 Inter,system-ui,sans-serif;color:var(--muted-strong);pointer-events:none');
    hint.textContent = START;
    surface.appendChild(hint);
    root.appendChild(surface);
  }

  let size = 0, art = null, key = '', dead = false, raf = 0, visible = true, last = 0, t0 = 0;
  let colors = {}, dark = false;
  const pos = { x: .38, y: .52 }, to = { x: .38, y: .52 };

  const readColors = () => {
    colors = { bg: api.color('--bg').trim(), ink: api.color('--ink').trim() };
    const c = el('canvas'); c.width = c.height = 1;
    const x = c.getContext('2d'); x.fillStyle = colors.bg; x.fillRect(0, 0, 1, 1);
    const [r, gg, b] = x.getImageData(0, 0, 1, 1).data;
    dark = r + gg + b < 384;
  };

  let job = 0, ready = false;
  const seen = new Set();
  let won = false, full = 0;

  function buildArt() {
    if (!art || !size) return;
    readColors();
    const mine = ++job, s = size;
    loadDots(s, dark, colors.ink).then(({ low, side }) => {
      if (dead || mine !== job) return;
      for (const c of [dotsFull, dotsLayer, colLayer, carFull]) c.width = c.height = s;
      const df = dotsFull.getContext('2d'); df.imageSmoothingEnabled = false;
      df.drawImage(low, 0, 0, side, side);
      const f = frame(art, s), cf = carFull.getContext('2d');
      cf.imageSmoothingQuality = 'high';
      cf.drawImage(art.canvas, f.x, f.y, f.s, f.s);
      ready = true; draw();
      if (!play && !reduced) kick();
    });
  }

  // tick off the patches under the solid part of the beam
  function mark() {
    if (won || !ready) return;
    const f = frame(art, size), x = pos.x * size, y = pos.y * size, r = radius() * .84;
    art.parts.forEach((p, i) => { if (!seen.has(i) && Math.hypot(f.x + p[0] * f.s - x, f.y + p[1] * f.s - y) < r) seen.add(i); });
    if (seen.size < art.parts.length * .97) return;
    won = true;
    if (reduced) full = 1;
    hint.textContent = '(all lit. tap to switch off)';
    const ac = api.audio(); if (!ac) return;
    [784, 988, 1175, 1568].forEach((hz, i) => {
      const t = ac.currentTime + i * .09, o = ac.createOscillator(), v = ac.createGain();
      o.type = 'sine'; o.frequency.value = hz;
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.04, t + .008);
      v.gain.exponentialRampToValueAtTime(.0001, t + .6);
      o.connect(v).connect(ac.destination); o.start(t); o.stop(t + .65);
    });
  }

  function reset() {
    won = false; seen.clear();
    if (reduced) full = 0;
    hint.textContent = START;
    draw(); kick();
  }

  const radius = () => size * .23;

  function pool(ctx, x, y, r, stops) {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }

  // the warm spill, squeezed to an oval near an edge so it always fades out
  // inside the stage and is never sliced off
  function spill(x, y, R, stops) {
    const x0 = Math.max(0, x - R), x1 = Math.min(size, x + R), y0 = Math.max(0, y - R), y1 = Math.min(size, y + R);
    g.save();
    g.translate((x0 + x1) / 2, (y0 + y1) / 2);
    g.scale((x1 - x0) / (2 * R), (y1 - y0) / (2 * R));
    pool(g, 0, 0, R, stops);
    g.restore();
  }

  function draw() {
    if (!size) return;
    g.clearRect(0, 0, size, size);       // the plate behind shows through
    if (!ready) return;
    const x = pos.x * size, y = pos.y * size, r = radius();
    g.globalAlpha = 1 - full;
    spill(x, y, r * 1.28, dark
      ? [[0, 'rgba(255,196,110,.30)'], [.62, 'rgba(255,170,80,.20)'], [.84, 'rgba(255,150,60,.09)'], [1, 'rgba(255,150,60,0)']]
      : [[0, 'rgba(255,206,120,.38)'], [.62, 'rgba(255,192,96,.36)'], [.84, 'rgba(255,184,90,.20)'], [1, 'rgba(255,184,90,0)']]);
    g.globalAlpha = 1;
    const mask = [[0, '#000'], [.74, '#000'], [1, 'rgba(0,0,0,0)']];
    const dl = dotsLayer.getContext('2d');
    dl.globalCompositeOperation = 'copy'; dl.drawImage(dotsFull, 0, 0);
    dl.globalCompositeOperation = 'destination-out'; pool(dl, x, y, r, mask);
    g.globalAlpha = 1 - full;
    g.drawImage(dotsLayer, 0, 0);
    const cl = colLayer.getContext('2d');
    cl.globalCompositeOperation = 'source-over'; cl.clearRect(0, 0, size, size);
    pool(cl, x, y, r, mask);
    cl.globalCompositeOperation = 'source-in'; cl.drawImage(carFull, 0, 0);
    // warm light on the paint, strongest at the edge of the beam
    cl.globalCompositeOperation = 'source-atop';
    pool(cl, x, y, r, [[0, 'rgba(255,190,90,0)'], [.55, 'rgba(255,180,80,.04)'], [1, 'rgba(255,150,40,.42)']]);
    g.drawImage(colLayer, 0, 0);
    if (full > 0) { g.globalAlpha = full; g.drawImage(carFull, 0, 0); }
    g.globalAlpha = 1 - full;
    drawTorch(x, y, r);
    g.globalAlpha = 1;
  }

  // Where the torch sits for the spot it is lighting: its lens a little way back
  // from the spot, the body trailing down and out to whichever side has room.
  // swing: 0 = held on the right, 1 = on the left (it rolls over on the way).
  let swing = 0, side = 0;
  const torch = new Image();
  torch.onload = () => { if (!dead) draw(); };
  torch.src = new URL('torch.svg', import.meta.url).href;   // drawn as supplied

  function pickSide() { if (pos.x > .53) side = 1; else if (pos.x < .47) side = 0; }

  function drawTorch(x, y, r) {
    if (!torch.complete || !torch.naturalWidth) return;
    const len = size * .33, gap = size * (play ? .215 : .27), k = swing;
    const unit = len / 202;                       // lens to tail is 202 units of the drawing
    // flatten out near the floor so the tail never leaves the stage
    const sin = Math.min(Math.sin(40 * Math.PI / 180), Math.max(.1, (size * .93 - y) / (gap + len)));
    const bx = Math.sqrt(1 - sin * sin) * Math.cos(Math.PI * k), by = sin;
    const a = Math.atan2(by, bx), back = Math.hypot(bx, by) * (gap + len) - len;
    let lx = x + Math.cos(a) * back, ly = y + Math.sin(a) * back;
    // and a last nudge, whatever the angle
    const pad = 40 * unit, fit = (l, t) => l - Math.max(0, t - (size - pad)) + Math.max(0, pad - t);
    lx = fit(lx, lx + Math.cos(a) * len); ly = fit(ly, ly + Math.sin(a) * len);

    // the beam: out of the lens, opening onto the lit spot
    const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy);
    if (d > size * .06 && back > 0) {
      const nx = -dy / d, ny = dx / d;
      const gr = g.createLinearGradient(lx, ly, x, y);
      gr.addColorStop(0, dark ? 'rgba(255,224,160,.085)' : 'rgba(255,196,80,.09)');
      gr.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = gr;
      // nested cones, so the beam has no hard edge
      for (let i = 0; i < 7; i++) {
        const w = r * (.3 + i * .1), m = (10 + i * 3.6) * unit;
        g.beginPath();
        g.moveTo(lx + nx * m, ly + ny * m); g.lineTo(x + nx * w, y + ny * w);
        g.lineTo(x - nx * w, y - ny * w); g.lineTo(lx - nx * m, ly - ny * m);
        g.fill();
      }
    }

    g.save();
    g.translate(lx, ly); g.rotate(a);             // turned about its lens
    const roll = Math.cos(Math.PI * k);
    g.scale(unit, unit * (Math.abs(roll) < .12 ? (roll < 0 ? -.12 : .12) : roll));
    g.imageSmoothingQuality = 'high';
    g.drawImage(torch, -29, -56, 240, 112);
    g.restore();
  }

  function drift(now) {
    const t = (now - t0) / 1000;
    to.x = pos.x = .39 - Math.cos(t * .42) * .12;      // the torch stays on the right
    to.y = pos.y = .47 + Math.sin(t * .66) * .07;
  }

  function loop(now) {
    raf = 0;
    if (dead || !visible || document.hidden) return;
    let more = false;
    if (!play) {
      more = true;
      if (now - last < 32) {      // 30fps is plenty for a drift
        raf = requestAnimationFrame(loop); return; }
      drift(now);
    } else {
      const k = reduced ? 1 : 1 - Math.exp(-Math.min(64, now - last) / 55);
      pos.x += (to.x - pos.x) * k; pos.y += (to.y - pos.y) * k;
      more = Math.hypot(to.x - pos.x, to.y - pos.y) > .001;
      mark();
      pickSide();
      if (swing !== side) {
        const d = reduced ? 1 : Math.min(64, now - last) / 240;
        swing = side ? Math.min(1, swing + d) : Math.max(0, swing - d);
        more = true;
      }
      const goal = won ? 1 : 0;
      if (full !== goal) {
        const d = Math.min(64, now - last) / 700;
        full = goal ? Math.min(1, full + d) : Math.max(0, full - d * 2);
        more = true;
      }
    }
    last = now;
    draw();
    if (more) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(loop); };

  // --- sound: a small dry tick, like a torch switch
  let travelled = 0, lastTick = 0;
  function tick(dist) {
    travelled += dist;
    const now = performance.now();
    if (travelled < .085 || now - lastTick < 75) return;
    travelled = 0; lastTick = now;
    const ac = api.audio(); if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), v = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1500 + Math.random() * 260, t);
    o.frequency.exponentialRampToValueAtTime(620, t + .03);
    v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.035, t + .003);
    v.gain.exponentialRampToValueAtTime(.0001, t + .045);
    o.connect(v).connect(ac.destination); o.start(t); o.stop(t + .05);
  }

  function aim(x, y) {
    x = clamp(x, .1, .9); y = clamp(y, .16, .72);
    tick(Math.hypot(x - to.x, y - to.y));
    to.x = x; to.y = y;
    if (reduced) { pos.x = x; pos.y = y; pickSide(); swing = side; mark(); }
    kick();
  }

  if (play) {
    let id = null;
    const at = e => {
      const b = surface.getBoundingClientRect();
      // on touch the light rides above the finger so it can be seen
      const lift = e.pointerType === 'touch' ? .12 : 0;
      aim((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height - lift);
    };
    surface.addEventListener('pointerdown', e => {
      if (won) reset();
      id = e.pointerId; surface.setPointerCapture(id); surface.style.cursor = 'grabbing';
      travelled = 1; at(e); e.preventDefault(); surface.focus({ preventScroll: true, focusVisible: false });
    });
    surface.addEventListener('pointermove', e => { if (e.pointerId === id) at(e); });
    const up = e => { if (e.pointerId === id) { id = null; surface.style.cursor = 'grab'; } };
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', up);
    surface.addEventListener('keydown', e => {
      if (won && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); reset(); return; }
      const s = .06, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (!m) return;
      e.preventDefault(); travelled = 1; aim(to.x + m[0], to.y + m[1]);
    });
  }

  const resize = () => {
    const s = Math.round(root.clientWidth * Math.min(2, window.devicePixelRatio || 1));
    if (!s || s === size) return;
    size = cv.width = cv.height = s;
    readColors(); buildArt(); draw();
  };
  const ro = new ResizeObserver(resize); ro.observe(root);
  const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible && !play && !reduced) kick(); });
  io.observe(root);
  const onVis = () => { if (!document.hidden && !play && !reduced) kick(); };
  document.addEventListener('visibilitychange', onVis);
  const retheme = () => {
    if (dead) return;
    const bg = api.color('--bg').trim(), ink = api.color('--ink').trim();
    if (bg !== colors.bg || ink !== colors.ink) { buildArt(); draw(); }
  };
  const mo = new MutationObserver(retheme);
  mo.observe(document.documentElement, { attributes: true });
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', retheme);

  if (!play && reduced) { pos.x = to.x = .36; pos.y = to.y = .5; }
  resize();

  t0 = performance.now() - 2200;
  if (!play && !reduced) drift(performance.now());
  loadArt().then(a => { if (!dead) { art = a; buildArt(); } });

  return {
    destroy() {
      dead = true; cancelAnimationFrame(raf); raf = 0;
      ro.disconnect(); io.disconnect(); mo.disconnect();
      mq.removeEventListener('change', retheme);
      document.removeEventListener('visibilitychange', onVis);
      root.textContent = '';
    }
  };
}
