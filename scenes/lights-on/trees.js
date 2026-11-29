// Bare winter trees. The trunk and limbs are tapered tubes with snow lying
// along their tops; the fine twigs are 1px lines so they always read against
// the sky and the lit town, like the illustration's ink. The big left tree
// holds the treehouse.
import * as THREE from 'three';
import { UP, mat4, snowyColours } from '../kit/geo.js';
import { rng } from '../kit/tex.js';
import { SNOW } from './materials.js';

const PI = Math.PI;
const BARK = [.2, .17, .15];

// grow a tree into the builder; returns the number of segments
export function tree(ctx, x0, z0, seed, lean, { scale = 1, lights = true, maxDepth = 7, y0 = 0, twigs = ctx.twigs, rodMin = .03 } = {}){
  const { b, M, bulbs } = ctx;
  const rnd = rng(seed);
  const segs = [];
  const grow = (a, dir, len, r, depth) => {
    const n = depth < 2 ? 4 : depth < 4 ? 3 : 2;
    let p = a.clone(), d = dir.clone().normalize();
    const start = a.clone();
    for (let i = 0; i < n; i++){
      const q = p.clone().addScaledVector(d, len / n);
      segs.push([p, q, r * (1 - .3 * i / n), r * (1 - .3 * (i + 1) / n), depth]);
      p = q;
      d.add(new THREE.Vector3(rnd() - .5, rnd() - .45, rnd() - .5).multiplyScalar(.3)).add(new THREE.Vector3(0, .04, 0)).normalize();
    }
    const rEnd = r * .7;
    if (rEnd < .016 * scale || depth > maxDepth) return;
    const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < .95 ? UP : new THREE.Vector3(1, 0, 0)).normalize();
    const v = new THREE.Vector3().crossVectors(d, u);
    const kids = depth === 0 ? 4 : rnd() < .6 ? 2 : 3;
    const a0 = rnd() * 2 * PI;
    for (let k = 0; k < kids; k++){
      const an = a0 + k * 2 * PI / kids + (rnd() - .5) * .8;
      const sp = depth === 0 ? .5 + .25 * rnd() : .32 + .3 * rnd();
      const cd = d.clone().multiplyScalar(Math.cos(sp)).addScaledVector(u, Math.sin(sp) * Math.cos(an)).addScaledVector(v, Math.sin(sp) * Math.sin(an));
      cd.y += .12; cd.x += lean * .06;
      grow(p, cd, depth === 0 ? (3.3 + rnd() * .6) * scale : len * (.66 + .1 * rnd()), rEnd * (kids === 2 ? .8 : .7), depth + 1);
    }
    // short side shoots along the bigger branches, for a denser crown
    if (depth >= 1 && depth <= 4){
      for (let k = 0; k < 3; k++){
        const o = start.clone().lerp(p, .3 + .55 * rnd());
        const an = rnd() * 2 * PI;
        const cd = d.clone().multiplyScalar(.6).addScaledVector(u, Math.cos(an)).addScaledVector(v, Math.sin(an)).add(new THREE.Vector3(0, .3, 0));
        grow(o, cd, len * .4, Math.max(.017 * scale, r * .35), depth + 2);
      }
    }
  };
  grow(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(lean * .07, 1, 0), 5.2 * scale, .46 * scale, 0);
  for (const [a, c, ra, rb, depth] of segs){
    if (rb < rodMin * scale){ twigs.push(a.x, a.y, a.z, c.x, c.y, c.z); continue; }
    const g = b.rod(M.bark, a, c, ra, rb, depth < 2 ? 7 : 4);
    const n = g.attributes.normal, col = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++){
      const sn = THREE.MathUtils.smoothstep(n.getY(i), .45, .8) * (depth < 4 ? .9 : .5);
      for (let j = 0; j < 3; j++) col[i * 3 + j] = BARK[j] * (1 - sn) + SNOW[j] * sn;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // a spiral of bulbs round the trunk and the big limbs
    if (lights && depth <= 1 && rb > .12 * scale){
      const d = new THREE.Vector3().subVectors(c, a), L = d.length(); d.normalize();
      const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < .9 ? UP : new THREE.Vector3(1, 0, 0)).normalize();
      const v = new THREE.Vector3().crossVectors(d, u);
      for (let s = 0; s < L; s += .3){
        const th = (s + a.y) * 2.5, rr = ra + (rb - ra) * s / L + .04;
        bulbs.add(a.clone().addScaledVector(d, s).addScaledVector(u, Math.cos(th) * rr).addScaledVector(v, Math.sin(th) * rr), 1000 + a.y * 3.3 + s * 1.7 + x0);
      }
    }
  }
  return segs.length;
}

