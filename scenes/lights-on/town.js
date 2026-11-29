// Everything round the McCallister plot: the near neighbours either side
// (clapboard, lit windows, strings along the eaves), the town rising up the
// hill behind (instanced houses with snowy slate roofs, tiny lit windows and
// strings of far lights), the church with its lit stained glass top right,
// and the far trees.
import * as THREE from 'three';
import { mat4, snowyColours } from '../kit/geo.js';
import { rng, canvas, rgb, tex } from '../kit/tex.js';
import { lam, patch, SNOW } from './materials.js';
import { tree, fir } from './trees.js';

const PI = Math.PI;
// the church's front corner: top right of the picture in every shape
const CHURCH = [25, -15];

// the hill the town climbs: flat to z = -16, then steepening
export function hill(x, z){
  const s = Math.max(0, -z - 16);
  return s * s / (s + 14) * .34 + (s > 0 ? Math.sin(x * .07 + 1.3) * Math.sin(z * .05) * Math.min(1, s / 20) * 1.4 : 0);
}

// a near neighbour: clapboard on a stone footing, white trim, sashes, a door
// with a little porch, a gable roof (ridge along x, or a front gable)
function clapHouse(ctx, o){
  const { b, M, G, bulbs } = ctx;
  const { x, z, w, d, h, mat, front = false, door = 0, yaw = 0 } = o;
  const R = mat4(x, 0, z, yaw);
  const hw = w / 2;
  // body, front wall at local z = 0
  b.box(mat, -hw, hw, .3, h, -d, 0, R);
  b.box(M.stone, -hw - .05, hw + .05, 0, .32, -d - .05, .05, R);
  for (const sx of [-1, 1]) b.box(M.trim, sx * hw - .1, sx * hw + .1, .3, h, -.12, .02, R);
  b.box(M.trim, -hw - .1, hw + .1, h - .18, h, -d - .1, .1, R);
  const pitch = front ? .75 : .62;
  if (front){
    // ridge running back from the street: the gable faces us
    const ph = hw * pitch * 1.2;
    b.gableRoof(M.slate, 0, hw + .45, h, h + ph, -d - .4, .5, R);
    b.gable(mat, hw, ph, .1, mat4(0, h, -.1).premultiply(R));
    b.gable(mat, hw, ph, .1, mat4(0, h, -d).premultiply(R));
    ctx.windowAt(mat4(0, h + ph * .38, .0).premultiply(R), .38, .42, { glass: G.small, bulbs: false, lintel: false });
    bulbs.line([new THREE.Vector3(-hw - .45, h - .05, .55), new THREE.Vector3(0, h + ph + .1, .55), new THREE.Vector3(hw + .45, h - .05, .55)].map(v => v.applyMatrix4(R)), { sp: .32 });
  } else {
    const ph = d / 2 * pitch;
    const rot = mat4(0, 0, -d / 2, PI / 2).premultiply(R);
    b.gableRoof(M.slate, 0, d / 2 + .45, h, h + ph, -hw - .4, hw + .4, rot);
    for (const sx of [-1, 1]) b.gable(mat, d / 2, ph, .1, mat4(sx * (hw - .05), h, -d / 2, PI / 2).premultiply(R));
    bulbs.line([new THREE.Vector3(-hw - .4, h - .1, .5), new THREE.Vector3(hw + .4, h - .1, .5)].map(v => v.applyMatrix4(R)), { sp: .3 });
  }
  // windows: two storeys, shuttered, lit at random
  const cols = Math.max(2, Math.round(w / 2.6)), up = h * .72, dn = h * .3;
  for (let i = 0; i < cols; i++){
    const wx = -hw + w * (i + .5) / cols;
    ctx.windowAt(mat4(wx, up, 0).premultiply(R), .42, .62, { shutters: true, bulbs: false, lintel: false, glass: G.sash });
    if (Math.abs(wx - door) > 1.2) ctx.windowAt(mat4(wx, dn + .3, 0).premultiply(R), .45, .75, { shutters: true, bulbs: false, lintel: false });
  }
  // a brick chimney through the roof, snow on its cap, smoke from some
  const cx = front ? -hw * .5 : hw * .55, cz = front ? -d * .68 : -d / 2 + .55;
  const top = front ? h + hw * pitch * 1.2 + .55 : h + d / 2 * pitch + .75;
  b.box(M.brickDk, cx - .35, cx + .35, h, top, cz - .35, cz + .35, R);
  b.box(M.stone, cx - .42, cx + .42, top, top + .12, cz - .42, cz + .42, R);
  b.box(M.snow, cx - .38, cx + .38, top + .12, top + .17, cz - .38, cz + .38, R);
  if (o.smoke) (ctx.chimneys = ctx.chimneys || []).push(new THREE.Vector3(cx, top + .25, cz).applyMatrix4(R));
  // the door and a small gabled porch with a lantern
  b.box(M.door, door - .45, door + .45, .3, 2.4, -.02, .04, R);
  b.box(M.trim, door - .9, door + .9, 2.7, 2.85, 0, 1.4, R);
  for (const sx of [-1, 1]) b.cyl(M.trim, .07, .07, 2.4, door + sx * .78, .3, 1.25, 6, R);
  b.gableRoof(M.slate, door, 1.05, 2.85, 3.45, 0, 1.6, R);
  b.box(M.stone, door - 1, door + 1, 0, .3, 0, 1.5, R);
  b.box(M.lantern, door + .6, door + .75, 1.9, 2.15, .02, .17, R);
  bulbs.add(new THREE.Vector3(door + .68, 2.02, .2).applyMatrix4(R), 970 + x, 2, .9, [1, .74, .5]);
  // a wreath on the door
  const wr = new THREE.TorusGeometry(.18, .06, 5, 12); wr.translate(door, 1.75, .1);
  b.put(M.green, wr, R);
}

