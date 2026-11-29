// London behind the row (29 Nov 2026, after Matthew's key art and
// environment sheet): the snow running back and rising gently into a hill,
// rows of distant terraces and rooftops climbing it with chimneys, a few
// church spires and a dome, a terrace either side on a street behind the
// row with its lamps, and the London Eye. All of it hazed by the fog by day;
// after dark the windows light one by one and cut through the haze.
//
// Everything static goes into ctx.bf (one merged mesh per material, no
// shadows), in one material with vertex colours whose shader draws the
// windows from world position (no textures) and lights them from the
// shared clock (materials.js U.uN), so nothing here needs a per-frame call.
// The Eye turns on U.uT in its vertex shader (the stage holds uT at 0 for
// reduced motion, so it holds still) and its lights come on with the lamps.
import * as THREE from 'three';
import { fillAttr } from '../kit/geo.js';
import { rng } from '../kit/tex.js';
import { commonGLSL } from '../kit/shaders.js';
import { U, SNOW } from './materials.js';

const PI = Math.PI;
const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// the ground behind: flat to z -90, then up a gentle hill, a little higher
// in places across
export const hill = (x, z) => 14 * sst(-110, -270, z) * (1 + .1 * Math.sin(x * .017 + 1.3));

// the terraces either side behind the row, along a street of their own
// (x0, x1, z of their fronts)
export const SIDE = [[-75, -22, -58], [20, 80, -64]];

// --------------------------------------------------------------- material
// GLSL: lamps on, as tod.js lightKeys lOn (dusk to dawn)
const lampsGLSL = `float lampsOn(float N){ return max(smoothstep(.45, .7, N), 1. - smoothstep(.012, .034, N)); }`;

