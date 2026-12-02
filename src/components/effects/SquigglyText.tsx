import { useId, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { motion, useInView, useTime, useTransform } from 'motion/react'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'

export type SquigglyTextProps = {
  /** The text (or any node) to make wobble. */
  children: ReactNode
  className?: string
  style?: CSSProperties
  /** How many different wobbles it cycles through. */
  steps?: number
  /** Milliseconds between one wobble and the next. */
  stepDuration?: number
  /** How far the wobble pushes the ink, px: one number, or a pair it alternates between. */
  scale?: number | [number, number]
  /** How fine the wobble is (the turbulence's base frequency). */
  baseFrequency?: number
  /** How many layers of turbulence. */
  numOctaves?: number
  /** The element the wrapper is. */
  as?: 'span' | 'div'
}

/** The wobble itself: a wrapper whose filter is swapped for the next one every few frames. */
function Wobble({ filters, stepDuration, className, style, as, children }: { filters: string[]; stepDuration: number; className?: string; style?: CSSProperties; as: 'span' | 'div'; children: ReactNode }) {
  const time = useTime()
  const filter = useTransform(time, (t) => filters[Math.floor(t / stepDuration) % filters.length])
  const Wrapper = as === 'div' ? motion.div : motion.span
  return (
    <Wrapper style={{ ...style, filter }} className={className}>
      {children}
    </Wrapper>
  )
}

/**
 * Squiggly Text, from Aceternity UI (ui.aceternity.com/components/squiggly-text,
 * by Manu Arora): text that wobbles as if it were drawn again by hand a dozen
 * times a second. A handful of SVG filters, each a different patch of
 * turbulence pushing the ink a few pixels out of place, are swapped on the
 * wrapper in turn.
 *
 * Brought over as it is, with two things added for this site: it only runs
 * while it is on screen (the original's clock ticks for as long as the page
 * is open), and under reduced motion the text simply stands still.
 */
export function SquigglyText({ children, steps = 5, stepDuration = 80, scale = [6, 8], baseFrequency = 0.02, numOctaves = 3, as = 'span', className, style }: SquigglyTextProps) {
  const reduced = usePrefersReducedMotion()
  const root = useRef<HTMLElement>(null)
  const inView = useInView(root, { margin: '10% 0px' })
  // useId's colons and underscores are not valid in a url(#...) reference
  const id = useId().replace(/[:_]/g, '')
  const filters = useMemo(() => Array.from({ length: steps }, (_, i) => `url(#squiggly-${id}-${i})`), [steps, id])
  const scaleAt = (i: number) => (Array.isArray(scale) ? scale[i % scale.length] : scale)
  const Tag = as

  return (
    <Tag ref={root as never} className={cn('relative inline-block', className)}>
      <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden" xmlns="http://www.w3.org/2000/svg">
        <defs>
          {Array.from({ length: steps }, (_, i) => (
            <filter id={`squiggly-${id}-${i}`} key={i}>
              <feTurbulence baseFrequency={baseFrequency} numOctaves={numOctaves} result="noise" seed={i} />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale={scaleAt(i)} />
            </filter>
          ))}
        </defs>
      </svg>
      {reduced || !inView ? (
        <Tag className="inline-block" style={style}>
          {children}
        </Tag>
      ) : (
        <Wobble filters={filters} stepDuration={stepDuration} className="inline-block" style={style} as={as}>
          {children}
        </Wobble>
      )}
    </Tag>
  )
}
