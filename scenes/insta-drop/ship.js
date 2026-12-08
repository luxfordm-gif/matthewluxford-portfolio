// Insta Drop: the starship in its dry dock, one hull panel per unfollow.
//
// Ported from the Follow Cull ship page (instagram-unfollow/rocket/index.html,
// three r128 with globals) to the site's three.js as a module. The build is
// kept line for line (scripts: the page's own lines 289-625, see the note at
// the end of this header); what changed:
//   - no data, DOM, orders or sound: the count of panels comes from data.js
//     and setPanels(k), sounds go out through the `sfx` hooks
//   - three r170: colour management is off and lights are scaled by PI in
//     main.js / here so it looks as it did under r128's legacy lights
//   - update(T, dt, now) is the page's frame loop minus the camera and render
//
//   const ship = buildShip({ scene, renderer, phone, sfx });
//   ship.setPanels(k, animate, now)    how many panels are on (0..TOTAL)
//   ship.launch(now) / ship.land()     the launch, from the page's preview
//   ship.update(T, dt, now)            every frame (T seconds, now ms)
//   ship.pick(raycaster)               the panel index under a ray, or -1
//   ship.setPixel(on)                  the ship page's Pixel mode tweaks
import * as THREE from 'three';
import { TOTAL } from './data.js';

const HELD = 5;        // accounts that follow back, parked in the hangar

