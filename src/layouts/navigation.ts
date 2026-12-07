import { LayoutDashboard, Settings, Users, Wallet, type LucideIcon } from 'lucide-react'

import { ROUTE_PREFIX, ROUTES } from '@/app/routes'

export interface NavChild {
  readonly label: string
  readonly to: string
}

export interface NavItem {
  readonly label: string
  readonly to: string
  readonly icon: LucideIcon
  /** Match the active state on this prefix instead of an exact path. */
  readonly matchPrefix?: string
  /** As `matchPrefix`, for a group whose children live under several paths. */
  readonly matchPrefixes?: readonly string[]
  /**
   * Match only this exact path.
   *
   * Required for any item whose path is a prefix of its siblings' — and the
   * Dashboard is now `/`, which is a prefix of EVERY path, so without this it
   * would stay lit on every page in the console.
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
 * Deliberately four items. The whole console is ten pages (plan.md §10B.2),
 * and a sidebar with a group per page is furniture, not navigation. `Fees` is
 * the only item with children, and it exists mostly so the collapsible
 * behaviour has somewhere real to live.
 *
 * Every item is shown to every account. There is one login per branch and it
 * may do everything inside that branch (plan.md §10B.5), so nothing here is
 * conditional — the Sidebar used to filter on permissions it no longer has to
 * ask about.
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
        matchPrefixes: [ROUTE_PREFIX.payments, ROUTE_PREFIX.reports],
        children: [
          {
            label: 'Payments',
            to: ROUTES.payments,
          },
          { label: 'Reports', to: ROUTES.reports },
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
        matchPrefix: ROUTE_PREFIX.settings,
      },
    ],
  },
]
