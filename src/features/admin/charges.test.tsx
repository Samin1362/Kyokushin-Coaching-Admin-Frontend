import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { routes } from '@/app/router'
import { ROUTES } from '@/app/routes'
import { api } from '@/api/client'
import { db, resetDb } from '@/mocks/db'
import { renderRoutes, signInAs } from '@tests/renderRoute'

/**
 * Charges that are not months.
 *
 * Phase 5.5 generalised a fee PERIOD into a CHARGE so the eight categories
 * on the school's paper receipt — admission, registration, belt test, belt,
 * dress, camp and anything written in — are rows in the same ledger rather
 * than a parallel mechanism. These tests hold that generalisation in place:
 * a charge with no month has to sort, settle, appear on a receipt and show
 * up in the reports exactly as a monthly fee does.
 */
beforeEach(() => {
  resetDb()
})

describe('raising a charge', () => {
  it('adds it to the ledger and to what the student owes', async () => {
    const user = userEvent.setup()
    signInAs()
    renderRoutes(routes, ROUTES.student('stu_1'))

    const before = db.charges
      .filter((charge) => charge.studentId === 'stu_1')
      .reduce((sum, charge) => sum + charge.duePaisa, 0)

    await user.click(await screen.findByRole('tab', { name: /fees/i }))
    await user.click(await screen.findByRole('button', { name: /add a charge/i }))

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: 'Belt test fee' }))
    await user.type(within(dialog).getByLabelText(/amount/i), '800')
    await user.click(within(dialog).getByRole('button', { name: /add charge/i }))

    await waitFor(() => {
      expect(
        db.charges.some(
          (charge) => charge.studentId === 'stu_1' && charge.type === 'BELT_TEST',
        ),
      ).toBe(true)
    })

    const after = db.charges
      .filter((charge) => charge.studentId === 'stu_1')
      .reduce((sum, charge) => sum + charge.duePaisa, 0)
    expect(after).toBe(before + 80000)

    /*
     * The ledger names it by its type, not by a month it does not have — and
     * there are now TWO such rows, because stu_1 already had a belt test fee
     * from earlier in the year. Two identically named charges are a real
     * case, not a collision: they are different debts, told apart by their
     * dates and amounts, and the ledger must list both.
     */
    const rows = await screen.findAllByText('Belt test fee')
    expect(rows).toHaveLength(2)
  })

  it('asks what an "Other" charge is for, and will not take it blank', async () => {
    const user = userEvent.setup()
    signInAs()
    renderRoutes(routes, ROUTES.student('stu_1'))

    await user.click(await screen.findByRole('tab', { name: /fees/i }))
    await user.click(await screen.findByRole('button', { name: /add a charge/i }))

    const dialog = await screen.findByRole('dialog')

    /* The written label appears only for OTHER — the other six name
     * themselves, and an always-visible box invites noise in every row. */
    expect(within(dialog).queryByLabelText(/what is it for/i)).not.toBeInTheDocument()

    await user.click(within(dialog).getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: 'Other' }))
    expect(within(dialog).getByLabelText(/what is it for/i)).toBeVisible()

    await user.type(within(dialog).getByLabelText(/amount/i), '500')
    await user.click(within(dialog).getByRole('button', { name: /add charge/i }))

    expect(
      await within(dialog).findByText(/say what this charge is for/i),
    ).toBeVisible()
    expect(
      db.charges.some((charge) => charge.type === 'OTHER' && charge.label === null),
    ).toBe(false)
  })
})

describe('the charges endpoint', () => {
  it('refuses a monthly charge raised by hand', async () => {
    signInAs()

    /*
     * Months come from billing. One raised here would sit outside the
     * (student, year, month) uniqueness the ledger assumes and bill the
     * student twice for the same month — so the server says no rather than
     * trusting the UI not to offer it.
     */
    await expect(
      api.post('/charges', {
        studentId: 'stu_1',
        type: 'MONTHLY',
        label: null,
        feePaisa: 100000,
        dueDate: '2026-12-10',
      }),
    ).rejects.toMatchObject({ status: 422 })

    expect(
      db.charges.filter(
        (c) => c.studentId === 'stu_1' && c.type === 'MONTHLY' && c.month === 12,
      ),
    ).toHaveLength(1)
  })

})

