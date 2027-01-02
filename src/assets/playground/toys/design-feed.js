// Magpie: my design feed. The tile is a little stack of its drawn covers
// drifting up; opened, it is the app itself in a frame (a demo copy in
// ../design-feed/, which keeps its saves in this browser only).
import { art, bleed } from '../design-feed/art.js';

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

  /* the app on our own iPhone render (the Jaguar page's blank one): the status bar
     is part of the picture and is white, so the app is always light inside it */
  const phone = document.createElement('div');
  phone.style.cssText = 'position:absolute';
  const shell = new Image();
  shell.src = '/assets/jlr/jlr-blank-iphone.webp';
  shell.alt = '';
  shell.style.cssText = 'display:block;width:100%;height:100%';
  const screen = document.createElement('div');
  screen.style.cssText = 'position:absolute;left:15.857%;top:10.589%;width:68.286%;height:77.468%;overflow:hidden;background:#fff;border-radius:0 0 14.5% 14.5%/0 0 7.1% 7.1%';
  const frame = document.createElement('iframe');
  frame.src = '/assets/playground/design-feed/index.html';
  frame.title = 'Magpie, a design feed';
  frame.style.cssText = 'position:absolute;left:0;top:0;border:0;background:#fff;transform-origin:0 0;color-scheme:light';
  const bar = document.createElement('div');
  bar.style.cssText = 'position:absolute;left:33%;right:33%;bottom:1.1%;height:.6%;min-height:3px;border-radius:99px;background:#0b0f17;pointer-events:none';
  screen.append(frame, bar);
  phone.append(shell, screen);

  const stage = root.parentNode;
  stage.style.border = '0';

  /* the handset fills the stage (the render's margins are cropped off); the app is
     laid out 375px wide, as on a real phone, and scaled into the screen */
  const size = () => {
    const W = root.clientWidth, H = root.clientHeight;
    if (!W || !H) return;
    const w = Math.min(W * 700 / 560, H * 700 / 1110) * .88, h = w * 1256 / 700;
    phone.style.cssText = `position:absolute;width:${w}px;height:${h}px;left:${(W - w) / 2}px;top:${H / 2 - h * 587 / 1256}px`;
    const sw = w * .68286, k = sw / 375;
    frame.style.width = '375px';
    frame.style.height = h * .77468 / k - 30 + 'px'; /* the white strip left is the home bar's */
    frame.style.transform = `scale(${k})`;
  };
  const sized = new ResizeObserver(size);

  /* one small scroll and back, so it reads as something to scroll; any touch stops it */
  const timers = [];
  const still = () => timers.splice(0).forEach(clearTimeout);
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument, win = frame.contentWindow;
    doc.documentElement.dataset.theme = 'light';
    /* Esc inside the app closes its detail view first, then the pop-up */
    win.addEventListener('keydown', e => {
      if (e.key === 'Escape' && doc.getElementById('read').hidden) document.querySelector('.pg-modal__x').click();
    }, true);
    if (api.reduced) return;
    ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(t => win.addEventListener(t, still, { passive: true }));
    const to = top => () => win.scrollTo({ top, behavior: 'smooth' });
    timers.push(setTimeout(to(220), 1100), setTimeout(to(0), 2200));
  });

  root.appendChild(phone);
  size();
  sized.observe(root);
  return {
    /* history entries the app is holding, so closing the pop-up steps over them */
    depth() { try { return frame.contentWindow.history.state?.read ? 1 : 0; } catch (e) { return 0; } },
    destroy() { still(); sized.disconnect(); stage.style.border = ''; phone.remove(); }
  };
}

/* a tilted wall of the feed's cards, drifting */
function tile(root, api) {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;inset:0;overflow:hidden;container-type:size;background:#10121a';
  const some = from => [0, 1, 2].map(i => COVERS[(from + i) % COVERS.length]);
  box.innerHTML = '<div style="position:absolute;left:-18%;right:-18%;top:-30%;display:flex;gap:2.4cqi;transform:rotate(-8deg);--t:6.4cqi">' +
    [0, 3, 6].map((f, i) => `<div style="flex:1;min-width:0;margin-top:${[0, -18, -6][i]}cqi">${run(some(f))}</div>`).join('') + '</div>';
  root.appendChild(box);
  const runs = api.reduced || !box.animate ? [] : [...box.querySelectorAll('.run')].map((el, i) =>
    el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-50%)' }],
      { duration: [30000, 38000, 26000][i], iterations: Infinity, direction: i === 1 ? 'reverse' : 'normal' }));
  const seen = new IntersectionObserver(es => runs.forEach(a => es[es.length - 1].isIntersecting ? a.play() : a.pause()));
  seen.observe(box);
  return { destroy() { seen.disconnect(); box.remove(); } };
}
