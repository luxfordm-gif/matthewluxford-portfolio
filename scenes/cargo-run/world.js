// Cargo Run: the jungle. Everything that does not move with the Jeep.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { soil, foliage, flagCloth } from './textures.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { centre, halfWidth, ground, deckY, rng, ROCKS, PUDDLES, HOLES, BRIDGE, LAKE, FINISH } from './sim.js';

export const SKY = new THREE.Color(0xbfc8b6);
export const SUN = new THREE.Vector3(0.22, 0.42, -0.88).normalize();
const CHUNK = 40, S0 = -24, S1 = 364;
const col = (h) => new THREE.Color(h);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const time = { value: 0 };

// leaves and fronds rock in the breeze, more the higher they are
function sway(mat, amount) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = time;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .4;
        float k = ${amount.toFixed(3)} * max(position.y, 0.);
        transformed.x += sin(uT * 1.3 + ph + position.y) * k;
        transformed.z += cos(uT * 1.1 + ph) * k * .6;
      #endif`);
  };
  const inner = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    inner(sh);
    sh.vertexShader = 'varying float vUp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vUp = position.y;');
    sh.fragmentShader = 'varying float vUp;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.75, 1.4, smoothstep(0., 1.1, vUp)) * vec3(.95, 1.1, .85);');
  };
  mat.customProgramCacheKey = () => 'sway' + amount;
  return mat;
}

function paint(geo, color, top) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, c = new Float32Array(p.count * 3), a = col(color), b = col(top ?? color), t = new THREE.Color();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (let i = 0; i < p.count; i++) {
    t.copy(a).lerp(b, clamp((p.getY(i) - min.y) / (max.y - min.y || 1), 0, 1));
    c.set([t.r, t.g, t.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

// a textured card that rises from its foot and droops at the tip, along +z
function card(len, wide, droop, lift) {
  const g = new THREE.PlaneGeometry(wide, len, 2, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), k = p.getY(i) / len + 0.5;
    p.setXYZ(i, x, len * (lift * k - droop * k * k) + Math.abs(x) * 0.28, len * k);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}
// normals tipped skyward so a clump shades softly, not card by card
function soften(g) {
  const n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i);
    if (v.y < 0) v.negate();
    v.y += 1.4;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
function cluster(n, len, wide, droop, lift, y, r) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const g = card(len * (0.7 + r() * 0.6), wide, droop * (0.7 + r() * 0.6), lift * (0.6 + r() * 0.8));
    g.rotateZ((r() - 0.5) * 0.5);
    g.rotateY((i / n) * Math.PI * 2 + r() * 0.6);
    g.translate(0, y * (0.5 + r()), 0);
    parts.push(g);
  }
  return soften(mergeGeometries(parts));
}
function canopy(r, spread, count, size) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.PlaneGeometry(size, size).toNonIndexed();
    g.rotateX(-0.7 - r() * 0.9);
    g.rotateY(r() * 6.3);
    g.translate((r() - 0.5) * spread, (r() - 0.5) * spread * 0.55, (r() - 0.5) * spread);
    parts.push(g);
  }
  return soften(mergeGeometries(parts));
}

