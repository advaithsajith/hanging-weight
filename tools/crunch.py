"""Palette-crunch the Blender bakes to PS1-sized textures: python tools/crunch.py"""
import os
from PIL import Image, ImageEnhance
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for name, size, cols in (('grader', 128, 48), ('carcass', 128, 32), ('body', 128, 32), ('barrel', 64, 24), ('shotgun', 64, 16), ('grinder', 64, 24), ('cage', 32, 12), ('scale', 64, 20), ('cart', 64, 20)):
    im = Image.open(os.path.join(R, 'tools', 'bakes', 'm_%s_raw.png' % name)).convert('RGB').resize((size, size), Image.BOX)
    im = ImageEnhance.Contrast(im).enhance(1.12)
    im = im.quantize(colors=cols, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    im.save(os.path.join(R, 'assets', 'tex', 'm_%s.png' % name), optimize=True)
    print(name, os.path.getsize(os.path.join(R, 'assets', 'tex', 'm_%s.png' % name)))
