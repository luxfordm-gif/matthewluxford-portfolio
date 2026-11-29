// The Mini's owner, costume and silhouette only (no face): a camel coat to
// the knee, a red bobble hat, a cream scarf, dark trousers and brown boots,
// red gloves. ~1.8 tall.
//
// update({ walk, speed, t, props: { crouch, reach, carry } })
//   walk: 0..1 stride phase (or a distance's worth of them), or null to stand
//   props.crouch 0..1: folded at the hips and knees, climbing out of the car
//   props.reach 0..1: both hands up at the roof rack, untying
//   props.carry 0..1: the tree under the right arm, held in both hands
//   (the tree itself is the Mini's, placed by main.js at carryPoint())
import * as THREE from 'three';
import { Builder, mat, M4, makeRig, rest, walk, ground, ball, cylG, ADULT, adultBody, beanie, scarf, reach, V } from '../../lights-on/cast/common.js';

const PI = Math.PI;

export function createOwner(){
  const rig = makeRig({ ...ADULT, scale: 1 });
  const B = new Builder();
  const coat = mat('ownCoat', [.36, .2, .08]);
  const { skirt } = adultBody(B, rig, {
    w: .95, hem: .5, coat, trou: mat('ownTrou', [.03, .03, .035]), boot: mat('ownBoot', [.15, .07, .03]),
    hand: mat('ownGlove', [.45, .02, .025]), skin: mat('skin', [.55, .37, .28]), edge: mat('ownEdge', [.2, .1, .04]), collar: 1,
  });
  const red = mat('ownHat', [.5, .025, .03]);
  beanie(B, rig.neck, red);
  B.add(rig.neck, mat('ownBobble', [.78, .72, .58]), ball(.05, 6, 5), M4(0, .29, -.01));
  scarf(B, rig.spine, mat('ownScarf', [.72, .66, .52]));
  const tris = B.finish();
  rig.root.userData.tris = tris;
  rig.root.name = 'owner';

  const tgt = new THREE.Vector3(), pole = new THREE.Vector3();
  function update(st = {}){
    const t = st.t || 0, p = st.props || {};
    const crouch = Math.max(0, Math.min(1, p.crouch || 0)), up = Math.max(0, Math.min(1, p.reach || 0)), carry = Math.max(0, Math.min(1, p.carry || 0));
    rest(rig);
    skirt.rotation.x = 0;
    if (st.walk != null){
      walk(rig, st.walk, .95, 1 - carry);
      skirt.rotation.x = -.06 * Math.sin(st.walk * 4 * PI);
    } else {
      rig.spine.rotation.x = .015 * Math.sin(t * 1.7);
      for (const a of rig.arms){ a.sh.rotation.z = a.side * .08; a.el.rotation.x = -.15; }
    }
    if (crouch > 0){
      for (const l of rig.legs){
        l.thigh.rotation.x -= 1.2 * crouch; l.knee.rotation.x += 1.8 * crouch;
        l.ankle.rotation.x = -(l.thigh.rotation.x + l.knee.rotation.x) * .9;
      }
      rig.spine.rotation.x += .55 * crouch; rig.neck.rotation.x -= .35 * crouch;
      skirt.rotation.x -= .7 * crouch;
    }
    // hands up at the rack, working at the knots
    if (up > 0) for (const a of rig.arms){
      tgt.set(a.side * .22 + .04 * Math.sin(t * 7 + a.side), 1.5 + .2 * up + .03 * Math.sin(t * 9 + a.side * 2), .38 * up);
      reach(rig, a, tgt.lerp(V(a.side * .25, .9, .05), 1 - up), pole.set(a.side, -.3, -.4));
    }
    // the tree under the right arm: the right hand over its top, the left
    // across the front steadying it
    if (carry > 0){
      const [R, L] = rig.arms[0].side < 0 ? rig.arms : [rig.arms[1], rig.arms[0]];
      reach(rig, R, tgt.set(-.42, 1.32, .2).lerp(V(-.25, .9, .05), 1 - carry), pole.set(-1, .2, -.4));
      reach(rig, L, tgt.set(-.15, 1.05, .62).lerp(V(.25, .9, .05), 1 - carry), pole.set(1, -.5, -.3));
    }
    ground(rig);
  }
  update({ walk: null, t: 0 });
  return { object: rig.root, update, rig };
}

// where the carried tree sits, in the owner's own space (facing +z): under
// the right arm at the hip, the top forward and tipped up a little, so the
// owner's head and coat still show over it (on the shoulder it hid them)
export const CARRY = { pos: new THREE.Vector3(-.55, .98, .18), pitch: -.12 };
