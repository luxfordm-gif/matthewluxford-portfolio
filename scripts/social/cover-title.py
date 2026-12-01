# The Reel cover's text: a navy fade down from the top, the title in Inter Display
# Bold 122px, a warm line under it in Inter Medium 42px, both with a soft shadow.
#   python3 cover-title.py frame.png cover.json out.jpg [fontdir]
# frame.png is 1080x1920 (render-cover.mjs makes it). x/y in cover.json place the
# title's top left; the fade covers the top 900px, so keep the text in it. Keep y
# at 450 so every cover's title starts at the same height on the profile grid; a
# title too wide for one line (over ~900px at 122px) takes a list of lines, each
# 132px under the last, and the warm line sits 14px under the last one.
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

src, cfg, out = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
DIRS = [sys.argv[4]] if len(sys.argv) > 4 else []
DIRS += ['/usr/share/fonts/opentype/inter', os.path.expanduser('~/Library/Fonts'), '/Library/Fonts', '/usr/share/fonts/truetype/inter']
def font(names, size):
    for d in DIRS:
        for n in names:
            p = os.path.join(d, n)
            if os.path.exists(p): return ImageFont.truetype(p, size)
    sys.exit(f'Inter not found ({names[0]}): install Inter (rsms.me/inter) or pass its folder as the 4th argument')

im = Image.open(src).convert('RGB'); W, H = im.size
fade = Image.new('L', (W, H), 0); d = ImageDraw.Draw(fade)
for yy in range(900): d.line([(0, yy), (W, yy)], fill=int(150 * (1 - yy / 900) ** 1.5))
im = Image.composite(Image.new('RGB', (W, H), (8, 10, 38)), im, fade)

txt = Image.new('RGBA', (W, H), (0, 0, 0, 0)); t = ImageDraw.Draw(txt)
x, y = cfg.get('x', 96), cfg.get('y', 450)
fb = font(['InterDisplay-Bold.otf', 'Inter Display Bold.otf', 'Inter-Bold.otf'], 122)
for line in ([cfg['title']] if isinstance(cfg['title'], str) else cfg['title']):
    t.text((x, y), line, font=fb, fill=(255, 255, 255, 255)); y += 132
if cfg.get('sub'):
    t.text((x, y + 14), cfg['sub'], font=font(['Inter-Medium.otf', 'Inter Medium.otf'], 42), fill=(255, 214, 150, 255))
shadow = txt.split()[3].filter(ImageFilter.GaussianBlur(10)).point(lambda a: int(a * .6))
im.paste((0, 0, 20), (0, 0), shadow); im.paste(txt, (0, 0), txt)
im.save(out, quality=94)
# the profile grid shows the middle 3:4 of a Reel cover: check the title survives it
im.crop((0, 240, 1080, 1680)).resize((300, 400)).save(os.path.splitext(out)[0] + '-grid.png')
print(out)
