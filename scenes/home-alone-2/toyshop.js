// Home Alone 2: the toy shop on the back street, Duncan's Toy Chest, after
// Matthew's sheets: the Architectural Reference Board for the arch, the
// doors and the display (it wins over the film's stills), the Cinematic and
// Winter Façade boards for the display windows either side of it, and the
// Lighting Mood board for day, dusk and night, open and closed.
//
// A heavy Romanesque front in rough-faced sandstone, warm brown going pink:
// big rock-faced blocks laid in tall and short courses on the shop storey,
// plainer coursed stone on the three floors over it, a cornice with
// brackets and a parapet. In the middle a stone frontispiece stands proud of
// the wall with a great round arch cut deep into it: rough voussoirs round
// the arch, carved lattice in the spandrels and a carved frieze over it,
// polished columns either side. The arch holds the Christmas window (Santa,
// a big teddy bear, a doll queen, toy soldiers and stacked presents on a
// snowy base, warm-lit in front of a cream backdrop) over the glass doors
// with a wreath on each; a cream scroll banner with a red edge sweeps across
// the top of the arch in three pieces (left blank: no lettering anywhere),
// a garland with red baubles and coloured bulbs runs round it and down its
// sides, a nutcracker soldier stands on a black plinth either side of the
// doors and a little lit tree in a pot beside each. A plain cream plaque with
// a red edge sits on the display's base (no words on it either).
// Either side of the arch two tall display windows between polished columns,
// each a lit niche of shelves behind red velvet drapes and a swag, a garland
// with a red bow and warm bulbs over it, and one big toy on a snowy floor
// with presents round it: the train, the bear, then past the arch the
// dollhouse and the rocking horse.
//
// Coordinates as block.js: three x = map x, z = -map y, metres, y up. The
// front wall is map y 96.5 (z -96.5), x -132 to -100, back to map y 124;
// the frontispiece stands out to z -95.7. The arch is centred on the shop's
// door, x -116; the doors and the window over them share one glass line at
// z -96.42, where the brick lands and the burglars' torches pass (map x
// -115.5 +- 2.6, 2.4 m up).
//
// update({ open, alarm, lOn }): open 0..1 lights the window display, the
// shop windows, the doors' glass and the bulbs (and warms the stone round
// them, more as the evening comes on); alarm 0..1 floods the same glass red
// and reddens the stone; lOn is the kit's lamps-on. The upper floors' windows
// use block.js's lots (M.lit[0..3], M.win), which main.js already drives.
import * as THREE from 'three';
import * as TX from '../kit/tex.js';
import { commonGLSL } from '../kit/shaders.js';
import { mat4 } from '../kit/geo.js';

const PI = Math.PI;
const WARM = [1, .7, .38], RED = [1.25, .07, .05];
const SNOW = [.84, .87, .93];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });
const clamp01 = x => Math.max(0, Math.min(1, x || 0));

// ---------------------------------------------------------------- the plan
export const TOY = {
  X0: -132, X1: -100, XC: -116, ZF: -96.5, ZB: -124,
  ZG: -96.42,              // the glass line: doors and the window over them
  ZP: -95.7,               // the frontispiece's face
};
const { X0, X1, XC, ZF, ZB, ZG, ZP } = TOY;
const FX0 = -122.4, FX1 = -109.6;      // the frontispiece
const AR = 3.5, ASP = 4.6;             // the arch: radius, springing (top 8.1)
const RO = 4.65;                       // the voussoirs' outer radius
const AX0 = XC - AR, AX1 = XC + AR;
const ZN = -99.5;                      // back of the window's niche
const BASE = 2.95;                     // the display's floor, over the doors
const GS = 11.6;                       // the shop storey's top (cornice to 12.3)
const HT = 22;                         // the wall's top (cornice, parapet over)
// the display windows, two each side of the arch, a column between each pair
const WINS = [[-131.4, -127.7], [-126.7, -123.0], [-109.0, -105.3], [-104.3, -100.6]];
const COLS = [-127.2, -104.8];
const KINDS = ['train', 'bear', 'dollhouse', 'horse'];
const WY0 = .9, WY1 = 6.9;

