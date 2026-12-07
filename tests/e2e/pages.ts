import { ACCOUNTS } from './helpers'

/**
 * The console's pages, as plan.md §10B.2 fixes them. One list, used by the
 * responsive sweep and the a11y scan, so a new page cannot quietly escape
 * both.
 *
 * The five parent pages are gone with the portal, and the `/admin` prefix with
 * them: there is one console, so prefixing every path with the name of the
 * only thing it could be was noise.
 *
 * `heading` is each page's own `<h1>`. Asserting it — rather than merely that
 * something rendered — is what distinguishes a correctly gated route from one
 * showing the wrong screen; the Phase 4 router tests were caught by exactly
 * that gap.
 */
export interface PageUnderTest {
  readonly name: string
  readonly path: string
  readonly account: string
  readonly heading: RegExp
  /** Wait for data to land before measuring layout or running axe. */
  readonly settled?: RegExp
}

export const ADMIN_PAGES: readonly PageUnderTest[] = [
  {
    name: 'Dashboard',
    path: '/',
    account: ACCOUNTS.mohakhali,
    heading: /dashboard/i,
  },
  {
    name: 'Students',
    path: '/students',
    account: ACCOUNTS.mohakhali,
    heading: /students/i,
    settled: /KKS-0001/,
  },
  {
    name: 'New student',
    path: '/students/new',
    account: ACCOUNTS.mohakhali,
    heading: /new student/i,
  },
  {
    name: 'Student detail',
    path: '/students/stu_1',
    account: ACCOUNTS.mohakhali,
    heading: /tanvir rahman/i,
  },
  {
    name: 'Payments',
    path: '/payments',
    account: ACCOUNTS.mohakhali,
    heading: /payments/i,
  },
  {
    name: 'Reports',
    path: '/reports',
    account: ACCOUNTS.mohakhali,
    heading: /reports/i,
  },
  {
    name: 'Settings',
    path: '/settings',
    account: ACCOUNTS.mohakhali,
    heading: /settings/i,
  },
]

/** The two screens reachable signed out. */
export const LOGIN_PAGE: PageUnderTest = {
  name: 'Login',
  path: '/login',
  account: '',
  heading: /sign in|kyokushin/i,
}

export const REGISTER_PAGE: PageUnderTest = {
  name: 'Register',
  path: '/register',
  account: '',
  heading: /create a branch/i,
}

/* The receipt, which is now reached from inside the console. */
export const RECEIPT_PAGE: PageUnderTest = {
  name: 'Receipt',
  path: '/receipt/rcp_1',
  account: ACCOUNTS.mohakhali,
  heading: /receipt/i,
}

export const ALL_PAGES = [
  LOGIN_PAGE,
  REGISTER_PAGE,
  ...ADMIN_PAGES,
  RECEIPT_PAGE,
] as const
