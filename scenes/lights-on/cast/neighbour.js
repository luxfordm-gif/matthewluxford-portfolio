// The neighbour, after the owner's references (sheet, shovel, boots, night):
// tall, thin, older, stooped with rounded shoulders; a long dark charcoal
// wool overcoat to below the knee, open over a dark jumper, a grey scarf at
// the neck; dark trousers tucked into tall black galoshes buckled up the
// front; grey swept-back hair and a full white beard as plain pale shapes
// (no features). His shovel: a big, broad, ribbed aluminium blade, nearly
// square and slightly scooped, on a long wooden handle. The beard, blade and
// bin are kept pale so they read through the dither when the coat goes black
// at night. ~1.85 tall.
//
// update({ walk, speed, t, props: { shovel } })
//   walk: 0..1 stride phase, or null
//   props.shovel: 0..1 phase of one stroke (bend, push, lift, toss to his
//   right, back), used while standing; null: he stands holding the shovel
//   diagonally across his body, blade up by his right shoulder
// createBin(): his galvanised dustbin with its lid on (and snow on the lid).
import * as THREE from 'three';
import { Builder, mat, P, M4, makeRig, rest, walk, ground, reach, frameOf, lathe, ball, cylG, ringG, boxX, boxG, rodG, tubeG, lumpG, V, ADULT, adultBody, scarf, openFront, sst, lerp } from './common.js';

const PI = Math.PI;
const SHOVEL_L = 1.3; // blade centre to the end of the handle

// one stroke: blade centre B, where the handle points (Hk), stoop, crouch,
// a twist of the shoulders, a roll of the blade about the shaft, and the snow
// carried on the blade
const KEYS = [
  { c: 0, B: [.06, .13, .95], H: [-.1, 1, 0], lean: .32, crouch: .18, twist: 0, roll: 0, load: 0 },
  { c: .38, B: [.06, .13, 1.3], H: [-.1, .92, .3], lean: .5, crouch: .28, twist: 0, roll: 0, load: 1 },
  { c: .52, B: [0, .5, 1], H: [-.1, 1.15, .14], lean: .26, crouch: .1, twist: -.05, roll: 0, load: 1 },
  { c: .63, B: [-.6, .78, .75], H: [-.15, 1.16, .06], lean: .2, crouch: .06, twist: -.4, roll: .1, load: 1 },
  { c: .72, B: [-.86, .62, .52], H: [-.2, 1.08, .06], lean: .22, crouch: .1, twist: -.5, roll: 1.8, load: 0 },
  { c: .86, B: [-.3, .22, .85], H: [-.12, 1, .02], lean: .28, crouch: .15, twist: -.15, roll: .4, load: 0 },
  { c: 1, B: [.06, .13, .95], H: [-.1, 1, 0], lean: .32, crouch: .18, twist: 0, roll: 0, load: 0 },
];
function stroke(c){
  c = ((c % 1) + 1) % 1;
  let i = 0;
  while (i < KEYS.length - 2 && c > KEYS[i + 1].c) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const u = sst(0, 1, (c - a.c) / (b.c - a.c));
  const o = {};
  for (const k of ['lean', 'crouch', 'twist', 'roll']) o[k] = lerp(a[k], b[k], u);
  o.B = V(...a.B).lerp(V(...b.B), u);
  o.H = V(...a.H).lerp(V(...b.H), u);
  o.load = c < .2 ? sst(.1, .3, c) : c < .66 ? 1 : 0;
  return o;
}

function buildShovel(B){
  const g = new THREE.Group();
  const wood = mat('shaft', P.shaft), steel = mat('steel', P.steel), alu = mat('blade', P.blade), rib = mat('bladeRib', P.bladeRib);
  // origin at the blade's centre, the long straight wooden handle up +y
  B.add(g, wood, tubeG(V(0, .2, 0), V(0, SHOVEL_L, 0), .024, 6));
  B.add(g, steel, tubeG(V(0, .16, 0), V(0, .36, 0), .032, 6));
  // the blade: broad and nearly square, tipped back from the handle, the
  // middle flat and the sides bent forward into a shallow scoop, a lip on
  // three sides, ribs pressed down its length
  const blade = new THREE.Group();
  blade.rotation.x = -.45;
  g.add(blade);
  B.add(blade, alu, boxX(-.15, .15, -.26, .24, -.01, .01));
  for (const s of [1, -1]){
    B.add(blade, alu, boxG(.13, .5, .02), M4(s * .21, -.01, .02, 0, s * -.32, 0));
    B.add(blade, alu, boxG(.02, .46, .08), M4(s * .28, -.01, .07, 0, s * -.32, 0));
  }
  B.add(blade, alu, boxX(-.27, .27, .2, .24, -.01, .08));
  for (const x of [-.1, 0, .1]) B.add(blade, rib, boxX(x - .014, x + .014, -.22, .18, .008, .025));
  // the snow it carries
  const lump = new THREE.Group();
  lump.position.set(0, -.02, .08);
  blade.add(lump);
  B.add(lump, mat('snowLump', P.snow), lumpG(.16, .2, 0, 3), M4(0, 0, 0, 0, 0, 0, 1.3, .9, .55));
  return { g, lump, blade };
}

