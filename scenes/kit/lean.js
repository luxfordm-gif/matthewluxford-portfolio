// The stage's lean: the pointer (or the phone's tilt) nudges the camera a
// little, a parallax the scenes read as lean.x / lean.y (-1..1). Its own file
// so a scene with its own renderer (Insta Drop) can use it without
// renderer.js, which patches three's fog chunk for the dot scenes.
export function createLean(stage, reduce){
  const lean = { x: 0, y: 0, to: { x: 0, y: 0 }, sliding: false, hold: false,
    step(){ lean.x += (lean.to.x - lean.x) * .08; lean.y += (lean.to.y - lean.y) * .08; return Math.abs(lean.to.x - lean.x) + Math.abs(lean.to.y - lean.y) > .002; } };
  if (reduce) return lean;
  stage.addEventListener('pointermove', e => {
    if (lean.sliding || lean.hold || e.pointerType === 'touch') return;
    const r = stage.getBoundingClientRect();
    lean.to.x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1));
    lean.to.y = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1));
  });
  stage.addEventListener('pointerleave', () => { if (!lean.sliding && !lean.hold) lean.to.x = lean.to.y = 0; });
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission !== 'function'){
    let base = null;
    addEventListener('deviceorientation', e => {
      if (e.beta == null || e.gamma == null) return;
      if (base === null) base = e.beta;
      base += (e.beta - base) * .01;
      lean.to.x = Math.max(-1, Math.min(1, e.gamma / 20));
      lean.to.y = Math.max(-1, Math.min(1, (e.beta - base) / 15));
    });
  }
  return lean;
}
