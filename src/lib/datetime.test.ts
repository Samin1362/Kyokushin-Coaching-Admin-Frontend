import { describe, expect, it } from 'vitest'

import {
  addMonths,
  billingMonthKey,
  compareBillingMonths,
  currentBillingMonth,
  formatBillingMonth,
  formatBillingMonthShort,
  formatDate,
  monthName,
} from './datetime'

describe('billing months', () => {
  it('treats month as 1-12, not the 0-indexed value Date uses', () => {
    expect(monthName(1)).toBe('January')
    expect(monthName(12)).toBe('December')
    expect(formatBillingMonth({ year: 2026, month: 9 })).toBe('September 2026')
    expect(formatBillingMonthShort({ year: 2026, month: 9 })).toBe('Sep 2026')
  })

  it('reads the current month back as 1-12', () => {
    expect(currentBillingMonth(new Date(2026, 0, 15))).toEqual({
      year: 2026,
      month: 1,
    })
    expect(currentBillingMonth(new Date(2026, 11, 31))).toEqual({
      year: 2026,
      month: 12,
    })
  })

  it('produces a sortable key', () => {
    expect(billingMonthKey({ year: 2026, month: 9 })).toBe('2026-09')
    expect(billingMonthKey({ year: 2026, month: 12 })).toBe('2026-12')
  })

  it('orders months across a year boundary', () => {
    const dec = { year: 2025, month: 12 }
    const jan = { year: 2026, month: 1 }
    expect(compareBillingMonths(dec, jan)).toBeLessThan(0)
    expect(compareBillingMonths(jan, dec)).toBeGreaterThan(0)
    expect(compareBillingMonths(jan, jan)).toBe(0)
  })

  it('rolls the year when stepping past December or before January', () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 })
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 })
    expect(addMonths({ year: 2026, month: 6 }, 12)).toEqual({ year: 2027, month: 6 })
    expect(addMonths({ year: 2026, month: 3 }, -14)).toEqual({ year: 2025, month: 1 })
  })

  it('is stable across a round trip of arbitrary length', () => {
    const start = { year: 2024, month: 7 }
    expect(addMonths(addMonths(start, 29), -29)).toEqual(start)
  })
})

describe('formatDate', () => {
  it('falls back rather than rendering "Invalid Date"', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate(undefined)).toBe('—')
    expect(formatDate('not-a-date')).toBe('—')
  })

  it('formats an ISO date', () => {
    expect(formatDate('2026-09-19')).toBe('19 Sep 2026')
  })
})
