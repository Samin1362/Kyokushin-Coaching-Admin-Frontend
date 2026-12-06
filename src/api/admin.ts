import { api } from '@/api/client'
import type {
  DashboardSummary,
  FeePeriod,
  Paginated,
  ParentProfile,
  Payment,
  PaymentMethod,
  SchoolSettings,
  Student,
  StudentStatus,
} from '@/types/domain'

/** Every admin-console request, in one place. */

export interface StudentListParams {
  readonly search?: string
  readonly status?: StudentStatus | ''
  readonly sort?: string
  readonly direction?: 'asc' | 'desc'
  readonly page: number
  readonly pageSize: number
}

export interface StudentDetail {
  readonly student: Student
  readonly parent: ParentProfile | null
}

export interface FeeLedger {
  readonly rows: readonly FeePeriod[]
  readonly outstandingPaisa: number
}

export interface NewStudentInput {
  readonly name: string
  readonly dateOfBirth: string
  readonly gender: 'MALE' | 'FEMALE'
  readonly schoolName: string
  readonly schoolClass: string
  readonly admissionDate: string
  readonly karateStartDate: string
  readonly belt: string
  readonly monthlyFeePaisa: number
  readonly parentMobile: string
}

export interface RecordPaymentInput {
  readonly studentId: string
  readonly amountPaisa: number
  readonly method: PaymentMethod
  readonly transactionId: string | null
  readonly paidAt: string
}

/* Reports -------------------------------------------------------------- */

export interface CollectionRow {
  readonly year: number
  readonly month: number
  readonly payablePaisa: number
  readonly collectedPaisa: number
  readonly outstandingPaisa: number
  readonly students: number
}

export interface DueRow {
  readonly studentId: string
  readonly code: string
  readonly name: string
  readonly schoolClass: string
  readonly monthsDue: number
  readonly oldest: FeePeriod | null
  readonly outstandingPaisa: number
}

export interface MethodRow {
  readonly method: PaymentMethod
  readonly count: number
  readonly amountPaisa: number
}

export interface RollRow {
  readonly studentId: string
  readonly code: string
  readonly name: string
  readonly belt: string
  readonly schoolClass: string
  readonly status: StudentStatus
  readonly admissionDate: string
  readonly monthlyFeePaisa: number
}

export const adminApi = {
  dashboard: () => api.get<DashboardSummary>('/dashboard'),

  students: (params: StudentListParams) =>
    api.get<Paginated<Student>>('/students', { params: { ...params } }),
  student: (studentId: string) => api.get<StudentDetail>(`/students/${studentId}`),
  studentFees: (studentId: string) => api.get<FeeLedger>(`/students/${studentId}/fees`),
  studentPayments: (studentId: string) =>
    api.get<{ rows: readonly Payment[] }>(`/children/${studentId}/payments`),
  createStudent: (input: NewStudentInput) => api.post<Student>('/students', input),
  updateStudent: (studentId: string, input: Partial<NewStudentInput>) =>
    api.patch<Student>(`/students/${studentId}`, input),

  payments: (status?: string) =>
    api.get<Paginated<Payment>>('/payments', { params: { status } }),
  verifyPayment: (paymentId: string) =>
    api.post<Payment>(`/payments/${paymentId}/verify`),
  rejectPayment: (paymentId: string, reason: string) =>
    api.post<Payment>(`/payments/${paymentId}/reject`, { reason }),
  recordPayment: (input: RecordPaymentInput) =>
    api.post<Payment>('/payments/record', input),

  adjustFee: (feePeriodId: string, change: { feePaisa?: number; waive?: boolean }) =>
    api.patch<FeePeriod>(`/fee-periods/${feePeriodId}`, change),

  collection: (year: number) =>
    api.get<{ rows: readonly CollectionRow[] }>('/reports/collection', {
      params: { year },
    }),
  dues: () => api.get<{ rows: readonly DueRow[] }>('/reports/dues'),
  byMethod: () => api.get<{ rows: readonly MethodRow[] }>('/reports/by-method'),
  roll: () => api.get<{ rows: readonly RollRow[] }>('/reports/roll'),

  settings: () => api.get<SchoolSettings>('/settings'),
  updateSettings: (input: Partial<SchoolSettings>) =>
    api.patch<SchoolSettings>('/settings', input),
}
