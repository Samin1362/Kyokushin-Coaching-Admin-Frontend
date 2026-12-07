import { expect, test } from '@playwright/test'

import { ACCOUNTS, signIn } from './helpers'

/**
 * The whole path, as the school actually runs it.
 *
 * Money changes hands at the desk, the office records it against the charge
 * it is looking at, and the receipt is on screen to print and hand over
 * while the parent is still standing there.
 *
 * This file was `admin-verification.spec.ts`. The two tests it opened with —
 * an officer verifying a parent's claim, and a rejection needing a reason —
 * are gone with the verification queue (plan.md §10B.5): no parent can
 * submit a payment, so the office creates it and it is true the moment it
 * exists. There is nothing to check it against and nobody separate to do the
 * checking.
 */
test.describe('the full money path', () => {
  test('the office takes money and the receipt is there to hand over', async ({
    page,
  }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/students/stu_3')
    await page.getByRole('tab', { name: /fees/i }).click()
    await expect(page.getByText('Outstanding')).toBeVisible()

    /* Take the money from the charge the office is looking at. */
    const december = page.getByRole('listitem').filter({ hasText: 'December 2026' })
    await december.getByRole('button', { name: /take payment/i }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: /use this amount/i }).click()
    await dialog.getByLabel('Reference').fill('FULLPATH42')
    await dialog.getByRole('button', { name: /^record payment$/i }).click()

    /* The receipt, immediately — there is a parent at the desk waiting. */
    const receipt = page.getByRole('article')
    await expect(receipt).toBeVisible()
    expect(new URL(page.url()).pathname).toMatch(/^\/receipt\//)

    await expect(receipt).toContainText('Mahmudul Hasan Chowdhury')
    await expect(receipt).toContainText('FULLPATH42')
    await expect(receipt).toContainText('December 2026')
    await expect(receipt).toContainText('৳1,200')

    /* The sum in words, and who took it. */
    await expect(receipt).toContainText('Taka one thousand two hundred only')
    await expect(receipt).toContainText('Shihan Karim')

    /* The branch's own letterhead, not a school-wide one. */
    await expect(receipt).toContainText('Mohakhali Branch')
  })

  test('the payment is on the student’s record and the payments list', async ({
    page,
  }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/students/stu_3')
    await page.getByRole('tab', { name: /fees/i }).click()

    const december = page.getByRole('listitem').filter({ hasText: 'December 2026' })
    await december.getByRole('button', { name: /take payment/i }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: /use this amount/i }).click()
    await dialog.getByLabel('Reference').fill('ONRECORD7')
    await dialog.getByRole('button', { name: /^record payment$/i }).click()
    await expect(page.getByRole('article')).toBeVisible()

    /*
     * Navigate by CLICKING, never `page.goto`. A full page load rehydrates
     * the mock backend from storage, and before persistence existed it
     * reseeded outright — either way a test that navigates by URL can throw
     * away the payment it just took and still pass.
     */
    await page.getByRole('link', { name: 'Students' }).first().click()
    await page.getByText('Mahmudul Hasan Chowdhury').first().click()
    await page.getByRole('tab', { name: /payments/i }).click()
    await expect(page.getByText('ONRECORD7')).toBeVisible()
  })
})
