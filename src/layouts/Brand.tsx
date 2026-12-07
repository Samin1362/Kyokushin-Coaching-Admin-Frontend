import { KANKU_PATH, KANKU_VIEWBOX } from '@/components/brand/kanku'
import { cn } from '@/lib/cn'

/**
 * The school mark — the IKO kanku, the same emblem that heads the paper
 * receipt.
 *
 * It used to be an abstraction: a triangle framing a circle, drawn here
 * because the real mark was only available as an opaque JPEG. It is not any
 * more — `components/brand/marks.ts` holds a traced vector of it, and a
 * school's own badge standing in for the real emblem while the real emblem
 * sits on the receipt two clicks away is a difference nobody wants to
 * explain.
 *
 * `currentColor`, so one mark works on the dark sidebar and on white without
 * a second asset.
 */
export function BrandMark({ className }: { className?: string }) {
  /*
   * `size-7` sets BOTH axes, and the kanku is 1000×910 — not square. Height
   * alone, with the width following, or it is squashed by 9%: subtle enough
   * to survive review and obvious once seen beside the receipt.
   *
   * The path is imported straight from `kanku.ts` rather than through the
   * `Kanku` component, so the shell's bundle never reaches the module that
   * holds the 16 kB kanji.
   */
  return (
    <svg
      viewBox={KANKU_VIEWBOX}
      className={cn('h-7 w-auto shrink-0', className)}
      aria-hidden="true"
      focusable="false"
    >
      <path d={KANKU_PATH} fill="currentColor" />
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
  if (!suffix) {
    return <span className={cn('truncate text-h4', className)}>Kyokushin</span>
  }

  return (
    <span className={cn('flex min-w-0 flex-col leading-tight', className)}>
      <span className="truncate text-h4">Kyokushin</span>
      <span className={cn('truncate text-caption font-normal', muted)}>{suffix}</span>
    </span>
  )
}
