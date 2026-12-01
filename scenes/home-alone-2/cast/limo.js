// The white stretch limousine, after Matthew's Plaza Hotel limo sheet (1 Dec
// 2026): an early-1990s Lincoln Town Car stretch, long, square-edged and
// formal, in a warm off-white (white on snow is hard to read in dots, so the
// dark glass, the chrome and the grime along the sills do the work). Built
// the way the cab is (cab.js): the body lofted from boxy cross-sections with
// the arches notched out; a long flat bonnet with an upright chrome waterfall
// grille and a stand-up ornament on it (a plain frame, no badge); rectangular
// headlamps in chrome bezels, amber lamps wrapping the front corners; chrome
// bumpers with a black rubbing strip, the plates blank. The stretch: behind
// the front door, three long dark side windows with three chrome bars
// between each (the louvres), the original rear door's window, a small opera
// window in the padded vinyl that covers the back of the roof and the C
// pillars, a small formal back window in it. A chrome belt under the
// windows, a chrome rubbing strip along the flanks at bumper height, road
// grime below it. Wire-spoke chrome wheel covers. Tall red tail lamps at the
// corners and a red light bar across the boot; a thin aerial on the back
// wing. No words, numbers or script badges anywhere: the plates are blank,
// the ornament and the C-pillar star are plain shapes. Snow on the roof, the
// bonnet, the boot and the bumpers. ~8.6 long over the bumpers, 1.98 wide
// over them, 1.42 to the roof, wheelbase 6.05. Faces +z, origin on the ground
// at its middle.
//
// Doors (the scene's handedness: a car facing +z has its right on −x):
//   driver: the front door on the car's left (+x), the road side, where the
//           chauffeur gets out; hinged on its front edge
//   rear:   the passenger door at the start of the stretch, on the car's
//           right (−x), the kerb side, held open for Kevin; hinged on its
//           front edge (the B pillar)
//
// update({ lights, wheels, doors })
//   lights: 0..1, headlamps, the amber corner lamps, tail lamps, the boot's
//           light bar, a faint warm inside (and the lamps' halos)
//   wheels: distance travelled; the wheels turn by it
//   doors:  { driver: 0..1, rear: 0..1 } shut .. open (~65°)
// object.userData: { tris, lamps, glow, size, doors: { driver, rear } };
// lamps are car-space points.
import * as THREE from 'three';
import { Builder, mat, lampMat, boxX, cylG, ball, glowPoints, V, lerp } from '../../lights-on/cast/common.js';
import { rng } from '../../kit/tex.js';

const PI = Math.PI;
const SNOW = [.84, .87, .93];

// ---------------------------------------------------------------- plan
const FZ = 4.14, RZ = -4.124;           // the nose and the tail (bumpers beyond)
const HW = .975;                        // the flanks' half width
const RCF = .07, RCR = .07;             // the corners in plan, square
const WR = .345, WX = .81;              // wheels and track
const WF = 3.1, WB = -2.95;             // axles: wheelbase 6.05
const AR = .43, AY = .32;               // arches
const WAIST = .92, GUT = 1.36, CROWN = 1.42;
const WIN0 = .945, WIN1 = 1.31;         // the side windows' sill and head
const FD = 2.36, BP = 1.15;             // the front door: front edge, back edge
const PZ1 = -.28;                       // the stretch door's back edge (its front on BP)
const RD0 = -1.95, RD1 = -2.66;         // the original rear door
const VZ = -2.53;                       // the vinyl roof's front edge
const XN = .6;                          // the wheel wells' inner wall
// the flanks are near upright, a hair of tumblehome above the belt
const hwY = y => HW - .04 * Math.max(0, y - .6) ** 2 - .03 * Math.max(0, .45 - y) ** 2;
const archY = (z, cz) => { const d = z - cz; return Math.abs(d) < AR ? AY + Math.sqrt(AR * AR - d * d) : -1; };
const archH = z => Math.max(archY(z, WF), archY(z, WB));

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

// the shoulder line: the boot's flat deck, down to the belt at the back
// window's foot, the belt the whole length of the glasshouse, the bonnet's
// edge falling a little to the nose; the crown in the middle on top of it;
// the underside
const tubTop = curve([[RZ, .9], [RZ + .03, .93], [RZ + .1, .945], [-3.5, .955], [-3.4, .945], [-3.28, WAIST], [2.28, WAIST], [2.42, .912], [FZ - .25, .872], [FZ - .05, .862], [FZ, .85]]);
const crownZ = curve([[RZ, .012], [RZ + .15, .025], [-3.45, .025], [-3.3, .008], [2.2, .008], [2.42, .035], [FZ - .15, .03], [FZ, .02]]);
const tubBot = curve([[RZ, .36], [RZ + .1, .3], [RZ + .3, .24], [FZ - .3, .24], [FZ - .1, .3], [FZ, .36]]);
const topAt = z => tubTop(z) + crownZ(z);
// the glasshouse: a raked screen, an upright back, the sides leaning in
const tG = y => (y - WAIST) / (GUT - WAIST);
const hxG = y => lerp(.89, .77, tG(y));
const zfG = y => lerp(2.22, 1.6, tG(y));
const zrG = y => lerp(-3.3, -3.04, tG(y));
const GRF = .08, GRR = .05;

