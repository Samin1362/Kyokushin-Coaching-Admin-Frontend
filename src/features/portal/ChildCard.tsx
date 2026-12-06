import { Clock, Wallet } from 'lucide-react'
import { Link } from 'react-router'

import { ROUTES } from '@/app/routes'
import { BeltChip, MoneyAmount } from '@/components/display'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'
import type { ChildSummary } from '@/types/domain'

/**
 * One child, on the portal home screen.
 *
 * The amount owed is the headline, because it is the only thing most parents
 * open this for. Everything else — name, belt, class — is supporting detail.
 */
export function ChildCard({ child }: { child: ChildSummary }) {
  const { student, outstandingPaisa, hasPendingPayment } = child
  const settled = outstandingPaisa === 0
  const inactive = student.status !== 'ACTIVE'

  return (
    <Card className="overflow-hidden">
      <CardContent className="space-y-5">
        <div className="flex items-start gap-3">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-neutral-soft text-body-strong text-neutral-foreground"
            aria-hidden="true"
          >
            {initials(student.name)}
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-h4">{student.name}</p>
            <p className="truncate text-caption text-foreground-muted">
              {student.code} · {student.schoolClass}
            </p>
          </div>

          <BeltChip belt={student.belt} />
        </div>

        <div className="rounded-lg bg-surface-muted p-4">
          {settled ? (
            /*
             * Nothing owed is stated in words, not as a green badge. A parent
             * who owes nothing needs reassurance, not a notification — and a
             * success colour here competes with the one case that does need
             * attention, two cards further down.
             */
            <>
              <p className="text-caption text-foreground-muted">Fees</p>
              <p className="mt-0.5 text-h3">Up to date</p>
            </>
          ) : (
            <>
              <p className="text-caption text-foreground-muted">Total due</p>
              <MoneyAmount
                paisa={outstandingPaisa}
                size="lg"
                tone="due"
                className="mt-0.5 block"
              />
            </>
          )}

          {hasPendingPayment ? (
            /*
             * The single easiest thing in this app to get wrong. A submitted
             * claim is NOT a settled fee: the amount above still stands until
             * the school confirms the money arrived, and this line says so
             * rather than letting the parent infer it.
             */
            <p className="mt-3 flex items-start gap-2 text-caption text-info-foreground">
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                A payment is awaiting verification. The amount above still shows as due
                until the school confirms it.
              </span>
            </p>
          ) : null}
        </div>

        <div className={cn('flex gap-2', inactive && 'flex-col')}>
          <Button variant="outline" asChild className="touch-target flex-1">
            <Link to={ROUTES.child(student.id)}>View profile</Link>
          </Button>

          {inactive ? (
            <p className="text-caption text-foreground-muted">
              {student.status === 'LEAVE'
                ? 'On leave — no fees are charged while away.'
                : 'No longer enrolled.'}
            </p>
          ) : hasPendingPayment ? (
            /*
             * A second claim for the same child is refused, so offering the
             * button and then explaining why it did not work is worse than
             * not offering it. The state is on the face of the control.
             */
            /*
             * `secondary`, not the default primary. Rendered in brand red at
             * 50% opacity it was the loudest element on the card — the one
             * control the parent cannot use outshouting the one they can.
             */
            <Button variant="secondary" disabled className="touch-target flex-1">
              <Clock /> Payment pending
            </Button>
          ) : settled ? null : (
            <Button asChild className="touch-target flex-1">
              <Link to={ROUTES.childPay(student.id)}>
                <Wallet /> Pay now
              </Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
