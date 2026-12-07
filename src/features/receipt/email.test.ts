import { afterEach, describe, expect, it } from 'vitest'

import { api } from '@/api/client'
import { writeSession } from '@/auth/session'
import { branches, users } from '@/mocks/seed'
import type { Payment, ReceiptEmail } from '@/types/domain'

function signInAs(userId: string) {
  const user = users.find((candidate) => candidate.id === userId)!
  const branch = branches.find((candidate) => candidate.id === user.branchId) ?? null
  writeSession({ token: `mock-token-${user.id}`, user, branch })
}

afterEach(() => {
  window.sessionStorage.clear()
})

async function record(studentId: string) {
  return api.post<Payment>('/payments/record', {
    studentId,
    amountPaisa: 10000,
    method: 'CASH',
    transactionId: null,
    paidAt: new Date().toISOString(),
  })
}

describe('emailing the receipt', () => {
  it('emails it to the guardian on file when a payment is recorded', async () => {
    signInAs('usr_mohakhali')
    const payment = await record('stu_1')
    expect(payment.receiptId).toBeTruthy()

    const detail = await api.get<{ email: ReceiptEmail | null }>(
      `/receipts/${payment.receiptId!}`,
    )
    expect(detail.email?.status).toBe('SENT')
    /* stu_1's father, who is also the name printed as "Received from" — the
     * person named on the paper is the person it was sent to. */
    expect(detail.email?.to).toBe('rahman@example.test')
  })

  it('says plainly when there is no address, rather than failing quietly', async () => {
    signInAs('usr_kafrul')
    /*
     * stu_9's family has no email anywhere, deliberately (see the seed). The
     * payment must still succeed — the money has already changed hands — and
     * the outcome must be stated, not swallowed.
     */
    const payment = await record('stu_9')
    expect(payment.receiptId).toBeTruthy()

    const detail = await api.get<{ email: ReceiptEmail | null }>(
      `/receipts/${payment.receiptId!}`,
    )
    expect(detail.email?.status).toBe('NO_ADDRESS')
    expect(detail.email?.to).toBeNull()
  })

  it('does not invent a send for a receipt issued before the feature', async () => {
    signInAs('usr_mohakhali')
    const detail = await api.get<{ email: ReceiptEmail | null }>('/receipts/rcp_1')
    /* Null, not NO_ADDRESS: nothing was attempted, which reads differently
     * from an attempt that found no address. */
    expect(detail.email).toBeNull()
  })
})
