// Insta Drop: the pixel boss fight from the arcade film (instagram-unfollow/work/film/film.mjs),
// made reusable. No three.js. Two users:
//   createFinale(container, opts)  the film's boss scene and CRT end card, a pure function of t (0 -> 11.2 s),
//                                  played over the 3D stage once the ship is built (main.js)
//   game.js                        the playable version further down the page, built from the same
//                                  sprites, palette, painters, CSS and sounds exported here
// The glyph is our own camera drawing in Instagram-like colours, not the official logo: keep it as drawn.

// ---------- palette and helpers ----------
export const C = {
  bg: '#070814', ink: '#05060c', crt: '#04050b', cream: '#f4f1ea', gold: '#ffd84a', red: '#ff4d5e',
  cyan: '#5ee7ff', star: '#3a4068', box: '#0a0c1c', outline: '#1c0f2e',
};
export const IG = ['#feda75', '#fa7e1e', '#d62976', '#962fbf', '#4f5bd5'];
export const FLAME = ['#ffffff', '#feda75', '#fa7e1e', '#d62976', '#962fbf'];
export const HEART = ['.XX.XX.', 'XWXXXXX', 'XXXXXXX', '.XXXXXD', '..XXXD.', '...D...'];
export const HC = { X: '#ff4d5e', W: '#ffd0d6', D: '#b81c3c' };

// the film's hash: a repeatable "random" number in 0..1 for any index
export const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// a seeded generator for the game (mulberry32)
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const ramp = (stops, u) => { u = Math.max(0, Math.min(.9999, u)) * (stops.length - 1); const k = Math.floor(u), f = u - k, A = rgb(stops[k]), B = rgb(stops[k + 1]); return A.map((v, n) => v + (B[n] - v) * f); };
const dith = (u, steps, i, j) => Math.min(steps - 1, Math.floor(u * (steps - 1) + BAYER[(j % 4) * 4 + (i % 4)])) / (steps - 1);
const tint = (c, k) => c.map(v => k > 0 ? v + (255 - v) * k : v * (1 + k));
export const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
export const pad6 = n => String(Math.max(0, Math.round(n))).padStart(6, '0');

// ---------- the boss: a camera glyph 48 squares across, a radial sunset gradient from the bottom-left, lit from the top-left ----------
export const GZ = 48;
const inLogo = (i, j) => {
  if (i < 0 || j < 0 || i >= GZ || j >= GZ) return false;
  const x = i + .5 - GZ / 2, y = j + .5 - GZ / 2, d = Math.hypot(x, y);
  const rs = (h, r) => { const qx = Math.abs(x) - (h - r), qy = Math.abs(y) - (h - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
  return (rs(24, 12) <= 0 && rs(18.6, 8.6) > 0) || (d <= 11.4 && d > 6.6) || Math.hypot(x - 11.4, y + 11.4) <= 2.7;
};
// every cell of the glyph, top to bottom: { i, j, c }
export const GLYPH = [];
for (let j = 0; j < GZ; j++) for (let i = 0; i < GZ; i++) {
  if (!inLogo(i, j)) continue;
  let c = ramp(IG, dith(Math.hypot(i + .5, GZ - j - .5) / (GZ * 1.3), 14, i, j));
  if (!inLogo(i - 1, j) || !inLogo(i, j - 1)) c = tint(c, .38);                  // lit edge
  else if (!inLogo(i + 1, j) || !inLogo(i, j + 1)) c = tint(c, -.34);            // shadow edge
  else if (!inLogo(i - 2, j - 2)) c = tint(c, .16);
  GLYPH.push({ i, j, c: hex(c) });
}

// ---------- the ship: 23 x 23 squares, purple nose to orange tail like the 3D starship, lit from the left ----------
const shipMask = (x, y) => {
  const ax = Math.abs(x);
  if (y < 0 || y > 22 || ax > 11) return null;
  if (y <= 20 && ax <= Math.min(3, Math.floor(y / 2.2))) return 'hull';
  if (y >= 10 && y <= 19 && ax <= Math.min(9, 3 + (y - 9)) && !(y >= 18 && ax >= 5 && ax <= 6)) return 'wing';
  if (ax >= 10 && y >= 12 && y <= 20) return y <= 13 ? 'tip' : 'gun';
  if (y >= 20 && ax >= 2 && ax <= 4) return 'nozzle';
  return null;
};
// [x, y, colour]; drawn at (S.x + x, S.y - 13 + y), so the ship's point is its centre a little below the cockpit
export const SHIP = [];
for (let y = -1; y <= 23; y++) for (let x = -12; x <= 12; x++) {
  const m = shipMask(x, y), i = x + 12, j = y + 1;
  if (!m) { if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => shipMask(x + dx, y + dy))) SHIP.push([x, y, C.outline]); continue; }
  let c;
  if (m === 'nozzle') c = rgb(Math.abs(x) === 3 && y >= 21 ? '#ff7a2e' : '#3a4658');
  else if (m === 'tip') c = rgb('#feda75');
  else if (m === 'gun') c = rgb(x < 0 ? '#5b6b7d' : '#3a4658');
  else {
    c = ramp(['#7b3fe4', '#962fbf', '#d62976', '#fa7e1e', '#feda75'], dith(y / 23, 12, i, j));
    if (m === 'wing' && Math.abs(x) === 7 && y >= 15) c = rgb('#feda75');           // wing stripe
    if (m === 'wing' && y === 15 && Math.abs(x) < 7) c = tint(c, -.22);              // panel line
    const edgeL = !shipMask(x - 1, y), edgeR = !shipMask(x + 1, y);
    if (edgeL || x === -1 && m === 'hull') c = tint(c, .3); else if (edgeR) c = tint(c, -.32); else if (x > 0) c = tint(c, -.1);
    const cy = (y - 7.5) / 2.7, cx = x / 1.7;
    if (cx * cx + cy * cy <= 1) c = rgb(y <= 6 && x <= 0 ? (x === -1 && y === 6 ? '#ffffff' : '#9fefff') : y >= 9 ? '#1a8fb0' : '#3fe3f2');
  }
  SHIP.push([x, y, hex(c)]);
}

