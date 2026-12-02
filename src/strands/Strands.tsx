import { useEffect, useRef, type CSSProperties } from 'react'
import { introPhase, onIntroPhase } from '@/motion/intro'
import { FIGURE_H, FIGURE_W } from './figure'
import { createStrands, type StrandsFrame } from './renderer'

/** Share of a fibre's length that is the orbit round the figure. Must match SO in the shader. */
const SO = 0.34
/** Where in the figure's box its heart is (the glow under the hand), as fractions of the box. */
const HEART = { x: 0.51, y: 0.5 }
/** How long the strands take to draw themselves round the figure when the page opens, in seconds. */
const DRAW_IN = 2.6
/** How quickly the drawn end catches up with the scroll: larger is tighter. */
const FOLLOW = 4.2
/** The drawn end leads the scroll: below the fold at rest, in view while scrolling (fractions of the screen's height). */
const TIP_REST = 1.12
const TIP_MOVING = 0.9

type Layout = {
  figureX: number
  figureY: number
  figureW: number
  figureH: number
  heartX: number
  heartY: number
  size: number
  startY: number
  endX: number
  endY: number
  goldFrom: number
  goldTo: number
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Reads off the page where the strands begin, turn gold and end. Null until the hero is in the page. */
function measure(): Layout | null {
  const figure = document.querySelector<HTMLElement>('[data-strands-figure]')
  if (!figure) return null
  const y0 = window.scrollY
  const f = figure.getBoundingClientRect()
  if (f.width < 1) return null
  const heartX = f.left + f.width * HEART.x
  const heartY = f.top + y0 + f.height * HEART.y
  const startY = heartY + f.height * 0.2

  // The run-in before "about me" is where the colour turns; the headline's first letter is where they end
  const turn = document.querySelector<HTMLElement>('[data-strands-turn]')?.getBoundingClientRect()
  const end = document.querySelector<HTMLElement>('[data-strands-end]')?.getBoundingClientRect()
  const vh = window.innerHeight
  const endY = end ? end.top + y0 + end.height * 0.56 : startY + vh * 4
  const endX = end ? end.left + end.height * 0.1 : window.innerWidth * 0.5
  const goldFrom = turn ? turn.top + y0 + turn.height * 0.08 : endY - vh * 1.4
  const goldTo = turn ? turn.top + y0 + turn.height * 0.62 : endY - vh * 0.5
  return { figureX: f.left, figureY: f.top + y0, figureW: f.width, figureH: f.height, heartX, heartY, size: f.height, startY, endX, endY, goldFrom, goldTo }
}

/**
 * The live strands: threads of light that wind round the hero's figure and
 * leave it downward, where they are cut off along a line the owner drew under
 * the figure (shaders.ts). They used to pour on down the page to "about me";
 * the path is still worked out that far, and only its start is seen.
 *
 * A transparent canvas fixed over the page's background and under its
 * content, so glass panels blur the strands that pass behind them. It draws
 * only while that stretch of the page is on screen. Not rendered under
 * reduced motion; without WebGL2 nothing is drawn and the figure's picture,
 * which has strands of its own, stands alone.
 */
export function Strands() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let renderer = createStrands(canvas)
    // No WebGL2, or a shader that will not link: the picture stands alone. A context that is only lost for now is waited for.
    if (!renderer && !canvas.getContext('webgl2')?.isContextLost()) return

    // The browser takes the WebGL context away when the window moves to a screen driven by another graphics card
    // (a laptop's own panel and a monitor plugged into it), and on a GPU reset. Until it is handed back nothing
    // can be drawn, so the figure's picture comes back in place of the grains.
    const onLost = (e: Event) => {
      e.preventDefault()
      renderer?.dispose()
      renderer = null
      live = false
      document.querySelector<HTMLElement>('[data-strands-figure]')?.removeAttribute('data-live')
    }
    // Rebuilt from scratch when it is given back: everything made on the old context is gone
    const rebuild = () => {
      renderer?.dispose()
      renderer = createStrands(canvas)
      live = false
      if (renderer) {
        size()
        wake()
      }
    }
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', rebuild)

    let layout: Layout | null = null
    let width = 0
    let height = 0
    let raf = 0
    let last = 0
    let time = 0
    let flow = 0
    let head = 0
    let began = -1
    let lastScroll = window.scrollY
    let speed = 0
    let idle = false
    // The pointer, for the figure's grains: where it is on screen, and where it was a frame ago
    const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, seen: false }
    const onPointer = (e: PointerEvent) => {
      if (!pointer.seen) {
        pointer.lastX = e.clientX
        pointer.lastY = e.clientY
      }
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.seen = true
    }
    const onPointerGone = () => {
      pointer.seen = false
    }
    let stale = true

    const size = () => {
      width = window.innerWidth
      height = window.innerHeight
      renderer?.resize(width, height, Math.min(window.devicePixelRatio || 1, 1.75))
      stale = true
    }

    /** True once the figure, and with it everything of the strands that is seen, has scrolled away. */
    const past = () => !!layout && window.scrollY > layout.figureY + layout.figureH * 1.2

    const frame = (now: number) => {
      raf = 0
      if (document.hidden) return
      if (stale) {
        layout = measure()
        stale = false
      }
      if (!layout) {
        raf = requestAnimationFrame(frame)
        return
      }
      if (past()) {
        // Nothing of them is on screen: stop, and start again on the next scroll back up
        if (!idle) renderer?.clear()
        idle = true
        return
      }
      idle = false
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
      last = now
      time += dt

      const scroll = window.scrollY
      const velocity = dt > 0 ? (scroll - lastScroll) / dt / height : 0
      lastScroll = scroll
      speed += (velocity - speed) * Math.min(1, dt * 6)
      // The light in the fibres runs on by itself, and runs with the scroll
      flow += dt * (1 + Math.max(-3, Math.min(6, speed * 3.2)))

      // How far the fibres are drawn: to just under the fold at rest, to the lower part of the screen on the move
      const lead = TIP_REST + (TIP_MOVING - TIP_REST) * smooth(0.05, 0.6, scroll / height)
      const tipY = scroll + height * lead
      const target = Math.min(1, SO + (1 - SO) * Math.max(0, (tipY - layout.startY) / Math.max(1, layout.endY - layout.startY)))
      if (began < 0 && introPhase() !== 'loading') began = time
      if (began < 0) head = 0
      else if (time - began < DRAW_IN && scroll < height * 0.2) {
        // Opening: they draw themselves out from the heart and round the figure
        const k = (time - began) / DRAW_IN
        head = target * (1 - Math.pow(1 - k, 3))
      } else head += (target - head) * (1 - Math.exp(-dt * FOLLOW))

      const leaving = Math.min(1.4, scroll / height)

      // The figure's grains: gathered when the page opens, pushed about by the pointer, faded as the hero leaves
      const figure = renderer?.figure
      let figureAlpha = 0
      if (figure?.ready) {
        if (!live) {
          live = true
          markLive()
        }
        if (began >= 0) figure.gather()
        const scale = FIGURE_W / layout.figureW
        const px = (pointer.x - layout.figureX) * scale
        const py = (pointer.y + scroll - layout.figureY) * (FIGURE_H / layout.figureH)
        figure.step(dt, {
          x: px,
          y: py,
          vx: ((pointer.x - pointer.lastX) / dt) * scale,
          vy: ((pointer.y - pointer.lastY) / dt) * scale,
          active: pointer.seen && scroll < layout.figureY + layout.figureH,
        })
        const arrive = began < 0 ? 0 : Math.min(1, (time - began) / 0.9)
        figureAlpha = arrive * (1 - 0.88 * smooth(0.25, 0.95, scroll / height))
      }
      pointer.lastX = pointer.x
      pointer.lastY = pointer.y
      const f: StrandsFrame = {
        width,
        height,
        scroll,
        time,
        flow,
        figureX: layout.figureX,
        figureY: layout.figureY,
        figureW: layout.figureW,
        figureH: layout.figureH,
        heartX: layout.heartX,
        heartY: layout.heartY,
        size: layout.size,
        startY: layout.startY,
        endX: layout.endX,
        endY: layout.endY,
        goldFrom: layout.goldFrom,
        goldTo: layout.goldTo,
        head,
        spin: leaving * 1.7,
        open: Math.min(1, leaving),
        figureAlpha,
        breath: 1 + 0.058 * (0.5 - 0.5 * Math.cos((time * Math.PI * 2) / 8.6)),
      }
      renderer?.draw(f)
      raf = requestAnimationFrame(frame)
    }

    const wake = () => {
      if (!raf && !document.hidden) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    }
    // Once the grains are drawing, the picture they were read from steps aside (it stays as the fallback)
    let live = false
    const markLive = () => document.querySelector<HTMLElement>('[data-strands-figure]')?.setAttribute('data-live', '')
    const remeasure = () => {
      stale = true
      if (live) markLive()
      wake()
    }

    size()
    const onResize = () => {
      size()
      wake()
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.documentElement.addEventListener('pointerleave', onPointerGone)
    document.addEventListener('visibilitychange', wake)
    // The page changes height as fonts and sections arrive, and the hero is mounted afresh when the preloader lifts
    const ro = new ResizeObserver(remeasure)
    ro.observe(document.body)
    const offIntro = onIntroPhase(() => requestAnimationFrame(remeasure))
    void document.fonts?.ready.then(remeasure)
    wake()

    return () => {
      if (raf) cancelAnimationFrame(raf)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', rebuild)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', wake)
      window.removeEventListener('pointermove', onPointer)
      document.documentElement.removeEventListener('pointerleave', onPointerGone)
      document.querySelector<HTMLElement>('[data-strands-figure]')?.removeAttribute('data-live')
      document.removeEventListener('visibilitychange', wake)
      ro.disconnect()
      offIntro()
      renderer?.dispose()
    }
  }, [])

  return <canvas ref={ref} data-strands style={style} />
}

const style: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  display: 'block',
}
