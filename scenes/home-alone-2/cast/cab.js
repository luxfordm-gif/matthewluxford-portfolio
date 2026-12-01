// The yellow cab, after Matthew's 1990s New York taxi sheet (1 Dec 2026): a
// 1980s-90s Chevrolet Caprice, long, low and square-edged, in taxi yellow.
// The body is lofted from boxy cross-sections (flat flanks, a tight
// shoulder, the bonnet and the boot crowned a touch), the arches notched out
// of it; a flat front with quad rectangular headlamps in chrome either side
// of a chrome egg-crate grille; big wraparound chrome bumpers with a black
// rubbing strip, amber lamps in the front one; the long flat boot; red
// tail-lamp bars across the back with chrome ribs, a blank plate between
// them; chrome sill trim, chrome arch trim, chrome window frames, chrome
// mirrors on stalks, chrome door handles; the black-and-white checker band
// along the belt line, nose to tail (a pattern, no lettering); plain chrome
// hubcaps on black tyres; a thin aerial on the back wing; the roof light a
// black box with an amber lamp at each end, its face blank. No words,
// numbers, badges or stickers anywhere; plates blank. The glasshouse is
// upright (a formal rear window), the windows dark with seat backs against
// them, warm from inside at night. Snow on the roof, the roof light, the
// bonnet, the boot and the bumpers. ~5.38 long over the bumpers, 1.99 wide
// over them (1.94 the body), 1.41 to the roof, 1.56 to the top of the roof
// light, wheelbase 2.99. Faces +z, origin on the ground at its middle.
//
// The kerb-side rear door opens: in New York that's the right-hand side,
// which is −x when the car faces +z (its left, the driver's, is +x). Pass
// createCab({ door: 1 }) to hang it on +x instead.
//
// update({ lights, wheels, doors })
//   lights: 0..1, headlamps, the amber lamps, tail lamps, the roof light's
//           amber lamps, a faint warm inside (and the lamps' halos)
//   wheels: distance travelled; the wheels turn by it
//   doors:  { rear: 0 shut .. 1 open (~65°) }, the kerb-side rear door,
//           hinged on its front edge
// object.userData: { tris, lamps, glow, size, doors: { rear }, doorSide };
// lamps are car-space points.
import * as THREE from 'three';
import { Builder, mat, lampMat, boxX, cylG, ball, glowPoints, V, lerp } from '../../lights-on/cast/common.js';
import { rng } from '../../kit/tex.js';

const PI = Math.PI;
const SNOW = [.84, .87, .93];

// ---------------------------------------------------------------- plan
const FZ = 2.52, RZ = -2.57;            // the nose and the tail (bumpers beyond)
const HW = .97;                         // the flanks' half width
const RCF = .12, RCR = .1;              // the corners in plan, nose and tail
const WR = .33, WX = .8;                // wheels and track
const WF = 1.69, WB = -1.3;             // axles: wheelbase 2.99
const AR = .4, AY = .32;               // arches
const WAIST = .915, GUT = 1.37, CROWN = 1.41;
const WIN0 = .935, WIN1 = 1.33;         // the side windows' sill and head
const DZ0 = -.1, DZ1 = -.99;            // the rear door: hinge edge, back edge
const FD = 1.02;                        // the front door's front edge
const XN = .6;                          // the wheel wells' inner wall
// the flanks are near upright, a hair of tumblehome above the belt
const hwY = y => HW - .05 * Math.max(0, y - .6) ** 2 - .03 * Math.max(0, .45 - y);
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

// the shoulder line: the bonnet's edge falling a little to the nose, the
// belt along the doors, rising over the rear wheel to the boot, the boot
// rounding down at the tail; the crown in the middle on top of it (the
// bonnet's and the boot's); the underside
const tubTop = curve([[RZ, .93], [RZ + .03, .955], [RZ + .1, .965], [-1.4, .965], [-1.12, .93], [-.99, WAIST], [FD + .02, WAIST], [FD + .14, .92], [FZ - .2, .895], [FZ - .04, .885], [FZ, .87]]);
const crownZ = curve([[RZ, .015], [RZ + .15, .028], [-1.4, .028], [-1.2, .01], [.95, .01], [1.15, .05], [FZ - .15, .045], [FZ, .03]]);
const tubBot = curve([[RZ, .38], [RZ + .08, .33], [RZ + .25, .3], [FZ - .25, .3], [FZ - .08, .33], [FZ, .38]]);
const topAt = z => tubTop(z) + crownZ(z);
// the glasshouse: a raked screen, an upright back, the sides leaning in
const tG = y => (y - WAIST) / (GUT - WAIST);
const hxG = y => lerp(.865, .7, tG(y));
const zfG = y => lerp(1.05, .44, tG(y));
const zrG = y => lerp(-1.38, -1.04, tG(y));
const GRF = .08, GRR = .06;

