import { useRef } from 'react'
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'motion/react'
import { RevealText } from '@/components/effects/RevealText'
import { MagneticLink } from '@/components/ui/MagneticLink'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * The headline melts as the hero scrolls away: its letters waver and sag, and
 * their light runs down out of them, white at the letter, pink under it and
 * blue under that, after a picture the owner chose.
 *
 * It is an SVG filter on the headline whose strengths follow the scroll. Each
 * column of the text is pushed down by a different amount (noise that varies
 * across the line and hardly at all down it), and two tinted copies of the
 * result are smeared downward and laid under it. At the top of the page the
 * filter is taken off altogether, so the headline at rest is ordinary crisp
 * text; it is also off under reduced motion.
 */
function Melt({ progress, target }: { progress: MotionValue<number>; target: React.RefObject<HTMLElement | null> }) {
  const warp = useRef<SVGFEDisplacementMapElement>(null)
  const core = useRef<SVGFEGaussianBlurElement>(null)
  const pinkBlur = useRef<SVGFEGaussianBlurElement>(null)
  const pinkDrop = useRef<SVGFEOffsetElement>(null)
  const blueBlur = useRef<SVGFEGaussianBlurElement>(null)
  const blueDrop = useRef<SVGFEOffsetElement>(null)

  useMotionValueEvent(progress, 'change', (p) => {
    const el = target.current
    if (!el) return
    const m = smooth(0.01, 0.46, p)
    if (m <= 0.001) {
      el.style.filter = ''
      return
    }
    // In units of the headline's type size, so it melts alike on a phone and a wide screen
    const em = parseFloat(getComputedStyle(el).fontSize)
    warp.current?.setAttribute('scale', (em * 0.75 * m).toFixed(2))
    core.current?.setAttribute('stdDeviation', (em * 0.022 * m).toFixed(2))
    pinkBlur.current?.setAttribute('stdDeviation', `${(em * 0.03 * m).toFixed(2)} ${(em * 0.2 * m).toFixed(2)}`)
    pinkDrop.current?.setAttribute('dy', (em * 0.2 * m).toFixed(2))
    blueBlur.current?.setAttribute('stdDeviation', `${(em * 0.06 * m).toFixed(2)} ${(em * 0.42 * m).toFixed(2)}`)
    blueDrop.current?.setAttribute('dy', (em * 0.5 * m).toFixed(2))
    el.style.filter = 'url(#hero-melt)'
  })

  return (
    <svg aria-hidden="true" width="0" height="0" className="pointer-events-none absolute">
      <defs>
        <filter id="hero-melt" x="-10%" y="-25%" width="120%" height="260%" colorInterpolationFilters="sRGB">
          {/* Wide across, almost constant down: whole columns of the text move together */}
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.0012" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap ref={warp} in="SourceGraphic" in2="noise" scale="0" xChannelSelector="B" yChannelSelector="R" result="warped" />
          <feColorMatrix in="warped" type="matrix" values="0 0 0 0 0.26  0 0 0 0 0.42  0 0 0 0 1  0 0 0 0.85 0" />
          <feGaussianBlur ref={blueBlur} stdDeviation="0 0" />
          <feOffset ref={blueDrop} dy="0" result="blue" />
          <feColorMatrix in="warped" type="matrix" values="0 0 0 0 1  0 0 0 0 0.52  0 0 0 0 0.86  0 0 0 0.9 0" />
          <feGaussianBlur ref={pinkBlur} stdDeviation="0 0" />
          <feOffset ref={pinkDrop} dy="0" result="pink" />
          <feGaussianBlur ref={core} in="warped" stdDeviation="0" result="letters" />
          <feMerge>
            <feMergeNode in="blue" />
            <feMergeNode in="pink" />
            <feMergeNode in="letters" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  )
}

/**
 * The hero, after the owner's reference: black space, the words set large on
 * the left, and on the right a figure drawn in light with a hand on its heart.
 *
 * The figure is a picture (public/hero/, cut from the reference by
 * assets-src/scripts/hero-figure.py) of light on transparency. The strands
 * that move round it are not in the picture: they are drawn live behind it
 * (src/strands), start from its heart, and leave down the page with the
 * scroll. `data-strands-figure` marks the box they are placed by, so it must
 * stay untransformed; the fade as the hero leaves is on the picture inside.
 */
