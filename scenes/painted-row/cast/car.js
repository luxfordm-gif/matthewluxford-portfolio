// The little car bringing the tree home: a round two-door in pale blue with
// a cream roof, chrome bumpers, round headlamps and white-wall wheels, and a
// fir tied on a roof rack with red ribbon and a bow. ~3.4 long, 1.55 wide,
// ~1.95 to the top of the tree. Faces +z, origin on the ground at its middle.
//
// update({ lights, wheels })
//   lights: 0..1, headlamps and tail lamps (and their halos)
//   wheels: distance travelled; the wheels turn by it
import * as THREE from 'three';
import { Builder, mat, lampMat, boxX, cylG, rodG, sideExtrude, arcPts, wheel, glowPoints, V, lerp } from '../../lights-on/cast/common.js';
import { snowyColours } from '../../kit/geo.js';
import { rng } from '../../kit/tex.js';

const PI = Math.PI;
const W = 1.55, HW = W / 2;
const WR = .29, WF = 1.05, WB = -1.05;
const WAIST = .92, ROOF = 1.4;
const half = y => (HW - .08) * lerp(1, .78, Math.max(0, Math.min(1, (y - WAIST) / (ROOF - WAIST))));

export function createCar(){
  const root = new THREE.Group();
  root.name = 'tree-car';
  const B = new Builder();
  const blue = mat('treeCarBlue', [.3, .48, .68]);
  const cream = mat('treeCarCream', [.8, .76, .66]);
  const glass = mat('treeCarGlass', [.03, .04, .05]);
  const black = mat('treeCarBlack', [.02, .02, .022]);
  const chrome = mat('treeCarChrome', [.7, .72, .75]);
  const ribbon = mat('treeCarRibbon', [.6, .03, .03]);
  const trunkM = mat('treeCarTrunk', [.2, .12, .07]);
  const head = lampMat([.8, .8, .74], [1, .92, .75].map(v => v * 2.5));
  const tail = lampMat([.3, .02, .02], [1, .08, .04].map(v => v * 1.6));

  // the body: a round side profile, arches cut, extruded across with a
  // chamfer so the edges catch the light
  const prof = [
    [-1.6, .3], [-1.68, .48], [-1.66, .66], [-1.56, .82], [-1.36, WAIST],
    [.55, WAIST + .03], [1.05, .9], [1.38, .82], [1.58, .68], [1.68, .5], [1.64, .3],
    ...arcPts(WF, .3, .37, 0, PI, 8), [-.68, .27],
    ...arcPts(WB, .3, .37, 0, PI, 8),
  ];
  B.add(root, blue, sideExtrude(prof, W, .08));
  // the glasshouse: round at the back, leaning in
  {
    const gh = sideExtrude([[-1.36, WAIST - .02], [.55, WAIST + .02], [.12, ROOF - .02], [-.92, ROOF], [-1.22, 1.22]], W - .16);
    const p = gh.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, Math.sign(p.getX(i)) * half(p.getY(i)));
    gh.computeVertexNormals();
    B.add(root, glass, gh);
  }
  // the cream roof and pillars
  B.add(root, cream, sideExtrude([[-.98, ROOF - .04], [.16, ROOF - .04], [.1, ROOF + .04], [-.9, ROOF + .05]], half(ROOF) * 2 + .06, .03));
  for (const s of [1, -1]){
    const x = y => s * (half(y) + .012);
    B.add(root, cream, rodG(V(x(WAIST), WAIST + .02, .52), V(x(ROOF), ROOF - .02, .12), .04, 5));
    B.add(root, cream, rodG(V(x(WAIST), WAIST, -.32), V(x(ROOF), ROOF - .02, -.32), .045, 5));
    B.add(root, cream, rodG(V(x(WAIST), WAIST, -1.3), V(x(1.22), 1.22, -1.2), .05, 5));
    B.add(root, cream, rodG(V(x(1.22), 1.22, -1.2), V(x(ROOF), ROOF - .02, -.92), .05, 5));
    // a chrome strip along the waist and a door handle
    B.add(root, chrome, boxX(Math.min(s * HW, s * (HW + .02)), Math.max(s * HW, s * (HW + .02)), .62, .65, -1.5, 1.5));
    B.add(root, chrome, boxX(Math.min(s * HW, s * (HW + .03)), Math.max(s * HW, s * (HW + .03)), .76, .79, -.5, -.36));
  }
  // nose and tail: round lamps in chrome rings, bumpers, a small grille
  const FZ = 1.64, RZ = -1.66;
  for (const s of [1, -1]){
    const ring = cylG(.13, .13, .08, 12); ring.rotateX(PI / 2); ring.translate(s * .5, .62, FZ - .06);
    B.add(root, chrome, ring);
    const lens = cylG(.1, .1, .1, 12); lens.rotateX(PI / 2); lens.translate(s * .5, .62, FZ - .03);
    B.add(root, head, lens);
    const tl = cylG(.07, .07, .06, 8); tl.rotateX(PI / 2); tl.translate(s * .55, .62, RZ + .02);
    B.add(root, tail, tl);
  }
  for (const z of [FZ + .06, RZ - .04]){
    B.add(root, chrome, rodG(V(-HW + .02, .34, z), V(HW - .02, .34, z), .045, 6));
    for (const s of [1, -1]) B.add(root, chrome, rodG(V(s * (HW - .02), .34, z), V(s * (HW + .02), .34, z - Math.sign(z) * .25), .045, 6));
  }
  B.add(root, chrome, boxX(-.18, .18, .42, .5, FZ - .03, FZ + .02));
  B.add(root, black, boxX(-HW + .1, HW - .1, .14, .28, -1.5, 1.5));
  // the roof rack
  for (const z of [-.72, .02]){
    B.add(root, black, boxX(-half(ROOF) - .04, half(ROOF) + .04, ROOF + .05, ROOF + .09, z - .03, z + .03));
    for (const s of [1, -1]) B.add(root, black, boxX(s * half(ROOF) - .03, s * half(ROOF) + .03, ROOF, ROOF + .09, z - .04, z + .04));
  }

  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = wheel(B, black, chrome, WR, .19, s, .17);
    // a white wall
    for (const sx of [-1, 1]){
      const ww = new THREE.TorusGeometry(WR * .74, .04, 4, 16); ww.rotateY(PI / 2); ww.translate(sx * .1, 0, 0);
      B.add(g, cream, ww);
    }
    g.position.set(s * (HW - .12), WR, z);
    root.add(g);
    wheels.push(g);
  }

  // the tree: three overlapping cones lying along the roof, the top
  // forward, snow on their tops, the trunk out the back, tied down with
  // red ribbon and a bow on top
  const r = rng(77);
  const treeM = new THREE.MeshLambertMaterial({ vertexColors: true });
  treeM.name = 'cast:treeCarFir';
  const TY = ROOF + .42;
  // tiers along its length, widest at the butt, each a short drooping cone
  // pointing forward, ragged at the tips
  const tiers = 7;
  for (let k = 0; k < tiers; k++){
    const u = k / (tiers - 1), rad = .5 - .36 * u, len = .62 - .18 * u, z = -1.0 + 2.05 * u;
    const g = new THREE.ConeGeometry(rad, len, 11, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++){
      if (p.getY(i) > -len / 2 + 1e-3) continue;
      const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + .18 * Math.sin(a * 11 + k) * (r() * .6 + .4);
      p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); p.setY(i, p.getY(i) - .08);
    }
    g.rotateX(PI / 2);
    g.scale(1, .8, 1);
    g.computeVertexNormals();
    snowyColours(g, [.03, .1, .045], [.84, .87, .93], { lo: .45, hi: .8, amt: .95, rnd: r, vary: .35 });
    g.translate(0, TY - .04 * (1 - u), z);
    root.add(new THREE.Mesh(g, treeM));
  }
  const stump = cylG(.07, .07, .45, 6); stump.rotateX(PI / 2); stump.translate(0, TY - .05, -1.45);
  B.add(root, trunkM, stump);
  for (const z of [-.72, .02]){
    const rg = new THREE.TorusGeometry(.42, .028, 4, 14); rg.scale(1.05, .82, 1);
    rg.translate(0, TY - .03, z);
    B.add(root, ribbon, rg);
  }
  for (const s of [-1, 1]){
    const lp = new THREE.TorusGeometry(.1, .03, 4, 8); lp.scale(1.3, .8, .6); lp.rotateY(PI / 2);
    lp.translate(0, TY + .36, .02 + s * .12);
    B.add(root, ribbon, lp);
  }
  const tris = B.finish();
  for (const o of root.children) if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; }

  const lamps = { head: [V(.5, .62, FZ + .12), V(-.5, .62, FZ + .12)], tail: [V(.55, .62, RZ - .1), V(-.55, .62, RZ - .1)] };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .7, [1, .92, .75].map(v => v * 1.6)]),
    ...lamps.tail.map(p => [p, .45, [1, .08, .04].map(v => v * .8)]),
  ]);
  root.add(glow);
  root.userData = { tris, lamps, glow, size: { length: 3.4, width: W, height: TY + .5 } };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
