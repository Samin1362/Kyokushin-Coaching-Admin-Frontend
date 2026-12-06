import { Wallet } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { ROUTES } from '@/app/routes'
import { BeltChip, DetailTabs, PageHeader } from '@/components/display'
import { ErrorState, LoadingState, NotFoundState } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/api/client'

import { FeesTab } from './FeesTab'
import { PaymentHistory } from './PaymentHistory'
import { ProfileTab } from './ProfileTab'
import { useChild, useChildFees, useChildPayments } from './queries'

/** One child: profile, fee ledger and payment history. */
export function ChildPage() {
  const { studentId = '' } = useParams()

  const child = useChild(studentId)
  const fees = useChildFees(studentId)
  const payments = useChildPayments(studentId)

  /*
   * The backend answers 404 for another family's child as well as for one
   * that does not exist — a 403 would confirm the child is real. The portal
   * must not undo that by saying "not yours".
   */
  if (child.error instanceof ApiError && child.error.status === 404) {
    return <NotFoundState title="Student not found" />
  }

  if (child.isPending) return <LoadingState variant="detail" />
  if (child.isError) return <ErrorState onRetry={() => void child.refetch()} />

  const { student, parent } = child.data
  const settled = fees.data?.outstandingPaisa === 0
  /* Same rule as the card: a claim is already in, so a second one is refused. */
  const payable = student.status === 'ACTIVE' && !settled && !fees.data?.pendingPayment

  return (
    <div className="space-y-6">
      <PageHeader
        title={student.name}
        description={`${student.code} · ${student.schoolClass}`}
        actions={
          payable ? (
            <Button asChild>
              <Link to={ROUTES.childPay(student.id)}>
                <Wallet /> Pay now
              </Link>
            </Button>
          ) : null
        }
      />

      <BeltChip belt={student.belt} />

      <DetailTabs
        defaultValue="fees"
        tabs={[
          {
            value: 'fees',
            label: 'Fees',
            content: fees.isPending ? (
              <LoadingState variant="table" rows={4} />
            ) : fees.isError ? (
              <ErrorState onRetry={() => void fees.refetch()} />
            ) : (
              <FeesTab ledger={fees.data} />
            ),
          },
          {
            value: 'payments',
            label: 'Payments',
            ...(payments.data ? { count: payments.data.rows.length } : {}),
            content: payments.isPending ? (
              <LoadingState variant="table" rows={3} />
            ) : payments.isError ? (
              <ErrorState onRetry={() => void payments.refetch()} />
            ) : (
              <PaymentHistory rows={payments.data.rows} />
            ),
          },
          {
            value: 'profile',
            label: 'Profile',
            content: <ProfileTab student={student} parent={parent} />,
          },
        ]}
      />
    </div>
  )
}
