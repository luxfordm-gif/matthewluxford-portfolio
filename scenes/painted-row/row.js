// The painted row: six narrow townhouses shoulder to shoulder, each with a
// shaped gable on the street (bell, stepped, a plain point, a neck gable),
// lit sash windows set back in deep reveals with moulded surrounds,
// keystones and hoods, window boxes overflowing with fir and berries, arched
// windows up in the gable, a front door with a fanlight, a garland of lights
// and a wreath, and on some a shop window under a striped awning. Thick,
// lumpy snow rolls along every gable's outline, every ledge and the
// chimneys, with icicles hanging under them. The fronts are z = 0, the row
// runs x -12.6..12.6.
import * as THREE from 'three';
import { mat4, UP, worldUV } from '../kit/geo.js';
import { hash, rng, BRICK_U, BRICK_V } from '../kit/tex.js';
import { SNOW } from './materials.js';

const PI = Math.PI;
export const HOUSE_W = 4.2, ROW_X0 = -12.6, DEPTH = 7;
// floors: the ground floor's top, the first floor's top
const F1 = 3.05, F2 = 5.6;
// how far the glass sits back in the wall
const REVEAL = .15;

// the six houses, left to right (after the Reel's row). hood: what crowns
// the first-floor windows (a pediment, a cornice shelf or a segmental
// arch); quoins: stone blocks up the house's edges; pots: chimney pots
export const HOUSES = [
  { wall: 'blue', H: 7.3, g: 2.5, gable: 'bell', door: 'doorBlue', shop: 'awnBlue', up: 'boxes', top: 1, chimney: -.9, hood: 'ped', quoins: true, pots: 2 },
  { wall: 'pink', H: 6.9, g: 2.6, gable: 'step', door: 'doorRed', up: 'boxes', top: 2, chimney: 1.1, hood: 'arch', quoins: true, pots: 3 },
  { wall: 'yellow', H: 7.0, g: 2.3, gable: 'bell', door: 'doorNavy', shop: 'awnBlue', up: 'balcony', top: 2, chimney: .2, hood: 'cornice', pots: 2 },
  { wall: 'sage', H: 6.7, g: 2.4, gable: 'tri', door: 'doorGreen', up: 'shutters', top: 1, chimney: -.8, story: true, hood: 'cornice', pots: 2 },
  { wall: 'brickOr', H: 7.2, g: 2.7, gable: 'neck', door: 'doorRed', shop: 'awnRed', up: 'boxes', top: 2, chimney: .9, hood: 'arch', quoins: true, pots: 3 },
  { wall: 'lilac', H: 7.0, g: 2.4, gable: 'step', door: 'doorNavy', up: 'shutters', top: 1, chimney: -.2, hood: 'ped', pots: 2 },
];
export const houseX = i => ROW_X0 + HOUSE_W * (i + .5);
// a front door's offset from its house's middle, and its size
export const doorDX = h => (h.shop ? 1.15 : -.75);
export const DOOR = { hw: .5, h: 2.15, y0: .32 };

// a gable's outline above the eave, left eave to right eave, as [x, y]
// with x from -hw to hw and y from 0
function gableProfile(type, hw, g){
  const P = [];
  if (type === 'tri'){
    P.push([-hw, 0], [-.18, g - .1], [.18, g - .1], [hw, 0]);
  } else if (type === 'step'){
    const n = 3, sx = (hw - .45) / n, sy = (g - .15) / (n + .4);
    P.push([-hw, 0]);
    for (let k = 0; k < n; k++){ const x = -hw + k * sx; P.push([x, (k + 1) * sy], [x + sx, (k + 1) * sy]); }
    P.push([-hw + n * sx, g], [hw - n * sx, g]);
    for (let k = n - 1; k >= 0; k--){ const x = hw - k * sx; P.push([x - sx, (k + 1) * sy], [x, (k + 1) * sy]); }
    P.push([hw, 0]);
  } else if (type === 'bell'){
    // concave shoulders sweeping up into a round top
    const c = hw * .42, s = g * .5;
    for (let i = 0; i <= 8; i++){ const t = i / 8; P.push([-hw + (hw - c) * t, s * (1 - Math.cos(t * PI / 2))]); }
    for (let i = 1; i < 12; i++){ const a = PI - i * PI / 12; P.push([c * Math.cos(a), s + (g - s) * Math.sin(a)]); }
    for (let i = 8; i >= 0; i--){ const t = i / 8; P.push([hw - (hw - c) * t, s * (1 - Math.cos(t * PI / 2))]); }
  } else {
    // neck: quarter-round shoulders up to a straight neck, a little
    // pediment on top
    const n = hw * .5, s = g * .55;
    for (let i = 0; i <= 6; i++){ const a = i * PI / 12; P.push([-hw + (hw - n) * Math.sin(a), s * (1 - Math.cos(a))]); }
    P.push([-n, g - .55], [-n - .12, g - .55], [0, g], [n + .12, g - .55], [n, g - .55]);
    for (let i = 6; i >= 0; i--){ const a = i * PI / 12; P.push([hw - (hw - n) * Math.sin(a), s * (1 - Math.cos(a))]); }
  }
  return P;
}

// extrude an [x, y] polygon in the xy plane from z0 to z1 (holes: Paths)
function slab(pts, z0, z1, holes = []){
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  sh.holes.push(...holes);
  const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, z0);
  return g;
}
// a closed Path through [x, y] points (for the holes in a front wall)
function pathOf(pts){
  const p = new THREE.Path();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  return p;
}
// an arched opening: straight sides from y0 up to the springing, a half
// circle of radius hw on top centred at yS
function archPts(x, y0, hw, yS, n = 10){
  const P = [[x - hw, y0], [x + hw, y0]];
  for (let i = 0; i <= n; i++){ const a = i * PI / n; P.push([x + hw * Math.cos(a), yS + hw * Math.sin(a)]); }
  return P;
}
// the ring between two arcs (radius r0 in, r1 out) from a0 to a1, centred
// at the origin, as an [x, y] polygon
function bandPts(r0, r1, a0, a1, n = 10){
  const P = [];
  for (let i = 0; i <= n; i++){ const a = a0 + (a1 - a0) * i / n; P.push([r1 * Math.cos(a), r1 * Math.sin(a)]); }
  for (let i = n; i >= 0; i--){ const a = a0 + (a1 - a0) * i / n; P.push([r0 * Math.cos(a), r0 * Math.sin(a)]); }
  return P;
}

