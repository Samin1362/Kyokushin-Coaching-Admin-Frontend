import { expect, test, type Page } from '@playwright/test'

import { ACCOUNTS, signIn } from './helpers'

/**
 * The design-system promises that only a real browser can settle (plan.md §6):
 * which font actually resolves for Bangla, and whether the reduced-motion kill
 * switch reaches the animations. jsdom matches no media query and loads no
 * font, so neither is checkable in a unit test.
 */

test.describe('Bengali typography', () => {
  test('a Bangla name resolves to a font that has the glyphs', async ({ page }) => {
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/students')

    /* A seeded student whose name is Bangla. plan.md §6.2: "English UI,
     * Bangla-capable" — names, addresses and receipts are the reason. */
    const bangla = page.getByText('সাদিয়া ইসলাম').first()
    await expect(bangla).toBeVisible()

    /*
     * Roboto carries no Bengali glyphs at all, so if Noto Sans Bengali has not
     * loaded the name renders as tofu boxes — visible to a person and
     * invisible to every assertion about text content. `document.fonts.check`
     * is the only way to ask the browser what it will really use.
     *
     * Two details make this work, and both cost a cycle to find. @fontsource
     * splits the family into per-weight faces each scoped by `unicode-range`,
     * and the browser fetches only the ones a glyph on the page needs:
     *
     *  1. Ask with the name's OWN weight and size. A hardcoded `400 14px`
     *     reported false while Bangla rendered perfectly in the weight-500
     *     Bengali subset, because weight 400 was simply never needed.
     *  2. Ask with a sample that has no space in it. `check()` is false if ANY
     *     face matching the sample is unloaded, and the space in "সাদিয়া
     *     ইসলাম" is U+0020 — which belongs to Noto's LATIN subset, a face this
     *     app deliberately never fetches because Latin resolves to Roboto.
     */
    const resolves = await bangla.evaluate((node) => {
      const style = getComputedStyle(node)
      const firstWord = (node.textContent ?? '').trim().split(/\s+/)[0] ?? ''
      return document.fonts.check(
        `${style.fontWeight} ${style.fontSize} "Noto Sans Bengali"`,
        firstWord,
      )
    })
    expect(resolves, 'the Bangla name should render in Noto Sans Bengali').toBe(true)

    /* At least one face covering the Bengali block has really been fetched. */
    const bengaliFaces = await page.evaluate(() =>
      [...document.fonts]
        .filter(
          (face) =>
            face.family.includes('Bengali') &&
            face.unicodeRange.includes('U+980') &&
            face.status === 'loaded',
        )
        .map((face) => face.weight),
    )
    expect(bengaliFaces.length).toBeGreaterThan(0)

    /* Noto follows Roboto in the stack, so Latin stays on Roboto and only
     * Bangla falls through. */
    const stack = await bangla.evaluate((node) => getComputedStyle(node).fontFamily)
    expect(stack).toContain('Noto Sans Bengali')
    expect(stack.indexOf('Roboto')).toBeLessThan(stack.indexOf('Noto Sans Bengali'))

    /* Non-zero advance width: a name that measures nothing is not rendering. */
    const box = await bangla.boundingBox()
    expect(box?.width ?? 0).toBeGreaterThan(20)
  })
})

/**
 * The page-entrance wrapper's own animation, in ms.
 *
 * `main > div > div` is the wrapper both shells put around `<Outlet />`,
 * keyed on the path. Asked for by name rather than scanning everything under
 * `<main>`: an earlier version counted ANY animation in the content area and
 * was quietly passing on Recharts' internal bar-growth tween, so it stayed
 * green on a build where the page entrance was not wired up at all — which is
 * exactly the state this suite found the app in.
 */
async function entranceDuration(page: Page): Promise<number> {
  return page.evaluate(() => {
    const wrapper = document.querySelector(
      'main [class*="animate-in"], main > div > div',
    )
    if (!wrapper) return -1
    const style = getComputedStyle(wrapper)
    if (style.animationName === 'none' || style.animationName === '') return 0
    return Number.parseFloat(style.animationDuration) * 1000
  })
}

test.describe('reduced motion', () => {
  test('nothing in the content area still has a perceptible duration', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/')
    await expect(
      page.getByRole('heading', { level: 1, name: /dashboard/i }),
    ).toBeVisible()
    /* The chart arrives in its own chunk behind a pulsing skeleton; waiting for
     * it keeps this about the design system rather than about load timing. */
    await expect(page.getByText(/collection by month/i)).toBeVisible()

    /*
     * Two mechanisms, one promise. `motion-reduce:animate-none` removes the
     * page entrance outright — the global rule in globals.css only clamps
     * `animation-duration`, and would leave each block's 60ms stagger DELAY
     * intact, so the blocks would still appear one after another. Anything the
     * entrance does not own, such as a skeleton's pulse, is left to the clamp.
     *
     * So the assertion is about what a person would perceive, not about which
     * rule did it: no animation may still be running for a visible length of
     * time.
     */
    const ms = await entranceDuration(page)
    expect(ms, 'the page-entrance wrapper was not found').toBeGreaterThanOrEqual(0)
    expect(
      ms,
      'the page entrance should not run under reduced motion',
    ).toBeLessThanOrEqual(1)
  })

  test('without the preference, the entrance does run', async ({ page }) => {
    /* The negative case. Without it, the test above would also pass on a page
     * that had simply lost its entrance animation altogether. */
    await signIn(page, ACCOUNTS.mohakhali)
    await page.goto('/')
    await expect(
      page.getByRole('heading', { level: 1, name: /dashboard/i }),
    ).toBeVisible()

    /* 500ms per plan.md §6.4. */
    const ms = await entranceDuration(page)
    expect(ms, 'the page entrance should animate by default').toBe(500)
  })
})
