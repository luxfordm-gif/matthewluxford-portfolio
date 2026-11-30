// The black cat: small and sleek, pointed ears, a long tail held up with a
// curl at the tip, and two eyes that glow faintly green-amber (an emissive
// material, stronger at night). ~.25 high at the shoulder, ~.45 long plus the
// tail. Faces +z with its origin on the ground at its centre.
//
// update({ walk, t, night, props: { jump, curl } })
//   walk: 0..1 gait phase (diagonal pairs: front left with hind right), or
//     null to stand (the tail sways a little; with a fixed t it holds still)
//   night: 0..1, brightens the eyes (default 0)
//   props.jump: 0..1 one jump's pose: crouch, spring, stretched out in the
//     air, land, stand. Only the pose: the scene moves the cat along the arc
//     (feet are on the ground before ~.35 and after ~.8)
//   props.curl: 0..1 settles down: by .5 a loaf (legs tucked under, head
//     up), then curls up to sleep, the body bent round into a C, the head
//     laid on the haunch, the tail wrapped round the outside to the nose and
//     the eyes shut
// object.userData.eyes: the two eye meshes' centres as Object3Ds (for glow
//   points); userData.eyeMat: the eyes' material.
import * as THREE from 'three';
import { Builder, mat, M4, ball, cylG, limb, lathe, V, sst, lerp } from '../../lights-on/cast/common.js';

const PI = Math.PI;
const TAIL_N = 8, TAIL_L = .052, PAW_R = .017, RING_K = .82;

// the pose: body height and pitch, the head, per-leg angles (front: upper,
// lower; hind: thigh, knee, hock), the tail's lift (1 up with the curl, 0
// out behind), the body's stretch and girth (puff)
const STAND = { bend: 0, roll: 0, y: .18, pitch: 0, stretch: 1, puff: 1, headP: 0, headY: 0, legs: [[.12, -.12, 0], [.12, -.12, 0], [-.55, 1.05, -.5], [-.55, 1.05, -.5]], tail: 1, wrap: 0 };
const JUMP = [
  { j: 0, ...STAND },
  // crouch: low, elbows back, hind legs bunched under, the tail low
  { j: .28, y: .1, pitch: .06, stretch: .95, puff: 1, headP: .05, headY: 0, legs: [[.95, -1.75, 0], [.95, -1.75, 0], [-1.25, 2.25, -1.0], [-1.25, 2.25, -1.0]], tail: .15, wrap: 0 },
  // spring: hind legs thrown back straight, nose up, forepaws tucked
  { j: .42, y: .2, pitch: -.6, stretch: 1.06, puff: 1, headP: .35, headY: 0, legs: [[-.5, 1.3, 0], [-.35, 1.15, 0], [.55, .25, .3], [.5, .3, .3]], tail: .25, wrap: 0 },
  // in the air: stretched long, forelegs reaching, hind legs trailing
  { j: .6, y: .2, pitch: -.05, stretch: 1.1, puff: 1, headP: .05, headY: 0, legs: [[-1.3, .15, 0], [-1.2, .1, 0], [1.0, .2, .25], [.95, .25, .25]], tail: .1, wrap: 0 },
  // land: forepaws down first, nose down, hind legs swinging under
  { j: .8, y: .16, pitch: .32, stretch: 1, puff: 1, headP: -.3, headY: 0, legs: [[-.45, -.1, 0], [-.55, -.05, 0], [-.4, 1.2, -.5], [-.35, 1.1, -.5]], tail: .45, wrap: 0 },
  { j: .9, y: .15, pitch: .05, stretch: .98, puff: 1, headP: -.05, headY: 0, legs: [[.3, -.5, 0], [.3, -.5, 0], [-.8, 1.5, -.7], [-.8, 1.5, -.7]], tail: .7, wrap: 0 },
  { j: 1, ...STAND },
];
// the loaf: shorter and rounder (puff), belly on the ground, forepaws
// folded under the chest, hind legs tucked, the head up, the tail round the
// side to the front
const LOAF = { bend: 0, roll: 0, y: .095, pitch: -.04, stretch: .8, puff: 1.2, headP: -.2, headY: .25, legs: [[1.45, -2.7, 0], [1.45, -2.7, 0], [-1.55, 2.75, -1.2], [-1.55, 2.75, -1.2]], tail: 0, wrap: 1 };

