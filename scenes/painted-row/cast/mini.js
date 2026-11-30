// The Mini bringing the tree home, after Matthew's reference sheet (29 Nov
// 2026): a classic 1960s Mini in dark green with a cream roof. The body is
// lofted from rounded cross-sections (tumblehome at the sills and the waist,
// round corners in plan, the bonnet dropping to a round nose), the arches
// cut out of it with flared lips over 10-inch wheels pushed right out to the
// corners. Headlamps in humps on the wings, the moustache grille of thin
// bars, two spotlights on the bumper, chrome bumpers with overriders,
// upright tail lamps, chrome hubcaps, the external seams (a lip at the front
// of each door, along the sills and round the roof), a mirror on each door,
// and snow on the bonnet, the arches, the sills and the bumpers. A roof rack
// carries a round, bushy fir with snow on its top, tied down with three
// ropes and a big red bow at the front. Plates blank, no badges (no
// lettering anywhere on the site). ~3.08 long, 1.51 wide (the sheet's car is
// wider than tall), 1.32 to the roof, ~1.9 to the top of the tree. Faces +z, origin on the ground at its middle.
//
// update({ lights, wheels, doors })
//   lights: 0..1, headlamps, spotlights and tail lamps (and their halos)
//   wheels: distance travelled; the wheels turn by it
//   doors:  { driver: 0 shut .. 1 open (~70°) }, the driver's door on −x
//           (right-hand drive), hinged on its front edge
//
// object.userData: { tris, lamps, glow, size, doors: { driver }, tree,
//   ropes, treeSize }. `tree` is a Group with its origin at the tree's
//   centre (needles, stump, bow); `ropes` the three ropes, apart, so the
//   story can lift the tree off and hide them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, mat, lampMat, boxX, cylG, tubeG, lathe, ball, glowPoints, V, lerp } from '../../lights-on/cast/common.js';
import { snowyColours } from '../../kit/geo.js';
import { rng } from '../../kit/tex.js';

const PI = Math.PI;
const SNOW = [.84, .87, .93];

// ---------------------------------------------------------------- body plan
const HW = .755, W = HW * 2;           // the widest, half way up the flanks
const FZ = 1.45, RZ = -1.45;           // the body's nose and tail (bumpers beyond)
const RCF = .38, RCR = .32;             // round corners in plan, nose and tail
const WR = .26, TW = .15;              // 10-inch wheels
const WF = 1.02, WB = -1.04, WX = .645;  // axles (wheelbase 2.06), track
const AR = .335, AY = WR;              // arch radius and centre height
const WAIST = .835;
const DZ0 = .66, DZ1 = -.3, DY0 = .27; // the doors: front, rear edge, bottom
// tumblehome: the flank is widest half way up and tucks in to the sill and
// the waist
const hwY = y => HW - .31 * (y - .5) ** 2;

