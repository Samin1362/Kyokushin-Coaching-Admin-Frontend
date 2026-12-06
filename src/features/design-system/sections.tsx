import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'
import { slideIn } from '@/lib/motion'

/**
 * Layout helpers for the gallery only.
 *
 * Nothing here is part of the design system — the gallery is a page that
 * *shows* the system, so it needs a little furniture of its own.
 */

export function GallerySection({
  id,
  title,
  description,
  order = 0,
  children,
}: {
  id: string
  title: string
  description?: string
  /** Position in the staggered page entrance. */
  order?: number
  children: ReactNode
}) {
  const motion = slideIn(order)

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={cn('scroll-mt-6 space-y-4', motion.className)}
      style={motion.style}
    >
      <div className="space-y-1 border-b border-border pb-3">
        <h2 id={`${id}-heading`} className="text-h3">
          {title}
        </h2>
        {description ? (
          <p className="max-w-3xl text-body text-foreground-muted">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  )
}

export function Row({
  label,
  children,
  className,
}: {
  label?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className="space-y-2">
      {label ? (
        <p className="text-overline text-foreground-muted uppercase">{label}</p>
      ) : null}
      <div className={cn('flex flex-wrap items-center gap-3', className)}>
        {children}
      </div>
    </div>
  )
}

export function Swatch({
  name,
  varName,
  contrast,
}: {
  name: string
  varName: string
  contrast?: string
}) {
  return (
    <div className="w-32 space-y-1">
      <div
        className="h-12 w-full rounded-sm border border-border"
        style={{ backgroundColor: `var(${varName})` }}
      />
      <p className="truncate text-caption text-foreground">{name}</p>
      {contrast ? (
        <p className="text-overline text-foreground-muted">{contrast}</p>
      ) : null}
    </div>
  )
}
