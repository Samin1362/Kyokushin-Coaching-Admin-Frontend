import { useState } from 'react'

import { ApiError } from '@/api/client'
import { MoneyAmount } from '@/components/display'
import { FormField } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { paisaToDecimalString, takaToPaisa, TAKA_SIGN } from '@/lib/format'
import { statusLabel } from '@/lib/status'
import type { PaymentMethod } from '@/types/domain'

import { useRecordPayment, useStudentFees, useStudents } from './queries'

const METHODS: readonly PaymentMethod[] = ['CASH', 'BKASH', 'NAGAD', 'BANK', 'CARD']

/**
 * Record a payment taken at the office.
 *
 * Verified on creation, unlike a parent's claim: the officer has the cash or
 * the terminal slip in their hand, so there is nothing left to check. Routing
 * it through the queue would mean the office verifying its own paperwork.
 *
 * CASH appears here and nowhere in the parent portal — an unverifiable claim
 * of "I paid cash" is exactly what the queue cannot resolve.
 */
export function RecordPaymentDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [studentId, setStudentId] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [amount, setAmount] = useState('')
  const [transactionId, setTransactionId] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)

  const students = useStudents({ page: 1, pageSize: 100, status: 'ACTIVE' })
  const fees = useStudentFees(studentId)
  const record = useRecordPayment()

  const outstanding = fees.data?.outstandingPaisa ?? 0

  function reset() {
    setStudentId('')
    setMethod('CASH')
    setAmount('')
    setTransactionId('')
    setFieldError(null)
    record.reset()
  }

  function submit() {
    setFieldError(null)
    const paisa = takaToPaisa(amount)
    if (!studentId) {
      setFieldError('Choose a student.')
      return
    }
    if (paisa === null || paisa <= 0) {
      setFieldError('Enter an amount like 1200 or 1200.50')
      return
    }
    if (paisa > outstanding) {
      setFieldError('That is more than the outstanding total.')
      return
    }

    record.mutate(
      {
        studentId,
        amountPaisa: paisa,
        method,
        transactionId: transactionId.trim() || null,
        paidAt: new Date().toISOString(),
      },
      {
        onSuccess: () => {
          reset()
          onOpenChange(false)
        },
      },
    )
  }

  const serverError =
    record.error instanceof ApiError
      ? (Object.values(record.error.fieldErrors)[0] ?? record.error.message)
      : null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>
            For money taken at the office. This is credited to the ledger immediately
            and a receipt is generated — there is nothing left to verify.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {(fieldError ?? serverError) ? (
            <Alert variant="destructive">
              <AlertDescription>{fieldError ?? serverError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField id="record-student" label="Student" required>
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger id="record-student">
                <SelectValue placeholder="Choose a student" />
              </SelectTrigger>
              <SelectContent>
                {(students.data?.rows ?? []).map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.name} · {student.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          {studentId ? (
            <p className="text-caption text-foreground-muted">
              Outstanding: <MoneyAmount paisa={outstanding} size="sm" tone="due" />
              {outstanding > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-2"
                  onClick={() => setAmount(paisaToDecimalString(outstanding))}
                >
                  Use full amount
                </Button>
              ) : null}
            </p>
          ) : null}

          <FormField id="record-method" label="Method" required>
            <Select
              value={method}
              onValueChange={(next) => setMethod(next as PaymentMethod)}
            >
              <SelectTrigger id="record-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METHODS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {statusLabel('paymentMethod', value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField id="record-amount" label="Amount" required>
            <div className="relative">
              <span
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-foreground-muted"
                aria-hidden="true"
              >
                {TAKA_SIGN}
              </span>
              <Input
                id="record-amount"
                inputMode="decimal"
                className="pl-8 tabular"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>
          </FormField>

          <FormField
            id="record-txn"
            label="Reference"
            hint={
              method === 'CASH'
                ? 'Optional — a cash receipt book number, if you use one.'
                : 'The transaction ID or terminal approval code.'
            }
          >
            <Input
              id="record-txn"
              value={transactionId}
              onChange={(event) => setTransactionId(event.target.value)}
            />
          </FormField>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={record.isPending}>
            Record payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
