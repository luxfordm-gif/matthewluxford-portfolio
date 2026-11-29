// The front: the horseshoe drive and the garage drive, the piers and the low
// curved walls, the island, the kerb, the street with its ruts, the lamp post
// and the snowman. The ground is one canvas seen from above, with the contact
// shadows (under walls, beds, trees, cars' parking spots) baked in.
import * as THREE from 'three';
import { rng, vnoise, sstep, canvas, rgb, tex } from '../kit/tex.js';
import { snowyColours } from '../kit/geo.js';
import { SNOW, patch } from './materials.js';
import { KEVIN_ROUTE, NEIGHBOUR_ROUTE, CAR_PATH } from './story.js';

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
  // the sage house's drive, where its car stands (town.js)
  g.fillRect(-31.4, -1, 3, 11.9);
}

// what the day has left in the snow, pressed in blue-grey (multiplied, so
// they show on snow and all but vanish on the swept paving): Kevin's prints
// out and back, the neighbour's down his path and along the gutter, a kid's
// tramp round the snowman, and tyre tracks round the horseshoe and up the
// garage drive
function drawTracks(g){
  g.globalCompositeOperation = 'multiply';
  const r = rng(41);
  // prints along a list of [x, z] points: stride, half the gap between the
  // feet, the print's size, a sideways offset for the second set of prints
  const prints = (pts, { stride = .34, gap = .08, len = .13, wid = .07, off = 0, k = .6, skipRoad = false } = {}) => {
    let side = 1, carry = 0;
    for (let i = 0; i < pts.length - 1; i++){
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
      if (L < 1e-3) continue;
      const dx = (x1 - x0) / L, dz = (z1 - z0) / L, a = Math.atan2(dz, dx);
      for (let d = carry; d < L; d += stride){
        const o = side * gap + off + (r() - .5) * .03;
        const x = x0 + dx * d - dz * o, z = z0 + dz * d + dx * o;
        side = -side;
        if (skipRoad && z > KERB + .7) continue;
        const kk = k + (r() - .5) * .06;
        g.save(); g.translate(x, z); g.rotate(a + (r() - .5) * .2);
        g.fillStyle = rgb(kk, kk + .05, kk + .2);
        g.beginPath(); g.ellipse(0, 0, len, wid, 0, 0, 2 * PI); g.fill();
        g.restore();
      }
      carry = (carry + Math.ceil((L - carry) / stride) * stride) - L;
    }
  };
  const flat = route => route.p.filter(v => v.y < .1).map(v => [v.x, v.z]);
  const kev = flat(KEVIN_ROUTE);
  prints(kev, { off: -.16, skipRoad: true });
  prints(kev, { off: .16, skipRoad: true, k: .66 });
  const nb = flat(NEIGHBOUR_ROUTE);
  prints(nb, { stride: .4, gap: .1, len: .15, wid: .08, off: -.12 });
  prints(nb, { stride: .4, gap: .1, len: .15, wid: .08, off: .14, k: .66 });
  // a kid's wander round the snowman and back to the garage drive
  const loop = [];
  for (let i = 0; i <= 14; i++){ const a = i / 14 * 2 * PI * 1.1 + .4; loop.push([-18.9 + Math.cos(a) * (1.25 + .15 * Math.sin(a * 3)), 8.4 + Math.sin(a) * 1.1]); }
  prints([[-12.6, 6.4], [-14.5, 7.2], [-16.6, 7.6], ...loop, [-16.2, 9.2], [-14.2, 8.6], [-12.7, 8.2]], { stride: .3, k: .62 });
  // where the snowman's balls were rolled: broad flattened tracks
  g.lineCap = 'round';
  g.strokeStyle = rgb(.8, .83, .92); g.lineWidth = .55;
  g.beginPath(); g.moveTo(-22.6, 5.2); g.quadraticCurveTo(-21.4, 8.6, -19.6, 8.2); g.stroke();
  g.beginPath(); g.moveTo(-21.8, 10.2); g.quadraticCurveTo(-20.4, 9.4, -19.4, 8.7); g.stroke();
  // tyre tracks: two lines a track apart either side of a centreline
  const tyres = (pts, k = .66, w = .2, track = .76) => {
    for (const s of [-1, 1]){
      g.strokeStyle = rgb(k, k + .03, k + .1); g.lineWidth = w;
      g.beginPath();
      pts.forEach(([x, z], i) => {
        const [xa, za] = pts[Math.max(0, i - 1)], [xb, zb] = pts[Math.min(pts.length - 1, i + 1)];
        const L = Math.hypot(xb - xa, zb - za) || 1, nx = -(zb - za) / L, nz = (xb - xa) / L;
        const px = x + nx * s * track, pz = z + nz * s * track;
        if (i) g.lineTo(px, pz); else g.moveTo(px, pz);
      });
      g.stroke();
    }
  };
  const P = new THREE.Vector3(), hs = [];
  for (let i = 0; i <= 200; i++){ CAR_PATH.curve.getPointAt(i / 200, P); if (Math.abs(P.x) < 10.5) hs.push([P.x, Math.min(P.z, 12.6)]); }
  tyres(hs);
  tyres(hs.map(([x, z]) => [x * 1.02, z + .12]), .74, .16);
  tyres([[-11.3, -3.6], [-11.2, 2], [-10.6, 6.6], [-9.8, 9.4], [-9.4, 12.2]], .7);
  tyres([[27.1, -1], [27.1, 6], [27.2, 12.4]], .72);
  tyres([[-29.9, -1], [-29.9, 6], [-29.6, 12.4]], .72);
  g.globalCompositeOperation = 'source-over';
  // the patch the neighbour has cleared at the gutter: scraped back to the
  // wet road, ragged at the edges
  for (let i = 0; i < 40; i++){
    const x = 1.4 + r() * 2.8, z = 11.0 + r() * .9, rr = .18 + r() * .25;
    g.fillStyle = 'rgba(70,72,84,.35)';
    g.beginPath(); g.ellipse(x, z, rr * 1.4, rr * .7, 0, 0, 2 * PI); g.fill();
  }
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
  // the hedge, the picket fence, the bird table, the sledge, the snowman,
  // the jockeys' plinths
  strip(12.5, 18.9, 10.2, .7, .6);
  strip(-24.6, -15.7, 10.72, .35, .78);
  blob(-16.3, 5.4, .45, .4, .7); blob(-5.2, 3.95, .45, .3, .72); blob(-18.9, 8.45, .75, .6, .72);
  for (const s of [-1, 1]) blob(s * 2.15, 4.24, .3, .26, .7);
  for (const s of [-1, 1]) blob(s * 2.15, 3.8, .5, .42, .62);
  // the trees' roots (the treehouse tree's too, main.js TREEHOUSE)
  for (const [x, z] of [[-13.5, 3], [11.5, 6.5], [10.4, -11.2], [-22, 5.5], [16.5, 2.5], [-31, 1.5], [31, 4]]) blob(x, z, 2.2, 1.6, .62);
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
  drawTracks(g);
  drawContact(g);
  const map = tex(c, false);
  map.anisotropy = 8;
  // the specular map: the paving and the road's ruts shine when wet
  const SP = 6, sc = canvas(W / 4, H / 4), sg = sc.getContext('2d');
  sg.fillStyle = '#000'; sg.fillRect(0, 0, sc.width, sc.height);
  toWorld(sg, SP);
  drawPaving(sg, rgb(.9, .9, .9));
  sg.fillStyle = rgb(.7, .7, .7); sg.fillRect(1.4, 11.0, 2.8, .9);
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
      capSnow(b, M, x, 2.12, z, .12, .32);
      bulbs.add(new THREE.Vector3(x, 1.95, z), 900 + x, 2, 1.6, [1, .74, .5]);
    } else {
      const sg = new THREE.SphereGeometry(.24, 10, 6); sg.translate(x, 1.96, z);
      b.put(M.stone, sg);
    }
  };
  pier(-13.4, true); pier(-4.3, false); pier(4.3, false); pier(8.9, true);
  // snow drifted against the piers, the garage and wings, the lamp posts
  const drift = (x, z, sx, sy, sz, ry = 0) => {
    const g = new THREE.SphereGeometry(1, 10, 4, 0, 2 * PI, 0, PI / 2);
    g.scale(sx, sy, sz); g.rotateY(ry); g.translate(x, 0, z);
    b.put(M.snow, g);
  };
  for (const x of [-13.4, -4.3, 4.3, 8.9]){ drift(x - .15, 9.85, .75, .3, .38, .2); drift(x + .2, 10.82, .55, .18, .16); }
  for (const x of [-13.25, -9.75]) drift(x, -3.75, .65, .4, .45);
  for (const s of [-1, 1]) drift(s * 8.6, -4.4, 1.0, .32, .35);
  for (const [x, z] of [[-17.4, 10.0], [-3.3, 10.45], [18.5, FAR_KERB + 1.4]]) drift(x - .1, z - .05, .42, .2, .36);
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
  mailbox(ctx, -14.9, 10.66);
  hydrant(ctx, 15.2, 10.5);
  pathLights(ctx);
  picketFence(ctx, -24.6, -15.7, 10.7);
  hedge(ctx, 12.5, 18.9, 9.85);
  sledge(ctx, -5.15, 3.53);
  birdTable(ctx, -16.3, 5.4);
  // the path lights' caps glow with the lamps
  if (ctx.onLight) ctx.onLight.push(k => M.pathGlass.emissive.setRGB(...[1, .72, .4].map(v => v * 2.2 * k.lOn)));
  // the neighbour's heap from the gutter, banked against the kerb
  drift(.9, 10.95, .75, .3, .3, .1);
  drift(1.6, 10.98, .45, .2, .22);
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
  capSnow(b, M, x, 3.55, z, .17, .46);
  bulbs.add(new THREE.Vector3(x, 3.32, z), 950 + x, 2, 2.4, [1, .8, .55]);
}
function snowman(ctx, x, z){
  const { b, M } = ctx;
  for (const [r, y] of [[.58, .5], [.42, 1.32], [.3, 1.92]]){ const g = new THREE.SphereGeometry(r, 20, 14); g.translate(x, y, z); b.put(M.snow, g); }
  // a black hat with a red band
  b.cyl(M.black, .22, .22, .05, x, 2.14, z, 16);
  b.cyl(M.black, .15, .15, .3, x, 2.16, z, 16);
  b.cyl(M.red, .155, .155, .06, x, 2.2, z, 16);
  const cap = new THREE.SphereGeometry(.14, 16, 4, 0, 2 * PI, 0, PI / 2); cap.scale(1, .3, 1); cap.translate(x, 2.46, z); b.put(M.snow, cap);
  // a carrot nose, ridged, a little upturned
  const nose = new THREE.ConeGeometry(.05, .3, 8, 3); nose.rotateX(PI / 2 - .12); nose.translate(x, 1.93, z + .42);
  b.put(M.orange, nose);
  // the scarf: a band round the neck and two tails hanging down the front
  const sc = new THREE.TorusGeometry(.33, .075, 8, 20); sc.rotateX(PI / 2); sc.translate(x, 1.66, z);
  b.put(M.red, sc);
  for (const [dx, rz, len] of [[.12, .12, .42], [.2, .22, .34]]){
    const t = new THREE.BoxGeometry(.12, len, .04); t.translate(0, -len / 2, 0); t.rotateZ(rz); t.rotateX(-.35);
    t.translate(x + dx, 1.64, z + .33);
    b.put(M.red, t);
    // a fringe of stripes on the tail
    const f = new THREE.BoxGeometry(.125, .03, .045); f.translate(0, -len + .05, 0); f.rotateZ(rz); f.rotateX(-.35); f.translate(x + dx, 1.64, z + .33);
    b.put(M.snow, f);
  }
  // coal eyes, a coal smile and three buttons
  const coal = [[-.1, 2.0, .27], [.1, 2.0, .27], [0, 1.45, .4], [0, 1.25, .42], [0, .85, .55]];
  for (let k = 0; k < 5; k++){ const a = -.6 + k * .3; coal.push([Math.sin(a) * .12, 1.82 - Math.cos(a) * .04 + .03, .29 + Math.cos(a) * .012]); }
  coal.forEach(([dx, y, dz], k) => {
    const e = new THREE.SphereGeometry(k < 5 ? .035 : .022, 6, 5); e.translate(x + dx, y, z + dz); b.put(M.black, e);
  });
  // stick arms with forked twig hands
  for (const s of [-1, 1]){
    const sh = new THREE.Vector3(x + s * .36, 1.42, z + .02), el = new THREE.Vector3(x + s * .7, 1.62 + (s > 0 ? .12 : -.02), z + .1), hand = new THREE.Vector3(x + s * .98, 1.82 + (s > 0 ? .22 : .04), z + .14);
    b.rod(M.stem, sh, el, .028, .022, 5);
    b.rod(M.stem, el, hand, .022, .014, 5);
    for (const [fx, fy] of [[.12, .1], [.15, -.02], [.04, .14]]) b.rod(M.stem, hand, hand.clone().add(new THREE.Vector3(s * fx, fy, .02)), .011, .006, 4);
  }
}

