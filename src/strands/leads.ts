/**
 * The hero's second act, worked out as plain numbers (no DOM, so the tests can
 * read it): the page holds still on the hero while the scroll plays one
 * transition.
 *
 *   the headline melts as far as the owner's still of it (stillshot.png);
 *   its letters are blown outward from the middle of it and drift off the
 *   screen, weightless;
 *   the figure glides to the middle of the screen and grows smaller;
 *   grey figures like it pop up all round it, nearest first: the leads, the
 *   people a local business's website brings to its door;
 *   words about that gather above them.
 *
 * `p` everywhere is the share of the pinned scroll that has gone by: 0 at the
 * top of the page, 1 where the stage lets go and scrolls away.
 */

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Where in the figure's box its heart is (the glow under the hand), as fractions of the box. */
export const HEART = { x: 0.51, y: 0.5 }

/** The headline has melted as far as the owner's still by here, and melts no further. */
export const MELT_BY = 0.13
/** How melted that is, where 1 is the melt at its fullest (Melt in sections/Hero.tsx). */
export const MELT_DEPTH = 0.66
/**
 * The headline bursts when the scroll passes `at`, and its letters are called home again when it comes back above
 * `back`. However far they have got, they have faded from sight over `fade`, before the words above the crowd gather.
 */
export const BLAST = { at: 0.125, back: 0.105, fade: [0.4, 0.47] as const }
/** The hero's other words (the line above, the line under, the buttons) fade over this. */
export const COPY_OUT = [0.1, 0.19] as const
/** The figure's way to the middle of the screen. */
export const GLIDE = [0.2, 0.52] as const
/** The leads pop up over this, the nearest to the figure first. */
export const CROWD = [0.45, 0.76] as const
/** The words above the crowd gather once the scroll is past this, and let go again above it. */
export const WORDS_AT = 0.5

/** How melted the headline is at p: as far as the still while it stands, and a little further once its letters are in the air. */
export const meltAt = (p: number) => MELT_DEPTH * smooth(0.004, MELT_BY, p) + 0.16 * smooth(BLAST.at, BLAST.at + 0.2, p)
/** By this p no letter is to be seen, wherever it has got to. */
export const LETTERS_GONE = BLAST.fade[1]
/** How much of the letters is to be seen at p. */
export const lettersShown = (p: number) => 1 - smooth(BLAST.fade[0], BLAST.fade[1], p)
/** How far the figure is on its way to the middle, 0..1, eased at both ends. */
export const glideAt = (p: number) => easeInOut(clamp01((p - GLIDE[0]) / (GLIDE[1] - GLIDE[0])))

export type View = { width: number; height: number }
/** A box on the stage, in CSS px from the stage's top left. */
export type Box = { x: number; y: number; w: number; h: number }

/**
 * The figure's box once it has come to the middle: small enough that the crowd
 * has room on every side of it and the words have room above, with its heart
 * on the screen's centre line, a little below the middle.
 */
export function settledBox(view: View, rest: Box): Box {
  const h = Math.min(view.height * 0.535, view.width * 0.72)
  const w = (h * rest.w) / rest.h
  // An upright screen has more room under the figure than it needs: it stands higher there, nearer the words
  const heart = view.height > view.width * 1.15 ? 0.565 : 0.62
  return { x: view.width * 0.5 - w * HEART.x, y: view.height * heart - h * HEART.y, w, h }
}

/** The figure's box at glide g (0 at rest in the hero, 1 settled): its heart travels on a shallow arc while it shrinks. */
export function boxAt(g: number, view: View, rest: Box): Box {
  const end = settledBox(view, rest)
  // Sizes are blended by their ratio, so the shrinking is even all the way
  const h = rest.h * Math.pow(end.h / rest.h, g)
  const w = (h * rest.w) / rest.h
  const hx = rest.x + rest.w * HEART.x + (end.x + end.w * HEART.x - (rest.x + rest.w * HEART.x)) * g
  const hy = rest.y + rest.h * HEART.y + (end.y + end.h * HEART.y - (rest.y + rest.h * HEART.y)) * g - Math.sin(Math.PI * g) * view.height * 0.035
  return { x: hx - w * HEART.x, y: hy - h * HEART.y, w, h }
}

