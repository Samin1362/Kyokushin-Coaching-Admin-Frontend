import type {
  FeePeriod,
  ParentProfile,
  Payment,
  Receipt,
  SchoolSettings,
  Student,
} from '@/types/domain'

import {
  feePeriods as seedFeePeriods,
  parents as seedParents,
  payments as seedPayments,
  receipts as seedReceipts,
  settings as seedSettings,
  students as seedStudents,
} from './seed'

/**
 * The mock backend's mutable state.
 *
 * The seed is a constant description of a school; this is the copy a running
 * session writes to. Submitting a payment has to actually change something —
 * a parent who submits a claim and sees the same "Pay now" button has learned
 * nothing about whether the flow works.
 *
 * Kept deliberately shallow: arrays of plain objects, replaced wholesale on
 * reset. There is no need for a query engine here, and a clever one would
 * diverge from Prisma's behaviour rather than predict it.
 */
/** A student plus the link to the parent account that may see them. */
export interface StoredStudent extends Student {
  readonly parentUserId: string
}

interface Db {
  students: StoredStudent[]
  parents: ParentProfile[]
  feePeriods: FeePeriod[]
  payments: Payment[]
  receipts: Receipt[]
  settings: SchoolSettings
  /** Monotonic, so ids and receipt numbers do not collide after a reset. */
  sequence: number
}

function freshDb(): Db {
  return {
    students: seedStudents.map((student) => ({ ...student })),
    parents: seedParents.map((parent) => ({
      ...parent,
      studentIds: [...parent.studentIds],
    })),
    settings: { ...seedSettings },
    feePeriods: seedFeePeriods.map((period) => ({ ...period })),
    payments: seedPayments.map((payment) => ({
      ...payment,
      allocations: payment.allocations.map((allocation) => ({ ...allocation })),
    })),
    receipts: seedReceipts.map((receipt) => ({ ...receipt })),
    sequence: seedPayments.length + 1,
  }
}

export const db: Db = freshDb()

/** Restore the seeded state. Called between tests. */
export function resetDb(): void {
  const next = freshDb()
  db.students = next.students
  db.parents = next.parents
  db.settings = next.settings
  db.feePeriods = next.feePeriods
  db.payments = next.payments
  db.receipts = next.receipts
  db.sequence = next.sequence
}

export function nextId(prefix: string): string {
  db.sequence += 1
  return `${prefix}_${db.sequence}`
}

export function feePeriodsFor(studentId: string): FeePeriod[] {
  return db.feePeriods.filter((period) => period.studentId === studentId)
}

export function outstandingFor(studentId: string): number {
  return feePeriodsFor(studentId).reduce((total, period) => total + period.duePaisa, 0)
}

