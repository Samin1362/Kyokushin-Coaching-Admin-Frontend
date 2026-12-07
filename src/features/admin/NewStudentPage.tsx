import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { ROUTES } from '@/app/routes'
import { PageHeader } from '@/components/display'
import { FormActions, FormField, FormGrid, FormSection } from '@/components/form'
import { ErrorState, LoadingState } from '@/components/feedback'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { paisaToDecimalString, takaToPaisa, TAKA_SIGN } from '@/lib/format'
import { BELTS, describeBelt } from '@/lib/status'

import { useCreateStudent, useSettings } from './queries'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter the student’s name'),
  dateOfBirth: z.string().min(1, 'Enter the date of birth'),
  gender: z.enum(['MALE', 'FEMALE']),
  schoolName: z.string().trim(),
  schoolClass: z.string().trim(),
  admissionDate: z.string().min(1, 'Enter the admission date'),
  belt: z.string().min(1),
  monthlyFee: z.string().trim().min(1, 'Enter the monthly fee'),
  parentName: z.string().trim().min(2, "Enter the guardian's name"),
  parentMobile: z
    .string()
    .trim()
    .min(1, 'Enter a mobile number')
    /* The mobile is how a second child is matched to the same family, so a
     * wrong one quietly creates a duplicate record for the same parents. */
    .regex(/^\+?8801\d{9}$/, 'Use a Bangladeshi mobile, e.g. +8801711000000'),
  /*
   * Optional, deliberately. The receipt is emailed when a payment is recorded
   * (plan.md §10B.8), but plenty of families have no address — and "we could
   * not email it" has to be a stateable outcome rather than a blocked
   * admission.
   */
  parentEmail: z.union([z.literal(''), z.string().trim().email('Enter a valid email')]),
})

type FormValues = z.infer<typeof schema>

