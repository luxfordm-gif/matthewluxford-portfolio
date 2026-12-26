/* The Playground wall: deals the tiles into columns, eases them in, plays the
   tile loops and toys near the screen, and opens a toy in the overlay. */
(function () {
  var wall = document.querySelector('.pg-wall');
  if (!wall) return;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = [].slice.call(wall.querySelectorAll('.pg-item'));
  var html = document.documentElement;

  /* ---------- columns: alternate page and toy down each one, the next one
     starting on the other kind ("rows" keeps each row to one kind) */
  var dealt = '';
  function deal() {
    var w = wall.clientWidth;
    var cols = innerWidth <= 760 ? 1 : (w >= 1400 ? 3 : 2);
    var rows = html.getAttribute('data-pref-board') === 'rows';
    var key = cols + (rows ? 'r' : 's');
    if (key === dealt) return;
    dealt = key;
    var focused = document.activeElement;
    wall.textContent = '';
    wall.classList.toggle('is-dealt', cols > 1);
    wall.style.setProperty('--cols', cols);
    if (cols === 1) { items.forEach(function (i) { wall.appendChild(i); }); }
    else {
      var q = { page: [], toy: [] };
      items.forEach(function (i) { q[i.dataset.kind].push(i); });
      var boxes = [];
      for (var c = 0; c < cols; c++) { boxes.push(document.createElement('div')); boxes[c].className = 'pg-col'; wall.appendChild(boxes[c]); }
      for (var r = 0; q.page.length || q.toy.length; r++) {
        for (c = 0; c < cols; c++) {
          var want = (rows ? r : r + c) % 2 ? 'toy' : 'page';
          var el = q[want].shift() || q[want === 'page' ? 'toy' : 'page'].shift();
          if (el) boxes[c].appendChild(el);
        }
      }
    }
    if (focused && wall.contains(focused)) focused.focus({ preventScroll: true });
  }
  deal();
  addEventListener('resize', deal);
  new MutationObserver(deal).observe(html, { attributes: true, attributeFilter: ['data-pref-board'] });

  /* ---------- ease in, once, only what starts below the screen */
  if ('IntersectionObserver' in window) {
    var enter = new IntersectionObserver(function (es) {
      var n = 0;
      es.forEach(function (e) {
        var el = e.target, above = e.boundingClientRect.bottom < 0;
        if (!e.isIntersecting && !above) return;
        enter.unobserve(el);
        if (above) { el.classList.remove('is-wait'); return; }
        el.style.transitionDelay = Math.min(n++ * 60, 180) + 'ms';
        el.classList.add('is-moving');
        el.classList.remove('is-wait');
        el.addEventListener('transitionend', function done(ev) {
          if (ev.target !== el) return;
          el.removeEventListener('transitionend', done);
          el.classList.remove('is-moving');
          el.style.transitionDelay = '';
        });
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) {
      if (el.getBoundingClientRect().top > innerHeight * 0.92) { el.classList.add('is-wait'); enter.observe(el); }
    });

    /* a page tile's loop: fetched near the screen, playing only on it */
    if (!reduced) {
      var vids = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var v = e.target;
          if (!e.isIntersecting) { v.pause(); return; }
          if (!v.src) v.src = v.dataset.src;
          v.play().then(function () { v.classList.add('is-on'); }).catch(function () {});
        });
      }, { rootMargin: '100px 0px', threshold: 0.25 });
      wall.querySelectorAll('[data-tile-video]').forEach(function (v) { vids.observe(v); });
    }
  }

  /* ---------- toys */
  var MUTE = 'playground:muted', muted = false, gesture = false, ac = null;
  try { muted = localStorage.getItem(MUTE) === '1'; } catch (e) {}
  ['pointerup', 'keydown', 'click'].forEach(function (t) { addEventListener(t, function () { gesture = true; }, true); });
  function api(mode) {
    return {
      mode: mode,
      reduced: reduced,
      color: function (name) { return getComputedStyle(html).getPropertyValue(name).trim(); },
      audio: function () {
        if (muted || !gesture) return null;
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        if (!ac) ac = new C();
        if (ac.state === 'suspended') ac.resume();
        return ac;
      }
    };
  }
  var mods = {};
  function load(id) { return mods[id] || (mods[id] = import('/assets/playground/toys/' + id + '.js')); }
  function mountTile(el) {
    load(el.dataset.toy).then(function (m) { m.default(el, api('tile')); }).catch(function (e) { console.error(el.dataset.toy, e); });
  }
  var toys = wall.querySelectorAll('[data-toy]');
  if ('IntersectionObserver' in window) {
    var near = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { near.unobserve(e.target); mountTile(e.target); } });
    }, { rootMargin: '300px 0px' });
    toys.forEach(function (t) { near.observe(t); });
  } else toys.forEach(mountTile);

  /* ---------- overlay */
  var d = document.querySelector('.pg-modal');
  if (!d || !d.showModal) return;
  var stage = d.querySelector('.pg-modal__stage'), name = d.querySelector('h2'), line = d.querySelector('p');
  var sound = d.querySelector('.pg-modal__sound');
  var live = null, from = null, anim = null, token = 0, pushed = false;
  var phone = function () { return innerWidth <= 760; };
  function paintSound() { sound.textContent = muted ? 'Sound off' : 'Sound on'; sound.setAttribute('aria-pressed', String(!muted)); }
  sound.addEventListener('click', function () {
    muted = !muted;
    try { localStorage.setItem(MUTE, muted ? '1' : '0'); } catch (e) {}
    paintSound();
  });
  paintSound();

  /* where the card starts from (and goes back to) */
  function away() {
    if (reduced) return { opacity: 0 };
    if (phone()) return { transform: 'translateY(100%)' };
    var media = from && from.querySelector('.pg-media').getBoundingClientRect();
    if (!media || media.bottom < 0 || media.top > innerHeight) return { transform: 'scale(.96)', opacity: 0 };
    var s = stage.getBoundingClientRect(), box = d.getBoundingClientRect(), k = media.width / s.width;
    var x = media.left + media.width / 2 - (box.left + box.width / 2) - k * (s.left + s.width / 2 - (box.left + box.width / 2));
    var y = media.top + media.height / 2 - (box.top + box.height / 2) - k * (s.top + s.height / 2 - (box.top + box.height / 2));
    return { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')', opacity: 0.2 };
  }
  function show(btn) {
    var id = btn.dataset.open, mine = ++token;
    from = btn;
    if (anim) anim.cancel();
    if (live) { live.destroy(); live = null; }
    stage.textContent = '';
    d.classList.remove('is-closing');
    d.style.transform = '';
    name.textContent = btn.dataset.name;
    line.textContent = btn.dataset.line;
    stage.setAttribute('aria-label', btn.dataset.label);
    html.classList.add('is-toy');
    if (!d.open) d.showModal();
    var start = away();
    anim = d.animate([start, { transform: 'none', opacity: 1 }], { duration: reduced ? 200 : (phone() ? 380 : 420), easing: 'cubic-bezier(.32,.72,0,1)' });
    var root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0';
    stage.appendChild(root);
    Promise.all([load(id), anim.finished.catch(function () {})]).then(function (r) {
      if (mine !== token || !d.open) return;
      live = r[0].default(root, api('play'));
    }).catch(function (e) { console.error(id, e); });
  }
  function hide(fast) {
    if (!d.open || d.classList.contains('is-closing')) return;
    var mine = ++token;
    d.classList.add('is-closing');
    var now = getComputedStyle(d).transform;
    var end = fast ? { opacity: 0 } : away();
    if (anim) anim.cancel();
    anim = d.animate([{ transform: now, opacity: 1 }, end], { duration: fast || reduced ? 130 : (phone() ? 260 : 280), easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' });
    anim.finished.then(function () {
      if (mine !== token) return;
      d.close();
      anim.cancel();
      d.style.transform = '';
      d.classList.remove('is-closing');
    }).catch(function () {});
  }
  d.addEventListener('close', function () {
    if (live) { live.destroy(); live = null; }
    stage.textContent = '';
    html.classList.remove('is-toy');
    if (from) from.focus({ preventScroll: true });
  });

  /* the address carries the open toy, so Back closes it and a link opens it */
  function open(btn) {
    history.pushState({ toy: btn.dataset.open }, '', '#' + btn.dataset.open);
    pushed = true;
    show(btn);
  }
  var fastClose = false;
  function dismiss(fast) {
    fastClose = !!fast;
    if (pushed) { pushed = false; history.back(); }
    else { history.replaceState(null, '', location.pathname + location.search); hide(fast); }
  }
  addEventListener('popstate', function () {
    var btn = location.hash && wall.querySelector('[data-open="' + CSS.escape(location.hash.slice(1)) + '"]');
    if (btn) { pushed = true; show(btn); } else { pushed = false; hide(fastClose); fastClose = false; }
  });
  wall.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-open]');
    if (btn) open(btn);
  });
  d.querySelector('.pg-modal__x').addEventListener('click', function () { dismiss(); });
  d.addEventListener('click', function (e) { if (e.target === d) dismiss(); });
  d.addEventListener('cancel', function (e) { e.preventDefault(); dismiss(true); });

  /* phone: swipe down from the top bar or the line under the toy */
  [d.querySelector('.pg-modal__bar'), line].forEach(function (grip) {
    var y0 = null, t0 = 0, dy = 0;
    grip.addEventListener('pointerdown', function (e) {
      if (!phone() || e.target.closest('button')) return;
      y0 = e.clientY; t0 = e.timeStamp; dy = 0;
      grip.setPointerCapture(e.pointerId);
    });
    grip.addEventListener('pointermove', function (e) {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      d.style.transform = 'translateY(' + dy + 'px)';
    });
    function end(e) {
      if (y0 === null) return;
      y0 = null;
      if (e.type !== 'pointercancel' && (dy > d.offsetHeight * 0.3 || (dy > 20 && dy / (e.timeStamp - t0) > 0.11))) { dismiss(); return; }
      var at = d.style.transform;
      d.style.transform = '';
      if (dy) d.animate([{ transform: at }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.32,.72,0,1)' });
    }
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  });

  var first = location.hash && wall.querySelector('[data-open="' + CSS.escape(location.hash.slice(1)) + '"]');
  if (first) show(first);
})();
