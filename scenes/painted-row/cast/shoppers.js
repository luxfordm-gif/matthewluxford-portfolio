// The Christmas shoppers, after the owner's character sheet ("Christmas
// shoppers" row): costume and silhouette only, plain skin heads with no
// faces; hair, glasses (thin dark rings) and a beard as shapes. No lettering:
// the bags are plain red, green or kraft paper, the red ones with a flat gold
// tree. Each faces +z with its origin on the ground at its centre.
//
// createShopper(i), i = 0..SHOPPERS - 1:
//   0 a young woman: cream bouclé coat, cream bobble hat, wavy brown hair,
//     red gloves, red and green shopping bags in both hands (~1.75)
//   1 a man: charcoal overcoat, navy scarf, dark hair, tan chinos, brown
//     boots, two wrapped boxes (kraft paper, red ribbon) held in both arms
//     and a red bag over his right wrist (~1.78)
//   2 a grandmother: long red coat, cream scarf with red bands, grey curls,
//     glasses, a brown handbag on her right shoulder and shopping bags
//     (~1.63, a little stooped)
//   3 a grandfather: brown tweed coat, flat cap, glasses, white beard, red
//     scarf, grey trousers, a wrapped present held in both hands (~1.66,
//     stooped)
//   4 a young woman: charcoal coat, cream bobble hat, long brown hair, a holly
//     wreath with a red bow in her right hand, a kraft bag in her left (~1.75)
//
// update({ walk, speed, t, props })
//   walk: 0..1 stride phase (or a distance's worth of them), or null to stand
//   (breathing, a slow look about; with a fixed t it holds still)
//   speed: ~1 for a stroll, scales the stride a little
//   props.bags: 0..1, shows the hand-held bags (default 1); props.carry: 0..1,
//   shows what's held in the arms (boxes, the present, the wreath; default 1)
// Arms holding things stay on them while walking (two-bone IK to points on
// the chest, so they ride the torso's twist and bob); bags hang from pivots
// at the hands that stay upright and lag the arm's swing.
import * as THREE from 'three';
import { Builder, mat, M4, makeRig, rest, walk, ground, reach, frameOf, ball, cylG, ringG, boxX, rodG, lumpG, V, ADULT, adultBody, beanie, scarf, frontZ } from '../../lights-on/cast/common.js';

const PI = Math.PI;
export const SHOPPERS = 5;

// the palette (linear)
const C = {
  skin: [.55, .37, .28],
  red: [.5, .03, .03],
  bagGreen: [.03, .15, .055],
  kraft: [.42, .26, .12],
  gold: [.62, .42, .1],
  cream: [.78, .72, .58],
  boucle: [.7, .62, .47],
  boucleDk: [.5, .43, .31],
  brownHair: [.15, .075, .035],
  darkHair: [.035, .028, .024],
  greyHair: [.48, .47, .46],
  beard: [.76, .75, .73],
  boot: [.19, .085, .035],
  leggings: [.035, .032, .036],
  charcoal: [.07, .07, .078],
  charcoalDk: [.035, .035, .04],
  navy: [.025, .035, .1],
  chinos: [.4, .27, .14],
  glove: [.025, .025, .028],
  redCoat: [.36, .02, .025],
  redCoatDk: [.2, .01, .014],
  tights: [.05, .035, .035],
  handbag: [.2, .1, .04],
  tweed: [.21, .125, .06],
  tweedLt: [.29, .19, .1],
  cap: [.12, .075, .04],
  greyTrou: [.17, .17, .17],
  scarfRed: [.38, .035, .035],
  gloveGreen: [.045, .09, .035],
  wreath: [.025, .085, .03],
  wreathLt: [.06, .15, .05],
  jeans: [.04, .05, .085],
  dark: [.02, .018, .016],
};
const m = (k, o) => mat('shp' + k[0].toUpperCase() + k.slice(1), C[k], o);

// compose: T then a local M4
const at = (T, ...a) => T.clone().multiply(M4(...a));

