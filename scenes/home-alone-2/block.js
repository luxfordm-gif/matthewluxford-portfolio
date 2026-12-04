// Home Alone 2: the block, in plain shapes for now (playbook step 3: block out
// the ground and the main building, then lock the cameras). Laid out from
// docs/playground/home-alone-2/map.py, the same coordinates as the rough cut:
// map x right, map y away from the camera; three x = map x, z = -map y,
// metres. Only the fronts matter: the camera never goes round the back.
import * as THREE from 'three';

const PI = Math.PI;
export const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

// the brownstones' plan (the houses, our roof, the window grid, the rope and
// the scaffold) lives with them in brownstones.js; the story and the cameras
// read it from here
export { HOUSE, BROWN_X, ROOF_Y, OURS, winAt, ROPE, SCAF } from './brownstones.js';
export const SHOP = [-124, 96.6];                   // the toy shop's door (the middle of its 48 m front)
export const WIN = [-123.5, 96.5];                  // where the brick goes through, on the doors

export function createMaterials(){
  const M = {
    snow: lam([.84, .87, .93]), road: lam([.36, .36, .38]), pave: lam([.66, .66, .67]),
    park: lam([.8, .84, .86]), lawn: lam([.88, .9, .93]), pond: lam([.55, .66, .78]),
    wall: lam([.5, .47, .42]), stone: lam([.6, .56, .5]),
    plaza: lam([.82, .76, .64]), mansard: lam([.33, .48, .44]), canopy: lam([.55, .08, .07]),
    toyTrim: lam([.85, .8, .7]),
    nbr: lam([.46, .3, .22]),
    low: lam([.62, .58, .52]), block: lam([.56, .54, .52]), far: lam([.5, .54, .6]),
    trunk: lam([.24, .2, .17]), crown: lam([.42, .38, .34]), fir: lam([.17, .26, .2]),
    iron: lam([.08, .08, .09]), bench: lam([.3, .22, .15]),
    flagR: lam([.6, .1, .1]), flagB: lam([.12, .2, .45]),
    win: lam([.06, .07, .1]),
  };
  // the windows: dark glass by day; lit ones in four lots that come on one
  // after another through the evening (and the last few off at dawn)
  M.lit = [0, 1, 2, 3].map(() => lam([.06, .07, .1], { emissive: new THREE.Color(0, 0, 0) }));
  // our brownstone's windows, one each, so the rooms light one by one
  M.ours = Array.from({ length: 12 }, () => lam([.06, .07, .1], { emissive: new THREE.Color(0, 0, 0) }));
  M.lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, .3, .3) });
  return M;
}

export function buildBlock(ctx){
  const { b, M } = ctx;
  // ---------------------------------------------------------------- ground
  const ground = (x0, x1, y0, y1, m, h = 0) => b.box(m, x0, x1, h - .1, h, -y1, -y0);
  ground(-700, 700, -500, 700, M.snow, -.04);
  ground(-135, 125, 0, 20, M.road);                    // the avenue
  ground(-190, 130, 80, 95, M.road);                   // the back street
  ground(40, 55, 20, 95, M.road);                      // the side street right
  ground(-62, -47, 20, 80, M.road);                    // the side street left
  ground(-135, 125, 20, 24, M.pave, .02);              // the Plaza's pavement
  ground(-190, 130, 93, 96.5, M.pave, .02);            // the back street's pavement
  ground(-190, 130, 76, 80, M.pave, .02);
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
  // the toy shop on the back street: toyshop.js (built from Matthew's sheets)
  // the brownstone terrace, ours under renovation with the scaffold, the
  // chute and the skip: brownstones.js (built from Matthew's sheets)
  // the rest of the back street and the side street's blocks
  bldg(-48, 96.5, 30, 124, 34, M.block, { rows: 7 });
  bldg(34, 96.5, 70, 124, 30, M.block, { rows: 6 });
  bldg(74, 96.5, 110, 124, 38, M.block, { rows: 8 });
  bldg(59, 60, 125, 78, 28, M.block, { rows: 6 });
  const xs = [59, 69, 79, 89, 99, 109, 119];
  for (let i = 0; i < 6; i++) bldg(xs[i], 24, xs[i + 1] - .6, 56, 15 + (i % 2), M.nbr, { rows: 4, cols: 2 });
  bldg(-176, 96.5, -150, 124, 22, M.block, { rows: 5 });
  // the city beyond, far back
  for (let i = 0; i < 30; i++){
    const x = -360 + i * 25, h = 40 + ((i * 37) % 70), z = 180 + (i % 3) * 30;
    b.box(M.far, x, x + 21, 0, h, -z - 20, -z);
  }
  return { lamps };
}
