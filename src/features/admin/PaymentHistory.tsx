import { Link } from 'react-router'

import { ROUTES } from '@/app/routes'
import { MoneyAmount, PaymentMethod, StatusBadge } from '@/components/display'
import { EmptyState } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatDate } from '@/lib/datetime'
import type { Payment } from '@/types/domain'

/**
 * A student's payments, newest first.
 *
 * The `receiptHref` prop is a leftover from two shells: a parent's receipt
 * path and the office's were different routes, so each passed its own. There
 * is one route again, and the default is it — the prop stays only because
 * removing it buys nothing.
 */
export function PaymentHistory({
  rows,
  receiptHref = ROUTES.receipt,
}: {
  rows: readonly Payment[]
  receiptHref?: (receiptId: string) => string
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No payments yet"
        description="Payments you submit will appear here, with their receipts once verified."
      />
    )
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <ul className="divide-y divide-border">
          {rows.map((payment) => (
            <li
              key={payment.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <MoneyAmount paisa={payment.amountPaisa} className="text-body-strong" />
                <p className="flex items-center gap-2 text-caption text-foreground-muted">
                  <PaymentMethod method={payment.method} />
                  <span>· {formatDate(payment.paidAt)}</span>
                </p>
                {payment.transactionId ? (
                  <p className="truncate font-mono text-caption text-foreground-muted">
                    {payment.transactionId}
                  </p>
                ) : null}
                {payment.status === 'REJECTED' && payment.rejectionReason ? (
                  <p className="mt-1 text-caption text-danger-foreground">
                    {payment.rejectionReason}
                  </p>
                ) : null}
              </div>

              <StatusBadge domain="paymentStatus" value={payment.status} />

              {payment.receiptId ? (
                <Button variant="outline" size="sm" asChild>
                  <Link to={receiptHref(payment.receiptId)}>Receipt</Link>
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
