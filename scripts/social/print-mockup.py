# Framed-print mock-up: built at 2160x2700, box-downsampled to 1080x1350;
# the artwork is pasted at a dot per pixel at each size (never resampled).
#   python3 scripts/social/print-mockup.py <dir with art-600.png and art-1200.png> [outdir]
# (render-crops.mjs writes both art files). Needs numpy, scipy and Pillow.
# The title under the print is Home Alone's: change `txt` for another scene.
import os, sys, numpy as np
from PIL import Image, ImageFont, ImageDraw, ImageFilter
RAW = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(RAW, 'print')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)
W, H = 2160, 2700
ART = (1200, 1500); MATS, MATT, MATB = 150, 150, 200; FR = 82
FW, FH = ART[0] + 2*MATS + 2*FR, ART[1] + MATT + MATB + 2*FR
FX0 = (W - FW)//2; FY0 = 296
FX1, FY1 = FX0 + FW, FY0 + FH
AX0, AY0 = FX0 + FR + MATS, FY0 + FR + MATT
MX0, MY0, MX1, MY1 = FX0 + FR, FY0 + FR, FX1 - FR, FY1 - FR
FLOOR = FY1 - 40   # wall meets floor; the frame's foot stands a little in front
assert all(v % 2 == 0 for v in (FX0, FY0, AX0, AY0, FW, FH)), (FX0, FY0, AX0, AY0)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def noise(h, w, scale, seed, aspect=(1, 1)):
    r = np.random.default_rng(seed)
    gh, gw = max(2, int(h/scale/aspect[0])), max(2, int(w/scale/aspect[1]))
    a = r.random((gh, gw)).astype(np.float32)
    return np.asarray(Image.fromarray(a, 'F').resize((w, h), Image.BICUBIC))
def fbm(h, w, scale, seed, oct=4, aspect=(1, 1)):
    t, amp, tot = 0, 1, 0
    for o in range(oct):
        t = t + amp * (noise(h, w, scale / 2**o, seed + o, aspect) - .5); tot += amp; amp *= .5
    return t / tot
from scipy.ndimage import gaussian_filter
def blur(a, r):
    return gaussian_filter(a.astype(np.float32), r)
def srgb(c): return np.array(c, np.float32) / 255

img = np.zeros((H, W, 3), np.float32)

