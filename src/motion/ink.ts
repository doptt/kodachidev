/**
 * The pointer's tail of paint.
 *
 * The pointer drags a tail behind it, thick at the pointer and tapering to
 * nothing, which catches up and vanishes when the pointer stops. The tail is
 * a chain of points: the first follows the pointer and each of the others
 * follows the one ahead, so the chain trails a moving pointer in one smooth
 * curve and closes up on a still one.
 *
 * There is one chain for the whole page. Anything that wants to be painted
 * hands over an element (`addInk`), and the tail's outline becomes that
 * element's clip: the element is hidden but inside the tail. So what the paint
 * looks like is up to the element (black on the white page, gold in black
 * space: components/effects/InkSheet.tsx), and a stroke that
 * crosses from one to the next carries straight on in the next one's colour.
 * Nothing runs unless the pointer has lately moved, and an element the tail
 * is nowhere near is left alone.
 *
 * The width of the tail is INK_WIDTH of the element's font size, so every
 * sheet sets the type size of the big headline to match it.
 *
 * (The site once did this by accident: the cursor's circle left such a trail
 * on the live site. The owner liked it, so it is now done on purpose.)
 */

/** The widest part of the tail, as a fraction of the element's type size. */
const INK_WIDTH = 0.21
/** The points along the tail, and how closely each follows the one ahead of it (per frame at 60 a second). */
const INK_NODES = 18
const INK_FOLLOW = 0.37

/** Everything being painted, with the width of its tail (0 until measured). */
const sheets = new Map<HTMLElement, number>()
// The chain, in screen coordinates
const xs = new Float64Array(INK_NODES)
const ys = new Float64Array(INK_NODES)
const target = { x: 0, y: 0 }
let active = false
let raf = 0
let last = 0
let moved = 0

const off = (el: HTMLElement) => {
  if (!el.classList.contains('is-on')) return
  el.classList.remove('is-on')
  el.style.clipPath = ''
}

const hide = () => {
  active = false
  sheets.forEach((_, el) => off(el))
}

const paint = (now: number) => {
  raf = 0
  const dt = Math.min(3, last ? (now - last) / 16.67 : 1)
  last = now
  // The head keeps close to the pointer; every other point eases toward the one ahead of it
  const lead = 1 - Math.pow(1 - 0.6, dt)
  const follow = 1 - Math.pow(1 - INK_FOLLOW, dt)
  xs[0] += (target.x - xs[0]) * lead
  ys[0] += (target.y - ys[0]) * lead
  let length = 0
  let minX = xs[0]
  let maxX = xs[0]
  let minY = ys[0]
  let maxY = ys[0]
  for (let i = 1; i < INK_NODES; i++) {
    xs[i] += (xs[i - 1] - xs[i]) * follow
    ys[i] += (ys[i - 1] - ys[i]) * follow
    length += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1])
    minX = Math.min(minX, xs[i])
    maxX = Math.max(maxX, xs[i])
    minY = Math.min(minY, ys[i])
    maxY = Math.max(maxY, ys[i])
  }
  // The chain has closed up on a pointer that has stopped: nothing is drawn.
  // (A stroke that has only just begun is as short, so the pointer must also have been still a moment.)
  if (length < 1.5) {
    if (now - moved > 140) return hide()
    sheets.forEach((_, el) => el.classList.remove('is-on'))
    raf = requestAnimationFrame(paint)
    return
  }

  // The direction of the tail at each point, from the points either side
  const nxs: number[] = []
  const nys: number[] = []
  let nx = 0
  let ny = 1
  for (let i = 0; i < INK_NODES; i++) {
    const a = Math.max(0, i - 1)
    const b = Math.min(INK_NODES - 1, i + 1)
    const dx = xs[a] - xs[b]
    const dy = ys[a] - ys[b]
    const d = Math.hypot(dx, dy)
    if (d > 0.01) {
      nx = -dy / d
      ny = dx / d
    }
    nxs.push(nx)
    nys.push(ny)
  }
  const heading = Math.atan2(ys[0] - ys[1], xs[0] - xs[1])

  sheets.forEach((measured, el) => {
    let width = measured
    if (!width) {
      width = parseFloat(getComputedStyle(el).fontSize) * INK_WIDTH
      sheets.set(el, width)
    }
    const box = el.getBoundingClientRect()
    // The tail is nowhere over this one
    if (maxX + width < box.left || minX - width > box.right || maxY + width < box.top || minY - width > box.bottom) return off(el)

    const swell = Math.min(1, length / (width * 2.5))
    const left: string[] = []
    const right: string[] = []
    for (let i = 0; i < INK_NODES; i++) {
      const half = (width / 2) * swell * Math.pow(1 - i / (INK_NODES - 1), 0.75)
      const x = xs[i] - box.left
      const y = ys[i] - box.top
      left.push(`${(x + nxs[i] * half).toFixed(1)}px ${(y + nys[i] * half).toFixed(1)}px`)
      right.push(`${(x - nxs[i] * half).toFixed(1)}px ${(y - nys[i] * half).toFixed(1)}px`)
    }
    // A round nose on the head: an arc from its right edge round the front to its left
    const nose: string[] = []
    const r = (width / 2) * swell
    for (let k = 1; k < 8; k++) {
      const angle = heading + Math.PI / 2 - (k / 8) * Math.PI
      nose.push(`${(xs[0] - box.left + Math.cos(angle) * r).toFixed(1)}px ${(ys[0] - box.top + Math.sin(angle) * r).toFixed(1)}px`)
    }
    // Up one side from the tip of the tail to the head, round the nose, and back down the other side
    el.style.clipPath = `polygon(nonzero, ${[...left.slice().reverse(), ...nose, ...right].join(', ')})`
    el.classList.add('is-on')
  })
  raf = requestAnimationFrame(paint)
}

const onMove = (e: PointerEvent) => {
  if (e.pointerType === 'touch') return
  target.x = e.clientX
  target.y = e.clientY
  moved = performance.now()
  if (!active) {
    // A new stroke starts where the pointer is, not where the last one ended
    active = true
    xs.fill(e.clientX)
    ys.fill(e.clientY)
    last = 0
  }
  if (!raf) raf = requestAnimationFrame(paint)
}

/** Type sizes follow the window: measure the widths again. */
const onResize = () => sheets.forEach((_, el) => sheets.set(el, 0))

/**
 * Has the pointer paint on `el`: it is to be hidden by its own CSS except
 * with the class `is-on`, which it carries, with the tail's outline as its
 * clip, while the tail is over it. Returns the way to stop.
 */
export function addInk(el: HTMLElement) {
  if (!sheets.size) {
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('resize', onResize)
  }
  sheets.set(el, 0)
  return () => {
    sheets.delete(el)
    off(el)
    if (sheets.size) return
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('resize', onResize)
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    active = false
  }
}
