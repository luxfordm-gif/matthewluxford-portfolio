#!/usr/bin/env node
// Bundles each three.js scene for the Playground: scenes/<name>/main.js
// (three tree-shaken in) to src/assets/playground/<name>.js, which Eleventy
// then copies through. The built files are gitignored; Netlify builds them
// on every deploy (npm run build runs this first).
//
//   node scripts/build-scenes.mjs           one build, minified
//   node scripts/build-scenes.mjs --watch   rebuild on save (npm run dev)
import * as esbuild from 'esbuild';
import { readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCENES = join(ROOT, 'scenes');
const OUT = join(ROOT, 'src', 'assets', 'playground');
const watch = process.argv.includes('--watch');

const entryPoints = {};
for (const d of readdirSync(SCENES, { withFileTypes: true })){
  if (!d.isDirectory() || d.name === 'kit') continue;
  const main = join(SCENES, d.name, 'main.js');
  if (existsSync(main)) entryPoints[d.name] = main;
  // a scene with a page-level game (Insta Drop) bundles it on its own, so
  // the game loads without three.js: scenes/<name>/game.js -> <name>-game.js
  const game = join(SCENES, d.name, 'game.js');
  if (existsSync(game)) entryPoints[d.name + '-game'] = game;
}

const options = {
  entryPoints, outdir: OUT, bundle: true, format: 'esm', target: 'es2020',
  minify: !watch, sourcemap: watch ? 'inline' : false, legalComments: 'none',
  logLevel: 'info',
};
if (watch){
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
