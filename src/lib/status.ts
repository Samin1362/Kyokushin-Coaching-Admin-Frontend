/**
 * The single source of truth for every status label and colour in the app.
 *
 * plan.md §6.7: backend enums drive labels. No page invents its own label,
 * colour or state name, and no component ever receives a raw colour.
 *
 * An unrecognised enum value degrades gracefully to a neutral badge with a
 * humanised label — the backend adding a state must never crash the UI.
 */

export type StatusTone =
  'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary'

export interface StatusDescriptor {
  readonly label: string
  readonly tone: StatusTone
}

export type StatusDomain =
  | 'feeStatus'
  | 'chargeType'
  | 'paymentStatus'
  | 'paymentMethod'
  | 'studentStatus'

type DomainMap = Readonly<Record<string, StatusDescriptor>>

/**
 * A month's fee position.
 *
 * `PARTIAL` is warning rather than danger on purpose: the parent has paid
 * something, and treating that the same as having paid nothing is both wrong
 * and discouraging. `UPCOMING` is a month that exists but is not yet due —
 * neutral, because there is nothing to act on.
 */
const FEE_STATUS: DomainMap = {
  PAID: { label: 'Paid', tone: 'success' },
  PARTIAL: { label: 'Partial', tone: 'warning' },
  DUE: { label: 'Due', tone: 'danger' },
  UPCOMING: { label: 'Upcoming', tone: 'neutral' },
  WAIVED: { label: 'Waived', tone: 'neutral' },
}

/**
 * What a charge is for — the school's paper receipt's "On Account of" boxes.
 *
 * All neutral. These say what a charge IS, not how it is going; the fee
 * status beside them is what carries tone, and two coloured pills on one row
 * would compete for the same glance. `MONTHLY` reads "Monthly fee" rather
 * than "Monthly" because that is the wording on the form parents already
 * know.
 */
const CHARGE_TYPE: DomainMap = {
  MONTHLY: { label: 'Monthly fee', tone: 'neutral' },
  ADMISSION: { label: 'Admission', tone: 'neutral' },
  REGISTRATION: { label: 'Registration fee', tone: 'neutral' },
  BELT_TEST: { label: 'Belt test fee', tone: 'neutral' },
  BELT: { label: 'Belt fee', tone: 'neutral' },
  DRESS: { label: 'Dress', tone: 'neutral' },
  CAMP: { label: 'Camp', tone: 'neutral' },
  OTHER: { label: 'Other', tone: 'neutral' },
}

/**
 * A payment's verification position.
 *
 * `SUBMITTED` is the state that matters most in this product. A parent who
 * has submitted a bKash transaction ID has NOT paid as far as the ledger is
 * concerned, and the UI must never let that read as settled — hence `info`,
 * never `success` (plan.md §8).
 */
const PAYMENT_STATUS: DomainMap = {
  SUBMITTED: { label: 'Awaiting verification', tone: 'info' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
}

const PAYMENT_METHOD: DomainMap = {
  BKASH: { label: 'bKash', tone: 'neutral' },
  NAGAD: { label: 'Nagad', tone: 'neutral' },
  BANK: { label: 'Bank', tone: 'neutral' },
  CARD: { label: 'Card', tone: 'neutral' },
  CASH: { label: 'Cash', tone: 'neutral' },
}

const STUDENT_STATUS: DomainMap = {
  ACTIVE: { label: 'Active', tone: 'success' },
  LEAVE: { label: 'On leave', tone: 'warning' },
  LEFT: { label: 'Left', tone: 'neutral' },
}

const DOMAINS: Readonly<Record<StatusDomain, DomainMap>> = {
  feeStatus: FEE_STATUS,
  chargeType: CHARGE_TYPE,
  paymentStatus: PAYMENT_STATUS,
  paymentMethod: PAYMENT_METHOD,
  studentStatus: STUDENT_STATUS,
}

/** `PENDING_REVIEW` -> `Pending review`. Used only for unknown values. */
function humanise(value: string): string {
  const lower = value.replaceAll('_', ' ').toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

export function resolveStatus(
  domain: StatusDomain,
  value: string | null | undefined,
): StatusDescriptor {
  if (!value) return { label: '—', tone: 'neutral' }
  return DOMAINS[domain][value] ?? { label: humanise(value), tone: 'neutral' }
}

export function statusLabel(
  domain: StatusDomain,
  value: string | null | undefined,
): string {
  return resolveStatus(domain, value).label
}

/* -------------------------------------------------------------------------
 * Tone -> class
 *
 * The ONLY place a tone becomes a colour. Components receive a tone, never a
 * colour, and never a class string of their own invention.
 * ---------------------------------------------------------------------- */

export const TONE_CLASSES: Readonly<Record<StatusTone, string>> = {
  success: 'bg-success-soft text-success-foreground',
  warning: 'bg-warning-soft text-warning-foreground',
  danger: 'bg-danger-soft text-danger-foreground',
  info: 'bg-info-soft text-info-foreground',
  primary: 'bg-primary-soft text-red-700',
  neutral: 'bg-neutral-soft text-neutral-foreground',
}

/** Solid dots for the compact variant, where there is no soft background. */
export const TONE_DOT_CLASSES: Readonly<Record<StatusTone, string>> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  primary: 'bg-primary',
  neutral: 'bg-neutral',
}

/* -------------------------------------------------------------------------
 * Belts
 *
 * The Kyokushin kyu order. `order` drives sorting and the grading timeline;
 * it is not a kyu number, just a position from white to black.
 * ---------------------------------------------------------------------- */

export const BELTS = [
  'WHITE',
  'ORANGE',
  'BLUE',
  'YELLOW',
  'GREEN',
  'BROWN',
  'BLACK',
] as const

export type Belt = (typeof BELTS)[number]

export interface BeltDescriptor {
  readonly label: string
  readonly order: number
  /** The CSS variable holding the marker colour, from tokens.css. */
  readonly marker: string
}

const BELT_MAP: Readonly<Record<Belt, BeltDescriptor>> = {
  WHITE: { label: 'White', order: 0, marker: 'var(--color-belt-white)' },
  ORANGE: { label: 'Orange', order: 1, marker: 'var(--color-belt-orange)' },
  BLUE: { label: 'Blue', order: 2, marker: 'var(--color-belt-blue)' },
  YELLOW: { label: 'Yellow', order: 3, marker: 'var(--color-belt-yellow)' },
  GREEN: { label: 'Green', order: 4, marker: 'var(--color-belt-green)' },
  BROWN: { label: 'Brown', order: 5, marker: 'var(--color-belt-brown)' },
  BLACK: { label: 'Black', order: 6, marker: 'var(--color-belt-black)' },
}

export function isBelt(value: string): value is Belt {
  return (BELTS as readonly string[]).includes(value)
}

export function describeBelt(value: string | null | undefined): BeltDescriptor {
  if (value && isBelt(value)) return BELT_MAP[value]
  return { label: value ? humanise(value) : '—', order: -1, marker: 'transparent' }
}
