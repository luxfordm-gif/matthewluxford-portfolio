// The stage's two vertical sliders, Light and Colour, and the readout.
// Markup (see src/playground/lights-on.njk): a [data-slider="light"] and a
// [data-slider="colour"] role="slider" track each with a .dusk__rail, and a
// [data-read] line. Drag, click the track to jump, or use the arrow keys.
//
//   const s = createSliders(stage, { onChange, onDrag });
//   s.target.light, s.target.colour   where the sliders are (0..1)
//   s.set('light', .5)                move one from code (the story list)

// the Light stops (see kit/tod.js for the looks behind them)
export const lightWords = v => v < .025 ? 'Dawn' : v < .11 ? 'Golden hour' : v < .22 ? 'Midday' : v < .38 ? 'Afternoon' : v < .6 ? 'Sunset' : v < .82 ? 'Dusk' : 'Night';
export const colourWords = v => v < .04 ? '1-bit' : v < .5 ? 'A little colour' : v < .96 ? 'More colour' : 'Full colour';

export function createSliders(stage, { onChange = () => {}, onDrag = () => {}, words = { light: lightWords, colour: colourWords } } = {}){
  const read = stage.querySelector('[data-read]');
  const target = { light: 0, colour: 0 };
  const setters = {};
  const readout = () => { if (read) read.textContent = words.light(target.light) + ' · ' + words.colour(target.colour); };

  for (const el of stage.querySelectorAll('[data-slider]')){
    const key = el.getAttribute('data-slider');
    const rail = el.querySelector('.dusk__rail');
    let drag = false;
    const set = v => {
      v = Math.max(0, Math.min(1, v));
      target[key] = v;
      el.style.setProperty('--v', v.toFixed(4));
      el.setAttribute('aria-valuenow', Math.round(v * 100));
      el.setAttribute('aria-valuetext', words[key](v));
      readout();
      onChange(key, v);
    };
    setters[key] = set;
    const fromY = y => { const r = rail.getBoundingClientRect(); return 1 - (y - r.top) / r.height; };
    el.addEventListener('pointerdown', e => {
      drag = true; onDrag(true);
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-drag');
      el.focus({ preventScroll: true });
      set(fromY(e.clientY));
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => { if (drag) set(fromY(e.clientY)); });
    const end = () => { drag = false; onDrag(false); el.classList.remove('is-drag'); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', e => {
      const step = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .2, PageDown: -.2 }[e.key];
      if (e.key === 'Home') set(0);
      else if (e.key === 'End') set(1);
      else if (step) set(target[key] + step);
      else return;
      e.preventDefault();
    });
    set(parseFloat(el.getAttribute('aria-valuenow')) / 100 || 0);
  }
  return { target, set: (k, v) => setters[k] && setters[k](v) };
}
