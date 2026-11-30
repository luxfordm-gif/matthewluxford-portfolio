// Painted row: six painted townhouses in the snow and a little car bringing
// the tree home, in three.js, dithered. Entry point, bundled by
// scripts/build-scenes.mjs to src/assets/playground/painted-row.js; the page
// imports it when the stage nears the screen and calls mount(stage).
//
// The kit (scenes/kit) does the engine: the low-res target and dither pass,
// the sliders, look around and zoom, time of day, the sky and the fairy
// lights. This file builds the row (row.js) and the street (street.js),
// drives the Mini (cast/mini.js) on the clock, and sets the lights for the
// Light value.
import * as THREE from 'three';
import { createStage, createLean } from '../kit/renderer.js';
import { createLook } from '../kit/look.js';
import { createZoomControls } from '../kit/zoom.js';
import { createSliders, colourWords, lightWords } from '../kit/sliders.js';
import { createSky } from '../kit/sky.js';
import { lightKeys, mix3, mul, sst } from '../kit/tod.js';
import { createBulbMaterial, createBulbs } from '../kit/bulbs.js';
import { createBuilder } from '../kit/geo.js';
import { BRICK_U, BRICK_V } from '../kit/tex.js';
import { createMaterials, U, SNOW, patch, RENDER } from './materials.js';
import { buildRow } from './row.js';
import { buildStreet, LAMPS, LANE } from './street.js';
import { createMini } from './cast/mini.js';
import { createOwner, CARRY } from './cast/owner.js';
import { story, PARK_X, CAR_SCALE } from './story.js';
import { walker, SHOP_X, PAVE_Y } from './crowd.js';
import { createShopper, SHOPPERS } from './cast/shoppers.js';
import { createCat } from './cast/cat.js';
import { createCab } from './cast/cab.js';
import { createCouple } from './cast/couple.js';
import { createKids } from './cast/kids.js';
import { createBus } from './cast/bus.js';
import { materials as castMaterials } from '../lights-on/cast/common.js';

const PI = Math.PI;
const KEY = 'painted-row';
// pools of lamp light on the snow: x, z, radius, strength
const POOLS = [[LAMPS[0][0], LAMPS[0][1] + .6, 3.2, 1], [LAMPS[1][0], LAMPS[1][1] + .6, 3.2, 1], [0, 0, 0, 0], [0, 0, 0, 0]];

// cameras for a phone (9:19), 4:5 and 16:9, blended by the stage's shape.
// All straight on and a little above, on a long lens so the row reads flat
// like the illustration: the whole row on 16:9, the middle four houses on a
// phone (drag to see the ends). f is the focal length (1 / tan of half the
// vertical fov).
const CAMS = {
  P: { ro: [0, 12, 58], ta: [0, 8.6, 0], f: 1.6 },
  R: { ro: [0, 11, 58], ta: [0, 6.6, 0], f: 2.0 },
  W: { ro: [0, 9.5, 58], ta: [0, 4.4, 0], f: 3.0 },
};

function hasWebGL2(){
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e){ return false; }
}

