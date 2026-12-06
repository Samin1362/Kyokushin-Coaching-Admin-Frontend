/**
 * Integer-safe display formatters.
 *
 * plan.md §11: every fee, payment and due is an INTEGER NUMBER OF PAISA.
 * These functions FORMAT values — they never do arithmetic on them and never
 * route one through floating point. ESLint bans `parseFloat` in this package
 * for the same reason.
 *
 * Conversion from paisa to taka is string manipulation, not division, so a
 * large ledger total cannot lose a paisa on its way to the screen.
 */

/** Taka has 100 paisa. The system stores paisa and displays taka. */
const PAISA_PER_TAKA_DIGITS = 2

export const TAKA_SIGN = '৳'

/**
 * Convert an integer paisa amount to an exact decimal string.
 * Pure string arithmetic — no division, no float.
 *
 * @example paisaToDecimalString(100000) // "1000.00"
 * @example paisaToDecimalString(-50)    // "-0.50"
 */
export function paisaToDecimalString(paisa: number): string {
  if (!Number.isInteger(paisa)) {
    throw new TypeError(
      `Money amounts must be integers in paisa, received: ${String(paisa)}`,
    )
  }

  const negative = paisa < 0
  const digits = Math.abs(paisa)
    .toString()
    .padStart(PAISA_PER_TAKA_DIGITS + 1, '0')
  const whole = digits.slice(0, digits.length - PAISA_PER_TAKA_DIGITS)
  const fraction = digits.slice(digits.length - PAISA_PER_TAKA_DIGITS)

  return `${negative ? '-' : ''}${whole}.${fraction}`
}

export interface MoneyOptions {
  /**
   * Show `.00` on whole-taka amounts. Off by default: school fees are whole
   * taka in practice, and a column of "৳1,000.00" is harder to scan than
   * "৳1,000". Statements and receipts turn it on.
   */
  readonly showPaisa?: boolean
  /** Render without the ৳ sign, for columns that carry it in the header. */
  readonly bare?: boolean
}

/**
 * Format an integer paisa amount as Bangladeshi taka.
 *
 * @example formatTaka(100000)            // "৳1,000"
 * @example formatTaka(100050)            // "৳1,000.50"
 * @example formatTaka(100000, { showPaisa: true }) // "৳1,000.00"
 */
export function formatTaka(paisa: number, options: MoneyOptions = {}): string {
  const { showPaisa = false, bare = false } = options
  const decimal = paisaToDecimalString(paisa)
  const negative = decimal.startsWith('-')
  const unsigned = negative ? decimal.slice(1) : decimal

  const [whole = '0', fraction = '00'] = unsigned.split('.')
  const grouped = Number(whole).toLocaleString('en-US')

  const needsFraction = showPaisa || fraction !== '00'
  const body = needsFraction ? `${grouped}.${fraction}` : grouped

  return `${negative ? '-' : ''}${bare ? '' : TAKA_SIGN}${body}`
}

/** Whole numbers with thousands separators: student counts, class counts. */
export function formatCount(value: number): string {
  return Math.trunc(value).toLocaleString('en-US')
}

/**
 * A percentage already expressed as a percentage (83.3 means 83.3%).
 * One decimal place, and no trailing ".0".
 */
export function formatPercent(value: number, fractionDigits = 1): string {
  const rounded = value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  })
  return `${rounded}%`
}

/**
 * A ratio rendered as a percentage, computed in integers.
 *
 * Attendance and collection rates are "x out of y", never a stored float.
 * Returns 0 for an empty denominator rather than NaN, because a month with no
 * classes yet is 0% attended, not "not a number".
 */
export function formatRatioPercent(part: number, whole: number): string {
  if (whole <= 0) return formatPercent(0)
  return formatPercent((part * 1000) / whole / 10)
}

/** Initials for an avatar fallback. Works on Bangla names too. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/**
 * Parse a taka amount typed by a human into integer paisa.
 *
 * Done with string arithmetic, never `parseFloat`: `parseFloat('1234.35') * 100`
 * is `123434.99999999999`, which floors to one paisa short. For money that is
 * not a rounding curiosity, it is a receipt that disagrees with the bank.
 * `parseFloat` is banned by ESLint in both packages for this reason.
 *
 * Returns null for anything that is not a plain, non-negative amount with at
 * most two decimal places — the caller turns that into a field error.
 */
export function takaToPaisa(input: string): number | null {
  const trimmed = input.trim().replace(/,/g, '')
  if (trimmed === '') return null
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null

  const [whole = '0', fraction = ''] = trimmed.split('.')
  const paisaPart = fraction.padEnd(2, '0')

  const result = Number(whole) * 100 + Number(paisaPart)
  return Number.isSafeInteger(result) ? result : null
}
