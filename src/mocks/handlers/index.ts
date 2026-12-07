import { http, HttpResponse, type HttpHandler } from 'msw'

import { API_URL } from '@/env'
import type { RaiseChargeInput, RecordPaymentInput } from '@/api/admin'
import type {
  Branch,
  ChargeType,
  Payment,
  SchoolSettings,
  DashboardSummary,
  Paginated,
  PaymentMethod,
  Student,
  User,
} from '@/types/domain'
import { ONE_OFF_CHARGE_TYPES } from '@/types/domain'

import {
  adjustCharge,
  applyPayment,
  db,
  branchOfStudent,
  chargeMonth,
  chargesFor,
  emailReceipt,
  findBranch,
  nextBranchCode,
  receiptEmailFor,
  studentsOfBranch,
  findStudent,
  deleteCharge,
  generateMonthlyCharges,
  raiseCharge,
  resetToSeed,
  nextId,
  nextStudentCode,
  outstandingFor,
  parentForStudent,
  paymentsFor,
  type StoredStudent,
} from '../db'
import { SEED_MONTH, SEED_YEAR } from '../seed'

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
  return db.users.find((user) => user.id === token.slice(TOKEN_PREFIX.length)) ?? null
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
 * Refuse a request from an account that may not make it.
 *
 * Kept for one case only: an unauthenticated request is a 401, and a request
 * whose shape is wrong is a 422. There is no longer a 403 — one login per
 * branch, and it may do everything inside that branch (plan.md §10B.5). What
 * a branch may NOT do is touch another branch's data, and that answers 404
 * rather than 403, because a 403 confirms the record exists.
 */
/**
 * The one place a student is resolved for a request.
 *
 * Branches are independent businesses sharing a deployment, so a member of
 * staff reaches only their OWN branch's students. Everything else — charges,
 * payments, receipts — hangs off a student, which is why scoping here scopes
 * the whole API.
 *
 * Returns undefined, and the caller answers 404. Never 403: a 403 confirms
 * the record exists, which is itself a leak between two businesses
 * (plan.md §10B.3).
 */
function visibleStudent(user: User, studentId: string): Student | undefined {
  const student = findStudent(studentId)
  if (!student) return undefined
  return student.branchId === user.branchId ? student : undefined
}

/**
 * A branch, in the shape the Settings screen and the receipt already read.
 *
 * Those screens were written against a single-school `SchoolSettings`.
 * Rather than rewrite them in the same change that introduces branches, the
 * branch is projected onto that shape here — one adapter in one place,
 * deleted when the screens move over in §10B.9 stage 3.
 */
function branchAsSettings(branch: Branch): SchoolSettings {
  return {
    schoolName: branch.name,
    organisationName: branch.organisationName,
    addressLine: branch.addressLine,
    contactMobile: branch.contactMobile,
    defaultMonthlyFeePaisa: branch.defaultMonthlyFeePaisa,
    dueDay: branch.dueDay,
  }
}

/**
 * A charge, only if its student is one this account may see.
 *
 * A charge carries no branch of its own; it reaches one through its student.
 * Without this, `/charges/:id` was addressable by id alone and any branch
 * could waive, re-price or delete another branch's fees.
 */
function visibleCharge(user: User, chargeId: string) {
  const charge = db.charges.find((row) => row.id === chargeId)
  if (!charge) return undefined
  return visibleStudent(user, charge.studentId) ? charge : undefined
}

/** Every student the signed-in account may see — their branch's. */
function branchStudents(user: User): StoredStudent[] {
  return user.branchId === null ? [] : studentsOfBranch(user.branchId)
}

/** The charges of one branch, via its students. */
function branchCharges(user: User) {
  const ids = new Set(branchStudents(user).map((student) => student.id))
  return db.charges.filter((charge) => ids.has(charge.studentId))
}

/** The payments of one branch, via its students. */
function branchPayments(user: User) {
  const ids = new Set(branchStudents(user).map((student) => student.id))
  return db.payments.filter((payment) => ids.has(payment.studentId))
}

