// (Unused since 29 Nov 2026: the Home Alone page shows turnaround sheets
// instead, kit/turnaround.js. Kept for a scene that wants a live row.)
//
// The cast row: each cast member alone on a patch of snow, turning slowly,
// drawn through the same dither pass as the stage. Scene-agnostic: the page
// writes the tiles (names, lines), the scene hands over its models.
//
//   <ul data-cast>
//     <li data-cast-id="kevin"><canvas></canvas> name, line</li> …
//   </ul>
//
//   createCastRow(row, {
//     kevin: { make: () => ({ object, update }), anim: (t, k, still) => state,
//              elev: .2, yaw: -.6, fit: 1.2 },
//     …
//   }, { sliders, dot: () => cssPxPerDot });
//
// One WebGL renderer draws every tile: it renders a tile into its own small
// canvas (never in the page), then that frame is copied into the tile's 2D
// canvas, so there's one context however many tiles. The turntable stands at
// `origin`: a scene whose cast materials carry world-space light patches
// (lights-on's warm spill and lamp pools) stands it well away from where they
// reach, so the patches add nothing there. The light follows the stage's Light
// and Colour sliders (lightKeys), with a warm lamp once the lamps are on.
// Only tiles on screen draw, and nothing runs while the row is off screen;
// with reduced motion each holds a still three-quarter pose, drawn on change.
// make() and anim() follow the cast interface (see scenes/lights-on/cast):
// anim gets the clock, the light keys and still (true for the held pose).
import * as THREE from 'three';
import { postVert, postFrag } from './shaders.js';
import { lightKeys, mul, mix3 } from './tod.js';
import { reducedMotion } from './renderer.js';

const PI = Math.PI;
const SNOW = [.82, .86, .92];
const FOV = 22;
const FPS = 30;

