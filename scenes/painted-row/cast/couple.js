// The couple with the dog, after the sheet, costume and silhouette only (no
// faces): him in a charcoal tweed overcoat (double-breasted), a navy bobble
// beanie, a red and cream tartan scarf with a fringe, a dark beard, jeans
// with turned-up cuffs, brown boots; her in a cream bouclé coat to the knee,
// a cream bobble hat, a chunky red scarf, long wavy brown hair, dark
// trousers, tan boots, red gloves. They walk side by side holding hands
// (her on the -x side, him on +x), her outer hand on a red lead to the
// golden retriever trotting a little ahead on her side (dog.js).
//
// update({ walk, speed, t, props: { sit } })
//   walk: 0..1 stride phase (or a distance's worth of them), or null to
//         stand: weight shifts, a glance at each other, his free hand in his
//         pocket, the dog looking about (props.sit 0..1 sits it down)
// The dog's gait runs at two strides to their one, so a phase wrapped at 1
// stays continuous.
import * as THREE from 'three';
import { Builder, mat, M4, makeRig, rest, walk, ground, ball, cylG, ringG, rodG, boxX, boxG, lumpG, ADULT, adultBody, beanie, reach, frontZ, V } from '../../lights-on/cast/common.js';
import { createDog } from './dog.js';

const PI = Math.PI;
const HIM_X = .3, HER_X = -.3;
const DOG_AT = [-1.05, .62];
const LEAD = 1.12;

// the chest of adultBody's coat, for laying things down the front of it
const CHEST = [[-.06, .21], [.12, .235], [.3, .23], [.44, .205], [.51, .15], [.55, .08]];

// a knitted, nubbly surface: push the coat's own verts in and out a little
// (radially about the joint's axis, so seams stay closed) and shade it flat
function boucle(B, m, amt){
  for (const [, byMat] of B.bins){
    const list = byMat.get(m);
    if (list) for (const g of list){
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++){
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
        if (r < 1e-4) continue;
        const n = Math.sin(x * 61 + y * 37 + 1) * Math.sin(y * 53 + z * 29 + 2) * Math.sin(z * 47 + x * 31 + 3);
        const k = 1 + amt * n / r;
        p.setXYZ(i, x * k, y, z * k);
      }
      g.computeVertexNormals();
    }
  }
}

