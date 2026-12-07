import type { Charge, ChargeType, PaymentAllocation } from '@/types/domain'

import { formatBillingMonth, formatBillingMonthShort } from './datetime'
import { statusLabel } from './status'

/**
 * What to call a charge, in one place.
 *
 * Every screen that lists money owed — the fee ledger, a child's fees tab, a
 * receipt's lines, the pay dialog — has to name the same charge the same way
 * or a parent cannot match the receipt to the bill. So the naming lives here
 * rather than being re-derived per page.
 *
 * The rule, which matches the school's paper receipt:
 *  - a monthly fee is named by its month, "January 2026" — not "Monthly fee
 *    (January 2026)", because the month alone is what has always been there
 *    and the type adds nothing;
 *  - `OTHER` is named by whatever the office wrote in, "Seminar";
 *  - everything else is named by its type, "Belt test fee".
 */
type Nameable = Pick<Charge, 'type' | 'label' | 'year' | 'month'>

export function chargeName(charge: Nameable): string {
  if (charge.type === 'MONTHLY' && charge.year !== null && charge.month !== null) {
    return formatBillingMonth({ year: charge.year, month: charge.month })
  }
  if (charge.type === 'OTHER') {
    /* The label is required for OTHER, but a backend is not a promise: an
     * unlabelled one reads "Other" rather than rendering an empty cell. */
    return charge.label?.trim() || statusLabel('chargeType', 'OTHER')
  }
  return statusLabel('chargeType', charge.type)
}

/** The same, short enough for a table column. */
export function chargeNameShort(charge: Nameable): string {
  if (charge.type === 'MONTHLY' && charge.year !== null && charge.month !== null) {
    return formatBillingMonthShort({ year: charge.year, month: charge.month })
  }
  return chargeName(charge)
}

/** Allocations carry the same four fields, so they name identically. */
export function allocationName(allocation: PaymentAllocation): string {
  return chargeName(allocation)
}

/**
 * Oldest open charge first — the order money settles in.
 *
 * The same comparison the mock backend applies, exported so a screen can
 * show the queue a payment is about to work through in the order it will
 * actually happen. By due date, because a one-off charge has no month.
 */
export function compareChargesOldestFirst(a: Charge, b: Charge): number {
  return (
    a.dueDate.localeCompare(b.dueDate) ||
    a.raisedAt.localeCompare(b.raisedAt) ||
    a.id.localeCompare(b.id)
  )
}

/** Does this type need a written label? Only `OTHER`, as on the paper form. */
export function needsLabel(type: ChargeType): boolean {
  return type === 'OTHER'
}