// one patch for everything back here. Options:
//   windows  facades with aWin (on, base y, eave y, seed) get a grid of
//            sash windows, dark glass by day, lit at random after dusk
//   flood    a colour multiplied in as emissive while the lamps are on
//            (the clock tower's floodlights, the Eye's capsules)
//   spin     turn the vertices about local z at this many radians a second
//            of U.uT (the Eye)
//   fogCut   how much of the fog lit things cut through (0..1)
export function skyMat({ color = [1, 1, 1], vertexColors = false, windows = false, flood = null, spin = 0, fogCut = .7, haze = 1, name = 'sky', side } = {}){
  // unlit in three's terms (MeshBasic): the shader lights it itself from
  // the hemisphere and the sun (SKY, copied from the scene's lights every
  // frame by lightHook), which is far cheaper per dot than Lambert's loop
  // over every light in the street, and nothing back here needs the lamps
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), vertexColors });
  if (side) m.side = side;
  m.name = name;
  if (windows) m.userData.attrs = { aWin: [4, [0, 0, 0, 0]] };
  m.userData.noShadow = true;
  const key = `painted-row:sky:${name}:${windows ? 1 : 0}:${flood ? flood.join(',') : '-'}:${spin}:${fogCut}:${haze}`;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, SKY);
    let vs = s.vertexShader, fs = s.fragmentShader;
    vs = `uniform float uT;\nvarying vec3 vWp, vWn;\n${windows ? 'attribute vec4 aWin;\nvarying vec4 vWin;\n' : ''}` + vs;
    const rot = v => spin ? `{ float a = uT * ${spin.toFixed(5)}; float c = cos(a), sn = sin(a); ${v}.xy = mat2(c, sn, -sn, c) * ${v}.xy; }` : '';
    vs = vs.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + rot('transformed'));
    vs = vs.replace('#include <project_vertex>', `#include <project_vertex>
      vec3 nn = normal; ${rot('nn')}
      vWp = (modelMatrix * vec4(transformed, 1.)).xyz;
      vWn = normalize(mat3(modelMatrix) * nn);
      ${windows ? 'vWin = aWin;' : ''}`);
    fs = `uniform float uN, uT;\nuniform vec3 uSkyC, uGndC, uSunC, uSunD;\nvarying vec3 vWp, vWn;\n${windows ? 'varying vec4 vWin;\n' : ''}float gLit = 0.;\n${commonGLSL}\n${lampsGLSL}\n` + fs;
    fs = fs.replace('vec3 outgoingLight = reflectedLight.indirectDiffuse;', `
      vec3 wn = normalize(vWn);
      vec3 totalEmissiveRadiance = vec3(0.);
      {
        float lOn = lampsOn(uN);
        ${flood ? `totalEmissiveRadiance += diffuseColor.rgb * vec3(${flood.map(v => v.toFixed(3)).join(',')}) * lOn; gLit = lOn;` : ''}
        ${windows ? `
        if (vWin.x > .5 && abs(wn.y) < .5){
          // a grid of sashes, 1.5 across and a storey (2.9) up, from the
          // facade's own base to under its eaves
          vec2 tg = normalize(vec2(-wn.z, wn.x));
          vec2 q = vec2(dot(vWp.xz, tg) / 1.5, (vWp.y - vWin.y) / 2.9);
          vec2 cell = floor(q), f = fract(q);
          float win = step(.34, f.x) * step(f.x, .66) * step(.3, f.y) * step(f.y, .78)
            * step(0., q.y) * step(vWin.y + (cell.y + 1.) * 2.9, vWin.z + .3);
          float h = hash2(cell + vWin.w * 13.1), h2 = hash2(cell * 1.7 + vWin.w * 3.3 + 5.);
          float th = .46 + .3 * h, off = .012 + .02 * h2;
          float on = step(h2, .5) * max(smoothstep(th, th + .03, uN), step(h, .3) * (1. - smoothstep(off, off + .005, uN)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .11, .15), win * .6);
          // a few curtains drawn and a few rooms cooler than the rest
          vec3 lc = mix(vec3(1., .5, .17), vec3(1., .72, .42), h2) * (1.3 + .8 * h);
          lc = mix(lc, vec3(.75, .32, .2), step(.85, fract(h * 7.3)));
          totalEmissiveRadiance += win * on * lc;
          gLit = max(gLit, win * on);
        }` : ''}
      }
      vec3 outgoingLight = diffuseColor.rgb * (mix(uGndC, uSkyC, .5 * wn.y + .5) + uSunC * max(dot(wn, uSunD), 0.)) + totalEmissiveRadiance;`);
    fs = fs.replace('#include <fog_fragment>', `#ifdef USE_FOG
      float fogFactor = (1.0 - exp(-max(vFogDepth - fogNear, 0.0) * fogFar)) * (1. - ${fogCut.toFixed(2)} * gLit) * ${haze.toFixed(2)};
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
    #endif`);
    s.vertexShader = vs; s.fragmentShader = fs;
  };
  return m;
}

// the light the sky materials see, copied from the scene's hemisphere and
// sun as each frame draws (three's lights at intensity PI give a Lambert
// surface colour × light colour, so the same here)
const SKY = { uSkyC: { value: new THREE.Color() }, uGndC: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3(0, 1, 0) } };
// an invisible object drawn first each frame whose onBeforeRender copies
// the lights, so nothing in main.js has to call anything
function lightHook(scene){
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  const hook = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  hook.frustumCulled = false;
  hook.renderOrder = -10;
  let hemi = null, sun = null;
  const d = new THREE.Vector3();
  hook.onBeforeRender = () => {
    if (!hemi) scene.traverse(o => { if (o.isHemisphereLight) hemi = o; if (o.isDirectionalLight) sun = o; });
    if (hemi){ SKY.uSkyC.value.copy(hemi.color).multiplyScalar(hemi.intensity / PI); SKY.uGndC.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity / PI); }
    if (sun){ SKY.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity / PI); SKY.uSunD.value.copy(d.subVectors(sun.position, sun.target.position).normalize()); }
  };
  scene.add(hook);
}

