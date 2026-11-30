// Three kids having a snowball fight, after the sheet, costume and
// silhouette only (no faces), in one Group played out in place on the
// clock:
//   a boy in a navy puffer and navy bobble hat (left, x -1.7) winds up and
//     throws at the girl, scoops up another, ducks the one coming back;
//   a girl in a red coat with cream trim and a cream bobble hat (middle)
//     dodges his, laughs, scoops one up and throws it back, runs back;
//   a boy in an olive puffer and grey-brown bobble hat (right, x 1.85),
//     crouched, rolls a snowball that slowly grows, until he stands up and
//     smashes it and starts another.
// All in jeans with the cuffs turned up and brown boots. Snowballs fly in
// arcs and burst into a few bits where they land. The group spans ~4.2 m
// along x and ~1.2 m in z, origin on the ground in the middle.
//
// update({ t })  t: seconds. The throws loop every 7 s, the big snowball
// every 21 s; a fixed t holds a readable pose (t = 0: a snowball in the air
// between the two, the girl dodging, the big one half rolled).
import * as THREE from 'three';
import { Builder, mat, M4, makeRig, rest, ground, limbs, lathe, ball, cylG, ringG, boxX, lumpG, reach, sst, V } from '../../lights-on/cast/common.js';

const PI = Math.PI;
const LOOP = 7, ROLL = 21;
const OFF = 1.45, ROLL_OFF = 10;
const KID = { hipY: .56, hipW: .065, thighL: .245, shinL: .245, ankleH: .07, neckY: .93, shY: .87, shW: .155, upperL: .2, foreL: .2 };
const SP = .56; // the spine's origin height, in the kid's own units

const A_AT = [-1.7, .1], A_FACE = 1.45;
const S0 = [.35, .5], S1 = [.95, .12];
const C_AT = [2.05, -.2], C_FACE = -1.2;
// the snowballs: who throws, release and landing time in the loop, where
// it lands
const THROWS = [
  { by: 'a', t0: 1.05, t1: 1.85, land: V(.62, .045, .42), hold: [3.05, 1.05] },
  { by: 'b', t0: 3.8, t1: 4.72, land: V(-1.95, .045, -.12), hold: [2.75, 3.8] },
];
const SMASH = 19.62;

