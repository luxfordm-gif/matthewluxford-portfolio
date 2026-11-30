// The London dressing, after Matthew's environment sheet (29 Nov 2026): the
// clock tower in the distance behind the right end of the row, black
// railings at either end with a garland of bulbs along them, a bench under
// snow, a red pillar box (no cypher: no lettering), a lit Christmas tree
// by the railings, and fairy lights through the bare trees' branches.
import * as THREE from 'three';
import { mat4, snowyColours, createBuilder } from '../kit/geo.js';
import { rng } from '../kit/tex.js';
import { SNOW } from './materials.js';
import { skyMat } from './skyline.js';

const PI = Math.PI;
// the tower: far behind the lilac house, so it rises over the roofs on
// 16:9 and 4:5 (x, z of its middle, and its scale: built at full size,
// ~64 to the finial, then shrunk so it reads as distant, not looming)
export const TOWER = [14.5, -72], TOWER_SCALE = .31;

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
  // a drift of snow banked against the foot of the railings
  const g = new THREE.CylinderGeometry(.5, .5, x1 - x0, 8, 1, false, 0, PI).rotateZ(PI / 2).scale(1, .32, .55).translate((x0 + x1) / 2, 0, z + .02);
  b.put(M.snow, g);
}

// a garland swagged along the top rail between the posts, bulbs along it
// and a red bow at each post
export function garland(ctx, x0, x1, z, h = 1.05, { swags = 4, seed = 1 } = {}){
  const { b, M, bulbs } = ctx;
  const r = rng(seed);
  const pts = [];
  for (let k = 0; k <= swags * 8; k++){
    const u = k / (swags * 8), x = x0 + (x1 - x0) * u, f = (u * swags) % 1;
    pts.push(new THREE.Vector3(x, h - .05 - .22 * Math.sin(f * PI), z + .07));
  }
  for (let i = 0; i < pts.length - 1; i++){
    const g = new THREE.CylinderGeometry(.055, .055, pts[i].distanceTo(pts[i + 1]) + .02, 5, 1, true);
    const d = new THREE.Vector3().subVectors(pts[i + 1], pts[i]);
    g.applyMatrix4(new THREE.Matrix4().compose(pts[i].clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1)));
    snowyColours(g, [.03, .12, .05], SNOW, { lo: .5, hi: .9, amt: .7, rnd: r, vary: .5 });
    b.put(M.foliage, g);
  }
  bulbs.line(pts, { sp: .16, kind: 0, size: .16 });
  for (let k = 0; k <= swags; k++){
    const x = x0 + (x1 - x0) * k / swags;
    bow(ctx, x, h - .02, z + .09, .7);
  }
}

// a red ribbon bow (two loops and two tails) facing +z at x, y, z
export function bow(ctx, x, y, z, s = 1){
  const { b, M } = ctx;
  for (const sx of [-1, 1]){
    const loop = new THREE.TorusGeometry(.07 * s, .022 * s, 4, 8).scale(1.3, .8, .6);
    b.put(M.red, loop, mat4(x + sx * .085 * s, y, z));
    b.box(M.red, x + sx * .03 * s - .02 * s, x + sx * .03 * s + .02 * s, y - .19 * s, y, z - .01, z + .02);
  }
  b.box(M.red, x - .035 * s, x + .035 * s, y - .035 * s, y + .035 * s, z - .02, z + .04);
}

