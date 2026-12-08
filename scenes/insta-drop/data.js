// Insta Drop's timeline: how many panels went on each day, and nothing else.
//
// A frozen, anonymised snapshot of the Follow Cull mission (8 Dec 2026): the
// shifts that had run, as counts per day, then the plan of 25 a day from the
// next run until all 1,523 are done. No handles, names or bios: a panel only
// knows its number and the day it went on. The one exception is @bail.gun.gary
// (panel 63), Matthew's chosen example, as in the film.
//
// The Time slider runs on calendar days, so the days with no shift (4-6 Dec)
// still take their share of the track.

const SHIFTS = [['2026-11-30', 25], ['2026-12-01', 25], ['2026-12-02', 25], ['2026-12-03', 25], ['2026-12-07', 25]];
export const TOTAL = 1523;
const PER = 25, NEXT = '2026-12-08';

const D = s => new Date(s + 'T12:00:00');
const addDays = (x, n) => { const y = new Date(x); y.setDate(y.getDate() + n); return y; };
const dayN = x => Math.round((x - START) / 864e5);

export const START = addDays(D(SHIFTS[0][0]), -1);           // the empty dock, 29 Nov
// panels added on each calendar day from START
const added = [];
for (const [d, n] of SHIFTS) added[dayN(D(d))] = n;
{
  let left = TOTAL - SHIFTS.reduce((a, s) => a + s[1], 0), i = dayN(D(NEXT));
  while (left > 0){ added[i++] = Math.min(PER, left); left -= PER; }
}
export const DAYS = added.length - 1;                          // launch day, from START
for (let i = 0; i <= DAYS; i++) added[i] = added[i] || 0;
// cum[i]: panels on by the end of day i
export const cum = added.reduce((a, n, i) => (a.push((i ? a[i - 1] : 0) + n), a), []);
export const LAUNCH = addDays(START, DAYS);

export const dateOf = i => addDays(START, i);
// the day panel k (0-based) went on
export function panelDay(k){
  for (let i = 0; i <= DAYS; i++) if (cum[i] > k) return i;
  return DAYS;
}
// the slider (0..1) to a day (fractional) and how many panels are on
export function at(v){
  const d = Math.max(0, Math.min(1, v)) * DAYS, i = Math.floor(d), f = d - i;
  const before = i ? cum[i - 1] : 0, after = cum[Math.min(DAYS, i)];
  // a day's panels go on through the day, so the count climbs as you drag
  return { day: Math.min(DAYS, i), k: v >= 1 ? TOTAL : Math.round(before + (after - before) * f) };
}

export const EXAMPLE = { k: 62, handle: '@bail.gun.gary' };

const fmtD = x => x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const fmt = fmtD;
export const nf = n => n.toLocaleString('en-GB');
