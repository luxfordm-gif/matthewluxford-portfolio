// Cargo Run: draws the run, reads the thumb, and drives the HUD in the page.
import * as THREE from 'three';
import { createSim, centre, ground, deckY, SECTIONS, BRIDGE, LAKE, CRATES, FINISH } from './sim.js';
import { buildWorld, SKY, SUN, time, mirror } from './world.js';
import { createPost } from './post.js';
import { glow, sprayAtlas } from './textures.js';
import { createJeep } from './jeep.js';
import { createAudio } from './audio.js';
import { loadAssets } from './assets.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const REASONS = { tipped: 'Over she goes.', fell: 'The bridge wins that one.', flooded: 'Engine flooded.' };

export async function mount(stage, { close: shut }) {
  const assets = await loadAssets();
  if (!stage.isConnected) return null;
  // every listener on the window comes off again when the pop-up closes
  const off = new AbortController(), until = { signal: off.signal };
  const canvas = stage.querySelector('canvas');
  const $ = (n) => stage.querySelector(`[data-cg="${n}"]`);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const post = createPost(renderer);
  const mirrorRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  mirror.map.value = mirrorRT.texture;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY, 17, 100);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 260);
  camera.layers.enable(1);
  const mirrorCam = new THREE.PerspectiveCamera();
  scene.add(new THREE.HemisphereLight(0xdcecd0, 0x5a4020, 1.25));
  const rim = new THREE.DirectionalLight(0xffe6a8, 1.0);
  rim.position.copy(SUN);
  scene.add(rim);
  const sun = new THREE.DirectionalLight(0xffdcab, 2.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  sun.shadow.bias = -0.002;
  scene.add(sun, sun.target);

  const world = buildWorld(scene, assets);
  // what wet paint and mud reflect: warm sky over dark jungle
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; void main(){
        float trees = smoothstep(.45, .1, vD.y + .12 * sin(vD.x * 19.) * sin(vD.z * 17.));
        vec3 c = mix(mix(vec3(.9,.82,.55), vec3(.35,.55,.75), smoothstep(.2, .9, vD.y)), vec3(.05,.1,.025), trees);
        c = mix(c, vec3(.11,.07,.035), smoothstep(0., -.25, vD.y));
        gl_FragColor = vec4(c, 1.);
      }`,
    })));
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.02).texture;
    scene.environmentIntensity = 0.45;
    pm.dispose();
  }
  // mist hanging between the trees
  const soft = glow();
  const mists = Array.from({ length: 70 }, (_, i) => {
    const s = 10 + i * 5.1, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xfff0c4, transparent: true, opacity: 0.045, depthWrite: false }));
    m.position.set(centre(s) + (i % 2 ? 1 : -1) * (3 + (i % 5) * 1.6), 0.8 + (i % 3) * 0.7, -s);
    m.scale.set(11, 4.5, 1);
    scene.add(m);
    return m;
  });
  // where water lies, for the mirror: from, to, height
  const WATERS = [[LAKE.from - 8, LAKE.to + 6, LAKE.level], [312, 362, 0.07], ...world.puddleSpots.map(([s, y]) => [s - 22, s + 3, y])];
  const jeep = createJeep(assets);
  scene.add(jeep.root);
  const audio = createAudio();
  let sim = createSim();
  let playing = false, raf = 0, last = 0, visible = true, shown = null, photoUrl = null;

  // ---------------------------------------------------------------- particles
  const N = 320;
  const parts = Array.from({ length: N }, () => ({ life: 0, v: new THREE.Vector3() }));
  const pPos = new Float32Array(N * 3).fill(-999), pCol = new Float32Array(N * 3), pSize = new Float32Array(N), pKind = new Float32Array(N), pRot = new Float32Array(N);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute('kind', new THREE.BufferAttribute(pKind, 1));
  pGeo.setAttribute('rot', new THREE.BufferAttribute(pRot, 1));
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uH: { value: 800 }, uAtlas: { value: sprayAtlas() } },
    vertexShader: `attribute float size; attribute vec3 color; attribute float kind; attribute float rot; uniform float uH; varying vec3 vC; varying float vK; varying float vR;
      void main(){ vC = color; vK = kind; vR = rot; vec4 m = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * m; gl_PointSize = size * uH / -m.z; }`,
    fragmentShader: `uniform sampler2D uAtlas; varying vec3 vC; varying float vK; varying float vR;
      void main(){
        vec2 p = gl_PointCoord - .5;
        p = mat2(cos(vR), sin(vR), -sin(vR), cos(vR)) * p;
        if (abs(p.x) > .5 || abs(p.y) > .5) discard;
        vec2 cell = vec2(mod(vK, 2.), 1. - floor(vK / 2.));
        vec4 t = texture2D(uAtlas, (vec2(p.x, -p.y) + .5 + cell) * .5);
        float alpha = t.a * (vK > 2.5 ? .28 : .95);
        if (alpha < .03) discard;
        gl_FragColor = vec4(vC * (vK < 1.5 ? .45 + t.r * .75 : 1.), alpha);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  scene.add(points);
  let nextP = 0;
  const tmpC = new THREE.Color();
  function spray(x, y, z, color, n, spread, up, size, kind = 0) {
    tmpC.set(color);
    for (let i = 0; i < n; i++) {
      const k = nextP++ % N, p = parts[k];
      p.life = 0.5 + Math.random() * 0.5;
      p.v.set((Math.random() - 0.5) * spread, up * (0.4 + Math.random()), (Math.random() - 0.3) * spread);
      pPos.set([x + (Math.random() - 0.5) * 0.3, y, z], k * 3);
      pCol.set([tmpC.r, tmpC.g, tmpC.b], k * 3);
      // many crumbs, a few big lumps
      pSize[k] = size * (kind === 0 ? 0.7 + Math.random() ** 3 * 3.2 : 1.6 + Math.random() * 1.8);
      pKind[k] = kind === 0 ? (Math.random() < 0.5 ? 0 : 1) : kind;
      pRot[k] = kind === 2 ? -p.v.x * 0.25 : Math.random() * 6.28;
    }
  }

  // --------------------------------------------------------------- loose things
  const loose = [];
  function throwOut(obj, vx, vy, vz) {
    const c = obj.clone();
    obj.getWorldPosition(c.position);
    obj.getWorldQuaternion(c.quaternion);
    obj.visible = false;
    scene.add(c);
    loose.push({ c, v: new THREE.Vector3(vx, vy, vz), spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 4 - 2, Math.random() * 6 - 3), age: 0, obj });
  }
  function clearLoose() {
    for (const l of loose) scene.remove(l.c);
    loose.length = 0;
    jeep.crates.forEach((c, i) => (c.visible = i < sim.state.crates));
    jeep.driver.hat.visible = true;
  }

  // ---------------------------------------------------------------------- HUD
  const pips = $('crates'), load = $('load');
  pips.innerHTML = load.innerHTML = '<i></i>'.repeat(CRATES);
  // the route: a length of bar for each stage, as long as the stage is
  const STAGES = SECTIONS.slice(0, -1);
  const legs = [...$('route').querySelectorAll('span')];
  const ends = STAGES.map((s, i) => [s.from, i === STAGES.length - 1 ? FINISH : STAGES[i + 1].from]);
  legs.forEach((leg, i) => (leg.style.flex = `${ends[i][1] - ends[i][0]} 1 0`));
  let runTime = 0;
  let bannerT = 0, toastT = 0;
  function banner(i) {
    const s = SECTIONS[i];
    // the falls are the run-in to the flag, not a stage of their own
    $('banner').innerHTML = `<small>${i < STAGES.length ? `Stage ${i + 1} of ${STAGES.length}` : 'Last stretch'}</small><b>${s.name}</b><span>${s.tip}</span>`;
    $('banner').classList.add('is-on');
    bannerT = 3.4;
  }
  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('is-on');
    toastT = 1.8;
  }
  let hud = '';
  function drawHud() {
    const st = sim.state;
    const meter = st.flood > 0.02 ? ['Flooding', st.flood] : st.sink > 0.15 ? ['Sinking', st.sink] : st.linger > 0.6 ? ['Planks going', st.linger / 3] : [st.crates === 1 ? '1 crate aboard' : `${st.crates} crates aboard`, Math.min(1, st.strain)];
    const key = `${st.crates}|${meter[0]}|${meter[1].toFixed(2)}|${st.stuck}|${(st.s / FINISH).toFixed(3)}`;
    if (key === hud) return;
    hud = key;
    [...pips.children].forEach((p, i) => p.classList.toggle('is-gone', i >= st.crates));
    pips.setAttribute('aria-label', `${st.crates} of ${CRATES} crates`);
    $('meterName').textContent = meter[0];
    $('meterFill').style.transform = `scaleX(${meter[1]})`;
    $('meter').classList.toggle('is-hot', meter[1] > 0.6);
    $('winch').hidden = !(st.stuck && !st.winch && !st.dead && !st.done);
    let at = 0;
    legs.forEach((leg, i) => {
      const k = clamp((st.s - ends[i][0]) / (ends[i][1] - ends[i][0]), 0, 1);
      leg.style.backgroundSize = `${k * 100}% 100%`;
      if (k > 0) at = leg.offsetLeft + leg.offsetWidth * k;
    });
    $('dot').style.transform = `translateX(${at}px)`;
  }

  function handle(e) {
    const st = sim.state;
    const { x, s } = st;
    if (e.type === 'splash') { audio.play('splash', e.power); spray(x, 0.1, -s, 0xbfe0d8, 34, 6, 3.4 * e.power + 1, 0.15, 2); }
    else if (e.type === 'crate') {
      const c = jeep.crates[st.crates];
      if (c) throwOut(c, Math.random() * 3 - 1.5, 3.2, 1.5 - st.v * 0.2);
      audio.play('crate');
      toast(st.crates ? `Crate overboard. ${st.crates} left.` : 'That was the last crate.');
      navigator.vibrate?.(70);
    } else if (e.type === 'thud') audio.play('thud');
    else if (e.type === 'creak') audio.play('creak', e.bad);
    else if (e.type === 'winch') audio.play('winch');
    else if (e.type === 'dead') { audio.play(e.reason); toast(REASONS[e.reason]); navigator.vibrate?.(200); }
    else if (e.type === 'restart') { clearText(); clearLoose(); resetPlanks(); snap = true; }
    else if (e.type === 'section') { banner(e.index); audio.play('section'); }
    else if (e.type === 'finish') {
      audio.play('finish');
      finishT = 1.6;
      runTime = st.t;
      try {
        previousBest = +localStorage.getItem('cargo-run:best') || 0;
        localStorage.setItem('cargo-run:best', Math.max(previousBest, st.crates));
      } catch (err) { /* private mode */ }
    }
  }

  function clearText() {
    bannerT = toastT = 0;
    $('banner').classList.remove('is-on');
    $('toast').classList.remove('is-on');
  }
  function resetPlanks() {
    for (const p of world.planks) { p.position.y = p.userData.y; p.rotation.z = 0; p.userData.v = 0; }
  }

  // ------------------------------------------------------------------- camera
  const camPos = new THREE.Vector3(), camAt = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantAt = new THREE.Vector3();
  let snap = true;
  function frameCamera(dt) {
    const st = sim.state;
    const id = SECTIONS[st.section].id;
    const [back, up, ahead] = id === 'rocks' ? [6.2, 3.7, 2.5] : id === 'bridge' ? [7.6, 5, 4] : id === 'falls' && st.done ? [9, 3.4, 6] : [7.4, 4.1, 4];
    const tall = camera.aspect < 1 ? 1 : 0.86;
    const yaw = st.psi * 0.55;
    const fx = Math.sin(yaw), fz = -Math.cos(yaw);
    const base = st.dead?.reason === 'fell' ? deckY(st.s) : st.y;
    wantPos.set(st.x - fx * back * tall, base + up * tall, -st.s - fz * back * tall);
    if (id !== 'lake') wantPos.x = clamp(wantPos.x, centre(-wantPos.z) - 1.9, centre(-wantPos.z) + 1.9);
    wantPos.y = Math.max(wantPos.y, ground(wantPos.x, -wantPos.z) + 1.4);
    wantAt.set(st.x + fx * ahead, base + (st.done ? 2.2 : 1.1), -st.s + fz * ahead);
    const k = snap || reduced ? 1 : 1 - Math.exp(-dt * 5);
    camPos.lerp(wantPos, k);
    camAt.lerp(wantAt, snap ? 1 : 1 - Math.exp(-dt * 8));
    snap = false;
    camera.position.copy(camPos);
    camera.lookAt(camAt);
    world.sky.position.copy(camPos);
  }

  // -------------------------------------------------------------------- frame
  let spin = 0, hatCool = 0, finishT = 0, previousBest = 0;
  const input = { steer: 0, throttle: 0 };
  const sway = [{ a: 0, v: 0 }, { a: 0, v: 0 }];
  let lastPsi = 0;
  function update(dt) {
    const st = sim.state;
    time.value += reduced ? 0 : dt;
    if (playing) {
      readKeys();
      for (let left = dt; left > 1e-4; left -= 1 / 90) sim.step(Math.min(left, 1 / 90), input);
      for (const e of sim.take()) handle(e);
    }
    // the Jeep on the ground
    jeep.root.position.set(st.x, st.y, -st.s);
    jeep.root.rotation.set(0, -st.psi, 0);
    jeep.body.rotation.set(st.pitch, 0, st.roll, 'YXZ');
    const sinkY = -st.sink * 0.22;
    jeep.body.position.y = sinkY;
    spin -= (st.v * dt) / 0.47 + (st.sink > 0.1 && input.throttle > 0.2 ? dt * 14 : 0);
    jeep.wheels.forEach((w, i) => {
      const local = st.wheels[i] - st.y;
      w.steer.position.y = 0.47 + clamp(local, -0.5, 0.5) + sinkY;
      w.steer.rotation.y = w.front ? -input.steer * 0.45 : 0;
      w.spin.rotation.x = spin;
    });
    jeep.mud.value = 0.12 + st.mud * 0.88;
    jeep.base.value = st.y + sinkY;
    // how fast the Jeep is turning, for the sway (a jump across the map is not a turn)
    const wheeled = dt > 0 ? clamp((st.psi - lastPsi) / dt, -1.6, 1.6) : 0;
    lastPsi = st.psi;
    // the people lean against every tilt, and hang on when it gets rough
    const rough = clamp(Math.abs(st.vy) * 0.9 + Math.abs(st.vr) * 1.2 + Math.abs(st.roll) * 1.6, 0, 1);
    for (const [i, p] of [jeep.driver, jeep.rider].entries()) {
      // thrown to the outside of a turn on a loose spring, so they overshoot and settle
      const w = sway[i], pull = clamp((st.v * wheeled) * 0.045 + input.steer * clamp(st.v / 3, -1, 1) * 0.13, -0.28, 0.28);
      w.v += ((pull - w.a) * (i ? 30 : 40) - w.v * (i ? 4.5 : 5.5)) * Math.min(dt, 1 / 30);
      w.a += w.v * Math.min(dt, 1 / 30);
      p.g.rotation.z = w.a - st.roll * 0.5 + Math.sin(time.value * 2 + i) * 0.015;
      p.g.position.x = (i ? 0.38 : -0.38) - w.a * 0.14;
      p.head.rotation.z = w.a * 0.45 + w.v * 0.03;
      p.g.rotation.x = -st.pitch * 0.4;
      p.head.rotation.y = -input.steer * 0.35 + (i ? Math.sin(time.value * 0.5) * 0.25 : 0);
      if (p.tail) p.tail.rotation.x = Math.PI - 0.35 - Math.abs(st.v) * 0.05;
    }
    const cheer = st.done ? 1 : 0;
    const turn = input.steer * 0.1;
    jeep.reach(jeep.driver, jeep.driver.arms[0], -0.54, 1.36 + turn, -0.34);
    jeep.reach(jeep.driver, jeep.driver.arms[1], -0.22, 1.36 - turn, -0.34);
    // the passenger grips the cage when it gets rough, and waves at the end
    jeep.reach(jeep.rider, jeep.rider.arms[0], 0.16, 1.3, -0.42);
    if (cheer) jeep.reach(jeep.rider, jeep.rider.arms[1], 0.82 + Math.sin(time.value * 8) * 0.14, 2.45, 0.1);
    else if (rough > 0.25) jeep.reach(jeep.rider, jeep.rider.arms[1], 0.71, 1.95, 0.12);
    else jeep.reach(jeep.rider, jeep.rider.arms[1], 0.82, 1.3, -0.05);
    hatCool -= dt;
    if (jeep.driver.hat.visible && st.vy < -1.1 && hatCool <= 0 && playing) {
      throwOut(jeep.driver.hat, Math.random() - 0.5, 2.6, 3);
      hatCool = 8;
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const l = loose[i];
      l.age += dt;
      l.v.y -= 9.8 * dt;
      l.c.position.addScaledVector(l.v, dt);
      l.c.rotation.x += l.spin.x * dt;
      l.c.rotation.z += l.spin.z * dt;
      const floor = ground(l.c.position.x, -l.c.position.z) + 0.16;
      if (l.c.position.y < floor) {
        l.c.position.y = floor;
        l.v.set(l.v.x * 0.5, Math.abs(l.v.y) > 2 ? -l.v.y * 0.3 : 0, l.v.z * 0.5);
        l.spin.multiplyScalar(0.6);
      }
      if (l.age > 8) { scene.remove(l.c); loose.splice(i, 1); }
    }
    // planks give way under a fallen Jeep
    if (st.dead?.reason === 'fell') {
      for (const p of world.planks) {
        if (Math.abs(p.userData.s - st.s) < 2.2) {
          p.userData.v += 9.8 * dt;
          p.position.y -= p.userData.v * dt;
          p.rotation.z += dt * (p.userData.s % 2 - 1);
        }
      }
    } else if (st.s > BRIDGE.from && st.s < BRIDGE.to) {
      for (const p of world.planks) p.position.y = p.userData.y - Math.max(0, 1 - Math.abs(p.userData.s - st.s) / 2) * (0.06 + st.linger * 0.08);
    }
    // water rings, spray, mud and dust
    for (const m of world.waters) m.uniforms.uJeep.value.set(st.x, -st.s, st.inWater > 0.04 ? 0.35 + Math.min(1, Math.abs(st.v) / 4) * 0.65 : 0);
    const fx = Math.sin(st.psi), fz = -Math.cos(st.psi);
    const rear = () => { const side = Math.random() < 0.5 ? -0.9 : 0.9; return [st.x - fx * 1.5 + Math.cos(st.psi) * side, st.y + 0.3, -st.s - fz * 1.5 + Math.sin(st.psi) * side]; };
    const speed = Math.abs(st.v);
    if (st.inWater > 0.04 && speed > 1) spray(...rear(), 0xc9e6de, Math.ceil(speed / 2), 2.5, 1 + speed * 0.35, 0.12, 2);
    else if (st.s > 77 && st.s < 123 && (speed > 1 || (st.sink > 0.1 && input.throttle > 0.2))) spray(...rear(), 0x4a2f1a, 3, 2, 2.4, 0.1);
    else if (speed > 4 && Math.random() < 0.6) spray(...rear(), 0xb99670, 1, 1, 0.6, 0.42, 3);
    if (st.s > 310) spray(Math.random() * 24 - 12, 0.4, -356, 0xe8f6f4, 2, 3, 1.2, 0.9, 3);
    for (let i = 0; i < N; i++) {
      const p = parts[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      p.v.y -= 8 * dt;
      pPos[i * 3] += p.v.x * dt;
      pPos[i * 3 + 1] += p.v.y * dt;
      pPos[i * 3 + 2] += p.v.z * dt;
      if (p.life <= 0) pPos[i * 3 + 1] = -999;
    }
    for (const a of Object.values(pGeo.attributes)) a.needsUpdate = true;

    sun.position.set(st.x + 7, st.y + 15, -st.s + 8);
    sun.target.position.set(st.x, st.y, -st.s - 3);
    frameCamera(dt);
    audio.drive(st.v, input.throttle, st.s, playing && !st.done);
    if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').classList.remove('is-on');
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('is-on');
    if (finishT > 0 && (finishT -= dt) <= 0) showFinish();
    drawHud();
  }

  // drop the resolution a step if the phone is struggling
  let dpr = Math.min(devicePixelRatio || 1, 2), times = [], settle = 40;
  function adapt(ms) {
    if (settle-- > 0 || dpr <= 1) return;
    times.push(ms);
    if (times.length < 50) return;
    times.sort((a, b) => a - b);
    if (times[25] > 22) { dpr = Math.max(1, dpr - 0.35); size(); }
    times = [];
  }
  function size() {
    const w = stage.clientWidth || 300, h = stage.clientHeight || 500;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    post.size(Math.round(w * dpr), Math.round(h * dpr));
    mirrorRT.setSize(Math.round(w * dpr * 0.4), Math.round(h * dpr * 0.4));
    camera.aspect = w / h;
    // keep the track in view on a narrow phone and not too wide on a monitor
    camera.fov = w / h < 0.7 ? 66 : w / h < 1.2 ? 58 : 50;
    camera.updateProjectionMatrix();
    pMat.uniforms.uH.value = (h * dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    if (!raf) draw();
  }
  const plane = new THREE.Plane(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const look = new THREE.Vector3();
  // the scene again from under the water, small, only while water is in view
  function reflect() {
    const s = sim.state.s, w = WATERS.find(([a, b]) => s > a && s < b);
    mirror.on.value = w ? 1 : 0;
    if (!w) return;
    const y = w[2];
    camera.getWorldDirection(look);
    mirrorCam.position.set(camera.position.x, 2 * y - camera.position.y, camera.position.z);
    mirrorCam.up.set(0, 1, 0);
    look.y = -look.y;
    mirrorCam.lookAt(look.add(mirrorCam.position));
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCam.updateMatrixWorld();
    mirror.matrix.value.copy(bias).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    plane.set(new THREE.Vector3(0, 1, 0), -y - 0.02);
    world.waters.forEach((m) => (m.visible = false));
    renderer.clippingPlanes = [plane];
    renderer.setRenderTarget(mirrorRT);
    renderer.render(scene, mirrorCam);
    renderer.clippingPlanes = [];
    world.waters.forEach((m) => (m.visible = true));
  }
  const draw = () => { reflect(); post.render(scene, camera, SUN); };
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const ms = now - last;
    const dt = Math.min(0.05, ms / 1000 || 0.016);
    last = now;
    if (playing) adapt(ms);
    update(dt);
    draw();
  }
  function run() {
    const want = playing && visible && !document.hidden;
    if (want && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    if (!want && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (!want) audio.hush(); else audio.start();
  }

  // -------------------------------------------------------------------- input
  const keys = new Set();
  let thumb = null;
  // the pad is wider than it is tall: steering wants a longer, gentler throw
  const R = 66, RX = 112;
  const pad = $('pad'), knob = $('knob');
  function setThumb(x, y) {
    let dx = x - thumb.x, dy = y - thumb.y;
    const d = Math.hypot(dx / RX, dy / R);
    // past the rim the pad follows the thumb, so coming back is instant
    if (d > 1) { thumb.x += dx * (1 - 1 / d); thumb.y += dy * (1 - 1 / d); dx /= d; dy /= d; }
    const curve = (v, dead, bend) => (Math.abs(v) < dead ? 0 : Math.sign(v) * ((Math.abs(v) - dead) / (1 - dead)) ** bend);
    input.steer = curve(clamp(dx / (RX * 0.9), -1, 1), 0.1, 1.5);
    input.throttle = curve(clamp(-dy / (R * 0.85), -1, 1), 0.14, 1);
    // the stick is round; the throw behind it stays wider than it is tall
    const box = stage.getBoundingClientRect();
    pad.style.left = `${thumb.x - box.left}px`;
    pad.style.top = `${thumb.y - box.top}px`;
    const reach = parseFloat(getComputedStyle(pad).getPropertyValue('--r')) - 14;
    const kx = dx / RX, ky = dy / R;
    knob.style.transform = `translate(${kx * reach}px,${ky * reach}px)`;
    pad.style.setProperty('--a', `${Math.atan2(kx, -ky)}rad`);
    pad.style.setProperty('--p', Math.min(1, Math.hypot(kx, ky) * 1.15).toFixed(2));
  }
  function release() {
    thumb = null;
    pad.classList.remove('is-on');
    pad.style.left = pad.style.top = '';
    pad.style.removeProperty('--p');
    knob.style.transform = '';
    input.steer = input.throttle = 0;
  }
  canvas.addEventListener('pointerdown', (e) => {
    audio.start();
    if (!playing || thumb) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
    pad.classList.add('is-on');
    $('hint').classList.add('is-off');
    setThumb(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => { if (thumb && e.pointerId === thumb.id) setThumb(e.clientX, e.clientY); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, (e) => { if (thumb && e.pointerId === thumb.id) release(); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  let usingKeys = false;
  function readKeys() {
    if (thumb || (!keys.size && !usingKeys)) return;
    usingKeys = keys.size > 0;
    input.steer = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
    // up is a steady pace; hold Shift to floor it
    input.throttle = keys.has('u') ? (keys.has('fast') ? 1 : 0.65) : keys.has('d') ? -1 : 0;
  }
  addEventListener('keydown', (e) => {
    if (!playing || e.metaKey || e.ctrlKey) return;
    if (MAP[e.code]) { keys.add(MAP[e.code]); e.preventDefault(); $('hint').classList.add('is-off'); }
    if (e.key === 'Shift') keys.add('fast');
    if (e.code === 'KeyH') audio.play('horn');
    if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); if (sim.state.stuck) sim.winch(); else audio.play('horn'); }
  }, until);
  addEventListener('keyup', (e) => { if (MAP[e.code]) keys.delete(MAP[e.code]); if (e.key === 'Shift') keys.delete('fast'); }, until);
  addEventListener('blur', () => { keys.clear(); release(); }, until);

  // ------------------------------------------------------------ open and shut
  function open() {
    playing = true;
    snap = true;
    settle = 40;
    size();
    audio.start();
    run();
    banner(0);
    canvas.focus({ preventScroll: true });
  }
  function destroy() {
    playing = false;
    run();
    off.abort();
    watch.disconnect();
    seen.disconnect();
    audio.close();
    mirrorRT.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  function restart() {
    sim = createSim();
    hud = '';
    finishT = 0;
    stage.querySelector('.cg__top').inert = false;
    $('finish').hidden = true;
    clearText();
    clearLoose();
    resetPlanks();
    snap = true;
    banner(0);
  }
  function showFinish() {
    const n = sim.state.crates;
    const best = previousBest;
    $('title').textContent = n ? 'Delivered' : 'Empty-handed';
    [...load.children].forEach((c, i) => c.classList.toggle('is-gone', i >= n));
    load.setAttribute('aria-label', `${n} of ${CRATES} crates delivered`);
    $('score').textContent = `${n} of ${CRATES}`;
    const secs = Math.round(runTime);
    $('time').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    $('best').textContent = Math.max(best, n);
    $('bestName').textContent = n > best && best ? 'New best' : 'Your best';
    clearText();
    takePhoto();
    release();
    stage.querySelector('.cg__top').inert = true;
    $('finish').hidden = false;
    $('again').focus({ preventScroll: true, focusVisible: false });
  }
  // the Jeep from the front quarter with the falls behind it
  function takePhoto() {
    const st = sim.state;
    const keep = [camera.position.clone(), camera.quaternion.clone(), camera.fov, camera.aspect];
    renderer.setPixelRatio(1);
    renderer.setSize(960, 720, false);
    post.size(960, 720);
    camera.aspect = 4 / 3;
    camera.fov = 48;
    camera.updateProjectionMatrix();
    const was = jeep.root.position.clone(), x = centre(FINISH), y = ground(x, FINISH);
    jeep.root.position.set(x, y, -FINISH);
    jeep.root.rotation.y = Math.PI - 0.55;
    camera.position.set(x + 0.6, y + 2.3, -FINISH + 5.6);
    camera.lookAt(x, y + 1.25, -FINISH);
    world.sky.position.copy(camera.position);
    draw();
    photoUrl = canvas.toDataURL('image/jpeg', 0.9);
    $('photo').src = photoUrl;
    $('save').href = photoUrl;
    jeep.root.rotation.y = -st.psi;
    jeep.root.position.copy(was);
    camera.position.copy(keep[0]);
    camera.quaternion.copy(keep[1]);
    camera.fov = keep[2];
    camera.aspect = keep[3];
    world.sky.position.copy(camera.position);
    size();
    draw();
  }

  // a second finger never produces a click, so these act as the finger lifts;
  // a click with no pointer behind it is the keyboard
  const tap = (el, fn) => {
    el.addEventListener('pointerup', fn);
    el.addEventListener('click', (e) => { if (e.detail === 0) fn(); });
  };
  $('done').addEventListener('click', shut);
  $('again').addEventListener('click', () => { restart(); canvas.focus({ preventScroll: true }); });
  tap($('horn'), () => audio.play('horn'));
  tap($('winch'), () => sim.winch());
  const mute = $('mute');
  const muteState = () => mute.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
  tap(mute, () => { audio.toggle(); muteState(); });
  muteState();

  const watch = new ResizeObserver(size);
  watch.observe(stage);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
  seen.observe(stage);
  document.addEventListener('visibilitychange', () => { release(); keys.clear(); run(); }, until);

  update(0.016);
  size();
  stage.classList.add('is-live');

  // review hooks: place the Jeep, drive it by hand, grab a frame
  const api = {
    get sim() { return sim; },
    jump(s) { sim.jump(s); snap = true; hud = ''; for (let i = 0; i < 40; i++) update(1 / 60); draw(); },
    drive(seconds, throttle, steer = 0) {
      const was = playing;
      playing = true;
      input.throttle = throttle; input.steer = steer;
      for (let i = 0; i < seconds * 60; i++) update(1 / 60);
      playing = was;
      draw();
    },
    open, showFinish, restart,
    draw,
    info: () => ({ ...renderer.info.render, dpr }),
  };
  stage.__cargo = api;
  open();
  return { destroy };
}
