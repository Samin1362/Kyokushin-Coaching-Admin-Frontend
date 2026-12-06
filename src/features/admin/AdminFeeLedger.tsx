import { Pencil } from 'lucide-react'
import { useState } from 'react'

import { PERMISSIONS } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { MoneyAmount, MonthLabel, StatusBadge } from '@/components/display'
import { ConfirmActionDialog, EmptyState } from '@/components/feedback'
import { FormField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/cn'
import { formatBillingMonth } from '@/lib/datetime'
import { paisaToDecimalString, takaToPaisa, TAKA_SIGN } from '@/lib/format'
import type { FeePeriod } from '@/types/domain'

import { useAdjustFee } from './queries'

/**
 * The month ledger, with the office's two levers: adjust the fee, or waive it.
 *
 * Waiving sets the fee to whatever was already paid — so the month owes
 * nothing without pretending money arrived. Zeroing what was paid instead
 * would erase a real part-payment and the receipt that proves it.
 */
export function AdminFeeLedger({
  studentId,
  rows,
  outstandingPaisa,
}: {
  studentId: string
  rows: readonly FeePeriod[]
  outstandingPaisa: number
}) {
  const { can } = useAuth()
  const adjust = useAdjustFee(studentId)
  const mayManage = can(PERMISSIONS.feesManage)

  const [editing, setEditing] = useState<FeePeriod | null>(null)
  const [waiving, setWaiving] = useState<FeePeriod | null>(null)
  const [feeText, setFeeText] = useState('')
  const [feeError, setFeeError] = useState<string | null>(null)

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No fees generated"
        description="A student on leave or who has left is not billed."
      />
    )
  }

  const ordered = [...rows].sort((a, b) => b.year - a.year || b.month - a.month)

  function openEdit(period: FeePeriod) {
    setEditing(period)
    setFeeText(paisaToDecimalString(period.feePaisa))
    setFeeError(null)
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex items-baseline justify-between gap-4">
          <span className="text-body text-foreground-muted">Outstanding</span>
          {outstandingPaisa === 0 ? (
            <span className="text-h3">Up to date</span>
          ) : (
            <MoneyAmount paisa={outstandingPaisa} size="lg" tone="due" />
          )}
        </CardContent>
      </Card>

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
            <span className="text-overline text-foreground-muted uppercase">Month</span>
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
                <MonthLabel
                  year={row.year}
                  month={row.month}
                  className="text-body-strong"
                />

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
                    {mayManage && row.status !== 'WAIVED' ? (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(row)}
                          aria-label={`Adjust the fee for ${formatBillingMonth(row)}`}
                        >
                          <Pencil />
                        </Button>
                        {row.duePaisa > 0 ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setWaiving(row)}
                            aria-label={`Waive ${formatBillingMonth(row)}`}
                          >
                            Waive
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
          target={formatBillingMonth(editing)}
          effect="Changes what this month costs. Anything already paid stays paid, and the amount due is recalculated."
          reason="none"
          confirmLabel="Save fee"
          loading={adjust.isPending}
          confirmDisabled={takaToPaisa(feeText) === null}
          fields={
            <FormField
              id="fee-amount"
              label="Monthly fee"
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
              { feePeriodId: editing.id, feePaisa: paisa },
              { onSuccess: () => setEditing(null) },
            )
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
          title="Waive this month"
          target={formatBillingMonth(waiving)}
          effect="The month stops being owed. Anything already paid stays paid and keeps its receipt — this forgives the remainder, it does not refund."
          reason="required"
          reasonHint="Recorded against this fee period. Say why the school is forgiving it."
          confirmLabel="Waive fee"
          loading={adjust.isPending}
          onConfirm={() => {
            adjust.mutate(
              { feePeriodId: waiving.id, waive: true },
              { onSuccess: () => setWaiving(null) },
            )
          }}
        />
      ) : null}
    </div>
  )
}
