/* Renders the case-study phones: node scripts/phone/render-phone.mjs [id…]
   Each shot in shots.json is a page screenshot (no status bar) put on a 3D phone, saved as a
   transparent PNG in --out; phone-shadow.py adds the soft shadow and writes the WebP.
   Uses the Mac's own Chrome (CHROME_PATH to change it) and puppeteer from PUPPETEER_PATH. */
import { build } from "esbuild"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, "../.."), args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf("--" + n); return i < 0 ? d : args.splice(i, 2)[1]; };
const out = opt("out", path.join(root, ".phone-renders")); fs.mkdirSync(out, { recursive: true });
const puppeteer = createRequire(import.meta.url)(process.env.PUPPETEER_PATH || "puppeteer");
const js = (await build({ entryPoints: [path.join(here, "phone.js")], bundle: true, write: false, minify: true })).outputFiles[0].text;
const shots = JSON.parse(fs.readFileSync(path.join(here, "shots.json"))).filter(s => !args.length || args.includes(s.id));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
for (const s of shots) {
  const p = await browser.newPage(); p.on("pageerror", e => console.error(e.message));
  await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
  const page = "data:image/webp;base64," + fs.readFileSync(path.join(root, s.page)).toString("base64");
  const url = await p.evaluate(o => window.renderPhone(o), { width: 2400, height: 3600, ...s, page });
  fs.writeFileSync(path.join(out, s.id + ".png"), Buffer.from(url.split(",")[1], "base64")); console.log(s.id); await p.close();
}
await browser.close();