// ---------- painters (all take a 2D context in logical pixels) ----------
export function drawStars(g, cw, ch, t, speed = 1, seed = 40) {
  const n = Math.max(60, Math.round(cw * ch / 380));
  for (let i = 0; i < n; i++) {
    const sx = Math.floor(rnd(i + seed) * cw), sy = Math.floor(((rnd(i + seed + 3) * ch + (14 + rnd(i + seed + 9) * 40) * t * speed) % ch + ch) % ch);
    g.fillStyle = rnd(i + seed + 5) > .8 ? C.cyan : C.star; g.fillRect(sx, sy, 1, speed > .5 && rnd(i + seed + 7) > .7 ? 2 : 1);
  }
}
export function drawHeart(g, x, y) {                          // x is the heart's centre column, y its top row
  HEART.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = row[i]; if (k !== '.') { g.fillStyle = HC[k]; g.fillRect(x - 3 + i, y + j, 1, 1); } } });
}
// the ship at any heading (0 = nose up, clockwise in radians), with its engine flames; nearest-neighbour rotation like an old sprite chip
let FRAMES = null;
const NF = 32, FB = 41, FO = 20;
function shipFrames() {
  if (FRAMES) return FRAMES;
  const map = new Map(SHIP.map(([x, y, c]) => [x + ',' + (y - 13), c]));
  FRAMES = [];
  for (let f = 0; f < NF; f++) {
    const a = f / NF * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const cv = document.createElement('canvas'); cv.width = cv.height = FB; const g = cv.getContext('2d');
    for (let v = 0; v < FB; v++) for (let u = 0; u < FB; u++) {
      const du = u - FO, dv = v - FO, sx = Math.round(du * ca + dv * sa), sy = Math.round(-du * sa + dv * ca), c = map.get(sx + ',' + sy);
      if (c) { g.fillStyle = c; g.fillRect(u, v, 1, 1); }
    }
    FRAMES.push(cv);
  }
  return FRAMES;
}
export function drawShip(g, x, y, opts = {}) {
  const { angle = 0, flame = 3, alpha = 1, muzzle = false } = opts;
  g.globalAlpha = alpha;
  if (!angle) {
    for (const [sx, sy, c] of SHIP) { g.fillStyle = c; g.fillRect(x + sx, y - 13 + sy, 1, 1); }
    for (const nx of [-3, 3]) for (let k = 0; k < flame; k++) {                         // engine flames, white-hot to purple
      const w = k < 2 ? 1 : 0; g.fillStyle = FLAME[Math.min(4, Math.floor(k / flame * 5))];
      g.fillRect(x + nx - w, y + 10 + k, 1 + 2 * w, 1);
    }
    if (muzzle) { g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 16, 3, 2); g.fillStyle = '#9fefff'; g.fillRect(x - 2, y - 15, 1, 1); g.fillRect(x + 2, y - 15, 1, 1); }
  } else {
    const f = ((Math.round(angle / (Math.PI * 2) * NF) % NF) + NF) % NF, a = f / NF * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    for (const nx of [-3, 3]) for (let k = 0; k < flame; k++) for (let w = -(k < 2 ? 1 : 0); w <= (k < 2 ? 1 : 0); w++) {
      const px = nx + w, py = 10 + k;
      g.fillStyle = FLAME[Math.min(4, Math.floor(k / flame * 5))];
      g.fillRect(Math.round(x + px * ca - py * sa), Math.round(y + px * sa + py * ca), 1, 1);
    }
    g.drawImage(shipFrames()[f], Math.round(x) - FO, Math.round(y) - FO);
  }
  g.globalAlpha = 1;
}

