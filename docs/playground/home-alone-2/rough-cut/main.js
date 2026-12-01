// Home Alone 2: a rough cut in blocks. Plain shapes, stand-in figures, one fixed
// camera angle that slides and zooms between four framings, the script as a pure
// function of the video time (seconds). window.renderAt(sec) draws one frame.
// Map coordinates (scratchpad/ha2/map.py): x right, y away from the camera.
// three: x = map x, z = -map y, y up. Metres.
import * as THREE from 'three';

const DUR = 74;
const W2 = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const FIG = 1.5; // figures drawn half as big again, so they read in a wide frame

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 300, 900);
const camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 2000);

// ---- light
const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -180, right: 180, top: 180, bottom: -180, near: 1, far: 800 });
scene.add(sun, sun.target);

// ---- materials
const M = c => new THREE.MeshLambertMaterial({ color: c });
const mat = {
  snow: M(0xf1f1ee), street: M(0x9a9690), pave: M(0xcfcbc4), park: M(0xe6ede4), lawn: M(0xf7f8f4),
  pond: new THREE.MeshLambertMaterial({ color: 0xbfd9e6 }), wall: M(0x8f887d),
  plaza: M(0xe2c9a0), toy: M(0xd9917f), low: M(0xd8d3ca), block: M(0xb9b4ab), brown: M(0x8e5a40), nbr: M(0xb59a85),
  awning: M(0x9b2f2f), tree: M(0x6e5a48), fir: M(0x4f6b52),
};
const win = new THREE.MeshBasicMaterial({ color: 0x2c2f3a });
const winLit = new THREE.MeshBasicMaterial({ color: 0xffd58a });

function box(w, h, d, m, x, y, z, shadow = true){
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; scene.add(o); return o;
}
// a building from map rect, height h, with a grid of windows on the front (map y0 side)
const windows = [];
function bldg(x0, y0, x1, y1, h, m, { front = 'south', rows = 0, lit = .6, seed = 1 } = {}){
  box(x1 - x0, h, y1 - y0, m, (x0 + x1) / 2, h / 2, -(y0 + y1) / 2);
  if (!rows) return;
  let r = seed;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const w = x1 - x0, cols = Math.max(2, Math.floor(w / 4));
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++){
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2), win);
    q.position.set(x0 + (j + .5) * w / cols, 4 + i * (h - 6) / Math.max(1, rows - 1 || 1), -y0 + .05);
    scene.add(q); windows.push({ q, on: rnd() < lit ? rnd() : 2 });
  }
}

// ---- ground: snow, streets, pavements, park
const plane = (w, d, m, x, z, y = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; scene.add(o); return o; };
plane(1600, 1600, mat.snow, 0, -60, -.05);
plane(260, 20, mat.street, -5, -10);                // the avenue (map y 0..20)
plane(260, 15, mat.street, -5, -87.5);              // back street (y 80..95)
plane(15, 75, mat.street, 47.5, -57.5);             // cross street right
plane(15, 60, mat.street, -54.5, -50);              // cross street left
plane(260, 3, mat.pave, -5, -21.5, .02);
plane(270, 3.5, mat.pave, -5, -94.75, .02);          // back-street pavement (y 93..96.5)
plane(260, 72, mat.park, -5, 39, .01);               // the park (y -75..-3)
const lawn = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mat.lawn); lawn.rotation.x = -Math.PI / 2; lawn.scale.set(30, 17, 1); lawn.position.set(-88, .03, 42); scene.add(lawn);
const pondShape = new THREE.Shape([[-27, -75], [-27, -63], [2, -49], [48, -44], [74, -51], [104, -75]].map(([x, y]) => new THREE.Vector2(x, y)));
const pond = new THREE.Mesh(new THREE.ShapeGeometry(pondShape), mat.pond); pond.rotation.x = -Math.PI / 2; pond.position.y = .04; scene.add(pond);
// park wall with two gates
for (const [a, b] of [[-135, -42], [-30, 54], [64, 125]]) box(b - a, 1.2, .8, mat.wall, (a + b) / 2, .6, 3.5);
// trees: bare in the park, a few firs
let tr = 7; const trnd = () => (tr = (tr * 9301 + 49297) % 233280) / 233280;
for (let i = 0; i < 140; i++){
  const x = -132 + trnd() * 254, y = -72 + trnd() * 64;
  if (((x + 88) / 31) ** 2 + ((y + 42) / 19) ** 2 < 1) continue;
  if (y < -42 && x > -30 && x < 108) continue;
  if (x > 50 && x < 66 && y > -30) continue;
  if (x > -62 && x < -14 && y > -44 && y < -4) continue;    // clear round the bridge and the bench
  if (x > -82 && x < -40 && y > -44 && y < -30) continue;   // and Kevin's run to the lawn
  const fir = trnd() < .25, h = 7 + trnd() * 6;
  if (fir){ const c = new THREE.Mesh(new THREE.ConeGeometry(2.4, h, 8), mat.fir); c.position.set(x, h / 2, -y); c.castShadow = true; scene.add(c); }
  else { box(.6, h * .6, .6, mat.tree, x, h * .3, -y); const s = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), new THREE.MeshLambertMaterial({ color: 0x8a7a68, transparent: true, opacity: .55 })); s.position.set(x, h * .7, -y); scene.add(s); }
}
// lamp posts along the wall
const lamps = [];
for (let x = -125; x <= 120; x += 18){ box(.3, 5, .3, mat.wall, x, 2.5, 5.5); const b = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0x555555 })); b.position.set(x, 5.2, 5.5); scene.add(b); lamps.push(b); }
// the bridge Kevin runs under: a stone arch carrying the top path over his
box(16, 1, 5, mat.wall, -38, 4.1, 20); box(3, 3.6, 5, mat.wall, -44.5, 1.8, 20); box(3, 3.6, 5, mat.wall, -31.5, 1.8, 20);
plane(5, 34, mat.pave, -38, 19, .02);                                  // the path from the gate, under the bridge
// the bird lady's bench, just past the bridge
box(4, .8, 1.2, M(0x6b5540), -47, .4, 29.5);

