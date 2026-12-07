import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { ACCOUNTS, settleEntrance, signIn } from './helpers'

/**
 * The receipt, on screen and on paper (plan.md §10).
 *
 * The receipt is the one artefact a parent keeps, and the only screen in the
 * product whose real output is a sheet of paper. Nothing else in the suite
 * looks at print media, so without this the print stylesheet is unverified —
 * and it is already carrying a scar: an earlier version hid `header, nav,
 * button` wholesale and printed a receipt that identified neither the school
 * nor itself.
 */
test.describe('receipt', () => {
  test('carries every field the school and the parent need', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/receipt/rcp_1')

    const receipt = page.getByRole('article')
    await expect(receipt).toBeVisible()

    /* plan.md §10's list and §10A.3's, field by field. */
    await expect(receipt).toContainText('Mohakhali Branch')
    await expect(receipt).toContainText('International Karate Organization (I.K.O)')
    await expect(receipt).toContainText(/KKS-RCP-\d{4}-\d{4}/) /* receipt number */
    await expect(receipt).toContainText('Tanvir Rahman')
    await expect(receipt).toContainText('KKS-0001')
    await expect(
      receipt.getByRole('columnheader', { name: 'On account of' }),
    ).toBeVisible()
    await expect(receipt.getByText('Total paid')).toBeVisible()
    await expect(receipt.getByText('Method')).toBeVisible()
    await expect(receipt).toContainText('৳')

    /*
     * The four fields the school's paper form has and the first version of
     * this screen did not.
     */
    await expect(receipt.getByText('Received from')).toBeVisible()
    await expect(receipt).toContainText('Md Rahman') /* the guardian, not the child */
    await expect(receipt.getByText('Amount received by')).toBeVisible()
    await expect(receipt).toContainText('Rumana Akter')

    /* The sum in words, beside the figures: a digit can be altered after the
     * fact and a sentence cannot. */
    await expect(receipt).toContainText('Taka one thousand only')

    /*
     * The organisation's own marks, as vector paths rather than the source
     * JPEGs — which are a solid black plate with no alpha and would print as
     * a toner block with invisible white strokes.
     */
    await expect(receipt.locator('svg path').first()).toBeAttached()
    await expect(receipt.locator('img')).toHaveCount(0)

    /*
     * "Paid" as a word beside a tick, never a coloured pill: a receipt is
     * printed in greyscale at least as often as it is read on a screen, so
     * colour may not be the thing that says it was paid.
     */
    await expect(receipt.getByText('Paid', { exact: true })).toBeVisible()
  })

  test('prints without the app around it', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/receipt/rcp_1')
    await expect(page.getByRole('article')).toBeVisible()
    await settleEntrance(page)

    await page.emulateMedia({ media: 'print' })

    /* The portal's own chrome opts out by carrying `print:hidden`. */
    const chromeVisible = await page.evaluate(() => {
      const bar = document.querySelector('header.print\\:hidden')
      if (!bar) return 'the portal header lost its print:hidden'
      return getComputedStyle(bar).display === 'none' ? 'hidden' : 'still showing'
    })
    expect(chromeVisible).toBe('hidden')

    /* The receipt's OWN header must survive — it is the part that says which
     * school issued this and under what number. */
    const own = page.locator('.receipt-document header')
    await expect(own).toBeVisible()
    await expect(own).toContainText('Mohakhali Branch')

    /* Nothing is left mid-grey on a greyscale printer. */
    const inkedBlack = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('.receipt-document *')]
      return nodes.every((node) => {
        const text = (node.textContent ?? '').trim()
        if (text === '') return true
        return getComputedStyle(node).color === 'rgb(0, 0, 0)'
      })
    })
    expect(inkedBlack, 'every inked glyph on the receipt should be black').toBe(true)
  })

  test('fits one A4 sheet', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'page.pdf() is a Chromium-only capability',
    )

    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/receipt/rcp_1')
    await expect(page.getByRole('article')).toBeVisible()

    const file = testInfo.outputPath('receipt.pdf')
    await page.pdf({ path: file, format: 'A4' })

    /*
     * Counting pages by the PDF's own page objects rather than rendering it:
     * all that matters here is that a receipt does not spill onto a second
     * sheet, because a receipt printed across two sheets is a receipt the
     * office prints again.
     */
    const pdf = readFileSync(file, 'latin1')
    const pages = (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length
    expect(pages, 'the receipt should print on a single sheet').toBe(1)
  })
})
