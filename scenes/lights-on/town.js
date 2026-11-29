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
const MULTI = [[1, .12, .08], [.2, 1, .3], [.3, .45, 1], [1, .7, .25], [.9, .3, .9]];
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

// the facade the far houses wear: clapboard, four windows by two in white
// frames with sashes, dark shutters and a sill each; emissive mask = the
// panes. 256 by 128, the windows where the 128 by 64 one had them (the
// town patch lights them by cell, a quarter by a half of the face)
function townFacade(){
  const W = 256, H = 128;
  const make = (wall, pane, frame, shutter) => {
    const c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    if (wall !== '#000') for (let y = 0; y < H; y += 6){ g.fillStyle = rgb(.66, .66, .68); g.fillRect(0, y + 4, W, 2); }
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++){
      const x0 = k * 64 + 20, y0 = r * 64 + 16;
      if (shutter){ g.fillStyle = shutter; g.fillRect(x0 - 12, y0 - 2, 9, 36); g.fillRect(x0 + 27, y0 - 2, 9, 36); }
      if (frame){ g.fillStyle = frame; g.fillRect(x0 - 3, y0 - 3, 30, 38); g.fillRect(x0 - 6, y0 + 34, 36, 4); }
      g.fillStyle = pane; g.fillRect(x0, y0, 24, 32);
      if (frame){ g.fillStyle = frame; g.fillRect(x0, y0 + 14, 24, 4); g.fillRect(x0 + 10, y0, 4, 32); }
    }
    return c;
  };
  const map = tex(make(rgb(.92, .92, .92), rgb(.03, .035, .045), rgb(1, 1, 1), rgb(.06, .07, .08)), false);
  const em = tex(make('#000', '#fff', '#000', '#000'), false);
  return { map, em };
}
// one window for the dormers and bays, drawn in the face's cell of a
// 256 by 128 sheet (u .25-.5, v 0-.5, so the town patch lights it whole); the
// rest is plain wall for the other faces
function townWindow(){
  const W = 256, H = 128;
  const make = (wall, pane, frame) => {
    const c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    const x0 = 64 + 8, y0 = 64 + 7, w = 48, h = 50;
    if (frame){ g.fillStyle = frame; g.fillRect(x0 - 4, y0 - 4, w + 8, h + 8); }
    g.fillStyle = pane; g.fillRect(x0, y0, w, h);
    if (frame){ g.fillStyle = frame; g.fillRect(x0, y0 + h / 2 - 2, w, 5); for (const f of [1 / 3, 2 / 3]) g.fillRect(x0 + w * f - 2, y0, 4, h); }
    return c;
  };
  return { map: tex(make(rgb(.92, .92, .92), rgb(.03, .035, .045), rgb(1, 1, 1)), false), em: tex(make('#000', '#fff', '#000'), false) };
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
  const rcol = rng(80);
  // the variety: cross-gabled wings, dormers, bays (more instances of the
  // same body, roof and gable, and meshes of their own for the rest)
  townExtras(ctx, homes);
  const extra = townVariety(ctx, homes, { roofG });
  const bodies = new THREE.InstancedMesh(bodyG, bodyMat, n + extra.bodies.length);
  const roofs = new THREE.InstancedMesh(roofG, roofMat, n + extra.roofs.length);
  const gables = new THREE.InstancedMesh(gableG, bodyMat, n + extra.gables.length);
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
      // warm white on most, cold white on some, and coloured strings on a
      // few (a generator of their own, so the layout's stays put)
      const cols = rcol() < .2 ? MULTI : null;
      bulbs.line(pts, { sp: .75, kind: 4, id0: i + 1, size: .34, col: r() < .25 ? [.75, .85, 1] : [1, .76, .48], cols });
    }
  });
  for (const [im, list] of [[bodies, extra.bodies], [roofs, extra.roofs], [gables, extra.gables]]) list.forEach(([m, col], k) => { im.setMatrixAt(n + k, m); if (col) im.setColorAt(n + k, c.setRGB(...col)); });
  for (const im of [bodies, roofs, gables]){ im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; scene.add(im); }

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

// a picket fence panel, 3m by 1m: ten pickets with pointed tops, two rails,
// snow lying along the rails and capping the points; transparent between
function fenceTexture(){
  const W = 192, H = 64, c = canvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const white = rgb(.7, .7, .68), snow = rgb(...SNOW);
  g.fillStyle = white;
  g.fillRect(0, H - 22, W, 5); g.fillRect(0, H - 48, W, 5);
  g.fillStyle = snow; g.fillRect(0, H - 50, W, 2); g.fillRect(0, H - 24, W, 2);
  for (let k = 0; k < 10; k++){
    const x = 5 + k * 19.2;
    g.fillStyle = white; g.fillRect(x, 8, 9, H - 8);
    g.fillStyle = snow; g.beginPath(); g.moveTo(x - 1, 9); g.lineTo(x + 4.5, 1); g.lineTo(x + 10, 9); g.fill();
  }
  const t = tex(c, false);
  t.premultiplyAlpha = false;
  return t;
}

