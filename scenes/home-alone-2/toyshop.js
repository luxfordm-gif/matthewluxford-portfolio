// Home Alone 2: the toy shop on the back street, Duncan's Toy Chest, after
// Matthew's board (the wide frontage with four display windows, images/1)
// and, for the arch, the doors and the display in the arch's head, the
// Architectural Reference Board.
//
// One grand shop storey, 48 m long: rough-faced sandstone piers and
// pilasters with carved capitals, a carved frieze, a big bracketed cornice
// at about 11 m and a balustrade over it, a low attic set well back behind
// it. Four huge display windows, two each side of the entrance, each filling
// its bay between the pilasters: warm-lit shelves behind, red velvet drapes
// tied back and swagged at the top, a fat garland with red bows, baubles and
// warm bulbs over the top and down the sides, a snowy floor piled with
// presents and giant toys big enough to read from the end of the street:
// left to right the teddy bear and the rocking horse, the sailing ship, the
// dollhouse and the little train, the big train and the giraffe.
//
// In the middle the entrance bay stands proud: a great round arch with rough
// voussoirs and carved spandrels over brass-and-glass doors (wreaths on the
// outer leaves), Santa and the bear among presents in the arch's head over
// the doors, a life-size nutcracker on a plinth either side, and over it all
// the two-part sign, a big arched scroll over a long flat one, plain cream
// with red edges and no letters, wreathed in garland with red baubles and
// coloured bulbs.
//
// Coordinates as block.js: three x = map x, z = -map y, metres, y up. The
// front wall is map y 96.5 (z -96.5), x -148 to -100, back to map y 124; the
// entrance bay stands out to z -95.8. The doors are centred on DOOR_X (-124)
// and share one glass line with the display over them at z -96.42; the
// brick lands on the doors at BRICK (x -123.5, 1.8 m up, z -96.46), and the
// burglars' torches pass behind it (z -96.3).
//
// update({ open, alarm, lOn }): open 0..1 lights the display windows, the
// arch's display, the doors' glass and the bulbs (and warms the stone round
// them, more as the evening comes on); alarm 0..1 floods the same glass red
// and reddens the stone; lOn is the kit's lamps-on. The attic's windows use
// block.js's lots (M.lit[0..3], M.win), which main.js already drives.
import * as THREE from 'three';
import * as TX from '../kit/tex.js';
import { commonGLSL } from '../kit/shaders.js';

const PI = Math.PI;
const WARM = [1, .7, .38], RED = [1.25, .07, .05];
const SNOW = [.84, .87, .93];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });
const clamp01 = x => Math.max(0, Math.min(1, x || 0));

// ---------------------------------------------------------------- the plan
export const DOOR_X = -124;
export const BRICK = [-123.5, 1.8, -96.46];        // where the brick hits the doors (world x, y, z)
export const TOY = {
  X0: -148, X1: -100, XC: DOOR_X, ZF: -96.5, ZB: -124,
  ZG: -96.42,              // the glass line: doors and the display over them
  ZP: -95.8,               // the entrance bay's face
};
const { X0, X1, XC, ZF, ZB, ZG, ZP } = TOY;
const BX0 = XC - 5.5, BX1 = XC + 5.5;    // the entrance bay
const AR = 3, ASP = 5;                   // the arch: radius, springing (top 8)
const RO = 4.0;                          // the voussoirs' outer radius
const AX0 = XC - AR, AX1 = XC + AR;
const ZN = -100.5;                       // back of the niches
const BASE = 4.2;                        // the arch display's floor, over the doors
const WY0 = .8, WY1 = 8.0;               // the display windows
const TOP = 8.2;                         // top of the pilasters' capitals
const COR = 10.1, COR1 = 11.0;           // the cornice
const PAR = 12.2;                        // top of the balustrade
// the display windows, two each side of the entrance, a pilaster between
// each pair and at the corners
const WINS = [[-146.6, -138.95], [-137.65, -130.0], [-118.0, -110.35], [-109.05, -101.4]];
const PILS = [[X0, -146.6], [-138.95, -137.65], [-130.0, BX0], [BX1, -118.0], [-110.35, -109.05], [-101.4, X1]];

