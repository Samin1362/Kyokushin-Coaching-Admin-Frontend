import { CreditCard, Landmark, Smartphone } from 'lucide-react'

import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from '@/lib/cn'
import type { ParentPaymentMethod } from '@/types/domain'

const METHODS: readonly {
  value: ParentPaymentMethod
  label: string
  hint: string
  icon: typeof Smartphone
}[] = [
  {
    value: 'BKASH',
    label: 'bKash',
    hint: 'Send money, then enter the TrxID',
    icon: Smartphone,
  },
  {
    value: 'NAGAD',
    label: 'Nagad',
    hint: 'Send money, then enter the TrxID',
    icon: Smartphone,
  },
  {
    value: 'BANK',
    label: 'Bank transfer',
    hint: 'Enter the reference on your slip',
    icon: Landmark,
  },
  {
    value: 'CARD',
    label: 'Card',
    hint: 'Pay at the office card terminal',
    icon: CreditCard,
  },
] as const

/**
 * How the parent paid.
 *
 * Every option records a payment that ALREADY HAPPENED elsewhere — this is a
 * claim form, not a checkout. Card is listed because the school takes cards at
 * the office terminal; it becomes a gateway redirect in Phase 11, at which
 * point it stops going through this form.
 *
 * There is no card number field here and there never will be. The school is
 * not a payment processor and must not hold card data; when a gateway arrives
 * the parent enters those details on the gateway's own page.
 */
export function MethodPicker({
  value,
  onChange,
  invalid,
}: {
  value: ParentPaymentMethod | null
  onChange: (method: ParentPaymentMethod) => void
  invalid?: boolean
}) {
  return (
    <RadioGroup
      value={value ?? ''}
      onValueChange={(next) => onChange(next as ParentPaymentMethod)}
      aria-invalid={invalid}
      className="grid gap-2 sm:grid-cols-2"
    >
      {METHODS.map((method) => {
        const Icon = method.icon
        const selected = value === method.value
        return (
          <label
            key={method.value}
            className={cn(
              // 44px minimum target: a phone screen, used once a month.
              'flex touch-target cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors',
              selected
                ? 'border-primary bg-primary-soft'
                : 'border-border hover:bg-surface-muted',
            )}
          >
            <RadioGroupItem value={method.value} className="shrink-0" />
            <Icon
              className={cn(
                'size-5 shrink-0',
                selected ? 'text-primary' : 'text-foreground-muted',
              )}
              aria-hidden="true"
            />
            <span className="min-w-0">
              <span className="block text-body-strong">{method.label}</span>
              <span className="block text-caption text-foreground-muted">
                {method.hint}
              </span>
            </span>
          </label>
        )
      })}
    </RadioGroup>
  )
}
