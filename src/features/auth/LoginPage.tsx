import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'

import { ROUTES } from '@/app/routes'
import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/useAuth'
import { FormField } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'

const schema = z.object({
  identifier: z.string().trim().min(1, 'Enter your mobile number or email'),
  password: z.string().min(1, 'Enter your password'),
})

type FormValues = z.infer<typeof schema>

/**
 * Sign in.
 *
 * One field accepts either a mobile number or an email: parents are given a
 * mobile number and staff an email, and asking a parent to work out which box
 * they belong in is a question the system can answer itself.
 */
export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '' },
  })

  async function onSubmit(values: FormValues) {
    setFormError(null)
    try {
      await signIn(values.identifier, values.password)

      /*
       * Back to whatever they were trying to reach, or the dashboard.
       *
       * There is one console now, so there is no "does this path suit their
       * role?" question to ask — every signed-in account belongs in the same
       * shell (plan.md §10B.5). What the path may not do is reach another
       * branch's data, and that is enforced server-side, not here.
       */
      const attempted = (location.state as { from?: string } | null)?.from
      await navigate(attempted ?? ROUTES.adminHome, { replace: true })
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Could not sign in. Please try again.',
      )
    }
  }

  return (
    <Card className="rounded-xl">
      <CardContent className="space-y-5">
        <form onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate>
          <div className="space-y-5">
            {formError ? (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}

            <FormField
              id="identifier"
              label="Mobile number or email"
              {...(errors.identifier?.message
                ? { error: errors.identifier.message }
                : {})}
            >
              <Input
                id="identifier"
                autoComplete="username"
                inputMode="email"
                autoFocus
                aria-invalid={Boolean(errors.identifier)}
                {...register('identifier')}
              />
            </FormField>

            <FormField
              id="password"
              label="Password"
              {...(errors.password?.message ? { error: errors.password.message } : {})}
            >
              <PasswordInput
                id="password"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
            </FormField>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Sign in
            </Button>

            <p className="text-center text-caption text-foreground-muted">
              Opening a new branch?{' '}
              <Link to={ROUTES.register} className="underline">
                Create a branch
              </Link>
            </p>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
