// A golden retriever, after the couple sheet: a feathery golden coat (layered
// lumps: a chest ruff, a fringe under the belly, feathering down the backs
// of the legs, the hind "trousers"), a plumed tail that wags, floppy ears, a
// red collar. No face: a plain head, a muzzle and a dark nose. ~.6 at the
// shoulder, ~.95 nose to rump.
//
// update({ walk, t, sit })
//   walk: 0..1 gait phase (diagonal pairs: left fore with right hind), or
//         null to stand (a look about, the tail going)
//   sit: 0..1 sits down on the haunches (standing only)
// The lead clips on at `collar` (an Object3D on the back of the collar).
import * as THREE from 'three';
import { Builder, mat, M4, ball, limb, ringG, lumpG, rodG, V } from '../../lights-on/cast/common.js';

const PI = Math.PI;
const HIP = [.47, -.24]; // the hind hips (y, z): the body's pivot

export function createDog(){
  const B = new Builder();
  const coat = mat('dogCoat', [.62, .34, .1]);
  const light = mat('dogLight', [.76, .5, .2]);
  const nose = mat('dogNose', [.03, .022, .02]);
  const red = mat('dogCollar', [.5, .025, .03]);

  const root = new THREE.Group(); root.name = 'dog';
  // the body pivots at the hind hips, so a sit tips it up about them
  const body = new THREE.Group(); body.position.set(0, HIP[0], HIP[1]); root.add(body);
  // positions below are given standing, from the ground, and taken into the
  // body's frame here
  const at = (x, y, z, ...r) => M4(x, y - HIP[0], z - HIP[1], ...r);

  // the barrel, a deep chest and the rump
  B.add(body, coat, lumpG(1, .05, 1, 2), at(0, .455, 0, 0, 0, 0, .165, .16, .34));
  B.add(body, coat, lumpG(1, .05, 1, 5), at(0, .44, .2, 0, 0, 0, .16, .18, .16));
  B.add(body, coat, lumpG(1, .05, 1, 7), at(0, .48, -.22, 0, 0, 0, .155, .14, .15));
  // feathering: a ruff down the chest, a fringe under the belly
  B.add(body, light, lumpG(1, .22, 1, 3), at(0, .39, .29, -.3, 0, 0, .1, .13, .075));
  for (const [z, s] of [[.1, 1], [-.02, .9], [-.12, .75]]) B.add(body, light, lumpG(1, .25, 0, z * 9), at(0, .325 + (1 - s) * .05, z, 0, 0, 0, .085 * s, .05 * s, .09));

  // the neck and the head
  const neck = new THREE.Group(); neck.position.set(0, .55 - HIP[0], .27 - HIP[1]); body.add(neck);
  B.add(neck, coat, rodG(V(0, 0, 0), V(0, .17, .13), .075, 6));
  // the ruff round the neck, under the collar
  B.add(neck, light, lumpG(1, .2, 1, 9), M4(0, .02, .07, -.6, 0, 0, .1, .1, .09));
  B.add(neck, red, ringG(.078, .016, 0, 12, 4), M4(0, .08, .06, .62, 0, 0));
  const collar = new THREE.Object3D(); collar.position.set(0, .135, .015); neck.add(collar);
  const head = new THREE.Group(); head.position.set(0, .2, .15); neck.add(head);
  B.add(head, coat, ball(.095, 8, 6), M4(0, .005, 0, 0, 0, 0, .92, .86, 1.05));
  // the muzzle, a little paler, and the nose
  B.add(head, light, limb(.05, .04, .1, 7), M4(0, -.03, .05, -PI / 2 + .12, 0, 0));
  B.add(head, nose, ball(.024, 6, 4), M4(0, -.018, .185, 0, 0, 0, 1.1, .8, .9));
  // floppy ears hanging down the sides of the head
  for (const s of [1, -1]) B.add(head, coat, lumpG(1, .15, 1, s + 4), M4(s * .088, -.05, -.01, .1, 0, s * .2, .03, .08, .06));

  // the legs: fore from the shoulders, hind from the hips (with a hock)
  const legs = [];
  for (const [fore, s] of [[1, 1], [1, -1], [0, 1], [0, -1]]){
    const top = new THREE.Group();
    if (fore){
      top.position.set(s * .08, .44 - HIP[0], .23 - HIP[1]); body.add(top);
      B.add(top, coat, limb(.058, .045, .2, 6));
      const low = new THREE.Group(); low.position.set(0, -.2, 0); top.add(low);
      B.add(low, coat, limb(.043, .036, .2, 6));
      // feathering down the back of the foreleg
      B.add(low, light, lumpG(1, .2, 0, s), M4(0, -.06, -.032, .15, 0, 0, .025, .075, .03));
      const paw = new THREE.Group(); paw.position.set(0, -.2, 0); low.add(paw);
      B.add(paw, coat, ball(.038, 6, 4), M4(0, -.004, .018, 0, 0, 0, 1, .7, 1.3));
      legs.push({ fore, s, top, low, paw, ph: s > 0 ? 0 : .5 });
    } else {
      top.position.set(s * .085, 0, 0); body.add(top);
      B.add(top, coat, limb(.075, .05, .2, 6));
      // the "trousers": a fringe off the back of the thigh
      B.add(top, light, lumpG(1, .2, 1, s + 2), M4(0, -.1, -.045, .2, 0, 0, .045, .09, .05));
      const low = new THREE.Group(); low.position.set(0, -.2, 0); top.add(low);
      B.add(low, coat, limb(.042, .034, .19, 6));
      const paw = new THREE.Group(); paw.position.set(0, -.19, 0); low.add(paw);
      B.add(paw, coat, limb(.034, .032, .095, 5));
      B.add(paw, coat, ball(.038, 6, 4), M4(0, -.1, .02, 0, 0, 0, 1, .7, 1.3));
      legs.push({ fore, s, top, low, paw, ph: s > 0 ? .5 : 0 });
    }
  }

  // the tail: three segments from the root of the tail, a plume under each
  const wag = new THREE.Group(); wag.position.set(0, .57 - HIP[0], -.34 - HIP[1]); body.add(wag);
  const tail = [];
  let parent = wag;
  for (let i = 0; i < 3; i++){
    const seg = new THREE.Group();
    if (i) seg.position.set(0, -.12, 0);
    parent.add(seg);
    B.add(seg, coat, limb(.034 - i * .006, .028 - i * .006, .12, 5));
    B.add(seg, light, lumpG(1, .25, 0, i + 1), M4(0, -.065, .035 + i * .005, 0, 0, 0, .035 + i * .006, .07, .04 + i * .01));
    tail.push(seg);
    parent = seg;
  }

  const tris = B.finish();
  root.userData.tris = tris;

  function update(st = {}){
    const t = st.t || 0;
    const walking = st.walk != null;
    const sit = walking ? 0 : Math.max(0, Math.min(1, st.sit || 0));
    const a = walking ? st.walk * 2 * PI : 0;
    // the body: a bob twice a stride, a slight roll; sitting tips it up
    body.position.set(0, HIP[0] + (walking ? .012 * Math.cos(2 * a) : .003 * Math.sin(t * 2.1)) - .27 * sit, HIP[1] + .02 * sit);
    body.rotation.set(-.62 * sit, 0, walking ? .025 * Math.sin(a) : 0);
    for (const l of legs){
      const ph = a + l.ph * 2 * PI, sw = Math.sin(ph), lift = walking ? Math.max(0, Math.cos(ph)) ** 1.5 : 0;
      const A = walking ? 1 : 0;
      if (l.fore){
        l.top.rotation.x = .06 - .4 * A * sw + .62 * sit;
        l.low.rotation.x = -.08 + .95 * lift;
        l.paw.rotation.x = -(l.top.rotation.x - .62 * sit + l.low.rotation.x) * .5 + .5 * lift;
      } else {
        // standing: stifle forward, hock back, the cannon upright; sat: the
        // thigh along the ground, the shin folded back under it
        const th = -.42 - .34 * A * sw, sh = .95 + .55 * lift;
        l.top.rotation.x = th + (-.68 - th) * sit;
        l.low.rotation.x = sh + (2.19 - sh) * sit;
        l.paw.rotation.x = (-(th + sh) - .3 * lift) * (1 - sit) - 2.39 * sit;
      }
    }
    // the head nods with the stride; standing it looks about
    neck.rotation.set(walking ? .07 * Math.sin(2 * a) : .5 * sit + .05 * Math.sin(t * .7), walking ? .04 * Math.sin(a) : .35 * Math.sin(t * .41) * Math.sin(t * .23 + 1), 0);
    head.rotation.set(walking ? -.03 * Math.sin(2 * a + .5) : .08 * Math.sin(t * .53), 0, walking ? 0 : .08 * Math.sin(t * .29));
    // the tail carried level, curving up, wagging (faster on the move)
    wag.rotation.set(0, (walking ? .42 : .32) * Math.sin(t * (walking ? 9 : 6.5)), 0);
    tail[0].rotation.x = 1.55 + (walking ? .06 * Math.sin(2 * a) : 0) + .7 * sit;
    tail[1].rotation.x = .3 * (1 - sit); tail[2].rotation.x = .25 * (1 - sit);
    tail[1].rotation.z = .12 * Math.sin(t * (walking ? 9 : 6.5) - 1);
  }
  update({ walk: null, t: 0 });
  return { object: root, update, collar, tris };
}