// ---- buildings
bldg(-44, 24, 38, 79, 76, mat.plaza, { rows: 17, lit: .7, seed: 3 });            // the Plaza
box(12, .6, 4, mat.awning, 0, 5, -22);                                            // the awning
for (const x of [-14, -10, 10, 14]){ box(.2, 7, .2, mat.wall, x, 8.5, -24.5); box(1.8, 1.1, .05, M(x < 0 ? 0x2f4f8f : 0xb33a3a), x + .9, 11.2, -24.5); }
// the back street, left of the Plaza: the toy shop, then three doors down the brownstone
bldg(-132, 96.5, -100, 124, 16, mat.toy, { rows: 2, lit: 0, seed: 5 });           // the toy shop
const shopWin = [];
for (const x of [-125.5, -115.5, -105.5]){ const q = new THREE.Mesh(new THREE.PlaneGeometry(7, 4.2), winLit.clone()); q.position.set(x, 2.6, -96.4); scene.add(q); shopWin.push(q); }
const HOUSE = [-98, -88.6, -79.2, -69.8, -60.4, -51];
for (let i = 0; i < 5; i++){
  const ours = i === 2;
  bldg(HOUSE[i], 96.5, HOUSE[i + 1] - .5, 118, ours ? 17 : 15 + (i % 2), ours ? mat.brown : mat.nbr, { rows: 4, lit: ours ? 0 : .6, seed: 20 + i });
  box(3.5, 1.6, 2.5, ours ? mat.brown : mat.nbr, (HOUSE[i] + HOUSE[i + 1]) / 2, .8, -95.3);  // stoops
}
const BROWN_X = (HOUSE[2] + HOUSE[3]) / 2;   // -74.5
bldg(-135, 24, -66, 76, 6, mat.low, { rows: 1, lit: .3, seed: 7 });               // low buildings in front
bldg(-48, 96.5, 30, 124, 34, mat.block, { rows: 7, seed: 9 });
bldg(34, 96.5, 70, 124, 30, mat.block, { rows: 6, seed: 10 });
bldg(74, 96.5, 110, 124, 38, mat.block, { rows: 8, seed: 11 });
bldg(59, 60, 125, 78, 28, mat.block, { rows: 6, seed: 12 });
const xs = [59, 69, 79, 89, 99, 109, 119];
for (let i = 0; i < 6; i++){ bldg(xs[i], 24, xs[i + 1] - .6, 56, 15 + (i % 2), mat.nbr, { rows: 4, lit: .6, seed: 30 + i }); box(4, 1.6, 3, mat.nbr, xs[i] + 5, .8, -22.5); }
// the brownstone's windows light up at dusk (the traps are set)
const brownWin = windows.filter(w => w.q.position.x > HOUSE[2] && w.q.position.x < HOUSE[3] && w.q.position.z < -90);
// skyline far behind
for (let i = 0; i < 26; i++){ const x = -300 + i * 24, h = 40 + ((i * 37) % 60); box(20, h, 20, M(0xa7b0bd), x, h / 2, -180 - (i % 3) * 25, false); }

