// Shared bits for the cast: one material cache (so every figure and vehicle
// lights the same and the scene can patch them once), a builder that merges
// each jointed part into one mesh per material, low-poly shape helpers, a
// small humanoid rig with a walk cycle, two-bone IK and foot grounding, and
// the halo points for lamps.
//
// Units are the scene's (a grown-up ~1.8, Kevin ~1.3). Every model faces +Z
// with its origin on the ground. Colours are linear, as in the test scene
// (ColorManagement off, the post pass tone maps and dithers).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export { V };

// ---------------------------------------------------------------- materials
// One shared MeshLambertMaterial per colour name (the test scene's materials
// are Lambert too). The scene can walk `materials` to add its warm-spill
// patch. Lamps that switch per vehicle use lampMat(), which is never shared.
export const materials = new Map();
export function mat(name, rgb, o = {}){
  let m = materials.get(name);
  if (!m){
    m = new THREE.MeshLambertMaterial({ color: new THREE.Color(rgb[0], rgb[1], rgb[2]), ...o });
    m.name = 'cast:' + name;
    materials.set(name, m);
  }
  return m;
}
export function lampMat(rgb, emissive){
  const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(...rgb), emissive: new THREE.Color(...emissive) });
  m.userData.emissiveBase = new THREE.Color(...emissive);
  m.emissive.setRGB(0, 0, 0);
  return m;
}

// the costume palette (linear)
export const P = {
  skin: [.55, .37, .28],
  snow: [.82, .86, .92],
  // Kevin, after the sheet: olive parka with a sherpa-lined hood, cream
  // jumper, red bobble hat and scarf, jeans, brown boots, a brown backpack
  kevCoat: [.1, .13, .05],
  kevSherpa: [.62, .5, .33],
  kevRed: [.5, .025, .03],
  kevCream: [.78, .72, .58],
  jeans: [.1, .16, .32],
  bootBrown: [.17, .08, .035],
  pack: [.16, .09, .045],
  mitten: [.42, .02, .025],
  bag: [.9, .9, .87],
  // the neighbour: long black wool coat, navy beanie, grey scarf
  nbCoat: [.05, .05, .056],
  nbJumper: [.022, .022, .028],
  nbHair: [.5, .5, .5],
  buckle: [.45, .45, .44],
  blade: [.62, .58, .52],
  bladeRib: [.78, .75, .7],
  nbHat: [.018, .02, .035],
  nbScarf: [.2, .2, .2],
  nbTrou: [.035, .032, .03],
  nbGlove: [.03, .03, .03],
  beard: [.76, .75, .73],
  bootBlack: [.04, .032, .026],
  shaft: [.42, .26, .12],
  dHandle: [.45, .04, .03],
  steel: [.42, .44, .47],
  binMetal: [.44, .46, .48],
  binLid: [.58, .6, .62],
  // the burglars: a long brown corduroy coat and a mop of dark curls; a
  // stocky grey-brown tweed coat, black beanie and a dark red scarf
  brCoat: [.15, .056, .025],
  brCoatLt: [.2, .08, .036],
  cardigan: [.05, .085, .04],
  shirtCream: [.62, .58, .46],
  stubble: [.16, .1, .07],
  tweed: [.2, .11, .05],
  twLapel: [.24, .24, .235],
  shirtBeige: [.5, .4, .27],
  feather: [.9, .9, .88],
  hair: [.09, .05, .028],
  twCoat: [.19, .19, .185],
  brTrou: [.045, .045, .048],
  beanie: [.015, .015, .02],
  wine: [.26, .02, .04],
  cuff: [.08, .075, .07],
  shirt: [.2, .17, .12],
};

