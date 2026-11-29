// The neighbour (placeholder): older, a little stooped, ~1.8 tall. Long
// black coat, black beanie, grey scarf, a snow shovel; createBin() is his
// galvanised dustbin, placed by the scene.
// Interface: create() -> { object, update(state) }; state.props.shovel is
// the stroke phase 0..1 while he shovels (null while walking).
import * as THREE from 'three';

const lam = c => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c) });

export function create(){
  const object = new THREE.Group();
  const add = (geo, mat, x, y, z, parent = object) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const coat = lam([.02, .02, .025]), trou = lam([.05, .05, .06]), scarf = lam([.3, .3, .3]), skin = lam([.55, .4, .32]);
  const wood = lam([.35, .22, .1]), steel = lam([.5, .52, .55]), red = lam([.55, .04, .04]);
  const legs = [];
  for (const s of [-1, 1]){
    const hip = new THREE.Group(); hip.position.set(s * .11, .8, 0); object.add(hip);
    add(new THREE.BoxGeometry(.15, .78, .17).translate(0, -.39, 0), trou, 0, 0, 0, hip);
    legs.push(hip);
  }
  const body = new THREE.Group(); body.position.y = .8; object.add(body);
  add(new THREE.CylinderGeometry(.22, .3, .9, 8).translate(0, .3, 0), coat, 0, 0, 0, body);
  add(new THREE.CylinderGeometry(.17, .2, .14, 8), scarf, 0, .78, 0, body);
  add(new THREE.SphereGeometry(.13, 10, 8), skin, 0, .93, .02, body);
  add(new THREE.SphereGeometry(.14, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), coat, 0, .96, .01, body);
  // the shovel in both hands, held in front
  const shovel = new THREE.Group(); shovel.position.set(0, .45, .25); body.add(shovel);
  add(new THREE.CylinderGeometry(.025, .025, 1.3, 5).rotateX(1.1).translate(0, -.25, .55), wood, 0, 0, 0, shovel);
  add(new THREE.BoxGeometry(.12, .1, .05), red, 0, .02, .05, shovel);
  add(new THREE.BoxGeometry(.45, .04, .38), steel, 0, -.55, 1.1, shovel);
  return {
    object,
    update({ walk = null, props = {} } = {}){
      const a = walk == null ? 0 : Math.sin(walk * Math.PI * 2) * .4;
      legs[0].rotation.x = a; legs[1].rotation.x = -a;
      const ph = props.shovel;
      if (ph == null){ body.rotation.x = .12; shovel.rotation.x = -.6; shovel.position.z = .25; }
      else {
        // push along the ground, lift, toss to the side
        const push = Math.sin(ph * Math.PI * 2);
        body.rotation.x = .3 + .12 * push;
        shovel.rotation.x = ph < .7 ? 0 : -Math.sin((ph - .7) / .3 * Math.PI) * .9;
        shovel.position.z = .25 + .15 * push;
      }
    },
  };
}

export function createBin(){
  const object = new THREE.Group();
  const galv = new THREE.MeshLambertMaterial({ color: new THREE.Color(.5, .52, .54) });
  object.add(new THREE.Mesh(new THREE.CylinderGeometry(.28, .26, .74, 12).translate(0, .37, 0), galv));
  object.add(new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .35, 1).translate(0, .74, 0), galv));
  return { object, update(){} };
}
