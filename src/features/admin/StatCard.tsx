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
  /** Makes the whole card a link, hit area and all. */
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

  /*
   * Tighter on a phone, where these sit two across in ~155px.
   *
   * `text-h2` at that width pushed "৳4,400" to the edge of its card and
   * wrapped the longer labels to three lines. The figure stays the biggest
   * thing in the card at either size — it is what the card is for — but it
   * does not have to be the same size on a phone as on a 27" monitor.
   */
  const body = (
    <CardContent className="space-y-1.5 py-1 sm:space-y-2 sm:py-0">
      <div className="flex items-start justify-between gap-2">
        <span className="text-caption text-foreground-muted">{label}</span>
        <Icon
          /* Hidden at 2-up: at this width the icon was taking room from the
           * label, and it labels nothing the words do not already say. */
          className="hidden size-4 shrink-0 text-foreground-muted sm:block"
          aria-hidden="true"
        />
      </div>
      <CountUp
        value={value}
        format={format}
        className={cn('block tabular text-h3 sm:text-h2', TONE[tone])}
      />
      {hint ? (
        <p className="text-caption text-foreground-muted">{hint}</p>
      ) : null}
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
