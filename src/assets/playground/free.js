/* The Playground's second view: the same tiles (plus stills) on an endless
   wall you drag in any direction. The tiles are moved, never copied, so the
   toys, films and overlay carry on working. Each column wraps on its own, and
   there are always enough tiles that one is never needed twice at once. */
(function () {
  var wall = document.querySelector('.pg-wall');
  var views = document.querySelector('.pg-views');
  if (!wall || !views) return;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var html = document.documentElement;
  var home = document.createComment('wall'), KEY = 'playground:view';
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
    /* a screen too big for the number of tiles gets bigger tiles */
    while (across() * down() > mixed.length) s += 8;
    step = s + gap;
    var n = Math.floor(mixed.length / down());
    cols = [];
    for (var c = 0; c < n; c++) cols.push([]);
    mixed.forEach(function (el, i) { cols[i % n].push(el); });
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
    try { sessionStorage.setItem(KEY, on ? 'wall' : 'grid'); } catch (e) {}
    html.classList.toggle('is-free', on);
    shut.hidden = !on;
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
      home.parentNode.replaceChild(wall, home);
      scrollTo({ top: gridY, behavior: 'instant' });
      if (!reduced) wall.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    }
  }

  var shut = document.querySelector('.pg-x--wall');
  function enter(quiet) {
    if (!inWall()) history.pushState({ wall: true }, '', location.pathname + location.search);
    set(true, quiet);
    shut.focus({ preventScroll: true });
  }
  function leave() {
    if (inWall()) history.back();
    else set(false);
    views.querySelector('[data-view="wall"]').focus({ preventScroll: true });
  }
  shut.addEventListener('click', leave);
  addEventListener('popstate', function () {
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

  document.body.appendChild(shut);
  document.body.appendChild(views); /* out of the page's stacking order, so it sits over the wall */
  views.hidden = false;

  /* ---------- the preview: a tapped experiment grows out of its tile into a
     card, and Open grows the card to the whole screen before going there */
  var peek = document.querySelector('.pg-peek');
  var card = peek.querySelector('.pg-peek__card'), pic = card.querySelector('img');
  var say = peek.querySelector('.pg-peek__say'), bg = peek.querySelector('.pg-peek__bg');
  var cross = peek.querySelector('.pg-x');
  var tile = null, url = '', going = false, closing = false;
  var EASE = 'cubic-bezier(.32,.72,0,1)';
  var px = function (r, round) { return { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: round }; };
  var run = function (el, frames, ms, delay) { return el.animate(frames, { duration: reduced ? 1 : ms, delay: reduced ? 0 : delay || 0, easing: EASE, fill: 'both' }); };
  function rest() {
    var nw = pic.naturalWidth || 1, nh = pic.naturalHeight || 1;
    var short = innerHeight < 560 && innerWidth > innerHeight;
    var maxW = short ? innerWidth * 0.5 : Math.min(innerWidth - 24, 760);
    var maxH = short ? innerHeight - 96 : Math.max(160, innerHeight - 290);
    var w = Math.min(maxW, maxH * nw / nh), h = w * nh / nw;
    if (short) {
      var sw = Math.min(320, innerWidth - w - 72), x = (innerWidth - w - 24 - sw) / 2;
      return { left: x, top: Math.max(76, (innerHeight - h) / 2), width: w, height: h, beside: { left: x + w + 24, width: sw } };
    }
    return { left: (innerWidth - w) / 2, top: Math.max(76, (innerHeight - h - 150) / 2), width: w, height: h };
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
  function grow(a) {
    var img = a.querySelector('img');
    var source = wall.querySelector('a.pg-tile[href="' + a.getAttribute('href') + '"]') || a;
    if (peek.open) return;
    tile = a; url = a.href; going = closing = false;
    stop();
    pic.src = img.currentSrc || img.src;
    pic.style.imageRendering = getComputedStyle(img).imageRendering;
    say.querySelector('h2').textContent = a.getAttribute('aria-label');
    say.querySelector('p').textContent = source.dataset.line || '';
    var show = function () {
      var from = a.getBoundingClientRect(), to = rest();
      peek.showModal();
      peek.focus({ preventScroll: true });
      words(to);
      run(bg, [{ opacity: 0 }, { opacity: 1 }], 320);
      run(card, [px(from, '20px'), px(to, '20px')], 420);
      run(say, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 260, 240);
      run(cross, [{ opacity: 0 }, { opacity: 1 }], 200, 160);
      history.pushState({ peek: true, wall: true }, '');
    };
    (pic.decode ? pic.decode() : Promise.resolve()).then(show, show);
  }
  function shrink() {
    if (!peek.open || inPeek()) return;
    going = false; /* Back during Open stays here */
    closing = true;
    var now = card.getBoundingClientRect();
    run(say, [{ opacity: 1 }, { opacity: 0 }], 120);
    run(cross, [{ opacity: 1 }, { opacity: 0 }], 120);
    run(bg, [{ opacity: 1 }, { opacity: 0 }], 300, 40);
    run(card, [px(now, '20px'), px(tile.getBoundingClientRect(), '20px')], 340).finished.then(function () {
      peek.close();
      peek.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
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
    going = true;
    var full = { left: 0, top: 0, width: innerWidth, height: innerHeight };
    run(say, [{ opacity: 1 }, { opacity: 0 }], 120);
    run(cross, [{ opacity: 1 }, { opacity: 0 }], 120);
    /* replace, so Back from the experiment is one step to the wall */
    run(card, [px(card.getBoundingClientRect(), '20px'), px(full, '0px')], 380).finished.then(function () { if (going) location.replace(url); });
  });
  /* coming back to a page the browser kept as it was */
  addEventListener('pageshow', function (e) {
    if (!e.persisted || !peek.open) return;
    peek.close();
    peek.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
  });
  try { if (!location.hash && (inWall() || sessionStorage.getItem(KEY) === 'wall')) enter(true); } catch (e) {}
})();
