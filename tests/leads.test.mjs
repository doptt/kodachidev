// Run with `npm test` (Node strips the TypeScript types on import).
import test from 'node:test'
import assert from 'node:assert/strict'
import { BLAST, CROWD, GLIDE, LETTERS_GONE, MELT_BY, MOST_LEADS, WORDS_AT, atHome, blastOf, boxAt, driftScale, glideAt, layoutCrowd, lettersShown, meltAt, popsAt, settledBox, stepDrift, stepPop } from '../src/strands/leads.ts'

const range = (a, b, n = 400) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
// The figure's box in the hero on a desktop and on a phone, as the page lays it out (roughly)
const SCREENS = [
  { view: { width: 1440, height: 900 }, rest: { x: 640, y: 60, w: 864, h: 826 } },
  { view: { width: 390, height: 844 }, rest: { x: -58, y: 70, w: 507, h: 484 } },
  { view: { width: 2560, height: 1300 }, rest: { x: 1140, y: 90, w: 1250, h: 1195 } },
]

test('the headline is whole at the top of the page, melts without ever running back, and has melted as far as the still before it bursts', () => {
  assert.equal(meltAt(0), 0)
  let last = 0
  for (const p of range(0, 1)) {
    const m = meltAt(p)
    assert.ok(m >= last - 1e-12, `the melt ran back at ${p}`)
    assert.ok(m <= 1, `melted past its fullest at ${p}`)
    last = m
  }
  assert.ok(MELT_BY >= BLAST.at && BLAST.back < BLAST.at)
  // Whatever has become of the letters, none is to be seen by the time the new words gather
  assert.equal(lettersShown(BLAST.at), 1)
  assert.equal(lettersShown(LETTERS_GONE), 0)
  assert.ok(LETTERS_GONE <= WORDS_AT)
})

// The headline's letters, roughly as the page sets them at 1440 wide: two lines, the middle of each letter and its width
const HEADLINE = [...'Adifferent'].map((_, i) => ({ x: 100 + i * 42, y: 380, w: i === 2 ? 14 : 36 })).concat([...'kindofgravity.'].map((_, i) => ({ x: 96 + i * 36, y: 456, w: i === 1 ? 12 : 34 })))
const MIDDLE = { x: (96 + 100 + 13 * 36) / 2, y: 418 }
const UNIT = 1440
const blasts = HEADLINE.map((m, i) => blastOf(i, m.x - MIDDLE.x, m.y - MIDDLE.y, m.w / 32, UNIT))

test('the burst throws every letter away from the middle of the headline, round the whole circle, the slight ones fastest', () => {
  const ways = new Set()
  HEADLINE.forEach((m, i) => {
    const b = blasts[i]
    const ox = m.x - MIDDLE.x
    const oy = m.y - MIDDLE.y
    // Outward: never back across the middle
    assert.ok(b.vx * ox + b.vy * oy * 2.4 > 0, `letter ${i} is thrown inward`)
    // The top line goes up and the bottom line down
    assert.ok(b.vy * oy > 0, `letter ${i} crosses the other line`)
    const speed = Math.hypot(b.vx, b.vy)
    assert.ok(speed > UNIT * 0.11 && speed < UNIT * 0.5, `letter ${i} at ${speed} px a second`)
    assert.ok(b.delay >= 0 && b.delay < 0.12)
    ways.add(Math.floor(((Math.atan2(b.vy, b.vx) + Math.PI) / (2 * Math.PI)) * 8) % 8)
  })
  assert.equal(ways.size, 8, 'a whole eighth of the circle has no letter going that way')
  // The same push on less: a letter half as wide leaves faster than it would at full width
  const slight = blastOf(3, 40, -30, 0.6, UNIT)
  const wide = blastOf(3, 40, -30, 1.4, UNIT)
  assert.ok(Math.hypot(slight.vx, slight.vy) > Math.hypot(wide.vx, wide.vy) && Math.abs(slight.spin) > Math.abs(wide.spin))
})

test('adrift there is no gravity and nothing in the way: a letter keeps its speed, its line and its spin, whatever the frame rate', () => {
  blasts.forEach((b, i) => {
    const d = atHome()
    const at = []
    for (let n = 0; n < 120; n++) {
      stepDrift(d, b, true, 1 / 60)
      at.push({ x: d.x, y: d.y, turn: d.turn })
    }
    assert.equal(d.state, 2)
    // Equal distances in equal times, in a straight line, turning evenly
    const a = at[40]
    const m = at[70]
    const z = at[100]
    assert.ok(Math.abs(m.x - a.x - (z.x - m.x)) < 1e-6 && Math.abs(m.y - a.y - (z.y - m.y)) < 1e-6, `letter ${i} changes speed`)
    assert.ok(Math.abs(m.turn - a.turn - (z.turn - m.turn)) < 1e-9)
    assert.ok(Math.abs((z.x - a.x) * b.vy - (z.y - a.y) * b.vx) < 1e-3, `letter ${i} leaves its line`)
    assert.ok(Math.abs(Math.hypot(z.x - a.x, z.y - a.y) - Math.hypot(b.vx, b.vy)) < 1e-6)
    // The same place after the same time in long frames as in short
    const slow = atHome()
    for (let n = 0; n < 40; n++) stepDrift(slow, b, true, 1 / 20)
    assert.ok(Math.hypot(slow.x - d.x, slow.y - d.y) < 1e-6)
    assert.ok(driftScale(d) > 0.4 && driftScale(d) < 2.7)
  })
  // Left alone at home, a letter does not move
  const still = atHome()
  stepDrift(still, blasts[0], false, 1)
  assert.deepEqual(still, atHome())
})

