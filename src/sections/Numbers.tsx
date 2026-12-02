import { useEffect, useRef, type Ref } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { ABOUT } from '@/content/about'
import { StarField } from '@/blackhole/StarField'
import { RevealText } from '@/components/effects/RevealText'
import { ScrambleText } from '@/components/effects/ScrambleText'
import { Reveal } from '@/components/ui/Reveal'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'

/** The headline, split the way it is set: a small lead-in, then one enormous word. */
const LEAD_IN = ABOUT.numbers.lead
const BIG = ABOUT.numbers.big
const NBSP = String.fromCharCode(160)

const label = 'font-mono text-[0.72rem] tracking-[0.08em] text-bh-glow'

/**
 * One letter of the big headline. It comes alight in turn as the headline
 * climbs the screen: a blurred ghost of the letter gives way to the sharp one,
 * and its glow comes up behind it.
 *
 * Nothing here is re-drawn while scrolling. The ghost, the glow and the letter
 * are three fixed pictures stacked on each other, and only their opacity
 * changes. Animating the blur or the glow itself would mean repainting letters
 * a third of a screen tall, with their shadows, on every frame.
 */
function Letter({ char, index, count, progress }: { char: string; index: number; count: number; progress: MotionValue<number> }) {
  const from = (index / count) * 0.55
  const lit = useTransform(progress, [from, from + 0.4], [0, 1])
  const sharp = useTransform(lit, [0, 0.35, 1], [0, 0.25, 1])
  const ghost = useTransform(lit, [0, 0.5, 1], [0.16, 0.5, 0])
  const glyph = char === ' ' ? NBSP : char
  return (
    <span className="relative inline-block">
      <motion.span className="bigtext-ghost" style={{ opacity: ghost }}>
        {glyph}
      </motion.span>
      <motion.span className="bigtext-glow" style={{ opacity: lit }}>
        {glyph}
      </motion.span>
      <motion.span className="bigtext-sharp" style={{ opacity: sharp }}>
        {glyph}
      </motion.span>
    </span>
  )
}

/** The widest part of the pointer's tail, as a fraction of the headline's type size. */
const INK_WIDTH = 0.21
/** The points along the tail, and how closely each follows the one ahead of it (per frame at 60 a second). */
const INK_NODES = 18
const INK_FOLLOW = 0.37

/**
 * The pointer draws on the big headline: it drags a black tail through the
 * letters, thick at the pointer and tapering to nothing behind it, which
 * catches up and vanishes when the pointer stops. Only the letters are
 * touched; the light round them stays.
 *
 * The tail is a chain of points. The first follows the pointer and each of
 * the others follows the one ahead, so the chain trails behind a moving
 * pointer in one smooth curve and closes up on a still one. Its outline is
 * the clip of a second copy of the letters, in black, laid exactly over the
 * lit ones: only that copy is repainted as the pointer moves, and it has no
 * glow, so the lit letters and their shadows are never redrawn. Nothing runs
 * unless the pointer has lately moved over the headline.
 *
 * (The site once did this by accident: the cursor's circle left such a trail
 * on the live site. The owner liked it, so it is now done on purpose.)
 */
function Ink({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const ink = ref.current
    const host = ink?.parentElement
    if (!ink || !host) return
    // The chain, in screen coordinates
    const xs = new Float64Array(INK_NODES)
    const ys = new Float64Array(INK_NODES)
    const target = { x: 0, y: 0 }
    let active = false
    let raf = 0
    let last = 0
    let moved = 0

    const hide = () => {
      active = false
      ink.classList.remove('is-on')
      ink.style.clipPath = ''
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
      for (let i = 1; i < INK_NODES; i++) {
        xs[i] += (xs[i - 1] - xs[i]) * follow
        ys[i] += (ys[i - 1] - ys[i]) * follow
        length += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1])
      }
      const width = parseFloat(getComputedStyle(ink).fontSize) * INK_WIDTH
      // The chain has closed up on a pointer that has stopped: nothing is drawn, and the letters are whole.
      // (A stroke that has only just begun is as short, so the pointer must also have been still a moment.)
      if (length < 1.5) {
        if (now - moved > 140) return hide()
        ink.classList.remove('is-on')
        raf = requestAnimationFrame(paint)
        return
      }
      const swell = Math.min(1, length / (width * 2.5))

      const box = ink.getBoundingClientRect()
      const left: string[] = []
      const right: string[] = []
      let nx = 0
      let ny = 1
      for (let i = 0; i < INK_NODES; i++) {
        // The direction of the tail here, from the points either side
        const a = Math.max(0, i - 1)
        const b = Math.min(INK_NODES - 1, i + 1)
        const dx = xs[a] - xs[b]
        const dy = ys[a] - ys[b]
        const d = Math.hypot(dx, dy)
        if (d > 0.01) {
          nx = -dy / d
          ny = dx / d
        }
        const half = (width / 2) * swell * Math.pow(1 - i / (INK_NODES - 1), 0.75)
        const x = xs[i] - box.left
        const y = ys[i] - box.top
        left.push(`${(x + nx * half).toFixed(1)}px ${(y + ny * half).toFixed(1)}px`)
        right.push(`${(x - nx * half).toFixed(1)}px ${(y - ny * half).toFixed(1)}px`)
      }
      // A round nose on the head: an arc from its right edge round the front to its left
      const hx = xs[0] - xs[1]
      const hy = ys[0] - ys[1]
      const heading = Math.atan2(hy, hx)
      const nose: string[] = []
      const r = (width / 2) * swell
      for (let k = 1; k < 8; k++) {
        const angle = heading + Math.PI / 2 - (k / 8) * Math.PI
        nose.push(`${(xs[0] - box.left + Math.cos(angle) * r).toFixed(1)}px ${(ys[0] - box.top + Math.sin(angle) * r).toFixed(1)}px`)
      }
      // Up one side from the tip of the tail to the head, round the nose, and back down the other side
      ink.style.clipPath = `polygon(nonzero, ${[...left.slice().reverse(), ...nose, ...right].join(', ')})`
      ink.classList.add('is-on')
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
    host.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      host.removeEventListener('pointermove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <span ref={ref} className="bigtext-ink">
      {text.split('').map((char, i) => (
        <span key={i} className="inline-block">
          {char === ' ' ? NBSP : char}
        </span>
      ))}
    </span>
  )
}


