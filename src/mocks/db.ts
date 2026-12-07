import type {
  Branch,
  Charge,
  ChargeType,
  ParentProfile,
  PaymentAllocation,
  Payment,
  Receipt,
  SchoolSettings,
  Student,
  User,
  ReceiptEmail,
} from '@/types/domain'

import { clearStoredDb, loadDb, saveDb } from './persist'
import {
  branches as seedBranches,
  charges as seedCharges,
  parents as seedParents,
  payments as seedPayments,
  receipts as seedReceipts,
  settings as seedSettings,
  users as seedUsers,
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

export interface Db {
  /**
   * Accounts live here, not in the frozen seed array.
   *
   * Registration creates a login, and a login that is not in the collection
   * the token is resolved against cannot authenticate — a registered branch
   * would be signed in and then rejected by its own first request.
   */
  users: User[]
  branches: Branch[]
  students: StoredStudent[]
  parents: ParentProfile[]
  charges: Charge[]
  payments: Payment[]
  receipts: Receipt[]
  receiptEmails: ReceiptEmail[]
  settings: SchoolSettings
  /** Monotonic, so ids and receipt numbers do not collide after a reset. */
  sequence: number
}

function freshDb(): Db {
  return {
    users: seedUsers.map((user) => ({ ...user })),
    branches: seedBranches.map((branch) => ({ ...branch })),
    students: seedStudents.map((student) => ({ ...student })),
    parents: seedParents.map((parent) => ({
      ...parent,
      studentIds: [...parent.studentIds],
    })),
    settings: { ...seedSettings },
    charges: seedCharges.map((charge) => ({ ...charge })),
    payments: seedPayments.map((payment) => ({
      ...payment,
      allocations: payment.allocations.map((allocation) => ({ ...allocation })),
    })),
    receipts: seedReceipts.map((receipt) => ({ ...receipt })),
    /* Not seeded: nothing was emailed before the feature existed, and
     * pretending otherwise would put sends in the log that never happened. */
    receiptEmails: [],
    sequence: seedPayments.length + 1,
  }
}

export const db: Db = freshDb()

/**
 * Adopt a stored database, if there is one, and keep saving after changes.
 *
 * Called by the BROWSER entry only. Tests never call it, so a suite can
 * never inherit a previous run's state — see the note in `persist.ts`.
 */
export function enablePersistence(): void {
  const stored = loadDb()
  if (stored) {
    db.users = stored.users
    db.branches = stored.branches
    db.students = stored.students
    db.parents = stored.parents
    db.settings = stored.settings
    db.charges = stored.charges
    db.payments = stored.payments
    db.receipts = stored.receipts
    db.receiptEmails = stored.receiptEmails ?? []
    /*
     * Guard the sequence. Ids are minted from it, so a stored value that is
     * somehow lower than what already exists would mint an id that collides
     * with a live record.
     */
    db.sequence = Math.max(stored.sequence ?? 0, freshDb().sequence)
  }
  persistenceOn = true
}

let persistenceOn = false

/**
 * Mirror the database to storage.
 *
 * Called once after any mutating request rather than from inside each
 * mutator: a handler that writes three collections would otherwise save
 * three times, and one that forgets to call it would silently stop
 * persisting.
 */
export function persistDb(): void {
  if (persistenceOn) saveDb(db)
}

/** Forget the stored database and return to the seeded state. */
export function resetToSeed(): void {
  clearStoredDb()
  resetDb()
  persistDb()
}

/** Restore the seeded state. Called between tests. */
export function resetDb(): void {
  const next = freshDb()
  db.users = next.users
  db.branches = next.branches
  db.students = next.students
  db.parents = next.parents
  db.settings = next.settings
  db.charges = next.charges
  db.payments = next.payments
  db.receipts = next.receipts
  db.receiptEmails = next.receiptEmails
  db.sequence = next.sequence
}

export function nextId(prefix: string): string {
  db.sequence += 1
  return `${prefix}_${db.sequence}`
}

/**
 * The month a charge belongs to, for reporting.
 *
 * Taken from the DUE DATE, not from `(year, month)` — a belt test fee has no
 * month at all, and leaving it out of the collection figures would make the
 * school's own totals disagree with its bank. Attributing money to the period
 * it fell due in is what an accountant expects, and for a monthly fee the due
 * date IS its month, so nothing about the existing chart moves.
 */
export function chargeMonth(charge: Charge): { year: number; month: number } {
  return {
    year: Number(charge.dueDate.slice(0, 4)),
    month: Number(charge.dueDate.slice(5, 7)),
  }
}

export function chargesFor(studentId: string): Charge[] {
  return db.charges.filter((charge) => charge.studentId === studentId)
}

export function outstandingFor(studentId: string): number {
  return chargesFor(studentId).reduce((total, charge) => total + charge.duePaisa, 0)
}

/**
 * Oldest open charge first.
 *
 * By due date, not by month: a one-off charge has no month, so the old
 * `year then month` comparison cannot order it at all. Due date is the one
 * key every charge has, and for a monthly fee it IS the month, so the
 * ordering parents and officers already see is unchanged. `raisedAt` then the
 * id break ties, which keeps the sequence stable between two charges falling
 * due on the same day.
 */
function oldestFirst(a: Charge, b: Charge): number {
  return (
    a.dueDate.localeCompare(b.dueDate) ||
    a.raisedAt.localeCompare(b.raisedAt) ||
    a.id.localeCompare(b.id)
  )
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
 * Spread an amount across unpaid charges, OLDEST FIRST.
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
  /**
   * Settle only these charges, in the order given.
   *
   * This is the paper receipt's "On Account of" boxes: the officer taking
   * cash at the desk is told what it is for, and must be able to say so
   * rather than have it swallowed by the oldest arrears. Left out, the money
   * spreads oldest-first as it always has.
   */
  directedChargeIds?: readonly string[],
): PaymentAllocation[] {
  const open = chargesFor(studentId).filter((charge) => charge.duePaisa > 0)

  const owing =
    directedChargeIds && directedChargeIds.length > 0
      ? directedChargeIds
          .map((id) => open.find((charge) => charge.id === id))
          .filter((charge): charge is Charge => charge !== undefined)
      : open.sort(oldestFirst)

  const allocations: PaymentAllocation[] = []
  let remaining = amountPaisa

  for (const charge of owing) {
    if (remaining <= 0) break
    const applied = Math.min(remaining, charge.duePaisa)
    allocations.push({
      chargeId: charge.id,
      type: charge.type,
      label: charge.label,
      year: charge.year,
      month: charge.month,
      amountPaisa: applied,
    })
    remaining -= applied
  }

  return allocations
}

/* -------------------------------------------------------------------------
 * Writes
 * ---------------------------------------------------------------------- */

function recomputeStatus(feePaisa: number, paidPaisa: number): Charge['status'] {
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
export function applyPayment(
  paymentId: string,
  verifiedAt: string,
  directedChargeIds?: readonly string[],
  /** The officer accepting it, printed on the receipt. */
  receivedBy?: string,
): Payment | null {
  const index = db.payments.findIndex((payment) => payment.id === paymentId)
  const payment = db.payments[index]
  if (!payment || index < 0) return null

  const allocations = planAllocations(
    payment.studentId,
    payment.amountPaisa,
    directedChargeIds,
  )

  for (const allocation of allocations) {
    const chargeIndex = db.charges.findIndex((c) => c.id === allocation.chargeId)
    const charge = db.charges[chargeIndex]
    if (!charge) continue

    const paidPaisa = charge.paidPaisa + allocation.amountPaisa
    db.charges[chargeIndex] = {
      ...charge,
      paidPaisa,
      duePaisa: charge.feePaisa - paidPaisa,
      status: recomputeStatus(charge.feePaisa, paidPaisa),
    }
  }

  const receiptId = nextId('rcp')
  /*
   * Numbered within the branch, with the branch's own prefix. Counting
   * `db.receipts.length` across every branch gives two branches the same
   * receipt number on the same day (plan.md §10B.4).
   */
  const branch = branchOfStudent(payment.studentId)
  const issuedHere = db.receipts.filter(
    (receipt) => branchOfStudent(receipt.studentId)?.id === branch?.id,
  ).length
  const receiptNumber = `${branch?.code ?? 'KKS'}-RCP-${new Date(
    verifiedAt,
  ).getFullYear()}-${String(issuedHere + 1).padStart(4, '0')}`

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
    /* Keep a name already on the payment — an officer who recorded cash at
     * the desk is who received it, not whoever the verification ran as. */
    receivedBy: payment.receivedBy ?? receivedBy ?? null,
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

export function adjustCharge(
  chargeId: string,
  change: { feePaisa?: number; waive?: boolean },
): Charge | null {
  const index = db.charges.findIndex((charge) => charge.id === chargeId)
  const charge = db.charges[index]
  if (!charge || index < 0) return null

  if (change.waive) {
    /*
     * Waiving sets the fee to what was already paid, so the charge owes
     * nothing without pretending money arrived. Zeroing `paidPaisa` instead
     * would erase a real part-payment and the receipt that proves it.
     */
    const next: Charge = {
      ...charge,
      feePaisa: charge.paidPaisa,
      duePaisa: 0,
      status: 'WAIVED',
    }
    db.charges[index] = next
    return next
  }

  const feePaisa = change.feePaisa ?? charge.feePaisa
  const next: Charge = {
    ...charge,
    feePaisa,
    duePaisa: Math.max(0, feePaisa - charge.paidPaisa),
    status: recomputeStatus(feePaisa, charge.paidPaisa),
  }
  db.charges[index] = next
  return next
}

/**
 * Raise a one-off charge against a student — admission, a belt test, a gi,
 * a camp, or anything the office writes in itself.
 *
 * `MONTHLY` is not accepted here: months are generated by billing, and one
 * raised by hand would sit outside the `(student, year, month)` uniqueness
 * the ledger relies on and quietly bill a student twice.
 */
export function raiseCharge(input: {
  studentId: string
  type: Exclude<ChargeType, 'MONTHLY'>
  label: string | null
  feePaisa: number
  dueDate: string
  raisedAt: string
}): Charge {
  const charge: Charge = {
    id: nextId('chg'),
    studentId: input.studentId,
    type: input.type,
    label: input.type === 'OTHER' ? input.label : null,
    year: null,
    month: null,
    feePaisa: input.feePaisa,
    paidPaisa: 0,
    duePaisa: input.feePaisa,
    status: 'DUE',
    dueDate: input.dueDate,
    raisedAt: input.raisedAt,
  }
  db.charges.push(charge)
  return charge
}

/**
 * Remove a charge raised by mistake.
 *
 * Only ever a charge with NOTHING paid against it. Waiving is the tool for
 * forgiving a real debt — it keeps the row, the reason and any receipt —
 * and deleting a charge that money has landed on would orphan a payment
 * allocation and a receipt the parent is holding.
 *
 * Returns false when the charge does not exist or has been paid against, so
 * the handler can tell the two apart from the caller's point of view.
 */
export function deleteCharge(
  chargeId: string,
): 'deleted' | 'not-found' | 'has-payments' {
  const index = db.charges.findIndex((charge) => charge.id === chargeId)
  const charge = db.charges[index]
  if (!charge || index < 0) return 'not-found'
  if (charge.paidPaisa > 0) return 'has-payments'
  db.charges.splice(index, 1)
  return 'deleted'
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
 * The next student code, FOR ONE BRANCH.
 *
 * Counted within the branch and prefixed with the branch's own code, so
 * Gulshan's first student is GLS-0001 and not KKS-0007. Numbering across the
 * whole database — which is what this did — silently hands two children the
 * same identifier the moment a second branch exists (plan.md §10B.4).
 *
 * Still derived from the highest existing number rather than the count, so
 * it cannot collide after a student is removed.
 */
export function nextStudentCode(branchId: string): string {
  const branch = findBranch(branchId)
  const prefix = branch?.code ?? 'KKS'
  const highest = db.students
    .filter((student) => student.branchId === branchId)
    .reduce((max, student) => {
      const digits = Number(student.code.replace(/\D/g, ''))
      return Number.isFinite(digits) && digits > max ? digits : max
    }, 0)
  return `${prefix}-${String(highest + 1).padStart(4, '0')}`
}

/**
 * A short, unique prefix for a new branch's student codes and receipt
 * numbers — "Banani Branch" becomes BAN.
 *
 * It must be unique, because the whole point of a per-branch prefix is that
 * two branches never issue the same receipt number (§10B.4). Derived from
 * the name for legibility, then forced apart with a digit if that collides;
 * a name with no usable letters at all falls back to BR.
 */
export function nextBranchCode(branchName: string): string {
  const letters = branchName.toUpperCase().replace(/[^A-Z]/g, '')
  const base = letters.slice(0, 3) || 'BR'

  const taken = new Set(db.branches.map((branch) => branch.code))
  if (!taken.has(base)) return base

  for (let suffix = 2; suffix < 100; suffix += 1) {
    const candidate = `${base.slice(0, 2)}${suffix}`
    if (!taken.has(candidate)) return candidate
  }
  /* 98 branches sharing two initials is not a case worth more code than
   * this, but returning something non-unique would be a silent data fault,
   * so fall back to something that cannot already exist. */
  return `B${db.branches.length + 1}`
}

/**
 * Email the receipt, and record what happened.
 *
 * Mocked: nothing leaves the browser. Real delivery is Phase 10, which will
 * regenerate the same receipt layout server-side as a PDF. What this gets
 * right NOW is the part the school will rely on — that the desk can see
 * whether the receipt reached anybody.
 *
 * Returns the log entry so the caller need not search for it.
 */
export function emailReceipt(receiptId: string): ReceiptEmail | null {
  const receipt = db.receipts.find((row) => row.id === receiptId)
  if (!receipt) return null

  const parent = parentForStudent(receipt.studentId)
  /*
   * The father's address, then the mother's. Same precedence as the receipt's
   * own "Received from", so the person named on the paper is the person it
   * was sent to.
   */
  const to = parent?.father?.email ?? parent?.mother?.email ?? null

  const entry: ReceiptEmail = {
    id: nextId('eml'),
    receiptId,
    paymentId: receipt.paymentId,
    to,
    /* No address is an OUTCOME, not a failure to retry. */
    status: to ? 'SENT' : 'NO_ADDRESS',
    attemptedAt: new Date().toISOString(),
  }
  db.receiptEmails.unshift(entry)
  return entry
}

/** What was sent for this receipt, if anything was attempted. */
export function receiptEmailFor(receiptId: string): ReceiptEmail | undefined {
  return db.receiptEmails.find((row) => row.receiptId === receiptId)
}

export function findBranch(branchId: string): Branch | undefined {
  return db.branches.find((branch) => branch.id === branchId)
}

/**
 * The branch a student trains at.
 *
 * Charges, payments and receipts have no branch of their own — they reach it
 * through their student, so there is exactly one place the fact lives.
 */
export function branchOfStudent(studentId: string): Branch | undefined {
  const student = findStudent(studentId)
  return student ? findBranch(student.branchId) : undefined
}

/** Every student at one branch. The scope of almost every admin query. */
export function studentsOfBranch(branchId: string): StoredStudent[] {
  return db.students.filter((student) => student.branchId === branchId)
}

/**
 * Generate the monthly charges a newly admitted student owes.
 *
 * From the admission month to the current one, inclusive — a student admitted
 * in October is not billed for January.
 */
export function generateMonthlyCharges(
  student: StoredStudent,
  upTo: { year: number; month: number },
): Charge[] {
  const admission = new Date(student.admissionDate)
  const startYear = admission.getFullYear()
  const startMonth = admission.getMonth() + 1

  const created: Charge[] = []
  let year = startYear
  let month = startMonth

  while (year < upTo.year || (year === upTo.year && month <= upTo.month)) {
    const dueDate = `${year}-${String(month).padStart(2, '0')}-${String(
      db.settings.dueDay,
    ).padStart(2, '0')}`
    const charge: Charge = {
      id: `fee_${student.id}_${year}_${month}`,
      studentId: student.id,
      type: 'MONTHLY',
      label: null,
      year,
      month,
      feePaisa: student.monthlyFeePaisa,
      paidPaisa: 0,
      duePaisa: student.monthlyFeePaisa,
      status: 'DUE',
      dueDate,
      raisedAt: `${year}-${String(month).padStart(2, '0')}-01T00:00:00.000Z`,
    }
    created.push(charge)
    db.charges.push(charge)

    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }

  return created
}
