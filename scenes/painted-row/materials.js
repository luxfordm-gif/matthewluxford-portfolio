// Painted row: the scene's materials and the small shader patches on them.
//   warm   the lit windows warm the snow on the pavement in front of the row,
//          and the lamps lay pools of light on the snow (an emissive add)
//   grime  the painted walls (patch(m, { grime: true })): damp along the
//          foot of the wall, faint rain streaks and a broad blotch, by
//          world position, so each house weathers a little differently
//   glass  sash and arched glass that lights room by room, curtains tied
//          back; shop windows (aKind 1) with shelves of stock, a lit tree
//          and a display of wrapped presents
import * as THREE from 'three';
import * as TX from '../kit/tex.js';
import { commonGLSL } from '../kit/shaders.js';

export const SNOW = [.84, .87, .93];

// shared uniforms, set every frame by main.js
export const U = {
  uN: { value: 0 }, uT: { value: 0 },
  uSkyTint: { value: new THREE.Color() }, uWarm: { value: new THREE.Color(1, .46, .14).multiplyScalar(.9) },
  uSpill: { value: new THREE.Color() },
  // lamp pools: x, z, radius, strength (main.js POOLS), lit with uPoolCol
  uPools: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uPoolCol: { value: new THREE.Color() },
  uRim: { value: new THREE.Color() },
  // the tree in the story house's window (aKind 2): 0 not there, 1 up and lit
  uTreeIn: { value: 0 },
};

const worldPosVert = `#include <project_vertex>
  vWp = (modelMatrix * vec4(transformed, 1.)).xyz;`;

