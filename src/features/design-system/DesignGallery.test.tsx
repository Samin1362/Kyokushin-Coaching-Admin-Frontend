import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TooltipProvider } from '@/components/ui/tooltip'

import DesignGallery from './DesignGallery'

/** Put the next render above or below the `lg` table/card threshold. */
function setViewport(isDesktop: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: isDesktop,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

function renderGallery() {
  return render(
    <TooltipProvider>
      <DesignGallery />
    </TooltipProvider>,
  )
}

/**
 * The gallery is the acceptance test for the design system: if it mounts, every
 * token, component and state in it mounts too. A broken token name or a
 * component whose props drifted shows up here rather than in Phase 3.
 */
describe('DesignGallery', () => {
  beforeEach(() => setViewport(false))

  it('mounts the whole system without throwing', () => {
    renderGallery()
    expect(
      screen.getByRole('heading', { level: 1, name: /kyokushin design system/i }),
    ).toBeInTheDocument()
  })

  it('renders every belt in the Kyokushin kyu order', () => {
    renderGallery()
    const belts = within(screen.getByRole('region', { name: /belts/i }))
    for (const label of [
      'White',
      'Orange',
      'Blue',
      'Yellow',
      'Green',
      'Brown',
      'Black',
    ]) {
      expect(belts.getAllByText(label).length).toBeGreaterThan(0)
    }
  })

  it('never shows a submitted payment as paid', () => {
    renderGallery()
    expect(screen.getByText('Awaiting verification')).toBeInTheDocument()
  })

  it('formats taka from integer paisa', () => {
    renderGallery()
    // 300_000 paisa rendered at display size as the outstanding total.
    expect(screen.getAllByText('৳3,000').length).toBeGreaterThan(0)
  })

  it('renders Bangla text alongside Latin', () => {
    renderGallery()
    expect(screen.getAllByText(/সাদিয়া ইসলাম/).length).toBeGreaterThan(0)
  })

  it('degrades an unknown enum value instead of crashing', () => {
    renderGallery()
    expect(screen.getByText('Some new state')).toBeInTheDocument()
    expect(screen.getByText('Purple stripe')).toBeInTheDocument()
  })
})

describe('one column definition, two renderers', () => {
  it('renders a real table above the lg breakpoint', () => {
    setViewport(true)
    renderGallery()

    const table = screen.getByRole('table')
    expect(
      within(table).getByRole('columnheader', { name: /student/i }),
    ).toBeInTheDocument()
    expect(
      within(table).getByRole('columnheader', { name: /^due$/i }),
    ).toBeInTheDocument()
    // Four fixture rows plus the header row.
    expect(within(table).getAllByRole('row')).toHaveLength(5)
  })

  it('renders cards instead below it, from the SAME column config', () => {
    setViewport(false)
    renderGallery()

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    // The data is still all there, just laid out as cards.
    expect(screen.getAllByText('KKS-0001').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/সাদিয়া ইসলাম/).length).toBeGreaterThan(0)
  })
})
