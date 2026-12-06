import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderResult } from '@testing-library/react'
import { vi } from 'vitest'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'

import { AuthProvider } from '@/auth/AuthProvider'
import { TooltipProvider } from '@/components/ui/tooltip'
import { users } from '@/mocks/seed'
import type { Role } from '@/types/domain'

/**
 * Render a route tree with the real providers and a memory router.
 *
 * The providers are the real ones on purpose: a test that stubs `useAuth`
 * proves the component reads a stub, not that the permission rules work.
 */
export function renderRoutes(
  routes: RouteObject[],
  initialPath = '/',
): RenderResult & { router: ReturnType<typeof createMemoryRouter> } {
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] })

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })

  const result = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider delayDuration={0}>
          <RouterProvider router={router} />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )

  return { ...result, router }
}

export function renderWithProviders(ui: ReactElement): RenderResult {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider delayDuration={0}>{ui}</TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

/**
 * Put a signed-in session in storage before rendering.
 *
 * Writes the same shape `AuthProvider` reads, with the token format the mock
 * backend accepts — so the provider restores the session exactly as it would
 * after a page reload.
 */
export function signInAs(role: Role, index = 0): void {
  /*
   * `index` picks among several users of one role — there are three parents,
   * and which one matters: they own different children. Throwing on a bad
   * index rather than falling back to the first is deliberate; silently
   * signing in as the wrong parent made a whole suite fail with "not found"
   * and look like an authorisation bug.
   */
  const matching = users.filter((candidate) => candidate.role === role)
  const user = matching[index]
  if (!user) {
    throw new Error(
      `No seeded ${role} at index ${index} — there are ${matching.length}.`,
    )
  }
  window.sessionStorage.setItem(
    'kyokushin.session',
    JSON.stringify({ token: `mock-token-${user.id}`, user }),
  )
}

/**
 * Declare the viewport a test is about.
 *
 * jsdom matches no media query, which now means "rail" — so a test asserting
 * on sidebar labels has to say it is looking at a wide screen rather than
 * inherit a width nobody declared.
 */
export function setViewport(atLeastXl: boolean): void {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('80rem') ? atLeastXl : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}
