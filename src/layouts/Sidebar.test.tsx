import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { allowAll, permissionCheckFor } from '@/auth/permissions'
import { TooltipProvider } from '@/components/ui/tooltip'

import { Sidebar } from './Sidebar'

function renderSidebar(
  options: {
    path?: string
    collapsed?: boolean
    can?: ReturnType<typeof permissionCheckFor>
    onToggle?: () => void
  } = {},
) {
  const {
    path = '/admin',
    collapsed = false,
    can = allowAll,
    onToggle = vi.fn(),
  } = options

  return render(
    <MemoryRouter initialEntries={[path]}>
      <TooltipProvider delayDuration={0}>
        <Sidebar collapsed={collapsed} onToggleCollapsed={onToggle} can={can} />
      </TooltipProvider>
    </MemoryRouter>,
  )
}

/** Drives `collapsed` from state, so toggling is observable. */
function StatefulSidebar() {
  const [collapsed, setCollapsed] = useState(false)
  return (
    <MemoryRouter initialEntries={['/admin']}>
      <TooltipProvider delayDuration={0}>
        <Sidebar
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((value) => !value)}
          can={allowAll}
        />
      </TooltipProvider>
    </MemoryRouter>
  )
}

describe('expanded sidebar', () => {
  it('groups items under section headings', () => {
    renderSidebar()
    const nav = screen.getByRole('navigation', { name: 'Modules' })
    expect(within(nav).getByText('Overview')).toBeInTheDocument()
    expect(within(nav).getByText('School')).toBeInTheDocument()
    expect(within(nav).getByText('Money')).toBeInTheDocument()
    expect(within(nav).getByText('System')).toBeInTheDocument()
  })

  it('marks the current page with aria-current, not colour alone', () => {
    renderSidebar({ path: '/admin/students' })
    const active = screen.getByRole('link', { name: 'Students' })
    expect(active).toHaveAttribute('aria-current', 'page')

    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('keeps a prefixed child route marked on its parent item', () => {
    /* `/admin/students/stu_1` is still the Students section. */
    renderSidebar({ path: '/admin/students/stu_1' })
    expect(screen.getByRole('link', { name: 'Students' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})

describe('collapsible group', () => {
  it('renders a parent with sub-items as a toggle, not a link', () => {
    renderSidebar({ path: '/admin' })
    /*
     * Clicking "Fees" opens the group. If it were a link it would also
     * navigate, which the row does not promise.
     */
    const fees = screen.getByRole('button', { name: /Fees/ })
    expect(fees).toHaveAttribute('aria-expanded')
    expect(screen.queryByRole('link', { name: /^Fees$/ })).not.toBeInTheDocument()
  })

  it('starts open when the group holds the current page', () => {
    renderSidebar({ path: '/admin/payments' })
    expect(screen.getByRole('button', { name: /Fees/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('link', { name: 'Payments' })).toBeInTheDocument()
  })

  it('can still be collapsed while it holds the current page', async () => {
    /*
     * The regression this guards: deriving open state directly from the route
     * makes an active group impossible to shut, because every render forces it
     * back open.
     */
    const user = userEvent.setup()
    renderSidebar({ path: '/admin/payments' })

    const fees = screen.getByRole('button', { name: /Fees/ })
    expect(fees).toHaveAttribute('aria-expanded', 'true')

    await user.click(fees)
    expect(fees).toHaveAttribute('aria-expanded', 'false')

    await user.click(fees)
    expect(fees).toHaveAttribute('aria-expanded', 'true')
  })

  it('starts open even away from its own routes, so nothing is hidden on arrival', () => {
    /*
     * The regression this guards: defaulting the group shut hid Payments and
     * Reports behind a click on every fresh load of the dashboard.
     */
    renderSidebar({ path: '/admin' })
    expect(screen.getByRole('button', { name: /Fees/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('link', { name: 'Payments' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Reports' })).toBeInTheDocument()
  })

  it('stays shut once the operator shuts it', async () => {
    const user = userEvent.setup()
    renderSidebar({ path: '/admin' })

    const fees = screen.getByRole('button', { name: /Fees/ })
    await user.click(fees)
    expect(fees).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('icon rail', () => {
  it('keeps every item reachable, with the label as accessible text', () => {
    renderSidebar({ collapsed: true })
    const nav = screen.getByRole('navigation', { name: 'Modules' })

    // Labels are visually hidden but still announced.
    expect(within(nav).getByRole('link', { name: 'Students' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()

    // The section headings are replaced by dividers.
    expect(within(nav).queryByText('Overview')).not.toBeInTheDocument()
  })

  it('expands the sidebar when a group with sub-items is opened on the rail', async () => {
    /* 72px cannot show a sub-menu, so asking for one asks for the width. */
    const user = userEvent.setup()
    const onToggle = vi.fn()
    renderSidebar({ collapsed: true, onToggle })

    await user.click(screen.getByRole('button', { name: /Fees/ }))
    expect(onToggle).toHaveBeenCalledOnce()
  })
})

describe('collapse control', () => {
  it('relabels itself so it never lies about what it will do', async () => {
    const user = userEvent.setup()
    render(<StatefulSidebar />)

    const collapse = screen.getByRole('button', { name: 'Collapse navigation' })
    await user.click(collapse)

    expect(
      screen.getByRole('button', { name: 'Expand navigation' }),
    ).toBeInTheDocument()
  })
})

describe('permission filtering', () => {
  it('drops a whole section when the user has none of its items', () => {
    renderSidebar({ can: permissionCheckFor('INSTRUCTOR') })
    const nav = screen.getByRole('navigation', { name: 'Modules' })

    expect(within(nav).getByRole('link', { name: 'Students' })).toBeInTheDocument()
    expect(within(nav).queryByText('Money')).not.toBeInTheDocument()
    expect(within(nav).queryByRole('button', { name: /Fees/ })).not.toBeInTheDocument()
  })

  it('shows nothing at all to a parent, who has no admin permission', () => {
    renderSidebar({ can: permissionCheckFor('PARENT') })
    const nav = screen.getByRole('navigation', { name: 'Modules' })
    expect(within(nav).queryAllByRole('link')).toHaveLength(0)
  })
})

describe('active-state precision', () => {
  it('does not leave Dashboard lit on every page in the console', () => {
    /*
     * `/admin` is a prefix of every admin path, so a prefix match lights the
     * dashboard on Students, Payments and Reports alike — two active items at
     * once, and the real one no longer stands out.
     */
    renderSidebar({ path: '/admin/payments' })
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('still lights Dashboard on the dashboard', () => {
    renderSidebar({ path: '/admin' })
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('gives the solid marker to the page, not to the group holding it', () => {
    renderSidebar({ path: '/admin/payments' })

    const group = screen.getByRole('button', { name: /Fees/ })
    const leaf = screen.getByRole('link', { name: 'Payments' })

    /* The group is a toggle, not a destination: only the leaf is "the page". */
    expect(group.className).not.toContain('bg-sidebar-active')
    expect(leaf).toHaveAttribute('aria-current', 'page')
  })

  it('marks exactly one item as the current page', () => {
    renderSidebar({ path: '/admin/students' })
    const nav = screen.getByRole('navigation', { name: 'Modules' })
    const current = within(nav)
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveTextContent('Students')
  })

  it('marks a sub-item as strongly as a top-level one', () => {
    /*
     * Depth is not a reason to say "you are here" more faintly. Both wear the
     * same solid marker; only the group header above is quiet.
     */
    renderSidebar({ path: '/admin/reports' })
    const leaf = screen.getByRole('link', { name: 'Reports' })
    expect(leaf).toHaveAttribute('aria-current', 'page')
    expect(leaf.className).toContain('bg-sidebar-active')
  })

  it('uses that same marker at the top level', () => {
    renderSidebar({ path: '/admin/students' })
    expect(screen.getByRole('link', { name: 'Students' }).className).toContain(
      'bg-sidebar-active',
    )
  })

  it('opens the Fees group for either of its children', () => {
    renderSidebar({ path: '/admin/reports' })
    expect(screen.getByRole('button', { name: /Fees/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })
})

describe('rail marks the current page', () => {
  it('marks the active group on the rail, which has no children to mark', () => {
    /*
     * The regression: the solid marker was reserved for leaves, and the rail
     * renders no leaves for a group — so sitting on /admin/payments the rail
     * marked nothing at all.
     */
    renderSidebar({ path: '/admin/payments', collapsed: true })
    const group = screen.getByRole('button', { name: /Fees/ })
    expect(group.className).toContain('bg-sidebar-active')
  })

  it('still marks a top-level page on the rail', () => {
    renderSidebar({ path: '/admin/students', collapsed: true })
    expect(screen.getByRole('link', { name: 'Students' }).className).toContain(
      'bg-sidebar-active',
    )
  })
})