// --------------------------------------------------------------- pieces
// a geometry with its colour and window attributes filled
function dress(g, col, win){
  g = g.index ? g.toNonIndexed() : g;
  fillAttr(g, 'color', 3, col);
  fillAttr(g, 'aWin', 4, win || [0, 0, 0, 0]);
  return g;
}
// a prism along x from an outline in (z, y)
function prismX(pts, x0, x1){
  const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false, curveSegments: 1 });
  g.rotateY(PI / 2); g.translate(x0, 0, 0);
  return g;
}
const boxG = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

const WALLS = [
  [.82, .77, .66], [.86, .82, .72], [.78, .72, .6], // cream stucco
  [.56, .47, .34], [.6, .52, .38],                  // London stock brick
  [.5, .24, .16], [.44, .2, .14],                   // red brick
  [.66, .66, .68],                                  // grey render
  [.7, .55, .5], [.55, .62, .7],                    // a pink and a blue, now and then
];
const ROOF = [SNOW[0] * .97, SNOW[1] * .97, SNOW[2]];
const BRICK = [.42, .2, .13], DARK = [.04, .04, .05];

// a building in local coords: front along x0..x1 at z = 0, back at -d,
// standing on y0 with its eaves at y0 + h (and a footing down into the
// hill). roof: 'gable' | 'mansard' | 'flat'. detail adds a cornice, a
// string course, a door and area railings (the near crescent)
function building(b, mat, { x0, x1, d, y0, h, roof = 'gable', wall, seed, chim = 1, detail = false, m4 = null }){
  const put = g => b.put(mat, g, m4);
  const ye = y0 + h;
  put(dress(boxG(x0, x1, y0 - 4, ye, -d, 0), wall, [1, y0, ye, seed]));
  const rr = rng(seed * 7 + 3);
  let ridge = ye;
  if (roof === 'gable'){
    const rh = Math.min(d * .32, 3.2);
    ridge = ye + rh;
    put(dress(prismX([[.12, ye], [-d / 2, ridge], [-d - .12, ye]], x0 - .05, x1 + .05), ROOF));
  } else if (roof === 'mansard'){
    const rh = 2.6;
    ridge = ye + rh;
    put(dress(prismX([[.1, ye], [-.7, ye + rh * .85], [-1.3, ridge], [-d + 1, ridge], [-d - .1, ye]], x0, x1), ROOF));
    // dormers through the steep front slope (the near crescent only)
    const n = detail ? Math.max(1, Math.floor((x1 - x0) / 2.2)) : 0;
    for (let k = 0; k < n; k++){
      const xc = x0 + (x1 - x0) * (k + .5) / n;
      put(dress(boxG(xc - .45, xc + .45, ye + .5, ye + 1.7, -.9, -.25), wall, [1, ye + .1, ye + 2.4, seed + 50]));
      put(dress(boxG(xc - .52, xc + .52, ye + 1.7, ye + 1.85, -1, -.2), ROOF));
    }
  } else {
    put(dress(boxG(x0, x1, ye, ye + .5, -.35, 0), wall));
    put(dress(boxG(x0, x1, ye + .5, ye + .65, -.4, .05), ROOF));
    put(dress(boxG(x0, x1, ye - .02, ye + .08, -d, -.35), ROOF));
  }
  // chimney stacks on the party walls, snow on top, pots for the near ones
  for (let k = 0; k < chim; k++){
    const xc = k ? x1 - .5 : x0 + .5, zc = -d * (.35 + .3 * rr());
    const top = ridge + .9 + .6 * rr();
    put(dress(boxG(xc - .45, xc + .45, ye, top, zc - .35, zc + .35), BRICK));
    put(dress(boxG(xc - .5, xc + .5, top, top + .14, zc - .4, zc + .4), ROOF));
    if (detail) for (const o of [-.22, .22]) put(dress(new THREE.CylinderGeometry(.08, .1, .4, 5).translate(xc + o, top + .34, zc), [.45, .22, .12]));
  }
  if (detail){
    // a cornice and a first-floor string course in white, snow on both
    const cream = [.86, .84, .8];
    put(dress(boxG(x0, x1, ye - .35, ye, 0, .22), cream));
    put(dress(boxG(x0, x1, ye, ye + .06, 0, .24), ROOF));
    put(dress(boxG(x0, x1, y0 + 3.1, y0 + 3.25, 0, .14), cream));
    put(dress(boxG(x0, x1, y0 + 3.25, y0 + 3.3, 0, .15), ROOF));
    // a front door in a white portico with snow on its top, on the right
    const dx = x1 - 1.05;
    put(dress(boxG(dx - .45, dx + .45, y0, y0 + 2.2, 0, .02), DARK));
    put(dress(boxG(dx - .65, dx + .65, y0 + 2.2, y0 + 2.5, 0, .45), cream));
    put(dress(boxG(dx - .65, dx + .65, y0 + 2.5, y0 + 2.58, 0, .45), ROOF));
    for (const s of [-1, 1]) put(dress(boxG(dx + s * .56 - .07, dx + s * .56 + .07, y0, y0 + 2.2, .3, .44), cream));
    // the area railings along the front, snow on the top rail
    put(dress(boxG(x0, dx - .7, y0, y0 + .9, 1.1, 1.14), DARK));
    put(dress(boxG(x0, dx - .7, y0 + .9, y0 + .96, 1.08, 1.16), ROOF));
  }
}