// a smooth curve through [x, y] keys (monotone cubic)
function curve(k){
  const n = k.length, m = k.map((_, i) => {
    const a = k[Math.max(i - 1, 0)], b = k[Math.min(i + 1, n - 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  for (let i = 1; i < n - 1; i++) if ((k[i][1] - k[i - 1][1]) * (k[i + 1][1] - k[i][1]) <= 0) m[i] = 0;
  return x => {
    if (x <= k[0][0]) return k[0][1];
    if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const [x0, y0] = k[i], [x1, y1] = k[i + 1], h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1];
  };
}
// the side profile: the top (boot, waist, scuttle, the bonnet sloping down
// to a round nose) and the underside
const topZ = curve([[RZ, .6], [RZ + .018, .695], [RZ + .06, .755], [RZ + .13, .792], [RZ + .23, .815], [-1.12, .83], [-.95, WAIST], [.7, WAIST + .004],
  [.8, .832], [1.0, .806], [FZ - .25, .772], [FZ - .13, .738], [FZ - .06, .708], [FZ - .02, .675], [FZ, .62]]);
const botZ = curve([[RZ, .27], [RZ + .03, .215], [RZ + .1, .19], [FZ - .1, .19], [FZ - .03, .215], [FZ, .27]]);
// the plan's round corners: the half width's share at z (1 in the middle)
function planW(z){
  const t = z > FZ - RCF ? (z - FZ + RCF) / RCF : z < RZ + RCR ? (RZ + RCR - z) / RCR : 0;
  return t <= 0 ? 1 : Math.pow(Math.max(0, 1 - t ** 4), .25);
}
// the body's side at (z, y), for things laid on it
const sideX = (z, y) => hwY(y) * planW(z);

// ---------------------------------------------------------------- the cabin
const ROOFY = 1.235;                   // the gutter; the roof's crown ~1.33
const hwG = y => lerp(.625, .47, (y - WAIST) / (ROOFY - WAIST));
const zfG = y => lerp(.76, .52, (y - WAIST) / (ROOFY - WAIST));
const zrG = y => lerp(-1.2, -1.0, (y - WAIST) / (ROOFY - WAIST));
const GRF = .07, GRR = .11;            // the cabin's corners in plan
const WIN0 = .858, WIN1 = 1.224;           // the windows' sill and head

// ---------------------------------------------------------------- geometry
// a loft through rings of points (each ring the same count, closed round)
function loft(rings, cap = false){
  const N = rings[0].length, pos = [], idx = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++){
    const a = i * N + j, b = i * N + (j + 1) % N, c = (i + 1) * N + j, d = (i + 1) * N + (j + 1) % N;
    idx.push(a, b, c, b, d, c);
  }
  if (cap){
    const last = rings[rings.length - 1], o = (rings.length - 1) * N, ci = pos.length / 3;
    const cpt = last.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / N);
    pos.push(cpt.x, cpt.y, cpt.z);
    for (let j = 0; j < N; j++) idx.push(o + j, o + (j + 1) % N, ci);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
// turn the triangles so the normals point out along `out` at the vertex
// furthest that way
function orient(g, out = V(1, 0, 0)){
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  let best = -Infinity, bi = 0;
  for (let i = 0; i < p.count; i++){ const d = p.getX(i) * out.x + p.getY(i) * out.y + p.getZ(i) * out.z; if (d > best){ best = d; bi = i; } }
  if (n.getX(bi) * out.x + n.getY(bi) * out.y + n.getZ(bi) * out.z < 0){
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3){ const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    g.index.needsUpdate = true;
    g.computeVertexNormals();
  }
  return g;
}
// a plan ring: a rounded rectangle at height y, front → right → back → left
function planRing(y, hx, zf, zr, rf, rr, na = 3){
  const pts = [];
  const arc = (cx, cz, r, a0, a1) => { for (let k = 0; k <= na; k++){ const a = a0 + (a1 - a0) * k / na; pts.push(V(cx + r * Math.cos(a), y, cz + r * Math.sin(a))); } };
  arc(hx - rf, zf - rf, rf, PI / 2, 0);
  arc(hx - rr, zr + rr, rr, 0, -PI / 2);
  arc(-hx + rr, zr + rr, rr, -PI / 2, -PI);
  arc(-hx + rf, zf - rf, rf, -PI, -3 * PI / 2);
  return pts;
}
// a polygon with its corners rounded (r each, or one per corner)
function roundPoly(c, r, n = 3){
  const out = [];
  for (let i = 0; i < c.length; i++){
    const p = new THREE.Vector2(...c[i]), a = new THREE.Vector2(...c[(i + c.length - 1) % c.length]), b = new THREE.Vector2(...c[(i + 1) % c.length]);
    const rr = Array.isArray(r) ? r[i] : r;
    const da = a.clone().sub(p).normalize(), db = b.clone().sub(p).normalize();
    const p0 = p.clone().addScaledVector(da, rr), p1 = p.clone().addScaledVector(db, rr);
    for (let k = 0; k <= n; k++){
      const t = k / n, q = p0.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(p1, t * t);
      out.push(q);
    }
  }
  return out;
}
// a flat shape laid on a surface: map(u, v) → Vector3, facing `out`
function laid(pts2, map, out, inset = 0){
  let pts = pts2;
  if (inset){
    const c = pts.reduce((s, p) => s.add(p), new THREE.Vector2()).multiplyScalar(1 / pts.length);
    pts = pts.map(p => p.clone().sub(c).multiplyScalar(1 - inset).add(c));
  }
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++){ const v = map(p.getX(i), p.getY(i)); p.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  if (g.attributes.normal.getX(0) * out.x + g.attributes.normal.getY(0) * out.y + g.attributes.normal.getZ(0) * out.z < 0){
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3){ const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    g.computeVertexNormals();
  }
  return g;
}
// a section swept along a path: path [{ p, n }] (n the outward normal, in
// plan), section [[out, up]] closed round
function sweep(path, sec){
  const rings = path.map(({ p, n }) => sec.map(([o, y]) => V(p.x + n.x * o, p.y + y, p.z + n.z * o)));
  const g = loft(rings);
  const mid = path[path.length >> 1];
  return orient(g, mid.n);
}
// a chain of thin rods through points
function polyRod(B, grp, m, pts, r, seg = 3){
  for (let i = 0; i < pts.length - 1; i++) B.add(grp, m, rod3(pts[i], pts[i + 1], r, seg));
}
// an open tube between two points, cheap, for seams and trim
function rod3(a, b, r, seg = 3){
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1, true);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  return g;
}

export function createMini(){
  const root = new THREE.Group();
  root.name = 'mini';
  const B = new Builder();
  const green = mat('miniGreen', [.01, .045, .024]);
  const seam = mat('miniSeam', [.003, .012, .007]);
  const cream = mat('miniCream', [.56, .5, .37]);
  const glass = mat('miniGlass', [.03, .035, .04]);
  const inside = mat('miniInside', [.008, .008, .009]);
  const well = mat('miniWell', [.012, .012, .013], { side: THREE.DoubleSide });
  const black = mat('miniBlack', [.015, .015, .016]);
  const chrome = mat('miniChrome', [.62, .64, .67]);
  const steel = mat('miniSteel', [.42, .43, .45]);
  const rack = mat('miniRack', [.02, .02, .022]);
  const plateB = mat('miniPlateBlack', [.02, .02, .02]);
  const plateY = mat('miniPlateYellow', [.75, .5, .05]);
  const amber = mat('miniAmber', [.8, .35, .04]);
  const rope = mat('miniRope', [.42, .27, .13]);
  const red = mat('miniRibbon', [.62, .03, .03]);
  const snow = mat('miniSnow', SNOW);
  const head = lampMat([.85, .82, .72], [1, .9, .7].map(v => v * 2.6));
  const spot = lampMat([.32, .32, .3], [1, .88, .66].map(v => v * 2.2));
  const tail = lampMat([.35, .02, .02], [1, .08, .04].map(v => v * 1.6));

  // ---------------------------------------------------------------- body
  // stations along the car: the round tail, the middle every ~.1 (with the
  // door edges on stations), the round nose
  const CAPN = 7, st = [];
  for (let i = 0; i <= CAPN; i++){
    const a = PI / 2 * (1 - i / CAPN);
    st.push([RZ + RCR - RCR * Math.sqrt(Math.sin(a)), Math.sqrt(Math.cos(a))]);
  }
  {
    const z0 = RZ + RCR, z1 = FZ - RCF, n = Math.round((z1 - z0) / .125);
    const mid = [];
    for (let i = 1; i < n; i++) mid.push(z0 + (z1 - z0) * i / n);
    for (const z of [DZ0, DZ1, WF + AR, WF - AR, WB + AR, WB - AR]) mid.push(z);
    mid.sort((a, b) => a - b);
    for (const z of mid) if (z - st[st.length - 1][0] > .035 && z1 - z > .035) st.push([z, 1]);
  }
  for (let i = 0; i <= CAPN; i++){
    const a = PI / 2 * i / CAPN;
    st.push([FZ - RCF + RCF * Math.sqrt(Math.sin(a)), Math.sqrt(Math.cos(a))]);
  }
  // each station's ring: a rounded section, tucked in by the tumblehome,
  // the top crowned a touch
  const rings = st.map(([z, w]) => {
    const b = botZ(z), t = topZ(z), H = t - b, hw = HW * w;
    const rb = Math.min(.08, hw * .9, H * .3), rt = Math.min(.14, hw * .9, H * .3);
    const half = [[0, b], [hw - rb, b]];
    for (const a of [-PI / 3, -PI / 6]) half.push([hw - rb + rb * Math.cos(a), b + rb + rb * Math.sin(a)]);
    const y0 = b + rb, y1 = t - rt;
    for (let k = 0; k <= 4; k++) half.push([hw, y0 + (y1 - y0) * k / 4]);
    for (const a of [PI / 6, PI / 3]) half.push([hw - rt + rt * Math.cos(a), y1 + rt * Math.sin(a)]);
    half.push([hw - rt, t], [(hw - rt) * .5, t], [0, t]);
    const tw = half.map(([x, y]) => {
      const crown = y > y1 + 1e-4 ? .014 * (1 - (x / Math.max(hw, 1e-3)) ** 2) : 0;
      return [x * hwY(y) / HW, y + crown];
    });
    const ring = tw.map(([x, y]) => V(x, y, z));
    for (let k = tw.length - 2; k >= 1; k--) ring.push(V(-tw[k][0], tw[k][1], z));
    return ring;
  });
  // snap the flank's points near each arch onto its circle, so the cut is
  // round
  for (const r of rings) for (const p of r){
    if (Math.abs(p.x) < .48) continue;
    for (const cz of [WF, WB]){
      const dz = p.z - cz, dy = p.y - AY, d = Math.hypot(dz, dy);
      if (d > AR - .05 && d < AR + .05 && d > 1e-4){ p.z = cz + dz * AR / d; p.y = AY + dy * AR / d; }
    }
  }
  const bodyG = orient(loft(rings)).toNonIndexed();
  // cut the arches out, and lift the driver's door skin off onto its own
  // hinge
  const HX = -sideX(DZ0, .5), HZ = DZ0;
  const door = new THREE.Group();
  door.position.set(HX, 0, HZ);
  root.add(door);
  {
    const p = bodyG.attributes.position.array, n = bodyG.attributes.normal.array;
    const keep = [[], []], drv = [[], []];
    for (let i = 0; i < p.length; i += 9){
      const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cy = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      if (cy < .23 && Math.abs(cz) < 1.38 && n[i + 1] + n[i + 4] + n[i + 7] < -2.4) continue;
      if (Math.abs(cx) > .48 && (Math.hypot(cz - WF, cy - AY) < AR - .004 || Math.hypot(cz - WB, cy - AY) < AR - .004)) continue;
      const isDoor = cx < -.56 && cz < DZ0 && cz > DZ1 && cy > DY0;
      const dst = isDoor ? drv : keep;
      for (let k = 0; k < 9; k++){ dst[0].push(isDoor ? p[i + k] - (k % 3 === 0 ? HX : k % 3 === 2 ? HZ : 0) : p[i + k]); dst[1].push(n[i + k]); }
    }
    const mk = ([pp, nn]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); return g; };
    B.add(root, green, mk(keep));
    B.add(door, green, mk(drv));
  }
  // the wheel wells, dark, so the cut never shows through the body
  for (const cz of [WF, WB]) for (const s of [1, -1]){
    const c = new THREE.CylinderGeometry(AR + .005, AR + .005, .34, 12, 1, true, -.35, PI + .7);
    c.rotateZ(PI / 2); c.translate(s * .58, AY, cz);
    B.add(root, well, c);
    const d = new THREE.CircleGeometry(AR + .005, 12, -.35, PI + .7);
    d.rotateY(PI / 2); d.translate(s * .41, AY, cz);
    B.add(root, well, d);
  }
  // the arch lips, flared, with snow lying along their tops
  for (const cz of [WF, WB]) for (const s of [1, -1]){
    const lip = new THREE.TorusGeometry(AR + .012, .032, 3, 12, PI + .36); lip.rotateZ(-.18); lip.scale(1, 1, 1.4); lip.rotateY(PI / 2);
    lip.translate(s * (hwY(.45) - .012), AY, cz);
    B.add(root, green, lip);
    const sn = new THREE.TorusGeometry(AR + .03, .026, 3, 8, PI * .62); sn.rotateZ(PI * .19); sn.scale(1, 1, 1.6); sn.rotateY(PI / 2);
    sn.translate(s * (hwY(.5) - .005), AY + .012, cz);
    B.add(root, snow, sn);
  }
  // the external seams: a lip down the front of each door, one along each
  // sill (snow on it), the door shut lines, a handle on each door
  for (const s of [1, -1]){
    const grp = s < 0 ? door : root, o = s < 0 ? V(-HX, 0, -HZ) : V();
    const at = (z, y, d = .004) => V(s * (sideX(z, y) + d), y, z).add(o);
    const ys = [.24, .36, .5, .64, .76, .84];
    polyRod(B, root, green, ys.map(y => V(s * (sideX(DZ0 + .03, y) + .008), y, DZ0 + .03)), .014);
    polyRod(B, grp, seam, ys.slice(1).map(y => at(DZ0 - .005, y)), .007);
    polyRod(B, grp, seam, ys.slice(1).map(y => at(DZ1, y)), .007);
    polyRod(B, grp, seam, [-.28, 0, .3, .64].map(z => at(z, DY0 + .005)), .007);
    B.add(root, green, tubeG(V(s * .7, .205, WB + AR + .03), V(s * .7, .205, WF - AR - .03), .016, 5));
    B.add(root, snow, boxX(s > 0 ? .665 : -.725, s > 0 ? .725 : -.665, .222, .236, WB + AR + .05, WF - AR - .05));
    // the handle at the door's back, the mirror at its front
    B.add(grp, chrome, boxX(-.012, .012, -.012, .012, -.07, .07), new THREE.Matrix4().makeTranslation(at(-.18, .77, .012)));
    const m0 = at(.56, .84, -.01), m1 = at(.54, .9, .13);
    B.add(grp, chrome, rod3(m0, m1, .012, 3));
    const mh = cylG(.048, .048, .03, 8); mh.rotateX(PI / 2); mh.translate(m1.x, m1.y + .025, m1.z - .015);
    B.add(grp, chrome, mh);
  }
  // behind the driver's door: a dark aperture in the body, and the door's
  // own inner panel
  B.add(root, inside, boxX(-.635, -.615, .24, .8, DZ1 - .03, DZ0 + .03));
  B.add(door, inside, boxX(-.69 - HX, -.68 - HX, .29, .78, DZ1 + .02 - HZ, DZ0 - .02 - HZ));

  // ---------------------------------------------------------------- cabin
  // green, its sides leaning in, the glass laid on as rounded panes
  {
    const lv = [.8, WAIST, 1.0, 1.12, ROOFY];
    B.add(root, green, orient(loft(lv.map(y => planRing(y, hwG(y), zfG(y), zrG(y), GRF, GRR)))));
  }
  // the windscreen in a chrome surround, near upright
  {
    const c = [[-(hwG(WIN0) - GRF - .03), WIN0], [hwG(WIN0) - GRF - .03, WIN0], [hwG(WIN1) - GRF - .03, WIN1], [-(hwG(WIN1) - GRF - .03), WIN1]];
    const map = d => (u, v) => V(u, v, zfG(v) + d);
    B.add(root, chrome, laid(roundPoly(c, .04), map(.004), V(0, .5, 1)));
    const ci = [[c[0][0] + .025, c[0][1] + .02], [c[1][0] - .025, c[1][1] + .02], [c[2][0] - .02, c[2][1] - .02], [c[3][0] + .02, c[3][1] - .02]];
    B.add(root, glass, laid(roundPoly(ci, .03), map(.007), V(0, .5, 1)));
  }
  // the big round rear window
  {
    const c = [[hwG(WIN0) - GRR - .025, WIN0 + .015], [-(hwG(WIN0) - GRR - .025), WIN0 + .015], [-(hwG(WIN1) - GRR - .015), WIN1 - .025], [hwG(WIN1) - GRR - .015, WIN1 - .025]];
    B.add(root, glass, laid(roundPoly(c, .09, 4), (u, v) => V(u, v, zrG(v) - .005), V(0, .4, -1)));
  }
  // the side windows: the door's, its front edge along the screen pillar,
  // and the rear quarter's, round at the back
  const sidePane = (s, z0, z1, d, r) => {
    const c = [[z1(WIN0), WIN0], [z0(WIN0), WIN0], [z0(WIN1), WIN1], [z1(WIN1), WIN1]];
    return laid(roundPoly(c, r), (u, v) => V(s * (hwG(v) + d), v, u), V(s, .3, 0));
  };
  const doorFront = y => zfG(y) - GRF - .055, doorBack = () => DZ1 + .05;
  const qFront = () => DZ1 - .05, qBack = y => zrG(y) + GRR + .06;
  for (const s of [1, -1]){
    B.add(root, glass, sidePane(s, doorFront, doorBack, .004, [.03, .03, .05, .03]));
    B.add(root, s < 0 ? inside : glass, sidePane(s, doorFront, doorBack, .002, [.03, .03, .05, .03]));
    B.add(root, glass, sidePane(s, qFront, qBack, .004, [.08, .03, .03, .1]));
  }
  // the driver's door carries its own glass in a slim frame
  {
    const g = sidePane(-1, doorFront, doorBack, .009, [.03, .03, .05, .03]);
    g.translate(-HX, 0, -HZ);
    B.add(door, glass, g);
    const pt = (z, y) => V(-(hwG(y) + .012) - HX, y, z - HZ);
    polyRod(B, door, green, [pt(doorFront(WIN0) + .02, WIN0), pt(doorFront(WIN1 + .008) + .02, WIN1 + .008), pt(doorBack() - .02, WIN1 + .008), pt(doorBack() - .02, WIN0)], .016);
  }
  // the cream roof, domed, overhanging the cabin a touch: its edge is the
  // gutter, the welded seam round it a fine line in the body colour
  {
    const hx = hwG(ROOFY) + .03, zf = zfG(ROOFY) + .04, zr = zrG(ROOFY) - .04;
    const lv = [[1.215, .03], [1.236, 0], [1.262, 0], [1.285, .025], [1.304, .08], [1.317, .22], [1.323, .4]];
    B.add(root, cream, orient(loft(lv.map(([y, d]) => planRing(y, hx - d, zf - d, zr + d, Math.max(.12 - d * .3, .04), Math.max(.2 - d * .3, .04), 3)), true), V(0, 1, 0)));
    const ring = planRing(ROOFY - .006, hwG(ROOFY - .006) + .006, zfG(ROOFY - .006) + .006, zrG(ROOFY - .006) - .006, GRF, GRR, 2);
    ring.push(ring[0]);
    polyRod(B, root, green, ring, .01, 4);
  }

  // ---------------------------------------------------------------- nose
  // the headlamps in humps on the wings, chrome rims; the sidelights under
  // them; the grille of thin bars in its moustache surround; two
  // spotlights on the bumper
  // the headlamps high in the tops of the wings, in pods that run back
  // along the wing tops and bulge forward past the grille, chrome rims
  const HL = { x: .5, y: .68, z: FZ + .06 };
  for (const s of [1, -1]){
    const pod = lathe([[.001, -.8], [.06, -.74], [.1, -.58], [.13, -.38], [.15, -.17], [.158, -.03], [.152, .01], [.135, .02]], 12);
    pod.rotateX(PI / 2); pod.translate(s * HL.x, HL.y, HL.z - .02);
    B.add(root, green, pod);
    const rim = new THREE.TorusGeometry(.137, .02, 3, 12); rim.translate(s * HL.x, HL.y, HL.z);
    B.add(root, chrome, rim);
    const lens = new THREE.SphereGeometry(.13, 12, 3, 0, 2 * PI, 0, PI * .3); lens.rotateX(PI / 2); lens.scale(1, 1, .9); lens.translate(s * HL.x, HL.y, HL.z - .1);
    B.add(root, head, lens);
    const sl = cylG(.036, .036, .04, 8); sl.rotateX(PI / 2); sl.translate(s * .56, .47, sideZ(.56, .47) + .015);
    B.add(root, amber, sl);
  }
  // the grille: a trapezoid wider at the top with round top corners, sat
  // lower than and between the lamps, horizontal slats, and the moustache
  // surround whose lower ends kick out under the lamps
  const GY0 = .37, GY1 = HL.y - .03, gw = y => lerp(.3, .4, (y - GY0) / (GY1 - GY0));
  {
    const z = FZ + .012;
    const shp = new THREE.Shape(roundPoly([[-gw(GY0), GY0], [gw(GY0), GY0], [gw(GY1), GY1], [-gw(GY1), GY1]], [.02, .02, .07, .07]));
    const g = new THREE.ExtrudeGeometry(shp, { depth: .05, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, z - .05);
    B.add(root, black, g);
    for (let k = 0; k < 7; k++){ const y = GY0 + .028 + k * (GY1 - GY0 - .06) / 6; B.add(root, chrome, rod3(V(-gw(y) + .02, y, z + .01), V(gw(y) - .02, y, z + .01), .008, 3)); }
    const sp = [V(-.46, GY0 - .012, z - .03), V(-.33, GY0 - .004, z + .012), V(-gw(GY0 + .1) - .02, GY0 + .1, z + .018), V(-gw(GY1 - .07) - .02, GY1 - .07, z + .02),
      V(-gw(GY1) + .03, GY1 + .016, z + .022), V(0, GY1 + .022, z + .025), V(gw(GY1) - .03, GY1 + .016, z + .022), V(gw(GY1 - .07) + .02, GY1 - .07, z + .02),
      V(gw(GY0 + .1) + .02, GY0 + .1, z + .018), V(.33, GY0 - .004, z + .012), V(.46, GY0 - .012, z - .03)];
    B.add(root, chrome, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 20, .019, 4, false));
  }
  // the bumpers: a chrome blade wrapping round each end, overriders, snow
  // along the top; spotlights on the front one, plates under/over them
  const bumperSec = [[0, -.04], [.03, -.036], [.045, 0], [.03, .036], [0, .04], [-.02, 0]];
  for (const f of [1, -1]){
    const E = f > 0 ? FZ : RZ, by = .3;
    // the blade stands ~.04 off the body and wraps back round the corners
    const path = [];
    for (let i = 0; i <= 12; i++){
      const u = -1 + 2 * i / 12, x = u * .76;
      const ax = Math.abs(x), zz = E + f * (.045 - .3 * Math.max(0, (ax - .52) / .24) ** 2.2);
      path.push({ p: V(x, by, zz), n: V(0, 0, f) });
    }
    for (let i = 0; i < path.length; i++){
      const a = path[Math.max(i - 1, 0)].p, b = path[Math.min(i + 1, path.length - 1)].p;
      const t = b.clone().sub(a).normalize();
      path[i].n = V(t.z, 0, -t.x).multiplyScalar(f);
      if (path[i].n.z * f < 0) path[i].n.multiplyScalar(-1);
    }
    B.add(root, chrome, sweep(path, bumperSec));
    for (const s of [1, -1]){
      B.add(root, chrome, rod3(V(s * .3, by - .09, E + f * .08), V(s * .3, by + .1, E + f * .08), .022, 4));
    }
    const sn = boxX(-.54, .54, by + .03, by + .055, E + f * .04, E + f * .085);
    B.add(root, snow, sn);
    for (const s of [1, -1]){
      const sn2 = boxX(-.09, .09, by + .03, by + .052, -.02, .02); sn2.rotateY(-s * f * .55); sn2.translate(s * .65, 0, E + f * .0);
      B.add(root, snow, sn2);
    }
  }
  for (const s of [1, -1]){
    const SZ = FZ + .1, SY = .47, SX = .19;
    const can = lathe([[.001, -.06], [.045, -.05], [.064, .0], [.062, .03]], 10); can.rotateX(PI / 2); can.translate(s * SX, SY, SZ);
    B.add(root, chrome, can);
    const sl = cylG(.053, .053, .01, 10); sl.rotateX(PI / 2); sl.translate(s * SX, SY, SZ + .03);
    B.add(root, spot, sl);
    B.add(root, chrome, tubeG(V(s * SX, SY - .055, SZ - .02), V(s * SX, .33, FZ + .06), .012, 4));
  }
  B.add(root, plateB, boxX(-.25, .25, .15, .245, FZ + .05, FZ + .065));
  // the tail: upright lamps on the corners, the boot lid's seam, its
  // handle, a blank yellow plate on the lid
  for (const s of [1, -1]){
    const x = .59, z = sideZ(x, .58, -1);
    const ang = Math.atan2(sideZ(x + .02, .58, -1) - sideZ(x - .02, .58, -1), .04);
    const bz = boxX(-.07, .07, -.13, .13, -.02, .015);
    B.add(root, chrome, bz, new THREE.Matrix4().compose(V(s * x, .58, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * ang, 0)), V(1, 1, 1)));
    const lr = boxX(-.058, .058, -.03, .118, -.03, 0);
    B.add(root, tail, lr, new THREE.Matrix4().compose(V(s * x, .58, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * ang, 0)), V(1, 1, 1)));
    const la = boxX(-.058, .058, -.118, -.04, -.03, 0);
    B.add(root, amber, la, new THREE.Matrix4().compose(V(s * x, .58, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * ang, 0)), V(1, 1, 1)));
  }
  {
    const z = RZ - .004;
    polyRod(B, root, seam, [V(-.42, .36, z + .01), V(-.44, .7, z + .02), V(-.38, .75, z + .045), V(.38, .75, z + .045), V(.44, .7, z + .02), V(.42, .36, z + .01), V(-.42, .36, z + .01)], .007);
    B.add(root, plateY, boxX(-.25, .25, .42, .52, z - .015, z + .01));
    B.add(root, chrome, boxX(-.1, .1, .58, .605, z - .03, z));
    for (let k = 0; k < 4; k++){
      const x = -.42 + .28 * k, zz = -1.24 + .04 * (k % 2);
      const g = new THREE.SphereGeometry(.11, 6, 2, 0, 2 * PI, 0, PI / 2); g.scale(1.3, .3, .9);
      g.translate(x, topZ(zz) + .008 * (1 - (x / .7) ** 2) - .006, zz);
      B.add(root, snow, g);
    }
  }
  // the undertray, dark
  B.add(root, black, boxX(-.5, .5, .12, .2, -1.3, 1.3));
  // snow lying on the bonnet's front and along the wings
  {
    const r0 = rng(31);
    for (let k = 0; k < 7; k++){
      const x = -.56 + 1.12 * k / 6, z = 1.08 + .2 * r0();
      const g = new THREE.SphereGeometry(.1 + .05 * r0(), 6, 2, 0, 2 * PI, 0, PI / 2); g.scale(1.5, .35, 1.2);
      g.translate(x, topZ(z) + .01 * (1 - (x / .7) ** 2) - .004, z);
      B.add(root, snow, g);
    }
  }

  // ---------------------------------------------------------------- wheels
  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = new THREE.Group();
    const tyre = lathe([[.155, -.072], [.225, -.078], [.255, -.05], [.26, 0], [.255, .05], [.225, .078], [.155, .072]], 12);
    tyre.rotateZ(PI / 2);
    B.add(g, black, tyre);
    const disc = cylG(.165, .165, .13, 12); disc.rotateZ(PI / 2);
    B.add(g, steel, disc);
    const cap = ball(.1, 8, 2, 0, 2 * PI, 0, PI / 2); cap.scale(1, .5, 1); cap.rotateZ(-s * PI / 2); cap.translate(s * .065, 0, 0);
    B.add(g, chrome, cap);
    for (let k = 0; k < 2; k++){
      const a = k * PI, h = boxX(-.006, .006, -.016, .016, -.016, .016);
      h.translate(s * .066, .135 * Math.cos(a), .135 * Math.sin(a));
      B.add(g, black, h);
    }
    g.position.set(s * WX, WR, z);
    root.add(g);
    wheels.push(g);
  }

  // ---------------------------------------------------------------- rack
  // a low black tray on short feet on the gutters, mostly under the tree
  const RHX = hwG(ROOFY) + .03;          // the roof's half width at the gutter
  const RX = RHX - .07, RY = 1.368, RZ0 = -.9, RZ1 = .38;
  for (const s of [1, -1]){
    B.add(root, rack, rod3(V(s * RX, RY, RZ0), V(s * RX, RY, RZ1), .013, 4));
    for (const z of [RZ0 + .05, RZ1 - .05]) B.add(root, rack, rod3(V(s * (RX + .03), ROOFY + .005, z), V(s * RX, RY, z), .012, 3));
  }
  for (const z of [RZ0, RZ0 + .43, RZ1 - .43, RZ1]) B.add(root, rack, rod3(V(-RX, RY, z), V(RX, RY, z), .011, 3));

  // ---------------------------------------------------------------- tree
  // a bushy mound a little longer than the roof: a flat base on the rack,
  // a gently peaked ridge along the top, sprays of needles lying out over
  // it like shingles, longer bough tips poking past the outline at the
  // ends, snow along the top, a big red bow low on the front
  const TR = { x: .39, y: .38, z: .86 }, TB = -.24;
  // the mound's surface for a unit direction (tree space)
  const mound = d => {
    const y = d.y >= 0 ? TR.y * Math.pow(d.y, .7) * (1 - .14 * Math.abs(d.x)) : Math.max(d.y * TR.y, TB * TR.y);
    return V(d.x * TR.x, y, d.z * TR.z);
  };
  const TC = V(0, RY + .012 - TB * TR.y, (zfG(ROOFY) + zrG(ROOFY)) / 2 - .02);
  const tree = new THREE.Group();
  tree.position.copy(TC);
  root.add(tree);
  let needles;
  {
    const r = rng(77);
    const treeM = new THREE.MeshLambertMaterial({ vertexColors: true });
    treeM.name = 'cast:miniFir';
    const geos = [];
    // a lumpy core, so no gaps show between the sprays
    const core = new THREE.IcosahedronGeometry(1, 1);
    {
      const p = core.attributes.position;
      for (let i = 0; i < p.count; i++){
        const v = V(p.getX(i), p.getY(i), p.getZ(i)).normalize();
        const m = mound(v).multiplyScalar(.82 + .08 * Math.sin(v.x * 9 + 1) * Math.sin(v.z * 7 + 2));
        p.setXYZ(i, m.x, Math.max(m.y, TB * TR.y), m.z);
      }
    }
    geos.push(core);
    const up = V(0, 1, 0), m4 = new THREE.Matrix4();
    // a flat diamond spray from `pos` pointing along `out`
    const spray = (pos, out, len, wid) => {
      const g = new THREE.OctahedronGeometry(1, 0);
      g.scale(wid, .03, len / 2);
      g.translate(0, 0, len / 2 - .02);
      const xa = new THREE.Vector3().crossVectors(up, out);
      if (xa.lengthSq() < 1e-4) xa.set(1, 0, 0);
      xa.normalize();
      g.applyMatrix4(m4.makeBasis(xa, new THREE.Vector3().crossVectors(out, xa), out));
      g.translate(pos.x, pos.y, pos.z);
      geos.push(g);
    };
    const NF = 140;
    for (let k = 0; k < NF; k++){
      const yy = 1 - 1.4 * (k + .5) / NF, rr = Math.sqrt(Math.max(0, 1 - yy * yy)), a = k * 2.39996 + r() * .4;
      const d = V(rr * Math.cos(a), yy, rr * Math.sin(a));
      const nrm = V(d.x / TR.x, d.y / TR.y, d.z / TR.z).normalize();
      const rad = V(d.x, 0, d.z);
      if (rad.lengthSq() < 1e-4) rad.set(r() - .5, 0, r() - .5);
      rad.normalize();
      const out = nrm.clone().multiplyScalar(.55 - .25 * Math.max(0, yy - .5)).addScaledVector(rad, .75).add(V((r() - .5) * .4, -.1 - .2 * Math.max(0, -yy + .3) - .1 * r(), (r() - .5) * .3)).multiply(V(.7, 1, 1)).normalize();
      spray(mound(d).multiplyScalar(.8 + .12 * r()), out, .14 + .09 * r(), .07 + .035 * r());
    }
    // bough tips poking out past the outline, most at the ends
    for (let k = 0; k < 26; k++){
      const end = k < 18, a = end ? (k % 2 ? 1 : -1) * PI / 2 + (r() - .5) * 1.2 : (k % 2 ? 1 : -1) * PI / 2 + (r() - .5) * 2.2, e = end ? -.1 + .55 * r() : .3 + .6 * r();
      const d = V(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
      const out = V(d.x * 1.2, d.y * .5 - .05, d.z).normalize();
      spray(mound(d).multiplyScalar(.86), out, .26 + .14 * r(), .045 + .02 * r());
    }
    // snow lying in lumps along the ridge
    for (let k = 0; k < 9; k++){
      const x = (r() - .5) * .5 * TR.x, z = (-.8 + 1.6 * k / 8 + (r() - .5) * .1) * TR.z;
      const d = V(x / TR.x, 0, z / TR.z); d.y = Math.sqrt(Math.max(.01, 1 - d.x * d.x - d.z * d.z));
      const g = new THREE.IcosahedronGeometry(1, 0);
      g.scale(.1 + .06 * r(), .04, .13 + .07 * r());
      g.rotateY(r() * PI);
      g.translate(x, mound(d.normalize()).y + .02, z);
      g.userData.snow = true;
      geos.push(g);
    }
    const list = geos.map(g => {
      const ng = g.index ? g.toNonIndexed() : g;
      ng.deleteAttribute('uv');
      ng.computeVertexNormals();
      if (g.userData.snow) snowyColours(ng, SNOW.map(v => v * .9), SNOW, { lo: .2, hi: .6, amt: 1, rnd: r, vary: .1 });
      else snowyColours(ng, [.035, .11, .05], SNOW, { lo: .82, hi: .97, amt: .9, rnd: r, vary: .5 });
      return ng;
    });
    needles = new THREE.Mesh(mergeGeometries(list, false), treeM);
    needles.name = 'miniFirNeedles';
    tree.add(needles);
    // the bow, big, low on the tree's front at the base, a little to the
    // right: two loops, the knot, two long tails hanging over the front of
    // the roof
    const bx = .1, by = TB * TR.y + .1, bz = TR.z * .95;
    for (const s of [-1, 1]){
      const lp = new THREE.SphereGeometry(1, 8, 5); lp.scale(.14, .08, .045); lp.rotateZ(s * .3);
      lp.translate(bx + s * .13, by + .04, bz);
      B.add(tree, red, lp);
      const tl = boxX(-.03, .03, -.14, .14, -.008, .008); tl.rotateZ(s * .22); tl.rotateX(-.18);
      tl.translate(bx + s * .055, by - .15, bz + .05);
      B.add(tree, red, tl);
    }
    const knot = ball(.048, 7, 5); knot.scale(1, 1.1, .8); knot.translate(bx, by + .01, bz + .03);
    B.add(tree, red, knot);
  }
  // three ropes: each from the ridge down both sides, over the boughs, to
  // the gutter outside the rack; close together at the crown, spreading
  // out along the roof, so a tent from the front and a fan from the side
  const ropes = new THREE.Group();
  root.add(ropes);
  for (const i of [-1, 0, 1]){
    const zr = TC.z + i * .26, zg = TC.z + i * .6;
    const pts = [];
    for (const s of [-1, 1]){
      // pulled taut: from the ridge nearly straight down the slope,
      // pressing into the boughs, then off the base to the gutter
      const half = [];
      for (const [t, fx, fy] of [[0, 0, 1.06], [.35, .5, .72], [.7, .86, .3], [.9, .98, -.1]]){
        const z = lerp(zr, zg, t * .85), q = Math.sqrt(Math.max(.05, 1 - ((z - TC.z) / TR.z) ** 2));
        half.push(V(s * fx * TR.x * q, TC.y + fy * TR.y * Math.sqrt(q) + .02, z));
      }
      half.push(V(s * (RHX + .012), ROOFY + .01, zg));
      if (s < 0) pts.push(...half.reverse()); else pts.push(...half.slice(1));
    }
    B.add(ropes, rope, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .016, 3, false));
  }

  const tris = B.finish() + needles.geometry.attributes.position.count / 3;
  root.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
  // put the tree group's origin at the middle of the tree
  {
    const bb = new THREE.Box3(), c = V();
    for (const o of tree.children){ o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox); }
    bb.getCenter(c);
    for (const o of tree.children) o.geometry.translate(-c.x, -c.y, -c.z);
    tree.position.add(c);
  }

  const lamps = {
    head: [V(HL.x, HL.y, HL.z + .05), V(-HL.x, HL.y, HL.z + .05)],
    spot: [V(.19, .47, FZ + .16), V(-.19, .47, FZ + .16)],
    tail: [V(.59, .63, RZ - .06), V(-.59, .63, RZ - .06)],
  };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .7, [1, .9, .7].map(v => v * 1.6)]),
    ...lamps.spot.map(p => [p, .45, [1, .88, .66].map(v => v * 1.1)]),
    ...lamps.tail.map(p => [p, .45, [1, .08, .04].map(v => v * .8)]),
  ]);
  root.add(glow);
  needles.geometry.computeBoundingBox();
  const tb = needles.geometry.boundingBox, treeSize = { x: tb.max.x - tb.min.x, y: tb.max.y - tb.min.y, z: tb.max.z - tb.min.z };
  root.userData = {
    ...root.userData, tris, lamps, glow,
    size: { length: (FZ + .1) * 2, width: W, height: tree.position.y + tb.max.y },
    doors: { driver: door }, tree, ropes, treeSize,
  };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    spot.emissive.copy(spot.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
    const d = Math.max(0, Math.min(1, st.doors?.driver ?? 0));
    door.rotation.y = d * 70 * PI / 180;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}

// the body's surface z at (x, y) on the nose (f = 1) or the tail (f = -1)
function sideZ(x, y, f = 1){
  const w = Math.min(.999, Math.abs(x) / hwY(y));
  const rc = f > 0 ? RCF : RCR, t = Math.pow(1 - w ** 4, .25);
  return f > 0 ? FZ - RCF + rc * t : RZ + RCR - rc * t;
}