export function createCastRow(row, entries, { sliders = null, dot = () => 2, keys = lightKeys, spin = .25, origin = [0, 0, 0] } = {}){
  if (!row) return null;
  const tiles = [];
  for (const el of row.querySelectorAll('[data-cast-id]')){
    const e = entries[el.getAttribute('data-cast-id')];
    const canvas = el.querySelector('canvas');
    if (e && canvas) tiles.push({ el, canvas, e, i: tiles.length, on: false });
  }
  if (!tiles.length) return null;
  const reduce = reducedMotion();
  let gl = null;

  // build on first approach, so nothing is made until the row is near
  const near = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    near.disconnect();
    try { gl = build(); } catch (err){ gl = null; }
    if (!gl) row.classList.add('is-nogl');
  }, { rootMargin: '400px 0px' });
  near.observe(row);

  function build(){
    const canvas = document.createElement('canvas');
    if (!canvas.getContext('webgl2')) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: true, stencil: false });
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true });
    const postU = { tScene: { value: rt.texture }, uR: { value: new THREE.Vector2() }, uT: { value: 0 }, uC: { value: 0 }, uP: { value: 0 }, K2: { value: 0 }, uSnowC: { value: new THREE.Color() } };
    const post = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
      new THREE.ShaderMaterial({ uniforms: postU, vertexShader: postVert, fragmentShader: postFrag, depthTest: false, depthWrite: false }));
    post.frustumCulled = false;
    const postScene = new THREE.Scene(); postScene.add(post);
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // the set: trodden snow running off into the haze, a clean patch under
    // the model, the sun or moon, the sky's ambient and a warm lamp off to
    // the front right, as if from the porch
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x000000, 10, .05);
    const groundM = new THREE.MeshLambertMaterial({ color: new THREE.Color(...mul(SNOW, .55)) });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-PI / 2), groundM);
    ground.receiveShadow = true;
    // (pulled towards the camera in depth too: close in, the ground won it)
    const patchM = new THREE.MeshLambertMaterial({ color: new THREE.Color(...SNOW), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    const patch = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-PI / 2), patchM);
    patch.position.y = .015; patch.receiveShadow = true;
    const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, PI);
    const sun = new THREE.DirectionalLight(0xffffff, PI);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    const lamp = new THREE.PointLight(new THREE.Color(1, .66, .34), 0, 0, 1.2);
    const O = new THREE.Vector3(...origin);
    const set = new THREE.Group();
    set.position.copy(O);
    set.add(ground, patch, sun.target, lamp);
    scene.add(set, hemi, sun);
    const camera = new THREE.PerspectiveCamera(FOV, 4 / 5, .1, 200);

    // the models, measured through a few seconds of their moves: the radius
    // they sweep as they turn (from the vertices, a box's corners overshoot)
    // and their height
    const v = new THREE.Vector3(), k0 = keys(1);
    for (const tl of tiles){
      const m = tl.e.make();
      let r = 0, h = 0;
      for (let i = 0; i <= 16; i++){
        m.update(i < 16 ? tl.e.anim(i * .4, k0, false) : tl.e.anim(0, k0, true));
        m.object.updateMatrixWorld(true);
        m.object.traverse(o => {
          if (!o.isMesh) return;
          const p = o.geometry.attributes.position;
          for (let j = 0; j < p.count; j++){
            v.fromBufferAttribute(p, j).applyMatrix4(o.matrixWorld);
            r = Math.max(r, Math.hypot(v.x, v.z)); h = Math.max(h, v.y);
          }
        });
      }
      m.object.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
      // fit: a scene can frame tighter than the full sweep (a long shovel)
      tl.m = m; tl.r = tl.e.fit ?? r; tl.h = h;
      m.object.visible = false;
      set.add(m.object);
    }

    // sizes: every tile is the same size, drawn about as many dots to the
    // inch as the stage (dot(): CSS px per dot)
    let W = 4, H = 4;
    function size(){
      const r = tiles[0].canvas.getBoundingClientRect();
      if (!r.width) return;
      const d = Math.max(1, dot());
      W = Math.max(8, Math.round(r.width / d)); H = Math.max(8, Math.round(r.height / d));
      renderer.setSize(W, H, false);
      rt.setSize(W, H);
      postU.uR.value.set(W, H);
      camera.aspect = W / H;
      for (const tl of tiles){
        if (tl.canvas.width !== W || tl.canvas.height !== H){ tl.canvas.width = W; tl.canvas.height = H; }
        tl.ctx = tl.ctx || tl.canvas.getContext('2d');
        tl.drawn = false;
      }
      invalidate();
    }

    // frame one tile: far enough back that the model fits however it's
    // turned, a little above, looking at its middle
    function frame(tl){
      const { r, h, e } = tl;
      const elev = e.elev ?? .2;
      const th = Math.tan(FOV * PI / 360);
      const fitH = (h * .5 + .3) / th, fitW = (r * 1.08 + .1) / (th * camera.aspect);
      const dist = Math.max(fitH, fitW) + r * .35;
      const ty = h * .44;
      camera.position.set(O.x, O.y + ty + Math.sin(elev) * dist, O.z + Math.cos(elev) * dist);
      camera.lookAt(O.x, O.y + ty, O.z);
      camera.updateProjectionMatrix();
      scene.fog.near = dist + r;
      scene.fog.far = .05;
      patch.scale.setScalar(Math.min(r * 1.1 + .25, r + .6));
      // the shadow camera hugs the model
      const s = r * 1.6 + h * .6 + .5;
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: .5, far: 120 });
      sun.shadow.camera.updateProjectionMatrix();
      lamp.position.set(r * 1.6 + 1.2, h * 1.1 + 1.2, r * 1.4 + 2.2);
      lamp.distance = (r + h) * 4 + 8;
    }

    function light(k, C, t){
      const { kc, ac, hzc, lOn, K2 } = k;
      sun.color.setRGB(...kc);
      sun.position.set(O.x + k.L[0] * 40, O.y + k.L[1] * 40, O.z + k.L[2] * 40);
      hemi.color.setRGB(...ac); hemi.groundColor.setRGB(...mul(ac, .2));
      // the trodden snow round the patch darker by day, dark at night
      groundM.color.setRGB(...mul(SNOW, .5 - .35 * Math.max(K2, lOn)));
      const haze = mix3(hzc, SNOW.map((s, i) => s * (kc[i] * .3 + ac[i])), .5);
      // the haze behind: the day's, going dark once the lamps are on, so a
      // lamp-lit figure stands out against it, in 1-bit too
      const dark = Math.max(K2, lOn);
      const sky = mix3(mix3(haze, k.skyHz, .35), k.skyTop, dark).map(v => v * (1 - .7 * dark));
      scene.fog.color.setRGB(...sky);
      scene.background = scene.fog.color;
      lamp.intensity = 12 * lOn;
      postU.K2.value = K2; postU.uC.value = C; postU.uT.value = t;
      postU.uSnowC.value.setRGB(...k.snowfall);
    }

    // ---------------------------------------------------------------- loop
    let raf = 0, rowOn = false, last = 0, frameMs = 0;
    const t0 = performance.now();
    const visible = () => tiles.filter(tl => tl.on);
    function draw(ms){
      raf = 0;
      if (!rowOn) return;
      const on = visible();
      const moving = !reduce;
      // about 30 frames a second is plenty for a slow turn and a walk cycle
      if (moving && ms - last < 1000 / FPS - 2){ raf = requestAnimationFrame(draw); return; }
      last = ms;
      const t = reduce ? 0 : (ms - t0) / 1000;
      // the tiles keep at least most of the colour: in 1-bit a lone figure on snow is just a blob
      const L = sliders ? sliders.target.light : 1, C = Math.max(.85, sliders ? sliders.target.colour : 1);
      const k = keys(L);
      light(k, C, t);
      const s0 = performance.now();
      for (const tl of on){
        if (!moving && tl.drawn) continue;
        tl.m.object.visible = true;
        tl.m.object.rotation.y = (tl.e.yaw ?? -.62) + (moving ? t * spin + tl.i * .5 : 0);
        tl.m.update(tl.e.anim(t, k, !moving));
        frame(tl);
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCam);
        tl.ctx.drawImage(canvas, 0, 0);
        tl.m.object.visible = false;
        tl.drawn = true;
      }
      frameMs = performance.now() - s0;
      if (moving && on.length) raf = requestAnimationFrame(draw);
    }
    function invalidate(){
      if (reduce) for (const tl of tiles) tl.drawn = false;
      if (!raf && rowOn) raf = requestAnimationFrame(draw);
    }
    const io = new IntersectionObserver(es => {
      for (const en of es){
        const tl = tiles.find(x => x.el === en.target);
        if (tl) tl.on = en.isIntersecting;
      }
      invalidate();
    }, { rootMargin: '60px' });
    for (const tl of tiles) io.observe(tl.el);
    new IntersectionObserver(es => {
      rowOn = es[0].isIntersecting;
      if (rowOn) invalidate();
      else if (raf){ cancelAnimationFrame(raf); raf = 0; }
    }, { rootMargin: '60px' }).observe(row);
    if (sliders) sliders.on(() => invalidate());
    let rz;
    addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(size, 150); });
    size();
    const api = { renderer, tiles, get frameMs(){ return frameMs; }, get running(){ return !!raf; }, size, invalidate };
    row.__castRow = api;
    return api;
  }
  return { get gl(){ return gl; } };
}
