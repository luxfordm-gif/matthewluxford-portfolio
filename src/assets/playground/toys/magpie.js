// Magpie: my design feed. The tile is a little stack of its drawn covers
// drifting up; opened, it is the app itself in a frame (a demo copy in
// ../magpie/, which keeps its saves in this browser only).
import { art, bleed } from '../magpie/art.js';

const COVERS = [
  ['round', ['#d9f27a', '#10140a', '#ffffff'], 'Peridot'], ['cards', ['#ff6b4a', '#1c0500', '#ffffff'], 'New portfolios'],
  ['shapes', ['#2247ff', '#ffffff', '#ffd21f'], 'Pattern tools'], ['pears', ['#f6e7c8', '#17301a', '#ffb800'], 'Food brands'],
  ['orbit', ['#171a3a', '#ffffff', '#ffd21f'], 'AI news'], ['berries', ['#ffd21f', '#1b1400', '#e0245e'], 'Fresh type'],
  ['wings', ['#0f8f7e', '#ffffff', '#ffd84a'], 'Launches'], ['folds', ['#ff3d8b', '#22000f', '#ffffff'], 'Trends'],
  ['stack', ['#1d5c8f', '#f3f7ee', '#d9ff57'], 'New models'],
];

/* a card as the feed draws it: the headline over its drawing; sizes follow the tile (cqi) */
const cover = ([name, co, title]) => `<div style="background:${co[0]};color:${co[1]};border-radius:2.6cqi;overflow:hidden;aspect-ratio:4/5;margin-bottom:2.4cqi;display:flex;flex-direction:column">` +
  `<div style="padding:8% 8% 2%;font:800 var(--t)/1 Inter,system-ui,sans-serif;letter-spacing:-.04em">${title}</div>` +
  `<svg viewBox="0 0 400 300" preserveAspectRatio="${bleed.has(name) ? 'xMidYMax slice' : 'xMidYMid meet'}" style="flex:1;min-height:0;width:100%;display:block">${art[name](co)}</svg></div>`;
const run = set => `<div class="run">${set.map(cover).join('').repeat(2)}</div>`;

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

/* two drafts while Matt picks: a tilted wall of cards (default) or ?tile=b, the feed on a phone */
function tile(root, api) {
  const phone = new URLSearchParams(location.search).get('tile') === 'b';
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;inset:0;overflow:hidden;container-type:size';
  const some = from => [0, 1, 2].map(i => COVERS[(from + i) % COVERS.length]);
  if (!phone) {
    box.style.background = '#10121a';
    box.innerHTML = '<div style="position:absolute;left:-18%;right:-18%;top:-30%;display:flex;gap:2.4cqi;transform:rotate(-8deg);--t:6.4cqi">' +
      [0, 3, 6].map((f, i) => `<div style="flex:1;min-width:0;margin-top:${[0, -18, -6][i]}cqi">${run(some(f))}</div>`).join('') + '</div>';
  } else {
    box.style.background = '#2247ff';
    box.innerHTML = '<div style="position:absolute;left:20%;right:20%;top:9%;height:110%;background:#fff;border:2.2cqi solid #08090d;border-radius:10cqi;overflow:hidden;--t:8.6cqi">' +
      '<div style="position:relative;z-index:1;background:#fff;color:#08090d;padding:5cqi 4cqi 3cqi;font:800 8cqi/1 Inter,system-ui,sans-serif;letter-spacing:-.05em">Magpie</div>' +
      `<div style="padding:0 2.4cqi">${run(some(0))}</div></div>`;
  }
  root.appendChild(box);
  const runs = api.reduced || !box.animate ? [] : [...box.querySelectorAll('.run')].map((el, i) =>
    el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-50%)' }],
      { duration: [30000, 38000, 26000][i], iterations: Infinity, direction: i === 1 ? 'reverse' : 'normal' }));
  const seen = new IntersectionObserver(es => runs.forEach(a => es[es.length - 1].isIntersecting ? a.play() : a.pause()));
  seen.observe(box);
  return { destroy() { seen.disconnect(); box.remove(); } };
}
