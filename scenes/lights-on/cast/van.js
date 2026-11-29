// The plumber's van: a pale grey-blue 80s full-size cargo van (blank sides,
// no lettering anywhere), a short bonnet and a steep windscreen, square lamps
// either side of a grille, chrome bumpers, two extension ladders strapped to
// a roof rack. ~5.4 long, 2.0 wide, 2.4 to the top of the ladders.
//
// update({ lights, wheels })
//   lights: 0..1, headlamps and tail lamps (and their halos)
//   wheels: distance travelled; the wheels turn by it
// object.userData.lamps: headlamp positions and an aim point in the van's
// own space, for the scene to hang SpotLights on if it wants them.
import * as THREE from 'three';
import { Builder, mat, lampMat, M4, boxX, boxG, cylG, sideExtrude, arcPts, wheel, glowPoints, V } from './common.js';

const PI = Math.PI;
const W = 2.0;          // body width
const HW = W / 2;
const WR = .4;          // wheel radius
const WF = 1.6, WB = -1.65; // axles (front +z)

export function createVan(){
  const root = new THREE.Group();
  root.name = 'van';
  const B = new Builder();
  const paint = mat('vanPaint', [.6, .64, .72]);
  const paintDk = mat('vanSeam', [.24, .26, .3]);
  const grime = mat('vanGrime', [.4, .4, .42]);
  const glass = mat('carGlass', [.03, .035, .045]);
  const black = mat('carBlack', [.02, .02, .02]);
  const chrome = mat('chrome', [.62, .62, .63]);
  const alu = mat('alu', [.5, .51, .52]);
  const strap = mat('strap', [.24, .11, .04]);
  const amber = mat('amber', [.8, .35, .04]);
  const head = lampMat([.75, .75, .7], [1, .92, .75].map(v => v * 2.5));
  const tail = lampMat([.4, .02, .02], [1, .05, .03].map(v => v * 2.2));

  // the body: one side profile extruded across, wheel arches cut in
  const prof = [
    [-2.6, .42], [-2.6, 1.94], [-2.55, 2.0], [1.16, 2.0], [1.3, 1.96],
    [1.84, 1.34], [2.52, 1.22], [2.6, 1.14], [2.6, .45], [2.14, .45],
    ...arcPts(WF, .42, .53, 0, PI, 8).map(([z, y]) => [z, y]),
    [1.07, .42], [-1.12, .42],
    ...arcPts(WB, .42, .53, 0, PI, 8),
    [-2.18, .42],
  ];
  const bev = .07;
  B.add(root, paint, sideExtrude(prof, W, bev));
  // road grime: a slightly darker band along the bottom of each flank
  for (const s of [1, -1]){
    const band = [[-2.55, .5], [-2.55, .68], [2.55, .68], [2.55, .5]];
    const g = sideExtrude(band, .01); g.translate(s * (HW + .004), 0, 0);
    B.add(root, grime, g);
  }
  const SX = HW + .008; // just proud of the flank
  const side = (s, pts, m, d = .01) => { const g = sideExtrude(pts, d); g.translate(s * SX, 0, 0); B.add(root, m, g); };
  for (const s of [1, -1]){
    // the cab door window, its front edge raked with the screen
    side(s, [[.6, 1.45], [1.6, 1.45], [1.27, 1.86], [.6, 1.86]], glass);
    // shut lines: the cab door, the sliding door, a crease along the flank
    side(s, [[.5, .5], [.53, .5], [.53, 1.92], [.5, 1.92]], paintDk);
    side(s, [[1.75, .52], [1.78, .52], [1.78, 1.36], [1.75, 1.36]], paintDk);
    side(s, [[-2.5, 1.0], [2.55, 1.0], [2.55, 1.025], [-2.5, 1.025]], paintDk);
    side(s, [[-.95, .5], [-.92, .5], [-.92, 1.92], [-.95, 1.92]], paintDk);
    // door handle
    side(s, [[.3, 1.32], [.46, 1.32], [.46, 1.36], [.3, 1.36]], black, .03);
    // the mirror on its arms
    B.add(root, black, boxX(s * (HW + .14) - .02, s * (HW + .14) + .02, 1.36, 1.66, 1.45, 1.6));
    B.add(root, black, boxX(Math.min(s * HW, s * (HW + .14)), Math.max(s * HW, s * (HW + .14)), 1.4, 1.43, 1.5, 1.53));
    // amber side marker by the nose
    side(s, [[2.3, .9], [2.45, .9], [2.45, .96], [2.3, .96]], amber, .02);
    // tyre, hub: wheels are groups so they can turn
  }
  // the windscreen: a glass panel laid on the rake
  {
    const a = V(0, 1.95, 1.33), b = V(0, 1.36, 1.83);
    const L = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(.5);
    const ang = Math.atan2(a.z - b.z, a.y - b.y);
    const g = boxG(W - .3, L, .02);
    g.applyMatrix4(M4(0, mid.y, mid.z, ang, 0, 0));
    // push it out along the screen's normal
    g.translate(0, -Math.sin(ang) * .08, Math.cos(ang) * .08);
    B.add(root, glass, g);
  }
  // the front: grille between square lamps, indicators below, bumper with guards
  const FZ = 2.6 + bev;
  B.add(root, chrome, boxX(-.62, .62, .64, 1.02, FZ - .01, FZ + .01));
  B.add(root, black, boxX(-.56, .56, .68, .98, FZ, FZ + .02));
  for (let i = 0; i < 3; i++) B.add(root, chrome, boxX(-.56, .56, .73 + i * .09, .75 + i * .09, FZ + .01, FZ + .03));
  for (const s of [1, -1]){
    B.add(root, chrome, boxX(s * .82 - .16, s * .82 + .16, .76, 1.02, FZ - .01, FZ + .015));
    B.add(root, head, boxX(s * .82 - .12, s * .82 + .12, .8, .98, FZ, FZ + .03));
    B.add(root, amber, boxX(s * .82 - .12, s * .82 + .12, .66, .73, FZ, FZ + .03));
  }
  B.add(root, chrome, boxX(-HW - .03, HW + .03, .36, .58, FZ + .02, FZ + .16));
  for (const s of [1, -1]) B.add(root, black, boxX(s * .38 - .05, s * .38 + .05, .4, .62, FZ + .12, FZ + .2));
  // the back: split doors, hinges, handle, tail lamps, bumper
  const BZ = -2.6 - bev;
  B.add(root, paintDk, boxX(-.012, .012, .5, 1.92, BZ - .012, BZ + .01));
  for (const s of [1, -1]){
    for (const y of [.8, 1.65]) B.add(root, black, boxX(s * .9 - .05, s * .9 + .04, y - .05, y + .05, BZ - .03, BZ + .01));
    B.add(root, tail, boxX(s * .86 - .1, s * .86 + .1, .86, 1.2, BZ - .03, BZ + .01));
  }
  B.add(root, black, boxX(-.22, .02, 1.2, 1.24, BZ - .04, BZ + .01));
  B.add(root, chrome, boxX(-HW - .02, HW + .02, .36, .56, BZ - .14, BZ - .02));
  // underneath: a dark tray so the street doesn't show through
  B.add(root, black, boxX(-HW + .1, HW - .1, .2, .45, -2.5, 2.5));
  // roof rack: three hoops on short legs, a rail down each side
  const RY = 2.0 + bev;
  for (const z of [1.0, -.6, -2.2]){
    for (const s of [1, -1]) B.add(root, black, boxX(s * .93 - .04, s * .93 + .04, RY, RY + .14, z - .04, z + .04));
    B.add(root, black, boxX(-.98, .98, RY + .14, RY + .2, z - .04, z + .04));
  }
  for (const s of [1, -1]) B.add(root, alu, boxX(s * .95 - .03, s * .95 + .03, RY + .2, RY + .26, -2.4, 1.2));
  // two extension ladders side by side, each with its shorter fly on top
  const ladder = (xc, y, z0, z1, hw) => {
    for (const s of [1, -1]) B.add(root, alu, boxX(xc + s * hw - .03, xc + s * hw + .03, y, y + .09, z0, z1));
    for (let z = z0 + .14; z < z1 - .05; z += .28) B.add(root, alu, boxX(xc - hw, xc + hw, y + .03, y + .06, z - .02, z + .02));
  };
  for (const xc of [-.45, .45]){
    ladder(xc, RY + .26, -2.55, 1.35, .19);
    ladder(xc, RY + .35, -2.1, .9, .16);
  }
  // brown straps over the ladders at the hoops
  for (const z of [1.0, -.6, -2.2]) B.add(root, strap, boxX(-.7, .7, RY + .44, RY + .47, z - .06, z + .06));
  for (const z of [1.0, -.6, -2.2]) for (const s of [1, -1]) B.add(root, strap, boxX(s * .68 - .02, s * .68 + .02, RY + .2, RY + .46, z - .06, z + .06));

  // wheels
  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = wheel(B, black, chrome, WR, .26, s, .22);
    g.position.set(s * (HW - .14), WR, z);
    root.add(g);
    wheels.push(g);
  }
  const tris = B.finish();

  // halos for the lamps
  const lamps = { head: [V(.82, .89, FZ + .05), V(-.82, .89, FZ + .05)], tail: [V(.86, 1.03, BZ - .05), V(-.86, 1.03, BZ - .05)], aim: V(0, -.4, 12) };
  for (const p of lamps.head) p.z += .2;
  for (const p of lamps.tail) p.z -= .15;
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .8, [1, .92, .75].map(v => v * 1.6)]),
    ...lamps.tail.map(p => [p, .55, [1, .08, .04].map(v => v * .9)]),
  ]);
  root.add(glow);
  root.userData = { tris, lamps, glow, size: { length: 5.4, width: W, height: 2.48 } };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.07 + .93 * L);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