export function mount(stage){
  if (!stage) return null;
  if (stage.__scene) return stage.__scene.api;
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
  const ctx = { scene, b: createBuilder(), bf: createBuilder(), M, G, bulbs, twigs: [], chimneys: [], dyn: {}, patch };

  // ---------------------------------------------------------------- build
  buildRow(ctx);
  const street = buildStreet(ctx);
  const uv = new Map([[M.brickOr, [BRICK_U, BRICK_V]], [M.chimney, [BRICK_U, BRICK_V]],
    ...['blue', 'pink', 'yellow', 'sage', 'lilac'].map(k => [M[k], [RENDER, RENDER]])]);
  let staticTris = ctx.b.merge(scene, { uv });
  staticTris += ctx.bf.merge(scene, { uv, shadows: false });
  const twigMat = new THREE.LineBasicMaterial({ color: 0x000000, fog: true });
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ctx.twigs, 3)), twigMat));
  scene.add(bulbs.build());

  // the car, a soft blob under it, and its headlamps lighting the snow
  const car = createMini();
  for (const m of castMaterials.values()) if (m.name.startsWith('cast:mini')) patch(m, { rim: true });
  car.object.traverse(o => { if (o.isMesh && o.material.name === 'cast:miniFir') patch(o.material, { rim: true }); });
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.6).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: blobTex, transparent: true, opacity: .5, depthWrite: false }));
  blob.position.y = .03; blob.renderOrder = 1;
  car.object.add(blob);
  const heads = [];
  for (const s of [-1, 1]){
    const L = new THREE.SpotLight(new THREE.Color(1, .92, .75), 0, 14, .4, .7, 1);
    L.position.set(s * .5, .62, 1.75);
    L.target.position.set(s * 1.1, -.5, 9);
    car.object.add(L, L.target);
    heads.push(L);
  }
  // a touch over life size, like the Reel's, so it holds its own by the row
  car.object.scale.setScalar(CAR_SCALE);
  car.object.rotation.y = PI / 2;
  car.object.position.set(PARK_X, 0, LANE);
  scene.add(car.object);
  // the tree's place on the roof, to put it back when the slider goes back
  const treeG = car.object.userData.tree, treeHome = treeG ? { parent: treeG.parent, pos: treeG.position.clone(), quat: treeG.quaternion.clone() } : null;

  // the owner, a touch over life size like Home Alone's cast, with a blob
  const FIG = 1.1;
  const owner = createOwner();
  owner.object.scale.setScalar(FIG);
  for (const m of castMaterials.values()) if (m.name.startsWith('cast:own') || m.name === 'cast:skin') patch(m, { rim: true });
  owner.object.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const oblob = new THREE.Mesh(new THREE.PlaneGeometry(.9, .7).rotateX(-PI / 2), blob.material);
  oblob.position.y = .03; oblob.renderOrder = 1;
  owner.object.add(oblob);
  scene.add(owner.object);

  // the day's walkers (crowd.js): each a figure and its loop on the clock
  const shadowed = o => { o.traverse(m => { if (m.isMesh) m.castShadow = true; }); return o; };
  const footBlob = (o, w = .9, d = .7) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), blob.material);
    b.position.y = .03; b.renderOrder = 1; o.add(b);
  };
  const walkers = [];
  const addWalker = (fig, w, scale = FIG) => {
    fig.object.scale.setScalar(scale);
    shadowed(fig.object); footBlob(fig.object);
    fig.object.visible = false;
    scene.add(fig.object);
    walkers.push({ fig, w: walker(w) });
  };
  const [shopL, shopM, shopR] = SHOP_X;
  const plan = [
    { dir: 1, z: 1.6, speed: 1.05, offset: 0, stops: [{ x: shopM, dur: 5 }], seed: 1 },
    { dir: -1, z: 2.1, speed: 1.2, offset: 14, seed: 2 },
    { dir: 1, z: 1.65, speed: .8, offset: 31, stops: [{ x: shopR, dur: 6 }], seed: 3 },
    { dir: -1, z: 2.05, speed: .75, offset: 7, stops: [{ x: shopL, dur: 4 }], seed: 4 },
    { dir: -1, z: 2.15, speed: 1.1, offset: 40, seed: 5 },
  ];
  for (let i = 0; i < SHOPPERS; i++) addWalker(createShopper(i), plan[i]);
  // the couple and their retriever, strolling, hand in hand
  addWalker(createCouple(), { dir: 1, z: 1.55, speed: .85, offset: 18, seed: 6, gap: 10 });
  // the kids' snowball fight, in the snowy verge across the road (in the
  // foreground, clear of the walkers), from mid-morning to the afternoon
  const kids = createKids();
  kids.object.scale.setScalar(FIG);
  shadowed(kids.object);
  kids.object.position.set(-6.5, 0, 12.6);
  kids.object.visible = false;
  scene.add(kids.object);

  // the cat, late at night, and a glint in its eyes
  const cat = createCat();
  cat.object.scale.setScalar(1.5);
  shadowed(cat.object);
  cat.object.visible = false;
  scene.add(cat.object);
  // the roof rack's height, for the cat to land on (the tree out of the way)
  const roofY = (() => {
    const was = treeG ? treeG.visible : false;
    if (treeG) treeG.visible = false;
    car.object.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(PARK_X - .15, 10, LANE + .1), new THREE.Vector3(0, -1, 0));
    const hits = ray.intersectObjects(car.object.children.filter(o => o !== treeG && !o.isPoints), true);
    if (treeG) treeG.visible = was;
    return hits.length ? hits[0].point.y : 1.7;
  })();

  // passing traffic on the clock (both on a 45 s round, out of step): the
  // bus in the kerb-side lane by day, heading right, so it passes behind
  // anything in the outer lane rather than hiding the row (and is gone
  // before the Mini parks there); the cab in the outer lane, heading left,
  // at any hour, its sign lit after dark
  const OUT_LANE = 8.0, ROUND = 45, RUN_X = 42;
  const traffic = [
    { v: createBus(), speed: 6, offset: 0, when: N => N > .03 && N < .5, lane: () => LANE, dir: () => 1 },
    { v: createCab(), speed: 8.5, offset: 22, when: () => true, lane: () => OUT_LANE, dir: () => -1 },
  ];
  for (const tr of traffic){
    shadowed(tr.v.object);
    const bb = new THREE.Box3().setFromObject(tr.v.object), sz = bb.getSize(new THREE.Vector3());
    footBlob(tr.v.object, sz.x * 1.3, sz.z * 1.2);
    tr.v.object.visible = false;
    scene.add(tr.v.object);
  }
  function setTraffic(N, t, lOn){
    for (const tr of traffic){
      const u = (((t + tr.offset) % ROUND) + ROUND) % ROUND, d = u * tr.speed, dir = tr.dir(N);
      const on = tr.when(N) && d < 2 * RUN_X;
      tr.v.object.visible = on;
      if (!on) continue;
      tr.v.object.position.set(dir * (-RUN_X + d), 0, tr.lane(N));
      tr.v.object.rotation.y = dir * PI / 2;
      tr.v.update({ lights: Math.max(lOn, .15), wheels: d });
    }
  }

  // every cast material gets the warm spill, the pools and a faint rim
  for (const m of castMaterials.values()) patch(m, { rim: true });

  // ---------------------------------------------------------------- sky, lights
  const sky = createSky();
  scene.add(sky.mesh);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, PI);
  const sun = new THREE.DirectionalLight(0xffffff, PI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 150 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  sun.target.position.set(0, 0, 2);
  scene.add(hemi, sun, sun.target);
  const pl = (x, y, z, c, dist, decay = 1) => { const l = new THREE.PointLight(new THREE.Color(...c), 0, dist, decay); l.position.set(x, y, z); scene.add(l); return l; };
  const lampLs = LAMPS.map(([x, z]) => pl(x, 3.85, z + .1, [1, .78, .5], 9));
  POOLS.forEach((q, i) => U.uPools.value[i].set(...q));

  // ---------------------------------------------------------------- the light
  const S = { light: 0, colour: 0, cam: null };
  function setLight(N, C, t){
    const k = lightKeys(N);
    const { K2, lOn, kc, ac, hzc } = k;
    sun.color.setRGB(...kc);
    // the sun from the front: the Reel's row is lit full on
    sun.position.set(k.L[0] * 60, k.L[1] * 60, 20 + Math.abs(k.L[2]) * 50);
    twigMat.color.setRGB(...[.2, .17, .15].map((b, i) => b * (ac[i] * .9 + kc[i] * .35) + SNOW[i] * kc[i] * .12 + [.004, .006, .02][i] * K2));
    hemi.color.setRGB(...ac); hemi.groundColor.setRGB(...mul(ac, .25));
    const haze = mix3(hzc, SNOW.map((s, i) => s * (kc[i] * .3 + ac[i])), .5);
    const fogC = mix3(haze, mix3(haze, [.86, .9, 1], .35), 1 - K2).map(v => v * (1 - .8 * (1 - C) * K2) * (1 - .45 * K2));
    scene.fog.color.setRGB(...fogC);
    scene.fog.far = .006 + .012 * K2;
    sky.update(k, t);
    U.uN.value = N; U.uT.value = t;
    U.uSkyTint.value.setRGB(...k.glassTint);
    M.lantern.emissive.setRGB(...mul([1, .75, .4], 3 * lOn));
    // the clock tower: its faces lit and the stone floodlit after dark
    M.clockFace.emissive.setRGB(...mul([1, .86, .55], 1.25 * lOn));
    for (const l of lampLs) l.intensity = 7 * lOn * (1 - .55 * (1 - C) * K2);
    U.uPoolCol.value.setRGB(...mul([1, .6, .28], lOn * (.55 + .35 * K2) * (1 - .85 * (1 - C) * K2)));
    U.uRim.value.setRGB(...mix3([.05, .05, .06], [.05, .07, .16], K2));
    // the lit windows' glow on the snow in front, once the rooms are on
    U.uSpill.value.setRGB(...mul([1, .62, .32], sst(.45, .7, N) * (.5 + .35 * K2) * (1 - .7 * (1 - C) * K2)));
    bm.uniforms.uN.value = N; bm.uniforms.uLOn.value = lOn; bm.uniforms.uT.value = t;
    bm.uniforms.uWin.value = 0;
    st.post.K2.value = K2; st.post.uC.value = C; st.post.uT.value = t;
    st.post.uSnowC.value.setRGB(...k.snowfall);
    return k;
  }

  // ---------------------------------------------------------------- the story
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _roofM = new THREE.Matrix4(), _carryM = new THREE.Matrix4();
  function setStory(N, t, lOn){
    const s = story(N, t, roofY), ud = car.object.userData;
    car.object.visible = s.car.on;
    car.object.position.x = s.car.x;
    car.update({ lights: Math.max(s.car.lights * Math.max(lOn, .6), 0), wheels: s.car.x / CAR_SCALE, doors: { driver: s.car.driver } });
    for (const h of heads) h.intensity = 12 * s.car.lights * Math.max(lOn, .6);
    if (ud.ropes) ud.ropes.visible = s.ropes;
    owner.object.visible = s.owner.on;
    if (s.owner.on){
      owner.object.position.copy(s.owner.pos);
      owner.object.rotation.y = s.owner.heading;
      owner.update({ walk: s.owner.walk, speed: 1, t, props: s.owner.props });
    }
    // the tree: on the roof, lifted across to the owner's shoulder, carried,
    // then inside (and up in the window, below)
    if (treeG){
      if (s.tree === 'roof' || s.tree === 'gone'){
        if (treeG.parent !== treeHome.parent) treeHome.parent.add(treeG);
        treeG.position.copy(treeHome.pos); treeG.quaternion.copy(treeHome.quat); treeG.scale.setScalar(1);
        treeG.visible = s.tree === 'roof';
      } else {
        if (treeG.parent !== scene) scene.add(treeG);
        treeG.visible = true;
        car.object.updateMatrixWorld();
        _roofM.copy(treeHome.parent.matrixWorld).multiply(_m.compose(treeHome.pos, treeHome.quat, _s.set(1, 1, 1)));
        owner.object.updateMatrixWorld();
        _carryM.copy(owner.object.matrixWorld).multiply(_m.compose(CARRY.pos, _q.setFromAxisAngle(_p.set(1, 0, 0), CARRY.pitch), _s.set(1, 1, 1).divideScalar(FIG).multiplyScalar(CAR_SCALE)));
        const k = s.tree === 'lift' ? s.treeLift : 1;
        const a = new THREE.Vector3(), b = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), sa = new THREE.Vector3(), sb = new THREE.Vector3();
        _roofM.decompose(a, qa, sa); _carryM.decompose(b, qb, sb);
        // up and over: an arc as it comes off the roof
        treeG.position.copy(a.lerp(b, k)).add(_p.set(0, .5 * Math.sin(k * PI), 0));
        treeG.quaternion.copy(qa.slerp(qb, k));
        treeG.scale.copy(sa.lerp(sb, k));
      }
    }
    if (ctx.dyn.frontDoor) ctx.dyn.frontDoor.rotation.y = 1.35 * s.front;
    // the day's walkers
    for (const { fig, w } of walkers){
      const a = w.at(N, t);
      fig.object.visible = a.on;
      if (!a.on) continue;
      fig.object.position.set(a.x, PAVE_Y, a.z);
      fig.object.rotation.y = a.heading;
      fig.update({ walk: a.walk, speed: w.speed, t, props: {} });
    }
    kids.object.visible = N > .05 && N < .44;
    if (kids.object.visible) kids.update({ t });
    // the cat
    cat.object.visible = s.cat.on;
    if (s.cat.on){
      cat.object.position.copy(s.cat.pos);
      cat.object.rotation.y = s.cat.heading;
      cat.update({ walk: s.cat.walk, t, night: 1, props: s.cat.props });
    }
    M.hall.emissive.setRGB(...mul([1, .62, .3], .2 + 1.4 * s.hall));
    U.uTreeIn.value = s.treeIn;
    return s;
  }

  // ---------------------------------------------------------------- camera
  const lean = createLean(stage, st.reduce);
  const look = createLook(stage, { reduce: st.reduce, lean, onChange: () => st.invalidate() });
  const zoomUi = createZoomControls(stage, look, { onDrag(on){ lean.sliding = on; } });
  st.busy = () => lean.sliding || look.dragging;
  let shadowBig = false;
  function setCamera(w, h){
    const asp = w / h, tall = sst(.47, .8, asp), wide = sst(.8, 1.78, asp);
    const c = S.cam || {
      ro: mix3(mix3(CAMS.P.ro, CAMS.R.ro, tall), CAMS.W.ro, wide),
      ta: mix3(mix3(CAMS.P.ta, CAMS.R.ta, tall), CAMS.W.ta, wide),
      f: (CAMS.P.f + (CAMS.R.f - CAMS.P.f) * tall) * (1 - wide) + CAMS.W.f * wide,
    };
    const ta = new THREE.Vector3(...c.ta), rv = new THREE.Vector3(...c.ro).sub(ta);
    const rl = rv.length();
    const z = look.zoom;
    const az = Math.atan2(rv.x, rv.z) + look.yaw + lean.x * 3 * PI / 180 / z, el = Math.asin(rv.y / rl) + look.pitch - lean.y * 2 * PI / 180 / z;
    camera.position.set(ta.x + rl * Math.cos(el) * Math.sin(az), ta.y + rl * Math.sin(el), ta.z + rl * Math.cos(el) * Math.cos(az));
    camera.lookAt(ta);
    camera.fov = 2 * Math.atan(.5 / c.f) * 180 / PI;
    camera.aspect = asp;
    if (z > 1.001) camera.setViewOffset(w, h, (look.cx - .5 / z) * w, (look.cy - .5 / z) * h, w / z, h / z);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    scene.fog.near = rl + 6;
    sky.place(camera, c.f, w, h, look);
    bm.uniforms.uScale.value = h / (2 * Math.tan(camera.fov * PI / 360)) * z;
    const big = z > 1.6;
    if (big !== shadowBig){
      shadowBig = big;
      sun.shadow.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024);
      if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
  }
  st.onResize((w, h) => {
    setCamera(w, h);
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
    setStory(now.light, t, k.lOn);
    setTraffic(now.light, t, k.lOn);
    st.render(scene, camera);
    return leaning || looking || Math.abs(S.light - now.light) + Math.abs(S.colour - now.colour) > .001;
  }
  const sliders = createSliders(stage, {
    onChange(key, v){ S[key] = v; st.invalidate(); },
    onDrag(on){ lean.sliding = on; },
    words: { light: lightWords, colour: colourWords },
  });
  sliders.set('colour', 1);
  Object.assign(now, { light: S.light, colour: S.colour });
  const hint = stage.querySelector('[data-hint]');
  let looked = false;
  try { looked = localStorage.getItem(KEY + ':looked') === '1'; } catch (e){}
  if (hint && !looked) setTimeout(() => { if (!look.used) hint.classList.add('is-on'); }, 1200);
  look.onUse = () => {
    if (hint) hint.classList.remove('is-on');
    try { localStorage.setItem(KEY + ':looked', '1'); } catch (e){}
  };
  st.size();
  // the shaders compile first (the page script holds the poster until then)
  const ready = st.warm(scene, camera).then(() => st.loop(render));

  const api = { ready, stage, sliders, dot: () => st.px / Math.min(devicePixelRatio || 1, 3) };
  // for the review scripts (the same hooks as Home Alone's __lightsOn)
  stage.__scene = stage.__lightsOn = {
    api,
    stats: Object.assign(st.stats, { staticTris, bulbs: bulbs.count }),
    set(light, colour){
      if (light != null){ sliders.set('light', light); now.light = S.light; }
      if (colour != null){ sliders.set('colour', colour); now.colour = S.colour; }
      st.invalidate();
    },
    time(t){ tFixed = t; st.invalidate(); },
    cam(c){ S.cam = c; setCamera(st.w, st.h); st.invalidate(); },
    get view(){ return { yaw: look.yaw, pitch: look.pitch, zoom: look.zoom, cx: look.cx, cy: look.cy, w: st.w, h: st.h }; },
    look(o){ look.set({ yaw: 0, pitch: 0, zoom: 1, cx: .5, cy: .5, ...o }); st.setZoom(look.zoom); setCamera(st.w, st.h); st.invalidate(); },
    detail: () => st.detail(),
    adapt(on){ st.adapt.on = on; st.adapt.reset(); st.size(); },
    frameSync(){ const t = performance.now(); render(t, 0); const gl = st.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t; },
    stop(){ st.stop(); },
  };
  return api;
}
