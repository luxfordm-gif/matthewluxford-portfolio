// Look around: drag the stage to orbit the camera a little round its
// target, pinch (or ctrl + wheel, or a trackpad pinch) to zoom the camera in
// towards the fingers, and once zoomed in, drag to move about the scene (the
// zoomed window pans; Matthew, 29 Nov 2026: "it only zooms in on the front
// door"). Nothing here knows the scene: it keeps yaw, pitch (radians), zoom
// (1..max) and the zoomed window's centre (cx, cy, 0..1 of the full frame,
// y down) and the scene reads them every frame.
//
//   const look = createLook(stage, { reduce, onChange, lean });
//   look.step(dt)       eases towards the targets; true while still moving
//   look.reset()        back to the start, smoothly (double tap / click)
//   look.set({ yaw, pitch, zoom, cx, cy })   jump (the review scripts)
//   look.zoomTo(z)      zoom about the middle of the current view (the Zoom
//                       slider), wherever it has been panned to
//   look.zoomStep(±1)   the next step of 1, 1.5, 2, 3 (the + / − keys)
//   look.panning        true while zoomed in past PAN (a drag pans)
//
// At 1×: a drag orbits. Touch: the stage is touch-action: pan-y, so a
// vertical swipe still scrolls the page and only a sideways drag orbits; two
// fingers zoom and pan. Zoomed in: the stage gets .is-zoomed (touch-action:
// none in the page's CSS), so one finger pans the view both ways, flicks
// coast like the orbit's, and a vertical drag that runs into the top or
// bottom of the frame scrolls the page on from there, so the page is never
// trapped. Out again with the Zoom slider, a pinch, or a double tap / click.
// Mouse: drag orbits at 1×, pans zoomed in. Plain wheel scrolls the page.
// With reduced motion there is no easing or coasting.
export const PAN = 1.05;
const D = Math.PI / 180;

