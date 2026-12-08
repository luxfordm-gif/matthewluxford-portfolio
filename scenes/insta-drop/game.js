// Insta Drop, the playable boss fight. Bundled on its own (scripts/build-scenes.mjs -> /assets/playground/insta-drop-game.js)
// and loaded by partials/ship-game.njk; on import it mounts on every [data-ship-game] box once it nears the screen.
// The rules (newGame, step) touch no DOM, so they can be run headless to tune the difficulty.
//   Laptop: click in, then ← → to move and space to shoot (keys are only taken while the box has focus; Esc lets go).
//   Phone:  tap in, then drag anywhere to steer; it fires while the finger is down.
import { GZ, GLYPH, SHIP, C, rnd, rng, ease, pad6, drawStars, drawHeart, drawShip, ensureCSS, heartSVG, fitCanvas, crtFx, sfx } from './boss.js';

// ---------- tuning: a first-timer on a phone should win in ~25-40 s, and can lose. Checked headless with bots that
// aim where the cells are half a second late and never dodge: ~9 in 10 win, in 15-35 s (median ~23) on a phone and
// with the keys, so a person should land around 25-40 s; doing nothing loses in 16-59 s (likes, or the glyph reaching
// the ship). The page plays exactly these rules (checked against a headless page run). ----------
export const TUNE = {
  lives: 3,
  winFrac: 0.18,          // it bursts once fewer than this share of its cells are left
  winHits: 44,            // ... or after this many hits, so the last scattered columns never become a chore
  chip: [[0, 6], [-1, 4], [1, 4], [-2, 3], [2, 3]],   // cells knocked off per hit: [column offset, cells from the bottom]
  fireGap: 0.18,          // s between shots while firing
  maxBullets: 4,
  bulletSpeed: 260,       // dots a second
  sweepRange: 112,        // dots the glyph sweeps across (less on a narrow box), so a wide screen isn't harder
  speedSlow: 20,          // dots a second sideways at full size ...
  speedFast: 45,          // ... and nearly gone (Space Invaders: it speeds up as it loses cells)
  dropsToShip: 10,        // edge bounces before an untouched glyph reaches the ship's row
  heartFirst: 2.2,        // s before the first like drops
  heartGap: [1.6, 3.0],   // s between likes when it's small .. full
  heartAim: 0.25,         // share of likes dropped from the column nearest the ship
  heartSpeed: 50,         // dots a second
  maxHearts: 3,
  invuln: 2.0,            // s of grace after losing a life
  keySpeed: 180,          // dots a second with the arrow keys
};
const N = GLYPH.length;
const COLS = Array.from({ length: GZ }, (_, i) => GLYPH.map((c, k) => [c, k]).filter(([c]) => c.i === i).sort((a, b) => b[0].j - a[0].j).map(([, k]) => k));
const SHORT = 160;                                         // dots on the box's short side (the film used 135; a game wants more room)
const ENTER = 0.9, BOOM_T = 1.1, DIE_T = 1.0, EXIT = [0.45, 1.3, 0.85];

function layout(cw, ch) {
  const sy = ch - (cw > ch ? 30 : 36);                     // the ship's row, as in the film
  const gy0 = Math.max(10, sy - 14 - GZ - 44);             // the glyph starts no more than ~44 dots above the ship's nose
  const range = Math.min(cw - 6, GZ + TUNE.sweepRange), bandL = Math.round((cw - range) / 2);
  const stepPx = Math.max(2, Math.round((range - GZ) / 40));
  return { cw, ch, sy, gy0, stepPx, bandL, bandR: bandL + range, dd: Math.max(1.5, (sy - 14 - gy0 - GZ) / TUNE.dropsToShip) };
}

