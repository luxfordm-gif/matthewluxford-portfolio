// Bare winter trees. The trunk and limbs are tapered tubes with snow lying
// along their tops; the fine twigs are 1px lines so they always read against
// the sky and the lit town, like the illustration's ink. The treehouse is
// up the big bare tree in the back garden on the right, with the zip wire
// down to it from the house (main.js).
import * as THREE from 'three';
import { UP, mat4, snowyColours } from '../kit/geo.js';
import { rng } from '../kit/tex.js';
import { SNOW } from './materials.js';

const PI = Math.PI;
const BARK = [.2, .17, .15];

// grow a tree into the builder; returns { count, trunk } (trunk: the first
// limb's segments, [a, c, ra, rb], for trunkAt)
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
  return { count: segs.length, trunk: segs.filter(q => q[4] === 0) };
}
// where the trunk is at height y, and how thick: { x, z, r }
export function trunkAt(trunk, y){
  for (const [a, c, ra, rb] of trunk) if (y <= c.y || c === trunk[trunk.length - 1][1]){
    const t = Math.max(0, Math.min(1, (y - a.y) / (c.y - a.y)));
    return { x: a.x + (c.x - a.x) * t, z: a.z + (c.z - a.z) * t, r: ra + (rb - ra) * t };
  }
  return null;
}

// a plank treehouse on a platform round the trunk, a slate roof with snow,
// a lit window and a ladder nailed up the trunk, bulbs along the eave; x, z
// the hut's middle (the trunk runs up through its back), y the platform.
// Returns where the zip wire ties on: a post at the platform's front left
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
  // the zip wire's post at the front left corner, braced to the railing
  b.box(M.wood, x - 1.25, x - 1.15, y, y + 1.35, z + .95, z + 1.05);
  b.box(M.wood, x - 1.3, x - 1.1, y + 1.27, y + 1.33, z + .95, z + 1.05);
  b.box(M.snow, x - 1.3, x - 1.1, y + 1.33, y + 1.36, z + .95, z + 1.05);
  return new THREE.Vector3(x - 1.2, y + 1.22, z + 1.0);
}

// the zip wire from the house down to the treehouse: a steel cable sagging
// between a and c (a tube for close up, and a 1px line in the twigs so it
// reads from afar), a bracket on the wall at a, and the trolley parked up at
// the top with its T-bar hanging under it
export function zipWire(ctx, a, c, { sag = .28 } = {}){
  const { b, bf, M, twigs } = ctx;
  const pts = [];
  for (let i = 0; i <= 12; i++){ const t = i / 12; pts.push(a.clone().lerp(c, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))); }
  bf.put(M.iron, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, .016, 4, false));
  for (let i = 0; i < pts.length - 1; i++) twigs.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
  // the bracket: a plate on the wall and an arm out to the cable
  b.box(M.iron, a.x - .03, a.x, a.y - .12, a.y + .12, a.z - .08, a.z + .08);
  b.rod(M.iron, new THREE.Vector3(a.x - .02, a.y, a.z), a, .022, .022, 4);
  // the trolley a little way down, the bar hanging from it
  const p = new THREE.CatmullRomCurve3(pts).getPointAt(.09), q = p.clone().add(new THREE.Vector3(0, -.5, 0));
  const d = c.clone().sub(a).setY(0).normalize(), sd = new THREE.Vector3(-d.z, 0, d.x);
  b.box(M.red, -.07, .07, -.04, .05, -.04, .04, new THREE.Matrix4().makeRotationY(Math.atan2(d.x, d.z) + Math.PI / 2).setPosition(p));
  b.rod(M.iron, p, q, .01, .01, 4);
  b.rod(M.iron, q.clone().addScaledVector(sd, -.22), q.clone().addScaledVector(sd, .22), .018, .018, 5);
}

