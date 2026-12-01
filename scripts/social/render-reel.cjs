// The Instagram Reel of a Playground scene with the page's own sliders on screen.
// Captures the whole stage (canvas plus the real Light/Colour sliders and the
// readout) at 360x640 CSS px, deviceScaleFactor 3, so each PNG is 1080x1920
// and the 640-row canvas lands at exactly 3 device px a dot (pixelated, so
// crisp). The sliders follow the scene because the page's own API moves them
// (stage.__lightsOn.set -> sliders.set: --v, aria, the readout's words).
// A soft touch dot sits on a thumb while it moves.
//
// Serve the built site first (npm run build, then python3 -m http.server 8097 -d _site), then:
//   NODE_PATH=$(npm root -g) node scripts/social/render-reel.cjs --out /tmp/reel-frames [--page home-alone] [--plan reel-plan-london-christmas.cjs] [--fps 30] [--from 0] [--to <last>] [--port 8097]
//   ... --probe 0,1.5,3,17.5   (seconds; writes probe-<sec>.png to check a few frames first)
// Then scripts/social/encode-reel.sh -f /tmp/reel-frames -o <name> to make the MP4s.
// ~690 frames at 23 s; a few seconds a frame on SwiftShader, so split it with --from/--to
// across several runs if needed.
//
// Shot plan: reel-plan.cjs (the still camera, LOCKED, and the day's keys) for Home
// Alone, reel-plan-london-christmas.cjs for A London Christmas (--plan, beside this
// file); a new scene copies the newest and moves the keys to its own story.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const A = { out: 'reel-frames', plan: 'reel-plan.cjs', page: 'home-alone', fps: 30, from: 0, to: null, port: 8097, probe: null };
for (let i = 2; i < process.argv.length; i += 2){
  const k = process.argv[i].replace(/^--/, ''), v = process.argv[i + 1];
  A[k] = ['out', 'probe', 'page', 'plan'].includes(k) ? v : +v;
}
const plan = require(path.resolve(__dirname, A.plan));
const W = 360, H = 640, ROWS = 640;
const OUT = path.resolve(process.cwd(), A.out);
fs.mkdirSync(OUT, { recursive: true });

