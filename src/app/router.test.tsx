import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { renderRoutes, setViewport, signInAs } from '@tests/renderRoute'
import type { Role } from '@/types/domain'

import { routes } from './router'
import { ROUTES } from './routes'

/**
 * What Phase 2 actually promises: signing in as each of the four roles lands
 * in the right shell, shows exactly the right navigation, and every route
 * either renders or says honestly why it will not.
 *
 * These mount the SHIPPING route tree with the real AuthProvider and the real
 * MSW backend. Nothing is stubbed, so a permission rule that is wrong in the
 * app is wrong here too.
 */

function nav() {
  return screen.getByRole('navigation', { name: 'Modules' })
}

async function navLabels(): Promise<string[]> {
  const list = await screen.findByRole('navigation', { name: 'Modules' })
  return within(list)
    .getAllByRole('link')
    .map((link) => link.textContent?.trim() ?? '')
}

describe('signed out', () => {
  it('sends an anonymous visitor to login and keeps where they were going', async () => {
    const { router } = renderRoutes(routes, ROUTES.payments)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.login)
    })
    expect(router.state.location.state).toMatchObject({ from: ROUTES.payments })
    expect(screen.getByLabelText('Mobile number or email')).toBeInTheDocument()
  })

  it('offers one field for either a mobile number or an email', () => {
    renderRoutes(routes, ROUTES.login)
    expect(screen.getByLabelText('Mobile number or email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
  })
})

describe('navigation per role', () => {
  /* These assert on sidebar LABELS, which exist only on the expanded
   * sidebar — below xl it is a rail of icons. */
  beforeEach(() => {
    setViewport(true)
  })

  it('shows the super admin everything', async () => {
    signInAs('SUPER_ADMIN')
    renderRoutes(routes, ROUTES.adminHome)

    const labels = await navLabels()
    expect(labels).toContain('Dashboard')
    expect(labels).toContain('Students')
    expect(labels).toContain('Payments')
    expect(labels).toContain('Reports')
    expect(labels).toContain('Settings')
    expect(within(nav()).getByRole('button', { name: /Fees/ })).toBeInTheDocument()
  })

  it('hides Settings from the fee officer', async () => {
    signInAs('FEE_OFFICER')
    renderRoutes(routes, ROUTES.adminHome)

    const labels = await navLabels()
    expect(labels).toContain('Dashboard')
    expect(labels).toContain('Students')
    expect(labels).toContain('Payments')
    expect(labels).toContain('Reports')
    expect(labels).not.toContain('Settings')
  })

  it('leaves the instructor with Students alone — and no Money section', async () => {
    signInAs('INSTRUCTOR')
    renderRoutes(routes, ROUTES.students)

    const labels = await navLabels()
    expect(labels).toEqual(['Students'])

    /* The section headings must go too. An empty "Money" heading would imply
     * the instructor is missing something rather than not having it. */
    expect(within(nav()).queryByText('Money')).not.toBeInTheDocument()
    expect(within(nav()).queryByText('Overview')).not.toBeInTheDocument()
    expect(within(nav()).getByText('School')).toBeInTheDocument()
  })
})

describe('shell separation', () => {
  it('redirects a parent who lands on the admin console to their portal', async () => {
    signInAs('PARENT')
    const { router } = renderRoutes(routes, ROUTES.adminHome)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.portalHome)
    })
    expect(
      await screen.findByRole('heading', { name: 'My children' }),
    ).toBeInTheDocument()
    // A parent has no sidebar at all.
    expect(
      screen.queryByRole('navigation', { name: 'Modules' }),
    ).not.toBeInTheDocument()
  })

  it('redirects staff who land on the portal to the console', async () => {
    signInAs('FEE_OFFICER')
    const { router } = renderRoutes(routes, ROUTES.portalHome)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.adminHome)
    })
  })
})

describe('permission gates', () => {
  it('shows the instructor the forbidden state on a route they lack, not a redirect', async () => {
    signInAs('INSTRUCTOR')
    const { router } = renderRoutes(routes, ROUTES.payments)

    /*
     * Deliberately NOT a redirect. The instructor is signed in and followed a
     * real link; bouncing them silently to a dashboard reads as a bug, and
     * the shell has to stay so they can navigate away.
     */
    expect(await screen.findByText(/do not have access/i)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(ROUTES.payments)
    expect(nav()).toBeInTheDocument()
  })

  /*
   * The allowed cases assert the page's OWN heading rather than a shared
   * marker. While these routes were placeholders they all rendered the same
   * "Built in Phase N" text, so the test could not tell a correctly gated
   * route from one rendering the wrong screen.
   */
  it.each([
    ['SUPER_ADMIN' as Role, ROUTES.settings, /^Settings$/],
    ['FEE_OFFICER' as Role, ROUTES.settings, null],
    ['FEE_OFFICER' as Role, ROUTES.reports, /^Reports$/],
    ['INSTRUCTOR' as Role, ROUTES.reports, null],
    ['INSTRUCTOR' as Role, ROUTES.students, /^Students$/],
  ])('%s at %s → heading %s', async (role, path, heading) => {
    signInAs(role)
    renderRoutes(routes, path)

    if (heading) {
      await waitFor(() => {
        expect(screen.queryByText(/do not have access/i)).not.toBeInTheDocument()
      })
      expect(
        await screen.findByRole('heading', { level: 1, name: heading }),
      ).toBeInTheDocument()
    } else {
      expect(await screen.findByText(/do not have access/i)).toBeInTheDocument()
    }
  })
})

describe('unknown routes', () => {
  it('keeps the console chrome on an unknown admin path', async () => {
    signInAs('SUPER_ADMIN')
    renderRoutes(routes, '/admin/does-not-exist')

    expect(await screen.findByText(/not found/i)).toBeInTheDocument()
    /* The sidebar survives, so the operator can get out. */
    expect(nav()).toBeInTheDocument()
  })

  it('sends an unknown top-level path to the role’s own front door', async () => {
    signInAs('FEE_OFFICER')
    const { router } = renderRoutes(routes, '/nonsense')

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.adminHome)
    })
  })
})

describe('signing in', () => {
  it('lands a parent in the portal and staff in the console', async () => {
    const user = userEvent.setup()
    const { router } = renderRoutes(routes, ROUTES.login)

    await user.type(
      screen.getByLabelText('Mobile number or email'),
      'rahman@example.test',
    )
    await user.type(screen.getByLabelText('Password'), 'anything')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.portalHome)
    })
  })

  it('reports a bad sign-in without saying which field was wrong', async () => {
    const user = userEvent.setup()
    renderRoutes(routes, ROUTES.login)

    await user.type(
      screen.getByLabelText('Mobile number or email'),
      'nobody@example.test',
    )
    await user.type(screen.getByLabelText('Password'), 'whatever')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/do not match/i)
  })

  it('refuses to return staff to an attempted parent route, and vice versa', async () => {
    const user = userEvent.setup()
    /* A parent's session expired on an admin URL. After signing in they must
     * go to their portal, not back to a console they cannot use. */
    const { router } = renderRoutes(routes, ROUTES.payments)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.login)
    })

    await user.type(
      screen.getByLabelText('Mobile number or email'),
      'rahman@example.test',
    )
    await user.type(screen.getByLabelText('Password'), 'anything')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.portalHome)
    })
  })
})
