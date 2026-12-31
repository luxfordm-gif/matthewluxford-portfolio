// Cargo Run: the textures painted in code (the photographs are loaded by assets.js).
import * as THREE from 'three';
import { rng } from './sim.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// tileable value noise, 0..1
function noise(size, cells, seed) {
  const r = rng(seed), g = Array.from({ length: cells * cells }, r);
  const at = (i, j) => g[((j + cells) % cells) * cells + ((i + cells) % cells)];
  return (x, y) => {
    const u = (x / size) * cells, v = (y / size) * cells, i = Math.floor(u), j = Math.floor(v);
    const a = (u - i) * (u - i) * (3 - 2 * (u - i)), b = (v - j) * (v - j) * (3 - 2 * (v - j));
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}

function tex(c, { repeat = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// soil: a brightness map (tinted by the vertex colours) and the bumps to match
export function soil() {
  const S = 512, h = new Float32Array(S * S);
  const a = noise(S, 8, 1), b = noise(S, 32, 2), c = noise(S, 128, 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = a(x, y) * 0.5 + b(x, y) * 0.35 + c(x, y) * 0.15;
  // pebbles and fallen leaves pressed into it
  const r = rng(4), stamp = (cx, cy, rx, ry, turn, height) => {
    const co = Math.cos(turn), si = Math.sin(turn), m = Math.ceil(Math.max(rx, ry));
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      const u = (i * co + j * si) / rx, v = (-i * si + j * co) / ry, ang = Math.atan2(v, u);
      const lump = 1 + 0.12 * Math.sin(ang * 3 + turn * 5) + 0.08 * Math.sin(ang * 7 + rx * 3), q = 1 - (u * u + v * v) * lump * lump;
      if (q <= 0) continue;
      const k = ((cy + j + S) % S) * S + ((cx + i + S) % S);
      h[k] = Math.max(h[k], 0.45 + Math.sqrt(q) * height);
    }
  };
  for (let i = 0; i < 700; i++) { const s = 2 + r() * r() * 9; stamp((r() * S) | 0, (r() * S) | 0, s, s * (0.6 + r() * 0.4), r() * 3, 0.45); }
  for (let i = 0; i < 260; i++) stamp((r() * S) | 0, (r() * S) | 0, 9 + r() * 9, 3 + r() * 3, r() * 3, 0.2);
  const col = canvas(S, S), nor = canvas(S, S);
  const ci = col.getContext('2d').createImageData(S, S), ni = nor.getContext('2d').createImageData(S, S);
  const at = (x, y) => h[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = (y * S + x) * 4, v = Math.min(255, 70 + at(x, y) * 235);
    ci.data.set([v, v, v, 255], k);
    const n = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * 3.2, (at(x, y + 1) - at(x, y - 1)) * 3.2, 1).normalize();
    ni.data.set([n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128, 255], k);
  }
  col.getContext('2d').putImageData(ci, 0, 0);
  nor.getContext('2d').putImageData(ni, 0, 0);
  return { map: tex(col, { repeat: true }), normal: tex(nor, { repeat: true, srgb: false }) };
}

function blade(g, x, y, len, wide, turn, light, dark, veins = true) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  const grad = g.createLinearGradient(-wide, 0, wide, -len);
  grad.addColorStop(0, dark);
  grad.addColorStop(1, light);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(wide, -len * 0.2, wide * 0.8, -len * 0.7, 0, -len);
  g.bezierCurveTo(-wide * 0.8, -len * 0.7, -wide, -len * 0.2, 0, 0);
  g.fill();
  if (veins) {
    g.strokeStyle = 'rgba(190,205,140,.4)';
    g.lineWidth = Math.max(1, wide * 0.07);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.93); g.stroke();
    g.lineWidth = 1;
    for (let i = 1; i < 7; i++) for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(0, -len * i * 0.12); g.lineTo(s * wide * 0.6, -len * (i * 0.12 + 0.12)); g.stroke();
    }
  }
  // ragged edges, holes and browning, so no two leaves are clean
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < len / 14; i++) {
    g.fillStyle = i % 5 ? 'rgba(20,40,14,.16)' : 'rgba(150,112,40,.4)';
    g.beginPath(); g.ellipse((Math.random() - 0.5) * wide, -Math.random() * len, 1 + Math.random() * wide * 0.16, 1 + Math.random() * wide * 0.1, Math.random() * 3, 0, 7); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  g.restore();
}

const GREENS = [['#7c9a50', '#34552c'], ['#93a85a', '#425f2e'], ['#5f8448', '#203d24'], ['#a7b46a', '#56692f'], ['#8c8f4a', '#4d4a22']];

