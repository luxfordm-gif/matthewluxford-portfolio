// The red double-decker, after Matthew's London Christmas character sheet (29
// Nov 2026): a Routemaster-style open-platform bus. Two decks of windows with
// rounded corners; a cream band between the decks; the upper deck rounded in
// plan and domed at the roof, overhanging the lower deck's front, where the
// half cab sits on the right (offside, -x) beside the engine bonnet and its
// grille, the nearside wing on the left with the bulkhead window above it;
// chrome-ringed headlamps and a chrome bumper; the destination blind above
// the windscreen as a plain lit panel (no route number, no lettering); the
// open platform at the back on the nearside (+x) with its pole and the
// stairs going up; dual wheels at the back. Window glass is lit warm from
// inside after dark, a few seated passengers and the driver show as dark
// silhouettes in it. Snow on the roof and the bonnet. ~8.4 long, 2.45 wide,
// 4.4 tall. Faces +z, origin on the ground at its middle.
//
// update({ lights, wheels })
//   lights: 0..1, headlamps, tail lamps, the blind and the saloon lights
//           (and their halos)
//   wheels: distance travelled; the wheels turn by it
// object.userData.lamps: headlamp, tail lamp and blind positions, bus space.
import * as THREE from 'three';
import { Builder, mat, lampMat, boxX, cylG, rodG, sideExtrude, arcPts, wheel, glowPoints, V, lerp } from '../../lights-on/cast/common.js';
import { rng } from '../../kit/tex.js';

const PI = Math.PI;
const W = 2.45, HW = W / 2;
const WR = .5, AR = .6, WF = 2.85, WB = -2.2;
const SILL = .45, SKIRT = 1.2;
const ZR = -4.2, ZS = 3.1, ZU = 3.85, ZF = 4.08;  // rear, saloon front, upper deck front, nose
const PLX = .2, PLZ = -3.15;                       // the platform: x > PLX, z < PLZ
const DECK = 2.4, BAND = 2.56, WALL = 3.72, ROOF = 4.38;
const RB = .6, RF = .4;                            // plan corner radii, rear and front
const SNOW = [.84, .87, .93];

