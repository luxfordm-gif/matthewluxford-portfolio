# An Instagram carousel straight from a scene's page Stills (render-stills.mjs):
# each 540x675-dot still scaled x2 nearest to 1080x1350 (Instagram's 4:5, so it
# isn't resampled; a dot is a crisp 2x2 block), numbered in posting order, and a
# last slide that ends like the Reel: the 1-bit still dimmed 60% with the URL in
# the middle. Use it when the page's stills are current (rendered after the last
# scene change); render-crops.mjs renders new close-ups when they aren't.
#   python3 scripts/social/stills-carousel.py <stills dir> <out dir> <name> [<name> ...] [--end <1-bit name>] [--url matthewluxford.co.uk/playground]
# e.g. A London Christmas (1 Dec 2026): a night opener, then the day in order
#   python3 scripts/social/stills-carousel.py src/assets/playground/painted-row /tmp/carousel \
#     night-window morning-shops midday-snowballs midday-dog afternoon-bus sunset-mini \
#     dusk-untie dusk-carry night-eye late-cat --end night-1bit
import os, sys
from PIL import Image, ImageDraw, ImageFont

args = sys.argv[1:]
def opt(k, d=None):
    if k in args:
        i = args.index(k); v = args[i + 1]; del args[i:i + 2]; return v
    return d
end, url = opt('--end'), opt('--url', 'matthewluxford.co.uk/playground')
src, out, names = args[0], args[1], args[2:]
os.makedirs(out, exist_ok=True)
FONTS = ['/usr/share/fonts/opentype/inter/Inter-Medium.otf', os.path.expanduser('~/Library/Fonts/Inter-Medium.otf'), '/Library/Fonts/Inter-Medium.otf']

def load(n):
    im = Image.open(os.path.join(src, f'still-{n}.webp')).convert('RGB')
    if im.size != (540, 675): sys.exit(f'still-{n}.webp is {im.size}, wanted 540x675')
    return im.resize((1080, 1350), Image.NEAREST)

slides = [(n, load(n)) for n in names]
if end:
    im = Image.blend(load(end), Image.new('RGB', (1080, 1350)), .6)
    f = next((ImageFont.truetype(p, 54) for p in FONTS if os.path.exists(p)), None) or sys.exit('Inter Medium not found')
    d = ImageDraw.Draw(im); b = d.textbbox((0, 0), url, font=f)
    x, y = (1080 - (b[2] - b[0])) // 2 - b[0], (1350 - (b[3] - b[1])) // 2 - b[1]
    d.text((x, y + 2), url, font=f, fill=(0, 0, 0)); d.text((x, y), url, font=f, fill=(255, 255, 255))
    slides.append((end, im))
for i, (n, im) in enumerate(slides, 1):
    p = os.path.join(out, f'{i:02d}-{n}.png'); im.save(p, optimize=True); print(p)
