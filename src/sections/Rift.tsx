import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react'
import { motion } from 'motion/react'
import { ABOUT } from '@/content/about'
import { DOODLES, MOON_DISC, type Doodle } from '@/content/doodles'
import { InkSheet } from '@/components/effects/InkSheet'
import { MoonCat } from '@/components/effects/MoonCat'
import { RevealText } from '@/components/effects/RevealText'
import { SquigglyText } from '@/components/effects/SquigglyText'
import { Reveal } from '@/components/ui/Reveal'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { setLight } from '@/motion/light'
import { startPlay } from '@/motion/play'
import { TearStage } from '@/tear/TearStage'
import { PIN, SECTION_AT } from '@/tear/timeline'

/** How far down the screen the middle of the navigation bar is, px: what is under this line decides the bar's colour. */
const BAR = 32
/** `?nogl` on the URL leaves every live scene out, this one included. */
const noGL = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('nogl')

/** A repeatable number between 0 and 1 for a whole number: every doodle keeps its own pace on every visit. */
const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Where the words are, as fractions of the section: left, right, top, bottom. The mock-up had a short paragraph
 * there and the page has the whole bio, so the few pieces that lay where the longer words now run are left out.
 */
const WORDS = { left: 0.33, right: 0.745, top: 0.2, bottom: 0.7 }
const clear = (d: Doodle) => d.field === 'sky' || !(d.x > WORDS.left && d.x < WORDS.right && d.y > WORDS.top && d.y < WORDS.bottom)

const moon = DOODLES.find((d) => d.kind === 'moon')
const afloat = DOODLES.filter((d) => d.kind !== 'moon' && clear(d))

/**
 * One piece of the drawing, in its place on the page. It pops into being the
 * first time it scrolls into view (a spring that overshoots a little) and
 * from then on rides up and down at a pace of its own. The place and size are
 * the mock-up's (or, for the sheet's scribbles, wherever the mock-up was
 * empty), as fractions of the section; the motion is three nested boxes, so
 * that the placing, the pop and the bobbing never fight over one transform.
 *
 * Everything but the specks can be picked up and thrown (`data-play`: see
 * motion/play.ts): there is no gravity here, so a thrown piece sails off,
 * bounces off the edges and the moon, nudges the others aside, and stays
 * wherever it comes to rest.
 *
 * `shown` is false while the tear's stage still covers the page: nothing
 * pops until the white has cleared to show it.
 */
function Floater({ doodle, index, still, shown }: { doodle: Doodle; index: number; still: boolean; shown: boolean }) {
  const specks = doodle.kind === 'specks'
  // Large things ride further and slower than small ones; specks barely stir
  const size = Math.min(1, doodle.w / 0.1)
  const vars = {
    '--x': doodle.x,
    '--y': doodle.y,
    '--w': doodle.w,
    '--r': doodle.ratio,
    '--amp': `${(specks ? 3 : 5 + 7 * Math.sqrt(size)).toFixed(1)}px`,
    '--tilt': `${(specks ? 0 : (chance(index + 40) - 0.5) * (size > 0.6 ? 3 : 7)).toFixed(2)}deg`,
    '--dur': `${(3.4 + 3.2 * chance(index + 7) + 1.4 * size).toFixed(2)}s`,
    '--delay': `${(-7 * chance(index + 19)).toFixed(2)}s`,
  } as CSSProperties
  const picture = <img src={doodle.src} alt="" decoding="async" draggable={false} className="doodle-float" />
  return (
    <div
      className="doodle"
      data-field={doodle.field}
      data-play={specks ? undefined : ''}
      data-cursor={specks ? undefined : 'hover'}
      data-band={doodle.field === 'sky' ? undefined : doodle.y < 0.2 ? 'top' : doodle.y > 0.78 ? 'low' : 'mid'}
      style={vars}
    >
      {still ? (
        picture
      ) : !shown ? (
        <div className="size-full opacity-0">{picture}</div>
      ) : (
        <motion.div
          className="size-full"
          initial={{ scale: specks ? 0.5 : 0, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true, margin: '0px 0px -5% 0px' }}
          transition={{ type: 'spring', stiffness: specks ? 160 : 300, damping: specks ? 20 : 13, mass: 0.8, delay: 0.05 + 0.4 * chance(index + 3) }}
        >
          {picture}
        </motion.div>
      )}
    </div>
  )
}

