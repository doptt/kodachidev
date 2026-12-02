import { useEffect, useRef, type Ref } from 'react'
import { StarField } from '@/blackhole/StarField'
import { setLight } from '@/motion/light'
import { createTear, type TearRenderer } from './renderer'
import { PIN, SPARK_FROM, ZOOM_MAX, tearTimeline } from './timeline'

/** How long the eased scroll takes to catch up with the page, seconds: enough to take the steps out of a wheel. */
const EASE = 0.09
/** The most canvas pixels drawn: the picture is soft light, and a laptop's built-in graphics has to keep up. */
const MAX_PIXELS = 2.2e6
/** The least of its full size the canvas is drawn at when frames come slowly. */
const QUALITY_FLOOR = 0.7
/** How far the camera rolls on its way in, radians. */
const ROLL = 0.11
/** How far the flash has to have gone before the navigation turns black for it. */
const LIGHT_AT = 0.6

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export type TearStageProps = {
  /** The stretch at the top of the stage over which the page turns to its cream colours (the black hole's driver times it). */
  runIn: Ref<HTMLDivElement>
  /** Called if the scene cannot be drawn at all: the page then lays itself out without it. */
  onFail: () => void
  /** Called once, the first time the screen has gone all white: the page under the stage is about to be seen. */
  onWhite: () => void
}

/**
 * The tear in space.
 *
 * A tall stretch of page whose one screen stays put while it scrolls by. A
 * point in the middle of it lights and gives; a rip runs out to both edges of
 * the screen and opens, pouring tan and gold light. Scrolling on, the camera
 * is drawn into it until its light is the whole screen and has burnt out to
 * white. All that while the white page that follows has been coming up
 * underneath the stage, hidden by it (the stage is in front, and black where
 * the tear is not); when the screen is all white the stage is taken away, and
 * the white is the page's.
 *
 * The picture is one shader on a canvas of its own (shaders.ts), the pacing is
 * timeline.ts, and this is the driver: scroll in, uniforms out. It draws only
 * while the sequence is on screen and not yet white.
 */
