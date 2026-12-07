import { expect, test } from '@playwright/test'

import { axeViolations, describeViolations, settleEntrance, signIn } from './helpers'
import { ADMIN_PAGES, LOGIN_PAGE, RECEIPT_PAGE } from './pages'

/**
 * axe-core over every page (plan.md §10B.2).
 *
 * This does not replace the keyboard pass or the contrast test: axe cannot see
 * tab order, focus restoration, or a token pair it never renders together. It
 * catches the mechanical things a human reviewer reliably misses — an input
 * with no accessible name, a heading level skipped, a landmark nested wrong, a
 * control whose only label is an icon.
 */

test.describe('accessibility', () => {
  test('login has no serious violations', async ({ page }) => {
    await page.goto(LOGIN_PAGE.path)
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()

    const violations = await axeViolations(page)
    expect(
      violations.map((v) => v.id),
      describeViolations(violations),
    ).toEqual([])
  })

  test('register has no serious violations', async ({ page }) => {
    /* A public screen, and the longest form in the app — nine fields, two of
     * them passwords. Worth sweeping for the same reason login is. */
    await page.goto('/register')
    await expect(page.getByRole('button', { name: 'Create branch' })).toBeVisible()

    const violations = await axeViolations(page)
    expect(
      violations.map((v) => v.id),
      describeViolations(violations),
    ).toEqual([])
  })

  test('the receipt has no serious violations', async ({ page }) => {
    /* Kept from the portal sweep: the receipt is the one document handed to a
     * family, and it is read on a phone as often as printed. */
    await signIn(page, RECEIPT_PAGE.account)
    await page.goto(RECEIPT_PAGE.path)
    await expect(
      page.getByRole('heading', { level: 1, name: RECEIPT_PAGE.heading }),
    ).toBeVisible()
    await settleEntrance(page)

    const violations = await axeViolations(page)
    expect(
      violations.map((v) => v.id),
      describeViolations(violations),
    ).toEqual([])
  })

  test('the admin screens have no serious violations', async ({ page }) => {
    await signIn(page, ADMIN_PAGES[0]!.account)

    for (const subject of ADMIN_PAGES) {
      await test.step(subject.name, async () => {
        await page.goto(subject.path)
        await expect(
          page.getByRole('heading', { level: 1, name: subject.heading }),
        ).toBeVisible()
        await settleEntrance(page)

        const violations = await axeViolations(page)
        expect(
          violations.map((v) => v.id),
          `${subject.name}\n${describeViolations(violations)}`,
        ).toEqual([])
      })
    }
  })

  /*
   * Dialogs are scanned open. A closed dialog is not in the DOM, so the page
   * scans above say nothing about the screens where the money actually moves
   * — verify, reject and record a payment.
   */
  test('the record-payment dialog has no serious violations', async ({ page }) => {
    /*
     * Was the VERIFY dialog, which no longer exists (plan.md §10B.5). The
     * dialog that matters now is the one the office actually uses: Record
     * payment, which is how every taka enters the ledger.
     */
    await signIn(page, ADMIN_PAGES[0]!.account)
    await page.goto('/payments')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await settleEntrance(page)

    await page.getByRole('button', { name: /record payment/i }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    /*
     * Wait for the open animation to finish before measuring.
     *
     * axe computes contrast from rendered colour, and a dialog caught
     * mid-fade is still partly transparent over the page behind it — which
     * reports contrast failures that do not exist once it has settled.
     */
    await expect(
      dialog.getByRole('button', { name: /^record payment$/i }),
    ).toBeEnabled()
    await page.waitForFunction(() => {
      const node = document.querySelector('[role="dialog"]')
      return node !== null && getComputedStyle(node).opacity === '1'
    })

    const violations = await axeViolations(page)
    expect(
      violations.map((v) => v.id),
      describeViolations(violations),
    ).toEqual([])
  })
})
