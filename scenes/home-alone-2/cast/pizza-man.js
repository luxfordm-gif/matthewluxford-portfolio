// The pizza man, a hotel waiter, after Matthew's pizza-and-limo-driver
// reference board and the studio character sheet: costume and silhouette
// only (a plain head, no face). A black dinner jacket to below the seat with
// satin-dark peaked lapels laid open over a grey waistcoat, a white shirt
// and a black bow tie; gold buttons at the waist and on the cuffs, a small
// gold name plate on his left breast (blank); black trousers and shoes;
// white gloves; a mop of dark curls. He holds the pizza box (pizza-box.js)
// flat in front of him at waist height in both hands. ~1.77 to the top of
// the curls. Faces +z, origin on the ground between the feet.
//
// update({ walk, speed, t, props: { box } })
//   walk: 0..1 stride phase, or null to stand (upright and polite: the
//         weight shifting, a small look about)
//   props.box 0..1: 1 holds the box flat at PIZZA_HOLD in both hands (the
//         box is part of him); below 1 the box is gone (handed over) and
//         the arms come down, all the way at 0. Default 1.
// The box's centre in his own space is PIZZA_HOLD while he stands still;
// the returned `box` is the Object3D itself, for its world position while he
// walks (it rides his bob).
import * as THREE from 'three';
import { Builder, mat, M4, makeRig, rest, walk, ground, reach, frameOf, lumpG, ball, cylG, ringG, boxX, V, ADULT, adultBody, clamp01, sst } from '../../lights-on/cast/common.js';
import { createPizzaBox } from './pizza-box.js';
import { chestZ, chestPanel } from './driver.js';

const PI = Math.PI;
const W = .95;

// the box's centre in his own space (facing +z, scale 1), held flat
export const PIZZA_HOLD = new THREE.Vector3(0, 1.07, .41);
// the wrists, either side of it and a little under, the gloves round its
// sides
const GRIP = [V(.235, 1.03, .35), V(-.235, 1.03, .35)];

const C = {
  jacket: [.02, .02, .024],
  satin: [.045, .045, .05],
  trou: [.017, .017, .02],
  shoe: [.01, .01, .01],
  glove: [.85, .85, .83],
  waistcoat: [.2, .2, .2],
  shirt: [.82, .82, .8],
  bow: [.006, .006, .007],
  gold: [.55, .38, .1],
  hair: [.035, .022, .015],
  skin: [.55, .37, .28],
};

function idle(rig, t){
  const shift = Math.sin(t * .7 + .8);
  rig.hips.position.x = .012 * shift;
  rig.hips.rotation.z = -.02 * shift;
  rig.spine.rotation.z = .025 * shift;
  rig.spine.rotation.x = .012 * Math.sin(t * 1.6);
  const [L, R] = rig.legs;
  L.thigh.rotation.z = R.thigh.rotation.z = -.02 * shift;
  L.knee.rotation.x = .06 * Math.max(0, -shift); R.knee.rotation.x = .06 * Math.max(0, shift);
  for (const l of rig.legs) l.ankle.rotation.x = -(l.thigh.rotation.x + l.knee.rotation.x) * .8;
  rig.neck.rotation.y = .22 * Math.sin(t * .35 + 2) * Math.sin(t * .2 + 1);
  rig.neck.rotation.x = .03 * Math.sin(t * .55);
  for (const a of rig.arms){ a.sh.rotation.set(-.03, 0, a.side * .07); a.el.rotation.set(-.14, 0, 0); }
}

// a mop of tight dark curls: fuller on top and at the back, over the ears,
// the face left clear
function curls(B, g, m){
  const dirs = [[0, 1, 0], [0, 1, .45], [.45, .85, .4], [-.45, .85, .4], [.6, .75, -.1], [-.6, .75, -.1], [0, .85, -.5],
    [.85, .35, -.2], [-.85, .35, -.2], [.4, .5, -.8], [-.4, .5, -.8], [0, .3, -1], [.7, 0, -.6], [-.7, 0, -.6], [0, -.15, -.95], [.9, .2, .25], [-.9, .2, .25]];
  dirs.forEach((d, i) => {
    const v = V(...d).normalize();
    B.add(g, m, lumpG(.042 + .01 * ((i * 7) % 3), .3, 0, i + 2), M4(v.x * .1, .15 + v.y * .1, v.z * .1 - .006));
  });
}

