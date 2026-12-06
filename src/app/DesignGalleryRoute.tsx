import type { ReactNode } from 'react'

/**
 * Wraps the Phase 1 gallery in the scroll frame the shells normally provide.
 *
 * The gallery is not inside either layout: it is a development page, and
 * hanging it off the admin sidebar would make it look like part of the product.
 */
export function DesignGalleryRoute({ gallery }: { gallery: ReactNode }) {
  return (
    <div className="h-full overflow-y-auto overscroll-contain bg-surface-muted py-6 lg:py-8">
      <div className="page-container">{gallery}</div>
    </div>
  )
}
