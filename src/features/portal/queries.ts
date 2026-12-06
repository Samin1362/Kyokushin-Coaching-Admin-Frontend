import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query'

import { portalApi, type ChildDetail, type FeeLedger } from '@/api/portal'
import { queryKeys } from '@/api/queryKeys'
import type { ChildSummary, Payment } from '@/types/domain'

export function useChildren(): UseQueryResult<ChildSummary[]> {
  return useQuery({ queryKey: queryKeys.children, queryFn: portalApi.children })
}

export function useChild(studentId: string): UseQueryResult<ChildDetail> {
  return useQuery({
    queryKey: queryKeys.child(studentId),
    queryFn: () => portalApi.child(studentId),
  })
}

export function useChildFees(studentId: string): UseQueryResult<FeeLedger> {
  return useQuery({
    queryKey: queryKeys.childFees(studentId),
    queryFn: () => portalApi.fees(studentId),
  })
}

export function useChildPayments(
  studentId: string,
): UseQueryResult<{ rows: readonly Payment[] }> {
  return useQuery({
    queryKey: queryKeys.childPayments(studentId),
    queryFn: () => portalApi.payments(studentId),
  })
}

export function useReceipt(receiptId: string) {
  return useQuery({
    queryKey: queryKeys.receipt(receiptId),
    queryFn: () => portalApi.receipt(receiptId),
  })
}

/**
 * Submit a payment claim.
 *
 * Invalidates the children list as well as the child's own caches: the home
 * screen shows "awaiting verification" per child, and leaving it stale means
 * a parent returns from submitting to a card still inviting them to pay.
 */
export function useSubmitPayment(studentId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: portalApi.submitPayment,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.children }),
        queryClient.invalidateQueries({ queryKey: queryKeys.child(studentId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.childFees(studentId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.childPayments(studentId) }),
      ])
    },
  })
}