// ---------------------------------------------------------------- geometry
// a loft through rings of points (each ring the same count, closed round),
// optionally capped at either end with a fan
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
function planRing(y, hx, zf, zr, rf, rr, na = 2){
  const pts = [];
  rf = Math.min(rf, hx * .95); rr = Math.min(rr, hx * .95);
  const arc = (cx, cz, r, a0, a1) => { for (let k = 0; k <= na; k++){ const a = a0 + (a1 - a0) * k / na; pts.push(V(cx + r * Math.cos(a), y, cz + r * Math.sin(a))); } };
  arc(hx - rf, zf - rf, rf, PI / 2, 0);
  arc(hx - rr, zr + rr, rr, 0, -PI / 2);
  arc(-hx + rr, zr + rr, rr, -PI / 2, -PI);
  arc(-hx + rf, zf - rf, rf, -PI, -3 * PI / 2);
  return pts;
}
// a polygon with its corners rounded (r each, or one per corner)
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
// a flat shape laid on a surface: map(u, v) → Vector3, facing `out`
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
// an open tube between two points, cheap, for seams and trim
function rod3(a, b, r, seg = 3){
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1, true);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  return g;
}
function polyRod(B, grp, m, pts, r, seg = 3){
  for (let i = 0; i < pts.length - 1; i++) B.add(grp, m, rod3(pts[i], pts[i + 1], r, seg));
}
// a snow pad: half-ellipse sections lofted through stations [x, y, z, hw,
// th] (y the base), tapered and capped at both ends
function pad(st){
  const rings = st.map(([x, y, z, hw, th]) => {
    const r = [];
    for (let k = 0; k <= 4; k++){ const a = k / 4 * PI; r.push(V(x + hw * Math.cos(a), y + th * Math.sin(a) ** .7, z)); }
    r.push(V(x, y - .015, z));
    return r;
  });
  return orient(loft(rings, true, true), V(0, 1, 0));
}
// a section [[out, up]] swept along a path [{ p, n }] (n the outward
// normal, in plan), capped at both ends
function sweep(path, sec){
  const rings = path.map(({ p, n }) => sec.map(([o, y]) => V(p.x + n.x * o, p.y + y, p.z + n.z * o)));
  return orient(loft(rings, true, true), path[path.length >> 1].n);
}
// the path of a wraparound bumper round the nose (f = 1) or the tail (−1):
// back along one flank, round the corner, across, round, back along the
// other; its face `E` the car's end, `xb` its flanks
function bumperPath(f, E, xb, rb, back){
  const path = [], cz = E - f * rb;
  const add = (x, z, nx, nz) => path.push({ p: V(x, 0, z), n: V(nx, 0, nz) });
  add(-xb, cz - f * back, -1, 0);
  for (let k = 0; k <= 3; k++){ const a = PI / 2 * k / 3; add(-(xb - rb) - rb * Math.cos(a), cz + f * rb * Math.sin(a), -Math.cos(a), f * Math.sin(a)); }
  for (let k = 3; k >= 0; k--){ const a = PI / 2 * k / 3; add((xb - rb) + rb * Math.cos(a), cz + f * rb * Math.sin(a), Math.cos(a), f * Math.sin(a)); }
  add(xb, cz - f * back, 1, 0);
  return path;
}

