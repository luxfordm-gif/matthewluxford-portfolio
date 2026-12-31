// Cargo Run: the Jeep, the two explorers and the crates. The model faces -z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { splatter } from './textures.js';
import { CRATES } from './sim.js';

const lam = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...extra });

export function createJeep(A) {
  const mud = { value: 0 }, base = { value: 0 };
  const splat = { value: splatter() };
  // paint and trim that take mud from the bottom up, splashed and streaked
  function muddy(mat, reach) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uMud: mud, uBase: base, uSplat: splat });
      sh.vertexShader = 'uniform float uBase; varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vL = vec3(position.x + position.z * .73, (modelMatrix * vec4(position,1.)).y - uBase, position.z + position.x * .61);`);
      sh.fragmentShader = 'uniform float uMud; uniform sampler2D uSplat; varying vec3 vL; float gMud;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float n = texture2D(uSplat, vec2(vL.x + vL.z, vL.y * 1.3) * .75).r - .5;
          float fine = texture2D(uSplat, vec2(vL.z - vL.x, vL.y) * 2.3).r - .5;
          float line = ${reach.toFixed(2)} + uMud * .85;
          gMud = smoothstep(.1, -.16, vL.y - line + n * .9 + fine * .5);
          gMud = max(gMud, smoothstep(.2, .3, fine + n * .4) * .7);
          // sun fade, dust film, rust chips and scratches all over
          float wear = texture2D(uSplat, vec2(vL.x * 1.7 + vL.y, vL.z - vL.y) * .55).r;
          float chip = texture2D(uSplat, vec2(vL.z + vL.y * 1.9, vL.x - vL.y) * 3.1).r;
          diffuseColor.rgb *= .78 + wear * .46;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36,.27,.15), smoothstep(.45, .75, wear) * .4);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.11,.05,.025), smoothstep(.68, .76, chip));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.2,.11,.045), vec3(.34,.21,.09), fine + .5), gMud * .92);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .85, gMud);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - gMud);');
    };
    mat.customProgramCacheKey = () => 'mud' + reach;
    return mat;
  }
  const paintMat = muddy(new THREE.MeshStandardMaterial({ color: 0xc9621c, roughness: 0.48, metalness: 0.15, envMapIntensity: 1 }), 0.72);
  const dark = muddy(lam(0x33363a, { roughness: 0.5, metalness: 0.4 }), 0.66), black = muddy(lam(0x1c1c1e, { roughness: 0.9 }), 0.3), metal = lam(0x9aa0a3), seat = lam(0x6b4326), canvas = lam(0x54663a),
    skin = lam(0xd9a37c), hair = lam(0x5a3318), shirt = lam(0xe8dcc0), blue = lam(0x2f7590), felt = lam(0x8a6a3c), red = lam(0xd8301f, { emissive: 0x551008 }), amber = lam(0xf2a81d, { emissive: 0x3a2500 }), glass = lam(0xbfe3ea, { transparent: true, opacity: 0.25 });

  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const put = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.3);
  const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  const rod = (a, b, r = 0.05, mat = dark) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from);
    const m = new THREE.Mesh(cyl(r, r, d.length(), 7), mat);
    m.position.copy(from).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true;
    body.add(m);
    return m;
  };

  // tub, bonnet, nose (y is metres above the ground at rest)
  put(body, box(1.62, 0.18, 3.1), dark, 0, 0.62, 0);
  put(body, box(1.66, 0.46, 1.0), paintMat, 0, 0.93, -1.05);
  put(body, box(1.3, 0.09, 0.9), paintMat, 0, 1.19, -1.08);
  put(body, box(1.3, 0.34, 0.08), black, 0, 0.92, -1.57);
  for (let i = -3; i <= 3; i++) put(body, box(0.05, 0.3, 0.03), metal, i * 0.11, 0.92, -1.62);
  for (const x of [-0.62, 0.62]) put(body, cyl(0.12, 0.12, 0.06), lam(0xfff2c0, { emissive: 0x8a7a40 }), x, 0.98, -1.61, Math.PI / 2);
  for (const x of [-0.79, 0.79]) {
    put(body, box(0.1, 0.55, 0.85), paintMat, x, 0.98, -0.12);
    put(body, box(0.1, 0.55, 1.05), paintMat, x, 0.98, 1.02);
  }
  // tailgate, lamps, plate, bumper, tow hitch
  put(body, box(1.68, 0.6, 0.1), paintMat, 0, 0.96, 1.56);
  put(body, box(1.3, 0.05, 0.03), dark, 0, 1.12, 1.625);
  put(body, box(0.46, 0.15, 0.03), lam(0xe9e6da), 0, 0.86, 1.63);
  for (const x of [-0.68, 0.68]) {
    put(body, cyl(0.085, 0.085, 0.05), red, x, 1.08, 1.63, Math.PI / 2);
    put(body, cyl(0.055, 0.055, 0.05), amber, x, 0.89, 1.63, Math.PI / 2);
  }
  put(body, box(1.78, 0.16, 0.14), dark, 0, 0.6, 1.66);
  put(body, box(1.78, 0.16, 0.14), dark, 0, 0.6, -1.68);
  put(body, box(0.14, 0.12, 0.2), metal, 0, 0.5, 1.75);
  // arches
  for (const x of [-0.93, 0.93]) for (const z of [-1.12, 1.12]) {
    put(body, new THREE.TorusGeometry(0.6, 0.075, 6, 20, Math.PI * 0.86).rotateZ(Math.PI * 0.07).rotateY(Math.PI / 2).scale(1.9, 1, 1), dark, x, 0.5, z);
  }
  for (const x of [-0.93, 0.93]) put(body, box(0.26, 0.34, 0.03), black, x, 0.56, 1.72, -0.12);
  for (const x of [-0.5, 0, 0.5]) put(body, box(0.02, 0.42, 0.012), black, x, 0.93, 1.615);
  put(body, box(0.26, 0.42, 0.16), lam(0x4c5a34, { roughness: 0.55 }), -0.5, 1.0, 1.73);
  put(body, box(0.09, 0.05, 0.1), dark, -0.5, 1.24, 1.73);
  put(body, box(0.29, 0.03, 0.19), black, -0.5, 1.02, 1.73);
  // windscreen and roll cage
  for (const x of [-0.74, 0.74]) rod([x, 1.2, -0.62], [x, 1.98, -0.5]);
  rod([-0.74, 1.98, -0.5], [0.74, 1.98, -0.5]);
  put(body, box(1.42, 0.6, 0.02), glass, 0, 1.6, -0.56, 0.15).castShadow = false;
  for (const x of [-0.76, 0.76]) {
    rod([x, 0.9, 0.45], [x * 0.93, 2.08, 0.5]);
    rod([x * 0.93, 2.08, 0.5], [x * 0.93, 1.98, -0.5]);
    rod([x * 0.93, 2.08, 0.5], [x, 1.25, 1.45]);
  }
  rod([-0.71, 2.08, 0.5], [0.71, 2.08, 0.5]);
  rod([0.78, 1.2, 1.5], [0.86, 3, 1.62], 0.012, black);
  put(body, box(0.09, 0.06, 0.02), paintMat, 0.91, 2.98, 1.62);
  // seats and dash
  put(body, box(1.45, 0.16, 0.2), dark, 0, 1.2, -0.56);
  put(body, new THREE.TorusGeometry(0.17, 0.028, 6, 16), black, -0.38, 1.33, -0.38, -0.35);
  for (const x of [-0.38, 0.38]) {
    put(body, box(0.56, 0.14, 0.5), seat, x, 0.82, 0.12);
    put(body, box(0.56, 0.62, 0.13), seat, x, 1.14, 0.4, -0.12);
  }

  // the two of them; an arm bends so its hand lands on a point in the Jeep
  const BONE = 0.33, down = new THREE.Vector3(0, -1, 0), to = new THREE.Vector3(), mid = new THREE.Vector3(), pole = new THREE.Vector3(), q = new THREE.Quaternion();
  function reach(person, arm, x, y, z) {
    person.g.updateMatrix();
    to.set(x, y, z).applyMatrix4(person.g.matrix.clone().invert()).sub(arm.upper.position);
    const d = Math.min(to.length(), BONE * 1.99);
    to.normalize();
    const bend = Math.acos(d / (2 * BONE));
    pole.set(arm.side, -0.6, 0.4).addScaledVector(to, -pole.dot(to)).normalize();
    mid.copy(to).multiplyScalar(Math.cos(bend)).addScaledVector(pole, Math.sin(bend)).normalize();
    arm.upper.quaternion.setFromUnitVectors(down, mid);
    to.multiplyScalar(d).addScaledVector(mid, -BONE).normalize().applyQuaternion(q.copy(arm.upper.quaternion).invert());
    arm.lower.quaternion.setFromUnitVectors(down, to);
  }
  function person(x, top, withHat) {
    const g = new THREE.Group();
    g.position.set(x, 0.94, 0.14);
    put(g, new THREE.CapsuleGeometry(0.19, 0.26, 6, 14), top, 0, 0.3, 0);
    put(g, new THREE.SphereGeometry(0.17, 12, 8), top, 0, 0.57, 0).scale.set(1.35, 0.6, 0.9);
    const head = new THREE.Group();
    head.position.set(0, 0.82, 0);
    g.add(head);
    put(head, new THREE.SphereGeometry(0.155, 14, 10), skin, 0, 0, 0);
    put(head, new THREE.SphereGeometry(0.168, 14, 10, 0, 6.3, 0, 1.9), hair, 0, 0.012, 0.015, 0.5);
    let hat = null, tail = null;
    if (withHat) {
      hat = new THREE.Group();
      hat.position.set(0, 0.1, 0);
      put(hat, cyl(0.29, 0.3, 0.03, 18), felt, 0, 0, 0);
      put(hat, cyl(0.14, 0.17, 0.17, 14), felt, 0, 0.09, 0);
      put(hat, cyl(0.173, 0.173, 0.045, 14), black, 0, 0.03, 0);
      head.add(hat);
    } else {
      tail = put(head, new THREE.ConeGeometry(0.085, 0.46, 8), hair, 0, -0.14, 0.19, Math.PI - 0.35);
    }
    const arms = [-1, 1].map((side) => {
      const upper = new THREE.Group(), lower = new THREE.Group();
      upper.position.set(side * 0.23, 0.5, 0);
      put(upper, new THREE.CapsuleGeometry(0.064, BONE - 0.08, 4, 10), top, 0, -BONE / 2, 0);
      lower.position.set(0, -BONE, 0);
      put(lower, new THREE.CapsuleGeometry(0.047, BONE - 0.08, 4, 10), skin, 0, -BONE / 2, 0);
      put(lower, new THREE.SphereGeometry(0.058, 10, 8), skin, 0, -BONE, 0);
      upper.add(lower);
      g.add(upper);
      return { upper, lower, side };
    });
    body.add(g);
    return { g, head, hat, tail, arms };
  }
  const driver = person(-0.38, shirt, true), rider = person(0.38, blue, false);

  // the load: a bedroll, and six crates stacked in two rows
  put(body, cyl(0.17, 0.17, 1.2, 12), canvas, 0, 1.45, 0.62, 0, 0, Math.PI / 2);
  for (const x of [-0.34, 0.34]) put(body, cyl(0.178, 0.178, 0.06, 12), seat, x, 1.45, 0.62, 0, 0, Math.PI / 2);
  const wood = lam(0xffe2bb, { map: A.crate, roughness: 0.65 });
  const body_ = A.geo.crate, lid = A.geo.lid;
  const long = body_.boundingBox.getSize(new THREE.Vector3());
  const crates = [];
  for (let i = 0; i < CRATES; i++) {
    const c = new THREE.Group();
    // the model is long in z: turned side on and squeezed to a cube of cargo
    put(c, body_, wood, 0, -0.15, 0, 0, Math.PI / 2, 0).scale.set(0.34 / long.x, 0.27 / long.y, 0.42 / long.z);
    put(c, lid, wood, 0, 0.115, 0, 0, Math.PI / 2, 0).scale.set(0.34 / long.x, 0.27 / long.y, 0.42 / long.z);
    c.position.set((i % 3 - 1) * 0.46, i < 3 ? 1.12 : 1.43, 1.22);
    c.rotation.y = (i % 2 ? 1 : -1) * 0.05;
    c.userData.home = c.position.clone();
    body.add(c);
    crates.push(c);
  }

  // wheels hang from the root so each can follow its own ground
  const tyre = new THREE.TorusGeometry(0.31, 0.17, 12, 28).rotateY(Math.PI / 2).scale(1.18, 1, 1), tread = box(0.19, 0.08, 0.11);
  const wheels = [[-0.94, -1.2], [0.94, -1.2], [-0.94, 1.2], [0.94, 1.2]].map(([x, z]) => {
    const steer = new THREE.Group(), spin = new THREE.Group();
    steer.position.set(x, 0.47, z);
    steer.add(spin);
    put(spin, tyre, black, 0, 0, 0);
    // chunky lugs in two staggered rows
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      put(spin, tread, black, i % 2 ? 0.095 : -0.095, Math.cos(a) * 0.475, Math.sin(a) * 0.475, a, i % 2 ? 0.3 : -0.3);
    }
    put(spin, cyl(0.24, 0.24, 0.38, 12), metal, 0, 0, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) put(spin, box(0.4, 0.06, 0.42), dark, 0, 0, 0, (i / 3) * Math.PI);
    root.add(steer);
    return { steer, spin, front: z < 0 };
  });

  return { root, body, wheels, crates, driver, rider, mud, base, reach };
}
