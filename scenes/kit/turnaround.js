// Turnaround sheets: one subject shown front, three-quarter, side and back in
// a row on a pale studio backdrop, drawn through the stage's dither pass, so
// the page can show every model on its own. Review-only: scripts/render-
// turnarounds.mjs bundles a scene's turnaround.js (which lists its subjects)
// and calls this offline in headless Chromium; nothing on the site loads it.
//
//   const ta = createTurnaround(canvas);
//   const m = ta.measure({ object, angles, elev, beside });  // world units
//   const scale = ta.fit(m, { width, height, fill, layout });
//   ta.render({
//     object,                 // a Group, origin on the ground, facing +z
//     angles: [0, PI / 4, PI / 2, PI],   // turns, left to right
//     width: 960, height: 480,           // the sheet in dots, always filled
//     rows: 1,                // 2 stacks the views two by two, for long
//                             // subjects (a van, a house) in the same frame
//     scale,                  // dots a world unit: one per group of sheets
//                             // (else fitted to this subject alone)
//     fill: .62,              // the tallest view's share of its row's height
//     cellFill: .84,          // 'cells': the widest view's share of a cell
//     floor,                  // the ground line, dots up from the bottom
//                             // (one per group; else the subject's centred)
//     elev: .08,              // the camera's tilt down (radians)
//     layout: 'cells',        // 'cells': even centres; 'gaps': even gaps,
//                             // the side margins the same as the gaps
//     beside,                 // optional prop that stands to the right of
//                             // every view without turning (a dustbin)
//     blob,                   // [w, d] of the soft contact shadow, local
//   });                       // → { width, height, scale, floor, box }
//
// Every view of a sheet is at one scale with its feet (or wheels) on one
// line. The camera is orthographic, a little above, so nothing shrinks with
// depth. The light is a soft neutral key from the front left (it stays put
// while the subject turns, like a studio), a sky fill, a light ground shadow.
// The dither is the stage's own post pass at full colour, minus the falling
// snow.
import * as THREE from 'three';
import { postVert, postFrag } from './shaders.js';

// the backdrop: a warm studio grey (linear, before the post pass tone maps
// it), set just over one of the dither's levels so it lies flat with a
// sparse speckle instead of a cross-hatch
const BACKDROP = [.718, .69, .642];

