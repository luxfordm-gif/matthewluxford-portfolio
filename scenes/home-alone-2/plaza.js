// Home Alone 2: the Plaza, after Matthew's winter reference sheets (the
// newer "Winter Architectural Reference Sheet" and "Winter Street Scene"
// board win over the first sheet where they disagree) and the film's stills.
//
// A cream limestone château on the avenue: a tall main block between two end
// pavilions that stand a little proud, quoined at their corners, rusticated
// lower floors, string courses, a balcony course and a heavy cornice, then a
// steep copper mansard with two rows of dormers; each pavilion has its own
// bell-shaped roof with a lantern on top and a pedimented stone dormer on its
// faces. Snow on every ledge and caught on the copper.
//
// At street level on the front, an arcade of tall arched windows under a
// balustrade, lanterns on the piers; the entrance is a dark green barrel-
// vault awning with a scalloped valance, lined underneath with warm bulbs,
// over a few steps with a red carpet, brass stanchions, glass doors and a
// wreath either side; small lit Christmas trees in stone urns along the
// front, one flag on a pole to the left of the awning, and a low glazed porch
// with a green awning on each side. No lettering anywhere: the awning's name,
// the crest and any sign are left blank.
//
// buildPlaza(ctx, { turrets: true }) gives the first sheet's roofline
// instead: round corner turrets with domed caps, taller pavilion roofs with a
// ridge and finials and big stone gables.
//
// The camera is always in front and a touch to the left, looking down, so
// the front and the left side get the detail (windows, ledges, dormers,
// gables); the right side and the back are plain walls under the roof.
//
// Coordinates as block.js: three x = map x, z = -map y, metres, y up. The
// front of the pavilions is map y 24 (z -24); the main block between them
// stands back 0.6 m. The footprint runs x -44 to 38 and back to map y 79.
// The awning is centred on x 0, so the main block is centred there too
// (x -21 to 21, six bays of 7 m) and the left pavilion is the wider one.
//
// Everything static goes into the shared builder (one mesh per material).
// Walls, ledges and the roof are plain Lambert with small shader patches
// (by world position, no uvs): ashlar coursing and rustication on the
// stone, snow on the tops of the ledges, copper seams with snow caught on
// the roof. The windows use block.js's lots (M.lit[0..3], M.win) so they
// light through the evening with the rest of the block.
import * as THREE from 'three';
import * as TX from '../kit/tex.js';
import { commonGLSL } from '../kit/shaders.js';
import { mat4 } from '../kit/geo.js';

const PI = Math.PI;
const SNOW = [.84, .87, .93];
const WARM = [1, .7, .38];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

// ---------------------------------------------------------------- the plan
const ZF = -24, ZB = -79, XL = -44, XR = 38;    // pavilion front, back, sides
const MAIN_N = -.6;                              // the main block stands back
const ZW = ZF + MAIN_N;                          // its wall, z -24.6
const RUST = 13.4;                               // top of the rusticated base
const CORN = 55.8, EAVE = 57.5;                  // main cornice, mansard foot
const PEAVE = 60.5;                              // the pavilions' cornice
const MTOP = 68.2, MINSET = 2.9;                 // main mansard top, its inset
const TUR_R = 2.8, TUR_TOP = 61.5;               // the corner turrets (first sheet)
const PAV_D = 16;                                // pavilion depth down the sides
const PAVX = [[XL, -21], [21, XR]];              // the pavilions in x
const TURRETS = [
  { x: XL + 1.4, z: ZF - 1.4, a: [.45, -.8, -2.0] },   // front left: front, corner, side
  { x: XR - 1.4, z: ZF - 1.4, a: [-.45, .8] },         // front right
  { x: XL + 1.4, z: ZB + 1.4, a: [-1.15, -2.3] },      // back left: the side
  { x: XR - 1.4, z: ZB + 1.4, a: [] },                 // back right: never seen
];

// window rows: [sill, height, kind]. ground: tall (arched in the main
// block); arch: one arched window a bay in the main block; pav: the
// pavilions' extra floor over the main cornice
const ROWS = [[1.1, 3.6, 'ground'], [6.8, 2.6, 'arch'], [10.4, 2.3, 'hood']];
for (let k = 0; k < 10; k++) ROWS.push([15.2 + 3.25 * k, 2.2, 'plain']);
ROWS.push([48.9, 2.2, 'hood'], [52.3, 2.5, 'arch'], [56.9, 1.85, 'pav']);
// the front: an arcade of tall arched windows at street level under a
// balustrade, in place of the ground floor and the next
const ROWS_FRONT = [[.9, 6.5, 'arcade'], ...ROWS.slice(2)];

// the facades: a frame (local u along the face, y up, n out of it) and its
// segments; cols are the pavilions' window columns, bays the main block's
// (a pair of windows a bay, or one arched one). With turrets the pavilions'
// windows keep clear of the turret on the corner
function makeFaces(tur){
  const c = (a, b_) => tur ? a : b_;
  return {
    front: { m4: mat4(0, 0, ZF, 0), mans: -1.0, segs: [
      { u0: XL, u1: -21, n: 0, pav: true, cols: c([-37, -32.8, -28.6, -24.4], [-39.4, -34.8, -30.2, -25.6]), gable: c(-30.7, -32.5) },
      { u0: -21, u1: 21, n: MAIN_N, bays: [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5], door: [-6.2, 6.2] },
      { u0: 21, u1: XR, n: 0, pav: true, cols: c([24.4, 28.6, 32.8], [25, 29.5, 34]), gable: c(28.6, 29.5) },
    ] },
    // u runs from the back corner (map y 79) to the front (map y 24)
    left: { m4: mat4(XL, 0, ZB, -PI / 2), mans: -.4, segs: [
      { u0: 0, u1: PAV_D, n: 0, pav: true, cols: c([5.8, 9.6, 13.4], [3.6, 8, 12.4]), gable: c(9.6, 8) },
      { u0: PAV_D, u1: 55 - PAV_D, n: 0, bays: [19.83, 27.5, 35.17] },
      { u0: 55 - PAV_D, u1: 55, n: 0, pav: true, cols: c([41.6, 45.4, 49.2], [42.6, 47, 51.4]), gable: c(45.4, 47) },
    ] },
    // u from the front corner back
    right: { m4: mat4(XR, 0, ZF, PI / 2), segs: [
      { u0: 0, u1: PAV_D, n: 0, pav: true }, { u0: PAV_D, u1: 55 - PAV_D, n: 0 }, { u0: 55 - PAV_D, u1: 55, n: 0, pav: true },
    ] },
    back: { m4: mat4(XR, 0, ZB, PI), segs: [
      { u0: 0, u1: 17, n: 0, pav: true }, { u0: 17, u1: 59, n: 0 }, { u0: 59, u1: 82, n: 0, pav: true },
    ] },
  };
}