// ---- the cast: capsules (people), boxes (vehicles)
function person(col, h = 1.75){
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.28 * h / 1.75, h - .56 * h / 1.75, 4, 8), M(col));
  body.position.y = h / 2; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.16 * h / 1.75, 8, 6), M(0xe8c4a8)); head.position.y = h - .05; g.add(head);
  g.scale.setScalar(FIG); scene.add(g); return g;
}
function car(col, len, w = 2, h = 1.5){
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h * .55, len), M(col)); b.position.y = h * .45; b.castShadow = true; g.add(b);
  const t = new THREE.Mesh(new THREE.BoxGeometry(w * .9, h * .4, len * .5), M(col)); t.position.y = h * .9; g.add(t);
  const head = new THREE.Mesh(new THREE.BoxGeometry(w * .8, .25, .1), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); head.position.set(0, h * .45, len / 2); g.add(head);
  g.userData.lamp = head;
  scene.add(g); return g;
}
const kevin = person(0xd62828, 1.25);
const harry = person(0x3b3b46), marv = person(0x4a5a3c, 1.9);
const birdLady = person(0x6b5a4a);
const driver = person(0x1b1b22);
const bellboy = person(0xa8322d);
const cab = car(0xf2c12e, 4.8);
const limo = car(0xf4f4f2, 8.5);
const pizza = box(.5, .08, .5, M(0xffffff), 0, -10, 0); pizza.scale.setScalar(FIG);
const bag = box(.35, .45, .2, M(0x2b6cb0), 0, -10, 0); bag.scale.setScalar(FIG);
const torch = new THREE.Mesh(new THREE.CircleGeometry(.9, 12), new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true })); scene.add(torch);
const alarm = new THREE.PointLight(0xff2020, 0, 40); alarm.position.set(-115.5, 6, -93); scene.add(alarm);
const brickThrow = box(.4, .2, .2, M(0xa63b2a), 0, -10, 0);
const bricks = Array.from({ length: 6 }, () => box(.5, .25, .25, M(0xa63b2a), 0, -10, 0));
const rope = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1, 4), M(0x6b5a40)); scene.add(rope);
// police: six cars to the park's edge from both ends, light bars flashing; ten officers run in
const PARK_AT = [[-112, 4, 1], [-97, 4, 1], [-82, 4, 1], [-20, 4, -1], [-6, 4, -1], [8, 4, -1]];
const police = PARK_AT.map(() => { const c = car(0x1d2b4a, 5); const r = box(.7, .25, .4, new THREE.MeshBasicMaterial({ color: 0xff2020 }), -.4, 1.75, 0, false); const b = box(.7, .25, .4, new THREE.MeshBasicMaterial({ color: 0x2050ff }), .4, 1.75, 0, false); scene.remove(r, b); c.add(r, b); c.userData.bar = [r, b]; return c; });
const blue = new THREE.PointLight(0x3060ff, 0, 90); const red = new THREE.PointLight(0xff3030, 0, 90); scene.add(blue, red);
const cops = Array.from({ length: 10 }, () => person(0x1f2f5a, 1.8));
// the crowd outside the Plaza, walking up and down on the clock
const crowdCols = [0x3e6d8e, 0x7a5c3e, 0x4d7a4f, 0x8b6aa8, 0x2b2b33, 0xc08a3e, 0x5f6f7f, 0x9a4f6a];
const crowd = Array.from({ length: 22 }, (_, i) => {
  const p = person(crowdCols[i % crowdCols.length], 1.6 + (i % 3) * .1);
  const prop = i % 4 === 0 ? box(.6, .5, .3, M(0x5a4a3a), 0, -10, 0) : i % 4 === 1 ? box(.45, .45, .45, M([0xc0392b, 0x2e8b57, 0xd4a017][i % 3]), 0, -10, 0) : null;
  const dog = i % 5 === 2 ? box(.3, .35, .8, M(0xc49a5a), 0, -10, 0) : null;
  return { p, prop, dog, x0: -60 + (i * 53) % 130, dir: i % 2 ? 1 : -1, sp: 1 + (i % 4) * .2, lane: 21 + (i % 3) * .8 };
});
// pigeons and fireworks
const pigeons = Array.from({ length: 60 }, () => box(.6, .4, .8, M(0x8a92a0), 0, -10, 0, false));
const fwMat = new THREE.PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, depthWrite: false });
const fireworks = Array.from({ length: 5 }, (_, i) => {
  const n = 160, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dir = [];
  const c = new THREE.Color().setHSL((i * .21) % 1, .9, .6);
  for (let k = 0; k < n; k++){ const v = new THREE.Vector3().randomDirection(); dir.push(v); col.set([c.r, c.g, c.b], k * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(g, fwMat.clone()); scene.add(pts);
  return { pts, dir, at: W2(-104 + i * 11, -44 + (i % 2) * 8, 22 + (i % 3) * 8), t0: i * 1.3 };
});

// ---- paths (map coords) and walking along them
function along(pts, u){
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++){ const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  let s = Math.max(0, Math.min(1, u)) * L;
  for (let i = 0; i < seg.length; i++){
    if (s <= seg[i] || i === seg.length - 1){
      const k = seg[i] ? Math.min(1, s / seg[i]) : 0, a = pts[i], b = pts[i + 1];
      return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), head: Math.atan2(b[0] - a[0], -(b[1] - a[1])) };
    }
    s -= seg[i];
  }
}
function place(o, p, hide = false, lift = 0){ if (!p || hide){ o.visible = false; return; } o.visible = true; o.position.set(p.x, lift, -p.y); o.rotation.y = p.head ?? 0; }
const hideAll = (...os) => os.forEach(o => (o.visible = false));
function walkBob(o, t){ o.children[0] && (o.children[0].position.y = o.children[0].geometry.parameters.length / 2 + .28 + Math.abs(Math.sin(t * 9)) * .05); }

