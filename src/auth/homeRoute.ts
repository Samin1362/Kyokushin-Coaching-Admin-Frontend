import { ROUTES } from '@/app/routes'
import type { Role } from '@/types/domain'

/**
 * Where a user belongs immediately after signing in.
 *
 * Its own module rather than living beside the route guards: a file that
 * exports both a component and a plain function breaks Fast Refresh.
 */
export function homeRouteFor(role: Role): string {
  return role === 'PARENT' ? ROUTES.portalHome : ROUTES.adminHome
}

/** True when a path belongs to the shell this role actually uses. */
export function pathSuitsRole(path: string, role: Role): boolean {
  return path.startsWith('/admin') === (role !== 'PARENT')
}
