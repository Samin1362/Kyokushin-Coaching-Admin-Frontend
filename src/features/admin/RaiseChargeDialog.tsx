import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { FormField } from '@/components/form'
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
import { needsLabel } from '@/lib/charge'
import { takaToPaisa, TAKA_SIGN } from '@/lib/format'
import { statusLabel } from '@/lib/status'
import { type ChargeType, ONE_OFF_CHARGE_TYPES } from '@/types/domain'

import { useRaiseCharge } from './queries'

/**
 * Raise a one-off charge against a student.
 *
 * The seven types here are the school's paper receipt's "On Account of"
 * boxes, less `MONTHLY` — months come from billing, and one raised by hand
 * would bill the student twice for the same month.
 *
 * Deliberately NOT a page. The office raises a belt test fee while looking
 * at the student's ledger, and sending them to a form somewhere else loses
 * the context that tells them whether it is already there.
 */
const schema = z.object({
  type: z.string().min(1, 'Choose what this charge is for'),
  label: z.string(),
  amount: z.string().min(1, 'Enter an amount'),
  dueDate: z.string().min(1, 'Choose when it falls due'),
})

type FormValues = z.infer<typeof schema>

export function RaiseChargeDialog({
  studentId,
  studentName,
  open,
  onOpenChange,
}: {
  studentId: string
  studentName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const raise = useRaiseCharge(studentId)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { type: '', label: '', amount: '', dueDate: today() },
  })

  /* `useWatch`, not `watch()`: the React Compiler refuses to memoize a
   * component that calls `watch()`, because the function it returns cannot
   * be memoized safely. Same value, same subscription, no opt-out. */
  const type = useWatch({ control, name: 'type' })

  async function onSubmit(values: FormValues) {
    const paisa = takaToPaisa(values.amount)
    if (paisa === null || paisa <= 0) {
      setError('amount', { message: 'Enter an amount like 800 or 800.50' })
      return
    }
    if (needsLabel(values.type as ChargeType) && !values.label.trim()) {
      setError('label', { message: 'Say what this charge is for' })
      return
    }

    try {
      await raise.mutateAsync({
        studentId,
        type: values.type as Exclude<ChargeType, 'MONTHLY'>,
        label: values.label.trim() || null,
        feePaisa: paisa,
        dueDate: values.dueDate,
      })
      onOpenChange(false)
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Could not raise the charge. Try again.'
      setError('root', { message })
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        /* Start clean each time it opens: a fee left over from the last
         * student is the kind of thing that gets committed without being
         * read. Done here rather than in an effect, which both avoids a
         * render-then-clear flash and lets the React Compiler keep
         * optimising this component. */
        if (next) reset({ type: '', label: '', amount: '', dueDate: today() })
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <form onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate>
          <DialogHeader>
            <DialogTitle>Add a charge</DialogTitle>
            <DialogDescription>
              For {studentName}. This is money owed, not money received — record the
              payment separately when it arrives.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <FormField
              id="charge-type"
              label="On account of"
              required
              {...(errors.type?.message ? { error: errors.type.message } : {})}
            >
              <Select
                value={type}
                onValueChange={(next) =>
                  setValue('type', next, { shouldValidate: true })
                }
              >
                <SelectTrigger id="charge-type" aria-invalid={Boolean(errors.type)}>
                  <SelectValue placeholder="Choose one" />
                </SelectTrigger>
                <SelectContent>
                  {ONE_OFF_CHARGE_TYPES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {statusLabel('chargeType', value)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {/* Only `OTHER` carries a written label, exactly as on the form:
             * the other six name themselves. */}
            {needsLabel(type as ChargeType) ? (
              <FormField
                id="charge-label"
                label="What is it for?"
                required
                {...(errors.label?.message ? { error: errors.label.message } : {})}
              >
                <Input
                  id="charge-label"
                  placeholder="Seminar"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.label)}
                  {...register('label')}
                />
              </FormField>
            ) : null}

            <FormField
              id="charge-amount"
              label="Amount"
              required
              {...(errors.amount?.message ? { error: errors.amount.message } : {})}
            >
              <div className="relative">
                <span
                  className="absolute top-1/2 left-3 -translate-y-1/2 text-foreground-muted"
                  aria-hidden="true"
                >
                  {TAKA_SIGN}
                </span>
                <Input
                  id="charge-amount"
                  inputMode="decimal"
                  autoComplete="off"
                  className="pl-8 tabular"
                  aria-invalid={Boolean(errors.amount)}
                  {...register('amount')}
                />
              </div>
            </FormField>

            <FormField
              id="charge-due"
              label="Due on"
              required
              {...(errors.dueDate?.message ? { error: errors.dueDate.message } : {})}
            >
              <Input
                id="charge-due"
                type="date"
                aria-invalid={Boolean(errors.dueDate)}
                {...register('dueDate')}
              />
            </FormField>

            {errors.root?.message ? (
              <p role="alert" className="text-caption text-danger-strong">
                {errors.root.message}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={raise.isPending}>
              Add charge
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}
