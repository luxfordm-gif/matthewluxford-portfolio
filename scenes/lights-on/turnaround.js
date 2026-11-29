// Turnaround sheets for the Home Alone page: the cast and the house, each
// on its own in daylight, four views in a row (kit/turnaround.js). Not part
// of the site's bundle (scripts/build-scenes.mjs only bundles main.js):
// scripts/render-turnarounds.mjs bundles this file and calls
// window.__turnaround.render(id) for each sheet in headless Chromium, then
// saves them as lossless WebP in src/assets/playground/home-alone/.
//
// Views: front, three-quarter, side, back for the cast; the house has a
// plain back wall, so it gets front, three-quarter and both ends.
import * as THREE from 'three';
import { createTurnaround } from '../kit/turnaround.js';
import { createBuilder } from '../kit/geo.js';
import { lightKeys } from '../kit/tod.js';
import { createBulbMaterial, createBulbs } from '../kit/bulbs.js';
import { BRICK_U, BRICK_V, SLATE, CLAP } from '../kit/tex.js';
import { createMaterials, U } from './materials.js';
import { buildHouse } from './house.js';
import { buildShrubs } from './trees.js';
import * as Kevin from './cast/kevin.js';
import * as Neighbour from './cast/neighbour.js';
import * as Burglars from './cast/burglars.js';
import * as Van from './cast/van.js';
import * as PizzaCar from './cast/pizza-car.js';

const PI = Math.PI;
const CAST = [0, PI / 4, PI / 2, PI];
const day = { walk: null, speed: 0, t: 0, night: 0 };

// a cast member, posed and wrapped so the sheet can turn it
function figure(c, state){
  c.update(state);
  const g = new THREE.Group();
  g.add(c.object);
  return g;
}

// the house alone: the builder, the materials and their daytime uniforms,
// the beds and shrubs, no fairy lights (they're off by day)
function house(){
  const g = new THREE.Group();
  const { M, G } = createMaterials();
  const bulbs = createBulbs(createBulbMaterial().material);
  const ctx = { scene: g, b: createBuilder(), bf: createBuilder(), M, G, bulbs, shrubs: [], twigs: [], dyn: {}, sparkle(){} };
  buildHouse(ctx);
  buildShrubs(ctx, g);
  const uv = new Map([[M.brick, [BRICK_U, BRICK_V]], [M.brickDk, [BRICK_U, BRICK_V]], [M.slate, [SLATE, SLATE]],
    [M.clapSage, [CLAP, CLAP]], [M.clapCream, [CLAP, CLAP]], [M.clapBlue, [CLAP, CLAP]], [M.clapRed, [CLAP, CLAP]]]);
  ctx.b.merge(g, { uv });
  ctx.bf.merge(g, { uv, shadows: false });
  // midday: the rooms dark, no warm spill, no lamps
  const k = lightKeys(.17);
  U.uN.value = .17; U.uT.value = 0;
  U.uSkyTint.value.setRGB(...k.glassTint);
  U.uTownLit.value = 0; U.uHazeAmt.value = 0;
  for (const c of [U.uWallWarm, U.uSpill, U.uPoolCol, U.uRim]) c.value.setRGB(0, 0, 0);
  // centre it on its footprint so it turns on the spot
  const bb = new THREE.Box3().setFromObject(g);
  const inner = new THREE.Group();
  g.position.set(-(bb.min.x + bb.max.x) / 2, 0, -(bb.min.z + bb.max.z) / 2);
  inner.add(g);
  return { object: inner, size: bb.getSize(new THREE.Vector3()) };
}

export const SHEETS = {
  kevin: () => ({ object: figure(Kevin.create(), { ...day, props: { bags: 1 } }), angles: CAST, height: 320, elev: .06, blob: [.6, .5] }),
  neighbour: () => {
    const bin = Neighbour.createBin();
    return { object: figure(Neighbour.create(), { ...day, props: { shovel: null } }), beside: bin.object, besideAt: .45, angles: CAST, height: 320, elev: .06, blob: [.75, .6] };
  },
  tall: () => ({ object: figure(Burglars.createTall(), { ...day, props: {} }), angles: CAST, height: 320, elev: .06, blob: [.75, .6] }),
  short: () => ({ object: figure(Burglars.createShort(), { ...day, props: {} }), angles: CAST, height: 320, elev: .06, blob: [.8, .65] }),
  van: () => ({ object: figure(Van.createVan(), { lights: 0, wheels: 0 }), angles: CAST, height: 320, elev: .12, layout: 'gaps', blob: [2.6, 6] }),
  car: () => ({ object: figure(PizzaCar.createPizzaCar(), { lights: 0, wheels: 0 }), angles: CAST, height: 320, elev: .12, layout: 'gaps', blob: [2.1, 4.4] }),
  house: () => {
    const h = house();
    return { object: h.object, angles: [0, PI / 4, PI / 2, -PI / 2], width: 1152, height: 360, elev: .16, layout: 'gaps', pad: .04, blob: [h.size.x * 1.1, h.size.z * 1.1] };
  },
};

window.__turnaround = {
  ids: Object.keys(SHEETS),
  render(id, canvas = document.querySelector('canvas')){
    this.ta = this.ta || createTurnaround(canvas);
    const opt = SHEETS[id]();
    return this.ta.render({ width: 960, ...opt });
  },
};
