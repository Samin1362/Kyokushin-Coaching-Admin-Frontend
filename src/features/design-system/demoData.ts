import type { AdminColumn } from '@/components/data'

/**
 * Fixture rows for the gallery's table and card list.
 *
 * Deliberately shaped like a real fee ledger — a paid month, a partial one and
 * two overdue — so the gallery shows the system under the conditions it will
 * actually meet, not under a tidy best case.
 */
export interface DemoFeeRow {
  readonly id: string
  readonly studentCode: string
  readonly studentName: string
  readonly belt: string
  readonly year: number
  readonly month: number
  readonly feePaisa: number
  readonly paidPaisa: number
  readonly duePaisa: number
  readonly status: string
}

export const DEMO_FEE_ROWS: readonly DemoFeeRow[] = [
  {
    id: '1',
    studentCode: 'KKS-0001',
    studentName: 'Tanvir Rahman',
    belt: 'ORANGE',
    year: 2026,
    month: 9,
    feePaisa: 100_000,
    paidPaisa: 100_000,
    duePaisa: 0,
    status: 'PAID',
  },
  {
    id: '2',
    // A Bangla name, because the font stack has to be exercised by the
    // gallery and not discovered in Phase 3.
    studentCode: 'KKS-0002',
    studentName: 'সাদিয়া ইসলাম',
    belt: 'WHITE',
    year: 2026,
    month: 9,
    feePaisa: 100_000,
    paidPaisa: 50_000,
    duePaisa: 50_000,
    status: 'PARTIAL',
  },
  {
    id: '3',
    studentCode: 'KKS-0003',
    studentName: 'Mahmudul Hasan Chowdhury',
    belt: 'GREEN',
    year: 2026,
    month: 9,
    feePaisa: 100_000,
    paidPaisa: 0,
    duePaisa: 100_000,
    status: 'DUE',
  },
  {
    id: '4',
    studentCode: 'KKS-0004',
    studentName: 'Nusrat Jahan',
    belt: 'BROWN',
    year: 2026,
    month: 10,
    feePaisa: 120_000,
    paidPaisa: 0,
    duePaisa: 0,
    status: 'UPCOMING',
  },
]

export const DEMO_COLUMN_IDS = {
  student: 'studentName',
  month: 'month',
  fee: 'feePaisa',
  paid: 'paidPaisa',
  due: 'duePaisa',
  status: 'status',
} as const

export type DemoColumns = readonly AdminColumn<DemoFeeRow>[]
