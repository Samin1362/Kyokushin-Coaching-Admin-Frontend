import { AlertCircle, TrendingUp, Users, Wallet } from 'lucide-react'
import { lazy, Suspense } from 'react'

import { ROUTES } from '@/app/routes'
import { KyokushinKanji } from '@/components/brand'
import {
  MoneyAmount,
  PageHeader,
  PaymentMethod,
} from '@/components/display'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatBillingMonth } from '@/lib/datetime'
import { formatRatioPercent } from '@/lib/format'

import { StatCard } from './StatCard'
import { useDashboard } from './queries'

/*
 * Recharts is 400 kB of the dashboard's chunk — more than every other admin
 * page put together. Splitting it lets the four figures an officer actually
 * opens this page for paint immediately, with the year's trend filling in
 * behind them. The skeleton is the chart's exact height so nothing jumps.
 */
const CollectionChart = lazy(() =>
  import('./CollectionChart').then((m) => ({ default: m.CollectionChart })),
)

/** The school at a glance. Four figures, a breakdown and a year. */
export function DashboardPage() {
  const { data, isPending, isError, refetch } = useDashboard()

  if (isPending) return <LoadingState variant="cards" rows={4} />
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  const collectedPct = formatRatioPercent(data.collectedPaisa, data.payablePaisa)

  return (
    <div className="relative space-y-6">
      {/*
       * 極真, standing behind the page.
       *
       * `foreground-subtle` at 10% — a watermark has to lose every contest
       * with the figures in front of it, and this is the one place the token
       * is used as intended: decoration nobody has to read. `aria-hidden` by
       * default, so a screen reader never meets it.
       *
       * Reversing §6.5's "no texture, no kanku watermark in the console": the
       * school asked for its own mark here, and it is their mark to use.
       *
       * HIDDEN BELOW `sm`. On a phone the cards are full-width and opaque, so
       * all that showed was slivers of brush stroke in the gaps between them
       * — which reads as rendering debris, not as a watermark. A decoration
       * that cannot be seen whole is better not shown.
       */}
      <KyokushinKanji className="pointer-events-none absolute -top-2 right-0 hidden h-72 w-auto text-foreground-subtle/10 select-none sm:block xl:h-96 print:hidden" />

      <PageHeader
        title="Dashboard"
        description={`${formatBillingMonth(data.month)} · ${data.students.active} active students`}
      />

      {/*
       * Two across on a phone, not one.
       *
       * Stacked full-width, the four figures were four screenfuls of
       * scrolling before the chart — and these four numbers are the reason
       * the page is opened. At 2×2 they are all visible at once on a 375px
       * screen.
       */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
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
        {/*
         * Was "Awaiting verification", counting SUBMITTED payments and
         * linking to a queue to work through. Both are gone (plan.md
         * §10B.5): no parent can submit, so the count could only ever be
         * zero and the link led to a list with nothing to act on.
         *
         * Outstanding takes its place. It was stranded in a card of its own
         * at the bottom of the page — the one number the school chases, below
         * a chart and a breakdown.
         */}
        <StatCard
          label="Outstanding, all time"
          value={data.outstandingPaisa}
          money
          icon={AlertCircle}
          tone={data.outstandingPaisa > 0 ? 'due' : 'default'}
          hint={
            data.outstandingPaisa > 0 ? 'Every unpaid month' : 'Everything is settled'
          }
          /* A figure to chase is only useful if the list of who owes it is
           * one click away. */
          to={ROUTES.reports}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Collection by month</CardTitle>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>
              <CollectionChart points={data.collectionByMonth} />
            </Suspense>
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

    </div>
  )
}