// cars drift from their lane to the kerb (and back out) over about 30 m, not a sharp turn
const drift = (x0, x1, y0, y1, a, b) => { const p = []; for (let k = 0; k <= 60; k++){ const x = lerp(x0, x1, k / 60); p.push([x, lerp(y0, y1, sst(a, b, x))]); } return p; };
const CAB_IN = drift(150, 4, 13, 18, 38, 4), CAB_OUT = drift(4, -150, 18, 13, 4, -26);
const LIMO_IN = drift(150, 2, 13, 18, 36, 2);
const LIMO_GO = [...drift(2, -40, 18, 13, 2, -26), [-47, 16], [-51, 23], [-51, 84], [-56, 88], [-64, 88], ...drift(-66, -112, 88, 91.5, -84, -112)];
const SHOP = [-116, 96.6], WIN = [-115.5, 96.5];
const BURG_IN = [[-145, 94], [-122, 94.2], SHOP];
const CHASE = [[-104, 91.5], [-90, 92.8], [-78, 94], [BROWN_X, 96.6]];
const CHASE_B = [WIN, [-112, 93.5], [-90, 93.2], [-80, 93]];
const PARK_K = [[-62, 84], [-55, 80], [-55, 3], [-38, -3], [-38, -22], [-44, -32], [-74, -40]];
const PARK_H = [[-62, 84], [-56, 80], [-56, 3], [-39, -3], [-38, -22], [-37.5, -26]];

