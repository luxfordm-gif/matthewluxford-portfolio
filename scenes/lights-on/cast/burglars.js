// The two burglars (placeholders), costume and silhouette only.
//   createTall(): lanky, ~1.95 tall, a long dark-brown coat to the knees,
//   dark trousers, bushy curly hair, no hat.
//   createShort(): stocky, ~1.65 tall, a grey coat, black beanie, red scarf.
// Interface: each returns { object, update(state) }, facing +z.
import * as THREE from 'three';

const lam = c => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c) });

function figure({ h, w, coat, coatLen, hair, hat, scarf }){
  const object = new THREE.Group();
  const add = (geo, mat, x, y, z, parent = object) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const trou = lam([.04, .04, .05]), skin = lam([.55, .4, .32]);
  const k = h / 1.8, legH = .8 * k;
  const legs = [];
  for (const s of [-1, 1]){
    const hip = new THREE.Group(); hip.position.set(s * .1 * w, legH, 0); object.add(hip);
    add(new THREE.BoxGeometry(.15 * w, legH, .17).translate(0, -legH / 2, 0), trou, 0, 0, 0, hip);
    legs.push(hip);
  }
  const top = h - .25 * k;
  add(new THREE.CylinderGeometry(.21 * w, .29 * w, top - coatLen, 8).translate(0, (top + coatLen) / 2, 0), lam(coat), 0, 0, 0);
  add(new THREE.SphereGeometry(.13 * k, 10, 8), skin, 0, h - .13 * k, .01);
  if (hair) add(new THREE.SphereGeometry(.17 * k, 8, 6), lam(hair), 0, h - .08 * k, -.03);
  if (hat) add(new THREE.SphereGeometry(.14 * k, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lam(hat), 0, h - .11 * k, 0);
  if (scarf) add(new THREE.CylinderGeometry(.16 * w, .19 * w, .12, 8), lam(scarf), 0, top - .02, 0);
  return {
    object,
    update({ walk = null } = {}){
      const a = walk == null ? 0 : Math.sin(walk * Math.PI * 2) * .4;
      legs[0].rotation.x = a; legs[1].rotation.x = -a;
    },
  };
}

export function createTall(){ return figure({ h: 1.95, w: .9, coat: [.16, .09, .05], coatLen: .45, hair: [.1, .06, .03] }); }
export function createShort(){ return figure({ h: 1.65, w: 1.2, coat: [.32, .32, .33], coatLen: .7, hat: [.02, .02, .02], scarf: [.4, .04, .05] }); }
