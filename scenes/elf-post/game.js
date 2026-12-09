// Elf Post, the playable bit: Bernard (the head elf) runs left and right under a rain of presents with a sack.
// Bundled on its own (scripts/build-scenes.mjs -> /assets/playground/elf-post-game.js) and loaded by partials/elf-game.njk;
// on import it mounts on every [data-elf-game] box once it nears the screen.
//   Laptop: click in, then ← → (or A D) to run; the mouse also steers. Esc lets go of the keys.
//   Phone:  tap in, then drag anywhere to steer.
// The rules (newGame, step) touch no DOM, so they can be run headless to tune the difficulty.
//
// Rules: a present in the sack is +1 (gold ones +3). A present that hits the snow costs a life (three lives).
// A lump of coal in the sack costs 5 points, but never a life. Every six seconds the whole thing speeds up;
// reach level 12 (about a minute and six seconds) and it's simply too fast: the sleigh leaves without you.

export const TUNE = {
  lives: 3,
  levelEvery: 6,          // s per level
  maxLevel: 12,           // reaching this level ends the shift ("too fast")
  fall0: 30, fallPerLevel: 5,   // dots a second
  gap0: 1.3, gapMul: 0.915, gapMin: 0.42,   // s between drops: shrinks by gapMul a level
  coal0: 0.18, coalPerLevel: 0.02, coalMax: 0.42,   // share of drops that are coal
  goldShare: 0.07,        // of the presents
  coalCost: 5,
  keySpeed: 135,          // dots a second with the arrow keys (at least; a wide box runs at 90% of its width a second)
  sackHalf: 8,            // half the sack's width, dots
};
const PAL = {
  bg0: '#0d1b3a', bg1: '#1d3a63', snow: '#eef4fb', snow2: '#c6d6ea', snow3: '#9fb6d4',
  b: '#8a5a2b', B: '#b27a3c', t: '#d9a35a', g: '#2e8b57', G: '#1f6a41', r: '#c0392b', y: '#f6c945', w: '#ffffff', f: '#f1c9a0',
  k: '#1b1020', o: '#4b2e1a', n: '#7b2f1d',
};

// Bernard, 15 wide: sack held overhead, a green hat with a gold bell, a long white beard, red belt, brown boots
const SPRITE = [
  '..bbbbbbbbbbb..',
  '.bBBBBBBBBBBBb.',
  '.bBtBtBtBtBtBb.',
  '..bbbbbbbbbbb..',
  'f.....y.......f',
  'f....ggg.....f.',
  '.f..ggggg...f..',
  '.f.ggrrrgg.f...',
  '..ffffffffff...',
  '...fkffffkf....',
  '...fffffff.....',
  '..wwwwwwwww....',
  '..wwwwwwwww....',
  '..gggwwwggg....',
  '..ggggwggggg...',
  '..grrrrrrrg....',
  '..gggggggggg...',
  '...oo...oo.....',
];
const LEGS = [['...oo...oo.....', '..ooo...ooo....'], ['....oo.oo......', '...ooo.ooo.....']];
const SW = 15, SH = SPRITE.length;
const GIFT = [
  ['#c0392b', '#f6c945'], ['#2e86de', '#ffffff'], ['#2e8b57', '#f6c945'], ['#9b59b6', '#ffffff'],
];
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

function layout(cw, ch) { return { cw, ch, ground: ch - 11 }; }
export function newGame(cw, ch, seed = (Math.random() * 1e9) | 0, mode = 'idle') {
  const L = layout(cw, ch);
  return { ...L, R: rng(seed), mode, t: 0, mt: 0, ev: [], x: cw / 2, vx: 0, face: 1, walk: 0, hurt: 0, wow: 0, shake: 0,
    items: [], lastX: cw / 2, parts: [], pops: [], lives: TUNE.lives, score: 0, caught: 0, level: 1, spawnT: 1.0, why: '', endAt: 0 };
}
export const levelAt = t => Math.min(TUNE.maxLevel, 1 + Math.floor(t / TUNE.levelEvery));
const fallSpeed = lvl => TUNE.fall0 + TUNE.fallPerLevel * (lvl - 1);

