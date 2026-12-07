/**
 * An amount of money, written out.
 *
 * Every money receipt in Bangladesh carries the sum in words as well as in
 * figures, and for the same reason it has done for centuries: a digit can be
 * altered after the fact and a sentence cannot. The school's paper form has
 * the line, so the printed one does too.
 *
 * Written against the SOUTH ASIAN numbering system — lakh and crore, not
 * million and billion — because that is what the reader of this receipt
 * counts in. `Intl.NumberFormat('en-IN')` groups digits that way but will
 * not spell them, so the spelling is here.
 */

const ONES = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
]

const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
]

/** 0-999. Returns '' for 0, so callers can skip empty groups. */
function underThousand(value: number): string {
  if (value === 0) return ''
  if (value < 20) return ONES[value] as string

  if (value < 100) {
    const tens = TENS[Math.floor(value / 10)] as string
    const ones = ONES[value % 10] as string
    return ones ? `${tens}-${ones}` : tens
  }

  const hundreds = `${ONES[Math.floor(value / 100)] as string} hundred`
  const rest = underThousand(value % 100)
  return rest ? `${hundreds} ${rest}` : hundreds
}

/**
 * The whole-number part, in the lakh/crore groups: crore, lakh, thousand,
 * then the last three digits. 1,23,45,678 reads "one crore twenty-three lakh
 * forty-five thousand six hundred seventy-eight".
 */
function wholeInWords(value: number): string {
  if (value === 0) return 'zero'

  const parts: string[] = []
  const crore = Math.floor(value / 10_000_000)
  const lakh = Math.floor((value % 10_000_000) / 100_000)
  const thousand = Math.floor((value % 100_000) / 1000)
  const rest = value % 1000

  if (crore > 0) parts.push(`${wholeInWords(crore)} crore`)
  if (lakh > 0) parts.push(`${underThousand(lakh)} lakh`)
  if (thousand > 0) parts.push(`${underThousand(thousand)} thousand`)
  if (rest > 0) parts.push(underThousand(rest))

  return parts.join(' ')
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * "Taka one thousand two hundred only" — the receipt line.
 *
 * Takes PAISA, like everything else that handles money here, and never a
 * float: the whole point of the integer discipline is that the words and
 * the figures cannot drift apart.
 *
 * Poisha are written only when there are any. "Taka one thousand only" reads
 * correctly; "Taka one thousand and zero poisha only" reads like a machine.
 */
export function amountInWords(paisa: number): string {
  const negative = paisa < 0
  const absolute = Math.abs(Math.round(paisa))
  const taka = Math.floor(absolute / 100)
  const poisha = absolute % 100

  const takaPart = `Taka ${wholeInWords(taka)}`
  const poishaPart = poisha > 0 ? ` and ${underThousand(poisha)} poisha` : ''
  const words = `${takaPart}${poishaPart} only`

  return capitalise(negative ? `minus ${words}` : words)
}
