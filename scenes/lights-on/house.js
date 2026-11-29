// The McCallister house: red brick, two storeys of five shuttered bays, a
// hipped slate roof with two dormers, the portico, the beds either side of
// the steps, the wings and the side garage. The front wall is z = 0, the
// house runs x -6.6..6.6, the eaves at 6.45.
import * as THREE from 'three';
import { mat4, snowyColours } from '../kit/geo.js';
import { hash, rng } from '../kit/tex.js';
import { SNOW, patch } from './materials.js';
import { fir } from './trees.js';

const PI = Math.PI;
export const EAVE = 6.45, WEAVE = 3.7;

export function buildHouse(ctx){
  const { b, M, G, bulbs } = ctx;
  let winSeq = 0;

  // a sash window on a wall face; local frame: x along the wall, y up, z out
  function windowAt(m4, hw, hh, opt = {}){
    const id = ++winSeq;
    const th = opt.th ?? (.4 + .16 * hash(id * 1.3));
    const gl = new THREE.PlaneGeometry(hw * 2, hh * 2);
    gl.translate(0, 0, .03);
    const n = gl.attributes.position.count;
    gl.setAttribute('aTh', new THREE.BufferAttribute(new Float32Array(n).fill(th), 1));
    gl.setAttribute('aParty', new THREE.BufferAttribute(new Float32Array(n).fill(opt.party || 0), 1));
    gl.setAttribute('aWH', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? hh : hw)), 2));
    b.put(opt.glass || G.sash, gl, m4);
    const f = .07;
    b.box(M.trim, -hw - f, hw + f, hh, hh + f, 0, .09, m4);
    b.box(M.trim, -hw - f, hw + f, -hh - f, -hh, 0, .09, m4);
    b.box(M.trim, -hw - f, -hw, -hh, hh, 0, .09, m4);
    b.box(M.trim, hw, hw + f, -hh, hh, 0, .09, m4);
    // the sashes: a meeting rail across the middle where the lower sash
    // meets the upper, standing proud of the glass, and the lower sash's
    // bottom rail; a thin parting bead up each side
    if (opt.rail !== false){
      ctx.bf.box(M.trim, -hw, hw, -.03, .03, .03, .085, m4);
      ctx.bf.box(M.trim, -hw, hw, -hh, -hh + .05, .03, .08, m4);
      for (const sx of [-1, 1]) ctx.bf.box(M.trim, sx * hw - .025, sx * hw + .025, -hh, hh, .03, .075, m4);
    }
    // stone sill with snow on it, a soldier-course lintel and a keystone
    b.box(M.stone, -hw - .14, hw + .14, -hh - f - .07, -hh - f + .01, 0, .17, m4);
    b.box(M.snow, -hw - .12, hw + .12, -hh - f + .01, -hh - f + .04, .02, .16, m4);
    if (opt.lintel !== false){
      b.box(M.soldier, -hw - .12, hw + .12, hh + f, hh + f + .24, 0, .05, m4);
      b.box(M.stone, -.09, .09, hh + f - .02, hh + f + .28, 0, .08, m4);
      // snow lying along the lintel and on the keystone
      b.box(M.snow, -hw - .11, hw + .11, hh + f + .24, hh + f + .27, 0, .065, m4);
      b.box(M.snow, -.085, .085, hh + f + .28, hh + f + .31, 0, .085, m4);
    }
    if (opt.shutters){
      // louvred, on iron pins, a dog (holdback) at the foot of each
      b.box(M.shutter, -hw - .45, -hw - .1, -hh, hh, 0, .06, m4);
      b.box(M.shutter, hw + .1, hw + .45, -hh, hh, 0, .06, m4);
      for (const sx of [-1, 1]) for (const y of [-hh * .7, hh * .7]) ctx.bf.box(M.iron, sx * (hw + .07) - .015, sx * (hw + .07) + .015, y - .02, y + .02, 0, .07, m4);
      // a cap of snow on each shutter's top rail
      b.box(M.snow, -hw - .45, -hw - .1, hh, hh + .025, 0, .07, m4);
      b.box(M.snow, hw + .1, hw + .45, hh, hh + .025, 0, .07, m4);
    }
    if (opt.wreath) windowWreath(ctx, m4, hh);
    if (opt.bulbs !== false) bulbs.rect(m4, hw + .14, hh + .14, { kind: 5 });
  }
  ctx.windowAt = windowAt;

  // main block, two storeys, five bays
  b.box(M.brick, -6.6, 6.6, 0, EAVE, -8, 0);
  b.box(M.stone, -6.64, 6.64, 0, .22, -8.04, .04);
  b.box(M.trim, -6.8, 6.8, EAVE - .32, EAVE - .1, -8.2, .2);
  b.box(M.trim, -7.0, 7.0, EAVE - .1, EAVE + .1, -8.4, .4);
  b.hipRoof(M.slate, -7.05, 7.05, -8.45, .45, EAVE + .1);

  // front windows: five up, four down beside the door, tall to the beds.
  // After dark the party guests glide past five of them
  const up = 5.3, dn = 2.3;
  // (a wreath on each upstairs window; the Christmas tree, lit, in the
  // front room on the right: party -1, drawn in the glass, materials.js)
  for (const x of [-4.75, -2.7, 0, 2.7, 4.75]) windowAt(mat4(x, up, 0), .48, .72, { shutters: true, glass: G.upper, party: x === -2.7 ? 12.7 : 0, wreath: true });
  for (const x of [-4.75, -2.7, 2.7, 4.75]) windowAt(mat4(x, dn, 0), .52, 1.2, { shutters: true, party: x === -4.75 ? 2.7 : x === 2.7 ? 5.7 : x === 4.75 ? -1 : 0 });
  for (const s of [-1, 1]){
    const ry = s * PI / 2;
    for (const z of [-1.7, -6.3]) windowAt(mat4(s * 6.6, up, z, ry), .48, .72, { glass: G.upper });
    windowAt(mat4(s * 6.6, dn, -1.7, ry), .52, 1.2);
  }

  // the chimney up the outside of the left end wall, corbelled cap, two pots
  b.box(M.brick, -7.35, -6.55, 0, 10.0, -4.62, -3.38);
  b.box(M.brick, -7.45, -6.45, 9.75, 9.95, -4.72, -3.28);
  b.box(M.brick, -7.5, -6.4, 9.95, 10.15, -4.77, -3.23);
  b.box(M.stone, -7.47, -6.43, 10.15, 10.27, -4.74, -3.26);
  b.box(M.snow, -7.4, -6.5, 10.27, 10.32, -4.7, -3.3);
  for (const z of [-4.27, -3.73]) b.lathe(M.terracotta, [[0, 0], [.17, 0], [.17, .08], [.13, .12], [.12, .38], [.15, .42], [.15, .48], [.1, .48]], -6.95, 10.27, z);
  // smoke from the left pot (town.js buildSmoke)
  (ctx.chimneys = ctx.chimneys || []).push(new THREE.Vector3(-6.95, 10.8, -4.27));

  // gabled dormers with white trim and lit six-pane glass, snow on the cheeks
  for (const x of [-2.5, 2.5]){
    b.box(M.slate, x - .74, x + .74, 6.9, 8.95, -3.7, -.92);
    b.box(M.trim, x - .78, x + .78, 7.45, 8.95, -.92, -.84);
    windowAt(mat4(x, 8.2, -.84), .34, .5, { glass: G.dormer, lintel: false, rail: false });
    b.gableRoof(M.slate, x, 1.0, 8.75, 9.75, -3.7, -.62);
    b.gable(M.trim, .92, .92, .08, mat4(x, 8.84, -.72));
    b.box(M.trim, x - .95, x + .95, 8.76, 8.86, -.82, -.62);
    // a crest of snow along the dormer's ridge
    b.rod(M.snow, new THREE.Vector3(x, 9.76, -3.7), new THREE.Vector3(x, 9.76, -.6), .09, .09, 5);
    bulbs.line([new THREE.Vector3(x - 1.0, 8.72, -.58), new THREE.Vector3(x, 9.72, -.58), new THREE.Vector3(x + 1.0, 8.72, -.58)], { sp: .2 });
  }
  // a crest of snow along the main ridge and the hips
  b.rod(M.snow, new THREE.Vector3(-2.85, EAVE + .1 + 4.45 * .8 + .02, -4), new THREE.Vector3(2.85, EAVE + .1 + 4.45 * .8 + .02, -4), .14, .14, 6);

  // single-storey wings at the back half of each end
  for (const s of [-1, 1]){
    const a = s * 6.6, c = s * 9.4;
    b.box(M.brick, Math.min(a, c), Math.max(a, c), 0, WEAVE, -8.4, -4.6);
    b.box(M.trim, Math.min(a, c) - .25, Math.max(a, c) + .25, WEAVE - .16, WEAVE + .1, -8.65, -4.35);
    b.hipRoof(M.slate, s < 0 ? -9.75 : 6.25, s < 0 ? -6.25 : 9.75, -8.75, -4.25, WEAVE + .1);
    windowAt(mat4(s * 8, 1.95, -4.6), .95, .8, { glass: G.tri, party: s < 0 ? 20 : 21 });
    if (s > 0) windowAt(mat4(9.4, 1.95, -6.5, PI / 2), 1.16, .8, { glass: G.tri });
  }

  // the garage beyond the left wing: brick, hipped roof, a white panelled
  // door two thirds up, and a real garage behind it (garageInside), warm
  // and lit at night
  b.box(M.brick, -13.4, -9.6, 0, 2.8, -9.4, -9.25);
  for (const [x0, x1] of [[-13.4, -13.25], [-9.75, -9.6]]) b.box(M.brick, x0, x1, 0, 2.8, -9.25, -4.0);
  for (const [x0, x1] of [[-13.25, -12.6], [-10.4, -9.75]]) b.box(M.brick, x0, x1, 0, 2.8, -4.15, -4.0);
  b.box(M.brick, -12.6, -10.4, 2.2, 2.8, -4.15, -4.0);
  b.box(M.brick, -13.25, -9.75, 2.62, 2.8, -9.25, -4.15);
  b.box(M.trim, -13.55, -9.45, 2.66, 2.88, -9.55, -3.85);
  b.hipRoof(M.slate, -13.65, -9.35, -9.65, -3.75, 2.88);
  // the door, up in its tracks: its bottom sections showing under the header
  const gd = new THREE.PlaneGeometry(2.2, .8); gd.translate(-11.5, 1.8, -3.95);
  const guv = gd.attributes.uv;
  for (let i = 0; i < guv.count; i++) guv.setY(i, guv.getY(i) * .36);
  b.put(M.garage, gd);
  b.box(M.trim, -12.6, -10.4, 1.38, 1.42, -3.97, -3.93);
  garageInside(ctx);
  b.box(M.trim, -12.72, -10.28, 2.2, 2.32, -4.0, -3.92);
  b.box(M.trim, -12.72, -12.6, 0, 2.2, -4.0, -3.92);
  b.box(M.trim, -10.4, -10.28, 0, 2.2, -4.0, -3.92);
  windowAt(mat4(-13.4, 1.5, -6.7, -PI / 2), .45, .5, { glass: G.small, lintel: false });
  // a coach lamp either side of the garage door, on a bracket off the brick
  for (const x of [-13.0, -10.0]){
    b.box(M.iron, x - .03, x + .03, 1.62, 1.86, -4.0, -3.97);
    b.box(M.iron, x - .015, x + .015, 1.79, 1.82, -3.97, -3.86);
    b.lantern({ glass: M.lantern, iron: M.iron }, x, 1.6, 1.82, -3.86, .07);
    bulbs.add(new THREE.Vector3(x, 1.71, -3.8), 880 + x, 2, .8, [1, .74, .5]);
  }

  gutters(ctx);
  const door = porch(ctx);
  beds(ctx);
  // strings along the eaves
  for (let x = -6.75; x <= 6.76; x += .3) bulbs.add(new THREE.Vector3(x, EAVE - .22, .44), 10 + x * 3.1);
  for (const s of [-1, 1]) for (let x = 6.9; x <= 9.56; x += .3) bulbs.add(new THREE.Vector3(s * x, WEAVE - .2, -4.2), 40 + s * x * 2.9);
  for (let x = -13.5; x <= -9.5; x += .3) bulbs.add(new THREE.Vector3(x, 2.66, -3.72), 70 + x * 2.3);
  return { door };
}

