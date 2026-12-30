// "playground" in chrome balloon letters, with a smiley coin to throw about.
// The tile plays the recorded loop; three.js (the same toy as play.html) is
// only fetched when it's opened.
const BLUE = '#1524d6'; /* fixed */
const FILL = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;';

function tile(root, api) {
  const base = '/assets/playground/play-word';
  const img = document.createElement('img');
  img.src = base + '.webp';
  img.alt = '';
  img.style.cssText = FILL;
  root.appendChild(img);
  if (api.reduced) return { destroy() { img.remove(); } };
  const v = document.createElement('video');
  v.muted = v.loop = v.playsInline = true;
  v.style.cssText = FILL + 'opacity:0;pointer-events:none';
  v.addEventListener('playing', () => { v.style.opacity = 1; });
  root.appendChild(v);
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) { v.pause(); return; }
    if (!v.src) v.src = base + '.mp4';
    v.play().catch(() => {});
  }, { threshold: 0.25 });
  seen.observe(root);
  return { destroy() { seen.disconnect(); v.remove(); img.remove(); } };
}

export default function mount(root, api) {
  if (api.mode === 'tile') return tile(root, api);
  root.style.background = BLUE;
  root.style.touchAction = 'none';
  root.style.cursor = 'grab';
  root.style.userSelect = root.style.webkitUserSelect = 'none';
  let toy = null, gone = false;
  import('../play-word.js').then(({ mount: play }) => {
    if (gone) return;
    toy = play(root, { audio: api.audio, fill: 0.84, fillH: 0.62 });
    const c = root.querySelector('canvas');
    c.style.cssText = 'display:block;width:100%;height:100%';
  }).catch((e) => console.error('balloons', e));
  return { destroy() { gone = true; if (toy) toy.destroy(); } };
}