// ---------------------------------------------------------------- the kids
function kid(o){
  const rig = makeRig({ ...KID, scale: o.scale });
  const B = new Builder();
  const { spine, neck } = rig;
  const coat = o.coat, cream = o.cream;
  limbs(B, rig, { trou: o.jeans, boot: o.boot, sleeve: coat, hand: o.glove, legR: .058, armR: o.puffer ? .06 : .054, handR: .042, bootL: .2, bootH: .09, bootW: .115 });
  // jeans turned up over the boots
  for (const l of rig.legs) B.add(l.knee, o.cuff, cylG(.068, .072, .05, 7), M4(0, -KID.shinL + .045, 0));
  if (o.puffer){
    // the puffer: a fat quilted body to the hip, a stand-up collar, the hood
    // lying at the back, quilted sleeves
    const prof = [[0, .4], [.168, .4], [.188, .44], [.195, .54], [.19, .68], [.18, .78], [.155, .85], [.1, .89], [0, .9]];
    B.add(spine, coat, lathe(prof.map(([r, y]) => [r, y - SP]), 10), M4(0, 0, 0, 0, 0, 0, 1, 1, .8));
    for (const [y, r] of [[.47, .19], [.57, .19], [.67, .185], [.76, .175]]) B.add(spine, coat, ringG(r, .022, y - SP, 12, 4, .8));
    B.add(spine, coat, cylG(.085, .098, .07, 10), M4(0, .9 - SP, 0, 0, 0, 0, 1, 1, .9));
    B.add(spine, coat, ball(.1, 7, 5), M4(0, .9 - SP, -.1, 0, 0, 0, 1.15, .7, .75));
    for (const a of rig.arms){
      for (const y of [-.07, -.14]) B.add(a.sh, coat, ringG(.058, .018, y, 8, 3));
      for (const y of [-.05, -.12]) B.add(a.el, coat, ringG(.054, .017, y, 8, 3));
    }
  } else {
    // the girl's coat: fitted, flaring to mid-thigh, cream trim at the hem,
    // the cuffs and the collar, three cream toggles
    const prof = [[0, .36], [.2, .36], [.188, .44], [.172, .55], [.17, .68], [.165, .78], [.15, .85], [.1, .89], [0, .9]];
    B.add(spine, coat, lathe(prof.map(([r, y]) => [r, y - SP]), 10), M4(0, 0, 0, 0, 0, 0, 1, 1, .82));
    B.add(spine, cream, ringG(.197, .024, .37 - SP, 12, 4, .82));
    B.add(spine, cream, lumpG(1, .2, 1, 3), M4(0, .875 - SP, -.005, 0, 0, 0, .13, .055, .12));
    for (const y of [.5, .6, .7]) B.add(spine, cream, boxX(-.022, .022, y - SP - .01, y - SP + .01, .135, .16));
    for (const a of rig.arms) B.add(a.el, cream, cylG(.06, .062, .04, 8), M4(0, -KID.foreL + .07, 0));
    for (const l of rig.legs) B.add(l.knee, cream, cylG(.068, .066, .035, 7), M4(0, -KID.shinL + .085, 0));
    // shoulders rounded off into the sleeves
    for (const s of [1, -1]) B.add(spine, coat, ball(.068, 6, 4), M4(s * .135, .845 - SP, 0));
    // the cream scarf, an end down the front
    B.add(spine, cream, ringG(.08, .036, .905 - SP, 10, 4, .95));
    B.add(spine, cream, boxX(.01, .07, .7 - SP, .88 - SP, .13, .155));
  }
  // the head, a plain skin shape
  B.add(neck, o.skin, cylG(.045, .05, .06, 6), M4(0, .02, 0));
  B.add(neck, o.skin, ball(.098, 8, 6), M4(0, .11, .008, 0, 0, 0, .95, 1.05, 1));
  // hair under the hat: a little at the nape, or the girl's to the shoulders
  B.add(neck, o.hair, ball(.096, 7, 5), M4(0, .1, -.035, 0, 0, 0, 1.04, .85, .95));
  if (o.long){
    const locks = [[.085, .04, -.02, .045], [-.085, .04, -.02, .045], [0, .02, -.075, .06], [.06, -.03, -.06, .045], [-.06, -.03, -.06, .045], [.1, -.03, .0, .04], [-.1, -.03, .0, .04]];
    locks.forEach(([x, y, z, r], i) => B.add(neck, o.hair, lumpG(r, .28, 0, i), M4(x, y, z, 0, 0, 0, .9, 1.3, .8)));
  }
  // the bobble hat: a dome, a turned-up rib, the bobble
  B.add(neck, o.hat, ball(.106, 9, 6, 0, PI * 2, 0, PI / 2), M4(0, .128, -.005, 0, 0, 0, 1, 1.2, 1));
  B.add(neck, o.hat, cylG(.11, .111, .05, 10), M4(0, .122, -.005));
  B.add(neck, o.hat, cylG(.116, .117, .04, 10), M4(0, .16, -.005));
  B.add(neck, o.bobble || o.hat, lumpG(.05, .18, 1, 1), M4(0, .275, -.012));
  const tris = B.finish();
  rig.root.userData.tris = tris;
  rig.root.name = o.name;
  return { rig, tris };
}

// ---------------------------------------------------------------- poses
// a pose: spine and neck (x, y, z), legs [thigh x, thigh z, knee] (L is the
// kid's left, +x), hand targets in the kid's own space, a hop
const STAND = { sp: [0, 0, 0], nk: [0, 0], L: [0, .04, .06], R: [0, -.04, .06], hl: [.19, .49, .03], hr: [-.19, .49, .03], bob: 0 };
const P = o => ({ ...STAND, ...o });
const mixv = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : a.map((v, i) => mixv(v, b[i], k));
function mixPose(a, b, k){ const o = {}; for (const key in STAND) o[key] = mixv(a[key], b[key], k); return o; }
// keyed poses over a loop, eased between keys; the last key matches the first
function sample(keys, u){
  let i = 0;
  while (i < keys.length - 2 && u >= keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1];
  return mixPose(a, b, sst(t0, t1, u));
}
// a run: knees high, arms pumping, leaning in
function runPose(ph, amp = 1){
  const a = ph * 2 * PI, leg = p => [-.62 * amp * Math.sin(p) - .08, 0, amp * (.25 + 1.15 * Math.max(0, Math.cos(p)) ** 1.5 + .15 * Math.max(0, -Math.sin(p)))];
  return { sp: [.22, .12 * Math.sin(a), 0], nk: [-.15, -.1 * Math.sin(a)], L: leg(a), R: leg(a + PI),
    hl: [.17, .63 + .05 * Math.cos(a), .06 - .2 * Math.sin(a)], hr: [-.17, .63 - .05 * Math.cos(a), .06 + .2 * Math.sin(a)], bob: 0 };
}
const tgt = new THREE.Vector3(), pole = new THREE.Vector3();
function apply(rig, p){
  rest(rig);
  rig.spine.rotation.set(p.sp[0], p.sp[1], p.sp[2]);
  rig.neck.rotation.set(p.nk[0], p.nk[1], 0);
  rig.legs.forEach((l, i) => {
    const v = i ? p.R : p.L;
    l.thigh.rotation.set(v[0], 0, v[1]); l.knee.rotation.x = v[2];
    l.ankle.rotation.x = -(v[0] + v[2]) * .85;
  });
  ground(rig);
  rig.hips.position.y += p.bob;
  const s = rig.s.scale;
  reach(rig, rig.arms[0], tgt.set(...p.hl).divideScalar(s), pole.set(1, -.3, -.5));
  reach(rig, rig.arms[1], tgt.set(...p.hr).divideScalar(s), pole.set(-1, -.3, -.5));
}