// ---------------------------------------------------------------- materials
// shared uniforms: the warm light out of the glass (by open and evening) and
// the alarm's red, on the stone round the openings; the display's light on
// the props inside it (and a little spill on the garlands and the sign)
const U = {
  uToyGlow: { value: new THREE.Color(0, 0, 0) }, uToyRed: { value: 0 },
  uPropLit: { value: new THREE.Color(0, 0, 0) }, uPropSpill: { value: new THREE.Color(0, 0, 0) }, uPropShade: { value: 1 },
};
const worldVert = s => {
  s.vertexShader = 'varying vec3 vWp, vWn;\n' + s.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
    vWp = (modelMatrix * vec4(transformed, 1.)).xyz;
    vWn = normalize(mat3(modelMatrix) * objectNormal);`);
};
const f1 = v => v.toFixed(2);
// the glow: round the arch, and in a band along the windows either side
const glowGLSL = `
  {
    vec3 d0 = (vWp - vec3(${f1(XC)}, 4.5, -95.4)) / vec3(6., 6., 3.5);
    float bx = smoothstep(${f1(X0)}, ${f1(X0 + 2)}, vWp.x) * (1. - smoothstep(${f1(BX0 - 1)}, ${f1(BX0 + .5)}, vWp.x))
      + smoothstep(${f1(BX1 - .5)}, ${f1(BX1 + 1)}, vWp.x) * (1. - smoothstep(${f1(X1 - 2)}, ${f1(X1)}, vWp.x));
    float by = (vWp.y - 4.4) / 5., bz = (vWp.z + 96.2) / 2.5;
    float g = exp(-dot(d0, d0)) + bx * exp(-by * by - bz * bz);
    totalEmissiveRadiance += diffuseColor.rgb * (uToyGlow + vec3(${RED.join(', ')}) * uToyRed) * g;
  }`;
// the face's own 2d coordinates: x along a front, z along a side, xz on top
const faceQ = `
    vec3 n = normalize(vWn), p = vWp;
    vec2 q = abs(n.y) > .7 ? p.xz : abs(n.x) > abs(n.z) ? vec2(-p.z, p.y) : vec2(p.x, p.y);`;
function patch(m, key, colour){
  m.customProgramCacheKey = () => 'ha2-toy:' + key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uToyGlow: U.uToyGlow, uToyRed: U.uToyRed });
    worldVert(s);
    s.fragmentShader = `varying vec3 vWp, vWn;\nuniform vec3 uToyGlow;\nuniform float uToyRed;\n${commonGLSL}\n` +
      s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>\n{${faceQ}\n${colour}\n}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + glowGLSL);
  };
  return m;
}
const SNOWV = `vec3(${SNOW.join(', ')})`;
const snowTop = (lo = .8, hi = .95) => `
    float snow = smoothstep(${lo}, ${hi}, n.y) * (.82 + .18 * vnoise(p.xz * 2.3 + p.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOWV}, snow);`;
// rough-faced sandstone: big rock-faced blocks in a tall course and a short
// one by turns, each block its own length and tone (brown to pink), pillowed
// at its edges and pitted over its face; the attic is plainer coursed stone.
// Joints and pitting fade out where they'd be under a few pixels
const stoneGLSL = `
    bool rough = p.y < ${f1(COR1)};
    float ch, row, fy;
    if (rough){
      float per = 1.25, k = floor(q.y / per), f = q.y - k * per;
      bool tall = f < .82;
      ch = tall ? .82 : .43; row = k * 2. + (tall ? 0. : 1.); fy = (f - (tall ? 0. : .82)) / ch;
    } else { ch = .62; row = floor(q.y / ch); fy = fract(q.y / ch); }
    float bw = rough ? 1.05 + 1.25 * hash2(vec2(row, 3.1)) : 1.5 + .4 * hash2(vec2(row, 3.1));
    float cx = q.x / bw + hash2(vec2(row, 7.7)), id = floor(cx), fx = fract(cx);
    float wy = fwidth(q.y) / ch, wx = fwidth(cx);
    float fade = 1. - smoothstep(.06, .2, max(wy, wx * .6));
    float jy = rough ? .05 : .035, jx = jy * ch / bw;
    float hy = 1. - smoothstep(jy, jy + wy * 1.5, min(fy, 1. - fy));
    float hx = 1. - smoothstep(jx, jx + wx * 1.5, min(fx, 1. - fx));
    float joint = max(hy, hx) * fade;
    float hb = hash2(vec2(id, row));
    vec3 tint = mix(vec3(1.06, .94, .9), vec3(.92, .96, 1.03), hb);
    float tone = 1. + (hash2(vec2(id + 3., row)) - .5) * (rough ? .3 : .14);
    diffuseColor.rgb *= mix(vec3(1.), tint * tone, fade * .9 + .1);
    if (rough){
      float e = min(min(fx, 1. - fx) * bw, min(fy, 1. - fy) * ch);
      float pit = vnoise(q * 3.1 + vec2(id * 1.7, row * 2.3)) * .6 + vnoise(q * 8.3) * .4;
      diffuseColor.rgb *= 1. + fade * ((pit - .5) * .42 + .08 * smoothstep(.3, .9, fy) - .1 * smoothstep(.35, 0., fy));
      diffuseColor.rgb *= mix(1., mix(.78, 1., smoothstep(0., .1, e)), fade);
    }
    diffuseColor.rgb *= 1. - joint * (rough ? .38 : .25);
    diffuseColor.rgb *= 1. - .1 * (1. - smoothstep(0., 2.2, p.y)) - .06 * smoothstep(.6, .9, vnoise(vec2(q.x * .7, p.y * .05)));
    ${snowTop()}`;
// carved panels: a lattice of small lozenges with a boss in each, cut into
// the spandrels and the frieze
const carveGLSL = `
    vec2 g = vec2(q.x + q.y, q.x - q.y) / .42;
    vec2 f = abs(fract(g) - .5);
    float w = fwidth(g.x);
    float fade = 1. - smoothstep(.12, .3, w);
    float line = 1. - smoothstep(.06, .06 + w * 1.5, min(f.x, f.y));
    float boss = 1. - smoothstep(.12, .12 + w * 1.5, length(f - .5) * 1.1);
    diffuseColor.rgb *= 1. - fade * (line * .38 - boss * .12) - .05;
    ${snowTop()}`;
const trimGLSL = `
    diffuseColor.rgb *= 1. + (vnoise(q * 2.7) - .5) * .12;
    ${snowTop(.6, .85)}`;

// the display windows' back: warm wood shelves of toys in bright colours and
// strings of little lights, tiling across (the drapes and the big toys are
// geometry). Linear albedo, used as both map and emissive map
function shopTexture(){
  const W = 128, H = 160, c = TX.canvas(W, H), g = c.getContext('2d'), R = TX.rng(77);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, TX.rgb(.42, .22, .1)); grd.addColorStop(1, TX.rgb(.26, .13, .06));
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  const cols = [[.75, .08, .06], [.1, .45, .15], [.12, .2, .6], [.85, .7, .15], [.8, .78, .72], [.7, .25, .45]];
  for (const y of [44, 78, 112]){
    g.fillStyle = TX.rgb(.55, .36, .14); g.fillRect(0, y, W, 4);
    for (let x = 2; x < W - 10;){
      const w = 6 + R() * 10, h = 8 + R() * 16, cc = cols[Math.floor(R() * cols.length)];
      g.fillStyle = TX.rgb(...cc);
      if (R() < .35){ g.beginPath(); g.arc(x + w / 2, y - w / 2, w / 2, 0, 2 * PI); g.fill(); }
      else g.fillRect(x, y - h, w, h);
      x += w + 2 + R() * 3;
    }
  }
  for (let x = 0; x < W; x += 32){ g.fillStyle = TX.rgb(.3, .17, .08); g.fillRect(x, 30, 4, 100); }
  g.fillStyle = TX.rgb(1, .9, .6);
  for (let x = 2; x < W; x += 6) for (const y of [16, 140]) g.fillRect(x, y + 3 * Math.sin(x * PI / 32), 2, 2);
  return TX.tex(c, true);
}

// the shop through the doors: a warm floor, shelves at the back, the
// ceiling's lights, a sheen across the glass
function lobbyTexture(){
  const W = 64, H = 32, c = TX.canvas(W, H), g = c.getContext('2d'), R = TX.rng(5);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, TX.rgb(.7, .5, .3)); grd.addColorStop(.55, TX.rgb(.55, .36, .2)); grd.addColorStop(1, TX.rgb(.3, .18, .1));
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.fillStyle = TX.rgb(.95, .85, .6); for (let x = 4; x < W; x += 10) g.fillRect(x, 1, 5, 1);
  const cols = [[.7, .1, .08], [.12, .4, .15], [.15, .22, .6], [.85, .7, .2]];
  for (const y of [9, 15]) for (let x = 1; x < W - 2; x += 2 + R() * 3){ g.fillStyle = TX.rgb(...cols[Math.floor(R() * 4)].map(v => v * .8)); g.fillRect(x, y - 2 - R() * 2, 2, 3); }
  g.globalAlpha = .18; g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(10, 0); g.lineTo(22, 0); g.lineTo(8, H); g.lineTo(-4, H); g.fill();
  g.beginPath(); g.moveTo(42, 0); g.lineTo(48, 0); g.lineTo(34, H); g.lineTo(28, H); g.fill();
  return TX.tex(c, false);
}

function addMaterials(M){
  if (M.toyStone) return;
  const noShadow = m => (m.userData.noShadow = true, m);
  const shop = shopTexture(), lobby = lobbyTexture();
  const prop = lam([1, 1, 1], { vertexColors: true });
  prop.userData.attrs = { aGlow: [1, 0] };
  prop.customProgramCacheKey = () => 'ha2-toy:prop';
  prop.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uPropLit: U.uPropLit, uPropSpill: U.uPropSpill, uPropShade: U.uPropShade });
    s.vertexShader = 'attribute float aGlow;\nvarying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGlow = aGlow;');
    // inside a window (vGlow) the daylight is dimmed with the shop's own
    // lights off: it only comes in through the glass
    s.fragmentShader = 'uniform vec3 uPropLit, uPropSpill;\nuniform float uPropShade;\nvarying float vGlow;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= mix(1., uPropShade, vGlow);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * mix(uPropSpill, uPropLit, vGlow) / max(mix(1., uPropShade, vGlow), .05);');
  };
  Object.assign(M, {
    toyStone: patch(lam([.45, .35, .3]), 'stone', stoneGLSL),
    toyTrim: patch(lam([.55, .43, .37]), 'trim', trimGLSL),
    toyCarve: patch(lam([.5, .39, .33]), 'carve', carveGLSL),
    // the toys, drapes, garlands, sign and nutcrackers: one material,
    // coloured per vertex; aGlow 1 is inside a lit window, 0 outside
    toyProp: prop,
    // the display windows' shelves, and the glass of the doors (the shop
    // behind them): both lit by update()
    toyWin: noShadow(lam([1, 1, 1], { map: shop, emissiveMap: shop, emissive: new THREE.Color(0, 0, 0) })),
    toyGlass: noShadow(lam([1, 1, 1], { map: lobby, emissiveMap: lobby, emissive: new THREE.Color(0, 0, 0) })),
    toyBrass: lam([.42, .3, .1]),
    toyBulb: noShadow(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1), vertexColors: true })),
  });
  for (const k of Object.keys(M)) if (k.startsWith('toy') && !M[k].name) M[k].name = k;
}

// ---------------------------------------------------------------- helpers
// colour (and glow) a geometry for M.toyProp
function paint(g, c, glow = 0){
  const n = g.attributes.position.count, a = new Float32Array(n * 3), w = new Float32Array(n).fill(glow);
  for (let i = 0; i < n; i++){ a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(w, 1));
  return g;
}
function fillColour(g, c){
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++){ a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// a shape with the arch cut up into it from the ground
function archOutline(x0, x1, y1){
  const s = new THREE.Shape();
  s.moveTo(x0, 0); s.lineTo(AX0, 0); s.lineTo(AX0, ASP);
  s.absarc(XC, ASP, AR, PI, 0, true);
  s.lineTo(AX1, 0); s.lineTo(x1, 0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, 0);
  return s;
}
const rectPath = (x0, x1, y0, y1) => { const p = new THREE.Path(); p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.lineTo(x0, y0); return p; };
const extrude = (shape, z0, z1, seg = 24) => new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: seg }).translate(0, 0, z0);
// a ribbon round a centre: angles a0..a1, radii r0..r1, facing +z
function ribbon(a0, a1, r0, r1, z, n, cx, cy){
  const pos = [];
  const P = (a, r) => [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
  for (let i = 0; i < n; i++){
    const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n;
    const A = P(t0, r0), B = P(t1, r0), C = P(t1, r1), D = P(t0, r1);
    if (a1 > a0) pos.push(...A, ...D, ...C, ...A, ...C, ...B); else pos.push(...A, ...C, ...D, ...A, ...B, ...C);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const BULB_COLS = [[1.4, .12, .08], [.25, 1.1, .3], [1.3, .75, .15], [.3, .5, 1.4]];
const BULB_WARM = [1.2, .88, .55];
const GREEN = [.05, .17, .08], BAUBLE = [.62, .04, .04];

// ---------------------------------------------------------------- build
export function buildToyShop(ctx){
  const { b, M } = ctx;
  addMaterials(M);
  const R = TX.rng(1992);
  const P = (g, c, glow = 0, m4) => b.put(M.toyProp, paint(g, c, glow), m4);
  const box = (c, x0, x1, y0, y1, z0, z1, glow = 0) => P(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, glow);
  const ball = (c, r, x, y, z, glow = 0, s = [1, 1, 1], seg = 7) => P(seg < 7 ? new THREE.IcosahedronGeometry(r, 0).scale(...s).translate(x, y, z) : new THREE.SphereGeometry(r, seg, seg - 3).scale(...s).translate(x, y, z), c, glow);
  const cyl = (c, r0, r1, h, x, y, z, glow = 0, seg = 8) => P(new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z), c, glow);
  const cone = (c, r, h, x, y, z, glow = 0, seg = 8) => P(new THREE.ConeGeometry(r, h, seg).translate(x, y + h / 2, z), c, glow);
  const oct = new THREE.OctahedronGeometry(.08, 0);
  const bulb = (p, c) => { const g = oct.clone().translate(p.x, p.y, p.z); fillColour(g, c); b.put(M.toyBulb, g); };
  const pick = (p = .55) => R() < p ? M.lit[Math.floor(R() * 4)] : M.win;

  // ---------------------------------------------------------------- the walls
  // the front wall, the arch cut up into it and the display windows through
  // it; the bulk of the building behind; the entrance bay proud of it
  const front = archOutline(X0, X1, COR1);
  for (const [x0, x1] of WINS) front.holes.push(rectPath(x0, x1, WY0, WY1));
  b.put(M.toyStone, extrude(front, ZN, ZF));
  b.box(M.toyStone, X0, X1, 0, COR1, ZB, ZN);
  b.put(M.toyStone, extrude(archOutline(BX0, BX1, COR), ZF, ZP));
  // pilasters: rough stone, a plinth, a carved capital
  for (const [x0, x1] of PILS){
    b.box(M.toyStone, x0, x1, 0, TOP - .7, ZF, ZF + .4);
    b.box(M.toyStone, x0 - .1, x1 + .1, 0, .9, ZF, ZF + .55);
    b.box(M.toyCarve, x0 - .08, x1 + .08, TOP - .7, TOP - .1, ZF, ZF + .5);
    b.box(M.toyTrim, x0 - .18, x1 + .18, TOP - .1, TOP + .15, ZF, ZF + .62);
  }
  // sills under the windows
  for (const [x0, x1] of WINS) b.box(M.toyTrim, x0, x1, WY0 - .2, WY0, ZF, ZF + .3);
  // the entablature: an architrave over the windows, the carved frieze, the
  // brackets and the big cornice, then the balustrade with dies over the
  // pilasters; the bay's stone rises behind the sign
  b.box(M.toyTrim, X0 - .05, X1 + .05, TOP, TOP + .45, ZF, ZF + .3);
  b.box(M.toyCarve, X0, X1, TOP + .45, 9.5, ZF, ZF + .12);
  for (let x = X0 + .5; x < X1 - .2; x += 1.2) b.box(M.toyTrim, x - .1, x + .1, 9.6, COR, ZF, ZF + .75);
  b.box(M.toyTrim, X0 - .5, X1 + .5, COR, COR + .25, ZF, ZF + 1.05);
  b.box(M.toyTrim, X0 - .6, X1 + .6, COR + .25, COR1, ZB, ZF + 1.15);
  b.box(M.toyTrim, X0 - .2, X1 + .2, COR1, COR1 + .25, ZB + .3, ZF + .65);
  b.box(M.toyTrim, X0 - .25, X1 + .25, PAR - .25, PAR, ZB + .3, ZF + .7);
  for (let x = X0 + .4; x < X1 - .3; x += .55){
    if (PILS.some(([a, c]) => x > a - .4 && x < c + .4)) continue;
    b.box(M.toyTrim, x - .09, x + .09, COR1 + .25, PAR - .25, ZF + .38, ZF + .58);
  }
  for (const [x0, x1] of PILS) b.box(M.toyStone, x0, x1, COR1 + .25, PAR - .25, ZF + .25, ZF + .7);
  b.box(M.toyStone, X0, X1, COR1, PAR - .25, ZB + .3, ZB + .7);
  // the bay's raised back behind the sign
  b.box(M.toyStone, BX0 + .3, BX1 - .3, COR1, PAR + .9, ZF - .2, ZF + .5);
  b.box(M.toyTrim, BX0 + .1, BX1 - .1, PAR + .9, PAR + 1.15, ZF - .3, ZF + .65);
  // the plinth along the foot of the bay
  for (const [x0, x1] of [[BX0 - .1, AX0], [AX1, BX1 + .1]]) b.box(M.toyStone, x0, x1, 0, .9, ZP - .1, ZP + .18);
  // the attic, set well back: plain stone, a row of small windows, a coping
  {
    const za = ZF - 3;
    b.box(M.toyStone, X0 + .5, X1 - .5, COR1, 14.0, ZB + 1, za);
    b.box(M.toyTrim, X0 + .3, X1 - .3, 14.0, 14.25, ZB + .8, za + .2);
    for (let x = X0 + 2; x < X1 - 1.5; x += 2.4){
      b.put(pick(.5), new THREE.PlaneGeometry(1.0, 1.2).translate(x, 12.95, za + .03));
      b.box(M.toyTrim, x - .62, x + .62, 12.25, 12.35, za, za + .15);
    }
  }

  // ---------------------------------------------------------------- the arch
  // voussoirs, a keystone; carved spandrels; the impost mouldings
  const NV = 13;
  for (let i = 0; i < NV; i++){
    const a0 = PI * i / NV + .012, a1 = PI * (i + 1) / NV - .012, key = i === (NV - 1) / 2;
    const ro = key ? RO + .4 : RO + (i % 2 ? .1 : 0);
    const s = new THREE.Shape();
    s.moveTo(XC + AR * Math.cos(a0), ASP + AR * Math.sin(a0));
    s.absarc(XC, ASP, ro, a0, a1, false);
    s.absarc(XC, ASP, AR, a1, a0, true);
    b.put(M.toyStone, extrude(s, ZP, ZP + (key ? .24 : .14), 3));
  }
  {
    const s = new THREE.Shape(), cx0 = BX0 + .5, cx1 = BX1 - .5;
    s.moveTo(cx0, ASP); s.lineTo(XC - RO, ASP);
    s.absarc(XC, ASP, RO, PI, 0, true);
    s.lineTo(cx1, ASP); s.lineTo(cx1, COR - .3); s.lineTo(cx0, COR - .3); s.lineTo(cx0, ASP);
    b.put(M.toyCarve, new THREE.ShapeGeometry(s, 20).translate(0, 0, ZP + .03));
    for (const [x0, x1] of [[BX0 + .15, AX0], [AX1, BX1 - .15]]) b.box(M.toyTrim, x0, x1, ASP - .28, ASP, ZP - .02, ZP + .2);
  }

  // ---------------------------------------------------------------- the display windows
  // each fills its bay: shelves behind, a snowy floor piled with presents,
  // giant toys; red velvet drapes tied back at the sides and swagged across
  // the top; a bronze frame; outside, a fat garland over the top with bows
  // and baubles, warm bulbs along it and down the sides
  const zb = ZN + .2, gl = .8;
  WINS.forEach(([x0, x1], wi) => {
    const xm = (x0 + x1) / 2, w = x1 - x0, h = WY1 - WY0;
    const back = new THREE.PlaneGeometry(w, h).translate(xm, (WY0 + WY1) / 2, zb);
    back.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * w / 3.6 + wi * .37; });
    b.put(M.toyWin, back);
    const snow = [.92, .93, .96], yf = WY0 + .35;
    box(snow, x0, x1, WY0 - .3, yf, zb, ZF - .12, gl);
    for (let i = 0; i < 7; i++) ball(snow, .35 + R() * .15, x0 + .5 + i * (w - 1) / 6, yf, ZF - .45 - R() * .3, gl, [1.4, .45, .9], 5);
    // the toys
    const zt = -98.6;
    if (wi === 0){ teddy(x0 + 2.2, yf, zt + .2, 1.55, gl); horse(x1 - 2.1, yf, zt - .3, 1.45, gl); }
    else if (wi === 1) ship(xm - .2, yf, zt - .1, 1.15, gl);
    else if (wi === 2){ dollhouse(x0 + 2.3, yf, zt - .4, 1.9, gl); train(x1 - 1.9, yf, zt + .5, .95, gl); }
    else { train(x0 + 2.5, yf, zt + .2, 1.4, gl); giraffe(x1 - 1.5, yf, zt + .4, 1.08, gl); }
    // presents piled along the front
    const PC = [[.66, .06, .05], [.1, .42, .16], [.15, .22, .62], [.82, .66, .2], [.75, .35, .5], [.9, .88, .82]];
    for (let i = 0, x = x0 + .4; x < x1 - .5; i++){
      const s = .45 + R() * .45, c = PC[Math.floor(R() * PC.length)], rib = c === PC[0] ? PC[3] : PC[0];
      present(x + s / 2, yf - .05, ZF - .7 - R() * .4, s, s * (.7 + R() * .5), s * .9, c, rib, (R() - .5) * .8, gl);
      if (R() < .4){ const s2 = s * .6; present(x + s / 2, yf - .05 + s * .7, ZF - .8, s2, s2 * .8, s2, PC[(i + 2) % PC.length], PC[3], R(), gl); }
      x += s + .15 + R() * .35;
    }
    // drapes: tied back at the sides, a swag across the top in two loops and
    // a pelmet over them, gold tie-backs
    const red = [.48, .03, .04], gold = [.75, .55, .15], zd = ZF - .16;
    for (const sx of [-1, 1]){
      const e = sx < 0 ? x0 : x1, X = d => e - sx * d, sh = new THREE.Shape();
      sh.moveTo(X(0), WY0); sh.lineTo(X(0), WY1); sh.lineTo(X(1.5), WY1);
      sh.quadraticCurveTo(X(1.3), WY0 + 4.6, X(.42), WY0 + 3.2);
      sh.quadraticCurveTo(X(.7), WY0 + 1.5, X(.9), WY0); sh.lineTo(X(0), WY0);
      P(new THREE.ShapeGeometry(sh, 6).translate(0, 0, zd), red, .5);
      box(gold, X(.48) - .13, X(.48) + .13, WY0 + 3.05, WY0 + 3.35, zd, zd + .08, .5);
    }
    for (const [a, c] of [[x0, xm], [xm, x1]]){
      const sh = new THREE.Shape(), mid = (a + c) / 2;
      sh.moveTo(a, WY1 - .5); sh.lineTo(c, WY1 - .5); sh.lineTo(c, WY1 - .8);
      sh.quadraticCurveTo(mid, WY1 - 2.3, a, WY1 - .8); sh.lineTo(a, WY1 - .5);
      P(new THREE.ShapeGeometry(sh, 8).translate(0, 0, zd + .03), red, .5);
      for (let i = 1; i < 8; i++){ const t = i / 8, y = WY1 - .8 - 1.5 * 2 * t * (1 - t) * 1.0; bulb(V(a + (c - a) * t, y - .05, zd + .08), BULB_WARM); }
    }
    box(red, x0, x1, WY1 - .55, WY1, zd + .02, zd + .1, .5);
    box(gold, x0, x1, WY1 - .6, WY1 - .52, zd + .1, zd + .14, .5);
    // bronze frame: the sides, two slim mullions, a transom near the top
    for (const [a, c] of [[x0, x0 + .14], [x1 - .14, x1], [xm - w / 6 - .04, xm - w / 6 + .04], [xm + w / 6 - .04, xm + w / 6 + .04]]) b.box(M.toyBrass, a, c, WY0, WY1, ZF - .05, ZF + .06);
    for (const y of [WY0, WY1 - .12, WY1 - 1.3]) b.box(M.toyBrass, x0, x1, y, y + .1, ZF - .05, ZF + .06);
    // the garland over it, drooping down the ends; bows at the middle and
    // the corners, baubles, bulbs along it and down the window's sides
    const zg = ZF + .45;
    const curve = new THREE.CatmullRomCurve3([V(x0 - .15, WY1 - 2.2, zg), V(x0 - .15, WY1 + .05, zg), V(xm - w / 4, WY1 - .35, zg + .05), V(xm, WY1 + .05, zg), V(xm + w / 4, WY1 - .35, zg + .05), V(x1 + .15, WY1 + .05, zg), V(x1 + .15, WY1 - 2.2, zg)]);
    P(new THREE.TubeGeometry(curve, 44, .34, 5, false), GREEN, 0);
    const L = curve.getLength();
    for (let d = .3; d < L; d += 1.3){ const p = curve.getPointAt(d / L); P(new THREE.IcosahedronGeometry(.36, 0).scale(1, .8, .7).rotateZ(R() * PI).translate(p.x, p.y + (R() - .5) * .2, p.z + .08), [.06, .2, .09], 0); }
    for (let d = .2, k = 0; d < L; d += .33, k++){ const p = curve.getPointAt(d / L); bulb(V(p.x + (R() - .5) * .2, p.y + (k % 2 ? .16 : -.16), p.z + .36), BULB_WARM); }
    for (let d = .7; d < L; d += 1.3){ const p = curve.getPointAt(d / L); ball(BAUBLE, .17, p.x, p.y - .3, p.z + .3, 0, [1, 1, 1], 5); }
    bow(xm, WY1 + .05, zg + .4, .9);
    for (const x of [x0 - .15, x1 + .15]) bow(x, WY1 + .05, zg + .4, .6);
    for (const x of [x0 - .2, x1 + .2]) for (let y = WY1 - 2.5; y > WY0; y -= .55) bulb(V(x, y, ZF + .45), BULB_WARM);
  });

  // ---------------------------------------------------------------- the toys
  function bow(x, y, z, s){
    const red = [.66, .05, .05];
    for (const sx of [-1, 1]){
      P(new THREE.TorusGeometry(.18 * s, .07 * s, 4, 8).scale(1.3, .8, .6).translate(x + sx * .24 * s, y + .05 * s, z), red, 0);
      P(new THREE.BoxGeometry(.13 * s, .6 * s, .04).rotateZ(sx * .3).translate(x + sx * .13 * s, y - .33 * s, z), red, 0);
    }
    ball(red, .1 * s, x, y, z + .03, 0, [1, 1, 1], 5);
  }
  function present(x, y, z, w, h, d, c, rib, ry = 0, glow = .8){
    const m4 = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y + h / 2, z);
    P(new THREE.BoxGeometry(w, h, d), c, glow, m4);
    P(new THREE.BoxGeometry(w + .02, h + .02, Math.min(.12, w * .2)), rib, glow, m4);
    P(new THREE.BoxGeometry(Math.min(.12, w * .2), h + .02, d + .02), rib, glow, m4);
  }
  function stick(c, a, e, r, glow){
    const d = new THREE.Vector3().subVectors(e, a), L = d.length();
    const m = new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    P(new THREE.CylinderGeometry(r, r, L, 6), c, glow, m);
  }
  // the teddy bear, sat, a red bow at his neck (about 2 m tall at s 1)
  function teddy(x, yb, z, s, glow){
    const brown = [.5, .32, .15], tan = [.76, .57, .37];
    ball(brown, .62 * s, x, yb + .62 * s, z, glow, [1, 1.08, .85], 8);
    ball(tan, .38 * s, x, yb + .58 * s, z + .38 * s, glow, [1, 1.1, .5]);
    ball(brown, .46 * s, x, yb + 1.45 * s, z + .05 * s, glow, [1, 1, 1], 8);
    for (const sx of [-1, 1]){
      ball(brown, .17 * s, x + sx * .36 * s, yb + 1.82 * s, z, glow, [1, 1, .6]);
      ball(brown, .23 * s, x + sx * .66 * s, yb + .78 * s, z + .22 * s, glow, [1, 1.5, 1]);
      ball(brown, .26 * s, x + sx * .38 * s, yb + .2 * s, z + .45 * s, glow, [1, .9, 1.4]);
      ball(tan, .12 * s, x + sx * .38 * s, yb + .2 * s, z + .8 * s, glow, [1, 1, .4], 5);
    }
    ball(tan, .19 * s, x, yb + 1.36 * s, z + .44 * s, glow, [1, .8, 1]);
    ball([.04, .03, .03], .07 * s, x, yb + 1.42 * s, z + .62 * s, glow, [1, 1, 1], 5);
    for (const sx of [-1, 1]) ball([.04, .03, .03], .045 * s, x + sx * .16 * s, yb + 1.58 * s, z + .45 * s, glow, [1, 1, 1], 5);
    const red = [.66, .05, .05];
    for (const sx of [-1, 1]) ball(red, .17 * s, x + sx * .18 * s, yb + 1.08 * s, z + .42 * s, glow, [1.3, .8, .6], 5);
    ball(red, .08 * s, x, yb + 1.08 * s, z + .48 * s, glow, [1, 1, 1], 5);
  }
  // a toy steam engine side on: black boiler, red cab and wheels, gold bands,
  // the lamp lit (about 2.6 m long at s 1)
  function train(x, yb, z, s, glow){
    const black = [.05, .05, .06], red = [.62, .06, .05], gold = [.8, .6, .18];
    const X = v => x + v * s, Y = v => yb + v * s, Z = v => z + v * s;
    box(black, X(-1.35), X(1.0), Y(.2), Y(.38), Z(-.3), Z(.3), glow);
    P(new THREE.CylinderGeometry(.34 * s, .34 * s, 1.35 * s, 10).rotateZ(PI / 2).translate(X(-.38), Y(.72), z), black, glow);
    for (const bx of [-1.02, -.6, -.1]) P(new THREE.CylinderGeometry(.36 * s, .36 * s, .07 * s, 10).rotateZ(PI / 2).translate(X(bx), Y(.72), z), gold, glow);
    cyl(black, .14 * s, .1 * s, .42 * s, X(-.85), Y(.98), z, glow);
    cyl(gold, .17 * s, .17 * s, .06 * s, X(-.85), Y(1.38), z, glow);
    ball(gold, .15 * s, X(-.3), Y(1.04), z, glow);
    box(red, X(.28), X(.98), Y(.38), Y(1.28), Z(-.38), Z(.38), glow);
    box(black, X(.2), X(1.06), Y(1.28), Y(1.36), Z(-.45), Z(.45), glow);
    box([1.4, 1.05, .5], X(.4), X(.75), Y(.85), Y(1.12), Z(.36), Z(.4), 1);
    box(red, X(-1.5), X(-1.3), Y(.05), Y(.4), Z(-.3), Z(.3), glow);
    ball([1.5, 1.2, .6], .1 * s, X(-1.08), Y(1.0), Z(.1), 1, [1, 1, 1], 5);
    for (const [wx, r] of [[-1.05, .17], [-.6, .26], [-.05, .26], [.55, .26]]) for (const sz of [-1, 1])
      P(new THREE.CylinderGeometry(r * s, r * s, .08 * s, 10).rotateX(PI / 2).translate(X(wx), Y(r), Z(sz * .34)), red, glow);
    box(gold, X(-.65), X(.6), Y(.24), Y(.3), Z(.38), Z(.41), glow);
  }
  // a dollhouse: cream walls, two floors of lit windows, a slate hip roof
  // (2 m wide, 2.3 m to the chimney at s 1)
  function dollhouse(x, yb, z, s, glow){
    const cream = [.88, .8, .62], white = [.92, .9, .85], lit = [1.4, 1.05, .5];
    const X = v => x + v * s, Y = v => yb + v * s, Z = v => z + v * s;
    box(cream, X(-1.0), X(1.0), yb, Y(1.5), Z(-.45), Z(.45), glow);
    box(white, X(-1.05), X(1.05), Y(.72), Y(.8), Z(-.48), Z(.5), glow);
    box(white, X(-1.08), X(1.08), Y(1.48), Y(1.56), Z(-.5), Z(.52), glow);
    P(new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4).scale(1.1 / Math.SQRT1_2 * s, .8 * s, .56 / Math.SQRT1_2 * s).translate(x, Y(1.96), z), [.3, .34, .45], glow);
    box(cream, X(.45), X(.65), Y(1.8), Y(2.3), Z(-.1), Z(.1), glow);
    P(new THREE.ConeGeometry(.42 * s, .5 * s, 3).rotateY(PI / 6).scale(1.2, 1, .5).translate(x, Y(1.85), Z(.5)), [.3, .34, .45], glow);
    for (const [wy, xs] of [[.25, [-.7, -.35, .35, .7]], [1.0, [-.7, -.35, 0, .35, .7]]])
      for (const wx of xs) box(lit, X(wx - .11), X(wx + .11), Y(wy), Y(wy + .34), Z(.45), Z(.48), 1);
    box([.45, .12, .08], X(-.14), X(.14), yb, Y(.5), Z(.45), Z(.49), glow);
  }
  // a rocking horse: white, a red saddle, on curved wooden rockers (about
  // 2.2 m long at s 1)
  function horse(x, yb, z, s, glow){
    const white = [.9, .88, .84], wood = [.58, .34, .13], red = [.62, .06, .05], gold = [.8, .6, .18], dark = [.25, .16, .08];
    const X = v => x + v * s, Y = v => yb + v * s, Z = v => z + v * s;
    for (const sz of [-1, 1]) P(new THREE.TorusGeometry(1.7 * s, .05 * s, 4, 12, .95).rotateZ(-PI / 2 - .475).translate(x, Y(1.75), Z(sz * .26)), wood, glow);
    for (const [lx, sz] of [[-.55, -1], [-.55, 1], [.55, -1], [.55, 1]]) stick(white, V(X(lx * 1.25), Y(.15), Z(sz * .26)), V(X(lx * .75), Y(.95), Z(sz * .16)), .06 * s, glow);
    ball(white, .5 * s, x, Y(1.1), z, glow, [1.35, .62, .55], 8);
    stick(white, V(X(-.48), Y(1.2), z), V(X(-.78), Y(1.75), z), .16 * s, glow);
    P(new THREE.SphereGeometry(.22 * s, 8, 5).scale(1.6, .8, .75).rotateZ(-.55).translate(X(-.98), Y(1.78), z), white, glow);
    for (const sz of [-1, 1]) cone(white, .05 * s, .16 * s, X(-.82), Y(1.92), Z(sz * .07), glow, 4);
    for (let i = 0; i < 4; i++) ball(dark, .08 * s, X(-.62 - i * .06), Y(1.45 + i * .14), z, glow, [1, 1, .6], 5);
    box(red, X(-.28), X(.25), Y(1.33), Y(1.43), Z(-.3), Z(.3), glow);
    box(gold, X(-.3), X(.27), Y(1.3), Y(1.34), Z(-.31), Z(.31), glow);
    box(red, X(-.05), X(.05), Y(.95), Y(1.33), Z(.27), Z(.31), glow);
    stick(dark, V(X(.66), Y(1.18), z), V(X(.9), Y(.72), z), .07 * s, glow);
  }
  // a big model sailing ship on a stand: a dark hull with a red stripe, two
  // masts of cream sails and a jib (about 4.4 m long, 4.6 m high at s 1)
  function ship(x, yb, z, s, glow){
    const hull = [.3, .14, .07], red = [.6, .06, .05], sail = [.93, .9, .8], wood = [.4, .25, .12], gold = [.8, .6, .18];
    const X = v => x + v * s, Y = v => yb + v * s;
    box(wood, X(-.9), X(.9), yb, Y(.12), z - .4 * s, z + .4 * s, glow);
    for (const sx of [-.6, .6]) box(wood, X(sx - .06), X(sx + .06), Y(.12), Y(.75), z - .06, z + .06, glow);
    const sh = new THREE.Shape();
    sh.moveTo(-2.0, 1.6); sh.lineTo(2.3, 1.6); sh.quadraticCurveTo(1.6, .7, .9, .55); sh.lineTo(-1.4, .55); sh.quadraticCurveTo(-1.9, .7, -2.0, 1.6);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: .9, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -.45).scale(s, s, s).translate(x, yb, z);
    P(hg, hull, glow);
    box(red, X(-1.95), X(2.15), Y(1.32), Y(1.46), z + .44 * s, z + .47 * s, glow);
    box(gold, X(-2.0), X(2.3), Y(1.6), Y(1.68), z - .47 * s, z + .47 * s, glow);
    for (let i = 0; i < 5; i++) box([.06, .05, .05], X(-1.2 + i * .6), X(-1.05 + i * .6), Y(1.0), Y(1.15), z + .44 * s, z + .47 * s, glow);
    for (const [mx, mh, sw] of [[-.55, 4.5, 1.6], [.75, 4.0, 1.4]]){
      cyl(wood, .06 * s, .05 * s, (mh - 1.6) * s, X(mx), Y(1.6), z, glow, 6);
      for (const [y0, y1, k] of [[2.0, 3.1, 1], [3.25, 4.0, .8]]){
        if (y1 > mh - .2) continue;
        const g = new THREE.Shape(), hw = sw / 2 * k;
        g.moveTo(-hw, 0); g.quadraticCurveTo(0, .12, hw, 0); g.lineTo(hw * .85, y1 - y0); g.lineTo(-hw * .85, y1 - y0); g.lineTo(-hw, 0);
        P(new THREE.ShapeGeometry(g, 4).scale(s, s, s).translate(X(mx), Y(y0), z + .1 * s), sail, glow);
        box(wood, X(mx - hw * .9), X(mx + hw * .9), Y(y1 - .03), Y(y1 + .03), z + .04 * s, z + .1 * s, glow);
      }
      cone(red, .1 * s, .3 * s, X(mx), Y(mh), z, glow, 4);
    }
    const jib = new THREE.Shape();
    jib.moveTo(1.0, 1.75); jib.lineTo(2.9, 1.9); jib.lineTo(1.0, 3.8); jib.lineTo(1.0, 1.75);
    P(new THREE.ShapeGeometry(jib).scale(s, s, s).translate(x, yb, z + .05), sail, glow);
    stick(wood, V(X(2.2), Y(1.6), z), V(X(3.0), Y(1.95), z), .04 * s, glow);
  }
  // a giraffe: gold with brown patches, a long neck (about 4.5 m at s 1)
  function giraffe(x, yb, z, s, glow){
    const gold = [.95, .66, .16], brown = [.36, .16, .05];
    const X = v => x + v * s, Y = v => yb + v * s, Z = v => z + v * s;
    for (const [lx, lz] of [[-.45, -.2], [-.45, .2], [.45, -.2], [.45, .2]]){
      stick(gold, V(X(lx), yb, Z(lz)), V(X(lx * .9), Y(1.75), Z(lz * .8)), .07 * s, glow);
      ball(brown, .09 * s, X(lx), Y(.06), Z(lz), glow, [1, .7, 1], 5);
    }
    ball(gold, .55 * s, X(.05), Y(1.95), z, glow, [1.35, .75, .7], 9);
    stick(gold, V(X(-.4), Y(2.1), z), V(X(-.85), Y(3.9), z), .17 * s, glow);
    P(new THREE.SphereGeometry(.2 * s, 8, 5).scale(1.7, .85, .8).rotateZ(-.25).translate(X(-1.05), Y(4.05), z), gold, glow);
    for (const sz of [-1, 1]){ stick(brown, V(X(-.88), Y(4.2), Z(sz * .07)), V(X(-.86), Y(4.45), Z(sz * .08)), .03 * s, glow); ball(brown, .05 * s, X(-.86), Y(4.47), Z(sz * .08), glow, [1, 1, 1], 5); }
    stick(brown, V(X(.7), Y(2.0), z), V(X(.85), Y(1.3), z), .03 * s, glow);
    for (const [px, py, pz] of [[-.1, 2.15, .37], [.35, 1.9, .36], [-.35, 1.85, .33], [.25, 2.25, .3], [.55, 2.05, .28], [-.55, 2.7, .12], [-.68, 3.2, .12], [-.78, 3.65, .1]])
      ball(brown, .15 * s, X(px), Y(py), Z(pz), glow, [1.2, 1, .35], 5);
    for (let i = 0; i < 6; i++) ball(brown, .06 * s, X(-.45 - i * .08), Y(2.3 + i * .3), Z(-.0), glow, [1, 1.4, .8], 5);
  }

  // a wreath: holly ring, red berries, a bow, a few coloured bulbs
  function wreath(x, y, z, r){
    P(new THREE.TorusGeometry(r, r * .3, 5, 12).translate(x, y, z + r * .3), GREEN, 0);
    for (let k = 0; k < 6; k++){ const a = k * PI / 3 + .4; ball(BAUBLE, r * .1, x + r * Math.cos(a), y + r * Math.sin(a), z + r * .55, 0, [1, 1, 1], 5); }
    bow(x, y - r, z + r * .5, r * 1.4);
    for (let k = 0; k < 8; k++){ const a = k * PI / 4; bulb(V(x + r * 1.08 * Math.cos(a), y + r * 1.08 * Math.sin(a), z + r * .62), BULB_COLS[k % 4]); }
  }

  // ---------------------------------------------------------------- the doors
  // brass and glass under a transom, the shop's light behind them: a pair in
  // the middle, a leaf either side with a wreath on it
  const DH = 3.3;
  b.put(M.toyGlass, new THREE.PlaneGeometry(AX1 - AX0, BASE).translate(XC, BASE / 2, ZG - .04));
  for (const x of [AX0, XC - 1.5, XC, XC + 1.5, AX1]) b.box(M.toyBrass, x - .09, x + .09, 0, BASE, ZG - .06, ZG + .06);
  for (const y of [0, DH, BASE - .22]) b.box(M.toyBrass, AX0, AX1, y, y + .2, ZG - .06, ZG + .1);
  for (const x of [XC - .25, XC + .25]) b.box(M.toyBrass, x - .03, x + .03, 1.0, 1.7, ZG + .05, ZG + .12);
  b.box(M.toyBrass, AX0 - .2, AX1 + .2, DH + .2, DH + .32, ZG - .06, ZG + .45);   // a little canopy
  wreath(XC - 2.25, 2.0, ZG + .06, .48);
  wreath(XC + 2.25, 2.0, ZG + .06, .48);
  // the display window over them: glazing bars following the arch
  for (const x of [XC - 1.5, XC + 1.5]) b.box(M.toyBrass, x - .05, x + .05, BASE, ASP + Math.sqrt(AR * AR - 1.5 * 1.5) - .05, ZG - .03, ZG + .04);
  for (let i = 0; i < 10; i++){
    const a0 = PI * i / 10, a1 = PI * (i + 1) / 10, r = AR - .06;
    b.rod(M.toyBrass, V(XC + r * Math.cos(a0), ASP + r * Math.sin(a0), ZG), V(XC + r * Math.cos(a1), ASP + r * Math.sin(a1), ZG), .06, .06, 4);
  }

  // ---------------------------------------------------------------- the arch's display
  // Santa and the bear among presents on a snowy base, a cream backdrop
  {
    const zb2 = ZG - 2.5, cream = [.86, .76, .56], snow = [.92, .93, .96];
    box(cream, AX0, AX1, BASE - .2, ASP + AR, zb2 - .05, zb2, 1);
    box(snow, AX0, AX1, BASE - .15, BASE + .4, zb2, ZG - .06, .9);
    for (let i = 0; i < 9; i++) ball(snow, .3 + R() * .12, AX0 + .3 + i * (AX1 - AX0 - .6) / 8, BASE + .4, ZG - .35 - R() * .3, .9, [1.25, .55, .9], 5);
    for (let i = 0; i < 12; i++) bulb(V(AX0 + .3 + i * (AX1 - AX0 - .6) / 11, BASE + .5 + R() * .2, ZG - .2), i % 3 ? BULB_WARM : BULB_COLS[0]);
    const y0 = BASE + .4;
    // Santa
    {
      const x = XC - .85, z = ZG - 1.75, s = 1.0, red = [.62, .05, .04], white = [.92, .9, .86], g2 = .85;
      cyl(red, .72 * s, .5 * s, 1.25 * s, x, y0, z, g2);
      cyl(white, .76 * s, .74 * s, .16 * s, x, y0, z, g2);
      cyl([.05, .04, .04], .6 * s, .58 * s, .14 * s, x, y0 + .55 * s, z, g2);
      for (const sx of [-1, 1]){
        P(new THREE.CylinderGeometry(.16 * s, .2 * s, .95 * s, 8).rotateZ(sx * .5).translate(x + sx * .62 * s, y0 + .85 * s, z + .1), red, g2);
        ball(white, .16 * s, x + sx * .86 * s, y0 + .45 * s, z + .15, g2);
      }
      ball([.88, .62, .52], .36 * s, x, y0 + 1.62 * s, z, g2);
      ball(white, .4 * s, x, y0 + 1.3 * s, z + .2 * s, g2, [1, 1.05, .7]);
      cyl(white, .4 * s, .4 * s, .14 * s, x, y0 + 1.85 * s, z, g2);
      P(new THREE.ConeGeometry(.36 * s, .75 * s, 8).translate(0, .37 * s, 0).rotateZ(-.35).translate(x, y0 + 1.97 * s, z), red, g2);
      ball(white, .13 * s, x + .3 * s, y0 + 2.58 * s, z, g2);
    }
    teddy(XC + .7, y0, ZG - .95, .85, .8);
    present(XC + 2.15, y0, ZG - .9, .75, .7, .7, [.66, .06, .05], [.1, .4, .14], .2);
    present(XC + 2.1, y0 + .7, ZG - 1.0, .55, .45, .5, [.1, .42, .16], [.7, .08, .06], -.3);
    present(XC - 2.2, y0, ZG - .8, .65, .55, .6, [.15, .22, .62], [.8, .65, .2], -.2);
    present(XC - 1.75, y0, ZG - .5, .45, .4, .45, [.82, .66, .2], [.66, .06, .05], .5);
  }

  // ---------------------------------------------------------------- the nutcrackers
  // life-size, either side of the doors on black plinths with a gold band
  function soldier(x, yb, z, s, glow){
    const red = [.62, .05, .04], white = [.88, .86, .8], blue = [.1, .15, .45], black = [.03, .03, .035], gold = [.75, .55, .15], skin = [.86, .62, .5];
    for (const sx of [-1, 1]){
      cyl(black, .13 * s, .13 * s, .38 * s, x + sx * .15 * s, yb, z, glow);
      cyl(blue, .15 * s, .15 * s, .7 * s, x + sx * .15 * s, yb + .38 * s, z, glow);
      cyl(red, .1 * s, .1 * s, .78 * s, x + sx * .41 * s, yb + 1.08 * s, z, glow, 6);
      ball(gold, .11 * s, x + sx * .39 * s, yb + 1.86 * s, z, glow, [1.3, .6, 1], 5);
      ball(white, .09 * s, x + sx * .41 * s, yb + 1.05 * s, z, glow, [1, 1, 1], 5);
      P(new THREE.BoxGeometry(.08 * s, 1.0 * s, .04 * s).rotateZ(sx * .55).translate(x, yb + 1.55 * s, z + .32 * s), white, glow);
    }
    cyl(red, .35 * s, .31 * s, .92 * s, x, yb + 1.0 * s, z, glow);
    cyl(white, .36 * s, .36 * s, .1 * s, x, yb + 1.12 * s, z, glow);
    box(gold, x - .05 * s, x + .05 * s, yb + 1.25 * s, yb + 1.85 * s, z + .3 * s, z + .34 * s, glow);
    ball(skin, .23 * s, x, yb + 2.12 * s, z, glow);
    box(white, x - .14 * s, x + .14 * s, yb + 2.0 * s, yb + 2.05 * s, z + .18 * s, z + .24 * s, glow);
    ball([.75, .1, .1], .06 * s, x, yb + 2.1 * s, z + .21 * s, glow, [1, 1, 1], 5);
    cyl(black, .26 * s, .28 * s, .62 * s, x, yb + 2.24 * s, z, glow);
    box(gold, x - .16 * s, x + .16 * s, yb + 2.35 * s, yb + 2.6 * s, z + .24 * s, z + .29 * s, glow);
    ball([.9, .88, .8], .09 * s, x + .2 * s, yb + 2.86 * s, z + .08 * s, glow, [1, 2, 1], 5);
  }
  for (const sx of [-1, 1]){
    const x = XC + sx * 3.95, z = ZP + .55;
    box([.035, .035, .04], x - .5, x + .5, 0, .6, z - .5, z + .5);
    box([.7, .52, .15], x - .52, x + .52, .5, .58, z - .52, z + .52);
    soldier(x, .6, z, .9, 0);
  }

  // ---------------------------------------------------------------- the sign
  // a big arched scroll over a long flat one, cream with red edges, rolled
  // ends; no lettering. Garland round the arched one and down the bay's
  // sides, red baubles, coloured bulbs
  {
    const cream = [.88, .82, .68], red = [.55, .05, .04], gs = .35;
    const scroll = (a0, a1, r0, r1, z, cx, cy, n) => {
      P(ribbon(a0, a1, r0, r1, z, n, cx, cy), cream, gs);
      for (const [p0, p1] of [[r0, r0 + .13], [r1 - .13, r1]]) P(ribbon(a0, a1, p0, p1, z + .015, n, cx, cy), red, gs);
      // its thickness along the top edge, so it reads from above
      const pos = [];
      for (let i = 0; i < n; i++){
        const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n;
        const A = [cx + r1 * Math.cos(t0), cy + r1 * Math.sin(t0)], B = [cx + r1 * Math.cos(t1), cy + r1 * Math.sin(t1)];
        pos.push(A[0], A[1], z - .15, B[0], B[1], z, A[0], A[1], z, A[0], A[1], z - .15, B[0], B[1], z - .15, B[0], B[1], z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0){ for (let i = 0; i < pos.length; i += 9) for (let j = 0; j < 3; j++){ const t = pos[i + 3 + j]; pos[i + 3 + j] = pos[i + 6 + j]; pos[i + 6 + j] = t; } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); }
      P(g, red, gs);
      // rolled ends
      for (const a of [a0, a1]){
        const rm = (r0 + r1) / 2, x = cx + rm * Math.cos(a), y = cy + rm * Math.sin(a);
        P(new THREE.CylinderGeometry(.24, .24, r1 - r0 + .2, 8).rotateZ(a - PI / 2).translate(x, y, z + .05), cream, gs);
        for (const d of [-(r1 - r0) / 2 - .05, (r1 - r0) / 2 + .05]) P(new THREE.CylinderGeometry(.25, .25, .08, 8).translate(0, d, 0).rotateZ(a - PI / 2).translate(x, y, z + .05), red, gs);
      }
    };
    const SC = 6.5;                     // the arched scroll's centre height
    scroll(PI * .2, PI * .8, 3.85, 5.3, ZP + .5, XC, SC, 16);
    // the flat one: a shallow arc of a big circle, over the arch's head
    const FR = 16, FC = 9.0 - FR, ha = Math.asin(4.7 / FR);
    scroll(PI / 2 - ha, PI / 2 + ha, FR - .6, FR + .6, ZP + .7, XC, FC, 10);
    // the garland
    const RG = 5.7, zg = ZP + .45, pts = [V(XC - RG, 3.7, zg), V(XC - RG, SC - .8, zg)];
    for (let i = 0; i <= 20; i++){ const a = PI - PI * i / 20; pts.push(V(XC + RG * Math.cos(a), SC + RG * Math.sin(a), zg)); }
    pts.push(V(XC + RG, SC - .8, zg), V(XC + RG, 3.7, zg));
    const curve = new THREE.CatmullRomCurve3(pts);
    P(new THREE.TubeGeometry(curve, 56, .34, 5, false), GREEN, 0);
    const L = curve.getLength();
    for (let d = .2; d < L; d += .8){ const p = curve.getPointAt(d / L); P(new THREE.IcosahedronGeometry(.36, 0).scale(1, .8, .7).rotateZ(R() * PI).translate(p.x + (R() - .5) * .2, p.y + (R() - .5) * .2, p.z + .08), [.06, .2, .09], 0); }
    for (let d = .5; d < L; d += 1.0){ const p = curve.getPointAt(d / L); ball(BAUBLE, .2, p.x + (R() - .5) * .3, p.y - .2, p.z + .35, 0, [1, 1, 1], 5); }
    for (let d = .1, k = 0; d < L; d += .32, k++){ const p = curve.getPointAt(d / L); bulb(V(p.x + (R() - .5) * .4, p.y + (R() - .5) * .4, p.z + .36), BULB_COLS[k % 4]); }
    bow(XC, SC + RG + .1, zg + .4, 1.0);
    // warm bulbs round the inside of the arch
    for (let i = 0; i <= 24; i++){ const a = PI * i / 24; bulb(V(XC + (AR + .12) * Math.cos(a), ASP + (AR + .12) * Math.sin(a), ZP + .1), BULB_WARM); }
  }

  // snow lying along the cornice
  b.box(M.snow, X0 - .4, X1 + .4, COR1 + .25, COR1 + .33, ZF + .65, ZF + 1.1);

  return {
    uniforms: U,
    // open 0..1: the shop's lights (display windows, the arch, doors,
    // bulbs); alarm 0..1: the red flash in the same glass; lOn: the evening
    update({ open = 0, alarm = 0, lOn = 0 } = {}){
      const o = clamp01(open), a = clamp01(alarm), k = clamp01(lOn);
      const lit = o * (.7 + 1.3 * k);
      const mixC = (s, r) => WARM.map((v, i) => v * s + RED[i] * r);
      M.toyWin.emissive.setRGB(...mixC(lit * .9, a * 1.4));
      M.toyWin.color.setScalar(.1 + .9 * o);
      M.toyGlass.emissive.setRGB(...mixC(lit * .55, a * 1.1));
      M.toyGlass.color.setScalar(.15 + .85 * o);
      U.uPropShade.value = .18 + .82 * o;
      U.uPropLit.value.setRGB(...mixC(lit * .75, a * 1.1));
      U.uPropSpill.value.setRGB(...WARM.map(v => v * o * k * .3));
      U.uToyGlow.value.setRGB(...WARM.map(v => v * o * k * .9));
      U.uToyRed.value = a * .6;
      M.toyBulb.color.setScalar(.12 + o * (1.0 + 1.4 * k));
    },
  };
}
