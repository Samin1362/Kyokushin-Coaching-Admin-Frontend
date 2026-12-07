/** The id `SkipLink` targets. Both shells put it on their `<main>`. */
export const MAIN_CONTENT_ID = 'main-content'

/**
 * "Skip to content" — WCAG 2.4.1 Bypass Blocks, Level A.
 *
 * The admin console puts seven navigation items, a collapse toggle, a nav
 * button and the account menu ahead of the page, and repeats them on every
 * screen. Without this, reaching the first figure on the dashboard by keyboard
 * means eleven tab stops, again after every navigation.
 *
 * Off-screen rather than `sr-only`: a sighted keyboard user needs to SEE it
 * when it takes focus, and `sr-only`'s 1px clip cannot be unclipped by a
 * focus variant alone on every browser. It is the first focusable element in
 * the document, which is the only position that is any use.
 */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="absolute top-2 left-2 z-100 -translate-y-24 rounded-md bg-surface px-4 py-2 text-body-strong text-foreground shadow-lg transition-transform focus-visible:translate-y-0"
    >
      Skip to content
    </a>
  )
}
