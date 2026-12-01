# python3 map.py: writes map.svg (then snap.js for a PNG). World metres: x right, y away from the camera.
# Top-down plan of the Home Alone 2 block: world metres, x right, y up (away from the
# opening camera). Writes map.svg.
import math
S = 5.2                      # px per metre
X0, Y0 = -135, -75           # world origin of the map's bottom-left
MW, MH = 260, 205            # metres shown
PAD = 40
W = int(MW * S) + 2 * PAD; MAPH = int(MH * S) + 2 * PAD
LEG = 490
H = MAPH + LEG
def P(x, y): return (PAD + (x - X0) * S, PAD + (Y0 + MH - y) * S)
out = []
def add(s): out.append(s)
def rect(x0, y0, x1, y1, fill, stroke='none', sw=0, rx=0, extra=''):
    a = P(x0, y1); b = P(x1, y0)
    add(f'<rect x="{a[0]:.1f}" y="{a[1]:.1f}" width="{b[0]-a[0]:.1f}" height="{b[1]-a[1]:.1f}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>')
def text(x, y, s, size=14, fill='#2b2b33', weight=500, anchor='middle', ls=0, extra=''):
    p = P(x, y)
    add(f'<text x="{p[0]:.1f}" y="{p[1]:.1f}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" letter-spacing="{ls}" {extra}>{s}</text>')