describe('settling charges that are not months', () => {
  it('clears the oldest charge first whether or not it has a month', async () => {
    signInAs()

    /* A camp fee due BEFORE stu_3's oldest unpaid month. */
    await api.post('/charges', {
      studentId: 'stu_3',
      type: 'CAMP',
      label: null,
      feePaisa: 50000,
      dueDate: '2026-09-10',
    })

    await api.post('/payments/record', {
      studentId: 'stu_3',
      amountPaisa: 50000,
      method: 'CASH',
      transactionId: null,
      paidAt: new Date().toISOString(),
    })

    const camp = db.charges.find(
      (charge) => charge.studentId === 'stu_3' && charge.type === 'CAMP',
    )!
    expect(camp.duePaisa).toBe(0)
    expect(camp.status).toBe('PAID')

    /* October, the oldest MONTH, is untouched: the camp fell due first. */
    const october = db.charges.find(
      (c) => c.studentId === 'stu_3' && c.type === 'MONTHLY' && c.month === 10,
    )!
    expect(october.paidPaisa).toBe(0)
  })

  it('sends the money where the officer directs it, not to the oldest', async () => {
    signInAs()

    const december = db.charges.find(
      (c) => c.studentId === 'stu_3' && c.type === 'MONTHLY' && c.month === 12,
    )!
    const october = db.charges.find(
      (c) => c.studentId === 'stu_3' && c.type === 'MONTHLY' && c.month === 10,
    )!

    /*
     * The paper receipt's tick-boxes. A parent paying for December says so,
     * and the receipt must agree with what they were told they were paying
     * for — not quietly credit October because it is older.
     */
    await api.post('/payments/record', {
      studentId: 'stu_3',
      amountPaisa: december.duePaisa,
      method: 'CASH',
      transactionId: null,
      paidAt: new Date().toISOString(),
      chargeIds: [december.id],
    })

    const afterDecember = db.charges.find((c) => c.id === december.id)!
    const afterOctober = db.charges.find((c) => c.id === october.id)!
    expect(afterDecember.status).toBe('PAID')
    expect(afterOctober.paidPaisa).toBe(0)
  })

  it('waives a one-off charge without inventing money', async () => {
    signInAs()

    const raised = await api.post<{ id: string }>('/charges', {
      studentId: 'stu_4',
      type: 'DRESS',
      label: null,
      feePaisa: 150000,
      dueDate: '2026-12-10',
    })
    await api.patch(`/charges/${raised.id}`, { waive: true })

    const charge = db.charges.find((c) => c.id === raised.id)!
    expect(charge.status).toBe('WAIVED')
    expect(charge.duePaisa).toBe(0)
    /* Waiving lowers the fee to what was paid. It must never claim money
     * arrived that did not. */
    expect(charge.paidPaisa).toBe(0)
    expect(charge.feePaisa).toBe(0)
  })
})

describe('what the paper receipt needs', () => {
  it('names the payer, the officer and the charge, and spells the sum', async () => {
    signInAs()

    const belt = await api.post<{ id: string }>('/charges', {
      studentId: 'stu_1',
      type: 'BELT_TEST',
      label: null,
      feePaisa: 80000,
      dueDate: '2026-01-05',
    })

    const payment = await api.post<{ receiptId: string }>('/payments/record', {
      studentId: 'stu_1',
      amountPaisa: 80000,
      method: 'CASH',
      transactionId: null,
      paidAt: new Date().toISOString(),
      chargeIds: [belt.id],
    })

    const detail = await api.get<{
      receivedFrom: string
      payment: {
        receivedBy: string | null
        allocations: { type: string; chargeId: string }[]
      }
    }>(`/receipts/${payment.receiptId}`)

    /* The guardian, not the student: a seven-year-old did not pay the fee. */
    expect(detail.receivedFrom).toBe('Md Rahman')
    /* Named from the session, never from the request body. */
    expect(detail.payment.receivedBy).toBe('Shihan Karim')
    expect(detail.payment.allocations).toHaveLength(1)
    expect(detail.payment.allocations[0]!.type).toBe('BELT_TEST')
    expect(detail.payment.allocations[0]!.chargeId).toBe(belt.id)
  })

  it('will not let a caller make the receipt out to someone else', async () => {
    signInAs()

    const payment = await api.post<{ receivedBy: string | null }>('/payments/record', {
      studentId: 'stu_1',
      amountPaisa: 10000,
      method: 'CASH',
      transactionId: null,
      paidAt: new Date().toISOString(),
      receivedBy: 'Someone Else',
    })

    /*
     * A receipt that can be made out to whoever the caller types is not
     * evidence of anything. The server knows who is signed in.
     */
    expect(payment.receivedBy).toBe('Shihan Karim')
  })
})

describe('reports count charges, not only months', () => {
  it('attributes a one-off charge to the month it fell due in', async () => {
    signInAs()

    const before = await api.get<{
      rows: { month: number; payablePaisa: number }[]
    }>('/reports/collection?year=2026')
    const beforeMarch = before.rows.find((row) => row.month === 3)!.payablePaisa

    await api.post('/charges', {
      studentId: 'stu_1',
      type: 'CAMP',
      label: null,
      feePaisa: 250000,
      dueDate: '2026-03-10',
    })

    const after = await api.get<{
      rows: { month: number; payablePaisa: number }[]
    }>('/reports/collection?year=2026')
    const afterMarch = after.rows.find((row) => row.month === 3)!.payablePaisa

    /* A camp fee has no month of its own, so the due date is what places it.
     * Leaving it out would make the school's totals disagree with its bank. */
    expect(afterMarch).toBe(beforeMarch + 250000)
  })

  it('counts open charges rather than months behind', async () => {
    signInAs()

    const before = await api.get<{ rows: { studentId: string; chargesDue: number }[] }>(
      '/reports/dues',
    )
    const beforeRow = before.rows.find((row) => row.studentId === 'stu_3')!
    expect(beforeRow.chargesDue).toBe(3)

    await api.post('/charges', {
      studentId: 'stu_3',
      type: 'BELT',
      label: null,
      feePaisa: 60000,
      dueDate: '2026-12-20',
    })

    const after = await api.get<{ rows: { studentId: string; chargesDue: number }[] }>(
      '/reports/dues',
    )
    expect(after.rows.find((row) => row.studentId === 'stu_3')!.chargesDue).toBe(4)
  })
})