/**
 * The white part of the page, and the way into it.
 *
 *   in    the tear in space (tear/TearStage.tsx): a rip opens across the
 *         black screen, the camera is drawn into it and its light burns out
 *         to white. Under reduced motion, without WebGL, or if the scene
 *         fails, the black simply runs into the white down a short stretch.
 *   sky   a screen of nothing but drawing. It is what the tear's white clears
 *         to show: the page comes up underneath the tear's stage while the
 *         tear is on, so that when the screen has gone white the stage is
 *         simply taken away and the doodles pop up all over the white. (The
 *         owner asked for it: that white was bare.)
 *   here  "about me", after the owner's mock-up (whitepageref.png): black
 *         ink on white, the words a third of the way across, and round them
 *         the mock-up's own drawing, lifted out piece by piece
 *         (assets-src/scripts/doodles.py) so that the planets, comets, stars
 *         and specks each pop up as the page scrolls to them and then float,
 *         with shapes from a sheet of marker doodles the owner gave filling
 *         the space the mock-up left empty. All but the specks can be picked
 *         up with the mouse and thrown: nothing here has any weight.
 *         The cat sits on the moon at the foot of it, wagging its tail and
 *         now and then licking a paw (effects/MoonCat.tsx). The headline wobbles
 *         (Aceternity's Squiggly Text), and the navigation turns black while
 *         the white is under it (motion/light.ts).
 *   out   the moon fades into a little bare white, which ends in a straight
 *         edge, and the page is black space again.
 *
 * `runIn` is handed the stretch at the top of the tear over which the page
 * turns to its dark palette (the black hole's driver times that), or null
 * while there is no tear.
 */
