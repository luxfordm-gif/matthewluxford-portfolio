// The two little bronze jockeys at the foot of the front steps (after the
// film and a photo of a hitching-post jockey): a boy in a peaked cap and a
// buttoned racing jacket, breeches and tall boots, one hand on his hip and
// the other arm held out with a ring in it, on a low square plinth with snow
// on its top. Dark bronze with a warm sheen (Phong). Costume and silhouette
// only, no face. ~1.15 to the top of the cap, plinth included.
//
//   const s = createStatue({ arm: 1 })   arm: which side the ring is held
//                                        out to (+1 the figure's +x, -1 -x)
//   s.object   a Group, origin on the ground at the plinth's centre, facing +z
//   s.base     the plinth's half width (the scene tips him over its edge)
//
// The pizza car knocks one over (story.js STATUE_HIT, main.js tips it).
import * as THREE from 'three';
import { Builder, V, M4, boxX, ball, lathe, rodG, cylG } from './cast/common.js';

const PI = Math.PI;
export const PLINTH = .13, PLINTH_H = .2;
let bronze = null, stone = null, snow = null;

export function statueMaterials(){
  if (!bronze){
    bronze = new THREE.MeshPhongMaterial({ color: new THREE.Color(.075, .045, .022), specular: new THREE.Color(.42, .27, .12), shininess: 26 });
    stone = new THREE.MeshLambertMaterial({ color: new THREE.Color(.1, .085, .07) });
    snow = new THREE.MeshLambertMaterial({ color: new THREE.Color(.82, .86, .92) });
  }
  return { bronze, stone, snow };
}

export function createStatue({ arm = 1 } = {}){
  const root = new THREE.Group();
  root.name = 'statue';
  const { bronze: br, stone: st, snow: sn } = statueMaterials();
  const B = new Builder();
  const y0 = PLINTH_H;
  // the plinth: a block with a moulded lip, snow on top round his boots
  B.add(root, st, boxX(-PLINTH, PLINTH, 0, y0 - .03, -PLINTH, PLINTH));
  B.add(root, st, boxX(-PLINTH - .015, PLINTH + .015, y0 - .03, y0, -PLINTH - .015, PLINTH + .015));
  B.add(root, sn, boxX(-PLINTH, PLINTH, y0, y0 + .022, -PLINTH, PLINTH));
  // boots and breeches: the boots to the knee, the breeches flaring at the
  // thigh; feet a little apart, the left a touch forward
  for (const s of [-1, 1]){
    const x = s * .055, z = s < 0 ? .015 : -.01;
    B.add(root, br, lathe([[0, 0], [.046, 0], [.05, .03], [.042, .08], [.044, .3], [.05, .33], [0, .33]], 8), M4(x, y0, z));
    B.add(root, br, boxX(x - .03, x + .03, y0, y0 + .03, z, z + .09));
    B.add(root, br, lathe([[0, 0], [.044, 0], [.06, .1], [.064, .18], [.06, .22], [0, .22]], 8), M4(x, y0 + .31, z * .5, 0, 0, s * .06));
  }
  // the jacket: a short fitted body, buttoned down the front, a little
  // skirt over the hips
  B.add(root, br, lathe([[0, 0], [.105, 0], [.1, .05], [.092, .1], [.1, .2], [.11, .26], [.085, .3], [.04, .33], [0, .33]], 10), M4(0, y0 + .5, 0, 0, 0, 0, 1, 1, .72));
  for (let k = 0; k < 4; k++) B.add(root, br, ball(.011, 5, 4), M4(0, y0 + .58 + k * .055, .074));
  // the head and the peaked cap, the peak to the front
  B.add(root, br, rodG(V(0, y0 + .82, 0), V(0, y0 + .87, 0), .035, 6));
  B.add(root, br, ball(.07, 9, 7), M4(0, y0 + .93, .005, 0, 0, 0, .95, 1.05, 1));
  B.add(root, br, ball(.074, 9, 5, 0, 2 * PI, 0, PI / 2), M4(0, y0 + .955, -.005, 0, 0, 0, 1, .8, 1.04));
  B.add(root, br, cylG(.06, .06, .012, 9), M4(0, y0 + .955, .07, 0, 0, 0, 1, 1, .7));
  // the hand on the hip: shoulder, elbow out, hand at the waist
  const sh = s => V(s * .115, y0 + .79, 0);
  const hip = -arm;
  const elbow = V(hip * .2, y0 + .66, -.02), hand = V(hip * .1, y0 + .56, .02);
  B.add(root, br, rodG(sh(hip), elbow, .032, 6));
  B.add(root, br, rodG(elbow, hand, .028, 6));
  B.add(root, br, ball(.032, 6, 5), M4(hand.x, hand.y, hand.z));
  // the other arm held out, a little forward, the ring hanging from the fist
  const el2 = V(arm * .26, y0 + .74, .05), fist = V(arm * .4, y0 + .76, .1);
  B.add(root, br, rodG(sh(arm), el2, .032, 6));
  B.add(root, br, rodG(el2, fist, .028, 6));
  B.add(root, br, ball(.033, 6, 5), M4(fist.x, fist.y, fist.z));
  const ring = new THREE.TorusGeometry(.05, .01, 5, 14);
  ring.rotateY(PI / 2);
  B.add(root, br, ring, M4(fist.x + arm * .01, fist.y - .065, fist.z));
  // a dusting of snow on the cap and the shoulders
  B.add(root, sn, ball(.06, 8, 3, 0, 2 * PI, 0, PI / 3), M4(0, y0 + .985, -.01, 0, 0, 0, 1, .5, 1));
  for (const s of [-1, 1]) B.add(root, sn, ball(.04, 6, 3, 0, 2 * PI, 0, PI / 3), M4(s * .07, y0 + .815, -.01, 0, 0, 0, 1.2, .5, 1));
  B.finish(true);
  return { object: root, base: PLINTH };
}
