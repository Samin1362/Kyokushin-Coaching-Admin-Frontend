import { useEffect, useRef, useState } from 'react'

import { usePrefersReducedMotion } from '@/lib/hooks/useBreakpoint'

export interface CountUpProps {
  value: number
  /** Formats the interpolated value. Defaults to a plain integer. */
  format?: (value: number) => string
  durationMs?: number
  className?: string
}

/* Matches the page-entrance easing in tokens.css. */
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

/**
 * Count a figure up on first paint.
 *
 * ONCE, on mount — not on every change. A KPI that re-animates whenever its
 * query refetches turns a quiet background refresh into motion the operator
 * has to look at, and a dashboard that twitches is a dashboard people stop
 * watching. Later changes are set directly.
 *
 * The final value is rendered immediately under `prefers-reduced-motion`, and
 * is always what screen readers announce — the intermediate numbers are never
 * true, so they are hidden from the accessibility tree.
 */
export function CountUp({
  value,
  format = (next) => String(Math.round(next)),
  durationMs = 600,
  className,
}: CountUpProps) {
  const reducedMotion = usePrefersReducedMotion()
  const [displayed, setDisplayed] = useState(reducedMotion ? value : 0)
  const animated = useRef(false)

  useEffect(() => {
    if (reducedMotion || animated.current) {
      setDisplayed(value)
      return
    }
    animated.current = true

    const start = performance.now()
    let frame = 0

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs)
      setDisplayed(value * easeOutCubic(progress))
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)

    return () => cancelAnimationFrame(frame)
  }, [value, durationMs, reducedMotion])

  return (
    <span className={className}>
      {/* The animating text is decorative; the real figure is announced. */}
      <span aria-hidden="true">{format(displayed)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}