// the shrubs collected in ctx.shrubs while the house and grounds build
// ([x, y, z, sx, sy, sz] each): one gently bumped ball, instanced, snow on
// the tops, a few sparkles each (ctx.sparkle, when the scene has bulbs)
export function buildShrubs(ctx, parent = ctx.scene){
  const { M, shrubs } = ctx;
  // three habits, so the beds aren't all one ball: a bumped round box
  // ball, a lumpy spreading mound (clumped lobes, flatter) and an upright
  // cone of a juniper; each a shade of its own green
  const bumpy = (f) => {
    const g = new THREE.IcosahedronGeometry(1, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++){
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      f(v);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  };
  const ball = bumpy(v => { v.multiplyScalar(1 + .05 * Math.sin(v.x * 4 + 1) * Math.sin(v.y * 3.5) * Math.sin(v.z * 4.5 + 2) + .025 * Math.sin(v.x * 11 + v.z * 9)); v.y = Math.max(v.y, -.55); });
  const mound = bumpy(v => {
    const lobes = .14 * Math.max(0, Math.sin(v.x * 5 + 2) * Math.sin(v.z * 5.5 + 1)) + .05 * Math.sin(v.x * 13 + v.y * 7) * Math.sin(v.z * 11);
    v.multiplyScalar(1 + lobes); v.x *= 1.18; v.z *= 1.18; v.y = Math.max(v.y * .78, -.45);
  });
  const cone = bumpy(v => {
    const t = (v.y + 1) / 2;
    const w = Math.pow(1 - t, .8) * 1.05 + .06;
    v.x *= w; v.z *= w; v.y = v.y * 1.25 + .2;
    v.multiplyScalar(1 + .06 * Math.sin(Math.atan2(v.z, v.x) * 9 + v.y * 6));
    v.y = Math.max(v.y, -.6);
  });
  const kinds = [[ball, [.03, .1, .05]], [mound, [.035, .095, .035]], [cone, [.02, .075, .06]]];
  const lists = kinds.map(() => []);
  shrubs.forEach((s, i) => { if (s) lists[s[6] ?? (i % 5 === 2 ? 1 : i % 7 === 4 ? 2 : 0)].push(s); });
  const out = [];
  kinds.forEach(([g, col], kk) => {
    const list = lists[kk];
    if (!list.length) return;
    snowyColours(g, col, SNOW, { lo: .5, hi: .8, rnd: rng(4 + kk), vary: .35 });
    const im = new THREE.InstancedMesh(g, M.foliage, list.length);
    list.forEach(([x, y, z, sx, sy, sz], i) => {
      const sc = kk === 2 ? new THREE.Vector3(sx * .8, sy * 1.25, sz * .8) : new THREE.Vector3(sx, sy, sz);
      im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, i * 1.7 + kk), sc));
      if (ctx.sparkle) ctx.sparkle(new THREE.Vector3(x, y + (kk === 2 ? sy * .2 : 0), z), sc.clone().multiplyScalar(1.04), Math.round(10 * sx * sz / .25 + 3));
    });
    im.castShadow = im.receiveShadow = true;
    parent.add(im);
    out.push(im);
  });
  return out[0];
}

// a snow-dusted fir: tiers of drooping boughs on a lathe, each tier a
// curved skirt (sagging out to its tips, then up the top to the next tier),
// its rim cut into ragged bough tips by angle, snow lying on the tops of the
// tiers (vertex colours), a stub of trunk. 26 sides near the house (14 past
// 24m out), so the outline stays round and the tips read when the camera
// zooms in; lights is how many warm sparkles to scatter through it
// (ctx.sparkle)
export function fir(ctx, x, z, h, { seed = 1, lights = 0, y0 = 0, b = ctx.b, segs = 0 } = {}){
  const { M } = ctx;
  const r = rng(seed), tiers = h > 2 ? 6 : 4, R = h * .3, yb = h * .12, dy = (h - yb) / tiers;
  // sides by how near the house it stands: round up close, fewer further out
  if (!segs) segs = Math.hypot(x, z) < 24 ? 26 : 14;
  const prof = [[0, yb - .05]];
  const rims = [];
  for (let i = 0; i < tiers; i++){
    const ri = R * (1 - i / tiers * .84) * (.9 + .2 * r()), y = yb + i * dy;
    // underside back in to the trunk, the drooping tip, then the bough's
    // upper surface arching up to the next tier
    prof.push([ri, y - .05 * dy], [ri * .86, y + .12 * dy], [ri * .6, y + .45 * dy], [ri * .36, y + .98 * dy]);
    rims.push([y - .05 * dy, ri]);
  }
  prof.push([0, h]);
  const g = new THREE.LatheGeometry(prof.map(([a, c]) => new THREE.Vector2(a, c)), segs);
  const p = g.attributes.position;
  const ph = r() * 6;
  for (let i = 0; i < p.count; i++){
    const px = p.getX(i), pz = p.getZ(i), py = p.getY(i), a = Math.atan2(pz, px), rad = Math.hypot(px, pz);
    // how near the rim of its tier this vertex is: the bough tips only
    let tip = 0;
    for (const [ry, rr] of rims) tip = Math.max(tip, Math.exp(-Math.pow((py - ry) / (dy * .22), 2)) * THREE.MathUtils.smoothstep(rad, rr * .6, rr));
    const k = 1 + .1 * Math.sin(a * 5 + seed + py * 3) + .05 * Math.sin(a * 11 + seed * 3) + tip * (.16 * Math.abs(Math.sin(a * 9 + ph + py)) - .08);
    p.setXYZ(i, px * k, py - tip * .06 * dy * Math.abs(Math.sin(a * 7 + ph)), pz * k);
  }
  g.computeVertexNormals();
  snowyColours(g, [.02, .07, .04], SNOW, { lo: .5, hi: .9, amt: .8, rnd: r, vary: .4 });
  g.translate(x, y0, z);
  b.put(M.foliage, g);
  b.cyl(M.stem, .12 * h / 4, .09 * h / 4, yb + .1, x, y0, z, 6);
  if (lights && ctx.sparkle) ctx.sparkle(new THREE.Vector3(x, y0 + h * .45, z), new THREE.Vector3(R * .75, h * .38, R * .75), lights);
}
