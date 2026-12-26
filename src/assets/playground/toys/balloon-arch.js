// Balloon arch: hold to blow a balloon up, let go and it floats into place.
// Hold too long and it pops. Canvas 2D, pre-rendered balloon sprites.

const COLOURS = {
  blush:  ['#fbe3dc', '#e8b0a2', '#c4857a'],
  cream:  ['#fffaf0', '#eee0c8', '#c9b595'],
  clay:   ['#e2b79c', '#b9846a', '#8a5a45'],
  sage:   ['#d5dfcb', '#a3b394', '#70826a'],
  gold:   ['#fbebc6', '#d3ae6c', '#9a7740'],
};
// Colour of each balloon you blow, in the order they are used.
const MAIN = ['blush', 'cream', 'clay', 'blush', 'sage', 'cream', 'gold', 'blush', 'clay', 'cream', 'blush'];
const FILL = ['cream', 'blush', 'gold', 'clay', 'sage', 'blush', 'cream'];
const ORDER = [0, 10, 1, 9, 2, 8, 3, 7, 4, 6, 5];
const N = ORDER.length;
const T_FULL = 1.6, T_STRAIN = 1.45, T_POP = 2.35; // seconds

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const back = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

// The arch in unit space: up the left leg, over an ellipse, down the right leg.
const L = .185, R = .815, BASE = .885, SPRING = .52, TOP = .215;
const PATH = (() => {
  const pts = [];
  const rx = (R - L) / 2, ry = SPRING - TOP;
  for (let i = 0; i <= 30; i++) pts.push([L, lerp(BASE, SPRING, i / 30)]);
  for (let i = 1; i < 60; i++) { const a = Math.PI * (1 - i / 60); pts.push([.5 + Math.cos(a) * rx, SPRING - Math.sin(a) * ry]); }
  for (let i = 0; i <= 30; i++) pts.push([R, lerp(SPRING, BASE, i / 30)]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, len, total: len[len.length - 1] };
})();
function along(t) {
  const d = clamp(t) * PATH.total;
  let i = 1;
  while (i < PATH.len.length - 1 && PATH.len[i] < d) i++;
  const a = PATH.pts[i - 1], b = PATH.pts[i];
  const k = (d - PATH.len[i - 1]) / (PATH.len[i] - PATH.len[i - 1] || 1);
  const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
  // normal points outwards from the arch
  return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), tx: dx / m, ty: dy / m, nx: dy / m, ny: -dx / m };
}

// Where each slot's little balloons and leaves sit: fixed, so the arch is art-directed.
const SLOTS = Array.from({ length: N }, (_, i) => {
  const r = rng(91 + i * 37);
  const t = (i + .5) / N, p = along(t);
  const at = (tan, nor) => ({ x: p.x + p.tx * tan + p.nx * nor, y: p.y + p.ty * tan + p.ny * nor });
  const fills = [];
  // two mid-sized ones tucked behind, then small ones clustered over the joins
  const spots = [[-.05, .05, 0], [.052, -.046, 0], [.078, .03, 2], [-.078, -.022, 2], [.004, i % 2 ? .064 : -.058, 2], [.066, .062, 0], [.085, -.016, 2]];
  spots.forEach(([tan, nor, z], k) => {
    const q = at(tan + (r() - .5) * .018, nor + (r() - .5) * .014);
    const size = k < 2 ? .052 + r() * .012 : k === 4 || k === 6 ? .021 + r() * .009 : .032 + r() * .016;
    q.y = Math.min(q.y, .928 - size); // nothing sinks through the floor
    fills.push({ ...q, r: size, z, col: FILL[(i * 3 + k * 2 + (r() * 2 | 0)) % FILL.length], phase: r() * 6.3, rot: (r() - .5) * .5 });
  });
  const leaves = [];
  const side = i % 2 ? 1 : -1;
  [[side * .05, .062, 1], [-side * .06, -.055, -1], [side * .005, .07, 1]].forEach(([tan, nor, out], k) => {
    if (k === 2 && i % 3) return;
    const q = at(tan, nor * .7);
    const ang = Math.atan2(p.ny * out, p.nx * out) + (r() - .5) * 1.3;
    leaves.push({ ...q, ang, len: .085 + r() * .035, bend: (r() - .5) * .05, phase: r() * 6.3, seed: 7 + i * 11 + k });
  });
  const main = at((r() - .5) * .024, (r() - .5) * .036);
  main.y = Math.min(main.y, .842);
  return { t, ...main, phase: r() * 6.3, rot: (r() - .5) * .35, fills, leaves };
});