export function newGame(cw, ch, seed = (Math.random() * 1e9) | 0, mode = 'enter') {
  const s = {
    ...layout(cw, ch), R: rng(seed), mode, mt: 0, t: 0, ev: [],
    gx: Math.round(cw / 2 - GZ / 2), gy: mode === 'idle' ? 0 : -GZ, dir: 1, acc: 0,
    alive: new Uint8Array(N).fill(1), left: N, low: new Int16Array(GZ), minCol: 0, maxCol: GZ - 1, dirty: true,
    ship: { x: cw / 2, y: mode === 'idle' ? 0 : ch + 24, inv: 0, cd: 0, fired: -9, angle: 0 },
    bullets: [], hearts: [], parts: [], flashes: [], lives: TUNE.lives, hits: 0, shots: 0, heartT: TUNE.heartFirst, shake: 0, flash: 0,
    exit: null, boomAt: null, endAt: null,
  };
  if (mode === 'idle') { s.gy = s.gy0; s.ship.y = s.sy; }
  for (let i = 0; i < GZ; i++) s.low[i] = GLYPH[COLS[i][0]].j;
  return s;
}
export const score = s => Math.round((N - s.left) * 1523 / N);  // the whole glyph is worth 1,523, one per account unfollowed
const bottom = s => { let m = -1; for (let i = s.minCol; i <= s.maxCol; i++) if (s.low[i] > m) m = s.low[i]; return s.gy + m + 1; };

function recount(s) {
  let mn = GZ, mx = -1;
  for (let i = 0; i < GZ; i++) {
    let lo = -1; for (const k of COLS[i]) if (s.alive[k]) { lo = GLYPH[k].j; break; }
    s.low[i] = lo; if (lo >= 0) { mn = Math.min(mn, i); mx = Math.max(mx, i); }
  }
  s.minCol = mn; s.maxCol = mx;
}
function knock(s, k, boom) {                               // a cell comes off: it flies, with the film's own trajectories
  s.alive[k] = 0; s.left--; s.dirty = true;
  const c = GLYPH[k], ang = rnd(k * 3.1) * Math.PI * 2, sp = boom ? 18 + rnd(k * 1.7) * 60 : 10 + rnd(k) * 20;
  s.parts.push({ x: s.gx + c.i, y: s.gy + c.j, vx: boom ? (c.i - GZ / 2) * 1.1 + Math.cos(ang) * sp * .5 : Math.cos(ang) * sp,
    vy: boom ? (c.j - GZ / 2) * 1.1 + Math.sin(ang) * sp * .5 - 20 : -12 - rnd(k) * 16, c: c.c, t0: s.t, life: 1.6 });
}
function hitGlyph(s, col) {
  s.hits++; s.flashes.push({ col, lo: s.low[col] + 1, t: s.t });
  for (const [dc, n] of TUNE.chip) {
    const i = col + dc; if (i < 0 || i >= GZ) continue;
    let m = 0; for (const k of COLS[i]) { if (m >= n) break; if (s.alive[k]) { knock(s, k, false); m++; } }
  }
  recount(s); s.ev.push('chip');
  if (s.left / N < TUNE.winFrac || s.hits >= TUNE.winHits) {   // it bursts, like the film's BOOM
    for (let k = 0; k < N; k++) if (s.alive[k]) knock(s, k, true);
    recount(s); s.mode = 'boom'; s.mt = 0; s.boomAt = { x: s.gx + GZ / 2, y: s.gy + GZ / 2, t: s.t };
    s.bullets = []; s.hearts = []; s.shake = .45; s.flash = .1; s.ev.push('boom');
  }
}
function burst(s, x, y, colours, n, spd) {
  for (let k = 0; k < n; k++) { const a = s.R() * Math.PI * 2, v = spd * (.4 + s.R()); s.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, c: colours[k % colours.length], t0: s.t, life: 1.1 }); }
}
// the win: the ship climbs, loops the loop, and leaves to the left
function exitPath(s, u) {
  const E = s.exit, [a, b, c] = EXIT;
  if (u <= a) { const k = u / a, sm = k * k * (3 - 2 * k); return [E.x0 + (E.x1 - E.x0) * sm, E.y0 - (E.y0 - E.y1) * (k * (2 - k) * .5 + k * .5)]; }
  if (u <= a + b) { const k = (u - a) / b, th = -k * Math.PI * 2.5; return [E.x1 - E.R + E.R * Math.cos(th), E.y1 + E.R * Math.sin(th)]; }
  const k = (u - a - b), v = E.R * Math.PI * 2.5 / b; return [E.x1 - E.R - v * k - 240 * k * k, E.y1 - E.R];
}

