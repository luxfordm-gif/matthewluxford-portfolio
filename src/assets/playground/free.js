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

  function set(next, quiet) {
    if (next === on) return;
    on = next;
    stop();
    views.classList.toggle('is-wall', on);
    [].forEach.call(views.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.view === 'wall') === on));
    });
    try { sessionStorage.setItem(KEY, on ? 'wall' : 'grid'); } catch (e) {}
    html.classList.toggle('is-free', on);
    if (on) {
      scrollTo({ top: 0, behavior: 'instant' });
      wall.parentNode.insertBefore(home, wall);
      document.body.appendChild(wall);
      real.forEach(function (el) { el.classList.remove('is-wait', 'is-moving'); });
      extra.forEach(function (el) { el.hidden = false; });
      wall.classList.add('is-free');
      size();
      ox = 5; oy = -step * 0.25;
      place();
      if (!reduced && !quiet) wall.animate([{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' });
    } else {
      wall.classList.remove('is-free');
      mixed.forEach(function (el) { el.style.translate = ''; });
      extra.forEach(function (el) { el.hidden = true; });
      home.parentNode.replaceChild(wall, home);
      if (!reduced) wall.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    }
  }

  views.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) set(b.dataset.view === 'wall');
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
    if (!on) return;
    e.preventDefault();
    stop();
    ox -= e.deltaX; oy -= e.deltaY;
    place();
  }, { passive: false });
  /* tabbing brings the tile to the middle */
  wall.addEventListener('focusin', function (e) {
    var el = e.target.closest('.pg-item');
    if (!on || !el || !e.target.matches(':focus-visible')) return;
    var r = el.getBoundingClientRect();
    stop();
    ox += vw / 2 - (r.left + r.width / 2); oy += vh / 2 - (r.top + r.height / 2);
    wall.scrollTop = wall.scrollLeft = 0;
    place();
  });
  addEventListener('keydown', function (e) {
    if (!on || html.classList.contains('is-toy')) return;
    var d = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (e.key === 'Escape') set(false);
    if (!d) return;
    e.preventDefault();
    stop();
    ox += d[0] * step / 2; oy += d[1] * step / 2;
    place();
  });
  addEventListener('resize', function () { if (on && (innerWidth !== vw || Math.abs(innerHeight - vh) > 120)) { size(); place(); } });

  document.body.appendChild(views); /* out of the page's stacking order, so it sits over the wall */
  views.hidden = false;
  try { if (sessionStorage.getItem(KEY) === 'wall' && !location.hash) set(true, true); } catch (e) {}
})();
