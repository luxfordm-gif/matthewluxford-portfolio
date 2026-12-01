// The Reel cover: one frame of a scene in the phone's 9:16 at 360x640 dots, scaled
// x3 nearest to 1080x1920, with the title laid over it by cover-title.py.
//   NODE_PATH=$(npm root -g) node scripts/social/render-cover.mjs scripts/social/cover-home-alone.json <out.jpg> [--page home-alone] [--fonts <dir with Inter>] [--nobuild]
// cover-home-alone.json: { light, colour, t, cam: { ro, ta, f } (optional; else the page's own),
// look: { zoom, cx, cy, yaw, pitch }, title (a string, or a list of lines), sub, x, y }.
// For a new scene copy it, find the shot with stage.__lightsOn.look() on the page,
// and change the words. Writes <out>-frame.png (no text) and <out>-grid.png (the
// profile grid's 3:4 crop) beside the cover. Needs Pillow and the Inter font.
import { createServer } from 'node:http';
import { readFileSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, extname, normalize, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const HERE = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const flag = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [cfgFile, outArg] = process.argv.slice(2);
if (!cfgFile || !outArg) { console.error('usage: render-cover.mjs <cover.json> <out.jpg>'); process.exit(1); }
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
const out = resolve(outArg), frame = out.replace(/\.[^.]+$/, '') + '-frame.png';
mkdirSync(dirname(out), { recursive: true });
const PORT = +flag('port', 8074), page = flag('page', 'home-alone'), W = 360, H = 640;
if (!process.argv.includes('--nobuild')) {
  const b = spawnSync('npm', ['run', 'build', '--silent'], { cwd: ROOT, encoding: 'utf8' });
  if (b.status !== 0) { console.error(b.stdout, b.stderr); process.exit(1); }
}
const SITE = join(ROOT, '_site');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((rq, res) => {
  let p = normalize(decodeURIComponent(new URL(rq.url, 'http://x').pathname)).replace(/^([.][.][\\/])+/, '');
  let f = join(SITE, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!f.startsWith(SITE) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise((ok, no) => server.once('error', no).listen(PORT, '127.0.0.1', ok));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('page error:', e.message));
await p.goto(`http://127.0.0.1:${PORT}/playground/${page}.html?panel=off`, { waitUntil: 'load' });
await p.addStyleTag({ content: `.dusk{position:fixed!important;inset:0 auto auto 0!important;width:${W}px!important;height:${H}px!important;margin:0!important;max-width:none!important;min-height:0!important;z-index:99999!important;border-radius:0!important}.dusk__ctl,.dusk__read,.dusk__hint,.dusk__zoom,.dusk__call,.dusk__poster,.nav,.pt{display:none!important}` });
await p.evaluate(rows => { document.documentElement.setAttribute('data-pref-detail', String(rows)); document.documentElement.setAttribute('data-pref-dither', 'bayer'); }, H);
await p.waitForFunction(() => document.querySelector('[data-dusk]').__lightsOn, null, { timeout: 300000 });
await p.evaluate(() => { const L = document.querySelector('[data-dusk]').__lightsOn; L.adapt && L.adapt(false); dispatchEvent(new Event('resize')); });
await p.waitForTimeout(800);
const r = await p.evaluate(c => {
  const L = document.querySelector('[data-dusk]').__lightsOn;
  L.stop(); window.requestAnimationFrame = () => 0;
  L.cam(c.cam || null); L.look(c.look || {}); L.set(c.light ?? 1, c.colour ?? 1); L.time(c.t ?? 12);
  L.frameSync(); L.frameSync(); L.frameSync();
  const cv = document.querySelector('[data-dusk] canvas');
  return { w: cv.width, h: cv.height, url: cv.toDataURL('image/png') };
}, cfg);
await browser.close(); server.close();
if (r.w !== W || r.h !== H) console.warn(`WARNING: canvas ${r.w}x${r.h}, wanted ${W}x${H}`);
writeFileSync(frame, Buffer.from(r.url.split(',')[1], 'base64'));
const py = `import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]); im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(sys.argv[1])`;
let s = spawnSync('python3', ['-c', py, frame], { encoding: 'utf8' }); if (s.status) { console.error(s.stderr); process.exit(1); }
const args = [join(HERE, 'cover-title.py'), frame, resolve(cfgFile), out]; if (flag('fonts')) args.push(flag('fonts'));
s = spawnSync('python3', args, { encoding: 'utf8' }); process.stdout.write(s.stdout); if (s.status) { console.error(s.stderr); process.exit(1); }
