import { useEffect, useRef, type ComponentPropsWithoutRef, type RefObject } from 'react'
import { useMediaQuery, usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'

/** How far outside the button's edge the pointer starts to pull it, in px. */
const ZONE = 64
/** The furthest the button is pulled, in px. */
const MAX = 13
/** How much it swells while the pointer has hold of it. */
const GROW = 1.03
/** The spring it moves on: quick to answer the pointer, a little bounce as it lets go. */
const SPRING = { stiffness: 300, damping: 24, mass: 0.6 }

/**
 * The magnetic pull of the owner's Kyvora buttons (their Button.tsx, shown to
 * me in a screen recording): a pointer near the button's edge draws it toward
 * itself and swells it by 3%, on a spring, and it springs home when the pointer
 * leaves. Kyvora's reach is 48px and its pull 8px; the owner asked for these to
 * go a little further here, so they are 64px and 13px.
 *
 * Only the element's transform is written, in one animation frame that runs
 * while the button is away from rest and stops when it settles. Listening is
 * on only while the button is on screen.
 */
export function useMagnetic(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const node = ref.current
    if (!enabled || !node) return

    const pos = { x: 0, y: 0, s: 1 }
    const vel = { x: 0, y: 0, s: 0 }
    const target = { x: 0, y: 0, s: 1 }
    const pointer = { x: -9999, y: -9999 }
    let aim = false
    let raf = 0
    let last = 0

    /** Where the pointer is against the button as it would sit at rest, and so where it should be pulled to. */
    const retarget = () => {
      const r = node.getBoundingClientRect()
      // Take our own pull and swell back out of the measurement
      const w = r.width / pos.s
      const h = r.height / pos.s
      const cx = r.left + r.width / 2 - pos.x
      const cy = r.top + r.height / 2 - pos.y
      const dx = pointer.x - cx
      const dy = pointer.y - cy
      const inside = Math.abs(dx) < w / 2 + ZONE && Math.abs(dy) < h / 2 + ZONE
      target.x = inside ? Math.max(-MAX, Math.min(MAX, (dx / (w / 2 + ZONE)) * MAX)) : 0
      target.y = inside ? Math.max(-MAX, Math.min(MAX, (dy / (h / 2 + ZONE)) * MAX)) : 0
      target.s = inside ? GROW : 1
    }

    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016)
      last = now
      if (aim) {
        aim = false
        retarget()
      }
      let resting = true
      for (const k of ['x', 'y', 's'] as const) {
        const force = -SPRING.stiffness * (pos[k] - target[k]) - SPRING.damping * vel[k]
        vel[k] += (force / SPRING.mass) * dt
        pos[k] += vel[k] * dt
        const eps = k === 's' ? 0.0005 : 0.01
        if (Math.abs(vel[k]) > eps || Math.abs(pos[k] - target[k]) > eps) resting = false
      }
      if (resting) {
        pos.x = target.x
        pos.y = target.y
        pos.s = target.s
        vel.x = vel.y = vel.s = 0
      }
      node.style.transform =
        pos.x === 0 && pos.y === 0 && pos.s === 1 ? '' : `translate3d(${pos.x.toFixed(2)}px, ${pos.y.toFixed(2)}px, 0) scale(${pos.s.toFixed(4)})`
      raf = resting && !aim ? 0 : requestAnimationFrame(step)
    }
    const kick = () => {
      aim = true
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(step)
      }
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      pointer.x = e.clientX
      pointer.y = e.clientY
      kick()
    }
    const onGone = () => {
      pointer.x = pointer.y = -9999
      kick()
    }

    let listening = false
    const listen = (on: boolean) => {
      if (on === listening) return
      listening = on
      if (on) {
        window.addEventListener('pointermove', onMove, { passive: true })
        // The page moving under a still pointer changes what it is over, too
        window.addEventListener('scroll', kick, { passive: true })
        document.documentElement.addEventListener('pointerleave', onGone)
      } else {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('scroll', kick)
        document.documentElement.removeEventListener('pointerleave', onGone)
        onGone()
      }
    }
    const io = new IntersectionObserver(([entry]) => listen(entry.isIntersecting), { rootMargin: `${ZONE}px` })
    io.observe(node)

    return () => {
      io.disconnect()
      listen(false)
      cancelAnimationFrame(raf)
      node.style.transform = ''
    }
  }, [ref, enabled])
}

/** The arrow of "Explore work": on hover it leaves up and to the right as another comes in from below-left. */
function ArrowSwap() {
  const arrow = (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M4 12 12 4M5.5 4H12v6.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
  return (
    <span aria-hidden="true" className="cta-arrow">
      {arrow}
      {arrow}
    </span>
  )
}

export type MagneticLinkProps = ComponentPropsWithoutRef<'a'> & {
  /** A trailing arrow that swaps itself on hover. */
  arrow?: boolean
}

/**
 * A link drawn as a button that answers the pointer the way the owner's Kyvora
 * buttons do: it is pulled toward a pointer that comes near (useMagnetic), a
 * band of light sweeps across it as the pointer arrives, its arrow swaps, and
 * it gives a little when pressed. The look (the pill, its colours) is the
 * caller's class; the sweep, arrow and press are `.cta-*` in styles/index.css.
 *
 * The pull is for a mouse or trackpad only, and is off under reduced motion,
 * where the sweep is hidden too.
 */
export function MagneticLink({ arrow, className, children, ...rest }: MagneticLinkProps) {
  const ref = useRef<HTMLAnchorElement>(null)
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)')
  const reduced = usePrefersReducedMotion()
  useMagnetic(ref, fine && !reduced)

  return (
    <a ref={ref} {...rest} className={cn('cta', className)}>
      <span aria-hidden="true" className="cta-sweep" />
      <span className="cta-label">
        {children}
        {arrow && <ArrowSwap />}
      </span>
    </a>
  )
}