export type Lead = {
  /** The middle of its head, in px from the settled figure's heart. */
  x: number
  y: number
  /** Its head's height, px. Everything else about it is in proportion. */
  head: number
  /** How out of focus it is, px. */
  blur: number
  /** 0 the farthest row .. 1 the nearest: how much it shifts with the pointer and how deep in shadow it stands. */
  depth: number
  /** Drawn in front of the figure (it stands between the figure and the visitor, its back to us). */
  front: boolean
  /** 0..1: when it pops up, as a share of CROWD. */
  order: number
  /** 0..1: how much of the heart's light reaches it. */
  near: number
  /** How far its head leans, radians, toward the figure. */
  lean: number
  seed: number
}

/** A fixed scatter, so the crowd is the same on every visit. */
function scatter(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The rows the crowd stands in, far to near, in units of the settled figure's
 * height: where the heads are (below the heart is positive), how tall a head
 * is, how far apart they stand and how soft the row is. The figure's own head
 * is 0.257 tall and stands 0.24 above its heart.
 */
const ROWS = [
  { y: -0.55, head: 0.112, gap: 0.235, blur: 2.6, front: false },
  { y: -0.425, head: 0.142, gap: 0.285, blur: 1.7, front: false },
  { y: -0.27, head: 0.18, gap: 0.35, blur: 1.05, front: false },
  { y: -0.08, head: 0.222, gap: 0.43, blur: 0.75, front: false },
  { y: 0.33, head: 0.32, gap: 0.6, blur: 3.2, front: true },
  { y: 0.67, head: 0.48, gap: 0.86, blur: 7, front: true },
] as const

/**
 * The clearing: nobody stands inside this ellipse round the figure (half its
 * width and half its height in units of the figure's height, and where its
 * middle is below the heart). The crowd has come to the figure and stopped
 * short of it, and the figure's own light is seen against the dark.
 */
const CLEARING = { a: 0.56, b: 0.52, y: -0.02 }

/** Never more than this many, however large the screen. */
export const MOST_LEADS = 64

/**
 * Where everyone in the crowd stands, for a screen and the figure settled on
 * it. Rows of heads, loosely staggered, run off both edges of the screen and
 * bend round the figure as a ring of people seen from a little above does
 * (the far rows sink toward the sides, the near rows rise); on a tall screen
 * further rows are added in front until the screen is full. Sorted far to
 * near, which is the order they are drawn in.
 */
export function layoutCrowd(view: View, settled: Box): Lead[] {
  const u = settled.h
  const heartY = settled.y + settled.h * HEART.y
  const random = scatter(0x1ead5)
  const rows: { y: number; head: number; gap: number; blur: number; front: boolean }[] = ROWS.map((r) => ({ ...r }))
  // A tall screen has room under the nearest row: stand larger, softer rows there until its foot is reached
  for (let last = rows[rows.length - 1]; heartY + (last.y - last.head * 0.4) * u < view.height && rows.length < 9; last = rows[rows.length - 1]) {
    rows.push({ y: last.y + last.head * 1.05, head: last.head * 1.4, gap: last.gap * 1.4, blur: last.blur + 4, front: true })
  }
  // On a narrow screen the clearing is narrower: there has to be somebody on the screen at the figure's side
  const clearA = Math.min(CLEARING.a * u, view.width * 0.31)
  const clearB = CLEARING.b * u
  // Those in front keep clear of the figure's foot too, by less on a narrow screen
  const clearFront = Math.min(clearA, view.width * 0.2)
  const leads: Lead[] = []
  const reach = Math.hypot(view.width * 0.5, view.height * 0.5)
  rows.forEach((row, r) => {
    const gap = row.gap * u
    // The figure's body is a little right of its heart; rows are staggered about that
    const mid = 0.05 * u
    const first = (r % 2 ? 0.5 : 0) + (random() - 0.5) * 0.4
    const half = Math.ceil((view.width * 0.5 + row.head * u) / gap) + 1
    // How far the row has sunk (or, in front, risen) by the screen's edge
    const bow = (0.12 - row.y) * 0.3 * u
    for (let k = -half; k <= half; k++) {
      const jx = (random() - 0.5) * 0.46
      const jy = (random() - 0.5) * 0.5
      const size = 0.86 + random() * 0.28
      const seed = random()
      const tilt = random()
      const head = row.head * u * size
      const x = mid + (k + first + jx) * gap
      const side = Math.min(1.2, Math.abs(x) / (view.width * 0.5))
      const y = row.y * u + jy * head + bow * side * side
      // Off the screen altogether, or in the clearing
      if (Math.abs(x) - head > view.width * 0.5) continue
      if (heartY + y - head > view.height) continue
      const out = Math.abs(x - mid) - head * 0.4
      const cx = out / clearA
      const cy = (y - CLEARING.y * u) / clearB
      // The nearest rows stand lower than the clearing reaches; they leave the figure's foot open all the same
      if (row.front ? out < clearFront : cx * cx + cy * cy < 1) continue
      const far = Math.hypot(x - mid, y * 1.1)
      leads.push({
        x,
        y,
        head,
        blur: row.blur * (0.85 + seed * 0.4) * Math.max(0.6, Math.min(1.25, u / 480)),
        depth: r / (rows.length - 1),
        front: row.front,
        order: clamp01(far / reach + (seed - 0.5) * 0.14),
        near: Math.exp(-((far / (1.08 * u)) ** 2)),
        // Its head is inclined toward the figure, chin first, the more the closer it stands
        lean: (x < mid ? 1 : -1) * (0.1 + 0.34 * tilt) * (0.55 + 0.45 * Math.exp(-far / (1.2 * u))),
        seed,
      })
    }
  })
  if (leads.length > MOST_LEADS) {
    // Too many (a very wide screen): the ones farthest out go first
    leads.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
    leads.length = MOST_LEADS
  }
  // The order they pop in runs evenly from the first to the last, whatever the screen's shape
  const byOrder = [...leads].sort((a, b) => a.order - b.order)
  byOrder.forEach((lead, i) => (lead.order = byOrder.length > 1 ? i / (byOrder.length - 1) : 0))
  return leads.sort((a, b) => a.depth - b.depth)
}

/** The p at which a lead pops up. */
export const popsAt = (lead: Lead) => CROWD[0] + (CROWD[1] - CROWD[0]) * Math.pow(lead.order, 0.85)

/**
 * A lead's pop: a spring from 0 (not there) to 1 (there), a little past and
 * back. Stepped in time, not by the scroll, so a pop is the same pop however
 * the page was scrolled; scrolling back up sends it home the same way.
 */
export function stepPop(value: number, velocity: number, target: number, dt: number): [number, number] {
  const STIFF = 150
  const DAMP = 15
  // Small fixed steps: a long frame must not throw the spring
  let v = velocity
  let x = value
  for (let left = dt; left > 0; left -= 0.008) {
    const h = Math.min(0.008, left)
    v += ((target - x) * STIFF - v * DAMP) * h
    x += v * h
  }
  if (Math.abs(target - x) < 0.0005 && Math.abs(v) < 0.005) return [target, 0]
  return [x, v]
}

/**
 * What the burst gives one letter: a speed and a direction, a spin, a drift toward the visitor or away, and the
 * moment the burst reaches it. After that nothing acts on it.
 */
export type Blast = { vx: number; vy: number; spin: number; vz: number; delay: number; far: number }

/**
 * The burst as it reaches the i-th letter, which stands (ox, oy) px from the middle of the headline. It is thrown
 * straight away from that middle. The headline is far wider than it is tall, so heights count for more than widths
 * in the direction, and the letters fan out round the whole circle and not only to the left and right. `heft` is the
 * letter's width over the average: the same push sends a slight letter off faster, and turning faster, than a wide
 * one. `unit` is the screen's longer side, px: speeds are in shares of it a second.
 */
export function blastOf(i: number, ox: number, oy: number, heft: number, unit: number): Blast {
  const h = (n: number) => {
    const x = Math.sin((i + 1) * 127.1 + n * 311.7) * 43758.5453
    return x - Math.floor(x)
  }
  const mass = Math.min(1.5, Math.max(0.6, heft))
  const angle = Math.atan2(oy * 2.4, ox) + (h(1) - 0.5) * 0.5
  const speed = (unit * (0.16 + 0.21 * h(2))) / Math.sqrt(mass)
  return {
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    spin: ((h(3) < 0.5 ? -1 : 1) * (0.35 + 1.5 * h(4))) / mass,
    vz: (h(5) - 0.56) * 0.3,
    // The burst spreads from the middle: the letters there go first, by a few hundredths of a second
    delay: Math.hypot(ox, oy) / (unit * 3.2),
    far: unit * 2.5,
  }
}

/**
 * Where a letter is: off its place by (x, y) px, turned by `turn`, nearer the visitor (z above 0) or further, and
 * how fast each of those is changing. `state`: 0 at home, 1 the burst has not reached it yet, 2 adrift, 3 called home.
 */
export type Drift = { x: number; y: number; turn: number; z: number; vx: number; vy: number; spin: number; vz: number; age: number; state: 0 | 1 | 2 | 3 }
export const atHome = (): Drift => ({ x: 0, y: 0, turn: 0, z: 0, vx: 0, vy: 0, spin: 0, vz: 0, age: 0, state: 0 })
/** How large a letter is drawn for how near it has come. */
export const driftScale = (d: Drift) => 1 / (1 - d.z)

/**
 * Moves one letter on by dt seconds. `out`: the headline has burst. Adrift there is no gravity on it and nothing in
 * its way: it keeps the speed and the spin the burst gave it, in a straight line, for as long as it is out (stepped
 * in time, not by the scroll: a letter does not hang in the air because the page has stopped). Called home, a spring
 * brings it back to its place and its turn to upright.
 */
export function stepDrift(d: Drift, b: Blast, out: boolean, dt: number) {
  if (out) {
    if (d.state === 0 || d.state === 3) {
      d.state = 1
      d.age = 0
    }
    let step = dt
    if (d.state === 1) {
      d.age += dt
      if (d.age < b.delay) return
      d.state = 2
      d.vx = b.vx
      d.vy = b.vy
      d.spin = b.spin
      d.vz = b.vz
      step = d.age - b.delay
    }
    // Far enough: there is no need to follow it to the ends of the earth
    if (Math.abs(d.x) > b.far || Math.abs(d.y) > b.far) return
    d.x += d.vx * step
    d.y += d.vy * step
    d.turn += d.spin * step
    d.z = Math.min(0.62, Math.max(-1.2, d.z + d.vz * step))
    return
  }
  if (d.state === 0) return
  if (d.state !== 3) {
    d.state = 3
    // The short way round to upright
    d.turn = Math.atan2(Math.sin(d.turn), Math.cos(d.turn))
  }
  const STIFF = 64
  const DAMP = 16
  for (let left = dt; left > 0; left -= 0.008) {
    const h = Math.min(0.008, left)
    d.vx += (-d.x * STIFF - d.vx * DAMP) * h
    d.vy += (-d.y * STIFF - d.vy * DAMP) * h
    d.spin += (-d.turn * STIFF - d.spin * DAMP) * h
    d.vz += (-d.z * STIFF - d.vz * DAMP) * h
    d.x += d.vx * h
    d.y += d.vy * h
    d.turn += d.spin * h
    d.z += d.vz * h
  }
  if (Math.hypot(d.x, d.y) < 0.3 && Math.hypot(d.vx, d.vy) < 4 && Math.abs(d.turn) < 0.004 && Math.abs(d.z) < 0.004) Object.assign(d, atHome())
}
