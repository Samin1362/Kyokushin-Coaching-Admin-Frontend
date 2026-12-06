import { MoneyAmount, MonthLabel } from '@/components/display'
import { ConfirmActionDialog } from '@/components/feedback'
import { formatBillingMonth } from '@/lib/datetime'
import { formatTaka } from '@/lib/format'
import type { FeePeriod, Payment } from '@/types/domain'

/**
 * Confirm a verification.
 *
 * Verifying is the moment money enters the ledger, a receipt is generated and
 * the parent is emailed — three things this screen cannot undo. The dialog
 * states all three instead of asking "Are you sure?", which tells the officer
 * nothing they did not already know.
 *
 * No reason is collected: approving a payment the parent really made is the
 * expected outcome, and demanding ten characters of justification for the
 * normal case trains people to type "ok".
 */
export function VerifyDialog({
  payment,
  willSettle,
  open,
  onOpenChange,
  onConfirm,
  loading,
}: {
  payment: Payment
  willSettle: readonly FeePeriod[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  loading?: boolean
}) {
  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={onOpenChange}
      severity="warning"
      title="Verify payment"
      target={`${payment.studentName} · ${payment.studentCode}`}
      effect={`${formatTaka(payment.amountPaisa)} will be credited to the ledger, oldest month first. A receipt is generated and emailed to the parent, and neither can be taken back from here.`}
      reason="none"
      confirmLabel="Verify payment"
      loading={loading ?? false}
      onConfirm={onConfirm}
      details={
        willSettle.length > 0 ? (
          <div className="space-y-1">
            <p className="text-caption text-foreground-muted">This settles:</p>
            <ul className="space-y-1">
              {willSettle.map((period) => (
                <li key={period.id} className="flex justify-between gap-4 text-caption">
                  <MonthLabel year={period.year} month={period.month} />
                  <MoneyAmount
                    paisa={Math.min(period.duePaisa, payment.amountPaisa)}
                    size="sm"
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-caption text-foreground-muted">
            This student owes nothing, so the payment will not settle a month.
          </p>
        )
      }
    />
  )
}

/** Reject, with a reason the parent will actually read. */
export function RejectDialog({
  payment,
  open,
  onOpenChange,
  onConfirm,
  loading,
}: {
  payment: Payment
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (reason: string) => void
  loading?: boolean
}) {
  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={onOpenChange}
      severity="critical"
      title="Reject payment"
      target={`${payment.studentName} · ${payment.studentCode}`}
      effect="The fees stay unpaid and the parent is told why. Nothing is deducted, because nothing was credited."
      reason="required"
      reasonHint="This text is sent to the parent, so give them something they can act on — not an internal note."
      confirmLabel="Reject payment"
      loading={loading ?? false}
      onConfirm={onConfirm}
      details={
        <p className="text-caption text-foreground-muted">
          Claimed {formatTaka(payment.amountPaisa)}
          {payment.transactionId ? ` · ${payment.transactionId}` : ''}
          {payment.allocations[0]
            ? ` · for ${formatBillingMonth(payment.allocations[0])}`
            : ''}
        </p>
      }
    />
  )
}
