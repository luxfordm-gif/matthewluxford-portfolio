#!/usr/bin/env node
// Renders the Home Alone wall tile's loop frames (800×500 dots, night, full colour,
// the tile still's framing) by stepping the scene's own clock, so the string lights
// twinkle and the snow drifts. Frames go to a folder; tile-loop.sh encodes them.
// Env: SCENE (default lights-on), PAGE (url name, default home-alone), LIGHT, LOOK (json),
// SNOW_ONLY=1 holds the scene's clock still and moves only the falling snow (post pass).
//   NODE_PATH=<playwright's node_modules> node scripts/render-tile-loop.mjs <outdir> [frames] [fps]
import * as esbuild from 'esbuild';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [out, N = '72', FPS = '12'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
if (!process.env.SKIP_BUILD) spawnSync('npm', ['run', 'build', '--silent'], { cwd: ROOT, stdio: 'inherit' });
const SITE = join(ROOT, '_site');
const server = createServer((req, res) => {
  let f = join(SITE, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([.][.][\\/])+/, ''));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!f.startsWith(SITE) || !existsSync(f)){ res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' }[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise(ok => server.listen(8091, '127.0.0.1', ok));
const SCENE = process.env.SCENE || 'lights-on', PAGE = process.env.PAGE || 'home-alone', SNOW = !!process.env.SNOW_ONLY;
const bundle = SNOW ? (await esbuild.build({ entryPoints: [join(ROOT, 'scenes', SCENE, 'main.js')], bundle: true, format: 'esm', target: 'es2020', write: false, logLevel: 'warning',
  plugins: [{ name: 'snow', setup(b){ b.onLoad({ filter: /main\.js$/ }, a => { let src = readFileSync(a.path, 'utf8'); if (!src.includes('st.post.uT.value = t;')) return null; return { contents: src.replace('st.post.uT.value = t;', 'st.post.uT.value = window.__snowT ?? t;'), loader: 'js' }; }); } }] })).outputFiles[0].text : null;
const w = 800, h = 500;
const b = await chromium.launch({ executablePath: process.env.CHROME, args: process.env.CHROME ? ['--headless=new'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('page error:', e.message));
if (bundle) await p.route(`**/assets/playground/${SCENE}.js`, r => r.fulfill({ body: bundle, contentType: 'text/javascript' }));
await p.goto(`http://127.0.0.1:8091/playground/${PAGE}.html?panel=off`, { waitUntil: 'load' });
await p.addStyleTag({ content: `.dusk{position:fixed!important;inset:0 auto auto 0!important;width:${w}px!important;height:${h}px!important;margin:0!important;max-width:none!important;min-height:0!important;z-index:99999!important;border-radius:0!important}.dusk__ctl,.dusk__read,.dusk__hint,.nav__close,.nav__theme,.pt,.dusk__call{display:none!important}` });
await p.evaluate(rows => { document.documentElement.setAttribute('data-pref-detail', String(rows)); document.documentElement.setAttribute('data-pref-dither', 'bayer'); }, h);
await p.waitForFunction(() => document.querySelector('[data-dusk]').__lightsOn, null, { timeout: 300000 });
await p.evaluate(() => document.querySelector('[data-dusk]').__lightsOn.adapt(false));
await p.evaluate(() => dispatchEvent(new Event('resize')));
await p.waitForTimeout(800);
await p.evaluate(() => { document.querySelector('[data-dusk]').__lightsOn.stop(); window.requestAnimationFrame = () => 0; });
for (let i = 0; i < +N; i++){
  const url = await p.evaluate(({ t, LOOK, LIGHT, SNOW }) => {
    const L = document.querySelector('[data-dusk]').__lightsOn;
    L.look(LOOK); L.set(LIGHT, 1); L.time(SNOW ? 20 : t); window.__snowT = t; L.frameSync(); L.frameSync();
    return document.querySelector('[data-dusk] canvas').toDataURL('image/png');
  }, { t: 20 + i / +FPS, LOOK: JSON.parse(process.env.LOOK || '{}'), SNOW: !!process.env.SNOW_ONLY, LIGHT: +(process.env.LIGHT || 1) });
  writeFileSync(join(out, `f${String(i).padStart(3, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
console.log('detail', await p.evaluate(() => document.querySelector('[data-dusk]').__lightsOn.detail()));
await b.close(); server.close();
