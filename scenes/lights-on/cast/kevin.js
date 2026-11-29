// Kevin: a small boy, costume and silhouette only (no face). After the kid
// sheet: a red bobble hat with a cream band, a red scarf with its ends
// hanging, an olive parka to mid-thigh with a sherpa-lined hood, a brown
// backpack, jeans, brown boots, red mittens. ~1.3 to the top of the bobble.
//
// update({ walk, speed, t, props: { bags } })
//   walk: 0..1 stride phase, or null to stand
//   props.bags: truthy for a white shopping bag in each hand (or 0..1 to fade)
import * as THREE from 'three';
import { Builder, mat, P, M4, makeRig, rest, walk, ground, limbs, lathe, limb, ball, cylG, ringG, boxX, boxG, rodG, V, frameOf, clamp01 } from './common.js';

const PI = Math.PI;

export function createKevin(){
  const rig = makeRig({ scale: 1.03, hipY: .56, hipW: .065, thighL: .245, shinL: .245, ankleH: .07, neckY: .93, shY: .87, shW: .155, upperL: .2, foreL: .2 });
  const { root, spine, neck, arms } = rig;
  const B = new Builder();
  const coat = mat('kevCoat', P.kevCoat), sherpa = mat('kevSherpa', P.kevSherpa), red = mat('kevRed', P.kevRed);
  const cream = mat('kevCream', P.kevCream), skin = mat('skin', P.skin), pack = mat('pack', P.pack);
  const sp = .56; // spine origin height

  limbs(B, rig, {
    trou: mat('jeans', P.jeans), boot: mat('bootBrown', P.bootBrown), sleeve: coat, hand: mat('mitten', P.mitten),
    legR: .058, armR: .052, handR: .042, bootL: .2, bootH: .085, bootW: .11,
  });
  // the parka: puffy, to mid-thigh, a hem band; worn open over the jumper
  const parka = lathe([[0, .42], [.165, .42], [.18, .45], [.185, .55], [.178, .7], [.17, .8], [.15, .86], [.1, .9], [0, .91]].map(([r, y]) => [r, y - sp]), 10);
  B.add(spine, coat, parka, M4(0, 0, 0, 0, 0, 0, 1, 1, .78));
  // the cream jumper showing in the open front, a strip down the chest
  B.add(spine, cream, boxX(-.045, .045, .58 - sp, .88 - sp, .1, .145));
  // hood bunched at the back of the neck, sherpa lining showing as a collar
  B.add(spine, sherpa, ringG(.1, .04, .9 - sp, 10, 5, .9));
  B.add(spine, coat, ball(.11, 7, 5), M4(0, .92 - sp, -.09, 0, 0, 0, 1.15, .7, .75));
  // shoulders rounded off into the sleeves
  for (const s of [1, -1]) B.add(spine, coat, ball(.075, 6, 4), M4(s * .14, .85 - sp, 0));
  // the backpack and its straps
  B.add(spine, pack, boxX(-.11, .11, .6 - sp, .85 - sp, -.25, -.13));
  B.add(spine, pack, boxX(-.09, .09, .62 - sp, .72 - sp, -.29, -.24));
  for (const s of [1, -1]) B.add(spine, pack, boxX(s * .07 - .018, s * .07 + .018, .64 - sp, .88 - sp, .12, .145));
  // the scarf: a thick ring at the neck, the two ends down the front
  B.add(spine, red, ringG(.085, .042, .93 - sp, 10, 5, .95));
  B.add(spine, red, rodG(V(.04, .93 - sp, .09), V(.06, .7 - sp, .15), .03, 5));
  B.add(spine, red, rodG(V(.0, .92 - sp, .1), V(-.025, .74 - sp, .155), .03, 5));
  // the head, a plain skin shape
  B.add(neck, skin, cylG(.045, .05, .06, 6), M4(0, .02, 0));
  B.add(neck, skin, ball(.098, 8, 6), M4(0, .11, .008, 0, 0, 0, .95, 1.05, 1));
  // the hat pulled down to the brows: a red dome, a turned-up band, a cream
  // pattern band, the bobble
  B.add(neck, red, ball(.108, 9, 6, 0, PI * 2, 0, PI / 2), M4(0, .125, -.005, 0, 0, 0, 1, 1.25, 1));
  B.add(neck, red, cylG(.112, .113, .05, 10), M4(0, .12, -.005));
  B.add(neck, cream, cylG(.108, .111, .04, 10), M4(0, .17, -.005));
  B.add(neck, red, ball(.05, 6, 5), M4(0, .275, -.012));

  // the shopping: a white carrier bag in each hand, hung from its own pivot
  // so it stays upright while the arm swings
  const bags = [];
  const bagM = mat('bag', P.bag);
  for (const a of arms){
    const pivot = new THREE.Group();
    pivot.position.set(0, -.035, 0);
    a.hand.add(pivot);
    // a carrier bag: narrow top gathered into the handles, a fuller body
    B.add(pivot, bagM, lathe([[0, -.27], [.08, -.27], [.095, -.2], [.09, -.1], [.05, -.04], [.02, -.01], [0, 0]], 6), M4(0, 0, 0, 0, 0, 0, .6, 1, 1.25));
    bags.push(pivot);
  }
  const tris = B.finish();
  root.userData.tris = tris;
  root.name = 'kevin';

  const qInv = new THREE.Quaternion(), mm = new THREE.Matrix4(), pp = new THREE.Vector3(), ss = new THREE.Vector3();
  function update(st = {}){
    const t = st.t || 0, props = st.props || {};
    const bag = clamp01(+(props.bags || 0));
    rest(rig);
    if (st.walk != null){
      const amp = Math.min(1.15, .75 + .25 * (st.speed ?? 1));
      walk(rig, st.walk, amp, 1 - .55 * bag);
      // with the shopping the arms hang a little out from the sides
      for (const a of arms) a.sh.rotation.z += a.side * .2 * bag;
    } else {
      // standing: breathing, a slow look about
      rig.spine.rotation.x = .015 * Math.sin(t * 1.7);
      rig.neck.rotation.y = .25 * Math.sin(t * .37) * Math.sin(t * .23);
      for (const a of arms){ a.sh.rotation.z = a.side * (.08 + .14 * bag); a.el.rotation.x = -.12; }
    }
    ground(rig);
    for (let i = 0; i < 2; i++){
      const pv = bags[i];
      pv.visible = bag > .01;
      if (!pv.visible) continue;
      // undo the arm's rotation so the bag hangs, then let it lag the swing
      frameOf(rig, arms[i].hand, mm).decompose(pp, qInv, ss);
      qInv.invert();
      const ph = st.walk != null ? st.walk * 2 * PI + (i ? 0 : PI) : t;
      const swing = st.walk != null ? .22 * Math.sin(ph - .9) : .04 * Math.sin(t * 1.3 + i);
      pv.quaternion.copy(qInv).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(swing, 0, arms[i].side * .06)));
      pv.scale.setScalar(.6 + .4 * bag);
    }
  }
  update({ walk: null, t: 0, props: {} });
  return { object: root, update, rig };
}

// The scene loads every cast file the same way: create()
export { createKevin as create };
