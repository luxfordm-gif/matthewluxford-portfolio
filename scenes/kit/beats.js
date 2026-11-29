// The day in beats: a list under the stage where each row is a button that
// runs the Light slider to that part of the story. Scene-agnostic: the page
// writes the rows (copy), the scene supplies the values (its story windows).
// Unused since 29 Nov 2026 (Home Alone's Stills captions carry the day);
// kept for a future scene, and it costs nothing: nothing imports it, so it
// never reaches a bundle.
//
//   <ol data-beats>
//     <li><button type="button" data-beat="morning">…</button>…</li>
//   </ol>
//
//   createBeats(list, { stage, sliders }, [
//     { id: 'morning', at: .05, to: .1 },   // at: where a click lands, mid-
//     { id: 'midday',  at: .15, to: .3 },   // action; to: where the beat ends
//     …                                     // (the last runs to 1)
//   ]);
//
// A click eases the slider there over ~1.2 s (straight there with reduced
// motion) and scrolls the stage into view when most of it is off screen. The
// row the slider is in carries aria-current="step", however the slider got
// there: a click here, a drag, the keys.
export function createBeats(list, { stage, sliders }, beats, { ms = 1200 } = {}){
  if (!list || !sliders) return null;
  const sorted = beats.slice().sort((a, b) => a.at - b.at);
  const buttons = new Map();
  for (const b of list.querySelectorAll('[data-beat]')) buttons.set(b.getAttribute('data-beat'), b);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the beat a Light value sits in: the first whose end it hasn't passed
  const beatAt = v => sorted.find((b, i) => i === sorted.length - 1 || v < (b.to ?? sorted[i + 1].at)) || sorted[0];
  let current = null;
  function mark(v){
    const b = beatAt(v);
    if (b === current) return;
    current = b;
    for (const [id, el] of buttons){
      if (id === b.id) el.setAttribute('aria-current', 'step');
      else el.removeAttribute('aria-current');
    }
  }

  function inView(){
    const r = stage.getBoundingClientRect(), vh = innerHeight;
    const seen = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    return seen >= Math.min(r.height, vh) * .5;
  }

  for (const b of sorted){
    const el = buttons.get(b.id);
    if (!el) continue;
    el.disabled = false;
    el.addEventListener('click', () => {
      if (stage && !inView()) stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      sliders.ease('light', b.at, ms);
    });
  }
  const off = sliders.on((key, v) => { if (key === 'light') mark(v); });
  mark(sliders.target.light);
  list.classList.add('is-live');
  return { beatAt, off };
}
