// Previous and next for each case study, from the homepage deck, which is in
// date order (newest first). The ends loop, so every page has both sides: the
// last one's next is "Back to start", the first one's previous "Back to end". The deck is the one list: a new card joins here by itself.
const fs = require("fs");
const path = require("path");

const NOT_CASES = ["play.html"];
// names that differ from the card
const TITLES = { "riverfox.html": "River Fox", "jlr.html": "JLR: Design for Efficiency", "jlr-products.html": "JLR: Choosing and Owning" };

module.exports = () => {
  const home = fs.readFileSync(path.join(__dirname, "..", "index.njk"), "utf8");
  const cases = home.split('class="proj deck__card"').slice(1).map((card) => {
    const slug = card.match(/href="([^"]+)"/)[1];
    const name = card.match(/class="deck__mark"[^>]*>[^<]*<\/span>([^<]*)</)[1].trim();
    return { slug, title: (TITLES[slug] || name) + "." };
  }).filter((c) => !NOT_CASES.includes(c.slug));
  return Object.fromEntries(cases.map((c, i) => [c.slug, {
    prev: cases[i - 1] || cases[cases.length - 1], next: cases[i + 1] || cases[0],
    first: i === 0, last: i === cases.length - 1,
  }]));
};
