"""Tiles stills into one sheet: python scripts/sheet.py out.jpg cols a.png b.png ..."""
import sys
from PIL import Image
out, cols, *paths = sys.argv[1:]
cols = int(cols)
ims = [Image.open(p).convert("RGB") for p in paths]
w = 960 if cols <= 2 else 640
ims = [im.resize((w, round(im.height * w / im.width))) for im in ims]
h = max(im.height for im in ims)
rows = -(-len(ims) // cols)
sheet = Image.new("RGB", (w * cols, h * rows))
for i, im in enumerate(ims):
    sheet.paste(im, ((i % cols) * w, (i // cols) * h))
sheet.save(out, quality=88)
