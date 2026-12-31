/* The 1200x630 link-preview pictures, one a page, into src/assets/share/.
   NODE_PATH=<folder holding puppeteer-core>/node_modules node scripts/social/share-cards.cjs
   A new case study or experiment gets a line in CARDS and `ogImage` in its front matter. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const A = path.join(__dirname, '../../src/assets');
const uri = f => 'data:image/webp;base64,' + fs.readFileSync(path.join(A, f)).toString('base64');
const CASE = 'A case study', PLAY = 'From the Playground';
const CARDS = [ // file, title, line, picture, crop position
  ['skatefarm', 'The Skate Farm', CASE, 'skatefarm/park.webp'],
  ['riverfox', 'River Fox Events', CASE, 'river-fox-events/deck-card.webp'],
  ['reps', 'Reps', CASE, 'reps/deck-pair.webp'],
  ['elfpost', 'Elf Post', CASE, 'elf-post/thumb-wall.webp'],
  ['yoppie', 'Yoppie', CASE, 'yoppie/deck-card.webp'],
  ['jlr', 'Design for efficiency', 'Jaguar Land Rover', 'jlr/thumb-wall.webp'],
  ['jlr-products', 'Choosing and owning', 'Jaguar Land Rover', 'jlr/card-velar.webp'],
  ['collective', 'The Collective', CASE, 'collective/deck-card.webp'],
  ['lifecake', 'Lifecake', CASE, 'lifecake/thumb-wall.webp'],
  ['cargo-run', 'Cargo run', PLAY, 'playground/cargo-run-still.webp'],
  ['play-elf-post', 'Elf Post', PLAY, 'playground/elf-post/tile.webp'],
  ['play-home-alone', 'Home Alone', PLAY, 'playground/home-alone-still.webp'],
  ['play-london-christmas', 'A London Christmas', PLAY, 'playground/painted-row-still.webp'],
  ['play-insta-drop', 'Insta Drop', PLAY, 'playground/insta-drop-still.webp'],
  ['play-porcelain', 'Porcelain', PLAY, 'playground/porcelain/tile.webp'],
  ['play-scroll-wall', 'Scroll wall', PLAY, 'playground/scroll-wall-still.webp'],
];
const css = `<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;800&display=block" rel="stylesheet"><style>body{margin:0;width:1200px;height:630px;overflow:hidden;background:#fafaf6;color:#0a0a0a;font-family:Inter;position:relative}
.m{position:absolute;left:72px;top:64px;font:800 34px Inter;letter-spacing:-.03em}
.t{position:absolute;left:72px;bottom:54px;width:450px}
h1{margin:0 0 22px;font:600 64px/1.05 Inter;letter-spacing:-.035em}
p{margin:0;font:500 24px Inter;color:#55534e}
.pic{position:absolute;right:48px;top:48px;width:600px;height:534px;border-radius:24px;object-fit:cover}
.k{position:absolute;inset:0;display:grid;place-items:center;background:#0a0a0a;color:#fff;font:700 107px Inter;letter-spacing:-.03em}</style>`;
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
  const pg = await b.newPage();
  await pg.setViewport({ width: 1200, height: 630 });
  fs.mkdirSync(path.join(A, 'share'), { recursive: true });
  const shot = async (name, body) => {
    await pg.setContent(css + body, { waitUntil: 'load' });
    await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: path.join(A, 'share', name + '.jpg'), type: 'jpeg', quality: 88 });
  };
  if (!process.env.ONLY) await shot('matthew', '<div class="k">matthew.</div>');
  for (const [f, title, line, img, pos] of CARDS)
    await shot(f, `<div class="m">matthew.</div><div class="t"><h1>${title}</h1><p>${line}</p></div><img class="pic" src="${uri(img)}" style="object-position:${pos || 'center'}">`);
  await b.close();
})();
