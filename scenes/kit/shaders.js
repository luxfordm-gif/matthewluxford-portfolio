// GLSL shared by every scene: the dither post pass, the sky and the fairy
// lights. The post pass is the original Lights on shader's tone map,
// luminance dither, colour lay-back and 1-bit palette, line for line.

export const commonGLSL = /* glsl */`
float hash(float n){ return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + 1.), f.x), f.y);
}
`;

export const postVert = /* glsl */`
void main(){ gl_Position = vec4(position.xy, 0., 1.); }
`;

// uC: colour (0 = 1-bit, 1 = full), uP: 0 Bayer, 1 noise, K2: night
export const postFrag = /* glsl */`
uniform sampler2D tScene;
uniform vec2 uR;
uniform float uT, uC, uP, K2;
uniform vec3 uSnowC;
${commonGLSL}
float snowfall(vec2 fc){
  float s = 0.;
  for (int j = 0; j < 3; j++){
    float L = float(j);
    float cs = 10. + L * 8.;
    vec2 q = fc / cs;
    q.y += uT * (.5 + L * .35);
    q.x += sin(uT * .4 + q.y * .7 + L * 2.) * .35;
    vec2 id = floor(q);
    vec2 f = fract(q) - .5 - (vec2(hash2(id + L * 7.), hash2(id + L * 13.)) - .5) * .6;
    s += step(.78, hash2(id * 1.3 + L)) * step(length(f * cs), .55 + L * .45);
  }
  return clamp(s, 0., 1.);
}
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer4(vec2 a){ return bayer2(.5 * a) * .25 + bayer2(a); }
float bayer8(vec2 a){ return bayer4(.5 * a) * .25 + bayer2(a); }
float ign(vec2 a){ return fract(52.9829189 * fract(dot(floor(a), vec2(.06711056, .00583715)))); }
void main(){
  vec2 fc = gl_FragCoord.xy;
  vec3 col = texture2D(tScene, fc / uR).rgb;
  col = mix(col, uSnowC, snowfall(fc) * .9);
  col = 1. - exp(-col * 1.15);
  col = pow(col, vec3(1. / 2.2));
  float b = mix(bayer8(fc), ign(fc), uP);
  float lum = dot(col, vec3(.299, .587, .114));
  vec3 hue = clamp(col / max(lum, .02), 0., 2.6);
  lum = mix(lum, 1. - exp(-max(lum - .08, 0.) * 3.4), (1. - uC) * K2);
  float lv = 1. + floor(uC * 3. + .5);
  float q = clamp(floor(lum * lv + b) / lv, 0., 1.);
  vec3 qz = clamp(q * mix(vec3(1.), hue, uC), 0., 1.);
  vec3 ink = mix(vec3(.11, .11, .22), mix(vec3(.03), vec3(.015, .022, .075), K2), uC);
  vec3 paper = mix(vec3(.93, .91, .85), vec3(1.), uC * .7);
  gl_FragColor = vec4(mix(ink, paper, qz), 1.);
}
`;

// the soft look (data-pref-look="soft"): no dots. The scene at full
// resolution, the same tone curve, a little bloom on the lights, a warm
// grade, a vignette and a tilt-shift blur above and below the middle band so
// it reads as a model; falling snow as soft flakes sized to the screen
export const softFrag = /* glsl */`
uniform sampler2D tScene;
uniform vec2 uR;
uniform float uT, K2;
uniform vec3 uSnowC;
${commonGLSL}
float flakes(vec2 fc){
  float s = 0., k = uR.y / 420.;
  for (int j = 0; j < 3; j++){
    float L = float(j);
    float cs = (12. + L * 10.) * k;
    vec2 q = fc / cs;
    q.y += uT * (.5 + L * .35);
    q.x += sin(uT * .4 + q.y * .7 + L * 2.) * .35;
    vec2 id = floor(q);
    vec2 f = fract(q) - .5 - (vec2(hash2(id + L * 7.), hash2(id + L * 13.)) - .5) * .6;
    float r = (.06 + .05 * L);
    s += step(.8, hash2(id * 1.3 + L)) * smoothstep(r, r * .3, length(f)) * (.55 + .2 * L);
  }
  return clamp(s, 0., 1.);
}
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc / uR;
  float d = abs(uv.y - .53);
  float rad = smoothstep(.24, .5, d) * uR.y * .006;
  vec3 c = texture2D(tScene, uv).rgb, acc = c, glow = vec3(0.);
  for (int i = 0; i < 12; i++){
    float a = float(i) * 2.39996, rr = sqrt((float(i) + .5) / 12.);
    vec2 o = vec2(cos(a), sin(a)) * rr;
    acc += texture2D(tScene, uv + o * rad / uR).rgb;
    glow += max(texture2D(tScene, uv + o * uR.y * .014 / uR).rgb - .9, 0.);
  }
  c = acc / 13. + glow / 12. * .7;
  c = mix(c, uSnowC, flakes(fc) * .85);
  c = 1. - exp(-c * 1.15);
  c = pow(c, vec3(1. / 2.2));
  // warm, a touch softer in the blacks, like the Reel's paper
  c = mix(vec3(.035, .03, .04), vec3(1.), c) * mix(vec3(1.), vec3(1.04, 1., .93), 1. - K2);
  vec2 v = uv - .5;
  c *= 1. - .22 * dot(v, v) * 2.;
  gl_FragColor = vec4(c, 1.);
}
`;

