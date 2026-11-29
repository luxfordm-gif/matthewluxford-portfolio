// The front: the horseshoe drive and the garage drive, the piers and the low
// curved walls, the island, the kerb, the street with its ruts, the lamp post
// and the snowman. The ground is one canvas seen from above, with the contact
// shadows (under walls, beds, trees, cars' parking spots) baked in.
import * as THREE from 'three';
import { rng, vnoise, sstep, canvas, rgb, tex } from '../kit/tex.js';
import { SNOW, patch } from './materials.js';

const PI = Math.PI;
// the ground plan: x -48..48, z -20..24; the street from z 10.9 to 17
export const GROUND = { x0: -48, x1: 48, z0: -20, z1: 24 };
export const KERB = 10.9, FAR_KERB = 17.2;

// the paving, drawn in world units onto a canvas context
function drawPaving(g, fill){
  g.fillStyle = fill; g.strokeStyle = fill;
  // the horseshoe: in at the left, round past the steps, out at the right
  g.lineWidth = 3.4; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-6.6, 11.2); g.lineTo(-6.6, 8.6);
  g.bezierCurveTo(-6.6, 6.0, -3.6, 5.1, 0, 5.1);
  g.bezierCurveTo(3.6, 5.1, 6.6, 6.0, 6.6, 8.6);
  g.lineTo(6.6, 11.2);
  g.stroke();
  // the apron at the foot of the steps
  g.fillRect(-2.4, 3.2, 4.8, 2.4);
  // the garage drive, widening into the left mouth
  g.beginPath();
  g.moveTo(-12.8, -4.0); g.lineTo(-10.2, -4.0); g.lineTo(-10.2, 5.4);
  g.quadraticCurveTo(-10.0, 7.4, -7.8, 7.6);
  g.lineTo(-7.8, 11.2); g.lineTo(-12.8, 11.2); g.closePath(); g.fill();
  for (const [x, s] of [[-12.8, -1], [-4.9, 1], [4.9, -1], [8.3, 1]]){
    g.beginPath(); g.moveTo(x, 10.0); g.quadraticCurveTo(x, 10.9, x + s * .9, 10.9); g.lineTo(x, 10.9); g.closePath(); g.fill();
  }
  // the neighbours' paths and drives
  g.fillRect(-27.2, -1, 1.6, 11.9);
  g.fillRect(19.4, 0, 1.6, 10.9);
  g.fillRect(25.5, -6, 3.2, 16.9);
}

// soft dark blobs where things meet the snow: multiplied over the ground
function drawContact(g){
  g.globalCompositeOperation = 'multiply';
  const blob = (x, z, rx, rz, k = .55) => {
    g.save(); g.translate(x, z); g.scale(rx, rz);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, rgb(k, k, k * 1.05)); gr.addColorStop(1, 'rgb(255,255,255)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 2 * PI); g.fill(); g.restore();
  };
  const strip = (x0, x1, z, d, k = .6) => {
    const gr = g.createLinearGradient(0, z, 0, z + d);
    gr.addColorStop(0, rgb(k, k, k * 1.05)); gr.addColorStop(1, 'rgb(255,255,255)');
    g.fillStyle = gr; g.fillRect(x0, z, x1 - x0, d);
  };
  // the house, the wings, the garage, the neighbours' fronts
  strip(-6.6, 6.6, 0, 1.4, .55);
  strip(-13.4, -9.6, -4.0, 1.1, .6);
  strip(-9.4, -6.6, -4.6, 1.0, .6); strip(6.6, 9.4, -4.6, 1.0, .6);
  // the beds' curved walls, the island
  for (const s of [-1, 1]) for (let k = 0; k <= 10; k++){
    const t = k / 10 * 2.2, x = s * (4 + 5.6 * Math.cos(t)), z = 3.6 * Math.sin(t);
    if (Math.abs(x) > 1.3) blob(x, z + .25, 1.1, .55, .72);
  }
  blob(0, 8.95, 4.6, 2.1, .72);
  // the piers and the street walls
  for (const x of [-13.4, -4.3, 4.3, 8.9]) blob(x, 10.5, .9, .9, .6);
  blob(-3.3, 10.45, .35, .35, .6);
  // the trees' roots
  for (const [x, z] of [[-13.5, 3], [11.5, 6.5], [-22, 5.5], [16.5, 2.5], [-31, 1.5], [31, 4]]) blob(x, z, 2.2, 1.6, .62);
  g.globalCompositeOperation = 'source-over';
}

