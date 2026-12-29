// Gate 1 of docs/case-study-playbook.md: measures a built case study.
//   npm run build && node scripts/check-case.mjs skatefarm yoppie
//   node scripts/check-case.mjs http://localhost:8791/yoppie.html   (a page served elsewhere)
// Exits 1 if anything FAILs. Needs Node 22+ and Google Chrome (or CHROME_PATH); no packages.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';

const args = process.argv.slice(2);
if (!args.length) { console.error('usage: node scripts/check-case.mjs <page|url> […]'); process.exit(2); }
const SIZES = [[360, 740], [390, 844], [1280, 800], [1920, 1080], [2560, 1440]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// serve _site
const SITE = join(process.cwd(), '_site');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(SITE, path === '/' ? 'index.html' : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// Chrome over its debugging protocol
const chromePath = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const profile = mkdtempSync(join(tmpdir(), 'check-case-'));
const chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
let port;
for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* not up yet */ } }
const ws = new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const waiting = new Map(); let errors = [];
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.reject(new Error(m.error.message)); else w.resolve(m.result); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text);
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { waiting.set(++id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

// runs inside the page
function measure() {
  const out = { fail: [], warn: [] }, W = document.documentElement.clientWidth;
  const R = (e) => e.getBoundingClientRect(), n = Math.round;
  const shown = (e) => R(e).width > 1 && R(e).height > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden="true"]');
  const name = (e) => (e.getAttribute('aria-label') || e.querySelector?.('h2')?.textContent || e.textContent.trim() || e.getAttribute('src') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const over = document.documentElement.scrollWidth - W;
  if (over > 0) out.fail.push(`sideways scroll: ${over}px`);

  const broken = [...document.images].filter((i) => i.getAttribute('src') && i.complete && !i.naturalWidth);
  broken.forEach((i) => out.fail.push(`broken image: ${i.getAttribute('src')}`));
  [...document.images].filter((i) => !i.hasAttribute('alt')).forEach((i) => out.fail.push(`image without alt: ${i.getAttribute('src')}`));
  [...document.querySelectorAll('video')].filter((v) => shown(v) && !v.poster && !v.parentElement.querySelector('img')).forEach((v) => out.fail.push(`film without a still: ${v.dataset.src || v.getAttribute('src') || v.querySelector('source')?.src}`));

  // one gap between sections: what sits above a section's content must match across the page
  const all = [...document.querySelectorAll('section.st-m')].filter(shown);
  const px = (e, p) => (e ? parseFloat(getComputedStyle(e)[p]) || 0 : 0);
  const gaps = all.slice(1).map((s) => {
    const prev = s.previousElementSibling;
    return prev?.matches('section.st-m') ? { s, v: n(px(prev, 'paddingBottom') + Math.max(px(prev, 'marginBottom'), px(s, 'marginTop')) + px(s, 'paddingTop')) } : null;
  }).filter(Boolean);
  if (gaps.length > 1) {
    const count = new Map(); gaps.forEach((g) => count.set(g.v, (count.get(g.v) || 0) + 1));
    const usual = [...count].sort((a, b) => b[1] - a[1])[0][0];
    gaps.filter((g) => Math.abs(g.v - usual) > 2).forEach((g) => out.fail.push(`section gap ${g.v}px, the page uses ${usual}px: ${name(g.s)}`));
  }

  // Role / Timeline / Scope: one line each
  for (const d of document.querySelectorAll('.case__meta dd')) {
    if (shown(d) && R(d).height > parseFloat(getComputedStyle(d).lineHeight) * 1.5) out.fail.push(`Role/Timeline/Scope wraps: ${name(d)}`);
  }

  // one heading style
  const h2s = [...document.querySelectorAll('section.st-m h2')].filter(shown);
  const styles = new Map();
  for (const h of h2s) { const s = getComputedStyle(h); const k = `${n(parseFloat(s.fontSize))}px/${s.fontWeight}`; styles.set(k, [...(styles.get(k) || []), name(h)]); }
  if (styles.size > 1) {
    const [main] = [...styles].sort((a, b) => b[1].length - a[1].length);
    for (const [k, list] of styles) if (k !== main[0]) out.fail.push(`heading style ${k}, others are ${main[0]}: ${list.join(' | ')}`);
  }

  // tap targets (links inside a sentence are exempt)
  for (const a of document.querySelectorAll('main a[href], main button, main input, body > section a[href], body > section button')) {
    if (!shown(a) || (getComputedStyle(a).display === 'inline' && a.closest('p,li,figcaption,dd'))) continue;
    const r = R(a);
    if (r.height < 43.5 || r.width < 24) out.warn.push(`tap target ${n(r.width)}×${n(r.height)}: ${name(a)}`);
  }

  // words
  const text = document.querySelector('main')?.innerText || document.body.innerText;
  const grab = (re) => [...new Set([...text.matchAll(re)].map((m) => text.slice(Math.max(0, m.index - 25), m.index + 25).replace(/\s+/g, ' ').trim()))].slice(0, 5);
  grab(/lorem|ipsum|dolor sit/gi).forEach((t) => out.fail.push(`placeholder text: ${t}`));
  grab(/\b0\d{4}[ ]?\d{6}\b|\b07\d{3}[ ]?\d{3}[ ]?\d{3}\b|\+44[ \d]{9,}/g).forEach((t) => out.fail.push(`looks like a phone number: ${t}`));
  grab(/[\w.+-]+@[\w-]+\.\w[\w.]*/g).forEach((t) => out.warn.push(`email address: ${t}`));
  grab(/[A-Za-z]'[A-Za-z]/g).forEach((t) => out.warn.push(`straight apostrophe: ${t}`));

  // contrast, only where the background is a flat colour
  // color-mix() computes to color(srgb r g b / a) with 0–1 channels
  const rgb = (c) => { const n = (c.replace(/^color\(srgb/, '').match(/[\d.]+(?:e-?\d+)?/g) || []).map(Number); return c.startsWith('color(') ? n.map((v, i) => (i < 3 ? v * 255 : v)) : n; };
  const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
  const flatBg = (e) => {
    for (; e; e = e.parentElement) {
      const s = getComputedStyle(e), c = rgb(s.backgroundColor);
      if (e !== document.body && e !== document.documentElement && s.backgroundImage !== 'none') return null;
      if (c.length === 3 || c[3] >= 0.95) return c;
      if (c[3] > 0) return null;
    }
    return null;
  };
  for (const e of document.querySelectorAll('h1,h2,h3,p,li,dt,dd,figcaption,a,button')) {
    if (!shown(e) || !e.closest('main,body > section') || ![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim().length > 2)) continue;
    const bg = flatBg(e), s = getComputedStyle(e), fg = rgb(s.color);
    if (!bg || (fg.length === 4 && fg[3] < 0.95)) continue;
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a), ratio = (hi + 0.05) / (lo + 0.05);
    const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.5 && +s.fontWeight >= 700);
    if (ratio < (big ? 3 : 4.5)) out.fail.push(`contrast ${ratio.toFixed(1)}:1 ${document.documentElement.dataset.theme || 'light'}: ${name(e)}`);
  }
  return out;
}

let failed = false;
try {
  for (const arg of args) {
    const url = /^https?:/.test(arg) ? arg : `${base}/${arg.replace(/\.html$/, '')}.html`;
    const found = { fail: new Map(), warn: new Map() };
    const note = (kind, msg, at) => found[kind].set(msg, [...(found[kind].get(msg) || []), at]);
    for (const [w, h, theme] of [...SIZES, [390, 844, 'dark'], [1280, 800, 'dark']]) {
      const at = theme ? `${w} dark` : String(w);
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      errors = [];
      await send('Runtime.enable', {}, sessionId);
      await send('Page.enable', {}, sessionId);
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 500 }, sessionId);
      if (w < 500) await send('Emulation.setTouchEmulationEnabled', { enabled: true }, sessionId);
      await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('theme','${theme || 'light'}')}catch(e){}` }, sessionId);
      const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)).result.value;
      const nav = await send('Page.navigate', { url }, sessionId);
      if (nav.errorText) throw new Error(`${url}: ${nav.errorText}`);
      for (let i = 0; i < 100 && (await evaluate('document.readyState')) !== 'complete'; i++) await sleep(100);
      if (!(await evaluate(`!!document.querySelector('h1')`))) throw new Error(`${url}: not a page (is it built?)`);
      // walk the page so lazy pictures load, then let fades finish
      await evaluate(`(async()=>{document.documentElement.style.scrollBehavior='auto';for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}scrollTo(0,0)})()`);
      await sleep(1200);
      const out = await evaluate(`(${measure})()`);
      out.fail.forEach((m) => note('fail', m, at));
      out.warn.forEach((m) => note('warn', m, at));
      errors.forEach((m) => note('fail', `page error: ${m}`, at));
      await send('Target.closeTarget', { targetId });
    }
    console.log(`\n${arg}`);
    for (const kind of ['fail', 'warn']) for (const [msg, at] of found[kind]) console.log(`  ${kind.toUpperCase()} ${msg}  [${[...new Set(at)].join(', ')}]`);
    console.log(found.fail.size ? `  ${found.fail.size} to fix` : '  passes');
    failed ||= found.fail.size > 0;
  }
} finally {
  chrome.kill();
  server.close();
  ws.close();
}
process.exit(failed ? 1 : 0);
