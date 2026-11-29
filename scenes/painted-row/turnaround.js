// Turnaround sheets for the Painted row page (kit/turnaround.js), rendered
// by scripts/render-turnarounds.mjs painted-row into
// src/assets/playground/painted-row/. Not part of the site's bundle.
import * as THREE from 'three';
import { createTurnaround } from '../kit/turnaround.js';
import { createMini } from './cast/mini.js';

const PI = Math.PI;
const VIEWS = [0, PI / 4, PI / 2, PI];

function figure(c, state){
  c.update(state);
  const g = new THREE.Group();
  g.add(c.object);
  return g;
}

export const GROUPS = {
  vehicles: { width: 960, height: 480, rows: 2, fill: .66, elev: .12, layout: 'gaps' },
};

export const SHEETS = {
  mini: () => ({ group: 'vehicles', object: figure(createMini(), { lights: 0, wheels: 0 }), angles: VIEWS, blob: [1.9, 3.9] }),
};

window.__turnaround = {
  ids: Object.keys(SHEETS),
  groupFit(name){
    this.fits = this.fits || {};
    if (this.fits[name]) return this.fits[name];
    const g = GROUPS[name];
    let scale = Infinity;
    for (const id of this.ids){
      const opt = SHEETS[id]();
      if (opt.group !== name) continue;
      scale = Math.min(scale, this.ta.fit(this.ta.measure({ ...g, ...opt }), { ...g, ...opt }));
    }
    return (this.fits[name] = { scale, floor: null });
  },
  render(id, canvas = document.querySelector('canvas')){
    this.ta = this.ta || createTurnaround(canvas);
    const opt = SHEETS[id]();
    return this.ta.render({ ...GROUPS[opt.group], ...this.groupFit(opt.group), ...opt });
  },
};
