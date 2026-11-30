// Lights on: the McCallister house in the snow, in three.js, dithered.
// Entry point, bundled by scripts/build-scenes.mjs to
// src/assets/playground/lights-on.js; the page imports it when the stage
// nears the screen and calls mount(stage).
//
// The kit (scenes/kit) does the engine: the low-res target and dither pass,
// the sliders, time of day, the sky and the fairy lights. This file builds
// the scene from house.js, grounds.js, town.js and trees.js, places the cast
// (cast/*.js) from story.js, and sets the lights for the Light value.
import * as THREE from 'three';
import { createStage, createLean } from '../kit/renderer.js';
import { createLook } from '../kit/look.js';
import { createZoomControls } from '../kit/zoom.js';
import { createSliders, colourWords, lightWords } from '../kit/sliders.js';
import { createSky } from '../kit/sky.js';
import { lightKeys, mix3, mul, sst } from '../kit/tod.js';
import { createBulbMaterial, createBulbs, pointsGeometry } from '../kit/bulbs.js';
import { createBuilder } from '../kit/geo.js';
import { BRICK_U, BRICK_V, SLATE, CLAP } from '../kit/tex.js';
import { createMaterials, U, SNOW, patch } from './materials.js';
import { buildHouse } from './house.js';
import { buildGrounds } from './grounds.js';
import { buildTown } from './town.js';
import { tree, trunkAt, treehouse, zipWire, buildShrubs } from './trees.js';
import { createStatue, statueMaterials, PLINTH } from './statues.js';
import { story, BIN, STREET_LAMP, STATUES } from './story.js';
import * as Kevin from './cast/kevin.js';
import * as Neighbour from './cast/neighbour.js';
import * as Burglars from './cast/burglars.js';
import * as Van from './cast/van.js';
import * as PizzaCar from './cast/pizza-car.js';

const PI = Math.PI;
const FIGURE_SCALE = 1.1;
// the big bare tree with the treehouse, in the back garden on the right
// (grounds.js bakes its roots' shadow at the same spot)
const TREEHOUSE = [10.4, -11.2];
// the pools of lamp light on the snow: x, z, radius, strength
const POOLS = [[-17.4, 10.0, 3.4, 1], [STREET_LAMP[0], STREET_LAMP[1] + .5, 3.6, 1.1], [18.5, 18.6, 3.2, .9], [-13.4, 10.6, 2.1, .6], [8.9, 10.6, 2.1, .6], [0, 3.6, 2.8, .7]];

// cameras for a phone (9:19), the illustration's 4:5 and 16:9, blended by
// the stage's shape. All from the front left, high, looking down: the house
// large in the middle, the drive and street below, the town climbing the hill
// behind filling the top. On a phone the house comes first and the street
// runs off the bottom. f is the focal length (1 / tan of half the fov).
const CAMS = {
  P: { ro: [-10, 34, 42], ta: [-.4, 5.2, -4], f: 1.25 },
  R: { ro: [-11, 42, 54], ta: [-1.4, 3.4, -2], f: 1.72 },
  W: { ro: [-15, 31, 52.5], ta: [.4, 2.2, .3], f: 2.0 },
};

function hasWebGL2(){
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e){ return false; }
}

// mount(stage) builds the scene and returns what the page drives it by (the
// sliders' one-time nudge): { stage, sliders, dot } (sliders: kit/sliders.js; dot(): CSS px per
// dot). null without WebGL 2.
export function mount(stage){
  if (!stage) return null;
  if (stage.__lightsOn) return stage.__lightsOn.api;
  if (!hasWebGL2()){ stage.classList.add('is-nogl'); return null; }
  let st;
  try { st = createStage(stage, { rows: 480 }); }
  catch (e){ stage.classList.add('is-nogl'); return null; }
  return build(stage, st);
}

