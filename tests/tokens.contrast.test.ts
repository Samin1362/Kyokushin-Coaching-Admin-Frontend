import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * The contrast pass, as a test (plan.md §10).
 *
 * A comment claiming "5.97:1" rots the moment someone nudges a ramp step.
 * This parses the real `tokens.css`, resolves the `var()` chains the way the
 * browser does, and measures every pair the UI actually puts together. A
 * token change that breaks AA fails the suite instead of shipping.
 *
 * Thresholds are WCAG 2.2 AA:
 *   4.5:1  text under 18.66px, or under 24px when not bold
 *   3:1    large text, and anything needed to identify a control (1.4.11)
 *
 * Pairs are listed with the threshold that applies to how they are USED, not
 * the strictest one that exists — `border` is a decorative rule and is
 * deliberately absent, because it carries no information.
 */

/* From the project root: Vitest serves modules over its own dev pipeline, so
 * `import.meta.url` here is not a file URL and cannot be resolved against. */
const css = readFileSync(join(process.cwd(), 'src/styles/tokens.css'), 'utf8')

/* ---------------------------------------------------------------- resolving */

const declared = new Map<string, string>()
for (const match of css.matchAll(/(--color-[a-z0-9-]+):\s*([^;]+);/g)) {
  declared.set(match[1]!, match[2]!.trim())
}

/** Follows `var(--x)` chains to the literal colour, as the cascade would. */
function resolve(name: string, seen = new Set<string>()): string {
  if (seen.has(name)) throw new Error(`Token cycle through ${name}`)
  seen.add(name)

  const value = declared.get(name)
  if (value === undefined) throw new Error(`Token ${name} is not declared`)

  const reference = /^var\((--[a-z0-9-]+)\)$/.exec(value)
  return reference ? resolve(reference[1]!, seen) : value
}

function channels(value: string): [number, number, number] {
  const hex = /^#([0-9a-f]{6})$/i.exec(value)
  if (hex) {
    const int = Number.parseInt(hex[1]!, 16)
    return [(int >> 16) & 0xff, (int >> 8) & 0xff, int & 0xff]
  }

  /* `rgb(30 26 27 / 0.55)` — the overlay. Alpha is ignored: a pair involving
   * a translucent colour is not meaningful without the backdrop, so none is
   * listed below. */
  const fn = /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)/.exec(value)
  if (fn) return [Number(fn[1]), Number(fn[2]), Number(fn[3])]

  throw new Error(`Cannot read colour "${value}"`)
}

/* ------------------------------------------------------------------ maths */

function channelLuminance(value: number): number {
  const srgb = value / 255
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
}

function luminance(token: string): number {
  const [r, g, b] = channels(resolve(token))
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  )
}

/** WCAG 2.x relative-luminance contrast ratio. */
export function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  ) as [number, number]
  return (lighter + 0.05) / (darker + 0.05)
}

/* ------------------------------------------------------------------ pairs */

interface Pair {
  readonly fg: string
  readonly bg: string
  readonly min: number
  readonly why: string
}

const TEXT = 4.5
const NON_TEXT = 3

