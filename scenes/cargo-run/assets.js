// Cargo Run: photo textures and plant models, CC0 from polyhaven.com, baked by scripts/cargo-assets/.
import * as THREE from 'three';

const AT = '/assets/playground/cargo-run/';

export async function loadAssets() {
  const loader = new THREE.TextureLoader();
  const tex = async (name, { repeat = false, linear = false, model = false } = {}) => {
    const t = await loader.loadAsync(`${AT}${name}.webp`);
    if (!linear) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat || model) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (model) t.flipY = false;
    t.anisotropy = 4;
    return t;
  };
  const tiled = { repeat: true }, bumps = { repeat: true, linear: true }, skin = { model: true };
  const names = {
    ground: tiled, 'ground-n': bumps, leafmud: tiled, plank: tiled, 'plank-n': bumps, moss: tiled, bark: tiled, cliff: tiled, 'cliff-n': bumps,
    rock: skin, crate: skin, fern: skin, nettle: skin, bush: {}, spray: {},
  };
  const [maps, parts, bin] = await Promise.all([
    Promise.all(Object.entries(names).map(async ([n, o]) => [n, await tex(n, o)])),
    fetch(`${AT}models.json`).then((r) => r.json()),
    fetch(`${AT}models.bin`).then((r) => r.arrayBuffer()),
  ]);
  const geo = {};
  for (const [name, m] of Object.entries(parts)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, m.pos, m.verts * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin, m.uv, m.verts * 2), 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, m.idx, m.count), 1));
    g.computeVertexNormals();
    g.computeBoundingBox();
    geo[name] = g;
  }
  // the fern card atlas is read the other way up when it's used as a flat frond
  const frond = maps.find(([n]) => n === 'fern')[1].clone();
  frond.flipY = true;
  frond.needsUpdate = true;
  return { ...Object.fromEntries(maps), frond, geo };
}
