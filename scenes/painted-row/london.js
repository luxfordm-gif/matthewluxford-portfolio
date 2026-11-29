// The London dressing, after Matthew's environment sheet (29 Nov 2026): the
// clock tower in the distance behind the right end of the row, black
// railings at either end, a bench, a red pillar box (no cypher: no
// lettering), and fairy lights through the bare trees' branches.
import * as THREE from 'three';
import { mat4 } from '../kit/geo.js';
import { rng } from '../kit/tex.js';

const PI = Math.PI;
// the tower: far behind the lilac house, so it rises over the roofs on
// 16:9 and 4:5 (x, z of its middle, and its scale: built at full size,
// ~60 to the finial, then shrunk so it reads as distant, not looming)
export const TOWER = [29.5, -72], TOWER_SCALE = .3;

// railings: spear-topped bars between two rails, snow along the top rail,
// from x0 to x1 at z
export function railings(ctx, x0, x1, z, h = 1.05){
  const { b, M } = ctx;
  b.box(M.iron, x0, x1, .18, .24, z - .03, z + .03);
  b.box(M.iron, x0, x1, h - .12, h - .07, z - .03, z + .03);
  b.box(M.snow, x0, x1, h - .07, h - .03, z - .05, z + .05);
  const n = Math.round((x1 - x0) / .14);
  for (let k = 0; k <= n; k++){
    const x = x0 + (x1 - x0) * k / n;
    b.box(M.iron, x - .015, x + .015, .1, h, z - .015, z + .015);
    const sp = new THREE.ConeGeometry(.035, .1, 4); sp.translate(x, h + .05, z);
    b.put(M.iron, sp);
  }
  for (const x of [x0, x1]){ b.box(M.iron, x - .05, x + .05, .1, h + .12, z - .05, z + .05); b.box(M.snow, x - .06, x + .06, h + .12, h + .16, z - .06, z + .06); }
}

// a park bench: iron ends, wooden slats, snow on the seat and back
export function bench(ctx, x, z){
  const { b, M } = ctx;
  const w = .85;
  for (const s of [-1, 1]){
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .14, .62, z - .25, z - .2);
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .14, .5, z + .2, z + .25);
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .46, .5, z - .25, z + .25);
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .62, .98, z - .3, z - .25);
  }
  for (let k = 0; k < 4; k++) b.box(M.wood, x - w - .08, x + w + .08, .48, .52, z - .22 + k * .11, z - .14 + k * .11);
  for (let k = 0; k < 3; k++) b.box(M.wood, x - w - .08, x + w + .08, .64 + k * .11, .72 + k * .11, z - .3, z - .26);
  b.box(M.snow, x - w - .05, x + w + .05, .52, .56, z - .2, z + .2);
  b.box(M.snow, x - w - .05, x + w + .05, .94, .97, z - .32, z - .24);
}

// a pillar box: a red drum with a domed cap, a dark slot, a black plinth
export function pillarBox(ctx, x, z){
  const { b, M } = ctx;
  b.cyl(M.iron, .27, .27, .14, x, .14, z, 14);
  b.lathe(M.red, [[0, 0], [.24, 0], [.24, 1.18], [.27, 1.22], [.27, 1.28], [.2, 1.38], [.08, 1.45], [0, 1.46]], x, .28, z, 16);
  b.box(M.iron, x - .13, x + .13, 1.27, 1.3, z + .2, z + .26);
  b.box(M.iron, x - .1, x + .1, .62, .78, z + .22, z + .245);
  b.lathe(M.snow, [[0, 0], [.27, 0], [.2, .08], [0, .12]], x, 1.72, z, 12);
}

// fairy lights through a bare tree's crown: bulbs at a scatter of the twig
// ends it added (twigs: the flat array of segment ends, from i0 on)
export function treeLights(ctx, i0, { every = 3, seed = 1 } = {}){
  const { twigs, bulbs } = ctx;
  const r = rng(seed);
  for (let i = i0; i + 5 < twigs.length; i += 6){
    if (r() * every > 1) continue;
    bulbs.add(new THREE.Vector3(twigs[i + 3], twigs[i + 4], twigs[i + 5]), 3000 + i * .37, 0, .13);
  }
}

