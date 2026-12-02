import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'

/** The one sentence. Words written together (a word and its full stop) never wrap apart. */
const WORDS: readonly { text: string; stop?: boolean }[] = [
  { text: 'The' },
  { text: 'best' },
  { text: 'website' },
  { text: 'is' },
  { text: 'the' },
  { text: 'one' },
  { text: 'nobody' },
  { text: 'has' },
  { text: 'to' },
  { text: 'think' },
  { text: 'about', stop: true },
]

/** The share of the section's scroll over which the sentence comes in; the rest it is held, whole. */
const SPAN = 0.66
/** How many words are on their way in at once. */
const OVERLAP = 3.4

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

/**
 * One word of the sentence. Before its turn it is not there; it begins as a
 * smear of light, a little low, and over its stretch of the scroll it comes
 * up into place and into focus. The hero's headline melts as it leaves; this is the same light
 * gathering again.
 */
function Word({ progress, index, text, stop }: { progress: MotionValue<number>; index: number; text: string; stop?: boolean }) {
  const from = (SPAN * index) / (WORDS.length - 1 + OVERLAP)
  const to = (SPAN * (index + OVERLAP)) / (WORDS.length - 1 + OVERLAP)
  const t = useTransform(progress, (p) => smooth((p - from) / (to - from)))
  const opacity = useTransform(t, (v) => v)
  const y = useTransform(t, (v) => `${(0.22 * (1 - v)).toFixed(4)}em`)
  // Taken off altogether once the word has landed, so settled text is crisp and costs nothing
  const filter = useTransform(t, (v) => (v > 0.995 ? 'none' : `blur(${(0.11 * (1 - v)).toFixed(4)}em)`))
  return (
    <motion.span className="inline-block whitespace-nowrap" style={{ opacity, y, filter }}>
      <span className="text-silver">{text}</span>
      {stop && <span className="text-periwinkle-300">.</span>}
    </motion.span>
  )
}

/**
 * After the hero: one sentence, set large, alone on the black. The page holds
 * still for it (a pinned screen in a taller stretch) and the scroll brings it
 * in a word at a time, each word gathering out of a blur as the strands run
 * down behind it. Under reduced motion it is simply there, a screen tall.
 */
export function Statement() {
  const reduced = usePrefersReducedMotion()
  const section = useRef<HTMLElement>(null)
  // From the sentence coming up into the lower part of the screen, to the end of the pin
  const { scrollYProgress } = useScroll({ target: section, offset: ['start 0.3', 'end end'] })

  const line =
    'font-hero max-w-[15ch] text-[min(11.5vw,4.5rem)] leading-[1.04] tracking-[-0.032em] text-balance [font-weight:240] md:text-[clamp(3.5rem,min(0.6rem+7.4vw,15.5svh),8.75rem)] md:leading-[1.02]'

  return (
    <section
      ref={section}
      data-bg-scene="build"
      aria-label="The whole idea"
      className={cn('relative', reduced ? 'min-h-svh' : 'h-[230lvh] md:h-[210lvh]')}
    >
      <div className={cn('flex min-h-svh items-center', !reduced && 'sticky top-0 h-svh')}>
        <div className="mx-auto w-full max-w-[110rem] px-5 sm:px-8 lg:px-[5.25vw]">
          <p className={line}>
            {WORDS.map((word, i) =>
              reduced ? (
                <span key={i}>
                  <span className="text-silver">{word.text}</span>
                  {word.stop && <span className="text-periwinkle-300">.</span>}{' '}
                </span>
              ) : (
                <span key={i}>
                  <Word progress={scrollYProgress} index={i} text={word.text} stop={word.stop} />{' '}
                </span>
              ),
            )}
          </p>
        </div>
      </div>
    </section>
  )
}
