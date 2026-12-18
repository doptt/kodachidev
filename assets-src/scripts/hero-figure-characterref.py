"""
Cuts the hero's figure out of the owner's reference (characterref.png in the
repo root), draws legs under it, and writes it to public/hero/ as light on
transparency.

The reference is a glowing figure on black with the page's text drawn over its
left half. The right part is cropped, its stars are taken out into a picture
of their own (stars.webp: on the page the figure breathes and the stars must
not, see stars_apart), and because everything in it is light on
black, the brightness of a pixel becomes its opacity: on a black page it looks
exactly as it did, and anything behind it (the live strands) shows through.

The reference ends at the hips. The owner asked for legs (2026-12-06) and drew
what they were after over a screenshot (legref.png, repo root): two legs
hanging straight down from the hips, a little apart, trailing off before the
knee. On 2026-12-08 they cut them shorter still, painting them out on a
screenshot: the lines now stop where that paint starts (LEG_ENDS). A second picture (legref2.png, an illustration they found) is the feel
of them: loose sketched strokes in white, blue and a little pink and green,
several to a line, that break up and go to dust as they fall. So the legs are
drawn here in that manner along the owner's own lines (measured off
legref.png), under the reference, which is not touched: the picture is the
cut as it always was, 942 by 863, with more rows below it for the legs. On the
page the figure's box is still the 942 by 863 part and the legs hang out under
it (BOX_H in src/strands/figure.ts).

    python assets-src/scripts/hero-figure.py [--check]

With --check it writes only screenshots/hero-figure-check.jpg, the picture as
it will look on the page, and leaves public/ alone.
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "characterref.png"
OUT = ROOT / "public" / "hero"

# The part of the reference that is the figure: right of the headline, under the navigation
CROP = (730, 78, 1672, 941)
# Anything darker than this is the reference's black, not light
FLOOR = 5.0
# The reference's stars are written to a picture of their own (stars_apart). A star is a dot of light standing
# clear of what is round it: no wider than STAR_SIZE pixels, and at least STAR_LIGHT above its surroundings
STAR_SIZE = 44
STAR_LIGHT = 14.0
# The picture: the crop (942 x 863), and rows under it for the legs
BOX_W, BOX_H = 942, 863
HEIGHT = 1200

# ---------------------------------------------------------------------------------------------------------------
# The legs: the owner's four lines, in the crop's pixels (x across, y down), read off legref.png. The outer two
# start on the body's own lines at the waist and run out over the hips; the inner two part under the body.
LEG_LINES = [
    # Down the far side: off the body's line at the waist, out over the hip and down the outside of the leg
    [(403, 640), (398, 662), (387, 701), (365, 740), (345, 779), (324, 818), (310, 856), (303, 895), (293, 934),
     (283, 973), (284, 1012), (290, 1050), (297, 1089), (300, 1128), (301, 1168)],
    # The inside of that leg, from where the two part
    [(470, 858), (466, 895), (452, 934), (443, 973), (433, 1012), (420, 1050), (411, 1089), (404, 1124), (399, 1156)],
    # The inside of the near leg
    [(468, 858), (471, 895), (475, 934), (482, 973), (486, 1012), (485, 1050), (486, 1089), (486, 1122), (485, 1150)],
    # Down the near side: off the body's line under the forearm, out over the hip and in again down the leg
    [(584, 745), (587, 765), (593, 792), (602, 818), (617, 856), (626, 895), (631, 934), (630, 973), (625, 1012),
     (617, 1050), (603, 1087), (592, 1112), (583, 1142)],
]
# Where each line stops (y, in the crop's pixels). The owner painted the legs out below these on a screenshot
# (2026-12-08, "cut off the legs where I cut them off"): the outer lines a little above where the knee would be,
# the inner two shorter. The points above run on past them and are not drawn there. A line is whole until TAPER
# pixels before its end, and no dust falls past it.
# On 2026-12-11 they shortened the waist the same way (fincharacterref.png, repo root: a screenshot with black
# painted over what should go): both outer lines now stop at the paint, which is at the hips, and the inner two,
# which only begin there, are not drawn at all (an end of 0). They were 949, 918, 918 and 939.
# Later that day they asked for the old waist back at the new length (oldwaist1.png, a screenshot of the page before
# there were legs): the reference's own thin lines with their rainbow tips and their long fade, not strokes drawn
# over them. So no leg line is drawn now (an end of 0); the two body lines are the reference's, see FOOT below.
LEG_ENDS = [0.0, 0.0, 0.0, 0.0]
TAPER = 8.0

# ---------------------------------------------------------------------------------------------------------------
# The foot of the figure. The reference stops at row 863 of the crop with its two body lines still bright. They
# used to fade out over the last FADE rows (and the near one was cut short by the streaks' stop line), so they were
# gone by about row 840. The owner wants that same fade and the same thin lines, ending where the shortened waist
# does (row 866). So the last rows of the reference are drawn out downwards (rows FOOT_FROM..863 become
# FOOT_FROM..FOOT_TO), and along the two body lines the fade ends at FOOT_TO, not 863, and the stop line is waived.
# Everything else at the foot (the haze, the streaks) fades and stops exactly as before: past the stop line it is
# the thin lines alone that go on, without the haze and glare they run through (see cut).
FADE = 138.0
FOOT_FROM, FOOT_TO = 810, 890
# The two body lines, traced up from the foot of the reference (x, y in the crop's pixels)
BODY_LINES = [
    [(385, 698), (380, 710), (372, 722), (365, 734), (358, 746), (351, 758), (344, 770), (335, 782), (331, 794),
     (325, 806), (319, 818), (313, 830), (304, 842), (302, 854), (298, 862)],
    [(583, 698), (586, 710), (584, 722), (583, 734), (584, 746), (585, 758), (587, 770), (589, 782), (593, 794),
     (597, 806), (602, 818), (608, 830), (615, 842), (622, 854), (627, 862)],
]
# How near a body line counts as the line: all of it within LINE_NEAR pixels, none past LINE_FAR
LINE_NEAR, LINE_FAR = 5.0, 11.0
LINE_GAIN = 2.6

# ---------------------------------------------------------------------------------------------------------------
# What the owner painted out (2026-12-11). fincharacterref.png is a screenshot of the hero with black painted over
# two things: the foot of the figure (the waist, above) and a band of the blue haze left of the arm, which looked
# sloppy to them ("cut out only that section and replace it with the black space background, same stars and all").
# A screenshot lies on the picture like this: a pixel (x, y) of the crop is at (x * scale + left, y * scale + top)
# in it (found by matching the figure's lines; they agree to about a pixel). PAINTS lists file, scale, left, top.
# cutoff1.png (the same day, a closer screenshot taken after the first cut) has a little more of that haze painted
# out: the rest of the patch left of the band and the soft tip of the wedge under it.
PAINTS = [
    (ROOT / "fincharacterref.png", 1.095, 37.0, -131.0),
    (ROOT / "cutoff1.png", 1.06, -49.82, -587.24),
]
# The haze's cut is looked for only here (the crop's pixels): left of the body and below the elbow. There is a
# dab of paint over a star by the far shoulder too, which they did not ask about and which is left alone.
PAINT_LEFT_OF, PAINT_BELOW = 470.0, 595.0
# Nothing of the figure is left under this row: the paint's edge across the hips
WAIST = 866.0
# How many strokes go to a line, and what each is: tint (r, g, b), strength, width in pixels, how far it strays
# The tints are the body's own (2026-12-08, "match the color of the legs with the rest of the character"): measured
# off the reference's lines over the hips, which are near white only at the core and a blue going to indigo round
# it. They were white, blue, cyan, pink and green before, after legref2.png.
STROKES = [
    ((0.75, 0.83, 1.0), 1.0, 1.8, 1.0),
    ((0.48, 0.57, 1.0), 0.85, 1.4, 4.5),
    ((0.4, 0.47, 1.0), 0.68, 1.3, 7.0),
    ((0.36, 0.44, 1.0), 0.6, 1.3, 8.5),
    ((0.33, 0.42, 1.0), 0.34, 1.1, 9.5),
]
# Pixels worked in per picture pixel while drawing the legs
R = 2


def stars_apart(rgb: np.ndarray) -> np.ndarray:
    """
    The light of the reference's stars alone (rgb, as the reference has it), so that they can be taken out of the
    figure and laid on the page by themselves. On the page the figure's picture swells and settles as it breathes;
    the owner asked (2026-12-08) for the stars not to breathe with it, and for everything else to go on doing so.

    What is under a star (the haze) is whatever is left when everything narrower than 9 pixels is rubbed out; a
    star's light is what stands above that. It is taken in connected pieces, and a piece is a star if it is small
    and a dot rather than a scrap of a line or a fibre of the haze. The flares where the figure's lines cross are
    joined to the lines, so they are not stars and stay with the figure. The figure and the stars add up to the
    reference exactly.
    """
    peak = rgb.max(axis=2)
    h, w = peak.shape
    rubbed = Image.fromarray(peak.round().astype(np.uint8)).filter(ImageFilter.MinFilter(9))
    under = blur(np.asarray(rubbed.filter(ImageFilter.MaxFilter(9)), dtype=np.float32), 1.5)
    above = peak - under
    on = above > 8.0
    seen = np.zeros_like(on)
    star = np.zeros_like(on)
    for sy, sx in zip(*np.nonzero(on)):
        if seen[sy, sx]:
            continue
        stack = [(int(sy), int(sx))]
        seen[sy, sx] = True
        piece = []
        while stack:
            y, x = stack.pop()
            piece.append((y, x))
            for ny in (y - 1, y, y + 1):
                for nx in (x - 1, x, x + 1):
                    if 0 <= ny < h and 0 <= nx < w and on[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
        at = np.asarray(piece)
        tall, wide = np.ptp(at[:, 0]) + 1, np.ptp(at[:, 1]) + 1
        size = max(tall, wide)
        light = above[at[:, 0], at[:, 1]]
        # A dot: tiny, or about as tall as it is wide and either filled or (a star with flares) brightest in the
        # middle. Scraps of the haze's fibres are long and thin, and stay with the figure
        cy, cx = at[light.argmax()]
        middle = abs(cy - at[:, 0].min() - (tall - 1) / 2) <= 0.2 * tall + 1 and abs(cx - at[:, 1].min() - (wide - 1) / 2) <= 0.2 * wide + 1
        dot = size <= 4 or (min(tall, wide) >= 0.6 * size and (len(at) >= 0.4 * tall * wide or middle))
        if size <= STAR_SIZE and dot and light.max() >= STAR_LIGHT:
            star[at[:, 0], at[:, 1]] = True
    near = Image.fromarray((star * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
    near = np.clip(blur(np.asarray(near, dtype=np.float32) / 255.0, 1.0) * 1.4, 0, 1)
    share = near * np.clip(above, 0, None) / np.maximum(peak, 1.0)
    return rgb * share[..., None]


def cut() -> tuple[Image.Image, Image.Image]:
    """The figure without its stars, and the stars alone: each as light on transparency, the size of the crop."""
    rgb = np.asarray(Image.open(SRC).convert("RGB").crop(CROP), dtype=np.float32)
    stars = stars_apart(rgb)
    # The figure: stopped along the owner's line (but not its two body lines), then its foot drawn out
    lines = on_the_lines()
    figure = drawn_out(rgb - stars)
    stop = drawn_out(stops_at_the_line(BOX_W, BOX_H))[..., None]
    # Past the stop line only the body lines themselves go on: the light that stands above what is round them
    # (the near one runs down through a bright glare, which must stay stopped), found as the stars are
    lit = Image.fromarray(figure.clip(0, 255).round().astype(np.uint8), "RGB")
    under = np.asarray(lit.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7)), dtype=np.float32)
    under = np.dstack([blur(under[..., i], 1.5) for i in range(3)])
    # Lifted off the glare the line is faint (most of its brightness was the glare's), so it is brought up to
    # about what the far line shows, or it would be lost in the fade well before the other
    thin = np.clip(np.clip(figure - under, 0, None) * LINE_GAIN, 0, 255) * lines[..., None]
    return as_light(figure * stop + thin * (1.0 - stop), drawn_out(rgb), lines), as_light(stars, rgb)


def as_light(rgb: np.ndarray, whole: np.ndarray, lines: np.ndarray | None = None) -> Image.Image:
    """
    Light on black as light on transparency. `whole` is the reference the light is a part of: the black floor is
    taken off in proportion, so the parts still add up to what the whole gives.

    The foot fades out over the FADE rows above row 863, where the reference ends. With `lines` (1 on the body
    lines, the picture being the drawn-out crop) the fade along those ends at the picture's last row instead.
    """
    lit = whole.max(axis=2)
    light = rgb * (np.clip(lit - FLOOR, 0, None) / np.maximum(lit, 1e-4) / (255.0 - FLOOR))[..., None]
    alpha = np.clip(light.max(axis=2), 0.0, 1.0)
    # Un-multiply, so colour over black comes back to what the reference shows
    colour = np.where(alpha[..., None] > 0, light / np.maximum(alpha[..., None], 1e-4), 0.0)
    # Fade the cut edges: left (where the headline was) and bottom (where the picture ends)
    h, w = alpha.shape
    x = np.linspace(0.0, 1.0, w)[None, :]
    row = np.arange(h, dtype=np.float32)[:, None]
    smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    foot = smooth((BOX_H - 1 - row) / FADE)
    if lines is not None:
        foot = foot + (smooth((h - 1 - row) / FADE) - foot) * lines
    alpha = alpha * smooth(x / 0.14) * foot * smooth(row / (0.05 * (BOX_H - 1)))
    out = np.dstack([colour.clip(0, 1) * 255.0, alpha * 255.0]).round().astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def stops_at_the_line(w: int, h: int) -> np.ndarray:
    """
    The streaks that trail from the figure stop where the live strands do: along a line the owner drew under it.
    The page used to do this as it drew the picture (in the grains' shader, and as a CSS mask on the picture that
    stands in for them). It is done here now, in the picture, because the legs hang below that line and must not
    stop at it. The sums are the shader's own, in its own units (the grains' texture: the picture and a margin of
    72 pixels all round), so the figure comes out as it did.
    """
    m = 72.0
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    u = ((xs + 0.5) / w * BOX_W + m) / (BOX_W + 2 * m)
    v = ((ys + 0.5) / h * BOX_H + m) / (BOX_H + 2 * m)
    along = np.array([0.64, 0.16]) / math.hypot(0.64, 0.16)
    past = (u - 0.03) * -along[1] + (v - 0.81) * along[0]
    t = np.clip((past + 0.05) / 0.062, 0, 1)
    return 1.0 - t * t * (3 - 2 * t)


def painted_out() -> np.ndarray:
    """
    How much of the figure's light is kept at each pixel of the picture (BOX_W by HEIGHT, 1 kept, 0 gone), after
    the owner's black paint on fincharacterref.png.

    Paint is pure black. So is the page where nothing is drawn, which does no harm: light is only ever taken away
    where the screenshot shows none. Strokes thinner than a few pixels (a couple of stray pen marks in the haze)
    are not a cut and are dropped, and the edge of what is left is rounded and softened a little, so the haze
    ends in a fade and not in the steps of a brush. The stars are a picture of their own and are not cut: the
    black that is left has the same stars in it as before.
    """
    ys, xs = np.mgrid[0:HEIGHT, 0:BOX_W].astype(np.float32)
    keep = np.ones((HEIGHT, BOX_W), dtype=np.float32)
    for file, scale, left, top in PAINTS:
        shot = np.asarray(Image.open(file).convert("RGB"), dtype=np.float32).max(axis=2)
        black = Image.fromarray(((shot <= 1.0) * 255).astype(np.uint8))
        here = black.transform(
            (BOX_W, HEIGHT), Image.AFFINE, (scale, 0, left, 0, scale, top), Image.BILINEAR, fillcolor=0
        ).point(lambda v: 255 if v > 127 else 0)
        # Stray marks and specks out (anything narrower than 7 pixels), then the edge rounded off
        solid = here.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7))
        # All of it gone where the paint is (half-way up the blurred edge), and the haze beside it dimming over
        # the last few pixels before that
        gone = blur(np.asarray(solid, dtype=np.float32) / 255.0, 5.0)
        t = np.clip((gone - 0.06) / 0.44, 0, 1)
        gone = t * t * (3 - 2 * t)
        gone *= np.clip((PAINT_LEFT_OF - xs) / 30.0, 0, 1) * np.clip((ys - PAINT_BELOW) / 6.0, 0, 1)
        keep *= 1.0 - gone
    # And the waist: nothing under the paint's edge across the hips. The lines have all but faded out by then
    # (see FOOT), so this only takes the last trace of them
    return keep * (1.0 - np.clip((ys - WAIST) / 10.0, 0, 1))


def drawn_out(a: np.ndarray) -> np.ndarray:
    """The crop with its last rows drawn out downwards: rows FOOT_FROM..863 become FOOT_FROM..FOOT_TO."""
    slab = a[FOOT_FROM:]
    planes = slab[..., None] if slab.ndim == 2 else slab
    tall = FOOT_TO - FOOT_FROM
    longer = np.dstack(
        [np.asarray(Image.fromarray(planes[..., i].astype(np.float32), "F").resize((a.shape[1], tall), Image.BICUBIC)) for i in range(planes.shape[2])]
    )
    return np.concatenate([a[:FOOT_FROM], longer[..., 0] if a.ndim == 2 else longer], axis=0)


def on_the_lines() -> np.ndarray:
    """
    1 on the figure's two body lines and 0 away from them, the size of the drawn-out crop (BOX_W by FOOT_TO). The
    lines are followed to the foot of the picture, the drawn-out part included.
    """
    stretch = (FOOT_TO - FOOT_FROM) / (BOX_H - FOOT_FROM)
    layer = Image.new("L", (BOX_W, FOOT_TO), 0)
    draw = ImageDraw.Draw(layer)
    for line in BODY_LINES:
        pts = [(x, y if y < FOOT_FROM else FOOT_FROM + (y - FOOT_FROM) * stretch) for x, y in line]
        # On past the last point, the way the line was going
        (x0, y0), (x1, y1) = pts[-2], pts[-1]
        pts.append((x1 + (x1 - x0) * (FOOT_TO + 4 - y1) / (y1 - y0), FOOT_TO + 4))
        draw.line([tuple(q) for q in spline(pts)], fill=255, width=round(LINE_NEAR * 2))
    spread = blur(np.asarray(layer, dtype=np.float32) / 255.0, (LINE_FAR - LINE_NEAR) / 2.0)
    t = np.clip(spread / 0.5, 0, 1)
    return t * t * (3 - 2 * t)


def spline(points: list[tuple[float, float]], per: float = 2.0) -> np.ndarray:
    """A smooth line through the points (Catmull-Rom), as points about `per` pixels apart."""
    p = np.asarray(points, dtype=np.float64)
    n = len(p)
    out = []
    for i in range(n - 1):
        a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, n - 1)]
        steps = max(2, int(math.hypot(*(c - b)) / per))
        for k in range(steps):
            t = k / steps
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t))
    out.append(p[-1])
    return np.asarray(out)


def wander(rng: np.random.Generator, n: int, every: float) -> np.ndarray:
    """Smooth noise along a line of n points, -1..1, turning about once in `every` points."""
    knots = rng.uniform(-1, 1, int(n / every) + 4)
    at = np.arange(n) / every
    i = at.astype(int)
    f = at - i
    f = f * f * (3 - 2 * f)
    return knots[i] * (1 - f) + knots[i + 1] * f


def blur(a: np.ndarray, sigma: float) -> np.ndarray:
    """A Gaussian blur on floats (sigma in working pixels): the faint reaches of a glow must not be stepped."""
    radius = max(1, int(math.ceil(sigma * 3)))
    xs = np.arange(-radius, radius + 1)
    kernel = np.exp(-(xs**2) / (2 * sigma * sigma)).astype(np.float32)
    kernel /= kernel.sum()
    for axis in (0, 1):
        pad = [(radius, radius) if i == axis else (0, 0) for i in (0, 1)]
        padded = np.pad(a, pad, mode="edge")
        out = np.zeros_like(a)
        n = a.shape[axis]
        for i, kv in enumerate(kernel):
            out += kv * (padded[i : i + n, :] if axis == 0 else padded[:, i : i + n])
        a = out
    return a


def legs() -> np.ndarray:
    """
    The legs as light: rgb, 0..1, on black, R times the picture's size. Only the rows from the waist down are
    worked on (the rest of the picture has nothing of them in it); `top` is the first of those rows.
    """
    top = 600
    w, h = BOX_W * R, (HEIGHT - top) * R
    rng = np.random.default_rng(20261206)
    light = np.zeros((h, w, 3), dtype=np.float32)
    glow = np.zeros((h, w), dtype=np.float32)

    for line, end in zip(LEG_LINES, LEG_ENDS):
        # A line that would stop before it starts is not drawn (the inner two, since the waist was shortened)
        if end <= line[0][1] + TAPER:
            continue
        fade = lambda y: 1.0 - np.clip((y - (end - TAPER)) / TAPER, 0, 1)
        path = spline(line)
        n = len(path)
        d = np.gradient(path, axis=0)
        normal = np.stack([-d[:, 1], d[:, 0]], axis=1) / (np.hypot(d[:, 0], d[:, 1])[:, None] + 1e-9)
        # Each line comes in gently where it leaves the body's own
        arrive = np.clip(np.arange(n) / 40.0, 0, 1) ** 1.5
        for tint, strength, width, stray in STROKES:
            # A stroke is the line drawn again by a looser hand: it strays to one side and back, starts a little
            # late or early, and is pressed harder in some places than others
            off = wander(rng, n, 44) * stray + wander(rng, n, 9) * 0.6
            pts = path + normal * off[:, None]
            press = np.clip(0.72 + 0.5 * wander(rng, n, 16), 0.15, 1.0)
            # A few gaps, as a sketched line has
            gaps = np.clip((wander(rng, n, 5) * 0.5 + 0.5) + 0.3, 0, 1)
            gaps = np.clip(gaps * 3.0, 0, 1)
            skip = int(rng.integers(0, 10)) if stray > 2 else 0
            b = strength * press * arrive * fade(pts[:, 1]) * gaps
            b[:skip] = 0
            layer = Image.new("L", (w, h), 0)
            draw = ImageDraw.Draw(layer)
            for i in range(n - 1):
                v = int(255 * min(1.0, 0.5 * (b[i] + b[i + 1])))
                if v < 3:
                    continue
                draw.line(
                    [(pts[i, 0] * R, (pts[i, 1] - top) * R), (pts[i + 1, 0] * R, (pts[i + 1, 1] - top) * R)],
                    fill=v,
                    width=max(1, round(width * R)),
                )
            a = blur(np.asarray(layer, dtype=np.float32) / 255.0, 0.55 * R)
            light += a[..., None] * np.asarray(tint, dtype=np.float32)
            # Each stroke has a little light of its own colour round it
            light += blur(a, 1.3 * R)[..., None] * np.asarray(tint, dtype=np.float32) * 0.55
            glow += a

        # Dust: specks shaken off the line, few at the hip and more lower down, none past the line's end
        for _ in range(170):
            t = rng.beta(1.5, 1.1)
            i = min(n - 1, int(t * n))
            x, y = path[i]
            low = np.clip((y - 760.0) / (end - 760.0), 0, 1)
            x += rng.normal(0, 4.0 + 7.0 * low)
            y += rng.normal(0, 5.0)
            gone = 1.0 - np.clip((y - (end - TAPER)) / TAPER, 0, 1)
            if gone <= 0 or rng.random() > 0.38 + 0.4 * low:
                continue
            size = (0.45 + 0.75 * rng.random() ** 2) * R
            bright = (0.3 + 0.7 * rng.random() ** 1.5) * gone
            tint = STROKES[int(rng.choice([0, 0, 0, 1, 2, 3, 4]))][0]
            cx, cy = x * R, (y - top) * R
            r = int(math.ceil(size * 3))
            x0, x1, y0, y1 = int(cx) - r, int(cx) + r + 1, int(cy) - r, int(cy) + r + 1
            if x0 < 0 or y0 < 0 or x1 > w or y1 > h:
                continue
            gy, gx = np.mgrid[y0:y1, x0:x1]
            dot = np.exp(-((gx - cx) ** 2 + (gy - cy) ** 2) / (2 * size * size)).astype(np.float32) * bright
            light[y0:y1, x0:x1] += dot[..., None] * np.asarray(tint, dtype=np.float32)
            glow[y0:y1, x0:x1] += dot * 0.5

    # The strokes' own glow, the blue of the figure's: tight, and a little of it wide
    light += blur(glow, 1.6 * R)[..., None] * np.array([0.34, 0.44, 1.0], dtype=np.float32) * 0.6
    light += blur(glow, 5.0 * R)[..., None] * np.array([0.24, 0.3, 1.0], dtype=np.float32) * 0.32
    full = np.zeros((HEIGHT * R, w, 3), dtype=np.float32)
    full[top * R :] = light
    return np.clip(full, 0, 1)


def picture(figure: Image.Image, drawn: np.ndarray | None, scale: float) -> Image.Image:
    """
    The figure with the legs under it, at `scale` times the picture's size, as light on transparency. Without
    `drawn` it is the same picture with nothing under it (the stars: the same size, so the two lie one on the other).
    """
    w, h = round(BOX_W * scale), round(figure.height * scale)
    full_h = round(HEIGHT * scale)
    top = np.asarray(figure.resize((w, h), Image.LANCZOS), dtype=np.float32) / 255.0
    # As light on black: what the page shows
    light = np.zeros((full_h, w, 3), dtype=np.float32)
    light[:h] = top[..., :3] * top[..., 3:4]
    if drawn is None:
        # The stars stop along the owner's line too (the figure was stopped in cut, its body lines apart)
        light[:h] *= stops_at_the_line(w, h)[..., None]
    if drawn is not None:
        under = Image.fromarray((drawn * 255).round().astype(np.uint8), "RGB").resize((w, full_h), Image.LANCZOS)
        light = np.clip(light + np.asarray(under, dtype=np.float32) / 255.0, 0, 1)
        # What the owner painted out goes from the figure, and from the legs with it; never from the stars
        keep = Image.fromarray((painted_out() * 255).round().astype(np.uint8)).resize((w, full_h), Image.LANCZOS)
        light *= (np.asarray(keep, dtype=np.float32) / 255.0)[..., None]
    # And back to light on transparency: brightness is opacity
    alpha = light.max(axis=2)
    colour = np.where(alpha[..., None] > 1e-4, light / np.maximum(alpha[..., None], 1e-4), 0.0)
    return Image.fromarray(np.dstack([colour * 255.0, alpha * 255.0]).round().astype(np.uint8), "RGBA")


def main() -> None:
    check = "--check" in sys.argv
    figure, stars = cut()
    drawn = legs()
    (ROOT / "screenshots").mkdir(exist_ok=True)
    # A check, as it will look on the page
    one = picture(figure, drawn, 1.0)
    black = Image.new("RGBA", one.size, (0, 0, 0, 255))
    black.alpha_composite(one)
    black.convert("RGB").save(ROOT / "screenshots" / "hero-figure-check.jpg", quality=92)
    # And the stars alone
    alone = picture(stars, None, 1.0)
    black = Image.new("RGBA", alone.size, (0, 0, 0, 255))
    black.alpha_composite(alone)
    black.convert("RGB").save(ROOT / "screenshots" / "hero-stars-check.jpg", quality=92)
    if check:
        print("check written", one.size)
        return
    OUT.mkdir(parents=True, exist_ok=True)
    for name, scale in (("figure", 1.5), ("figure-1x", 1.0), ("stars", 1.5), ("stars-1x", 1.0)):
        if name.startswith("stars"):
            made = alone if scale == 1.0 else picture(stars, None, scale)
        else:
            made = one if scale == 1.0 else picture(figure, drawn, scale)
        made.save(OUT / f"{name}.webp", quality=80, alpha_quality=85, method=6)
        print(name, made.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
