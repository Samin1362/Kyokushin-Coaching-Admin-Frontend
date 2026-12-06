import { cn } from '@/lib/cn'
import { formatBillingMonth, formatBillingMonthShort } from '@/lib/datetime'

export interface MonthLabelProps {
  year: number
  /** 1-12. Not the 0-indexed value Date uses. */
  month: number
  /** `short` is for table columns; `long` for receipts and headings. */
  variant?: 'long' | 'short'
  className?: string
}

/**
 * A billing month.
 *
 * The unit of billing in this system is a month, not a date range (plan.md
 * §11), so it gets its own component rather than being formatted ad hoc at
 * every call site. `<time>` carries the machine-readable value.
 */
export function MonthLabel({
  year,
  month,
  variant = 'long',
  className,
}: MonthLabelProps) {
  const period = { year, month }
  const text =
    variant === 'short' ? formatBillingMonthShort(period) : formatBillingMonth(period)

  return (
    <time
      dateTime={`${year}-${String(month).padStart(2, '0')}`}
      className={cn('whitespace-nowrap', className)}
    >
      {text}
    </time>
  )
}