// the wreath on the door: a lumpy ring of dark greens with red berries and a
// red bow with two tails at the bottom, in the door's frame (hinge at x 0)
function wreath(M){
  const g = new THREE.Group();
  const ring = new THREE.TorusGeometry(.2, .07, 8, 32);
  const p = ring.attributes.position, n = ring.attributes.normal, col = new Float32Array(p.count * 3);
  const r = rng(31);
  for (let i = 0; i < p.count; i++){
    const a = Math.atan2(p.getY(i), p.getX(i));
    const k = 1 + .22 * Math.sin(a * 13 + 1) * Math.sin(a * 7) + .12 * (r() - .5);
    p.setXYZ(i, p.getX(i) + n.getX(i) * .02 * k, p.getY(i) + n.getY(i) * .02 * k, p.getZ(i) + n.getZ(i) * .03 * k);
    const berry = r() < .06 && n.getZ(i) > .3;
    const v = .7 + .5 * r();
    const c = berry ? [.5, .02, .02] : [.025 * v, .1 * v, .045 * v];
    col.set(c, i * 3);
  }
  ring.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ring.computeVertexNormals();
  const leaf = patch(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const m = new THREE.Mesh(ring, leaf);
  m.position.set(.42, .43, .09);
  g.add(m);
  // the bow: two loops, a knot and two tails
  const bowAt = (geo, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, M.red); o.position.set(.42 + x, .43 + y, .17 + z); o.rotation.z = rz; g.add(o); };
  for (const sx of [-1, 1]){
    const loop = new THREE.TorusGeometry(.055, .018, 5, 12); loop.scale(1.3, .8, .6);
    bowAt(loop, sx * .07, -.2, 0, sx * .25);
    const tail = new THREE.BoxGeometry(.035, .16, .012); tail.translate(0, -.08, 0);
    bowAt(tail, sx * .015, -.21, -.005, sx * .35);
  }
  bowAt(new THREE.SphereGeometry(.03, 8, 6), 0, -.2, .01);
  return g;
}

