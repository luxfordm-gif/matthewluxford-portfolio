// Turnaround sheets for the Home Alone page: the cast and the house, each
// on its own in daylight, four views (kit/turnaround.js). Not part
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
import { createStatue } from './statues.js';
import { STATUES } from './story.js';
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
// the beds and shrubs, the two jockeys standing at the foot of the steps, no
// fairy lights (they're off by day)
function house(){
  const g = new THREE.Group();
  const { M, G } = createMaterials();
  const bulbs = createBulbs(createBulbMaterial().material);
  const ctx = { scene: g, b: createBuilder(), bf: createBuilder(), M, G, bulbs, shrubs: [], twigs: [], dyn: {}, sparkle(){} };
  buildHouse(ctx);
  buildShrubs(ctx, g);
  for (const q of STATUES){
    const st = createStatue({ arm: q.arm });
    st.object.position.set(q.x, 0, q.z);
    st.object.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    g.add(st.object);
  }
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

// The groups: every sheet in a group shares a canvas, a camera tilt and one
// scale (the group's biggest subject sets it), so the kid stands visibly
// smaller than the adults and the car smaller than the van. Every sheet is
// 960×480 dots (2:1, the van reference's shape, beside the others' 3:2),
// shown a CSS px a dot on desktop beside the ChatGPT sheets at the same
// height. The neighbour carries a shovel and has his bin beside him, so his
// sheet runs longer (1200, even gaps): it takes the people's scale and only
// its height counts towards it (long). fill: the biggest subject's share of
// the height (of a row's, for two rows), the rest even above and below. People share a ground line; vehicles and the house are
// long, so they stand two views to a row in two rows, centred.
export const GROUPS = {
  people: { width: 960, height: 480, fill: .6, elev: .06, layout: 'cells', floor: true },
  vehicles: { width: 960, height: 480, rows: 2, fill: .66, elev: .12, layout: 'gaps' },
  house: { width: 960, height: 480, rows: 2, fill: .7, elev: .16, layout: 'gaps' },
};

export const SHEETS = {
  kevin: () => ({ group: 'people', object: figure(Kevin.create(), { ...day, props: { bags: 1 } }), angles: CAST, blob: [.6, .5] }),
  neighbour: () => {
    const bin = Neighbour.createBin();
    return { group: 'people', width: 1200, layout: 'gaps', long: true, object: figure(Neighbour.create(), { ...day, props: { shovel: null } }), beside: bin.object, besideAt: .3, angles: CAST, blob: [.75, .6] };
  },
  tall: () => ({ group: 'people', object: figure(Burglars.createTall(), { ...day, props: {} }), angles: CAST, blob: [.75, .6] }),
  short: () => ({ group: 'people', object: figure(Burglars.createShort(), { ...day, props: {} }), angles: CAST, blob: [.8, .65] }),
  van: () => ({ group: 'vehicles', object: figure(Van.createVan(), { lights: 0, wheels: 0 }), angles: CAST, blob: [2.6, 6] }),
  car: () => ({ group: 'vehicles', object: figure(PizzaCar.createPizzaCar(), { lights: 0, wheels: 0 }), angles: CAST, blob: [2.1, 4.4] }),
  house: () => {
    const h = house();
    return { group: 'house', object: h.object, angles: [0, PI / 4, PI / 2, -PI / 2], blob: [h.size.x * 1.1, h.size.z * 1.1] };
  },
};

window.__turnaround = {
  ids: Object.keys(SHEETS),
  // one scale (and for people one ground line) per group: measure every
  // sheet in the group, take the smallest fitted scale
  groupFit(name){
    this.fits = this.fits || {};
    if (this.fits[name]) return this.fits[name];
    const g = GROUPS[name];
    let scale = Infinity, top = 0, bot = 0;
    for (const id of this.ids){
      const opt = SHEETS[id]();
      if (opt.group !== name) continue;
      const m = this.ta.measure({ ...g, ...opt });
      // a long sheet takes the group's scale, only its height counts
      const s = this.ta.fit(m, opt.long ? { ...g, ...opt, width: Infinity } : { ...g, ...opt });
      if (s < scale){ scale = s; top = m.yTop; bot = m.yBot; }
    }
    // the ground line that centres the group's biggest subject
    const floor = g.floor ? (g.height - (top - bot) * scale) / 2 - bot * scale : null;
    return (this.fits[name] = { scale, floor });
  },
  render(id, canvas = document.querySelector('canvas')){
    this.ta = this.ta || createTurnaround(canvas);
    const opt = SHEETS[id]();
    const g = GROUPS[opt.group];
    return this.ta.render({ ...g, ...this.groupFit(opt.group), ...opt });
  },
};