export function Hero() {
  const reduced = usePrefersReducedMotion()
  const section = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] })
  // The figure gives way as its strands leave it; the words hang back a little as the page leaves, so they are in view while they melt
  const figureFade = useTransform(scrollYProgress, [0, 0.25, 0.95], [1, 1, 0.12])
  const wordsLift = useTransform(scrollYProgress, [0, 1], ['0%', '24%'])
  const wordsFade = useTransform(scrollYProgress, [0, 0.6, 0.92], [1, 1, 0])

  const rise = (delay: number) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] as const, delay },
        }

  return (
    <section ref={section} id="top" data-bg-scene="hero" aria-labelledby="hero-title" className="hero relative min-h-svh overflow-x-clip">
      {/* A breath of indigo in the dark behind the figure, so the black has depth */}
      <div aria-hidden="true" className="hero-haze pointer-events-none absolute inset-0" />

      <div data-strands-figure aria-hidden="true" className="hero-figure pointer-events-none absolute">
        <motion.div className="size-full" style={reduced ? undefined : { opacity: figureFade }}>
          <div className="hero-breath size-full">
            <motion.img
              src="/hero/figure.webp"
              srcSet="/hero/figure-1x.webp 942w, /hero/figure.webp 1413w"
              sizes="(min-width: 64rem) 60vw, 130vw"
              width={942}
              height={863}
              alt=""
              decoding="async"
              fetchPriority="high"
              draggable={false}
              className="size-full select-none"
              initial={reduced ? false : { opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
            />
            <span className="hero-heart" />
          </div>
        </motion.div>
      </div>

      <motion.div
        className="relative z-[1] mx-auto flex min-h-svh w-full max-w-[110rem] flex-col justify-end px-5 pb-14 pt-28 sm:px-8 lg:justify-center lg:px-[5.25vw] lg:pb-16"
        style={reduced ? undefined : { y: wordsLift, opacity: wordsFade }}
      >
        <div className="max-w-[46rem]">
          <motion.p {...rise(0.15)} className="hero-eyebrow mb-6 flex items-center gap-4 md:mb-8">
            {/* The site's pyramid (PyramidGlyph's outline), filled: at this size its line drawing would not read */}
            <svg aria-hidden="true" className="hero-mark" viewBox="2 2.5 20 19">
              <defs>
                <linearGradient id="hero-mark-lit" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#a9c0ff" />
                  <stop offset="1" stopColor="#7f8cff" />
                </linearGradient>
                <linearGradient id="hero-mark-shade" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#b48cff" />
                  <stop offset="1" stopColor="#f09be0" />
                </linearGradient>
              </defs>
              <path d="M12 3 2.5 16.5 13.5 21Z" fill="url(#hero-mark-lit)" />
              <path d="M12 3 13.5 21 21.5 15.5Z" fill="url(#hero-mark-shade)" />
            </svg>
            Beyond the ordinary
          </motion.p>

          {!reduced && <Melt progress={scrollYProgress} target={title} />}
          <h1
            ref={title}
            id="hero-title"
            className="font-(family-name:--font-headline) text-[clamp(2.425rem,0.881rem+3.49vw,4.515rem)] leading-[1.06] tracking-[-0.04em] [font-weight:200]"
          >
            <RevealText as="span" className="block" wordClassName="text-silver" text="A different" delay={0.3} stagger={0.12} duration={0.9} />
            <RevealText
              as="span"
              className="block"
              text={[
                { text: 'kind of gravity', className: 'text-silver' },
                { text: '.', className: 'hero-period' },
              ]}
              delay={0.52}
              stagger={0.12}
              duration={0.9}
            />
          </h1>

          <RevealText
            as="p"
            className="mt-7 max-w-[32rem] text-[clamp(1rem,0.9rem+0.42vw,1.18rem)] leading-[1.55] text-pretty text-ink-muted/80 md:mt-8"
            text="Secure, modern, and engaging web applications."
            delay={0.95}
          />

          <motion.div {...rise(1.2)} className="mt-8 flex flex-wrap items-center gap-3 md:mt-10 md:gap-6">
            <MagneticLink href="#work" arrow className="hero-cta focus-ring">
              Explore work
            </MagneticLink>
            <MagneticLink href="#about" className="hero-cta-quiet focus-ring">
              About me
            </MagneticLink>
          </motion.div>
        </div>
      </motion.div>
    </section>
  )
}
