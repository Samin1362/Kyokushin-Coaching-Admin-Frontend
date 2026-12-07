import { lazy } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'

import { ProtectedRoute } from '@/auth/ProtectedRoute'
import { NotFoundState } from '@/components/feedback'
import { LoginPage } from '@/features/auth/LoginPage'
import { MockAccounts } from '@/features/auth/MockAccounts'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { AdminLayout } from '@/layouts/AdminLayout'
import { AuthLayout } from '@/layouts/AuthLayout'

/* ---------------------------------------------------------------- page code
 *
 * Every page behind a shell is split out of the entry bundle.
 *
 * The split is per page, so the Reports screen's charts (Recharts, ~119 kB
 * gzip) are not downloaded by someone who only ever records payments at the
 * desk.
 *
 * Login stays eager above — it is the first screen every session renders, so
 * deferring it would only add a round trip before anyone can sign in.
 *
 * `lazy()` wants a default export and our pages export by name, hence the
 * `.then()` on each. The Suspense boundary that catches these lives in each
 * layout, around its `<Outlet />`; a failed chunk fetch throws and is caught
 * by `RouteErrorBoundary`.
 */

const ReceiptPage = lazy(() =>
  import('@/features/receipt/ReceiptPage').then((m) => ({ default: m.ReceiptPage })),
)
const DashboardPage = lazy(() =>
  import('@/features/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const StudentsPage = lazy(() =>
  import('@/features/admin/StudentsPage').then((m) => ({ default: m.StudentsPage })),
)
const StudentDetailPage = lazy(() =>
  import('@/features/admin/StudentDetailPage').then((m) => ({
    default: m.StudentDetailPage,
  })),
)
const NewStudentPage = lazy(() =>
  import('@/features/admin/NewStudentPage').then((m) => ({
    default: m.NewStudentPage,
  })),
)
const PaymentsPage = lazy(() =>
  import('@/features/admin/PaymentsPage').then((m) => ({ default: m.PaymentsPage })),
)
const ReportsPage = lazy(() =>
  import('@/features/admin/ReportsPage').then((m) => ({ default: m.ReportsPage })),
)
const SettingsPage = lazy(() =>
  import('@/features/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)

import { RouteErrorBoundary } from './RouteErrorBoundary'
import { ROUTES } from './routes'

/**
 * The route tree.
 *
 * One gate, because there is one kind of account:
 *
 *   ProtectedRoute   signed in at all
 *     AdminLayout    the console chrome
 *
 * There is no per-route permission any more. One login per branch, and it may
 * do everything inside that branch (plan.md §10B.5), so a guard asking "may
 * this person see Reports?" had one answer. What stops a branch reaching
 * another branch's data is server-side scoping, not a route gate.
 *
 * `/design` is registered only when mocks are on. Adding it in production
 * would ship an internal page to the school.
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
          {
            /* Creating a branch is public: there is no account above a
             * branch that could create one for you (plan.md §10B.6). */
            path: ROUTES.register,
            element: <RegisterPage />,
          },
        ],
      },

      ...designRoute,

      /* ----------------------------------------------------- the console */
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              { path: ROUTES.adminHome, element: <DashboardPage /> },
              { path: ROUTES.students, element: <StudentsPage /> },
              /*
               * `new` before `:studentId` is not load-bearing — React Router
               * ranks a static segment above a dynamic one — but it is
               * written in the order it reads.
               */
              { path: ROUTES.studentNew, element: <NewStudentPage /> },
              { path: '/students/:studentId', element: <StudentDetailPage /> },
              { path: ROUTES.payments, element: <PaymentsPage /> },
              { path: ROUTES.reports, element: <ReportsPage /> },
              { path: ROUTES.settings, element: <SettingsPage /> },
              { path: '/receipt/:receiptId', element: <ReceiptPage /> },

              /*
               * An unknown path keeps the console chrome, so the operator can
               * navigate away instead of being stranded on a bare 404.
               */
              { path: '*', element: <NotFoundState /> },
            ],
          },
        ],
      },

    ],
  },
]

export const router = createBrowserRouter(routes)
