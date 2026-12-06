import { Navigate, Outlet, useLocation } from 'react-router'

import { ROUTES } from '@/app/routes'
import { RouteFallback } from '@/components/feedback'

import { useAuth } from './useAuth'

/**
 * Gate for every authenticated route.
 *
 * The attempted location is preserved, so an expired session returns the user
 * to where they were rather than dumping them on a dashboard.
 */
export function ProtectedRoute() {
  const { user, ready } = useAuth()
  const location = useLocation()

  if (!ready) {
    // Whole-viewport: neither shell exists at this point.
    return <RouteFallback fullscreen />
  }

  if (!user) {
    return <Navigate to={ROUTES.login} replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