function spawn(s, gap) {
  const lvl = s.level, coal = s.R() < Math.min(TUNE.coalMax, TUNE.coal0 + TUNE.coalPerLevel * (lvl - 1));
  const gold = !coal && s.R() < TUNE.goldShare, sz = coal ? 8 : 9;
  const lo = 6 + sz / 2, hi = s.cw - 6 - sz / 2;
  // presents follow each other within what a runner can cover in the gap, so the keys are never asked for the impossible
  let x = lo + s.R() * (hi - lo);
  if (!coal) { const reach = Math.max(TUNE.keySpeed, s.cw * .9) * gap * .75; x = Math.max(lo, Math.min(hi, s.lastX + (s.R() * 2 - 1) * reach)); s.lastX = x; }
  s.items.push({ x, y: -sz, sz, kind: coal ? 'coal' : gold ? 'gold' : 'gift', v: fallSpeed(lvl) * (.9 + s.R() * .25), c: Math.floor(s.R() * GIFT.length), ph: s.R() * 6.28, spin: coal ? (s.R() < .5 ? 1 : -1) : 0 });
}
function puff(s, x, y, cols, n, spd) {
  for (let k = 0; k < n; k++) { const a = s.R() * Math.PI * 2, v = spd * (.4 + s.R()); s.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, c: cols[k % cols.length], t0: s.t, life: .7 + s.R() * .4 }); }
}
// one step. inp: { left, right, x (a target in dots, or null) , reduce }
export function step(s, dt, inp = {}) {
  s.t += dt; s.mt += dt;
  s.shake = Math.max(0, s.shake - dt); s.hurt = Math.max(0, s.hurt - dt); s.wow = Math.max(0, s.wow - dt);
  s.parts = s.parts.filter(p => s.t - p.t0 < p.life); s.pops = s.pops.filter(p => s.t - p.t0 < .8);
  if (s.mode !== 'play' && s.mode !== 'idle') return s;
  // Bernard runs
  const old = s.x;
  if (inp.x != null) s.x += (inp.x - s.x) * Math.min(1, dt * 18);
  else s.x += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * Math.max(TUNE.keySpeed, s.cw * .9) * dt;
  s.x = Math.max(SW / 2, Math.min(s.cw - SW / 2, s.x));
  s.vx = (s.x - old) / Math.max(dt, 1e-4); if (Math.abs(s.vx) > 8) s.face = Math.sign(s.vx), s.walk += dt * Math.min(14, Math.abs(s.vx) / 6);
  if (s.mode === 'idle') return s;
  s.level = levelAt(s.t);
  if (s.t >= TUNE.levelEvery * (TUNE.maxLevel - 1)) { s.mode = 'over'; s.why = 'fast'; s.endAt = s.t; s.ev.push('lose'); return s; }
  if (s.level !== s.prevLevel) { if (s.prevLevel) { s.ev.push('level'); s.pops.push({ x: s.cw / 2, y: 38, t0: s.t, txt: s.level >= TUNE.maxLevel - 2 ? 'NEARLY TOO FAST!' : 'FASTER!', big: 1 }); } s.prevLevel = s.level; }
  s.spawnT -= dt;
  if (s.spawnT <= 0) { const gap = Math.max(TUNE.gapMin, TUNE.gap0 * Math.pow(TUNE.gapMul, s.level - 1)) * (.8 + s.R() * .4); spawn(s, gap); s.spawnT = gap; }
  const top = s.ground - SH + 2;
  for (const it of s.items) {
    const y0 = it.y + it.sz; it.y += it.v * dt;
    const y1 = it.y + it.sz;
    if (y0 < top + 1 && y1 >= top + 1 && Math.abs(it.x - s.x) <= TUNE.sackHalf + it.sz / 2 - 1) {
      it.dead = true;
      if (it.kind === 'coal') {
        const lost = Math.min(s.score, TUNE.coalCost); s.score -= lost; s.hurt = .5; s.shake = .25; s.ev.push('coal');
        puff(s, it.x, top + 2, ['#2a2a30', '#555560', '#8a8a94'], 12, 34); s.pops.push({ x: it.x, y: top - 4, t0: s.t, txt: '-' + TUNE.coalCost, red: 1 });
      } else {
        const v = it.kind === 'gold' ? 3 : 1; s.score += v; s.caught++; s.wow = .25; s.ev.push(it.kind === 'gold' ? 'gold' : 'catch');
        puff(s, it.x, top, it.kind === 'gold' ? ['#f6c945', '#fff3b0', '#ffffff'] : [GIFT[it.c][0], GIFT[it.c][1], '#ffffff'], it.kind === 'gold' ? 12 : 7, 30);
        s.pops.push({ x: it.x, y: top - 4, t0: s.t, txt: '+' + v, gold: it.kind === 'gold' });
      }
    } else if (y1 >= s.ground + 1) {
      it.dead = true;
      if (it.kind === 'coal') puff(s, it.x, s.ground, ['#2a2a30', '#555560'], 5, 16);
      else {
        s.lives--; s.shake = .3; s.ev.push('miss'); puff(s, it.x, s.ground, ['#ffffff', '#c6d6ea', GIFT[it.c][0]], 8, 24);
        s.pops.push({ x: it.x, y: s.ground - 12, t0: s.t, txt: 'OOPS', red: 1 });
        if (s.lives <= 0) { s.mode = 'over'; s.why = 'lives'; s.endAt = s.t; s.ev.push('lose'); }
      }
    }
  }
  s.items = s.items.filter(i => !i.dead);
  return s;
}

