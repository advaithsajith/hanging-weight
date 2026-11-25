"""HANGING WEIGHT — cut the trailer.

    python hanging-weight/tools/make_trailer.py

Video: gameplay frames recorded from the packaged build (itch/clips/frames/hanging-weight/NNNN.jpg, 426x240 @ 24 fps),
storybook stills (itch/shots/hwt-story-N.png), pixel title cards and the Blender title.
Audio: mixed here from the game's CC0 samples (assets/sfx) plus a few synthesised hits.
Output: itch/media/hanging-weight/hanging-weight-trailer.mp4 (1280x720, H.264 + AAC).
"""
import os, subprocess, wave, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter
import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GAME = os.path.join(ROOT, 'hanging-weight')
FR = os.path.join(ROOT, 'itch', 'clips', 'frames', 'hanging-weight')
SHOTS = os.path.join(ROOT, 'itch', 'shots')
OUT = os.path.join(ROOT, 'itch', 'media', 'hanging-weight'); os.makedirs(OUT, exist_ok=True)
TMP = os.path.join(GAME, 'tools', 'bakes', 'trailer_tmp'); os.makedirs(TMP, exist_ok=True)
FF = imageio_ffmpeg.get_ffmpeg_exe()
FPS, W, H, SR = 24, 1280, 720, 44100
FONTS = r'C:\Windows\Fonts'
random.seed(4)

# ---------------------------------------------------------------- picture
def game_frame(n):
    im = Image.open(os.path.join(FR, '%04d.jpg' % n)).convert('RGB').resize((1278, 720), Image.NEAREST)
    out = Image.new('RGB', (W, H)); out.paste(im, (1, 0)); return out

def pixel_text(lines, color=(216, 210, 192), size=13, spacing=2, sub=None):
    """text drawn at 426x240 with no anti-aliasing, then blown up 3x: same crunch as the game"""
    im = Image.new('RGB', (426, 240)); d = ImageDraw.Draw(im); d.fontmode = '1'
    f = ImageFont.truetype(os.path.join(FONTS, 'courbd.ttf'), size)
    def spaced(s, y, col, font):
        w = sum(d.textlength(ch, font=font) + spacing for ch in s) - spacing; x = (426 - w) / 2
        for ch in s: d.text((round(x), y), ch, font=font, fill=col); x += d.textlength(ch, font=font) + spacing
    y = 120 - (len(lines) * (size + 7)) // 2
    for ln in lines: spaced(ln, y, color, f); y += size + 7
    if sub: spaced(sub, 200, (138, 20, 20), ImageFont.truetype(os.path.join(FONTS, 'courbd.ttf'), 10))
    return im.resize((1278, 720), Image.NEAREST)

def card(lines, n, color=(216, 210, 192)):
    base = Image.new('RGB', (W, H)); base.paste(pixel_text(lines, color), (1, 0))
    for i in range(n):
        k = min(1, i / 4) * min(1, (n - i) / 3)
        im = ImageEnhance.Brightness(base).enhance(k * (0.9 + 0.1 * random.random()))
        if i in (1, 2) or random.random() < 0.04:           # tracking glitch
            off = random.randint(-14, 14); im2 = Image.new('RGB', (W, H)); im2.paste(im, (off, 0)); im = im2
        yield im