export function patch(m, { rim = false, wet = false, grime = false } = {}){
  if (m.userData.patched) return m;
  m.userData.patched = true;
  const key = `painted-row:warm${rim ? 1 : 0}${wet ? 1 : 0}${grime ? 1 : 0}`;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', worldPosVert);
    s.fragmentShader = `varying vec3 vWp;\nuniform vec3 uSpill, uPoolCol, uRim;\nuniform vec4 uPools[4];\n${grime ? commonGLSL : ''}` +
      s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 p = vWp;
        ${grime ? `
        // weathering: damp darkening the foot of the wall, faint streaks
        // running down from the ledges, a broad blotch here and there
        float gn = vnoise(p.xy * vec2(.9, .6) + p.z * .2 + 11.);
        float st = vnoise(vec2(p.x * 4.2 + p.z * 2.7, p.y * .45 + 3.));
        float damp = 1. - smoothstep(.2, 1.15, p.y);
        diffuseColor.rgb *= 1. - .22 * damp - .1 * smoothstep(.62, .95, st) * smoothstep(1.2, 2.6, p.y) - .14 * (gn - .5);` : ''}
        vec3 add = vec3(0.);
        // the windows' glow on the pavement and the near edge of the road
        if (p.y < .3) add += uSpill * smoothstep(-.2, .6, p.z) * exp(-max(p.z - .4, 0.) * .42) * smoothstep(14.5, 12., abs(p.x));
        float pool = 0.;
        for (int i = 0; i < 4; i++){
          vec2 d = p.xz - uPools[i].xy;
          pool += exp(-dot(d, d) / (uPools[i].z * uPools[i].z)) * uPools[i].w;
        }
        add += uPoolCol * pool * mix(.45 * smoothstep(3.4, 0., p.y), 1., step(p.y, .3));
        totalEmissiveRadiance += diffuseColor.rgb * add;
        ${wet ? `
        // the wet road: each lamp's light drawn down the road towards the
        // camera as a long soft streak (the camera is out front at z ~58),
        // broken by the slush
        if (p.z > ${3.3} && p.z < 10.4){
          float wetness = smoothstep(.55, .25, diffuseColor.g);
          for (int i = 0; i < 2; i++){
            vec2 l = uPools[i].xy;
            float dz = p.z - l.y, cx = l.x * (1. - dz / (58. - l.y));
            float d = abs(p.x - cx);
            add = uPoolCol * 2.4 * exp(-d * d / .12) * exp(-dz * .16) * smoothstep(.3, 1.2, dz) * uPools[i].w;
            totalEmissiveRadiance += add * wetness;
          }
          totalEmissiveRadiance += uSpill * .5 * wetness * exp(-(p.z - 3.3) * .3);
        }` : ''}
        ${rim ? 'float f = 1. - max(dot(normal, normalize(vViewPosition)), 0.); totalEmissiveRadiance += uRim * f * f * f;' : ''}
      }`);
  };
  return m;
}

export const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

// painted render: a soft mottle, a stucco grain and a few patched and
// chipped spots, white for the material to tint; 2 by 2 world units. Each
// house gets its own seed (and a rougher or smoother coat)
export const RENDER = 2;
function renderTexture(seed = 23, rough = 1){
  const W = 256, c = TX.canvas(W, W), g = c.getContext('2d');
  const r = TX.rng(seed), o = seed * 3.1;
  const id = g.createImageData(W, W), d = id.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++){
    const n = TX.vnoise(x / 22 + o, y / 22) * .5 + TX.vnoise(x / 7 + o, y / 7) * .3 + r() * .2;
    // stucco: little pits and bumps, a touch of lean down the wall
    const grain = (TX.vnoise(x / 2.3 + o, y / 2.6) - .5) * .16 * rough;
    const patchy = TX.sstep(.62, .7, TX.vnoise(x / 40 + o + 5, y / 34)) * -.05;
    const v = TX.c255(.84 + .14 * n + grain + patchy), i = (y * W + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  // a few chips where the paint's come off and a hairline crack or two
  for (let k = 0; k < 5; k++){
    g.fillStyle = `rgba(0,0,0,${.05 + .05 * r()})`;
    g.beginPath(); g.ellipse(r() * W, r() * W, 2 + 5 * r(), 1.5 + 3 * r(), r() * 3, 0, 2 * Math.PI); g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,.09)'; g.lineWidth = 1;
  for (let k = 0; k < 2; k++){
    let x = r() * W, y = r() * W;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 6; j++){ x += (r() - .5) * 14; y += 6 + 8 * r(); g.lineTo(x, y); }
    g.stroke();
  }
  return TX.tex(c);
}

// louvred shutter slats, white for the material to tint: a frame, two
// panels of slats each lit along its top edge; mapped 0..1 on the face
function slatTexture(){
  const W = 64, H = 256, c = TX.canvas(W, H), g = c.getContext('2d');
  g.fillStyle = TX.rgb(.85, .85, .85); g.fillRect(0, 0, W, H);
  const panel = (y0, y1) => {
    g.fillStyle = TX.rgb(.35, .35, .35); g.fillRect(8, y0, W - 16, y1 - y0);
    for (let y = y0 + 2; y < y1 - 4; y += 8){
      g.fillStyle = TX.rgb(1, 1, 1); g.fillRect(9, y, W - 18, 3);
      g.fillStyle = TX.rgb(.7, .7, .7); g.fillRect(9, y + 3, W - 18, 3);
    }
  };
  panel(10, 122); panel(134, 246);
  return TX.tex(c, false);
}

// an awning's stripes: white and a colour, a scalloped edge drawn on the
// valance (v < .25), mapped 0..1 across the canvas
function awningTexture(col){
  const W = 256, H = 128, c = TX.canvas(W, H), g = c.getContext('2d');
  const n = 10, sw = W / n;
  for (let k = 0; k < n; k++){
    g.fillStyle = k % 2 ? TX.rgb(.88, .87, .84) : TX.rgb(...col);
    g.fillRect(k * sw, 0, sw, H);
  }
  // a fold shadow down each stripe's edge
  g.fillStyle = 'rgba(0,0,0,.12)';
  for (let k = 0; k < n; k++) g.fillRect(k * sw, 0, 2, H);
  return TX.tex(c, false);
}

// glass: map = bars on dark glass, emissive mask = panes. Each window has
// its own switch-on threshold (aTh) so rooms light at random; aKind 1 is a
// shop window with presents along the bottom; aWH its half size in metres
export function glassMat(tx, { curtains = true, warm = 1 } = {}){
  const m = new THREE.MeshLambertMaterial({ map: tx.map, emissive: 0xffffff, emissiveMap: tx.em });
  m.userData.attrs = { aTh: [1, .45], aKind: [1, 0], aWH: [2, [.5, .5]] };
  m.customProgramCacheKey = () => `painted-row:glass${curtains ? 'c' : ''}${warm}`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute float aTh, aKind;\nattribute vec2 aWH;\nvarying float vTh, vKind;\nvarying vec2 vWH;\n' +
      s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvTh = aTh; vKind = aKind; vWH = aWH;');
    s.fragmentShader = `uniform float uN, uT, uTreeIn;\nuniform vec3 uSkyTint, uWarm;\nvarying float vTh, vKind;\nvarying vec2 vWH;\n${commonGLSL}\n` +
      s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec2 loc = vEmissiveMapUv * 2. - 1.;
        float off = .012 + .02 * fract(vTh * 53.7);
        float on = max(smoothstep(vTh, vTh + .03, uN), step(fract(vTh * 31.3), .5) * (1. - smoothstep(off, off + .005, uN)));
        vec3 em = emissiveColor.rgb * (uSkyTint + uWarm * ${warm.toFixed(2)} * on * (1.3 + .7 * (1. - dot(loc, loc) * .5)));
        float cw = ${curtains ? '.34 - .16 * exp(-pow((loc.y + .15) * 3., 2.))' : '-1.'};
        float cur = smoothstep(1. - cw - .04, 1. - cw + .02, abs(loc.x)) * on * (1. - step(.5, vKind) * step(vKind, 1.5));
        em *= mix(vec3(1.), vec3(.5, .16, .12) * (.75 + .25 * sin(abs(loc.x) * 60. - loc.y * 2.)), cur);
        if (vKind < .5 && step(.4, fract(vTh * 71.3)) > .5){
          // a little lit Christmas tree on the sill of most rooms, after the
          // key art: dark by day, its bulbs on with the room
          vec2 w = loc * vWH;
          float y0 = -vWH.y + .04, y1 = y0 + vWH.y * .9, u = clamp((w.y - y0) / (y1 - y0), 0., 1.);
          float thw = .2 * (1. - u) * (1. - .3 * fract(u * 3.)) + .01;
          float tr = step(abs(w.x), thw) * step(y0, w.y) * step(w.y, y1);
          vec2 gq = w / .06, cell = floor(gq);
          float hb = hash2(cell + vTh * 9.), hc = hash2(cell + 3.1);
          float bulb = smoothstep(.36, .12, length(fract(gq) - .5)) * step(.5, hb) * tr * on;
          vec3 bc = hc < .5 ? vec3(1., .75, .35) : hc < .75 ? vec3(1., .15, .1) : vec3(.3, 1., .4);
          em = mix(em, em * vec3(.06, .14, .08), tr);
          em += bc * bulb * 2.2 * (.6 + .4 * sin(uT * (1.5 + 2. * hb) + hc * 30.));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.015, .04, .025), tr * .7);
        }
        if (vKind > 1.5 && uTreeIn > .001){
          // the tree, brought in from the Mini: a dark tiered fir standing
          // in the middle of the room behind the curtains, a red pot,
          // coloured bulbs on their own clocks and a star on top. It grows
          // up from the floor as uTreeIn goes 0 to 1 (set up, then lit)
          vec2 w = loc * vWH;
          float grow = smoothstep(0., .5, uTreeIn), lit = smoothstep(.5, 1., uTreeIn);
          float y0 = -vWH.y + .16, y1 = mix(y0, vWH.y * .62, grow), u = clamp((w.y - y0) / max(y1 - y0, .001), 0., 1.);
          float thw = .36 * (1. - u) * (1. - .3 * fract(u * 4.)) + .012;
          float tr = step(abs(w.x), thw) * step(y0, w.y) * step(w.y, y1) * step(.01, grow);
          float pot = step(abs(w.x), .09) * step(w.y, y0) * step(-vWH.y + .02, w.y);
          float star = smoothstep(.06, .03, length(w - vec2(0., y1 + .03))) * lit;
          vec2 gq = w / .09, cell = floor(gq);
          float hb = hash2(cell + 7.), hc = hash2(cell + 3.1);
          float bulb = smoothstep(.36, .16, length(fract(gq) - .5)) * step(.45, hb) * tr * lit;
          vec3 bc = hc < .25 ? vec3(1., .12, .08) : hc < .5 ? vec3(.2, 1., .3) : hc < .75 ? vec3(.3, .45, 1.) : vec3(1., .7, .25);
          float tw = .55 + .45 * sin(uT * (1.2 + 2.5 * hb) + hc * 40.);
          float keep = 1. - cur;
          em = mix(em, em * vec3(.05, .13, .07), tr * keep);
          em = mix(em, em * vec3(.45, .1, .06), pot * keep);
          em += (bc * bulb * tw * 2.6 + vec3(1., .8, .35) * star * 3.) * keep;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.015, .04, .025), max(tr, pot) * keep * .7);
        }
        if (vKind > .5 && vKind < 1.5){
          // the shop, after the key art: shelves of stock along the back on
          // the right, a lit tree on the left, and wrapped presents stacked
          // along the bottom of the window in front; dark shapes by day,
          // lit from inside at dusk
          vec2 w = (loc * .5 + .5) * vWH * 2.;
          float WW = vWH.x * 2., HH = vWH.y * 2., mask = emissiveColor.r;
          // the back wall: a warmer glow towards the top, darker low down
          em *= .75 + .35 * smoothstep(0., HH, w.y);
          float side = step(WW * .44, w.x);
          for (int k = 0; k < 3; k++){
            float sy = HH * (.34 + .21 * float(k));
            float board = side * step(sy - .035, w.y) * step(w.y, sy);
            em = mix(em, em * .25, board);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08, .05, .03), board);
            // stock standing on the board: books, jars and little boxes
            float u = w.x / .075, c = floor(u), hk = hash(c * 1.7 + float(k) * 9.1 + vTh * 13.);
            float ih = .06 + .11 * hk;
            float it = side * step(sy, w.y) * step(w.y, sy + ih) * step(.14, fract(u)) * step(.22, hash(c * 3.3 + float(k) * 5.)) * step(w.x, WW - .05);
            float hc = hash(c * 5.1 + float(k));
            vec3 ic = hc < .3 ? vec3(.6, .08, .05) : hc < .5 ? vec3(.08, .3, .14) : hc < .7 ? vec3(.7, .55, .2) : hc < .85 ? vec3(.15, .2, .55) : vec3(.8, .78, .7);
            em = mix(em, ic * mask * (.06 + on * 1.4), it);
            diffuseColor.rgb = mix(diffuseColor.rgb, ic * .4, it);
          }
          {
            // the tree, standing on the left behind the presents
            float tx = WW * .22, y0 = .05, y1 = HH * .82, u = clamp((w.y - y0) / (y1 - y0), 0., 1.);
            float thw = min(.32, WW * .2) * (1. - u) * (1. - .3 * fract(u * 4.)) + .012;
            float tr = step(abs(w.x - tx), thw) * step(y0, w.y) * step(w.y, y1);
            vec2 gq = (w - vec2(tx, 0.)) / .08, cell = floor(gq);
            float hb = hash2(cell + vTh * 7.), hc = hash2(cell + 5.3);
            float bulb = smoothstep(.36, .14, length(fract(gq) - .5)) * step(.45, hb) * tr * on;
            vec3 bc = hc < .4 ? vec3(1., .75, .35) : hc < .7 ? vec3(1., .15, .1) : vec3(.3, .9, .4);
            float star = smoothstep(.06, .03, length(w - vec2(tx, y1 + .03))) * on;
            em = mix(em, em * vec3(.05, .13, .07), tr);
            em += (bc * bulb * 2.4 * (.6 + .4 * sin(uT * (1.4 + 2. * hb) + hc * 30.)) + vec3(1., .8, .35) * star * 3.) * mask;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.015, .04, .025), tr * .7);
          }
          float cell = floor(w.x / .32);
          float h = hash(cell * 7.3 + vTh * 40.), hgt = .16 + .26 * h, x0 = cell * .32 + .03 + .05 * hash(cell * 2.1);
          float box = step(x0, w.x) * step(w.x, x0 + .22) * step(.06, w.y) * step(w.y, .06 + hgt);
          float rib = box * max(step(abs(w.x - x0 - .11), .018), step(abs(w.y - .06 - hgt * .55), .018));
          float hc = hash(cell * 3.9 + 1.7);
          vec3 bc = hc < .3 ? vec3(.7, .06, .05) : hc < .55 ? vec3(.05, .3, .12) : hc < .8 ? vec3(.12, .2, .6) : vec3(.75, .55, .1);
          vec3 lit = mix(bc * 2.2, vec3(2.2, 1.7, .6), rib);
          em = mix(em, lit * (.08 + on), box);
          diffuseColor.rgb = mix(diffuseColor.rgb, bc * .5, box);
          // a garland of little bulbs across the top of the shop window
          float gy = vWH.y * 2. - .12 - .08 * sin(w.x * 6.2832 / .64) * sign(sin(w.x * 3.1416 / .64));
          float bulb = smoothstep(.05, .02, length(vec2(fract(w.x / .16) - .5, (w.y - gy) / .16))) * on;
          em += vec3(1., .75, .4) * bulb * 3. * (.7 + .3 * sin(uT * 3. + floor(w.x / .16) * 2.));
        }
        totalEmissiveRadiance = em;
      }`);
  };
  return m;
}

