// The shot plan: Light, Colour and the camera as functions of the video time.
// Everything is a pure function of the frame number, so a render can be
// split into ranges and re-run.
const DURATION = 25;

// A London Christmas (scenes/painted-row). Light (0 dawn .. 1 night) through
// keyframes [seconds, N] (the beats from scenes/painted-row/story.js T), joined by a monotone cubic.
// The day's walkers, kids, bus and cab run on the clock, so the day moves
// quicker; dusk (the Mini and the tree) and the cat get the time.
const LIGHT = [
  [0.0, 0.000],
  [0.5, 0.003],   // a beat on the blue dawn
  [2.0, 0.080],   // golden hour, the shops opening
  [3.6, 0.200],   // midday: shoppers, the snowball fight
  [5.2, 0.350],   // afternoon, the bus and the cab
  [6.4, 0.460],
  [7.4, 0.525],   // sunset: the Mini in off the street
  [8.5, 0.600],   // ... parked by the yellow house
  [9.2, 0.645],   // the owner out, round the back
  [10.3, 0.690],  // unties the tree, lifts it
  [11.8, 0.750],  // carries it round the nose and up the steps
  [12.6, 0.775],  // in, door shut
  [13.6, 0.820],  // the tree goes up lit in the window
  [14.4, 0.860],  // the cat sets off
  [15.8, 0.935],  // ... round to the Mini
  [16.3, 0.952],  // ... jumps onto the roof
  [17.2, 0.985],  // ... curls up asleep
  [17.7, 1.000],  // night: hold
];

// Colour (1 full colour .. 0 one-bit), then the URL on the 1-bit night
const COLOUR = [[0, 1], [18.9, 1], [19.6, 0], [DURATION, 0]];
const UI = s => s < 19.5 ? 1 : s > 20.2 ? 0 : 1 - (s - 19.5) / .7;

function monotone(keys){
  const n = keys.length, x = keys.map(k => k[0]), y = keys.map(k => k[1]);
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = 0; m[n - 1] = 0; // start and end at rest
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++){
    if (d[i] === 0){ m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9){ const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return t => {
    if (t <= x[0]) return y[0];
    if (t >= x[n - 1]) return y[n - 1];
    let i = 0; while (t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], s = (t - x[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
const light = monotone(LIGHT), colour = monotone(COLOUR);

const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// the camera: the page's own front-on phone camera, held still (Matthew, 1 Dec
// 2026: "prefer the front facing camera only for this scene"). SWING=1 tries the
// other cut: a three-quarter view from the front left (Home Alone's side of the
// street; its 30° height shows the back of this set, so 9° up), held a beat,
// then swung round to front-on (CAMS.P blended with R at 9:16, as setCamera
// does) by 5 s, moved in angles round the target so it arcs.
const D = Math.PI / 180;
const FROM = { ta: [-1, 6.8, 0], az: -28 * D, el: 9 * D, L: 58, f: 1.5 };
const k191 = .191; // sst(.47, .8, 9/16): how far 9:16 leans from P to R
const P = { ro: [0, 12, 58], ta: [0, 8.6, 0], f: 1.6 }, R = { ro: [0, 11, 58], ta: [0, 6.6, 0], f: 2.0 };
const lerp = (a, b, k) => a + (b - a) * k;
const dro = P.ro.map((v, i) => lerp(v, R.ro[i], k191)), dta = P.ta.map((v, i) => lerp(v, R.ta[i], k191));
const drv = dro.map((v, i) => v - dta[i]), dL = Math.hypot(...drv);
const TO = { ta: dta, az: Math.atan2(drv[0], drv[2]), el: Math.asin(drv[1] / dL), L: dL, f: lerp(P.f, R.f, k191) };
const MOVE = [1.0, 5.0];
const SWING = !!process.env.SWING;
function camAt(N, sec = 0){
  if (!SWING) return null;
  const k = ease((sec - MOVE[0]) / (MOVE[1] - MOVE[0]));
  if (k >= 1) return null; // the page's own default camera, held still
  const ta = FROM.ta.map((v, i) => lerp(v, TO.ta[i], k));
  const az = lerp(FROM.az, TO.az, k), el = lerp(FROM.el, TO.el, k), L = lerp(FROM.L, TO.L, k);
  return { ta, ro: [ta[0] + L * Math.cos(el) * Math.sin(az), ta[1] + L * Math.sin(el), ta[2] + L * Math.cos(el) * Math.cos(az)], f: lerp(FROM.f, TO.f, k) };
}

function at(frame, fps){
  const sec = frame / fps;
  const N = light(sec);
  return { light: N, colour: Math.max(0, Math.min(1, colour(sec))), t: 10 + sec, cam: camAt(N, sec), sec };
}

// how fast a value is moving at sec (per second), for the touch dots
const speed = (f, sec) => Math.abs(f(sec + 1 / 60) - f(sec - 1 / 60)) * 30;

module.exports = { UI, speed, DURATION, LIGHT, COLOUR, FROM, at, camAt, light, colour };
