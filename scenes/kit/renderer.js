// The stage engine every scene shares: draws the scene small into a
// half-float target, then one full-screen pass dithers it onto the canvas,
// which is scaled up with crisp pixels so the dots stay chunky.
//
//   const st = createStage(stageEl);          // throws without WebGL 2
//   st.onResize((w, h) => ...);               // the low-res size changed
//   st.loop((ms, dt) => { ...; st.render(scene, camera); return settling; });
//
// Dots: sized to the screen. By default ("auto") a dot is 2 device px, and
// never under 1 CSS px (so 2 CSS px at 1×, 1 at 2× and 3×), between 360 and
// 1100 rows and at most ~2.4M dots; always a whole number of device px, so
// the scaled-up canvas keeps every dot square and crisp. For the first second
// or two in view it watches the frame time and steps the dots up a size while
// the median frame is over 22 ms (and back once if it's under 12 ms); see
// adapt below. The preference panel's Detail group (data-pref-detail on
// <html>) overrides it while we review: "coarse" is the old fixed 480 rows,
// "fine" a device px finer than auto, never stepped down; a number is that
// many rows. Zoom (st.setZoom) makes the dots finer again, within the caps.
// Dither: data-pref-dither="noise" swaps Bayer for noise. The loop runs only
// while the stage is on screen; with reduced motion it draws on change only.
import * as THREE from 'three';
import { postVert, postFrag, softFrag } from './shaders.js';

THREE.ColorManagement.enabled = false;

// fog: exponential past the camera's distance to its target (fogNear carries
// that distance, fogFar the density), like the original shader's march
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fogFactor = 1.0 - exp(-max(vFogDepth - fogNear, 0.0) * fogFar);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// auto detail's limits: rows of dots, and dots in all (a real GPU draws this
// scene at ~2.4M pixels comfortably; the adaptive step catches the rest)
const MIN_ROWS = 360, MAX_ROWS = 1100, MAX_DOTS = 2.4e6;

