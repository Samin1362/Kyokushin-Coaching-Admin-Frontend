import { Suspense, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'

import { RouteFallback } from '@/components/feedback'
import { SLIDE_IN } from '@/lib/motion'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { ROUTES } from '@/app/routes'
import { useAuth } from '@/auth/useAuth'

import { Sidebar } from './Sidebar'
import { MAIN_CONTENT_ID, SkipLink } from './SkipLink'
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
 * Nothing in the navigation is conditional: one login per branch, and it may
 * do everything inside that branch (plan.md §10B.5). What the backend still
 * enforces on every request is the BRANCH scope — which students, charges
 * and payments this account may see at all.
 */
export function AdminLayout() {
  const { user, branch, signOut } = useAuth()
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

  /*
   * Persist the rail/expanded choice — on TOGGLE, never on mount.
   *
   * This was an effect on `[collapsed]`, which also ran on first render and
   * wrote the width-derived default to storage as though it had been chosen.
   * From then on "a stored choice always wins" was winning with a value
   * nobody picked: an operator who once opened the console on a phone got the
   * narrow default written down, and was still being given a rail on a 1440px
   * screen weeks later. Found by screenshotting the dashboard at 1440 after a
   * visit at 375.
   */
  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value
      window.localStorage.setItem(COLLAPSE_STORAGE_KEY, String(next))
      return next
    })
  }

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
    <div className="relative flex h-full overflow-hidden bg-surface-muted">
      {/* First focusable element in the document, by design. */}
      <SkipLink />

      {/* Fixed sidebar — lg and up. Rail at lg, expanded at xl. */}
      <aside className="hidden h-full shrink-0 lg:block print:hidden">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          branch={branch}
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
            branch={branch}
            onNavigate={() => setDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          onOpenNav={() => setDrawerOpen(true)}
          user={user}
          branch={branch}
          onSignOut={() => void handleSignOut()}
        />

        {/* The only vertically scrolling region in the shell. */}
        <main
          id={MAIN_CONTENT_ID}
          /* -1 so the skip link can land focus here without adding a tab stop. */
          tabIndex={-1}
          className="min-w-0 flex-1 overflow-y-auto overscroll-contain py-6 outline-none lg:py-8"
        >
          <div className="page-container">
            {/*
             * Pages are lazy chunks (router.tsx). The boundary is inside the
             * scroll region so the sidebar and top bar never unmount — losing
             * the sidebar mid-navigation would also lose the operator's place.
             */}
            <Suspense fallback={<RouteFallback />}>
              {/*
               * The page entrance (plan.md §6.4).
               *
               * Keyed on the path so it replays on every navigation — without the
               * key React reuses the wrapper and the animation runs once, on the
               * first page of the session only.
               *
               * Applied to the routed page as ONE block. `slideIn(order)` in
               * lib/motion.ts does the 60ms per-block stagger and stays available
               * for a page that wants it (the design gallery uses it), but making
               * all twelve pages stagger would mean tagging every block on every
               * page with an order — against the scope rule in §0 for an effect
               * most operators see once a day.
               *
               * `motion-reduce:animate-none` is inside SLIDE_IN: the global
               * reduced-motion rule only clamps duration and would leave a delay
               * behind.
               */}
              <div key={pathname} className={SLIDE_IN}>
                <Outlet />
              </div>
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  )
}