export function TearStage({ runIn, onFail, onWhite }: TearStageProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const stars = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const hooks = useRef({ onFail, onWhite })
  hooks.current = { onFail, onWhite }

  useEffect(() => {
    const wrapEl = wrap.current
    const stageEl = stage.current
    const hostEl = host.current
    const starsEl = stars.current
    const sheetEl = sheet.current
    if (!wrapEl || !stageEl || !hostEl || !starsEl || !sheetEl) return

    let canvas: HTMLCanvasElement | null = null
    let renderer: TearRenderer | null = null
    let stopped = false
    let raf = 0
    let last = 0
    let time = 0
    let eased = NaN
    let near = false
    let cleared = true
    let stale = true
    // Where things are, read off the page only when it changes shape
    let pinTop = 0
    let width = 1
    let height = 1
    // The canvas is drawn smaller if frames come slowly
    let quality = 1
    let slow = 0
    let pace = 16.7
    const shown = { stars: '', scale: '', sheet: '', stage: '' }
    let whitened = false

    const build = () => {
      if (renderer || stopped) return
      canvas = document.createElement('canvas')
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
      hostEl.appendChild(canvas)
      renderer = createTear(canvas)
      if (!renderer) {
        canvas.remove()
        canvas = null
        hooks.current.onFail()
        return
      }
      // A lost context (a GPU reset, a window moved to a screen on another graphics card) cannot be drawn on
      // again: this canvas is dropped and a fresh one made the next time the scene is wanted
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        take()
        if (near) window.setTimeout(build, 400)
      })
      stale = true
    }
    const take = () => {
      renderer?.dispose()
      renderer = null
      canvas?.remove()
      canvas = null
      cleared = true
    }

    const measure = () => {
      stale = false
      width = Math.max(1, stageEl.clientWidth)
      height = Math.max(1, stageEl.clientHeight)
      pinTop = wrapEl.getBoundingClientRect().top + window.scrollY
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / (width * height))) * quality
      renderer?.resize(width, height, dpr)
    }

    const set = (key: keyof typeof shown, value: string, apply: (v: string) => void) => {
      if (shown[key] === value) return
      shown[key] = value
      apply(value)
    }

    const frame = (now: number) => {
      raf = 0
      if (stopped || document.hidden) return
      if (stale) measure()
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
      const gap = last ? now - last : 16
      last = now
      time += dt

      const target = (window.scrollY - pinTop) / height
      // The first frame, and any jump (a link, a reload part way down), goes straight there
      eased = Number.isNaN(eased) || Math.abs(target - eased) > 1.5 ? target : eased + (target - eased) * (1 - Math.exp(-dt / EASE))
      const settled = Math.abs(target - eased) < 1e-4
      const f = tearTimeline(eased)
      const rush = Math.log(f.zoom) / Math.log(ZOOM_MAX)

      // The stars rush outward on the way in and are lost in the light
      set('stars', (1 - smoothstep(0, 0.7, f.flood)).toFixed(3), (v) => (starsEl.style.opacity = v))
      set('scale', (1 + 1.7 * rush * rush).toFixed(4), (v) => (starsEl.style.transform = `scale(${v})`))
      // Without a canvas (its context lost and not yet back) a plain white sheet is the whole of the way in
      set('sheet', (renderer ? 0 : smoothstep(0.2, 1, f.flood)).toFixed(3), (v) => (sheetEl.style.opacity = v))
      // All white: the stage is taken away, and the white page under it is what is seen
      set('stage', f.flood >= 1 ? 'hidden' : 'visible', (v) => (stageEl.style.visibility = v))
      if (f.flood >= 1 && !whitened) {
        whitened = true
        hooks.current.onWhite()
      }
      // The navigation turns black while the white is under it: from most of the way into the flash until the
      // stage, still white, has scrolled up past the bar
      setLight('tear', f.flood > LIGHT_AT && eased < PIN + 0.96)

      const before = eased < SPARK_FROM - 0.05
      const over = f.flood >= 1
      if (!renderer || before || over) {
        if (!cleared) {
          renderer?.clear()
          cleared = true
        }
        // Nothing to draw and nothing still easing: stop until the page moves again
        if (settled || !near) {
          last = 0
          return
        }
        raf = requestAnimationFrame(frame)
        return
      }

      if (renderer.failed) {
        take()
        hooks.current.onFail()
        return
      }
      if (renderer.ready) {
        renderer.draw({
          width,
          height,
          time,
          spark: f.spark,
          reach: f.reach,
          open: f.open,
          zoom: f.zoom,
          roll: ROLL * Math.pow(rush, 1.5),
          flood: f.flood,
          lines: smoothstep(0.25, 0.8, rush),
        })
        cleared = false

        // Frames coming slowly for a while (their running average well over a 60th of a second for most of a
        // second): draw fewer pixels. The light is soft; the frame rate is what is felt.
        pace += (Math.min(gap, 100) - pace) * 0.08
        slow = pace > 23 ? slow + 1 : 0
        if (slow > 40 && quality > QUALITY_FLOOR) {
          quality = Math.max(QUALITY_FLOOR, quality * 0.84)
          slow = 0
          stale = true
        }
      }
      raf = requestAnimationFrame(frame)
    }

    const wake = () => {
      if (!raf && !stopped && !document.hidden) raf = requestAnimationFrame(frame)
    }
    const remeasure = () => {
      stale = true
      wake()
    }

    // The canvas and its context exist only while the stage is within a few screens: a page may hold only so
    // many contexts, and the black hole and the moon are further down
    const io = new IntersectionObserver(
      (entries) => {
        near = entries[entries.length - 1].isIntersecting
        if (near) {
          build()
          wake()
        } else take()
      },
      { rootMargin: '250% 0px' },
    )
    io.observe(wrapEl)
    const ro = new ResizeObserver(remeasure)
    ro.observe(stageEl)
    ro.observe(document.body)
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('resize', remeasure)
    document.addEventListener('visibilitychange', wake)
    wake()

    return () => {
      stopped = true
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('scroll', wake)
      window.removeEventListener('resize', remeasure)
      document.removeEventListener('visibilitychange', wake)
      take()
      setLight('tear', false)
    }
  }, [])

  return (
    <div ref={wrap} data-tear aria-hidden="true" className="pointer-events-none relative z-[1]" style={{ height: `${(PIN + 1) * 100}lvh` }}>
      {/* The page turns from its periwinkle to its cream over the top of this stretch, as the crack runs */}
      <div ref={runIn} data-bg-scene="blackhole" className="pointer-events-none absolute inset-x-0 top-0 h-[150lvh]" />
      {/* Black of its own, not the page's showing through: the white page is sliding up behind it */}
      <div ref={stage} data-tear-stage className="sticky top-0 h-lvh overflow-clip bg-black">
        <div ref={stars} className="absolute inset-0 will-change-transform">
          <StarField seed={0x51a7} />
        </div>
        <div ref={host} className="pointer-events-none absolute inset-0" />
        <div ref={sheet} className="pointer-events-none absolute inset-0 bg-white" style={{ opacity: 0 }} />
      </div>
    </div>
  )
}
