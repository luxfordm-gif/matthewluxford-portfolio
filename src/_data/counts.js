// Figures the Command dial shows, read from the homepage at build time.
const fs = require("fs");
const path = require("path");

module.exports = () => {
  const home = fs.readFileSync(path.join(__dirname, "..", "index.njk"), "utf8");
  const count = (re) => (home.match(re) || []).length;
  return {
    cases: count(/class="proj deck__card"/g),
    skills: count(/class="skills__word"/g),
  };
};
