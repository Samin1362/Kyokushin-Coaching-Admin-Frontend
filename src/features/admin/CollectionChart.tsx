import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { monthName } from '@/lib/datetime'
import { formatTaka } from '@/lib/format'

/** Exact-but-short axis labels: 6K, 4.5K, 3K. */
const AXIS_FORMAT = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

export interface CollectionPoint {
  readonly year: number
  readonly month: number
  readonly collectedPaisa: number
}

/**
 * Twelve months of collection.
 *
 * Paisa are converted to taka only at the axis and the tooltip — the data
 * stays integer all the way in, so the chart cannot introduce a rounding the
 * ledger does not have.
 *
 * One series, one colour. A legend for a single bar is furniture.
 */
export function CollectionChart({ points }: { points: readonly CollectionPoint[] }) {
  const data = points.map((point) => ({
    label: monthName(point.month).slice(0, 3),
    month: point.month,
    taka: point.collectedPaisa / 100,
    paisa: point.collectedPaisa,
  }))

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--color-border)"
          />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: 'var(--color-foreground-muted)' }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fontSize: 12, fill: 'var(--color-foreground-muted)' }}
            /*
             * Compact with one decimal, not `Math.round(value / 1000)`: that
             * printed a 4,500 gridline as "5k", so two different gridlines
             * could carry the same label and the axis quietly lied.
             */
            tickFormatter={(value: number) => AXIS_FORMAT.format(value)}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-surface-muted)' }}
            contentStyle={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              fontSize: 13,
            }}
            formatter={(_value, _name, item) => [
              formatTaka((item.payload as { paisa: number }).paisa),
              'Collected',
            ]}
          />
          <Bar
            dataKey="taka"
            fill="var(--color-primary)"
            radius={[4, 4, 0, 0]}
            maxBarSize={48}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
