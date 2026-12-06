import { useMediaQuery } from './useMediaQuery'

/**
 * Tailwind's breakpoints, as booleans.
 *
 * `lg` is the one that matters: above it a list is a DataTable, below it the
 * same column definition renders as record cards.
 */
export function useIsTableViewport(): boolean {
  return useMediaQuery('(width >= 64rem)')
}

/** Alias, for code that reads better saying "desktop". */
export const useIsDesktop = useIsTableViewport

export function useIsTablet(): boolean {
  return useMediaQuery('(width >= 48rem)')
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)')
}
