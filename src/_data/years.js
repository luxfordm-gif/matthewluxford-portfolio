// Years designing, counted from the first job on the CV (2007). Worked out at
// every build; pages also refresh any [data-years] in the browser (base.njk),
// so it stays right between deploys.
module.exports = () => new Date().getFullYear() - 2007;
