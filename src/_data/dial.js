// What the Command dial toy fans out, read from the homepage at build time:
// every card in the case study deck, in deck order, and the number of skills.
const fs = require("fs");
const path = require("path");

// the figure each case shows; a new case shows its year until it has one here
const FIGURES = {
  "elfpost.html": ["24", "nights of elf ideas"],
  "skatefarm.html": ["38,000", "people since launch"],
  "riverfox.html": ["31", "enquiries, from none"],
  "reps.html": ["4", "years of PDF plans"],
  "jlr.html": ["35%", "less build time"],
  "collective.html": ["500%", "more enquiries"],
  "lifecake.html": ["2019", "Apple\u2019s Best of"],
};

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
    const [fig, line] = FIGURES[href] || [year, label];
    return { label, fig, line, href: "/" + href };
  });
  return { cases, skills: (home.match(/class="skills__word"/g) || []).length };
};
