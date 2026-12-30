// Command dial: a radial menu round this site, drawn as SVG annular sectors.
// Press the button and drag to a place, pull farther for more, let go; or tap.
// The places come from #command-dial-data, written by playground.njk from the
// homepage's case cards and the experiment pages, so new ones appear by
// themselves. Geometry is in "units" scaled by s; angles are degrees clockwise
// from 12 o'clock.

const ICONS = {
  case: '<path d="M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M3 13h18"/>',
  mail: '<path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3.5 6.5l8.5 7 8.5-7"/>',
  page: '<path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M8.5 13h7M8.5 17h5"/>',
  bike: '<path d="M2 16.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0zM15 16.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0zM5.5 16.5 9 9.5h7l2.5 7M9 9.5l3.5 7H5.5M12.5 16.5 16 9.5M7.5 7h3M15 6h2.5l-1.5 3.5"/>',
  nib: '<path d="M12 3l6 10-3 6H9l-3-6zM12 3v8M10.5 12.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0zM9 19v2h6v-2"/>',
  person: '<path d="M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0zM4 21c.8-4.2 4-6 8-6s7.200 1.8 8 6"/>',
  play: '<path d="M7 4.5 19 12 7 19.5z"/>'
};

const CSS = `
.cdial{position:absolute;inset:0;overflow:hidden;border-radius:inherit;font-family:var(--sans);
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.cdial--play{background:var(--paper);touch-action:none}
.cdial{
  --seg:color-mix(in srgb, var(--ink) 9%, var(--paper));--seg-ico:var(--ink-2);
  --seg-on:#0c0c0d;--glow-a:#ff8a1f;--glow-b:#2f8bff} /* fixed */
html[data-theme="dark"] .cdial{--seg:color-mix(in srgb, var(--ink) 17%, var(--paper));--seg-on:#000;--seg-rim:rgba(243,241,236,.42);--disc:#32312e} /* fixed */
.cdial svg.cdial__svg{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none;visibility:hidden}
.cdial.is-live svg.cdial__svg{visibility:visible}
.cdial__svg a{outline:none}
.cdial__svg .seg{fill:var(--seg)}
.cdial__svg .sub .seg{stroke:var(--paper);stroke-width:1}
.cdial__svg .on{fill:var(--seg-on);stroke:var(--seg-rim,none);stroke-width:1.2}
.cdial__svg .gl{fill:none;stroke:url(#cdial-glow);stroke-linejoin:round}
.cdial__svg .gl--wide{filter:blur(11px)}
.cdial__svg .gl--near{filter:blur(4.5px)}
.cdial__svg .gl--in{filter:blur(4px)}
.cdial__svg .blue{stroke:var(--glow-b);stroke-width:1.8;fill:none;stroke-linecap:round}
.cdial__svg .focus{fill:none;stroke:var(--ink);stroke-width:2;opacity:0}
.cdial__svg a:focus-visible .focus{opacity:1}
.cdial__svg .ico{fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.cdial__svg text{font:600 16px var(--sans);letter-spacing:-.01em;dominant-baseline:central;text-rendering:geometricPrecision}
.cdial__svg .ticks{stroke:var(--ink);stroke-width:1.2;fill:none;stroke-linecap:round}
.cdial__halo{fill:url(#cdial-halo)}
.cdial__disc{fill:var(--disc,var(--paper))}
.cdial__morph{fill:#0c0c0d} /* fixed: the button's black */
.cdial__centre{position:absolute;left:0;top:0;border-radius:50%;overflow:hidden;pointer-events:none;visibility:hidden}
.cdial.is-live .cdial__centre{visibility:visible}
.cdial__read{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 4px}
.cdial__read b{display:block;font-weight:600;letter-spacing:-.04em;line-height:1.05;white-space:nowrap;color:var(--ink);font-variant-numeric:tabular-nums}
.cdial__read span{display:block;line-height:1.2;color:var(--muted);white-space:nowrap}
.cdial__read span.is-two{white-space:normal;max-width:92%;text-wrap:balance}
.cdial__read.is-rest b{letter-spacing:-.025em}
.cdial__pill{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;display:flex;align-items:center;gap:var(--g-3);
  height:60px;padding:0 1.1rem 0 8px;border:1px solid rgba(255,255,255,.12);border-radius:var(--r-pill); /* fixed */
  background:#0c0c0d;color:#fff;font:600 var(--fs-lg)/1 var(--sans);white-space:nowrap;cursor:pointer; /* fixed */
  box-shadow:0 14px 30px -14px rgba(0,0,0,.45)} /* fixed */
.cdial__pill:focus-visible{outline:2px solid var(--ink);outline-offset:4px}
.cdial__ring{position:relative;display:grid;place-items:center;width:44px;height:44px;flex:none}
.cdial__ring::before{content:"";position:absolute;inset:0;border-radius:50%;
  background:conic-gradient(from 200deg,#ff8a1f,#ffb35c 22%,rgba(255,138,31,.08) 45%,#2f8bff 68%,#7fd0ff 80%,#ff8a1f); /* fixed */
  -webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px));
          mask:radial-gradient(closest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px));
  animation:cdial-spin 6s linear infinite}
@keyframes cdial-spin{to{transform:rotate(360deg)}}
.cdial__ring svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.cdial__pill kbd{margin-left:var(--g-4);padding:.34rem .6rem;border-radius:var(--r-sm);font:500 var(--fs-xs)/1 var(--sans);
  color:rgba(255,255,255,.72);background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);border-bottom-width:2px} /* fixed */
@media (pointer:coarse){ .cdial__pill kbd{display:none} .cdial__pill{padding-right:1.5rem} }
.cdial__hint{position:absolute;left:0;right:0;margin:0;padding:0 var(--g-3);text-align:center;font-size:var(--fs-sm);line-height:1.4;color:var(--muted);pointer-events:none}
.pg-modal .cdial__hint{margin:0;color:var(--muted)}
.cdial__say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* the tile: the dial mid-use on a soft halo that fades out before any edge */
.cdial--tile{pointer-events:none;background:none}
html:not([data-theme="dark"]) .cdial--tile{--seg:var(--paper)}
.cdial--tile svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.cdial--tile .seg{fill:var(--seg)}
.cdial--tile .on{fill:var(--seg-on);stroke:var(--seg-rim,none);stroke-width:1.5}
.cdial--tile .gl{fill:none;stroke:url(#cdialt-glow);stroke-linejoin:round}
.cdial--tile .gl--wide{filter:blur(12px)}
.cdial--tile .gl--near{filter:blur(5px)}
.cdial--tile .gl--in{filter:blur(4.5px)}
.cdial--tile .ticks{stroke:var(--ink);stroke-width:1.6;stroke-linecap:round;fill:none;opacity:.42}
.cdial--tile .ico{fill:none;stroke:var(--seg-ico);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.cdial--tile text{font-family:var(--sans);font-weight:600;letter-spacing:-.01em;dominant-baseline:central;text-rendering:geometricPrecision}
.cdial--tile .lab text{font-size:19px;fill:var(--seg-ico)}
.cdial--tile .is-on .lab text{fill:#fff} /* fixed: on the black segment */
.cdial--tile .is-on .ico{stroke:#fff} /* fixed */
.cdial--tile .fig{font-size:50px;letter-spacing:-.04em;text-anchor:middle;fill:var(--ink);font-variant-numeric:tabular-nums}
.cdial--tile .fig.is-word{font-size:36px}
.cdial--tile .line{font-size:16px;font-weight:400;text-anchor:middle;fill:var(--muted)}
@media (prefers-reduced-motion:reduce){ .cdial__ring::before{animation:none} }
`;

const RAD = Math.PI / 180;
const isWord = (fig) => !/\d/.test(fig);
/* ring R0-R1 round a disc; the choice stands prouder (ON0-ON1) and is widest,
   the others narrowing to chips on the far side */
const DISC = 80, R0 = 90, R1 = 166, ON0 = 87, ON1 = 177;
const SELW = 85;
/* an annular sector with rounded corners; g is the straight-sided gap to
   its neighbours */
