// "playground" in chrome balloon lettering with a smiley coin rolling about:
// the toy on play.html, and (recorded from it) the loop on the homepage card.
// Each letter is a few tubes along hand-written strokes, so there's no font
// file, and the chrome is one painted matcap, so there are no lights.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, Vector3, CanvasTexture,
  MeshMatcapMaterial, TubeGeometry, SphereGeometry, CylinderGeometry, TorusGeometry,
  CatmullRomCurve3, SRGBColorSpace,
} from 'three';

const R = 0.17;
// strokes in x-height units (baseline 0, x-height 1); "c" closes the loop
const bowl = [[0.36, 0.98], [0.68, 0.8], [0.74, 0.5], [0.68, 0.2], [0.36, 0.02], [0.08, 0.18], [0, 0.5], [0.08, 0.82]];
const LETTERS = {
  p: { w: 0.7, s: [[[0, 1], [0, -0.52]], { j: [[0, 0.72], [0.1, 0.9], [0.36, 1], [0.66, 0.8], [0.7, 0.5], [0.62, 0.16], [0.34, 0.02], [0, 0.18]] }] },
  l: { w: 0.14, s: [[[0, 1.5], [0, 0.4], [0.03, 0.1], [0.14, 0]]] },
  a: { w: 0.74, s: [{ c: bowl }, [[0.74, 1], [0.74, 0]]] },
  y: { w: 0.68, s: [[[0, 1], [0.01, 0.42], [0.14, 0.1], [0.38, 0.03], [0.68, 0.24]], [[0.68, 1], [0.68, -0.1], [0.56, -0.45], [0.3, -0.56], [0.06, -0.44]]] },
  g: { w: 0.74, s: [{ c: bowl }, [[0.74, 1], [0.74, -0.1], [0.6, -0.45], [0.34, -0.56], [0.08, -0.45]]] },
  r: { w: 0.52, s: [[[0, 1], [0, 0]], { j: [[0, 0.5], [0.04, 0.74], [0.16, 0.93], [0.34, 1], [0.52, 0.92]] }] },
  o: { w: 0.74, s: [{ c: bowl }] },
  u: { w: 0.66, s: [[[0, 1], [0, 0.36], [0.1, 0.09], [0.32, 0], [0.54, 0.1], [0.66, 0.36]], [[0.66, 1], [0.66, 0]]] },
  n: { w: 0.66, s: [[[0, 1], [0, 0]], [[0, 0.6], [0.14, 0.9], [0.38, 1], [0.6, 0.86], [0.66, 0.56], [0.66, 0]]] },
  d: { w: 0.74, s: [{ c: bowl }, [[0.74, 1.5], [0.74, 0]]] },
};
const GAP = 0.36;
// nudges to the space after a letter, where the shapes leave it too wide or tight
const KERN = { a: -0.14, y: 0.14, g: 0.12, r: -0.05 };

