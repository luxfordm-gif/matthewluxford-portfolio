// The black cab, after Matthew's London Christmas taxi sheet (29 Nov 2026):
// a classic London taxi on Austin FX4 lines, short and tall. The body is
// lofted from rounded cross-sections: a tub with a little tumblehome and a
// round tail in plan and in profile, the rear arch cut into it; a narrow
// bonnet between two separate front wings, each a rounded pontoon with the
// headlamp pod in its nose, the arch cut out of it, sweeping down the front
// door into a sill that runs back to the rear arch. A tall glasshouse with an
// upright screen, three side windows a side, a domed roof rounding down at
// both ends. Big round headlamps in chrome rings with small amber lamps
// under them, the upright chrome slatted grille with a holly wreath and a
// red bow on it, chrome bumpers with overriders, upright tail lamps (red
// over amber), chrome hubcaps, chrome mirrors on stalks, rear doors hinged at
// the back (their handles and the front doors' meeting at the centre
// pillar), the roof sign a plain amber box (no lettering), plates blank
// (black front, yellow rear). Snow thick on the roof, on the sign, the
// bonnet, the wing tops and along the sills, the bumpers and the boot. At
// night the windows glow warm from the lit inside, the seat backs dark
// against them. ~4.56 long over the bumpers, 1.75 wide, 1.78 to the roof
// (1.94 to the top of the sign), wheelbase 2.81. Faces +z, origin on the
// ground at its middle.
//
// update({ lights, wheels })
//   lights: 0..1, headlamps, amber lamps, tail lamps, the roof sign, the warm
//           windows (and the lamps' halos)
//   wheels: distance travelled; the wheels turn by it
// object.userData: { tris, lamps, glow, size }; lamps are car-space points.
import * as THREE from 'three';
import { Builder, mat, lampMat, boxX, cylG, tubeG, ball, sideExtrude, arcPts, glowPoints, V, lerp, sst } from '../../lights-on/cast/common.js';
import { rng } from '../../kit/tex.js';

const PI = Math.PI;
const SNOW = [.84, .87, .93];

// ---------------------------------------------------------------- plan
const FZ = 2.1, RZ = -2.12;             // the wings' noses and the tail (bumpers beyond)
const HW = .83;                         // the tub's half width, widest at the flanks
const XI = .44, XO = .875;              // the front wings, inner and outer
const WR = .345, WX = .69;              // wheels and track
const WF = 1.37, WB = -1.43;            // axles: wheelbase 2.8
const AR = .43, AY = WR;                // arches
const WAIST = 1.12, GUT = 1.7, CROWN = 1.79;
const WIN0 = 1.165, WIN1 = 1.655;       // the windows' sill and head
const RCR = .26, TUBF = .95, RCF = .08; // the tub's round tail and front in plan
const hwY = y => HW - .2 * (y - .62) ** 2;   // tumblehome
const archY = (z, cz) => { const d = z - cz; return Math.abs(d) < AR ? AY + Math.sqrt(AR * AR - d * d) : -1; };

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

