// The Mini bringing the tree home, after Matthew's reference sheet (29 Nov
// 2026): a classic Mini in dark green with a cream roof, a chrome grille of
// thin bars, round headlamps in pods on the wings, two spotlights on the
// front bumper, chrome bumpers with overriders, upright tail lamps, chrome
// hubcaps, a mirror on each door, and snow on the bonnet, the arches and the
// bumpers. A roof rack carries a bushy fir, snow on its top, tied down with
// three ropes and a red bow at the front. Plates blank, no badges (no
// lettering anywhere on the site). ~3.05 long, 1.41 wide, ~2.05 to the top
// of the tree. Faces +z, origin on the ground at its middle.
//
// update({ lights, wheels })
//   lights: 0..1, headlamps, spotlights and tail lamps (and their halos)
//   wheels: distance travelled; the wheels turn by it
import * as THREE from 'three';
import { Builder, mat, lampMat, boxX, cylG, rodG, sideExtrude, arcPts, wheel, glowPoints, V, lerp } from '../../lights-on/cast/common.js';
import { snowyColours } from '../../kit/geo.js';
import { rng } from '../../kit/tex.js';

const PI = Math.PI;
const W = 1.41, HW = W / 2;
const WR = .27, WF = 1.0, WB = -1.0;
const WAIST = .82, ROOF = 1.27;
const FZ = 1.53, RZ = -1.53;
// the glasshouse leans in only a little: a Mini's sides are near upright
const half = y => (HW - .05) * lerp(1, .9, Math.max(0, Math.min(1, (y - WAIST) / (ROOF - WAIST))));
const SNOW = [.84, .87, .93];

