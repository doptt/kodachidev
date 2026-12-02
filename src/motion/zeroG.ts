/**
 * Things adrift with no gravity: what the doodles on the white page do once
 * a visitor has taken one and thrown it (sections/Rift.tsx).
 *
 * Each is a disc with a place, a speed, a turn and a rate of turning. Nothing
 * pulls on it. Left alone it stays where it is; thrown, it goes in a straight
 * line, slowing a little all the while (as if through thin air, so that a
 * throw ends rather than going on for ever), bounces off the edges of its
 * world and off the moon at the foot of it, and knocks into the others. What
 * it hits is only nudged: however hard the blow, a struck piece moves off
 * slowly, turns a little, and soon stops (the owner, of a livelier first
 * version: "they're going crazy whenever hit"). One that is held goes where
 * the hand puts it and shoulders the rest gently aside.
 *
 * Pure: no DOM, no imports (tests/zerog.test.mjs). Lengths are pixels, time
 * is seconds, angles are radians.
 */

export type Body = {
  /** Its middle. */
  x: number
  y: number
  vx: number
  vy: number
  /** How far it has turned, and how fast it is turning. */
  angle: number
  spin: number
  /** Its size, as the radius of a disc. */
  r: number
  /** True while the pointer has hold of it. */
  held: boolean
}

export type World = {
  width: number
  height: number
  /** The moon: a disc, most of it below the foot of the world. */
  moon?: { x: number; y: number; r: number }
}

/** How quickly a drifting body loses its speed and its turning: the share lost each second, as a rate. */
export const DRAG = 1.1
export const SPIN_DRAG = 1.8
/** Slower than this (pixels a second) a body is at rest, and stops altogether. */
export const REST_SPEED = 5
/** The fastest a body may be thrown. */
export const MAX_SPEED = 3200
/** The fastest a body can be sent off by being hit, or pushed by one that is held: a nudge, whatever hit it. */
export const KNOCK_SPEED = 300
/** How much of its speed a body keeps on bouncing off an edge, and how springy a knock between two is. */
const WALL = 0.6
const KNOCK = 0.2
const REST_SPIN = 0.03
/** The fastest a thrown body turns, and the fastest one that is hit does. */
const MAX_SPIN = 6
const KNOCK_SPIN = 1.2

const awake = (b: Body) => b.held || b.vx !== 0 || b.vy !== 0 || b.spin !== 0

/**
 * Moves the world on by `dt`. Returns true while anything in it is held or
 * still moving: when it returns false there is nothing left to draw, and the
 * caller can stop until something is picked up again.
 */
export function step(bodies: Body[], world: World, dt: number): boolean {
  const slow = Math.exp(-DRAG * dt)
  const unwind = Math.exp(-SPIN_DRAG * dt)

  for (const b of bodies) {
    if (b.held) continue
    if (Math.hypot(b.vx, b.vy) < REST_SPEED) {
      b.vx = 0
      b.vy = 0
      if (Math.abs(b.spin) < REST_SPIN) b.spin = 0
    }
    if (!awake(b)) continue
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.vx *= slow
    b.vy *= slow
    b.angle += b.spin * dt
    b.spin *= unwind
  }

  // Each other. Two that are both at rest are left as they lie, touching or not: the drawing they came from
  // overlaps here and there, and nothing should stir until a visitor stirs it.
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]
      if (!awake(a) && !awake(b)) continue
      if (a.held && b.held) continue
      let nx = b.x - a.x
      let ny = b.y - a.y
      const reach = a.r + b.r
      const d2 = nx * nx + ny * ny
      if (d2 >= reach * reach) continue
      const d = Math.sqrt(d2)
      if (d > 1e-6) {
        nx /= d
        ny /= d
      } else {
        nx = 1
        ny = 0
      }
      // A held body is as good as immovable; otherwise the larger gives way less
      const wa = a.held ? 0 : 1 / (a.r * a.r)
      const wb = b.held ? 0 : 1 / (b.r * b.r)
      const overlap = reach - d
      a.x -= nx * overlap * (wa / (wa + wb))
      a.y -= ny * overlap * (wa / (wa + wb))
      b.x += nx * overlap * (wb / (wa + wb))
      b.y += ny * overlap * (wb / (wa + wb))
      const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
      if (closing >= 0) continue
      const push = (-(1 + KNOCK) * closing) / (wa + wb)
      // A glancing blow sets them turning, a little
      const glance = ((a.vx - b.vx) * -ny + (a.vy - b.vy) * nx) * 0.001
      for (const [body, w, sign] of [
        [a, wa, -1],
        [b, wb, 1],
      ] as const) {
        if (body.held) continue
        const was = Math.hypot(body.vx, body.vy)
        body.vx += sign * nx * push * w
        body.vy += sign * ny * push * w
        // Whichever was sped up by the blow leaves no faster than a nudge
        const now = Math.hypot(body.vx, body.vy)
        const most = Math.max(was, KNOCK_SPEED)
        if (now > most) {
          body.vx *= most / now
          body.vy *= most / now
        }
        if (now > was) body.spin = Math.max(-KNOCK_SPIN, Math.min(KNOCK_SPIN, body.spin + sign * glance))
      }
    }
  }

  let moving = false
  for (const b of bodies) {
    if (b.held) {
      moving = true
      continue
    }
    if (!awake(b)) continue
    // The edges of the world
    if (b.x < b.r) {
      b.x = b.r
      b.vx = Math.abs(b.vx) * WALL
    } else if (b.x > world.width - b.r) {
      b.x = world.width - b.r
      b.vx = -Math.abs(b.vx) * WALL
    }
    if (b.y < b.r) {
      b.y = b.r
      b.vy = Math.abs(b.vy) * WALL
    } else if (b.y > world.height - b.r) {
      b.y = world.height - b.r
      b.vy = -Math.abs(b.vy) * WALL
    }
    // The moon
    const m = world.moon
    if (m) {
      const nx = b.x - m.x
      const ny = b.y - m.y
      const d = Math.hypot(nx, ny)
      if (d < m.r + b.r && d > 1e-6) {
        const ux = nx / d
        const uy = ny / d
        b.x = m.x + ux * (m.r + b.r)
        b.y = m.y + uy * (m.r + b.r)
        const into = b.vx * ux + b.vy * uy
        if (into < 0) {
          b.vx -= (1 + WALL) * into * ux
          b.vy -= (1 + WALL) * into * uy
        }
      }
    }
    moving = true
  }
  return moving
}

/**
 * The hand lets go. The body leaves with the hand's speed (no faster than
 * MAX_SPEED), and if it was held away from its middle (`grabX`, `grabY`: where
 * the hand was, from the body's middle) the throw sets it turning.
 */
export function throwBody(b: Body, vx: number, vy: number, grabX: number, grabY: number) {
  b.held = false
  const speed = Math.hypot(vx, vy)
  const k = speed > MAX_SPEED ? MAX_SPEED / speed : 1
  b.vx = vx * k
  b.vy = vy * k
  const turn = ((grabX * b.vy - grabY * b.vx) / (b.r * b.r)) * 0.6
  b.spin = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, turn))
}
