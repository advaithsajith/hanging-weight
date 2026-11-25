"""Crunch the Blender title render to PS1-sized art: python tools/title_crunch.py"""
import os
from PIL import Image, ImageEnhance
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
im = Image.open(os.path.join(R, 'tools', 'bakes', 'title_raw.png')).convert('RGBA')
im = im.crop(im.getbbox())
def crunch(w, cols):
    h = round(im.height * w / im.width)
    s = im.resize((w, h), Image.LANCZOS)
    a = s.split()[3].point(lambda v: 255 if v > 110 else 0)
    rgb = ImageEnhance.Contrast(ImageEnhance.Brightness(s.convert('RGB')).enhance(1.25)).enhance(1.2)
    rgb = rgb.quantize(colors=cols, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    out = Image.merge('RGBA', (*rgb.split(), a)); return out
os.makedirs(os.path.join(R, 'assets', 'ui'), exist_ok=True)
t = crunch(360, 40); t.save(os.path.join(R, 'assets', 'ui', 'title.png'), optimize=True)
c = crunch(290, 40); c = c.resize((c.width * 2, c.height * 2), Image.NEAREST); c.save(os.path.join(R, 'tools', 'bakes', 'title_cover.png'))
print(t.size, c.size)
