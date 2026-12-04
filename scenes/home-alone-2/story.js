// Home Alone 2: the day, as a pure function of the story's seconds (the Light
// slider runs 0..END), ported from the signed-off rough cut
// (docs/playground/home-alone-2/rough-cut/main.js), so it scrubs backwards.
// The extras (the crowd, the pigeons circling, the fireworks, the police
// lights) run on the clock t as well.
//
// Stand-in cast for the story pass: Home Alone's Kevin, Harry and Marv (their
// Home Alone 2 outfits come in the cast pass), capsules for everyone else and
// boxes for the cars. Map coordinates: x right, y away from the camera; three
// x = map x, z = -map y.
import * as THREE from 'three';
import { BROWN_X, SHOP, WIN, ROOF_Y, ROPE, SCAF, winAt, lam } from './block.js';
import { createKevin } from '../lights-on/cast/kevin.js';
import { createTall, createShort } from '../lights-on/cast/burglars.js';
import { createCab } from './cast/cab.js';
import { createLimo } from './cast/limo.js';
import { createDriver } from './cast/driver.js';
import { createPizzaMan } from './cast/pizza-man.js';
import { createPizzaBox } from './cast/pizza-box.js';

const PI = Math.PI;
export const END = 91;           // the story's length in seconds, end to end of the slider
export const FIG = 1.3;          // the cast a touch over life size, to read in the wide shots
const W2 = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

// the time of day for the story's seconds: the kit's N (0 dawn .. 1 night).
// Dawn as the cab arrives, golden hour as the pavement fills, midday at the
// toy shop, sunset as Kevin comes out, dusk for the brick, night for the roof
export const NK = [[0, 0], [5, .03], [9, .09], [14, .15], [21, .2], [27, .32], [30, .45], [34, .55], [37, .64], [44, .8], [52, .95], [60, 1], [END, 1]];
export function lightAt(sec){
  for (let i = 1; i < NK.length; i++) if (sec <= NK[i][0]) return lerp(NK[i - 1][1], NK[i][1], (sec - NK[i - 1][0]) / (NK[i][0] - NK[i - 1][0]));
  return 1;
}

// a walk along map points; u 0..1. Returns map x, y, heading and the
// distance walked (for the stride)
function along(pts, u){
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++){ const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  let s = Math.max(0, Math.min(1, u)) * L;
  const dist = s;
  for (let i = 0; i < seg.length; i++){
    if (s <= seg[i] || i === seg.length - 1){
      const k = seg[i] ? Math.min(1, s / seg[i]) : 0, a = pts[i], b = pts[i + 1];
      return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), head: Math.atan2(b[0] - a[0], -(b[1] - a[1])), dist, moving: u > 0 && u < 1 };
    }
    s -= seg[i];
  }
}
// cars drift from their lane to the kerb (and back out) over ~30 m
const drift = (x0, x1, y0, y1, a, b) => { const p = []; for (let k = 0; k <= 60; k++){ const x = lerp(x0, x1, k / 60); p.push([x, lerp(y0, y1, sst(a, b, x))]); } return p; };
const CAB_IN = drift(150, 4, 13, 18, 38, 4), CAB_OUT = drift(4, -150, 18, 13, 4, -26);
const LIMO_IN = drift(150, 2, 13, 18, 36, 2);
const LIMO_GO = [...drift(2, -40, 18, 13, 2, -26), [-47, 16], [-51, 23], [-51, 84], [-56, 88], [-64, 88], ...drift(-66, -120, 88, 91.5, -84, -120)];
const BURG_IN = [[-165, 94], [-126.5, 93.6], SHOP];   // in between the nutcrackers
const CHASE = [[-112, 91.5], [-90, 92.8], [-78, 93.4], [BROWN_X, 93.9], [BROWN_X, 96.6]];   // up our stoop's steps
const CHASE_B = [WIN, [-118, 93.5], [-90, 93.2], [-80, 93]];
const PARK_AT = [[-112, 4, 1], [-97, 4, 1], [-82, 4, 1], [-20, 4, -1], [-6, 4, -1], [8, 4, -1]];

