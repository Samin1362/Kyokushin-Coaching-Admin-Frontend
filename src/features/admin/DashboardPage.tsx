import { Clock, TrendingUp, Users, Wallet } from 'lucide-react'

import { ROUTES } from '@/app/routes'
import {
  MoneyAmount,
  PageHeader,
  PaymentMethod,
  StatusBadge,
} from '@/components/display'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatBillingMonth } from '@/lib/datetime'
import { formatRatioPercent } from '@/lib/format'

import { CollectionChart } from './CollectionChart'
import { StatCard } from './StatCard'
import { useDashboard } from './queries'

/** The school at a glance. Four figures, a breakdown and a year. */
export function DashboardPage() {
  const { data, isPending, isError, refetch } = useDashboard()

  if (isPending) return <LoadingState variant="cards" rows={4} />
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  const collectedPct = formatRatioPercent(data.collectedPaisa, data.payablePaisa)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`${formatBillingMonth(data.month)} · ${data.students.active} active students`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Students"
          value={data.students.total}
          icon={Users}
          hint={`${data.students.active} active · ${data.students.onLeave} on leave · ${data.students.left} left`}
        />
        <StatCard
          label="Payable this month"
          value={data.payablePaisa}
          money
          icon={Wallet}
        />
        <StatCard
          label="Collected this month"
          value={data.collectedPaisa}
          money
          icon={TrendingUp}
          hint={`${collectedPct} of payable`}
        />
        <StatCard
          label="Awaiting verification"
          value={data.pendingVerifications}
          icon={Clock}
          tone={data.pendingVerifications > 0 ? 'attention' : 'default'}
          hint={data.pendingVerifications > 0 ? 'Open the queue' : 'Nothing to check'}
          /* The count is only useful if acting on it is one click away. */
          to={ROUTES.payments}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Collection by month</CardTitle>
          </CardHeader>
          <CardContent>
            <CollectionChart points={data.collectionByMonth} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>By payment method</CardTitle>
          </CardHeader>
          <CardContent>
            {data.byMethod.length === 0 ? (
              <EmptyState
                title="No verified payments yet"
                description="Methods appear here once payments are verified."
              />
            ) : (
              <ul className="space-y-3">
                {[...data.byMethod]
                  .sort((a, b) => b.amountPaisa - a.amountPaisa)
                  .map((entry) => (
                    <li
                      key={entry.method}
                      className="flex items-center justify-between gap-4"
                    >
                      <PaymentMethod method={entry.method} />
                      <MoneyAmount paisa={entry.amountPaisa} />
                    </li>
                  ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Outstanding, all time</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <MoneyAmount paisa={data.outstandingPaisa} size="lg" tone="due" />
            <p className="text-caption text-foreground-muted">
              Across every unpaid month, not only this one.
            </p>
          </div>
          <StatusBadge
            domain="feeStatus"
            value={data.outstandingPaisa > 0 ? 'DUE' : 'PAID'}
          />
        </CardContent>
      </Card>
    </div>
  )
}