function sectorAt(at, r0, r1, a0, a1, c, g) {
  const { cx, cy, s } = at;
  const pt = (r, a) => (cx + r * s * Math.sin(a * RAD)).toFixed(2) + ' ' + (cy - r * s * Math.cos(a * RAD)).toFixed(2);
  var span = (a1 - a0) * RAD;
  if (r1 - r0 < 1 || span < .02) return '';
  c = Math.min(c, (r1 - r0) / 2 - .1);
  /* small enough that two corners fit along the inner arc */
  var si = Math.sin(Math.min(span / 2, 1.5)) , cmax = (si * r0 - g / 2) / (1 - si);
  if (c > cmax) c = Math.max(cmax, .5);
  var h = c + g / 2;
  var o = Math.asin(Math.min(.99, h / (r1 - c))), n = Math.asin(Math.min(.99, h / (r0 + c)));
  var to = (r1 - c) * Math.cos(o), ti = (r0 + c) * Math.cos(n);
  var side = function (t, a, dir) { /* a point t along the edge at angle a, pushed g/2 into the sector */
    var u = a * RAD, x = t * Math.sin(u) + dir * g / 2 * Math.cos(u), y = -t * Math.cos(u) + dir * g / 2 * Math.sin(u);
    return (cx + x * s).toFixed(2) + ' ' + (cy + y * s).toFixed(2);
  };
  var od = o / RAD, nd = n / RAD, C = (c * s).toFixed(2), O = (r1 * s).toFixed(2), I = (r0 * s).toFixed(2);
  return 'M' + pt(r1, a0 + od) +
    'A' + O + ' ' + O + ' 0 ' + (a1 - a0 - 2 * od > 180 ? 1 : 0) + ' 1 ' + pt(r1, a1 - od) +
    'A' + C + ' ' + C + ' 0 0 1 ' + side(to, a1, -1) +
    'L' + side(ti, a1, -1) +
    'A' + C + ' ' + C + ' 0 0 1 ' + pt(r0, a1 - nd) +
    'A' + I + ' ' + I + ' 0 ' + (a1 - a0 - 2 * nd > 180 ? 1 : 0) + ' 0 ' + pt(r0, a0 + nd) +
    'A' + C + ' ' + C + ' 0 0 1 ' + side(ti, a0, 1) +
    'L' + side(to, a0, 1) +
    'A' + C + ' ' + C + ' 0 0 1 ' + pt(r1, a0 + od) + 'Z';
}
function wrap(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
function upright(a) { var r = wrap(a); return r > 92 ? r - 180 : r < -92 ? r + 180 : r; }
/* Text on a true curve, a glyph at a time. `glyphs` measures a straight run
   once; `curve` lays it round the origin on radius r, its centre line: `at` is
   the angle of arc position 0, `from` where the run starts along the arc, and
   dir -1 is the lower half, read the other way so nothing is upside down. */
const flipped = (a) => Math.abs(wrap(a)) > 92;
function glyphs(el) {
  ['x', 'y', 'rotate'].forEach((k) => el.removeAttribute(k));
  const n = el.getNumberOfChars();
  /* running lengths, not single letters, or the kerning is lost ("Wor k") */
  let was = 0;
  return Array.from({ length: n }, (_, i) => { const to = el.getSubStringLength(0, i + 1), w = to - was; was = to; return w; });
}
function curve(el, adv, r, at, dir, from) {
  const xs = [], ys = [], turns = [];
  let x = from;
  adv.forEach((w) => {
    const a = at + dir * (x + w / 2) / r / RAD, rot = wrap(dir > 0 ? a : a - 180);
    const px = r * Math.sin(a * RAD) - w / 2 * Math.cos(rot * RAD), py = -r * Math.cos(a * RAD) - w / 2 * Math.sin(rot * RAD);
    xs.push(px.toFixed(3)); ys.push(py.toFixed(3)); turns.push(rot.toFixed(3));
    x += w;
  });
  el.setAttribute('x', xs.join(' ')); el.setAttribute('y', ys.join(' ')); el.setAttribute('rotate', turns.join(' '));
}
/* A segment's icon and name. At rest (k = 0) the name sits under the icon,
   the name on its arc; chosen (k = 1) they share one. The icon stays upright. `nf` and `fs` are
   the name's size in each state, it.adv and it.tw its measure at it.em. */
const STACK = 6;
function arcLabel(it, r, a, k, dir, iw, scale, nf, fs) {
  const size = nf + (fs - nf) * k, by = size / it.em, tw = it.tw * by, gap = 9, total = iw + gap + tw;
  const ix = (-total / 2 + iw / 2) * k, ir = r + dir * (STACK + nf) / 2 * (1 - k);
  const ia = a + dir * ix / ir / RAD;
  it.ico.setAttribute('transform', `translate(${(ir * Math.sin(ia * RAD)).toFixed(2)} ${(-ir * Math.cos(ia * RAD)).toFixed(2)}) scale(${scale.toFixed(3)}) translate(-12 -12)`);
  it.text.style.fontSize = size.toFixed(2) + 'px';
  curve(it.text, it.adv.map((w) => w * by), r - dir * (STACK + iw) / 2 * (1 - k), a, dir, (iw + gap) / 2 * k - tw / 2);
}
function measureName(it, size) {
  it.text.style.fontSize = size + 'px';
  it.text.textContent = it.label;
  it.adv = glyphs(it.text); it.em = size; it.tw = it.adv.reduce((n, w) => n + w, 0);
}
/* the angle a segment needs for its name at rest, at size nf */
const needs = (items, nf) => items.map((it) => (it.tw * nf / it.em + 22) / ((R0 + R1) / 2 - it.dir * (STACK + 25) / 2) / RAD);

/* with segment i chosen, each one's [offset from rest, half width] */
/* each place's share of the ring: the short names give room to the long one */
const SHARE = { Work: 1.15, Contact: 1.05, CV: .75, Life: .8, Skills: .85, About: .95, Playground: 1.45 };
function spreadOf(i, need, items) {
  const share_ = items.map((it) => SHARE[it.label] || 1);
  const N = need.length, STEP = 360 / N, c = Math.max(0, i), w = need.map(() => 0);
  const fixed = need.map((_, j) => j === i);
  let room = 360, left = share_.reduce((n, v) => n + v, 0);
  if (i >= 0) { w[i] = SELW; room -= SELW; left -= share_[i]; }
  for (let again = true; again;) {
    again = false;
    const share = room / left;
    need.forEach((n, j) => { if (!fixed[j] && n > share * share_[j]) { w[j] = n; fixed[j] = again = true; room -= n; left -= share_[j]; } });
  }
  w.forEach((_, j) => { if (!fixed[j]) w[j] = room * share_[j] / left; });
  /* laid clockwise from the chosen one, which stays at its own place */
  const out = [];
  let at = c * STEP - w[c] / 2;
  for (let n = 0; n < N; n++) {
    const j = (c + n) % N;
    out[j] = [wrap(at + w[j] / 2 - j * STEP), w[j] / 2];
    at += w[j];
  }
  return out;
}

function style() {
  if (document.getElementById('cdial-css')) return;
  const el = document.createElement('style');
  el.id = 'cdial-css';
  el.textContent = CSS;
  document.head.appendChild(el);
}

const pillInner = '<span class="cdial__ring" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M12 12h.01"/></svg></span><span>Jump</span><kbd aria-hidden="true">Space</kbd>';

function spring(v, k, c) { return { v: v, t: v, d: 0, k: k || 420, c: c || 29 }; }
/* colour is quick and doesn't bounce: 80ms on, 50ms off */
function ramp(v) { return { v: v, t: v, d: 0, ramp: true }; }
/* one frame of a spring or ramp; true while it's still moving */
function advance(q, dt, reduced) {
  if (reduced) { q.v = q.t; q.d = 0; return false; }
  if (q.ramp) {
    q.v = q.t > q.v ? Math.min(q.t, q.v + dt / .08) : Math.max(q.t, q.v - dt / .05);
    return q.v !== q.t;
  }
  for (let t = dt; t > 0; t -= 1 / 240) {
    const h = Math.min(t, 1 / 240);
    q.d += ((q.t - q.v) * q.k - q.d * q.c) * h; q.v += q.d * h;
  }
  if (Math.abs(q.t - q.v) < .002 && Math.abs(q.d) < .02) { q.v = q.t; q.d = 0; return false; }
  return true;
}

/* The tile: the dial mid-use, Work chosen. Pointing at it (or tabbing to it)
   sends the choice round the ring; on touch it nudges one step and back now
   and then. Silent, and it takes no pointer events: the tile is the button. */
/* the tile's names and icons, small enough to sit clear of the segment edges */
const TILE_NAME = 15.5, TILE_ICON = 22;
function tile(host, api) {
  const data = JSON.parse(document.getElementById('command-dial-data').textContent);
  const N = data.length, STEP = 360 / N, reduced = !!api.reduced;
  const at = { cx: 0, cy: 0, s: 1 };
  const el = document.createElement('div');
  el.className = 'cdial cdial--tile';
  el.innerHTML = `<svg viewBox="-236 -235 472 464" aria-hidden="true">
    <defs>
      <radialGradient id="cdialt-shade"><stop offset=".78" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="cdialt-glow" gradientUnits="userSpaceOnUse"><stop offset=".18" style="stop-color:var(--glow-a)"/><stop offset=".5" stop-color="#ffd9b0"/><stop offset=".82" style="stop-color:var(--glow-b)"/></linearGradient>
      <clipPath id="cdialt-out"><path clip-rule="evenodd"/></clipPath>
      <clipPath id="cdialt-in"><path/></clipPath>
      <clipPath id="cdialt-disc"><circle r="${DISC}"/></clipPath>
    </defs>
    <path class="ticks"/>
    ${data.map((d) => `<g class="item"><path class="seg"/><path class="on"/><g class="lab"><g class="ico">${ICONS[d.icon]}</g><text></text></g></g>`).join('')}
    <g clip-path="url(#cdialt-out)"><path class="gl gl--wide" stroke-width="22"/><path class="gl gl--near" stroke-width="9"/></g>
    <g clip-path="url(#cdialt-in)"><path class="gl gl--in" stroke-width="10"/></g>
    <circle cy="4" r="${DISC * 1.2}" fill="url(#cdialt-shade)"/>
    <circle class="cdial__disc" r="${DISC}"/>
    <g clip-path="url(#cdialt-disc)" class="read"></g>
  </svg>`;
  host.appendChild(el);
  const $ = (q) => el.querySelector(q);
  const items = [...el.querySelectorAll('.item')].map((g, i) => ({
    g, seg: g.querySelector('.seg'), lit: g.querySelector('.on'), lab: g.querySelector('.lab'),
    ico: g.querySelector('.ico'), text: g.querySelector('text'), label: data[i].label, em: 19,
    delta: spring(0), half: spring(STEP / 2), on: ramp(0), grow: spring(0, 460, 28), tw: 0, adv: [],
    dir: flipped(i * STEP) ? -1 : 1
  }));
  const glows = el.querySelectorAll('.gl'), glow = $('#cdialt-glow'), clipOut = $('#cdialt-out path'), clipIn = $('#cdialt-in path'),
    ticks = $('.ticks'), readBox = $('.read');

  /* ---------- the centre: figure and line, rolling past */
  const NS = 'http://www.w3.org/2000/svg';
  function roll(i, dir) {
    const d = data[i], g = document.createElementNS(NS, 'g');
    const add = (cls, text, y) => {
      const n = document.createElementNS(NS, 'text');
      n.setAttribute('class', cls); n.setAttribute('y', y); n.textContent = text;
      g.appendChild(n); return n;
    };
    const fig = add(isWord(String(d.fig)) ? 'fig is-word' : 'fig', d.fig, -10), line = add('line', d.line, 28);
    const prev = readBox.lastElementChild;
    while (readBox.childElementCount > 1) readBox.firstElementChild.remove();
    readBox.appendChild(g);
    [[fig, 116], [line, 112]].forEach(([n, room]) => {
      n.style.fontSize = '';
      const w = n.getComputedTextLength();
      if (w > room) n.style.fontSize = parseFloat(getComputedStyle(n).fontSize) * room / w + 'px';
    });
    if (!prev) return;
    if (!dir || reduced || !g.animate) { prev.remove(); return; }
    const opt = { duration: 130, easing: 'cubic-bezier(.25,.7,.3,1)', fill: 'forwards' };
    prev.getAnimations().forEach((x) => x.cancel());
    prev.animate([{ transform: 'translateX(0px)' }, { transform: `translateX(${-dir * 160}px)` }], opt).onfinish = () => prev.remove();
    g.animate([{ transform: `translateX(${dir * 160}px)` }, { transform: 'translateX(0px)' }], opt);
  }

  /* ---------- drawing */
  let sel = 0, raf = 0, last = 0, dead = false;
  function paint() {
    items.forEach((it, i) => {
      const k = Math.max(0, Math.min(1, it.on.v)), gr = it.grow.v, a = i * STEP + it.delta.v, half = it.half.v;
      const r0 = R0 + (ON0 - R0) * gr, r1 = R1 + (ON1 - R1) * gr;
      const d = sectorAt(at, r0, r1, a - half, a + half, 15, 4.5);
      it.seg.setAttribute('d', d); it.lit.setAttribute('d', d);
      it.lit.style.opacity = k;
      it.g.classList.toggle('is-on', k > .5);
      arcLabel(it, (r0 + r1) / 2, a, k, it.dir, TILE_ICON, TILE_ICON / 24, TILE_NAME, TILE_NAME + 1);
      if (i === sel) {
        const m = (r0 + r1) / 2, p = (q) => [m * Math.sin(q * RAD), -m * Math.cos(q * RAD)];
        const [x1, y1] = p(a - half), [x2, y2] = p(a + half);
        glow.setAttribute('x1', x1); glow.setAttribute('y1', y1); glow.setAttribute('x2', x2); glow.setAttribute('y2', y2);
        glows.forEach((g) => g.setAttribute('d', d));
        clipOut.setAttribute('d', 'M-600 -600H600V600H-600Z' + d);
        clipIn.setAttribute('d', d);
      }
    });
    /* three ticks across from the choice */
    const back = sel * STEP + items[sel].delta.v + 180;
    ticks.setAttribute('d', [[-6, 7], [0, 11], [6, 7]].map(([off, len]) => {
      const q = (back + off) * RAD, p = (r) => `${(r * Math.sin(q)).toFixed(1)} ${(-r * Math.cos(q)).toFixed(1)}`;
      return 'M' + p(174) + 'L' + p(174 + len);
    }).join(''));
  }
  function step(now) {
    raf = 0;
    if (dead) return;
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = Math.max(last, now);
    let moving = false;
    items.forEach((it) => [it.delta, it.half, it.on, it.grow].forEach((q) => { if (advance(q, dt, reduced)) moving = true; }));
    paint();
    if (moving) raf = requestAnimationFrame(step);
  }
  const kick = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(step); } };
  function choose(i, dir, still) {
    if (i === sel && !still) return;
    sel = i;
    const lay = spreadOf(i, needs(items, TILE_NAME), items);
    items.forEach((it, j) => {
      it.delta.t = lay[j][0]; it.half.t = lay[j][1]; it.on.t = it.grow.t = j === i ? 1 : 0;
      if (still) [it.delta, it.half, it.on, it.grow].forEach((q) => { q.v = q.t; q.d = 0; });
    });
    roll(i, still ? 0 : dir);
    if (still) paint(); else kick();
  }
  const measure = () => { items.forEach((it) => measureName(it, 19)); choose(sel, 0, true); paint(); };
  choose(0, 0, true);
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!dead) measure(); });

  /* ---------- the sweep and the idle nudge */
  const off = new AbortController(), signal = off.signal;
  const button = host.closest('.pg-item');
  let timer = 0, sweeping = false, seen = false, io = null;
  const stop = () => { clearTimeout(timer); timer = 0; };
  const rest = () => { stop(); sweeping = false; if (sel) choose(0, sel > N / 2 ? 1 : -1); idle(4000); };
  function sweep() {
    if (reduced || sweeping) return;
    stop(); sweeping = true;
    const next = () => { choose((sel + 1) % N, 1); timer = setTimeout(next, 620); };
    timer = setTimeout(next, 120);
  }
  const touch = matchMedia('(hover: none)').matches;
  /* one step along and back, only while the tile is on screen and nothing is
     open over it */
  function idle(wait) {
    if (!touch || reduced || sweeping || !seen || document.hidden) return;
    stop();
    timer = setTimeout(() => {
      if (document.documentElement.classList.contains('is-toy')) return idle(4000);
      choose(1, 1);
      timer = setTimeout(() => { choose(0, -1); idle(7000 + Math.random() * 3000); }, 700);
    }, wait);
  }
  if (button) {
    button.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') sweep(); }, { signal });
    button.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') rest(); }, { signal });
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) sweep(); }, { signal });
    button.addEventListener('blur', () => { if (sweeping) rest(); }, { signal });
  }
  const halt = () => { stop(); sweeping = false; if (sel) choose(0, 0, true); };
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((es) => {
      const now = es[es.length - 1].intersectionRatio >= .6;
      if (now === seen) return;
      seen = now;
      if (seen) idle(2500); else halt();
    }, { threshold: [0, .6] });
    io.observe(el);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else idle(2500); }, { signal });

  return {
    destroy() { dead = true; stop(); cancelAnimationFrame(raf); off.abort(); if (io) io.disconnect(); el.remove(); }
  };
}