// a plank treehouse on a platform round the trunk, a slate roof with snow,
// a lit window and a ladder nailed up the trunk, bulbs along the eave
export function treehouse(ctx, x, y, z){
  const { b, M, G, bulbs } = ctx;
  b.box(M.wood, x - 1.25, x + 1.25, y - .12, y, z - 1.0, z + 1.1);
  for (const [dx, dz] of [[-1.15, -.9], [1.15, -.9], [-1.15, 1.0], [1.15, 1.0]]) b.box(M.wood, x + dx - .05, x + dx + .05, y - 1.6, y, z + dz - .05, z + dz + .05);
  b.box(M.wood, x - .85, x + .85, y, y + 1.25, z - .65, z + .6);
  b.gableRoof(M.slate, x, 1.05, y + 1.25, y + 2.0, z - .85, z + .8);
  b.gable(M.wood, .85, .65, .05, mat4(x, y + 1.25, z + .6));
  b.rod(M.snow, new THREE.Vector3(x, y + 2.02, z - .85), new THREE.Vector3(x, y + 2.02, z + .8), .07, .07, 5);
  b.box(M.snow, x - 1.25, x + 1.25, y, y + .05, z + .6, z + 1.1);
  ctx.windowAt(mat4(x + .2, y + .7, z + .6), .26, .26, { glass: G.small, lintel: false, bulbs: false, th: .5 });
  // a railing along the front of the platform
  b.box(M.wood, x - 1.25, x + 1.25, y + .5, y + .56, z + 1.05, z + 1.1);
  for (let k = 0; k <= 5; k++) b.box(M.wood, x - 1.22 + k * .488, x - 1.18 + k * .488, y, y + .5, z + 1.05, z + 1.1);
  // the ladder: two rails and rungs down to the snow
  for (const dx of [-.62, -.32]) b.box(M.wood, x + dx - .03, x + dx + .03, 0, y, z + 1.2, z + 1.26);
  for (let k = 1; k < y / .4; k++) b.box(M.wood, x - .62, x - .32, k * .4 - .02, k * .4 + .02, z + 1.2, z + 1.27);
  bulbs.line([new THREE.Vector3(x - 1.05, y + 1.25, z + .82), new THREE.Vector3(x, y + 2.0, z + .82), new THREE.Vector3(x + 1.05, y + 1.25, z + .82)], { sp: .18 });
}

// the shrubs collected in ctx.shrubs while the house and grounds build
// ([x, y, z, sx, sy, sz] each): one gently bumped ball, instanced, snow on
// the tops, a few sparkles each (ctx.sparkle, when the scene has bulbs)
export function buildShrubs(ctx, parent = ctx.scene){
  const { M, shrubs } = ctx;
  const g = new THREE.IcosahedronGeometry(1, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++){
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const k = 1 + .05 * Math.sin(v.x * 4 + 1) * Math.sin(v.y * 3.5) * Math.sin(v.z * 4.5 + 2) + .025 * Math.sin(v.x * 11 + v.z * 9);
    v.multiplyScalar(k); v.y = Math.max(v.y, -.55);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  snowyColours(g, [.03, .1, .05], SNOW, { lo: .5, hi: .8, rnd: rng(4), vary: .35 });
  const im = new THREE.InstancedMesh(g, M.foliage, shrubs.length);
  shrubs.forEach(([x, y, z, sx, sy, sz], i) => {
    im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, i * 1.7), new THREE.Vector3(sx, sy, sz)));
    if (ctx.sparkle) ctx.sparkle(new THREE.Vector3(x, y, z), new THREE.Vector3(sx, sy, sz).multiplyScalar(1.04), Math.round(10 * sx * sz / .25 + 3));
  });
  im.castShadow = im.receiveShadow = true;
  parent.add(im);
  return im;
}

// a snow-dusted fir: five drooping tiers on a lathe, ragged by angle, snow
// lying on the tops of the tiers (vertex colours), a stub of trunk; lights
// is how many warm sparkles to scatter through it (ctx.sparkle)
export function fir(ctx, x, z, h, { seed = 1, lights = 0, y0 = 0, b = ctx.b } = {}){
  const { M } = ctx;
  const r = rng(seed), tiers = 5, R = h * .3, yb = h * .12, dy = (h - yb) / tiers;
  const prof = [[0, yb - .05]];
  for (let i = 0; i < tiers; i++){
    const ri = R * (1 - i / tiers * .82) * (.9 + .2 * r());
    prof.push([ri, yb + i * dy - .04 * dy], [ri * .45, yb + (i + 1) * dy - .02]);
  }
  prof.push([0, h]);
  const g = new THREE.LatheGeometry(prof.map(([a, c]) => new THREE.Vector2(a, c)), 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++){
    const px = p.getX(i), pz = p.getZ(i), a = Math.atan2(pz, px), k = 1 + .14 * Math.sin(a * 5 + seed + p.getY(i) * 3) + .06 * Math.sin(a * 11 + seed * 3);
    p.setXYZ(i, px * k, p.getY(i), pz * k);
  }
  g.computeVertexNormals();
  snowyColours(g, [.02, .07, .04], SNOW, { lo: .2, hi: .6, amt: .85, rnd: r, vary: .4 });
  g.translate(x, y0, z);
  b.put(M.foliage, g);
  b.cyl(M.stem, .12 * h / 4, .09 * h / 4, yb + .1, x, y0, z, 6);
  if (lights && ctx.sparkle) ctx.sparkle(new THREE.Vector3(x, y0 + h * .45, z), new THREE.Vector3(R * .75, h * .38, R * .75), lights);
}
