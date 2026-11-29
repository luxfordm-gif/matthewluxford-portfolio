// The two burglars, costume and silhouette only (plain heads, no features):
// createTall(): tall and thin, a rust-brown coat worn open, collar up, a
//   mop of curls (~1.95)
// createShort(): short and stocky, a long grey herringbone double-breasted
//   overcoat, a black beanie with feather tufts (~1.62)
//
// update({ walk, speed, t, props }) walk: 0..1 stride phase, or null to
// stand, when they shuffle: weight from foot to foot, a look round, hands
// that won't keep still. props.crouch 0..1 folds them at the hips and knees
// and ducks the head, for climbing down out of the van's cab.
import * as THREE from 'three';
import { Builder, mat, P, M4, makeRig, rest, walk, ground, lumpG, ball, cylG, ringG, boxG, V, ADULT, adultBody, beanie, boxX, openFront } from './common.js';

const PI = Math.PI;

function idle(rig, t, seed, fidget){
  const k = t * .8 + seed;
  const shift = Math.sin(k);
  // weight onto one foot then the other: the hips slide and drop on the
  // free side, the free knee gives
  rig.hips.position.x = .025 * shift;
  rig.hips.rotation.z = -.035 * shift;
  rig.spine.rotation.z = .045 * shift;
  const [L, R] = rig.legs;
  L.thigh.rotation.z = -.035 * shift; R.thigh.rotation.z = -.035 * shift;
  L.knee.rotation.x = .12 * Math.max(0, -shift); R.knee.rotation.x = .12 * Math.max(0, shift);
  L.thigh.rotation.x = -.06 * Math.max(0, -shift); R.thigh.rotation.x = -.06 * Math.max(0, shift);
  // a shuffle now and then: one foot lifts and goes down again
  const tap = Math.max(0, Math.sin(t * 1.9 + seed * 3)) ** 8;
  R.thigh.rotation.x -= .18 * tap; R.knee.rotation.x += .32 * tap;
  for (const l of rig.legs) l.ankle.rotation.x = -(l.thigh.rotation.x + l.knee.rotation.x) * .8;
  rig.neck.rotation.y = .4 * Math.sin(t * .45 + seed) * Math.sin(t * .17 + seed * 2);
  rig.neck.rotation.x = .05 * Math.sin(t * .6 + seed);
  for (const a of rig.arms){
    const f = fidget * Math.sin(t * 1.3 + seed + a.side);
    a.sh.rotation.set(-.08 + .07 * f, 0, a.side * (.1 + .03 * f));
    a.el.rotation.set(-.25 - .15 * Math.max(0, f), 0, 0);
  }
}

// ducking under a door frame: hips and knees fold, the back leans in, the
// head comes up to see where the feet go, a hand out for the door
function crouch(rig, skirt, c){
  for (const l of rig.legs){
    l.thigh.rotation.x -= 1.25 * c;
    l.knee.rotation.x += 1.9 * c;
    l.ankle.rotation.x = -(l.thigh.rotation.x + l.knee.rotation.x) * .9;
  }
  rig.spine.rotation.x += .6 * c;
  rig.neck.rotation.x -= .4 * c;
  skirt.rotation.x -= .75 * c;
  rig.arms[0].sh.rotation.x -= .7 * c;
  rig.arms[1].sh.rotation.x -= .3 * c;
}

function figure(o){
  const rig = makeRig({ ...ADULT, scale: o.scale, shW: ADULT.shW * (.35 + .65 * o.body.w), hipW: ADULT.hipW * (.5 + .5 * o.body.w) });
  const B = new Builder();
  const { skirt } = adultBody(B, rig, o.body);
  o.extra(B, rig);
  const tris = B.finish();
  rig.root.userData.tris = tris;
  rig.root.name = o.name;
  function update(st = {}){
    const t = st.t || 0;
    rest(rig);
    skirt.rotation.x = 0;
    if (st.walk != null){
      walk(rig, st.walk, o.stride * Math.min(1.25, .8 + .25 * (st.speed ?? 1)), o.armSwing);
      rig.hips.rotation.z = o.waddle * Math.sin(st.walk * 2 * PI);
      skirt.rotation.x = -.06 * Math.sin(st.walk * 4 * PI);
    } else idle(rig, t, o.seed, o.fidget);
    rig.spine.rotation.x += o.stoop;
    const c = Math.max(0, Math.min(1, st.props?.crouch || 0));
    if (c > 0) crouch(rig, skirt, c);
    ground(rig);
  }
  update({ walk: null, t: 0 });
  return { object: rig.root, update, rig };
}

// a mop of curls: small lumps round the crown, sides and back of a head at
// neck + .14, leaving the face clear
function curls(B, g, m){
  const dirs = [[0, 1, -.1], [.6, .75, -.1], [-.6, .75, -.1], [.85, .3, -.2], [-.85, .3, -.2], [.4, .55, -.7], [-.4, .55, -.7], [0, .4, -.95], [.7, -.05, -.55], [-.7, -.05, -.55], [0, .9, .4], [.45, .8, .35], [-.45, .8, .35], [0, -.1, -.95]];
  dirs.forEach((d, i) => {
    const v = V(...d).normalize();
    B.add(g, m, lumpG(.065 + .015 * ((i * 7) % 3), .25, 0, i), M4(v.x * .115, .15 + v.y * .11, v.z * .115 - .01));
  });
}

