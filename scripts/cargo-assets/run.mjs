// Rebuilds src/assets/playground/cargo-run/ from the Poly Haven downloads (CC0, polyhaven.com).
// node scripts/cargo-assets/run.mjs <folder of downloads>   (needs puppeteer-core on NODE_PATH, Chrome, python3 + Pillow)
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import * as esbuild from 'esbuild';

const require = createRequire(path.join(process.env.NODE_PATH || process.cwd(), 'x.js'));
const puppeteer = require('puppeteer-core');
const here = path.dirname(new URL(import.meta.url).pathname);
const raw = path.resolve(process.argv[2]);
const out = path.join(here, '../../src/assets/playground/cargo-run');
await mkdir(out, { recursive: true });
const js = (await esbuild.build({ entryPoints: [path.join(here, 'bake.js')], bundle: true, format: 'esm', write: false })).outputFiles[0].text;
const server = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<script type="module" src="bake.js"></script>');
  if (url === '/bake.js') return res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(js);
  const file = path.join(raw, path.normalize(url));
  let data = null;
  try { data = await readFile(file); } catch { /* 404 below */ }
  res.writeHead(data ? 200 : 404).end(data);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.on('listening', r));
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'], protocolTimeout: 600000 });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction('window.bake');
const { images, parts, bin } = await page.evaluate(() => window.bake());
await browser.close();
server.close();
for (const [name, url] of Object.entries(images)) await writeFile(path.join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
await writeFile(path.join(out, 'models.bin'), Buffer.from(bin, 'base64'));
await writeFile(path.join(out, 'models.json'), JSON.stringify(parts));
execFileSync('python3', ['-P', path.join(here, 'pictures.py'), raw, out], { stdio: 'inherit' });
