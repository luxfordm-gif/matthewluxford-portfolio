// Fairy lights as Points: collect bulbs while a scene builds, then one draw.
// The twinkle habits and the left-to-right switch-on live in the shader
// (shaders.js bulbVert); kinds are listed there.
import * as THREE from 'three';
import { bulbVert, bulbFrag } from './shaders.js';

export const WARM_BULB = [1, .76, .48];

export function createBulbMaterial(){
  const uniforms = { uT: { value: 0 }, uN: { value: 0 }, uScale: { value: 300 }, uLOn: { value: 0 }, uWin: { value: 0 }, uGain: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: bulbVert, fragmentShader: bulbFrag,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  return { uniforms, material };
}

export function pointsGeometry(p, id, kind, size, col){
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aId', new THREE.Float32BufferAttribute(id, 1));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function createBulbs(material){
  const B = { pos: [], id: [], kind: [], size: [], col: [] };
  let seq = 0;
  const api = {
    get count(){ return B.id.length; },
    add(p, id, kind = 0, size = .22, col = WARM_BULB){
      B.pos.push(p.x, p.y, p.z); B.id.push(id); B.kind.push(kind); B.size.push(size); B.col.push(...col);
    },
    // bulbs round a rectangle (local half sizes hw, hh) at spacing sp, in
    // the frame m4 (x along, y up, z out)
    rect(m4, hw, hh, { sp = .19, z = .12, kind = 0 } = {}){
      const pts = [];
      const nx = Math.max(1, Math.round(2 * hw / sp)), ny = Math.max(1, Math.round(2 * hh / sp));
      for (let i = 0; i <= nx; i++){ const x = -hw + 2 * hw * i / nx; pts.push([x, -hh], [x, hh]); }
      for (let i = 1; i < ny; i++){ const y = -hh + 2 * hh * i / ny; pts.push([-hw, y], [hw, y]); }
      for (const [x, y] of pts) api.add(new THREE.Vector3(x, y, z).applyMatrix4(m4), ++seq * 1.37, kind);
    },
    // a string along a polyline of Vector3s, one bulb every sp
    // (cols: a list of colours to run through bulb by bulb instead)
    line(pts, { sp = .3, kind = 0, id0 = 0, size = .22, col = WARM_BULB, cols = null } = {}){
      // a far string (kind 4) keeps its house in the whole part of the id
      let k = 0;
      const nextId = () => (++k, kind === 4 ? id0 + ((k * .6180339) % 1) * .999 : id0 + (++seq) * 1.37);
      const add = p => { const id = nextId(); api.add(p, id, kind, size, cols ? cols[k % cols.length] : col); };
      for (let i = 0; i < pts.length - 1; i++){
        const a = pts[i], b = pts[i + 1], L = a.distanceTo(b), n = Math.max(1, Math.round(L / sp));
        for (let j = 0; j < n; j++) add(a.clone().lerp(b, j / n));
      }
      add(pts[pts.length - 1].clone());
    },
    build(){
      const pts = new THREE.Points(pointsGeometry(B.pos, B.id, B.kind, B.size, B.col), material);
      pts.frustumCulled = false;
      return pts;
    },
  };
  return api;
}