export function createMini(){
  const root = new THREE.Group();
  root.name = 'mini';
  const B = new Builder();
  const green = mat('miniGreen', [.01, .045, .024]);
  const seam = mat('miniSeam', [.004, .016, .009]);
  const cream = mat('miniCream', [.74, .7, .58]);
  const glass = mat('miniGlass', [.03, .035, .04]);
  const black = mat('miniBlack', [.015, .015, .016]);
  const chrome = mat('miniChrome', [.62, .64, .67]);
  const rack = mat('miniRack', [.08, .08, .085]);
  const plateB = mat('miniPlateBlack', [.02, .02, .02]);
  const plateY = mat('miniPlateYellow', [.75, .5, .05]);
  const amber = mat('miniAmber', [.8, .35, .04]);
  const rope = mat('miniRope', [.36, .22, .1]);
  const red = mat('miniRibbon', [.62, .03, .03]);
  const trunk = mat('miniTrunk', [.2, .12, .07]);
  const snow = mat('miniSnow', SNOW);
  const head = lampMat([.85, .82, .72], [1, .9, .7].map(v => v * 2.6));
  const spot = lampMat([.85, .82, .72], [1, .88, .66].map(v => v * 2.2));
  const tail = lampMat([.35, .02, .02], [1, .08, .04].map(v => v * 1.6));

  // the body: a boxy side profile with round corners, the arches cut,
  // extruded across with a chamfer so the edges catch the light
  // (the chamfer grows the outline by BV all round, so the profile sits
  // BV inside the body's real faces: FZ, RZ, WAIST, the sills at .2)
  const BV = .07;
  const prof = [
    [-1.4, .27], [-1.45, .33], [RZ + BV, .44], [RZ + BV, .68], [-1.43, .72], [-1.36, WAIST - BV],
    [.7, WAIST - BV + .01], [1.12, .72], [1.36, .685], [1.43, .64], [FZ - BV, .56], [FZ - BV, .34], [1.42, .27],
    ...arcPts(WF, .25, .32 + BV, 0, PI, 9), [.61, .27], [-.61, .27],
    ...arcPts(WB, .25, .32 + BV, 0, PI, 9), [-1.39, .27],
  ];
  B.add(root, green, sideExtrude(prof, W, BV));
  // the glasshouse in glass, near upright
  {
    const gh = sideExtrude([[-1.43, WAIST - .02], [.7, WAIST - .01], [.42, ROOF], [-1.28, ROOF]], W - .12);
    const p = gh.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, Math.sign(p.getX(i)) * half(p.getY(i)));
    gh.computeVertexNormals();
    B.add(root, glass, gh);
  }
  // the cream roof, its gutter overhanging a touch
  B.add(root, cream, sideExtrude([[-1.33, ROOF - .02], [.48, ROOF - .02], [.43, ROOF + .07], [-1.29, ROOF + .08]], half(ROOF) * 2 + .08, .035));
  // pillars in the body colour, and the seams
  for (const s of [1, -1]){
    const x = y => s * (half(y) + .012);
    B.add(root, green, rodG(V(x(WAIST), WAIST, .68), V(x(ROOF), ROOF, .42), .045, 5));
    B.add(root, green, rodG(V(x(WAIST), WAIST, -.3), V(x(ROOF), ROOF, -.3), .05, 5));
    B.add(root, green, rodG(V(x(WAIST), WAIST, -1.42), V(x(ROOF), ROOF, -1.27), .06, 5));
    B.add(root, green, rodG(V(x(WAIST + .02), WAIST + .02, -1.42), V(x(WAIST + .02), WAIST + .02, .69), .03, 5));
    const side = (z0, z1, y0, y1, m, d = .012) => B.add(root, m, boxX(Math.min(s * HW, s * (HW + d)), Math.max(s * HW, s * (HW + d)), y0, y1, z0, z1));
    // door shut lines, the sill seam, the handle and the mirror
    side(.66, .68, .24, WAIST - .02, seam);
    side(-.32, -.3, .24, WAIST - .02, seam);
    side(-1.3, 1.3, .22, .24, seam);
    side(-.24, -.1, .7, .73, chrome, .03);
    B.add(root, chrome, rodG(V(s * HW, .86, .6), V(s * (HW + .1), .9, .6), .015, 4));
    B.add(root, chrome, boxX(Math.min(s * (HW + .07), s * (HW + .14)), Math.max(s * (HW + .07), s * (HW + .14)), .86, .96, .56, .64));
  }

  // the nose: a grille of thin chrome bars in a chrome surround, the
  // headlamps in pods on the wings, little amber lamps under them, two
  // spotlights on the bumper, the bumper with overriders and a blank plate
  B.add(root, black, boxX(-.36, .36, .36, .6, FZ - .02, FZ + .02));
  for (let k = 0; k < 5; k++){ const y = .39 + k * .048; B.add(root, chrome, boxX(-.35, .35, y, y + .02, FZ + .01, FZ + .035)); }
  B.add(root, chrome, boxX(-.39, .39, .6, .63, FZ, FZ + .04));
  B.add(root, chrome, boxX(-.39, .39, .33, .36, FZ, FZ + .04));
  for (const s of [1, -1]){
    B.add(root, chrome, boxX(Math.min(s * .36, s * .39), Math.max(s * .36, s * .39), .33, .63, FZ, FZ + .04));
    const pod = cylG(.15, .16, .12, 14); pod.rotateX(PI / 2); pod.translate(s * .52, .6, FZ - .04);
    B.add(root, green, pod);
    const ring = cylG(.13, .13, .05, 14); ring.rotateX(PI / 2); ring.translate(s * .52, .6, FZ + .03);
    B.add(root, chrome, ring);
    const lens = cylG(.11, .11, .05, 14); lens.rotateX(PI / 2); lens.translate(s * .52, .6, FZ + .045);
    B.add(root, head, lens);
    const ind = cylG(.04, .04, .04, 8); ind.rotateX(PI / 2); ind.translate(s * .55, .42, FZ + .01);
    B.add(root, amber, ind);
    const sr = cylG(.085, .085, .1, 12); sr.rotateX(PI / 2); sr.translate(s * .27, .36, FZ + .14);
    B.add(root, chrome, sr);
    const sl = cylG(.07, .07, .03, 12); sl.rotateX(PI / 2); sl.translate(s * .27, .36, FZ + .2);
    B.add(root, spot, sl);
    B.add(root, chrome, rodG(V(s * .27, .28, FZ + .12), V(s * .27, .26, FZ + .08), .015, 4));
  }
  for (const [z, d] of [[FZ + .07, 1], [RZ - .07, -1]]){
    B.add(root, chrome, rodG(V(-HW + .03, .26, z), V(HW - .03, .26, z), .04, 6));
    for (const s of [1, -1]){
      B.add(root, chrome, rodG(V(s * (HW - .03), .26, z), V(s * (HW + .01), .26, z - d * .2), .04, 6));
      B.add(root, chrome, rodG(V(s * .3, .2, z + d * .02), V(s * .3, .38, z + d * .02), .025, 5));
    }
    // snow lying along the bumper
    B.add(root, snow, boxX(-HW + .08, HW - .08, .29, .31, z - .03, z + .03));
  }
  B.add(root, plateB, boxX(-.24, .24, .18, .25, FZ + .1, FZ + .12));
  // the tail: upright lamps in chrome, a blank yellow plate on the boot,
  // its handle
  for (const s of [1, -1]){
    B.add(root, chrome, boxX(s * .6 - .085, s * .6 + .085, .42, .7, RZ - .015, RZ + .01));
    B.add(root, tail, boxX(s * .6 - .07, s * .6 + .07, .44, .68, RZ - .025, RZ));
  }
  B.add(root, plateY, boxX(-.26, .26, .36, .47, RZ - .02, RZ + .01));
  B.add(root, chrome, boxX(-.12, .12, .52, .55, RZ - .03, RZ));
  B.add(root, black, boxX(-HW + .1, HW - .1, .12, .22, -1.4, 1.4));

  // snow on the bonnet's front, the boot lid and over each arch
  const r0 = rng(31);
  for (let k = 0; k < 7; k++){
    const g = new THREE.SphereGeometry(.11 + .05 * r0(), 6, 4); g.scale(1.6, .45, 1.1);
    g.translate(-HW + .14 + (W - .28) * k / 6, .77, 1.32 + .06 * r0());
    B.add(root, snow, g);
  }
  B.add(root, snow, boxX(-HW + .08, HW - .08, WAIST, WAIST + .03, .9, 1.2));
  B.add(root, snow, boxX(-HW + .08, HW - .08, WAIST, WAIST + .03, -1.42, -1.3));
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = new THREE.TorusGeometry(.33, .035, 4, 10, PI * .7); g.rotateZ(PI * .15); g.rotateY(PI / 2);
    g.translate(s * (HW + .005), .25, z);
    B.add(root, snow, g);
  }

  // the roof rack: rails along each side on four feet, two cross bars
  const RX = half(ROOF) - .02, RY = ROOF + .17;
  for (const s of [1, -1]){
    B.add(root, rack, rodG(V(s * RX, RY, -1.15), V(s * RX, RY, .3), .022, 5));
    for (const z of [-1.1, .25]) B.add(root, rack, rodG(V(s * RX, ROOF + .08, z), V(s * RX, RY, z), .02, 4));
  }
  for (const z of [-.85, .05]) B.add(root, rack, rodG(V(-RX, RY, z), V(RX, RY, z), .02, 5));

  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = wheel(B, black, chrome, WR, .17, s, .16);
    g.position.set(s * (HW - .1), WR, z);
    root.add(g);
    wheels.push(g);
  }

  // the tree: drooping tiers lying along the rack, the top forward, with
  // bushy tufts over them and snow on its top, the trunk out the back
  const r = rng(77);
  const treeM = new THREE.MeshLambertMaterial({ vertexColors: true });
  treeM.name = 'cast:miniFir';
  const TY = RY + .38;
  const geos = [];
  const tiers = 8;
  for (let k = 0; k < tiers; k++){
    const u = k / (tiers - 1), rad = .62 - .44 * u, len = .62 - .2 * u, z = -1.05 + 2.1 * u;
    // a cone with a short skirt tucked back to the stem, so no flat disc
    // shows from behind; the rim ragged
    const h0 = -len / 2;
    const g = new THREE.LatheGeometry([[.03, h0 - .2], [rad * .55, h0 - .12], [rad, h0], [rad * .5, h0 + len * .45], [0, len / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 13);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++){
      if (Math.abs(p.getY(i) - h0) > 1e-3) continue;
      const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + .22 * Math.sin(a * 13 + k * 1.7) * (r() * .6 + .4);
      p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); p.setY(i, p.getY(i) - .1);
    }
    g.rotateX(PI / 2);
    g.scale(1.08, .74, 1);
    g.translate(0, TY - .05 * (1 - u), z);
    geos.push(g);
  }
  // tufts of needles over the top and sides
  for (let k = 0; k < 90; k++){
    const u = r(), a = (r() * 1.1 - .05) * PI, rad = (.62 - .44 * u) * (.8 + .25 * r());
    const g = new THREE.IcosahedronGeometry(.09 + .1 * r() * (1 - u * .5), 0);
    g.scale(1.3, .7, 1.1);
    g.translate(Math.cos(a) * rad * 1.08, TY + Math.sin(a) * rad * .74, -1.0 + 2.05 * u);
    geos.push(g);
  }
  // and a ring of them round the butt, so the back end reads as boughs
  for (let k = 0; k < 26; k++){
    const a = r() * 2 * PI, rad = .45 * Math.sqrt(r()) + .12;
    const g = new THREE.IcosahedronGeometry(.1 + .07 * r(), 0);
    g.scale(1.2, .8, 1);
    g.translate(Math.cos(a) * rad * 1.08, TY - .05 + Math.sin(a) * rad * .74, -1.5 + .08 * r());
    geos.push(g);
  }
  for (const g of geos){
    const ng = g.index ? g.toNonIndexed() : g;
    ng.deleteAttribute('uv');
    ng.computeVertexNormals();
    snowyColours(ng, [.035, .11, .05], SNOW, { lo: .5, hi: .82, amt: .95, rnd: r, vary: .4 });
    root.add(new THREE.Mesh(ng, treeM));
  }
  const stump = cylG(.07, .08, .4, 6); stump.rotateX(PI / 2); stump.translate(0, TY - .08, -1.4);
  B.add(root, trunk, stump);
  // three ropes over the tree, down to the rails
  for (const z of [-.7, -.15, .4]){
    const u = (z + 1.0) / 2.05, top = TY + (.62 - .44 * u) * .78 + .03, side = (.62 - .44 * u) * 1.08 + .03;
    const pts = [];
    for (let i = 0; i <= 12; i++){
      const a = PI * i / 12;
      const x = -Math.cos(a) * side, y = TY + Math.sin(a) * (top - TY);
      pts.push(V(x, y, z));
    }
    pts.unshift(V(-RX, RY, z)); pts.push(V(RX, RY, z));
    B.add(root, rope, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .018, 4, false));
  }
  // the red bow on the front of the tree, a little to the right
  {
    const bx = .28, by = TY + .32, bz = .62;
    for (const s of [-1, 1]){
      const lp = new THREE.TorusGeometry(.1, .032, 5, 10); lp.scale(1.4, .85, .7); lp.rotateZ(s * .35);
      lp.translate(bx + s * .12, by + .02, bz);
      B.add(root, red, lp);
      B.add(root, red, rodG(V(bx, by, bz + .02), V(bx + s * .1, by - .22, bz + .06), .025, 4));
    }
    const knot = new THREE.SphereGeometry(.045, 6, 4); knot.translate(bx, by, bz + .03);
    B.add(root, red, knot);
  }

  const tris = B.finish();
  for (const o of root.children) if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; }

  const lamps = { head: [V(.52, .6, FZ + .12), V(-.52, .6, FZ + .12)], spot: [V(.27, .36, FZ + .26), V(-.27, .36, FZ + .26)], tail: [V(.6, .56, RZ - .1), V(-.6, .56, RZ - .1)] };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .7, [1, .9, .7].map(v => v * 1.6)]),
    ...lamps.spot.map(p => [p, .45, [1, .88, .66].map(v => v * 1.1)]),
    ...lamps.tail.map(p => [p, .45, [1, .08, .04].map(v => v * .8)]),
  ]);
  root.add(glow);
  root.userData = { tris, lamps, glow, size: { length: 3.05, width: W, height: TY + .62 } };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    spot.emissive.copy(spot.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
