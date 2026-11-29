// The Zoom slider: a third slider, lying along the bottom of the stage, in
// the same pill as Light and Colour. Left is 1×, right 3× (look.zoomMax).
// It drives the camera's zoom through kit/look.js (eased, about the middle
// of the current view, wherever a drag has panned it, so the detail
// re-renders rather than the dots growing) and
// follows the zoom however it changes: a pinch, ctrl + wheel, the keys, or a
// double click / tap putting the view back. Drag it, click the track to jump,
// or use the arrow keys, Page Up / Down, Home and End on it. Anywhere on the
// stage (a slider focused): + or = zooms a step in, − out, 0 back to the start.
//
// Markup: a [data-zoom-ui] box holding a horizontal role="slider" track
// [data-zoom-slider] with a .dusk__rail (and .dusk__fill, .dusk__thumb, as
// the other sliders), no label: the magnifiers at its ends say it. The
// track's --v is 0..1.
//
//   const zoom = createZoomControls(stage, look, { onDrag });
//   zoom.sync()    call each frame: cheap, it only touches the DOM on change
export function createZoomControls(stage, look, { onDrag = () => {} } = {}){
  const el = stage.querySelector('[data-zoom-slider]');
  const max = look.zoomMax;
  const toV = z => (z - 1) / (max - 1);
  const word = z => (Math.round(z * 10) / 10) + '×';
  let drag = false, was = '';
  const show = z => {
    if (!el) return;
    const key = z.toFixed(3);
    if (key === was) return;
    was = key;
    el.style.setProperty('--v', Math.max(0, Math.min(1, toV(z))).toFixed(4));
    el.setAttribute('aria-valuenow', (Math.round(z * 10) / 10).toString());
    el.setAttribute('aria-valuetext', word(z));
  };
  const setV = v => { look.zoomTo(1 + Math.max(0, Math.min(1, v)) * (max - 1)); show(look.to.zoom); };

  if (el){
    const rail = el.querySelector('.dusk__rail');
    const fromX = x => { const r = rail.getBoundingClientRect(); return (x - r.left) / r.width; };
    el.addEventListener('pointerdown', e => {
      drag = true; onDrag(true);
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-drag');
      el.focus({ preventScroll: true });
      setV(fromX(e.clientX));
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => { if (drag) setV(fromX(e.clientX)); });
    const end = () => { if (!drag) return; drag = false; onDrag(false); el.classList.remove('is-drag'); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', e => {
      const v = toV(look.to.zoom);
      const step = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .2, PageDown: -.2 }[e.key];
      if (e.key === 'Home') setV(0);
      else if (e.key === 'End') setV(1);
      else if (step) setV(v + step);
      else return;
      e.preventDefault();
    });
  }
  // + / − / 0 anywhere on the stage
  stage.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = { '+': 1, '=': 1, '-': -1, '_': -1, '−': -1, '0': 0 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    if (k) look.zoomStep(k); else look.reset();
    show(look.to.zoom);
  });

  // the thumb shows where the zoom is heading (look.to), so it answers the
  // hand at once while the camera eases after it
  const sync = () => show(look.to.zoom);
  sync();
  return { sync };
}
