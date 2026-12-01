// Home Alone 2: the block, in plain shapes for now (playbook step 3: block out
// the ground and the main building, then lock the cameras). Laid out from
// docs/playground/home-alone-2/map.py, the same coordinates as the rough cut:
// map x right, map y away from the camera; three x = map x, z = -map y,
// metres. Only the fronts matter: the camera never goes round the back.
import * as THREE from 'three';

const PI = Math.PI;
export const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

// the houses on the back street: five brownstones, ours is the third
export const HOUSE = [-98, -88.6, -79.2, -69.8, -60.4, -51];
export const BROWN_X = (HOUSE[2] + HOUSE[3]) / 2;   // -74.5
export const SHOP = [-116, 96.6];                   // the toy shop's door
export const WIN = [-115.5, 96.5];                  // the window the brick goes through
export const ROOF_Y = 17;                           // our brownstone's roof
// our brownstone's front: the window grid (4 floors by 3), the rope down
// the front from the roof, the scaffold under it, the builders' chute
export const OURS = { x0: HOUSE[2], x1: HOUSE[3] - .5, rows: 4, cols: 3, from: 3, top: 3, ww: 1.4, wh: 2.2 };
export const winAt = (r, c) => {
  const w = OURS.x1 - OURS.x0, step = (ROOF_Y - OURS.from - OURS.top) / (OURS.rows - 1);
  return { x: OURS.x0 + (c + .5) * w / OURS.cols, y: OURS.from + r * step };
};
export const ROPE = { x: -71.2, y: 95.1 };            // map x, y: just clear of the scaffold's deck
export const SCAF = { x0: -73, x1: -69.6, y0: 95.3, y1: 96.5, deck: 3.2 };

export function createMaterials(){
  const M = {
    snow: lam([.84, .87, .93]), road: lam([.36, .36, .38]), pave: lam([.66, .66, .67]),
    park: lam([.8, .84, .86]), lawn: lam([.88, .9, .93]), pond: lam([.55, .66, .78]),
    wall: lam([.5, .47, .42]), stone: lam([.6, .56, .5]),
    plaza: lam([.82, .76, .64]), mansard: lam([.33, .48, .44]), canopy: lam([.55, .08, .07]),
    toy: lam([.62, .2, .16]), toyTrim: lam([.85, .8, .7]),
    brown: lam([.38, .22, .15]), nbr: lam([.46, .3, .22]), stoop: lam([.34, .2, .14]),
    low: lam([.62, .58, .52]), block: lam([.56, .54, .52]), far: lam([.5, .54, .6]),
    trunk: lam([.24, .2, .17]), crown: lam([.42, .38, .34]), fir: lam([.17, .26, .2]),
    iron: lam([.08, .08, .09]), bench: lam([.3, .22, .15]),
    flagR: lam([.6, .1, .1]), flagB: lam([.12, .2, .45]),
    win: lam([.06, .07, .1]),
  };
  // the windows: dark glass by day; lit ones in four lots that come on one
  // after another through the evening (and the last few off at dawn)
  M.lit = [0, 1, 2, 3].map(() => lam([.06, .07, .1], { emissive: new THREE.Color(0, 0, 0) }));
  M.shop = lam([.1, .09, .08], { emissive: new THREE.Color(0, 0, 0) });
  // our brownstone's windows, one each, so the rooms light one by one
  M.ours = Array.from({ length: 12 }, () => lam([.06, .07, .1], { emissive: new THREE.Color(0, 0, 0) }));
  M.scaf = lam([.62, .62, .64]); M.plank = lam([.5, .38, .24]);
  M.chute = lam([.36, .3, .22]); M.skip = lam([.55, .38, .1]);
  M.lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, .3, .3) });
  return M;
}

