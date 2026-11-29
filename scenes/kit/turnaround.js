// Turnaround sheets: one subject shown front, three-quarter, side and back in
// a row on a pale studio backdrop, drawn through the stage's dither pass, so
// the page can show every model on its own. Review-only: scripts/render-
// turnarounds.mjs bundles a scene's turnaround.js (which lists its subjects)
// and calls this offline in headless Chromium; nothing on the site loads it.
//
//   const ta = createTurnaround(canvas);
//   ta.render({
//     object,                 // a Group, origin on the ground, facing +z
//     angles: [0, PI / 4, PI / 2, PI],   // turns, left to right
//     width: 960, height: 320,           // the sheet in dots (height a max)
//     elev: .08,              // the camera's tilt down (radians)
//     layout: 'cells',        // 'cells': even centres; 'gaps': even gaps
//     beside,                 // optional prop that stands to the right of
//                             // every view without turning (a dustbin)
//     blob,                   // [w, d] of the soft contact shadow, local
//   });                       // → { width, height, scale } in dots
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
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x000000, opacity: .22 }));
  floor.receiveShadow = true;
  const hemi = new THREE.HemisphereLight(new THREE.Color(.6, .62, .66), new THREE.Color(.42, .39, .35), Math.PI);
  const key = new THREE.DirectionalLight(new THREE.Color(1.55, 1.5, 1.42), Math.PI);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.bias = -.0005; key.shadow.normalBias = .02;
  scene.add(floor, hemi, key, key.target);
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

  function render({ object, angles, width = 960, height = 320, elev = .08, layout = 'cells', beside = null, besideAt = .7, blob = null, pad = .06, light = [-1, 1.25, 1.05] }){
    const up = new THREE.Vector3(0, Math.cos(elev), -Math.sin(elev));
    const dir = new THREE.Vector3(0, -Math.sin(elev), -Math.cos(elev));
    // the turntable: the subject and its contact shadow turn together
    const table = new THREE.Group();
    table.add(object);
    if (blob){
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat);
      b.scale.set(blob[0], 1, blob[1]); b.position.y = .004; b.renderOrder = 1; b.userData.taSkip = true;
      table.add(b);
    }
    scene.add(table);
    object.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
    if (beside){
      scene.add(beside);
      beside.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
    }

    // measure each view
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
    const n = views.length;
    const yTop = Math.max(...views.map(w => w.e.y1)), yBot = Math.min(...views.map(w => w.e.y0));
    const tall = yTop - yBot;
    const mw = Math.max(...views.map(w => w.e.x1 - w.e.x0));
    const sumW = views.reduce((s, w) => s + w.e.x1 - w.e.x0, 0);
    // the scale: fit the tallest view in the height, and the row in the width
    const padY = height * pad * 1.6, padX = width * pad;
    const sH = (height - 2 * padY) / tall;
    const sW = layout === 'cells' ? (width - 2 * padX) / (n * mw * 1.08) : (width - 2 * padX) / (sumW * 1.1);
    const s = Math.min(sH, sW);
    // a sheet limited by its width comes in to fit its height
    const H = sW < sH ? Math.round(tall * s + 2 * padY) : height, W = width;
    // the centres of the views on the sheet, in dots
    let cx;
    if (layout === 'cells') cx = views.map((w, i) => W * (i + .5) / n - (w.e.x0 + w.e.x1) / 2 * s);
    else {
      const gap = (W - sumW * s) / (n + 1);
      let x = gap;
      cx = views.map(w => { const c = x - w.e.x0 * s; x += (w.e.x1 - w.e.x0) * s + gap; return c; });
    }
    const base = (H - tall * s) / 2 - yBot * s;   // the ground line, dots up from the bottom

    renderer.setSize(W, H, false);
    rt.setSize(W, H);
    postU.uR.value.set(W, H);
    // the camera sees the whole sheet; each view is the subject moved along x
    camera.left = 0; camera.right = W / s; camera.bottom = 0; camera.top = H / s;
    const T = new THREE.Vector3(0, 0, 0).addScaledVector(up, -base / s);
    camera.position.copy(T).addScaledVector(dir, -500);
    camera.up.copy(up);
    camera.lookAt(T.clone().add(dir));
    camera.near = 1; camera.far = 1000;
    camera.updateProjectionMatrix();

    const L = new THREE.Vector3(...light).normalize();
    const r = Math.max(tall, mw) * .9 + 1;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(new THREE.Color(...BACKDROP), 1);
    renderer.clear();
    views.forEach((w, i) => {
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
    });
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(postScene, postCam);
    scene.remove(table);
    if (beside) scene.remove(beside);
    return { width: W, height: H, scale: s };
  }

  return { renderer, render };
}