// ---------------------------------------------------------------- geometry
// (the cab's helpers: lofts, plan rings, rounded polygons laid on a surface,
// cheap rods, snow pads, swept bumpers)
function loft(rings, cap0 = false, cap1 = false){
  const N = rings[0].length, pos = [], idx = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++){
    const a = i * N + j, b = i * N + (j + 1) % N, c = (i + 1) * N + j, d = (i + 1) * N + (j + 1) % N;
    idx.push(a, b, c, b, d, c);
  }
  const fan = (ri, flip) => {
    const o = ri * N, r = rings[ri], ci = pos.length / 3;
    const c = r.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / N);
    pos.push(c.x, c.y, c.z);
    for (let j = 0; j < N; j++) flip ? idx.push(o + (j + 1) % N, o + j, ci) : idx.push(o + j, o + (j + 1) % N, ci);
  };
  if (cap1) fan(rings.length - 1, false);
  if (cap0) fan(0, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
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
// a plan ring: a rounded rectangle at height y, front → right → back → left,
// `ns` extra points along each long side (so snow can be lumpy along them)
function planRing(y, hx, zf, zr, rf, rr, na = 2, ns = 0){
  const pts = [];
  rf = Math.min(rf, hx * .95); rr = Math.min(rr, hx * .95);
  const arc = (cx, cz, r, a0, a1) => { for (let k = 0; k <= na; k++){ const a = a0 + (a1 - a0) * k / na; pts.push(V(cx + r * Math.cos(a), y, cz + r * Math.sin(a))); } };
  const side = (x, za, zb) => { for (let k = 1; k <= ns; k++) pts.push(V(x, y, lerp(za, zb, k / (ns + 1)))); };
  arc(hx - rf, zf - rf, rf, PI / 2, 0);
  side(hx, zf - rf, zr + rr);
  arc(hx - rr, zr + rr, rr, 0, -PI / 2);
  arc(-hx + rr, zr + rr, rr, -PI / 2, -PI);
  side(-hx, zr + rr, zf - rf);
  arc(-hx + rf, zf - rf, rf, -PI, -3 * PI / 2);
  return pts;
}
function roundPoly(c, r, n = 2){
  const out = [];
  for (let i = 0; i < c.length; i++){
    const p = new THREE.Vector2(...c[i]), a = new THREE.Vector2(...c[(i + c.length - 1) % c.length]), b = new THREE.Vector2(...c[(i + 1) % c.length]);
    const rr = Array.isArray(r) ? r[i] : r;
    const da = a.clone().sub(p).normalize(), db = b.clone().sub(p).normalize();
    const p0 = p.clone().addScaledVector(da, rr), p1 = p.clone().addScaledVector(db, rr);
    for (let k = 0; k <= n; k++){
      const t = k / n;
      out.push(p0.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(p1, t * t));
    }
  }
  return out;
}
function laid(pts, map, out){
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
const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => new THREE.Vector2(u, v));
function rod3(a, b, r, seg = 3){
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1, true);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  return g;
}
function polyRod(B, grp, m, pts, r, seg = 3){
  for (let i = 0; i < pts.length - 1; i++) B.add(grp, m, rod3(pts[i], pts[i + 1], r, seg));
}
function pad(st){
  const rings = st.map(([x, y, z, hw, th]) => {
    const r = [];
    for (let k = 0; k <= 4; k++){ const a = k / 4 * PI; r.push(V(x + hw * Math.cos(a), y + th * Math.sin(a) ** .7 - (k % 4 ? 0 : .02), z)); }
    r.push(V(x, y - .03, z));
    return r;
  });
  return orient(loft(rings, true, true), V(0, 1, 0));
}
function sweep(path, sec){
  const rings = path.map(({ p, n }) => sec.map(([o, y]) => V(p.x + n.x * o, p.y + y, p.z + n.z * o)));
  return orient(loft(rings, true, true), path[path.length >> 1].n);
}
function bumperPath(f, E, xb, rb, back){
  const path = [], cz = E - f * rb;
  const add = (x, z, nx, nz) => path.push({ p: V(x, 0, z), n: V(nx, 0, nz) });
  add(-xb, cz - f * back, -1, 0);
  for (let k = 0; k <= 3; k++){ const a = PI / 2 * k / 3; add(-(xb - rb) - rb * Math.cos(a), cz + f * rb * Math.sin(a), -Math.cos(a), f * Math.sin(a)); }
  for (let k = 3; k >= 0; k--){ const a = PI / 2 * k / 3; add((xb - rb) + rb * Math.cos(a), cz + f * rb * Math.sin(a), Math.cos(a), f * Math.sin(a)); }
  add(xb, cz - f * back, 1, 0);
  return path;
}
// flat triangles in the plane x = 0, turned to face ±x
function faceX(pos, s){
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  if (g.attributes.normal.getX(0) * s < 0){
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++){ const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
    g.computeVertexNormals();
  }
  return g;
}

