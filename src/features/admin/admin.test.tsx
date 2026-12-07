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

/*
 * The `verification` block lived here: a claim verified from the Payments
 * page, settling oldest-first and issuing a receipt, and a rejection
 * refusing a too-short reason. Both are gone with the queue
 * (plan.md §10B.5) — there is no claim to verify, because the office creates
 * the payment and it is true the moment it exists.
 *
 * Oldest-first settlement is NOT lost: it is the same code, reached through
 * `/payments/record`, and asserted in `charges.test.tsx` — including the case
 * where the oldest charge has no month at all.
 */

describe('waiving a month', () => {
  it('forgives the remainder without erasing a real part-payment', async () => {
    const user = userEvent.setup()
    signInAs()

    /* stu_2's December is partly paid: the waive must keep what was paid. */
    const december = db.charges.find(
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
      const after = db.charges.find((period) => period.id === december.id)!
      expect(after.status).toBe('WAIVED')
    })

    const after = db.charges.find((period) => period.id === december.id)!
    expect(after.paidPaisa).toBe(paidBefore) // the receipt still means something
    expect(after.feePaisa).toBe(paidBefore) // nothing is owed any more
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