// low bollard lights round the island inside the horseshoe: a black post, a
// frosted cap lit with the lamps, a hat of snow; and their halos
function pathLights(ctx){
  const { b, M, bulbs } = ctx;
  for (const [x, z] of [[-4.55, 7.05], [-2.4, 6.6], [2.4, 6.6], [4.55, 7.05], [-5.0, 9.6], [5.0, 9.6]]){
    b.cyl(M.iron, .055, .05, .42, x, 0, z, 8);
    b.cyl(M.pathGlass, .07, .07, .1, x, .42, z, 10);
    b.cyl(M.iron, .09, .02, .07, x, .52, z, 10);
    const sn = new THREE.SphereGeometry(.085, 10, 4, 0, 2 * PI, 0, PI / 2); sn.scale(1, .5, 1); sn.translate(x, .57, z);
    b.put(M.snow, sn);
    bulbs.add(new THREE.Vector3(x, .47, z), 960 + x * 3 + z, 2, .55, [1, .72, .45]);
  }
}

// a white picket fence along the street, snow on its rails and caps, a
// string of lights looped along it between the posts
function picketFence(ctx, x0, x1, z){
  const { b, bf, M, bulbs } = ctx;
  b.box(M.trim, x0, x1, .32, .38, z - .02, z + .02);
  b.box(M.trim, x0, x1, .72, .78, z - .02, z + .02);
  bf.box(M.snow, x0, x1, .78, .8, z - .025, z + .025);
  bf.box(M.snow, x0, x1, .38, .4, z - .025, z + .025);
  for (let x = x0; x <= x1 + 1e-3; x += .16){
    const post = Math.abs(((x - x0) / 1.92) - Math.round((x - x0) / 1.92)) < .01;
    const w = post ? .05 : .03, h = post ? 1.0 : .92;
    b.box(M.trim, x - w, x + w, 0, h, z + (post ? -.05 : .02), z + (post ? .05 : .045));
    const cap = new THREE.ConeGeometry(w * 1.25, .07, 4); cap.rotateY(PI / 4); cap.translate(x, h + .035, z + (post ? 0 : .033));
    bf.put(M.snow, cap);
  }
  const pts = [];
  for (let x = x0; x < x1; x += 1.92) for (let k = 0; k <= 6; k++){ const t = k / 6; pts.push(new THREE.Vector3(x + Math.min(1.92, x1 - x) * t, .92 - .16 * Math.sin(PI * t), z + .07)); }
  bulbs.line(pts, { sp: .22 });
}