// ---------- sounds: synthesised in code, silent until a user gesture has called unlock() ----------
const MUTE_KEY = 'insta-drop:muted';
export function createSfx() {
  let ac = null, out = null, noise = null, last = {};
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) {}
  const env = (gn, t, a, peak, d) => { gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(peak, t + a); gn.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const tone = (type, f0, f1, t, d, peak) => {
    const o = ac.createOscillator(), gn = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d);
    env(gn, t, .004, peak, d); o.connect(gn).connect(out); o.start(t); o.stop(t + d + .05);
  };
  const hiss = (t, d, peak, type, f0, f1, q = 1) => {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), gn = ac.createGain(); s.buffer = noise;
    fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    env(gn, t, .004, peak, d); s.connect(fl).connect(gn).connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .05);
  };
  const notes = (seq, t, step, type, peak, len = .9) => seq.forEach((f, k) => f && tone(type, f, f, t + k * step, step * len, peak));
  const SOUNDS = {
    shot: t => tone('square', 1500, 320, t, .09, .05),
    chip: t => { hiss(t, .07, .16, 'bandpass', 3800, 1600, 1.4); tone('square', 240, 110, t, .06, .045); },
    drop: t => tone('triangle', 900, 620, t, .1, .05),
    pop: t => { hiss(t, .05, .08, 'highpass', 2500, 4000); tone('square', 700, 1200, t, .05, .03); },
    hurt: t => { tone('square', 320, 70, t, .32, .09); hiss(t, .22, .12, 'lowpass', 2400, 300); },
    boom: t => { hiss(t, 1.1, .5, 'lowpass', 3200, 90); tone('sine', 130, 32, t, .6, .45); },
    whoosh: t => hiss(t, .55, .14, 'bandpass', 380, 2600, .9),
    start: t => notes([660, 990], t, .07, 'square', .05),
    win: t => { notes([523, 659, 784, 1047, 0, 784, 1047], t, .085, 'square', .06); tone('triangle', 523, 523, t + .6, .7, .08); tone('triangle', 659, 659, t + .6, .7, .06); },
    lose: t => notes([392, 370, 349, 330, 0, 196], t, .16, 'square', .055, .85),
  };
  return {
    get ready() { return !!ac && ac.state === 'running'; },
    get muted() { return muted; },
    setMuted(m) { muted = !!m; try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (_) {} if (out) out.gain.value = muted ? 0 : .55; },
    // call from inside a click / tap / key handler: browsers only allow sound after one
    unlock() {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : .55; out.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
    },
    play(name, gap = 0) {
      if (!ac || muted || ac.state !== 'running' || !SOUNDS[name]) return;
      const now = ac.currentTime; if (gap && last[name] && now - last[name] < gap) return; last[name] = now;
      SOUNDS[name](now + .005);
    },
  };
}
export const sfx = createSfx();   // one per bundle; the mute choice is shared through localStorage