// a park bench: iron ends, wooden slats, snow heaped on the seat, the back
// and the arms, and banked underneath
export function bench(ctx, x, z){
  const { b, M } = ctx;
  const w = .85;
  for (const s of [-1, 1]){
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .14, .62, z - .25, z - .2);
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .14, .5, z + .2, z + .25);
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .46, .5, z - .25, z + .25);
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .62, .98, z - .3, z - .25);
    // the curled arm, snow along it
    b.box(M.iron, x + s * w - .03, x + s * w + .03, .66, .7, z - .25, z + .22);
    b.box(M.snow, x + s * w - .05, x + s * w + .05, .7, .75, z - .25, z + .2);
  }
  for (let k = 0; k < 4; k++) b.box(M.wood, x - w - .08, x + w + .08, .48, .52, z - .22 + k * .11, z - .14 + k * .11);
  for (let k = 0; k < 3; k++) b.box(M.wood, x - w - .08, x + w + .08, .64 + k * .11, .72 + k * .11, z - .3, z - .26);
  // a soft cushion of snow on the seat, rounded, and a ridge on the back
  const seat = new THREE.CylinderGeometry(.5, .5, 2 * w + .1, 10, 1, false, 0, PI).rotateZ(PI / 2).scale(1, .16, .46).translate(x, .52, z);
  b.put(M.snow, seat);
  const back = new THREE.CylinderGeometry(.5, .5, 2 * w + .1, 8, 1, false, 0, PI).rotateZ(PI / 2).scale(1, .09, .09).translate(x, .97, z - .28);
  b.put(M.snow, back);
  const under = new THREE.CylinderGeometry(.5, .5, 2 * w + .6, 8, 1, false, 0, PI).rotateZ(PI / 2).scale(1, .2, .7).translate(x, .14, z - .05);
  b.put(M.snow, under);
}

// a pillar box: a red drum with a domed cap, a dark slot, a black plinth
export function pillarBox(ctx, x, z){
  const { b, M } = ctx;
  b.cyl(M.iron, .27, .27, .14, x, .14, z, 14);
  b.lathe(M.red, [[0, 0], [.24, 0], [.24, 1.18], [.27, 1.22], [.27, 1.28], [.2, 1.38], [.08, 1.45], [0, 1.46]], x, .28, z, 16);
  b.box(M.iron, x - .13, x + .13, 1.27, 1.3, z + .2, z + .26);
  b.box(M.iron, x - .1, x + .1, .62, .78, z + .22, z + .245);
  b.lathe(M.snow, [[0, 0], [.27, 0], [.2, .08], [0, .12]], x, 1.72, z, 12);
  b.lathe(M.snow, [[0, 0], [.3, 0], [.28, .08], [0, .1]], x, .14, z, 10);
}

// fairy lights through a bare tree's crown: bulbs at a scatter of the twig
// ends it added (twigs: the flat array of segment ends, from i0 on), and
// (wrap) a string wound up the trunk to the crown
export function treeLights(ctx, i0, { every = 3, seed = 1, wrap = null } = {}){
  const { twigs, bulbs } = ctx;
  const r = rng(seed);
  for (let i = i0; i + 5 < twigs.length; i += 6){
    if (r() * every > 1) continue;
    bulbs.add(new THREE.Vector3(twigs[i + 3], twigs[i + 4], twigs[i + 5]), 3000 + i * .37, 0, .13);
    // and halfway along some of the twigs too, for a fuller crown
    if (r() < .35) bulbs.add(new THREE.Vector3((twigs[i] + twigs[i + 3]) / 2, (twigs[i + 1] + twigs[i + 4]) / 2, (twigs[i + 2] + twigs[i + 5]) / 2), 3100 + i * .53, 0, .12);
  }
  if (wrap){
    const [x, z, h, rad] = wrap;
    const pts = [];
    for (let s = 0; s <= 1; s += .02) pts.push(new THREE.Vector3(x + Math.cos(s * 9 * 2 * PI) * rad, .5 + s * h, z + Math.sin(s * 9 * 2 * PI) * rad));
    bulbs.line(pts, { sp: .22, kind: 0, size: .13 });
  }
}

