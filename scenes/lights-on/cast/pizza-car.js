// The pizza car: a boxy red 80s three-door hatch (Mk1 lines: flat flanks, a
// crisp waist, a thin-pillared glasshouse with a thick C-pillar and a near
// upright hatch), black wrap-round bumpers, square headlamps in a black
// grille, steel wheels, and a blank sign box on the roof (no lettering), lit
// from inside. ~3.9 long, 1.6 wide, 1.75 to the top of the sign.
//
// update({ lights, wheels })
//   lights: 0..1, headlamps, tail lamps and the sign (and their halos)
//   wheels: distance travelled; the wheels turn by it
// object.userData.lamps: headlamp positions and an aim point, car space.
import * as THREE from 'three';
import { Builder, mat, lampMat, M4, boxX, boxG, sideExtrude, arcPts, wheel, glowPoints, V, lerp } from './common.js';

const PI = Math.PI;
const W = 1.58, HW = W / 2;
const WR = .3, WF = 1.2, WB = -1.2;
const WAIST = .88, ROOF = 1.34;
// the glasshouse leans in: half width at height y
const half = y => (HW - .06) * lerp(1, .8, Math.max(0, Math.min(1, (y - WAIST) / (ROOF - WAIST))));

// a box with its top scaled in (a frustum), for the sign
function frustum(bx, bz, tx, tz, h){
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++){
    const top = p.getY(i) > 0;
    p.setXYZ(i, p.getX(i) * 2 * (top ? tx : bx), top ? h : 0, p.getZ(i) * 2 * (top ? tz : bz));
  }
  g.computeVertexNormals();
  return g;
}

