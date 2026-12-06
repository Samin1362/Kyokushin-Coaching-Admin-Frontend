import type { User } from '@/types/domain'

/**
 * Where the signed-in session lives.
 *
 * `sessionStorage`, not `localStorage`: the session dies with the tab. This is
 * a school office machine that families walk past, and a parent portal opened
 * on a shared phone. Persisting a login across browser restarts would be the
 * wrong default for both.
 *
 * Phase 7 replaces the stored token with a real JWT; the shape here is already
 * what that will look like, so only the issuer changes.
 */
const STORAGE_KEY = 'kyokushin.session'

export interface Session {
  readonly token: string
  readonly user: User
}

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  if (typeof candidate['token'] !== 'string') return false
  const user = candidate['user']
  if (typeof user !== 'object' || user === null) return false
  const u = user as Record<string, unknown>
  return typeof u['id'] === 'string' && typeof u['role'] === 'string'
}

export function readSession(): Session | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    /* A hand-edited or half-written entry must sign the user out, not crash
     * the app on boot. */
    return isSession(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function writeSession(session: Session): void {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  window.sessionStorage.removeItem(STORAGE_KEY)
}