export function createStage(stage, { rows: defaultRows = 480, shadows = true, watch = ['data-pref-dither', 'data-pref-winlights', 'data-pref-detail', 'data-pref-look'] } = {}){
  const html = document.documentElement;
  const canvas = stage.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = true;
  renderer.info.autoReset = false;

  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true });
  const postU = { tScene: { value: rt.texture }, uR: { value: new THREE.Vector2() }, uT: { value: 0 }, uC: { value: 1 }, uP: { value: 0 }, K2: { value: 0 }, uSnowC: { value: new THREE.Color() } };
  const post = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
    new THREE.ShaderMaterial({ uniforms: postU, vertexShader: postVert, fragmentShader: postFrag, depthTest: false, depthWrite: false }));
  post.frustumCulled = false;
  // the soft look: same uniforms, its own pass (shaders.js softFrag)
  const dotMat = post.material;
  const softMat = new THREE.ShaderMaterial({ uniforms: postU, vertexShader: postVert, fragmentShader: softFrag, depthTest: false, depthWrite: false });
  const postScene = new THREE.Scene(); postScene.add(post);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const reduce = reducedMotion();
  const resizers = [];
  // adapt: the first second or two in view, the rAF frame times (raw, while
  // the loop runs every frame) decide whether this device can afford the
  // auto dots. A median over 22 ms lowers the dot budget a step (the next
  // whole device px up, about half the dots) and measures again; a median
  // under 12 ms raises it back once, and only if the finer level should then
  // fit in ~16 ms. A level once found slow is never returned to twice, so it
  // can't flap. Never while a slider or the view is dragged, never with
  // reduced motion (which draws on change only), never in a fixed mode.
  // a re-size or the first frames compile shaders and fill textures: skip
  // the first 3 frames and ~400 ms before counting
  const WARM = 400;
  const adapt = {
    on: true, done: false, budget: MAX_DOTS, slowAt: Infinity, retried: false, steps: 0, median: 0,
    samples: [], skip: WARM, skipN: 3, sum: 0,
    restart(){ adapt.samples.length = 0; adapt.sum = 0; adapt.skip = WARM; adapt.skipN = 3; },
    reset(){ Object.assign(adapt, { done: false, budget: MAX_DOTS, slowAt: Infinity, retried: false, steps: 0, median: 0 }); adapt.restart(); },
    sample(ms){
      if (!adapt.on || adapt.done || reduce || st.mode() !== 'auto' || st.busy() || document.hidden) return;
      if (adapt.skip > 0 || adapt.skipN > 0){ adapt.skip -= ms; adapt.skipN--; return; }
      if (ms > 1000) return;
      adapt.samples.push(ms); adapt.sum += ms;
      // ~40 frames, or 8 over 1.2 s, or 4 that are all plainly slow
      const n = adapt.samples.length;
      if (n < 40 && !(adapt.sum > 1200 && n >= 8) && !(n >= 4 && Math.min(...adapt.samples) > 50)) return;
      const s = adapt.samples.slice().sort((a, b) => a - b), m = adapt.median = s[s.length >> 1];
      const dots = st.w * st.h;
      adapt.restart();
      if (m > 22 && adapt.steps < 4){
        adapt.slowAt = Math.min(adapt.slowAt, dots);
        adapt.budget = dots * .8;
        const d = st.dims();
        if (d.w * d.h < dots){ adapt.steps++; st.size(); return; }
        adapt.budget = dots;
      } else if (m < 12 && adapt.budget < MAX_DOTS && !adapt.retried && m * adapt.slowAt / dots < 16){
        adapt.retried = true;
        adapt.budget = Math.min(MAX_DOTS, adapt.slowAt * 1.01);
        adapt.steps++; st.size(); return;
      }
      adapt.done = true;
    },
  };
  const st = {
    renderer, canvas, html, reduce, rt, post: postU, w: 4, h: 4, px: 1,
    stats: { calls: 0, triangles: 0, points: 0, w: 0, h: 0 },
    pref: name => html.getAttribute('data-pref-' + name),
    // the Detail mode: 'auto' (adapts), 'coarse', 'fine', or a row count
    mode(){
      const v = st.pref('detail');
      if (v === 'coarse' || v === 'fine') return v;
      const n = parseInt(v, 10);
      return n > 0 ? n : 'auto';
    },
    onResize(f){ resizers.push(f); },
    // the render size for the stage's box: px is device px per dot, a whole
    // number. Finer while the camera is zoomed in (st.zoom) so new detail
    // draws, never finer than a device px or past the dot budget.
    // the look: "dots" (the dither) or "soft" (full resolution, no dots)
    soft: () => st.pref('look') === 'soft',
    dims(){
      const r = stage.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 3);
      const H = r.height * dpr, W = r.width * dpr, mode = st.mode();
      if (st.soft()){
        // a device px a pixel, at most 2 device px a CSS px, within the budget
        const sd = Math.min(dpr, 2) / dpr;
        let px = 1 / sd;
        while (Math.ceil(W / px) * Math.ceil(H / px) > Math.min(MAX_DOTS, adapt.budget) && px < 4) px += .25;
        return { r, dpr, px, w: Math.max(4, Math.ceil(W / px)), h: Math.max(4, Math.ceil(H / px)) };
      }
      const z = Math.max(1, st.zoom);
      let base, cap = MAX_DOTS, rowsMax = z > 1 ? 1500 : MAX_ROWS;
      if (mode === 'auto' || mode === 'fine'){
        // 2 device px a dot, never under a CSS px; "fine" a device px less
        const want = Math.max(2, Math.round(dpr)) - (mode === 'fine' ? 1 : 0);
        const n = Math.max(MIN_ROWS, Math.min(rowsMax, H / Math.max(1, want)));
        base = H / n;
        if (mode === 'auto') cap = Math.min(cap, adapt.budget);
        else cap = 4e6;
      } else {
        // a fixed row count: "coarse" is the old 480
        const n = mode === 'coarse' ? defaultRows : mode;
        base = H / n;
        cap = Math.min(300000 * (n * z / 340) * (n * z / 340), 1.1e6);
      }
      let px = Math.max(1, Math.round(base / z), Math.ceil(H / rowsMax - .01));
      // (auto and fine never go under MIN_ROWS for the budget's sake)
      const floor = typeof mode === 'number' || mode === 'coarse' ? 1 : MIN_ROWS;
      while (Math.ceil(W / px) * Math.ceil(H / px) > cap && H / (px + 1) >= floor) px++;
      return { r, dpr, px, w: Math.max(4, Math.ceil(W / px)), h: Math.max(4, Math.ceil(H / px)) };
    },
    zoom: 1,
    // the camera's zoom changed: re-size only when the dot size steps
    setZoom(z){
      st.zoom = z;
      const d = st.dims();
      if (d.px !== st.px || d.w !== st.w || d.h !== st.h) st.size();
    },
    // the scene sets this to say a slider or the view is being dragged:
    // no frame-time samples and no re-size then
    busy: () => false,
    size(){
      const { dpr, px, w, h } = st.dims();
      if (w !== st.w || h !== st.h) adapt.restart();
      st.w = w; st.h = h; st.px = px;
      renderer.setSize(w, h, false);
      canvas.style.width = (w * px / dpr) + 'px';
      canvas.style.height = (h * px / dpr) + 'px';
      rt.setSize(w, h);
      postU.uR.value.set(w, h);
      postU.uP.value = st.pref('dither') === 'noise' ? 1 : 0;
      const soft = st.soft();
      post.material = soft ? softMat : dotMat;
      canvas.style.imageRendering = soft ? 'auto' : '';
      renderer.shadowMap.type = soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
      if (soft !== st.wasSoft){ st.wasSoft = soft; st.recompile = true; }
      for (const f of resizers) f(w, h);
      st.invalidate();
    },
    render(scene, camera){
      // the shadow type changed with the look: every material recompiles
      if (st.recompile){ st.recompile = false; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
      renderer.info.reset();
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
      Object.assign(st.stats, { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, w: st.w, h: st.h });
    },
    invalidate(){},
    adapt,
    // for the review scripts: what the auto detail chose and why
    detail(){ return { mode: st.mode(), px: st.px, w: st.w, h: st.h, dots: st.w * st.h, budget: adapt.budget, steps: adapt.steps, done: adapt.done, median: adapt.median }; },
    loop(frame){
      let raf = 0, last = 0, visible = false;
      const tick = ms => {
        // (before raf clears, so a re-size here doesn't queue a second tick)
        if (last) adapt.sample(ms - last);
        raf = 0;
        const dt = last ? Math.min(.05, (ms - last) / 1000) : 0;
        last = ms;
        const settling = frame(ms, dt);
        if (visible && (!reduce || settling)) raf = requestAnimationFrame(tick);
      };
      st.invalidate = () => { if (!raf) raf = requestAnimationFrame(tick); };
      new IntersectionObserver(es => {
        visible = es[0].isIntersecting;
        last = 0;
        if (visible) st.invalidate();
      }, { rootMargin: '100px' }).observe(stage);
      st.stop = () => { visible = false; if (raf) cancelAnimationFrame(raf); raf = 0; };
      st.invalidate();
    },
  };
  new MutationObserver(() => st.size()).observe(html, { attributes: true, attributeFilter: watch });
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => st.size(), 120); });
  return st;
}

