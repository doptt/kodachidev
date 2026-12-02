import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { cn } from '@/lib/cn'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { SoundToggle } from '@/sound/SoundToggle'

// As in the owner's reference: three links. "What I build" is one scroll below the top and has no link of its own.
const links = [
  { label: 'Work', href: '#work' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
]

/**
 * The navigation, after the owner's reference (uiref.png): a bar across the
 * top of the screen with the name spaced wide on the left, three small
 * tracked links on the right, the sound switch and an accent dot. It has no
 * backing and no hairline: the text and icons float on the page. Its accent turns from periwinkle to cream as the page does (.nav-vars),
 * it turns black over the one white stretch of the page (data-light-ink, see motion/light.ts),
 * and it goes down with the black hole's fall (.bh-dims). On phones the links
 * move into a full-screen menu.
 */
export function Nav() {
  const [condensed, setCondensed] = useState(false)
  const [open, setOpen] = useState(false)
  const reduced = usePrefersReducedMotion()
  const { scrollY } = useScroll()
  const menuId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const firstLinkRef = useRef<HTMLAnchorElement>(null)

  useMotionValueEvent(scrollY, 'change', (y) => setCondensed(y > 32))

  // Escape closes; focus moves into the menu and back to the trigger
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = window.setTimeout(() => firstLinkRef.current?.focus(), 30)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      window.clearTimeout(t)
      buttonRef.current?.focus()
    }
  }, [open])

  // Close on resize up to desktop
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)')
    const onChange = () => mql.matches && setOpen(false)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  const ease = [0.32, 0.72, 0, 1] as const

  return (
    <header data-bh-vars="theme dim" className="nav-vars pointer-events-none fixed inset-x-0 top-0 z-50">
      <div data-light-ink={open ? undefined : ''} className="nav-bar bh-dims pointer-events-auto relative">
        <nav
          aria-label="Main"
          className={cn(
            'relative flex items-center justify-between gap-4 px-5 transition-[height] duration-(--duration-base) ease-(--ease-glass) sm:px-8 lg:px-[3.8vw]',
            condensed ? 'h-14' : 'h-16 md:h-[4.6rem]',
          )}
        >
          <a href="#top" className="nav-wordmark flex min-h-11 items-center text-ink focus-ring" aria-label="kodachi.dev, back to the top">
            Kodachi
          </a>

          <div className="flex items-center gap-2 md:gap-7">
            <ul className="hidden items-center gap-3 md:flex lg:gap-6" role="list">
              {links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="nav-link inline-flex min-h-11 items-center px-3 focus-ring">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
            <SoundToggle />
            <span aria-hidden="true" className="nav-dot hidden md:block" />

            <button
              ref={buttonRef}
              type="button"
              className="grid size-11 place-items-center rounded-pill text-ink md:hidden focus-ring"
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((o) => !o)}
            >
              <span className="relative block h-3.5 w-5" aria-hidden="true">
                <span
                  className={cn(
                    'absolute left-0 top-0 h-px w-full bg-current transition-transform duration-(--duration-base) ease-(--ease-glass)',
                    open && 'translate-y-[6.5px] rotate-45',
                  )}
                />
                <span
                  className={cn(
                    'absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current transition-opacity duration-(--duration-fast)',
                    open && 'opacity-0',
                  )}
                />
                <span
                  className={cn(
                    'absolute bottom-0 left-0 h-px w-full bg-current transition-transform duration-(--duration-base) ease-(--ease-glass)',
                    open && '-translate-y-[6.5px] -rotate-45',
                  )}
                />
              </span>
            </button>
          </div>
        </nav>
      </div>

      {/* Full-screen glass menu (phones) */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="menu"
            id={menuId}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="pointer-events-auto fixed inset-0 z-40 flex flex-col px-5 pb-8 pt-24 md:hidden"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.3, ease }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-black/80 backdrop-blur-2xl backdrop-saturate-150"
              onClick={() => setOpen(false)}
            />
            <motion.ul
              role="list"
              className="flex flex-col gap-1"
              initial={reduced ? false : { y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.4, ease, delay: 0.05 }}
            >
              {links.map((l, i) => (
                <li key={l.href}>
                  <a
                    ref={i === 0 ? firstLinkRef : undefined}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-14 items-center rounded-glass-sm px-3 font-bar text-[2rem] font-light tracking-tight text-ink focus-ring"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </motion.ul>
            <p className="label-mono mt-auto text-center">Noah, web developer</p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
