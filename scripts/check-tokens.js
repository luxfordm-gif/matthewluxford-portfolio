#!/usr/bin/env node
// Palette drift check. The palette lives once in layouts/base.njk; page CSS
// must read tokens, never repeat the values. Anything listed here appearing
// outside base.njk fails the build with file:line. Object colours (a black
// card, a white badge on a dark card) are allowed: mark the line /* fixed */.
//
//   node scripts/check-tokens.js
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const BASE = path.join(SRC, "_includes", "layouts", "base.njk");

// palette literals that have a token
const LITERALS = [
  /#fafaf7/i, /#eae6dd/i, /#9a958d/i, /#736e66/i, /#27272a/i, /#c9c4b9/i,
  /rgba\(\s*250\s*,\s*250\s*,\s*247/i, /rgba\(\s*201\s*,\s*196\s*,\s*185/i,
  /rgba\(\s*241\s*,\s*239\s*,\s*234/i, /rgba\(\s*233\s*,\s*230\s*,\s*223/i, /#f6f4ef/i, /#eeebe4/i,
  // and the dark set
  /#0f0f0e/i, /#171716/i, /#f3f1ec/i, /#d6d3cc/i, /#8d887f/i, /#a9a49a/i, /#2a2927/i,
];
// pairings that break when --ink flips: a token background with a literal text colour
const PAIRS = [/background:\s*var\(--ink\)\s*;\s*color:\s*#fff\b/i, /background:\s*var\(--paper\)\s*;\s*color:\s*#000\b/i];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(njk|html|css)$/.test(e.name)) out.push(full);
  }
  return out;
}

const problems = [];
for (const file of walk(SRC)) {
  if (file === BASE) continue;
  const lines = fs.readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (/@media print/.test(line)) return; // print styles are deliberately black on white
    if (/<meta /.test(line)) return;          // theme-color is set by the head script
    if (/\/\*\s*fixed\s*\*\//.test(line)) return; // an object colour, kept in both themes on purpose
    for (const re of [...LITERALS, ...PAIRS]) {
      if (re.test(line)) { problems.push(`${path.relative(ROOT, file)}:${i + 1}  ${line.trim().slice(0, 110)}`); break; }
    }
  });
}

// Size tokens (base.njk): a literal that equals a token has to use it. One-off
// sizes are still allowed, as are game and scene artwork (not listed here).
const SIZED = ["_includes/layouts/case.njk", "_includes/layouts/playground.njk",
  "_includes/partials/case-story.njk", "_includes/partials/case-pattern.njk",
  "_includes/partials/tool-strip.njk", "index.njk", "cv.njk", "work-with-me.njk",
  "skatefarm.njk", "reps.njk", "riverfox.njk", "playground.njk",
  ...fs.readdirSync(path.join(SRC, "playground")).filter((f) => f.endsWith(".njk")).map((f) => "playground/" + f)];
const TOKENS = {
  "font-size": [".7rem", ".78rem", ".85rem", ".95rem", "1.05rem", "1.15rem"],
  "border-radius": ["4px", "8px", "14px", "20px", "999px"],
  gap: ["4px", "8px", "12px", "1rem", "1.25rem", "2rem"],
};
for (const name of SIZED) {
  const file = path.join(SRC, name);
  let skip = false; // the drawn phone is artwork
  fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (/@shared: phone\b/.test(line)) skip = true;
    if (/@end-shared/.test(line)) skip = false;
    if (skip || /@media print|\/\*\s*fixed\s*\*\//.test(line)) return;
    for (const [prop, values] of Object.entries(TOKENS)) {
      const re = new RegExp(`(?<![-\\w])(?:row-|column-)?${prop}\\s*:\\s*([^;{}"]+)`, "g");
      for (const m of line.matchAll(re)) {
        if (m[1].includes("(")) continue;
        if (m[1].trim().split(/\s+/).some((v) => values.includes(v.replace("!important", ""))))
          problems.push(`${path.relative(ROOT, file)}:${i + 1}  ${prop}: ${m[1].trim()} has a size token`);
      }
    }
  });
}

if (problems.length) {
  console.error("Values that should be tokens from layouts/base.njk — use the tokens:\n");
  for (const p of problems) console.error("  " + p);
  console.error(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log("Palette tokens — no hardcoded values outside base.njk. Size tokens: in use.");
