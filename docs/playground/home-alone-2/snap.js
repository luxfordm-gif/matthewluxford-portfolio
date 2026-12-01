// node snap.js map.svg map.png: the map at 2x (NODE_PATH=$(npm root -g) for Playwright)
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const svg = require('fs').readFileSync(process.argv[2], 'utf8');
  const [w, h] = svg.match(/width="(\d+)" height="(\d+)"/).slice(1).map(Number);
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await p.setContent(`<html><body style="margin:0">${svg}</body></html>`); await p.waitForTimeout(300);
  await p.screenshot({ path: process.argv[3] }); await b.close(); })();