// ---------------------------------------------------------------- props
// a paper shopping bag hanging from a hand (pivot origin at the grip): the
// rope handles loop up to the hand, the broad faces to the sides (x), the
// width along z so it clears the legs. motif: a flat gold tree on each face
function paperBag(B, g, T, mt, o = {}){
  const w = o.w || .24, h = o.h || .27, d = o.d || .1, R = w * .2, top = R + .012;
  B.add(g, mt, boxX(-d / 2, d / 2, -top - h, -top, -w / 2, w / 2), T);
  // a folded-over rim a shade proud
  B.add(g, mt, boxX(-d / 2 - .004, d / 2 + .004, -top - .025, -top, -w / 2 - .004, w / 2 + .004), T);
  for (const s of [1, -1]){
    const hd = new THREE.TorusGeometry(R, .007, 3, 6, PI);
    hd.rotateY(PI / 2); hd.translate(s * d * .28, -top, 0);
    B.add(g, o.handle || mt, hd, T);
  }
  if (o.motif) for (const s of [1, -1]){
    const tr = cylG(0, .055, .1, 3);
    tr.rotateY(PI / 2); tr.scale(.06, 1, 1); tr.translate(s * (d / 2 + .004), -top - h * .48, 0);
    B.add(g, o.motif, tr, T);
  }
}
// a wrapped box centred on the origin: paper, a ribbon both ways round, a
// bow on top
function gift(B, g, T, w, h, d, paper, ribbon){
  B.add(g, paper, boxX(-w / 2, w / 2, -h / 2, h / 2, -d / 2, d / 2), T);
  const e = .005, r = .014;
  B.add(g, ribbon, boxX(-w / 2 - e, w / 2 + e, -h / 2 - e, h / 2 + e, -r, r), T);
  B.add(g, ribbon, boxX(-r, r, -h / 2 - e, h / 2 + e, -d / 2 - e, d / 2 + e), T);
  const b = Math.min(w, d) * .14;
  for (const s of [1, -1]) B.add(g, ribbon, ball(b, 6, 4), at(T, s * b * .9, h / 2 + b * .45, 0, 0, 0, s * .55, 1.1, .6, .55));
  B.add(g, ribbon, ball(b * .45, 5, 3), at(T, 0, h / 2 + b * .3, 0));
}
// a holly wreath facing +z, centred on the origin: a ring of greenery with
// leafy lumps, berries, a red bow at the bottom with its tails
function wreath(B, g, T){
  const R = .15;
  B.add(g, m('wreath'), new THREE.TorusGeometry(R, .048, 5, 12), T);
  for (let i = 0; i < 9; i++){
    const a = i / 9 * 2 * PI + .3;
    B.add(g, m('wreathLt'), lumpG(.042, .35, 0, i + 2), at(T, R * Math.cos(a), R * Math.sin(a), .022, 0, 0, a, 1.3, .8, .55));
  }
  for (const a of [.9, 2.3, 3.6, 5.4]) for (let k = 0; k < 3; k++){
    const aa = a + (k - 1) * .09, rr = R + (k === 1 ? .03 : -.005);
    B.add(g, m('red'), ball(.017, 4, 3), at(T, rr * Math.cos(aa), rr * Math.sin(aa), .05));
  }
  // the bow at the bottom: two loops, a knot, two tails
  for (const s of [1, -1]){
    B.add(g, m('red'), ball(.045, 6, 4), at(T, s * .045, -R + .005, .05, 0, 0, s * .45, 1.15, .65, .45));
    B.add(g, m('red'), rodG(V(s * .01, -R - .01, .05), V(s * .05, -R - .1, .045), .013, 4), T);
  }
  B.add(g, m('red'), ball(.02, 5, 3), at(T, 0, -R + .005, .055));
}