export function createPizzaCar(){
  const root = new THREE.Group();
  root.name = 'pizza-car';
  const B = new Builder();
  const red = mat('carRed', [.55, .035, .03]);
  const redDk = mat('carSeam', [.2, .015, .012]);
  const glass = mat('carGlass', [.03, .035, .045]);
  const black = mat('carBlack', [.02, .02, .02]);
  const hub = mat('carHub', [.5, .5, .52]);
  const amber = mat('amber', [.8, .35, .04]);
  const plate = mat('plate', [.8, .8, .78]);
  const head = lampMat([.8, .8, .75], [1, .92, .75].map(v => v * 2.5));
  const tail = lampMat([.3, .02, .02], [1, .08, .04].map(v => v * 1.6));
  const sign = lampMat([.88, .86, .8], [1, .96, .88].map(v => v * .75));

  // the lower body: side profile across the car, arches cut
  const bev = .05;
  const prof = [
    [-1.86, .27], [-1.86, .86], [-1.8, WAIST], [.84, .9], [1.8, .8], [1.88, .74], [1.88, .3], [1.58, .3],
    ...arcPts(WF, .3, .38, 0, PI, 7), [.82, .27], [-.82, .27],
    ...arcPts(WB, .3, .38, 0, PI, 7), [-1.58, .3],
  ];
  B.add(root, red, sideExtrude(prof, W, bev));
  // the glasshouse in glass, leaning in
  {
    const gh = sideExtrude([[-1.8, WAIST - .02], [.84, .89], [.3, ROOF], [-1.47, ROOF], [-1.8, .95]], W - .12);
    const p = gh.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, Math.sign(p.getX(i)) * half(p.getY(i)));
    gh.computeVertexNormals();
    B.add(root, glass, gh);
  }
  // red skin laid on the glasshouse's sides: pillars and the rail under the roof
  const skin = (s, pts, m, d = .012) => {
    const g = sideExtrude(pts, .012);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, s * (half(p.getY(i)) + (p.getX(i) > 0 ? d : .001)));
    g.computeVertexNormals();
    if (s < 0){ // mirrored: flip winding
      const a = g.attributes.position.array;
      for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++){ const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
      g.computeVertexNormals();
    }
    B.add(root, m, g);
  };
  for (const s of [1, -1]){
    skin(s, [[-1.8, WAIST], [-1.5, WAIST], [-1.1, ROOF - .01], [-1.47, ROOF - .01]], red); // C-pillar
    skin(s, [[-.44, WAIST], [-.32, WAIST], [-.32, ROOF - .01], [-.42, ROOF - .01]], red); // B-pillar
    skin(s, [[.7, WAIST + .01], [.84, .9], [.3, ROOF - .01], [.2, ROOF - .01]], red); // A-pillar
    skin(s, [[-1.47, ROOF - .05], [.3, ROOF - .05], [.3, ROOF], [-1.47, ROOF]], red); // cant rail
    skin(s, [[-1.8, WAIST - .01], [.84, WAIST - .01], [.84, WAIST + .03], [-1.8, WAIST + .03]], black); // window rubber
  }
  // the roof panel
  B.add(root, red, boxX(-half(ROOF) - .02, half(ROOF) + .02, ROOF - .02, ROOF + .03, -1.5, .32));
  // flank details: shut lines, a thin trim line, handle, mirror
  const SX = HW + .004;
  const side = (s, pts, m, d = .01) => { const g = sideExtrude(pts, d); g.translate(s * SX, 0, 0); B.add(root, m, g); };
  for (const s of [1, -1]){
    side(s, [[.81, .32], [.84, .32], [.84, .87], [.81, .87]], redDk);
    side(s, [[-.41, .32], [-.38, .32], [-.38, .87], [-.41, .87]], redDk);
    side(s, [[-1.84, .7], [1.86, .7], [1.86, .72], [-1.84, .72]], redDk);
    side(s, [[-.3, .76], [-.14, .76], [-.14, .79], [-.3, .79]], black, .03);
    B.add(root, black, boxX(Math.min(s * (HW - .02), s * (HW + .1)), Math.max(s * (HW - .02), s * (HW + .1)), .95, .98, .64, .68));
    B.add(root, black, boxX(s * (HW + .1) - .03, s * (HW + .1) + .03, .9, 1.04, .6, .72));
  }
  // nose: black grille between square lamps; bumpers wrapping the corners
  const FZ = 1.88 + bev, RZ = -1.86 - bev;
  B.add(root, black, boxX(-.72, .72, .55, .78, FZ - .01, FZ + .01));
  for (const s of [1, -1]) B.add(root, head, boxX(s * .56 - .13, s * .56 + .13, .57, .76, FZ - .005, FZ + .02));
  B.add(root, black, boxX(-HW - .02, HW + .02, .3, .47, FZ, FZ + .1));
  B.add(root, black, boxX(-HW - .02, HW + .02, .3, .47, RZ - .1, RZ));
  for (const s of [1, -1]){
    B.add(root, black, boxX(Math.min(s * HW, s * (HW + .025)), Math.max(s * HW, s * (HW + .025)), .3, .47, 1.5, FZ + .1));
    B.add(root, black, boxX(Math.min(s * HW, s * (HW + .025)), Math.max(s * HW, s * (HW + .025)), .3, .47, RZ - .1, -1.55));
    B.add(root, amber, boxX(s * .5 - .1, s * .5 + .1, .36, .42, FZ + .1, FZ + .11));
    // tail lamps: red outboard, amber inboard
    B.add(root, tail, boxX(s * .6 - .14, s * .6 + .14, .6, .78, RZ - .015, RZ + .01));
    B.add(root, amber, boxX(s * .38 - .08, s * .38 + .08, .6, .78, RZ - .015, RZ + .01));
  }
  B.add(root, plate, boxX(-.2, .2, .6, .72, RZ - .02, RZ + .01));
  B.add(root, black, boxX(-HW + .08, HW - .08, .16, .3, -1.75, 1.75));
  // the sign: a white box on a red base, narrower at the top every way, a
  // red cap, on a short black foot
  const SZ = -.4;
  B.add(root, black, boxX(-.06, .06, ROOF + .03, ROOF + .07, SZ - .25, SZ + .25));
  B.add(root, red, frustum(.17, .5, .155, .47, .06).translate(0, ROOF + .07, SZ));
  B.add(root, sign, frustum(.155, .47, .07, .3, .3).translate(0, ROOF + .13, SZ));
  B.add(root, red, frustum(.075, .31, .06, .28, .03).translate(0, ROOF + .425, SZ));

  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = wheel(B, black, hub, WR, .19, s, .17);
    g.position.set(s * (HW - .11), WR, z);
    root.add(g);
    wheels.push(g);
  }
  const tris = B.finish();

  const lamps = { head: [V(.56, .66, FZ + .05), V(-.56, .66, FZ + .05)], tail: [V(.6, .69, RZ - .05), V(-.6, .69, RZ - .05)], sign: V(0, ROOF + .3, SZ), aim: V(0, -.6, 9) };
  for (const p of lamps.head) p.z += .2;
  for (const p of lamps.tail) p.z -= .15;
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .75, [1, .92, .75].map(v => v * 1.6)]),
    ...lamps.tail.map(p => [p, .5, [1, .08, .04].map(v => v * .8)]),
    [lamps.sign, 1.3, [1, .96, .88].map(v => v * .35)],
  ]);
  root.add(glow);
  root.userData = { tris, lamps, glow, size: { length: 3.95, width: W, height: ROOF + .46 } };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    sign.emissive.copy(sign.userData.emissiveBase).multiplyScalar(L);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
