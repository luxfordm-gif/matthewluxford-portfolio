// Home Alone 2: the brownstone terrace on the back street, after Matthew's
// Brownstone Construction Action Board, the night action shot (Burning Rope)
// and the photos of the film's house.
//
// Five row houses, four storeys over a rusticated garden level, side by side
// from x -98 to -51: a pale limestone one with a low stoop and iron railings,
// a brownstone with a three-sided bay over its garden and parlour floors (a
// lit tree in the bay), ours (red brick with brownstone dressings, under
// renovation), a lighter brownstone with lanterns and a garland on its
// stoop, and a dark red brick one with an iron-railed stoop. Each has its own
// window hoods (pediments, segmental hoods, flat cornices on brackets),
// sills, architraves and sash bars, a carved arched door surround with a
// fanlight over panelled doors, a bracketed cornice with a carved frieze, a
// high stoop (stone balustrades and newels, or iron), iron railings round the
// areaways, and on the roofs chimney stacks with pots, parapets, hatches and
// vents. Snow lies on every top (the wall shader, by the normal) and patchy on
// the roofs. Christmas on the neighbours: fairy lights round some windows
// (warm, or coloured), a tree lit in a window, wreaths on the doors.
//
// Ours is the third: bare windows, plastic sheeting in some, the doors gone
// (the hall shows through, lit with the first room), a yellow segmented chute
// from the second-floor window left of the door down into a skip in the road,
// the scaffold under the rope (planks and paint tins on its deck), a builders'
// compound in front of the next house (chain-link fence, a blank site sign
// and a blank safety sign, a cement mixer, a pallet of bricks, a tarp over a
// heap, a work light on a tripod), barriers with amber lamps, a second pallet
// by the skip, and a stack of bricks on our roof by the front edge. No
// lettering anywhere: the signs are colour blocks.
//
// Coordinates as block.js: three x = map x, z = -map y, metres, y up. The
// fronts are at map y 96.5 (z -96.5); the houses run back to map y 118.
// Everything static goes into the shared builder: the walls, trim and stoops
// are one material (M.bsWall, coloured per vertex, coursed in the shader by an
// aKind attribute), the rest of the solids one more (M.bsProp), the fences,
// railings and sheeting one (M.bsGrille, a screen-door cut-out), the lamps one
// (M.bsGlow); the glass is block.js's (M.lit, M.win, and M.ours for ours). The
// fairy lights are one Points draw from the kit.
//
// update({ lOn, N, t }): the fairy lights (on at dusk, twinkling), the lamps
// (the barriers' amber lamps blink slowly), the work light and its light on
// our front. The hall's light through our doorway follows M.ours[1], which
// main.js sets.
import * as THREE from 'three';
import { commonGLSL } from '../kit/shaders.js';
import { mat4, snowyColours } from '../kit/geo.js';
import * as TX from '../kit/tex.js';
import { createBulbMaterial, createBulbs } from '../kit/bulbs.js';

const PI = Math.PI;
const WARM = [1, .7, .38];
const SNOW = [.84, .87, .93];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

// ---------------------------------------------------------------- the plan
// the houses on the back street: five brownstones, ours is the third
export const HOUSE = [-98, -88.6, -79.2, -69.8, -60.4, -51];
export const BROWN_X = (HOUSE[2] + HOUSE[3]) / 2;   // -74.5
export const ROOF_Y = 17;                           // our brownstone's roof
// our brownstone's front: the window grid (4 floors by 3), the rope down
// the front from the roof, the scaffold under it
export const OURS = { x0: HOUSE[2], x1: HOUSE[3] - .5, rows: 4, cols: 3, from: 3, top: 3, ww: 1.4, wh: 2.2 };
export const winAt = (r, c) => {
  const w = OURS.x1 - OURS.x0, step = (ROOF_Y - OURS.from - OURS.top) / (OURS.rows - 1);
  return { x: OURS.x0 + (c + .5) * w / OURS.cols, y: OURS.from + r * step };
};
export const ROPE = { x: -71.2, y: 95.1 };            // map x, y: just clear of the scaffold's deck
export const SCAF = { x0: -73, x1: -69.6, y0: 95.3, y1: 96.5, deck: 3.2 };

const Z0 = -96.5, ZB = -118;     // the fronts, the backs
const SLAB = .35;                // the front wall's thickness: the doors sit back this far
const BASE = 2.45;               // top of the rusticated garden level
// the houses. door: the window column the door takes; stoop: rise, the
// front of the bottom step and of the landing (map y), the steps' half
// width, balustrade 'stone' or 'iron'; hoods by row
const BRICK = [.3, .115, .075], BROWN = [.19, .115, .08], LIME = [.6, .56, .48];
const HOUSES = [
  { wall: 2, col: LIME, trim: [.67, .63, .55], H: 15.6, door: 2, frame: [.8, .78, .72], doorCol: [.06, .17, .1],
    stoop: { rise: 1.2, front: 95.0, land: 96.0, sw: .95, rail: 'iron' }, hoods: ['ped', 'flat', 'flat', null], wreath: true,
    lights: [[1, 0, 0], [1, 1, 0], [2, 2, 0]] },
  { wall: 0, col: BROWN, trim: [.24, .155, .11], H: 16.2, door: 2, frame: [.12, .09, .07], doorCol: [.28, .15, .07], bay: true,
    stoop: { rise: 1.6, front: 94.4, land: 95.9, sw: .95, rail: 'stone' }, hoods: ['seg', 'seg', 'flat', null],
    lights: [[2, 0, 1], [2, 1, 1]] },
  { ours: true, wall: 1, col: BRICK, trim: [.32, .22, .16], H: ROOF_Y, door: 1, frame: [.62, .6, .56],
    stoop: { rise: 1.6, front: 94.2, land: 95.9, sw: 1.05, rail: 'stone' }, hoods: ['ped', 'seg', 'key', null] },
  { wall: 0, col: [.25, .16, .115], trim: [.33, .225, .165], H: 15.8, door: 2, frame: [.78, .76, .7], doorCol: [.24, .07, .05],
    stoop: { rise: 1.6, front: 94.4, land: 95.9, sw: .95, rail: 'stone', garland: true }, hoods: ['ped', 'ped', 'flat', null],
    wreath: true, lanterns: true, noRail: true, lights: [[0, 0, 0], [0, 1, 0], [2, 1, 0]] },
  { wall: 1, col: [.22, .085, .06], trim: [.56, .52, .45], H: 16.4, door: 0, frame: [.82, .8, .75], doorCol: [.05, .05, .06],
    stoop: { rise: 1.6, front: 94.4, land: 95.9, sw: .95, rail: 'iron' }, hoods: ['flat', 'ped', 'flat', null], wreath: true,
    lights: [[1, 1, 1], [1, 2, 1], [3, 1, 1]] },
];
const KIND = { brown: 0, brick: 1, lime: 2, rust: 3, trim: 4, roof: 5, carve: 6, plainBrick: 7, chute: 8 };
// the builders' bits in front of ours and the next house (map coordinates)
const CHUTE_WIN = winAt(2, 0);
// the skip stands out in the road in front of the next house (as in the
// action shot), clear of everyone's paths along the kerb and of the limo's
// line (map y 88), and far enough left that it never hides Marv, who waits
// at map [-77, 93.4] and is knocked flat there (from 30° up, a 1.5 m skip
// hides 2.6 m of ground behind it)
const SKIP = { x: -82.45, y: 90.2 };
const YARD = { x0: -69.3, x1: -64.2, y0: 94.5, y1: 96.45 };   // the builders' compound
const WORK = [-68.75, 2.45, -95.95];                 // the work light's head (world)