// after the owner's marv-costume reference: tall, thin, a little stooped; a
// rust-brown wool coat to the knee worn open, a tall turned-up collar, big
// flap pockets, turn-back cuffs; green cardigan over a cream collarless
// shirt; green fingerless gloves; charcoal baggy trousers; brown work boots;
// a big mop of curls (a lumpy blob) and a hint of beard shadow
export function createTall(){
  return figure({
    name: 'burglar-tall', scale: 1.08, seed: 1.3, stride: 1.05, armSwing: 1.1, waddle: 0, fidget: 1, stoop: .1,
    body: {
      w: .86, hem: .48, coat: mat('brCoat', P.brCoat), trou: mat('brTrou', P.brTrou), boot: mat('bootBrown', P.bootBrown),
      hand: mat('cardigan', P.cardigan), skin: mat('skin', P.skin), legR: .072, armR: .06, handR: .052, collar: 2.2,
    },
    extra(B, rig){
      const coat = mat('brCoat', P.brCoat);
      // worn open: cardigan, then the shirt at the neck; trousers in the gap
      openFront(B, rig, .86, 0, [[mat('cardigan', P.cardigan), .065, .0, .48, .008], [mat('shirtCream', P.shirtCream), .032, .36, .54, .014]], [mat('brTrou', P.brTrou), .045, .48]);
      // big flap pockets on the skirt, a flap a shade lighter
      for (const s of [1, -1]){
        B.add(rig.skirt, coat, boxG(.15, .16, .025), M4(s * .12, -.2, .158, 0, s * .6, 0));
        B.add(rig.skirt, mat('brCoatLt', P.brCoatLt), boxG(.16, .04, .035), M4(s * .12, -.12, .162, 0, s * .6, 0));
      }
      // turn-back cuffs on the sleeves
      for (const a of rig.arms) B.add(a.el, coat, cylG(.072, .072, .07, 7), M4(0, -ADULT.foreL + .1, 0));
      // a big mop of curls round the crown, the back and over the ears
      curls(B, rig.neck, mat('hair', P.hair));
      // a hint of beard shadow round the jaw
      B.add(rig.neck, mat('stubble', P.stubble), ball(.07, 7, 4), M4(0, .075, .045, 0, 0, 0, 1.05, .55, .75));
    },
  });
}

// after the owner's harry-costume reference: short, stocky, rounded
// shoulders; a long grey herringbone double-breasted overcoat to just below
// the knee with wide lapels and dark buttons, worn open at the chest over a
// brown tweed waistcoat and a beige shirt; a black rolled-brim beanie with a
// white feather tuft out each side; black gloves; dark baggy trousers;
// chunky black lace-up boots. The grey reads lighter than the tall one's
// brown so they separate in the dither.
export function createShort(){
  return figure({
    name: 'burglar-short', scale: .92, seed: 4.1, stride: .85, armSwing: .8, waddle: .05, fidget: .6, stoop: .03,
    body: {
      w: 1.18, hem: .42, belly: .06, coat: mat('twCoat', P.twCoat), trou: mat('brTrou', P.brTrou), boot: mat('bootBlack', P.bootBlack),
      hand: mat('beanie', P.beanie), skin: mat('skin', P.skin), legR: .095, armR: .072, handR: .062, collar: 1,
      bootL: .34, bootH: .14, bootW: .17,
    },
    extra(B, rig){
      const coat = mat('twCoat', P.twCoat), btn = mat('beanie', P.beanie);
      // the open chest: waistcoat in a V, the shirt at the neck
      const zc = openFront(B, rig, 1.18, .06, [
        [mat('tweed', P.tweed), .07, .26, .5, .01], [mat('shirtBeige', P.shirtBeige), .032, .42, .56, .016],
        // wide lapels folded back either side of the V, a shade lighter
        [mat('twLapel', P.twLapel), .035, .28, .52, .018, y => .07 + (y - .28) * .25],
      ]);
      // double-breasted: two columns of dark buttons
      for (const s of [1, -1]) for (const y of [.04, .14, .24]) B.add(rig.spine, btn, boxX(s * .085 - .018, s * .085 + .018, y - .018, y + .018, zc(y) - .01, zc(y) + .012));
      // the beanie with its rolled brim, a white feather tuft out each side
      beanie(B, rig.neck, mat('beanie', P.beanie), .118);
      B.add(rig.neck, mat('beanie', P.beanie), ringG(.118, .026, .128, 10, 4));
      for (const s of [1, -1]) B.add(rig.neck, mat('feather', P.feather), lumpG(.04, .3, 0, s + 3), M4(s * .14, .21, -.01, 0, 0, s * .6, 1.7, .75, .75));
    },
  });
}
