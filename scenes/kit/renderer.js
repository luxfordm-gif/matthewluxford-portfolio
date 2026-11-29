// The stage engine every scene shares: draws the scene small into a
// half-float target, then one full-screen pass dithers it onto the canvas,
// which is scaled up with crisp pixels so the dots stay chunky.
//
//   const st = createStage(stageEl);          // throws without WebGL 2
//   st.onResize((w, h) => ...);               // the low-res size changed
//   st.loop((ms, dt) => { ...; st.render(scene, camera); return settling; });
//
// Rows: about 480 rows of dots whatever the screen; the preference panel's
// Detail group (data-pref-detail on <html>) picks 340 or 640 while we review.
// Dither: data-pref-dither="noise" swaps Bayer for noise. The loop runs only
// while the stage is on screen; with reduced motion it draws on change only.
import * as THREE from 'three';
import { postVert, postFrag } from './shaders.js';

THREE.ColorManagement.enabled = false;

// fog: exponential past the camera's distance to its target (fogNear carries
// that distance, fogFar the density), like the original shader's march
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fogFactor = 1.0 - exp(-max(vFogDepth - fogNear, 0.0) * fogFar);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createStage(stage, { rows: defaultRows = 480, shadows = true, watch = ['data-pref-dither', 'data-pref-winlights', 'data-pref-detail'] } = {}){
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
  const postScene = new THREE.Scene(); postScene.add(post);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const reduce = reducedMotion();
  const resizers = [];
  const st = {
    renderer, canvas, html, reduce, rt, post: postU, w: 4, h: 4, px: 1,
    stats: { calls: 0, triangles: 0, points: 0, w: 0, h: 0 },
    pref: name => html.getAttribute('data-pref-' + name),
    rows(){ const v = parseInt(st.pref('detail'), 10); return v > 0 ? v : defaultRows; },
    onResize(f){ resizers.push(f); },
    // the render size for the stage's box: about rows() dots tall, more
    // while the camera is zoomed in (st.zoom) so the dots stay fine and new
    // detail draws, never more than the device has pixels or ~1.1M dots
    dims(){
      const r = stage.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 3);
      const n = Math.min(st.rows() * Math.max(1, st.zoom), 1500), cap = Math.min(300000 * (n / 340) * (n / 340), 1.1e6);
      let px = Math.max(1, Math.round(r.height * dpr / n));
      while (Math.ceil(r.width * dpr / px) * Math.ceil(r.height * dpr / px) > cap) px++;
      return { r, dpr, px, w: Math.max(4, Math.ceil(r.width * dpr / px)), h: Math.max(4, Math.ceil(r.height * dpr / px)) };
    },
    zoom: 1,
    // the camera's zoom changed: re-size only when the dot size steps
    setZoom(z){
      st.zoom = z;
      const d = st.dims();
      if (d.px !== st.px || d.w !== st.w || d.h !== st.h) st.size();
    },
    size(){
      const { dpr, px, w, h } = st.dims();
      st.w = w; st.h = h; st.px = px;
      renderer.setSize(w, h, false);
      canvas.style.width = (w * px / dpr) + 'px';
      canvas.style.height = (h * px / dpr) + 'px';
      rt.setSize(w, h);
      postU.uR.value.set(w, h);
      postU.uP.value = st.pref('dither') === 'noise' ? 1 : 0;
      for (const f of resizers) f(w, h);
      st.invalidate();
    },
    render(scene, camera){
      renderer.info.reset();
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
      Object.assign(st.stats, { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, w: st.w, h: st.h });
    },
    invalidate(){},
    loop(frame){
      let raf = 0, last = 0, visible = false;
      const tick = ms => {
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
