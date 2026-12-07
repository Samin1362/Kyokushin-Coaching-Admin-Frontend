import { Menu } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { env } from '@/env'
import { cn } from '@/lib/cn'
import type { Branch, User } from '@/types/domain'

import { AccountMenu } from './AccountMenu'
import { BrandMark, BrandWordmark } from './Brand'

export interface TopBarProps {
  onOpenNav: () => void
  user: User
  /** The branch in play. Named in the wordmark, never guessed. */
  branch: Branch | null
  onSignOut: () => void
  className?: string
}

const ENV_BADGE: Readonly<Record<string, string>> = {
  local: 'bg-neutral-soft text-neutral-foreground',
  development: 'bg-info-soft text-info-foreground',
  // Loud on staging, so it is never mistaken for production.
  staging: 'bg-warning text-foreground',
  production: 'bg-danger-soft text-danger-foreground',
}

export function TopBar({ onOpenNav, user, branch, onSignOut, className }: TopBarProps) {
  const label = env.VITE_ENV_LABEL

  return (
    <header
      className={cn(
        // Not sticky: the shell is a fixed frame and only <main> scrolls.
        'z-50 flex h-topbar shrink-0 items-center gap-3 border-b border-border bg-surface px-4 lg:px-6 print:hidden',
        className,
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        onClick={onOpenNav}
        aria-label="Open navigation"
        className="lg:hidden"
      >
        <Menu />
      </Button>

      {/* Below lg there is no sidebar, so the brand lives here instead. */}
      <span className="flex min-w-0 items-center gap-2 lg:hidden">
        <BrandMark className="h-6 text-primary" />
        <BrandWordmark suffix={branch?.name ?? 'Admin'} muted="text-foreground-muted" />
      </span>

      {label !== 'production' ? (
        <span
          className={cn(
            'hidden shrink-0 rounded-sm px-2 py-1 text-overline uppercase sm:inline-flex',
            ENV_BADGE[label] ?? ENV_BADGE['local'],
          )}
        >
          {label}
        </span>
      ) : null}

      <div className="min-w-0 flex-1" />

      <AccountMenu user={user} onSignOut={onSignOut} />
    </header>
  )
}
