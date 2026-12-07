import { createRequire } from 'node:module'

import { expect, type Page } from '@playwright/test'

const require = createRequire(import.meta.url)

/* --------------------------------------------------------------- accounts */

/**
 * The seeded mock sign-ins (see `src/mocks/seed.ts`). Any non-empty password
 * is accepted by the mock backend.
 */
export const ACCOUNTS = {
  /** The original branch: carries the detailed fixture the specs assert on. */
  mohakhali: 'mohakhali@kyokushin.test',
  gulshan: 'gulshan@kyokushin.test',
  kafrul: 'kafrul@kyokushin.test',
} as const

export async function signIn(page: Page, identifier: string): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Mobile number or email').fill(identifier)
  /* Exact: the show/hide toggle inside the field is labelled "Show password". */
  await page.getByLabel('Password', { exact: true }).fill('whatever')
  await page.getByRole('button', { name: 'Sign in' }).click()

  /*
   * Wait for the URL to leave /login, not for an `<h1>` to appear.
   *
   * The auth layout's own `<h1>` is the brand — "Kyokushin Karate School" —
   * so waiting on a level-1 heading was satisfied by the page we were trying
   * to leave. Every caller then navigated with no session and was bounced
   * back to login, which showed up as a scattering of "heading not found"
   * failures that moved between widths on each run.
   *
   * Which destination is not asserted here: a parent lands on `/` and an
   * operator on `/admin`, and pinning that would duplicate the role rules the
   * router tests already cover.
   */
  await expect(page).not.toHaveURL(/\/login/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/**
 * Sign out and in again WITHOUT reloading the page.
 *
 * The mock backend's database lives in the page's memory and is reseeded by
 * every full load, so `signIn`, which calls `page.goto('/login')`, throws away
 * anything the previous user did. That makes a cross-role test — a parent
 * submits, an officer verifies — impossible unless the whole handover stays
 * client-side, which this does: sign out navigates with the router, and the
 * login form is filled where it already stands.
 */
export async function switchUser(page: Page, identifier: string): Promise<void> {
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()

  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await page.getByLabel('Mobile number or email').fill(identifier)
  await page.getByLabel('Password', { exact: true }).fill('whatever')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).not.toHaveURL(/\/login/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/* ------------------------------------------------------------- viewports */

/**
 * The five widths every page is checked at (plan.md §10).
 *
 * 375 is the smallest phone still in real use; 768 the tablet / `md` edge;
 * 1024 where the admin sidebar appears as a rail; 1440 a laptop; 1920 a desk
 * monitor, where a 1600px container has to stop growing.
 */
export const WIDTHS = [
  { name: '375 phone', width: 375, height: 812 },
  { name: '768 tablet', width: 768, height: 1024 },
  { name: '1024 small laptop', width: 1024, height: 768 },
  { name: '1440 laptop', width: 1440, height: 900 },
  { name: '1920 desktop', width: 1920, height: 1080 },
] as const

/* ------------------------------------------------------------- assertions */

/**
 * plan.md §10: "No horizontal page scroll anywhere — only designated
 * containers scroll on their own axis."
 *
 * Measures the document, so a child that overflows its parent is caught
 * wherever it is. A 1px tolerance absorbs sub-pixel layout rounding, which
 * browsers do produce and which nobody can see.
 */
export async function expectNoHorizontalPageScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const { documentElement: root } = document
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
      /* Name the widest offender, so a failure says what to fix rather than
       * only that something is too wide. */
      widest: [...document.querySelectorAll('body *')]
        .map((node) => {
          const box = node.getBoundingClientRect()
          return { tag: node.tagName, cls: node.className, right: box.right }
        })
        .filter((entry) => entry.right > root.clientWidth + 1)
        .sort((a, b) => b.right - a.right)
        .slice(0, 3),
    }
  })

  expect(
    overflow.scrollWidth,
    `Document scrolls horizontally. Widest overflowing nodes: ${JSON.stringify(
      overflow.widest,
      null,
      2,
    )}`,
  ).toBeLessThanOrEqual(overflow.clientWidth + 1)
}

/**
 * Wait until the page-entrance animation has finished.
 *
 * Anything that measures rendered COLOUR has to wait for this. The shells
 * fade each page in over 500ms (plan.md §6.4), and axe reads the colour it
 * finds: scanned mid-fade, every element on the page is partly transparent
 * over whatever is behind it and axe reports contrast failures that do not
 * exist a moment later. That is exactly what happened the first time the
 * entrance was wired up — the page scans went red while the pages were fine.
 *
 * Looping animations are ignored. A skeleton's pulse never reaches
 * `finished`, and it is never what makes text translucent.
 */
export async function settleEntrance(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const main = document.querySelector('main')
    if (!main) return false

    return main.getAnimations({ subtree: true }).every((animation) => {
      const iterations = animation.effect?.getTiming().iterations ?? 1
      if (iterations === Infinity) return true
      return animation.playState === 'finished'
    })
  })
}

/* ------------------------------------------------------------------- axe */

export interface AxeViolation {
  id: string
  impact: string | null
  help: string
  nodes: { target: string[]; failureSummary: string | null }[]
}

/**
 * Runs axe-core in the page and returns serious and critical violations.
 *
 * `axe-core` is injected from node_modules rather than pulling in
 * `@axe-core/playwright`: one dependency, one version, and the same engine the
 * unit tests could use.
 *
 * Only serious/critical are failed on. Minor and moderate findings are
 * reported for judgement; failing the suite on every one of them trains people
 * to skip the suite.
 */
export async function axeViolations(page: Page): Promise<AxeViolation[]> {
  await page.addScriptTag({ path: require.resolve('axe-core') })

  return page.evaluate(async () => {
    const axe = (
      globalThis as unknown as {
        axe: {
          run: (
            context: unknown,
            options: unknown,
          ) => Promise<{ violations: AxeViolation[] }>
        }
      }
    ).axe

    const result = await axe.run(document, {
      resultTypes: ['violations'],
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    })

    return result.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    )
  }) as Promise<AxeViolation[]>
}

export function describeViolations(violations: AxeViolation[]): string {
  return violations
    .map(
      (violation) =>
        `${violation.id} (${violation.impact}): ${violation.help}\n` +
        violation.nodes
          .slice(0, 4)
          .map((node) => `    at ${node.target.join(' ')}`)
          .join('\n'),
    )
    .join('\n')
}
