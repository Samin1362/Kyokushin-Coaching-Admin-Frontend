import { describe, expect, it } from 'vitest'

import {
  formatCount,
  formatPercent,
  formatRatioPercent,
  formatTaka,
  initials,
  takaToPaisa,
  paisaToDecimalString,
} from './format'

describe('paisaToDecimalString', () => {
  it('converts paisa to an exact decimal string', () => {
    expect(paisaToDecimalString(100_000)).toBe('1000.00')
    expect(paisaToDecimalString(1)).toBe('0.01')
    expect(paisaToDecimalString(0)).toBe('0.00')
    expect(paisaToDecimalString(-50)).toBe('-0.50')
  })

  it('does not lose precision on a large ledger total', () => {
    // Beyond what float division survives intact.
    expect(paisaToDecimalString(900_719_925_474_099)).toBe('9007199254740.99')
  })

  it('rejects a non-integer, rather than silently rounding money', () => {
    expect(() => paisaToDecimalString(10.5)).toThrow(TypeError)
  })
})

describe('formatTaka', () => {
  it('omits paisa on whole amounts and groups thousands', () => {
    expect(formatTaka(100_000)).toBe('৳1,000')
    expect(formatTaka(1_125_000)).toBe('৳11,250')
  })

  it('shows paisa when the amount has any', () => {
    expect(formatTaka(100_050)).toBe('৳1,000.50')
  })

  it('can be forced to show paisa, as a receipt does', () => {
    expect(formatTaka(100_000, { showPaisa: true })).toBe('৳1,000.00')
  })

  it('keeps the sign outside the currency mark', () => {
    expect(formatTaka(-100_000)).toBe('-৳1,000')
  })

  it('can render bare, for a column that carries the sign in its header', () => {
    expect(formatTaka(100_000, { bare: true })).toBe('1,000')
  })

  it('renders zero as a real amount, not an empty cell', () => {
    expect(formatTaka(0)).toBe('৳0')
  })
})

describe('formatRatioPercent', () => {
  it('computes a percentage from two integers', () => {
    expect(formatRatioPercent(10, 12)).toBe('83.3%')
    expect(formatRatioPercent(12, 12)).toBe('100%')
  })

  it('treats a month with no classes as 0%, not NaN', () => {
    expect(formatRatioPercent(0, 0)).toBe('0%')
  })
})

describe('formatCount and formatPercent', () => {
  it('groups counts', () => {
    expect(formatCount(1234)).toBe('1,234')
  })

  it('drops a trailing .0', () => {
    expect(formatPercent(83)).toBe('83%')
    expect(formatPercent(83.34)).toBe('83.3%')
  })
})

describe('initials', () => {
  it('takes first and last initials', () => {
    expect(initials('Tanvir Rahman')).toBe('TR')
    expect(initials('Mahmudul Hasan Chowdhury')).toBe('MC')
  })

  it('handles a single name and empty input', () => {
    expect(initials('Nusrat')).toBe('N')
    expect(initials('   ')).toBe('?')
  })
})

describe('takaToPaisa', () => {
  it('parses whole taka', () => {
    expect(takaToPaisa('1200')).toBe(120000)
    expect(takaToPaisa('0')).toBe(0)
  })

  it('parses one and two decimal places', () => {
    expect(takaToPaisa('1200.5')).toBe(120050)
    expect(takaToPaisa('1200.05')).toBe(120005)
    expect(takaToPaisa('0.99')).toBe(99)
  })

  it('survives the value parseFloat gets wrong', () => {
    /*
     * parseFloat('1234.35') * 100 === 123434.99999999999, which floors to
     * 123434 — one paisa short, on every receipt.
     */
    expect(takaToPaisa('1234.35')).toBe(123435)
    expect(takaToPaisa('8.07')).toBe(807)
    expect(takaToPaisa('1.005')).toBeNull()
  })

  it('tolerates thousands separators and surrounding space', () => {
    expect(takaToPaisa(' 1,200.50 ')).toBe(120050)
  })

  it('rejects anything that is not a plain amount', () => {
    for (const bad of ['', '  ', 'abc', '-50', '1.234', '1e3', '৳100', '12.', '.5']) {
      expect(takaToPaisa(bad)).toBeNull()
    }
  })

  it('round-trips with paisaToDecimalString', () => {
    for (const paisa of [0, 1, 99, 100, 120050, 123435, 999999999]) {
      expect(takaToPaisa(paisaToDecimalString(paisa))).toBe(paisa)
    }
  })
})
