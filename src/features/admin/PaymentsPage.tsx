import { AlertTriangle, Check, FileText, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { ApiError } from '@/api/client'
import { ROUTES } from '@/app/routes'
import { PERMISSIONS } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import {
  MoneyAmount,
  MonthLabel,
  PageHeader,
  PaymentMethod,
  StatusBadge,
} from '@/components/display'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDate, formatDateTime } from '@/lib/datetime'
import type { FeePeriod, Payment } from '@/types/domain'

import { RecordPaymentDialog } from './RecordPaymentDialog'
import { RejectDialog, VerifyDialog } from './VerifyDialog'
import {
  usePayments,
  useRejectPayment,
  useStudentFees,
  useVerifyPayment,
} from './queries'

/**
 * What the claim will settle, and whether the amount matches.
 *
 * The officer is comparing three things: what the parent says they sent, what
 * the ledger says is owed, and what the slip shows. Surfacing the first two
 * side by side is most of the job.
 */
function ClaimDetail({ payment }: { payment: Payment }) {
  const fees = useStudentFees(payment.studentId)
  const owing: readonly FeePeriod[] =
    fees.data?.rows.filter((row) => row.duePaisa > 0) ?? []

  const outstanding = fees.data?.outstandingPaisa ?? 0
  const overpaying = outstanding > 0 && payment.amountPaisa > outstanding

  return (
    <div className="space-y-3 rounded-lg bg-surface-muted p-4">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
        <div>
          <dt className="text-overline text-foreground-muted uppercase">Claimed</dt>
          <dd>
            <MoneyAmount paisa={payment.amountPaisa} className="text-body-strong" />
          </dd>
        </div>
        <div>
          <dt className="text-overline text-foreground-muted uppercase">Outstanding</dt>
          <dd>
            {fees.isPending ? (
              <span className="text-foreground-muted">…</span>
            ) : (
              <MoneyAmount
                paisa={outstanding}
                tone={outstanding > 0 ? 'due' : 'muted'}
              />
            )}
          </dd>
        </div>
        <div>
          <dt className="text-overline text-foreground-muted uppercase">Submitted</dt>
          <dd className="text-caption">{formatDateTime(payment.submittedAt)}</dd>
        </div>
      </dl>

      {overpaying ? (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertDescription>
            The claim is larger than what is owed. Check it before verifying —
            overpayment has nowhere to go until the school decides whether it is credit
            or a correction.
          </AlertDescription>
        </Alert>
      ) : null}

      {owing.length > 0 ? (
        <p className="text-caption text-foreground-muted">
          Oldest unpaid: <MonthLabel year={owing[0]!.year} month={owing[0]!.month} />
        </p>
      ) : null}

      {payment.slipUrl ? (
        <p className="flex items-center gap-2 text-caption text-foreground-muted">
          <FileText className="size-4" aria-hidden="true" />
          Slip attached ({payment.slipUrl.split('/').pop()}) — file storage arrives in
          Phase 9, so it cannot be previewed yet.
        </p>
      ) : (
        <p className="text-caption text-foreground-muted">No slip attached.</p>
      )}
    </div>
  )
}

function ClaimRow({ payment }: { payment: Payment }) {
  const { can } = useAuth()
  const [verifying, setVerifying] = useState(false)
  const [rejecting, setRejecting] = useState(false)

  const fees = useStudentFees(payment.studentId)
  const verify = useVerifyPayment()
  const reject = useRejectPayment()

  const owing = fees.data?.rows.filter((row) => row.duePaisa > 0) ?? []
  const mayAct = can(PERMISSIONS.paymentsVerify) && payment.status === 'SUBMITTED'

  const error = verify.error ?? reject.error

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
          <StatusBadge domain="paymentStatus" value={payment.status} />
        </div>

        {payment.status === 'SUBMITTED' ? <ClaimDetail payment={payment} /> : null}

        {payment.status === 'REJECTED' && payment.rejectionReason ? (
          <p className="rounded-lg bg-danger-soft p-3 text-caption text-danger-foreground">
            Rejected: {payment.rejectionReason}
          </p>
        ) : null}

        {error instanceof ApiError ? (
          <Alert variant="destructive">
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {mayAct ? (
            <>
              <Button onClick={() => setVerifying(true)}>
                <Check /> Verify
              </Button>
              <Button variant="outline" onClick={() => setRejecting(true)}>
                <X /> Reject
              </Button>
            </>
          ) : null}

          {payment.receiptId ? (
            <Button variant="outline" asChild>
              <Link to={ROUTES.receipt(payment.receiptId)}>
                <FileText /> Receipt
              </Link>
            </Button>
          ) : null}

          {payment.verifiedAt ? (
            <span className="text-caption text-foreground-muted">
              Verified {formatDateTime(payment.verifiedAt)}
            </span>
          ) : null}
        </div>
      </CardContent>

      {mayAct ? (
        <>
          <VerifyDialog
            payment={payment}
            willSettle={owing}
            open={verifying}
            onOpenChange={setVerifying}
            loading={verify.isPending}
            onConfirm={() => {
              verify.mutate(
                { paymentId: payment.id, studentId: payment.studentId },
                { onSuccess: () => setVerifying(false) },
              )
            }}
          />
          <RejectDialog
            payment={payment}
            open={rejecting}
            onOpenChange={setRejecting}
            loading={reject.isPending}
            onConfirm={(reason) => {
              reject.mutate(
                { paymentId: payment.id, reason },
                { onSuccess: () => setRejecting(false) },
              )
            }}
          />
        </>
      ) : null}
    </Card>
  )
}

const TABS = [
  { value: 'SUBMITTED', label: 'Awaiting verification' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ALL', label: 'All' },
] as const

export function PaymentsPage() {
  const { can } = useAuth()
  const [tab, setTab] = useState<string>('SUBMITTED')
  const [recording, setRecording] = useState(false)

  const query = usePayments(tab === 'ALL' ? undefined : tab)
  const rows = query.data?.rows ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Check what parents have submitted against the school's own records."
        actions={
          can(PERMISSIONS.paymentsRecord) ? (
            <Button onClick={() => setRecording(true)}>
              <Plus /> Record payment
            </Button>
          ) : null
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="scroll-x">
          {TABS.map((entry) => (
            <TabsTrigger key={entry.value} value={entry.value}>
              {entry.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {query.isPending ? (
        <LoadingState variant="cards" rows={3} />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={
            tab === 'SUBMITTED' ? 'Nothing awaiting verification' : 'No payments here'
          }
          description={
            tab === 'SUBMITTED'
              ? 'Claims submitted by parents appear here for checking.'
              : 'Try another tab.'
          }
        />
      ) : (
        <div className="space-y-4">
          {rows.map((payment) => (
            <ClaimRow key={payment.id} payment={payment} />
          ))}
        </div>
      )}

      <RecordPaymentDialog open={recording} onOpenChange={setRecording} />
    </div>
  )
}
