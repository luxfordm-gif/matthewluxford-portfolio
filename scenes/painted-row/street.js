// The street in front of the row: the pavement's flagstones showing through
// the trodden snow, a granite kerb with snow lying along it, the wet road
// with tyre ruts, slush and puddles, the two Victorian lamp posts with a
// wreath on each, bollards along the kerb, a little fir in a pot by each
// door with bulbs wound round it and presents by some, drifts against the
// walls, a bare tree at either end of the row full of fairy lights, lit
// trees and garlands on the railings; and behind it all London (skyline.js)
// and the clock tower (london.js).
import * as THREE from 'three';
import { mat4, snowyColours } from '../kit/geo.js';
import { canvas, tex, rng, vnoise, rgb } from '../kit/tex.js';
import { tree } from '../lights-on/trees.js';
import { SNOW, lam } from './materials.js';
import { HOUSES, houseX, doorDX, ROW_X0 } from './row.js';
import { railings, garland, bow, bench, pillarBox, treeLights, buildTower, TOWER } from './london.js';
import { buildSkyline, buildEye, CRESCENT, EYE } from './skyline.js';

const PI = Math.PI;
// the way a crescent house faces (skyline.js FACE)
const facing = (x, z) => { const dx = -8 - x, dz = 58 - z, l = Math.hypot(dx, dz); return [dx / l, dz / l]; };
export const KERB = 3.1, LANE = 4.75;
export const LAMPS = [[-6.3 + 2.1, 2.55], [6.3 - 2.1, 2.55]];