export function paymentsFor(studentId: string): Payment[] {
  return db.payments
    .filter((payment) => payment.studentId === studentId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
}

export function pendingPaymentFor(studentId: string): Payment | undefined {
  return paymentsFor(studentId).find((payment) => payment.status === 'SUBMITTED')
}

/**
 * Spread an amount across unpaid periods, OLDEST FIRST.
 *
 * This is the rule that makes partial payments and carry-forward dues work
 * without special cases: a parent who owes three months and pays one month's
 * worth clears the oldest, not the newest, so arrears never sit frozen under
 * newer bills (plan.md §11).
 *
 * Returns the allocations without applying them — verification applies them,
 * not submission, because an unverified claim must not move the ledger.
 */
export function planAllocations(
  studentId: string,
  amountPaisa: number,
): { feePeriodId: string; year: number; month: number; amountPaisa: number }[] {
  const owing = feePeriodsFor(studentId)
    .filter((period) => period.duePaisa > 0)
    .sort((a, b) => a.year - b.year || a.month - b.month)

  const allocations: ReturnType<typeof planAllocations> = []
  let remaining = amountPaisa

  for (const period of owing) {
    if (remaining <= 0) break
    const applied = Math.min(remaining, period.duePaisa)
    allocations.push({
      feePeriodId: period.id,
      year: period.year,
      month: period.month,
      amountPaisa: applied,
    })
    remaining -= applied
  }

  return allocations
}

/* -------------------------------------------------------------------------
 * Writes
 * ---------------------------------------------------------------------- */

function recomputeStatus(feePaisa: number, paidPaisa: number): FeePeriod['status'] {
  if (paidPaisa >= feePaisa) return 'PAID'
  return paidPaisa > 0 ? 'PARTIAL' : 'DUE'
}

/**
 * Apply a payment to the ledger.
 *
 * THIS is the only function that moves money. Submission does not, because a
 * claim is a parent's assertion; verification is the school agreeing with it.
 *
 * Allocations are recomputed here rather than trusted from the claim: the
 * dues may have changed between submission and verification — another payment
 * cleared a month, or the office waived one — and replaying a stale plan
 * would credit a month that is already settled.
 */
export function applyPayment(paymentId: string, verifiedAt: string): Payment | null {
  const index = db.payments.findIndex((payment) => payment.id === paymentId)
  const payment = db.payments[index]
  if (!payment || index < 0) return null

  const allocations = planAllocations(payment.studentId, payment.amountPaisa)

  for (const allocation of allocations) {
    const periodIndex = db.feePeriods.findIndex((p) => p.id === allocation.feePeriodId)
    const period = db.feePeriods[periodIndex]
    if (!period) continue

    const paidPaisa = period.paidPaisa + allocation.amountPaisa
    db.feePeriods[periodIndex] = {
      ...period,
      paidPaisa,
      duePaisa: period.feePaisa - paidPaisa,
      status: recomputeStatus(period.feePaisa, paidPaisa),
    }
  }

  const receiptId = nextId('rcp')
  const receiptNumber = `KKS-RCP-${new Date(verifiedAt).getFullYear()}-${String(
    db.receipts.length + 1,
  ).padStart(4, '0')}`

  db.receipts.push({
    id: receiptId,
    number: receiptNumber,
    paymentId: payment.id,
    studentId: payment.studentId,
    issuedAt: verifiedAt,
  })

  const verified: Payment = {
    ...payment,
    status: 'VERIFIED',
    verifiedAt,
    receiptId,
    allocations,
  }
  db.payments[index] = verified
  return verified
}

export function rejectPayment(paymentId: string, reason: string): Payment | null {
  const index = db.payments.findIndex((payment) => payment.id === paymentId)
  const payment = db.payments[index]
  if (!payment || index < 0) return null

  /* A rejected claim leaves the ledger untouched, because verification never
   * touched it either. There is nothing to roll back. */
  const rejected: Payment = {
    ...payment,
    status: 'REJECTED',
    rejectionReason: reason,
    verifiedAt: null,
    receiptId: null,
  }
  db.payments[index] = rejected
  return rejected
}

export function adjustFeePeriod(
  feePeriodId: string,
  change: { feePaisa?: number; waive?: boolean },
): FeePeriod | null {
  const index = db.feePeriods.findIndex((period) => period.id === feePeriodId)
  const period = db.feePeriods[index]
  if (!period || index < 0) return null

  if (change.waive) {
    /*
     * Waiving sets the fee to what was already paid, so the month owes
     * nothing without pretending money arrived. Zeroing `paidPaisa` instead
     * would erase a real part-payment and the receipt that proves it.
     */
    const next: FeePeriod = {
      ...period,
      feePaisa: period.paidPaisa,
      duePaisa: 0,
      status: 'WAIVED',
    }
    db.feePeriods[index] = next
    return next
  }

  const feePaisa = change.feePaisa ?? period.feePaisa
  const next: FeePeriod = {
    ...period,
    feePaisa,
    duePaisa: Math.max(0, feePaisa - period.paidPaisa),
    status: recomputeStatus(feePaisa, period.paidPaisa),
  }
  db.feePeriods[index] = next
  return next
}

export function findStudent(studentId: string): StoredStudent | undefined {
  return db.students.find((student) => student.id === studentId)
}

export function studentsForParent(userId: string): StoredStudent[] {
  return db.students.filter((student) => student.parentUserId === userId)
}

export function parentForStudent(studentId: string): ParentProfile | null {
  return db.parents.find((parent) => parent.studentIds.includes(studentId)) ?? null
}

/**
 * The next student code.
 *
 * Derived from the highest existing number rather than the array length, so
 * it cannot collide after a student is removed — and the backend will do the
 * same with a sequence rather than a count.
 */
export function nextStudentCode(): string {
  const highest = db.students.reduce((max, student) => {
    const digits = Number(student.code.replace(/\D/g, ''))
    return Number.isFinite(digits) && digits > max ? digits : max
  }, 0)
  return `KKS-${String(highest + 1).padStart(4, '0')}`
}

/**
 * Generate the fee periods a newly admitted student owes.
 *
 * From the admission month to the current one, inclusive — a student admitted
 * in October is not billed for January.
 */
export function generateFeePeriods(
  student: StoredStudent,
  upTo: { year: number; month: number },
): FeePeriod[] {
  const admission = new Date(student.admissionDate)
  const startYear = admission.getFullYear()
  const startMonth = admission.getMonth() + 1

  const created: FeePeriod[] = []
  let year = startYear
  let month = startMonth

  while (year < upTo.year || (year === upTo.year && month <= upTo.month)) {
    const period: FeePeriod = {
      id: `fee_${student.id}_${year}_${month}`,
      studentId: student.id,
      year,
      month,
      feePaisa: student.monthlyFeePaisa,
      paidPaisa: 0,
      duePaisa: student.monthlyFeePaisa,
      status: 'DUE',
      dueDate: `${year}-${String(month).padStart(2, '0')}-${String(
        db.settings.dueDay,
      ).padStart(2, '0')}`,
    }
    created.push(period)
    db.feePeriods.push(period)

    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }

  return created
}
