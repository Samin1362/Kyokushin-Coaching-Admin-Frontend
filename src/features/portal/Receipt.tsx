import { Check } from 'lucide-react'

import { BrandMark } from '@/layouts/Brand'
import { MoneyAmount, MonthLabel, PaymentMethod } from '@/components/display'
import { formatDate, formatDateTime } from '@/lib/datetime'
import type { ReceiptDetail } from '@/api/portal'

/**
 * The receipt document.
 *
 * ONE layout for screen and paper — the print stylesheet hides the app's
 * chrome and lets this element through unchanged, rather than maintaining a
 * second "printable version" that drifts. Phase 10 regenerates the same
 * layout server-side with PDFKit for the emailed copy.
 *
 * No colour carries meaning here: a receipt is routinely printed in
 * greyscale, so PAID is a word and a tick, not a green pill.
 */
export function Receipt({ detail }: { detail: ReceiptDetail }) {
  const { receipt, payment, student, school } = detail

  return (
    <article
      className="receipt-document space-y-6 rounded-xl border border-border bg-surface p-6 sm:p-8"
      aria-label={`Receipt ${receipt.number}`}
    >
      <header className="flex items-start justify-between gap-4 border-b border-border pb-5">
        <div className="flex min-w-0 items-start gap-3">
          <BrandMark className="size-9 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-h4">{school.schoolName}</p>
            <p className="text-caption text-foreground-muted">{school.addressLine}</p>
            <p className="text-caption text-foreground-muted">{school.contactMobile}</p>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-overline text-foreground-muted uppercase">Receipt</p>
          <p className="font-mono text-body-strong">{receipt.number}</p>
          <p className="text-caption text-foreground-muted">
            {formatDate(receipt.issuedAt)}
          </p>
        </div>
      </header>

      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <div>
          <dt className="text-overline text-foreground-muted uppercase">Student</dt>
          <dd className="text-body-strong">{student.name}</dd>
          <dd className="text-caption text-foreground-muted">{student.code}</dd>
        </div>
        <div>
          <dt className="text-overline text-foreground-muted uppercase">Class</dt>
          <dd>{student.schoolClass}</dd>
        </div>
        <div>
          <dt className="text-overline text-foreground-muted uppercase">Paid on</dt>
          <dd>{formatDate(payment.paidAt)}</dd>
        </div>
        <div>
          <dt className="text-overline text-foreground-muted uppercase">Method</dt>
          <dd>
            <PaymentMethod method={payment.method} />
          </dd>
        </div>
        {payment.transactionId ? (
          <div>
            <dt className="text-overline text-foreground-muted uppercase">
              Transaction ID
            </dt>
            <dd className="font-mono">{payment.transactionId}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-overline text-foreground-muted uppercase">Verified</dt>
          <dd>{payment.verifiedAt ? formatDateTime(payment.verifiedAt) : '—'}</dd>
        </div>
      </dl>

      <div className="rounded-lg border border-border">
        <table className="w-full text-left">
          <caption className="sr-only">Months settled by this payment</caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="px-4 py-2 text-caption font-medium">
                Period
              </th>
              <th scope="col" className="px-4 py-2 text-right text-caption font-medium">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {payment.allocations.length === 0 ? (
              <tr>
                <td className="px-4 py-2" colSpan={2}>
                  Monthly fee
                </td>
              </tr>
            ) : (
              payment.allocations.map((allocation) => (
                <tr key={allocation.feePeriodId} className="border-b border-border">
                  <td className="px-4 py-2">
                    <MonthLabel year={allocation.year} month={allocation.month} />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <MoneyAmount paisa={allocation.amountPaisa} size="sm" />
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="px-4 py-3 text-body-strong">
                Total paid
              </th>
              <td className="px-4 py-3 text-right">
                <MoneyAmount paisa={payment.amountPaisa} size="md" />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-border pt-5">
        {/*
         * "PAID" as a word and a tick, not a coloured pill: this is printed in
         * greyscale at least as often as it is read on a screen.
         */}
        <p className="flex items-center gap-2 text-h4">
          <Check className="size-5" aria-hidden="true" />
          Paid
        </p>
        <p className="text-caption text-foreground-muted">
          Computer-generated receipt. No signature required.
        </p>
      </div>
    </article>
  )
}
