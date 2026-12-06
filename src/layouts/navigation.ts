import { LayoutDashboard, Settings, Users, Wallet, type LucideIcon } from 'lucide-react'

import { ROUTE_PREFIX, ROUTES } from '@/app/routes'
import { PERMISSIONS, type Permission } from '@/auth/permissions'

export interface NavChild {
  readonly label: string
  readonly to: string
  readonly permission?: Permission
}

export interface NavItem {
  readonly label: string
  readonly to: string
  readonly icon: LucideIcon
  readonly permission?: Permission
  /** Match the active state on this prefix instead of an exact path. */
  readonly matchPrefix?: string
  /** As `matchPrefix`, for a group whose children live under several paths. */
  readonly matchPrefixes?: readonly string[]
  /**
   * Match only this exact path.
   *
   * Required for any item whose path is a prefix of its siblings' — without
   * it `/admin` matches `/admin/payments` and the dashboard stays lit on
   * every page in the console.
   */
  readonly exact?: boolean
  readonly children?: readonly NavChild[]
}

export interface NavSection {
  readonly id: string
  readonly label: string
  readonly items: readonly NavItem[]
}

/**
 * The admin console's navigation.
 *
 * Deliberately five items. The whole console is seven pages (plan.md §4), and
 * a sidebar with a group per page is furniture, not navigation. `Fees` is the
 * only item with children, and it exists mostly so the collapsible behaviour
 * has somewhere real to live.
 *
 * Items the acting user lacks permission for are removed by the Sidebar, and a
 * section left with no items disappears rather than showing an empty heading.
 */
export const NAV_SECTIONS: readonly NavSection[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        label: 'Dashboard',
        to: ROUTES.adminHome,
        icon: LayoutDashboard,
        permission: PERMISSIONS.dashboardView,
        exact: true,
      },
    ],
  },
  {
    id: 'school',
    label: 'School',
    items: [
      {
        label: 'Students',
        to: ROUTES.students,
        icon: Users,
        permission: PERMISSIONS.studentsView,
        matchPrefix: ROUTE_PREFIX.students,
      },
    ],
  },
  {
    id: 'money',
    label: 'Money',
    items: [
      {
        /*
         * The only group with sub-items, and it has two real ones. A group
         * holding a single child that points at its own route is clutter
         * wearing the shape of structure.
         */
        label: 'Fees',
        to: ROUTES.payments,
        icon: Wallet,
        permission: PERMISSIONS.paymentsView,
        matchPrefixes: [ROUTE_PREFIX.payments, ROUTE_PREFIX.reports],
        children: [
          {
            label: 'Payments',
            to: ROUTES.payments,
            permission: PERMISSIONS.paymentsView,
          },
          { label: 'Reports', to: ROUTES.reports, permission: PERMISSIONS.reportsView },
        ],
      },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      {
        label: 'Settings',
        to: ROUTES.settings,
        icon: Settings,
        permission: PERMISSIONS.settingsManage,
        matchPrefix: ROUTE_PREFIX.settings,
      },
    ],
  },
]