// the sky, from the original skyCol(): gradient, the sun going down on the
// left, the moon and stars coming up on the right, a ragged line of woods
export const skyVert = /* glsl */`
varying vec3 vDir;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.);
  vDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_Position.z = gl_Position.w * .99999;
}
`;
export const skyFrag = /* glsl */`
varying vec3 vDir;
uniform vec2 uR, uOff;
uniform float uT, uHz, uZ, uStars;
uniform vec3 uTop, uHzc, uWoods, uSun, uSunC, uMoon;
${commonGLSL}
void main(){
  vec3 rd = normalize(vDir);
  // where this dot sits in the whole, unzoomed frame (uOff, uZ: the zoomed
  // window), so the sun and moon stay put in the sky while the camera zooms
  vec2 fc = uOff + gl_FragCoord.xy / uZ;
  float asp = uR.x / uR.y;
  vec2 uv = (fc - .5 * uR) / uR.y;
  float hz = uHz;
  vec3 c = mix(uTop, uHzc, pow(1. - clamp(rd.y * 1.8, 0., 1.), 3.));
  // the sun and moon from the time of day (tod.js: x across, height over
  // the horizon, how much): the sun comes up on the right in the morning
  // (under the horizon before dawn, only its glow showing) and goes down on
  // the left; the moon rises on the right at night
  vec2 sp = vec2(uSun.x * min(asp, 1.6), hz + uSun.y);
  float ds = length(uv - sp);
  c += uSunC * (smoothstep(.04, .035, ds) * step(hz, sp.y) + .2 * exp(-ds * 5.)) * uSun.z;
  vec2 mp = vec2(uMoon.x * min(asp, 1.6), hz + uMoon.y);
  float dm = length(uv - mp);
  c = mix(c, vec3(1.25, 1.25, 1.15), smoothstep(.035, .03, dm) * uMoon.z);
  c += vec3(.35, .45, .7) * exp(-dm * 8.) * .35 * uMoon.z;
  vec2 cell = floor(gl_FragCoord.xy);
  c += vec3(.9) * step(.9965, hash2(cell)) * uStars * smoothstep(hz + .02, hz + .2, uv.y) * (.6 + .4 * sin(uT * 2. + hash2(cell + 3.) * 40.));
  float ax = atan(rd.x, -rd.z);
  float hgt = .006 + .016 * vnoise(vec2(ax * 18., 1.)) + .012 * vnoise(vec2(ax * 70., 5.)) + .006 * vnoise(vec2(ax * 220., 9.));
  if (rd.y < hgt) c = uWoods;
  gl_FragColor = vec4(c, 1.);
}
`;