// chrome: what a silver balloon would reflect, worked out for every normal of
// a sphere. A bright ceiling, a dark horizon, the blue floor, and two tall
// softboxes so that upright strokes catch a streak as well as curves.
function chrome(){
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  const stops = [[-1, [20, 34, 170]], [-0.45, [96, 112, 196]], [-0.2, [232, 236, 248]], [-0.06, [52, 58, 100]], [0.1, [150, 160, 190]], [0.45, [226, 231, 244]], [1, [255, 255, 255]]];
  const sky = (y) => {
    let k = 1;
    while (k < stops.length - 1 && y > stops[k][0]) k++;
    const [a, p] = stops[k - 1], [b, q] = stops[k], t = Math.max(0, Math.min(1, (y - a) / (b - a)));
    return p.map((v, n) => v + (q[n] - v) * t);
  };
  const strip = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2));
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++){
    let x = (px + 0.5) / N * 2 - 1, y = 1 - (py + 0.5) / N * 2;
    const d = Math.hypot(x, y);
    if (d > 0.999){ x *= 0.999 / d; y *= 0.999 / d; }
    const z = Math.sqrt(1 - x * x - y * y), rx = 2 * z * x, ry = 2 * z * y;
    const lit = Math.min(1, strip(rx, -0.62, 0.17) + 0.8 * strip(rx, 0.78, 0.12));
    const dark = 0.45 * strip(rx, 0.22, 0.2);
    const col = sky(ry + 0.1 * rx).map((v) => (v * (1 - dark)) + (255 - v * (1 - dark)) * lit);
    img.data.set([col[0], col[1], col[2], 255], (py * N + px) * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

// a tube that swells towards its ends (or ripples round a loop) like a balloon
function tube(points, closed, mat, joined){
  const v = points.map(([x, y]) => new Vector3(x, y, 0));
  if (v.length === 2){
    const mid = v[0].clone().lerp(v[1], 0.5);
    mid.x -= 0.035; mid.z += 0.05;
    v.splice(1, 0, mid);
  }
  const curve = new CatmullRomCurve3(v, closed, 'centripetal');
  const seg = 72, rad = 24, geo = new TubeGeometry(curve, seg, R, rad, closed);
  const fat = (u) => closed ? 1.04 + 0.06 * Math.sin(u * Math.PI * 4) : joined && u < 0.5 ? 1 : 1 + 0.16 * Math.pow(Math.abs(u * 2 - 1), 2.5);
  const pos = geo.attributes.position, p = new Vector3();
  for (let i = 0; i <= seg; i++){
    const mid = curve.getPointAt(i / seg), k = fat(i / seg);
    for (let j = 0; j <= rad; j++){
      const n = i * (rad + 1) + j;
      p.fromBufferAttribute(pos, n).sub(mid).multiplyScalar(k).add(mid);
      pos.setXYZ(n, p.x, p.y, p.z);
    }
  }
  geo.computeVertexNormals();
  const g = new Group();
  g.add(new Mesh(geo, mat));
  if (!closed) (joined ? [1] : [0, 1]).forEach((u) => {
    const cap = new Mesh(new SphereGeometry(R * fat(u) * 1.006, 28, 20), mat);
    cap.position.copy(curve.getPointAt(u));
    g.add(cap);
  });
  return g;
}

function coin(mat){
  const g = new Group(), r = 0.36;
  const body = new Mesh(new CylinderGeometry(r, r, 0.12, 48), mat);
  body.rotation.x = Math.PI / 2;
  g.add(body, new Mesh(new TorusGeometry(r, 0.075, 20, 56), mat));
  for (const side of [1, -1]){
    const face = new Group();
    for (const x of [-0.12, 0.12]){
      const eye = new Mesh(new SphereGeometry(0.05, 20, 14), mat);
      eye.position.set(x, 0.08, 0.08); eye.scale.y = 1.5;
      face.add(eye);
    }
    const smile = new Mesh(new TorusGeometry(0.19, 0.038, 14, 32, Math.PI * 0.75), mat);
    smile.rotation.z = -Math.PI * 0.875; smile.position.set(0, 0.01, 0.085);
    face.add(smile);
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
  }
  return g;
}

export function mount(el, opts = {}){
  const reduced = !opts.record && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opts.record });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.appendChild(renderer.domElement);
  const scene = new Scene(), camera = new PerspectiveCamera(18, 1, 0.1, 200);
  const mat = new MeshMatcapMaterial({ matcap: chrome() });

  const letters = [..."playground"].map((ch, i) => {
    const def = LETTERS[ch], outer = new Group(), inner = new Group();
    for (const s of def.s) inner.add(tube(s.c || s.j || s, !!s.c, mat, !!s.j));
    inner.position.set(-def.w / 2, -0.5, 0);
    outer.add(inner); scene.add(outer);
    return { outer, ch, w: def.w, i, hx: 0, hy: 0, z: i % 2 ? -0.1 : 0.1, tilt: [-4, 2, -2, 4, -3, 3, -2, 3, -4, 2][i] * Math.PI / 180, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, s: 0, vs: 0 };
  });
  const smiley = coin(mat); scene.add(smiley);
  const ball = { x: 0, y: -1.3, vx: 1.3, vy: 0.55, r: 0.45, spin: 0, held: false };

  // one line, or "play / ground" when the box is upright or square
  let halfW = 5, halfH = 3, wordW = 9, wordH = 2;
  function layout(){
    const W = el.clientWidth || 1, H = el.clientHeight || 1, aspect = W / H;
    renderer.setSize(W, H, false);
    const lines = aspect < 1.25 ? [letters.slice(0, 4), letters.slice(4)] : [letters];
    wordW = 0;
    lines.forEach((line, row) => {
      const after = (l) => GAP + (KERN[l.ch] || 0);
      const wide = line.reduce((n, l) => n + l.w + after(l), -after(line[line.length - 1]));
      wordW = Math.max(wordW, wide + R * 2.4);
      let x = -wide / 2;
      for (const l of line){
        l.hx = x + l.w / 2; l.hy = lines.length > 1 ? (row ? -1.05 : 1.05) : 0;
        x += l.w + after(l);
      }
    });
    wordH = lines.length > 1 ? 4.4 : 2.4;
    const fillW = opts.fill || (aspect < 1.25 ? 0.82 : 0.74);
    halfH = Math.max(wordW / aspect / fillW, wordH / (opts.fillH || 0.5)) / 2;
    halfW = halfH * aspect;
    camera.aspect = aspect;
    camera.position.set(0, 0, halfH / Math.tan(camera.fov * Math.PI / 360));
    camera.updateProjectionMatrix();
    ball.x = Math.max(-halfW + ball.r, Math.min(halfW - ball.r, ball.x));
    ball.y = -Math.min(halfH - ball.r, wordH / 2 + 0.6);
  }

  // ---------- sound: a soft rubbery note, after the first touch only
  let ctx = null, last = 0;
  function boing(pitch, level = 0.12){
    // inside the Playground's overlay its own sound button has the say
    if (opts.audio) ctx = opts.audio();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - last < 0.06) return;
    last = now;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(pitch * 1.6, now);
    o.frequency.exponentialRampToValueAtTime(pitch, now + 0.08);
    g.gain.setValueAtTime(level, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    o.connect(g).connect(ctx.destination);
    o.start(now); o.stop(now + 0.24);
  }
  const note = (l) => 220 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][l.i] / 12);
  function kick(l, fx, fy, level){
    l.vx += fx; l.vy += fy; l.va += (fx - fy) * 0.35; l.vs += 1.6;
    if (level) boing(note(l), level);
  }

  // ---------- pointer
  const at = { x: 0, y: 0, px: 0, py: 0, on: false };
  const toWorld = (e) => {
    const b = el.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width * 2 - 1) * halfW, (1 - (e.clientY - b.top) / b.height * 2) * halfH];
  };
  const nearest = (x, y, reach) => {
    let best = null, d = reach;
    for (const l of letters){
      const n = Math.hypot(x - l.hx, y - l.hy);
      if (n < d){ d = n; best = l; }
    }
    return best;
  };
  function move(e){
    const [x, y] = toWorld(e);
    if (!at.on){ at.x = x; at.y = y; at.on = true; }
    at.px = at.x; at.py = at.y; at.x = x; at.y = y;
    const dx = x - at.px, dy = y - at.py;
    if (ball.held){ ball.x = x; ball.y = y; ball.vx = dx * 40; ball.vy = dy * 40; return; }
    const l = nearest(x, y, 0.62);
    if (l && Math.hypot(dx, dy) > 0.01) kick(l, dx * 6, dy * 6, l.s < 0.02 ? 0.07 : 0);
  }
  function down(e){
    if (!opts.audio){
      if (!ctx && window.AudioContext) ctx = new AudioContext();
      if (ctx) ctx.resume();
    }
    at.on = false; move(e);
    if (Math.hypot(at.x - ball.x, at.y - ball.y) < ball.r * 1.8){ ball.held = true; el.setPointerCapture(e.pointerId); return; }
    const l = nearest(at.x, at.y, 1);
    if (l) kick(l, (l.hx - at.x) * 5, (l.hy - at.y) * 5 + 2.4, 0.14);
  }
  const up = () => { ball.held = false; at.on = false; };
  if (!opts.record){
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', down);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  // ---------- motion
  function step(dt, t){
    if (!ball.held && !reduced){
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      // a flick dies down to a lazy drift
      const sp = Math.hypot(ball.vx, ball.vy);
      if (sp > 1.5){ const k = Math.exp(-0.7 * dt); ball.vx *= k; ball.vy *= k; }
      const mx = halfW - ball.r, my = halfH - ball.r;
      if (Math.abs(ball.x) > mx){ ball.x = Math.sign(ball.x) * mx; ball.vx *= -0.92; if (sp > 2) boing(150); }
      if (Math.abs(ball.y) > my){ ball.y = Math.sign(ball.y) * my; ball.vy *= -0.92; if (sp > 2) boing(150); }
    }
    ball.spin += (0.9 + Math.hypot(ball.vx, ball.vy) * 0.8) * dt;
    for (const l of letters){
      const dx = l.hx + l.x - ball.x, dy = l.hy + l.y - ball.y, d = Math.hypot(dx, dy), reach = ball.r + 0.42;
      if (d < reach && d > 0.001 && !reduced){
        const nx = dx / d, ny = dy / d, into = ball.vx * nx + ball.vy * ny;
        if (into > 0){
          if (!ball.held){ ball.vx -= 2 * into * nx; ball.vy -= 2 * into * ny; }
          kick(l, nx * into * 1.2, ny * into * 1.2, into > 0.8 ? 0.1 : 0.04);
        }
        ball.x = l.hx + l.x - nx * reach; ball.y = l.hy + l.y - ny * reach;
      }
      // springs home
      l.vx += (-90 * l.x - 7 * l.vx) * dt; l.x += l.vx * dt;
      l.vy += (-90 * l.y - 7 * l.vy) * dt; l.y += l.vy * dt;
      l.va += (-80 * l.a - 6 * l.va) * dt; l.a += l.va * dt;
      l.vs += (-160 * l.s - 9 * l.vs) * dt; l.s += l.vs * dt;
    }
  }
  function draw(t){
    for (const l of letters){
      const bob = reduced ? 0 : Math.sin(t * (Math.PI * 2 / 3) - l.i * 0.6);
      l.outer.position.set(l.hx + l.x, l.hy + l.y + bob * 0.045, l.z);
      l.outer.rotation.set(l.vy * 0.06, -l.vx * 0.08 + bob * 0.08, l.tilt + l.a);
      l.outer.scale.set(1 + l.s * 0.5, 1 - l.s * 0.35, 1 + l.s * 0.3);
    }
    smiley.position.set(ball.x, ball.y, 0.5);
    smiley.rotation.set(Math.sin(ball.spin * 0.7) * 0.25, Math.sin(ball.spin) * 0.75, Math.sin(ball.spin * 0.5) * 0.3);
    renderer.render(scene, camera);
  }

  layout();
  const sized = new ResizeObserver(layout);
  sized.observe(el);
  if (opts.record){
    // a seamless loop: the coin takes a set path and nudges what it passes
    return { loop(T){
      return (t) => {
        const u = (t / T) * Math.PI * 2;
        const px = Math.cos(u) * halfW * 0.6, py = Math.sin(u) * (wordH / 2 + 0.15);
        for (const l of letters){
          const dx = l.hx - px, dy = l.hy - py, d = Math.hypot(dx, dy);
          const push = Math.exp(-d * d / 0.7) * 0.34;
          l.x = dx / (d || 1) * push; l.y = dy / (d || 1) * push; l.a = dx * push * 0.3; l.s = push * 0.25;
        }
        ball.x = px; ball.y = py; ball.spin = u * 2;
        draw(t);
        return renderer.domElement.toDataURL('image/png');
      };
    } };
  }
  let prev = performance.now(), raf = 0;
  const frame = (now) => {
    const dt = Math.min(0.033, (now - prev) / 1000); prev = now;
    step(dt / 2, now / 1000); step(dt / 2, now / 1000); draw(now / 1000);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    destroy(){
      cancelAnimationFrame(raf);
      sized.disconnect();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
    snapshot(){
      // drawn and read in one go, so the buffer is still there; no bigger than it needs to be
      renderer.render(scene, camera);
      const from = renderer.domElement, k = Math.min(1, 1600 / from.width);
      const c = document.createElement('canvas'); c.width = from.width * k; c.height = from.height * k;
      const g = c.getContext('2d');
      g.fillStyle = '#1524d6'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(from, 0, 0, c.width, c.height);
      // JPEG: several times quicker to write than WebP, and this is a tap's wait
      return c.toDataURL('image/jpeg', 0.9);
    },
  };
}

window.__playWord = mount;