// the clock tower (after the one at Westminster, no lettering): a tall
// square shaft panelled in tracery between buttress ribs, a pierced
// parapet, the clock stage with a gilded surround to each face and
// pinnacles at its corners, the belfry's arches, then the steep iron roof
// with two tiers of lucarnes, the lantern and a gilded spire and finial.
// Built at full size in its own builder, then scaled and moved into ctx.bf
// (merged with the skyline). Floodlit warm after dark (skyMat flood); the
// faces are M.clockFace, lit by main.js. Returns that material.
export function buildTower(ctx){
  const { M } = ctx;
  const b = createBuilder();
  // far off, so the haze takes most of it, the floodlights too
  const stone = skyMat({ color: [.56, .47, .3], flood: [.62, .42, .22], fogCut: .3, haze: .92, name: 'towerStone' });
  const dk = skyMat({ color: [.33, .28, .2], flood: [.48, .32, .16], fogCut: .3, haze: .92, name: 'towerDark' });
  const gilt = skyMat({ color: [.8, .58, .18], flood: [.75, .56, .27], fogCut: .35, haze: .92, name: 'towerGilt' });
  const slate = skyMat({ color: [.17, .19, .22], flood: [.27, .22, .19], fogCut: .25, haze: .92, name: 'towerSlate' });
  const snow = skyMat({ color: SNOW, flood: [.3, .22, .16], fogCut: .25, haze: .92, name: 'towerSnow' });
  const face = M.clockFace;
  const x = 0, z = 0;
  const w = 3.8, hw = w / 2;
  const ring = (y0, y1, o, mat) => b.box(mat, x - hw - o, x + hw + o, y0, y1, z - hw - o, z + hw + o);
  // the plinth and the shaft
  ring(0, 3, .35, stone);
  ring(3, 3.2, .4, snow);
  b.box(stone, x - hw, x + hw, 3, 34, z - hw, z + hw);
  // per face: ribs, and between them tracery panels, a band to a storey
  for (let k = 0; k < 4; k++){
    const a = k * PI / 2;
    const m = mat4(x, 0, z, a);
    const put = (mat, x0, x1, y0, y1, z0, z1) => b.box(mat, x0, x1, y0, y1, z0 + hw, z1 + hw, m);
    for (let c = -2; c <= 2; c++) put(stone, c * .78 - .08, c * .78 + .08, 3.2, 33.5, 0, .12);
    for (let y = 4; y < 33; y += 2.4){
      for (let c = -2; c < 2; c++){
        const xc = c * .78 + .39;
        // a dark lancet with a pale head, a little transom across
        put(dk, xc - .2, xc + .2, y + .2, y + 1.9, -.02, .04);
        put(stone, xc - .24, xc + .24, y + 1.9, y + 2.2, 0, .06);
        put(stone, xc - .2, xc + .2, y + 1.0, y + 1.08, 0, .06);
      }
      put(stone, -hw, hw, y, y + .14, 0, .1);
    }
    // the clock stage's gilded square surround and its spandrels
    const cy = 38, cw = 2.6;
    b.box(gilt, x - 2.15, x + 2.15, cy - 2.15, cy + 2.15, z + cw, z + cw + .06, m);
    b.box(dk, x - 1.95, x + 1.95, cy - 1.95, cy + 1.95, z + cw + .04, z + cw + .08, m);
    // the face, its brass ring and the hands at ten past ten
    b.put(face, new THREE.CircleGeometry(1.75, 24), mat4(Math.sin(a) * (cw + .1), cy, Math.cos(a) * (cw + .1), a));
    b.put(gilt, new THREE.TorusGeometry(1.82, .1, 4, 24), mat4(Math.sin(a) * (cw + .12), cy, Math.cos(a) * (cw + .12), a));
    for (const [len, ang, t] of [[1.2, -PI / 3, .1], [1.55, PI / 3.2, .07]]){
      const hnd = new THREE.BoxGeometry(t, len, .04); hnd.translate(0, len / 2, 0); hnd.rotateZ(ang);
      b.put(M.iron, hnd, mat4(Math.sin(a) * (cw + .16), cy, Math.cos(a) * (cw + .16), a));
    }
    // belfry arches: three tall openings, dark, under pointed heads
    for (const o of [-1.2, 0, 1.2]){
      b.box(dk, x + o - .38, x + o + .38, 42.8, 46.2, z + 2.1, z + 2.16, m);
      const head = new THREE.ConeGeometry(.42, .7, 4).rotateY(PI / 4).scale(1, 1, .2).translate(x + o, 46.5, z + 2.14);
      b.put(stone, head, m);
    }
    // the roof's lucarnes: little gabled windows, two tiers, gilt edges
    for (const [ly, lw, lz] of [[49.2, .55, 1.55], [53.3, .35, .95]]){
      b.box(dk, x - lw, x + lw, ly, ly + lw * 2.2, z + lz - .2, z + lz + .2, m);
      const gab = new THREE.ConeGeometry(lw * 1.25, lw * 1.4, 4).rotateY(PI / 4).scale(1, 1, .45).translate(x, ly + lw * 2.2 + lw * .7, z + lz + .05);
      b.put(gilt, gab, m);
    }
  }
  // the parapet over the shaft, with pinnacles at its corners
  ring(33.5, 34.2, .3, stone);
  ring(34.2, 34.4, .32, snow);
  // the clock stage
  const cw = 2.6;
  b.box(stone, x - cw, x + cw, 34, 42, z - cw, z + cw);
  ring(41.6, 42.2, .85, dk);
  ring(42.2, 42.35, .87, snow);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]){
    b.box(stone, x + sx * cw - .25, x + sx * cw + .25, 34, 43.6, z + sz * cw - .25, z + sz * cw + .25);
    const p = new THREE.ConeGeometry(.32, 2.2, 4).rotateY(PI / 4).translate(x + sx * cw, 44.7, z + sz * cw);
    b.put(gilt, p);
    const q = new THREE.ConeGeometry(.3, 1.6, 4).rotateY(PI / 4).translate(x + sx * (hw + .3), 35, z + sz * (hw + .3));
    b.put(stone, q);
  }
  // the belfry
  b.box(stone, x - 2.1, x + 2.1, 42.2, 47, z - 2.1, z + 2.1);
  ring(47, 47.5, .5, stone);
  ring(47.5, 47.6, .52, snow);
  // the steep iron roof in two stages, gilt bands, then the lantern
  const roof1 = new THREE.CylinderGeometry(1.45, 2.35, 6.2, 4, 1).rotateY(PI / 4).translate(x, 50.7, z);
  b.put(slate, roof1);
  ring(53.8, 54.1, -.45, gilt);
  const roof2 = new THREE.CylinderGeometry(.75, 1.45, 3.4, 4, 1).rotateY(PI / 4).translate(x, 55.8, z);
  b.put(slate, roof2);
  // the lantern (the light that says the House is sitting): gilt posts
  b.box(gilt, x - .75, x + .75, 57.5, 57.7, z - .75, z + .75);
  b.box(face, x - .55, x + .55, 57.7, 58.9, z - .55, z + .55);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(gilt, x + sx * .62 - .08, x + sx * .62 + .08, 57.7, 58.9, z + sz * .62 - .08, z + sz * .62 + .08);
  const spire = new THREE.ConeGeometry(.75, 4.2, 4).rotateY(PI / 4).translate(x, 61, z);
  b.put(gilt, spire);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]){
    const p = new THREE.ConeGeometry(.28, 2.6, 4).rotateY(PI / 4).translate(x + sx * 2.2, 49, z + sz * 2.2);
    b.put(gilt, p);
  }
  b.cyl(gilt, .08, .02, 2.2, x, 63, z, 5);
  b.lathe(gilt, [[0, 0], [.22, .1], [.22, .3], [0, .42]], x, 62.6, z, 6);

  // into ctx.bf at its place and scale
  const m4 = new THREE.Matrix4().compose(new THREE.Vector3(TOWER[0], 0, TOWER[1]), new THREE.Quaternion(), new THREE.Vector3(TOWER_SCALE, TOWER_SCALE, TOWER_SCALE));
  for (const [mat, list] of b.bins) for (const g of list){
    const gg = g.clone().applyMatrix4(m4);
    ctx.bf.put(mat, gg);
  }
  return face;
}
