import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { renderRoutes, setViewport, signInAs } from '@tests/renderRoute'

import { routes } from './router'
import { ROUTES } from './routes'

/**
 * What the shell promises: you are either signed in and in the console, or at
 * the sign-in screen; the navigation offers the whole console; and every path
 * either renders or says honestly why it will not.
 *
 * These mount the SHIPPING route tree with the real AuthProvider and the real
 * MSW backend. Nothing is stubbed.
 *
 * Gone with §10B.5: every per-role case. There was a block per role asserting
 * which navigation each saw, which routes each was refused, and which shell
 * each landed in. One login per branch, one shell, and the thing worth
 * guarding is no longer "may this person see Reports?" but "can this branch
 * read another branch's data?" — which is asserted against the API, in
 * `mocks/handlers/handlers.test.ts`, because that is where it is enforced.
 */

function nav() {
  return screen.getByRole('navigation', { name: 'Modules' })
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

  it('lets a visitor reach the register screen without signing in', async () => {
    /* Creating a branch cannot require an account: there is nothing above a
     * branch that could create one for you (plan.md §10B.6). */
    renderRoutes(routes, ROUTES.register)
    expect(
      await screen.findByRole('button', { name: 'Create branch' }),
    ).toBeInTheDocument()
  })
})

describe('navigation', () => {
  /* Labels exist only on the expanded sidebar — below xl it is a rail. */
  beforeEach(() => {
    setViewport(true)
  })

  it('offers the whole console, because there is one kind of account', async () => {
    signInAs()
    renderRoutes(routes, ROUTES.adminHome)

    const list = await screen.findByRole('navigation', { name: 'Modules' })
    expect(within(list).getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
    expect(within(list).getByRole('link', { name: 'Students' })).toBeInTheDocument()
    expect(within(list).getByRole('button', { name: /Fees/ })).toBeInTheDocument()
    expect(within(list).getByRole('link', { name: 'Settings' })).toBeInTheDocument()
  })

  it('names the signed-in branch in the shell', async () => {
    signInAs('usr_gulshan')
    renderRoutes(routes, ROUTES.adminHome)

    /*
     * The one thing a desk officer must be able to read before touching
     * money: whose book is open. Three branches share this interface and
     * look otherwise identical.
     */
    expect(await screen.findAllByText('Gulshan Branch')).not.toHaveLength(0)
  })
})

describe('routes', () => {
  beforeEach(() => {
    setViewport(true)
  })

  it.each([
    [ROUTES.students, /^Students$/],
    [ROUTES.payments, /^Payments$/],
    [ROUTES.reports, /^Reports$/],
    [ROUTES.settings, /^Settings$/],
  ])('renders %s for the branch login', async (path, heading) => {
    signInAs()
    renderRoutes(routes, path)

    expect(
      await screen.findByRole('heading', { level: 1, name: heading }),
    ).toBeInTheDocument()
  })

  it('keeps the console chrome on an unknown path', async () => {
    signInAs()
    renderRoutes(routes, '/does-not-exist')

    expect(await screen.findByText(/not found/i)).toBeInTheDocument()
    /* The sidebar survives, so the operator can get out. */
    expect(nav()).toBeInTheDocument()
  })
})

describe('signing in', () => {
  it('lands the branch login in the console', async () => {
    const user = userEvent.setup()
    const { router } = renderRoutes(routes, ROUTES.login)

    await user.type(
      screen.getByLabelText('Mobile number or email'),
      'mohakhali@kyokushin.test',
    )
    await user.type(screen.getByLabelText('Password'), 'anything')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.adminHome)
    })
  })

  it('returns them to the page they were trying to reach', async () => {
    const user = userEvent.setup()
    const { router } = renderRoutes(routes, ROUTES.payments)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.login)
    })

    await user.type(
      screen.getByLabelText('Mobile number or email'),
      'mohakhali@kyokushin.test',
    )
    await user.type(screen.getByLabelText('Password'), 'anything')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.payments)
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
})