def story(idx, caption, n):
    pic = Image.open(os.path.join(SHOTS, 'hwt-story-%d.png' % idx)).convert('RGB')
    f = ImageFont.truetype(os.path.join(FONTS, 'georgiai.ttf'), 34)
    for i in range(n):
        z = 1.0 + 0.05 * i / n; w, h = int(960 * z), int(540 * z)
        p = pic.resize((w, h), Image.NEAREST)
        im = Image.new('RGB', (W, H), (0, 0, 0)); im.paste(p.crop(((w - 960) // 2, (h - 540) // 2, (w - 960) // 2 + 960, (h - 540) // 2 + 540)), (160, 36))
        d = ImageDraw.Draw(im); d.rectangle([156, 32, 1123, 579], outline=(42, 32, 22), width=4)
        y = 606
        for ln in caption:
            tw = d.textlength(ln, font=f); d.text(((W - tw) / 2, y), ln, font=f, fill=(214, 203, 168)); y += 44
        k = min(1, i / 8) * min(1, (n - i) / 6)
        yield ImageEnhance.Brightness(im).enhance(k)

def title_art():
    t = Image.open(os.path.join(GAME, 'tools', 'bakes', 'title_raw.png')).convert('RGBA'); t = t.crop(t.getbbox())
    w = 300; h = round(t.height * w / t.width); s = t.resize((w, h), Image.LANCZOS)
    a = s.split()[3].point(lambda v: 255 if v > 110 else 0)
    rgb = ImageEnhance.Contrast(ImageEnhance.Brightness(s.convert('RGB')).enhance(1.25)).enhance(1.2).quantize(colors=40, dither=Image.NONE).convert('RGB')
    return Image.merge('RGBA', (*rgb.split(), a)).resize((w * 3, h * 3), Image.NEAREST)

def end_card(n):
    art = title_art(); txt = Image.new('RGB', (426, 240)); d = ImageDraw.Draw(txt); d.fontmode = '1'
    f1 = ImageFont.truetype(os.path.join(FONTS, 'courbd.ttf'), 11); f2 = ImageFont.truetype(os.path.join(FONTS, 'courbd.ttf'), 10)
    def spaced(s, y, col, font, sp):
        w = sum(d.textlength(ch, font=font) + sp for ch in s) - sp; x = (426 - w) / 2
        for ch in s: d.text((round(x), y), ch, font=font, fill=col); x += d.textlength(ch, font=font) + sp
    spaced('PLAY FREE IN YOUR BROWSER', 208, (216, 210, 192), f1, 2); spaced('tsunamichess.itch.io/hanging-weight', 224, (200, 60, 50), f2, 1)
    txt = txt.resize((1278, 720), Image.NEAREST)
    for i in range(n):
        im = Image.new('RGB', (W, H), (0, 0, 0))
        # dull red glow behind the rail
        g = Image.new('L', (160, 90), 0); gd = ImageDraw.Draw(g); gd.ellipse([44, 14, 116, 66], fill=int(64 + 12 * math.sin(i * 0.3)))
        g = g.filter(ImageFilter.GaussianBlur(16)).resize((W, H), Image.BICUBIC)
        im = Image.merge('RGB', (g, Image.new('L', (W, H), 0), Image.new('L', (W, H), 0)))
        sway = math.sin(i * 0.11) * 4
        im.paste(art, ((W - art.width) // 2 + round(sway), 6), art)
        if i > 30:
            k = min(1, (i - 30) / 10); tb = ImageEnhance.Brightness(txt).enhance(k); mask = tb.convert('L').point(lambda v: 255 if v > 8 else 0); im.paste(tb, (1, 0), mask)
        k = min(1, i / 10) * min(1, (n - i) / 18)
        yield ImageEnhance.Brightness(im).enhance(k)

def black(n):
    for _ in range(n): yield Image.new('RGB', (W, H))

def clip(a, b):
    for n in range(a, b + 1): yield game_frame(n)

# name, generator, frame count
SEQ = [
    ('story1', lambda: story(2, ['In the dark there was a house that smelled of sugar and smoke.'], 78), 78),
    ('story2', lambda: story(3, ['\u201cNot yet,\u201d he would say, reading the scale.', '\u201cStill too lean.\u201d'], 76), 76),
    ('card1', lambda: card(['ONE NIGHT.', 'ONE CLEANER.'], 38), 38),
    ('yard', lambda: clip(0, 71), 72),
    ('crumbs', lambda: clip(72, 131), 60),
    ('cooler', lambda: clip(208, 258), 51),
    ('card2', lambda: card(['YOUR LIGHT', 'KEEPS YOU SANE.'], 36), 36),
    ('reveal', lambda: clip(272, 343), 72),
    ('card3', lambda: card(['YOUR LIGHT', 'TELLS HIM WHERE YOU ARE.'], 38, (200, 60, 50)), 38),
    ('chase', lambda: clip(344, 419), 76),
    ('window', lambda: clip(420, 471), 52),
    ('shot', lambda: clip(490, 537), 48),
    ('card4', lambda: card(['HE WEIGHS YOU', 'EVERY NIGHT.'], 34), 34),
    ('pit', lambda: clip(617, 652), 36),
    ('grind', lambda: clip(653, 732), 80),
    ('gap', lambda: black(10), 10),
    ('end', lambda: end_card(132), 132),
]
T0 = {}; t = 0
for name, _, n in SEQ: T0[name] = t / FPS; t += n
TOTAL = t / FPS
print('length %.1f s' % TOTAL, {k: round(v, 2) for k, v in T0.items()})

# ---------------------------------------------------------------- sound
N = int(TOTAL * SR) + SR
mix = np.zeros((N, 2), np.float32)
def put(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0: return
    l, r = gain * (1 - max(0, pan)), gain * (1 + min(0, pan))
    mix[i:i + n, 0] += sig[:n] * l; mix[i:i + n, 1] += sig[:n] * r
def load(name):
    wav = os.path.join(TMP, name + '.wav')
    subprocess.run([FF, '-y', '-loglevel', 'error', '-i', os.path.join(GAME, 'assets', 'sfx', name + '.ogg'), '-ac', '1', '-ar', str(SR), '-c:a', 'pcm_s16le', wav], check=True)
    with wave.open(wav) as w: return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
def env(n, a, d): x = np.arange(n) / SR; return np.minimum(1, x / max(a, 1e-4)) * np.exp(-x / d)
def tone(f0, f1, dur, d=0.3, a=0.004): n = int(dur * SR); x = np.arange(n) / SR; f = f0 * (f1 / f0) ** (x / dur); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, a, d)
def noise(dur, d=0.2, a=0.002, lp=None):
    n = int(dur * SR); s = np.random.randn(n).astype(np.float32)
    if lp:                                    # crude one-pole low-pass
        k = math.exp(-2 * math.pi * lp / SR); o = np.empty(n, np.float32); y = 0.0
        for i in range(n): y = (1 - k) * s[i] + k * y; o[i] = y
        s = o * 3
    return s * env(n, a, d)
def add(*sigs):
    o = np.zeros(max(len(x) for x in sigs), np.float32)
    for x in sigs: o[:len(x)] += x
    return o
def boom(): return add(tone(70, 28, 2.2, 0.7) * 0.9, noise(1.2, 0.35, lp=220) * 0.5)
def thump(): return np.concatenate([tone(62, 36, 0.2, 0.07), tone(54, 32, 0.22, 0.07) * 0.7])
def shot(): return add(noise(0.7, 0.16, lp=2600) * 1.4, tone(150, 34, 0.4, 0.12) * 1.2, noise(0.08, 0.02) * 0.7)
def step(): return add(noise(0.09, 0.03, lp=700) * 0.9, tone(120, 60, 0.08, 0.03) * 0.6)
def bell(f): return add(tone(f, f, 1.6, 0.5) * 0.6, tone(f * 2.01, f * 2.01, 0.7, 0.2) * 0.2)

S = {k: load(k) for k in ['drone', 'stinger', 'whisper', 'slam', 'scream2', 'chop', 'chain', 'breath', 'scrape', 'static', 'squelch']}
# bed: the drone, looped, swelling toward the end
bed = np.tile(S['drone'], int(N / len(S['drone'])) + 1)[:N]; x = np.arange(N) / SR
put(bed * (0.22 + 0.3 * np.clip((x - T0['card1']) / 25, 0, 1)) * np.clip((TOTAL - x) / 2.5, 0, 1), 0)
# storybook: music box
for i, f in enumerate([440, 523, 659, 880, 831, 659, 523, 494]): put(bell(f), T0['story1'] + 0.3 + i * 0.42, 0.22, (i % 2) * 0.6 - 0.3)
for i, f in enumerate([659, 622, 659, 494, 587, 523, 440]): put(bell(f * 0.5), T0['story2'] + 0.2 + i * 0.42, 0.22, (i % 2) * 0.6 - 0.3)
# cards land with a boom
for c in ['card1', 'card2', 'card3', 'card4']: put(boom(), T0[c], 0.8); put(S['slam'], T0[c], 0.35)
# footsteps
for i in range(5): put(step(), T0['yard'] + 0.3 + i * 0.52, 0.5, 0.2 if i % 2 else -0.2)
for i in range(5): put(step(), T0['crumbs'] + 0.1 + i * 0.5, 0.45, 0.2 if i % 2 else -0.2)
put(S['chain'], T0['yard'] + 2.2, 0.3, 0.3)
put(S['whisper'], T0['crumbs'] + 0.4, 0.5, -0.5); put(S['whisper'], T0['cooler'], 0.7, 0.5); put(S['scrape'], T0['cooler'] + 0.3, 0.45, -0.3)
# heartbeat, quickening from the yard to the kill
tb = T0['yard']
while tb < T0['card4']:
    k = (tb - T0['yard']) / (T0['card4'] - T0['yard']); put(thump(), tb, 0.35 + 0.45 * k); tb += 1.05 - 0.62 * k
put(S['stinger'], T0['reveal'] + 0.1, 0.9)
# chase: driving pulse + breath + drag
for i in range(int((T0['window'] - T0['chase']) / 0.178)):
    put(tone(110 if i % 4 == 0 else 82, 36, 0.14, 0.05), T0['chase'] + i * 0.178, 0.75 if i % 4 == 0 else 0.4)
    if i % 2: put(noise(0.04, 0.012) * 0.5, T0['chase'] + i * 0.178, 0.25)
put(S['breath'][:int(3.1 * SR)], T0['chase'], 0.6); put(S['scrape'], T0['chase'] + 0.6, 0.4, 0.4)
put(S['static'], T0['window'] + 0.1, 0.4); put(tone(3100, 3100, 2.0, 1.2, 0.5) * 0.3, T0['window'], 0.12)
# shotgun: the frames where the gun fires are 506 and 522 of the recording
for fr in (506, 522): put(shot(), T0['shot'] + (fr - 490) / FPS, 1.0)
put(S['slam'], T0['pit'], 0.9); put(S['chain'], T0['pit'] + 0.2, 0.5)
# the grinder
n = int(3.6 * SR); xg = np.arange(n) / SR
grind = (np.sign(np.sin(2 * np.pi * (41 + 9 * np.sin(2 * np.pi * 7.3 * xg)) * xg)) * 0.25 + np.random.randn(n) * 0.12) * np.clip(xg / 0.4, 0, 1) * np.clip((3.6 - xg) / 0.5, 0, 1)
put(grind.astype(np.float32), T0['grind'] - 0.2, 0.7)
put(S['scream2'], T0['grind'] + 0.15, 1.0)
for i in range(9): put(S['chop'], T0['grind'] + 0.3 + i * 0.34, 0.6, random.uniform(-0.5, 0.5)); put(S['squelch'], T0['grind'] + 0.45 + i * 0.34, 0.5, random.uniform(-0.5, 0.5))
put(boom(), T0['end'] + 0.1, 1.0); put(S['slam'], T0['end'] + 0.1, 0.6); put(S['chain'], T0['end'] + 0.5, 0.4)
put(bell(220), T0['end'] + 2.6, 0.25); put(bell(207.6), T0['end'] + 3.5, 0.2)
mix = np.tanh(mix * 1.15)[:int(TOTAL * SR)]
with wave.open(os.path.join(TMP, 'trailer.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32000).astype(np.int16).tobytes())

# ---------------------------------------------------------------- encode
out = os.path.join(OUT, 'hanging-weight-trailer.mp4')
p = subprocess.Popen([FF, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
                      '-i', os.path.join(TMP, 'trailer.wav'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', '-preset', 'slow',
                      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out], stdin=subprocess.PIPE)
count = 0
for name, gen, n in SEQ:
    for im in gen(): p.stdin.write(im.tobytes()); count += 1
p.stdin.close(); p.wait()
print('frames', count, 'wrote', out, round(os.path.getsize(out) / 1e6, 1), 'MB')
# a poster frame and a few stills for checking
for nm, tt in (('poster', T0['end'] + 3.0), ('check1', T0['story1'] + 1.5), ('check2', T0['card3'] + 0.8), ('check3', T0['chase'] + 1.5), ('check4', T0['grind'] + 1.5)):
    subprocess.run([FF, '-y', '-loglevel', 'error', '-ss', '%.2f' % tt, '-i', out, '-frames:v', '1', os.path.join(TMP, nm + '.jpg')], check=True)