def path(pts, stroke, sw=3, dash='', fill='none', extra=''):
    d = 'M' + ' L'.join(f'{P(*q)[0]:.1f},{P(*q)[1]:.1f}' for q in pts)
    add(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" {"stroke-dasharray=" + chr(34) + dash + chr(34) if dash else ""} {extra}/>')
def circle(x, y, r, fill, stroke='none', sw=0):
    p = P(x, y); add(f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')

add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Inter, sans-serif">')
add('<defs><marker id="arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>')
add(f'<rect width="{W}" height="{H}" fill="#f6f4ef"/>')
# ---- ground: snow-covered city blocks
rect(X0, Y0, X0 + MW, Y0 + MH, '#eceae4')
# park (south of the avenue)
rect(X0, Y0, X0 + MW, -3, '#e3ebe1')
# streets
ST = '#cdc8bf'
rect(X0, 0, X0 + MW, 20, ST)              # the avenue
rect(X0, 80, X0 + MW, 95, ST)            # back street
rect(40, 20, 55, 95, ST)                  # cross street (right)
rect(-62, 20, -47, 80, ST)                # cross street (left)
for x in range(-130, 126, 9): path([(x, 10), (x + 4.5, 10)], '#f6f4ef', 1.4)   # avenue centre line
# pavements
rect(X0, 20, -62, 23, '#dedad2'); rect(-47, 20, 40, 23, '#dedad2'); rect(55, 20, X0 + MW, 23, '#dedad2')
rect(X0, -3, X0 + MW, 0, '#dedad2')
# park wall along the avenue, with a gap for the path
for a, b in [(X0, -42), (-30, 54), (64, X0 + MW)]: path([(a, -3.5), (b, -3.5)], '#9c958a', 3)
path([(59, -3.5), (58, -20), (52, -33)], '#d6d1c6', 9)
# park paths
path([(-36, -3.5), (-38, -15), (-50, -28), (-62, -36), (-85, -48), (-120, -60)], '#d6d1c6', 9)
path([(-38, -15), (-10, -24), (25, -30), (70, -35), (120, -45)], '#d6d1c6', 9)
pond = [(-27, -75), (-27, -63), (2, -49), (48, -44), (74, -51), (104, -75)]
add('<path d="M' + ' L'.join(f'{P(*q)[0]:.1f},{P(*q)[1]:.1f}' for q in pond) + ' Z" fill="#cfe3ee" stroke="#a9c6d6" stroke-width="2"/>')
# lawn for the fireworks
add(f'<ellipse cx="{P(-88, -42)[0]:.1f}" cy="{P(-88, -42)[1]:.1f}" rx="{28*S:.1f}" ry="{16*S:.1f}" fill="#f2f4ef" stroke="#cfd8cb" stroke-width="2"/>')
# trees
import random
random.seed(4)
trees = []
for _ in range(400):
    x, y = random.uniform(-132, 122), random.uniform(-73, -7)
    if ((x + 88) / 31) ** 2 + ((y + 42) / 19) ** 2 < 1: continue
    if y < -40 and -32 < x < 110 and (y < -47 + (x - 2) * 0.1 if x < 48 else y < -42 - (x - 48) * 0.55): continue
    if 50 < x < 66 and y > -30: continue
    if all((x - a) ** 2 + (y - b) ** 2 > 60 for a, b in trees): trees.append((x, y))
for x, y in trees: circle(x, y, 7 + random.random() * 4, '#c7d3c3', '#b3c2ae', 1)
# lamp posts along the park wall
for x in range(-125, 121, 18): circle(x, -5.5, 2.6, '#e7b34a')
# the path from the left gate, under the bridge
path([(-36, -3.5), (-38, -22), (-44, -32), (-74, -40)], '#d6d1c6', 9)
# the bridge: a stone arch carrying the top path over it
rect(-47, -22.5, -29, -17.5, '#a39a8c', '#7d756a', 1.5, rx=2)
# the bird lady's bench, just past the bridge
rect(-50, -31, -44, -28.5, '#8a6f55', rx=2)
# ---- buildings
def bldg(x0, y0, x1, y1, fill, stroke='#b9b2a6'):
    rect(x0, y0, x1, y1, fill, stroke, 1.5, rx=2)
# the Plaza
bldg(-44, 24, 38, 79, '#e6cfaa', '#b99c74')
rect(-44, 24, 38, 79, 'url(#none)')
for x in range(-40, 36, 8): rect(x, 24, x + 4, 25.5, '#c9ac82')   # the front's bays
rect(-6, 20.5, 6, 24, '#9b2f2f', rx=1)   # the awning over the entrance
circle(-20, 21.8, 2.2, '#d9d4c7', '#9b9488', 1); circle(20, 21.8, 2.2, '#d9d4c7', '#9b9488', 1)   # planters
# flag poles
for x in (-14, -10, 10, 14): circle(x, 24.8, 1.6, '#5f6b7a')
# the toy shop, then three doors down the brownstone, on the back street
bldg(-132, 96.5, -100, 124, '#e4a99a', '#b8786a')
for x in (-129, -119, -109): rect(x, 96.5, x + 7, 98.5, '#f7e9b9')   # shop windows, lit
rect(-119, 95.6, -113, 96.5, '#7a2c2c')
H = [-98, -88.6, -79.2, -69.8, -60.4, -51]
for i in range(5):
    ours = i == 2
    bldg(H[i], 96.5, H[i + 1] - .5, 118, '#a8775a' if ours else '#cdb8a5', '#7e5640' if ours else '#ad9886')
    rect((H[i] + H[i + 1]) / 2 - 2, 94, (H[i] + H[i + 1]) / 2 + 2, 96.5, '#7e5640' if ours else '#b8a492', rx=1)
# neighbours behind
for x0, x1 in [(-48, 30), (34, 70), (74, 110), (114, 125)]: bldg(x0, 96.5, x1, 124, '#d9d4cb')
bldg(-135, 24, -66, 76, '#e6e2da')
bldg(59, 60, 125, 78, '#d9d4cb')
# brownstone terrace along the avenue, right of the cross street
xs = [59, 69, 79, 89, 99, 109, 119]
for i in range(len(xs) - 1):
    bldg(xs[i], 24, xs[i + 1] - .6, 56, '#d9d4cb')
# ---- routes
CAB, LIMO, KEV, BURG = '#e2a713', '#4b5563', '#d23b3b', '#3a3a52'
path([(123, 13), (40, 13), (24, 14.5), (12, 17), (4, 18)], CAB, 4, extra='marker-end="url(#arr)"')
path([(123, 11), (38, 11), (20, 13.5), (2, 17.5), (-20, 15), (-40, 13), (-47, 16), (-51, 23), (-51, 84), (-58, 88), (-84, 88.5), (-110, 91)], LIMO, 4, '10 7', extra='marker-end="url(#arr)"')
path([(0, 16), (0, 22)], KEV, 3, '2 5', extra='marker-end="url(#arr)"')
path([(-113, 92), (-116, 95.5)], KEV, 3, '2 5', extra='marker-end="url(#arr)"')
path([(-112, 94.3), (-88, 94.3)], KEV, 2.4, '2 5', extra='opacity=".6" marker-end="url(#arr)"')
path([(-104, 91.5), (-90, 92.8), (-76, 94), (-74.5, 96)], KEV, 3, '2 5', extra='marker-end="url(#arr)"')
path([(-74.5, 100), (-62, 84)], '#6b5a40', 2.5)
path([(-62, 84), (-55, 80), (-55, 3), (-38, -3), (-38, -22), (-44, -32), (-72, -39)], KEV, 3, '2 5', extra='marker-end="url(#arr)"')
path([(-133, 93.5), (-122, 93.5), (-117, 95.5)], BURG, 2.4, '6 5', extra='opacity=".6" marker-end="url(#arr)"')
star = P(-115.5, 97.5)
add(f'<path d="M{star[0]},{star[1]-11} L{star[0]+4},{star[1]-3} L{star[0]+12},{star[1]} L{star[0]+4},{star[1]+3} L{star[0]},{star[1]+11} L{star[0]-4},{star[1]+3} L{star[0]-12},{star[1]} L{star[0]-4},{star[1]-3} Z" fill="#e2a713" stroke="#9a6f08" stroke-width="1.5"/>')
path([(-114, 93), (-90, 92.5), (-80, 92.5)], BURG, 2.4, '6 5', extra='opacity=".6" marker-end="url(#arr)"')
path([(-60, 82), (-57, 78), (-57, 3), (-40, -3), (-39.5, -22), (-38.5, -25)], BURG, 2.4, '6 5', extra='opacity=".6" marker-end="url(#arr)"')
# police, drawn by the fireworks
for x in (-112, -97, -82, -20, -6, 8): rect(x - 2.5, 3, x + 2.5, 5.2, '#1d2b4a', rx=1)
random.seed(9)
for _ in range(26):
    x, y = random.uniform(-42, 36), random.uniform(20.6, 23.2)
    circle(x, y, 2.3, random.choice(['#c0503f', '#3e6d8e', '#7a5c3e', '#4d7a4f', '#8b6aa8', '#2b2b33']))
# Marv down
p = P(-77, 92)
add(f'<g stroke="{BURG}" stroke-width="3.4" stroke-linecap="round"><line x1="{p[0]-8}" y1="{p[1]-8}" x2="{p[0]+8}" y2="{p[1]+8}"/><line x1="{p[0]+8}" y1="{p[1]-8}" x2="{p[0]-8}" y2="{p[1]+8}"/></g>')
# fireworks
for (x, y, r) in [(-100, -38, 14), (-84, -48, 10), (-108, -52, 9)]:
    c = P(x, y)
    for k in range(12):
        a = k * math.pi / 6
        add(f'<line x1="{c[0] + math.cos(a)*r*.35:.1f}" y1="{c[1] + math.sin(a)*r*.35:.1f}" x2="{c[0] + math.cos(a)*r:.1f}" y2="{c[1] + math.sin(a)*r:.1f}" stroke="#d6457a" stroke-width="2" stroke-linecap="round"/>')
# pigeons near the bench
for (x, y) in [(-37, -25), (-35.5, -27), (-39, -27.5), (-36, -24), (-40.5, -25.5), (-34, -25.5)]: circle(x, y, 2.2, '#7d8592')
# ---- cameras: position, look-at, number
CAMS = []
def cam(n, at, to, half=24):
    a = P(*at); ang = math.atan2(P(*to)[1] - a[1], P(*to)[0] - a[0]); L = 95
    l = (a[0] + L * math.cos(ang - math.radians(half)), a[1] + L * math.sin(ang - math.radians(half)))
    r = (a[0] + L * math.cos(ang + math.radians(half)), a[1] + L * math.sin(ang + math.radians(half)))
    add(f'<path d="M{a[0]:.1f},{a[1]:.1f} L{l[0]:.1f},{l[1]:.1f} A{L},{L} 0 0 1 {r[0]:.1f},{r[1]:.1f} Z" fill="#2f6fe0" fill-opacity=".16" stroke="#2f6fe0" stroke-width="1.5"/>')
    add(f'<circle cx="{a[0]:.1f}" cy="{a[1]:.1f}" r="17" fill="#2f6fe0"/><text x="{a[0]:.1f}" y="{a[1]+6:.1f}" font-size="17" font-weight="700" fill="#fff" text-anchor="middle">{n}</text>')
# camera path between stops (drawn under the stops)
def frame(n, x0, y0, x1, y1, txt, br=False):
    rect(x0, y0, x1, y1, '#2f6fe0', '#2f6fe0', 2.5, rx=6, extra='fill-opacity=".06" stroke-dasharray="9 6"')
    a = P(x0, y1)
    if br: a = (P(x1, y0)[0] - len(txt) * 7.6 - 70, P(x1, y0)[1] - 44)
    add(f'<circle cx="{a[0]+20:.1f}" cy="{a[1]+20:.1f}" r="15" fill="#2f6fe0"/><text x="{a[0]+20:.1f}" y="{a[1]+25.5:.1f}" font-size="15" font-weight="700" fill="#fff" text-anchor="middle">{n}</text>')
    add(f'<rect x="{a[0]+38:.1f}" y="{a[1]+10:.1f}" width="{len(txt)*7.6+12:.1f}" height="21" rx="4" fill="#f6f4ef" fill-opacity=".9"/><text x="{a[0]+44:.1f}" y="{a[1]+25:.1f}" font-size="13" font-weight="700" fill="#2f6fe0">{txt}</text>')
frame(1, -48, -2, 42, 82, 'dawn to midday')
frame(2, -135, 62, -44, 128, 'afternoon to night')
frame(3, -112, -50, -22, 2, 'late: the park')
frame(4, -133, -73, 123, 129, 'the end: pull back, fireworks, police', True)
c0, c1 = P(-125, -68), P(-117, -44)
add(f'<line x1="{c0[0]:.1f}" y1="{c0[1]:.1f}" x2="{c1[0]:.1f}" y2="{c1[1]:.1f}" stroke="#2f6fe0" stroke-width="5" stroke-linecap="round" marker-end="url(#arr)"/>')
add(f'<text x="{c0[0]+18:.1f}" y="{c0[1]-4:.1f}" font-size="12" font-weight="700" fill="#2f6fe0">camera faces this way all day, outside, looking down</text>')
for c in CAMS: cam(*c)
# ---- labels
def label(x, y, s, size=15, fill='#2b2b33', weight=600, ls=1.2): text(x, y, s, size, fill, weight, ls=ls)
label(-3, 52, 'THE PLAZA', 22, '#6b4f2e', 700, 2)
label(-3, 44, 'hotel', 13, '#6b4f2e', 500, .5)
label(-116, 112, 'TOY', 15, '#7a3a2e', 700, 2); label(-116, 106, 'SHOP', 15, '#7a3a2e', 700, 2)
label(-100, 52, 'low buildings', 12, '#8a857c', 500, .4); label(-100, 46.5, '(the back street shows over them)', 11, '#8a857c', 500, .3)
label(-74.5, 112, 'BROWN', 10, '#fff', 700, .5); label(-74.5, 107, 'STONE', 10, '#fff', 700, .5); label(-88, 121, 'three doors down', 11, '#7e5640', 600, .2)
label(92, 41, 'shops and flats', 12, '#7d6a58', 500, .4)
label(-95, 10, 'THE AVENUE', 15, '#7b766d', 700, 3)
label(-100, 87.5, '', 13)
label(10, 86.5, 'back street', 12, '#7b766d', 500, .5)
add(f'<text transform="translate({P(47.5, 72)[0]+4:.1f},{P(47.5, 72)[1]:.1f}) rotate(-90)" font-size="12" fill="#7b766d" text-anchor="middle" font-weight="500">cross street</text>')
label(-95, -18, 'CENTRAL PARK', 17, '#5c7457', 700, 3)
label(-88, -58, 'the lawn (fireworks)', 12, '#5c7457', 500, .4)
label(-55, -33, 'bird lady', 11, '#6c5a48', 600, .3); label(-27, -27, 'pigeons', 11, '#5d6470', 500, .3); label(-38, -15.5, 'bridge', 11, '#5e574d', 700, .3); label(-50, 9, 'police (drawn by the fireworks)', 11, '#1d2b4a', 700, .2); label(40, -60, 'the pond (frozen)', 13, '#4f6f80', 600, .4)

label(-63, 91.5, 'Marv down', 12, BURG, 700, .3)
label(18, 26.5, 'entrance', 11, '#6b4f2e', 500, .3)
label(28, 16, 'cab and limo stop here', 11, '#4b5563', 500, .3)
label(-3, 32, 'the crowd: bellboys, guests with suitcases,', 11, '#6b4f2e', 600, .2); label(-3, 28.5, 'dog walkers, shoppers with presents', 11, '#6b4f2e', 600, .2)

label(-91, 101, 'brick', 11, '#9a6f08', 700, .2); label(-112, 85.5, 'the chase', 12, KEV, 700, .3)
# north-ish arrow: away from the opening camera
nx, ny = W - PAD - 30, PAD + 30
add(f'<g><circle cx="{nx}" cy="{ny}" r="24" fill="#fff" stroke="#cfcac0"/><path d="M{nx},{ny-15} L{nx+7},{ny+8} L{nx},{ny+3} L{nx-7},{ny+8} z" fill="#2b2b33"/><text x="{nx}" y="{ny+45}" font-size="11" text-anchor="middle" fill="#6b665e">away from the camera</text></g>')
# scale bar
sx, sy = PAD + 10, MAPH - PAD + 24
add(f'<line x1="{sx}" y1="{sy}" x2="{sx + 50*S}" y2="{sy}" stroke="#2b2b33" stroke-width="2"/><line x1="{sx}" y1="{sy-5}" x2="{sx}" y2="{sy+5}" stroke="#2b2b33" stroke-width="2"/><line x1="{sx+50*S}" y1="{sy-5}" x2="{sx+50*S}" y2="{sy+5}" stroke="#2b2b33" stroke-width="2"/><text x="{sx + 25*S}" y="{sy - 9}" font-size="12" text-anchor="middle" fill="#2b2b33">50 m</text>')
# ---- legend: the day
ly = MAPH + 10
add(f'<text x="{PAD}" y="{ly + 26}" font-size="24" font-weight="700" fill="#1f1f27">Home Alone 2: one block, dawn to night</text>')
add(f'<text x="{PAD}" y="{ly + 52}" font-size="14" fill="#5d5a54">One camera angle all day, like Home Alone’s; wide on each place, close on the action, following Kevin between them (blue: where it looks).</text>')
rows_old = [
  ('1', 'Dawn', 'A yellow cab pulls up at the Plaza. Kevin climbs out with his bag and goes in.'),
  ('1', 'Morning', 'A white stretch limo pulls up. Kevin gets in; the pizza is waiting for him inside.'),
  ('1 → 2', 'Late morning', 'The limo takes Kevin round to the toy shop behind the Plaza. The view slides up and left.'),
  ('2', 'Afternoon', 'Kevin goes into the toy shop. Harry and Marv hang about outside, eyeing the window.'),
  ('2 → 3', 'Sunset', 'The view slides right to the brownstone. Kevin’s traps: lights on, paint cans, a rope from the roof.'),
  ('3', 'Night', 'The burglars arrive. Kevin throws bricks from the roof; one hits Marv and he falls flat in the snow.'),
  ('3 → 4', 'Late', 'The view pulls back to everything. Kevin runs into the park; the bird lady’s pigeons cover the burglars by the pond; then fireworks.'),
]
rows = [
  ('1', 'Dawn', 'A yellow cab drifts in to the Plaza\u2019s kerb. Kevin gets out with his bag and goes in.'),
  ('1', 'Morning', 'The pavement fills: bellboys, guests with suitcases, dog walkers, shoppers with presents.'),
  ('1', 'Late morning', 'A white limo pulls up. The driver gets out holding a pizza box; Kevin takes it and gets in.'),
  ('1 → 2', 'Midday', 'The limo takes him round to the toy shop on the back street. Kevin goes in.'),
  ('2', 'Sunset', 'Kevin comes out with his shopping and walks off. The shop closes; Harry and Marv slip in as the lights go off.'),
  ('2', 'Dusk', 'Torches in the dark shop. Kevin comes back and throws a brick through the window. The alarm.'),
  ('2', 'Evening', 'They climb out after him: three doors down to the brownstone. Kevin up on the roof.'),
  ('2', 'Night', 'Bricks rain down. One hits Marv and he falls flat. Kevin slides down a rope and runs for the park.'),
  ('2 → 3', 'Late', 'Under the bridge, past the bird lady: her pigeons stop the burglars. Kevin sets off the fireworks; they bring the police.'),
]
y = ly + 92
for cam_, when, what in rows:
    add(f'<text x="{PAD}" y="{y}" font-size="15" font-weight="700" fill="#2f6fe0">{cam_}</text>')
    add(f'<text x="{PAD + 70}" y="{y}" font-size="15" font-weight="700" fill="#1f1f27">{when}</text>')
    add(f'<text x="{PAD + 190}" y="{y}" font-size="15" fill="#33333d">{what}</text>')
    y += 30
# key
ky = y + 18; kx = PAD
for col, dash, name in [(CAB, '', 'cab'), (LIMO, '10 7', 'limo'), (KEV, '2 5', 'Kevin'), (BURG, '6 5', 'Harry and Marv'), ('#2f6fe0', '9 6', 'what the camera frames')]:
    add(f'<line x1="{kx}" y1="{ky}" x2="{kx+40}" y2="{ky}" stroke="{col}" stroke-width="4" stroke-linecap="round" {"stroke-dasharray=" + chr(34) + dash + chr(34) if dash else ""}/>')
    add(f'<text x="{kx+50}" y="{ky+5}" font-size="14" fill="#33333d">{name}</text>')
    kx += 70 + len(name) * 8.5
add('</svg>')
open('map.svg', 'w').write('\n'.join(out))
print(W, H)