// inside the garage: plain walls and a ceiling lining the brick (garageIn,
// warm at night), a concrete floor, and what the camera can see under the
// door from up the street, the first couple of metres in: a red bike parked
// side on just inside, cardboard boxes stacked behind on the left, a red
// toolbox and a paint tin on the right, a snow shovel against the boxes.
// main.js hangs the garage's light inside, so it lights all this and spills
// out onto the drive
function garageInside(ctx){
  const { b, bf, M } = ctx;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const x0 = -13.25, x1 = -9.75, z0 = -9.25, z1 = -4.15, top = 2.62;
  b.box(M.garageIn, x0, x1, 0, top, z0, z0 + .02);
  b.box(M.garageIn, x0, x0 + .02, 0, top, z0, z1);
  b.box(M.garageIn, x1 - .02, x1, 0, top, z0, z1);
  b.box(M.garageIn, x0, x1, top - .02, top, z0, z1);
  for (const [a, c] of [[x0, -12.6], [-10.4, x1]]) b.box(M.garageIn, a, c, 0, top, z1 - .02, z1);
  b.box(M.garageIn, -12.6, -10.4, 2.2, top, z1 - .02, z1);
  b.box(M.concrete, x0, x1, 0, .02, z0, -4.0);
  // the bike: side on, its front wheel to the right, just inside the door
  const bz = -4.95, wr = .33, rear = V(-12.05, wr + .02, bz), front = V(-11.0, wr + .02, bz);
  for (const c of [rear, front]){
    const t = new THREE.TorusGeometry(wr, .028, 6, 24); t.translate(c.x, c.y, c.z);
    b.put(M.black, t);
    const rim = new THREE.TorusGeometry(wr - .04, .01, 4, 24); rim.translate(c.x, c.y, c.z);
    bf.put(M.iron, rim);
    for (let k = 0; k < 8; k++){ const a = k * Math.PI / 8; bf.put(M.iron, new THREE.CylinderGeometry(.004, .004, 2 * (wr - .04), 3).rotateZ(a).translate(c.x, c.y, c.z)); }
  }
  const bb = V(-11.62, .32, bz), seat = V(-11.78, .86, bz), head = V(-11.13, .82, bz), headLo = V(-11.1, .68, bz);
  for (const [a, c] of [[rear, bb], [rear, seat], [bb, seat], [bb, headLo], [seat, head], [head, headLo], [headLo, front]]) b.rod(M.red, a, c, .022, .022, 5);
  b.rod(M.iron, seat, V(-11.81, .95, bz), .014, .014, 4);
  b.box(M.black, -11.92, -11.7, .95, .99, bz - .06, bz + .06);
  b.rod(M.iron, head, V(-11.16, .96, bz), .016, .016, 4);
  b.rod(M.iron, V(-11.16, .96, bz - .24), V(-11.16, .96, bz + .24), .014, .014, 4);
  b.rod(M.iron, bb, V(-11.52, .2, bz + .1), .012, .012, 4);
  // cardboard boxes stacked on the left, a shovel against them
  b.box(M.cardboard, -12.5, -11.9, 0, .45, -6.6, -6.0);
  b.box(M.cardboard, -12.45, -11.98, .45, .8, -6.55, -6.1);
  b.box(M.cardboardDk, -12.42, -12.0, .8, 1.06, -6.5, -6.15);
  b.box(M.cardboardDk, -12.5, -11.9, .44, .46, -6.33, -6.27);
  b.rod(M.wood, V(-11.85, .25, -5.95), V(-11.95, 1.15, -6.05), .015, .015, 4);
  b.box(M.iron, -11.98, -11.72, 0, .32, -5.98, -5.92);
  // a red toolbox and a tin of paint on the right
  b.box(M.red, -10.95, -10.5, 0, .24, -6.2, -5.95);
  b.box(M.iron, -10.9, -10.55, .24, .27, -6.1, -6.05);
  b.cyl(M.trim, .1, .1, .2, -10.75, 0, -5.55, 10);
}