// ---------------------------------------------------------------- materials
// shared uniforms: the warm light out of the glass (by open and evening) and
// the alarm's red, on the stone round the openings; the display's light on
// the props inside it (and a little spill on the garland and banner)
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
const glowGLSL = `
  {
    vec3 d0 = (vWp - vec3(${XC.toFixed(1)}, 4.2, -95.4)) / vec3(6.8, 6., 3.5);
    float bx = smoothstep(${f1(X0 - .5)}, ${f1(X0 + 1)}, vWp.x) * (1. - smoothstep(${f1(FX0 - .6)}, ${f1(FX0 + .3)}, vWp.x))
      + smoothstep(${f1(FX1 - .3)}, ${f1(FX1 + .6)}, vWp.x) * (1. - smoothstep(${f1(X1 - 1)}, ${f1(X1 + .5)}, vWp.x));
    float by = (vWp.y - 3.9) / 4.4, bz = (vWp.z + 96.2) / 2.5;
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
// rough-faced sandstone: on the shop storey big rock-faced blocks in a tall
// course and a short one by turns, each block its own length and tone
// (brown to pink), pillowed at its edges and pitted over its face; over it,
// plainer coursed stone. Joints and pitting fade out where they'd be under a
// few pixels
const stoneGLSL = `
    bool rough = p.y < ${(GS + .7).toFixed(2)};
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
      // the rock face: pitted, a bulge lit from above, dark into the joints
      float e = min(min(fx, 1. - fx) * bw, min(fy, 1. - fy) * ch);
      float pit = vnoise(q * 3.1 + vec2(id * 1.7, row * 2.3)) * .6 + vnoise(q * 8.3) * .4;
      diffuseColor.rgb *= 1. + fade * ((pit - .5) * .42 + .08 * smoothstep(.3, .9, fy) - .1 * smoothstep(.35, 0., fy));
      diffuseColor.rgb *= mix(1., mix(.78, 1., smoothstep(0., .1, e)), fade);
    }
    diffuseColor.rgb *= 1. - joint * (rough ? .38 : .25);
    // soot low down and faint streaks
    diffuseColor.rgb *= 1. - .1 * (1. - smoothstep(0., 2.2, p.y)) - .06 * smoothstep(.6, .9, vnoise(vec2(q.x * .7, p.y * .05)));
    ${snowTop()}`;
// carved panels: a lattice of small lozenges with a boss in each, cut into
// the stone over the arch and in the frieze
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

// the display windows' back: warm wood shelves of toys in bright colours
// and strings of little lights (the drapes and the big toy are geometry).
// Linear albedo (the kit's textures are), used as both map and emissive map
function shopTexture(){
  const W = 128, H = 160, c = TX.canvas(W, H), g = c.getContext('2d'), R = TX.rng(77);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, TX.rgb(.75, .5, .26)); grd.addColorStop(1, TX.rgb(.5, .3, .15));
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  const cols = [[.75, .08, .06], [.1, .45, .15], [.12, .2, .6], [.85, .7, .15], [.8, .78, .72], [.7, .25, .45]];
  for (const y of [40, 72, 104]){
    g.fillStyle = TX.rgb(.22, .12, .06); g.fillRect(14, y, W - 28, 4);
    for (let x = 18; x < W - 22;){
      const w = 6 + R() * 10, h = 8 + R() * 16, cc = cols[Math.floor(R() * cols.length)];
      g.fillStyle = TX.rgb(...cc);
      if (R() < .35){ g.beginPath(); g.arc(x + w / 2, y - w / 2, w / 2, 0, 2 * PI); g.fill(); }
      else g.fillRect(x, y - h, w, h);
      x += w + 2 + R() * 3;
    }
  }
  // little lights strung across the back
  g.fillStyle = TX.rgb(1, .9, .6);
  for (let x = 4; x < W; x += 7) for (const y of [18, 52]) g.fillRect(x, y + 3 * Math.sin(x * .2), 2, 2);
  return TX.tex(c, false);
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
    // inside the window (vGlow) the daylight is dimmed with the shop's own
    // lights off: it only comes in through the glass
    s.fragmentShader = 'uniform vec3 uPropLit, uPropSpill;\nuniform float uPropShade;\nvarying float vGlow;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= mix(1., uPropShade, vGlow);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * mix(uPropSpill, uPropLit, vGlow) / max(mix(1., uPropShade, vGlow), .05);');
  };
  Object.assign(M, {
    toyStone: patch(lam([.45, .35, .3]), 'stone', stoneGLSL),
    toyTrim: patch(lam([.55, .43, .37]), 'trim', trimGLSL),
    toyCarve: patch(lam([.5, .39, .33]), 'carve', carveGLSL),
    // the display, the banner, the garland, the soldiers: one material,
    // coloured per vertex; aGlow 1 is inside the lit window, 0 outside it
    toyProp: prop,
    // the side windows' interior, and the glass of the doors (the shop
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
// a ribbon round the arch's centre: angles a0..a1, radii r0..r1, facing +z
function ribbon(a0, a1, r0, r1, z, n, cx = XC, cy = ASP){
  const pos = [];
  const P = (a, r) => [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
  for (let i = 0; i < n; i++){
    const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n;
    const A = P(t0, r0), B = P(t1, r0), C = P(t1, r1), D = P(t0, r1);
    // wound to face +z whichever way the angles run
    if (a1 > a0) pos.push(...A, ...D, ...C, ...A, ...C, ...B); else pos.push(...A, ...C, ...D, ...A, ...B, ...C);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function archGeo(w, h){
  const s = new THREE.Shape(), r = w / 2;
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI, false); s.lineTo(-r, 0);
  return new THREE.ShapeGeometry(s, 6);
}

const BULB_COLS = [[1.4, .12, .08], [.25, 1.1, .3], [1.3, .75, .15], [.3, .5, 1.4], [1.2, .9, .6]];
const BULB_WARM = [1.2, .88, .55];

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
  const oct = new THREE.OctahedronGeometry(.075, 0);
  const bulb = (p, c) => { const g = oct.clone().translate(p.x, p.y, p.z); fillColour(g, c); b.put(M.toyBulb, g); };
  const pick = (p = .55) => R() < p ? M.lit[Math.floor(R() * 4)] : M.win;

  // ---------------------------------------------------------------- the walls
  // the front wall: the arch cut up into it, the shop windows through it;
  // the bulk of the building behind
  const front = archOutline(X0, X1, HT);
  for (const [x0, x1] of WINS) front.holes.push(rectPath(x0, x1, WY0, WY1));
  b.put(M.toyStone, extrude(front, ZN, ZF));
  b.box(M.toyStone, X0, X1, 0, HT, ZB, ZN);
  // the frontispiece, proud of the wall, the same arch through it
  b.put(M.toyStone, extrude(archOutline(FX0, FX1, GS), ZF, ZP));
  // a heavy plinth along the foot
  for (const [x0, x1] of [[X0, FX0], [FX1, X1]]) b.box(M.toyStone, x0, x1, 0, .9, ZF - .1, ZF + .22);
  for (const [x0, x1] of [[FX0 - .15, AX0], [AX1, FX1 + .15]]) b.box(M.toyStone, x0, x1, 0, .9, ZP - .1, ZP + .18);

  // the voussoirs round the arch, standing a little proud, a big keystone
  const NV = 15;
  for (let i = 0; i < NV; i++){
    const a0 = PI * i / NV + .012, a1 = PI * (i + 1) / NV - .012, key = i === (NV - 1) / 2;
    const ro = key ? RO + .45 : RO + (i % 2 ? .12 : 0);
    const s = new THREE.Shape();
    s.moveTo(XC + AR * Math.cos(a0), ASP + AR * Math.sin(a0));
    s.absarc(XC, ASP, ro, a0, a1, false);
    s.absarc(XC, ASP, AR, a1, a0, true);
    b.put(M.toyStone, extrude(s, ZP, ZP + (key ? .26 : .14), 3));
  }
  // carved lattice in the spandrels and the frieze over the arch, framed by
  // rough stone; a moulding under the frieze
  {
    const s = new THREE.Shape(), cx0 = FX0 + .55, cx1 = FX1 - .55;
    s.moveTo(cx0, ASP); s.lineTo(XC - RO, ASP);
    s.absarc(XC, ASP, RO, PI, 0, true);
    s.lineTo(cx1, ASP); s.lineTo(cx1, GS - .25); s.lineTo(cx0, GS - .25); s.lineTo(cx0, ASP);
    b.put(M.toyCarve, new THREE.ShapeGeometry(s, 24).translate(0, 0, ZP + .03));
    b.box(M.toyTrim, cx0, cx1, 10.2, 10.42, ZP, ZP + .16);
    // the impost: a moulding where the arch springs, across each jamb
    for (const [x0, x1] of [[FX0 + .2, AX0], [AX1, FX1 - .2]]) b.box(M.toyTrim, x0, x1, ASP - .28, ASP, ZP - .02, ZP + .2);
  }
  // polished columns between each pair of display windows, a base and a
  // capital; plain rusticated piers at the corners and against the arch
  for (const x of COLS){
    const z = ZF + .45;
    b.box(M.toyStone, x - .55, x + .55, 0, 1.0, z - .55, z + .55);
    b.lathe(M.toyTrim, [[.5, 0], [.5, .15], [.43, .26], [.4, .38]], x, 1.0, z, 12);
    b.cyl(M.toyTrim, .38, .38, 8.95, x, 1.38, z, 12);
    b.lathe(M.toyTrim, [[.4, 0], [.46, .3], [.6, .65], [.64, .8]], x, 10.3, z, 12);
    b.box(M.toyTrim, x - .7, x + .7, 11.1, 11.6, z - .7, z + .7);
  }
  // the shop storey's cornice, out over the frontispiece and the columns
  b.box(M.toyTrim, X0 - .2, X1 + .2, GS, GS + .7, ZF, ZF + .5);
  b.box(M.toyTrim, FX0 - .3, FX1 + .3, GS, GS + .7, ZF + .5, ZP + .55);
  b.box(M.toyTrim, X0 - .1, X1 + .1, GS - .22, GS, ZF, ZF + .25);
  // the floors over the shop: bands, the cornice on brackets, a parapet
  for (const y of [15.6, 18.8]) b.box(M.toyTrim, X0, X1, y, y + .26, ZF, ZF + .18);
  b.box(M.toyTrim, X0 - .1, X1 + .1, 21.0, 21.25, ZF, ZF + .2);
  b.box(M.toyTrim, X0 - .5, X1 + .5, HT, HT + .9, ZB, ZF + .9);
  for (let x = X0 + .4; x < X1 - .2; x += 1.07) b.box(M.toyTrim, x - .11, x + .11, HT - .6, HT, ZF, ZF + .75);
  b.box(M.toyStone, X0 - .2, X1 + .2, HT + .9, HT + 1.8, ZB + .3, ZF + .3);
  b.box(M.toyTrim, X0 - .32, X1 + .32, HT + 1.8, HT + 2.0, ZB + .2, ZF + .42);

  // ---------------------------------------------------------------- upper windows
  // ten to a floor; the top floor's round-headed, an arcade under the
  // cornice; and a few down the right side, which shows over the terrace
  const winAt = (m4, u, y, w, h, arch) => {
    b.put(pick(), (arch ? archGeo(w, h) : new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0)).translate(u, y, .04), m4);
    b.box(M.toyBrass, u - .05, u + .05, y, y + h - (arch ? w / 2 : 0), .02, .09, m4);
    b.box(M.toyBrass, u - w / 2, u + w / 2, y + h * .62, y + h * .62 + .08, .02, .09, m4);
    b.box(M.toyTrim, u - w / 2 - .2, u + w / 2 + .2, y - .22, y, -.02, .26, m4);
    if (!arch) b.box(M.toyTrim, u - w / 2 - .15, u + w / 2 + .15, y + h, y + h + .3, -.02, .14, m4);
    else b.box(M.toyTrim, u - .2, u + .2, y + h - .1, y + h + .3, -.02, .14, m4);
  };
  const fm = mat4(0, 0, ZF, 0), rm = mat4(X1, 0, 0, PI / 2);
  for (const [y, h, arch] of [[13.0, 2.3, false], [16.25, 2.3, false], [19.3, 1.95, true]]){
    for (let i = 0; i < 10; i++) winAt(fm, X0 + 1.6 + 3.2 * i, y, 1.55, h, arch);
    if (y > 14) for (let j = 0; j < 5; j++) winAt(rm, -ZF + 3 + 3.6 * j, y, 1.4, h, arch);
  }

  // ---------------------------------------------------------------- the display windows
  // two each side of the arch: a lit niche of shelves, red velvet drapes
  // tied back and a swag inside the glass, one big toy on a snowy floor with
  // presents round it; outside, a garland over the top with a red bow, and
  // warm bulbs on it and down the sides
  WINS.forEach(([x0, x1], wi) => {
    const xm = (x0 + x1) / 2, w = x1 - x0, zb = -98.7, gl = .8;
    b.put(M.toyWin, new THREE.PlaneGeometry(w, WY1 - WY0).translate(xm, (WY0 + WY1) / 2, zb));
    const snow = [.92, .93, .96];
    box(snow, x0, x1, WY0 - .3, WY0 + .22, zb, ZF - .12, gl);
    for (let i = 0; i < 5; i++) ball(snow, .26 + R() * .1, x0 + .4 + i * (w - .8) / 4, WY0 + .22, ZF - .4 - R() * .2, gl, [1.3, .5, .9], 5);
    const red = [.48, .03, .04], gold = [.75, .55, .15], zd = ZF - .14;
    for (const sx of [-1, 1]){
      const e = sx < 0 ? x0 : x1, X = d => e - sx * d, sh = new THREE.Shape();
      sh.moveTo(X(0), WY0); sh.lineTo(X(0), WY1); sh.lineTo(X(.8), WY1);
      sh.quadraticCurveTo(X(.72), WY0 + 3.3, X(.26), WY0 + 2.15);
      sh.quadraticCurveTo(X(.42), WY0 + 1.0, X(.55), WY0); sh.lineTo(X(0), WY0);
      P(new THREE.ShapeGeometry(sh, 5).translate(0, 0, zd), red, .55);
      box(gold, X(.3) - .09, X(.3) + .09, WY0 + 2.05, WY0 + 2.25, zd, zd + .06, .55);
    }
    {
      const sh = new THREE.Shape();
      sh.moveTo(x0, WY1); sh.lineTo(x1, WY1); sh.lineTo(x1, WY1 - .5);
      sh.quadraticCurveTo(xm, WY1 - 1.25, x0, WY1 - .5); sh.lineTo(x0, WY1);
      P(new THREE.ShapeGeometry(sh, 8).translate(0, 0, zd + .02), red, .55);
      for (let i = 1; i < 10; i++){ const t = i / 10, x = x0 + w * t, y = WY1 - .5 - .75 * 2 * t * (1 - t) * 1.0; bulb(V(x, y - .04, zd + .06), BULB_WARM); }
    }
    // the toy and its presents
    const yf = WY0 + .22, zt = -97.6;
    const kind = KINDS[wi];
    if (kind === 'train'){
      train(xm + .15, yf, zt, gl);
      present(x0 + .5, yf, zt + .7, .5, .45, .5, [.66, .06, .05], [.1, .4, .14], .3, gl);
      present(x1 - .45, yf, zt + .6, .45, .5, .45, [.1, .42, .16], [.7, .08, .06], -.2, gl);
    } else if (kind === 'bear'){
      teddy(xm, yf, zt, 1.15, gl);
      present(x0 + .5, yf, zt + .5, .6, .55, .55, [.66, .06, .05], [.82, .66, .2], .2, gl);
      present(x1 - .5, yf, zt + .55, .55, .45, .5, [.15, .22, .62], [.8, .65, .2], -.3, gl);
      present(x1 - .55, yf + .45, zt + .5, .4, .35, .4, [.1, .42, .16], [.7, .08, .06], .4, gl);
    } else if (kind === 'dollhouse'){
      dollhouse(xm, yf, zt - .2, gl);
      present(x0 + .45, yf, zt + .75, .5, .45, .45, [.1, .42, .16], [.7, .08, .06], .3, gl);
      present(x1 - .5, yf, zt + .7, .55, .5, .5, [.66, .06, .05], [.82, .66, .2], -.2, gl);
    } else {
      horse(xm + .1, yf, zt, gl);
      present(x0 + .45, yf, zt + .75, .45, .4, .45, [.82, .66, .2], [.66, .06, .05], .2, gl);
      present(x1 - .45, yf, zt + .7, .5, .55, .5, [.66, .06, .05], [.1, .4, .14], -.3, gl);
    }
    // bronze frame: the sides, a transom near the top, a mullion over it
    for (const [a, c] of [[x0, x0 + .12], [x1 - .12, x1]]) b.box(M.toyBrass, a, c, WY0, WY1, ZF - .05, ZF + .06);
    for (const y of [WY0, WY1 - .12, WY1 - 1.0]) b.box(M.toyBrass, x0, x1, y, y + .1, ZF - .05, ZF + .06);
    b.box(M.toyBrass, xm - .05, xm + .05, WY1 - 1.0, WY1, ZF - .05, ZF + .06);
    // the sill, a stone lintel band over it
    b.box(M.toyTrim, x0 - .2, x1 + .2, WY0 - .25, WY0, ZF, ZF + .3);
    b.box(M.toyTrim, x0 - .25, x1 + .25, WY1, WY1 + .4, ZF, ZF + .18);
    // the garland over it, down a little way at the ends, a red bow at the
    // top, bulbs along it and down the sides of the window
    const zg = ZF + .3;
    const curve = new THREE.CatmullRomCurve3([V(x0 - .2, WY1 - 1.3, zg), V(x0 - .2, WY1 + .2, zg), V(xm, WY1 + .02, zg + .05), V(x1 + .2, WY1 + .2, zg), V(x1 + .2, WY1 - 1.3, zg)]);
    P(new THREE.TubeGeometry(curve, 30, .2, 5, false), [.05, .17, .08], 0);
    const L = curve.getLength();
    for (let d = .15, k = 0; d < L; d += .36, k++){ const p = curve.getPointAt(d / L); bulb(V(p.x, p.y + (k % 2 ? .1 : -.1), p.z + .2), k % 4 === 2 ? BULB_COLS[0] : BULB_WARM); }
    for (let d = .4; d < L; d += 1.2){ const p = curve.getPointAt(d / L); ball([.62, .04, .04], .12, p.x, p.y - .15, p.z + .18, 0, [1, 1, 1], 5); }
    bow(xm, WY1 + .05, zg + .25, .5);
    for (const x of [x0 - .14, x1 + .14]) for (let y = WY1 - 1.55; y > WY0; y -= .45) bulb(V(x, y, ZF + .16), BULB_WARM);
  });

  // a red bow: two loops, a knot and two tails
  function bow(x, y, z, s){
    const red = [.66, .05, .05];
    for (const sx of [-1, 1]){
      P(new THREE.TorusGeometry(.16 * s, .06 * s, 4, 8).scale(1.3, .8, .6).translate(x + sx * .22 * s, y + .05 * s, z), red, 0);
      P(new THREE.BoxGeometry(.12 * s, .55 * s, .04).rotateZ(sx * .3).translate(x + sx * .12 * s, y - .3 * s, z), red, 0);
    }
    ball(red, .09 * s, x, y, z + .03, 0, [1, 1, 1], 5);
  }
  // a wrapped present with a ribbon each way
  function present(x, y, z, w, h, d, c, rib, ry = 0, gl = .8){
    const m4 = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y + h / 2, z);
    P(new THREE.BoxGeometry(w, h, d), c, gl, m4);
    P(new THREE.BoxGeometry(w + .02, h + .02, .1), rib, gl, m4);
    P(new THREE.BoxGeometry(.1, h + .02, d + .02), rib, gl, m4);
  }
  // a stick between two points (for legs, necks), painted
  function stick(c, a, e, r, gl){
    const d = new THREE.Vector3().subVectors(e, a), L = d.length();
    const m = new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    P(new THREE.CylinderGeometry(r, r, L, 6), c, gl, m);
  }
  // the teddy bear, sat, a red bow at his neck
  function teddy(x, yb, z, s, gl){
    const brown = [.48, .3, .14], tan = [.75, .56, .36];
    ball(brown, .62 * s, x, yb + .62 * s, z, gl, [1, 1.08, .85]);
    ball(tan, .38 * s, x, yb + .58 * s, z + .38 * s, gl, [1, 1.1, .5]);
    ball(brown, .46 * s, x, yb + 1.45 * s, z + .05 * s, gl);
    for (const sx of [-1, 1]){
      ball(brown, .17 * s, x + sx * .36 * s, yb + 1.82 * s, z, gl, [1, 1, .6], 7);
      ball(brown, .23 * s, x + sx * .66 * s, yb + .78 * s, z + .22 * s, gl, [1, 1.5, 1], 7);
      ball(brown, .26 * s, x + sx * .38 * s, yb + .2 * s, z + .45 * s, gl, [1, .9, 1.4], 7);
    }
    ball(tan, .19 * s, x, yb + 1.36 * s, z + .44 * s, gl, [1, .8, 1], 7);
    ball([.04, .03, .03], .07 * s, x, yb + 1.42 * s, z + .62 * s, gl, [1, 1, 1], 5);
    bowP(x, yb + 1.08 * s, z + .42 * s, s, gl);
  }
  function bowP(x, y, z, s, gl){
    const red = [.66, .05, .05];
    for (const sx of [-1, 1]) ball(red, .16 * s, x + sx * .17 * s, y, z, gl, [1.3, .8, .6], 5);
    ball(red, .07 * s, x, y, z + .05 * s, gl, [1, 1, 1], 5);
  }
  // a toy steam engine side on: black boiler, red cab and wheels, a gold
  // band and dome, the lamp lit
  function train(x, yb, z, gl){
    const black = [.05, .05, .06], red = [.62, .06, .05], gold = [.8, .6, .18];
    box(black, x - 1.35, x + 1.0, yb + .2, yb + .38, z - .3, z + .3, gl);
    P(new THREE.CylinderGeometry(.34, .34, 1.35, 10).rotateZ(PI / 2).translate(x - .38, yb + .72, z), black, gl);
    for (const bx of [-1.02, -.6, -.1]) P(new THREE.CylinderGeometry(.36, .36, .07, 10).rotateZ(PI / 2).translate(x + bx, yb + .72, z), gold, gl);
    cyl(black, .14, .1, .42, x - .85, yb + .98, z, gl, 8);
    ball(gold, .15, x - .3, yb + 1.04, z, gl, [1, 1, 1], 7);
    box(red, x + .28, x + .98, yb + .38, yb + 1.28, z - .38, z + .38, gl);
    box(black, x + .2, x + 1.06, yb + 1.28, yb + 1.36, z - .45, z + .45, gl);
    box([1.4, 1.05, .5], x + .4, x + .75, yb + .85, yb + 1.12, z + .36, z + .4, 1);
    box(red, x - 1.5, x - 1.3, yb + .05, yb + .4, z - .3, z + .3, gl);
    ball([1.5, 1.2, .6], .1, x - 1.08, yb + 1.0, z, 1, [1, 1, 1], 5);
    for (const [wx, r] of [[-1.05, .17], [-.6, .26], [-.05, .26], [.55, .26]]) for (const sz of [-1, 1])
      P(new THREE.CylinderGeometry(r, r, .08, 10).rotateX(PI / 2).translate(x + wx, yb + r, z + sz * .34), red, gl);
    box(gold, x - .65, x + .6, yb + .24, yb + .3, z + .38, z + .41, gl);
  }
  // a dollhouse: cream walls, two floors of lit windows, a slate hip roof
  function dollhouse(x, yb, z, gl){
    const cream = [.88, .8, .62], white = [.92, .9, .85], lit = [1.4, 1.05, .5];
    box(cream, x - 1.0, x + 1.0, yb, yb + 1.5, z - .45, z + .45, gl);
    box(white, x - 1.05, x + 1.05, yb + .72, yb + .8, z - .48, z + .5, gl);
    box(white, x - 1.08, x + 1.08, yb + 1.48, yb + 1.56, z - .5, z + .52, gl);
    P(new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4).scale(1.1 / Math.SQRT1_2, .8, .56 / Math.SQRT1_2).translate(x, yb + 1.56 + .4, z), [.3, .34, .45], gl);
    box(cream, x + .45, x + .65, yb + 1.8, yb + 2.3, z - .1, z + .1, gl);
    for (const [wy, xs] of [[yb + .25, [-.7, -.35, .35, .7]], [yb + 1.0, [-.7, -.35, 0, .35, .7]]])
      for (const wx of xs) box(lit, x + wx - .11, x + wx + .11, wy, wy + .34, z + .45, z + .48, 1);
    box([.45, .12, .08], x - .14, x + .14, yb, yb + .5, z + .45, z + .49, gl);
  }
  // a rocking horse: white, a red saddle, on curved wooden rockers
  function horse(x, yb, z, gl){
    const white = [.9, .88, .84], wood = [.58, .34, .13], red = [.62, .06, .05], gold = [.8, .6, .18], dark = [.25, .16, .08];
    for (const sz of [-1, 1]) P(new THREE.TorusGeometry(1.7, .05, 4, 12, .95).rotateZ(-PI / 2 - .475).translate(x, yb + 1.75, z + sz * .26), wood, gl);
    for (const [lx, sz] of [[-.55, -1], [-.55, 1], [.55, -1], [.55, 1]]) stick(white, V(x + lx * 1.25, yb + .12 + .03, z + sz * .26), V(x + lx * .75, yb + .95, z + sz * .16), .06, gl);
    ball(white, .5, x, yb + 1.1, z, gl, [1.35, .62, .55]);
    stick(white, V(x - .48, yb + 1.2, z), V(x - .78, yb + 1.75, z), .16, gl);
    P(new THREE.SphereGeometry(.22, 8, 5).scale(1.6, .8, .75).rotateZ(-.55).translate(x - .98, yb + 1.78, z), white, gl);
    for (const sz of [-1, 1]) cone(white, .05, .16, x - .82, yb + 1.92, z + sz * .07, gl, 4);
    for (let i = 0; i < 4; i++) ball(dark, .08, x - .62 - i * .06, yb + 1.45 + i * .14, z, gl, [1, 1, .6], 5);
    box(red, x - .28, x + .25, yb + 1.33, yb + 1.43, z - .3, z + .3, gl);
    box(gold, x - .3, x + .27, yb + 1.3, yb + 1.34, z - .31, z + .31, gl);
    stick(dark, V(x + .66, yb + 1.18, z), V(x + .9, yb + .72, z), .07, gl);
  }

  // a wreath: holly ring, a red bow, a few coloured bulbs
  function wreath(x, y, z, r, glow = 0){
    P(new THREE.TorusGeometry(r, r * .3, 5, 14).translate(x, y, z + r * .3), [.05, .16, .07], glow);
    for (let k = 0; k < 6; k++){ const a = k * PI / 3 + .4; ball([.6, .04, .04], r * .1, x + r * Math.cos(a), y + r * Math.sin(a), z + r * .55, glow, [1, 1, 1], 6); }
    box([.65, .05, .05], x - r * .42, x + r * .42, y - r - .08, y - r + .12, z + r * .35, z + r * .6, glow);
    box([.65, .05, .05], x - r * .12, x + r * .12, y - r - .5, y - r - .05, z + r * .4, z + r * .55, glow);
    for (let k = 0; k < 8; k++){ const a = k * PI / 4; bulb(V(x + r * 1.08 * Math.cos(a), y + r * 1.08 * Math.sin(a), z + r * .62), BULB_COLS[k % 4]); }
  }

  // ---------------------------------------------------------------- the doors
  // glass leaves and side lights under a transom, the shop's light behind
  // them; a wreath on each of the side lights
  b.put(M.toyGlass, new THREE.PlaneGeometry(AX1 - AX0, BASE).translate(XC, BASE / 2, ZG - .04));
  b.box(M.toyBrass, XC - .03, XC + .03, .12, BASE - .2, ZG - .06, ZG + .1);
  for (const x of [AX0, XC - 1.75, XC, XC + 1.75, AX1]) b.box(M.toyBrass, x - .08, x + .08, 0, BASE, ZG - .06, ZG + .06);
  b.box(M.toyBrass, AX0, AX1, BASE - .2, BASE, ZG - .06, ZG + .08);
  b.box(M.toyBrass, AX0, AX1, 0, .12, ZG - .06, ZG + .08);
  for (const x of [XC - .9, XC + .9]) b.box(M.toyBrass, x - .03, x + .03, 1.0, 1.5, ZG + .05, ZG + .1);   // handles
  wreath(XC - 2.62, 1.9, ZG + .06, .44);
  wreath(XC + 2.62, 1.9, ZG + .06, .44);
  // the window over them: glazing bars at the glass line, following the arch
  for (const x of [XC - 1.75, XC + 1.75]) b.box(M.toyBrass, x - .05, x + .05, BASE, ASP + Math.sqrt(AR * AR - 1.75 * 1.75) - .05, ZG - .03, ZG + .04);
  for (let i = 0; i < 12; i++){
    const a0 = PI * i / 12, a1 = PI * (i + 1) / 12, r = AR - .06;
    b.rod(M.toyBrass, V(XC + r * Math.cos(a0), ASP + r * Math.sin(a0), ZG), V(XC + r * Math.cos(a1), ASP + r * Math.sin(a1), ZG), .06, .06, 4);
  }

  // ---------------------------------------------------------------- the window display
  // the niche: a cream backdrop, warm lit, a dark frame behind Santa; a
  // snowy base over the doors with drifts along its front
  {
    const zb = ZN + .1, cream = [.86, .76, .56];
    box(cream, AX0, AX1, BASE - .2, ASP + AR, zb - .05, zb, 1);
    for (const x of [AX0 + .02, AX1 - .02]) box(cream, x - .02, x + .02, BASE, ASP, zb, ZF - .05, .9);
    box([.24, .13, .07], XC - 2.3, XC + .5, 5.0, 7.7, zb, zb + .1, .7);
    box([.45, .3, .12], XC - 2.05, XC + .25, 5.2, 7.45, zb + .1, zb + .14, .7);
    const snow = [.92, .93, .96];
    box(snow, AX0, AX1, BASE - .15, BASE + .45, zb, ZG - .06, .9);
    for (let i = 0; i < 13; i++){
      const x = AX0 + .25 + i * (AX1 - AX0 - .5) / 12;
      ball(snow, .32 + R() * .14, x, BASE + .45, ZG - .3 - R() * .3, .9, [1.25, .55, .9], 5);
    }
    // little warm bulbs along the drifts
    for (let i = 0; i < 16; i++) bulb(V(AX0 + .3 + i * (AX1 - AX0 - .6) / 15, BASE + .55 + R() * .2, ZG - .2), i % 3 ? BULB_WARM : BULB_COLS[0]);
  }
  const y0 = BASE + .45;
  // Santa, big, a touch left of centre and at the back
  {
    const x = XC - 1.15, z = ZN + 1.0, s = 1.25, red = [.62, .05, .04], white = [.92, .9, .86], gl = .85;
    cyl([.05, .04, .04], .5 * s, .45 * s, .35 * s, x, y0, z, gl);
    cyl(red, .72 * s, .5 * s, 1.25 * s, x, y0 + .3 * s, z, gl);
    cyl(white, .76 * s, .74 * s, .16 * s, x, y0 + .28 * s, z, gl);
    cyl([.05, .04, .04], .6 * s, .58 * s, .14 * s, x, y0 + .85 * s, z, gl);
    for (const sx of [-1, 1]){
      P(new THREE.CylinderGeometry(.16 * s, .2 * s, .95 * s, 8).rotateZ(sx * .5).translate(x + sx * .62 * s, y0 + 1.15 * s, z + .1), red, gl);
      ball(white, .16 * s, x + sx * .86 * s, y0 + .75 * s, z + .15, gl, [1, 1, 1], 7);
    }
    ball([.88, .62, .52], .36 * s, x, y0 + 1.92 * s, z, gl);
    ball(white, .4 * s, x, y0 + 1.6 * s, z + .2 * s, gl, [1, 1.05, .7]);
    cyl(white, .4 * s, .4 * s, .14 * s, x, y0 + 2.15 * s, z, gl);
    P(new THREE.ConeGeometry(.36 * s, .75 * s, 10).translate(0, .37 * s, 0).rotateZ(-.35).translate(x, y0 + 2.27 * s, z), red, gl);
    ball(white, .13 * s, x + .3 * s, y0 + 2.88 * s, z, gl, [1, 1, 1], 7);
  }
  // the doll queen behind the bear, right of Santa: a white and gold gown, a crown
  {
    const x = XC + 1.05, z = ZN + 1.0, gl = .85;
    cone([.86, .82, .72], .75, 2.1, x, y0, z, gl);
    cyl([.75, .58, .2], .76, .74, .14, x, y0, z, gl);
    cyl([.7, .55, .2], .62, .3, .12, x, y0 + .9, z, gl);
    cyl([.8, .45, .5], .26, .2, .55, x, y0 + 1.45, z + .05, gl, 8);
    for (const sx of [-1, 1]) P(new THREE.CylinderGeometry(.07, .09, .75, 6).rotateZ(sx * .7).translate(x + sx * .36, y0 + 1.65, z + .12), [.88, .7, .6], gl);
    cyl([.75, .58, .2], .05, .03, 1.1, x + .62, y0 + 1.2, z + .2, gl, 5);
    ball([.95, .85, .4], .12, x + .62, y0 + 2.35, z + .2, gl, [1, 1, 1], 5);
    ball([.88, .66, .55], .24, x, y0 + 2.25, z, gl);
    ball([.72, .55, .2], .27, x, y0 + 2.34, z - .06, gl, [1, 1, .9]);
    cyl([.8, .62, .15], .17, .2, .22, x, y0 + 2.5, z, gl, 8);
  }
  // the bear, big, sat in front in the middle; presents stacked on the
  // right, a few on the left with two little soldiers
  teddy(XC - .1, y0, ZG - 1.05, 1, .8);
  present(XC + 2.35, y0, ZG - .95, 1.05, .95, .9, [.66, .06, .05], [.1, .4, .14], .2);
  present(XC + 2.4, y0 + .95, ZG - 1.0, .8, .62, .7, [.1, .42, .16], [.7, .08, .06], -.3);
  present(XC + 1.55, y0, ZG - .55, .55, .5, .5, [.15, .22, .62], [.8, .65, .2], .4);
  present(XC + 2.45, y0 + 1.57, ZG - .95, .45, .4, .45, [.82, .66, .2], [.66, .06, .05], .1);
  present(XC - 2.5, y0, ZG - .8, .75, .65, .7, [.75, .35, .5], [.9, .85, .75], -.2);
  present(XC - 1.85, y0, ZG - .5, .5, .45, .5, [.82, .66, .2], [.66, .06, .05], .5);
  soldier(XC - 2.75, y0, ZN + 1.4, .45, .8);
  soldier(XC - 2.1, y0, ZN + 1.7, .4, .8);
  // the plaque on the base, under the bear: green in a gold frame, a cream
  // scroll with a red edge across it, left blank
  box([.75, .56, .16], XC - 1.15, XC + 1.15, BASE + .05, BASE + .85, ZG - .32, ZG - .24, .9);
  box([.06, .25, .12], XC - 1.05, XC + 1.05, BASE + .12, BASE + .78, ZG - .24, ZG - .2, .9);
  box([.55, .05, .04], XC - .95, XC + .95, BASE + .3, BASE + .62, ZG - .2, ZG - .17, .9);
  box([.88, .82, .68], XC - .9, XC + .9, BASE + .34, BASE + .58, ZG - .17, ZG - .15, .9);

  // a nutcracker soldier: blue trousers, black boots, a red tunic with white
  // crossbelts, a black busby with a gold plate and a white plume
  function soldier(x, yb, z, s, gl){
    const red = [.62, .05, .04], white = [.88, .86, .8], blue = [.1, .15, .45], black = [.03, .03, .035], gold = [.75, .55, .15], skin = [.86, .62, .5];
    for (const sx of [-1, 1]){
      cyl(black, .12 * s, .12 * s, .35 * s, x + sx * .14 * s, yb, z, gl, 8);
      cyl(blue, .14 * s, .14 * s, .7 * s, x + sx * .14 * s, yb + .35 * s, z, gl, 8);
      P(new THREE.BoxGeometry(.07 * s, 1.0 * s, .04 * s).rotateZ(sx * .55).translate(x, yb + 1.55 * s, z + .31 * s), white, gl);
      cyl(red, .1 * s, .1 * s, .78 * s, x + sx * .4 * s, yb + 1.08 * s, z, gl, 7);
      ball(gold, .1 * s, x + sx * .38 * s, yb + 1.86 * s, z, gl, [1.3, .6, 1], 6);
      ball(white, .09 * s, x + sx * .4 * s, yb + 1.05 * s, z, gl, [1, 1, 1], 6);
    }
    cyl(red, .34 * s, .3 * s, .9 * s, x, yb + 1.0 * s, z, gl);
    cyl(white, .35 * s, .35 * s, .1 * s, x, yb + 1.12 * s, z, gl);
    box(gold, x - .05 * s, x + .05 * s, yb + 1.25 * s, yb + 1.85 * s, z + .29 * s, z + .33 * s, gl);
    ball(skin, .22 * s, x, yb + 2.1 * s, z, gl);
    ball([.75, .1, .1], .06 * s, x, yb + 2.08 * s, z + .2 * s, gl, [1, 1, 1], 5);
    cyl(black, .25 * s, .27 * s, .62 * s, x, yb + 2.22 * s, z, gl);
    box(gold, x - .26 * s, x + .26 * s, yb + 2.22 * s, yb + 2.3 * s, z - .2 * s, z + .27 * s, gl);
    ball([.9, .88, .8], .09 * s, x + .2 * s, yb + 2.85 * s, z + .08 * s, gl, [1, 2, 1], 6);
  }
  // the two big nutcrackers either side of the doors, on black plinths with
  // a gold band; a little lit tree in a pot outside each
  for (const sx of [-1, 1]){
    const x = XC + sx * 4.35, z = ZP + .45;
    box([.035, .035, .04], x - .45, x + .45, 0, 1.0, ZP - .05, z + .45);
    box([.7, .52, .15], x - .47, x + .47, .82, .9, ZP - .05, z + .47);
    soldier(x, 1.0, z, 1.0, 0);
    const tx = XC + sx * 5.6;
    cyl([.05, .06, .05], .26, .32, .45, tx, 0, z, 0, 8);
    cone([.05, .2, .09], .5, .9, tx, .45, z, 0, 8);
    cone([.05, .2, .09], .36, .75, tx, .95, z, 0, 8);
    ball([.8, .6, .18], .07, tx, 1.75, z, 0, [1, 1, 1], 5);
    for (let k = 0; k < 9; k++){ const f = k / 9, a = k * 2.4, r = .45 * (1 - f) + .05; bulb(V(tx + r * Math.sin(a), .55 + 1.1 * f, z + r * Math.cos(a)), BULB_WARM); }
  }

  // ---------------------------------------------------------------- the banner
  // a cream scroll with a red edge, across the top of the arch in three
  // pieces: the middle one arched over the keystone, the side ones lower and
  // further out, their ends rolled; no lettering
  {
    const cream = [.86, .8, .66], red = [.55, .05, .04];
    const piece = (a0, a1, r0, r1, z) => {
      P(ribbon(a0, a1, r0, r1, z, 10), cream, .35);
      for (const [p0, p1] of [[r0, r0 + .1], [r1 - .1, r1]]) P(ribbon(a0, a1, p0, p1, z + .015, 10), red, .35);
      // its thickness, along the top edge so it reads from above
      const gT = new THREE.BufferGeometry();
      const pos = [], NS = 10;
      for (let i = 0; i < NS; i++){
        const t0 = a0 + (a1 - a0) * i / NS, t1 = a0 + (a1 - a0) * (i + 1) / NS;
        const A = [XC + r1 * Math.cos(t0), ASP + r1 * Math.sin(t0)], B = [XC + r1 * Math.cos(t1), ASP + r1 * Math.sin(t1)];
        pos.push(A[0], A[1], z - .12, A[0], A[1], z, B[0], B[1], z, A[0], A[1], z - .12, B[0], B[1], z, B[0], B[1], z - .12);
      }
      gT.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      gT.computeVertexNormals();
      // face it outwards (up) whichever way it was wound
      const nrm = gT.attributes.normal;
      const mid = (a0 + a1) / 2;
      if (nrm.getX(0) * Math.cos(mid) + nrm.getY(0) * Math.sin(mid) < 0){
        for (let i = 0; i < pos.length; i += 9){ for (let j = 0; j < 3; j++){ const t = pos[i + 3 + j]; pos[i + 3 + j] = pos[i + 6 + j]; pos[i + 6 + j] = t; } }
        gT.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        gT.computeVertexNormals();
      }
      P(gT, red, .35);
    };
    piece(PI * .34, PI * .66, 4.8, 5.8, ZP + .42);
    piece(PI * .135, PI * .345, 4.7, 5.55, ZP + .52);
    piece(PI * .655, PI * .865, 4.7, 5.55, ZP + .52);
    // the rolled ends
    for (const a of [PI * .135, PI * .865]){
      const rm = (4.7 + 5.55) / 2, x = XC + rm * Math.cos(a), y = ASP + rm * Math.sin(a);
      const g = new THREE.CylinderGeometry(.2, .2, 1.05, 8).rotateZ(a - PI / 2).translate(x, y, ZP + .42);
      P(g, cream, .35);
      for (const d of [-.5, .5]) P(new THREE.CylinderGeometry(.21, .21, .08, 8).translate(0, d, 0).rotateZ(a - PI / 2).translate(x, y, ZP + .42), red, .35);
    }
  }

  // ---------------------------------------------------------------- the garland
  // round the arch outside the banner and down both sides of it to the
  // soldiers' heads; clumps of fir, red baubles and coloured bulbs
  {
    const RG = 6.0, zg = ZP + .38, pts = [];
    pts.push(V(XC - RG, 2.9, zg), V(XC - RG, ASP - .9, zg));
    for (let i = 0; i <= 24; i++){ const a = PI - PI * i / 24; pts.push(V(XC + RG * Math.cos(a), ASP + RG * Math.sin(a), zg)); }
    pts.push(V(XC + RG, ASP - .9, zg), V(XC + RG, 2.9, zg));
    const curve = new THREE.CatmullRomCurve3(pts);
    P(new THREE.TubeGeometry(curve, 48, .26, 5, false), [.05, .17, .08], 0);
    const L = curve.getLength(), green = [.06, .2, .09];
    for (let d = .2; d < L; d += .75){
      const p = curve.getPointAt(d / L);
      P(new THREE.IcosahedronGeometry(.3, 0).scale(1, .8, .7).rotateZ(R() * PI).translate(p.x + (R() - .5) * .2, p.y + (R() - .5) * .2, p.z + .05), green, 0);
    }
    for (let d = .5; d < L; d += 1.1){
      const p = curve.getPointAt(d / L);
      ball([.62, .04, .04], .15, p.x + (R() - .5) * .3, p.y - .18, p.z + .3, 0, [1, 1, 1], 5);
    }
    let k = 0;
    for (let d = .1; d < L; d += .3, k++){
      const p = curve.getPointAt(d / L);
      bulb(V(p.x + (R() - .5) * .35, p.y + (R() - .5) * .35, p.z + .3), BULB_COLS[k % 4]);
    }
    // and a string of warm bulbs round the inside of the arch
    for (let i = 0; i <= 30; i++){ const a = PI * i / 30; bulb(V(XC + (AR + .12) * Math.cos(a), ASP + (AR + .12) * Math.sin(a), ZP + .1), BULB_WARM); }
    for (const x of [AX0 - .12, AX1 + .12]) for (let y = 3.2; y < ASP; y += .3) bulb(V(x, y, ZP + .1), BULB_WARM);
  }

  // snow lying along the cornices and the plinth (the stone's own shader
  // whitens their tops; this is a little depth on the big ledges)
  b.box(M.snow, X0 - .2, X1 + .2, GS + .7, GS + .78, ZF + .05, ZF + .45);
  b.box(M.snow, FX0 - .2, FX1 + .2, GS + .7, GS + .78, ZF + .5, ZP + .5);

  return {
    uniforms: U,
    // open 0..1: the shop's lights (display, windows, doors, bulbs);
    // alarm 0..1: the red flash in the same glass; lOn: the evening
    update({ open = 0, alarm = 0, lOn = 0 } = {}){
      const o = clamp01(open), a = clamp01(alarm), k = clamp01(lOn);
      const lit = o * (.7 + 1.3 * k);
      const mixC = (s, r) => WARM.map((v, i) => v * s + RED[i] * r);
      M.toyWin.emissive.setRGB(...mixC(lit * .9, a * 1.4));
      M.toyWin.color.setScalar(.1 + .9 * o);
      M.toyGlass.color.setScalar(.15 + .85 * o);
      U.uPropShade.value = .18 + .82 * o;
      M.toyGlass.emissive.setRGB(...mixC(lit * .55, a * 1.1));
      U.uPropLit.value.setRGB(...mixC(lit * .75, a * 1.1));
      U.uPropSpill.value.setRGB(...WARM.map(v => v * o * k * .3));
      U.uToyGlow.value.setRGB(...WARM.map(v => v * o * k * .9));
      U.uToyRed.value = a * .6;
      M.toyBulb.color.setScalar(.12 + o * (1.0 + 1.4 * k));
    },
  };
}

function fillColour(g, c){
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++){ a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
