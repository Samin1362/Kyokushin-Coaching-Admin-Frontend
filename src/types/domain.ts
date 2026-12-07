/**
 * The domain model.
 *
 * These mirror what the backend will return from Phase 6 onward. Keeping them
 * here — rather than inside features — is what lets the mock backend and the
 * real one be swapped without a feature noticing.
 *
 * MONEY IS ALWAYS AN INTEGER NUMBER OF PAISA (plan.md §11). Any field named
 * `*Paisa` is an integer; there are no taka floats anywhere in this app.
 */

/**
 * A branch of the school — Mohakhali, Gulshan, Kafrul.
 *
 * Branches are INDEPENDENT (plan.md §10B.3). There is no account above them
 * and no combined view: one login per branch, and it sees only its own
 * students, money and reports. Three businesses that happen to share a
 * deployment.
 *
 * A branch's identity and its fee settings are one record rather than two.
 * They are edited on the same screen, by the same person, and splitting them
 * would only invite the two to disagree about which school this is.
 */
export interface Branch {
  readonly id: string
  /** "Mohakhali Branch". Printed on the receipt. */
  readonly name: string
  /** The affiliating body, the same for every branch but editable per branch. */
  readonly organisationName: string
  readonly addressLine: string
  readonly contactMobile: string
  /**
   * Prefixes this branch's student codes and receipt numbers — "MHK", "GLS".
   *
   * Per branch, and NOT derived from the name: two branches must never issue
   * the same student code or, worse, the same receipt number. Duplicate
   * receipt numbers on two pieces of paper is an accounting problem, not a
   * cosmetic one (plan.md §10B.4).
   */
  readonly code: string
  readonly defaultMonthlyFeePaisa: number
  /** Day of month a fee becomes overdue. */
  readonly dueDay: number
  readonly createdAt: string
}

/**
 * Everyone who can sign in: one account per branch.
 *
 * There is no `role`. Four roles and twelve permissions existed to answer
 * "may this person do this?", a question with one answer once the parent
 * portal went and each branch got a single login (plan.md §10B.5). A role
 * field that nothing honours is worse than none — it reads as a rule being
 * enforced somewhere.
 */
export interface User {
  readonly id: string
  /**
   * The branch this account belongs to, and the scope of everything it can
   * see. Null only for a parent, who reaches children rather than a branch —
   * and who stops existing in §10B.5.
   */
  readonly branchId: string | null
  readonly name: string
  readonly email: string | null
  readonly mobile: string
}

export type StudentStatus = 'ACTIVE' | 'LEAVE' | 'LEFT'

export interface Student {
  readonly id: string
  /**
   * The branch this student trains at — the column everything else is scoped
   * by. Charges, payments and receipts carry no branch of their own; they
   * reach it through here, so there is one owner of the fact.
   */
  readonly branchId: string
  /** The human identifier, e.g. MHK-0001. Distinct from `id`. */
  readonly code: string
  readonly name: string
  readonly photoUrl: string | null
  readonly dateOfBirth: string
  readonly gender: 'MALE' | 'FEMALE'
  readonly schoolName: string
  readonly schoolClass: string
  readonly admissionDate: string
  readonly karateStartDate: string
  readonly belt: string
  readonly status: StudentStatus
  /** The student's own monthly fee, which may differ from the school default. */
  readonly monthlyFeePaisa: number
}

export interface GuardianDetails {
  readonly name: string
  readonly profession: string | null
  readonly organization: string | null
  readonly mobile: string
  readonly email: string | null
  readonly address: string | null
}

export interface EmergencyContact {
  readonly name: string
  readonly relationship: string
  readonly mobile: string
}

/** A parent account, and the guardian details attached to their children. */
export interface ParentProfile {
  readonly id: string
  readonly userId: string
  readonly father: GuardianDetails | null
  readonly mother: GuardianDetails | null
  readonly emergencyContact: EmergencyContact | null
  readonly studentIds: readonly string[]
}

/**
 * One attempt to email a receipt.
 *
 * The school asked for exactly one message: the receipt, sent when a payment
 * is recorded (plan.md §10B.8). No reminders, no bulk notices, no SMS.
 *
 * `NO_ADDRESS` is a first-class outcome, not an error. Plenty of families
 * have no email on file, and the desk must be told so plainly — a send that
 * silently does nothing is how a school finds out months later that nobody
 * ever received a receipt.
 */
export interface ReceiptEmail {
  readonly id: string
  readonly receiptId: string
  readonly paymentId: string
  /** Null when there was no address to send to. */
  readonly to: string | null
  readonly status: 'SENT' | 'NO_ADDRESS'
  readonly attemptedAt: string
}

export type FeeStatus = 'PAID' | 'PARTIAL' | 'DUE' | 'UPCOMING' | 'WAIVED'

/**
 * What a charge is for.
 *
 * Taken from the school's own paper money receipt, which carries exactly
 * these as tick-boxes under "On Account of". Only `MONTHLY` recurs; the rest
 * are raised by the office when they happen, and `OTHER` carries a written
 * label the way the paper form does ("Seminar").
 */
export const CHARGE_TYPES = [
  'MONTHLY',
  'ADMISSION',
  'REGISTRATION',
  'BELT_TEST',
  'BELT',
  'DRESS',
  'CAMP',
  'OTHER',
] as const

export type ChargeType = (typeof CHARGE_TYPES)[number]