# ---------------------------------------------------------------- brick wall
CH, BL, MO = 124, 372, 17         # course height, brick length (with joint), mortar
row = (yy // CH).astype(int)
off = np.where(row % 2 == 0, 0, BL/2) + (row % 3) * 9
bx = ((xx + off) // BL).astype(int)
lx = (xx + off) % BL; ly = yy % CH
bid = ((row + 50) * 7919 + (bx + 50) * 104729) % 100003
r2 = np.random.default_rng(3)
pal = np.array([[196, 104, 64], [172, 80, 50], [150, 62, 42], [208, 128, 84], [124, 52, 36], [184, 92, 58], [214, 142, 98], [140, 66, 46], [190, 86, 52], [160, 88, 62], [112, 46, 34], [200, 116, 72]], np.float32) / 255
pick = r2.integers(0, len(pal), 100003); tint = r2.normal(1, .06, 100003).astype(np.float32)
burn = r2.random(100003) < .14
gdir = r2.normal(0, 1, (100003, 2)).astype(np.float32)
bc = pal[pick[bid]] * tint[bid][..., None]
bc = np.where(burn[bid][..., None], bc * np.array([.66, .6, .6], np.float32), bc)
# a tone gradient across each brick, and big soft patches over the wall
gl = (gdir[bid, 0] * (lx / BL - .5) + gdir[bid, 1] * (ly / CH - .5)) * .22
patch = fbm(H, W, 420, 13, 3) * .5
tex = fbm(H, W, 60, 11, 4) * .55 + fbm(H, W, 9, 21, 3) * .4 + (np.random.default_rng(5).random((H, W)).astype(np.float32) - .5) * .16
brick = bc * (1 + gl + patch + tex * .5)[..., None]
# spalls (paler, rougher) and a few small pits
spall = np.clip((fbm(H, W, 30, 37, 3) - .18) * 6, 0, 1)
brick = brick * (1 - spall[..., None] * .0) + spall[..., None] * srgb([222, 150, 104]) * .35 * (1 + tex[..., None])
brick = brick / (1 + spall[..., None] * .35)
pits = noise(H, W, 5, 31); brick *= (1 - np.clip((pits - .86) * 3, 0, .3))[..., None]
# soft rounded arrises, lit from above
ex = np.minimum(lx - MO/2, BL - MO/2 - lx); ey = np.minimum(ly - MO/2, CH - MO/2 - ly)
edge = np.clip(np.minimum(ex, ey) / 9, 0, 1)
topl = np.clip(1 - (ly - MO/2) / 8, 0, 1) * (ly > MO/2)
botd = np.clip(1 - (CH - MO/2 - ly) / 10, 0, 1) * (ly < CH - MO/2)
brick *= (.8 + .2 * edge)[..., None]; brick += (topl * .06)[..., None]; brick *= (1 - botd * .15)[..., None]
mortar_c = srgb([168, 156, 140]) * (1 + fbm(H, W, 12, 41, 3)[..., None] * .5 + patch[..., None] * .5)
inj = (lx < MO/2) | (lx > BL - MO/2) | (ly < MO/2) | (ly > CH - MO/2)
# bed joint shaded under the brick above, head joints a little shaded on the left
msh = np.where(ly < MO/2, .55 + .45 * np.clip(ly / (MO/2), 0, 1), 1.0)
msh = np.where(ly > CH - MO/2, .88, msh)
msh = np.where((lx < MO/2) & (ly >= MO/2) & (ly <= CH - MO/2), .8 + .2 * lx / (MO/2), msh)
mortar = mortar_c * msh[..., None] * .78
wall = np.where(inj[..., None], mortar, brick)
# light: a warm pool upper left, falling off to the edges and the floor
d = np.sqrt(((xx - 760) / 1600) ** 2 + ((yy - 640) / 1500) ** 2)
lightf = 1.12 - .62 * np.clip(d, 0, 1.4) ** 1.5
lightf *= 1 - .4 * np.clip(1 - (FLOOR - yy) / 300, 0, 1) ** 2
wall *= lightf[..., None] * srgb([255, 238, 220])[None, None] / srgb([255, 238, 220]).max()
img[:FLOOR] = wall[:FLOOR]

# ---------------------------------------------------------------- floor
VPX, VPY = W * .5, 1250.0
fy = yy[FLOOR:] - VPY; fx = xx[FLOOR:] - VPX
u = fx / fy * 1000            # across the boards (constant along a board)
v = 1e5 / fy                  # depth
BW = 330
bi = np.floor(u / BW).astype(int); bu = (u / BW) - bi
plank = np.random.default_rng(9).normal(1, .09, 400).astype(np.float32)[(bi + 200) % 400]
hh = H - FLOOR
# grain: stretched noise in (u, v) space
def uvnoise(uu, vv, su, sv, seed):
    r = np.random.default_rng(seed); g = r.random((256, 256)).astype(np.float32)
    iu = (uu / su) % 256; iv = (vv / sv) % 256
    i0 = np.floor(iu).astype(int); j0 = np.floor(iv).astype(int); fu = iu - i0; fv = iv - j0
    fu = fu*fu*(3-2*fu); fv = fv*fv*(3-2*fv)
    a = g[j0 % 256, i0 % 256]; b = g[j0 % 256, (i0+1) % 256]; c = g[(j0+1) % 256, i0 % 256]; d2 = g[(j0+1) % 256, (i0+1) % 256]
    return (a*(1-fu)+b*fu)*(1-fv)+(c*(1-fu)+d2*fu)*fv
warp = uvnoise(u, v, 40, 300, 5) * 30
grain = uvnoise(u + bi * 77 + warp, v, 16, 90, 1) * .55 + uvnoise(u + bi * 31 + warp * .5, v, 5, 40, 2) * .3 + uvnoise(u + bi * 13, v, 60, 500, 3) * .15
hue = np.random.default_rng(10).normal(0, .04, (400, 3)).astype(np.float32)[(bi + 200) % 400]
wood = (srgb([206, 160, 112]) + hue * np.array([1, .8, .6], np.float32)) * (plank * (.84 + .3 * grain))[..., None]
# seams between boards, and the odd end joint
seam = np.clip(np.minimum(bu, 1 - bu) * BW / (2.2 * 1000 / fy * 1.0 + .6), 0, 1)
wood *= (.55 + .45 * seam)[..., None]
endj = ((np.floor((v + bi * 173) / 900) - np.floor((v + bi * 173 - 6) / 900)) > 0)
wood *= np.where(endj, .7, 1)[..., None]
fl = .92 + .12 * np.clip((yy[FLOOR:] - FLOOR) / hh, 0, 1)
fl *= 1 - .28 * np.clip(np.abs(xx[FLOOR:] - W*.5) / (W*.6), 0, 1) ** 2
fl *= 1 - .4 * np.clip(1 - (yy[FLOOR:] - FLOOR) / 60, 0, 1) ** 2     # ambient occlusion at the wall
img[FLOOR:] = wood * fl[..., None]

# ---------------------------------------------------------------- shadows
fmask = ((xx >= FX0) & (xx < FX1) & (yy >= FY0) & (yy < FY1)).astype(np.float32)
# leaning: the top rests on the wall, the foot stands out, so the shadow on
# the wall opens up towards the bottom (light from the upper left)
t = np.clip((yy - FY0) / FH, 0, 1)
sh = np.zeros_like(fmask)
for y in range(H):
    tt = (y - FY0) / FH
    dx = int(10 + 46 * np.clip(tt, 0, 1)); dy = int(8 + 22 * np.clip(tt, 0, 1))
    ys = y - dy
    if 0 <= ys < H: sh[y] = np.roll(fmask[ys], dx)
sh = blur(sh, 18) * .55 + blur(sh, 60) * .25
sh[FLOOR:] = 0
amb = blur(fmask, 120) * .18; amb[FLOOR:] = 0
img *= (1 - np.clip(sh + amb, 0, .8))[..., None]
# on the floor: a tight contact line and a soft pool in front of the foot
cont = np.zeros((H, W), np.float32)
cont[FY1-6:FY1+4, FX0+6:FX1-6] = 1
cs = blur(cont, 6) * .9 + blur(cont, 26) * .5
pool = ((xx > FX0 - 20) & (xx < FX1 + 70) & (yy > FLOOR) & (yy < FY1 + 20)).astype(np.float32)
cs += blur(pool, 34) * .35
cs[:FLOOR] = 0
img *= (1 - np.clip(cs, 0, .82))[..., None]

# ---------------------------------------------------------------- frame
inF = fmask.astype(bool) & ~((xx >= MX0) & (xx < MX1) & (yy >= MY0) & (yy < MY1))
dl, dr, dt, db = xx - FX0, FX1 - 1 - xx, yy - FY0, FY1 - 1 - yy
dmin = np.minimum(np.minimum(dl, dr), np.minimum(dt, db))
side = np.select([dmin == dt, dmin == db, dmin == dl], [0, 1, 2], 3)  # top, bottom, left, right
# moulding profile, height along the width (0 outer .. FR inner)
p = np.arange(FR + 1, dtype=np.float32)
h = np.zeros_like(p)
h += np.clip(np.sqrt(np.clip(1 - ((p - 9) / 9) ** 2, 0, 1)) * 9, 0, 9) * (p < 9) + 9 * (p >= 9)
h += np.clip((p - 9) * .12, 0, 4.8)                     # gently rising face
cove = (p > 48) & (p < 62); h -= np.where(cove, np.sin((p - 48) / 14 * np.pi) * 5, 0)
bead = (p >= 62) & (p < 74); h += np.where(bead, np.sin((p - 62) / 12 * np.pi) * 5, 0)
h -= np.where(p >= 74, (p - 74) * 2.2, 0)
slope = np.gradient(h)
dd = np.clip(dmin, 0, FR).astype(int)
nside = {0: (0, -1), 1: (0, 1), 2: (-1, 0), 3: (1, 0)}
L = np.array([-.55, -.83], np.float32)
dots = np.zeros((H, W), np.float32)
for k, (nx, ny) in nside.items():
    m = inF & (side == k)
    # surface rising inward tilts the normal outward
    dots[m] = slope[dd[m]] * (nx * L[0] + ny * L[1])
base_lit = {0: 1.15, 1: .78, 2: 1.05, 3: .82}
bl = np.vectorize(base_lit.get)(side).astype(np.float32)
along = np.where((side == 0) | (side == 1), xx, yy); across = np.where((side == 0) | (side == 1), yy, xx)
gr = np.zeros((H, W), np.float32)
g1 = fbm(H, W, 40, 71, 4, aspect=(1, 18)); g2 = fbm(H, W, 40, 81, 4, aspect=(18, 1))
gr = np.where((side == 0) | (side == 1), g1, g2)
wood_dark = srgb([46, 34, 28])
fc = wood_dark * (1 + gr * .9)[..., None]
shade = np.clip(bl * (.45 + 1.2 * np.clip(dots * 1.1 + .3, 0, 1.6)), .12, 2.6)
spec = np.clip(dots * 1.1 - .45, 0, 1) ** 2 * .6
fc = fc * shade[..., None] + spec[..., None] * srgb([235, 220, 200])
# mitre seams
mit = np.abs(np.abs(dl - dt) * (dl < FR) * (dt < FR)) + 0
for a, b in ((dl, dt), (dr, dt), (dl, db), (dr, db)):
    s = (np.abs(a - b) < 1.2) & (a < FR) & (b < FR)
    fc[s] *= .6
img = np.where(inF[..., None], fc, img)

# ---------------------------------------------------------------- mat
inM = (xx >= MX0) & (xx < MX1) & (yy >= MY0) & (yy < MY1)
mat = srgb([243, 240, 233]) * (1 + fbm(H, W, 6, 91, 3)[..., None] * .03)
mlight = 1.02 - .06 * ((xx - MX0) / (MX1 - MX0)) - .05 * ((yy - MY0) / (MY1 - MY0))
mat = mat * mlight[..., None]
# the frame's lip shades the mat along the top and left
lip = np.clip(1 - (yy - MY0) / 26, 0, 1) ** 2 * .22 + np.clip(1 - (xx - MX0) / 22, 0, 1) ** 2 * .16
lip += np.clip(1 - (MX1 - 1 - xx) / 8, 0, 1) ** 2 * .06 + np.clip(1 - (MY1 - 1 - yy) / 8, 0, 1) ** 2 * .05
mat = mat * (1 - lip)[..., None]
img = np.where(inM[..., None], mat, img)
# bevel of the mat window (cut at 45°; light from the upper left)
BV = 8
ax1, ay1 = AX0 + ART[0], AY0 + ART[1]
inB = (xx >= AX0 - BV) & (xx < ax1 + BV) & (yy >= AY0 - BV) & (yy < ay1 + BV) & ~((xx >= AX0) & (xx < ax1) & (yy >= AY0) & (yy < ay1))
bl2, br2, bt2, bb2 = AX0 - xx, xx - (ax1 - 1), AY0 - yy, yy - (ay1 - 1)
bm = np.maximum(np.maximum(bl2, br2), np.maximum(bt2, bb2))
bside = np.select([bm == bt2, bm == bb2, bm == bl2], [0, 1, 2], 3)
bcol = np.vectorize({0: .86, 1: 1.0, 2: .9, 3: .99}.get)(bside).astype(np.float32)
bev = srgb([250, 248, 243]) * bcol[..., None]
img = np.where(inB[..., None], bev, img)

bg2160 = np.clip(img, 0, 1)

def finish(scale, art, title):
    s = scale
    if s == 2: bg = bg2160.copy()
    else: bg = bg2160.reshape(H//2, 2, W//2, 2, 3).mean(axis=(1, 3))
    hh, ww = bg.shape[:2]
    a = np.asarray(art.convert('RGB'), np.float32) / 255
    x0, y0 = AX0 * s // 2, AY0 * s // 2
    assert a.shape[1] == ART[0] * s // 2 and a.shape[0] == ART[1] * s // 2
    # the mat's bevel casts a hair of shadow onto the print, top and left
    ay, ax = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
    k = s / 2
    shd = np.clip(1 - ay / (7 * k), 0, 1) ** 2 * .22 + np.clip(1 - ax / (6 * k), 0, 1) ** 2 * .16
    a = a * (1 - shd)[..., None]
    bg[y0:y0 + a.shape[0], x0:x0 + a.shape[1]] = a
    # a faint sheen on the glass across mat and print
    gy, gx = np.mgrid[0:hh, 0:ww].astype(np.float32) / (hh)
    band = np.exp(-((gx * 1.0 + gy * .55 - .62) / .09) ** 2) * .035 + np.exp(-((gx + gy * .55 - .82) / .035) ** 2) * .02
    m0 = (np.arange(ww)[None, :] >= MX0 * s // 2) & (np.arange(ww)[None, :] < MX1 * s // 2) & (np.arange(hh)[:, None] >= MY0 * s // 2) & (np.arange(hh)[:, None] < MY1 * s // 2)
    bg = bg + (band * m0)[..., None]
    # a touch of grain on the room (not the print)
    gn = np.random.default_rng(99 + s).normal(0, .008, (hh, ww)).astype(np.float32)
    roomm = ~m0
    bg = bg + (gn * roomm)[..., None]
    im = Image.fromarray((np.clip(bg, 0, 1) * 255 + .5).astype(np.uint8))
    if title:
        d = ImageDraw.Draw(im)
        f = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Medium.otf', int(30 * k))
        txt = 'Home Alone'
        # letter-spaced by hand
        sp = 5.5 * k
        widths = [d.textlength(c, font=f) for c in txt]
        tw = sum(widths) + sp * (len(txt) - 1)
        cx = (AX0 + ART[0] / 2) * k; cy = (AY0 + ART[1] + 100) * k
        x = cx - tw / 2
        for c, wdt in zip(txt, widths):
            d.text((x, cy), c, font=f, fill=(92, 86, 80), anchor='lm'); x += wdt + sp
    return im

for title, name in ((False, '01-framed-print'), (True, '01b-framed-print-title')):
    for s, art, suf in ((1, Image.open(RAW + '/art-600.png'), ''), (2, Image.open(RAW + '/art-1200.png'), '@2x')):
        im = finish(s, art, title)
        im.save(f'{OUT}/{name}{suf}.png', optimize=True)
        if s == 1: im.save(f'{OUT}/{name}.jpg', quality=95, subsampling=0, optimize=True)
print('ok', FX0, FY0, AX0, AY0, FLOOR)