function buildHim(skin){
  const w = 1.02;
  const rig = makeRig({ ...ADULT, scale: 1.02, shW: .21, hipW: .105 });
  const B = new Builder();
  const coat = mat('cplHimCoat', [.075, .066, .058]);
  const brown = mat('cplBrown', [.06, .032, .016]);
  const red = mat('cplRed', [.46, .025, .025]), cream = mat('cplCream', [.7, .62, .46]);
  const { skirt } = adultBody(B, rig, {
    w, hem: .48, coat, trou: mat('cplJeans', [.04, .065, .14]), cuff: mat('cplCuff', [.12, .17, .3]), boot: mat('cplHimBoot', [.2, .085, .03]),
    hand: skin, skin, edge: brown, collar: 0, legR: .078, bootH: .13, bootW: .15,
  });
  // tweed: a faint nub to the cloth
  boucle(B, coat, .004);
  const zc = frontZ(CHEST, w, .72);
  // double-breasted: two columns of buttons
  for (const s of [1, -1]) for (const y of [.05, .16, .27]) B.add(rig.spine, brown, boxX(s * .075 - .016, s * .075 + .016, y - .016, y + .016, zc(y) - .01, zc(y) + .012));
  // flap pockets on the skirt
  for (const s of [1, -1]) B.add(skirt, brown, boxG(.15, .025, .03), M4(s * .13, -.16, .19, 0, s * .55, 0));
  // the beard round the jaw and a little hair at the nape under the hat
  B.add(rig.neck, brown, ball(.085, 8, 5), M4(0, .065, .02, 0, 0, 0, 1.18, .7, 1.05));
  B.add(rig.neck, brown, ball(.045, 6, 4), M4(0, .045, .08, 0, 0, 0, 1.2, .85, .8));
  B.add(rig.neck, brown, ball(.095, 7, 4), M4(0, .13, -.05, 0, 0, 0, 1.05, .8, .85));
  // the navy beanie, its turned-up rib and the bobble
  const navy = mat('cplNavy', [.022, .03, .1]);
  beanie(B, rig.neck, navy, .114);
  B.add(rig.neck, navy, ringG(.118, .02, .18, 12, 4));
  B.add(rig.neck, navy, lumpG(.058, .18, 1, 2), M4(0, .3, -.012));
  // the tartan scarf: a red wrap with a cream check line round it, two
  // banded ends down the front finished in a fringe
  const hy = ADULT.hipY, ny = ADULT.neckY - hy;
  B.add(rig.spine, red, ringG(.1, .052, ny - .01, 10, 5, .9));
  B.add(rig.spine, cream, cylG(.153, .153, .018, 10, true), M4(0, ny - .01, 0, 0, 0, 0, 1, 1, .9));
  B.add(rig.spine, cream, cylG(.1, .1, .014, 10, true), M4(0, ny + .04, 0, 0, 0, 0, 1, 1, .9));
  const bands = [red, red, cream, red, red, cream, red];
  for (const [x, y0] of [[.055, .5], [-.035, .47]]){
    let y = y0;
    bands.forEach((m, i) => {
      const h = m === cream ? .018 : .05, z = zc(y - h / 2) + .025 + i * .002;
      B.add(rig.spine, m, boxX(x - .045, x + .045, y - h, y, z - .012, z + .012));
      y -= h;
    });
    // the fringe
    for (const dx of [-.032, -.011, .011, .032]) B.add(rig.spine, cream, boxX(x + dx - .007, x + dx + .007, y - .05, y, zc(y) + .02, zc(y) + .032));
  }
  const tris = B.finish();
  rig.root.userData.tris = tris;
  rig.root.name = 'couple-him';
  return { rig, skirt, tris };
}

function buildHer(skin){
  const w = .9;
  const rig = makeRig({ ...ADULT, scale: .95, shW: .19, hipW: .095 });
  const B = new Builder();
  const coat = mat('cplHerCoat', [.74, .66, .5]);
  const red = mat('cplRed', [.46, .025, .025]), cream = mat('cplCream', [.7, .62, .46]);
  const boot = mat('cplHerBoot', [.36, .17, .065]), hair = mat('cplHair', [.15, .06, .022]);
  const { skirt } = adultBody(B, rig, {
    w, hem: .5, coat, trou: mat('cplHerTrou', [.025, .024, .028]), boot, hand: red, skin, collar: 0,
    legR: .066, armR: .06, handR: .05, bootL: .27, bootW: .12, bootH: .11,
  });
  boucle(B, coat, .007);
  // tall boots: a shaft up the calf with a turned-down top
  for (const l of rig.legs){
    B.add(l.knee, boot, cylG(.074, .07, .2, 7), M4(0, -ADULT.shinL + .1, 0));
    B.add(l.knee, boot, cylG(.082, .078, .035, 7), M4(0, -ADULT.shinL + .2, 0));
  }
  // the cream beanie, a deep rib and a big bobble
  beanie(B, rig.neck, cream, .116);
  B.add(rig.neck, cream, cylG(.122, .124, .05, 12), M4(0, .18, -.008));
  B.add(rig.neck, cream, lumpG(.066, .2, 1, 5), M4(0, .305, -.012));
  // long wavy hair: round the back and sides of the head under the hat,
  // down the back to the shoulder blades and over the shoulders in front
  B.add(rig.neck, hair, ball(.11, 8, 5), M4(0, .125, -.05, 0, 0, 0, 1.04, .95, .95));
  for (const s of [1, -1]) B.add(rig.neck, hair, lumpG(.048, .25, 0, s), M4(s * .1, .07, -.02, 0, 0, 0, .65, 1.4, .9));
  const hy = ADULT.hipY;
  const locks = [[0, .5, -.12, .075], [.07, .44, -.135, .065], [-.07, .44, -.135, .065], [0, .38, -.15, .07], [.06, .32, -.15, .06], [-.06, .32, -.15, .06], [0, .27, -.15, .05]];
  for (const s of [1, -1]) locks.push([s * .118, .57, -.01, .055], [s * .14, .48, .03, .055], [s * .155, .4, .07, .05], [s * .145, .32, .1, .045]);
  locks.forEach(([x, y, z, r], i) => B.add(rig.spine, hair, lumpG(r, .28, 0, i), M4(x, y, z, 0, 0, 0, .9, 1.3, .8)));
  // the chunky red scarf: wrapped twice, the ends hanging to the hip
  const ny = ADULT.neckY - hy;
  B.add(rig.spine, red, ringG(.098, .056, ny - .035, 10, 5, .95));
  B.add(rig.spine, red, ringG(.118, .052, ny - .1, 10, 5, .95));
  const zc = frontZ(CHEST, w, .72);
  // the ends: wide and flat, a ridge of knit across every few cm
  for (const [x, y1] of [[.055, .1], [-.04, .2]]){
    for (let y = ny - .1, i = 0; y > y1; y -= .045, i++){
      const z = zc(y - .02) + .04 + .004 * i;
      B.add(rig.spine, red, boxX(x - .055, x + .055, y - .042, y, z - .02, z + .02));
      B.add(rig.spine, red, boxX(x - .058, x + .058, y - .012, y, z - .023, z + .024));
    }
  }
  const tris = B.finish();
  rig.root.userData.tris = tris;
  rig.root.name = 'couple-her';
  return { rig, skirt, tris };
}

