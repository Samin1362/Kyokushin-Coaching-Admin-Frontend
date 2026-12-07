import { afterEach, describe, expect, it } from 'vitest'

import { ApiError, api } from '@/api/client'
import { writeSession } from '@/auth/session'
import type { Branch, Paginated, Student, User } from '@/types/domain'

import { branches, users } from '../seed'

function branchFor(user: User) {
  return branches.find((branch) => branch.id === user.branchId) ?? null
}

/** Sign in as one branch's login. Defaults to Mohakhali's. */
function signInAs(userId = 'usr_mohakhali') {
  const user = users.find((candidate) => candidate.id === userId)
  if (!user) throw new Error(`No seeded user ${userId}`)
  writeSession({ token: `mock-token-${user.id}`, user, branch: branchFor(user) })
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
    await expectStatus(api.get('/students'), 401)
    await expectStatus(api.get('/payments'), 401)
    await expectStatus(api.get('/dashboard'), 401)
    await expectStatus(api.get('/settings'), 401)
    await expectStatus(api.get('/reports/dues'), 401)
  })

  it('signs in with an email', async () => {
    const result = await api.post<{ token: string; user: User; branch: Branch }>(
      '/auth/login',
      { identifier: 'mohakhali@kyokushin.test', password: 'anything' },
    )
    expect(result.token).toContain('usr_mohakhali')
    /* The branch comes back WITH the login, so the shell can name it on
     * first paint rather than after a second request (plan.md §10B.3). */
    expect(result.branch.name).toBe('Mohakhali Branch')
  })

  it('signs in with a mobile number as well as an email', async () => {
    const result = await api.post<{ token: string; user: User }>('/auth/login', {
      identifier: '+8801711000003',
      password: 'anything',
    })
    expect(result.user.id).toBe('usr_kafrul')
  })

  it('gives the same message for an unknown account and a missing password', async () => {
    /* Distinguishing them would tell an attacker which accounts exist. */
    const unknown = await api
      .post('/auth/login', { identifier: 'nobody@example.test', password: 'x' })
      .catch((error: unknown) => error)
    const noPassword = await api
      .post('/auth/login', { identifier: 'mohakhali@kyokushin.test', password: '' })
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
      branch: null,
    })
    await expectStatus(api.get('/me'), 401)
    expect(window.sessionStorage.getItem('kyokushin.session')).toBeNull()
  })
})

describe('staff access', () => {
  it('lets the fee officer list every student', async () => {
    signInAs()
    const page = await api.get<Paginated<Student>>('/students')
    expect(page.total).toBe(6)
    expect(page.rows).toHaveLength(6)
  })

  it('filters by search term and by status', async () => {
    signInAs()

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

  it('serves the signed-in branch its own settings', async () => {
    /*
     * This used to assert that Settings was refused to the fee officer and
     * allowed to the super admin. There is one kind of account now
     * (plan.md §10B.5) — what matters is WHOSE settings come back.
     */
    signInAs()
    const mohakhali = await api.get<{ schoolName: string }>('/settings')
    expect(mohakhali.schoolName).toBe('Mohakhali Branch')

    signInAs('usr_kafrul')
    const kafrul = await api.get<{ schoolName: string; defaultMonthlyFeePaisa: number }>(
      '/settings',
    )
    expect(kafrul.schoolName).toBe('Kafrul Branch')
    /* Kafrul charges 800 and Mohakhali 1000: a shared settings record would
     * have handed both branches the same number. */
    expect(kafrul.defaultMonthlyFeePaisa).toBe(80000)
  })
})

describe('branch isolation', () => {
  /*
   * The property that matters most in this phase. Branches are independent
   * businesses sharing a deployment: a leak here is not a UI blemish, it is
   * one school reading another's books.
   */

  it('shows a branch only its own students', async () => {
    signInAs() // Mohakhali
    const mine = await api.get<Paginated<Student>>('/students')
    const codes = mine.rows.map((row) => row.code)

    expect(codes.length).toBeGreaterThan(0)
    expect(codes.every((code) => code.startsWith('KKS-'))).toBe(true)
    expect(codes).not.toContain('GLS-0001')
    expect(codes).not.toContain('KFL-0001')
  })

  it('answers 404, not 403, for another branch’s student', async () => {
    signInAs('usr_gulshan')
    /*
     * 404 and not 403 on purpose. A 403 confirms the record exists, and that
     * confirmation is itself a leak — Gulshan learns Mohakhali has a student
     * with this id (plan.md §10B.3).
     */
    await expectStatus(api.get('/students/stu_1'), 404)
    await expectStatus(api.get('/students/stu_1/fees'), 404)
  })

  it('keeps each branch’s money out of the other’s dashboard', async () => {
    signInAs('usr_gulshan')
    const gulshan = await api.get<{
      students: { total: number }
      outstandingPaisa: number
    }>('/dashboard')

    signInAs('usr_kafrul')
    const kafrul = await api.get<{
      students: { total: number }
      outstandingPaisa: number
    }>('/dashboard')

    expect(gulshan.students.total).toBe(2)
    expect(kafrul.students.total).toBe(1)
    /* Gulshan bills 1500/month and Kafrul 800, so identical totals would mean
     * one of them is reading the whole database. */
    expect(gulshan.outstandingPaisa).not.toBe(kafrul.outstandingPaisa)
  })

  it('numbers student codes within the branch, not across it', async () => {
    signInAs('usr_kafrul')
    const created = await api.post<Student>('/students', {
      name: 'Nabil Ahmed',
      dateOfBirth: '2015-03-04',
      gender: 'MALE',
      admissionDate: '2026-12-01',
      monthlyFeePaisa: 80000,
      parentName: 'Jahangir Ahmed',
      parentMobile: '+8801711000044',
    })

    /* KFL-0002, because Kafrul has one student. Numbering across the database
     * would have produced something in the tens and collided with another
     * branch's next code. */
    expect(created.code).toBe('KFL-0002')
  })
})

describe('seeded money', () => {
  it('reports dues in whole paisa, and the three-month arrears case', async () => {
    signInAs()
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
    signInAs()
    const onLeave = await api.get<{ rows: unknown[] }>('/students/stu_5/fees')
    const left = await api.get<{ rows: unknown[] }>('/students/stu_6/fees')
    expect(onLeave.rows).toHaveLength(0)
    expect(left.rows).toHaveLength(0)
  })

  it('leaves the dashboard totals internally consistent', async () => {
    signInAs()
    const summary = await api.get<{
      students: { total: number; active: number; onLeave: number; left: number }
      payablePaisa: number
      collectedPaisa: number
      outstandingPaisa: number
      collectionByMonth: unknown[]
    }>('/dashboard')

    expect(
      summary.students.active + summary.students.onLeave + summary.students.left,
    ).toBe(summary.students.total)
    expect(summary.collectedPaisa).toBeLessThanOrEqual(summary.payablePaisa)
    /* Outstanding spans every unpaid month, so it is not bounded by this
     * month's payable — only by being a real, non-negative figure. */
    expect(summary.outstandingPaisa).toBeGreaterThan(0)
    expect(summary.collectionByMonth).toHaveLength(12)
  })
})