const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// the touch dot: on a little before a slider starts to move and a little
// after it stops (the largest speed within +-0.35 s)
function touch(f, sec, lo, hi){
  let m = 0;
  for (let d = -.35; d <= .35; d += 1 / 30) m = Math.max(m, plan.speed(f, Math.max(0, Math.min(plan.DURATION, sec + d))));
  return sst(lo, hi, m);
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  p.on('console', m => { const s = m.text(); if (m.type() === 'error' && !/GPU stall|GL Driver|swiftshader|Automatic fallback/i.test(s)) console.log('console:', s); });
  p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.goto(`http://127.0.0.1:${A.port}/playground/${A.page}.html?panel=off`, { waitUntil: 'load' });
  // the stage fills the viewport; the close button, theme toggle and hint go;
  // no transitions (each frame is set, then shot, with no time between)
  await p.addStyleTag({ content: `
    .dusk{position:fixed!important;left:0!important;top:0!important;width:${W}px!important;height:${H}px!important;margin:0!important;max-width:none!important;min-height:0!important;z-index:99999!important;border-radius:0!important}
    .dusk__hint,.dusk__zoom,.dusk__call,.dusk__poster,.nav,.nav__close,.nav__theme,.pt{display:none!important}
    .dusk *{transition:none!important}
    /* the slider call's pulse rings and nudge (the page's "Drag for night") */
    .dusk__thumb::before,.dusk__thumb::after{animation:none!important;opacity:0!important}
    /* the readout between the two sliders: a touch smaller so the longest
       words (Golden hour · Full colour) clear both tracks at 360 wide */
    .dusk__read{font-size:.61rem!important;letter-spacing:.1em!important;padding:.42rem .7rem!important}
    .vt-touch{position:absolute;left:50%;top:calc(44px + (1 - var(--v,0)) * (100% - 88px));width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;
      background:rgba(255,255,255,.26);box-shadow:0 0 0 2px rgba(255,255,255,.5),0 0 22px rgba(255,255,255,.35);pointer-events:none;opacity:0;z-index:3}
  ` });
  await p.evaluate(rows => {
    document.documentElement.setAttribute('data-pref-detail', String(rows));
    document.documentElement.setAttribute('data-pref-dither', 'bayer');
    for (const t of document.querySelectorAll('.dusk__track')){ const d = document.createElement('span'); d.className = 'vt-touch'; t.appendChild(d); }
  }, ROWS);
  await p.waitForFunction(() => document.querySelector('[data-dusk]').__lightsOn || document.querySelector('.dusk.is-nogl'), null, { timeout: 180000 });
  if (await p.evaluate(() => !!document.querySelector('.dusk.is-nogl'))) throw new Error('no WebGL 2');
  // hold the detail: SwiftShader is slow, so the adaptive step would drop the dots
  await p.evaluate(() => { const L = document.querySelector('[data-dusk]').__lightsOn; L.adapt && L.adapt(false); });
  await p.evaluate(() => dispatchEvent(new Event('resize')));
  await p.waitForTimeout(600);
  const size = await p.evaluate(() => {
    const s = document.querySelector('[data-dusk]').__lightsOn;
    s.stop();
    window.requestAnimationFrame = () => 0;
    const c = document.querySelector('.dusk canvas');
    return [c.width, c.height, c.getBoundingClientRect().width, c.getBoundingClientRect().height];
  });
  console.log('canvas', size.join(' '));
  // centre the readout in the gap between the two tracks
  await p.evaluate(() => {
    const a = document.querySelector('[data-slider="light"]').getBoundingClientRect(), b = document.querySelector('[data-slider="colour"]').getBoundingClientRect();
    document.querySelector('[data-read]').style.setProperty('left', ((a.right + b.left) / 2) + 'px', 'important');
  });
  console.log('readout fit', JSON.stringify(await p.evaluate(() => {
    const s = document.querySelector('[data-dusk]').__lightsOn, r = document.querySelector('[data-read]');
    const a = document.querySelector('[data-slider="light"]').getBoundingClientRect(), b = document.querySelector('[data-slider="colour"]').getBoundingClientRect();
    const out = [];
    for (const [l, c] of [[.05, 1], [.3, 1], [1, .3], [1, 0], [.5, 1]]){ s.set(l, c); const q = r.getBoundingClientRect(); out.push([r.textContent, Math.round(q.left - a.right), Math.round(b.left - q.right)]); }
    return out;
  })));
  if (size[0] !== W || size[1] !== ROWS) throw new Error(`canvas is ${size}, wanted ${W}x${ROWS}`);

  const shot = async (st, file) => {
    const ms = await p.evaluate(st => {
      const s = document.querySelector('[data-dusk]').__lightsOn;
      s.cam(st.cam); s.set(st.light, st.colour); s.time(st.t);
      for (const [k, o] of [['light', st.tl], ['colour', st.tc]]){
        const tr = document.querySelector(`[data-slider="${k}"]`);
        tr.querySelector('.vt-touch').style.opacity = (o * .95).toFixed(3);
        tr.querySelector('.vt-touch').style.transform = `scale(${(.75 + .25 * o).toFixed(3)})`;
        tr.querySelector('.dusk__thumb').style.transform = `scale(${(1 + .12 * o).toFixed(3)})`;
      }
      for (const el of document.querySelectorAll('.dusk__ctl,.dusk__read')) el.style.opacity = st.ui.toFixed(3);
      return s.frameSync();
    }, st);
    await p.screenshot({ path: file, type: 'png' });
    return ms;
  };
  const state = (sec) => {
    const st = plan.at(Math.round(sec * A.fps), A.fps);
    const s2 = { ...st, light: plan.light(sec), colour: Math.max(0, Math.min(1, plan.colour(sec))), t: 10 + sec, sec };
    s2.tl = touch(plan.light, sec, .004, .02);
    s2.tc = touch(plan.colour, sec, .05, .3);
    s2.ui = plan.UI(sec);
    return s2;
  };
  // warm up: the first draws compile shaders
  for (let i = 0; i < 3; i++) await shot(state(i), path.join(OUT, '_warm.png'));

  if (A.probe){
    for (const sec of String(A.probe).split(',').map(Number)){
      const ms = await shot(state(sec), path.join(OUT, `probe-${sec.toFixed(2)}.png`));
      console.log(`${sec}s: ${ms.toFixed(0)} ms`);
    }
  } else {
    const last = A.to != null ? A.to : Math.round(plan.DURATION * A.fps) - 1;
    const times = [], wall0 = Date.now();
    for (let f = A.from; f <= last; f++){
      const w0 = Date.now(), sec = f / A.fps, st = state(sec);
      const ms = await shot(st, path.join(OUT, `f${String(f).padStart(5, '0')}.png`));
      times.push([ms, Date.now() - w0]);
      if (f % 30 === 0) console.log(`frame ${f}/${last}  N ${st.light.toFixed(3)}  C ${st.colour.toFixed(2)}  touch ${st.tl.toFixed(2)}/${st.tc.toFixed(2)}  gpu ${ms.toFixed(0)} ms  total ${Date.now() - w0} ms`);
    }
    const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    const sum = { frames: times.length, size: '1080x1920', canvas: `${W}x${ROWS}`, renderMedianMs: Math.round(med(times.map(x => x[0]))), perFrameMedianMs: Math.round(med(times.map(x => x[1]))), wallSec: Math.round((Date.now() - wall0) / 1000) };
    console.log(JSON.stringify(sum));
    fs.writeFileSync(path.join(OUT, `timing-${A.from}-${last}.json`), JSON.stringify(sum));
  }
  fs.rmSync(path.join(OUT, '_warm.png'), { force: true });
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
