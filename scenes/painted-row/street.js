// The street in front of the row: the pavement under snow with a kerb, the
// road with tyre ruts, the two lamp posts, bollards along the kerb, a little
// fir in a pot by each door with bulbs wound round it, and a bare tree at
// either end of the row.
import * as THREE from 'three';
import { mat4, snowyColours, createBuilder } from '../kit/geo.js';
import { canvas, tex, rng, vnoise, rgb } from '../kit/tex.js';
import { tree } from '../lights-on/trees.js';
import { SNOW } from './materials.js';
import { HOUSES, houseX, ROW_X0 } from './row.js';
import { railings, bench, pillarBox, treeLights, clockTower, TOWER, TOWER_SCALE } from './london.js';

const PI = Math.PI;
export const KERB = 3.1, LANE = 4.75;
export const LAMPS = [[-6.3 + 2.1, 2.55], [6.3 - 2.1, 2.55]];

// the ground: snow, the road's slush and two pairs of ruts, footprints along
// the pavement, baked into one canvas over x -40..40, z -40..40
function groundTexture(){
  const W = 1024, c = canvas(W, W), g = c.getContext('2d');
  const r = rng(41);
  const X = x => (x + 40) / 80 * W, Z = z => (z + 40) / 80 * W;
  const id = g.createImageData(W, W), d = id.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++){
    const n = vnoise(x / 20, y / 20) * .6 + vnoise(x / 4.5, y / 4.5) * .4;
    const v = .93 + .07 * n, i = (y * W + x) * 4;
    d[i] = v * SNOW[0] * 255; d[i + 1] = v * SNOW[1] * 255; d[i + 2] = v * SNOW[2] * 255; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  // the road: wet dark asphalt through the slush (the reflections of the
  // lamps are laid on in the material, materials.js wet), soft slush banks
  // along the kerb and the far side
  const road = g.createLinearGradient(0, Z(KERB + .1), 0, Z(10.6));
  road.addColorStop(0, 'rgba(55,60,74,.25)');
  road.addColorStop(.12, 'rgba(48,52,66,.78)');
  road.addColorStop(.88, 'rgba(48,52,66,.78)');
  road.addColorStop(1, 'rgba(55,60,74,0)');
  g.fillStyle = road;
  g.fillRect(0, Z(KERB + .1), W, Z(10.6) - Z(KERB + .1));
  // slush lying in patches on the wet
  for (let k = 0; k < 520; k++){
    const x = r() * W, z = Z(KERB + .3 + r() * 6.6);
    g.fillStyle = `rgba(215,220,232,${.18 + .3 * r()})`;
    g.beginPath(); g.ellipse(x, z, 4 + r() * 18, 1 + r() * 3, 0, 0, 2 * PI); g.fill();
  }
  // ruts: two pairs, wavering a little, darker slush in the bottom of each
  for (const zc of [LANE - .68, LANE + .68, 8.0 - .68, 8.0 + .68]){
    for (let pass = 0; pass < 2; pass++){
      g.strokeStyle = pass ? 'rgba(30,32,42,.55)' : 'rgba(200,205,218,.35)';
      g.lineWidth = pass ? 1.5 : 4.5;
      g.beginPath();
      for (let x = -40; x <= 40; x += .5){
        const z = zc + .06 * Math.sin(x * .4 + zc) + .03 * Math.sin(x * 1.7);
        x === -40 ? g.moveTo(X(x), Z(z)) : g.lineTo(X(x), Z(z));
      }
      g.stroke();
    }
  }
  // footprints along the pavement
  g.fillStyle = 'rgba(120,128,150,.28)';
  for (let x = -30; x < 30; x += .38){
    const side = Math.round(x / .38) % 2 ? .1 : -.1, z = 1.6 + .25 * Math.sin(x * .3) + side;
    g.beginPath(); g.ellipse(X(x), Z(z), 1.6, 1.1, 0, 0, 2 * PI); g.fill();
  }
  // a cleared path up to each door
  g.fillStyle = 'rgba(120,128,150,.14)';
  HOUSES.forEach((h, i) => { const dx = h.shop ? 1.15 : -.75; g.fillRect(X(houseX(i) + dx - .45), Z(0), X(.9) - X(0), Z(KERB) - Z(0)); });
  // snow drifting in a little noise
  g.fillStyle = 'rgba(255,255,255,.12)';
  for (let k = 0; k < 900; k++){ g.beginPath(); g.ellipse(r() * W, r() * W, 3 + r() * 10, 1 + r() * 2, 0, 0, 2 * PI); g.fill(); }
  return tex(c, false);
}