// the town's variety, so it isn't one box repeated: on some houses a
// cross-gabled wing stepping forward with its gable to the street, on others
// one or two dormers in the front slope; bay windows, picket fences with
// snow on them and a lit Christmas tree in a front window on the nearer
// rows only (fine detail that's lost further up the hill). Its own
// generator, so the town's layout (rng 77) doesn't move. Returns the extra
// body, roof and gable instances ([matrix, colour]) for buildTown's meshes
function townVariety(ctx, homes, { roofG }){
  const { scene, bulbs } = ctx;
  const r = rng(79);
  const out = { bodies: [], roofs: [], gables: [] };
  const win = townWindow();
  const winMat = patch(new THREE.MeshLambertMaterial({ map: win.map, emissive: 0xffffff, emissiveMap: win.em }), { town: true, haze: true });
  // a box with its window on the faces in `glazed` (BoxGeometry's face
  // order: +x, -x, +y, -y, +z, -z), plain wall on the rest; base on y 0
  const glazedBox = glazed => {
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0);
    const uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++){
      const i = f * 4 + k;
      if (glazed.includes(f)) uv.setXY(i, .25 + uv.getX(i) * .25, uv.getY(i) * .5);
      else uv.setXY(i, .02, .98);
    }
    return g;
  };
  const dormerG = glazedBox([4]), bayG = glazedBox([0, 1, 4]);
  // a snowy slab for the bays' roofs (vertex colours), and a fence panel: one
  // quad, its pickets, rails and the snow on them drawn in (alpha-tested)
  const parts = list => {
    const pos = [], nor = [];
    for (const g0 of list){ const g = g0.toNonIndexed(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  };
  const bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const slabG = parts([bx(2.7, .14, 1.05, 0, 0, 0), bx(2.8, .1, 1.1, 0, .1, 0)]);
  snowyColours(slabG, [.62, .62, .6], SNOW, { lo: .5, hi: .9, amt: .95, rnd: r, vary: .1 });
  const fenceG = new THREE.PlaneGeometry(3, 1); fenceG.translate(0, .5, 0);
  const fenceMat = patch(new THREE.MeshLambertMaterial({ map: fenceTexture(), alphaTest: .5, side: THREE.DoubleSide }), { haze: true });
  const vcMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { haze: true });

  const dormers = [], bays = [], slabs = [], fences = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0);
  const S = (x, y, z) => new THREE.Vector3(x, y, z);
  homes.forEach((o, i) => {
    q.setFromAxisAngle(UPV, o.yaw);
    q2.setFromAxisAngle(UPV, o.yaw + PI / 2);
    const y = Math.min(hill(o.x - o.w / 2, o.z + o.d / 2), hill(o.x + o.w / 2, o.z + o.d / 2)) - .3;
    const L = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyQuaternion(q).add(new THREE.Vector3(o.x, y, o.z));
    const H = o.h + .3, ph = o.d * o.pitch, half = (o.d + .7) / 2, slope = ph / half;
    const near = o.z > -52;
    const kind = r();
    if (kind < .32){
      // a wing stepping forward at one end, its own gable to the street
      const ww = o.w * (.36 + .1 * r()), side = r() < .5 ? -1 : 1, pd = 1.3 + .9 * r(), wx = side * (o.w / 2 - ww / 2);
      o.wing = side;
      out.bodies.push([m4.compose(L(wx, 0, o.d / 2 + (pd - 1) / 2), q, S(ww, H, pd + 1)).clone(), o.col]);
      const len = pd + 1.9, zc = o.d / 2 + pd + .35 - len / 2, hw = (ww + .5) / 2 * slope;
      out.roofs.push([m4.compose(L(wx, H, zc), q2, S(len, hw, ww + .5)).clone()]);
      out.gables.push([m4.compose(L(wx, H, zc), q2, S(len, hw * .98, ww)).clone(), o.col]);
    } else if (kind < .68){
      // dormers in the front slope
      const two = r() < .6, zf = half * .42, yr = H + ph * (1 - zf / half);
      for (const dx of two ? [-.22, .22] : [0]){
        const lx = dx * o.w;
        dormers.push(m4.compose(L(lx, yr - .2, zf - .9), q, S(1.35, 1.25, 1.8)).clone());
        out.roofs.push([m4.compose(L(lx, yr + 1.05, zf - .8), q2, S(2.1, .62, 1.75)).clone()]);
        out.gables.push([m4.compose(L(lx, yr + 1.05, zf - .8), q2, S(2.1, .6, 1.4)).clone(), [.5, .5, .49]]);
      }
    }
    if (near && r() < .3){
      // a bay window on the ground floor, at the end away from the porch
      const bxl = (o.porchX ?? 0) > 0 ? -o.w * .27 : o.w * .27;
      if (!o.wing || Math.sign(bxl) !== o.wing){
        bays.push(m4.compose(L(bxl, .55, o.d / 2 + .2), q, S(2.4, 1.75, .9)).clone());
        slabs.push(m4.compose(L(bxl, 2.35, o.d / 2 + .22), q, S(1, 1, 1)).clone());
      }
    }
    if (near && r() < .45){
      // a picket fence along the front of the yard, a gap at the path
      const fz = o.d / 2 + (o.wing ? 4.6 : 3.4), gx = o.porchX ?? 0;
      for (let fx = -o.w / 2 - 1.5 + 1.5; fx < o.w / 2 + 1.5; fx += 3){
        if (Math.abs(fx - gx) < 1.6) continue;
        const wp = L(fx, 0, fz);
        m4.compose(new THREE.Vector3(wp.x, hill(wp.x, wp.z) - .05, wp.z), q, S(1, 1, 1));
        fences.push(m4.clone());
      }
    }
    if (near && r() < .3){
      // a Christmas tree lit in a front window: a cone of coloured bulbs
      // and a star, on with the house's strings (kind 4, the house's id)
      const col = Math.floor(r() * 4), wx = -o.w / 2 + o.w * (.125 + .25 * col);
      if (Math.abs(wx - (o.porchX ?? 99)) > 1.3){
        const yb = H * .135, ht = H * .21;
        let k = 0;
        for (let row = 0; row < 5; row++){
          const t = row / 5, n = 5 - row, w = (1 - t) * o.w * .045;
          for (let j = 0; j < n; j++){
            const c = MULTI[(row * 3 + j + i) % 4];
            bulbs.add(L(wx + (n > 1 ? -w + 2 * w * j / (n - 1) : 0), yb + ht * t, o.d / 2 + .06), i + 1 + ((++k * .618) % 1) * .999, 4, .17, c);
          }
        }
        bulbs.add(L(wx, yb + ht * 1.05, o.d / 2 + .06), i + 1 + .5, 4, .26, [1, .85, .4]);
      }
    }
  });
  for (const [g, mat, list] of [[dormerG, winMat, dormers], [bayG, winMat, bays], [slabG, vcMat, slabs], [fenceG, fenceMat, fences]]){
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((m, k) => im.setMatrixAt(k, m));
    im.instanceMatrix.needsUpdate = true;
    scene.add(im);
  }
  return out;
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
  // (round columns, a step, and the front door in a dark red behind)
  const col = (x, z) => { const g = new THREE.CylinderGeometry(.09, .11, 2.45, 6, 1, true); g.translate(x, 1.27, z); return g.toNonIndexed(); };
  const parts = [pb(2.6, .16, 1.5, 0, 2.6, .75), col(-1.1, 1.35), col(1.1, 1.35), pb(2.7, .1, 1.55, 0, 2.72, .75), pb(2.4, .12, 1.5, 0, .06, .75)];
  const door = pb(1, 2.05, .06, 0, 1.12, .03);
  const porchG = new THREE.BufferGeometry();
  const pos = [], nor = [];
  parts.forEach(g => { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); });
  const nDoor = door.attributes.position.count;
  pos.push(...door.attributes.position.array); nor.push(...door.attributes.normal.array);
  porchG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  porchG.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  snowyColours(porchG, [.62, .62, .6], SNOW, { lo: .5, hi: .9, amt: .95, rnd: r, vary: .1 });
  { const cl = porchG.attributes.color, n0 = cl.count - nDoor; for (let k = n0; k < cl.count; k++) cl.setXYZ(k, .2, .035, .03); }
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
      o.porchX = (r() - .5) * o.w * .4;
      m4.compose(L(o.porchX, 0, o.d / 2), q, new THREE.Vector3(1, 1, 1));
      porches.push(m4.clone());
      // the porch lamp, on with the lamps, on the nearer rows
      if (o.z > -60) ctx.bulbs.add(L(o.porchX + .75, 2.1, o.d / 2 + .12), 1200 + o.x, 2, .4, [1, .74, .48]);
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
  const uniforms = { uT: { value: 0 }, uScale: { value: 300 }, uCol: { value: new THREE.Color() }, uA: { value: .6 }, uDay: { value: 0 } };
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
      uniform float uDay;
      varying float vA, vSeed;
      void main(){
        vec2 q = gl_PointCoord - .5;
        float a = atan(q.y, q.x), d = length(q) * 2. * (1. + .14 * sin(a * 3. + vSeed * 17.) + .08 * sin(a * 7. + vSeed * 5.));
        // by day the cores go near solid and only the edges stay soft: the
        // hazed town behind is a mid grey, so a thin pale plume vanished in it
        float m = smoothstep(1., .25, d) * vA;
        m = mix(m, smoothstep(0., .35, m) * .88, uDay);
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
    // (at night the town's glow from below keeps it a shade over the sky;
    // by day sunlit white, a touch of the sun's colour in it, brighter than
    // the hazed town it rises against)
    const base = [.78, .8, .86], glow = [.1, .085, .1];
    const night = base.map((v, i) => v * (k.ac[i] * 1.2 + k.kc[i] * .45) + glow[i] * k.K2);
    const day = [1.75, 1.8, 1.95].map((v, i) => v * (.8 + .07 * Math.min(k.kc[i], 3.5)));
    uniforms.uCol.value.setRGB(...night.map((v, i) => v + (day[i] - v) * (1 - k.K2)));
    uniforms.uA.value = .45 + .4 * k.K2;
    uniforms.uDay.value = 1 - k.K2;
  });
}
