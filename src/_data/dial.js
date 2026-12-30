// What the Command dial toy fans out, read from the homepage at build time:
// every card in the case study deck, in deck order, and the number of skills.
const fs = require("fs");
const path = require("path");

// the figure each case shows; a new case shows its year until it has one here
const FIGURES = {
  "elfpost.html": ["160+", "elf ideas"],
  "skatefarm.html": ["38,000", "people since launch"],
  "riverfox.html": ["31", "enquiries, from none"],
  "reps.html": ["PDF", "into training days"],
  "jlr.html": ["35%", "less authoring time"],
  "collective.html": ["500%", "more enquiries"],
  "lifecake.html": ["2019", "Apple\u2019s Best of"],
  "yoppie.html": ["1", "creative in a team of nine"],
  "jlr-products.html": ["27", "markets"],
};

// deck cards that aren't case studies, and names the automatic shortening gets wrong
const NOT_CASES = ["play.html"];
const LABELS = { "jlr.html": "JLR efficiency", "jlr-products.html": "JLR ownership" };

module.exports = () => {
  const home = fs.readFileSync(path.join(__dirname, "..", "index.njk"), "utf8");
  const cases = home.split('class="proj deck__card"').slice(1).map((card) => {
    const href = card.match(/href="([^"]+)"/)[1];
    const year = card.match(/data-year="([^"]+)"/)[1];
    const mark = card.match(/class="deck__mark"[^>]*>([^<]*)</)[1].trim();
    let label = card.match(/class="deck__mark"[^>]*>[^<]*<\/span>([^<]*)</)[1].trim();
    // short enough for a segment: "The Skate Farm" is Skate Farm, and a long name is its mark
    label = label.replace(/^The /, "").replace(/ Events$/, "");
    if (label.length > 12) label = mark;
    label = LABELS[href] || label;
    const [fig, line] = FIGURES[href] || [year, label];
    return { label, fig, line, href: "/" + href };
  }).filter((c) => !NOT_CASES.includes(c.href.slice(1)));
  return { cases, skills: (home.match(/class="skills__word"/g) || []).length };
};