// ---------------------------------------------------------------- hair, hats
// heads sit at neck + (0, .14, .01), ~.1 round
function bobbleHat(B, g, mt){
  beanie(B, g, mt, .116);
  B.add(g, mt, ball(.058, 7, 5), M4(0, .305, -.012));
}
// long wavy hair below a hat: locks at the sides, a mass down the back to
// `len` below the hat's band, wavy ends, a lock forward over each shoulder
function longHair(B, g, mt, len, seed){
  for (const s of [1, -1]){
    B.add(g, mt, lumpG(.06, .22, 0, seed + s), M4(s * .088, .1, -.02, 0, 0, 0, .75, 1.3, 1));
    B.add(g, mt, rodG(V(s * .09, .1, .01), V(s * .12, .12 - len * .72, .035), .036, 5));
    B.add(g, mt, lumpG(.042, .3, 0, seed + 3 + s), M4(s * .118, .12 - len * .74, .04, 0, 0, 0, 1, 1.1, .8));
  }
  B.add(g, mt, lumpG(.12, .16, 1, seed), M4(0, .13 - len / 2, -.065, 0, 0, 0, 1.05, len / .24 + .1, .55));
  for (const x of [-.07, 0, .07]) B.add(g, mt, lumpG(.05, .3, 0, seed + 5 + x * 10), M4(x, .13 - len + .02, -.07, 0, 0, 0, 1, 1, .75));
}
// short dark hair: a cap swept back off the brow, close at the sides
function shortHair(B, g, mt){
  B.add(g, mt, ball(.112, 9, 5, 0, PI * 2, 0, PI * .55), M4(0, .14, -.006, -.38, 0, 0, 1.02, 1.06, 1.06));
  B.add(g, mt, ball(.1, 8, 5), M4(0, .12, -.045, 0, 0, 0, 1.03, .95, .92));
}
// glasses: two thin dark rings, a bridge, the arms back to the ears
function glasses(B, g){
  const k = m('dark');
  for (const s of [1, -1]){
    B.add(g, k, new THREE.TorusGeometry(.027, .0055, 3, 8), M4(s * .039, .152, .113, 0, s * .2, 0));
    B.add(g, k, boxX(s * .094 - .004, s * .094 + .004, .148, .156, .005, .1));
  }
  B.add(g, k, boxX(-.013, .013, .153, .158, .114, .119));
}
// grey curls round a head, the face left clear
function curls(B, g, mt){
  const dirs = [[0, 1, -.1], [.6, .8, 0], [-.6, .8, 0], [.3, .9, .4], [-.3, .9, .4], [.9, .35, -.1], [-.9, .35, -.1], [.5, .5, -.7], [-.5, .5, -.7], [0, .5, -.95], [.75, -.05, -.45], [-.75, -.05, -.45], [0, -.05, -.95]];
  dirs.forEach((d, i) => {
    const v = V(...d).normalize();
    B.add(g, mt, lumpG(.058 + .012 * ((i * 5) % 3), .25, 0, i + 7), M4(v.x * .108, .15 + v.y * .108, v.z * .108));
  });
}
// a tweed flat cap: a flat crown pulled forward, a short peak
function flatCap(B, g, mt){
  B.add(g, mt, ball(.122, 10, 4, 0, PI * 2, 0, PI / 2), M4(0, .2, .012, .08, 0, 0, 1, .42, 1.12));
  B.add(g, mt, cylG(.11, .114, .035, 10), M4(0, .2, .01, .08, 0, 0, 1, 1, 1.08));
  const peak = new THREE.CylinderGeometry(.09, .092, .014, 10, 1, false, -PI / 2, PI);
  B.add(g, mt, peak, M4(0, .197, .085, .2, 0, 0, 1.05, 1, .6));
}

// ---------------------------------------------------------------- the cast
// the coat's centre front (a closed coat, as adultBody builds it), for
// buttons: z at height y up the spine
const coatFront = (w, belly = 0) => frontZ([[-.06, .21 + belly * .5], [.12, .235 + belly], [.3, .23 + belly * .5], [.44, .205], [.51, .15], [.55, .08]], w, .72 + belly * .5);
function buttons(B, rig, mt, w, belly, ys, xs = [0]){
  const zc = coatFront(w, belly);
  for (const x of xs) for (const y of ys) B.add(rig.spine, mt, boxX(x - .016, x + .016, y - .016, y + .016, zc(y) - .01, zc(y) + .012));
}
// a tall boot shaft over the trousers to mid-calf
function bootShafts(B, rig, mt, r = .075, h = .24){
  for (const l of rig.legs) B.add(l.knee, mt, cylG(r * 1.12, r * 1.2, h, 7), M4(0, -ADULT.shinL + h / 2 - .01, .004));
}