function porch(ctx){
  const { b, M, G, bulbs } = ctx;
  // raised porch, five brick steps with stone treads
  b.box(M.brick, -1.7, 1.7, 0, 1.0, 0, 1.7);
  b.box(M.stone, -1.76, 1.76, 1.0, 1.06, 0, 1.76);
  for (let k = 0; k < 5; k++){
    const top = .875 - .175 * k, ze = 2.05 + .3 * k;
    b.box(M.brick, -1.1, 1.1, 0, top - .04, 1.7, ze);
    b.box(M.stone, -1.15, 1.15, top - .04, top + .01, 1.7, ze + .05);
    // snow left at the ends of each tread, outside the rails, swept between
    for (const s of [-1, 1]){
      const w = .16 + .05 * ((k * 7 + (s > 0 ? 3 : 0)) % 3);
      b.box(M.snow, s < 0 ? -1.15 : 1.15 - w, s < 0 ? -1.15 + w : 1.15, top + .01, top + .045, ze - .27, ze + .05);
    }
  }
  // snow drifted into the porch's front corners, and a mat at the door
  for (const s of [-1, 1]) b.box(M.snow, s < 0 ? -1.76 : 1.3, s < 0 ? -1.3 : 1.76, 1.06, 1.1, .9, 1.76);
  b.box(M.terracotta, -.46, .46, 1.06, 1.075, .14, .66);
  b.box(M.wood, -.4, .4, 1.075, 1.08, .2, .6);
  // a planter either side of the foot of the steps: a white box on a
  // plinth with a little lit fir in it
  for (const s of [-1, 1]){
    const x = s * 2.15, z = 3.72;
    b.box(M.stone, x - .3, x + .3, 0, .08, z - .3, z + .3);
    b.box(M.trim, x - .25, x + .25, .08, .62, z - .25, z + .25);
    b.box(M.trim, x - .29, x + .29, .6, .67, z - .29, z + .29);
    b.box(M.snow, x - .24, x + .24, .67, .7, z - .24, z + .24);
    fir(ctx, x, z, 1.15, { seed: 40 + s, lights: 11, y0: .64, segs: 20 });
  }
  // columns in pairs, capitals, the arched barrel roof
  const colP = [[.2, 0], [.2, .1], [.15, .14], [.13, .25], [.11, 2.1], [.13, 2.16], [.17, 2.24], [.17, 2.3], [0, 2.3]];
  for (const s of [-1, 1]) for (const x of [1.12, 1.48]) b.lathe(M.trim, colP, s * x, 1.06, 1.45, 10);
  for (const s of [-1, 1]){
    b.box(M.trim, s < 0 ? -1.68 : .92, s < 0 ? -.92 : 1.68, 3.36, 3.58, 1.2, 1.72);
    b.box(M.trim, s < 0 ? -1.68 : .92, s < 0 ? -.92 : 1.68, 3.36, 3.58, 0, 1.72);
  }
  const archY = 3.58;
  const ring = new THREE.Shape();
  ring.absellipse(0, 0, 1.78, 1.08, 0, PI, false);
  const hole = new THREE.Path(); hole.absellipse(0, 0, 1.36, .8, PI, 0, true);
  ring.lineTo(-1.36, 0); ring.curves.push(...hole.curves);
  const rg = new THREE.ExtrudeGeometry(ring, { depth: .26, bevelEnabled: false, curveSegments: 20 });
  rg.translate(0, archY, 1.5);
  b.put(M.trim, rg);
  const barrel = new THREE.CylinderGeometry(1, 1, 1.82, 24, 1, true, PI / 2, PI);
  barrel.rotateX(PI / 2); barrel.scale(1.84, 1.14, 1); barrel.translate(0, archY, .91);
  b.put(M.snow, barrel);
  // the hall behind the door: warm once the lamps are on
  const hall = new THREE.PlaneGeometry(.84, 2.12); hall.translate(0, 2.12, .015);
  ctx.scene.add(new THREE.Mesh(hall, M.hall));
  // the door hangs on its left edge and swings in
  const dg = new THREE.PlaneGeometry(.84, 2.12); dg.translate(.42, 0, 0);
  const door = new THREE.Mesh(dg, M.door);
  door.position.set(-.42, 2.12, .04);
  door.add(wreath(M));
  ctx.scene.add(door);
  b.box(M.trim, -.97, -.86, 1.06, 3.3, 0, .1); b.box(M.trim, .86, .97, 1.06, 3.3, 0, .1);
  b.box(M.trim, -.5, -.42, 1.06, 3.2, 0, .08); b.box(M.trim, .42, .5, 1.06, 3.2, 0, .08);
  b.box(M.trim, -.97, .97, 3.18, 3.3, 0, .1);
  for (const s of [-1, 1]) ctx.windowAt(mat4(s * .68, 2.12, 0), .17, 1.06, { glass: G.side, th: .4, lintel: false, bulbs: false, rail: false });
  const fg = new THREE.PlaneGeometry(1.84, .92); fg.translate(0, 3.3 + .46, .03);
  fg.setAttribute('aTh', new THREE.BufferAttribute(new Float32Array(fg.attributes.position.count).fill(.4), 1));
  b.put(G.fan, fg);
  b.box(M.iron, -.012, .012, 4.02, 4.6, .89, .91);
  b.lantern({ glass: M.lantern, iron: M.iron }, 0, 3.62, 3.92, .9, .1);
  // black handrails: a rake down the steps that curls outwards at the foot
  for (const s of [-1, 1]){
    const pts = [[1.18, 1.98, 1.72], [1.18, 1.5, 2.45], [1.18, 1.08, 3.15], [1.26, .95, 3.65], [1.5, .92, 3.98], [1.8, .9, 4.06]]
      .map(([x, y, z]) => new THREE.Vector3(s * x, y, z));
    const cv = new THREE.CatmullRomCurve3(pts);
    b.put(M.iron, new THREE.TubeGeometry(cv, 24, .035, 5, false));
    // a line of snow along the top of the rail
    const sv = new THREE.CatmullRomCurve3(pts.map(v => v.clone().add(new THREE.Vector3(0, .042, 0))));
    ctx.bf.put(M.snow, new THREE.TubeGeometry(sv, 20, .028, 4, false));
    b.cyl(M.iron, .045, .04, .95, s * 1.18, 1.06, 1.72, 6);
    b.cyl(M.iron, .05, .04, .92, s * 1.8, 0, 4.06, 6);
    for (let k = 0; k < 7; k++){
      const t = .12 + k * .12, p = cv.getPointAt(t);
      const tread = p.z < 3.25 ? .875 - .175 * Math.max(0, Math.floor((p.z - 1.7) / .3)) : 0;
      b.rod(M.iron, new THREE.Vector3(p.x, tread, p.z), p, .016, .016, 4);
    }
  }
  // the arch of bulbs round the portico
  for (let a = 0; a <= PI + 1e-3; a += .15) bulbs.add(new THREE.Vector3(1.86 * Math.cos(a), archY + 1.16 * Math.sin(a), 1.82), 300 + a * 5.3);
  return door;
}

