import { expect, test } from '@playwright/test'

import { signIn } from './helpers'

/**
 * Branch isolation, through the real UI.
 *
 * The handler tests prove the API scopes correctly. These prove a person at a
 * desk actually sees it: the branch is named where they will look, and two
 * branches signed into in turn show different books.
 */
test.describe('three independent branches', () => {
  test('names the signed-in branch in the shell', async ({ page }) => {
    await signIn(page, 'gulshan@kyokushin.test')
    /* Not "Admin". Which branch is in play decides whose money is about to
     * move, so it is on screen rather than inferred. */
    await expect(page.getByText('Gulshan Branch').first()).toBeVisible()
  })

  test('shows each branch its own students and nobody else’s', async ({ page }) => {
    await signIn(page, 'gulshan@kyokushin.test')
    await page.getByRole('link', { name: /students/i }).first().click()
    await expect(page.getByText('Ayesha Siddiqua')).toBeVisible()
    await expect(page.getByText('Tanvir Rahman')).toHaveCount(0)

    await signIn(page, 'kafrul@kyokushin.test')
    await page.getByRole('link', { name: /students/i }).first().click()
    await expect(page.getByText('Tahmid Hasan')).toBeVisible()
    await expect(page.getByText('Ayesha Siddiqua')).toHaveCount(0)
  })
})
