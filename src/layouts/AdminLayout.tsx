import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'

import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { ROUTES } from '@/app/routes'
import { useAuth } from '@/auth/useAuth'

import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

const COLLAPSE_STORAGE_KEY = 'kyokushin.admin.sidebarCollapsed'

/** Tailwind's `xl`. The width at which the expanded sidebar stops crowding. */
const EXPAND_AT = '80rem'

/**
 * The admin console shell.
 *
 * Sidebar + top bar + a single scrollable outlet. The page itself never
 * scrolls horizontally — only designated containers do.
 *
 * Navigation is filtered by the acting user's permissions, which only removes
 * confusing options; the backend still authorises every request.
 */
export function AdminLayout() {
  const { user, can, signOut } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const [drawerOpen, setDrawerOpen] = useState(false)

  /**
   * Rail by default below xl, expanded at xl and up — but a stored choice
   * always wins.
   *
   * At 1024px an expanded 264px sidebar leaves a cramped content column, and
   * at 1440px a rail wastes the room. Picking the sensible default from the
   * width, rather than forcing one, means most operators never touch the
   * control; the one who does is obeyed from then on.
   *
   * Read once on mount, not tracked: re-collapsing the sidebar under someone
   * who is resizing their window would fight them.
   */
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    const stored = window.localStorage.getItem(COLLAPSE_STORAGE_KEY)
    if (stored !== null) return stored === 'true'
    return !window.matchMedia(`(min-width: ${EXPAND_AT})`).matches
  })

  // Persist the rail/expanded choice across sessions.
  useEffect(() => {
    window.localStorage.setItem(COLLAPSE_STORAGE_KEY, String(collapsed))
  }, [collapsed])

  /*
   * The drawer must close on navigation rather than linger over the new page.
   * Adjusting state during render is React's sanctioned pattern for reacting
   * to a changed value — it avoids the extra commit an effect would cause.
   */
  const [lastPathname, setLastPathname] = useState(pathname)
  if (pathname !== lastPathname) {
    setLastPathname(pathname)
    setDrawerOpen(false)
  }

  /*
   * Sign-out navigates deliberately rather than waiting for the auth state to
   * cascade into a redirect. It is an explicit action with an explicit
   * destination, and `replace` keeps the signed-in page out of back history.
   */
  async function handleSignOut() {
    await signOut()
    await navigate(ROUTES.login, { replace: true })
  }

  if (!user) return null

  return (
    /*
     * A fixed app frame: the shell is exactly one viewport tall and does not
     * scroll — only `<main>` does. `h-full` measures against `#root`, which
     * `globals.css` sizes, so the frame cannot be pushed off-screen by
     * anything injected into `<body>`.
     */
    <div className="flex h-full overflow-hidden bg-surface-muted">
      {/* Fixed sidebar — lg and up. Rail at lg, expanded at xl. */}
      <aside className="hidden h-full shrink-0 lg:block print:hidden">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((value) => !value)}
          can={can}
        />
      </aside>

      {/* Off-canvas drawer — below lg. Radix Sheet handles focus trap + Escape. */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-[17rem] bg-sidebar p-0 lg:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <Sidebar
            variant="drawer"
            collapsed={false}
            onToggleCollapsed={() => {}}
            can={can}
            onNavigate={() => setDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          onOpenNav={() => setDrawerOpen(true)}
          user={user}
          onSignOut={() => void handleSignOut()}
        />

        {/* The only vertically scrolling region in the shell. */}
        <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain py-6 lg:py-8">
          <div className="page-container">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
