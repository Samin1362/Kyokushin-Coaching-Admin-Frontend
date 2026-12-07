import { expect, test } from '@playwright/test'

import { ACCOUNTS, signIn } from './helpers'

/**
 * The one message the school asked for: the receipt, emailed when a payment
 * is recorded (plan.md §10B.8).
 *
 * Printing at the desk stays the hand-over; the email is a copy. What these
 * check is that the desk can SEE which happened.
 */
test.describe('emailing the receipt', () => {
  test('says who it was emailed to', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/students/stu_3')
    await page.getByRole('tab', { name: /fees/i }).click()
    await expect(page.getByText('Outstanding')).toBeVisible()

    const december = page.getByRole('listitem').filter({ hasText: 'December 2026' })
    await december.getByRole('button', { name: /take payment/i }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: /use this amount/i }).click()
    await dialog.getByRole('button', { name: /^record payment$/i }).click()

    await expect(page.getByRole('article')).toBeVisible()
    await expect(page.getByText(/emailed to .+@/i)).toBeVisible()
  })

  test('warns at the desk when the family has no email', async ({ page }) => {
    /*
     * Kafrul's one family has no address on file, on purpose. The person at
     * the desk needs to notice while the parent is still in front of them —
     * so this is an alert, not a quiet line like the case above.
     */
    await signIn(page, ACCOUNTS.kafrul)
    await page.goto('/students/stu_9')
    await page.getByRole('tab', { name: /fees/i }).click()
    await expect(page.getByText('Outstanding')).toBeVisible()

    const december = page.getByRole('listitem').filter({ hasText: 'December 2026' })
    await december.getByRole('button', { name: /take payment/i }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: /use this amount/i }).click()
    await dialog.getByRole('button', { name: /^record payment$/i }).click()

    await expect(page.getByRole('article')).toBeVisible()
    await expect(page.getByText(/no address on file/i)).toBeVisible()
    /* And the payment still went through: the money has changed hands. */
    await expect(page.getByText(/money receipt/i)).toBeVisible()
  })
})