// ---------- the arcade look: HUD, CRT card, buttons. One stylesheet for the finale and the game ----------
export const CSS = `
.idf { position: absolute; inset: 0; overflow: hidden; background: ${C.bg}; container-type: size; font-family: "Press Start 2P", monospace; color: ${C.cream}; -webkit-font-smoothing: none; }
.idf[hidden] { display: none; }
.idf__cv { position: absolute; inset: 0; margin: auto; image-rendering: pixelated; image-rendering: crisp-edges; display: block; }
.idf__flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
.idf__layer { position: absolute; inset: 0; }
.idf__hud { position: absolute; z-index: 5; left: 0; right: 0; bottom: 0; display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 10px;
  padding: clamp(14px, 4.8cqi, 26px) clamp(10px, 3cqi, 16px) clamp(9px, 2.6cqi, 14px); background: linear-gradient(transparent, rgba(5,6,12,.92) 55%); pointer-events: none; }
.idf__hud .lbl { display: block; font-size: clamp(7px, 1.85cqi, 11px); color: ${C.red}; margin-bottom: .7em; }
.idf__hud b { font-weight: 400; font-size: clamp(12px, 3.7cqi, 21px); letter-spacing: .04em; line-height: 1; }
.idf__hud .mid { font-size: clamp(7px, 1.67cqi, 10px); color: ${C.cyan}; text-align: center; padding-bottom: .4em; line-height: 1.6; }
.idf__hud .r { text-align: right; }
.idf__lives { display: flex; gap: .5em; justify-content: center; margin-top: .6em; }
.idf__lives svg { width: clamp(14px, 3.2cqi, 21px); height: auto; display: block; transition: opacity .3s; }
.idf__lives svg.is-lost { opacity: .18; }
.idf__crt { position: absolute; inset: 0; z-index: 4; background: ${C.crt}; opacity: 0; visibility: hidden; }
.idf__crt.is-on { visibility: visible; }
.idf__crt .idf__cv { inset: 0; width: 100%; height: 100%; }
.idf__scan { position: absolute; inset: 0; background: repeating-linear-gradient(rgba(0,0,0,.32) 0 2px, transparent 2px 4px); pointer-events: none; }
.idf__roll { position: absolute; left: 0; right: 0; height: 18%; background: linear-gradient(transparent, rgba(160,190,255,.07), transparent); pointer-events: none; }
.idf__vig { position: absolute; inset: 0; background: radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.7)); pointer-events: none; }
.idf__text { position: absolute; z-index: 2; left: 0; right: 0; top: 50%; transform: translateY(-58%); text-align: center; padding: 0 24px;
  text-shadow: 2px 0 rgba(255,60,90,.55), -2px 0 rgba(80,220,255,.55); }
.idf .idf__logo { margin: 0 0 .55em; font: min(7cqi, 9cqh, 46px)/1.25 "Press Start 2P", monospace; color: ${C.gold}; letter-spacing: 0;
  text-shadow: .065em .065em 0 #ff7a2e, .13em .13em 0 #b0164a, .195em .195em 0 #2a0a20; }
.idf .idf__h { margin: 0 0 .5em; font: min(5.2cqi, 6.4cqh, 34px)/1.35 "Press Start 2P", monospace; color: ${C.cream}; letter-spacing: 0; }
.idf .idf__h.is-red { color: ${C.red}; }
.idf .idf__p { margin: 0 auto .6em; max-width: 18em; font: max(20px, min(6.7cqi, 7.4cqh, 40px))/1.05 "VT323", monospace; color: ${C.cream}; text-wrap: balance; }
.idf .idf__s { display: block; margin: 0; font: clamp(7px, min(2cqi, 2.2cqh), 11px)/1.6 "Press Start 2P", monospace; color: ${C.cyan}; letter-spacing: .06em; }
.idf__btns { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-top: min(5cqh, 26px); text-shadow: none; }
.idf__btn { appearance: none; margin: 0; cursor: pointer; min-height: 44px; padding: 1.1em 1.3em 1em; font: clamp(10px, min(1.9cqi, 2.4cqh), 12px)/1.2 "Press Start 2P", monospace; color: ${C.cream};
  background: ${C.box}; border: 3px solid ${C.cream}; border-radius: 0; box-shadow: 0 0 0 3px ${C.ink}; transition: color .15s, border-color .15s, background-color .15s; }
.idf__btn:hover { color: ${C.gold}; border-color: ${C.gold}; }
.idf__btn:focus-visible { outline: 3px solid ${C.cyan}; outline-offset: 3px; }
.idf__btn--go { position: absolute; z-index: 5; left: 50%; top: 50%; transform: translate(-50%, -50%); font-size: clamp(10px, 2.4cqi, 14px); }
.idf__msg { position: absolute; z-index: 3; left: 0; right: 0; top: 60%; transform: translateY(-50%); text-align: center; padding: 0 16px; pointer-events: none; }
.idf__msg .idf__h { color: ${C.gold}; text-shadow: .1em .1em 0 #b0164a; }
.idf__msg .idf__blink { animation: idf-blink 1s steps(1) infinite; }
.idf__msg .idf__s { margin-top: 1.4em; color: ${C.cyan}; }
.idf__msg .idf__play { pointer-events: auto; color: ${C.gold}; border-color: ${C.gold}; font-size: clamp(10px, min(3.2cqi, 3.6cqh), 20px); padding: 1.1em 1.6em 1em; }
.idf__msg .idf__play:hover { background: ${C.gold}; color: ${C.ink}; }
.idf__msg .idf__ttl { margin-bottom: .8em; }
@keyframes idf-blink { 50% { opacity: 0; } }
.idf__mute { position: absolute; z-index: 6; top: clamp(8px, 2cqi, 14px); right: clamp(8px, 2cqi, 14px); appearance: none; margin: 0; cursor: pointer; padding: .7em .8em .6em;
  font: clamp(7px, 1.4cqi, 9px)/1 "Press Start 2P", monospace; color: ${C.cream}; background: rgba(10,12,28,.7); border: 2px solid rgba(244,241,234,.5); border-radius: 0; }
.idf__mute[aria-pressed="true"] { color: #7d86b0; }
.idf__mute:focus-visible { outline: 3px solid ${C.cyan}; outline-offset: 2px; }
.idf-coarse { display: none; }
@media (pointer: coarse) { .idf-coarse { display: inline; } .idf-fine { display: none; } }
@media (prefers-reduced-motion: reduce) { .idf__msg .idf__blink { animation: none; } .idf__btn, .idf__lives svg { transition: none; } }
`;
export function ensureCSS() {
  if (document.getElementById('idf-css')) return;
  const s = document.createElement('style'); s.id = 'idf-css'; s.textContent = CSS; document.head.appendChild(s);
}
export const heartSVG = () => `<svg viewBox="0 0 7 6" shape-rendering="crispEdges" aria-hidden="true">${HEART.flatMap((row, j) => [...row].map((k, i) => k === '.' ? '' : `<rect x="${i}" y="${j}" width="1" height="1" fill="${HC[k]}"/>`)).join('')}</svg>`;

