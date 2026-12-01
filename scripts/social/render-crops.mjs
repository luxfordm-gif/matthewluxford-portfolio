// Instagram crops: renders a scene's shots to PNG at a dot per pixel (zoomed in
// with the camera, never upscaled), then scales each crop x2 and x4 nearest for
// the 1080x1350 post and a 2160x2700 master. Modelled on scripts/render-stills.mjs.
//   NODE_PATH=$(npm root -g) node scripts/social/render-crops.mjs scripts/social/crops-home-alone.json <outdir> [--scene lights-on] [--page home-alone] [--nobuild]
// Shots: { name, w, h, light, colour, t, cam: { ro, ta, f } or look: {...}, win, statuesUp }.
// Shots named art-* are the framed-print artwork (600x750 and 1200x1500 dots),
// left unscaled for print-mockup.py (python3 scripts/social/print-mockup.py <outdir>
// writes the framed print to <outdir>/print).
// Needs Pillow for the scaling.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { writeFileSync, readFileSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const req = createRequire(join(ROOT, 'package.json'));
const esbuild = req('esbuild');
const { chromium } = createRequire(import.meta.url)('playwright');
const flag = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [shotsFile, OUT, ...flags] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const shots = JSON.parse(readFileSync(shotsFile, 'utf8'));
const PORT = +flag('port', 8075), scene = flag('scene', 'lights-on'), page = flag('page', 'home-alone');
if (!flags.includes('--nobuild')){
  const b = spawnSync('npm', ['run', 'build', '--silent'], { cwd: ROOT, encoding: 'utf8' });
  if (b.status !== 0){ console.error(b.stdout, b.stderr); process.exit(1); }
}
const LIFT = [
  [/kit[\\/]renderer\.js$/, ', 1.1e6)', ', 2.4e6)'],
  [/kit[\\/]renderer\.js$/, 'MAX_ROWS = 1100,', 'MAX_ROWS = 1600,'],
  [/kit[\\/]renderer\.js$/, 'rowsMax = z > 1 ? 1500 : MAX_ROWS', 'rowsMax = z > 1 ? 1600 : MAX_ROWS'],
  [/lights-on[\\/]main\.js$/, 'const big = z > 1.6;', 'const big = true;'],
  // render-only: let a shot stand the knocked jockey back up
  [/lights-on[\\/]story\.js$/, 's.statues = [0, statueTip(N)];', 's.statues = [0, globalThis.__statuesUp ? 0 : statueTip(N)];'],
];
const lifted = new Set();
const bundle = (await esbuild.build({
  entryPoints: [join(ROOT, 'scenes', scene, 'main.js')], absWorkingDir: ROOT,
  bundle: true, format: 'esm', target: 'es2020', write: false, logLevel: 'warning',
  plugins: [{ name: 'lift', setup(b){ b.onLoad({ filter: /\.js$/ }, a => {
    const hit = LIFT.filter(([re]) => re.test(a.path)); if (!hit.length) return null;
    let src = readFileSync(a.path, 'utf8');
    for (const [, f, t] of hit) if (src.includes(f)){ src = src.replace(f, t); lifted.add(f); }
    return { contents: src, loader: 'js' };
  }); } }],
})).outputFiles[0].text;
for (const [, f] of LIFT) if (!lifted.has(f)) console.warn('not lifted:', f);
const SITE = join(ROOT, '_site');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((rq, res) => {
  let p = normalize(decodeURIComponent(new URL(rq.url, 'http://x').pathname)).replace(/^([.][.][\\/])+/, '');
  let f = join(SITE, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!f.startsWith(SITE) || !existsSync(f)){ res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise((ok, no) => server.once('error', no).listen(PORT, '127.0.0.1', ok));
const IGNORE = /GPU stall|GL Driver|swiftshader|Automatic fallback/i;
const groups = {};
for (const s of shots) (groups[`${s.w}x${s.h}`] ||= []).push(s);
for (const [k, list] of Object.entries(groups)){
  const { w, h } = list[0];
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('page error:', e.message));
  p.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.text())) console.log('page:', m.text()); });
  await p.route(`**/assets/playground/${scene}.js`, r => r.fulfill({ body: bundle, contentType: 'text/javascript' }));
  await p.goto(`http://127.0.0.1:${PORT}/playground/${page}.html?panel=off`, { waitUntil: 'load' });
  await p.addStyleTag({ content: `.dusk{position:fixed!important;inset:0 auto auto 0!important;width:${w}px!important;height:${h}px!important;margin:0!important;max-width:none!important;min-height:0!important;z-index:99999!important;border-radius:0!important}.dusk__ctl,.dusk__read,.dusk__hint,.dusk__zoom,.dusk__call,.dusk__poster,.nav,.nav__close,.nav__theme,.pt{display:none!important}` });
  await p.evaluate(rows => { const H = document.documentElement; H.setAttribute('data-pref-detail', String(rows)); H.setAttribute('data-pref-dither', 'bayer'); }, h);
  await p.waitForFunction(() => document.querySelector('[data-dusk]').__lightsOn, null, { timeout: 300000 });
  await p.evaluate(() => { const L = document.querySelector('[data-dusk]').__lightsOn; L.adapt && L.adapt(false); });
  await p.evaluate(() => dispatchEvent(new Event('resize')));
  await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelector('[data-dusk]').__lightsOn.stop(); window.requestAnimationFrame = () => 0; });
  for (const s of list){
    const t0 = Date.now();
    const r = await p.evaluate(s => {
      const H = document.documentElement;
      if (s.win) H.setAttribute('data-pref-winlights', 'outlined'); else H.removeAttribute('data-pref-winlights');
      globalThis.__statuesUp = !!s.statuesUp;
      const L = document.querySelector('[data-dusk]').__lightsOn;
      L.cam(s.cam || null); L.look(s.look || {});
      L.set(s.light, s.colour ?? 1); L.time(s.t ?? 12);
      L.frameSync(); L.frameSync(); L.frameSync();
      const c = document.querySelector('[data-dusk] canvas');
      return { w: c.width, h: c.height, url: c.toDataURL('image/png') };
    }, s);
    writeFileSync(join(OUT, s.name + '.png'), Buffer.from(r.url.split(',')[1], 'base64'));
    console.log(`${s.name}: ${r.w}x${r.h} ${Date.now() - t0}ms` + (r.w !== w || r.h !== h ? '  WARNING size' : ''));
  }
  await browser.close();
}
server.close();
// the crops: x2 and x4 nearest (a dot stays square), a JPEG of the 1080 for posting
const crops = shots.filter(s => !s.name.startsWith('art-')).map(s => s.name);
const py = `
import sys
from PIL import Image
out = sys.argv[1]
for n in sys.argv[2:]:
    im = Image.open(f'{out}/{n}.png').convert('RGB')
    for k in (2, 4):
        big = im.resize((im.width * k, im.height * k), Image.NEAREST)
        big.save(f'{out}/{n}-{big.width}x{big.height}.png', optimize=True)
        if k == 2: big.save(f'{out}/{n}-{big.width}x{big.height}.jpg', quality=95, subsampling=0)
`;
if (crops.length){ const r = spawnSync('python3', ['-c', py, OUT, ...crops], { encoding: 'utf8' }); if (r.status) console.error(r.stderr); }