function terrain(scene, A) {
  const xs = [];
  for (let x = -34; x < -8; x += 2.6) xs.push(x);
  for (let x = -8; x < 8; x += 0.32) xs.push(x);
  for (let x = 8; x <= 34.1; x += 2.6) xs.push(x);
  const dirt = col(0xc28a58), dirt2 = col(0x94623c), mud = col(0x5e4128), rock = col(0x8d8b7d), moss = col(0x5d7d35),
    grass = col(0x55812f), grass2 = col(0x7da03c), bed = col(0x4c4a2e), cliff = col(0x6d6353);
  const tx = soil();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: A.ground, normalMap: A['ground-n'], normalScale: new THREE.Vector2(1.5, 1.5), roughness: 1, metalness: 0, envMapIntensity: 0.5 });
  // wet hollows shine
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNoise: { value: tx.map }, uLeaf: { value: A.leafmud }, uCliff: { value: A.cliff }, uStone: { value: A.moss } });
    sh.vertexShader = 'attribute float wet; attribute vec3 surf; varying float vWet; varying vec3 vSurf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWet = wet; vSurf = surf;');
    sh.fragmentShader = 'uniform sampler2D uNoise, uLeaf, uCliff, uStone; varying float vWet; varying vec3 vSurf; float gPool;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
        float big = texture2D(uNoise, vMapUv * .085).g, mid = texture2D(uNoise, vMapUv * .31 + .37).g;
        // trodden mud on the track, leaf litter on the verge, bare strata in the gorge
        float onRoad = smoothstep(.3, .7, vSurf.x + (texture2D(uNoise, vMapUv * .9).g - .35) * .9);
        vec3 dirt = texture2D(map, vMapUv * 1.1).rgb * 1.6;
        dirt = mix(vec3(dot(dirt, vec3(.3, .6, .1))), dirt, .72);
        vec3 verge = mix(texture2D(uLeaf, vMapUv * .8).rgb, texture2D(uLeaf, vMapUv * .23 + .5).rgb, .35) * vec3(.85, 1.65, .7);
        vec3 photo = mix(verge, dirt, onRoad);
        photo = mix(photo, texture2D(uStone, vMapUv * .6).rgb * vec3(.55, .5, .42), vSurf.z * smoothstep(.3, .7, mid));
        photo = mix(photo, texture2D(uCliff, vMapUv * .55).rgb, vSurf.y);
        diffuseColor.rgb *= photo;
        float road = smoothstep(.1, .25, vWet);
        diffuseColor.rgb *= mix(1., .45 + smoothstep(.3, .8, big) * 1.05, road);
        diffuseColor.rgb *= mix(1., .7 + smoothstep(.35, .75, mid) * .55, road);
        gPool = road * (1. - vSurf.y) * smoothstep(.43, .36, texture2D(uNoise, vMapUv * .13 + .61).g + (mid - .5) * .25);
        float damp = road * smoothstep(.52, .38, texture2D(uNoise, vMapUv * .13 + .61).g + (mid - .5) * .25);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075,.045,.022), max(damp * .6, gPool * .85));`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, normalize(vNormal), gPool));')
      .replace('#include <roughnessmap_fragment>', `float pool = smoothstep(.35, .75, texture2D(uNoise, vMapUv * .23).g);
        float roughnessFactor = mix(mix(.95, mix(.75, .34, pool), vWet), .3, gPool);`);
  };
  const step = 0.4, rows = Math.round(CHUNK / step);
  for (let a = S0; a < S1; a += CHUNK) {
    const pos = [], cols = [], idx = [], uvs = [], wet = [], surf = [], c = new THREE.Color();
    for (let j = 0; j <= rows; j++) {
      const s = a + j * step, cx = centre(s), hw = halfWidth(s);
      for (let i = 0; i < xs.length; i++) {
        const x = cx + xs[i], h = ground(x, s), d = Math.abs(xs[i]);
        pos.push(x, h, -s);
        uvs.push(x / 3.4, (s - (s > BRIDGE.from - 1 && s < BRIDGE.to + 1 ? h : 0)) / 3.4);
        let damp = d < hw ? 0.28 : 0;
        if (s > 73 && s < 127 && d < hw) damp = 1;
        else if (s > LAKE.from - 6 && s < LAKE.to + 6 && h < 0.12) damp = 0.9;
        else if (s > 129 && s < 192 && d < hw) damp = 0.5;
        else if (d < hw && Math.abs(d - 0.85) < 0.3) damp = 0.65;
        for (const k of PUDDLES) if (Math.hypot(x - k.x, s - k.s) < k.r * 1.6) damp = 1;
        wet.push(damp);
        const n = Math.sin(x * 1.1 + s * 0.6) * Math.sin(s * 0.8 - x * 0.9), big = Math.sin(x * 0.5 + 1) * Math.sin(s * 0.21);
        const gorge = s > BRIDGE.from && s < BRIDGE.to && h < -0.3;
        const road = gorge ? 0 : clamp((hw + 0.35 - d + n * 0.45) / 0.8, 0, 1);
        const stony = s > 131 && s < 189 && d < hw + 0.6 ? 1 : 0;
        surf.push(road, gorge ? 1 : 0, stony);
        c.setScalar(0.92 + n * 0.1 + big * 0.08);
        if (gorge) c.multiplyScalar(0.75 + 0.25 * Math.sin(h * 2.3 + x * 0.4));
        else if (road > 0.5 && Math.abs(d - 0.85) < 0.28) c.multiplyScalar(0.72);
        if (s > 73 && s < 127 && d < hw) c.multiplyScalar(1 - 0.38 * clamp(Math.min(s - 73, 127 - s) / 6, 0, 1));
        if (s > LAKE.from && s < LAKE.to && h < -0.2) c.multiplyScalar(1 - clamp(-h - 0.2, 0, 0.55));
        cols.push(c.r, c.g, c.b);
      }
    }
    const w = xs.length;
    for (let j = 0; j < rows; j++) for (let i = 0; i < w - 1; i++) {
      const k = j * w + i;
      idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('wet', new THREE.Float32BufferAttribute(wet, 1));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(surf, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    scene.add(m);
  }
}

function planting(scene, r, A) {
  const tx = foliage();
  const leafy = (map, amount, tint = 0xffffff) => sway(new THREE.MeshLambertMaterial({
    map, color: tint, side: THREE.DoubleSide, alphaTest: 0.36, emissive: 0xb8ff90, emissiveMap: map, emissiveIntensity: 0.34,
  }), amount);
  const wood = new THREE.MeshLambertMaterial({ map: A.bark });
  // one sprig or frond out of a sheet of several
  const slice = (geo, from, wide) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, from + uv.getX(i) * wide); return geo; };
  const real = (name, k) => A.geo[name].clone().scale(k, k, k);
  const sprigs = (from, h) => mergeGeometries([0, 1, 2].map((i) => slice(new THREE.PlaneGeometry(h * 0.85, h), from, 0.25).translate(0, h / 2, 0).rotateY(i * 2.1).translate(Math.sin(i * 2.1) * 0.18, 0, Math.cos(i * 2.1) * 0.18)));
  const trunk = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 8, 3).translate(0, h / 2, 0);
  // each kind is one or two [geometry, material] layers
  const fronds = leafy(A.fern, 0.05, 0xffffff), nettles = leafy(A.nettle, 0.03, 0xf4ffe0), sprig = leafy(A.bush, 0.04);
  const kinds = {
    tree: [[trunk(0.14, 0.34, 8), wood], [canopy(r, 4.6, 24, 2.3).translate(0, 7.8, 0), leafy(A.spray, 0.006)]],
    palm: [[trunk(0.09, 0.19, 5), wood], [slice(cluster(15, 2.8, 0.85, 0.8, 0.65, 0.05, r), 0.09, 0.13).translate(0, 4.9, 0), leafy(A.frond, 0.012)]],
    broad: [[real('nettleB', 17), nettles]],
    herb: [[real('nettleA', 11), nettles]],
    bush: [[canopy(r, 1.5, 17, 1).translate(0, 0.8, 0), leafy(A.spray, 0.03)]],
    sprig: [[sprigs(0, 1.3), sprig]],
    sprig2: [[sprigs(0.5, 1.6), sprig]],
    fern: [[real('fernA', 2.3), fronds]],
    fern2: [[real('fernD', 2.6), fronds]],
    grass: [[cluster(5, 0.3, 0.75, 0.1, 2, 0, r), leafy(tx.grass, 0.09)]],
    stone: [[A.geo.rockA.clone().scale(0.36, 0.36, 0.36), new THREE.MeshStandardMaterial({ map: A.rock, roughness: 0.8 })]],
  };
  const overhead = leafy(A.spray, 0.01, 0xd8e8b0);
  const overGeo = canopy(r, 3, 18, 1.8);
  // [kind, how many per chunk, nearest and farthest from the track edge, size]
  const rows = [
    ['grass', 170, -0.35, 4, 0.5, 1.4], ['fern', 75, 0.1, 7, 0.7, 1.7], ['fern2', 75, -0.1, 5, 0.6, 1.5], ['broad', 60, 0, 6, 0.6, 1.4], ['herb', 14, 0.5, 6, 0.8, 1.5],
    ['sprig', 44, 0.6, 8, 0.7, 1.6], ['sprig2', 44, 2, 12, 0.8, 1.9], ['bush', 60, 1.4, 8, 0.6, 1.5], ['bush', 56, 6, 20, 1.6, 3.4],
    ['tree', 24, 3, 12, 0.7, 1.15], ['tree', 36, 10, 28, 0.9, 1.6], ['palm', 9, 2.5, 14, 0.8, 1.25], ['stone', 30, -0.2, 2, 0.15, 0.8],
  ];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), tint = new THREE.Color();
  for (let a = S0; a < S1; a += CHUNK) {
    for (const [kind, n, near, far, lo, hi] of rows) {
      const list = [];
      for (let i = 0; i < n; i++) {
        const s = a + r() * CHUNK, side = r() < 0.5 ? -1 : 1;
        const off = halfWidth(s) + near + r() * (far - near);
        const x = centre(s) + side * off;
        const inGorge = s > BRIDGE.from - 1 && s < BRIDGE.to + 1;
        const inLake = s > LAKE.from - 4 && s < LAKE.to + 4 && off < 10.5;
        // the clearing at the falls
        const open = s > 322 && off < 13;
        if ((inGorge && off < 8) || inLake || open || s > 358) continue;
        const y = inGorge ? -9 : ground(x, s);
        list.push([x, y - 0.05, -s, lo + r() * (hi - lo), r() * 6.3, side]);
      }
      if (!list.length) continue;
      const tints = list.map(() => 0.78 + r() * 0.4);
      for (const [geo, mat] of kinds[kind]) {
        const mesh = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach(([x, y, z, k, turn, side], i) => {
          e.set(0, turn, kind === 'palm' ? side * 0.16 : 0);
          m.compose(p.set(x, y, z), q.setFromEuler(e), sc.setScalar(k));
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i, tint.setRGB(tints[i], tints[i], tints[i] * 0.92));
        });
        mesh.computeBoundingSphere();
        mesh.receiveShadow = true;
        if (kind === 'grass' || kind.startsWith('fern') || kind === 'herb' || kind === 'broad') mesh.layers.set(1);
        scene.add(mesh);
      }
    }
    // boughs that meet over the track, and hanging vines
    const over = [], vines = [];
    for (let i = 0; i < 18; i++) {
      const s = a + r() * CHUNK, side = r() < 0.5 ? -1 : 1;
      if ((s > BRIDGE.from - 8 && s < BRIDGE.to + 8) || (s > LAKE.from - 6 && s < LAKE.to + 6) || s > 312) continue;
      over.push([centre(s) + side * (1.5 + r() * 4.5), 7.4 + r() * 2.6, -s, 0.9 + r() * 0.6]);
      const [bx, by, bz] = over[over.length - 1];
      for (let v = 0; v < 2; v++) vines.push([bx + r() * 1.6 - 0.8, by - 0.2, bz + r() * 1.6 - 0.8, 1 + r() * 1.8]);
    }
    if (over.length) {
      const boughs = new THREE.InstancedMesh(overGeo, overhead, over.length);
      over.forEach(([x, y, z, k], i) => {
        m.compose(p.set(x, y, z), q.setFromEuler(e.set(0, i * 2.2, 0)), sc.setScalar(k));
        boughs.setMatrixAt(i, m);
      });
      boughs.computeBoundingSphere();
      const vine = new THREE.InstancedMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0], [0.09, -0.3], [-0.05, -0.68], [0.04, -1]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 10, 0.016, 4), new THREE.MeshLambertMaterial({ color: 0x55702e }), vines.length);
      vines.forEach(([x, y, z, len], i) => { m.compose(p.set(x, y, z), q.identity(), sc.set(1, len, 1)); vine.setMatrixAt(i, m); });
      vine.computeBoundingSphere();
      scene.add(boughs, vine);
    }
  }
  // boulders sit where the physics says they do
  const stone = new THREE.MeshStandardMaterial({ map: A.rock, color: 0xd8d8c8, roughness: 0.6 });
  ['rockA', 'rockB'].forEach((name, which) => {
    const geo = A.geo[name], size = geo.boundingBox.getSize(new THREE.Vector3()), mine = ROCKS.filter((_, i) => i % 2 === which);
    const boulders = new THREE.InstancedMesh(geo, stone, mine.length);
    mine.forEach((k, i) => {
      const h = k.h * 1.4, wide = (k.r * 1.25) / Math.max(size.x, size.z);
      m.compose(p.set(k.x, ground(k.x, k.s) - h * 0.93, -k.s), q.setFromEuler(e.set(0, i * 2.4, 0)), sc.set(wide, h / size.y, wide));
      boulders.setMatrixAt(i, m);
    });
    boulders.castShadow = boulders.receiveShadow = true;
    boulders.computeBoundingSphere();
    scene.add(boulders);
  });
}

// water: dark from above, sky at a glancing angle, rippled, with rings round the Jeep
export const mirror = { map: { value: null }, matrix: { value: new THREE.Matrix4() }, on: { value: 0 } };
export function waterMaterial(deep, opacity, shine = 1) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uT: time, uJeep: { value: new THREE.Vector3() }, uDeep: { value: col(deep) }, uSky: { value: SKY }, uSun: { value: SUN },
      uOp: { value: opacity }, uHoles: { value: HOLES.map((h) => new THREE.Vector3(h.x, -h.s, h.r)) },
      uMirror: mirror.map, uMatrix: mirror.matrix, uOn: mirror.on, uShine: { value: shine },
    },
    vertexShader: `uniform mat4 uMatrix; varying vec3 vW; varying vec4 vM; varying vec2 vU;
      void main(){ vU = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vM = uMatrix * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uT, uOp, uOn, uShine; uniform vec3 uJeep, uDeep, uSky, uSun; uniform vec3 uHoles[3]; uniform sampler2D uMirror;
      varying vec3 vW; varying vec4 vM; varying vec2 vU;
      void main(){
        vec2 p = vW.xz;
        float d = distance(p, uJeep.xy);
        float ring = sin(d * 7. - uT * 9.) * exp(-d * .45) * uJeep.z;
        vec2 g = vec2(cos(p.x*2.1 + uT*1.2) + cos((p.x+p.y)*3.7 - uT*1.7)*.6, cos(p.y*2.6 - uT) + cos((p.x-p.y)*3.1 + uT*1.4)*.6) * .018;
        g += normalize(p - uJeep.xy + .001) * ring * .3;
        vec3 n = normalize(vec3(-g.x, 1., -g.y));
        vec3 v = normalize(cameraPosition - vW);
        float f = .1 + .9 * pow(1. - max(dot(n, v), 0.), 2.5);
        vec3 r = reflect(-v, n);
        vec3 refl = mix(uSky * .6, texture2D(uMirror, vM.xy / vM.w + g * 1.4).rgb, uOn);
        vec3 c = mix(uDeep * .5, refl * uShine, clamp(f * 1.6, 0., .92));
        float hole = 0.;
        for (int i = 0; i < 3; i++) hole = max(hole, smoothstep(uHoles[i].z, uHoles[i].z * .35, distance(p, uHoles[i].xy)));
        c = mix(c, vec3(.004,.018,.02), hole * .7);
        c += vec3(1.3, 1.05, .65) * pow(max(dot(r, uSun), 0.), 320.) * uShine;
        c += vec3(.7) * smoothstep(.55, 1., ring) * .4;
        float fog = smoothstep(30., 120., distance(cameraPosition, vW));
        float a = mix(uOp + f * .3 + hole * .15, 1., fog);
        if (uShine < .9) a *= smoothstep(1., .55, length(vU - .5) * 2. + .09 * sin(atan(vU.y - .5, vU.x - .5) * 7.));
        gl_FragColor = vec4(mix(c, uSky, fog), a);
      }`,
  });
}

function water(scene) {
  const out = [];
  const pud = waterMaterial(0x3a2c16, 0.8, 0.4);
  for (const p of PUDDLES) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(p.r * 0.96, 36).rotateX(-Math.PI / 2), pud);
    m.position.set(p.x, ground(p.x, p.s) + 0.1, -p.s);
    scene.add(m);
  }
  const lake = waterMaterial(0x1d4a3c, 0.55);
  const lm = new THREE.Mesh(new THREE.PlaneGeometry(26, LAKE.to - LAKE.from - 3).rotateX(-Math.PI / 2), lake);
  lm.position.set(centre(277), LAKE.level, -(LAKE.from + LAKE.to) / 2);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(70, 34).rotateX(-Math.PI / 2), waterMaterial(0x1f5a55, 0.9));
  river.position.set(0, -8.2, -(BRIDGE.from + BRIDGE.to) / 2);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(30, 16).rotateX(-Math.PI / 2), waterMaterial(0x1d5a58, 0.9));
  pool.position.set(0, 0.07, -350);
  scene.add(lm, river, pool);
  // ford markers
  const post = new THREE.MeshLambertMaterial({ color: 0x7a5a36 }), flag = new THREE.MeshLambertMaterial({ color: 0xb4562a });
  for (let s = LAKE.from + 5; s < LAKE.to - 3; s += 9) for (const side of [-1, 1]) {
    const x = centre(s) + side * 5.4;
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.8, 6), post), b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), flag);
    a.position.set(x, 0.1, -s);
    b.position.set(x, 1.05, -s);
    scene.add(a, b);
  }
  out.push(pud, lake, river.material, pool.material);
  return out;
}

function bridge(scene, r, A) {
  const bark = new THREE.MeshLambertMaterial({ map: A.bark });
  const board = new THREE.MeshStandardMaterial({ map: A.plank, normalMap: A['plank-n'], normalScale: new THREE.Vector2(1.6, 1.6), color: 0xf2e6d8, roughness: 0.75 });
  const planks = [];
  // each plank shows a different couple of boards from the photograph
  const cuts = Array.from({ length: 6 }, (_, k) => {
    const g = new THREE.BoxGeometry(1, 0.11, 0.46), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.9 + k * 0.17, uv.getY(i) * 0.135 + k * 0.163);
    return g;
  });
  for (let s = BRIDGE.from + 0.25; s < BRIDGE.to; s += 0.56) {
    const m = new THREE.Mesh(cuts[(r() * 6) | 0], board);
    m.scale.x = BRIDGE.half * 2 + r() * 0.25;
    m.position.set(centre(s) + (r() - 0.5) * 0.1, deckY(s) - 0.07, -s);
    m.rotation.y = (r() - 0.5) * 0.07;
    m.castShadow = m.receiveShadow = true;
    m.userData = { s, y: m.position.y, rz: 0, v: 0 };
    planks.push(m);
    scene.add(m);
  }
  const rope = new THREE.MeshLambertMaterial({ color: 0xc2a36b });
  const at = (s, side, h) => new THREE.Vector3(centre(s) + side * (BRIDGE.half + 0.1), deckY(s) + h, -s);
  for (const side of [-1, 1]) {
    for (const [h, sag, rad] of [[1.05, 0.16, 0.045], [-0.12, 0, 0.07]]) {
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const s = BRIDGE.from + (i * 40) / 32;
        pts.push(at(s, side, h - (i % 4 === 2 ? sag : 0)));
      }
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, rad, 5), rope));
    }
    for (let s = BRIDGE.from; s <= BRIDGE.to; s += 5) {
      const end = s === BRIDGE.from || s === BRIDGE.to;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, end ? 2.4 : 1.2, 8), bark);
      post.position.copy(at(s, side, end ? 0.8 : 0.5));
      post.castShadow = true;
      scene.add(post);
    }
  }
  return planks;
}

function falls(scene, r, A) {
  // the cliff
  const face = A.cliff.clone(), bumps = A['cliff-n'].clone();
  for (const x of [face, bumps]) { x.repeat.set(7, 2.7); x.needsUpdate = true; }
  const g = new THREE.PlaneGeometry(90, 34, 240, 100);
  const p = g.attributes.position, c = new Float32Array(p.count * 3), a = col(0xd8d0c0), b = col(0x8d897c), m = col(0x5f8a38), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const bulge = 2.2 * Math.sin(x * 0.42) * Math.sin(x * 0.13 + 2) + 0.9 * Math.sin(x * 1.3 + y * 0.2) + 0.35 * Math.sin(x * 2.7 - y * 1.9) * Math.sin(y * 3.1 + x);
    p.setZ(i, bulge - Math.max(0, y) * 0.18);
    if (y > 9 + Math.sin(x * 0.3) * 4) p.setY(i, Math.min(y, 9 + Math.sin(x * 0.3) * 4 + r()));
    t.copy(a).lerp(b, clamp(Math.sin(x * 1.7) * 0.6 + r() * 0.4, 0, 1));
    if (p.getY(i) > 7 + Math.sin(x * 0.3) * 4 || r() < 0.06) t.lerp(m, 0.85);
    c.set([t.r, t.g, t.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  const cliff = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, map: face, normalMap: bumps }));
  cliff.position.set(0, 5, -362);
  scene.add(cliff);
  const fall = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: time, uSky: { value: SKY } },
    vertexShader: `varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; uniform vec3 uSky; varying vec2 vU; varying float vD;
      float h(float n){ return fract(sin(n) * 43758.5); }
      void main(){
        float col = floor(vU.x * 26.);
        float streak = .55 + .45 * sin(vU.y * (16. + h(col) * 12.) + uT * (7. + h(col + 3.) * 4.) + h(col + 7.) * 6.);
        float edge = smoothstep(0., .18, vU.x) * smoothstep(1., .82, vU.x);
        float fog = smoothstep(30., 120., vD);
        gl_FragColor = vec4(mix(mix(vec3(.68,.86,.86), vec3(1.), streak), uSky, fog), edge * (.55 + .4 * streak) * (1. - fog * .7));
        #include <colorspace_fragment>
      }`,
  });
  for (const [x, w] of [[-6.5, 3.2], [2, 5], [11, 2.2]]) {
    const h = 13.8 + 4 * Math.sin(x * 0.3);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fall);
    f.position.set(x, h / 2, -357.5);
    scene.add(f);
  }
}

// a wooden pole with a cloth that ripples in the wind; side says which way it flies
function flag(scene, x, z, side, map, pole, size, barkMap) {
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, pole, 8), new THREE.MeshStandardMaterial({ map: barkMap, color: 0xd0b898, roughness: 0.9 }));
  stick.position.set(x, pole / 2 - 0.1, z);
  stick.castShadow = true;
  const mat = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.85, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = time;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        objectNormal = normalize(vec3(-cos(uv.x * 9. - uT * 5. + uv.y * 2.) * uv.x * 1.1, 0., 1.));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.z += sin(uv.x * 9. - uT * 5. + uv.y * 2.) * .11 * uv.x;
        transformed.y -= uv.x * uv.x * .14;`);
  };
  mat.customProgramCacheKey = () => 'flag';
  const geo = new THREE.PlaneGeometry(1.45 * size, 0.92 * size, 24, 8).translate(0.725 * size, 0, 0);
  const cloth = new THREE.Mesh(geo, mat);
  cloth.position.set(x, pole - 0.62 * size, z);
  if (side > 0) cloth.rotation.y = Math.PI;
  cloth.castShadow = true;
  scene.add(stick, cloth);
}

export function buildWorld(scene, A) {
  const r = rng(11);
  terrain(scene, A);
  planting(scene, r, A);
  const waters = water(scene);
  const planks = bridge(scene, r, A);
  falls(scene, r, A);
  const green = flagCloth('#3f7d3a'), chequered = flagCloth(null, true);
  for (const side of [-1, 1]) {
    flag(scene, centre(9) + side * 2.75, -9, side, green, 3.3, 1, A.bark);
    flag(scene, centre(FINISH) + side * 2.9, -FINISH - 1, side, chequered, 3.6, 1.15, A.bark);
  }

  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uSky: { value: SKY } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uSky; varying vec3 vD;
      void main(){
        vec3 c = mix(uSky, vec3(.28,.52,.68), smoothstep(.02, .75, vD.y));
        float toSun = max(dot(normalize(vD), normalize(vec3(.22,.42,-.88))), 0.);
        c += vec3(1.,.8,.4) * (pow(toSun, 10.) * .35 + pow(toSun, 120.) * 2.5);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);
  const puddleSpots = PUDDLES.map((p) => [p.s, ground(p.x, p.s) + 0.1]);
  return { sky, planks, waters, puddleSpots };
}