/**
 * A few numbers, set in the dark between the white "about me" page and the
 * black hole: nothing here but stars, so the type can be the light source. A
 * small lead-in sits over one enormous glowing word that lights up letter by
 * letter as it scrolls into place; underneath are the three numbers, and
 * beside them the same thing said in words, decoding itself out of scrambled
 * letters.
 *
 * (This was the "about me" section, and its enormous words said so, until the
 * owner moved the bio onto the white page: sections/Rift.tsx.)
 *
 * Before it comes a run-in: a stretch of nothing but black, in which the
 * first stars drift in. `runIn` is handed that stretch. Where there is no tear
 * above it is where the page turns to its dark palette, and the black hole's
 * driver times that against it; where there is, the page has turned already
 * and the run-in is only a breath of space, so `short` makes it brief.
 */
export function Numbers({ runIn, short }: { runIn?: Ref<HTMLDivElement>; short?: boolean }) {
  const headline = useRef<HTMLHeadingElement>(null)
  const reduced = usePrefersReducedMotion()
  // 0 as the headline comes in at the bottom of the screen, 1 once it is a third of the way up
  const { scrollYProgress } = useScroll({ target: headline, offset: ['start 0.98', 'start 0.34'] })
  const drift = useTransform(scrollYProgress, [0, 1], ['3%', '0%'])

  return (
    <>
      <div ref={runIn} aria-hidden="true" data-bg-scene="blackhole" className={cn('relative', reduced ? 'h-[60lvh]' : short ? 'h-[55lvh]' : 'h-[150lvh]')}>
        {/* Stars scroll up into view, thin at first */}
        <div className={cn('absolute inset-x-0 bottom-0', reduced ? 'h-[45lvh]' : short ? 'h-[55lvh]' : 'h-[100lvh]')}>
          <StarField seed={0x51a7} className="bh-stars-runin" />
        </div>
      </div>

      <section id="numbers" aria-labelledby="numbers-title" data-bg-scene="blackhole" className="relative overflow-x-clip pb-[42lvh] pt-[8lvh]">
        <StarField seed={0x77c1} />

        <div className="relative mx-auto max-w-[110rem] px-5 sm:px-8 lg:px-12">
          <h2 id="numbers-title" ref={headline} aria-label={`${LEAD_IN} ${BIG}.`} className="relative">
            <RevealText
              className="mb-[0.6vw] block pl-[0.4vw] font-hero text-[clamp(1rem,0.55rem+1.25vw,1.75rem)] font-medium uppercase tracking-[0.01em] text-bh-accent"
              text={`${LEAD_IN},`}
            />
            <motion.span
              aria-hidden="true"
              className="bigtext relative block whitespace-nowrap text-[clamp(4.1rem,20.4vw,24rem)]"
              style={reduced ? undefined : { x: drift }}
            >
              {/* The wide, soft light the words throw into the dark around them */}
              <motion.span className="bigtext-aura" style={reduced ? undefined : { opacity: scrollYProgress }} />
              {reduced ? (
                <span className="bigtext-static relative">{BIG}</span>
              ) : (
                BIG.split('').map((char, i) => <Letter key={i} char={char} index={i} count={BIG.length} progress={scrollYProgress} />)
              )}
              {!reduced && <Ink text={BIG} />}
            </motion.span>
          </h2>

          <div className="mt-[clamp(3.5rem,7vw,7rem)] grid gap-y-14 lg:grid-cols-12 lg:gap-x-10">
            {/* Numbers */}
            <div className="lg:col-span-4">
              <RevealText as="p" className={label} text="////// In numbers" />
              <dl className="mt-7 space-y-7">
                {ABOUT.stats.map((s, i) => (
                  // One <div> per pair, directly inside the <dl>: the only grouping a description list allows
                  <Reveal key={s.label} delay={i * 0.1} className="flex items-baseline gap-5 border-t border-bh-accent/15 pt-5">
                    <dt className="order-2 font-mono text-[0.8rem] tracking-[0.02em] text-bh-glow">{s.label}</dt>
                    <dd className="bigtext-number order-1 min-w-[5.5ch] font-hero text-[clamp(2.1rem,1.5rem+1.6vw,3rem)] leading-none tracking-[-0.03em]">
                      {s.value}
                    </dd>
                  </Reveal>
                ))}
              </dl>
            </div>

            {/* The same, in words */}
            <div className="lg:col-span-7 lg:col-start-6">
              <RevealText as="p" className={label} text="////// In words" />
              <ScrambleText className="mt-7 max-w-[40rem] font-mono text-[clamp(1rem,0.9rem+0.45vw,1.3rem)] leading-[1.55] text-[#eadfc9]" text={ABOUT.numbers.note} />
              <RevealText as="p" className={`${label} mt-12`} text="/// The work is further down" delay={0.2} />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
