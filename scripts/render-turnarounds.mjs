#!/usr/bin/env node
// Renders the Playground turnaround sheets (scenes/<name>/turnaround.js,
// scenes/kit/turnaround.js) to lossless WebP at their native dot size.
// Review-only, run by hand when a model changes; nothing on the site needs
// it. Needs Playwright's Chromium (not a dependency of the site):
//
//   NODE_PATH=$(npm root -g) node scripts/render-turnarounds.mjs [scene] [ids…]
//   node scripts/render-turnarounds.mjs lights-on kevin van
//
// The scene defaults to lights-on; its sheets land in
// src/assets/playground/<page>/turnaround-<id>.webp (lights-on → home-alone).
// It renders through SwiftShader, so it works in a cloud container too.
// Lossless WebP via cwebp if it's installed, else Pillow (python3), else
// the PNGs are left in the scratch folder for you to convert.
import * as esbuild from 'esbuild';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = { 'lights-on': 'home-alone' };
const [scene = 'lights-on', ...only] = process.argv.slice(2);
const OUT = join(ROOT, 'src', 'assets', 'playground', PAGES[scene] || scene);
const TMP = mkdtempSync(join(tmpdir(), 'turnaround-'));

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch (e){ console.error('Playwright not found: npm i -g playwright, then run with NODE_PATH=$(npm root -g)'); process.exit(1); }

const built = await esbuild.build({
  entryPoints: [join(ROOT, 'scenes', scene, 'turnaround.js')],
  bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'warning',
});
const js = built.outputFiles[0].text;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 600 } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('page:', m.text()); });
page.on('pageerror', e => console.log('page error:', e.message));
await page.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;background:#222"><canvas></canvas></body>');
await page.addScriptTag({ content: js });
const ids = only.length ? only : await page.evaluate(() => window.__turnaround.ids);
mkdirSync(OUT, { recursive: true });

const hasCwebp = spawnSync('cwebp', ['-version']).status === 0;
for (const id of ids){
  const t = Date.now();
  const { width, height, scale, box, url } = await page.evaluate(id => {
    const r = window.__turnaround.render(id);
    return { ...r, url: document.querySelector('canvas').toDataURL('image/png') };
  }, id);
  const png = join(TMP, `turnaround-${id}.png`), webp = join(OUT, `turnaround-${id}.webp`);
  writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'));
  let ok = false;
  if (hasCwebp) ok = spawnSync('cwebp', ['-lossless', '-z', '9', '-quiet', png, '-o', webp]).status === 0;
  if (!ok) ok = spawnSync('python3', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",lossless=True,quality=100,method=6)', png, webp]).status === 0;
  console.log(`${id}: ${width}×${height} dots, ${scale.toFixed(1)} a unit, margins ${box.top}/${box.right}/${box.bottom}/${box.left}, ${Date.now() - t} ms` + (ok ? `, ${(statSync(webp).size / 1024).toFixed(0)} KB → ${webp.replace(ROOT + '/', '')}` : `, PNG left at ${png}`));
}
await browser.close();
