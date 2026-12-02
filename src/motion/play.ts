import { step, throwBody, type Body, type World } from './zeroG'

type Piece = {
  el: HTMLElement
  body: Body
  /** Where the page's layout puts its middle, in the layer. The body's own place is this plus however far it has been thrown. */
  homeX: number
  homeY: number
}

/** How much of a piece's box counts as the piece when things knock together: the drawings do not fill their boxes. */
const BODY = 0.42
/** How quickly the hand's speed is followed: larger trusts the last frame more. */
const FOLLOW = 0.4

/**
 * Makes the pieces in `layer` marked `data-play` things a visitor can take
 * hold of and throw: the page's side of motion/zeroG.ts, which is the
 * physics.
 *
 * Each piece stays laid out where the page puts it; what this adds is a
 * transform, how far it has been carried from there and how far it has
 * turned. Nothing runs until a piece is picked up, and it stops again when
 * the last one has come to rest. A mouse or a pen only: under a finger the
 * same gesture is the page being scrolled.
 *
 * `moon` gives the moon's disc in the layer's own pixels, if there is one.
 * Returns a function that stops it and puts everything back.
 */
export function startPlay(layer: HTMLElement, moon?: () => World['moon']) {
  let pieces: Piece[] = []
  let world: World = { width: 1, height: 1 }
  let raf = 0
  let last = 0
  let hand: { piece: Piece; id: number; grabX: number; grabY: number; x: number; y: number; vx: number; vy: number } | null = null

  const measure = () => {
    world = { width: layer.clientWidth, height: layer.clientHeight, moon: moon?.() }
    const before = new Map(pieces.map((p) => [p.el, p]))
    pieces = []
    for (const el of layer.querySelectorAll<HTMLElement>('[data-play]')) {
      // Left out on this size of screen
      if (!el.offsetWidth) continue
      const was = before.get(el)
      const homeX = el.offsetLeft
      const homeY = el.offsetTop
      const body: Body = was?.body ?? { x: homeX, y: homeY, vx: 0, vy: 0, angle: 0, spin: 0, r: 1, held: false }
      // Thrown pieces keep how far they have gone when the page changes shape
      if (was) {
        body.x += homeX - was.homeX
        body.y += homeY - was.homeY
      }
      body.r = BODY * Math.sqrt(el.offsetWidth * el.offsetHeight)
      pieces.push({ el, body, homeX, homeY })
    }
  }

  const draw = () => {
    for (const { el, body, homeX, homeY } of pieces) {
      const dx = body.x - homeX
      const dy = body.y - homeY
      const moved = Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05 || Math.abs(body.angle) > 0.001
      el.style.transform = moved ? `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) translate(-50%, -50%) rotate(${body.angle.toFixed(3)}rad)` : ''
    }
  }

  const frame = (now: number) => {
    raf = 0
    const dt = last ? Math.min(1 / 30, (now - last) / 1000) : 1 / 60
    last = now
    if (hand) {
      // The piece goes where the pointer is, wherever the page has scrolled to meanwhile
      const box = layer.getBoundingClientRect()
      const b = hand.piece.body
      const x = hand.x - box.left - hand.grabX
      const y = hand.y - box.top - hand.grabY
      hand.vx += ((x - b.x) / dt - hand.vx) * FOLLOW
      hand.vy += ((y - b.y) / dt - hand.vy) * FOLLOW
      b.x = x
      b.y = y
      b.vx = hand.vx
      b.vy = hand.vy
    }
    const moving = step(
      pieces.map((p) => p.body),
      world,
      dt,
    )
    draw()
    if (moving) raf = requestAnimationFrame(frame)
    else last = 0
  }
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame)
  }

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || e.button !== 0 || hand) return
    const el = (e.target as Element | null)?.closest<HTMLElement>('[data-play]')
    const piece = el && pieces.find((p) => p.el === el)
    if (!el || !piece) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    const box = layer.getBoundingClientRect()
    const b = piece.body
    b.held = true
    b.spin = 0
    hand = { piece, id: e.pointerId, grabX: e.clientX - box.left - b.x, grabY: e.clientY - box.top - b.y, x: e.clientX, y: e.clientY, vx: 0, vy: 0 }
    el.dataset.held = ''
    wake()
  }
  const onMove = (e: PointerEvent) => {
    if (!hand || e.pointerId !== hand.id) return
    hand.x = e.clientX
    hand.y = e.clientY
  }
  const onUp = (e: PointerEvent) => {
    if (!hand || e.pointerId !== hand.id) return
    const { piece, vx, vy, grabX, grabY } = hand
    hand = null
    delete piece.el.dataset.held
    throwBody(piece.body, vx, vy, grabX, grabY)
    wake()
  }

  layer.addEventListener('pointerdown', onDown)
  layer.addEventListener('pointermove', onMove)
  layer.addEventListener('pointerup', onUp)
  layer.addEventListener('pointercancel', onUp)
  layer.addEventListener('lostpointercapture', onUp)
  const ro = new ResizeObserver(() => {
    measure()
    draw()
  })
  ro.observe(layer)
  measure()

  return () => {
    if (raf) cancelAnimationFrame(raf)
    ro.disconnect()
    layer.removeEventListener('pointerdown', onDown)
    layer.removeEventListener('pointermove', onMove)
    layer.removeEventListener('pointerup', onUp)
    layer.removeEventListener('pointercancel', onUp)
    layer.removeEventListener('lostpointercapture', onUp)
    for (const { el } of pieces) {
      el.style.transform = ''
      delete el.dataset.held
    }
  }
}