// an arched window's glass: a rectangle with a round top, bars as a sash
// below and fanned glazing in the arch; the emissive mask matches
function archTextures(cols = 2, rows = 3){
  const W = 128, H = 256;
  const make = (bar, pane, out) => {
    const c = TX.canvas(W, H), g = c.getContext('2d');
    g.fillStyle = out; g.fillRect(0, 0, W, H);
    const r = W / 2;
    g.fillStyle = pane;
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, r); g.arc(r, r, r, Math.PI, 0); g.lineTo(W, H); g.closePath(); g.fill();
    g.strokeStyle = bar; g.lineWidth = 7;
    g.beginPath(); g.moveTo(3, H); g.lineTo(3, r); g.arc(r, r, r - 3, Math.PI, 0); g.lineTo(W - 3, H); g.stroke();
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, r); g.lineTo(W, r); g.stroke();
    for (let k = 1; k < cols; k++){ g.beginPath(); g.moveTo(k * W / cols, r); g.lineTo(k * W / cols, H); g.stroke(); }
    for (let k = 1; k < rows; k++){ const y = r + k * (H - r) / rows; g.lineWidth = k === Math.floor(rows / 2) ? 7 : 4; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.lineWidth = 4;
    for (let k = 1; k < 4; k++){ const a = Math.PI + k * Math.PI / 4; g.beginPath(); g.moveTo(r, r); g.lineTo(r + Math.cos(a) * r, r + Math.sin(a) * r); g.stroke(); }
    g.lineWidth = 7; g.beginPath(); g.moveTo(0, H - 3); g.lineTo(W, H - 3); g.stroke();
    return c;
  };
  return { map: TX.tex(make(TX.rgb(.82, .82, .8), TX.rgb(.025, .03, .04), TX.rgb(.82, .82, .8)), false), em: TX.tex(make('#000', '#fff', '#000'), false) };
}