// the facade the far houses wear: clapboard, three windows by two, a white
// frame; emissive mask = the panes
function townFacade(){
  const W = 128, H = 64;
  const make = (wall, pane, frame) => {
    const c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    if (wall !== '#000') for (let y = 0; y < H; y += 4){ g.fillStyle = rgb(.7, .7, .72); g.fillRect(0, y + 3, W, 1); }
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++){
      const x0 = k * 32 + 10, y0 = r * 32 + 8;
      if (frame){ g.fillStyle = frame; g.fillRect(x0 - 2, y0 - 2, 16, 20); }
      g.fillStyle = pane; g.fillRect(x0, y0, 12, 16);
      if (frame){ g.fillStyle = frame; g.fillRect(x0, y0 + 7, 12, 2); g.fillRect(x0 + 5, y0, 2, 16); }
    }
    return c;
  };
  const map = tex(make(rgb(.92, .92, .92), rgb(.03, .035, .045), rgb(1, 1, 1)), false);
  const em = tex(make('#000', '#fff', '#000'), false);
  return { map, em };
}
function stainedGlass(){
  const W = 64, H = 128, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  // a pointed arch of coloured panes in lead
  g.save();
  g.beginPath(); g.moveTo(2, H); g.lineTo(2, 40); g.quadraticCurveTo(2, 4, 32, 1); g.quadraticCurveTo(62, 4, 62, 40); g.lineTo(62, H); g.closePath(); g.clip();
  const cols = [[.9, .12, .1], [.15, .3, 1], [1, .75, .2], [.2, .7, .3], [.7, .2, .8]];
  const r = rng(21);
  for (let y = 0; y < H; y += 10) for (let x = 0; x < W; x += 10){
    const cc = cols[Math.floor(r() * cols.length)];
    g.fillStyle = rgb(...cc); g.fillRect(x + 1, y + 1, 8, 8);
  }
  // a rose and mullions
  g.fillStyle = '#000'; g.fillRect(30, 0, 4, H); g.fillRect(0, 60, W, 3);
  g.beginPath(); g.arc(32, 36, 16, 0, 2 * PI); g.fillStyle = rgb(1, .8, .3); g.fill();
  g.strokeStyle = '#000'; g.lineWidth = 2;
  for (let k = 0; k < 8; k++){ g.beginPath(); g.moveTo(32, 36); g.lineTo(32 + 16 * Math.cos(k * PI / 4), 36 + 16 * Math.sin(k * PI / 4)); g.stroke(); }
  g.restore();
  return tex(c, false);
}

