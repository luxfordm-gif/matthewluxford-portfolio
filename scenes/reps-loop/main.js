// The Reps loop: a figure of eight strung with weight plates, one plate for
// every change shipped (date and size from the app's history). A pulse goes
// round the seven steps and waits at "Approve" for a tap.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import SHIPS from './ships.json';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const STEPS = [
  { u: .125, name: 'Train', line: 'Mid-set, with the app in my hand.' },
  { u: .25, name: 'Notice', line: 'Something is clunky.' },
  { u: .375, name: 'Voice note', line: 'Said out loud, there and then.' },
  { u: .625, name: 'Plan', line: 'Claude turns the note into a plan.' },
  { u: .75, name: 'Approve', line: 'Nothing gets built until I say yes. Tap to approve it.' },
  { u: .875, name: 'Build', line: 'Claude Code builds it, and it ships.' },
  { u: 1, name: 'Try again', line: 'Next session, test it. Round again.' },
];
const day = (s) => new Date(s + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

export function mount(root) {
  const canvas = root.querySelector('canvas');
  const $ = (s) => root.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false }); }
  catch { return false; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 1); // the same black as the stage behind it
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture;
  scene.environmentIntensity = .55;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-6, 8, 10); scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, 3); back.position.set(7, -3, -8); scene.add(back);
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 200);
  const rig = new THREE.Group(); scene.add(rig);

  // the figure of eight; z lifts one strand over the other at the crossing
  const A = 8, B = 3.5, D = 1.25;
  let tall = false;
  const at = (u, out = new THREE.Vector3()) => {
    const t = Math.PI + u * TAU, x = A * Math.sin(t), y = B * Math.sin(2 * t), z = D * Math.cos(t);
    return tall ? out.set(y * .82, -x * 1.12, z) : out.set(x, y, z);
  };
  class Loop extends THREE.Curve { getPoint(u, o) { return at(u % 1, o); } }
  const curve = new Loop(); curve.arcLengthDivisions = 600;

  const steel = new THREE.MeshStandardMaterial({ color: 0xd9dbe0, metalness: 1, roughness: .2 });
  const bar = new THREE.Mesh(new THREE.BufferGeometry(), steel); rig.add(bar);

  // one plate, radius 1, thickness 1: hub hole, dished face, raised rim
  const prof = [[.2, -.3], [.3, -.5], [.4, -.5], [.44, -.26], [.78, -.26], [.83, -.5], [.95, -.5], [1, -.36], [1, .36], [.95, .5], [.83, .5], [.78, .26], [.44, .26], [.4, .5], [.3, .5], [.2, .3], [.2, -.3]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const plateGeo = new THREE.LatheGeometry(prof, 48).toNonIndexed(); plateGeo.computeVertexNormals();
  const ringGeo = new THREE.TorusGeometry(.89, .014, 6, 64); ringGeo.rotateX(Math.PI / 2);
  const MAX = SHIPS.length + 24;
  const plates = new THREE.InstancedMesh(plateGeo, new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: .65, roughness: .34, clearcoat: .6, clearcoatRoughness: .25 }), MAX);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .25 });
  const rimA = new THREE.InstancedMesh(ringGeo, rimMat, MAX), rimB = new THREE.InstancedMesh(ringGeo, rimMat, MAX);
  for (const m of [plates, rimA, rimB]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; rig.add(m); }

  const items = SHIPS.map(([d, n]) => ({ d, n, land: 1 }));
  const radius = (n) => .32 + .68 * Math.sqrt(Math.min(n, 1600) / 1600);

  // the app, sitting between the two strands
  const icon = new THREE.Group(); rig.add(icon); icon.position.z = D + 1.7;
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.1, 2.1, .5, 6, .24), new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, metalness: .4, roughness: .3, clearcoat: 1 }));
  icon.add(body);
  new THREE.TextureLoader().load('assets/reps/app-icon.webp', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.beginPath(); g.roundRect(0, 0, 512, 512, 112); g.clip(); g.drawImage(tex.image, 0, 0, 512, 512);
    const face = new THREE.CanvasTexture(c); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 8;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.05), new THREE.MeshBasicMaterial({ map: face, transparent: true, toneMapped: false }));
    p.position.z = .256; icon.add(p); dirty = true;
  });

  // step names, set in the page's own type around the loop
  const labels = STEPS.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lp-label'; b.textContent = (i + 1) + '. ' + s.name;
    b.addEventListener('click', () => go(i));
    $('.lp-labels').appendChild(b); return b;
  });

  let u = 0, step = 0, from = 0, to = 0, travel = 1, held = 0, approved = false, intro = calm ? 1 : 0, started = calm, paused = calm;
  let seen = false, dirty = true, last = 0, clock = 0, shown = SHIPS.length, yours = 0, W = 0, H = 0;
  const segs = STEPS.map((st, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lp-seg'; b.textContent = i + 1; b.setAttribute('aria-label', (i + 1) + ', ' + st.name);
    b.addEventListener('click', () => go(i));
    $('.lp-segs').appendChild(b); return b;
  });
  // the pulse runs forward round the loop to a step, then holds there
  const DWELL = 3.4, WAIT = 9;
  const go = (i) => {
    step = i; held = 0; if (i === 4) approved = false;
    from = u; to = STEPS[i].u % 1; if (to <= from) to += 1;
    travel = calm ? 1 : 0; if (calm) u = to % 1;
    say(); dirty = true;
  };
  const say = () => {
    const s = STEPS[step];
    segs.forEach((b, i) => { b.setAttribute('aria-current', i === step); b.style.setProperty('--fill', i < step ? 1 : 0); });
    $('.lp-step').textContent = (step + 1) + '. ' + s.name; $('.lp-line').textContent = s.line;
    $('.lp-ok').hidden = !(step === 4 && !approved);
    labels.forEach((l, i) => l.setAttribute('aria-current', i === step));
  };
  const count = () => {
    const n = Math.round(intro < 1 ? ease(intro) * SHIPS.length : shown);
    $('.lp-n').textContent = n + yours;
    $('.lp-when').textContent = yours ? 'changes shipped, ' + yours + ' of them approved by you'
      : intro < 1 ? 'changes shipped by ' + day(SHIPS[Math.max(0, n - 1)][0])
      : 'changes shipped, May to October';
  };

  let ac;
  const clank = () => {
    try {
      ac ||= new AudioContext(); const t = ac.currentTime;
      [[523, .12], [1388, .07], [2210, .04]].forEach(([f, v]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .35);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .36);
      });
    } catch {}
  };
  const approve = (byHand) => {
    if (approved) return;
    approved = true;
    if (items.length < MAX) { items.push({ d: null, n: 420, land: calm ? 1 : 0 }); yours += byHand ? 1 : 0; if (!byHand) items.pop(); }
    if (byHand) clank();
    held = DWELL - .8; say(); count(); dirty = true;
  };
  $('.lp-ok').addEventListener('click', () => { approve(true); if (paused && !calm) toggle(); });
  const toggle = () => { paused = !paused; $('.lp-pause').textContent = paused ? 'Play' : 'Pause'; dirty = true; };
  $('.lp-pause').addEventListener('click', toggle);
  if (calm) $('.lp-pause').hidden = true;

  // hover or tap a plate to read it
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), lean = { x: 0, y: 0, tx: 0, ty: 0 };
  let picked = -1;
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    lean.tx = ptr.x; lean.ty = ptr.y;
    plates.boundingSphere = null; ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObject(plates)[0];
    picked = hit ? hit.instanceId : -1;
    const it = items[picked], tip = $('.lp-tip');
    tip.hidden = !it;
    if (it) {
      tip.textContent = it.d ? day(it.d) + ' · ' + it.n.toLocaleString('en-GB') + ' lines' : 'Yours, just now';
      tip.style.left = clamp(e.clientX - r.left, 80, r.width - 80) + 'px'; tip.style.top = (e.clientY - r.top) + 'px';
    }
    dirty = true;
  };
  canvas.addEventListener('pointermove', pick); canvas.addEventListener('pointerdown', pick);
  canvas.addEventListener('pointerleave', () => { picked = -1; $('.lp-tip').hidden = true; lean.tx = lean.ty = 0; dirty = true; });

  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || (w === W && h === H)) return;
    W = w; H = h; tall = w / h < 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // fit the loop, with room round it for the names
    const hw = tall ? B * .82 + 2.5 : A + 2.2, hh = tall ? A * 1.12 + 3.2 : B + 2.2, k = Math.tan(camera.fov * Math.PI / 360);
    camera.position.set(0, 0, Math.max(hh / k, hw / (k * camera.aspect)) + D);
    camera.updateProjectionMatrix();
    curve.updateArcLengths();
    bar.geometry.dispose(); bar.geometry = new THREE.TubeGeometry(curve, 400, .085, 10, true);
    dirty = true;
  };
  new ResizeObserver(size).observe(canvas);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), tan = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), off = new THREE.Vector3(), col = new THREE.Color();
  const DARK = new THREE.Color(0x2b2c30), LIT = new THREE.Color(0xc4c7ce);
  const place = () => {
    const n = items.length, th = .17;
    plates.count = rimA.count = rimB.count = n;
    for (let i = 0; i < n; i++) {
      const it = items[i], v = (i + .5) / n;
      // the pulse: bright at its head, fading back along the way it came
      let behind = (u - v + 1) % 1; if (behind > .5) behind -= 1;
      let w = intro < 1 ? 0 : behind >= 0 ? Math.exp(-behind / .055) : Math.exp(behind / .012);
      if (i === picked) w = 1;
      const fly = calm ? 1 : intro < 1 ? clamp((intro * 1.25 - v) / .25, 0, 1) : it.land;
      const e = ease(fly);
      curve.getPointAt(v, p); curve.getTangentAt(v, tan); q.setFromUnitVectors(Y, tan);
      off.copy(p).normalize().multiplyScalar((1 - e) * 5); off.z += (1 - e) * 9; p.add(off);
      const r = fly <= 0 ? 0 : radius(it.n) * (1 + .16 * w);
      m.compose(p, q, s.set(r, th, r)); plates.setMatrixAt(i, m);
      plates.setColorAt(i, col.copy(DARK).lerp(LIT, w * w));
      off.copy(tan).multiplyScalar(th * .49);
      m.compose(p.add(off), q, s.set(r, r, r)); rimA.setMatrixAt(i, m);
      m.compose(p.addScaledVector(off, -2), q, s); rimB.setMatrixAt(i, m);
    }
    plates.instanceMatrix.needsUpdate = rimA.instanceMatrix.needsUpdate = rimB.instanceMatrix.needsUpdate = true;
    if (plates.instanceColor) plates.instanceColor.needsUpdate = true;
  };

  const project = (v) => { v.applyMatrix4(rig.matrixWorld).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  const names = () => {
    STEPS.forEach((st, i) => {
      const anchor = at(st.u % 1, p), mid = st.u === 1;
      if (mid) anchor.set(tall ? 3.3 : 0, tall ? 0 : -2.5, D);
      else {
        // push the name out from the middle of its own lobe
        const lobe = at(st.u < .5 ? .25 : .75, off).multiplyScalar(.5);
        anchor.add(tan.copy(anchor).sub(lobe).setZ(0).normalize().multiplyScalar(tall ? 2.45 : 2.05));
        if (tall && (i === 0 || i === 2 || i === 5)) anchor.x += Math.sign(anchor.x) * (i === 0 ? .75 : 1.5);
      }
      const [x, y] = project(anchor), l = labels[i], w = l.offsetWidth / 2;
      l.style.transform = `translate(${clamp(x - w, 4, W - 2 * w - 4)}px,${y - l.offsetHeight / 2}px)`;
    });
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - (last || now)) / 1000, .05); last = now;
    if (!seen || !W) return;
    if (started && intro < 1) { intro = Math.min(1, intro + dt / 2.6); count(); dirty = true; if (intro === 1) go(0); }
    else if (!paused && intro === 1) {
      clock += dt; dirty = true;
      if (travel < 1) {
        travel = Math.min(1, travel + dt / 1.1);
        u = (from + (to - from) * (travel < .5 ? 4 * travel ** 3 : 1 - Math.pow(-2 * travel + 2, 3) / 2)) % 1;
      } else {
        const waiting = step === 4 && !approved, long = waiting ? WAIT : DWELL;
        held += dt;
        segs[step].style.setProperty('--fill', Math.min(1, held / long));
        if (held >= long) { if (waiting) approve(false); go((step + 1) % STEPS.length); }
      }
    } else if (travel < 1) { travel = 1; u = to % 1; dirty = true; } // paused: a tapped step still shows
    for (const it of items) if (it.land < 1) { it.land = Math.min(1, it.land + dt / .9); dirty = true; if (it.land === 1) clank(); }
    if (Math.abs(lean.tx - lean.x) > .002 || Math.abs(lean.ty - lean.y) > .002) { lean.x += (lean.tx - lean.x) * .06; lean.y += (lean.ty - lean.y) * .06; dirty = true; }
    if (!dirty) return;
    dirty = false;
    const sway = calm || paused ? 0 : Math.sin(clock * .25) * .06;
    rig.rotation.set((tall ? -.12 : -.34) - lean.y * .12, sway + lean.x * .18 + (tall ? -.22 : 0), 0);
    icon.scale.setScalar(tall ? 1 : 1.3); icon.rotation.set(-rig.rotation.x * .6, -rig.rotation.y * .6, 0);
    rig.updateMatrixWorld();
    camera.updateMatrixWorld(); place(); names(); renderer.render(scene, camera);
  };

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && e.intersectionRatio > .35) started = true; dirty = true; }, { threshold: [0, .36] }).observe(canvas);
  say(); if (calm) go(0); count(); size(); requestAnimationFrame(frame);
  return true;
}
