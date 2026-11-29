// Lights on: the scene's materials and the small shader patches on them.
//   warm     the lit rooms warm the brick and snow just in front of the house,
//            and the porch, windows and lamps spill onto the drive (an
//            emissive add, no extra lights), with a wet sheen on the paving
//   roof     snow on slate: soft patches, drifts along the eaves and ridges
//   glass    sash glass that lights room by room, with the party guests
//   town     the far houses' tiny windows, lit a few at a time
import * as THREE from 'three';
import * as TX from '../kit/tex.js';
import { commonGLSL } from '../kit/shaders.js';

export const SNOW = [.82, .86, .92];

// shared uniforms, set every frame by main.js
export const U = {
  uN: { value: 0 }, uT: { value: 0 },
  uSkyTint: { value: new THREE.Color() }, uWarm: { value: new THREE.Color(1, .42, .11).multiplyScalar(.85) },
  uWallWarm: { value: new THREE.Color() }, uSpill: { value: new THREE.Color() },
  uSnowCol: { value: new THREE.Color(...SNOW) }, uTownLit: { value: 0 },
  // pools of warm light on the snow under the lamps and the porch: x, z,
  // radius, strength (set by main.js from POOLS), lit with uPoolCol
  uPools: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uPoolCol: { value: new THREE.Color() },
  // a faint edge light on the cast so they read against the dark
  uRim: { value: new THREE.Color() },
  // the day's haze over the town on the hill: colour and how much
  uHaze: { value: new THREE.Color() }, uHazeAmt: { value: 0 },
};

const worldPosVert = `#include <project_vertex>
  #ifdef USE_INSTANCING
    vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
  #else
    vWp = (modelMatrix * vec4(transformed, 1.)).xyz;
  #endif`;

