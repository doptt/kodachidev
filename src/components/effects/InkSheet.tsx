import { useEffect, useRef } from 'react'
import { addInk } from '@/motion/ink'
import { cn } from '@/lib/cn'

/**
 * A sheet over the whole of its (positioned) parent, of which only the
 * pointer's tail of paint is ever seen (motion/ink.ts): the pointer paints
 * behind whatever is in that parent (styles/index.css, "The pointer's
 * paint"). `gold` is the glowing light of the big headline, for black space,
 * and must come before what it is to lie under; otherwise the paint is black,
 * for the white page, where what it passes behind shows through it in white.
 */
export function InkSheet({ gold, className }: { gold?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => (ref.current ? addInk(ref.current) : undefined), [])
  return (
    <div aria-hidden="true" className={cn('ink-sheet', gold && 'ink-sheet-gold', className)}>
      <div ref={ref} className="ink-paint" />
    </div>
  )
}
