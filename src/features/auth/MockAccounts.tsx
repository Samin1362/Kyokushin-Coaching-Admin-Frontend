import { isMockMode } from '@/env'

const ACCOUNTS = [
  /*
   * The three branch logins come first, because they are the product now:
   * one login per branch, each seeing only its own students and money
   * (plan.md §10B.3). Sign into two in turn and the isolation is the thing
   * you notice — different students, different totals, different receipt
   * letterhead.
   */
  { label: 'Mohakhali Branch', identifier: 'mohakhali@kyokushin.test' },
  { label: 'Gulshan Branch', identifier: 'gulshan@kyokushin.test' },
  { label: 'Kafrul Branch', identifier: 'kafrul@kyokushin.test' },
  /* The old role-per-account logins, all at Mohakhali. They go when the
   * permission system does, in §10B.5. */
  { label: 'Fee Officer · Mohakhali', identifier: 'fees@kyokushin.test' },
  { label: 'Instructor · Mohakhali', identifier: 'instructor@kyokushin.test' },
  { label: 'Parent — payments pending', identifier: 'rahman@example.test' },
  { label: 'Parent — 3 months in arrears', identifier: 'sharmin@example.test' },
] as const

/**
 * The mock sign-ins, listed on the login screen itself.
 *
 * Only when `VITE_USE_MOCKS` is on, so it cannot reach a real deployment. Any
 * non-empty password works against the mock backend. Without this the four
 * roles are undiscoverable without reading the seed file, which is exactly
 * the kind of thing that stops a reviewer checking the permission rules.
 */
export function MockAccounts() {
  if (!isMockMode) return null

  return (
    <div className="rounded-lg border border-sidebar-border/60 bg-ink-800/60 p-4 text-caption">
      <p className="mb-2 text-overline text-sidebar-muted uppercase">
        Mock accounts · any password
      </p>
      <ul className="space-y-1">
        {ACCOUNTS.map((account) => (
          <li key={account.identifier} className="flex justify-between gap-4">
            <span className="text-sidebar-muted">{account.label}</span>
            <code className="truncate font-mono text-foreground-inverse">
              {account.identifier}
            </code>
          </li>
        ))}
      </ul>
    </div>
  )
}