export function Rift({ runIn }: { runIn: Ref<HTMLDivElement> }) {
  const reduced = usePrefersReducedMotion()
  const [failed, setFailed] = useState(false)
  const live = !reduced && !noGL && !failed
  // With the tear on, the page is hidden under its stage until the screen has gone white
  const [white, setWhite] = useState(false)
  const shown = !live || white
  const lead = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLElement>(null)
  const drawing = useRef<HTMLDivElement>(null)
  const moonRef = useRef<HTMLDivElement>(null)

  // The pieces can be taken hold of and thrown. The moon is something to bounce off: its disc, in the drawing's
  // own pixels, from where its picture stands.
  useEffect(() => {
    const layer = drawing.current
    if (!layer) return
    return startPlay(layer, () => {
      const m = moonRef.current
      if (!m || !m.offsetWidth) return undefined
      return { x: m.offsetLeft + MOON_DISC.x * m.offsetWidth, y: m.offsetTop + MOON_DISC.y * m.offsetWidth, r: MOON_DISC.r * m.offsetWidth }
    })
  }, [reduced])

  // The navigation is black for as long as white is under it. The tear answers for its own flash; this answers
  // for the section, from where the white begins to its foot.
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const s = section.current?.getBoundingClientRect()
      const l = lead.current?.getBoundingClientRect()
      if (!s) return
      const from = l ? l.top + l.height * 0.62 : s.top
      setLight('rift', from <= BAR && s.bottom > BAR)
    }
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    update()
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      setLight('rift', false)
    }
  }, [live])

  const body = 'text-[0.92rem] leading-[1.85] tracking-[0.06em] text-[#62626a] lowercase'

  return (
    <>
      {live ? (
        <TearStage runIn={runIn} onFail={() => setFailed(true)} onWhite={() => setWhite(true)} />
      ) : (
        <div ref={lead} aria-hidden="true" className="rift-in h-[70lvh]" />
      )}

      {/* With the tear on, the page starts under the tear's stage: its top is at the top of the screen as the screen goes white */}
      <section
        ref={section}
        data-rift
        aria-labelledby="about-title"
        className="about-light relative overflow-clip bg-white text-[#0b0b0d]"
        style={live ? { marginTop: `${-(PIN + 1 - SECTION_AT) * 100}lvh` } : undefined}
      >
        {/* Where "About" in the navigation lands: the words, not the sky over them */}
        <div id="about" aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-(--sky) h-px" />

        {/* The drawing: the sky's pieces in the first screen, the mock-up's round the words, the moon at the foot */}
        <div ref={drawing} aria-hidden="true" className="pointer-events-none absolute inset-0">
          {afloat.map((d, i) => (
            <Floater key={i} doodle={d} index={i} still={reduced} shown={shown} />
          ))}
          {moon && (
            <motion.div
              ref={moonRef}
              className="about-moon"
              style={{ '--x': moon.x, '--w': moon.w } as CSSProperties}
              {...(reduced
                ? {}
                : {
                    initial: { y: '18%', opacity: 0 },
                    whileInView: { y: '0%', opacity: 1 },
                    viewport: { once: true, margin: '0px 0px -4% 0px' },
                    transition: { type: 'spring', stiffness: 90, damping: 16, mass: 1 },
                  })}
            >
              <img src={moon.src} alt="" decoding="async" draggable={false} />
              {/* The cat is not in the picture: it is drawn over it, so that it can wag its tail and lick its paw */}
              <MoonCat still={reduced} />
            </motion.div>
          )}
        </div>

        {/* The pointer paints on the white in black, behind the drawing and the words: they show through it in white */}
        {!reduced && <InkSheet />}

        {/* The words take the pointer only where they are: everywhere else it reaches the drawing under them */}
        <div className="pointer-events-none relative mx-auto max-w-[110rem] px-5 sm:px-8 lg:px-12">
          <div className="about-words max-w-[35rem] md:ml-[33%] [&>*]:pointer-events-auto">
            <RevealText as="p" className="text-[0.8rem] tracking-[0.22em] text-[#77777e] lowercase" text={[{ text: '/ ' }, { text: 'About', className: 'font-medium text-[#0b0b0d]' }, { text: ' me /' }]} />

            <div className="mt-5">
              {/* Aceternity's own wobble is 6 to 8px, for type twice this size: here that broke the letters up */}
              <SquigglyText as="div" className="align-top" scale={[3, 4.2]}>
                <RevealText
                  as="h2"
                  id="about-title"
                  className="font-hero text-[clamp(2.3rem,1.5rem+3.1vw,4.1rem)] leading-[1.08] tracking-[0.015em] whitespace-nowrap lowercase [font-weight:300]"
                  text={ABOUT.title}
                />
              </SquigglyText>
            </div>

            <RevealText as="p" className="mt-7 text-[clamp(1rem,0.95rem+0.25vw,1.12rem)] font-medium leading-[1.8] tracking-[0.07em] text-[#1c1c20] lowercase" text={ABOUT.intro} delay={0.1} />
            {ABOUT.body.map((p, i) => (
              <RevealText key={p} as="p" className={`${body} ${i ? 'mt-4' : 'mt-5'}`} text={p} delay={0.2 + i * 0.1} stagger={0.012} />
            ))}

            <Reveal delay={0.35} className="mt-9">
              <a
                href="#work"
                className="inline-flex min-h-12 items-center gap-3 rounded-full bg-[#0b0b0d] px-7 text-[0.84rem] font-medium tracking-[0.16em] text-white lowercase shadow-[0_10px_24px_-10px_rgb(0_0_0/0.55)] transition-transform duration-(--duration-base) ease-(--ease-glass) hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0b0b0d]"
              >
                View my work
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M4.5 11.5l7-7M5.5 4.5h6v6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  )
}
