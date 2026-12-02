/**
 * The shape of the tear: the line it follows across the screen, how wide it
 * is along the way, and the teeth of its two edges. All of it depends only on
 * how far along the tear a point is, so it is worked out once, here, into a
 * strip of numbers the shader reads back with a few texture lookups a pixel
 * instead of thirty-odd noise evaluations (which is most of what the scene
 * costs on a laptop's built-in graphics).
 *
 * Lengths are in screen heights; x is along the tear, 0 in the middle of the
 * screen. Pure: no DOM, no imports (tests/tear.test.mjs).
 */

/** The strip covers x from -RANGE to RANGE: enough for a screen four times as wide as it is tall. */
export const RANGE = 2.6
/** Rows in the strip: four numbers each (see bakeShape). */
export const ROWS = 3

const fract = (x: number) => x - Math.floor(x)

/** A repeatable random number for a whole number. */
function hash(p: number) {
  p = fract(p * 0.1031)
  p *= p + 33.33
  p *= p + p
  return fract(p)
}

/** Noise along a line, -1..1, with corners: straight runs between random heights, as a torn edge has. */
function jag(x: number) {
  const i = Math.floor(x)
  const a = hash(i)
  return (a + (hash(i + 1) - a) * (x - i)) * 2 - 1
}

/** The same without corners: a slow wander. */
function soft(x: number) {
  const i = Math.floor(x)
  let f = x - i
  f = f * f * (3 - 2 * f)
  const a = hash(i)
  return (a + (hash(i + 1) - a) * f) * 2 - 1
}

function spineRaw(x: number) {
  return (
    0.03 * soft(x * 1.15 + 7.3) +
    0.04 * jag(x * 2.9 + 1.7) +
    0.02 * jag(x * 7.1 + 4.2) +
    0.008 * jag(x * 17.0 + 9.1) +
    0.003 * jag(x * 41.0 + 2.6) +
    0.0012 * jag(x * 97.0 + 5.5) +
    0.0005 * jag(x * 233.0 + 1.3) +
    0.03 * x
  )
}
const SPINE_0 = spineRaw(0)

/**
 * The line the tear follows: a slow wander broken into sharp turns at every
 * scale, rising a little to the right. It passes through the middle of the
 * screen, where the strands gather and where it first gives.
 */
export function spine(x: number) {
  return spineRaw(x) - SPINE_0
}

/** How wide the tear is along its length, about 0.14..1.3: never even, and pinched here and there. */
function lumps(x: number) {
  return Math.max(0.14, 0.6 + 0.4 * soft(x * 2.3 + 11.0) + 0.22 * jag(x * 6.3 + 2.0) + 0.1 * jag(x * 15.0 + 4.0))
}

/** The teeth of a torn edge: long points here and there, small ones everywhere, down to a pixel. */
function fray(x: number, k: number) {
  return (
    0.4 * jag(x * 13.0 + k) +
    0.28 * jag(x * 31.0 + k * 1.7) +
    0.18 * jag(x * 79.0 + k * 2.3) +
    0.1 * jag(x * 190.0 + k * 3.1) +
    0.05 * jag(x * 450.0 + k * 0.7)
  )
}

/**
 * The strip: `n` samples across -RANGE..RANGE, at texel centres, ROWS rows of
 * four floats.
 *
 *   row 0  the spine's height; the width along the tear; how far the upper and
 *          the lower edge stand off the spine, as multiples of the half width
 *   row 1  the width of the turned-up lip above and below, as a multiple of
 *          the half width; the creases standing off the upper and lower lip
 *   row 2  the tone along the upper and lower lip
 */
export function bakeShape(n: number) {
  const data = new Float32Array(n * ROWS * 4)
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * 2 * RANGE
    let o = i * 4
    data[o] = spine(x)
    data[o + 1] = lumps(x)
    data[o + 2] = 1 + 0.28 * jag(x * 4.7 + 3.0) + 0.56 * fray(x, 5.0)
    data[o + 3] = 1 + 0.28 * jag(x * 5.3 + 8.0) + 0.56 * fray(x, 31.0)
    o = (n + i) * 4
    data[o] = 0.07 + 0.3 * Math.max(0, soft(x * 9.0 + 9.0))
    data[o + 1] = 0.07 + 0.3 * Math.max(0, soft(x * 9.0 - 9.0))
    data[o + 2] = Math.pow(0.5 + 0.5 * jag(x * 150.0 + 13.0), 4)
    data[o + 3] = Math.pow(0.5 + 0.5 * jag(x * 150.0 - 13.0), 4)
    o = (2 * n + i) * 4
    data[o] = 0.72 + 0.28 * jag(x * 61.0 + 3.0)
    data[o + 1] = 0.72 + 0.28 * jag(x * 61.0 - 3.0)
  }
  return { data, width: n, height: ROWS }
}

/** A hairline fracture leaving the tear for the dark: where it starts, which way it runs (a unit vector), how far. */
export type Branch = { x: number; y: number; dx: number; dy: number; length: number }

/**
 * The six fractures, for a screen of half-width `ax` (in screen heights):
 * three each side of the middle, alternately above and below the tear, each
 * leaning away from the middle.
 */
export function branches(ax: number): Branch[] {
  return Array.from({ length: 6 }, (_, k) => {
    const x = (hash(k * 3.7 + 1.0) * 0.5 + (k < 3 ? -0.95 : 0.45)) * ax
    const side = k % 2 === 0 ? 1 : -1
    let heading = side * (0.3 + 0.7 * hash(k * 5.3 + 2.0))
    if (x < 0) heading = Math.PI - heading
    return { x, y: spine(x), dx: Math.cos(heading), dy: Math.sin(heading), length: 0.07 + 0.17 * hash(k * 9.1 + 4.0) }
  })
}