// shared shapes, scaled into place: a lump of snow, a small one, an icicle
// (its base at the origin, hanging down to y = -1), a sprig of fir (base at
// the origin, pointing up y to 1), a berry, a bush of fir
const SPH = new THREE.SphereGeometry(1, 6, 3);
const SPH_S = new THREE.SphereGeometry(1, 5, 2);
const ICE = new THREE.ConeGeometry(1, 1, 4, 1, true).rotateX(PI).translate(0, -.5, 0);
const SPRIG = new THREE.ConeGeometry(1, 1, 5, 1).translate(0, .5, 0);
const BERRY = new THREE.OctahedronGeometry(1, 0);
const BUSH = new THREE.IcosahedronGeometry(1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const orient = (x, y, z, dir, sx, sy, sz) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()), V(sx, sy, sz));

export function buildRow(ctx){
  const { b, bf, M, G, bulbs } = ctx;
  let winSeq = 0;
  // the house being built: its middle, and the openings cut in its front
  let XC = 0, holes = [];
  const glass = (geo, mat, hw, hh, th, kind = 0) => {
    const n = geo.attributes.position.count;
    geo.setAttribute('aTh', new THREE.BufferAttribute(new Float32Array(n).fill(th), 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1));
    geo.setAttribute('aWH', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? hh : hw)), 2));
    return geo;
  };
  const thFor = id => .42 + .17 * hash(id * 1.37 + 2.1);
  const hole = pts => holes.push(pathOf(pts.map(([x, y]) => [x - XC, y])));

  // ------------------------------------------------------------ snow, ice
  const lump = (x, y, z, sx, sy, sz, small = false) => (small ? bf : b).put(M.snow, small ? SPH_S : SPH, mat4(x, y, z, 0, sx, sy, sz));
  // icicles hanging from y at z along x0..x1, a few long, most short
  function icicles(x0, x1, y, z, r, { gap = .12, len = .24, skip = .3 } = {}){
    for (let x = x0 + gap * r(); x < x1; x += gap * (.5 + r())){
      if (r() < skip) continue;
      const L = len * (.2 + 1.1 * r() * r()), w = .016 + .014 * r();
      bf.put(M.ice, ICE, mat4(x, y, z, 0, w, L, w));
    }
  }
  // snow lying along a ledge's top (x0..x1 at y, out to z1): a slab, a
  // rounded roll over its front edge and a lump or two
  function ledge(x0, x1, y, z0, z1, r, { t = .06, lumps = 1 } = {}){
    b.box(M.snow, x0, x1, y, y + t, z0, z1);
    const rr = t * .9;
    b.rod(M.snow, V(x0 + rr * .4, y + t * .55, z1 - rr * .25), V(x1 - rr * .4, y + t * .55, z1 - rr * .25), rr, rr, 5);
    lump(x0 + rr * .4, y + t * .55, z1 - rr * .25, rr * 1.05, rr, rr, true);
    lump(x1 - rr * .4, y + t * .55, z1 - rr * .25, rr * 1.05, rr, rr, true);
    const n = Math.round((x1 - x0) / .7 * lumps * (.6 + r()));
    for (let k = 0; k < n; k++){
      const s = t * (1.1 + 1.2 * r());
      lump(x0 + .08 + (x1 - x0 - .16) * r(), y + t * .7, (z0 + z1) / 2 + (z1 - z0) * .2 * r(), s * 1.5, s * .55, s, true);
    }
  }

  // --------------------------------------------------------------- greens
  // a sprig of fir from (x, y, z) towards dir, length L
  const sprig = (mat, x, y, z, dir, L, w = .055) => bf.put(mat, SPRIG, orient(x, y, z, dir, w, L, w));
  // a little cluster of red berries
  function berries(x, y, z, r, n = 3){
    for (let k = 0; k < n; k++){
      const s = .032 + .014 * r();
      bf.put(M.red, BERRY, mat4(x + (r() - .5) * .09, y + (r() - .5) * .06, z + r() * .04, r() * 3, s, s, s));
    }
  }

  // a window box: a dark painted planter, overflowing with fir sprigs (up,
  // out and trailing over the front), red berries, snow on top and a red
  // bow on the front, after the key art
  function windowBox(x, y, hw){
    const r = rng(winSeq * 13 + 5);
    b.box(M.planter, x - hw, x + hw, y - .22, y, .02, .3);
    b.box(M.planter, x - hw - .03, x + hw + .03, y - .03, y + .01, .0, .33);
    // a mound of fir along the box, bulging out over its front
    const nb = Math.round(hw * 6);
    for (let k = 0; k < nb; k++){
      const bx = x - hw + .1 + (2 * hw - .2) * (k + .5) / nb + (r() - .5) * .06, by = y + .1 + .05 * r();
      b.put(k % 2 ? M.green : M.fir, BUSH, mat4(bx, by, .24 + .05 * r(), r() * 3, .19 + .04 * r(), .16 + .04 * r(), .17));
      // and a lower row bulging over the planter's front
      if (k % 2) b.put(M.fir, BUSH, mat4(bx + .08, y - .04, .3, r() * 3, .14, .1, .1));
      if (k % 2 === 0) lump(bx + (r() - .5) * .08, by + .14, .22, .13 + .04 * r(), .05, .1, true);
    }
    // sprigs poking out of it: forward, sideways and trailing down the front
    const n = Math.round(hw * 9);
    for (let k = 0; k < n; k++){
      const px = x - hw + .04 + (2 * hw - .08) * (k + r() * .8) / n;
      const dir = k % 2 ? V((r() - .5) * 1.4, .1 + .4 * r(), 1) : V((r() - .5) * .8, -.8 - r() * .4, .7);
      sprig(k % 2 ? M.fir : M.green, px, y + .06, .3, dir, .16 + .1 * r(), .05 + .02 * r());
    }
    // the ends spill out sideways
    for (const s of [-1, 1]) sprig(M.fir, x + s * (hw - .05), y + .04, .22, V(s, .2 + .3 * r(), .5), .24, .06);
    for (let k = 0; k < 3; k++) berries(x - hw * .6 + hw * .6 * k + (r() - .5) * .1, y + .14 + .06 * r(), .4, r, 4);
    bow(x, y - .08, .38, .85);
  }

  // a red ribbon bow: two loops and two tails
  function bow(x, y, z, s = 1){
    for (const sx of [-1, 1]){
      const g = new THREE.TorusGeometry(.07 * s, .022 * s, 3, 5); g.scale(1.3, .8, .6);
      bf.put(M.red, g, mat4(x + sx * .08 * s, y, z));
      bf.box(M.red, x + sx * .03 * s - .02 * s, x + sx * .03 * s + .02 * s, y - .2 * s, y, z - .01, z + .02);
    }
    bf.box(M.red, x - .035 * s, x + .035 * s, y - .035 * s, y + .035 * s, z - .02, z + .03);
  }

  // a garland of fir swagged along a polyline: a rope with sprigs bristling
  // out of it, and a string of lights along it
  function garland(pts, { rope = .07, sp = .13, id0 = 0, lights = .16, r = rng(id0 + 1) } = {}){
    for (let k = 0; k < pts.length - 1; k++) b.rod(M.green, pts[k], pts[k + 1], rope, rope, 5);
    for (let k = 0; k < pts.length - 1; k++){
      const a = pts[k], c = pts[k + 1], L = a.distanceTo(c), n = Math.max(1, Math.round(L / sp));
      for (let j = 0; j < n; j++){
        const p = a.clone().lerp(c, (j + r()) / n);
        sprig(j % 2 ? M.fir : M.green, p.x, p.y, p.z, V((r() - .5) * 1.6, (r() - .5) * 1.6, .4 + r()), .14 + .08 * r(), .04 + .02 * r());
      }
    }
    if (lights) bulbs.line(pts.map(p => p.clone().add(V(0, 0, rope + .03))), { sp: lights, id0 });
  }

  // a wreath: a ring of fir with berries and a red bow at the bottom
  function wreath(x, y, z, r = .26){
    const g = new THREE.TorusGeometry(r, r * .3, 4, 12);
    b.put(M.green, g, mat4(x, y, z + r * .2));
    const rr = rng(Math.round(x * 31 + y * 17));
    for (let k = 0; k < 10; k++){
      const a = k * PI / 5 + rr() * .4;
      sprig(k % 2 ? M.fir : M.green, x + Math.cos(a) * r, y + Math.sin(a) * r, z + r * .3, V(Math.cos(a + 1.2), Math.sin(a + 1.2), .6), r * .55, r * .16);
    }
    for (let k = 0; k < 6; k++){
      const a = k * PI / 3 + .4;
      bf.put(M.red, BERRY, mat4(x + Math.cos(a) * r, y + Math.sin(a) * r, z + r * .5, 0, .03, .03, .03));
    }
    bow(x, y - r, z + r * .5, r / .26);
  }

  // a keystone: a tapered block standing proud, a cap of snow on it
  function keystone(x, y, z = .13, s = 1){
    b.put(M.trim, slab([[-.075 * s, 0], [.075 * s, 0], [.11 * s, .27 * s], [-.11 * s, .27 * s]], 0, z), mat4(x, y));
    lump(x, y + .27 * s + .02, z * .55, .14 * s, .05, z * .6, true);
  }

  // ------------------------------------------------------------ windows
  // a sash window centred at x, y on the front, half sizes hw, hh: the
  // glass back in a reveal, a moulded architrave, a sill on brackets, snow
  // and icicles, and a hood over it (a cornice shelf, a pediment or a
  // segmental arch), shutters or a window box
  function sash(x, y, hw, hh, { box = false, shutters = null, kind = 0, hood = null, key = false } = {}){
    const id = ++winSeq, r = rng(id * 31 + 7);
    hole([[x - hw, y - hh], [x + hw, y - hh], [x + hw, y + hh], [x - hw, y + hh]]);
    const g = new THREE.PlaneGeometry(hw * 2, hh * 2); g.translate(x, y, -REVEAL);
    b.put(G.sash, glass(g, G.sash, hw, hh, thFor(id), kind));
    // the sash's own frame in the reveal and its meeting rail
    const f = .05, z0 = -REVEAL - .01, z1 = -REVEAL + .04;
    bf.box(M.trim, x - hw, x + hw, y + hh - f, y + hh, z0, z1);
    bf.box(M.trim, x - hw, x - hw + f, y - hh, y + hh, z0, z1);
    bf.box(M.trim, x + hw - f, x + hw, y - hh, y + hh, z0, z1);
    bf.box(M.trim, x - hw, x + hw, y - .028, y + .028, z0, z1 + .03);
    // the architrave: a flat band with a bead at the reveal's edge
    const a = .13;
    b.box(M.trim, x - hw - a, x - hw, y - hh, y + hh + a, 0, .06);
    b.box(M.trim, x + hw, x + hw + a, y - hh, y + hh + a, 0, .06);
    b.box(M.trim, x - hw - a, x + hw + a, y + hh, y + hh + a, 0, .06);
    bf.box(M.trim, x - hw - .04, x - hw, y - hh, y + hh + .04, 0, .1);
    bf.box(M.trim, x + hw, x + hw + .04, y - hh, y + hh + .04, 0, .1);
    bf.box(M.trim, x - hw - .04, x + hw + .04, y + hh, y + hh + .04, 0, .1);
    // the sill, on two brackets unless a window box hides them
    b.box(M.trim, x - hw - .2, x + hw + .2, y - hh - .11, y - hh, -REVEAL, .22);
    if (!box) for (const s of [-1, 1]) b.box(M.trim, x + s * (hw + .07) - .055, x + s * (hw + .07) + .055, y - hh - .25, y - hh - .11, 0, .15);
    ledge(x - hw - .19, x + hw + .19, y - hh, -.05, .22, r);
    icicles(x - hw - .17, x + hw + .17, y - hh - .11, .19, r, { len: .2 });
    const yt = y + hh + a;
    if (key && hood !== 'ped' && hood !== 'arch') keystone(x, yt - .2);
    if (hood === 'cornice'){
      b.box(M.trim, x - hw - a - .04, x + hw + a + .04, yt, yt + .08, 0, .1);
      b.box(M.trim, x - hw - a - .12, x + hw + a + .12, yt + .08, yt + .16, 0, .22);
      ledge(x - hw - a - .11, x + hw + a + .11, yt + .16, 0, .22, r, { t: .07, lumps: 1.5 });
      icicles(x - hw - a - .1, x + hw + a + .1, yt + .08, .2, r, { len: .26, skip: .2 });
    } else if (hood === 'ped'){
      const W2 = hw + a + .1, rise = .3;
      b.box(M.trim, x - W2, x + W2, yt, yt + .08, 0, .18);
      b.put(M.trim, slab([[-W2, 0], [W2, 0], [0, rise]], 0, .13), mat4(x, yt + .08));
      for (const s of [-1, 1]) b.rod(M.snow, V(x + s * (W2 + .02), yt + .12, .1), V(x, yt + .08 + rise + .06, .1), .06, .06, 6);
      lump(x, yt + .08 + rise + .05, .09, .13, .08, .1);
      for (const s of [-1, 1]) lump(x + s * W2 * .5, yt + .1 + rise * .5 + .04, .12, .11, .06, .08, true);
      icicles(x - W2 + .02, x + W2 - .02, yt, .16, r, { len: .24, skip: .2 });
    } else if (hood === 'arch'){
      // a segmental arch over the head, through its ends and a rise of .26
      const c = hw + a + .06, rise = .26, rho = (c * c + rise * rise) / (2 * rise), th = Math.asin(c / rho);
      const yc = yt - .03 + rise - rho;
      b.put(M.trim, slab(bandPts(rho, rho + .14, PI / 2 - th, PI / 2 + th, 12), 0, .13), mat4(x, yc));
      const pts = [];
      for (let k = 0; k <= 8; k++){ const t = PI / 2 - th * 1.04 + 2.08 * th * k / 8; pts.push(V(x + (rho + .17) * Math.cos(t), yc + (rho + .17) * Math.sin(t), .08)); }
      for (let k = 0; k < pts.length - 1; k++) b.rod(M.snow, pts[k], pts[k + 1], .075, .075, 6);
      lump(x, yt + rise + .14, .08, .2, .08, .1);
      for (const s of [-1, 1]) lump(x + s * c * .55, yt + rise * .75 + .12, .1, .13, .07, .09, true);
      keystone(x, yt + rise - .2, .15, 1.1);
    }
    if (shutters){
      for (const s of [-1, 1]){
        const sx = x + s * (hw + a + .2);
        b.box(M[shutters], sx - .19, sx + .19, y - hh, y + hh, .01, .07);
        lump(sx, y + hh + .03, .05, .2, .04, .05, true);
        for (const t of [-.3, .3]) bf.box(M.iron, sx - s * .19 - .03, sx - s * .19 + .03, y + hh * t - .02, y + hh * t + .02, .06, .08);
      }
    }
    if (box) windowBox(x, y - hh - .11, hw + .16);
  }

  // an arched window up in the gable: glass back in its reveal, a moulded
  // band round the arch with a keystone, snow on the crown and the sill
  function arch(x, y, hw, hh, { box = false } = {}){
    const id = ++winSeq, r = rng(id * 19 + 3);
    const yS = y + hh - hw;
    hole(archPts(x, y - hh, hw, yS));
    const sh = new THREE.Shape();
    sh.moveTo(-hw, -hh); sh.lineTo(hw, -hh); sh.lineTo(hw, hh - hw);
    sh.absarc(0, hh - hw, hw, 0, PI, false); sh.lineTo(-hw, -hh);
    const g = new THREE.ShapeGeometry(sh, 10);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + hw) / (2 * hw), (p.getY(i) + hh) / (2 * hh));
    g.translate(x, y, -REVEAL);
    b.put(G.arch, glass(g, G.arch, hw, hh, thFor(id)));
    // the frame: a band round the arch, the sides and the sill
    b.put(M.trim, slab(bandPts(hw, hw + .12, 0, PI, 12), 0, .08), mat4(x, yS));
    bf.put(M.trim, slab(bandPts(hw, hw + .04, 0, PI, 12), 0, .11), mat4(x, yS));
    keystone(x, yS + hw - .08, .14);
    // snow on the arch's crown, in a roll with a lump at the top
    const pts = [];
    for (let k = 0; k <= 8; k++){ const t = PI * .2 + PI * .6 * k / 8; pts.push(V(x + (hw + .14) * Math.cos(t), yS + (hw + .14) * Math.sin(t), .06)); }
    for (let k = 0; k < pts.length - 1; k++) b.rod(M.snow, pts[k], pts[k + 1], .06, .06, 6);
    b.box(M.trim, x - hw - .12, x - hw, y - hh, yS, 0, .08);
    b.box(M.trim, x + hw, x + hw + .12, y - hh, yS, 0, .08);
    b.box(M.trim, x - hw - .18, x + hw + .18, y - hh - .1, y - hh, -REVEAL, .2);
    ledge(x - hw - .17, x + hw + .17, y - hh, -.05, .2, r);
    icicles(x - hw - .15, x + hw + .15, y - hh - .1, .18, r, { len: .2 });
    if (box){
      // a little garland of fir and berries along the sill, a bow on it
      garland([V(x - hw - .14, y - hh + .07, .15), V(x - hw * .4, y - hh + .03, .19), V(x + hw * .4, y - hh + .03, .19), V(x + hw + .14, y - hh + .07, .15)], { rope: .05, sp: .08, id0: 600 + x, lights: 0, r });
      berries(x - hw * .5, y - hh + .07, .22, r, 3); berries(x + hw * .5, y - hh + .07, .22, r, 3);
      bow(x, y - hh + .04, .24, .65);
    }
    // a little wreath in each
    wreath(x, y + .05, -REVEAL + .1, .15);
  }

  // ------------------------------------------------------------- the door
  // the front door: panels in its colour, pilasters with capitals, a round
  // fanlight under an arched band with a keystone, a garland of lights
  // round the arch, two steps with snow on them, the wreath, a brass knob
  // and letterbox, and a lantern beside it
  function door(x, mat, { lantern = 1, dyn = false } = {}){
    const { hw, h, y0 } = DOOR;
    const r = rng(Math.round(x * 100) + 999);
    let pivot = null;
    if (dyn){
      // the story door: its own mesh on a hinge at its left edge, so it can
      // swing in; a warm hall behind it. Its brass goes with it
      const g = new THREE.BoxGeometry(2 * hw, h, .07); g.translate(hw, h / 2, .035);
      pivot = new THREE.Group();
      pivot.position.set(x - hw, y0, -.12);
      const m = new THREE.Mesh(g, M[mat]);
      m.castShadow = m.receiveShadow = true;
      pivot.add(m);
      const L = new THREE.BoxGeometry(.28, .06, .025); L.translate(hw, h * .5, .08);
      const K = new THREE.SphereGeometry(.04, 6, 4); K.translate(2 * hw - .14, h * .5, .1);
      const brass = new THREE.Mesh(mergeTwo(L, K), M.brass);
      pivot.add(brass);
      ctx.scene.add(pivot);
      b.box(M.hall, x - hw, x + hw, y0, y0 + h + hw, -.399, -.39);
    } else {
      // the letterbox on the middle rail and the knob by the lock
      b.box(M[mat], x - hw, x + hw, y0, y0 + h, -.12, -.05);
      bf.box(M.brass, x - .14, x + .14, y0 + h * .5 - .03, y0 + h * .5 + .03, -.05, -.03);
      bf.put(M.brass, SPH_S, mat4(x + hw - .14, y0 + h * .5, -.03, 0, .04, .04, .04));
    }
    // pilasters with a base and a capital, and the arch over the fanlight
    const pw = .15;
    for (const s of [-1, 1]){
      const px0 = s < 0 ? x - hw - pw : x + hw, px1 = s < 0 ? x - hw : x + hw + pw;
      b.box(M.trim, px0, px1, y0, y0 + h, 0, .12);
      b.box(M.trim, px0 - .03, px1 + .03, y0, y0 + .22, 0, .15);
      b.box(M.trim, px0 - .04, px1 + .04, y0 + h - .04, y0 + h + .08, 0, .17);
      lump((px0 + px1) / 2, y0 + h + .1, .1, .11, .04, .08, true);
    }
    // the fanlight: a half disc of fanned glass, an arch of trim over it
    const fg = new THREE.CircleGeometry(hw, 12, 0, PI);
    const p = fg.attributes.position, uv = fg.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + hw) / (2 * hw), p.getY(i) / hw);
    fg.translate(x, y0 + h + .06, -.06);
    b.put(G.fan, glass(fg, G.fan, hw, hw / 2, .3));
    b.box(M.trim, x - hw, x + hw, y0 + h, y0 + h + .06, -.12, -.04);
    b.put(M.trim, slab(bandPts(hw, hw + .15, 0, PI, 14), 0, .12), mat4(x, y0 + h + .06));
    keystone(x, y0 + h + .06 + hw - .06, .16);
    // snow on the arch
    const top = y0 + h + .06;
    const arc = [];
    for (let k = 0; k <= 10; k++){ const t = PI * .12 + PI * .76 * k / 10; arc.push(V(x + (hw + .17) * Math.cos(t), top + (hw + .17) * Math.sin(t), .07)); }
    for (let k = 0; k < arc.length - 1; k++) b.rod(M.snow, arc[k], arc[k + 1], .075, .075, 6);
    lump(x - .3, top + hw + .02, .08, .16, .07, .1);
    // the garland of lights round the arch, its ends dropping a little
    const gr = hw + .27;
    const gl = [V(x - gr, top - .5, .2)];
    for (let k = 0; k <= 12; k++){ const t = PI - PI * k / 12; gl.push(V(x + gr * Math.cos(t), top + gr * Math.sin(t) - .02, .2)); }
    gl.push(V(x + gr, top - .5, .2));
    garland(gl, { rope: .06, sp: .12, id0: 700 + x * 3, lights: .17, r });
    bow(x, top + gr, .28, .9);
    // two steps, with snow on them
    b.box(M.stone, x - hw - .38, x + hw + .38, 0, y0 * .5, 0, .78);
    b.box(M.stone, x - hw - .28, x + hw + .28, y0 * .5, y0, 0, .48);
    ledge(x - hw - .37, x + hw + .37, y0 * .5, .48, .78, r, { t: .05 });
    ledge(x - hw - .27, x + hw + .27, y0, .12, .48, r, { t: .05 });
    if (!dyn) wreath(x, y0 + h * .74, -.03);
    if (lantern){
      const lx = x + lantern * (hw + .4);
      b.lantern({ glass: M.lantern, iron: M.iron }, lx, 2.0, 2.4, .2, .1);
      b.box(M.iron, lx - .02, lx + .02, 1.95, 2.0, 0, .2);
      lump(lx, 2.64, .2, .07, .04, .07, true);
      bulbs.add(new THREE.Vector3(lx, 2.2, .2), 900 + lx, 2, .5, [1, .78, .5]);
    }
    return pivot;
  }

  // a shop window under a striped awning, the display lit inside: the glass
  // set back between pilasters, a fascia over it, a scalloped valance and
  // snow lying in lumps on the canvas
  function shop(x, hw, awn){
    const y0 = .62, y1 = 2.55, hh = (y1 - y0) / 2, r = rng(Math.round(x * 50) + 77);
    hole([[x - hw, y0], [x + hw, y0], [x + hw, y1], [x - hw, y1]]);
    const g = new THREE.PlaneGeometry(hw * 2, y1 - y0); g.translate(x, (y0 + y1) / 2, -REVEAL + .03);
    b.put(G.shop, glass(g, G.shop, hw, hh, .36 + .05 * hash(x), 1));
    // the stallriser, a panel in it, and the sill
    b.box(M.trim, x - hw - .12, x + hw + .12, y0 - .3, y0, 0, .1);
    bf.box(M.trim, x - hw + .06, x + hw - .06, y0 - .24, y0 - .08, .1, .13);
    b.box(M.trim, x - hw - .14, x + hw + .14, y0 - .05, y0, -REVEAL, .22);
    ledge(x - hw - .13, x + hw + .13, y0, -.05, .22, r);
    // the pilasters either side with their capitals, a mullion between
    for (const s of [-1, 1]){
      b.box(M.trim, x + s * hw - .08, x + s * hw + .08, y0, y1, 0, .13);
      b.box(M.trim, x + s * hw - .11, x + s * hw + .11, y1 - .08, y1 + .02, 0, .17);
    }
    bf.box(M.trim, x - .03, x + .03, y0, y1, -REVEAL, -REVEAL + .06);
    b.box(M.trim, x - hw - .12, x + hw + .12, y1, y1 + .22, 0, .14);
    // the awning: a sloped canvas out from the wall, a valance hanging off
    // its front, scallops along the valance's bottom and cheeks at the ends
    const ax = hw + .2, out = 1.0, top = y1 + .8, drop = .45, vh = .2;
    const ag = new THREE.PlaneGeometry(2 * ax, Math.hypot(out, drop));
    ag.rotateX(-PI / 2 + Math.atan2(drop, out));
    ag.translate(x, top - drop / 2, out / 2);
    b.put(M[awn], ag);
    const vg = new THREE.PlaneGeometry(2 * ax, vh); vg.translate(x, top - drop - vh / 2, out + .005);
    b.put(M[awn], vg);
    for (let k = 0; k < 10; k++){
      const sx = x - ax + (2 * ax) * (k + .5) / 10;
      const sc = new THREE.CircleGeometry(ax / 10, 6, PI, PI);
      const p = sc.attributes.position, uv = sc.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (k + .5) / 10, .5);
      sc.translate(sx, top - drop - vh, out + .005);
      b.put(M[awn], sc);
    }
    for (const s of [-1, 1]){
      // the cheek: in the yz plane, facing out of the end
      const P = [[0, top], [out, top - drop], [out, top - drop - vh], [0, top - drop - vh + .1]];
      const ch = new THREE.ShapeGeometry(new THREE.Shape(P.map(([z, y]) => new THREE.Vector2(-s * z, y))));
      ch.rotateY(s * PI / 2);
      const cu = ch.attributes.uv;
      for (let i = 0; i < cu.count; i++) cu.setXY(i, .05, .5);
      ch.translate(x + s * ax, 0, 0);
      b.put(M[awn], ch);
    }
    // snow lying on top of it: a sheet, a roll over the front edge and lumps
    const sg = new THREE.PlaneGeometry(2 * ax - .1, Math.hypot(out, drop) * .9);
    sg.rotateX(-PI / 2 + Math.atan2(drop, out));
    sg.translate(x, top - drop / 2 + .07, out / 2 - .02);
    b.put(M.snow, sg);
    b.rod(M.snow, V(x - ax + .05, top - drop + .07, out - .04), V(x + ax - .05, top - drop + .07, out - .04), .08, .08, 6);
    for (let k = 0; k < 6; k++){
      const t = .15 + .75 * r(), s = .12 + .1 * r();
      lump(x - ax + .2 + (2 * ax - .4) * r(), top - drop * t + .09, out * t, s * 1.6, s * .5, s);
    }
    icicles(x - ax + .05, x + ax - .05, top - drop - vh - .05, out + .01, r, { gap: .16, len: .2, skip: .45 });
    // a garland of bulbs along the valance
    bulbs.line([new THREE.Vector3(x - ax, top - drop - .02, out + .05), new THREE.Vector3(x + ax, top - drop - .02, out + .05)], { sp: .2, id0: 300 + x * 3 });
  }

  // a little iron balcony on the first floor, a full garland of fir swagged
  // along it with lights and bows, a big bow in the middle
  function balcony(x, y, hw){
    const r = rng(Math.round(x * 10) + 321);
    b.box(M.stone, x - hw, x + hw, y - .12, y, 0, .7);
    for (let k = 0; k < 6; k++) b.box(M.stone, x - hw + .2 + (2 * hw - .4) * k / 5 - .05, x - hw + .2 + (2 * hw - .4) * k / 5 + .05, y - .26, y - .12, 0, .5);
    ledge(x - hw, x + hw, y, .05, .7, r, { t: .07 });
    icicles(x - hw + .03, x + hw - .03, y - .12, .68, r, { len: .3, skip: .15 });
    b.box(M.iron, x - hw, x + hw, y + .78, y + .82, .64, .7);
    for (let k = 0; k <= 16; k++){ const px = x - hw + 2 * hw * k / 16; b.box(M.iron, px - .015, px + .015, y, y + .8, .65, .69); }
    for (const s of [-1, 1]) b.box(M.iron, x + s * hw - .02, x + s * hw + .02, y, y + .8, 0, .7);
    ledge(x - hw, x + hw, y + .82, .62, .72, r, { t: .05, lumps: 1.5 });
    // a garland along the top rail, and one swagged below it
    const rail = [];
    for (let k = 0; k <= 8; k++) rail.push(V(x - hw + 2 * hw * k / 8, y + .86, .73));
    garland(rail, { rope: .06, sp: .12, id0: 520 + x, lights: 0, r });
    const pts = [];
    for (let k = 0; k <= 24; k++){ const t = k / 24, px = x - hw + 2 * hw * t; pts.push(new THREE.Vector3(px, y + .74 - .2 * Math.abs(Math.sin(t * PI * 3)), .76)); }
    garland(pts, { rope: .08, sp: .1, id0: 500 + x, lights: .14, r });
    for (let k = 0; k <= 3; k++){
      const px = x - hw + 2 * hw * k / 3;
      bow(px, y + .82, .82, .8);
      berries(px + .12, y + .7, .82, r, 4);
    }
    bow(x, y + .84, .86, 1.5);
  }

  // ------------------------------------------------------------- the row
  const out = [];
  const cornices = [];
  HOUSES.forEach((h, i) => {
    const xc = houseX(i), hw = HOUSE_W / 2, W = M[h.wall];
    XC = xc; holes = [];
    const xL = xc - hw + .04, xR = xc + hw - .04;
    const r = rng(i * 7 + 3);
    const prof = gableProfile(h.gable, hw - .04, h.g);
    const front = [[-hw + .04, 0], ...prof.map(([x, y]) => [x, h.H + y]), [hw - .04, 0]];
    // the doorway: the door and its fanlight sit back in the wall
    const dx = doorDX(h), dw = DOOR.hw, dtop = DOOR.y0 + DOOR.h + .06;
    hole(archPts(xc + dx, DOOR.y0, dw, dtop, 12));
    // the body behind and the roof: a gable roof running back from just
    // behind the front's outline, under the snow
    b.box(W, xL, xR, 0, h.H, -DEPTH, -.4);
    const ridge = h.H + h.g * .82;
    b.gableRoof(M.roof, xc, hw + .05, h.H - .05, ridge, -DEPTH - .2, -.35);
    // the gable's side walls (the triangle under the roof)
    b.gable(W, hw - .04, ridge - h.H - .05, .1, mat4(xc, h.H - .05, -DEPTH - .1));

    // thick snow along the gable's outline: a band laid on each run that
    // isn't too steep, a fat roll over its front edge that overhangs the
    // wall, lumps on it and drips over the edge, icicles under the flatter
    // runs
    const flat = k => { const [x0, y0] = prof[k], [x1, y1] = prof[k + 1]; return Math.abs(y1 - y0) <= Math.abs(x1 - x0) * 3; };
    // the depth and the roll's radius at each point of the outline, so
    // neighbouring runs meet
    const tk = prof.map(() => .2 + .1 * r()), rk = prof.map(() => .12 + .05 * r());
    const dirOf = k => { const [x0, y0] = prof[k], [x1, y1] = prof[k + 1]; return Math.atan2(y1 - y0, x1 - x0); };
    for (let k = 0; k < prof.length - 1; k++){
      if (!flat(k)) continue;
      const [x0, y0] = prof[k], [x1, y1] = prof[k + 1];
      const t0 = tk[k], t1 = tk[k + 1];
      const band = [[x0 - .03, h.H + y0 - .02], [x1 + .03, h.H + y1 - .02], [x1 + .03, h.H + y1 + t1], [x0 - .03, h.H + y0 + t0]];
      b.put(M.snow, slab(band, -.55, .08), mat4(xc));
      const rr0 = rk[k], rr1 = rk[k + 1];
      const a = V(xc + x0, h.H + y0 + t0 * .5, .1), c = V(xc + x1, h.H + y1 + t1 * .5, .1);
      b.rod(M.snow, a, c, rr0, rr1, 6);
      // round off the run's start where it bends (or starts), and its end
      // where the next run doesn't carry on
      const bend0 = k === 0 || !flat(k - 1) || Math.abs(dirOf(k) - dirOf(k - 1)) > .35;
      const bend1 = k === prof.length - 2 || !flat(k + 1) || Math.abs(dirOf(k + 1) - dirOf(k)) > .35;
      if (bend0) lump(a.x, a.y, a.z, rr0 * 1.08, rr0 * 1.04, rr0 * 1.04);
      if (bend1 && (k === prof.length - 2 || !flat(k + 1))) lump(c.x, c.y, c.z, rr1 * 1.08, rr1 * 1.04, rr1 * 1.04);
      const L = Math.hypot(x1 - x0, y1 - y0);
      const nl = Math.round(L / .5 * (.5 + r()));
      for (let j = 0; j < nl; j++){
        const t = r(), s = .14 + .08 * r();
        lump(xc + x0 + (x1 - x0) * t, h.H + y0 + (y1 - y0) * t + .14, .1 + .06 * r(), s * 1.4, s * .7, s);
      }
      if (r() < .5){
        // a drip of snow hanging over the front edge
        const t = .2 + .6 * r();
        lump(xc + x0 + (x1 - x0) * t, h.H + y0 + (y1 - y0) * t - .04, .2, .09, .13, .07, true);
      }
      const slope = Math.abs(y1 - y0) / Math.max(Math.abs(x1 - x0), 1e-3);
      if (slope < .7 && L > .12){
        const n = Math.max(1, Math.round(L / .14));
        for (let j = 0; j < n; j++){
          if (r() < .35) continue;
          const t = (j + r()) / n, Lc = .1 + .32 * r() * r(), w = .018 + .014 * r();
          bf.put(M.ice, ICE, mat4(xc + x0 + (x1 - x0) * t, h.H + y0 + (y1 - y0) * t - .01, .17, 0, w, Lc, w));
        }
      }
    }

    // the cornice under the gable floor: a crown on a row of brackets, snow
    // along its top and icicles under it
    const yC = h.H - .84;
    b.box(M.trim, xL, xR, yC - .12, yC, 0, .24);
    b.box(M.trim, xL, xR, yC - .18, yC - .12, 0, .14);
    bf.box(M.trim, xL, xR, yC - .4, yC - .36, 0, .05);
    const nb = 8;
    for (let k = 0; k < nb; k++){
      const px = xL + .22 + (xR - xL - .44) * k / (nb - 1);
      bf.box(M.trim, px - .05, px + .05, yC - .36, yC - .18, 0, .13);
      bf.box(M.trim, px - .06, px + .06, yC - .4, yC - .34, 0, .09);
    }
    ledge(xL, xR, yC, -.02, .25, r, { t: .08, lumps: 1.4 });
    icicles(xL + .05, xR - .05, yC - .12, .22, r, { gap: .1, len: .34, skip: .2 });
    cornices.push(yC);
    // the string course over the ground floor, snow and icicles on it,
    // broken where the doorcase's arch and garland rise through it
    const course = (x0, x1, ice = true) => {
      if (x1 - x0 < .2) return;
      b.box(M.trim, x0, x1, F1 - .1, F1 + .06, 0, .2);
      b.box(M.trim, x0, x1, F1 - .2, F1 - .1, 0, .1);
      ledge(x0, x1, F1 + .06, -.02, .2, r, { t: .07, lumps: 1.2 });
      if (ice) icicles(x0 + .05, x1 - .05, F1 - .1, .19, r, { gap: .11, len: .3, skip: .25 });
    };
    const d0 = xc + dx - .86, d1 = Math.min(xc + dx + .86, xR);
    if (h.shop){
      // the awning hides the shop's stretch: no icicles there
      course(xL, xc - .62 + 1.15, false);
      course(xc - .62 + 1.15, d0);
      course(d1, xR);
    } else { course(xL, d0); course(d1, xR); }
    // the plinth and pilasters at the party walls, with bases and capitals
    b.box(M.plinth, xL, xR, 0, .32, 0, .06);
    for (const s of [-1, 1]){
      const px = xc + s * (hw - .16);
      b.box(M.trim, px - .12, px + .12, .32, F1 - .2, 0, .1);
      b.box(M.trim, px - .14, px + .14, .32, .55, 0, .13);
      b.box(M.trim, px - .15, px + .15, F1 - .36, F1 - .2, 0, .15);
    }
    // quoins up the edges of the upper floors, long and short by turns
    if (h.quoins){
      for (const s of [-1, 1]){
        const edge = s < 0 ? xL : xR;
        let k = 0;
        for (let y = F1 + .2; y + .28 < yC - .42; y += .34, k++){
          const w = k % 2 ? .28 : .44;
          b.box(M.trim, s < 0 ? edge : edge - w, s < 0 ? edge + w : edge, y, y + .3, 0, .05);
        }
      }
    }

    // ground floor: a shop window and the door, or the door and a window
    if (h.shop){ shop(xc - .62, .95, h.shop); door(xc + doorDX(h), h.door, { lantern: 0 }); }
    else {
      const pv = door(xc + doorDX(h), h.door, { lantern: 1, dyn: !!h.story });
      if (pv) ctx.dyn.frontDoor = pv;
      // the story house's front room gets the tree in its window later
      sash(xc + .95, 1.65, .42, .72, { box: true, kind: h.story ? 2 : 0, hood: 'cornice' });
    }
    // first floor
    const y1 = (F1 + F2) / 2 + .1;
    if (h.up === 'balcony'){
      balcony(xc, F1 + .3, 1.55);
      for (const dx of [-.7, .7]){ sash(xc + dx, y1 + .1, .36, .85, { hood: h.hood, key: true }); }
    } else {
      for (const dx of [-.9, .9]) sash(xc + dx, y1, .42, .72, { box: h.up === 'boxes' || h.up === 'shutters', shutters: h.up === 'shutters' ? 'shutter' : null, hood: h.hood, key: true });
    }
    // the gable floor: one or two arched windows, sitting on the cornice
    const y2 = h.H + .15;
    if (h.top === 1) arch(xc, y2, .42, .82, { box: true });
    else for (const dx of [-.68, .68]) arch(xc + dx, y2 - .1, .32, .66);
    // a round window in a tall gable's peak
    if (h.g > 2.45){
      const cy = h.H + h.g - .95;
      const pts = [];
      for (let k = 0; k < 16; k++){ const a = k * PI / 8; pts.push([xc + .2 * Math.cos(a), cy + .2 * Math.sin(a)]); }
      hole(pts);
      const g = new THREE.CircleGeometry(.2, 12); g.translate(xc, cy, -REVEAL);
      b.put(G.sash, glass(g, G.sash, .2, .2, .55 + .1 * hash(i)));
      b.put(M.trim, slab(bandPts(.2, .31, 0, 2 * PI, 16), 0, .08), mat4(xc, cy));
      keystone(xc, cy + .22, .12, .8);
      const arc = [];
      for (let k = 0; k <= 6; k++){ const t = PI * .22 + PI * .56 * k / 6; arc.push(V(xc + .34 * Math.cos(t), cy + .34 * Math.sin(t), .05)); }
      for (let k = 0; k < arc.length - 1; k++) b.rod(M.snow, arc[k], arc[k + 1], .05, .05, 5);
    }

    // the front wall with its gable, the openings cut through it, a little
    // set back on each side so the houses read as separate
    b.put(W, slab(front, -.4, 0, holes), mat4(xc));

    // the chimney, on the roof behind the gable: two oversailing courses,
    // the top one blackened by smoke, pots with collars and snow caps, and
    // a heap of snow on top hanging over the edges
    const cx = xc + h.chimney, cz = -2.2;
    const slope = (ridge - h.H) / (hw + .05);
    const yRoof = ridge - Math.abs(h.chimney) * slope;
    b.box(M.chimney, cx - .28, cx + .28, yRoof - .6, ridge + .95, cz - .3, cz + .3);
    b.box(M.chimney, cx - .33, cx + .33, ridge + .62, ridge + .72, cz - .35, cz + .35);
    const top = new THREE.BoxGeometry(.7, .14, .74); top.translate(cx, ridge + 1.01, cz);
    worldUV(top, BRICK_U, BRICK_V);
    b.put(M.chimneyTop, top);
    const yT = ridge + 1.08;
    b.box(M.snow, cx - .35, cx + .35, yT, yT + .07, cz - .37, cz + .37);
    for (let k = 0; k < 5; k++) lump(cx - .3 + .6 * r(), yT + .06, cz + .2 + .1 * r(), .14 + .06 * r(), .07, .12);
    lump(cx + .33, yT + .03, cz + .3, .07, .1, .06, true);
    lump(cx - .33, yT + .03, cz + .3, .07, .1, .06, true);
    icicles(cx - .32, cx + .32, yT - .07, cz + .38, r, { gap: .1, len: .22, skip: .3 });
    const np = h.pots || 2;
    for (let k = 0; k < np; k++){
      const px = cx + (k - (np - 1) / 2) * (np > 2 ? .2 : .26), ph = .3 + .08 * ((k + i) % 2);
      b.cyl(M.terracotta, .1, .08, ph, px, yT, cz, 8);
      b.cyl(M.terracotta, .1, .1, .05, px, yT + ph - .05, cz, 8);
      bf.box(M.iron, px - .081, px + .081, yT + ph - .1, yT + ph - .06, cz - .081, cz + .081);
      lump(px, yT + ph + .02, cz, .1, .045, .1, true);
    }
    ctx.chimneys.push(new THREE.Vector3(cx + .13, ridge + 1.45, cz));
    out.push({ xc, H: h.H, ridge });
  });

  // downpipes in the gaps between the houses: from a hopper head under the
  // eaves down to a shoe at the pavement, on brackets
  for (let k = 1; k < HOUSES.length; k++){
    const x = ROW_X0 + HOUSE_W * k, yTop = Math.min(HOUSES[k - 1].H, HOUSES[k].H) - .05;
    b.cyl(M.iron, .045, .045, yTop - .2, x, .05, .1, 6);
    b.box(M.iron, x - .1, x + .1, yTop - .2, yTop, -.02, .2);
    b.box(M.iron, x - .07, x + .07, 0, .12, .05, .22);
    for (let y = 1; y < yTop - .5; y += 1.4) bf.box(M.iron, x - .07, x + .07, y, y + .05, 0, .14);
    lump(x, yTop + .04, .1, .12, .05, .12, true);
  }

  // the end walls' snow: drifts against the two ends of the row
  for (const s of [-1, 1]){
    const g = new THREE.SphereGeometry(1, 8, 5, 0, PI * 2, 0, PI / 2); g.scale(.9, .45, 3.6);
    b.put(M.snow, g, mat4(s * (-ROW_X0 + .05), 0, -3.3));
  }
  return out;
}

// two small geometries as one (the story door's brass)
function mergeTwo(a, c){
  const A = a.toNonIndexed(), C = c.toNonIndexed();
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']){
    const x = A.attributes[k].array, y = C.attributes[k].array, z = new Float32Array(x.length + y.length);
    z.set(x); z.set(y, x.length);
    g.setAttribute(k, new THREE.BufferAttribute(z, 3));
  }
  return g;
}