function build(stage, st){
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 50, .02);
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, .5, 600);
  const { M, G } = createMaterials();
  const bm = createBulbMaterial();
  const bulbs = createBulbs(bm.material);
  const shrubs = [], twigs = [], dyn = {};
  // onLight: per-frame hooks the build files leave (chimney smoke, the icicles'
  // glint), called from setLight with (keys, N, C, t)
  const ctx = { scene, b: createBuilder(), bf: createBuilder(), M, G, bulbs, shrubs, twigs, dyn, onLight: [] };
  let sparkSeq = 0;
  ctx.sparkle = (c, r, n) => {
    const R = typeof r === 'number' ? new THREE.Vector3(r, r, r) : r;
    for (let i = 0; i < n; i++){
      const h = Math.abs(Math.sin(++sparkSeq * 3.1 * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin((sparkSeq * 7.7 + 1) * 12.9898) * 43758.5453) % 1;
      const th = h * 2 * PI, ph = (h2 * .9 - .15) * PI / 2;
      bulbs.add(new THREE.Vector3(c.x + R.x * Math.cos(ph) * Math.cos(th), c.y + R.y * Math.sin(ph), c.z + R.z * Math.cos(ph) * Math.sin(th)), 500 + sparkSeq * 1.7, 1, .16, [1, .74, .52]);
    }
  };

  // ---------------------------------------------------------------- build
  const house = buildHouse(ctx);
  const ground = buildGrounds(ctx);
  tree(ctx, -13.5, 3.0, 5, -1);
  tree(ctx, 11.5, 6.5, 9, 1);
  // the treehouse up the big bare tree in the back garden on the right, and
  // the zip wire down to it from under the eave of the house's right end,
  // by the front bedroom's window, over the wing
  const oak = tree(ctx, TREEHOUSE[0], TREEHOUSE[1], 31, 1, { lights: false, scale: 1.05 });
  const trunk = trunkAt(oak.trunk, 4.4);
  const tie = treehouse(ctx, trunk.x + .35, 4.4, trunk.z + .2);
  zipWire(ctx, new THREE.Vector3(6.7, 5.95, -2.55), tie);
  const town = buildTown(ctx);
  buildShrubs(ctx);
  const uv = new Map([[M.brick, [BRICK_U, BRICK_V]], [M.brickDk, [BRICK_U, BRICK_V]], [M.slate, [SLATE, SLATE]],
    [M.clapSage, [CLAP, CLAP]], [M.clapCream, [CLAP, CLAP]], [M.clapBlue, [CLAP, CLAP]], [M.clapRed, [CLAP, CLAP]]]);
  let staticTris = ctx.b.merge(scene, { uv });
  staticTris += ctx.bf.merge(scene, { uv, shadows: false });
  const twigMat = new THREE.LineBasicMaterial({ color: 0x000000, fog: true });
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(twigs, 3)), twigMat));
  scene.add(bulbs.build());

  // ---------------------------------------------------------------- the cast
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: blobTex, transparent: true, opacity: .55, depthWrite: false });
  const lampMats = [];
  // add a cast member: shadows, the warm patch, a contact blob under it, and
  // for vehicles glows at the lamps found from its bounding box
  function cast(c, { vehicle = false, blob = 1 } = {}){
    if (!c) return null;
    // figures a touch over life size so they read from up here
    if (!vehicle) c.object.scale.setScalar(FIGURE_SCALE);
    c.object.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      // the warm spill from the house and the lamps' pools, and a faint rim,
      // unless the material has its own patch
      for (const m of [].concat(o.material)) if ((m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial) && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) patch(m, { rim: true });
    });
    const bb = new THREE.Box3().setFromObject(c.object), sz = bb.getSize(new THREE.Vector3());
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), blobMat);
    pl.scale.set(sz.x * 1.5 * blob, 1, sz.z * 1.4 * blob); pl.position.set((bb.min.x + bb.max.x) / 2, .03, (bb.min.z + bb.max.z) / 2);
    pl.renderOrder = 1;
    c.object.add(pl);
    if (vehicle){
      const vm = createBulbMaterial();
      vm.uniforms.uScale = bm.uniforms.uScale;
      lampMats.push(vm);
      const p = [], id = [], kind = [], size = [], col = [];
      const g = (x, y, z, s, cc) => { p.push(x, y, z); id.push(0); kind.push(3); size.push(s); col.push(...cc); };
      const hw = sz.x / 2, cx = (bb.min.x + bb.max.x) / 2;
      for (const s of [-1, 1]){
        g(cx + s * hw * .68, bb.min.y + sz.y * .3, bb.max.z + .08, 1.4, [1.6, 1.47, 1.2]);
        g(cx + s * hw * .74, bb.min.y + sz.y * .33, bb.min.z - .06, .9, [.8, .06, .03]);
      }
      const pts = new THREE.Points(pointsGeometry(p, id, kind, size, col), vm.material);
      pts.frustumCulled = false;
      c.object.add(pts);
      c.glow = vm.uniforms.uGain;
      c.box = bb;
    }
    scene.add(c.object);
    return c;
  }
  const kevin = cast(Kevin.create());
  const neighbour = cast(Neighbour.create());
  const bin = Neighbour.createBin ? cast(Neighbour.createBin()) : null;
  if (bin){ bin.object.position.copy(BIN); bin.update({ t: 0, night: 0 }); }
  const tall = cast(Burglars.createTall()), short = cast(Burglars.createShort());
  const van = cast(Van.createVan(), { vehicle: true });
  const car = cast(PizzaCar.createPizzaCar(), { vehicle: true });
  // the pizza car's headlamps light the drive as it comes round
  const heads = [];
  for (const s of [-1, 1]){
    const L = new THREE.SpotLight(new THREE.Color(1, .92, .75), 0, 16, .42, .7, 1);
    L.position.set(s * .55, .66, car.box.max.z);
    L.target.position.set(s * 1.2, -.6, car.box.max.z + 8);
    car.object.add(L, L.target);
    heads.push(L);
  }

  // the two bronze jockeys at the foot of the steps (statues.js); each sits
  // in a pivot on the edge of its plinth that it tips over (story.js)
  const sm = statueMaterials();
  patch(sm.bronze, { rim: true }); patch(sm.stone); patch(sm.snow);
  const statues = STATUES.map(q => {
    const s = createStatue({ arm: q.arm });
    s.object.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    const d = q.fall ? new THREE.Vector2(...q.fall).normalize() : new THREE.Vector2(1, 0);
    const pivot = new THREE.Group();
    pivot.position.set(q.x + d.x * PLINTH, 0, q.z + d.y * PLINTH);
    s.object.position.set(-d.x * PLINTH, 0, -d.y * PLINTH);
    pivot.add(s.object);
    scene.add(pivot);
    return { pivot, axis: new THREE.Vector3(d.y, 0, -d.x) };
  });

  // ---------------------------------------------------------------- sky, lights
  const sky = createSky();
  scene.add(sky.mesh);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, PI);
  const sun = new THREE.DirectionalLight(0xffffff, PI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 26, bottom: -26, near: 1, far: 150 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  sun.target.position.set(-2, 0, 2);
  scene.add(hemi, sun, sun.target);
  const pl = (x, y, z, c, dist, decay = 1) => { const l = new THREE.PointLight(new THREE.Color(...c), 0, dist, decay); l.position.set(x, y, z); scene.add(l); return l; };
  const porchL = pl(0, 2.6, 1.6, [1, .6, .28], 7);
  const lampL = pl(-17.4, 3.3, 10.0, [1, .78, .5], 9);
  const streetL = pl(STREET_LAMP[0], 3.3, STREET_LAMP[1], [1, .74, .45], 9);
  POOLS.forEach((q, i) => U.uPools.value[i].set(...q));
  const pierLs = [pl(-13.4, 1.95, 10.35, [1, .7, .42], 6), pl(8.9, 1.95, 10.35, [1, .7, .42], 6)];
  // the garage's bulb, inside (house.js garageInside): it lights the bike and
  // the boxes and spills out under the door onto the drive
  const garageL = pl(-11.5, 2.1, -5.4, [1, .7, .42], 8);

  // ---------------------------------------------------------------- the light
  const S = { light: 0, colour: 0, cam: null };
  function setLight(N, C, t){
    const k = lightKeys(N);
    const { K2, lOn, kc, ac, hzc } = k;
    sun.color.setRGB(...kc);
    sun.position.set(-2 + k.L[0] * 60, k.L[1] * 60, 2 + k.L[2] * 60);
    // the twigs: lit a little by the snow and the moon so they hold up against
    // the lit town at night
    twigMat.color.setRGB(...[.2, .17, .15].map((b, i) => b * (ac[i] * .9 + kc[i] * .35) + SNOW[i] * kc[i] * .12 + [.004, .006, .02][i] * K2));
    hemi.color.setRGB(...ac); hemi.groundColor.setRGB(...mul(ac, .2));
    // fog from the target's distance on: by day an aerial haze, pale and
    // cool, that pushes the town on the hill back behind the house; at night
    // the dark that swallows it between the lit windows
    const haze = mix3(hzc, SNOW.map((s, i) => s * (kc[i] * .3 + ac[i])), .5);
    const fogC = mix3(haze, mix3(haze, [.86, .9, 1], .35), 1 - K2).map(v => v * (1 - .8 * (1 - C) * K2) * (1 - .45 * K2));
    scene.fog.color.setRGB(...fogC);
    U.uHaze.value.setRGB(...mix3(haze, [.88, .92, 1], .4));
    U.uHazeAmt.value = 1 - sst(.38, .72, N);
    scene.fog.far = .016 + (.026 + .03 * (1 - C) - .016) * K2;
    sky.update(k, t);
    U.uN.value = N; U.uT.value = t;
    U.uSkyTint.value.setRGB(...k.glassTint);
    U.uTownLit.value = sst(.42, .78, N);
    M.lantern.emissive.setRGB(...mul([1, .75, .4], 3 * lOn));
    M.hall.emissive.setRGB(...mul([1, .62, .3], 1.6 * sst(.38, .5, N) + .6 * story0.door));
    M.garageIn.emissive.setRGB(...mul([1, .66, .36], .75 * lOn));
    if (dyn.stained) dyn.stained.emissiveIntensity = .1 + 1.1 * lOn;
    porchL.intensity = 4.5 * lOn;
    lampL.intensity = 7 * lOn;
    streetL.intensity = 7 * lOn * (1 - .55 * (1 - C) * K2);
    // (softer in 1-bit, where the night curve would burn the pools to white
    // and lose the van and the burglars in them)
    U.uPoolCol.value.setRGB(...mul([1, .58, .26], lOn * (.55 + .35 * K2) * (1 - .85 * (1 - C) * K2)));
    // the rim: cool moonlight on the cast's edges after dark, a hint by day
    U.uRim.value.setRGB(...mix3([.05, .05, .06], [.05, .07, .16], K2));
    for (const l of pierLs) l.intensity = 3 * lOn;
    garageL.intensity = 4 * lOn;
    ground.material.specular.setRGB(...mul([.3, .3, .36], .15 + .85 * K2));
    U.uWallWarm.value.setRGB(...mul([1, .55, .25], sst(.42, .62, N) * (.3 + (.14 - .3) * K2)));
    U.uSpill.value.setRGB(...mul([1, .66, .36], lOn * (1 + (.6 - 1) * K2)));
    bm.uniforms.uN.value = N; bm.uniforms.uLOn.value = lOn; bm.uniforms.uT.value = t;
    bm.uniforms.uWin.value = st.pref('winlights') === 'outlined' ? 1 : 0;
    st.post.K2.value = K2; st.post.uC.value = C; st.post.uT.value = t;
    st.post.uSnowC.value.setRGB(...k.snowfall);
    for (const f of ctx.onLight) f(k, N, C, t);
    return k;
  }

  // ---------------------------------------------------------------- the story
  let story0 = story(0, 0);
  function place(c, on, pos, heading, state){
    c.object.visible = on;
    if (!on) return;
    c.object.position.copy(pos);
    c.object.rotation.y = heading;
    c.update(state);
  }
  function setStory(N, t, night, lOn){
    const s = story0 = story(N, t);
    house.door.rotation.y = -1.4 * s.door;
    place(kevin, s.kevin.on, s.kevin.pos, s.kevin.heading, { walk: s.kevin.walk, speed: 1, t, night, props: { bags: s.kevin.bags } });
    place(neighbour, s.neighbour.on, s.neighbour.pos, s.neighbour.heading, { walk: s.neighbour.walk, speed: s.neighbour.walking ? 1 : 0, t, night, props: { shovel: s.neighbour.shovel } });
    if (bin) bin.update({ t, night });
    place(car, s.car.on, s.car.on ? s.car.pos : null, s.car.heading, { lights: 1, wheels: s.car.wheels || 0 });
    car.glow.value = s.car.on ? 1 : 0;
    for (const L of heads) L.intensity = s.car.on ? 14 : 0;
    const vl = lOn * (s.van.park < .999 ? 1 : .4);
    place(van, s.van.on, s.van.pos, s.van.heading, { lights: vl, wheels: s.van.wheels, doors: s.van.doors });
    van.glow.value = vl;
    // the jockey the car knocks over
    statues.forEach((q, i) => q.pivot.quaternion.setFromAxisAngle(q.axis, s.statues[i]));
    // the burglars out of the cab and round to the back of the van
    for (const [c, b] of [[tall, s.marv], [short, s.harry]]) place(c, b.on, b.pos, b.heading, { walk: b.walk, speed: 1, t, night, props: { crouch: b.crouch } });
  }

  // ---------------------------------------------------------------- camera
  const lean = createLean(stage, st.reduce);
  const look = createLook(stage, { reduce: st.reduce, lean, onChange: () => st.invalidate() });
  // the Zoom slider and the + / − keys; and no detail step while anything's
  // dragged
  const zoomUi = createZoomControls(stage, look, { onDrag(on){ lean.sliding = on; } });
  st.busy = () => lean.sliding || look.dragging;
  let focal = 2, rl = 50, shadowBig = false;
  function setCamera(w, h){
    const asp = w / h, tall = sst(.47, .8, asp), wide = sst(.8, 1.78, asp);
    const c = S.cam || {
      ro: mix3(mix3(CAMS.P.ro, CAMS.R.ro, tall), CAMS.W.ro, wide),
      ta: mix3(mix3(CAMS.P.ta, CAMS.R.ta, tall), CAMS.W.ta, wide),
      f: (CAMS.P.f + (CAMS.R.f - CAMS.P.f) * tall) * (1 - wide) + CAMS.W.f * wide,
    };
    focal = c.f;
    const ta = new THREE.Vector3(...c.ta), rv = new THREE.Vector3(...c.ro).sub(ta);
    rl = rv.length();
    // orbit round the target: the drag (look), plus a lean after the pointer
    // or the phone's tilt, smaller when zoomed in so it doesn't swim
    const z = look.zoom;
    const az = Math.atan2(rv.x, rv.z) + look.yaw + lean.x * 3 * PI / 180 / z, el = Math.asin(rv.y / rl) + look.pitch - lean.y * 2 * PI / 180 / z;
    camera.position.set(ta.x + rl * Math.cos(el) * Math.sin(az), ta.y + rl * Math.sin(el), ta.z + rl * Math.cos(el) * Math.cos(az));
    camera.lookAt(ta);
    camera.fov = 2 * Math.atan(.5 / focal) * 180 / PI;
    camera.aspect = asp;
    // zoom: a window of the full frame, so it narrows the view towards the
    // pinch rather than scaling dots
    if (z > 1.001) camera.setViewOffset(w, h, (look.cx - .5 / z) * w, (look.cy - .5 / z) * h, w / z, h / z);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    scene.fog.near = rl;
    sky.place(camera, focal, w, h, look);
    bm.uniforms.uScale.value = h / (2 * Math.tan(camera.fov * PI / 360)) * z;
    // sharper shadows once the zoom is well in
    const big = z > 1.6;
    if (big !== shadowBig){
      shadowBig = big;
      sun.shadow.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024);
      if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
  }
  st.onResize((w, h) => {
    setCamera(w, h);
    // glass: no mipmaps when a window is ten dots or more across (averaged
    // bars turn the glass pale; sampled straight they land as crisp dots);
    // mipmaps on a phone, where straight sampling breaks into a maze
    const f = h >= 300 && w >= 400 ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    for (const g of Object.values(G)) if (g.map.minFilter !== f){ g.map.minFilter = f; g.map.needsUpdate = true; }
  });

  // ---------------------------------------------------------------- frame
  const now = { light: 0, colour: 0 };
  let tFixed = null;
  const t0 = performance.now();
  function render(ms, dt){
    const e = st.reduce || dt === 0 ? 1 : 1 - Math.pow(.002, dt);
    now.light += (S.light - now.light) * e;
    now.colour += (S.colour - now.colour) * e;
    const t = tFixed !== null ? tFixed : st.reduce ? 0 : (ms - t0) / 1000;
    const leaning = lean.step();
    const looking = look.step(dt);
    if (Math.abs(st.zoom - look.zoom) > 1e-3) st.setZoom(look.zoom);
    zoomUi.sync();
    if (leaning || looking || lean.x || lean.y || look.yaw || look.pitch || look.zoom > 1) setCamera(st.w, st.h);
    const k = setLight(now.light, now.colour, t);
    setStory(now.light, t, k.K2, k.lOn);
    st.render(scene, camera);
    return leaning || looking || Math.abs(S.light - now.light) + Math.abs(S.colour - now.colour) > .001;
  }
  const sliders = createSliders(stage, {
    onChange(key, v){ S[key] = v; st.invalidate(); },
    onDrag(on){ lean.sliding = on; },
    words: { light: lightWords, colour: colourWords },
  });
  // the page opens in full colour (Matthew, 29 Nov 2026); 1-bit is a drag away
  sliders.set('colour', 1);
  Object.assign(now, { light: S.light, colour: S.colour });
  // the one-time hint: shown until the first drag or pinch, then never again
  const hint = stage.querySelector('[data-hint]');
  let looked = false;
  try { looked = localStorage.getItem('lights-on:looked') === '1'; } catch (e){}
  if (hint && !looked) setTimeout(() => { if (!look.used) hint.classList.add('is-on'); }, 1200);
  look.onUse = () => {
    if (hint) hint.classList.remove('is-on');
    try { localStorage.setItem('lights-on:looked', '1'); } catch (e){}
  };
  st.size();
  // the shaders compile first (the page script holds the poster until then)
  const ready = st.warm(scene, camera).then(() => st.loop(render));

  const api = { ready, stage, sliders, dot: () => st.px / Math.min(devicePixelRatio || 1, 3) };
  // for the review scripts: set a beat straight away, time one frame
  stage.__lightsOn = {
    api,
    stats: Object.assign(st.stats, { staticTris, bulbs: bulbs.count, homes: town.homes }),
    set(light, colour){
      if (light != null){ sliders.set('light', light); now.light = S.light; }
      if (colour != null){ sliders.set('colour', colour); now.colour = S.colour; }
      st.invalidate();
    },
    time(t){ tFixed = t; st.invalidate(); },
    cam(c){ S.cam = c; setCamera(st.w, st.h); st.invalidate(); },
    get view(){ return { yaw: look.yaw, pitch: look.pitch, zoom: look.zoom, cx: look.cx, cy: look.cy, w: st.w, h: st.h }; },
    look(o){ look.set({ yaw: 0, pitch: 0, zoom: 1, cx: .5, cy: .5, ...o }); st.setZoom(look.zoom); setCamera(st.w, st.h); st.invalidate(); },
    // the auto detail: what it chose; adapt(false) holds it at the first
    // level (screenshots under SwiftShader, which would step it right down)
    detail: () => st.detail(),
    adapt(on){ st.adapt.on = on; st.adapt.reset(); st.size(); },
    frameSync(){ const t = performance.now(); render(t, 0); const gl = st.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t; },
    stop(){ st.stop(); },
  };
  return api;
}
