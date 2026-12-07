import { Banknote, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { ChargeLabel, MoneyAmount, StatusBadge } from '@/components/display'
import { ConfirmActionDialog, EmptyState } from '@/components/feedback'
import { FormField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/cn'
import { chargeName, compareChargesOldestFirst } from '@/lib/charge'
import { paisaToDecimalString, takaToPaisa, TAKA_SIGN } from '@/lib/format'
import type { Charge } from '@/types/domain'

import { RaiseChargeDialog } from './RaiseChargeDialog'
import { RecordPaymentDialog } from './RecordPaymentDialog'
import { useAdjustFee, useDeleteCharge } from './queries'

/** Does this charge belong to a month? Only `MONTHLY` does. */
function isMonthly(charge: Charge): boolean {
  return charge.type === 'MONTHLY'
}

/**
 * The charge ledger, with the office's levers: adjust, waive or remove.
 *
 * Waiving sets the fee to whatever was already paid — so the charge owes
 * nothing without pretending money arrived. Zeroing what was paid instead
 * would erase a real part-payment and the receipt that proves it.
 */
export function AdminFeeLedger({
  studentId,
  studentName,
  rows,
  outstandingPaisa,
}: {
  studentId: string
  studentName: string
  rows: readonly Charge[]
  outstandingPaisa: number
}) {
  const adjust = useAdjustFee(studentId)
  const remove = useDeleteCharge(studentId)

  const [raising, setRaising] = useState(false)
  const [editing, setEditing] = useState<Charge | null>(null)
  const [waiving, setWaiving] = useState<Charge | null>(null)
  const [removing, setRemoving] = useState<Charge | null>(null)
  /* The charge the office is taking money for, if they started here. */
  const [takingFor, setTakingFor] = useState<Charge | null>(null)
  const [feeText, setFeeText] = useState('')
  const [feeError, setFeeError] = useState<string | null>(null)

  /*
   * An empty ledger still gets the button. A student on leave is not billed
   * monthly, but the school can still charge them for a camp — and the
   * admission fee is raised before the first month exists.
   */
  if (rows.length === 0) {
    return (
      <>
        <EmptyState
          title="No fees generated"
          description="A student on leave or who has left is not billed monthly."
          action={
            <Button variant="secondary" onClick={() => setRaising(true)}>
              <Plus />
              Add a charge
            </Button>
          }
        />
        <RaiseChargeDialog
          studentId={studentId}
          studentName={studentName}
          open={raising}
          onOpenChange={setRaising}
        />
      </>
    )
  }

  /* Newest first, the reverse of the order money settles in. */
  const ordered = [...rows].sort((a, b) => compareChargesOldestFirst(b, a))

  function openEdit(period: Charge) {
    setEditing(period)
    setFeeText(paisaToDecimalString(period.feePaisa))
    setFeeError(null)
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-4">
            <span className="text-body text-foreground-muted">Outstanding</span>
            {outstandingPaisa === 0 ? (
              <span className="text-h3">Up to date</span>
            ) : (
              <MoneyAmount paisa={outstandingPaisa} size="lg" tone="due" />
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setRaising(true)}>
            <Plus />
            Add a charge
          </Button>
        </CardContent>
      </Card>

      <RaiseChargeDialog
        studentId={studentId}
        studentName={studentName}
        open={raising}
        onOpenChange={setRaising}
      />

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {/*
           * A real grid with ONE header row, not a list that repeats its
           * labels.
           *
           * The first version rendered FEE / PAID / DUE above the figures on
           * every row — thirty-six labels for twelve months — and because each
           * label-and-value pair sized to its own content, no two rows lined
           * up. Columns that do not align cannot be compared down, which is
           * the only thing a ledger is for.
           *
           * Below `sm` the grid collapses and the labels come back, since
           * there is no column to align to and a bare figure is unreadable.
           */}
          <div
            className="hidden grid-cols-[1fr_repeat(3,6rem)_6rem_7rem] items-center gap-x-4 border-b border-border bg-surface-muted px-4 py-2.5 sm:grid"
            aria-hidden="true"
          >
            {/* "Charge", not "Month": this column now holds belt tests and camps
             * as well as the twelve monthly fees. */}
            <span className="text-overline text-foreground-muted uppercase">
              Charge
            </span>
            <span className="text-right text-overline text-foreground-muted uppercase">
              Fee
            </span>
            <span className="text-right text-overline text-foreground-muted uppercase">
              Paid
            </span>
            <span className="text-right text-overline text-foreground-muted uppercase">
              Due
            </span>
            <span className="text-overline text-foreground-muted uppercase">
              Status
            </span>
            <span className="sr-only">Actions</span>
          </div>

          <ul className="divide-y divide-border">
            {ordered.map((row) => (
              <li
                key={row.id}
                className={cn(
                  'px-4 py-3',
                  'sm:grid sm:grid-cols-[1fr_repeat(3,6rem)_6rem_7rem] sm:items-center sm:gap-x-4',
                  row.duePaisa > 0 && 'bg-danger-soft/30',
                )}
              >
                <ChargeLabel charge={row} className="text-body-strong" />

                {/* Stacked label+value below sm; bare aligned figures above. */}
                <div className="mt-2 flex gap-6 sm:mt-0 sm:contents">
                  <div className="sm:text-right">
                    <span className="block text-overline text-foreground-muted uppercase sm:hidden">
                      Fee
                    </span>
                    <MoneyAmount paisa={row.feePaisa} size="sm" />
                  </div>
                  <div className="sm:text-right">
                    <span className="block text-overline text-foreground-muted uppercase sm:hidden">
                      Paid
                    </span>
                    <MoneyAmount
                      paisa={row.paidPaisa}
                      size="sm"
                      tone={row.paidPaisa > 0 ? 'paid' : 'muted'}
                    />
                  </div>
                  <div className="sm:text-right">
                    <span className="block text-overline text-foreground-muted uppercase sm:hidden">
                      Due
                    </span>
                    <MoneyAmount
                      paisa={row.duePaisa}
                      size="sm"
                      tone={row.duePaisa > 0 ? 'due' : 'muted'}
                    />
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 sm:contents">
                  {/* `justify-self-start`: a grid child stretches by default,
                      which pulled the pills out to the full column width. */}
                  <span className="sm:justify-self-start">
                    <StatusBadge domain="feeStatus" value={row.status} />
                  </span>

                  {/* Always rendered, so the actions column keeps its width and
                      a row without a Waive button does not shift the others. */}
                  <div className="flex justify-end gap-1">
                    {row.status !== 'WAIVED' ? (
                      <>
                        {/*
                         * Take the money right here.
                         *
                         * The office is already looking at the charge. Making
                         * them leave for the Payments page and find the same
                         * student in a list of everyone is the step where the
                         * wrong student gets credited.
                         */}
                        {row.duePaisa > 0 ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setTakingFor(row)}
                            aria-label={`Take payment for ${chargeName(row)}`}
                          >
                            <Banknote />
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(row)}
                          aria-label={`Adjust the fee for ${chargeName(row)}`}
                        >
                          <Pencil />
                        </Button>
                        {row.duePaisa > 0 ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setWaiving(row)}
                            aria-label={`Waive ${chargeName(row)}`}
                          >
                            Waive
                          </Button>
                        ) : null}
                        {/*
                         * Remove, for a charge raised by mistake.
                         *
                         * Only on a ONE-OFF charge with nothing paid against
                         * it. A month is generated by billing and deleting
                         * one would simply regenerate; a charge money has
                         * landed on must be waived instead, which keeps the
                         * payment and the receipt the parent is holding.
                         */}
                        {!isMonthly(row) && row.paidPaisa === 0 ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setRemoving(row)}
                            aria-label={`Remove ${chargeName(row)}`}
                          >
                            <Trash2 />
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {editing ? (
        <ConfirmActionDialog
          open
          onOpenChange={(next) => {
            if (!next) setEditing(null)
          }}
          severity="warning"
          title="Adjust the fee"
          target={chargeName(editing)}
          effect={`Changes what ${isMonthly(editing) ? 'this month' : 'this charge'} costs. Anything already paid stays paid, and the amount due is recalculated.`}
          reason="none"
          confirmLabel="Save fee"
          loading={adjust.isPending}
          confirmDisabled={takaToPaisa(feeText) === null}
          fields={
            <FormField
              id="fee-amount"
              /* The field is named for the charge in front of the officer.
               * Labelling a camp fee "Monthly fee" is simply false, and it
               * is the label they read before typing a number. */
              label={isMonthly(editing) ? 'Monthly fee' : 'Amount'}
              required
              {...(feeError ? { error: feeError } : {})}
            >
              <div className="relative">
                <span
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-foreground-muted"
                  aria-hidden="true"
                >
                  {TAKA_SIGN}
                </span>
                <Input
                  id="fee-amount"
                  inputMode="decimal"
                  className="pl-8 tabular"
                  value={feeText}
                  onChange={(event) => setFeeText(event.target.value)}
                />
              </div>
            </FormField>
          }
          onConfirm={() => {
            const paisa = takaToPaisa(feeText)
            if (paisa === null || paisa < 0) {
              setFeeError('Enter an amount like 1200 or 1200.50')
              return
            }
            adjust.mutate(
              { chargeId: editing.id, feePaisa: paisa },
              { onSuccess: () => setEditing(null) },
            )
          }}
        />
      ) : null}

      {takingFor ? (
        <RecordPaymentDialog
          open
          onOpenChange={(next) => {
            if (!next) setTakingFor(null)
          }}
          forStudentId={studentId}
          forChargeIds={[takingFor.id]}
        />
      ) : null}

      {removing ? (
        <ConfirmActionDialog
          open
          onOpenChange={(next) => {
            if (!next) setRemoving(null)
          }}
          severity="critical"
          title="Remove this charge"
          target={chargeName(removing)}
          effect="Deletes it outright, as though it had never been raised. Use this for a charge entered by mistake — to forgive a real debt, waive it instead so the record survives."
          reason="none"
          confirmLabel="Remove charge"
          loading={remove.isPending}
          onConfirm={() => {
            remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })
          }}
        />
      ) : null}

      {waiving ? (
        <ConfirmActionDialog
          open
          onOpenChange={(next) => {
            if (!next) setWaiving(null)
          }}
          severity="critical"
          title={isMonthly(waiving) ? 'Waive this month' : 'Waive this charge'}
          target={chargeName(waiving)}
          effect={`${isMonthly(waiving) ? 'The month' : 'The charge'} stops being owed. Anything already paid stays paid and keeps its receipt — this forgives the remainder, it does not refund.`}
          reason="required"
          reasonHint="Recorded against this charge. Say why the school is forgiving it."
          confirmLabel="Waive fee"
          loading={adjust.isPending}
          onConfirm={() => {
            adjust.mutate(
              { chargeId: waiving.id, waive: true },
              { onSuccess: () => setWaiving(null) },
            )
          }}
        />
      ) : null}
    </div>
  )
}
