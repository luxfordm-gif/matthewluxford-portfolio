// The painted row: six narrow townhouses shoulder to shoulder, each with a
// shaped gable on the street (bell, stepped, a plain point, a neck gable),
// lit sash windows with snow on the sills and window boxes, arched windows
// up in the gable, a front door with a fanlight and a wreath, and on some a
// shop window under a striped awning. Thick snow lies along every gable's
// outline and on the roofs behind. The fronts are z = 0, the row runs
// x -12.6..12.6.
import * as THREE from 'three';
import { mat4 } from '../kit/geo.js';
import { hash, rng } from '../kit/tex.js';
import { SNOW } from './materials.js';

const PI = Math.PI;
export const HOUSE_W = 4.2, ROW_X0 = -12.6, DEPTH = 7;
// floors: the ground floor's top, the first floor's top
const F1 = 3.05, F2 = 5.6;

// the six houses, left to right (after the Reel's row)
export const HOUSES = [
  { wall: 'blue', H: 7.3, g: 2.5, gable: 'bell', door: 'doorBlue', shop: 'awnBlue', up: 'boxes', top: 1, chimney: -.9 },
  { wall: 'pink', H: 6.9, g: 2.6, gable: 'step', door: 'doorRed', up: 'boxes', top: 2, chimney: 1.1 },
  { wall: 'yellow', H: 7.0, g: 2.3, gable: 'bell', door: 'doorNavy', shop: 'awnBlue', up: 'balcony', top: 2, chimney: .2 },
  { wall: 'sage', H: 6.7, g: 2.4, gable: 'tri', door: 'doorGreen', up: 'shutters', top: 1, chimney: -.8, story: true },
  { wall: 'brickOr', H: 7.2, g: 2.7, gable: 'neck', door: 'doorRed', shop: 'awnRed', up: 'boxes', top: 2, chimney: .9 },
  { wall: 'lilac', H: 7.0, g: 2.4, gable: 'step', door: 'doorNavy', up: 'shutters', top: 1, chimney: -.2 },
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

export function buildRow(ctx){
  const { b, bf, M, G, bulbs } = ctx;
  let winSeq = 0;
  const glass = (geo, mat, hw, hh, th, kind = 0) => {
    const n = geo.attributes.position.count;
    geo.setAttribute('aTh', new THREE.BufferAttribute(new Float32Array(n).fill(th), 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1));
    geo.setAttribute('aWH', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? hh : hw)), 2));
    return geo;
  };
  const thFor = id => .42 + .17 * hash(id * 1.37 + 2.1);

  // a sash window centred at x, y on the front (z = 0), half sizes hw, hh:
  // white frame and sill, snow on the sill and lintel
  function sash(x, y, hw, hh, { box = false, shutters = null, kind = 0 } = {}){
    const id = ++winSeq;
    const g = new THREE.PlaneGeometry(hw * 2, hh * 2); g.translate(x, y, .03);
    b.put(G.sash, glass(g, G.sash, hw, hh, thFor(id), kind));
    const f = .08;
    b.box(M.trim, x - hw - f, x + hw + f, y + hh, y + hh + .14, 0, .1);
    b.box(M.trim, x - hw - f, x - hw, y - hh, y + hh, 0, .1);
    b.box(M.trim, x + hw, x + hw + f, y - hh, y + hh, 0, .1);
    bf.box(M.trim, x - hw, x + hw, y - .025, y + .025, .03, .08);
    // sill, with snow along it
    b.box(M.trim, x - hw - .14, x + hw + .14, y - hh - .1, y - hh, 0, .2);
    b.box(M.snow, x - hw - .12, x + hw + .12, y - hh, y - hh + .06, .02, .2);
    b.box(M.snow, x - hw - f, x + hw + f, y + hh + .14, y + hh + .2, .02, .12);
    if (shutters){
      for (const s of [-1, 1]) b.box(M[shutters], x + s * (hw + .1) - .19, x + s * (hw + .1) + .19, y - hh, y + hh, .02, .08);
      for (const s of [-1, 1]) b.box(M.snow, x + s * (hw + .1) - .19, x + s * (hw + .1) + .19, y + hh, y + hh + .05, .03, .09);
    }
    if (box) windowBox(x, y - hh - .1, hw + .1);
  }

  // a window box under a sill: green with snow on top, sprigs of fir and
  // red berries, and a red bow in the middle
  function windowBox(x, y, hw){
    b.box(M.green, x - hw, x + hw, y - .28, y, .02, .3);
    const r = rng(winSeq * 13 + 5);
    for (let k = 0; k < 7; k++){
      const px = x - hw + .1 + (2 * hw - .2) * k / 6, s = .11 + .05 * r();
      const g = new THREE.IcosahedronGeometry(s, 0); g.scale(1.3, .8, 1);
      b.put(M.green, g, mat4(px, y + .03, .17));
      const sn = new THREE.IcosahedronGeometry(s * .8, 0); sn.scale(1.2, .35, 1);
      b.put(M.snow, sn, mat4(px, y + .1, .17));
      if (k % 2) b.box(M.red, px - .04, px + .04, y + .02, y + .1, .28, .34);
    }
    bow(x, y - .14, .32);
  }

  // a red ribbon bow: two loops and two tails
  function bow(x, y, z, s = 1){
    for (const sx of [-1, 1]){
      const g = new THREE.TorusGeometry(.07 * s, .022 * s, 4, 8); g.scale(1.3, .8, .6);
      b.put(M.red, g, mat4(x + sx * .08 * s, y, z));
      b.box(M.red, x + sx * .03 * s - .02 * s, x + sx * .03 * s + .02 * s, y - .2 * s, y, z - .01, z + .02);
    }
    b.box(M.red, x - .035 * s, x + .035 * s, y - .035 * s, y + .035 * s, z - .02, z + .03);
  }

  // an arched window up in the gable
  function arch(x, y, hw, hh){
    const id = ++winSeq;
    const sh = new THREE.Shape();
    sh.moveTo(-hw, -hh); sh.lineTo(hw, -hh); sh.lineTo(hw, hh - hw);
    sh.absarc(0, hh - hw, hw, 0, PI, false); sh.lineTo(-hw, -hh);
    const g = new THREE.ShapeGeometry(sh, 10);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + hw) / (2 * hw), (p.getY(i) + hh) / (2 * hh));
    g.translate(x, y, .03);
    b.put(G.arch, glass(g, G.arch, hw, hh, thFor(id)));
    // the frame: a band round the arch, the sides and the sill
    const bg = new THREE.ExtrudeGeometry(new THREE.Shape([...new THREE.Path().absarc(0, 0, hw + .11, 0, PI, false).getPoints(10), ...new THREE.Path().absarc(0, 0, hw, PI, 0, true).getPoints(10)]), { depth: .1, bevelEnabled: false });
    bg.translate(x, y + hh - hw, 0);
    b.put(M.trim, bg);
    // snow on the arch's crown
    const sg = new THREE.TorusGeometry(hw + .07, .06, 4, 10, PI * .5); sg.rotateZ(PI * .25);
    b.put(M.snow, sg, mat4(x, y + hh - hw + .03, .08));
    b.box(M.trim, x - hw - .11, x - hw, y - hh, y + hh - hw, 0, .1);
    b.box(M.trim, x + hw, x + hw + .11, y - hh, y + hh - hw, 0, .1);
    b.box(M.trim, x - hw - .16, x + hw + .16, y - hh - .1, y - hh, 0, .18);
    b.box(M.snow, x - hw - .14, x + hw + .14, y - hh, y - hh + .06, .02, .18);
    // a little wreath in each
    wreath(x, y + .05, .07, .15);
  }

  // a wreath: a ring of fir with berries and a red bow at the bottom
  function wreath(x, y, z, r = .26){
    const g = new THREE.TorusGeometry(r, r * .3, 5, 14);
    b.put(M.green, g, mat4(x, y, z + r * .2));
    for (let k = 0; k < 6; k++){
      const a = k * PI / 3 + .4;
      b.box(M.red, x + Math.cos(a) * r - .025, x + Math.cos(a) * r + .025, y + Math.sin(a) * r - .025, y + Math.sin(a) * r + .025, z + r * .4, z + r * .5);
    }
    bow(x, y - r, z + r * .5, r / .26);
  }

  // the front door: panels in its colour, a white surround with a round
  // fanlight over it, a step, the wreath, and a lantern beside it
  function door(x, mat, { lantern = 1, dyn = false } = {}){
    const { hw, h, y0 } = DOOR;
    let pivot = null;
    if (dyn){
      // the story door: its own mesh on a hinge at its left edge, so it can
      // swing in; a warm hall behind it
      const g = new THREE.BoxGeometry(2 * hw, h, .07); g.translate(hw, h / 2, .035);
      pivot = new THREE.Group();
      pivot.position.set(x - hw, y0, -.12);
      const m = new THREE.Mesh(g, M[mat]);
      m.castShadow = m.receiveShadow = true;
      pivot.add(m);
      ctx.scene.add(pivot);
      b.box(M.hall, x - hw, x + hw, y0, y0 + h + hw, -.399, -.39);
    } else b.box(M[mat], x - hw, x + hw, y0, y0 + h, -.12, -.05);
    b.box(M.trim, x - hw - .14, x - hw, y0, y0 + h, 0, .12);
    b.box(M.trim, x + hw, x + hw + .14, y0, y0 + h, 0, .12);
    b.box(M.trim, x - hw - .14, x + hw + .14, y0 + h, y0 + h + .06, 0, .12);
    // the reveal's sides
    b.box(M.plinth, x - hw, x - hw + .02, y0, y0 + h, -.12, 0);
    b.box(M.plinth, x + hw - .02, x + hw, y0, y0 + h, -.12, 0);
    // the fanlight: a half disc of fanned glass, an arch of trim over it
    const fg = new THREE.CircleGeometry(hw, 12, 0, PI);
    const p = fg.attributes.position, uv = fg.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + hw) / (2 * hw), p.getY(i) / hw);
    fg.translate(x, y0 + h + .06, -.06);
    b.put(G.fan, glass(fg, G.fan, hw, hw / 2, .3));
    const band = new THREE.Shape([...new THREE.Path().absarc(0, 0, hw + .14, 0, PI, false).getPoints(12), ...new THREE.Path().absarc(0, 0, hw, PI, 0, true).getPoints(12)]);
    const bg = new THREE.ExtrudeGeometry(band, { depth: .12, bevelEnabled: false });
    bg.translate(x, y0 + h + .06, 0);
    b.put(M.trim, bg);
    const sg = new THREE.TorusGeometry(hw + .1, .07, 4, 12, PI * .6); sg.rotateZ(PI * .2);
    b.put(M.snow, sg, mat4(x, y0 + h + .1, .08));
    // the step, with snow on it
    b.box(M.stone, x - hw - .3, x + hw + .3, 0, y0, 0, .55);
    b.box(M.snow, x - hw - .3, x + hw + .3, y0, y0 + .05, .3, .55);
    if (!dyn) wreath(x, y0 + h * .68, -.03);
    if (lantern){
      const lx = x + lantern * (hw + .38);
      b.lantern({ glass: M.lantern, iron: M.iron }, lx, 2.0, 2.4, .2, .1);
      b.box(M.iron, lx - .02, lx + .02, 1.95, 2.0, 0, .2);
      bulbs.add(new THREE.Vector3(lx, 2.2, .2), 900 + lx, 2, .5, [1, .78, .5]);
    }
    return pivot;
  }

  // a shop window under a striped awning, the display lit inside
  function shop(x, hw, awn){
    const y0 = .62, y1 = 2.55, hh = (y1 - y0) / 2;
    const g = new THREE.PlaneGeometry(hw * 2, y1 - y0); g.translate(x, (y0 + y1) / 2, .02);
    b.put(G.shop, glass(g, G.shop, hw, hh, .36 + .05 * hash(x), 1));
    b.box(M.trim, x - hw - .12, x + hw + .12, y0 - .3, y0, 0, .22);
    b.box(M.snow, x - hw - .1, x + hw + .1, y0, y0 + .05, .05, .22);
    for (const s of [-1, 1]) b.box(M.trim, x + s * hw - .07, x + s * hw + .07, y0, y1, 0, .12);
    b.box(M.trim, x - hw - .12, x + hw + .12, y1, y1 + .22, 0, .14);
    // the awning: a sloped canvas out from the wall and a valance
    const ax = hw + .2, out = 1.0, top = y1 + .8, drop = .45;
    const ag = new THREE.PlaneGeometry(2 * ax, Math.hypot(out, drop));
    ag.rotateX(-PI / 2 + Math.atan2(drop, out));
    ag.translate(x, top - drop / 2, out / 2);
    b.put(M[awn], ag);
    // scallops along the front: little half discs
    for (let k = 0; k < 10; k++){
      const sx = x - ax + (2 * ax) * (k + .5) / 10;
      const sc = new THREE.CircleGeometry(ax / 10, 6, PI, PI);
      const p = sc.attributes.position, uv = sc.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (k + .5) / 10, .5);
      sc.translate(sx, top - drop, out + .01);
      b.put(M[awn], sc);
    }
    // the awning's side cheeks and snow lying on top of it
    const sg = new THREE.PlaneGeometry(2 * ax - .1, Math.hypot(out, drop) * .9);
    sg.rotateX(-PI / 2 + Math.atan2(drop, out));
    sg.translate(x, top - drop / 2 + .07, out / 2 - .02);
    b.put(M.snow, sg);
    const rim = new THREE.CylinderGeometry(.06, .06, 2 * ax - .1, 5); rim.rotateZ(PI / 2);
    b.put(M.snow, rim, mat4(x, top - drop + .06, out - .03));
    // a garland of bulbs along the valance
    bulbs.line([new THREE.Vector3(x - ax, top - drop - .02, out + .05), new THREE.Vector3(x + ax, top - drop - .02, out + .05)], { sp: .2, id0: 300 + x * 3 });
  }

  // a little iron balcony on the first floor with a garland along it
  function balcony(x, y, hw){
    b.box(M.stone, x - hw, x + hw, y - .12, y, 0, .7);
    b.box(M.snow, x - hw, x + hw, y, y + .07, .05, .7);
    b.box(M.iron, x - hw, x + hw, y + .78, y + .82, .64, .7);
    for (let k = 0; k <= 16; k++){ const px = x - hw + 2 * hw * k / 16; b.box(M.iron, px - .015, px + .015, y, y + .8, .65, .69); }
    for (const s of [-1, 1]) b.box(M.iron, x + s * hw - .02, x + s * hw + .02, y, y + .8, 0, .7);
    b.box(M.snow, x - hw, x + hw, y + .82, y + .86, .62, .72);
    // the garland, swagged between the posts, with bows
    const pts = [];
    for (let k = 0; k <= 24; k++){ const t = k / 24, px = x - hw + 2 * hw * t; pts.push(new THREE.Vector3(px, y + .74 - .16 * Math.abs(Math.sin(t * PI * 3)), .72)); }
    for (let k = 0; k < pts.length - 1; k++) b.rod(M.green, pts[k], pts[k + 1], .055, .055, 5);
    bulbs.line(pts, { sp: .16, id0: 500 + x });
    for (let k = 0; k <= 3; k++) bow(x - hw + 2 * hw * k / 3, y + .78, .78, .8);
  }

  const out = [];
  HOUSES.forEach((h, i) => {
    const xc = houseX(i), hw = HOUSE_W / 2, W = M[h.wall];
    // the front wall with its gable, a little set back on each side so the
    // houses read as separate
    const prof = gableProfile(h.gable, hw - .04, h.g);
    const front = [[-hw + .04, 0], ...prof.map(([x, y]) => [x, h.H + y]), [hw - .04, 0]];
    // the doorway: the door and its fanlight sit back in the wall
    const dx = doorDX(h), dw = DOOR.hw, top = DOOR.y0 + DOOR.h + .06;
    const hole = new THREE.Path();
    hole.moveTo(dx - dw, DOOR.y0); hole.lineTo(dx + dw, DOOR.y0); hole.lineTo(dx + dw, top);
    hole.absarc(dx, top, dw, 0, PI, false); hole.lineTo(dx - dw, DOOR.y0);
    b.put(W, slab(front, -.4, 0, [hole]), mat4(xc));
    // the body behind and the roof: a gable roof running back from just
    // behind the front's outline, under the snow
    b.box(W, xc - hw + .04, xc + hw - .04, 0, h.H, -DEPTH, -.4);
    const ridge = h.H + h.g * .82;
    b.gableRoof(M.roof, xc, hw + .05, h.H - .05, ridge, -DEPTH - .2, -.35);
    // the gable's side walls (the triangle under the roof)
    b.gable(W, hw - .04, ridge - h.H - .05, .1, mat4(xc, h.H - .05, -DEPTH - .1));
    // thick snow along the gable's outline: a band laid on each run that
    // isn't too steep, standing proud of the wall
    const r = rng(i * 7 + 3);
    for (let k = 0; k < prof.length - 1; k++){
      const [x0, y0] = prof[k], [x1, y1] = prof[k + 1];
      if (Math.abs(y1 - y0) > Math.abs(x1 - x0) * 3) continue;
      const t0 = .16 + .1 * r(), t1 = .16 + .1 * r();
      const band = [[x0 - .03, h.H + y0 - .02], [x1 + .03, h.H + y1 - .02], [x1 + .03, h.H + y1 + t1], [x0 - .03, h.H + y0 + t0]];
      b.put(M.snow, slab(band, -.55, .16), mat4(xc));
      // a soft lump over the front edge now and then
      if (r() < .45){
        const lg = new THREE.SphereGeometry(.13 + .06 * r(), 6, 4); lg.scale(1.4, .7, 1);
        b.put(M.snow, lg, mat4(xc + (x0 + x1) / 2, h.H + (y0 + y1) / 2 + .05, .14));
      }
    }
    // a cornice under the gable and a string course between the floors,
    // snow along their tops
    b.box(M.trim, xc - hw + .04, xc + hw - .04, h.H - .18, h.H, 0, .18);
    b.box(M.snow, xc - hw + .04, xc + hw - .04, h.H, h.H + .08, .02, .2);
    b.box(M.trim, xc - hw + .04, xc + hw - .04, F1 - .1, F1 + .06, 0, .12);
    b.box(M.snow, xc - hw + .04, xc + hw - .04, F1 + .06, F1 + .11, .02, .13);
    // the plinth and pilasters at the party walls
    b.box(M.plinth, xc - hw + .04, xc + hw - .04, 0, .32, 0, .06);
    for (const s of [-1, 1]) b.box(M.trim, xc + s * (hw - .16) - .12, xc + s * (hw - .16) + .12, .32, F1 - .1, 0, .1);

    // ground floor: a shop window and the door, or the door and a window
    if (h.shop){ shop(xc - .62, .95, h.shop); door(xc + doorDX(h), h.door, { lantern: 0 }); }
    else {
      const pv = door(xc + doorDX(h), h.door, { lantern: 1, dyn: !!h.story });
      if (pv) ctx.dyn.frontDoor = pv;
      // the story house's front room gets the tree in its window later
      sash(xc + .95, 1.65, .42, .72, { box: true, kind: h.story ? 2 : 0 });
    }
    // first floor
    const y1 = (F1 + F2) / 2 + .1;
    if (h.up === 'balcony'){
      balcony(xc, F1 + .3, 1.55);
      for (const dx of [-.7, .7]){ sash(xc + dx, y1 + .1, .36, .85); }
    } else {
      for (const dx of [-.9, .9]) sash(xc + dx, y1, .42, .72, { box: h.up === 'boxes', shutters: h.up === 'shutters' ? 'doorGreen' : null });
    }
    // the gable floor: one or two arched windows
    const y2 = h.H + .05;
    if (h.top === 1) arch(xc, y2, .42, .82);
    else for (const dx of [-.68, .68]) arch(xc + dx, y2 - .1, .32, .66);
    // a round window in a tall gable's peak
    if (h.g > 2.45){
      const cy = h.H + h.g - .95;
      const g = new THREE.CircleGeometry(.2, 12); g.translate(xc, cy, .02);
      b.put(G.sash, glass(g, G.sash, .2, .2, .55 + .1 * hash(i)));
      const ring = new THREE.TorusGeometry(.22, .05, 4, 14);
      b.put(M.trim, ring, mat4(xc, cy, .02));
    }
    // the chimney, on the roof behind the gable
    const cx = xc + h.chimney, cz = -2.2;
    const slope = (ridge - h.H) / (hw + .05);
    const yRoof = ridge - Math.abs(h.chimney) * slope;
    b.box(M.chimney, cx - .28, cx + .28, yRoof - .6, ridge + 1.0, cz - .3, cz + .3);
    b.box(M.chimney, cx - .34, cx + .34, ridge + .95, ridge + 1.08, cz - .36, cz + .36);
    b.box(M.snow, cx - .34, cx + .34, ridge + 1.08, ridge + 1.16, cz - .36, cz + .36);
    for (const dx of [-.13, .13]) b.cyl(M.terracotta, .1, .08, .32, cx + dx, ridge + 1.08, cz, 8);
    ctx.chimneys.push(new THREE.Vector3(cx + .13, ridge + 1.45, cz));
    out.push({ xc, H: h.H, ridge });
  });
  // the end walls' snow: drifts against the two ends of the row
  for (const s of [-1, 1]){
    const g = new THREE.SphereGeometry(1, 8, 5, 0, PI * 2, 0, PI / 2); g.scale(.9, .45, 3.6);
    b.put(M.snow, g, mat4(s * (-ROW_X0 + .05), 0, -3.3));
  }
  return out;
}