export function buildTown(ctx){
  const { b, M, scene, bulbs, twigs } = ctx;
  const r = rng(77);

  // ---- the near neighbours
  clapHouse(ctx, { x: -25.5, z: -1, w: 8.4, d: 8, h: 5.6, mat: M.clapSage, front: true, door: -1.4, smoke: true });
  clapHouse(ctx, { x: 23.5, z: -1.5, w: 10.5, d: 8, h: 5.8, mat: M.clapBlue, door: -2.6, smoke: true });
  clapHouse(ctx, { x: 39, z: -3, w: 9, d: 8, h: 5.4, mat: M.clapCream, front: true, door: 1.6 });
  clapHouse(ctx, { x: -41.5, z: -3.5, w: 10, d: 8, h: 5.6, mat: M.clapBlue, door: 2.4 });
  // a couple across the street, backs to us, just their roofs in the bottom
  // corners on a phone
  // ---- the hill and the town on it
  const hg = new THREE.PlaneGeometry(320, 150, 64, 30);
  hg.rotateX(-PI / 2); hg.translate(0, 0, -16 - 75);
  const hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) hp.setY(i, hill(hp.getX(i), hp.getZ(i)) - .02);
  hg.computeVertexNormals();
  const hm = new THREE.Mesh(hg, patch(lam(M.snow.color.toArray()), { haze: true }));
  hm.receiveShadow = true;
  scene.add(hm);

  const fac = townFacade();
  const bodyMat = patch(new THREE.MeshLambertMaterial({ map: fac.map, emissive: 0xffffff, emissiveMap: fac.em }), { town: true, haze: true });
  const roofMat = patch(new THREE.MeshLambertMaterial({ color: new THREE.Color(.9, .9, .95), map: M.slate.map }), { roof: true, warm: false, haze: true });
  // unit body (base on the ground, centred), unit roof (ridge along x, base
  // y 0, peak y 1, z -.5..5), and its two gable ends
  const bodyG = new THREE.BoxGeometry(1, 1, 1); bodyG.translate(0, .5, 0);
  const roofG = new THREE.BufferGeometry();
  {
    const P = [-.5, 0, .5, .5, 0, .5, .5, 1, 0, -.5, 0, .5, .5, 1, 0, -.5, 1, 0, .5, 0, -.5, -.5, 0, -.5, -.5, 1, 0, .5, 0, -.5, -.5, 1, 0, .5, 1, 0];
    roofG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    roofG.computeVertexNormals();
    const ar = []; for (let i = 1; i < P.length; i += 3) ar.push(P[i]);
    roofG.setAttribute('aRoof', new THREE.Float32BufferAttribute(ar, 1));
    const uv = []; for (let i = 0; i < P.length; i += 3) uv.push(P[i] * 2, P[i + 2] * 2 + P[i + 1]);
    roofG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  }
  const gableG = new THREE.BufferGeometry();
  {
    const P = [];
    for (const s of [-1, 1]) P.push(s * .48, 0, s * .5, s * .48, 0, -s * .5, s * .48, 1, 0);
    gableG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    gableG.computeVertexNormals();
    gableG.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(.01), 2));
  }
  const palette = [[.36, .44, .36], [.72, .66, .52], [.38, .44, .56], [.86, .86, .84], [.5, .2, .16], [.42, .18, .12], [.6, .58, .5], [.3, .34, .44]].map(c => c.map(v => v * .6));
  const homes = [];
  // rows climbing the hill, staggered, thinning at the edges; the gap behind
  // the McCallister house is kept for the treetops
  for (let row = 0; row < 11; row++){
    const z = -19 - row * 8.5 - r() * 2;
    const span = 50 + row * 9;
    for (let x = -span; x < span; x += 9.5 + r() * 3.5){
      const xx = x + (row % 2) * 4 + (r() - .5) * 2;
      if (row === 0 && Math.abs(xx) < 9) continue;
      if (Math.hypot(xx - CHURCH[0] - 2, z + 8 - CHURCH[1]) < 13) continue;
      if (r() < .1) continue;
      const w = 6.5 + r() * 3, d = 6 + r() * 3, h = 4.6 + r() * 2.4;
      const yaw = (r() < .4 ? PI / 2 : 0) + (r() - .5) * .3;
      homes.push({ x: xx, z: z + (r() - .5) * 2.5, w, d, h, yaw, col: palette[Math.floor(r() * palette.length)], pitch: .45 + r() * .35 });
    }
  }
  const n = homes.length;
  const bodies = new THREE.InstancedMesh(bodyG, bodyMat, n);
  const roofs = new THREE.InstancedMesh(roofG, roofMat, n);
  const gables = new THREE.InstancedMesh(gableG, bodyMat, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  homes.forEach((o, i) => {
    const y = Math.min(hill(o.x - o.w / 2, o.z + o.d / 2), hill(o.x + o.w / 2, o.z + o.d / 2)) - .3;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw);
    m4.compose(new THREE.Vector3(o.x, y, o.z), q, new THREE.Vector3(o.w, o.h + .3, o.d));
    bodies.setMatrixAt(i, m4);
    bodies.setColorAt(i, c.setRGB(...o.col));
    const ph = o.d * o.pitch;
    m4.compose(new THREE.Vector3(o.x, y + o.h + .3, o.z), q, new THREE.Vector3(o.w + .6, ph, o.d + .7));
    roofs.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(o.x, y + o.h + .3, o.z), q, new THREE.Vector3(o.w, ph, o.d));
    gables.setMatrixAt(i, m4);
    gables.setColorAt(i, c.setRGB(...o.col));
    // strings of lights along the front eave and up the gables, on most
    if (r() < .8){
      const L = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyQuaternion(q).add(new THREE.Vector3(o.x, y + o.h + .3, o.z));
      const ez = o.d / 2 + .36, ex = o.w / 2 + .3;
      // the front eave, and on some both gable ends as well
      const pts = r() < .5
        ? [L(-ex, -.05, ez), L(ex, -.05, ez)]
        : [L(-ex, 0, -ez), L(-ex, ph, 0), L(-ex, 0, ez), L(ex, 0, ez), L(ex, ph, 0), L(ex, 0, -ez)];
      bulbs.line(pts, { sp: .75, kind: 4, id0: i + 1, size: .34, col: r() < .25 ? [.75, .85, 1] : [1, .76, .48] });
    }
  });
  for (const im of [bodies, roofs, gables]){ im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; scene.add(im); }
  townExtras(ctx, homes);

  // ---- the church, top right, its stained glass lit at night
  const stone = patch(lam([.3, .29, .3]), { haze: true });
  const bn = ctx.bf;
  const cx = CHURCH[0], cz = CHURCH[1], cy = hill(cx, cz) - .5;
  const C = mat4(cx, cy, cz, -.35);
  bn.box(stone, -4, 4, 0, 10, -18, 0, C);
  bn.gableRoof(M.slate, 0, 4.6, 10, 16, -18.5, .6, C);
  bn.gable(stone, 4, 6, .4, mat4(0, 10, -.4).premultiply(C));
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) bn.box(stone, sx * 4 - .5, sx * 4 + .5, 0, 7, -1 - k * 4, -.2 - k * 4, C);
  // the tower and spire
  bn.box(stone, 4.5, 9.5, 0, 22, -5, 0, C);
  bn.box(stone, 4.2, 9.8, 21.5, 22.5, -5.3, .3, C);
  const sp = new THREE.ConeGeometry(3.4, 14, 4); sp.rotateY(PI / 4); sp.translate(7, 22.5 + 7, -2.5);
  bn.put(M.slate, sp, C);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]){ const pin = new THREE.ConeGeometry(.5, 3, 4); pin.translate(7 + sx * 2.4, 24, -2.5 + sz * 2.4); bn.put(stone, pin, C); }
  const sgTex = stainedGlass();
  const sgMat = new THREE.MeshLambertMaterial({ color: 0x222222, emissive: 0xffffff, emissiveMap: sgTex, emissiveIntensity: 0 });
  ctx.dyn.stained = sgMat;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5), sgMat);
  win.position.set(0, 5.6, .25); win.applyMatrix4(C);
  scene.add(win);
  for (let k = 0; k < 4; k++){
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.6), sgMat);
    lw.position.set(-4.05, 4.2, -3 - k * 4); lw.rotation.y = -PI / 2; lw.applyMatrix4(C);
    scene.add(lw);
    const tw = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.4), sgMat);
    tw.position.set(7, 15 + (k % 2) * .01, .05); tw.applyMatrix4(C);
    if (k === 0) scene.add(tw);
  }
  bulbs.line([new THREE.Vector3(-4.6, 10, .7), new THREE.Vector3(0, 16, .7), new THREE.Vector3(4.6, 10, .7)].map(v => v.applyMatrix4(C)), { sp: .9, kind: 4, id0: 900, size: .34 });

  // ---- trees: mid trees either side, then a scatter up the hill
  tree(ctx, -21.5, 5.5, 13, -1, { scale: .95 });
  tree(ctx, 16.5, 2.5, 17, 1, { scale: .9 });
  tree(ctx, -33, 2, 23, -1, { scale: .9, lights: false });
  tree(ctx, 31.5, 4.5, 29, 1, { scale: .95, lights: false });
  for (let k = 0; k < 14; k++){
    const tx = (r() - .5) * 110, tz = -20 - r() * 40;
    if (Math.abs(tx) < 10 && tz > -30) continue;
    tree({ ...ctx, b: ctx.bf }, tx, tz, 100 + k, r() < .5 ? -1 : 1, { scale: .8 + r() * .3, lights: false, maxDepth: 5, y0: hill(tx, tz) - .2, rodMin: .07 });
  }
  // ---- firs dusted with snow either side of the plot, and the neighbours'
  // cars under snow on their drives and across the street
  for (const [x, z, h, seed, lights] of [[-17.6, -1.8, 4.8, 1, 26], [-19.9, .9, 3.6, 2, 0], [-16.3, .9, 2.7, 3, 0],
    [13.6, -3.6, 5.0, 4, 28], [15.9, -5.4, 3.8, 5, 0], [14.7, -1.0, 2.6, 6, 0], [-36.5, 5.5, 3.4, 7, 0], [35.5, 6.5, 3.2, 8, 0]]) fir(ctx, x, z, h, { seed, lights });
  parkedCar(ctx, 27.1, 4.4, PI, [.24, .03, .03], 1);
  parkedCar(ctx, -29.9, 4.0, PI, [.03, .07, .17], 2);
  parkedCar(ctx, -17, 16.2, -PI / 2, [.05, .13, .08], 3);
  parkedCar(ctx, 16.5, 16.2, -PI / 2, [.36, .3, .2], 4);
  buildSmoke(ctx);
  return { homes: n };
}