// the ground: snow, the road's slush and two pairs of ruts, footprints along
// the pavement, baked into one canvas over x -40..40, z -40..40
function groundTexture(){
  const W = 1024, c = canvas(W, W), g = c.getContext('2d');
  const r = rng(41);
  const X = x => (x + 40) / 80 * W, Z = z => (z + 40) / 80 * W;
  const id = g.createImageData(W, W), d = id.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++){
    const n = vnoise(x / 20, y / 20) * .6 + vnoise(x / 4.5, y / 4.5) * .4;
    const v = .93 + .07 * n, i = (y * W + x) * 4;
    d[i] = v * SNOW[0] * 255; d[i + 1] = v * SNOW[1] * 255; d[i + 2] = v * SNOW[2] * 255; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  // the road: wet dark asphalt through the slush (the reflections of the
  // lamps are laid on in the material, materials.js wet), soft slush banks
  // along the kerb and the far side
  const road = g.createLinearGradient(0, Z(KERB + .1), 0, Z(10.6));
  road.addColorStop(0, 'rgba(55,60,74,.25)');
  road.addColorStop(.12, 'rgba(48,52,66,.78)');
  road.addColorStop(.88, 'rgba(48,52,66,.78)');
  road.addColorStop(1, 'rgba(55,60,74,0)');
  g.fillStyle = road;
  g.fillRect(0, Z(KERB + .1), W, Z(10.6) - Z(KERB + .1));
  // slush lying in patches on the wet
  for (let k = 0; k < 520; k++){
    const x = r() * W, z = Z(KERB + .3 + r() * 6.6);
    g.fillStyle = `rgba(215,220,232,${.18 + .3 * r()})`;
    g.beginPath(); g.ellipse(x, z, 4 + r() * 18, 1 + r() * 3, 0, 0, 2 * PI); g.fill();
  }
  // ruts: two pairs, wavering a little, darker slush in the bottom of each
  for (const zc of [LANE - .68, LANE + .68, 8.0 - .68, 8.0 + .68]){
    for (let pass = 0; pass < 2; pass++){
      g.strokeStyle = pass ? 'rgba(30,32,42,.55)' : 'rgba(200,205,218,.35)';
      g.lineWidth = pass ? 1.5 : 4.5;
      g.beginPath();
      for (let x = -40; x <= 40; x += .5){
        const z = zc + .06 * Math.sin(x * .4 + zc) + .03 * Math.sin(x * 1.7);
        x === -40 ? g.moveTo(X(x), Z(z)) : g.lineTo(X(x), Z(z));
      }
      g.stroke();
    }
  }
  // footprints along the pavement
  g.fillStyle = 'rgba(120,128,150,.28)';
  for (let x = -30; x < 30; x += .38){
    const side = Math.round(x / .38) % 2 ? .1 : -.1, z = 1.6 + .25 * Math.sin(x * .3) + side;
    g.beginPath(); g.ellipse(X(x), Z(z), 1.6, 1.1, 0, 0, 2 * PI); g.fill();
  }
  // a cleared path up to each door
  g.fillStyle = 'rgba(120,128,150,.14)';
  HOUSES.forEach((h, i) => { const dx = h.shop ? 1.15 : -.75; g.fillRect(X(houseX(i) + dx - .45), Z(0), X(.9) - X(0), Z(KERB) - Z(0)); });
  // the gutter along the kerb: a dark wet strip with slush heaped at its
  // edge, and the far side's the same
  for (const [z0, z1] of [[KERB + .12, KERB + .55], [10.0, 10.4]]){
    g.fillStyle = 'rgba(28,31,42,.55)';
    g.fillRect(0, Z(z0), W, Z(z1) - Z(z0));
  }
  for (let k = 0; k < 260; k++){
    const x = r() * W, z = Z(KERB + .5 + r() * .25);
    g.fillStyle = `rgba(225,230,240,${.35 + .35 * r()})`;
    g.beginPath(); g.ellipse(x, z, 3 + r() * 10, 1 + r() * 2, 0, 0, 2 * PI); g.fill();
  }
  // puddles: dark, smooth, long across the road (darker reads wetter in
  // the wet patch, so they take the lamps' streaks), lying in the ruts and
  // the gutter
  for (let k = 0; k < 70; k++){
    const onRut = r() < .6;
    const zc = onRut ? [LANE - .68, LANE + .68, 8.0 - .68, 8.0 + .68][Math.floor(r() * 4)] : KERB + .35 + r() * 6.5;
    const x = r() * W, rx = 6 + r() * 26, rz = 1.5 + r() * 3.5;
    g.fillStyle = `rgba(14,16,24,${.55 + .3 * r()})`;
    g.beginPath(); g.ellipse(x, Z(zc), rx, rz, (r() - .5) * .15, 0, 2 * PI); g.fill();
    g.strokeStyle = 'rgba(200,205,220,.25)'; g.lineWidth = 1;
    g.stroke();
  }
  // a lane trodden along the crescent's pavement behind the row's right
  // end (skyline.js), grey through the snow
  g.strokeStyle = 'rgba(120,128,150,.2)'; g.lineWidth = 2.3 * W / 80;
  g.beginPath();
  CRESCENT.forEach(([x, z], i) => { const n = facing(x, z); const px = X(x + n[0] * 2.2), pz = Z(z + n[1] * 2.2); i ? g.lineTo(px, pz) : g.moveTo(px, pz); });
  g.stroke();
  // snow drifting in a little noise
  g.fillStyle = 'rgba(255,255,255,.12)';
  for (let k = 0; k < 900; k++){ g.beginPath(); g.ellipse(r() * W, r() * W, 3 + r() * 10, 1 + r() * 2, 0, 0, 2 * PI); g.fill(); }
  return tex(c, false);
}