export function createLook(stage, { reduce = false, onChange = () => {}, lean = null, yawMax = 12 * D, pitchMax = 4 * D, zoomMax = 3, yawSpan = 2 * yawMax } = {}){
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const look = {
    yaw: 0, pitch: 0, zoom: 1, cx: .5, cy: .5,
    to: { yaw: 0, pitch: 0, zoom: 1, cx: .5, cy: .5 },
    vel: { yaw: 0, pitch: 0, cx: 0, cy: 0 }, dragging: false, used: false, zoomMax,
    onUse: null,
    get panning(){ return look.to.zoom > PAN; },
  };
  const stopCoast = () => { look.vel.yaw = look.vel.pitch = look.vel.cx = look.vel.cy = 0; };
  // the stage's class for the CSS: one finger is the stage's own when zoomed
  let zoomedClass = false;
  const syncClass = () => { const z = look.panning; if (z !== zoomedClass){ zoomedClass = z; stage.classList.toggle('is-zoomed', z); } };
  const fitCentre = o => {
    const h = .5 / o.zoom;
    o.cx = clamp(o.cx, h, 1 - h); o.cy = clamp(o.cy, h, 1 - h);
  };
  const use = () => { if (!look.used){ look.used = true; if (look.onUse) look.onUse(); } };
  const kick = () => onChange();

  look.step = dt => {
    const t = look.to;
    if (!look.dragging && !reduce){
      // coast after a flick, slowing to a stop
      if (Math.abs(look.vel.yaw) + Math.abs(look.vel.pitch) > 1e-4){
        t.yaw = clamp(t.yaw + look.vel.yaw * dt, -yawMax, yawMax);
        t.pitch = clamp(t.pitch + look.vel.pitch * dt, -pitchMax, pitchMax);
        const k = Math.pow(.02, dt);
        look.vel.yaw *= k; look.vel.pitch *= k;
      } else look.vel.yaw = look.vel.pitch = 0;
      // and a flicked pan coasts the same way, stopping at the frame's edge
      if (Math.abs(look.vel.cx) + Math.abs(look.vel.cy) > 1e-5){
        const x = t.cx + look.vel.cx * dt, y = t.cy + look.vel.cy * dt;
        t.cx = x; t.cy = y; fitCentre(t);
        if (t.cx !== x) look.vel.cx = 0;
        if (t.cy !== y) look.vel.cy = 0;
        const k = Math.pow(.02, dt);
        look.vel.cx *= k; look.vel.cy *= k;
      } else look.vel.cx = look.vel.cy = 0;
    }
    syncClass();
    const e = reduce || !dt ? 1 : 1 - Math.pow(look.dragging ? 1e-6 : 2e-4, dt);
    let moving = false;
    for (const k of ['yaw', 'pitch', 'zoom', 'cx', 'cy']){
      const d = t[k] - look[k];
      if (Math.abs(d) > (k === 'zoom' ? 1e-3 : 1e-5)){ look[k] += d * e; moving = true; }
      else look[k] = t[k];
    }
    fitCentre(look);
    return moving || Math.abs(look.vel.yaw) + Math.abs(look.vel.pitch) > 1e-4 || Math.abs(look.vel.cx) + Math.abs(look.vel.cy) > 1e-5;
  };
  look.reset = () => {
    Object.assign(look.to, { yaw: 0, pitch: 0, zoom: 1, cx: .5, cy: .5 });
    stopCoast(); syncClass();
    kick();
  };
  look.set = o => {
    Object.assign(look.to, o); fitCentre(look.to);
    Object.assign(look, look.to);
    stopCoast(); syncClass();
    kick();
  };

  // zoom by a factor about a point on the stage (fraction sx, sy of its size)
  const zoomAbout = (z, sx, sy, from = look.to) => {
    const t = look.to;
    z = clamp(z, 1, zoomMax);
    // the point of the full frame under (sx, sy) stays put
    const px = from.cx + (sx - .5) / from.zoom, py = from.cy + (sy - .5) / from.zoom;
    t.zoom = z; t.cx = px - (sx - .5) / z; t.cy = py - (sy - .5) / z;
    fitCentre(t);
    look.vel.cx = look.vel.cy = 0;
    syncClass();
  };
  // the Zoom slider and keys (kit/zoom.js): a zoom towards the middle of
  // what's on screen now, eased (straight there with reduced motion)
  look.zoomTo = z => {
    zoomAbout(z, .5, .5);
    if (reduce) Object.assign(look, { zoom: look.to.zoom, cx: look.to.cx, cy: look.to.cy });
    use(); kick();
  };
  // the next step in or out (the + / − keys)
  look.steps = [1, 1.5, 2, 3].filter(v => v <= zoomMax);
  look.zoomStep = dir => {
    const z = look.to.zoom, s = look.steps;
    const next = dir > 0 ? s.find(v => v > z + .01) : s.slice().reverse().find(v => v < z - .01);
    if (next != null) look.zoomTo(next);
  };
  const frac = (x, y) => { const r = stage.getBoundingClientRect(); return [(x - r.left) / r.width, (y - r.top) / r.height, r]; };
  const skip = e => e.target.closest && e.target.closest('.dusk__ctl, [data-zoom-ui], a, button');

  // ---- pointers: one drags (orbits at 1×, pans zoomed in), two pinch.
  // Times are the events' own (e.timeStamp), not when a busy frame let them
  // through, so a flick still coasts and a double tap still counts on a slow
  // phone
  const pts = new Map();
  let pinch = null, last = null, tap = null;
  const perPx = () => {
    // a drag across the stage's width swings the whole range (or yawSpan,
    // for a scene that turns all the way round: yawMax Infinity); less when
    // zoomed in, so it still feels like holding the scene
    const r = stage.getBoundingClientRect();
    return yawSpan / Math.max(320, r.width) / look.zoom;
  };
  const startPinch = () => {
    const [a, b] = [...pts.values()];
    const [sx, sy] = frac((a.x + b.x) / 2, (a.y + b.y) / 2);
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, sx, sy, from: { ...look.to } };
    look.dragging = false; last = null;
    stopCoast();
  };
  // a pan by (dx, dy) CSS px: the scene follows the pointer one to one. A
  // finger's vertical pan that's run into the frame's top or bottom scrolls
  // the page with what's left over (touch-action is none while zoomed)
  const pan = (dx, dy, dt, touch) => {
    const r = stage.getBoundingClientRect(), t = look.to, z = t.zoom;
    const ux = -dx / (r.width * z), uy = -dy / (r.height * z);
    const x0 = t.cx, y0 = t.cy, wantY = y0 + uy;
    t.cx += ux; t.cy = wantY; fitCentre(t);
    const over = (wantY - t.cy) * r.height * z;
    if (touch && Math.abs(over) > .5) window.scrollBy(0, over);
    // velocity for the coast, smoothed (what actually moved)
    look.vel.cx = look.vel.cx * .6 + ((t.cx - x0) / dt) * .4;
    look.vel.cy = look.vel.cy * .6 + ((t.cy - y0) / dt) * .4;
  };
  stage.addEventListener('pointerdown', e => {
    if (skip(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { stage.setPointerCapture(e.pointerId); } catch (_){}
    if (pts.size === 2) startPinch();
    else if (pts.size === 1){
      // zoomed in, any pointer pans straight away; at 1× a mouse orbits
      // straight away and a finger waits to see which way it goes first:
      // sideways orbits, up or down is left to the page
      const way = look.panning ? 'pan' : e.pointerType === 'mouse' ? 'orbit' : null;
      last = { x: e.clientX, y: e.clientY, t: e.timeStamp, x0: e.clientX, y0: e.clientY, way, touch: e.pointerType !== 'mouse' };
      look.dragging = true;
      stopCoast();
      if (lean) lean.hold = true;
    }
  });
  stage.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (pinch && pts.size >= 2){
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const [sx, sy] = frac((a.x + b.x) / 2, (a.y + b.y) / 2);
      // the point under the fingers' start stays under the fingers
      const f = pinch.from, z = clamp(f.zoom * d / pinch.d, 1, zoomMax);
      const px = f.cx + (pinch.sx - .5) / f.zoom, py = f.cy + (pinch.sy - .5) / f.zoom;
      Object.assign(look.to, { zoom: z, cx: px - (sx - .5) / z, cy: py - (sy - .5) / z });
      fitCentre(look.to);
      Object.assign(look, { zoom: look.to.zoom, cx: look.to.cx, cy: look.to.cy });
      use(); kick();
      return;
    }
    if (!last) return;
    if (!last.way){
      const ax = Math.abs(e.clientX - last.x0), ay = Math.abs(e.clientY - last.y0);
      if (Math.max(ax, ay) < 8) return;
      last.way = ax > ay ? 'orbit' : 'page';
      last.x = e.clientX; last.y = e.clientY; last.t = e.timeStamp;
      return;
    }
    if (last.way === 'page') return;
    const now = e.timeStamp, k = perPx();
    const dx = e.clientX - last.x, dy = e.clientY - last.y, dt = Math.max(1, now - last.t) / 1000;
    if (last.way === 'pan'){
      pan(dx, dy, dt, last.touch);
      last = { ...last, x: e.clientX, y: e.clientY, t: now };
      if (Math.hypot(e.clientX - last.x0, e.clientY - last.y0) > 6) use();
      kick();
      return;
    }
    const t = look.to;
    t.yaw = clamp(t.yaw - dx * k, -yawMax, yawMax);
    t.pitch = clamp(t.pitch + dy * k * .6, -pitchMax, pitchMax);
    // velocity for the coast, smoothed
    look.vel.yaw = look.vel.yaw * .6 + (-dx * k / dt) * .4;
    look.vel.pitch = look.vel.pitch * .6 + (dy * k * .6 / dt) * .4;
    last = { ...last, x: e.clientX, y: e.clientY, t: now };
    if (Math.hypot(e.clientX - last.x0, e.clientY - last.y0) > 6) use();
    kick();
  });
  const end = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pinch){
      if (pts.size < 2) pinch = null;
      // the finger left on the glass carries on as a drag from here
      if (pts.size === 1){ const [p] = pts.values(); last = { x: p.x, y: p.y, t: e.timeStamp, x0: p.x - 99, y0: p.y, way: look.panning ? 'pan' : 'orbit', touch: true }; look.dragging = true; }
      return;
    }
    if (pts.size === 0){
      look.dragging = false;
      if (lean) lean.hold = false;
      // a flick coasts; a slow let-go stays where it is
      if (reduce || !last || e.type === 'pointercancel' || e.timeStamp - last.t > 80) stopCoast();
      // double tap (touch and pen; the mouse has dblclick)
      if (e.type === 'pointerup' && e.pointerType !== 'mouse' && last && Math.hypot(e.clientX - last.x0, e.clientY - last.y0) < 10){
        const now = e.timeStamp;
        if (tap && now - tap.t < 350 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 40){ look.reset(); tap = null; }
        else tap = { t: now, x: e.clientX, y: e.clientY };
      }
      last = null;
      kick();
    }
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('dblclick', e => { if (!skip(e)) look.reset(); });

  // two fingers never scroll or zoom the page while they're on the stage
  stage.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  // Safari's own pinch events (iOS, and the trackpad on a Mac)
  let g0 = null;
  stage.addEventListener('gesturestart', e => { e.preventDefault(); g0 = { ...look.to }; const [sx, sy] = frac(e.clientX, e.clientY); g0.sx = sx; g0.sy = sy; });
  stage.addEventListener('gesturechange', e => {
    e.preventDefault();
    // iOS pinches arrive as pointers too; only the trackpad needs this
    if (!g0 || pts.size) return;
    zoomAbout(g0.zoom * e.scale, g0.sx, g0.sy, g0);
    use(); kick();
  });
  stage.addEventListener('gestureend', e => { e.preventDefault(); g0 = null; });
  // ctrl + wheel: Chrome and Firefox's trackpad pinch, or a held ctrl key
  stage.addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const [sx, sy] = frac(e.clientX, e.clientY);
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAbout(look.to.zoom * Math.exp(-dy * .01), sx, sy);
    if (reduce) Object.assign(look, { zoom: look.to.zoom, cx: look.to.cx, cy: look.to.cy });
    use(); kick();
  }, { passive: false });
  return look;
}
