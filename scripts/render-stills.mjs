#!/usr/bin/env node
// Renders the Stills under a Playground scene (scenes/<name>/stills.js) from
// the current scene, no UI, each twice: <name>.webp at 540×675 dots and
// <name>@2x.webp at 1080×1350, into src/assets/playground/<page>/. Run it by
// hand after a detail pass on the scene; nothing on the site needs it. Needs
// Playwright's Chromium (not a dependency of the site):
//
//   NODE_PATH=$(npm root -g) node scripts/render-stills.mjs [scene] [names…]
//   node scripts/render-stills.mjs lights-on still-night-van
//
// It builds the site (npm run build), serves _site itself on a spare port
// (8089, or --port N) and drives the real page through SwiftShader, so it
// works in a cloud container too (about three minutes for all nine there).
//
// The stage is set to exactly the still's size at a dpr of 1 with that many
// render rows, so the canvas is one dot per pixel, and the view is framed with
// the scene's own look-around zoom: the 2× still has twice the dots, not
// bigger ones. Two of the scene's live limits are lifted for the render only,
// in a bundle served in place of the built one (the shipped code is
// untouched): the ~1.1M-dot cap per frame (a 2× still is 1.46M) and the zoom
// past which the sun's shadow map goes to 2048 (always 2048 here).
//
// 1× files are lossless WebP (cwebp if installed, else Pillow). 2× files go
// down to a 256-colour palette first (median cut + 3 k-means passes, no
// dithering: under 0.2% of dots move more than 12 levels in 255) and are then
// stored lossless, which takes the nine 2× stills from ~4 MB to ~2.3 MB.
// That needs Pillow (python3 -m pip install pillow); without it the 2× files
// are stored lossless at full colour and the script says so.
import * as esbuild from 'esbuild';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, extname, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = { 'lights-on': 'home-alone' };
// pages whose URL isn't their assets folder (renamed after the assets were made)
const URLS = { 'painted-row': 'london-christmas' };
const argv = process.argv.slice(2);
const portAt = argv.indexOf('--port');
const PORT = portAt >= 0 ? +argv.splice(portAt, 2)[1] : 8089;
const [scene = 'lights-on', ...only] = argv;
const page = PAGES[scene] || scene;
const OUT = join(ROOT, 'src', 'assets', 'playground', page);
const TMP = mkdtempSync(join(tmpdir(), 'stills-'));
const SIZES = [{ suffix: '', w: 540, h: 675 }, { suffix: '@2x', w: 1080, h: 1350 }];

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (e){ console.error('Playwright not found: npm i -g playwright, then run with NODE_PATH=$(npm root -g)'); process.exit(1); }

// (read as a data: module: the shot list is plain data, no imports, and the
// repo's package.json has no "type", which would make node warn)
const { STILLS } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(join(ROOT, 'scenes', scene, 'stills.js'), 'utf8')));
const shots = only.length ? STILLS.filter(s => only.includes(s.name)) : STILLS;
if (!shots.length){ console.error('No stills match', only.join(', ')); process.exit(1); }

// the site, as it ships
const build = spawnSync('npm', ['run', 'build', '--silent'], { cwd: ROOT, encoding: 'utf8' });
if (build.status !== 0){ console.error(build.stdout, build.stderr, '\nnpm run build failed'); process.exit(1); }

// the scene bundle for the render: the dot cap and the shadow map lifted
const LIFT = [
  [/kit[\\/]renderer\.js$/, ', 1.1e6)', ', 2e6)'],
  // and the unzoomed row ceiling, or an unzoomed 1350-row still drops to half
  [/kit[\\/]renderer\.js$/, 'MAX_ROWS = 1100,', 'MAX_ROWS = 1400,'],
  [new RegExp(`${scene}[\\\\/]main\\.js$`), 'const big = z > 1.6;', 'const big = true;'],
];
const lifted = new Set();
const bundle = (await esbuild.build({
  entryPoints: [join(ROOT, 'scenes', scene, 'main.js')],
  bundle: true, format: 'esm', target: 'es2020', write: false, logLevel: 'warning',
  plugins: [{ name: 'lift', setup(b){
    b.onLoad({ filter: /\.js$/ }, args => {
      const hit = LIFT.filter(([re]) => re.test(args.path));
      if (!hit.length) return null;
      let src = readFileSync(args.path, 'utf8');
      for (const [, from, to] of hit) if (src.includes(from)){ src = src.replace(from, to); lifted.add(from); }
      return { contents: src, loader: 'js' };
    });
  } }],
})).outputFiles[0].text;
for (const [, from] of LIFT) if (!lifted.has(from)) console.warn(`warning: couldn't find "${from}" to lift; 2× stills may come out at half the dots`);