// one onBeforeCompile per material, built from the parts it asks for
export function patch(m, { warm = true, roof = false, town = false, rim = false, haze = false } = {}){
  if (m.onBeforeCompile && m.userData.patched) return m;
  m.userData.patched = true;
  // three caches programs by the onBeforeCompile source, the same text for
  // every patch: the key keeps a roof from borrowing the brick's program
  const key = `lights-on:${warm ? 1 : 0}${roof ? 1 : 0}${town ? 1 : 0}${rim ? 1 : 0}${haze ? 1 : 0}`;
  m.customProgramCacheKey = () => key;
  if (roof) m.userData.attrs = { ...(m.userData.attrs || {}), aRoof: [1, .5] };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    let vh = 'varying vec3 vWp;\n', fh = `varying vec3 vWp;\nuniform vec3 uWallWarm, uSpill, uSnowCol, uWarm, uPoolCol, uRim;\nuniform vec4 uPools[6];\nuniform vec3 uHaze;\nuniform float uN, uT, uTownLit, uHazeAmt;\n${commonGLSL}\n`;
    let vb = worldPosVert, fb = '';
    if (roof){
      vh += 'attribute float aRoof;\nvarying float vRoof;\n'; fh += 'varying float vRoof;\n';
      vb += '\n vRoof = aRoof;';
      fb += `{
        // snow on slate: broad soft patches broken by the slate rows showing
        // through, drifted deep along the eaves and lying on the ridge
        vec3 nw = inverseTransformDirection(normal, viewMatrix);
        vec2 q = vWp.xz;
        float n = vnoise(q * .45) * .5 + vnoise(q * 1.3 + 7.) * .3 + vnoise(vec2(q.x * 4., q.y * 4.) + 3.) * .2;
        float s = smoothstep(mix(.36, .42, smoothstep(-24., -16., vWp.z)), .62, n) * .9;
        s = max(s, smoothstep(.28, .04, vRoof) * (.75 + .25 * vnoise(q * 3.)));
        s = max(s, smoothstep(.84, .98, vRoof) * .9);
        // between the patches, snow caught in a line under the butt of each
        // course (the slate rows, kit/tex.js SLATE_ROW), broken along its
        // length; only on the near roofs, where a course is more than a dot
        float row = vWp.y / ${TX.SLATE_ROW.toFixed(5)}, fy = fract(row);
        float ln = vnoise(vec2((vWp.x + vWp.z) * 2.2, floor(row) * 1.7));
        float ledge = smoothstep(.7, .84, fy) * (1. - smoothstep(.95, 1., fy)) * smoothstep(.4, .62, ln) * smoothstep(.12, .42, n) * smoothstep(-30., -18., vWp.z);
        s = max(s, ledge * .8);
        s *= smoothstep(.25, .55, nw.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowCol, s);
      }\n`;
    }
    if (town){
      vh += 'varying float vInst;\n'; fh += 'varying float vInst;\n';
      vb += '\n #ifdef USE_INSTANCING\n vInst = float(gl_InstanceID);\n #else\n vInst = 0.;\n #endif';
      fb += `{
        // a few of each house's windows lit, more as it gets dark
        vec2 cell = floor(vEmissiveMapUv * vec2(4., 2.));
        float h = hash2(cell + vec2(vInst * 3.7, vInst * 1.3));
        // (and a few still on before dawn, off by golden hour)
        float lit = max(uTownLit, .5 * (1. - smoothstep(.01 + .022 * hash(vInst * 5.1), .016 + .022 * hash(vInst * 5.1), uN)));
        float on = smoothstep(h, h + .05, lit * (.12 + .5 * hash(vInst * 2.3)));
        totalEmissiveRadiance = emissiveColor.rgb * uWarm * 1.6 * on;
      }\n`;
    }
    if (warm){
      fb += `{
        vec3 p = vWp, nw = inverseTransformDirection(normal, viewMatrix);
        float wf = smoothstep(11., 9., abs(p.x)) * exp(-max(p.z, 0.) * .45) * step(-8.5, p.z) * step(p.y, 6.7);
        vec3 add = uWallWarm * wf * (1. - .7 * smoothstep(.5, .9, nw.y));
        if (p.y < .05){
          float sp = exp(-max(p.z - 3., 0.) * .4) * smoothstep(10.5, 9., abs(p.x)) * smoothstep(-.5, 1., p.z) * .45 + exp(-length(vec2(p.x, p.z - 3.)) * .5) * .4;
          add += uSpill * sp;
        }
        // the lamps' pools: full on the ground, fading up anything standing
        // in them (the cast, walls, the van) over the first few metres
        float pool = 0.;
        for (int i = 0; i < 6; i++){
          vec2 d = p.xz - uPools[i].xy;
          pool += exp(-dot(d, d) / (uPools[i].z * uPools[i].z)) * uPools[i].w;
        }
        add += uPoolCol * pool * mix(.5 * smoothstep(3.2, 0., p.y), 1., step(p.y, .05));
        totalEmissiveRadiance += diffuseColor.rgb * add;
      }\n`;
    }
    if (rim){
      fb += `{
        float f = 1. - max(dot(normal, normalize(vViewPosition)), 0.);
        totalEmissiveRadiance += uRim * f * f * f;
      }\n`;
    }
    s.vertexShader = vh + s.vertexShader.replace('#include <project_vertex>', vb);
    s.fragmentShader = fh + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + fb);
    // aerial perspective by day: the town goes paler, cooler and flatter
    // the further up the hill it is, so the house leads
    if (haze) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `{
        float hz = (smoothstep(-13., -24., vWp.z) * .34 + smoothstep(-22., -95., vWp.z) * .4) * uHazeAmt;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, hz);
      }
      #include <fog_fragment>`);
  };
  return m;
}

export const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

