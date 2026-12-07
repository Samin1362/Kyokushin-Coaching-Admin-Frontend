import { Banknote, CreditCard, Landmark, Wallet } from 'lucide-react'

import { cn } from '@/lib/cn'
import { statusLabel } from '@/lib/status'

/*
 * `Wallet` for the mobile-money methods, not `Smartphone`: lucide's phone is
 * a plain rounded rectangle, and at 16px beside text it is indistinguishable
 * from the tofu box a browser draws for a missing glyph. An icon that reads
 * as a rendering failure is worse than no icon, and this one sits on a
 * printed receipt.
 */
const METHOD_ICONS = {
  BKASH: Wallet,
  NAGAD: Wallet,
  BANK: Landmark,
  CARD: CreditCard,
  CASH: Banknote,
} as const

export interface PaymentMethodProps {
  /** Backend enum: BKASH | NAGAD | BANK | CARD | CASH */
  method: string
  /** Icon only, for a dense table cell. The label stays available to a reader. */
  iconOnly?: boolean
  className?: string
}

/**
 * How a payment was made.
 *
 * The label comes from `lib/status.ts`, so "bKash" is capitalised the way
 * bKash capitalises it in exactly one place. The icon is a second cue, never
 * the only one — bKash and Nagad deliberately share an icon because they are
 * the same kind of thing, and the word is what tells them apart.
 */
export function PaymentMethod({
  method,
  iconOnly = false,
  className,
}: PaymentMethodProps) {
  const Icon = METHOD_ICONS[method as keyof typeof METHOD_ICONS] ?? Wallet
  const label = statusLabel('paymentMethod', method)

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-body whitespace-nowrap',
        className,
      )}
    >
      <Icon className="size-4 shrink-0 text-foreground-muted" aria-hidden="true" />
      {iconOnly ? <span className="sr-only">{label}</span> : label}
    </span>
  )
}