// a little fir in a pot: drooping tiers with snow on their tops, a pot
// with a snow cap, bulbs wound round
export function fir(ctx, x, z, h, { pot = true, lights = true, seed = 1 } = {}){
  const { b, M, bulbs } = ctx;
  const r = rng(seed);
  const y0 = pot ? .5 : 0;
  if (pot){
    b.lathe(M.terracotta, [[0, 0], [.22, 0], [.3, .42], [.34, .45], [.34, .52], [0, .52]], x, 0, z, 10);
    b.cyl(M.snow, .3, .3, .04, x, .5, z, 10);
  }
  b.cyl(M.wood, .04, .04, .2, x, y0, z, 5);
  const n = 4;
  for (let k = 0; k < n; k++){
    const t = k / n, rad = (.48 - .32 * t) * h / 1.5, hh = h * .36;
    const g = new THREE.ConeGeometry(rad, hh, 9, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++){ const yy = p.getY(i); if (yy < 0) p.setY(i, yy - .05 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 9) * h); }
    g.computeVertexNormals();
    snowyColours(g, [.03, .11, .05], SNOW, { lo: .35, hi: .75, amt: .95, rnd: r, vary: .4 });
    b.put(M.foliage, g, mat4(x, y0 + .15 + h * .2 * k + hh / 2, z, r() * PI));
  }
  if (lights){
    const top = y0 + .15 + h * .2 * (n - 1) + h * .36;
    for (let s = 0; s < 1; s += .045){
      const yy = y0 + .2 + s * (top - y0 - .3), rad = (.5 - .4 * s) * h / 1.5 + .02, a = s * 5 * 2 * PI;
      bulbs.add(new THREE.Vector3(x + Math.cos(a) * rad, yy, z + Math.sin(a) * rad), 2000 + x * 7 + s * 40, 0, .14);
    }
  }
}

// the pavement: flagstones in courses along the kerb, showing through the
// snow where it's been trodden (the walkers' lane down the middle, the
// paths to the doors), wet and darker there; snow lying deep against the
// walls and along the kerb. Mapped over x PX0..PX1, z PZ0..KERB.
const PX0 = ROW_X0 - 30, PX1 = -ROW_X0 + 30, PZ0 = -.1;
function pavementTexture(){
  const W = 4096, H = 160, c = canvas(W, H), g = c.getContext('2d');
  const r = rng(57);
  const ux = W / (PX1 - PX0), uz = H / (KERB - PZ0);
  const id = g.createImageData(W, H), d = id.data;
  // the flags: courses .6 deep, each flag .75-1.1 long, laid broken bond
  const course = .6;
  const flagShade = new Float32Array(64 * 512);
  for (let i = 0; i < flagShade.length; i++) flagShade[i] = .85 + .3 * r();
  const doors = HOUSES.map((h, i) => houseX(i) + doorDX(h));
  for (let py = 0; py < H; py++){
    const z = PZ0 + (py + .5) / uz;
    const row = Math.floor((z - PZ0) / course), fz = (z - PZ0) / course - row;
    // how much snow lies here, across the pavement: deep at the wall,
    // trodden thin through the middle, a ridge along the kerb
    const across = Math.max(1 - (z - .1) / .7, 0) * .9 + Math.max(0, (z - 2.55) / .5) * .85 + .25;
    for (let px = 0; px < W; px++){
      const x = PX0 + (px + .5) / ux;
      const off = (row % 2) * .47, fl = (x + off) / .92, col = Math.floor(fl), fx = fl - col;
      const joint = Math.min(fx, 1 - fx) * .92 < .025 || Math.min(fz, 1 - fz) * course < .025;
      const shade = flagShade[((row & 63) * 512 + (col & 511)) % flagShade.length];
      // the cleared paths to the doors
      let path = 0;
      for (const dx of doors) path = Math.max(path, 1 - Math.max(0, Math.abs(x - dx) - .4) / .25);
      const n = vnoise(x * 2.2, z * 2.2) * .6 + vnoise(x * 7, z * 7) * .4;
      const lane = Math.exp(-Math.pow((z - 1.85) / .5, 2)) * (.7 + .3 * vnoise(x * .5, 3));
      const snow = Math.max(0, Math.min(1, (across + .55 - lane * .9 - path * .7 - n * .55) * 3.2));
      // stone: grey York flags, darker and a touch blue where wet
      const wet = .7 + .2 * n;
      let sr = .34 * shade * wet, sg = .34 * shade * wet, sb = .37 * shade * wet;
      if (joint){ sr *= .45; sg *= .45; sb *= .5; }
      // trodden slush in the joints and patchily over the stone
      const slush = Math.max(0, Math.min(1, (n - .45) * 2.5)) * .5;
      sr += (.62 - sr) * slush; sg += (.65 - sg) * slush; sb += (.72 - sb) * slush;
      const v = .94 + .06 * n;
      const i = (py * W + px) * 4;
      d[i] = 255 * (sr + (SNOW[0] * v - sr) * snow);
      d[i + 1] = 255 * (sg + (SNOW[1] * v - sg) * snow);
      d[i + 2] = 255 * (sb + (SNOW[2] * v - sb) * snow);
      d[i + 3] = 255;
    }
  }
  g.putImageData(id, 0, 0);
  // footprints in the snow either side of the lane
  g.fillStyle = 'rgba(130,138,160,.35)';
  for (let k = 0; k < 2400; k++){
    const x = r() * W, z = 1.85 + (r() - .5) * 1.6;
    g.beginPath(); g.ellipse(x, (z - PZ0) * uz, 2.6, 1.6, 0, 0, 2 * PI); g.fill();
  }
  const t = tex(c, false);
  t.anisotropy = 8;
  return t;
}