const KINDS = [
  // 0: cream bouclé coat, bags in both hands
  {
    name: 'shopper-cream', scale: .95, shW: .9, hipW: .92, seed: .4, stride: .95, stoop: 0,
    body: { w: .9, hem: .52, coat: 'boucle', edge: 'boucleDk', trou: 'leggings', boot: 'boot', hand: 'red', legR: .066, armR: .057, handR: .05, collar: 1.5, bootL: .27, bootW: .125 },
    build(B, rig){
      bobbleHat(B, rig.neck, m('cream'));
      longHair(B, rig.neck, m('brownHair'), .3, 2);
      bootShafts(B, rig, m('boot'), .066);
      buttons(B, rig, m('boucleDk'), .9, 0, [.06, .18, .3], [.05]);
      // a tie belt round the waist
      B.add(rig.spine, m('boucle'), ringG(.205 * .9, .018, .02, 10, 3, .72 / .9 * .9 + .1));
    },
    bags: [
      [{ c: 'red', motif: 1, z: .05, ry: .3 }, { c: 'bagGreen', z: -.06, ry: -.2, h: .25, w: .2 }],
      [{ c: 'red', motif: 1, ry: -.35 }],
    ],
  },
  // 1: charcoal overcoat, navy scarf, two boxes in his arms
  {
    name: 'shopper-boxes', scale: 1, seed: 1.9, stride: 1, stoop: 0,
    body: { w: 1, hem: .46, coat: 'charcoal', edge: 'charcoalDk', trou: 'chinos', boot: 'boot', hand: 'glove', legR: .075, armR: .062, collar: 1.3 },
    build(B, rig){
      shortHair(B, rig.neck, m('darkHair'));
      scarf(B, rig.spine, m('navy'), 1, ADULT.hipY, [[.05, .03, 1.15], [-.03, -.03, 1.22]]);
      buttons(B, rig, m('charcoalDk'), 1, 0, [.05, .17], [.07, -.07]);
      // the stack: a big box below, a smaller one on it, turned a little
      const T1 = M4(0, .19, .33, 0, .08, 0), T2 = M4(.012, .335, .31, 0, -.18, 0);
      gift(B, rig.spine, T1, .3, .16, .24, m('kraft'), m('red'));
      gift(B, rig.spine, T2, .22, .13, .18, m('kraft'), m('red'));
    },
    holds: [{ arm: 0, at: [.175, .15, .33], pole: [1, -.4, -.7] }, { arm: 1, at: [-.175, .15, .33], pole: [-1, -.4, -.7] }],
    bags: [null, [{ c: 'red', motif: 1, h: .24, w: .21 }]],
  },
  // 2: the grandmother, long red coat, handbag, bags
  {
    name: 'shopper-gran', scale: .92, seed: 3.1, stride: .8, stoop: .12,
    body: { w: 1, hem: .3, belly: .03, coat: 'redCoat', edge: 'redCoatDk', trou: 'tights', boot: 'boot', hand: 'glove', legR: .068, armR: .062, collar: 1.2, bootL: .27, bootW: .13 },
    build(B, rig){
      curls(B, rig.neck, m('greyHair'));
      glasses(B, rig.neck);
      const sc = m('cream');
      scarf(B, rig.spine, sc, 1, ADULT.hipY, [[.06, .02, 1.08], [-.03, -.03, 1.15]]);
      // red bands across the scarf's ends, its pattern
      for (const [x, dx, y] of [[.06, .02, 1.08], [-.03, -.03, 1.15]]){
        const a = V(x, ADULT.neckY - ADULT.hipY - .02, .1), b = V(x + dx, y - ADULT.hipY, .19);
        for (const f of [.55, .85]) B.add(rig.spine, m('red'), rodG(a.clone().lerp(b, f - .04), a.clone().lerp(b, f + .04), .039, 5));
      }
      buttons(B, rig, m('redCoatDk'), 1, .03, [.04, .15, .26]);
      bootShafts(B, rig, m('boot'), .068, .18);
      // the handbag on her right shoulder, at the hip
      const hb = m('handbag');
      B.add(rig.spine, hb, boxX(-.3, -.235, -.08, .09, -.02, .2));
      B.add(rig.spine, hb, boxX(-.305, -.23, .05, .1, -.025, .205));
      B.add(rig.spine, hb, rodG(V(-.27, .09, .02), V(-.17, .5, -.01), .009, 4));
      B.add(rig.spine, hb, rodG(V(-.27, .09, .17), V(-.17, .5, .03), .009, 4));
      B.add(rig.spine, m('gold'), boxX(-.307, -.3, .0, .04, .07, .1));
    },
    bags: [
      [{ c: 'red', motif: 1, ry: .3, h: .25, w: .22 }],
      [{ c: 'kraft', z: .05, ry: -.3, h: .24, w: .2 }, { c: 'bagGreen', z: -.05, ry: -.1, h: .22, w: .2 }],
    ],
  },
  // 3: the grandfather, tweed coat, flat cap, a present in both hands
  {
    name: 'shopper-grandad', scale: .95, seed: 5.3, stride: .8, stoop: .14,
    body: { w: 1.05, hem: .48, belly: .05, coat: 'tweed', edge: 'tweedLt', trou: 'greyTrou', boot: 'boot', hand: 'gloveGreen', legR: .08, armR: .065, collar: 1 },
    build(B, rig){
      flatCap(B, rig.neck, m('cap'));
      // grey hair below the cap at the sides and back
      for (const [x, z] of [[.092, -.02], [-.092, -.02], [.06, -.075], [-.06, -.075], [0, -.095]]) B.add(rig.neck, m('greyHair'), lumpG(.042, .25, 0, x * 30 + z * 10), M4(x, .135, z, 0, 0, 0, .8, 1, .8));
      glasses(B, rig.neck);
      // a trimmed white beard round the jaw, a moustache
      B.add(rig.neck, m('beard'), ball(.085, 8, 5), M4(0, .08, .048, 0, 0, 0, 1.08, .78, .82));
      B.add(rig.neck, m('beard'), ball(.03, 6, 3), M4(0, .115, .102, 0, 0, 0, 1.6, .55, .6));
      scarf(B, rig.spine, m('scarfRed'), 1.05, ADULT.hipY, [[.05, .02, 1.2]]);
      buttons(B, rig, m('dark'), 1.05, .05, [.05, .16, .27]);
      // flap pockets, a shade lighter
      for (const s of [1, -1]) B.add(rig.skirt, m('tweedLt'), boxX(-.065, .065, -.13, -.1, -.012, .012), M4(s * .15, 0, .18, 0, s * .55, 0));
      gift(B, rig.spine, M4(0, .1, .31, 0, .05, 0), .26, .16, .2, m('kraft'), m('red'));
    },
    holds: [{ arm: 0, at: [.15, .07, .31], pole: [1, -.4, -.6] }, { arm: 1, at: [-.15, .07, .31], pole: [-1, -.4, -.6] }],
  },
  // 4: charcoal coat, the wreath in her right hand, a kraft bag in her left
  {
    name: 'shopper-wreath', scale: .95, shW: .9, hipW: .92, seed: 7.7, stride: .95, stoop: 0,
    body: { w: .9, hem: .4, coat: 'charcoal', edge: 'charcoalDk', trou: 'jeans', boot: 'boot', hand: 'skin', legR: .066, armR: .057, handR: .05, collar: 1.4, bootL: .27, bootW: .125 },
    build(B, rig){
      bobbleHat(B, rig.neck, m('cream'));
      longHair(B, rig.neck, m('brownHair'), .4, 5);
      scarf(B, rig.spine, m('cream'), .9, ADULT.hipY, [[.05, .02, 1.1], [-.03, -.02, 1.17]]);
      bootShafts(B, rig, m('boot'), .066);
      buttons(B, rig, m('charcoalDk'), .9, 0, [.04, .15, .26], [.045]);
      wreath(B, rig.spine, M4(-.12, .02, .3, 0, -.2, 0));
    },
    holds: [{ arm: 1, at: [-.235, .13, .28], pole: [-1, -.5, -.4] }],
    bags: [[{ c: 'kraft', ry: .25, h: .3, w: .26, d: .11 }], null],
  },
];

