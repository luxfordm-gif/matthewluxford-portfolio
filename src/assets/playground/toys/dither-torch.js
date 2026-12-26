// Dither torch: the porcelain Mini in ink dots; a torch you drag puts the colour back.

const SRC = new URL('../porcelain/mini-navy.webp', import.meta.url).href;
const BAYER = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,
  3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];

const el = (tag, css) => { const n = document.createElement(tag); if (css) n.style.cssText = css; return n; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Cut the car off its pale blue backdrop, once. Returns the cut-out (with its own
// soft shadow) and, per pixel, what the dots need: lightness, car alpha, shadow.
function cutOut(img) {
  const W = 720, c = el('canvas'); c.width = c.height = W;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, W);
  const id = g.getImageData(0, 0, W, W), d = id.data;
  const rows = [];
  for (let y = 0; y < W; y++) {
    const s = [0, 0, 0];
    for (let x = 0; x < 12; x++) for (const xx of [x, W - 1 - x]) for (let k = 0; k < 3; k++) s[k] += d[(y * W + xx) * 4 + k];
    rows.push(s.map(v => v / 24));
  }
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
  while (stack.length) {
    const i = stack.pop(), x = i % W;
    if (x > 0) push(i - 1); if (x < W - 1) push(i + 1);
    if (i >= W) push(i - W); if (i < W * (W - 1)) push(i + W);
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
  }
  g.putImageData(id, 0, 0);
  return { canvas: c, W, L, A, S, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
}

export default function mount(root, api) {
  const play = api.mode === 'play', reduced = api.reduced;
  const cv = el('canvas', 'position:absolute;inset:0;width:100%;height:100%;display:block');
  const g = cv.getContext('2d');
  const dotsFull = el('canvas'), dotsLayer = el('canvas'), colLayer = el('canvas'), carFull = el('canvas');
  root.appendChild(cv);
  let hint, surface;
  if (play) {
    surface = el('div', 'position:absolute;inset:0;touch-action:none;cursor:grab;outline-offset:-3px;-webkit-user-select:none;user-select:none');
    surface.tabIndex = 0;
    surface.setAttribute('role', 'application');
    surface.setAttribute('aria-label', 'Torch over a porcelain Mini. Use the arrow keys to move the light and bring its colour back.');
    hint = el('div', 'position:absolute;left:0;right:0;top:4%;text-align:center;font:500 13px/1.4 Inter,system-ui,sans-serif;color:var(--muted-strong);pointer-events:none');
    hint.textContent = '(drag the torch)';
    surface.appendChild(hint);
    root.appendChild(surface);
  }

  let size = 0, art = null, key = '', dead = false, raf = 0, visible = true, last = 0, t0 = 0;
  let colors = {}, dark = false;
  const pos = { x: .4, y: .58 }, to = { x: .4, y: .58 };

  const readColors = () => {
    colors = { bg: api.color('--bg').trim(), ink: api.color('--ink').trim() };
    const c = el('canvas'); c.width = c.height = 1;
    const x = c.getContext('2d'); x.fillStyle = colors.bg; x.fillRect(0, 0, 1, 1);
    const [r, gg, b] = x.getImageData(0, 0, 1, 1).data;
    dark = r + gg + b < 384;
  };

  // where the photo sits: the car fills most of the square, a little low
  function frame() {
    const b = art.box, s = size * .84 / b.w;
    return { s: s * art.W, x: size / 2 - (b.x + b.w / 2) * s, y: size * .54 - (b.y + b.h / 2) * s };
  }

  function buildArt() {
    if (!art || !size) return;
    readColors();
    const f = frame(), cell = Math.max(2, Math.round(size / 270));
    const n = Math.ceil(size / cell), low = el('canvas'); low.width = low.height = n;
    const g2 = low.getContext('2d'), id = g2.createImageData(n, n), d = id.data;
    g2.fillStyle = colors.ink; g2.fillRect(0, 0, 1, 1);
    const ink = g2.getImageData(0, 0, 1, 1).data.slice(0, 3);
    const W = art.W;
    // local average, to pull edges and detail out of the flat darks
    const sum = new Float64Array((W + 1) * (W + 1));
    for (let y = 0; y < W; y++) {
      let row = 0;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        row += art.A[i] ? art.L[i] : (dark ? .1 : .85);
        sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row;
      }
    }
    const near = (u, w, r) => {
      const a = Math.max(0, u - r), b = Math.min(W, u + r + 1), c = Math.max(0, w - r), e = Math.min(W, w + r + 1), k = W + 1;
      return (sum[e * k + b] - sum[c * k + b] - sum[e * k + a] + sum[c * k + a]) / ((b - a) * (e - c));
    };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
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
    g2.putImageData(id, 0, 0);
    for (const c of [dotsFull, dotsLayer, colLayer, carFull]) c.width = c.height = size;
    const df = dotsFull.getContext('2d'); df.imageSmoothingEnabled = false;
    df.drawImage(low, 0, 0, n * cell, n * cell);
    const cf = carFull.getContext('2d'); cf.imageSmoothingQuality = 'high';
    cf.drawImage(art.canvas, f.x, f.y, f.s, f.s);
  }

  const radius = () => size * .23;

  function pool(ctx, x, y, r, stops) {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }

  function draw() {
    if (!size) return;
    g.fillStyle = colors.bg || api.color('--bg'); g.fillRect(0, 0, size, size);
    if (!art) return;
    const x = pos.x * size, y = pos.y * size, r = radius();
    pool(g, x, y, r * 1.22, dark
      ? [[0, 'rgba(255,196,110,.30)'], [.62, 'rgba(255,170,80,.20)'], [.84, 'rgba(255,150,60,.09)'], [1, 'rgba(255,150,60,0)']]
      : [[0, 'rgba(255,214,140,.34)'], [.62, 'rgba(255,200,110,.34)'], [.84, 'rgba(255,184,90,.20)'], [1, 'rgba(255,184,90,0)']]);
    const mask = [[0, '#000'], [.74, '#000'], [1, 'rgba(0,0,0,0)']];
    const dl = dotsLayer.getContext('2d');
    dl.globalCompositeOperation = 'copy'; dl.drawImage(dotsFull, 0, 0);
    dl.globalCompositeOperation = 'destination-out'; pool(dl, x, y, r, mask);
    g.drawImage(dotsLayer, 0, 0);
    const cl = colLayer.getContext('2d');
    cl.globalCompositeOperation = 'source-over'; cl.clearRect(0, 0, size, size);
    pool(cl, x, y, r, mask);
    cl.globalCompositeOperation = 'source-in'; cl.drawImage(carFull, 0, 0);
    // warm light on the paint, strongest at the edge of the beam
    cl.globalCompositeOperation = 'source-atop';
    pool(cl, x, y, r, [[0, 'rgba(255,190,90,0)'], [.55, 'rgba(255,180,80,.04)'], [1, 'rgba(255,150,40,.42)']]);
    g.drawImage(colLayer, 0, 0);
    drawTorch(x, y, r);
  }

  // a little brass torch at the edge of its own beam
  function drawTorch(x, y, r) {
    const u = size / 400;
    g.save();
    // it swings round to the other side near the right-hand edge
    const a = Math.PI / 4 + clamp((pos.x - .52) / .2, 0, 1) * Math.PI / 2;
    g.translate(x + Math.cos(a) * r * 1.04, y + Math.sin(a) * r * 1.04); g.rotate(a); g.scale(u, u);
    const brass = g.createLinearGradient(0, -15, 0, 15);
    brass.addColorStop(0, '#8a6424'); brass.addColorStop(.32, '#f6dc8e'); brass.addColorStop(.6, '#c99a42'); brass.addColorStop(1, '#6d4c18');
    g.fillStyle = 'rgba(30,18,8,.16)'; g.beginPath(); g.roundRect(3, -5, 62, 22, 9); g.fill();
    g.fillStyle = brass;
    g.beginPath(); g.moveTo(-2, -15); g.lineTo(16, -10); g.lineTo(16, 10); g.lineTo(-2, 15); g.closePath(); g.fill();
    g.beginPath(); g.roundRect(15, -10, 46, 20, [2, 8, 8, 2]); g.fill();
    g.fillStyle = 'rgba(60,38,8,.4)';
    for (const k of [34, 39, 44, 49]) g.fillRect(k, -10, 1.6, 20);
    g.fillStyle = '#b3261e'; g.beginPath(); g.roundRect(20, -13, 9, 5, 2); g.fill();
    g.fillStyle = '#fff2c4'; g.beginPath(); g.ellipse(-2, 0, 4.5, 15, 0, 0, 7); g.fill();
    g.strokeStyle = '#8a6424'; g.lineWidth = 1.5; g.stroke();
    g.restore();
  }

  function drift(now) {
    const t = (now - t0) / 1000;
    to.x = pos.x = .48 - Math.cos(t * .42) * .21;
    to.y = pos.y = .54 + Math.sin(t * .66) * .09;
  }

  function loop(now) {
    raf = 0;
    if (dead || !visible || document.hidden) return;
    let more = false;
    if (!play) {
      more = true;
      if (now - last < 30) { raf = requestAnimationFrame(loop); return; }
      drift(now);
    } else {
      const k = reduced ? 1 : 1 - Math.exp(-Math.min(64, now - last) / 55);
      pos.x += (to.x - pos.x) * k; pos.y += (to.y - pos.y) * k;
      more = Math.hypot(to.x - pos.x, to.y - pos.y) > .001;
    }
    last = now;
    draw();
    if (more) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(loop); };

  // --- sound: a small dry tick, like a lantern catch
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
    x = clamp(x, .1, .9); y = clamp(y, .16, .76);
    tick(Math.hypot(x - to.x, y - to.y));
    to.x = x; to.y = y;
    if (reduced) { pos.x = x; pos.y = y; }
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
      id = e.pointerId; surface.setPointerCapture(id); surface.style.cursor = 'grabbing';
      travelled = 1; at(e); e.preventDefault(); surface.focus({ preventScroll: true, focusVisible: false });
    });
    surface.addEventListener('pointermove', e => { if (e.pointerId === id) at(e); });
    const up = e => { if (e.pointerId === id) { id = null; surface.style.cursor = 'grab'; } };
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', up);
    surface.addEventListener('keydown', e => {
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

  if (!play && reduced) { pos.x = to.x = .38; pos.y = to.y = .56; }
  resize();

  const img = new Image();
  img.onload = () => {
    if (dead) return;
    art = cutOut(img); buildArt();
    t0 = performance.now() - 2200;
    if (!play && !reduced) { drift(performance.now()); kick(); }
    draw();
  };
  img.src = SRC;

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
