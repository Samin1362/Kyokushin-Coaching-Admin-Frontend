import { useQuery } from '@tanstack/react-query'

import { api } from '@/api/client'
import type {
  Payment,
  Receipt,
  ReceiptEmail,
  SchoolSettings,
  Student,
} from '@/types/domain'

/**
 * The receipt document's data.
 *
 * `school` is the BRANCH that issued it, projected onto the settings shape
 * (plan.md §10B.3) — taken from the student, not from whoever is reading, so
 * a receipt's letterhead cannot change by reader.
 */
export interface ReceiptDetail {
  readonly receipt: Receipt
  readonly payment: Payment
  readonly student: Student
  readonly school: SchoolSettings
  /** The parent named on the paper: father, mother, or the student. */
  readonly receivedFrom: string
  /**
   * What happened when the receipt was emailed, or null if nothing was
   * attempted — which is the case for receipts issued before the feature
   * existed, and reads differently from a send that failed.
   */
  readonly email: ReceiptEmail | null
}

export function useReceipt(receiptId: string | undefined) {
  return useQuery({
    queryKey: ['receipt', receiptId],
    queryFn: () => api.get<ReceiptDetail>(`/receipts/${receiptId!}`),
    enabled: Boolean(receiptId),
  })
}
