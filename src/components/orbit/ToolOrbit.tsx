import { useCallback, useEffect, useRef, useState } from 'react'
import { ABOUT, type StackCategory } from '@/content/about'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { damp, easeOut } from '@/motion/tokens'
import { cn } from '@/lib/cn'
import { GLYPHS, type Glyph } from './glyphs'

const TOOLS = ABOUT.stack
const COUNT = TOOLS.length
const TAU = Math.PI * 2
const CATEGORIES: StackCategory[] = ['Framework', 'Language', 'Styling', 'Markup', 'Tooling']

/*
 * Angles on the ring run clockwise on screen from its right-hand end: 90° is
 * the near side (the bottom of the ring as drawn), -90° the far side.
 */
/** Where the light sits: just round the near side of the right-hand end. */
const GLINT = 0.24
/** Where a tool joins the near side, far off to the left. */
const ENTER = 2.62
/** The stretch the tools ride, from where they join to the light. */
const SPAN = ENTER - GLINT
/** How far the ring is turned toward the viewer's right: its nearest point is this far before the bottom. */
const LEAN = 0.35
/** Idle turn, radians a second: a tool takes most of a minute to cross. */
const DRIFT = 0.045
/** Radians the wheel turns for each pixel the page scrolls: it is geared to the page. */
const GEAR = 0.001
/** How far back the wheel starts when it first comes into view, and how long it takes to wind into place. */
const WIND = 0.9
const WIND_TIME = 2.2

const wrap = (a: number, period = TAU) => {
  const r = (((a + period / 2) % period) + period) % period
  return r - period / 2
}
const mod = (a: number, period: number) => ((a % period) + period) % period
const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/**
 * The ring as it is drawn in a box of a given size. It is larger than the
 * screen and hangs off the left of it, as in the owner's reference: what is
 * seen is its near side sweeping across and up to the light at the right-hand
 * end, and the start of its far side curling back from there.
 *
 * On a wide screen the ten tools share the near side between them. On a narrow
 * one they are further apart than that, so only some are on it at a time and
 * the rest wait their turn out of sight: that keeps them a readable size.
 */
function geometry(w: number, h: number) {
  const wide = w >= 768
  const rx = wide ? Math.min(1100, Math.max(w * 0.6, 560)) : w * 0.74
  const tilt = wide ? -0.14 : -0.175
  const icon = wide ? (w >= 1100 ? 44 : 38) : 36
  const pitch = wide ? SPAN / COUNT : 0.36
  return {
    w,
    h,
    // The right-hand end stands a little in from the edge of the screen
    cx: w - (wide ? Math.max(88, w * 0.07) : w * 0.07) - rx * Math.cos(tilt),
    cy: h * (wide ? 0.46 : 0.43),
    rx,
    ry: rx * (wide ? 0.2 : 0.3),
    cos: Math.cos(tilt),
    sin: Math.sin(tilt),
    icon,
    /** How far above the ring a tool floats, at full size. */
    lift: icon * 0.5 + 16,
    /** The angle from one tool to the next, and the whole round they make. */
    pitch,
    loop: pitch * COUNT,
    /** The angle a chosen group is brought to: the middle of the near side that is in view. */
    focus: wide ? 1.4 : 1.12,
    /** A tool's name comes up between these two heights on the near side (the sine of its angle). */
    nameFrom: wide ? 0.42 : 0.72,
    nameTo: wide ? 0.68 : 0.9,
  }
}
type Geometry = ReturnType<typeof geometry>

function point(g: Geometry, angle: number, rx = g.rx, ry = g.ry) {
  const px = rx * Math.cos(angle)
  const py = ry * Math.sin(angle)
  return { x: g.cx + px * g.cos - py * g.sin, y: g.cy + px * g.sin + py * g.cos }
}

/** The disk's two colours (styles/index.css: --color-bh-accent, --color-bh-highlight), as numbers to mix. */
const TAN = [188, 166, 142]
const CREAM = [255, 240, 204]