// ---------------------------------------------------------------- builder
// Parts are added to a joint (a Group) with a material; finish() merges them
// into one mesh per (joint, material) and returns the triangle count.
export class Builder {
  constructor(){ this.bins = new Map(); }
  add(group, material, geo, m4){
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    if (m4) g.applyMatrix4(m4);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.clearGroups();
    let byMat = this.bins.get(group);
    if (!byMat){ byMat = new Map(); this.bins.set(group, byMat); }
    if (!byMat.has(material)) byMat.set(material, []);
    byMat.get(material).push(g);
    return g;
  }
  finish(shadows = true){
    let tris = 0;
    for (const [group, byMat] of this.bins) for (const [material, list] of byMat){
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = shadows; mesh.receiveShadow = shadows;
      group.add(mesh);
      tris += merged.attributes.position.count / 3;
    }
    this.bins.clear();
    return tris;
  }
}

// ---------------------------------------------------------------- shapes
// compose a matrix: position, Euler (x, y, z), scale
export function M4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1){
  return new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
}
export const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// a box from its extents
export function boxX(x0, x1, y0, y1, z0, z1){
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
export const ball = (r, ws = 7, hs = 5, ...more) => new THREE.SphereGeometry(r, ws, hs, ...more);
export const cylG = (rt, rb, h, seg = 8, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
// a lathe from [r, y] pairs listed bottom to top
export const lathe = (prof, seg = 10) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), seg);
// a tapered limb hanging from its joint at the origin down to y = -L, with
// rounded ends (r0 at the joint, r1 at the far end)
export function limb(r0, r1, L, seg = 6){
  const k = .72;
  return lathe([[0, -L - r1], [r1 * k, -L - r1 * k], [r1, -L], [r0, 0], [r0 * k, r0 * k], [0, r0]], seg);
}
// a capsule between two points
export function rodG(a, b, r, seg = 6){
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CapsuleGeometry(r, L, 1, seg);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  return g;
}
// an open-ended tube between two points (cheaper than a capsule)
export function tubeG(a, b, r, seg = 6){
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1, false);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  return g;
}
// a ring (torus) lying flat at height y
export function ringG(R, r, y = 0, seg = 10, tube = 4, sz = 1){
  const g = new THREE.TorusGeometry(R, r, tube, seg);
  g.rotateX(PI / 2); g.scale(1, 1, sz); g.translate(0, y, 0);
  return g;
}
// a lumpy ball (hair, snow): an icosahedron pushed about by a few sines
export function lumpG(r, amt = .15, detail = 1, seed = 1){
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++){
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const k = 1 + amt * Math.sin(n.x * 7 + seed) * Math.sin(n.y * 6 + seed * 2) * Math.sin(n.z * 8 + seed * 3) + amt * .5 * Math.sin(n.x * 13 + n.z * 11 + seed);
    v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
// a side profile [z, y][] extruded across x (width w, centred), with an
// optional bevel. Shape x becomes world z (front +z), extrusion runs along x
export function sideExtrude(pts, w, bevel = 0, curve = 1){
  const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const depth = Math.max(w - 2 * bevel, .001);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: curve, steps: 1 });
  g.rotateY(-PI / 2);
  g.translate(depth / 2, 0, 0);
  return g;
}
// points round an arc (centre cz, cy, radius r) from angle a0 to a1
export function arcPts(cz, cy, r, a0, a1, n = 7){
  const out = [];
  for (let i = 0; i <= n; i++){ const a = a0 + (a1 - a0) * i / n; out.push([cz + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}

// ---------------------------------------------------------------- the rig
// root (ground) > sc (overall scale) > hips > thighs > knees > ankles
//                                        > spine > neck, shoulders > elbows > hands
// Arms and legs hang along -y from their joints. arms[0] / legs[0] are the
// figure's left (+x when it faces +z).
export function makeRig(s){
  const root = new THREE.Group();
  const sc = new THREE.Group(); sc.scale.setScalar(s.scale || 1); root.add(sc);
  const hips = new THREE.Group(); hips.position.set(0, s.hipY, 0); sc.add(hips);
  const spine = new THREE.Group(); hips.add(spine);
  const neck = new THREE.Group(); neck.position.set(0, s.neckY - s.hipY, 0); spine.add(neck);
  const legs = [], arms = [];
  for (const side of [1, -1]){
    const thigh = new THREE.Group(); thigh.position.set(side * s.hipW, 0, 0); hips.add(thigh);
    const knee = new THREE.Group(); knee.position.set(0, -s.thighL, 0); thigh.add(knee);
    const ankle = new THREE.Group(); ankle.position.set(0, -s.shinL, 0); knee.add(ankle);
    legs.push({ thigh, knee, ankle, side });
    const sh = new THREE.Group(); sh.position.set(side * s.shW, s.shY - s.hipY, 0); spine.add(sh);
    const el = new THREE.Group(); el.position.set(0, -s.upperL, 0); sh.add(el);
    const hand = new THREE.Group(); hand.position.set(0, -s.foreL, 0); el.add(hand);
    arms.push({ sh, el, hand, side });
  }
  return { root, sc, hips, spine, neck, legs, arms, s };
}
// back to the rest pose
export function rest(rig){
  const { hips, spine, neck, legs, arms, s } = rig;
  hips.position.set(0, s.hipY, 0); hips.rotation.set(0, 0, 0);
  spine.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0);
  for (const l of legs){ l.thigh.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); l.ankle.rotation.set(0, 0, 0); }
  for (const a of arms){ a.sh.rotation.set(0, 0, 0); a.sh.quaternion.identity(); a.el.quaternion.identity(); a.hand.quaternion.identity(); }
}
// a walk: phase 0..1 per stride pair, amp ~1 for a stroll. Thighs swing,
// knees fold on the swing, arms counter-swing, the chest twists a touch.
// ground() afterwards gives the bob for free.
export function walk(rig, phase, amp = 1, armAmp = 1){
  const a = phase * 2 * PI;
  for (const l of rig.legs){
    const ph = a + (l.side > 0 ? 0 : PI);
    const sw = Math.sin(ph), cw = Math.cos(ph);
    l.thigh.rotation.x = -.42 * amp * sw - .05 * amp;
    l.knee.rotation.x = amp * (.08 + .75 * Math.max(0, cw) ** 1.5 + .12 * Math.max(0, -sw));
    l.ankle.rotation.x = -(l.thigh.rotation.x + l.knee.rotation.x) * .75 + .15 * amp * Math.max(0, -sw);
  }
  for (const r of rig.arms){
    const ph = a + (r.side > 0 ? PI : 0);
    r.sh.rotation.set(-.38 * amp * armAmp * Math.sin(ph), 0, r.side * .07);
    r.el.rotation.set(-.25 - .25 * amp * armAmp * Math.max(0, Math.sin(ph)), 0, 0);
  }
  rig.spine.rotation.set(.04 * amp, .1 * amp * Math.sin(a), 0);
  rig.hips.rotation.set(0, -.06 * amp * Math.sin(a), 0);
}
// put the lower foot on the ground: ankles back into sc space, then move the
// hips so the lowest sits at the rest ankle height
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();
export function ankleY(rig, l){
  rig.hips.updateMatrix(); l.thigh.updateMatrix(); l.knee.updateMatrix(); l.ankle.updateMatrix();
  _m.copy(rig.hips.matrix).multiply(l.thigh.matrix).multiply(l.knee.matrix).multiply(l.ankle.matrix);
  return _v.set(0, 0, 0).applyMatrix4(_m).y;
}
export function ground(rig){
  const rest = rig.s.hipY - rig.s.thighL - rig.s.shinL;
  const lo = Math.min(ankleY(rig, rig.legs[0]), ankleY(rig, rig.legs[1]));
  rig.hips.position.y += rest - lo;
}
// a joint's frame (position and rotation) in sc space
export function frameOf(rig, obj, out = new THREE.Matrix4()){
  const chain = [];
  for (let o = obj; o && o !== rig.sc; o = o.parent) chain.push(o);
  out.identity();
  for (let i = chain.length - 1; i >= 0; i--){ chain[i].updateMatrix(); out.multiply(chain[i].matrix); }
  return out;
}
// two-bone IK for an arm: reach the hand to `target` (sc space), elbow bent
// towards `pole` (a direction in sc space)
const _a = new THREE.Vector3(), _t = new THREE.Vector3(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _ax = new THREE.Vector3();
const _q = new THREE.Quaternion(), _inv = new THREE.Matrix4(), _down = new THREE.Vector3(0, -1, 0);
export function reach(rig, arm, target, pole){
  const { s } = rig;
  const L1 = s.upperL, L2 = s.foreL;
  // the shoulder's parent frame (the spine), to take target and pole into it
  frameOf(rig, arm.sh.parent, _m);
  _inv.copy(_m).invert();
  _t.copy(target).applyMatrix4(_inv);
  _p.copy(pole).transformDirection(_inv);
  _a.copy(arm.sh.position);
  _d.subVectors(_t, _a);
  const D = Math.min(Math.max(_d.length(), .02), (L1 + L2) * .999);
  _d.normalize();
  const cosA = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D);
  const ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
  _ax.crossVectors(_d, _p);
  if (_ax.lengthSq() < 1e-6) _ax.set(1, 0, 0);
  _ax.normalize();
  const up = _d.clone().applyAxisAngle(_ax, ang);
  arm.sh.quaternion.setFromUnitVectors(_down, up);
  const elbow = _a.clone().addScaledVector(up, L1);
  const fw = _t.clone().sub(elbow).normalize();
  _q.copy(arm.sh.quaternion).invert();
  fw.applyQuaternion(_q);
  arm.el.quaternion.setFromUnitVectors(_down, fw);
}

// ---------------------------------------------------------------- figures
// the body parts every figure shares: legs (trousers into boots), arms
// (sleeves and hands), a head. o = { trou, boot, sleeve, hand, skin, legR,
// armR, bootL } with materials
export function limbs(B, rig, o){
  const { s } = rig;
  for (const l of rig.legs){
    B.add(l.thigh, o.trou, limb(o.legR * 1.12, o.legR, s.thighL));
    B.add(l.knee, o.trou, limb(o.legR, o.legR * .85, s.shinL));
    // a boot: a rounded block, toe forward, ankle cuff
    const bl = o.bootL || .26, bh = o.bootH || .12, bw = o.bootW || o.legR * 2.1;
    const boot = new THREE.CapsuleGeometry(bw / 2, bl - bw, 1, 6);
    boot.rotateX(PI / 2); boot.scale(1, bh / bw * 1.05, 1);
    B.add(l.ankle, o.boot, boot, M4(0, -s.ankleH + bh / 2, bl * .22));
    B.add(l.ankle, o.boot, cylG(o.legR * .95, o.legR * 1.05, s.ankleH + .04, 6), M4(0, -s.ankleH / 2 + .02, 0));
  }
  for (const a of rig.arms){
    B.add(a.sh, o.sleeve, limb(o.armR * 1.1, o.armR * .95, s.upperL));
    B.add(a.el, o.sleeve, limb(o.armR * .95, o.armR * .9, s.foreL - o.handR * .6));
    B.add(a.hand, o.hand, ball(o.handR, 6, 4), M4(0, -o.handR * .55, .01, 0, 0, 0, .85, 1.15, 1));
  }
}

// ---------------------------------------------------------------- halos
// soft additive points for lamps (so they glow in the dither); sized in world
// units, scaled from the camera and the target each frame
const glowVert = /* glsl */`
attribute float aSize;
attribute vec3 aCol;
uniform float uScale, uOn;
varying vec3 vCol;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  vCol = aCol * uOn;
  gl_PointSize = clamp(aSize * uScale / -mv.z, 1.5, 64.);
}`;
const glowFrag = /* glsl */`
varying vec3 vCol;
void main(){
  vec2 q = gl_PointCoord - .5;
  float d = dot(q, q) * 4.;
  float e = max(1. - d, 0.);
  float a = (.9 * exp(-d * 7.) + .2 * exp(-d * 2.5)) * e * e;
  if (a < .01) discard;
  gl_FragColor = vec4(vCol * a, 1.);
}`;
const _sz = new THREE.Vector2();
export function glowPoints(list){
  const p = [], sz = [], col = [];
  for (const [pos, s, c] of list){ p.push(pos.x, pos.y, pos.z); sz.push(s); col.push(...c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(sz, 1));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  const u = { uScale: { value: 300 }, uOn: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: glowVert, fragmentShader: glowFrag, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  pts.onBeforeRender = (renderer, scene, camera) => {
    const rt = renderer.getRenderTarget();
    const h = rt ? rt.height : renderer.getDrawingBufferSize(_sz).y;
    // the projection's own y scale, so a zoomed view (setViewOffset) scales too
    u.uScale.value = camera.isPerspectiveCamera ? h * camera.projectionMatrix.elements[5] / 2 : h;
  };
  pts.userData.u = u;
  return pts;
}

// ---------------------------------------------------------------- vehicles
// a wheel: a tyre with a hub disc, as a group that spins about x
export function wheel(B, tyreM, hubM, r, w, side, hubR = r * .55){
  const g = new THREE.Group();
  const t = cylG(r, r, w, 14); t.rotateZ(PI / 2);
  B.add(g, tyreM, t);
  const h = cylG(hubR, hubR, w + .02, 10); h.rotateZ(PI / 2); h.translate(side * .005, 0, 0);
  B.add(g, hubM, h);
  // a cap in the middle and a dark ring so the spin shows
  const c = cylG(hubR * .35, hubR * .35, w + .05, 6); c.rotateZ(PI / 2);
  B.add(g, tyreM, c);
  const nut = boxG(.03, hubR * 1.5, .05); nut.translate(side * (w / 2 + .012), 0, 0);
  B.add(g, tyreM, nut);
  return g;
}
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const sst = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- grown-ups
// the adult rig, ~1.8 to the crown of a hat at scale 1
export const ADULT = { hipY: .93, hipW: .1, thighL: .425, shinL: .425, ankleH: .08, neckY: 1.47, shY: 1.4, shW: .2, upperL: .3, foreL: .29 };
// a grown-up in a long coat. o = { w (girth), hem (coat hem height), belly,
// coat, trou, boot, hand, skin, legR, armR, handR, collar (true for a turned
// up collar), cuff (material for turned-up trouser cuffs) }
export function adultBody(B, rig, o){
  const w = o.w || 1, hem = o.hem ?? .45, belly = o.belly || 0, hy = ADULT.hipY;
  limbs(B, rig, { trou: o.trou, boot: o.boot, sleeve: o.coat, hand: o.hand, legR: o.legR || .075, armR: (o.armR || .062) * (.85 + .15 * w), handR: o.handR || .055, bootL: o.bootL || .3, bootH: o.bootH || .12, bootW: o.bootW || .14 });
  const lr = o.legR || .075;
  if (o.cuff) for (const l of rig.legs) B.add(l.knee, o.cuff, cylG(lr * 1.22, lr * 1.3, .07, 7), M4(0, -ADULT.shinL + .05, 0));
  // the skirt of the coat hangs from the hips, flaring to the hem
  const skirt = new THREE.Group(); rig.hips.add(skirt); rig.skirt = skirt;
  B.add(skirt, o.coat, lathe([[.05 * w, hem - hy], [.27 * w, hem - hy], [.262 * w, (hem + hy) / 2 - hy], [(.235 + belly * .6) * w, .02], [(.2 + belly * .5) * w, .06]], 10), M4(0, 0, 0, 0, 0, 0, 1, 1, .74 + belly * .4));
  // the body of the coat goes with the spine
  const z = .72 + belly * .5;
  B.add(rig.spine, o.coat, lathe([[(.21 + belly * .5) * w, -.06], [(.235 + belly) * w, .12], [(.23 + belly * .5) * w, .3], [.205 * w, .44], [.15 * w, .51], [.08, .55], [0, .56]], 10), M4(0, 0, 0, 0, 0, 0, 1, 1, z));
  for (const s of [1, -1]) B.add(rig.spine, o.coat, ball(.085 * (.8 + .2 * w), 6, 4), M4(s * .185 * w, ADULT.shY - hy + .015, 0));
  // a centre-front edge: a darker crease where the coat closes
  if (o.edge) B.add(rig.spine, o.edge, boxX(-.012, .012, -.04, .48, .16 * w * z + .01, .2 * w * z + .015));
  if (o.collar) B.add(rig.spine, o.coat, lathe([[.1, .5], [.115, .55], [.12 + .02 * (o.collar - 1), .62 + .06 * (o.collar - 1)]], 9), M4(0, 0, -.015, 0, 0, 0, 1, 1, .9));
  // neck and a plain head
  B.add(rig.neck, o.skin, cylG(.05, .055, .08, 6), M4(0, .03, 0));
  B.add(rig.neck, o.skin, ball(.105, 8, 6), M4(0, .14, .01, 0, 0, 0, .92, 1.08, 1));
  // the skirt swings a little at the hem when walking
  return { skirt };
}
// a knitted beanie with a turned-up band on a head at neck + .14
export function beanie(B, g, m, r = .112){
  B.add(g, m, ball(r, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), M4(0, .16, -.008, 0, 0, 0, 1, 1.05, 1));
  B.add(g, m, cylG(r + .008, r + .012, .065, 10), M4(0, .155, -.008));
}
// a scarf: a ring at the neck, ends down the front
export function scarf(B, g, m, w = 1, hy = ADULT.hipY, ends = [[.05, .02, 1.12], [-.02, -.04, 1.2]]){
  B.add(g, m, ringG(.1 * w, .05, ADULT.neckY - hy - .01, 10, 5, .9));
  for (const [x, dx, y] of ends) B.add(g, m, rodG(V(x * w, ADULT.neckY - hy - .02, .1 * w), V((x + dx) * w, y - hy, .17 * w + .02), .036, 5));
}

// the open front of a coat: what's worn under it laid down the chest in
// short steps that follow the coat's front, and the trousers showing in the
// gap below the waist. Profiles as adultBody() builds them
export function frontZ(prof, w, zs){
  return y => {
    let i = 0;
    while (i < prof.length - 2 && y > prof[i + 1][0]) i++;
    const [y0, r0] = prof[i], [y1, r1] = prof[i + 1];
    const u = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
    return (r0 + (r1 - r0) * u) * w * zs;
  };
}
export function openFront(B, rig, w, belly, layers, gap){
  const zc = frontZ([[-.06, .21 + belly * .5], [.12, .235 + belly], [.3, .23 + belly * .5], [.44, .205], [.51, .15], [.55, .08]], w, .72 + belly * .5);
  for (const [m, hw, y0, y1, dz, xf] of layers) for (let y = y0; y < y1 - .001; y += .06){
    const ya = Math.min(y + .06, y1), z = Math.min(zc(y), zc(ya)), x = xf ? xf((y + ya) / 2) : 0;
    for (const sx of xf ? [1, -1] : [1]) B.add(rig.spine, m, boxX(sx * x - hw, sx * x + hw, y, ya, z - .04, z + dz));
  }
  if (gap){
    const hy = ADULT.hipY, hem = gap[2];
    const zs = frontZ([[hem - hy, .27], [(hem + hy) / 2 - hy, .262], [.02, .235 + belly * .6]], w, .74 + belly * .4);
    for (let y = hem - hy; y < -.02; y += .08) B.add(rig.skirt, gap[0], boxX(-gap[1], gap[1], y, Math.min(y + .08, -.02), zs(y + .04) - .04, zs(y + .04) + .004));
  }
  return zc;
}
