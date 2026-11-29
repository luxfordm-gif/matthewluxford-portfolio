// The black cab, after Matthew's London Christmas character sheet (29 Nov
// 2026): a classic London taxi on FX4 lines. A tall upright cabin with a
// thick rear pillar and a small near-upright back window, a long bonnet
// between separate rounded front wings, round headlamps in chrome rings on
// the wings with little amber lamps under them, an upright chrome grille,
// chrome bumpers with overriders, rear doors hinged at the back (their hinges
// and the two handles meeting at the centre pillar), mirrors on the doors,
// and the roof sign at the front of the roof: a plain box that glows amber
// when lit (no lettering). A holly wreath with berries and a red bow on the
// grille, as on the sheet; snow on the roof, the bonnet, the wings and the
// bumpers. Plates blank, no badges. ~4.5 long, 1.76 wide, 1.75 to the roof
// (1.86 to the top of the sign). Faces +z, origin on the ground at its middle.
//
// update({ lights, wheels })
//   lights: 0..1, headlamps, sidelights, tail lamps and the roof sign (and
//           their halos)
//   wheels: distance travelled; the wheels turn by it
// object.userData.lamps: headlamp, tail lamp and sign positions, car space.
import * as THREE from 'three';
import { Builder, mat, lampMat, boxX, cylG, rodG, sideExtrude, arcPts, glowPoints, V, lerp } from '../../lights-on/cast/common.js';
import { rng } from '../../kit/tex.js';

const PI = Math.PI;
const W = 1.72, HW = W / 2;
const WR = .33, WF = 1.42, WB = -1.38, AR = .41;
const WAIST = 1.0, ROOF = 1.64;
const FZ = 2.12, RZ = -2.12;
// the glasshouse leans in a little: half width at height y
const half = y => (HW - .05) * lerp(1, .84, Math.max(0, Math.min(1, (y - WAIST) / (ROOF - WAIST))));
const SNOW = [.84, .87, .93];

