import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { routes } from '@/app/router'
import { ROUTES } from '@/app/routes'
import { renderRoutes, setViewport, signInAs } from '@tests/renderRoute'

describe('sidebar width default', () => {
  it('starts as a rail below xl, where 264px would crowd the content', () => {
    setViewport(false)
    signInAs('SUPER_ADMIN')
    renderRoutes(routes, ROUTES.adminHome)

    /* Collapsed, so the control offers to expand. */
    expect(
      screen.getByRole('button', { name: 'Expand navigation' }),
    ).toBeInTheDocument()
  })

  it('starts expanded at xl and up, where there is room', () => {
    setViewport(true)
    signInAs('SUPER_ADMIN')
    renderRoutes(routes, ROUTES.adminHome)

    expect(
      screen.getByRole('button', { name: 'Collapse navigation' }),
    ).toBeInTheDocument()
  })

  it('obeys a stored choice over the viewport default', () => {
    /* The operator collapsed it on a wide screen; that must stick. */
    setViewport(true)
    window.localStorage.setItem('kyokushin.admin.sidebarCollapsed', 'true')
    signInAs('SUPER_ADMIN')
    renderRoutes(routes, ROUTES.adminHome)

    expect(
      screen.getByRole('button', { name: 'Expand navigation' }),
    ).toBeInTheDocument()
  })

  it('obeys a stored choice to stay expanded on a narrow screen too', () => {
    setViewport(false)
    window.localStorage.setItem('kyokushin.admin.sidebarCollapsed', 'false')
    signInAs('SUPER_ADMIN')
    renderRoutes(routes, ROUTES.adminHome)

    expect(
      screen.getByRole('button', { name: 'Collapse navigation' }),
    ).toBeInTheDocument()
  })
})