export function createShopper(i = 0){
  const k = KINDS[((i % SHOPPERS) + SHOPPERS) % SHOPPERS];
  const rig = makeRig({ ...ADULT, scale: k.scale, shW: ADULT.shW * (k.shW || 1), hipW: ADULT.hipW * (k.hipW || 1) });
  const B = new Builder();
  const o = k.body;
  const { skirt } = adultBody(B, rig, {
    ...o, coat: m(o.coat), edge: o.edge && m(o.edge), trou: m(o.trou), boot: m(o.boot), hand: m(o.hand), skin: mat('skin', C.skin),
  });
  k.build(B, rig);

  // what's held in the arms: a group on the chest the hands reach to
  const carried = rig.spine.children.slice();
  const holds = (k.holds || []).map(h => ({ arm: rig.arms[h.arm], at: V(...h.at), pole: V(...h.pole) }));

  // the bags, on a pivot at each hand that stays upright
  const pivots = [];
  (k.bags || []).forEach((list, ai) => {
    if (!list) return;
    const a = rig.arms[ai];
    const pv = new THREE.Group();
    pv.position.set(0, -.04, 0);
    a.hand.add(pv);
    for (const b of list) paperBag(B, pv, M4(b.x || 0, 0, b.z || 0, 0, b.ry || 0, 0), m(b.c), { w: b.w, h: b.h, d: b.d, motif: b.motif && m('gold'), handle: b.c === 'kraft' ? m('kraft') : undefined });
    pivots.push({ pv, a });
  });
  // the held things are built on the spine; keep the meshes the builder adds
  // for them apart so props.carry can hide them
  const tris = B.finish();
  const carryMeshes = [];
  rig.root.userData.tris = tris;
  rig.root.name = k.name;
  void carried;
  // anything held (gifts, the wreath) is on the spine in a material only it
  // uses: kraft, red ribbon, wreath greens. Find them by material
  const carryMats = new Set(holds.length ? (k.name === 'shopper-wreath' ? [m('wreath'), m('wreathLt'), m('red')] : [m('kraft'), m('red')]) : []);
  for (const c of rig.spine.children) if (c.isMesh && carryMats.has(c.material)) carryMeshes.push(c);

  const mm = new THREE.Matrix4(), tgt = new THREE.Vector3(), pole = new THREE.Vector3();
  const qInv = new THREE.Quaternion(), pp = new THREE.Vector3(), ss = new THREE.Vector3(), qs = new THREE.Quaternion(), eu = new THREE.Euler();
  function update(st = {}){
    const t = st.t || 0, p = st.props || {};
    const bag = Math.max(0, Math.min(1, p.bags ?? 1)), carry = Math.max(0, Math.min(1, p.carry ?? 1));
    rest(rig);
    skirt.rotation.x = 0;
    if (st.walk != null){
      const amp = k.stride * Math.min(1.15, .8 + .2 * (st.speed ?? 1));
      walk(rig, st.walk, amp, 1 - .4 * bag * (pivots.length ? 1 : 0));
      skirt.rotation.x = -.06 * Math.sin(st.walk * 4 * PI);
      for (const { a } of pivots) a.sh.rotation.z += a.side * .17 * bag;
    } else {
      // standing: breathing, a slow look about
      rig.spine.rotation.x = .015 * Math.sin(t * 1.7 + k.seed);
      rig.neck.rotation.y = .22 * Math.sin(t * .37 + k.seed) * Math.sin(t * .23 + k.seed * 2);
      for (const a of rig.arms){ a.sh.rotation.z = a.side * .08; a.el.rotation.x = -.12; }
      for (const { a } of pivots) a.sh.rotation.z += a.side * .12 * bag;
    }
    rig.spine.rotation.x += k.stoop;
    rig.neck.rotation.x -= k.stoop * .8;
    ground(rig);
    // hands on what they're holding
    if (carry > 0 && holds.length){
      frameOf(rig, rig.spine, mm);
      for (const h of holds){
        tgt.copy(h.at).applyMatrix4(mm);
        // with nothing to hold, back down by the side
        if (carry < 1){ frameOf(rig, h.arm.hand, new THREE.Matrix4()); }
        reach(rig, h.arm, tgt, pole.copy(h.pole));
      }
    }
    for (const c of carryMeshes) c.visible = carry > .01;
    // the bags hang upright from the hands and lag the swing
    pivots.forEach(({ pv, a }) => {
      pv.visible = bag > .01;
      if (!pv.visible) return;
      frameOf(rig, a.hand, mm).decompose(pp, qInv, ss);
      qInv.invert();
      const ph = st.walk != null ? st.walk * 2 * PI + (a.side > 0 ? PI : 0) : t;
      const swing = st.walk != null ? .2 * Math.sin(ph - .9) : .03 * Math.sin(t * 1.3 + a.side);
      pv.quaternion.copy(qInv).multiply(qs.setFromEuler(eu.set(swing, 0, a.side * .05)));
      pv.scale.setScalar(.6 + .4 * bag);
    });
  }
  update({ walk: null, t: 0 });
  return { object: rig.root, update, rig };
}
