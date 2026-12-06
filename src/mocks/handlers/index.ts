import { http, HttpResponse, type HttpHandler } from 'msw'

import { PERMISSIONS, permissionCheckFor, type Permission } from '@/auth/permissions'
import { API_URL } from '@/env'
import type {
  ChildSummary,
  Payment,
  SchoolSettings,
  DashboardSummary,
  Paginated,
  PaymentMethod,
  Student,
  User,
} from '@/types/domain'

import {
  adjustFeePeriod,
  applyPayment,
  db,
  feePeriodsFor,
  findStudent,
  generateFeePeriods,
  nextId,
  nextStudentCode,
  outstandingFor,
  parentForStudent,
  paymentsFor,
  pendingPaymentFor,
  planAllocations,
  rejectPayment,
  studentsForParent,
  type StoredStudent,
} from '../db'
import { SEED_MONTH, SEED_YEAR, users } from '../seed'

/**
 * The mock backend.
 *
 * It enforces the SAME authorisation rules the real one will: a request with
 * no token is a 401, and a parent asking for a student who is not theirs gets
 * a 404 — not a 403, because a 403 confirms the student exists (plan.md §11).
 * Mocking the happy path only would mean building the whole parent portal
 * against a backend that never says no.
 */

const url = (path: string) => `${API_URL}${path}`

const TOKEN_PREFIX = 'mock-token-'

function actingUser(request: Request): User | null {
  const header = request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) return null
  const token = header.slice('Bearer '.length)
  if (!token.startsWith(TOKEN_PREFIX)) return null
  return users.find((user) => user.id === token.slice(TOKEN_PREFIX.length)) ?? null
}

function unauthorized() {
  return HttpResponse.json(
    { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } },
    { status: 401 },
  )
}

function notFound(message = 'Not found') {
  return HttpResponse.json({ error: { code: 'NOT_FOUND', message } }, { status: 404 })
}

/**
 * Authorise against the SAME permission table the UI filters navigation by.
 *
 * Importing it rather than restating it here is the point: a second copy of
 * the rules in the mock backend would drift from the real one, and the drift
 * would look like a working app. The real backend re-implements this in
 * Phase 7 — but against the same named permissions, not a different idea of
 * who may do what.
 */
function can(user: User, permission: Permission): boolean {
  return permissionCheckFor(user.role)(permission)
}

const canVerify = (user: User) => can(user, PERMISSIONS.paymentsVerify)
const canRecord = (user: User) => can(user, PERMISSIONS.paymentsRecord)

function forbidden() {
  return HttpResponse.json(
    { error: { code: 'FORBIDDEN', message: 'You do not have access to this.' } },
    { status: 403 },
  )
}

/** Staff may see any student; a parent may see only their own. */
function visibleStudent(user: User, studentId: string): Student | undefined {
  const student = findStudent(studentId)
  if (!student) return undefined
  if (user.role === 'PARENT' && student.parentUserId !== user.id) return undefined
  return student
}

