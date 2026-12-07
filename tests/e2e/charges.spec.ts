import { expect, test } from '@playwright/test'

import { ACCOUNTS, axeViolations, describeViolations, signIn } from './helpers'

/**
 * Charges that are not months, in a real browser.
 *
 * The unit suite proves the arithmetic and the endpoints. This proves the
 * two controls that drive them actually work when a person uses them — the
 * Radix Select and Checkbox inside a Dialog, which jsdom cannot exercise
 * faithfully and which is exactly where a keyboard or screen-reader fault
 * would hide.
 */
test.describe('raising a charge', () => {
  test('an officer adds a belt test fee and sees it on the ledger', async ({
    page,
  }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/students/stu_4')
    await page.getByRole('tab', { name: /fees/i }).click()

    await expect(page.getByText('Up to date')).toBeVisible()

    await page.getByRole('button', { name: /add a charge/i }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    await dialog.getByRole('combobox').click()
    await page.getByRole('option', { name: 'Belt test fee' }).click()
    await dialog.getByLabel('Amount').fill('800')
    await dialog.getByRole('button', { name: /add charge/i }).click()

    await expect(dialog).toBeHidden()

    /* The ledger names it, and the outstanding figure has moved. */
    await expect(page.getByText('Belt test fee')).toBeVisible()
    await expect(page.getByText('Up to date')).toBeHidden()
    await expect(page.getByText('৳800').first()).toBeVisible()
  })

  test('is driveable by keyboard alone, and announces its own errors', async ({
    page,
  }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/students/stu_4')
    await page.getByRole('tab', { name: /fees/i }).click()
    await page.getByRole('button', { name: /add a charge/i }).click()

    const dialog = page.getByRole('dialog')
    const combobox = dialog.getByRole('combobox')
    await combobox.focus()

    /* Open the listbox and choose with the keyboard only. */
    await page.keyboard.press('Enter')
    await expect(page.getByRole('option', { name: 'Admission' })).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(combobox).not.toHaveText('Choose one')

    /* Submitting with no amount must say so rather than failing silently. */
    await dialog.getByRole('button', { name: /add charge/i }).click()
    await expect(dialog.getByText(/enter an amount/i)).toBeVisible()
  })

  test('the dialog has no accessibility violations', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/students/stu_4')
    await page.getByRole('tab', { name: /fees/i }).click()
    await page.getByRole('button', { name: /add a charge/i }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('combobox').click()
    await page.getByRole('option', { name: 'Other' }).click()
    await expect(dialog.getByLabel(/what is it for/i)).toBeVisible()

    const violations = await axeViolations(page)
    expect(describeViolations(violations)).toBe('')
  })
})

test.describe('directing a payment', () => {
  test('ticking a charge settles that one, not the oldest', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/payments')
    await page.getByRole('button', { name: /record payment/i }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('combobox').first().click()
    await page.getByRole('option', { name: /Mahmudul/i }).click()

    /* Three open months, so the tick-boxes are worth showing. */
    const group = dialog.getByRole('group', { name: /on account of/i })
    await expect(group).toBeVisible()
    await expect(group.getByRole('checkbox')).toHaveCount(3)

    /* Tick DECEMBER — the newest — and let the dialog fill the amount. */
    await group.getByRole('checkbox').nth(2).check()
    await dialog.getByRole('button', { name: /use this amount/i }).click()
    await dialog.getByRole('button', { name: /^record payment$/i }).click()

    await expect(dialog).toBeHidden()

    /*
     * Now go and look at the ledger — by CLICKING, never `page.goto`.
     *
     * The mock backend lives in page memory and is reseeded by every full
     * page load, so navigating by URL would throw away the payment this
     * test just made and then assert against the pristine seed. The first
     * version of this test did exactly that and passed with the feature
     * deleted.
     */
    await page.getByRole('link', { name: 'Students', exact: true }).click()
    await page.getByRole('row', { name: /Mahmudul/i }).click()
    await page.getByRole('tab', { name: /fees/i }).click()
    await expect(page.getByText('Outstanding')).toBeVisible()

    /*
     * December is settled and October, the oldest, is still owed.
     *
     * `useInnerText` is load-bearing too. A ledger row carries its column
     * labels — "Fee", "Paid", "Due" — as `hidden` elements that appear only
     * in the stacked layout below `sm`. They are absent from innerText but
     * PRESENT in textContent, which is what `toContainText` reads by
     * default, so the plain form matches the word "Paid" on every row
     * whatever its status and asserts nothing at all.
     *
     * The regexes are case-insensitive because the badge is uppercased in
     * CSS and innerText returns the transformed text, "PAID" not "Paid".
     */
    const december = page.getByRole('listitem').filter({ hasText: 'December 2026' })
    await expect(december).toContainText(/paid/i, { useInnerText: true })
    const october = page.getByRole('listitem').filter({ hasText: 'October 2026' })
    await expect(october).toContainText(/due/i, { useInnerText: true })
  })

  test('refuses more than the ticked charges come to', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/payments')
    await page.getByRole('button', { name: /record payment/i }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('combobox').first().click()
    await page.getByRole('option', { name: /Mahmudul/i }).click()

    const group = dialog.getByRole('group', { name: /on account of/i })
    await group.getByRole('checkbox').first().check()

    /* One month ticked (৳1,200), ৳3,600 entered. Spilling the difference
     * onto months the officer did not pick would make the receipt disagree
     * with what the parent was told they were paying for. */
    await dialog.getByLabel('Amount').fill('3600')
    await dialog.getByRole('button', { name: /^record payment$/i }).click()

    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(/more than the charges you ticked/i)).toBeVisible()
  })
})
