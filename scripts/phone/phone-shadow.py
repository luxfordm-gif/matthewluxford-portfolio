"""Adds the soft shadow to a render from render-phone.mjs and writes the WebP.
python3 scripts/phone/phone-shadow.py render.png src/assets/…/name.webp [width]"""
import sys
from PIL import Image, ImageFilter
src, dst, width = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1100
im = Image.open(src).convert("RGBA").resize((1200, 1800), Image.LANCZOS)
im = im.crop(im.getbbox())
L, T, R, B = 130, 70, 130, 190
base = Image.new("RGBA", (im.width + L + R, im.height + T + B))
a = im.getchannel("A")
# far and soft, then mid, then the tight line where it sits
for dy, blur, op, inset in ((95, 60, .34, 30), (38, 24, .26, 10), (9, 7, .28, 2)):
    s = a.resize((a.width - 2 * inset, a.height - 2 * inset))
    m = Image.new("L", base.size); m.paste(s, (L + inset, T + inset + dy)); m = m.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * op))
    base = Image.alpha_composite(base, Image.merge("RGBA", (Image.new("L", base.size, 12), Image.new("L", base.size, 12), Image.new("L", base.size, 16), m)))
base.alpha_composite(im, (L, T))
base = base.resize((width, round(base.height * width / base.width)), Image.LANCZOS)
base.save(dst, "WEBP", quality=86, method=6, alpha_quality=90); print(dst, base.size)
