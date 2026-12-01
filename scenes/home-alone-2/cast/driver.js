// The limo driver, after Matthew's pizza-and-limo-driver reference board and
// the studio character sheet: costume and silhouette only (a plain head, no
// face). A stocky chauffeur in a long dark charcoal double-breasted overcoat
// to below the knee, two columns of dark buttons, a turned collar with the
// lapels laid back over a white shirt and a dark tie; a black peaked cap
// with a shiny black peak, a strap over it and a small button each side;
// curly brown hair showing under the cap at the back and over the ears;
// black leather gloves, black trousers, black shoes. ~1.77 to the top of the
// cap. Faces +z, origin on the ground between the feet.
//
// update({ walk, speed, t, props: { hold } })
//   walk: 0..1 stride phase, or null to stand (weight from foot to foot, a
//         slow look round, hands that hang heavy)
//   props.hold 0..1: his right arm (−x) goes forward and out to the side at
//         waist-to-chest height, holding the limo's rear door open; blends
//         from wherever the arm was, so it works walking or standing
import * as THREE from 'three';
import { Builder, mat, M4, makeRig, rest, walk, ground, reach, frameOf, lumpG, ball, cylG, ringG, boxX, V, ADULT, adultBody, frontZ, clamp01, sst } from '../../lights-on/cast/common.js';

const PI = Math.PI;
const SCALE = .98, W = 1.14, BELLY = .035;

// where the right hand holds the door, in his own space (facing +z): out to
// his right, a little forward, at about the bottom of the ribs
export const DOOR_HOLD = new THREE.Vector3(-.4, 1.06, .34);

const C = {
  coat: [.05, .05, .056],
  lapel: [.034, .034, .038],
  button: [.012, .012, .014],
  trou: [.02, .02, .023],
  shoe: [.012, .011, .01],
  glove: [.016, .015, .015],
  shirt: [.8, .8, .78],
  tie: [.015, .016, .024],
  cap: [.018, .018, .022],
  peak: [.006, .006, .008],
  strap: [.03, .03, .034],
  silver: [.5, .5, .5],
  hair: [.1, .055, .028],
  skin: [.55, .37, .28],
};

// standing: the weight goes slowly from foot to foot, the head looks round,
// the arms hang heavy with the gloves turned in a touch
function idle(rig, t){
  const k = t * .6 + 2.3, shift = Math.sin(k);
  rig.hips.position.x = .018 * shift;
  rig.hips.rotation.z = -.025 * shift;
  rig.spine.rotation.z = .03 * shift;
  rig.spine.rotation.x = .015 * Math.sin(t * 1.5);
  const [L, R] = rig.legs;
  L.thigh.rotation.z = R.thigh.rotation.z = -.025 * shift;
  L.knee.rotation.x = .08 * Math.max(0, -shift); R.knee.rotation.x = .08 * Math.max(0, shift);
  L.thigh.rotation.x = -.04 * Math.max(0, -shift); R.thigh.rotation.x = -.04 * Math.max(0, shift);
  for (const l of rig.legs) l.ankle.rotation.x = -(l.thigh.rotation.x + l.knee.rotation.x) * .8;
  rig.neck.rotation.y = .3 * Math.sin(t * .4 + 1) * Math.sin(t * .15 + 2);
  rig.neck.rotation.x = .04 * Math.sin(t * .5);
  for (const a of rig.arms){
    const f = Math.sin(t * .9 + a.side);
    a.sh.rotation.set(-.05 + .03 * f, 0, a.side * .16);
    a.el.rotation.set(-.18 - .06 * Math.max(0, f), 0, 0);
  }
}

