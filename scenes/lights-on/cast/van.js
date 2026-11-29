// The plumber's van, after the owner's van sheets and the illustration: a
// pale grey-blue late-70s American full-size cargo van with no badges and
// blank sides (no lettering anywhere). A short sloping bonnet and a stepped
// nose; a boxy body with a soft rounded roof and a raised swage line down the
// flank; flared arches over steel wheels with hubcaps; chrome bumpers, the
// front one with two black guards; a square grille of bars between square
// headlamps, amber indicators under them; big rectangular mirrors on struts;
// a raked screen with wipers; twin rear doors on hinges with a handle, tall
// tail lamps either side; a band of road grime along the sills. On the roof
// rack: a ladder, a bundle of long pipes along each side and two big round
// duct fittings, roped down. ~5.5 long, 2.0 wide, 1.82 to the roof.
//
// update({ lights, wheels, doors })
//   lights: 0..1, headlamps and tail lamps (and their halos)
//   wheels: distance travelled; the wheels turn by it
//   doors:  { driver, passenger, rear } each 0 shut .. 1 open. The driver's
//           door is on the van's left (+x), the passenger's on its right
//           (-x); both hinge on their front edge. The two rear doors hinge on
//           their outer edges and swing out to the sides together.
// object.userData.doors: the four door groups { driver, passenger, rearL,
// rearR }, each pivoting about y at its hinge. object.userData.lamps:
// headlamp and tail lamp positions and an aim point in the van's own space.
import * as THREE from 'three';
import { Builder, mat, lampMat, M4, boxX, boxG, cylG, lathe, tubeG, sideExtrude, arcPts, glowPoints, V } from './common.js';

const PI = Math.PI;
const W = 2.0, HW = W / 2;   // body width
const WR = .37;              // wheel radius
const WF = 1.92, WB = -1.57; // axles (front +z)
const AR = .46;              // wheel arch radius (centred on the axle)
const SILL = .4;             // underside of the body
const BELT = 1.0;            // top of the lower body (the swage line)
const ROOF = 1.82;
const FZ = 2.58, BZ = -2.6;  // front and rear faces
// the doors: front doors hinge at z FD1 and reach back to FD0; the rear doors
// hinge at x = +-RD
const FD0 = .64, FD1 = 1.66, RD = .76;
const FRONT_OPEN = 1.15, REAR_OPEN = 1.95; // radians, fully open

// the upper body as a loft of rounded sections along z: [z, top, shoulder
// radius, half width], rear to front. Its sides carry straight on from the
// lower body; the bottom sits inside it. Smooth normals round the roof.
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
  // flat caps, front and back
  const cap = (ring, front) => {
    const c = new THREE.ShapeGeometry(new THREE.Shape(ring.pts.map(([x, y]) => new THREE.Vector2(x, y))));
    if (!front) c.rotateY(PI);
    c.translate(0, 0, ring.z);
    return c;
  };
  return [g, cap(rings[rings.length - 1], true), cap(rings[0], false)];
}

// a road-grime band with a ragged top edge, z0..z1 along a flank
function grimeBand(z0, z1, y0, y1, seed){
  const pts = [[z0, y0], [z1, y0]];
  const n = Math.max(2, Math.round((z1 - z0) / .12));
  for (let i = n; i >= 0; i--){
    const z = z0 + (z1 - z0) * i / n;
    pts.push([z, y1 + .018 * Math.sin(z * 7.3 + seed) + .01 * Math.sin(z * 19 + seed * 2.1)]);
  }
  return pts;
}