// a front door's panels: four raised fields, white for the material to
// tint (the knob, letterbox and knocker are geometry, in row.js)
function doorTexture(){
  const W = 128, H = 256, c = TX.canvas(W, H), g = c.getContext('2d');
  g.fillStyle = TX.rgb(.8, .8, .8); g.fillRect(0, 0, W, H);
  const panel = (x, y, w, h) => {
    const b = 5;
    g.fillStyle = TX.rgb(1, 1, 1);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - b, y + b); g.lineTo(x + b, y + b); g.lineTo(x + b, y + h - b); g.lineTo(x, y + h); g.fill();
    g.fillStyle = TX.rgb(.5, .5, .5);
    g.beginPath(); g.moveTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x + b, y + h - b); g.lineTo(x + w - b, y + h - b); g.lineTo(x + w - b, y + b); g.lineTo(x + w, y); g.fill();
    g.fillStyle = TX.rgb(.85, .85, .85); g.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
  };
  for (const [x, y, w, h] of [[14, 16, 44, 100], [70, 16, 44, 100], [14, 140, 44, 100], [70, 140, 44, 100]]) panel(x, y, w, h);
  return TX.tex(c, false);
}

export function createMaterials(){
  const T = { render: renderTexture(), brick: TX.brickTexture(), door: doorTexture(), slats: slatTexture() };
  // the six houses, after the Reel: sky blue, pink, butter yellow, sage,
  // orange-red brick and periwinkle (linear values); each coat of render
  // its own, some rougher than others
  const paint = (c, seed, rough) => lam(c, { map: renderTexture(seed, rough) });
  const M = {
    blue: paint([.2, .38, .66], 23, 1),
    pink: paint([.78, .32, .36], 41, 1.3),
    yellow: paint([.86, .6, .22], 57, .8),
    sage: paint([.22, .38, .28], 71, 1.2),
    brickOr: lam([1.9, 1.45, 1.25], { map: T.brick }),
    lilac: paint([.3, .36, .72], 89, 1),
    trim: lam([.8, .8, .78]),
    cream: lam([.78, .72, .6]),
    snow: lam(SNOW),
    roof: lam([.72, .75, .82]),
    chimney: lam([1.5, 1.3, 1.2], { map: T.brick }),
    // the stack's top courses, blackened by the smoke (row.js gives it its
    // own world uvs, as main.js only maps the materials it knows)
    chimneyTop: lam([.55, .45, .42], { map: T.brick }),
    // icicles: pale, a little blue
    ice: lam([.7, .82, .95]),
    // a second, fresher green for the fir sprigs, and the window boxes'
    // painted planters
    fir: lam([.05, .17, .07]),
    planter: lam([.03, .07, .05]),
    shutter: lam([.05, .2, .12], { map: T.slats }),
    terracotta: lam([.5, .17, .07]),
    iron: lam([.018, .018, .02]),
    stone: lam([.5, .48, .45]),
    plinth: lam([.34, .33, .32]),
    wood: lam([.22, .13, .07]),
    green: lam([.035, .12, .05]),
    red: lam([.55, .03, .03]),
    brass: lam([.55, .38, .12]),
    // the doors: red, navy, bottle green
    doorRed: lam([.55, .05, .04], { map: T.door }),
    doorNavy: lam([.06, .12, .32], { map: T.door }),
    doorGreen: lam([.05, .2, .12], { map: T.door }),
    doorBlue: lam([.12, .28, .55], { map: T.door }),
    awnBlue: lam([1, 1, 1], { map: awningTexture([.12, .3, .7]) }),
    awnRed: lam([1, 1, 1], { map: awningTexture([.62, .04, .04]) }),
    foliage: new THREE.MeshLambertMaterial({ vertexColors: true }),
    bark: new THREE.MeshLambertMaterial({ vertexColors: true }),
    // things that glow on their own
    lantern: lam([.75, .72, .6], { emissive: new THREE.Color(0, 0, 0) }),
    // the clock tower: warm sandstone, its darker ribs and spire, and the
    // faces (lit at night, so no warm patch on them)
    towerStone: lam([.5, .42, .28]),
    towerDark: lam([.3, .26, .19]),
    clockFace: lam([.82, .8, .7], { emissive: new THREE.Color(0, 0, 0), fog: false }),
    // the story house's hall, seen through the open front door
    hall: lam([.3, .2, .12], { emissive: new THREE.Color(0, 0, 0) }),
  };
  const walls = ['blue', 'pink', 'yellow', 'sage', 'brickOr', 'lilac'];
  for (const [k, m] of Object.entries(M)){
    m.name = k;
    if (!['lantern', 'hall', 'clockFace'].includes(k)) patch(m, { grime: walls.includes(k) });
  }
  const G = {
    sash: glassMat(TX.glassTextures(2, 4)),
    arch: glassMat(archTextures()),
    shop: glassMat(TX.glassTextures(4, 3), { curtains: false, warm: 1.15 }),
    fan: glassMat(TX.fanlightTextures(), { curtains: false, warm: 1.2 }),
    door: glassMat(TX.glassTextures(1, 3), { curtains: false }),
  };
  return { T, M, G };
}
