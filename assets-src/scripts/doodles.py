"""
Lifts the doodles out of the owner's mock-up of the white page (whitepageref.png in the repo root) so that each can
move by itself on the site: the planets, comets, stars and sparkles one by one, the specks (dots, diamonds, the
little constellations) in small clusters, and the moon as one piece, without its cat (CAT_GONE below).

    python assets-src/scripts/doodles.py            writes public/about/*.webp and src/content/doodles.ts
    python assets-src/scripts/doodles.py --check    also writes screenshots/doodles-check.jpg, each piece boxed

The picture is black ink on white, so ink is opacity: darkness becomes alpha, and the pieces are black on nothing.
The mock-up's own words, button and navigation are blanked first (TEXT below), as is the ring round its headline,
which the page draws again round the real one. Pieces are found as connected ink, after swelling it so that a
comet's separate strokes, or a planet and its ring, count as one thing. Each is enlarged twice and its edge
tightened, which is as much as line art needs to stay sharp on a large screen.

A second picture, a sheet of marker doodles the owner gave later (doodlesheet.jpg in the repo root), fills the
space the mock-up left empty, above the words most of all. Thirty of its shapes are taken (PICKS, by where they
are on the sheet), shrunk until their strokes weigh about what the mock-up's do, and set down wherever nothing
else is: not on the mock-up's pieces, not where the page's words run, not on the moon. Where they go is worked
out here, once, with a fixed seed, so the page is the same on every visit. Needs only Pillow and numpy.
"""
import random
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageFilter, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'whitepageref.png'
OUT = ROOT / 'public' / 'about'
MANIFEST = ROOT / 'src' / 'content' / 'doodles.ts'
SHEET = ROOT / 'doodlesheet.jpg'

# The shapes taken from the sheet: a point inside each, in the sheet's own pixels (it is 5000 square)
PICKS = [
    (587, 267), (1915, 608), (556, 932), (2148, 1320), (3520, 1410), (2873, 2045), (1799, 2459), (4050, 2394),
    (2477, 2614), (3675, 2873), (4736, 1768), (4684, 2666), (686, 3455), (1985, 220), (4270, 466), (3804, 738),
    (2252, 4244), (3856, 4193), (970, 4374), (2045, 4762), (1669, 4011), (4425, 4529), (285, 4736), (2906, 1359),
    (3067, 4762), (1390, 1928), (1372, 3261), (440, 2381), (173, 202), (3170, 3494),
]
# How large a sheet shape is on the page: this many of the mock-up's pixels for each of the sheet's, within limits
SHEET_SCALE = 0.075
SHEET_SIZE = (30, 62)
# Where the page's own words run, in the mock-up's pixels (they are longer than the mock-up's): nothing is put there
WORDS = (544, 152, 1333, 646)
# The cat, which stands proud of the moon's disc
CAT = (1010, 610, 1185, 765)

# What is not a doodle: left, top, right, bottom in the picture's pixels
TEXT = [
    (50, 22, 172, 52),       # the name in the navigation
    (1338, 20, 1708, 54),    # its links, the sound switch and the dot
    (1708, 306, 1754, 500),  # the scroll rail
    (598, 283, 738, 310),    # "/ about me /"
    (503, 318, 1238, 432),   # the headline and the ring round it
    (608, 428, 1038, 538),   # the paragraph
    (608, 562, 834, 636),    # the button and its shadow
]
# The moon is a disc whose top shows at the foot of the picture: its middle (across, down) and its radius, in pixels.
# Whatever ink has its middle inside it (the craters, the hatching) is part of the moon, as is the cat that sits on it.
MOON = (890, 1768, 1046)
# The page draws the cat itself, so that it can move (src/components/effects/MoonCat.tsx): the drawn one is taken out
# of the moon's picture, down to the shadow it sits on, which stays. The shape cut away, in the moon picture's own
# pixels (twice the mock-up's, from the picture's corner).
CAT_GONE = [
    (1417.5, 0), (1716.25, 0), (1716.25, 263), (1690, 259), (1675, 262.5), (1642.5, 262.5), (1630, 261.5),
    (1592.5, 261), (1542.5, 252.5), (1497.5, 246.25), (1485, 243.75), (1485, 251.25), (1450, 251.25), (1450, 232.5),
    (1454, 232.5), (1454, 150), (1417.5, 150),
]
SWELL = 19        # ink this close together (in pixels, odd) is one piece
BIG = 22          # a piece at least this many pixels across stands alone; smaller ones go into clusters
GRID = (5, 4)     # the clusters: columns and rows across the picture
SCALE = 2         # how much each piece is enlarged
PAD = 3
INK = (11, 11, 13)