// the tub's profile: the waist the length of the cabin, a short boot
// rounding over into an upright tail; the underside
const tubTop = curve([[RZ, .93], [RZ + .02, .99], [-2.07, 1.04], [-1.98, 1.085], [-1.88, 1.108], [-1.8, WAIST], [TUBF, WAIST]]);
const tubBot = curve([[RZ, .4], [RZ + .04, .35], [RZ + .12, .31], [-1.9, .3], [TUBF, .3]]);
// the wings' top line: level along the bonnet, curving down the front
// door's leading edge into the sill
const wTop = curve([[-1.0, .4], [.4, .4], [.55, .46], [.67, .6], [.76, .8], [.83, .94], [.91, 1.01], [1.1, 1.035], [1.5, 1.04], [1.9, 1.03], [FZ, 1.01]]);
const wXo = z => lerp(.866, XO, sst(.3, .8, z));
const wXi = z => lerp(.74, XI, sst(.6, .85, z));
// the glasshouse: sides leaning in a little, the screen near upright over
// the back of the front arch, the back upright at the waist and curving in
// towards the roof
const tG = y => (y - WAIST) / (GUT - WAIST);
const hxG = y => lerp(.74, .645, tG(y));
const zfG = y => lerp(.86, .73, tG(y));
const zrG = y => -1.82 + .3 * Math.max(0, tG(y)) ** 1.7;
const GRF = .09, GRR = .2;
// the bonnet between the wings
const BH = .45;
const bTop = curve([[.8, 1.13], [1.2, 1.12], [1.7, 1.1], [1.95, 1.08], [2.03, 1.06], [2.07, 1.04]]);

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
function planRing(y, hx, zf, zr, rf, rr, na = 3){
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
function roundPoly(c, r, n = 3){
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
// the tail's surface z at (x, y), for things laid on it
function tailZ(x, y){
  const w = Math.min(.999, Math.abs(x) / hwY(y));
  return RZ + RCR - RCR * Math.pow(1 - w ** 4, .25);
}

// a pane on a curved surface, as a grid: rows up v, each from −w(v) to
// w(v) across u with its corners rounded by r; map(u, v) → Vector3
function paneGrid(w, v0, v1, r, map, out, nv = 6, nu = 4){
  const pos = [], idx = [];
  for (let i = 0; i <= nv; i++){
    const v = v0 + (v1 - v0) * i / nv;
    const e = v < v0 + r ? v0 + r - v : v > v1 - r ? v - (v1 - r) : 0;
    const hw = w(v) - r + Math.sqrt(Math.max(0, r * r - e * e));
    for (let j = 0; j <= nu; j++){ const p = map(-hw + 2 * hw * j / nu, v); pos.push(p.x, p.y, p.z); }
  }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++){
    const a = i * (nu + 1) + j, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (V().fromBufferAttribute(g.attributes.normal, 0).dot(out) < 0){
    for (let k = 0; k < idx.length; k += 3){ const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

export function createCab(){
  const root = new THREE.Group();
  root.name = 'cab';
  const B = new Builder();
  const paint = mat('cabPaint', [.026, .028, .034]);
  const seam = mat('cabSeam', [.006, .006, .008]);
  const well = mat('cabWell', [.01, .01, .011], { side: THREE.DoubleSide });
  const steel = mat('cabSteel', [.05, .05, .055]);
  const black = mat('cabBlack', [.012, .012, .013]);
  const seat = mat('cabSeat', [.012, .011, .011]);
  const chrome = mat('cabChrome', [.64, .65, .68]);
  const plateB = mat('cabPlate', [.015, .015, .016]);
  const plateY = mat('cabPlateYellow', [.75, .5, .05]);
  const holly = mat('cabHolly', [.03, .1, .035]);
  const hollyLt = mat('cabHollyLt', [.07, .17, .05]);
  const berry = mat('cabBerry', [.6, .02, .02]);
  const ribbon = mat('cabRibbon', [.62, .03, .03]);
  const snow = mat('cabSnow', SNOW);
  const head = lampMat([.85, .82, .72], [1, .9, .7].map(v => v * 2.6));
  const side = lampMat([.8, .4, .08], [1, .55, .12].map(v => v * 1.6));
  const tail = lampMat([.35, .02, .02], [1, .08, .04].map(v => v * 1.6));
  const tailA = lampMat([.7, .32, .04], [1, .5, .1].map(v => v * .5));
  const sign = lampMat([.72, .3, .03], [1, .42, .05].map(v => v * .95));
  const glass = lampMat([.06, .065, .075], [1, .58, .24].map(v => v * .6));

  // ---------------------------------------------------------------- the tub
  // stations: the round tail, the middle (dense round the rear arch, so its
  // cut is round), a small round front hidden by the wings and the bonnet.
  // Each ring has a notch for the rear wheel: its roof follows the arch
  {
    const st = [];
    const CAPN = 6;
    for (let i = 0; i <= CAPN; i++){
      const a = PI / 2 * (1 - i / CAPN);
      st.push([RZ + RCR - RCR * Math.sqrt(Math.sin(a)), Math.sqrt(Math.cos(a))]);
    }
    const mid = [];
    for (let k = 0; k <= 9; k++) mid.push(WB + AR * Math.cos(k / 9 * PI));
    mid.sort((a, b) => a - b);
    for (const z of mid) if (z - st[st.length - 1][0] > .03 && TUBF - RCF - z > .03) st.push([z, 1]);
    for (let i = 0; i <= 3; i++){
      const a = PI / 2 * i / 3;
      st.push([TUBF - RCF + RCF * Math.sqrt(Math.sin(a)), Math.sqrt(Math.cos(a))]);
    }
    const rings = st.map(([z, w]) => {
      const b = tubBot(z), t = tubTop(z), hw = HW * w;
      const ys = Math.max(b, archY(z, WB));
      const xn = Math.min(.55, hw * .9);
      const rb = Math.min(.05, hw * .5), rt = Math.min(.06, hw * .5);
      const half = [[0, b, 0], [xn, b, 0], [xn, ys, 0], [hw - rb, ys, 1], [hw - rb + rb * Math.cos(-PI / 4), ys + rb + rb * Math.sin(-PI / 4), 1]];
      const y0 = ys + rb, y1 = t - rt;
      half.push([hw, y0, 1], [hw, y1, 1], [hw - rt + rt * Math.cos(PI / 4), y1 + rt * Math.sin(PI / 4), 1], [hw - rt, t, 1], [0, t + .016, 0]);
      const tw = half.map(([x, y, k]) => [k ? x * hwY(y) / HW : x, y]);
      const ring = tw.map(([x, y]) => V(x, y, z));
      for (let k = tw.length - 2; k >= 1; k--) ring.push(V(-tw[k][0], tw[k][1], z));
      return ring;
    });
    B.add(root, paint, orient(loft(rings)));
  }

  // ---------------------------------------------------------------- the wings
  // each a rounded pontoon: the arch cut by its underside, the nose rounding
  // to the headlamp pod, the tail curving down the front door and running
  // back as the sill to the rear arch
  const RCW = .2;
  for (const s of [1, -1]){
    const zs = [-.99, -.97, .4, .52, .62, .7, .78, .86];
    for (let k = 9; k >= 0; k--) zs.push(WF + AR * Math.cos(k / 9 * PI));
    const ring = (z, w) => {
      const xo = wXo(z), xi = wXi(z), t = wTop(z);
      const yb = Math.max(z > WF ? .42 : .27, archY(z, WF));
      const H = t - yb;
      const rt = Math.min(.22, H * .5, (xo - xi) * .55), rb = Math.min(.05, H * .2), ri = Math.min(.04, H * .2);
      const pts = [[xi, yb], [xo - rb - .01, yb], [xo - .01, yb + rb], [xo, (yb + rb + t - rt) / 2], [xo - .012, t - rt]];
      for (const a of [PI / 6, PI / 3]) pts.push([xo - .012 - rt + rt * Math.cos(a), t - rt + rt * Math.sin(a)]);
      pts.push([xo - .012 - rt, t], [(xo - .012 - rt + xi + ri) / 2, t + .01], [xi + ri, t], [xi, t - ri]);
      const xc = (xi + xo) / 2, yc = (yb + t) / 2 + .03, sy = .55 + .45 * w;
      return pts.map(([x, y]) => V(s * (xc + (x - xc) * w), yc + (y - yc) * sy, z));
    };
    const rings = zs.map(z => ring(z, z < -.98 ? .05 : 1));
    for (let i = 1; i <= 4; i++){
      const a = PI / 2 * i / 4;
      rings.push(ring(FZ - RCW + RCW * Math.sqrt(Math.sin(a)), Math.max(.04, Math.sqrt(Math.cos(a)))));
    }
    B.add(root, paint, orient(loft(rings, true, true), V(s, 0, 0)));
  }
  // the wheel wells, dark
  for (const [cz, x0, x1] of [[WF, XI + .02, XO - .03], [WB, .55, HW - .04]]) for (const s of [1, -1]){
    const c = new THREE.CylinderGeometry(AR - .004, AR - .004, x1 - x0, 10, 1, true, -.25, PI + .5);
    c.rotateZ(PI / 2); c.translate(s * (x0 + x1) / 2, AY, cz);
    B.add(root, well, c);
    const d = new THREE.CircleGeometry(AR - .004, 10, -.25, PI + .5);
    d.rotateY(PI / 2); d.translate(s * x0, AY, cz);
    B.add(root, well, d);
  }
  // a lip round each arch, snow along its top
  for (const [cz, x] of [[WB, hwY(.5) - .01], [WF, XO - .01]]) for (const s of [1, -1]){
    const lip = new THREE.TorusGeometry(AR + .01, .028, 3, 8, PI + .16); lip.rotateZ(-.08); lip.scale(1, 1, 1.5); lip.rotateY(PI / 2);
    lip.translate(s * x, AY, cz);
    B.add(root, paint, lip);
    const sn = new THREE.TorusGeometry(AR + .028, .026, 3, 6, PI * .7); sn.rotateZ(PI * .15); sn.scale(1, 1, 1.5); sn.rotateY(PI / 2);
    sn.translate(s * (x + .004), AY + .008, cz);
    B.add(root, snow, sn);
  }

  // ---------------------------------------------------------------- the bonnet
  {
    const zs = [.8, 1.2, 1.6, 1.85, 1.98, 2.05];
    const ring = (z, hw, t) => {
      const r = .08, half = [[0, .44], [hw - .03, .44], [hw, .47], [hw, t - r]];
      half.push([hw - r + r * Math.cos(PI / 4), t - r + r * Math.sin(PI / 4)], [hw - r, t], [(hw - r) * .5, t + .02], [0, t + .026]);
      const out = half.map(([x, y]) => V(x, y, z));
      for (let k = half.length - 2; k >= 1; k--) out.push(V(-half[k][0], half[k][1], z));
      return out;
    };
    const rings = zs.map(z => ring(z, BH, bTop(z)));
    rings.push(ring(2.08, BH - .01, 1.025), ring(2.095, BH - .03, 1.0));
    B.add(root, paint, orient(loft(rings, true, true), V(1, 0, 0)));
    for (const s of [1, -1]) polyRod(B, root, seam, [.82, 1.4, 2.0, 2.07].map(z => V(s * (BH + .006), bTop(z) - .05, z)), .008);
  }

  // ---------------------------------------------------------------- the cabin
  // the roof's levels [y, inset across, at the front, at the back]
  const ROOF = [[GUT - .03, 0, 0, 0], [GUT + .012, 0, 0, 0], [1.737, .02, .04, .07], [1.76, .06, .1, .16], [1.775, .13, .18, .28], [1.785, .25, .27, .4], [CROWN, .4, .36, .52]];
  const roofRing = (y, dx, df, dr, zcap = 9) => planRing(y, hxG(GUT) + .025 - dx, Math.min(zcap, zfG(GUT) + .03 - df), zrG(GUT) - .03 + dr, Math.max(.14 - dx * .2, .05), Math.max(.3 - dx * .4, .06));
  {
    const lv = [1.07, WAIST, 1.3, 1.45, 1.58, GUT];
    B.add(root, paint, orient(loft(lv.map(y => planRing(y, hxG(y), zfG(y), zrG(y), GRF, GRR)))));
  }
  // the roof: domed across, rounding down at both ends (more at the back),
  // a touch over the glasshouse
  {
    B.add(root, paint, orient(loft(ROOF.map(([y, dx, df, dr]) => roofRing(y, dx, df, dr)), false, true), V(0, 1, 0)));
  }
  // the windows: a black rubber surround, the glass on it (lit from inside
  // at night), the seat backs dark against the glass
  {
    const grow = .02;
    const pane = (c, r, map, out) => {
      const cen = c.reduce((a, b) => [a[0] + b[0] / c.length, a[1] + b[1] / c.length], [0, 0]);
      const big = c.map(([u, v]) => [u + Math.sign(u - cen[0]) * grow, v + Math.sign(v - cen[1]) * grow]);
      B.add(root, black, laid(roundPoly(big, Array.isArray(r) ? r.map(x => x + grow) : r + grow), map(.003), out));
      B.add(root, glass, laid(roundPoly(c, r), map(.007), out));
    };
    // the screen
    pane([[-(hxG(WIN0) - GRF - .04), WIN0], [hxG(WIN0) - GRF - .04, WIN0], [hxG(WIN1) - GRF - .04, WIN1], [-(hxG(WIN1) - GRF - .04), WIN1]], .04,
      d => (u, v) => V(u, v, zfG(v) + d), V(0, .3, 1));
    // the back window on the curving back
    {
      const map = d => (u, v) => V(u, v, zrG(v) - d * (1 + 2 * tG(v)));
      const w = v => hxG(v) - GRR + .02;
      B.add(root, black, paneGrid(v => w(v) + grow, 1.19 - grow, 1.645 + grow, .12 + grow, map(.003), V(0, .2, -1)));
      B.add(root, glass, paneGrid(w, 1.19, 1.645, .12, map(.008), V(0, .2, -1)));
      B.add(root, seat, paneGrid(v => w(v) - .06, 1.195, 1.32, .06, map(.011), V(0, .2, -1), 2, 2));
    }
    // three a side: the front door's, the rear door's, the quarter light
    const fFront = y => zfG(y) - GRF - .08, qBack = y => zrG(y) + GRR + .06;
    for (const s of [1, -1]){
      const map = d => (u, v) => V(s * (hxG(v) + d), v, u), out = V(s, .2, 0);
      const sideC = (z0, z1) => [[z1(WIN0), WIN0], [z0(WIN0), WIN0], [z0(WIN1), WIN1], [z1(WIN1), WIN1]];
      pane(sideC(fFront, () => -.1), [.03, .03, .08, .06], map, out);
      pane(sideC(() => -.25, () => -.93), [.03, .03, .06, .06], map, out);
      pane(sideC(() => -1.05, qBack), [.03, .03, .06, .14], map, out);
      // seat backs: the driver's (or the folded seat), the bench in the back
      B.add(root, seat, laid(roundPoly([[.2, WIN0 + .005], [-.04, WIN0 + .005], [-.04, 1.3], [.2, 1.3]], [.005, .005, .06, .06]), map(.01), out));
      B.add(root, seat, laid(roundPoly([[-1.1, WIN0 + .005], [-1.5, WIN0 + .005], [-1.5, 1.27], [-1.1, 1.27]], [.005, .005, .05, .05]), map(.01), out));
    }
    // the wheel through the screen (right-hand drive: the driver on −x)
    const pts = [];
    for (let k = 0; k <= 8; k++){ const a = PI * .1 + k / 8 * PI * .8; pts.push(V(-.34 + .16 * Math.cos(a), WIN0 + .01 + .09 * Math.sin(a), zfG(WIN0 + .08) + .012)); }
    polyRod(B, root, seat, pts, .013);
  }

  // ---------------------------------------------------------------- flanks
  // shut lines, the handles meeting at the centre pillar, the rear door's
  // hinges at its back edge, snow along the waist
  for (const s of [1, -1]){
    const at = (z, y, d = .003) => V(s * (hwY(y) + d), y, z);
    const ys = [.42, .62, .82, 1.0, WAIST - .02];
    polyRod(B, root, seam, ys.map(y => at(-.18, y)), .007);
    polyRod(B, root, seam, ys.map(y => at(-1.0, y)), .007);
    polyRod(B, root, seam, [[.77, .82], [.79, 1.0], [.8, WAIST - .02]].map(([z, y]) => at(z, y)), .007);
    const bx = (z0, z1, y0, y1, m, d = .022) => B.add(root, m, boxX(Math.min(s * hwY(y0), s * (hwY(y0) + d)), Math.max(s * hwY(y0), s * (hwY(y0) + d)), y0, y1, z0, z1));
    bx(-.14, -.03, 1.03, 1.055, chrome);
    bx(-.33, -.22, 1.03, 1.055, chrome);
    bx(-.995, -.965, .55, .63, chrome, .028);
    bx(-.995, -.965, .92, 1.0, chrome, .028);
    // the mirror on a chrome stalk at the screen's foot
    const m0 = V(s * (hwY(WAIST) - .01), WAIST - .03, .7), m1 = V(s * (HW + .02), WAIST + .09, .68);
    B.add(root, chrome, rod3(m0, m1, .013, 4));
    const mh = ball(.065, 8, 4); mh.scale(1, .75, .45); mh.translate(m1.x + s * .015, m1.y + .04, m1.z);
    B.add(root, chrome, mh);
    const st = [];
    for (const z of [.78, .4, -.6, -1.6, -1.8]) st.push([s * (hwY(WAIST) - .03), WAIST - .015, z, z === .78 || z === -1.8 ? .02 : .04, .028]);
    B.add(root, snow, pad(st));
  }

  // ---------------------------------------------------------------- the nose
  // the tall upright grille in a chrome surround, its top arched, black
  // behind its slats
  const GZ = 2.1, GY0 = .47, GY1 = 1.0, GW = .31;
  {
    B.add(root, black, boxX(-GW, GW, GY0, GY1 - .04, GZ - .04, GZ + .005));
    const fr = roundPoly([[-GW, GY0], [GW, GY0], [GW, GY1], [-GW, GY1]], [.03, .03, .12, .12], 2).map(p => V(p.x, p.y, GZ + .015));
    B.add(root, chrome, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fr, true), 18, .024, 4, true));
    for (let k = -5; k <= 5; k++){
      const x = k * .052, ex = Math.max(0, Math.abs(x) - (GW - .12));
      const top = GY1 - .015 - (.12 - Math.sqrt(Math.max(0, .0144 - ex * ex)));
      B.add(root, chrome, boxX(x - .009, x + .009, GY0 + .015, top, GZ - .005, GZ + .012));
    }
  }
  // the headlamps, big, in pods in the wings' noses, chrome rings; the
  // amber lamps below
  const HX = .66, HY = .85, HZ = FZ + .07;
  for (const s of [1, -1]){
    const pod = cylG(.15, .16, .2, 14); pod.rotateX(PI / 2); pod.translate(s * HX, HY, HZ - .1);
    B.add(root, paint, pod);
    const ring = new THREE.TorusGeometry(.138, .022, 3, 12); ring.translate(s * HX, HY, HZ);
    B.add(root, chrome, ring);
    const lens = new THREE.SphereGeometry(.14, 14, 2, 0, 2 * PI, 0, PI * .3); lens.rotateX(PI / 2); lens.scale(1, 1, .9); lens.translate(s * HX, HY, HZ - .11);
    B.add(root, head, lens);
    const sl = cylG(.052, .055, .1, 10); sl.rotateX(PI / 2); sl.translate(s * HX, .6, FZ - .03);
    B.add(root, side, sl);
    const sr = new THREE.TorusGeometry(.054, .012, 3, 8); sr.translate(s * HX, .6, FZ + .02);
    B.add(root, chrome, sr);
  }
  // the bumpers: a chrome bar wrapping round the corners, two upright
  // overriders, snow along the top; the plates
  for (const f of [1, -1]){
    const E = f > 0 ? FZ + .08 : RZ - .07, by = f > 0 ? .41 : .46, ox = f > 0 ? .47 : .52;
    const pts = [];
    for (const [x, dz] of [[-.87, -.22], [-.84, -.07], [-.72, 0], [-.4, .02], [0, .025], [.4, .02], [.72, 0], [.84, -.07], [.87, -.22]]) pts.push(V(x, by, E + f * dz));
    const bar = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .05, 5, false);
    bar.translate(0, -by, 0); bar.scale(1, 1.15, 1); bar.translate(0, by, 0);
    B.add(root, chrome, bar);
    for (const s of [1, -1]){
      B.add(root, chrome, rod3(V(s * ox, by - .13, E + f * .075), V(s * ox, by + .13, E + f * .075), .035, 5));
      const o = ball(.036, 5, 2, 0, 2 * PI, 0, PI / 2); o.translate(s * ox, by + .13, E + f * .075);
      B.add(root, chrome, o);
    }
    const sn = pad([[0, by + .04, -.78, .03, .015], [0, by + .045, 0, .042, .032], [0, by + .04, .78, .03, .015]]);
    sn.rotateY(PI / 2); sn.translate(0, 0, E + f * .02);
    B.add(root, snow, sn);
  }
  B.add(root, plateB, boxX(-.3, .3, .24, .34, FZ + .09, FZ + .105));
  B.add(root, black, boxX(-.6, .6, .2, .32, -1.9, 2.0));

  // ---------------------------------------------------------------- the tail
  // upright lamps on the corners, red over amber in chrome; the yellow
  // plate, the boot handle, the boot lid's shut line
  for (const s of [1, -1]){
    const x = .655, y = .785, z = tailZ(x, y);
    const ang = Math.atan2(tailZ(x + .02, y) - tailZ(x - .02, y), .04);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * ang, 0));
    const at = (m, geo) => B.add(root, m, geo, new THREE.Matrix4().compose(V(s * x, y, z), q, V(1, 1, 1)));
    at(chrome, boxX(-.062, .062, -.165, .165, -.03, .012));
    at(tail, boxX(-.05, .05, -.005, .15, -.042, 0));
    at(tailA, boxX(-.05, .05, -.15, -.02, -.042, 0));
  }
  B.add(root, plateY, boxX(-.27, .27, .67, .82, RZ - .015, RZ + .02));
  B.add(root, chrome, boxX(-.1, .1, .9, .925, RZ - .01, RZ + .04));
  polyRod(B, root, seam, [[-.5, .5], [-.53, .95], [-.42, 1.04], [.42, 1.04], [.53, .95], [.5, .5], [-.5, .5]].map(([x, y]) => V(x, y, tailZ(x, y) - .006)), .007);

  // ---------------------------------------------------------------- the sign
  // at the front of the roof: a black foot, the plain amber box on it
  const SY = 1.8, SZ = .44;
  B.add(root, black, boxX(-.27, .27, SY - .04, SY + .03, SZ - .1, SZ + .1));
  {
    const g = sideExtrude([[SZ - .08, SY + .03], [SZ + .08, SY + .03], ...arcPts(SZ + .045, SY + .155, .035, 0, PI / 2, 2), ...arcPts(SZ - .045, SY + .155, .035, PI / 2, PI, 2)], .48, .012);
    B.add(root, sign, g);
  }
  B.add(root, black, boxX(-.255, .255, SY + .025, SY + .045, SZ - .095, SZ + .095));

  // ---------------------------------------------------------------- the wreath
  // a ring of holly clumps on the grille, berries in it, a red bow at its foot
  {
    const r = rng(41), cx = 0, cy = .8, cz = GZ + .06, R = .19;
    for (let k = 0; k < 13; k++){
      const a = k / 13 * 2 * PI + r() * .2, rr = R + (r() - .5) * .03;
      const g = new THREE.IcosahedronGeometry(.058 + .02 * r(), 0);
      g.scale(1.25, 1.25, .7);
      g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz + (r() - .5) * .03);
      B.add(root, k % 3 ? holly : hollyLt, g);
    }
    for (let k = 0; k < 9; k++){
      const a = (k + .5) / 9 * 2 * PI + .3, rr = R + (r() - .5) * .05;
      const g = new THREE.OctahedronGeometry(.024, 0);
      g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz + .045);
      B.add(root, berry, g);
    }
    const by = cy - R + .03, bz = cz + .055;
    for (const s of [-1, 1]){
      const lp = new THREE.TorusGeometry(.07, .024, 4, 8); lp.scale(1.4, .85, .6); lp.rotateZ(s * .25);
      lp.translate(cx + s * .1, by + .025, bz);
      B.add(root, ribbon, lp);
      B.add(root, ribbon, rod3(V(cx, by, bz + .01), V(cx + s * .08, by - .2, bz + .02), .022, 4));
    }
    const knot = new THREE.SphereGeometry(.038, 5, 3); knot.translate(cx, by, bz + .015);
    B.add(root, ribbon, knot);
  }

  // ---------------------------------------------------------------- the snow
  const r0 = rng(23);
  // a thick cushion over the roof behind the sign, its edges a little lumpy
  {
    // it follows the roof's dome, thicker towards the crown, and stops
    // short of the sign
    const lv = [[1.72, .06, .14, .1, 0], [1.737, .03, .04, .08, .02], [1.76, .07, .1, .17, .055], [1.775, .14, .18, .29, .085], [1.785, .26, .27, .41, .11], [CROWN, .41, .36, .53, .125]];
    const rings = lv.map(([y, dx, df, dr, up], i) => roofRing(y + up, dx, df, dr, SZ - .12).map(p => {
      if (i > 0){
        const n = .035 * Math.sin(p.z * 8 + p.x * 5 + i) + .02 * Math.sin(p.z * 21 - p.x * 3);
        p.x *= 1 + n; p.z += n * .4 * Math.sign(p.z + .55);
        if (i > 2) p.y += .025 * Math.sin(p.z * 6 + p.x * 9) * (i - 1) / 4;
      }
      return p;
    }));
    B.add(root, snow, orient(loft(rings, false, true), V(0, 1, 0)));
    B.add(root, snow, pad([[0, SY + .185, SZ - .075, .2, .02], [0, SY + .19, SZ, .25, .04], [0, SY + .185, SZ + .075, .2, .02]]));
  }
  // the bonnet; across the back's shoulder under the back window
  {
    const st = [];
    for (let k = 0; k <= 6; k++){
      const z = lerp(.86, 2.0, k / 6);
      st.push([(r0() - .5) * .06, bTop(z) + .01, z, (.33 + .06 * r0()) * (k === 0 || k === 6 ? .7 : 1), .032 + .015 * r0()]);
    }
    B.add(root, snow, pad(st));
    const sb = [];
    for (let k = 0; k <= 4; k++){
      const x = lerp(-.7, .7, k / 4), z = -1.86 - .08 * (Math.abs(x) / .7) ** 3;
      sb.push([z, WAIST - .02 - .05 * (Math.abs(x) / .7) ** 3, x, k === 0 || k === 4 ? .03 : .065, .04 + .012 * r0()]);
    }
    const g = pad(sb.map(([z, y, x, hw, th]) => [0, y, x, hw, th]));
    // laid across x: swap the pad's z for x, then bend it round the corners
    g.rotateY(PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++){ const x = p.getX(i); p.setZ(i, p.getZ(i) - 1.86 - .1 * (Math.abs(x) / .7) ** 3); }
    g.computeVertexNormals();
    B.add(root, snow, g);
  }
  // along each wing's top, down its trailing edge and back along the sill
  for (const s of [1, -1]){
    const st = [];
    for (const z of [1.98, 1.6, 1.2, .95, .84, .74, .64, .52, .3, -.3, -.94]){
      const u = sst(.6, .92, z);
      const x = lerp(.85, .66, u), hw = lerp(.03, .17, u), th = lerp(.028, .05, u) * (.85 + .3 * r0());
      st.push([s * x, wTop(z) - lerp(0, .012, u), z, hw * (z === 1.98 || z === -.94 ? .6 : 1), th]);
    }
    B.add(root, snow, pad(st));
  }

  // ---------------------------------------------------------------- wheels
  const wheels = [];
  for (const z of [WF, WB]) for (const s of [1, -1]){
    const g = new THREE.Group();
    const tyre = new THREE.LatheGeometry([[.25, -.1], [.32, -.105], [.345, -.05], [.345, .05], [.32, .105], [.25, .1]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
    tyre.rotateZ(PI / 2);
    B.add(g, black, tyre);
    const rim = cylG(.25, .25, .18, 12, true); rim.rotateZ(PI / 2);
    B.add(g, steel, rim);
    const disc = new THREE.CircleGeometry(.25, 12); disc.rotateY(s * PI / 2); disc.translate(s * .07, 0, 0);
    B.add(g, steel, disc);
    const cap = ball(.195, 12, 2, 0, 2 * PI, 0, PI / 2); cap.scale(1, .32, 1); cap.rotateZ(-s * PI / 2); cap.translate(s * .075, 0, 0);
    B.add(g, chrome, cap);
    B.add(g, black, boxX(-.006, .006, -.018, .018, -.018, .018).translate(s * .12, .11, 0));
    const cap2 = cylG(.205, .205, .02, 12, true); cap2.rotateZ(PI / 2); cap2.translate(s * .07, 0, 0);
    B.add(g, black, cap2);
    g.position.set(s * WX, WR, z);
    root.add(g);
    wheels.push(g);
  }
  const tris = B.finish();

  const lamps = {
    head: [V(HX, HY, HZ + .1), V(-HX, HY, HZ + .1)],
    side: [V(HX, .6, FZ + .08), V(-HX, .6, FZ + .08)],
    tail: [V(.655, .85, RZ - .05), V(-.655, .85, RZ - .05)],
    sign: V(0, SY + .11, SZ),
    aim: V(0, -.6, 9),
  };
  const glow = glowPoints([
    ...lamps.head.map(p => [p, .75, [1, .9, .7].map(v => v * 1.6)]),
    ...lamps.side.map(p => [p, .3, [1, .55, .12].map(v => v * .6)]),
    ...lamps.tail.map(p => [p, .45, [1, .08, .04].map(v => v * .8)]),
    [lamps.sign, .9, [1, .45, .06].map(v => v * .7)],
  ]);
  root.add(glow);
  root.userData = { tris, lamps, glow, size: { length: 2 * FZ + .2, width: XO * 2, height: SY + .21 } };

  function update(st = {}){
    const L = Math.max(0, Math.min(1, st.lights ?? 0));
    head.emissive.copy(head.userData.emissiveBase).multiplyScalar(L);
    side.emissive.copy(side.userData.emissiveBase).multiplyScalar(L);
    tail.emissive.copy(tail.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    tailA.emissive.copy(tailA.userData.emissiveBase).multiplyScalar(.05 + .95 * L);
    sign.emissive.copy(sign.userData.emissiveBase).multiplyScalar(.08 + .92 * L);
    // the inside lit after dark (the scene keeps lights at .15 by day)
    glass.emissive.copy(glass.userData.emissiveBase).multiplyScalar(sst(.2, 1, L));
    glow.userData.u.uOn.value = L;
    glow.visible = L > .01;
    const a = (st.wheels || 0) / WR;
    for (const w of wheels) w.rotation.x = a;
  }
  update({ lights: 0, wheels: 0 });
  return { object: root, update };
}