// ---------- the box ----------
const reduceQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const BEST_KEY = 'elf-post-game-best';
const heart = '<svg viewBox="0 0 9 8" aria-hidden="true" shape-rendering="crispEdges"><path d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1z" fill="currentColor"/></svg>';
const fine = '<span class="eg-fine">', coarse = '<span class="eg-coarse">', end = '</span>';

// a tiny sound kit: a few square-wave blips, made when needed
const sfx = (() => {
  let ac = null, muted = false;
  const tone = (f, d, type = 'square', vol = .05, f2 = f, at = 0) => {
    if (muted || !ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
  };
  const lib = {
    start: () => [523, 659, 784].forEach((f, i) => tone(f, .12, 'square', .05, f, i * .09)),
    catch: () => { tone(880, .07); tone(1175, .09, 'square', .045, 1175, .06); },
    gold: () => [784, 988, 1319, 1568].forEach((f, i) => tone(f, .1, 'square', .05, f, i * .055)),
    coal: () => tone(150, .3, 'sawtooth', .08, 50),
    miss: () => tone(330, .22, 'triangle', .08, 110),
    level: () => { tone(440, .08); tone(660, .12, 'square', .05, 660, .08); },
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, .22, 'triangle', .08, f * .9, i * .18)),
  };
  return {
    get muted() { return muted; }, setMuted(m) { muted = m; },
    unlock() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (_) {} },
    play(k) { try { lib[k] && lib[k](); } catch (_) {} },
  };
})();

