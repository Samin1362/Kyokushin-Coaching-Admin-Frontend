import { zodResolver } from '@hookform/resolvers/zod'
import { Clock, Info } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { ROUTES } from '@/app/routes'
import { MoneyAmount, MonthLabel, PageHeader } from '@/components/display'
import { ErrorState, LoadingState, NotFoundState } from '@/components/feedback'
import { FormField } from '@/components/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { paisaToDecimalString, takaToPaisa, TAKA_SIGN } from '@/lib/format'

import { MethodPicker } from './MethodPicker'
import { useChild, useChildFees, useSubmitPayment } from './queries'

const schema = z.object({
  /* Validated as a string, because the field holds taka and the model holds
   * paisa — converting before validation would lose what the parent typed. */
  amount: z.string().trim().min(1, 'Enter an amount'),
  method: z.enum(['BKASH', 'NAGAD', 'BANK', 'CARD']),
  transactionId: z.string().trim(),
  paidAt: z.string().min(1, 'Enter the date you paid'),
})

type FormValues = z.infer<typeof schema>

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * Submit a payment claim.
 *
 * This records a payment that already happened — by bKash, Nagad, bank or at
 * the office card terminal — so the school can verify it against their own
 * records. Nothing here moves money, and the screen never implies it does.
 */
