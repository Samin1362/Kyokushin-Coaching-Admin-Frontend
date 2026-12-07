import { FileText, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { ROUTES } from '@/app/routes'
import {
  MoneyAmount,
  PageHeader,
  PaymentMethod,
  StatusBadge,
} from '@/components/display'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatDate, formatDateTime } from '@/lib/datetime'
import type { Payment } from '@/types/domain'

import { RecordPaymentDialog } from './RecordPaymentDialog'
import { usePayments } from './queries'

/**
 * One payment the office has taken.
 *
 * This was a CLAIM, with Verify and Reject buttons and a panel comparing what
 * a parent said they had sent against what the ledger said was owed. All of
 * that is gone (plan.md §10B.5): no parent can submit a payment, so the
 * office creates it, and it is true the moment it exists. There is nothing
 * left to check it against and nobody separate to do the checking.
 *
 * What remains is a record: who paid, how much, by what method, and the
 * receipt.
 */
function PaymentRow({ payment }: { payment: Payment }) {
  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={ROUTES.student(payment.studentId)}
              className="text-h4 hover:underline"
            >
              {payment.studentName}
            </Link>
            <p className="flex flex-wrap items-center gap-2 text-caption text-foreground-muted">
              <span className="font-mono">{payment.studentCode}</span>
              <span aria-hidden="true">·</span>
              <PaymentMethod method={payment.method} />
              {payment.transactionId ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{payment.transactionId}</span>
                </>
              ) : null}
              <span aria-hidden="true">·</span>
              <span>paid {formatDate(payment.paidAt)}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <MoneyAmount paisa={payment.amountPaisa} className="text-body-strong" />
            <StatusBadge domain="paymentStatus" value={payment.status} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {payment.receiptId ? (
            <Button variant="outline" asChild>
              <Link to={ROUTES.receipt(payment.receiptId)}>
                <FileText /> Receipt
              </Link>
            </Button>
          ) : null}

          {payment.receivedBy ? (
            <span className="text-caption text-foreground-muted">
              Received by {payment.receivedBy}
            </span>
          ) : null}

          {payment.verifiedAt ? (
            <span className="text-caption text-foreground-muted">
              {formatDateTime(payment.verifiedAt)}
            </span>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}

/**
 * Every payment this branch has taken.
 *
 * One list, newest first. The four tabs — Awaiting verification, Verified,
 * Rejected, All — went with the verification queue: with one status left,
 * tabs would be furniture filtering nothing.
 */
export function PaymentsPage() {
  const [recording, setRecording] = useState(false)

  const query = usePayments()
  const rows = query.data?.rows ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Every payment taken at this branch."
        actions={
          <Button onClick={() => setRecording(true)}>
            <Plus /> Record payment
          </Button>
        }
      />

      {query.isPending ? (
        <LoadingState variant="cards" rows={3} />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No payments yet"
          description="Record the first payment taken at the desk."
          action={
            <Button onClick={() => setRecording(true)}>
              <Plus /> Record payment
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {rows.map((payment) => (
            <PaymentRow key={payment.id} payment={payment} />
          ))}
        </div>
      )}

      <RecordPaymentDialog open={recording} onOpenChange={setRecording} />
    </div>
  )
}
