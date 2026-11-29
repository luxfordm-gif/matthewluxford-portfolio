// The sky dome: a big inside-out sphere that follows the camera, drawn first.
import * as THREE from 'three';
import { skyVert, skyFrag } from './shaders.js';

export function createSky(){
  const uniforms = {
    uR: { value: new THREE.Vector2() }, uOff: { value: new THREE.Vector2() }, uZ: { value: 1 }, uT: { value: 0 }, uHz: { value: 0 }, uStars: { value: 0 },
    uTop: { value: new THREE.Color() }, uHzc: { value: new THREE.Color() }, uWoods: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() },
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16),
    new THREE.ShaderMaterial({ uniforms, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return {
    mesh, uniforms,
    // keys from tod.js lightKeys()
    update(k, t){
      uniforms.uT.value = t; uniforms.uStars.value = k.stars;
      uniforms.uSun.value.set(...k.sun); uniforms.uSunC.value.set(...k.sunC); uniforms.uMoon.value.set(...k.moon);
      uniforms.uTop.value.setRGB(...k.skyTop);
      uniforms.uHzc.value.setRGB(...k.skyHz);
      uniforms.uWoods.value.setRGB(...k.woods);
    },
    // after the camera moves: where the horizon sits in the picture; view
    // is the zoomed window ({ zoom, cx, cy }, 0..1 of the frame, y down)
    place(camera, focal, w, h, view = null){
      uniforms.uR.value.set(w, h);
      const z = view ? view.zoom : 1, cx = view ? view.cx : .5, cy = view ? view.cy : .5;
      uniforms.uZ.value = z;
      uniforms.uOff.value.set((cx - .5 / z) * w, (1 - cy - .5 / z) * h);
      mesh.position.copy(camera.position);
      const fw = new THREE.Vector3(); camera.getWorldDirection(fw);
      const rt = new THREE.Vector3(-fw.z, 0, fw.x).normalize();
      const up = new THREE.Vector3().crossVectors(rt, fw);
      uniforms.uHz.value = -focal * fw.y / up.y;
    },
  };
}