// curved raised brick beds either side of the steps, a stone cap, snow on
// top, round lit shrubs along the front and tiered topiaries by the door
function beds(ctx){
  const { b, M, shrubs } = ctx;
  for (const s of [-1, 1]){
    const ell = (t, ex = 0) => [s * (4 + (5.6 + ex) * Math.cos(t)), (3.6 + ex) * Math.sin(t)];
    const tmax = Math.acos((1.3 - 4) / 5.6);
    const arc = [], arcIn = [];
    for (let i = 0; i <= 24; i++){ const t = tmax * (1 - i / 24); arc.push(ell(t)); arcIn.push(ell(t, -.28)); }
    arc[0] = [s * 1.3, arc[0][1]]; arcIn[0] = [s * 1.3, arcIn[0][1] - .05];
    const shape = [[s * 1.3, 0], ...arc, [s * 9.6, -.6], [s * 6.6, -.6], [s * 6.6, 0]];
    b.prism(M.brick, shape, 0, .55);
    b.flat(M.snow, shape, .6);
    b.prism(M.stone, [...arc, ...arcIn.slice().reverse()], .55, .09);
    for (let k = 0; k < 6; k++){
      const bc = 2.4 + 1.25 * k, zE = 3.6 * Math.sqrt(Math.max(1 - Math.pow((bc - 4) / 5.6, 2), 0));
      shrubs.push([s * bc, .95, zE - .8, .55, .46, .5]);
    }
    // (the first on each side makes way for the jockeys, the fourth on the
    // left for the sledge propped against the wall (grounds.js); a null
    // keeps its place, as the shrubs' habits go by their index)
    for (let k = 0; k < 8; k++){
      const sc = 2.6 + .9 * k, zS = 3.95 * Math.sqrt(Math.max(1 - Math.pow((sc - 4) / 6.15, 2), 0));
      shrubs.push(k === 0 || (k === 3 && s < 0) ? null : [s * sc, .26, zS + .1, .3, .24, .25]);
    }
    for (const x of [1.95, 3.65]) topiary(ctx, s * x, .6, .95);
  }
}
function topiary(ctx, x, y, z){
  const { b, M } = ctx;
  b.lathe(M.stone, [[0, 0], [.24, 0], [.26, .06], [.18, .1], [.24, .32], [.28, .36], [.26, .4], [0, .4]], x, y, z);
  b.cyl(M.stem, .04, .03, 2.2, x, y + .3, z, 5);
  const prof = [];
  const balls = [[.78, .36], [1.42, .27], [1.92, .19]];
  for (const [cy, r] of balls) for (let i = 0; i <= 8; i++){ const a = -PI / 2 + PI * i / 8; prof.push([Math.max(.035, r * Math.cos(a)), cy + r * Math.sin(a)]); }
  const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), 12);
  g.translate(x, y, z);
  snowyColours(g, [.03, .1, .05], SNOW);
  b.put(M.foliage, g);
  for (const [cy, r] of balls) ctx.sparkle(new THREE.Vector3(x, y + cy, z), r, 7);
}

