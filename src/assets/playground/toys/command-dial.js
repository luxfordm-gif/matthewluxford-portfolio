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
.cdial--play{background:var(--paper);touch-action:none;
  --seg:color-mix(in srgb, var(--ink) 9%, var(--paper));--seg-ico:var(--ink-2);
  --seg-on:#0c0c0d;--glow-a:#ff8a1f;--glow-b:#2f8bff} /* fixed */
html[data-theme="dark"] .cdial--play{--seg:color-mix(in srgb, var(--ink) 17%, var(--paper));--seg-on:#000;--seg-rim:rgba(243,241,236,.42);--disc:#32312e} /* fixed */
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
.cdial__svg text{font:600 16px var(--sans);letter-spacing:-.01em;dominant-baseline:central}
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
/* the tile: the closed button on a ring of ticks */
.cdial--tile{display:grid;place-items:center;pointer-events:none;background:var(--paper)}
.cdial--tile>svg{position:absolute;inset:6%;width:88%;height:88%;stroke:var(--ink);stroke-width:1;opacity:.28;stroke-linecap:round;fill:none}
.cdial--tile .cdial__pill{height:52px;font-size:var(--fs-md);padding-right:1.25rem}
.cdial--tile .cdial__ring{width:36px;height:36px}
.cdial--tile kbd{display:none}
@media (prefers-reduced-motion:reduce){ .cdial__ring::before{animation:none} }
`;

function style() {
  if (document.getElementById('cdial-css')) return;
  const el = document.createElement('style');
  el.id = 'cdial-css';
  el.textContent = CSS;
  document.head.appendChild(el);
}

const pillInner = '<span class="cdial__ring" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M12 12h.01"/></svg></span><span>Jump</span><kbd aria-hidden="true">Space</kbd>';

function tile(root) {
  const el = document.createElement('div');
  el.className = 'cdial cdial--tile';
  let d = '';
  for (let a = 0; a < 360; a += 6) {
    const r = a % 30 ? 92 : 88, s = Math.sin(a * Math.PI / 180), c = -Math.cos(a * Math.PI / 180);
    d += `M${(100 + r * s).toFixed(1)} ${(100 + r * c).toFixed(1)}L${(100 + 97 * s).toFixed(1)} ${(100 + 97 * c).toFixed(1)}`;
  }
  el.innerHTML = `<svg viewBox="0 0 200 200"><path d="${d}"/></svg><span class="cdial__pill">${pillInner}</span>`;
  root.appendChild(el);
  return { destroy: () => el.remove() };
}

export default function mount(host, api) {
  style();
  if (api.mode !== 'play') return tile(host);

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
  const DISC = 80, R0 = 90, R1 = 166, ON0 = 87, ON1 = 177, S0 = 182, TICK = 174, DEAD = 84, OUT = 146;
  const SELW = 85, NEAR = [63, 47, 27.5];
  let deep = 56, reach = 260;
  function spring(v, k, c) { return { v: v, t: v, d: 0, k: k || 420, c: c || 29 }; }
  /* colour is quick and doesn't bounce: 80ms on, 50ms off */
  function ramp(v) { return { v: v, t: v, d: 0, ramp: true }; }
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
    it.delta = spring(0); it.half = spring(STEP / 2);
    it.on = ramp(0); it.grow = spring(0, 460, 28); it.p = spring(0, 320, 23);
    it.fan = spring(0, 360, 29);
    it.subs = [...svg.querySelectorAll('a.sub[data-p="' + i + '"]')].map((a) => {
      const o = parts(a, data[i].subs[+a.dataset.k]);
      o.k = +a.dataset.k; o.on = ramp(0); o.text.setAttribute('text-anchor', 'middle');
      a.style.display = 'none';
      return o;
    });
    /* the outer ring wraps as far round its parent as it needs */
    const n = it.subs.length;
    it.step = n ? Math.min(n > 3 ? 48 : 36, 336 / n) : 0;
    it.span = n * it.step;
  });

  /* ---------- state */
  let isOpen = false, sel = -1, sub = -1, fan = -1, keys = false, leaving = false;
  let W = 0, H = 0, s = 1, cx = 0, cy = 0, fs = 16, ptr = null, tapMode = false, lastType = coarse ? 'touch' : 'mouse';

  /* ---------- layout: the whole dial, outer ring and all, inside the view */
  function layout() {
    W = root.clientWidth; H = root.clientHeight;
    if (!W || !H) return;
    const room = H >= 380;
    const R = Math.min(W / 2 - 3, (H - (room ? 58 : 8)) / 2, 290);
    deep = Math.max(52, Math.min(78, R * .31));
    s = (R - deep) / S0;
    reach = R / s;
    cx = W / 2; cy = room ? (H - 34) / 2 : H / 2;
    fs = Math.max(13, Math.min(17, R / 13)) / s;
    hintEl.style.display = room ? '' : 'none';
    hintEl.style.top = Math.min(cy + R + 10, H - 30) + 'px';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    Object.assign(centre.style, { left: cx - DISC * s + 'px', top: cy - DISC * s + 'px', width: DISC * 2 * s + 'px', height: DISC * 2 * s + 'px' });
    pill.style.top = cy + 'px';
    items.forEach((it) => {
      it.text.style.fontSize = fs + 'px';
      it.tw = it.text.getComputedTextLength(); it.d = '';
      it.subs.forEach((o) => fit(it, o));
    });
    read(current(), 0, true);
    kick();
  }
  /* an outer label: along the arc; two lines if it must; a smaller size; and
     as a last resort along the radius */
  function fit(it, o) {
    o.d = '';
    const mid = S0 + deep / s / 2, arc = mid * it.step * RAD * s - 12, max = fs * s;
    const set = (lines, px) => {
      o.text.textContent = '';
      lines.forEach((l, i) => {
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
        t.textContent = l; t.setAttribute('x', 0);
        if (lines.length > 1) t.setAttribute('dy', i ? '1.12em' : '-.56em');
        o.text.appendChild(t);
      });
      o.text.style.fontSize = px / s + 'px';
      return Math.max(...[...o.text.children].map((t) => t.getComputedTextLength())) * s;
    };
    o.radial = false;
    const words = o.label.split(' ');
    for (const px of [max, 13, 12]) {
      if (set([o.label], px) <= arc) return;
      if (words.length > 1 && set([words[0], words.slice(1).join(' ')], px) <= arc) return;
    }
    o.radial = true;
    set(words.length > 1 ? [words[0], words.slice(1).join(' ')] : [o.label], 12);
  }

  /* ---------- paths */
  const RAD = Math.PI / 180;
  const pt = (r, a) => (cx + r * s * Math.sin(a * RAD)).toFixed(2) + ' ' + (cy - r * s * Math.cos(a * RAD)).toFixed(2);
  /* an annular sector with rounded corners; g is the straight-sided gap to
     its neighbours */
  function sector(r0, r1, a0, a1, c, g) {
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
  function wrap(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
  function upright(a) { var r = wrap(a); return r > 92 ? r - 180 : r < -92 ? r + 180 : r; }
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
      var mid = (r0 + r1) / 2, mx = cx + mid * s * Math.sin((a + turn) * RAD), my = cy - mid * s * Math.cos((a + turn) * RAD);
      var iw = 25 * Math.max(1, fs / 18), gap = 7, total = iw + gap + it.tw, k1 = Math.min(1, k);
      var rot = upright(a) * k1;
      it.lab.setAttribute('transform', 'translate(' + mx.toFixed(2) + ' ' + my.toFixed(2) + ') rotate(' + rot.toFixed(2) + ') scale(' + (s * (.6 + .4 * Math.min(1, u))).toFixed(3) + ')');
      var ix = -iw / 2 + (-total / 2 + iw / 2) * k1;
      it.ico.setAttribute('transform', 'translate(' + ix.toFixed(2) + ' ' + (-iw / 2).toFixed(2) + ') scale(' + (iw / 24).toFixed(3) + ')');
      it.text.setAttribute('x', -total / 2 + iw + gap);
      var col = tone(k);
      it.ico.style.stroke = col; it.text.style.fill = col;
      it.text.style.opacity = Math.max(0, (k1 - .3) / .7);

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
        var m = (a0 + a1) / 2, rot = o.radial ? upright(sa - 90) : upright(sa);
        o.lab.setAttribute('transform', 'translate(' + pt(m, sa) + ') rotate(' + rot.toFixed(2) + ') scale(' + s.toFixed(3) + ')');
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
    for (var a = 0; a < 360; a += 6) {
      var seg = Math.round(a / STEP) % N, here = Math.max(0, Math.min(1, items[seg].p.v));
      if (here < .15) continue;
      var len = (a % 30 === 0 ? 9 : 5) * here, tr = 130 + (TICK - 130) * here;
      if (sel >= 0 && Math.abs(wrap(a - items[sel].rest - items[sel].delta.v)) < items[sel].half.v + 3) { tr += (ON1 - R1) * grown; len += 2; }
      var hidden = false;
      for (var j = 0; j < N; j++) if (items[j].subs.length && items[j].fan.v > .3 && Math.abs(wrap(a - items[j].rest)) < items[j].span / 2 + 3) hidden = true;
      if (!hidden) d += 'M' + pt(tr, a) + 'L' + pt(tr + len, a);
    }
    tickPath.setAttribute('d', d);
    tickPath.style.opacity = .42;
    /* and three blue ones at the pointer's own angle */
    var b = '';
    if (isOpen && ptr !== null && !keys && !(sub >= 0)) {
      var base = TICK + (sel >= 0 && Math.abs(wrap(ptr - items[sel].rest - items[sel].delta.v)) < items[sel].half.v + 3 ? (ON1 - R1) * grown + 1 : 0);
      [[0, 15], [-4, 9], [4, 9]].forEach(function (t) {
        var h2 = fan >= 0 && Math.abs(wrap(ptr + t[0] - items[fan].rest)) < items[fan].span / 2 + 3;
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
    all(function (q) {
      if (reduced) { q.v = q.t; q.d = 0; return; }
      if (q.ramp) {
        q.v = q.t > q.v ? Math.min(q.t, q.v + dt / .08) : Math.max(q.t, q.v - dt / .05);
        if (q.v !== q.t) moving = true;
        return;
      }
      for (var t = dt; t > 0; t -= 1 / 240) {
        var h = Math.min(t, 1 / 240);
        q.d += ((q.t - q.v) * q.k - q.d * q.c) * h; q.v += q.d * h;
      }
      if (Math.abs(q.t - q.v) < .002 && Math.abs(q.d) < .02) { q.v = q.t; q.d = 0; } else moving = true;
    });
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
  function spread(i) {
    return items.map(function (it, j) {
      if (i < 0) return [0, STEP / 2];
      var o = ((j - i) % N + N) % N; if (o > N / 2) o -= N;
      if (!o) return [0, SELW / 2];
      var n = Math.abs(o), at = SELW / 2;
      for (var k = 0; k < n - 1; k++) at += NEAR[k];
      return [(o > 0 ? 1 : -1) * (at + NEAR[n - 1] / 2) - o * STEP, NEAR[n - 1] / 2];
    });
  }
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
    b.style.fontSize = Math.max(o ? 24 : 17, bs) + 'px';
    var sp = null;
    if (line) { sp = document.createElement('span'); sp.textContent = line; el.appendChild(sp); sp.style.fontSize = Math.max(12, Math.min(14 * s, 18)) + 'px'; }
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
    var room = size - 8;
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
    else if (items[sel].subs.length) t = items[sel].label + (tapMode && fan === sel ? '. ' + (tap ? 'Tap' : 'Click') + ' again to open it.' : '. Pull farther for more.');
    else t = items[sel].label + (dragging ? '. Let go to open.' : tap ? '. Tap to open.' : '. Click to open.');
    hintEl.textContent = t;
  }

  function choose(i, k, f, quiet) {
    var was = current(), wasSel = sel, wasFan = fan, wasSub = sub;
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
  const subAngle = (it, k, f) => it.rest + (k - (it.subs.length - 1) / 2) * it.step * f;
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
    const it = items[fan], rel = wrap(a - it.rest), over = Math.abs(rel) - it.span / 2;
    if (over > 8 && it.span <= 200) return -1;
    return Math.max(0, Math.min(it.subs.length - 1, Math.floor((rel + it.span / 2) / it.step)));
  }
  /* dragging and hovering: settle on the segment that will be under the
     pointer once the ring has moved for it */
  function point(e) {
    const p = polar(e);
    atCentre = p.r < DEAD; outside = p.r > reach + 30 / s;
    ptr = atCentre || outside ? null : p.a;
    kick();
    if (atCentre || outside) return choose(-1, -1, -1);
    wandered = true;
    if (fan >= 0 && p.r >= S0 - 6) { const k = subAt(p.a); if (k >= 0) return choose(fan, k, fan); }
    let i = sel;
    for (let n = 0; n < N; n++) {
      const next = within(p.a, spread(i));
      if (next === i) break;
      i = next;
    }
    const f = items[i].subs.length && (p.r >= OUT || fan === i) ? i : -1;
    choose(i, -1, f);
  }
  /* a press on an open dial: exactly what's drawn under it, or nothing */
  function under(e) {
    const p = polar(e);
    if (p.r < DEAD || p.r > reach + 4) return null;
    if (fan >= 0 && p.r >= S0 - 2) {
      const it = items[fan];
      if (Math.abs(wrap(p.a - it.rest)) <= it.span / 2 + 1) return { i: fan, k: subAt(p.a) };
    }
    if (p.r > (sel >= 0 ? ON1 : R1) + 6) return null;
    return { i: within(p.a, items.map((it) => [it.delta.v, it.half.v])), k: -1 };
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
    sel = sub = fan = -1;
    read(null, 1, true);
    retarget(); hint();
    sfx.open();
  }
  function hide(quiet) {
    if (!isOpen) return;
    const inside = svg.contains(document.activeElement);
    dragging = false; keys = false; tapMode = false; ptr = null;
    setOpen(false);
    sel = sub = fan = -1;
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
  const drop = () => { press = null; dragging = false; };
  on(root, 'pointerdown', (e) => {
    if (e.button > 0 || press) return;
    const fromPill = pill.contains(e.target);
    if (!fromPill && !isOpen) return;
    if (e.pointerType === 'mouse') e.preventDefault();
    keys = false; lastType = e.pointerType;
    api.audio();
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, fromPill, fanWas: fan, on: fromPill ? null : under(e) };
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
      point(e);
    } else if (isOpen && e.pointerType === 'mouse' && !keys) {
      const p = polar(e);
      if (p.r <= reach + 10) point(e);
      else { ptr = null; if (sel >= 0) choose(-1, -1, -1); kick(); }
    }
  });
  on(window, 'pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const was = press;
    if (was.moved) {
      point(e); drop();
      if (performance.now() - was.t < 150) { tapMode = true; hint(); return; }
      return sel < 0 ? hide() : go(current());
    }
    const o = was.fromPill ? null : under(e);
    drop();
    if (!isOpen) return;
    if (was.fromPill) { tapMode = true; hint(); return; }
    if (!o) return hide();
    tapMode = true;
    if (o.k >= 0) return go(items[o.i].subs[o.k]);
    if (items[o.i].subs.length && was.fanWas !== o.i) { choose(o.i, -1, o.i, true); hint(); return; }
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
      if (sub >= 0) return focusOn(sel, (sub + dir + items[sel].subs.length) % items[sel].subs.length);
      return focusOn((sel + dir + N) % N, -1);
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (sel < 0) return focusOn(0, -1);
      if (e.key === 'ArrowUp' && sub < 0 && items[sel].subs.length) focusOn(sel, Math.floor((items[sel].subs.length - 1) / 2));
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
      root.remove();
    }
  };
}