/** The seven that are raised by hand. `MONTHLY` is generated by billing. */
export const ONE_OFF_CHARGE_TYPES = CHARGE_TYPES.filter(
  (type) => type !== 'MONTHLY',
) as readonly Exclude<ChargeType, 'MONTHLY'>[]

/**
 * One thing a student owes.
 *
 * Generalises what used to be a fee *period*. A monthly fee is simply a
 * charge that happens to carry a `(year, month)`; admission, belt tests,
 * dress and camps carry none, because they are not billed by month. That one
 * change is what lets the ledger, oldest-first settlement, carry-forward
 * dues, partial payment and waiving all keep working untouched — the paper
 * receipt's eight categories are new rows, not a new mechanism.
 *
 * `duePaisa` is `feePaisa - paidPaisa` computed by the server, never stored
 * as a mutable balance and never recomputed in a component.
 */
export interface Charge {
  readonly id: string
  readonly studentId: string
  readonly type: ChargeType
  /** Required for `OTHER`, null otherwise. What the paper form writes in. */
  readonly label: string | null
  /** `MONTHLY` only. 1-12, not the 0-indexed value Date uses. */
  readonly year: number | null
  readonly month: number | null
  readonly feePaisa: number
  readonly paidPaisa: number
  readonly duePaisa: number
  readonly status: FeeStatus
  readonly dueDate: string
  /** When the office raised it. Ties the break in oldest-first ordering. */
  readonly raisedAt: string
}

/** What a charge is called in a list: its type, or its own words. */
export function chargeTitle(charge: {
  type: ChargeType
  label: string | null
}): string | null {
  return charge.type === 'OTHER' ? charge.label : null
}

export type PaymentMethod = 'BKASH' | 'NAGAD' | 'BANK' | 'CARD' | 'CASH'

/**
 * What a parent may claim.
 *
 * CASH is excluded on purpose: cash is handed to the office, and only the
 * office can record it. A parent claiming "I paid cash" with no transaction
 * id and no slip is unverifiable by construction.
 */
export type ParentPaymentMethod = Exclude<PaymentMethod, 'CASH'>
export type PaymentStatus = 'SUBMITTED' | 'VERIFIED' | 'REJECTED' | 'REFUNDED'

/**
 * A payment is NOT tied to a month.
 *
 * `allocations` splits it across open CHARGES, oldest first — that is what
 * makes partial payments and carry-forward dues work without special cases
 * (plan.md §11). No card data is ever present: method, reference and status only.
 */
export interface PaymentAllocation {
  readonly chargeId: string
  readonly type: ChargeType
  readonly label: string | null
  /** `MONTHLY` only — the rest of the types are not billed by month. */
  readonly year: number | null
  readonly month: number | null
  readonly amountPaisa: number
}

export interface Payment {
  readonly id: string
  readonly studentId: string
  readonly studentName: string
  readonly studentCode: string
  readonly amountPaisa: number
  readonly method: PaymentMethod
  readonly transactionId: string | null
  readonly slipUrl: string | null
  readonly paidAt: string
  readonly submittedAt: string
  readonly status: PaymentStatus
  readonly rejectionReason: string | null
  readonly verifiedAt: string | null
  /**
   * The member of staff who put this money into the ledger — the paper
   * receipt's "Amount Received by".
   *
   * Set when an officer records a payment at the desk AND when an officer
   * verifies a parent's claim, because in both cases that is the person who
   * accepted it. Null while a claim is still unverified: nobody has yet.
   */
  readonly receivedBy: string | null
  readonly receiptId: string | null
  readonly allocations: readonly PaymentAllocation[]
}

export interface Receipt {
  readonly id: string
  /** e.g. KKS-RCP-2026-0001 */
  readonly number: string
  readonly paymentId: string
  readonly studentId: string
  readonly issuedAt: string
}

/** What a parent sees per child before opening anything. */
export interface ChildSummary {
  readonly student: Student
  readonly outstandingPaisa: number
  readonly currentMonthDuePaisa: number
  readonly hasPendingPayment: boolean
}

export interface DashboardSummary {
  readonly students: { total: number; active: number; onLeave: number; left: number }
  readonly month: { year: number; month: number }
  readonly payablePaisa: number
  readonly collectedPaisa: number
  readonly outstandingPaisa: number
  readonly byMethod: readonly { method: PaymentMethod; amountPaisa: number }[]
  readonly collectionByMonth: readonly {
    year: number
    month: number
    collectedPaisa: number
  }[]
}

/**
 * @deprecated Superseded by `Branch` (plan.md §10B.3).
 *
 * Settings were a singleton when there was one school. They are now per
 * branch, and a branch's identity and its fee defaults are the same record.
 * Kept only until the screens that read it move over.
 */
export interface SchoolSettings {
  readonly schoolName: string
  /**
   * The affiliating body, printed above the school's own name on a receipt —
   * "INTERNATIONAL KARATE ORGANIZATION (I.K.O)" on the school's paper form.
   *
   * Separate from `schoolName` because they are different things: the school
   * issues the receipt, the organisation is what the belt is recognised by.
   */
  readonly organisationName: string
  readonly addressLine: string
  readonly contactMobile: string
  readonly defaultMonthlyFeePaisa: number
  /** Day of month the reminder email goes out. */
  /** Day of month a fee becomes overdue. */
  readonly dueDay: number
}

export interface Paginated<T> {
  readonly rows: readonly T[]
  readonly page: number
  readonly pageSize: number
  readonly total: number
  readonly totalPages: number
}
