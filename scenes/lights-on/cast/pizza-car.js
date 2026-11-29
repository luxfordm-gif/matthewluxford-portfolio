// The pizza car (placeholder): a boxy red 80s two-door hatch with a blank
// sign box along the roof (no lettering). ~4 long, 1.6 wide, facing +z.
// Interface: createPizzaCar() -> { object, update({ lights: 0..1, wheels }) }.
import * as THREE from 'three';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

export function createPizzaCar(){
  const object = new THREE.Group();
  const box = (mat, x0, x1, y0, y1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat); object.add(m); return m; };
  const red = lam([.55, .035, .03]), glass = lam([.03, .035, .045]), black = lam([.02, .02, .02]);
  const head = lam([.8, .8, .75], { emissive: new THREE.Color(0, 0, 0) }), tail = lam([.3, .02, .02], { emissive: new THREE.Color(0, 0, 0) });
  const sign = lam([.9, .88, .8], { emissive: new THREE.Color(0, 0, 0) });
  box(red, -.76, .76, .3, .86, -1.9, 1.9);
  box(glass, -.7, .7, .86, 1.3, -1.5, .6);
  box(red, -.7, .7, 1.28, 1.34, -1.45, .35);
  box(black, -.8, .8, .3, .5, 1.88, 2.0); box(black, -.8, .8, .3, .5, -2.0, -1.88);
  const wheels = [];
  for (const z of [-1.2, 1.2]) for (const s of [-1, 1]){
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .2, 12).rotateZ(Math.PI / 2), black);
    w.position.set(s * .72, .3, z); object.add(w); wheels.push(w);
  }
  for (const s of [-1, 1]) box(head, s * .55 - .15, s * .55 + .15, .56, .7, 1.9, 1.94);
  for (const s of [-1, 1]) box(tail, s * .58 - .12, s * .58 + .12, .62, .8, -1.93, -1.88);
  box(sign, -.12, .12, 1.36, 1.68, -.8, .1);
  return {
    object,
    update({ lights = 0, wheels: dist = 0 } = {}){
      head.emissive.setRGB(2.5 * lights, 2.3 * lights, 1.9 * lights);
      tail.emissive.setRGB(1.5 * lights, .12 * lights, .06 * lights);
      sign.emissive.setRGB(.6 + .4 * lights, .58 + .38 * lights, .53 + .35 * lights);
      for (const w of wheels) w.rotation.x = dist / .3;
    },
  };
}
