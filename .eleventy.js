const fs = require("fs");
const path = require("path");

// pixel width from a WebP's header (lossy, lossless or extended)
function webpWidth(file) {
  const b = fs.readFileSync(file);
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8 ") return b.readUInt16LE(26) & 0x3fff;
  if (kind === "VP8L") return (b.readUInt16LE(21) & 0x3fff) + 1;
  return b.readUIntLE(24, 3) + 1;
}

// srcset + sizes for a case-study image that has an 800px "-sm" sibling
function responsive(src, sizes) {
  if (!src.endsWith(".webp")) return "";
  const sm = src.replace(/\.webp$/, "-sm.webp");
  const at = (u) => path.join(__dirname, "src", u);
  if (!fs.existsSync(at(sm))) return "";
  return ` srcset="${sm} ${webpWidth(at(sm))}w, ${src} ${webpWidth(at(src))}w" sizes="${sizes}"`;
}

const WIDE = "(max-width: 1400px) 100vw, 1400px";
const HALF = "(max-width: 760px) 100vw, 700px";

module.exports = function (eleventyConfig) {
  // copy static assets straight through
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "src/robots.txt": "robots.txt" });
  eleventyConfig.addPassthroughCopy({ "src/sitemap.xml": "sitemap.xml" });
  eleventyConfig.addPassthroughCopy({ "src/tone-of-voice.md": "tone-of-voice.md" });

  // keep original filenames — output /jlr.html not /jlr/index.html
  // so existing internal links (cv.html, jlr.html, etc.) keep working
  eleventyConfig.addGlobalData("eleventyComputed", {
    permalink: (data) => {
      if (data.permalink) return data.permalink;
      if (data.page && data.page.filePathStem) {
        return `${data.page.filePathStem}.html`;
      }
    },
  });

  // ----------------------------------------------------------------------
  // Case-study section shortcodes
  // Used inside any case-study .njk that extends layouts/case.njk —
  // turns repeated wrapper markup into named tags so the source reads as
  // content rather than scaffolding.
  // ----------------------------------------------------------------------

  // Top hero image — full-bleed picture at the top of the case body.
  // Optionally accepts a mobile-specific srcset.
  eleventyConfig.addShortcode("case_hero_image", function (src, alt, mobileSrc) {
    const source = mobileSrc
      ? `\n    <source media="(max-width: 760px)" srcset="${mobileSrc}" />`
      : "";
    return `<figure class="case__bleed case__bleed--top">
  <picture>${source}
    <img src="${src}"${responsive(src, "100vw")} alt="${alt}" loading="eager" fetchpriority="high" />
  </picture>
</figure>`;
  });

  // Body section — 1fr 2fr grid: h2 on the left, copy on the right.
  eleventyConfig.addPairedShortcode("case_body", function (content, title) {
    return `<section class="case__body">
  <h2>${title}</h2>
  <div class="case__body__copy">${content}</div>
</section>`;
  });

  // Coloured-card hero — title + lede on the left, freeform stats panel
  // on the right. Pass an optional marginTop override (Reps does this).
  eleventyConfig.addPairedShortcode("case_hero", function (content, title, lede, marginTop) {
    const style = marginTop ? ` style="margin-top:${marginTop}"` : "";
    return `<section class="case__hero" data-nav-dark${style}>
  <div class="case__hero-grid">
    <div>
      <h2>${title}</h2>
      <p>${lede}</p>
    </div>
    <div class="case__hero-stats">${content}</div>
  </div>
</section>`;
  });

  // Single stat card inside a case_hero stats panel.
  eleventyConfig.addShortcode("hero_stat", function (num, lab) {
    return `<div class="hero-stat">
        <div class="hero-stat__num">${num}</div>
        <div class="hero-stat__lab">${lab}</div>
      </div>`;
  });

  // Editorial featured image with optional caption.
  eleventyConfig.addShortcode("case_feature", function (src, alt, caption) {
    const cap = caption
      ? `\n  <figcaption class="case__caption">— ${caption}</figcaption>`
      : "";
    return `<figure class="case__feature">
  <img src="${src}"${responsive(src, WIDE)} alt="${alt}" loading="lazy" />${cap}
</figure>`;
  });

  // Full-bleed featured image (no max-width, no border-radius).
  eleventyConfig.addShortcode("case_feature_full", function (src, alt) {
    return `<figure class="case__feature case__feature--full">
  <img src="${src}"${responsive(src, "100vw")} alt="${alt}" loading="lazy" />
</figure>`;
  });

  // Two-up split image row.
  eleventyConfig.addShortcode("case_split", function (src1, alt1, src2, alt2) {
    return `<div class="case__split">
  <img src="${src1}"${responsive(src1, HALF)} alt="${alt1}" loading="lazy" />
  <img src="${src2}"${responsive(src2, HALF)} alt="${alt2}" loading="lazy" />
</div>`;
  });

  // Two-up gallery (rounded, near the foot of a page).
  eleventyConfig.addShortcode("case_gallery", function (src1, alt1, src2, alt2) {
    return `<div class="case__gallery">
  <img src="${src1}" alt="${alt1}" loading="lazy" />
  <img src="${src2}" alt="${alt2}" loading="lazy" />
</div>`;
  });

  // Pull quote — italic Fraunces with optional attribution.
  eleventyConfig.addPairedShortcode("case_quote", function (content, attribution) {
    const cite = attribution ? `\n  <cite>${attribution}</cite>` : "";
    return `<blockquote class="case__quote">
  <p>${content}</p>${cite}
</blockquote>`;
  });

  // Outcomes — three big numbers. Wrap with {% outcomes %} … {% endoutcomes %}
  // and use {% outcome num, lab %} inside.
  eleventyConfig.addPairedShortcode("outcomes", function (content) {
    return `<section class="outcomes">${content}</section>`;
  });
  eleventyConfig.addShortcode("outcome", function (num, lab, modifier) {
    const cls = modifier ? `outcome outcome--${modifier}` : "outcome";
    return `<div class="${cls}">
    <span class="outcome__num">${num}</span>
    <span class="outcome__lab">${lab}</span>
  </div>`;
  });

  // Reel — a horizontal, snap-scrolling strip with a caption under each
  // slide (Reps, the Playground). Wrap with {% reel "label" %} … {% endreel %}
  // and use reel_phone (a Pixel frame around a screen) or reel_card (a plain
  // rounded image) inside. Pass "cards" as the second arg for the card variant.
  // Styles: the @shared: reel block in layouts/case.njk and
  // layouts/playground.njk; script: partials/reel-script.njk.
  eleventyConfig.addPairedShortcode("reel", function (content, label, variant, opts) {
    // "cards": images at natural aspect and a fixed height; "shots": the same
    // with a hairline border and paper background, for website screenshots.
    let cls = variant === "shots" ? "reel reel--cards reel--shots" : variant === "cards" ? "reel reel--cards" : "reel reel--phones";
    // { dots: 320, scaleSm: 1 } for dithered frames (Home Alone): every card
    // is `dots` tall times the reel's scale (1 CSS px a dot on desktop,
    // scaleSm on phones, .5 unless given), so pixel cards scale by whole numbers.
    let style = "";
    if (opts && opts.dots) {
      cls += " reel--dots";
      style = ` style="--reel-dots:${opts.dots}${opts.scaleSm ? `;--reel-scale-sm:${opts.scaleSm}` : ""}"`;
      // a dotted reel sits under a three.js stage: its images wait (data-src)
      // until the scene is up or the reel nears the screen, so they don't
      // take the bandwidth the scene needs to load (reel-script.njk)
      content = content.replace(/<img src="/g, '<img data-src="').replace(/ srcset="/g, ' data-srcset="');
    }
    return `<section class="${cls}"${style} aria-label="${label || "Gallery"}">
  <div class="reel__track" tabindex="0">${content}</div>
</section>`;
  });

  // A phone in a reel (a Pixel 10 Pro XL). The frame, status bar, camera and
  // gesture bar are CSS, so the image is just the screen content: a 1080×2404
  // Pixel screenshot with its own bars cropped off (1:1.965). Pass the
  // screen's top colour as bg and, if different, its bottom colour as
  // bottomBg so the status and gesture bars match.
  const phoneStatusGlyphs = `<svg viewBox="0 0 60 12" fill="currentColor" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx=".7"/><rect x="4.5" y="6" width="3" height="6" rx=".7"/><rect x="9" y="3.5" width="3" height="8.5" rx=".7"/><rect x="13.5" y="1" width="3" height="11" rx=".7"/><path d="M24 4.6a9 9 0 0 1 12 0l-1.5 1.7a6.8 6.8 0 0 0-9 0z"/><path d="M26.7 7.4a5.2 5.2 0 0 1 6.6 0L30 11z"/><rect x="42" y="1.5" width="15" height="9" rx="2.5" fill="none" stroke="currentColor" stroke-opacity=".45"/><rect x="43.5" y="3" width="12" height="6" rx="1.5"/><rect x="58.2" y="4.3" width="1.3" height="3.4" rx=".6" opacity=".45"/></svg>`;
  // Status bar and gesture bar colours: the screen's top colour behind the
  // status bar, its bottom colour behind the gesture bar, white text on dark.
  const isDark = (hex) => {
    const m = /^#([0-9a-f]{6})$/i.exec((hex || "").trim());
    if (!m) return false;
    const n = parseInt(m[1], 16);
    return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 < 0.45;
  };
  const phoneStyle = (bg, bottomBg) => {
    const parts = [];
    if (bg) { parts.push(`--sbg:${bg}`); if (isDark(bg)) parts.push("--sfg:#fff"); }
    const nbg = bottomBg || bg;
    if (nbg) { parts.push(`--nbg:${nbg}`); if (isDark(nbg)) parts.push("--nfg:#fff"); }
    return parts.length ? ` style="${parts.join(";")}"` : "";
  };
  eleventyConfig.addShortcode("reel_phone", function (src, alt, caption, bg, bottomBg) {
    const style = phoneStyle(bg, bottomBg);
    const cap = caption ? `\n  <figcaption class="reel__cap">${caption}</figcaption>` : "";
    return `<figure class="reel__item">
  <div class="phone"${style}>
    <div class="phone__screen">
      <div class="phone__status" aria-hidden="true"><span>9:41</span><i class="phone__cam"></i>${phoneStatusGlyphs}</div>
      <img src="${src}" alt="${alt}" loading="lazy" draggable="false" />
      <i class="phone__nav" aria-hidden="true"></i>
    </div>
  </div>${cap}
</figure>`;
  });

  // A phone in a reel playing a short clip (a screen recording with the
  // device's own bars cropped off). Muted, looping; JS plays it only while
  // it's on screen so the file never downloads for a reel nobody reaches.
  eleventyConfig.addShortcode("reel_video", function (src, poster, alt, caption, bg, bottomBg) {
    const style = phoneStyle(bg, bottomBg);
    const cap = caption ? `\n  <figcaption class="reel__cap">${caption}</figcaption>` : "";
    return `<figure class="reel__item">
  <div class="phone"${style}>
    <div class="phone__screen">
      <div class="phone__status" aria-hidden="true"><span>9:41</span><i class="phone__cam"></i>${phoneStatusGlyphs}</div>
      <video class="phone__video" data-src="${src}" poster="${poster}" muted loop playsinline preload="none" aria-label="${alt}"></video>
      <button class="phone__pause" type="button" aria-label="Play the recording"><svg class="i-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg><svg class="i-pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg></button>
      <i class="phone__nav" aria-hidden="true"></i>
    </div>
  </div>${cap}
</figure>`;
  });

  // A plain rounded image in a reel — natural aspect at a fixed height.
  // Optional opts: { width, height } (the image's own size, so the card holds
  // its shape before it loads), { srcset, sizes }, and { pixel: true } for a
  // dithered frame in a dotted reel: shown at its native dots times the
  // reel's scale with crisp pixels (needs height). A pixel card can also take
  // { hd: "<2× file>" }: the same frame rendered at twice the dots. It gets a
  // srcset by width, sized to the card (width on desktop, width × scaleSm on
  // phones, .5 unless given), so a 1× laptop and a 2× phone get the 1× file
  // and a 2× laptop the 2× one, each a device px a dot.
  eleventyConfig.addShortcode("reel_card", function (src, alt, caption, opts) {
    const o = Object.assign({}, opts);
    if (o.pixel && o.hd && o.width) {
      const sm = o.scaleSm || 0.5;
      o.srcset = `${src} ${o.width}w, ${o.hd} ${o.width * 2}w`;
      o.sizes = `(max-width: 760px) ${o.width * sm}px, ${o.width}px`;
    }
    const cap = caption ? `\n  <figcaption class="reel__cap">${caption}</figcaption>` : "";
    const attrs = [
      o.srcset ? ` srcset="${o.srcset}"` : "",
      o.sizes ? ` sizes="${o.sizes}"` : "",
      o.width && o.height ? ` width="${o.width}" height="${o.height}"` : "",
      o.pixel && o.height ? ` style="--img-dots:${o.height}"` : "",
    ].join("");
    // a landscape card (up to 2:1; a panorama already runs off the screen) is
    // capped on phones so the next slide shows (@shared: reel)
    const wide = !o.pixel && o.width > o.height && o.width <= o.height * 2;
    const cls = o.pixel ? `reel__card reel__card--pixel${o.hd ? " reel__card--hd" : ""}` : wide ? "reel__card reel__card--wide" : "reel__card";
    const ar = wide ? ` style="--ar:${o.width}/${o.height}"` : "";
    return `<figure class="reel__item">
  <div class="${cls}"${ar}><img src="${src}"${attrs} alt="${alt}" loading="lazy" draggable="false" /></div>${cap}
</figure>`;
  });

  // Two cards that share one slide on phones, one above the other (the
  // turnarounds: a reference over its model). On wider screens the wrapper
  // vanishes and they sit side by side. Styles: partials/dusk-css.njk.
  eleventyConfig.addPairedShortcode("reel_pair", function (content) {
    return `<div class="reel__pair">${content}</div>`;
  });

  // Ruled rows — a definition list with hairlines between rows, for facts,
  // steps or numbers without boxes (Reps). Variants: "steps" numbers the
  // rows 01, 02…; "big" sets the term as a large figure.
  eleventyConfig.addPairedShortcode("ruled", function (content, variant) {
    const cls = variant ? `ruled ruled--${variant}` : "ruled";
    return `<dl class="${cls}">${content}</dl>`;
  });
  eleventyConfig.addShortcode("ruled_row", function (term, text) {
    return `<div class="ruled__row"><dt>${term}</dt><dd>${text}</dd></div>`;
  });

  // Pill under a card in the homepage Featured work carousel — one short,
  // concrete fact about the work. Keep labels to two or three words.
  eleventyConfig.addShortcode("proj_tag", function (label) {
    return `<span class="proj__tag">${label}</span>`;
  });

  return {
    dir: {
      input: "src",
      includes: "_includes",
      data: "_data",
      output: "_site",
    },
    templateFormats: ["njk", "html"],
    htmlTemplateEngine: "njk",
  };
};