function groundTextures(){
  const PX = 24;
  const W = (GROUND.x1 - GROUND.x0) * PX, H = (GROUND.z1 - GROUND.z0) * PX;
  const c = canvas(W, H), g = c.getContext('2d');
  const toWorld = (ctx, px) => ctx.setTransform(px, 0, 0, px, -GROUND.x0 * px, -GROUND.z0 * px);
  toWorld(g, PX);
  g.fillStyle = rgb(...SNOW); g.fillRect(GROUND.x0, GROUND.z0, 200, 200);
  drawPaving(g, rgb(.26, .26, .3));
  // the kerbs and the far pavement
  g.fillStyle = rgb(.55, .55, .57); g.fillRect(-60, 10.8, 120, .1); g.fillRect(-60, FAR_KERB, 120, .12);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const id = g.getImageData(0, 0, W, H), d = id.data;
  const r = rng(3);
  for (let y = 0; y < H; y++){
    const z = GROUND.z0 + y / PX;
    for (let x = 0; x < W; x++){
      const wx = GROUND.x0 + x / PX;
      const i = (y * W + x) * 4;
      const s = SNOW;
      if (d[i] < 120 && z < 10.85){
        // paving: grey, swept, with snow lying in soft patches at the edges
        const p = sstep(.5, .78, vnoise(wx * 1.4, z * 1.4)) * .45 + sstep(.62, .8, vnoise(wx * 4, z * 4)) * .15;
        d[i] = d[i] * (1 - p) + s[0] * 255 * p; d[i + 1] = d[i + 1] * (1 - p) + s[1] * 255 * p; d[i + 2] = d[i + 2] * (1 - p) + s[2] * 255 * p;
      } else if (z > KERB && z < FAR_KERB){
        // the road: slush, two dark wet ruts each way, pressed snow between
        const rut = Math.max(
          Math.exp(-Math.pow((z - 12.3) / .3, 2)), Math.exp(-Math.pow((z - 13.9) / .3, 2)),
          Math.exp(-Math.pow((z - 14.4) / .3, 2)), Math.exp(-Math.pow((z - 16.0) / .3, 2))) * (.7 + .3 * vnoise(wx * .8, z * 6));
        const sl = sstep(.35, .75, vnoise(wx * .12, z * 3.5)) * .75;
        const edge = sstep(KERB + .9, KERB, z) + sstep(FAR_KERB - .9, FAR_KERB, z);
        const sk = Math.min(1, sl + edge * .6);
        const rc = [.2 + (s[0] * .9 - .2) * sk, .2 + (s[1] * .9 - .2) * sk, .23 + (s[2] * .9 - .23) * sk];
        d[i] = (rc[0] + (.06 - rc[0]) * rut * .85) * 255; d[i + 1] = (rc[1] + (.06 - rc[1]) * rut * .85) * 255; d[i + 2] = (rc[2] + (.075 - rc[2]) * rut * .85) * 255;
      } else if (z > FAR_KERB + .12 && z < FAR_KERB + 2.4){
        // the far pavement, trodden
        const n = .78 + .12 * vnoise(wx * 2, z * 2);
        d[i] = s[0] * 255 * n; d[i + 1] = s[1] * 255 * n; d[i + 2] = s[2] * 255 * n;
      } else {
        // snow: soft drifts
        const n = .94 + .06 * vnoise(wx * .9, z * .9) + (r() - .5) * .02;
        d[i] *= n; d[i + 1] *= n; d[i + 2] *= n;
      }
      d[i + 3] = 255;
    }
  }
  g.putImageData(id, 0, 0);
  toWorld(g, PX);
  drawContact(g);
  const map = tex(c, false);
  map.anisotropy = 8;
  // the specular map: the paving and the road's ruts shine when wet
  const SP = 6, sc = canvas(W / 4, H / 4), sg = sc.getContext('2d');
  sg.fillStyle = '#000'; sg.fillRect(0, 0, sc.width, sc.height);
  toWorld(sg, SP);
  drawPaving(sg, rgb(.9, .9, .9));
  for (const zr of [12.3, 13.9, 14.4, 16.0]){ sg.fillStyle = rgb(.6, .6, .6); sg.fillRect(-60, zr - .3, 120, .6); }
  const spec = tex(sc, false);
  return { map, spec };
}

