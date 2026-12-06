import { useCallback, useSyncExternalStore } from 'react'

/**
 * Subscribe to a media query.
 *
 * `useSyncExternalStore` rather than `useState` + `useEffect`: matchMedia is
 * exactly the external store this hook exists for. React reads the snapshot
 * during render, so the first paint is already correct — a component that
 * renders the desktop branch and then corrects itself flashes on every mobile
 * load — and there is no setState inside an effect to cascade a second render.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onStoreChange)
      return () => list.removeEventListener('change', onStoreChange)
    },
    [query],
  )

  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query])

  /* No DOM during prerender: assume the narrow layout and let the client correct. */
  const getServerSnapshot = useCallback(() => false, [])

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