export function buildBlock(ctx){
  const { b, M } = ctx;
  // ---------------------------------------------------------------- ground
  const ground = (x0, x1, y0, y1, m, h = 0) => b.box(m, x0, x1, h - .1, h, -y1, -y0);
  ground(-700, 700, -500, 700, M.snow, -.04);
  ground(-135, 125, 0, 20, M.road);                    // the avenue
  ground(-140, 130, 80, 95, M.road);                   // the back street
  ground(40, 55, 20, 95, M.road);                      // the side street right
  ground(-62, -47, 20, 80, M.road);                    // the side street left
  ground(-135, 125, 20, 24, M.pave, .02);              // the Plaza's pavement
  ground(-140, 130, 93, 96.5, M.pave, .02);            // the back street's pavement
  ground(-140, 130, 76, 80, M.pave, .02);
  ground(-135, 125, -75, -3, M.park, .01);             // the park
  ground(-135, 125, -3, 0, M.pave, .02);               // the park-side pavement
  // the lawn where the fireworks go up, and the frozen pond
  const lawn = new THREE.CircleGeometry(1, 40).rotateX(-PI / 2).scale(30, 1, 17).translate(-88, .03, 42);
  b.put(M.lawn, lawn);
  b.flat(M.pond, [[-27, 75], [-27, 63], [2, 49], [48, 44], [74, 51], [104, 75]], .04);
  // the park wall, with the gate at x -36 (and one by the pond)
  for (const [a, c] of [[-135, -40], [-32, 54], [64, 125]]) b.box(M.wall, a, c, 0, 1.2, -3.9, -3.1);
  for (const x of [-40, -32]) b.box(M.stone, x - .5, x + .5, 0, 2, -4, -3);
  // the stone bridge the path runs under, and the path
  b.box(M.stone, -46, -30, 3.6, 4.6, 17.5, 22.5);
  b.box(M.stone, -46, -43, 0, 3.6, 17.5, 22.5);
  b.box(M.stone, -33, -30, 0, 3.6, 17.5, 22.5);
  b.box(M.stone, -46, -30, 4.6, 5.4, 17.5, 18.1);      // parapets
  b.box(M.stone, -46, -30, 4.6, 5.4, 21.9, 22.5);
  b.box(M.pave, -40.5, -35.5, 0, .03, 3, 36);
  b.box(M.pave, -76, -38, 0, .03, 28, 32);             // on to the lawn
  // the bird lady's bench, just past the bridge
  b.box(M.bench, -49, -45, .4, .55, 29, 30);
  b.box(M.bench, -49, -45, .55, 1.1, 30, 30.2);
  // trees: bare ones in the park and a few firs, kept clear of the action
  let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 150; i++){
    const x = -132 + rnd() * 254, y = -72 + rnd() * 64, fir = rnd() < .25, h = 7 + rnd() * 6;
    if (((x + 88) / 31) ** 2 + ((y + 42) / 19) ** 2 < 1) continue;   // the lawn
    if (y < -42 && x > -30 && x < 108) continue;                      // the pond
    if (x > -62 && x < -14 && y > -44 && y < -4) continue;             // round the bridge and bench
    if (x > -82 && x < -40 && y > -44 && y < -26) continue;            // Kevin's run to the lawn
    if (fir) b.put(M.fir, new THREE.ConeGeometry(2.4, h, 7).translate(x, h / 2, -y));
    else {
      b.cyl(M.trunk, .3, .2, h * .6, x, 0, -y, 5);
      b.put(M.crown, new THREE.IcosahedronGeometry(3.2, 0).scale(1, 1.1, 1).translate(x, h * .72, -y));
    }
  }
  // lamp posts along the park wall: posts here, the globes are their own mesh
  const globes = [];
  for (let x = -125; x <= 120; x += 18){
    b.cyl(M.iron, .12, .08, 4.6, x, 0, 4.6, 5);
    globes.push([x, 4.8, 4.6]);
  }
  // and along the Plaza's kerb, clear of the awning
  for (let x = -130; x <= 120; x += 20) if ((x < -62 || x > -47) && Math.abs(x) > 8){ b.cyl(M.iron, .1, .07, 4.2, x, 0, -20.6, 5); globes.push([x, 4.4, -20.6]); }
  const gGeo = new THREE.SphereGeometry(.35, 6, 4), lamps = new THREE.InstancedMesh(gGeo, M.lamp, globes.length);
  globes.forEach(([x, y, z], i) => lamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)));
  ctx.scene.add(lamps);

  // ---------------------------------------------------------------- buildings
  // windows go on the front face (map y0), in rows and columns; each window
  // picks dark glass or one of the four lit lots
  let ws = 3; const wr = () => (ws = (ws * 9301 + 49297) % 233280) / 233280;
  const windows = (x0, x1, y0, rows, h, { lit = .6, from = 3, top = 3, ww = 1.4, wh = 2.2, cols, mat, mats } = {}) => {
    const w = x1 - x0, n = cols || Math.max(2, Math.floor(w / 4)), step = rows > 1 ? (h - from - top) / (rows - 1) : 0;
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++){
      const cx = x0 + (j + .5) * w / n, cy = from + i * step;
      const m = mats ? mats(i, j) : mat || (wr() < lit ? M.lit[Math.floor(wr() * 4)] : M.win);
      b.box(m, cx - ww / 2, cx + ww / 2, cy, cy + wh, -y0 - .02, -y0 + .08);
    }
  };
  const bldg = (x0, y0, x1, y1, h, m, o) => { b.box(m, x0, x1, 0, h, -y1, -y0); if (o) windows(x0, x1, y0, o.rows, h, o); };

  // the Plaza: plaza.js (built from Matthew's sheets)
  // the low buildings between the avenue and the back street, so the toy
  // shop and the brownstones show over them past the Plaza's left corner
  bldg(-135, 24, -66, 76, 6, M.low, { rows: 1, lit: .3 });
  // the toy shop on the back street: big lit windows under a cream fascia
  bldg(-132, 96.5, -100, 124, 16, M.toy, { rows: 2, lit: .2, from: 9 });
  b.box(M.toyTrim, -132, -100, 6.2, 7.2, -96.7, -96.3);
  for (const x of [-125.5, -115.5, -105.5]) b.box(M.shop, x - 3.5, x + 3.5, .6, 5.2, -96.6, -96.4);
  b.box(M.iron, -117.2, -114.8, 0, 3.6, -96.62, -96.5);  // the door, between
  // the brownstone terrace: five houses with stoops; ours (the third) a
  // little taller, its windows dark until the traps are set
  for (let i = 0; i < 5; i++){
    const ours = i === 2, x0 = HOUSE[i], x1 = HOUSE[i + 1] - .5, h = ours ? ROOF_Y : 15 + (i % 2);
    bldg(x0, 96.5, x1, 118, h, ours ? M.brown : M.nbr, { rows: 4, lit: .3, cols: 3, mats: ours ? (r, c) => M.ours[r * 3 + c] : null });
    b.box(M.stone, x0, x1, h, h + .5, -118, -96.2);  // cornice
    const sx = (x0 + x1) / 2;
    b.box(M.stoop, sx - 1.6, sx + 1.6, 0, 1.6, -96.5, -94.2);
    for (const e of [-1.6, 1.6]) b.box(M.iron, sx + e - .05, sx + e + .05, 1.6, 2.5, -96.5, -94.2);
  }
  // the escape: a scaffold tower under the rope, two lifts, planks on the
  // top deck and paint tins on it; the builders' chute, a fabric tube from
  // the second-floor window left of the door, curving down into a skip
  {
    const { x0, x1, y0, y1, deck } = SCAF;
    for (const x of [x0, x1]) for (const y of [y0, y1]) b.cyl(M.scaf, .05, .05, deck + 1.1, x, 0, -y, 4);
    for (const h of [1.6, deck]) for (const y of [y0, y1]) b.box(M.scaf, x0, x1, h - .04, h + .04, -y - .04, -y + .04);
    for (const h of [1.6, deck + 1]) b.box(M.scaf, x0 - .04, x0 + .04, h - .04, h + .04, -y1, -y0);
    b.box(M.plank, x0, x1, deck, deck + .08, -y1, -y0);
    b.box(M.scaf, x0, x1, deck + 1 - .04, deck + 1 + .04, -y0 - .04, -y0 + .04);   // guard rail
    for (const [x, c] of [[x0 + .5, M.flagR], [x0 + .9, M.toyTrim], [x1 - .6, M.flagB]]) b.cyl(c, .14, .14, .3, x, deck + .08, -(y0 + y1) / 2, 6);
  }
  {
    const w = winAt(2, 0), top = new THREE.Vector3(w.x, w.y + .9, -96.3);
    const curve = new THREE.CatmullRomCurve3([top, new THREE.Vector3(w.x - .3, w.y + .4, -95.2), new THREE.Vector3(w.x - .7, w.y - 4, -94.3), new THREE.Vector3(w.x - 1, 2.2, -93.9), new THREE.Vector3(w.x - 1.1, 1.3, -93.9)]);
    b.put(M.chute, new THREE.TubeGeometry(curve, 16, .42, 7, false));
    const sx = w.x - 1.1;
    b.box(M.skip, sx - 1.6, sx + 1.6, 0, 1.2, -94.9, -92.9);
  }
  // the rest of the back street and the side street's blocks
  bldg(-48, 96.5, 30, 124, 34, M.block, { rows: 7 });
  bldg(34, 96.5, 70, 124, 30, M.block, { rows: 6 });
  bldg(74, 96.5, 110, 124, 38, M.block, { rows: 8 });
  bldg(59, 60, 125, 78, 28, M.block, { rows: 6 });
  const xs = [59, 69, 79, 89, 99, 109, 119];
  for (let i = 0; i < 6; i++) bldg(xs[i], 24, xs[i + 1] - .6, 56, 15 + (i % 2), M.nbr, { rows: 4, cols: 2 });
  bldg(-160, 96.5, -136, 124, 22, M.block, { rows: 5 });
  // the city beyond, far back
  for (let i = 0; i < 30; i++){
    const x = -360 + i * 25, h = 40 + ((i * 37) % 70), z = 180 + (i % 3) * 30;
    b.box(M.far, x, x + 21, 0, h, -z - 20, -z);
  }
  return { lamps };
}