/** Admission. Creates the student, their code, and the months they owe. */
export function NewStudentPage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const create = useCreateStudent()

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
      name: '',
      dateOfBirth: '',
      gender: 'MALE',
      schoolName: '',
      schoolClass: '',
      admissionDate: new Date().toISOString().slice(0, 10),
      belt: 'WHITE',
      /* Defaults to the school setting, but stays editable — a sibling
       * discount is a real thing and should not need a settings change. */
      monthlyFee: settings.data
        ? paisaToDecimalString(settings.data.defaultMonthlyFeePaisa)
        : '',
      parentName: '',
      parentMobile: '',
      parentEmail: '',
    },
  })

  /* `useWatch`, not `watch()`: the latter returns a new function each render
   * that React Compiler cannot memoize, which ESLint flags. */
  const gender = useWatch({ control, name: 'gender' })
  const belt = useWatch({ control, name: 'belt' })

  if (settings.isPending) return <LoadingState variant="form" />

  /*
   * No form without the school settings.
   *
   * The monthly fee defaults from `defaultMonthlyFeePaisa`, and on a failed
   * load that default silently became an empty field. The officer was then
   * typing the school's fee from memory into the one number every future month
   * of this student's ledger is generated from, with nothing on screen saying
   * the default had not arrived. Blocking is the safe failure here.
   */
  if (settings.isError) {
    return (
      <ErrorState
        title="Could not load the school settings"
        description="The default monthly fee comes from Settings, and admitting a student without it risks entering the wrong fee. Try again."
        onRetry={() => void settings.refetch()}
      />
    )
  }

  async function onSubmit(values: FormValues) {
    const monthlyFeePaisa = takaToPaisa(values.monthlyFee)
    if (monthlyFeePaisa === null || monthlyFeePaisa <= 0) {
      setError('monthlyFee', { message: 'Enter an amount like 1000 or 1000.50' })
      return
    }

    try {
      const student = await create.mutateAsync({
        name: values.name,
        dateOfBirth: values.dateOfBirth,
        gender: values.gender,
        schoolName: values.schoolName,
        schoolClass: values.schoolClass,
        admissionDate: values.admissionDate,
        karateStartDate: values.admissionDate,
        belt: values.belt,
        monthlyFeePaisa,
        parentMobile: values.parentMobile,
        parentName: values.parentName,
        parentEmail: values.parentEmail || null,
      })
      await navigate(ROUTES.student(student.id))
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof FormValues, { message })
        }
      }
    }
  }

  const formError =
    create.error instanceof ApiError &&
    Object.keys(create.error.fieldErrors).length === 0
      ? create.error.message
      : null

  return (
    <div className="space-y-6">
      <PageHeader
        title="New student"
        description="Admission. The student ID and the months owed are generated automatically."
      />

      <form onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate>
        {/*
         * Two columns of sections from `lg`, one below it.
         *
         * `items-start` so a short section does not stretch to match a tall
         * neighbour, and the whole grid is capped at 72rem — past that the
         * eye has to travel too far from a label on the left to a field on
         * the right for the pairing to still read.
         */}
        <div className="grid w-full max-w-[72rem] gap-6 lg:grid-cols-2 lg:items-start">
          {formError ? (
            <Alert variant="destructive" className="lg:col-span-2">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          {/* Explicit columns, not auto-placement: left to right flow put the
              short Karate card beside the tall Student one and left the whole
              right-hand side empty below it. */}
          <div className="space-y-6">
            <FormSection title="Student" contentClassName="space-y-5">
              <FormField
                id="name"
                label="Full name"
                required
                hint="Bangla or English."
                {...(errors.name?.message ? { error: errors.name.message } : {})}
              >
                <Input id="name" autoFocus {...register('name')} />
              </FormField>

              <FormGrid className="lg:grid-cols-1 2xl:grid-cols-2">
                <FormField
                  id="dateOfBirth"
                  label="Date of birth"
                  required
                  {...(errors.dateOfBirth?.message
                    ? { error: errors.dateOfBirth.message }
                    : {})}
                >
                  <Input id="dateOfBirth" type="date" {...register('dateOfBirth')} />
                </FormField>

                <FormField id="gender" label="Gender">
                  <Select
                    value={gender}
                    onValueChange={(next) =>
                      setValue('gender', next as FormValues['gender'])
                    }
                  >
                    <SelectTrigger id="gender">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MALE">Male</SelectItem>
                      <SelectItem value="FEMALE">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
              </FormGrid>

              <FormGrid className="lg:grid-cols-1 2xl:grid-cols-2">
                <FormField id="schoolName" label="School">
                  <Input id="schoolName" {...register('schoolName')} />
                </FormField>
                <FormField id="schoolClass" label="Class">
                  <Input
                    id="schoolClass"
                    placeholder="Class 6"
                    {...register('schoolClass')}
                  />
                </FormField>
              </FormGrid>
            </FormSection>
          </div>

          <div className="space-y-6">
            <FormSection title="Karate" contentClassName="space-y-5">
              <FormGrid className="lg:grid-cols-1 2xl:grid-cols-2">
                <FormField
                  id="admissionDate"
                  label="Admission date"
                  required
                  hint="Fees are generated from this month onward."
                  {...(errors.admissionDate?.message
                    ? { error: errors.admissionDate.message }
                    : {})}
                >
                  <Input
                    id="admissionDate"
                    type="date"
                    {...register('admissionDate')}
                  />
                </FormField>

                <FormField id="belt" label="Current belt">
                  <Select value={belt} onValueChange={(next) => setValue('belt', next)}>
                    <SelectTrigger id="belt">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BELTS.map((value) => (
                        <SelectItem key={value} value={value}>
                          {describeBelt(value).label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </FormGrid>

              <FormField
                id="monthlyFee"
                label="Monthly fee"
                required
                hint="Defaults to the school setting. Change it for a sibling or scholarship rate."
                {...(errors.monthlyFee?.message
                  ? { error: errors.monthlyFee.message }
                  : {})}
              >
                <div className="relative">
                  <span
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-foreground-muted"
                    aria-hidden="true"
                  >
                    {TAKA_SIGN}
                  </span>
                  <Input
                    id="monthlyFee"
                    inputMode="decimal"
                    className="pl-8 tabular"
                    {...register('monthlyFee')}
                  />
                </div>
              </FormField>
            </FormSection>

            <FormSection
              title="Guardian"
              description="Named on the receipt, and where it is emailed. An existing family is matched by mobile, so a second child joins the same record."
              contentClassName="space-y-5"
            >
              <FormField
                id="parentName"
                label="Guardian name"
                hint="Printed as “Received from” on every receipt."
                required
                {...(errors.parentName?.message
                  ? { error: errors.parentName.message }
                  : {})}
              >
                <Input
                  id="parentName"
                  placeholder="Md Rahman"
                  {...register('parentName')}
                />
              </FormField>

              <FormField
                id="parentMobile"
                label="Parent mobile"
                required
                {...(errors.parentMobile?.message
                  ? { error: errors.parentMobile.message }
                  : {})}
              >
                <Input
                  id="parentMobile"
                  inputMode="tel"
                  placeholder="+8801711000000"
                  {...register('parentMobile')}
                />
              </FormField>

              <FormField
                id="parentEmail"
                label="Guardian email"
                hint="Optional. The receipt is emailed here when a payment is recorded."
                {...(errors.parentEmail?.message
                  ? { error: errors.parentEmail.message }
                  : {})}
              >
                <Input
                  id="parentEmail"
                  inputMode="email"
                  placeholder="parent@example.com"
                  {...register('parentEmail')}
                />
              </FormField>
            </FormSection>
          </div>

          <FormActions className="lg:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void navigate(ROUTES.students)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Admit student
            </Button>
          </FormActions>
        </div>
      </form>
    </div>
  )
}
