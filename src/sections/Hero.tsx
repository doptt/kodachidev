import { useLayoutEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { RevealText } from '@/components/effects/RevealText'
import { MagneticLink } from '@/components/ui/MagneticLink'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { EASE } from '@/motion/tokens'
import { cn } from '@/lib/cn'
import { COPY_OUT, WORDS_AT, glideAt, smooth } from '@/strands/leads'

/** The headline, a line at a time. A word's `tail` is set in the hero's colours and never wraps away from it. */
const HEADLINE: readonly (readonly { text: string; tail?: string }[])[] = [
  [{ text: 'A' }, { text: 'different' }],
  [{ text: 'kind' }, { text: 'of' }, { text: 'gravity', tail: '.' }],
]

/** What stands above the crowd once it has gathered. */
const LEADS = {
  title: ['Be', 'the', 'one', 'they', 'find'],
  line: 'I build websites for local businesses that turn people searching nearby into calls, bookings and new customers.',
}

/** The hero is pinned only where its second act can be drawn: with motion, and with WebGL2 for the figure and the crowd. */
const canDraw = typeof window !== 'undefined' && 'WebGL2RenderingContext' in window && !new URLSearchParams(window.location.search).has('nogl')

/**
 * The headline melting, where the hero is not pinned and there is no canvas
 * to draw it (no WebGL2): its letters waver and sag as it scrolls away, and
 * their light runs down out of them, white at the letter, pink under it and
 * blue under that, after a picture the owner chose.
 *
 * It is one SVG filter on the headline whose strengths follow the scroll.
 * Each column of the text is pushed down by a different amount (noise that
 * varies across and hardly at all down), and two tinted copies of the result
 * are smeared downward and laid under it. At the top of the page the filter
 * is taken off altogether, so the headline at rest is ordinary crisp text.
 *
 * Where the hero is pinned the same melt is drawn on the canvas instead
 * (src/strands/headline.ts, which has this filter's recipe and numbers),
 * because there the letters also have to leave the headline one by one, and
 * a filter could not follow them: one over the whole stage cost seventy
 * milliseconds a frame on a laptop's own graphics, one for each letter more.
 */
function Melt({ amount, target }: { amount: MotionValue<number>; target: React.RefObject<HTMLElement | null> }) {
  const warp = useRef<SVGFEDisplacementMapElement>(null)
  const core = useRef<SVGFEGaussianBlurElement>(null)
  const pinkBlur = useRef<SVGFEGaussianBlurElement>(null)
  const pinkDrop = useRef<SVGFEOffsetElement>(null)
  const blueBlur = useRef<SVGFEGaussianBlurElement>(null)
  const blueDrop = useRef<SVGFEOffsetElement>(null)
  const was = useRef(-1)

  const apply = (m: number) => {
    const el = target.current
    if (!el || Math.abs(m - was.current) < 0.0005) return
    was.current = m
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
  }
  useMotionValueEvent(amount, 'change', apply)
  // A page opened part of the way down starts as melted as it would be there
  useLayoutEffect(() => apply(amount.get()))

  return (
    <svg aria-hidden="true" width="0" height="0" className="pointer-events-none absolute">
      <defs>
        {/* Room round the headline for the wavering, and under it for the light that runs down */}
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

type Glyph = { ch: string; className?: string }

/**
 * Where each letter of a word stands when the word is set as ordinary text,
 * in ems from the word's left edge. Letters that are to move one by one have
 * to be boxes of their own, and boxes are not kerned against each other; so
 * the word is set once as plain text, each letter's place is read off it,
 * and the moving letters are put exactly there. Null until it has been read
 * (before the first paint), and read again if the type changes under it.
 */
function useLetterPlaces(count: number) {
  const plain = useRef<HTMLSpanElement>(null)
  const [places, setPlaces] = useState<number[] | null>(null)
  useLayoutEffect(() => {
    const el = plain.current
    if (!el) return
    const read = () => {
      const size = parseFloat(getComputedStyle(el).fontSize)
      const base = el.getBoundingClientRect()
      if (!size || !base.width) return
      const range = document.createRange()
      const next: number[] = []
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (let i = 0; i < (node.textContent ?? '').length; i++) {
          range.setStart(node, i)
          range.setEnd(node, i + 1)
          next.push((range.getBoundingClientRect().left - base.left) / size)
        }
      }
      setPlaces((prev) => (prev && prev.length === next.length && prev.every((v, i) => Math.abs(v - next[i]) < 0.002) ? prev : next))
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    void document.fonts?.ready.then(read)
    return () => watch.disconnect()
  }, [count])
  return [plain, places] as const
}

/**
 * A word of the headline: it rises through a mask as the page opens, as the
 * site's text does. Each letter is an element of its own so that the canvas
 * can read where each stands (strands/headline.ts) when it takes the headline
 * over to melt it and let its letters go.
 */
function HeadlineWord({ glyphs }: { glyphs: readonly Glyph[] }) {
  return (
    <motion.span
      className="inline-block"
      variants={{
        hidden: { clipPath: 'inset(-0.12em -0.12em -0.2em -0.12em)' },
        shown: { clipPath: 'inset(-0.121em -0.12em -0.2em -0.12em)', transition: { duration: 0.9, ease: 'linear' }, transitionEnd: { clipPath: 'none' } },
      }}
    >
      <motion.span
        className="inline-block whitespace-nowrap will-change-transform"
        variants={{
          hidden: { y: '115%' },
          shown: { y: '0%', transition: { duration: 0.9, ease: EASE.out }, transitionEnd: { transform: 'none', willChange: 'auto' } },
        }}
      >
        {glyphs.map((g, i) => (
          <span key={i} className={g.className}>
            {g.ch}
          </span>
        ))}
      </motion.span>
    </motion.span>
  )
}

/** A word above the crowd. Its letters come in from all sides and settle into it: the hero's headline scattering, run the other way. */
function GatheringWord({ text, first, tail, shown }: { text: string; first: number; tail?: string; shown: boolean }) {
  const glyphs: Glyph[] = [...text].map((ch) => ({ ch, className: 'text-silver' }))
  if (tail) glyphs.push({ ch: tail, className: 'hero-period' })
  const [plain, places] = useLetterPlaces(glyphs.length)
  return (
    <span className="relative inline-block whitespace-nowrap">
      <span ref={plain} className={places ? 'invisible' : 'opacity-0'}>
        {glyphs.map((g, i) => (
          <span key={i} className={g.className}>
            {g.ch}
          </span>
        ))}
      </span>
      {places?.map((left, i) => {
        const n = first + i
        const h = (k: number) => {
          const v = Math.sin((n + 1) * 91.7 + k * 47.3) * 43758.5453
          return v - Math.floor(v)
        }
        const away = { opacity: 0, x: `${((h(1) - 0.5) * 2.6).toFixed(2)}em`, y: `${((h(2) - 0.5) * 2.1).toFixed(2)}em`, rotate: (h(3) - 0.5) * 70, scale: 0.6 + h(5) * 0.9 }
        return (
          <motion.span
            key={i}
            aria-hidden="true"
            className="leads-letter"
            style={{ left: `${left}em` }}
            initial={away}
            animate={
              shown
                ? { opacity: 1, x: '0em', y: '0em', rotate: 0, scale: 1, transition: { duration: 1.3, ease: EASE.out, delay: 0.05 + h(4) * 0.5 } }
                : { ...away, transition: { duration: 0.45, ease: EASE.inOut, delay: h(4) * 0.12 } }
            }
          >
            <span className={glyphs[i].className}>{glyphs[i].ch}</span>
          </motion.span>
        )
      })}
    </span>
  )
}

/** The words above the crowd: who the grey figures are, and what the site's owner does about them. */
function LeadsCopy({ progress }: { progress?: MotionValue<number> }) {
  const [shown, setShown] = useState(false)
  const quiet = useMotionValue(0)
  useMotionValueEvent(progress ?? quiet, 'change', (p) => setShown(p >= WORDS_AT))

  const title = 'font-(family-name:--font-headline) text-[clamp(1.6rem,0.95rem+2.75vw,3.35rem)] leading-[1.1] tracking-[-0.04em] [font-weight:200]'
  const line = 'mt-4 max-w-[33rem] text-[clamp(0.95rem,0.88rem+0.32vw,1.1rem)] leading-[1.6] text-pretty text-ink-muted/80 md:mt-5'

  // Not pinned (reduced motion, or nothing to draw the crowd with): the words simply stand under the hero
  if (!progress) {
    return (
      <div className="relative mx-auto flex w-full max-w-[110rem] flex-col items-center px-5 pb-28 pt-10 text-center sm:px-8">
        <h2 className={title}>
          <span className="text-silver">{LEADS.title.join(' ')}</span>
          <span className="hero-period">.</span>
        </h2>
        <p className={line}>{LEADS.line}</p>
      </div>
    )
  }

  let n = 0
  return (
    <div className="leads-copy pointer-events-none absolute inset-x-0 z-[2] flex flex-col items-center px-5 text-center sm:px-8">
      <h2 className={title} aria-label={`${LEADS.title.join(' ')}.`}>
        {LEADS.title.map((word, w) => {
          const first = n
          n += word.length + 1
          return (
            <span key={w}>
              <GatheringWord text={word} first={first} tail={w === LEADS.title.length - 1 ? '.' : undefined} shown={shown} />{' '}
            </span>
          )
        })}
      </h2>
      <motion.p
        className={line}
        initial={{ opacity: 0, y: 12 }}
        animate={shown ? { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE.out, delay: 0.7 } } : { opacity: 0, y: 12, transition: { duration: 0.3 } }}
      >
        {LEADS.line}
      </motion.p>
    </div>
  )
}

/**
 * The hero, after the owner's reference: black space, the words set large on
 * the left, and on the right a figure drawn in light with a hand on its heart.
 *
 * It is played in two acts on one screen. The page holds still on it (the
 * section is several screens tall, and what is seen is a stage that sticks to
 * the top of it) while the scroll runs one transition, paced in
 * strands/leads.ts: the headline melts; its letters let go and float off the
 * screen, each its own way; the figure glides to the middle; grey figures of
 * its kind pop up all round it (the leads a local business's website brings
 * it); and the words for that gather above them. Then the stage scrolls away.
 *
 * The figure is a picture (public/hero/, cut from the reference by
 * assets-src/scripts/hero-figure.py) of light on transparency. The strands
 * that move round it, the figure's travel and the crowd are not in the page:
 * they are drawn live behind it (src/strands), placed by the box marked
 * `data-strands-figure`, which must stay untransformed, on the stage marked
 * `data-hero-stage`. The box is the reference, down to the hips; the picture
 * is taller than the box, and what is under the hips hangs out below it.
 *
 * Under reduced motion, or where there is no WebGL2, there is no second act:
 * the hero is one screen that scrolls away, and the words about leads stand
 * under it.
 */
export function Hero() {
  const reduced = usePrefersReducedMotion()
  const pinned = !reduced && canDraw
  const section = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  // 0 at the top of the page, 1 where the stage lets go (or, not pinned, where the hero has scrolled off)
  const { scrollYProgress } = useScroll({ target: section, offset: pinned ? ['start start', 'end end'] : ['start start', 'end start'] })
  // What moves follows the scroll a moment behind, so the notches of a wheel come out as one movement
  const eased = useSpring(scrollYProgress, { stiffness: 110, damping: 26, mass: 0.7, restDelta: 0.0002 })
  const still = useMotionValue(0)
  const act = pinned ? eased : still

  // Not pinned: the headline melts on the page as the hero scrolls away. Pinned, the canvas melts it (strands/headline.ts)
  const melt = useTransform(scrollYProgress, (p) => smooth(0.01, 0.46, p))
  // The hero's other words give way as the letters let go
  const copyFade = useTransform(act, (p) => 1 - smooth(COPY_OUT[0], COPY_OUT[1], p))
  const copyLift = useTransform(act, (p) => `${(-1.1 * smooth(COPY_OUT[0], COPY_OUT[1], p)).toFixed(3)}rem`)
  const copyGone = useTransform(copyFade, (o) => (o <= 0.001 ? 'hidden' : 'visible'))
  const copy = pinned ? { opacity: copyFade, y: copyLift, visibility: copyGone } : undefined
  // The haze behind the figure goes with it to the middle of the screen
  const hazeHere = useTransform(act, (p) => 1 - glideAt(p))
  const hazeThere = useTransform(act, glideAt)
  // Not pinned: the words hang back a little as the hero leaves, so they are in view while they melt
  const wordsLift = useTransform(scrollYProgress, [0, 1], ['0%', '24%'])
  const wordsFade = useTransform(scrollYProgress, [0, 0.6, 0.92], [1, 1, 0])
  const figureFade = useTransform(scrollYProgress, [0, 0.25, 0.95], [1, 1, 0.12])

  const rise = (delay: number) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] as const, delay },
        }

  // 15% larger on 2026-12-13 (the owner); it was clamp(2.425rem,0.881rem+3.49vw,4.515rem). On a narrow phone the
  // smallest size gives way (13.1vw - 0.47rem, room for a scrollbar too) so that "kind of gravity." still fits on one line, as it did
  const headline = 'font-(family-name:--font-headline) text-[clamp(min(2.789rem,13.1vw_-_0.47rem),1.013rem+4.014vw,5.192rem)] leading-[1.06] tracking-[-0.04em] [font-weight:200]'

  return (
    <section
      ref={section}
      id="top"
      data-bg-scene="hero"
      aria-labelledby="hero-title"
      className={cn('hero relative overflow-x-clip', pinned && 'h-[calc(100svh+270lvh)]')}
    >
      <div data-hero-stage className={cn('hero-stage', pinned ? 'sticky top-0 h-svh' : 'relative min-h-svh')}>
        {/* A breath of indigo in the dark behind the figure, so the black has depth: where it stands as the page opens, and where it comes to rest */}
        <motion.div aria-hidden="true" className="hero-haze pointer-events-none absolute inset-0" style={pinned ? { opacity: hazeHere } : undefined} />
        {pinned && <motion.div aria-hidden="true" className="leads-haze pointer-events-none absolute inset-0" style={{ opacity: hazeThere }} />}

        <div data-strands-figure aria-hidden="true" className="hero-figure pointer-events-none absolute">
          <motion.div className="size-full" style={reduced || pinned ? undefined : { opacity: figureFade }}>
            <div className="hero-breath size-full">
              <motion.img
                src="/hero/figure.webp"
                srcSet="/hero/figure-1x.webp 942w, /hero/figure.webp 1413w"
                sizes="(min-width: 64rem) 60vw, 130vw"
                width={942}
                height={1200}
                alt=""
                decoding="async"
                fetchPriority="high"
                draggable={false}
                className="block h-auto w-full max-w-none select-none"
                initial={reduced ? false : { opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
              />
              <span className="hero-heart" />
            </div>
            {/* The reference's stars, a picture of their own lying over the figure's: they do not breathe with it */}
            <img
              src="/hero/stars.webp"
              srcSet="/hero/stars-1x.webp 942w, /hero/stars.webp 1413w"
              sizes="(min-width: 64rem) 60vw, 130vw"
              width={942}
              height={1200}
              alt=""
              decoding="async"
              draggable={false}
              className="absolute left-0 top-0 block h-auto w-full max-w-none select-none"
            />
          </motion.div>
        </div>

        {/* On a phone the words sit over the figure's lower half: it is darkened under them, for as long as they are there */}
        <motion.div aria-hidden="true" className="hero-shade pointer-events-none absolute" style={pinned ? { opacity: copyFade } : undefined} />

        <motion.div
          className={cn(
            'relative z-[1] mx-auto flex w-full max-w-[110rem] flex-col justify-end px-5 pb-14 pt-28 sm:px-8 lg:justify-center lg:px-[5.25vw] lg:pb-16',
            pinned ? 'h-full' : 'min-h-svh',
          )}
          style={reduced || pinned ? undefined : { y: wordsLift, opacity: wordsFade }}
        >
          <div className="max-w-[53rem]">
            <motion.div style={copy}>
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
            </motion.div>

            {reduced ? (
              <h1 id="hero-title" className={headline}>
                {HEADLINE.map((line, l) => (
                  <span key={l} className="block">
                    {line.map((word, w) => (
                      <span key={w}>
                        <span className="whitespace-nowrap">
                          <span className="text-silver">{word.text}</span>
                          {word.tail && <span className="hero-period">{word.tail}</span>}
                        </span>{' '}
                      </span>
                    ))}
                  </span>
                ))}
              </h1>
            ) : (
              <>
                {!pinned && <Melt amount={melt} target={title} />}
                <motion.h1
                  ref={title}
                  id="hero-title"
                  aria-label={HEADLINE.map((line) => line.map((word) => word.text + (word.tail ?? '')).join(' ')).join(' ')}
                  className={headline}
                  initial="hidden"
                  whileInView="shown"
                  viewport={{ once: true }}
                  variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.12, delayChildren: 0.3 } } }}
                >
                  {HEADLINE.map((line, l) => (
                    <span key={l} aria-hidden="true" className="block">
                      {line.map((word, w) => {
                        const glyphs: Glyph[] = [...word.text].map((ch) => ({ ch, className: 'text-silver' }))
                        if (word.tail) glyphs.push({ ch: word.tail, className: 'hero-period' })
                        return (
                          <span key={w}>
                            <HeadlineWord glyphs={glyphs} />{' '}
                          </span>
                        )
                      })}
                    </span>
                  ))}
                </motion.h1>
              </>
            )}

            <motion.div style={copy}>
              <RevealText
                as="p"
                className="mt-7 max-w-[37rem] text-[clamp(1.15rem,1.035rem+0.483vw,1.357rem)] leading-[1.55] text-pretty text-ink-muted/80 md:mt-8"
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
            </motion.div>
          </div>
        </motion.div>

        {pinned && <LeadsCopy progress={scrollYProgress} />}
      </div>

      {!pinned && <LeadsCopy />}
    </section>
  )
}