// the far houses' extras, instanced: a chimney on most (a few smoking), a
// little white porch with snow on its roof on the front of some. A generator
// of their own, so the town's layout (rng 77) doesn't move
function townExtras(ctx, homes){
  const { scene } = ctx;
  const r = rng(78);
  const chimMat = patch(lam([.3, .12, .08]), { haze: true });
  const porchMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { haze: true });
  const chimG = new THREE.BoxGeometry(1, 1, 1); chimG.translate(0, .5, 0);
  // a porch, in metres: a roof slab on two posts, a slab of snow on top
  const pb = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g.toNonIndexed(); };
  const parts = [pb(2.6, .16, 1.5, 0, 2.6, .75), pb(.14, 2.5, .14, -1.1, 1.25, 1.35), pb(.14, 2.5, .14, 1.1, 1.25, 1.35), pb(2.7, .1, 1.55, 0, 2.72, .75)];
  const porchG = new THREE.BufferGeometry();
  const pos = [], nor = [];
  parts.forEach(g => { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); });
  porchG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  porchG.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  snowyColours(porchG, [.62, .62, .6], SNOW, { lo: .5, hi: .9, amt: .95, rnd: r, vary: .1 });
  const chims = [], porches = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0);
  homes.forEach(o => {
    q.setFromAxisAngle(UPV, o.yaw);
    const y = Math.min(hill(o.x - o.w / 2, o.z + o.d / 2), hill(o.x + o.w / 2, o.z + o.d / 2)) - .3;
    const L = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyQuaternion(q).add(new THREE.Vector3(o.x, y, o.z));
    const ph = o.d * o.pitch;
    if (r() < .7){
      const lx = (r() < .5 ? -1 : 1) * o.w * (.2 + .15 * r()), lz = (r() - .5) * o.d * .3;
      const top = ph * (1 - Math.abs(lz) / (o.d / 2 + .35)) + .7 + .4 * r();
      m4.compose(L(lx, o.h + .3, lz), q, new THREE.Vector3(.65, top, .65));
      chims.push(m4.clone());
      o.chimney = L(lx, o.h + .3 + top + .2, lz);
    }
    if (r() < .45){
      m4.compose(L((r() - .5) * o.w * .4, 0, o.d / 2), q, new THREE.Vector3(1, 1, 1));
      porches.push(m4.clone());
    }
  });
  for (const [g, mat, list] of [[chimG, chimMat, chims], [porchG, porchMat, porches]]){
    const im = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    scene.add(im);
  }
  // smoke from a few of the nearer chimneys, spread across the picture
  const near = homes.filter(o => o.chimney && o.z > -48).sort((a, b) => a.x - b.x);
  const every = Math.max(1, Math.floor(near.length / 7));
  near.forEach((o, i) => { if (i % every === 0) (ctx.chimneys = ctx.chimneys || []).push(o.chimney); });
}