// ---------------------------------------------------------------- materials
// shared uniforms: uPlazaGlow is the entrance's light (0 day .. 1 night),
// set by update(); it warms the stone round the door
const U = { uPlazaGlow: { value: 0 }, uPlazaWarm: { value: new THREE.Color(...WARM) } };

const worldVert = s => {
  s.vertexShader = 'varying vec3 vWp, vWn;\n' + s.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
    vWp = (modelMatrix * vec4(transformed, 1.)).xyz;
    vWn = normalize(mat3(modelMatrix) * objectNormal);`);
};
// the awning's light on whatever's round the door
const glowGLSL = `
  {
    vec3 gd = (vWp - vec3(0., 3., -22.)) / vec3(10., 6., 7.);
    totalEmissiveRadiance += diffuseColor.rgb * uPlazaWarm * uPlazaGlow * 1.3 * exp(-dot(gd, gd));
  }`;
// u along a face: x on the front and back, z on the sides, round a turret
// by its angle (turret normals are the only ones not on an axis)
const faceU = `
    vec3 n = normalize(vWn), p = vWp;
    float u = abs(n.x) > abs(n.z) ? p.z : p.x;
    if (min(abs(n.x), abs(n.z)) > .04 && abs(n.y) < .5) u = atan(n.z, n.x) * ${TUR_R.toFixed(1)};`;

function patch(m, key, colour, emissive = glowGLSL){
  m.customProgramCacheKey = () => 'ha2-plaza:' + key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    worldVert(s);
    s.fragmentShader = `varying vec3 vWp, vWn;\nuniform float uPlazaGlow;\nuniform vec3 uPlazaWarm;\n${commonGLSL}\n` +
      s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>\n{${faceU}\n${colour}\n}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emissive);
  };
  return m;
}

const SNOWV = `vec3(${SNOW.join(', ')})`;
// limestone: ashlar courses (.62 m) above the base, deep rustication below
// it; joints fade out where a course is under a few pixels, so far off the
// wall is an even cream and close up it's laid stone
const stoneGLSL = `
    bool rust = p.y < ${RUST.toFixed(2)};
    float ch = rust ? .9 : .62, bw = rust ? 2.2 : 1.3;
    float cy = p.y / ch, row = floor(cy);
    float cx = u / bw + .5 * mod(row, 2.);
    vec2 f = fract(vec2(cx, cy)), w = fwidth(vec2(cx, cy));
    float fade = 1. - smoothstep(.1, .28, max(w.y, w.x * .6));
    float jy = rust ? .1 : .04;
    float hy = 1. - smoothstep(jy, jy + w.y * 1.5, min(f.y, 1. - f.y));
    float hx = 1. - smoothstep(.025, .025 + w.x * 1.5, min(f.x, 1. - f.x));
    float joint = max(hy, hx * (rust ? .35 : .6)) * fade;
    float tone = 1. + (hash2(vec2(floor(cx), row)) - .5) * .09 * fade;
    diffuseColor.rgb *= tone * (1. - joint * (rust ? .42 : .22));
    if (rust) diffuseColor.rgb *= 1. + fade * (.1 * smoothstep(.55, .95, f.y) - .1 * smoothstep(.35, .0, f.y));
    // weathering: faint streaks down the wall and the soot of the avenue low down
    float st = vnoise(vec2(u * .8, p.y * .05));
    diffuseColor.rgb *= 1. - .07 * smoothstep(.55, .9, st) - .08 * (1. - smoothstep(0., 2.5, p.y));`;
// ledges, copings, the awnings: snow lying on their tops
const snowTopGLSL = (lo, hi, amt = 1) => `
    float snow = smoothstep(${lo}, ${hi}, n.y) * (.82 + .18 * vnoise(p.xz * 2.3 + p.y)) * ${amt.toFixed(2)};
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOWV}, snow);`;
// copper: standing seams, the sheets a little different, verdigris blooms;
// snow over the flats, caught in broken lines on the slopes, a few drifts
const roofGLSL = `
    float su = u / .6, sv = p.y / 1.7;
    float sheet = hash2(floor(vec2(su, sv + .5 * mod(floor(su), 2.))));
    float sw = fwidth(su);
    float seam = (1. - smoothstep(.0, .07 + sw, min(fract(su), 1. - fract(su)))) * (1. - smoothstep(.2, .5, sw));
    diffuseColor.rgb *= (.85 + .3 * sheet) * (1. - .3 * seam);
    float vg = smoothstep(.55, .85, vnoise(vec2(u * .3, p.y * .45)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.5, 2.1, 1.8), vg * .5);
    float up = n.y, by = p.y / 1.3;
    float band = smoothstep(.13, .05, fract(by)) * smoothstep(.45, .7, vnoise(vec2(u * .5, floor(by) * 7.3)));
    band = mix(band, .07, smoothstep(.06, .14, fwidth(by)));
    float drift = smoothstep(.7, .8, vnoise(vec2(u * .2, p.y * .28) + 3.));
    float snow = max(smoothstep(.75, .93, up) * (.85 + .15 * vnoise(p.xz * .7)), (band * .85 + drift * .6) * smoothstep(.0, .25, up));
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOWV}, clamp(snow, 0., 1.));`;

// canvas textures: window bars (alpha), a railing's balusters (alpha), the
// awning's valance (a gilt band, a scalloped hem), and a striped flag; no
// lettering anywhere
function sashTexture(){
  const W = 64, H = 128, c = TX.canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, 7); g.fillRect(0, H - 9, W, 9); g.fillRect(0, 0, 7, H); g.fillRect(W - 7, 0, 7, H);
  g.fillRect(W / 2 - 3, 0, 6, H);                 // the meeting stiles
  g.fillRect(0, H * .36 - 3, W, 6);               // the transom
  g.fillRect(0, H * .68 - 1.5, W, 3);             // a glazing bar
  return TX.tex(c, false);
}
function railTexture(){
  const W = 64, H = 64, c = TX.canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, 7); g.fillRect(0, H - 6, W, 6);
  for (const x of [8, 40]) g.fillRect(x - 2, 0, 4, H);
  g.strokeStyle = '#fff'; g.lineWidth = 3;
  for (const x of [24, 56]){ g.beginPath(); g.ellipse(x, 30, 9, 15, 0, 0, 2 * PI); g.stroke(); g.fillRect(x - 1.5, 0, 3, 15); g.fillRect(x - 1.5, 45, 3, 19); }
  return TX.tex(c);
}
function valanceTexture(){
  // one scallop (.6 m) across, the valance's height down: green cloth, a
  // gilt line along the top and a band of gilt scrollwork, the hem cut in
  // a scallop (alpha)
  const W = 64, H = 64, c = TX.canvas(W, H), g = c.getContext('2d');
  const green = TX.rgb(.03, .12, .08), gilt = TX.rgb(.6, .43, .13);
  g.fillStyle = green;
  g.fillRect(0, 0, W, H - 14);
  g.beginPath(); g.moveTo(0, H - 14); g.quadraticCurveTo(W / 2, H + 6, W, H - 14); g.fill();
  g.fillStyle = gilt; g.fillRect(0, 4, W, 3); g.fillRect(0, H - 22, W, 2);
  g.strokeStyle = gilt; g.lineWidth = 3;
  g.beginPath(); g.ellipse(W / 2, 24, 9, 7, 0, 0, 2 * PI); g.stroke();
  g.beginPath(); g.moveTo(6, 24); g.quadraticCurveTo(14, 14, 20, 24); g.moveTo(44, 24); g.quadraticCurveTo(50, 34, 58, 24); g.stroke();
  return TX.tex(c);
}
function flagTexture(){
  const W = 190, H = 100, c = TX.canvas(W, H), g = c.getContext('2d');
  for (let k = 0; k < 13; k++){ g.fillStyle = k % 2 ? TX.rgb(.85, .84, .8) : TX.rgb(.55, .05, .06); g.fillRect(0, k * H / 13, W, H / 13 + 1); }
  g.fillStyle = TX.rgb(.06, .08, .3); g.fillRect(0, 0, 76, 54);
  g.fillStyle = TX.rgb(.85, .84, .8);
  for (let i = 0; i < 9; i++) for (let j = 0; j < (i % 2 ? 5 : 6); j++) g.fillRect(5 + j * 12.6 + (i % 2) * 6.3, 4 + i * 5.4, 2.2, 2.2);
  return TX.tex(c, false);
}

function addMaterials(M){
  if (M.plazaStone) return;
  const noShadow = m => (m.userData.noShadow = true, m);
  Object.assign(M, {
    plazaStone: patch(lam([.74, .66, .53]), 'stone', stoneGLSL),
    plazaTrim: patch(lam([.82, .76, .64]), 'trim', snowTopGLSL(.55, .85)),
    plazaRoof: patch(lam([.014, .044, .034]), 'roof', roofGLSL, ''),
    // the awnings' green cloth, snow on the porches' flat tops
    plazaAwning: patch(lam([.02, .075, .05]), 'awning', snowTopGLSL(.9996, .99995)),
    plazaValance: noShadow(lam([1, 1, 1], { map: valanceTexture(), alphaTest: .5, side: THREE.DoubleSide })),
    plazaIron: lam([.035, .035, .04]),
    plazaRail: noShadow(lam([.03, .03, .035], { map: railTexture(), alphaTest: .5, side: THREE.DoubleSide })),
    plazaSash: noShadow(lam([.05, .045, .04], { map: sashTexture(), alphaTest: .5 })),
    plazaGreen: lam([.03, .1, .045]),
    plazaBrass: lam([.36, .24, .08]),
    plazaCarpet: lam([.42, .03, .035]),
    plazaFlag: noShadow(lam([1, 1, 1], { map: flagTexture() })),
    // the bulbs (the awning's, the trees') and the warm light of the lobby
    // (the awning's underside, the doors, the porches' glass, the
    // lanterns): update() drives both
    plazaBulb: noShadow(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, .85, .5) })),
    plazaGlow: noShadow(lam([.45, .36, .24], { emissive: new THREE.Color(...WARM).multiplyScalar(.3) })),
  });
  for (const k of Object.keys(M)) if (k.startsWith('plaza') && !M[k].name) M[k].name = k;
}

// ---------------------------------------------------------------- geometry helpers
// a hipped frustum: the rectangle x0..x1, z0..z1 at y0 up to the rectangle
// inset by ix, iz at y1 (an inset of half the depth makes a ridge)
function frustumGeo(x0, x1, z0, z1, y0, y1, ix, iz){
  const A = [x0, y0, z1], B = [x1, y0, z1], C = [x1, y0, z0], D = [x0, y0, z0];
  const a = [x0 + ix, y1, z1 - iz], b = [x1 - ix, y1, z1 - iz], c = [x1 - ix, y1, z0 + iz], d = [x0 + ix, y1, z0 + iz];
  const tris = [A, B, b, A, b, a, B, C, c, B, c, b, C, D, d, C, d, c, D, A, a, D, a, d, a, b, c, a, c, d];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}
// a window opening with a round head, from its sill
function archGeo(w, h){
  const s = new THREE.Shape(), r = w / 2;
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI, false); s.lineTo(-r, 0);
  return new THREE.ShapeGeometry(s, 6);
}
// triangles wound to face `want`, for the hand-built awning
function mesh(){
  const pos = [], uv = [];
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (p, q, r, want) => {
    e1.subVectors(q, p); e2.subVectors(r, p);
    if (e1.cross(e2).dot(want) < 0) [q, r] = [r, q];
    pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z); uv.push(0, 0, 0, 0, 0, 0);
  };
  return {
    quad(p0, p1, p2, p3, want){ tri(p0, p1, p2, want); tri(p0, p2, p3, want); },
    geo(){
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    },
  };
}
// a plane whose texture repeats every `per` metres along its width
function strip(w, h, per){
  const g = new THREE.PlaneGeometry(w, h);
  g.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * w / per; });
  return g;
}

// ---------------------------------------------------------------- build
export function buildPlaza(ctx, { turrets = false } = {}){
  const { b, M } = ctx;
  addMaterials(M);
  const FACES = makeFaces(turrets);
  const R = TX.rng(1907);
  // a window's glass: dark, or one of the four lots that light in turn
  const pick = (p = .55) => R() < p ? M.lit[Math.floor(R() * 4)] : M.win;
  const L = (m4, u, y, n) => V(u, y, n).applyMatrix4(m4);
  const at = (m4, u, y, n, ry = 0) => m4.clone().multiply(mat4(u, y, n, ry));

  // one window on a face, from its sill: glass, the sash bars over it, a
  // stone sill with snow on it; a hood over it on the grander floors
  function win(m4, u, y0, w, h, n, { arch = false, hood = false, sill = true, lot = pick() } = {}){
    const g = arch ? archGeo(w, h) : new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
    b.put(lot, g.translate(u, y0, n + .04), m4);
    const sh = arch ? h - w / 2 : h;
    b.put(M.plazaSash, new THREE.PlaneGeometry(w, sh).translate(u, y0 + sh / 2, n + .07), m4);
    if (sill) b.box(M.plazaTrim, u - w / 2 - .18, u + w / 2 + .18, y0 - .22, y0 - .02, n - .05, n + .24, m4);
    if (arch) b.box(M.plazaTrim, u - .22, u + .22, y0 + h - .12, y0 + h + .38, n - .05, n + .16, m4);   // keystone
    if (hood) b.box(M.plazaTrim, u - w / 2 - .32, u + w / 2 + .32, y0 + h + .14, y0 + h + .42, n - .05, n + .32, m4);
  }
  // a wreath facing out of a face (local), with a red bow under it
  function wreath(m4, u, y, n, r = .4){
    b.put(M.plazaGreen, new THREE.TorusGeometry(r, r * .3, 5, 12).translate(u, y, n + r * .3), m4);
    b.box(M.flagR, u - r * .45, u + r * .45, y - r - .1, y - r + .14, n + r * .3, n + r * .6, m4);
    b.box(M.flagR, u - r * .12, u + r * .12, y - r - .55, y - r - .05, n + r * .35, n + r * .5, m4);
  }
  const H = { win, wreath, pick, L, at };

  // ---------------------------------------------------------------- walls
  b.box(M.plazaStone, XL, XR, 0, EAVE, ZB, ZW);                              // the core
  for (const [x0, x1] of PAVX){
    b.box(M.plazaStone, x0, x1, 0, PEAVE, ZW, ZF);                           // front pavilions stand proud
    b.box(M.plazaStone, x0, x1, EAVE - .5, PEAVE, ZF - PAV_D, ZW);           // and rise a floor higher
    b.box(M.plazaStone, x0, x1, EAVE - .5, PEAVE, ZB, ZB + PAV_D);
  }

  // ---------------------------------------------------------------- the faces
  // string courses all round; the main cornice over the main block, the
  // pavilions' over theirs; brackets under both, balustrades and windows on
  // the faces we see
  for (const [name, F] of Object.entries(FACES)){
    const seen = name === 'front' || name === 'left', front = name === 'front';
    for (const s of F.segs){
      // (the front's arcade runs up through where the band over the ground
      // floor would be; the balcony over it takes its place)
      const L0 = [[RUST, RUST + .8, .4], [47.9, 48.4, .9], [51.5, 51.9, .22], [CORN, CORN + .8, .45]];
      L0.push(front ? [9.85, 10.25, .75] : [5.6, 6.1, .22]);
      const L1 = s.pav ? [[59.0, 59.7, .45], [59.7, PEAVE, 1.1]] : [[CORN + .8, EAVE, 1.2]];
      for (const [y0, y1, o] of [...L0, ...L1]) b.box(M.plazaTrim, s.u0 - o, s.u1 + o, y0, y1, s.n - .1, s.n + o, F.m4);
      if (!seen) continue;
      // brackets under the cornice
      const yb = s.pav ? 59.0 : CORN + .1, ob = s.pav ? .95 : 1.05;
      for (let u = s.u0 + .6; u < s.u1 - .3; u += 1.05) b.box(M.plazaTrim, u - .11, u + .11, yb, yb + .7, s.n, s.n + ob, F.m4);
      // balustrades: the balcony at the 14th floor, and on the front the
      // one over the arcade
      for (const [y, h, o] of front ? [[48.4, 1.0, .82], [10.25, .85, .7]] : [[48.4, 1.0, .82]])
        b.put(M.plazaRail, strip(s.u1 - s.u0, h, h * 1.06).translate((s.u0 + s.u1) / 2, y + h / 2, s.n + o), F.m4);
      // the windows, floor by floor
      for (const [y, h, kind] of front ? ROWS_FRONT : ROWS){
        if (kind === 'pav' && !s.pav) continue;
        const hood = kind === 'hood' || kind === 'arch';
        if (kind === 'arcade'){
          // the front's street level: tall arched windows, a lantern on each pier
          const us = s.pav ? s.cols : s.bays.filter(c => !(s.door && c > s.door[0] && c < s.door[1]));
          for (const u of us) win(F.m4, u, y, s.pav ? 2.0 : 2.6, h, s.n, { arch: true, lot: pick(.9) });
          const piers = s.pav ? s.cols.slice(1).map((u, i) => (u + s.cols[i]) / 2) : s.bays.slice(1).map((c, i) => (c + s.bays[i]) / 2).filter(c => Math.abs(c) > 7);
          for (const u of piers){
            const p = L(F.m4, u, 0, s.n);
            b.lantern({ glass: M.plazaGlow, iron: M.plazaIron }, p.x, 4.6, 5.3, p.z + .35, .17);
            b.box(M.plazaIron, p.x - .03, p.x + .03, 4.75, 4.85, p.z, p.z + .35);
          }
          continue;
        }
        if (s.pav){
          for (const u of s.cols){
            if (kind === 'ground'){
              win(F.m4, u, 1.1, 1.75, 3.6, s.n, { lot: pick(.85) });
              // a window box of greenery with snow on it, and a wreath over
              b.box(M.plazaGreen, u - 1.05, u + 1.05, .75, 1.15, s.n + .05, s.n + .5, F.m4);
              b.box(M.snow, u - 1.0, u + 1.0, 1.15, 1.22, s.n + .08, s.n + .48, F.m4);
              wreath(F.m4, u, 5.15, s.n, .34);
            } else win(F.m4, u, y, 1.35, h, s.n, { hood: kind === 'hood' });
          }
        } else for (const c of s.bays){
          if (kind === 'ground'){
            win(F.m4, c, .9, 2.3, 4.0, s.n, { arch: true, lot: pick(.85) });
            wreath(F.m4, c - 2.3, 3.0, s.n, .36);
          } else if (kind === 'arch') win(F.m4, c, y, 2.2, h, s.n, { arch: true, hood: false });
          else for (const d of [-1.05, 1.05]) win(F.m4, c + d, y, 1.35, h, s.n, { hood });
        }
      }
      // quoins up the pavilions' corners (the turrets take the outer ones)
      if (!s.pav) continue;
      const edges = [[s.u0, 1], [s.u1, -1]].filter(([u]) => !turrets || !(u === XL || u === XR || u === 0 || u === 55));
      for (const [ue, dir] of edges) for (let y = RUST + .8, k = 0; y < PEAVE - 1.6; y += 1.24, k++){
        const len = k % 2 ? .6 : 1.05;
        b.box(M.plazaTrim, Math.min(ue - dir * .14, ue + dir * len), Math.max(ue - dir * .14, ue + dir * len), y, y + 1.1, s.n - .05, s.n + .14, F.m4);
      }
    }
  }

  // ---------------------------------------------------------------- turrets (first sheet)
  if (turrets) for (const T of TURRETS){
    b.put(M.plazaStone, new THREE.CylinderGeometry(TUR_R, TUR_R, TUR_TOP, 24, 1, true).translate(T.x, TUR_TOP / 2, T.z));
    for (const [y0, y1, o] of [[5.6, 6.1, .22], [9.85, 10.25, .5], [RUST, RUST + .8, .4], [47.9, 48.4, .5], [51.5, 51.9, .22], [CORN, CORN + .8, .45], [59.0, 59.7, .45], [59.7, PEAVE, .8], [61.0, TUR_TOP, .35]])
      b.cyl(M.plazaTrim, TUR_R + o, TUR_R + o, y1 - y0, T.x, y0, T.z, 24);
    // the domed cap, a little lantern and the finial
    b.lathe(M.plazaRoof, [[3.15, 0], [3.15, .35], [3.0, 1.2], [2.65, 2.2], [2.05, 3.0], [1.35, 3.55], [.65, 3.85], [.01, 3.95]], T.x, TUR_TOP, T.z, 20);
    b.cyl(M.plazaTrim, .5, .5, 1.0, T.x, TUR_TOP + 3.75, T.z, 8);
    b.lathe(M.plazaRoof, [[.7, 0], [.62, .3], [.35, .6], [.12, .8], [.1, 1.5], [.22, 1.7], [.08, 1.9], [.02, 2.8], [0, 2.85]], T.x, TUR_TOP + 4.75, T.z, 8);
    // windows round the part of it we see, floor by floor
    for (const [y, h, kind] of ROWS) for (const a of T.a){
      const m4 = mat4(T.x + Math.sin(a) * TUR_R, 0, T.z + Math.cos(a) * TUR_R, a);
      const y0 = kind === 'ground' ? 1.4 : y, hh = kind === 'ground' ? 3.0 : h;
      win(m4, 0, y0, .95, hh, 0, { lot: kind === 'ground' ? pick(.8) : pick() });
    }
  }

  // ---------------------------------------------------------------- roofs
  // the main mansard all round, its top a snowy deck with iron cresting
  const mx0 = XL + .4, mx1 = XR - .4, mz0 = ZB + .4, mz1 = ZW - .4;
  b.put(M.plazaRoof, frustumGeo(mx0, mx1, mz0, mz1, EAVE, MTOP, MINSET, MINSET));
  const crest = (m4, u0, u1, y, n, h = .8) => b.put(M.plazaRail, strip(u1 - u0, h, h * 1.1).translate((u0 + u1) / 2, y + h / 2, n), m4);
  crest(FACES.front.m4, mx0 + MINSET, mx1 - MINSET, MTOP, FACES.front.mans - MINSET);
  crest(FACES.left.m4, .4 + MINSET, mz1 - MINSET - ZB, MTOP, FACES.left.mans - MINSET);
  // chimney stacks on the deck, a big one over the middle of the front
  for (const [x, z, w, d, h] of [[0, -31.5, 4.5, 2.2, 3.2], [-16, -45, 2, 2, 2.6], [12, -52, 2, 2, 2.6], [-6, -66, 2.4, 2, 2.8], [24, -60, 2, 2, 2.4]]){
    b.box(M.plazaStone, x - w / 2, x + w / 2, MTOP - .5, MTOP + h, z - d / 2, z + d / 2);
    b.box(M.plazaTrim, x - w / 2 - .2, x + w / 2 + .2, MTOP + h, MTOP + h + .35, z - d / 2 - .2, z + d / 2 + .2);
  }
  // the mansard's dormers: a big one with a pediment over each bay, two
  // small round-headed ones a bay above them
  const mk = MINSET / (MTOP - EAVE);
  for (const name of ['front', 'left']){
    const F = FACES[name], seg = F.segs[1], surf = y => F.mans - (y - EAVE) * mk;
    for (const c of seg.bays){
      {
        const y0 = 58.0, w = 2.6, h = 3.1, nf = F.mans + .35, nb = surf(y0 + h) - .5;
        b.box(M.plazaStone, c - w / 2, c + w / 2, y0, y0 + h, nb, nf, F.m4);
        win(F.m4, c, y0 + .35, 1.5, 2.3, nf, { sill: false, lot: pick(.5) });
        b.gable(M.plazaTrim, w / 2 + .25, 1.0, nf - nb + .25, at(F.m4, c, y0 + h, nb));
      }
      for (const d of [-1.75, 1.75]){
        const u = c + d, y0 = 62.4, w = 1.7, h = 2.3, nf = surf(y0) + .45, nb = surf(y0 + h) - .5;
        b.box(M.plazaStone, u - w / 2, u + w / 2, y0, y0 + h, nb, nf, F.m4);
        win(F.m4, u, y0 + .25, 1.0, 1.75, nf, { sill: false, lot: pick(.45) });
        const cap = new THREE.CylinderGeometry(w / 2 + .14, w / 2 + .14, nf - nb + .15, 10, 1, false, PI / 2, PI)
          .rotateX(PI / 2).translate(u, y0 + h, (nf + nb) / 2 + .07);
        b.put(M.plazaRoof, cap, F.m4);
      }
    }
  }
  // the pavilions' roofs
  const pavs = [[...PAVX[0], ZF - PAV_D, ZF], [...PAVX[1], ZF - PAV_D, ZF], [...PAVX[0], ZB, ZB + PAV_D], [...PAVX[1], ZB, ZB + PAV_D]];
  if (turrets){
    // first sheet: steep, a hipped cap with a ridge on top, iron cresting
    // along it and a finial at each end
    const PTOP = 72.4, PIX = 4, PIZ = 4.5;
    for (const [x0, x1, z0, z1] of pavs){
      b.put(M.plazaRoof, frustumGeo(x0 + .3, x1 - .3, z0 + .3, z1 - .3, PEAVE, PTOP, PIX, PIZ));
      const tx0 = x0 + .3 + PIX, tx1 = x1 - .3 - PIX, tz0 = z0 + .3 + PIZ, tz1 = z1 - .3 - PIZ;
      b.hipRoof(M.plazaRoof, tx0, tx1, tz0, tz1, PTOP, .6);
      const h = (tz1 - tz0) / 2, yr = PTOP + h * .6, zm = (tz0 + tz1) / 2;
      const r0 = V(tx0 + h, yr, zm), r1 = V(tx1 - h, yr, zm);
      b.put(M.plazaRail, strip(r1.x - r0.x + .2, .7, .8).translate((r0.x + r1.x) / 2, yr + .35, zm));
      for (const r of [r0, r1]) b.lathe(M.plazaRoof, [[.3, 0], [.32, .35], [.16, .8], [.24, 1.15], [.07, 1.5], [.05, 3.0], [0, 3.1]], r.x, yr - .1, r.z, 6);
      b.box(M.plazaTrim, tx0 - .1, tx1 + .1, PTOP - .25, PTOP, tz0 - .1, tz1 + .1);
    }
  } else {
    // the newer sheet: a bell-shaped roof, steep at the cornice and rounding
    // over to a small flat, a square stone lantern with a domed cap on top
    const RH = 11.5, NR = 6;
    for (const [x0, x1, z0, z1] of pavs){
      const bx0 = x0 + .3, bx1 = x1 - .3, bz0 = z0 + .3, bz1 = z1 - .3;
      const IX = (bx1 - bx0 - 6.5) / 2, IZ = (bz1 - bz0 - 5) / 2;
      const ring = k => { const t = k / NR * PI / 2; return [IX * (1 - Math.cos(t)), IZ * (1 - Math.cos(t)), PEAVE + RH * Math.sin(t)]; };
      for (let k = 0; k < NR; k++){
        const [ax, az, ay] = ring(k), [cx, cz, cy] = ring(k + 1);
        b.put(M.plazaRoof, frustumGeo(bx0 + ax, bx1 - ax, bz0 + az, bz1 - az, ay, cy, cx - ax, cz - az));
      }
      const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, yt = PEAVE + RH;
      b.box(M.plazaTrim, bx0 + IX - .2, bx1 - IX + .2, yt, yt + .3, bz0 + IZ - .2, bz1 - IZ + .2);
      b.box(M.plazaStone, xm - 1.3, xm + 1.3, yt + .3, yt + 2.6, zm - 1.3, zm + 1.3);
      b.box(M.plazaTrim, xm - 1.55, xm + 1.55, yt + 2.6, yt + 2.95, zm - 1.55, zm + 1.55);
      for (const [dx, dz, ry] of [[0, 1.32, 0], [-1.32, 0, -PI / 2]]){
        const m4 = mat4(xm + dx, 0, zm + dz, ry);
        win(m4, 0, yt + .7, .9, 1.6, 0, { arch: true, sill: false, lot: pick(.5) });
      }
      b.lathe(M.plazaRoof, [[1.5, 0], [1.45, .5], [1.2, 1.1], [.75, 1.55], [.3, 1.8], [.12, 2.0], [.1, 2.7], [.25, 2.9], [.06, 3.1], [.02, 4.0], [0, 4.05]], xm, yt + 2.95, zm, 12);
    }
  }
  // the stone dormers on the pavilions' faces. First sheet: big gables that
  // rise from the wall through the cornice, two windows over it and a
  // round-headed one in the gable. Newer sheet: a pedimented dormer with one
  // window, standing on the cornice. A copper roof runs back from each into
  // the pavilion's roof; a coping with snow, a finial on top
  const gables = [[FACES.front, 0], [FACES.front, 2], [FACES.left, 0], [FACES.left, 2]];
  for (const [F, i] of gables){
    const s = F.segs[i], uc = s.gable, nf = s.n + .3;
    const [hw, y0, y1, y2] = turrets ? [4.5, 59.0, 63.0, 70.5] : [2.3, 60.5, 64.0, 66.0];
    b.box(M.plazaStone, uc - hw, uc + hw, y0, y1, nf - 2.6, nf, F.m4);
    b.gable(M.plazaStone, hw, y2 - y1, .8, at(F.m4, uc, y1, nf - .8));
    b.gableRoof(M.plazaRoof, uc, hw - .05, y1 - .1, y2 - .2, nf - 7.5, nf - .6, F.m4);
    b.box(M.plazaTrim, uc - hw - .25, uc + hw + .25, y1 - .1, y1 + .25, nf - .9, nf + .25, F.m4);
    for (const sx of [-1, 1]) b.rod(M.plazaTrim, L(F.m4, uc + sx * (hw + .2), y1 + .2, nf - .25), L(F.m4, uc, y2 + .35, nf - .25), .26, .26, 4);
    b.lathe(M.plazaTrim, [[.4, 0], [.42, .3], [.22, .6], [.3, 1.0], [.1, 1.4], [.06, 2.6], [0, 2.7]].map(([r, h]) => turrets ? [r, h] : [r * .7, h * .6]), ...L(F.m4, uc, y2 + .2, nf - .4).toArray(), 6);
    if (turrets){
      for (const d of [-1.5, 1.5]) win(F.m4, uc + d, 60.8, 1.3, 2.0, nf, {});
      win(F.m4, uc, 64.0, 1.4, 2.6, nf, { arch: true });
    } else {
      win(F.m4, uc, 60.9, 1.5, 2.6, nf, { sill: false });
      for (const sx of [-1, 1]) b.box(M.plazaTrim, uc + sx * (hw - .3) - .22, uc + sx * (hw - .3) + .22, y0, y1, nf, nf + .2, F.m4);   // pilasters
    }
  }

  // ---------------------------------------------------------------- street level
  buildEntrance(b, M, H, FACES);
  // small lit trees in stone urns along the front, two flanking the awning
  // and two by the steps
  for (const [x, z, s] of [[-37.1, -22.9, 1], [-27.9, -22.9, 1], [-14, -23.5, 1], [14, -23.5, 1], [27.25, -22.9, 1], [-7.6, -19.6, 1.1], [7.6, -19.6, 1.1], [-4.6, -21.4, .8], [4.6, -21.4, .8]])
    tree(b, M, R, x, z, s);
  buildFlag(b, M, -14);
  // the low glazed porches with green awnings on each side
  porch(b, M, H, FACES.left.m4, 38.5, 46.5);
  porch(b, M, H, FACES.right.m4, 6, 14);

  return {
    bulbs: M.plazaBulb, glow: M.plazaGlow, uniforms: U,
    // lOn: the kit's lamps-on (0 day, 1 night). The bulbs burn all day, dim
    // against the sky, and come up with the lamps; the awning's underside,
    // the doors, the porches and the stone round the door warm up with them
    update(lOn){
      const k = Math.max(0, Math.min(1, lOn));
      M.plazaBulb.color.setRGB(1.05 + 1.35 * k, .82 + 1.0 * k, .48 + .55 * k);
      M.plazaGlow.emissive.setRGB(...WARM.map(v => v * (.3 + 1.1 * k)));
      U.uPlazaGlow.value = k;
    },
  };
}

// ---------------------------------------------------------------- the entrance
// the green barrel-vault awning out to the kerb (map y 20.3): a vault of cloth from the
// wall to its arched front panel, a scalloped valance all round, posts at
// its front corners, rows of bulbs under it; under that the steps and the
// red carpet, brass stanchions and rope, the glass doors with a wreath
// either side and arched windows beyond
function buildEntrance(b, M, H, FACES){
  const X = 6.2, ZC = -20.3, YV = 4.05, YS = 4.8, RV = 2.5;
  const LZ = ZC - ZW, zm = (ZC + ZW) / 2;
  const vault = mesh(), NT = 16, NZ = 4;
  const P = (i, j) => { const t = PI * i / NT; return V(X * Math.cos(t), YS + RV * Math.sin(t), ZW + LZ * j / NZ); };
  for (let i = 0; i < NT; i++) for (let j = 0; j < NZ; j++){
    const tm = PI * (i + .5) / NT;
    vault.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), V(Math.cos(tm) / X, Math.sin(tm) / RV, 0));
  }
  b.put(M.plazaAwning, vault.geo());
  // the front panel, left blank, with a gilt line round it
  const sh = new THREE.Shape();
  sh.moveTo(X, 0);
  for (let i = 1; i <= NT; i++){ const t = PI * i / NT; sh.lineTo(X * Math.cos(t), RV * Math.sin(t)); }
  sh.lineTo(X, 0);
  b.put(M.plazaAwning, new THREE.ShapeGeometry(sh).translate(0, YS, ZC));
  for (let i = 0; i < NT; i++){
    const t0 = PI * i / NT, t1 = PI * (i + 1) / NT, k = .93;
    b.rod(M.plazaBrass, V(X * k * Math.cos(t0), YS + .08 + RV * k * Math.sin(t0), ZC + .04), V(X * k * Math.cos(t1), YS + .08 + RV * k * Math.sin(t1), ZC + .04), .045, .045, 4);
  }
  b.box(M.plazaBrass, -X, X, YS - .02, YS + .07, ZC - .02, ZC + .06);
  // the valance, front and sides
  b.put(M.plazaValance, strip(2 * X + .08, YS - YV, .6).translate(0, (YV + YS) / 2, ZC + .03));
  for (const sx of [-1, 1]) b.put(M.plazaValance, strip(LZ, YS - YV, .6).rotateY(PI / 2).translate(sx * (X + .03), (YV + YS) / 2, zm));
  // the warm underside and its bulbs: rows across under the vault's ribs,
  // and a row along the valance's hem
  b.put(M.plazaGlow, new THREE.PlaneGeometry(2 * X, LZ).rotateX(PI / 2).translate(0, YS - .02, zm));
  const oct = new THREE.OctahedronGeometry(.075, 0), ico = new THREE.IcosahedronGeometry(.12, 0);
  for (let z = ZC - .35; z > ZW + .3; z -= .8) for (let x = -X + .4; x <= X - .39; x += .46) b.put(M.plazaBulb, oct.clone().translate(x, YS - .1, z));
  for (let x = -X + .2; x <= X - .19; x += .4) b.put(M.plazaBulb, ico.clone().translate(x, YV - .08, ZC + .1));
  for (const sx of [-1, 1]) for (let z = ZC - .4; z > ZW + .3; z -= .4) b.put(M.plazaBulb, ico.clone().translate(sx * (X - .1), YV - .08, z));
  // the posts at the front corners, brass at the foot
  for (const sx of [-1, 1]){
    const px = sx * (X - .18), pz = ZC - .18;
    b.cyl(M.plazaIron, .1, .08, YV + .1, px, 0, pz, 8);
    b.cyl(M.plazaBrass, .2, .16, .4, px, 0, pz, 8);
    b.cyl(M.plazaBrass, .13, .13, .14, px, 2.2, pz, 8);
  }

  // the steps up to the doors, the carpet on them and out to the kerb
  const steps = [[.6, 1.4], [.45, 1.8], [.3, 2.2], [.15, 2.6]];
  for (const [y, d] of steps) b.box(M.plazaTrim, -3.4, 3.4, 0, y, ZW, ZW + d);
  for (const [y, d] of steps) b.box(M.plazaCarpet, -1.05, 1.05, 0, y + .025, ZW + .1, ZW + d + .025);
  b.box(M.plazaCarpet, -1.05, 1.05, 0, .045, ZW + 2.6, ZC + .2);
  // brass stanchions and red rope either side of the carpet
  for (const sx of [-1, 1]){
    const posts = [ZW + 3.0, ZW + 4.3, ZC + .35].map(z => V(sx * 1.55, 0, z));
    for (const p of posts){
      b.cyl(M.plazaBrass, .035, .035, .95, p.x, 0, p.z, 6);
      b.cyl(M.plazaBrass, .14, .12, .05, p.x, 0, p.z, 8);
      b.put(M.plazaBrass, new THREE.IcosahedronGeometry(.06, 0).translate(p.x, 1.0, p.z));
    }
    for (let k = 0; k < posts.length - 1; k++){
      const a = posts[k], c = posts[k + 1], pts = [0, .25, .5, .75, 1].map(t => V(a.x, .88 - .22 * Math.sin(PI * t), a.z + (c.z - a.z) * t));
      for (let j = 0; j < 4; j++) b.rod(M.plazaCarpet, pts[j], pts[j + 1], .03, .03, 4);
    }
  }
  // the doors: bronze, glass leaves and side lights, a transom over them,
  // the lobby's light through it all
  const y0 = .6, z = ZW;
  b.box(M.plazaBrass, -1.5, 1.5, y0, 4.4, z, z + .08);
  for (const [x0, x1] of [[-1.38, -.9], [-.82, -.04], [.04, .82], [.9, 1.38]]) b.put(M.plazaGlow, new THREE.PlaneGeometry(x1 - x0, 2.85).translate((x0 + x1) / 2, y0 + .15 + 1.425, z + .1));
  b.put(M.plazaGlow, new THREE.PlaneGeometry(2.76, .6).translate(0, 3.95, z + .1));
  b.box(M.plazaBrass, -1.45, 1.45, 3.58, 3.68, z, z + .13);
  b.box(M.plazaBrass, -.04, .04, y0, 3.6, z, z + .13);
  // pilasters either side, a wreath on the wall between them, and the arched
  // windows beyond under the awning's sides
  for (const sx of [-1, 1]){
    for (const x of [1.95, 4.3]) b.box(M.plazaTrim, sx * x - .28, sx * x + .28, 0, YS + .2, z, z + .32);
    H.wreath(mat4(sx * 3.12, 0, z), 0, 2.9, 0, .46);
    H.win(FACES.front.m4, sx * 5.35, .9, 1.15, 3.5, MAIN_N, { arch: true, lot: H.pick(.95) });
  }
}

// a small Christmas tree in a stone urn: snowy tiers, warm bulbs, a star
function tree(b, M, R, x, z, s){
  b.lathe(M.plazaTrim, [[.0, 0], [.34, 0], [.34, .1], [.2, .22], [.24, .4], [.46, .78], [.5, .9], [.47, .95], [0, .95]].map(([r, h]) => [r * s, h * s]), x, .02, z, 8);
  let y = .95 * s;
  const tiers = [[.7, 1.0], [.54, .85], [.36, .7]];
  for (const [r, h] of tiers){
    b.put(M.plazaGreen, new THREE.ConeGeometry(r * s, h * s, 8).translate(x, y + h * s / 2, z));
    b.put(M.snow, new THREE.ConeGeometry(r * s * .6, h * s * .38, 8).translate(x, y + h * s * .7, z));
    y += h * s * .62;
  }
  const top = y + .25 * s, base = .95 * s + .1, oct = new THREE.OctahedronGeometry(.085 * s, 0);
  for (let k = 0; k < 18; k++){
    const f = (k + .5) / 18, hy = base + (top - base) * f * .9, r = .68 * s * (1 - f) + .05, a = k * 2.4 + R();
    b.put(M.plazaBulb, oct.clone().translate(x + r * Math.sin(a), hy, z + r * Math.cos(a)));
  }
  b.put(M.plazaBrass, new THREE.IcosahedronGeometry(.1 * s, 0).translate(x, top + .05, z));
}

// a low glazed porch out from a side wall (local u0..u1): glass lit from
// inside, iron posts, a door in the middle, a flat green awning with a
// scalloped valance and snow on top, bulbs along the hem
function porch(b, M, H, m4, u0, u1){
  const D = 2.4, um = (u0 + u1) / 2, W = u1 - u0;   // (clear of the side street, x -47)
  b.box(M.plazaTrim, u0 - .1, u1 + .1, 0, .15, 0, D + .1, m4);
  b.put(M.plazaGlow, new THREE.PlaneGeometry(W, 3.3).translate(um, .15 + 1.65, D), m4);
  for (const u of [u0, u1]) b.put(M.plazaGlow, new THREE.PlaneGeometry(D, 3.3).rotateY(PI / 2).translate(u, .15 + 1.65, D / 2), m4);
  for (const u of [u0, um - .8, um + .8, u1]) b.box(M.plazaIron, u - .07, u + .07, .15, 3.6, D - .07, D + .07, m4);
  b.box(M.plazaIron, u0, u1, 2.7, 2.78, D - .05, D + .05, m4);
  b.box(M.plazaBrass, um - .75, um + .75, .15, 2.6, D, D + .06, m4);
  b.put(M.plazaGlow, new THREE.PlaneGeometry(1.2, 2.2).translate(um, 1.35, D + .07), m4);
  b.box(M.plazaAwning, u0 - .25, u1 + .25, 3.9, 4.3, -.05, D + .45, m4);
  b.put(M.plazaValance, strip(W + .5, .5, .6).translate(um, 3.65, D + .46), m4);
  for (const u of [u0 - .26, u1 + .26]) b.put(M.plazaValance, strip(D + .45, .5, .6).rotateY(PI / 2).translate(u, 3.65, D / 2 + .2), m4);
  const ico = new THREE.IcosahedronGeometry(.07, 0);
  for (let u = u0; u <= u1 + .01; u += .45) b.put(M.plazaBulb, ico.clone().translate(u, 3.4, D + .4), m4);
  H.wreath(m4, um, 3.15, D + .07, .3);
}

// ---------------------------------------------------------------- the flag
// one flag on a pole angled out from the balustrade to the left of the
// awning, the cloth hanging along the pole and blown round to face the avenue
function buildFlag(b, M, x){
  const Lp = 5.4, up = 45 * PI / 180, dir = V(0, Math.sin(up), Math.cos(up));
  const base = V(x, 10.7, ZW + .75), tip = base.clone().addScaledVector(dir, Lp);
  b.rod(M.plazaIron, base, tip, .06, .045, 5);
  b.put(M.plazaBrass, new THREE.IcosahedronGeometry(.12, 0).translate(tip.x, tip.y + .05, tip.z));
  b.box(M.plazaIron, x - .15, x + .15, 10.4, 11.0, ZW + .6, ZW + .95);
  const drop = V(0, -1, 0).applyAxisAngle(dir, 1.0), off = drop.clone().cross(dir).normalize();
  const NI = 6, NJ = 2, pos = [], uv = [];
  const Pt = (a, c) => {
    const t = a / NI, h = c / NJ;
    return base.clone().addScaledVector(dir, Lp * (.34 + .62 * t)).addScaledVector(drop, 1.9 * h).addScaledVector(off, .16 * Math.sin(t * 5.5 + h * 1.5) * t);
  };
  for (let a = 0; a < NI; a++) for (let c = 0; c < NJ; c++){
    const q = [Pt(a, c), Pt(a + 1, c), Pt(a + 1, c + 1), Pt(a, c + 1)], t = [[a / NI, 1 - c / NJ], [(a + 1) / NI, 1 - c / NJ], [(a + 1) / NI, 1 - (c + 1) / NJ], [a / NI, 1 - (c + 1) / NJ]];
    // both faces, so it reads from either side
    for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]){ pos.push(...q[k].toArray()); uv.push(...t[k]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  b.put(M.plazaFlag, g);
}
