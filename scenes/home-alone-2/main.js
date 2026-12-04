// Home Alone 2: one New York block at Christmas, dawn to night, in three.js,
// dithered. Entry point, bundled by scripts/build-scenes.mjs to
// src/assets/playground/home-alone-2.js; the page imports it when the stage
// nears the screen and calls mount(stage).
//
// The plan: docs/playground/home-alone-2/README.md. Unlike Home Alone and
// London, the Light slider runs the story and the camera with it: one angle
// all day, wide on each place and close on the action (shots.js). This is the
// blocking build (playbook steps 2-4): the block in plain shapes (block.js)
// and the story with stand-ins (story.js), for the cameras to be signed off.
//
// The kit (scenes/kit) does the engine: the low-res target and dither pass,
// the sliders, look around and zoom, time of day and the sky.
import * as THREE from 'three';
import { createStage, createLean } from '../kit/renderer.js';
import { createLook } from '../kit/look.js';
import { createZoomControls } from '../kit/zoom.js';
import { createSliders, colourWords, lightWords } from '../kit/sliders.js';
import { createSky } from '../kit/sky.js';
import { lightKeys, mix3, mul, sst } from '../kit/tod.js';
import { createBuilder } from '../kit/geo.js';
import { createMaterials, buildBlock } from './block.js';
import { buildPlaza } from './plaza.js';
import { buildToyShop } from './toyshop.js';
import { buildBrownstones } from './brownstones.js';
import { createStory, END, lightAt } from './story.js';
import { shotAt, F, DIR } from './shots.js';