// the throw, right-handed, left foot forward (shared by the two throwers)
const WIND = P({ sp: [-.15, -.6, .08], nk: [.05, .5], L: [-.5, .06, .25], R: [.42, -.1, .2], hl: [.14, .86, .38], hr: [-.24, 1.0, -.26] });
const WIND2 = P({ ...WIND, sp: [-.2, -.7, .1], hr: [-.22, 1.04, -.3] });
const RELEASE = P({ sp: [.3, .45, -.05], nk: [-.1, -.35], L: [-.58, .06, .45], R: [.5, -.1, .3], hl: [.22, .6, -.1], hr: [-.02, .98, .36] });
const FOLLOW = P({ sp: [.45, .55, 0], nk: [-.22, -.4], L: [-.62, .06, .6], R: [.42, -.1, .45], hl: [.22, .62, -.15], hr: [.14, .44, .3] });
const SCOOP = P({ sp: [.8, 0, 0], nk: [-.45, 0], L: [-1.25, .12, 1.95], R: [-.95, -.12, 1.65], hl: [.07, .14, .34], hr: [-.07, .14, .34] });
const PAT = P({ sp: [.06, 0, 0], nk: [.15, 0], hl: [.04, .66, .22], hr: [-.04, .64, .22] });
const DUCK = P({ sp: [.55, .25, 0], nk: [-.15, 0], L: [-.75, .12, 1.15], R: [-.5, -.12, .95], hl: [.1, .86, .16], hr: [-.1, .86, .16] });

const KEYS_A = [
  [0, WIND], [.6, WIND2], [1.05, RELEASE], [1.35, FOLLOW], [2.0, P({ hr: [-.17, .5, .08] })], [2.6, SCOOP], [3.05, P({ ...SCOOP, hl: [.04, .18, .3], hr: [-.04, .2, .3] })],
  [3.5, PAT], [4.0, P({ hr: [-.2, .55, .1], nk: [0, -.2] })], [4.45, DUCK], [4.9, DUCK], [5.4, P({ hr: [-.2, .55, .1] })],
  [6.3, P({ sp: [-.05, -.25, 0], L: [-.3, .05, .15], R: [.25, -.06, .1], hl: [.18, .6, .2], hr: [-.25, .72, -.12] })], [LOOP, WIND],
];
// the girl: ready on her toes, dodges, laughs, scoops, throws, runs back
const READY = P({ sp: [.18, 0, 0], nk: [-.1, 0], L: [-.18, .1, .35], R: [-.05, -.1, .3], hl: [.27, .68, .18], hr: [-.27, .68, .18], bob: .03 });
const LAUGH = P({ sp: [-.12, 0, .05], nk: [-.25, 0], hl: [.06, .72, .2], hr: [-.06, .72, .2] });
const KEYS_B = [
  [0, READY], [.75, READY], [1.75, STAND], [2.0, LAUGH], [2.3, LAUGH], [2.75, SCOOP], [3.1, P({ ...SCOOP, hl: [.04, .18, .3], hr: [-.04, .2, .3] })],
  [3.4, WIND], [3.6, WIND2], [3.8, RELEASE], [4.05, FOLLOW], [4.45, STAND], [5.8, STAND], [6.2, READY], [LOOP, READY],
];
const HEAD_B = [[0, -1.55], [.75, -1.55], [1.0, -4.18], [1.75, -4.18], [2.1, -1.6], [4.55, -1.6], [4.8, -1.04], [5.6, -1.04], [6.0, -1.55], [LOOP, -1.55]];
const RUNS_B = [[.75, 1.75, S0, S1], [4.6, 5.8, S1, S0]];
const STRIDE = .95;
function girlAt(u){
  let x = S0[0], z = S0[1], d = 0, w = 0;
  for (const [a, b, p, q] of RUNS_B){
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (u >= b){ x = q[0]; z = q[1]; d += L; continue; }
    if (u > a){
      const k = sst(a, b, u);
      x = p[0] + (q[0] - p[0]) * k; z = p[1] + (q[1] - p[1]) * k; d += L * k;
      w = Math.min(sst(a, a + .18, u), 1 - sst(b - .2, b, u));
    }
    break;
  }
  let i = 0;
  while (i < HEAD_B.length - 2 && u >= HEAD_B[i + 1][0]) i++;
  const h = HEAD_B[i][1] + (HEAD_B[i + 1][1] - HEAD_B[i][1]) * sst(HEAD_B[i][0], HEAD_B[i + 1][0], u);
  return { x, z, h, ph: d / STRIDE, w };
}
// the roller, crouched over his snowball (r its radius, dz its push)
function crouchPose(r, dz, rock){
  const hand = s => [s * .6 * r, 1.5 * r, .3 + .38 * r + dz];
  return P({ sp: [.5 + rock, 0, 0], nk: [-.1, 0], L: [-1.45, .2, 2.15], R: [-1.35, -.2, 2.05], hl: hand(1), hr: hand(-1) });
}
const BIG_UP = P({ sp: [-.1, 0, 0], nk: [-.3, 0], hl: [.14, 1.22, .12], hr: [-.14, 1.22, .12], bob: .02 });
const R0 = .05, R1 = .2;
const radiusAt = c => c < 18.6 ? R0 + (R1 - R0) * Math.sqrt(c / 18.6) : c < SMASH ? R1 : c < 20.3 ? 0 : R0 * sst(20.3, 20.7, c);