// ---- light: N (0 dawn .. 1 night) from the time
const NK = [[0, 0], [8, .15], [19, .3], [27, .45], [31.5, .58], [36, .7], [44, .85], [52, 1], [DUR, 1]];
function N(sec){ for (let i = 1; i < NK.length; i++) if (sec <= NK[i][0]) return lerp(NK[i - 1][1], NK[i][1], (sec - NK[i - 1][0]) / (NK[i][0] - NK[i - 1][0])); return 1; }
const C = h => new THREE.Color(h);
const SKY = [[0, C(0x7f8fb8)], [.1, C(0xf2c79a)], [.3, C(0xdfe9f2)], [.5, C(0xe8d6c0)], [.62, C(0xe8946a)], [.72, C(0x5a4f7c)], [.85, C(0x1c2442)], [1, C(0x0d1226)]];
const colAt = (keys, n) => { for (let i = 1; i < keys.length; i++) if (n <= keys[i][0]) return keys[i - 1][1].clone().lerp(keys[i][1], (n - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return keys.at(-1)[1].clone(); };

// ---- the camera: one angle (a touch left, looking down 30 degrees), four framings
const AZ = -12 * Math.PI / 180, EL = 30 * Math.PI / 180;
const DIR = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));
// The shots, like an edit: wide to set each place up, close in on the action. Each
// shot is [move starts, arrives, target, width to fit in metres (16:9)]; the target
// is [map x, map y, height] or 'K' (follow Kevin). Between shots the camera eases
// across, pulling back when the move is long so it never loses the scene.
const SHOTS = [
  [0, 0, [-2, 22, 20], 150],              // wide: the Plaza at dawn
  [1.5, 3.5, [10, 17, 1.5], 46],          // close: the cab drifts in to the kerb, Kevin out
  [7.5, 9.5, [-2, 18, 4], 95],            // the pavement fills
  [10.5, 12, [3, 18, 1.5], 34],           // close: the limo, the driver with the pizza
  [18.8, 20.3, 'K', 60],                  // follow the limo round to the back street
  [23.5, 25, [-114, 93, 2.5], 38],        // close: Kevin into the toy shop
  [28.6, 29.8, [-112, 94, 3], 52],        // Kevin out and away; lights off; Harry and Marv slip in
  [34.8, 35.6, [-109, 93, 2], 34],        // close: Kevin back, the brick
  [37.6, 38.4, 'K', 44],                  // follow the chase, three doors down
  [41, 42.2, [BROWN_X, 96, 6], 48],       // the brownstone
  [44.6, 45.4, [BROWN_X, 94, 4], 30],     // close: bricks from the roof, Marv down
  [49, 49.8, [-68, 90, 6], 44],           // the rope
  [51.3, 52.1, 'K', 48],                  // follow Kevin to the park
  [57.6, 58.4, [-40, -25, 1.5], 34],      // close: the bridge, the pigeons on the burglars
  [59.3, 60.1, [-76, -40, 12], 72],        // Kevin at the lawn: fireworks
  [61.3, 63.3, [-52, -12, 8], 160],       // wide: the police arrive, fireworks
];
let kevinAt = new THREE.Vector3(0, 0, -17);
function camAt(sec, asp){
  const tgt = s => s === 'K' ? kevinAt.clone().setY(1.5) : W2(s[0], s[1], s[2]);
  let i = 0; while (i + 1 < SHOTS.length && sec >= SHOTS[i + 1][0]) i++;
  const [, , tb, wb] = SHOTS[i], [t0, t1] = SHOTS[i];
  const prev = SHOTS[Math.max(0, i - 1)];
  const k = i ? sst(t0, t1, sec) : 1;
  const A = tgt(prev[2]), B = tgt(tb), ta = A.clone().lerp(B, k);
  let w = lerp(prev[3], wb, k);
  const far = A.distanceTo(B) * .9;
  if (far > w) w += (far - w) * Math.sin(Math.PI * k);
  const tanH = Math.tan(15 * Math.PI / 180) * asp;
  // a tall screen fits 60% of the width on wide shots and 85% on close ones
  const fit = asp < 1 ? w * lerp(.85, .6, sst(40, 120, w)) : w;
  const dist = fit / (2 * tanH);
  camera.position.copy(ta).addScaledVector(DIR, dist); camera.lookAt(ta);
}

// ---- captions
const CAPS = [
  [0, 'Dawn · a yellow cab drifts in to the Plaza; Kevin gets out'],
  [8, 'Morning · the pavement fills: bellboys, guests, dog walkers, shoppers'],
  [11, 'A white limo pulls up; the driver gets out with a pizza box'],
  [15, 'Kevin takes the pizza and gets in'],
  [19.5, 'Midday · round to the toy shop on the back street'],
  [24, 'Afternoon · Kevin goes in'],
  [29.5, 'Sunset · Kevin comes out with his shopping and heads off'],
  [31.5, 'The shop closes. Harry and Marv slip in'],
  [33.8, 'Torches in the dark shop'],
  [35, 'Kevin comes back and throws a brick through the window'],
  [37.5, 'The alarm. They climb out after him, three doors down to the brownstone'],
  [44.5, 'Night · bricks from the roof'],
  [47.5, 'Marv goes down'],
  [49.3, 'Kevin slides down a rope and runs for the park'],
  [55, 'Under the bridge, past the bird lady'],
  [57.6, 'Her pigeons stop the burglars'],
  [59.3, 'Kevin sets off the fireworks'],
  [61.3, 'The fireworks bring the police'],
  [64, 'The police run in'],
];