export default function mount(root, api) {
  const play = api.mode !== 'tile';
  const reduced = !!api.reduced;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;';
  canvas.className = 'toy-arch';
  const ringCss = document.createElement('style');
  ringCss.textContent = '.toy-arch:focus-visible{outline:2px solid var(--ink);outline-offset:-2px}';
  root.appendChild(ringCss);
  root.appendChild(canvas);
  const g = canvas.getContext('2d');
  let hintEl, live;
  if (play) {
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'button');
    canvas.setAttribute('aria-label', 'Balloon arch. Hold space to blow up a balloon, let go to add it to the arch.');
    canvas.style.cssText += 'touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;border-radius:12px;';
    hintEl = document.createElement('div');
    hintEl.style.cssText = 'position:absolute;left:0;right:0;top:1.5%;text-align:center;font-size:13px;line-height:1.3;pointer-events:none;color:var(--muted-strong);';
    root.appendChild(hintEl);
    live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);';
    root.appendChild(live);
  }

  let S = 0, dpr = 1, sprites = {}, leafSprites = [];
  let raf = 0, visible = true, dead = false, last = 0, clock = 0;
  let placed = [], flights = [], hold = null, bits = [], doneAt = 0, leaving = 0, popGhost = 0;
  let hintUntil = 0;
  let colours = { line: '#eae6dd', muted: '#9a958d', text: '#0a0a0a' }, colourAt = -1e9;

  const slotOf = k => ORDER[k];
  const count = () => placed.length + flights.length;

  if (!play) placed = ORDER.map((s, k) => ({ slot: s, k, size: [.75, .55, .65, .9, .8, .5, .6, .95, .7, .6, 1][k], at: -9 }));

  // ---------- sprites ----------
  function balloonSprite(name) {
    const [hi, mid, lo] = COLOURS[name];
    const r = Math.max(8, Math.ceil(S * .17 * dpr));
    const c = document.createElement('canvas');
    c.width = c.height = r * 2 + 4;
    const x = c.getContext('2d');
    x.translate(r + 2, r + 2);
    const metal = name === 'gold';
    let gr = x.createRadialGradient(-r * .34, -r * .42, r * .05, -r * .06, -r * .08, r * 1.14);
    gr.addColorStop(0, hi); gr.addColorStop(metal ? .4 : .5, mid); gr.addColorStop(1, lo);
    x.fillStyle = gr;
    x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill();
    // light bouncing back up into the bottom edge
    gr = x.createRadialGradient(r * .24, r * .62, 0, r * .24, r * .62, r * .5);
    gr.addColorStop(0, 'rgba(255,245,232,.34)'); gr.addColorStop(1, 'rgba(255,245,232,0)');
    x.fillStyle = gr; x.fill();
    if (metal) { // chrome: a soft second light from the far side
      gr = x.createRadialGradient(r * .5, -r * .1, 0, r * .5, -r * .1, r * .42);
      gr.addColorStop(0, 'rgba(255,240,205,.5)'); gr.addColorStop(1, 'rgba(255,240,205,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill();
    }
    // soft window highlight
    x.save(); x.translate(-r * .38, -r * .45); x.rotate(-.72); x.scale(1, .58);
    gr = x.createRadialGradient(0, 0, 0, 0, 0, r * .34);
    gr.addColorStop(0, metal ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.78)');
    gr.addColorStop(.55, 'rgba(255,255,255,.38)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.beginPath(); x.arc(0, 0, r * .34, 0, Math.PI * 2); x.fill();
    x.restore();
    return c;
  }
  // a eucalyptus sprig: a stem with paired round leaves, drawn pointing right
  function sprigSprite(seed) {
    const r = rng(seed);
    const w = Math.ceil(S * .17 * dpr) || 8, h = Math.ceil(w * .6);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.translate(0, h / 2);
    x.strokeStyle = '#6f8067'; x.lineWidth = Math.max(1, w * .014); x.lineCap = 'round';
    const bend = (r() - .5) * h * .3;
    x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w * .5, bend, w * .93, bend * .4); x.stroke();
    const greens = ['#8a9d80', '#a4b598', '#718469', '#95a789'];
    for (let i = 0; i < 9; i++) {
      const t = .18 + i * .092;
      const px = w * .93 * t, py = 2 * (1 - t) * t * bend + t * t * bend * .4;
      const s = i % 2 ? 1 : -1, len = w * (.17 - t * .07);
      x.save(); x.translate(px, py); x.rotate(s * (.75 + r() * .35) * (i === 8 ? 0 : 1));
      x.fillStyle = greens[(r() * greens.length) | 0];
      x.beginPath(); x.ellipse(len * .55, 0, len * .55, len * .32, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = Math.max(1, w * .006);
      x.beginPath(); x.moveTo(0, 0); x.lineTo(len * .8, 0); x.stroke();
      x.restore();
    }
    return c;
  }
  function build() {
    sprites = {};
    Object.keys(COLOURS).forEach(n => sprites[n] = balloonSprite(n));
    leafSprites = [3, 17, 29, 41].map(sprigSprite);
  }
  function resize() {
    const w = Math.min(root.clientWidth, root.clientHeight || root.clientWidth), d = Math.min(2, window.devicePixelRatio || 1);
    if (!w || (w === S && d === dpr)) return;
    S = w; dpr = d;
    canvas.width = canvas.height = Math.round(S * dpr);
    build();
    draw();
  }

  // ---------- drawing ----------
  function balloon(col, x, y, r, sx = 1, sy = 1, rot = 0) {
    const s = sprites[col];
    g.save(); g.translate(x, y); g.rotate(rot);
    const w = r * 2 * sx * (s.width / (s.width - 4)), h = r * 2 * sy * (s.width / (s.width - 4));
    g.drawImage(s, -w / 2, -h / 2, w, h);
    g.restore();
  }
  function knot(col, x, y, r, rot = 0) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = COLOURS[col][2];
    g.beginPath(); g.moveTo(0, -r * .4); g.quadraticCurveTo(r * .8, r * .9, r * .45, r); g.lineTo(-r * .45, r); g.quadraticCurveTo(-r * .8, r * .9, 0, -r * .4); g.fill();
    g.restore();
  }
  function string(x0, y0, x1, y1, sway) {
    g.strokeStyle = colours.muted; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + sway, lerp(y0, y1, .35), x1 - sway, lerp(y0, y1, .7), x1, y1); g.stroke();
  }
  const bob = (ph, amp) => reduced ? [0, 0] : [Math.sin(clock * .9 + ph) * amp * .5, Math.sin(clock * 1.35 + ph * 1.7) * amp];
  function wave(t) { // ripple through the finished arch
    if (!doneAt || reduced) return 0;
    const a = clock - doneAt - t * .7;
    return a > 0 && a < .6 ? Math.sin(a / .6 * Math.PI) : 0;
  }
  function lift(t) { // balloons leaving when you start again
    if (!leaving) return [0, 1];
    const k = clamp((clock - leaving - t * .25) / .8);
    return [-k * k * k * 1.1, 1 - clamp((k - .5) * 2)];
  }

  function draw() {
    if (!S) return;
    if (clock - colourAt > 1 || colourAt < 0) {
      colours = { line: api.color('--line') || colours.line, muted: api.color('--muted') || colours.muted, text: api.color('--ink') || colours.text };
      colourAt = clock;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, S, S);

    // floor and the bare frame
    g.lineCap = 'round';
    g.strokeStyle = colours.line; g.lineWidth = Math.max(1, S * .004);
    g.beginPath(); g.moveTo(S * .06, S * .93); g.lineTo(S * .94, S * .93); g.stroke();
    g.strokeStyle = colours.muted; g.globalAlpha = .55; g.lineWidth = Math.max(1, S * .005);
    g.beginPath();
    PATH.pts.forEach((p, i) => i ? g.lineTo(p[0] * S, p[1] * S) : g.moveTo(p[0] * S, p[1] * S));
    g.stroke();
    [L, R].forEach(x => {
      g.beginPath(); g.moveTo(S * x, S * BASE); g.lineTo(S * x, S * .928);
      g.moveTo(S * (x - .045), S * .928); g.lineTo(S * (x + .045), S * .928); g.stroke();
    });
    g.globalAlpha = 1;

    // where the next one is going
    if (play && !doneAt && count() < N) {
      const s = SLOTS[slotOf(count())];
      g.strokeStyle = colours.muted; g.setLineDash([3, 5]); g.lineWidth = 1.25;
      g.beginPath(); g.arc(s.x * S, s.y * S, S * .062, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }

    const items = placed.map(p => ({ p, s: SLOTS[p.slot], age: clock - p.at }));
    // greenery first
    for (const { s, age } of items) {
      s.leaves.forEach((f, i) => {
        const k = reduced ? 1 : clamp((age - .12 - i * .08) / .55);
        if (!k) return;
        const [ly, a] = lift(s.t);
        const sp = leafSprites[f.seed % leafSprites.length];
        const len = f.len * S * back(k), h = len * sp.height / sp.width;
        g.save(); g.globalAlpha = a;
        g.translate(f.x * S, (f.y + ly) * S);
        g.rotate(f.ang + (reduced ? 0 : Math.sin(clock * 1.1 + f.phase) * .05) + wave(s.t) * .12);
        g.drawImage(sp, 0, -h / 2, len, h);
        g.restore();
      });
    }
    const fillsAt = z => {
      for (const { s, age } of items) {
        s.fills.forEach((f, i) => {
          if (f.z !== z) return;
          const k = reduced ? 1 : clamp((age - .05 - i * .075) / .45);
          if (!k) return;
          const [bx, by] = bob(f.phase, .0035), [ly, a] = lift(s.t);
          g.globalAlpha = a;
          balloon(f.col, (f.x + bx) * S, (f.y + by + ly - wave(s.t) * .012) * S, f.r * S * back(k) * (1 + wave(s.t) * .08), .96, 1.04, f.rot);
          g.globalAlpha = 1;
        });
      }
    };
    fillsAt(0);
    for (const { p, s, age } of items) {
      const [bx, by] = bob(s.phase, .004), [ly, a] = lift(s.t);
      const settle = reduced || age > 1 ? 0 : Math.sin(age * 17) * Math.exp(-age * 6) * .14;
      g.globalAlpha = a;
      balloon(MAIN[p.k], (s.x + bx) * S, (s.y + by + ly - wave(s.t) * .016) * S,
        S * lerp(.057, .086, p.size) * (1 + wave(s.t) * .07), 1 + settle, 1.05 - settle, s.rot);
      g.globalAlpha = 1;
    }
    fillsAt(2);

    // balloons on their way up
    for (const f of flights) {
      const s = SLOTS[f.slot];
      const k = easeIO(clamp((clock - f.at) / f.dur));
      const mx = lerp(.5, s.x, .1), my = Math.min(.36, s.y - .05);
      const x = (1 - k) * (1 - k) * f.x + 2 * (1 - k) * k * mx + k * k * s.x;
      const y = (1 - k) * (1 - k) * f.y + 2 * (1 - k) * k * my + k * k * s.y;
      const r = lerp(f.r, lerp(.057, .086, f.size), k);
      const rot = Math.sin(k * 9) * .16 * (1 - k) + s.rot * k;
      const col = MAIN[f.k];
      g.globalAlpha = 1 - k;
      string(x * S, (y + r * 1.15) * S, (x + Math.sin(k * 7) * .02) * S, (y + r * 1.15 + .12) * S, Math.sin(clock * 6) * S * .015);
      knot(col, x * S, (y + r * 1.1) * S, r * S * .16, rot);
      g.globalAlpha = 1;
      balloon(col, x * S, y * S, r * S, .94, 1.1 - k * .05, rot);
    }

    if (play) drawPump();

    for (const b of bits) {
      g.save(); g.globalAlpha = clamp(b.life * 2);
      g.translate(b.x * S, b.y * S); g.rotate(b.a);
      g.fillStyle = b.c;
      if (b.shard) { g.beginPath(); g.moveTo(-b.s * S, 0); g.quadraticCurveTo(0, -b.s * S * 1.1, b.s * S, 0); g.quadraticCurveTo(0, -b.s * S * .3, -b.s * S, 0); g.fill(); g.strokeStyle = b.edge; g.lineWidth = 1; g.stroke(); }
      else g.fillRect(-b.s * S / 2, -b.s * S * .3, b.s * S, b.s * S * .6 * Math.abs(Math.cos(b.a * 2.3)) + 1);
      g.restore();
    }
    if (popGhost && clock - popGhost < 1.3) {
      g.globalAlpha = clamp((1.3 - (clock - popGhost)) / .25);
      g.fillStyle = colours.text; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `600 ${Math.max(16, S * .045)}px Inter, system-ui, sans-serif`;
      g.fillText('(too long)', S * .5, S * .6);
      g.globalAlpha = 1;
    }
    if (popGhost && clock - popGhost < .22 && !reduced) {
      const k = (clock - popGhost) / .22;
      g.strokeStyle = colours.muted; g.lineWidth = 2; g.globalAlpha = 1 - k;
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2 + .2;
        g.beginPath();
        g.moveTo(S * (.5 + Math.cos(a) * (.13 + k * .08)), S * (.62 + Math.sin(a) * (.14 + k * .08)));
        g.lineTo(S * (.5 + Math.cos(a) * (.17 + k * .1)), S * (.62 + Math.sin(a) * (.18 + k * .1)));
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  const NOZZLE = .862;
  function holdState() {
    const t = hold ? clock - hold.at : 0;
    const grow = easeOut(clamp(t / T_FULL));
    const strain = clamp((t - T_STRAIN) / (T_POP - T_STRAIN));
    const r = lerp(.038, .148, grow) + strain * .014;
    return { t, grow, strain, r };
  }
  function drawPump() {
    if (doneAt) return;
    const x = .5 * S;
    const k = Math.min(count(), N - 1);
    const col = MAIN[k];
    // a little brass pump nozzle
    g.fillStyle = '#b99a62';
    g.beginPath(); g.moveTo(x - S * .012, S * (NOZZLE + .012)); g.lineTo(x + S * .012, S * (NOZZLE + .012)); g.lineTo(x + S * .02, S * .906); g.lineTo(x - S * .02, S * .906); g.fill();
    g.fillStyle = '#8f7545';
    g.beginPath(); g.roundRect(x - S * .058, S * .902, S * .116, S * .028, S * .012); g.fill();
    if (count() >= N) return;
    if (hold) {
      const h = holdState();
      const shake = reduced ? 0 : h.strain * h.strain * S * .008;
      const jx = (Math.random() - .5) * shake, jy = (Math.random() - .5) * shake;
      const wob = reduced ? 0 : Math.sin(clock * 14) * .012 * (1 - h.strain);
      const y = NOZZLE - h.r * 1.16 - .012;
      balloon(col, x + jx, y * S + jy, h.r * S, .95 + wob, 1.12 - wob - h.strain * .07, 0);
      knot(col, x + jx * .4, (y + h.r * 1.12) * S, S * (.01 + h.grow * .012));
      // stretched thin: paler, with a second, sharper glint
      if (h.strain > 0) {
        g.fillStyle = `rgba(255,255,255,${h.strain * .26})`;
        g.beginPath(); g.ellipse(x + jx, y * S + jy, h.r * S * .95, h.r * S * 1.04, 0, 0, Math.PI * 2); g.fill();
      }
    } else {
      // the next balloon, waiting, limp on the nozzle
      const sway = reduced ? 0 : Math.sin(clock * 1.6) * .08;
      g.save(); g.translate(x, S * (NOZZLE + .012)); g.rotate(sway);
      balloon(col, 0, -S * .064, S * .034, .84, 1.22);
      knot(col, 0, -S * .018, S * .011);
      g.restore();
    }
  }

  // ---------- sound ----------
  const actx = () => (api.audio ? api.audio() : null);
  function tone(f0, f1, dur, vol, type = 'sine', delay = 0) {
    const a = actx(); if (!a) return;
    const t = a.currentTime + delay, o = a.createOscillator(), v = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + .012); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(v).connect(a.destination); o.start(t); o.stop(t + dur + .02);
  }
  let noiseBuf, noiseCtx;
  function noise(a) {
    if (noiseCtx !== a) {
      noiseCtx = a;
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = a.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
  }
  function hiss() { // air going in, with a rubbery squeak near the limit
    const a = actx(); if (!a) return null;
    const t = a.currentTime;
    const n = noise(a), f = a.createBiquadFilter(), v = a.createGain();
    f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1700, t + T_POP);
    v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.05, t + .08);
    n.connect(f).connect(v).connect(a.destination); n.start(t);
    const o = a.createOscillator(), ov = a.createGain(), lfo = a.createOscillator(), depth = a.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(620, t + T_STRAIN); o.frequency.linearRampToValueAtTime(1250, t + T_POP);
    lfo.frequency.value = 17; depth.gain.value = 45; lfo.connect(depth).connect(o.frequency);
    ov.gain.setValueAtTime(0, t); ov.gain.setValueAtTime(.0001, t + T_STRAIN); ov.gain.exponentialRampToValueAtTime(.045, t + T_POP);
    o.connect(ov).connect(a.destination); o.start(t); lfo.start(t);
    return () => {
      const now = a.currentTime;
      [v, ov].forEach(x => { x.gain.cancelScheduledValues(now); x.gain.setTargetAtTime(0, now, .02); });
      [n, o, lfo].forEach(x => x.stop(now + .12));
    };
  }
  function bang() {
    const a = actx(); if (!a) return;
    const t = a.currentTime, n = noise(a), f = a.createBiquadFilter(), v = a.createGain();
    f.type = 'lowpass'; f.frequency.value = 3800;
    v.gain.setValueAtTime(.22, t); v.gain.exponentialRampToValueAtTime(.0001, t + .11);
    n.connect(f).connect(v).connect(a.destination); n.start(t); n.stop(t + .13);
    tone(180, 60, .12, .12);
  }
  const PENTA = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];

  // ---------- play ----------
  function hint(text, forSecs = 0) {
    if (!hintEl) return;
    hintUntil = forSecs ? clock + forSecs : 0;
    hintEl.style.top = doneAt ? 'auto' : '1.5%';
    hintEl.style.bottom = doneAt ? '1%' : 'auto';
    hintEl.textContent = text;
  }
  const defaultHint = () => doneAt ? '(tap to start again)' : count() === 0 ? '(press and hold to blow up a balloon)' : count() >= N ? '' : '(hold, then let go)';

  function start() {
    if (leaving) return;
    if (doneAt) {
      if (clock - doneAt < .8) return;
      if (reduced) reset(); else { leaving = clock; tone(520, 900, .5, .03); hint(''); }
      wake(); return;
    }
    if (hold || count() >= N) return;
    popGhost = 0; bits = bits.filter(b => !b.shard);
    hold = { at: clock, stop: hiss() };
    wake(); draw();
  }
  function release(cancel) {
    if (!hold) return;
    const h = holdState();
    hold.stop && hold.stop();
    hold = null;
    if (cancel) { draw(); return; }
    const k = count(), slot = slotOf(k), size = clamp((h.r - .038) / (.148 - .038));
    tone(280, 520, .13, .05);
    if (reduced) { placed.push({ slot, k, size, at: clock }); landed(k); }
    else flights.push({ slot, k, size, r: h.r, x: .5, y: NOZZLE - h.r * 1.16 - .012, at: clock, dur: .95 });
    hint(defaultHint());
    wake(); draw();
  }
  function pop() {
    const h = holdState();
    hold.stop && hold.stop();
    hold = null;
    bang();
    const col = COLOURS[MAIN[Math.min(count(), N - 1)]];
    popGhost = clock;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2 + Math.random() * .4, v = .25 + Math.random() * .5;
      const b = { shard: true, x: .5 + Math.cos(a) * h.r * .6, y: NOZZLE - h.r * 1.16 + Math.sin(a) * h.r * .6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .2,
        a, va: (Math.random() - .5) * 14, s: .028 + Math.random() * .018, c: col[i % 3 === 0 ? 2 : 1], edge: col[2], life: 1.5 + Math.random() * .2 };
      if (reduced) { b.x = .3 + Math.random() * .4; b.y = .915 - Math.random() * .012; b.a = (Math.random() - .5) * .8; b.va = 0; b.vx = b.vy = 0; b.still = true; }
      bits.push(b);
    }
    hint('', 1.3); // the words are drawn where the balloon was
    if (live) live.textContent = 'Popped. Try a shorter press.';
    wake(); draw();
  }
  function landed(k) {
    tone(PENTA[k], PENTA[k] * 1.01, .28, .07);
    tone(PENTA[k] * 2, PENTA[k] * 2, .12, .012, 'sine', .01);
    if (live) live.textContent = `Balloon ${k + 1} of ${N} on the arch.`;
    if (placed.length === N) celebrate();
  }
  function celebrate() {
    doneAt = clock + (reduced ? 0 : .35);
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .7, .05, 'sine', .35 + i * .11));
    if (!reduced) {
      const cs = [COLOURS.blush[1], COLOURS.clay[1], COLOURS.gold[1], COLOURS.sage[1], COLOURS.cream[2]];
      for (let i = 0; i < 90; i++) bits.push({ x: .06 + Math.random() * .88, y: -.05 - Math.random() * .45, vx: (Math.random() - .5) * .08, vy: .2 + Math.random() * .2,
        a: Math.random() * 6, va: (Math.random() - .5) * 7, s: .012 + Math.random() * .012, c: cs[i % cs.length], life: 3 + Math.random(), flutter: true });
    }
    hint('(tap to start again)');
    if (live) live.textContent = 'The arch is finished. Press to start again.';
  }
  function reset() {
    placed = []; flights = []; bits = []; doneAt = 0; leaving = 0;
    hint(defaultHint()); draw();
  }

  // ---------- loop ----------
  function step(dt) {
    clock += dt;
    if (hold && clock - hold.at >= T_POP) pop();
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      if (clock - f.at >= f.dur) {
        flights.splice(i, 1);
        placed.push({ slot: f.slot, k: f.k, size: f.size, at: clock });
        landed(f.k);
      }
    }
    for (const b of bits) {
      b.life -= dt; b.a += b.va * dt;
      if (b.flutter) { b.vy = Math.min(b.vy + .12 * dt, .34); b.x += Math.sin(b.a) * .08 * dt; }
      else if (!b.still) {
        b.vy += 1.5 * dt; b.vx *= 1 - 2.2 * dt; b.vy *= 1 - 1.4 * dt;
        if (b.y > .912 && b.vy > 0) { b.still = true; b.vx = b.vy = b.va = 0; b.a = (Math.random() - .5) * .8; } // lands and stays
      } else continue;
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    bits = bits.filter(b => b.life > 0 && b.y < .93);
    if (leaving && clock - leaving > 1.1) reset();
    if (hintUntil && clock > hintUntil) hint(defaultHint());
  }
  function frame(now) {
    raf = 0;
    if (dead || !visible || document.hidden) return;
    if (!play && last && now - last < 32) { wake(); return; } // the wall tile idles at 30fps
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016;
    last = now;
    step(dt); draw();
    if (!reduced || hold || hintUntil) wake();
    else last = 0;
  }
  function wake() {
    if (raf || dead || !visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }
  function pause() { cancelAnimationFrame(raf); raf = 0; last = 0; release(true); }

  const ac = new AbortController();
  const on = (t, type, fn) => t.addEventListener(type, fn, { signal: ac.signal });
  let pointer = null;
  if (play) {
    on(canvas, 'pointerdown', e => {
      if (e.button > 0 || pointer !== null) return;
      pointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      canvas.focus({ preventScroll: true, focusVisible: false });
      start(); e.preventDefault();
    });
    const up = e => { if (e.pointerId !== pointer) return; pointer = null; release(e.type === 'pointercancel'); };
    on(canvas, 'pointerup', up);
    on(canvas, 'pointercancel', up);
    on(canvas, 'lostpointercapture', up);
    on(canvas, 'contextmenu', e => e.preventDefault());
    const key = e => e.key === ' ' || e.key === 'Enter';
    on(canvas, 'keydown', e => { if (!key(e)) return; e.preventDefault(); if (!e.repeat) start(); });
    on(canvas, 'keyup', e => { if (!key(e)) return; e.preventDefault(); release(false); });
    on(canvas, 'blur', () => release(false));
    hint(defaultHint());
  }
  on(document, 'visibilitychange', () => document.hidden ? pause() : wake());
  const io = new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting;
    if (visible) { draw(); wake(); } else pause();
  });
  io.observe(root);
  // theme changes while nothing is animating
  const mo = new MutationObserver(() => { colourAt = -1e9; draw(); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  resize();
  wake();

  return {
    destroy() {
      dead = true;
      release(true);
      cancelAnimationFrame(raf);
      ac.abort(); io.disconnect(); ro.disconnect(); mo.disconnect();
      root.textContent = '';
    },
  };
}