// white half-round gutters along every eave with a line of snow lying in
// them, downpipes at the front corners, and icicles hanging off the front
// eaves (the main block, the wings and the garage)
function gutters(ctx){
  const { b, M } = ctx;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const run = (x0, x1, y, z0, z1) => {
    b.box(M.trim, x0, x1, y - .04, y + .1, z0, z1);
    b.box(M.snow, x0 - .01, x1 + .01, y + .1, y + .15, z0 - .02, z1 + .02);
  };
  // the main block: the front, and both ends (the left one either side of
  // the chimney)
  run(-7.0, 7.0, EAVE, .4, .56);
  run(7.0, 7.16, EAVE, -8.56, .56);
  run(-7.16, -7.0, EAVE, -8.56, -4.8);
  run(-7.16, -7.0, EAVE, -3.2, .56);
  for (const s of [-1, 1]){
    run(s < 0 ? -9.75 : 6.25, s < 0 ? -6.25 : 9.75, WEAVE, -4.3, -4.16);
    // downpipes down the front corners: a swan neck from the gutter back to
    // the wall, straight down, a shoe at the foot
    const x = s * 6.84;
    b.rod(M.trim, V(x, EAVE, .48), V(x, EAVE - .4, .14), .045, .045, 6);
    b.cyl(M.trim, .045, .045, EAVE - .4 - .5, x, .5, .14, 6);
    b.box(M.trim, x - .07, x + .07, EAVE - 1.6, EAVE - 1.52, .06, .2);
    b.box(M.trim, x - .07, x + .07, 2.2, 2.28, .06, .2);
  }
  run(-13.65, -9.35, 2.88, -3.82, -3.68);
  // icicles: longest along the main front, short on the wings and garage
  icicles(ctx, V(-6.95, EAVE - .04, .49), V(-6.95 + 13.9, EAVE - .04, .49), { seed: 3, max: .55, skip: [-6.84, 6.84] });
  for (const s of [-1, 1]) icicles(ctx, V(s < 0 ? -9.7 : 6.3, WEAVE - .04, -4.22), V(s < 0 ? -6.3 : 9.7, WEAVE - .04, -4.22), { seed: 5 + s, max: .35 });
  icicles(ctx, V(-13.6, 2.84, -3.74), V(-9.4, 2.84, -3.74), { seed: 9, max: .3 });
  // the strings' light caught in the ice after dark, a cold glint by moon
  // (and by day the pale sky in them, so they stand off the white gutters)
  if (M.ice && ctx.onLight) ctx.onLight.push(k => M.ice.emissive.setRGB(.55 * k.lOn + .03 * k.K2 + .06 * k.ac[0], .38 * k.lOn + .04 * k.K2 + .09 * k.ac[1], .22 * k.lOn + .08 * k.K2 + .16 * k.ac[2]));
}

