# Playground 04: Home Alone 2 (the plan)

Planned with Matthew on 1 Dec 2026, before any scene code. Read this, `CLAUDE.md` (the "Making a Playground scene" playbook) and `docs/playground/learnings.md` before starting. This is the brief; the rough cut in blocks (`rough-cut/`) is the story and camera in plain shapes, signed off as the starting point.

![The block](map.webp)

## The place

One New York block at Christmas, cheated together: the Plaza on the avenue facing Central Park, the toy shop and the brownstone on the back street to the Plaza's left (the brownstone three doors down from the toy shop), the park across the avenue with a stone bridge, the bird lady's bench, a lawn for the fireworks and a frozen pond. `map.py` draws it (world metres: x right, y away from the camera; three.js uses z = -y).

- **The Plaza**: tall (~76 m, about 19 floors), front on the avenue, red canopy, flags, the crowd outside by day.
- **Low buildings** (~6 m) between the avenue and the back street, so the toy shop and brownstone show over them past the Plaza's left corner. The Plaza is too tall to hide anything behind it.
- **Toy shop**: x -132 to -100, lit shop windows, door at x -116.
- **Brownstone terrace**: five houses from x -98 to -51; ours is the third (x -79 to -70), with a stoop.
- **Park**: wall along the avenue with a gate at x -36; the path from it runs under a **stone bridge** (x -46 to -30, y -22 to -18); the bird lady's bench just past it; the lawn (x ~-88, y -42) where the fireworks go up; the frozen pond to the south-east.

## The camera

**One angle all day**, Home Alone's: from the front, a touch to the left (12°), looking down 30°. It never orbits or goes inside anything, so the buildings only need their fronts (like London). Like an edit, it opens **wide** on each place and pushes in **close** on the action, and **follows Kevin** between places. The long moves pull back mid-way so they never run into the Plaza. `SHOTS` in `rough-cut/main.js` has every framing; on a phone a wide shot fits 60% of the width and a close one 85%. The real scene will need the 16:9, 4:5 and phone framings locked on screenshots first (playbook step 3).

## The script (Light slider, dawn to night)

The camera only moves forward: Plaza, back street, park. Timings are the rough cut's seconds; the real scene maps them to Light.

| Rough cut | Beat |
|---|---|
| 0–8 s | **Dawn.** A yellow cab drifts from its lane in to the Plaza's kerb (over ~30 m, not a sharp turn). Kevin gets out with his bag and goes in; the cab drifts away. |
| 8–11 | **Morning.** The pavement fills: bellboys, guests with suitcases, dog walkers, shoppers carrying presents. |
| 11–18 | A white stretch limo drifts in. The driver gets out holding a pizza box. Kevin comes out, takes the pizza and gets in. |
| 19–24 | **Midday.** The limo drives round to the toy shop on the back street. Kevin gets out and goes in. |
| 29–34 | **Sunset.** Kevin comes out with his shopping and walks off screen. The shop closes, its lights go off, and Harry and Marv slip in. |
| 34–37 | **Dusk.** Torches moving in the dark shop. Kevin comes back and throws a brick through the window from the pavement. The alarm flashes. |
| 37–41 | They climb out after him: the chase, three doors down to the brownstone. Kevin in and up to the roof. |
| 44–49 | **Night.** Bricks from the roof onto the stoop; one hits Marv and he falls flat in the snow. |
| 49–57 | Kevin slides down a rope across the back street and runs for the park (down the side street, across the avenue, in at the gate). |
| 55–59 | **Late.** Under the bridge, past the bird lady. Her pigeons swoop and stop Harry and Marv as they come under after him. |
| 59–61 | Kevin reaches the lawn and sets off the fireworks. They loop from here on (the page left at night keeps the show going). |
| 61–67 | The fireworks bring the police: six cars along the park edge from both ends, lights flashing; the officers run in through the gate and surround the burglars. The pigeons take off across the park. |

Rules carried over: **no lettering anywhere** (blank canopy, flags, shop sign, cab roof light, plates, police cars); figures by costume and silhouette; Kevin in one strong colour nobody else wears so he reads small.

## Cast and references

Matthew is generating these in ChatGPT (at least 1536 px wide, plain light grey backdrop, no text, labels, logos or plates; turnarounds are front, three-quarter, side, back):

- **Key art**: the block at dusk from the camera's angle, matching the map, and a night version with fireworks.
- **Buildings** (front and three-quarter): the Plaza, the toy shop front, the brownstone (stoop, iron railings).
- **Vehicles** (turnarounds): the yellow cab, the white stretch limo; police cars optional.
- **Characters** (turnarounds, full body): Kevin, Harry and Marv in their *Home Alone 2* outfits (Home Alone's models can sit underneath), the bird lady, the limo driver (chauffeur's cap, pizza box), a bellboy, and one sheet of crowd figures (guest with suitcase, dog walker and dog, shopper with presents). London's shoppers, couple and dog can be restyled for the crowd.
- Optional: pigeons, Central Park lamp posts and wall, the bridge.

Reference sheets that go on the page lose every word, plate and logo (faces stay), as on Home Alone and London.

## The rough cut

`rough-cut/main.js` is the whole cut as one pure function of time: plain boxes, capsules for people (Kevin red), boxes for cars, a caption per beat. How to render it is at the top of `rough-cut/render.js`. It's for timing, framing and story, not looks: the real scene is built in `scenes/home-alone-2/` from `scenes/painted-row/` (playbook step 2), and this file is the reference for positions, routes and timings.

Notes from the cut:

- Kevin's run to the park is ~160 m in 8 s: fast. Moving the gate and bridge nearer the side street would shorten it.
- 74 s is fine for the page (the visitor drives the slider) but long for a Reel: trim at the Plaza and the park.
- The phone framings need their own pass; shrunk from 16:9 the action sits high with empty foreground.
