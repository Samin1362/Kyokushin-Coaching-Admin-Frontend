import { expect, test } from '@playwright/test'

/**
 * Registering a branch, and the branch surviving a reload.
 *
 * The reload is the point. MSW's database lives in page memory, so without
 * localStorage a registered branch is gone the moment the tab refreshes — a
 * form that appears to work and then loses the branch (plan.md §10B.7).
 */
test.describe('registering a branch', () => {
  test('creates the branch, signs in, and survives a reload', async ({ page }) => {
    await page.goto('/register')

    await page.getByLabel('Branch name').fill('Banani Branch')
    await page.getByLabel('Address').fill('Road 11, Banani, Dhaka 1213')
    await page.getByLabel('Contact number').fill('+8801711000099')
    await page.getByLabel('Your name').fill('Sensei Rafi')
    await page.getByLabel('Email to sign in with').fill('banani@kyokushin.test')
    /* Anchored, not `{ exact: true }`: a required field's label carries a
     * trailing asterisk, so an exact "Password" matches nothing. The anchor
     * also keeps it off "Confirm password". */
    await page.getByLabel(/^Password/).fill('karate2026')
    await page.getByLabel('Confirm password').fill('karate2026')
    await page.getByRole('button', { name: 'Create branch' }).click()

    /* Signed in, on the dashboard, with the new branch named in the shell. */
    /* The dashboard is `/` — the `/admin` prefix went with the second
     * console (plan.md §10B.2). */
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByText('Banani Branch').first()).toBeVisible()

    /* Empty, and legible while empty — a new branch has no students. */
    await page.getByRole('link', { name: /students/i }).first().click()
    await expect(page.getByText('Tanvir Rahman')).toHaveCount(0)

    /* The reload: without persistence the branch is gone and the session's
     * account no longer exists, so this is where it used to fall over. */
    await page.reload()
    await expect(page.getByText('Banani Branch').first()).toBeVisible()
  })
})
