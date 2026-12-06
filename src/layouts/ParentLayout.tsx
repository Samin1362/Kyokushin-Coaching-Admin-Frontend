import { ArrowLeft } from 'lucide-react'
import { Outlet, useLocation, useNavigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { ROUTES } from '@/app/routes'
import { useAuth } from '@/auth/useAuth'

import { AccountMenu } from './AccountMenu'
import { BrandMark, BrandWordmark } from './Brand'

/**
 * "My Karate Portal" — the parent shell.
 *
 * Shares every token and component with the admin console, and differs in
 * exactly two ways, both deliberate (plan.md §7):
 *
 *   1. NO SIDEBAR. A parent has five screens and opens the portal once a
 *      month. A sidebar would be furniture around a two-line fee summary.
 *   2. Looser density, 44px touch targets, a narrow container. This is a
 *      phone screen used by someone who is not a daily operator.
 *
 * A back control appears on any screen below the home page, because without a
 * sidebar there is otherwise no way up.
 */
export function ParentLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const isHome = pathname === ROUTES.portalHome

  async function handleSignOut() {
    await signOut()
    await navigate(ROUTES.login, { replace: true })
  }

  if (!user) return null

  return (
    <div className="flex h-full flex-col overflow-hidden bg-surface-muted">
      <header className="z-50 flex h-topbar shrink-0 items-center gap-2 border-b border-border bg-surface px-4 print:hidden">
        {isHome ? (
          <span className="flex min-w-0 items-center gap-2">
            <BrandMark className="size-7 text-primary" />
            <BrandWordmark suffix="Karate" muted="text-foreground-muted" />
          </span>
        ) : (
          <Button
            variant="ghost"
            onClick={() => void navigate(ROUTES.portalHome)}
            className="-ml-2"
          >
            <ArrowLeft /> My children
          </Button>
        )}

        <div className="min-w-0 flex-1" />

        <AccountMenu user={user} onSignOut={() => void handleSignOut()} />
      </header>

      <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain py-6">
        {/* Narrow on purpose — see `portal-container` in globals.css. */}
        <div className="portal-container">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