// the clock tower: a tall square shaft with buttress ribs, the clock stage
// with a face on each side (lit at night), the belfry, a steep spire with
// pinnacles at its corners and a finial. Built in the distance; the fog
// hazes it by day. Returns the clock faces' material so main.js can light it.
export function clockTower(ctx, [x, z]){
  const { b, M } = ctx;
  const stone = M.towerStone, dk = M.towerDark, face = M.clockFace;
  const w = 3.8, hw = w / 2;
  // the shaft, with ribs up each face and string courses
  b.box(stone, x - hw, x + hw, 0, 34, z - hw, z + hw);
  for (const s of [-1, 1]) for (let k = -2; k <= 2; k++){
    const o = k * .72;
    b.box(dk, x + o - .06, x + o + .06, 2, 33.5, z + s * hw - .05, z + s * hw + .05);
    b.box(dk, x + s * hw - .05, x + s * hw + .05, 2, 33.5, z + o - .06, z + o + .06);
  }
  for (let y = 6; y < 34; y += 5.5) b.box(stone, x - hw - .12, x + hw + .12, y, y + .3, z - hw - .12, z + hw + .12);
  // the clock stage: wider, a face on each side
  const cy = 38, cw = 2.6;
  b.box(stone, x - cw, x + cw, 34, 42, z - cw, z + cw);
  b.box(dk, x - cw - .15, x + cw + .15, 41.6, 42.2, z - cw - .15, z + cw + .15);
  for (let k = 0; k < 4; k++){
    const a = k * PI / 2, dx = Math.sin(a), dz = Math.cos(a);
    const disc = new THREE.CircleGeometry(1.75, 24);
    b.put(face, disc, mat4(x + dx * (cw + .02), cy, z + dz * (cw + .02), a));
    const ring = new THREE.TorusGeometry(1.82, .1, 4, 24);
    b.put(M.brass, ring, mat4(x + dx * (cw + .05), cy, z + dz * (cw + .05), a));
    // the hands at ten past ten
    for (const [len, ang, t] of [[1.2, -PI / 3, .1], [1.55, PI / 3.2, .07]]){
      const hnd = new THREE.BoxGeometry(t, len, .04); hnd.translate(0, len / 2, 0); hnd.rotateZ(ang);
      b.put(M.iron, hnd, mat4(x + dx * (cw + .08), cy, z + dz * (cw + .08), a));
    }
  }
  // the belfry: open arches, a gallery, then the spire
  b.box(dk, x - 2.1, x + 2.1, 42.2, 47, z - 2.1, z + 2.1);
  for (let k = 0; k < 4; k++){
    const a = k * PI / 2, dx = Math.sin(a), dz = Math.cos(a);
    for (const o of [-1.05, 0, 1.05]){
      const px = x + dx * 2.12 + dz * o, pz = z + dz * 2.12 - dx * o;
      b.put(stone, new THREE.BoxGeometry(.22, 4.8, .22), mat4(px + dz * .5, 44.6, pz - dx * .5));
    }
  }
  b.box(stone, x - 2.4, x + 2.4, 47, 47.5, z - 2.4, z + 2.4);
  const spire = new THREE.ConeGeometry(2.2, 12, 4); spire.rotateY(PI / 4); spire.translate(x, 53.5, z);
  b.put(dk, spire);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]){
    const p = new THREE.ConeGeometry(.35, 3.4, 4); p.rotateY(PI / 4); p.translate(x + sx * 2.1, 49.2, z + sz * 2.1);
    b.put(stone, p);
  }
  b.cyl(M.brass, .08, .02, 2.4, x, 59.4, z, 5);
  return face;
}
