// The Home Alone 2 rough cut in blocks: frames through Playwright, then ffmpeg.
//   cd docs/playground/home-alone-2/rough-cut
//   NODE_PATH=$(npm root -g) ../../../../node_modules/.bin/esbuild main.js --bundle --format=iife --outfile=bundle.js
//   NODE_PATH=$(npm root -g) node render.js 1280 720 frames-169 24          (whole cut, ~74 s)
//   NODE_PATH=$(npm root -g) node render.js 720 1280 frames-916 24 --probe 5,30,60   (a few seconds only)
//   python3 sheet.py frames-169 sheet.png 3 640 360                          (contact sheet of the probes)
//   ffmpeg -framerate 24 -i frames-169/f%05d.png -c:v libx264 -crf 22 -pix_fmt yuv420p cut.mp4
// esbuild needs three from the repo's node_modules (npm install first). bundle.js and
// the frames are build output: don't commit them.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const [w, h, out, fps = 24] = process.argv.slice(2);
const probe = process.argv.includes('--probe') ? process.argv[process.argv.indexOf('--probe') + 1].split(',').map(Number) : null;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto('file://' + path.join(__dirname, 'index.html'));
  await p.waitForFunction(() => window.renderAt);
  const dur = await p.evaluate(() => window.DUR);
  const secs = probe || Array.from({ length: Math.round(dur * fps) }, (_, i) => i / fps);
  for (let i = 0; i < secs.length; i++){
    await p.evaluate(([s, w, h]) => window.renderAt(s, w, h), [secs[i], +w, +h]);
    await p.screenshot({ path: path.join(out, probe ? `p-${secs[i]}.png` : `f${String(i).padStart(5, '0')}.png`) });
    if (i % 240 === 0) console.log(i, '/', secs.length);
  }
  await b.close();
})();