/**
 * One ring of light, drawn as short strokes so that its weight and brightness
 * can change along it: nothing at all on the far side, a hairline on the near,
 * and burning where the light sits. Three passes, each wider and fainter than
 * the last, make its glow. Drawn additively with square ends, so the strokes
 * meet without a seam.
 */
function ring(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  o: { rx: number; ry: number; dx?: number; dy?: number; turn?: number; light: number; reach: number; gain: number; weight: number },
) {
  const N = 360
  const cos = Math.cos(o.turn ?? 0)
  const sin = Math.sin(o.turn ?? 0)
  const at = (angle: number) => {
    const p = point(g, angle, o.rx, o.ry)
    // A companion ring is turned a little about the middle of the main one
    const x = p.x - g.cx
    const y = p.y - g.cy
    return { x: g.cx + x * cos - y * sin + (o.dx ?? 0), y: g.cy + x * sin + y * cos + (o.dy ?? 0) }
  }
  for (const [spread, fade] of [
    [1, 1],
    [3.6, 0.17],
    [9, 0.05],
  ]) {
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * TAU
      const a1 = ((i + 1) / N) * TAU
      const mid = (a0 + a1) / 2
      const near = Math.exp(-Math.pow(Math.abs(wrap(mid - o.light)) / o.reach, 1.15))
      const front = 0.5 + 0.5 * Math.sin(mid)
      const alpha = o.gain * fade * (0.012 + 0.2 * front * front + 0.79 * near)
      if (alpha < 0.004) continue
      const from = at(a0)
      const to = at(a1)
      if (Math.max(from.x, to.x) < -40 || Math.min(from.x, to.x) > g.w + 40) continue
      const k = Math.pow(near, 0.7)
      ctx.strokeStyle = `rgba(${Math.round(TAN[0] + (CREAM[0] - TAN[0]) * k)}, ${Math.round(TAN[1] + (CREAM[1] - TAN[1]) * k)}, ${Math.round(TAN[2] + (CREAM[2] - TAN[2]) * k)}, ${alpha.toFixed(4)})`
      ctx.lineWidth = o.weight * spread * (0.7 + 0.5 * front + 1.9 * near)
      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.stroke()
    }
  }
}

function paint(ctx: CanvasRenderingContext2D, g: Geometry, dpr: number) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, g.w, g.h)
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'butt'
  // A companion, barely there: a wider ring swung up to the right
  ring(ctx, g, { rx: g.rx * 1.14, ry: g.ry * 1.7, turn: -0.1, dx: g.rx * 0.03, light: -0.3, reach: 0.6, gain: 0.34, weight: 0.7 })
  // The one the tools ride
  ring(ctx, g, { rx: g.rx, ry: g.ry, light: GLINT, reach: 0.85, gain: 1, weight: 1 })
}

/** The wheel's own state: it outlives a re-render and a change of the reduced-motion setting. */
type Wheel = {
  /** How far round it has turned, in radians toward the light, and how fast it is turning. */
  turn: number
  vel: number
  /** Where it is being brought to, while a chosen group glides to the front. */
  target: number
  gliding: boolean
  dragging: boolean
  /** The group that is picked out, and the tool under the pointer. */
  active: StackCategory | null
  hover: number
  /** 0..1 through the wind-in, the first time it is seen. */
  intro: number
  seen: boolean
  started: boolean
}

function Mark({ glyph, className }: { glyph: Glyph; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      {glyph.frame && <path d={glyph.frame} className="orbit-frame" />}
      <path d={glyph.d} />
    </svg>
  )
}

const pill =
  'inline-flex min-h-11 items-center rounded-pill px-4 font-mono text-[0.72rem] tracking-[0.04em] transition-[color,background-color,box-shadow] duration-(--duration-base) ease-(--ease-glass) focus-ring sm:min-h-9 sm:px-3.5'
const pillOff = 'text-ink-muted shadow-[inset_0_0_0_1px_rgb(188_166_142/0.28)] hover:text-ink hover:shadow-[inset_0_0_0_1px_rgb(255_237_193/0.6)]'
const pillEcho = 'text-ink shadow-[inset_0_0_0_1px_rgb(255_237_193/0.6)]'
const pillOn = 'bg-bh-highlight text-black shadow-[0_0_22px_-6px_rgb(255_237_193/0.7)]'

