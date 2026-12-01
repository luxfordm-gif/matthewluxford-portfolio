// The pizza box, after Matthew's pizza reference board: a flat white card
// box with a red checker border round the edge of the lid (two rows of small
// squares) and round the four sides. No lettering, no drawings: no name, no
// "PIZZA", no chef. ~0.42 × 0.42 × 0.05, origin at its centre, square to the
// axes (it doesn't matter which way it faces).
//
// createPizzaBox() → a THREE.Group. The waiter carries one (pizza-man.js
// builds his from this) and Kevin takes another from him.
import * as THREE from 'three';
import { Builder, mat, boxX } from '../../lights-on/cast/common.js';

const PI = Math.PI;
export const BOX = { w: .42, h: .05 };

export function createPizzaBox(){
  const g = new THREE.Group();
  g.name = 'pizza-box';
  const B = new Builder();
  const white = mat('pizzaCard', [.84, .83, .78]), red = mat('pizzaRed', [.55, .03, .03]);
  const w = BOX.w, h = BOX.h, hw = w / 2, hh = h / 2;
  // the box, and the lid's front lip a hair proud of the front face
  B.add(g, white, boxX(-hw, hw, -hh, hh, -hw, hw));
  B.add(g, white, boxX(-hw + .004, hw - .004, hh - .012, hh + .002, hw - .002, hw + .004));
  // the checker: cells of n across the lid, the outer two rings in
  // alternating red; each cell a flat quad laid just over the card
  const n = 14, c = w / n, lift = .0015;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++){
    const ring = Math.min(i, j, n - 1 - i, n - 1 - j);
    if (ring > 1 || (i + j) % 2) continue;
    const q = new THREE.PlaneGeometry(c, c);
    q.rotateX(-PI / 2);
    q.translate(-hw + (i + .5) * c, hh + lift, -hw + (j + .5) * c);
    B.add(g, red, q);
  }
  // round the sides: two rows of the same squares, offset so they check
  const rows = 2, ch = h / rows;
  for (const [ry, nx, nz] of [[0, 0, 1], [PI / 2, 1, 0], [PI, 0, -1], [-PI / 2, -1, 0]]){
    for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++){
      if ((i + r) % 2) continue;
      const q = new THREE.PlaneGeometry(c, ch);
      // laid on the +z face, then turned round to each side
      q.translate(-hw + (i + .5) * c, -hh + (r + .5) * ch, hw + lift + (nz === 1 ? .004 : 0) * (r === rows - 1 ? 1 : 0));
      q.rotateY(ry);
      B.add(g, red, q);
    }
  }
  g.userData.tris = B.finish();
  return g;
}

export { createPizzaBox as create };