// a wreath with a red bow, facing +z at x, y, z: a ring of foliage with
// snow on its top, a few red berries and a few warm bulbs
function wreath(ctx, x, y, z, R = .24){
  const { b, M, bulbs } = ctx;
  const r = rng(Math.round(x * 100) + 7);
  const g = new THREE.TorusGeometry(R, R * .36, 6, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (r() - .5) * .03);
  g.computeVertexNormals();
  // tip the normals up a little for the snow on the top: the ring faces z
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setY(i, n.getY(i) + .15 + .4 * Math.max(0, p.getY(i)) / R);
  snowyColours(g, [.03, .13, .05], SNOW, { lo: .6, hi: .95, amt: .85, rnd: r, vary: .5 });
  g.computeVertexNormals();
  b.put(M.foliage, g, mat4(x, y, z));
  for (let k = 0; k < 7; k++){
    const a = k / 7 * 2 * PI + .3;
    b.box(M.red, x + Math.cos(a) * R - .025, x + Math.cos(a) * R + .025, y + Math.sin(a) * R - .025, y + Math.sin(a) * R + .025, z + R * .3, z + R * .42);
    bulbs.add(new THREE.Vector3(x + Math.cos(a + .45) * R * 1.05, y + Math.sin(a + .45) * R * 1.05, z + R * .45), 4100 + x * 3 + k, 0, .1);
  }
  bow(ctx, x, y - R * .95, z + R * .4, R * 3.2);
}

// a Victorian lamp post, after the environment sheet: a fluted base on a
// square plinth, a slender column with collars, a ladder bar with snow on
// it, a lantern that widens to its crown, a finial; a wreath with a red bow
// on the post facing the street, snow on the cap and heaped at the foot
function lamp(ctx, x, z){
  const { b, M, bulbs } = ctx;
  b.box(M.iron, x - .25, x + .25, 0, .16, z - .25, z + .25);
  b.lathe(M.iron, [[0, .16], [.2, .16], [.2, .3], [.15, .36], [.17, .45], [.12, .55], [.14, .62], [.1, .72], [.085, .9], [.11, .94], [.07, 1.0], [.065, 3.0], [.09, 3.05], [.06, 3.1], [.075, 3.45], [.12, 3.52], [0, 3.52]], x, 0, z, 12);
  // the flutes up the base
  for (let k = 0; k < 8; k++){
    const a = k / 8 * 2 * PI;
    b.box(M.iron, x + Math.cos(a) * .135 - .018, x + Math.cos(a) * .135 + .018, .36, .7, z + Math.sin(a) * .135 - .018, z + Math.sin(a) * .135 + .018);
  }
  // collars on the column
  for (const y of [1.6, 2.5]) b.cyl(M.iron, .09, .09, .06, x, y, z, 8);
  // the ladder bar with snow along it, and a little scroll under each end
  b.box(M.iron, x - .36, x + .36, 3.28, 3.33, z - .025, z + .025);
  b.box(M.snow, x - .37, x + .37, 3.33, 3.37, z - .04, z + .04);
  for (const s of [-1, 1]) b.put(M.iron, new THREE.TorusGeometry(.06, .012, 3, 8, PI * 1.5).rotateZ(s > 0 ? 0 : PI / 2), mat4(x + s * .3, 3.22, z));
  // the lantern: narrow at the base, wide at the crown
  b.lantern({ glass: M.lantern, iron: M.iron }, x, 3.55, 4.15, z, .2);
  b.lathe(M.iron, [[0, 0], [.1, 0], [.18, .06]], x, 3.5, z, 8);
  b.lathe(M.iron, [[.28, 0], [.31, .04], [.2, .14], [.08, .22], [.04, .4], [.07, .44], [0, .5]], x, 4.17, z, 8);
  b.cyl(M.snow, .3, .1, .12, x, 4.28, z, 8);
  b.lathe(M.snow, [[0, 0], [.48, 0], [.3, .1], [.18, .2], [0, .24]], x, 0, z, 10);
  bulbs.add(new THREE.Vector3(x, 3.85, z), 950 + x, 2, .9, [1, .8, .55]);
  wreath(ctx, x, 2.05, z + .1, .24);
}