def label(mask):
    """Connected pieces of a boolean picture (touching at corners counts), as numbers from 1; 0 where there is none."""
    h, w = mask.shape
    parent = []

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    labels = np.zeros((h, w), np.int32)
    before = []
    for y in range(h):
        d = np.diff(np.concatenate(([0], mask[y].astype(np.int8), [0])))
        runs = []
        for s, e in zip(np.flatnonzero(d == 1), np.flatnonzero(d == -1)):
            mine = None
            for ps, pe, pl in before:
                if ps <= e and pe >= s:
                    r = find(pl)
                    if mine is None:
                        mine = r
                    elif r != mine:
                        parent[r] = mine
            if mine is None:
                mine = len(parent)
                parent.append(mine)
            runs.append((s, e, mine))
            labels[y, s:e] = mine + 1
        before = runs
    roots = np.array([find(i) for i in range(len(parent))], np.int32)
    _, compact = np.unique(roots, return_inverse=True)
    return np.where(labels > 0, compact[labels - 1] + 1, 0)


def piece(alpha, box):
    """One piece as an enlarged picture of black ink on nothing."""
    x0, y0, x1, y1 = box
    a = Image.fromarray((alpha[y0:y1, x0:x1] * 255).astype(np.uint8))
    a = a.resize((a.width * SCALE, a.height * SCALE), Image.LANCZOS)
    # Tighten the edge the enlargement softened
    v = np.asarray(a).astype(np.float32) / 255
    v = np.clip((v - 0.22) / 0.56, 0, 1)
    v = v * v * (3 - 2 * v)
    out = np.zeros((a.height, a.width, 4), np.uint8)
    out[..., :3] = INK
    out[..., 3] = (v * 255).astype(np.uint8)
    return Image.fromarray(out)