export function createMaterials(){
  const T = {
    brick: TX.brickTexture(), slate: TX.slateTexture(), garage: TX.garageTexture(), door: TX.doorTexture(), clap: TX.clapboardTexture(),
    soldier: TX.soldierTexture(), shutter: TX.shutterTexture(),
  };
  const M = {
    brick: lam([1, 1, 1], { map: T.brick }),
    brickDk: lam([.72, .7, .7], { map: T.brick }),
    slate: lam([1, 1, 1], { map: T.slate }),
    trim: lam([.78, .78, .76]),
    stone: lam([.6, .58, .54]),
    black: lam([.012, .014, .014]),
    // a soldier course over the windows, louvred shutters (box uvs, 0..1 a face)
    soldier: lam([.9, .88, .88], { map: T.soldier }),
    shutter: lam([1, 1, 1], { map: T.shutter }),
    iron: lam([.02, .02, .022]),
    door: lam([1, 1, 1], { map: T.door }),
    snow: lam(SNOW),
    terracotta: lam([.42, .15, .08]),
    garage: lam([1, 1, 1], { map: T.garage }),
    green: lam([.04, .16, .06]),
    red: lam([.5, .03, .03]),
    orange: lam([.6, .2, .02]),
    stem: lam([.12, .09, .07]),
    wood: lam([.2, .12, .07]),
    foliage: new THREE.MeshLambertMaterial({ vertexColors: true }),
    bark: new THREE.MeshLambertMaterial({ vertexColors: true }),
    // clapboard in the neighbours' colours: sage, cream, grey-blue
    clapSage: lam([.36, .44, .36], { map: T.clap }),
    clapCream: lam([.7, .64, .5], { map: T.clap }),
    clapBlue: lam([.36, .42, .52], { map: T.clap }),
    clapRed: lam([.42, .12, .09], { map: T.clap }),
    // things that glow on their own: no warm patch
    lantern: lam([.75, .72, .6], { emissive: new THREE.Color(0, 0, 0) }),
    hall: lam([.3, .2, .12], { emissive: new THREE.Color(0, 0, 0) }),
    garageIn: lam([.35, .3, .25], { emissive: new THREE.Color(0, 0, 0) }),
    // the garage's floor and the boxes in it
    concrete: lam([.3, .29, .28]),
    cardboard: lam([.42, .28, .14]),
    cardboardDk: lam([.33, .21, .1]),
    // icicles: pale ice in vertex colours, the sky in them by day and the
    // strings' glint at night (the emissive, set per frame by house.js)
    ice: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color(0, 0, 0) }),
    // the path lights' frosted caps: lit with the lamps, no warm patch
    pathGlass: lam([.8, .78, .7], { emissive: new THREE.Color(0, 0, 0) }),
  };
  for (const [k, m] of Object.entries(M)){
    m.name = k;
    if (k === 'slate') patch(m, { roof: true });
    else if (!['lantern', 'hall', 'garageIn', 'pathGlass'].includes(k)) patch(m);
  }
  M.slate.userData.attrs = { aRoof: [1, .5] };
  const G = {
    sash: glassMat(TX.glassTextures(3, 4)),
    upper: glassMat(TX.glassTextures(3, 4)),
    tri: glassMat(TX.glassTextures(2, 4, 3)),
    dormer: glassMat(TX.glassTextures(2, 3)),
    side: glassMat(TX.glassTextures(1, 4), 1.2, false),
    fan: glassMat(TX.fanlightTextures(), 1.2, false),
    small: glassMat(TX.glassTextures(2, 2)),
  };
  return { T, M, G };
}

