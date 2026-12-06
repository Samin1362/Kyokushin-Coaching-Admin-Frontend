import { afterEach, describe, expect, it } from 'vitest'

import { ApiError, api } from '@/api/client'
import { writeSession } from '@/auth/session'
import type { ChildSummary, Paginated, Student, User } from '@/types/domain'

import { users } from '../seed'

function signIn(role: User['role'], index = 0) {
  const matching = users.filter((user) => user.role === role)
  const user = matching[index]
  if (!user) throw new Error(`No seeded ${role} at index ${index}`)
  writeSession({ token: `mock-token-${user.id}`, user })
  return user
}

afterEach(() => {
  window.sessionStorage.clear()
})

async function expectStatus(promise: Promise<unknown>, status: number) {
  await expect(promise).rejects.toMatchObject({ status })
}

describe('authentication', () => {
  it('rejects every protected endpoint without a token', async () => {
    await expectStatus(api.get('/me'), 401)
    await expectStatus(api.get('/children'), 401)
    await expectStatus(api.get('/students'), 401)
    await expectStatus(api.get('/dashboard'), 401)
  })

  it('signs in with an email', async () => {
    const result = await api.post<{ token: string; user: User }>('/auth/login', {
      identifier: 'admin@kyokushin.test',
      password: 'anything',
    })
    expect(result.user.role).toBe('SUPER_ADMIN')
    expect(result.token).toContain('usr_admin')
  })

  it('signs in with a mobile number, since parents are given one not an email', async () => {
    const result = await api.post<{ token: string; user: User }>('/auth/login', {
      identifier: '+8801711000013',
      password: 'anything',
    })
    expect(result.user.role).toBe('PARENT')
    expect(result.user.email).toBeNull()
  })

  it('gives the same message for an unknown account and a missing password', async () => {
    /* Distinguishing them would tell an attacker which accounts exist. */
    const unknown = await api
      .post('/auth/login', { identifier: 'nobody@example.test', password: 'x' })
      .catch((error: unknown) => error)
    const noPassword = await api
      .post('/auth/login', { identifier: 'admin@kyokushin.test', password: '' })
      .catch((error: unknown) => error)

    expect(unknown).toBeInstanceOf(ApiError)
    expect(noPassword).toBeInstanceOf(ApiError)
    expect((unknown as ApiError).message).toBe((noPassword as ApiError).message)
    expect((unknown as ApiError).status).toBe(401)
  })

  it('clears the stored session on a 401, so a dead token stops being sent', async () => {
    writeSession({
      token: 'mock-token-does-not-exist',
      user: users[0] as User,
    })
    await expectStatus(api.get('/me'), 401)
    expect(window.sessionStorage.getItem('kyokushin.session')).toBeNull()
  })
})

describe('parent scoping', () => {
  it('returns only the signed-in parent’s own children', async () => {
    signIn('PARENT') // Md Rahman — stu_1, stu_2
    const children = await api.get<ChildSummary[]>('/children')

    expect(children).toHaveLength(2)
    expect(children.map((child) => child.student.code)).toEqual([
      'KKS-0001',
      'KKS-0002',
    ])
  })

  it('answers 404, not 403, for another parent’s child', async () => {
    signIn('PARENT') // owns stu_1 and stu_2
    /*
     * This is the important one. A 403 would confirm that stu_3 exists and
     * belongs to someone — a 404 reveals nothing, and is what the real backend
     * must do too.
     */
    await expectStatus(api.get('/children/stu_3'), 404)
  })

  it('answers 404 for a student that does not exist, identically', async () => {
    signIn('PARENT')
    await expectStatus(api.get('/children/stu_nope'), 404)
  })

  it('keeps a parent out of the admin endpoints', async () => {
    signIn('PARENT')
    await expectStatus(api.get('/students'), 403)
    await expectStatus(api.get('/payments'), 403)
    await expectStatus(api.get('/dashboard'), 403)
    await expectStatus(api.get('/settings'), 403)
  })

  it('will not serve a receipt belonging to another family', async () => {
    signIn('PARENT', 1) // Sharmin — stu_3, stu_4
    const mine = await api
      .get<{ receipt: { id: string } }>('/receipts/rcp_1')
      .catch((error: unknown) => error)
    /* rcp_1 belongs to stu_1, which is not hers. */
    expect((mine as ApiError).status).toBe(404)
  })
})

describe('staff access', () => {
  it('lets the fee officer list every student', async () => {
    signIn('FEE_OFFICER')
    const page = await api.get<Paginated<Student>>('/students')
    expect(page.total).toBe(6)
    expect(page.rows).toHaveLength(6)
  })

  it('filters by search term and by status', async () => {
    signIn('FEE_OFFICER')

    const byCode = await api.get<Paginated<Student>>('/students', {
      params: { search: 'KKS-0003' },
    })
    expect(byCode.rows).toHaveLength(1)
    expect(byCode.rows[0]?.name).toContain('Mahmudul')

    const left = await api.get<Paginated<Student>>('/students', {
      params: { status: 'LEFT' },
    })
    expect(left.rows.every((student) => student.status === 'LEFT')).toBe(true)
  })

  it('reserves settings for the super admin', async () => {
    signIn('FEE_OFFICER')
    await expectStatus(api.get('/settings'), 403)

    signIn('SUPER_ADMIN')
    const settings = await api.get<{ schoolName: string }>('/settings')
    expect(settings.schoolName).toBe('Kyokushin Karate School')
  })
})

describe('seeded money', () => {
  it('reports dues in whole paisa, and the three-month arrears case', async () => {
    signIn('FEE_OFFICER')
    const fees = await api.get<{
      rows: { duePaisa: number }[]
      outstandingPaisa: number
    }>('/students/stu_3/fees')

    // 3 unpaid months at ৳1,200 = 360000 paisa.
    expect(fees.outstandingPaisa).toBe(360000)
    expect(Number.isInteger(fees.outstandingPaisa)).toBe(true)
    for (const row of fees.rows) expect(Number.isInteger(row.duePaisa)).toBe(true)
  })

  it('does not bill a student who is on leave or has left', async () => {
    signIn('FEE_OFFICER')
    const onLeave = await api.get<{ rows: unknown[] }>('/students/stu_5/fees')
    const left = await api.get<{ rows: unknown[] }>('/students/stu_6/fees')
    expect(onLeave.rows).toHaveLength(0)
    expect(left.rows).toHaveLength(0)
  })

  it('surfaces a submitted payment as pending, never as settled', async () => {
    signIn('PARENT')
    const children = await api.get<ChildSummary[]>('/children')
    const tanvir = children.find((child) => child.student.code === 'KKS-0001')

    /* A claim has been submitted for Tanvir, and his December fee is still
     * owed. Both must be true at once — that is the whole point of manual
     * verification. */
    expect(tanvir?.hasPendingPayment).toBe(true)
    expect(tanvir?.currentMonthDuePaisa).toBeGreaterThan(0)
  })

  it('leaves the dashboard totals internally consistent', async () => {
    signIn('SUPER_ADMIN')
    const summary = await api.get<{
      students: { total: number; active: number; onLeave: number; left: number }
      payablePaisa: number
      collectedPaisa: number
      pendingVerifications: number
      collectionByMonth: unknown[]
    }>('/dashboard')

    expect(
      summary.students.active + summary.students.onLeave + summary.students.left,
    ).toBe(summary.students.total)
    expect(summary.collectedPaisa).toBeLessThanOrEqual(summary.payablePaisa)
    expect(summary.pendingVerifications).toBe(2)
    expect(summary.collectionByMonth).toHaveLength(12)
  })
})