// one step of the game. inp: { left, right, fire, x (a target x in dots, or null) }
export function step(s, dt, inp = {}) {
  s.t += dt; s.mt += dt;
  const sh = s.ship;
  s.shake = Math.max(0, s.shake - dt); s.flash = Math.max(0, s.flash - dt);
  s.flashes = s.flashes.filter(f => s.t - f.t < .07);
  s.parts = s.parts.filter(p => s.t - p.t0 < p.life);
  if (s.mode === 'idle') {                                 // attract mode: it sways at the top, the ship idles
    s.acc += dt; const iv = s.stepPx / TUNE.speedSlow;
    while (s.acc >= iv) { s.acc -= iv; const nx = s.gx + s.dir * s.stepPx; if (nx < s.bandL || nx + GZ > s.bandR) s.dir = -s.dir; else s.gx = nx; }
    sh.x = s.gx + GZ / 2 + Math.round(Math.sin(s.t * 1.7) * 6);
    return s;
  }
  if (s.mode === 'enter') {
    const k = Math.min(1, s.mt / ENTER);
    s.gy = Math.round(-GZ + (s.gy0 + GZ) * (1 - Math.pow(1 - k, 3)));
    sh.y = Math.round(s.ch + 24 - (s.ch + 24 - s.sy) * Math.min(1, Math.max(0, (s.mt - .2) / .7)));
    if (s.mt >= ENTER) { s.mode = 'play'; s.mt = 0; s.gy = s.gy0; sh.y = s.sy; }
  }
  if (s.mode === 'enter' || s.mode === 'play') {
    // steer: a finger sets a target, the keys push
    if (inp.x != null) sh.x += (inp.x - sh.x) * Math.min(1, dt * 16);
    else sh.x += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * TUNE.keySpeed * dt;
    sh.x = Math.max(11, Math.min(s.cw - 11, sh.x));
    sh.inv = Math.max(0, sh.inv - dt); sh.cd -= dt;
    if (inp.fire && sh.cd <= 0 && s.bullets.length < TUNE.maxBullets && s.mode === 'play') {
      s.bullets.push({ x: Math.round(sh.x), y: sh.y - 14 }); sh.cd = TUNE.fireGap; sh.fired = s.t; s.shots++; s.ev.push('shot');
    }
  }
  if (s.mode === 'play') {
    const frac = s.left / N;
    // Space Invaders stepping: across, drop at the edge, back; faster as it shrinks
    s.acc += dt; const iv = s.stepPx / (TUNE.speedFast + (TUNE.speedSlow - TUNE.speedFast) * frac);
    while (s.acc >= iv) {
      s.acc -= iv; const nx = s.gx + s.dir * s.stepPx;
      if (nx + s.minCol < s.bandL || nx + s.maxCol + 1 > s.bandR) { s.dir = -s.dir; s.gy += s.dd; } else s.gx = nx;
    }
    // bullets: stop at the lowest cell left in their column, or pop a like on the way
    const vb = TUNE.bulletSpeed * dt;
    for (const b of s.bullets) {
      const y1 = b.y - vb;
      const h = s.hearts.find(h => Math.abs(b.x - h.x) <= 3 && y1 <= h.y + 6 && b.y >= h.y - 1);
      if (h) { h.dead = b.dead = true; burst(s, h.x, h.y + 3, ['#ff4d5e', '#ffd0d6', '#b81c3c'], 8, 22); s.ev.push('pop'); continue; }
      const col = Math.floor(b.x - s.gx);
      if (col >= 0 && col < GZ && s.low[col] >= 0 && y1 <= Math.round(s.gy) + s.low[col] + 1 && b.y >= Math.round(s.gy) - 2) {
        b.dead = true; hitGlyph(s, col); if (s.mode !== 'play') break; continue;
      }
      b.y = y1; if (b.y < -4) b.dead = true;
    }
    s.bullets = s.bullets.filter(b => !b.dead);
  }
  if (s.mode === 'play') {
    // likes: dropped from the bottom of a column, some aimed at the ship
    s.heartT -= dt;
    if (s.heartT <= 0 && s.hearts.length < TUNE.maxHearts && s.maxCol >= 0) {
      const frac = s.left / N;
      s.heartT = (TUNE.heartGap[0] + (TUNE.heartGap[1] - TUNE.heartGap[0]) * frac) * (.8 + s.R() * .45);
      let col;
      if (s.R() < TUNE.heartAim) { const want = Math.round(sh.x - s.gx); let best = 1e9; for (let i = s.minCol; i <= s.maxCol; i++) if (s.low[i] >= 0 && Math.abs(i - want) < best) { best = Math.abs(i - want); col = i; } }
      else { do col = s.minCol + Math.floor(s.R() * (s.maxCol - s.minCol + 1)); while (s.low[col] < 0); }
      s.hearts.push({ x: Math.round(s.gx + col), y: Math.round(s.gy) + s.low[col] + 2 }); s.ev.push('drop');
    }
    const vh = TUNE.heartSpeed * dt;
    for (const h of s.hearts) {
      h.y += vh;
      if (sh.inv <= 0 && Math.abs(h.x - sh.x) <= 8 && h.y + 5 >= sh.y - 10 && h.y <= sh.y + 8) {
        h.dead = true; s.lives--; sh.inv = TUNE.invuln; s.shake = .22; s.ev.push('hurt');
        burst(s, h.x, h.y + 3, ['#ff4d5e', '#ffd0d6', '#ffffff'], 10, 26);
        if (s.lives <= 0) { die(s); break; }
      }
      if (h.y > s.ch + 2) h.dead = true;
    }
    s.hearts = s.hearts.filter(h => !h.dead);
    // it reached the ship's row
    if (s.mode === 'play' && bottom(s) >= sh.y - 14) die(s);
  }
  if (s.mode === 'boom' && s.mt >= BOOM_T) {
    s.mode = 'exit'; s.mt = 0; s.ev.push('whoosh');
    const R = Math.round(Math.min(s.cw, s.ch) * .2);
    s.exit = { R, x0: sh.x, y0: sh.y, x1: Math.min(s.cw - 14, Math.max(sh.x, 2 * R + 12)), y1: sh.y - 1.3 * R };
  }
  if (s.mode === 'exit') {
    const u = s.mt, [x, y] = exitPath(s, u), [x2, y2] = exitPath(s, u + .02);
    sh.x = x; sh.y = y; sh.angle = Math.atan2(x2 - x, -(y2 - y));
    if (x < -30 || u > EXIT[0] + EXIT[1] + EXIT[2]) { s.mode = 'win'; s.mt = 0; s.endAt = s.t; s.ev.push('win'); }
  }
  if (s.mode === 'dying' && s.mt >= DIE_T) { s.mode = 'over'; s.mt = 0; s.endAt = s.t; }
  return s;
}
function die(s) {
  s.mode = 'dying'; s.mt = 0; s.shake = .4; s.flash = .08; s.bullets = []; s.ev.push('lose');
  for (const [x, y, c] of SHIP) if (c !== C.outline) s.parts.push({ x: s.ship.x + x, y: s.ship.y - 13 + y, vx: x * 3 + (s.R() - .5) * 30, vy: (y - 11) * 2.5 - 10 - s.R() * 20, c, t0: s.t, life: 1.5 });
}
// keep a game going through a resize: same places as a share of the box
function remap(s, cw, ch) {
  const n = { ...s, ...layout(cw, ch) }, kx = cw / s.cw, ky = (n.sy - 10 - n.gy0) / Math.max(1, s.sy - 10 - s.gy0);
  n.gx = Math.round(s.gx * kx); n.gy = n.gy0 + (s.gy - s.gy0) * ky; n.ship = { ...s.ship, x: s.ship.x * kx, y: s.mode === 'play' || s.mode === 'idle' ? n.sy : s.ship.y };
  n.bullets = []; n.hearts = []; n.parts = []; n.dirty = true;
  return n;
}