const PI = Math.PI;
const KEY = 'home-alone-2';
const SNOW = [.84, .87, .93];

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
  scene.fog = new THREE.Fog(0x000000, 200, .002);
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 2, 2500);
  const M = createMaterials();
  const ctx = { scene, b: createBuilder(), M };

  // ---------------------------------------------------------------- build
  const block = buildBlock(ctx);
  const plaza = buildPlaza(ctx, { turrets: true });   // the round corner turrets (Matthew, 1 Dec)
  const toy = buildToyShop(ctx);
  const brown = buildBrownstones(ctx);
  const staticTris = ctx.b.merge(scene);
  const story = createStory(scene);

  // ---------------------------------------------------------------- sky, lights
  const sky = createSky();
  scene.add(sky.mesh);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, PI);
  const sun = new THREE.DirectionalLight(0xffffff, PI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -.0005; sun.shadow.normalBias = .08;
  scene.add(hemi, sun, sun.target);

  // ---------------------------------------------------------------- the light
  const S = { light: 0, colour: 0, cam: null };
  const WARM = [1, .7, .38];
  function setLight(N, C, t, s){
    const k = lightKeys(N);
    const { K2, lOn, kc, ac, hzc } = k;
    sun.color.setRGB(...kc);
    hemi.color.setRGB(...ac); hemi.groundColor.setRGB(...mul(ac, .25));
    // the kit's night is lit by the scene's own lamps and windows; until the
    // park has its lamp pools, a little more sky so the night beats read
    hemi.intensity = PI * (1 + 3.5 * K2);
    const haze = mix3(hzc, SNOW.map((v, i) => v * (kc[i] * .3 + ac[i])), .5);
    const fogC = mix3(haze, mix3(haze, [.86, .9, 1], .35), 1 - K2).map(v => v * (1 - .8 * (1 - C) * K2) * (1 - .45 * K2));
    scene.fog.color.setRGB(...fogC);
    scene.fog.far = .0012 + .0024 * K2;
    sky.update(k, t);
    // the windows: four lots on one after another through the evening, the
    // last two still on at dawn
    M.lit.forEach((m, i) => {
      const eve = sst(.46 + .05 * i, .5 + .05 * i, N), dawn = i < 2 ? 1 - sst(.008 + .012 * i, .02 + .012 * i, N) : 0;
      m.emissive.setRGB(...mul(WARM, 1.1 * Math.max(eve, dawn)));
    });
    // the toy shop: open and lit by day, shut at sunset, the alarm flashing red
    toy.update({ open: s.shopOpen, alarm: s.alarm ? 1 : 0, lOn });
    // the brownstones: fairy lights, the work light, the barriers' lamps
    brown.update({ lOn, N, t });
    // our brownstone: room by room as the burglars go through, the torch
    // window flaring orange
    M.ours.forEach((mt, i) => mt.emissive.setRGB(...mix3(mul(WARM, 1.2 * s.ours[i]), [2.4, .9, .2], i === 7 ? s.torch : 0)));
    M.lamp.color.setRGB(...mix3([.3, .3, .3], [1.6, 1.2, .75], lOn));
    plaza.update(lOn);
    st.post.K2.value = K2; st.post.uC.value = C; st.post.uT.value = t;
    st.post.uSnowC.value.setRGB(...k.snowfall);
    return k;
  }

  // ---------------------------------------------------------------- camera
  const lean = createLean(stage, st.reduce);
  const look = createLook(stage, { reduce: st.reduce, lean, onChange: () => st.invalidate() });
  const zoomUi = createZoomControls(stage, look, { onDrag(on){ lean.sliding = on; } });
  st.busy = () => lean.sliding || look.dragging;
  const shot = { ta: new THREE.Vector3(), dist: 100, w: 100 };
  function setCamera(w, h){
    const asp = w / h;
    const ta = S.cam ? new THREE.Vector3(...S.cam.ta) : shot.ta;
    const rl = S.cam ? S.cam.dist : shot.dist;
    const z = look.zoom;
    const az = Math.atan2(DIR.x, DIR.z) + look.yaw + lean.x * 3 * PI / 180 / z, el = Math.asin(DIR.y) + look.pitch - lean.y * 2 * PI / 180 / z;
    camera.position.set(ta.x + rl * Math.cos(el) * Math.sin(az), ta.y + rl * Math.sin(el), ta.z + rl * Math.cos(el) * Math.cos(az));
    camera.lookAt(ta);
    camera.fov = 2 * Math.atan(.5 / F) * 180 / PI;
    camera.aspect = asp;
    if (z > 1.001) camera.setViewOffset(w, h, (look.cx - .5 / z) * w, (look.cy - .5 / z) * h, w / z, h / z);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    scene.fog.near = rl + 30;
    sky.place(camera, F, w, h, look);
    // the sun's shadow follows the shot, sized to what's in frame
    const r = Math.max(30, shot.w * .75 / Math.min(z, 2));
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 900 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(ta).setY(0);
  }
  st.onResize((w, h) => setCamera(w, h));

  // ---------------------------------------------------------------- frame
  const now = { light: 0, colour: 0 };
  let tFixed = null;
  const t0 = performance.now();
  function render(ms, dt){
    const e = st.reduce || dt === 0 ? 1 : 1 - Math.pow(.002, dt);
    now.light += (S.light - now.light) * e;
    now.colour += (S.colour - now.colour) * e;
    const t = tFixed !== null ? tFixed : st.reduce ? 0 : (ms - t0) / 1000;
    const sec = now.light * END, N = lightAt(sec);
    const s = story.update(sec, t, lightKeys(N).lOn);
    Object.assign(shot, shotAt(sec, st.w / st.h, s.kevinAt));
    const leaning = lean.step();
    const looking = look.step(dt);
    if (Math.abs(st.zoom - look.zoom) > 1e-3) st.setZoom(look.zoom);
    zoomUi.sync();
    setCamera(st.w, st.h);
    const k = setLight(N, now.colour, t, s);
    // the sun from the front left in the morning, round to the right to set
    sun.position.copy(sun.target.position).add(new THREE.Vector3(k.L[0] * 300, Math.max(k.L[1], .12) * 300, 120 + Math.abs(k.L[2]) * 200));
    for (const v of story.vehicles) v.userData.lamp.material.color.setRGB(...mix3([.5, .5, .5], [1.4, 1.25, .9], Math.max(k.lOn, .2)));
    st.render(scene, camera);
    return leaning || looking || Math.abs(S.light - now.light) + Math.abs(S.colour - now.colour) > .001;
  }
  const sliders = createSliders(stage, {
    onChange(key, v){ S[key] = v; st.invalidate(); },
    onDrag(on){ lean.sliding = on; },
    // the readout says the time of day, not how far along the story is
    words: { light: v => lightWords(lightAt(v * END)), colour: colourWords },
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
  const ready = st.warm(scene, camera).then(() => st.loop(render));

  const api = { ready, stage, sliders, dot: () => st.px / Math.min(devicePixelRatio || 1, 3) };
  // for the review scripts (the same hooks as the other scenes)
  stage.__scene = stage.__lightsOn = {
    api,
    stats: Object.assign(st.stats, { staticTris }),
    // light is the slider (0..1); story(sec) sets it by the story's seconds
    set(light, colour){
      if (light != null){ sliders.set('light', light); now.light = S.light; }
      if (colour != null){ sliders.set('colour', colour); now.colour = S.colour; }
      st.invalidate();
    },
    story(sec){ this.set(sec / END); },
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