export function buildGrounds(ctx){
  const { b, M, scene, bulbs, shrubs } = ctx;
  const { map, spec } = groundTextures();
  const W = GROUND.x1 - GROUND.x0, H = GROUND.z1 - GROUND.z0;
  const pg = new THREE.PlaneGeometry(W, H);
  pg.rotateX(-PI / 2); pg.translate((GROUND.x0 + GROUND.x1) / 2, 0, (GROUND.z0 + GROUND.z1) / 2);
  const gmat = patch(new THREE.MeshPhongMaterial({ map, specularMap: spec, specular: new THREE.Color(.3, .3, .34), shininess: 40 }));
  const gm = new THREE.Mesh(pg, gmat);
  gm.receiveShadow = true;
  scene.add(gm);
  // snow beyond the plan
  const og = new THREE.Shape(); og.absarc(0, 0, 260, 0, 2 * PI, false);
  const hole = new THREE.Path();
  hole.moveTo(GROUND.x0 + .01, -GROUND.z0 - .01); hole.lineTo(GROUND.x0 + .01, -GROUND.z1 + .01); hole.lineTo(GROUND.x1 - .01, -GROUND.z1 + .01); hole.lineTo(GROUND.x1 - .01, -GROUND.z0 - .01); hole.closePath();
  og.holes.push(hole);
  const ogg = new THREE.ShapeGeometry(og, 48); ogg.rotateX(-PI / 2);
  const outer = new THREE.Mesh(ogg, M.snow);
  outer.receiveShadow = true;
  scene.add(outer);

  // brick piers at both mouths of the drive: lanterns on the outer two,
  // stone balls on the inner two
  const pier = (x, lamp) => {
    const z = 10.35;
    b.box(M.brick, x - .4, x + .4, 0, 1.6, z - .4, z + .4);
    b.box(M.stone, x - .48, x + .48, 1.6, 1.72, z - .48, z + .48);
    b.box(M.snow, x - .44, x + .44, 1.72, 1.78, z - .44, z + .44);
    if (lamp){
      b.box(M.iron, x - .14, x + .14, 1.72, 1.78, z - .14, z + .14);
      b.lantern({ glass: M.lantern, iron: M.iron }, x, 1.8, 2.12, z, .12);
      bulbs.add(new THREE.Vector3(x, 1.95, z), 900 + x, 2, 1.6, [1, .74, .5]);
    } else {
      const sg = new THREE.SphereGeometry(.24, 10, 6); sg.translate(x, 1.96, z);
      b.put(M.stone, sg);
    }
  };
  pier(-13.4, true); pier(-4.3, false); pier(4.3, false); pier(8.9, true);
  // low curved walls along the street edge from each outer pier, curving
  // back round a raised bed of lit shrubs (never across a mouth)
  for (const s of [-1, 1]){
    const px = s < 0 ? -13.4 : 8.9, cx = px + s * 3.1;
    const pts = [];
    for (let i = 0; i <= 16; i++){ const a = PI / 2 * i / 16; pts.push([cx - s * 3.1 * Math.cos(a), 10.35 - 3.1 * Math.sin(a)]); }
    wallAlong(b, M, pts, .7, .45);
    wallAlong(b, M, [[px, 10.35], [cx + s * .1, 10.35]], .55, .5);
    b.flat(M.snow, [[px, 10.35], ...pts, [cx, 10.35]], .42);
    shrubs.push([cx - s * .9, .7, 9.4, .55, .45, .5], [cx - s * 1.9, .7, 9.6, .5, .4, .45], [cx - s * .6, .7, 8.3, .5, .42, .5]);
  }
  // the island inside the horseshoe: a low snow mound with lit bushes
  const mound = new THREE.SphereGeometry(1, 24, 8, 0, 2 * PI, 0, PI / 2);
  mound.scale(4.1, .32, 1.75); mound.translate(0, 0, 8.95);
  b.put(M.snow, mound);
  for (const [x, z] of [[0, 8.5], [-2.3, 9.0], [2.3, 9.0], [-1.15, 9.75], [1.15, 9.75], [-3.4, 9.7], [3.4, 9.7]])
    shrubs.push([x, .42, z, .5, .4, .45]);
  // kerbs, dropped at the mouths; snow banked along the far one
  for (const [a, c] of [[-60, -12.8], [-4.9, 4.9], [8.3, 60]]) b.box(M.stone, a, c, 0, .1, 10.78, 10.92);
  b.box(M.stone, -60, 60, 0, .1, FAR_KERB - .02, FAR_KERB + .12);
  for (let x = -46; x < 46; x += 4){
    const sb = new THREE.SphereGeometry(1, 10, 5, 0, 2 * PI, 0, PI / 2);
    sb.scale(2.4 + (x % 3) * .3, .35, .5); sb.translate(x + 2, 0, FAR_KERB + .55);
    b.put(M.snow, sb);
  }
  lampPost(ctx, -17.4, 10.0);
  // a second street lamp by the left inner pier: the van parks under it
  lampPost(ctx, -3.3, 10.45);
  lampPost(ctx, 18.5, FAR_KERB + 1.4);
  snowman(ctx, -18.9, 8.4);
  return gm;
}

