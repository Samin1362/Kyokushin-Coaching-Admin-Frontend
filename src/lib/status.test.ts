import { describe, expect, it } from 'vitest'

import {
  BELTS,
  describeBelt,
  isBelt,
  resolveStatus,
  statusLabel,
  TONE_CLASSES,
  TONE_DOT_CLASSES,
} from './status'

describe('resolveStatus', () => {
  it('maps known enum values to a label and tone', () => {
    expect(resolveStatus('feeStatus', 'PAID')).toEqual({
      label: 'Paid',
      tone: 'success',
    })
    expect(resolveStatus('studentStatus', 'LEAVE')).toEqual({
      label: 'On leave',
      tone: 'warning',
    })
  })

  it('never lets a submitted payment read as settled', () => {
    const submitted = resolveStatus('paymentStatus', 'SUBMITTED')
    expect(submitted.tone).not.toBe('success')
    expect(submitted.label).toBe('Awaiting verification')
  })

  it('treats a partial payment as warning, not danger', () => {
    expect(resolveStatus('feeStatus', 'PARTIAL').tone).toBe('warning')
  })

  it('degrades an unknown value to a neutral, humanised badge', () => {
    expect(resolveStatus('feeStatus', 'SOME_NEW_STATE')).toEqual({
      label: 'Some new state',
      tone: 'neutral',
    })
  })

  it('handles null and empty values without throwing', () => {
    expect(resolveStatus('feeStatus', null).label).toBe('—')
    expect(resolveStatus('feeStatus', undefined).label).toBe('—')
    expect(resolveStatus('feeStatus', '').label).toBe('—')
  })

  it('capitalises provider names the way the provider does', () => {
    expect(statusLabel('paymentMethod', 'BKASH')).toBe('bKash')
  })

  it('has a class for every tone it can return', () => {
    /* `role` was a fourth domain; roles no longer exist (plan.md §10B.5). */
    for (const domain of [
      'feeStatus',
      'chargeType',
      'paymentStatus',
      'studentStatus',
    ] as const) {
      for (const value of ['PAID', 'MONTHLY', 'VERIFIED', 'ACTIVE', 'UNKNOWN_X']) {
        const { tone } = resolveStatus(domain, value)
        expect(TONE_CLASSES[tone]).toBeTruthy()
        expect(TONE_DOT_CLASSES[tone]).toBeTruthy()
      }
    }
  })
})

describe('belts', () => {
  it('lists the Kyokushin kyu order', () => {
    expect([...BELTS]).toEqual([
      'WHITE',
      'ORANGE',
      'BLUE',
      'YELLOW',
      'GREEN',
      'BROWN',
      'BLACK',
    ])
  })

  it('orders belts from white to black', () => {
    const orders = BELTS.map((belt) => describeBelt(belt).order)
    expect(orders).toEqual([...orders].sort((a, b) => a - b))
    expect(describeBelt('WHITE').order).toBeLessThan(describeBelt('BLACK').order)
  })

  it('gives every belt a marker colour from the token set', () => {
    for (const belt of BELTS) {
      expect(describeBelt(belt).marker).toMatch(/^var\(--color-belt-/)
    }
  })

  it('degrades an unknown belt without throwing', () => {
    const unknown = describeBelt('PURPLE_STRIPE')
    expect(unknown.label).toBe('Purple stripe')
    expect(unknown.order).toBe(-1)
    expect(describeBelt(null).label).toBe('—')
  })

  it('narrows a string to a Belt', () => {
    expect(isBelt('GREEN')).toBe(true)
    expect(isBelt('PURPLE')).toBe(false)
  })
})