// ---------------------------------------------------------------- materials
// shared uniforms: the work light on our front (on with the lamps), the hall's
// light out of our doorway (M.ours[1]'s own emissive colour, so it is always
// current), the lamps on/off and the clock for the barriers' blink
const U = {
  uWork: { value: new THREE.Color(0, 0, 0) }, uDoor: { value: new THREE.Color(0, 0, 0) },
  uGlowOn: { value: 0 }, uGlowT: { value: 0 },
};
const worldVert = s => {
  s.vertexShader = 'varying vec3 vWp, vWn;\n' + s.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
    vWp = (modelMatrix * vec4(transformed, 1.)).xyz;
    vWn = normalize(mat3(modelMatrix) * objectNormal);`);
};
const f2 = v => v.toFixed(2);
// the work light's pool on our front and the scaffold, and the hall's light
// spilling down the stoop
const glowGLSL = `
  {
    vec3 dw = (vWp - vec3(-71.2, 3.6, -96.2)) / vec3(3.8, 3.4, 3.);
    totalEmissiveRadiance += diffuseColor.rgb * uWork * exp(-dot(dw, dw));
    vec3 dd = (vWp - vec3(${f2(winAt(0, 1).x)}, 2.4, -95.6)) / vec3(1.9, 2.2, 2.);
    totalEmissiveRadiance += diffuseColor.rgb * uDoor * .45 * exp(-dot(dd, dd));
  }`;
const glowHead = 'uniform vec3 uWork, uDoor;\n';
// the walls: coursing by kind, in the face's own 2d coordinates; snow on
// every top, patchy on the roofs
const wallFns = `
float bsCourse(vec2 q, float ch, float bw0, float bwv, float jw, float tv, float seed, float bond){
  float row = floor(q.y / ch), fy = fract(q.y / ch);
  float bw = bw0 + bwv * hash2(vec2(row, seed));
  float cx = q.x / bw + (bond > .5 ? .5 * mod(row, 2.) : hash2(vec2(row, seed + 3.1))), id = floor(cx), fx = fract(cx);
  float wy = fwidth(q.y) / ch, wx = fwidth(cx);
  float fade = 1. - smoothstep(.1, .35, max(wy, wx * .7));
  float jx = jw * ch / bw;
  float hy = 1. - smoothstep(jw, jw + wy * 1.5, min(fy, 1. - fy));
  float hx = 1. - smoothstep(jx, jx + wx * 1.5, min(fx, 1. - fx));
  float joint = max(hy, hx);
  float tone = 1. + (hash2(vec2(id, row + seed)) - .5) * tv;
  return mix(1. - jw * .6, tone * (1. - joint * .32), fade);
}`;
const wallGLSL = `
    vec3 n = normalize(vWn), p = vWp;
    vec2 q = abs(n.y) > .7 ? p.xz : abs(n.x) > abs(n.z) ? vec2(-p.z, p.y) : vec2(p.x, p.y);
    float kind = floor(vKind + .5);
    // the garden level of the house fronts: rusticated, brownstone under brick
    if (kind < 2.5 && n.z > .5 && p.y < ${f2(BASE)} && p.z > -97.2){
      if (kind > .5) diffuseColor.rgb = kind < 1.5 ? vec3(.25, .165, .12) : diffuseColor.rgb * .9;
      else diffuseColor.rgb *= .88;
      kind = 3.;
    }
    float m = 1.;
    if (kind < .5) m = bsCourse(q, .62, 1.3, .6, .035, .16, 1., 0.);                  // brownstone ashlar
    else if (kind < 1.5 || (kind > 6.5 && kind < 7.5)) m = bsCourse(q, .086, .235, 0., .11, .34, 5., 1.);   // brick
    else if (kind < 2.5) m = bsCourse(q, .5, 1.1, .5, .03, .1, 9., 0.);              // limestone
    else if (kind < 3.5){                                                            // rusticated
      float fy = fract(q.y / .41), wy = fwidth(q.y) / .41;
      float ch = 1. - smoothstep(.1, .1 + wy * 1.5, min(fy, 1. - fy) * 1.4);
      float fade = 1. - smoothstep(.12, .4, wy);
      m = mix(.9, (1. - ch * .45) * (1. + .1 * smoothstep(.55, .9, fy)), fade) * bsCourse(q, .41, 1.4, .6, .02, .12, 2., 0.);
    }
    else if (kind < 4.5) m = 1. + (vnoise(q * 2.7) - .5) * .12;                     // dressed trim
    else if (kind < 5.5) m = .8 + .4 * vnoise(q * 3.1) * vnoise(q * .7 + 3.);       // tar and gravel
    else if (kind > 7.5) m = .88 + .22 * vnoise(q * vec2(1.6, .5));                 // the chute: grimy plastic
    else {                                                                           // carved panels
      // leafy relief: lobes of noise, deep between them
      float w = fwidth(q.x * 9.), fade = 1. - smoothstep(.3, .9, w);
      float r = vnoise(q * 9.) * .6 + vnoise(q * 21. + 4.) * .4;
      m = .93 + fade * (smoothstep(.35, .7, r) * .22 - (1. - smoothstep(.2, .4, r)) * .3);
    }
    diffuseColor.rgb *= m;
    // a little grime low down and soot streaks
    diffuseColor.rgb *= 1. - .1 * (1. - smoothstep(0., 1.6, p.y)) - .05 * smoothstep(.62, .9, vnoise(vec2(q.x * .9, p.y * .04)));
    float snow = kind > 4.5 && kind < 5.5
      ? smoothstep(.7, .9, n.y) * (.15 + .82 * smoothstep(.36, .6, vnoise(p.xz * .5) * .65 + vnoise(p.xz * 2.3) * .35))
      : smoothstep(.8, .95, n.y) * (.82 + .18 * vnoise(p.xz * 2.3 + p.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${SNOW.join(', ')}), snow);`;

function patchWall(m){
  m.customProgramCacheKey = () => 'ha2-bs:wall';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWork: U.uWork, uDoor: U.uDoor });
    worldVert(s);
    s.vertexShader = 'attribute float aKind;\nvarying float vKind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vKind = aKind;');
    s.fragmentShader = `varying vec3 vWp, vWn;\nvarying float vKind;\n${glowHead}${commonGLSL}\n${wallFns}\n` +
      s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>\n{${wallGLSL}\n}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + glowGLSL +
          '\n  if (vKind > 7.5) totalEmissiveRadiance += diffuseColor.rgb * uWork * .55;');
  };
  return m;
}
function patchProp(m){
  m.customProgramCacheKey = () => 'ha2-bs:prop';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWork: U.uWork, uDoor: U.uDoor });
    worldVert(s);
    s.fragmentShader = `varying vec3 vWp, vWn;\n${glowHead}` + s.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + glowGLSL);
  };
  return m;
}
// the cut-outs: chain-link, iron railings and plastic sheeting, drawn by
// pattern and thrown away pixel by pixel (screen-door), fading to the mesh's
// average cover where the pattern is finer than a pixel. uv: metres along,
// and up (metres for the mesh and sheeting, 0..1 for a railing)
function patchGrille(m){
  m.customProgramCacheKey = () => 'ha2-bs:grille';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWork: U.uWork, uDoor: U.uDoor });
    worldVert(s);
    s.vertexShader = 'attribute float aGr;\nvarying float vGr;\nvarying vec2 vGUv;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGr = aGr; vGUv = uv;');
    s.fragmentShader = `varying vec3 vWp, vWn;\nvarying float vGr;\nvarying vec2 vGUv;\n${glowHead}${commonGLSL}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 u = vGUv;
    float cov;
    if (vGr < .5){
      vec2 g = vec2(u.x + u.y, u.x - u.y) / .1;
      vec2 f = abs(fract(g) - .5);
      float w = max(fwidth(g.x), fwidth(g.y));
      float wire = smoothstep(.5 - .07 - w, .5 - .07, max(f.x, f.y));
      cov = mix(wire, .3, smoothstep(.25, .7, w));
    } else if (vGr < 1.5){
      float b = u.x / .13, w = fwidth(b) * 2.;
      float bar = 1. - smoothstep(.2, .2 + w, abs(fract(b) - .5) * 2.);
      float rail = max(step(u.y, .07), max(step(.9, u.y), step(abs(u.y - .2), .035)));
      float scroll = step(abs(u.y - .55), .1) * step(abs(fract(b + .5) - .5), .18);
      cov = mix(max(max(bar, rail), scroll), .4, smoothstep(.35, .9, w));
    } else {
      cov = .36 + .3 * vnoise(vec2(u.x * 4.5, u.y * .8)) + .14 * sin(u.x * 21. + u.y * 1.7);
      diffuseColor.rgb *= .9 + .25 * vnoise(u * vec2(7., 1.));
    }
    float th = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    if (cov < th) discard;
  }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + glowGLSL);
  };
  return m;
}
// lamps: lit colour per vertex; dim by day, on with the lamps; aBlink > 0
// blinks slowly (its value the phase)
function patchGlow(m){
  m.customProgramCacheKey = () => 'ha2-bs:glow';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uGlowOn: U.uGlowOn, uGlowT: U.uGlowT });
    s.vertexShader = 'attribute float aBlink;\nvarying float vBlink;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBlink = aBlink;');
    s.fragmentShader = 'uniform float uGlowOn, uGlowT;\nvarying float vBlink;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    float on = .22 + .78 * uGlowOn;
    if (vBlink > 0.){
      float b = step(.0, sin(uGlowT * 2.6 + vBlink * 6.2832));
      on = .2 + b * (.45 + .75 * uGlowOn);
    }
    diffuseColor.rgb *= on;
  }`);
  };
  return m;
}

function addMaterials(M){
  if (M.bsWall) return;
  const noShadow = m => (m.userData.noShadow = true, m);
  const wall = patchWall(lam([1, 1, 1], { vertexColors: true }));
  wall.userData.attrs = { aKind: [1, KIND.trim] };
  const grille = noShadow(patchGrille(lam([1, 1, 1], { vertexColors: true, side: THREE.DoubleSide })));
  grille.userData.attrs = { aGr: [1, 0] };
  const glow = noShadow(patchGlow(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1), vertexColors: true })));
  glow.userData.attrs = { aBlink: [1, 0] };
  Object.assign(M, {
    bsWall: wall,
    bsProp: patchProp(lam([1, 1, 1], { vertexColors: true })),
    bsGrille: grille,
    bsGlow: glow,
  });
  for (const k of ['bsWall', 'bsProp', 'bsGrille', 'bsGlow']) M[k].name = k;
}

// ---------------------------------------------------------------- helpers
const boxG = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const extrude = (shape, d0, d1, seg = 10) => new THREE.ExtrudeGeometry(shape, { depth: d1 - d0, bevelEnabled: false, curveSegments: seg }).translate(0, 0, d0);
function colour(g, c){
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++){ a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const attr1 = (g, name, v) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1));
// a quad from four corners (bottom left, bottom right, top right, top left)
// with uvs, both sides lit (for the cut-outs)
function quadG(a, b, c, d, uv){
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[1], uv[2], uv[3], uv[0], uv[3]], 2));
  g.computeVertexNormals();
  return g;
}
// a matrix that takes the +z axis along a to b, centred between them
function along(a, b){
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  return { L, m4: new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize()), V(1, 1, 1)) };
}

// ---------------------------------------------------------------- build
export function buildBrownstones(ctx){
  const { b, M } = ctx;
  addMaterials(M);
  const R = TX.rng(1992);
  const F0 = mat4(0, 0, Z0);                       // the fronts: local x = world x, local z out of the wall
  const MW = (m4, g) => m4 ? g.applyMatrix4(m4) : g;
  // the four bins
  const W = (g, c, kind = KIND.trim, m4) => { colour(g, c); attr1(g, 'aKind', kind); return b.put(M.bsWall, MW(m4, g)); };
  const P = (g, c, m4) => b.put(M.bsProp, colour(MW(m4, g), c));
  const G = (g, c, gr) => { colour(g, c); attr1(g, 'aGr', gr); return b.put(M.bsGrille, g); };
  const L = (g, c, blink = 0) => { colour(g, c); attr1(g, 'aBlink', blink); return b.put(M.bsGlow, g); };
  // boxes: on a face (local x, y, d out of it), or in map coordinates
  const wf = (c, kind, x0, x1, y0, y1, d0, d1, m4 = F0) => W(boxG(x0, x1, y0, y1, d0, d1), c, kind, m4);
  const wm = (c, kind, x0, x1, y0, y1, my0, my1) => W(boxG(x0, x1, y0, y1, -my1, -my0), c, kind);
  const pm = (c, x0, x1, y0, y1, my0, my1) => P(boxG(x0, x1, y0, y1, -my1, -my0), c);
  const pf = (c, x0, x1, y0, y1, d0, d1, m4 = F0) => P(boxG(x0, x1, y0, y1, d0, d1), c, m4);
  const rod = (c, a, e, r, seg = 6, m = 'P') => { const { L: len, m4 } = along(a, e); const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true).rotateX(PI / 2); return m === 'P' ? P(g, c, m4) : W(g, c, KIND.trim, m4); };
  const glass = (g, m) => b.put(m, g);
  const IRON = [.045, .045, .05], WOOD = [.42, .3, .18], GALV = [.55, .57, .6], DARKG = [.1, .1, .11];
  const pick = (p = .3) => R() < p ? M.lit[Math.floor(R() * 4)] : M.win;

  // the fairy lights
  const bm = createBulbMaterial();
  const bulbs = createBulbs(bm.material);
  const COLS = [[1.4, .12, .08], [.25, 1.1, .3], [1.3, .75, .15], [.3, .5, 1.4], [1.2, .9, .6]];
  let bid = 0;
  // bulbs round a window (local frame m4 at its middle), warm or coloured
  const ring = (m4, hw, hh, multi, sp = .24) => {
    const pts = [];
    const nx = Math.max(1, Math.round(2 * hw / sp)), ny = Math.max(1, Math.round(2 * hh / sp));
    for (let i = 0; i <= nx; i++){ const x = -hw + 2 * hw * i / nx; pts.push([x, hh]); }
    for (let i = 1; i <= ny; i++){ const y = hh - 2 * hh * i / ny; pts.push([-hw, y], [hw, y]); }
    for (const [x, y] of pts){ bid++; bulbs.add(V(x, y, .2).applyMatrix4(m4), bid * 1.37, 0, .17, multi ? COLS[bid % 4] : [1.2, .86, .5]); }
  };

  // ---------------------------------------------------------------- one window
  // on a face m4 (local x along it, y up, d out): glass flush with the wall
  // (d 0 to .05), sash bars, an architrave proud to d .16, a sill, a hood
  const win = (m4, x, y, w, h, o) => {
    const hw = w / 2, tc = o.trim;
    glass(boxG(x - hw, x + hw, y, y + h, 0, .05).applyMatrix4(m4), o.glass);
    if (o.bars !== false){
      pf(o.frame, x - hw, x + hw, y + h * .52 - .035, y + h * .52 + .035, .05, .07, m4);
      pf(o.frame, x - .03, x + .03, y, y + h, .05, .07, m4);
    }
    wf(tc, KIND.trim, x - hw - .13, x - hw, y - .02, y + h + .13, 0, .16, m4);
    wf(tc, KIND.trim, x + hw, x + hw + .13, y - .02, y + h + .13, 0, .16, m4);
    wf(tc, KIND.trim, x - hw, x + hw, y + h, y + h + .13, 0, .16, m4);
    wf(tc, KIND.trim, x - hw - .22, x + hw + .22, y - .15, y, 0, .26, m4);           // sill
    const yt = y + h + .13, hood = o.hood;
    if (!hood) return;
    if (hood === 'seg'){
      // a segmental hood: the chord over the window, the arc above
      const c = hw + .3, h1 = .42, Rr = (c * c + h1 * h1) / (2 * h1), cy = yt + h1 - Rr, a = Math.asin(c / Rr);
      const s = new THREE.Shape(); s.moveTo(x - c, yt); s.absarc(x, cy, Rr, PI / 2 + a, PI / 2 - a, true); s.lineTo(x - c, yt);
      W(extrude(s, 0, .2, 8), tc, KIND.carve, m4);
      const s2 = new THREE.Shape(); s2.absarc(x, cy, Rr + .1, PI / 2 + a * 1.06, PI / 2 - a * 1.06, true); s2.absarc(x, cy, Rr - .02, PI / 2 - a * 1.06, PI / 2 + a * 1.06, false);
      W(extrude(s2, 0, .3, 8), tc, KIND.trim, m4);
      return;
    }
    // a flat cornice on two console brackets
    wf(tc, KIND.carve, x - hw - .13, x + hw + .13, yt, yt + .16, 0, .15, m4);
    wf(tc, KIND.trim, x - hw - .32, x + hw + .32, yt + .16, yt + .34, 0, .3, m4);
    for (const sx of [-1, 1]) wf(tc, KIND.trim, x + sx * (hw + .2) - .07, x + sx * (hw + .2) + .07, y + h - .3, yt + .16, 0, .24, m4);
    if (hood === 'ped'){
      const s = new THREE.Shape([new THREE.Vector2(x - hw - .3, yt + .34), new THREE.Vector2(x + hw + .3, yt + .34), new THREE.Vector2(x, yt + .78)]);
      W(extrude(s, 0, .26, 1), tc, KIND.trim, m4);
    }
    if (hood === 'key') wf(tc, KIND.carve, x - .12, x + .12, y + h - .08, yt + .3, 0, .22, m4);
  };

  // ---------------------------------------------------------------- the houses
  HOUSES.forEach((hs, i) => {
    const x0 = HOUSE[i], x1 = HOUSE[i + 1] - .5, xe = HOUSE[i + 1], H = hs.H, wc = hs.col, tc = hs.trim;
    const ours = !!hs.ours;
    const colX = c => x0 + (c + .5) * (x1 - x0) / 3;
    const step = (H - 6) / 3;
    const rowY = r => 3 + r * step;
    const rowH = () => 2.2;
    const dx = colX(hs.door), st = hs.stoop, y0 = st.rise, dw = 1.7, dr = dw / 2, ys = y0 + 2.45;
    const glassFor = (r, c) => ours ? M.ours[r * 3 + c] : pick();
    // the body, then the front wall with the door cut through it
    W(boxG(x0, xe, 0, H - .05, ZB, Z0 - SLAB), wc, hs.wall);
    const sh = new THREE.Shape();
    sh.moveTo(x0, 0); sh.lineTo(x1, 0); sh.lineTo(x1, H - .05); sh.lineTo(x0, H - .05); sh.lineTo(x0, 0);
    const hole = new THREE.Path();
    hole.moveTo(dx - dr, y0); hole.lineTo(dx + dr, y0); hole.lineTo(dx + dr, ys); hole.absarc(dx, ys, dr, 0, PI, false); hole.lineTo(dx - dr, y0);
    sh.holes.push(hole);
    W(extrude(sh, -SLAB, 0, 10), wc, hs.wall, F0);
    // the party wall's pier between this house and the next, a little proud
    const Hn = i < 4 ? Math.min(H, HOUSES[i + 1].H) : H;
    wf(tc, KIND.trim, x1, xe, 0, Hn - .7, -.1, .1);
    if (i === 0) wf(tc, KIND.trim, x0 - .3, x0, 0, H - .7, -.1, .1);
    // the water table over the garden level, either side of the door
    const sx0 = dx - dr - .45, sx1 = dx + dr + .45;
    wf(tc, KIND.trim, x0, sx0, BASE, BASE + .18, 0, .14); wf(tc, KIND.trim, sx1, x1, BASE, BASE + .18, 0, .14);

    // ---- the windows
    const opts = (r, c, extra = {}) => ({ glass: glassFor(r, c), frame: hs.frame, trim: tc, hood: hs.hoods[r], ...extra });
    let bay = null;
    if (hs.bay){
      // a three-sided bay over the left two columns, up through the parlour
      // and the floor over it
      const bx0 = colX(0) - 1.25, bx1 = colX(1) + 1.25, dep = .9, top = rowY(1) + rowH(1) + .45;
      bay = { bx0, bx1, dep, top };
      const pts = [[bx0, Z0], [bx0 + dep, Z0 + dep], [bx1 - dep, Z0 + dep], [bx1, Z0]];
      const prism = (pp, ya, h) => {
        const s = new THREE.Shape(pp.map(([x, z]) => new THREE.Vector2(x, -z)));
        return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 1 }).rotateX(-PI / 2).translate(0, ya, 0);
      };
      W(prism(pts, 0, top), wc, hs.wall);
      const ex = .22;
      const big = [[bx0 - ex, Z0], [bx0 + dep - ex * .4, Z0 + dep + ex], [bx1 - dep + ex * .4, Z0 + dep + ex], [bx1 + ex, Z0]];
      W(prism(big, top, .35), tc, KIND.trim);
      W(prism(big.map(([x, z]) => [x + (x < (bx0 + bx1) / 2 ? .06 : -.06), z - .05]), top - .45, .45), tc, KIND.carve);
      W(prism(big, BASE, .16), tc, KIND.trim);
      const faces = [
        { m4: mat4(bx0, 0, Z0, -PI / 4), len: dep * Math.SQRT2, cols: [dep * Math.SQRT2 / 2], w: .72 },
        { m4: mat4(0, 0, Z0 + dep), len: 0, cols: [bx0 + dep + .9, bx1 - dep - .9], w: 1.1 },
        { m4: mat4(bx1 - dep, 0, Z0 + dep, PI / 4), len: dep * Math.SQRT2, cols: [dep * Math.SQRT2 / 2], w: .72 },
      ];
      faces.forEach((f, fi) => {
        for (const r of [0, 1]) f.cols.forEach((u, k) => {
          const tree = fi === 1 && k === 0 && r === 0;
          win(f.m4, u, rowY(r), f.w, rowH(r), { glass: tree ? M.lit[0] : pick(), frame: hs.frame, trim: tc, hood: 'flat' });
          if (tree) bay.tree = { m4: f.m4, x: u, y: rowY(r) };
        });
        if (fi === 1) f.cols.forEach(u => {
          glass(boxG(u - .5, u + .5, .45, 1.45, 0, .05).applyMatrix4(f.m4), M.win);
          wf(tc, KIND.trim, u - .62, u + .62, .3, .45, 0, .2, f.m4);
        });
      });
    }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++){
      if (r === 0 && c === hs.door) continue;
      if (bay && c < 2 && r < 2) continue;
      const y = rowY(r), h = rowH(r), w = ours ? OURS.ww : 1.35;
      win(F0, colX(c), y, w, h, opts(r, c, ours ? { bars: !(r === 1 && c === 2) && !(r === 3 && c === 0) } : {}));
    }
    // the garden level's windows, with grilles
    if (!bay) for (let c = 0; c < 3; c++){
      if (c === hs.door) continue;
      const x = colX(c);
      glass(boxG(x - .55, x + .55, .42, 1.5, 0, .05).applyMatrix4(F0), ours ? M.win : pick(.25));
      wf(tc, KIND.trim, x - .7, x + .7, .28, .42, 0, .22);
      G(quadG([x - .55, .42, Z0 + .12], [x + .55, .42, Z0 + .12], [x + .55, 1.5, Z0 + .12], [x - .55, 1.5, Z0 + .12], [0, 0, 1.1, 1]), IRON, 1);
    }

    // ---- the door: a carved arched surround, the doors set back in it
    {
      const pw = .32, ytop = ys + dr + .3;
      for (const sx of [-1, 1]){
        const xa = dx + sx * dr, xb = xa + sx * pw;
        wf(tc, KIND.carve, Math.min(xa, xb), Math.max(xa, xb), y0, ys, 0, .2);
        wf(tc, KIND.trim, Math.min(xa, xb) - .06, Math.max(xa, xb) + .06, ys - .05, ys + .2, 0, .28);    // capitals
        wf(tc, KIND.trim, Math.min(xa, xb) - .06, Math.max(xa, xb) + .06, y0, y0 + .3, 0, .26);           // bases
      }
      // the spandrels over the arch, carved, and the archivolt round it
      const s = new THREE.Shape();
      s.moveTo(dx - dr - pw, ys + .2); s.lineTo(dx - dr, ys + .2); s.absarc(dx, ys, dr, PI, 0, true); s.lineTo(dx + dr + pw, ys + .2);
      s.lineTo(dx + dr + pw, ytop); s.lineTo(dx - dr - pw, ytop); s.lineTo(dx - dr - pw, ys + .2);
      W(extrude(s, 0, .14, 12), tc, KIND.carve, F0);
      const a = new THREE.Shape(); a.absarc(dx, ys, dr + .22, PI, 0, true); a.absarc(dx, ys, dr, 0, PI, false);
      W(extrude(a, 0, .22, 12), tc, KIND.trim, F0);
      wf(tc, KIND.carve, dx - .13, dx + .13, ys + dr - .1, ytop, 0, .3);           // keystone
      // the entablature, and a segmental pediment over the grand ones
      wf(tc, KIND.trim, dx - dr - pw - .2, dx + dr + pw + .2, ytop, ytop + .22, 0, .4);
      if (ours || i === 3){
        const c = dr + pw + .25, h1 = .5, Rr = (c * c + h1 * h1) / (2 * h1), cy = ytop + .22 + h1 - Rr, aa = Math.asin(c / Rr);
        const p = new THREE.Shape(); p.moveTo(dx - c, ytop + .22); p.absarc(dx, cy, Rr, PI / 2 + aa, PI / 2 - aa, true); p.lineTo(dx - c, ytop + .22);
        W(extrude(p, 0, .3, 10), tc, KIND.carve, F0);
      }
      // the fanlight in the arch's head
      const fan = new THREE.CircleGeometry(dr - .04, 10, 0, PI).translate(dx, ys + .02, Z0 - SLAB + .06);
      if (ours){
        // the doors are off: the hall shows through, lit with the first room
        glass(new THREE.PlaneGeometry(dw + .2, ys - y0 + dr + .2).translate(dx, (y0 + ys + dr) / 2, Z0 - SLAB + .01), M.ours[1]);
        for (const t of [-.6, 0, .6]){ const g = boxG(-.02, .02, 0, dr - .06, -.02, .02).rotateZ(t).translate(dx, ys + .03, Z0 - SLAB + .08); P(g, [.12, .1, .09]); }
        P(boxG(dx - dr, dx + dr, ys - .04, ys + .04, Z0 - SLAB + .05, Z0 - SLAB + .1), [.12, .1, .09]);
        // a stepladder in the hall, and a sheet of plastic down one side
        const lx = dx + .35, lz = Z0 - SLAB + .1;
        rod(DARKG, V(lx - .25, y0, lz), V(lx - .08, y0 + 1.55, lz), .025, 4); rod(DARKG, V(lx + .25, y0, lz), V(lx + .08, y0 + 1.55, lz), .025, 4);
        for (let k = 1; k < 5; k++){ const yy = y0 + k * .3, hw2 = .25 - .17 * k * .3 / 1.55; pf(DARKG, lx - hw2, lx + hw2, yy - .02, yy + .02, -SLAB + .08, -SLAB + .12); }
        G(quadG([dx - dr, y0, Z0 - .15], [dx - .05, y0, Z0 - .2], [dx - .1, ys + .5, Z0 - .2], [dx - dr, ys + .5, Z0 - .15], [0, 0, .9, 3]), [.82, .86, .88], 2);
      } else {
        glass(fan, pick(.7));
        P(boxG(dx - dr, dx + dr, ys - .05, ys + .03, Z0 - SLAB + .02, Z0 - SLAB + .1), hs.frame);
        // a pair of panelled doors
        const zd = Z0 - SLAB;
        for (const sx of [-1, 1]){
          const xa = dx + sx * .02, xb = dx + sx * (dr - .01), lo = Math.min(xa, xb), hi = Math.max(xa, xb);
          P(boxG(lo, hi, y0, ys - .05, zd, zd + .08), hs.doorCol);
          const lift = hs.doorCol.map(v => v * 1.35 + .02);
          P(boxG(lo + .1, hi - .1, y0 + .25, y0 + 1.0, zd + .08, zd + .11), lift);
          P(boxG(lo + .1, hi - .1, y0 + 1.2, ys - .25, zd + .08, zd + .11), lift);
        }
        P(boxG(dx - .03, dx + .03, y0 + 1.05, y0 + 1.25, zd + .1, zd + .16), [.55, .42, .14]);
        if (hs.wreath){
          const wy = y0 + 1.75, wz = zd + .2;
          P(new THREE.TorusGeometry(.3, .1, 5, 12).translate(dx, wy, wz), [.05, .17, .08]);
          for (let k = 0; k < 6; k++){ const t = k / 6 * PI * 2 + .3; P(new THREE.IcosahedronGeometry(.045, 0).translate(dx + Math.cos(t) * .31, wy + Math.sin(t) * .31, wz + .09), [.62, .04, .04]); }
          P(boxG(dx - .12, dx + .12, wy - .4, wy - .26, wz + .05, wz + .1), [.6, .05, .05]);
        }
        if (hs.lanterns) for (const sx of [-1, 1]){
          const lx = dx + sx * (dr + .7), ly = y0 + 2.15;
          P(boxG(lx - .03, lx + .03, ly - .45, ly - .2, Z0, Z0 + .22), IRON);
          L(boxG(lx - .1, lx + .1, ly - .2, ly + .12, Z0 + .12, Z0 + .32), [1.5, 1.15, .7]);
          P(new THREE.ConeGeometry(.17, .16, 4).rotateY(PI / 4).translate(lx, ly + .2, Z0 + .22), IRON);
          bulbs.add(V(lx, ly - .04, Z0 + .34), ++bid * 1.37, 2, .45, [1.1, .8, .45]);
        }
      }
    }

    // ---- the stoop
    {
      const { rise, front, land, sw, rail } = st, n = Math.round(rise / .178), tread = (land - front) / (n - 1);
      for (let k = 0; k < n; k++) wm(tc, KIND.trim, dx - sw, dx + sw, 0, (k + 1) * rise / n, front + k * tread, 96.5);
      // the cheek walls, sloped along the steps, and the balustrade on them
      const cw = .35, top = my => rise / n + (my - front) / (land - front) * (rise - rise / n) + .15;
      for (const sx of [-1, 1]){
        const xa = dx + sx * sw, xb = xa + sx * cw, lo = Math.min(xa, xb), hi = Math.max(xa, xb), xc = (lo + hi) / 2;
        const s = new THREE.Shape([[front, 0], [96.5, 0], [96.5, rise + .15], [land, rise + .15], [front, top(front)]].map(([u, v]) => new THREE.Vector2(u, v)));
        W(new THREE.ExtrudeGeometry(s, { depth: cw, bevelEnabled: false }).rotateY(PI / 2).translate(lo, 0, 0), tc, KIND.rust);
        // the newel at the foot, its cap and ball; another at the landing
        const nh = rail === 'stone' ? 1.25 : 1.0;
        wm(tc, KIND.trim, lo - .08, hi + .08, 0, nh, front - .08, front + .48);
        wm(tc, KIND.trim, lo - .13, hi + .13, nh, nh + .12, front - .13, front + .53);
        if (rail === 'stone') W(new THREE.IcosahedronGeometry(.17, 1).translate(xc, nh + .28, -(front + .2)), tc, KIND.trim);
        else wm(tc, KIND.trim, xc - .12, xc + .12, nh + .12, nh + .3, front + .08, front + .32);
        const ln = rise + .15;
        if (rail === 'stone'){
          wm(tc, KIND.trim, lo - .05, hi + .05, ln, ln + 1.0, land - .2, land + .2);
          wm(tc, KIND.trim, lo - .1, hi + .1, ln + 1.0, ln + 1.1, land - .25, land + .25);
          // balusters up the slope and along the landing; the top rail
          const bal = (my, base) => W(new THREE.LatheGeometry([[0, 0], [.1, 0], [.06, .1], [.11, .38], [.05, .62], [.09, .7], [0, .7]].map(([r_, h_]) => new THREE.Vector2(r_, h_)), 5).translate(xc, base, -my), tc, KIND.trim);
          for (let my = front + .7; my < land - .3; my += .3) bal(my, top(my));
          for (let my = land + .4; my < 96.4; my += .3) bal(my, ln);
          const a = V(xc, top(front + .48) + .78, -(front + .48)), e = V(xc, ln + .78, -(land - .2));
          const { L: len, m4 } = along(a, e);
          W(new THREE.BoxGeometry(cw + .08, .16, len), tc, KIND.trim, m4);
          wm(tc, KIND.trim, lo - .04, hi + .04, ln + .7, ln + .86, land + .2, 96.5);
        } else {
          // iron: a railing on the cheek wall, a handrail, a post at the top
          const ya = top(front + .48), yb = top(land);
          const zx = xc;
          G(quadG([zx, ya, -(front + .48)], [zx, yb, -land], [zx, yb + .82, -land], [zx, ya + .82, -(front + .48)], [0, 0, land - front, 1]), IRON, 1);
          G(quadG([zx, ln, -land], [zx, ln, -96.5], [zx, ln + .82, -96.5], [zx, ln + .82, -land], [0, 0, 96.5 - land, 1]), IRON, 1);
          rod(IRON, V(zx, ya + .85, -(front + .2)), V(zx, yb + .85, -land), .035);
          rod(IRON, V(zx, yb + .85, -land), V(zx, ln + .85, -96.5), .035);
          rod(IRON, V(zx, ln, -land), V(zx, ln + .9, -land), .03);
        }
      }
      if (st.garland){
        // a garland up both balustrades, warm bulbs in it
        for (const sx of [-1, 1]){
          const xc = dx + sx * (sw + .17), pts = [];
          for (let k = 0; k <= 12; k++){
            const u = k / 12, my = front + .3 + u * (96.3 - front - .3), hh = (my < land ? top(my) : rise + .15) + .95 - .12 * Math.sin(u * PI * 4) ** 2;
            pts.push(V(xc + sx * .05, hh, -my));
          }
          const curve = new THREE.CatmullRomCurve3(pts);
          P(new THREE.TubeGeometry(curve, 24, .1, 4, false), [.05, .16, .08]);
          for (let k = 0; k < 18; k++){ const p = curve.getPointAt(k / 17); bulbs.add(p.clone().add(V(sx * .1, .06, 0)), ++bid * 1.37, 0, .15, [1.2, .86, .5]); }
        }
      }
    }

    // ---- the areaway railings (not ours: the builders have them down)
    if (!ours && !hs.noRail){
      const ry = 95.2, xs = [[x0 + .05, dx - st.sw - .35], [dx + st.sw + .35, x1 - .05]];
      for (const [xa, xb] of xs){
        if (xb - xa < .3) continue;
        G(quadG([xa, .02, -ry], [xb, .02, -ry], [xb, 1.0, -ry], [xa, 1.0, -ry], [0, 0, xb - xa, 1]), IRON, 1);
        rod(IRON, V(xa, 1.02, -ry), V(xb, 1.02, -ry), .03, 4);
        for (const x of [xa, xb]) pm(IRON, x - .05, x + .05, 0, 1.15, ry - .05, ry + .05);
        // the return back to the wall at the house's ends
        const xr = xa < dx ? xa : xb;
        G(quadG([xr, .02, -ry], [xr, .02, Z0 - .02], [xr, 1.0, Z0 - .02], [xr, 1.0, -ry], [0, 0, 96.5 - ry, 1]), IRON, 1);
      }
    }

    // ---- the cornice: a carved frieze, brackets, the corona and its cap
    {
      const xa = x0 - (i === 0 ? .3 : 0), xb = xe;
      wf(tc, KIND.carve, xa, xb, H - .72, H - .38, 0, .16);
      for (let x = x0 + .25; x < xb - .1; x += .78) wf(tc, KIND.trim, x - .08, x + .08, H - .76, H - .3, .1, .62);
      wf(tc, KIND.trim, xa - .04, xb, H - .38, H - .08, 0, .7);
      wf(tc, KIND.trim, xa - .08, xb, H - .08, H + .25, -.1, .8);
      // snow along its top
      wf(SNOW, KIND.trim, xa, xb, H + .25, H + .33, .12, .74);
    }

    // ---- the roof: tar and gravel, a parapet round the back and sides,
    // chimney stacks on the party walls, a hatch, vents, a skylight
    {
      W(boxG(x0, xe, H - .06, H + .02, ZB, Z0 - .1), [.2, .2, .21], KIND.roof);
      W(boxG(x0, xe, H, H + .45, ZB, ZB + .3), wc, hs.wall);
      if (i === 0) W(boxG(x0, x0 + .3, H, H + .45, ZB, Z0 - .2), wc, hs.wall);
      if (i === 4 || HOUSES[i + 1].H < H) W(boxG(xe - .3, xe, H, H + .45, ZB, Z0 - .2), wc, hs.wall);
      for (const my of [100.6, 108.4]){
        const cx = xe - .25, ch = H + 1.4 + (i % 2) * .4;
        W(boxG(cx - .4, cx + .4, H, ch, -my - .32, -my + .32), wc, KIND.plainBrick);
        W(boxG(cx - .47, cx + .47, ch, ch + .14, -my - .39, -my + .39), tc, KIND.trim);
        for (const dz of [-.15, .15]) P(new THREE.CylinderGeometry(.09, .12, .42, 6).translate(cx + dz, ch + .35, -my), [.48, .24, .14]);
      }
      if (i === 0) for (const my of [100.6, 108.4]){
        W(boxG(x0, x0 + .8, H, H + 1.6, -my - .32, -my + .32), wc, KIND.plainBrick);
        W(boxG(x0 - .07, x0 + .87, H + 1.6, H + 1.74, -my - .39, -my + .39), tc, KIND.trim);
      }
      // the hatch (ours stands open: the way up onto the roof)
      const hx = ours ? -71.6 : x0 + 2.2 + (i % 3) * 1.6, hy = ours ? 99.6 : 103 + (i % 2) * 2;
      W(boxG(hx - .55, hx + .55, H, H + .65, -hy - .6, -hy + .6), [.36, .34, .32], KIND.trim);
      if (ours){
        const lid = boxG(0, 1.12, -.04, .04, -1.2, 0).rotateZ(PI * .42).translate(hx + .55, H + .67, -hy + .6);
        P(lid, [.25, .24, .23]);
        glass(boxG(hx - .45, hx + .45, H + .6, H + .66, -hy - .5, -hy + .5), M.win);
      } else P(boxG(hx - .62, hx + .62, H + .65, H + .72, -hy - .67, -hy + .67), [.25, .24, .23]);
      for (let k = 0; k < 3; k++){
        const vx = x0 + 1.4 + k * 2.7 + R() * .6, vy = 106 + R() * 8;
        P(new THREE.CylinderGeometry(.14, .14, .55, 6).translate(vx, H + .27, -vy), GALV);
        P(new THREE.ConeGeometry(.24, .18, 6).translate(vx, H + .64, -vy), GALV);
      }
      if (i % 2 === 1){
        const kx = x0 + 5.4, ky = 112;
        W(boxG(kx - .8, kx + .8, H, H + .35, -ky - .6, -ky + .6), tc, KIND.trim);
        glass(new THREE.BoxGeometry(1.5, .4, 1.1).translate(kx, H + .45, -ky), M.win);
      }
    }

    // ---- Christmas
    if (hs.lights) for (const [r, c, multi] of hs.lights){
      const x = colX(c), y = rowY(r), h = rowH(r), w = 1.35;
      ring(F0.clone().multiply(mat4(x, y + h / 2, 0)), w / 2 + .2, h / 2 + .2, multi);
    }
    if (bay && bay.tree){
      // a tree lit in the bay's window
      const { m4, x, y } = bay.tree, tx = x, tz = .2;
      const tree = [[.5, .8, .05], [.4, .7, .55], [.28, .6, 1.0], [.16, .5, 1.4]];
      for (const [r_, h_, yb] of tree) P(new THREE.ConeGeometry(r_, h_, 7).scale(1, 1, .4).translate(tx, y + .05 + yb + h_ / 2, tz), [.04, .15, .07], m4);
      for (let k = 0; k < 28; k++){
        const t = k / 28, yy = y + .1 + t * 1.85, rr = .5 * (1 - t) + .05, a = k * 2.4;
        bulbs.add(V(tx + Math.cos(a) * rr, yy, tz + .22).applyMatrix4(m4), ++bid * 1.37, 0, .14, COLS[k % 5]);
      }
      bulbs.add(V(tx, y + 2.0, tz + .2).applyMatrix4(m4), ++bid * 1.37, 2, .3, [1.4, 1.2, .5]);
    }
  });

  // ---------------------------------------------------------------- ours
  // plastic sheeting taped over a few of our windows
  for (const k of [2, 4, 9]){
    const r = Math.floor(k / 3), c = k % 3, w = winAt(r, c), x = w.x, y = w.y;
    G(quadG([x - .78, y - .05, Z0 + .11], [x + .78, y + .1, Z0 + .11], [x + .76, y + 2.3, Z0 + .11], [x - .8, y + 2.28, Z0 + .11], [0, 0, 1.6, 2.4]), [.8, .84, .86], 2);
  }
  // a sheet hung down the front left of the door, under the chute
  G(quadG([-76.85, BASE + .2, Z0 + .18], [-76.25, BASE + .2, Z0 + .22], [-76.2, 6.3, Z0 + .2], [-76.9, 6.3, Z0 + .16], [0, 0, .8, 4]), [.78, .82, .84], 2);

  // ---- the chute: yellow segments from the second-floor window down into the skip
  {
    const w = CHUTE_WIN, cx = w.x;
    // out of the window, swinging out and over to the left, down into the skip
    const curve = new THREE.CatmullRomCurve3([
      V(cx, w.y + 1.05, -96.42), V(cx - .5, w.y + .9, -95.45), V(cx - 1.9, w.y - .4, -94.5),
      V(cx - 3.3, w.y - 3.1, -93.3), V(cx - 3.95, w.y - 6.0, -91.9), V(cx - 3.85, 1.6, -90.4),
    ]);
    const Lc = curve.getLength(), n = Math.round(Lc / .85), YEL = [.72, .52, .07], RIM = [.55, .38, .05];
    for (let k = 0; k < n; k++){
      const a = curve.getPointAt(k / n), e = curve.getPointAt(Math.min(1, (k + 1) / n + .02));
      const { L: len, m4 } = along(a, e);
      const g = new THREE.CylinderGeometry(.54, .46, len, 10, 1, true).rotateX(PI / 2).rotateZ(R() * .3);
      W(g, YEL.map(v => v * (.92 + R() * .16)), KIND.chute, m4);
      const rim = new THREE.CylinderGeometry(.57, .57, .09, 10, 1, true).rotateX(PI / 2).translate(0, 0, len / 2 - .05);
      W(rim, RIM, KIND.chute, m4);
    }
    // the hopper at the window, bolted to the frame
    const top = curve.getPointAt(0);
    P(boxG(cx - .62, cx + .62, top.y - .55, top.y + .62, -96.48, -96.3), [.6, .43, .06]);
    P(boxG(cx - .66, cx + .66, top.y + .5, top.y + .62, -96.48, -96.22), RIM);
  }

  // ---- the skip: a dumpster out in the road, debris piled in it
  {
    const { x, y } = SKIP, zc = -y, d = .85, GRN = [.12, .19, .14];
    const s = new THREE.Shape([[-1.6, 0], [1.6, 0], [1.95, 1.45], [-1.95, 1.45]].map(([u, v]) => new THREE.Vector2(u, v)));
    P(extrude(s, -d, d, 1).translate(x, 0, zc), GRN);
    P(boxG(x - 1.95, x + 1.95, 1.38, 1.5, zc - d - .06, zc - d + .06), [.1, .15, .11]);
    P(boxG(x - 1.95, x + 1.95, 1.38, 1.5, zc + d - .06, zc + d + .06), [.1, .15, .11]);
    for (const sx of [-1, 1]) P(boxG(x + sx * 1.7 - .06, x + sx * 1.7 + .06, .2, 1.3, zc - d - .05, zc + d + .05), [.1, .15, .11]);
    for (const sx of [-1, 1]) P(new THREE.CylinderGeometry(.1, .1, .3, 6).rotateZ(PI / 2).translate(x + sx * 1.95, 1.05, zc), [.08, .08, .08]);
    for (const k of [-.8, 0, .8]) P(boxG(x + k - .06, x + k + .06, .15, 1.4, zc + d, zc + d + .06), [.1, .15, .11]);
    P(boxG(x - 1.85, x + 1.85, 1.46, 1.5, zc - d + .05, zc + d - .05), [.34, .29, .24]);
    // planks, plaster and lath poking out, snow on top
    const deb = [[-1.1, .2, .3, 1.4, .1, .6], [.4, -.3, -.4, 1.8, .12, .25], [1.0, .4, .15, .8, .5, .7], [-.3, .5, .9, 1.2, .08, .22], [.2, -.2, 0, .9, .45, .9]];
    for (const [dx_, dz_, rz, l, h, dd] of deb){
      const g = boxG(-l / 2, l / 2, -h / 2, h / 2, -dd / 2, dd / 2).rotateZ(rz * .5).rotateY(rz).translate(x + dx_, 1.6 + h * .3, zc + dz_);
      P(g, R() < .5 ? WOOD : [.7, .68, .62]);
    }
    for (const [dx_, dz_] of [[-.9, .2], [.5, -.3], [1.2, .5]]) b.put(M.snow, new THREE.IcosahedronGeometry(.45, 0).scale(1.2, .35, .9).translate(x + dx_, 1.62, zc + dz_));
  }

  // ---- the scaffold under the rope: one lift, the deck at 3.2 m with boards,
  // toe boards, guard rails, braces and couplers, a ladder up its right side
  {
    const { x0, x1, y0, y1, deck } = SCAF;
    const yf = y0 + .06, yb = y1 - .4, r = .045, xm = (x0 + x1) / 2;
    const T = (a, e) => rod(GALV, a, e, r, 6);
    const cpl = (x, y, my) => pm([.38, .39, .41], x - .07, x + .07, y - .07, y + .07, my - .05, my + .07);
    for (const x of [x0, x1]) for (const my of [yf, yb]){
      T(V(x, 0, -my), V(x, deck + 2.0, -my));
      pm(WOOD, x - .25, x + .25, 0, .05, my - .12, my + .12);              // sole boards
    }
    T(V(xm, 0, -yb), V(xm, deck + 2.0, -yb));
    // ledgers along the back, transoms across the ends; nothing low across the
    // front (they climb down through it)
    for (const h of [1.6, deck - .06, deck + .5, deck + 1.0]) T(V(x0 - .15, h, -yb), V(x1 + .15, h, -yb));
    for (const h of [deck - .06, deck + .5, deck + 1.0]) T(V(x0 - .15, h, -yf), V(x1 + .15, h, -yf));
    for (const x of [x0, x1]) for (const h of [1.6, deck - .06, deck + 1.0]) T(V(x, h, -yf), V(x, h, -yb - .15));
    for (const x of [x0, x1, xm]) for (const h of [1.6, deck - .06]) cpl(x, h, yb);
    for (const x of [x0, x1]) for (const h of [deck - .06, deck + .5, deck + 1.0]) cpl(x, h, yf);
    // braces: across each end and the back
    for (const x of [x0, x1]) T(V(x, .2, -yf), V(x, deck - .1, -yb));
    T(V(x0, .2, -yb), V(xm, deck - .1, -yb)); T(V(x1, .2, -yb), V(xm, deck - .1, -yb));
    // the boards, gaps between, and the toe boards
    const nb = 5, bw = (y1 - y0) / nb;
    for (let k = 0; k < nb; k++) pm(WOOD.map(v => v * (.9 + R() * .2)), x0 - .2, x1 + .2, deck, deck + .06, y0 + k * bw + .015, y0 + (k + 1) * bw - .015);
    pm(WOOD, x0 - .2, x1 + .2, deck + .06, deck + .21, y0, y0 + .04);
    for (const x of [x0 - .2, x1 + .16]) pm(WOOD, x, x + .04, deck + .06, deck + .21, y0, y1 - .02);
    // paint tins and a hard hat on the deck
    const TINS = [[x0 + .5, 95.9, [.62, .1, .08]], [x0 + .95, 96.15, [.15, .28, .62]], [x1 - .6, 95.8, [.12, .3, .62]], [x1 - 1.0, 96.2, [.6, .12, .1]], [xm + .3, 96.25, [.85, .83, .78]]];
    for (const [tx, ty, tcl] of TINS){
      P(new THREE.CylinderGeometry(.15, .15, .32, 8).translate(tx, deck + .06 + .16, -ty), [.86, .85, .8]);
      P(new THREE.CylinderGeometry(.155, .155, .07, 8).translate(tx, deck + .06 + .3, -ty), tcl);
      P(new THREE.CylinderGeometry(.155, .155, .1, 8).translate(tx, deck + .06 + .15, -ty), tcl.map(v => v * .8 + .1));
    }
    P(new THREE.SphereGeometry(.17, 8, 4, 0, PI * 2, 0, PI / 2).translate(x1 - .4, deck + .06, -96.35), [.85, .62, .05]);
    P(new THREE.CylinderGeometry(.22, .22, .02, 8).translate(x1 - .4, deck + .07, -96.35), [.85, .62, .05]);
    // the ladder up the right side, outside the frame
    const lx = x1 + .32;
    for (const my of [95.65, 96.1]) T(V(lx, 0, -my), V(lx, deck + 1.1, -my));
    for (let h = .3; h < deck + 1; h += .3) pm(GALV, lx - .025, lx + .025, h - .02, h + .02, 95.65, 96.1);
  }

  // ---- the builders' compound in front of the next house: chain-link on
  // feet, the blank site sign, a safety sign, the cement mixer, a pallet of
  // bricks, a tarp over a heap, the work light
  {
    const { x0, x1, y0, y1 } = YARD, fh = 2.0;
    const run = (a, e) => {   // a, e: [map x, map y]
      const A = V(a[0], .1, -a[1]), E = V(e[0], .1, -e[1]), len = A.distanceTo(E);
      G(quadG([A.x, .1, A.z], [E.x, .1, E.z], [E.x, fh, E.z], [A.x, fh, A.z], [0, 0, len, fh]), GALV, 0);
      rod(GALV, V(A.x, fh, A.z), V(E.x, fh, E.z), .025, 4);
      const np = Math.max(1, Math.round(len / 2.4));
      for (let k = 0; k <= np; k++){
        const p = A.clone().lerp(E, k / np);
        rod(GALV, V(p.x, 0, p.z), V(p.x, fh + .02, p.z), .03, 5);
        pm([.52, .52, .5], p.x - .3, p.x + .3, 0, .13, -p.z - .12, -p.z + .12);
      }
    };
    run([x0, y0], [x1, y0]); run([x0, y0], [x0, SCAF.y0 + .1]); run([x1, y0], [x1, y1]);
    // the site sign on the fence: plain board, a red band, no words
    const sy = y0 - .04;
    pm([.82, .78, .66], -65.95, -64.35, .75, 1.85, sy - .03, sy);
    pm([.55, .07, .05], -65.95, -64.35, 1.65, 1.85, sy - .05, sy - .03);
    pm([.3, .22, .14], -65.95, -64.35, .75, .82, sy - .05, sy - .03);
    pm([.55, .07, .05], -65.4, -64.9, 1.25, 1.45, sy - .05, sy - .03);
    // the safety sign: white, a red head, blue blocks
    pm([.86, .86, .84], -68.95, -68.3, .95, 1.8, sy - .03, sy);
    pm([.6, .07, .06], -68.95, -68.3, 1.62, 1.8, sy - .05, sy - .03);
    for (let k = 0; k < 3; k++) pm([.1, .22, .55], -68.88, -68.37, 1.42 - k * .16, 1.54 - k * .16, sy - .05, sy - .03);
    pm([.6, .07, .06], -68.88, -68.37, .98, 1.08, sy - .05, sy - .03);
    // the cement mixer: an orange drum tipped on its frame, two wheels
    {
      const mx = -66.4, my = 95.15;
      const drum = new THREE.LatheGeometry([[0, 0], [.28, 0], [.42, .22], [.42, .48], [.3, .72], [.2, .8], [.18, .86]].map(([r_, h_]) => new THREE.Vector2(r_, h_)), 10);
      P(drum.translate(0, -.43, 0).rotateZ(.6).rotateY(-.5).translate(mx, 1.12, -my), [.72, .3, .07]);
      for (const sx of [-1, 1]){
        rod([.55, .2, .05], V(mx + sx * .45, 0, -my), V(mx + sx * .2, 1.0, -my), .03, 4);
        P(new THREE.CylinderGeometry(.24, .24, .08, 10).rotateX(PI / 2).translate(mx + sx * .5, .24, -my - .35), [.08, .08, .08]);
      }
      rod([.55, .2, .05], V(mx - .5, .24, -my - .35), V(mx + .5, .24, -my - .35), .03, 4);
      rod([.55, .2, .05], V(mx, .95, -my), V(mx - .6, 1.3, -my + .4), .025, 4);
    }
    // a pallet of bricks, strapped
    const pallet = (px, py, ry = 0) => {
      const m = mat4(px, 0, -py, ry);
      P(boxG(-.55, .55, 0, .13, -.45, .45), WOOD, m);
      W(boxG(-.5, .5, .13, .78, -.4, .4), [.5, .21, .13], KIND.plainBrick, m);
      for (const u of [-.25, .25]) P(boxG(u - .03, u + .03, .13, .8, -.42, .42), [.15, .15, .17], m);
    };
    pallet(-65.0, 95.95, .1);
    pallet(-79.6, 90.4, -.15);
    // a tarp over a heap, snow on its top
    {
      const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
      for (let k = 0; k < p.count; k++){
        const v = V(p.getX(k), p.getY(k), p.getZ(k)), f = 1 + .18 * Math.sin(v.x * 5.1 + v.z * 3.3) + .1 * Math.cos(v.y * 7.7);
        p.setXYZ(k, v.x * f, Math.max(-.1, v.y) * f, v.z * f);
      }
      g.scale(.75, .55, .45).translate(-67.55, .05, -96.1);
      const ng = g.toNonIndexed(); ng.computeVertexNormals();
      snowyColours(ng, [.09, .17, .36], SNOW, { lo: .55, hi: .85, rnd: R, vary: .3 });
      b.put(M.bsProp, ng);
    }
    // the work light: a tripod, the lamp's yellow housing, its lens towards our front
    {
      const [wx, wy, wz] = WORK;
      for (let k = 0; k < 3; k++){ const a = k * 2.094 + .4; rod(DARKG, V(wx, 1.2, wz), V(wx + Math.cos(a) * .55, 0, wz + Math.sin(a) * .55), .022, 4); }
      rod(DARKG, V(wx, 1.2, wz), V(wx, wy - .1, wz), .025, 4);
      const m = new THREE.Matrix4().compose(V(wx, wy, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.5, -PI / 2 - .1, 0, 'YXZ')), V(1, 1, 1));
      P(boxG(-.22, .22, -.17, .17, -.12, .06), [.78, .6, .07], m);
      b.put(M.bsGlow, colour(boxG(-.18, .18, -.13, .13, .06, .08), [1.7, 1.55, 1.2]).applyMatrix4(m));
      const lens = V(0, 0, .2).applyMatrix4(m);
      bulbs.add(lens, ++bid * 1.37, 2, .9, [1.3, 1.15, .85]);
    }
  }

  // ---- the barriers: striped boards on A-frame legs, an amber lamp on top
  // (one in the road beside the skip, one on the pavement by the yard)
  const barrier = (bx, by, ry, phase) => {
    const m = mat4(bx, 0, -by, ry), OR = [.78, .28, .05], WH = [.86, .86, .82];
    for (const sx of [-.85, .85]){
      for (const sz of [-1, 1]) P(boxG(-.03, .03, 0, 1.15, -.025, .025).rotateX(sz * .22).translate(sx, 0, sz * .13), [.75, .75, .72], m);
    }
    for (const h of [.6, .95]) for (let k = 0; k < 6; k++){
      const xa = -.9 + k * .3;
      P(boxG(xa, xa + .3, h - .1, h + .1, -.02, .02), k % 2 ? WH : OR, m);
    }
    P(boxG(.75, .95, 1.1, 1.2, -.06, .06), [.1, .1, .1], m);
    const lamp = new THREE.CylinderGeometry(.11, .11, .14, 8).rotateX(PI / 2).translate(.85, 1.3, 0).applyMatrix4(m);
    L(lamp, [1.9, 1.0, .15], phase);
  };
  barrier(SKIP.x - 3.1, 90.05, .1, .25);
  barrier(-68.2, 94.05, .05, .75);

  // ---- a stack of bricks on our roof, by the front edge, and a few loose
  {
    const by = ROOF_Y;
    W(boxG(-77.6, -76.6, by, by + .48, -97.95, -97.3), [.5, .21, .13], KIND.plainBrick);
    for (const [bx, bz, ry] of [[-76.3, -97.4, .4], [-76.1, -97.75, -.3], [-77.9, -97.6, 1.1]]) W(boxG(-.11, .11, 0, .08, -.05, .05).rotateY(ry).translate(bx, by + .02, bz), [.5, .21, .13], KIND.plainBrick);
    P(boxG(-77.75, -77.62, by, by + .5, -97.9, -97.35), WOOD);
  }

  // ---------------------------------------------------------------- lights
  const pts = bulbs.build();
  pts.onBeforeRender = (renderer, scene, camera) => {
    const rt = renderer.getRenderTarget(), h = rt ? rt.height : renderer.domElement.height;
    const z = camera.view && camera.view.enabled ? camera.view.fullHeight / camera.view.height : 1;
    bm.uniforms.uScale.value = h / (2 * Math.tan(camera.fov * PI / 360)) * z;
  };
  ctx.scene.add(pts);
  U.uDoor.value = M.ours[1].emissive;

  return {
    uniforms: U,
    bulbs: bulbs.count,
    // lOn: the kit's lamps-on; N: the light (0 dawn .. 1 night); t: the clock
    update({ lOn = 0, N = 0, t = 0 } = {}){
      bm.uniforms.uT.value = t; bm.uniforms.uN.value = N; bm.uniforms.uLOn.value = lOn;
      U.uGlowOn.value = lOn; U.uGlowT.value = t;
      U.uWork.value.setRGB(...[1, .88, .66].map(v => v * lOn * .8));
    },
  };
}