// a low clipped hedge with snow on top and lights draped over it
function hedge(ctx, x0, x1, z){
  const { b, M, bulbs } = ctx;
  const L = x1 - x0, n = Math.round(L / .5);
  const g = new THREE.BoxGeometry(L, .9, .8, n * 3, 4, 3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++){
    const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
    const k = .05 * Math.sin(px * 7.1 + pz * 3) * Math.sin(py * 9 + px * 2) + .04 * Math.sin(px * 13 + 1);
    p.setXYZ(i, px, py + (py > .4 ? k * .6 + .04 * Math.sin(px * 2.3) : 0), pz * (1 + k * 1.6) - (py > .4 ? Math.sign(pz) * .06 : 0));
  }
  g.computeVertexNormals();
  snowyColours(g, [.025, .085, .04], SNOW, { lo: .45, hi: .8, amt: .95, rnd: rng(61), vary: .3 });
  g.translate((x0 + x1) / 2, .45, z);
  b.put(M.foliage, g);
  const pts = [];
  for (let x = x0 + .1; x <= x1 - .1; x += .45) pts.push(new THREE.Vector3(x, .62 + .22 * Math.abs(Math.sin((x - x0) * 2.1)), z + .44));
  bulbs.line(pts, { sp: .24 });
}

// a red sledge propped against the low curved wall of the left bed, on the
// drive side, its slats to the drive and the curled front up over the
// coping: two runners and five slats in red, a wooden bar, a rope, snow on
// the top edge. x, z: the foot of the wall where it stands (the bed's
// ellipse, house.js beds); it stands out from the wall on the wall's normal
// and leans back onto it
function sledge(ctx, x, z){
  const { b, M } = ctx;
  // the wall's outward normal there, and the sledge's foot out along it
  const n = new THREE.Vector2((x + 4) / (5.6 * 5.6), z / (3.6 * 3.6)).normalize();
  const R = new THREE.Matrix4().makeRotationY(Math.atan2(n.x, n.y)).premultiply(new THREE.Matrix4().makeTranslation(x + n.x * .5, 0, z + n.y * .5));
  const lean = new THREE.Matrix4().makeRotationX(-.6);
  const m = R.clone().multiply(lean);
  for (const s of [-1, 1]){
    b.box(M.red, s * .2 - .02, s * .2 + .02, 0, 1.1, -.05, .03, m);
    const curl = new THREE.TorusGeometry(.09, .018, 4, 8, PI); curl.rotateY(PI / 2); curl.translate(s * .2, 1.1, -.04);
    b.put(M.red, curl, m);
  }
  for (let k = 0; k < 5; k++) b.box(M.red, -.25, .25, .12 + k * .2, .27 + k * .2, .03, .06, m);
  // the steering bar across the front, in plain wood
  b.box(M.wood, -.27, .27, .98, 1.02, .02, .07, m);
  b.box(M.snow, -.25, .25, 1.02, 1.04, .03, .1, m);
  b.rod(M.stem, new THREE.Vector3(-.2, 1.16, -.04).applyMatrix4(m), new THREE.Vector3(.02, .45, .25).applyMatrix4(m), .01, .01, 4);
  b.rod(M.stem, new THREE.Vector3(.2, 1.16, -.04).applyMatrix4(m), new THREE.Vector3(.02, .45, .25).applyMatrix4(m), .01, .01, 4);
}