// ---------------------------------------------------------------- snow
function burstBits(out, P0, age, seed, size){
  for (let k = 0; k < 7; k++){
    const th = k / 7 * 2 * PI + seed, v = .35 + .3 * ((k * 5 + seed * 7) % 3) / 2, vy = .9 + .25 * (k % 3);
    const tl = vy / 4.9 + Math.sqrt(vy * vy / 24 + P0.y / 4.9);
    const a = Math.min(age, tl);
    const s = size * (.6 + .15 * (k % 3)) * (1 - sst(.45, .9, age));
    out.push([P0.x + Math.cos(th) * v * a, Math.max(.012, P0.y + vy * a - 4.9 * a * a), P0.z + Math.sin(th) * v * a, s]);
  }
}

export function createKids(){
  const skin = mat('kidSkin', [.55, .37, .28]);
  const jeans = mat('kidJeans', [.05, .08, .17]), cuff = mat('kidCuff', [.12, .17, .3]), boot = mat('kidBoot', [.18, .08, .03]);
  const glove = mat('kidGlove', [.03, .03, .035]), cream = mat('kidCream', [.7, .62, .46]), hair = mat('kidHair', [.12, .05, .02]);
  const navy = mat('kidNavy', [.022, .032, .1]);
  const base = { skin, jeans, cuff, boot, glove, cream, hair };
  const A = kid({ ...base, name: 'kid-navy', scale: 1.05, puffer: true, coat: navy, hat: navy });
  const Bg = kid({ ...base, name: 'kid-red', scale: 1, coat: mat('kidRed', [.42, .03, .03]), hat: cream, hair: mat('kidAuburn', [.2, .07, .025]), long: true, glove: mat('kidRed', [.42, .03, .03]) });
  const C = kid({ ...base, name: 'kid-olive', scale: .98, puffer: true, coat: mat('kidOlive', [.07, .1, .035]), hat: mat('kidTaupe', [.16, .13, .1]), bobble: cream });

  const root = new THREE.Group(); root.name = 'kids';
  root.add(A.rig.root, Bg.rig.root, C.rig.root);
  A.rig.root.position.set(A_AT[0], 0, A_AT[1]); A.rig.root.rotation.y = A_FACE;
  C.rig.root.position.set(C_AT[0], 0, C_AT[1]); C.rig.root.rotation.y = C_FACE;

  const snow = mat('kidSnow', [.85, .88, .93]);
  // the big snowball, in the roller's own space
  const big = new THREE.Mesh(lumpG(1, .05, 2, 4), snow);
  big.castShadow = big.receiveShadow = true;
  C.rig.root.add(big);
  // the thrown snowballs and the bits, one instanced draw
  const N = 2 + 7 * 3;
  const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), snow, N);
  bits.frustumCulled = false; bits.castShadow = true;
  root.add(bits);
  root.userData.tris = A.tris + Bg.tris + C.tris + 640 + N * 80;

  const who = { a: A, b: Bg };
  const hv = new THREE.Vector3();
  function handAt(k, out){
    root.updateMatrixWorld(true);
    k.rig.arms[1].hand.localToWorld(out.set(0, -.05, .025));
    return root.worldToLocal(out);
  }
  function pose(u, c){
    // the navy boy
    apply(A.rig, sample(KEYS_A, u));
    // the girl: her keyed pose, or a run where she's moving
    const g = girlAt(u);
    Bg.rig.root.position.set(g.x, 0, g.z); Bg.rig.root.rotation.y = g.h;
    let p = sample(KEYS_B, u);
    if (g.w > 0) p = mixPose(p, runPose(g.ph, 1.1), g.w);
    if (p.bob) p.bob *= Math.abs(Math.sin(u * 7));
    apply(Bg.rig, p);
    // the roller: rocking it to and fro, then up, the smash, down again
    const r = radiusAt(c), dz = .05 * Math.sin(c * 2.2), rock = .08 * Math.sin(c * 2.2);
    const keys = [[0, crouchPose(Math.max(r, R0), dz, rock)], [18.6, crouchPose(R1, dz, rock)], [19.15, BIG_UP], [19.42, BIG_UP],
      [SMASH, P({ sp: [.75, 0, 0], nk: [-.3, 0], L: [-.9, .15, 1.3], R: [-.8, -.15, 1.2], hl: [.09, .42, .5], hr: [-.09, .42, .5] })],
      [19.85, P({ sp: [.7, 0, 0], nk: [-.3, 0], L: [-1.2, .18, 1.8], R: [-1.1, -.18, 1.7], hl: [.1, .2, .5], hr: [-.1, .2, .5] })],
      [20.6, crouchPose(R0, dz, rock)], [ROLL, crouchPose(R0, dz, rock)]];
    apply(C.rig, sample(keys, c));
    big.visible = r > .005;
    big.scale.setScalar(Math.max(r, .001));
    big.position.set(0, r, .3 + r + dz);
    big.rotation.set((dz + c * .25) / Math.max(r, R0), .3, 0);
  }
  // where each throw leaves the hand: the pose at the release, measured once
  for (const th of THROWS){
    pose(th.t0, 0);
    th.from = handAt(who[th.by], new THREE.Vector3()).clone();
  }

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  const put = (i, x, y, z, s, flat = 1) => { m.compose(pv.set(x, y, z), q, sv.set(s, s * flat, s)); bits.setMatrixAt(i, m); };
  const inside = (u, a, b) => a <= b ? u >= a && u < b : u >= a || u < b;
  function update(st = {}){
    const t = st.t || 0;
    const u = ((t + OFF) % LOOP + LOOP) % LOOP, c = ((t + ROLL_OFF) % ROLL + ROLL) % ROLL;
    pose(u, c);
    const out = [];
    THROWS.forEach((th, i) => {
      if (inside(u, th.hold[0], th.hold[1])){
        handAt(who[th.by], hv); put(i, hv.x, hv.y, hv.z, .045);
      } else if (u >= th.t0 && u < th.t1){
        const s = (u - th.t0) / (th.t1 - th.t0);
        pv.lerpVectors(th.from, th.land, s);
        put(i, pv.x, pv.y + .55 * 4 * s * (1 - s), pv.z, .045);
      } else put(i, 0, 0, 0, 0);
      const age = u - th.t1;
      if (age >= 0 && age < .9) burstBits(out, th.land, age, i * 2.3 + 1, .028);
      else for (let k = 0; k < 7; k++) out.push([0, 0, 0, 0]);
    });
    // the smash, at the top of the big one, in the group's space
    const age = c - SMASH;
    if (age >= 0 && age < .9){
      C.rig.root.updateMatrixWorld(true);
      pv.set(0, 2 * R1 + .02, .3 + R1); C.rig.root.localToWorld(pv); root.worldToLocal(pv);
      burstBits(out, pv.clone(), age, 4.1, .05);
    } else for (let k = 0; k < 7; k++) out.push([0, 0, 0, 0]);
    out.forEach(([x, y, z, s], k) => put(2 + k, x, y, z, s, .75));
    bits.instanceMatrix.needsUpdate = true;
  }
  update({ t: 0 });
  return { object: root, update };
}