// ---------- the box ----------
const reduceQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const fine = '<span class="idf-fine">', coarse = '<span class="idf-coarse">', end = '</span>';

function mount(box) {
  if (box.__shipGame) return; box.__shipGame = true;
  ensureCSS();
  box.querySelectorAll('[data-ship-game-fallback]').forEach(n => n.remove());
  const root = document.createElement('div'); root.className = 'idf idf--game';
  root.innerHTML = `
    <canvas class="idf__cv idf__main" aria-hidden="true"></canvas><div class="idf__flash"></div>
    <div class="idf__msg"><p class="idf__h idf__ttl"></p><button type="button" class="idf__btn idf__play idf__blink">${fine}CLICK HERE TO PLAY${end}${coarse}TAP HERE TO PLAY${end}</button><p class="idf__s idf__how">${fine}ARROWS MOVE · SPACE SHOOTS${end}${coarse}DRAG TO STEER · HOLD TO SHOOT${end}</p></div>
    <div class="idf__crt"><canvas class="idf__cv" aria-hidden="true"></canvas><div class="idf__roll"></div>
      <div class="idf__text"><p class="idf__h"></p><p class="idf__p"></p><p class="idf__s idf__blink"></p></div>
      <div class="idf__scan"></div><div class="idf__vig"></div></div>
    <div class="idf__hud" aria-hidden="true"><div><span class="lbl">1UP</span><b class="sc">000000</b></div>
      <div class="mid">LIVES<div class="idf__lives">${heartSVG().repeat(TUNE.lives)}</div></div><div class="r"><span class="lbl">GOAL</span><b>001523</b></div></div>
    <button type="button" class="idf__mute" aria-label="Sound" aria-pressed="false"></button>
    <p class="idf__sr" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);margin:0"></p>`;
  box.appendChild(root);
  const $ = q => root.querySelector(q);
  const cv = $('.idf__main'), g = cv.getContext('2d'), flashEl = $('.idf__flash'), msg = $('.idf__msg'), msgH = $('.idf__ttl'), playBtn = $('.idf__play');
  const crt = $('.idf__crt'), nc = $('.idf__crt canvas'), n2 = nc.getContext('2d'), roll = $('.idf__roll'), ctext = $('.idf__text');
  const scEl = $('.sc'), lifeEls = [...root.querySelectorAll('.idf__lives svg')], mute = $('.idf__mute'), sr = $('.idf__sr');
  // the glyph lives on its own 48x48 canvas, redrawn only when cells come off
  const gc = document.createElement('canvas'); gc.width = gc.height = GZ; const gg = gc.getContext('2d');
  let F = fitCanvas(cv, root, SHORT), s = newGame(F.cw, F.ch, undefined, 'idle'), paused = false, raf = 0, last = 0, inView = false, starT = 0, shown = '', disp = 0;
  nc.width = F.cw; nc.height = F.ch;
  const inp = { left: false, right: false, fire: false, x: null, keyFire: false, ptr: null };
  const reduce = () => reduceQ.matches;
  const say = t => { sr.textContent = t; };

  function setMute() { mute.textContent = sfx.muted ? 'SOUND OFF' : 'SOUND ON'; mute.setAttribute('aria-pressed', String(sfx.muted)); }
  setMute();
  const busy = () => ['enter', 'play', 'boom', 'exit', 'dying'].includes(s.mode);
  function start() {
    try { sfx.unlock(); } catch (_) {} s = newGame(F.cw, F.ch); paused = false; disp = 0; sfx.play('start'); say('Game started. Three lives.'); ui(); kick();
  }
  function pause(why) { if (!busy() || paused) return; paused = true; inp.left = inp.right = inp.fire = inp.keyFire = false; inp.x = null; ui(); draw(); }
  function resume() { sfx.unlock(); paused = false; last = 0; ui(); kick(); }
  function act() {                                         // space / tap when nothing is in play
    if (paused) return resume();
    if (s.mode === 'idle') return start();
    if ((s.mode === 'win' || s.mode === 'over') && s.t - s.endAt > .8) return start();
  }
  function ui() {
    const state = paused ? 'paused' : s.mode;
    if (state === shown) return; shown = state;
    box.classList.toggle('is-playing', busy() && !paused);
    msg.style.display = state === 'idle' || state === 'paused' ? '' : 'none';
    msgH.textContent = state === 'paused' ? 'PAUSED' : ''; msgH.style.display = state === 'paused' ? '' : 'none';
    playBtn.innerHTML = state === 'paused' ? `${fine}CLICK HERE TO RESUME${end}${coarse}TAP HERE TO RESUME${end}` : `${fine}CLICK HERE TO PLAY${end}${coarse}TAP HERE TO PLAY${end}`;
    playBtn.classList.toggle('idf__blink', state === 'idle');
    const card = state === 'win' || state === 'over';
    crt.classList.toggle('is-on', card);
    if (card) {
      const win = state === 'win', h = ctext.querySelector('.idf__h'), p = ctext.querySelector('.idf__p'), sm = ctext.querySelector('.idf__s');
      h.textContent = win ? 'GAME COMPLETE' : 'GAME OVER'; h.classList.toggle('is-red', !win);
      p.textContent = win ? 'Death to doomscrolling.' : ''; p.style.display = win ? '' : 'none';
      sm.innerHTML = win ? `${fine}PRESS SPACE TO PLAY AGAIN${end}${coarse}TAP TO PLAY AGAIN${end}` : `${fine}PRESS SPACE TO TRY AGAIN${end}${coarse}TAP TO TRY AGAIN${end}`;
      say(win ? `Game complete. Score ${score(s)}. Death to doomscrolling.` : `Game over. Score ${score(s)}.`);
    } else crt.style.opacity = '0';
  }

  function draw() {
    const { cw, ch } = s, R = reduce();
    g.fillStyle = C.bg; g.fillRect(0, 0, cw, ch);
    drawStars(g, cw, ch, R ? 0 : starT, 1);
    const shake = !R && s.shake > 0 ? Math.round(Math.sin(s.t * 90) * 2) : 0;
    // the glyph
    if (s.dirty) { gg.clearRect(0, 0, GZ, GZ); for (let k = 0; k < N; k++) if (s.alive[k]) { const c = GLYPH[k]; gg.fillStyle = c.c; gg.fillRect(c.i, c.j, 1, 1); } s.dirty = false; }
    const gx = Math.round(s.gx) + shake, gy = Math.round(s.gy);
    if (s.left > 0 && s.mode !== 'boom') g.drawImage(gc, gx, gy);
    if (s.flashes.length) { g.fillStyle = '#ffffff'; for (const f of s.flashes) for (let i = Math.max(0, f.col - 4); i <= Math.min(GZ - 1, f.col + 4); i++) for (const k of COLS[i]) if (s.alive[k] && GLYPH[k].j >= f.lo - 7) g.fillRect(gx + i, gy + GLYPH[k].j, 1, 1); }
    // chips and sparks
    for (const p of s.parts) {
      const dt = s.t - p.t0; if (dt > 1.4 && Math.floor(s.t * 12) % 2 === 0) continue;
      g.fillStyle = dt < .08 ? '#ffffff' : p.c; g.fillRect(Math.round(p.x + p.vx * dt) + shake, Math.round(p.y + p.vy * dt + 60 * dt * dt), 1, 1);
    }
    if (s.boomAt && s.t - s.boomAt.t < .7) {
      const k = (s.t - s.boomAt.t) / .7, r = 6 + k * 46; g.fillStyle = k < .5 ? '#ffffff' : '#feda75';
      for (let a = 0; a < 28; a++) { const an = a / 28 * Math.PI * 2; g.fillRect(Math.round(s.boomAt.x + Math.cos(an) * r), Math.round(s.boomAt.y + Math.sin(an) * r * .8), 1, 1); }
    }
    for (const h of s.hearts) drawHeart(g, h.x, Math.round(h.y));
    for (const b of s.bullets) { const y = Math.round(b.y); g.fillStyle = C.cyan; g.fillRect(b.x, y, 1, 3); g.fillStyle = '#ffffff'; g.fillRect(b.x, y, 1, 1); }
    // the ship
    const sh = s.ship;
    if (s.mode !== 'dying' && s.mode !== 'over' && sh.y < ch + 16 && sh.x > -30) {
      const blink = sh.inv > 0 && s.mode === 'play';
      if (!(blink && !R && Math.floor(s.t * 10) % 2)) {
        const fl = s.mode === 'exit' ? 7 + (Math.floor(s.t * 15) % 2 ? 2 : 0) : s.mode === 'enter' ? 5 : 2 + Math.floor(rnd(Math.floor(s.t * 15)) * 3);
        drawShip(g, Math.round(sh.x), Math.round(sh.y), { angle: s.mode === 'exit' ? sh.angle : 0, flame: fl, alpha: blink && R ? .5 : 1, muzzle: s.t - sh.fired < .05 });
      }
    }
    flashEl.style.opacity = !R && s.flash > 0 ? '0.85' : '0';
    cv.style.transform = shake ? `translate(${shake * F.px}px, ${-shake * F.px / 2}px)` : '';
    // the end card
    if (s.mode === 'win' || s.mode === 'over') { const k = s.t - s.endAt; crtFx(n2, cw, ch, s.t, roll, ctext, R); crt.style.opacity = R ? '1' : String(ease(k / .6)); }
    // HUD: the score counts up per cell
    const target = score(s); disp = disp < target ? Math.min(target, disp + Math.max(1, Math.ceil((target - disp) * .25))) : target;
    const sc = pad6(disp); if (scEl.textContent !== sc) scEl.textContent = sc;
    lifeEls.forEach((el, i) => el.classList.toggle('is-lost', i >= s.lives));
  }

  function frame(now) {
    raf = 0;
    if (!inView || document.hidden) return;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
    if (!paused) {
      // a finger on the box steers and fires; keys move and space fires
      const x = inp.ptr != null ? inp.ptr : null;
      const sub = dt > 1 / 50 ? 2 : 1;
      for (let k = 0; k < sub; k++) step(s, dt / sub, { left: inp.left, right: inp.right, fire: inp.keyFire || inp.fire, x });
      starT += dt * (s.mode === 'exit' ? 1.6 : s.mode === 'idle' ? .25 : .5);
      for (const e of s.ev) {
        sfx.play(e, e === 'shot' ? .04 : e === 'chip' ? .03 : 0);
        if (e === 'hurt') say(s.lives > 0 ? `Hit by a like. ${s.lives} ${s.lives === 1 ? 'life' : 'lives'} left.` : '');
      }
      s.ev.length = 0;
    }
    ui(); draw();
    // with reduced motion an idle box is drawn once and left alone
    if (!(reduce() && (s.mode === 'idle' || paused || ((s.mode === 'win' || s.mode === 'over') && s.t - s.endAt > .1)))) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && inView && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }

  // ---- input ----
  const toX = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * s.cw; };
  box.addEventListener('pointerdown', e => {
    if (e.target.closest('.idf__mute, .idf__play')) return;      // the buttons handle their own click
    if (e.button > 0) return;
    if (document.activeElement !== box) box.focus({ preventScroll: true });
    if (!busy() || paused) { act(); if (!(busy() && !paused)) return; }
    if (e.pointerType === 'mouse') return;                  // a mouse clicks in; the keys play
    inp.ptr = toX(e); inp.fire = true; inp.id = e.pointerId;
    try { box.setPointerCapture(e.pointerId); } catch (_) {}
  });
  box.addEventListener('pointermove', e => { if (inp.id === e.pointerId && inp.fire) inp.ptr = toX(e); });
  const up = e => { if (inp.id === e.pointerId) { inp.fire = false; inp.ptr = null; inp.id = null; } };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('contextmenu', e => { if (busy()) e.preventDefault(); });
  box.addEventListener('keydown', e => {
    if (e.target === mute && (e.key === 'Enter' || e.key === ' ')) return;
    const k = e.key;
    if (k === 'Escape') { box.blur(); return; }
    if (k === 'm' || k === 'M') { sfx.setMuted(!sfx.muted); setMute(); return; }
    const L = k === 'ArrowLeft' || k === 'a' || k === 'A', Rk = k === 'ArrowRight' || k === 'd' || k === 'D', Fk = k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W';
    if (!(L || Rk || Fk || k === 'Enter' || k === 'ArrowDown')) return;
    e.preventDefault();                                     // the page never scrolls while the game has the keys
    if ((Fk || k === 'Enter') && !e.repeat && (!busy() || paused)) { act(); return; }
    if (L) inp.left = true; if (Rk) inp.right = true; if (Fk) inp.keyFire = true;
  });
  box.addEventListener('keyup', e => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') inp.left = false;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') inp.right = false;
    if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') inp.keyFire = false;
  });
  box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) pause(); });
  playBtn.addEventListener('click', e => { e.stopPropagation(); box.focus({ preventScroll: true }); if (!busy() || paused) act(); });
  mute.addEventListener('click', e => { e.stopPropagation(); sfx.unlock(); sfx.setMuted(!sfx.muted); setMute(); box.focus({ preventScroll: true }); });

  // ---- pause when off screen or the tab is hidden; re-fit on resize ----
  new IntersectionObserver(es => {
    inView = es[es.length - 1].intersectionRatio > .2;
    if (!inView) pause(); else { ui(); draw(); kick(); }
  }, { threshold: [0, .2, .5] }).observe(box);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else kick(); });
  new ResizeObserver(() => {
    const f = fitCanvas(cv, root, SHORT); nc.width = f.cw; nc.height = f.ch;
    if (f.cw !== s.cw || f.ch !== s.ch) { F = f; s = s.mode === 'idle' ? newGame(f.cw, f.ch, undefined, 'idle') : remap(s, f.cw, f.ch); if (busy()) pause(); }
    F = f; shown = ''; ui(); draw();
  }).observe(root);
  if (typeof reduceQ.addEventListener === 'function') reduceQ.addEventListener('change', () => { shown = ''; ui(); draw(); kick(); });
  ui(); draw();
  box.__game = { get state() { return s; }, get paused() { return paused; }, start, pause, resume };   // for review scripts
}

// mount each box as it nears the screen
if (typeof document !== 'undefined') {
  const boxes = [...document.querySelectorAll('[data-ship-game]')];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); mount(e.target); } }), { rootMargin: '400px 0px' });
    boxes.forEach(b => io.observe(b));
  } else boxes.forEach(mount);
}
