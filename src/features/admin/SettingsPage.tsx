import { Check, Info, TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import { api, ApiError } from '@/api/client'
import { ROUTES } from '@/app/routes'
import { PageHeader } from '@/components/display'
import { ErrorState, LoadingState } from '@/components/feedback'
import { FormActions, FormField, FormGrid, FormSection } from '@/components/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isMockMode } from '@/env'
import { paisaToDecimalString, takaToPaisa, TAKA_SIGN } from '@/lib/format'
import type { SchoolSettings } from '@/types/domain'

import { useSettings, useUpdateSettings } from './queries'

/**
 * Throw the demo data away.
 *
 * Mock mode keeps the database in localStorage so a registered branch
 * survives a refresh (plan.md §10B.7). Persistence without a reset leaves
 * one bad state wedged in the browser with no way out but clearing site data
 * by hand, which nobody at a school is going to do.
 *
 * Hidden entirely outside mock mode, and the whole panel goes in Phase 12
 * with the rest of the mock layer.
 */
function DemoDataPanel() {
  const [working, setWorking] = useState(false)

  if (!isMockMode) return null

  async function reset() {
    setWorking(true)
    try {
      await api.post('/dev/reset')
      /*
       * A full reload, not a query invalidation.
       *
       * Every cached query, the signed-in session and the branch in the
       * header all describe data that no longer exists — and the account
       * being used may itself have been a registered one that the reset just
       * removed. Reloading is the only state that is certainly consistent.
       */
      window.location.href = ROUTES.login
    } catch {
      setWorking(false)
    }
  }

  return (
    <FormSection
      title="Demo data"
      description="Only while the backend is mocked."
      contentClassName="space-y-3"
    >
      <Alert>
        <TriangleAlert />
        <AlertTitle>Reset everything</AlertTitle>
        <AlertDescription>
          Deletes every branch, student and payment made in this browser and
          restores the three example branches. This cannot be undone.
        </AlertDescription>
      </Alert>
      <div>
        <Button variant="destructive" loading={working} onClick={() => void reset()}>
          Reset demo data
        </Button>
      </div>
    </FormSection>
  )
}

/**
 * How fees behave for this branch.
 *
 * Super Admin only. These change how every FUTURE bill is produced — the
 * default fee, when the reminder goes out, when a month becomes overdue —
 * which is why the Fee Officer, who runs the money day to day, does not have
 * them.
 */
export function SettingsPage() {
  const settings = useSettings()
  const update = useUpdateSettings()

  type FormState = {
    schoolName: string
    addressLine: string
    contactMobile: string
    defaultMonthlyFee: string
    dueDay: string
  }

  function formFrom(source: SchoolSettings): FormState {
    return {
      schoolName: source.schoolName,
      addressLine: source.addressLine,
      contactMobile: source.contactMobile,
      defaultMonthlyFee: paisaToDecimalString(source.defaultMonthlyFeePaisa),
      dueDay: String(source.dueDay),
    }
  }

  const [form, setForm] = useState<FormState | null>(null)
  const [saved, setSaved] = useState(false)

  /*
   * Seeded from the server DURING RENDER, not in an effect.
   *
   * An effect would paint one frame of empty inputs before filling them, and
   * React flags setting state from one. Tracking the value the form was built
   * from means a save that returns new settings re-seeds the form, while
   * everything the operator typed in between survives a background refetch.
   */
  const [seededFrom, setSeededFrom] = useState<SchoolSettings | null>(null)
  if (settings.data && settings.data !== seededFrom) {
    setSeededFrom(settings.data)
    setForm(formFrom(settings.data))
  }

  if (settings.isPending || !form) return <LoadingState variant="form" />
  if (settings.isError) return <ErrorState onRetry={() => void settings.refetch()} />

  const fieldErrors = update.error instanceof ApiError ? update.error.fieldErrors : {}

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current))
    setSaved(false)
  }

  function save(current: FormState) {
    const fee = takaToPaisa(current.defaultMonthlyFee)
    update.mutate(
      {
        schoolName: current.schoolName,
        addressLine: current.addressLine,
        contactMobile: current.contactMobile,
        ...(fee !== null ? { defaultMonthlyFeePaisa: fee } : {}),
        dueDay: Number(current.dueDay),
      },
      { onSuccess: () => setSaved(true) },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="How fees are generated and when parents are reminded."
      />

      <div className="form-column space-y-6">
        {saved ? (
          <Alert>
            <Check />
            <AlertTitle>Settings saved</AlertTitle>
            <AlertDescription>
              These apply to months generated from now on. Fees already issued keep the
              amount they were issued at.
            </AlertDescription>
          </Alert>
        ) : null}

        {update.error instanceof ApiError && Object.keys(fieldErrors).length === 0 ? (
          <Alert variant="destructive">
            <AlertDescription>{update.error.message}</AlertDescription>
          </Alert>
        ) : null}

        <FormSection
          title="Fees"
          description="The default applied to a newly admitted student. Each student's own fee can differ."
          contentClassName="space-y-5"
        >
          <FormField
            id="defaultMonthlyFee"
            label="Default monthly fee"
            required
            {...(fieldErrors['defaultMonthlyFee']
              ? { error: fieldErrors['defaultMonthlyFee'] }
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
                id="defaultMonthlyFee"
                inputMode="decimal"
                className="pl-8 tabular"
                value={form.defaultMonthlyFee}
                onChange={(event) => set('defaultMonthlyFee', event.target.value)}
              />
            </div>
          </FormField>
        </FormSection>

        <FormSection
          title="Billing"
          /*
           * Was "Reminders", with a toggle and a reminder day. The school
           * asked for one message only — the receipt, emailed when a payment
           * is recorded — and declined reminders outright (plan.md §10B.8).
           * A switch promising monthly reminders nothing sends is worse than
           * no switch.
           */
          description="When a month becomes overdue."
          contentClassName="space-y-5"
        >
          <FormGrid>
            <FormField
              id="dueDay"
              label="Due day"
              hint="After this day the month counts as overdue."
              {...(fieldErrors['dueDay'] ? { error: fieldErrors['dueDay'] } : {})}
            >
              <Input
                id="dueDay"
                type="number"
                min={1}
                max={28}
                value={form.dueDay}
                onChange={(event) => set('dueDay', event.target.value)}
              />
            </FormField>
          </FormGrid>

          <p className="text-caption text-foreground-muted">
            {/* 29–31 do not exist in every month, so a reminder set for the 30th
                would silently skip February. */}
            Both are capped at 28, because not every month has a 29th.
          </p>
        </FormSection>

        <FormSection
          title="Branch details"
          description="This branch only. Printed at the top of its receipts."
          contentClassName="space-y-5"
        >
          {/*
           * "Branch", not "School". These fields write to the signed-in
           * branch alone (plan.md §10B.3) — a label saying "school" would
           * suggest the change reaches Gulshan and Kafrul too, which is
           * exactly the thing that must not be ambiguous when someone is
           * editing what prints on a money receipt.
           */}
          <FormField id="schoolName" label="Branch name" required>
            <Input
              id="schoolName"
              value={form.schoolName}
              onChange={(event) => set('schoolName', event.target.value)}
            />
          </FormField>
          <FormField id="addressLine" label="Address">
            <Input
              id="addressLine"
              value={form.addressLine}
              onChange={(event) => set('addressLine', event.target.value)}
            />
          </FormField>
          <FormField id="contactMobile" label="Contact number">
            <Input
              id="contactMobile"
              inputMode="tel"
              value={form.contactMobile}
              onChange={(event) => set('contactMobile', event.target.value)}
            />
          </FormField>
        </FormSection>

        <FormSection title="Email delivery" contentClassName="space-y-3">
          <Alert>
            <Info />
            <AlertTitle>Not connected yet</AlertTitle>
            <AlertDescription>
              Receipts and reminders are composed but not sent. SMTP is wired up in
              Phase 10, and this panel will show the last send and any failures.
            </AlertDescription>
          </Alert>
        </FormSection>

        <FormActions>
          <Button onClick={() => save(form)} loading={update.isPending}>
            Save settings
          </Button>
        </FormActions>

        <DemoDataPanel />
      </div>
    </div>
  )
}
