// Runs in headless Chrome (see run.mjs): turns the Poly Haven plants into leaf cards and light meshes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SimplifyModifier } from 'three/examples/jsm/modifiers/SimplifyModifier.js';

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// diffuse with its mask as alpha
async function cutout(id) {
  const [d, a] = await Promise.all([image(`${id}/textures/${id}_diff_1k.jpg`), image(`${id}/alpha.png`)]);
  const c = canvas(1024, 1024), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(a, 0, 0, 1024, 1024);
  const mask = g.getImageData(0, 0, 1024, 1024).data;
  g.drawImage(d, 0, 0, 1024, 1024);
  const px = g.getImageData(0, 0, 1024, 1024);
  for (let i = 0; i < mask.length; i += 4) px.data[i + 3] = mask[i];
  g.putImageData(px, 0, 0);
  return { rgba: c, diffuse: d };
}

async function meshes(id) {
  const gltf = await new GLTFLoader().loadAsync(`${id}/${id}.gltf`);
  gltf.scene.updateMatrixWorld(true);
  const out = {};
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    g.computeBoundingBox();
    const b = g.boundingBox;
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    out[o.name] = g;
  });
  return out;
}

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });

// a plant seen side on, on a clear background
async function portrait(id, w) {
  const all = Object.values(await meshes(id));
  const tex = new THREE.CanvasTexture((await cutout(id)).rgba);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  const scene = new THREE.Scene(), mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  const box = new THREE.Box3();
  for (const g of all) { const m = new THREE.Mesh(g, mat); scene.add(m); box.expandByObject(m); }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445522, 2.4));
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.6);
  sun.position.set(0.3, 1, 0.6);
  scene.add(sun);
  const size = box.getSize(new THREE.Vector3());
  const h = Math.round((w * size.y) / size.x);
  const cam = new THREE.OrthographicCamera(box.min.x, box.max.x, box.max.y, box.min.y, -10, 10);
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, cam);
  const c = canvas(w, h);
  c.getContext('2d').drawImage(renderer.domElement, 0, 0);
  return c;
}

// push leaf colour out under the clear pixels, so edges don't go dark when shrunk
function bleed(c) {
  const under = canvas(c.width, c.height), g = under.getContext('2d');
  for (const k of [32, 16, 8, 4, 2, 1]) for (const [x, y] of [[-k, 0], [k, 0], [0, -k], [0, k]]) g.drawImage(c, x, y);
  const a = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  const b = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < a.data.length; i += 4) if (a.data[i + 3] < 128) { a.data[i] = b.data[i]; a.data[i + 1] = b.data[i + 1]; a.data[i + 2] = b.data[i + 2]; }
  const out = canvas(c.width, c.height);
  out.getContext('2d').putImageData(a, 0, 0);
  return out;
}

window.bake = async () => {
  const images = {}, parts = {}, chunks = [];
  let offset = 0;
  const put = (arr) => { const at = offset; chunks.push(arr); offset += arr.byteLength; if (offset % 4) { const pad = new Uint8Array(4 - (offset % 4)); chunks.push(pad); offset += pad.length; } return at; };
  const keep = (name, g, simplifyTo) => {
    if (simplifyTo) {
      const n = g.attributes.position.count;
      g.deleteAttribute('normal');
      g.deleteAttribute('tangent');
      if (n > simplifyTo) g = new SimplifyModifier().modify(g, n - simplifyTo);
    }
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const pos = new Float32Array(g.attributes.position.array), uv = new Float32Array(g.attributes.uv.array), idx = new Uint16Array(g.index.array);
    parts[name] = { verts: pos.length / 3, pos: put(pos), uv: put(uv), idx: put(idx), count: idx.length };
  };

  const fern = await meshes('fern_02'), nettle = await meshes('nettle_plant'), rock = await meshes('rock_moss_set_01'), crate = await meshes('wooden_crate_02');
  keep('fernA', fern.fern_02_a); keep('fernD', fern.fern_02_d);
  keep('nettleA', nettle.nettle_plant_small_a_LOD0); keep('nettleB', nettle.nettle_plant_small_b_LOD0);
  keep('rockA', rock.rock_moss_set_01_rock03, 800); keep('rockB', rock.rock_moss_set_01_rock06, 800);
  keep('crate', crate.wooden_crate_02_crate, 900); keep('lid', crate.wooden_crate_02_lid);

  const png = (c) => c.toDataURL('image/png');
  images.fern = png(bleed((await cutout('fern_02')).rgba));
  images.nettle = png(bleed((await cutout('nettle_plant')).rgba));
  const hedge = await portrait('shrub_01', 2048), bush = await portrait('shrub_04', 1024);
  images.hedge = png(bleed(hedge));
  images.bush = png(bleed(bush));
  // a thick clump of real leaves, for the canopy
  const spray = canvas(512, 512), g = spray.getContext('2d');
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4, d = i < 5 ? i * 12 : 40 + ((i * 53) % 85), w = 250 + ((i * 71) % 90), h = (w * bush.height) / bush.width;
    g.save();
    g.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d);
    g.rotate(a + 1.57);
    g.filter = `brightness(${0.65 + ((i * 29) % 50) / 100})`;
    g.drawImage(bush, -w / 2, -h * 0.55, w, h);
    g.restore();
  }
  images.spray = png(bleed(spray));

  const bin = new Uint8Array(offset);
  let at = 0;
  for (const c of chunks) { bin.set(new Uint8Array(c.buffer, c.byteOffset, c.byteLength), at); at += c.byteLength; }
  let s = '';
  for (let i = 0; i < bin.length; i += 0x8000) s += String.fromCharCode(...bin.subarray(i, i + 0x8000));
  return { images, parts, bin: btoa(s) };
};
