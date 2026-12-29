/* Command dial (/playground/command-dial.html): a radial menu drawn as SVG
   annular sectors. Geometry is in "units" (the ring's outer radius at rest is
   164) and scaled to the stage, so every size holds together at any screen.
   Angles are degrees clockwise from 12 o'clock. */
(function () {
  var root = document.querySelector('[data-dial]');
  if (!root) return;
  var svg = root.querySelector('.dial__svg'), pill = root.querySelector('.dial__pill'),
    hit = root.querySelector('.dial__hit'), centre = root.querySelector('.dial__centre'),
    hintEl = root.querySelector('.dial__hint'), say = root.querySelector('.dial__say'),
    soundBtn = root.querySelector('.dial__sound'), halo = root.querySelector('.dial__halo'),
    disc = root.querySelector('.dial__disc'), shade = root.querySelector('.dial__shade'),
    tickPath = root.querySelector('.ticks'), glow = root.querySelector('#dial-glow'),
    btnHalo = root.querySelector('.dial__halo-btn');
  root.classList.add('is-js');
  /* the plain list is for screen readers now: the button is the way in by
     keyboard, so its links stay out of the tab order */
  root.querySelectorAll('.dial__list a').forEach(function (a) { a.tabIndex = -1; });

  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = matchMedia('(pointer: coarse)').matches;

  /* ---------- geometry (units) */
  var DISC = 76, R0 = 86, R1 = 164, ON0 = 82, ON1 = 170, S0 = 177, S1 = 238, REACH = 242, TICK = 176;
  var SUB = 36, SELHALF = 36, DEAD = 80, OUT = 146, SUBAT = 172;

  function spring(v, k, c) { return { v: v, t: v, d: 0, k: k || 420, c: c || 34 }; }
  var open = spring(0, 300, 26), discS = spring(0, 320, 24);

  function parts(a) {
    var lit = a.querySelector('.lit');
    return {
      a: a, seg: a.querySelector('.seg'), lit: lit, paths: lit.querySelectorAll('path'), focus: a.querySelector('.focus'),
      lab: a.querySelector('.lab'), ico: a.querySelector('.ico'), text: a.querySelector('text'),
      label: a.dataset.label, fig: a.dataset.fig, line: a.dataset.line, href: a.getAttribute('href'), d: ''
    };
  }
  var items = [], N;
  svg.querySelectorAll('a:not(.sub)').forEach(function (a) { items.push(parts(a)); });
  N = items.length;
  var STEP = 360 / N;
  items.forEach(function (it, i) {
    it.rest = i * STEP; it.subs = [];
    it.delta = spring(0, 420, 36); it.half = spring(STEP / 2, 420, 36);
    it.on = spring(0, 500, 42); it.glow = spring(0, 500, 42); it.p = spring(0, 300, 25);
    it.fan = spring(0, 340, 29);
  });
  svg.querySelectorAll('a.sub').forEach(function (a) {
    var s = parts(a), it = items[+a.dataset.p];
    s.text.setAttribute('text-anchor', 'middle');
    s.k = +a.dataset.k; s.on = spring(0, 500, 42); it.subs[s.k] = s;
    a.style.display = 'none';
  });

  /* ---------- state */
  var isOpen = false, sel = -1, sub = -1, fan = -1, keys = false, leaving = false;
  var W = 0, H = 0, s = 1, cx = 0, cy = 0, fs = 16;

  /* ---------- layout */
  var lastW = 0;
  function layout() {
    var w = root.clientWidth, phone = innerWidth <= 760;
    /* the height fills what's left under the head (width changes only, so a
       phone's collapsing address bar doesn't resize it mid-gesture) */
    if (w !== lastW || !phone) {
      var top = root.getBoundingClientRect().top + scrollY;
      var vh = innerHeight;
      var h = Math.min(Math.max(vh - top - (phone ? 0 : 16), phone ? 396 : 470), phone ? 480 : 860);
      root.style.height = Math.round(h) + 'px';
      lastW = w;
    }
    W = root.clientWidth; H = root.clientHeight;
    s = Math.min((W - 2) / (REACH * 2), (H - 58) / 428, 1.45);
    cx = W / 2;
    /* 244 units above the centre (the top fan), 184 below (the ticks) */
    cy = Math.max(244 * s + 2, (H - 428 * s - 46) / 2 + 244 * s);
    fs = Math.max(13 / s, 15);
    if (W < 500) fs = Math.max(12 / s, 15);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var css = function (el, o) { for (var k in o) el.style[k] = o[k]; };
    css(pill, { left: cx + 'px', top: cy + 'px' });
    css(btnHalo, { left: cx + 'px', top: cy + 'px' });
    css(centre, { left: cx - DISC * s + 'px', top: cy - DISC * s + 'px', width: DISC * 2 * s + 'px', height: DISC * 2 * s + 'px' });
    var hr = REACH * s;
    css(hit, { left: cx - hr + 'px', top: cy - hr + 'px', width: hr * 2 + 'px', height: hr * 2 + 'px' });
    hintEl.style.top = Math.min(cy + 186 * s + 12, H - 46) + 'px';
    items.forEach(function (it) {
      [it].concat(it.subs).forEach(function (o) {
        o.text.style.fontSize = fs + 'px';
        /* the sub labels are anchored in the middle: they're hidden here, so
           they can't be measured */
        o.tw = o.text.getComputedTextLength(); o.d = '';
      });
    });
    read(current(), 0, true);
    kick();
  }

  /* ---------- paths */
  var RAD = Math.PI / 180;
  function pt(r, a) { return (cx + r * s * Math.sin(a * RAD)).toFixed(2) + ' ' + (cy - r * s * Math.cos(a * RAD)).toFixed(2); }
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
  function draw(o, d, on, gl) {
    if (d !== o.d) {
      o.d = d; o.seg.setAttribute('d', d);
      o.paths.forEach(function (p) { p.setAttribute('d', d); });
    }
    o.lit.style.display = on > .01 ? '' : 'none';
    if (on > .01) {
      o.lit.style.opacity = Math.min(1, on);
      for (var i = 0; i < o.paths.length; i++) if (i !== 2) o.paths[i].style.strokeOpacity = Math.max(0, Math.min(1, gl));
    }
  }
  /* keyboard focus: a ring just outside the segment, clear of its glow */
  function ring(o, r0, r1, a0, a1) {
    if (keys && o.a === document.activeElement) o.focus.setAttribute('d', sector(r0 - 4, r1 + 4, a0 - 1.2, a1 + 1.2, 18, 2));
  }
  /* the gradient runs from the start edge (orange) to the end edge (blue) */
  function aim(a, half, r) {
    var p = pt(r, a - half).split(' '), q = pt(r, a + half).split(' ');
    glow.setAttribute('x1', p[0]); glow.setAttribute('y1', p[1]); glow.setAttribute('x2', q[0]); glow.setAttribute('y2', q[1]);
  }
  function wrap(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
  function upright(a) { var r = wrap(a); return r > 92 ? r - 180 : r < -92 ? r + 180 : r; }
  var WHITE = [255, 255, 255];
  function tone(el, k) {
    var ink = root.ink;
    var c = ink.map(function (v, i) { return Math.round(v + (WHITE[i] - v) * Math.max(0, Math.min(1, k))); });
    return 'rgb(' + c.join(',') + ')';
  }
  function readInk() {
    var probe = document.createElement('i'); probe.style.color = 'var(--ink-2)'; root.appendChild(probe);
    root.ink = getComputedStyle(probe).color.match(/\d+/g).slice(0, 3).map(Number); probe.remove();
  }

  function paint() {
    var P = open.v;
    svg.style.opacity = Math.max(0, Math.min(1, P * 1.8));
    centre.style.opacity = Math.max(0, Math.min(1, (discS.v - .35) * 2));
    centre.style.transform = 'scale(' + Math.max(0, .5 + .5 * discS.v) + ')';
    var dr = DISC * s * Math.max(0, .35 + .65 * discS.v);
    [[disc, dr], [shade, dr * 1.2], [halo, (REACH + 10) * s * Math.max(0, .5 + .5 * P)]].forEach(function (c) {
      c[0].setAttribute('cx', cx); c[0].setAttribute('cy', cy + (c[0] === shade ? 4 * s : 0)); c[0].setAttribute('r', c[1]);
    });
    pill.style.opacity = Math.max(0, Math.min(1, 1 - P * 2.2));
    pill.style.transform = 'translate(-50%,-50%) scale(' + (1 - .35 * Math.min(1, P)) + ')';
    btnHalo.style.opacity = Math.max(0, 1 - P);

    var topA = null;
    items.forEach(function (it, i) {
      var p = it.p.v, k = Math.max(0, it.on.v), a = it.rest + it.delta.v, half = it.half.v;
      /* opening: the arcs fly out from under the disc, turning into place */
      var q = Math.max(0, p), r0 = 40 + (R0 + (ON0 - R0) * k - 40) * q, r1 = 56 + (R1 + (ON1 - R1) * k - 56) * q;
      var turn = (1 - Math.min(1.05, q)) * -38;
      draw(it, sector(r0, r1, a - half + turn, a + half + turn, 15, 4.5), k, it.glow.v);
      ring(it, r0, r1, a - half, a + half);
      it.a.style.opacity = Math.max(0, Math.min(1, p * 1.7));
      if (i === sel) topA = [a, half, r1];
      var mid = (r0 + r1) / 2, mx = cx + mid * s * Math.sin((a + turn) * RAD), my = cy - mid * s * Math.cos((a + turn) * RAD);
      var iw = 20 * Math.max(1, fs / 17), gap = 7, total = iw + gap + it.tw, k1 = Math.min(1, k);
      var rot = upright(a) * k1;
      it.lab.setAttribute('transform', 'translate(' + mx.toFixed(2) + ' ' + my.toFixed(2) + ') rotate(' + rot.toFixed(2) + ') scale(' + (s * (.6 + .4 * Math.min(1, q))).toFixed(3) + ')');
      var ix = -iw / 2 + (-total / 2 + iw / 2) * k1;
      it.ico.setAttribute('transform', 'translate(' + ix.toFixed(2) + ' ' + (-iw / 2).toFixed(2) + ') scale(' + (iw / 24).toFixed(3) + ')');
      it.text.setAttribute('x', -total / 2 + iw + gap);
      var col = tone(it.a, k);
      it.ico.style.stroke = col; it.text.style.fill = col;
      it.text.style.opacity = Math.max(0, (k1 - .4) / .6);

      var f = it.fan.v;
      it.subs.forEach(function (o) {
        var show = f > .01;
        o.a.style.display = show ? '' : 'none';
        if (!show) return;
        var sa = it.rest + (o.k - 1) * SUB * Math.min(1.08, f), on = Math.max(0, o.on.v);
        var a0 = S0 - 30 * (1 - f), a1 = a0 + (S1 - S0) * Math.min(1.06, .4 + .6 * f) + 0 * on;
        var h = SUB / 2 * Math.min(1, .5 + .5 * f);
        draw(o, sector(a0, a1, sa - h, sa + h, 11, 4.5), on, on);
        ring(o, a0, a1, sa - h, sa + h);
        o.a.style.opacity = Math.max(0, Math.min(1, f * 1.4)) * Math.min(1, P);
        var m = (a0 + a1) / 2;
        o.lab.setAttribute('transform', 'translate(' + pt(m, sa) + ') rotate(' + upright(sa).toFixed(2) + ') scale(' + s.toFixed(3) + ')');
        o.text.style.fill = tone(o.a, on);
        if (sub === o.k && fan === i) topA = [sa, h, a1];
      });
    });
    if (topA) aim(topA[0], topA[1], topA[2] - 20);

    /* ticks: every 6 degrees, longer every 30, reaching toward the choice
       and stepping aside for the fan */
    var d = '', tr = 120 + (TICK - 120) * Math.min(1.04, P);
    for (var a = 0; a < 360; a += 6) {
      var len = a % 30 === 0 ? 8 : 4;
      if (sel >= 0) { var near = Math.max(0, 1 - Math.abs(wrap(a - items[sel].rest)) / 52); len += near * 5; }
      var hidden = false;
      for (var j = 0; j < N; j++) if (items[j].subs.length && items[j].fan.v > .3 && Math.abs(wrap(a - items[j].rest)) < SUB * 1.5 + 3) hidden = true;
      if (!hidden) d += 'M' + pt(tr, a) + 'L' + pt(tr + len, a);
    }
    tickPath.setAttribute('d', d);
    tickPath.style.opacity = .28;
  }

  /* ---------- the one loop: runs only while something is moving */
  var raf = 0, last = 0;
  function all(fn) {
    fn(open); fn(discS);
    items.forEach(function (it) { fn(it.delta); fn(it.half); fn(it.on); fn(it.glow); fn(it.p); fn(it.fan); it.subs.forEach(function (o) { fn(o.on); }); });
  }
  function step(now) {
    var dt = Math.min(.05, (now - last) / 1000) || .016; last = now;
    var moving = false;
    all(function (q) {
      if (reduced) { q.v = q.t; q.d = 0; return; }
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

  function retarget() {
    items.forEach(function (it, i) {
      var delta = 0, half = STEP / 2;
      if (sel >= 0) {
        var o = ((i - sel) % N + N) % N; if (o > N / 2) o -= N;
        var w = (360 - SELHALF * 2) / (N - 1);
        if (o === 0) half = SELHALF;
        else { half = w / 2; delta = (o > 0 ? 1 : -1) * (SELHALF + w * (Math.abs(o) - 1) + w / 2) - o * STEP; }
      }
      it.delta.t = delta; it.half.t = half;
      it.on.t = i === sel ? 1 : 0;
      it.glow.t = i === sel && sub < 0 ? 1 : 0;
      it.fan.t = i === fan && isOpen ? 1 : 0;
      it.subs.forEach(function (x) { x.on.t = i === sel && sub === x.k ? 1 : 0; });
    });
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
    el.className = 'dial__read' + (o ? '' : ' is-rest');
    var b = document.createElement('b'); b.textContent = fig; el.appendChild(b);
    var box = DISC * 2 * s;
    var bs = o ? Math.min(46 * s, 56) : Math.min(25 * s, 30);
    b.style.fontSize = Math.max(o ? 24 : 17, bs) + 'px';
    var sp = null;
    if (line) { sp = document.createElement('span'); sp.textContent = line; el.appendChild(sp); sp.style.fontSize = Math.max(12, Math.min(14 * s, 16)) + 'px'; }
    var old = centre.querySelectorAll('.dial__read');
    centre.appendChild(el);
    /* fit: a long figure shrinks, a long line takes two lines, an address
       that can't break shrinks */
    var room = box - 16;
    if (b.scrollWidth > room) b.style.fontSize = parseFloat(b.style.fontSize) * room / b.scrollWidth + 'px';
    if (sp && sp.scrollWidth > room) {
      if (line.indexOf(' ') > 0) sp.className = 'is-two';
      else sp.style.fontSize = parseFloat(sp.style.fontSize) * room / sp.scrollWidth + 'px';
    }
    var move = !force && !reduced && el.animate && isOpen;
    old.forEach(function (x) {
      if (!move) return x.remove();
      x.getAnimations().forEach(function (an) { an.cancel(); });
      x.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(' + (-dir * 70) + '%) rotate(' + (-dir * 14) + 'deg)', opacity: 0 }],
        { duration: 220, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' }).onfinish = function () { x.remove(); };
    });
    if (old.length > 2) old[0].remove();
    if (move) el.animate([{ transform: 'translateX(' + (dir * 80) + '%) rotate(' + (dir * 16) + 'deg)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1.12)' });
  }

  var dragging = false;
  function hint() {
    var t;
    if (leaving) t = 'Opening ' + leaving + '.';
    else if (!isOpen) t = coarse ? 'Press and hold the button.' : 'Press the button, or hit Space.';
    else if (keys) t = 'Arrows to choose. Enter to open. Esc to close.';
    else if (sel < 0) t = atCentre && wandered && dragging ? 'Let go to close.' : 'Drag to a place. Keep going for more.';
    else if (sub >= 0) t = items[sel].label + ' · ' + items[sel].subs[sub].label;
    else if (items[sel].subs.length) t = items[sel].label + (!dragging && fan === sel && tapped ? '. Tap again to open it.' : '. Pull farther for more.');
    else t = items[sel].label + (dragging ? '. Let go to open.' : coarse ? '. Tap to open.' : '. Click to open.');
    hintEl.textContent = t;
  }
  var atCentre = false, wandered = false, tapped = false;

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

  /* ---------- where the pointer is */
  function polar(e) {
    var r = root.getBoundingClientRect(), x = e.clientX - r.left - cx, y = e.clientY - r.top - cy;
    return { r: Math.sqrt(x * x + y * y) / s, a: (Math.atan2(x, -y) / RAD + 360) % 360 };
  }
  function near(a) { return Math.round(a / STEP) % N; }
  function point(e) {
    var p = polar(e);
    atCentre = p.r < DEAD;
    if (atCentre) return choose(-1, -1, -1);
    wandered = true;
    if (fan >= 0 && p.r >= SUBAT) {
      var rel = wrap(p.a - items[fan].rest);
      if (Math.abs(rel) <= SUB * 1.5 + 12) return choose(fan, Math.max(0, Math.min(2, Math.floor((rel + SUB * 1.5) / SUB))), fan);
    }
    var i = sel >= 0 && Math.abs(wrap(p.a - items[sel].rest)) < 32 ? sel : near(p.a);
    var f = items[i].subs.length && (p.r >= OUT || fan === i) ? i : -1;
    choose(i, -1, f);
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
    root.querySelector('nav').setAttribute('aria-hidden', String(v));
    open.t = discS.t = v ? 1 : 0;
    open.k = v ? 300 : 380; open.c = v ? 26 : 38;
    items.forEach(function (it, i) {
      clearTimeout(it.timer);
      if (v && !reduced) it.timer = setTimeout(function () { it.p.t = 1; kick(); }, i * 22);
      else it.p.t = v ? 1 : 0;
    });
  }
  function show() {
    if (isOpen) return;
    leaving = false; tapped = false; atCentre = true; wandered = false;
    readInk();
    setOpen(true);
    sel = sub = fan = -1;
    read(null, 1, true);
    retarget(); hint();
    sfx.open();
  }
  function hide(quiet) {
    if (!isOpen) return;
    var inside = svg.contains(document.activeElement);
    dragging = false; keys = false; tapped = false;
    setOpen(false);
    sel = sub = fan = -1;
    retarget(); hint();
    items.forEach(function (it) { it.a.setAttribute('tabindex', '-1'); it.subs.forEach(function (x) { x.a.setAttribute('tabindex', '-1'); }); });
    if (inside) pill.focus({ preventScroll: true });
    if (!quiet) sfx.close();
  }
  /* go there. Called inside the gesture, so a new tab isn't blocked */
  function go(o) {
    var name = o.label, url = o.href;
    sfx.select();
    say.textContent = 'Opening ' + name + '.';
    if (/^mailto:/.test(url)) { leaving = name; hide(true); hint(); location.href = url; }
    else if (/^https?:/.test(url)) {
      var w = window.open(url, '_blank');
      leaving = name; hide(true); hint();
      if (w) w.opener = null; else location.href = url;
    } else {
      leaving = name; hide(true); hint();
      setTimeout(function () { location.href = url; }, reduced ? 0 : 260);
      return;
    }
    setTimeout(function () { leaving = false; hint(); }, 2200);
  }
  function intoView() {
    var r = root.getBoundingClientRect(), top = r.top + cy - 244 * s, bot = r.top + cy + 186 * s + 46;
    var by = bot > innerHeight ? Math.min(bot - innerHeight, top - 8) : top < 8 ? top - 8 : 0;
    if (Math.abs(by) > 4) scrollBy({ top: by, behavior: reduced ? 'auto' : 'smooth' });
  }

  /* ---------- pointer: press, drag, release */
  var press = null, swallow = false;
  function down(e) {
    if (e.button > 0 || press) return;
    if (e.pointerType === 'mouse') e.preventDefault();
    var fromPill = e.currentTarget === pill;
    keys = false;
    sfx.wake();
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, fromPill: fromPill, fanWas: fan };
    dragging = true;
    if (fromPill) show();
    else {
      var p = polar(e);
      point(e);
      if (p.r > REACH) choose(-1, -1, -1);
    }
    hint();
  }
  pill.addEventListener('pointerdown', down);
  hit.addEventListener('pointerdown', down);
  addEventListener('pointermove', function (e) {
    if (!isOpen) return;
    if (press) {
      if (e.pointerId !== press.id) return;
      if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 10) return;
      press.moved = true; dragging = true; keys = false;
      point(e);
    } else if (e.pointerType === 'mouse' && !keys) {
      var p = polar(e);
      if (p.r <= REACH + 20) point(e); else if (sel >= 0 && !tapped) choose(-1, -1, -1);
    }
  });
  addEventListener('pointerup', function (e) {
    if (!press || e.pointerId !== press.id) return;
    var was = press; press = null; dragging = false;
    if (!isOpen) return;
    swallow = true; setTimeout(function () { swallow = false; }, 60);
    if (was.moved) {
      point(e);
      if (sel < 0) return hide();
      return go(current());
    }
    if (was.fromPill) { tapped = false; atCentre = true; hint(); intoView(); return; }
    var p = polar(e);
    if (p.r < DEAD || p.r > REACH) return hide();
    if (sel < 0) return;
    if (sub >= 0) return go(items[sel].subs[sub]);
    if (items[sel].subs.length && was.fanWas !== sel) { tapped = true; choose(sel, -1, sel, true); hint(); return; }
    go(items[sel]);
  });
  addEventListener('pointercancel', function (e) { if (press && e.pointerId === press.id) { press = null; dragging = false; hide(); } });
  root.addEventListener('contextmenu', function (e) { if (e.target === pill || pill.contains(e.target) || e.target === hit) e.preventDefault(); });
  /* the pill's own click is the keyboard's (the pointer is handled above) */
  pill.addEventListener('click', function (e) { if (e.detail === 0) { keyOpen(); } });
  /* a click anywhere else shuts it (a scroll doesn't click) */
  document.addEventListener('click', function (e) {
    if (!isOpen || swallow || e.detail === 0 || e.target === hit || pill.contains(e.target) || svg.contains(e.target) || soundBtn.contains(e.target)) return;
    hide();
  });
  /* the SVG links are for keyboards and screen readers: clicked by one, they
     go the same way */
  svg.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    var o = a.classList.contains('sub') ? items[+a.dataset.p].subs[+a.dataset.k] : items[+a.dataset.i];
    go(o);
  });

  /* ---------- keyboard */
  function focusOn(i, k) {
    keys = true; atCentre = false;
    var f = k >= 0 ? i : -1;
    choose(i, k, f);
    items.forEach(function (it, j) {
      it.a.setAttribute('tabindex', j === i && k < 0 ? '0' : '-1');
      it.subs.forEach(function (x) {
        x.a.setAttribute('tabindex', j === i && x.k === k ? '0' : '-1');
        if (j === f) x.a.style.display = '';
      });
    });
    var o = k >= 0 ? items[i].subs[k] : items[i];
    o.a.focus({ preventScroll: true });
    kick();
    hint();
  }
  function keyOpen() { keys = true; sfx.wake(); show(); focusOn(0, -1); intoView(); }
  svg.addEventListener('focusin', function (e) {
    var a = e.target.closest('a'); if (!a || !isOpen) return;
    var k = a.classList.contains('sub') ? +a.dataset.k : -1, i = +(k < 0 ? a.dataset.i : a.dataset.p);
    if (keys && (i !== sel || k !== sub)) choose(i, k, k >= 0 ? i : -1);
  });
  root.addEventListener('focusout', function (e) {
    if (isOpen && keys && e.relatedTarget && !root.contains(e.relatedTarget)) hide();
  });
  var seen = false;
  new IntersectionObserver(function (es) {
    var e = es[es.length - 1];
    seen = e.intersectionRatio >= .5;
    root.classList.toggle('is-seen', e.isIntersecting);
    if (!e.isIntersecting && isOpen && !press) hide(true);
  }, { threshold: [0, .5] }).observe(root);
  addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target, inDial = root.contains(t) && t !== soundBtn;
    if (e.key === 'Escape' && isOpen) { e.preventDefault(); press = null; hide(); return; }
    if (e.key === ' ') {
      /* never steals the page's scroll from a control, or from off screen */
      var free = t === document.body || t === document.documentElement || t.id === 'main' || t === pill || svg.contains(t);
      if (!free || (!seen && !inDial)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (!isOpen) keyOpen();
      else if (svg.contains(t) || (keys && sel >= 0)) go(current());
      else hide();
      return;
    }
    if (!isOpen || (!inDial && t !== document.body)) return;
    var dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Enter') { if (sel >= 0 && t !== pill) { e.preventDefault(); go(current()); } return; }
    if (e.key === 'Home') { e.preventDefault(); return focusOn(0, -1); }
    if (e.key === 'Tab') return;
    if (dir) {
      e.preventDefault();
      if (sel < 0) return focusOn(0, -1);
      if (sub >= 0) return focusOn(sel, (sub + dir + 3) % 3);
      return focusOn((sel + dir + N) % N, -1);
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (sel < 0) return focusOn(0, -1);
      if (e.key === 'ArrowUp' && sub < 0 && items[sel].subs.length) focusOn(sel, 1);
      else if (e.key === 'ArrowDown' && sub >= 0) focusOn(sel, -1);
    }
  });

  /* ---------- sound: synthesised, silent until a gesture, one per action.
     Shares the Playground's mute (playground:muted) */
  var sfx = (function () {
    var KEY = 'playground:muted', muted = false, gesture = false, ac = null, noise = null, lastTick = 0;
    try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}
    ['pointerdown', 'pointerup', 'keydown', 'touchend'].forEach(function (t) { addEventListener(t, function () { gesture = true; if (ac && ac.state === 'suspended' && !muted) ac.resume(); }, true); });
    function ctx() {
      var C = window.AudioContext || window.webkitAudioContext;
      if (muted || !gesture || !C) return null;
      if (!ac) ac = new C();
      if (ac.state === 'suspended') ac.resume();
      return ac.state === 'running' ? ac : null;
    }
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
    function paintBtn() { soundBtn.setAttribute('aria-pressed', String(!muted)); soundBtn.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); }
    soundBtn.addEventListener('click', function () {
      muted = !muted;
      try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) {}
      paintBtn();
      if (!muted) api.tick();
    });
    paintBtn();
    /* creating the context is slow the first time (a dropped frame or ten),
       so it's built, suspended, while the page is idle */
    addEventListener('load', function () {
      (window.requestIdleCallback || setTimeout)(function () {
        var C = window.AudioContext || window.webkitAudioContext;
        if (C && !muted && !ac) ac = new C();
      }, { timeout: 2000 });
    });
    var api = {
      wake: function () { ctx(); },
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
    return api;
  })();

  /* ---------- */
  addEventListener('resize', layout);
  addEventListener('pageshow', function (e) { if (e.persisted) { leaving = false; press = null; hide(true); hint(); } });
  new MutationObserver(function () { readInk(); kick(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  readInk();
  layout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  hint();
})();
