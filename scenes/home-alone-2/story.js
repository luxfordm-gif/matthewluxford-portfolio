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
import { BROWN_X, SHOP, WIN, ROOF_Y, lam } from './block.js';
import { createKevin } from '../lights-on/cast/kevin.js';
import { createTall, createShort } from '../lights-on/cast/burglars.js';

const PI = Math.PI;
export const END = 67;           // the story's length in seconds, end to end of the slider
export const FIG = 1.3;          // the cast a touch over life size, to read in the wide shots
const W2 = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

// the time of day for the story's seconds: the kit's N (0 dawn .. 1 night).
// Dawn as the cab arrives, golden hour as the pavement fills, midday at the
// toy shop, sunset as Kevin comes out, dusk for the brick, night for the roof
export const NK = [[0, 0], [5, .03], [9, .09], [14, .15], [21, .2], [27, .32], [30, .45], [34, .55], [37, .64], [44, .8], [52, .95], [END, 1]];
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
const LIMO_GO = [...drift(2, -40, 18, 13, 2, -26), [-47, 16], [-51, 23], [-51, 84], [-56, 88], [-64, 88], ...drift(-66, -112, 88, 91.5, -84, -112)];
const BURG_IN = [[-145, 94], [-122, 94.2], SHOP];
const CHASE = [[-104, 91.5], [-90, 92.8], [-78, 94], [BROWN_X, 96.6]];
const CHASE_B = [WIN, [-112, 93.5], [-90, 93.2], [-80, 93]];
const PARK_K = [[-62, 84], [-55, 80], [-55, 3], [-38, -3], [-38, -22], [-44, -32], [-74, -40]];
const PARK_H = [[-62, 84], [-56, 80], [-56, 3], [-39, -3], [-38, -22], [-37.5, -26]];
const PARK_AT = [[-112, 4, 1], [-97, 4, 1], [-82, 4, 1], [-20, 4, -1], [-6, 4, -1], [8, 4, -1]];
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
  const driver = person([.06, .06, .08]);
  const bellboy = person([.55, .1, .09]);
  const birdLady = person([.32, .26, .2]);
  const cab = car([.85, .62, .08], 4.8);
  const limo = car([.88, .88, .86], 8.5);
  const pizza = add(box(.5, .08, .5, lam([.9, .88, .84]))); pizza.scale.setScalar(FIG);
  const brick = add(box(.4, .2, .2, lam([.5, .16, .1])));
  const bricks = Array.from({ length: 6 }, () => add(box(.5, .25, .25, lam([.5, .16, .1]))));
  const rope = add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 4), lam([.4, .32, .2])));
  const torch = new THREE.Mesh(new THREE.CircleGeometry(.7, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .95, .7), fog: false }));
  scene.add(torch);
  const alarm = new THREE.PointLight(new THREE.Color(1, .1, .1), 0, 40, 1); alarm.position.set(-115.5, 6, -93); scene.add(alarm);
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
  function update(sec, t){
    // the cab drifts in (0.5-5.5), Kevin out, drifts away (8-12)
    if (sec < 5.5) place(cab, along(CAB_IN, sst(.5, 5.5, sec)));
    else if (sec < 8) place(cab, along(CAB_IN, 1));
    else place(cab, sec > 12 ? null : along(CAB_OUT, sst(8, 12, sec)));
    // Kevin
    let kp = null, lift = 0;
    if (sec < 5.7) kp = null;
    else if (sec < 7.5) kp = along([[4, 19.6], [2, 21.5], [0, 24]], sst(5.7, 7.5, sec));
    else if (sec < 15) kp = null;
    else if (sec < 17.5) kp = along([[0, 24], [0, 21.5], [2, 19.8]], sst(15, 17.5, sec));
    else if (sec < 24.3) kp = null;                                                        // in the limo
    else if (sec < 25.6) kp = along([[-112, 93.2], [-116, 94.5], SHOP], sst(24.3, 25.6, sec));
    else if (sec < 29.5) kp = null;                                                        // in the shop
    else if (sec < 32.4) kp = along([SHOP, [-114, 94.6], [-84, 94.6]], sst(29.5, 32.4, sec));
    else if (sec < 34.8) kp = null;                                                        // off screen
    else if (sec < 37.7){ kp = along([[-84, 92], [-104, 91.5]], sst(34.8, 36.3, sec)); if (sec > 36.3) kp.head = 0; }
    else if (sec < 40.8) kp = along(CHASE, sst(37.7, 40.8, sec));
    else if (sec < 43) kp = null;                                                          // up through the house
    else if (sec < 49.5){ kp = { x: BROWN_X, y: 98, head: 0 }; lift = ROOF_Y + .5; }      // on the roof
    else if (sec < 51.5){ const k = sst(49.5, 51.5, sec); kp = { x: lerp(BROWN_X, -62, k), y: lerp(98, 84, k), head: PI }; lift = lerp(ROOF_Y, 0, k); }
    else kp = along(PARK_K, sst(51.5, 59.5, sec));
    fig(kevin, kp, t, lift, { bags: sec > 29.5 && sec < 34 ? 1 : 0 });
    // the limo drifts in (8.5-12), waits, takes Kevin round to the toy shop
    if (sec < 12) place(limo, sec < 8.5 ? null : along(LIMO_IN, sst(8.5, 12, sec)));
    else if (sec < 19.5) place(limo, along(LIMO_IN, 1));
    else if (sec < 24.2) place(limo, along(LIMO_GO, sst(19.5, 24.2, sec)));
    else if (sec < 27) place(limo, along(LIMO_GO, 1));
    else place(limo, sec > 29 ? null : along([[-112, 91.5], [-130, 89], [-160, 88]], sst(27, 29, sec)));
    // the driver gets out with the pizza (12.4), hands it over (16.3), back in
    if (sec > 12.2 && sec < 18.6){ const k = sst(12.2, 13, sec) * (1 - sst(17.6, 18.5, sec)); place(driver, { x: lerp(1, 0, k), y: lerp(18, 20.6, k), head: PI }); }
    else driver.visible = false;
    const pz = sec > 12.2 && sec < 16.3 && driver.visible ? driver : sec >= 16.3 && sec < 17.5 ? kevin.object : null;
    if (pz){ pizza.visible = true; pizza.position.copy(pz.position).add(new THREE.Vector3(0, 1.05 * FIG, .35)); } else pizza.visible = false;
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
    else if (sec > 37.5 && sec < 51.5){
      const k = sst(37.6, 41.5, sec);
      hp = along(CHASE_B, k); mp = along(CHASE_B.map(([x, y]) => [x - 1.2, y - 1]), Math.max(0, k - .06));
      if (k >= 1){ hp = { x: -72, y: 93, head: 0 }; mp = { x: -77, y: 93.4, head: 0 }; }
    }
    else if (sec >= 51.5){ hp = along(PARK_H, sst(52.4, 58, sec)); mp = along(PARK_H.map(([x, y]) => [x - 1.5, y + 1]), sst(53, 58.3, sec)); }
    fig(harry, hp, t); fig(marv, mp, t);
    // Marv hit at 47.6: falls flat, gets up at 51
    marv.object.rotation.z = sst(47.6, 48.2, sec) * (1 - sst(50.5, 51.5, sec)) * PI / 2;
    // torches in the dark shop
    torch.visible = sec > 33.9 && sec < 37.4;
    if (torch.visible) torch.position.set(-115.5 + Math.sin(sec * 2.3) * 2.6, 2.4, -96.3);
    // the brick through the middle window; the alarm
    if (sec > 36.4 && sec < 37.3){ const k = sst(36.4, 37.2, sec); brick.visible = true; brick.position.set(lerp(-104, WIN[0], k), 1.8 + Math.sin(k * PI) * 3, lerp(-91.5, -WIN[1], k)); }
    else brick.visible = false;
    const alarmOn = sec > 37.2 && sec < 46 && Math.sin(t * 14) > 0;
    alarm.intensity = alarmOn ? 60 : 0;
    // bricks from the roof onto the stoop
    bricks.forEach((b, i) => {
      const t0 = 45 + i * .5, k = (sec - t0) / .9;
      if (k < 0 || k > 3){ b.visible = false; return; }
      b.visible = true;
      const f = Math.min(1, k);
      b.position.set(lerp(BROWN_X, -78 + i * 1.3, f), lerp(ROOF_Y + .5, .2, f * f), -lerp(96.5, 93 + (i % 3) * .4, f));
    });
    // the rope from the roof down across the back street
    rope.visible = sec > 49 && sec < 56;
    if (rope.visible){
      const a = new THREE.Vector3(BROWN_X, ROOF_Y + .5, -98), b = new THREE.Vector3(-62, 0, -84);
      rope.position.copy(a).add(b).multiplyScalar(.5); rope.scale.y = a.distanceTo(b);
      rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    }
    // the bird lady and her pigeons, just past the bridge
    place(birdLady, sec > 48 ? { x: -47, y: -28, head: PI / 2 } : null);
    pigeons.forEach((p, i) => {
      if (sec < 48){ p.visible = false; return; }
      const a = i * 2.4 + t * (1 + (i % 3)), jx = Math.cos(i * 7.1) * 3, jy = Math.sin(i * 3.3) * 2;
      const k = sst(57.2 + (i % 10) * .05, 58.6, sec), r = lerp(2 + (i % 5) * .6, .9 + (i % 3) * .5, k);
      let x = lerp(-46, -37.5, k) + Math.cos(a) * r, y = lerp(-30.5, -26.2, k) + Math.sin(a) * r;
      let h = (k > 0 && k < 1 ? Math.sin(k * PI) * 7 : 0) + (k >= 1 ? 1.2 + (i % 5) * .45 + Math.abs(Math.sin(a * 3)) : .2);
      const g = sst(63.5 + (i % 12) * .08, 66.5, sec);
      if (g > 0){ x = lerp(x, -150 + jx * 4, g); y = lerp(y, -10 + jy * 6, g); h = lerp(h, 32 + (i % 7) * 2, Math.min(1, g * 1.6)); }
      p.visible = g < .98;
      p.position.set(x, h, -y); p.rotation.y = g > 0 ? -PI / 2.4 : a;
    });
    // the police to the park edge from both ends; the officers run in
    police.forEach((c, i) => {
      const [px, py, dir] = PARK_AT[i], t0 = 61 + (i % 3) * .45;
      place(c, sec > t0 ? along([[dir > 0 ? -160 : 160, py], [px, py]], sst(t0, t0 + 2.6, sec)) : null);
      const f = Math.sin(t * 14 + i) > 0;
      c.userData.bar[0].visible = f; c.userData.bar[1].visible = !f;
    });
    const on = sec > 61.5, fl = Math.sin(t * 14) > 0;
    blueL.intensity = on && !fl ? 120 : 0; redL.intensity = on && fl ? 100 : 0;
    cops.forEach((c, i) => {
      const [px, py] = PARK_AT[i % 6];
      const a = i / cops.length * PI * 2, ring = [-37.5 + Math.cos(a) * 4.5, -26.5 + Math.sin(a) * 3.5];
      const t0 = 63.8 + (i % 5) * .15;
      place(c, sec > t0 ? along([[px, py + 3], [-36, -3], [-37, -14], ring], sst(t0, t0 + 3.2, sec)) : null);
    });
    // the fireworks from 59.6, looping on the clock once lit
    fireworks.forEach(f => {
      const lit = sec > 59.6 + f.t0 * .3, lt = t + f.t0, k = ((lt % 4) + 4) % 4 / 4;
      f.pts.visible = lit;
      if (!lit) return;
      const pos = f.pts.geometry.attributes.position;
      for (let i = 0; i < f.dir.length; i++){ const v = f.dir[i], r = 14 * Math.sqrt(k); pos.setXYZ(i, f.at.x + v.x * r, f.at.y + v.y * r - 8 * k * k, f.at.z + v.z * r); }
      pos.needsUpdate = true; f.pts.material.opacity = 1 - k;
    });
    if (kevin.object.visible) kevinAt.copy(kevin.object.position).setY(0);
    else if (sec > 17.5 && sec < 24.3) kevinAt.copy(limo.position).setY(0);
    return { kevinAt, fireworks: sec > 59.6, alarm: alarmOn, shopLit: sec < 31.5, oursLit: sec > 40 };
  }
  return { update, vehicles: [cab, limo, ...police] };
}