// a canvas sized to its box in whole device pixels a dot, so the dots stay square and crisp.
// About 135 dots on the short side, like the film (960x540 -> 240x135).
export function fitCanvas(cv, box, short = 135) {
  const w = box.clientWidth, h = box.clientHeight, dpr = window.devicePixelRatio || 1;
  const dev = Math.max(2, Math.ceil(Math.min(w, h) * dpr / short));
  const cw = Math.max(40, Math.floor(w * dpr / dev)), ch = Math.max(40, Math.floor(h * dpr / dev));
  cv.width = cw; cv.height = ch; cv.style.width = cw * dev / dpr + 'px'; cv.style.height = ch * dev / dpr + 'px';
  return { cw, ch, px: dev / dpr };
}

// the CRT end screen's fuzz: static, a rolling bar, a slight flicker. Reduced motion holds one still frame.
export function crtFx(g, cw, ch, t, roll, text, reduce) {
  const img = g.createImageData(cw, ch), f = reduce ? 0 : Math.floor(t * 30), d = img.data;
  for (let i = 0; i < cw * ch; i++) { const v = rnd(i * 1.37 + f * 977.1); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 200; d[i * 4 + 3] = v > .55 ? (v - .55) * 120 : 0; }
  g.putImageData(img, 0, 0);
  if (reduce) { roll.style.display = 'none'; text.style.opacity = '1'; text.style.marginLeft = '0'; return; }
  roll.style.display = ''; roll.style.top = `${((t * 0.35) % 1.2 - 0.2) * 100}%`;
  text.style.opacity = String(0.9 + 0.1 * rnd(f * 3.3)); text.style.marginLeft = rnd(f * 7.7) > .93 ? '3px' : '0';
}

// ---------- the finale: the film's boss fight (film 28.4 -> 39.6 s, rebased to 0 -> 11.2) ----------
export const T = { BOOM: 4.6, SHIPOFF: 5.6, END0: 6.4, END: 11.2, HIT_DT: 0.3 };
const FIRE = Array.from({ length: 17 }, (_, i) => +(1.1 + i * 0.2).toFixed(2));   // last shot lands at BOOM
const DROPS = [1.8, 2.6, 3.4, 4.0];
const LW = GZ;

