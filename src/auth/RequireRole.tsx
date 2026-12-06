import { Navigate, Outlet } from 'react-router'

import { ROUTES } from '@/app/routes'

import { isStaffRole } from './permissions'
import { useAuth } from './useAuth'

/**
 * Keeps the two shells apart.
 *
 * Staff belong in the admin console and parents in the portal; nobody belongs
 * in both. This REDIRECTS rather than showing a forbidden state, because
 * landing on the wrong shell is not a permission failure — it is the wrong
 * front door, and the right one always exists for whoever is signed in.
 */
export function RequireStaff() {
  const { user } = useAuth()
  if (user && !isStaffRole(user.role))
    return <Navigate to={ROUTES.portalHome} replace />
  return <Outlet />
}

export function RequireParent() {
  const { user } = useAuth()
  if (user && isStaffRole(user.role)) return <Navigate to={ROUTES.adminHome} replace />
  return <Outlet />
}
