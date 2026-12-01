# python3 reel-contact.py frames 30 contact.png (PLAN=path/to/reel-plan.cjs): 8 frames evenly across the film,
# each at 270x480 (nearest), labelled with its time and Light value below
import glob, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

frames, fps, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
fs = sorted(glob.glob(f'{frames}/f*.png'))
n = 8
idx = [round(i * (len(fs) - 1) / (n - 1)) for i in range(n)]
PL = os.path.abspath(os.environ.get('PLAN', os.path.join(os.path.dirname(__file__), 'reel-plan.cjs')))
plan = json.loads(subprocess.check_output(['node', '-e', f'const p=require({json.dumps(PL)});console.log(JSON.stringify({idx}.map(f=>p.at(f,{fps}))))']))
W, H, PAD, LAB = 270, 480, 12, 34
sheet = Image.new('RGB', (n * W + (n + 1) * PAD, H + 2 * PAD + LAB), (16, 16, 20))
try:
    font = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Regular.otf', 16)
except OSError:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16)
d = ImageDraw.Draw(sheet)
for k, (i, st) in enumerate(zip(idx, plan)):
    im = Image.open(fs[i]).convert('RGB').resize((W, H), Image.NEAREST)
    x = PAD + k * (W + PAD)
    sheet.paste(im, (x, PAD))
    d.text((x, PAD + H + 9), f'{i / fps:5.1f}s   Light {st["light"]:.2f}   Colour {st["colour"]:.2f}', fill=(220, 220, 225), font=font)
sheet.save(out)