test('every letter drifts off the screen in seconds, and called home it comes back exactly to its place, upright', () => {
  HEADLINE.forEach((m, i) => {
    const d = atHome()
    let gone = -1
    for (let n = 0; n < 60 * 10 && gone < 0; n++) {
      stepDrift(d, blasts[i], true, 1 / 60)
      const x = m.x + d.x
      const y = m.y + d.y
      if (x < -60 || x > 1500 || y < -60 || y > 960) gone = n / 60
    }
    assert.ok(gone > 0.15 && gone < 9, `letter ${i} is still on the screen after ${gone} s`)
    for (let n = 0; n < 60 * 4; n++) stepDrift(d, blasts[i], true, 1 / 60)
    for (let n = 0; n < 60 * 3; n++) stepDrift(d, blasts[i], false, 1 / 60)
    assert.deepEqual(d, atHome(), `letter ${i} did not come home`)
  })
})

test('the figure glides from where it stands in the hero to the middle of the screen, smoothly, and ends smaller', () => {
  assert.equal(glideAt(GLIDE[0]), 0)
  assert.equal(glideAt(GLIDE[1]), 1)
  let last = 0
  for (const p of range(0, 1)) {
    const g = glideAt(p)
    assert.ok(g >= last && g - last < 0.03, `the glide jumps at ${p}`)
    last = g
  }
  for (const { view, rest } of SCREENS) {
    const end = settledBox(view, rest)
    const here = boxAt(0, view, rest)
    for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(here[k] - rest[k]) < 1e-6)
    const there = boxAt(1, view, rest)
    for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(there[k] - end[k]) < 1e-6)
    // Its heart is on the screen's centre line
    assert.ok(Math.abs(end.x + end.w * 0.51 - view.width / 2) < 1e-6)
    assert.ok(end.h < rest.h)
    // Its shape is kept all the way
    for (const g of range(0, 1, 20)) {
      const b = boxAt(g, view, rest)
      assert.ok(Math.abs(b.w / b.h - rest.w / rest.h) < 1e-9)
    }
  }
})

test('the crowd stands round the figure and not on it, on both sides, far to near, and pops up nearest first', () => {
  for (const { view, rest } of SCREENS) {
    const settled = settledBox(view, rest)
    const leads = layoutCrowd(view, settled)
    assert.ok(leads.length >= 12 && leads.length <= MOST_LEADS, `${leads.length} leads at ${view.width}`)
    assert.deepEqual(layoutCrowd(view, settled), leads, 'the crowd is not the same crowd twice')
    const left = leads.filter((l) => l.x < 0).length
    assert.ok(left > leads.length * 0.3 && left < leads.length * 0.7, 'the crowd is lopsided')
    assert.ok(leads.some((l) => l.front) && leads.some((l) => !l.front))
    // Drawn far to near
    for (let i = 1; i < leads.length; i++) assert.ok(leads[i].depth >= leads[i - 1].depth)
    // Nobody's head is on the figure's head or its heart
    const u = settled.h
    for (const l of leads) {
      assert.ok(Math.hypot(l.x, l.y) > l.head * 0.5 + u * 0.12, 'a lead stands on the heart')
      assert.ok(Math.hypot(l.x - 0.05 * u, l.y + 0.24 * u) > l.head * 0.5 + u * 0.1, "a lead stands on the figure's head")
    }
    // Each inclines its head toward the figure
    for (const l of leads) assert.ok(l.lean * (l.x < 0.05 * u ? 1 : -1) > 0)
    // The first to pop is close by, the last far off; all are up before the stage lets go, none before the figure is on its way
    const byPop = [...leads].sort((a, b) => popsAt(a) - popsAt(b))
    assert.ok(Math.hypot(byPop[0].x, byPop[0].y) < Math.hypot(byPop.at(-1).x, byPop.at(-1).y))
    assert.ok(popsAt(byPop[0]) >= CROWD[0] && popsAt(byPop.at(-1)) <= CROWD[1])
    assert.ok(CROWD[0] > GLIDE[0] && CROWD[1] < 0.9)
  }
  assert.ok(WORDS_AT >= CROWD[0] && WORDS_AT < CROWD[1], 'the words come while the crowd is gathering')
})

test('a pop is a spring: it goes a little past, comes to rest exactly there, and a long frame does not throw it', () => {
  let x = 0
  let v = 0
  let most = 0
  for (let i = 0; i < 240; i++) {
    ;[x, v] = stepPop(x, v, 1, 1 / 60)
    most = Math.max(most, x)
  }
  assert.equal(x, 1)
  assert.equal(v, 0)
  assert.ok(most > 1.01 && most < 1.25, `overshoot ${most}`)
  const [far] = stepPop(0, 0, 1, 0.5)
  assert.ok(far > 0.8 && far < 1.25, `after a half-second frame ${far}`)
  // And home again the same way
  for (let i = 0; i < 240; i++) [x, v] = stepPop(x, v, 0, 1 / 60)
  assert.equal(x, 0)
})