// a static server over _site
const SITE = join(ROOT, '_site');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const server = createServer((req, res) => {
  let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([.][.][\\/])+/, '');
  let f = join(SITE, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!f.startsWith(SITE) || !existsSync(f)){ res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise((ok, no) => server.once('error', no).listen(PORT, '127.0.0.1', ok));

const hasCwebp = spawnSync('cwebp', ['-version']).status === 0;
const PY_LOSSLESS = 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",lossless=True,quality=100,method=6)';
const PY_PALETTE = 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").quantize(256,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE,kmeans=3).save(sys.argv[2],"WEBP",lossless=True,quality=100,method=6)';
const py = (code, a, b) => spawnSync('python3', ['-I', '-c', code, a, b]).status === 0;
function encode(png, webp, palette){
  if (palette && py(PY_PALETTE, png, webp)) return '256 colours';
  if (hasCwebp && spawnSync('cwebp', ['-lossless', '-z', '9', '-quiet', png, '-o', webp]).status === 0) return palette ? 'full colour (no Pillow for the palette)' : 'lossless';
  if (py(PY_LOSSLESS, png, webp)) return palette ? 'full colour (palette failed)' : 'lossless';
  return null;
}

mkdirSync(OUT, { recursive: true });
const IGNORE = /GPU stall|GL Driver|swiftshader|Automatic fallback/i;
const total = {};
// one browser at a time, one page per size
for (const { suffix, w, h } of SIZES){
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('page error:', e.message));
  p.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.text())) console.log('page:', m.text()); });
  await p.route(`**/assets/playground/${scene}.js`, r => r.fulfill({ body: bundle, contentType: 'text/javascript' }));
  await p.goto(`http://127.0.0.1:${PORT}/playground/${URLS[scene] || page}.html?panel=off`, { waitUntil: 'load' });
  // the stage alone, full frame, no sliders, readout, hint or chrome
  await p.addStyleTag({ content: `.dusk{position:fixed!important;inset:0 auto auto 0!important;width:${w}px!important;height:${h}px!important;margin:0!important;max-width:none!important;min-height:0!important;z-index:99999!important;border-radius:0!important}.dusk__ctl,.dusk__read,.dusk__hint,.nav__close,.nav__theme,.pt{display:none!important}` });
  await p.evaluate(rows => { document.documentElement.setAttribute('data-pref-detail', String(rows)); document.documentElement.setAttribute('data-pref-dither', 'bayer'); }, h);
  await p.waitForFunction(() => document.querySelector('[data-dusk]').__lightsOn, null, { timeout: 300000 });
  // hold the detail where the panel's row count puts it: SwiftShader is slow enough
  // that the stage's adaptive step would otherwise coarsen the dots mid-run
  await p.evaluate(() => { const L = document.querySelector('[data-dusk]').__lightsOn; if (L.adapt) L.adapt(false); });
  await p.evaluate(() => dispatchEvent(new Event('resize')));
  await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelector('[data-dusk]').__lightsOn.stop(); window.requestAnimationFrame = () => 0; });
  for (const s of shots){
    const t = Date.now();
    const r = await p.evaluate(s => {
      const L = document.querySelector('[data-dusk]').__lightsOn;
      L.cam(s.cam || null); L.look(s.look || {});
      L.set(s.light, s.colour ?? 1); L.time(s.t ?? 12);
      L.frameSync(); L.frameSync(); // twice: a zoom change re-sizes the target on the first
      const c = document.querySelector('[data-dusk] canvas');
      return { w: c.width, h: c.height, url: c.toDataURL('image/png') };
    }, s);
    const png = join(TMP, s.name + suffix + '.png'), webp = join(OUT, s.name + suffix + '.webp');
    writeFileSync(png, Buffer.from(r.url.split(',')[1], 'base64'));
    const how = encode(png, webp, !!suffix && s.colour !== 0);
    if (how) total[suffix || '1x'] = (total[suffix || '1x'] || 0) + statSync(webp).size;
    console.log(`${s.name}${suffix}: ${r.w}×${r.h} dots, ${Date.now() - t} ms` + (how ? `, ${how}, ${(statSync(webp).size / 1024).toFixed(0)} KB → ${webp.replace(ROOT + '/', '')}` : `, PNG left at ${png}`));
    if (r.w !== w || r.h !== h) console.warn(`  warning: wanted ${w}×${h}, the canvas is not a dot per pixel`);
  }
  await browser.close();
}
server.close();
console.log('total:', Object.entries(total).map(([k, v]) => `${k} ${(v / 1048576).toFixed(2)} MB`).join(', '));