// the night, after Matthew's notes on the blocking (1 Dec 2026): the
// burglars go into the house after the bricks and the rooms light up one by
// one as they go through it; the blowtorch flares on a head in a window;
// Kevin slides down a rope hanging straight down the front, sets fire to it
// as they climb down after him, it burns through and they fall onto the
// scaffold in a burst of paint; Kevin runs for the park, slips on the ice at
// its edge, they catch him and march him in; the bird lady's pigeons set
// him free; he sets off the fireworks and they bring the police
export const T = {
  roof: 43, bricks: 45, marvHit: 47.6, marvUp: 50,
  burgIn: [50, 52.4], rooms: 52.6, torch: [55.4, 57.6],
  rig: [57.8, 58.6], slide: [58.6, 60.2], lighter: [60.6, 61.4],
  burgRoof: 60.2, burgDown: [60.8, 62.6], flame: [61.2, 63.3], scramble: [62.6, 63.3], fall: [63.3, 63.9], paint: 63.9, burgUp: [65.6, 66.3],
  run: [63.6, 71.3], slip: [71.3, 71.9], caught: [73.6, 74.4], march: [74.6, 78.4], seed: 78.4, free: [79.6, 82],
  fireworks: 82.2, police: 83.8, cops: 86.4, pigeonsOff: 86.8,
};
const RUN = [[ROPE.x - 1.5, 93.2], [-62, 88], [-55, 80], [-55, 3], [-38, -1.5]];
const MARCH = [[-38, -4], [-38, -22], [-43, -28.4]];
const HELD = { x: -43, y: -28.4 };          // where they hold Kevin, by the bench
const BENCH = { x: -47, y: -29.5 };
const RING = { x: -43, y: -28.6 };          // the burglars, swarmed, then ringed by the police
export const STRIDE = 1.4;       // metres a stride (one walk cycle), at FIG