export function createNeighbour(){
  const rig = makeRig({ ...ADULT, scale: 1.04, shW: ADULT.shW * .95 });
  const { root, sc, spine, neck, arms } = rig;
  const B = new Builder();
  const coat = mat('nbCoat', P.nbCoat);
  const { skirt } = adultBody(B, rig, {
    w: .92, hem: .38, coat, trou: mat('nbTrou', P.nbTrou), boot: mat('bootBlack', P.bootBlack), hand: mat('skin', P.skin), skin: mat('skin', P.skin),
    legR: .07, armR: .062, handR: .052, collar: 1.4, bootL: .33, bootH: .14, bootW: .17,
  });
  // open over a dark jumper; trousers showing in the gap below
  openFront(B, rig, .92, 0, [[mat('nbJumper', P.nbJumper), .075, .0, .5, .01]], [mat('nbTrou', P.nbTrou), .05, .38]);
  // rounded shoulders: the upper back hunched over
  B.add(spine, coat, ball(.17, 6, 4), M4(0, .4, -.05, 0, 0, 0, 1.15, .8, .85));
  // pocket flaps catch a little light on the charcoal
  for (const s of [1, -1]) B.add(skirt, mat('nbTrou', P.nbTrou), boxG(.13, .03, .025), M4(s * .15, -.11, .158, 0, s * .6, 0));
  // tall galoshes: a shaft to mid-shin over the trousers, buckles up the front
  for (const l of rig.legs){
    B.add(l.knee, mat('bootBlack', P.bootBlack), cylG(.088, .1, .3, 7), M4(0, -ADULT.shinL + .15, .005));
    for (let i = 0; i < 4; i++) B.add(l.knee, mat('buckle', P.buckle), boxG(.06, .018, .02), M4(.02 * l.side, -ADULT.shinL + .06 + i * .065, .095));
  }
  scarf(B, spine, mat('nbScarf', P.nbScarf), .92, ADULT.hipY, [[.05, .02, 1.25]]);
  // grey hair swept back off the brow, round the back of the head
  const hairM = mat('nbHair', P.nbHair);
  B.add(neck, hairM, ball(.118, 9, 5, 0, PI * 2, 0, PI / 2), M4(0, .15, -.008, -.12, 0, 0, 1, .78, 1.08));
  B.add(neck, hairM, ball(.1, 8, 5), M4(0, .12, -.05, 0, 0, 0, 1.08, .9, .9));
  // a full white beard: a soft pale block from the cheeks down past the chin
  B.add(neck, mat('beard', P.beard), ball(.09, 8, 6), M4(0, .055, .055, 0, 0, 0, 1.05, 1.15, .8));
  const shovel = buildShovel(B);
  sc.add(shovel.g);
  const tris = B.finish();
  root.userData.tris = tris;
  root.name = 'neighbour';

  // the toss: a lump of snow that flies off the blade to his right and breaks up
  const flying = new THREE.Mesh(lumpG(.13, .25, 0, 7), mat('snowLump', P.snow));
  flying.castShadow = true;
  sc.add(flying);
  root.userData.tris += flying.geometry.attributes.position.count / 3;

  const up = V(0, 1, 0), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), dir = new THREE.Vector3();
  const mm = new THREE.Matrix4(), hp = new THREE.Vector3(), poleL = V(.7, -.35, -.6), poleR = V(-.7, -.35, -.6);
  function placeShovel(Bp, Hp, roll){
    dir.subVectors(Hp, Bp).normalize();
    shovel.g.position.copy(Bp);
    q.setFromUnitVectors(up, dir);
    qr.setFromAxisAngle(up, roll);
    shovel.g.quaternion.copy(q).multiply(qr);
  }
  function update(st = {}){
    const t = st.t || 0, props = st.props || {};
    rest(rig);
    spine.rotation.x = .2;
    flying.visible = false;
    shovel.lump.visible = false;
    if (st.walk != null){
      // walking, the shovel carried in his right hand by the middle of the
      // shaft, blade forward and low
      walk(rig, st.walk, .8 * Math.min(1.2, st.speed ?? 1), .9);
      spine.rotation.x += .1;
      rig.neck.rotation.x = -.15;
      skirt.rotation.x = -.05 * Math.sin(st.walk * 4 * PI);
      ground(rig);
      const r = arms[1];
      r.sh.rotation.set(-.15 + .12 * Math.sin(st.walk * 2 * PI), 0, -.12);
      r.el.rotation.set(-.35, 0, 0);
      frameOf(rig, r.hand, mm);
      hp.set(0, -.05, 0).applyMatrix4(mm);
      dir.set(.12, .9, -.55).normalize();
      const Bp = hp.clone().addScaledVector(dir, -SHOVEL_L * .45);
      placeShovel(Bp, Bp.clone().addScaledVector(dir, SHOVEL_L), 0);
      return;
    }
    if (props.shovel == null){
      // standing with the shovel held diagonally across his body, blade up
      // by his right shoulder, the handle down past his left hip
      const sway = Math.sin(t * .9);
      spine.rotation.x = .2 + .01 * sway;
      rig.neck.rotation.x = -.12;
      rig.neck.rotation.y = .2 * Math.sin(t * .31);
      ground(rig);
      const Bp = V(-.3, 1.5 + .01 * sway, .32);
      const E = Bp.clone().add(V(.55, -.8, -.02).normalize().multiplyScalar(SHOVEL_L));
      placeShovel(Bp, E, -.35);
      const d = E.clone().sub(Bp).normalize();
      reach(rig, arms[1], Bp.clone().addScaledVector(d, .42), poleR);
      reach(rig, arms[0], Bp.clone().addScaledVector(d, .86), poleL);
      return;
    }
    // shovelling
    const s = stroke(props.shovel);
    spine.rotation.x = .1 + s.lean;
    spine.rotation.y = s.twist;
    rig.hips.rotation.y = s.twist * .35;
    // stance: left foot forward, right back, both knees giving with the crouch
    const [L, R] = rig.legs;
    L.thigh.rotation.x = -.28 - s.crouch * .9; L.knee.rotation.x = .1 + s.crouch * 1.5;
    R.thigh.rotation.x = .2 - s.crouch * .6; R.knee.rotation.x = .15 + s.crouch * 1.2;
    for (const l of rig.legs) l.ankle.rotation.x = -(l.thigh.rotation.x + l.knee.rotation.x);
    L.thigh.rotation.z = .05; R.thigh.rotation.z = -.06;
    ground(rig);
    const H = s.B.clone().add(s.H.clone().sub(s.B).normalize().multiplyScalar(SHOVEL_L));
    placeShovel(s.B, H, s.roll);
    reach(rig, arms[1], H, poleR);
    reach(rig, arms[0], s.B.clone().lerp(H, .52), poleL);
    shovel.lump.visible = s.load > .02;
    shovel.lump.scale.setScalar(.3 + .7 * s.load);
    // the lump in flight after the toss
    const c = ((props.shovel % 1) + 1) % 1;
    if (c > .66 && c < .86){
      const f = (c - .66) / .2;
      flying.visible = true;
      flying.position.set(-.9 - 1.1 * f, .75 + 1.6 * f - 2.4 * f * f, .55 + .25 * f);
      flying.scale.set(1 + f, Math.max(.05, 1 - f * 1.1), 1 + f * .6);
      flying.rotation.set(f * 3, f * 2, 0);
    }
  }
  update({ walk: null, t: 0, props: {} });
  return { object: root, update, rig };
}