// icicles hanging from an eave, a to c along the gutter's underside: open
// five-sided cones in pale ice (vertex colours, clearer at the tip), in
// clumps and gaps along the run; a few catch the strings and glint at night
// (sparkle bulbs, kind 1). Not shadowed (the bf builder): too fine to read
export function icicles(ctx, a, c, { sp = .1, max = .5, seed = 1, glints = .16, skip = [] } = {}){
  const { bf, M, bulbs } = ctx;
  const ice = M.ice || M.foliage;
  const r = rng(seed * 17 + 3), L = a.distanceTo(c), n = Math.floor(L / sp);
  const top = [.36, .46, .62], tip = [.9, .95, 1];
  for (let i = 0; i <= n; i++){
    const t = Math.min(1, Math.max(0, (i + (r() - .5) * .6) / n));
    const p = a.clone().lerp(c, t);
    if (skip.some(x => Math.abs(p.x - x) < .12)) continue;
    const clump = .5 + .5 * Math.sin(t * L * 1.3 + seed) * Math.sin(t * L * .41 + seed * 2.3);
    if (r() > .35 + .6 * clump) continue;
    const len = (.05 + Math.pow(r(), 2) * max) * (.35 + .65 * clump);
    const g = new THREE.ConeGeometry(.028 + len * .11, len, 6, 2, true);
    g.rotateX(PI);
    g.translate(p.x + (r() - .5) * .02, p.y - len / 2, p.z);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++){
      const h = (p.y - pos.getY(k)) / len;
      for (let j = 0; j < 3; j++) col[k * 3 + j] = top[j] + (tip[j] - top[j]) * h;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    bf.put(ice, g);
    if (len > .18 && r() < glints * 3) bulbs.add(new THREE.Vector3(p.x, p.y - len * .75, p.z + .03), 640 + seed * 13 + i * 1.7, 1, .09, [.8, .9, 1]);
  }
}