// a church: a square tower, a belfry stage and a spire with a little snow
function church(b, mat, x, z, y0, { h = 13, w = 2.6, spire = 11, seed = 1 } = {}){
  const stone = [.62, .6, .55];
  b.put(mat, dress(boxG(x - w / 2, x + w / 2, y0 - 3, y0 + h, z - w / 2, z + w / 2), stone, [1, y0 + h - 3.5, y0 + h, seed]));
  b.put(mat, dress(boxG(x - w / 2 - .15, x + w / 2 + .15, y0 + h, y0 + h + .3, z - w / 2 - .15, z + w / 2 + .15), ROOF));
  const sp = new THREE.ConeGeometry(w * .48, spire, 8).rotateY(PI / 8).translate(x, y0 + h + .3 + spire / 2, z);
  b.put(mat, dress(sp, [.36, .37, .42]));
  // pinnacles at the corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]){
    const p = new THREE.ConeGeometry(.22, 1.6, 4).translate(x + sx * w * .45, y0 + h + 1.1, z + sz * w * .45);
    b.put(mat, dress(p, stone));
  }
}

// a dome on a drum with a lantern (a cathedral, far off on the left)
function dome(b, mat, x, z, y0, s = 1){
  const stone = [.7, .68, .62];
  b.put(mat, dress(boxG(x - 9 * s, x + 9 * s, y0 - 3, y0 + 10 * s, z - 6 * s, z + 6 * s), stone, [1, y0, y0 + 10 * s, 77]));
  b.put(mat, dress(new THREE.CylinderGeometry(5 * s, 5 * s, 5 * s, 16, 1, true).translate(x, y0 + 12.5 * s, z), stone, [1, y0 + 10 * s, y0 + 15 * s, 78]));
  const prof = [];
  for (let i = 0; i <= 8; i++){ const a = i / 8 * PI / 2; prof.push(new THREE.Vector2(Math.cos(a) * 5.4 * s + .01, Math.sin(a) * 6 * s)); }
  b.put(mat, dress(new THREE.LatheGeometry(prof, 16).translate(x, y0 + 15 * s, z), [.55, .58, .62]));
  b.put(mat, dress(new THREE.CylinderGeometry(.9 * s, .9 * s, 2.6 * s, 8).translate(x, y0 + 22 * s, z), stone));
  b.put(mat, dress(new THREE.ConeGeometry(1.1 * s, 2.4 * s, 8).translate(x, y0 + 24.5 * s, z), [.55, .45, .2]));
  for (const sx of [-1, 1]) b.put(mat, dress(new THREE.CylinderGeometry(1.6 * s, 1.6 * s, 7 * s, 8).translate(x + sx * 8 * s, y0 + 13.5 * s, z + 4 * s), stone, [1, y0 + 10 * s, y0 + 17 * s, 79]));
}

