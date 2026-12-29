// Records the Playground card's loop and still from the toy itself
// (scenes/play-word): play-word.mp4 and play-word.webp in assets/playground,
// and play.html's posters.
// Needs `npm run dev` running, plus puppeteer-core, ffmpeg and cwebp:
//   NODE_PATH=$(npm root -g) node scripts/record-play-word.cjs
const puppeteer = require('puppeteer-core');
const fs = require('fs'); const { execFileSync } = require('child_process');
const path = require('path');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'play-word-'));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
  const p = await b.newPage(); await p.setViewport({ width: 900, height: 900 });
  await p.goto('http://localhost:8080/play.html', { waitUntil: 'load' });
  await p.evaluate(async () => {
    document.body.innerHTML = '<div id="r" style="width:900px;height:900px;background:#1524d6"></div>';
    const { mount } = await import('/assets/playground/play-word.js');
    window.__f = mount(document.getElementById('r'), { record: true, fill: .74, fillH: .5 }).loop(6);
  });
  for (let i = 0; i < 180; i++) {
    const url = await p.evaluate(async t => {
      const img = new Image(); img.src = window.__f(t); await img.decode();
      const c = document.createElement('canvas'); c.width = c.height = 900;
      const g = c.getContext('2d'); g.fillStyle = '#1524d6'; g.fillRect(0, 0, 900, 900); g.drawImage(img, 0, 0, 900, 900);
      return c.toDataURL('image/png');
    }, i / 30);
    fs.writeFileSync(`${dir}/${String(i).padStart(3, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  // the play page's posters (wide, and tall for phones): the toy as it first appears
  for (const [n, vp] of [['tall', { width: 390, height: 844, deviceScaleFactor: 2 }], ['wide', { width: 1440, height: 900, deviceScaleFactor: 1.25 }]]) {
    const q = await b.newPage(); await q.setViewport(vp);
    await q.goto('http://localhost:8080/play.html', { waitUntil: 'load' });
    await q.addStyleTag({ content: '.play__back,.play__enter,.pt,#pref-panel,[class*="pref"]{display:none!important}' });
    await q.waitForSelector('.play__stage.is-live'); await new Promise((r) => setTimeout(r, 650));
    await q.screenshot({ path: `${dir}/${n}.png` }); await q.close();
    execFileSync('cwebp', ['-quiet', '-q', '84', `${dir}/${n}.png`, '-o', `${root}/src/assets/playground/play-poster-${n}.webp`]);
  }
  await b.close();
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', `${dir}/%03d.png`, '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-c:v', 'libx264', '-crf', '26', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${root}/src/assets/playground/play-word.mp4`]);
  execFileSync('cwebp', ['-quiet', '-q', '86', `${dir}/015.png`, '-o', `${root}/src/assets/playground/play-word.webp`]);
})();