// a small wreath with a red bow on an upstairs window, hung on the upper
// sash (local frame of the window: x along, y up, z out)
function windowWreath(ctx, m4, hh){
  const { bf, M } = ctx;
  const ring = new THREE.TorusGeometry(.17, .055, 6, 16);
  const p = ring.attributes.position, n = ring.attributes.normal, col = new Float32Array(p.count * 3);
  const r = rng(53 + Math.round(m4.elements[12] * 10));
  for (let i = 0; i < p.count; i++){
    const k = 1 + .3 * (r() - .5);
    p.setXYZ(i, p.getX(i) + n.getX(i) * .015 * k, p.getY(i) + n.getY(i) * .015 * k, p.getZ(i) + n.getZ(i) * .02 * k);
    const berry = r() < .07 && n.getZ(i) > .3, v = .7 + .5 * r();
    col.set(berry ? [.5, .02, .02] : [.025 * v, .1 * v, .045 * v], i * 3);
  }
  ring.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ring.computeVertexNormals();
  const y = hh * .42;
  ring.translate(0, y, .12);
  bf.put(M.foliage, ring, m4);
  // the bow: two loops and two tails at the bottom of the ring
  for (const sx of [-1, 1]){
    const loop = new THREE.BoxGeometry(.08, .05, .03); loop.rotateZ(sx * .35); loop.translate(sx * .05, y - .17, .19);
    bf.put(M.red, loop, m4);
    const tail = new THREE.BoxGeometry(.03, .14, .01); tail.translate(0, -.07, 0); tail.rotateZ(sx * .3); tail.translate(sx * .015, y - .18, .19);
    bf.put(M.red, tail, m4);
  }
}
