import { expect, test } from '@playwright/test'

import { expectNoHorizontalPageScroll, signIn, WIDTHS } from './helpers'
import { ADMIN_PAGES, LOGIN_PAGE, RECEIPT_PAGE } from './pages'

/**
 * plan.md §10: every page at 375 / 768 / 1024 / 1440 / 1920, with no
 * horizontal page scroll anywhere.
 *
 * One sign-in covers the whole console: signing in once per page per width
 * would make this the slowest thing in the repo for no extra coverage.
 */

test.describe('login', () => {
  for (const viewport of WIDTHS) {
    test(`login fits at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto(LOGIN_PAGE.path)
      await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
      await expectNoHorizontalPageScroll(page)
    })
  }
})

test.describe('receipt', () => {
  /* The portal's four screens went with it (plan.md §10B.5). The receipt did
   * not: it is the one document the school hands over, and it still has to
   * fit every width. */
  for (const viewport of WIDTHS) {
    test(`the receipt fits at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await signIn(page, RECEIPT_PAGE.account)
      await page.goto(RECEIPT_PAGE.path)

      await expect(
        page.getByRole('heading', { level: 1, name: RECEIPT_PAGE.heading }),
      ).toBeVisible()
      await expectNoHorizontalPageScroll(page)
    })
  }
})

test.describe('admin console', () => {
  for (const viewport of WIDTHS) {
    test(`the admin screens fit at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await signIn(page, ADMIN_PAGES[0]!.account)

      for (const subject of ADMIN_PAGES) {
        await test.step(subject.name, async () => {
          await page.goto(subject.path)
          await expect(
            page.getByRole('heading', { level: 1, name: subject.heading }),
          ).toBeVisible()
          if (subject.settled) {
            await expect(page.getByText(subject.settled).first()).toBeVisible()
          }
          await expectNoHorizontalPageScroll(page)
        })
      }
    })
  }
})

/**
 * The shell's own scroll contract, which the page sweep above cannot see: the
 * frame is exactly one viewport tall and only `<main>` scrolls. If the body
 * ever gains a scrollbar, the sidebar and top bar scroll away with it.
 */
test.describe('shell scroll containment', () => {
  test('only the admin content region scrolls vertically', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 700 })
    await signIn(page, ADMIN_PAGES[0]!.account)
    await page.goto('/students')
    await expect(page.getByText(/KKS-0001/).first()).toBeVisible()

    const body = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
    }))
    expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight + 1)

    const mainScrolls = await page.evaluate(() => {
      const main = document.querySelector('main')
      if (!main) return false
      return main.scrollHeight > main.clientHeight
    })
    expect(mainScrolls, 'the student list should overflow <main>, not <body>').toBe(
      true,
    )
  })
})

test.describe('the dashboard on a phone', () => {
  /*
   * The four figures are the reason the page is opened, and they now sit
   * two across instead of one per row.
   *
   * The first version of this test asserted "all four are inside the
   * viewport" — and passed with the change reverted, because four stacked
   * cards still just fit a 760px phone. It proved nothing. What actually
   * changed is the layout, so that is what is measured: two tiles share the
   * top row, two share the next, and the block is half as tall as it was.
   */
  test('lays the four figures out two across', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 })
    await signIn(page, ADMIN_PAGES[0]!.account)
    await page.goto('/')

    /* Scoped to the page body: the collapsed sidebar carries an sr-only
     * "Students" of its own, and an off-screen nav label is not the tile. */
    const main = page.locator('#main-content')
    const labels = [
      'Students',
      'Payable this month',
      'Collected this month',
      'Outstanding, all time',
    ]

    const boxes = []
    for (const label of labels) {
      const tile = main.getByText(label, { exact: true })
      await expect(tile).toBeVisible()
      const box = await tile.boundingBox()
      expect(box, `"${label}" should have a box`).not.toBeNull()
      boxes.push(box!)
    }

    const [students, payable, collected, outstanding] = boxes as [
      NonNullable<(typeof boxes)[number]>,
      NonNullable<(typeof boxes)[number]>,
      NonNullable<(typeof boxes)[number]>,
      NonNullable<(typeof boxes)[number]>,
    ]

    expect(
      Math.abs(students.y - payable.y),
      'the first two figures should share a row',
    ).toBeLessThan(2)
    expect(
      Math.abs(collected.y - outstanding.y),
      'the last two figures should share a row',
    ).toBeLessThan(2)
    expect(
      collected.y,
      'the second row should sit below the first, not beside it',
    ).toBeGreaterThan(students.y + 20)
    expect(
      payable.x,
      'the second tile should sit to the right of the first',
    ).toBeGreaterThan(students.x + 100)

    await expectNoHorizontalPageScroll(page)
  })

  /*
   * The verification queue is gone (plan.md §10B.5), so a tile counting
   * payments awaiting verification counts something no one can create and
   * links to a list with nothing to act on.
   */
  test('has no tile for the queue that no longer exists', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 })
    await signIn(page, ADMIN_PAGES[0]!.account)
    await page.goto('/')
    await expect(page.locator('#main-content').getByText('Payable this month')).toBeVisible()

    await expect(page.getByText('Awaiting verification')).toHaveCount(0)
    await expect(page.getByText('Open the queue')).toHaveCount(0)
  })

  /* The figure the school chases is only useful if the list of who owes it
   * is one tap away. */
  test('outstanding opens the reports page', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 })
    await signIn(page, ADMIN_PAGES[0]!.account)
    await page.goto('/')
    await page.locator('#main-content').getByText('Outstanding, all time').click()

    await expect(page).toHaveURL(/\/reports$/)
  })
})