const PAIRS: readonly Pair[] = [
  /* Body and secondary text on all three content surfaces. */
  { fg: 'foreground', bg: 'surface', min: TEXT, why: 'body text' },
  {
    fg: 'foreground',
    bg: 'surface-muted',
    min: TEXT,
    why: 'body text on a muted panel',
  },
  { fg: 'foreground-muted', bg: 'surface', min: TEXT, why: 'secondary text' },
  {
    fg: 'foreground-muted',
    bg: 'surface-muted',
    min: TEXT,
    why: 'secondary text on a muted panel',
  },

  /* Solid primary buttons, all three states. */
  { fg: 'primary-foreground', bg: 'primary', min: TEXT, why: 'primary button' },
  {
    fg: 'primary-foreground',
    bg: 'primary-hover',
    min: TEXT,
    why: 'primary button hover',
  },
  {
    fg: 'primary-foreground',
    bg: 'primary-active',
    min: TEXT,
    why: 'primary button pressed',
  },
  { fg: 'primary', bg: 'surface', min: TEXT, why: 'link and ghost-button text' },
  { fg: 'primary', bg: 'primary-soft', min: TEXT, why: 'text on a primary tint' },

  /* Solid destructive buttons. Never `danger` itself: see the token comment. */
  {
    fg: 'foreground-inverse',
    bg: 'danger-strong',
    min: TEXT,
    why: 'destructive button',
  },
  {
    fg: 'foreground-inverse',
    bg: 'danger-strong-hover',
    min: TEXT,
    why: 'destructive button hover',
  },

  /* shadcn's one destructive token, used BOTH ways — hence both directions. */
  {
    fg: 'destructive-foreground',
    bg: 'destructive',
    min: TEXT,
    why: 'destructive badge fill',
  },
  {
    fg: 'destructive',
    bg: 'surface',
    min: TEXT,
    why: 'destructive menu-item text',
  },

  /* Every status pill: a tone foreground on its own soft background. */
  { fg: 'success-foreground', bg: 'success-soft', min: TEXT, why: 'PAID pill' },
  { fg: 'warning-foreground', bg: 'warning-soft', min: TEXT, why: 'PARTIAL pill' },
  { fg: 'danger-foreground', bg: 'danger-soft', min: TEXT, why: 'DUE pill' },
  { fg: 'info-foreground', bg: 'info-soft', min: TEXT, why: 'informational pill' },
  { fg: 'accent-foreground', bg: 'accent-soft', min: TEXT, why: 'accent pill' },
  { fg: 'neutral-foreground', bg: 'neutral-soft', min: TEXT, why: 'neutral pill' },

  /* The ink shell. */
  { fg: 'sidebar-foreground', bg: 'sidebar', min: TEXT, why: 'navigation label' },
  { fg: 'sidebar-muted', bg: 'sidebar', min: TEXT, why: 'navigation section heading' },
  {
    fg: 'sidebar-active-foreground',
    bg: 'sidebar-active',
    min: TEXT,
    why: 'active navigation item',
  },
  {
    fg: 'sidebar-foreground',
    bg: 'sidebar-hover',
    min: TEXT,
    why: 'navigation label on hover',
  },

  /* Non-text: control boundaries and the focus indicator (WCAG 1.4.11). */
  { fg: 'input', bg: 'surface', min: NON_TEXT, why: 'field and checkbox edge' },
  {
    fg: 'input',
    bg: 'surface-muted',
    min: NON_TEXT,
    why: 'field edge inside a muted panel',
  },
  { fg: 'ring', bg: 'surface', min: NON_TEXT, why: 'focus ring on content' },
  /* The dark shell re-tints the ring to red-300 — see globals.css §Focus.
   * `ring` itself on `sidebar` is only 2.88:1, which is why it is re-tinted. */
  { fg: 'red-300', bg: 'sidebar', min: NON_TEXT, why: 'focus ring on the ink shell' },
]

/* ------------------------------------------------------------------ tests */

describe('token contrast', () => {
  it.each(PAIRS)('$fg on $bg meets $min:1 — $why', ({ fg, bg, min }: Pair) => {
    expect(contrast(`--color-${fg}`, `--color-${bg}`)).toBeGreaterThanOrEqual(min)
  })

  /*
   * `foreground-subtle` is ink-200 at 2.45:1. It is for disabled controls and
   * decorative glyphs, which WCAG exempts, and the token comment says so. The
   * assertion is inverted on purpose: if someone "fixes" it to pass, it has
   * stopped being the disabled colour and the comment is now a lie.
   */
  it('keeps foreground-subtle below the text floor, as documented', () => {
    expect(contrast('--color-foreground-subtle', '--color-surface')).toBeLessThan(TEXT)
  })

  /*
   * plan.md §6.1: primary and danger are both red here, so hue alone can
   * never carry the difference. This pins the premise — if the two ever
   * collapse to the same hue, the icon/placement/confirmation rules that the
   * design leans on are all that is left, and the review note must be read
   * again rather than silently become wrong.
   */
  it('keeps the destructive ramp off the brand hue', () => {
    const hue = (token: string): number => {
      const [r, g, b] = channels(resolve(token)).map((c) => c / 255) as [
        number,
        number,
        number,
      ]
      const max = Math.max(r, g, b)
      const delta = max - Math.min(r, g, b)
      if (delta === 0) return 0

      const sector =
        max === r
          ? (g - b) / delta
          : max === g
            ? (b - r) / delta + 2
            : (r - g) / delta + 4
      return (sector * 60 + 360) % 360
    }

    const apart = Math.abs(hue('--color-primary') - hue('--color-danger'))
    expect(Math.min(apart, 360 - apart)).toBeGreaterThanOrEqual(20)
  })

  /* Belt dots are markers, not text, and white/yellow cannot meet 3:1 on a
   * white chip at all — which is why `BeltChip` rings every dot instead of
   * relying on the fill. Pinned so a later "simplification" that drops the
   * ring has to delete this test and explain itself. */
  it('records that pale belt markers cannot stand on their own fill', () => {
    expect(contrast('--color-belt-white', '--color-surface')).toBeLessThan(NON_TEXT)
    expect(contrast('--color-belt-yellow', '--color-surface')).toBeLessThan(NON_TEXT)
  })
})