// a stack of wrapped presents on the pavement at x, z: red, green, gold
// and blue boxes, ribbons across each, a dusting of snow on the tops
function presents(ctx, x, z, seed){
  const { b, M } = ctx;
  const r = rng(seed);
  const P = ctx.presentM || (ctx.presentM = [[.6, .04, .03], [.04, .26, .1], [.7, .5, .14], [.1, .2, .55], [.8, .78, .72]].map(c => ctx.patch(lam(c))));
  const cols = P;
  const ribs = [P[2], P[0], P[4], P[2], P[0]];
  let y = .14;
  const n = 2 + Math.floor(r() * 2);
  for (let k = 0; k < n; k++){
    const w = .36 - k * .08 + r() * .06, h = .2 + r() * .1, d = .3 - k * .05;
    const ox = (r() - .5) * .1 + (k ? 0 : .1), oz = (r() - .5) * .06;
    const ci = Math.floor(r() * 5);
    b.box(cols[ci], x + ox - w / 2, x + ox + w / 2, y, y + h, z + oz - d / 2, z + oz + d / 2);
    b.box(ribs[ci], x + ox - .025, x + ox + .025, y, y + h + .005, z + oz - d / 2 - .005, z + oz + d / 2 + .005);
    b.box(ribs[ci], x + ox - w / 2 - .005, x + ox + w / 2 + .005, y, y + h + .005, z + oz - .025, z + oz + .025);
    b.box(M.snow, x + ox - w / 2 + .02, x + ox + w / 2 - .02, y + h, y + h + .025, z + oz - d / 2 + .02, z + oz + d / 2 - .02);
    y += h;
  }
  // a low one beside the stack
  b.box(M.red, x + .2, x + .42, .14, .3, z - .05, z + .17);
  b.box(M.brass, x + .29, x + .33, .14, .31, z - .055, z + .175);
  b.box(M.snow, x + .21, x + .41, .3, .32, z - .04, z + .16);
}

// a big fir standing in the snow, lit: bulbs in colours wound round it and
// a star on top
function litTree(ctx, x, z, h, seed){
  const { bulbs } = ctx;
  fir(ctx, x, z, h, { pot: false, seed, lights: true });
  const r = rng(seed + 40);
  const cols = [[1, .15, .1], [1, .72, .3], [.25, 1, .35], [.35, .5, 1]];
  const top = .15 + h * .2 * 3 + h * .36;
  for (let k = 0; k < 70; k++){
    const s = r(), a = r() * 2 * PI, yy = .3 + s * (top - .5), rad = (.5 - .4 * s) * h / 1.5 * (.85 + .2 * r());
    bulbs.add(new THREE.Vector3(x + Math.cos(a) * rad, yy, z + Math.sin(a) * rad), 5000 + seed * 100 + k, 0, .13, cols[k % 4]);
  }
  bulbs.add(new THREE.Vector3(x, top + .05, z), 5099 + seed, 0, .4, [1, .85, .45]);
}