// a rounded top lofted along z through [z, top, shoulder radius, half width]
// stations, rear to front, down to y yb; smooth, with flat end caps
function loft(stations, yb, seg = 3){
  const rings = stations.map(([z, top, r, hw]) => {
    const pts = [[hw, yb], [hw, top - r]];
    for (let i = 1; i <= seg; i++){ const a = i / seg * PI / 2; pts.push([hw - r + r * Math.cos(a), top - r + r * Math.sin(a)]); }
    for (let i = 0; i < seg; i++){ const a = PI / 2 + i / seg * PI / 2; pts.push([-(hw - r) + r * Math.cos(a), top - r + r * Math.sin(a)]); }
    pts.push([-hw, top - r], [-hw, yb]);
    return { z, pts };
  });
  const n = rings[0].pts.length, pos = [], idx = [];
  for (const { z, pts } of rings) for (const [x, y] of pts) pos.push(x, y, z);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n - 1; j++){
    const a = i * n + j, b = (i + 1) * n + j, c = a + 1, d = b + 1;
    idx.push(a, c, b, c, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const cap = (ring, front) => {
    const c = new THREE.ShapeGeometry(new THREE.Shape(ring.pts.map(([x, y]) => new THREE.Vector2(x, y))));
    if (!front) c.rotateY(PI);
    c.translate(0, 0, ring.z);
    return c;
  };
  return [g, cap(rings[rings.length - 1], true), cap(rings[0], false)];
}

export function createCab(){
  const root = new THREE.Group();
  root.name = 'cab';
  const B = new Builder();
  const paint = mat('cabPaint', [.026, .028, .034]);
  const glass = mat('cabGlass', [.065, .07, .08]);
  const steel = mat('cabSteel', [.07, .07, .075]);
  const black = mat('cabBlack', [.012, .012, .013]);
  const chrome = mat('cabChrome', [.64, .65, .68]);
  const plate = mat('cabPlate', [.015, .015, .016]);
  const amber = mat('cabAmber', [.8, .35, .04]);
  const holly = mat('cabHolly', [.03, .1, .035]);
  const hollyLt = mat('cabHollyLt', [.07, .17, .05]);
  const berry = mat('cabBerry', [.6, .02, .02]);
  const ribbon = mat('cabRibbon', [.62, .03, .03]);
  const snow = mat('cabSnow', SNOW);
  const head = lampMat([.85, .82, .72], [1, .9, .7].map(v => v * 2.6));
  const side = lampMat([.8, .4, .08], [1, .55, .12].map(v => v * 1.6));
  const tail = lampMat([.35, .02, .02], [1, .08, .04].map(v => v * 1.6));
  const sign = lampMat([.72, .3, .03], [1, .42, .05].map(v => v * .95));

  // ------------------------------------------------------------ the body
  // the cabin's tub: side profile extruded across, the rear arch cut, a
  // rounded boot falling from the back window. The bevel grows the outline
  // by bev, so the profile sits bev inside the real faces
  const bev = .05;
  B.add(root, paint, sideExtrude([
    [RZ + bev, .38], [RZ + bev, .74], [-2.0, .84], [-1.85, .91], [-1.6, WAIST - bev], [.56, WAIST - bev], [.56, .33],
    ...arcPts(WB, WR, AR + bev, 0, PI, 9), [RZ + bev, .33],
  ], W, bev, 2));
  // the bonnet between the wings, rounding down to the grille
  B.add(root, paint, sideExtrude([
    [.5, .45], [.5, .89], [1.1, .89], [1.8, .86], [1.98, .81], [FZ - .05, .72], [FZ - .05, .48], [2.0, .45],
  ], 1.0, bev));
  // the front wings: separate, rounded over the wheels, crowned down to the
  // outside, the headlamps in their noses
  for (const s of [1, -1]){
    const wb = .065, ww = .42;
    const g = sideExtrude([
      [.5, .3], [.5, .86], [.8, .9], [1.3, .92], [1.72, .9], [1.95, .83], [2.06, .68], [2.06, .44], [1.95, .34],
      ...arcPts(WF, WR, AR + wb, 0, PI, 9), [.6, .3],
    ], ww, wb, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++){
      const t = (p.getX(i) + ww / 2) / ww; // 0 inner .. 1 outer
      const y = p.getY(i);
      if (y > .55) p.setY(i, .55 + (y - .55) * (1 - .42 * t * t));
    }
    g.computeVertexNormals();
    g.translate(s * (HW - ww / 2 + .01), 0, 0);
    B.add(root, paint, g);
  }
  // a flare round each rear arch
  for (const s of [1, -1]){
    const g = new THREE.TorusGeometry(AR + .02, .04, 4, 12, PI);
    g.rotateY(PI / 2); g.translate(s * (HW + .005), WR, WB);
    B.add(root, paint, g);
  }

  // ------------------------------------------------------------ the cabin
  // glass all round, leaning in; then the paint laid over it as pillars
  {
    const gh = sideExtrude([[-1.62, WAIST - .02], [.56, WAIST - .02], [.38, ROOF], [-1.22, ROOF]], W - .1);
    const p = gh.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, Math.sign(p.getX(i)) * half(p.getY(i)));
    gh.computeVertexNormals();
    B.add(root, glass, gh);
  }
  const skin = (s, pts, m, d = .014) => {
    const g = sideExtrude(pts, .012);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, s * (half(p.getY(i)) + (p.getX(i) > 0 ? d : .001)));
    if (s < 0){
      const a = p.array;
      for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++){ const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
    }
    g.computeVertexNormals();
    B.add(root, m, g);
  };
  for (const s of [1, -1]){
    skin(s, [[.4, WAIST], [.56, WAIST], [.38, ROOF - .01], [.27, ROOF - .01]], paint);         // A-pillar
    skin(s, [[-.22, WAIST], [-.1, WAIST], [-.1, ROOF - .01], [-.22, ROOF - .01]], paint);      // B-pillar
    skin(s, [[-1.0, WAIST], [-.95, WAIST], [-.95, ROOF - .01], [-1.0, ROOF - .01]], paint);    // quarter light
    skin(s, [[-1.62, WAIST], [-1.24, WAIST], [-1.1, ROOF - .01], [-1.22, ROOF - .01]], paint); // thick C-pillar
    skin(s, [[-1.22, ROOF - .06], [.38, ROOF - .06], [.38, ROOF], [-1.22, ROOF]], paint);      // cant rail
    skin(s, [[-1.62, WAIST - .01], [.56, WAIST - .01], [.56, WAIST + .025], [-1.62, WAIST + .025]], chrome, .02); // waist trim
  }
  // the raked back: paint all round a small back window; the screen split
  // down the middle
  const slope = (zA, zB, out, pieces) => {
    const dy = ROOF - WAIST, dz = zB - zA, L = Math.hypot(dy, dz);
    const n = V(0, -dz / L * out, dy / L * out);
    const P = (u, v) => { const y = WAIST + dy * v; return V(u * (half(y) + .004), y, zA + dz * v).addScaledVector(n, .008); };
    for (const [u0, u1, v0, v1, m] of pieces){
      const a = P(u0, v0), b = P(u1, v0), c = P(u1, v1), d = P(u0, v1);
      let g = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d]);
      g.computeVertexNormals();
      if (V().fromBufferAttribute(g.attributes.normal, 0).dot(n) < 0){
        g = new THREE.BufferGeometry().setFromPoints([a, c, b, a, d, c]);
        g.computeVertexNormals();
      }
      B.add(root, m, g);
    }
  };
  slope(-1.62, -1.22, -1, [[-1.02, -.5, 0, 1, paint], [.5, 1.02, 0, 1, paint], [-.5, .5, 0, .36, paint], [-.5, .5, .84, 1, paint]]);
  slope(.56, .38, 1, [[-.03, .03, 0, 1, paint], [-1.02, 1.02, 0, .06, paint]]);
  // the roof: domed across and rounding down at both ends, a touch over
  // the glass
  const RH = half(ROOF) + .03;
  for (const g of loft([
    [-1.27, ROOF - .03, .06, RH - .02], [-1.2, ROOF + .04, .12, RH], [-.95, ROOF + .085, .16, RH], [.18, ROOF + .085, .16, RH],
    [.36, ROOF + .045, .12, RH], [.42, ROOF - .02, .06, RH - .02],
  ], ROOF - .05)) B.add(root, paint, g);

  // ------------------------------------------------------------ flank details
  // the doors are told by their chrome: the front door's handle at its back
  // edge and the rear door's at its front, both by the centre pillar; the
  // rear door's hinges at its back edge. A black sill below.
  const SX = HW + .005;
  for (const s of [1, -1]){
    const bx = (y0, y1, z0, z1, m, d = .025) => B.add(root, m, boxX(Math.min(s * SX, s * (SX + d)), Math.max(s * SX, s * (SX + d)), y0, y1, z0, z1));
    bx(.84, .87, -.12, .02, chrome);
    bx(.84, .87, -.34, -.2, chrome);
    bx(.62, .7, -1.0, -.97, chrome, .03);
    bx(.88, .95, -1.0, -.97, chrome, .03);
    bx(.33, .4, -.93, .5, black, .02);
    // the shut lines as fine dark strokes (the paint is near black, so
    // they're a shade blacker)
    bx(.4, WAIST - .02, .49, .505, black, .008);
    bx(.4, WAIST - .02, -.17, -.155, black, .008);
    bx(.4, WAIST - .02, -1.0, -.985, black, .008);
    // a door mirror at the screen's foot
    B.add(root, black, rodG(V(s * (HW - .02), WAIST + .04, .46), V(s * (HW + .1), WAIST + .1, .44), .015, 4));
    B.add(root, black, boxX(Math.min(s * (HW + .07), s * (HW + .16)), Math.max(s * (HW + .07), s * (HW + .16)), WAIST + .05, WAIST + .15, .4, .47));
  }

  // ------------------------------------------------------------ the nose
  // the upright grille in a chrome surround, black behind its bars
  const GZ = FZ;
  B.add(root, black, boxX(-.26, .26, .47, .88, GZ - .02, GZ + .01));
  B.add(root, chrome, boxX(-.29, .29, .86, .91, GZ - .02, GZ + .04));
  B.add(root, chrome, boxX(-.29, .29, .44, .48, GZ - .02, GZ + .04));
  for (const s of [1, -1]) B.add(root, chrome, boxX(Math.min(s * .26, s * .29), Math.max(s * .26, s * .29), .44, .91, GZ - .02, GZ + .04));
  for (let k = -5; k <= 5; k++) B.add(root, chrome, boxX(k * .046 - .008, k * .046 + .008, .48, .86, GZ, GZ + .025));
  // headlamps in the wings' noses, little amber lamps under them
  const HX = HW - .2, HY = .8, HZ = 2.04;
  for (const s of [1, -1]){
    const pod = cylG(.13, .15, .14, 14); pod.rotateX(PI / 2); pod.translate(s * HX, HY, HZ - .02);
    B.add(root, paint, pod);
    const ring = cylG(.135, .135, .04, 14); ring.rotateX(PI / 2); ring.translate(s * HX, HY, HZ + .06);
    B.add(root, chrome, ring);
    const lens = cylG(.112, .112, .04, 14); lens.rotateX(PI / 2); lens.translate(s * HX, HY, HZ + .075);
    B.add(root, head, lens);
    const sl = cylG(.045, .045, .04, 10); sl.rotateX(PI / 2); sl.translate(s * (HX - .1), .52, FZ + .005);
    B.add(root, side, sl);
  }
  // the bumpers: a chrome bar wrapping the corners, two overriders, a blank
  // plate; the same at the back
  for (const [z, d] of [[FZ + .1, 1], [RZ - .1, -1]]){
    const bar = cylG(.055, .055, W - .12, 6); bar.rotateZ(PI / 2); bar.translate(0, .38, z);
    B.add(root, chrome, bar);
    for (const s of [1, -1]){
      B.add(root, chrome, rodG(V(s * (HW - .06), .38, z), V(s * (HW + .02), .38, z - d * .28), .055, 5));
      const ov = cylG(.035, .035, .24, 6); ov.translate(s * .38, .4, z + d * .03);
      B.add(root, chrome, ov);
    }
    B.add(root, plate, boxX(-.26, .26, .27, .37, z + d * .05 - .01, z + d * .05 + .01));
    B.add(root, snow, boxX(-HW + .1, HW - .1, .43, .45, z - .03, z + .03));
  }
  // tail lamps: upright on the rear corners; a chrome boot handle
  for (const s of [1, -1]){
    B.add(root, chrome, boxX(s * .7 - .075, s * .7 + .075, .56, .8, RZ - .015, RZ + .02));
    B.add(root, tail, boxX(s * .7 - .06, s * .7 + .06, .58, .78, RZ - .025, RZ));
  }
  B.add(root, chrome, boxX(-.14, .14, .7, .73, -2.05, -2.01));

  // ------------------------------------------------------------ the sign
  // at the front of the roof: a black foot, the plain amber box on it
  const SY = ROOF + .06, SZ = .1;
  B.add(root, black, boxX(-.22, .22, SY - .02, SY + .03, SZ - .11, SZ + .11));
  B.add(root, sign, boxX(-.2, .2, SY + .03, SY + .15, SZ - .08, SZ + .08));
  B.add(root, black, boxX(-.21, .21, SY + .15, SY + .17, SZ - .09, SZ + .09));

  // ------------------------------------------------------------ the wreath
  // a ring of holly clumps on the grille, berries in it, a red bow at the top
  {
    const r = rng(41), cx = 0, cy = .68, cz = FZ + .1, R = .19;
    for (let k = 0; k < 16; k++){
      const a = k / 16 * 2 * PI + r() * .2, rr = R + (r() - .5) * .04;
      const g = new THREE.IcosahedronGeometry(.055 + .025 * r(), 0);
      g.scale(1.2, 1.2, .7);
      g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz + (r() - .5) * .03);
      B.add(root, k % 3 ? holly : hollyLt, g);
    }
    for (let k = 0; k < 9; k++){
      const a = (k + .5) / 9 * 2 * PI + .3, rr = R + (r() - .5) * .06;
      const g = new THREE.SphereGeometry(.022, 5, 3);
      g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz + .045);
      B.add(root, berry, g);
    }
    const by = cy + R - .01, bz = cz + .06;
    for (const s of [-1, 1]){
      const lp = new THREE.TorusGeometry(.065, .022, 4, 9); lp.scale(1.4, .85, .6); lp.rotateZ(s * .3);
      lp.translate(cx + s * .08, by + .01, bz);
      B.add(root, ribbon, lp);
      B.add(root, ribbon, rodG(V(cx, by, bz + .01), V(cx + s * .09, by - .2, bz + .02), .018, 4));
    }
    const knot = new THREE.SphereGeometry(.035, 6, 4); knot.translate(cx, by, bz + .015);
    B.add(root, ribbon, knot);
  }

  // ------------------------------------------------------------ the snow
  const r0 = rng(23);
  // a soft mound over the roof, a few lumps along its edges
  for (const g of loft([
    [-1.18, ROOF + .04, .06, RH - .12], [-1.1, ROOF + .1, .12, RH - .06], [-.9, ROOF + .14, .16, RH - .04], [.12, ROOF + .14, .16, RH - .04],
    [.3, ROOF + .09, .12, RH - .07], [.36, ROOF + .04, .06, RH - .13],
  ], ROOF + .02)) B.add(root, snow, g);
  for (let k = 0; k < 5; k++){
    const z = lerp(-.95, .15, k / 4);
    for (const s of [1, -1]){
      const g = new THREE.SphereGeometry(.1 + .04 * r0(), 6, 2, 0, 2 * PI, 0, PI / 2); g.scale(1.2, .5, 1.5);
      g.translate(s * (RH - .1 - .03 * r0()), ROOF + .06, z + (r0() - .5) * .1);
      B.add(root, snow, g);
    }
  }
  // on the bonnet, the wings' tops, the boot and the arch flares
  for (let k = 0; k < 5; k++){
    const g = new THREE.SphereGeometry(.1 + .04 * r0(), 6, 2, 0, 2 * PI, 0, PI / 2); g.scale(1.5, .3, 1.8);
    g.translate((r0() - .5) * .35, .925 - .02 * k, lerp(.75, 1.65, k / 4) + (r0() - .5) * .1);
    B.add(root, snow, g);
  }
  for (const s of [1, -1]) for (let k = 0; k < 4; k++){
    const g = new THREE.SphereGeometry(.11 + .04 * r0(), 6, 2, 0, 2 * PI, 0, PI / 2); g.scale(1.1, .4, 1.6);
    g.translate(s * (HW - .24), .96 - .03 * Math.abs(k - 1.5), lerp(.8, 1.7, k / 3));
    B.add(root, snow, g);
  }
  for (let k = 0; k < 3; k++){
    const g = new THREE.SphereGeometry(.13, 6, 2, 0, 2 * PI, 0, PI / 2); g.scale(1.6, .35, 1.1);
    g.translate((k - 1) * .45, .86, -1.86);
    B.add(root, snow, g);
  }
  for (const s of [1, -1]){
    const g = new THREE.TorusGeometry(AR + .03, .035, 4, 10, PI * .6); g.rotateZ(PI * .2); g.rotateY(PI / 2);
    g.translate(s * (HW + .01), WR, WB);
    B.add(root, snow, g);
  }

  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = new THREE.Group();
    const t = cylG(WR, WR, .2, 14); t.rotateZ(PI / 2); B.add(g, black, t);
    const rim = cylG(.2, .2, .21, 12); rim.rotateZ(PI / 2); B.add(g, steel, rim);
    const cap = cylG(.13, .15, .05, 10); cap.rotateZ(-s * PI / 2); cap.translate(s * .115, 0, 0); B.add(g, chrome, cap);
    B.add(g, black, boxX(Math.min(s * .14, s * .145), Math.max(s * .14, s * .145), .04, .1, -.03, .03));
    g.position.set(s * (HW - .13), WR, z);
    root.add(g);
    wheels.push(g);
  }
  const tris = B.finish();

  const lamps = {
    head: [V(HX, HY, HZ + .2), V(-HX, HY, HZ + .2)],
    side: [V(HX - .1, .52, FZ + .1), V(-(HX - .1), .52, FZ + .1)],
    tail: [V(.7, .68, RZ - .12), V(-.7, .68, RZ - .12)],
    sign: V(0, SY + .09, SZ),
    aim: V(0, -.6, 9),
  };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .7, [1, .9, .7].map(v => v * 1.6)]),
    ...lamps.side.map(p => [p, .3, [1, .55, .12].map(v => v * .6)]),
    ...lamps.tail.map(p => [p, .45, [1, .08, .04].map(v => v * .8)]),
    [lamps.sign, .9, [1, .45, .06].map(v => v * .7)],
  ]);
  root.add(glow);
  root.userData = { tris, lamps, glow, size: { length: 4.5, width: HW * 2 + .04, height: SY + .17 } };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    side.emissive.copy(side.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    sign.emissive.copy(sign.userData.emissiveBase).multiplyScalar(.08 + .92 * L);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