export function buildShip({ scene, renderer, phone = false, sfx = {} }){
  const PI = Math.PI;
  const S_ = { weld(){}, arc(){}, beep(){}, clank(){}, ...sfx };
  const weldSnd = () => S_.weld(), arcSnd = () => S_.arc(), droneBeep = () => S_.beep(), craneClank = () => S_.clank();
  scene.background = new THREE.Color(0x04060a);
  scene.fog = new THREE.FogExp2(0x04060a, 0.012);
  { // reflections: a soft studio sky baked into an environment map
    const env = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), cols = [];
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; const c = new THREE.Color().lerpColors(new THREE.Color(0x0b1220), new THREE.Color(y > 0 ? 0x1c2a40 : 0x080a10), Math.abs(y)); if (Math.abs(y) < 0.15) c.lerp(new THREE.Color(0x2c5a78), 1 - Math.abs(y) / 0.15); cols.push(c.r, c.g, c.b); }
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    env.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    for (const [x, y, z, w, h] of [[0, 40, 0, 40, 12], [30, 18, -20, 14, 6], [-30, 14, 20, 12, 5]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); q.position.set(x, y, z); q.lookAt(0, 0, 0); env.add(q); }
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.04).texture; pm.dispose();
  }
  // r128's legacy lights, in r170's units (x PI)
  scene.add(new THREE.HemisphereLight(0xb8c8e0, 0x10141c, 0.35 * PI));
  const key = new THREE.DirectionalLight(0xfff4e8, 1.25 * PI); key.position.set(-9, 16, 8);
  key.castShadow = true; key.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fd8ff, 0.55 * PI); rim.position.set(10, 5, -12); scene.add(rim);


  const world = new THREE.Group(); scene.add(world);
  const ship = new THREE.Group(); world.add(ship);
  const hits = [];
  const hitBox = (w, h, d, at, parent, info) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.copy(at); parent.add(m); hits.push(Object.assign({ obj: m }, info)); return m; };
  const lineMesh = (pts, color) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color })); };
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.35 }, o));
  const glow = color => new THREE.MeshBasicMaterial({ color });
  const mesh = (geo, m, shadow = true) => { const x = new THREE.Mesh(geo, m); x.castShadow = shadow; x.receiveShadow = true; return x; };
  const boxM = (w, h, d, color, o) => mesh(new THREE.BoxGeometry(w, h, d), typeof color === "number" ? mat(color, o) : color);
  const cyl = (r, h, color, seg = 16) => mesh(new THREE.CylinderGeometry(r, r, h, seg), typeof color === "number" ? mat(color) : color);

  // ================= the ship: one hull panel per account =================
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const sgnPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  const PT = (cx, cy, fa, fb, n, t, z) => new THREE.Vector3(cx + fa(z) * sgnPow(Math.cos(t), 2 / n), cy + fb(z) * sgnPow(Math.sin(t), 2 / n), z);
  const tube = (name, cx, cy, z0, z1, fa, fb, n) => ({ name, cx, cy, fa, fb, n, z0, z1, P: (t, z) => PT(cx, cy, fa, fb, n, t, z),
    perim: z => { let L = 0, p = null; for (let i = 0; i <= 48; i++) { const q = PT(cx, cy, fa, fb, n, i / 48 * Math.PI * 2, z); if (p) L += p.distanceTo(q); p = q; } return L; } });
  const fuseA = z => z > 2.2 ? 0.95 : z > -1 ? 1.02 : Math.max(0.05, 1.02 * Math.pow(Math.max(0, 1 - (-1 - z) / 5.7), 0.7));
  const fuseB = z => z > 2.2 ? 0.6 : z > -1 ? 0.66 : Math.max(0.04, 0.66 * Math.pow(Math.max(0, 1 - (-1 - z) / 5.7), 0.85));
  const nacA = z => z < 0.9 ? lerp(0.24, 0.6, cl((z - 0.2) / 0.7, 0, 1)) : z > 4.05 ? lerp(0.6, 0.5, cl((z - 4.05) / 0.4, 0, 1)) : 0.6;
  const podA = z => z < -1.4 ? lerp(0.05, 0.25, cl((z + 2.5) / 1.1, 0, 1)) : 0.25;
  const gunA = z => z < -3.2 ? lerp(0.05, 0.17, cl((z + 3.8) / 0.6, 0, 1)) : 0.17;
  const tubes = [
    tube("hull", 0, 0.2, -6.7, 4.7, fuseA, fuseB, 3.2),
    tube("nacelle", -2.3, 0.05, 0.2, 4.45, nacA, nacA, 2.6), tube("nacelle", 2.3, 0.05, 0.2, 4.45, nacA, nacA, 2.6),
    tube("pod", -3.95, 0.12, -2.5, 3.0, podA, podA, 2.4), tube("pod", 3.95, 0.12, -2.5, 3.0, podA, podA, 2.4),
    tube("gun", -1.3, -0.12, -3.8, -0.6, gunA, gunA, 2.2), tube("gun", 1.3, -0.12, -3.8, -0.6, gunA, gunA, 2.2),
  ];
  const wingLE = x => lerp(-2.2, 0.3, (x - 1) / 2.95);
  const finH = z => z < 2.3 ? 0 : 1.05 * (z - 2.3) / 1.8;
  function hull(s, countOnly) {
    const out = []; let n = 0;
    for (const c of tubes) {
      const steps = Math.max(2, Math.round((c.z1 - c.z0) / s)), dz = (c.z1 - c.z0) / steps;
      for (let k = 0; k < steps; k++) {
        const z = c.z0 + (k + 0.5) * dz, L = c.perim(z);
        if (L < s * 1.2) continue;
        const cols = Math.max(4, Math.round(L / s));
        if (countOnly) { n += cols; continue; }
        const mid = c.P(0, z).add(c.P(Math.PI, z)).multiplyScalar(0.5);
        for (let j = 0; j < cols; j++) {
          const t = (j + (k % 2) * 0.5) / cols * Math.PI * 2, pos = c.P(t, z);
          const pt = c.P(t + 0.01, z).sub(c.P(t - 0.01, z)), pz = c.P(t, z + 0.01).sub(c.P(t, z - 0.01));
          const nrm = new THREE.Vector3().crossVectors(pz, pt).normalize();
          if (nrm.dot(pos.clone().sub(mid)) < 0) nrm.negate();
          out.push({ part: c.name, pos, nrm, z, w: L / cols * 0.94, h: dz * 0.94 * pz.length() / 0.02 });
        }
      }
    }
    for (const side of [-1, 1]) {
      for (let z = 3.4 - s / 2; z > -2.2; z -= s) for (let x = 1.0 + s / 2; x < 3.75; x += s) {
        if (z < wingLE(x) || (Math.abs(x - 2.3) < 0.5 && z > 0.3 && z < 4.4)) continue;
        n++; if (!countOnly) out.push({ part: "wing", pos: new THREE.Vector3(side * x, 0.1, z), nrm: new THREE.Vector3(0, 1, 0), z, w: s * 0.94, h: s * 0.94, flat: true });
      }
      for (let z = 4.2 - s / 2; z > 2.3; z -= s) for (let y = 0.65 + s / 2; y < 0.65 + finH(z); y += s) {
        n++; if (!countOnly) out.push({ part: "fin", pos: new THREE.Vector3(side * 2.3, y, z), nrm: new THREE.Vector3(side, 0, 0), z, w: s * 0.94, h: s * 0.94, flat: true });
      }
    }
    return countOnly ? n : out;
  }
  let lo = 0.08, hi = 0.8;
  for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (hull(m, true) >= TOTAL) lo = m; else hi = m; }
  const S = lo;
  const P = hull(S).sort((a, b) => b.z - a.z || Math.abs(a.pos.x) - Math.abs(b.pos.x));
  P.length = TOTAL;

  // the frame under the panels: ribs, stringers, wing spars
  { const v = [];
    for (const c of tubes) {
      for (let z = c.z0 + 0.15; z < c.z1; z += 0.55) { let p = null; for (let i = 0; i <= 32; i++) { const q = PT(c.cx, c.cy, (zz) => c.fa(zz) * 0.9, (zz) => c.fb(zz) * 0.9, c.n, i / 32 * Math.PI * 2, z); if (p) v.push(p.x, p.y, p.z, q.x, q.y, q.z); p = q; } }
      for (let i = 0; i < 8; i++) { let p = null; for (let z = c.z0 + 0.1; z <= c.z1; z += 0.25) { const q = PT(c.cx, c.cy, (zz) => c.fa(zz) * 0.9, (zz) => c.fb(zz) * 0.9, c.n, i / 8 * Math.PI * 2, z); if (p) v.push(p.x, p.y, p.z, q.x, q.y, q.z); p = q; } }
    }
    for (const s of [-1, 1]) { for (let x = 1; x <= 3.75; x += 0.45) v.push(s * x, 0.08, wingLE(x), s * x, 0.08, 3.4); v.push(s * 1, 0.08, 3.4, s * 3.75, 0.08, 3.4, s * 1, 0.08, -2.2, s * 3.75, 0.08, wingLE(3.75)); }
    ship.add(lineMesh(v, 0x5d7087)); }

  // Instagram livery
  const IG = [[0xfe, 0xda, 0x75], [0xfa, 0x7e, 0x1e], [0xd6, 0x29, 0x76], [0x96, 0x2f, 0xbf], [0x4f, 0x5b, 0xd5]].map(c => c.map(v => v / 255));
  const igAt = t => { t = cl(t, 0, 0.999) * 4; const i = Math.floor(t), f = t - i; return IG[i].map((v, k) => lerp(v, IG[i + 1][k], f)); };
  function livery(p, i) {
    const ax = Math.abs(p.pos.x), r = ((i * 2654435761) >>> 0) % 100 / 100;
    if (p.part === "wing" && p.z - wingLE(ax) < 0.32) return [0.92, 0.92, 0.9];
    if (p.part === "nacelle" && p.z > 3.55 && p.z < 3.95) return [0.92, 0.92, 0.9];
    if (p.part === "pod" && p.z > 1.0 && p.z < 1.35) return [0.92, 0.92, 0.9];
    if (p.part === "wing" && ax > 1.25 && ax < 1.65 && p.z > 0.8 && p.z < 2.8) return [0.08, 0.09, 0.12];
    if (p.part === "hull" && p.pos.y > 0.7 && p.z > 1.0 && p.z < 3.5 && ax < 0.42) return [0.08, 0.09, 0.12];
    const c = igAt(0.18 + (4.7 - p.z) / 11.4 * 0.8 + (p.pos.y + 0.5) * 0.05);
    return r < 0.1 ? c.map(v => lerp(v, 1, 0.4)) : r > 0.93 ? c.map(v => v * 0.75) : c;
  }
  const box = new THREE.BoxGeometry(1, 1, 1), dummy = new THREE.Object3D();
  function place(p, scale = 1, at = null, thick) {
    dummy.position.copy(at || p.pos); dummy.up.set(0, 0, 1);
    if (Math.abs(p.nrm.z) > 0.92) dummy.up.set(0, 1, 0);
    dummy.lookAt(dummy.position.clone().add(p.nrm));
    dummy.scale.set(p.w * scale, p.h * scale, thick || (p.flat ? 0.08 : 0.06));
    dummy.updateMatrix(); return dummy.matrix;
  }
  const built = new THREE.InstancedMesh(box, mat(0xffffff, { metalness: 0.55, roughness: 0.32 }), TOTAL);
  built.castShadow = built.receiveShadow = true;
  const col = new THREE.Color();
  P.forEach((p, i) => { built.setMatrixAt(i, place(p)); built.setColorAt(i, col.setRGB(...livery(p, i))); });
  ship.add(built);
  // hologram of what's still to come
  const holoMat3D = new THREE.MeshBasicMaterial({ color: 0x1fb6c9, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });
  const holoMatPx = new THREE.MeshBasicMaterial({ color: 0x11505c });
  const ghost = new THREE.InstancedMesh(box, holoMat3D, TOTAL);
  for (let i = 0; i < TOTAL; i++) { ghost.setMatrixAt(i, place(P[TOTAL - 1 - i], 0.86, null, 0.03)); ghost.setColorAt(i, col.set(0xffffff)); }
  ship.add(ghost);
  const CAP = 80, hot = new THREE.InstancedMesh(box, glow(0x5ff0ff), CAP); hot.count = 0; ship.add(hot);
  let hotStart = 0;
  hits.push({ obj: built, key: "panel", map: id => id }, { obj: ghost, key: "panel", map: id => TOTAL - 1 - id }, { obj: hot, key: "panel", map: id => hotStart + id });

  // details that switch on once the panels around them are in
  const firstAt = z => { const i = P.findIndex(p => p.z < z); return i < 0 ? TOTAL : i; };
  const lastOf = part => { let k = -1; P.forEach((p, i) => { if (p.part === part) k = i; }); return k; };
  const details = [];
  const detail = (obj, at, gh) => { ship.add(obj); if (gh) ship.add(gh); details.push({ obj, gh, at }); };
  const cores = [];
  for (const [x, y, r] of [[-2.3, 0.05, 0.42], [2.3, 0.05, 0.42], [0, 0.2, 0.36]]) {
    const g = new THREE.Group(), z = x === 0 ? 4.72 : 4.47;
    const ring = mesh(new THREE.TorusGeometry(r * 0.92, 0.06, 8, 24), mat(0x2a2f3a, { metalness: 0.8, roughness: 0.3 }));
    const core = new THREE.Mesh(new THREE.CircleGeometry(r * 0.86, 24), glow(0xd62976));
    const inner = new THREE.Mesh(new THREE.CircleGeometry(r * 0.45, 16), glow(0xffd27a)); inner.position.z = 0.01;
    g.add(ring, core, inner); g.position.set(x, y, z); cores.push(core, inner);
    const gh = new THREE.Mesh(new THREE.CircleGeometry(r, 20), holoMat3D); gh.position.copy(g.position);
    detail(g, firstAt(z - 0.25), gh);
  }
  const canopy = mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x0a1422, { metalness: 1, roughness: 0.06, emissive: 0x051820 }));
  canopy.scale.set(0.5, 0.42, 1.5); canopy.position.set(0, 0.8, -1.7);
  const canG = new THREE.Mesh(canopy.geometry, holoMat3D); canG.scale.copy(canopy.scale).multiplyScalar(0.96); canG.position.copy(canopy.position);
  const CANOPY_AT = firstAt(-2.6); detail(canopy, CANOPY_AT, canG);
  const rods = (pts, at) => detail(lineMesh(pts, 0xdfe6ee), at);
  rods([0, 0.2, -6.7, 0, 0.2, -7.4], TOTAL - 1);
  rods([-3.95, 0.12, -2.5, -3.95, 0.12, -3.5, 3.95, 0.12, -2.5, 3.95, 0.12, -3.5], firstAt(-2.3));
  rods([-1.3, -0.12, -3.8, -1.3, -0.12, -4.5, 1.3, -0.12, -3.8, 1.3, -0.12, -4.5], firstAt(-3.6));
  rods([-0.3, 0.85, 3.2, -0.3, 1.6, 3.4, 0.3, 0.85, 3.2, 0.3, 1.35, 3.4], firstAt(3.1));
  // nav lights on the wingtips
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glow(0xff3355)); navL.position.set(-3.95, 0.4, 2.9); ship.add(navL);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glow(0x55ff99)); navR.position.set(3.95, 0.4, 2.9); ship.add(navR);


  // ================= the dock =================
  const DECK = -1.15;
  const dock = new THREE.Group(); world.add(dock);
  { const deckM = mesh(new THREE.BoxGeometry(24, 0.3, 26), mat(0x1a212c, { metalness: 0.6, roughness: 0.7 }), false); deckM.position.y = DECK - 0.15; dock.add(deckM);
    const grid = new THREE.GridHelper(24, 24, 0x1f4a57, 0x16222c); grid.position.y = DECK + 0.002; dock.add(grid);
    // hazard stripes along the slipway, rails
    for (const x of [-5.2, 5.2]) { const r = boxM(0.25, 0.35, 17, 0x3a4658, { metalness: 0.7 }); r.position.set(x, DECK + 0.17, -0.75); dock.add(r);
      for (let z = -9; z < 7.5; z += 0.6) { const s = boxM(0.5, 0.02, 0.25, (Math.round(z / 0.6) % 2) ? 0xfeda75 : 0x111318, { metalness: 0.1 }); s.position.set(x * 1.08, DECK + 0.01, z); s.castShadow = false; dock.add(s); } }
    // the cradle the ship sits in
    for (const z of [-4, -1, 2, 4]) for (const x of [-1, 1]) { const c = boxM(0.25, 1.1 - (z === -4 ? 0.3 : 0), 0.4, 0x3a4658); c.position.set(x * 0.6, DECK + 0.55 - (z === -4 ? 0.15 : 0), z); dock.add(c); }
    // floodlight masts
    for (const [x, z] of [[-11.5, -12.5], [11.5, -12.5], [-11.5, 12.5], [11.5, 12.5]]) { const m = cyl(0.08, 7, 0x5b6b7d, 8); m.position.set(x, DECK + 3.5, z); dock.add(m);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.14), glow(0xb8ad96)); head.position.set(x, DECK + 7.05, z); head.lookAt(0, 0, 0); dock.add(head); }
  }

  // scaffold gantry riding to the build line
  const gantry = new THREE.Group(); dock.add(gantry);
  { const steel = mat(0x7c8da0, { metalness: 0.7, roughness: 0.4 });
    for (const x of [-5.2, 5.2]) for (const z of [-0.3, 0.3]) { const c = cyl(0.06, 3.6, steel, 6); c.position.set(x, DECK + 1.8, z); gantry.add(c); }
    for (const x of [-5.2, 5.2]) for (let y = DECK + 0.3; y < 2.4; y += 0.55) { const b = boxM(0.05, 0.05, 0.66, steel); b.position.set(x, y, 0); gantry.add(b); }
    for (const z of [-0.3, 0.3]) { const t = boxM(10.5, 0.12, 0.12, steel); t.position.set(0, 2.45, z); gantry.add(t); }
    for (let x = -5; x <= 5; x += 0.7) { const b = boxM(0.05, 0.05, 0.62, steel); b.position.set(x, 2.45, 0); gantry.add(b); }
    for (const s of [-1, 1]) { const walk = boxM(3.6, 0.07, 0.75, 0x46546a, { metalness: 0.6 }); walk.position.set(s * 3.35, 1.25, 0); gantry.add(walk);
      const rail = boxM(3.6, 0.04, 0.04, 0xfeda75); rail.position.set(s * 3.35, 1.75, -0.36); gantry.add(rail); } }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.035, 0.035), glow(0x3fe3f2)); beam.position.y = 2.2; gantry.add(beam);
  const lamps = [-5.2, 5.2].map(x => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow(0xfa7e1e)); l.position.set(x, 3.75, 0); gantry.add(l); return l; });
  hitBox(10.6, 3.6, 0.9, new THREE.Vector3(0, 0.9, 0), gantry, { key: "gantry", lift: 4.3 });

  // robot welding arms on the gantry, always at work
  const arms = [];
  for (const s of [-1, 1]) {
    const base = new THREE.Group(); base.position.set(s * 1.75, 1.29, 0); gantry.add(base);
    base.add(cyl(0.16, 0.18, 0x2a2f3a));
    const yaw = new THREE.Group(); yaw.position.y = 0.1; base.add(yaw);
    const sh = new THREE.Group(); yaw.add(sh);
    const up = boxM(0.13, 0.85, 0.13, 0xfa7e1e); up.position.y = 0.42; sh.add(up);
    const el2 = new THREE.Group(); el2.position.y = 0.85; sh.add(el2);
    el2.add(mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(0x2a2f3a)));
    const fore = boxM(0.1, 0.75, 0.1, 0xfa7e1e); fore.position.y = 0.37; el2.add(fore);
    const tip = new THREE.Group(); tip.position.y = 0.78; el2.add(tip);
    const torch = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glow(0xd8fbff)); tip.add(torch);
    const light = new THREE.PointLight(0x9fefff, 0, 5, 2); tip.add(light);
    arms.push({ s, yaw, sh, el2, tip, torch, light, ph: s > 0 ? 0 : 1.7 });
    hitBox(0.6, 1.8, 0.6, new THREE.Vector3(0, 0.8, 0), base, { key: "crew", role: "robot" });
  }

  // little people: hi-vis vests, white helmets
  const crew = [];
  function person(vest, role, parent, at, face) {
    const g = new THREE.Group();
    const legs = boxM(0.16, 0.24, 0.1, 0x1d2430); legs.position.y = 0.12;
    const body = boxM(0.22, 0.24, 0.13, vest); body.position.y = 0.36;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.03, 0.135), glow(0xe8ffd0)); stripe.position.y = 0.33;
    const head = boxM(0.13, 0.13, 0.13, 0xe9c3a0); head.position.y = 0.55;
    const hat = boxM(0.16, 0.06, 0.16, 0xf4f4f0); hat.position.y = 0.64;
    const arm = boxM(0.06, 0.06, 0.22, vest); arm.position.set(0.12, 0.38, 0.1);
    const torch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.08), glow(0xd8fbff)); torch.position.set(0.12, 0.38, 0.24);
    g.add(legs, body, stripe, head, hat, arm, torch);
    g.position.copy(at); g.rotation.y = face || 0; g.scale.setScalar(1.35); parent.add(g);
    torch.visible = role === "welder";
    const c = { g, arm, torch, role, home: at.clone(), phase: Math.random() * 6 };
    crew.push(c);
    hitBox(0.55, 0.85, 0.55, new THREE.Vector3(0, 0.4, 0), g, { key: "crew", role, crew: c });
    return c;
  }
  person(0xfa7e1e, "welder", gantry, new THREE.Vector3(-3.0, 1.29, 0.12), Math.PI / 2);
  person(0xd62976, "welder", gantry, new THREE.Vector3(3.0, 1.29, 0.12), -Math.PI / 2);
  person(0xfa7e1e, "inspector", dock, new THREE.Vector3(-4.3, DECK, 5.5), 0).walk = [new THREE.Vector3(-4.3, DECK, 5.5), new THREE.Vector3(-4.3, DECK, -6)];
  person(0xfeda75, "safety", dock, new THREE.Vector3(4.4, DECK, -5), 0).walk = [new THREE.Vector3(4.4, DECK, -5), new THREE.Vector3(4.4, DECK, 5)];
  person(0x962fbf, "rigger", dock, new THREE.Vector3(-6.0, DECK, 9.4), Math.PI * 0.9);
  person(0x4f5bd5, "spotter", dock, new THREE.Vector3(7.0, DECK, 6.0), Math.PI);
  person(0xf4f4f0, "foreman", dock, new THREE.Vector3(-6.6, DECK, 6.0), Math.PI * 0.8);

  // tower cranes
  function crane(at, key, jibLen, phase, baseRot) {
    const g = new THREE.Group(); g.position.copy(at); dock.add(g);
    const H = 8.5, w = 0.5, yel = mat(0xfeda75, { metalness: 0.4, roughness: 0.5 });
    for (const [x, z] of [[-w, -w], [w, -w], [w, w], [-w, w]]) { const c = cyl(0.05, H, yel, 6); c.position.set(x, H / 2, z); g.add(c); }
    const v = []; for (let y = 0; y < H; y += 0.55) v.push(-w, y, -w, w, y + 0.55, -w, w, y, w, -w, y + 0.55, w, -w, y, w, -w, y + 0.55, -w, w, y, -w, w, y + 0.55, w);
    g.add(lineMesh(v, 0xd9b85e));
    const foot = boxM(1.8, 0.35, 1.8, 0x3a4658); foot.position.y = 0.17; g.add(foot);
    const top = new THREE.Group(); top.position.y = H; g.add(top);
    const jib = boxM(jibLen + 2.6, 0.08, 0.45, yel); jib.position.set((jibLen - 2.6) / 2, 0, 0); top.add(jib);
    const jv = []; for (let x = -2.6; x < jibLen; x += 0.5) jv.push(x, 0, -0.22, x + 0.5, 0.5, 0, x, 0, 0.22, x + 0.5, 0.5, 0, x, 0.5, 0, x + 0.5, 0.5, 0);
    jv.push(0, 0.5, 0, 0, 1.6, 0, 0, 1.6, 0, jibLen * 0.7, 0.5, 0, 0, 1.6, 0, -2.4, 0.5, 0); top.add(lineMesh(jv, 0xd9b85e));
    const cab = boxM(0.7, 0.6, 0.7, yel); cab.position.set(0.7, -0.35, 0.6); top.add(cab);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.5), glow(0x9fefff)); win.position.set(1.06, -0.3, 0.6); top.add(win);
    const cw = boxM(1.0, 0.7, 0.8, 0x5b6b7d); cw.position.set(-2.2, -0.3, 0); top.add(cw);
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xff2a2a)); red.position.set(jibLen, 0.15, 0); top.add(red);
    const trolley = new THREE.Group(); top.add(trolley); trolley.add(boxM(0.4, 0.15, 0.4, 0x2a2f3a));
    const cable = lineMesh([0, 0, 0, 0, -1, 0], 0xc9d3de); trolley.add(cable);
    const load = new THREE.Group(); trolley.add(load);
    const crate = boxM(0.9, 0.06, 0.9, 0xd62976, { metalness: 0.6, roughness: 0.3 }); load.add(crate);
    const c2 = boxM(0.9, 0.06, 0.9, 0xfa7e1e, { metalness: 0.6, roughness: 0.3 }); c2.position.y = 0.08; load.add(c2);
    hitBox(1.8, H + 1, 1.8, new THREE.Vector3(0, (H + 1) / 2, 0), g, { key, lift: H + 2.4 });
    hitBox(jibLen + 2.6, 1.4, 1.2, new THREE.Vector3((jibLen - 2.6) / 2, 0.4, 0), top, { key });
    hitBox(1.1, 0.6, 1.1, new THREE.Vector3(0, 0, 0), load, { key });
    return { g, top, trolley, cable, load, red, jibLen, phase, baseRot };
  }
  const cranes = [crane(new THREE.Vector3(-8.0, DECK, -2.5), "crane1", 6.5, 0, -0.35), crane(new THREE.Vector3(8.2, DECK, 2.8), "crane2", 6.0, 2.2, Math.PI + 0.35)];

  // supply depot and the hauler
  const depot = new THREE.Group(); depot.position.set(7.2, DECK, -8.2); dock.add(depot);
  for (let i = 0; i < 6; i++) { const c = boxM(0.9, 0.06, 0.9, [0xd62976, 0xfa7e1e, 0x962fbf, 0xfeda75, 0x4f5bd5, 0xd62976][i], { metalness: 0.6, roughness: 0.3 }); c.position.set((i % 2) * 1.0 - 0.5, 0.05 + Math.floor(i / 2) * 0.08, 0); depot.add(c); }
  hitBox(2.2, 0.8, 1.4, new THREE.Vector3(0, 0.3, 0), depot, { key: "crane1" });
  const hauler = new THREE.Group(); dock.add(hauler);
  { const chs = boxM(1.0, 0.35, 2.0, 0xfeda75); chs.position.y = 0.45; hauler.add(chs);
    const cab = boxM(0.95, 0.55, 0.6, 0xf2f2ee); cab.position.set(0, 0.85, -0.65); hauler.add(cab);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, 0.05), glow(0x9fefff)); ws.position.set(0, 0.92, -0.96); hauler.add(ws);
    for (let i = 0; i < 4; i++) { const c = boxM(0.4, 0.3, 0.4, [0xd62976, 0xfa7e1e, 0x962fbf, 0xfeda75][i]); c.position.set(i % 2 ? 0.22 : -0.22, 0.8, 0.15 + Math.floor(i / 2) * 0.45); hauler.add(c); }
    for (const [x, z] of [[-0.4, -0.7], [0.4, -0.7], [-0.4, 0.7], [0.4, 0.7]]) { const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), glow(0x3fe3f2)); pad.position.set(x, 0.2, z); hauler.add(pad); }
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.04), glow(0xfff2d8)); hl.position.set(0, 0.5, -1.02); hauler.add(hl);
    hitBox(1.4, 1.5, 2.4, new THREE.Vector3(0, 0.7, 0), hauler, { key: "hauler", lift: 1.9 }); }
  const route = t => { const L = [[-6.6, -10], [6.6, -10], [6.6, 10], [-4.6, 10], [-4.6, 3], [-6.6, 3]]; const n = L.length; t = ((t % 1) + 1) % 1; const seg = Math.floor(t * n), f = t * n - seg, a = L[seg], b = L[(seg + 1) % n]; return new THREE.Vector3(lerp(a[0], b[0], f), DECK, lerp(a[1], b[1], f)); };

  // drones ferrying the next shift's panels from the depot to the hull
  const drones = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); world.add(g);
    g.add(boxM(0.36, 0.1, 0.36, 0xeef1f4, { metalness: 0.5, roughness: 0.3 }));
    const rotors = [];
    for (const [x, z] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) { const r = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), new THREE.MeshBasicMaterial({ color: 0x8fa3b8, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.07, z); g.add(r); rotors.push(r); }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), glow(0x3fe3f2)); eye.position.set(0, 0, -0.19); g.add(eye);
    const cargo = boxM(0.32, 0.04, 0.32, 0xd62976, { metalness: 0.6, roughness: 0.3 }); cargo.position.y = -0.12; g.add(cargo);
    drones.push({ g, rotors, cargo, ph: i * 4.1, beep: -1 });
    hitBox(0.7, 0.4, 0.7, new THREE.Vector3(0, 0, 0), g, { key: "drone" });
  }

  // mission control, comms dish, hangar
  const mc = new THREE.Group(); mc.position.set(-8.6, DECK, 7.4); dock.add(mc);
  { const b = boxM(2.6, 1.6, 2.0, 0x2c3846); b.position.y = 0.8; mc.add(b);
    const w = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.3, 2.02), glow(0x3fe3f2)); w.position.y = 1.15; mc.add(w);
    const t = boxM(1.4, 0.8, 1.2, 0x2c3846); t.position.y = 2.0; mc.add(t);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 1.22), glow(0xfeda75)); tw.position.y = 2.12; mc.add(tw);
    const ant = cyl(0.03, 1.2, 0xdfe6ee, 6); ant.position.y = 3.0; mc.add(ant);
    const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glow(0xff2a2a)); tipL.position.y = 3.65; mc.add(tipL); mc.userData.tip = tipL;
    hitBox(2.8, 2.6, 2.2, new THREE.Vector3(0, 1.3, 0), mc, { key: "control", lift: 4.2 }); }
  const dish = new THREE.Group(); dish.position.set(-8.8, DECK, 10.6); dock.add(dish);
  { const m = cyl(0.05, 1.3, 0xdfe6ee, 6); m.position.y = 0.65; dish.add(m);
    const d = mesh(new THREE.SphereGeometry(0.8, 20, 8, 0, Math.PI * 2, 0, Math.PI / 3), mat(0xe8e8e4, { side: THREE.DoubleSide, metalness: 0.3 }));
    d.position.y = 1.5; d.rotation.x = Math.PI * 0.72; dish.add(d); dish.userData.d = d;
    hitBox(1.7, 2.4, 1.7, new THREE.Vector3(0, 1.2, 0), dish, { key: "favs", lift: 2.8 }); }
  const hangar = new THREE.Group(); hangar.position.set(8.8, DECK, 8.6); dock.add(hangar);
  { const shell = mesh(new THREE.CylinderGeometry(1.4, 1.4, 3.0, 24, 1, false, 0, Math.PI), mat(0x4a5868, { side: THREE.DoubleSide, metalness: 0.6 }));
    shell.rotation.set(0, Math.PI / 2, Math.PI / 2); hangar.add(shell);
    const door = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20, 0, Math.PI), glow(0x2a1a3a)); door.position.z = -1.49; door.rotation.y = Math.PI; hangar.add(door);
    for (let i = 0; i < HELD; i++) { const c = boxM(0.4, 0.4, 0.4, 0x962fbf); c.position.set(-1.0 + i * 0.5, 0.2, -2.0); hangar.add(c); }
    hitBox(3.2, 1.7, 4.4, new THREE.Vector3(0, 0.7, -0.6), hangar, { key: "hangar", lift: 2.2 }); }

  // space: stars, a planet below with an atmosphere
  const space = new THREE.Group(); scene.add(space);
  { const g = new THREE.BufferGeometry(), sp = [];
    for (let i = 0; i < 1400; i++) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 180, q = Math.sqrt(1 - u * u); sp.push(r * q * Math.cos(a), r * u, r * q * Math.sin(a)); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, fog: false }))); }
  const planet = new THREE.Mesh(new THREE.SphereGeometry(80, 64, 32), new THREE.MeshStandardMaterial({ color: 0x1d4466, roughness: 0.9, metalness: 0, fog: false }));
  planet.position.set(40, -118, -70); space.add(planet);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(84, 64, 32), new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(0x4fd8ff) } }, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(vN, vV)), 3.); gl_FragColor = vec4(c * f * 1.4, 1.); }" }));
  atmo.position.copy(planet.position); space.add(atmo);

  // ---------- sparks: additive, they fall, bounce off the deck and fade ----------
  const SPN = 1400, spPos = new Float32Array(SPN * 3).fill(999), spLife = new Float32Array(SPN).fill(1), spVel = Array.from({ length: SPN }, () => new THREE.Vector3());
  const spG = new THREE.BufferGeometry(); spG.setAttribute("position", new THREE.BufferAttribute(spPos, 3)); spG.setAttribute("life", new THREE.BufferAttribute(spLife, 1));
  const spMat = new THREE.ShaderMaterial({ uniforms: { pr: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float life; uniform float pr; varying float vL; void main(){ vL = life; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = pr * (1.5 + 28. * (1. - life) / -mv.z); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "varying float vL; void main(){ if (vL >= 1.) discard; vec2 c = gl_PointCoord - .5; if (dot(c, c) > .25) discard; vec3 col = mix(vec3(1., 1., .92), vec3(1., .42, .08), vL); gl_FragColor = vec4(col * (1.3 - vL), 1.); }" });
  const sparks = new THREE.Points(spG, spMat); sparks.frustumCulled = false; world.add(sparks);
  let spI = 0; const tmpW = new THREE.Vector3(), tmpL = new THREE.Vector3();
  function emit(worldPos, n, power = 2.6, up = 0.5) {
    const lp = world.worldToLocal(tmpL.copy(worldPos));
    for (let k = 0; k < n; k++) { spPos[spI * 3] = lp.x; spPos[spI * 3 + 1] = lp.y; spPos[spI * 3 + 2] = lp.z; spLife[spI] = Math.random() * 0.15; spVel[spI].set(Math.random() - 0.5, Math.random() * 0.8 + up - 0.4, Math.random() - 0.5).multiplyScalar(power); spI = (spI + 1) % SPN; }
  }

  // launch: plasma and speed lines
  const plasma = new THREE.Group(); ship.add(plasma); plasma.visible = false;
  for (const [x, y, r, z] of [[-2.3, 0.05, 0.42, 4.47], [2.3, 0.05, 0.42, 4.47], [0, 0.2, 0.36, 4.72]]) {
    const o = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, 4.5, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xd62976, side: THREE.DoubleSide, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    o.rotation.x = -Math.PI / 2; o.position.set(x, y, z + 2.25); plasma.add(o);
    const i = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, 2.4, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe2a0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    i.rotation.x = -Math.PI / 2; i.position.set(x, y, z + 1.2); plasma.add(i);
  }
  const engineLight = new THREE.PointLight(0xff4f9a, 0, 18, 2); engineLight.position.set(0, 0.2, 6); ship.add(engineLight);
  const SLN = 80, slG = new THREE.BufferGeometry(), slP = new Float32Array(SLN * 6);
  const slD = Array.from({ length: SLN }, () => ({ x: (Math.random() - 0.5) * 18, y: Math.random() * 7 - 2, z: Math.random() * 30 - 20 }));
  slG.setAttribute("position", new THREE.BufferAttribute(slP, 3));
  const speed = new THREE.LineSegments(slG, new THREE.LineBasicMaterial({ color: 0xffffff })); speed.visible = false; world.add(speed);

  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0xffffff }));
  outline.matrixAutoUpdate = false; outline.visible = false; ship.add(outline);
  // ================= state: how many panels are on, the launch =================
  let K = 0, fly = [], flyStart = 0, launchT = 0, gantryZ = 4.5;
  const pointLights = arms.map(a => a.light);
  // panels on: k of TOTAL. Going forward with animate, the new ones (the last
  // CAP of them) fly in from off the hull and glow; going back is instant.
  function setPanels(k, animate, now = performance.now()){
    k = Math.max(0, Math.min(TOTAL, Math.round(k)));
    const grew = k - K, g = animate && grew > 0 ? Math.min(CAP, grew) : 0, hs = k - g;
    K = k;
    built.count = hs; ghost.count = TOTAL - hs; hotStart = hs;
    details.forEach(x => { x.obj.visible = k > x.at; if (x.gh) x.gh.visible = !x.obj.visible; });
    fly = []; hot.count = g;
    const gap = g ? Math.min(110, 900 / g) : 0;
    for (let i = hs; i < k; i++){ const p = P[i], n = i - hs; fly.push({ p, k: n, gap, from: p.pos.clone().add(new THREE.Vector3((p.pos.x >= 0 ? 1 : -1) * (1.5 + (n % 4)), 3 + (n % 5) * 0.6, -1 - (n % 3))) }); }
    flyStart = now;
  }
  function launch(now = performance.now()){ if (launchT) return; launchT = now; plasma.visible = speed.visible = true; engineLight.intensity = 0; }
  function land(){ launchT = 0; plasma.visible = speed.visible = false; engineLight.intensity = 0; ship.position.set(0, 0, 0); }

  // ================= the frame (the ship page's loop, minus camera and render) =================
  const ease = t => 1 - Math.pow(1 - t, 3), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const DEPOT = new THREE.Vector3(7.2, DECK + 0.6, -8.2);
  const PER = 25;
  let haulT = 0.05, nextArc = 0, nextCrew = 0;
  const frontPanel = k => P[Math.min(TOTAL - 1, Math.max(0, k))];
  // returns true while something is still settling (panels flying, the launch)
  function update(T, dt, now){
    const building = !launchT && K < TOTAL;
    const frontK = K;
    let busy = false;

    // panels flying in
    let any = false;
    fly.forEach((f, i) => {
      const t = Math.min(1, Math.max(0, (now - flyStart - f.k * f.gap) / 850));
      if (t >= 1 && !f.landed) { f.landed = true; emit(ship.localToWorld(tmp.copy(f.p.pos)), 14, 3); if (f.k % 3 === 0) weldSnd(); }
      if (t < 1) busy = true;
      const e = ease(t); tmp.lerpVectors(f.from, f.p.pos, e); hot.setMatrixAt(i, place(f.p, 1 + (1 - e) * 0.8, tmp)); any = true;
    });
    if (any) hot.instanceMatrix.needsUpdate = true;
    hot.material.color.setHSL(0.52, 1, 0.62 + Math.sin(T * 3) * 0.08);

    // gantry to the build line
    // the gantry rides the build line, and rolls back off the nose once the
    // hull is sealed
    const target = launchT || K >= TOTAL ? 9 : K === 0 ? 4.6 : frontPanel(frontK - 1).z;
    gantryZ += (target - gantryZ) * Math.min(1, dt * 2.5); gantry.position.z = gantryZ;
    if (Math.abs(target - gantryZ) > 0.01) busy = true;
    beam.position.y = 2.2 + Math.sin(T * 4) * 0.08;
    lamps.forEach(l => l.visible = Math.floor(T * 2) % 2 === 0);
    mc.userData.tip.visible = Math.floor(T * 1.3) % 2 === 0;
    cranes.forEach(c => c.red.visible = Math.floor(T * 1.1 + c.phase) % 2 === 0);
    navL.visible = navR.visible = Math.floor(T * 1.6) % 3 !== 0;

    // robot arms weld the next panels; arcs flash and throw sparks
    arms.forEach(a => {
      const w = Math.sin(T * 0.9 + a.ph);
      a.yaw.rotation.y = Math.sin(T * 0.37 + a.ph) * 0.5;
      a.sh.rotation.z = a.s * (0.75 + 0.18 * w);
      a.el2.rotation.z = a.s * (1.05 + 0.25 * Math.sin(T * 1.3 + a.ph));
      const arc = building && Math.sin(T * 7 + a.ph * 3) > -0.2;
      a.torch.visible = arc; a.light.intensity = arc ? (1.2 + Math.random() * 1.6) * PI : 0;
      if (arc && dt) { a.tip.getWorldPosition(tmpW); if (Math.random() < 0.7) emit(tmpW, 2, 2.2, 0.3); }
    });
    if (building && dt && T > nextArc) { nextArc = T + 0.35 + Math.random() * 0.6; arcSnd(); }
    crew.forEach(c => {
      if (c.role === "welder") { c.arm.rotation.x = Math.sin(T * 9 + c.phase) * 0.25; c.torch.visible = building && Math.sin(T * 13 + c.phase) > 0; }
      let y = c.home.y;
      if (c.walk) { const s = (Math.sin(T * 0.25 + c.phase) + 1) / 2; c.g.position.lerpVectors(c.walk[0], c.walk[1], s); c.g.rotation.y = Math.cos(T * 0.25 + c.phase) > 0 ? Math.PI : 0; y = DECK + Math.abs(Math.sin(T * 7 + c.phase)) * 0.04; }
      if (launchT) y = (c.walk ? DECK : c.home.y) + Math.abs(Math.sin(T * 6 + c.phase)) * 0.35;
      c.g.position.y = y;
    });
    if (building && dt && T > nextCrew) { nextCrew = T + 0.2 + Math.random() * 0.4; const ws = crew.filter(c => c.torch.visible); const w = ws[Math.floor(Math.random() * ws.length)]; if (w) emit(w.torch.getWorldPosition(tmpW), 4, 1.8); }

    // drones: depot → next panel → hold for welding → back
    drones.forEach((d, i) => {
      const cyc = 13, t = ((T + d.ph) % cyc), n = Math.floor((T + d.ph) / cyc);
      const p = frontPanel(frontK + ((n * 3 + i) % Math.max(1, Math.min(PER, TOTAL - frontK))));
      const tgt = ship.localToWorld(tmp2.copy(p.pos).addScaledVector(p.nrm, 0.45)); world.worldToLocal(tgt);
      let pos;
      if (!building) { pos = tmp.set(DEPOT.x - 1 + i, DEPOT.y + 0.4 + Math.sin(T + i) * 0.05, DEPOT.z + 1.2); d.cargo.visible = false; }
      else if (t < 4.5) { const e = ease(t / 4.5); pos = tmp.lerpVectors(DEPOT, tgt, e); pos.y += Math.sin(e * Math.PI) * 3.2; d.cargo.visible = true; d.cargo.scale.setScalar(1); }
      else if (t < 8) { pos = tmp.copy(tgt); pos.y += Math.sin(T * 6 + i) * 0.03; d.cargo.scale.setScalar(Math.max(0.05, 1 - (t - 4.5) / 3.5)); if (dt && Math.random() < 0.35) emit(world.localToWorld(tmpW.copy(tgt)), 2, 1.6); if (d.beep !== n) { d.beep = n; if (dt) droneBeep(); } }
      else if (t < 12) { const e = ease((t - 8) / 4); pos = tmp.lerpVectors(tgt, DEPOT, e); pos.y += Math.sin(e * Math.PI) * 3.2; d.cargo.visible = false; }
      else { pos = tmp.copy(DEPOT); pos.y += (1 - (t - 12)) * 0.3; d.cargo.visible = true; d.cargo.scale.setScalar(1); }
      d.g.position.copy(pos);
      d.g.rotation.y = Math.atan2(tgt.x - DEPOT.x, tgt.z - DEPOT.z) + (t > 8 && t < 12 ? Math.PI : 0);
      d.rotors.forEach((r, k) => r.rotation.z = T * 40 + k);
    });

    // cranes swing and lift, hauler loops, dish turns
    cranes.forEach(c => {
      c.top.rotation.y = c.baseRot + Math.sin(T * 0.12 + c.phase) * 0.7;
      c.trolley.position.set(c.jibLen * (0.55 + 0.35 * Math.sin(T * 0.21 + c.phase)), 0, 0);
      const drop = 3.5 + 2.2 * Math.sin(T * 0.33 + c.phase); c.load.position.y = -drop; c.cable.scale.y = drop - 0.1;
      const lowNow = Math.sin(T * 0.33 + c.phase) < -0.995; if (lowNow && !c.low && dt) craneClank(); c.low = lowNow;
    });
    if (!launchT) { haulT = 0.05 + T * 0.01 * 0.6; const p = route(haulT), q = route(haulT + 0.004); hauler.position.copy(p); hauler.position.y += 0.06 * Math.sin(T * 3); hauler.lookAt(q.x, hauler.position.y, q.z); hauler.rotateY(Math.PI); }
    dish.userData.d.rotation.z = Math.sin(T * 0.3) * 0.6;
    cores.forEach((c, i) => c.material.color.setHSL(i % 2 ? 0.11 : 0.92, 1, (i % 2 ? 0.72 : 0.5) + Math.sin(T * 2 + i) * 0.05));
    holoMat3D.opacity = 0.13 + Math.sin(T * 2.2) * 0.03 + (dt && Math.random() < 0.02 ? 0.06 : 0);
    planet.rotation.y = T * 0.004 * 0.6;

    // sparks physics
    for (let i = 0; i < SPN; i++) {
      if (spLife[i] >= 1) continue;
      busy = true;
      spLife[i] += dt * 1.3; const v = spVel[i]; v.y -= dt * 7;
      spPos[i * 3] += v.x * dt; spPos[i * 3 + 1] += v.y * dt; spPos[i * 3 + 2] += v.z * dt;
      if (spPos[i * 3 + 1] < DECK) { spPos[i * 3 + 1] = DECK; v.y *= -0.35; v.x *= 0.6; v.z *= 0.6; }
    }
    spG.attributes.position.needsUpdate = true; spG.attributes.life.needsUpdate = true;

    // launch: it holds 1.4s on full thrust, then goes
    let go = 0;
    if (launchT) {
      busy = true;
      const t = (now - launchT) / 1000; go = t < 1.4 ? 0 : Math.pow(t - 1.4, 2) * 2.2;
      ship.position.z = -go; ship.position.y = go * 0.12; engineLight.intensity = Math.min(1, t / 1.4) * 6 * PI;
      plasma.scale.set(1, 1, Math.min(1, t / 1.4) * (0.85 + Math.sin(now * 0.06) * 0.08 + Math.random() * 0.12));
      const sl = slG.attributes.position.array, v = 10 + go * 2;
      slD.forEach((s, i) => { s.z += dt * v; if (s.z > 10) s.z -= 30; sl.set([s.x, s.y, s.z, s.x, s.y, s.z + 0.4 + Math.min(3, go * 0.2)], i * 6); });
      slG.attributes.position.needsUpdate = true;
    }
    return { busy, go, t: launchT ? (now - launchT) / 1000 : 0 };
  }

  // the panel under a ray (built, still to come, or flying in), or -1
  function pick(ray){
    const hitsNow = ray.intersectObjects([built, ghost, hot], false);
    for (const h of hitsNow){
      if (h.instanceId == null) continue;
      if (h.object === built) return h.instanceId;
      if (h.object === hot) return hotStart + h.instanceId;
      if (h.object === ghost) return TOTAL - 1 - h.instanceId;
    }
    return -1;
  }
  // the ship page's Pixel mode: a solid hologram (additive glass dithers to
  // mush), no planet, no fog
  function setPixel(on){
    ghost.material = on ? holoMatPx : holoMat3D;
    [canG, ...details.map(d => d.gh).filter(Boolean)].forEach(g => g.material = on ? holoMatPx : holoMat3D);
    space.visible = !on; scene.fog.density = on ? 0 : 0.012;
  }
  function outlinePanel(k){
    if (k < 0){ outline.visible = false; return; }
    outline.matrix.copy(place(P[k], 1.08, null, 0.1)); outline.visible = true;
  }
  return { world, ship, P, setPanels, launch, land, update, pick, setPixel, outlinePanel,
    get k(){ return K; }, get launched(){ return !!launchT; }, lights: pointLights };
}