// the lead: a thin tube between two points with a sag, rebuilt in place
function makeLead(material, n = 14, sides = 4, r = .0075){
  const pos = new Float32Array((n + 1) * sides * 3), idx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++){
    const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false; mesh.castShadow = true;
  const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  mesh.userData.set = (A, Z) => {
    const d = A.distanceTo(Z), sag = Math.min(.3, Math.sqrt(Math.max(0, LEAD * LEAD - d * d)) * .4);
    for (let i = 0; i <= n; i++){
      const s = i / n;
      P.lerpVectors(A, Z, s); P.y -= sag * 4 * s * (1 - s);
      T.subVectors(Z, A); T.y -= sag * 4 * (1 - 2 * s); T.normalize();
      N.crossVectors(T, up); if (N.lengthSq() < 1e-6) N.set(1, 0, 0); N.normalize();
      Bn.crossVectors(T, N);
      for (let j = 0; j < sides; j++){
        const th = j / sides * 2 * PI, c = Math.cos(th) * r, sn = Math.sin(th) * r, k = (i * sides + j) * 3;
        pos[k] = P.x + N.x * c + Bn.x * sn; pos[k + 1] = P.y + N.y * c + Bn.y * sn; pos[k + 2] = P.z + N.z * c + Bn.z * sn;
      }
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  };
  return mesh;
}

// standing about: weight from foot to foot, the free knee giving
function idle(rig, t, seed){
  const shift = Math.sin(t * .7 + seed);
  rig.hips.position.x = .02 * shift;
  rig.hips.rotation.z = -.03 * shift;
  rig.spine.rotation.z = .035 * shift;
  rig.spine.rotation.x = .015 * Math.sin(t * 1.7 + seed);
  const [L, R] = rig.legs;
  L.thigh.rotation.z = R.thigh.rotation.z = -.03 * shift;
  L.knee.rotation.x = .1 * Math.max(0, -shift); R.knee.rotation.x = .1 * Math.max(0, shift);
  L.thigh.rotation.x = -.05 * Math.max(0, -shift); R.thigh.rotation.x = -.05 * Math.max(0, shift);
  for (const l of rig.legs) l.ankle.rotation.x = -(l.thigh.rotation.x + l.knee.rotation.x) * .8;
  for (const a of rig.arms){ a.sh.rotation.set(-.04, 0, a.side * .08); a.el.rotation.set(-.15, 0, 0); }
}

export function createCouple(){
  const skin = mat('cplSkin', [.55, .37, .28]);
  const him = buildHim(skin), her = buildHer(skin);
  const dog = createDog();
  const root = new THREE.Group(); root.name = 'couple';
  him.rig.root.position.x = HIM_X; her.rig.root.position.x = HER_X;
  dog.object.position.set(DOG_AT[0], 0, DOG_AT[1]);
  root.add(him.rig.root, her.rig.root, dog.object);
  const lead = makeLead(mat('cplRed', [.46, .025, .025]));
  root.add(lead);
  root.userData.tris = him.tris + her.tris + dog.tris + 14 * 4 * 2;

  // the arms: his right and her left hold hands; her right has the lead
  const hisIn = him.rig.arms[1], hisOut = him.rig.arms[0];
  const herIn = her.rig.arms[0], herLead = her.rig.arms[1];
  const tgt = new THREE.Vector3(), pole = new THREE.Vector3();
  const toSc = (p, who) => p.sub(who.rig.root.position).divideScalar(who.rig.s.scale);
  const A = new THREE.Vector3(), Z = new THREE.Vector3();

  function update(st = {}){
    const t = st.t || 0, p = st.props || {};
    const walking = st.walk != null;
    const a = walking ? st.walk * 2 * PI : 0;
    for (const who of [him, her]){ rest(who.rig); who.skirt.rotation.x = 0; }
    if (walking){
      const amp = Math.min(1.1, .8 + .2 * (st.speed ?? 1));
      walk(him.rig, st.walk, amp, .9);
      walk(her.rig, st.walk, amp * .94, .9);
      for (const who of [him, her]) who.skirt.rotation.x = -.06 * Math.sin(st.walk * 4 * PI);
      // now and then they look at each other as they go
      const g = Math.max(0, Math.sin(t * .35)) ** 4, h = Math.max(0, Math.sin(t * .35 - .5)) ** 4;
      him.rig.neck.rotation.set(.06 * g, -.5 * g, 0);
      her.rig.neck.rotation.set(-.05 * h, .45 * h + -.2 * Math.max(0, Math.sin(t * .23 + 2)) ** 6, 0);
    } else {
      idle(him.rig, t, 0); idle(her.rig, t, 1.7);
      // a glance at each other; in between she looks down at the dog
      const g = Math.max(0, Math.sin(t * .45)) ** 3, h = Math.max(0, Math.sin(t * .45 - .6)) ** 3, d = Math.max(0, Math.sin(t * .31 + 2.5)) ** 4;
      him.rig.neck.rotation.set(.08 * g, -.55 * g + .1 * Math.sin(t * .2), .03 * g);
      her.rig.neck.rotation.set(-.07 * h + .3 * d, .5 * h - .4 * d, -.04 * h);
    }
    ground(him.rig); ground(her.rig);
    // the held hands between them, swinging a little with the stride
    const J = V(0, .87, walking ? .1 + .05 * Math.sin(a) : .08 + .01 * Math.sin(t * .9));
    reach(him.rig, hisIn, toSc(tgt.copy(J), him), pole.set(.1, -.2, -1));
    reach(her.rig, herIn, toSc(tgt.copy(J), her), pole.set(-.1, -.2, -1));
    // the lead hand out in front at her side
    tgt.set(-.23, .93 + (walking ? .015 * Math.sin(2 * a) : 0), .3 + (walking ? .03 * Math.sin(a + PI) : 0));
    reach(her.rig, herLead, tgt.divideScalar(her.rig.s.scale), pole.set(-1, -.3, -.5));
    // standing, his free hand goes in his coat pocket
    if (!walking) reach(him.rig, hisOut, tgt.set(.18, .85, .14).divideScalar(him.rig.s.scale), pole.set(1, -.1, -.6));

    dog.update({ walk: walking ? (st.walk * 2) % 1 : null, t, sit: p.sit || 0 });

    // the lead from her glove to the back of the collar
    root.updateMatrixWorld(true);
    herLead.hand.localToWorld(A.set(0, -.03, .01)); root.worldToLocal(A);
    dog.collar.getWorldPosition(Z); root.worldToLocal(Z);
    lead.userData.set(A, Z);
  }
  update({ walk: null, t: 0 });
  return { object: root, update, him: him.rig, her: her.rig, dog };
}