// a parked car under snow: body, cabin, wheels, bumpers and lamps in vertex
// colours (one bin: the foliage's material), snow lying on every top and a
// cushion of it on the roof; nose along local +z
function parkedCar(ctx, x, z, yaw, col, seed){
  const { b, M } = ctx;
  const R = mat4(x, 0, z, yaw), r = rng(seed * 31);
  const put = (g, c, snow = true) => {
    snowyColours(g, c, SNOW, snow ? { lo: .55, hi: .8, amt: .95, rnd: r, vary: .12 } : { amt: 0, rnd: r, vary: .1 });
    b.put(M.foliage, g, R);
  };
  const box = (w, h, d, px, py, pz) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(px, py, pz); return g; };
  put(box(1.76, .6, 4.4, 0, .6, 0), col);
  // the cabin: dark glass, the roof on top under its cushion of snow
  const sh = new THREE.Shape([[-1.0, .9], [1.45, .9], [1.15, 1.36], [-.5, 1.38]].map(([u, v]) => new THREE.Vector2(u, v)));
  const cab = new THREE.ExtrudeGeometry(sh, { depth: 1.58, bevelEnabled: false });
  cab.rotateY(PI / 2); cab.translate(-.79, 0, 0);
  put(cab, [.02, .025, .035]);
  const cushion = new THREE.SphereGeometry(1, 10, 4, 0, 2 * PI, 0, PI / 2);
  cushion.scale(.72, .17, .95); cushion.translate(0, 1.37, -.2);
  put(cushion, SNOW);
  for (const sz of [-1, 1]){
    put(box(1.8, .16, .12, 0, .42, sz * 2.22), [.45, .45, .47], false);
    for (const sx of [-1, 1]){
      const w = new THREE.CylinderGeometry(.33, .33, .22, 10); w.rotateZ(PI / 2); w.translate(sx * .8, .33, sz * 1.38);
      put(w, [.02, .02, .022], false);
      put(box(.32, .12, .04, sx * .6, .7, sz * 2.21), sz > 0 ? [.55, .55, .5] : [.35, .02, .02], false);
    }
  }
}