// --------------------------------------------------------------- the build
export function buildSkyline(ctx, { avoid = [] } = {}){
  const { M, bulbs } = ctx;
  const b = ctx.bf;
  lightHook(ctx.scene);
  const mat = skyMat({ vertexColors: true, windows: true, fogCut: .5, name: 'city' });
  const r = rng(301);
  const _cnt = () => [...b.bins.values()].flat().reduce((a, g) => a + g.attributes.position.count / 3, 0); let _c0 = _cnt();
  const _log = l => { const c = _cnt(); console.warn('TRIS', l, c - _c0); _c0 = c; };
  const blocked = (x, z, w) => avoid.some(([ax, az, ar]) => Math.abs(x - ax) < ar + w / 2 && Math.abs(z - az) < ar + 6);

  // the ground: a wide sheet of snow under the main ground (which covers
  // x, z -40..40), running back and up the hill
  {
    const g = new THREE.PlaneGeometry(760, 470, 38, 47).rotateX(-PI / 2).translate(0, 0, -250);
    const p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++){
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, z < -38 ? hill(x, z) : -.03);
      const v = .93 + .07 * Math.sin(x * .37 + z * .21) * Math.sin(z * .13);
      col.push(v, v, v);
    }
    g.computeVertexNormals();
    const gg = g.toNonIndexed();
    const cc = new Float32Array(gg.attributes.position.count * 3);
    for (let i = 0; i < cc.length; i += 3) cc[i] = SNOW[0], cc[i + 1] = SNOW[1], cc[i + 2] = SNOW[2];
    gg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    fillAttr(gg, 'aWin', 4, [0, 0, 0, 0]);
    b.put(mat, gg);
  }

  _log('ground');
  // rows of terraces up the hill, nearest first (so the depth test throws
  // away most of what's behind); the last row has no gaps, so the sky's
  // far woods never show through
  const ROWS = [-118, -150, -246, -272, -300, -330, -362, -396];
  ROWS.forEach((zr, ri) => {
    const last = ri === ROWS.length - 1;
    const span = 120 + Math.abs(zr) * .9;
    let x = -span - r() * 8;
    while (x < span){
      const w = (5 + r() * 5) * (1 + ri * .1);
      const xc = x + w / 2, z = zr + (r() - .5) * 3;
      if (!blocked(xc, z, w) && (last || r() > (ri < 2 ? .45 : .08))){
        const storeys = last ? 4 + Math.floor(r() * 2) : ri < 2 ? 2 + Math.floor(r() * 2) : 3 + Math.floor(r() * 2);
        const y0 = hill(xc, z);
        const roofs = ['gable', 'gable', 'mansard', 'flat'];
        building(b, mat, {
          x0: x, x1: x + w, d: 8 + r() * 5, y0, h: storeys * 2.9 + .6 + r() * .6,
          roof: roofs[Math.floor(r() * roofs.length)], wall: WALLS[Math.floor(r() * WALLS.length)],
          seed: ri * 100 + Math.floor(xc), chim: ri < 4 ? 1 + Math.floor(r() * 2) : 0,
          m4: new THREE.Matrix4().makeTranslation(0, 0, z),
        });
      }
      x += w + (r() < .12 && !last ? r() * 4 : 0);
    }
  });
  _log('rows');
  // church spires and a dome rising out of the roofs
  for (const [x, z, h, sp] of [[-118, -300, 14, 12], [-64, -255, 12, 10], [52, -290, 14, 13], [96, -250, 12, 10], [-170, -340, 15, 13], [150, -330, 15, 13], [6, -320, 13, 12], [-20, -150, 9, 8]]){
    church(b, mat, x, z, hill(x, z), { h, spire: sp, seed: x });
  }
  dome(b, mat, -44, -330, hill(-44, -330), 1.1);

  _log('churches');
  // a terrace either side, nearer, along a street behind the row (the
  // street going on past the trees), its lamps lit at night
  for (const [x0, x1, z] of SIDE){
    let x = x0;
    while (x < x1){
      const w = 4.6 + r() * 1.6;
      if (!blocked(x + w / 2, z, w)) building(b, mat, { x0: x, x1: x + w, d: 9, y0: 0, h: 8.4 + Math.floor(r() * 2) * 2.4, roof: r() < .5 ? 'mansard' : 'gable', wall: WALLS[Math.floor(r() * 6)], seed: 700 + Math.floor(x), chim: 2, detail: true, m4: new THREE.Matrix4().makeTranslation(0, 0, z) });
      x += w;
    }
    for (let lx = x0 + 3; lx < x1; lx += 9){
      b.put(mat, dress(boxG(lx - .08, lx + .08, 0, 3.4, z + 2.6, z + 2.76), DARK));
      bulbs.add(new THREE.Vector3(lx, 3.6, z + 2.68), 970 + lx, 2, .8, [1, .8, .55]);
    }
  }
  _log('side');
}