export function createFinale(container, opts = {}) {
  ensureCSS();
  const reduce = !!opts.reduce;
  const snd = opts.sound === true ? sfx : opts.sound || null;
  const root = document.createElement('div');
  root.className = 'idf idf--finale'; root.hidden = true;
  root.innerHTML = `
    <div class="idf__layer idf__boss"><canvas class="idf__cv" aria-hidden="true"></canvas><div class="idf__flash"></div></div>
    <div class="idf__crt" role="group" aria-label="Game complete">
      <canvas class="idf__cv" aria-hidden="true"></canvas><div class="idf__roll"></div>
      <div class="idf__text">
        <p class="idf__logo">INSTA DROP</p><p class="idf__h">GAME COMPLETE</p>
        <p class="idf__p">1,523 unfollowed. Feed cleared.</p><p class="idf__s">BUILT WITH CLAUDE CODE</p>
        <div class="idf__btns"><button type="button" class="idf__btn" data-a="replay">Replay</button><button type="button" class="idf__btn" data-a="down">Play it yourself ↓</button></div>
      </div>
      <div class="idf__scan"></div><div class="idf__vig"></div>
    </div>
    <div class="idf__hud" aria-hidden="true"><div><span class="lbl">1UP</span><b>001523</b></div><div class="mid"></div><div class="r"><span class="lbl">GOAL</span><b>001523</b></div></div>
    <button type="button" class="idf__btn idf__btn--go" data-a="play" hidden>▶ Play</button>`;
  container.appendChild(root);
  const $ = s => root.querySelector(s);
  const bc = $('.idf__boss canvas'), b2 = bc.getContext('2d'), flash = $('.idf__flash');
  const crt = $('.idf__crt'), nc = $('.idf__crt canvas'), n2 = nc.getContext('2d'), roll = $('.idf__roll'), text = $('.idf__text');
  const mid = $('.idf__hud .mid'), btns = $('.idf__btns'), go = $('.idf__btn--go');
  let L = null, cur = 0, raf = 0, start = 0, playing = false, ended = false, visible = true, frozenAt = null, lastT = -1;

  // everything below depends only on the canvas size, so a resize re-plans the fight and redraws the same t
  function plan() {
    const { cw, ch, px } = fitCanvas(bc, root);
    nc.width = cw; nc.height = ch;
    const playH = Math.min(ch, Math.max(135, Math.round(cw * 1.3))), offY = Math.round((ch - playH) * 0.55);
    const y0 = offY + 12, sy0 = offY + playH - (cw > ch ? 30 : 36);
    const logoAt = t => {                                   // Space Invaders stepping: across, drop, back
      if (t < 0.9) { const k = Math.min(1, Math.max(0, t / 0.9)); return { x: Math.round(cw / 2 - LW / 2), y: Math.round(-LW + (y0 + LW) * (1 - Math.pow(1 - k, 3))) }; }
      const steps = Math.floor((t - 0.9) / 0.25); let x = 0, dir = 1, drops = 0;
      const span = Math.min(5, Math.floor((cw - LW) / 2 / 4) - 1);
      for (let k = 0; k < steps; k++) { if (Math.abs(x + dir) > span) { dir = -dir; drops++; } else x += dir; }
      return { x: Math.round(cw / 2 - LW / 2 + x * 4), y: y0 + drops * 3 };
    };
    const shipAt = t => {
      const Lg = logoAt(t), tx = Lg.x + LW / 2 + Math.round(Math.sin(t * 4.2) * 3);
      let y = sy0;
      if (t < 0.9) y = Math.round(ch + 24 - (ch + 24 - sy0) * Math.min(1, Math.max(0, (t - 0.2) / 0.7)));
      if (t > T.SHIPOFF) { const k = (t - T.SHIPOFF) / 0.8; y = Math.round(sy0 - (sy0 + 34) * k * k); }
      return { x: tx, y };
    };
    // work out every hit up front: which column each bullet lands in, which cells it knocks out
    const cells = GLYPH.map(c => ({ ...c, gone: Infinity }));
    const shots = FIRE.map(f => { const sp = shipAt(f), hitT = +(f + T.HIT_DT).toFixed(3), Lg = logoAt(hitT); return { f, hitT, bx: sp.x, by: sp.y - 14, col: Math.floor(sp.x - Lg.x) }; });
    for (const sh of shots) {
      if (sh.hitT >= T.BOOM - 0.01) continue;
      for (const [dc, n] of [[0, 6], [-1, 4], [1, 4], [-2, 3], [2, 3]]) {
        cells.filter(c => c.i === sh.col + dc && c.gone === Infinity).sort((a, b) => b.j - a.j).slice(0, n).forEach(c => c.gone = sh.hitT);
      }
    }
    const lowest = (col, t) => { let m = -1; for (const c of cells) if (c.i >= col - 2 && c.i <= col + 2 && c.gone > t && c.j > m) m = c.j; return m < 0 ? GZ : m + 1; };
    L = { cw, ch, px, logoAt, shipAt, cells, shots, lowest };
  }

  function boss(t) {
    const { cw, ch, logoAt, shipAt, cells, shots, lowest } = L;
    b2.fillStyle = C.bg; b2.fillRect(0, 0, cw, ch);
    drawStars(b2, cw, ch, reduce ? 0 : t, 1);             // stars rushing down
    const Lg = logoAt(t), shake = !reduce && t >= T.BOOM && t < T.BOOM + 0.45 ? Math.round(Math.sin(t * 90) * 2) : 0;
    // the logo, flashing white for a moment on each hit
    if (t < T.BOOM) {
      const hitNow = shots.filter(sh => t >= sh.hitT && t < sh.hitT + 0.07).map(sh => ({ col: sh.col, lo: lowest(sh.col, sh.hitT) }));
      for (const c of cells) if (c.gone > t) { b2.fillStyle = hitNow.some(h => Math.abs(c.i - h.col) <= 4 && c.j >= h.lo - 7) ? '#ffffff' : c.c; b2.fillRect(Lg.x + c.i + shake, Lg.y + c.j, 1, 1); }
    }
    // chips knocked off by hits, then the whole thing bursting at BOOM
    for (let k = 0; k < cells.length; k++) {
      const c = cells[k], t0 = c.gone < Infinity ? c.gone : T.BOOM; if (t < t0 || t > t0 + 1.6) continue;
      const dt = t - t0, Lh = logoAt(t0), bm = t0 >= T.BOOM - 0.01;
      const ox = Lh.x + c.i, oy = Lh.y + c.j, ang = rnd(k * 3.1) * Math.PI * 2, sp = bm ? 18 + rnd(k * 1.7) * 60 : 10 + rnd(k) * 20;
      const vx = bm ? (c.i - GZ / 2) * 1.1 + Math.cos(ang) * sp * .5 : Math.cos(ang) * sp, vy = bm ? (c.j - GZ / 2) * 1.1 + Math.sin(ang) * sp * .5 - 20 : -12 - rnd(k) * 16;
      if (dt < 1.4 || Math.floor(t * 12) % 2) { b2.fillStyle = dt < .08 ? '#ffffff' : c.c; b2.fillRect(Math.round(ox + vx * dt) + shake, Math.round(oy + vy * dt + 60 * dt * dt), 1, 1); }
    }
    if (t >= T.BOOM && t < T.BOOM + 0.7) {                // a ring of sparks
      const k = (t - T.BOOM) / 0.7, r = 6 + k * 46, B = logoAt(T.BOOM), cx = B.x + LW / 2, cy = B.y + LW / 2;
      b2.fillStyle = k < .5 ? '#ffffff' : '#feda75';
      for (let a = 0; a < 28; a++) { const an = a / 28 * Math.PI * 2; b2.fillRect(Math.round(cx + Math.cos(an) * r), Math.round(cy + Math.sin(an) * r * .8), 1, 1); }
    }
    // likes dropping on the ship
    DROPS.forEach((d, k) => {
      if (t < d) return; const Ld = logoAt(d), hy = Math.round(Ld.y + LW + (t - d) * 70);
      if (hy <= ch) drawHeart(b2, Ld.x + LW / 2 + (k % 2 ? 13 : -13), hy);
    });
    // bullets
    for (const sh of shots) {
      if (t < sh.f || t > sh.hitT) continue;
      const k = (t - sh.f) / T.HIT_DT, ty = logoAt(sh.hitT).y + lowest(sh.col, sh.hitT - 0.001), y = Math.round(sh.by + (ty - sh.by) * k);
      b2.fillStyle = C.cyan; b2.fillRect(sh.bx, y, 1, 3); b2.fillStyle = '#ffffff'; b2.fillRect(sh.bx, y, 1, 1);
    }
    // the ship, with a flickering flame and a muzzle flash
    const S = shipAt(t), flick = Math.floor(t * 15) % 2;
    if (S.y < ch + 16 && S.y > -26) {
      const fl = t > T.SHIPOFF ? 7 + (flick ? 2 : 0) : t < 0.9 ? 5 : 2 + Math.floor(rnd(Math.floor(t * 15)) * 3);
      drawShip(b2, S.x, S.y, { flame: fl, muzzle: shots.some(sh => t >= sh.f && t < sh.f + 0.05) });
    }
    flash.style.opacity = !reduce && t >= T.BOOM && t < T.BOOM + 0.1 ? '0.85' : '0';
    bc.style.transform = shake ? `translate(${shake * L.px}px, ${-shake * L.px / 2}px)` : '';
  }

  function sounds(a, b) {                                 // events crossed between two played frames
    if (!snd || b <= a) return;
    const x = v => v > a && v <= b;
    if (FIRE.some(x)) snd.play('shot');
    if (L.shots.some(s => s.hitT < T.BOOM - 0.01 && x(s.hitT))) snd.play('chip');
    if (DROPS.some(x)) snd.play('drop');
    if (x(T.BOOM)) snd.play('boom');
    if (x(T.SHIPOFF)) snd.play('whoosh');
    if (x(T.END0)) snd.play('win');
  }

  function seek(t) {
    root.hidden = false;
    if (!L) plan();
    cur = t = Math.max(0, t);
    const inBoss = t < T.END0 + 0.6, inEnd = t >= T.END0;
    $('.idf__boss').style.display = inBoss ? '' : 'none';
    if (inBoss) boss(Math.min(t, T.END));
    crt.classList.toggle('is-on', inEnd);
    if (inEnd) { crtFx(n2, L.cw, L.ch, t, roll, text, reduce); crt.style.opacity = reduce ? '1' : String(ease((t - T.END0) / 0.6)); }
    else crt.style.opacity = '0';
    const showBtns = t >= T.END0 + (reduce ? 0 : 0.5);
    btns.style.visibility = showBtns ? 'visible' : 'hidden';
    mid.innerHTML = t < T.BOOM ? 'BOSS<br>INSTAGRAM' : t < T.END0 ? 'BOSS<br>DEFEATED' : 'THANKS FOR<br>PLAYING';
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) { if (frozenAt == null) frozenAt = now; return; }
    if (frozenAt != null) { start += now - frozenAt; frozenAt = null; }
    let t = (now - start) / 1000;
    if (!ended && t >= T.END) { ended = true; seek(T.END); sounds(lastT, T.END); playing = false; opts.onEnd && opts.onEnd(); }
    if (!ended) { seek(t); sounds(lastT, t); lastT = t; }
    else if (!reduce) crtFx(n2, L.cw, L.ch, t, roll, text, false);   // the end card's fuzz keeps going while it's on screen
    if (!ended || !reduce) raf = requestAnimationFrame(frame);
  }
  function run(from = 0) {
    cancelAnimationFrame(raf); go.hidden = true;
    ended = false; playing = true; frozenAt = null; lastT = from - 0.0001;
    start = performance.now() - from * 1000; seek(from);
    raf = requestAnimationFrame(frame);
  }

  const api = {
    duration: T.END, el: root,
    get t() { return cur; }, get playing() { return playing; },
    seek(t) { api.stop(); seek(t); },
    // with reduced motion nothing starts on its own: show a still and a Play button instead
    play(o = {}) {
      if (reduce && !o.user) { api.stop(); seek(2.6); go.hidden = false; return; }
      run(0);
    },
    stop() { cancelAnimationFrame(raf); raf = 0; playing = false; },
    reset() { api.stop(); cur = 0; ended = false; go.hidden = true; root.hidden = true; },
  };
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (snd) snd.unlock();
    if (a === 'replay' || a === 'play') api.play({ user: true });
    if (a === 'down') opts.onPlayDown && opts.onPlayDown();
  });
  new ResizeObserver(() => { if (!root.hidden && root.clientWidth) { L = null; plan(); if (!raf) seek(cur); } }).observe(root);
  new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting;
    if (visible && !raf && (playing || (ended && !reduce))) raf = requestAnimationFrame(frame);
  }).observe(root);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !raf && (playing || (ended && !reduce)) && visible) raf = requestAnimationFrame(frame); });
  return api;
}