// one card each: a big broad leaf, a fern frond, a clump of grass, a spray of canopy leaves
export function foliage() {
  const r = rng(9), pick = () => GREENS[(r() * GREENS.length) | 0];
  const make = (w, h, draw) => { const c = canvas(w, h); draw(c.getContext('2d'), w, h); return tex(c); };
  return {
    broad: make(512, 512, (g, w, h) => {
      // a sprig of leaves on stems, not one giant paddle
      g.strokeStyle = '#46592a'; g.lineWidth = 6;
      for (let i = 0; i < 9; i++) {
        const t = (i / 8 - 0.5) * 2.2, d = 130 + r() * 170, x = w / 2 + Math.sin(t) * d * 0.8, y = h - Math.cos(t) * d;
        g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w / 2, h - d * 0.7, x, y); g.stroke();
        const [a, b] = pick();
        blade(g, x, y, 90 + r() * 80, 34 + r() * 22, t + (r() - 0.5) * 0.6, a, b);
      }
    }),
    fern: make(256, 512, (g, w, h) => {
      g.strokeStyle = '#5c7f2a'; g.lineWidth = 7;
      g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 20); g.stroke();
      for (let i = 0; i < 17; i++) {
        const y = h - 30 - i * 27, len = 120 * Math.sin(Math.PI * (0.18 + (i / 19) * 0.8));
        for (const s of [-1, 1]) blade(g, w / 2, y, len, len * 0.13, s * 1.15, '#90a957', '#3b5a2a', false);
      }
      blade(g, w / 2, 40, 36, 9, 0, '#90a957', '#3b5a2a', false);
    }),
    grass: make(256, 256, (g, w, h) => {
      for (let i = 0; i < 46; i++) {
        const [a, b] = pick();
        blade(g, w / 2 + (r() - 0.5) * 70, h, 90 + r() * 150, 5 + r() * 4, (r() - 0.5) * 1.3, a, b, false);
      }
    }),
    spray: make(512, 512, (g, w, h) => {
      for (let i = 0; i < 90; i++) {
        const [a, b] = pick(), d = Math.sqrt(r()) * 190, t = r() * 6.3;
        blade(g, w / 2 + Math.cos(t) * d, h / 2 + Math.sin(t) * d, 46 + r() * 40, 17 + r() * 10, t + 1.6 + (r() - 0.5), a, b);
      }
    }),
  };
}

export function bark() {
  const c = canvas(128, 512), g = c.getContext('2d'), r = rng(12);
  g.fillStyle = '#6e5c43'; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(40,28,16,.45)' : 'rgba(180,160,120,.3)';
    g.fillRect(r() * 128, r() * 512, 1 + r() * 4, 10 + r() * 50);
  }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = 'rgba(98,126,46,.4)';
    g.beginPath(); g.ellipse(r() * 128, 300 + r() * 212, 3 + r() * 9, 5 + r() * 16, 0, 0, 7); g.fill();
  }
  return tex(c, { repeat: true });
}

