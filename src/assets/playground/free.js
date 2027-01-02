/* The Playground's second view: the same tiles (plus stills) on an endless
   wall you drag in any direction. The tiles are moved, never copied, so the
   toys, films and overlay carry on working. Each column wraps on its own, and a
   screen too big for them gets a second copy of some pictures. A page opens a card
   first; a toy or film goes straight to its overlay. */
(function () {
  var wall = document.querySelector('.pg-wall');
  var views = document.querySelector('.pg-views');
  if (!wall || !views) return;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var html = document.documentElement;
  var home = document.createComment('wall'), copies = [];
  var grid = [].slice.call(wall.children);
  var real = grid.filter(function (el) { return !el.classList.contains('pg-extra'); });
  var extra = grid.filter(function (el) { return el.classList.contains('pg-extra'); });
  /* the stills spread evenly between the prototypes */
  var mixed = real.map(function (el, i) { return [i / real.length, el]; })
    .concat(extra.map(function (el, i) { return [(i + 0.5) / extra.length, el]; }))
    .sort(function (a, b) { return a[0] - b[0]; })
    .map(function (p) { return p[1]; });

  var on = false, cols = [], step = 0, vw = 0, vh = 0;
  var ox = 0, oy = 0, sx = 0, sy = 0, raf = 0, last = 0, drag = null, moved = false;
  var mod = function (a, n) { return ((a % n) + n) % n; };

  function size() {
    vw = innerWidth; vh = innerHeight;
    var gap = 10, s = Math.round(Math.max(150, Math.min(280, vw * 0.42)));
    var across = function () { return Math.ceil(vw / (s + gap)) + 1; };
    var down = function () { return Math.ceil(vh / (s + gap)) + 1; };
    step = s + gap;
    /* a screen too big for the number of tiles repeats some of the pictures */
    copies.forEach(function (el) { el.remove(); });
    copies = [];
    var pictures = mixed.filter(function (el) { return el.tagName === 'A'; });
    var pool = mixed.slice();
    for (var i = 0; pool.length < across() * down(); i++) {
      var copy = pictures[i % pictures.length].cloneNode(true);
      var film = copy.querySelector('video');
      if (film) film.remove();
      copy.tabIndex = -1;
      copy.setAttribute('aria-hidden', 'true');
      wall.appendChild(copy);
      copies.push(copy);
      pool.push(copy);
    }
    var n = Math.floor(pool.length / down());
    cols = [];
    for (var c = 0; c < n; c++) cols.push([]);
    pool.forEach(function (el, i) { cols[i % n].push(el); });
    wall.style.setProperty('--tile', s + 'px');
  }
  function place() {
    var w = cols.length * step;
    cols.forEach(function (col, c) {
      var x = mod(c * step + ox + step, w) - step, h = col.length * step;
      col.forEach(function (el, i) {
        var y = mod(i * step + (c % 2) * step / 2 + oy + step, h) - step;
        el.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
      });
    });
  }
  function coast(t) {
    var dt = Math.min(32, t - last || 16);
    last = t;
    ox += sx * dt; oy += sy * dt;
    var k = Math.pow(0.995, dt);
    sx *= k; sy *= k;
    place();
    raf = Math.abs(sx) + Math.abs(sy) > 0.02 ? requestAnimationFrame(coast) : 0;
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; sx = sy = 0; }
  var POS = 'playground:wall', gridY = 0;
  function keep() { try { sessionStorage.setItem(POS, JSON.stringify([ox, oy, gridY])); } catch (e) {} }
  function kept() { try { return JSON.parse(sessionStorage.getItem(POS)); } catch (e) { return null; } }
  var inWall = function () { return !!(history.state && history.state.wall); };

  function set(next, quiet) {
    if (next === on) return;
    if (on) keep();
    on = next;
    stop();
    views.classList.toggle('is-wall', on);
    [].forEach.call(views.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.view === 'wall') === on));
    });
    html.classList.toggle('is-free', on);
    if (on) {
      var was = kept();
      gridY = quiet && was ? was[2] : scrollY;
      scrollTo({ top: 0, behavior: 'instant' });
      wall.parentNode.insertBefore(home, wall);
      document.body.appendChild(wall);
      real.forEach(function (el) { el.classList.remove('is-wait', 'is-moving'); });
      extra.forEach(function (el) { el.hidden = false; });
      wall.classList.add('is-free');
      size();
      ox = was ? was[0] : 5; oy = was ? was[1] : -step * 0.25;
      place();
      if (!reduced && !quiet) wall.animate([{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' });
    } else {
      wall.classList.remove('is-free');
      mixed.forEach(function (el) { el.style.translate = ''; });
      extra.forEach(function (el) { el.hidden = true; });
      copies.forEach(function (el) { el.remove(); });
      copies = [];
      home.parentNode.replaceChild(wall, home);
      scrollTo({ top: gridY, behavior: 'instant' });
      if (!reduced) wall.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    }
  }

  var track = function (name, data) { if (window.gtag) window.gtag('event', name, data || {}); };
  var slug = function (u) { return String(u).replace(/^.*\/|\.html$/g, ''); };
  function enter(quiet) {
    if (!quiet) track('wall_open'); /* a tap on the switch, not a return */
    if (!inWall()) history.pushState({ wall: true }, '', location.pathname + location.search);
    set(true, quiet);
    views.querySelector('[data-view="wall"]').focus({ preventScroll: true });
  }
  var leaving = false; /* one press leaves: a second would step out of the Playground */
  function leave() {
    if (leaving) return;
    if (inWall()) { leaving = true; history.back(); }
    else set(false);
    views.querySelector('[data-view="grid"]').focus({ preventScroll: true });
  }
  addEventListener('popstate', function () {
    leaving = false;
    if (inWall()) set(true, true);
    else if (!history.state) set(false);
  });
  addEventListener('pagehide', function () { if (on) keep(); });

  views.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view === 'wall') enter();
    else if (on) leave();
  });
  wall.addEventListener('pointerdown', function (e) {
    if (!on || e.button !== 0 || !e.isPrimary) return;
    moved = !!raf; /* a tap that stops a coasting wall opens nothing */
    stop();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, on: false };
  });
  wall.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.pointerType === 'mouse' && !e.buttons) { drag = null; return; }
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return;
      drag.on = moved = true;
      wall.setPointerCapture(e.pointerId);
    }
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, e.timeStamp - drag.t);
    ox += dx; oy += dy;
    sx = dx / dt; sy = dy / dt;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
    place();
  });
  function lift(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var fling = drag.on && !reduced && e.type === 'pointerup' && e.timeStamp - drag.t < 80;
    drag = null;
    if (!fling) { sx = sy = 0; return; }
    var max = 3, v = Math.hypot(sx, sy);
    if (v > max) { sx *= max / v; sy *= max / v; }
    last = performance.now();
    raf = requestAnimationFrame(coast);
  }
  wall.addEventListener('pointerup', lift);
  wall.addEventListener('pointercancel', lift);
  wall.addEventListener('dragstart', function (e) { e.preventDefault(); });
  /* the click that ends a drag opens nothing */
  wall.addEventListener('click', function (e) {
    if (!on || !moved || !e.detail) return;
    moved = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  wall.addEventListener('wheel', function (e) {
    if (!on || e.ctrlKey) return;
    e.preventDefault();
    stop();
    ox -= e.deltaX; oy -= e.deltaY;
    place();
  }, { passive: false });
  /* tabbing brings the tile to the middle */
  wall.addEventListener('focusin', function (e) {
    var el = e.target.closest('.pg-item');
    if (!on || !el || !e.target.matches(':focus-visible')) return;
    wall.scrollTop = wall.scrollLeft = 0;
    var r = el.getBoundingClientRect();
    if (r.left >= 0 && r.top >= 0 && r.right <= vw && r.bottom <= vh) return;
    stop();
    ox += vw / 2 - (r.left + r.width / 2); oy += vh / 2 - (r.top + r.height / 2);
    place();
  });
  addEventListener('keydown', function (e) {
    if (!on || html.classList.contains('is-toy')) return;
    var d = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (peek.open) return;
    if (e.key === 'Escape') leave();
    if (!d) return;
    e.preventDefault();
    stop();
    ox += d[0] * step / 2; oy += d[1] * step / 2;
    place();
  });
  addEventListener('resize', function () { if (on && (innerWidth !== vw || Math.abs(innerHeight - vh) > 120)) { size(); place(); } });

  document.body.appendChild(views); /* out of the page's stacking order, so it sits over the wall */
  views.hidden = false;

  /* ---------- the preview: a tapped experiment grows out of its tile into a
     card, and Open grows the card to the whole screen before going there */
  var peek = document.querySelector('.pg-peek');
  var card = peek.querySelector('.pg-peek__card'), pic = card.querySelector('img');
  var say = peek.querySelector('.pg-peek__say'), bg = peek.querySelector('.pg-peek__bg');
  var cross = peek.querySelector('.pg-x');
  var tile = null, url = '', going = false, closing = false;
  var ratio = 1, landing = null;
  var EASE = 'cubic-bezier(.32,.72,0,1)';
  var px = function (r, round) { return { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: round }; };
  var run = function (el, frames, ms, delay) { return el.animate(frames, { duration: reduced ? 1 : ms, delay: reduced ? 0 : delay || 0, easing: EASE, fill: 'both' }); };
  var meter = say.cloneNode(true); /* measures a card's words before they're shown */
  meter.removeAttribute('id');
  [].forEach.call(meter.querySelectorAll('[id]'), function (el) { el.removeAttribute('id'); });
  meter.setAttribute('aria-hidden', 'true');
  meter.inert = true;
  peek.appendChild(meter);
  function wordsHigh(a, width) {
    var source = wall.querySelector('a.pg-tile[href="' + a.getAttribute('href') + '"]') || a;
    meter.querySelector('h2').textContent = a.getAttribute('aria-label');
    meter.querySelector('p').textContent = source.dataset.line || '';
    meter.style.cssText = 'visibility:hidden;left:0;top:0;width:' + width + 'px';
    return meter.offsetHeight;
  }
  function rest(r, a) {
    var short = innerHeight < 560 && innerWidth > innerHeight;
    /* a tall picture is trimmed to square, so the card and its words sit in the middle */
    var nw = r || ratio, nh = 1;
    if (!short) nw = Math.max(1, nw);
    var maxW = short ? innerWidth * 0.5 : Math.min(innerWidth - 24, 760);
    var maxH = short ? innerHeight - 96 : Math.max(160, innerHeight - 290);
    var w = Math.min(maxW, maxH * nw / nh), h = w * nh / nw;
    if (short) {
      var sw = Math.min(320, innerWidth - w - 72), x = (innerWidth - w - 24 - sw) / 2;
      return { left: x, top: Math.max(76, (innerHeight - h) / 2), width: w, height: h, beside: { left: x + w + 24, width: sw } };
    }
    return { left: (innerWidth - w) / 2, top: Math.max(76, (innerHeight - h - 16 - wordsHigh(a || tile, w)) / 2), width: w, height: h };
  }
  function words(to) {
    var b = to.beside;
    say.style.cssText = b
      ? 'left:' + b.left + 'px;width:' + b.width + 'px;top:' + Math.max(76, to.top + to.height / 2 - 80) + 'px'
      : 'left:' + to.left + 'px;width:' + to.width + 'px;top:' + (to.top + to.height + 16) + 'px';
  }
  addEventListener('resize', function () {
    if (!peek.open || going) return;
    var to = rest();
    card.getAnimations().forEach(function (a) { a.cancel(); });
    Object.assign(card.style, px(to, '20px'));
    words(to);
  });
  function fill(a) {
    var img = a.querySelector('img');
    var source = wall.querySelector('a.pg-tile[href="' + a.getAttribute('href') + '"]') || a;
    tile = a; url = a.href;
    pic.src = img.currentSrc || img.src;
    pic.style.imageRendering = getComputedStyle(img).imageRendering;
    say.querySelector('h2').textContent = a.getAttribute('aria-label');
    say.querySelector('p').textContent = source.dataset.line || '';
  }
  function grow(a) {
    if (peek.open) return;
    track('wall_card', { item: slug(a.href) });
    fill(a);
    going = closing = false;
    stop();
    var show = function () {
      ratio = (pic.naturalWidth || 1) / (pic.naturalHeight || 1);
      var from = a.getBoundingClientRect();
      peek.showModal();
      peek.focus({ preventScroll: true });
      var to = rest();
      words(to);
      run(bg, [{ opacity: 0 }, { opacity: 1 }], 320);
      run(card, [px(from, '20px'), px(to, '20px')], 420);
      run(say, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 260, 240);
      run(cross, [{ opacity: 0 }, { opacity: 1 }], 200, 160);
      history.pushState({ peek: true, wall: true }, '');
      nudge();
    };
    (pic.decode ? pic.decode() : Promise.resolve()).then(show, show);
  }
  /* shut at once */
  function put() {
    if (peek.open) peek.close();
    peek.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
    card.style.translate = say.style.translate = say.style.opacity = '';
    other.hidden = true;
  }
  function shrink() {
    if (!peek.open || inPeek()) return;
    going = false; /* Back during Open stays here */
    if (landing) landing();
    closing = true;
    var now = card.getBoundingClientRect();
    card.style.translate = say.style.translate = '';
    run(say, [{ opacity: 1 }, { opacity: 0 }], 120);
    run(cross, [{ opacity: 1 }, { opacity: 0 }], 120);
    run(bg, [{ opacity: 1 }, { opacity: 0 }], 300, 40);
    var to = tile.isConnected ? tile.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    run(card, [px(now, '20px'), px(to, '20px')], 340).finished.then(function () {
      put();
      tile.focus({ preventScroll: true });
    });
  }
  wall.addEventListener('click', function (e) {
    var a = e.target.closest('a.pg-item');
    if (!on || !a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); /* also keeps the page's own loading panel out of it */
    grow(a);
  });
  /* one press closes it: a second would step out of the Playground */
  function dismiss() {
    if (closing || going) return;
    closing = true;
    history.back();
  }
  function inPeek() { return !!(history.state && history.state.peek); }
  cross.addEventListener('click', dismiss);
  peek.addEventListener('cancel', function (e) { e.preventDefault(); dismiss(); });
  addEventListener('popstate', shrink);
  peek.querySelector('.pg-peek__go').addEventListener('click', function () {
    if (closing || going) return;
    if (landing) landing();
    going = true;
    track('playground_open', { item: slug(url), kind: 'page' });
    /* the page is told not to throw its black loading panel over this */
    try { sessionStorage.setItem('pt-circle', JSON.stringify({ to: new URL(url).pathname, t: Date.now(), bg: '', img: '' })); } catch (e) {}
    var full = { left: 0, top: 0, width: innerWidth, height: innerHeight };
    run(say, [{ opacity: 1 }, { opacity: 0 }], 120);
    run(cross, [{ opacity: 1 }, { opacity: 0 }], 120);
    /* replace, so Back from the experiment is one step to the wall */
    /* it grows and fades to plain paper, and the page arrives on that */
    var now = px(card.getBoundingClientRect(), '20px'), end = px(full, '0px');
    now.opacity = 1; end.opacity = 0;
    run(card, [now, end], 380).finished.then(function () { if (going) location.replace(url); });
  });
  /* coming back to a page the browser kept as it was */
  addEventListener('pageshow', function (e) {
    if (!e.persisted || !peek.open) return;
    put();
  });

  /* sideways steps through the pictures: the next card rides in beside this one */
  var other = card.cloneNode(true), otherPic = other.querySelector('img');
  other.hidden = true;
  card.parentNode.insertBefore(other, say);
  var pictures = mixed.filter(function (el) { return el.tagName === 'A'; });
  var src = function (a) { return a.querySelector('img').getAttribute('src'); };
  function neighbour(d) {
    var i = pictures.findIndex(function (a) { return src(a) === src(tile); });
    return pictures[mod(i + d, pictures.length)];
  }
  function ratioOf(a) { var i = a.querySelector('img'); return i.naturalWidth ? i.naturalWidth / i.naturalHeight : 1.6; }
  function beside(d) {
    var a = neighbour(d), img = a.querySelector('img');
    if (otherPic.getAttribute('src') !== (img.currentSrc || img.src)) otherPic.src = img.currentSrc || img.src;
    otherPic.style.imageRendering = getComputedStyle(img).imageRendering;
    Object.assign(other.style, px(rest(ratioOf(a), a), '20px'));
    other.hidden = false;
    return a;
  }
  function slide(dx, d, commit) {
    var a = beside(d), w = innerWidth, end = commit ? -d * w : 0;
    var from = say.style.opacity || 1;
    var anim = run(card, [{ translate: dx + 'px 0' }, { translate: end + 'px 0' }], 300);
    run(other, [{ translate: dx + d * w + 'px 0' }, { translate: end + d * w + 'px 0' }], 300);
    var fade = run(say, [{ opacity: from }, { opacity: commit ? 0 : 1 }], 140);
    card.style.translate = other.style.translate = say.style.opacity = '';
    landing = function () {
      landing = null;
      fade.cancel();
      card.getAnimations().forEach(function (x) { x.cancel(); });
      other.getAnimations().forEach(function (x) { x.cancel(); });
      if (commit) {
        fill(a);
        ratio = ratioOf(a);
        track('wall_card', { item: slug(url) });
        /* the wall moves behind it, so it closes into a tile in the middle */
        var r = a.getBoundingClientRect();
        ox += vw / 2 - (r.left + r.width / 2); oy += vh / 2 - (r.top + r.height / 2);
        place();
      }
      var to = rest();
      Object.assign(card.style, px(to, '20px'));
      words(to);
      other.hidden = true;
      if (commit) say.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 1 : 200 });
    };
    anim.finished.then(function () { if (landing) landing(); }, function () {});
  }
  /* the first card of a visit leans aside, the next one peeking in, to say it swipes */
  function nudge() {
    try {
      if (reduced || sessionStorage.getItem('swipe-hinted')) return;
    } catch (e) { return; }
    var moves = [], end = function () {
      if (landing !== end) return;
      landing = null;
      moves.forEach(function (x) { x.cancel(); });
      other.hidden = true;
    };
    var timer = setTimeout(function () {
      if (!peek.open || closing || going || swipe || landing !== wait) return;
      landing = end;
      try { sessionStorage.setItem('swipe-hinted', '1'); } catch (e) {}
      beside(1);
      var opts = { duration: 1000, easing: 'ease-in-out' };
      var lean = function (at) { return [{ translate: at + 'px 0' }, { translate: at - 56 + 'px 0', offset: 0.35 }, { translate: at - 56 + 'px 0', offset: 0.55 }, { translate: at + 'px 0' }]; };
      moves = [card.animate(lean(0), opts), other.animate(lean(innerWidth), opts)];
      moves[0].finished.then(end, function () {});
    }, 650);
    var wait = function () { landing = null; clearTimeout(timer); };
    landing = wait;
  }
  addEventListener('keydown', function (e) {
    var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d || !peek.open || closing || going) return;
    e.preventDefault();
    if (landing) landing();
    slide(0, d, true);
  });

  /* tap outside the card, or swipe it down */
  var swipe = null;
  peek.addEventListener('pointerdown', function (e) {
    if (closing || going || !e.isPrimary || e.target.closest('button')) return;
    if (landing) landing();
    swipe = { x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, dy: 0, axis: '', out: e.target === bg || e.target === peek };
  });
  peek.addEventListener('pointermove', function (e) {
    if (!swipe || (e.pointerType === 'mouse' && !e.buttons)) return;
    var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    if (!swipe.axis && Math.hypot(dx, dy) >= 8) swipe.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (swipe.axis === 'y') {
      swipe.dy = Math.max(0, dy);
      card.style.translate = say.style.translate = '0 ' + swipe.dy + 'px';
    } else if (swipe.axis === 'x') {
      var d = dx < 0 ? 1 : -1;
      swipe.dx = dx;
      beside(d);
      card.style.translate = dx + 'px 0';
      other.style.translate = dx + d * innerWidth + 'px 0';
      /* the opening animation still holds the words, so let go of it first */
      say.getAnimations().forEach(function (x) { x.cancel(); });
      say.style.opacity = Math.max(0, 1 - Math.abs(dx) / (innerWidth * 0.2));
    }
  });
  function release(e) {
    if (!swipe) return;
    var s = swipe, still = Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8;
    swipe = null;
    if (s.axis === 'x') {
      var far = Math.abs(s.dx);
      return slide(s.dx, s.dx < 0 ? 1 : -1, e.type === 'pointerup' && (far > innerWidth * 0.25 || (far > 30 && far / (e.timeStamp - s.t) > 0.4)));
    }
    if (e.type === 'pointerup' && (s.dy > 90 || (s.dy > 30 && s.dy / (e.timeStamp - s.t) > 0.4) || (still && s.out))) return dismiss();
    if (!s.dy) return;
    card.style.translate = say.style.translate = '';
    [card, say].forEach(function (el) { el.animate([{ translate: '0 ' + s.dy + 'px' }, { translate: '0 0' }], { duration: 260, easing: EASE }); });
  }
  peek.addEventListener('pointerup', release);
  peek.addEventListener('pointercancel', release);
  if (!location.hash && inWall()) enter(true);
})();
