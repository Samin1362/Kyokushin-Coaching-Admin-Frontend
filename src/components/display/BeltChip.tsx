import { cn } from '@/lib/cn'
import { describeBelt } from '@/lib/status'

export interface BeltChipProps {
  /** Backend enum: WHITE | ORANGE | BLUE | YELLOW | GREEN | BROWN | BLACK */
  belt: string | null | undefined
  size?: 'sm' | 'md'
  className?: string
}

/**
 * A student's current belt.
 *
 * The chip itself is neutral and the belt colour lives in a dot beside the
 * label — not the other way round. A white belt on a white chip is invisible
 * (1.07:1), and orange and yellow cannot carry readable text either (2.82:1
 * and 1.70:1). Measured in plan.md §6.1.
 *
 * Every dot carries a ring for the same reason: it is what gives the white and
 * yellow markers an edge. And the label is always present, so the colour is
 * never the only thing saying which belt this is.
 */
export function BeltChip({ belt, size = 'md', className }: BeltChipProps) {
  const { label, marker } = describeBelt(belt)

  return (
    <span
      className={cn(
        /*
         * The border is load-bearing, not decoration: on a page whose
         * background is already `surface-muted` the chip's own fill matches
         * it exactly and the chip disappears. Seen in the gallery.
         */
        'inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface-muted whitespace-nowrap text-foreground',
        size === 'sm'
          ? 'px-1.5 py-0.5 text-overline uppercase'
          : 'px-2 py-1 text-caption',
        className,
      )}
    >
      <span
        className="size-2.5 shrink-0 rounded-full ring-1 ring-ink-500/25"
        style={{ backgroundColor: marker }}
        aria-hidden="true"
      />
      {label}
    </span>
  )
}
