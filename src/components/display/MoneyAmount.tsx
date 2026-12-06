import { cn } from '@/lib/cn'
import { formatTaka } from '@/lib/format'

export interface MoneyAmountProps {
  /** Integer amount in PAISA. Never a float, never taka. */
  paisa: number
  size?: 'sm' | 'md' | 'lg' | 'display'
  /** Always show two decimals — receipts and statements do. */
  showPaisa?: boolean
  /**
   * Colour the amount by what it means: an outstanding due is not the same
   * thing as an amount already paid, and a fee table is read by someone
   * scanning for the red number.
   */
  tone?: 'default' | 'due' | 'paid' | 'muted'
  className?: string
}

const SIZE_CLASSES = {
  sm: 'text-caption',
  md: 'text-body',
  lg: 'text-h2',
  display: 'text-display',
} as const

const TONE_CLASSES = {
  default: 'text-foreground',
  due: 'text-danger-foreground',
  paid: 'text-success-foreground',
  muted: 'text-foreground-muted',
} as const

/**
 * Display a money amount from integer paisa.
 *
 * plan.md §11: this FORMATS a value the backend already calculated. It never
 * computes a total, a due or a balance.
 */
export function MoneyAmount({
  paisa,
  size = 'md',
  showPaisa = false,
  tone = 'default',
  className,
}: MoneyAmountProps) {
  return (
    <span
      className={cn(
        // `tabular` so a column of fees lines up digit-for-digit.
        'tabular font-medium',
        SIZE_CLASSES[size],
        TONE_CLASSES[tone],
        className,
      )}
    >
      {formatTaka(paisa, { showPaisa })}
    </span>
  )
}
