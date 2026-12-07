import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'

import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'
import type { Branch } from '@/types/domain'

import { BrandMark, BrandWordmark } from './Brand'
import { NAV_SECTIONS, type NavChild, type NavItem } from './navigation'

export interface SidebarProps {
  /** Expanded (labels) vs rail (icons only). Ignored in drawer mode. */
  collapsed: boolean
  onToggleCollapsed: () => void
  /** The branch in play. Named under the wordmark. */
  branch: Branch | null
  /** Drawer mode renders labels regardless of `collapsed`. */
  variant?: 'fixed' | 'drawer'
  /** Called after navigation so the mobile drawer closes itself. */
  onNavigate?: () => void
  className?: string
}

/**
 * Whether an item is the current one, for STYLING and for the group's default
 * open state.
 *
 * `aria-current` is NOT set from this. NavLink sets that itself, and it is
 * given `end` below so its own matching agrees with this function — two
 * sources of truth is exactly how the dashboard ended up lit on every page in
 * the console while this function said it was not.
 */
function isItemActive(item: NavItem, pathname: string): boolean {
  if (item.exact) return pathname === item.to
  if (item.matchPrefixes) {
    return item.matchPrefixes.some((prefix) => pathname.startsWith(prefix))
  }
  if (item.matchPrefix) return pathname.startsWith(item.matchPrefix)
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function isChildActive(child: NavChild, pathname: string): boolean {
  return pathname === child.to || pathname.startsWith(`${child.to}/`)
}

/**
 * Admin console navigation.
 *
 * Three responsive modes (plan.md §7):
 *   base-md : off-canvas drawer, rendered by AdminLayout inside a Sheet
 *   lg      : 72px icon rail with tooltips
 *   xl+     : 264px expanded sidebar with grouped section labels
 *
 * Items the acting user lacks permission for are omitted, and a section with
 * no visible items disappears entirely rather than leaving an empty heading.
 */
export function Sidebar({
  collapsed,
  onToggleCollapsed,
  branch,
  variant = 'fixed',
  onNavigate,
  className,
}: SidebarProps) {
  const { pathname } = useLocation()
  const isDrawer = variant === 'drawer'
  const showLabels = isDrawer || !collapsed

  /**
   * Open/closed overrides for parents that have sub-items.
   *
   * Groups default to OPEN. There is one group holding two items, and
   * defaulting it shut hid Payments and Reports — the two screens a fee
   * officer lives in — behind a click on every fresh load, to save four
   * lines of vertical space in a sidebar with room to spare. Collapsing is
   * something the operator may choose, not the state they arrive in.
   *
   * This map records only what they explicitly toggled, so their choice wins
   * until they toggle it back. Storing the open state outright would fight
   * the route-derived default: a group forced open because it is active could
   * never be collapsed.
   */
  const [openOverrides, setOpenOverrides] = useState<Readonly<Record<string, boolean>>>(
    {},
  )

  function setOpen(key: string, open: boolean) {
    setOpenOverrides((current) => ({ ...current, [key]: open }))
  }

  /*
   * No filtering. Every item is reachable by every account: one login per
   * branch, and it may do everything inside that branch (plan.md §10B.5).
   * This used to drop items the acting user lacked permission for, and drop
   * a section left empty — a question with only one answer now.
   */
  const sections = NAV_SECTIONS

  function renderItem(item: NavItem) {
    const active = isItemActive(item, pathname)
    const Icon = item.icon
    const children = item.children
    const hasChildren = Boolean(children && children.length > 0)
    const expanded = hasChildren && (openOverrides[item.to] ?? true)

    /*
     * The solid pill marks THE PAGE YOU ARE ON, so only a leaf link may wear
     * it. A group header is a toggle, not a destination: giving it the pill
     * too put two saturated red blocks on screen at once and made the active
     * child's own marker redundant. An active group is marked quietly instead,
     * and the child dot carries the precise location.
     */
    /*
     * ...except on the rail, where the group is the ONLY thing standing for
     * its children — they are not rendered at all. Without this the rail
     * marked nothing at all as current while sitting on /admin/payments.
     */
    const pill = active && (!hasChildren || !showLabels)
    const itemClassName = cn(
      'group flex items-center gap-3 rounded-md px-3 py-2 text-body transition-colors',
      showLabels ? 'w-full' : 'w-11 justify-center px-0',
      pill
        ? 'bg-sidebar-active text-body-strong text-sidebar-active-foreground'
        : active
          ? 'bg-sidebar-hover text-body-strong text-sidebar-foreground'
          : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground',
    )

    const link = (
      <NavLink
        to={item.to}
        end={item.exact ?? false}
        onClick={onNavigate}
        className={itemClassName}
      >
        <Icon className="size-5 shrink-0" />
        {showLabels ? <span className="flex-1 truncate">{item.label}</span> : null}
        {!showLabels ? <span className="sr-only">{item.label}</span> : null}
      </NavLink>
    )

    /**
     * A parent with sub-items is a TOGGLE, not a link.
     *
     * It opens the group on the first click and closes it on the next, which
     * is what the row visibly promises: nothing else on screen moves, so
     * navigating away from under the operator would be a surprise. The
     * sections beneath it are the navigation targets.
     */
    const toggleBody = (
      <>
        <Icon className="size-5 shrink-0" />
        {showLabels ? (
          <>
            <span className="flex-1 truncate text-left">{item.label}</span>
            <ChevronDown
              className={cn(
                // Same 160ms as the panel, so the two move as one gesture.
                'size-4 shrink-0 transition-transform duration-[160ms]',
                expanded ? 'rotate-0' : '-rotate-90',
              )}
              aria-hidden="true"
            />
          </>
        ) : (
          <span className="sr-only">{item.label}</span>
        )}
      </>
    )

    /*
     * The rail is 72px and cannot show a sub-menu. Rather than hiding the
     * sections behind a hover flyout, opening a parent that has them expands
     * the sidebar — asking for the sub-menu is a clear enough signal that the
     * operator wants to see it.
     */
    const railToggle = (
      <button
        type="button"
        onClick={() => {
          onToggleCollapsed()
          setOpen(item.to, true)
        }}
        className={itemClassName}
      >
        {toggleBody}
      </button>
    )

    if (showLabels) {
      if (!hasChildren) return <li key={item.to}>{link}</li>

      return (
        <li key={item.to}>
          {/*
           * Radix owns the open state so it can measure the panel and expose
           * `--radix-collapsible-content-height` — `height: auto` is not
           * animatable, and without that measurement the list would pop in and
           * out. It also keeps the content mounted while collapsing, so the
           * closing animation actually plays, and wires `aria-expanded` /
           * `aria-controls` onto the trigger for free.
           */}
          <Collapsible open={expanded} onOpenChange={(next) => setOpen(item.to, next)}>
            <CollapsibleTrigger className={itemClassName}>
              {toggleBody}
            </CollapsibleTrigger>

            <CollapsibleContent className="collapsible-panel">
              <ul className="mt-1 ml-5 space-y-0.5 border-l border-sidebar-border pl-3">
                {children?.map((child) => {
                  const childActive = isChildActive(child, pathname)
                  return (
                    <li key={child.to}>
                      <NavLink
                        to={child.to}
                        onClick={onNavigate}
                        className={cn(
                          'group flex items-center gap-2.5 rounded-md px-3 py-1.5 text-caption transition-colors',
                          /*
                           * The same solid marker a top-level page gets. Depth
                           * is not a reason to signal "you are here" more
                           * faintly — before this, landing on Students was
                           * obvious and landing on Payments was a 6px dot.
                           */
                          childActive
                            ? 'bg-sidebar-active font-medium text-sidebar-active-foreground'
                            : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground',
                        )}
                      >
                        {/*
                         * A filled dot marks the current section. It is not the
                         * only cue — the label also brightens and gains weight —
                         * because colour alone is not an accessible way to say
                         * "you are here".
                         */}
                        <span
                          className={cn(
                            'size-1.5 shrink-0 rounded-full transition-colors',
                            /*
                             * Filled, not ringed. Hollow rings down the list
                             * read as a column of unchecked radio buttons —
                             * as though the group were a choice to make.
                             */
                            childActive
                              ? 'bg-sidebar-active-foreground'
                              : 'bg-sidebar-muted/50 group-hover:bg-sidebar-muted',
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{child.label}</span>
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        </li>
      )
    }

    // Icon rail — the label lives in a tooltip so the rail stays navigable.
    return (
      <li key={item.to}>
        <Tooltip>
          <TooltipTrigger asChild>{hasChildren ? railToggle : link}</TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      </li>
    )
  }

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden',
        'sidebar-surface',
        /*
         * The rail/expanded swap slides rather than jumping. Width is a layout
         * property, so this reflows every frame — acceptable for one element
         * on a deliberate click, and the alternative (a transform) would leave
         * the page content behind at the old width.
         *
         * `overflow-hidden` is part of the same fix, not decoration: expanding
         * renders the labels at full size while the container is still 72px
         * wide, and without clipping they wrap and reflow for the whole
         * animation. Clipped, they are simply revealed as the width grows.
         *
         * Not applied in drawer mode: there the Sheet owns the entry
         * animation, and a width transition on top would fight the slide.
         */
        !isDrawer && 'transition-[width] duration-[200ms] ease-out',
        isDrawer ? 'w-full' : showLabels ? 'w-sidebar' : 'w-sidebar-rail',
        className,
      )}
    >
      {/* Brand */}
      <div
        className={cn(
          'flex h-topbar shrink-0 items-center border-b border-sidebar-border',
          showLabels ? 'justify-between px-4' : 'justify-center px-2',
        )}
      >
        {showLabels ? (
          <span className="flex min-w-0 items-center gap-2 text-sidebar-foreground">
            <BrandMark className="text-sidebar-active" />
            <BrandWordmark suffix={branch?.name ?? 'Admin'} muted="text-sidebar-muted" />
          </span>
        ) : null}

        {!isDrawer ? (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            className="text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground"
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        ) : null}
      </div>

      {/* Sections */}
      <nav aria-label="Modules" className="flex-1 overflow-y-auto px-2 py-4">
        {sections.map((section) => (
          <div key={section.id} className="mb-4 last:mb-0">
            {showLabels ? (
              <p className="px-3 pb-1.5 text-overline text-sidebar-muted uppercase">
                {section.label}
              </p>
            ) : (
              <div
                className="mx-auto mb-2 h-px w-6 bg-sidebar-border"
                aria-hidden="true"
              />
            )}
            <ul
              className={cn('space-y-1', !showLabels && 'flex flex-col items-center')}
            >
              {section.items.map(renderItem)}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  )
}
