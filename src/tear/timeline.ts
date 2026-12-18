/**
 * The pacing of the tear: scroll in, everything the scene needs out. Pure, so
 * it can be tested (tests/tear.test.mjs); no DOM and no imports.
 *
 * The one input is `s`: how many screens the page has scrolled past the point
 * where the stage pins. It is negative while the stage is still coming up the
 * screen, 0 as it pins, and PIN when it lets go. The sequence, in screens:
 *
 *   before 0   the tear is there already as the stage comes up the screen: a glowing line right across it,
 *              open a little (REST). (It used to begin as a point of light from which a dim crack ran out to
 *              the edges; the owner wanted it alight from the start, and no flare in the middle.) Its light
 *              keeps close to it: the dark round it is as black as the space above, so the stage has no edge
 *              to be seen as it comes up (`pour` is 0)
 *   0 .. 1.9   it opens; light pours out. Left alone here it lives by itself
 *   1.9 .. 3.0 the way in: the camera goes for the tear, slowly and then all at once
 *   3.0        the whole screen is white. The white page (sections/Rift.tsx) has been coming up underneath
 *              the stage all this while, hidden by it, and is in place by now: the stage is taken away, and
 *              what was the tear's white is the page's
 */

/** Screens of scroll the stage is pinned for. */
export const PIN = 3.0

/**
 * Where the opening would have started from nothing, were it not held at REST until the stage pins: this far
 * before the pin. It sets how far open the tear is while it waits.
 */
export const OPEN_FROM = -0.58
/** The way in starts; the tear is fully open by here. */
export const SUCK_FROM = 1.9
/** The screen is all white from here. */
export const WHITE_FROM = 3.0
/**
 * The top of the white page reaches the top of the screen here, under the stage: a moment before the screen is
 * all white (the flood ends 0.04 before WHITE_FROM), so that when the stage clears the page fills the screen.
 */
export const SECTION_AT = WHITE_FROM - 0.05
/**
 * The tear's far light (the shafts through the gap, the widest reach of its glow) is out by here, in screens past
 * the pin. Before the pin there is none of it: that light reached the edges of the stage, and as the stage came up
 * the screen its top showed as a line across the black, tan below and black above (the owner saw it).
 */
export const POUR_BY = 0.85
/** How far the camera has closed on the tear by the time the screen is white (1 is the resting view). */
export const ZOOM_MAX = 64

/** How sharply the way in gathers speed: the camera's travel, in log scale, goes as time to this power. */
const RUSH = 2.6

export type TearFrame = {
  /** REST..1: how far the tear has opened. */
  open: number
  /** 0..1: how much of the tear's far light is out. None until the stage has pinned. */
  pour: number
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

/** How far the tear has opened at `s`: held where it is until the stage pins. */
const opening = (s: number) => Math.pow(smoothstep(OPEN_FROM, SUCK_FROM, Math.max(0, s)), 0.8)

/** How far open the tear is before any scrolling opens it: a line of light, not yet a gap to see into. */
export const REST = opening(0)

/** Everything the scene shows at `s` screens past the pin. */
export function tearTimeline(s: number): TearFrame {
  const rush = clamp01((s - SUCK_FROM) / (WHITE_FROM - SUCK_FROM))
  return {
    open: opening(s),
    pour: smoothstep(0, POUR_BY, s),
    zoom: Math.exp(Math.log(ZOOM_MAX) * Math.pow(rush, RUSH)),
    flood: smoothstep(SUCK_FROM + 0.62 * (WHITE_FROM - SUCK_FROM), WHITE_FROM - 0.04, s),
  }
}
