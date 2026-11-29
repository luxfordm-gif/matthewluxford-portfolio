// Turnaround sheets for the Painted row page (kit/turnaround.js), rendered
// by scripts/render-turnarounds.mjs painted-row into
// src/assets/playground/painted-row/. Not part of the site's bundle.
//
// The cast in daylight, each on its own: the people at one scale on one
// ground line (the owner, the couple with their dog, the five shoppers, the
// three kids), the cat on its own bigger scale so it reads, the vehicles at
// one scale (so the Mini stands visibly smaller than the cab and the bus),
// and the row of six houses, front and three-quarter, no fairy lights.
import * as THREE from 'three';
import { createTurnaround } from '../kit/turnaround.js';
import { createBuilder } from '../kit/geo.js';
import { lightKeys } from '../kit/tod.js';
import { createBulbMaterial, createBulbs } from '../kit/bulbs.js';
import { BRICK_U, BRICK_V } from '../kit/tex.js';
import { createMaterials, U, patch, RENDER } from './materials.js';
import { buildRow } from './row.js';
import { createMini } from './cast/mini.js';
import { createCab } from './cast/cab.js';
import { createBus } from './cast/bus.js';
import { createOwner } from './cast/owner.js';
import { createCouple } from './cast/couple.js';
import { createKids } from './cast/kids.js';
import { createShopper, SHOPPERS } from './cast/shoppers.js';
import { createCat } from './cast/cat.js';

const PI = Math.PI;
const VIEWS = [0, PI / 4, PI / 2, PI];
const day = { walk: null, speed: 0, t: 0, night: 0, props: {} };

function figure(c, state){
  c.update(state);
  const g = new THREE.Group();
  g.add(c.object);
  return g;
}

// the five shoppers in a line, each a little turned towards the camera's
// left so the bags and the things in their arms read, one front view
function shoppers(){
  const g = new THREE.Group();
  for (let i = 0; i < SHOPPERS; i++){
    const s = createShopper(i);
    s.update({ ...day });
    s.object.position.x = (i - (SHOPPERS - 1) / 2) * .95;
    s.object.rotation.y = -.35;
    g.add(s.object);
  }
  return g;
}

// the row alone: the builder, the materials and their daytime uniforms, no
// street and no fairy lights (the bulbs are never built)
function row(){
  const g = new THREE.Group();
  const { M, G } = createMaterials();
  const bulbs = createBulbs(createBulbMaterial().material);
  const ctx = { scene: g, b: createBuilder(), bf: createBuilder(), M, G, bulbs, twigs: [], chimneys: [], dyn: {}, patch };
  buildRow(ctx);
  const uv = new Map([[M.brickOr, [BRICK_U, BRICK_V]], [M.chimney, [BRICK_U, BRICK_V]],
    ...['blue', 'pink', 'yellow', 'sage', 'lilac'].map(k => [M[k], [RENDER, RENDER]])]);
  ctx.b.merge(g, { uv });
  ctx.bf.merge(g, { uv, shadows: false });
  // midday: the rooms dark, no warm spill, no lamps
  const k = lightKeys(.17);
  U.uN.value = .17; U.uT.value = 0; U.uTreeIn.value = 0;
  U.uSkyTint.value.setRGB(...k.glassTint);
  for (const c of [U.uSpill, U.uPoolCol, U.uRim]) c.value.setRGB(0, 0, 0);
  // centre it on its footprint so it turns on the spot
  const bb = new THREE.Box3().setFromObject(g);
  const inner = new THREE.Group();
  g.position.set(-(bb.min.x + bb.max.x) / 2, 0, -(bb.min.z + bb.max.z) / 2);
  inner.add(g);
  return { object: inner, size: bb.getSize(new THREE.Vector3()) };
}

// The groups: every sheet in a group shares a camera tilt and one scale (the
// group's biggest subject sets it). Sheets are 960×480 dots; the couple and
// dog and the kids run longer (1440) and, with the shoppers, are marked long,
// so they take the people's scale and only their height counts. The Mini
// and the cab share a scale of their own (each sits beside its reference
// sheet on the page, so they read rather than compare with the bus, which
// would shrink them to specks); the bus has its own. Both stand two views a
// row in two rows, like Home Alone's van and car.
export const GROUPS = {
  people: { width: 960, height: 480, fill: .6, elev: .06, layout: 'cells', floor: true },
  animals: { width: 960, height: 480, fill: .7, elev: .1, layout: 'gaps' },
  cars: { width: 960, height: 480, rows: 2, fill: .66, elev: .12, layout: 'gaps' },
  vehicles: { width: 960, height: 480, rows: 2, fill: .8, elev: .12, layout: 'gaps' },
  row: { width: 960, height: 480, rows: 2, fill: .82, elev: .1, layout: 'gaps' },
};

export const SHEETS = {
  owner: () => ({ group: 'people', object: figure(createOwner(), { ...day }), angles: VIEWS, blob: [.75, .6] }),
  couple: () => ({ group: 'people', width: 1440, layout: 'gaps', long: true, object: figure(createCouple(), { ...day, t: 1.2 }), angles: VIEWS, blob: [1.8, 1.6] }),
  shoppers: () => ({ group: 'people', width: 960, layout: 'cells', cellFill: .9, long: true, object: shoppers(), angles: [0], blob: [5, .7] }),
  kids: () => ({ group: 'people', width: 1440, layout: 'gaps', long: true, object: figure(createKids(), { t: 0 }), angles: [-PI / 5, PI / 5], blob: [4.6, 1.6] }),
  cat: () => ({ group: 'animals', object: figure(createCat(), { ...day, night: 0 }), angles: VIEWS, blob: [.3, .55] }),
  mini: () => ({ group: 'cars', object: figure(createMini(), { lights: 0, wheels: 0 }), angles: VIEWS, blob: [1.9, 3.9] }),
  cab: () => ({ group: 'cars', object: figure(createCab(), { lights: 0, wheels: 0 }), angles: VIEWS, blob: [2.1, 5] }),
  bus: () => ({ group: 'vehicles', object: figure(createBus(), { lights: 0, wheels: 0 }), angles: VIEWS, blob: [2.9, 9] }),
  row: () => {
    const r = row();
    return { group: 'row', object: r.object, angles: [0, PI / 5], blob: [r.size.x * 1.05, r.size.z * 1.1] };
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
    return this.ta.render({ ...GROUPS[opt.group], ...this.groupFit(opt.group), ...opt });
  },
};