export function createPizzaMan(){
  const rig = makeRig({ ...ADULT, scale: 1, shW: ADULT.shW * (.35 + .65 * W), hipW: ADULT.hipW * (.5 + .5 * W) });
  const B = new Builder();
  const m = k => mat('pz-' + k, C[k]);
  const { skirt } = adultBody(B, rig, {
    w: W, hem: .7, coat: m('jacket'), trou: m('trou'), boot: m('shoe'), hand: m('glove'), skin: m('skin'),
    legR: .07, armR: .058, handR: .056, bootL: .29, bootH: .095, bootW: .12,
  });
  // the open front: the jacket's V from the shoulders down to its button at
  // the waist, the waistcoat in it (its points showing under the button),
  // the shirt in the waistcoat's own V, satin-dark edges to the lapels
  const cz = chestZ(W, 0), zc = y => cz(0, y);
  chestPanel(B, rig.spine, m('satin'), cz, [[0, .05], [.2, .1], [.4, .145], [.52, .14]], .005);
  chestPanel(B, rig.spine, m('waistcoat'), cz, [[-.08, .075], [-.02, .04], [.03, .04], [.2, .075], [.4, .12], [.5, .12]], .009);
  chestPanel(B, rig.spine, m('shirt'), cz, [[.27, 0], [.42, .06], [.56, .06]], .013);
  // the waistcoat's own small buttons, darker
  for (const y of [.08, .17, .26]) B.add(rig.spine, m('bow'), boxX(-.009, .009, y - .009, y + .009, zc(y) + .006, zc(y) + .017));
  // the shirt collar and the bow tie
  B.add(rig.spine, m('shirt'), ringG(.056, .016, .55, 10, 3, .95));
  const zb = zc(.53) + .028;
  for (const s of [1, -1]){
    const wing = new THREE.CylinderGeometry(.006, .03, .055, 4);
    wing.rotateZ(s * PI / 2);
    B.add(rig.spine, m('bow'), wing, M4(s * .03, .535, zb, 0, 0, 0, 1, 1, .45));
  }
  B.add(rig.spine, m('bow'), ball(.013, 5, 3), M4(0, .535, zb + .004));
  // gold: a button each side at the waist where the jacket closes, a blank
  // name plate on his left breast, buttons on the cuffs
  for (const s of [1, -1]) B.add(rig.spine, m('gold'), ball(.017, 6, 4), M4(s * .06, .0, cz(s * .06, 0) + .004, 0, 0, 0, 1, 1, .7));
  B.add(rig.spine, m('gold'), boxX(-.026, .026, -.009, .009, -.004, .004), M4(.16, .34, cz(.16, .34) + .003, 0, .45, 0));
  for (const a of rig.arms) for (const dy of [.06, .1]) B.add(a.el, m('gold'), ball(.011, 5, 3), M4(a.side * .05, -ADULT.foreL + dy, -.022));
  // the vent up the back of the jacket
  B.add(skirt, m('satin'), boxX(-.006, .006, .7 - ADULT.hipY, -.06, -.27 * W * .74 - .003, -.2 * W * .74));
  curls(B, rig.neck, m('hair'));

  // the box, in a holder that rides his bob (in sc space; scale 1)
  const box = createPizzaBox();
  box.position.copy(PIZZA_HOLD);
  rig.sc.add(box);
  const tris = B.finish();
  rig.root.userData.tris = tris + box.userData.tris;
  rig.root.name = 'pizza-man';

  const mm = new THREE.Matrix4(), hand = new THREE.Vector3(), tgt = new THREE.Vector3(), pole = new THREE.Vector3();
  function update(st = {}){
    const t = st.t || 0, p = st.props || {};
    const held = clamp01(+(p.box ?? 1)), k = sst(0, 1, held);
    rest(rig);
    skirt.rotation.x = 0;
    if (st.walk != null){
      walk(rig, st.walk, .9 * Math.min(1.2, .8 + .25 * (st.speed ?? 1)), 1 - k);
      skirt.rotation.x = -.05 * Math.sin(st.walk * 4 * PI);
    } else idle(rig, t);
    // with the box he carries himself upright, eyes on it now and then
    rig.neck.rotation.x += .1 * k;
    ground(rig);
    // the box rides the hips' bob and sway
    box.visible = held > .98;
    box.position.set(PIZZA_HOLD.x + rig.hips.position.x, PIZZA_HOLD.y + rig.hips.position.y - ADULT.hipY, PIZZA_HOLD.z);
    if (k > 0) for (let i = 0; i < 2; i++){
      const a = rig.arms[i];
      frameOf(rig, a.hand, mm);
      hand.setFromMatrixPosition(mm);
      tgt.copy(GRIP[a.side > 0 ? 0 : 1]);
      tgt.y += rig.hips.position.y - ADULT.hipY; tgt.x += rig.hips.position.x;
      reach(rig, a, hand.lerp(tgt, k), pole.set(a.side, -.6, -.6).normalize());
    }
  }
  update({ walk: null, t: 0, props: { box: 1 } });
  return { object: rig.root, update, rig, box };
}

export { createPizzaMan as create };
