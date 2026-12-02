// Run with `npm test` (Node strips the TypeScript types on import).
import test from 'node:test'
import assert from 'node:assert/strict'
import { step, throwBody, REST_SPEED, KNOCK_SPEED } from '../src/motion/zeroG.ts'

const body = (over = {}) => ({ x: 500, y: 300, vx: 0, vy: 0, angle: 0, spin: 0, r: 20, held: false, ...over })
const world = { width: 1000, height: 600 }
const run = (bodies, seconds, w = world) => {
  let moving = true
  for (let i = 0; i < seconds * 60; i++) moving = step(bodies, w, 1 / 60)
  return moving
}

test('nothing falls: a body left alone stays exactly where it is', () => {
  const b = body()
  const moving = run([b], 5)
  assert.equal(b.x, 500)
  assert.equal(b.y, 300)
  assert.equal(moving, false)
})

test('a thrown body carries on in a straight line, slowing, and never curves downward', () => {
  const b = body({ vx: 300, vy: 0 })
  run([b], 0.5)
  assert.ok(b.x > 600, `travelled to ${b.x}`)
  assert.equal(b.y, 300)
  assert.ok(b.vx > 0 && b.vx < 300, `slowed to ${b.vx}`)
  assert.equal(b.vy, 0)
})

test('a hard throw carries most of the way across a screen, and then the world is still', () => {
  const wide = { width: 4000, height: 600 }
  const b = body({ x: 100, vx: 2000 })
  assert.equal(step([b], wide, 1 / 60), true)
  const moving = run([b], 30, wide)
  assert.equal(moving, false)
  assert.ok(Math.hypot(b.vx, b.vy) === 0)
  assert.ok(b.x - 100 > 1000 && b.x - 100 < 2600, `travelled ${b.x - 100}`)
})

test('a piece that is hit moves off gently, however hard it was hit', () => {
  const a = body({ x: 300, vx: 3000 })
  const b = body({ x: 400 })
  let fastest = 0
  let fastestTurn = 0
  for (let i = 0; i < 30; i++) {
    step([a, b], world, 1 / 60)
    fastest = Math.max(fastest, Math.hypot(b.vx, b.vy))
    fastestTurn = Math.max(fastestTurn, Math.abs(b.spin))
  }
  assert.ok(fastest > 0 && fastest <= KNOCK_SPEED + 1e-6, `struck piece reached ${fastest}`)
  assert.ok(fastestTurn <= 1.5, `and turned at ${fastestTurn}`)
})

test('a piece knocked aside drifts a little way and stops: it does not go on round the screen', () => {
  const a = body({ x: 300, vx: 3000 })
  const b = body({ x: 400 })
  const moving = run([a, b], 6)
  assert.ok(Math.abs(b.x - 400) < 420, `drifted ${b.x - 400}`)
  assert.equal(Math.hypot(b.vx, b.vy), 0)
  assert.equal(moving, false)
})

test('a held piece swept fast through the others only nudges them', () => {
  const hand = body({ x: 300, held: true })
  const other = body({ x: 360 })
  let fastest = 0
  for (let i = 0; i < 20; i++) {
    hand.x += 50
    hand.vx = 3000
    step([hand, other], world, 1 / 60)
    fastest = Math.max(fastest, Math.hypot(other.vx, other.vy))
  }
  assert.ok(fastest <= KNOCK_SPEED + 1e-6, `pushed to ${fastest}`)
})

test('it bounces off the edges of the world and stays inside them', () => {
  const b = body({ x: 950, vx: 900, vy: 500 })
  for (let i = 0; i < 600; i++) {
    step([b], world, 1 / 60)
    assert.ok(b.x >= b.r - 1e-6 && b.x <= world.width - b.r + 1e-6, `x out at ${b.x}`)
    assert.ok(b.y >= b.r - 1e-6 && b.y <= world.height - b.r + 1e-6, `y out at ${b.y}`)
  }
})

test('one body hitting another sets it moving and is slowed itself', () => {
  const a = body({ x: 300, vx: 400 })
  const b = body({ x: 400 })
  run([a, b], 0.5)
  assert.ok(b.vx > 0, 'the struck body should be moving')
  assert.ok(a.vx < 400 * 0.8, 'the striker should have given up speed')
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) >= a.r + b.r - 0.5, 'they should not overlap')
})

test('bodies that start out overlapping are left alone until something moves them', () => {
  const a = body({ x: 500 })
  const b = body({ x: 510 })
  run([a, b], 2)
  assert.equal(a.x, 500)
  assert.equal(b.x, 510)
})

test('a held body goes where the hand puts it and pushes others aside without being pushed', () => {
  const hand = body({ x: 300, held: true })
  const other = body({ x: 400 })
  for (let i = 0; i < 60; i++) {
    hand.x += 3
    hand.vx = 180
    step([hand, other], world, 1 / 60)
    assert.ok(other.x - hand.x >= hand.r + other.r - 0.5, 'never left overlapping the hand')
  }
  assert.equal(hand.x, 480)
  assert.ok(other.x > 400, 'the other should have been pushed along')
})

test('it bounces off the moon, which is a disc at the foot of the world', () => {
  const moon = { x: 500, y: 1500, r: 1000 }
  const b = body({ x: 500, y: 300, vy: 600 })
  let lowest = 0
  for (let i = 0; i < 240; i++) {
    step([b], { ...world, moon }, 1 / 60)
    lowest = Math.max(lowest, b.y)
  }
  assert.ok(lowest <= 500 - b.r + 1, `went into the moon: ${lowest}`)
  assert.ok(b.vy < 0 || b.y < 400, 'should have come back up')
})

test('throwBody: the hand lets go and the body leaves with the hand\'s speed, capped, turning if it was held off centre', () => {
  const b = body({ held: true })
  throwBody(b, 5000, 0, 0, 15)
  assert.equal(b.held, false)
  assert.ok(b.vx > 0 && b.vx <= 3200, `speed ${b.vx}`)
  assert.ok(b.spin !== 0, 'held below its middle and thrown sideways, it should turn')
  const still = body({ held: true })
  throwBody(still, REST_SPEED / 2, 0, 0, 0)
  assert.equal(still.vx, REST_SPEED / 2)
})
