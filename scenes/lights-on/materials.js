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
};

const worldPosVert = `#include <project_vertex>
  #ifdef USE_INSTANCING
    vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
  #else
    vWp = (modelMatrix * vec4(transformed, 1.)).xyz;
  #endif`;

// one onBeforeCompile per material, built from the parts it asks for
export function patch(m, { warm = true, roof = false, town = false } = {}){
  if (m.onBeforeCompile && m.userData.patched) return m;
  m.userData.patched = true;
  // three caches programs by the onBeforeCompile source, the same text for
  // every patch: the key keeps a roof from borrowing the brick's program
  const key = `lights-on:${warm ? 1 : 0}${roof ? 1 : 0}${town ? 1 : 0}`;
  m.customProgramCacheKey = () => key;
  if (roof) m.userData.attrs = { ...(m.userData.attrs || {}), aRoof: [1, .5] };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    let vh = 'varying vec3 vWp;\n', fh = `varying vec3 vWp;\nuniform vec3 uWallWarm, uSpill, uSnowCol, uWarm;\nuniform float uN, uT, uTownLit;\n${commonGLSL}\n`;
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
        float s = smoothstep(.36, .6, n) * .9;
        s = max(s, smoothstep(.28, .04, vRoof) * (.75 + .25 * vnoise(q * 3.)));
        s = max(s, smoothstep(.84, .98, vRoof) * .9);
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
        float on = smoothstep(h, h + .05, uTownLit * (.12 + .5 * hash(vInst * 2.3)));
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
        totalEmissiveRadiance += diffuseColor.rgb * add;
      }\n`;
    }
    s.vertexShader = vh + s.vertexShader.replace('#include <project_vertex>', vb);
    s.fragmentShader = fh + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + fb);
  };
  return m;
}

export const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), ...o });

export function createMaterials(){
  const T = {
    brick: TX.brickTexture(), slate: TX.slateTexture(), garage: TX.garageTexture(), door: TX.doorTexture(), clap: TX.clapboardTexture(),
  };
  const M = {
    brick: lam([1, 1, 1], { map: T.brick }),
    brickDk: lam([.72, .7, .7], { map: T.brick }),
    slate: lam([1, 1, 1], { map: T.slate }),
    trim: lam([.78, .78, .76]),
    stone: lam([.6, .58, .54]),
    black: lam([.012, .014, .014]),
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
  };
  for (const [k, m] of Object.entries(M)){
    m.name = k;
    if (k === 'slate') patch(m, { roof: true });
    else if (!['lantern', 'hall', 'garageIn'].includes(k)) patch(m);
  }
  M.slate.userData.attrs = { aRoof: [1, .5] };
  const G = {
    sash: glassMat(TX.glassTextures(3, 4)),
    upper: glassMat(TX.glassTextures(3, 4)),
    tri: glassMat(TX.glassTextures(2, 4, 3)),
    dormer: glassMat(TX.glassTextures(2, 3)),
    side: glassMat(TX.glassTextures(1, 4), 1.2),
    fan: glassMat(TX.fanlightTextures(), 1.2),
    small: glassMat(TX.glassTextures(2, 2)),
  };
  return { T, M, G };
}

// glass: map = white bars on dark glass, emissive mask = panes. Each window
// carries its own switch-on threshold (aTh) so rooms light at random; aParty
// (non-zero) puts guests in it after dark, aWH is its half size in metres
const partyGLSL = /* glsl */`
float sdBox2(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
// Kevin's pretend party: flat cut-out guests on strings gliding to and fro
// behind the glass, one bobbing, one a tall cardboard cutout turning round
float party(float id, vec2 w, float hw){
  float s = 1e3;
  for (int i = 0; i < 2; i++){
    float fi = float(i);
    float h = hash(id * 3.1 + fi * 7.7), h2 = hash(id * 5.3 + fi * 1.9);
    float x = (hw + .35) * sin(uT * (.2 + .3 * h) + (h - .5) * 1.2 + fi * 3.1416);
    float cut = step(.55, h2) * (1. - fi);
    float wide = mix(1., max(abs(cos(uT * .5 + h * 6.)), .12), cut);
    vec2 q = vec2((w.x - x) / wide, w.y - .02 - .1 * h - .25 * cut - .05 * sin(uT * 3. + h * 9.) * fi * step(.4, h2)) / 1.75;
    float g = length(q) - .15;
    g = min(g, sdBox2(q - vec2(0., -.2), vec2(.06, .08)));
    g = min(g, sdBox2(q - vec2(0., -.97), vec2(.17, .58)) - .11);
    vec2 a = q - vec2(.25, -.36), ab = vec2(.14, .44);
    float arm = length(a - ab * clamp(dot(a, ab) / dot(ab, ab), 0., 1.)) - .06;
    g = min(g, mix(1e3, arm, step(.5, hash(id + fi * 3.3))));
    s = min(s, g * wide * 1.75);
  }
  return 1. - smoothstep(-.01, .01, s);
}
`;
export function glassMat(tx, warmScale = 1){
  const m = new THREE.MeshLambertMaterial({ map: tx.map, emissive: 0xffffff, emissiveMap: tx.em });
  m.userData.attrs = { aTh: [1, .45], aParty: [1, 0], aWH: [2, [.5, .5]] };
  m.userData.glass = true;
  m.customProgramCacheKey = () => `lights-on:glass${warmScale}`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute float aTh, aParty;\nattribute vec2 aWH;\nvarying float vTh, vParty;\nvarying vec2 vWH;\n' +
      s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvTh = aTh; vParty = aParty; vWH = aWH;');
    s.fragmentShader = `uniform float uN, uT;\nuniform vec3 uSkyTint, uWarm;\nvarying float vTh, vParty;\nvarying vec2 vWH;\n${commonGLSL}\n${partyGLSL}\n` +
      s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec2 loc = vEmissiveMapUv * 2. - 1.;
        float on = smoothstep(vTh, vTh + .03, uN);
        vec3 em = emissiveColor.rgb * (uSkyTint + uWarm * ${warmScale.toFixed(2)} * on * (1.3 + .7 * (1. - dot(loc, loc) * .5)));
        if (vParty > .5){
          float sil = party(vParty, loc * vWH, vWH.x) * smoothstep(.76, .84, uN) * emissiveColor.r;
          em *= 1. - sil;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.01), sil);
        }
        totalEmissiveRadiance = em;
      }`);
  };
  return m;
}