def scribbles(W, H, taken, rows, boxes):
    """Takes PICKS from the sheet and sets each down in the mock-up's frame where nothing else is."""
    half = Image.open(SHEET).convert('L')
    scale = 2500 / half.width
    half = half.resize((2500, round(half.height * scale)), Image.LANCZOS)
    alpha = np.clip((235 - np.asarray(half).astype(np.float32)) / 190, 0, 1)
    ink = alpha > 0.3
    labels = label(np.asarray(Image.fromarray((ink * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0)
    found = {}
    for i in range(1, labels.max() + 1):
        ys, xs = np.nonzero(labels == i)
        if max(xs.max() - xs.min(), ys.max() - ys.min()) >= 35:
            found[i] = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)

    rng = random.Random(11)
    moon_clear = lambda x, y, r: np.hypot(x - MOON[0], y - MOON[1]) > MOON[2] + r + 26
    free = lambda b: all(b[2] < t[0] or b[0] > t[2] or b[3] < t[1] or b[1] > t[3] for t in taken)
    # Where to look, most wanted first: the space above the words, then either side of them, then by the moon
    zones = [((34, 66, W - 34, 150), 15), ((30, 150, 530, 720), 6), ((1346, 150, W - 30, 720), 6), ((30, 720, W - 30, H - 40), 3)]
    order = list(range(len(PICKS)))
    rng.shuffle(order)
    def size(i):
        x0, y0, x1, y1 = found[i]
        k = min(SHEET_SIZE[1], max(SHEET_SIZE[0], max(x1 - x0, y1 - y0) / scale * SHEET_SCALE)) / max(x1 - x0, y1 - y0)
        return (x1 - x0) * k, (y1 - y0) * k

    def save(i, name, w, h):
        x0, y0, x1, y1 = found[i]
        a = Image.fromarray((np.where(labels[y0:y1, x0:x1] == i, alpha[y0:y1, x0:x1], 0) * 255).astype(np.uint8))
        a = a.resize((max(1, round(w * SCALE * 1.5)), max(1, round(h * SCALE * 1.5))), Image.LANCZOS)
        out = np.zeros((a.height, a.width, 4), np.uint8)
        out[..., :3] = INK
        out[..., 3] = np.asarray(a)
        Image.fromarray(out).save(OUT / f'{name}.webp', lossless=True, method=6)

    n = 0
    zone = 0
    left = zones[0][1]
    used = set()
    for pick in order:
        px, py = PICKS[pick][0] * scale, PICKS[pick][1] * scale
        i = min(found, key=lambda k: np.hypot((found[k][0] + found[k][2]) / 2 - px, (found[k][1] + found[k][3]) / 2 - py))
        w, h = size(i)
        used.add(i)
        placed = None
        while placed is None and zone < len(zones):
            zx0, zy0, zx1, zy1 = zones[zone][0]
            for _ in range(600):
                cx, cy = rng.uniform(zx0 + w / 2, zx1 - w / 2), rng.uniform(zy0 + h / 2, zy1 - h / 2)
                box = (cx - w / 2 - 9, cy - h / 2 - 9, cx + w / 2 + 9, cy + h / 2 + 9)
                if free(box) and moon_clear(cx, cy, max(w, h) / 2):
                    placed = (cx, cy)
                    break
            if placed is None or left <= 1:
                zone += 1
                left = zones[zone][1] if zone < len(zones) else 0
            else:
                left -= 1
        if placed is None:
            continue
        n += 1
        name = f'scribble-{n:02d}'
        save(i, name, w, h)
        cx, cy = placed
        taken.append((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2))
        rows.append((name, 'scribble', cx / W, cy / H, w / W, h / w, (cy + h / 2) / H, 'page'))
        boxes.append(('scribble', (round(cx - w / 2), round(cy - h / 2), round(cx + w / 2), round(cy + h / 2)), name))

    # The sky: a whole screen of nothing but drawing, above the words. The white the tear opens on used to be bare
    # there. Some of the mock-up's own pieces again (the planets, comets and stars are what make it space), more
    # shapes from the sheet, and a few clusters of specks, set down wherever there is room; only the navigation is
    # kept clear. Largest first, so the comets find a place before the gaps are taken.
    filled = list(TEXT[:3])
    sky = []

    def settle(w, h, gap, top=60, tries=500):
        for _ in range(tries):
            cx, cy = rng.uniform(22 + w / 2, W - 22 - w / 2), rng.uniform(top + h / 2, H - 16 - h / 2)
            box = (cx - w / 2 - gap, cy - h / 2 - gap, cx + w / 2 + gap, cy + h / 2 + gap)
            if all(box[2] < t[0] or box[0] > t[2] or box[3] < t[1] or box[1] > t[3] for t in filled):
                filled.append((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2))
                return cx, cy
        return None

    again = rng.sample([r for r in rows if r[1] == 'doodle'], 19)
    for name, kind, _, _, wf, ratio, _, _ in sorted(again, key=lambda r: -r[4]):
        at = settle(wf * W, wf * W * ratio, 12)
        if at:
            sky.append((name, 'doodle', at[0] / W, at[1] / H, wf, ratio, 0, 'sky'))
    # The shapes with some character to them (the spirals, stars, asterisks and squiggles), not the sheet's many
    # loose dashes; the ones round the words may come again here
    whole = lambda b: b[0] > 2 and b[1] > 2 and b[2] < labels.shape[1] - 2 and b[3] < labels.shape[0] - 2
    spare = [i for i, b in found.items() if 105 <= max(b[2] - b[0], b[3] - b[1]) <= 430 and min(b[2] - b[0], b[3] - b[1]) >= 70 and whole(b)]
    for i in rng.sample(spare, min(30, len(spare))):
        w, h = size(i)
        at = settle(w, h, 10)
        if at:
            n += 1
            save(i, f'scribble-{n:02d}', w, h)
            sky.append((f'scribble-{n:02d}', 'scribble', at[0] / W, at[1] / H, w / W, h / w, 0, 'sky'))
    for name, kind, _, _, wf, ratio, _, _ in rng.sample([r for r in rows if r[1] == 'specks'], 9):
        # A cluster is mostly empty paper: only its middle has to find room
        # (and the whole of it has to be below the navigation)
        at = settle(wf * W * 0.35, wf * W * ratio * 0.35, 4, top=64 + wf * W * ratio * 0.33)
        if at:
            sky.append((name, 'specks', at[0] / W, at[1] / H, wf, ratio, 0, 'sky'))
    rows.extend(sky)


def main():
    src = Image.open(SOURCE).convert('L')
    W, H = src.size
    g = np.asarray(src).astype(np.float32)
    alpha = np.clip((246 - g) / 200, 0, 1)
    for x0, y0, x1, y1 in TEXT:
        alpha[y0:y1, x0:x1] = 0
    ink = alpha > 0.12
    swollen = np.asarray(Image.fromarray((ink * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(SWELL))) > 0
    labels = label(swollen)

    pieces = []
    for i in range(1, labels.max() + 1):
        ys, xs = np.nonzero((labels == i) & ink)
        if not len(xs):
            continue
        pieces.append({'box': (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1), 'ink': len(xs), 'id': i})

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.webp'):
        old.unlink()
    rows = []
    boxes = []

    def emit(name, kind, box, only=None, gone=None):
        x0, y0, x1, y1 = box
        x0, y0, x1, y1 = max(0, x0 - PAD), max(0, y0 - PAD), min(W, x1 + PAD), min(H, y1 + PAD)
        a = alpha if only is None else np.where(only, alpha, 0)
        picture = piece(a, (x0, y0, x1, y1))
        if gone:
            # Cut out at four times the size, so the cut's edge is as smooth as the ink's
            keep = Image.new('L', (picture.width * 4, picture.height * 4), 255)
            ImageDraw.Draw(keep).polygon([(x * 4, y * 4) for x, y in gone], fill=0)
            picture.putalpha(ImageChops.multiply(picture.getchannel('A'), keep.resize(picture.size, Image.LANCZOS)))
        picture.save(OUT / f'{name}.webp', lossless=True, method=6)
        rows.append((name, kind, (x0 + x1) / 2 / W, (y0 + y1) / 2 / H, (x1 - x0) / W, (y1 - y0) / (x1 - x0), y1 / H, 'page'))
        boxes.append((kind, (x0, y0, x1, y1), name))

    big = 0
    specks = {}
    on_moon = lambda b: b[2] - b[0] > 400 or np.hypot((b[0] + b[2]) / 2 - MOON[0], (b[1] + b[3]) / 2 - MOON[1]) < MOON[2]
    moon = [p for p in pieces if on_moon(p['box'])]
    moon_box = (max(0, min(p['box'][0] for p in moon) - PAD), max(0, min(p['box'][1] for p in moon) - PAD), min(W, max(p['box'][2] for p in moon) + PAD))
    emit('moon', 'moon', (min(p['box'][0] for p in moon), min(p['box'][1] for p in moon), max(p['box'][2] for p in moon), max(p['box'][3] for p in moon)), np.isin(labels, [p['id'] for p in moon]), CAT_GONE)
    for p in sorted(pieces, key=lambda p: (p['box'][1] // 60, p['box'][0])):
        x0, y0, x1, y1 = p['box']
        if on_moon(p['box']):
            continue
        elif max(x1 - x0, y1 - y0) >= BIG:
            big += 1
            emit(f'doodle-{big:02d}', 'doodle', p['box'], labels == p['id'])
        else:
            cell = (min(GRID[0] - 1, int((x0 + x1) / 2 / W * GRID[0])), min(GRID[1] - 1, int((y0 + y1) / 2 / H * GRID[1])))
            specks.setdefault(cell, []).append(p)
    for n, (cell, group) in enumerate(sorted(specks.items(), key=lambda kv: (kv[0][1], kv[0][0])), 1):
        ids = np.isin(labels, [p['id'] for p in group])
        box = (min(p['box'][0] for p in group), min(p['box'][1] for p in group), max(p['box'][2] for p in group), max(p['box'][3] for p in group))
        emit(f'specks-{n:02d}', 'specks', box, ids)

    # The sheet's shapes, set down where there is room
    taken = [p['box'] for p in pieces] + [WORDS, CAT] + TEXT[:3]
    scribbles(W, H, taken, rows, boxes)

    lines = [
        '// Made by assets-src/scripts/doodles.py from the owner\'s mock-up of the white page. Do not edit: run the script.',
        '',
        '/** One piece of the mock-up\'s drawing, lifted out so it can move by itself. Fractions are of the mock-up\'s frame. */',
        'export type Doodle = {',
        '  /** The picture, under /about/. */',
        '  src: string',
        '  /** doodle: a planet, comet, star or sparkle. specks: a cluster of dots and diamonds. moon: the cat on the moon. */',
        '  /** scribble: a shape from the sheet of marker doodles, set down where the mock-up was empty. */',
        "  kind: 'doodle' | 'specks' | 'moon' | 'scribble'",
        '  /** page: round the words, where the mock-up has it (or where the mock-up was empty). sky: in the screen of drawing above the words. */',
        "  field: 'page' | 'sky'",
        '  /** Where its middle is: across the frame, and down it. */',
        '  x: number',
        '  y: number',
        '  /** How wide it is, as a fraction of the frame\'s width, and its height over its width. */',
        '  w: number',
        '  ratio: number',
        '}',
        '',
        '/** The mock-up\'s proportions: its width over its height. */',
        f'export const DOODLE_FRAME = {W / H:.4f}',
        '',
        '/**',
        ' * The moon\'s disc within its picture, for things to bounce off: its middle (across and down from the picture\'s',
        ' * top left corner) and its radius, all as fractions of the picture\'s width. Most of it is below the picture.',
        ' */',
        f'export const MOON_DISC = {{ x: {(MOON[0] - moon_box[0]) / (moon_box[2] - moon_box[0]):.4f}, y: {(MOON[1] - moon_box[1]) / (moon_box[2] - moon_box[0]):.4f}, r: {MOON[2] / (moon_box[2] - moon_box[0]):.4f} }}',
        '',
        'export const DOODLES: readonly Doodle[] = [',
    ]
    for name, kind, x, y, w, ratio, _, field in rows:
        lines.append(f"  {{ src: '/about/{name}.webp', kind: '{kind}', field: '{field}', x: {x:.4f}, y: {y:.4f}, w: {w:.4f}, ratio: {ratio:.4f} }},")
    lines.append(']')
    MANIFEST.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'{len(rows)} pieces ({sum(r[7] == "sky" for r in rows)} of them in the sky): {big} doodles, {len(specks)} clusters of specks, {sum(r[1] == "scribble" for r in rows)} scribbles, moon' if any(r[1] == 'moon' for r in rows) else f'{len(rows)} pieces, NO MOON')

    if '--check' in sys.argv:
        sheet = Image.open(SOURCE).convert('RGB')
        d = ImageDraw.Draw(sheet)
        colour = {'doodle': (220, 30, 60), 'specks': (30, 110, 230), 'moon': (20, 160, 80), 'scribble': (230, 140, 0)}
        for kind, box, name in boxes:
            if kind == 'scribble':
                art = Image.open(OUT / f'{name}.webp').resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS)
                sheet.paste(art, box[:2], art)
        for kind, box, name in boxes:
            d.rectangle(box, outline=colour[kind], width=2)
            d.text((box[0] + 2, box[1] - 11), name.split('-')[-1], fill=colour[kind])
        for x0, y0, x1, y1 in TEXT:
            d.rectangle((x0, y0, x1, y1), outline=(160, 160, 160), width=1)
        (ROOT / 'screenshots').mkdir(exist_ok=True)
        sheet.save(ROOT / 'screenshots' / 'doodles-check.jpg', quality=88)


main()
