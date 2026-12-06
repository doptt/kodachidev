import { ABOUT } from '@/content/about'
import { StarField } from '@/blackhole/StarField'
import { RevealText } from '@/components/effects/RevealText'
import { ToolOrbit } from '@/components/orbit/ToolOrbit'
import { Section, SectionHeader } from '@/components/ui/Section'

const label = 'font-mono text-[0.72rem] tracking-[0.08em] text-bh-glow'

/**
 * How I work and the tools I use. The heading stands at the top left; under
 * it, and rising past it on the right, is the orbit: a ring of light the tools
 * ride round (components/orbit/ToolOrbit.tsx, after the owner's orbitref.gif).
 * The four traits follow as a row of plain columns under hairlines, the way
 * the numbers are set further up the page. The bio and the numbers themselves
 * live in the dark above the black hole.
 *
 * It sits between the lensed sky and the moon, so it is set in the same dark:
 * `on-dark` swaps the site's periwinkle inks for the black hole's cream.
 */
export function About() {
  return (
    <div className="relative">
      <StarField seed={0x1b7d} />
      <Section id="approach" scene="blackhole" labelledBy="approach-title" className="on-dark">
        <SectionHeader
          id="approach-title"
          eyebrow={ABOUT.approach.eyebrow}
          title={ABOUT.approach.title}
          lede={ABOUT.approach.lede}
          className="relative z-10 mb-0 max-w-[27rem] md:mb-0"
        />

        {/* The ring's right-hand end rises past the heading, in the empty sky beside it */}
        <ToolOrbit className="mt-6 lg:-mt-4" />

        <div className="mt-20 md:mt-28">
          <RevealText as="p" className={label} text={ABOUT.approach.traits} />
          <ul role="list" className="mt-7 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {ABOUT.traits.map((t, i) => (
              <li key={t.title} className="border-t border-bh-accent/20 pt-6 transition-colors duration-(--duration-base) hover:border-bh-accent/60">
                <RevealText as="h3" className="text-[1.05rem] font-medium tracking-[-0.01em] text-ink" text={t.title} delay={0.1 + i * 0.07} />
                <RevealText as="p" className="mt-2.5 text-[0.9rem] leading-[1.6] text-pretty text-ink-muted" text={t.body} delay={0.22 + i * 0.07} />
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </div>
  )
}
