// Run with `npm test` (Node strips the TypeScript types on import).
import test from 'node:test'
import assert from 'node:assert/strict'
import { tearTimeline, PIN, CRACK_END, SUCK_FROM, WHITE_FROM, SECTION_AT, ZOOM_MAX } from '../src/tear/timeline.ts'
import { spine, bakeShape, branches, ROWS, RANGE } from '../src/tear/shape.ts'

const range = (a, b, n = 600) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

test('before the stage pins, space is whole: no crack, no opening, no light on the screen', () => {
  for (const s of [-3, -1, -0.6]) {
    const f = tearTimeline(s)
    assert.equal(f.reach, 0)
    assert.equal(f.open, 0)
    assert.equal(f.flood, 0)
    assert.equal(f.zoom, 1)
  }
  assert.equal(tearTimeline(-3).spark, 0)
})

test('the point where it will give is alight by the time the stage pins', () => {
  assert.equal(tearTimeline(0).spark, 1)
  assert.ok(tearTimeline(-0.2).spark > 0)
})

test('the crack runs out to both edges of the screen, and never draws back on the way down', () => {
  let last = 0
  for (const s of range(-1, PIN)) {
    const r = tearTimeline(s).reach
    assert.ok(r >= last - 1e-12, `reach drew back at ${s}`)
    last = r
  }
  assert.equal(tearTimeline(CRACK_END).reach, 1)
})

test('the crack is right across the screen before the tear has opened far', () => {
  assert.ok(tearTimeline(CRACK_END).open < 0.35)
  assert.equal(tearTimeline(SUCK_FROM).open, 1)
})

test('the way in starts slowly and gathers speed, and the camera never backs off', () => {
  assert.equal(tearTimeline(SUCK_FROM).zoom, 1)
  let last = 1
  for (const s of range(SUCK_FROM, WHITE_FROM)) {
    const z = tearTimeline(s).zoom
    assert.ok(z >= last - 1e-9, `zoom fell at ${s}`)
    last = z
  }
  const quarter = (WHITE_FROM - SUCK_FROM) / 4
  const logs = [0, 1, 2, 3, 4].map((i) => Math.log(tearTimeline(SUCK_FROM + quarter * i).zoom))
  for (let i = 2; i < logs.length; i++) assert.ok(logs[i] - logs[i - 1] > logs[i - 1] - logs[i - 2], 'each quarter should cover more than the last')
  assert.ok(Math.abs(tearTimeline(WHITE_FROM).zoom - ZOOM_MAX) < 1e-6)
})

test('the screen is all white from the end of the way in, and stays white as the stage lets go and after', () => {
  for (const s of [WHITE_FROM, WHITE_FROM + 0.1, PIN, PIN + 0.5, PIN + 3]) assert.equal(tearTimeline(s).flood, 1, `flood at ${s}`)
  let last = 0
  for (const s of range(SUCK_FROM, PIN)) {
    const f = tearTimeline(s).flood
    assert.ok(f >= last - 1e-12)
    last = f
  }
})

test('the white page is in place under the stage before the stage clears to show it', () => {
  // The stage is taken away the moment the screen is all white: by then the page's top must be at the top of the screen
  for (const s of range(SUCK_FROM, SECTION_AT, 400)) assert.ok(tearTimeline(s).flood < 1, `all white at ${s}, before the page is there`)
  assert.ok(SECTION_AT < WHITE_FROM)
  // And the stage is still pinned when it clears, so nothing of it is seen to scroll away
  assert.ok(PIN >= WHITE_FROM)
})

test('no jumps: every channel is continuous in scroll', () => {
  const n = 12000
  let prev = tearTimeline(-1.5)
  for (let i = 1; i <= n; i++) {
    const s = -1.5 + ((PIN + 2) * i) / n
    const cur = tearTimeline(s)
    for (const k of Object.keys(cur)) {
      const a = k === 'zoom' ? Math.log(prev[k]) : prev[k]
      const b = k === 'zoom' ? Math.log(cur[k]) : cur[k]
      assert.ok(Math.abs(b - a) < 0.012, `${k} jumped by ${Math.abs(b - a)} at s=${s}`)
    }
    prev = cur
  }
})

test('shape: the tear passes exactly through the middle of the screen, where it first gives', () => {
  assert.equal(spine(0), 0)
})

test('shape: the baked rows are the functions, sampled across the range, and usable as they stand', () => {
  const n = 512
  const baked = bakeShape(n)
  assert.equal(baked.data.length, n * ROWS * 4)
  for (const i of [0, 37, 255, 256, 511]) {
    // Texel centres
    const x = ((i + 0.5) / n - 0.5) * 2 * RANGE
    assert.ok(Math.abs(baked.data[i * 4] - spine(x)) < 1e-6, `spine at texel ${i}`)
  }
  for (let i = 0; i < n; i++) {
    const lumps = baked.data[i * 4 + 1]
    const up = baked.data[i * 4 + 2]
    const lo = baked.data[i * 4 + 3]
    // The tear never closes along its length by its width alone, and each edge stays on its own side most of the way
    assert.ok(lumps >= 0.14 && lumps < 1.6, `lumps ${lumps}`)
    assert.ok(Number.isFinite(up) && Number.isFinite(lo))
    assert.ok(up + lo > -0.2, 'the two edges should not cross by much anywhere')
    for (let r = 1; r < ROWS; r++) for (let c = 0; c < 4; c++) assert.ok(Number.isFinite(baked.data[(r * n + i) * 4 + c]))
  }
})

test('shape: the fractures leave from the spine, three each side of the middle, inside the screen', () => {
  const ax = 0.8
  const b = branches(ax)
  assert.equal(b.length, 6)
  assert.equal(b.filter((f) => f.x < 0).length, 3)
  for (const f of b) {
    assert.ok(Math.abs(f.x) < ax)
    assert.ok(Math.abs(f.y - spine(f.x)) < 1e-9)
    assert.ok(Math.abs(Math.hypot(f.dx, f.dy) - 1) < 1e-9)
    // Each leans away from the middle
    assert.ok(Math.sign(f.dx) === Math.sign(f.x))
    assert.ok(f.length > 0.05 && f.length < 0.3)
  }
})
