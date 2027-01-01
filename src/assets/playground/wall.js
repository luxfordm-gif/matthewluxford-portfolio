/* The Playground wall: eases the tiles in, plays the
   tile loops and toys near the screen, and opens a toy in the overlay. */
(function () {
  var wall = document.querySelector('.pg-wall');
  if (!wall) return;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = [].slice.call(wall.querySelectorAll('.pg-item'));
  var html = document.documentElement;

  /* ---------- ease in, once, only what starts below the screen */
  /* stacked on a phone the tiles settle with the scroll instead (the CSS) */
  var settles = !reduced && innerWidth <= 760 && window.CSS && CSS.supports('animation-timeline', 'view()');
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
      if (!settles && el.getBoundingClientRect().top > innerHeight * 0.92) { el.classList.add('is-wait'); enter.observe(el); }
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
      audio: function () { return muted || !gesture ? null : context(); }
    };
  }
  /* creating the audio context is slow the first time, so it happens on the
     tap that opens a toy (or first pokes Dot), not mid-drag */
  function context() {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!ac) ac = new C();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  /* built (suspended) while the page is idle, so no tap or drag pays for it;
     the gesture then only resumes it */
  addEventListener('load', function () {
    (window.requestIdleCallback || setTimeout)(function () {
      var C = window.AudioContext || window.webkitAudioContext;
      if (C && !muted && !ac) ac = new C();
    }, { timeout: 2000 });
  });
  wall.addEventListener('pointerdown', function (e) {
    if (!muted && e.target.closest('div.pg-play')) context();
  });
  var mods = {};
  function load(id) { return mods[id] || (mods[id] = import('/assets/playground/toys/' + id + '.js')); }
  function mountTile(el) {
    load(el.dataset.toy).then(function (m) { return new Promise(function (ok) { (window.requestIdleCallback || setTimeout)(ok, { timeout: 500 }); }).then(function () { m.default(el, api('tile')); }); }).catch(function (e) { console.error(el.dataset.toy, e); });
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
  var phone = function () { return innerWidth <= 760 && innerHeight > 500; };
  function paintSound() { sound.textContent = muted ? 'Sound off' : 'Sound on'; sound.setAttribute('aria-pressed', String(!muted)); }
  sound.addEventListener('click', function () {
    muted = !muted;
    try { localStorage.setItem(MUTE, muted ? '1' : '0'); } catch (e) {}
    paintSound();
    if (live && live.sound) live.sound();
    if (!muted) context();
  });
  paintSound();

  /* where the card starts from (and goes back to) */
  function away() {
    if (reduced) return { opacity: 0 };
    /* on the wall everything grows out of its tile, phones too */
    if (phone() && !html.classList.contains('is-free')) return { transform: 'translateY(100%)' };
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
    var film = btn.dataset.video, app = 'app' in btn.dataset;
    /* a "tall" toy wants the app's shape but keeps the sound button */
    d.classList.toggle('pg-modal--app', app || 'tall' in btn.dataset);
    var src = film && (phone() && btn.dataset.videoPhone || film);
    var ratio = 1;
    if (film) {
      var wh = btn.dataset.ratio.split('/');
      ratio = src === film ? wh[0] / wh[1] : 9 / 16;
    }
    d.style.setProperty('--ar', ratio);
    sound.hidden = app; /* a film hides it below: its own button is on the video */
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
    d.focus({ preventScroll: true });
    if (film) { sound.hidden = true; live = player(root, src, !!btn.dataset.sound, btn.dataset.sub); return; }
    load(id).then(function (m) {
      if (mine !== token || !d.open) return;
      live = m.default(root, api('play'));
    }).catch(function (e) { console.error(id, e); });
  }
  function player(root, src, hasSound, sub) {
    var v = document.createElement('video');
    v.src = src + '.mp4';
    v.poster = src + '.webp';
    v.loop = true;
    v.playsInline = true;
    /* every film starts silent; its own button turns the sound on */
    v.muted = true;
    v.controls = reduced;
    root.appendChild(v);
    if (!reduced) v.play().catch(function () {});
    v.addEventListener('click', function () { if (!v.controls) { if (v.paused) v.play(); else v.pause(); } });
    if (hasSound) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pg-sound';
      var icon = function (on) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/>' + (on ? '<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>' : '<path d="m16 9 6 6M22 9l-6 6"/>') + '</svg>'; };
      var paint = function () { b.innerHTML = icon(!v.muted) + (v.muted ? 'Turn on sound' : 'Turn off sound'); };
      b.addEventListener('click', function () { v.muted = !v.muted; if (!v.muted && v.paused) v.play().catch(function () {}); paint(); });
      paint();
      root.appendChild(b);
    }
    var flick = sub ? headline(root, sub) : 0;
    return {
      destroy: function () { clearInterval(flick); v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
    };
  }
  /* "Be Christmas ready." cutting between six typefaces, as over the same films
     on the River Fox site. Its fonts load the first time one is opened. */
  var FACES = ['serif', 'poster', 'script', 'sans', 'fat', 'italic'], faceFonts = false;
  function headline(root, sub) {
    if (!faceFonts) {
      faceFonts = true;
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Anton&family=Fraunces:wght@400&family=Great+Vibes&display=swap';
      document.head.appendChild(l);
    }
    var box = document.createElement('div');
    box.className = 'flick';
    box.innerHTML = '<p class="flick__line"><span class="flick__say">Be Christmas ready.</span><span class="flick__faces" data-face="0" aria-hidden="true">' +
      FACES.map(function (f) { return '<span class="flick__' + f + '">Be Christmas<br>ready.</span>'; }).join('') + '</span></p><p class="flick__sub"></p>';
    box.querySelector('.flick__sub').textContent = sub;
    root.appendChild(box);
    var faces = box.querySelector('.flick__faces'), i = 0;
    return reduced ? 0 : setInterval(function () { faces.dataset.face = i = (i + 1) % 6; }, 600);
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
    if (window.gtag) gtag('event', 'playground_open', { item: btn.dataset.open, kind: btn.dataset.video ? 'film' : 'toy' });
    history.pushState({ toy: btn.dataset.open }, '', '#' + btn.dataset.open);
    pushed = true;
    show(btn);
  }
  var fastClose = false;
  function dismiss(fast) {
    fastClose = !!fast;
    if (pushed) { pushed = false; history.go(-1 - (live && live.depth ? live.depth() : 0)); }
    else { history.replaceState(null, '', location.pathname + location.search); hide(fast); }
  }
  addEventListener('popstate', function () {
    var btn = location.hash && wall.querySelector('[data-open="' + CSS.escape(location.hash.slice(1)) + '"]');
    if (btn) { pushed = true; show(btn); } else { pushed = false; hide(fastClose); fastClose = false; }
  });
  wall.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-open]');
    if (!btn) return;
    if (!muted && !btn.dataset.video && !('app' in btn.dataset)) context();
    open(btn);
  });
  d.querySelector('.pg-modal__x').addEventListener('click', function () { dismiss(); });
  var outside = false;
  d.addEventListener('pointerdown', function (e) {
    var r = d.getBoundingClientRect();
    outside = e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  });
  d.addEventListener('click', function (e) { if (e.target === d && outside) dismiss(); });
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
