// Time of day, from the original shader's tod(): one value N runs morning
// (0) to night (1) through four keys, midday, golden hour, dusk and night,
// with a cool pink early morning laid over the start. Everything here is
// scene-agnostic: a scene reads the keys and sets its own lights and fog.

export const clamp01 = x => Math.max(0, Math.min(1, x));
export const sst = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const mul = (a, s) => a.map(v => v * s);
export const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

export function tod(N, day, gold, dusk, night){
  return mix3(mix3(mix3(day, gold, sst(.15, .45, N)), dusk, sst(.45, .72, N)), night, sst(.72, .97, N));
}

// the light at N: sun/moon direction L, key colour kc, ambient ac, horizon
// hzc, sky top/horizon/woods, the glass's sky tint, falling snow colour, and
// the switches: K1 (sun going down), K2 (night), lOn (lamps on)
export function lightKeys(N){
  const K1 = sst(0, .5, N), K2 = sst(.5, 1, N), lOn = sst(.45, .7, N);
  let L = norm(tod(N, [-.5, .75, .6], [-.85, .22, .4], [-.6, .5, .4], [.35, .55, .75]));
  let kc = tod(N, mul([1, .95, .86], 2.5), mul([1.7, 1.02, .45], 1.6), mul([.5, .28, .5], .5), mul([.07, .12, 1], .14));
  let ac = tod(N, mul([.24, .42, .9], .7), mul([.22, .26, .62], .6), mul([.08, .09, .3], .9), [.003, .005, .032]);
  let hzc = tod(N, [.78, .85, .95], [.95, .68, .45], [.22, .14, .38], [.006, .01, .055]);
  const morn = 1 - sst(0, .1, N);
  L = norm(mix3(L, norm([.85, .2, .35]), morn));
  kc = mix3(kc, mul([1, .68, .74], 1.6), morn);
  ac = mix3(ac, mul([.28, .34, .72], .6), morn);
  hzc = mix3(hzc, [.86, .76, .86], morn);
  return {
    N, K1, K2, lOn, morn, L, kc, ac, hzc,
    skyTop: tod(N, [.3, .5, .85], [.3, .3, .55], [.1, .08, .26], [.003, .005, .03]),
    skyHz: tod(N, [.8, .86, .93], [1, .5, .22], [.85, .36, .4], [.012, .018, .08]),
    woods: tod(N, [.45, .52, .62], [.22, .14, .24], [.07, .05, .13], [.003, .004, .018]),
    glassTint: mul(tod(N, [.5, .6, .75], [.6, .4, .35], [.3, .2, .35], [.02, .03, .08]), .14),
    snowfall: tod(N, [1.2, 1.2, 1.2], [1.1, .95, .85], [.6, .5, .7], [.5, .5, .8]),
  };
}