export function createVan(){
  const root = new THREE.Group();
  root.name = 'van';
  const B = new Builder();
  const paint = mat('vanPaint', [.56, .6, .7]);
  const paintDk = mat('vanSeam', [.22, .24, .28]);
  const grime = mat('vanGrime', [.36, .34, .33]);
  const glass = mat('carGlass', [.03, .035, .045]);
  const black = mat('carBlack', [.02, .02, .02]);
  const chrome = mat('chrome', [.62, .62, .63]);
  const steel = mat('vanWheel', [.3, .31, .33]);
  const alu = mat('alu', [.5, .51, .52]);
  const pipe = mat('vanPipe', [.2, .21, .23]);
  const duct = mat('vanDuct', [.42, .43, .45]);
  const rope = mat('vanRope', [.5, .43, .3]);
  const amber = mat('amber', [.8, .35, .04]);
  const head = lampMat([.75, .75, .7], [1, .92, .75].map(v => v * 2.5));
  const tail = lampMat([.4, .02, .02], [1, .05, .03].map(v => v * 2.2));

  // ------------------------------------------------------------ the body
  // the lower body: a side profile extruded across, the arches cut in. The
  // extrude's bevel grows the outline by bev, so the profile is drawn inside
  const bev = .04;
  const prof = [
    [BZ + bev, SILL + bev], [BZ + bev, BELT - bev], [FZ - bev, BELT - bev], [FZ - bev, SILL + bev],
    ...arcPts(WF, WR, AR + bev, Math.asin((SILL + bev - WR) / (AR + bev)), PI - Math.asin((SILL + bev - WR) / (AR + bev)), 10),
    ...arcPts(WB, WR, AR + bev, Math.asin((SILL + bev - WR) / (AR + bev)), PI - Math.asin((SILL + bev - WR) / (AR + bev)), 10),
  ];
  B.add(root, paint, sideExtrude(prof, W, bev));
  // the upper body: the roof rounds at the back, the screen rakes down to
  // the cowl, the bonnet slopes to the nose
  for (const g of loft([
    [BZ, ROOF - .14, .12, .985], [BZ + .06, ROOF - .03, .21, 1], [BZ + .16, ROOF, .22, 1],
    [1.38, ROOF, .22, 1], [1.46, ROOF - .05, .2, 1], [1.76, 1.3, .12, 1], [1.84, 1.28, .12, 1],
    [2.4, 1.11, .1, 1], [FZ, 1.04, .08, .98],
  ], BELT - .04)) B.add(root, paint, g);

  // the flanks: put a flat piece just proud of either side
  const SX = HW + .003;
  const side = (s, pts, m, d = .01, off = 0, g = root, m4) => {
    const e = sideExtrude(pts, d); e.translate(s * (SX + off + d / 2), 0, 0);
    B.add(g, m, e, m4);
  };
  for (const s of [1, -1]){
    // the door openings, dark behind the doors
    side(s, [[FD0 + .02, .47], [1.4, .47], [1.45, .6], [1.58, .8], [1.64, .94], [1.64, 1.27], [1.37, 1.64], [FD0 + .02, 1.64]], black, .004, -.002);
    // the raised swage line down the flank (and on the nose), a dark crease
    // under it
    for (const [z0, z1] of [[BZ + .06, FD0 - .03], [1.7, FZ - .08]]){
      side(s, [[z0, BELT - .035], [z1, BELT - .035], [z1, BELT - .005], [z0, BELT - .005]], paint, .018);
      side(s, [[z0, BELT - .05], [z1, BELT - .05], [z1, BELT - .038], [z0, BELT - .038]], paintDk, .012);
    }
    // grime along the sills, between the arches and at the ends
    side(s, grimeBand(BZ + .05, WB - AR - .05, SILL + .01, .56, 1 + s), grime, .006);
    side(s, grimeBand(WB + AR + .05, FD0 - .03, SILL + .01, .6, 2 + s), grime, .006);
    side(s, grimeBand(WF + AR + .04, FZ - .04, SILL + .01, .55, 3 + s), grime, .006);
    // flared arches: a lip round each, proud of the flank (the front one
    // stops short of the door)
    for (const [z, a1] of [[WF, .62 * PI], [WB, .94 * PI]]){
      const o = arcPts(z, WR, AR + .06, .04 * PI, a1, 9), i = arcPts(z, WR, AR, .04 * PI, a1, 9).reverse();
      side(s, [...o, ...i], paint, .03);
    }
    // a dark liner inside each arch so the street doesn't show through
    for (const z of [WF, WB]){
      const g = sideExtrude([[z + AR, SILL - .02], ...arcPts(z, WR, AR, 0, PI, 8).slice(1, -1), [z - AR, SILL - .02]], .02);
      g.translate(s * .7, 0, 0);
      B.add(root, black, g);
    }
    // amber marker on the front wing
    side(s, [[2.28, .84], [2.44, .84], [2.44, .9], [2.28, .9]], amber, .015);
    // the mirror: a tall chrome head out on two struts from the A pillar
    B.add(root, chrome, boxX(s * 1.2 - .03, s * 1.2 + .03, 1.2, 1.5, 1.47, 1.63));
    B.add(root, black, boxX(s * 1.2 - .035, s * 1.2 + .035, 1.23, 1.47, 1.465, 1.475));
    B.add(root, chrome, tubeG(V(s * HW, 1.26, 1.6), V(s * 1.18, 1.3, 1.55), .012, 4));
    B.add(root, chrome, tubeG(V(s * HW, 1.48, 1.62), V(s * 1.18, 1.44, 1.55), .012, 4));
    // a gutter along the roof edge
    B.add(root, paintDk, boxX(s * (HW - .02) - .015, s * (HW - .02) + .015, ROOF - .2, ROOF - .17, BZ + .1, 1.4));
  }

  // the screen: glass laid on the rake, wipers parked along its foot
  {
    const a = V(0, 1.723, 1.49), b = V(0, 1.347, 1.73);
    const L = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(.5);
    const ang = Math.atan2(a.z - b.z, a.y - b.y);
    const g = boxG(W - .34, L, .02);
    g.applyMatrix4(M4(0, mid.y, mid.z, ang, 0, 0));
    g.translate(0, -Math.sin(ang) * .008, Math.cos(ang) * .008);
    B.add(root, glass, g);
    for (const x of [-.12, .58]) B.add(root, black, tubeG(V(x, 1.37, 1.735), V(x - .52, 1.4, 1.715), .014, 4));
  }

  // ------------------------------------------------------------ the front
  const F = FZ;
  // grille: a chrome surround, black behind, a grid of bars
  B.add(root, chrome, boxX(-.6, .6, .56, .92, F - .01, F + .02));
  B.add(root, black, boxX(-.55, .55, .6, .88, F, F + .025));
  for (let i = 0; i < 4; i++) B.add(root, chrome, boxX(-.55, .55, .63 + i * .07, .65 + i * .07, F + .015, F + .035));
  for (let i = -3; i <= 3; i++) B.add(root, chrome, boxX(i * .156 - .01, i * .156 + .01, .6, .88, F + .015, F + .033));
  for (const s of [1, -1]){
    // square headlamp in a chrome bezel, the amber indicator under it
    B.add(root, chrome, boxX(s * .8 - .17, s * .8 + .17, .68, .92, F - .01, F + .02));
    B.add(root, head, boxX(s * .8 - .12, s * .8 + .12, .71, .89, F, F + .03));
    B.add(root, amber, boxX(s * .8 - .13, s * .8 + .13, .58, .66, F - .005, F + .025));
  }
  // the bumper across the foot of the nose, under the grille line, standing
  // a few cm proud and wrapping round the corners; two black guards on it
  // (it starts inside the nose: the body's bevel pulls its sides in)
  B.add(root, chrome, boxX(-HW - .03, HW + .03, .37, .55, F - .06, F + .07));
  for (const s of [1, -1]) B.add(root, chrome, boxX(s * (HW + .005) - .025, s * (HW + .005) + .025, .37, .55, F - .17, F - .06));
  for (const s of [1, -1]) B.add(root, black, boxX(s * .42 - .04, s * .42 + .04, .33, .6, F + .03, F + .12));
  // a dark valance tucked in under it
  B.add(root, black, boxX(-HW + .08, HW - .08, .3, .38, F - .2, F - .02));

  // ------------------------------------------------------------ the back
  // the opening behind the rear doors, tall tail lamps on the corner posts
  B.add(root, black, boxX(-RD + .02, RD - .02, .6, 1.58, BZ - .006, BZ));
  for (const s of [1, -1]){
    B.add(root, chrome, boxX(s * .885 - .1, s * .885 + .1, .66, 1.04, BZ - .02, BZ));
    B.add(root, tail, boxX(s * .885 - .08, s * .885 + .08, .69, 1.01, BZ - .035, BZ));
    // the hinges, two on each outer edge
    for (const y of [.74, 1.42]) B.add(root, black, boxX(s * RD - .03, s * RD + .03, y - .035, y + .035, BZ - .05, BZ - .005));
  }
  // the rear bumper under the doors, a few cm proud of the back
  B.add(root, chrome, boxX(-HW - .02, HW + .02, .36, .54, BZ - .07, BZ + .05));
  // underneath: a dark tray so the street doesn't show through
  B.add(root, black, boxX(-.7, .7, .3, .45, BZ + .1, FZ - .1));

  // ------------------------------------------------------------ the roof
  // a rack on six legs, a rail down each side
  const RY = ROOF + .1;
  for (const z of [1.1, -.55, -2.15]){
    for (const s of [1, -1]) B.add(root, black, boxX(s * .8 - .03, s * .8 + .03, ROOF - .03, RY, z - .03, z + .03));
    B.add(root, black, boxX(-.95, .95, RY, RY + .05, z - .035, z + .035));
  }
  for (const s of [1, -1]) B.add(root, alu, tubeG(V(s * .92, RY + .07, -2.4), V(s * .92, RY + .07, 1.35), .035, 6));
  // a ladder down the middle
  const LY = RY + .05;
  for (const s of [1, -1]) B.add(root, alu, boxX(s * .24 - .025, s * .24 + .025, LY, LY + .07, -2.5, 1.3));
  for (let z = -2.35; z < 1.25; z += .3) B.add(root, alu, boxX(-.24, .24, LY + .02, LY + .05, z - .018, z + .018));
  // pipes in two bundles, one along each side, of different lengths
  const PR = .055;
  const pipes = [
    [-.74, 0, -2.6, 1.8], [-.62, 0, -2.35, 1.62], [-.5, 0, -2.7, 1.92], [-.68, 1, -2.45, 1.7], [-.56, 1, -2.2, 1.55],
    [.5, 0, -2.55, 1.75], [.62, 0, -2.7, 1.9], [.74, 0, -2.3, 1.6], [.56, 1, -2.5, 1.84], [.68, 1, -2.2, 1.5],
  ];
  for (const [x, row, z0, z1] of pipes){
    const y = RY + .05 + PR + row * PR * 1.75;
    B.add(root, pipe, tubeG(V(x, y, z0), V(x, y, z1), PR, 7));
    // the open ends, dark
    for (const z of [z0 - .004, z1 + .004]) B.add(root, black, tubeG(V(x, y, z - .002), V(x, y, z + .002), PR * .72, 7));
  }
  // two big round duct fittings sitting on the ladder, tipped a little
  const ring = lathe([[.24, 0], [.3, 0], [.3, .24], [.24, .24], [.24, 0]], 14);
  B.add(root, duct, ring.clone(), M4(-.12, LY + .06, .45, .28, 0, .1));
  B.add(root, duct, ring, M4(.16, LY + .06, -.25, -.22, 0, -.14));
  // rope: over each bundle at three places, and in an X over each fitting
  // down to the rails
  const RT = RY + .05 + PR * 3.8, RL = RY + .07;
  for (const z of [1.3, -1.0, -2.3]) for (const s of [1, -1]){
    B.add(root, rope, tubeG(V(s * .9, RL, z), V(s * .8, RT, z), .012, 4));
    B.add(root, rope, tubeG(V(s * .8, RT, z), V(s * .44, RT, z), .012, 4));
    B.add(root, rope, tubeG(V(s * .44, RT, z), V(s * .4, RY + .05, z), .012, 4));
  }
  for (const [fx, fz] of [[-.12, .45], [.16, -.25]]) for (const s of [1, -1]) for (const d of [1, -1])
    B.add(root, rope, tubeG(V(s * .9, RL, fz + d * .5), V(fx + s * .12, LY + .31, fz), .012, 4));

  // ------------------------------------------------------------ the doors
  const doors = {};
  const pivot = (name, x, z) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'van-door-' + name; root.add(g); doors[name] = g; return g; };
  // front doors: a slab following the arch at the front foot and the screen
  // pillar at the top, the window, a handle, the swage, grime
  const doorPts = [[FD0, .45], [1.41, .45], [1.46, .58], [1.6, .78], [1.66, .92], [FD1, 1.28], [1.38, 1.66], [FD0, 1.66]];
  for (const [s, name] of [[1, 'driver'], [-1, 'passenger']]){
    const g = pivot(name, s * HW, FD1), m4 = M4(-s * HW, 0, -FD1);
    side(s, doorPts, paint, .03, .004, g, m4);
    const o = .034;
    side(s, [[FD0 + .08, 1.24], [1.55, 1.24], [1.28, 1.59], [FD0 + .08, 1.59]], glass, .006, o, g, m4);
    side(s, [[FD0 + .03, BELT - .035], [FD1 - .02, BELT - .035], [FD1 - .02, BELT - .005], [FD0 + .03, BELT - .005]], paint, .018, o, g, m4);
    side(s, [[FD0 + .03, BELT - .05], [FD1 - .02, BELT - .05], [FD1 - .02, BELT - .038], [FD0 + .03, BELT - .038]], paintDk, .012, o, g, m4);
    side(s, grimeBand(FD0 + .01, 1.4, .46, .6, 5 + s), grime, .006, o, g, m4);
    side(s, [[FD0 + .06, 1.1], [FD0 + .2, 1.1], [FD0 + .2, 1.135], [FD0 + .06, 1.135]], chrome, .025, o, g, m4);
  }
  // rear doors: plain slabs with a seam round a pressed panel, grime at the
  // foot, the handle on the left-hand one
  for (const [s, name] of [[1, 'rearL'], [-1, 'rearR']]){
    const g = pivot(name, s * RD, BZ), m4 = M4(-s * RD, 0, -BZ);
    const x0 = s * .006, x1 = s * (RD - .004), lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    B.add(g, paint, boxX(lo, hi, .6, 1.6, BZ - .036, BZ - .006), m4);
    const p0 = s * .1, p1 = s * (RD - .1), plo = Math.min(p0, p1), phi = Math.max(p0, p1), z = BZ - .04;
    for (const [a, b, c, d] of [[plo, phi, .72, .735], [plo, phi, 1.47, 1.485], [plo, plo + .015, .72, 1.485], [phi - .015, phi, .72, 1.485]]) B.add(g, paintDk, boxX(a, b, c, d, z, z + .006), m4);
    // (drawn mirrored, then turned to face the back)
    const sh = new THREE.ShapeGeometry(new THREE.Shape(grimeBand(.01, RD - .01, .61, .68, 7 + s).map(([u, y]) => new THREE.Vector2(-s * u, y))));
    sh.rotateY(PI);
    sh.translate(0, 0, BZ - .0365);
    B.add(g, grime, sh, m4);
    if (s < 0) B.add(g, chrome, boxX(-.24, -.06, 1.12, 1.155, BZ - .065, BZ - .036), m4);
  }

  // ------------------------------------------------------------ the wheels
  // steel wheels: a tyre, a pressed steel disc with a ring of holes (so the
  // turn shows), a domed chrome hubcap
  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = new THREE.Group();
    const t = cylG(WR, WR, .24, 16); t.rotateZ(PI / 2); B.add(g, black, t);
    const d = cylG(.22, .22, .246, 12); d.rotateZ(PI / 2); B.add(g, steel, d);
    const h = lathe([[.095, 0], [.088, .018], [.055, .034], [0, .038]], 10); h.rotateZ(-s * PI / 2); h.translate(s * .123, 0, 0); B.add(g, chrome, h);
    for (let i = 0; i < 8; i++){
      const a = i / 8 * 2 * PI;
      B.add(g, black, boxG(.01, .04, .04), M4(s * .124, .175 * Math.cos(a), .175 * Math.sin(a), a, 0, 0));
    }
    g.position.set(s * (HW - .14), WR, z);
    root.add(g);
    wheels.push(g);
  }
  const tris = B.finish();

  // halos for the lamps
  const lamps = { head: [V(.8, .8, F + .2), V(-.8, .8, F + .2)], tail: [V(.885, .85, BZ - .2), V(-.885, .85, BZ - .2)], aim: V(0, -.4, 12) };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .8, [1, .92, .75].map(v => v * 1.6)]),
    ...lamps.tail.map(p => [p, .55, [1, .08, .04].map(v => v * .9)]),
  ]);
  root.add(glow);
  root.userData = { tris, lamps, glow, doors, size: { length: 5.5, width: W, height: ROOF } };

  const c01 = x => Math.max(0, Math.min(1, x || 0));
  function update(st = {}){
    const L = c01(st.lights);
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.07 + .93 * L);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
    const dr = st.doors || {};
    // each door's free edge swings outward: rotation -side * angle
    doors.driver.rotation.y = -FRONT_OPEN * c01(dr.driver);
    doors.passenger.rotation.y = FRONT_OPEN * c01(dr.passenger);
    doors.rearL.rotation.y = -REAR_OPEN * c01(dr.rear);
    doors.rearR.rotation.y = REAR_OPEN * c01(dr.rear);
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