export function createTurnaround(canvas){
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;

  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true });
  const postU = { tScene: { value: rt.texture }, uR: { value: new THREE.Vector2() }, uT: { value: 0 }, uC: { value: 1 }, uP: { value: 0 }, K2: { value: 0 }, uSnowC: { value: new THREE.Color() } };
  // no falling snow on a model sheet
  const frag = postFrag.replace('snowfall(fc) * .9', '0.');
  const post = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
    new THREE.ShaderMaterial({ uniforms: postU, vertexShader: postVert, fragmentShader: frag, depthTest: false, depthWrite: false }));
  post.frustumCulled = false;
  const postScene = new THREE.Scene(); postScene.add(post);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // the studio: a floor that only takes shadows, a sky fill with a warm
  // bounce off the floor, and the key
  const scene = new THREE.Scene();
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x000000, opacity: .22 }));
  floorMesh.receiveShadow = true;
  const hemi = new THREE.HemisphereLight(new THREE.Color(.6, .62, .66), new THREE.Color(.42, .39, .35), Math.PI);
  const key = new THREE.DirectionalLight(new THREE.Color(1.55, 1.5, 1.42), Math.PI);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.bias = -.0005; key.shadow.normalBias = .02;
  scene.add(floorMesh, hemi, key, key.target);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 2000);

  // a soft dark ellipse under the subject, where it meets the floor
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: blobTex, transparent: true, opacity: .2, depthWrite: false });

  const v = new THREE.Vector3();
  // the extent of an object on the sheet, in world units: x across, y up the
  // camera's up (so a point on the ground at the origin is 0, 0)
  function extent(obj, up){
    obj.updateMatrixWorld(true);
    const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    obj.traverse(o => {
      if (!o.isMesh || !o.visible || o.userData.taSkip) return;
      let vis = true;
      for (let p = o; p; p = p.parent) if (!p.visible){ vis = false; break; }
      if (!vis) return;
      const pos = o.geometry.attributes.position;
      const im = o.isInstancedMesh ? o : null, m = new THREE.Matrix4();
      const n = im ? im.count : 1;
      for (let k = 0; k < n; k++){
        if (im){ im.getMatrixAt(k, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
        for (let j = 0; j < pos.count; j++){
          v.fromBufferAttribute(pos, j).applyMatrix4(m);
          const y = v.y * up.y + v.z * up.z;
          if (v.x < e.x0) e.x0 = v.x; if (v.x > e.x1) e.x1 = v.x;
          if (y < e.y0) e.y0 = y; if (y > e.y1) e.y1 = y;
        }
      }
    });
    return e;
  }

  // the turntable: the subject and its contact shadow turn together
  function turntable(object, blob){
    const table = new THREE.Group();
    table.add(object);
    if (blob){
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat);
      b.scale.set(blob[0], 1, blob[1]); b.position.y = .004; b.renderOrder = 1; b.userData.taSkip = true;
      table.add(b);
    }
    return table;
  }

  // measure(opts): each view's extent and the row's, in world units, at the
  // sheet's camera tilt. A scene's sheet list uses it to pick one scale for
  // a group of subjects (all the people, all the vehicles) before drawing.
  function measure({ object, angles, elev = .08, beside = null, besideAt = .7 }){
    const up = new THREE.Vector3(0, Math.cos(elev), -Math.sin(elev));
    const table = turntable(object, null);
    const views = angles.map(a => {
      table.rotation.y = a;
      table.position.set(0, 0, 0);
      const e = extent(table, up);
      let ex = e;
      if (beside){
        beside.position.set(e.x1 + besideAt, 0, 0);
        const b = extent(beside, up);
        ex = { x0: e.x0, x1: Math.max(e.x1, b.x1), y0: Math.min(e.y0, b.y0), y1: Math.max(e.y1, b.y1) };
      }
      return { a, e: ex, bx: beside ? e.x1 + besideAt : 0 };
    });
    table.remove(object);
    const yTop = Math.max(...views.map(w => w.e.y1)), yBot = Math.min(...views.map(w => w.e.y0));
    return {
      views, yTop, yBot, tall: yTop - yBot, n: views.length,
      maxW: Math.max(...views.map(w => w.e.x1 - w.e.x0)),
      sumW: views.reduce((s, w) => s + w.e.x1 - w.e.x0, 0),
    };
  }

  // the views split into rows, top row first: [[0, 1], [2, 3]] for two
  const split = (views, rows) => {
    const k = Math.ceil(views.length / rows), out = [];
    for (let i = 0; i < views.length; i += k) out.push(views.slice(i, i + k));
    return out;
  };
  const rowW = row => row.reduce((s, w) => s + w.e.x1 - w.e.x0, 0);

  // fit(m, opts): the largest scale (dots a world unit) that keeps a
  // measured subject inside a width × height sheet. With rows > 1 the views
  // stack in rows (a long subject, the van, the house), each row a band of
  // height / rows. The tallest view takes `fill` of its band, the rest split
  // above and below; for 'gaps' the side margins and the gaps between views
  // are at least that top margin, for 'cells' the widest view takes at most
  // `cellFill` of its cell.
  function fit(m, { width = 960, height = 480, rows = 1, fill = .62, layout = 'cells', cellFill = .84 } = {}){
    const band = height / rows;
    const sH = fill * band / m.tall;
    const margin = (1 - fill) / 2 * band;
    const sW = Math.min(...split(m.views, rows).map(row => layout === 'cells'
      ? width * cellFill / (row.length * m.maxW)
      : (width - (row.length + 1) * margin) / rowW(row)));
    return Math.min(sH, sW);
  }

  // render(opts): draws the sheet at exactly width × height dots, the one
  // backdrop over all of it
  function render({ object, angles, width = 960, height = 480, rows = 1, scale = 0, fill = .62, cellFill = .84, floor = null, elev = .08, layout = 'cells', beside = null, besideAt = .7, blob = null, light = [-1, 1.25, 1.05] }){
    const up = new THREE.Vector3(0, Math.cos(elev), -Math.sin(elev));
    const dir = new THREE.Vector3(0, -Math.sin(elev), -Math.cos(elev));
    const m = measure({ object, angles, elev, beside, besideAt });
    const { views, yBot, tall, maxW: mw } = m;
    const s = scale || fit(m, { width, height, rows, fill, layout, cellFill });
    const W = width, H = height, band = H / rows;
    const table = turntable(object, blob);
    scene.add(table);
    object.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
    if (beside){
      scene.add(beside);
      beside.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
    }
    // the ground line, dots up from the bottom of each band: every row
    // stands on the same line
    const base = floor != null ? floor : (band - tall * s) / 2 - yBot * s;

    renderer.setSize(W, H, false);
    rt.setSize(W, H);
    postU.uR.value.set(W, H);
    renderer.setRenderTarget(rt);
    renderer.setClearColor(new THREE.Color(...BACKDROP), 1);
    renderer.clear();
    // each band's camera sees that band; each view is the subject moved
    // along x
    camera.left = 0; camera.right = W / s; camera.bottom = 0; camera.top = band / s;
    const T = new THREE.Vector3(0, 0, 0).addScaledVector(up, -base / s);
    camera.position.copy(T).addScaledVector(dir, -500);
    camera.up.copy(up);
    camera.lookAt(T.clone().add(dir));
    camera.near = 1; camera.far = 1000;
    camera.updateProjectionMatrix();

    const L = new THREE.Vector3(...light).normalize();
    const r = Math.max(tall, mw) * .9 + 1;
    const box = { left: Infinity, right: Infinity, top: Infinity, bottom: Infinity };
    split(views, rows).forEach((row, ri) => {
      const k = row.length;
      // the centres of the views in the row, in dots: even cells, or even
      // gaps with the side margins the same as the gaps
      let cx;
      if (layout === 'cells') cx = row.map((w, i) => W * (i + .5) / k - (w.e.x0 + w.e.x1) / 2 * s);
      else {
        const gap = (W - rowW(row) * s) / (k + 1);
        let x = gap;
        cx = row.map(w => { const c = x - w.e.x0 * s; x += (w.e.x1 - w.e.x0) * s + gap; return c; });
      }
      rt.viewport.set(0, (rows - 1 - ri) * band, W, band);
      renderer.setRenderTarget(rt);
      row.forEach((w, i) => {
        const x = cx[i] / s;
        table.rotation.y = w.a;
        table.position.set(x, 0, 0);
        if (beside) beside.position.set(x + w.bx, 0, 0);
        key.target.position.set(x, 0, 0);
        key.position.set(x + L.x * 60, L.y * 60, L.z * 60);
        Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 140 });
        key.shadow.camera.updateProjectionMatrix();
        renderer.clearDepth();
        renderer.render(scene, camera);
        // the margins round the subject, in dots, for the render log
        box.left = Math.min(box.left, Math.round(cx[i] + w.e.x0 * s));
        box.right = Math.min(box.right, Math.round(W - cx[i] - w.e.x1 * s));
      });
    });
    box.top = Math.round(band - base - m.yTop * s);
    box.bottom = Math.round(base + yBot * s);
    rt.viewport.set(0, 0, W, H);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(postScene, postCam);
    scene.remove(table);
    if (beside) scene.remove(beside);
    return { width: W, height: H, scale: s, floor: base, box };
  }

  return { renderer, render, measure, fit };
}
