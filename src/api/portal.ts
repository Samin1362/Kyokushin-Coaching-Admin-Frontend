import { api } from '@/api/client'
import type {
  ChildSummary,
  FeePeriod,
  ParentProfile,
  Payment,
  PaymentMethod,
  Receipt,
  SchoolSettings,
  Student,
} from '@/types/domain'

/**
 * Every parent-portal request, in one place.
 *
 * Features call these, never `api` directly — so the response shapes live
 * next to each other and the swap to the real backend in Phase 12 touches
 * one file.
 */

export interface ChildDetail {
  readonly student: Student
  readonly parent: ParentProfile | null
}

export interface FeeLedger {
  readonly rows: readonly FeePeriod[]
  readonly outstandingPaisa: number
  /** The claim awaiting verification, if there is one. */
  readonly pendingPayment: Payment | null
}

export interface ReceiptDetail {
  readonly receipt: Receipt
  readonly payment: Payment
  readonly student: Student
  readonly school: SchoolSettings
}

export interface SubmitPaymentInput {
  readonly studentId: string
  readonly amountPaisa: number
  readonly method: PaymentMethod
  readonly transactionId: string | null
  readonly paidAt: string
  readonly slipName: string | null
}

export const portalApi = {
  children: () => api.get<ChildSummary[]>('/children'),
  child: (studentId: string) => api.get<ChildDetail>(`/children/${studentId}`),
  fees: (studentId: string) => api.get<FeeLedger>(`/children/${studentId}/fees`),
  payments: (studentId: string) =>
    api.get<{ rows: readonly Payment[] }>(`/children/${studentId}/payments`),
  receipt: (receiptId: string) => api.get<ReceiptDetail>(`/receipts/${receiptId}`),
  submitPayment: (input: SubmitPaymentInput) => api.post<Payment>('/payments', input),
}