export default function mount(host, api) {
  style();
  if (api.mode !== 'play') return tile(host, api);

  const data = JSON.parse(document.getElementById('command-dial-data').textContent);
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const link = (o, extra, inner) => `<a href="${esc(o.href)}" role="menuitem" tabindex="-1" ${extra} aria-label="${esc(o.label)}: ${esc(o.fig)} ${esc(o.line)}">${inner}</a>`;
  const shape = '<path class="seg"/><path class="on"/><path class="focus"/>';
  const root = document.createElement('div');
  root.className = 'cdial cdial--play';
  root.innerHTML = `<svg class="cdial__svg" aria-hidden="true">
    <defs>
      <radialGradient id="cdial-halo"><stop offset=".55" style="stop-color:var(--ink)" stop-opacity=".055"/><stop offset="1" style="stop-color:var(--ink)" stop-opacity="0"/></radialGradient>
      <radialGradient id="cdial-shade"><stop offset=".78" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="cdial-glow" gradientUnits="userSpaceOnUse"><stop offset=".18" style="stop-color:var(--glow-a)"/><stop offset=".5" stop-color="#ffd9b0"/><stop offset=".82" style="stop-color:var(--glow-b)"/></linearGradient>
      <clipPath id="cdial-out" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd"/></clipPath>
      <clipPath id="cdial-in" clipPathUnits="userSpaceOnUse"><path/></clipPath>
    </defs>
    <circle class="cdial__halo"/>
    <path class="ticks"/>
    <path class="blue"/>
    <g role="menu" aria-label="Places">
      ${data.map((d, i) => link(d, `class="main" data-i="${i}"${d.subs ? ' aria-haspopup="true"' : ''}`, `${shape}<g class="lab"><g class="ico">${ICONS[d.icon]}</g><text>${esc(d.label)}</text></g>`)).join('')}
      ${data.map((d, i) => (d.subs || []).map((o, k) => link(o, `class="sub" data-p="${i}" data-k="${k}"`, `${shape}<g class="lab"><text>${esc(o.label)}</text></g>`)).join('')).join('')}
    </g>
    <g class="bloom" aria-hidden="true">
      <g clip-path="url(#cdial-out)"><path class="gl gl--wide"/><path class="gl gl--near"/></g>
      <g clip-path="url(#cdial-in)"><path class="gl gl--in"/></g>
    </g>
    <circle class="shade" fill="url(#cdial-shade)"/>
    <rect class="cdial__disc"/>
    <rect class="cdial__morph"/>
  </svg>
  <div class="cdial__centre" aria-hidden="true"></div>
  <button type="button" class="cdial__pill" aria-expanded="false" aria-keyshortcuts="Space">${pillInner}</button>
  <p class="cdial__hint" aria-hidden="true"></p>
  <p class="cdial__say" role="status"></p>`;
  host.appendChild(root);

  const $ = (q) => root.querySelector(q);
  const svg = $('.cdial__svg'), pill = $('.cdial__pill'), centre = $('.cdial__centre'),
    hintEl = $('.cdial__hint'), say = $('.cdial__say'), halo = $('.cdial__halo'),
    disc = $('.cdial__disc'), morph = $('.cdial__morph'), shade = $('.shade'),
    tickPath = $('.ticks'), bluePath = $('.blue'), bloomG = $('.bloom'), glow = $('#cdial-glow'),
    glows = [...root.querySelectorAll('.bloom .gl')], clipOut = $('#cdial-out path'), clipIn = $('#cdial-in path');
  const reduced = !!api.reduced;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const off = new AbortController();
  const on = (el, type, fn, opt) => el.addEventListener(type, fn, Object.assign({ signal: off.signal }, opt));
  let dead = false;

  /* ---------- geometry (units): ring R0-R1, the choice stands prouder
     (ON0-ON1), the outer ring starts at S0 and is \`deep\` px thick */
  const S0 = 189, TICK = 174, DEAD = 84, OUT = 160;
  /* invisible reach past the drawn outer ring, px */
  const HIT = 24;
  let deep = 38, reach = 260;
  var open = spring(0, 320, 24), discS = spring(0, 340, 25), bloom = ramp(0);

  function parts(a, d) {
    return {
      a, seg: a.querySelector('.seg'), on_: a.querySelector('.on'), focus: a.querySelector('.focus'),
      lab: a.querySelector('.lab'), ico: a.querySelector('.ico'), text: a.querySelector('text'),
      label: d.label, fig: String(d.fig), line: d.line, href: d.href, d: ''
    };
  }
  const items = [...svg.querySelectorAll('a.main')].map((a) => parts(a, data[+a.dataset.i]));
  const N = items.length, STEP = 360 / N;
  items.forEach((it, i) => {
    it.rest = i * STEP;
    it.dir = flipped(it.rest) ? -1 : 1;
    it.delta = spring(0); it.half = spring(STEP / 2);
    it.on = ramp(0); it.grow = spring(0, 460, 28); it.p = spring(0, 320, 23);
    it.fan = spring(0, 360, 29);
    it.subs = [...svg.querySelectorAll('a.sub[data-p="' + i + '"]')].map((a) => {
      const o = parts(a, data[i].subs[+a.dataset.k]);
      o.k = +a.dataset.k; o.on = ramp(0);
      a.style.display = 'none';
      return o;
    });
    /* the outer ring wraps as far round its parent as it needs */
    const n = it.subs.length;
    it.step = n ? Math.min(n > 3 ? 48 : 36, 336 / n) : 0;
    it.span = n * it.step;
  });

  /* ---------- state */
  let isOpen = false, sel = -1, sub = -1, fan = -1, keys = false, leaving = false, armed = -1;
  let W = 0, H = 0, s = 1, cx = 0, cy = 0, fs = 16, ptr = null, tapMode = false, lastType = coarse ? 'touch' : 'mouse';

  /* ---------- layout: the whole dial, outer ring and all, inside the view */
  function layout() {
    W = root.clientWidth; H = root.clientHeight;
    if (!W || !H) return;
    const room = H >= 380;
    const R = Math.min(W / 2 - 14, (H - (room ? 58 : 8)) / 2, 290);
    deep = W < 500 ? 52 : 48;
    s = (R - deep) / S0;
    reach = R / s;
    cx = W / 2; cy = room ? (H - 34) / 2 : H / 2;
    fs = Math.max(13, Math.min(17, R / 13)) / s;
    nf = (R < 165 ? 12 : 13.5) / s;
    hintEl.style.display = room ? '' : 'none';
    hintEl.style.top = Math.min(cy + R + 10, H - 30) + 'px';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    Object.assign(centre.style, { left: cx - DISC * s + 'px', top: cy - DISC * s + 'px', width: DISC * 2 * s + 'px', height: DISC * 2 * s + 'px' });
    pill.style.top = cy + 'px';
    items.forEach((it) => {
      it.text.style.fontSize = fs + 'px';
      measureName(it, fs); it.d = '';
      it.subs.forEach((o) => fit(it, o));
    });
    retarget();
    items.forEach((it) => [it.delta, it.half].forEach((q) => { q.v = q.t; q.d = 0; }));
    read(current(), 0, true);
    kick();
  }
  /* an outer label: curved along the arc; two lines if it must; a smaller
     size; and as a last resort straight, along the radius */
  function fit(it, o) {
    o.d = '';
    const mid = S0 + deep / s / 2, arc = mid * it.step * RAD * s - 22, max = fs * s;
    const set = (lines, px) => {
      o.text.textContent = '';
      o.text.style.fontSize = px / s + 'px';
      o.lines = lines.map((l) => {
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
        el.textContent = l; o.text.appendChild(el);
        return { el };
      });
      o.lines.forEach((l) => { l.adv = glyphs(l.el); l.w = l.adv.reduce((n, w) => n + w, 0); });
      return Math.max(...o.lines.map((l) => l.w)) * s;
    };
    /* hidden text measures as nothing */
    const was = o.a.style.display;
    o.a.style.display = '';
    o.radial = false;
    o.text.setAttribute('text-anchor', 'start');
    const words = o.label.split(' '), two = words.length > 1 ? words.slice(1).map((_, n) => [words.slice(0, n + 1).join(' '), words.slice(n + 1).join(' ')])
      .sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0] : null;
    let done = false;
    for (const px of [max, 13, 12]) {
      if (set([o.label], px) <= arc || (two && set(two, px) <= arc)) { done = true; break; }
    }
    if (!done) {
      o.radial = true;
      set(two || [o.label], 12);
      o.text.setAttribute('text-anchor', 'middle');
      o.lines.forEach((l, i) => {
        l.el.setAttribute('x', 0);
        if (two) l.el.setAttribute('dy', i ? '1.12em' : '-.56em');
      });
    }
    o.px = parseFloat(o.text.style.fontSize);
    o.a.style.display = was;
  }

  /* ---------- paths */
  const sector = (...a) => sectorAt({ cx, cy, s }, ...a);
  const pt = (r, a) => (cx + r * s * Math.sin(a * RAD)).toFixed(2) + ' ' + (cy - r * s * Math.cos(a * RAD)).toFixed(2);
  function draw(o, d, on) {
    if (d !== o.d) { o.d = d; o.seg.setAttribute('d', d); o.on_.setAttribute('d', d); }
    var v = Math.max(0, Math.min(1, on));
    o.on_.style.display = v > .01 ? '' : 'none';
    o.on_.style.opacity = v;
  }
  /* keyboard focus: a ring just outside the segment, clear of its glow */
  function ring(o, r0, r1, a0, a1) {
    if (keys && o.a === document.activeElement) o.focus.setAttribute('d', sector(r0 - 4, r1 + 4, a0 - 1.2, a1 + 1.2, 18, 2));
  }
  /* the bloom follows whatever is chosen: orange at its start edge, blue at
     its end */
  var lastGlow = '';
  function halo_(d, a, half, r) {
    var p = pt(r, a - half).split(' '), q = pt(r, a + half).split(' ');
    glow.setAttribute('x1', p[0]); glow.setAttribute('y1', p[1]); glow.setAttribute('x2', q[0]); glow.setAttribute('y2', q[1]);
    if (d + W + H === lastGlow) return;
    lastGlow = d + W + H;
    glows.forEach(function (g, i) { g.setAttribute('d', d); g.setAttribute('stroke-width', [20, 8, 9][i] * Math.max(.75, s)); });
    clipOut.setAttribute('d', 'M0 0H' + W + 'V' + H + 'H0Z' + d);
    clipIn.setAttribute('d', d);
  }
  var WHITE = [255, 255, 255];
  function tone(k) {
    var c = root.ink.map(function (v, i) { return Math.round(v + (WHITE[i] - v) * Math.max(0, Math.min(1, k))); });
    return 'rgb(' + c.join(',') + ')';
  }
  function readInk() {
    var probe = document.createElement('i'); probe.style.color = 'var(--ink-2)'; root.appendChild(probe);
    root.ink = getComputedStyle(probe).color.match(/\d+/g).slice(0, 3).map(Number); probe.remove();
  }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function attrs(el, o) { for (var k in o) el.setAttribute(k, o[k]); }

  function paint() {
    var P = open.v, q = discS.v, qc = Math.max(0, Math.min(1, q));
    svg.style.opacity = Math.max(0, Math.min(1, P * 8));
    centre.style.opacity = Math.max(0, Math.min(1, (qc - .55) * 2.6));
    /* the button becomes the disc: its shape, place and black turn into a
       white circle at the centre */
    var mw = lerp(pill.offsetWidth, DISC * 2 * s, q), mh = lerp(pill.offsetHeight, DISC * 2 * s, q), mx_ = cx, my_ = cy;
    var box = { x: mx_ - mw / 2, y: my_ - mh / 2, width: Math.max(0, mw), height: Math.max(0, mh), rx: Math.max(0, Math.min(mw, mh) / 2) };
    attrs(disc, box); attrs(morph, box);
    morph.style.opacity = Math.max(0, Math.min(1, 1 - qc * 1.7));
    attrs(shade, { cx: cx, cy: cy + 4 * s, r: DISC * 1.2 * s * qc });
    attrs(halo, { cx: cx, cy: cy, r: (reach + 10) * s * Math.max(0, .5 + .5 * P) });
    pill.style.opacity = Math.max(0, Math.min(1, 1 - P * 6));

    var glowD = '', topA = null;
    items.forEach(function (it, i) {
      var p = it.p.v, k = Math.max(0, it.on.v), g = it.grow.v, a = it.rest + it.delta.v, half = it.half.v;
      /* opening: the arcs fly out from under the disc, turning into place */
      var u = Math.max(0, p), r0 = 40 + (R0 + (ON0 - R0) * g - 40) * u, r1 = 56 + (R1 + (ON1 - R1) * g - 56) * u;
      var turn = (1 - Math.min(1.08, u)) * -38;
      var d = sector(r0, r1, a - half + turn, a + half + turn, 15, 4.5);
      draw(it, d, k);
      ring(it, r0, r1, a - half, a + half);
      it.a.style.opacity = Math.max(0, Math.min(1, p * 2.2));
      if (i === sel && sub < 0) { glowD = d; topA = [a, half, r1]; }
      var mid = Math.max(60, (r0 + r1) / 2);
      var iw = 25 * Math.max(1, fs / 18), k1 = Math.min(1, k);
      it.lab.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + s.toFixed(4) + ')');
      arcLabel(it, mid, a + turn, k1, it.dir, iw, iw / 24 * (.6 + .4 * Math.min(1, u)), nf, fs);
      it.text.style.opacity = Math.max(0, Math.min(1, (u - .7) / .3));
      var col = tone(k);
      it.ico.style.stroke = col; it.text.style.fill = col;

      var f = it.fan.v;
      it.subs.forEach(function (o) {
        /* a focused one is never taken away, or the focus falls to the page */
        var show = f > .01 || (i === fan && isOpen) || o.a === document.activeElement;
        o.a.style.display = show ? '' : 'none';
        if (!show) return;
        var sa = subAngle(it, o.k, Math.min(1.05, f)), lit = Math.max(0, o.on.v);
        var a0 = S0 - 26 * (1 - f), a1 = a0 + deep / s * Math.max(0, Math.min(1.05, .4 + .6 * f));
        var h = it.step / 2 * Math.max(0, Math.min(1, .5 + .5 * f)) - .25;
        var sd = sector(a0, a1, sa - h, sa + h, 10, 3);
        draw(o, sd, lit);
        ring(o, a0, a1, sa - h, sa + h);
        o.a.style.opacity = Math.max(0, Math.min(1, f * 1.4)) * Math.max(0, Math.min(1, P));
        var m = (a0 + a1) / 2;
        if (o.radial) o.lab.setAttribute('transform', 'translate(' + pt(m, sa) + ') rotate(' + upright(sa - 90).toFixed(2) + ') scale(' + s.toFixed(3) + ')');
        else {
          var dir = flipped(subAngle(it, o.k, 1)) ? -1 : 1, n = o.lines.length;
          o.lab.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + s.toFixed(4) + ')');
          o.lines.forEach(function (l, j) {
            /* the first line is the one nearer the top of the page */
            curve(l.el, l.adv, m + (n > 1 ? dir * (j ? -.56 : .56) * o.px : 0), sa, dir, -l.w / 2);
          });
        }
        o.text.style.fill = tone(lit);
        if (sub === o.k && sel === i) { glowD = sd; topA = [sa, h, a1]; }
      });
    });
    if (topA) halo_(glowD, topA[0], topA[1], topA[2] - 20);
    bloomG.style.opacity = sel >= 0 ? bloom.v : 0;
    bloomG.style.display = sel >= 0 && bloom.v > .01 ? '' : 'none';

    /* ticks: every 6 degrees, longer every 30, arriving with their segment,
       standing back from the choice and stepping aside for the fan */
    var d = '', grown = sel >= 0 ? Math.max(0, items[sel].grow.v) : 0;
    var wide = items.some(function (it) { return it.span > 300 && it.fan.v > .3; });
    for (var a = 0; a < 360; a += 6) {
      var seg = Math.round(a / STEP) % N, here = Math.max(0, Math.min(1, items[seg].p.v));
      if (here < .15) continue;
      var len = (a % 30 === 0 ? 9 : 5) * here, tr = 130 + (TICK - 130) * here;
      if (sel >= 0 && Math.abs(wrap(a - items[sel].rest - items[sel].delta.v)) < items[sel].half.v + 3) { tr += (ON1 - R1) * grown; len += 2; }
      var hidden = false;
      for (var j = 0; j < N; j++) if (items[j].subs.length && items[j].fan.v > .3 && Math.abs(wrap(a - fanMid(items[j]))) < items[j].span / 2 + 3) hidden = true;
      if (!hidden && !wide) d += 'M' + pt(tr, a) + 'L' + pt(tr + len, a);
    }
    tickPath.setAttribute('d', d);
    tickPath.style.opacity = .42;
    /* and three blue ones at the pointer's own angle */
    var b = '';
    if (isOpen && ptr !== null && !keys && !wide && !(sub >= 0)) {
      var base = TICK + (sel >= 0 && Math.abs(wrap(ptr - items[sel].rest - items[sel].delta.v)) < items[sel].half.v + 3 ? (ON1 - R1) * grown + 1 : 0);
      [[0, 15], [-4, 9], [4, 9]].forEach(function (t) {
        var h2 = fan >= 0 && Math.abs(wrap(ptr + t[0] - fanMid(items[fan]))) < items[fan].span / 2 + 3;
        if (!h2) b += 'M' + pt(base, ptr + t[0]) + 'L' + pt(base + t[1], ptr + t[0]);
      });
    }
    bluePath.setAttribute('d', b);
  }

  /* ---------- the one loop: runs only while something is moving */
  var raf = 0, last = 0;
  function all(fn) {
    fn(open); fn(discS); fn(bloom);
    items.forEach(function (it) { fn(it.delta); fn(it.half); fn(it.on); fn(it.grow); fn(it.p); fn(it.fan); it.subs.forEach(function (o) { fn(o.on); }); });
  }
  function step(now) {
    if (dead) return;
    /* the first frame's stamp can be earlier than the kick: never run back */
    var dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = Math.max(last, now);
    var moving = false;
    all(function (q) { if (advance(q, dt, reduced)) moving = true; });
    paint();
    if (moving) raf = requestAnimationFrame(step);
    else {
      raf = 0;
      if (!isOpen) root.classList.remove('is-live');
    }
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }

  /* the ring's widths with segment i chosen: widest there, narrowing to
     chips on the far side. Returns [offset from rest, half width] each */
  /* the names' size at rest, in px: never under 12 */
  let nf = 16;
  const spread = (i) => spreadOf(i, needs(items, nf), items);
  function retarget() {
    var lay = spread(sel);
    items.forEach(function (it, i) {
      it.delta.t = lay[i][0]; it.half.t = lay[i][1];
      it.on.t = it.grow.t = i === sel ? 1 : 0;
      it.fan.t = i === fan && isOpen ? 1 : 0;
      it.subs.forEach(function (x) { x.on.t = i === sel && sub === x.k ? 1 : 0; });
    });
    bloom.t = sel >= 0 ? 1 : 0;
    kick();
  }

  /* ---------- centre and hint */
  function current() { return sel < 0 ? null : sub >= 0 ? items[sel].subs[sub] : items[sel]; }
  var shown = null;
  function read(o, dir, force) {
    var fig = o ? o.fig : 'Where to?', line = o ? o.line : '';
    if (!force && shown === fig + '|' + line) return;
    shown = fig + '|' + line;
    var el = document.createElement('div');
    el.className = 'cdial__read' + (o ? '' : ' is-rest');
    var b = document.createElement('b'); b.textContent = fig; el.appendChild(b);
    var size = DISC * 2 * s;
    var bs = o ? Math.min(46 * s, 62) : Math.min(25 * s, 34);
    const word = o && isWord(String(fig));
    b.style.fontSize = Math.max(o ? (word ? 19 : 24) : 17, word ? bs * .66 : bs * .9) + 'px';
    var sp = null;
    if (line) { sp = document.createElement('span'); sp.textContent = line; el.appendChild(sp); sp.style.fontSize = Math.max(12, Math.min(12.5 * s, 16)) + 'px'; }
    /* only ever two: the one leaving and the one arriving */
    var old = [].slice.call(centre.children), prev = old.pop();
    old.forEach(function (x) { x.remove(); });
    var move = !force && !reduced && prev && prev.animate && isOpen, x0 = 0;
    if (prev && move) {
      var m = getComputedStyle(prev).transform;
      if (m && m !== 'none') x0 = new DOMMatrix(m).m41 / prev.offsetWidth * 100;
      prev.getAnimations().forEach(function (an) { an.cancel(); });
    }
    centre.appendChild(el);
    /* fit: a long figure shrinks, a long line takes two lines, an address
       breaks at the @; nothing goes under 12px */
    var room = size * .76; /* clear air either side of the disc */
    if (b.scrollWidth > room) b.style.fontSize = parseFloat(b.style.fontSize) * room / b.scrollWidth + 'px';
    if (sp && sp.scrollWidth > room) {
      if (line.indexOf('@') > 0) { sp.textContent = line.slice(0, line.indexOf('@')); sp.appendChild(document.createElement('br')); sp.appendChild(document.createTextNode(line.slice(line.indexOf('@')))); }
      else sp.className = 'is-two';
    }
    if (!move) { if (prev) prev.remove(); return; }
    /* the two travel as one strip, a disc apart, so they never overprint */
    var opt = { duration: 130, easing: 'cubic-bezier(.25,.7,.3,1)', fill: 'forwards' };
    prev.animate([{ transform: 'translateX(' + x0 + '%)' }, { transform: 'translateX(' + (-dir * 100) + '%)' }], opt).onfinish = function () { prev.remove(); };
    el.animate([{ transform: 'translateX(' + (x0 + dir * 100) + '%)' }, { transform: 'translateX(0%)' }], opt);
  }

  var dragging = false, atCentre = false, outside = false, wandered = false;
  function hint() {
    var t, tap = lastType !== 'mouse';
    if (leaving) t = 'Opening ' + leaving + '.';
    else if (!isOpen) t = coarse ? 'Press the button and drag.' : 'Press the button, or hit Space.';
    else if (keys) t = 'Arrows to choose. Enter to open. Esc to close.';
    else if (sel < 0) {
      if (dragging && (outside || (atCentre && wandered))) t = 'Let go to close.';
      else if (tapMode) t = tap ? 'Tap a place.' : 'Click a place.';
      else t = 'Drag to a place. Keep going for more.';
    }
    else if (sub >= 0) t = items[sel].label + ' · ' + items[sel].subs[sub].label;
    else if (items[sel].subs.length && (fan < 0 || fan === sel)) t = items[sel].label + (fan !== sel ? '. Pull farther for more.' : tapMode ? '. ' + (tap ? 'Tap' : 'Click') + ' again to open it.' : '. Now out to the one you want.');
    else if (armed === sel && tap && !dragging) t = items[sel].label + '. Tap again to open it.';
    else t = items[sel].label + (dragging ? '. Let go to open.' : tap ? '. Tap to open.' : '. Click to open.');
    hintEl.textContent = t;
  }

  function choose(i, k, f, quiet) {
    var was = current(), wasSel = sel, wasFan = fan, wasSub = sub;
    if (i !== armed) armed = -1;
    sel = i; sub = k; fan = f;
    var now = current();
    if (now !== was) {
      var dir = 1;
      if (wasSel >= 0 && sel >= 0) dir = sel !== wasSel ? (wrap(items[sel].rest - items[wasSel].rest) > 0 ? 1 : -1) : (sub > wasSub ? 1 : -1);
      else if (sel < 0) dir = -1;
      read(now, dir);
      if (now && !quiet) sfx.tick();
    }
    if (fan >= 0 && fan !== wasFan) sfx.fan();
    if (fan !== wasFan || wasSel !== sel || wasSub !== sub) retarget();
    hint();
  }

  /* ---------- where the pointer is, against what's drawn */
  function polar(e) {
    const r = root.getBoundingClientRect(), k = r.width / W || 1;
    const x = (e.clientX - r.left) / k - cx, y = (e.clientY - r.top) / k - cy;
    return { r: Math.sqrt(x * x + y * y) / s, a: (Math.atan2(x, -y) / RAD + 360) % 360 };
  }
  /* the first sits at the parent, the rest alternate either side of it */
  const slot = (k) => (k % 2 ? (k + 1) / 2 : -k / 2);
  const atSlot = (m) => (m > 0 ? 2 * m - 1 : -2 * m);
  const lo = (it) => -Math.floor((it.subs.length - 1) / 2), hi = (it) => Math.floor(it.subs.length / 2);
  const subAngle = (it, k, f) => it.rest + slot(k) * it.step * f;
  const fanMid = (it) => it.rest + (lo(it) + hi(it)) * it.step / 2;
  function within(a, lay) {
    let best = 0, miss = 1e9;
    for (let j = 0; j < N; j++) {
      const m = Math.abs(wrap(a - items[j].rest - lay[j][0])) - lay[j][1];
      if (m < miss) { miss = m; best = j; }
    }
    return best;
  }
  /* which of the open ring is at angle a; a wide ring holds its end item
     across the small gap between its two ends */
  function subAt(a) {
    const it = items[fan], rel = wrap(a - fanMid(it)), over = Math.abs(rel) - it.span / 2;
    if (over > 8 && it.span <= 200) return -1;
    const m = Math.round(wrap(a - it.rest) / it.step);
    return atSlot(Math.max(lo(it), Math.min(hi(it), over > 0 && rel < 0 ? lo(it) : over > 0 ? hi(it) : m)));
  }
  /* dragging and hovering. While an outer ring is open its parent stays put,
     so a straight line to any item works whatever it crosses; resting on
     another segment (or the disc) is what changes it */
  const drawn = () => items.map((it) => [it.delta.v, it.half.v]);
  function point(e) {
    const p = polar(e), px = 1 / s, past = p.r > ON1 + 14 * px;
    atCentre = p.r < DEAD;
    /* what's under the finger, holding on to the lit one until clearly past */
    const i = lit(p.a, sel >= 0 ? sel : fan);
    if (fan < 0) {
      const b = root.getBoundingClientRect();
      const edge = Math.min(e.clientX - b.left, b.right - e.clientX, e.clientY - b.top, b.bottom - e.clientY) < 14;
      /* just past the ring (unless there's more out there), or at the edge
         of the view: dragged away */
      outside = p.r > reach + HIT * px || (edge && p.r > R0) || (past && !items[i].subs.length);
    } else outside = p.r > reach + HIT * px;
    ptr = atCentre || outside ? null : p.a;
    kick();
    rest(e);
    if (fan >= 0) {
      /* once one is chosen it takes a clear step inwards to let go of it */
      const out = p.r >= S0 - (sub >= 0 ? 28 : 6) * px, k = out && !outside ? subAt(p.a) : -1;
      wandered = true;
      if (k >= 0) return choose(fan, k, fan);
      /* out past everything: nothing lit, and lifting closes */
      if (out) outside = true;
      /* only ever what letting go would open; the ring stays for a straight line */
      return choose(outside || atCentre ? -1 : i, -1, fan);
    }
    if (atCentre || outside) return choose(-1, -1, -1);
    wandered = true;
    choose(i, -1, items[i].subs.length && p.r >= OUT ? i : -1);
  }
  function lit(a, from) {
    let i = from;
    for (let n = 0; n < N; n++) {
      const next = within(a, spread(i));
      if (next === i) break;
      i = next;
    }
    return i;
  }
  /* resting (not just passing): on a segment opens its ring or moves the open
     one there; on the disc closes it */
  let dwell = 0, anchor = null;
  const settle = () => { clearTimeout(dwell); dwell = 0; anchor = null; };
  function rest(e) {
    if (anchor && Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y) < 8) return;
    settle();
    anchor = { x: e.clientX, y: e.clientY };
    const at = { clientX: e.clientX, clientY: e.clientY };
    dwell = setTimeout(() => {
      if (!isOpen || keys) return;
      const p = polar(at);
      if (p.r < DEAD) return choose(-1, -1, -1);
      if (p.r > ON1 + 6 || sel < 0) return;
      if (items[sel].subs.length) choose(sel, -1, sel);
      else if (fan >= 0) choose(sel, -1, -1);
    }, 380);
  }
  /* a press on an open dial: exactly what's drawn under it, or nothing */
  function under(e) {
    const p = polar(e);
    if (fan >= 0 && p.r >= S0 - 2 && p.r <= reach + HIT / s) {
      const it = items[fan];
      if (Math.abs(wrap(p.a - fanMid(it))) <= it.span / 2 + 1) return { i: fan, k: subAt(p.a) };
    }
    if (p.r < DEAD || p.r > (sel >= 0 ? ON1 : R1) + 8) return null;
    return { i: within(p.a, drawn()), k: -1 };
  }

  /* ---------- open, close, go */
  function setOpen(v) {
    isOpen = v;
    root.classList.toggle('is-open', v);
    if (v) root.classList.add('is-live');
    pill.setAttribute('aria-expanded', String(v));
    pill.style.pointerEvents = v ? 'none' : '';
    pill.tabIndex = v ? -1 : 0;
    svg.setAttribute('aria-hidden', String(!v));
    open.t = discS.t = v ? 1 : 0;
    open.k = v ? 320 : 380; open.c = v ? 24 : 38;
    discS.k = v ? 340 : 380; discS.c = v ? 25 : 38;
    items.forEach((it, i) => {
      clearTimeout(it.timer);
      if (v && !reduced && i) it.timer = setTimeout(() => { it.p.t = 1; kick(); }, i * 40);
      else it.p.t = v ? 1 : 0;
    });
  }
  function show() {
    if (isOpen) return;
    leaving = false; tapMode = false; atCentre = true; outside = false; wandered = false; ptr = null;
    readInk();
    setOpen(true);
    sel = sub = fan = armed = -1;
    read(null, 1, true);
    retarget(); hint();
    sfx.open();
  }
  function hide(quiet) {
    if (!isOpen) return;
    const inside = svg.contains(document.activeElement);
    dragging = false; keys = false; tapMode = false; ptr = null; settle();
    setOpen(false);
    sel = sub = fan = armed = -1;
    retarget(); hint();
    items.forEach((it) => [it, ...it.subs].forEach((o) => o.a.setAttribute('tabindex', '-1')));
    if (inside) pill.focus({ preventScroll: true });
    if (!quiet) sfx.close();
  }
  /* go there. Called inside the gesture, so a new tab isn't blocked */
  let later = 0;
  function go(o) {
    const name = o.label, url = o.href;
    sfx.select();
    say.textContent = 'Opening ' + name + '.';
    leaving = name; hide(true); hint();
    if (/^https?:/.test(url)) {
      const w = window.open(url, '_blank');
      if (w) w.opener = null; else location.href = url;
    } else if (/^mailto:/.test(url)) location.href = url;
    else { later = setTimeout(() => { location.href = url; }, reduced ? 0 : 260); return; }
    later = setTimeout(() => { leaving = false; hint(); }, 2200);
  }

  /* ---------- pointer: press, drag, release. The view doesn't scroll, so
     every move is the dial's; a flick too quick to have been aimed only
     opens it */
  let press = null;
  const drop = () => { press = null; dragging = false; settle(); };
  on(root, 'pointerdown', (e) => {
    if (e.button > 0 || press) return;
    const fromPill = pill.contains(e.target);
    if (!fromPill && !isOpen) return;
    if (e.pointerType === 'mouse') e.preventDefault();
    keys = false; lastType = e.pointerType;
    api.audio();
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, still: { x: e.clientX, y: e.clientY, t: performance.now() }, moved: false, fromPill, fanWas: fan, on: fromPill ? null : under(e) };
    if (fromPill) { dragging = true; show(); hint(); }
  });
  on(window, 'pointermove', (e) => {
    if (press) {
      if (e.pointerId !== press.id) return;
      if (!press.moved) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8) return;
        /* a drag that didn't start on the button or a segment does nothing */
        if (!press.fromPill && !press.on) return drop();
        press.moved = true; dragging = true; tapMode = false; keys = false;
      }
      if (Math.hypot(e.clientX - press.still.x, e.clientY - press.still.y) > 6) press.still = { x: e.clientX, y: e.clientY, t: performance.now() };
      point(e);
    } else if (isOpen && e.pointerType === 'mouse' && !keys) {
      const p = polar(e), far = p.r > reach + HIT / s;
      /* a ring that was clicked open only lights its own items on hover */
      if (tapMode && fan >= 0) {
        const out = p.r >= S0 - (sub >= 0 ? 28 : 6) / s, k = out && !far ? subAt(p.a) : -1;
        const i = out || p.r < DEAD ? fan : lit(p.a, sel >= 0 ? sel : fan);
        ptr = far || p.r < DEAD ? null : p.a;
        choose(k >= 0 ? fan : i, k, fan);
        kick();
      } else if (!far) point(e);
      else { ptr = null; settle(); if (sel >= 0) choose(-1, -1, -1); kick(); }
    }
  });
  on(window, 'pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const was = press;
    /* a finger that wobbled on a segment tapped it, it didn't drag */
    if (was.moved && (was.fromPill || Math.hypot(e.clientX - was.x, e.clientY - was.y) >= 24)) {
      /* still moving as it lifted: a swipe or a flick, so go nowhere */
      const moving = performance.now() - was.still.t < 50;
      drop();
      if (moving) { tapMode = true; if (sub < 0) armed = sel; hint(); return; }
      /* exactly what is lit: working it out again could name another */
      return sel < 0 || (sub < 0 && (atCentre || outside)) ? hide() : go(current());
    }
    const o = was.fromPill ? null : under(e), ready = armed;
    drop();
    if (!isOpen) return;
    if (was.fromPill) { tapMode = true; hint(); return; }
    if (!o) return hide();
    tapMode = true;
    if (o.k >= 0) return go(items[o.i].subs[o.k]);
    /* a finger's first tap only chooses and explains; a mouse has already
       seen the explanation by hovering, so only a fan waits for it */
    if (lastType === 'mouse' ? items[o.i].subs.length && was.fanWas !== o.i : ready !== o.i) {
      const more = items[o.i].subs.length;
      choose(o.i, -1, more ? o.i : -1, !!more); armed = o.i; hint(); return;
    }
    go(items[o.i]);
  });
  on(window, 'pointercancel', (e) => {
    if (!press || e.pointerId !== press.id) return;
    drop(); hide(true);
  });
  on(root, 'contextmenu', (e) => e.preventDefault());
  /* the pill's own click is the keyboard's (the pointer is handled above) */
  on(pill, 'click', (e) => { if (e.detail === 0 && !isOpen) keyOpen(); });
  /* the SVG links are for keyboards and screen readers */
  on(svg, 'click', (e) => {
    const a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    go(a.classList.contains('sub') ? items[+a.dataset.p].subs[+a.dataset.k] : items[+a.dataset.i]);
  });

  /* ---------- keyboard, only while this view is open */
  function focusOn(i, k) {
    keys = true; atCentre = false; tapMode = false; ptr = null;
    const f = k >= 0 ? i : -1;
    choose(i, k, f);
    items.forEach((it, j) => {
      it.a.setAttribute('tabindex', j === i && k < 0 ? '0' : '-1');
      it.subs.forEach((x) => {
        x.a.setAttribute('tabindex', j === i && x.k === k ? '0' : '-1');
        if (j === f) x.a.style.display = '';
      });
    });
    (k >= 0 ? items[i].subs[k] : items[i]).a.focus({ preventScroll: true });
    kick();
    hint();
  }
  function keyOpen() { keys = true; lastType = 'mouse'; api.audio(); show(); focusOn(0, -1); }
  on(svg, 'focusin', (e) => {
    const a = e.target.closest('a'); if (!a || !isOpen) return;
    const k = a.classList.contains('sub') ? +a.dataset.k : -1, i = +(k < 0 ? a.dataset.i : a.dataset.p);
    if (keys && (i !== sel || k !== sub)) choose(i, k, k >= 0 ? i : -1);
  });
  on(window, 'keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target, dialog = host.closest('dialog');
    const ours = root.contains(t) || t === dialog || t === document.body;
    if (e.key === 'Escape' && isOpen) { e.preventDefault(); drop(); hide(); return; }
    if (!ours) return;
    if (e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      if (!isOpen) keyOpen();
      else if (keys && sel >= 0) go(current());
      else hide();
      return;
    }
    if (!isOpen) return;
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Enter') { if (sel >= 0 && t !== pill) { e.preventDefault(); go(current()); } return; }
    if (e.key === 'Home') { e.preventDefault(); return focusOn(0, -1); }
    if (dir) {
      e.preventDefault();
      if (sel < 0) return focusOn(0, -1);
      if (sub >= 0) {
        const it = items[sel], m = slot(sub) + dir;
        return focusOn(sel, atSlot(m > hi(it) ? lo(it) : m < lo(it) ? hi(it) : m));
      }
      return focusOn((sel + dir + N) % N, -1);
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (sel < 0) return focusOn(0, -1);
      if (e.key === 'ArrowUp' && sub < 0 && items[sel].subs.length) focusOn(sel, 0);
      else if (e.key === 'ArrowDown' && sub >= 0) focusOn(sel, -1);
    }
  }, { capture: true });

  /* ---------- sound: synthesised, one per action; api.audio() is null while
     the Playground is muted */
  const sfx = (() => {
    let noise = null, lastTick = 0;
    const ctx = () => { const c = api.audio(); return c && c.state === 'running' ? c : null; };
    function env(c, t, peak, a, d) {
      var g = c.createGain();
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
      g.connect(c.destination); return g;
    }
    function tone(c, at, type, f0, f1, peak, a, d) {
      var o = c.createOscillator(), t = c.currentTime + at;
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
      o.connect(env(c, t, peak, a, d)); o.start(t); o.stop(t + a + d + .02);
    }
    function hiss(c, at, f0, f1, q, peak, a, d) {
      if (!noise) {
        noise = c.createBuffer(1, c.sampleRate * .4, c.sampleRate);
        var x = noise.getChannelData(0); for (var i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
      }
      var src = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime + at;
      src.buffer = noise; f.type = 'bandpass'; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
      src.connect(f); f.connect(env(c, t, peak, a, d)); src.start(t); src.stop(t + a + d + .02);
    }
    return {
      /* open: a soft rising swell */
      open: function () { var c = ctx(); if (!c) return; tone(c, 0, 'sine', 180, 420, .09, .03, .16); hiss(c, 0, 500, 2400, .8, .05, .05, .12); },
      /* segment: a small woody tick */
      tick: function () { var c = ctx(); if (!c || c.currentTime - lastTick < .045) return; lastTick = c.currentTime; hiss(c, 0, 1900, 1500, 7, .16, .002, .028); },
      /* fan: three quick rising plucks */
      fan: function () { var c = ctx(); if (!c) return; [520, 660, 830].forEach(function (f, i) { tone(c, .02 + i * .038, 'triangle', f, f * .98, .05, .003, .07); }); },
      /* select: two bright notes */
      select: function () { var c = ctx(); if (!c) return; tone(c, 0, 'sine', 740, 740, .1, .004, .11); tone(c, .075, 'sine', 1110, 1110, .09, .004, .24); },
      /* close: a falling breath */
      close: function () { var c = ctx(); if (!c) return; tone(c, 0, 'sine', 330, 150, .07, .006, .14); hiss(c, 0, 1400, 300, .9, .04, .01, .11); }
    };
  })();

  /* ---------- */
  const size = new ResizeObserver(layout);
  size.observe(root);
  const theme = new MutationObserver(() => { readInk(); kick(); });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  on(window, 'pageshow', (e) => { if (e.persisted) { leaving = false; drop(); hide(true); hint(); } });
  readInk();
  layout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!dead) layout(); });
  hint();

  return {
    destroy() {
      dead = true;
      off.abort(); size.disconnect(); theme.disconnect();
      cancelAnimationFrame(raf); clearTimeout(later);
      items.forEach((it) => clearTimeout(it.timer));
      settle();
      root.remove();
    }
  };
}
