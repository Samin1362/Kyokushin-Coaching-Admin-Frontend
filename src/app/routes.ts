/**
 * Every path in the application, in one place.
 *
 * Nothing hard-codes a URL string: a link written by hand is a link that
 * silently rots when a path changes.
 *
 * ONE CONSOLE (plan.md §10B.2). The `/admin` prefix is gone — there is only
 * one console, so prefixing every route with the name of the only thing it
 * could be was noise. The parent portal is gone with it, and with it the two
 * receipt paths: there is one receipt route again, reachable by the only kind
 * of account there is.
 */
export const ROUTES = {
  login: '/login',
  register: '/register',

  /* The console */
  adminHome: '/',
  students: '/students',
  studentNew: '/students/new',
  student: (studentId: string) => `/students/${studentId}`,
  payments: '/payments',
  reports: '/reports',
  settings: '/settings',
  receipt: (receiptId: string) => `/receipt/${receiptId}`,

  /* Dev only */
  design: '/design',
} as const

/** Static prefixes, for nav active-state matching. */
export const ROUTE_PREFIX = {
  students: '/students',
  payments: '/payments',
  reports: '/reports',
  settings: '/settings',
} as const