// a little fir in a pot: drooping tiers with snow on their tops, a pot
// with a snow cap, bulbs wound round
export function fir(ctx, x, z, h, { pot = true, lights = true, seed = 1 } = {}){
  const { b, M, bulbs } = ctx;
  const r = rng(seed);
  const y0 = pot ? .5 : 0;
  if (pot){
    b.lathe(M.terracotta, [[0, 0], [.22, 0], [.3, .42], [.34, .45], [.34, .52], [0, .52]], x, 0, z, 10);
    b.cyl(M.snow, .3, .3, .04, x, .5, z, 10);
  }
  b.cyl(M.wood, .04, .04, .2, x, y0, z, 5);
  const n = 4;
  for (let k = 0; k < n; k++){
    const t = k / n, rad = (.48 - .32 * t) * h / 1.5, hh = h * .36;
    const g = new THREE.ConeGeometry(rad, hh, 9, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++){ const yy = p.getY(i); if (yy < 0) p.setY(i, yy - .05 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 9) * h); }
    g.computeVertexNormals();
    snowyColours(g, [.03, .11, .05], SNOW, { lo: .35, hi: .75, amt: .95, rnd: r, vary: .4 });
    b.put(M.foliage, g, mat4(x, y0 + .15 + h * .2 * k + hh / 2, z, r() * PI));
  }
  if (lights){
    const top = y0 + .15 + h * .2 * (n - 1) + h * .36;
    for (let s = 0; s < 1; s += .045){
      const yy = y0 + .2 + s * (top - y0 - .3), rad = (.5 - .4 * s) * h / 1.5 + .02, a = s * 5 * 2 * PI;
      bulbs.add(new THREE.Vector3(x + Math.cos(a) * rad, yy, z + Math.sin(a) * rad), 2000 + x * 7 + s * 40, 0, .14);
    }
  }
}

// a lamp post: a fluted iron post on a round base, a crossbar and a lantern
// on top with snow on its cap
function lamp(ctx, x, z){
  const { b, M, bulbs } = ctx;
  b.lathe(M.iron, [[0, 0], [.22, 0], [.22, .12], [.15, .2], [.15, .5], [.09, .62], [.07, 3.4], [.11, 3.5], [0, 3.5]], x, 0, z, 10);
  b.box(M.iron, x - .32, x + .32, 3.3, 3.35, z - .025, z + .025);
  b.lantern({ glass: M.lantern, iron: M.iron }, x, 3.55, 4.15, z, .2);
  b.cyl(M.snow, .3, .1, .12, x, 4.28, z, 8);
  b.cyl(M.snow, .24, .24, .04, x, .12, z, 10);
  bulbs.add(new THREE.Vector3(x, 3.85, z), 950 + x, 2, .9, [1, .8, .55]);
}

export function buildStreet(ctx){
  const { b, M, scene } = ctx;
  const gm = new THREE.MeshLambertMaterial({ map: groundTexture() });
  const { patch } = ctx;
  patch(gm, { wet: true });
  const gg = new THREE.PlaneGeometry(80, 80).rotateX(-PI / 2);
  const ground = new THREE.Mesh(gg, gm);
  ground.receiveShadow = true;
  scene.add(ground);
  // the pavement under snow, the kerb along its front
  b.box(M.snow, ROW_X0 - 30, -ROW_X0 + 30, 0, .14, -.1, KERB);
  b.box(M.stone, ROW_X0 - 30, -ROW_X0 + 30, 0, .12, KERB, KERB + .14);
  b.box(M.snow, ROW_X0 - 30, -ROW_X0 + 30, .12, .16, KERB - .02, KERB + .07);
  for (const [x, z] of LAMPS) lamp(ctx, x, z);
  // bollards along the kerb, clear of the lamps
  for (let x = -12; x <= 12; x += 2.4){
    if (LAMPS.some(([lx]) => Math.abs(lx - x) < .8)) continue;
    b.lathe(M.iron, [[0, 0], [.1, 0], [.1, .55], [.12, .6], [.08, .7], [0, .72]], x, .14, KERB - .3, 8);
    b.cyl(M.snow, .1, .03, .07, x, .84, KERB - .3, 6);
  }
  // a fir in a pot by each door (the far side of the door from the lantern)
  HOUSES.forEach((h, i) => {
    const xc = houseX(i);
    const dx = h.shop ? 1.15 + .95 : -.75 - .95;
    fir(ctx, xc + dx, .55, 1.25 + .25 * ((i * 7) % 3) / 2, { seed: i + 1 });
  });
  // two bigger firs at the ends of the row and a bare tree beyond each
  fir(ctx, ROW_X0 - .9, .9, 2.4, { pot: false, seed: 11 });
  fir(ctx, -ROW_X0 + .9, .9, 2.2, { pot: false, seed: 12 });
  // the bare trees at the ends, fairy lights through their branches
  for (const [x, seed, lean] of [[ROW_X0 - 3.2, 5, -1], [-ROW_X0 + 3.2, 9, 1]]){
    const i0 = ctx.twigs.length;
    tree(ctx, x, -.4, seed, lean, { scale: .9 });
    treeLights(ctx, i0, { every: 2.5, seed });
  }
  // railings past each end of the row, a bench on the left, the pillar box
  railings(ctx, ROW_X0 - 7.5, ROW_X0 - 1.9, .7);
  railings(ctx, -ROW_X0 + 1.9, -ROW_X0 + 7.5, .7);
  bench(ctx, ROW_X0 - 5.2, 1.15);
  // (clear of the walkers' lanes, crowd.js)
  pillarBox(ctx, -9.3, 2.6);
  // the clock tower in the distance
  // (in a group of its own, scaled down)
  const tb = createBuilder(), tg = new THREE.Group();
  ctx.clockFace = clockTower({ ...ctx, b: tb }, [0, 0]);
  tb.merge(tg, { shadows: false });
  tg.scale.setScalar(TOWER_SCALE);
  tg.position.set(TOWER[0], 0, TOWER[1]);
  scene.add(tg);
  return { ground };
}
