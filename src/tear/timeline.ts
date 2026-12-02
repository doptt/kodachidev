/**
 * The pacing of the tear: scroll in, everything the scene needs out. Pure, so
 * it can be tested (tests/tear.test.mjs); no DOM and no imports.
 *
 * The one input is `s`: how many screens the page has scrolled past the point
 * where the stage pins. It is negative while the stage is still coming up the
 * screen, 0 as it pins, and PIN when it lets go. The sequence, in screens:
 *
 *   before 0   a point in the middle of the stage lights
 *   0 .. 0.6   a crack runs out from that point to both edges of the screen
 *   0.2 .. 1.9 the crack opens into the tear; light pours out. Left alone here it lives by itself
 *   1.9 .. 3.0 the way in: the camera goes for the tear, slowly and then all at once
 *   3.0        the whole screen is white. The white page (sections/Rift.tsx) has been coming up underneath
 *              the stage all this while, hidden by it, and is in place by now: the stage is taken away, and
 *              what was the tear's white is the page's
 */

/** Screens of scroll the stage is pinned for. */
export const PIN = 3.0

/** The point starts to glow this far before the pin. */
export const SPARK_FROM = -0.5
/** The crack has reached both edges. */
export const CRACK_END = 0.6
/** The crack starts to open into the tear. */
export const OPEN_FROM = 0.2
/** The way in starts; the tear is fully open by here. */
export const SUCK_FROM = 1.9
/** The screen is all white from here. */
export const WHITE_FROM = 3.0
/**
 * The top of the white page reaches the top of the screen here, under the stage: a moment before the screen is
 * all white (the flood ends 0.04 before WHITE_FROM), so that when the stage clears the page fills the screen.
 */
export const SECTION_AT = WHITE_FROM - 0.05
/** How far the camera has closed on the tear by the time the screen is white (1 is the resting view). */
export const ZOOM_MAX = 64

/** How sharply the way in gathers speed: the camera's travel, in log scale, goes as time to this power. */
const RUSH = 2.6

export type TearFrame = {
  /** 0..1: the glow at the point where it will give, before anything tears. */
  spark: number
  /** 0..1: how far the crack has run from the middle toward the edges (1 is past both). */
  reach: number
  /** 0..1: how far the tear has opened. */
  open: number
  /** The camera's scale on the tear: 1 at rest, ZOOM_MAX as the screen goes white. */
  zoom: number
  /** 0..1: white taking the whole screen. */
  flood: number
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Everything the scene shows at `s` screens past the pin. */
export function tearTimeline(s: number): TearFrame {
  const rush = clamp01((s - SUCK_FROM) / (WHITE_FROM - SUCK_FROM))
  return {
    spark: smoothstep(SPARK_FROM, 0, s),
    // Quick off the mark, slowing as it nears the edges
    reach: 1 - Math.pow(1 - clamp01(s / CRACK_END), 2.2),
    open: Math.pow(smoothstep(OPEN_FROM, SUCK_FROM, s), 0.8),
    zoom: Math.exp(Math.log(ZOOM_MAX) * Math.pow(rush, RUSH)),
    flood: smoothstep(SUCK_FROM + 0.62 * (WHITE_FROM - SUCK_FROM), WHITE_FROM - 0.04, s),
  }
}
