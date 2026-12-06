/**
 * Date and month display.
 *
 * The school is in one place, in one timezone, so this deliberately does NOT
 * pull in `date-fns-tz`. Admission dates, payment dates and billing months are
 * calendar values, not instants: a payment made on 5 September is on
 * 5 September for everyone who will ever look at it.
 *
 * The billing period is a MONTH, not a date range (plan.md §11).
 */

import { format, formatDistanceToNowStrict, isValid, parseISO } from 'date-fns'

const DATE_FORMAT = 'dd MMM yyyy'
const DATE_TIME_FORMAT = 'dd MMM yyyy, HH:mm'
const PRECISE_FORMAT = 'dd MMM yyyy, HH:mm:ss'

export const EM_DASH = '—'

function toDate(value: string | Date): Date | null {
  const date = typeof value === 'string' ? parseISO(value) : value
  return isValid(date) ? date : null
}

export function formatDate(
  value: string | Date | null | undefined,
  fallback: string = EM_DASH,
): string {
  if (value == null) return fallback
  const date = toDate(value)
  return date ? format(date, DATE_FORMAT) : fallback
}

export function formatDateTime(
  value: string | Date | null | undefined,
  fallback: string = EM_DASH,
): string {
  if (value == null) return fallback
  const date = toDate(value)
  return date ? format(date, DATE_TIME_FORMAT) : fallback
}

/** With seconds — for an audit trail, where the order of two events matters. */
export function formatPrecise(
  value: string | Date | null | undefined,
  fallback: string = EM_DASH,
): string {
  if (value == null) return fallback
  const date = toDate(value)
  return date ? format(date, PRECISE_FORMAT) : fallback
}

/**
 * "3 hours ago".
 *
 * Never the only thing on screen: `DateTime` always keeps the absolute value
 * reachable, because a relative time is useless in a payment record.
 */
export function formatRelative(
  value: string | Date | null | undefined,
  fallback: string = EM_DASH,
): string {
  if (value == null) return fallback
  const date = toDate(value)
  return date ? formatDistanceToNowStrict(date, { addSuffix: true }) : fallback
}

/* -------------------------------------------------------------------------
 * Billing months
 *
 * A fee period is identified by (year, month) — month is 1-12, NOT the
 * 0-indexed value JavaScript's Date uses. Every boundary in this file converts
 * explicitly, so an off-by-one cannot leak into a bill.
 * ---------------------------------------------------------------------- */

export interface BillingMonth {
  readonly year: number
  readonly month: number
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? EM_DASH
}

/** "September 2026" — the label on a receipt and a fee row. */
export function formatBillingMonth({ year, month }: BillingMonth): string {
  return `${monthName(month)} ${year}`
}

/** "Sep 2026" — the compact form for table columns. */
export function formatBillingMonthShort({ year, month }: BillingMonth): string {
  return `${monthName(month).slice(0, 3)} ${year}`
}

/** Sortable key, e.g. 2026-09. Also what an API path segment uses. */
export function billingMonthKey({ year, month }: BillingMonth): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function currentBillingMonth(now: Date = new Date()): BillingMonth {
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

/** Compare two billing months. Negative when `a` is earlier. */
export function compareBillingMonths(a: BillingMonth, b: BillingMonth): number {
  return a.year === b.year ? a.month - b.month : a.year - b.year
}

/** Step a billing month forward or backward, rolling the year correctly. */
export function addMonths({ year, month }: BillingMonth, delta: number): BillingMonth {
  const zeroBased = year * 12 + (month - 1) + delta
  return {
    year: Math.floor(zeroBased / 12),
    month: (((zeroBased % 12) + 12) % 12) + 1,
  }
}
