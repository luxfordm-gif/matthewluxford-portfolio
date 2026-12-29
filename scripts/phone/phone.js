/* A studio-lit phone with a page on its screen, drawn in three.js.
   render-phone.mjs opens this in Chrome and saves a transparent PNG. Units are millimetres. */
import * as THREE from "three";

let W = 71.9, H = 150, D = 8.4, R = 13.2, N = 2.35;   // body: the iPhone, unless a shot says otherwise
const PIXEL = { W: 76.6, H: 156.2, R: 12.6, N: 2.12 }; // Pixel 10 Pro XL, a shade shorter so the recording fills it to the bottom
const FRAME = 1.25, BEZEL = 1.35;                     // metal lip, then black border
const rad = d => d * Math.PI / 180;

/* outline with continuous (squircle-ish) corners, inset by o */
function outline(o, seg = 40) {
  const hw = W / 2 - o, hh = H / 2 - o, r = Math.max(R - o, .5), n = N, p = [];
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      p.push([cx + r * Math.sign(c) * Math.abs(c) ** (2 / n), cy + r * Math.sign(s) * Math.abs(s) ** (2 / n)]);
    }
  };
  corner(hw - r, hh - r, 0); corner(-hw + r, hh - r, Math.PI / 2);
  corner(-hw + r, -hh + r, Math.PI); corner(hw - r, -hh + r, Math.PI * 1.5);
  return p;
}
/* skin a profile [[inset, z], …] round the outline */
function loft(profile) {
  const pos = [], idx = []; let n = 0;
  profile.forEach(([o, z]) => { const pts = outline(o); n = pts.length; pts.forEach(([x, y]) => pos.push(x, y, z)); });
  for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function face(o, z, uv) {
  const s = new THREE.Shape(outline(o).map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ShapeGeometry(s); g.translate(0, 0, z);
  if (uv) {
    const w = W - 2 * o, h = H - 2 * o, p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  }
  return g;
}
const fillet = (r, z0, dir) => Array.from({ length: 13 }, (_, i) => {
  const a = (i / 12) * Math.PI / 2; return [r - r * Math.cos(a), z0 + dir * (r * Math.sin(a))];
});

/* the light tent: soft boxes on black, seen only in reflections */
function studio(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x15161a);
  const box = (x, y, z, w, h, v, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(-9, 2, 3, 3.2, 14, 9); box(9, 1, 2, 2.2, 14, 7, 0xfff1e0);
  box(0, 10, 2, 12, 4, 7); box(0, -10, 3, 12, 2, 1.6, 0xffe2c4);
  box(-5, 3, -9, 5, 10, 2.4); box(6, 0, 9, 1.4, 12, 1.3);
  return new THREE.PMREMGenerator(renderer).fromScene(s, .025).texture;
}

/* status bar + page + home bar, as the phone would show it */
async function screenTexture({ page, top, topInk, base, device }) {
  const pixel = device === "pixel";
  const w = 1206, h = Math.round(w * (H - 2 * (FRAME + BEZEL)) / (W - 2 * (FRAME + BEZEL)));
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
  const img = new Image(); img.src = page; await img.decode();
  const bar = pixel ? 200 : 165, ph = Math.round(w * img.height / img.width);
  x.fillStyle = base; x.fillRect(0, 0, w, h); x.fillStyle = top; x.fillRect(0, 0, w, bar + 1);
  x.imageSmoothingQuality = "high"; x.drawImage(img, 0, bar, w, ph);
  x.fillStyle = topInk; x.strokeStyle = topInk;
  x.save(); if (pixel) x.translate(0, 8);           // the Pixel's status bar sits a touch lower
  x.font = "600 51px -apple-system, 'SF Pro Text', Inter, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("9:41", 200, 98);
  for (let i = 0; i < 4; i++) { const bh = 14 + i * 8; x.beginPath(); x.roundRect(918 + i * 15, 117 - bh, 10, bh, 3); x.fill(); }
  x.lineWidth = 7.5; x.lineCap = "butt";
  [12, 23, 34].forEach(r => { x.beginPath(); x.arc(1018, 116, r, rad(-133), rad(-47)); x.stroke(); }); x.beginPath(); x.arc(1018, 112, 5, 0, 7); x.fill();
  x.globalAlpha = .45; x.lineWidth = 3; x.beginPath(); x.roundRect(1060, 80, 74, 37, 12); x.stroke(); x.beginPath(); x.roundRect(1138, 92, 5, 13, 2); x.fill();
  x.globalAlpha = 1; x.beginPath(); x.roundRect(1066, 86, 62, 25, 7); x.fill();
  x.restore();
  if (pixel) {                                        // punch-hole camera; the recording brings its own gesture bar
    x.fillStyle = "#000"; x.beginPath(); x.arc(w / 2, 104, 36, 0, 7); x.fill();
    const l = x.createRadialGradient(w / 2 - 6, 98, 2, w / 2, 104, 24);
    l.addColorStop(0, "#26304a"); l.addColorStop(.5, "#0d1220"); l.addColorStop(1, "#050506");
    x.fillStyle = l; x.beginPath(); x.arc(w / 2, 104, 22, 0, 7); x.fill();
  } else {
    x.fillStyle = "#000"; x.beginPath(); x.roundRect(w / 2 - 188, 42, 376, 111, 56); x.fill();
    const lens = x.createRadialGradient(w / 2 + 130, 95, 2, w / 2 + 132, 98, 26);
    lens.addColorStop(0, "#26304a"); lens.addColorStop(.45, "#0d1220"); lens.addColorStop(1, "#050506");
    x.fillStyle = lens; x.beginPath(); x.arc(w / 2 + 132, 98, 25, 0, 7); x.fill();
    x.fillStyle = "rgba(0,0,0,.88)"; x.beginPath(); x.roundRect(w / 2 - 208, h - 39, 416, 15, 8); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

window.renderPhone = async o => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(o.width, o.height, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = o.exposure ?? .82;
  document.body.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.environment = studio(renderer);
  const pixel = o.device === "pixel";
  if (pixel) ({ W, H, R, N } = PIXEL);
  const phone = new THREE.Group(); scene.add(phone);
  const metal = new THREE.MeshPhysicalMaterial({ color: o.metal ?? 0xb9b4ab, metalness: 1, roughness: .27, clearcoat: .25, clearcoatRoughness: .3 });
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: .12, metalness: 0, clearcoat: 1, clearcoatRoughness: .04 });
  const add = (g, m) => { const k = new THREE.Mesh(g, m); phone.add(k); return k; };
  const z = D / 2, f = 1.15;
  add(loft([...fillet(f, -(z - f), -1).reverse(), ...fillet(f, z - f, 1)]), metal);
  add(loft([[f, z], [f + .12, z + .22], [f + .4, z + .34]]), dark);                 // the glass edge
  add(face(f + .4, z + .34), dark);
  add(face(f, -z), metal).material = Object.assign(metal.clone(), { side: THREE.DoubleSide });
  const lit = new THREE.MeshBasicMaterial({ map: await screenTexture(o), toneMapped: false });
  add(face(FRAME + BEZEL, z + .36, true), lit);
  /* a whisper of the studio on the glass */
  add(face(f + .4, z + .4), new THREE.MeshPhysicalMaterial({ color: 0, roughness: .06, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, envMapIntensity: 2.5 }));
  const button = (side, y, len) => {
    const s = new THREE.Shape(), r = 1.15; s.absarc(0, len / 2 - r, r, 0, Math.PI); s.absarc(0, -len / 2 + r, r, Math.PI, Math.PI * 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelSize: .16, bevelThickness: .16, bevelSegments: 5, curveSegments: 20 });
    g.rotateY(side * Math.PI / 2); g.translate(side * (W / 2 - .02), y, 0); add(g, metal);
  };
  if (pixel) { button(1, 37, 12); button(1, 13, 24); }          // power above volume, both on the right
  else { button(-1, 41, 7); button(-1, 27.5, 11.5); button(-1, 13, 11.5); button(1, 23, 18); }
  const band = new THREE.MeshStandardMaterial({ color: 0x77736c, metalness: .2, roughness: .5 });
  [[-1, H * .373], [1, H * .373], [-1, -H * .373], [1, -H * .373]].forEach(([s, y]) => { const g = new THREE.BoxGeometry(.04, .95, D - 2 * f); g.translate(s * (W / 2 + .01), y, 0); add(g, band); });
  phone.rotation.set(rad(o.pitch ?? 0), rad(o.yaw ?? 0), rad(o.roll ?? 0), "ZYX");
  const cam = new THREE.PerspectiveCamera(16, o.width / o.height, 10, 3000); cam.position.z = 172 / 2 / Math.tan(rad(8));
  renderer.render(scene, cam); return renderer.domElement.toDataURL("image/png");
};
window.phoneReady = true;