export function createLimo(){
  const root = new THREE.Group();
  root.name = 'limo';
  const B = new Builder();
  const paint = mat('nycLimoWhite', [.66, .62, .54]);
  const vinyl = mat('nycLimoVinyl', [.5, .46, .38]);
  const grime = mat('nycLimoGrime', [.3, .26, .2]);
  const grimeDk = mat('nycLimoGrimeDark', [.09, .08, .065]);
  const seam = mat('nycLimoSeam', [.12, .11, .095]);
  const well = mat('nycLimoWell', [.01, .01, .011], { side: THREE.DoubleSide });
  const black = mat('nycLimoBlack', [.012, .012, .013]);
  const seat = mat('nycLimoSeat', [.014, .012, .011]);
  const chrome = mat('nycLimoChrome', [.64, .65, .68]);
  const bumper = mat('nycLimoBumper', [.46, .47, .5]);
  const hubDk = mat('nycLimoHub', [.06, .062, .068]);
  const plate = mat('nycLimoPlate', [.62, .63, .62]);
  const snow = mat('nycLimoSnow', SNOW);
  const head = lampMat([.85, .82, .72], [1, .92, .74].map(v => v * 2.6));
  const park = lampMat([.8, .42, .06], [1, .55, .12].map(v => v * 1.5));
  const tail = lampMat([.36, .02, .02], [1, .08, .04].map(v => v * 1.6));
  const bar = lampMat([.3, .018, .018], [1, .07, .035].map(v => v * 1.3));
  const glass = lampMat([.045, .05, .06], [1, .6, .28].map(v => v * .18));
  const inside = lampMat([.014, .012, .011], [1, .62, .3].map(v => v * .07));

  // ---------------------------------------------------------------- doors
  // two doors open, each a group hinged on its front edge at the flank
  const DOORS = [
    { key: 'driver', s: 1, z0: FD, z1: BP },
    { key: 'rear', s: -1, z0: BP, z1: PZ1 },
  ];
  for (const d of DOORS){
    d.HX = d.s * hwY(.6); d.HZ = d.z0;
    d.grp = new THREE.Group(); d.grp.name = 'door-' + d.key;
    d.grp.position.set(d.HX, 0, d.HZ);
    root.add(d.grp);
  }
  const doorAt = (s, z) => DOORS.find(d => d.s === s && z < d.z0 && z > d.z1);
  const grpAt = (s, z) => doorAt(s, z)?.grp || root;
  // add a part made in car space to the body or, moved into its frame, a door
  const put = (grp, m, g) => {
    const d = DOORS.find(d => d.grp === grp);
    if (d) g.translate(-d.HX, 0, -d.HZ);
    return B.add(grp, m, g);
  };
  // something running along a flank from za back to zb, cut at the doors'
  // edges so each door carries its own share: make(a, b) → geometry
  const alongFlank = (s, za, zb, m, make) => {
    const cuts = [za, zb];
    for (const d of DOORS) if (d.s === s) for (const z of [d.z0, d.z1]) if (z < za - .01 && z > zb + .01) cuts.push(z);
    cuts.sort((a, b) => b - a);
    for (let i = 0; i < cuts.length - 1; i++){
      const a = cuts[i] - (i > 0 ? .004 : 0), b = cuts[i + 1] + (i < cuts.length - 2 ? .004 : 0);
      put(grpAt(s, (a + b) / 2), m, make(a, b));
    }
  };

  // ---------------------------------------------------------------- the body
  // stations: the tail's tight corners, the middle (dense round both arches,
  // with every door edge on a station; filled in along the bonnet and the
  // boot, where the shoulder moves), the nose's
  const st = [];
  const CAPN = 4;
  for (let i = CAPN; i >= 1; i--){ const t = Math.sin(i / CAPN * PI / 2); st.push([RZ + RCR - RCR * t, Math.pow(Math.max(0, 1 - t ** 4), .25)]); }
  {
    const z0 = RZ + RCR, z1 = FZ - RCF;
    const keys = [FD, BP, PZ1, RD0, RD1, z0, z1, -3.4, -3.28, 2.28, 2.42];
    for (const cz of [WF, WB]) for (let k = 0; k <= 10; k++) keys.push(cz + AR * Math.cos(k / 10 * PI));
    keys.sort((a, b) => a - b);
    const pri = keys.filter((z, i) => i === 0 || z - keys[i - 1] > .02);
    const all = [...pri];
    for (let z = z0; z < z1; z += .3) if ((z > 2.2 || z < -3.3) && pri.every(p => Math.abs(p - z) > .1)) all.push(z);
    all.sort((a, b) => a - b);
    for (const z of all) if (z >= z0 - 1e-6 && z <= z1 + 1e-6) st.push([z, 1]);
  }
  for (let i = 1; i <= CAPN; i++){ const t = Math.sin(i / CAPN * PI / 2); st.push([FZ - RCF + RCF * t, Math.pow(Math.max(0, 1 - t ** 4), .25)]); }
  const rings = st.map(([z, w]) => {
    const b = tubBot(z), t = tubTop(z), c = crownZ(z), hw = HW * w;
    const ys = Math.max(b, archH(z));
    const xn = Math.min(XN, hw * .9);
    const H = t - ys;
    const rb = Math.min(.04, hw * .5, H * .25), rt = Math.min(.04, hw * .5, H * .3);
    const half = [[0, b, 0], [xn, b, 0], [xn, ys, 0], [hw - rb, ys, 1], [hw, ys + rb, 1]];
    const y0 = ys + rb, y1 = t - rt;
    for (let k = 1; k <= 3; k++) half.push([hw, y0 + (y1 - y0) * k / 4, 1]);
    half.push([hw, y1, 1], [hw - rt * .3, t - rt * .3, 1], [hw - rt, t, 1], [(hw - rt) * .55, t + c * .75, 0], [0, t + c, 0]);
    const tw = half.map(([x, y, k]) => [k ? x * hwY(y) / HW : x, y]);
    const ring = tw.map(([x, y]) => V(x, y, z));
    for (let k = tw.length - 2; k >= 1; k--) ring.push(V(-tw[k][0], tw[k][1], z));
    return ring;
  });
  // lift the two doors' skins off the body onto their hinges
  {
    const g = orient(loft(rings)).toNonIndexed();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    const bins = new Map([[root, [[], []]]]);
    for (const d of DOORS) bins.set(d.grp, [[], []]);
    for (let i = 0; i < p.length; i += 9){
      const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cy = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      const nx = (n[i] + n[i + 3] + n[i + 6]) / 3;
      const d = DOORS.find(d => d.s * cx > .7 && d.s * nx > .3 && cz < d.z0 && cz > d.z1 && cy > .3);
      const dst = bins.get(d ? d.grp : root);
      for (let k = 0; k < 9; k++){ dst[0].push(d ? p[i + k] - (k % 3 === 0 ? d.HX : k % 3 === 2 ? d.HZ : 0) : p[i + k]); dst[1].push(n[i + k]); }
    }
    for (const [grp, [pp, nn]] of bins){
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
      q.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
      B.add(grp, paint, q);
    }
  }
  // behind each door: a dark opening in the body (warm from inside at
  // night), the door's own inner panel
  for (const d of DOORS){
    const x0 = hwY(.6) - .09, x1 = hwY(.6) - .07, xs = (a, b) => [Math.min(d.s * a, d.s * b), Math.max(d.s * a, d.s * b)];
    B.add(root, inside, boxX(...xs(x0, x1), .3, WAIST - .01, d.z1 + .01, d.z0 - .01));
    put(d.grp, black, boxX(...xs(x0 + .03, x0 + .045), .34, WAIST - .03, d.z1 + .04, d.z0 - .03));
  }
  // each door's top: the sill under its window, so an open door carries
  // the ledge between its skin and its glass
  for (const d of DOORS){
    const xs = (a, b) => [Math.min(d.s * a, d.s * b), Math.max(d.s * a, d.s * b)];
    put(d.grp, paint, boxX(...xs(hxG(WAIST) - .02, hwY(WAIST) - .004), WAIST - .04, WAIST + .004, d.z1 + .006, d.z0 - .006));
  }
  // the wheel wells, dark
  for (const cz of [WF, WB]) for (const s of [1, -1]){
    const c = new THREE.CylinderGeometry(AR - .004, AR - .004, HW - .03 - XN, 10, 1, true, -.3, PI + .6);
    c.rotateZ(PI / 2); c.translate(s * (XN + HW - .03) / 2, AY, cz);
    B.add(root, well, c);
    const dd = new THREE.CircleGeometry(AR - .004, 10, -.3, PI + .6);
    dd.rotateY(PI / 2); dd.translate(s * XN, AY, cz);
    B.add(root, well, dd);
  }
  // the undertray
  B.add(root, black, boxX(-.7, .7, .16, .25, -3.9, 3.9));

  // ---------------------------------------------------------------- the cabin
  {
    const lv = [WAIST - .05, WAIST, 1.05, 1.15, 1.26, GUT];
    B.add(root, paint, orient(loft(lv.map(y => planRing(y, hxG(y), zfG(y), zrG(y), GRF, GRR)))));
  }
  // the roof: flat and long, its edges rounded, a touch over the glasshouse
  const roofRing = (y, dx, df, dr, zcap = 9, ns = 0) => planRing(y, hxG(GUT) + .018 - dx, Math.min(zcap, zfG(GUT) + .025 - df), zrG(GUT) - .02 + dr, Math.max(.1 - dx * .2, .04), Math.max(.08 - dx * .2, .04), 2, ns);
  const ROOF = [[GUT - .03, 0, 0, 0], [GUT + .006, 0, 0, 0], [GUT + .02, .02, .025, .02], [GUT + .031, .07, .07, .06], [CROWN - .003, .2, .16, .14], [CROWN, .4, .3, .28]];
  B.add(root, paint, orient(loft(ROOF.map(([y, dx, df, dr]) => roofRing(y, dx, df, dr)), false, true), V(0, 1, 0)));
  // the padded vinyl over the back of it: the C pillars and the roof from
  // behind the rear door's window, a little proud, so its front edge shows
  {
    const pil = [WAIST, 1.05, 1.15, 1.26, GUT].map(y => planRing(y, hxG(y) + .006, VZ, zrG(y) - .006, .012, GRR + .006));
    const top = ROOF.slice(2).map(([y, dx, df, dr]) => planRing(y + .012, hxG(GUT) + .022 - dx, VZ - dx * .1, zrG(GUT) - .024 + dr, .012, Math.max(.08 - dx * .2, .04)));
    B.add(root, vinyl, orient(loft([...pil, ...top], false, true), V(0, 1, 0)));
  }

  // the windows: a surround (chrome at the sides, black rubber front and
  // back), the glass on it (lit from inside at night), seat backs dark
  // against it. The opening doors carry their own panes and frames; the
  // body under them is dark, so an open door shows the inside
  {
    const grow = .018;
    const pane = (grp, c, r, map, out, rim, d0 = 0) => {
      const cen = c.reduce((a, b) => [a[0] + b[0] / c.length, a[1] + b[1] / c.length], [0, 0]);
      const big = c.map(([u, v]) => [u + Math.sign(u - cen[0]) * grow, v + Math.sign(v - cen[1]) * grow]);
      put(grp, rim, laid(roundPoly(big, Array.isArray(r) ? r.map(x => x + grow) : r + grow), map(d0 + .003), out));
      put(grp, glass, laid(roundPoly(c, r), map(d0 + .007), out));
    };
    // the screen
    const scr = v => hxG(v) - GRF - .035;
    pane(root, [[-scr(.975), .975], [scr(.975), .975], [scr(WIN1 + .02), WIN1 + .02], [-scr(WIN1 + .02), WIN1 + .02]], .035,
      d => (u, v) => V(u, v, zfG(v) + d * 1.6), V(0, .5, 1), black);
    // the back window: small and formal, set in the vinyl
    const bw = .5;
    pane(root, [[bw, 1.0], [-bw, 1.0], [-bw + .03, WIN1 - .02], [bw - .03, WIN1 - .02]], .05,
      d => (u, v) => V(u, v, zrG(v) - .006 - d * 1.3), V(0, .4, -1), black, .002);
    // the sides
    const fF = y => zfG(y) - GRF - .045;
    const sideC = (z0, z1) => [[z1(WIN0), WIN0], [z0(WIN0), WIN0], [z0(WIN1), WIN1], [z1(WIN1), WIN1]];
    const k = v => () => v;
    for (const s of [1, -1]){
      const map = d => (u, v) => V(s * (hxG(v) + d), v, u), out = V(s, .2, 0);
      const darkUnder = (zf, zb) => B.add(root, inside, laid(roundPoly(sideC(zf, zb), .02), map(.001), out));
      // the front door's window, its front edge along the screen pillar
      const gF = grpAt(s, 1.8);
      if (gF !== root) darkUnder(y => fF(y) + .02, k(1.17));
      pane(gF, sideC(fF, k(1.2)), [.025, .025, .09, .03], map, out, chrome);
      // the stretch: louvres, a long window, louvres, a long window,
      // louvres; the first louvres and window on the stretch door
      const gS = grpAt(s, .3);
      if (gS !== root) darkUnder(k(.82), k(-.22));
      const louvre = (grp, zs) => { for (const z of zs) put(grp, chrome, rod3(V(s * (hxG(1.0) + .012), 1.0, z), V(s * (hxG(1.25) + .012), 1.25, z), .013, 4)); };
      louvre(gS, [1.06, .975, .89]);
      pane(gS, sideC(k(-.2), k(.8)), .025, map, out, chrome);
      louvre(root, [-.38, -.465, -.55]);
      pane(root, sideC(k(-1.64), k(-.63)), .025, map, out, chrome);
      louvre(root, [-1.72, -1.805, -1.89]);
      // the rear door's window, the opera window behind it in the vinyl
      pane(root, sideC(k(-2.46), k(-2.0)), [.025, .025, .04, .025], map, out, chrome);
      pane(root, [[-2.6, WIN0 + .05], [-2.8, WIN0 + .05], [-2.8, WIN1 - .04], [-2.6, WIN1 - .04]], [.03, .03, .05, .03], map, out, chrome, .006);
      // a plain star shape on the vinyl, no lettering
      B.add(root, chrome, laid(roundPoly([[-2.93, 1.1], [-2.97, 1.1], [-2.97, 1.19], [-2.93, 1.19]], .008, 1), map(.012), out));
      // seat backs: the chauffeur's (and his mate's), the back bench
      B.add(root, seat, laid(roundPoly([[1.62, WIN0 + .005], [1.3, WIN0 + .005], [1.3, 1.16], [1.62, 1.16]], [.005, .005, .06, .06]), map(.014), out));
      B.add(root, seat, laid(roundPoly([[-2.07, WIN0 + .005], [-2.42, WIN0 + .005], [-2.42, 1.12], [-2.07, 1.12]], [.005, .005, .05, .05]), map(.012), out));
      // the chrome belt under the windows, A pillar to C pillar
      const yb = WAIST + .012, xb = s * (hxG(yb) + .006);
      alongFlank(s, zfG(WAIST) - .12, zrG(WAIST) + .03, chrome, (a, b) => rod3(V(xb, yb, a), V(xb, yb, b), .009, 3));
    }
    // the wheel through the screen (left-hand drive: the driver on +x)
    const pts = [];
    for (let k = 0; k <= 8; k++){ const a = PI * .1 + k / 8 * PI * .8; pts.push(V(.4 + .17 * Math.cos(a), .99 + .08 * Math.sin(a), zfG(1.03) - .03)); }
    polyRod(B, root, seat, pts, .014);
  }

  // ---------------------------------------------------------------- flanks
  // shut lines, chrome handles, the chrome rubbing strip at bumper height,
  // road grime under it, the mirrors
  for (const s of [1, -1]){
    const at = (z, y, d = .003) => V(s * (hwY(y) + d), y, z);
    const xs = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    // the doors' edges and feet (an opening door's back edge rides on it)
    const ys = [.3, .45, .6, .75, WAIST - .01];
    for (const z of [FD, BP, PZ1, RD0]){
      const d = DOORS.find(d => d.s === s && d.z1 === z);
      polyRod(B, d ? d.grp : root, seam, ys.map(y => at(z + (d ? .004 : 0), y).sub(d ? V(d.HX, 0, d.HZ) : V())), .006);
    }
    polyRod(B, root, seam, [archY(RD1, WB) + .02, .75, WAIST - .01].map(y => at(RD1, y)), .006);
    // handles at the back of each door
    for (const z of [BP + .2, PZ1 + .2, RD1 + .22]){
      const x = hwY(.82);
      put(grpAt(s, z), chrome, boxX(...xs(x - .004, x + .016), .808, .832, z - .075, z + .075));
    }
    // the rubbing strip, nose to tail, broken by the arches; the grime
    // below it, darker at the foot
    const runs = [[FZ - .12, WF + AR + .02, .34], [WF - AR - .02, WB + AR + .02, .28], [WB - AR - .02, RZ + .12, .34]];
    for (const [za, zb, foot] of runs){
      const x = hwY(.46);
      alongFlank(s, za, zb, chrome, (a, b) => boxX(...xs(x - .01, x + .012), .44, .478, b, a));
      alongFlank(s, za, zb, black, (a, b) => boxX(...xs(x, x + .016), .452, .466, b + .01, a - .01));
      alongFlank(s, za, zb, grime, (a, b) => laid(rect(b, a, foot + .05, .44), (u, v) => at(u, v, .002), V(s, 0, 0)));
      alongFlank(s, za, zb, grimeDk, (a, b) => laid(rect(b, a, foot, foot + .05), (u, v) => at(u, v, .0025), V(s, 0, 0)));
    }
    // the mirror: a chrome box on a stalk at the front door's top corner
    const m0 = at(2.02, .94, -.01), m1 = V(s * (HW + .05), .985, 2.0);
    const gm = grpAt(s, 2.0);
    put(gm, chrome, rod3(m0, m1, .012, 3));
    put(gm, chrome, boxX(-.06, .06, -.045, .045, -.02, .02).translate(m1.x + s * .03, m1.y + .04, m1.z));
    // an amber lamp wrapping the front corner, a red one the back
    B.add(root, park, boxX(...xs(hwY(.67), hwY(.67) + .008), .6, .75, FZ - .24, FZ - .07));
    B.add(root, tail, boxX(...xs(hwY(.7), hwY(.7) + .008), .55, .84, RZ + .02, RZ + .1));
  }

  // ---------------------------------------------------------------- the nose
  // the upright waterfall grille in its chrome frame, the headlamps each
  // side in one chrome bezel, the amber corners; the ornament on the bonnet
  const GW = .42, GY0 = .5, GY1 = .835;
  {
    B.add(root, black, boxX(-GW, GW, GY0, GY1, FZ - .06, FZ + .02));
    const fr = roundPoly([[-GW, GY0], [GW, GY0], [GW, GY1], [-GW, GY1]], .02, 1).map(p => V(p.x, p.y, FZ + .035));
    fr.push(fr[0]);
    polyRod(B, root, chrome, fr, .022, 4);
    for (let k = -6; k <= 6; k++){ const x = k * GW / 6.6; B.add(root, chrome, boxX(x - .009, x + .009, GY0, GY1, FZ - .01, FZ + .032)); }
    B.add(root, chrome, boxX(-GW - .02, GW + .02, GY1 + .005, GY1 + .03, FZ - .1, FZ + .05));
    // the ornament: a chrome foot and an upright frame, no badge
    const oy = GY1 + .03, oz = FZ - .03;
    B.add(root, chrome, boxX(-.02, .02, oy, oy + .025, oz - .03, oz + .02));
    const of = roundPoly([[-.025, oy + .025], [.025, oy + .025], [.025, oy + .115], [-.025, oy + .115]], .01, 1).map(p => V(p.x, p.y, oz));
    of.push(of[0]);
    polyRod(B, root, chrome, of, .005, 3);
    B.add(root, chrome, rod3(V(0, oy + .025, oz), V(0, oy + .115, oz), .005, 3));
  }
  for (const s of [1, -1]){
    const xs = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    B.add(root, chrome, boxX(...xs(.45, .87), .585, .775, FZ - .05, FZ + .012));
    for (const [a, b] of [[.47, .655], [.675, .855]]) B.add(root, head, boxX(...xs(a, b), .605, .755, FZ - .03, FZ + .018));
    B.add(root, park, boxX(...xs(.875, .968), .6, .755, FZ - .07, FZ + .008));
  }
  // the bumpers: chrome, deep and square, wrapping round the corners, a
  // black rubbing strip along the face, snow along the top; the plates blank
  const BSEC = [[-.06, -.125], [.11, -.13], [.14, -.08], [.15, 0], [.146, .08], [.12, .125], [-.06, .12]];
  const RSEC = [[.146, -.022], [.162, -.016], [.164, .016], [.146, .022]];
  for (const f of [1, -1]){
    const E = f > 0 ? FZ + .018 : RZ - .018, by = .38;
    const path = bumperPath(f, E, .84, .14, .2);
    for (const q of path) q.p.y = by;
    B.add(root, bumper, sweep(path, BSEC));
    B.add(root, black, sweep(path.slice(1, -1), RSEC.map(([o, y]) => [o, y + .06])));
    const sn = path.slice(1, -1).map(({ p, n }) => [p.x + n.x * .04, by + .118, p.z + n.z * .04]);
    for (let i = 0; i < sn.length - 1; i++){
      const a = V(...sn[i]), b = V(...sn[i + 1]), mid = a.clone().add(b).multiplyScalar(.5), L = a.distanceTo(b);
      const g = new THREE.CylinderGeometry(.045, .055, L + .02, 4, 1, false, 0, PI);
      g.rotateZ(PI / 2); g.scale(1, .4, 1);
      g.rotateY(Math.atan2(b.x - a.x, b.z - a.z) + PI / 2);
      g.translate(mid.x, mid.y, mid.z);
      B.add(root, snow, g);
    }
    const pz = f > 0 ? FZ + .165 : RZ - .185;
    B.add(root, plate, boxX(-.16, .16, .27, .43, pz, pz + .02));
  }

  // ---------------------------------------------------------------- the tail
  // tall red lamps at the corners in chrome, the red light bar across the
  // boot between them, ribbed; the boot lid's edge; a plain star
  for (const s of [1, -1]){
    const xs = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    B.add(root, chrome, boxX(...xs(.77, .968), .53, .86, RZ - .012, RZ + .05));
    B.add(root, tail, boxX(...xs(.785, .958), .545, .845, RZ - .022, RZ + .04));
    B.add(root, chrome, boxX(...xs(.785, .958), .69, .7, RZ - .028, RZ));
  }
  B.add(root, chrome, boxX(-.77, .77, .585, .68, RZ - .012, RZ + .03));
  B.add(root, bar, boxX(-.75, .75, .6, .665, RZ - .02, RZ + .03));
  for (const x of [-.26, .26]) B.add(root, chrome, boxX(x - .008, x + .008, .6, .665, RZ - .026, RZ));
  B.add(root, seam, boxX(-.9, .9, .86, .868, RZ - .004, RZ + .01));
  B.add(root, chrome, boxX(-.022, .022, .74, .83, RZ - .01, RZ + .01));
  // the aerial on the back wing, driver's side
  B.add(root, chrome, rod3(V(.8, topAt(-3.72) - .01, -3.72), V(.8, 1.78, -3.76), .004, 3));

  // ---------------------------------------------------------------- wheels
  // black tyres; wire-spoke chrome covers: a polished outer ring, fine
  // spokes swept like a turbine over a dark disc, a domed hub
  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = new THREE.Group();
    const tyre = new THREE.LatheGeometry([[.2, -.11], [WR - .03, -.112], [WR, -.06], [WR, .06], [WR - .03, .112], [.2, .11]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    tyre.rotateZ(PI / 2);
    B.add(g, black, tyre);
    const rim = cylG(.2, .2, .2, 14, true); rim.rotateZ(PI / 2);
    B.add(g, hubDk, rim);
    const disc = new THREE.CircleGeometry(.2, 14); disc.rotateY(s * PI / 2); disc.translate(s * .085, 0, 0);
    B.add(g, hubDk, disc);
    const ring = new THREE.RingGeometry(.165, .205, 14, 1); ring.rotateY(s * PI / 2); ring.translate(s * .092, 0, 0);
    B.add(g, chrome, ring);
    const sp = [], n = 22, w = .009;
    for (let i = 0; i < n; i++){
      const a = i / n * 2 * PI, b = a + .32;
      const p0 = [Math.cos(a) * .05, Math.sin(a) * .05], p1 = [Math.cos(b) * .168, Math.sin(b) * .168];
      const dy = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dy, dz), ny = -dz / L * w, nz = dy / L * w;
      const q = [[p0[0] + ny * .5, p0[1] + nz * .5], [p0[0] - ny * .5, p0[1] - nz * .5], [p1[0] - ny, p1[1] - nz], [p1[0] + ny, p1[1] + nz]];
      for (const [i0, i1, i2] of [[0, 1, 2], [0, 2, 3]]) for (const j of [i0, i1, i2]) sp.push(s * .09, q[j][0], q[j][1]);
    }
    B.add(g, chrome, faceX(sp, s));
    const cap = ball(.065, 10, 2, 0, 2 * PI, 0, PI / 2); cap.scale(1, .45, 1); cap.rotateZ(-s * PI / 2); cap.translate(s * .09, 0, 0);
    B.add(g, chrome, cap);
    B.add(g, black, boxX(-.004, .004, -.012, .012, -.02, .02).translate(s * .12, 0, 0));
    g.position.set(s * WX, WR, z);
    root.add(g);
    wheels.push(g);
  }

  // ---------------------------------------------------------------- the snow
  const r0 = rng(31);
  // a cushion along the roof, lumpy at its edges
  {
    const lv = [[GUT + .036, .08, .1, .09, 0], [GUT + .04, .1, .12, .11, .016], [GUT + .044, .14, .15, .14, .032], [CROWN + .01, .23, .2, .19, .045], [CROWN + .013, .41, .33, .31, .052]];
    const rings = lv.map(([y, dx, df, dr, up], i) => roofRing(y + up, dx, df, dr, 9, 14).map(p => {
      if (i > 0){
        const n = .035 * Math.sin(p.z * 5 + p.x * 5 + i) + .025 * Math.sin(p.z * 13 - p.x * 3);
        p.x *= 1 + n;
        if (i > 1) p.y += .02 * Math.sin(p.z * 4 + p.x * 9) * (i - 1) / 3;
      }
      return p;
    }));
    B.add(root, snow, orient(loft(rings, false, true), V(0, 1, 0)));
  }
  // the bonnet and the boot
  {
    const sh = [];
    for (let k = 0; k <= 7; k++){
      const z = lerp(2.45, FZ - .14, k / 7);
      sh.push([(r0() - .5) * .06, topAt(z) - .022, z, (.56 + .06 * r0()) * (k === 0 || k === 7 ? .75 : 1), .026 + .014 * r0()]);
    }
    B.add(root, snow, pad(sh));
    const sb = [];
    for (let k = 0; k <= 4; k++){
      const z = lerp(-3.45, RZ + .1, k / 4);
      sb.push([(r0() - .5) * .06, topAt(z) - .02, z, (.62 + .05 * r0()) * (k === 0 || k === 4 ? .75 : 1), .03 + .014 * r0()]);
    }
    B.add(root, snow, pad(sb));
  }

  const tris = B.finish();

  const lamps = {
    head: [V(.67, .68, FZ + .06), V(-.67, .68, FZ + .06)],
    park: [V(.93, .68, FZ + .04), V(-.93, .68, FZ + .04)],
    tail: [V(.87, .7, RZ - .07), V(-.87, .7, RZ - .07)],
    bar: [V(.4, .63, RZ - .06), V(-.4, .63, RZ - .06)],
    aim: V(0, -.6, 9),
  };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .85, [1, .92, .74].map(v => v * 1.6)]),
    ...lamps.park.map(p => [p, .3, [1, .55, .12].map(v => v * .6)]),
    ...lamps.tail.map(p => [p, .55, [1, .08, .04].map(v => v * .8)]),
    ...lamps.bar.map(p => [p, .45, [1, .07, .035].map(v => v * .5)]),
  ]);
  root.add(glow);
  const doorGrp = Object.fromEntries(DOORS.map(d => [d.key, d.grp]));
  root.userData = {
    tris, lamps, glow, doors: doorGrp,
    size: { length: (FZ + .168) - (RZ - .168), width: 2 * (.84 + .15), height: CROWN },
  };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    park.emissive.copy(park.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    bar.emissive.copy(bar.userData.emissiveBase).multiplyScalar(.04 + .96 * L);
    // the inside lit after dark, faintly (the scene keeps lights at .15 by day)
    const k = Math.max(0, Math.min(1, (L - .2) / .8)), kk = k * k * (3 - 2 * k);
    glass.emissive.copy(glass.userData.emissiveBase).multiplyScalar(kk);
    inside.emissive.copy(inside.userData.emissiveBase).multiplyScalar(kk);
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
    for (const d of DOORS){
      const o = Math.max(0, Math.min(1, st.doors?.[d.key] ?? 0));
      d.grp.rotation.y = -d.s * o * 65 * PI / 180;
    }
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