// a bird table on the lawn: a post, a tray with a roof on four little posts,
// snow on the roof, seed, and a cardinal on the edge
function birdTable(ctx, x, z){
  const { b, M } = ctx;
  b.box(M.wood, x - .04, x + .04, 0, 1.3, z - .04, z + .04);
  for (const s of [-1, 1]) b.rod(M.wood, new THREE.Vector3(x, .15, z), new THREE.Vector3(x + s * .28, 0, z), .025, .025, 4);
  b.box(M.wood, x - .3, x + .3, 1.3, 1.35, z - .25, z + .25);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(M.wood, x + sx * .27 - .015, x + sx * .27 + .015, 1.35, 1.65, z + sz * .22 - .015, z + sz * .22 + .015);
  b.gableRoof(M.wood, x, .36, 1.65, 1.85, z - .32, z + .32, new THREE.Matrix4().makeRotationY(PI / 2).premultiply(new THREE.Matrix4().makeTranslation(x, 0, z)).multiply(new THREE.Matrix4().makeTranslation(-x, 0, -z)));
  b.gableRoof(M.snow, x, .34, 1.68, 1.87, z - .3, z + .3, new THREE.Matrix4().makeRotationY(PI / 2).premultiply(new THREE.Matrix4().makeTranslation(x, 0, z)).multiply(new THREE.Matrix4().makeTranslation(-x, 0, -z)));
  b.box(M.stem, x - .2, x + .2, 1.35, 1.37, z - .15, z + .15);
  // the cardinal: body, head, crest, tail, a dark mask
  const bx = x + .22, by = 1.42, bz = z + .2;
  const body = new THREE.SphereGeometry(.05, 8, 6); body.scale(1.4, 1, 1); body.translate(bx, by, bz); b.put(M.red, body);
  const head = new THREE.SphereGeometry(.033, 8, 6); head.translate(bx + .06, by + .04, bz); b.put(M.red, head);
  const crest = new THREE.ConeGeometry(.018, .05, 5); crest.rotateZ(-.5); crest.translate(bx + .055, by + .08, bz); b.put(M.red, crest);
  const tail = new THREE.BoxGeometry(.08, .012, .035); tail.rotateZ(.4); tail.translate(bx - .09, by + .02, bz); b.put(M.red, tail);
  const beak = new THREE.ConeGeometry(.012, .03, 4); beak.rotateZ(-PI / 2); beak.translate(bx + .1, by + .04, bz); b.put(M.orange, beak);
}

