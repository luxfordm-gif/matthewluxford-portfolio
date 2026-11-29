// The plumber's van (placeholder): a pale grey-blue 80s cargo van, ladders
// on a roof rack, no lettering. ~5.3 long, 2 wide, 2.4 tall, facing +z.
// Interface: createVan() -> { object, update({ lights: 0..1, wheels }) },
// wheels the distance travelled (for turning the wheels).
import * as THREE from 'three';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

export function createVan(){
  const object = new THREE.Group();
  const box = (mat, x0, x1, y0, y1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat); object.add(m); return m; };
  const body = lam([.55, .6, .66]), glass = lam([.03, .035, .045]), black = lam([.02, .02, .02]), rack = lam([.3, .3, .32]);
  const head = lam([.8, .8, .75], { emissive: new THREE.Color(0, 0, 0) }), tail = lam([.3, .02, .02], { emissive: new THREE.Color(0, 0, 0) });
  box(body, -1, 1, .45, 2.2, -2.6, 1.6);
  box(body, -1, 1, .45, 1.35, 1.6, 2.6);
  box(glass, -.92, .92, 1.45, 2.05, 1.55, 1.75);
  for (const s of [-1, 1]) box(glass, s * 1.0 - .02, s * 1.0 + .02, 1.45, 2.0, .6, 1.5);
  box(black, -1.05, 1.05, .35, .55, 2.55, 2.7); box(black, -1.05, 1.05, .35, .55, -2.7, -2.55);
  const wheels = [];
  for (const z of [-1.7, 1.8]) for (const s of [-1, 1]){
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .25, 12).rotateZ(Math.PI / 2), black);
    w.position.set(s * .92, .38, z); object.add(w); wheels.push(w);
  }
  box(rack, -.85, .85, 2.25, 2.3, -2.3, 1.3);
  for (const s of [-1, .3]) box(rack, s * .6 - .2, s * .6 + .2, 2.32, 2.38, -2.5, 1.5);
  for (const s of [-1, 1]) box(head, s * .7 - .18, s * .7 + .18, .8, 1.0, 2.6, 2.63);
  for (const s of [-1, 1]) box(tail, s * .85 - .1, s * .85 + .1, .7, 1.1, -2.63, -2.6);
  return {
    object,
    update({ lights = 0, wheels: dist = 0 } = {}){
      head.emissive.setRGB(2 * lights, 1.8 * lights, 1.5 * lights);
      tail.emissive.setRGB(1.5 * lights, .1 * lights, .05 * lights);
      for (const w of wheels) w.rotation.x = dist / .38;
    },
  };
}
