import { Download } from 'lucide-react'
import { useState } from 'react'

import { PERMISSIONS } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import {
  BeltChip,
  DetailTabs,
  MoneyAmount,
  MonthLabel,
  PageHeader,
  PaymentMethod,
  StatusBadge,
} from '@/components/display'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatBillingMonth, formatDate } from '@/lib/datetime'
import { formatCount, formatRatioPercent } from '@/lib/format'
import { statusLabel } from '@/lib/status'
import { SEED_YEAR } from '@/mocks/seed'

import { downloadCsv, money, toCsv, type CsvColumn } from './exportCsv'
import {
  useCollectionReport,
  useDuesReport,
  useMethodReport,
  useRollReport,
} from './queries'

function ExportBar({
  disabled,
  count,
  onExport,
}: {
  disabled: boolean
  count: number
  onExport: () => void
}) {
  const { can } = useAuth()
  if (!can(PERMISSIONS.reportsExport)) return null

  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-caption text-foreground-muted">
        {formatCount(count)} {count === 1 ? 'row' : 'rows'}
      </span>
      <Button variant="outline" size="sm" disabled={disabled} onClick={onExport}>
        <Download /> Export CSV
      </Button>
    </div>
  )
}

/** A plain table. No charts — the dashboard owns those. */
function ReportTable<TRow>({
  rows,
  columns,
  rowKey,
  empty,
}: {
  rows: readonly TRow[]
  columns: readonly {
    header: string
    align?: 'right'
    cell: (row: TRow) => React.ReactNode
  }[]
  rowKey: (row: TRow) => string
  empty: string
}) {
  if (rows.length === 0) return <EmptyState title={empty} />

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        {/* Only this container scrolls sideways — never the page. */}
        <div className="scroll-x">
          <table className="w-full text-left">
            <thead className="border-b border-border bg-surface-muted">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.header}
                    scope="col"
                    className={`px-4 py-2.5 text-caption font-medium whitespace-nowrap ${
                      column.align === 'right' ? 'text-right' : ''
                    }`}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={rowKey(row)}>
                  {columns.map((column) => (
                    <td
                      key={column.header}
                      className={`px-4 py-3 whitespace-nowrap ${
                        column.align === 'right' ? 'text-right' : ''
                      }`}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

function CollectionReport({ year }: { year: number }) {
  const query = useCollectionReport(year)
  if (query.isPending) return <LoadingState variant="table" rows={6} />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />

  const rows = query.data.rows
  const csv: CsvColumn<(typeof rows)[number]>[] = [
    { header: 'Month', value: (row) => formatBillingMonth(row) },
    { header: 'Students', value: (row) => row.students },
    { header: 'Payable', value: (row) => money(row.payablePaisa) },
    { header: 'Collected', value: (row) => money(row.collectedPaisa) },
    { header: 'Outstanding', value: (row) => money(row.outstandingPaisa) },
  ]

  return (
    <div className="space-y-4">
      <ExportBar
        disabled={rows.length === 0}
        count={rows.length}
        onExport={() => downloadCsv(`collection-${year}.csv`, toCsv(rows, csv))}
      />
      <ReportTable
        rows={rows}
        rowKey={(row) => `${row.year}-${row.month}`}
        empty="No fees generated for this year"
        columns={[
          {
            header: 'Month',
            cell: (row) => <MonthLabel year={row.year} month={row.month} />,
          },
          {
            header: 'Students',
            align: 'right',
            cell: (row) => formatCount(row.students),
          },
          {
            header: 'Payable',
            align: 'right',
            cell: (row) => <MoneyAmount paisa={row.payablePaisa} />,
          },
          {
            header: 'Collected',
            align: 'right',
            cell: (row) => (
              <MoneyAmount
                paisa={row.collectedPaisa}
                tone={row.collectedPaisa > 0 ? 'paid' : 'muted'}
              />
            ),
          },
          {
            header: 'Outstanding',
            align: 'right',
            cell: (row) => (
              <MoneyAmount
                paisa={row.outstandingPaisa}
                tone={row.outstandingPaisa > 0 ? 'due' : 'muted'}
              />
            ),
          },
          {
            header: 'Collected %',
            align: 'right',
            cell: (row) => formatRatioPercent(row.collectedPaisa, row.payablePaisa),
          },
        ]}
      />
    </div>
  )
}

function DuesReport() {
  const query = useDuesReport()
  if (query.isPending) return <LoadingState variant="table" rows={6} />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />

  const rows = query.data.rows
  const csv: CsvColumn<(typeof rows)[number]>[] = [
    { header: 'Student ID', value: (row) => row.code },
    { header: 'Name', value: (row) => row.name },
    { header: 'Class', value: (row) => row.schoolClass },
    { header: 'Months due', value: (row) => row.monthsDue },
    {
      header: 'Oldest unpaid',
      value: (row) => (row.oldest ? formatBillingMonth(row.oldest) : ''),
    },
    { header: 'Outstanding', value: (row) => money(row.outstandingPaisa) },
  ]

  return (
    <div className="space-y-4">
      <ExportBar
        disabled={rows.length === 0}
        count={rows.length}
        onExport={() => downloadCsv('dues.csv', toCsv(rows, csv))}
      />
      <ReportTable
        rows={rows}
        rowKey={(row) => row.studentId}
        empty="Nobody owes anything"
        columns={[
          {
            header: 'ID',
            cell: (row) => <span className="font-mono text-caption">{row.code}</span>,
          },
          { header: 'Name', cell: (row) => row.name },
          { header: 'Class', cell: (row) => row.schoolClass || '—' },
          {
            header: 'Months due',
            align: 'right',
            cell: (row) => formatCount(row.monthsDue),
          },
          {
            header: 'Oldest unpaid',
            cell: (row) =>
              row.oldest ? (
                <MonthLabel year={row.oldest.year} month={row.oldest.month} />
              ) : (
                '—'
              ),
          },
          {
            header: 'Outstanding',
            align: 'right',
            cell: (row) => <MoneyAmount paisa={row.outstandingPaisa} tone="due" />,
          },
        ]}
      />
    </div>
  )
}

function MethodReport() {
  const query = useMethodReport()
  if (query.isPending) return <LoadingState variant="table" rows={4} />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />

  const rows = [...query.data.rows].sort((a, b) => b.amountPaisa - a.amountPaisa)
  const total = rows.reduce((sum, row) => sum + row.amountPaisa, 0)
  const csv: CsvColumn<(typeof rows)[number]>[] = [
    { header: 'Method', value: (row) => statusLabel('paymentMethod', row.method) },
    { header: 'Payments', value: (row) => row.count },
    { header: 'Amount', value: (row) => money(row.amountPaisa) },
  ]

  return (
    <div className="space-y-4">
      <ExportBar
        disabled={rows.length === 0}
        count={rows.length}
        onExport={() => downloadCsv('by-method.csv', toCsv(rows, csv))}
      />
      <ReportTable
        rows={rows}
        rowKey={(row) => row.method}
        empty="No verified payments yet"
        columns={[
          { header: 'Method', cell: (row) => <PaymentMethod method={row.method} /> },
          { header: 'Payments', align: 'right', cell: (row) => formatCount(row.count) },
          {
            header: 'Amount',
            align: 'right',
            cell: (row) => <MoneyAmount paisa={row.amountPaisa} />,
          },
          {
            header: 'Share',
            align: 'right',
            cell: (row) => formatRatioPercent(row.amountPaisa, total),
          },
        ]}
      />
    </div>
  )
}

function RollReport() {
  const query = useRollReport()
  if (query.isPending) return <LoadingState variant="table" rows={6} />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />

  const rows = query.data.rows
  const csv: CsvColumn<(typeof rows)[number]>[] = [
    { header: 'Student ID', value: (row) => row.code },
    { header: 'Name', value: (row) => row.name },
    { header: 'Belt', value: (row) => row.belt },
    { header: 'Class', value: (row) => row.schoolClass },
    { header: 'Status', value: (row) => statusLabel('studentStatus', row.status) },
    { header: 'Admitted', value: (row) => row.admissionDate },
    { header: 'Monthly fee', value: (row) => money(row.monthlyFeePaisa) },
  ]

  return (
    <div className="space-y-4">
      <ExportBar
        disabled={rows.length === 0}
        count={rows.length}
        onExport={() => downloadCsv('nominal-roll.csv', toCsv(rows, csv))}
      />
      <ReportTable
        rows={rows}
        rowKey={(row) => row.studentId}
        empty="No students"
        columns={[
          {
            header: 'ID',
            cell: (row) => <span className="font-mono text-caption">{row.code}</span>,
          },
          { header: 'Name', cell: (row) => row.name },
          { header: 'Belt', cell: (row) => <BeltChip belt={row.belt} /> },
          { header: 'Class', cell: (row) => row.schoolClass || '—' },
          {
            header: 'Status',
            cell: (row) => <StatusBadge domain="studentStatus" value={row.status} />,
          },
          { header: 'Admitted', cell: (row) => formatDate(row.admissionDate) },
          {
            header: 'Monthly fee',
            align: 'right',
            cell: (row) => <MoneyAmount paisa={row.monthlyFeePaisa} />,
          },
        ]}
      />
    </div>
  )
}

export function ReportsPage() {
  const [year] = useState(SEED_YEAR)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={`Collection, dues and the nominal roll for ${year}.`}
      />

      <DetailTabs
        defaultValue="collection"
        tabs={[
          {
            value: 'collection',
            label: 'Monthly collection',
            content: <CollectionReport year={year} />,
          },
          { value: 'dues', label: 'Due report', content: <DuesReport /> },
          { value: 'method', label: 'By method', content: <MethodReport /> },
          { value: 'roll', label: 'Nominal roll', content: <RollReport /> },
        ]}
      />

      <p className="text-caption text-foreground-muted">
        CSV exports contain exactly the rows shown. Excel and PDF exports are generated
        server-side in Phase 11.
      </p>
    </div>
  )
}
