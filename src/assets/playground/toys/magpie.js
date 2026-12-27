// Magpie: my design feed. The tile is a little stack of its drawn covers
// drifting up; opened, it is the app itself in a frame (a demo copy in
// ../magpie/, which keeps its saves in this browser only).
import { art, bleed } from '../magpie/art.js';

const COVERS = [
  ['round', ['#d9f27a', '#10140a', '#ffffff']], ['cards', ['#ff6b4a', '#1c0500', '#ffffff']],
  ['shapes', ['#2247ff', '#ffffff', '#ffd21f']], ['pears', ['#f6e7c8', '#17301a', '#ffb800']],
  ['orbit', ['#171a3a', '#ffffff', '#ffd21f']], ['berries', ['#ffd21f', '#1b1400', '#e0245e']],
  ['wings', ['#0f8f7e', '#ffffff', '#ffd84a']], ['folds', ['#ff3d8b', '#22000f', '#ffffff']],
];
const BIRD = '<svg viewBox="0 0 92 68" aria-hidden="true" style="width:46px;height:34px;display:block"><path fill="#08090d" d="M4 22 18 15C22 5 38 3 45 14c14 3 21 14 22 25L90 62 58 53C44 60 26 54 22 38 20 32 20 27 19 24Z"/><path fill="#fff" d="M27 33c2 12 12 18 23 17-4-9-12-15-23-17Z"/><path fill="#0b4fd6" d="M40 23c13 0 22 9 25 21-13 1-23-7-25-21Z"/><circle cx="29" cy="15" r="2.6" fill="#fff"/></svg>';

const cover = ([name, co], tall) => `<div style="background:${co[0]};border-radius:8px;overflow:hidden;aspect-ratio:${tall ? '4/5' : '5/4'};margin-bottom:8px">` +
  `<svg viewBox="0 0 400 300" preserveAspectRatio="${bleed.has(name) ? 'xMidYMid slice' : 'xMidYMid meet'}" style="width:100%;height:100%;display:block">${art[name](co)}</svg></div>`;

export default function mount(root, api) {
  if (api.mode !== 'play') return tile(root, api);

  const frame = document.createElement('iframe');
  frame.src = '/assets/playground/magpie/index.html';
  frame.title = 'Magpie, a design feed';
  frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff';
  const theme = document.documentElement.getAttribute('data-theme');
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (theme) doc.documentElement.dataset.theme = theme;
    /* Esc inside the app closes its detail view first, then the pop-up */
    frame.contentWindow.addEventListener('keydown', e => {
      if (e.key === 'Escape' && doc.getElementById('read').hidden) document.querySelector('.pg-modal__x').click();
    }, true);
  });
  root.appendChild(frame);
  return {
    /* history entries the app is holding, so closing the pop-up steps over them */
    depth() { try { return frame.contentWindow.history.state?.read ? 1 : 0; } catch (e) { return 0; } },
    destroy() { frame.remove(); }
  };
}

function tile(root, api) {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#fff';
  const column = (from, tall) => {
    const set = COVERS.slice(from, from + 4).map((c, i) => cover(c, (i + tall) % 2)).join('');
    return `<div style="flex:1;min-width:0"><div class="run">${set}${set}</div></div>`;
  };
  box.innerHTML = `<div style="display:flex;gap:8px;padding:0 8px">${column(0, 0)}${column(4, 1)}</div>` +
    `<div style="position:absolute;right:10px;bottom:10px;background:#fff;border-radius:10px;padding:8px 10px">${BIRD}</div>`;
  root.appendChild(box);
  const runs = api.reduced || !box.animate ? [] : [...box.querySelectorAll('.run')].map((run, i) =>
    run.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-50%)' }],
      { duration: i ? 34000 : 26000, iterations: Infinity }));
  const seen = new IntersectionObserver(es => runs.forEach(a => es[es.length - 1].isIntersecting ? a.play() : a.pause()));
  seen.observe(box);
  return { destroy() { seen.disconnect(); box.remove(); } };
}