// snow on a lantern's hipped cap (kit/geo.js lantern: y1 its top, hw its
// half width, h its height): a second, slightly larger pyramid on the slopes
function capSnow(b, M, x, y1, z, hw, h){
  const base = y1 + hw * .16, R = hw * 1.75, H = h * .42;
  const g = new THREE.ConeGeometry(R * .98, H * .98, 4); g.rotateY(PI / 4); g.translate(x, base + H * .06 + H * .49, z);
  b.put(M.snow, g);
}
// the McCallisters' mailbox at the kerb: a post, a round-topped box with a
// red flag up, a cushion of snow on top (no lettering)
function mailbox(ctx, x, z){
  const { b, M } = ctx;
  b.box(M.wood, x - .05, x + .05, 0, 1.0, z - .05, z + .05);
  b.box(M.wood, x - .1, x + .1, .95, 1.0, z - .28, z + .2);
  b.box(M.iron, x - .11, x + .11, 1.0, 1.13, z - .27, z + .22);
  const top = new THREE.CylinderGeometry(.11, .11, .49, 10, 1, false, 0, PI);
  top.rotateX(PI / 2); top.rotateZ(PI / 2); top.translate(x, 1.13, z - .025);
  b.put(M.iron, top);
  const sn = new THREE.CylinderGeometry(.125, .125, .47, 10, 1, false, 0, PI);
  sn.rotateX(PI / 2); sn.rotateZ(PI / 2); sn.scale(1, .55, 1); sn.translate(x, 1.19, z - .025);
  b.put(M.snow, sn);
  b.box(M.red, x + .11, x + .125, 1.05, 1.32, z - .2, z - .16);
  b.box(M.red, x + .11, x + .125, 1.24, 1.32, z - .2, z - .06);
}
// a red fire hydrant on the verge, snow on its bonnet
function hydrant(ctx, x, z){
  const { b, M } = ctx;
  b.lathe(M.red, [[0, 0], [.17, 0], [.17, .06], [.13, .08], [.12, .55], [.15, .58], [.15, .62], [.12, .66], [.06, .74], [.03, .78], [0, .78]], x, 0, z, 10);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1]]) b.rod(M.red, new THREE.Vector3(x, .42, z), new THREE.Vector3(x + dx * .21, .42, z + dz * .21), .055, .055, 6);
  const sn = new THREE.SphereGeometry(.14, 10, 4, 0, 2 * PI, 0, PI / 2); sn.scale(1, .45, 1); sn.translate(x, .66, z);
  b.put(M.snow, sn);
}
