import { Clock } from 'lucide-react'

import { MoneyAmount, MonthLabel, StatusBadge } from '@/components/display'
import { EmptyState } from '@/components/feedback'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import type { FeeLedger } from '@/api/portal'
import { formatDate } from '@/lib/datetime'

/**
 * The month ledger.
 *
 * Arrears are shown as the earlier months they actually are, not rolled into
 * a "previous due" line — a parent three months behind can see which three,
 * which is the difference between a bill they can check and one they have to
 * take on trust.
 *
 * A table would need a horizontal scroll on a phone for four numeric columns,
 * so this is a row list at every width: the portal is a phone-first screen.
 */
export function FeesTab({ ledger }: { ledger: FeeLedger }) {
  const { rows, outstandingPaisa, pendingPayment } = ledger

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No fees yet"
        description="Fees appear here once the school generates the first month."
      />
    )
  }

  /* Newest first: the current month is what a parent came to look at. */
  const ordered = [...rows].sort((a, b) => b.year - a.year || b.month - a.month)

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex items-baseline justify-between gap-4">
          <span className="text-body text-foreground-muted">Outstanding</span>
          {outstandingPaisa === 0 ? (
            <span className="text-h3">Up to date</span>
          ) : (
            <MoneyAmount paisa={outstandingPaisa} size="lg" tone="due" />
          )}
        </CardContent>
      </Card>

      {pendingPayment ? (
        <Alert>
          <Clock />
          <AlertTitle>A payment is awaiting verification</AlertTitle>
          <AlertDescription>
            You submitted <MoneyAmount paisa={pendingPayment.amountPaisa} size="sm" />{' '}
            on {formatDate(pendingPayment.submittedAt)}. The months below still show as
            due until the school confirms the money arrived.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <ul className="divide-y divide-border">
            {ordered.map((row) => (
              <li
                key={row.id}
                className={cn(
                  'flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3',
                  row.duePaisa > 0 && 'bg-danger-soft/30',
                )}
              >
                <div className="min-w-0 flex-1">
                  <MonthLabel
                    year={row.year}
                    month={row.month}
                    className="text-body-strong"
                  />
                  <p className="text-caption text-foreground-muted">
                    Due by {formatDate(row.dueDate)}
                  </p>
                </div>

                <dl className="flex shrink-0 gap-5 text-right">
                  <div>
                    <dt className="text-overline text-foreground-muted uppercase">
                      Fee
                    </dt>
                    <dd>
                      <MoneyAmount paisa={row.feePaisa} size="sm" />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-overline text-foreground-muted uppercase">
                      Paid
                    </dt>
                    <dd>
                      <MoneyAmount
                        paisa={row.paidPaisa}
                        size="sm"
                        tone={row.paidPaisa > 0 ? 'paid' : 'muted'}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-overline text-foreground-muted uppercase">
                      Due
                    </dt>
                    <dd>
                      <MoneyAmount
                        paisa={row.duePaisa}
                        size="sm"
                        tone={row.duePaisa > 0 ? 'due' : 'muted'}
                      />
                    </dd>
                  </div>
                </dl>

                <StatusBadge
                  domain="feeStatus"
                  value={row.status}
                  className="shrink-0"
                />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
