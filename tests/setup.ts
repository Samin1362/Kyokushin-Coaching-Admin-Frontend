import '@testing-library/jest-dom/vitest'

import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'

import { resetDb } from '@/mocks/db'
import { server } from '@/mocks/server'

/*
 * jsdom implements neither of these, and both are load-bearing in the real app:
 *
 *   matchMedia      — `useMediaQuery` drives the table/card-list swap at `lg`
 *                     and the reduced-motion checks.
 *   ResizeObserver  — several Radix primitives (Select, Tooltip, ScrollArea)
 *                     measure themselves on open.
 *
 * Without the stubs every component tree containing a list or a Radix popover
 * throws before a single assertion runs.
 *
 * matchMedia reports NO match by default, which puts tests on the narrow
 * layout. A test that needs the desktop table says so explicitly rather than
 * inheriting a viewport nobody declared.
 */
/*
 * Pages are lazy chunks (`router.tsx`), so the first assertion in a test file
 * waits on Vite transforming that page module on demand — cold, that is well
 * over Testing Library's 1s default, and it was failing only the first test in
 * each file while later ones hit the warm cache. The app itself fetches a
 * prebuilt chunk, so this is the cost of the test runner, not of the product.
 *
 * Raised rather than removed: a real hang should still fail, just later —
 * `testTimeout` in vitest.config.ts remains the backstop at 20s.
 */
configure({ asyncUtilTimeout: 10_000 })

if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

/*
 * The same MSW handlers the browser uses serve the tests.
 *
 * `error` on an unhandled request, not `bypass`: a request nobody mocked would
 * otherwise reach the network and fail slowly and confusingly, instead of
 * naming the endpoint that is missing.
 */
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  /* The mock backend is mutable now: a payment submitted by one test must
   * not be awaiting verification in the next one. */
  resetDb()
  /* Sessions live in sessionStorage; one test's sign-in must not leak into
   * the next one's assertions about being signed out. */
  window.sessionStorage.clear()
  window.localStorage.clear()
})

afterAll(() => {
  server.close()
})

/*
 * jsdom gaps that Radix's Select trips over.
 *
 * Radix calls the Pointer Capture API and `scrollIntoView` when a listbox
 * opens. jsdom implements neither, so `userEvent.click` on any SelectTrigger
 * throws `target.hasPointerCapture is not a function` — in a test that is
 * otherwise exercising real product code.
 *
 * These are no-ops standing in for browser APIs jsdom has not implemented,
 * not stubs of anything we wrote. The behaviour they would drive — pointer
 * tracking and scroll position inside an open listbox — is covered in the
 * Playwright suite, which runs a real browser.
 */
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.setPointerCapture = () => undefined
  Element.prototype.releasePointerCapture = () => undefined
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined
}