/**
 * The tools, riding a ring of light: a wheel seen nearly edge-on, after the
 * owner's reference (orbitref.gif), in the black hole's cream and tan. They
 * come in from the left along its near side, each with its name hanging under
 * the ring, and are taken in by the light at its right-hand end; then they
 * come round again.
 *
 * It turns slowly by itself, is geared to the page (scrolling turns it), can
 * be dragged either way, and stops under the pointer so a name can be read.
 * The buttons under it pick out one kind of tool and bring it to the front.
 *
 * The ring is painted once on a canvas; the tools are real list items, moved
 * by transform and opacity alone. It only runs while it is on screen. Under
 * reduced motion it neither drifts nor follows the page, and a chosen group
 * is simply there.
 */
export function ToolOrbit({ className }: { className?: string }) {
  const reduced = usePrefersReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glintRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLLIElement | null)[]>([])
  const wheel = useRef<Wheel>({ turn: 0, vel: 0, target: 0, gliding: false, dragging: false, active: null, hover: -1, intro: 0, seen: false, started: false })
  const geo = useRef<Geometry | null>(null)

  const [active, setActive] = useState<StackCategory | null>(null)
  /** The kind of the tool under the pointer: its button answers. */
  const [echo, setEcho] = useState<StackCategory | null>(null)
  const [seen, setSeen] = useState(false)

  const choose = useCallback((category: StackCategory | null) => {
    const w = wheel.current
    const g = geo.current
    w.active = category
    setActive(category)
    if (!category || !g) return
    // Bring the middle of the group to the front, the short way round
    const members = TOOLS.map((t, i) => (t.category === category ? i : -1)).filter((i) => i >= 0)
    const middle = members.reduce((sum, i) => sum + i, 0) / members.length
    w.target = w.turn + wrap(ENTER - g.focus - middle * g.pitch - w.turn, g.loop)
    w.gliding = true
    w.vel = 0
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    const glint = glintRef.current
    const ctx = canvas?.getContext('2d')
    if (!stage || !canvas || !glint || !ctx) return

    const w = wheel.current
    if (reduced) w.intro = 1
    const parts = itemRefs.current.map((li) => ({
      li,
      icon: li?.querySelector<HTMLElement>('.orbit-icon') ?? null,
      hot: li?.querySelector<SVGElement>('.orbit-hot') ?? null,
      name: li?.querySelector<HTMLElement>('.orbit-name') ?? null,
    }))
    /** How much each tool is held back (a group is picked and it is not in it) and how much it is picked out, eased. */
    const held = new Float32Array(COUNT).fill(1)
    const lit = new Float32Array(COUNT)
    const litNow: boolean[] = Array(COUNT).fill(false)
    const shown: boolean[] = Array(COUNT).fill(true)

    let g = geometry(1, 1)
    let raf = 0
    let visible = false
    let last = 0
    let lastScroll = window.scrollY
    let placed = false
    /** How far the light has swollen over a tool it is taking in, and what was last written for it. */
    let swell = 0
    let swellNow = 0

    const place = (dt: number) => {
      const wind = (1 - easeOut(w.intro)) * WIND
      const arrive = easeOut(Math.min(1, w.intro * 1.5))
      let taking = 0
      for (let i = 0; i < COUNT; i++) {
        const p = parts[i]
        if (!p.li || !p.icon || !p.hot || !p.name) continue
        // How far along its round this tool is; only the first stretch of the round is on the ring
        const along = mod(w.turn - wind + i * g.pitch, g.loop)
        const on = along <= SPAN
        if (on !== shown[i]) {
          shown[i] = on
          p.li.style.visibility = on ? '' : 'hidden'
        }
        if (!on) continue

        const angle = ENTER - along
        const { x, y } = point(g, angle)
        const height = Math.sin(angle)
        // Nearness: 1 at the nearest point of the ring, falling away toward its ends
        const depth = Math.sin(angle + LEAN)
        // It comes up as it joins the ring, and never while it is still half off the edge of the screen
        const joining = smooth(0, 0.16, along) * smooth(g.icon * 0.6, g.icon * 0.6 + 96, x)
        // The light takes it in: it burns white, shrinks and is gone
        const taken = smooth(SPAN - 0.2, SPAN - 0.02, along)
        const flare = Math.exp(-Math.pow((angle - GLINT) / 0.24, 2))
        const scale = (0.5 + 0.5 * Math.pow((depth + 1) / 2, 1.5)) * (1 - 0.5 * taken)

        const picked = w.hover === i || (w.active !== null && TOOLS[i].category === w.active)
        const back = w.active !== null && !picked
        // The first frame is set outright; after that the two ease
        const tau = placed && !reduced ? 0.16 : 0.0001
        held[i] = damp(held[i], back ? 0.28 : 1, tau, dt)
        lit[i] = damp(lit[i], picked ? 1 : 0, tau, dt)

        const present = joining * (1 - taken) * held[i] * arrive
        taking = Math.max(taking, Math.exp(-Math.pow((SPAN - along) / 0.13, 2)) * held[i] * arrive)
        p.li.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
        p.icon.style.transform = `translate3d(0, ${(-g.lift * scale).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`
        p.icon.style.opacity = ((0.42 + 0.58 * smooth(-0.1, 0.6, depth)) * present).toFixed(3)
        p.hot.style.opacity = Math.min(1, flare + 0.75 * lit[i]).toFixed(3)
        const named = Math.max(smooth(g.nameFrom, g.nameTo, height), lit[i] * smooth(0.25, 0.42, height))
        p.name.style.opacity = (named * present).toFixed(3)
        if (picked !== litNow[i]) {
          litNow[i] = picked
          p.li.toggleAttribute('data-lit', picked)
        }
      }
      // The light swells as it takes a tool in, and settles again after
      swell = placed && !reduced ? damp(swell, taking, taking > swell ? 0.12 : 0.5, dt) : 0
      if (Math.abs(swell - swellNow) > 0.004) {
        swellNow = swell
        glint.style.setProperty('--swell', swell.toFixed(3))
      }
      placed = true
    }

    const layout = () => {
      const width = stage.clientWidth
      const height = stage.clientHeight
      if (width < 1 || height < 1) return
      g = geometry(width, height)
      geo.current = g
      if (!w.started) {
        // To begin with the tools are spread along the near side; on a narrow screen the first of them stand in the middle
        w.started = true
        w.turn = g.loop > SPAN + 0.01 ? ENTER - g.focus - g.pitch : g.pitch / 2
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      paint(ctx, g, dpr)
      const light = point(g, GLINT)
      // Placed, not transformed: it grows from where it stands as it comes up (its `scale`, in the stylesheet)
      glint.style.left = `${light.x.toFixed(1)}px`
      glint.style.top = `${light.y.toFixed(1)}px`
      stage.style.setProperty('--icon', `${g.icon}px`)
      place(0)
    }

    const frame = (now: number) => {
      raf = 0
      if (!visible || document.hidden) return
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
      last = now

      // Geared to the page
      const y = window.scrollY
      const geared = reduced ? 0 : (y - lastScroll) * GEAR
      lastScroll = y
      w.turn += geared
      w.target += geared

      if (w.seen && w.intro < 1) w.intro = reduced ? 1 : Math.min(1, w.intro + dt / WIND_TIME)

      if (w.gliding) {
        w.turn = reduced ? w.target : damp(w.turn, w.target, 0.26, dt)
        if (Math.abs(w.target - w.turn) < 0.0015) w.gliding = false
      } else if (!w.dragging) {
        // Left alone it settles to its idle turn; with something picked out or under the pointer, to a stop
        const idle = reduced || w.active !== null || w.hover >= 0 ? 0 : DRIFT
        w.vel = damp(w.vel, idle, 0.9, dt)
        w.turn += w.vel * dt
      }

      place(dt)
      raf = requestAnimationFrame(frame)
    }
    const wake = () => {
      if (raf || !visible || document.hidden) return
      last = 0
      lastScroll = window.scrollY
      raf = requestAnimationFrame(frame)
    }

    // Dragging turns it; let go and it carries on, then settles
    let pointer = -1
    let grabX = 0
    let grabAt = 0
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      pointer = e.pointerId
      grabX = e.clientX
      grabAt = e.timeStamp
      w.dragging = true
      w.gliding = false
      w.vel = 0
      stage.setPointerCapture(e.pointerId)
      stage.toggleAttribute('data-held', true)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return
      const by = (e.clientX - grabX) / g.rx
      const dt = Math.max(0.004, (e.timeStamp - grabAt) / 1000)
      w.turn += by
      w.vel = Math.max(-4, Math.min(4, 0.6 * w.vel + 0.4 * (by / dt)))
      grabX = e.clientX
      grabAt = e.timeStamp
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return
      pointer = -1
      w.dragging = false
      // Held still before letting go: it does not fly off
      if (e.timeStamp - grabAt > 90 || reduced) w.vel = 0
      stage.toggleAttribute('data-held', false)
    }
    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerup', onUp)
    stage.addEventListener('pointercancel', onUp)

    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting)
      wake()
    })
    io.observe(stage)
    // It winds into place once, when enough of it has come up into view
    const first = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        w.seen = true
        setSeen(true)
        first.disconnect()
      },
      { rootMargin: '0px 0px -28% 0px' },
    )
    first.observe(stage)
    const ro = new ResizeObserver(layout)
    ro.observe(stage)
    document.addEventListener('visibilitychange', wake)
    layout()

    return () => {
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
      first.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', wake)
      stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerup', onUp)
      stage.removeEventListener('pointercancel', onUp)
      w.dragging = false
    }
  }, [reduced])

  const hover = (i: number) => {
    wheel.current.hover = i
    setEcho(i >= 0 ? TOOLS[i].category : null)
  }

  return (
    <div className={className}>
      <div ref={stageRef} className="orbit" data-in={seen ? '' : undefined}>
        <canvas ref={canvasRef} className="orbit-ring" aria-hidden="true" />
        <div ref={glintRef} className="orbit-glint" aria-hidden="true">
          <i className="orbit-glint-halo" />
          <i className="orbit-glint-bloom" />
          <i className="orbit-glint-ray" />
          <i className="orbit-glint-ray orbit-glint-ray-up" />
          <i className="orbit-glint-core" />
        </div>
        <ul role="list" aria-label="Tools I use" className="orbit-items">
          {TOOLS.map((tool, i) => (
            <li
              key={tool.label}
              ref={(el) => {
                itemRefs.current[i] = el
              }}
              className="orbit-item"
            >
              <span className="orbit-icon" data-cursor="hover" onPointerEnter={() => hover(i)} onPointerLeave={() => hover(-1)}>
                <Mark glyph={GLYPHS[tool.label]} />
                <Mark glyph={GLYPHS[tool.label]} className="orbit-hot" />
              </span>
              <span className="orbit-name">
                {tool.label}
                <span className="sr-only">, {tool.category.toLowerCase()}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mt-8 flex flex-wrap items-center gap-x-8 gap-y-5 md:mt-6">
        <p id="orbit-pick" className="font-mono text-[0.72rem] tracking-[0.08em] text-bh-glow">
          ////// Tools I use
        </p>
        <div role="group" aria-labelledby="orbit-pick" className="flex flex-wrap gap-2">
          {[null, ...CATEGORIES].map((category) => {
            const on = active === category
            return (
              <button
                key={category ?? 'all'}
                type="button"
                aria-pressed={on}
                onClick={() => choose(on ? null : category)}
                className={cn(pill, on ? pillOn : category !== null && echo === category ? pillEcho : pillOff)}
              >
                {category ?? 'All'}
              </button>
            )
          })}
        </div>
        <p className="font-mono text-[0.72rem] tracking-[0.04em] text-ink-faint lg:ml-auto">Drag the ring to turn it.</p>
      </div>
    </div>
  )
}