function wallAlong(b, M, pts, h0, h1){
  const mat4 = (x, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
  for (let i = 0; i < pts.length - 1; i++){
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const t = i / (pts.length - 1), h = h0 + (h1 - h0) * t;
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    const m = mat4((x0 + x1) / 2, (z0 + z1) / 2, ry);
    b.box(M.brick, -L / 2 - .02, L / 2 + .02, 0, h, -.12, .12, m);
    b.box(M.stone, -L / 2 - .03, L / 2 + .03, h, h + .07, -.16, .16, m);
    b.box(M.snow, -L / 2 - .03, L / 2 + .03, h + .07, h + .11, -.13, .13, m);
  }
}
function lampPost(ctx, x, z){
  const { b, M, bulbs } = ctx;
  b.lathe(M.iron, [[0, 0], [.16, 0], [.16, .1], [.11, .18], [.1, .5], [.065, .62], [.055, 2.9], [.08, 2.95], [.08, 3.05], [0, 3.05]], x, 0, z, 10);
  // a scrolled bracket ring under the lantern
  b.box(M.iron, x - .2, x + .2, 3.04, 3.09, z - .2, z + .2);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.rod(M.iron, new THREE.Vector3(x, 2.8, z), new THREE.Vector3(x + dx * .17, 3.05, z + dz * .17), .018, .018, 4);
  b.lantern({ glass: M.lantern, iron: M.iron }, x, 3.09, 3.55, z, .17);
  bulbs.add(new THREE.Vector3(x, 3.32, z), 950 + x, 2, 2.4, [1, .8, .55]);
}
function snowman(ctx, x, z){
  const { b, M } = ctx;
  for (const [r, y] of [[.58, .5], [.42, 1.32], [.3, 1.92]]){ const g = new THREE.SphereGeometry(r, 14, 10); g.translate(x, y, z); b.put(M.snow, g); }
  b.cyl(M.black, .22, .22, .05, x, 2.14, z, 12);
  b.cyl(M.black, .15, .15, .3, x, 2.16, z, 12);
  const nose = new THREE.ConeGeometry(.045, .26, 6); nose.rotateX(PI / 2); nose.translate(x, 1.92, z + .4);
  b.put(M.orange, nose);
  const sc = new THREE.TorusGeometry(.33, .07, 6, 14); sc.rotateX(PI / 2); sc.translate(x, 1.66, z);
  b.put(M.red, sc);
  for (const [dx, y, dz] of [[-.1, 2.0, .27], [.1, 2.0, .27], [0, 1.45, .4], [0, 1.25, .42], [0, .85, .55]]){
    const e = new THREE.SphereGeometry(.035, 5, 4); e.translate(x + dx, y, z + dz); b.put(M.black, e);
  }
}
