import { useEffect } from 'react'
import Background from '@/background/Background'
import { usePrefersReducedMotion } from '@/hooks/useMediaQuery'
import { runIntro, useIntroPhase } from '@/motion/intro'
import { startScroll } from '@/motion/scroll'
import { Nav } from '@/components/layout/Nav'
import { Footer } from '@/components/layout/Footer'
import { ScrollRail } from '@/components/layout/ScrollRail'
import { CursorCircle } from '@/components/effects/CursorCircle'
import { Hero } from '@/sections/Hero'
import { TouchRipple } from '@/components/effects/TouchRipple'
import { DebugReadout } from '@/components/dev/DebugReadout'
import { Work } from '@/sections/Work'
import { About } from '@/sections/About'
import { Contact } from '@/sections/Contact'

/** `?debug` puts a readout of what the graphics are doing on the page (see DebugReadout). */
const debug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')

export default function App() {
  const reduced = usePrefersReducedMotion()
  // Smooth wheel scrolling for the whole page (off under reduced motion)
  useEffect(() => startScroll({ reducedMotion: reduced }), [reduced])
  // The preloader: the hero is mounted afresh as it lifts, so its entrance plays as it is uncovered
  useEffect(runIntro, [])
  const held = useIntroPhase() === 'loading'

  return (
    <>
      <Background />
      <Nav />
      <ScrollRail />
      <CursorCircle />
      <TouchRipple />
      <main>
        <Hero key={held ? 'held' : 'live'} />
        {/* Where "What I build" stood (src/sections/Build.tsx): its space, held empty while its replacement is decided */}
        <div aria-hidden="true" data-bg-scene="build" className="h-[220lvh] md:h-[160lvh] lg:h-[130lvh]" />
        <Work />
        <About />
        <Contact />
      </main>
      <Footer />
      {debug && <DebugReadout />}
    </>
  )
}