// a rounded rectangle in plan, [x, z] counter-clockwise from the front right
function rrPts(hw, zb, zf, rb, rf, n = 4){
  const out = [];
  const corner = (cx, cz, r, a0) => { for (let i = 0; i <= n; i++){ const a = a0 + i / n * PI / 2; out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } };
  corner(hw - rf, zf - rf, rf, 0);
  corner(-hw + rf, zf - rf, rf, PI / 2);
  corner(-hw + rb, zb + rb, rb, PI);
  corner(hw - rb, zb + rb, rb, 1.5 * PI);
  return out;
}
const area = pts => { let a = 0; for (let i = 0; i < pts.length; i++){ const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length]; a += x0 * z1 - x1 * z0; } return a / 2; };
// walls lofted up through rings of plan outlines (the same count of points
// each), smooth or faceted; optional flat caps top and bottom
function loftY(rings, { smooth = true, top = false, bottom = false } = {}){
  const rs = rings.map(({ y, pts }) => ({ y, pts: area(pts) < 0 ? pts.slice().reverse() : pts }));
  const n = rs[0].pts.length, pos = [], idx = [];
  for (const { y, pts } of rs) for (const [x, z] of pts) pos.push(x, y, z);
  for (let i = 0; i < rs.length - 1; i++) for (let j = 0; j < n; j++){
    const a = i * n + j, c = i * n + (j + 1) % n, b = a + n, d = c + n;
    idx.push(a, b, c, c, b, d);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  if (!smooth) g = g.toNonIndexed();
  g.computeVertexNormals();
  const out = [g];
  const cap = (ring, up) => {
    const c = new THREE.ShapeGeometry(new THREE.Shape(ring.pts.map(([x, z]) => new THREE.Vector2(x, up ? -z : z))));
    c.rotateX(up ? -PI / 2 : PI / 2); c.translate(0, ring.y, 0);
    return c;
  };
  if (top) out.push(cap(rs[rs.length - 1], true));
  if (bottom) out.push(cap(rs[0], false));
  return out;
}
// a flat rounded rectangle (w × h, corner r) facing +z, centred
function rrFlat(w, h, r, seg = 2){
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  r = Math.min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ShapeGeometry(s, seg);
}
// a seated figure's head and shoulders, base at y 0, facing +z
function sitter(seed){
  const r = rng(seed);
  const head = new THREE.CircleGeometry(.085 + .015 * r(), 9); head.translate((r() - .5) * .04, .27 + .03 * r(), 0);
  const body = rrFlat(.34 + .08 * r(), .22, .09); body.translate(0, .1, 0);
  const g = [head, body];
  if (r() < .4){ const hat = rrFlat(.16, .06, .03); hat.translate(0, .36, 0); g.push(hat); }
  return g;
}
// put a flat piece on a face: 'x+' 'x-' 'z+' 'z-', at the face's plane
// coordinate `at`, centred on (u, v) (u is z on the x faces, x on the z faces)
function onFace(g, face, at, u, v){
  if (face === 'x+'){ g.rotateY(PI / 2); g.translate(at, v, u); }
  else if (face === 'x-'){ g.rotateY(-PI / 2); g.translate(at, v, u); }
  else if (face === 'z+') g.translate(u, v, at);
  else { g.rotateY(PI); g.translate(u, v, at); }
  return g;
}

export function createBus(){
  const root = new THREE.Group();
  root.name = 'bus';
  const B = new Builder();
  const red = mat('busRed', [.36, .014, .013]);
  const redDk = mat('busRedDk', [.12, .006, .006]);
  const cream = mat('busCream', [.74, .64, .42]);
  const black = mat('busBlack', [.015, .015, .016]);
  const rubber = mat('busRubber', [.03, .028, .026]);
  const chrome = mat('busChrome', [.64, .65, .68]);
  const floor = mat('busFloor', [.16, .15, .14]);
  const hub = mat('busHub', [.34, .013, .012]);
  const amber = mat('busAmber', [.8, .35, .04]);
  const people = mat('busPeople', [.02, .015, .012]);
  const snow = mat('busSnow', SNOW);
  const glass = lampMat([.028, .03, .034], [1, .62, .27].map(v => v * 1.15));
  const blind = lampMat([.62, .6, .52], [1, .93, .75].map(v => v * .9));
  const head = lampMat([.85, .82, .72], [1, .9, .7].map(v => v * 2.6));
  const tail = lampMat([.35, .02, .02], [1, .08, .04].map(v => v * 1.6));

  // ------------------------------------------------------------ the upper deck
  // the cream band between the decks, then the red upper deck rounding into
  // the dome of the roof; its underside closes the overhang
  const plan = (inset, y) => ({ y, pts: rrPts(HW - inset, ZR + inset, ZU - inset, Math.max(RB - inset * .4, .1), Math.max(RF - inset * .4, .1)) });
  const bandOut = (y) => ({ y, pts: rrPts(HW + .012, ZR - .012, ZU + .012, RB + .012, RF + .012) });
  for (const g of loftY([bandOut(DECK), bandOut(BAND)])) B.add(root, cream, g);
  for (const g of loftY([plan(0, DECK - .001), plan(0, DECK)], { bottom: true })) B.add(root, red, g);
  for (const g of loftY([plan(0, BAND), plan(0, WALL - .1), plan(0, WALL), plan(.04, 3.9), plan(.11, 4.07), plan(.21, 4.2), plan(.36, 4.3), plan(.52, 4.36), plan(.68, ROOF)], { top: true })) B.add(root, red, g);

  // ------------------------------------------------------------ the lower deck
  // the saloon from the arches up to the deck: an L in plan, the platform cut
  // out of its back nearside corner, the offside back corner rounded
  {
    const pts = [[HW, ZS], [-HW, ZS]];
    for (let i = 0; i <= 4; i++){ const a = PI + i / 4 * PI / 2; pts.push([-HW + RB + RB * Math.cos(a), ZR + RB + RB * Math.sin(a)]); }
    pts.push([PLX, ZR], [PLX, PLZ], [HW, PLZ]);
    for (const g of loftY([{ y: SKIRT - .05, pts }, { y: DECK, pts }], { smooth: false })) B.add(root, red, g);
  }
  // the skirts below, the arches cut: nearside from the platform, offside
  // from the round corner, both to the front block
  const a0 = Math.asin((SILL - WR) / AR);
  for (const s of [1, -1]){
    const z0 = s > 0 ? PLZ : ZR + RB, z1 = 2.1;
    const g = sideExtrude([[z0, SILL], [z0, SKIRT], [z1, SKIRT], [z1, SILL], ...arcPts(WB, WR, AR, a0, PI - a0, 10)], .06);
    g.translate(s * (HW - .03), 0, 0);
    B.add(root, red, g);
  }
  {
    const g = new THREE.CylinderGeometry(RB, RB, SKIRT - SILL, 6, 1, true, PI, PI / 2);
    g.translate(-HW + RB, (SILL + SKIRT) / 2, ZR + RB);
    B.add(root, red, g);
    B.add(root, red, boxX(-HW + RB, PLX, SILL, SKIRT, ZR, ZR + .06));
    // the platform's walls below the saloon: the stair side and the bulkhead
    B.add(root, red, boxX(PLX - .06, PLX, SILL, SKIRT, ZR, PLZ));
    B.add(root, red, boxX(PLX, HW, SILL, SKIRT, PLZ, PLZ + .06));
  }
  // the underbody, dark between the wheels
  B.add(root, black, boxX(-HW + .5, HW - .5, .36, SKIRT, PLZ + .05, 2.2));
  B.add(root, black, boxX(-HW + .03, HW - .03, WR + AR, WR + AR + .06, PLZ + .02, 2.2));
  B.add(root, black, boxX(-HW + .2, PLX - .05, .36, SKIRT, ZR + .1, PLZ + .1));
  // a fine dark line along the skirt's foot
  for (const s of [1, -1]) B.add(root, redDk, boxX(Math.min(s * HW, s * (HW + .012)), Math.max(s * HW, s * (HW + .012)), SILL, SILL + .05, s > 0 ? PLZ : ZR + RB, ZS));

  // ------------------------------------------------------------ the front
  // the front block, full width: the nearside wing, the bonnet and the cab's
  // foot, rounded at the nose, the front arch cut
  {
    const bev = .06, b0 = Math.asin((SILL + bev - WR) / (AR + bev));
    const g = sideExtrude([
      [2.1, SILL + bev], [2.1, 1.3 - bev], [3.8, 1.3 - bev], [3.95, 1.22], [ZF - bev, 1.1], [ZF - bev, .62], [3.98, SILL + bev],
      ...arcPts(WF, WR, AR + bev, b0, PI - b0, 10),
    ], W - .02, bev, 2);
    B.add(root, red, g);
  }
  // the half cab on the offside, up to the deck
  B.add(root, red, sideExtrude([[ZS + .04, 1.28], [ZS + .04, DECK - .04], [3.92, DECK - .04], [3.92, 1.28]], HW - .3, .04).translate(-(HW + .3) / 2 - .005, 0, 0));
  // the grille: chrome surround, black behind vertical bars; the headlamps in
  // chrome rings at the corners, amber lamps under them; the bumper
  const NZ = ZF + .005, GX = .12;
  B.add(root, black, boxX(GX - .34, GX + .34, .64, 1.2, NZ - .02, NZ + .01));
  B.add(root, chrome, boxX(GX - .38, GX + .38, 1.18, 1.24, NZ - .02, NZ + .04));
  B.add(root, chrome, boxX(GX - .38, GX + .38, .6, .66, NZ - .02, NZ + .04));
  for (const s of [1, -1]) B.add(root, chrome, boxX(GX + s * .34 - .04, GX + s * .34 + .04, .6, 1.24, NZ - .02, NZ + .04));
  for (let k = -6; k <= 6; k++) B.add(root, chrome, boxX(GX + k * .05 - .01, GX + k * .05 + .01, .66, 1.18, NZ, NZ + .025));
  B.add(root, chrome, boxX(GX - .06, GX + .06, 1.24, 1.3, NZ - .04, NZ + .02));
  const HX = .87, HY = .95;
  for (const s of [1, -1]){
    const ring = cylG(.15, .16, .08, 14); ring.rotateX(PI / 2); ring.translate(s * HX, HY, NZ + .03);
    B.add(root, chrome, ring);
    const lens = cylG(.122, .122, .04, 14); lens.rotateX(PI / 2); lens.translate(s * HX, HY, NZ + .06);
    B.add(root, head, lens);
    const ind = cylG(.05, .05, .04, 10); ind.rotateX(PI / 2); ind.translate(s * HX, .72, NZ + .01);
    B.add(root, amber, ind);
  }
  B.add(root, chrome, boxX(-HW - .01, HW + .01, .44, .57, NZ + .02, NZ + .12));
  for (const s of [1, -1]) B.add(root, chrome, boxX(Math.min(s * (HW - .04), s * (HW + .01)), Math.max(s * (HW - .04), s * (HW + .01)), .44, .57, 3.75, NZ + .12));
  B.add(root, black, boxX(GX - .26, GX + .26, .46, .55, NZ + .12, NZ + .135));
  // the mirrors on stalks, cab side and nearside
  for (const [x, z, s] of [[-HW, 3.9, -1], [HW, ZS + .05, 1]]){
    B.add(root, black, rodG(V(x, 2.05, z), V(x + s * .28, 1.98, z + .3), .018, 4));
    B.add(root, black, boxX(x + s * .28 - .05, x + s * .28 + .05, 1.82, 2.08, z + .26, z + .32));
  }

  // ------------------------------------------------------------ the glass
  // every pane a rounded rectangle on a rubber surround a touch bigger; the
  // glass lights warm after dark
  const pane = (face, at, u, v, w, h, r = .1) => {
    const o = face[1] === '+' ? 1 : -1;
    B.add(root, rubber, onFace(rrFlat(w + .07, h + .07, r + .03), face, at + o * .006, u, v));
    B.add(root, glass, onFace(rrFlat(w, h, r), face, at + o * .012, u, v));
  };
  const LW0 = 1.48, LW1 = 2.18, UW0 = 2.98, UW1 = 3.6;
  const bays = (z0, z1, n, gap = .14) => { const w = (z1 - z0 - gap * (n - 1)) / n; return Array.from({ length: n }, (_, i) => [z0 + w / 2 + i * (w + gap), w]); };
  const lowerN = bays(-3.0, 3.0, 5), lowerO = bays(-3.48, 3.0, 5), upper = bays(-3.5, 3.38, 6);
  for (const [z, w] of lowerN) pane('x+', HW, z, (LW0 + LW1) / 2, w, LW1 - LW0);
  for (const [z, w] of lowerO) pane('x-', -HW, z, (LW0 + LW1) / 2, w, LW1 - LW0);
  for (const s of [1, -1]) for (const [z, w] of upper) pane(s > 0 ? 'x+' : 'x-', s * HW, z, (UW0 + UW1) / 2, w, UW1 - UW0);
  // the upper deck's front pair and its back window; the stair window low
  // at the back; the bulkhead window over the wing; the cab's screen and its
  // side window
  for (const s of [1, -1]) pane('z+', ZU, s * .42, (UW0 + UW1) / 2, .74, UW1 - UW0);
  pane('z-', ZR, 0, 3.27, 1.0, .52);
  pane('z-', ZR, -.22, 1.82, .6, .6);
  pane('z+', ZS, .44, (LW0 + LW1) / 2, 1.2, LW1 - LW0);
  pane('z+', 3.96, -(HW + .3) / 2, 1.84, .78, .78, .08);
  pane('x-', -HW, 3.52, 1.84, .62, .78, .08);
  // the destination blind above the cab, under the upper deck's front windows
  B.add(root, black, onFace(rrFlat(1.5, .32, .05), 'z+', ZU + .006, -.1, 2.74));
  B.add(root, blind, onFace(rrFlat(1.4, .24, .03), 'z+', ZU + .012, -.1, 2.74));
  // the platform: a ribbed floor, the doorway into the saloon lit, the stairs
  // going up the inner wall, the pole at the corner
  B.add(root, floor, boxX(PLX, HW, .3, .56, ZR, PLZ));
  for (let k = 0; k < 6; k++){ const z = ZR + .1 + k * .17; B.add(root, black, boxX(PLX + .05, HW - .05, .56, .575, z, z + .04)); }
  B.add(root, chrome, boxX(PLX, HW, .54, .58, ZR - .02, ZR + .04));
  B.add(root, glass, onFace(rrFlat(.62, 1.62, .06), 'z-', PLZ - .006, .72, 1.4));
  B.add(root, glass, onFace(rrFlat(.92, 1.62, .06), 'x+', PLX + .006, -3.7, 1.45));
  for (let k = 0; k < 6; k++){
    const z = -3.3 - k * .14, y = .75 + k * .26;
    B.add(root, black, boxX(PLX, PLX + .03, y, y + .05, z - .12, z));
  }
  B.add(root, chrome, tubeLike(V(HW - .1, .58, ZR + .08), V(HW - .1, DECK, ZR + .08), .03));
  B.add(root, chrome, tubeLike(V(PLX + .1, 1.0, PLZ - .05), V(PLX + .1, 2.2, PLZ - .05), .02));

  // ------------------------------------------------------------ the people
  // a few seated passengers, the driver in the cab
  const sit = (face, at, u, v0, seed) => { for (const g of sitter(seed)) B.add(root, people, onFace(g, face, at + (face[1] === '+' ? .016 : -.016), u, v0)); };
  [[1, 0, -.25], [3, 1, .2], [4, 2, -.1]].forEach(([i, k, d]) => sit('x+', HW, lowerN[i][0] + d, LW0 + .02, 11 + k));
  [[0, 3, .2], [2, 4, -.2]].forEach(([i, k, d]) => sit('x-', -HW, lowerO[i][0] + d, LW0 + .02, 11 + k));
  [[1, 5, .15], [4, 6, -.2]].forEach(([i, k, d]) => sit('x+', HW, upper[i][0] + d, UW0 + .02, 11 + k));
  [[2, 7, 0], [5, 8, .2]].forEach(([i, k, d]) => sit('x-', -HW, upper[i][0] + d, UW0 + .02, 11 + k));
  sit('z+', ZU, .45, UW0 + .02, 20);
  sit('z+', 3.96, -(HW + .3) / 2 - .05, 1.47, 21);

  // ------------------------------------------------------------ the back
  // tail lamps low on the offside corner and the platform's valance
  B.add(root, tail, boxX(-.98, -.78, .72, .9, ZR - .02, ZR + .01));
  B.add(root, tail, boxX(.8, 1.0, .36, .5, ZR - .02, ZR + .01));
  B.add(root, amber, boxX(-.98, -.78, .92, 1.0, ZR - .02, ZR + .01));

  // ------------------------------------------------------------ the snow
  const r0 = rng(57);
  {
    // a cap of snow over the flat of the roof, and lumps round the dome
    const ring = plan(.6, ROOF + .02).pts;
    const sh = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelThickness: .03, bevelSize: .1, bevelSegments: 1, curveSegments: 2 });
    g.rotateX(-PI / 2); g.translate(0, ROOF - .03, 0);
    B.add(root, snow, g);
    const rim = plan(.44, 0).pts;
    for (let k = 0; k < rim.length; k += 1){
      const [x, z] = rim[k];
      const g2 = new THREE.SphereGeometry(.16 + .06 * r0(), 6, 3, 0, 2 * PI, 0, PI / 2); g2.scale(1.4, .4, 1.4);
      g2.translate(x * .97, 4.31, z * .985 + (z > 0 ? -.02 : .02));
      B.add(root, snow, g2);
    }
    for (let k = 0; k < 14; k++){
      const s = k % 2 ? 1 : -1, z = lerp(-3.3, 3.1, Math.floor(k / 2) / 6);
      const g2 = new THREE.SphereGeometry(.2 + .06 * r0(), 6, 3, 0, 2 * PI, 0, PI / 2); g2.scale(1.1, .35, 2.2);
      g2.translate(s * (HW - .5), 4.3, z);
      B.add(root, snow, g2);
    }
  }
  // on the bonnet and the wing, and along the bumper
  for (let k = 0; k < 7; k++){
    const g = new THREE.SphereGeometry(.15 + .05 * r0(), 6, 3, 0, 2 * PI, 0, PI / 2); g.scale(1.4, .4, 1.3);
    g.translate(lerp(-.25, HW - .2, k / 6), 1.29, lerp(3.4, 3.85, r0()));
    B.add(root, snow, g);
  }
  B.add(root, snow, boxX(-HW + .1, HW - .1, .57, .59, NZ + .04, NZ + .1));

  const wheels = [];
  for (const [z, w, x] of [[WF, .28, HW - .2], [WB, .42, HW - .26]]) for (const s of [1, -1]){
    const g = wheel(B, black, hub, WR, w, s, .32);
    g.position.set(s * x, WR, z);
    root.add(g);
    wheels.push(g);
  }
  const tris = B.finish();

  const lamps = {
    head: [V(HX, HY, NZ + .2), V(-HX, HY, NZ + .2)],
    tail: [V(-.88, .81, ZR - .12), V(.9, .43, ZR - .12)],
    blind: V(-.1, 2.74, ZU + .1),
    aim: V(0, -.6, 12),
  };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .8, [1, .9, .7].map(v => v * 1.6)]),
    ...lamps.tail.map(p => [p, .45, [1, .08, .04].map(v => v * .8)]),
    [lamps.blind, 1.4, [1, .93, .75].map(v => v * .3)],
  ]);
  root.add(glow);
  root.userData = { tris, lamps, glow, size: { length: ZF + .14 - ZR, width: W, height: ROOF + .06 } };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    blind.emissive.copy(blind.userData.emissiveBase).multiplyScalar(.15 + .85 * L);
    glass.emissive.copy(glass.userData.emissiveBase).multiplyScalar(L);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}

// a plain upright rod (open tube with end caps)
function tubeLike(a, b, r){ return rodG(a, b, r, 6); }
