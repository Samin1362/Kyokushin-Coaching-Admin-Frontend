import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'
import {
  EM_DASH,
  formatDate,
  formatDateTime,
  formatPrecise,
  formatRelative,
} from '@/lib/datetime'

export interface DateTimeProps {
  value: string | Date | null | undefined
  /** `datetime` includes the time; `date` is day-only; `precise` adds seconds. */
  variant?: 'datetime' | 'date' | 'precise'
  /** Show "3 hours ago" instead, with the absolute value in the tooltip. */
  relative?: boolean
  className?: string
}

/**
 * The single timestamp renderer.
 *
 * One format everywhere. The absolute value is always reachable — a relative
 * time is never the only thing on screen, because "3 hours ago" is useless on
 * a payment record someone is reconciling.
 *
 * No timezone prop, unlike the reference console: this school is in one place,
 * and a payment made on 5 September is on 5 September for everyone who will
 * ever look at it (see `lib/datetime.ts`).
 */
export function DateTime({
  value,
  variant = 'datetime',
  relative = false,
  className,
}: DateTimeProps) {
  if (value == null) {
    return <span className={cn('text-foreground-subtle', className)}>{EM_DASH}</span>
  }

  const absolute =
    variant === 'date'
      ? formatDate(value)
      : variant === 'precise'
        ? formatPrecise(value)
        : formatDateTime(value)

  const iso = value instanceof Date ? value.toISOString() : value

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time dateTime={iso} className={cn('cursor-help tabular', className)}>
          {relative ? formatRelative(value) : absolute}
        </time>
      </TooltipTrigger>
      <TooltipContent>{relative ? absolute : formatRelative(value)}</TooltipContent>
    </Tooltip>
  )
}