// splatter: white where mud sticks, thickest at the bottom of the panel
export function splatter() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d'), r = rng(21);
  const a = noise(S, 12, 22), b = noise(S, 48, 23);
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = (a(x, y) * 0.65 + b(x, y) * 0.35) * 255;
    img.data.set([v, v, v, 255], (y * S + x) * 4);
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`;
    blot(g, r() * S, r() * S, 0.6 + r() * r() * 5, r, 3);
  }
  return tex(c, { repeat: true, srgb: false });
}

export function glow() {
  const c = canvas(128, 128), g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return tex(c);
}

// weathered timber: grain along the plank (u), knots, splits, nails and tracked-on mud
export function timber(seed) {
  const W = 1024, H = 192, c = canvas(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = ['#8d7358', '#7b6450', '#99805f'][seed % 3];
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    const y = r() * H, amp = 1 + r() * 4, f = 0.004 + r() * 0.01, ph = r() * 6.3;
    g.strokeStyle = r() < 0.65 ? `rgba(48,32,18,${0.12 + r() * 0.4})` : `rgba(214,190,150,${0.08 + r() * 0.25})`;
    g.lineWidth = 0.6 + r() * r() * 3.5;
    g.beginPath();
    for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x * f + ph) * amp);
    g.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const x = r() * W, y = r() * H;
    for (let k = 5; k > 0; k--) {
      g.fillStyle = k % 2 ? 'rgba(45,28,14,.7)' : 'rgba(130,100,70,.5)';
      g.beginPath(); g.ellipse(x, y, k * 6, k * 2.6, 0, 0, 7); g.fill();
    }
  }
  for (let i = 0; i < 12; i++) {
    g.strokeStyle = 'rgba(25,15,6,.75)'; g.lineWidth = 1 + r() * 2.5;
    let x = r() < 0.6 ? (r() < 0.5 ? 0 : W) : r() * W, y = r() * H;
    g.beginPath(); g.moveTo(x, y);
    const dir = x > W / 2 ? -1 : 1;
    for (let k = 0; k < 4; k++) { x += dir * (15 + r() * 40); y += (r() - 0.5) * 7; g.lineTo(x, y); }
    g.stroke();
  }
  // mud: two wheel tracks and loose splashes
  for (let i = 0; i < 900; i++) {
    const track = i < 520, x = track ? (r() < 0.5 ? 0.31 : 0.69) * W + (r() - 0.5) * 150 : r() * W;
    g.fillStyle = `rgba(${70 + r() * 40},${45 + r() * 25},${22 + r() * 15},${0.12 + r() * 0.4})`;
    blot(g, x, r() * H, 1 + r() * r() * 17, r, track ? 4 : 2);
  }
  // damp green at the ends, nail heads
  for (const x of [0, W]) { const e = g.createRadialGradient(x, H / 2, 0, x, H / 2, 160); e.addColorStop(0, 'rgba(58,74,30,.55)'); e.addColorStop(1, 'rgba(58,74,30,0)'); g.fillStyle = e; g.fillRect(x - 160, 0, 320, H); }
  for (const x of [W * 0.06, W * 0.94]) for (const y of [H * 0.28, H * 0.72]) {
    g.fillStyle = 'rgba(110,60,30,.5)'; g.beginPath(); g.ellipse(x, y + 8, 7, 16, 0, 0, 7); g.fill();
    g.fillStyle = '#2b2622'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
  }
  return tex(c, { repeat: true });
}

// flag cloth: chequered for the finish, or plain with a white band
export function flagCloth(colour, chequered) {
  const c = canvas(256, 160), g = c.getContext('2d'), r = rng(31);
  g.fillStyle = chequered ? '#f2efe6' : colour;
  g.fillRect(0, 0, 256, 160);
  if (chequered) {
    g.fillStyle = '#171717';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32);
  } else {
    g.fillStyle = '#f2efe6'; g.fillRect(0, 62, 256, 36);
  }
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.07)';
    g.fillRect(r() * 256, r() * 160, 1 + r() * 8, 1);
  }
  const grime = g.createLinearGradient(0, 90, 0, 160);
  grime.addColorStop(0, 'rgba(90,60,25,0)'); grime.addColorStop(1, 'rgba(90,60,25,.45)');
  g.fillStyle = grime; g.fillRect(0, 0, 256, 160);
  return tex(c);
}

// a ragged blot with a few thrown flecks round it
export function blot(g, x, y, rad, r, flecks = 6) {
  g.beginPath();
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r() * 0.4, d = rad * (0.45 + r() * r() * 1.1);
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8);
  }
  g.fill();
  for (let i = 0; i < flecks; i++) {
    const a = r() * 6.283, d = rad * (1.1 + r() * 1.3), w = rad * (0.05 + r() * 0.2);
    g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, w * (1.5 + r() * 2.5), w * 0.6, a, 0, 7); g.fill();
  }
}

// spray shapes, four to a sheet: two mud clods, a burst of water, a wisp of dust
export function sprayAtlas() {
  const c = canvas(512, 512), g = c.getContext('2d'), r = rng(61);
  for (let cell = 0; cell < 2; cell++) {
    const x = 128 + cell * 256;
    g.fillStyle = '#fff'; blot(g, x, 128, 52, r, 14);
    for (let i = 0; i < 90; i++) {
      const v = r() < 0.5 ? 120 : 255;
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgb(${v},${v},${v})`; blot(g, x + (r() - 0.5) * 100, 128 + (r() - 0.5) * 90, 3 + r() * 9, r, 0);
    }
    g.globalCompositeOperation = 'source-over';
  }
  for (let i = 0; i < 80; i++) {
    const a = r() * 6.283, d = r() * r() * 105, x = 128 + Math.cos(a) * d * 0.6, y = 384 + Math.sin(a) * d, w = 1.5 + r() * r() * 7;
    g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`;
    g.beginPath(); g.ellipse(x, y, w * 0.55, w * (1.2 + r() * 2.2), Math.atan2(x - 128, 384 - y) * 0.5, 0, 7); g.fill();
  }
  for (let i = 0; i < 240; i++) {
    const a = r() * 6.283, d = r() * 80, x = 384 + Math.cos(a) * d, y = 384 + Math.sin(a) * d * 0.7, s = 8 + r() * 30;
    const grad = g.createRadialGradient(x, y, 0, x, y, s);
    grad.addColorStop(0, 'rgba(255,255,255,.07)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(x - s, y - s, s * 2, s * 2);
    g.fillStyle = 'rgba(255,255,255,.5)'; if (i % 4 === 0) g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
  }
  return tex(c);
}