// chimney smoke: a column of soft puffs from each chimney top in
// ctx.chimneys, rising and drifting away from the house on the wind,
// swelling and fading; one Points draw. Its age runs off the clock, so a
// held clock (reduced motion) holds it still. Lit by the time of day's
// ambient and key, a touch warm from the town at night
function buildSmoke(ctx){
  const src = ctx.chimneys || [];
  if (!src.length || !ctx.onLight) return;
  const P = 9, pos = [], seed = [];
  src.forEach((c, i) => { for (let k = 0; k < P; k++){ pos.push(c.x, c.y, c.z); seed.push(k / P + i * .371); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  const uniforms = { uT: { value: 0 }, uScale: { value: 300 }, uCol: { value: new THREE.Color() }, uA: { value: .6 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute float aSeed;
      uniform float uT, uScale, uA;
      varying float vA, vSeed;
      void main(){
        float age = fract(uT * .04 + aSeed);
        float wob = sin(uT * .35 + aSeed * 23.) * .35 * age;
        vec3 p = position + vec3(-age * 4.2 + wob, age * 6. - age * age * 1.6, -age * 1.6 + wob * .5);
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((.7 + 3. * age) * uScale / -mv.z, 1., 160.);
        vA = smoothstep(0., .04, age) * pow(1. - age, 1.5) * uA;
        vSeed = aSeed;
      }`,
    fragmentShader: `uniform vec3 uCol;
      varying float vA, vSeed;
      void main(){
        vec2 q = gl_PointCoord - .5;
        float a = atan(q.y, q.x), d = length(q) * 2. * (1. + .14 * sin(a * 3. + vSeed * 17.) + .08 * sin(a * 7. + vSeed * 5.));
        float m = smoothstep(1., .25, d) * vA;
        if (m < .004) discard;
        gl_FragColor = vec4(uCol, m);
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  // the point scale from the frame being drawn: the viewport's height and
  // the projection's own y scale (which carries the zoom)
  const vp = new THREE.Vector4();
  pts.onBeforeRender = (renderer, scene, camera) => {
    renderer.getCurrentViewport(vp);
    uniforms.uScale.value = vp.w * camera.projectionMatrix.elements[5] / 2;
  };
  ctx.scene.add(pts);
  ctx.onLight.push((k, N, C, t) => {
    uniforms.uT.value = t;
    // (at night the town's glow from below keeps it a shade over the sky)
    const base = [.78, .8, .86], glow = [.1, .085, .1];
    uniforms.uCol.value.setRGB(...base.map((v, i) => v * (k.ac[i] * 1.2 + k.kc[i] * .45) + glow[i] * k.K2));
    uniforms.uA.value = .45 + .4 * k.K2;
  });
}
