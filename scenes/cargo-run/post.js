// Cargo Run: the picture is drawn in HDR, then given its bloom, sunbeams,
// warm ACES grade and vignette.
import * as THREE from 'three';

const VERT = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export function createPost(renderer) {
  const opts = { type: THREE.HalfFloatType, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const a = new THREE.WebGLRenderTarget(4, 4, opts), b = new THREE.WebGLRenderTarget(4, 4, opts), rays = new THREE.WebGLRenderTarget(4, 4, opts);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  scene.add(quad);
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });

  const bright = pass({ t: { value: main.texture } }, `uniform sampler2D t; varying vec2 vU;
    void main(){ vec3 c = texture2D(t, vU).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.05, 2.6, l), 1.); }`);
  const blur = pass({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; varying vec2 vU;
    void main(){ vec3 c = texture2D(t, vU).rgb * .227;
      c += (texture2D(t, vU + d * 1.38).rgb + texture2D(t, vU - d * 1.38).rgb) * .316;
      c += (texture2D(t, vU + d * 3.23).rgb + texture2D(t, vU - d * 3.23).rgb) * .07;
      gl_FragColor = vec4(c, 1.); }`);
  // light smeared away from the sun: the shafts between the trunks
  const shaft = pass({ t: { value: a.texture }, sun: { value: new THREE.Vector2(0.5, 0.8) } }, `uniform sampler2D t; uniform vec2 sun; varying vec2 vU;
    void main(){ vec2 step = (sun - vU) / 28.; vec2 p = vU; vec3 c = vec3(0.); float w = 1.;
      for (int i = 0; i < 28; i++) { p += step; c += texture2D(t, p).rgb * w; w *= .94; }
      gl_FragColor = vec4(c / 13., 1.); }`);
  const finish = pass({ t: { value: main.texture }, bloom: { value: a.texture }, rays: { value: rays.texture }, amount: { value: 1 } }, `
    uniform sampler2D t, bloom, rays; uniform float amount; varying vec2 vU;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){
      vec3 c = texture2D(t, vU).rgb;
      c += (texture2D(bloom, vU).rgb * .32 + texture2D(rays, vU).rgb * vec3(1., .78, .42) * .22) * amount;
      c = aces(c * .72);
      float l = dot(c, vec3(.299, .587, .114));
      c = mix(vec3(l), c, .96);
      c = mix(c, c * c * (3. - 2. * c), .16);
      c *= mix(vec3(.97, 1., 1.03), vec3(1.035, 1.01, .95), smoothstep(.1, .7, l));
      vec2 q = vU - .5;
      c *= 1. - dot(q, q) * .42;
      gl_FragColor = vec4(pow(max(c, 0.), vec3(1. / 2.2)), 1.);
    }`);

  const run = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const sunAt = new THREE.Vector3();

  return {
    size(w, h) {
      main.setSize(w, h);
      for (const t of [a, b, rays]) t.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    },
    render(world, camera, sunDir) {
      renderer.setRenderTarget(main);
      renderer.render(world, camera);
      run(bright, a);
      for (const k of [1, 2]) {
        blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(k / a.width, 0); run(blur, b);
        blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, k / a.height); run(blur, a);
      }
      sunAt.copy(sunDir).multiplyScalar(100).add(camera.position).project(camera);
      shaft.uniforms.sun.value.set(sunAt.x * 0.5 + 0.5, sunAt.y * 0.5 + 0.5);
      run(shaft, rays);
      run(finish, null);
    },
  };
}