// what shows at the front of a coat or jacket (a shirt, a tie, a
// waistcoat), as one smooth panel laid over the chest: rows of [y, half
// width] bottom to top in spine space, following the faceted front of
// adultBody()'s chest (its ridge runs down the middle, so each row is two
// quads that fall back a touch either side). Shared with pizza-man.js.
export function chestZ(w, belly){
  const zs = .72 + belly * .5;
  const zc = frontZ([[-.06, .21 + belly * .5], [.12, .235 + belly], [.3, .23 + belly * .5], [.44, .205], [.51, .15], [.55, .08]], w, zs);
  // the lathe's ten facets: from the front ridge to the next edge at 36°,
  // the surface falls back (1 - cos 36°) over sin 36° of the radius
  return (x, y) => zc(y) - .325 * zs * Math.abs(x);
}
export function chestPanel(B, g, m, cz, rows, dz){
  const p = [];
  const at = y => {
    let i = 0;
    while (i < rows.length - 2 && y > rows[i + 1][0]) i++;
    const [y0, h0] = rows[i], [y1, h1] = rows[i + 1];
    return h0 + (h1 - h0) * Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
  };
  const y0 = rows[0][0], y1 = rows[rows.length - 1][0], n = Math.max(1, Math.round((y1 - y0) / .035));
  for (let k = 0; k < n; k++){
    const ya = y0 + (y1 - y0) * k / n, yb = y0 + (y1 - y0) * (k + 1) / n, ha = at(ya), hb = at(yb);
    const P = (x, y) => [x, y, cz(x, y) + dz];
    for (const [xa0, xa1, xb0, xb1] of [[-ha, 0, -hb, 0], [0, ha, 0, hb]]){
      const a0 = P(xa0, ya), a1 = P(xa1, ya), b0 = P(xb0, yb), b1 = P(xb1, yb);
      p.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.computeVertexNormals();
  B.add(g, m, geo);
}

// curls under the cap: lumps round the back of the head and over the ears,
// below the band, leaving the face clear
function curls(B, g, m){
  const dirs = [[0, .2, -1], [.5, .2, -.85], [-.5, .2, -.85], [.85, .15, -.4], [-.85, .15, -.4], [.3, -.15, -.95], [-.3, -.15, -.95], [0, -.3, -.95], [.7, -.25, -.65], [-.7, -.25, -.65], [.95, .05, .05], [-.95, .05, .05]];
  dirs.forEach((d, i) => {
    const v = V(...d).normalize();
    B.add(g, m, lumpG(.034 + .008 * ((i * 5) % 3), .3, 0, i + 7), M4(v.x * .1, .13 + v.y * .09, v.z * .1 - .005));
  });
}

export function createDriver(){
  const rig = makeRig({ ...ADULT, scale: SCALE, shW: ADULT.shW * (.35 + .65 * W), hipW: ADULT.hipW * (.5 + .5 * W) });
  const B = new Builder();
  const m = k => mat('drv-' + k, C[k]);
  const { skirt } = adultBody(B, rig, {
    w: W, hem: .4, belly: BELLY, coat: m('coat'), trou: m('trou'), boot: m('shoe'), hand: m('glove'), skin: m('skin'),
    legR: .088, armR: .07, handR: .06, bootL: .3, bootH: .1, bootW: .14,
  });
  rig.neck.scale.setScalar(1.08);
  // buttoned to the chest: the lapels laid back in a V a shade darker than
  // the coat, a narrow V of white shirt in it and the dark tie down it
  const cz = chestZ(W, BELLY);
  chestPanel(B, rig.spine, m('lapel'), cz, [[.3, 0], [.42, .085], [.53, .11]], .006);
  chestPanel(B, rig.spine, m('shirt'), cz, [[.37, 0], [.47, .05], [.56, .055]], .012);
  chestPanel(B, rig.spine, m('tie'), cz, [[.35, .0], [.38, .02], [.5, .015], [.535, .022], [.555, .018]], .02);
  // the coat's collar turned down round the neck, the shirt collar inside
  B.add(rig.spine, m('coat'), ringG(.105 * W, .03, .53, 10, 4, .85));
  B.add(rig.spine, m('shirt'), ringG(.062, .014, .555, 10, 3, .95));
  // double-breasted: two columns of three dark buttons
  for (const s of [1, -1]) for (const y of [.02, .13, .24]) B.add(rig.spine, m('button'), boxX(s * .085 - .017, s * .085 + .017, y - .017, y + .017, cz(s * .085, y) - .01, cz(s * .085, y) + .012));
  // turn-back cuffs on the sleeves
  for (const a of rig.arms) B.add(a.el, m('coat'), cylG(.078, .078, .06, 7), M4(0, -ADULT.foreL + .09, 0));
  // a seam down the back of the skirt to the vent, a shade darker
  B.add(skirt, m('lapel'), boxX(-.01, .01, .4 - ADULT.hipY, -.05, -.27 * W * .77 - .004, -.2 * W * .77));
  // hair first, then the cap over it
  curls(B, rig.neck, m('hair'));
  // the chauffeur's cap: a flat crown a little wider than the head, a band,
  // the shiny peak out front tipped down, a strap across it and a small
  // button each side
  const cap = m('cap');
  B.add(rig.neck, cap, cylG(.15, .122, .045, 12), M4(0, .265, -.01, -.07, 0, 0, 1, 1, .95));
  B.add(rig.neck, cap, cylG(.118, .113, .05, 12), M4(0, .222, -.004));
  const peak = new THREE.CylinderGeometry(.11, .11, .012, 10, 1, false, -PI / 2, PI);
  B.add(rig.neck, m('peak'), peak, M4(0, .198, .07, .32, 0, 0, 1, 1, .75));
  B.add(rig.neck, m('strap'), boxX(-.085, .085, .208, .222, .108, .121));
  for (const s of [1, -1]) B.add(rig.neck, m('silver'), ball(.009, 5, 3), M4(s * .088, .215, .075));

  rig.root.userData.tris = B.finish();
  rig.root.name = 'limo-driver';

  const R = rig.arms[0].side < 0 ? rig.arms[0] : rig.arms[1];
  const mm = new THREE.Matrix4(), hand = new THREE.Vector3(), tgt = new THREE.Vector3(), pole = new THREE.Vector3();
  function update(st = {}){
    const t = st.t || 0, p = st.props || {};
    const hold = sst(0, 1, clamp01(+(p.hold || 0)));
    rest(rig);
    skirt.rotation.x = 0;
    if (st.walk != null){
      walk(rig, st.walk, .88 * Math.min(1.2, .8 + .25 * (st.speed ?? 1)), .85);
      rig.hips.rotation.z = .045 * Math.sin(st.walk * 2 * PI);
      skirt.rotation.x = -.06 * Math.sin(st.walk * 4 * PI);
    } else idle(rig, t);
    // holding the door: the chest turns a touch towards it
    rig.spine.rotation.y -= .12 * hold;
    ground(rig);
    if (hold > 0){
      // from where the hand is now to the door's edge, the elbow out and down
      frameOf(rig, R.hand, mm);
      hand.setFromMatrixPosition(mm);
      tgt.copy(DOOR_HOLD).divideScalar(SCALE);
      reach(rig, R, hand.lerp(tgt, hold), pole.set(-.7, -.6, -.2).normalize());
    }
  }
  update({ walk: null, t: 0 });
  return { object: rig.root, update, rig };
}

export { createDriver as create };
