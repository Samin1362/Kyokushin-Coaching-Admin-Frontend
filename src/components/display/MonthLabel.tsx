import { chargeName, chargeNameShort } from '@/lib/charge'
import type { Charge } from '@/types/domain'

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

/**
 * A charge's name, as a month when it is one.
 *
 * A monthly fee keeps its `<time dateTime="2026-01">`, which is what makes
 * the ledger machine-readable and reads correctly to a screen reader. A belt
 * test fee is not a date and must not pretend to be one, so it renders as
 * plain text — wrapping "Belt test fee" in a `<time>` would be a lie the
 * markup tells on every row.
 */
export function ChargeLabel({
  charge,
  variant = 'long',
  className,
}: {
  charge: Pick<Charge, 'type' | 'label' | 'year' | 'month'>
  variant?: 'long' | 'short'
  className?: string
}) {
  if (charge.type === 'MONTHLY' && charge.year !== null && charge.month !== null) {
    return (
      <MonthLabel
        year={charge.year}
        month={charge.month}
        variant={variant}
        {...(className === undefined ? {} : { className })}
      />
    )
  }

  const text = variant === 'short' ? chargeNameShort(charge) : chargeName(charge)
  return <span className={className}>{text}</span>
}
