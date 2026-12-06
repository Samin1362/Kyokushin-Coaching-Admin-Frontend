import { paisaToDecimalString } from '@/lib/format'

/**
 * Download rows as CSV.
 *
 * Money is written as a decimal STRING via `paisaToDecimalString`, never a
 * number: a spreadsheet that reads `1200.5` as a float is the same bug this
 * app spent Phase 3 avoiding, and an accountant reconciling against the bank
 * will not forgive it.
 *
 * Phase 11 generates Excel server-side. This is the honest client-side half:
 * it exports exactly what is on screen, which is what "export this table"
 * means to the person clicking it.
 */
export interface CsvColumn<TRow> {
  readonly header: string
  readonly value: (row: TRow) => string | number | null | undefined
}

function escapeCell(value: string): string {
  /* A Bangla name with a comma, or an address with a newline, must not shift
   * every later column by one. */
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export function toCsv<TRow>(
  rows: readonly TRow[],
  columns: readonly CsvColumn<TRow>[],
): string {
  const header = columns.map((column) => escapeCell(column.header)).join(',')
  const body = rows.map((row) =>
    columns.map((column) => escapeCell(String(column.value(row) ?? ''))).join(','),
  )
  /* A BOM, so Excel opens Bangla as UTF-8 instead of mojibake. */
  return `\uFEFF${[header, ...body].join('\r\n')}`
}

export function money(paisa: number): string {
  return paisaToDecimalString(paisa)
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
