"""Photo textures and baked leaf cards, as web-sized WebP."""
import os, sys
from PIL import Image
raw, out = sys.argv[1], sys.argv[2]
def save(im, name, size=None, q=80):
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(out, name + '.webp'), quality=q, method=6, exact=True)
def tex(folder, key): return Image.open(os.path.join(raw, folder, key + '.jpg')).convert('RGB')
for folder, name, side, normal in [('muddy_tracks', 'ground', 1024, True), ('brown_mud_leaves_01', 'leafmud', 1024, False),
                                   ('weathered_brown_planks', 'plank', 1024, True), ('mossy_rock', 'moss', 512, False),
                                   ('bark_brown_02', 'bark', 512, False), ('cliff_side', 'cliff', 512, True)]:
    save(tex(folder, 'Diffuse'), name, (side, side))
    if normal: save(tex(folder, 'nor_gl'), name + '-n', (side // 2, side // 2), 85)
for folder, name in [('rock_moss_set_01', 'rock'), ('wooden_crate_02', 'crate')]:
    save(Image.open(os.path.join(raw, folder, 'textures', folder + '_diff_1k.jpg')).convert('RGB'), name, (512, 512))
for name, size in [('fern', (512, 512)), ('nettle', (512, 512)), ('hedge', None), ('bush', (512, None)), ('spray', None)]:
    path = os.path.join(out, name + '.png')
    im = Image.open(path).convert('RGBA')
    if size:
        size = (size[0], size[1] or round(size[0] * im.height / im.width))
    elif name == 'hedge':
        size = (1024, round(1024 * im.height / im.width))
    save(im, name, size, 82)
    os.remove(path)
# the crate came with a stencilled maker's mark: cover it with the wood just above (no lettering in scenes)
p = os.path.join(out, 'crate.webp')
im = Image.open(p).convert('RGB')
for box in [(8, 366, 76, 434), (122, 370, 190, 438)]:
    im.paste(im.crop((box[0], box[1] - 70, box[2], box[3] - 70)), box[:2])
save(im, 'crate')
