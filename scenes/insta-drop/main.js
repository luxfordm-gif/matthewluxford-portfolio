// Insta Drop: the Follow Cull starship, built one hull panel per account
// Matthew unfollowed, 29 Nov 2026 to launch on 1 Feb 2027. Entry point,
// bundled by scripts/build-scenes.mjs to src/assets/playground/insta-drop.js;
// the page imports it when the stage nears the screen and calls mount(stage).
//
// Not the dot kit's renderer: the ship has its own two looks from the ship
// page, 3D (bloom) and Pixel (a palette dither), and the right-hand slider
// runs between them (Matthew, 8 Dec 2026: "pixel"). The kit still does look
// around, zoom and the sliders. The left slider is Time: drag it and the
// panels go on day by day; at the top the ship launches and the pixel boss
// fight plays over the stage (boss.js), ending on the CRT card.
//
// The sliders keep the kit's keys, so the shared stage partials work as they
// are: 'light' is Time, 'colour' is Pixel.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createLook } from '../kit/look.js';
import { createLean } from '../kit/lean.js';
import { createZoomControls } from '../kit/zoom.js';
import { createSliders } from '../kit/sliders.js';
import { buildShip } from './ship.js';
import { TOTAL, at, dateOf, panelDay, fmt, nf, EXAMPLE, DAYS } from './data.js';

const KEY = 'insta-drop';
const D2R = Math.PI / 180;
// the cameras: [azimuth, elevation, distance x the fit]. A: front three
// quarters, the film's opening ship shot. B: from the engines' side.
export const CAMS = { A: [2.45, .38, 1.0], B: [.95, .5, 1.05] };
// launch: the ship holds on full thrust 1.4s, then goes; the fight takes over
const FIGHT_AT = 3.4;

function hasWebGL2(){
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e){ return false; }
}

export function mount(stage){
  if (!stage) return null;
  if (stage.__scene) return stage.__scene.api;
  if (!hasWebGL2()){ stage.classList.add('is-nogl'); return null; }
  try { return build(stage); }
  catch (e){ console.error(e); stage.classList.add('is-nogl'); return null; }
}

