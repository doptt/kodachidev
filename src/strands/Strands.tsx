import { useEffect, useRef, type CSSProperties } from 'react'
import { introPhase, onIntroPhase } from '@/motion/intro'
import type { CrowdFrame } from './crowd'
import { BOX_H, FIGURE_H, FIGURE_W } from './figure'
import type { HeadlineFrame } from './headline'
import { BLAST, COPY_OUT, HEART, atHome, blastOf, boxAt, driftScale, lettersShown, stepDrift, type Blast, type Drift, glideAt, layoutCrowd, meltAt, popsAt, settledBox, smooth, stepPop, type Box, type Lead, type View } from './leads'
import { createStrands, type StrandsFrame } from './renderer'

/** Share of a fibre's length that is the orbit round the figure. Must match SO in the shader. */
const SO = 0.34
/** How long the strands take to draw themselves round the figure when the page opens, in seconds. */
const DRAW_IN = 2.6
/** How quickly the drawn end catches up with the scroll: larger is tighter. */
const FOLLOW = 4.2
/** The drawn end leads the scroll: below the fold at rest, in view while scrolling (fractions of the screen's height). */
const TIP_REST = 1.12
const TIP_MOVING = 0.9
/** How quickly the figure's glide catches up with the scroll: a wheel turns in notches, and this makes one movement of them. */
const GLIDE_FOLLOW = 5.5
/** Everything on the canvas fades out over this share of the stage's height above its foot, once the crowd is there. */
const FLOOR = 0.15
/** The headline rises into place as the page opens (RevealText); the canvas does not read it off the page until that is over, in seconds. */
const HEADLINE_SETTLED = 1.9

type Layout = {
  /** The stage the hero is played on: the screen, while the hero is pinned. */
  view: View
  /** The figure's box on the stage as the hero opens, and once it has come to the middle (CSS px from the stage's top left). */
  rest: Box
  settled: Box
  /** Where the hero begins on the page, and how much scroll it is pinned for (0 if it is not pinned). */
  top: number
  runway: number
  /** The crowd, far to near, laid out round the settled figure. */
  leads: Lead[]
  /** The stage, and the page's headline on it with its full stop: the canvas takes the headline over while it melts (headline.ts). */
  stage: HTMLElement
  title: HTMLElement | null
  stop: HTMLElement | null
}

/** Reads off the page where the figure stands and how long the hero is held. Null until the hero is in the page. */
function measure(): Layout | null {
  const figure = document.querySelector<HTMLElement>('[data-strands-figure]')
  if (!figure) return null
  const stage = figure.closest<HTMLElement>('[data-hero-stage]') ?? figure.parentElement
  const section = figure.closest<HTMLElement>('section') ?? stage
  if (!stage || !section) return null
  const f = figure.getBoundingClientRect()
  if (f.width < 1) return null
  const s = stage.getBoundingClientRect()
  const whole = section.getBoundingClientRect()
  const view = { width: s.width, height: s.height }
  const rest = { x: f.left - s.left, y: f.top - s.top, w: f.width, h: f.height }
  const settled = settledBox(view, rest)
  const pinned = getComputedStyle(stage).position === 'sticky'
  return {
    view,
    rest,
    settled,
    top: whole.top + window.scrollY,
    runway: pinned ? Math.max(0, whole.height - s.height) : 0,
    leads: pinned ? layoutCrowd(view, settled) : [],
    stage,
    title: pinned ? stage.querySelector<HTMLElement>('#hero-title') : null,
    stop: pinned ? stage.querySelector<HTMLElement>('#hero-title .hero-period') : null,
  }
}

