// Time of day: one value N runs the day from before dawn (0) to night (1).
// The morning has three looks of its own, then the original shader's tod()
// takes over for the rest of the day:
//   0         dawn: blue dusk before sunrise, the snow deep blue, the sky
//             indigo going rose at the horizon, the night's lamps, strings
//             and a few windows still on
//   .045-.08  golden hour: a low warm sun from the right, long blue shadows,
//             gold on the brick and the snow (the lights off by now)
//   .14-.2    midday: high, bright, neutral and crisp
//   then afternoon, golden hour again at sunset (~.45), dusk (~.6), night.
// Everything here is scene-agnostic: a scene reads the keys and sets its own
// lights and fog.

export const clamp01 = x => Math.max(0, Math.min(1, x));
export const sst = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const mul = (a, s) => a.map(v => v * s);
export const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

// the morning's eases: dawn to golden hour, golden hour to midday
export const AM_GOLD = [.006, .045], AM_DAY = [.08, .145];
// the night's lights going off at dawn (lamps; the windows and the strings
// go off one by one across about the same span, in their own shaders)
export const DAWN_OFF = [.012, .034];

export function tod(N, day, gold, dusk, night){
  return mix3(mix3(mix3(day, gold, sst(.15, .45, N)), dusk, sst(.45, .72, N)), night, sst(.72, .97, N));
}
// the morning laid over the start: dawn, golden hour, then the day key
export function morning(N, dawn, gold, day){
  return mix3(mix3(dawn, gold, sst(AM_GOLD[0], AM_GOLD[1], N)), day, sst(AM_DAY[0], AM_DAY[1], N));
}
// both at once: a key that has its own dawn and morning gold
const day = (N, dawn, amGold, d, gold, dusk, night) => tod(N, morning(N, dawn, amGold, d), gold, dusk, night);

// the light at N: sun/moon direction L, key colour kc, ambient ac, horizon
// hzc, sky top/horizon/woods, the sun and moon in the sky, the glass's sky
// tint, falling snow colour, and the switches: K1 (sun going down), K2
// (night, and a little of it before dawn), lOn (lamps on: dusk to dawn)
export function lightKeys(N){
  const K1 = sst(0, .5, N), Ke = sst(.5, 1, N);
  const dawn = 1 - sst(AM_GOLD[0], AM_GOLD[1], N);
  const K2 = Math.max(Ke, .5 * dawn);
  const lOn = Math.max(sst(.45, .7, N), 1 - sst(DAWN_OFF[0], DAWN_OFF[1], N));
  // the sun: just under the horizon on the right before dawn, low on the
  // right at golden hour, high at midday, round to the left to set
  const L = norm(day(N, [.9, .1, .3], [.85, .17, .35], [-.5, .75, .6], [-.85, .22, .4], [-.6, .5, .4], [.35, .55, .75]));
  const kc = day(N, mul([.6, .42, .66], .35), mul([1.85, 1.0, .36], 1.85), mul([1, .97, .92], 2.55), mul([1.7, 1.02, .45], 1.6), mul([.5, .28, .5], .5), mul([.07, .12, 1], .14));
  const ac = day(N, mul([.07, .13, .52], .75), mul([.18, .25, .66], .5), mul([.26, .4, .82], .7), mul([.22, .26, .62], .6), mul([.08, .09, .3], .9), [.003, .005, .032]);
  const hzc = day(N, [.22, .2, .46], [1, .72, .46], [.8, .86, .95], [.95, .68, .45], [.22, .14, .38], [.006, .01, .055]);
  // the sky's sun and moon: [x across the frame, height over the horizon,
  // how much], in the sky shader's units; stars by night and before dawn
  const am = sst(.06, .16, N);
  const sunX = .36 + (-.3 - .36) * am;
  const sunY = (-.05 + .14 * sst(0, .06, N)) * (1 - am) + (.4 + (.04 - .4) * K1 - .25 * Ke) * am;
  const sunC = mix3(mix3([1.7, .72, .6], [1.8, 1.0, .48], sst(0, .05, N)), mix3([1.4, 1.3, 1.1], [1.8, .8, .3], K1), am);
  return {
    N, K1, K2, lOn, dawn, morn: dawn, L, kc, ac, hzc,
    sun: [sunX, sunY, 1 - Ke], sunC,
    moon: [.3, -.15 + .49 * Ke, Ke], stars: Math.max(Ke, .55 * (1 - sst(0, .03, N))),
    skyTop: day(N, [.05, .06, .2], [.26, .34, .66], [.3, .5, .85], [.3, .3, .55], [.1, .08, .26], [.003, .005, .03]),
    skyHz: day(N, [.82, .42, .5], [1, .6, .32], [.82, .88, .95], [1, .5, .22], [.85, .36, .4], [.012, .018, .08]),
    woods: day(N, [.05, .05, .13], [.24, .17, .22], [.45, .52, .62], [.22, .14, .24], [.07, .05, .13], [.003, .004, .018]),
    glassTint: mul(day(N, [.22, .2, .42], [.7, .5, .36], [.5, .6, .75], [.6, .4, .35], [.3, .2, .35], [.02, .03, .08]), .14),
    snowfall: day(N, [.55, .6, .9], [1.15, 1, .85], [1.2, 1.2, 1.2], [1.1, .95, .85], [.6, .5, .7], [.5, .5, .8]),
  };
}