// parallax: the camera leans a few degrees after the pointer, or after the
// phone's tilt where that needs no permission prompt; none with reduced motion
export function createLean(stage, reduce){
  const lean = { x: 0, y: 0, to: { x: 0, y: 0 }, sliding: false, hold: false,
    step(){ lean.x += (lean.to.x - lean.x) * .08; lean.y += (lean.to.y - lean.y) * .08; return Math.abs(lean.to.x - lean.x) + Math.abs(lean.to.y - lean.y) > .002; } };
  if (reduce) return lean;
  stage.addEventListener('pointermove', e => {
    if (lean.sliding || lean.hold || e.pointerType === 'touch') return;
    const r = stage.getBoundingClientRect();
    lean.to.x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1));
    lean.to.y = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1));
  });
  stage.addEventListener('pointerleave', () => { if (!lean.sliding && !lean.hold) lean.to.x = lean.to.y = 0; });
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission !== 'function'){
    let base = null;
    addEventListener('deviceorientation', e => {
      if (e.beta == null || e.gamma == null) return;
      if (base === null) base = e.beta;
      base += (e.beta - base) * .01;
      lean.to.x = Math.max(-1, Math.min(1, e.gamma / 20));
      lean.to.y = Math.max(-1, Math.min(1, (e.beta - base) / 15));
    });
  }
  return lean;
}
