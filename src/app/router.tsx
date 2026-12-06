import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'

import { PERMISSIONS } from '@/auth/permissions'
import { ProtectedRoute } from '@/auth/ProtectedRoute'
import { RequirePermission } from '@/auth/RequirePermission'
import { RequireParent, RequireStaff } from '@/auth/RequireRole'
import { NotFoundState } from '@/components/feedback'
import { LoginPage } from '@/features/auth/LoginPage'
import { MockAccounts } from '@/features/auth/MockAccounts'
import { DashboardPage } from '@/features/admin/DashboardPage'
import { NewStudentPage } from '@/features/admin/NewStudentPage'
import { PaymentsPage } from '@/features/admin/PaymentsPage'
import { ReportsPage } from '@/features/admin/ReportsPage'
import { SettingsPage } from '@/features/admin/SettingsPage'
import { StudentDetailPage } from '@/features/admin/StudentDetailPage'
import { StudentsPage } from '@/features/admin/StudentsPage'
import { ChildPage } from '@/features/portal/ChildPage'
import { MyChildrenPage } from '@/features/portal/MyChildrenPage'
import { PayPage } from '@/features/portal/PayPage'
import { ReceiptPage } from '@/features/portal/ReceiptPage'
import { AdminLayout } from '@/layouts/AdminLayout'
import { AuthLayout } from '@/layouts/AuthLayout'
import { ParentLayout } from '@/layouts/ParentLayout'

import { RouteErrorBoundary } from './RouteErrorBoundary'
import { ROUTES } from './routes'

/**
 * The route tree.
 *
 * Gates nest rather than repeat, so every route inherits them and a new route
 * cannot be added unguarded by accident:
 *
 *   ProtectedRoute          signed in at all
 *     RequireStaff          in the right shell for their role
 *       AdminLayout         the console chrome
 *         RequirePermission holds the specific permission
 *
 * `/design` is registered only when mocks are on. Adding it in production
 * would ship an internal page to parents.
 *
 * The condition is written inline against `import.meta.env` rather than using
 * the imported `isMockMode`: the bundler folds the literal it substitutes
 * here, but does not propagate the imported constant across the module
 * boundary — and with the branch still live it emitted the gallery's 65 kB
 * chunk into production builds.
 */
const designRoute: RouteObject[] =
  import.meta.env.VITE_USE_MOCKS === 'true'
    ? [
        {
          path: ROUTES.design,
          lazy: async () => {
            const { default: DesignGallery } =
              await import('@/features/design-system/DesignGallery')
            const { DesignGalleryRoute } = await import('./DesignGalleryRoute')
            return { element: <DesignGalleryRoute gallery={<DesignGallery />} /> }
          },
        },
      ]
    : []

/*
 * The tree itself, exported so tests can mount it in a memory router. A test
 * that rebuilds its own routes proves nothing about the ones that ship.
 */
export const routes: RouteObject[] = [
  {
    errorElement: <RouteErrorBoundary />,
    children: [
      /* ------------------------------------------------------------ public */
      {
        element: <AuthLayout />,
        children: [
          {
            path: ROUTES.login,
            element: (
              <>
                <LoginPage />
                <MockAccounts />
              </>
            ),
          },
        ],
      },

      ...designRoute,

      /* --------------------------------------------------- parent portal */
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <RequireParent />,
            children: [
              {
                element: <ParentLayout />,
                children: [
                  { path: ROUTES.portalHome, element: <MyChildrenPage /> },
                  { path: '/child/:studentId', element: <ChildPage /> },
                  { path: '/child/:studentId/pay', element: <PayPage /> },
                  { path: '/receipt/:receiptId', element: <ReceiptPage /> },
                ],
              },
            ],
          },

          /* ------------------------------------------------ admin console */
          {
            element: <RequireStaff />,
            children: [
              {
                element: <AdminLayout />,
                children: [
                  {
                    element: (
                      <RequirePermission permission={PERMISSIONS.dashboardView} />
                    ),
                    children: [{ path: ROUTES.adminHome, element: <DashboardPage /> }],
                  },
                  {
                    element: (
                      <RequirePermission permission={PERMISSIONS.studentsView} />
                    ),
                    children: [
                      { path: ROUTES.students, element: <StudentsPage /> },
                      {
                        path: '/admin/students/:studentId',
                        element: <StudentDetailPage />,
                      },
                    ],
                  },
                  {
                    element: (
                      <RequirePermission permission={PERMISSIONS.studentsCreate} />
                    ),
                    /*
                     * Registered BEFORE the `:studentId` route above would be
                     * reached, because `new` is a literal and React Router
                     * ranks a static segment above a dynamic one — so this is
                     * correct regardless of order here, and explicit anyway.
                     */
                    children: [
                      { path: ROUTES.studentNew, element: <NewStudentPage /> },
                    ],
                  },
                  {
                    element: (
                      <RequirePermission permission={PERMISSIONS.paymentsView} />
                    ),
                    children: [{ path: ROUTES.payments, element: <PaymentsPage /> }],
                  },
                  {
                    element: <RequirePermission permission={PERMISSIONS.reportsView} />,
                    children: [{ path: ROUTES.reports, element: <ReportsPage /> }],
                  },
                  {
                    element: (
                      <RequirePermission permission={PERMISSIONS.settingsManage} />
                    ),
                    children: [{ path: ROUTES.settings, element: <SettingsPage /> }],
                  },

                  /*
                   * An unknown path under /admin keeps the console chrome, so
                   * the operator can navigate away instead of being stranded
                   * on a bare 404.
                   */
                  { path: '/admin/*', element: <NotFoundState /> },
                ],
              },
            ],
          },
        ],
      },

      /* Anything else: send them to their own front door, which the guards
       * resolve by role. */
      { path: '*', element: <Navigate to={ROUTES.portalHome} replace /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
