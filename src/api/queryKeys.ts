/**
 * Every TanStack Query key in the application.
 *
 * Centralised so an invalidation after a mutation cannot miss a cache that a
 * feature defined privately — verifying a payment has to refresh the queue,
 * the student's ledger and the dashboard at once.
 */
export const queryKeys = {
  me: ['me'] as const,

  children: ['children'] as const,
  child: (studentId: string) => ['children', studentId] as const,
  childFees: (studentId: string) => ['children', studentId, 'fees'] as const,
  childPayments: (studentId: string) => ['children', studentId, 'payments'] as const,

  students: (params: Record<string, unknown>) => ['students', params] as const,
  student: (studentId: string) => ['students', studentId] as const,
  studentFees: (studentId: string) => ['students', studentId, 'fees'] as const,
  studentPayments: (studentId: string) => ['students', studentId, 'payments'] as const,

  payments: (params: Record<string, unknown>) => ['payments', params] as const,
  payment: (paymentId: string) => ['payments', paymentId] as const,
  receipt: (receiptId: string) => ['receipts', receiptId] as const,

  dashboard: ['dashboard'] as const,
  reports: (kind: string, params: Record<string, unknown>) =>
    ['reports', kind, params] as const,
  settings: ['settings'] as const,
} as const
