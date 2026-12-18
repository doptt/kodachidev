"""
The hero figure's body, as a small soft mask (public/hero/body.png, white where
the body is). The live strands use it to pass behind the figure.

The shape is traced by hand over the cut figure (942 x 863, see
hero-figure.py): finding it from the picture was tried and leaks, because the
bright outline is not closed.

This tracing is of the FIRST character (characterref.png). The second
(bettercharref.png, 2026-12-13) stands in the same place but its shoulders and
arm are drawn differently, and no mask has been traced for it: the strands the
mask is for are switched off (`show: 0` in src/strands/Strands.tsx). Trace a
new one before switching them back on.

    python assets-src/scripts/hero-mask.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
W, H = 942, 863
SCALE = 4

HEAD = (462, 224, 93, 110)  # centre x, centre y, radius x, radius y
CHIN = [(400, 290), (488, 340), (545, 280)]
BODY = [
    (476, 330), (440, 395), (398, 452), (380, 540), (378, 612), (346, 690), (288, 770), (236, 863),
    (606, 863), (590, 720), (598, 610), (700, 648), (800, 692), (772, 560), (750, 420), (702, 352),
    (630, 344), (540, 352), (516, 330),
]

mask = Image.new("L", (W, H), 0)
d = ImageDraw.Draw(mask)
cx, cy, rx, ry = HEAD
d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
d.polygon(CHIN, fill=255)
d.polygon(BODY, fill=255)
small = mask.resize((W // SCALE, H // SCALE), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.6))
small.save(ROOT / "public" / "hero" / "body.png")

# A check: the mask in red over the figure
figure = Image.open(ROOT / "screenshots" / "hero-figure-check.jpg").convert("RGB")
red = Image.new("RGB", (W, H), (200, 30, 30))
Image.composite(Image.blend(figure, red, 0.45), figure, small.resize((W, H))).save(ROOT / "screenshots" / "hero-mask-check.jpg", quality=85)
