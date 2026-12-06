import { Outlet } from 'react-router'

import { BrandMark } from './Brand'

/**
 * The signed-out shell.
 *
 * `auth-surface` carries the depth the console deliberately does not: this is
 * a large field looked at for a few seconds, not a strip of small text read
 * for hours (plan.md §6.5).
 *
 * This shell scrolls on its own — a short phone in landscape must still reach
 * the submit button.
 */
export function AuthLayout() {
  return (
    <div className="h-full overflow-y-auto auth-surface">
      <div className="flex min-h-full flex-col items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <BrandMark className="size-12 text-primary" />
            <div className="space-y-1">
              <h1 className="text-h2 text-foreground-inverse">
                Kyokushin Karate School
              </h1>
              <p className="text-body text-sidebar-muted">My Karate Portal</p>
            </div>
          </div>

          <Outlet />
        </div>
      </div>
    </div>
  )
}