function build(stage){
  // r128 had no colour management; switching it off keeps the ship's colours
  // as they were on the ship page
  THREE.ColorManagement.enabled = false;
  const canvas = stage.querySelector('canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 760px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.6 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
  const ship = buildShip({ scene, renderer, phone });

  // ---------------------------------------------------------------- looks
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.45, 0.78);
  composer.addPass(bloom);
  const PAL = [0x07090d, 0x121822, 0x26303d, 0x4a5868, 0x8d9aab, 0xece8df, 0xffffff, 0xfeda75, 0xfa7e1e, 0x7a3410, 0xd62976, 0x6e1640, 0x962fbf, 0x4a1a5e, 0x4f5bd5, 0x262d6e, 0x3fe3f2, 0x0d3a44, 0x15606e, 0xc8fbff, 0xe9c3a0, 0x1d2430];
  const rt = new THREE.WebGLRenderTarget(2, 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const postMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: rt.texture }, res: { value: new THREE.Vector2(2, 2) }, pal: { value: PAL.map(c => new THREE.Color(c)) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D tex; uniform vec2 res; uniform vec3 pal[${PAL.length}]; varying vec2 vUv;
      float b2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); } float b4(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); } float b8(vec2 a){ return b4(0.5 * a) * 0.25 + b2(a); }
      void main(){ vec2 px = floor(vUv * res); vec3 c = texture2D(tex, (px + 0.5) / res).rgb; vec3 c1 = pal[0], c2 = pal[0]; float d1 = 1e9, d2 = 1e9;
        for (int i = 0; i < ${PAL.length}; i++) { vec3 e = c - pal[i]; float d = dot(e * e, vec3(0.30, 0.59, 0.11)); if (d < d1) { d2 = d1; c2 = c1; d1 = d; c1 = pal[i]; } else if (d < d2) { d2 = d; c2 = pal[i]; } }
        float t = sqrt(d1) / (sqrt(d1) + sqrt(d2) + 1e-6); gl_FragColor = vec4(b8(px) < t ? c2 : c1, 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
  // the Pixel slider: the bottom tenth is 3D with its bloom; above that the
  // ship page's dither, its dots 1 CSS px at the start of the run, 4 at the top
  const pxOf = v => v < .1 ? 0 : 1 + Math.min(3, Math.floor((v - .1) / .9 * 4));
  const pixelWords = v => { const p = pxOf(v); return p === 0 ? '3D' : p === 1 ? 'Pixel' : p < 4 ? 'Bigger pixels' : 'Biggest pixels'; };
  let PX = -1;

  // ---------------------------------------------------------------- camera
  const lean = createLean(stage, reduce);
  let dirty = true;
  const invalidate = () => { dirty = true; wake(); };
  // the ship turns all the way round (Matthew, 8 Dec 2026), starting on
  // camera A; a drag across the stage swings it a bit over half a turn
  const look = createLook(stage, { reduce, lean, onChange: invalidate, yawMax: Infinity, yawSpan: 200 * D2R, pitchMax: 16 * D2R });
  const zoomUi = createZoomControls(stage, look, { onDrag(on){ lean.sliding = on; } });
  // Spin: off to start; on, the camera turns slowly round the ship (the ship
  // page's "Spin: slow"), held while you drag. None with reduced motion.
  let spin = false;
  const spinBtn = document.createElement('button');
  spinBtn.type = 'button'; spinBtn.className = 'ship__spin'; spinBtn.setAttribute('aria-pressed', 'false');
  spinBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4.5h-4.5"/></svg><span>Spin</span>';
  if (!reduce) stage.appendChild(spinBtn);
  spinBtn.addEventListener('click', e => { e.stopPropagation(); spin = !spin; spinBtn.setAttribute('aria-pressed', String(spin)); invalidate(); });
  spinBtn.addEventListener('pointerdown', e => e.stopPropagation());
  const SPIN = .22 * 2 * Math.PI / 60;   // OrbitControls' autoRotateSpeed .22 (per second at 60fps), four times over below: a turn in about 70s
  const TARGET = new THREE.Vector3(0, 0.3, 0.4);
  let cam = CAMS.A, W = 1, H = 1;
  function setCamera(){
    const asp = W / H;
    camera.aspect = asp; camera.fov = 38;
    const vf = camera.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * asp);
    // fit the dock's width; on a tall screen just the ship's (wingtip to
    // wingtip, a little to spare), or it ends up a long way off
    const half = asp < .9 ? 4.5 : 5.8;
    const dist = Math.max(6.2 / Math.tan(vf), half / Math.tan(hf)) * cam[2];
    const z = look.zoom;
    const az = cam[0] + look.yaw + lean.x * 3 * D2R / z, el = cam[1] + look.pitch - lean.y * 2 * D2R / z;
    camera.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist).add(TARGET);
    camera.lookAt(TARGET);
    if (z > 1.001) camera.setViewOffset(W, H, (look.cx - .5 / z) * W, (look.cy - .5 / z) * H, W / z, H / z);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize(){
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    renderer.setSize(W, H, false); composer.setSize(W, H); bloom.setSize(W, H);
    PX = -1;
    setCamera(); invalidate();
  }
  function setPx(p){
    if (p === PX) return;
    PX = p;
    ship.setPixel(p > 0);
    if (p > 0){ const rw = Math.max(1, Math.round(W / p)), rh = Math.max(1, Math.round(H / p)); rt.setSize(rw, rh); postMat.uniforms.res.value.set(rw, rh); }
  }

  // ---------------------------------------------------------------- the time
  const S = { light: 0, colour: 0 };
  let finale = null, fightT0 = 0;
  const finaleBox = stage.querySelector('[data-finale]');
  const launchBtn = document.createElement('button');
  launchBtn.type = 'button'; launchBtn.className = 'ship__launch'; launchBtn.hidden = true;
  launchBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3 2.5 5 6 5 10l2 3v3l-3-1h-8l-3 1v-3l2-3c0-4 2-7.5 5-10z" fill="currentColor"/></svg>Launch';
  launchBtn.addEventListener('click', e => { e.stopPropagation(); launchBtn.hidden = true; ship.launch(performance.now()); });
  stage.appendChild(launchBtn);
  function timeWords(v){ const a = at(v); return v >= 1 ? 'Launch · ' + fmt(dateOf(DAYS)) : fmt(dateOf(a.day)) + ' · ' + nf(a.k) + ' of ' + nf(TOTAL); }
  function setTime(v, animate){
    const a = at(v);
    ship.setPanels(a.k, animate && !reduce, performance.now());
    // at the top of the timeline the ship waits for the visitor: a Launch button, not an automatic launch
    if (a.k < TOTAL && ship.launched){ ship.land(); endFight(); }
    launchBtn.hidden = !(a.k >= TOTAL && !ship.launched);
    card(-1);
  }
  // the fight (boss.js) is loaded with the scene, mounted over the stage
  let bossMod = null;
  import('./boss.js').then(m => { bossMod = m; }).catch(() => {});
  function startFight(){
    if (!bossMod || !finaleBox || finale) return;
    finale = bossMod.createFinale(finaleBox, {
      reduce,
      onPlayDown(){ const g = document.querySelector('[data-ship-game]'); if (g) g.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); },
    });
    stage.classList.add('is-fight');
    if (!reduce) finale.play();
  }
  function endFight(){
    if (!finale) return;
    finale.stop(); finaleBox.textContent = ''; finale = null;
    stage.classList.remove('is-fight');
  }

  // ---------------------------------------------------------------- a tap on a panel
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const tip = document.createElement('div');
  tip.className = 'ship__card'; tip.setAttribute('role', 'status'); tip.hidden = true;
  stage.appendChild(tip);
  let tipK = -1;
  function card(k, x, y){
    tipK = k; ship.outlinePanel(k); invalidate();
    if (k < 0){ tip.hidden = true; return; }
    const on = k < ship.k, day = dateOf(panelDay(k));
    tip.textContent = '';
    const b = document.createElement('b'); b.textContent = 'Panel ' + nf(k + 1);
    const s = document.createElement('span'); s.textContent = (on ? 'Went on ' : 'Due ') + fmt(day);
    tip.append(b, s);
    if (k === EXAMPLE.k){ const h = document.createElement('span'); h.className = 'ship__handle'; h.textContent = EXAMPLE.handle; tip.append(h); }
    tip.hidden = false;
    const r = stage.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(r.width - w - 8, x - w / 2)) + 'px';
    tip.style.top = Math.max(8, y - h - 18) + 'px';
  }
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), quick = performance.now() - down.t < 450;
    down = null;
    if (moved > 6 || !quick || ship.launched) return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const k = ship.pick(ray);
    card(k === tipK ? -1 : k, e.clientX - r.left, e.clientY - r.top);
  });

  // ---------------------------------------------------------------- the frame
  let running = false, visible = true, prev = 0, raf = 0, tFixed = null;
  const t0 = performance.now();
  function frame(now){
    raf = 0;
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0; prev = now;
    const T = tFixed !== null ? tFixed : reduce ? 0 : (now - t0) / 1000;
    if (spin && !look.dragging && dt){ look.to.yaw += SPIN * dt * 4; look.yaw += SPIN * dt * 4; }
    // keep the yaw within a turn, so a double tap eases back the short way
    if (Math.abs(look.to.yaw) > Math.PI){ const w = Math.round(look.to.yaw / (2 * Math.PI)) * 2 * Math.PI; look.to.yaw -= w; look.yaw -= w; }
    const leaning = lean.step(), looking = look.step(dt);
    zoomUi.sync();
    setCamera();
    const s = ship.update(T, reduce && !ship.launched ? 0 : dt, now);
    if (ship.launched && !finale && (s.t > FIGHT_AT || reduce)) startFight();
    setPx(pxOf(S.colour));
    if (finale && stage.classList.contains('is-fight') && s.t > FIGHT_AT + .6){ /* the fight covers the stage */ }
    else if (PX === 0) composer.render();
    else { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); }
    dirty = false;
    // reduced motion draws on change only; otherwise it's always at work
    if (visible && (!reduce || spin || leaning || looking || s.busy || dirty)) raf = requestAnimationFrame(frame);
    else prev = 0;
  }
  function wake(){ if (visible && !raf) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) wake(); else prev = 0; }).observe(stage);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) wake(); });
  new ResizeObserver(resize).observe(canvas);

  const sliders = createSliders(stage, {
    onChange(key, v){
      const was = S[key]; S[key] = v;
      if (key === 'light') setTime(v, v > was);
      invalidate();
    },
    onDrag(on){ lean.sliding = on; },
    words: { light: timeWords, colour: pixelWords },
  });
  resize();
  setTime(S.light, false);
  const hint = stage.querySelector('[data-hint]');
  let looked = false;
  try { looked = localStorage.getItem(KEY + ':looked') === '1'; } catch (e){}
  if (hint && !looked) setTimeout(() => { if (!look.used) hint.classList.add('is-on'); }, 1200);
  look.onUse = () => {
    if (hint) hint.classList.remove('is-on');
    try { localStorage.setItem(KEY + ':looked', '1'); } catch (e){}
  };
  // the hint is the page's one big prompt: any touch of the stage, a slider included, clears it for good
  stage.addEventListener('pointerdown', () => { if (hint && hint.classList.contains('is-on')) look.onUse(); }, true);
  const ready = (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve())
    .catch(() => {}).then(() => { wake(); });

  const api = { ready, stage, sliders };
  // for the review scripts
  stage.__scene = {
    api, renderer,
    set(time, pixel){ if (time != null) sliders.set('light', time); if (pixel != null) sliders.set('colour', pixel); invalidate(); },
    cam(c){ cam = typeof c === 'string' ? CAMS[c] : c; setCamera(); invalidate(); },
    time(t){ tFixed = t; invalidate(); },
    look(o){ look.set({ yaw: 0, pitch: 0, zoom: 1, cx: .5, cy: .5, ...o }); setCamera(); invalidate(); },
    get view(){ return { yaw: look.yaw, pitch: look.pitch, zoom: look.zoom, cx: look.cx, cy: look.cy, w: W, h: H }; },
    card(k){ const v = new THREE.Vector3().copy(ship.P[k].pos); ship.ship.localToWorld(v); v.project(camera); card(k, (v.x + 1) / 2 * W, (1 - v.y) / 2 * H); },
    frameSync(){ const t = performance.now(); frame(t); return performance.now() - t; },
    get finale(){ return finale; },
  };
  // the same hooks the dot scenes give the social scripts (render-cover.mjs,
  // the stills): light is Time (held short of launch, so the ship stays in
  // the dock), colour is Pixel, cam null is camera A
  stage.__lightsOn = {
    api,
    stop(){ visible = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    cam(c){ stage.__scene.cam(c && (typeof c === 'string' || Array.isArray(c)) ? c : 'A'); },
    look(o){ stage.__scene.look(o); },
    set(light, colour){ stage.__scene.set(light == null ? null : Math.min(light, .999), colour); ship.setPanels(light >= .999 ? TOTAL : ship.k, false); },
    time(t){ tFixed = t; },
    adapt(){},
    frameSync(){ prev = 0; return stage.__scene.frameSync(); },
  };
  return api;
}
