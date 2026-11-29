// Kevin (placeholder): a small boy ~1.3 tall. Red bobble hat, green parka,
// jeans, brown boots; a white shopping bag in each hand on the way back.
// Interface (see CLAUDE.md, Lights on): create() -> { object, update(state) },
// object a Group with its origin on the ground, facing +z;
// state = { walk: 0..1 | null, speed, t, night, props: { bags } }.
import * as THREE from 'three';

const lam = c => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c) });

export function create(){
  const object = new THREE.Group();
  const add = (geo, mat, x, y, z, parent = object) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const coat = lam([.06, .2, .08]), jeans = lam([.06, .1, .25]), boot = lam([.18, .1, .05]), hat = lam([.55, .04, .04]), skin = lam([.6, .42, .32]), bagM = lam([.9, .9, .88]);
  const legs = [], arms = [], bags = [];
  for (const s of [-1, 1]){
    const hip = new THREE.Group(); hip.position.set(s * .09, .55, 0); object.add(hip);
    add(new THREE.BoxGeometry(.13, .5, .14).translate(0, -.25, 0), jeans, 0, 0, 0, hip);
    add(new THREE.BoxGeometry(.14, .1, .2), boot, 0, -.52, .03, hip);
    legs.push(hip);
    const sh = new THREE.Group(); sh.position.set(s * .2, 1.0, 0); object.add(sh);
    add(new THREE.CapsuleGeometry(.055, .3, 2, 6).translate(0, -.2, 0), coat, 0, 0, 0, sh);
    bags.push(add(new THREE.BoxGeometry(.18, .24, .12), bagM, 0, -.5, 0, sh));
    arms.push(sh);
  }
  add(new THREE.CapsuleGeometry(.17, .32, 3, 8), coat, 0, .82, 0);
  add(new THREE.SphereGeometry(.12, 10, 8), skin, 0, 1.15, 0);
  add(new THREE.SphereGeometry(.125, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 1.17, 0);
  add(new THREE.SphereGeometry(.05, 6, 5), hat, 0, 1.31, 0);
  return {
    object,
    update({ walk = null, props = {} } = {}){
      const a = walk == null ? 0 : Math.sin(walk * Math.PI * 2) * .5;
      legs[0].rotation.x = a; legs[1].rotation.x = -a;
      arms[0].rotation.x = -a * (props.bags ? .3 : .8); arms[1].rotation.x = a * (props.bags ? .3 : .8);
      for (const b of bags) b.visible = !!props.bags;
    },
  };
}
