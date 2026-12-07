import { Check } from 'lucide-react'

import { Kanku, KyokushinKanji } from '@/components/brand'
import { ChargeLabel, MoneyAmount, PaymentMethod } from '@/components/display'
import { amountInWords } from '@/lib/amountInWords'
import { formatDate, formatDateTime } from '@/lib/datetime'
import type { ReceiptDetail } from './queries'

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
  const { receipt, payment, student, school, receivedFrom } = detail

  return (
    <article
      className="receipt-document space-y-6 rounded-xl border border-border bg-surface p-6 sm:p-8"
      aria-label={`Receipt ${receipt.number}`}
    >
      {/*
       * The masthead follows the school's paper form: the Kanku and the
       * organisation on the left, the kanji standing at the right edge, the
       * receipt's own number between them.
       *
       * Both marks are `currentColor` vector paths, not the source JPEGs —
       * those are 83% solid black plate with no alpha, which on white paper
       * prints as a toner block with invisible white strokes.
       */}
      <header className="flex items-start justify-between gap-4 border-b border-border pb-5">
        <div className="flex min-w-0 items-start gap-3">
          <Kanku
            className="h-9 w-auto shrink-0 text-primary"
            title={school.organisationName}
          />
          <div className="min-w-0">
            <p className="text-overline text-foreground-muted uppercase">
              {school.organisationName}
            </p>
            <p className="text-h4">{school.schoolName}</p>
            <p className="text-caption text-foreground-muted">{school.addressLine}</p>
            <p className="text-caption text-foreground-muted">{school.contactMobile}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-start gap-4">
          <div className="text-right">
            <p className="text-overline text-foreground-muted uppercase">
              Money receipt
            </p>
            <p className="font-mono text-body-strong">{receipt.number}</p>
            <p className="text-caption text-foreground-muted">
              {formatDate(receipt.issuedAt)}
            </p>
          </div>

          {/* 極真. Hidden below `sm`, where a phone has no room for it and the
           * receipt is already identified twice over. */}
          <KyokushinKanji className="hidden h-16 w-auto sm:block print:block" />
        </div>
      </header>

      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <div>
          <dt className="text-overline text-foreground-muted uppercase">
            Received from
          </dt>
          <dd className="text-body-strong">{receivedFrom}</dd>
        </div>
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
          <caption className="sr-only">What this payment was on account of</caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="px-4 py-2 text-caption font-medium">
                On account of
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
                <tr key={allocation.chargeId} className="border-b border-border">
                  <td className="px-4 py-2">
                    <ChargeLabel charge={allocation} />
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

      {/*
       * The sum in words.
       *
       * Every money receipt in Bangladesh carries one, for the reason it
       * always has: a figure can be altered after the fact and a sentence
       * cannot. Spelled from the same integer paisa the figures come from,
       * so the two cannot drift apart.
       */}
      <p className="text-body-strong">{amountInWords(payment.amountPaisa)}</p>

      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border pt-5">
        {/*
         * "PAID" as a word and a tick, not a coloured pill: this is printed in
         * greyscale at least as often as it is read on a screen.
         */}
        <p className="flex items-center gap-2 text-h4">
          <Check className="size-5" aria-hidden="true" />
          Paid
        </p>
        <div className="text-right">
          {/*
           * "Amount Received by" on the paper form, where the officer signs.
           * Named rather than left blank, because the whole value of the line
           * is that a parent with a query knows who to ask for.
           */}
          <dl>
            <dt className="text-overline text-foreground-muted uppercase">
              Amount received by
            </dt>
            <dd className="text-body-strong">{payment.receivedBy ?? 'The school'}</dd>
          </dl>
          <p className="mt-1 text-caption text-foreground-muted">
            Computer-generated receipt. No signature required.
          </p>
        </div>
      </div>
    </article>
  )
}