// --------------------------------------------------------------- the Eye
// The London Eye far off behind the row's left end: a thin rim on a cone
// of spokes to the hub, the A-frame legs leaning in from behind, and 32
// capsules round the outside of the rim. It turns on the clock (one turn
// in about five minutes) and after dark the rim and the spokes light up
// in soft pink and white, the capsules warm.
export const EYE = { x: -24, z: -190, R: 8, ry: .28 };
export function buildEye(ctx){
  const { scene } = ctx;
  const { x, z, R, ry } = EYE;
  const y0 = hill(x, z);
  const hubY = y0 + R + 1.2;
  const SPIN = 2 * PI / 300;
  const group = new THREE.Group();
  group.position.set(x, hubY, z);
  group.rotation.y = ry;
  scene.add(group);

  const steel = skyMat({ color: [.4, .42, .48], spin: SPIN, flood: [1.2, .75, 1.3], fogCut: .55, haze: .45, name: 'eyeSteel' });
  const capsM = skyMat({ color: [.5, .58, .66], spin: SPIN, flood: [1.1, .85, .6], fogCut: .5, haze: .45, name: 'eyeCaps' });
  const legM = skyMat({ color: [.4, .42, .48], name: 'eyeLegs', flood: [.4, .3, .45], fogCut: .3, haze: .45 });

  // the rim: two rings a little apart (it's a truss), and the spokes from
  // both rings to either end of the hub, so they read as a shallow cone
  const parts = [];
  for (const zz of [-.35, .35]) parts.push(new THREE.TorusGeometry(R, .09, 4, 72).translate(0, 0, zz));
  const NS = 32;
  const spokes = [];
  for (let k = 0; k < NS; k++){
    const a = k / NS * 2 * PI, c = Math.cos(a), s = Math.sin(a);
    for (const [zr, zh] of [[-.35, -1.1], [.35, 1.1]]) spokes.push(c * R, s * R, zr, 0, 0, zh);
  }
  parts.push(new THREE.CylinderGeometry(.4, .4, 2.4, 8).rotateX(PI / 2));
  let tris = 0;
  const steelG = mergeParts(parts);
  const mesh = new THREE.Mesh(steelG, steel);
  group.add(mesh);
  tris += steelG.attributes.position.count / 3;
  const spokeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(.5, .52, .58), transparent: true, opacity: .6 });
  spokeMat.customProgramCacheKey = () => 'painted-row:eyeSpokes';
  spokeMat.onBeforeCompile = s => {
    s.uniforms.uT = U.uT; s.uniforms.uN = U.uN;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float a = uT * ${SPIN.toFixed(5)}; float c = cos(a), sn = sin(a); transformed.xy = mat2(c, sn, -sn, c) * transformed.xy; }`);
    // the spokes lit pale blue-white after dark
    s.fragmentShader = `uniform float uN;\n${lampsGLSL}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75, .8, 1.3), lampsOn(uN));`);
  };
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spokes, 3)), spokeMat));

  // the capsules: eggs along the axis, on the outside of the rim
  const caps = [];
  for (let k = 0; k < 32; k++){
    const a = (k + .5) / 32 * 2 * PI;
    caps.push(new THREE.SphereGeometry(1, 8, 5).scale(.3, .26, .62).translate(Math.cos(a) * (R + .32), Math.sin(a) * (R + .32), 0));
  }
  const capsG = mergeParts(caps);
  group.add(new THREE.Mesh(capsG, capsM));
  tris += capsG.attributes.position.count / 3;

  // the A-frame: two legs from feet spread behind the wheel up to the
  // hub's back, and the cables tying it back
  const legs = [];
  for (const s of [-1, 1]){
    const foot = new THREE.Vector3(s * R * .8, -(hubY - y0) - 2, -R * .8);
    const top = new THREE.Vector3(0, 0, -1.3);
    const d = new THREE.Vector3().subVectors(top, foot), L = d.length();
    const g = new THREE.CylinderGeometry(.16, .26, L, 6);
    g.applyMatrix4(new THREE.Matrix4().compose(foot.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
    legs.push(g);
  }
  legs.push(new THREE.CylinderGeometry(.14, .14, R * 1.2, 6).rotateZ(PI / 2).translate(0, -(hubY - y0) + 3, -R * .62));
  const legG = mergeParts(legs);
  group.add(new THREE.Mesh(legG, legM));
  tris += legG.attributes.position.count / 3;

  // the lights: a ring round the rim and dots along the spokes, a soft
  // glow each, on with the lamps; pink and white like the real one
  const pos = [], col = [], sz = [];
  const pink = [1, .45, .75], white = [1, .9, .85];
  for (let k = 0; k < 128; k++){
    const a = k / 128 * 2 * PI;
    pos.push(Math.cos(a) * R, Math.sin(a) * R, .36);
    col.push(...(k % 2 ? pink : white)); sz.push(.55);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lg.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  lg.setAttribute('aSize', new THREE.Float32BufferAttribute(sz, 1));
  const lu = { uT: U.uT, uN: U.uN, uScale: { value: 300 } };
  const lm = new THREE.ShaderMaterial({
    uniforms: lu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aSize; uniform float uT, uN, uScale; varying vec3 vCol;
      ${lampsGLSL}
      void main(){
        vec3 p = position;
        float a = uT * ${SPIN.toFixed(5)}; float c = cos(a), sn = sin(a); p.xy = mat2(c, sn, -sn, c) * p.xy;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float on = lampsOn(uN);
        // a slow chase of brightness round the rim
        float ch = .75 + .25 * sin(atan(p.y, p.x) * 4. - uT * .8);
        vCol = aCol * on * ch * 1.6;
        gl_PointSize = on < .001 ? 0. : clamp(aSize * uScale / -mv.z, 1.5, 12.);
      }`,
    fragmentShader: `varying vec3 vCol;
      void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vCol * smoothstep(1., .2, d), 1.); }`,
  });
  const lights = new THREE.Points(lg, lm);
  lights.frustumCulled = false;
  // the points' size in pixels: the render target's height and the
  // camera's focal length, read as the frame draws
  lights.onBeforeRender = (renderer, sc, camera) => {
    const rt = renderer.getRenderTarget();
    const h = rt ? rt.height : renderer.domElement.height;
    lu.uScale.value = h * camera.projectionMatrix.elements[5] / 2;
  };
  group.add(lights);
  return { group, tris };
}

function mergeParts(list){
  const pos = [], nor = [];
  for (const g0 of list){
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
