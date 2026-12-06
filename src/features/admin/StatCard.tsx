import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

import { CountUp } from '@/components/display'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import { formatCount, formatTaka } from '@/lib/format'

export interface StatCardProps {
  label: string
  /** Integer paisa when `money`, otherwise a plain count. */
  value: number
  money?: boolean
  icon: LucideIcon
  hint?: string
  /** Makes the whole card a link — used by the pending-verification count. */
  to?: string
  tone?: 'default' | 'due' | 'attention'
  className?: string
}

const TONE = {
  default: 'text-foreground',
  due: 'text-danger-foreground',
  attention: 'text-info-foreground',
} as const

export function StatCard({
  label,
  value,
  money,
  icon: Icon,
  hint,
  to,
  tone = 'default',
  className,
}: StatCardProps) {
  /*
   * `formatTaka`, not a hand-rolled split: the first version printed ৳4400
   * while the card beside it printed ৳5,100, because only one of them grouped
   * its thousands. Money is formatted in exactly one place.
   *
   * Rounded to whole taka so the count-up never flashes stray paisa.
   */
  const format = money
    ? (next: number) => formatTaka(Math.round(next / 100) * 100)
    : (next: number) => formatCount(Math.round(next))

  const body = (
    <CardContent className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-caption text-foreground-muted">{label}</span>
        <Icon className="size-4 shrink-0 text-foreground-muted" aria-hidden="true" />
      </div>
      <CountUp
        value={value}
        format={format}
        className={cn('block tabular text-h2', TONE[tone])}
      />
      {hint ? <p className="text-caption text-foreground-muted">{hint}</p> : null}
    </CardContent>
  )

  if (to) {
    return (
      <Card
        className={cn(
          'transition-colors hover:border-primary hover:bg-surface-muted',
          className,
        )}
      >
        {/* The whole card is the target, so the hit area matches what looks
            clickable rather than being a link buried in the corner. */}
        <Link to={to} className="block rounded-xl">
          {body}
        </Link>
      </Card>
    )
  }

  return <Card className={className}>{body}</Card>
}
