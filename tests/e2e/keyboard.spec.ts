import { expect, test, type Page } from '@playwright/test'

import { ACCOUNTS, settleEntrance, signIn } from './helpers'

/**
 * The keyboard pass (plan.md §10): tab order, a focus ring visible on both the
 * light content and the dark shell, and dialogs that trap focus and give it
 * back.
 *
 * None of this is reachable by axe, which reads a static tree and cannot press
 * a key.
 */

/** What the browser actually paints around the focused element. */
async function focusRing(page: Page): Promise<{
  tag: string
  label: string
  width: number
  color: string
}> {
  return page.evaluate(() => {
    const active = document.activeElement
    if (!(active instanceof HTMLElement)) throw new Error('nothing has focus')

    const style = getComputedStyle(active)
    return {
      tag: active.tagName,
      label: (active.getAttribute('aria-label') ?? active.textContent ?? '').trim(),
      width: Number.parseFloat(style.outlineWidth),
      color: style.outlineColor,
    }
  })
}

/**
 * Tabs until `match` holds, and returns how many presses it took.
 *
 * Controls are reached by KEY, never by `.focus()`: Chrome only matches
 * `:focus-visible` when the last interaction was a keyboard one, so a
 * programmatically focused element has no ring to measure and the assertion
 * reads a UA default instead. That cost a cycle to work out.
 */
async function tabUntil(
  page: Page,
  match: (stop: { tag: string; label: string; href: string }) => boolean,
  limit = 25,
): Promise<number> {
  for (let presses = 1; presses <= limit; presses += 1) {
    await page.keyboard.press('Tab')
    const stop = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null
      return {
        tag: active?.tagName ?? '',
        label: (active?.getAttribute('aria-label') ?? active?.textContent ?? '').trim(),
        href: active?.getAttribute('href') ?? '',
      }
    })
    if (match(stop)) return presses
  }
  throw new Error(`Never reached the control within ${limit} tab stops`)
}

test.describe('focus indicator', () => {
  test('every control on the login card shows a ring', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()

    /*
     * Walk the card's real tab order rather than naming controls: a field
     * added without a focus style fails this without being listed.
     *
     * The identifier field is autofocused, so the FIRST Tab already leaves it
     * — it is checked before the loop rather than being silently skipped.
     */
    await expect(page.getByLabel('Mobile number or email')).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')

    const seen: string[] = []
    for (let step = 0; step < 8; step += 1) {
      const ring = await focusRing(page)
      if (ring.tag === 'BODY') break
      seen.push(ring.label)
      expect(ring.width, `no focus ring on "${ring.label}"`).toBeGreaterThanOrEqual(2)
      expect(ring.color, `the ring on "${ring.label}" is still mid-transition`).toBe(
        'rgb(244, 123, 143)',
      )
      await page.keyboard.press('Tab')
    }

    /* Identifier, password, Sign in. The show/hide toggle is deliberately
     * `tabindex="-1"` — it is reachable, but not in the path to signing in. */
    expect(seen.length, `tab stops seen: ${seen.join(', ')}`).toBeGreaterThanOrEqual(3)
  })

  test('the ring is re-tinted on the ink shell, not the brand red', async ({
    page,
  }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await settleEntrance(page)

    await tabUntil(page, (stop) => stop.href === '/students')

    const ring = await focusRing(page)
    expect(ring.width).toBeGreaterThanOrEqual(2)
    /*
     * red-300 (#f47b8f), the lighter tint globals.css applies inside
     * `.sidebar-surface`. The brand red measures 2.88:1 on ink and all but
     * vanishes; asserting the exact colour is what stops someone "tidying up"
     * the override and silently losing the indicator on the shell.
     */
    expect(ring.color).toBe('rgb(244, 123, 143)')
  })
})

test.describe('skip to content', () => {
  test('the first tab stop jumps past the navigation', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/students')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    await page.keyboard.press('Tab')

    const first = await focusRing(page)
    expect(first.label).toBe('Skip to content')
    /* It must be visible once focused, not merely present. */
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeInViewport()

    await page.keyboard.press('Enter')
    const landed = await page.evaluate(() => document.activeElement?.id ?? '')
    expect(landed).toBe('main-content')
  })

  /*
   * A second case checked the parent portal's own skip link. Both shells are
   * one shell now (plan.md §10B.2), so it signed into the same console and
   * re-tested the same `AdminLayout` through a different page — a test whose
   * name claimed coverage it no longer had.
   */
})

test.describe('dialogs', () => {
  test('a confirm dialog traps focus and hands it back', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/payments')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    /* Was the Verify button; that dialog is gone with the queue
     * (plan.md §10B.5). Record payment is the dialog the office lives in. */
    const opener = page.getByRole('button', { name: /record payment/i }).first()
    await opener.focus()
    await opener.press('Enter')

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    /* Focus must already be inside — not still on the button behind it. */
    const inside = await page.evaluate(
      () => document.activeElement?.closest('[role="dialog"]') !== null,
    )
    expect(inside, 'focus should move into the dialog on open').toBe(true)

    /* Tab all the way round; it must never escape to the page behind. */
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press('Tab')
      const trapped = await page.evaluate(
        () => document.activeElement?.closest('[role="dialog"]') !== null,
      )
      expect(trapped, `focus escaped the dialog after ${step + 1} tabs`).toBe(true)
    }

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    /*
     * Back on the button that opened it. These dialogs are driven by component
     * state and have no Radix trigger, so without `useReturnFocus` a keyboard
     * user is returned to the top of the document having lost their place in
     * the list — see the hook's own notes.
     */
    await expect(opener).toBeFocused()
  })
})
