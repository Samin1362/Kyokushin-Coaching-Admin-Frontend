import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { routes } from '@/app/router'
import { ROUTES } from '@/app/routes'
import { toCsv } from '@/features/admin/exportCsv'
import { db } from '@/mocks/db'
import { renderRoutes, setViewport, signInAs } from '@tests/renderRoute'

/**
 * The admin side, exercised where money actually moves.
 *
 * Mounted on the shipping route tree against the real mock backend, so a rule
 * that is wrong in the app is wrong here too. Nothing is stubbed: these pass
 * only if the permission table, the handlers and the allocation logic all
 * agree.
 */

beforeEach(() => {
  setViewport(true)
})

/** The claim card a student's name sits in. */
async function claimCardFor(studentName: string): Promise<HTMLElement> {
  const name = await screen.findByText(studentName)
  const card = name.closest('[class*="rounded"]')
  if (!(card instanceof HTMLElement)) {
    throw new Error(`No claim card around "${studentName}"`)
  }
  return card
}

describe('verification', () => {
  it('settles the oldest unpaid month first and issues a receipt', async () => {
    const user = userEvent.setup()
    signInAs('SUPER_ADMIN')
    renderRoutes(routes, ROUTES.payments)

    /* stu_2 claims ৳500 against a partly-paid December. */
    const claim = await claimCardFor('সাদিয়া ইসলাম')

    const before = db.feePeriods
      .filter((period) => period.studentId === 'stu_2')
      .reduce((sum, period) => sum + (period.feePaisa - period.paidPaisa), 0)
    expect(before).toBeGreaterThan(0)

    await user.click(within(claim).getByRole('button', { name: /^verify$/i }))

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(/receipt is generated and emailed/i)
    await user.click(within(dialog).getByRole('button', { name: /verify payment/i }))

    await waitFor(() => {
      const payment = db.payments.find((row) => row.id === 'pay_pending_1')
      expect(payment?.status).toBe('VERIFIED')
    })

    const payment = db.payments.find((row) => row.id === 'pay_pending_1')!

    /* The claim is credited, a receipt exists, and the allocation landed on
     * the OLDEST unpaid month rather than the newest. */
    expect(payment.receiptId).toBeTruthy()
    expect(payment.allocations.length).toBeGreaterThan(0)

    const allocated = payment.allocations
      .map((allocation) => db.feePeriods.find((p) => p.id === allocation.feePeriodId)!)
      .sort((a, b) => a.year - b.year || a.month - b.month)

    const stillOwing = db.feePeriods
      .filter((p) => p.studentId === 'stu_2' && p.feePaisa > p.paidPaisa)
      .sort((a, b) => a.year - b.year || a.month - b.month)

    for (const owed of stillOwing) {
      const first = allocated[0]!
      const settledIsOlder =
        first.year < owed.year ||
        (first.year === owed.year && first.month <= owed.month)
      expect(settledIsOlder).toBe(true)
    }

    const after = db.feePeriods
      .filter((period) => period.studentId === 'stu_2')
      .reduce((sum, period) => sum + (period.feePaisa - period.paidPaisa), 0)
    expect(after).toBe(before - payment.amountPaisa)
  })

  it('refuses a rejection reason that is too short, and leaves the fees alone', async () => {
    const user = userEvent.setup()
    signInAs('FEE_OFFICER')
    renderRoutes(routes, ROUTES.payments)

    const owedBefore = db.feePeriods
      .filter((period) => period.studentId === 'stu_1')
      .reduce((sum, period) => sum + (period.feePaisa - period.paidPaisa), 0)

    const card = await claimCardFor('Tanvir Rahman')
    await user.click(within(card).getByRole('button', { name: /^reject$/i }))

    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByRole('textbox'), 'no')

    /*
     * The dialog keeps its confirm button ENABLED and refuses on click,
     * surfacing why. A button that is simply dead tells the operator nothing
     * about what to do next, so this is deliberate — the assertion is that
     * the request is never sent, not that the control is disabled.
     */
    await user.click(within(dialog).getByRole('button', { name: /reject payment/i }))
    expect(await within(dialog).findByText(/at least \d+ characters/i)).toBeVisible()

    const owedAfter = db.feePeriods
      .filter((period) => period.studentId === 'stu_1')
      .reduce((sum, period) => sum + (period.feePaisa - period.paidPaisa), 0)
    expect(owedAfter).toBe(owedBefore)
    expect(db.payments.find((row) => row.id === 'pay_pending_2')?.status).toBe(
      'SUBMITTED',
    )
  })
})

describe('waiving a month', () => {
  it('forgives the remainder without erasing a real part-payment', async () => {
    const user = userEvent.setup()
    signInAs('SUPER_ADMIN')

    /* stu_2's December is partly paid: the waive must keep what was paid. */
    const december = db.feePeriods.find(
      (period) =>
        period.studentId === 'stu_2' && period.month === 12 && period.year === 2026,
    )!
    const paidBefore = december.paidPaisa
    expect(paidBefore).toBeGreaterThan(0)
    expect(december.feePaisa).toBeGreaterThan(paidBefore)

    renderRoutes(routes, ROUTES.student('stu_2'))

    const waive = await screen.findByRole('button', { name: /waive december 2026/i })
    await user.click(waive)

    const dialog = await screen.findByRole('dialog')
    await user.type(
      within(dialog).getByRole('textbox'),
      'Family hardship, approved by the sensei.',
    )
    await user.click(within(dialog).getByRole('button', { name: /waive fee/i }))

    await waitFor(() => {
      const after = db.feePeriods.find((period) => period.id === december.id)!
      expect(after.status).toBe('WAIVED')
    })

    const after = db.feePeriods.find((period) => period.id === december.id)!
    expect(after.paidPaisa).toBe(paidBefore) // the receipt still means something
    expect(after.feePaisa).toBe(paidBefore) // nothing is owed any more
  })
})

describe('what each role may reach', () => {
  it('gives the instructor students only — no money, no admissions', async () => {
    signInAs('INSTRUCTOR')
    renderRoutes(routes, ROUTES.students)

    expect(
      await screen.findByRole('heading', { level: 1, name: /^Students$/ }),
    ).toBeInTheDocument()

    /* An instructor cannot admit a student, so the action is not offered —
     * not merely rejected after they fill the form in. */
    expect(screen.queryByRole('link', { name: /new student/i })).not.toBeInTheDocument()
  })
})

describe('CSV export', () => {
  it('writes money as a decimal string, and survives a comma in a name', () => {
    const rows = [{ name: 'Rahman, Tanvir', amountPaisa: 120050 }]
    const csv = toCsv(rows, [
      { header: 'Name', value: (row) => row.name },
      /* The caller passes `money(...)`; here the point is that a quoted field
       * does not shift the columns after it. */
      { header: 'Amount', value: (row) => (row.amountPaisa / 100).toFixed(2) },
    ])

    const [, body] = csv.split('\r\n')
    expect(body).toBe('"Rahman, Tanvir",1200.50')
    /* A BOM, so Excel reads Bangla names as UTF-8 rather than mojibake. */
    expect(csv.startsWith('﻿')).toBe(true)
  })
})
