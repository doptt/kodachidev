import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { StarField } from '@/blackhole/StarField'
import { stage } from '@/stage/stage'
import { Strands } from '@/strands/Strands'

export type BackgroundProps = {
  /** Leave the live strands out (also forced by `?nogl` in the URL, and by reduced motion). */
  still?: boolean
  /** Extra class on the root element. */
  className?: string
}

function query(name: string): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get(name)
}

function useMediaQuery(q: string): boolean {
  const [match, setMatch] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(q).matches : false))
  useEffect(() => {
    const mq = window.matchMedia(q)
    const onChange = () => setMatch(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [q])
  return match
}

/**
 * The fixed layer behind the whole page, and the home of the stage: the one
 * canvas every 3D scene on the site draws into (see src/stage). From the back:
 * black; a scatter of stars for the top of the page, which gives way to the
 * page's own stars as the nav turns to cream; the stage's canvas, visible only
 * while a scene is drawing; and the strands (src/strands), the threads of
 * light that run from the hero's figure down to "about me".
 *
 * The page used to open on a purple field drawn here (src/background's scene,
 * still in the repo, no longer shown). The top of the page is now black space,
 * after the owner's reference.
 */
export default function Background({ still, className }: BackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const plain = !!still || reducedMotion || query('nogl') !== null

  // The stage lives on this canvas for as long as the page does
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return stage.mount(canvas, { reducedMotion })
  }, [reducedMotion])

  // The stage's canvas is opaque: it is up only while one of its scenes is drawing
  const drawing = useSyncExternalStore(
    stage.subscribe,
    () => stage.active !== null,
    () => false,
  )

  return (
    <div className={className} style={rootStyle} aria-hidden="true" data-bg-mode="still">
      <StarField seed={0x1d0c} className="stars-top" vars="theme" />
      <canvas ref={canvasRef} data-stage style={{ ...canvasStyle, opacity: drawing ? 1 : 0 }} />
      {!plain && <Strands />}
    </div>
  )
}

/**
 * A soft radial darkening sections can drop behind text for readability.
 * Positioned absolutely inside a `position: relative` parent.
 */
export function BgScrim({ strength = 0.55, className, style }: { strength?: number; className?: string; style?: CSSProperties }) {
  return (
    <div
      aria-hidden="true"
      className={className}
      style={{
        position: 'absolute',
        inset: '-20%',
        pointerEvents: 'none',
        background: `radial-gradient(ellipse 60% 55% at 50% 50%, rgba(5,6,26,${strength}) 0%, rgba(5,6,26,${strength * 0.6}) 45%, rgba(5,6,26,0) 75%)`,
        ...style,
      }}
    />
  )
}

// As tall as the window at its tallest (lvh), not as it is this moment. On a desktop the two are the
// same. On a phone the window grows and shrinks as the browser's bars slide away and back during a
// scroll: following that would resize the canvas, and re-make every scene's render targets, in the
// middle of the scroll, and would put the scenes out of step with the pinned stages laid over them,
// which are one lvh tall as well.
const rootStyle: CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  height: '100lvh',
  zIndex: -10,
  pointerEvents: 'none',
  overflow: 'hidden',
  background: '#000',
  contain: 'strict',
}

const canvasStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  display: 'block',
  transition: 'opacity 600ms ease-out',
  willChange: 'opacity',
}
