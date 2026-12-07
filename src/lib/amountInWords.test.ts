import { describe, expect, it } from 'vitest'

import { amountInWords } from './amountInWords'
import { takaToPaisa } from './format'

/** Shorthand: the words for a taka amount written the way a person types it. */
function words(taka: string): string {
  const paisa = takaToPaisa(taka)
  if (paisa === null) throw new Error(`unparseable: ${taka}`)
  return amountInWords(paisa)
}

describe('amountInWords', () => {
  it('writes the plain cases', () => {
    expect(words('0')).toBe('Taka zero only')
    expect(words('1')).toBe('Taka one only')
    expect(words('12')).toBe('Taka twelve only')
    expect(words('20')).toBe('Taka twenty only')
    expect(words('21')).toBe('Taka twenty-one only')
    expect(words('100')).toBe('Taka one hundred only')
    expect(words('101')).toBe('Taka one hundred one only')
    expect(words('999')).toBe('Taka nine hundred ninety-nine only')
  })

  it('writes the amounts this school actually issues', () => {
    expect(words('1000')).toBe('Taka one thousand only')
    expect(words('1200')).toBe('Taka one thousand two hundred only')
    expect(words('2500')).toBe('Taka two thousand five hundred only')
    expect(words('850')).toBe('Taka eight hundred fifty only')
  })

  it('groups in lakh and crore, not millions', () => {
    expect(words('100000')).toBe('Taka one lakh only')
    expect(words('150000')).toBe('Taka one lakh fifty thousand only')
    expect(words('1000000')).toBe('Taka ten lakh only')
    expect(words('10000000')).toBe('Taka one crore only')
    expect(words('12345678')).toBe(
      'Taka one crore twenty-three lakh forty-five thousand six hundred seventy-eight only',
    )
  })

  it('writes poisha only when there are any', () => {
    expect(words('1200.50')).toBe('Taka one thousand two hundred and fifty poisha only')
    expect(words('0.05')).toBe('Taka zero and five poisha only')
    expect(words('1200.00')).toBe('Taka one thousand two hundred only')
  })

  /*
   * The receipt prints the words beside the figures, and a reader checks one
   * against the other. If they can disagree the line is worse than useless,
   * so this walks a wide range and asserts the digits can be recovered from
   * the words — no amount may spell as another.
   */
  it('never spells two different amounts the same way', () => {
    const seen = new Map<string, number>()
    for (let paisa = 0; paisa <= 250_000; paisa += 137) {
      const text = amountInWords(paisa)
      const clash = seen.get(text)
      expect(clash, `${paisa} and ${clash} both spell "${text}"`).toBeUndefined()
      seen.set(text, paisa)
    }
  })

  it('handles a negative amount, which a refund would produce', () => {
    expect(amountInWords(-120000)).toBe('Minus Taka one thousand two hundred only')
  })
})