export function createBin(){
  const root = new THREE.Group();
  root.name = 'bin';
  const B = new Builder();
  const metal = mat('binMetal', P.binMetal), lid = mat('binLid', P.binLid), dark = mat('carBlack', [.02, .02, .02]);
  // ribbed sides: a lathe that steps in and out
  const prof = [[0, 0], [.255, 0], [.265, .03]];
  for (let i = 0; i < 4; i++){ const y = .1 + i * .17; prof.push([.268 + i * .006, y - .03], [.285 + i * .006, y], [.268 + i * .006, y + .03]); }
  prof.push([.29, .72], [.3, .74], [0, .74]);
  B.add(root, metal, lathe(prof, 14));
  // the lid: a rim, a shallow dome, a handle on top
  B.add(root, lid, cylG(.315, .315, .05, 14), M4(0, .76, 0));
  B.add(root, lid, ball(.31, 14, 4, 0, PI * 2, 0, PI / 2), M4(0, .78, 0, 0, 0, 0, 1, .35, 1));
  B.add(root, dark, boxX(-.08, .08, .89, .92, -.02, .02));
  B.add(root, dark, boxX(-.08, -.06, .87, .91, -.02, .02));
  B.add(root, dark, boxX(.06, .08, .87, .91, -.02, .02));
  // side handles
  for (const s of [1, -1]) B.add(root, dark, boxX(s * .29, s * .32, .58, .61, -.07, .07));
  // snow settled on the lid
  B.add(root, mat('snowLump', P.snow), ball(.27, 12, 3, 0, PI * 2, 0, PI / 2), M4(0, .83, 0, 0, 0, 0, 1, .22, 1));
  root.userData.tris = B.finish();
  return { object: root, update(){} };
}

// The scene loads every cast file the same way: create()
export { createNeighbour as create };
