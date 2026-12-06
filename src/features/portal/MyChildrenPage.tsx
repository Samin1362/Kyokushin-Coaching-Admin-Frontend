import { PageHeader } from '@/components/display'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback'
import { MoneyAmount } from '@/components/display'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/auth/useAuth'

import { ChildCard } from './ChildCard'
import { useChildren } from './queries'

/** The portal home: every child this parent has, and what each one owes. */
export function MyChildrenPage() {
  const { user } = useAuth()
  const { data, isPending, isError, refetch } = useChildren()

  if (isPending) return <LoadingState variant="cards" rows={2} />
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  if (data.length === 0) {
    return (
      <EmptyState
        title="No children on your account"
        description="If this looks wrong, contact the school office — your children may be registered under a different mobile number."
      />
    )
  }

  const total = data.reduce((sum, child) => sum + child.outstandingPaisa, 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="My children"
        description={
          user
            ? `Signed in as ${user.name}.`
            : 'Each child, their belt, and what is owed.'
        }
      />

      {/*
       * The combined total appears only when there is more than one child AND
       * something is owed. With one child it would restate the card below it,
       * and with nothing owed it is a row of zeros.
       */}
      {data.length > 1 && total > 0 ? (
        <Card>
          <CardContent className="flex items-baseline justify-between gap-4">
            <span className="text-body text-foreground-muted">
              Total due across {data.length} children
            </span>
            <MoneyAmount paisa={total} size="lg" tone="due" />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {data.map((child) => (
          <ChildCard key={child.student.id} child={child} />
        ))}
      </div>
    </div>
  )
}