// ---- one frame
window.renderAt = function (sec, w, h){
  if (renderer.domElement.width !== w || renderer.domElement.height !== h){ renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const n = N(sec), night = sst(.6, .85, n), t = sec;
  // light
  const sky = colAt(SKY, n); scene.background = sky; scene.fog.color = sky;
  const sunA = lerp(.15, 1.1, Math.sin(Math.min(1, n / .7) * Math.PI) ** .6) * (1 - night * .85);
  const az = lerp(-1.2, 1.4, Math.min(1, n / .7));
  sun.position.set(Math.sin(az) * 300, 40 + Math.sin(Math.min(1, n / .7) * Math.PI) * 260, 120); sun.target.position.set(0, 0, -30);
  sun.intensity = 2.2 * sunA + .25 * night;
  sun.color = n < .1 ? C(0xffc59a) : n > .55 ? C(0xff9a62).lerp(C(0x8fa4ff), night) : C(0xffffff);
  hemi.intensity = lerp(1.1, .35, night); hemi.color = C(0xffffff).lerp(C(0x6f7fbf), night);
  // windows: a few still on at dawn, most on after sunset
  for (const wnd of windows) wnd.q.material = (wnd.on < 2 && (n < .04 * wnd.on || n > .55 + wnd.on * .25)) ? winLit : win;
  for (const l of lamps) l.material.color.set(n < .06 || n > .58 ? 0xffd58a : 0x555555);
  // the toy shop: lit by day, dark once it closes (31.5)
  for (const q of shopWin) q.material.color.set(sec < 31.5 ? 0xffd58a : 0x23262f);
  for (const wnd of brownWin) wnd.q.material = sec > 40 ? winLit : win;

  // the cab drifts in (0.5-5.5), Kevin out, drifts away (8-12)
  if (sec < 5.5) place(cab, along(CAB_IN, sst(.5, 5.5, sec)));
  else if (sec < 8) place(cab, along(CAB_IN, 1));
  else place(cab, along(CAB_OUT, sst(8, 12, sec)), sec > 12);
  // Kevin
  let kp = null, kHide = false;
  if (sec < 5.7) kHide = true;
  else if (sec < 7.5) kp = along([[4, 19.6], [2, 21.5], [0, 24]], sst(5.7, 7.5, sec));
  else if (sec < 15) kHide = true;
  else if (sec < 17.5) kp = along([[0, 24], [0, 21.5], [2, 19.8]], sst(15, 17.5, sec));
  else if (sec < 24.3) kHide = true;                                                     // in the limo
  else if (sec < 25.6) kp = along([[-112, 93.2], [-116, 94.5], SHOP], sst(24.3, 25.6, sec));
  else if (sec < 29.5) kHide = true;                                                     // in the shop
  else if (sec < 32.4) kp = along([SHOP, [-114, 94.6], [-84, 94.6]], sst(29.5, 32.4, sec)); // off to the right
  else if (sec < 34.8) kHide = true;                                                     // off screen
  else if (sec < 37.7){ kp = along([[-84, 92], [-104, 91.5]], sst(34.8, 36.3, sec)); if (sec > 36.3) kp.head = 0; }
  else if (sec < 40.8) kp = along(CHASE, sst(37.7, 40.8, sec));
  else if (sec < 43) kHide = true;                                                       // up through the house
  else if (sec < 49.5) kp = { x: BROWN_X, y: 98, head: 0, lift: 17 };                    // on the roof
  else if (sec < 51.5){ const k = sst(49.5, 51.5, sec); kp = { x: lerp(BROWN_X, -62, k), y: lerp(98, 84, k), head: Math.PI, lift: lerp(17, 0, k) }; }
  else kp = along(PARK_K, sst(51.5, 59.5, sec));
  place(kevin, kp, kHide, kp?.lift || 0);
  // the limo drifts in (8.5-12), waits, takes Kevin round to the toy shop (19.5-24.2), waits, goes
  if (sec < 12) place(limo, along(LIMO_IN, sst(8.5, 12, sec)), sec < 8.5);
  else if (sec < 19.5) place(limo, along(LIMO_IN, 1));
  else if (sec < 24.2) place(limo, along(LIMO_GO, sst(19.5, 24.2, sec)));
  else if (sec < 27) place(limo, along(LIMO_GO, 1));
  else place(limo, along([[-112, 91.5], [-130, 89], [-160, 88]], sst(27, 29, sec)), sec > 29);
  // the driver gets out with the pizza (12.4), hands it over (16.3), back in (18.3)
  if (sec > 12.2 && sec < 18.6){ const k = sst(12.2, 13, sec) * (1 - sst(17.6, 18.5, sec)); place(driver, { x: lerp(1, 0, k), y: lerp(18, 20.6, k), head: Math.PI }); }
  else driver.visible = false;
  const pz = sec > 12.2 && sec < 16.3 && driver.visible ? driver : sec >= 16.3 && sec < 17.5 ? kevin : null;
  if (pz){ pizza.visible = true; pizza.position.copy(pz.position).add(new THREE.Vector3(0, 1.1 * FIG, .35)); } else pizza.visible = false;
  if (kevin.visible && sec > 29.5 && sec < 37){ bag.visible = true; bag.position.copy(kevin.position).add(new THREE.Vector3(.4, .55 * FIG, 0)); } else bag.visible = false;
  // the bellboy by the door
  place(bellboy, { x: sec < 7.6 ? 6 : 9, y: 22.2, head: sec < 7.6 ? 0 : Math.PI / 2 });
  // the crowd: out after dawn, gone by sunset
  const out = sst(5, 9, sec) * (1 - sst(27, 31, sec));
  crowd.forEach((c, i) => {
    const on = out > (i / crowd.length) * .9 + .05;
    const span = 160, x = ((c.x0 + c.dir * c.sp * t * 1.3 + 80) % span + span) % span - 80;
    place(c.p, on ? { x, y: c.lane, head: c.dir > 0 ? Math.PI / 2 : -Math.PI / 2 } : null);
    if (c.prop){ c.prop.visible = c.p.visible; c.prop.position.copy(c.p.position).add(new THREE.Vector3(0, .6 * FIG, .45)); }
    if (c.dog){ c.dog.visible = c.p.visible; c.dog.position.copy(c.p.position).add(new THREE.Vector3(c.dir * 1.6, .2, .8)); c.dog.rotation.y = c.p.rotation.y; }
  });
  // Harry and Marv: slip in as the lights go off (31.6-33.8); out of the window after the
  // brick (37.6); three doors down; Marv down (47.6); after Kevin to the park; stopped at the bridge
  let hp = null, mp = null;
  if (sec > 31.6 && sec < 33.9){ hp = along(BURG_IN, sst(31.6, 33.6, sec)); mp = along(BURG_IN.map(([x, y]) => [x - 2.5, y - .4]), sst(31.9, 33.9, sec)); }
  else if (sec > 37.5 && sec < 51.5){ const k = sst(37.6, 41.5, sec); hp = along(CHASE_B, k); mp = along(CHASE_B.map(([x, y]) => [x - 1.2, y - 1]), Math.max(0, k - .06)); if (k >= 1){ hp = { x: -72, y: 93, head: 0 }; mp = { x: -77, y: 93.4, head: 0 }; } }
  else if (sec >= 51.5){ hp = along(PARK_H, sst(52.4, 58, sec)); mp = along(PARK_H.map(([x, y]) => [x - 1.5, y + 1]), sst(53, 58.3, sec)); }
  place(harry, hp); place(marv, mp);
  // Marv hit at 47.6: falls flat, gets up at 51
  const fall = sst(47.6, 48.2, sec) * (1 - sst(50.5, 51.5, sec));
  marv.rotation.z = fall * Math.PI / 2;
  // torches moving behind the dark windows
  torch.visible = sec > 33.9 && sec < 37.4;
  if (torch.visible){ torch.position.set(-115.5 + Math.sin(sec * 2.3) * 11, 2.4, -96.35); torch.material.opacity = .7 + Math.sin(sec * 11) * .2; }
  // the brick, thrown from outside through the middle window (36.4-37.2); the alarm
  if (sec > 36.4 && sec < 37.3){ const k = sst(36.4, 37.2, sec); brickThrow.visible = true; brickThrow.position.set(lerp(-104, WIN[0], k), 1.8 + Math.sin(k * Math.PI) * 3, lerp(-91.5, -WIN[1], k)); } else brickThrow.visible = false;
  alarm.intensity = sec > 37.2 && sec < 46 ? (Math.sin(sec * 14) > 0 ? 120 : 0) : 0;
  if (sec > 37.2) shopWin[1].material.color.set(Math.sin(sec * 14) > 0 && sec < 46 ? 0xff3a3a : 0x23262f);
  // bricks from the roof onto the stoop (45-48)
  bricks.forEach((b, i) => {
    const t0 = 45 + i * .5, k = (sec - t0) / .9;
    if (k < 0 || k > 3){ b.visible = false; return; }
    b.visible = true;
    const f = Math.min(1, k);
    b.position.set(lerp(BROWN_X, -78 + i * 1.3, f), lerp(17.5, .2, f * f), -lerp(96.5, 93 + (i % 3) * .4, f));
  });
  // the rope from the roof down across the back street
  const ropeOn = sec > 49 && sec < 56;
  rope.visible = ropeOn;
  if (ropeOn){ const a = new THREE.Vector3(BROWN_X, 17.5, -98), b = new THREE.Vector3(-62, 0, -84); rope.position.copy(a).add(b).multiplyScalar(.5); rope.scale.y = a.distanceTo(b); rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }
  // the bird lady and her pigeons, just past the bridge
  place(birdLady, sec > 48 ? { x: -47, y: -28, head: Math.PI / 2 } : null);
  pigeons.forEach((p, i) => {
    if (sec < 48 || sec > 68){ p.visible = false; return; }
    p.visible = true;
    const a = i * 2.4 + sec * (1 + (i % 3)), jx = Math.cos(i * 7.1) * 3, jy = Math.sin(i * 3.3) * 2;
    const k = sst(57.2 + (i % 10) * .05, 58.6, sec), r = lerp(2 + (i % 5) * .6, .9 + (i % 3) * .5, k);
    let x = lerp(-46, -37.5, k) + Math.cos(a) * r, y = lerp(-30.5, -26.2, k) + Math.sin(a) * r;
    let hgt = (k > 0 && k < 1 ? Math.sin(k * Math.PI) * 7 : 0) + (k >= 1 ? 1.2 + (i % 5) * .45 + Math.abs(Math.sin(a * 3)) : .2);
    const g = sst(63.5 + (i % 12) * .08, 67.5, sec);
    if (g > 0){ x = lerp(x, -150 + jx * 4, g); y = lerp(y, -10 + jy * 6, g); hgt = lerp(hgt, 32 + (i % 7) * 2, Math.min(1, g * 1.6)); }
    p.position.set(x, hgt, -y); p.rotation.y = g > 0 ? -Math.PI / 2.4 : a;
  });
  // the fireworks (from 59.6, looping) bring the police: cars to the park edge from both
  // ends (61-64), officers in through the gate to the burglars (64-67)
  police.forEach((c, i) => {
    const [px, py, dir] = PARK_AT[i], t0 = 61 + (i % 3) * .45;
    place(c, sec > t0 ? along([[dir > 0 ? -160 : 160, py], [px, py]], sst(t0, t0 + 2.6, sec)) : null);
    const f = Math.sin(sec * 14 + i) > 0;
    c.userData.bar[0].material.color.set(f ? 0xff2020 : 0x401010); c.userData.bar[1].material.color.set(f ? 0x101840 : 0x2050ff);
  });
  const on = sec > 61.5, fl = Math.sin(sec * 14) > 0;
  blue.intensity = on && !fl ? 260 : 0; red.intensity = on && fl ? 220 : 0;
  blue.position.set(-10, 4, -2); red.position.set(-95, 4, -2);
  cops.forEach((c, i) => {
    const [px, py] = PARK_AT[i % 6];
    const a = i / cops.length * Math.PI * 2, ring = [-37.5 + Math.cos(a) * 4.5, -26.5 + Math.sin(a) * 3.5];
    const t0 = 63.8 + (i % 5) * .15;
    place(c, sec > t0 ? along([[px, py + 3], [-36, -3], [-37, -14], ring], sst(t0, t0 + 3.2, sec)) : null);
  });
  // vehicle lamps at night
  for (const v of [cab, limo, ...police]) v.userData.lamp.material.color.set(n > .55 || n < .05 ? 0xfff3c4 : 0x888888);
  fireworks.forEach(f => {
    const lt = sec - 59.6 - f.t0, k = ((lt % 4) + 4) % 4 / 4;
    f.pts.visible = lt > 0;
    const pos = f.pts.geometry.attributes.position;
    for (let i = 0; i < f.dir.length; i++){ const v = f.dir[i]; const r = 14 * Math.sqrt(k); pos.setXYZ(i, f.at.x + v.x * r, f.at.y + v.y * r - 8 * k * k, f.at.z + v.z * r); }
    pos.needsUpdate = true; f.pts.material.opacity = 1 - k;
  });

  if (kevin.visible) kevinAt.copy(kevin.position).setY(0); else if (sec > 17.5 && sec < 24.3) kevinAt.copy(limo.position);
  camAt(sec, w / h);
  renderer.render(scene, camera);
  let cap = CAPS[0][1]; for (const c of CAPS) if (sec >= c[0]) cap = c[1];
  document.getElementById('cap').textContent = cap;
  document.getElementById('clock').textContent = `${sec.toFixed(1)}s`;
};
window.DUR = DUR;
