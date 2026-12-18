"""
Cuts the hero's figure out of the owner's reference (bettercharref.png in the
repo root) and writes it to public/hero/ as light on transparency.

This is the second character. The first was cut from characterref.png; its
script is kept beside this one (hero-figure-characterref.py) and its pictures
are in assets-src/raw/hero-characterref/ (out of git), in case it is wanted
back. On 2026-12-13 the owner generated a new reference from a screenshot of
the page: the same figure drawn cleaner, without the dust left in the
background and without the blur. They asked for it to replace the old one.

The picture is the reference, one for one ("copy my reference 1 for one on the
lines and everything"), with a single change to its colour: the purple of the
comet lines round the character is dialled back ("on just the lines outside of
the character"). The character's own lines, its hand and the light under the
hand are the reference's pixels untouched; a first version that also took a
little purple off the hand was turned down. The waist is the reference's too
("fade the waist just like in the reference photo"): its lines dim as they
fall and run off the foot of the screenshot, and nothing more is faded here
than the last few rows before the screenshot ends (FOOT_FADE). On the page the
foot of the box is the foot of the screen, so they run off it as they do in
the reference; where the foot is on the screen (a phone, the glide to the
leads) the page feathers it (src/strands/figure.ts).

The reference is a screenshot: the page's words are down its left side and the
foot of the navigation along its top. The figure is on the right, and runs off
the right edge and the foot. It is laid into the same box as the first
character was (942 by 863, see BOX below) so that it stands where that one
stood and as large: its heart where the old heart was, its head the same
height above it. Everything on the page that is placed by the box (the glow at
the heart, the breathing, the crowd of leads) then needs no change.

Three pictures are written. The figure. The stars round it, apart (stars.webp):
on the page the figure breathes and the stars must not (the owner,
2026-12-08). And the character's outline alone (outline-1x.png, a mask: white
where a pixel's light belongs to one of the body's own lines): the page's
second body is that outline and nothing else. It used to be the whole picture
laid twice, which doubled the comet lines, the light under the hand and every
glow, and read as blur ("the second body should be more of just the
character's outline to give it a trippy effect").

Because everything is light on black, the brightness of a pixel becomes its
opacity: on a black page it looks exactly as it did. The picture is 942 by
1200, as the first one was: the box is its top 863 rows (BOX_H in
src/strands/figure.ts); the rows under the reference's end are empty.

    python assets-src/scripts/hero-figure.py [--check]

With --check it writes only the checks in screenshots/ (hero-figure-check: the
picture as it will look on the page; hero-stars-check; hero-figure-purple: the
reference beside what is made of it; hero-outline-check: the traced lines over
the reference, and the outline alone) and leaves public/ alone.
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "bettercharref.png"
OUT = ROOT / "public" / "hero"

# The picture: the figure's box, and the rows under it (the reference runs 14 rows past the box; the rest is empty)
BOX_W, BOX_H = 942, 863
HEIGHT = 1200
# How the box lies on the reference: PER of the reference's pixels to one of the picture's, and where the box's top
# left corner is in the reference. Found by laying the new heart (the middle of the light under the hand, 1059, 497
# in the reference) on the old one (465, 430 in the box) and making the top of the head as far above it as it was.
PER = 1.14
LEFT, TOP = 528.9, 6.8
# The page's furniture in the reference: the words down the left (nothing of them right of column 392) and the foot
# of the navigation's labels along the top (rows 0 to 5). Blacked out before anything else.
WORDS_RIGHT, NAV_ROWS = 420, 7
# Anything darker than this is the reference's black, not light
FLOOR = 3.0
# The reference's stars are written to a picture of their own (stars_apart). A star is a dot of light standing
# clear of what is round it: no wider than STAR_SIZE pixels, and at least STAR_LIGHT above its surroundings
STAR_SIZE = 44
STAR_LIGHT = 14.0
# and it stands on black: nothing brighter than STAR_GROUND anywhere on a square STAR_CLEAR pixels out from its
# middle. A speck with a line or a glow that near it is a spark on one of the figure's lines, and has to breathe
# with the line it is on
STAR_GROUND = 30.0
STAR_CLEAR = 16
# The foot: the reference's own, down to where the screenshot ends. Only its last FOOT_FADE rows (the picture's
# pixels) are faded, so that the picture does not end in a cut.
FOOT_FADE = 24.0

# ---------------------------------------------------------------------------------------------------------------
# The character's own lines, traced by hand over the reference (its pixels, x across and y down), roughly: each is
# then drawn on to the line itself (body_lines), so a point here need only be within REACH pixels of it. They are
# what "the character" is, as against the comet lines round it: the purple is left alone along them, and the
# page's second body is made of them. Lines that are comet lines (the rings, the streaks, the long line across the
# waist) are not here.
BODY = {
    "head": [(1083, 396), (1050, 384), (1020, 362), (990, 335), (962, 302), (949, 275), (944, 245), (950, 215), (965, 185), (987, 162), (1020, 146), (1055, 141), (1090, 146), (1120, 162), (1140, 185), (1152, 210), (1160, 240), (1164, 275), (1165, 292), (1150, 320), (1127, 350), (1105, 380), (1092, 394), (1083, 396)],
    "neck, shoulder and upper arm": [(1165, 292), (1172, 320), (1185, 350), (1200, 375), (1220, 395), (1250, 405), (1280, 403), (1312, 400), (1340, 420), (1360, 450), (1375, 490), (1390, 540), (1400, 580), (1405, 610), (1415, 640), (1430, 680), (1445, 715), (1467, 747)],
    "elbow, under the forearm, to the little finger": [(1467, 747), (1470, 775), (1463, 805), (1440, 815), (1420, 808), (1390, 795), (1360, 777), (1340, 760), (1300, 730), (1250, 694), (1220, 665), (1200, 652), (1170, 640), (1140, 630), (1115, 612), (1090, 595), (1070, 580)],
    "thumb, back of the hand, top of the forearm": [(1135, 512), (1150, 522), (1165, 545), (1180, 570), (1200, 600), (1220, 618), (1240, 630), (1275, 645), (1310, 660), (1350, 667), (1380, 680), (1420, 705), (1450, 730), (1467, 747)],
    "inside of the upper arm": [(1200, 525), (1250, 532), (1295, 555), (1320, 585), (1335, 620), (1350, 660)],
    "front of the neck": [(1097, 382), (1105, 400), (1107, 420), (1100, 435), (1088, 447)],
    "near side, chest to hip": [(970, 472), (960, 500), (957, 520), (955, 560), (957, 600), (960, 640), (957, 680), (952, 720), (940, 755), (920, 790), (895, 825), (865, 865), (835, 900), (815, 912)],
    "near side, the inner line": [(975, 625), (985, 650), (992, 670), (1000, 710), (995, 745), (980, 780), (960, 820), (940, 855), (920, 886), (900, 925), (885, 960), (875, 990)],
    "across the hip": [(815, 912), (840, 915), (860, 913), (890, 902), (920, 886)],
    "far side, under the arm to the foot": [(1250, 695), (1235, 730), (1215, 765), (1200, 800), (1195, 825), (1192, 860), (1200, 895), (1212, 930), (1227, 970), (1237, 1000)],
    "first finger": [(1150, 545), (1125, 532), (1090, 517), (1050, 502), (1027, 500), (1035, 510), (1070, 527), (1100, 542), (1120, 552)],
    "second finger": [(1110, 560), (1080, 547), (1050, 537), (1025, 535), (1045, 547), (1075, 562), (1100, 570)],
    "third finger": [(1122, 585), (1100, 582), (1070, 575), (1045, 565)],
    "thumb": [(1100, 495), (1120, 500), (1135, 512)],
}
REACH = 9
# A line of light in the reference is whatever is narrower than this (its pixels): the body's lines are glassy
# tubes up to ten or so across. Glows, and the light under the hand, are wider and are not lines.
LINE_WIDE = 15

# ---------------------------------------------------------------------------------------------------------------
# The purple. The figure's own lines are a blue (hue about 233 degrees); the rings and comet lines round it lean
# to violet (240 to 285). A hue above BLUE is drawn back toward it by a share, COMETS: 0 leaves it, 1 would make
# it the body's blue. Pinks and magentas past VIOLET are let off again by PINK. Brightness and saturation are not
# touched. None of it applies to the character: within KEEP_NEAR pixels of its lines (fading out over KEEP_SOFT
# more), and inside a soft oval over the hand and the light under it (the reference's pixels: middle, half width
# and half height), the reference's colour stands.
BLUE, VIOLET, PINK = 232.0, 285.0, 330.0
COMETS = 0.55
KEEP_NEAR, KEEP_SOFT = 8.0, 7.0
KEEP_OVAL = (1085.0, 520.0, 160.0, 122.0)

# ---------------------------------------------------------------------------------------------------------------
# The comet lines out in space are taken out (the owner, 2026-12-13: "remove the purple lines extending into space").
# What stays is the character: its own lines with the glow round them, the hand, and the orb at its heart with the
# light round it. Away from the body's lines the thin light (a comet line) goes from CLEAR_LINE pixels out (over
# LINE_SOFT more), and all light, glow too, from CLEAR_ALL pixels out (over CLEAR_SOFT more). Over the orb and the
# hand (an oval, the reference's pixels: middle, half width and half height) the glow is kept, fading out slowly
# over GLOW_REACH times the oval, so it ends in no edge; the comet lines through it are kept only inside the oval
# itself, where the orb's light all but hides them. COMETS_LEFT is how much of the comet lines is left: 1 brings
# them all back (as they were before this, purple dialled back by COMETS).
CLEAR_LINE, LINE_SOFT, CLEAR_ALL, CLEAR_SOFT = 6.0, 5.0, 12.0, 16.0
CLEAR_OVAL = (1068.0, 510.0, 92.0, 74.0)
GLOW_REACH = 2.1
COMETS_LEFT = 0.0

# ---------------------------------------------------------------------------------------------------------------
# The outline, for the second body: a pixel's light counts as the outline's by the share of it that is line (not
# glow), and only within OUTLINE_NEAR pixels of a traced line (fading out over OUTLINE_SOFT more).
OUTLINE_NEAR, OUTLINE_SOFT = 6.0, 3.0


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


def blur(a: np.ndarray, sigma: float) -> np.ndarray:
    """A Gaussian blur on floats (sigma in pixels): the faint reaches of a glow must not be stepped."""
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


def lines_of(peak: np.ndarray) -> np.ndarray:
    """The light that is line and not glow (0..255): what stands above the reference with everything narrow rubbed out."""
    img = Image.fromarray(peak.round().astype(np.uint8))
    return peak - np.asarray(img.filter(ImageFilter.MinFilter(LINE_WIDE)).filter(ImageFilter.MaxFilter(LINE_WIDE)), dtype=np.float32)


def body_lines(peak: np.ndarray) -> list[np.ndarray]:
    """
    The traced lines, each drawn on to the line of light it follows: every point is moved across the line, by up to
    REACH pixels, to where the light is brightest (the two bright edges of a tube are blurred into one ridge first).
    A point is not let jump on to some other line crossing there: it takes the middle of what its neighbours found.
    """
    ridge = blur(lines_of(peak), 3.0)
    h, w = ridge.shape
    out = []
    for pts in BODY.values():
        path = spline(pts)
        d = np.gradient(path, axis=0)
        normal = np.stack([-d[:, 1], d[:, 0]], axis=1) / (np.hypot(d[:, 0], d[:, 1])[:, None] + 1e-9)
        off = np.zeros(len(path))
        for i, (p, n) in enumerate(zip(path, normal)):
            best, at = 10.0, 0.0
            for t in np.arange(-REACH, REACH + 0.5, 0.5):
                x, y = p + n * t
                xi, yi = int(round(x)), int(round(y))
                if 0 <= xi < w and 0 <= yi < h:
                    v = ridge[yi, xi] - 0.6 * abs(t)
                    if v > best:
                        best, at = v, t
            off[i] = at
        k = 7
        pad = np.pad(off, k, mode="edge")
        mid = np.array([np.median(pad[i : i + 2 * k + 1]) for i in range(len(off))])
        pad = np.pad(mid, k, mode="edge")
        even = np.array([pad[i : i + 2 * k + 1].mean() for i in range(len(off))])
        out.append(path + normal * even[:, None])
    return out


def near(lines: list[np.ndarray], shape: tuple[int, int], within: float, soft: float) -> np.ndarray:
    """1 within `within` pixels of any of the lines, falling to 0 over `soft` more (the reference's size)."""
    h, w = shape
    layer = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(layer)
    for line in lines:
        draw.line([tuple(q) for q in line], fill=255, width=max(1, round((within + soft / 2) * 2)), joint="curve")
    spread = np.clip(blur(np.asarray(layer, dtype=np.float32) / 255.0, soft / 2.5), 0, 1)
    return spread**2 * (3 - 2 * spread)


def retoned(rgb: np.ndarray, keep: np.ndarray) -> np.ndarray:
    """The reference (0..255, its own size) with the comet lines' purple dialled back; where `keep` is 1 nothing changes."""
    a = rgb / 255.0
    mx = a.max(axis=2)
    mn = a.min(axis=2)
    c = mx - mn
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    safe = np.maximum(c, 1e-6)
    hue = np.where(mx == r, ((g - b) / safe) % 6, np.where(mx == g, (b - r) / safe + 2, (r - g) / safe + 4)) * 60.0 % 360.0
    share = COMETS * (1.0 - keep)
    # Toward the blue, by that share; nothing below BLUE moves, and past VIOLET the pull lets go by PINK
    pulled = BLUE + (hue - BLUE) * (1.0 - share)
    at_violet = BLUE + (VIOLET - BLUE) * (1.0 - share)
    let_off = at_violet + (hue - VIOLET) * (PINK - at_violet) / (PINK - VIOLET)
    new = np.where(hue <= BLUE, hue, np.where(hue <= VIOLET, pulled, np.where(hue <= PINK, let_off, hue)))
    # Back to red, green and blue, the brightness and the saturation as they were
    k = new / 60.0
    x = c * (1 - np.abs(k % 2 - 1))
    zero = np.zeros_like(c)
    sector = np.floor(k).astype(int) % 6
    r2 = np.choose(sector, [c, x, zero, zero, x, c])
    g2 = np.choose(sector, [x, c, c, x, zero, zero])
    b2 = np.choose(sector, [zero, zero, x, c, c, x])
    out = (np.dstack([r2, g2, b2]) + mn[..., None]) * 255.0
    # Exactly the reference where nothing was to change (the sums above are not exact to the last digit)
    return np.where((share <= 0)[..., None], rgb, out)


def in_space(peak: np.ndarray, lines: list[np.ndarray]) -> np.ndarray:
    """How much of each pixel's light is kept once the comet lines out in space are taken out (0..1, the reference's size)."""
    shape = peak.shape
    line_share = np.clip(lines_of(peak) / np.maximum(peak, 1.0), 0, 1)
    h, w = shape
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy, rx, ry = CLEAR_OVAL
    d = np.hypot((xs - cx) / rx, (ys - cy) / ry)
    smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    # The orb: its glow kept out to GLOW_REACH (softly), its lines only inside the oval
    orb_glow = smooth((GLOW_REACH - d) / (GLOW_REACH - 0.6))
    orb_line = smooth((1.2 - d) / 0.4)
    thin_gone = (1.0 - near(lines, shape, CLEAR_LINE, LINE_SOFT)) * (1.0 - orb_line)
    all_gone = (1.0 - near(lines, shape, CLEAR_ALL, CLEAR_SOFT)) * (1.0 - orb_glow)
    gone = np.maximum(all_gone, thin_gone * line_share)
    return 1.0 - np.clip(gone, 0, 1) * (1.0 - COMETS_LEFT)


def reference() -> tuple[np.ndarray, np.ndarray, np.ndarray, list[np.ndarray]]:
    """
    The reference without the page's furniture (0..255); the same with the comet lines' purple dialled back; how much
    of each pixel's light is the character's outline (0..1); and the character's lines. All the reference's size.
    """
    rgb = np.asarray(Image.open(SRC).convert("RGB"), dtype=np.float32).copy()
    rgb[:NAV_ROWS] = 0
    rgb[:, :WORDS_RIGHT] = 0
    peak = rgb.max(axis=2)
    lines = body_lines(peak)
    h, w = peak.shape
    # The character, for the purple: along its lines, and the hand with the light under it
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy, rx, ry = KEEP_OVAL
    t = np.clip((1.25 - np.hypot((xs - cx) / rx, (ys - cy) / ry)) / 0.5, 0, 1)
    keep = np.maximum(near(lines, (h, w), KEEP_NEAR, KEEP_SOFT), t * t * (3 - 2 * t))
    # The outline, for the second body: the line's share of the light, along the lines only
    outline = near(lines, (h, w), OUTLINE_NEAR, OUTLINE_SOFT) * np.clip(lines_of(peak) / np.maximum(peak, 1.0), 0, 1)
    return rgb, retoned(rgb, keep), outline, lines, in_space(peak, lines)


def laid(a: np.ndarray, scale: float) -> np.ndarray:
    """
    The reference (or anything its size, one plane or three) laid into the picture at `scale` times the picture's
    size. Black where the reference has nothing: it stops short of the box's right edge, which is off the screen in
    the hero, and a little under its foot.
    """
    per = PER / scale
    w, h = round(BOX_W * scale), round(HEIGHT * scale)
    cols = min(w, int((a.shape[1] - LEFT) / per))
    rows = min(h, int((a.shape[0] - TOP) / per))
    box = (LEFT, TOP, LEFT + cols * per, TOP + rows * per)
    planes = a[..., None] if a.ndim == 2 else a
    made = [
        np.asarray(Image.fromarray(np.ascontiguousarray(planes[..., i], dtype=np.float32), "F").resize((cols, rows), Image.LANCZOS, box=box), dtype=np.float32)
        for i in range(planes.shape[2])
    ]
    out = np.zeros((h, w, planes.shape[2]), dtype=np.float32)
    out[:rows, :cols] = np.dstack(made)
    return out[..., 0] if a.ndim == 2 else np.clip(out, 0, 255)


def stars_apart(rgb: np.ndarray) -> np.ndarray:
    """
    What share of each pixel's light is a star's (0..1), so that the stars can be taken out of the figure and laid
    on the page by themselves. On the page the figure's picture swells and settles as it breathes; the owner asked
    (2026-12-08) for the stars not to breathe with it, and for everything else to go on doing so.

    What is under a star is whatever is left when everything narrower than 9 pixels is rubbed out; a star's light is
    what stands above that. It is taken in connected pieces, and a piece is a star if it is small, a dot rather
    than a scrap of a line, and stands on black. The flares where the figure's lines cross, and the sparks along its
    comet lines, are not stars and stay with the figure. The figure and the stars add up to the reference exactly.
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
        # middle. Scraps of lines are long and thin, and stay with the figure
        cy, cx = at[light.argmax()]
        middle = abs(cy - at[:, 0].min() - (tall - 1) / 2) <= 0.2 * tall + 1 and abs(cx - at[:, 1].min() - (wide - 1) / 2) <= 0.2 * wide + 1
        dot = size <= 4 or (min(tall, wide) >= 0.6 * size and (len(at) >= 0.4 * tall * wide or middle))
        y0, y1, x0, x1 = max(0, cy - STAR_CLEAR), min(h - 1, cy + STAR_CLEAR), max(0, cx - STAR_CLEAR), min(w - 1, cx + STAR_CLEAR)
        ground = max(peak[y0, x0 : x1 + 1].max(), peak[y1, x0 : x1 + 1].max(), peak[y0 : y1 + 1, x0].max(), peak[y0 : y1 + 1, x1].max())
        if size <= STAR_SIZE and dot and light.max() >= STAR_LIGHT and ground <= STAR_GROUND:
            star[at[:, 0], at[:, 1]] = True
    spread = Image.fromarray((star * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
    spread = np.clip(blur(np.asarray(spread, dtype=np.float32) / 255.0, 1.0) * 1.4, 0, 1)
    return spread * np.clip(above, 0, None) / np.maximum(peak, 1.0)


def edges(w: int, h: int, scale: float) -> np.ndarray:
    """
    Where the picture is faded so that light is not cut off square: a little at the left and the top, the last
    pixels before the reference's right edge, and the last FOOT_FADE rows before its foot. Nothing else: the waist
    is the reference's own.
    """
    x = np.arange(w, dtype=np.float32)[None, :] / scale
    row = np.arange(h, dtype=np.float32)[:, None] / scale
    smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    size = Image.open(SRC).size
    right, foot = (size[0] - LEFT) / PER, (size[1] - TOP) / PER
    return smooth(x / 36.0) * smooth((right - 1.0 - x) / 10.0) * smooth(row / 40.0) * smooth((foot - 1.0 - row) / FOOT_FADE)


def as_light(rgb: np.ndarray, whole: np.ndarray, scale: float) -> Image.Image:
    """
    Light on black as light on transparency. `whole` is the reference the light is a part of (the figure and the
    stars are each a part): the black floor is taken off in proportion, so the parts still add up to the whole.
    """
    lit = whole.max(axis=2)
    light = rgb * (np.clip(lit - FLOOR, 0, None) / np.maximum(lit, 1e-4) / (255.0 - FLOOR))[..., None]
    alpha = np.clip(light.max(axis=2), 0.0, 1.0)
    # Un-multiply, so colour over black comes back to what the reference shows
    colour = np.where(alpha[..., None] > 0, light / np.maximum(alpha[..., None], 1e-4), 0.0)
    alpha = alpha * edges(alpha.shape[1], alpha.shape[0], scale)
    out = np.dstack([colour.clip(0, 1) * 255.0, alpha * 255.0]).round().astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def on_black(picture: Image.Image) -> Image.Image:
    black = Image.new("RGBA", picture.size, (0, 0, 0, 255))
    black.alpha_composite(picture)
    return black.convert("RGB")


def main() -> None:
    check = "--check" in sys.argv
    plain, toned, outline, lines, space = reference()
    # The stars are found once, at the picture's own size; a larger picture uses the same finding, enlarged
    share = stars_apart(laid(toned, 1.0))
    made = {}
    for scale, tag in ((1.0, "-1x"), (1.5, "")):
        rgb = laid(toned, scale)
        s = share
        if scale != 1.0:
            s = np.asarray(Image.fromarray(share, "F").resize((rgb.shape[1], rgb.shape[0]), Image.BILINEAR), dtype=np.float32)
        stars = rgb * np.clip(s, 0, 1)[..., None]
        # The comet lines out in space go from the figure; never the stars
        kept = np.clip(laid(space, scale), 0, 1)[..., None]
        made["figure" + tag] = as_light((rgb - stars) * kept, rgb, scale)
        made["stars" + tag] = as_light(stars, rgb, scale)
    # The outline, the picture's own size: a mask the page reads beside the figure (not the stars' light)
    mask = np.clip(laid(outline, 1.0), 0, 1) * (1.0 - np.clip(share, 0, 1))
    mask_picture = Image.fromarray((mask * 255).round().astype(np.uint8), "L")

    shots = ROOT / "screenshots"
    shots.mkdir(exist_ok=True)
    # The checks: the picture as it will look on the page (the figure and its stars), the stars alone, and the
    # purple as the reference has it beside what is made of it
    stars = on_black(made["stars-1x"])
    figure = np.asarray(on_black(made["figure-1x"]), dtype=np.float32)
    whole = Image.fromarray(np.clip(figure + np.asarray(stars, dtype=np.float32), 0, 255).astype(np.uint8))
    whole.save(shots / "hero-figure-check.jpg", quality=92)
    stars.save(shots / "hero-stars-check.jpg", quality=92)
    before = Image.fromarray(laid(plain, 1.0)[:900].round().astype(np.uint8))
    after = Image.fromarray(laid(toned, 1.0)[:900].round().astype(np.uint8))
    pair = Image.new("RGB", (BOX_W * 2 + 8, 900), (40, 40, 40))
    pair.paste(before, (0, 0))
    pair.paste(after, (BOX_W + 8, 0))
    pair.save(shots / "hero-figure-purple.jpg", quality=92)
    # The traced lines over the reference (as the picture has it), and beside it the outline alone
    traced = before.copy()
    draw = ImageDraw.Draw(traced)
    for line in lines:
        draw.line([((x - LEFT) / PER, (y - TOP) / PER) for x, y in line], fill=(255, 60, 60), width=1)
    alone = Image.fromarray((figure[:900] * mask[:900, :, None]).clip(0, 255).astype(np.uint8))
    pair = Image.new("RGB", (BOX_W * 2 + 8, 900), (40, 40, 40))
    pair.paste(traced, (0, 0))
    pair.paste(alone, (BOX_W + 8, 0))
    pair.save(shots / "hero-outline-check.jpg", quality=92)
    if check:
        print("checks written", whole.size)
        return
    OUT.mkdir(parents=True, exist_ok=True)
    for name, picture in made.items():
        picture.save(OUT / f"{name}.webp", quality=80, alpha_quality=85, method=6)
        print(name, picture.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
    mask_picture.save(OUT / "outline-1x.png", optimize=True)
    print("outline-1x", mask_picture.size, (OUT / "outline-1x.png").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