export function PayPage() {
  const { studentId = '' } = useParams()
  const navigate = useNavigate()

  const child = useChild(studentId)
  const fees = useChildFees(studentId)
  const submit = useSubmitPayment(studentId)

  const [slipName, setSlipName] = useState<string | null>(null)
  const [slipError, setSlipError] = useState<string | null>(null)

  const outstanding = fees.data?.outstandingPaisa ?? 0

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: {
      amount: paisaToDecimalString(outstanding),
      method: 'BKASH',
      transactionId: '',
      paidAt: todayIso(),
    },
  })

  /*
   * `useWatch`, not `watch()`: the latter returns a fresh function each
   * render that React Compiler cannot memoize safely, which ESLint flags.
   */
  const method = useWatch({ control, name: 'method' })
  const amountText = useWatch({ control, name: 'amount' })
  const amountPaisa = takaToPaisa(amountText ?? '')

  if (child.error instanceof ApiError && child.error.status === 404) {
    return <NotFoundState title="Student not found" />
  }
  if (child.isPending || fees.isPending) return <LoadingState variant="form" />
  if (child.isError) return <ErrorState onRetry={() => void child.refetch()} />
  if (fees.isError) return <ErrorState onRetry={() => void fees.refetch()} />

  const { student } = child.data
  const pending = fees.data.pendingPayment

  if (outstanding === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Pay fees" description={student.name} />
        <Alert>
          <Info />
          <AlertTitle>Nothing to pay</AlertTitle>
          <AlertDescription>
            {student.name}&rsquo;s fees are up to date.{' '}
            <Link to={ROUTES.child(student.id)} className="underline">
              View the fee history
            </Link>
            .
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (pending) {
    /*
     * One claim at a time. A parent who submits twice because the first did
     * not visibly clear their dues creates two claims for one transfer, and
     * the office has to work out which is real.
     */
    return (
      <div className="space-y-6">
        <PageHeader title="Pay fees" description={student.name} />
        <Alert>
          <Clock />
          <AlertTitle>A payment is already awaiting verification</AlertTitle>
          <AlertDescription>
            You submitted <MoneyAmount paisa={pending.amountPaisa} size="sm" /> and the
            school has not confirmed it yet. Please wait for that to be checked before
            submitting another.{' '}
            <Link to={ROUTES.child(student.id)} className="underline">
              View fee history
            </Link>
            .
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  /* What this amount will settle, oldest month first. Provisional: the school
   * applies it on verification. */
  const preview = (() => {
    if (amountPaisa === null || amountPaisa <= 0) return []
    const owing = [...fees.data.rows]
      .filter((row) => row.duePaisa > 0)
      .sort((a, b) => a.year - b.year || a.month - b.month)

    let remaining = amountPaisa
    const out: { key: string; year: number; month: number; paisa: number }[] = []
    for (const row of owing) {
      if (remaining <= 0) break
      const applied = Math.min(remaining, row.duePaisa)
      out.push({ key: row.id, year: row.year, month: row.month, paisa: applied })
      remaining -= applied
    }
    return out
  })()

  async function onSubmit(values: FormValues) {
    const paisa = takaToPaisa(values.amount)
    if (paisa === null || paisa <= 0) {
      setError('amount', { message: 'Enter an amount like 1200 or 1200.50' })
      return
    }
    if (paisa > outstanding) {
      setError('amount', {
        message: `That is more than the ${TAKA_SIGN}${paisaToDecimalString(outstanding)} outstanding.`,
      })
      return
    }
    if (!values.transactionId) {
      setError('transactionId', { message: 'Enter the transaction ID' })
      return
    }

    try {
      await submit.mutateAsync({
        studentId,
        amountPaisa: paisa,
        method: values.method,
        transactionId: values.transactionId,
        paidAt: new Date(values.paidAt).toISOString(),
        slipName,
      })
      await navigate(ROUTES.child(studentId), { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof FormValues, { message })
        }
      }
    }
  }

  function onSlipChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setSlipError(null)
    if (!file) {
      setSlipName(null)
      return
    }
    /* Checked here for a quick answer; the server checks again in Phase 9,
     * because a client-side check is a courtesy, not a control. */
    if (!/^image\/(jpeg|png|webp)$|^application\/pdf$/.test(file.type)) {
      setSlipError('Attach a JPG, PNG or PDF.')
      setSlipName(null)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setSlipError('That file is larger than 5 MB.')
      setSlipName(null)
      return
    }
    setSlipName(file.name)
  }

  const submitError =
    submit.error instanceof ApiError &&
    Object.keys(submit.error.fieldErrors).length === 0
      ? submit.error.message
      : null

  return (
    <div className="space-y-6">
      <PageHeader title="Pay fees" description={student.name} />

      <Card>
        <CardContent className="flex items-baseline justify-between gap-4">
          <span className="text-body text-foreground-muted">Total outstanding</span>
          <MoneyAmount paisa={outstanding} size="lg" tone="due" />
        </CardContent>
      </Card>

      <Alert>
        <Info />
        <AlertTitle>This records a payment you have already made</AlertTitle>
        <AlertDescription>
          Send the money first — by bKash, Nagad, bank transfer, or at the office card
          terminal — then fill this in so the school can match it to your account.
        </AlertDescription>
      </Alert>

      <form onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate>
        <div className="space-y-6">
          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>How did you pay?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <MethodPicker
                value={method}
                onChange={(next) => setValue('method', next, { shouldValidate: true })}
                invalid={Boolean(errors.method)}
              />

              {method === 'CARD' ? (
                <p className="text-caption text-foreground-muted">
                  Card payments are taken at the office terminal. Enter the approval
                  code from your slip below. Online card payment arrives later — the
                  school will never ask for your card number here.
                </p>
              ) : null}

              <FormField
                id="transactionId"
                label={method === 'CARD' ? 'Approval code' : 'Transaction ID'}
                hint={
                  method === 'BKASH' || method === 'NAGAD'
                    ? 'The TrxID in your confirmation SMS'
                    : 'The reference printed on your slip'
                }
                required
                {...(errors.transactionId?.message
                  ? { error: errors.transactionId.message }
                  : {})}
              >
                <Input
                  id="transactionId"
                  autoComplete="off"
                  autoCapitalize="characters"
                  aria-invalid={Boolean(errors.transactionId)}
                  {...register('transactionId')}
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>How much, and when?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <FormField
                id="amount"
                label="Amount"
                hint="You can pay part of what is owed."
                required
                {...(errors.amount?.message ? { error: errors.amount.message } : {})}
              >
                <div className="relative">
                  <span
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-foreground-muted"
                    aria-hidden="true"
                  >
                    {TAKA_SIGN}
                  </span>
                  <Input
                    id="amount"
                    inputMode="decimal"
                    autoComplete="off"
                    className="pl-8 tabular"
                    aria-invalid={Boolean(errors.amount)}
                    {...register('amount')}
                  />
                </div>
              </FormField>

              {preview.length > 0 ? (
                <div className="rounded-lg bg-surface-muted p-4">
                  <p className="text-caption text-foreground-muted">
                    Once verified, this will settle:
                  </p>
                  <ul className="mt-2 space-y-1">
                    {preview.map((entry) => (
                      <li
                        key={entry.key}
                        className="flex justify-between gap-4 text-caption"
                      >
                        <MonthLabel year={entry.year} month={entry.month} />
                        <MoneyAmount paisa={entry.paisa} size="sm" />
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-caption text-foreground-muted">
                    Oldest months are cleared first.
                  </p>
                </div>
              ) : null}

              <FormField
                id="paidAt"
                label="Date you paid"
                required
                {...(errors.paidAt?.message ? { error: errors.paidAt.message } : {})}
              >
                <Input
                  id="paidAt"
                  type="date"
                  max={todayIso()}
                  aria-invalid={Boolean(errors.paidAt)}
                  {...register('paidAt')}
                />
              </FormField>

              <FormField
                id="slip"
                label="Deposit slip or screenshot"
                hint="Optional, but it speeds up verification. JPG, PNG or PDF, up to 5 MB."
                {...(slipError ? { error: slipError } : {})}
              >
                <Input
                  id="slip"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={onSlipChange}
                />
              </FormField>
              {slipName ? (
                <p className="text-caption text-foreground-muted">
                  Attached: <span className="font-mono">{slipName}</span>
                </p>
              ) : null}
            </CardContent>
          </Card>

          <div className="flex flex-col gap-3 sm:flex-row-reverse">
            <Button
              type="submit"
              loading={isSubmitting}
              className="touch-target flex-1"
            >
              Submit for verification
            </Button>
            <Button
              type="button"
              variant="outline"
              className="touch-target"
              onClick={() => void navigate(ROUTES.child(studentId))}
            >
              Cancel
            </Button>
          </div>

          <p className="text-caption text-foreground-muted">
            The school checks every payment against their records before it clears. Your
            fees stay marked as due until then, and you will get a receipt by email once
            it is confirmed.
          </p>
        </div>
      </form>
    </div>
  )
}
