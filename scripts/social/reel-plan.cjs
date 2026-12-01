// The shot plan: Light, Colour and the camera as functions of the video time.
// Everything is a pure function of the frame number, so a render can be
// split into ranges and re-run.
const DURATION = 23;

// Light (0 morning .. 1 night) through keyframes [seconds, N], joined by a
// monotone cubic so the speed changes smoothly and never overshoots: dense
// keys where the story happens slow the day down there.
const LIGHT = [
  [0.0, 0.000],
  [0.5, 0.003],   // a beat on the blue dawn, the night's lights still on
  [1.5, 0.030],   // the door opens, Kevin out; the lights going off
  [2.4, 0.080],   // golden hour: Kevin down the drive in the low sun
  [3.2, 0.165],   // white midday, Kevin off down the street
  [3.6, 0.200],
  [4.6, 0.330],   // midday into afternoon, the neighbour shovelling
  [5.3, 0.390],   // Kevin back along the street with a bag in each hand
  [6.6, 0.460],   // ... up the drive, in at the door
  [7.6, 0.530],   // the pizza car in off the street
  [8.9, 0.620],   // ... waits at the steps, the strings coming on
  [9.9, 0.680],   // ... and away round the horseshoe
  [11.3, 0.765],  // the van slides in and parks
  [12.7, 0.870],  // the burglars, the party guests in the windows
  [13.9, 0.975],
  [14.6, 1.000],  // night: hold
];

// Colour (1 full colour .. 0 one-bit): the finale slides it down and back
const COLOUR = [[0, 1], [16.9, 1], [17.6, 0], [DURATION, 0]];
// the sliders and readout fade out as the scene settles in 1-bit, leaving the
// URL card alone on the 1-bit night
const UI = s => s < 17.5 ? 1 : s > 18.2 ? 0 : 1 - (s - 17.5) / .7;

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

// the camera: the portrait camera's angle (CAMS.P: from the front left, high),
// tracked sideways and zoomed by keyframes [seconds, target x, y, z, focal]
// so each beat sits inside Instagram's safe area (proj.js checks it).
// Same monotone cubic as the light, so every move eases in and out.
const RV = [-9.6, 28.8, 46];       // CAMS.P ro - ta
const CAM = [
  [0.0, -1.5, 3.6, 1.5, 1.32],     // the house, the door
  [2.0, -3.8, 3.5, 2.0, 1.28],     // after Kevin down the drive and off down the street
  [3.5, 5.5, 3.5, 2.0, 1.26],      // across to the neighbour shovelling by the wall
  [4.0, 5.2, 3.5, 2.0, 1.26],
  [5.3, -2.5, 3.5, 2.0, 1.26],     // back for Kevin coming home with the bags
  [6.8, -1.0, 3.5, 2.0, 1.24],     // the pizza car round the drive
  [8.5, -0.5, 3.5, 2.0, 1.24],
  [9.8, 0.5, 3.5, 2.0, 1.24],      // ... away right as the van comes in
  [11.3, -6.0, 3.5, 2.4, 1.24],    // with the van along the kerb to the lamp post
  [DURATION, -5.8, 3.55, 2.35, 1.29], // a slow push-in on the night
];
const LOCKED = !process.env.MOVING;
const camK = [1, 2, 3, 4].map(j => monotone(CAM.map(k => [k[0], k[j]])));
function camAt(N, sec = 0){
  if (LOCKED) return null; // the page's own default camera, held still
  const [x, y, z, f] = camK.map(g => g(sec));
  return { ta: [x, y, z], ro: [x + RV[0], y + RV[1], z + RV[2]], f };
}
// for --probe: the camera at the moment the film reaches Light N
function camForLight(N){
  let a = 0, b = DURATION;
  for (let i = 0; i < 40; i++){ const m = (a + b) / 2; if (light(m) < N) a = m; else b = m; }
  return camAt(N, b);
}

function at(frame, fps){
  const sec = frame / fps;
  const N = light(sec);
  return { light: N, colour: Math.max(0, Math.min(1, colour(sec))), t: 10 + sec, cam: camAt(N, sec), sec };
}

// how fast a value is moving at sec (per second), for the touch dots
const speed = (f, sec) => Math.abs(f(sec + 1 / 60) - f(sec - 1 / 60)) * 30;

module.exports = { UI, speed, DURATION, LIGHT, COLOUR, CAM, at, camAt, camForLight, light, colour };
