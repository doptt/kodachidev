"""
Cuts the hero's figure out of the owner's reference (characterref.png in the
repo root) and writes it to public/hero/ as light on transparency.

The reference is a glowing figure on black with the page's text drawn over its
left half. The right part is cropped, and because everything in it is light on
black, the brightness of a pixel becomes its opacity: on a black page it looks
exactly as it did, and anything behind it (the live strands) shows through.

    python assets-src/scripts/hero-figure.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "characterref.png"
OUT = ROOT / "public" / "hero"

# The part of the reference that is the figure: right of the headline, under the navigation
CROP = (730, 78, 1672, 941)
# Anything darker than this is the reference's black, not light
FLOOR = 5.0


def cut() -> Image.Image:
    rgb = np.asarray(Image.open(SRC).convert("RGB").crop(CROP), dtype=np.float32)
    peak = rgb.max(axis=2)
    alpha = np.clip((peak - FLOOR) / (255.0 - FLOOR), 0.0, 1.0)
    # Un-multiply, so colour over black comes back to what the reference shows
    colour = np.where(alpha[..., None] > 0, (rgb - FLOOR).clip(0) / (255.0 - FLOOR) / np.maximum(alpha[..., None], 1e-4), 0.0)
    # Fade the cut edges: left (where the headline was) and bottom (where the picture ends)
    h, w = alpha.shape
    x = np.linspace(0.0, 1.0, w)[None, :]
    y = np.linspace(0.0, 1.0, h)[:, None]
    smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    alpha = alpha * smooth(x / 0.14) * smooth((1.0 - y) / 0.16) * smooth(y / 0.05)
    out = np.dstack([colour.clip(0, 1) * 255.0, alpha * 255.0]).round().astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    figure = cut()
    w, h = figure.size
    for name, scale in (("figure", 1.5), ("figure-1x", 1.0)):
        size = (round(w * scale), round(h * scale))
        figure.resize(size, Image.LANCZOS).save(OUT / f"{name}.webp", quality=80, alpha_quality=85, method=6)
        print(name, size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
    # A check of the cut, as it will look on the page
    black = Image.new("RGBA", figure.size, (0, 0, 0, 255))
    black.alpha_composite(figure)
    black.convert("RGB").save(ROOT / "screenshots" / "hero-figure-check.jpg", quality=88)


if __name__ == "__main__":
    main()
