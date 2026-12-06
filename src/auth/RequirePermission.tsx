import { Outlet } from 'react-router'

import { ForbiddenState } from '@/components/feedback'

import type { Permission } from './permissions'
import { useAuth } from './useAuth'

/**
 * Route gate for a permission the acting user may not hold.
 *
 * Renders the forbidden state rather than redirecting: a signed-in instructor
 * who follows a link to `/admin/payments` has not lost their session, and
 * bouncing them to a dashboard with no explanation reads as a bug. The
 * backend independently authorises every request — this is clarity, not
 * security.
 */
export function RequirePermission({ permission }: { permission: Permission }) {
  const { can } = useAuth()
  if (!can(permission)) return <ForbiddenState />
  return <Outlet />
}