// asleep: the front and back halves each turned ~65° about the waist, so
// the head comes round to the hind legs; leaning a little onto its side,
// the head down and turned in, the tail round the outside
const CURL = { bend: 1.0, roll: .22, ring: 1, neckP: 1.4, y: .088, pitch: 0, stretch: .92, puff: 1.12, headP: .5, headY: 1.7, legs: [[1.5, -2.75, 0], [1.5, -2.75, 0], [-1.6, 2.8, -1.25], [-1.6, 2.8, -1.25]], tail: 0, wrap: 1 };

function lerpPose(a, b, u, out){
  for (const k of ['bend', 'roll', 'ring', 'neckP', 'y', 'pitch', 'stretch', 'puff', 'headP', 'headY', 'tail', 'wrap']) out[k] = lerp(a[k] ?? 0, b[k] ?? 0, u);
  out.legs = a.legs.map((l, i) => l.map((v, j) => lerp(v, b.legs[i][j], u)));
  return out;
}
function jumpPose(j){
  j = Math.max(0, Math.min(1, j));
  let i = 0;
  while (i < JUMP.length - 2 && j > JUMP[i + 1].j) i++;
  const a = JUMP[i], b = JUMP[i + 1];
  return lerpPose(a, b, sst(0, 1, (j - a.j) / (b.j - a.j)), {});
}

