import { useState } from 'react'
import { useNavigate } from 'react-router'

import { ApiError } from '@/api/client'
import { ROUTES } from '@/app/routes'
import { useReturnFocus } from '@/lib/hooks/useReturnFocus'
import { ChargeLabel, MoneyAmount } from '@/components/display'
import { FormField } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { compareChargesOldestFirst } from '@/lib/charge'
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
  /**
   * Open against a student already chosen — the office is looking at their
   * ledger and should not have to find them again in a list of everyone.
   */
  forStudentId,
  /** And with these charges already ticked. */
  forChargeIds,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  forStudentId?: string
  forChargeIds?: readonly string[]
}) {
  const navigate = useNavigate()
  const [studentId, setStudentId] = useState(forStudentId ?? '')
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [amount, setAmount] = useState('')
  const [transactionId, setTransactionId] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  /**
   * Which charges the money is for, if the officer says.
   *
   * Empty is the normal case and means "oldest first" — the rule the school
   * has always run on. The tick-boxes exist because the paper receipt has
   * them: a parent handing over cash for a belt test says so, and the money
   * must be recordable that way instead of disappearing into three months
   * of arrears and producing a receipt the parent will dispute.
   */
  const [chargeIds, setChargeIds] = useState<readonly string[]>(forChargeIds ?? [])

  const students = useStudents({ page: 1, pageSize: 100, status: 'ACTIVE' })
  const fees = useStudentFees(studentId)
  const record = useRecordPayment()

  const outstanding = fees.data?.outstandingPaisa ?? 0

  /* Open charges, in the order money would settle them. */
  const openCharges = [...(fees.data?.rows ?? [])]
    .filter((charge) => charge.duePaisa > 0)
    .sort(compareChargesOldestFirst)

  const directed = chargeIds.length > 0
  /* What the ticked charges come to — the amount the officer most likely
   * wants, offered rather than forced. */
  const directedTotalPaisa = openCharges
    .filter((charge) => chargeIds.includes(charge.id))
    .reduce((total, charge) => total + charge.duePaisa, 0)

  function reset() {
    setStudentId(forStudentId ?? '')
    setMethod('CASH')
    setAmount('')
    setTransactionId('')
    setChargeIds(forChargeIds ?? [])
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
    /*
     * Refuse more than the ticked charges come to, rather than quietly
     * spilling the difference onto charges the officer did not pick. The
     * parent was told what they were paying for; the receipt has to agree.
     */
    if (directed && paisa > directedTotalPaisa) {
      setFieldError(
        'That is more than the charges you ticked come to. Untick to spread it, or lower the amount.',
      )
      return
    }

    record.mutate(
      {
        studentId,
        amountPaisa: paisa,
        method,
        transactionId: transactionId.trim() || null,
        paidAt: new Date().toISOString(),
        ...(directed ? { chargeIds } : {}),
      },
      {
        /*
         * Go straight to the receipt.
         *
         * The officer has just taken cash across a desk and the parent is
         * standing there waiting for their copy. Closing the dialog and
         * saying nothing left them with no way to reach the receipt at all,
         * which is the whole point of recording it.
         */
        onSuccess: (created) => {
          reset()
          onOpenChange(false)
          if (created.receiptId) navigate(ROUTES.receipt(created.receiptId))
        },
      },
    )
  }

  const serverError =
    record.error instanceof ApiError
      ? (Object.values(record.error.fieldErrors)[0] ?? record.error.message)
      : null

  const returnFocus = useReturnFocus(open)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent
        /*
         * Opened from state, not a `DialogTrigger`, so Radix has no element
         * to restore focus to and a keyboard user lands at the top of the
         * document having lost the row they came from.
         *
         * `ConfirmActionDialog` has always done this; the verify dialog did
         * too. This one never did, and nothing caught it until Verify was
         * deleted and the focus-trap test was repointed here — the dialog
         * the office now lives in was the one dialog without it.
         */
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          returnFocus()
        }}
      >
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
            {/* Locked when the dialog was opened from a student's own ledger:
             * re-choosing them is a step that can only go wrong. */}
            <Select
              value={studentId}
              onValueChange={setStudentId}
              disabled={forStudentId !== undefined}
            >
              <SelectTrigger
                id="record-student"
                disabled={students.isPending || forStudentId !== undefined}
              >
                <SelectValue
                  placeholder={
                    students.isPending ? 'Loading students…' : 'Choose a student'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {(students.data?.rows ?? []).map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.name} · {student.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/*
             * An empty picker has to say WHY it is empty.
             *
             * It used to render `students.data?.rows ?? []` and nothing else,
             * so a failed request and a school with no active students looked
             * identical: an officer holding cash saw "Choose a student" above
             * an empty list and had no way to tell whether to retry or to go
             * and admit the student first.
             */}
            {students.isError ? (
              <p className="mt-2 flex items-center gap-2 text-caption text-danger-foreground">
                The student list could not be loaded.
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void students.refetch()}
                >
                  Try again
                </Button>
              </p>
            ) : students.data?.rows.length === 0 ? (
              <p className="mt-2 text-caption text-foreground-muted">
                No active students yet. Admit a student before recording a payment.
              </p>
            ) : null}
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

          {/*
           * "On Account of" — the paper receipt's tick-boxes.
           *
           * Shown only when there is a real choice to make: with one open
           * charge there is nothing to direct, and the control would be a
           * question with one answer.
           */}
          {openCharges.length > 1 ? (
            <fieldset className="space-y-2">
              {/* `text-body-strong`, matching FormField's label: a fieldset
               * legend sits at the same level as "Student" and "Amount" and
               * has to look like it, or the group reads as a footnote to the
               * field above rather than as a field of its own. */}
              <legend className="block text-body-strong">On account of</legend>
              <p className="text-caption text-foreground-muted">
                Leave all unticked to clear the oldest charges first.
              </p>
              <ul className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
                {openCharges.map((charge) => (
                  <li key={charge.id}>
                    <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-body hover:bg-surface-muted">
                      <Checkbox
                        checked={chargeIds.includes(charge.id)}
                        onCheckedChange={(checked) => {
                          setChargeIds((current) =>
                            checked === true
                              ? [...current, charge.id]
                              : current.filter((id) => id !== charge.id),
                          )
                          setFieldError(null)
                        }}
                      />
                      <ChargeLabel charge={charge} className="flex-1" />
                      <MoneyAmount paisa={charge.duePaisa} size="sm" />
                    </label>
                  </li>
                ))}
              </ul>
              {directed ? (
                <p className="text-caption text-foreground-muted">
                  Ticked: <MoneyAmount paisa={directedTotalPaisa} size="sm" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="ml-2"
                    onClick={() => setAmount(paisaToDecimalString(directedTotalPaisa))}
                  >
                    Use this amount
                  </Button>
                </p>
              ) : null}
            </fieldset>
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