// a drift banked against the foot of a wall along x0..x1 (rounded ends)
function drift(ctx, x0, x1, z, h = .24, dp = .4){
  const { b, M } = ctx;
  if (x1 - x0 < .2) return;
  const g = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false, 0, PI).rotateZ(PI / 2).rotateY(0);
  // squash to a quarter round: the flat side against the wall
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++){
    const u = p.getX(i) + .5, taper = Math.min(1, u * 6, (1 - u) * 6);
    p.setXYZ(i, x0 + u * (x1 - x0), .14 + Math.max(0, p.getY(i)) * h * taper, z + Math.abs(p.getZ(i)) * dp * (.4 + .6 * taper));
  }
  g.computeVertexNormals();
  b.put(M.snow, g);
}

export function buildStreet(ctx){
  const { b, M, scene, bulbs } = ctx;
  const gm = new THREE.MeshLambertMaterial({ map: groundTexture() });
  const { patch } = ctx;
  patch(gm, { wet: true });
  const gg = new THREE.PlaneGeometry(80, 80).rotateX(-PI / 2);
  const ground = new THREE.Mesh(gg, gm);
  ground.receiveShadow = true;
  scene.add(ground);
  // the pavement: its own flagstone texture, warmed by the windows and
  // the lamps like the snow (the warm patch)
  const pave = patch(lam([1, 1, 1], { map: pavementTexture() }));
  pave.name = 'pavement';
  {
    const g = new THREE.BoxGeometry(PX1 - PX0, .14, KERB - PZ0).translate((PX0 + PX1) / 2, .07, (PZ0 + KERB) / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - PX0) / (PX1 - PX0), 1 - (p.getZ(i) - PZ0) / (KERB - PZ0));
    b.put(pave, g);
  }
  // the kerb: granite blocks with a fine joint between, snow lying along
  // the top in lumps and a soft ridge where it's been pushed off the
  // pavement
  const kr = rng(77);
  for (let x = ROW_X0 - 30; x < -ROW_X0 + 30; x += 1.0){
    b.box(kr() < .5 ? M.stone : M.plinth, x + .01, x + .99, 0, .13, KERB, KERB + .15);
    if (kr() < .65){
      const x0 = x + kr() * .3, x1 = x + .5 + kr() * .6;
      const g = new THREE.CylinderGeometry(.5, .5, x1 - x0, 6, 1, false, 0, PI).rotateZ(PI / 2).scale(1, .12, .18).translate((x0 + x1) / 2, .13, KERB + .06);
      b.put(M.snow, g);
    }
  }
  for (const [x, z] of LAMPS) lamp(ctx, x, z);
  // bollards along the kerb, clear of the lamps, a collar of snow at
  // each foot and a cap on top
  for (let x = -12; x <= 12; x += 2.4){
    if (LAMPS.some(([lx]) => Math.abs(lx - x) < .8)) continue;
    b.lathe(M.iron, [[0, 0], [.1, 0], [.1, .08], [.085, .12], [.085, .52], [.1, .55], [.1, .6], [.12, .62], [.08, .7], [0, .72]], x, .14, KERB - .3, 10);
    b.cyl(M.snow, .1, .03, .07, x, .84, KERB - .3, 6);
    b.lathe(M.snow, [[0, 0], [.26, 0], [.16, .07], [.1, .12], [0, .12]], x, .14, KERB - .3, 8);
  }
  // a fir in a pot by each door (the far side of the door from the lantern)
  // and wrapped presents by some doors on the other side
  HOUSES.forEach((h, i) => {
    const xc = houseX(i);
    const dx = h.shop ? 1.15 + .95 : -.75 - .95;
    fir(ctx, xc + dx, .55, 1.25 + .25 * ((i * 7) % 3) / 2, { seed: i + 1 });
    b.lathe(M.snow, [[.3, 0], [.5, 0], [.36, .08], [.3, .1]], xc + dx, .14, .55, 10);
    if (i % 2 === 0 || h.story) presents(ctx, xc + doorDX(h) + (h.shop ? -1.25 : 1.05), .5, 31 + i);
  });
  // drifts banked along the foot of the fronts, broken at the doors' steps
  // and the firs' pots
  {
    const gaps = [];
    HOUSES.forEach((h, i) => {
      const xc = houseX(i), d = xc + doorDX(h), f = xc + (h.shop ? 2.1 : -1.7);
      gaps.push([d - .85, d + .85], [f - .45, f + .45]);
      if (i % 2 === 0 || h.story){ const px = d + (h.shop ? -1.25 : 1.05); gaps.push([px - .3, px + .55]); }
    });
    gaps.sort((a, c) => a[0] - c[0]);
    let x = ROW_X0 + .1;
    for (const [g0, g1] of gaps){ drift(ctx, x, g0, .06, .2 + .06 * Math.sin(x), .36); x = Math.max(x, g1); }
    drift(ctx, x, -ROW_X0 - .1, .06, .22, .36);
  }
  // two bigger firs at the ends of the row and a bare tree beyond each
  fir(ctx, ROW_X0 - .9, .9, 2.4, { pot: false, seed: 11 });
  fir(ctx, -ROW_X0 + .9, .9, 2.2, { pot: false, seed: 12 });
  // the bare trees at the ends, fairy lights all through their branches
  // and wound up the trunks
  for (const [x, seed, lean] of [[ROW_X0 - 3.2, 5, -1], [-ROW_X0 + 3.2, 9, 1]]){
    const i0 = ctx.twigs.length;
    tree(ctx, x, -.4, seed, lean, { scale: .9 });
    treeLights(ctx, i0, { every: 1.35, seed, wrap: [x, -.4, 3.2, .3] });
    b.lathe(M.snow, [[0, 0], [.75, 0], [.5, .12], [.3, .2], [0, .22]], x, 0, -.4, 10);
  }
  // railings past each end of the row, garlands of lights along them, a
  // lit tree behind each, a bench on the left, the pillar box
  railings(ctx, ROW_X0 - 7.5, ROW_X0 - 1.9, .7);
  railings(ctx, -ROW_X0 + 1.9, -ROW_X0 + 7.5, .7);
  garland(ctx, ROW_X0 - 7.5, ROW_X0 - 1.9, .7, 1.05, { swags: 4, seed: 3 });
  garland(ctx, -ROW_X0 + 1.9, -ROW_X0 + 7.5, .7, 1.05, { swags: 4, seed: 4 });
  litTree(ctx, ROW_X0 - 6.6, -.9, 3.4, 21);
  litTree(ctx, -ROW_X0 + 6.4, -1.1, 3.1, 22);
  bench(ctx, ROW_X0 - 5.2, 1.15);
  // (clear of the walkers' lanes, crowd.js)
  pillarBox(ctx, -9.3, 2.6);
  // lamps down the crescent behind the right end, on its pavement
  CRESCENT.forEach(([x, z], i) => {
    if (i % 2) return;
    const n = facing(x, z), lx = x + n[0] * 1.6 + n[1] * 2.4, lz = z + n[1] * 1.6 - n[0] * 2.4;
    b.box(M.iron, lx - .07, lx + .07, 0, 3.5, lz - .07, lz + .07);
    b.lantern({ glass: M.lantern, iron: M.iron }, lx, 3.55, 4.1, lz, .18);
    b.cyl(M.snow, .24, .08, .1, lx, 4.2, lz, 6);
    bulbs.add(new THREE.Vector3(lx, 3.82, lz), 960 + i, 2, .75, [1, .8, .55]);
  });
  // London behind: the hill of terraces, the spires, the crescent, the
  // clock tower and the Eye
  buildSkyline(ctx, { avoid: [[TOWER[0], TOWER[1], 4], [EYE.x, EYE.z, 10], ...CRESCENT.map(([x, z]) => [x, z, 4])] });
  ctx.clockFace = buildTower(ctx);
  ctx.eye = buildEye(ctx);
  return { ground };
}
