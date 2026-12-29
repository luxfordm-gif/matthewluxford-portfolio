# Case study playbook

Agreed with Matthew on 28 Dec 2026. Read this before touching any case study. Shape, copy and component rules stay where they are (CLAUDE.md: *Case-study template*, *Copy tone*, *Layout tells to avoid*); this is how the work is run and when it is done.

## Gold pages

**Skate Farm** (`src/skatefarm.njk`) and **Yoppie** (`src/yoppie.njk`, on `claude/yoppie-case-study` until merged). Open them beside whatever you are building. If a page and a gold page disagree, the gold page wins.

Section gaps are one value on every page: `--cs-chapter` in `partials/case-pattern.njk`. Change it there only, never per page.

## Gaps, lines and type (Matthew, 29 Dec 2026)

- **Section gap:** 88px desktop, 72px phone (`--cs-chapter`). A carousel under its own heading sits as close as any other picture.
- **Divider lines belong to content, not sections:** table rows, ruled lists, figure rows, before and after columns, the top and bottom of a carousel and between its slides, and above the next-project block. Never between ordinary sections.
- **Type, desktop / phone:** title 101/48; figure `--cs-figure` 123/48; small figure `--cs-figure-sm` 45/32; statement (once a page) 51/28; h2 36/26; pull quote 28/21; h3 21/19; lead 21/18; body 18/17; label and button 16, weight 600; caption 15 or 14.4, grey.
- **Carousel frames:** every slide in a carousel is the same size; tall pictures crop from the top, short ones sit top-aligned on their own background colour, captions on one line.
- Titles end in a full stop.
- **Before and after:** only `partials/split-view.njk` (`data-split`): SVG handle, starts in the middle, moves on a sideways drag or a tap on the handle, one sweep on first view.
- **Carousels on phones:** every slide fits the screen, so it snaps to the middle. Each one nudges left once to show it swipes; no dots, no auto-scroll, never shrink slides to force a peek.
- **Scroll-inside screens** use `.desk[data-scroll]`: the button sits inside the screen, bottom centre, with the down arrow, on laptop. On phones there is no button and no scrolling inside: the screen is 9:16, showing more of the page. Its one style is in `partials/case-story.njk`; never restyle or move it on a page.

## Order of work

1. Gold pages signed off and merged first.
2. Then one or two other pages at a time.
3. Shared parts (spacing, headings, carousel, figures, buttons, tools row, nav, footer) are changed in one chat only. Page chats use them and ask that chat for changes.

## Who does what

| Who | Job | Model |
|---|---|---|
| Overview chat | Order of work, status, Matthew's decisions | cheap |
| Page chat | One page | mid |
| Research subagent | Finds the real work in Figma and on the drives, never edits originals | cheap |
| Check script | Gate 1 | none |
| Design QA subagent | Gate 2, never a fork, has not seen the build | strongest |

## Done

All three gates, in order.

### 1. Measured

```bash
npm run build && npm run check && node scripts/check-case.mjs <page>
```

No FAIL lines. Read the WARN lines and fix any that are yours.

### 2. Judged

Run the `picky-qa` skill, and give the reviewer these as blocking questions:

- Is every job named at the top of the page shown further down, readable on a phone?
- Does each section say the problem, what he did and what came of it?
- Does every figure and claim have a source? Nothing invented.
- Is any picture too small or soft to read? Is any point or picture repeated?
- Is there anything personal in any picture or film frame?
- Opened beside the gold pages, is it as tight? Would a hiring design lead call it strong? If not, why?

### 3. Signed off

Matthew, on his phone.

## Fix it yourself first

Build, gate 1, gate 2, fix the clear bugs, then gates 1 and 2 again. Up to three rounds. Only then send him:

- one link,
- phone screenshots,
- at most three decisions, each with a recommendation.

## Feedback becomes a rule

Add each comment once: to `scripts/check-case.mjs` if it can be measured, here if it cannot. Never both.
