// Canvas textures every scene can use: brick coursing, slate, clapboard,
// sash glass, a fanlight, door and garage panels. Values in the canvases are
// linear albedo (colour management is off), so 77 means 0.30. Snow on the
// roofs is laid on in the material (lights-on/materials.js), not here.
import * as THREE from 'three';

export function rng(seed){
  let a = seed >>> 0;
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function hash(n){ const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); }
function h2(x, y){ const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y){
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export const sstep = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export function canvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, repeat = true){
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  if (repeat){ t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}
export const c255 = v => Math.max(0, Math.min(255, Math.round(v * 255)));
export const rgb = (r, g, b) => `rgb(${c255(r)},${c255(g)},${c255(b)})`;

// 8 bricks (.36) by 16 courses (.17): 2.88 by 2.72 world units
export const BRICK_U = 2.88, BRICK_V = 2.72;
export function brickTexture(){
  // 1024 square so the coursing holds when the camera zooms right in: each
  // brick 128 by 64 with a recessed mortar joint, a little shading on its
  // lower edge, a few burnt headers and some speckle
  const W = 1024, H = 1024, c = canvas(W, H), g = c.getContext('2d');
  const r = rng(7);
  g.fillStyle = rgb(.36, .33, .31); g.fillRect(0, 0, W, H);
  const ch = H / 16, bw = W / 8;
  for (let row = 0; row < 16; row++){
    const off = (row % 2) * bw / 2;
    for (let k = -1; k < 9; k++){
      const t = .78 + .42 * r(), burnt = r() < .12 ? .7 : 1;
      const x = k * bw + off + 3, y = row * ch + 3, w = bw - 6, h = ch - 5;
      g.fillStyle = rgb(.30 * t * burnt, .09 * t * burnt * (.9 + .2 * r()), .06 * t * burnt);
      g.fillRect(x, y, w, h);
      // the joint's shadow under the brick above, a worn lighter top edge
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y, w, 3);
      g.fillStyle = 'rgba(255,220,200,.05)'; g.fillRect(x, y + h - 3, w, 3);
    }
  }
  // grain and speckle
  const id = g.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4){
    const n = (r() - .5) * 12 + (r() < .01 ? -18 : 0);
    d[i] += n; d[i + 1] += n * .4; d[i + 2] += n * .3;
  }
  g.putImageData(id, 0, 0);
  const t = tex(c);
  t.anisotropy = 8;
  return t;
}

// slate rows: 6 by 6 world units
export const SLATE = 6;
export function slateTexture(){
  const W = 512, c = canvas(W, W), g = c.getContext('2d');
  const r = rng(11);
  g.fillStyle = rgb(.02, .018, .018); g.fillRect(0, 0, W, W);
  const rh = 20;
  for (let y = 0; y < W; y += rh){
    let x = -r() * 30;
    while (x < W){
      const w = 22 + r() * 14, t = .7 + .6 * r();
      g.fillStyle = rgb(.05 * t, .045 * t, .045 * t * 1.05);
      g.fillRect(x + 1, y + 1, w - 2, rh - 2);
      x += w;
    }
  }
  return tex(c);
}

