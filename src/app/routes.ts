/**
 * Every path in the application, in one place.
 *
 * Nothing hard-codes a URL string: a link written by hand is a link that
 * silently rots when a path changes.
 */
export const ROUTES = {
  login: '/login',

  /* Parent portal — "My Karate Portal" */
  portalHome: '/',
  child: (studentId: string) => `/child/${studentId}`,
  childPay: (studentId: string) => `/child/${studentId}/pay`,
  receipt: (receiptId: string) => `/receipt/${receiptId}`,

  /* Admin console */
  adminHome: '/admin',
  students: '/admin/students',
  studentNew: '/admin/students/new',
  student: (studentId: string) => `/admin/students/${studentId}`,
  payments: '/admin/payments',
  reports: '/admin/reports',
  settings: '/admin/settings',

  /* Dev only */
  design: '/design',
} as const

/** Static prefixes, for nav active-state matching. */
export const ROUTE_PREFIX = {
  students: '/admin/students',
  payments: '/admin/payments',
  reports: '/admin/reports',
  settings: '/admin/settings',
} as const