export const handlers: readonly HttpHandler[] = [
  /* ---------------------------------------------------------------- auth */

  http.post(url('/auth/login'), async ({ request }) => {
    const body = (await request.json()) as { identifier?: string; password?: string }
    const identifier = body.identifier?.trim().toLowerCase() ?? ''

    const user = users.find(
      (candidate) =>
        candidate.email?.toLowerCase() === identifier ||
        candidate.mobile.toLowerCase() === identifier,
    )

    if (!user || !body.password) {
      /*
       * One message for both a wrong identifier and a wrong password. Saying
       * which was wrong tells an attacker which accounts exist.
       */
      return HttpResponse.json(
        {
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'That email or mobile number and password do not match.',
          },
        },
        { status: 401 },
      )
    }

    return HttpResponse.json({ token: `${TOKEN_PREFIX}${user.id}`, user })
  }),

  http.post(url('/auth/logout'), () => new HttpResponse(null, { status: 204 })),

  http.get(url('/me'), ({ request }) => {
    const user = actingUser(request)
    return user ? HttpResponse.json(user) : unauthorized()
  }),

  /* ------------------------------------------------------- parent portal */

  http.get(url('/children'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (user.role !== 'PARENT') return forbidden()

    const summaries: ChildSummary[] = studentsForParent(user.id).map((student) => {
      const current = feePeriodsFor(student.id).find(
        (p) => p.year === SEED_YEAR && p.month === SEED_MONTH,
      )
      return {
        student,
        outstandingPaisa: outstandingFor(student.id),
        currentMonthDuePaisa: current?.duePaisa ?? 0,
        hasPendingPayment: pendingPaymentFor(student.id) !== undefined,
      }
    })

    return HttpResponse.json(summaries)
  }),

  http.get(url('/children/:studentId'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    const student = visibleStudent(user, String(params['studentId']))
    /* Deliberately 404, not 403 — see the note at the top of this file. */
    if (!student) return notFound('Student not found')

    return HttpResponse.json({ student, parent: parentForStudent(student.id) })
  }),

  http.get(url('/children/:studentId/fees'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    const student = visibleStudent(user, String(params['studentId']))
    if (!student) return notFound('Student not found')

    return HttpResponse.json({
      rows: feePeriodsFor(student.id),
      outstandingPaisa: outstandingFor(student.id),
      pendingPayment: pendingPaymentFor(student.id) ?? null,
    })
  }),

  http.get(url('/children/:studentId/payments'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    const student = visibleStudent(user, String(params['studentId']))
    if (!student) return notFound('Student not found')
    return HttpResponse.json({ rows: paymentsFor(student.id) })
  }),

  /**
   * Submit a payment claim.
   *
   * Creates a SUBMITTED payment and nothing else. The fee periods are NOT
   * touched: an unverified claim is a parent's assertion that they paid, and
   * letting it move the ledger would mean anyone could clear their own dues
   * by typing a transaction id. Allocation happens on verification, in
   * Phase 4.
   */
  http.post(url('/payments'), async ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const body = (await request.json()) as {
      studentId?: string
      amountPaisa?: number
      method?: PaymentMethod
      transactionId?: string | null
      paidAt?: string
      slipName?: string | null
    }

    const student = body.studentId ? visibleStudent(user, body.studentId) : undefined
    if (!student) return notFound('Student not found')

    const fields: Record<string, string> = {}
    const amount = body.amountPaisa
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
      fields['amount'] = 'Enter an amount greater than zero.'
    } else if (amount > outstandingFor(student.id)) {
      /* Overpayment has nowhere to go until the school decides whether it is
       * credit or a correction, so it is refused rather than silently kept. */
      fields['amount'] = 'That is more than the outstanding total.'
    }
    if (!body.method) fields['method'] = 'Choose how you paid.'
    if (body.method && body.method !== 'CASH' && !body.transactionId?.trim()) {
      fields['transactionId'] = 'Enter the transaction ID.'
    }
    if (pendingPaymentFor(student.id)) {
      fields['amount'] = 'A payment for this student is already awaiting verification.'
    }

    if (Object.keys(fields).length > 0) {
      return HttpResponse.json(
        {
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Check the highlighted fields.',
            fields,
          },
        },
        { status: 422 },
      )
    }

    const now = new Date().toISOString()
    const payment: Payment = {
      id: nextId('pay'),
      studentId: student.id,
      studentName: student.name,
      studentCode: student.code,
      amountPaisa: amount as number,
      method: body.method as PaymentMethod,
      transactionId: body.transactionId?.trim() || null,
      slipUrl: body.slipName ? `mock://slips/${body.slipName}` : null,
      paidAt: body.paidAt ?? now,
      submittedAt: now,
      status: 'SUBMITTED',
      rejectionReason: null,
      verifiedAt: null,
      receiptId: null,
      /* Shown to the parent as "this is what it will settle", clearly marked
       * as provisional. Not applied until an officer verifies. */
      allocations: planAllocations(student.id, amount as number),
    }

    db.payments.unshift(payment)
    return HttpResponse.json(payment, { status: 201 })
  }),

  /* ------------------------------------------------------ admin students */

  http.get(url('/students'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!can(user, PERMISSIONS.studentsView)) return forbidden()

    const query = new URL(request.url).searchParams
    const search = (query.get('search') ?? '').trim().toLowerCase()
    const status = query.get('status') ?? ''
    const page = Number(query.get('page') ?? '1')
    const pageSize = Number(query.get('pageSize') ?? '25')

    let rows: StoredStudent[] = [...db.students]
    if (search) {
      rows = rows.filter(
        (s) =>
          s.name.toLowerCase().includes(search) ||
          s.code.toLowerCase().includes(search),
      )
    }
    if (status) rows = rows.filter((s) => s.status === status)

    /*
     * Sorting happens HERE, not in the component. The table treats sort as
     * server-driven from day one — a client-side sort works right up until
     * the first page of 25 stops being the whole school, and by then the
     * table has to be rewritten.
     */
    const sortField = query.get('sort') ?? 'code'
    const direction = query.get('direction') === 'desc' ? -1 : 1
    rows.sort((a, b) => {
      const left = a[sortField as keyof StoredStudent]
      const right = b[sortField as keyof StoredStudent]
      if (typeof left === 'number' && typeof right === 'number') {
        return (left - right) * direction
      }
      /* `localeCompare` so Bangla names order sensibly against Latin ones
       * rather than by code point. */
      return String(left).localeCompare(String(right), ['bn', 'en']) * direction
    })

    const total = rows.length
    const start = (page - 1) * pageSize
    const body: Paginated<Student> = {
      rows: rows.slice(start, start + pageSize),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
    return HttpResponse.json(body)
  }),

  http.get(url('/students/:studentId'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (user.role === 'PARENT') return forbidden()

    const student = findStudent(String(params['studentId']))
    if (!student) return notFound('Student not found')
    return HttpResponse.json({ student, parent: parentForStudent(student.id) })
  }),

  http.get(url('/students/:studentId/fees'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (user.role === 'PARENT') return forbidden()
    const studentId = String(params['studentId'])
    return HttpResponse.json({
      rows: feePeriodsFor(studentId),
      outstandingPaisa: outstandingFor(studentId),
    })
  }),

  /* ------------------------------------------------------- admin payments */

  http.get(url('/payments'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (user.role === 'PARENT') return forbidden()

    const query = new URL(request.url).searchParams
    const status = query.get('status') ?? ''
    const rows = status ? db.payments.filter((p) => p.status === status) : db.payments
    return HttpResponse.json({
      rows,
      page: 1,
      pageSize: rows.length,
      total: rows.length,
      totalPages: 1,
    })
  }),

  http.get(url('/receipts/:receiptId'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const receipt = db.receipts.find((r) => r.id === String(params['receiptId']))
    if (!receipt) return notFound('Receipt not found')
    if (!visibleStudent(user, receipt.studentId)) return notFound('Receipt not found')

    const payment = db.payments.find((p) => p.id === receipt.paymentId)
    const student = findStudent(receipt.studentId)
    return HttpResponse.json({ receipt, payment, student, school: db.settings })
  }),

  /* ------------------------------------------------------------ dashboard */

  http.get(url('/dashboard'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (user.role === 'PARENT') return forbidden()

    const thisMonth = db.feePeriods.filter(
      (p) => p.year === SEED_YEAR && p.month === SEED_MONTH,
    )
    const verified = db.payments.filter((p) => p.status === 'VERIFIED')

    const byMethod = new Map<PaymentMethod, number>()
    for (const payment of verified) {
      byMethod.set(
        payment.method,
        (byMethod.get(payment.method) ?? 0) + payment.amountPaisa,
      )
    }

    const collectionByMonth = Array.from({ length: SEED_MONTH }, (_, index) => {
      const month = index + 1
      const collected = db.feePeriods
        .filter((p) => p.year === SEED_YEAR && p.month === month)
        .reduce((total, p) => total + p.paidPaisa, 0)
      return { year: SEED_YEAR, month, collectedPaisa: collected }
    })

    const summary: DashboardSummary = {
      students: {
        total: db.students.length,
        active: db.students.filter((s) => s.status === 'ACTIVE').length,
        onLeave: db.students.filter((s) => s.status === 'LEAVE').length,
        left: db.students.filter((s) => s.status === 'LEFT').length,
      },
      month: { year: SEED_YEAR, month: SEED_MONTH },
      payablePaisa: thisMonth.reduce((total, p) => total + p.feePaisa, 0),
      collectedPaisa: thisMonth.reduce((total, p) => total + p.paidPaisa, 0),
      outstandingPaisa: db.feePeriods.reduce((total, p) => total + p.duePaisa, 0),
      pendingVerifications: db.payments.filter((p) => p.status === 'SUBMITTED').length,
      byMethod: [...byMethod].map(([method, amountPaisa]) => ({ method, amountPaisa })),
      collectionByMonth,
    }

    return HttpResponse.json(summary)
  }),

  /* ------------------------------------------------------------- settings */

  http.get(url('/settings'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!can(user, PERMISSIONS.settingsManage)) return forbidden()
    return HttpResponse.json(db.settings)
  }),

  /* ------------------------------------------------- payment verification */

  /**
   * Verify a claim.
   *
   * This is the moment money enters the ledger, generates a receipt and
   * triggers the email — so it is a POST with a confirmation behind it in the
   * UI, not a quiet PATCH.
   */
  http.post(url('/payments/:paymentId/verify'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!canVerify(user)) return forbidden()

    const payment = db.payments.find((p) => p.id === String(params['paymentId']))
    if (!payment) return notFound('Payment not found')
    if (payment.status !== 'SUBMITTED') {
      /*
       * Two officers with the queue open would otherwise verify the same
       * claim twice and allocate it twice. The second one is told why.
       */
      return HttpResponse.json(
        {
          error: {
            code: 'ALREADY_RESOLVED',
            message: `This payment is already ${payment.status.toLowerCase()}.`,
          },
        },
        { status: 409 },
      )
    }

    const verified = applyPayment(payment.id, new Date().toISOString())
    return HttpResponse.json(verified)
  }),

  http.post(url('/payments/:paymentId/reject'), async ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!canVerify(user)) return forbidden()

    const body = (await request.json()) as { reason?: string }
    const reason = body.reason?.trim() ?? ''
    if (reason.length < 10) {
      /* The reason is shown to the parent, so "no" on its own is not an
       * answer they can act on. */
      return HttpResponse.json(
        {
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Check the highlighted fields.',
            fields: { reason: 'Give the parent at least a short explanation.' },
          },
        },
        { status: 422 },
      )
    }

    const payment = db.payments.find((p) => p.id === String(params['paymentId']))
    if (!payment) return notFound('Payment not found')
    if (payment.status !== 'SUBMITTED') {
      return HttpResponse.json(
        {
          error: {
            code: 'ALREADY_RESOLVED',
            message: `This payment is already ${payment.status.toLowerCase()}.`,
          },
        },
        { status: 409 },
      )
    }

    return HttpResponse.json(rejectPayment(payment.id, reason))
  }),

  /**
   * Record a payment taken at the office.
   *
   * Verified on creation: the officer has the cash or the terminal slip in
   * hand, so there is nothing left to check. Routing it through the parent's
   * claim queue would mean the office verifying its own paperwork.
   */
  http.post(url('/payments/record'), async ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!canRecord(user)) return forbidden()

    const body = (await request.json()) as {
      studentId?: string
      amountPaisa?: number
      method?: PaymentMethod
      transactionId?: string | null
      paidAt?: string
    }

    const student = body.studentId ? findStudent(body.studentId) : undefined
    if (!student) return notFound('Student not found')

    const amount = body.amountPaisa
    const fields: Record<string, string> = {}
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
      fields['amount'] = 'Enter an amount greater than zero.'
    } else if (amount > outstandingFor(student.id)) {
      fields['amount'] = 'That is more than the outstanding total.'
    }
    if (!body.method) fields['method'] = 'Choose how it was paid.'

    if (Object.keys(fields).length > 0) {
      return HttpResponse.json(
        {
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Check the highlighted fields.',
            fields,
          },
        },
        { status: 422 },
      )
    }

    const now = new Date().toISOString()
    const payment: Payment = {
      id: nextId('pay'),
      studentId: student.id,
      studentName: student.name,
      studentCode: student.code,
      amountPaisa: amount as number,
      method: body.method as PaymentMethod,
      transactionId: body.transactionId?.trim() || null,
      slipUrl: null,
      paidAt: body.paidAt ?? now,
      submittedAt: now,
      status: 'SUBMITTED',
      rejectionReason: null,
      verifiedAt: null,
      receiptId: null,
      allocations: [],
    }
    db.payments.unshift(payment)

    return HttpResponse.json(applyPayment(payment.id, now), { status: 201 })
  }),

  /* ------------------------------------------------------- student writes */

  http.post(url('/students'), async ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!can(user, PERMISSIONS.studentsCreate)) return forbidden()

    const body = (await request.json()) as Partial<StoredStudent> & {
      parentMobile?: string
    }

    const fields: Record<string, string> = {}
    if (!body.name?.trim()) fields['name'] = 'Enter the student’s name.'
    if (!body.dateOfBirth) fields['dateOfBirth'] = 'Enter the date of birth.'
    if (!body.admissionDate) fields['admissionDate'] = 'Enter the admission date.'
    if (!body.parentMobile?.trim()) fields['parentMobile'] = 'Enter a mobile number.'
    if (
      typeof body.monthlyFeePaisa !== 'number' ||
      !Number.isInteger(body.monthlyFeePaisa) ||
      body.monthlyFeePaisa <= 0
    ) {
      fields['monthlyFee'] = 'Enter a monthly fee greater than zero.'
    }

    if (Object.keys(fields).length > 0) {
      return HttpResponse.json(
        {
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Check the highlighted fields.',
            fields,
          },
        },
        { status: 422 },
      )
    }

    /* An existing parent account is reused when the mobile matches, so a
     * second child does not create a second login for the same family. */
    const existing = users.find(
      (candidate) =>
        candidate.role === 'PARENT' && candidate.mobile === body.parentMobile?.trim(),
    )
    const parentUserId = existing?.id ?? nextId('usr')

    const student: StoredStudent = {
      id: nextId('stu'),
      code: nextStudentCode(),
      name: body.name!.trim(),
      photoUrl: null,
      dateOfBirth: body.dateOfBirth!,
      gender: body.gender ?? 'MALE',
      schoolName: body.schoolName?.trim() ?? '',
      schoolClass: body.schoolClass?.trim() ?? '',
      admissionDate: body.admissionDate!,
      karateStartDate: body.karateStartDate ?? body.admissionDate!,
      belt: body.belt ?? 'WHITE',
      status: 'ACTIVE',
      monthlyFeePaisa: body.monthlyFeePaisa!,
      parentUserId,
    }

    db.students.push(student)

    const parentIndex = db.parents.findIndex((p) => p.userId === parentUserId)
    const parent = db.parents[parentIndex]
    if (parent) {
      db.parents[parentIndex] = {
        ...parent,
        studentIds: [...parent.studentIds, student.id],
      }
    }

    /* Admission generates the months owed from the admission date onward. */
    generateFeePeriods(student, { year: SEED_YEAR, month: SEED_MONTH })

    return HttpResponse.json(student, { status: 201 })
  }),

  http.patch(url('/students/:studentId'), async ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!can(user, PERMISSIONS.studentsEdit)) return forbidden()

    const index = db.students.findIndex((s) => s.id === String(params['studentId']))
    const student = db.students[index]
    if (!student || index < 0) return notFound('Student not found')

    const body = (await request.json()) as Partial<StoredStudent>
    const next: StoredStudent = {
      ...student,
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.schoolName !== undefined ? { schoolName: body.schoolName } : {}),
      ...(body.schoolClass !== undefined ? { schoolClass: body.schoolClass } : {}),
      ...(body.belt !== undefined ? { belt: body.belt } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.monthlyFeePaisa !== undefined
        ? { monthlyFeePaisa: body.monthlyFeePaisa }
        : {}),
    }
    db.students[index] = next
    return HttpResponse.json(next)
  }),

  /* ---------------------------------------------------------- fee periods */

  http.patch(url('/fee-periods/:feePeriodId'), async ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!can(user, PERMISSIONS.feesManage)) return forbidden()

    const body = (await request.json()) as { feePaisa?: number; waive?: boolean }
    const updated = adjustFeePeriod(String(params['feePeriodId']), body)
    if (!updated) return notFound('Fee period not found')
    return HttpResponse.json(updated)
  }),

  /* -------------------------------------------------------------- reports */

  http.get(url('/reports/:kind'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!can(user, PERMISSIONS.reportsView)) return forbidden()

    const kind = String(params['kind'])
    const query = new URL(request.url).searchParams
    const year = Number(query.get('year') ?? SEED_YEAR)

    if (kind === 'collection') {
      const rows = Array.from({ length: 12 }, (_, index) => {
        const month = index + 1
        const periods = db.feePeriods.filter(
          (p) => p.year === year && p.month === month,
        )
        const payable = periods.reduce((total, p) => total + p.feePaisa, 0)
        const collected = periods.reduce((total, p) => total + p.paidPaisa, 0)
        return {
          year,
          month,
          payablePaisa: payable,
          collectedPaisa: collected,
          outstandingPaisa: payable - collected,
          students: periods.length,
        }
      }).filter((row) => row.students > 0)
      return HttpResponse.json({ rows })
    }

    if (kind === 'dues') {
      const rows = db.students
        .map((student) => {
          const owing = feePeriodsFor(student.id).filter((p) => p.duePaisa > 0)
          return {
            studentId: student.id,
            code: student.code,
            name: student.name,
            schoolClass: student.schoolClass,
            monthsDue: owing.length,
            oldest: owing.length > 0 ? owing[0] : null,
            outstandingPaisa: owing.reduce((total, p) => total + p.duePaisa, 0),
          }
        })
        .filter((row) => row.outstandingPaisa > 0)
        .sort((a, b) => b.outstandingPaisa - a.outstandingPaisa)
      return HttpResponse.json({ rows })
    }

    if (kind === 'by-method') {
      const totals = new Map<PaymentMethod, { count: number; amountPaisa: number }>()
      for (const payment of db.payments.filter((p) => p.status === 'VERIFIED')) {
        const current = totals.get(payment.method) ?? { count: 0, amountPaisa: 0 }
        totals.set(payment.method, {
          count: current.count + 1,
          amountPaisa: current.amountPaisa + payment.amountPaisa,
        })
      }
      const rows = [...totals].map(([method, value]) => ({ method, ...value }))
      return HttpResponse.json({ rows })
    }

    if (kind === 'roll') {
      const rows = db.students.map((student) => ({
        studentId: student.id,
        code: student.code,
        name: student.name,
        belt: student.belt,
        schoolClass: student.schoolClass,
        status: student.status,
        admissionDate: student.admissionDate,
        monthlyFeePaisa: student.monthlyFeePaisa,
      }))
      return HttpResponse.json({ rows })
    }

    return notFound('Unknown report')
  }),

  /* ------------------------------------------------------------- settings */

  http.patch(url('/settings'), async ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()
    if (!can(user, PERMISSIONS.settingsManage)) return forbidden()

    const body = (await request.json()) as Partial<SchoolSettings>

    const fields: Record<string, string> = {}
    if (
      body.reminderDay !== undefined &&
      (body.reminderDay < 1 || body.reminderDay > 28)
    ) {
      fields['reminderDay'] = 'Pick a day between 1 and 28.'
    }
    if (body.dueDay !== undefined && (body.dueDay < 1 || body.dueDay > 28)) {
      fields['dueDay'] = 'Pick a day between 1 and 28.'
    }
    const reminderDay = body.reminderDay ?? db.settings.reminderDay
    const dueDay = body.dueDay ?? db.settings.dueDay
    if (reminderDay >= dueDay) {
      /* A reminder that arrives after the fee is overdue is not a reminder. */
      fields['reminderDay'] = 'The reminder must come before the due day.'
    }
    if (
      body.defaultMonthlyFeePaisa !== undefined &&
      (!Number.isInteger(body.defaultMonthlyFeePaisa) ||
        body.defaultMonthlyFeePaisa <= 0)
    ) {
      fields['defaultMonthlyFee'] = 'Enter a fee greater than zero.'
    }

    if (Object.keys(fields).length > 0) {
      return HttpResponse.json(
        {
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Check the highlighted fields.',
            fields,
          },
        },
        { status: 422 },
      )
    }

    db.settings = { ...db.settings, ...body }
    return HttpResponse.json(db.settings)
  }),
]