export const handlers: readonly HttpHandler[] = [
  /* ---------------------------------------------------------------- auth */

  http.post(url('/auth/login'), async ({ request }) => {
    const body = (await request.json()) as { identifier?: string; password?: string }
    const identifier = body.identifier?.trim().toLowerCase() ?? ''

    const user = db.users.find(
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

    /*
     * The branch comes back with the login, not from a second request. The
     * shell has to name the branch on first paint — a user who cannot see
     * which branch they are in may take money into the wrong book — and a
     * header that pops in after a fetch is a header that is briefly wrong.
     */
    const branch = user.branchId === null ? null : (findBranch(user.branchId) ?? null)
    return HttpResponse.json({ token: `${TOKEN_PREFIX}${user.id}`, user, branch })
  }),

  /**
   * Register a branch.
   *
   * Creates the branch AND its one login in a single submit, then returns a
   * session so the caller lands signed in (plan.md §10B.6). Two records, one
   * request: a flow that created the branch and then asked the user to sign
   * in could leave a branch nobody can reach.
   *
   * Open to anyone with the URL. The school was offered a shared school code
   * and did not ask for one — but see §10B.6: this must be revisited before
   * any public deploy, because an open register endpoint on a public URL is
   * an invitation.
   */
  http.post(url('/auth/register'), async ({ request }) => {
    const body = (await request.json()) as {
      branchName?: string
      addressLine?: string
      contactMobile?: string
      adminName?: string
      email?: string
      password?: string
      defaultMonthlyFeePaisa?: number
    }

    const branchName = body.branchName?.trim() ?? ''
    const addressLine = body.addressLine?.trim() ?? ''
    const contactMobile = body.contactMobile?.trim() ?? ''
    const adminName = body.adminName?.trim() ?? ''
    const email = body.email?.trim().toLowerCase() ?? ''
    const password = body.password ?? ''

    const fields: Record<string, string> = {}

    if (branchName.length < 3) {
      fields['branchName'] = 'Give the branch a name, e.g. Banani Branch.'
    } else if (
      db.branches.some(
        (branch) => branch.name.toLowerCase() === branchName.toLowerCase(),
      )
    ) {
      /* Two branches sharing a name is not a cosmetic problem: the name is
       * what prints on the receipt and what the user reads in the header to
       * know which book is open. */
      fields['branchName'] = 'A branch with that name already exists.'
    }

    if (!addressLine) fields['addressLine'] = 'The address prints on receipts.'
    if (!contactMobile) fields['contactMobile'] = 'Add a contact number.'
    if (!adminName) fields['adminName'] = 'Who will sign in?'

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      fields['email'] = 'Enter a valid email address.'
    } else if (db.users.some((user) => user.email?.toLowerCase() === email)) {
      fields['email'] = 'That email already has an account.'
    }

    if (password.length < 8) {
      fields['password'] = 'Use at least 8 characters.'
    }

    const feePaisa = body.defaultMonthlyFeePaisa
    if (feePaisa === undefined || !Number.isInteger(feePaisa) || feePaisa <= 0) {
      fields['defaultMonthlyFeePaisa'] = 'Enter a monthly fee greater than zero.'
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

    const branch: Branch = {
      id: nextId('br'),
      name: branchName,
      organisationName: 'International Karate Organization (I.K.O)',
      addressLine,
      contactMobile,
      code: nextBranchCode(branchName),
      defaultMonthlyFeePaisa: feePaisa!,
      /* A sensible default rather than another field on an already long
       * form. It is the first thing on the Settings screen afterwards. */
      dueDay: 10,
      createdAt: new Date().toISOString(),
    }
    db.branches.push(branch)

    const user: User = {
      id: nextId('usr'),
      branchId: branch.id,
      name: adminName,
      email,
      mobile: contactMobile,
    }
    db.users.push(user)

    /* No charges, no students, nothing. Every list, figure and report on the
     * other side of this has to read correctly with nothing in it — the
     * empty states are the first thing a new user sees (§10B.6). */
    return HttpResponse.json(
      { token: `${TOKEN_PREFIX}${user.id}`, user, branch },
      { status: 201 },
    )
  }),

  http.post(url('/auth/logout'), () => new HttpResponse(null, { status: 204 })),

  http.get(url('/me'), ({ request }) => {
    const user = actingUser(request)
    return user ? HttpResponse.json(user) : unauthorized()
  }),

  /* ------------------------------------------------------ admin students */

  http.get(url('/students'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const query = new URL(request.url).searchParams
    const search = (query.get('search') ?? '').trim().toLowerCase()
    const status = query.get('status') ?? ''
    const page = Number(query.get('page') ?? '1')
    const pageSize = Number(query.get('pageSize') ?? '25')

    let rows: StoredStudent[] = branchStudents(user)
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

    /* Through visibleStudent, so another branch's student is simply not
     * found — the same answer as a student who does not exist. */
    const student = visibleStudent(user, String(params['studentId']))
    if (!student) return notFound('Student not found')
    return HttpResponse.json({ student, parent: parentForStudent(student.id) })
  }),

  http.get(url('/students/:studentId/fees'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    /* The ledger is the most sensitive thing here — what a family owes. It
     * was reachable by id alone, across branches. */
    const student = visibleStudent(user, String(params['studentId']))
    if (!student) return notFound('Student not found')

    return HttpResponse.json({
      rows: chargesFor(student.id),
      outstandingPaisa: outstandingFor(student.id),
    })
  }),

  /**
   * One student's payment history.
   *
   * This did not exist: the Student detail screen's Payments tab called the
   * PARENT endpoint, `/children/:id/payments`. Deleting the portal would have
   * broken it at RUNTIME and not at compile time — a 404 behind an error
   * state, on a tab nobody opens until a family asks for an old receipt.
   */
  http.get(url('/students/:studentId/payments'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const student = visibleStudent(user, String(params['studentId']))
    if (!student) return notFound('Student not found')

    return HttpResponse.json({ rows: paymentsFor(student.id) })
  }),

  /* ------------------------------------------------------- admin payments */

  http.get(url('/payments'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const query = new URL(request.url).searchParams
    const status = query.get('status') ?? ''
    const mine = branchPayments(user)
    const rows = status ? mine.filter((p) => p.status === status) : mine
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

    /* "Received from": the guardian who handed the money over. The father's
     * name if there is one, otherwise the mother's, otherwise the student's
     * — a receipt has to name somebody. */
    const parent = parentForStudent(receipt.studentId)
    const receivedFrom =
      parent?.father?.name ?? parent?.mother?.name ?? student?.name ?? ''

    /*
     * The branch that issued it — taken from the STUDENT, not from whoever
     * is reading. Gulshan's receipt must print Gulshan's address whoever
     * opens it; a receipt that changes its letterhead by reader is not a
     * record of anything.
     */
    const branch = branchOfStudent(receipt.studentId)

    return HttpResponse.json({
      receipt,
      payment,
      student,
      school: branch ? branchAsSettings(branch) : db.settings,
      receivedFrom,
      /* Null for receipts issued before the feature existed, which the
       * screen reads as "nothing was attempted" rather than "it failed". */
      email: receiptEmailFor(receipt.id) ?? null,
    })
  }),

  /* ------------------------------------------------------------ dashboard */

  http.get(url('/dashboard'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    /* Everything falling due this month — the monthly fees and any belt
     * test, gi or camp charge dated into it. */
    const mine = branchStudents(user)
    const myCharges = branchCharges(user)
    const myPayments = branchPayments(user)

    const thisMonth = myCharges.filter((charge) => {
      const period = chargeMonth(charge)
      return period.year === SEED_YEAR && period.month === SEED_MONTH
    })
    const verified = myPayments.filter((p) => p.status === 'VERIFIED')

    const byMethod = new Map<PaymentMethod, number>()
    for (const payment of verified) {
      byMethod.set(
        payment.method,
        (byMethod.get(payment.method) ?? 0) + payment.amountPaisa,
      )
    }

    const collectionByMonth = Array.from({ length: SEED_MONTH }, (_, index) => {
      const month = index + 1
      const collected = myCharges
        .filter((charge) => {
          const period = chargeMonth(charge)
          return period.year === SEED_YEAR && period.month === month
        })
        .reduce((total, charge) => total + charge.paidPaisa, 0)
      return { year: SEED_YEAR, month, collectedPaisa: collected }
    })

    const summary: DashboardSummary = {
      students: {
        total: mine.length,
        active: mine.filter((s) => s.status === 'ACTIVE').length,
        onLeave: mine.filter((s) => s.status === 'LEAVE').length,
        left: mine.filter((s) => s.status === 'LEFT').length,
      },
      month: { year: SEED_YEAR, month: SEED_MONTH },
      payablePaisa: thisMonth.reduce((total, p) => total + p.feePaisa, 0),
      collectedPaisa: thisMonth.reduce((total, p) => total + p.paidPaisa, 0),
      outstandingPaisa: myCharges.reduce((total, c) => total + c.duePaisa, 0),
      byMethod: [...byMethod].map(([method, amountPaisa]) => ({ method, amountPaisa })),
      collectionByMonth,
    }

    return HttpResponse.json(summary)
  }),

  /* ------------------------------------------------------------- settings */

  http.get(url('/settings'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const branch = user.branchId === null ? undefined : findBranch(user.branchId)
    if (!branch) return notFound('Branch not found')
    return HttpResponse.json(branchAsSettings(branch))
  }),

  /**
   * Throw the demo database away and go back to the seed.
   *
   * Only exists while the backend is mocked (plan.md §10B.7). Persistence
   * without a reset leaves one bad state wedged in a browser with no way out
   * but clearing site data by hand — which nobody at a school will do.
   *
   * Deleted in Phase 12 along with the rest of the mock layer.
   */
  http.post(url('/dev/reset'), ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    resetToSeed()
    return new HttpResponse(null, { status: 204 })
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

    const body = (await request.json()) as Partial<RecordPaymentInput>

    /* Money may only be recorded against this branch's own students. */
    const student = body.studentId ? visibleStudent(user, body.studentId) : undefined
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
      /* The officer at the desk took it, and is named on the receipt. A
       * `receivedBy` sent by the client is ignored: the server knows who is
       * signed in, and a receipt that can be made out to anyone the caller
       * types is not evidence of anything. */
      receivedBy: user.name,
      receiptId: null,
      allocations: [],
    }
    db.payments.unshift(payment)

    /*
     * Recording verifies on creation — an officer taking cash at the desk IS
     * the verification — and applies the money to whichever charges they
     * ticked, falling back to oldest-first when they ticked none.
     */
    const recorded = applyPayment(payment.id, now, body.chargeIds, user.name)

    /*
     * Email the receipt the moment it exists — the one message the school
     * asked for (plan.md §10B.8).
     *
     * Not fatal if there is no address: `emailReceipt` records NO_ADDRESS and
     * the receipt screen says so. A payment must never fail because a family
     * has no email; the money has already changed hands.
     */
    if (recorded?.receiptId) emailReceipt(recorded.receiptId)

    return HttpResponse.json(recorded, { status: 201 })
  }),

  /* ------------------------------------------------------- student writes */

  http.post(url('/students'), async ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const body = (await request.json()) as Partial<StoredStudent> & {
      parentMobile?: string
      parentName?: string
      parentEmail?: string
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

    /*
     * Match an existing FAMILY by the guardian's mobile, so a second child
     * joins the same parent record instead of creating a duplicate.
     *
     * This used to look for a User with role PARENT. Parents were never
     * really accounts — they are guardian records — and after §10B.5 there
     * are no parent users at all, so that lookup would have matched nothing
     * and quietly made a fresh family for every sibling.
     */
    const guardianMobile = body.parentMobile?.trim() ?? ''
    const existingParent = db.parents.find(
      (candidate) =>
        candidate.father?.mobile === guardianMobile ||
        candidate.mother?.mobile === guardianMobile,
    )
    const parentUserId = existingParent?.userId ?? nextId('par')

    /* The new student belongs to the branch of whoever admitted them. It is
     * never taken from the request: a branch must not be able to admit a
     * child into another branch's register. */
    const branchId = user.branchId!

    const student: StoredStudent = {
      id: nextId('stu'),
      branchId,
      code: nextStudentCode(branchId),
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
    } else {
      /*
       * Create the family record. Nothing did this before: admission minted a
       * parent id and then never wrote a parent, so a newly admitted student
       * had no guardian at all — the receipt's "Received from" fell back to
       * the child's own name, and there was no address to email it to.
       */
      db.parents.push({
        id: parentUserId,
        userId: parentUserId,
        father: {
          name: body.parentName?.trim() ?? '',
          profession: null,
          organization: null,
          mobile: guardianMobile,
          /* Optional on purpose: a family with no email is a real case the
           * receipt screen has to state plainly (plan.md §10B.8). */
          email: body.parentEmail?.trim() || null,
          address: null,
        },
        mother: null,
        emergencyContact: null,
        studentIds: [student.id],
      })
    }

    /* Admission generates the months owed from the admission date onward. */
    generateMonthlyCharges(student, { year: SEED_YEAR, month: SEED_MONTH })

    return HttpResponse.json(student, { status: 201 })
  }),

  http.patch(url('/students/:studentId'), async ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    /* Checked before the write, not after: editing another branch's record
     * is worse than reading it. */
    if (!visibleStudent(user, String(params['studentId']))) {
      return notFound('Student not found')
    }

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

  /* -------------------------------------------------------------- charges */

  http.patch(url('/charges/:chargeId'), async ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const body = (await request.json()) as { feePaisa?: number; waive?: boolean }

    if (!visibleCharge(user, String(params['chargeId']))) {
      return notFound('Charge not found')
    }

    const updated = adjustCharge(String(params['chargeId']), body)
    if (!updated) return notFound('Charge not found')
    return HttpResponse.json(updated)
  }),

  /**
   * Raise a one-off charge.
   *
   * `MONTHLY` is refused: months come from billing, and one raised by hand
   * would sit outside the `(student, year, month)` uniqueness the ledger
   * relies on and bill the student twice for the same month.
   */
  http.delete(url('/charges/:chargeId'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    if (!visibleCharge(user, String(params['chargeId']))) {
      return notFound('Charge not found')
    }

    const outcome = deleteCharge(String(params['chargeId']))
    if (outcome === 'not-found') return notFound('Charge not found')
    if (outcome === 'has-payments') {
      return HttpResponse.json(
        {
          error: {
            code: 'CHARGE_HAS_PAYMENTS',
            message:
              'Money has already been taken against this charge. Waive it instead, which keeps the payment and its receipt.',
          },
        },
        { status: 409 },
      )
    }
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(url('/charges'), async ({ request }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const body = (await request.json()) as Partial<RaiseChargeInput>
    const fields: Record<string, string> = {}

    const student = body.studentId ? visibleStudent(user, body.studentId) : undefined
    if (!student) fields['studentId'] = 'Choose a student.'

    if (!body.type) {
      fields['type'] = 'Choose what this charge is for.'
    } else if (!ONE_OFF_CHARGE_TYPES.includes(body.type)) {
      fields['type'] = 'Monthly fees are generated by billing, not raised here.'
    }

    if (body.type === 'OTHER' && !body.label?.trim()) {
      fields['label'] = 'Say what this charge is for.'
    }

    if (typeof body.feePaisa !== 'number' || body.feePaisa <= 0) {
      fields['feePaisa'] = 'Enter an amount greater than zero.'
    }

    if (!body.dueDate) fields['dueDate'] = 'Choose when it falls due.'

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

    const charge = raiseCharge({
      studentId: student!.id,
      type: body.type as Exclude<ChargeType, 'MONTHLY'>,
      label: body.label?.trim() || null,
      feePaisa: body.feePaisa as number,
      dueDate: body.dueDate as string,
      raisedAt: new Date().toISOString(),
    })
    return HttpResponse.json(charge, { status: 201 })
  }),

  /* -------------------------------------------------------------- reports */

  http.get(url('/reports/:kind'), ({ request, params }) => {
    const user = actingUser(request)
    if (!user) return unauthorized()

    const kind = String(params['kind'])
    const query = new URL(request.url).searchParams
    const year = Number(query.get('year') ?? SEED_YEAR)

    if (kind === 'collection') {
      const rows = Array.from({ length: 12 }, (_, index) => {
        const month = index + 1
        const falling = branchCharges(user).filter((charge) => {
          const period = chargeMonth(charge)
          return period.year === year && period.month === month
        })
        const payable = falling.reduce((total, c) => total + c.feePaisa, 0)
        const collected = falling.reduce((total, c) => total + c.paidPaisa, 0)
        return {
          year,
          month,
          payablePaisa: payable,
          collectedPaisa: collected,
          outstandingPaisa: payable - collected,
          /* Charges, not students: one student can carry a monthly fee and a
           * belt test fee in the same month. */
          students: new Set(falling.map((c) => c.studentId)).size,
        }
      }).filter((row) => row.students > 0)
      return HttpResponse.json({ rows })
    }

    if (kind === 'dues') {
      const rows = branchStudents(user)
        .map((student) => {
          const owing = chargesFor(student.id)
            .filter((c) => c.duePaisa > 0)
            .sort(
              (a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id),
            )
          return {
            studentId: student.id,
            code: student.code,
            name: student.name,
            schoolClass: student.schoolClass,
            chargesDue: owing.length,
            oldest: owing.length > 0 ? owing[0] : null,
            outstandingPaisa: owing.reduce((total, c) => total + c.duePaisa, 0),
          }
        })
        .filter((row) => row.outstandingPaisa > 0)
        .sort((a, b) => b.outstandingPaisa - a.outstandingPaisa)
      return HttpResponse.json({ rows })
    }

    if (kind === 'by-method') {
      const totals = new Map<PaymentMethod, { count: number; amountPaisa: number }>()
      for (const payment of branchPayments(user).filter((p) => p.status === 'VERIFIED')) {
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
      const rows = branchStudents(user).map((student) => ({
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

    const body = (await request.json()) as Partial<SchoolSettings>

    const fields: Record<string, string> = {}
    if (body.dueDay !== undefined && (body.dueDay < 1 || body.dueDay > 28)) {
      fields['dueDay'] = 'Pick a day between 1 and 28.'
    }
    const branch = user.branchId === null ? undefined : findBranch(user.branchId)
    if (!branch) return notFound('Branch not found')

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

    /*
     * Writes to the SIGNED-IN BRANCH, never to a global record. Changing the
     * fee at Gulshan must not change it at Mohakhali — they are separate
     * businesses, and the old singleton would have moved both.
     */
    const index = db.branches.findIndex((row) => row.id === branch.id)
    db.branches[index] = {
      ...branch,
      ...(body.schoolName !== undefined ? { name: body.schoolName.trim() } : {}),
      ...(body.organisationName !== undefined
        ? { organisationName: body.organisationName.trim() }
        : {}),
      ...(body.addressLine !== undefined
        ? { addressLine: body.addressLine.trim() }
        : {}),
      ...(body.contactMobile !== undefined
        ? { contactMobile: body.contactMobile.trim() }
        : {}),
      ...(body.defaultMonthlyFeePaisa !== undefined
        ? { defaultMonthlyFeePaisa: body.defaultMonthlyFeePaisa }
        : {}),
      ...(body.dueDay !== undefined ? { dueDay: body.dueDay } : {}),
    }

    return HttpResponse.json(branchAsSettings(db.branches[index]!))
  }),
]