// the checker band's texture: two rows of squares, shared by every cab
let checkerTex = null;
function checker(){
  if (checkerTex) return checkerTex;
  const B = 4, W = 205;
  const d = new Uint8Array([B, B, B, 255, W, W, W, 255, W, W, W, 255, B, B, B, 255]);
  const t = new THREE.DataTexture(d, 2, 2, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return (checkerTex = t);
}

export function createCab({ door: DS = -1 } = {}){
  const root = new THREE.Group();
  root.name = 'cab';
  const B = new Builder();
  const paint = mat('nycCabYellow', [.78, .45, .022]);
  const seam = mat('nycCabSeam', [.05, .028, .004]);
  const well = mat('nycCabWell', [.01, .01, .011], { side: THREE.DoubleSide });
  const inside = mat('nycCabInside', [.012, .011, .011]);
  const black = mat('nycCabBlack', [.012, .012, .013]);
  const seat = mat('nycCabSeat', [.014, .012, .011]);
  const chrome = mat('nycCabChrome', [.64, .65, .68]);
  const bumper = mat('nycCabBumper', [.44, .45, .48]);
  const steel = mat('nycCabSteel', [.3, .31, .33]);
  const plate = mat('nycCabPlate', [.62, .63, .62]);
  const snow = mat('nycCabSnow', SNOW);
  const band = mat('nycCabChecker', [1, 1, 1]);
  if (!band.map){ band.map = checker(); band.needsUpdate = true; }
  const head = lampMat([.85, .82, .72], [1, .92, .74].map(v => v * 2.6));
  const park = lampMat([.8, .42, .06], [1, .55, .12].map(v => v * 1.5));
  const tail = lampMat([.36, .02, .02], [1, .08, .04].map(v => v * 1.6));
  const roofAmber = lampMat([.85, .42, .05], [1, .5, .08].map(v => v * 1.5));
  const glass = lampMat([.045, .05, .06], [1, .6, .28].map(v => v * .18));

  // ---------------------------------------------------------------- the body
  // stations: the tail's tight corners, the middle (dense round both arches,
  // so their cuts are round, with the door edges on stations), the nose's.
  // Each ring has a notch for the wheels: its roof follows the arch
  const st = [];
  const CAPN = 4;
  for (let i = CAPN; i >= 1; i--){ const t = Math.sin(i / CAPN * PI / 2); st.push([RZ + RCR - RCR * t, Math.pow(Math.max(0, 1 - t ** 4), .25)]); }
  {
    const z0 = RZ + RCR, z1 = FZ - RCF;
    const keys = [DZ0, DZ1, FD, z0, z1];
    for (const cz of [WF, WB]) for (let k = 0; k <= 10; k++) keys.push(cz + AR * Math.cos(k / 10 * PI));
    keys.sort((a, b) => a - b);
    const pri = keys.filter((z, i) => i === 0 || z - keys[i - 1] > .02);
    const all = [...pri];
    for (let z = z0; z < z1; z += .3) if (pri.every(p => Math.abs(p - z) > .1)) all.push(z);
    all.sort((a, b) => a - b);
    for (const z of all) if (z >= z0 - 1e-6 && z <= z1 + 1e-6) st.push([z, 1]);
  }
  for (let i = 1; i <= CAPN; i++){ const t = Math.sin(i / CAPN * PI / 2); st.push([FZ - RCF + RCF * t, Math.pow(Math.max(0, 1 - t ** 4), .25)]); }
  const rings = st.map(([z, w]) => {
    const b = tubBot(z), t = tubTop(z), c = crownZ(z), hw = HW * w;
    const ys = Math.max(b, archH(z));
    const xn = Math.min(XN, hw * .9);
    const H = t - ys;
    const rb = Math.min(.04, hw * .5, H * .25), rt = Math.min(.045, hw * .5, H * .3);
    const half = [[0, b, 0], [xn, b, 0], [xn, ys, 0], [hw - rb, ys, 1], [hw, ys + rb, 1]];
    const y0 = ys + rb, y1 = t - rt;
    for (let k = 1; k <= 3; k++) half.push([hw, y0 + (y1 - y0) * k / 4, 1]);
    half.push([hw, y1, 1], [hw - rt * .3, t - rt * .3, 1], [hw - rt, t, 1], [(hw - rt) * .55, t + c * .75, 0], [0, t + c, 0]);
    const tw = half.map(([x, y, k]) => [k ? x * hwY(y) / HW : x, y]);
    const ring = tw.map(([x, y]) => V(x, y, z));
    for (let k = tw.length - 2; k >= 1; k--) ring.push(V(-tw[k][0], tw[k][1], z));
    return ring;
  });
  // lift the kerb-side rear door's skin off the body onto its own hinge
  const HX = DS * hwY(.6), HZ = DZ0;
  const door = new THREE.Group();
  door.position.set(HX, 0, HZ);
  root.add(door);
  const toDoor = g => { g.translate(-HX, 0, -HZ); return g; };
  {
    const g = orient(loft(rings)).toNonIndexed();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    const keep = [[], []], dr = [[], []];
    for (let i = 0; i < p.length; i += 9){
      const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cy = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      const nx = (n[i] + n[i + 3] + n[i + 6]) / 3;
      const isDoor = DS * cx > .7 && DS * nx > .3 && cz < DZ0 && cz > DZ1 && cy > .345;
      const dst = isDoor ? dr : keep;
      for (let k = 0; k < 9; k++){ dst[0].push(isDoor ? p[i + k] - (k % 3 === 0 ? HX : k % 3 === 2 ? HZ : 0) : p[i + k]); dst[1].push(n[i + k]); }
    }
    const mk = ([pp, nn]) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); return q; };
    B.add(root, paint, mk(keep));
    B.add(door, paint, mk(dr));
  }
  // behind the door: a dark opening in the body, the door's own inner panel
  {
    const x0 = hwY(.6) - .09, x1 = hwY(.6) - .07, xs = (a, b) => [Math.min(DS * a, DS * b), Math.max(DS * a, DS * b)];
    B.add(root, inside, boxX(...xs(x0, x1), .36, WAIST - .01, DZ1 + .01, DZ0 - .01));
    B.add(door, inside, toDoor(boxX(...xs(x0 + .03, x0 + .045), .4, WAIST - .03, DZ1 + .04, DZ0 - .03)));
  }
  // the wheel wells, dark
  for (const cz of [WF, WB]) for (const s of [1, -1]){
    const c = new THREE.CylinderGeometry(AR - .004, AR - .004, HW - .03 - XN, 10, 1, true, -.3, PI + .6);
    c.rotateZ(PI / 2); c.translate(s * (XN + HW - .03) / 2, AY, cz);
    B.add(root, well, c);
    const d = new THREE.CircleGeometry(AR - .004, 10, -.3, PI + .6);
    d.rotateY(PI / 2); d.translate(s * XN, AY, cz);
    B.add(root, well, d);
  }
  // a thin chrome trim round each arch
  for (const cz of [WF, WB]) for (const s of [1, -1]){
    const lip = new THREE.TorusGeometry(AR + .006, .012, 3, 10, PI + .1); lip.rotateZ(-.05); lip.rotateY(PI / 2);
    lip.translate(s * (hwY(.5) + .002), AY, cz);
    B.add(root, bumper, lip);
  }
  // the undertray
  B.add(root, black, boxX(-.7, .7, .2, .31, -2.3, 2.3));

  // ---------------------------------------------------------------- the cabin
  {
    const lv = [WAIST - .05, WAIST, 1.05, 1.15, 1.26, GUT];
    B.add(root, paint, orient(loft(lv.map(y => planRing(y, hxG(y), zfG(y), zrG(y), GRF, GRR)))));
  }
  // the roof: flat, its edges rounded, a touch over the glasshouse
  const roofRing = (y, dx, df, dr, zcap = 9) => planRing(y, hxG(GUT) + .018 - dx, Math.min(zcap, zfG(GUT) + .025 - df), zrG(GUT) - .02 + dr, Math.max(.1 - dx * .2, .04), Math.max(.08 - dx * .2, .04));
  const ROOF = [[GUT - .03, 0, 0, 0], [GUT + .006, 0, 0, 0], [GUT + .02, .02, .025, .02], [GUT + .031, .07, .07, .06], [CROWN - .003, .2, .16, .14], [CROWN, .4, .3, .28]];
  B.add(root, paint, orient(loft(ROOF.map(([y, dx, df, dr]) => roofRing(y, dx, df, dr)), false, true), V(0, 1, 0)));
  // the windows: a surround (chrome at the sides, black rubber front and
  // back), the glass on it (lit from inside at night), seat backs dark
  // against it. The kerb-side rear door carries its own panes and frame;
  // the body under them is dark, so the open door shows the inside
  {
    const grow = .018;
    const pane = (grp, c, r, map, out, rim, d0 = 0) => {
      const cen = c.reduce((a, b) => [a[0] + b[0] / c.length, a[1] + b[1] / c.length], [0, 0]);
      const big = c.map(([u, v]) => [u + Math.sign(u - cen[0]) * grow, v + Math.sign(v - cen[1]) * grow]);
      const g1 = laid(roundPoly(big, Array.isArray(r) ? r.map(x => x + grow) : r + grow), map(d0 + .003), out);
      const g2 = laid(roundPoly(c, r), map(d0 + .007), out);
      if (grp === door){ toDoor(g1); toDoor(g2); }
      B.add(grp, rim, g1);
      B.add(grp, glass, g2);
    };
    // the screen
    const scr = v => hxG(v) - GRF - .035;
    pane(root, [[-scr(.975), .975], [scr(.975), .975], [scr(WIN1), WIN1], [-scr(WIN1), WIN1]], .035,
      d => (u, v) => V(u, v, zfG(v) + d * 1.6), V(0, .5, 1), black);
    // the back window, near upright
    const bw = v => hxG(v) - GRR - .05;
    pane(root, [[bw(1.0), 1.0], [-bw(1.0), 1.0], [-bw(WIN1), WIN1], [bw(WIN1), WIN1]], .04,
      d => (u, v) => V(u, v, zrG(v) - d * 1.3), V(0, .4, -1), black);
    {
      const map = (u, v) => V(u, v, zrG(v) - .014);
      B.add(root, seat, laid(roundPoly([[.62, 1.0], [-.62, 1.0], [-.6, 1.13], [.6, 1.13]], [.01, .01, .05, .05]), map, V(0, .4, -1)));
    }
    // the sides: the front door's window, the rear door's, its narrow vent
    const fF = y => zfG(y) - GRF - .045;
    const sideC = (z0, z1) => [[z1(WIN0), WIN0], [z0(WIN0), WIN0], [z0(WIN1), WIN1], [z1(WIN1), WIN1]];
    const k = v => () => v;
    for (const s of [1, -1]){
      const map = d => (u, v) => V(s * (hxG(v) + d), v, u), out = V(s, .2, 0);
      const grp = s === DS ? door : root;
      pane(root, sideC(fF, k(-.015)), [.025, .025, .09, .03], map, out, chrome);
      if (s === DS){
        // dark under the door's panes, so the open door shows the inside
        B.add(root, inside, laid(roundPoly(sideC(k(-.13), k(-.97)), .02), map(.001), out));
        pane(door, sideC(k(-.13), k(-.8)), [.025, .025, .03, .03], map, out, chrome, .003);
        pane(door, sideC(k(-.845), k(-.965)), [.02, .02, .02, .04], map, out, chrome, .003);
      } else {
        pane(root, sideC(k(-.13), k(-.8)), [.025, .025, .03, .03], map, out, chrome);
        pane(root, sideC(k(-.845), k(-.965)), [.02, .02, .02, .04], map, out, chrome);
      }
      // seat backs: the front seat's head, the bench in the back
      B.add(root, seat, laid(roundPoly([[.36, WIN0 + .005], [.02, WIN0 + .005], [.02, 1.16], [.36, 1.16]], [.005, .005, .06, .06]), map(.012), out));
      const rs = laid(roundPoly([[-.42, WIN0 + .005], [-.78, WIN0 + .005], [-.78, 1.12], [-.42, 1.12]], [.005, .005, .05, .05]), map(s === DS ? .016 : .012), out);
      if (grp === door) toDoor(rs);
      B.add(grp, seat, rs);
      // the B pillar between the doors' glass, black
      B.add(root, black, laid(roundPoly([[-.015, WAIST + .005], [-.13, WAIST + .005], [-.13, GUT - .01], [-.015, GUT - .01]], .005), map(.004), out));
    }
    // the wheel through the screen (left-hand drive: the driver on +x)
    const pts = [];
    for (let k = 0; k <= 8; k++){ const a = PI * .1 + k / 8 * PI * .8; pts.push(V(.38 + .17 * Math.cos(a), .985 + .08 * Math.sin(a), zfG(1.02) - .03)); }
    polyRod(B, root, seat, pts, .014);
  }

  // ---------------------------------------------------------------- flanks
  // shut lines, chrome handles, chrome sill trim, the checker band, the
  // mirrors on stalks
  const bands = [];
  const YB0 = .815, YB1 = .855, SQ = (YB1 - YB0) / 2;
  const bandG = (s, z0, z1) => {
    const x = s * (hwY((YB0 + YB1) / 2) + .003), u = z => z / (2 * SQ);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x, YB0, z0, x, YB0, z1, x, YB1, z1, x, YB1, z0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([s, 0, 0, s, 0, 0, s, 0, 0, s, 0, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([u(z0), 0, u(z1), 0, u(z1), 1, u(z0), 1], 2));
    g.setIndex(s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    return g;
  };
  const addBand = (grp, g) => { const m = new THREE.Mesh(g, band); m.receiveShadow = true; grp.add(m); bands.push(m); };
  for (const s of [1, -1]){
    const at = (z, y, d = .003) => V(s * (hwY(y) + d), y, z);
    const grp = s === DS ? door : root;
    const o = s === DS ? V(-HX, 0, -HZ) : V();
    // the doors' edges: the front door's front, the shared edge at the
    // pillar, the rear door's back (down to its arch), the doors' feet
    const ys = [.35, .5, .65, .8, WAIST - .01];
    polyRod(B, root, seam, ys.map(y => at(FD, y)), .006);
    polyRod(B, root, seam, ys.map(y => at(DZ0, y)), .006);
    polyRod(B, root, seam, [archY(DZ1, WB) + .02, .8, WAIST - .01].map(y => at(DZ1, y)), .006);
    polyRod(B, root, seam, [FD, .3, DZ0].map(z => at(z, .35)), .006);
    polyRod(B, grp, seam, [DZ0 - .01, -.5, WB + AR + .01].map(z => at(z, .352).add(o)), .006);
    // the band, nose to tail, the door's share on the door
    const zb0 = RZ + RCR + .02, zb1 = FZ - RCF - .04;
    if (s === DS){
      addBand(root, bandG(s, DZ0, zb1));
      addBand(root, bandG(s, zb0, DZ1));
      const g = bandG(s, DZ1 + .004, DZ0 - .004); g.translate(-HX, 0, -HZ); addBand(door, g);
    } else addBand(root, bandG(s, zb0, zb1));
    // handles at the back of each door
    const hb = (z, g, off) => {
      const x = hwY(.875);
      B.add(g, chrome, boxX(Math.min(s * (x - .004), s * (x + .016)), Math.max(s * (x - .004), s * (x + .016)), .863, .887, z - .075, z + .075).translate(off.x, 0, off.z));
    };
    hb(.12, root, V());
    hb(-.86, grp, o);
    // the sill trim between the arches
    B.add(root, chrome, boxX(Math.min(s * (HW - .02), s * (HW + .006)), Math.max(s * (HW - .02), s * (HW + .006)), .29, .325, WB + AR + .03, WF - AR - .03));
    // the mirror: a chrome box on a stalk at the screen's foot
    const m0 = at(.86, .93, -.01), m1 = V(s * (HW + .045), .975, .84);
    B.add(root, chrome, rod3(m0, m1, .012, 3));
    B.add(root, chrome, boxX(-.055, .055, -.04, .04, -.02, .02).translate(m1.x + s * .03, m1.y + .035, m1.z));
    // a red marker on the back wing, an amber one on the front
    B.add(root, tail, boxX(Math.min(s * HW, s * (HW + .008)), Math.max(s * HW, s * (HW + .008)), .6, .72, RZ + .2, RZ + .25));
    B.add(root, park, boxX(Math.min(s * HW, s * (HW + .008)), Math.max(s * HW, s * (HW + .008)), .62, .66, FZ - .26, FZ - .19));
  }

  // ---------------------------------------------------------------- the nose
  // the egg-crate grille in its chrome frame between the quad headlamps,
  // each pair in one chrome bezel
  const GW = .45, GY0 = .56, GY1 = .79;
  {
    B.add(root, black, boxX(-GW, GW, GY0, GY1, FZ - .05, FZ + .004));
    const fr = roundPoly([[-GW, GY0], [GW, GY0], [GW, GY1], [-GW, GY1]], .02, 1).map(p => V(p.x, p.y, FZ + .012));
    fr.push(fr[0]);
    polyRod(B, root, chrome, fr, .018, 4);
    for (let k = 1; k <= 3; k++){ const y = lerp(GY0, GY1, k / 4); B.add(root, chrome, boxX(-GW, GW, y - .007, y + .007, FZ - .01, FZ + .012)); }
    for (let k = -4; k <= 4; k++){ const x = k * GW / 5; B.add(root, chrome, boxX(x - .007, x + .007, GY0, GY1, FZ - .01, FZ + .012)); }
  }
  for (const s of [1, -1]){
    B.add(root, chrome, boxX(Math.min(s * .485, s * .935), Math.max(s * .485, s * .935), .6, .765, FZ - .05, FZ + .008));
    for (const [a, b] of [[.51, .7], [.725, .91]]) B.add(root, head, boxX(Math.min(s * a, s * b), Math.max(s * a, s * b), .622, .742, FZ - .03, FZ + .014));
  }
  // the bumpers: chrome, chunky, wrapping round the corners, a black
  // rubbing strip along the face, snow along the top; amber lamps in the
  // front one; the plates blank
  const BSEC = [[-.06, -.125], [.1, -.13], [.135, -.08], [.148, 0], [.142, .08], [.11, .125], [-.06, .12]];
  const RSEC = [[.14, -.022], [.158, -.016], [.16, .016], [.14, .022]];
  for (const f of [1, -1]){
    const E = f > 0 ? FZ + .02 : RZ - .02, by = f > 0 ? .4 : .41;
    const path = bumperPath(f, E, .855, .2, f > 0 ? .17 : .2);
    for (const q of path) q.p.y = by;
    B.add(root, bumper, sweep(path, BSEC));
    B.add(root, black, sweep(path.slice(1, -1), RSEC.map(([o, y]) => [o, y - .03])));
    // snow on the top, across and round the corners
    const sn = path.slice(1, -1).map(({ p, n }) => [p.x + n.x * .04, by + .118, p.z + n.z * .04]);
    for (let i = 0; i < sn.length - 1; i++){
      const a = V(...sn[i]), b = V(...sn[i + 1]), mid = a.clone().add(b).multiplyScalar(.5), L = a.distanceTo(b);
      const g = new THREE.CylinderGeometry(.045, .055, L + .02, 4, 1, false, 0, PI);
      g.rotateZ(PI / 2); g.scale(1, .4, 1);
      g.rotateY(Math.atan2(b.x - a.x, b.z - a.z) + PI / 2);
      g.translate(mid.x, mid.y, mid.z);
      B.add(root, snow, g);
    }
  }
  for (const s of [1, -1]) B.add(root, park, boxX(Math.min(s * .54, s * .72), Math.max(s * .54, s * .72), .3, .345, FZ + .15, FZ + .17));
  B.add(root, plate, boxX(-.17, .17, .22, .36, FZ + .155, FZ + .175));

  // ---------------------------------------------------------------- the tail
  // the red bars across the back in chrome, ribbed; the plate between them
  for (const s of [1, -1]){
    const xs = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    B.add(root, chrome, boxX(...xs(.17, .94), .565, .785, RZ - .012, RZ + .05));
    B.add(root, tail, boxX(...xs(.19, .92), .58, .77, RZ - .022, RZ + .04));
    for (const x of [.43, .67]) B.add(root, chrome, boxX(...xs(x - .008, x + .008), .58, .77, RZ - .028, RZ));
  }
  B.add(root, plate, boxX(-.15, .15, .6, .74, RZ - .016, RZ + .01));
  B.add(root, seam, boxX(-.86, .86, .8, .808, RZ - .004, RZ + .01));

  // ---------------------------------------------------------------- the roof light
  // a black box across the roof towards its front, an amber lamp at each
  // end, chrome trim top and bottom, its face blank
  const RLZ = .1, RLY = CROWN, RLH = .14, RLD = .13;
  B.add(root, black, boxX(-.19, .19, RLY - .02, RLY + .02, RLZ - .09, RLZ + .09));
  B.add(root, chrome, boxX(-.27, .27, RLY + .02, RLY + .032, RLZ - RLD / 2 - .01, RLZ + RLD / 2 + .01));
  B.add(root, black, boxX(-.18, .18, RLY + .032, RLY + RLH - .012, RLZ - RLD / 2, RLZ + RLD / 2));
  B.add(root, chrome, boxX(-.27, .27, RLY + RLH - .012, RLY + RLH, RLZ - RLD / 2 - .01, RLZ + RLD / 2 + .01));
  for (const s of [1, -1]) B.add(root, roofAmber, boxX(Math.min(s * .18, s * .265), Math.max(s * .18, s * .265), RLY + .032, RLY + RLH - .012, RLZ - RLD / 2 + .005, RLZ + RLD / 2 - .005));
  // the aerial on the back wing, driver's side
  B.add(root, chrome, rod3(V(.8, tubTop(-2.05) - .01, -2.05), V(.8, 1.55, -2.1), .004, 3));

  // ---------------------------------------------------------------- wheels
  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = new THREE.Group();
    const tyre = new THREE.LatheGeometry([[.21, -.11], [WR - .03, -.112], [WR, -.06], [WR, .06], [WR - .03, .112], [.21, .11]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
    tyre.rotateZ(PI / 2);
    B.add(g, black, tyre);
    const rim = cylG(.21, .21, .2, 12, true); rim.rotateZ(PI / 2);
    B.add(g, steel, rim);
    const disc = new THREE.CircleGeometry(.21, 12); disc.rotateY(s * PI / 2); disc.translate(s * .085, 0, 0);
    B.add(g, chrome, disc);
    const cap = ball(.17, 12, 2, 0, 2 * PI, 0, PI / 2); cap.scale(1, .25, 1); cap.rotateZ(-s * PI / 2); cap.translate(s * .09, 0, 0);
    B.add(g, chrome, cap);
    // a dark ring at the cap's edge, and a mark so the spin shows
    const ring = cylG(.18, .18, .012, 12, true); ring.rotateZ(PI / 2); ring.translate(s * .092, 0, 0);
    B.add(g, black, ring);
    B.add(g, black, boxX(-.005, .005, -.016, .016, -.016, .016).translate(s * .132, .12, 0));
    g.position.set(s * WX, WR, z);
    root.add(g);
    wheels.push(g);
  }

  // ---------------------------------------------------------------- the snow
  const r0 = rng(29);
  // a cushion over the roof behind the light, lumpy at its edges; a pad in
  // front of the light and on its top
  {
    const lv = [[GUT + .026, .08, .1, .09, 0], [GUT + .03, .1, .12, .11, .016], [GUT + .034, .14, .15, .14, .032], [CROWN - .003, .23, .2, .19, .045], [CROWN, .41, .33, .31, .052]];
    const rings = lv.map(([y, dx, df, dr, up], i) => roofRing(y + up, dx, df, dr, RLZ - .12).map(p => {
      if (i > 0){
        const n = .03 * Math.sin(p.z * 8 + p.x * 5 + i) + .02 * Math.sin(p.z * 19 - p.x * 3);
        p.x *= 1 + n;
        if (i > 1) p.y += .02 * Math.sin(p.z * 6 + p.x * 9) * (i - 1) / 3;
      }
      return p;
    }));
    B.add(root, snow, orient(loft(rings, false, true), V(0, 1, 0)));
    B.add(root, snow, pad([[0, CROWN - .004, RLZ + .1, .3, .012], [0, CROWN - .003, RLZ + .18, .45, .03], [0, CROWN - .006, zfG(GUT) - .02, .4, .015]]));
    B.add(root, snow, pad([[0, RLY + RLH, RLZ - .055, .2, .012], [0, RLY + RLH, RLZ, .25, .03], [0, RLY + RLH, RLZ + .055, .2, .012]]));
  }
  // the bonnet and the boot
  {
    const st = [];
    for (let k = 0; k <= 6; k++){
      const z = lerp(1.14, FZ - .1, k / 6);
      st.push([(r0() - .5) * .06, topAt(z) - .006, z, (.66 + .06 * r0()) * (k === 0 || k === 6 ? .75 : 1), .028 + .014 * r0()]);
    }
    B.add(root, snow, pad(st));
    const sb = [];
    for (let k = 0; k <= 5; k++){
      const z = lerp(-1.44, RZ + .1, k / 5);
      sb.push([(r0() - .5) * .06, topAt(z) - .006, z, (.7 + .05 * r0()) * (k === 0 || k === 5 ? .75 : 1), .03 + .014 * r0()]);
    }
    B.add(root, snow, pad(sb));
  }

  let tris = B.finish();
  for (const m of bands) tris += m.geometry.index.count / 3;

  const lamps = {
    head: [V(.71, .68, FZ + .06), V(-.71, .68, FZ + .06)],
    park: [V(.63, .32, FZ + .2), V(-.63, .32, FZ + .2)],
    tail: [V(.55, .68, RZ - .07), V(-.55, .68, RZ - .07)],
    roof: [V(.225, RLY + .085, RLZ), V(-.225, RLY + .085, RLZ)],
    aim: V(0, -.6, 9),
  };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .8, [1, .92, .74].map(v => v * 1.6)]),
    ...lamps.park.map(p => [p, .3, [1, .55, .12].map(v => v * .6)]),
    ...lamps.tail.map(p => [p, .55, [1, .08, .04].map(v => v * .8)]),
    ...lamps.roof.map(p => [p, .4, [1, .5, .08].map(v => v * .9)]),
  ]);
  root.add(glow);
  root.userData = {
    tris, lamps, glow, doors: { rear: door }, doorSide: DS,
    size: { length: (FZ + .17) - (RZ - .17), width: 2 * (.855 + .148), height: RLY + RLH },
  };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    park.emissive.copy(park.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    roofAmber.emissive.copy(roofAmber.userData.emissiveBase).multiplyScalar(.06 + .94 * L);
    // the inside lit after dark, faintly (the scene keeps lights at .15 by day)
    const k = Math.max(0, Math.min(1, (L - .2) / .8));
    glass.emissive.copy(glass.userData.emissiveBase).multiplyScalar(k * k * (3 - 2 * k));
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
    const d = Math.max(0, Math.min(1, st.doors?.rear ?? 0));
    door.rotation.y = -DS * d * 65 * PI / 180;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