export function createStory(scene){
  const shadowed = o => { o.traverse(m => { if (m.isMesh) m.castShadow = true; }); return o; };
  const add = o => { shadowed(o); scene.add(o); return o; };
  // a stand-in person: a capsule body and a pale head
  const skin = lam([.85, .66, .52]);
  const person = (col, h = 1.75) => {
    const g = new THREE.Group(), r = .26 * h / 1.75;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(r, h - .5 * h / 1.75 - 2 * r, 3, 7), lam(col));
    body.position.y = (h - .25 * h / 1.75) / 2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(.13 * h / 1.75, 7, 5), skin);
    head.position.y = h - .13 * h / 1.75;
    g.add(body, head); g.scale.setScalar(FIG);
    return add(g);
  };
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
  // a stand-in car: a body, a cabin, and lamps front and back
  const lampOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .9, .6) });
  const car = (col, len, w = 2, h = 1.5) => {
    const g = new THREE.Group(), m = lam(col);
    g.add(box(w, h * .55, len, m, 0, h * .45, 0), box(w * .9, h * .4, len * .5, m, 0, h * .9, -len * .05));
    const lamp = box(w * .8, .22, .08, lampOn, 0, h * .45, len / 2 + .02);
    g.add(lamp); g.userData.lamp = lamp;
    return add(g);
  };

  // ---- the cast
  const kevin = createKevin(), harry = createShort(), marv = createTall();
  for (const f of [kevin, harry, marv]){ f.object.scale.setScalar(FIG); add(f.object); }
  // the chauffeur and the waiter with the pizza, after Matthew's sheets
  const driverFig = createDriver(), pizzaFig = createPizzaMan();
  for (const f of [driverFig, pizzaFig]){ f.object.scale.setScalar(FIG); add(f.object); }
  const bellboy = person([.55, .1, .09]);
  const birdLady = person([.32, .26, .2]);
  // the yellow cab, after Matthew's taxi sheet (cast/cab.js); Kevin gets
  // out of its kerb-side rear door, the side away from the camera
  const cabCar = createCab();
  const cab = add(cabCar.object);
  // the white stretch limo, after Matthew's sheet (cast/limo.js): the
  // driver's door on the road side, the rear door on the kerb side
  const limoCar = createLimo();
  const limo = add(limoCar.object);
  // Kevin's pizza once it's handed over, carried flat in front of him
  const pizza = createPizzaBox();
  pizza.position.set(0, .72, .3); pizza.visible = false;
  shadowed(pizza);
  const brick = add(box(.4, .2, .2, lam([.5, .16, .1])));
  const bricks = Array.from({ length: 6 }, () => add(box(.5, .25, .25, lam([.5, .16, .1]))));
  // the rope straight down the front, its burning length, and Kevin's
  // lighter; the silhouettes and the flame in the torch window; the paint
  const ROPE_TOP = ROOF_Y + 1;
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.1, .3), fog: false });
  const rope = add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 4).translate(0, .5, 0), lam([.4, .32, .2])));
  const fire = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1, 5).translate(0, .5, 0), flameM); scene.add(fire);
  const lighter = new THREE.Mesh(new THREE.SphereGeometry(.09, 5, 4), flameM); scene.add(lighter);
  const tw = winAt(2, 1), silM = new THREE.MeshBasicMaterial({ color: new THREE.Color(.03, .02, .02) });
  const sil = new THREE.Group();
  for (const [dx, h] of [[-.32, 0], [.34, .22]]){
    sil.add(box(.5, .5, .01, silM, dx, .25 + h, 0));
    const hd = new THREE.Mesh(new THREE.CircleGeometry(.15, 8), silM); hd.position.set(dx, .66 + h, .006); sil.add(hd);
  }
  const torchFlame = new THREE.Mesh(new THREE.CircleGeometry(.2, 8), flameM); torchFlame.position.set(-.32, .8, .012); sil.add(torchFlame);
  sil.position.set(tw.x, tw.y + .55, -96.39); scene.add(sil);
  const PAINT = 40, paint = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 5, 4), lam([1, 1, 1]), PAINT);
  const paintCols = [[.75, .12, .1], [.9, .86, .75], [.15, .3, .7], [.2, .55, .3]];
  const paintV = Array.from({ length: PAINT }, (_, i) => {
    const a = i * 2.4, sp = 1 + (i % 5) * .45;
    paint.setColorAt(i, new THREE.Color(...paintCols[i % 4]));
    return [Math.cos(a) * sp, 3.5 + (i % 7) * .6, Math.sin(a) * sp * .7 + .8];
  });
  paint.frustumCulled = false; scene.add(paint);
  const _m4 = new THREE.Matrix4();
  const torch = new THREE.Mesh(new THREE.CircleGeometry(.7, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .95, .7), fog: false }));
  scene.add(torch);
  const alarm = new THREE.PointLight(new THREE.Color(1, .1, .1), 0, 40, 1); alarm.position.set(WIN[0], 6, -93); scene.add(alarm);
  // the police: six cars to the park's edge, light bars flashing; ten officers
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .1, .1) }), blue = new THREE.MeshBasicMaterial({ color: new THREE.Color(.15, .3, 1) });
  const police = PARK_AT.map(() => { const c = car([.08, .12, .22], 5); const r = box(.7, .22, .4, red, -.4, 1.75, 0), bl = box(.7, .22, .4, blue, .4, 1.75, 0); c.add(r, bl); c.userData.bar = [r, bl]; return c; });
  const blueL = new THREE.PointLight(new THREE.Color(.2, .35, 1), 0, 90, 1), redL = new THREE.PointLight(new THREE.Color(1, .2, .2), 0, 90, 1);
  blueL.position.set(-10, 4, -2); redL.position.set(-95, 4, -2); scene.add(blueL, redL);
  const cops = Array.from({ length: 10 }, () => person([.08, .12, .26], 1.8));
  // the crowd outside the Plaza on the clock: guests with suitcases,
  // shoppers with presents, dog walkers
  const crowdCols = [[.2, .35, .45], [.4, .3, .2], [.25, .4, .26], [.45, .35, .55], [.14, .14, .17], [.6, .45, .2], [.3, .35, .4], [.5, .26, .35]];
  const crowd = Array.from({ length: 22 }, (_, i) => {
    const p = person(crowdCols[i % crowdCols.length], 1.6 + (i % 3) * .1);
    const prop = i % 4 === 0 ? add(box(.6, .5, .3, lam([.3, .24, .18]))) : i % 4 === 1 ? add(box(.45, .45, .45, lam([[.6, .12, .1], [.15, .45, .25], [.7, .5, .08]][i % 3]))) : null;
    const dog = i % 5 === 2 ? add(box(.3, .35, .8, lam([.6, .45, .25]))) : null;
    return { p, prop, dog, x0: -60 + (i * 53) % 130, dir: i % 2 ? 1 : -1, sp: 1 + (i % 4) * .2, lane: 21 + (i % 3) * .8 };
  });
  const pigeonM = lam([.45, .47, .52]);
  const pigeons = Array.from({ length: 60 }, () => { const o = box(.5, .3, .7, pigeonM); scene.add(o); return o; });
  // the fireworks: five bursts over the lawn, looping on the clock
  const fireworks = Array.from({ length: 5 }, (_, i) => {
    const n = 140, pos = new Float32Array(n * 3), dir = [];
    for (let k = 0; k < n; k++) dir.push(new THREE.Vector3().randomDirection());
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = new THREE.Color().setHSL((i * .21) % 1, .9, .6);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: c.multiplyScalar(2.2), size: 1.3, transparent: true, depthWrite: false, fog: false }));
    pts.frustumCulled = false;
    scene.add(pts);
    return { pts, dir, at: W2(-104 + i * 11, -44 + (i % 2) * 8, 22 + (i % 3) * 8), t0: i * 1.3 };
  });

  const place = (o, p, lift = 0) => {
    if (!p){ o.visible = false; return; }
    o.visible = true; o.position.set(p.x, lift, -p.y); o.rotation.y = p.head ?? 0;
  };
  const fig = (f, p, t, lift = 0, props = {}) => {
    place(f.object, p, lift);
    if (p) f.update({ walk: p.moving ? (p.dist / STRIDE) % 1 : null, speed: 1, t, props });
  };
  const kevinAt = new THREE.Vector3(0, 0, -17);

  // ---- one moment: sec on the slider, t on the clock
  function update(sec, t, lOn = 0){
    // the cab drifts in (0.5-5.5), Kevin out, drifts away (8-12)
    const cp = sec < 5.5 ? along(CAB_IN, sst(.5, 5.5, sec)) : sec < 8 ? along(CAB_IN, 1) : sec > 12 ? null : along(CAB_OUT, sst(8, 12, sec));
    place(cab, cp);
    if (cp) cabCar.update({ lights: lOn, wheels: (sec < 8 ? 0 : 160) + cp.dist, doors: { rear: sst(5.2, 5.7, sec) * (1 - sst(7.4, 7.9, sec)) } });
    // Kevin
    let kp = null, lift = 0;
    if (sec < 5.7) kp = null;
    else if (sec < 7.5) kp = along([[4, 19.6], [2, 21.5], [0, 24]], sst(5.7, 7.5, sec));
    else if (sec < 15) kp = null;
    else if (sec < 16.4) kp = along([[0, 24], [1, 22], [4.6, 21.2]], sst(15, 16.4, sec));     // out to the pizza
    else if (sec < 16.8) kp = { x: 4.6, y: 21.2, head: PI / 2 };
    else if (sec < 17.5) kp = along([[4.6, 21.2], [1.6, 20.1], [1.1, 19.2]], sst(16.8, 17.5, sec)); // into the limo
    else if (sec < 24.3) kp = null;                                                        // in the limo
    else if (sec < 25.6) kp = along([[-120, 93.2], [-124, 94.5], SHOP], sst(24.3, 25.6, sec));
    else if (sec < 29.5) kp = null;                                                        // in the shop
    else if (sec < 32.4) kp = along([SHOP, [-122, 94.6], [-84, 94.6]], sst(29.5, 32.4, sec));
    else if (sec < 34.8) kp = null;                                                        // off screen
    else if (sec < 37.7){ kp = along([[-84, 92], [-112, 91.5]], sst(34.8, 36.3, sec)); if (sec > 36.3) kp.head = 0; }
    else if (sec < 40.8){ kp = along(CHASE, sst(37.7, 40.8, sec)); lift = 1.6 * sst(94.2, 95.9, kp.y); }   // the stoop rises 1.6 from 94.2 to the landing
    else if (sec < T.roof) kp = null;                                                      // up through the house
    else if (sec < T.rig[0]){ kp = { x: BROWN_X, y: 97.4, head: 0 }; lift = ROOF_Y; }      // on the roof: the bricks
    else if (sec < T.slide[0]){ kp = along([[BROWN_X, 97.4], [ROPE.x, 97]], sst(...T.rig, sec)); lift = ROOF_Y; }
    else if (sec < T.slide[1]){ kp = { x: ROPE.x, y: ROPE.y - .3, head: PI }; lift = lerp(ROPE_TOP - 1.2, 0, sst(...T.slide, sec)); }
    else if (sec < T.lighter[1]) kp = { x: ROPE.x - .3, y: ROPE.y - .5, head: PI };         // the lighter to the rope
    else if (sec < T.run[0]) kp = along([[ROPE.x - .3, ROPE.y - .5], RUN[0]], sst(T.lighter[1], T.lighter[1] + .8, sec));
    else if (sec < T.slip[0]) kp = along(RUN, sst(...T.run, sec));
    else if (sec < T.march[0]){                                                            // on the ice: down, then caught
      const k = sst(...T.slip, sec), up = sst(...T.caught, sec);
      kp = { x: -38, y: lerp(-1.5, -4, k), head: PI };
      kevin.object.rotation.x = -PI / 2 * k * (1 - up);
      lift = .15 * k * (1 - up);
    }
    else if (sec < T.march[1]) kp = along(MARCH, sst(...T.march, sec));
    else if (sec < T.free[0]) kp = { ...HELD, head: PI / 2 };
    else kp = along([[HELD.x, HELD.y], [-50, -33], [-74, -40]], sst(...T.free, sec));
    if (sec < T.slip[0] || sec >= T.march[0]) kevin.object.rotation.x = 0;
    fig(kevin, kp, t, lift, { bags: sec > 29.5 && sec < 34 ? 1 : 0 });
    if (sec > T.march[0] && sec < T.free[0]) kevin.object.position.y = .25;               // held up between them
    lighter.visible = sec > T.lighter[0] && sec < T.lighter[1];
    if (lighter.visible) lighter.position.set(ROPE.x, .7, -ROPE.y + .1);
    // the limo drifts in (8.5-12), waits, takes Kevin round to the toy shop
    const lp = sec < 12 ? (sec < 8.5 ? null : along(LIMO_IN, sst(8.5, 12, sec)))
      : sec < 19.5 ? along(LIMO_IN, 1)
      : sec < 24.2 ? along(LIMO_GO, sst(19.5, 24.2, sec))
      : sec < 27 ? along(LIMO_GO, 1)
      : sec > 29 ? null : along([[-120, 91.5], [-140, 89], [-180, 88]], sst(27, 29, sec));
    place(limo, lp);
    if (lp) limoCar.update({
      lights: lOn, wheels: (sec < 19.5 ? 0 : sec < 27 ? 160 : 400) + lp.dist,
      // the driver out and in; the rear door held for Kevin at the Plaza,
      // and opened for him again at the toy shop
      doors: {
        driver: sst(12, 12.5, sec) * (1 - sst(12.9, 13.3, sec)) + sst(19.1, 19.4, sec) * (1 - sst(19.4, 19.6, sec)),
        rear: sst(14.2, 14.8, sec) * (1 - sst(17.6, 18, sec)) + sst(24, 24.4, sec) * (1 - sst(25.5, 25.9, sec)),
      },
    });
    // the driver gets out on the road side, walks round the front and opens
    // the kerb-side rear door for Kevin, holds it, closes it and goes back;
    // the pizza man waits on the pavement with the pizza, hands it to Kevin
    // and walks off
    // (the open rear door's back edge is at about map x 1.45, y 20.3: he
    // stands just past it facing the road, his right hand on its top)
    const ROUND = [[.2, 16.7], [-3.4, 16.7], [-3.4, 20.6], [2, 20.7]];
    const dp = sec > 12.2 && sec < 14.6 ? along(ROUND, sst(12.2, 14.6, sec))
      : sec >= 14.6 && sec < 17.8 ? { x: 2, y: 20.7, head: 0 }
      : sec >= 17.8 && sec < 19.4 ? along([...ROUND].reverse(), sst(17.8, 19.4, sec)) : null;
    fig(driverFig, dp, t, 0, { hold: sst(14.3, 14.8, sec) * (1 - sst(17.6, 18, sec)) });
    const pp = sec > 9 && sec < 16.8 ? { x: 5.6, y: 21.2, head: -PI / 2 }
      : sec >= 16.8 && sec < 20 ? along([[5.6, 21.2], [14, 22], [40, 22]], sst(16.8, 20, sec)) : null;
    fig(pizzaFig, pp, t, 0, { box: sec < 16.4 ? 1 : 0 });
    // the hand-over: from the waiter's hands to Kevin's
    if (pizza.parent !== kevin.object) kevin.object.add(pizza);
    pizza.visible = sec >= 16.4 && sec < 17.5;
    // the bellboy by the door
    place(bellboy, { x: sec < 7.6 ? 6 : 9, y: 22.2, head: sec < 7.6 ? 0 : PI / 2 });
    // the crowd: out after dawn, gone by sunset
    const out = sst(5, 9, sec) * (1 - sst(27, 31, sec));
    crowd.forEach((c, i) => {
      const on = out > (i / crowd.length) * .9 + .05;
      const span = 160, x = ((c.x0 + c.dir * c.sp * t * 1.3 + 80) % span + span) % span - 80;
      place(c.p, on ? { x, y: c.lane, head: c.dir > 0 ? PI / 2 : -PI / 2 } : null);
      if (c.prop){ c.prop.visible = c.p.visible; c.prop.position.copy(c.p.position).add(new THREE.Vector3(0, .6 * FIG, .45)); }
      if (c.dog){ c.dog.visible = c.p.visible; c.dog.position.copy(c.p.position).add(new THREE.Vector3(c.dir * 1.6, .2, .8)); c.dog.rotation.y = c.p.rotation.y; }
    });
    // Harry and Marv: slip in as the lights go off; out of the window after
    // the brick; three doors down; Marv down; after Kevin to the park
    let hp = null, mp = null;
    if (sec > 31.6 && sec < 33.9){ hp = along(BURG_IN, sst(31.6, 33.6, sec)); mp = along(BURG_IN.map(([x, y]) => [x - 2.5, y - .4]), sst(31.9, 33.9, sec)); }
    let hl = 0, ml = 0, hx = 0, mx = 0;   // lifts, and tumbles about x
    if (sec > 37.5 && sec < T.burgIn[0]){
      const k = sst(37.6, 41.5, sec);
      hp = along(CHASE_B, k); mp = along(CHASE_B.map(([x, y]) => [x - 1.2, y - 1]), Math.max(0, k - .06));
      if (k >= 1){ hp = { x: -72, y: 93, head: 0 }; mp = { x: -77, y: 93.4, head: 0 }; }
    }
    else if (sec < T.burgIn[1]){                                                           // up the stoop and in
      const k = sst(...T.burgIn, sec);
      hp = along([[-72, 93], [BROWN_X + .5, 94], [BROWN_X + .5, 96.4]], k); mp = along([[-77, 93.4], [BROWN_X - .5, 93.6], [BROWN_X - .5, 96.4]], Math.max(0, k * 1.15 - .15));
      hl = 1.6 * sst(.45, .9, k); ml = 1.6 * sst(.55, .98, k);
      if (k > .97){ hp = mp = null; }
    }
    else if (sec < T.burgRoof) hp = mp = null;                                             // inside, through the traps
    else if (sec < T.fall[0]){                                                             // the roof, then down the rope
      const d = sst(...T.burgDown, sec), up = sst(...T.scramble, sec);
      hp = sec < T.burgDown[0] ? { x: ROPE.x + .9, y: 97, head: PI } : { x: ROPE.x, y: ROPE.y + .05, head: PI };
      mp = sec < T.burgDown[0] ? { x: ROPE.x - .9, y: 97, head: PI } : { x: ROPE.x, y: ROPE.y + .05, head: PI };
      hl = sec < T.burgDown[0] ? ROOF_Y : lerp(ROPE_TOP - 2.2, 8.6, d) + 1.3 * up;
      ml = sec < T.burgDown[0] ? ROOF_Y : lerp(ROPE_TOP - 2.2, 11.2, d * .95) + 1.1 * up;
    }
    else if (sec < T.burgUp[0]){                                                           // the fall onto the scaffold
      const k = sst(...T.fall, sec), deck = SCAF.deck + .1;
      hp = { x: ROPE.x - .2, y: lerp(ROPE.y + .05, 95.9, k), head: PI }; mp = { x: ROPE.x - 1.6, y: lerp(ROPE.y + .05, 95.9, k), head: PI };
      hl = lerp(8.6 + 1.3, deck, k * k); ml = lerp(11.2 * .95 + .56 + 1.1, deck, k * k);
      hx = mx = -PI / 2 * sst(.2, 1, k);
    }
    else if (sec < T.burgUp[1]){
      const k = sst(...T.burgUp, sec);
      hp = { x: ROPE.x - .2, y: lerp(95.9, 94.6, k), head: 0 }; mp = { x: ROPE.x - 1.6, y: lerp(95.9, 94.6, k), head: 0 };
      hl = ml = lerp(SCAF.deck + .1, 0, k);
      hx = mx = -PI / 2 * (1 - sst(0, .4, k));
    }
    else if (sec < T.caught[1]){                                                           // after him to the park
      const k = sst(T.burgUp[1], T.caught[0], sec);
      hp = along([[ROPE.x - .2, 94.6], ...RUN.slice(1, -1), [-37, -2.6]], k); mp = along([[ROPE.x - 1.6, 94.6], ...RUN.slice(1, -1), [-39.3, -3.2]], k);
    }
    else if (sec < T.march[1]){
      const kp2 = along(MARCH, sst(...T.march, sec));
      hp = { x: kp2.x + .9, y: kp2.y, head: kp2.head, dist: kp2.dist, moving: kp2.moving }; mp = { x: kp2.x - 1, y: kp2.y, head: kp2.head, dist: kp2.dist + .7, moving: kp2.moving };
    }
    else { hp = { x: RING.x + .9, y: RING.y, head: PI / 2 }; mp = { x: RING.x - 1.1, y: RING.y - .2, head: -PI / 2 }; }
    fig(harry, hp, t, hl); fig(marv, mp, t, ml);
    harry.object.rotation.x = hx;
    marv.object.rotation.x = mx;
    // Marv hit by a brick: falls flat, gets up
    marv.object.rotation.z = sst(T.marvHit, T.marvHit + .6, sec) * (1 - sst(T.marvUp - 1, T.marvUp, sec)) * PI / 2;
    // torches in the dark shop
    torch.visible = sec > 33.9 && sec < 37.4;
    if (torch.visible) torch.position.set(WIN[0] + Math.sin(sec * 2.3) * 2.6, 2.4, -96.3);
    // the brick through the middle window; the alarm
    if (sec > 36.4 && sec < 37.3){ const k = sst(36.4, 37.2, sec); brick.visible = true; brick.position.set(lerp(-112, WIN[0], k), 1.8 + Math.sin(k * PI) * 3, lerp(-91.5, -WIN[1], k)); }
    else brick.visible = false;
    const alarmOn = sec > 37.2 && sec < 46 && Math.sin(t * 14) > 0;
    alarm.intensity = alarmOn ? 22 : 0;
    // bricks from the roof onto the stoop
    bricks.forEach((b, i) => {
      const t0 = 45 + i * .5, k = (sec - t0) / .9;
      if (k < 0 || k > 3){ b.visible = false; return; }
      b.visible = true;
      const f = Math.min(1, k);
      b.position.set(lerp(BROWN_X, -78 + i * 1.3, f), lerp(ROOF_Y + .5, .2, f * f), -lerp(96.5, 93 + (i % 3) * .4, f));
    });
    // the rope: hung at the rig, alight from the bottom once Kevin's down,
    // burnt through as they scramble; the flame falls with them and goes out
    const burn = sst(...T.flame, sec), hF = burn * ROPE_TOP;
    rope.visible = sec > T.rig[0] && sec < T.fall[0];
    if (rope.visible){ rope.position.set(ROPE.x, hF, -ROPE.y); rope.scale.y = Math.max(.01, ROPE_TOP - hF); }
    fire.visible = sec > T.flame[0] && sec < T.fall[0] + .4;
    if (fire.visible){
      const drop = sst(T.fall[0], T.fall[0] + .4, sec);
      fire.position.set(ROPE.x, -drop * 4, -ROPE.y); fire.scale.set(1 + .35 * Math.sin(t * 31), Math.max(.01, hF * (1 - drop)), 1 + .35 * Math.cos(t * 27));
    }
    // the rooms: lit one by one as they go through the house, the
    // blowtorch flaring on Harry's head in the third-floor window
    const ours = Array.from({ length: 12 }, (_, i) => sst(T.rooms + i * .45, T.rooms + i * .45 + .25, sec));
    const torchOn = sec > T.torch[0] && sec < T.torch[1];
    sil.visible = torchOn;
    const flare = sst(T.torch[0] + .7, T.torch[0] + 1, sec) * (1 - sst(T.torch[1] - .3, T.torch[1], sec));
    torchFlame.visible = flare > .02;
    torchFlame.scale.setScalar(.4 + flare * (1 + .3 * Math.sin(t * 37)));
    // the paint tins burst as they land
    const pt = sec - T.paint;
    paint.visible = pt > 0;
    if (paint.visible){
      const c = [(SCAF.x0 + SCAF.x1) / 2, SCAF.deck + .3, -(SCAF.y0 + SCAF.y1) / 2];
      for (let i = 0; i < PAINT; i++){
        const v = paintV[i], dt = Math.min(pt, 2.5);
        const y = Math.max(.05, c[1] + v[1] * dt - 4.9 * dt * dt);
        const land = y <= .05 ? .4 : 1;
        _m4.makeScale(1 / land, land, 1 / land).setPosition(c[0] + v[0] * dt, y, c[2] + v[2] * dt);
        paint.setMatrixAt(i, _m4);
      }
      paint.instanceMatrix.needsUpdate = true;
    }
    // the bird lady on her bench; at the seed she stands and throws it, and
    // the pigeons pecking round her mob the burglars, then fly off
    place(birdLady, sec > 66 ? (sec < T.seed ? { ...BENCH, head: 0 } : { x: -45.6, y: -29, head: PI / 2 }) : null);
    pigeons.forEach((p, i) => {
      if (sec < 66){ p.visible = false; return; }
      const a = i * 2.4 + t * (1 + (i % 3)) * .6, jx = Math.cos(i * 7.1) * 3, jy = Math.sin(i * 3.3) * 2;
      const k = sst(T.seed + .2 + (i % 10) * .05, T.seed + 1.4, sec), r = lerp(1.5 + (i % 5) * .7, .8 + (i % 3) * .5, k);
      let x = lerp(BENCH.x + jx * .6, RING.x, k) + Math.cos(a) * r, y = lerp(BENCH.y - 2 + jy * .5, RING.y, k) + Math.sin(a) * r;
      let h = (k > 0 && k < 1 ? Math.sin(k * PI) * 4 : 0) + (k >= 1 ? 1.2 + (i % 5) * .45 + Math.abs(Math.sin(a * 3)) : .15);
      const g = sst(T.pigeonsOff + (i % 12) * .08, T.pigeonsOff + 3, sec);
      if (g > 0){ x = lerp(x, -150 + jx * 4, g); y = lerp(y, -10 + jy * 6, g); h = lerp(h, 32 + (i % 7) * 2, Math.min(1, g * 1.6)); }
      p.visible = g < .98;
      p.position.set(x, h, -y); p.rotation.y = g > 0 ? -PI / 2.4 : a;
    });
    // the police to the park edge from both ends; the officers run in
    police.forEach((c, i) => {
      const [px, py, dir] = PARK_AT[i], t0 = T.police + (i % 3) * .45;
      place(c, sec > t0 ? along([[dir > 0 ? -160 : 160, py], [px, py]], sst(t0, t0 + 2.6, sec)) : null);
      const f = Math.sin(t * 14 + i) > 0;
      c.userData.bar[0].visible = f; c.userData.bar[1].visible = !f;
    });
    const on = sec > T.police + .5, fl = Math.sin(t * 14) > 0;
    blueL.intensity = on && !fl ? 120 : 0; redL.intensity = on && fl ? 100 : 0;
    cops.forEach((c, i) => {
      const [px, py] = PARK_AT[i % 6];
      const a = i / cops.length * PI * 2, ring = [RING.x + Math.cos(a) * 4.5, RING.y + Math.sin(a) * 3.5];
      const t0 = T.cops + (i % 5) * .15;
      place(c, sec > t0 ? along([[px, py + 3], [-36, -3], [-38, -20], ring], sst(t0, t0 + 3.2, sec)) : null);
    });
    // the fireworks, looping on the clock once lit
    fireworks.forEach(f => {
      const lit = sec > T.fireworks + f.t0 * .3, lt = t + f.t0, k = ((lt % 4) + 4) % 4 / 4;
      f.pts.visible = lit;
      if (!lit) return;
      const pos = f.pts.geometry.attributes.position;
      for (let i = 0; i < f.dir.length; i++){ const v = f.dir[i], r = 14 * Math.sqrt(k); pos.setXYZ(i, f.at.x + v.x * r, f.at.y + v.y * r - 8 * k * k, f.at.z + v.z * r); }
      pos.needsUpdate = true; f.pts.material.opacity = 1 - k;
    });
    if (kevin.object.visible) kevinAt.copy(kevin.object.position).setY(0);
    else if (sec > 17.5 && sec < 24.3) kevinAt.copy(limo.position).setY(0);
    return { kevinAt, fireworks: sec > T.fireworks, alarm: alarmOn, shopOpen: 1 - sst(31, 31.8, sec), ours, torch: flare };
  }
  return { update, vehicles: police };
}
