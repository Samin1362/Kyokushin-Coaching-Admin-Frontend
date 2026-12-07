import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { adminApi, type StudentListParams } from '@/api/admin'
import { queryKeys } from '@/api/queryKeys'

export function useDashboard() {
  return useQuery({ queryKey: queryKeys.dashboard, queryFn: adminApi.dashboard })
}

export function useStudents(params: StudentListParams) {
  return useQuery({
    queryKey: queryKeys.students({ ...params }),
    queryFn: () => adminApi.students(params),
    /* Keeps the previous page on screen while the next one loads, so sorting
     * or paging does not blank the table under the operator. */
    placeholderData: (previous) => previous,
  })
}

/*
 * All three take an id that can legitimately be empty — a dialog mounted
 * before a student is chosen, a route param that has not resolved — so each
 * is disabled until there is one to ask about.
 *
 * Without this the record-payment dialog fired `GET /students//fees` on every
 * visit to the payments queue. The doubled slash matched no MSW handler, so
 * the request escaped the mock worker and hit the real API origin, which is
 * not running: two failed requests per page load, invisible on screen.
 */
export function useStudent(studentId: string) {
  return useQuery({
    queryKey: queryKeys.student(studentId),
    queryFn: () => adminApi.student(studentId),
    enabled: studentId !== '',
  })
}

export function useStudentFees(studentId: string) {
  return useQuery({
    queryKey: queryKeys.studentFees(studentId),
    queryFn: () => adminApi.studentFees(studentId),
    enabled: studentId !== '',
  })
}

export function useStudentPayments(studentId: string) {
  return useQuery({
    queryKey: queryKeys.studentPayments(studentId),
    queryFn: () => adminApi.studentPayments(studentId),
    enabled: studentId !== '',
  })
}

export function usePayments(status?: string) {
  return useQuery({
    queryKey: queryKeys.payments({ status: status ?? 'ALL' }),
    queryFn: () => adminApi.payments(status),
  })
}

export function useSettings() {
  return useQuery({ queryKey: queryKeys.settings, queryFn: adminApi.settings })
}

/*
 * One hook per report rather than one with a `kind` union: a single hook
 * returns four different row shapes, which collapses to `unknown` at the call
 * site and takes the column types with it.
 */
export function useCollectionReport(year: number) {
  return useQuery({
    queryKey: queryKeys.reports('collection', { year }),
    queryFn: () => adminApi.collection(year),
  })
}

export function useDuesReport() {
  return useQuery({
    queryKey: queryKeys.reports('dues', {}),
    queryFn: adminApi.dues,
  })
}

export function useMethodReport() {
  return useQuery({
    queryKey: queryKeys.reports('by-method', {}),
    queryFn: adminApi.byMethod,
  })
}

export function useRollReport() {
  return useQuery({
    queryKey: queryKeys.reports('roll', {}),
    queryFn: adminApi.roll,
  })
}

/**
 * Anything that moves money invalidates everything that counts it.
 *
 * Verifying a payment changes the queue, the student's ledger, their payment
 * history, the dashboard and every report at once. Listing them here rather
 * than at each call site is what stops one of them being forgotten — a stale
 * dashboard after a verification is a number the office will act on.
 */
function useLedgerInvalidation() {
  const queryClient = useQueryClient()
  return async (studentId?: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['payments'] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
      queryClient.invalidateQueries({ queryKey: ['reports'] }),
      queryClient.invalidateQueries({ queryKey: ['students'] }),
      queryClient.invalidateQueries({ queryKey: ['children'] }),
      ...(studentId
        ? [
            queryClient.invalidateQueries({ queryKey: queryKeys.student(studentId) }),
            queryClient.invalidateQueries({
              queryKey: queryKeys.studentFees(studentId),
            }),
          ]
        : []),
    ])
  }
}

export function useVerifyPayment() {
  const invalidate = useLedgerInvalidation()
  return useMutation({
    mutationFn: ({ paymentId }: { paymentId: string; studentId: string }) =>
      adminApi.verifyPayment(paymentId),
    onSuccess: (_data, variables) => invalidate(variables.studentId),
  })
}

export function useRejectPayment() {
  const invalidate = useLedgerInvalidation()
  return useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      adminApi.rejectPayment(paymentId, reason),
    onSuccess: () => invalidate(),
  })
}

export function useRecordPayment() {
  const invalidate = useLedgerInvalidation()
  return useMutation({
    mutationFn: adminApi.recordPayment,
    onSuccess: (_data, variables) => invalidate(variables.studentId),
  })
}

export function useAdjustFee(studentId: string) {
  const invalidate = useLedgerInvalidation()
  return useMutation({
    mutationFn: ({
      chargeId,
      ...change
    }: {
      chargeId: string
      feePaisa?: number
      waive?: boolean
    }) => adminApi.adjustFee(chargeId, change),
    onSuccess: () => invalidate(studentId),
  })
}

/**
 * Raise a one-off charge.
 *
 * Invalidates the same keys an adjustment does: a new charge changes the
 * student's outstanding total, which the ledger, the child header and the
 * dashboard all show.
 */
export function useRaiseCharge(studentId: string) {
  const invalidate = useLedgerInvalidation()
  return useMutation({
    mutationFn: adminApi.raiseCharge,
    onSuccess: () => invalidate(studentId),
  })
}

export function useDeleteCharge(studentId: string) {
  const invalidate = useLedgerInvalidation()
  return useMutation({
    mutationFn: adminApi.deleteCharge,
    onSuccess: () => invalidate(studentId),
  })
}

export function useCreateStudent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: adminApi.createStudent,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['students'] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: ['reports'] }),
      ])
    },
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: adminApi.updateSettings,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings })
    },
  })
}