// fairy lights: one Points draw per set. Each point has an id (its twinkle
// habit), a kind and a size. Kinds:
//   0 a string bulb: on left to right (bulbOn), twinkles
//   1 a sparkle on a shrub: same, a little dimmer
//   2 a lamp or lantern halo: on with the lamps (uLOn)
//   3 always on at its own colour (vehicle lamps; the colour carries it)
//   4 a far string (the town): on with the lamps, a house at a time
//   5 a bulb round a window: as 0, only with the Window lights pref on
export const bulbVert = /* glsl */`
attribute float aId;
attribute float aKind;
attribute float aSize;
attribute vec3 aCol;
uniform float uT, uN, uScale, uLOn, uWin, uGain;
varying vec3 vCol;
varying float vSoft, vGlint;
float hash(float n){ return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
float twinkle(float id){
  float h = hash(id), h2 = hash(id * 1.37 + .5), h3 = hash(id * 2.71 + .3);
  if (h3 < .25) return .92;
  if (h3 < .55) return .68 + .32 * sin(uT * (.5 + 1.1 * h) + h2 * 40.);
  if (h3 < .86){
    float f = fract(uT * (.3 + .35 * h) + h2);
    return .75 + .15 * sin(uT * (4. + 4. * h) + h2 * 30.) + 1.5 * smoothstep(.9, .94, f) * (1. - smoothstep(.95, 1., f));
  }
  float g = fract(uT * (.1 + .12 * h) + h2);
  return .9 * (1. - smoothstep(.8, .82, g) * (1. - smoothstep(.95, .97, g)) * step(.001, uT));
}
// on at dusk left to right (.5-.7), and still on from the night at the
// very start of the day until they go off left to right at dawn (.012-.034,
// tod.js DAWN_OFF)
float bulbOn(float x){
  float u = clamp((x + 12.) / 24., 0., 1.);
  float th = .5 + .2 * u, off = .012 + .018 * u;
  return max(smoothstep(th, th + .02, uN), 1. - smoothstep(off, off + .006, uN));
}
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.);
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  float g;
  if (aKind < .5) g = bulbOn(wp.x) * twinkle(aId) * 3.5;
  else if (aKind < 1.5) g = bulbOn(wp.x) * twinkle(aId) * 2.5;
  else if (aKind < 2.5) g = uLOn * 2.2;
  else if (aKind < 3.5) g = 1.;
  else if (aKind < 4.5){
    float th = .46 + .2 * hash(floor(aId)), off = .01 + .022 * hash(floor(aId) + .5);
    g = max(smoothstep(th, th + .03, uN), 1. - smoothstep(off, off + .006, uN)) * twinkle(aId) * 2.6;
  }
  else g = bulbOn(wp.x) * twinkle(aId) * 3.5 * uWin;
  vCol = aCol * g * uGain;
  vSoft = (aKind > 1.5 && aKind < 3.5) ? 1. : 0.;
  float ps = aSize * uScale / -mv.z;
  // a few of the near bulbs (one in twelve) and every lamp glint: a little
  // four-pointed star, its sprite three times the size for the rays, the
  // rays breathing in and out on their own clocks
  vGlint = 0.;
  bool star = (aKind < 1.5 || aKind > 4.5) ? hash(aId * 3.71 + .2) > .917 : (aKind > 1.5 && aKind < 2.5);
  if (star && ps > 2.){
    vGlint = (.55 + .45 * sin(uT * (1.3 + 1.7 * hash(aId * 1.9)) + hash(aId) * 30.)) * (aKind > 1.5 && aKind < 2.5 ? .55 : 1.);
    ps *= 3.;
  }
  gl_PointSize = clamp(ps, 1.5, vGlint > 0. ? 96. : 48.);
  if (g < .001) gl_PointSize = 0.;
}
`;
export const bulbFrag = /* glsl */`
varying vec3 vCol;
varying float vSoft, vGlint;
void main(){
  vec2 q = gl_PointCoord - .5;
  float rays = 0.;
  if (vGlint > 0.){
    // the star's sprite is three times the bulb's: the bulb in the middle
    // third, thin rays out to the edges
    vec2 a2 = abs(q) * 2.;
    rays = (exp(-a2.y * 60.) * pow(max(1. - a2.x, 0.), 2.) + exp(-a2.x * 60.) * pow(max(1. - a2.y, 0.), 2.)) * vGlint * 1.4;
    q *= 3.;
  }
  float d = dot(q, q) * 4.;
  float a = mix(exp(-d * 5.) + .25 * exp(-d * 1.5), .35 * exp(-d * 3.5), vSoft) + rays;
  if (a < .01) discard;
  gl_FragColor = vec4(vCol * a, 1.);
}
`;