/**
 * The hero's canvas: the figure as grains of light, the strands that wind
 * round it, and the crowd that gathers to it.
 *
 * The page holds still on the hero (sections/Hero.tsx pins it) while the
 * scroll plays one transition, paced in leads.ts: the figure leaves its place
 * on the right, glides to the middle of the screen and grows smaller, and
 * grey figures of its own kind pop up all round it (crowd.ts). This is the
 * driver: every frame it works out from the scroll where the figure's box is,
 * and hands that, the strands' state and the crowd's to the renderer. The
 * strands are placed by the figure's box, so they travel with it.
 *
 * A transparent canvas fixed over the page's background and under its
 * content. It draws only while the hero is on screen. Not rendered under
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
      unread = true
      document.querySelector<HTMLElement>('[data-strands-figure]')?.removeAttribute('data-live')
      document.querySelector<HTMLElement>('#hero-title')?.removeAttribute('data-drawn')
    }
    // Rebuilt from scratch when it is given back: everything made on the old context is gone
    const rebuild = () => {
      renderer?.dispose()
      renderer = createStrands(canvas)
      live = false
      if (renderer) {
        if (layout) renderer.crowd?.set(layout.leads)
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
    // How far through the pinned scroll the figure's glide has caught up to (it follows the scroll a moment behind)
    let glided = -1
    // Each lead's pop: how far up it is, and how fast that is changing
    let pops = new Float32Array(0)
    let popSpeeds = new Float32Array(0)
    // The pointer, for the figure's grains: where it is on screen, and where it was a frame ago
    const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, seen: false }
    // And for the crowd, which shifts a little against it: its place off the middle of the screen, eased
    const drift = { x: 0, y: 0 }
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
    // The headline's letters are read off the page again after anything that may have moved them
    let unread = true
    const tint: [number, number, number] = [0.56, 0.59, 1]
    // The headline's letters once it has burst: what the burst gave each, where each has got to, and the same as the shader takes it
    let marks: readonly { x: number; y: number; w: number }[] = []
    let blasts: Blast[] = []
    let drifts: Drift[] = []
    let flights = new Float32Array(0)
    let burst = false

    const size = () => {
      width = window.innerWidth
      height = window.innerHeight
      renderer?.resize(width, height, Math.min(window.devicePixelRatio || 1, 1.75))
      stale = true
    }

    /** True once the stage (and the figure's waist, which hangs below its box) has scrolled away. */
    const past = () => !!layout && window.scrollY > layout.top + layout.runway + Math.max(layout.view.height, (layout.rest.y + layout.rest.h * (FIGURE_H / BOX_H)) * 1.05)

    const frame = (now: number) => {
      raf = 0
      if (document.hidden) return
      if (stale) {
        layout = measure()
        stale = false
        unread = true
        if (layout) {
          renderer?.crowd?.set(layout.leads)
          if (pops.length !== layout.leads.length) {
            pops = new Float32Array(layout.leads.length)
            popSpeeds = new Float32Array(layout.leads.length)
          }
        }
      }
      if (!layout) {
        raf = requestAnimationFrame(frame)
        return
      }
      if (past()) {
        // Nothing of it is on screen: stop, and start again on the next scroll back up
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

      // The hero is pinned: the stage stays on the screen for `runway` of scroll, then leaves with the page
      const pin = Math.min(layout.runway, Math.max(0, scroll - layout.top))
      const p = layout.runway > 0 ? pin / layout.runway : 0
      const stageTop = layout.top + pin - scroll
      glided = glided < 0 ? p : glided + (p - glided) * (1 - Math.exp(-dt * GLIDE_FOLLOW))
      const g = glideAt(glided)
      const box = g > 0 ? boxAt(g, layout.view, layout.rest) : layout.rest
      // In page px, as the strands' shader has it
      const figureY = stageTop + box.y + scroll
      const heartX = box.x + box.w * HEART.x
      const heartY = figureY + box.h * HEART.y
      const startY = heartY + box.h * 0.2
      const endY = startY + height * 4

      // How far the fibres are drawn: to just under the fold at rest, to the lower part of the screen on the move
      const lead = TIP_REST + (TIP_MOVING - TIP_REST) * smooth(0.05, 0.6, scroll / height)
      const tipY = scroll + height * lead
      const target = Math.min(1, SO + (1 - SO) * Math.max(0, (tipY - startY) / Math.max(1, endY - startY)))
      if (began < 0 && introPhase() !== 'loading') began = time
      if (began < 0) head = 0
      else if (time - began < DRAW_IN && scroll < height * 0.2) {
        // Opening: they draw themselves out from the heart and round the figure
        const k = (time - began) / DRAW_IN
        head = target * (1 - Math.pow(1 - k, 3))
      } else head += (target - head) * (1 - Math.exp(-dt * FOLLOW))

      const turned = scroll / height

      // The figure's grains: gathered when the page opens, pushed about by the pointer
      const figure = renderer?.figure
      let figureAlpha = 0
      if (figure?.ready) {
        if (!live) {
          live = true
          markLive()
        }
        if (began >= 0) figure.gather()
        const scale = FIGURE_W / box.w
        figure.step(dt, {
          x: (pointer.x - box.x) * scale,
          y: (pointer.y - (stageTop + box.y)) * (BOX_H / box.h),
          vx: ((pointer.x - pointer.lastX) / dt) * scale,
          vy: ((pointer.y - pointer.lastY) / dt) * scale,
          active: pointer.seen && stageTop + layout.view.height > 0,
        })
        const arrive = began < 0 ? 0 : Math.min(1, (time - began) / 0.9)
        // Pinned, it stays lit to the end and leaves with its crowd. Not pinned, it gives way as the hero scrolls off.
        figureAlpha = arrive * (layout.runway > 0 ? 1 : 1 - 0.88 * smooth(0.25, 0.95, turned))
      }
      pointer.lastX = pointer.x
      pointer.lastY = pointer.y

      // The crowd: each lead pops up as the scroll passes its moment, and goes home again if the scroll goes back
      let crowd: CrowdFrame | null = null
      if (layout.leads.length) {
        let any = false
        for (let i = 0; i < layout.leads.length; i++) {
          const to = p >= popsAt(layout.leads[i]) ? 1 : 0
          if (pops[i] !== to || popSpeeds[i] !== 0) [pops[i], popSpeeds[i]] = stepPop(pops[i], popSpeeds[i], to, dt)
          if (pops[i] > 0.002) any = true
        }
        const follow = 1 - Math.exp(-dt * 2.4)
        drift.x += ((pointer.seen ? (pointer.x / width) * 2 - 1 : 0) - drift.x) * follow
        drift.y += ((pointer.seen ? (pointer.y / height) * 2 - 1 : 0) - drift.y) * follow
        if (any) {
          crowd = {
            width,
            height,
            time,
            heartX,
            heartY: heartY - scroll,
            zoom: box.h / layout.settled.h,
            pops,
            pulse: 0.5 - 0.5 * Math.cos((time * Math.PI * 2) / 8.6),
            driftX: drift.x,
            driftY: drift.y,
            floorY: stageTop + layout.view.height,
            floorSpan: layout.view.height * FLOOR,
            alpha: 1,
          }
        }
      }

      // The headline: the page's own text until the scroll begins, then drawn here, where it can melt and its letters
      // can leave it. The page's text is hidden for as long as that lasts (and is still what a screen reader reads).
      let headline: HeadlineFrame | null = null
      const drawer = renderer?.headline
      if (layout.title && drawer) {
        const melt = meltAt(p)
        // Read ahead of the scroll, as soon as the headline has risen into place, so the first notch of the wheel has nothing to wait for
        if (unread && began >= 0 && time - began > HEADLINE_SETTLED) unread = !drawer.read(layout.title, layout.stage, Math.min(window.devicePixelRatio || 1, 1.75))
        const ready = drawer.ready && !unread
        if (ready) {
          if (marks !== drawer.letters) {
            // Read afresh: the burst is worked out again from where the letters stand now
            marks = drawer.letters
            let left = Infinity
            let right = -Infinity
            let top = Infinity
            let bottom = -Infinity
            let wide = 0
            for (const m of marks) {
              left = Math.min(left, m.x)
              right = Math.max(right, m.x)
              top = Math.min(top, m.y)
              bottom = Math.max(bottom, m.y)
              wide += m.w / marks.length
            }
            blasts = marks.map((m, i) => blastOf(i, m.x - (left + right) / 2, m.y - (top + bottom) / 2, m.w / wide, Math.max(width, height)))
            if (drifts.length !== marks.length) {
              drifts = marks.map(atHome)
              flights = new Float32Array(marks.length * 5)
            }
          }
          // It bursts as the scroll passes one mark and is called home above another, a little higher, so it does not chatter between the two
          burst = p >= BLAST.at || (burst && p > BLAST.back)
          const shown = lettersShown(glided)
          let away = false
          for (let i = 0; i < drifts.length; i++) {
            const d = drifts[i]
            stepDrift(d, blasts[i], burst, dt)
            if (d.state !== 0) away = true
            flights[i * 5] = d.x
            flights[i * 5 + 1] = d.y
            flights[i * 5 + 2] = d.turn
            flights[i * 5 + 3] = driftScale(d)
            flights[i * 5 + 4] = shown
          }
          const drawn = melt > 0.001 || away
          if (drawn && shown > 0.002) {
            // The full stop is in the middle of a slow change of colour on the page: it keeps the colour of the moment
            const colour = layout.stop && getComputedStyle(layout.stop).color.match(/[\d.]+/g)
            if (colour && colour.length >= 3) for (let i = 0; i < 3; i++) tint[i] = +colour[i] / 255
            headline = { width, height, stageTop, melt, flights, tint }
          }
          layout.title.toggleAttribute('data-drawn', drawn)
        } else {
          // Not read yet (the page has only just opened): the page's text stands as it is until it would have burst
          layout.title.toggleAttribute('data-drawn', p > BLAST.at)
        }
      }

      const f: StrandsFrame = {
        width,
        height,
        scroll,
        time,
        flow,
        figureX: box.x,
        figureY,
        figureW: box.w,
        figureH: box.h,
        heartX,
        heartY,
        size: box.h,
        startY,
        endX: width * 0.5,
        endY,
        goldFrom: endY - height * 1.4,
        goldTo: endY - height * 0.5,
        head,
        spin: Math.min(turned, 4) * 1.7,
        open: Math.min(1, turned),
        figureAlpha,
        breath: 1 + 0.058 * (0.5 - 0.5 * Math.cos((time * Math.PI * 2) / 8.6)),
        // The page's own glow at the heart is off: the owner's reference (the second character, 2026-12-13) has its
        // orb drawn in, and the owner asked for that picture one for one; a glow laid over it washed the hand out.
        // (It was 0.25 + 0.75 * the breath below.)
        heart: 0,
        fine: 1 - 0.3 * g,
        floorY: stageTop + layout.view.height,
        floorSpan: layout.view.height * FLOOR,
        floorOn: g,
        // The picture's edges come on to the screen as soon as the figure sets off
        edges: smooth(0, 0.1, g),
        // The strands of light that ran round the figure are not drawn at all now. The owner had them cut below the
        // waist, then out of the leads, then off the hero too ("remove the tracers on the hero and anything distorting
        // it"): the figure is its own picture and its second body, nothing over it. (To see them again: 1 here.)
        show: 0,
        // Among the leads most of the dust round the figure is cleared away
        dust: 0.9 * smooth(0.25, 1, g),
        // and it is one body there: the second closes into it on the way
        twin: 1 - smooth(0, 0.7, g),
        // Under the hero's words on a phone (.hero-shade, which this stands in for), for as long as the words are there
        veilY: stageTop + layout.view.height * 0.38,
        veilSpan: layout.view.height * 0.62,
        veil: width < 1024 ? 0.8 * (1 - smooth(COPY_OUT[0], COPY_OUT[1], glided)) : 0,
        crowd,
        headline,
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
      document.querySelector<HTMLElement>('#hero-title')?.removeAttribute('data-drawn')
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
