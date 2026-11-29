// Building blocks for static scenery. Everything goes into a bin per
// material and is merged into one mesh per material at the end, so a whole
// street costs a draw call per material.
//
// A material can ask for extra vertex attributes by listing them in
// material.userData.attrs = { name: [itemSize, defaultValue] }: anything put
// in its bin without them gets them filled with the default.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
export const UP = new THREE.Vector3(0, 1, 0);
const BASE_ATTRS = ['position', 'normal', 'uv', 'color'];

export const mat4 = (x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(sx, sy, sz));

// planar uvs in world units, by the face's facing
export function worldUV(geo, su, sv){
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++){
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    let u, v;
    if (ny > .9){ u = p.getX(i); v = p.getZ(i); }
    else if (nx > nz){ u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / su; uv[i * 2 + 1] = v / sv;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function fillAttr(geo, name, size, v){
  const n = geo.attributes.position.count, a = new Float32Array(n * size);
  if (Array.isArray(v)) for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) a[i * size + j] = v[j];
  else a.fill(v);
  geo.setAttribute(name, new THREE.BufferAttribute(a, size));
  return geo;
}

// vertex colours from the normal: dark green with snow lying on the tops
export function snowyColours(g, base, snow, { lo = .55, hi = .85, amt = .9, rnd = Math.random, vary = .5 } = {}){
  const n = g.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++){
    const sn = THREE.MathUtils.smoothstep(n.getY(i), lo, hi) * amt;
    const v = 1 - vary / 2 + vary * rnd();
    for (let j = 0; j < 3; j++) c[i * 3 + j] = base[j] * v * (1 - sn) + snow[j] * sn;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

export function createBuilder(){
  const bins = new Map();
  const b = {
    bins,
    put(mat, geo, m4){
      geo = geo.index ? geo.toNonIndexed() : geo.clone();
      if (m4) geo.applyMatrix4(m4);
      const want = mat.userData.attrs || {};
      for (const k of Object.keys(geo.attributes)) if (!BASE_ATTRS.includes(k) && !(k in want)) geo.deleteAttribute(k);
      for (const [k, [size, v]] of Object.entries(want)) if (!geo.attributes[k]) fillAttr(geo, k, size, v);
      if (!geo.attributes.uv) fillAttr(geo, 'uv', 2, 0);
      if (mat.vertexColors && !geo.attributes.color) fillAttr(geo, 'color', 3, 1);
      if (!mat.vertexColors && geo.attributes.color) geo.deleteAttribute('color');
      geo.clearGroups();
      if (!bins.has(mat)) bins.set(mat, []);
      bins.get(mat).push(geo);
      return geo;
    },
    // a box from its extents
    box(mat, x0, x1, y0, y1, z0, z1, m4){
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      return b.put(mat, g, m4);
    },
    // a hipped roof on the rectangle x0..x1, z0..z1 at height y; aRoof runs
    // 0 at the eaves to 1 along the ridge
    hipRoof(mat, x0, x1, z0, z1, y, slope = .8, m4){
      const w = x1 - x0, d = z1 - z0, h = Math.min(w, d) / 2, yr = y + h * slope;
      const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
      let r0, r1;
      if (w >= d){ r0 = [x0 + h, yr, zm]; r1 = [x1 - h, yr, zm]; }
      else { r0 = [xm, yr, z0 + h]; r1 = [xm, yr, z1 - h]; }
      const A = [x0, y, z1], B = [x1, y, z1], C = [x1, y, z0], D = [x0, y, z0];
      const tris = [];
      if (w >= d){
        tris.push([A, B, r1], [A, r1, r0], [C, D, r0], [C, r0, r1], [B, C, r1], [D, A, r0]);
      } else {
        tris.push([A, B, r1], [C, D, r0], [B, C, r0], [B, r0, r1], [D, A, r1], [D, r1, r0]);
      }
      return b.put(mat, roofGeo(tris.flat(2), y, yr), m4);
    },
    // a gable roof: ridge along z at x = xc, from z0 to z1
    gableRoof(mat, xc, hw, yE, yP, z0, z1, m4){
      const L = [xc - hw, yE], R = [xc + hw, yE], P = [xc, yP];
      const q = (a, c) => [[a[0], a[1], z1], [c[0], c[1], z1], [c[0], c[1], z0], [a[0], a[1], z1], [c[0], c[1], z0], [a[0], a[1], z0]];
      return b.put(mat, roofGeo([...q(L, P), ...q(P, R)].flat(), yE, yP), m4);
    },
    cyl(mat, r0, r1, h, x, y, z, seg = 8, m4){
      const g = new THREE.CylinderGeometry(r1, r0, h, seg);
      g.translate(x, y + h / 2, z);
      return b.put(mat, g, m4);
    },
    // a segment from a to b
    rod(mat, a, c, ra, rb, seg = 5){
      const d = new THREE.Vector3().subVectors(c, a), L = d.length();
      const g = new THREE.CylinderGeometry(rb, ra, L, seg, 1, true);
      const m = new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1));
      return b.put(mat, g, m);
    },
    lathe(mat, prof, x, y, z, seg = 12){
      const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), seg);
      g.translate(x, y, z);
      return b.put(mat, g);
    },
    // an xz polygon extruded up from y0 by h (points as [x, z])
    prism(mat, pts, y0, h, m4){
      const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 1 });
      g.rotateX(-PI / 2); g.translate(0, y0, 0);
      return b.put(mat, g, m4);
    },
    flat(mat, pts, y, m4){
      const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ShapeGeometry(sh);
      g.rotateX(-PI / 2); g.translate(0, y, 0);
      return b.put(mat, g, m4);
    },
    // a wall face's gable end: a triangle in the xy plane, extruded by depth
    gable(mat, hw, h, depth, m4){
      const tri = new THREE.Shape([new THREE.Vector2(-hw, 0), new THREE.Vector2(hw, 0), new THREE.Vector2(0, h)]);
      const g = new THREE.ExtrudeGeometry(tri, { depth, bevelEnabled: false });
      return b.put(mat, g, m4);
    },
    // a square carriage lantern centred on x, z from y0 to y1, half width
    // hw: glass (mat.glass), iron corner posts and rails, a hipped cap and a
    // finial (mat.iron), so it still reads as a lantern up close
    lantern(mat, x, y0, y1, z, hw){
      const f = hw * .16, h = y1 - y0;
      b.box(mat.glass, x - hw * .9, x + hw * .9, y0 + f, y1 - f, z - hw * .9, z + hw * .9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(mat.iron, x + sx * hw - f, x + sx * hw + f, y0, y1, z + sz * hw - f, z + sz * hw + f);
      b.box(mat.iron, x - hw - f, x + hw + f, y0 - f, y0 + f, z - hw - f, z + hw + f);
      b.box(mat.iron, x - hw - f, x + hw + f, y1 - f, y1 + f, z - hw - f, z + hw + f);
      // a cross of glazing bars on each face
      b.box(mat.iron, x - f * .5, x + f * .5, y0, y1, z - hw - f * .4, z + hw + f * .4);
      b.box(mat.iron, x - hw - f * .4, x + hw + f * .4, y0, y1, z - f * .5, z + f * .5);
      const cap = new THREE.ConeGeometry(hw * 1.75, h * .42, 4); cap.rotateY(PI / 4); cap.translate(x, y1 + f + h * .21, z);
      b.put(mat.iron, cap);
      b.lathe(mat.iron, [[0, 0], [hw * .25, 0], [hw * .3, hw * .3], [hw * .12, hw * .55], [0, hw * .6]], x, y1 + f + h * .4, z, 6);
    },
    // merge every bin into a mesh and add it; uv maps a material to world-uv
    // scales [su, sv]
    merge(parent, { uv = new Map(), shadows = true } = {}){
      let tris = 0;
      for (const [mat, list] of bins){
        if (uv.has(mat)){ const [su, sv] = uv.get(mat); list.forEach(g => worldUV(g, su, sv)); }
        const merged = mergeGeometries(list, false);
        if (!merged){ console.warn('lights-on: merge failed', mat.name); continue; }
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = mesh.receiveShadow = shadows && !mat.userData.noShadow;
        parent.add(mesh);
        tris += merged.attributes.position.count / 3;
      }
      bins.clear();
      return tris;
    },
  };
  return b;
}

function roofGeo(flatPos, y0, y1){
  const pos = new Float32Array(flatPos);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const n = pos.length / 3, r = new Float32Array(n);
  for (let i = 0; i < n; i++) r[i] = (pos[i * 3 + 1] - y0) / Math.max(y1 - y0, 1e-3);
  g.setAttribute('aRoof', new THREE.BufferAttribute(r, 1));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