export function createCat(){
  const root = new THREE.Group();
  root.name = 'cat';
  const B = new Builder();
  const fur = mat('catFur', [.016, .016, .02]);
  const inner = mat('catInner', [.09, .045, .045]);
  const eyeMat = mat('catEye', [.32, .34, .06], { emissive: new THREE.Color(.12, .16, .02) });
  const eyeBase = new THREE.Color(.35, .45, .05), eyeCol = eyeMat.color.clone();

  // the body: a sleek lathe along z, deeper at the chest, a tuck at the
  // waist, the haunch rounder; hung from its middle so it pitches about it.
  // It's two halves that turn about the waist (fore and aft), so it can
  // curl round into a C to sleep; a ball at the waist fills the bend
  const body = new THREE.Group();
  root.add(body);
  const fore = new THREE.Group(), aft = new THREE.Group();
  body.add(fore, aft);
  // the trunk alone stretches in the air (the legs and head move out instead)
  const foreTrunk = new THREE.Group(), aftTrunk = new THREE.Group(), waist = new THREE.Group();
  fore.add(foreTrunk); aft.add(aftTrunk); body.add(waist);
  const half = prof => { const g = lathe(prof, 10); g.rotateX(PI / 2); return g; };
  B.add(foreTrunk, fur, half([[0, 0], [.065, 0], [.066, .05], [.078, .12], [.074, .18], [.05, .215], [0, .225]]), M4(0, 0, 0, 0, 0, 0, .85, 1, 1));
  B.add(aftTrunk, fur, half([[0, -.235], [.045, -.225], [.07, -.18], [.074, -.12], [.064, -.03], [.065, 0], [0, 0]]), M4(0, 0, 0, 0, 0, 0, .85, 1, 1));
  B.add(waist, fur, ball(.065, 10, 7), M4(0, 0, 0, 0, 0, 0, .85, 1, .85));
  // a deeper chest and haunches either side
  B.add(foreTrunk, fur, ball(.07, 8, 5), M4(0, -.02, .12, 0, 0, 0, .95, 1.05, 1));
  for (const s of [1, -1]) B.add(aftTrunk, fur, ball(.055, 7, 5), M4(s * .028, -.005, -.15, 0, 0, 0, .8, 1.1, 1.2));

  // the head on a neck at the front of the chest
  const neck = new THREE.Group();
  neck.position.set(0, .04, .19);
  fore.add(neck);
  B.add(neck, fur, cylG(.035, .048, .1, 7), M4(0, .03, .02, .8, 0, 0));
  const head = new THREE.Group();
  head.position.set(0, .075, .055);
  neck.add(head);
  // turn, then nod: so a head turned right round into the curl still drops
  neck.rotation.order = head.rotation.order = 'YXZ';
  B.add(head, fur, ball(.055, 9, 7), M4(0, 0, 0, 0, 0, 0, 1.08, .9, 1));
  // the muzzle and cheeks
  B.add(head, fur, ball(.03, 7, 5), M4(0, -.018, .042, 0, 0, 0, 1.15, .8, 1));
  // pointed ears, a little out, the insides a shade warmer
  for (const s of [1, -1]){
    const ear = cylG(0, .026, .052, 4);
    ear.rotateY(PI / 4);
    B.add(head, fur, ear, M4(s * .03, .053, -.008, -.12, 0, s * -.32, 1, 1, .55));
    B.add(head, inner, cylG(0, .016, .036, 3), M4(s * .029, .05, .004, -.12, 0, s * -.32, 1, 1, .3));
  }
  // the eyes: two small almonds that glow
  const eyes = [];
  for (const s of [1, -1]){
    B.add(head, eyeMat, ball(.011, 6, 4), M4(s * .024, .008, .046, 0, s * .35, 0, 1.25, .8, .6));
    const e = new THREE.Object3D();
    e.position.set(s * .024, .008, .05);
    head.add(e);
    eyes.push(e);
  }

  // legs: front ones two segments, hind ones three (thigh forward, shin
  // back, hock down), a paw on each
  const legs = [];
  const FRONT = [.075, .07], HIND = [.08, .075, .052];
  for (const [front, side] of [[1, 1], [1, -1], [0, 1], [0, -1]]){
    const top = new THREE.Group();
    top.position.set(side * (front ? .036 : .042), front ? -.03 : -.02, front ? .13 : -.15);
    (front ? fore : aft).add(top);
    top.userData.z = top.position.z;
    const segs = [top];
    const L = front ? FRONT : HIND;
    let g = top;
    L.forEach((len, i) => {
      const r0 = front ? [.028, .02][i] : [.042, .02, .016][i], r1 = front ? [.022, .016][i] : [.025, .017, .015][i];
      B.add(g, fur, limb(r0, r1, len, 6));
      if (i < L.length - 1){
        const n = new THREE.Group(); n.position.y = -len; g.add(n); segs.push(n); g = n;
      }
    });
    // the paw, forward of the last joint
    const paw = new THREE.Group(); paw.position.y = -L[L.length - 1]; g.add(paw);
    B.add(paw, fur, ball(PAW_R + .003, 6, 4), M4(0, -.002, .012, 0, 0, 0, 1, .7, 1.4));
    legs.push({ segs, paw, front, side });
  }
  // the tail: a chain from the rump, tapering
  const tail = [];
  let tg = new THREE.Group();
  tg.position.set(0, .03, -.215);
  aft.add(tg);
  const tailRoot = tg;
  for (let i = 0; i < TAIL_N; i++){
    const r0 = .02 - .009 * i / TAIL_N, r1 = .02 - .009 * (i + 1) / TAIL_N;
    const g = limb(r0, r1, TAIL_L, 6); g.rotateX(PI);
    B.add(tg, fur, g);
    tail.push(tg);
    const n = new THREE.Group(); n.position.y = TAIL_L; tg.add(n); tg = n;
  }
  root.userData.tris = B.finish();
  root.userData.eyes = eyes;
  root.userData.eyeMat = eyeMat;

  const pose = {}, wv = new THREE.Vector3(), mw = new THREE.Matrix4();
  function apply(P){
    body.position.set(0, P.y, 0);
    body.rotation.set(P.pitch, 0, P.roll);
    fore.rotation.y = P.bend; aft.rotation.y = -P.bend;
    for (const g of [foreTrunk, aftTrunk]) g.scale.set(P.puff, P.puff, P.stretch);
    waist.scale.setScalar(P.puff);
    neck.position.z = .19 * P.stretch;
    tailRoot.position.z = -.215 * P.stretch;
    // asleep, the tail leaves the rump lower down
    tailRoot.position.y = .03 - .012 * (P.ring || 0);
    // neckP drops the head low (the neck bows, the head turns back up by as
    // much, so the face keeps the headP nod)
    // (and as it bows the whole turn moves onto the neck, about the upright,
    // so the face turns in rather than tipping onto its ear)
    const bow = Math.min(1, (P.neckP || 0) / 1.4);
    neck.position.y = .04 - .045 * bow;
    neck.rotation.set(-P.pitch * .7 + P.headP * .5 + (P.neckP || 0), P.headY * (.5 + .5 * bow), 0);
    head.rotation.set(P.headP * .5 - (P.neckP || 0), P.headY * .5 * (1 - bow), P.headY * .15 * (1 - bow));
    legs.forEach((l, i) => {
      const a = P.legs[i];
      l.segs[0].position.z = l.segs[0].userData.z * P.stretch;
      // the legs keep their angles to the ground whatever the body's pitch
      l.segs.forEach((g, k) => g.rotation.set(a[k] + (k === 0 ? -P.pitch : 0), 0, 0));
      // the paw stays flat whatever the leg does
      l.paw.rotation.set(-a.slice(0, l.segs.length).reduce((s, v) => s + v, 0), 0, 0);
    });
  }
  // the tail: up with a hook at the tip (tail 1), out low behind (0), or
  // laid round the body (wrap 1); a little sway
  function tailPose(P, sway){
    const up = P.tail, w = P.wrap;
    tail.forEach((g, i) => {
      let rx, rz;
      if (i === 0){
        rx = lerp(-1.6, -.55, up) - P.pitch;
        rx = lerp(rx, -2.25, w);
      } else {
        const hook = i >= TAIL_N - 3 ? .6 : .1;
        rx = lerp(lerp(.04, hook, up), i === 1 ? .62 : 0, w);
      }
      rz = sway * (.4 + i * .12) * (1 - w);
      // wrapped: round the rump, then forward along the side
      if (w > 0) rz += w * (i >= 1 && i <= 3 ? 1.02 : i > 3 ? .08 : 0);
      // asleep (ring): down off the rump to lie flat on the ground, then
      // round in an arc past the nose (about each segment's own z, which
      // points up once the tail lies flat)
      if (P.ring > 0){
        const r = P.ring;
        const rrx = i === 0 ? -PI / 2 - 1.15 - P.pitch : i === 3 ? 1.15 : i > 3 ? -.08 : 0;
        const rrz = i < 4 ? 0 : -RING_K;
        rx = lerp(rx, rrx, r); rz = lerp(rz, rrz, r);
      }
      g.rotation.set(rx, 0, rz);
    });
  }
  // the lowest paw to the ground
  function groundPaws(k){
    if (k <= 0) return;
    root.updateMatrixWorld(true);
    mw.copy(root.matrixWorld).invert();
    let lo = Infinity;
    for (const l of legs){ wv.setFromMatrixPosition(l.paw.matrixWorld).applyMatrix4(mw); lo = Math.min(lo, wv.y); }
    body.position.y += k * (PAW_R - lo);
  }

  function update(st = {}){
    const t = st.t || 0, p = st.props || {};
    const jump = p.jump || 0, curl = Math.max(0, Math.min(1, p.curl || 0));
    let P = jump > 0 && jump < 1 ? jumpPose(jump) : lerpPose(STAND, STAND, 0, pose);
    let sway = .06 * Math.sin(t * 1.3) * Math.sin(t * .47 + 1);
    if (st.walk != null && !(jump > 0 && jump < 1)){
      // diagonal pairs: front left with hind right, then the other two. Each
      // leg swings forward lifted (knee or wrist folding) and back planted
      const ph = st.walk * 2 * PI;
      const off = [0, PI, PI, 0];
      P.legs = P.legs.map((a, i) => {
        const q = ph + off[i], s = Math.sin(q), lift = Math.max(0, Math.cos(q));
        const front = i < 2;
        return front
          ? [a[0] - .42 * s, a[1] + .8 * lift, 0]
          : [a[0] - .38 * s, a[1] + .55 * lift, a[2] - .35 * lift];
      });
      P.pitch += .02 * Math.sin(2 * ph);
      P.headP += .03 * Math.sin(2 * ph + .5);
      sway = .1 * Math.sin(ph);
    }
    // down into the loaf, then round into the curl
    if (curl > 0) P = lerpPose(P, LOAF, sst(0, .45, curl), {});
    if (curl > .5) P = lerpPose(P, CURL, sst(.5, 1, curl), {});
    apply(P);
    tailPose(P, sway);
    // feet on the ground except in the air (and once folded into the loaf
    // the body sits on the ground instead)
    const air = jump > 0 && jump < 1 ? sst(.3, .4, jump) * (1 - sst(.74, .82, jump)) : 0;
    groundPaws((1 - air) * (1 - sst(.15, .35, curl)));
    // the eyes catch the light at night, and shut as it drops off
    const shut = sst(.8, .95, curl);
    eyeMat.emissive.copy(eyeBase).multiplyScalar((.25 + .9 * (st.night || 0)) * (1 - shut));
    eyeMat.color.copy(eyeCol).lerp(fur.color, shut);
  }
  update({ walk: null, t: 0 });
  return { object: root, update };
}
