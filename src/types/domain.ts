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

export const ROLES = ['SUPER_ADMIN', 'FEE_OFFICER', 'INSTRUCTOR', 'PARENT'] as const
export type Role = (typeof ROLES)[number]

/** Everyone who can sign in. A parent is a user too. */
export interface User {
  readonly id: string
  readonly name: string
  readonly email: string | null
  readonly mobile: string
  readonly role: Role
}

export type StudentStatus = 'ACTIVE' | 'LEAVE' | 'LEFT'

export interface Student {
  readonly id: string
  /** The human identifier, e.g. KKS-0001. Distinct from `id`. */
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

export type FeeStatus = 'PAID' | 'PARTIAL' | 'DUE' | 'UPCOMING' | 'WAIVED'

/**
 * One student, one month.
 *
 * `duePaisa` is `feePaisa - paidPaisa` computed by the server, never stored as
 * a mutable balance and never recomputed in a component.
 */
export interface FeePeriod {
  readonly id: string
  readonly studentId: string
  readonly year: number
  /** 1-12, not the 0-indexed value Date uses. */
  readonly month: number
  readonly feePaisa: number
  readonly paidPaisa: number
  readonly duePaisa: number
  readonly status: FeeStatus
  readonly dueDate: string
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
 * `allocations` splits it across fee periods, oldest first — that is what makes
 * partial payments and carry-forward dues work without special cases
 * (plan.md §11). No card data is ever present: method, reference and status only.
 */
export interface PaymentAllocation {
  readonly feePeriodId: string
  readonly year: number
  readonly month: number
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
  readonly pendingVerifications: number
  readonly byMethod: readonly { method: PaymentMethod; amountPaisa: number }[]
  readonly collectionByMonth: readonly {
    year: number
    month: number
    collectedPaisa: number
  }[]
}

export interface SchoolSettings {
  readonly schoolName: string
  readonly addressLine: string
  readonly contactMobile: string
  readonly defaultMonthlyFeePaisa: number
  /** Day of month the reminder email goes out. */
  readonly reminderDay: number
  /** Day of month a fee becomes overdue. */
  readonly dueDay: number
  readonly remindersEnabled: boolean
}

export interface Paginated<T> {
  readonly rows: readonly T[]
  readonly page: number
  readonly pageSize: number
  readonly total: number
  readonly totalPages: number
}
