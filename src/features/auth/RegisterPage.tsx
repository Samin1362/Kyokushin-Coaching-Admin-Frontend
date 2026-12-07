import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/useAuth'
import { ROUTES } from '@/app/routes'
import { FormField } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { takaToPaisa, TAKA_SIGN } from '@/lib/format'

/*
 * The fee is a STRING in the form and an integer paisa on the wire.
 *
 * Money is always integer paisa in this app (plan.md §11) and `parseFloat` is
 * banned by lint, so the taka the user types is parsed by string arithmetic
 * in `takaToPaisa` and only then sent.
 */
const schema = z
  .object({
    branchName: z.string().trim().min(3, 'Give the branch a name'),
    addressLine: z.string().trim().min(5, 'The address prints on receipts'),
    contactMobile: z.string().trim().min(6, 'Add a contact number'),
    adminName: z.string().trim().min(2, 'Who will sign in?'),
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(8, 'Use at least 8 characters'),
    confirmPassword: z.string(),
    defaultMonthlyFee: z
      .string()
      .trim()
      .min(1, 'Enter the usual monthly fee')
      .refine((value) => {
        const paisa = takaToPaisa(value)
        return paisa !== null && paisa > 0
      }, 'Enter an amount greater than zero'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    /* Attached to the confirm field, not the form: an error that appears
     * above the fold while the offending box is below it reads as a mystery. */
    path: ['confirmPassword'],
    message: 'Both passwords must match',
  })

type FormValues = z.infer<typeof schema>

/**
 * Create a branch.
 *
 * Branches are independent (plan.md §10B.3), so registering is how a new one
 * comes into being: this form creates the branch and the single login that
 * runs it, together, and lands the user signed in on an empty dashboard.
 *
 * What is typed here becomes the branch's receipt header, so there is no
 * second setup step before the first receipt can be printed.
 */
export function RegisterPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      branchName: '',
      addressLine: '',
      contactMobile: '',
      adminName: '',
      email: '',
      password: '',
      confirmPassword: '',
      defaultMonthlyFee: '1000',
    },
  })

  async function onSubmit(values: FormValues) {
    setFormError(null)

    const feePaisa = takaToPaisa(values.defaultMonthlyFee)
    if (feePaisa === null) {
      setError('defaultMonthlyFee', { message: 'Enter an amount in taka' })
      return
    }

    try {
      await signUp({
        branchName: values.branchName,
        addressLine: values.addressLine,
        contactMobile: values.contactMobile,
        adminName: values.adminName,
        email: values.email,
        password: values.password,
        defaultMonthlyFeePaisa: feePaisa,
      })
      await navigate(ROUTES.adminHome, { replace: true })
    } catch (error) {
      /*
       * A duplicate branch name or email comes back as a 422 with the field
       * named. Showing it on the field beats a banner saying "check the
       * highlighted fields" when nothing is highlighted.
       */
      if (error instanceof ApiError) {
        let placed = false
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          /*
           * The server names `defaultMonthlyFeePaisa`; the form field is
           * `defaultMonthlyFee`, because the form holds taka. Mapped rather
           * than renamed: the wire should keep saying paisa.
           */
          const target =
            field === 'defaultMonthlyFeePaisa' ? 'defaultMonthlyFee' : field
          if (target in values) {
            setError(target as keyof FormValues, { message })
            placed = true
          }
        }
        if (placed) return
      }
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Could not create the branch. Please try again.',
      )
    }
  }

  return (
    <Card className="rounded-xl">
      <CardContent className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-h3">Create a branch</h2>
          <p className="text-caption text-foreground-muted">
            Each branch keeps its own students, payments and receipts. This also
            creates the login that runs it.
          </p>
        </div>

        <form onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate>
          <div className="space-y-5">
            {formError ? (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}

            <FormField
              id="branchName"
              label="Branch name"
              hint="Printed at the top of every receipt."
              required
              {...(errors.branchName?.message
                ? { error: errors.branchName.message }
                : {})}
            >
              <Input
                id="branchName"
                autoFocus
                placeholder="Banani Branch"
                aria-invalid={Boolean(errors.branchName)}
                {...register('branchName')}
              />
            </FormField>

            <FormField
              id="addressLine"
              label="Address"
              required
              {...(errors.addressLine?.message
                ? { error: errors.addressLine.message }
                : {})}
            >
              <Input
                id="addressLine"
                placeholder="Road 11, Banani, Dhaka 1213"
                aria-invalid={Boolean(errors.addressLine)}
                {...register('addressLine')}
              />
            </FormField>

            <FormField
              id="contactMobile"
              label="Contact number"
              required
              {...(errors.contactMobile?.message
                ? { error: errors.contactMobile.message }
                : {})}
            >
              <Input
                id="contactMobile"
                inputMode="tel"
                placeholder="+8801711000000"
                aria-invalid={Boolean(errors.contactMobile)}
                {...register('contactMobile')}
              />
            </FormField>

            <FormField
              id="defaultMonthlyFee"
              label={`Usual monthly fee (${TAKA_SIGN})`}
              hint="The starting figure for a new student. Changeable per student."
              required
              {...(errors.defaultMonthlyFee?.message
                ? { error: errors.defaultMonthlyFee.message }
                : {})}
            >
              <Input
                id="defaultMonthlyFee"
                inputMode="decimal"
                aria-invalid={Boolean(errors.defaultMonthlyFee)}
                {...register('defaultMonthlyFee')}
              />
            </FormField>

            <hr className="border-border" />

            <FormField
              id="adminName"
              label="Your name"
              required
              {...(errors.adminName?.message
                ? { error: errors.adminName.message }
                : {})}
            >
              <Input
                id="adminName"
                placeholder="Shihan Karim"
                aria-invalid={Boolean(errors.adminName)}
                {...register('adminName')}
              />
            </FormField>

            <FormField
              id="email"
              label="Email to sign in with"
              required
              {...(errors.email?.message ? { error: errors.email.message } : {})}
            >
              <Input
                id="email"
                inputMode="email"
                autoComplete="username"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
            </FormField>

            <FormField
              id="password"
              label="Password"
              hint="At least 8 characters."
              required
              {...(errors.password?.message ? { error: errors.password.message } : {})}
            >
              <PasswordInput
                id="password"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
            </FormField>

            <FormField
              id="confirmPassword"
              label="Confirm password"
              required
              {...(errors.confirmPassword?.message
                ? { error: errors.confirmPassword.message }
                : {})}
            >
              <PasswordInput
                id="confirmPassword"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register('confirmPassword')}
              />
            </FormField>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Create branch
            </Button>

            <p className="text-center text-caption text-foreground-muted">
              Already have a branch?{' '}
              <Link to={ROUTES.login} className="underline">
                Sign in
              </Link>
            </p>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
