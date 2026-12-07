import { useParams } from 'react-router'

import { ApiError } from '@/api/client'
import { ROUTES } from '@/app/routes'
import { BeltChip, DetailTabs, PageHeader, StatusBadge } from '@/components/display'
import { ErrorState, LoadingState, NotFoundState } from '@/components/feedback'
import { PaymentHistory } from './PaymentHistory'
import { ProfileTab } from './ProfileTab'

import { AdminFeeLedger } from './AdminFeeLedger'
import { useStudent, useStudentFees, useStudentPayments } from './queries'

/**
 * One student's record.
 *
 * The Profile and Payments tabs reuse the parent portal's components rather
 * than growing a second pair: the office and the family are looking at the
 * same facts, and two renderings of one record is how they start disagreeing.
 * The fee ledger differs because only the office can adjust or waive.
 */
export function StudentDetailPage() {
  const { studentId = '' } = useParams()

  const student = useStudent(studentId)
  const fees = useStudentFees(studentId)
  const payments = useStudentPayments(studentId)

  if (student.error instanceof ApiError && student.error.status === 404) {
    return <NotFoundState title="Student not found" />
  }
  if (student.isPending) return <LoadingState variant="detail" />
  if (student.isError) return <ErrorState onRetry={() => void student.refetch()} />

  const { student: record, parent } = student.data

  return (
    <div className="space-y-6">
      <PageHeader
        title={record.name}
        description={`${record.code} · ${record.schoolClass}`}
        actions={<StatusBadge domain="studentStatus" value={record.status} />}
      />

      <BeltChip belt={record.belt} />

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
              <AdminFeeLedger
                studentId={studentId}
                studentName={student.data?.student.name ?? ''}
                rows={fees.data.rows}
                outstandingPaisa={fees.data.outstandingPaisa}
              />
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
              <PaymentHistory
                rows={payments.data.rows}
                receiptHref={ROUTES.receipt}
              />
            ),
          },
          {
            value: 'profile',
            label: 'Profile',
            content: <ProfileTab student={record} parent={parent} />,
          },
        ]}
      />
    </div>
  )
}
