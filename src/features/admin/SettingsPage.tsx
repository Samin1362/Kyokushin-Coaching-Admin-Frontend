import { Check, Info } from 'lucide-react'
import { useState } from 'react'

import { ApiError } from '@/api/client'
import { PageHeader } from '@/components/display'
import { ErrorState, LoadingState } from '@/components/feedback'
import { FormActions, FormField, FormGrid, FormSection } from '@/components/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { paisaToDecimalString, takaToPaisa, TAKA_SIGN } from '@/lib/format'
import type { SchoolSettings } from '@/types/domain'

import { useSettings, useUpdateSettings } from './queries'

/**
 * How fees and reminders behave.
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
    reminderDay: string
    dueDay: string
    remindersEnabled: boolean
  }

  function formFrom(source: SchoolSettings): FormState {
    return {
      schoolName: source.schoolName,
      addressLine: source.addressLine,
      contactMobile: source.contactMobile,
      defaultMonthlyFee: paisaToDecimalString(source.defaultMonthlyFeePaisa),
      reminderDay: String(source.reminderDay),
      dueDay: String(source.dueDay),
      remindersEnabled: source.remindersEnabled,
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
        reminderDay: Number(current.reminderDay),
        dueDay: Number(current.dueDay),
        remindersEnabled: current.remindersEnabled,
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
          title="Reminders"
          description="Email only. The reminder goes out first; a month becomes overdue after the due day."
          contentClassName="space-y-5"
        >
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="remindersEnabled" className="text-body">
              Send monthly reminders
            </label>
            <Switch
              id="remindersEnabled"
              checked={form.remindersEnabled}
              onCheckedChange={(next) => set('remindersEnabled', next)}
            />
          </div>

          <FormGrid>
            <FormField
              id="reminderDay"
              label="Reminder day"
              hint="Day of the month the reminder email is sent."
              {...(fieldErrors['reminderDay']
                ? { error: fieldErrors['reminderDay'] }
                : {})}
            >
              <Input
                id="reminderDay"
                type="number"
                min={1}
                max={28}
                value={form.reminderDay}
                onChange={(event) => set('reminderDay', event.target.value)}
              />
            </FormField>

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
          title="School details"
          description="Printed at the top of every receipt."
          contentClassName="space-y-5"
        >
          <FormField id="schoolName" label="School name" required>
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
      </div>
    </div>
  )
}
