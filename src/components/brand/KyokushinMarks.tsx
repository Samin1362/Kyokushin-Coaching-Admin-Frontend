import { cn } from '@/lib/cn'

import { KANJI_PATH, KANJI_VIEWBOX } from './kanji'
import { KANKU_PATH, KANKU_VIEWBOX } from './kanku'

/**
 * The two Kyokushin marks.
 *
 * Both paint in `currentColor`, so one component serves the ink shell, the
 * light dashboard and a greyscale receipt without a second asset. Neither is
 * ever a coloured image: the print stylesheet forces everything inside
 * `.receipt-document` to black, and an `<img>` would ignore it.
 *
 * Decorative by default. Anywhere one of these carries meaning — the receipt
 * header, where it identifies the issuing organisation — pass a `title` and
 * it becomes a labelled image instead of being hidden from screen readers.
 */
interface MarkProps {
  className?: string
  /** Set only when the mark conveys something a label does not already say. */
  title?: string
}

function markAria(title: string | undefined): Record<string, string | boolean> {
  return title === undefined
    ? { 'aria-hidden': true, focusable: false }
    : { role: 'img', 'aria-label': title, focusable: false }
}

/** 極真 — "ultimate truth". Tall and narrow; give it a height, not a width. */
export function KyokushinKanji({ className, title }: MarkProps) {
  return (
    <svg
      viewBox={KANJI_VIEWBOX}
      className={cn('h-10 w-auto shrink-0', className)}
      {...markAria(title)}
    >
      <path d={KANJI_PATH} fill="currentColor" />
    </svg>
  )
}

/** The Kanku. Very nearly square, 1000 × 910. */
export function Kanku({ className, title }: MarkProps) {
  return (
    <svg
      viewBox={KANKU_VIEWBOX}
      className={cn('h-10 w-auto shrink-0', className)}
      {...markAria(title)}
    >
      <path d={KANKU_PATH} fill="currentColor" />
    </svg>
  )
}

/**
 * The pair as they sit on the school's paper receipt: the Kanku above the
 * kanji, centred on a shared axis.
 */
export function KyokushinCrest({ className, title }: MarkProps) {
  return (
    <span
      className={cn('inline-flex flex-col items-center gap-1.5', className)}
      {...(title === undefined
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': title })}
    >
      <Kanku className="h-[0.9em] w-auto text-primary" />
      <KyokushinKanji className="h-[2.4em] w-auto" />
    </span>
  )
}
