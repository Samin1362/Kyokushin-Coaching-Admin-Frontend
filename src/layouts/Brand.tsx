import { cn } from '@/lib/cn'

/**
 * The school mark.
 *
 * An inline SVG, not an image file: it is two shapes, it must recolour with
 * the surface it sits on, and a request for a ring and a triangle is a request
 * not worth making.
 *
 * The composition — a triangle framing a circle — is a deliberate abstraction
 * of the kanku, the hands raised to frame the sun. The real kanku is the
 * organisation's mark; this is a school's own badge and does not copy it.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn('size-7 shrink-0', className)}
      aria-hidden="true"
      focusable="false"
    >
      {/*
       * Stroke only, in currentColor, so one mark works on the dark shell and
       * on white without a second asset or a knocked-out background colour.
       *
       * Drawn at three sizes before being chosen: a filled triangle over a
       * ring collapsed into a featureless blob at 28px, and a ring with a bar
       * through it read as a prohibition sign.
       */}
      <path
        d="M16 3.5 L28 25 H4 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle
        cx="16"
        cy="16.5"
        r="5.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
      />
    </svg>
  )
}

export function BrandWordmark({
  suffix,
  className,
  muted,
}: {
  suffix?: string
  className?: string
  muted?: string
}) {
  return (
    <span className={cn('truncate text-h4', className)}>
      Kyokushin
      {suffix ? <span className={cn('font-normal', muted)}> {suffix}</span> : null}
    </span>
  )
}