// clapboard: horizontal boards with a shadow line under each lap, white
// so the material's colour tints it. 4 by 4 world units, boards .2 apart
export const CLAP = 4;
export function clapboardTexture(){
  const W = 256, c = canvas(W, W), g = c.getContext('2d');
  const r = rng(5);
  g.fillStyle = rgb(.9, .9, .9); g.fillRect(0, 0, W, W);
  const n = 20, bh = W / n;
  for (let k = 0; k < n; k++){
    const t = .86 + .1 * r();
    g.fillStyle = rgb(t, t, t); g.fillRect(0, k * bh, W, bh);
    g.fillStyle = rgb(.55, .55, .58); g.fillRect(0, k * bh + bh - 2, W, 2);
    g.fillStyle = rgb(.98, .98, .98); g.fillRect(0, k * bh, W, 1);
  }
  return tex(c);
}
// sash glass: map (white bars on dark glass) and emissive mask (panes only)
// cols x rows panes per sash, sashes side by side
export function glassTextures(cols, rows, sashes = 1, arch = false){
  const pw = 32, ph = 32;
  const W = cols * pw * sashes, H = rows * ph;
  const make = (bar, pane) => {
    const c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = pane; g.fillRect(0, 0, W, H);
    g.fillStyle = bar;
    const fr = 6;
    g.fillRect(0, 0, W, fr); g.fillRect(0, H - fr, W, fr); g.fillRect(0, 0, fr, H); g.fillRect(W - fr, 0, fr, H);
    for (let s = 0; s < sashes; s++){
      const x0 = s * cols * pw;
      if (s > 0) g.fillRect(x0 - 4, 0, 8, H);
      for (let k = 1; k < cols; k++) g.fillRect(x0 + k * pw - 2, 0, 4, H);
    }
    for (let k = 1; k < rows; k++){
      const mid = rows % 2 === 0 && k === rows / 2;
      g.fillRect(0, k * ph - (mid ? 3.5 : 2), W, mid ? 7 : 4);
    }
    return c;
  };
  const map = tex(make(rgb(.8, .8, .78), rgb(.025, .03, .04)), false);
  const em = tex(make('#000', '#fff'), false);
  return { map, em };
}
export function fanlightTextures(){
  const W = 128, H = 64;
  const make = (bar, pane) => {
    const c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = bar; g.fillRect(0, 0, W, H);
    g.fillStyle = pane;
    g.beginPath(); g.arc(W / 2, H, H - 4, Math.PI, 0); g.fill();
    g.strokeStyle = bar; g.lineWidth = 3;
    for (let k = 1; k < 6; k++){
      const a = Math.PI + k * Math.PI / 6;
      g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2 + Math.cos(a) * H, H + Math.sin(a) * H); g.stroke();
    }
    g.beginPath(); g.arc(W / 2, H, 14, Math.PI, 0); g.fill(); g.stroke();
    return c;
  };
  return { map: tex(make(rgb(.8, .8, .78), rgb(.05, .06, .08)), false), em: tex(make('#000', '#fff'), false) };
}
export function garageTexture(){
  const c = canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = rgb(.78, .78, .76); g.fillRect(0, 0, 128, 128);
  g.fillStyle = rgb(.6, .6, .6);
  for (let k = 1; k < 4; k++) g.fillRect(0, k * 32 - 1, 128, 2);
  g.fillStyle = rgb(.7, .7, .69);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) g.fillRect(k * 32 + 5, r * 32 + 6, 22, 20);
  return tex(c, false);
}
// a six-panel front door: raised fields with a lit top-left bevel and a
// shadowed bottom-right, a brass knob, knocker and letter plate (no words)
export function doorTexture(){
  const W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = rgb(.015, .015, .016); g.fillRect(0, 0, W, H);
  // a faint grain down the stiles
  const r = rng(13);
  for (let i = 0; i < 260; i++){ const x = r() * W, y = r() * H; g.fillStyle = rgb(.022, .022, .024); g.fillRect(x, y, 1, 6 + r() * 20); }
  const panel = (x, y, w, h) => {
    const b = 7;
    g.fillStyle = rgb(.055, .055, .06);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - b, y + b); g.lineTo(x + b, y + b); g.lineTo(x + b, y + h - b); g.lineTo(x, y + h); g.fill();
    g.fillStyle = rgb(.004, .004, .005);
    g.beginPath(); g.moveTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x + b, y + h - b); g.lineTo(x + w - b, y + h - b); g.lineTo(x + w - b, y + b); g.lineTo(x + w, y); g.fill();
    g.fillStyle = rgb(.024, .024, .026); g.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
    g.strokeStyle = rgb(.04, .04, .044); g.lineWidth = 2; g.strokeRect(x + b + 6, y + b + 6, w - 2 * b - 12, h - 2 * b - 12);
  };
  for (const [x, y, w, h] of [[32, 32, 80, 144], [144, 32, 80, 144], [32, 216, 80, 120], [144, 216, 80, 120], [32, 368, 80, 112], [144, 368, 80, 112]]) panel(x, y, w, h);
  const brass = (x, y, rr) => {
    const gr = g.createRadialGradient(x - rr * .3, y - rr * .3, 0, x, y, rr);
    gr.addColorStop(0, rgb(.9, .7, .3)); gr.addColorStop(1, rgb(.3, .18, .05));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 2 * Math.PI); g.fill();
  };
  // the knob on the latch side, a knocker ring and a letter plate
  brass(214, 300, 9);
  g.strokeStyle = rgb(.6, .42, .14); g.lineWidth = 5; g.beginPath(); g.arc(128, 196, 13, 0, 2 * Math.PI); g.stroke();
  brass(128, 182, 6);
  g.fillStyle = rgb(.55, .38, .12); g.fillRect(100, 350, 56, 12);
  g.fillStyle = rgb(.12, .08, .03); g.fillRect(104, 354, 48, 4);
  const t = tex(c, false);
  t.anisotropy = 8;
  return t;
}