function mount(box) {
  if (box.__elfGame) return; box.__elfGame = true;
  box.querySelectorAll('[data-elf-game-fallback]').forEach(n => n.remove());
  const root = document.createElement('div'); root.className = 'eg';
  root.innerHTML = `
    <canvas class="eg__cv" aria-hidden="true"></canvas>
    <div class="eg__hud" aria-hidden="true"><div><span class="lbl">SCORE</span><b class="sc">0</b></div>
      <div class="mid"><span class="lbl">LEVEL</span><b class="lv">1</b></div>
      <div class="r"><span class="lbl">LIVES</span><div class="eg__lives">${heart.repeat(TUNE.lives)}</div></div></div>
    <div class="eg__msg"><p class="eg__h">BERNARD'S<br>CATCH</p><p class="eg__s eg__rules">CATCH <i class="gift"></i> · DODGE <i class="coal"></i></p>
      <button type="button" class="eg__btn eg__play eg__blink">${fine}CLICK HERE TO PLAY${end}${coarse}TAP HERE TO PLAY${end}</button>
      <p class="eg__s eg__how">${fine}ARROWS RUN · M SOUND${end}${coarse}DRAG TO RUN${end}</p></div>
    <div class="eg__card" hidden><p class="eg__h eg__ch"></p><p class="eg__p eg__cp"></p><p class="eg__big"><span class="eg__cs"></span> <small>presents</small></p><p class="eg__s eg__best"></p>
      <button type="button" class="eg__btn eg__again">PLAY AGAIN</button></div>
    <button type="button" class="eg__mute" aria-label="Sound" aria-pressed="false"></button>
    <p class="eg__sr" aria-live="polite"></p>`;
  box.appendChild(root);
  const $ = q => root.querySelector(q);
  const cv = $('.eg__cv'), g = cv.getContext('2d'), msg = $('.eg__msg'), card = $('.eg__card'), playBtn = $('.eg__play'), again = $('.eg__again'), mute = $('.eg__mute'), sr = $('.eg__sr');
  const scEl = $('.sc'), lvEl = $('.lv'), lifeEls = [...root.querySelectorAll('.eg__lives svg')];
  let px = 2, F = fit(), s = newGame(F.cw, F.ch, undefined, 'idle'), paused = false, raf = 0, last = 0, inView = false, shown = '', best = 0, snowT = 0;
  try { best = +localStorage.getItem(BEST_KEY) || 0; } catch (_) {}
  const inp = { left: false, right: false, x: null, id: null, mouse: false };
  const reduce = () => reduceQ.matches;
  const say = t => { sr.textContent = t; };
  const snow = Array.from({ length: 36 }, (_, i) => { const r = rng(i * 7919 + 3); return { x: r(), y: r(), v: .4 + r() * .8, p: r() * 6 }; });
  const stars = Array.from({ length: 40 }, (_, i) => { const r = rng(i * 104729 + 11); return { x: r(), y: r() * .62, p: r() * 6, b: r() }; });

  function fit() {
    const w = box.clientWidth || 600, h = box.clientHeight || 340, p = Math.max(2, Math.floor(Math.min(w, h) / 150));
    px = p; root.style.setProperty('--strip', 11 * p + 'px'); const cw = Math.max(80, Math.floor(w / p)), ch = Math.max(80, Math.floor(h / p));
    cv.width = cw; cv.height = ch; cv.style.width = cw * p + 'px'; cv.style.height = ch * p + 'px'; return { cw, ch };
  }
  const setMute = () => { mute.textContent = sfx.muted ? 'SOUND OFF' : 'SOUND ON'; mute.setAttribute('aria-pressed', String(sfx.muted)); };
  setMute();
  const busy = () => s.mode === 'play';
  function start() { try { sfx.unlock(); } catch (_) {} s = newGame(F.cw, F.ch, undefined, 'play'); s.prevLevel = 0; paused = false; sfx.play('start'); say('Game started. Three lives.'); ui(); kick(); }
  function pause() { if (!busy() || paused) return; paused = true; inp.left = inp.right = false; inp.x = null; ui(); draw(); }
  function resume() { sfx.unlock(); paused = false; last = 0; ui(); kick(); }
  function act() { if (paused) return resume(); if (s.mode === 'idle') return start(); if (s.mode === 'over' && s.t - s.endAt > .8) return start(); }
  function ui() {
    const state = paused ? 'paused' : s.mode;
    if (state === shown) return; shown = state;
    box.classList.toggle('is-playing', busy() && !paused);
    msg.hidden = !(state === 'idle' || state === 'paused');
    root.querySelector('.eg__msg .eg__h').innerHTML = state === 'paused' ? 'PAUSED' : "BERNARD'S<br>CATCH";
    root.querySelector('.eg__rules').style.display = state === 'paused' ? 'none' : '';
    playBtn.innerHTML = state === 'paused' ? `${fine}CLICK HERE TO RESUME${end}${coarse}TAP HERE TO RESUME${end}` : `${fine}CLICK HERE TO PLAY${end}${coarse}TAP HERE TO PLAY${end}`;
    playBtn.classList.toggle('eg__blink', state === 'idle');
    card.hidden = state !== 'over';
    if (state === 'over') {
      const fast = s.why === 'fast', newBest = s.score > best;
      if (newBest) { best = s.score; try { localStorage.setItem(BEST_KEY, String(best)); } catch (_) {} }
      $('.eg__ch').textContent = fast ? 'TOO FAST!' : 'SHIFT OVER'; $('.eg__ch').classList.toggle('is-red', !fast);
      $('.eg__cp').textContent = fast ? 'The sleigh left without you.' : 'Too many presents hit the snow.';
      $('.eg__cs').textContent = s.score;
      $('.eg__best').textContent = newBest && s.score > 0 ? 'NEW BEST!' : 'BEST ' + best;
      say(`${fast ? 'Too fast. The sleigh left without you.' : 'Shift over. Too many presents hit the snow.'} Score ${s.score}.`);
      again.disabled = true; setTimeout(() => { again.disabled = false; }, 800);
    }
  }

  const sprite = (x, y, rows, pal, flip) => { for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const c = rows[j][i]; if (c === '.' || c === ' ') continue; g.fillStyle = pal[c] || c; g.fillRect(x + (flip ? rows[j].length - 1 - i : i), y + j, 1, 1); } };
  const text = (t, x, y, col, big) => { g.font = (big ? 8 : 6) + 'px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#000'; g.fillText(t, x + 1, y + 1); g.fillStyle = col; g.fillText(t, x, y); };

  function drawGift(it) {
    const x = Math.round(it.x - it.sz / 2), y = Math.round(it.y), n = it.sz;
    if (it.kind === 'coal') {
      const f = it.spin ? Math.floor(s.t * 4 + it.ph) % 2 : 0;
      sprite(x, y, f ? ['..kkkk..', '.kddddk.', 'kdlddddk', 'kddddldk', 'kddlddk.', '.kkddkk.', '..kkk...'.padEnd(8, '.')] : ['..kkk...', '.kddddk.', 'kddddldk', 'kdlddddk', '.kdddlk.', '.kkddkk.', '..kkkk..'], { k: '#16161c', d: '#2f2f38', l: '#6b6b78' });
      g.fillStyle = '#ff6a3d'; g.fillRect(x + 2, y + 2, 1, 1); g.fillRect(x + 5, y + 2, 1, 1);   // two angry little ember eyes
      return;
    }
    const [a, b] = it.kind === 'gold' ? ['#e0a800', '#fff3b0'] : GIFT[it.c];
    g.fillStyle = '#000'; g.fillRect(x - 1, y + 1, n + 2, n - 1); g.fillStyle = a; g.fillRect(x, y + 2, n, n - 2); g.fillStyle = b; g.fillRect(x + 4, y + 2, 1, n - 2); g.fillRect(x, y + 5, n, 1);
    g.fillStyle = b; g.fillRect(x + 2, y, 2, 2); g.fillRect(x + 5, y, 2, 2); g.fillStyle = '#000'; g.fillRect(x + 4, y + 1, 1, 1);
    if (it.kind === 'gold' && (Math.floor(s.t * 8 + it.ph) % 3 === 0) && !reduce()) { g.fillStyle = '#fff'; g.fillRect(x - 2, y + 3, 1, 1); g.fillRect(x + n + 1, y + 6, 1, 1); }
  }
  function draw() {
    const { cw, ch, ground } = s, R = reduce();
    const gr = g.createLinearGradient(0, 0, 0, ground); gr.addColorStop(0, PAL.bg0); gr.addColorStop(1, PAL.bg1); g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
    for (const st of stars) { const tw = R ? 1 : (Math.sin(s.t * 2 + st.p) + 1) / 2; g.fillStyle = tw > .5 || st.b > .6 ? '#ffffff' : '#7f93c2'; g.fillRect(Math.floor(st.x * cw), Math.floor(st.y * ground), 1, 1); }
    // a far fir line
    g.fillStyle = '#12304a'; for (let x = 0; x < cw; x += 13) { const h = 7 + ((x * 7) % 9); g.fillRect(x + 4, ground - h, 1, h); g.fillRect(x + 3, ground - h + 2, 3, h - 2); g.fillRect(x + 2, ground - h + 4, 5, h - 4); }
    if (!R) for (const f of snow) { f.y += f.v * .0035; if (f.y > 1) f.y = 0; g.fillStyle = '#ffffffcc'; g.fillRect(Math.floor(f.x * cw + Math.sin(s.t + f.p) * 2), Math.floor(f.y * ground), 1, 1); }
    g.fillStyle = PAL.snow; g.fillRect(0, ground, cw, ch - ground); g.fillStyle = PAL.snow2; g.fillRect(0, ground + 3, cw, 1); g.fillStyle = PAL.snow3; for (let x = 3; x < cw; x += 11) g.fillRect(x, ground + 6 + (x % 3), 3, 1);
    for (const it of s.items) drawGift(it);
    // Bernard
    const shake = !R && s.shake > 0 ? Math.round(Math.sin(s.t * 80) * 1) : 0;
    const bx = Math.round(s.x - SW / 2) + shake, bob = s.mode === 'over' ? 0 : (!R && Math.abs(s.vx) > 8 ? (Math.floor(s.walk) % 2) : (R ? 0 : (Math.floor(s.t * 2) % 2 ? 0 : 0))), by = ground - SH + 1 - (s.wow > 0 && !R ? 1 : 0);
    const rows = SPRITE.slice(0, SH - 1).concat([LEGS[Math.floor(s.walk) % 2][s.hurt > 0 ? 1 : 0]]);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx + 2, ground + 1, SW - 4, 2);
    if (s.hurt > 0 && !R && Math.floor(s.t * 20) % 2) { sprite(bx, by, rows.map(r => r.replace(/[^.]/g, 'S')), { S: '#ff9a8a' }, s.face < 0); } else sprite(bx, by, rows, PAL, s.face < 0);
    for (const p of s.parts) { const dt = s.t - p.t0; g.fillStyle = p.c; g.fillRect(Math.round(p.x + p.vx * dt), Math.round(p.y + p.vy * dt + 60 * dt * dt), 1, 1); }
    for (const p of s.pops) { const k = (s.t - p.t0) / .8; text(p.txt, Math.round(p.x), Math.round(p.y - k * 10), p.red ? '#ff6a5e' : p.gold ? '#f6c945' : p.big ? '#ffe27a' : '#ffffff', !!p.big); }
    // HUD
    if (scEl.textContent !== String(s.score)) scEl.textContent = s.score;
    const lv = s.mode === 'idle' ? 1 : s.level; if (lvEl.textContent !== String(lv)) lvEl.textContent = lv;
    lifeEls.forEach((el, i) => el.classList.toggle('is-lost', i >= s.lives));
  }

  function frame(now) {
    raf = 0;
    if (!inView || document.hidden) return;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
    if (!paused) {
      const sub = dt > 1 / 50 ? 2 : 1;
      for (let k = 0; k < sub; k++) step(s, dt / sub, { left: inp.left, right: inp.right, x: inp.x });
      for (const e of s.ev) sfx.play(e);
      s.ev.length = 0;
    }
    ui(); draw();
    if (!(reduce() && (s.mode === 'idle' || paused || s.mode === 'over'))) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && inView && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }

  // ---- input ----
  const toX = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * s.cw; };
  box.addEventListener('pointerdown', e => {
    if (e.target.closest('.eg__mute, .eg__btn')) return;
    if (e.button > 0) return;
    if (document.activeElement !== box) box.focus({ preventScroll: true });
    if (!busy() || paused) { act(); return; }
    if (e.pointerType === 'mouse') return;
    inp.x = toX(e); inp.id = e.pointerId; try { box.setPointerCapture(e.pointerId); } catch (_) {}
  });
  box.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (busy() && !paused && document.activeElement === box) { inp.x = toX(e); inp.mouse = true; } return; }
    if (inp.id === e.pointerId) inp.x = toX(e);
  });
  const up = e => { if (inp.id === e.pointerId) { inp.x = null; inp.id = null; } };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { inp.x = null; inp.mouse = false; } });
  box.addEventListener('keydown', e => {
    if ((e.target === mute || e.target === playBtn || e.target === again) && (e.key === 'Enter' || e.key === ' ')) return;
    const k = e.key;
    if (k === 'Escape') { box.blur(); return; }
    if (k === 'm' || k === 'M') { sfx.setMuted(!sfx.muted); setMute(); return; }
    const L = k === 'ArrowLeft' || k === 'a' || k === 'A', Rk = k === 'ArrowRight' || k === 'd' || k === 'D', Go = k === ' ' || k === 'Enter' || k === 'Spacebar';
    if (!(L || Rk || Go)) return;
    e.preventDefault();
    if (Go && !e.repeat && (!busy() || paused)) { act(); return; }
    if (L) { inp.left = true; inp.x = null; } if (Rk) { inp.right = true; inp.x = null; }
  });
  box.addEventListener('keyup', e => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') inp.left = false;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') inp.right = false;
  });
  box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) pause(); });
  playBtn.addEventListener('click', e => { e.stopPropagation(); box.focus({ preventScroll: true }); if (!busy() || paused) act(); });
  again.addEventListener('click', e => { e.stopPropagation(); box.focus({ preventScroll: true }); if (s.mode === 'over') start(); });
  mute.addEventListener('click', e => { e.stopPropagation(); sfx.unlock(); sfx.setMuted(!sfx.muted); setMute(); box.focus({ preventScroll: true }); });

  new IntersectionObserver(es => {
    inView = es[es.length - 1].intersectionRatio > .2;
    if (!inView) pause(); else { ui(); draw(); kick(); }
  }, { threshold: [0, .2, .5] }).observe(box);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else kick(); });
  new ResizeObserver(() => {
    const f = fit();
    if (f.cw !== s.cw || f.ch !== s.ch) { F = f; const was = busy(); if (s.mode === 'idle') s = newGame(f.cw, f.ch, undefined, 'idle'); else { Object.assign(s, layout(f.cw, f.ch)); s.items = []; s.x = Math.min(s.x, f.cw - SW / 2); } if (was) pause(); }
    F = f; shown = ''; ui(); draw();
  }).observe(box);
  if (typeof reduceQ.addEventListener === 'function') reduceQ.addEventListener('change', () => { shown = ''; ui(); draw(); kick(); });
  const fontsReady = document.fonts && document.fonts.load ? document.fonts.load('8px "Press Start 2P"').catch(() => {}) : Promise.resolve();
  fontsReady.then(() => { ui(); draw(); });
  ui(); draw();
  box.__game = { get state() { return s; }, get paused() { return paused; }, start, pause, resume };   // for review scripts
}

if (typeof document !== 'undefined') {
  const boxes = [...document.querySelectorAll('[data-elf-game]')];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); mount(e.target); } }), { rootMargin: '400px 0px' });
    boxes.forEach(b => io.observe(b));
  } else boxes.forEach(mount);
}
