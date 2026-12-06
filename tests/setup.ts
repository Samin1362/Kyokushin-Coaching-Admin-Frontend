import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'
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
