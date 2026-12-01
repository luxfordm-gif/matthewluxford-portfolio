# python3 sheet.py <probe dir> <out.png> <cols> <tile w> <tile h>: a contact sheet of render.js --probe frames
import sys, glob
from PIL import Image
d, out, cols, tw, th = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
fs = sorted(glob.glob(d + '/p-*.png'), key=lambda f: float(f.split('p-')[1][:-4]))
rows = (len(fs) + cols - 1) // cols
s = Image.new('RGB', (tw * cols, th * rows))
for i, f in enumerate(fs): s.paste(Image.open(f).convert('RGB').resize((tw, th)), ((i % cols) * tw, (i // cols) * th))
s.save(out)