// glass: map = white bars on dark glass, emissive mask = panes. Each window
// carries its own switch-on threshold (aTh) so rooms light at random; aParty
// (non-zero) puts guests in it after dark, aWH is its half size in metres
const partyGLSL = /* glsl */`
float sdBox2(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
// Kevin's pretend party: cut-out guests on strings gliding to and fro behind
// the drawn blinds, their shadows thrown big on the fabric (so a guest fills
// most of a window, head in the top third, like the illustrations): one
// bobbing, one a tall cardboard cutout turning round. Shapes vary by guest:
// a hat, a bun, a raised arm with a glass
float guest(vec2 q, float h, float h2, float fi){
  float g = length(q * vec2(1., .92)) - .15;
  // hair or a hat
  float hat = step(.66, h2);
  g = min(g, mix(1e3, sdBox2(q - vec2(0., .17), vec2(.13, .05)) - .02, hat));
  g = min(g, mix(1e3, sdBox2(q - vec2(0., .12), vec2(.22, .012)), hat));
  g = min(g, mix(1e3, length(q - vec2(-.05, .16)) - .08, step(.33, h2) * (1. - hat)));
  // neck, shoulders and body
  g = min(g, sdBox2(q - vec2(0., -.2), vec2(.055, .08)));
  g = min(g, sdBox2(q - vec2(0., -.62), vec2(.2, .3)) - .1);
  g = min(g, sdBox2(q - vec2(0., -1.2), vec2(.17, .4)) - .08);
  // an arm up with a glass, or both down
  float up = step(.5, hash(h * 9.1 + fi));
  g = min(g, mix(sdSeg(q, vec2(.25, -.4), vec2(.3, -.95)) - .055, min(sdSeg(q, vec2(.25, -.4), vec2(.42, -.18)) - .05, sdBox2(q - vec2(.45, -.08), vec2(.035, .07))), up));
  g = min(g, sdSeg(q, vec2(-.25, -.4), vec2(-.3, -.95)) - .055);
  return g;
}
float party(float id, vec2 w, vec2 wh){
  float s = 1e3;
  float sc = clamp(wh.y * 1.25, .7, 1.5);
  for (int i = 0; i < 2; i++){
    float fi = float(i);
    float h = hash(id * 3.1 + fi * 7.7), h2 = hash(id * 5.3 + fi * 1.9);
    float x = (wh.x + .2) * sin(uT * (.2 + .3 * h) + (h - .5) * 1.2 + fi * 3.1416);
    float cut = step(.55, h2) * (1. - fi);
    float wide = mix(1., max(abs(cos(uT * .5 + h * 6.)), .12), cut);
    float bob = .05 * sin(uT * 3. + h * 9.) * fi * step(.4, h2);
    vec2 q = vec2((w.x - x) / wide, w.y - wh.y * .42 + .06 * h - bob) / sc;
    s = min(s, guest(q, h, h2, fi) * wide * sc);
  }
  return 1. - smoothstep(-.012, .012, s);
}
`;
export function glassMat(tx, warmScale = 1, curtains = true){
  const m = new THREE.MeshLambertMaterial({ map: tx.map, emissive: 0xffffff, emissiveMap: tx.em });
  m.userData.attrs = { aTh: [1, .45], aParty: [1, 0], aWH: [2, [.5, .5]] };
  m.userData.glass = true;
  m.customProgramCacheKey = () => `lights-on:glass${warmScale}${curtains ? 'c' : ''}`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute float aTh, aParty;\nattribute vec2 aWH;\nvarying float vTh, vParty;\nvarying vec2 vWH;\n' +
      s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvTh = aTh; vParty = aParty; vWH = aWH;');
    s.fragmentShader = `uniform float uN, uT;\nuniform vec3 uSkyTint, uWarm;\nvarying float vTh, vParty;\nvarying vec2 vWH;\n${commonGLSL}\n${partyGLSL}\n` +
      s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec2 loc = vEmissiveMapUv * 2. - 1.;
        // and a few rooms still lit before dawn, off one by one by golden
        // hour (tod.js DAWN_OFF)
        float off = .012 + .02 * fract(vTh * 53.7);
        float on = max(smoothstep(vTh, vTh + .03, uN), step(fract(vTh * 31.3), .5) * (1. - smoothstep(off, off + .005, uN)));
        vec3 em = emissiveColor.rgb * (uSkyTint + uWarm * ${warmScale.toFixed(2)} * on * (1.3 + .7 * (1. - dot(loc, loc) * .5)));
        // curtains tied back at the sides of a lit room, in soft folds
        float cw = ${curtains ? '.36 - .18 * exp(-pow((loc.y + .15) * 3., 2.))' : '-1.'};
        float cur = smoothstep(1. - cw - .04, 1. - cw + .02, abs(loc.x)) * on;
        em *= mix(vec3(1.), vec3(.42, .2, .11) * (.75 + .25 * sin(abs(loc.x) * 60. - loc.y * 2.)), cur);
        if (vParty < -.5){
          // the Christmas tree in the front room (aParty -1): a dark tiered
          // fir in the middle of the window behind the curtains, a red pot,
          // coloured bulbs twinkling on their own clocks and a star on top;
          // a dark shape against the room by day, lit with the room
          vec2 w = loc * vWH;
          float y0 = -vWH.y + .2, y1 = vWH.y * .5, u = clamp((w.y - y0) / (y1 - y0), 0., 1.);
          float thw = .44 * min(vWH.x / .52, 1.) * (1. - u) * (1. - .3 * fract(u * 4.)) + .015;
          float tr = step(abs(w.x), thw) * step(y0, w.y) * step(w.y, y1);
          float pot = step(abs(w.x), .1 - .3 * (w.y - y0 + .2) * .1) * step(w.y, y0) * step(-vWH.y + .02, w.y);
          float star = smoothstep(.06, .03, length(w - vec2(0., y1 + .03)));
          vec2 g = w / .1, cell = floor(g);
          float hb = hash2(cell + 7.), hc = hash2(cell + 3.1);
          float bulb = smoothstep(.36, .16, length(fract(g) - .5)) * step(.5, hb) * tr;
          vec3 bc = hc < .25 ? vec3(1., .12, .08) : hc < .5 ? vec3(.2, 1., .3) : hc < .75 ? vec3(.3, .45, 1.) : vec3(1., .7, .25);
          float tw = .55 + .45 * sin(uT * (1.2 + 2.5 * hb) + hc * 40.);
          float keep = 1. - cur;
          em = mix(em, em * vec3(.05, .13, .07), tr * keep);
          em = mix(em, em * vec3(.45, .1, .06), pot * keep);
          em += (bc * bulb * tw * 2.4 + vec3(1., .8, .35) * star * 3.) * on * keep;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.015, .04, .025), max(tr, pot) * keep * .7);
        }
        if (vParty > .5){
          float sil = party(vParty, loc * vWH, vWH) * smoothstep(.76, .84, uN) * emissiveColor.r * (1. - cur);
          em *= 1. - .97 * sil;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.01), sil);
        }
        totalEmissiveRadiance = em;
      }`);
  };
  return m;
}
